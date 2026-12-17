use crate::error::CoreError;
use crate::mac::normalize_mac;
use serde::{Deserialize, Serialize};

/// Date order setting for import (per-import, never guessed silently).
#[derive(Debug, Clone, Copy, Serialize, Deserialize, PartialEq)]
#[derive(Default)]
#[serde(rename_all = "snake_case")]
pub enum DateOrder {
    /// MM/DD/YYYY
    #[default]
    Mdy,
    /// DD/MM/YYYY
    Dmy,
}


/// A parsed transaction row (all raw text preserved).
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedTransaction {
    pub raw_row: String,
    pub sno: Option<String>,
    pub mac: String,
    /// ISO-8601 local date string, e.g. "2026-12-15"
    pub transaction_date: Option<String>,
    pub start_time: Option<String>,
    pub end_time: Option<String>,
    pub totaliser_start_milli: Option<i64>,
    pub totaliser_end_milli: Option<i64>,
    pub preset_milli: Option<i64>,
    pub tt_comp_milli: Option<i64>,
    /// Raw epoch text (may be scientific notation - precision lost)
    pub start_epoch_raw: Option<String>,
    pub end_epoch_raw: Option<String>,
    /// Parsed epoch (None if scientific notation or invalid)
    pub start_epoch: Option<i64>,
    pub end_epoch: Option<i64>,
    pub ppm_milli: Option<i64>,
    pub epoch_warn: bool,
}

/// A parsed alarm row.
#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ParsedAlarm {
    pub raw_row: String,
    pub source_transaction_id: Option<String>,
    /// ISO-8601 local datetime string
    pub alarm_at: String,
    pub alarm_type: String,
    pub alarm_code: Option<String>,
    pub description: Option<String>,
    pub mac: String,
}

/// Row-level parse result.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(tag = "status", rename_all = "snake_case")]
pub enum RowResult<T> {
    Ok(T),
    Warning { row: T, warnings: Vec<String> },
    Rejected { reason: String, raw_row: String },
}

