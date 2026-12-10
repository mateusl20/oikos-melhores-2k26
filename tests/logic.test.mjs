// Unit tests for the pure voting logic shared by the Worker.
import { normalizeKey, sanitizeAnswer, tally, buildQuestionState, validateVotes, validateVote } from '../worker/src/logic.mjs';
let failed = 0;
function check(name, fn) {
  try { fn(); console.log('PASS ' + name); }
  catch (e) { failed++; console.log('FAIL ' + name + ' - ' + e.message); }
}
const eq = (a, b) => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(JSON.stringify(a) + ' !== ' + JSON.stringify(b)); };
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

check('label tie prefers the properly capitalised form over ALL CAPS and all lowercase', () => {
  eq(tally(['INÊS', 'ines', 'Inês'])[0].label, 'Inês');
  eq(tally(['retiro de páscoa', 'RETIRO DE PÁSCOA', 'Retiro de Páscoa'])[0].label, 'Retiro de Páscoa');
});
check('label still follows the most frequent form when it is not a tie', () => eq(tally(['ines', 'ines', 'Inês'])[0].label, 'ines'));
const q = { id: 'q1', text: 'Quem?', type: 'text' }, cfg = { threshold: 30 };
const many = n => Array.from({ length: n }, (_, i) => 'n' + (i % 8));
check('buildQuestionState 29 answers is free', () => { const s = buildQuestionState(q, many(29), [], cfg); eq(s.mode, 'free'); eq(s.options, []); });
check('buildQuestionState passes the hint through', () => eq(buildQuestionState({ ...q, hint: 'Dica' }, [], [], cfg).hint, 'Dica'));
check('buildQuestionState 30 answers is choice', () => eq(buildQuestionState(q, many(30), [], cfg).mode, 'choice'));
check('votes on OTHER questions do not count towards the threshold', () => eq(buildQuestionState(q, many(10), [], cfg).mode, 'free'));
check('choice with no answers yet stays free (nothing to list)', () => eq(buildQuestionState(q, [], [], { threshold: 0 }).mode, 'free'));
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
const qs = [{ id: 'q1', type: 'text' }, { id: 'q4', type: 'photo' }];
const allPhotos = [{ questionId: 'q4', id: 'p1', label: 'A', url: 'x' }];
check('validateVotes accepts a batch for text and photo questions', () =>
  eq(validateVotes(qs, allPhotos, [{ questionId: 'q1', answer: ' Ana ' }, { questionId: 'q4', answer: 'p1' }]), { ok: true, rows: [['q1', 'Ana'], ['q4', 'p1']] }));
check('validateVotes reports the index of an empty answer and stores nothing', () =>
  eq(validateVotes(qs, allPhotos, [{ questionId: 'q1', answer: 'Ana' }, { questionId: 'q1', answer: '  ' }]), { ok: false, error: 'invalid_answer', index: 1 }));
check('validateVotes rejects an unknown question', () => eq(validateVotes(qs, allPhotos, [{ questionId: 'zz', answer: 'a' }]).error, 'unknown_question'));
check('validateVotes rejects an unknown photo id', () => eq(validateVotes(qs, allPhotos, [{ questionId: 'q4', answer: 'nope' }]).error, 'unknown_option'));
check('validateVotes rejects an empty list and a non-list', () => { eq(validateVotes(qs, allPhotos, []).ok, false); eq(validateVotes(qs, allPhotos, 'x').ok, false); });
check('validateVotes rejects more than 20 items', () => eq(validateVotes(qs, allPhotos, Array.from({ length: 21 }, () => ({ questionId: 'q1', answer: 'a' }))).ok, false));
check('validateVotes defuses formula-looking answers', () => eq(validateVotes(qs, allPhotos, [{ questionId: 'q1', answer: '=1+1' }]).rows[0][1][0], "'"));
process.exit(failed ? 1 : 0);
