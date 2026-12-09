-- Only for tests/load.js: a throwaway question. Remove it (and its votes) afterwards:
--   DELETE FROM votes WHERE question_id = 'load-test'; DELETE FROM questions WHERE id = 'load-test';
INSERT OR REPLACE INTO questions (id, text, type, position) VALUES ('load-test', 'Teste', 'text', 99);