/// Parse a single transaction CSV row (fields as text).
pub fn parse_transaction_row(
    fields: &[&str],
    headers: &[String],
    date_order: DateOrder,
    row_num: usize,
) -> RowResult<ParsedTransaction> {
    let raw_row = fields.join(",");
    let get = |name: &str| -> Option<&str> {
        headers
            .iter()
            .position(|h| normalize_header(h) == normalize_header(name))
            .and_then(|i| fields.get(i).copied())
            .map(str::trim)
            .filter(|s| !s.is_empty())
    };

    // Mandatory fields
    let mac_raw = match get("FID") {
        Some(v) => v,
        None => {
            return RowResult::Rejected {
                reason: "Missing mandatory column: FID".into(),
                raw_row,
            }
        }
    };
    let mac = match normalize_mac(mac_raw) {
        Ok(m) => m,
        Err(e) => {
            return RowResult::Rejected {
                reason: e.to_string(),
                raw_row,
            }
        }
    };

    let date_raw = get("Date");
    let mut warnings = Vec::new();

    // Check for Excel overflow
    let transaction_date = match date_raw {
        Some(d) if d.contains('#') => {
            warnings.push(CoreError::ExcelOverflow.to_string());
            None
        }
        Some(d) => match parse_date(d, date_order) {
            Ok(iso) => Some(iso),
            Err(e) => {
                return RowResult::Rejected {
                    reason: format!("Row {row_num}: {e}"),
                    raw_row,
                };
            }
        },
        None => {
            return RowResult::Rejected {
                reason: format!("Row {row_num}: Missing mandatory column: Date"),
                raw_row,
            };
        }
    };

    // If date is missing due to overflow, reject
    if transaction_date.is_none() {
        return RowResult::Rejected {
            reason: "Date column shows '########' (Excel overflow). Use the original device file."
                .into(),
            raw_row,
        };
    }

    let totaliser_start_milli = match get("Totaliser Start") {
        Some(v) => match parse_integer_milli(v) {
            Ok(n) => Some(n),
            Err(e) => {
                return RowResult::Rejected {
                    reason: format!("Row {row_num}: Totaliser Start: {e}"),
                    raw_row,
                }
            }
        },
        None => {
            return RowResult::Rejected {
                reason: format!("Row {row_num}: Missing mandatory column: Totaliser Start"),
                raw_row,
            }
        }
    };

    let totaliser_end_milli = match get("Totaliser End") {
        Some(v) => match parse_integer_milli(v) {
            Ok(n) => Some(n),
            Err(e) => {
                return RowResult::Rejected {
                    reason: format!("Row {row_num}: Totaliser End: {e}"),
                    raw_row,
                }
            }
        },
        None => {
            warnings.push(format!("Row {row_num}: Missing Totaliser End"));
            None
        }
    };

    if totaliser_end_milli.is_none() {
        return RowResult::Rejected {
            reason: format!("Row {row_num}: Missing mandatory column: Totaliser End"),
            raw_row,
        };
    }

    let preset_milli = match get("Preset Volume") {
        Some(v) => match parse_integer_milli(v) {
            Ok(n) => Some(n),
            Err(e) => {
                return RowResult::Rejected {
                    reason: format!("Row {row_num}: Preset Volume: {e}"),
                    raw_row,
                }
            }
        },
        None => {
            return RowResult::Rejected {
                reason: format!("Row {row_num}: Missing mandatory column: Preset Volume"),
                raw_row,
            }
        }
    };

    // Optional fields
    let start_time = get("Start time").map(str::to_string);
    let end_time = get("End Time").map(str::to_string);
    let sno = get("Sno.").or_else(|| get("Sno")).map(str::to_string);
    let tt_comp_milli = get("TT Comp").and_then(|v| parse_integer_milli(v).ok());
    let ppm_milli = get("PPM").and_then(|v| parse_integer_milli(v).ok());

    // Epoch: scientific notation loses precision
    let start_epoch_raw = get("Start Epoch").map(str::to_string);
    let end_epoch_raw = get("End Epoch").map(str::to_string);
    let mut epoch_warn = false;

    let start_epoch = start_epoch_raw.as_deref().and_then(|v| {
        if is_scientific(v) {
            epoch_warn = true;
            None
        } else {
            v.parse::<i64>().ok()
        }
    });
    let end_epoch = end_epoch_raw.as_deref().and_then(|v| {
        if is_scientific(v) {
            epoch_warn = true;
            None
        } else {
            v.parse::<i64>().ok()
        }
    });
    if epoch_warn {
        warnings.push(
            "Epoch values in scientific notation (precision lost); using Date+time instead.".into(),
        );
    }

    let row = ParsedTransaction {
        raw_row,
        sno,
        mac,
        transaction_date,
        start_time,
        end_time,
        totaliser_start_milli,
        totaliser_end_milli,
        preset_milli,
        tt_comp_milli,
        start_epoch_raw,
        end_epoch_raw,
        start_epoch,
        end_epoch,
        ppm_milli,
        epoch_warn,
    };

    if warnings.is_empty() {
        RowResult::Ok(row)
    } else {
        RowResult::Warning { row, warnings }
    }
}

