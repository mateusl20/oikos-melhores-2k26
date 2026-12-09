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
  const res = await Promise.all(Array.from({ length: 50 }, (_, i) =>
    fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' },
      body: JSON.stringify({ questionId: 'load-test', answer: names[i % names.length] }) }).then((r) => r.json())));
  console.log('50 votes took ' + (Date.now() - t0) + ' ms');
  check('all 50 votes accepted', res.every((r) => r.ok), JSON.stringify(res.filter((r) => !r.ok)[0]));
  const after = await get('action=results&pin=' + encodeURIComponent(pin));
  check('total grew by exactly 50', totalOf(after) === start + 50, 'start ' + start + ' now ' + totalOf(after));
  const q = after.questions.find((x) => x.id === 'load-test');
  check('João/joao/JOÃO are one group of 3x', q.groups.some((g) => /^jo[aã]o$/i.test(g.label) && g.count >= 24));
  await new Promise((r) => setTimeout(r, 6000)); // the backend caches state for 5 s
  const state = await get('action=state');
  const lt = state.questions.find((x) => x.id === 'load-test');
  const labels = lt.options.map((o) => o.label);
  check('question switched to choice at 50 votes', lt.mode === 'choice' && labels.length > 0, JSON.stringify(lt));
  check('options are one per person, alphabetical', labels.length === 3 && labels.join() === [...labels].sort((a, b) => a.localeCompare(b, 'pt')).join(), labels.join());
  const bad = await fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify({ questionId: 'load-test', answer: '   ' }) }).then((r) => r.json());
  check('empty answer is rejected', bad.ok === false);
  process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('FAIL load test crashed: ' + e.message); process.exit(1); });
