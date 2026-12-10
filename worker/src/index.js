import { buildQuestionState, tally, normalizeKey, validateVotes } from './logic.mjs';

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
  'Access-Control-Allow-Headers': 'Content-Type',
};
const json = (obj, status = 200) =>
  new Response(JSON.stringify(obj), { status, headers: { ...CORS, 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

const content = (db) => db.batch([
  db.prepare('SELECT id, text, hint, type FROM questions ORDER BY position'),
  db.prepare('SELECT question_id AS questionId, id, label, url FROM photos ORDER BY position'),
]);

async function load(db) {
  const [q, p, c, v] = await db.batch([
    db.prepare('SELECT id, text, hint, type FROM questions ORDER BY position'),
    db.prepare('SELECT question_id AS questionId, id, label, url FROM photos ORDER BY position'),
    db.prepare('SELECT key, value FROM config'),
    db.prepare('SELECT question_id AS questionId, answer FROM votes'),
  ]);
  const cfg = { threshold: 50 };
  for (const r of c.results) if (r.key === 'threshold' && Number(r.value) > 0) cfg.threshold = Number(r.value);
  const by = new Map(); // Map, not {}: an answer like "constructor" must not hit Object.prototype
  for (const r of v.results) {
    const a = String(r.answer).replace(/^'(?=[=+\-@])/, ''); // sanitizeAnswer defuses formulas with a leading '
    if (!by.has(r.questionId)) by.set(r.questionId, []);
    by.get(r.questionId).push(a);
  }
  return { questions: q.results, photos: p.results, cfg, by, total: v.results.length };
}

const photosFor = (photos, qid) => photos.filter((x) => x.questionId === qid).map(({ id, label, url }) => ({ id, label, url }));

async function state(db) {
  const { questions, photos, cfg, by, total } = await load(db);
  cfg.total = total;
  return json({ questions: questions.map((q) => buildQuestionState(q, by.get(q.id) || [], photosFor(photos, q.id), cfg)) });
}

async function results(db, env, pin) {
  if (!env.PIN || pin !== env.PIN) return json({ ok: false, error: 'pin' });
  const { questions, photos, by } = await load(db);
  return json({ questions: questions.map((q) => {
    const answers = by.get(q.id) || [];
    const labels = new Map(photosFor(photos, q.id).map((ph) => [normalizeKey(ph.id), ph.label]));
    return { id: q.id, text: q.text, total: answers.length,
      groups: tally(answers).map((g) => ({ label: labels.get(g.key) || g.label, count: g.count })) };
  }) });
}

// Body: {votes: [{questionId, answer}, ...]} (sent as text/plain). One voter's whole ballot, all or nothing.
async function vote(db, request) {
  let body;
  try { body = JSON.parse(await request.text()); } catch { return json({ ok: false, error: 'bad_request' }); }
  if (!body || typeof body !== 'object') return json({ ok: false, error: 'bad_request' });
  const [q, p] = await content(db); // a vote needs only the questions and photos, not every vote so far
  const v = validateVotes(q.results, p.results, body.votes);
  if (!v.ok) return json(v);
  const stmt = db.prepare('INSERT INTO votes (question_id, answer) VALUES (?, ?)');
  await db.batch(v.rows.map((r) => stmt.bind(r[0], r[1]))); // one transaction
  return json({ ok: true });
}

export default {
  async fetch(request, env) {
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: CORS });
    try {
      const url = new URL(request.url);
      if (request.method === 'POST') return await vote(env.DB, request);
      const action = url.searchParams.get('action');
      if (action === 'state') return await state(env.DB);
      if (action === 'results') return await results(env.DB, env, url.searchParams.get('pin') || '');
      return json({ ok: false, error: 'bad_request' });
    } catch (err) {
      console.error(err);
      return json({ ok: false, error: 'server' }, 500);
    }
  },
};
