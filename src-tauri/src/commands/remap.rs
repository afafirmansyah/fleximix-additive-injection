use crate::error::AppError;
use crate::AppState;
use tauri::State;

/// Backfill site_id / bay_id on transactions that are currently unmapped,
/// using the device_assignment_history that was valid at the transaction's start time.
#[tauri::command]
pub async fn remap_transactions(state: State<'_, AppState>) -> Result<u64, AppError> {
    state.session.require_role(&["super_admin", "admin"])?;
    let pool = &state.pool;

    // For every unmapped transaction, find the assignment that was active
    // at the transaction's start datetime (or transaction_date if no start_at).
    let updated = sqlx::query(
        "UPDATE transactions
         SET
           bay_id  = (
             SELECT h.bay_id
             FROM device_assignment_history h
             WHERE h.device_id = transactions.device_id
               AND datetime(h.valid_from) <= datetime(
                     COALESCE(
                       transactions.transaction_date || 'T' || COALESCE(transactions.start_at, '00:00:00'),
                       transactions.transaction_date
                     )
                   )
               AND (h.valid_to IS NULL
                    OR datetime(h.valid_to) > datetime(
                         COALESCE(
                           transactions.transaction_date || 'T' || COALESCE(transactions.start_at, '00:00:00'),
                           transactions.transaction_date
                         )
                       ))
             ORDER BY h.valid_from DESC
             LIMIT 1
           ),
           site_id = (
             SELECT b.site_id
             FROM device_assignment_history h
             JOIN bays b ON b.id = h.bay_id
             WHERE h.device_id = transactions.device_id
               AND datetime(h.valid_from) <= datetime(
                     COALESCE(
                       transactions.transaction_date || 'T' || COALESCE(transactions.start_at, '00:00:00'),
                       transactions.transaction_date
                     )
                   )
               AND (h.valid_to IS NULL
                    OR datetime(h.valid_to) > datetime(
                         COALESCE(
                           transactions.transaction_date || 'T' || COALESCE(transactions.start_at, '00:00:00'),
                           transactions.transaction_date
                         )
                       ))
             ORDER BY h.valid_from DESC
             LIMIT 1
           )
         WHERE transactions.bay_id IS NULL
           AND EXISTS (
             SELECT 1 FROM device_assignment_history h
             WHERE h.device_id = transactions.device_id
           )",
    )
    .execute(pool)
    .await?
    .rows_affected();

    Ok(updated)
}
