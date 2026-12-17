// Bereich „Allgemeinwissen“
import { G, $app, esc, fmt, shuffle, endOfToday, DAY, toast, startView, endView, rateRow, sessionTop } from './ui.js';
import { schedule, retrievability } from './srs.js';
import { checkAnswer } from './match.js';

export let DATA = null;
export const Q = new Map();
const CAT = new Map();
let S = null;

const WEIGHT_FACTOR = [0, 0.35, 1, 2];
export const SOLID_DAYS = 21;

const st = () => G.store;
const catOf = q => CAT.get(q.c) || { id: q.c, name: q.c, icon: '•', hue: 200 };
export const weightOf = c => st().d.settings.weights[c] ?? 2;
const isActive = (q, ignoreWeight = false) => !st().d.hidden[q.id] && (ignoreWeight || weightOf(q.c) > 0);
const chip = q => { const c = catOf(q); return `<span class="chip" style="--h:${c.hue}">${c.icon} ${esc(c.name)}</span>`; };

export function init(data) {
  DATA = data;
  DATA.categories.forEach(c => CAT.set(c.id, c));
  DATA.questions.forEach(q => Q.set(q.id, q));
  st().ensureWeights(DATA.categories);
}

// ---------- Auswahl ----------
function dueList(catId) {
  const now = Date.now(), eod = endOfToday();
  return [...Q.values()]
    .filter(q => { const c = st().card(q.id); return c && c.due <= eod && isActive(q, !!catId) && (!catId || q.c === catId); })
    .sort((a, b) => retrievability(st().card(a.id), now) - retrievability(st().card(b.id), now));
}

function pickNew(n, catId) {
  const pools = new Map();
  for (const q of Q.values()) {
    if (st().card(q.id) || !isActive(q, !!catId)) continue;
    if (catId && q.c !== catId) continue;
    if (!pools.has(q.c)) pools.set(q.c, []);
    pools.get(q.c).push(q);
  }
  for (const arr of pools.values()) { shuffle(arr); arr.sort((a, b) => (a.lvl || 1) - (b.lvl || 1)); }
  const out = [];
  while (out.length < n && pools.size) {
    const cats = [...pools.keys()];
    const ws = cats.map(c => catId ? 1 : WEIGHT_FACTOR[weightOf(c)] || 0.0001);
    let r = Math.random() * ws.reduce((a, b) => a + b, 0), i = 0;
    while (r > ws[i] && i < cats.length - 1) { r -= ws[i]; i++; }
    const arr = pools.get(cats[i]);
    out.push(arr.shift());
    if (!arr.length) pools.delete(cats[i]);
  }
  return out;
}

export function interleave(list, key = q => q.c) {
  const rest = [...list], out = [];
  while (rest.length) {
    const last = out[out.length - 1];
    let i = rest.findIndex(q => !last || key(q) !== key(last));
    if (i < 0) i = 0;
    out.push(rest.splice(i, 1)[0]);
  }
  return out;
}

const newLeft = () => Math.max(0, st().d.settings.newPerDay - st().newToday());

function weakList() {
  return [...Q.values()]
    .filter(q => { const c = st().card(q.id); return c && isActive(q) && (c.lapses > 0 || c.d >= 7); })
    .sort((a, b) => { const A = st().card(a.id), B = st().card(b.id); return (B.lapses - A.lapses) || (B.d - A.d); });
}

// ---------- Lernrunde ----------
function startSession(mode, catId) {
  let items = [];
  if (mode === 'daily') items = interleave(shuffle([...dueList().slice(0, 100), ...pickNew(newLeft())]));
  else if (mode === 'cat') {
    const due = dueList(catId).slice(0, 10);
    items = shuffle([...due, ...pickNew(Math.max(4, 12 - due.length), catId)]).slice(0, 15);
  } else if (mode === 'weak') items = interleave(shuffle(weakList().slice(0, 12)));
  else if (mode === 'quick') {
    const due = dueList().slice(0, 5);
    const seen = shuffle([...Q.values()].filter(q => st().card(q.id) && isActive(q) && !due.includes(q)));
    items = [...due, ...seen].slice(0, 5);
    if (items.length < 5) items.push(...pickNew(5 - items.length));
    items = interleave(items);
  }
  if (!items.length) { toast(mode === 'weak' ? 'Noch keine Schwächen – stark!' : 'Gerade gibt es hier nichts zu tun.'); return; }
  S = { mode, queue: items.map(q => ({ id: q.id, repeat: 0 })), i: 0, correct: 0, wrong: 0, newCount: 0, total: 0 };
  startView(renderQuestion);
  nextQuestion(true);
}

