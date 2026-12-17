/// Integration tests for the import engine using samples/
/// These run against a temporary SQLite database.
#[cfg(test)]
mod import_integration {
    use flexidose_core::fingerprint::{alarm_fingerprint, transaction_fingerprint};
    use flexidose_core::parser::{parse_alarm_row, parse_transaction_row, DateOrder, RowResult};

    fn tx_headers() -> Vec<String> {
        vec![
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
        .collect()
    }

    fn alarm_headers() -> Vec<String> {
        vec![
            "Transaction_ID",
            "Timestamp",
            "Alarm_Type",
            "Alarm_Code",
            "Alarm_Description",
            "Device_MAC",
        ]
        .into_iter()
        .map(String::from)
        .collect()
    }

    /// Parse the transactions_sample.csv and verify EXPECTED.md outcomes:
    /// 7 rows = 4 imported (one flagged for negative delta), 1 duplicate, 2 rejected
    #[test]
    fn test_sample_transactions_expected() {
        let csv = include_str!("../../../samples/transactions_sample.csv");
        let headers = tx_headers();
        let mut lines = csv.lines();
        let _header_line = lines.next().unwrap(); // skip header

        let rows: Vec<&str> = lines.collect();
        assert_eq!(rows.len(), 7, "Expected 7 data rows");

        let mut ok_count = 0;
        let mut warn_count = 0;
        let mut rejected_count = 0;
        let mut fingerprints = std::collections::HashSet::new();
        let mut duplicate_count = 0;

        for (i, line) in rows.iter().enumerate() {
            let fields: Vec<&str> = line.split(',').collect();
            let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, i + 2);
            match result {
                RowResult::Ok(row) => {
                    let fp = transaction_fingerprint(&row);
                    if !fingerprints.insert(fp) {
                        duplicate_count += 1;
                    } else {
                        ok_count += 1;
                    }
                }
                RowResult::Warning { row, .. } => {
                    let fp = transaction_fingerprint(&row);
                    if !fingerprints.insert(fp) {
                        duplicate_count += 1;
                    } else {
                        warn_count += 1;
                    }
                }
                RowResult::Rejected { .. } => {
                    rejected_count += 1;
                }
            }
        }

        // EXPECTED.md: 4 imported (ok+warn), 1 duplicate, 2 rejected
        assert_eq!(rejected_count, 2, "Expected 2 rejected rows");
        assert_eq!(duplicate_count, 1, "Expected 1 duplicate");
        assert_eq!(ok_count + warn_count, 4, "Expected 4 imported rows");
        // Row with negative delta (Sno 2, totaliser 1105->1095) should be a warning
        assert!(
            warn_count >= 1,
            "Expected at least 1 warning (epoch scientific notation)"
        );
    }

    /// Parse the alarms_sample.csv: 2 rows = 1 imported, 1 rejected (invalid time)
    #[test]
    fn test_sample_alarms_expected() {
        let csv = include_str!("../../../samples/alarms_sample.csv");
        let headers = alarm_headers();
        let mut lines = csv.lines();
        let _header_line = lines.next().unwrap();

        let rows: Vec<&str> = lines.collect();
        assert_eq!(rows.len(), 2, "Expected 2 alarm rows");

        let mut ok_count = 0;
        let mut rejected_count = 0;

        for (i, line) in rows.iter().enumerate() {
            let fields: Vec<&str> = line.split(',').collect();
            let result = parse_alarm_row(&fields, &headers, i + 2);
            match result {
                RowResult::Ok(_) | RowResult::Warning { .. } => ok_count += 1,
                RowResult::Rejected { .. } => rejected_count += 1,
            }
        }

        assert_eq!(ok_count, 1, "Expected 1 valid alarm");
        assert_eq!(
            rejected_count, 1,
            "Expected 1 rejected alarm (invalid time 25:00)"
        );
    }

