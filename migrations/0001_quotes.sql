CREATE TABLE quotes (
  id          TEXT PRIMARY KEY,
  ref         TEXT NOT NULL UNIQUE,
  created_at  INTEGER NOT NULL,
  status      TEXT NOT NULL DEFAULT 'new',
  name        TEXT NOT NULL,
  phone       TEXT NOT NULL,
  phone_digits TEXT NOT NULL,
  email       TEXT NOT NULL,
  location    TEXT NOT NULL DEFAULT '',
  need        TEXT NOT NULL DEFAULT '',
  items       TEXT NOT NULL,            -- JSON: [{name, qty, watts, amps, volts}]
  item_count  INTEGER NOT NULL,
  total_watts REAL NOT NULL,            -- sum of rows with enough information
  unrated     INTEGER NOT NULL,         -- rows without enough information
  bill_kwh    REAL,
  bill_amount REAL,                     -- TT$
  bill_months INTEGER,
  bill_key    TEXT,                     -- key in the BILLS store
  bill_name   TEXT,
  bill_type   TEXT,
  bill_size   INTEGER,
  info        TEXT NOT NULL DEFAULT '',
  notes       TEXT NOT NULL DEFAULT ''  -- private, admin only
);
CREATE INDEX quotes_created ON quotes (created_at DESC);
CREATE INDEX quotes_status ON quotes (status, created_at DESC);

CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);

-- Recent form sends and failed sign-ins, by scrambled address. Cleared by the daily tidy-up.
CREATE TABLE attempts (
  kind TEXT NOT NULL,
  who  TEXT NOT NULL,
  at   INTEGER NOT NULL
);
CREATE INDEX attempts_lookup ON attempts (kind, who, at);
