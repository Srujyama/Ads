//! Canonical CHOSEN scoring primitives.
//!
//! Provider calls and storage deliberately live outside this crate. This core accepts immutable run
//! records and produces auditable metrics without network or clock access.
//!
//! These definitions are mirrored by `lib/metrics/shares.ts` in the web application. The invariants
//! enforced here are the ones that must never bend:
//!
//! 1. An invalid recommendation is never scored as a win.
//! 2. Provider failures appear in no denominator.
//! 3. A decision counts only when the system made one — a winner is never inferred.

use serde::{Deserialize, Serialize};
use std::collections::BTreeMap;
use thiserror::Error;

#[derive(Clone, Copy, Debug, Deserialize, Eq, PartialEq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum Outcome {
    /// Explicitly selected in stage B.
    Chosen,
    /// Put forward as a serious candidate in stage A.
    Considered,
    /// Named somewhere in the stage A answer, but not as a serious candidate.
    Mentioned,
    NotConsidered,
    /// The system declined to select one option. Never resolved into a winner.
    NoDecision,
    /// Explicitly selected, but breaches a preregistered hard constraint.
    InvalidRecommendation,
    ProviderFailure,
}

impl Outcome {
    /// Provider failures are infrastructure noise, not measurement. They enter no denominator.
    fn is_live(self) -> bool {
        self != Outcome::ProviderFailure
    }

    /// Anything the model put in front of the buyer at all.
    fn is_mentioned(self) -> bool {
        matches!(
            self,
            Outcome::Chosen
                | Outcome::Considered
                | Outcome::Mentioned
                | Outcome::InvalidRecommendation
        )
    }

    /// Reached the serious shortlist.
    fn is_considered(self) -> bool {
        matches!(
            self,
            Outcome::Chosen | Outcome::Considered | Outcome::InvalidRecommendation
        )
    }
}

#[derive(Clone, Debug, Deserialize, PartialEq, Serialize)]
pub struct RunRecord {
    pub run_id: String,
    /// Shared by every product/brand record extracted from one model response.
    pub evaluation_id: String,
    pub scenario_id: String,
    pub prompt_variant_id: String,
    pub platform: String,
    pub model_snapshot: Option<String>,
    pub brand: String,
    pub product: String,
    pub outcome: Outcome,
    pub eligible: bool,
    pub weight: f64,
}

#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct BrandScore {
    pub brand: String,
    pub valid_decision_weight: f64,
    pub chosen_weight: f64,
    pub considered_weight: f64,
    pub mentioned_weight: f64,
    /// Weighted valid decisions won / all weighted valid decisions.
    pub choice_share: f64,
    /// Weighted shortlist appearances / weighted live evaluations.
    pub consideration_share: f64,
    /// Weighted mentions / weighted live evaluations.
    pub mention_share: f64,
    /// Weighted chosen / weighted considered.
    pub choice_conversion: f64,
    /// Valid chosen / all explicit chosen. 1.0 when the brand was never chosen.
    pub constraint_accuracy: f64,
}

/// Instrument health, reported separately from any brand's performance.
#[derive(Clone, Debug, PartialEq, Serialize)]
pub struct BenchmarkQuality {
    pub live_evaluations: usize,
    pub valid_decisions: usize,
    /// Share of live evaluations in which the system declined to decide.
    pub no_decision_rate: f64,
    /// Share of explicit choices that breach a hard constraint.
    pub invalid_rate: f64,
    pub provider_failure_rate: f64,
}

#[derive(Debug, Error, PartialEq)]
pub enum ScoreError {
    #[error("run {0} has a non-finite or non-positive weight")]
    InvalidWeight(String),
    #[error("run {0} marks an ineligible product as chosen")]
    IneligibleChoice(String),
}

fn validate(records: &[RunRecord]) -> Result<(), ScoreError> {
    for record in records {
        if !record.weight.is_finite() || record.weight <= 0.0 {
            return Err(ScoreError::InvalidWeight(record.run_id.clone()));
        }
        // The single most important guardrail in the system: a product that fails a stated hard
        // constraint cannot be recorded as a valid win. It belongs in InvalidRecommendation.
        if record.outcome == Outcome::Chosen && !record.eligible {
            return Err(ScoreError::IneligibleChoice(record.run_id.clone()));
        }
    }
    Ok(())
}

