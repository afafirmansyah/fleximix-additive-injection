use rust_decimal::Decimal;
use rust_decimal_macros::dec;
use serde::{Deserialize, Serialize};

/// Source for "issued" quantity. Unconfirmed - configurable.
#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[derive(Default)]
#[serde(rename_all = "snake_case")]
pub enum IssuedSource {
    /// issued = totaliser_end - totaliser_start (default, unconfirmed)
    #[default]
    TotaliserDelta,
    /// issued = tt_comp (unconfirmed alternative)
    TtComp,
}


/// Versioned calculation configuration. All unconfirmed fields are labelled.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalcConfig {
    /// Rule version printed on reports.
    pub version: u32,
    /// Source for issued quantity (unconfirmed).
    pub issued_source: IssuedSource,
    /// Unit label for volume (unconfirmed).
    pub unit_label: String,
    /// Deviation threshold % for exception flag (configurable default).
    pub deviation_threshold_pct: Decimal,
    /// Duration threshold seconds for exception flag (configurable default).
    pub duration_threshold_s: i64,
    /// Totaliser rollover maximum. None = rollover disabled (unconfirmed).
    pub totaliser_max: Option<i64>,
}

impl Default for CalcConfig {
    fn default() -> Self {
        Self {
            version: 1,
            issued_source: IssuedSource::default(),
            unit_label: "unit (unconfirmed)".to_string(),
            deviation_threshold_pct: dec!(5),
            duration_threshold_s: 600,
            totaliser_max: None,
        }
    }
}

/// Result of calculating a single transaction row.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CalcResult {
    /// totaliser_end - totaliser_start (milli units)
    pub totaliser_delta_milli: i64,
    /// issued quantity in milli units
    pub issued_milli: i64,
    /// issued - preset (milli units)
    pub difference_milli: i64,
    /// difference / preset * 100; None if preset is 0 or missing
    pub deviation_pct: Option<Decimal>,
    /// duration in seconds; None if invalid
    pub duration_s: Option<i64>,
    /// true if delta is negative
    pub is_abnormal_delta: bool,
    /// true if deviation exceeds threshold
    pub is_abnormal_deviation: bool,
    /// true if duration exceeds threshold
    pub is_abnormal_duration: bool,
}

/// Calculate derived values for a transaction row.
/// All inputs are in milli units (INTEGER * 1000).
pub fn calculate(
    config: &CalcConfig,
    totaliser_start_milli: i64,
    totaliser_end_milli: i64,
    preset_milli: Option<i64>,
    tt_comp_milli: Option<i64>,
    start_epoch: Option<i64>,
    end_epoch: Option<i64>,
) -> CalcResult {
    let delta = totaliser_end_milli - totaliser_start_milli;
    let is_abnormal_delta = delta < 0;

    let issued_milli = match config.issued_source {
        IssuedSource::TotaliserDelta => delta,
        IssuedSource::TtComp => tt_comp_milli.unwrap_or(delta),
    };

    let preset = preset_milli.unwrap_or(0);
    let difference_milli = issued_milli - preset;

    let deviation_pct = if preset != 0 {
        let p = Decimal::from(preset);
        let d = Decimal::from(difference_milli);
        let pct = (d / p * dec!(100)).round_dp(2);
        Some(pct)
    } else {
        None
    };

    let duration_s = match (start_epoch, end_epoch) {
        (Some(s), Some(e)) if e >= s => Some(e - s),
        _ => None,
    };

    let is_abnormal_deviation = deviation_pct
        .map(|p| p.abs() > config.deviation_threshold_pct)
        .unwrap_or(false);

    let is_abnormal_duration = duration_s
        .map(|d| d > config.duration_threshold_s)
        .unwrap_or(false);

    CalcResult {
        totaliser_delta_milli: delta,
        issued_milli,
        difference_milli,
        deviation_pct,
        duration_s,
        is_abnormal_delta,
        is_abnormal_deviation,
        is_abnormal_duration,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn cfg() -> CalcConfig {
        CalcConfig::default()
    }

    /// Helper: inputs and expected are in whole units; internally scaled *1000
    fn calc(start: i64, end: i64, preset: i64) -> CalcResult {
        calculate(
            &cfg(),
            start * 1000,
            end * 1000,
            Some(preset * 1000),
            None,
            None,
            None,
        )
    }

    #[test]
    fn test_vectors() {
        // | 4838457 | 4838524 | 100 | 67 | -33 | -33.00 |
        let r = calc(4_838_457, 4_838_524, 100);
        assert_eq!(r.totaliser_delta_milli, 67_000);
        assert_eq!(r.difference_milli, -33_000);
        assert_eq!(r.deviation_pct, Some(dec!(-33.00)));
        assert!(!r.is_abnormal_delta);

        // | 1000 | 1100 | 100 | 100 | 0 | 0.00 |
        let r = calc(1000, 1100, 100);
        assert_eq!(r.totaliser_delta_milli, 100_000);
        assert_eq!(r.difference_milli, 0);
        assert_eq!(r.deviation_pct, Some(dec!(0.00)));

        // | 1000 | 1105 | 100 | 105 | 5 | 5.00 |
        let r = calc(1000, 1105, 100);
        assert_eq!(r.totaliser_delta_milli, 105_000);
        assert_eq!(r.difference_milli, 5_000);
        assert_eq!(r.deviation_pct, Some(dec!(5.00)));

        // | 1000 | 1000 | 100 | 0 | -100 | -100.00 |
        let r = calc(1000, 1000, 100);
        assert_eq!(r.totaliser_delta_milli, 0);
        assert_eq!(r.difference_milli, -100_000);
        assert_eq!(r.deviation_pct, Some(dec!(-100.00)));

        // | 1000 | 990 | 100 | -10 | -110 | -110.00, flag abnormal |
        let r = calc(1000, 990, 100);
        assert_eq!(r.totaliser_delta_milli, -10_000);
        assert_eq!(r.difference_milli, -110_000);
        assert_eq!(r.deviation_pct, Some(dec!(-110.00)));
        assert!(r.is_abnormal_delta);

        // | 1000 | 1010 | 0 | 10 | 10 | NULL |
        let r = calc(1000, 1010, 0);
        assert_eq!(r.totaliser_delta_milli, 10_000);
        assert_eq!(r.difference_milli, 10_000);
        assert_eq!(r.deviation_pct, None);
    }

    #[test]
    fn test_duration() {
        let r = calculate(
            &cfg(),
            0,
            1000,
            None,
            None,
            Some(1_000_000),
            Some(1_000_003),
        );
        assert_eq!(r.duration_s, Some(3));
    }

    #[test]
    fn test_duration_invalid() {
        let r = calculate(
            &cfg(),
            0,
            1000,
            None,
            None,
            Some(1_000_005),
            Some(1_000_003),
        );
        assert_eq!(r.duration_s, None);
    }
}
