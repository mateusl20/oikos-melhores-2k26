import { API_URL } from './config.js';

// ---- in-memory mock, used only when API_URL is empty ----
const mock = {
  votes: { n1: [], n2: [], n3: [], n4: [], n5: [] },
  pin: '1234',
  qs: [
    { id: 'n1', text: 'Quem foi o jovem mais acolhedor?', hint: 'Quem se esforça para que todos se sintam em casa?', type: 'text' },
    { id: 'n2', text: 'Quem foi o jovem mais disponível para servir?', hint: 'Quem mais te inspirou com o seu serviço a Deus este ano?', type: 'text' },
    { id: 'n3', text: 'Quem foi o jovem mais competitivo?', hint: 'Quem leva cada jogo, quebra-gelo e dinâmica mesmo a sério?', type: 'text' },
    { id: 'n4', text: 'Quem está mais natalício hoje?', hint: 'Olha à tua volta: quem está mais vestido a rigor para a nossa festa de Natal?', type: 'text' },
    { id: 'n5', text: 'Qual foi o melhor personagem do desfile do retiro?', hint: 'Agora é a tua vez de escolher! Desliza pelas fotos e escolhe a tua favorita.', type: 'photo' },
  ],
  photos: Array.from({ length: 21 }, (_, i) => ({ id: 'p' + (i + 1), label: 'Foto ' + (i + 1), url: `img/${String(i + 1).padStart(2, '0')}.jpg` })),
};
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function mockTally(a) {
  const g = Object.create(null);
  a.forEach((x) => { const k = norm(x); (g[k] ||= { label: x, count: 0 }).count++; });
  return Object.values(g).sort((x, y) => y.count - x.count);
}
const mockApi = {
  async state() {
    return { questions: mock.qs.map((q) => {
      const a = mock.votes[q.id];
      if (q.type === 'photo') return { ...q, mode: 'choice', options: mock.photos };
      if (a.length >= 8) return { ...q, mode: 'choice', options: mockTally(a).map((g) => ({ id: norm(g.label), label: g.label })).sort((x, y) => (x.id < y.id ? -1 : x.id > y.id ? 1 : 0)) };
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