function stageFor(q, card) {
  if (q.t !== 'qa') return q.t;
  if (q.inp === false) return 'mc';
  return card && (card.streak || 0) >= 2 ? 'input' : 'mc';
}

function nextQuestion(first = false) {
  if (!first) S.i++;
  if (S.i >= S.queue.length) return renderSummary();
  const item = S.queue[S.i];
  const q = Q.get(item.id);
  const card = st().card(q.id);
  const stage = stageFor(q, card);
  S.cur = { q, item, stage, isNew: !card, answered: false, correct: null };
  if (stage === 'mc') S.cur.opts = shuffle([q.a, ...shuffle([...q.w]).slice(0, 3)]);
  if (stage === 'order') { S.cur.items = shuffle(q.items.map((it, idx) => ({ ...it, idx }))); S.cur.picked = []; }
  if (stage === 'num') S.cur.val = Math.round((q.min + (q.max - q.min) / 2) / q.step) * q.step;
  renderQuestion();
  window.scrollTo(0, 0);
  if (stage === 'input') document.getElementById('answer')?.focus();
}

function answer(correct, extra = {}) {
  if (S.cur.answered) return;
  Object.assign(S.cur, { answered: true, correct }, extra);
  renderQuestion();
  document.querySelector('.result')?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function applyGrade(grade) {
  const { q, item, isNew } = S.cur;
  if (!item.repeat) {
    st().setCard(q.id, schedule(st().card(q.id), grade));
    st().logAnswer(grade > 1, isNew);
    S.total++;
    if (grade > 1) S.correct++; else S.wrong++;
    if (isNew) S.newCount++;
  }
  if (grade === 1 && item.repeat < 2) S.queue.splice(Math.min(S.i + 4, S.queue.length), 0, { id: q.id, repeat: item.repeat + 1 });
  nextQuestion();
}

function renderQuestion() {
  if (!S?.cur) return;
  const { q, stage, answered, correct, item } = S.cur;
  const stageLabel = { mc: 'Auswahl', input: 'Selbst eintippen', tf: 'Stimmt das?', num: 'Schätzfrage', order: 'Reihenfolge' }[stage];
  let body = '';
  if (stage === 'mc') {
    body = `<div class="options">${S.cur.opts.map((o, i) => {
      let cls = '';
      if (answered) cls = o === q.a ? 'right' : (o === S.cur.chosen ? 'wrong' : 'dim');
      return `<button class="opt ${cls}" data-action="k-mc" data-i="${i}" ${answered ? 'disabled' : ''}>${esc(o)}</button>`;
    }).join('')}</div>`;
  } else if (stage === 'input') {
    body = answered
      ? `<div class="typed ${correct ? 'right' : 'wrong'}">${S.cur.typed ? esc(S.cur.typed) : '<i>keine Antwort</i>'}</div>`
      : `<form class="input-form" data-form="k-input">
          <input id="answer" type="text" autocomplete="off" autocorrect="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" placeholder="Deine Antwort …">
          <button class="btn primary" type="submit">Prüfen</button>
          <button class="btn ghost" type="button" data-action="k-dontknow">Weiß ich nicht</button>
        </form>`;
  } else if (stage === 'tf') {
    const btn = (v, label) => {
      let cls = '';
      if (answered) cls = v === q.a ? 'right' : (v === S.cur.chosen ? 'wrong' : 'dim');
      return `<button class="opt tf ${cls}" data-action="k-tf" data-v="${v}" ${answered ? 'disabled' : ''}>${label}</button>`;
    };
    body = `<div class="options two">${btn(true, 'Stimmt')}${btn(false, 'Stimmt nicht')}</div>`;
  } else if (stage === 'num') {
    body = answered
      ? `<div class="num-result"><div><span>Deine Schätzung</span><b>${fmt(S.cur.val)} ${esc(q.unit || '')}</b></div><div><span>Richtig</span><b>${fmt(q.a)} ${esc(q.unit || '')}</b></div></div>`
      : `<div class="num">
          <div class="num-display"><input id="numval" type="number" inputmode="decimal" value="${S.cur.val}" step="${q.step}"><span>${esc(q.unit || '')}</span></div>
          <input id="numrange" type="range" min="${q.min}" max="${q.max}" step="${q.step}" value="${S.cur.val}">
          <div class="num-scale"><span>${fmt(q.min)}</span><span>${fmt(q.max)}</span></div>
          <button class="btn primary" data-action="k-num">Schätzung abgeben</button>
        </div>`;
  } else if (stage === 'order') {
    if (!answered) {
      body = `<p class="sub">${esc(q.hint || 'Tippe die Einträge in der richtigen Reihenfolge an.')}</p>
        <div class="order">${S.cur.items.map(it => {
          const pos = S.cur.picked.indexOf(it.idx);
          return `<button class="opt order-item ${pos >= 0 ? 'picked' : ''}" data-action="k-order" data-idx="${it.idx}"><span class="badge">${pos >= 0 ? pos + 1 : ''}</span>${esc(it.l)}</button>`;
        }).join('')}</div>
        <div class="row"><button class="btn ghost" data-action="k-order-reset">Zurücksetzen</button>
        <button class="btn primary" data-action="k-order-check" ${S.cur.picked.length < q.items.length ? 'disabled' : ''}>Prüfen</button></div>`;
    } else {
      const sorted = q.items.map((it, idx) => ({ ...it, idx })).sort((a, b) => a.v - b.v);
      body = `<ol class="order-solution">${sorted.map((it, k) => {
        const ok = S.cur.picked[k] === it.idx;
        return `<li class="${ok ? 'right' : 'wrong'}"><span>${esc(it.l)}</span><b>${esc(it.d ?? fmt(it.v))}</b></li>`;
      }).join('')}</ol>`;
    }
  }
  $app.innerHTML = `
    <div class="screen session">
      ${sessionTop(S.i, S.queue.length)}
      <div class="q-meta">${chip(q)}<span class="stage">${stageLabel}</span>${item.repeat ? '<span class="stage again">Nochmal</span>' : ''}${S.cur.isNew ? '<span class="stage new">Neu</span>' : ''}</div>
      <h2 class="question">${esc(q.q)}</h2>
      ${body}
      ${answered ? renderResult() : ''}
    </div>`;
  const range = document.getElementById('numrange'), val = document.getElementById('numval');
  if (range && val) {
    range.addEventListener('input', () => { val.value = range.value; S.cur.val = Number(range.value); });
    val.addEventListener('input', () => { const v = Number(val.value.replace(',', '.')); if (!isNaN(v)) { S.cur.val = v; range.value = v; } });
  }
}

export function answerText(q) {
  if (q.t === 'tf') return q.a ? 'Stimmt' : 'Stimmt nicht';
  if (q.t === 'num') return `${fmt(q.a)} ${q.unit || ''}`.trim();
  if (q.t === 'order') return null;
  return q.a;
}

function wikiLink(q) {
  const term = q.wp || (q.t === 'qa' ? q.a : null);
  if (!term) return '';
  return `<a class="more" href="https://de.wikipedia.org/w/index.php?search=${encodeURIComponent(term)}" target="_blank" rel="noopener">Mehr dazu auf Wikipedia ↗</a>`;
}

function renderResult() {
  const { q, correct, item, stage } = S.cur;
  const ans = answerText(q);
  let verdict = correct ? 'Richtig' : 'Nicht ganz';
  if (correct && S.cur.typo) verdict = 'Richtig (kleiner Tippfehler)';
  if (stage === 'num' && !correct && S.cur.near) verdict = 'Knapp daneben';
  let actions;
  if (item.repeat) actions = `<button class="btn primary" data-action="k-next">Weiter</button>`;
  else if (correct) {
    actions = `<p class="ask">Wie sicher warst du?</p>
      <div class="grades">
        <button class="btn grade g2" data-action="k-grade" data-g="2">Geraten</button>
        <button class="btn grade g3" data-action="k-grade" data-g="3">Gewusst</button>
        ${stage === 'mc' || stage === 'tf' ? '' : '<button class="btn grade g4" data-action="k-grade" data-g="4">Leicht</button>'}
      </div>`;
  } else {
    actions = `<button class="btn primary" data-action="k-grade" data-g="1">Weiter</button>
      ${stage === 'input' && S.cur.typed ? '<button class="link" data-action="k-override">Ich lag doch richtig</button>' : ''}`;
  }
  return `
    <div class="result ${correct ? 'ok' : 'bad'}">
      <div class="verdict">${correct ? '✓' : '✗'} ${verdict}</div>
      ${ans && !(correct && stage === 'mc') ? `<div class="solution">${esc(ans)}</div>` : ''}
      ${q.x ? `<p class="explain">${esc(q.x)}</p>` : ''}
      ${q.m ? `<p class="mnemo"><span>💡</span>${esc(q.m)}</p>` : ''}
      ${q.stand ? `<p class="stand">Stand: ${esc(q.stand)}</p>` : ''}
      ${wikiLink(q)}
    </div>
    ${rateRow(q.id)}
    <div class="actions">${actions}</div>`;
}

function renderSummary() {
  const tomorrowEnd = endOfToday() + DAY;
  const tomorrow = [...Q.values()].filter(q => { const c = st().card(q.id); return c && isActive(q) && c.due > endOfToday() && c.due <= tomorrowEnd; }).length;
  const pct = S.total ? Math.round(S.correct / S.total * 100) : 0;
  const emoji = pct >= 90 ? '🏆' : pct >= 70 ? '🎉' : pct >= 50 ? '💪' : '🌱';
  const s = S;
  S = null;
  startView(() => {
    $app.innerHTML = `
    <div class="screen summary">
      <div class="big">${emoji}</div>
      <h1>Runde geschafft</h1>
      <p class="lead">${s.correct} von ${s.total} beim ersten Versuch richtig</p>
      <div class="bar big"><div style="width:${pct}%"></div></div>
      <div class="kpis">
        <div><b>${s.newCount}</b><span>neu gelernt</span></div>
        <div><b>${st().streak()}</b><span>Tage Serie</span></div>
        <div><b>${tomorrow}</b><span>morgen fällig</span></div>
      </div>
      <p class="hint">Falsche Antworten sind kein Problem – genau die kommen bald wieder, bis sie sitzen.</p>
      <button class="btn primary big" data-action="quit">Zur Übersicht</button>
      <button class="btn ghost" data-action="k-start" data-mode="quick">Noch eine Schnellrunde</button>
    </div>`;
  });
}

// ---------- Übersicht ----------
export function catStats(catId) {
  const qs = [...Q.values()].filter(q => q.c === catId && !st().d.hidden[q.id]);
  let seen = 0, solid = 0;
  for (const q of qs) { const c = st().card(q.id); if (c) { seen++; if (c.s >= SOLID_DAYS) solid++; } }
  return { total: qs.length, seen, solid };
}

export function dueCount() { return dueList().length; }
export function newCount() { return Math.min(newLeft(), [...Q.values()].filter(q => !st().card(q.id) && isActive(q)).length); }

export function renderHome() {
  const due = dueCount(), nw = newCount();
  const mins = Math.max(1, Math.round((due + nw) * 20 / 60));
  const weak = weakList().length;
  const cats = DATA.categories.filter(c => weightOf(c.id) > 0);
  $app.innerHTML = `
    <div class="screen">
      <header class="top"><p class="date">${new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' })}</p><h1>Allgemeinwissen</h1></header>
      <section class="card hero">
        <div class="kpis">
          <div><b>${due}</b><span>fällig</span></div>
          <div><b>${nw}</b><span>neu</span></div>
          <div><b>${st().streak()}${st().streak() ? '🔥' : ''}</b><span>Tage Serie</span></div>
        </div>
        ${due + nw > 0
          ? `<button class="btn primary big" data-action="k-start" data-mode="daily">Tagestraining starten</button><p class="hint">etwa ${mins} Minute${mins === 1 ? '' : 'n'}</p>`
          : `<div class="done">✓ Für heute erledigt</div><p class="hint">Morgen geht's weiter. Eine Schnellrunde geht aber immer.</p>`}
      </section>
      <section>
        <h3 class="section">Weitere Modi</h3>
        <div class="list">
          <button class="list-item" data-action="k-start" data-mode="quick"><span class="li-icon">⚡</span><span class="li-text"><b>Schnellrunde</b><small>5 Fragen, eine Minute</small></span><span class="chev">›</span></button>
          <button class="list-item" data-action="k-start" data-mode="weak"><span class="li-icon">🎯</span><span class="li-text"><b>Schwächen trainieren</b><small>${weak ? `${weak} Fragen, die noch wackeln` : 'Noch keine – gut so'}</small></span><span class="chev">›</span></button>
        </div>
      </section>
      <section>
        <h3 class="section">Thema vertiefen</h3>
        <div class="cat-grid">${cats.map(c => {
          const s = catStats(c.id);
          return `<button class="cat" style="--h:${c.hue}" data-action="k-start" data-mode="cat" data-cat="${c.id}">
            <span class="cat-icon">${c.icon}</span><span class="cat-name">${esc(c.name)}</span>
            <span class="mini-bar"><i style="width:${s.total ? s.seen / s.total * 100 : 0}%"></i><b style="width:${s.total ? s.solid / s.total * 100 : 0}%"></b></span>
            <small>${s.seen}/${s.total}</small></button>`;
        }).join('')}</div>
      </section>
    </div>`;
}

export function statsSection() {
  const cards = Object.entries(st().d.cards).filter(([id]) => Q.has(id));
  const solid = cards.filter(([, c]) => c.s >= SOLID_DAYS).length;
  const hardest = cards.filter(([, c]) => c.lapses > 0).sort((a, b) => b[1].lapses - a[1].lapses || b[1].d - a[1].d).slice(0, 5);
  return `
    <section class="card">
      <h3 class="section in">🧠 Allgemeinwissen</h3>
      <div class="kpis"><div><b>${cards.length}</b><span>gelernt</span></div><div><b>${solid}</b><span>gefestigt</span></div><div><b>${Q.size}</b><span>Fragen gesamt</span></div></div>
      <div class="cat-rows">${DATA.categories.map(c => {
        const s = catStats(c.id);
        return `<div class="cat-row" style="--h:${c.hue}"><span>${c.icon} ${esc(c.name)}</span>
          <span class="mini-bar wide"><i style="width:${s.total ? s.seen / s.total * 100 : 0}%"></i><b style="width:${s.total ? s.solid / s.total * 100 : 0}%"></b></span>
          <small>${s.solid}/${s.seen}/${s.total}</small></div>`;
      }).join('')}</div>
      <p class="hint">Dunkel: gefestigt (sitzt ≥ ${SOLID_DAYS} Tage) · Hell: angefangen · Zahlen: gefestigt / angefangen / gesamt</p>
      ${hardest.length ? `<h3 class="section in" style="margin-top:18px">Härteste Brocken</h3>
        <ul class="hard">${hardest.map(([id, c]) => `<li><span>${esc(Q.get(id).q)}</span><small>${c.lapses}× falsch</small></li>`).join('')}</ul>` : ''}
    </section>`;
}

export function forecastCards() {
  return Object.entries(st().d.cards).filter(([id]) => Q.has(id) && isActive(Q.get(id))).map(([, c]) => c);
}

export function feedbackEntry(id, f) {
  const q = Q.get(id); if (!q) return null;
  const c = st().card(id);
  return { bereich: 'Allgemeinwissen', id, kategorie: q.c, frage: q.q, antwort: answerText(q),
    lernstand: c ? { wiederholungen: c.reps, falsch: c.lapses, schwierigkeit: +c.d.toFixed(1) } : null };
}
export function oftFalsch() {
  return Object.entries(st().d.cards).filter(([id, c]) => Q.has(id) && c.lapses >= 2)
    .map(([id, c]) => ({ id, frage: Q.get(id).q, falsch: c.lapses, wiederholungen: c.reps }));
}

// ---------- Aktionen ----------
export const actions = {
  'k-start': el => startSession(el.dataset.mode, el.dataset.cat),
  'k-next': () => nextQuestion(),
  'k-mc': el => { const o = S.cur.opts[+el.dataset.i]; answer(o === S.cur.q.a, { chosen: o }); },
  'k-tf': el => { const v = el.dataset.v === 'true'; answer(v === S.cur.q.a, { chosen: v }); },
  'k-dontknow': () => answer(false, { typed: '' }),
  'k-num': () => { const q = S.cur.q, v = Number(S.cur.val), d = Math.abs(v - q.a); answer(d <= q.tol, { val: v, near: d <= q.tol * 2 }); },
  'k-order': el => {
    const idx = +el.dataset.idx, p = S.cur.picked, pos = p.indexOf(idx);
    if (pos >= 0) p.splice(pos, 1); else p.push(idx);
    renderQuestion();
  },
  'k-order-reset': () => { S.cur.picked = []; renderQuestion(); },
  'k-order-check': () => {
    const sorted = S.cur.q.items.map((it, idx) => ({ ...it, idx })).sort((a, b) => a.v - b.v).map(it => it.idx);
    answer(sorted.every((idx, k) => S.cur.picked[k] === idx));
  },
  'k-grade': el => applyGrade(+el.dataset.g),
  'k-override': () => { S.cur.correct = true; S.cur.typo = false; renderQuestion(); }
};

export const forms = {
  'k-input': () => {
    const typed = document.getElementById('answer').value.trim();
    if (!typed) return;
    const q = S.cur.q;
    const res = checkAnswer(typed, [q.a, ...(q.alt || [])]);
    answer(res.ok, { typed, typo: res.ok && !res.exact });
  }
};

export function quit() { S = null; }
export function questionText(id) { return Q.get(id)?.q; }
