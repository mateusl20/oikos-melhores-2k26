import { API_URL } from './config.js';

// ---- in-memory mock, used only when API_URL is empty ----
const mock = {
  votes: { n1: [], n2: [], n3: [], n4: [], n5: [] },
  pin: '1234',
  open: true, // the mock starts open so the page can be tried without a backend
  qs: [
    { id: 'n1', text: 'Quem foi o jovem mais acolhedor?', hint: 'Quem se esforça para que todos se sintam em casa?', type: 'text' },
    { id: 'n2', text: 'Quem foi o jovem mais disponível para servir?', hint: 'Quem mais te inspirou com o seu serviço a Deus este ano?', type: 'text' },
    { id: 'n3', text: 'Quem foi o jovem mais competitivo?', hint: 'Quem leva cada jogo, quebra-gelo e dinâmica mesmo a sério?', type: 'text' },
    { id: 'n4', text: 'Quem está mais natalício hoje?', hint: 'Olha à tua volta: quem está mais vestido a rigor para a nossa festa de Natal?', type: 'text' },
    { id: 'n5', text: 'Qual foi o melhor personagem do desfile do retiro?', hint: 'Agora é a tua vez de escolher! Desliza pelas fotos e escolhe a tua favorita.', type: 'photo' },
  ],
  photos: [{ id: 'p2', label: 'Nikolas - Simão o Zelote', url: 'img/02.jpg' }, { id: 'p5', label: 'Manu - Rainha Ester', url: 'img/05.jpg' }, { id: 'p6', label: 'Marta - Marta', url: 'img/06.jpg' }, { id: 'p7', label: 'Yasmin - Miriam', url: 'img/07.jpg' }, { id: 'p9', label: 'Natacha - Damarís', url: 'img/09.jpg' }, { id: 'p11', label: 'Raquel Lagos - Marta', url: 'img/11.jpg' }, { id: 'p18', label: 'Doriane - Hagar', url: 'img/18.jpg' }, { id: 'p20', label: 'João - João Batista', url: 'img/20.jpg' }, { id: 'p21', label: 'A Arca de Noé', url: 'img/21.jpg' }, { id: 'p22', label: 'Graciete - Mulher do Fluxo de Sangue', url: 'img/22.jpg' }, { id: 'p24', label: 'Alexandre - Simão Pedro', url: 'img/24.jpg' }, { id: 'p25', label: 'Moisés e as Águas', url: 'img/25.jpg' }, { id: 'p26', label: '3 Rainhas Magas', url: 'img/26.jpg' }],
};
const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
function mockTally(a) {
  const g = Object.create(null);
  a.forEach((x) => { const k = norm(x); (g[k] ||= { label: x, count: 0 }).count++; });
  return Object.values(g).sort((x, y) => y.count - x.count);
}
const mockApi = {
  async state() {
    if (!mock.open) return { open: false, ended: !!mock.ended, questions: [] };
    return { open: true, questions: mock.qs.map((q) => {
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

// The owner starts the poll (also wipes the test votes). Returns {ok} or {ok:false, error}.
export async function startPoll(pin) {
  if (!API_URL) {
    if (pin !== mock.pin) return { ok: false, error: 'pin' };
    mock.open = true; mock.ended = false;
    return { ok: true };
  }
  const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'open', pin }) });
  return r.json();
}

// The owner ends the voting; votes are kept.
export async function closePoll(pin) {
  if (!API_URL) {
    if (pin !== mock.pin) return { ok: false, error: 'pin' };
    mock.open = false; mock.ended = true;
    return { ok: true };
  }
  const r = await fetch(API_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ action: 'close', pin }) });
  return r.json();
}

export async function getResults(pin) {
  if (!API_URL) {
    if (pin !== mock.pin) return { ok: false, error: 'pin' };
    return { open: mock.open, ended: !!mock.ended, questions: mock.qs.map((q) => ({ id: q.id, text: q.text, total: mock.votes[q.id].length,
      groups: mockTally(mock.votes[q.id]).map((g) => ({ label: g.label, count: g.count })) })) };
  }
  const r = await fetch(API_URL + '?action=results&pin=' + encodeURIComponent(pin));
  return r.json();
}
