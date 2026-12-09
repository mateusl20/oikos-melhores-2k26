import { getState, sendVote } from './api.js';
import { GROUP, THEME_TITLE } from './config.js';

const stage = document.getElementById('stage');
const ERRORS = {
  invalid_answer: 'Escreve uma resposta (até 40 caracteres).',
  unknown_option: 'Essa opção já não existe. Escolhe outra.',
};
ERRORS.busy = 'Está muita gente a votar. Tenta outra vez.';
const NET_ERROR = 'Não deu para enviar. Tenta outra vez.';

function el(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
function show(node) { stage.replaceChildren(node); }
function esc(s) { return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

function intro() {
  const s = el(`<section class="screen"><div class="brand">${esc(GROUP)}</div><h1>${esc(THEME_TITLE)}</h1>
    <p>Vota nas categorias do ano. Demora 1 minuto.</p><button class="btn" id="go">Começar</button></section>`);
  s.querySelector('#go').onclick = () => run(0);
  show(s);
}

function outro() {
  const s = el(`<section class="screen"><div class="ok">🎉</div><h1>Obrigado!</h1>
    <p>Os resultados vão ser anunciados em breve.</p><button class="btn ghost" id="again">Votar outra vez</button></section>`);
  s.querySelector('#again').onclick = () => run(0);
  show(s);
}

async function run(i) {
  let state;
  try { state = await getState(); } catch { return fail(() => run(i)); }
  if (i >= state.questions.length) return outro();
  question(state.questions[i], i, state.questions.length);
}

function fail(retry) {
  const s = el(`<section class="screen"><h2>Sem ligação</h2><p class="err">${NET_ERROR}</p><button class="btn" id="retry">Tentar outra vez</button></section>`);
  s.querySelector('#retry').onclick = retry;
  show(s);
}

function question(q, i, total) {
  const isFree = q.mode === 'free';
  const photos = q.type === 'photo';
  const body = isFree
    ? `<input type="text" id="ans" maxlength="40" autocomplete="off" enterkeyhint="send" placeholder="Escreve aqui…" aria-label="Resposta">
       <button class="btn" id="send">Enviar</button>`
    : `<div class="options ${photos ? 'photos' : ''}">${q.options.map((o) => photos
        ? `<button class="opt" data-a="${esc(o.id)}"><img src="${esc(o.url)}" alt="${esc(o.label)}"><span>${esc(o.label)}</span></button>`
        : `<button class="opt text" data-a="${esc(o.label)}">${esc(o.label)}</button>`).join('')}
       ${photos ? '' : '<button class="opt text other" id="other">Outro…</button>'}</div>`;
  const s = el(`<section class="screen"><div class="progress">${i + 1} / ${total}</div><h2>${esc(q.text)}</h2>${body}<p class="err" id="err"></p></section>`);
  const err = s.querySelector('#err');
  const controls = () => s.querySelectorAll('button, input');
  let sending = false;

  async function submit(answer, btn) {
    if (sending) return; // one tap = one vote
    sending = true;
    controls().forEach((c) => { c.disabled = true; });
    btn.classList.add('loading');
    err.textContent = '';
    let res;
    try { res = await sendVote(q.id, answer); } catch { res = { ok: false }; }
    if (res.ok) {
      show(el('<section class="screen"><div class="ok">✅</div></section>'));
      setTimeout(() => run(i + 1), 325);
    } else {
      btn.classList.remove('loading');
      err.textContent = ERRORS[res.error] || NET_ERROR;
      sending = false;
      controls().forEach((c) => { c.disabled = false; }); // typed text is kept
    }
  }

  if (isFree) {
    const input = s.querySelector('#ans');
    const send = s.querySelector('#send');
    send.onclick = () => submit(input.value, send);
    input.onkeydown = (e) => { if (e.key === 'Enter') submit(input.value, send); };
  } else {
    s.querySelectorAll('.opt[data-a]').forEach((b) => { b.onclick = () => submit(b.dataset.a, b); });
    const other = s.querySelector('#other'); // a name nobody has voted for yet: back to the text field
    if (other) other.onclick = () => question({ ...q, mode: 'free' }, i, total);
  }
  show(s);
}

intro();
