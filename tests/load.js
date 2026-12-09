// Usage: node tests/load.js <API_URL> <PIN>
// Needs a text question (and its votes empty at the start, so the 50 sent here cross the threshold) with id "load-test" in the Questions tab (delete its votes afterwards).
const [url, pin] = process.argv.slice(2);
if (!url || !pin) { console.log('usage: node tests/load.js <API_URL> <PIN>'); process.exit(2); }
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + extra)); if (!ok) failed++; };
const totalOf = (r) => (r.questions.find((q) => q.id === 'load-test') || {}).total;
const get = (qs) => fetch(url + '?' + qs).then((r) => r.json());
const names = ['João', 'joao', 'JOÃO', 'Ana', 'ana ', 'Maria'];

(async () => {
  const before = await get('action=results&pin=' + encodeURIComponent(pin));
  check('results accept the PIN', before.ok !== false, JSON.stringify(before));
  check('wrong PIN is refused', (await get('action=results&pin=wrong-pin-x')).ok === false);
  const start = totalOf(before) || 0;
  const t0 = Date.now();
  const post = (votes) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ votes }) }).then((r) => r.json());
  // 50 voters, each sending one whole ballot of 2 answers in one request
  const res = await Promise.all(Array.from({ length: 50 }, (_, i) => post([
    { questionId: 'load-test', answer: names[i % names.length] },
    { questionId: 'load-test', answer: names[(i + 3) % names.length] }])));
  console.log('50 ballots took ' + (Date.now() - t0) + ' ms');
  check('all 50 ballots accepted', res.every((r) => r.ok), JSON.stringify(res.filter((r) => !r.ok)[0]));
  const after = await get('action=results&pin=' + encodeURIComponent(pin));
  check('total grew by exactly 100 (50 ballots x 2)', totalOf(after) === start + 100, 'start ' + start + ' now ' + totalOf(after));
  const q = after.questions.find((x) => x.id === 'load-test');
  check('João/joao/JOÃO are one group', q.groups.some((g) => /^jo[aã]o$/i.test(g.label) && g.count >= 48));
  await new Promise((r) => setTimeout(r, 6000)); // the backend caches state for 5 s
  const state = await get('action=state');
  const lt = state.questions.find((x) => x.id === 'load-test');
  const labels = lt.options.map((o) => o.label);
  check('question switched to choice at 50 votes', lt.mode === 'choice' && labels.length > 0, JSON.stringify(lt));
  const key = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const keys = labels.map(key);
  check('options are one per person, alphabetical', ['ana', 'joao', 'maria'].every((k) => keys.includes(k)) && new Set(keys).size === keys.length && keys.join() === [...keys].sort().join(), labels.join());
  const bad = await post([{ questionId: 'load-test', answer: 'ok' }, { questionId: 'load-test', answer: '   ' }]);
  check('a ballot with one empty answer is rejected', bad.ok === false && bad.error === 'invalid_answer' && bad.index === 1, JSON.stringify(bad));
  const final = await get('action=results&pin=' + encodeURIComponent(pin));
  check('...and stores none of its answers', totalOf(final) === start + 100, 'now ' + totalOf(final));
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL load test crashed: ' + e.message); process.exit(1); });