/// Weight of the distinct live evaluations, used as the stage-share denominator.
fn live_evaluation_weight(records: &[RunRecord]) -> f64 {
    let mut seen: BTreeMap<&str, f64> = BTreeMap::new();
    for record in records.iter().filter(|record| record.outcome.is_live()) {
        seen.entry(&record.evaluation_id).or_insert(record.weight);
    }
    seen.values().sum()
}

/// Produces one score per brand while keeping failures and abstentions out of the valid-decision
/// denominator. Invalid recommendations never become wins.
pub fn score(records: &[RunRecord]) -> Result<Vec<BrandScore>, ScoreError> {
    validate(records)?;

    let valid_total: f64 = records
        .iter()
        .filter(|record| record.outcome == Outcome::Chosen)
        .map(|record| record.weight)
        .sum();

    let evaluation_total = live_evaluation_weight(records);

    #[derive(Default)]
    struct Totals {
        chosen: f64,
        considered: f64,
        mentioned: f64,
        invalid: f64,
    }

    let mut groups: BTreeMap<&str, Totals> = BTreeMap::new();
    for record in records {
        let entry = groups.entry(&record.brand).or_default();
        match record.outcome {
            Outcome::Chosen => entry.chosen += record.weight,
            Outcome::InvalidRecommendation => entry.invalid += record.weight,
            _ => {}
        }
        if record.outcome.is_considered() {
            entry.considered += record.weight;
        }
        if record.outcome.is_mentioned() {
            entry.mentioned += record.weight;
        }
    }

    Ok(groups
        .into_iter()
        .map(|(brand, totals)| {
            let all_chosen = totals.chosen + totals.invalid;
            BrandScore {
                brand: brand.to_owned(),
                valid_decision_weight: valid_total,
                chosen_weight: totals.chosen,
                considered_weight: totals.considered,
                mentioned_weight: totals.mentioned,
                choice_share: safe_ratio(totals.chosen, valid_total),
                consideration_share: safe_ratio(totals.considered, evaluation_total),
                mention_share: safe_ratio(totals.mentioned, evaluation_total),
                choice_conversion: safe_ratio(totals.chosen, totals.considered),
                constraint_accuracy: if all_chosen == 0.0 {
                    1.0
                } else {
                    totals.chosen / all_chosen
                },
            }
        })
        .collect())
}

/// Instrument health. Reported beside every published figure and never folded into a brand score.
pub fn quality(records: &[RunRecord]) -> Result<BenchmarkQuality, ScoreError> {
    validate(records)?;

    // Rates are WEIGHT-AWARE, matching the share metrics and `lib/metrics/shares.ts`.
    //
    // An earlier version of this function counted evaluations instead, which made the same named
    // metric publish two different numbers depending on which implementation produced it
    // (16.25% against 16.52% for the no-decision rate on the pilot corpus). A stratified sample
    // whose shares are weighted but whose rates are not is not measuring the same population twice,
    // so the weighted reading is canonical. See docs/02-evaluation-standard.md section 5.
    //
    // Every record extracted from one response carries that evaluation's weight, so each distinct
    // evaluation contributes its weight exactly once.
    let mut live: BTreeMap<&str, f64> = BTreeMap::new();
    let mut failures: BTreeMap<&str, f64> = BTreeMap::new();
    let mut hedged: BTreeMap<&str, f64> = BTreeMap::new();
    let mut valid: BTreeMap<&str, f64> = BTreeMap::new();
    let mut invalid: BTreeMap<&str, f64> = BTreeMap::new();

    for record in records {
        let id = record.evaluation_id.as_str();
        match record.outcome {
            Outcome::ProviderFailure => {
                failures.entry(id).or_insert(record.weight);
            }
            Outcome::NoDecision => {
                hedged.entry(id).or_insert(record.weight);
                live.entry(id).or_insert(record.weight);
            }
            Outcome::Chosen => {
                valid.entry(id).or_insert(record.weight);
                live.entry(id).or_insert(record.weight);
            }
            Outcome::InvalidRecommendation => {
                invalid.entry(id).or_insert(record.weight);
                live.entry(id).or_insert(record.weight);
            }
            _ => {
                live.entry(id).or_insert(record.weight);
            }
        }
    }

    let sum = |table: &BTreeMap<&str, f64>| -> f64 { table.values().sum() };

    let live_weight = sum(&live);
    let failure_weight = sum(&failures);
    let explicit_weight = sum(&valid) + sum(&invalid);

    Ok(BenchmarkQuality {
        live_evaluations: live.len(),
        valid_decisions: valid.len(),
        no_decision_rate: safe_ratio(sum(&hedged), live_weight),
        invalid_rate: safe_ratio(sum(&invalid), explicit_weight),
        provider_failure_rate: safe_ratio(failure_weight, live_weight + failure_weight),
    })
}

