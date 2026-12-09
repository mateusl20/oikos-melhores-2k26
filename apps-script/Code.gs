// ===== Pure logic (no SpreadsheetApp here; unit-tested by tests/logic.test.js) =====

function normalizeKey(s) {
  return String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Returns the cleaned answer, or null when it is empty or longer than 40 characters.
// Answers starting with = + - @ get a leading ' so the Sheet never evaluates them.
function sanitizeAnswer(s) {
  if (typeof s !== 'string') return null;
  var t = s.replace(/\s+/g, ' ').trim();
  if (!t || t.length > 40) return null;
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

// Groups answers by normalizeKey. Label = most frequent raw form (ties: code-unit alphabetical).
// Sorted by count desc, then key asc.
function tally(answers) {
  var groups = {};
  answers.forEach(function (a) {
    var raw = String(a).replace(/\s+/g, ' ').trim();
    var k = normalizeKey(raw);
    var g = groups[k] || (groups[k] = { key: k, count: 0, forms: {} });
    g.count++;
    g.forms[raw] = (g.forms[raw] || 0) + 1;
  });
  return Object.keys(groups).map(function (k) {
    var g = groups[k];
    var label = Object.keys(g.forms).sort(function (a, b) {
      return g.forms[b] - g.forms[a] || (a < b ? -1 : a > b ? 1 : 0);
    })[0];
    return { key: k, label: label, count: g.count };
  }).sort(function (a, b) {
    return b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  });
}

function buildQuestionState(question, answers, photos, cfg) {
  var s = { id: question.id, text: question.text, type: question.type, mode: 'free', options: [] };
  if (question.type === 'photo') {
    s.mode = 'choice';
    s.options = photos;
  } else if (answers.length >= cfg.threshold) {
    s.mode = 'choice';
    s.options = tally(answers).slice(0, cfg.topN).map(function (g) { return { id: g.key, label: g.label }; });
  }
  return s;
}

function validateVote(question, photos, rawAnswer) {
  if (question.type === 'photo') {
    var known = photos.some(function (p) { return p.id === rawAnswer; });
    return known ? { ok: true, answer: rawAnswer } : { ok: false, error: 'unknown_option' };
  }
  var a = sanitizeAnswer(rawAnswer);
  return a === null ? { ok: false, error: 'invalid_answer' } : { ok: true, answer: a };
}
