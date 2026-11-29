CREATE TABLE IF NOT EXISTS bots (
  id          TEXT PRIMARY KEY,
  parent_id   TEXT REFERENCES bots(id),
  name        TEXT NOT NULL,
  role        TEXT NOT NULL CHECK (role IN ('parent', 'child')),
  task        TEXT,
  status      TEXT NOT NULL CHECK (status IN ('running', 'done', 'failed', 'revoked')),
  created_at  INTEGER NOT NULL,
  expires_at  INTEGER
);

CREATE TABLE IF NOT EXISTS grants (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  bot_id      TEXT NOT NULL REFERENCES bots(id),
  tool        TEXT NOT NULL CHECK (tool IN ('calendar.read', 'github.read', 'github.requestDev')),
  scope       TEXT NOT NULL,
  approval    TEXT NOT NULL CHECK (approval IN ('auto', 'required')),
  expires_at  INTEGER NOT NULL,
  revoked_at  INTEGER
);
CREATE INDEX IF NOT EXISTS grants_by_bot ON grants (bot_id, tool);

CREATE TABLE IF NOT EXISTS audit_log (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  bot_id      TEXT NOT NULL,
  tool        TEXT NOT NULL,
  allowed     INTEGER NOT NULL,
  reason      TEXT NOT NULL,
  created_at  INTEGER NOT NULL
);
