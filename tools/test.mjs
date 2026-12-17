// Schnelltest der Lernlogik und der Antwortprüfung
import { schedule, retrievability, DAY } from '../js/srs.js';
import { checkAnswer, normalize } from '../js/match.js';
let fail = 0;
const ok = (cond, msg) => { if (!cond) { fail++; console.log('✗', msg); } else console.log('✓', msg); };

// FSRS: Verlauf einer Karte, die immer „gewusst“ wird
let t = Date.parse('2026-12-17T09:00:00');
let c = null; const ivls = [];
for (let i = 0; i < 6; i++) { c = schedule(c, 3, t); ivls.push(c.ivl); t = c.due + 9 * 3600e3; }
console.log('Intervalle bei „gewusst“:', ivls.join(', '), 'Tage');
ok(ivls.every((v, i) => i === 0 || v > ivls[i - 1]), 'Intervalle wachsen');
let g = null; const gi = [];
t = Date.parse('2026-12-17T09:00:00');
for (let i = 0; i < 6; i++) { g = schedule(g, 2, t); gi.push(g.ivl); t = g.due + 9 * 3600e3; }
console.log('Intervalle bei „geraten“:', gi.join(', '), 'Tage');
ok(gi[5] < ivls[5], '„Geraten“ wächst langsamer als „Gewusst“');
const lapse = schedule(c, 1, t);
ok(lapse.ivl === 1 && lapse.s < c.s && lapse.streak === 0, `Fehler setzt zurück (s ${c.s.toFixed(1)} → ${lapse.s.toFixed(1)})`);
ok(Math.abs(retrievability({ last: 1, s: 10 }, 1 + 10 * DAY) - 0.9) < 0.001, 'Erinnerung nach s Tagen = 90 %');

// Antwortprüfung
const cases = [
  ['goethe', ['Johann Wolfgang von Goethe', 'Goethe'], true],
  ['Kolumbos', ['Christoph Kolumbus', 'Kolumbus'], true],
  ['der Bundestag', ['Der Bundestag', 'Bundestag'], true],
  ['bundesrat', ['Der Bundestag', 'Bundestag'], false],
  ['1788', ['1789'], false],
  ['1789', ['1789'], true],
  ['h2o', ['H₂O', 'H2O'], true],
  ['Fünf', ['5'], true],
  ['3,14', ['3,14', '3.14'], true],
  ['mandarin', ['Chinesisch (Mandarin)'], true],
  ['chinesisch', ['Chinesisch (Mandarin)'], true],
  ['Strassburg', ['Straßburg'], true],
  ['Dali', ['Salvador Dalí'], false],
  ['Dali', ['Salvador Dalí', 'Dalí'], true],
  ['Rom', ['Bonn'], false],
  ['19%', ['19 %', '19'], true],
  ['0 negativ', ['0 negativ'], true],
  ['0', ['0 negativ', '0 neg'], false],
  ['Saint Exupéry', ['Antoine de Saint-Exupéry', 'Saint-Exupéry'], true],
  ['1.000', ['1000'], true],
];
for (const [inp, cands, exp] of cases) {
  const r = checkAnswer(inp, cands);
  ok(r.ok === exp, `"${inp}" → ${exp ? 'richtig' : 'falsch'} (${normalize(inp)})`);
}
process.exit(fail ? 1 : 0);
