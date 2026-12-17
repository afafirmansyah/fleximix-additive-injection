use crate::parser::{ParsedAlarm, ParsedTransaction};

/// Transaction fingerprint: MAC + start_datetime + end_time + totaliser_start + totaliser_end.
/// Excludes Sno (reset behaviour unknown per OPEN_QUESTIONS #3).
pub fn transaction_fingerprint(row: &ParsedTransaction) -> String {
    format!(
        "{}|{}|{}|{}|{}",
        row.mac,
        row.transaction_date.as_deref().unwrap_or(""),
        row.start_time.as_deref().unwrap_or(""),
        row.totaliser_start_milli.unwrap_or(0),
        row.totaliser_end_milli.unwrap_or(0),
    )
}

/// Alarm fingerprint: MAC + timestamp + type + code + source_transaction_id.
pub fn alarm_fingerprint(row: &ParsedAlarm) -> String {
    format!(
        "{}|{}|{}|{}|{}",
        row.mac,
        row.alarm_at,
        row.alarm_type,
        row.alarm_code.as_deref().unwrap_or(""),
        row.source_transaction_id.as_deref().unwrap_or(""),
    )
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::parser::{ParsedAlarm, ParsedTransaction};

    fn make_tx(mac: &str, date: &str, start: &str, ts: i64, te: i64) -> ParsedTransaction {
        ParsedTransaction {
            raw_row: String::new(),
            sno: None,
            mac: mac.to_string(),
            transaction_date: Some(date.to_string()),
            start_time: Some(start.to_string()),
            end_time: None,
            totaliser_start_milli: Some(ts),
            totaliser_end_milli: Some(te),
            preset_milli: None,
            tt_comp_milli: None,
            start_epoch_raw: None,
            end_epoch_raw: None,
            start_epoch: None,
            end_epoch: None,
            ppm_milli: None,
            epoch_warn: false,
        }
    }

    #[test]
    fn test_duplicate_same_fingerprint() {
        let a = make_tx(
            "90:E5:B1:D8:1A:D4",
            "2026-12-15",
            "11:59:40",
            4_838_457_000,
            4_838_524_000,
        );
        let b = make_tx(
            "90:E5:B1:D8:1A:D4",
            "2026-12-15",
            "11:59:40",
            4_838_457_000,
            4_838_524_000,
        );
        assert_eq!(transaction_fingerprint(&a), transaction_fingerprint(&b));
    }

    #[test]
    fn test_different_fingerprint() {
        let a = make_tx(
            "90:E5:B1:D8:1A:D4",
            "2026-12-15",
            "11:59:40",
            4_838_457_000,
            4_838_524_000,
        );
        let b = make_tx(
            "90:E5:B1:D8:1A:D4",
            "2026-12-15",
            "13:08:50",
            4_838_524_000,
            4_838_624_000,
        );
        assert_ne!(transaction_fingerprint(&a), transaction_fingerprint(&b));
    }

    #[test]
    fn test_alarm_fingerprint() {
        let a = ParsedAlarm {
            raw_row: String::new(),
            source_transaction_id: Some("18".to_string()),
            alarm_at: "2026-12-15T13:09:00".to_string(),
            alarm_type: "Additive A Alarm".to_string(),
            alarm_code: Some("4".to_string()),
            description: None,
            mac: "90:E5:B1:D8:1A:D4".to_string(),
        };
        let b = a.clone();
        assert_eq!(alarm_fingerprint(&a), alarm_fingerprint(&b));
    }
}
