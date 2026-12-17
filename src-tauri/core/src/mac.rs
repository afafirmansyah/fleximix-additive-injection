use crate::error::CoreError;

/// Normalize MAC: trim, uppercase, colon-separated. Returns raw value on error.
pub fn normalize_mac(raw: &str) -> Result<String, CoreError> {
    let cleaned: String = raw.chars().filter(|c| c.is_ascii_hexdigit()).collect();
    if cleaned.len() != 12 {
        return Err(CoreError::InvalidMac(raw.to_string()));
    }
    let mac = cleaned
        .as_bytes()
        .chunks(2)
        .map(|b| std::str::from_utf8(b).unwrap().to_uppercase())
        .collect::<Vec<_>>()
        .join(":");
    Ok(mac)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_mac() {
        assert_eq!(
            normalize_mac("90:E5:B1:D8:1A:D4").unwrap(),
            "90:E5:B1:D8:1A:D4"
        );
        assert_eq!(normalize_mac("90e5b1d81ad4").unwrap(), "90:E5:B1:D8:1A:D4");
        assert_eq!(
            normalize_mac("90-e5-b1-d8-1a-d4").unwrap(),
            "90:E5:B1:D8:1A:D4"
        );
        assert!(normalize_mac("invalid").is_err());
    }
}
