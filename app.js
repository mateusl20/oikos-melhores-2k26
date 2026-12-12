import { getState, sendVotes } from './api.js';
import { GROUP, THEME_TITLE } from './config.js';

const stage = document.getElementById('stage');
const ERRORS = {
  invalid_answer: 'Escreve uma resposta (até 40 caracteres).',
};
const NET_ERROR = 'Não deu para enviar. Tenta outra vez.';

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
function show(node) { stage.replaceChildren(node); }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function intro() {
  const s = el(`<section class="screen hero"><div class="trophy" aria-hidden="true">🏆</div>
    <div class="brand">BEM-VINDO AOS</div><h1>${esc(THEME_TITLE)}</h1><div class="badge">${esc(GROUP)}</div>
    <p>Chegou a hora de premiar quem se destacou ao longo do ano todo.</p><button class="btn" id="go">Começar</button></section>`);
  s.querySelector('#go').onclick = start;
  show(s);
}

// Poll not started yet: a playful page that checks every 5 s and moves on by itself.
const WAIT_LINES = ['A polir os troféus… 🏆', 'A afinar os microfones… 🎤', 'A contar até três… (ainda não) 😏', 'A aquecer os dedos para votar… 👆', 'Já ensaiaste o nome em quem vais votar? 👀'];
function waiting(ended = false) {
  const s = ended ? endedPage() : el(`<section class="screen hero wait"><div class="confetti" aria-hidden="true">${['🎉', '✨', '🏆', '🎊', '⭐', '🎄'].map((e) => `<i>${e}</i>`).join('')}</div>
    <div class="trophy" aria-hidden="true">⏳</div><h1>Calma aí!</h1>
    <p class="big">O inquérito ainda não abriu.</p><p class="line" id="line">${WAIT_LINES[0]}</p>
    <p>Não feches esta página: ela abre sozinha quando for a hora. 🙌</p></section>`);
  show(s);
  let n = 0;
  const swap = ended ? 0 : setInterval(() => { n = (n + 1) % WAIT_LINES.length; s.querySelector('#line').textContent = WAIT_LINES[n]; }, 3000);
  const check = setInterval(async () => {
    let st; try { st = await getState(); } catch { return; }
    if (st.open === false) return;
    clearInterval(swap); clearInterval(check); intro(); // the owner started a new round
  }, 5000);
}

function endedPage() {
  return el(`<section class="screen hero wait"><div class="confetti" aria-hidden="true">${['🎉', '✨', '🏆', '🎊', '⭐', '🎄'].map((e) => `<i>${e}</i>`).join('')}</div>
    <div class="trophy still" aria-hidden="true">🏁</div><h1>Votações encerradas!</h1>
    <p class="big">Obrigado a todos por votarem.</p>
    <p>Os vencedores vão ser anunciados já a seguir. 🏆</p></section>`);
}

function outro() {
  const s = el(`<section class="screen"><div class="ok">🏆</div><h1>Obrigado!</h1>
    <p>Podes votar outra vez quantas vezes quiseres. Só não vale votar em ti mesmo 😏</p>
    <p>Os resultados vão ser anunciados em breve.</p><button class="btn" id="again">Votar outra vez</button></section>`);
  s.querySelector('#again').onclick = start;
  show(s);
}

// Answers stay in memory and go out in ONE request after the last question.
async function start() {
  let state;
  try { state = await getState(); } catch { return fail(start); }
  if (state.open === false) return waiting(state.ended);
  ask(state.questions, 0, []);
}

