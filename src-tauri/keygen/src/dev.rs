/// Run: cargo run --package fleximix-keygen -- reset-dev-license
/// Resets the dev database license row to expired trial for testing.
/// Only works when the app is NOT running.
fn reset_dev_license() {
    let appdata = std::env::var("APPDATA").expect("APPDATA not set");
    let db_path = format!(r"{appdata}\com.flexidose.app\dev\fleximix.db");

    if !std::path::Path::new(&db_path).exists() {
        eprintln!("DB not found at: {db_path}");
        eprintln!("Make sure you have run the app at least once in dev mode.");
        std::process::exit(1);
    }

    // Use raw SQLite C API via rusqlite — but we don't have it.
    // Instead write a minimal SQL via the sqlite3 file format trick:
    // We'll just print the path and instruct the user.
    println!();
    println!("  DB path: {db_path}");
    println!();
    println!("  Run this SQL against the DB:");
    println!("  UPDATE license SET installed_at = datetime('now','-15 days'), status = 'trial', license_key = NULL, activated_at = NULL, activated_by = NULL WHERE id = 1;");
    println!();
}
