//! Cross-implementation agreement.
//!
//! The architecture claims one scoring definition with two implementations: this crate and
//! `lib/metrics/shares.ts`. A claim like that is worth exactly as much as the fixture that pins it,
//! so `tests/fixtures/agreement.jsonl` holds a small corpus in the precise shape
//! `scripts/export-corpus.ts` emits — a repeated cell, an invalid recommendation, a hedge and a
//! provider failure — and the expected scores below are computed by hand, not captured from a run.
//!
//! Hand computation, weights included:
//!
//! - weighted valid decisions  = 1 + 1 + 1                 = 3
//! - weighted live evaluations = 1 + 1 + 1 + 2 + 2         = 7   (the failure is not live)
//! - hoka   chosen 2, considered/mentioned 1 + 1 + 1 + 2 + 2 = 7
//! - nike   chosen 1, invalid 2, considered/mentioned       = 7
//! - brooks chosen 0, considered 0, mentioned 1 + 1 + 2     = 4
//!
//! The rate metrics are weighted the same way, which is the point of pinning them here: an earlier
//! version of `quality()` counted evaluations rather than weighting them, and the same named metric
//! then published two different numbers depending on which implementation produced it.
//!
//! - hedged weight  = 2                    of live 7        = 2/7
//! - invalid weight = 2                    of explicit 3+2  = 2/5
//! - failure weight = 0.5                  of all 7 + 0.5   = 1/15

use std::io::Write;
use std::process::{Command, Stdio};

use chosen_engine::{BrandScore, RunRecord, quality, score, stability};

const FIXTURE: &str = include_str!("fixtures/agreement.jsonl");
const EPSILON: f64 = 1e-12;

fn fixture() -> Vec<RunRecord> {
    FIXTURE
        .lines()
        .filter(|line| !line.trim().is_empty())
        .map(|line| serde_json::from_str(line).expect("every fixture line is a RunRecord"))
        .collect()
}

fn brand<'a>(scores: &'a [BrandScore], name: &str) -> &'a BrandScore {
    scores
        .iter()
        .find(|entry| entry.brand == name)
        .unwrap_or_else(|| panic!("{name} missing from the scored brands"))
}

#[track_caller]
fn near(label: &str, actual: f64, expected: f64) {
    assert!(
        (actual - expected).abs() < EPSILON,
        "{label}: got {actual}, expected {expected}"
    );
}

#[test]
fn the_fixture_scores_to_its_hand_computed_values() {
    let records = fixture();
    assert_eq!(records.len(), 19, "fixture size changed");

    let scores = score(&records).expect("the fixture is valid input");
    assert_eq!(
        scores
            .iter()
            .map(|entry| entry.brand.as_str())
            .collect::<Vec<_>>(),
        ["brooks", "hoka", "nike"],
        "brands are returned in canonical order"
    );

    let hoka = brand(&scores, "hoka");
    near(
        "hoka valid decision weight",
        hoka.valid_decision_weight,
        3.0,
    );
    near("hoka chosen weight", hoka.chosen_weight, 2.0);
    near("hoka considered weight", hoka.considered_weight, 7.0);
    near("hoka choice share", hoka.choice_share, 2.0 / 3.0);
    near("hoka consideration share", hoka.consideration_share, 1.0);
    near("hoka mention share", hoka.mention_share, 1.0);
    near("hoka conversion", hoka.choice_conversion, 2.0 / 7.0);
    near("hoka constraint accuracy", hoka.constraint_accuracy, 1.0);

    // Nike was explicitly selected twice: once validly, once over budget. Only the valid selection
    // is a win, and the breach shows up as constraint accuracy of 1 in 3 by weight.
    let nike = brand(&scores, "nike");
    near("nike chosen weight", nike.chosen_weight, 1.0);
    near("nike choice share", nike.choice_share, 1.0 / 3.0);
    near("nike consideration share", nike.consideration_share, 1.0);
    near("nike conversion", nike.choice_conversion, 1.0 / 7.0);
    near(
        "nike constraint accuracy",
        nike.constraint_accuracy,
        1.0 / 3.0,
    );

    // Named in three answers, shortlisted in none: the whole argument against visibility metrics.
    let brooks = brand(&scores, "brooks");
    near("brooks choice share", brooks.choice_share, 0.0);
    near(
        "brooks consideration share",
        brooks.consideration_share,
        0.0,
    );
    near("brooks mention share", brooks.mention_share, 4.0 / 7.0);
    near("brooks conversion", brooks.choice_conversion, 0.0);
    near(
        "brooks constraint accuracy",
        brooks.constraint_accuracy,
        1.0,
    );

    let total: f64 = scores.iter().map(|entry| entry.choice_share).sum();
    near("choice shares partition the valid decisions", total, 1.0);
}

