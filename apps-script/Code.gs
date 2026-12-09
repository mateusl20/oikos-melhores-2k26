// ===== Pure logic (no SpreadsheetApp here; unit-tested by tests/logic.test.js) =====

function normalizeKey(s) {
  return String(s).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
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
    var label = Object.keys(g.forms).sort(function (a, b) {
      return g.forms[b] - g.forms[a] || (a < b ? -1 : a > b ? 1 : 0);
    })[0];
    return { key: k, label: label, count: g.count };
  }).sort(function (a, b) {
    return b.count - a.count || (a.key < b.key ? -1 : a.key > b.key ? 1 : 0);
  });
}

// cfg = {threshold, total}: total is the number of votes cast so far across ALL questions.
// A text question becomes multiple choice once total >= threshold and it has at least one answer to list.
function buildQuestionState(question, answers, photos, cfg) {
  var s = { id: question.id, text: question.text, type: question.type, mode: 'free', options: [] };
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
function validateVotes(questions, photos, items) {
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

function validateVote(question, photos, rawAnswer) {
  if (question.type === 'photo') {
    var known = photos.some(function (p) { return String(p.id) === String(rawAnswer); });
    return known ? { ok: true, answer: String(rawAnswer) } : { ok: false, error: 'unknown_option' };
  }
  var a = sanitizeAnswer(rawAnswer);
  return a === null ? { ok: false, error: 'invalid_answer' } : { ok: true, answer: a };
}

// ===== Apps Script glue (Sheet access, HTTP). Verified by the load test, not by unit tests. =====

var TABS = {
  Questions: ['id', 'text', 'type'],
  Photos: ['questionId', 'id', 'label', 'url'],
  Votes: ['timestamp', 'questionId', 'answer'],
  Config: ['key', 'value']
};

function ss_() { return SpreadsheetApp.getActiveSpreadsheet(); }

function readTab_(name) {
  var v = ss_().getSheetByName(name).getDataRange().getValues();
  var head = v.shift();
  return v.filter(function (r) { return r[0] !== ''; }).map(function (r) {
    var o = {};
    head.forEach(function (h, i) { o[h] = r[i]; });
    return o;
  });
}

// Questions, Photos and Config rarely change: keep them in the script cache for 60 s so a vote
// does not re-read the Sheet. Edits to those tabs show up within a minute.
function cachedTab_(name) {
  var cache = CacheService.getScriptCache();
  var hit = cache.get('tab:' + name);
  if (hit) return JSON.parse(hit);
  var rows = readTab_(name);
  cache.put('tab:' + name, JSON.stringify(rows), 60);
  return rows;
}

function jsonOut_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function config_() {
  var c = { threshold: 50, total: 0 };
  cachedTab_('Config').forEach(function (r) {
    var n = Number(r.value);
    if (r.key === 'threshold' && n > 0) c.threshold = n;
  });
  return c;
}

// Answers defused by sanitizeAnswer may come back with the leading ' still in place.
function answersByQuestion_() {
  var by = Object.create(null);
  readTab_('Votes').forEach(function (r) {
    var a = String(r.answer).replace(/^'(?=[=+\-@])/, '');
    (by[r.questionId] = by[r.questionId] || []).push(a);
  });
  return by;
}

function photosFor_(photos, qid) {
  return photos.filter(function (p) { return String(p.questionId) === String(qid); })
    .map(function (p) { return { id: p.id, label: p.label, url: p.url }; });
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  if (p.action === 'state') {
    // The whole state is cached for 5 s: at most one read of the Votes tab per 5 s, however many voters.
    var cache = CacheService.getScriptCache();
    var hit = cache.get('state');
    if (hit) return ContentService.createTextOutput(hit).setMimeType(ContentService.MimeType.JSON);
    var photos = cachedTab_('Photos');
    var by = answersByQuestion_();
    var cfg = config_();
    cfg.total = Object.keys(by).reduce(function (n, k) { return n + by[k].length; }, 0);
    var out = JSON.stringify({ questions: cachedTab_('Questions').map(function (q) {
      return buildQuestionState(q, by[q.id] || [], photosFor_(photos, q.id), cfg);
    }) });
    cache.put('state', out, 5);
    return ContentService.createTextOutput(out).setMimeType(ContentService.MimeType.JSON);
  }
  if (p.action === 'results') {
    var pin = PropertiesService.getScriptProperties().getProperty('PIN');
    if (!pin || String(p.pin) !== pin) return jsonOut_({ ok: false, error: 'pin' });
    // Results are never cached: the organiser always sees the live counts.
    var questions = readTab_('Questions');
    var allPhotos = readTab_('Photos');
    var byQ = answersByQuestion_();
    return jsonOut_({ questions: questions.map(function (q) {
      var answers = byQ[q.id] || [];
      var labels = photosFor_(allPhotos, q.id).reduce(function (m, ph) { m[normalizeKey(ph.id)] = ph.label; return m; }, {});
      var groups = q.type === 'photo'
        ? tally(answers).map(function (g) { return { label: labels[g.key] || g.label, count: g.count }; })
        : tally(answers).map(function (g) { return { label: g.label, count: g.count }; });
      return { id: q.id, text: q.text, total: answers.length, groups: groups };
    }) });
  }
  return jsonOut_({ ok: false, error: 'bad_request' });
}

// Body: {votes: [{questionId, answer}, ...]} sent as text/plain. One voter's whole ballot in one request.
function doPost(e) {
  var body;
  try { body = JSON.parse(e.postData.contents); } catch (err) { return jsonOut_({ ok: false, error: 'bad_request' }); }
  if (!body || typeof body !== 'object') return jsonOut_({ ok: false, error: 'bad_request' });
  var v = validateVotes(cachedTab_('Questions'), cachedTab_('Photos'), body.votes);
  if (!v.ok) return jsonOut_(v);
  var now = new Date();
  var rows = v.rows.map(function (r) { return [now, r[0], r[1]]; });
  var lock = LockService.getScriptLock();
  try { lock.waitLock(30000); } catch (err) { return jsonOut_({ ok: false, error: 'busy' }); }
  try {
    var sh = ss_().getSheetByName('Votes');
    sh.getRange(sh.getLastRow() + 1, 1, rows.length, 3).setValues(rows);
    SpreadsheetApp.flush(); // commit before the next voter takes the lock, or it may see a stale last row and overwrite ours
  } finally {
    lock.releaseLock();
  }
  return jsonOut_({ ok: true });
}

// Run once from the Apps Script editor. Safe to run twice: existing tabs are left alone.
function setup() {
  var samples = {
    Questions: [['q1', 'Quem é a pessoa mais engraçada?', 'text'], ['q2', 'Qual foi o melhor momento do ano?', 'text'],
      ['q3', 'Quem merece o prémio de melhor amigo?', 'text'], ['q4', 'Qual é a melhor foto do ano?', 'photo']],
    Photos: [['q4', 'p1', 'Foto 1', 'img/1.jpg'], ['q4', 'p2', 'Foto 2', 'img/2.jpg'], ['q4', 'p3', 'Foto 3', 'img/3.jpg']],
    Config: [['threshold', 50]]
  };
  Object.keys(TABS).forEach(function (name) {
    if (ss_().getSheetByName(name)) return;
    var sh = ss_().insertSheet(name);
    if (name === 'Votes') sh.getRange('C:C').setNumberFormat('@'); // keep answers like 1/2 or 007 as text
    sh.appendRow(TABS[name]);
    (samples[name] || []).forEach(function (r) { sh.appendRow(r); });
  });
}