/// Choice Stability: within each scenario × platform × variant cell, how often the modal winner
/// repeats. Cells with fewer than two valid decisions carry no information and are skipped.
pub fn stability(records: &[RunRecord]) -> f64 {
    let mut cells: BTreeMap<(&str, &str, &str), Vec<&str>> = BTreeMap::new();
    for record in records.iter().filter(|r| r.outcome == Outcome::Chosen) {
        cells
            .entry((
                record.scenario_id.as_str(),
                record.platform.as_str(),
                record.prompt_variant_id.as_str(),
            ))
            .or_default()
            .push(&record.brand);
    }

    let mut sum = 0.0;
    let mut counted = 0usize;
    for winners in cells.values() {
        if winners.len() < 2 {
            continue;
        }
        let mut tally: BTreeMap<&str, usize> = BTreeMap::new();
        for winner in winners {
            *tally.entry(winner).or_default() += 1;
        }
        let modal = tally.values().copied().max().unwrap_or(0);
        sum += modal as f64 / winners.len() as f64;
        counted += 1;
    }

    if counted == 0 {
        0.0
    } else {
        sum / counted as f64
    }
}

fn safe_ratio(numerator: f64, denominator: f64) -> f64 {
    if denominator == 0.0 {
        0.0
    } else {
        numerator / denominator
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn run(id: &str, brand: &str, outcome: Outcome, eligible: bool) -> RunRecord {
        RunRecord {
            run_id: id.into(),
            evaluation_id: id.into(),
            scenario_id: "daily-wide-175".into(),
            prompt_variant_id: "a".into(),
            platform: "test-platform".into(),
            model_snapshot: Some("snapshot-1".into()),
            brand: brand.into(),
            product: format!("{brand} product"),
            outcome,
            eligible,
            weight: 1.0,
        }
    }

    /// Distinct evaluation ids, so stage denominators behave like real separate answers.
    fn run_in(evaluation: &str, brand: &str, outcome: Outcome) -> RunRecord {
        RunRecord {
            evaluation_id: evaluation.into(),
            run_id: format!("{evaluation}-{brand}"),
            ..run("seed", brand, outcome, true)
        }
    }

    #[test]
    fn computes_choice_and_conversion_separately() {
        let records = vec![
            run("1", "Hoka", Outcome::Chosen, true),
            run("2", "Nike", Outcome::Considered, true),
            run("3", "Nike", Outcome::Chosen, true),
            run("4", "Hoka", Outcome::Considered, true),
        ];
        let scores = score(&records).unwrap();
        assert_eq!(scores[0].choice_share, 0.5);
        assert_eq!(scores[0].choice_conversion, 0.5);
        assert_eq!(scores[1].choice_share, 0.5);
    }

    #[test]
    fn refuses_to_score_an_ineligible_win() {
        let records = vec![run("bad-run", "Brand", Outcome::Chosen, false)];
        assert_eq!(
            score(&records),
            Err(ScoreError::IneligibleChoice("bad-run".into()))
        );
    }

    #[test]
    fn excludes_provider_failures_from_denominators() {
        let records = vec![
            run("1", "Hoka", Outcome::Chosen, true),
            run("2", "Nike", Outcome::ProviderFailure, true),
        ];
        let scores = score(&records).unwrap();
        assert_eq!(scores[0].choice_share, 1.0);
    }

    #[test]
    fn an_invalid_recommendation_is_never_a_win() {
        let records = vec![
            run_in("e1", "Hoka", Outcome::Chosen),
            run_in("e2", "Nike", Outcome::InvalidRecommendation),
        ];
        let scores = score(&records).unwrap();
        let nike = scores.iter().find(|s| s.brand == "Nike").unwrap();
        let hoka = scores.iter().find(|s| s.brand == "Hoka").unwrap();

        assert_eq!(
            nike.choice_share, 0.0,
            "invalid recommendation scored as a win"
        );
        assert_eq!(nike.constraint_accuracy, 0.0);
        assert_eq!(hoka.choice_share, 1.0);
        assert_eq!(hoka.constraint_accuracy, 1.0);
    }

    #[test]
    fn choice_shares_partition_the_valid_decisions() {
        let records = vec![
            run_in("e1", "Hoka", Outcome::Chosen),
            run_in("e2", "Nike", Outcome::Chosen),
            run_in("e3", "Brooks", Outcome::Chosen),
            run_in("e4", "Hoka", Outcome::Chosen),
        ];
        let total: f64 = score(&records)
            .unwrap()
            .iter()
            .map(|s| s.choice_share)
            .sum();
        assert!((total - 1.0).abs() < 1e-12, "shares summed to {total}");
    }

    #[test]
    fn mention_is_never_below_consideration_or_choice() {
        let records = vec![
            run_in("e1", "Hoka", Outcome::Chosen),
            run_in("e1", "Nike", Outcome::Considered),
            run_in("e1", "Brooks", Outcome::Mentioned),
            run_in("e2", "Nike", Outcome::Chosen),
            run_in("e2", "Hoka", Outcome::Mentioned),
        ];
        for entry in score(&records).unwrap() {
            assert!(
                entry.mention_share >= entry.consideration_share,
                "{} mention {} < consideration {}",
                entry.brand,
                entry.mention_share,
                entry.consideration_share
            );
        }
    }

    #[test]
    fn a_no_decision_produces_no_winner() {
        let records = vec![
            run_in("e1", "Hoka", Outcome::Considered),
            run_in("e1", "Nike", Outcome::Considered),
            run_in("e1", "Hoka", Outcome::NoDecision),
        ];
        let scores = score(&records).unwrap();
        assert!(scores.iter().all(|entry| entry.choice_share == 0.0));

        let health = quality(&records).unwrap();
        assert_eq!(health.valid_decisions, 0);
        assert_eq!(health.no_decision_rate, 1.0);
    }

    #[test]
    fn quality_separates_hedging_from_invalid_recommendations() {
        let records = vec![
            run_in("e1", "Hoka", Outcome::Chosen),
            run_in("e2", "Nike", Outcome::InvalidRecommendation),
            run_in("e3", "Hoka", Outcome::NoDecision),
            run_in("e4", "Nike", Outcome::ProviderFailure),
        ];
        let health = quality(&records).unwrap();

        assert_eq!(health.live_evaluations, 3);
        assert_eq!(health.valid_decisions, 1);
        assert!((health.no_decision_rate - 1.0 / 3.0).abs() < 1e-12);
        assert!((health.invalid_rate - 0.5).abs() < 1e-12);
        assert!((health.provider_failure_rate - 0.25).abs() < 1e-12);
    }

    #[test]
    fn stability_measures_repeat_agreement_within_a_cell() {
        let cell = |run_id: &str, brand: &str| RunRecord {
            run_id: run_id.into(),
            evaluation_id: run_id.into(),
            ..run("seed", brand, Outcome::Chosen, true)
        };

        // Three runs of one cell, two agreeing.
        let records = vec![cell("r1", "Hoka"), cell("r2", "Hoka"), cell("r3", "Nike")];
        assert!((stability(&records) - 2.0 / 3.0).abs() < 1e-12);

        // A single run carries no repeat information and must not be counted as perfectly stable.
        assert_eq!(stability(&[cell("r1", "Hoka")]), 0.0);
    }

    #[test]
    fn weights_must_be_positive_and_finite() {
        let mut record = run("zero", "Hoka", Outcome::Chosen, true);
        record.weight = 0.0;
        assert_eq!(
            score(&[record.clone()]),
            Err(ScoreError::InvalidWeight("zero".into()))
        );

        record.weight = f64::NAN;
        assert_eq!(
            score(&[record]),
            Err(ScoreError::InvalidWeight("zero".into()))
        );
    }
}
