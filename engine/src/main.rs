//! `chosen-score` — the CHOSEN scoring core as a standalone command.
//!
//! Every side effect scoring needs lives in this file: argument parsing, reading JSONL records from
//! a file or stdin, and formatting the result. `lib.rs` stays a pure function of its records, so the
//! same input scores identically here, in the library's tests, and in any future pipeline.
//!
//! Deliberately absent: network access, the clock, and environment variables. A scoring run that
//! could read the time or an environment variable would not be replayable, and a benchmark that
//! cannot be replayed is an opinion (docs/04-architecture.md, Reproducibility).

use std::cmp::Ordering;
use std::fs::File;
use std::io::{self, BufRead, BufReader, Write};
use std::process::ExitCode;

use chosen_engine::{
    BenchmarkQuality, BrandScore, RunRecord, ScoreError, quality, score, stability,
};
use serde::Serialize;
use thiserror::Error;

const STDIN_LABEL: &str = "<stdin>";

const USAGE: &str = "\
chosen-score — score CHOSEN run records with the canonical Rust engine.

USAGE:
    chosen-score [OPTIONS] [FILE]

Reads one JSON RunRecord per line (JSONL) from FILE, or from standard input when
FILE is absent or `-`, and reports per-brand scores, instrument quality and
choice stability.

OPTIONS:
    --json          Emit a single JSON object instead of the table.
    -h, --help      Print this message.

