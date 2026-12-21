-- Spellaho : INFINITY — Schéma Cloudflare D1 pour les comptes en ligne
CREATE TABLE IF NOT EXISTS players (
  email TEXT PRIMARY KEY,
  salt TEXT NOT NULL,
  digest TEXT NOT NULL,
  profile TEXT NOT NULL,
  rev INTEGER NOT NULL DEFAULT 1,
  updated_at INTEGER NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS sessions (
  key TEXT PRIMARY KEY,
  email TEXT NOT NULL,
  expires INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_sessions_expires ON sessions(expires);

CREATE TABLE IF NOT EXISTS attempts (
  ip TEXT PRIMARY KEY,
  until INTEGER NOT NULL,
  n INTEGER NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_attempts_until ON attempts(until);
