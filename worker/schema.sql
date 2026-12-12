CREATE TABLE IF NOT EXISTS questions (
  id TEXT PRIMARY KEY, text TEXT NOT NULL, hint TEXT NOT NULL DEFAULT '', type TEXT NOT NULL CHECK (type IN ('text', 'photo')), position INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS photos (
  question_id TEXT NOT NULL, id TEXT NOT NULL, label TEXT NOT NULL, url TEXT NOT NULL, position INTEGER NOT NULL,
  PRIMARY KEY (question_id, id));
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT, ts TEXT NOT NULL DEFAULT (datetime('now')), question_id TEXT NOT NULL, answer TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS votes_question ON votes (question_id);
CREATE TABLE IF NOT EXISTS config (key TEXT PRIMARY KEY, value TEXT NOT NULL);
INSERT OR IGNORE INTO config (key, value) VALUES ('threshold', '30');
INSERT OR IGNORE INTO config (key, value) VALUES ('open', '0'); -- 0 = not started, 1 = open, 2 = ended: changed by the buttons on the results page