/// Parse a single alarm CSV row.
pub fn parse_alarm_row(
    fields: &[&str],
    headers: &[String],
    row_num: usize,
) -> RowResult<ParsedAlarm> {
    let raw_row = fields.join(",");
    let get = |name: &str| -> Option<&str> {
        headers
            .iter()
            .position(|h| normalize_header(h) == normalize_header(name))
            .and_then(|i| fields.get(i).copied())
            .map(str::trim)
            .filter(|s| !s.is_empty())
    };

    let mac_raw = match get("Device_MAC") {
        Some(v) => v,
        None => {
            return RowResult::Rejected {
                reason: "Missing mandatory column: Device_MAC".into(),
                raw_row,
            }
        }
    };
    let mac = match normalize_mac(mac_raw) {
        Ok(m) => m,
        Err(e) => {
            return RowResult::Rejected {
                reason: e.to_string(),
                raw_row,
            }
        }
    };

    let alarm_type = match get("Alarm_Type") {
        Some(v) => v.to_string(),
        None => {
            return RowResult::Rejected {
                reason: "Missing mandatory column: Alarm_Type".into(),
                raw_row,
            }
        }
    };

    let alarm_at = match get("Timestamp") {
        Some(v) => match parse_datetime(v) {
            Ok(dt) => dt,
            Err(e) => {
                return RowResult::Rejected {
                    reason: format!("Row {row_num}: Timestamp: {e}"),
                    raw_row,
                }
            }
        },
        None => {
            return RowResult::Rejected {
                reason: "Missing mandatory column: Timestamp".into(),
                raw_row,
            }
        }
    };

    let row = ParsedAlarm {
        raw_row,
        source_transaction_id: get("Transaction_ID").map(str::to_string),
        alarm_at,
        alarm_type,
        alarm_code: get("Alarm_Code").map(str::to_string),
        description: get("Alarm_Description").map(str::to_string),
        mac,
    };

    RowResult::Ok(row)
}

fn normalize_header(h: &str) -> String {
    h.chars()
        .filter(|c| c.is_alphanumeric())
        .collect::<String>()
        .to_lowercase()
}

/// Parse integer from text, scale by 1000 (milli).
fn parse_integer_milli(s: &str) -> Result<i64, String> {
    s.trim()
        .parse::<i64>()
        .map(|n| n * 1000)
        .map_err(|_| format!("Cannot parse integer: '{s}'"))
}

fn is_scientific(s: &str) -> bool {
    s.contains('E') || s.contains('e')
}

/// Parse date string to ISO-8601 date (YYYY-MM-DD).
pub fn parse_date(s: &str, order: DateOrder) -> Result<String, CoreError> {
    let parts: Vec<&str> = s.split('/').collect();
    if parts.len() != 3 {
        return Err(CoreError::InvalidDate(s.to_string()));
    }
    let (month, day, year) = match order {
        DateOrder::Mdy => (parts[0], parts[1], parts[2]),
        DateOrder::Dmy => (parts[1], parts[0], parts[2]),
    };
    let m: u32 = month
        .trim()
        .parse()
        .map_err(|_| CoreError::InvalidDate(s.to_string()))?;
    let d: u32 = day
        .trim()
        .parse()
        .map_err(|_| CoreError::InvalidDate(s.to_string()))?;
    let y: i32 = year
        .trim()
        .parse()
        .map_err(|_| CoreError::InvalidDate(s.to_string()))?;
    if !(1..=12).contains(&m) || !(1..=31).contains(&d) {
        return Err(CoreError::InvalidDate(s.to_string()));
    }
    Ok(format!("{y:04}-{m:02}-{d:02}"))
}

