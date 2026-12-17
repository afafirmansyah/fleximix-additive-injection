use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum CorrelationMethod {
    /// source_id match - disabled until OPEN_QUESTIONS #4 resolved
    SourceId,
    TimeWindow,
    Manual,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum Confidence {
    High,
    Medium,
    Low,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CorrelationResult {
    pub transaction_id: String,
    pub method: CorrelationMethod,
    pub confidence: Confidence,
}

/// Configuration for time-window correlation.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CorrelationConfig {
    /// Seconds before transaction start to include alarm (configurable default).
    pub window_before_s: i64,
    /// Seconds after transaction end to include alarm (configurable default).
    pub window_after_s: i64,
    /// Repeated alarm: same MAC+type+code N times within window_repeat_s.
    pub repeated_count: u32,
    pub repeated_window_s: i64,
}

impl Default for CorrelationConfig {
    fn default() -> Self {
        Self {
            window_before_s: 60,
            window_after_s: 60,
            repeated_count: 3,
            repeated_window_s: 1800,
        }
    }
}

/// A candidate transaction for correlation (minimal fields needed).
#[derive(Debug, Clone)]
pub struct TxCandidate {
    pub id: String,
    pub mac: String,
    pub start_epoch: Option<i64>,
    pub end_epoch: Option<i64>,
}

/// Correlate an alarm to transactions using time_window method.
/// source_id method is disabled (OPEN_QUESTIONS #4 unresolved).
pub fn correlate_time_window(
    alarm_mac: &str,
    alarm_epoch: Option<i64>,
    candidates: &[TxCandidate],
    config: &CorrelationConfig,
) -> Vec<CorrelationResult> {
    let Some(alarm_ts) = alarm_epoch else {
        return vec![];
    };

    let matches: Vec<&TxCandidate> = candidates
        .iter()
        .filter(|tx| {
            tx.mac == alarm_mac
                && tx
                    .start_epoch
                    .is_some_and(|s| alarm_ts >= s - config.window_before_s)
                && tx
                    .end_epoch
                    .is_some_and(|e| alarm_ts <= e + config.window_after_s)
        })
        .collect();

    let confidence = match matches.len() {
        0 => return vec![],
        1 => Confidence::Medium,
        _ => Confidence::Low,
    };

    matches
        .into_iter()
        .map(|tx| CorrelationResult {
            transaction_id: tx.id.clone(),
            method: CorrelationMethod::TimeWindow,
            confidence: confidence.clone(),
        })
        .collect()
}

#[cfg(test)]
mod tests {
    use super::*;

    fn make_tx(id: &str, mac: &str, start: i64, end: i64) -> TxCandidate {
        TxCandidate {
            id: id.to_string(),
            mac: mac.to_string(),
            start_epoch: Some(start),
            end_epoch: Some(end),
        }
    }

    #[test]
    fn test_zero_candidates() {
        let result = correlate_time_window(
            "AA:BB:CC:DD:EE:FF",
            Some(1000),
            &[],
            &CorrelationConfig::default(),
        );
        assert!(result.is_empty());
    }

    #[test]
    fn test_one_candidate_medium_confidence() {
        let tx = make_tx("tx1", "AA:BB:CC:DD:EE:FF", 1000, 1010);
        let result = correlate_time_window(
            "AA:BB:CC:DD:EE:FF",
            Some(1005),
            &[tx],
            &CorrelationConfig::default(),
        );
        assert_eq!(result.len(), 1);
        assert_eq!(result[0].confidence, Confidence::Medium);
    }

    #[test]
    fn test_several_candidates_low_confidence() {
        let txs = vec![
            make_tx("tx1", "AA:BB:CC:DD:EE:FF", 1000, 1010),
            make_tx("tx2", "AA:BB:CC:DD:EE:FF", 1005, 1015),
        ];
        let result = correlate_time_window(
            "AA:BB:CC:DD:EE:FF",
            Some(1007),
            &txs,
            &CorrelationConfig::default(),
        );
        assert_eq!(result.len(), 2);
        assert!(result.iter().all(|r| r.confidence == Confidence::Low));
    }

    #[test]
    fn test_unlinked_alarm_no_epoch() {
        let tx = make_tx("tx1", "AA:BB:CC:DD:EE:FF", 1000, 1010);
        let result = correlate_time_window(
            "AA:BB:CC:DD:EE:FF",
            None,
            &[tx],
            &CorrelationConfig::default(),
        );
        assert!(result.is_empty());
    }

    #[test]
    fn test_wrong_mac_no_match() {
        let tx = make_tx("tx1", "AA:BB:CC:DD:EE:FF", 1000, 1010);
        let result = correlate_time_window(
            "11:22:33:44:55:66",
            Some(1005),
            &[tx],
            &CorrelationConfig::default(),
        );
        assert!(result.is_empty());
    }
}
