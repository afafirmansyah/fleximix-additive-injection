use crate::error::AppError;
use crate::services::transactions::{list_transactions, TransactionFilter};
use flexidose_core::calc::CalcConfig;
use sqlx::SqlitePool;

/// Export transactions as CSV. Returns CSV text.
pub async fn export_transactions_csv(
    pool: &SqlitePool,
    filter: &TransactionFilter,
    config: &CalcConfig,
) -> Result<String, AppError> {
    // Fetch all rows (large page)
    let mut f = filter.clone();
    f.page = 1;
    f.page_size = 100_000;
    let page = list_transactions(pool, &f, config).await?;

    let mut out = String::new();
    out.push_str("Trx No,Date,Start,End,Device MAC,Site,Bay,Totaliser Start,Totaliser End,Preset,TT Comp,Issued,Difference,Deviation %,Flags\n");

    for row in &page.rows {
        let calc = row.calc.as_ref();
        let issued = calc.map(|c| c.issued_milli).unwrap_or(0);
        let diff = calc.map(|c| c.difference_milli).unwrap_or(0);
        let dev = calc
            .and_then(|c| c.deviation_pct.map(|p| p.to_string()))
            .unwrap_or_default();
        let flags = calc
            .map(|c| {
                let mut f = vec![];
                if c.is_abnormal_delta {
                    f.push("ABNORMAL_DELTA");
                }
                if c.is_abnormal_deviation {
                    f.push("ABNORMAL_DEV");
                }
                if c.is_abnormal_duration {
                    f.push("LONG_DURATION");
                }
                f.join("|")
            })
            .unwrap_or_default();

        // Sanitize formula injection (CSV rule: text starting with = + - @ as literal)
        let sanitize = |s: &str| -> String {
            if s.starts_with(['=', '+', '-', '@']) {
                format!("'{s}'")
            } else {
                s.replace(',', ";")
            }
        };

        out.push_str(&format!(
            "{},{},{},{},{},{},{},{},{},{},{},{},{},{},{}\n",
            sanitize(row.transaction_no.as_deref().unwrap_or("")),
            row.transaction_date,
            sanitize(row.start_at.as_deref().unwrap_or("")),
            sanitize(row.end_at.as_deref().unwrap_or("")),
            row.device_mac,
            sanitize(row.site_name.as_deref().unwrap_or("")),
            sanitize(row.bay_number.as_deref().unwrap_or("")),
            row.totaliser_start_milli.unwrap_or(0) / 1000,
            row.totaliser_end_milli.unwrap_or(0) / 1000,
            row.preset_milli.unwrap_or(0) / 1000,
            row.tt_comp_milli.unwrap_or(0) / 1000,
            issued / 1000,
            diff / 1000,
            dev,
            flags,
        ));
    }

    Ok(out)
}
