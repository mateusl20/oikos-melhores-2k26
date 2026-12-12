// Usage: node tests/gate.js <API_URL> <PIN>
// Needs a freshly seeded, NOT STARTED poll (config open = 0) and WIPES its votes: run it only against a local or throwaway Worker.
const [url, pin] = process.argv.slice(2);
if (!url || !pin) { console.log('usage: node tests/gate.js <API_URL> <PIN>'); process.exit(2); }
let failed = 0;
const check = (name, ok, extra = '') => { console.log((ok ? 'PASS ' : 'FAIL ') + name + (ok ? '' : ' ' + extra)); if (!ok) failed++; };
const get = (qs) => fetch(url + '?' + qs).then((r) => r.json());
const post = (obj) => fetch(url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(obj) }).then((r) => r.json());
const total = async () => (await get('action=results&pin=' + encodeURIComponent(pin))).questions.reduce((n, q) => n + q.total, 0);

(async () => {
  const closed = await get('action=state');
  check('closed poll: state says open=false and lists no questions', closed.open === false && closed.questions.length === 0, JSON.stringify(closed));
  const q = (await get('action=results&pin=' + encodeURIComponent(pin))).questions[0];
  const ballot = { votes: [{ questionId: q.id, answer: 'Ana' }] };
  check('closed poll: a ballot is refused', (await post(ballot)).error === 'closed');
  check('results report open=false', (await get('action=results&pin=' + encodeURIComponent(pin))).open === false);
  check('start with a wrong PIN is refused', (await post({ action: 'open', pin: 'wrong-pin-x' })).error === 'pin');
  check('still closed after the wrong PIN', (await get('action=state')).open === false);
  check('start with the PIN works', (await post({ action: 'open', pin })).ok === true);
  check('open poll: state lists the questions', (await get('action=state')).questions.length > 0);
  check('open poll: a ballot is accepted', (await post(ballot)).ok === true);
  check('the vote was stored', (await total()) === 1, String(await total()));
  const again = await post({ action: 'open', pin });
  check('a second start is refused', again.error === 'already_open', JSON.stringify(again));
  check('...and keeps the real votes', (await total()) === 1, String(await total()));
  check('close with a wrong PIN is refused', (await post({ action: 'close', pin: 'wrong-pin-x' })).error === 'pin');
  check('still open after the wrong PIN', (await get('action=state')).open === true);
  check('close with the PIN works', (await post({ action: 'close', pin })).ok === true);
  const ended = await get('action=state');
  check('ended poll: state says open=false, ended=true', ended.open === false && ended.ended === true, JSON.stringify(ended));
  check('ended poll: a ballot is refused', (await post(ballot)).error === 'closed');
  check('...and the votes are kept', (await total()) === 1, String(await total()));
  check('closing twice is refused', (await post({ action: 'close', pin })).error === 'not_open');
  check('results report ended=true', (await get('action=results&pin=' + encodeURIComponent(pin))).ended === true);
  check('start again works and wipes the votes', (await post({ action: 'open', pin })).ok === true && (await total()) === 0, String(await total()));
  console.log(failed ? 'FAILED' : 'ALL PASSED'); process.exit(failed ? 1 : 0);
})();
