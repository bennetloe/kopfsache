// Prüft alle Fragen in content/*.json und baut daraus data/questions.json.
// Aufruf: node tools/build.mjs
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const files = readdirSync(join(root, 'content')).filter(f => f.endsWith('.json')).sort();
const categories = [], questions = [], errors = [], ids = new Set();
const err = (id, msg) => errors.push(`${id}: ${msg}`);

for (const f of files) {
  let data;
  try { data = JSON.parse(readFileSync(join(root, 'content', f), 'utf8')); }
  catch (e) { errors.push(`${f}: ungültiges JSON – ${e.message}`); continue; }
  const cat = data.category;
  categories.push({ ...cat, order: cat.order ?? 99 });
  for (const q of data.questions) {
    const id = q.id || '(ohne id)';
    if (ids.has(id)) err(id, 'doppelte id');
    ids.add(id);
    q.c = cat.id;
    q.t = q.t || 'qa';
    q.lvl = q.lvl || 1;
    if (!q.q) err(id, 'Fragetext fehlt');
    if (![1, 2, 3].includes(q.lvl)) err(id, 'lvl muss 1–3 sein');
    if (q.r && !['de', 'eu', 'welt'].includes(q.r)) err(id, 'r muss de/eu/welt sein');
    if (q.t === 'qa') {
      if (typeof q.a !== 'string' || !q.a) err(id, 'Antwort a fehlt');
      if (!Array.isArray(q.w) || q.w.length < 3) err(id, 'mindestens 3 falsche Antworten w nötig');
      else {
        if (q.w.includes(q.a)) err(id, 'richtige Antwort steht in w');
        if (new Set(q.w).size !== q.w.length) err(id, 'doppelte Einträge in w');
      }
    } else if (q.t === 'tf') {
      if (typeof q.a !== 'boolean') err(id, 'tf braucht a: true/false');
    } else if (q.t === 'num') {
      for (const k of ['a', 'min', 'max', 'step', 'tol']) if (typeof q[k] !== 'number') err(id, `num braucht ${k}`);
      if (q.a < q.min || q.a > q.max) err(id, 'a liegt außerhalb min/max');
    } else if (q.t === 'order') {
      if (!Array.isArray(q.items) || q.items.length < 3) err(id, 'order braucht mindestens 3 items');
      else if (new Set(q.items.map(i => i.v)).size !== q.items.length) err(id, 'order: Werte v nicht eindeutig');
    } else err(id, `unbekannter Typ ${q.t}`);
    if (!q.x) err(id, 'Erklärung x fehlt');
    questions.push(q);
  }
}

categories.sort((a, b) => a.order - b.order);
if (errors.length) {
  console.error(`✗ ${errors.length} Fehler:\n  ` + errors.join('\n  '));
  process.exit(1);
}
const version = new Date().toISOString().slice(0, 10);
writeFileSync(join(root, 'data', 'questions.json'), JSON.stringify({ version, categories, questions }));
const byCat = Object.fromEntries(categories.map(c => [c.name, questions.filter(q => q.c === c.id).length]));
const byType = questions.reduce((m, q) => (m[q.t] = (m[q.t] || 0) + 1, m), {});
console.log(`✓ ${questions.length} Fragen in ${categories.length} Kategorien`);
console.log(byCat);
console.log(byType);

// ---------- Englisch ----------
const enFiles = readdirSync(join(root, 'content-en')).filter(f => f.endsWith('.json')).sort();
const sets = [], items = [], enErr = [];
for (const f of enFiles) {
  const data = JSON.parse(readFileSync(join(root, 'content-en', f), 'utf8'));
  sets.push(data.set);
  for (const it of data.items) {
    const id = it.id || '(ohne id)';
    const e = m => enErr.push(`${id}: ${m}`);
    if (ids.has(id)) e('doppelte id');
    ids.add(id);
    it.set = data.set.id;
    if (it.t === 'fix') {
      if (!it.wrong || !it.right || !it.de || !it.n) e('fix braucht wrong, right, de, n');
      if (!Array.isArray(it.opts) || it.opts.length < 2) e('fix braucht mindestens 2 opts');
      if (it.opts?.includes(it.right)) e('right steht in opts');
    } else {
      if (!it.en || !it.de) e('en/de fehlt');
      if (it.sen) {
        if (!it.sa) e('sa fehlt');
        else if (!it.sen.includes(it.sa)) e(`„${it.sa}“ kommt in sen nicht vor`);
        else it.s = it.sen.replace(it.sa, '___');
        if (!it.sde) e('sde fehlt');
      }
    }
    items.push(it);
  }
}
if (enErr.length) { console.error(`✗ Englisch: ${enErr.length} Fehler:\n  ` + enErr.join('\n  ')); process.exit(1); }
writeFileSync(join(root, 'data', 'english.json'), JSON.stringify({ version, sets, items }));
console.log(`✓ Englisch: ${items.length} Einträge in ${sets.length} Gruppen`,
  Object.fromEntries(sets.map(s => [s.name, items.filter(i => i.set === s.id).length])));