A RunRecord is:
    {\"run_id\":\"..\",\"evaluation_id\":\"..\",\"scenario_id\":\"..\",
     \"prompt_variant_id\":\"..\",\"platform\":\"..\",\"model_snapshot\":\"..\"|null,
     \"brand\":\"..\",\"product\":\"..\",\"outcome\":\"chosen\",\"eligible\":true,\"weight\":1.0}

`outcome` is one of chosen, considered, mentioned, not_considered, no_decision,
invalid_recommendation, provider_failure.

Blank lines are ignored. Any other line that is not a RunRecord aborts the run and
names its line number: a scoring tool that quietly skips records it cannot read
publishes a different benchmark than the one it was handed.
";

#[derive(Debug, Error)]
enum CliError {
    #[error("unknown option `{0}` (try --help)")]
    UnknownOption(String),
    #[error("expected at most one input file, got `{0}` and `{1}`")]
    TooManyInputs(String, String),
    #[error("cannot open {path}: {source}")]
    Open { path: String, source: io::Error },
    #[error("cannot read {path}: {source}")]
    Read { path: String, source: io::Error },
    #[error("{path}:{line}: not a RunRecord: {source}")]
    Parse {
        path: String,
        line: usize,
        source: serde_json::Error,
    },
    #[error("refusing to score an empty input: {0} held no records")]
    Empty(String),
    #[error("{0}")]
    Score(#[from] ScoreError),
    #[error("cannot write output: {0}")]
    Write(#[source] io::Error),
}

#[derive(Default)]
struct Args {
    json: bool,
    help: bool,
    input: Option<String>,
}

/// One JSON object holding everything the table shows, for callers that diff rather than read.
#[derive(Serialize)]
struct Report<'a> {
    records: usize,
    brands: &'a [BrandScore],
    quality: &'a BenchmarkQuality,
    stability: f64,
}

fn main() -> ExitCode {
    match run() {
        Ok(()) => ExitCode::SUCCESS,
        // `chosen-score corpus.jsonl | head` closes the pipe early. That is not a scoring failure.
        Err(CliError::Write(source)) if source.kind() == io::ErrorKind::BrokenPipe => {
            ExitCode::SUCCESS
        }
        Err(error) => {
            eprintln!("chosen-score: {error}");
            ExitCode::FAILURE
        }
    }
}

fn run() -> Result<(), CliError> {
    let args = parse_args(std::env::args().skip(1))?;
    let stdout = io::stdout();
    let mut out = io::BufWriter::new(stdout.lock());

    if args.help {
        out.write_all(USAGE.as_bytes()).map_err(CliError::Write)?;
        return out.flush().map_err(CliError::Write);
    }

    let source = args.input.clone().unwrap_or_else(|| STDIN_LABEL.to_owned());
    let records = read_records(args.input.as_deref())?;
    if records.is_empty() {
        return Err(CliError::Empty(source));
    }

    // `score` and `quality` both validate; either may reject the input, and a rejection is fatal.
    let scores = score(&records)?;
    let health = quality(&records)?;
    let repeatability = stability(&records);

    if args.json {
        let report = Report {
            records: records.len(),
            brands: &scores,
            quality: &health,
            stability: repeatability,
        };
        serde_json::to_writer_pretty(&mut out, &report)
            .map_err(|error| CliError::Write(error.into()))?;
        out.write_all(b"\n").map_err(CliError::Write)?;
    } else {
        write_table(&mut out, records.len(), &scores, &health, repeatability)
            .map_err(CliError::Write)?;
    }

    out.flush().map_err(CliError::Write)
}

fn parse_args<I: Iterator<Item = String>>(argv: I) -> Result<Args, CliError> {
    let mut args = Args::default();
    let mut options_done = false;

    for arg in argv {
        if !options_done && arg == "--" {
            options_done = true;
            continue;
        }
        if !options_done && arg.starts_with('-') && arg != "-" {
            match arg.as_str() {
                "--json" => args.json = true,
                "-h" | "--help" => args.help = true,
                other => return Err(CliError::UnknownOption(other.to_owned())),
            }
            continue;
        }
        match args.input {
            None => args.input = Some(arg),
            Some(ref first) => return Err(CliError::TooManyInputs(first.clone(), arg)),
        }
    }

    Ok(args)
}

fn read_records(input: Option<&str>) -> Result<Vec<RunRecord>, CliError> {
    match input {
        None | Some("-") => parse_jsonl(STDIN_LABEL, io::stdin().lock()),
        Some(path) => {
            let file = File::open(path).map_err(|source| CliError::Open {
                path: path.to_owned(),
                source,
            })?;
            parse_jsonl(path, BufReader::new(file))
        }
    }
}

/// Parses every line before scoring anything. A partial table computed from the records that
/// happened to parse is the failure mode this tool exists to prevent.
fn parse_jsonl(path: &str, reader: impl BufRead) -> Result<Vec<RunRecord>, CliError> {
    let mut records = Vec::new();

    for (index, line) in reader.lines().enumerate() {
        let line = line.map_err(|source| CliError::Read {
            path: path.to_owned(),
            source,
        })?;
        if line.trim().is_empty() {
            continue;
        }
        let record =
            serde_json::from_str::<RunRecord>(&line).map_err(|source| CliError::Parse {
                path: path.to_owned(),
                line: index + 1,
                source,
            })?;
        records.push(record);
    }

    Ok(records)
}

fn write_table(
    out: &mut impl Write,
    records: usize,
    scores: &[BrandScore],
    health: &BenchmarkQuality,
    repeatability: f64,
) -> io::Result<()> {
    // The library returns brands in canonical (sorted) order; a human reading a benchmark wants the
    // ranking. Ties fall back to the canonical order so the table stays deterministic.
    let mut ranked: Vec<&BrandScore> = scores.iter().collect();
    ranked.sort_by(|a, b| {
        b.choice_share
            .partial_cmp(&a.choice_share)
            .unwrap_or(Ordering::Equal)
            .then_with(|| a.brand.cmp(&b.brand))
    });

    let brand_width = ranked
        .iter()
        .map(|entry| entry.brand.chars().count())
        .chain(std::iter::once("brand".len()))
        .max()
        .unwrap_or(5);
    let valid_weight = ranked
        .first()
        .map_or(0.0, |entry| entry.valid_decision_weight);
    let share_total: f64 = ranked.iter().map(|entry| entry.choice_share).sum();

    writeln!(out)?;
    writeln!(
        out,
        "CHOSEN scoring — {records} records, {} brands, {} live evaluations",
        ranked.len(),
        health.live_evaluations
    )?;
    writeln!(out)?;
    writeln!(
        out,
        "  {:<brand_width$}  {:>8}  {:>13}  {:>9}  {:>10}  {:>8}  {:>12}",
        "brand", "choice", "consideration", "mention", "conversion", "accuracy", "chosen wt"
    )?;
    writeln!(
        out,
        "  {:-<brand_width$}  {:->8}  {:->13}  {:->9}  {:->10}  {:->8}  {:->12}",
        "", "", "", "", "", "", ""
    )?;

    for entry in &ranked {
        writeln!(
            out,
            "  {:<brand_width$}  {:>8}  {:>13}  {:>9}  {:>10}  {:>8}  {:>12.3}",
            entry.brand,
            percent(entry.choice_share),
            percent(entry.consideration_share),
            percent(entry.mention_share),
            percent(entry.choice_conversion),
            percent(entry.constraint_accuracy),
            entry.chosen_weight,
        )?;
    }

    writeln!(out)?;
    writeln!(
        out,
        "  choice shares sum to {} of {valid_weight:.3} weighted valid decisions",
        percent(share_total)
    )?;

    writeln!(out)?;
    writeln!(out, "  instrument quality")?;
    writeln!(
        out,
        "    live evaluations       {:>8}",
        health.live_evaluations
    )?;
    writeln!(
        out,
        "    valid decisions        {:>8}",
        health.valid_decisions
    )?;
    writeln!(
        out,
        "    no-decision rate       {:>8}",
        percent(health.no_decision_rate)
    )?;
    writeln!(
        out,
        "    invalid rate           {:>8}",
        percent(health.invalid_rate)
    )?;
    writeln!(
        out,
        "    provider failure rate  {:>8}",
        percent(health.provider_failure_rate)
    )?;
    writeln!(
        out,
        "    choice stability       {:>8}   modal winner repeat rate within scenario x platform x variant",
        percent(repeatability)
    )?;
    writeln!(out)
}

fn percent(value: f64) -> String {
    format!("{:.2}%", value * 100.0)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn reads_options_and_one_input() {
        let args =
            parse_args(["--json".to_owned(), "corpus.jsonl".to_owned()].into_iter()).unwrap();
        assert!(args.json);
        assert_eq!(args.input.as_deref(), Some("corpus.jsonl"));
    }

    #[test]
    fn a_dash_means_stdin_not_an_option() {
        let args = parse_args(["-".to_owned()].into_iter()).unwrap();
        assert_eq!(args.input.as_deref(), Some("-"));
        assert!(!args.help);
    }

    #[test]
    fn rejects_unknown_options_and_second_inputs() {
        assert!(matches!(
            parse_args(["--totals".to_owned()].into_iter()),
            Err(CliError::UnknownOption(option)) if option == "--totals"
        ));
        assert!(matches!(
            parse_args(["a.jsonl".to_owned(), "b.jsonl".to_owned()].into_iter()),
            Err(CliError::TooManyInputs(..))
        ));
    }

    #[test]
    fn a_malformed_line_reports_its_number() {
        let input = "{\"not\":\"a record\"}\n";
        let error = parse_jsonl("corpus.jsonl", input.as_bytes()).unwrap_err();
        assert!(matches!(error, CliError::Parse { line: 1, .. }), "{error}");

        // Line numbering counts the blank lines it skips, or the number would point nowhere.
        let padded = "\n\n{\"not\":\"a record\"}\n";
        let error = parse_jsonl("corpus.jsonl", padded.as_bytes()).unwrap_err();
        assert!(matches!(error, CliError::Parse { line: 3, .. }), "{error}");
    }
}