/// Parse "MM/DD/YYYY HH:MM" or "MM/DD/YYYY HH:MM:SS" to ISO-8601 local datetime.
fn parse_datetime(s: &str) -> Result<String, CoreError> {
    let parts: Vec<&str> = s.splitn(2, ' ').collect();
    if parts.len() != 2 {
        return Err(CoreError::InvalidDate(s.to_string()));
    }
    let date = parse_date(parts[0], DateOrder::Mdy)?;
    let time = parts[1].trim();
    // Validate time components
    let tparts: Vec<&str> = time.split(':').collect();
    if tparts.len() < 2 {
        return Err(CoreError::InvalidTime(time.to_string()));
    }
    let h: u32 = tparts[0]
        .parse()
        .map_err(|_| CoreError::InvalidTime(time.to_string()))?;
    let m: u32 = tparts[1]
        .parse()
        .map_err(|_| CoreError::InvalidTime(time.to_string()))?;
    let sec: u32 = if tparts.len() > 2 {
        tparts[2]
            .parse()
            .map_err(|_| CoreError::InvalidTime(time.to_string()))?
    } else {
        0
    };
    if h > 23 || m > 59 || sec > 59 {
        return Err(CoreError::InvalidTime(time.to_string()));
    }
    Ok(format!("{date}T{h:02}:{m:02}:{sec:02}"))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_date_mdy() {
        assert_eq!(
            parse_date("12/15/2026", DateOrder::Mdy).unwrap(),
            "2026-12-15"
        );
    }

    #[test]
    fn test_parse_date_dmy() {
        assert_eq!(
            parse_date("15/12/2026", DateOrder::Dmy).unwrap(),
            "2026-12-15"
        );
    }

    #[test]
    fn test_excel_overflow_rejected() {
        let headers: Vec<String> = vec![
            "Sno.",
            "FID",
            "Date",
            "Start time",
            "End Time",
            "Totaliser Start",
            "Totaliser End",
            "Preset Volume",
            "TT Comp",
            "Start Epoch",
            "End Epoch",
            "PPM",
        ]
        .into_iter()
        .map(String::from)
        .collect();
        let fields = vec![
            "3",
            "AA:BB:CC:DD:EE:FF",
            "########",
            "10:00:00",
            "10:00:10",
            "500",
            "600",
            "100",
            "100",
            "1.8E+09",
            "1.8E+09",
            "100",
        ];
        let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, 3);
        assert!(matches!(result, RowResult::Rejected { .. }));
    }

    #[test]
    fn test_missing_totaliser_end_rejected() {
        let headers: Vec<String> = vec![
            "Sno.",
            "FID",
            "Date",
            "Start time",
            "End Time",
            "Totaliser Start",
            "Totaliser End",
            "Preset Volume",
            "TT Comp",
            "Start Epoch",
            "End Epoch",
            "PPM",
        ]
        .into_iter()
        .map(String::from)
        .collect();
        let fields = vec![
            "4",
            "AA:BB:CC:DD:EE:FF",
            "12/16/2026",
            "10:30:00",
            "10:30:10",
            "600",
            "",
            "100",
            "100",
            "1.8E+09",
            "1.8E+09",
            "100",
        ];
        let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, 4);
        assert!(matches!(result, RowResult::Rejected { .. }));
    }

    #[test]
    fn test_epoch_scientific_warns() {
        let headers: Vec<String> = vec![
            "Sno.",
            "FID",
            "Date",
            "Start time",
            "End Time",
            "Totaliser Start",
            "Totaliser End",
            "Preset Volume",
            "TT Comp",
            "Start Epoch",
            "End Epoch",
            "PPM",
        ]
        .into_iter()
        .map(String::from)
        .collect();
        let fields = vec![
            "4",
            "90:E5:B1:D8:1A:D4",
            "12/15/2026",
            "11:59:40",
            "11:59:43",
            "4838457",
            "4838524",
            "100",
            "67",
            "1.8E+09",
            "1.8E+09",
            "100",
        ];
        let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, 1);
        assert!(matches!(result, RowResult::Warning { .. }));
    }

    #[test]
    fn test_alarm_invalid_time_rejected() {
        let headers: Vec<String> = vec![
            "Transaction_ID",
            "Timestamp",
            "Alarm_Type",
            "Alarm_Code",
            "Alarm_Description",
            "Device_MAC",
        ]
        .into_iter()
        .map(String::from)
        .collect();
        // 25:00 is invalid hour
        let fields = vec![
            "19",
            "12/16/2026 25:00",
            "Additive A Alarm",
            "4",
            "Leak",
            "F4:12:FA:ED:54:4C",
        ];
        let result = parse_alarm_row(&fields, &headers, 2);
        assert!(matches!(result, RowResult::Rejected { .. }));
    }

    #[test]
    fn test_alarm_valid() {
        let headers: Vec<String> = vec![
            "Transaction_ID",
            "Timestamp",
            "Alarm_Type",
            "Alarm_Code",
            "Alarm_Description",
            "Device_MAC",
        ]
        .into_iter()
        .map(String::from)
        .collect();
        let fields = vec![
            "18",
            "12/15/2026 13:09",
            "Additive A Alarm",
            "4",
            "Leak",
            "90:E5:B1:D8:1A:D4",
        ];
        let result = parse_alarm_row(&fields, &headers, 1);
        assert!(matches!(result, RowResult::Ok(_)));
    }
}
