CREATE TABLE license (
  id INTEGER PRIMARY KEY CHECK (id = 1),
  installed_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'trial' CHECK (status IN ('trial', 'active', 'expired')),
  license_key TEXT,
  activated_at TEXT,
  activated_by TEXT REFERENCES users(id)
);
