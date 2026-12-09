import { API_URL } from './config.js';

// ---- in-memory mock, used only when API_URL is empty ----
const svg = (c) => 'data:image/svg+xml,' + encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="400" height="300"><rect width="400" height="300" fill="${c}"/></svg>`);
const mock = {
  votes: { q1: [], q2: [], q3: [], q4: [] },
  pin: '1234',
  qs: [
    { id: 'q1', text: 'Quem é a pessoa mais engraçada?', type: 'text' },
    { id: 'q2', text: 'Qual foi o melhor momento do ano?', type: 'text' },
    { id: 'q3', text: 'Quem merece o prémio de melhor amigo?', type: 'text' },
    { id: 'q4', text: 'Qual é a melhor foto do ano?', type: 'photo' },
  ],
  photos: [{ id: 'p1', label: 'Foto 1', url: svg('#ff4d8d') }, { id: 'p2', label: 'Foto 2', url: svg('#7c4dff') }, { id: 'p3', label: 'Foto 3', url: svg('#00c2a8') }],
};
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function mockTally(a) {
  const g = Object.create(null);
  a.forEach((x) => { const k = norm(x); (g[k] ||= { label: x, count: 0 }).count++; });
  return Object.values(g).sort((x, y) => y.count - x.count);
}
const mockApi = {
  async state() {
    const total = Object.values(mock.votes).reduce((n, v) => n + v.length, 0);
    return { questions: mock.qs.map((q) => {
      const a = mock.votes[q.id];
      if (q.type === 'photo') return { ...q, mode: 'choice', options: mock.photos };
      if (total >= 8 && a.length) return { ...q, mode: 'choice', options: mockTally(a).map((g) => ({ id: norm(g.label), label: g.label })).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)) };
      return { ...q, mode: 'free', options: [] };
    }) };
  },
  async votes(items) {
    const bad = items.some((it) => { const q = mock.qs.find((x) => x.id === it.questionId); return !q || (q.type !== 'photo' && (!String(it.answer).trim() || String(it.answer).length > 40)); });
    if (bad) return { ok: false, error: 'invalid_answer' };
    items.forEach((it) => mock.votes[it.questionId].push(String(it.answer).trim()));
    window.__mockVotes = mock.votes; // for manual checks in the console
    return { ok: true };
  },
};

// ---- real API ----
export async function getState() {
  if (!API_URL) return mockApi.state();
  const r = await fetch(API_URL + '?action=state');
  return r.json();
}

export async function sendVotes(votes) {
  if (!API_URL) return mockApi.votes(votes);
  // text/plain keeps the request "simple" so the browser skips a CORS preflight Apps Script cannot answer
  const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ votes }) });
  return r.json();
}

export async function getResults(pin) {
  if (!API_URL) {
    if (pin !== mock.pin) return { ok: false, error: 'pin' };
    return { questions: mock.qs.map((q) => ({ id: q.id, text: q.text, total: mock.votes[q.id].length,
      groups: mockTally(mock.votes[q.id]).map((g) => ({ label: g.label, count: g.count })) })) };
  }
  const r = await fetch(API_URL + '?action=results&pin=' + encodeURIComponent(pin));
  return r.json();
}