    /// Importing the same file twice should produce 0 new rows (duplicate detection)
    #[test]
    fn test_import_twice_adds_nothing() {
        let csv = include_str!("../../../samples/transactions_sample.csv");
        let headers = tx_headers();
        let mut lines = csv.lines();
        let _header_line = lines.next().unwrap();

        let mut fingerprints = std::collections::HashSet::new();
        let mut first_pass_imported = 0;
        let mut second_pass_duplicates = 0;

        // First pass
        for (i, line) in lines.clone().enumerate() {
            let fields: Vec<&str> = line.split(',').collect();
            let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, i + 2);
            match result {
                RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                    let fp = transaction_fingerprint(&row);
                    fingerprints.insert(fp);
                    first_pass_imported += 1;
                }
                RowResult::Rejected { .. } => {}
            }
        }

        // Second pass - all should be duplicates
        for (i, line) in lines.enumerate() {
            let fields: Vec<&str> = line.split(',').collect();
            let result = parse_transaction_row(&fields, &headers, DateOrder::Mdy, i + 2);
            match result {
                RowResult::Ok(row) | RowResult::Warning { row, .. } => {
                    let fp = transaction_fingerprint(&row);
                    if fingerprints.contains(&fp) {
                        second_pass_duplicates += 1;
                    }
                }
                RowResult::Rejected { .. } => {}
            }
        }

        assert_eq!(
            first_pass_imported, second_pass_duplicates,
            "Second import should produce only duplicates"
        );
    }

    /// Synthetic data generator: verify calc vectors
    #[test]
    fn test_synthetic_calc_vectors() {
        use flexidose_core::calc::{calculate, CalcConfig};
        use rust_decimal_macros::dec;

        let cfg = CalcConfig::default();

        // Row: start=4838457, end=4838524, preset=100 → delta=67, diff=-33, dev=-33%
        let r = calculate(
            &cfg,
            4_838_457_000,
            4_838_524_000,
            Some(100_000),
            None,
            None,
            None,
        );
        assert_eq!(r.totaliser_delta_milli, 67_000);
        assert_eq!(r.difference_milli, -33_000);
        assert_eq!(r.deviation_pct, Some(dec!(-33.00)));
        assert!(!r.is_abnormal_delta);

        // Row: start=1105, end=1095, preset=100 → delta=-10, abnormal
        let r = calculate(&cfg, 1_105_000, 1_095_000, Some(100_000), None, None, None);
        assert!(r.is_abnormal_delta);
        assert_eq!(r.totaliser_delta_milli, -10_000);
    }

    /// Alarm fingerprint uniqueness
    #[test]
    fn test_alarm_fingerprint_uniqueness() {
        let headers = alarm_headers();
        let row1 = vec![
            "18",
            "12/15/2026 13:09",
            "Additive A Alarm",
            "4",
            "Leak",
            "90:E5:B1:D8:1A:D4",
        ];
        let row2 = vec![
            "19",
            "12/16/2026 13:09",
            "Additive A Alarm",
            "4",
            "Leak",
            "90:E5:B1:D8:1A:D4",
        ];

        let r1 = parse_alarm_row(&row1, &headers, 1);
        let r2 = parse_alarm_row(&row2, &headers, 2);

        if let (RowResult::Ok(a1), RowResult::Ok(a2)) = (r1, r2) {
            assert_ne!(alarm_fingerprint(&a1), alarm_fingerprint(&a2));
        } else {
            panic!("Both rows should parse successfully");
        }
    }
}

#[cfg(test)]
mod master_data_tests {
    use crate::services::master_data;

    async fn make_pool() -> sqlx::SqlitePool {
        use sqlx::sqlite::{SqliteConnectOptions, SqlitePoolOptions};
        use std::str::FromStr;
        // Named shared-cache in-memory DB so all pool connections see the same data.
        // FK enforcement disabled in tests — production DB enforces it via PRAGMA.
        let name = format!("file:testdb{}?mode=memory&cache=shared", uuid::Uuid::new_v4().simple());
        let opts = SqliteConnectOptions::from_str(&name)
            .unwrap()
            .foreign_keys(false);
        let pool = SqlitePoolOptions::new()
            .max_connections(4)
            .connect_with(opts)
            .await
            .expect("in-memory db");
        sqlx::migrate!("./migrations").run(&pool).await.expect("migrations");
        sqlx::query("INSERT OR IGNORE INTO companies (id, name) VALUES ('default', 'Default')")
            .execute(&pool)
            .await
            .expect("seed company");
        pool
    }

    // ── Sites ────────────────────────────────────────────────────────────────

