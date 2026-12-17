use chrono::{FixedOffset, Utc};

/// IST = UTC+05:30
const IST_OFFSET_SECS: i32 = 5 * 3600 + 30 * 60;

/// Current time as ISO-8601 string with +05:30 offset.
pub fn now_ist() -> String {
    let ist = FixedOffset::east_opt(IST_OFFSET_SECS).expect("valid offset");
    Utc::now().with_timezone(&ist).to_rfc3339()
}