function ask(questions, i, ballot) {
  if (i >= questions.length) return submit(ballot);
  const q = questions[i];
  const photos = q.type === 'photo';
  const free = q.mode === 'free';
  const last = i + 1 === questions.length;
  const body = free
    ? `<input type="text" id="ans" maxlength="40" autocomplete="off" enterkeyhint="send" placeholder="Escreve aqui…" aria-label="Resposta">
       <button class="btn" id="next">${last ? 'Enviar' : 'Seguinte'}</button>`
    : photos
      ? `<div class="carousel">${q.options.map((o, n) => `<img src="${esc(o.url)}" alt="${esc(o.label)}" ${n ? 'loading="lazy"' : ''}>`).join('')}</div>
         <div class="count" id="count">1 / ${q.options.length}</div>
         <button class="btn" id="pick">${last ? 'Escolher e enviar' : 'Escolher esta foto'}</button>`
      : `<div class="options">${q.options.map((o) => `<button class="opt text" data-a="${esc(o.label)}">${esc(o.label)}</button>`).join('')}
         <button class="opt text other" id="other">Outro…</button></div>`;
  const s = el(`<section class="screen"><div class="progress">🏆 ${i + 1} / ${questions.length}</div><h2>${esc(q.text)}</h2>
    ${q.hint ? `<p class="hint">${esc(q.hint)}</p>` : ''}${body}<p class="err" id="err"></p></section>`);
  let taken = false; // a double tap must not add the answer twice
  const take = (answer) => {
    if (taken) return;
    taken = true;
    show(el('<section class="screen tick"><div class="ok">✅</div></section>')); // quick confirmation, the real send happens after the last question
    setTimeout(() => ask(questions, i + 1, [...ballot, { questionId: q.id, answer }]), 500);
  };

  if (free) {
    const input = s.querySelector('#ans');
    const go = () => {
      const v = input.value.trim();
      if (!v) { s.querySelector('#err').textContent = ERRORS.invalid_answer; return; }
      take(v);
    };
    s.querySelector('#next').onclick = go;
    input.onkeydown = (e) => { if (e.key === 'Enter') go(); };
  } else if (photos) {
    const car = s.querySelector('.carousel');
    const n = q.options.length;
    const at = () => Math.round((car.scrollLeft / Math.max(1, car.scrollWidth - car.clientWidth)) * (n - 1));
    car.onscroll = () => { s.querySelector('#count').textContent = `${at() + 1} / ${n}`; };
    s.querySelector('#pick').onclick = () => take(q.options[at()].id);
  } else {
    s.querySelectorAll('.opt[data-a]').forEach((b) => { b.onclick = () => take(b.dataset.a); });
    const other = s.querySelector('#other'); // a name nobody has voted for yet: back to the text field
    if (other) other.onclick = () => ask([...questions.slice(0, i), { ...q, mode: 'free' }, ...questions.slice(i + 1)], i, ballot);
  }
  show(s);
}

async function submit(ballot) {
  show(el('<section class="screen"><div class="spinner" role="status" aria-label="A enviar"></div><h2>A enviar os teus votos…</h2></section>'));
  let res;
  try { res = await sendVotes(ballot); } catch { res = { ok: false }; }
  if (res.ok) return outro();
  // The server refused the ballot itself (a question changed): retrying the same ballot cannot work.
  const stale = ['invalid_answer', 'unknown_option', 'unknown_question', 'bad_request', 'closed'].includes(res.error);
  if (res.error === 'closed') return waiting(true); // the owner ended the voting while this ballot was on its way
  if (stale) return fail(start, 'Alguma coisa mudou. Vamos recomeçar.', 'Recomeçar');
  fail(() => submit(ballot)); // network or busy: the answers are still here, just retry
}

function fail(retry, msg = NET_ERROR, label = 'Tentar outra vez') {
  const s = el(`<section class="screen"><h2>Ups</h2><p class="err">${esc(msg)}</p><button class="btn" id="retry">${esc(label)}</button></section>`);
  s.querySelector('#retry').onclick = retry;
  show(s);
}

// Closed poll: the wait page first, so nobody even sees the "Começar" button.
(async () => {
  try { const st = await getState(); if (st.open === false) return waiting(st.ended); } catch { /* offline: the intro handles it when they press Começar */ }
  intro();
})();
