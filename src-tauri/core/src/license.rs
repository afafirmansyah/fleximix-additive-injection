use serde::{Deserialize, Serialize};

/// HMAC secret embedded in binary — never stored in DB or config.
const HMAC_SECRET: &[u8] = b"HectronicFlexiMix2025#OfflineLic";
const TRIAL_DAYS: i64 = 14;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq)]
#[serde(rename_all = "snake_case")]
pub enum LicenseStatus {
    Trial { days_remaining: i64 },
    Expired,
    Active,
}

/// Returns a stable 8-char hardware fingerprint.
/// On Windows reads MachineGuid from registry; falls back to hostname hash.
pub fn get_hardware_id() -> String {
    let raw = read_machine_guid().unwrap_or_else(|| {
        std::env::var("COMPUTERNAME").unwrap_or_else(|_| "UNKNOWN".into())
    });
    let hash = hmac_sha256_hex(raw.as_bytes(), b"hw-id-salt");
    hash[..8].to_uppercase()
}

/// Validates a license key against the current machine's hardware ID.
/// Expected format: FMIX-{HW8}-{CHECKSUM4}
pub fn validate_license_key(key: &str, hardware_id: &str) -> bool {
    let parts: Vec<&str> = key.split('-').collect();
    if parts.len() != 3 || parts[0] != "FMIX" || parts[1] != hardware_id {
        return false;
    }
    let expected = expected_checksum(hardware_id);
    parts[2] == expected
}

/// Computes the expected 4-char checksum for a hardware ID.
pub fn expected_checksum(hardware_id: &str) -> String {
    let payload = format!("{hardware_id}:FlexiMix");
    let hash = hmac_sha256_hex(payload.as_bytes(), HMAC_SECRET);
    hash[..4].to_uppercase()
}

/// Determines trial status from the stored installed_at timestamp.
pub fn check_trial_status(installed_at: &str) -> LicenseStatus {
    let Ok(installed) = chrono::DateTime::parse_from_rfc3339(installed_at) else {
        return LicenseStatus::Expired;
    };
    let now = chrono::Utc::now();
    let elapsed = now.signed_duration_since(installed).num_days();
    let remaining = TRIAL_DAYS - elapsed;
    if remaining > 0 {
        LicenseStatus::Trial { days_remaining: remaining }
    } else {
        LicenseStatus::Expired
    }
}

// ── internals ────────────────────────────────────────────────────────────────

fn hmac_sha256_hex(data: &[u8], key: &[u8]) -> String {
    // Manual HMAC-SHA256 using sha2 (already in workspace via sha2 crate).
    // We implement it inline to avoid adding a new crate dependency.
    use sha2::Digest;
    const BLOCK: usize = 64;
    let mut k = [0u8; BLOCK];
    if key.len() > BLOCK {
        let h = sha2::Sha256::digest(key);
        k[..32].copy_from_slice(&h);
    } else {
        k[..key.len()].copy_from_slice(key);
    }
    let mut ipad = [0x36u8; BLOCK];
    let mut opad = [0x5cu8; BLOCK];
    for i in 0..BLOCK {
        ipad[i] ^= k[i];
        opad[i] ^= k[i];
    }
    let mut inner = sha2::Sha256::new();
    inner.update(ipad);
    inner.update(data);
    let inner_hash = inner.finalize();

    let mut outer = sha2::Sha256::new();
    outer.update(opad);
    outer.update(inner_hash);
    let result = outer.finalize();
    result.iter().map(|b| format!("{b:02x}")).collect()
}

#[cfg(target_os = "windows")]
fn read_machine_guid() -> Option<String> {
    // Read HKLM\SOFTWARE\Microsoft\Cryptography\MachineGuid via registry
    // We use a raw winapi call to avoid adding a registry crate.
    use std::process::Command;
    let out = Command::new("reg")
        .args(["query", r"HKLM\SOFTWARE\Microsoft\Cryptography", "/v", "MachineGuid"])
        .output()
        .ok()?;
    let text = String::from_utf8_lossy(&out.stdout);
    text.lines()
        .find(|l| l.contains("MachineGuid"))
        .and_then(|l| l.split_whitespace().last())
        .map(|s| s.to_string())
}

#[cfg(not(target_os = "windows"))]
fn read_machine_guid() -> Option<String> {
    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn roundtrip_key_validation() {
        let hw = "ABCD1234";
        let checksum = expected_checksum(hw);
        let key = format!("FMIX-{hw}-{checksum}");
        assert!(validate_license_key(&key, hw));
    }

    #[test]
    fn wrong_hw_rejected() {
        let checksum = expected_checksum("ABCD1234");
        let key = format!("FMIX-ZZZZZZZZ-{checksum}");
        assert!(!validate_license_key(&key, "ABCD1234"));
    }

    #[test]
    fn trial_within_14_days() {
        let installed = chrono::Utc::now().to_rfc3339();
        match check_trial_status(&installed) {
            LicenseStatus::Trial { days_remaining } => assert_eq!(days_remaining, 14),
            other => panic!("expected Trial, got {other:?}"),
        }
    }

    #[test]
    fn trial_expired_after_14_days() {
        let installed = (chrono::Utc::now() - chrono::Duration::days(15)).to_rfc3339();
        assert_eq!(check_trial_status(&installed), LicenseStatus::Expired);
    }
}
