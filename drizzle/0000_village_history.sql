CREATE TABLE village_history (
  owner_id TEXT NOT NULL,
  group_id TEXT NOT NULL,
  revision INTEGER NOT NULL CHECK(revision > 0),
  recorded_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,
  village TEXT NOT NULL,
  pump TEXT NOT NULL,
  state_json TEXT NOT NULL,
  PRIMARY KEY (owner_id, group_id, revision)
);
