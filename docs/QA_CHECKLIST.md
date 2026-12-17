# QA Checklist Report

## Automated Tests (PASS)

| Test | Status | Notes |
|---|---|---|
| cargo fmt --check | PASS | All Rust code formatted |
| cargo clippy --all-targets -- -D warnings | PASS | No warnings |
| cargo test (core: 19 tests) | PASS | calc vectors, MAC, parser, fingerprint, correlation |
| cargo test (integration: 5 tests) | PASS | sample files match EXPECTED.md |
| npm run build (tsc + vite) | PASS | TypeScript strict, no errors |

## Core Unit Tests (PASS)
- calc::test_vectors: all 6 test vectors from docs/03-data-rules.md pass
- calc::test_duration: epoch-based duration calculation
- calc::test_duration_invalid: invalid epoch returns None
- mac::test_normalize_mac: colon, dash, raw hex formats
- parser::test_parse_date_mdy / dmy: date order settings
- parser::test_excel_overflow_rejected: ########  → rejected
- parser::test_missing_totaliser_end_rejected: missing mandatory field → rejected
- parser::test_epoch_scientific_warns: 1.8E+09 → warning, epoch=None
- parser::test_alarm_invalid_time_rejected: 25:00 → rejected
- parser::test_alarm_valid: valid alarm row
- fingerprint::test_duplicate_same_fingerprint
- fingerprint::test_different_fingerprint
- fingerprint::test_alarm_fingerprint
- correlation::test_zero_candidates
- correlation::test_one_candidate_medium_confidence
- correlation::test_several_candidates_low_confidence
- correlation::test_unlinked_alarm_no_epoch
- correlation::test_wrong_mac_no_match

## Integration Tests (PASS)
- test_sample_transactions_expected: 7 rows → 4 imported, 1 duplicate, 2 rejected ✓
- test_sample_alarms_expected: 2 rows → 1 imported, 1 rejected ✓
- test_import_twice_adds_nothing: duplicate detection works ✓
- test_synthetic_calc_vectors: sample row delta=67, diff=-33, dev=-33% ✓
- test_alarm_fingerprint_uniqueness: different timestamps → different fingerprints ✓

## NOT YET TESTED (manual testing required)
- App startup and first-run Super Admin setup (requires `npm run tauri dev`)
- Login/logout flow and session timeout
- File import wizard UI (drag-and-drop, column mapping, preview)
- Dashboard KPI display with real data
- Transaction list pagination and filtering
- Alarm correlation UI
- CSV export download
- Backup/restore flow
- Permission enforcement per role (UI + Rust)
- Performance: 100,000 row import under 60s
- Network-off mode (no CDN calls)
- Clean Windows VM install test

## Assumptions (unconfirmed)
- issued = totaliser_delta (IssuedSource::TotaliserDelta) — configurable
- Unit label = "unit (unconfirmed)" — configurable
- Timezone = Asia/Jakarta — configurable in app_settings
- Date order = MM/DD/YYYY — per-import setting
- Deviation threshold = 5% — configurable
- Duration threshold = 600s — configurable
- Totaliser rollover = disabled — configurable
- source_id alarm correlation = disabled (OPEN_QUESTIONS #4 unresolved)
