// Pure voting logic: no I/O, shared by the Worker and unit-tested by tests/logic.test.mjs.

export function normalizeKey(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

// Returns the cleaned answer, or null when it is empty or longer than 40 characters.
// Answers starting with = + - @ get a leading ' so the Sheet never evaluates them.
export function sanitizeAnswer(s) {
  if (typeof s !== 'string') return null;
  var t = s.replace(/\s+/g, ' ').trim();
  if (!t || t.length > 40) return null;
  return /^[=+\-@]/.test(t) ? "'" + t : t;
}

// Groups answers by normalizeKey. Label = most frequent raw form (ties: mixed case first, then code-unit alphabetical).
// Sorted by count desc, then key asc.
export function tally(answers) {
  var groups = Object.create(null); // plain {} breaks on answers like "constructor"
  answers.forEach(function (a) {
    var raw = String(a).replace(/\s+/g, ' ').trim();
    var k = normalizeKey(raw);
    var g = groups[k] || (groups[k] = { key: k, count: 0, forms: Object.create(null) });
    g.count++;
    g.forms[raw] = (g.forms[raw] || 0) + 1;
  });
  return Object.keys(groups).map(function (k) {
    var g = groups[k];
    // Mixed case ("Inês") beats ALL CAPS and all lowercase when the counts tie.
    var mixed = function (x) { return x !== x.toUpperCase() && x !== x.toLowerCase() ? 1 : 0; };
    var label = Object.keys(g.forms).sort(function (a, b) {
      return g.forms[b] - g.forms[a] || mixed(b) - mixed(a) || (a < b ? -1 : a > b ? 1 : 0);
    })[0];
    return { key: k, label: label, count: g.count };
  }).sort(function (a, b) {
    return b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  });
}

// cfg = {threshold, total}: total is the number of votes cast so far across ALL questions.
// A text question becomes multiple choice once total >= threshold and it has at least one answer to list.
export function buildQuestionState(question, answers, photos, cfg) {
  var s = { id: question.id, text: question.text, hint: question.hint || '', type: question.type, mode: 'free', options: [] };
  if (question.type === 'photo') {
    s.mode = 'choice';
    s.options = photos;
  } else if (cfg.total >= cfg.threshold && answers.length > 0) {
    s.mode = 'choice';
    // Every distinct person, once, alphabetical (accent-aware) so voters find their name fast.
    s.options = tally(answers).map(function (g) { return { id: g.key, label: g.label }; })
      .sort(function (a, b) { // by id (accent-stripped, lowercase): no reliance on localeCompare
        return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
      });
  }
  return s;
}

// One voter's whole ballot: [{questionId, answer}, ...]. All-or-nothing: the first bad item
// returns {ok:false, error, index} and nothing is stored. Returns rows ready for the Votes tab.
export function validateVotes(questions, photos, items) {
  if (!Array.isArray(items) || items.length === 0 || items.length > 20) return { ok: false, error: 'bad_request' };
  var rows = [];
  for (var i = 0; i < items.length; i++) {
    var it = items[i];
    var q = it && questions.filter(function (r) { return String(r.id) === String(it.questionId); })[0];
    if (!q) return { ok: false, error: 'unknown_question', index: i };
    var qPhotos = photos.filter(function (p) { return String(p.questionId) === String(q.id); });
    var v = validateVote(q, qPhotos, it.answer);
    if (!v.ok) return { ok: false, error: v.error, index: i };
    rows.push([String(q.id), v.answer]);
  }
  return { ok: true, rows: rows };
}

export function validateVote(question, photos, rawAnswer) {
  if (question.type === 'photo') {
    var known = photos.some(function (p) { return String(p.id) === String(rawAnswer); });
    return known ? { ok: true, answer: String(rawAnswer) } : { ok: false, error: 'unknown_option' };
  }
  var a = sanitizeAnswer(rawAnswer);
  return a === null ? { ok: false, error: 'invalid_answer' } : { ok: true, answer: a };
}

