CREATE TABLE towns (
  id TEXT PRIMARY KEY,           -- "tx/crosby"
  name TEXT NOT NULL,
  state TEXT NOT NULL,
  lat REAL NOT NULL,
  lon REAL NOT NULL,
  tz TEXT NOT NULL,
  voice TEXT NOT NULL,           -- JSON: key and instruments, fixed when the town joins
  gauge TEXT,                    -- JSON: nearest river gauge with an action stage, or NULL
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE TABLE days (
  town TEXT NOT NULL REFERENCES towns(id),
  date TEXT NOT NULL,
  readings TEXT NOT NULL,        -- JSON
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (town, date)
);
CREATE TABLE songs (
  town TEXT NOT NULL,
  date TEXT NOT NULL,
  side INTEGER NOT NULL,
  minute INTEGER NOT NULL,
  clip_id TEXT NOT NULL,
  seconds REAL NOT NULL,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  PRIMARY KEY (town, date),
  FOREIGN KEY (town, date) REFERENCES days(town, date)
);
