// Loads apps-script/Code.gs (plain global functions) and checks the pure logic.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = vm.createContext({});
vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), ctx);
let failed = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' - ' + e.message); }
}
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' !== ' + JSON.stringify(b)); };
const f = (name) => (...a) => ctx[name](...a); // late lookup so a missing function is a FAIL, not a crash
const normalizeKey = f('normalizeKey'), sanitizeAnswer = f('sanitizeAnswer'), tally = f('tally'),
  buildQuestionState = f('buildQuestionState'), validateVote = f('validateVote');

check('normalizeKey strips case, accents, extra spaces', () => eq(normalizeKey('  JoÃo  Silva '), 'joao silva'));
check('sanitizeAnswer rejects empty', () => eq(sanitizeAnswer(''), null));
check('sanitizeAnswer rejects whitespace only', () => eq(sanitizeAnswer('   '), null));
check('sanitizeAnswer rejects 41 chars', () => eq(sanitizeAnswer('x'.repeat(41)), null));
check('sanitizeAnswer accepts 40 chars', () => eq(sanitizeAnswer('x'.repeat(40)), 'x'.repeat(40)));
check('sanitizeAnswer rejects non-string', () => eq(sanitizeAnswer(undefined), null));
for (const s of ['=HYPERLINK("http://x")', '+1', '-1', '@a'])
  check('sanitizeAnswer defuses ' + s[0], () => eq(sanitizeAnswer(s)[0], "'"));
check('tally groups variants, label = most frequent raw form', () =>
  eq(tally(['João', 'João', 'joao', ' JOÃO ', 'Ana']), [{ key: 'joao', label: 'João', count: 4 }, { key: 'ana', label: 'Ana', count: 1 }]));
check('tally label tie goes to code-unit alphabetical', () => eq(tally(['joao', 'João'])[0].label, 'João'));
check('tally tie order is by key', () => eq(tally(['b', 'a']).map(g => g.key), ['a', 'b']));

const q = { id: 'q1', text: 'Quem?', type: 'text' }, cfg = { threshold: 50 };
const many = n => Array.from({ length: n }, (_, i) => 'n' + (i % 8));
check('buildQuestionState 49 answers is free', () => { const s = buildQuestionState(q, many(49), [], cfg); eq(s.mode, 'free'); eq(s.options, []); });
check('buildQuestionState 50 answers is choice', () => eq(buildQuestionState(q, many(50), [], cfg).mode, 'choice'));
check('choice offers every distinct answer, not just a top few', () => eq(buildQuestionState(q, many(50), [], cfg).options.length, 8));
check('choice options are alphabetical, accent-aware, one per person', () =>
  eq(buildQuestionState(q, ['Zé', 'Bruno', 'Ana', 'ana', 'Álvaro'], [], { threshold: 5 }).options.map(o => o.label), ['Álvaro', 'Ana', 'Bruno', 'Zé']));
const photos = [{ id: 'p1', label: 'A', url: 'img/a.jpg' }, { id: 'p2', label: 'B', url: 'img/b.jpg' }];
const pq = { id: 'q4', text: 'Foto?', type: 'photo' };
check('photo question is choice with 0 votes', () => { const s = buildQuestionState(pq, [], photos, cfg); eq(s.mode, 'choice'); eq(s.options, photos); });
check('validateVote photo rejects unknown id', () => eq(validateVote(pq, photos, 'zz').ok, false));
check('validateVote photo accepts known id', () => eq(validateVote(pq, photos, 'p1'), { ok: true, answer: 'p1' }));
check('validateVote text accepts free answer after switch', () => eq(validateVote(q, [], 'Novo nome'), { ok: true, answer: 'Novo nome' }));
check('validateVote text rejects empty', () => eq(validateVote(q, [], '  ').ok, false));
check('validateVote photo accepts numeric sheet id given as string', () => eq(validateVote(pq, [{ id: 1, label: 'A', url: 'x' }], '1').ok, true));
check('tally survives prototype-named answers', () => {
  const t = tally(['constructor', 'Constructor', 'toString', '__proto__', 'hasOwnProperty']);
  eq(t.reduce((n, g) => n + g.count, 0), 5);
  eq(t[0].count, 2);
});
check('options stay alphabetical even where localeCompare is unavailable', () => {
  // Apps Script's runtime may not honour localeCompare; simulate an engine where it ignores order.
  const c2 = vm.createContext({});
  vm.runInContext('String.prototype.localeCompare = function () { return 0; };', c2);
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../apps-script/Code.gs'), 'utf8'), c2);
  const o = c2.buildQuestionState({ id: 'q', text: 't', type: 'text' }, ['Zé', 'Zé', 'Bruno', 'Ana', 'Álvaro'], [], { threshold: 5 }).options;
  eq(o.map(x => x.label), ['Álvaro', 'Ana', 'Bruno', 'Zé']);
});
process.exit(failed ? 1 : 0);
