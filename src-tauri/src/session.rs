use crate::error::AppError;
use serde::{Deserialize, Serialize};
use std::sync::Mutex;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Session {
    pub user_id: String,
    pub username: String,
    pub role: String,
    pub must_change_password: bool,
    pub full_name: String,
}

pub struct SessionStore(pub Mutex<Option<Session>>);

impl SessionStore {
    pub fn new() -> Self {
        Self(Mutex::new(None))
    }

    pub fn get(&self) -> Option<Session> {
        self.0.lock().unwrap().clone()
    }

    pub fn set(&self, session: Session) {
        *self.0.lock().unwrap() = Some(session);
    }

    pub fn clear(&self) {
        *self.0.lock().unwrap() = None;
    }

    pub fn require(&self) -> Result<Session, AppError> {
        self.get().ok_or(AppError::Unauthorized)
    }

    pub fn require_role(&self, allowed: &[&str]) -> Result<Session, AppError> {
        let s = self.require()?;
        if allowed.contains(&s.role.as_str()) {
            Ok(s)
        } else {
            Err(AppError::Forbidden)
        }
    }
}