#[test]
fn the_fixture_reports_its_hand_computed_quality_and_stability() {
    let records = fixture();
    let health = quality(&records).expect("the fixture is valid input");

    // Counts stay counts; the rates are weighted. The fixture is deliberately built so the two
    // readings disagree — the hedge and the invalid recommendation both carry weight 2 — so this
    // test fails loudly if anyone reverts the rates to counting evaluations.
    assert_eq!(health.live_evaluations, 5);
    assert_eq!(health.valid_decisions, 3);
    near("no-decision rate", health.no_decision_rate, 2.0 / 7.0);
    near("invalid rate", health.invalid_rate, 2.0 / 5.0);
    near(
        "provider failure rate",
        health.provider_failure_rate,
        1.0 / 15.0,
    );

    // One cell with three valid decisions, two of them agreeing. The invalid recommendation is not
    // a decision, so it forms no cell of its own.
    near("choice stability", stability(&records), 2.0 / 3.0);
}

/// The CLI is a view of the library, not a second implementation of it.
#[test]
fn the_cli_reports_exactly_what_the_library_computes() {
    let output = run_cli(&["--json"], FIXTURE);
    assert!(
        output.status.success(),
        "chosen-score failed: {}",
        String::from_utf8_lossy(&output.stderr)
    );

    let report: serde_json::Value =
        serde_json::from_slice(&output.stdout).expect("--json emits one JSON object");
    let records = fixture();
    let scores = score(&records).expect("the fixture is valid input");

    assert_eq!(report["records"].as_u64(), Some(records.len() as u64));
    near(
        "cli stability",
        report["stability"].as_f64().expect("stability is a number"),
        stability(&records),
    );
    near(
        "cli invalid rate",
        report["quality"]["invalid_rate"]
            .as_f64()
            .expect("invalid_rate is a number"),
        quality(&records)
            .expect("the fixture is valid input")
            .invalid_rate,
    );

    let reported = report["brands"].as_array().expect("brands is an array");
    assert_eq!(reported.len(), scores.len());
    for (emitted, computed) in reported.iter().zip(&scores) {
        assert_eq!(emitted["brand"].as_str(), Some(computed.brand.as_str()));
        near(
            "cli choice share",
            emitted["choice_share"]
                .as_f64()
                .expect("choice_share is a number"),
            computed.choice_share,
        );
        near(
            "cli mention share",
            emitted["mention_share"]
                .as_f64()
                .expect("mention_share is a number"),
            computed.mention_share,
        );
    }
}

/// A scoring tool that silently drops records it cannot read publishes a different benchmark than
/// the one it was handed, so an unparsable line has to stop the run and say where it is.
#[test]
fn the_cli_names_the_line_it_cannot_parse() {
    let mut input: String = FIXTURE.lines().take(2).collect::<Vec<_>>().join("\n");
    input.push_str("\n{\"run_id\":\"truncated\"}\n");
    input.push_str(FIXTURE.lines().nth(2).expect("fixture has a third line"));
    input.push('\n');

    let output = run_cli(&[], &input);
    assert!(
        !output.status.success(),
        "a malformed line must fail the run"
    );
    assert!(output.stdout.is_empty(), "no partial table may be printed");

    let stderr = String::from_utf8_lossy(&output.stderr);
    assert!(
        stderr.contains("<stdin>:3:"),
        "stderr did not name line 3: {stderr}"
    );
}

#[test]
fn the_cli_refuses_an_empty_input() {
    let output = run_cli(&[], "\n\n");
    assert!(!output.status.success(), "an empty input must fail the run");
    assert!(
        String::from_utf8_lossy(&output.stderr).contains("empty input"),
        "the refusal should say the input was empty"
    );
}

fn run_cli(args: &[&str], stdin: &str) -> std::process::Output {
    let mut child = Command::new(env!("CARGO_BIN_EXE_chosen-score"))
        .args(args)
        .stdin(Stdio::piped())
        .stdout(Stdio::piped())
        .stderr(Stdio::piped())
        .spawn()
        .expect("chosen-score is built before its integration tests run");

    child
        .stdin
        .take()
        .expect("stdin was piped")
        .write_all(stdin.as_bytes())
        .expect("chosen-score reads its whole input");

    child.wait_with_output().expect("chosen-score exits")
}
