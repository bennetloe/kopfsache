// Bereich „Englisch“ – Schwerpunkt: aktiv schreiben und sprechen statt nur verstehen.
import { G, $app, esc, shuffle, endOfToday, toast, startView, endView, rateRow, sessionTop, speak, sayBtn, openSheet, closeSheet } from './ui.js';
import { schedule, retrievability } from './srs.js';
import { checkAnswer } from './match.js';
import { interleave } from './knowledge.js';

let DATA = null;
const SETS = new Map();
const BUILT = new Map();
let S = null;

const st = () => G.store;
const E = () => st().d.en;
const ACTIVE_STREAK = 2;   // ab hier gilt ein Wort als „aktiv beherrscht“
const SOLID_DAYS = 21;

export function init(data) {
  DATA = data;
  data.sets.forEach(s => SETS.set(s.id, s));
  data.items.forEach(i => BUILT.set(i.id, i));
  SETS.set('eigene', { id: 'eigene', name: 'Meine Wörter', icon: '⭐', hue: 45, order: 99 });
}

// ---------- Eigene Wörter ----------
const base = en => String(en).trim().replace(/^to\s+/i, '');
function findInSentence(sen, word) {
  const w = base(word).toLowerCase();
  if (!w) return null;
  const i = sen.toLowerCase().indexOf(w);
  if (i >= 0) return sen.substr(i, w.length);
  if (w.includes(' ')) {
    // Phrasal Verbs: hinterer Teil wörtlich, Verb davor in beliebiger Form (come across → came across)
    const words = w.split(' '), tail = words.slice(1).join(' ').replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const m = sen.match(new RegExp(`\\b[a-z']+\\s+${tail}\\b`, 'i'));
    return m ? m[0] : null;
  }
  const stem = w.slice(0, Math.max(3, w.length - 2));
  const m = sen.match(new RegExp(`\\b${stem.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}[a-z]*`, 'i'));
  return m ? m[0] : null;
}
function prepCustom(c) {
  if (!c) return null;
  const it = { ...c, set: 'eigene', alt: [base(c.en)] };
  if (c.sen) {
    const m = findInSentence(c.sen, c.en);
    if (m) { it.sa = m; it.s = c.sen.replace(m, '___'); }
  }
  return it;
}
const allItems = () => [...BUILT.values(), ...E().custom.map(prepCustom)];
const getItem = id => BUILT.get(id) || prepCustom(E().custom.find(c => c.id === id));
const card = id => E().cards[id];
const visible = it => it && !st().d.hidden[it.id];

