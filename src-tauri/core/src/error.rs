use thiserror::Error;

#[derive(Debug, Error)]
pub enum CoreError {
    #[error("Invalid MAC address: {0}")]
    InvalidMac(String),
    #[error("Missing mandatory column: {0}")]
    MissingColumn(String),
    #[error("Invalid date: {0}")]
    InvalidDate(String),
    #[error("Invalid time: {0}")]
    InvalidTime(String),
    #[error("Excel display overflow (########): date missing, use original device file")]
    ExcelOverflow,
    #[error("Parse error in column {column}: {message}")]
    ParseField { column: String, message: String },
}