    #[tokio::test]
    async fn test_site_create_list() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "Alpha")
            .await
            .unwrap();
        assert_eq!(site.name, "Alpha");
        assert!(site.is_active);

        let sites = master_data::list_sites(&pool).await.unwrap();
        assert_eq!(sites.len(), 1);
        assert_eq!(sites[0].id, site.id);
    }

    #[tokio::test]
    async fn test_site_update() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "Alpha")
            .await
            .unwrap();
        master_data::update_site(&pool, "u1", &site.id, "Beta")
            .await
            .unwrap();
        let sites = master_data::list_sites(&pool).await.unwrap();
        assert_eq!(sites[0].name, "Beta");
    }

    #[tokio::test]
    async fn test_site_deactivate_reactivate() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "Alpha")
            .await
            .unwrap();
        master_data::deactivate_site(&pool, "u1", &site.id)
            .await
            .unwrap();
        let sites = master_data::list_sites(&pool).await.unwrap();
        assert!(!sites[0].is_active);

        master_data::reactivate_site(&pool, "u1", &site.id)
            .await
            .unwrap();
        let sites = master_data::list_sites(&pool).await.unwrap();
        assert!(sites[0].is_active);
    }

    #[tokio::test]
    async fn test_site_delete_no_bays() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "Alpha")
            .await
            .unwrap();
        master_data::delete_site(&pool, "u1", &site.id)
            .await
            .unwrap();
        let sites = master_data::list_sites(&pool).await.unwrap();
        assert!(sites.is_empty());
    }

    #[tokio::test]
    async fn test_site_delete_blocked_by_bay() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "Alpha")
            .await
            .unwrap();
        master_data::create_bay(&pool, "u1", &site.id, "B1")
            .await
            .unwrap();
        let err = master_data::delete_site(&pool, "u1", &site.id)
            .await
            .unwrap_err();
        assert!(
            matches!(err, crate::error::AppError::Conflict(_)),
            "Expected Conflict, got {err:?}"
        );
    }

    // ── Bays ─────────────────────────────────────────────────────────────────

    #[tokio::test]
    async fn test_bay_create_list() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "S1")
            .await
            .unwrap();
        let bay = master_data::create_bay(&pool, "u1", &site.id, "B1")
            .await
            .unwrap();
        assert_eq!(bay.bay_number, "B1");
        assert!(bay.is_active);

        let bays = master_data::list_bays(&pool, None).await.unwrap();
        assert_eq!(bays.len(), 1);
    }

    #[tokio::test]
    async fn test_bay_update() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "S1")
            .await
            .unwrap();
        let bay = master_data::create_bay(&pool, "u1", &site.id, "B1")
            .await
            .unwrap();
        master_data::update_bay(&pool, "u1", &bay.id, "B2")
            .await
            .unwrap();
        let bays = master_data::list_bays(&pool, None).await.unwrap();
        assert_eq!(bays[0].bay_number, "B2");
    }

    #[tokio::test]
    async fn test_bay_deactivate_reactivate() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "S1")
            .await
            .unwrap();
        let bay = master_data::create_bay(&pool, "u1", &site.id, "B1")
            .await
            .unwrap();
        master_data::deactivate_bay(&pool, "u1", &bay.id)
            .await
            .unwrap();
        let bays = master_data::list_bays(&pool, None).await.unwrap();
        assert!(!bays[0].is_active);

        master_data::reactivate_bay(&pool, "u1", &bay.id)
            .await
            .unwrap();
        let bays = master_data::list_bays(&pool, None).await.unwrap();
        assert!(bays[0].is_active);
    }

    #[tokio::test]
    async fn test_bay_delete_no_history() {
        let pool = make_pool().await;
        let site = master_data::create_site(&pool, "u1", "default", "S1")
            .await
            .unwrap();
        let bay = master_data::create_bay(&pool, "u1", &site.id, "B1")
            .await
            .unwrap();
        master_data::delete_bay(&pool, "u1", &bay.id).await.unwrap();
        let bays = master_data::list_bays(&pool, None).await.unwrap();
        assert!(bays.is_empty());
    }

    // ── Devices ──────────────────────────────────────────────────────────────

    #[tokio::test]
    async fn test_device_create_list() {
        let pool = make_pool().await;
        let dev = master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", Some("Truck 1"))
            .await
            .unwrap();
        assert_eq!(dev.name, Some("Truck 1".to_string()));
        assert!(dev.is_active);

        let devices = master_data::list_devices(&pool).await.unwrap();
        assert_eq!(devices.len(), 1);
    }

    #[tokio::test]
    async fn test_device_duplicate_mac_rejected() {
        let pool = make_pool().await;
        master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", None)
            .await
            .unwrap();
        let err = master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", None)
            .await
            .unwrap_err();
        assert!(
            matches!(err, crate::error::AppError::Duplicate(_)),
            "Expected Duplicate, got {err:?}"
        );
    }

    #[tokio::test]
    async fn test_device_update_name() {
        let pool = make_pool().await;
        let dev = master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", None)
            .await
            .unwrap();
        master_data::update_device(&pool, "u1", &dev.id, Some("Truck 99"))
            .await
            .unwrap();
        let devices = master_data::list_devices(&pool).await.unwrap();
        assert_eq!(devices[0].name, Some("Truck 99".to_string()));
    }

    #[tokio::test]
    async fn test_device_deactivate_reactivate() {
        let pool = make_pool().await;
        let dev = master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", None)
            .await
            .unwrap();
        master_data::deactivate_device(&pool, "u1", &dev.id)
            .await
            .unwrap();
        let devices = master_data::list_devices(&pool).await.unwrap();
        assert!(!devices[0].is_active);

        master_data::reactivate_device(&pool, "u1", &dev.id)
            .await
            .unwrap();
        let devices = master_data::list_devices(&pool).await.unwrap();
        assert!(devices[0].is_active);
    }

    #[tokio::test]
    async fn test_device_delete_no_history() {
        let pool = make_pool().await;
        let dev = master_data::create_device(&pool, "u1", "AA:BB:CC:DD:EE:FF", None)
            .await
            .unwrap();
        master_data::delete_device(&pool, "u1", &dev.id)
            .await
            .unwrap();
        let devices = master_data::list_devices(&pool).await.unwrap();
        assert!(devices.is_empty());
    }
}