// ---------- Satzvergleich ----------
const NUMS = Object.fromEntries(['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'].map((w, i) => [w, String(i)]));
export function normSent(s) {
  let t = String(s ?? '').toLowerCase().replace(/[’‘`´]/g, "'");
  t = t.replace(/\blet's\b/g, 'let us')
    .replace(/\bcan't\b/g, 'cannot').replace(/\bwon't\b/g, 'will not').replace(/\bshan't\b/g, 'shall not')
    .replace(/n't\b/g, ' not').replace(/'m\b/g, ' am').replace(/'re\b/g, ' are').replace(/'ve\b/g, ' have')
    .replace(/'ll\b/g, ' will').replace(/'d\b/g, ' would')
    .replace(/\b(it|that|what|there|here|he|she|who|where|how)'s\b/g, '$1 is')
    .replace(/\bcan not\b/g, 'cannot').replace(/\be-mail\b/g, 'email');
  t = t.replace(/[^a-z0-9' ]+/g, ' ').replace(/'/g, '').replace(/\s+/g, ' ').trim();
  return t.split(' ').map(w => NUMS[w] ?? w).join(' ');
}
const toks = s => normSent(s).split(' ').filter(Boolean);

function diffOps(a, b) {
  const n = a.length, m = b.length;
  const dp = Array.from({ length: n + 1 }, () => new Array(m + 1).fill(0));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--)
    dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
  const ops = []; let i = 0, j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) { ops.push(['=', a[i]]); i++; j++; }
    else if (dp[i + 1][j] >= dp[i][j + 1]) { ops.push(['-', a[i]]); i++; }
    else { ops.push(['+', b[j]]); j++; }
  }
  while (i < n) ops.push(['-', a[i++]]);
  while (j < m) ops.push(['+', b[j++]]);
  return { ops, common: dp[0][0] };
}

export function compareSentence(user, models) {
  const u = toks(user);
  let best = null;
  for (const mdl of models) {
    const mt = toks(mdl);
    if (u.join(' ') === mt.join(' ')) return { exact: true, model: mdl };
    const d = diffOps(u, mt);
    const score = d.common / Math.max(u.length, mt.length, 1);
    if (!best || score > best.score) best = { exact: false, model: mdl, ops: d.ops, score };
  }
  return best;
}
const diffHtml = ops => ops.map(([t, w]) => t === '=' ? esc(w) : t === '-' ? `<del>${esc(w)}</del>` : `<ins>${esc(w)}</ins>`).join(' ');

// ---------- Stufen ----------
// Neu/vergessen: Lückentext → dann aktiv ohne Kontext → dann abwechselnd Satz übersetzen, Sprechen, aktiv
function stageFor(it, c) {
  if (it.t === 'fix') return !c || c.streak === 0 ? 'fix-mc' : 'fix-type';
  const s = c ? c.streak : 0;
  if (s === 0) return it.s ? 'cloze' : 'active';
  if (s === 1) return 'active';
  const rot = it.sde ? ['sentence', 'speak', 'active'] : it.s ? ['cloze', 'active'] : ['active'];
  return rot[(c.reps || 0) % rot.length];
}
const STAGE_LABEL = { cloze: 'Lückentext', active: 'Aktiv abrufen', sentence: 'Satz übersetzen', speak: 'Sprechen', 'fix-mc': 'Fehler erkennen', 'fix-type': 'Satz korrigieren' };

// ---------- Auswahl ----------
function dueList(setId) {
  const now = Date.now(), eod = endOfToday();
  return allItems().filter(it => visible(it) && (!setId || it.set === setId) && card(it.id) && card(it.id).due <= eod)
    .sort((a, b) => retrievability(card(a.id), now) - retrievability(card(b.id), now));
}
const newLeft = () => Math.max(0, st().d.settings.en.newPerDay - st().moduleToday('en').new);
function pickNew(n, setId) {
  const pools = new Map();
  for (const it of allItems()) {
    if (!visible(it) || card(it.id) || (setId && it.set !== setId)) continue;
    if (!pools.has(it.set)) pools.set(it.set, []);
    pools.get(it.set).push(it);
  }
  for (const arr of pools.values()) { shuffle(arr); arr.sort((a, b) => (a.lvl || 1) - (b.lvl || 1)); }
  const out = [];
  const own = pools.get('eigene') || [];   // eigene Wörter haben Vorrang
  while (out.length < n && own.length) out.push(own.shift());
  pools.delete('eigene');
  while (out.length < n && pools.size) {
    const keys = [...pools.keys()], k = keys[Math.floor(Math.random() * keys.length)];
    const arr = pools.get(k); out.push(arr.shift()); if (!arr.length) pools.delete(k);
  }
  return out;
}

function startSession(mode, setId) {
  let items = [], force = null;
  if (mode === 'daily') items = interleave(shuffle([...dueList().slice(0, 80), ...pickNew(newLeft())]), it => it.set);
  else if (mode === 'set') {
    const due = dueList(setId).slice(0, 10);
    items = shuffle([...due, ...pickNew(Math.max(4, 12 - due.length), setId)]).slice(0, 14);
  } else if (mode === 'speak') {
    force = 'speak';
    const learned = shuffle(allItems().filter(it => visible(it) && it.sde && card(it.id)));
    const due = learned.filter(it => card(it.id).due <= endOfToday());
    items = [...due, ...learned.filter(it => !due.includes(it))].slice(0, 8);
    if (items.length < 8) items.push(...shuffle(allItems().filter(it => visible(it) && it.sde && !card(it.id))).slice(0, 8 - items.length));
  }
  if (!items.length) { toast('Gerade gibt es hier nichts zu tun.'); return; }
  S = { mode, force, queue: items.map(it => ({ id: it.id, repeat: 0 })), i: 0, correct: 0, total: 0, newCount: 0 };
  startView(render);
  next(true);
}

function next(first = false) {
  if (!first) S.i++;
  if (S.i >= S.queue.length) return summary();
  const item = S.queue[S.i];
  const it = getItem(item.id);
  if (!it) return next();
  const c = card(it.id);
  let stage = S.force && it.t !== 'fix' ? S.force : stageFor(it, c);
  if (item.repeat && it.t !== 'fix') stage = it.s ? 'cloze' : 'active';
  S.cur = { it, item, stage, isNew: !c, answered: false, correct: null, hint: 0, self: false };
  if (stage === 'fix-mc') S.cur.opts = shuffle([it.right, it.wrong, ...(it.opts || [])].slice(0, 4));
  render();
  window.scrollTo(0, 0);
  document.getElementById('en-answer')?.focus();
}

function mcOptions(it) {
  let pool = (it.w && it.w.length >= 3) ? [...it.w] : allItems().filter(o => o.set === it.set && o.id !== it.id && o.t !== 'fix').map(o => o.en);
  if (pool.length < 3) pool = allItems().filter(o => o.id !== it.id && o.t !== 'fix').map(o => o.en);
  return shuffle([it.en, ...shuffle([...new Set(pool)].filter(x => x !== it.en)).slice(0, 3)]);
}

function answer(correct, extra = {}) {
  if (S.cur.answered) return;
  Object.assign(S.cur, { answered: true, correct }, extra);
  render();
  const it = S.cur.it;
  if (S.cur.stage === 'speak' || st().d.settings.en.autoplay) speak(it.t === 'fix' ? it.right : (S.cur.stage === 'speak' || S.cur.stage === 'sentence') ? it.sen : it.en.replace(/^to /, ''));
  document.querySelector('.result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function grade(g) {
  const { it, item, isNew } = S.cur;
  if (!item.repeat) {
    E().cards[it.id] = schedule(card(it.id), g);
    st().logModule('en', g > 1, isNew);
    S.total++; if (g > 1) S.correct++; if (isNew) S.newCount++;
  }
  if (g === 1 && item.repeat < 2) S.queue.splice(Math.min(S.i + 4, S.queue.length), 0, { id: it.id, repeat: item.repeat + 1 });
  next();
}

// ---------- Darstellung ----------
function letterHint(word, reveal) {
  return word.split(' ').map(w => [...w].map((ch, i) => (i === 0 || (reveal && i % 2 === 0) || !/[a-z]/i.test(ch)) ? esc(ch) : '_').join('')).join('  ');
}

function render() {
  if (!S?.cur) return;
  const { it, stage, answered, item } = S.cur;
  const set = SETS.get(it.set) || { name: it.set, icon: '•', hue: 200 };
  let prompt = '', body = '';
  const inputField = (ph, multi = false) => multi
    ? `<textarea id="en-answer" rows="3" autocomplete="off" autocorrect="off" autocapitalize="sentences" spellcheck="false" placeholder="${ph}"></textarea>`
    : `<input id="en-answer" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="${ph}">`;
  const form = (inner, hintLabel) => `<form class="input-form" data-form="en-check">${inner}
      <button class="btn primary" type="submit">Prüfen</button>
      <div class="row tight">${hintLabel && !S.cur.hint ? `<button class="btn ghost" type="button" data-action="en-hint">💡 ${hintLabel}</button>` : ''}
      <button class="btn ghost" type="button" data-action="en-dontknow">Weiß ich nicht</button></div></form>`;

  if (stage === 'cloze') {
    const gap = `<span class="gap">${answered ? esc(it.sa) : letterHint(it.sa, S.cur.hint > 0)}</span>`;
    prompt = `<p class="en-sentence">${esc(it.s).replace('___', gap)}</p><p class="de-hint">🇩🇪 ${esc(it.de)}</p>`;
    if (!answered) body = form(inputField('fehlendes Wort …'), 'Mehr Buchstaben');
  } else if (stage === 'active') {
    prompt = `<p class="de-big">${esc(it.de)}</p><p class="sub">Wie heißt das auf Englisch?</p>`;
    if (!answered) {
      if (S.cur.mc) body = `<div class="options">${S.cur.mc.map((o, i) => `<button class="opt" data-action="en-mc" data-i="${i}">${esc(o)}</button>`).join('')}</div>`;
      else body = form(inputField('auf Englisch …'), 'Auswahl zeigen');
    }
  } else if (stage === 'sentence') {
    prompt = `<p class="de-big">${esc(it.sde)}</p><p class="sub">Schreib den Satz auf Englisch.${S.cur.hint ? ` Schlüsselwort: <b>${esc(it.en)}</b>` : ''}</p>`;
    if (!answered) body = form(inputField('auf Englisch …', true), 'Schlüsselwort');
  } else if (stage === 'speak') {
    prompt = `<p class="de-big">${esc(it.sde)}</p><p class="sub">Sag den Satz <b>laut</b> auf Englisch – ohne vorher aufzuschreiben.</p>`;
    if (!answered) body = `<div class="speak-box">
        <p class="hint left">Optional: Tipp ins Feld und nutze das 🎤 auf der Tastatur, dann vergleicht die App deine gesprochene Version.</p>
        <textarea id="en-answer" rows="2" autocomplete="off" autocapitalize="sentences" placeholder="(optional diktieren)"></textarea>
        <button class="btn primary" data-action="en-reveal">Gesagt – Lösung zeigen</button></div>`;
  } else if (stage === 'fix-mc') {
    prompt = `<p class="sub">Gemeint ist: „${esc(it.de)}“</p><p class="de-big small">Welcher Satz ist richtig?</p>`;
    body = `<div class="options">${S.cur.opts.map((o, i) => {
      let cls = '';
      if (answered) cls = o === it.right ? 'right' : (o === S.cur.chosen ? 'wrong' : 'dim');
      return `<button class="opt" ${answered ? 'disabled' : ''} data-action="en-fixmc" data-i="${i}"><span class="${cls ? '' : ''}">${esc(o)}</span></button>`.replace('class="opt"', `class="opt ${cls}"`);
    }).join('')}</div>`;
  } else if (stage === 'fix-type') {
    prompt = `<p class="wrong-sentence">${esc(it.wrong)}</p><p class="sub">Dieser Satz enthält einen typischen Fehler. Schreib ihn richtig.${S.cur.hint ? `<br>💡 ${esc(it.n)}` : ''}</p><p class="de-hint">🇩🇪 ${esc(it.de)}</p>`;
    if (!answered) body = form(inputField('korrigierter Satz …', true), 'Regel zeigen');
  }

  $app.innerHTML = `
    <div class="screen session">
      ${sessionTop(S.i, S.queue.length)}
      <div class="q-meta"><span class="chip" style="--h:${set.hue}">${set.icon} ${esc(set.name)}</span><span class="stage">${STAGE_LABEL[stage]}</span>${item.repeat ? '<span class="stage again">Nochmal</span>' : ''}${S.cur.isNew ? '<span class="stage new">Neu</span>' : ''}</div>
      ${prompt}
      ${body}
      ${answered ? result() : ''}
    </div>`;
}

function result() {
  const { it, stage, correct, item, self } = S.cur;
  let verdict, cls;
  if (self) { verdict = stage === 'speak' ? 'Wie lief’s? Vergleiche ehrlich:' : 'Vergleiche selbst:'; cls = 'neutral'; }
  else { verdict = correct ? (S.cur.typo ? '✓ Richtig (kleiner Tippfehler)' : '✓ Richtig') : '✗ Nicht ganz'; cls = correct ? 'ok' : 'bad'; }

  let main = '';
  if (it.t === 'fix') {
    main = `<div class="solution en">${esc(it.right)} ${sayBtn(it.right)}</div>`;
  } else {
    main = `<div class="en-word"><b>${esc(it.en)}</b> ${sayBtn(it.en.replace(/^to /, ''))}<span>${esc(it.de)}</span></div>`;
  }
  let compare = '';
  if (S.cur.typed && S.cur.diff && !S.cur.diff.exact) {
    compare = `<div class="compare"><span class="lbl">Vergleich mit der Musterlösung</span><p>${diffHtml(S.cur.diff.ops)}</p>
      <span class="lbl">Musterlösung</span><p class="model">${esc(S.cur.diff.model)} ${sayBtn(S.cur.diff.model)}</p></div>`;
  } else if (stage === 'speak' || stage === 'sentence') {
    compare = `<div class="compare"><span class="lbl">So kann man’s sagen</span><p class="model">${esc(it.sen)} ${sayBtn(it.sen)}</p>
      ${it.salt?.length ? `<span class="lbl">Auch richtig</span>${it.salt.slice(0, 2).map(s => `<p class="alt">${esc(s)}</p>`).join('')}` : ''}</div>`;
  }
  const example = it.t !== 'fix' && it.sen && stage !== 'speak' && stage !== 'sentence'
    ? `<div class="example"><p>${esc(it.sen)} ${sayBtn(it.sen)}</p>${it.sde ? `<p class="muted">${esc(it.sde)}</p>` : ''}</div>` : '';

  let actions;
  if (self) {
    const L = stage === 'speak' ? ['Nicht geschafft', 'Mit Fehlern', 'Flüssig & richtig'] : ['Falsch', 'Fast richtig', 'Richtig'];
    actions = item.repeat ? `<button class="btn primary" data-action="en-next">Weiter</button>`
      : `<div class="grades"><button class="btn grade g1" data-action="en-grade" data-g="1">${L[0]}</button><button class="btn grade g2" data-action="en-grade" data-g="2">${L[1]}</button><button class="btn grade g3" data-action="en-grade" data-g="3">${L[2]}</button></div>`;
  } else if (item.repeat) actions = `<button class="btn primary" data-action="en-next">Weiter</button>`;
  else if (correct && S.cur.hint) actions = `<button class="btn primary" data-action="en-grade" data-g="2">Weiter (mit Tipp)</button>`;
  else if (correct) {
    actions = `<p class="ask">Wie leicht kam die Antwort?</p><div class="grades">
      <button class="btn grade g2" data-action="en-grade" data-g="2">Mühsam</button>
      <button class="btn grade g3" data-action="en-grade" data-g="3">Gewusst</button>
      ${stage === 'fix-mc' ? '' : '<button class="btn grade g4" data-action="en-grade" data-g="4">Leicht</button>'}</div>`;
  } else {
    actions = `<button class="btn primary" data-action="en-grade" data-g="1">Weiter</button>
      ${S.cur.typed && (stage === 'cloze' || stage === 'active') ? '<button class="link" data-action="en-override">Ich lag doch richtig</button>' : ''}`;
  }
  return `<div class="result ${cls}">
      <div class="verdict">${verdict}</div>
      ${main}${compare}${example}
      ${it.n ? `<p class="mnemo"><span>💡</span>${esc(it.n)}</p>` : ''}
    </div>
    ${rateRow(it.id)}
    <div class="actions">${actions}</div>`;
}

function summary() {
  const s = S; S = null;
  const pct = s.total ? Math.round(s.correct / s.total * 100) : 0;
  startView(() => {
    $app.innerHTML = `<div class="screen summary">
      <div class="big">${pct >= 80 ? '🎉' : pct >= 50 ? '💪' : '🌱'}</div>
      <h1>Well done!</h1>
      <p class="lead">${s.correct} von ${s.total} beim ersten Versuch geschafft</p>
      <div class="bar big"><div style="width:${pct}%"></div></div>
      <div class="kpis"><div><b>${s.newCount}</b><span>neue Wörter</span></div><div><b>${activeCount()}</b><span>aktiv beherrscht</span></div><div><b>${st().streak()}</b><span>Tage Serie</span></div></div>
      <p class="hint">Je öfter du ein Wort selbst hervorholst, desto schneller kommt es beim Sprechen von allein.</p>
      <button class="btn primary big" data-action="quit">Zur Übersicht</button>
      <button class="btn ghost" data-action="en-start" data-mode="speak">Noch 8 Sätze sprechen</button>
    </div>`;
  });
}

// ---------- Übersicht ----------
const activeCount = () => allItems().filter(it => { const c = card(it.id); return c && (c.streak >= ACTIVE_STREAK || c.s >= 7); }).length;
function setStats(id) {
  const its = allItems().filter(it => it.set === id && visible(it));
  let seen = 0, act = 0;
  for (const it of its) { const c = card(it.id); if (c) { seen++; if (c.streak >= ACTIVE_STREAK || c.s >= 7) act++; } }
  return { total: its.length, seen, act };
}
export function dueCount() { return dueList().length; }
export function newCount() { return Math.min(newLeft(), allItems().filter(it => visible(it) && !card(it.id)).length); }

export function renderHome() {
  const due = dueCount(), nw = newCount();
  const sets = [...SETS.values()].filter(s => setStats(s.id).total > 0).sort((a, b) => a.order - b.order);
  $app.innerHTML = `
    <div class="screen">
      <header class="top"><p class="date plain">Aktiv statt passiv</p><h1>Englisch</h1></header>
      ${E().introSeen ? '' : `<section class="card intro">
        <h3>So funktioniert dieser Bereich</h3>
        <p>Du verstehst Englisch meist über den Kontext. Deshalb übst du hier fast nur <b>aktiv</b>: Du holst das Wort oder den Satz selbst aus dem Gedächtnis – vom Deutschen ins Englische.</p>
        <ol>
          <li><b>Lückentext</b> mit deutscher Bedeutung – das Wort selbst schreiben</li>
          <li><b>Aktiv abrufen</b> ohne Kontext: Deutsch → Englisch</li>
          <li><b>Ganze Sätze</b> übersetzen und <b>laut sprechen</b></li>
        </ol>
        <p>Tipps machen es leichter, zählen aber nur halb. Ehrlich bewerten lohnt sich.</p>
        <button class="btn primary" data-action="en-intro-ok">Verstanden</button></section>`}
      <section class="card hero">
        <div class="kpis"><div><b>${due}</b><span>fällig</span></div><div><b>${nw}</b><span>neu</span></div><div><b>${activeCount()}</b><span>aktiv beherrscht</span></div></div>
        ${due + nw > 0 ? `<button class="btn primary big" data-action="en-start" data-mode="daily">Englisch-Training starten</button><p class="hint">etwa ${Math.max(1, Math.round((due + nw) * 25 / 60))} Minuten</p>`
          : `<div class="done">✓ Für heute erledigt</div><p class="hint">Sprechen üben geht immer.</p>`}
      </section>
      <section>
        <h3 class="section">Üben</h3>
        <div class="list">
          <button class="list-item" data-action="en-start" data-mode="speak"><span class="li-icon">🗣️</span><span class="li-text"><b>Sprechen üben</b><small>8 Sätze laut auf Englisch sagen</small></span><span class="chev">›</span></button>
          <button class="list-item" data-action="en-start" data-mode="set" data-set="fehler"><span class="li-icon">🛠️</span><span class="li-text"><b>Typische Fehler</b><small>Fehler, die Deutschsprachige oft machen</small></span><span class="chev">›</span></button>
          <button class="list-item" data-action="en-mywords"><span class="li-icon">⭐</span><span class="li-text"><b>Meine Wörter</b><small>${E().custom.length ? `${E().custom.length} eigene Wörter` : 'Wörter sammeln, die du nur aus dem Kontext kennst'}</small></span><span class="chev">›</span></button>
          <button class="list-item" data-action="en-add"><span class="li-icon">➕</span><span class="li-text"><b>Wort hinzufügen</b><small>Gerade über ein Wort gestolpert?</small></span><span class="chev">›</span></button>
        </div>
      </section>
      <section>
        <h3 class="section">Wortgruppen</h3>
        <div class="cat-grid">${sets.map(s => {
          const x = setStats(s.id);
          return `<button class="cat" style="--h:${s.hue}" data-action="en-start" data-mode="set" data-set="${s.id}">
            <span class="cat-icon">${s.icon}</span><span class="cat-name">${esc(s.name)}</span>
            <span class="mini-bar"><i style="width:${x.total ? x.seen / x.total * 100 : 0}%"></i><b style="width:${x.total ? x.act / x.total * 100 : 0}%"></b></span>
            <small>${x.act}/${x.total} aktiv</small></button>`;
        }).join('')}</div>
      </section>
    </div>`;
}

function renderMyWords() {
  const list = E().custom;
  $app.innerHTML = `<div class="screen session">
      <div class="session-top"><button class="icon-btn" data-action="quit" aria-label="Zurück">‹</button><h2 class="view-title">Meine Wörter</h2></div>
      <p class="hint left">Sammle hier Wörter, die du beim Lesen oder Hören zwar verstehst, aber nicht selbst benutzen könntest. Sie kommen im Training bevorzugt dran.</p>
      <button class="btn primary" data-action="en-add">➕ Wort hinzufügen</button>
      ${list.length ? `<div class="list" style="margin-top:16px">${list.map(c => {
        const k = card(c.id);
        return `<div class="list-item"><span class="li-text"><b>${esc(c.en)}</b><small>${esc(c.de)}${c.sen ? ' · mit Beispielsatz' : ''}${k ? ` · ${k.streak >= ACTIVE_STREAK ? 'aktiv' : 'im Training'}` : ' · neu'}</small></span>
          <button class="icon-btn" data-action="en-del" data-id="${c.id}" aria-label="Löschen">🗑</button></div>`;
      }).join('')}</div>` : '<p class="hint">Noch keine eigenen Wörter.</p>'}
    </div>`;
}

function openAdd() {
  openSheet(`
    <h3>Wort hinzufügen</h3>
    <p class="sub">Mit Beispielsatz übst du es auch als Lückentext – mit Übersetzung zusätzlich beim Sprechen.</p>
    <label class="field">Englisch*<input id="add-en" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" placeholder="z. B. to come across"></label>
    <label class="field">Deutsch*<input id="add-de" autocomplete="off" placeholder="z. B. zufällig stoßen auf"></label>
    <label class="field">Beispielsatz (Englisch)<input id="add-sen" autocomplete="off" autocapitalize="sentences" placeholder="I came across an old photo."></label>
    <label class="field">Satz auf Deutsch<input id="add-sde" autocomplete="off" placeholder="Ich bin auf ein altes Foto gestoßen."></label>
    <div class="row"><button class="btn ghost" data-sheet="close">Abbrechen</button><button class="btn primary" data-sheet="save">Speichern</button></div>`,
    e => {
      if (!e.target.closest('[data-sheet="save"]')) return;
      const v = id => document.getElementById(id).value.trim();
      const en = v('add-en'), de = v('add-de'), sen = v('add-sen'), sde = v('add-sde');
      if (!en || !de) { toast('Bitte Englisch und Deutsch ausfüllen.'); return; }
      const c = { id: 'en-u-' + Date.now(), en, de };
      if (sen) c.sen = sen;
      if (sen && sde) c.sde = sde;
      E().custom.unshift(c);
      st().save();
      closeSheet();
      toast(sen && !prepCustom(c).s ? 'Gespeichert – das Wort kam im Satz nicht vor, daher ohne Lückentext.' : 'Gespeichert! Kommt im nächsten Training dran.');
      G.session ? G.session.render() : G.render();
    });
}

export function statsSection() {
  const sets = [...SETS.values()].filter(s => setStats(s.id).total > 0).sort((a, b) => a.order - b.order);
  const seen = allItems().filter(it => card(it.id)).length;
  const solid = allItems().filter(it => card(it.id)?.s >= SOLID_DAYS).length;
  return `<section class="card">
      <h3 class="section in">🇬🇧 Englisch</h3>
      <div class="kpis"><div><b>${seen}</b><span>angefangen</span></div><div><b>${activeCount()}</b><span>aktiv</span></div><div><b>${solid}</b><span>gefestigt</span></div></div>
      <div class="cat-rows">${sets.map(s => {
        const x = setStats(s.id);
        return `<div class="cat-row" style="--h:${s.hue}"><span>${s.icon} ${esc(s.name)}</span>
          <span class="mini-bar wide"><i style="width:${x.total ? x.seen / x.total * 100 : 0}%"></i><b style="width:${x.total ? x.act / x.total * 100 : 0}%"></b></span>
          <small>${x.act}/${x.seen}/${x.total}</small></div>`;
      }).join('')}</div>
      <p class="hint">Dunkel: aktiv beherrscht · Hell: angefangen · Zahlen: aktiv / angefangen / gesamt</p>
    </section>`;
}
export function forecastCards() { return allItems().filter(it => visible(it) && card(it.id)).map(it => card(it.id)); }
export function feedbackEntry(id) {
  const it = getItem(id); if (!it) return null;
  const c = card(id);
  return { bereich: 'Englisch', id, gruppe: it.set, eintrag: it.t === 'fix' ? `${it.wrong} → ${it.right}` : `${it.en} = ${it.de}`,
    satz: it.sen || null, lernstand: c ? { wiederholungen: c.reps, falsch: c.lapses, stufe: c.streak } : null };
}
export function oftFalsch() {
  return Object.entries(E().cards).filter(([id, c]) => c.lapses >= 2 && getItem(id))
    .map(([id, c]) => { const it = getItem(id); return { id, eintrag: it.en || it.right, falsch: c.lapses, wiederholungen: c.reps }; });
}
export const itemText = id => { const it = getItem(id); return it ? (it.t === 'fix' ? it.wrong : `${it.en} – ${it.de}`) : null; };

// ---------- Aktionen ----------
function check() {
  const el = document.getElementById('en-answer');
  const typed = el ? el.value.trim() : '';
  const { it, stage } = S.cur;
  if (!typed) return;
  if (stage === 'cloze') {
    const r = checkAnswer(typed, [it.sa, ...(it.saa || [])]);
    answer(r.ok, { typed, typo: r.ok && !r.exact });
  } else if (stage === 'active') {
    const r = checkAnswer(typed, [it.en, base(it.en), ...(it.alt || [])]);
    answer(r.ok, { typed, typo: r.ok && !r.exact });
  } else if (stage === 'sentence' || stage === 'fix-type') {
    const models = it.t === 'fix' ? [it.right, ...(it.alt || [])] : [it.sen, ...(it.salt || [])];
    const d = compareSentence(typed, models);
    if (d.exact) answer(true, { typed });
    else answer(false, { typed, diff: d, self: true });
  }
}

export const actions = {
  'en-start': el => startSession(el.dataset.mode, el.dataset.set),
  'en-next': () => next(),
  'en-grade': el => grade(+el.dataset.g),
  'en-hint': () => {
    S.cur.hint = 1;
    if (S.cur.stage === 'active') S.cur.mc = mcOptions(S.cur.it);
    const keep = document.getElementById('en-answer')?.value || '';
    render();
    const el = document.getElementById('en-answer'); if (el) { el.value = keep; el.focus(); }
  },
  'en-dontknow': () => answer(false, { typed: '' }),
  'en-mc': el => { const o = S.cur.mc[+el.dataset.i]; answer(o === S.cur.it.en, { chosen: o }); },
  'en-fixmc': el => { const o = S.cur.opts[+el.dataset.i]; answer(o === S.cur.it.right, { chosen: o }); },
  'en-reveal': () => {
    const typed = document.getElementById('en-answer')?.value.trim() || '';
    const it = S.cur.it;
    if (typed) {
      const d = compareSentence(typed, [it.sen, ...(it.salt || [])]);
      if (d.exact) return answer(true, { typed });
      return answer(false, { typed, diff: d, self: true });
    }
    answer(false, { self: true });
  },
  'en-override': () => { S.cur.correct = true; S.cur.typo = false; render(); },
  'en-intro-ok': () => { E().introSeen = true; st().save(); G.render(); },
  'en-mywords': () => startView(renderMyWords),
  'en-add': () => openAdd(),
  'en-del': el => {
    const id = el.dataset.id;
    const c = E().custom.find(x => x.id === id);
    if (!c || !confirm(`„${c.en}“ löschen?`)) return;
    E().custom = E().custom.filter(x => x.id !== id);
    delete E().cards[id];
    st().save();
    renderMyWords();
  }
};
export const forms = { 'en-check': check };
export function quit() { S = null; }
export function rerender() { if (S?.cur) render(); }
