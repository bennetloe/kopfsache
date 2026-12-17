// Bereich „Kopfrechnen“: Technik lernen → gezielt üben → gemischt wiederholen.
import { G, $app, esc, shuffle, toast, startView, endView, sessionTop, openSheet, median, DAY } from './ui.js';
import { SKILLS, SKILL, GROUPS, PATH, parseNum, isCorrect, f } from './mathskills.js';
import { interleave } from './knowledge.js';

const st = () => G.store;
const M = () => st().d.ma;
const PER_SKILL = 8;           // Aufgaben pro Technik-Übung
const BOX_DAYS = [1, 2, 4, 8, 16, 32];
let S = null;
let timer = null;

const sk = id => M().skills[id];
function ensure(id) {
  return M().skills[id] || (M().skills[id] = { lvl: 1, hist: [], box: 0, due: 0, n: 0, ok: 0, started: Date.now(), mastered: false });
}
const startOfDay = (t = Date.now()) => { const d = new Date(t); d.setHours(0, 0, 0, 0); return d.getTime(); };
const acc = s => { const h = s.hist.slice(-12); return h.length ? h.filter(x => x.ok).length / h.length : 0; };
const medSec = (s, lvl) => { const h = s.hist.filter(x => x.ok && (!lvl || x.l === lvl)).slice(-10).map(x => x.ms); return h.length ? median(h) / 1000 : null; };

// Stufenaufstieg: 7 von den letzten 8 richtig und Median-Zeit unter dem Ziel
function record(id, ok, ms, lvl) {
  const s = ensure(id);
  s.hist.push({ ok, ms, l: lvl, ts: Date.now() });
  if (s.hist.length > 40) s.hist.shift();
  s.n++; if (ok) s.ok++;
  st().logModule('ma', ok);
  if (lvl !== s.lvl) return null;
  const last = s.hist.filter(x => x.l === lvl).slice(-8);
  if (last.length < 8) return null;
  const good = last.filter(x => x.ok).length >= 7 && median(last.filter(x => x.ok).map(x => x.ms)) <= SKILL[id].t[lvl - 1] * 1000;
  if (!good) return null;
  if (s.lvl < 3) { s.lvl++; return 'up'; }
  if (!s.mastered) { s.mastered = true; return 'mastered'; }
  return null;
}

// ---------- Runden ----------
function startSkill(id, lvl) {
  const s = ensure(id);
  const l = lvl || s.lvl;
  S = { mode: 'skill', queue: Array.from({ length: PER_SKILL }, () => ({ sid: id, lvl: l })), i: 0, res: [], events: [] };
  st().save();
  startView(render);
  nextTask(true);
}

function mixPlan() {
  const now = Date.now();
  const started = PATH.filter(id => sk(id) && sk(id).n > 0);
  const due = started.filter(id => sk(id).due <= now).sort((a, b) => sk(a).due - sk(b).due);
  const rest = started.filter(id => !due.includes(id)).sort((a, b) => acc(sk(a)) - acc(sk(b)));
  return [...due, ...rest].slice(0, 4);
}
function startMix() {
  const ids = mixPlan();
  if (!ids.length) { const first = PATH.find(id => !sk(id)) || PATH[0]; return openLesson(first); }
  const n = st().d.settings.ma.perSession;
  const q = [];
  for (let i = 0; i < n; i++) { const id = ids[i % ids.length]; q.push({ sid: id, lvl: sk(id).lvl }); }
  S = { mode: 'mix', queue: interleave(shuffle(q), x => x.sid), i: 0, res: [], events: [] };
  startView(render);
  nextTask(true);
}

function nextTask(first = false) {
  if (!first) S.i++;
  clearInterval(timer);
  if (S.i >= S.queue.length) return summary();
  const { sid, lvl } = S.queue[S.i];
  S.cur = { sid, lvl, task: SKILL[sid].gen(lvl), start: performance.now(), answered: false };
  render();
  window.scrollTo(0, 0);
  document.getElementById('ma-answer')?.focus();
  if (st().d.settings.ma.timer) {
    timer = setInterval(() => {
      const el = document.getElementById('ma-timer');
      if (!el || S?.cur?.answered) return clearInterval(timer);
      el.textContent = `⏱ ${Math.floor((performance.now() - S.cur.start) / 1000)} s`;
    }, 1000);
  }
}

function submit(dontKnow = false) {
  if (!S?.cur || S.cur.answered) return;
  const raw = dontKnow ? '' : (document.getElementById('ma-answer')?.value || '');
  if (!dontKnow && !raw.trim()) return;
  clearInterval(timer);
  const ms = Math.round(performance.now() - S.cur.start);
  const val = parseNum(raw);
  const ok = !dontKnow && isCorrect(S.cur.task, val);
  Object.assign(S.cur, { answered: true, ok, ms, raw });
  S.res.push({ sid: S.cur.sid, ok, ms });
  const ev = record(S.cur.sid, ok, ms, S.cur.lvl);
  if (ev) { S.events.push({ sid: S.cur.sid, ev, lvl: sk(S.cur.sid).lvl }); S.cur.event = ev; }
  st().save();
  render();
  document.querySelector('[data-action="ma-next"]')?.focus({ preventScroll: true });
}

const showVal = t => (t.tol || t.rel) && Math.round(t.a * 100) / 100 !== t.a ? `≈ ${f(Math.round(t.a * 100) / 100)}` : f(t.a);

function render() {
  if (!S?.cur) return;
  const { sid, lvl, task, answered, ok, ms } = S.cur;
  const skill = SKILL[sid];
  const target = skill.t[lvl - 1];
  const sec = ms ? (ms / 1000).toLocaleString('de-DE', { maximumFractionDigits: 1 }) : '';
  const isText = /[a-zäöü]{3,}/i.test(task.q.replace(/^Überschlage: /, ''));
  const qText = isText ? esc(task.q) : `${esc(task.q)} <span class="eq">=</span>`;
  $app.innerHTML = `
    <div class="screen session">
      ${sessionTop(S.i, S.queue.length)}
      <div class="q-meta"><span class="chip" style="--h:210">➗ ${esc(skill.title)}</span><span class="stage">Stufe ${lvl}</span>
        ${st().d.settings.ma.timer && !answered ? '<span class="stage" id="ma-timer">⏱ 0 s</span>' : ''}</div>
      <h2 class="question ${isText ? '' : 'math-q'}">${qText}</h2>
      ${task.rel ? '<p class="sub">±10 % zählen als richtig</p>' : ''}
      ${answered ? `
        <div class="typed ${ok ? 'right' : 'wrong'} math">${S.cur.raw ? esc(S.cur.raw) : '<i>keine Antwort</i>'} ${esc(task.unit || '')}</div>
        <div class="result ${ok ? 'ok' : 'bad'}">
          <div class="verdict">${ok ? `✓ Richtig – ${sec} s` : '✗ Nicht ganz'}${ok ? `<span class="target ${ms / 1000 <= target ? 'fast' : ''}">${ms / 1000 <= target ? 'im Zielbereich' : `Ziel: unter ${target} s`}</span>` : ''}</div>
          ${ok ? '' : `<div class="solution">${showVal(task)} ${esc(task.unit || '')}</div>`}
          <details class="steps" ${ok && ms / 1000 <= target ? '' : 'open'}><summary>Lösungsweg</summary>
            <ol>${task.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></details>
          ${S.cur.event === 'up' ? `<p class="mnemo"><span>🎉</span>Stufe ${sk(sid).lvl} freigeschaltet – die Aufgaben werden jetzt anspruchsvoller.</p>` : ''}
          ${S.cur.event === 'mastered' ? `<p class="mnemo"><span>🏆</span>Technik gemeistert! Sie kommt jetzt nur noch zur Wiederholung.</p>` : ''}
        </div>
        <div class="actions"><button class="btn primary big" data-action="ma-next">Weiter</button></div>`
      : `<form class="input-form math" data-form="ma-check">
          <div class="num-input"><input id="ma-answer" type="text" inputmode="decimal" autocomplete="off" autocorrect="off" enterkeyhint="go" placeholder="?"><span>${esc(task.unit || '')}</span></div>
          <button class="btn primary" type="submit">Prüfen</button>
          <div class="row tight"><button class="btn ghost" type="button" data-action="ma-tip">💡 Technik</button><button class="btn ghost" type="button" data-action="ma-dontknow">Weiß ich nicht</button></div>
        </form>`}
    </div>`;
}

function summary() {
  clearInterval(timer);
  const s = S; S = null;
  // Wiederholungsabstände je Technik anpassen
  const by = {};
  for (const r of s.res) (by[r.sid] ||= []).push(r);
  for (const [id, rs] of Object.entries(by)) {
    const x = ensure(id), a = rs.filter(r => r.ok).length / rs.length;
    x.box = a >= 0.8 ? Math.min(x.box + 1, BOX_DAYS.length - 1) : Math.max(0, x.box - 1);
    x.due = startOfDay() + BOX_DAYS[x.box] * DAY;
  }
  st().save();
  const correct = s.res.filter(r => r.ok).length, total = s.res.length;
  const med = median(s.res.filter(r => r.ok).map(r => r.ms)) / 1000;
  const pct = total ? Math.round(correct / total * 100) : 0;
  const oneSkill = s.mode === 'skill' ? s.queue[0].sid : null;
  startView(() => {
    $app.innerHTML = `<div class="screen summary">
      <div class="big">${pct >= 90 ? '🧮' : pct >= 70 ? '🎉' : '💪'}</div>
      <h1>${correct} von ${total} richtig</h1>
      <p class="lead">${med ? `Mittlere Zeit: ${med.toLocaleString('de-DE', { maximumFractionDigits: 1 })} s pro Aufgabe` : ''}</p>
      <div class="bar big"><div style="width:${pct}%"></div></div>
      ${s.events.length ? `<div class="card left">${s.events.map(e => `<p>${e.ev === 'up' ? '🎉' : '🏆'} <b>${esc(SKILL[e.sid].title)}</b>: ${e.ev === 'up' ? `Stufe ${e.lvl} erreicht` : 'gemeistert'}</p>`).join('')}</div>` : ''}
      <div class="card left">${Object.entries(by).map(([id, rs]) => `<p class="skill-line"><span>${esc(SKILL[id].title)}</span><b>${rs.filter(r => r.ok).length}/${rs.length}</b></p>`).join('')}</div>
      <p class="hint">Fehler sind hier wertvoll: Schau dir den Lösungsweg an – genau diese Denkschritte sollen irgendwann automatisch laufen.</p>
      ${oneSkill ? `<button class="btn primary big" data-action="ma-practice" data-id="${oneSkill}">Nochmal ${PER_SKILL} Aufgaben</button>` : ''}
      <button class="btn ${oneSkill ? 'ghost' : 'primary big'}" data-action="quit">Zur Übersicht</button>
    </div>`;
  });
}

// ---------- Technik-Seite ----------
function openLesson(id) {
  const skill = SKILL[id];
  const s = sk(id);
  let chosen = s ? s.lvl : 1;
  const view = () => {
    const s2 = sk(id);
    const maxL = s2 ? s2.lvl : 1;
    $app.innerHTML = `<div class="screen session">
      <div class="session-top"><button class="icon-btn" data-action="quit" aria-label="Zurück">‹</button><h2 class="view-title">${esc(GROUPS.find(g => g.id === skill.group).name)}</h2></div>
      <h1 class="lesson-title">${esc(skill.title)}</h1>
      <div class="card lesson">${skill.lesson}</div>
      ${s2 ? `<div class="kpis small"><div><b>${s2.mastered ? '✓' : s2.lvl}</b><span>${s2.mastered ? 'gemeistert' : 'Stufe'}</span></div><div><b>${Math.round(acc(s2) * 100)} %</b><span>Treffer</span></div><div><b>${medSec(s2, s2.lvl)?.toLocaleString('de-DE', { maximumFractionDigits: 1 }) ?? '–'} s</b><span>Ziel &lt; ${skill.t[s2.lvl - 1]} s</span></div></div>` : ''}
      <p class="hint left">Stufe ${maxL < 3 ? `${maxL + 1} schaltest du frei mit 7 von 8 richtigen Antworten – schnell genug (unter ${skill.t[maxL - 1]} s im Mittel).` : 'Höchste Stufe erreicht.'}</p>
      ${maxL > 1 ? `<div class="seg">${[1, 2, 3].filter(l => l <= maxL).map(l => `<button class="${l === chosen ? 'on' : ''}" data-action="ma-lvl" data-l="${l}">Stufe ${l}</button>`).join('')}</div>` : ''}
      <button class="btn primary big" style="margin-top:14px" data-action="ma-practice" data-id="${id}" data-l="${chosen}">${PER_SKILL} Aufgaben üben</button>
    </div>`;
  };
  openLesson.setLevel = l => { chosen = l; view(); };
  startView(view);
}

// ---------- Übersicht ----------
function status(id) {
  const s = sk(id);
  if (!s || !s.n) return { icon: '○', cls: 'new', text: 'neu' };
  if (s.mastered) return { icon: '✓', cls: 'done', text: 'gemeistert' };
  return { icon: ['', '①', '②', '③'][s.lvl], cls: 'lvl', text: `Stufe ${s.lvl} · ${Math.round(acc(s) * 100)} %` };
}

export function dueCount() { return PATH.filter(id => sk(id)?.n && sk(id).due <= Date.now()).length; }

export function renderHome() {
  const started = PATH.filter(id => sk(id)?.n);
  const next = PATH.find(id => !sk(id)?.n);
  const due = dueCount();
  const today = st().moduleToday('ma');
  $app.innerHTML = `
    <div class="screen">
      <header class="top"><p class="date plain">Technik + Übung</p><h1>Kopfrechnen</h1></header>
      <section class="card hero">
        <div class="kpis"><div><b>${started.length}</b><span>Techniken</span></div><div><b>${PATH.filter(id => sk(id)?.mastered).length}</b><span>gemeistert</span></div><div><b>${today.n}</b><span>heute gerechnet</span></div></div>
        ${started.length
          ? `<button class="btn primary big" data-action="ma-mix">Rechentraining starten</button><p class="hint">${st().d.settings.ma.perSession} gemischte Aufgaben${due ? ` · ${due} Technik${due === 1 ? '' : 'en'} zur Wiederholung fällig` : ''}</p>`
          : `<button class="btn primary big" data-action="ma-lesson" data-id="${next}">Erste Technik lernen</button><p class="hint">Jede Technik: kurz verstehen, dann gezielt üben.</p>`}
      </section>
      ${next && started.length ? `<section><h3 class="section">Als Nächstes dran</h3>
        <div class="list"><button class="list-item" data-action="ma-lesson" data-id="${next}"><span class="li-icon">✨</span><span class="li-text"><b>${esc(SKILL[next].title)}</b><small>${esc(SKILL[next].tip)}</small></span><span class="chev">›</span></button></div></section>` : ''}
      ${GROUPS.map(g => `<section><h3 class="section">${esc(g.name)}</h3><div class="list">
        ${SKILLS.filter(s => s.group === g.id).map(s => { const x = status(s.id); return `<button class="list-item" data-action="ma-lesson" data-id="${s.id}">
          <span class="li-icon status ${x.cls}">${x.icon}</span><span class="li-text"><b>${esc(s.title)}</b><small>${x.text}</small></span><span class="chev">›</span></button>`; }).join('')}
      </div></section>`).join('')}
    </div>`;
}

export function statsSection() {
  const started = PATH.filter(id => sk(id)?.n);
  return `<section class="card">
      <h3 class="section in">➗ Kopfrechnen</h3>
      ${started.length ? `<div class="skill-table">${started.map(id => {
        const s = sk(id), m = medSec(s, s.lvl);
        return `<div><span>${esc(SKILL[id].title)}</span><span>${s.mastered ? '✓' : 'Stufe ' + s.lvl}</span><span>${Math.round(acc(s) * 100)} %</span><span>${m ? m.toLocaleString('de-DE', { maximumFractionDigits: 1 }) + ' s' : '–'}</span></div>`;
      }).join('')}</div><p class="hint">Stufe · Trefferquote (letzte 12) · mittlere Zeit</p>` : '<p class="hint left">Noch keine Technik geübt.</p>'}
    </section>`;
}

export function exportStats() {
  return Object.fromEntries(Object.entries(M().skills).map(([id, s]) => [id, { stufe: s.lvl, gemeistert: s.mastered, aufgaben: s.n, richtig: s.ok, trefferLetzte12: Math.round(acc(s) * 100), medianSek: medSec(s, s.lvl) }]));
}

export const actions = {
  'ma-mix': () => startMix(),
  'ma-lesson': el => openLesson(el.dataset.id),
  'ma-practice': el => startSkill(el.dataset.id, el.dataset.l ? +el.dataset.l : undefined),
  'ma-lvl': el => openLesson.setLevel?.(+el.dataset.l),
  'ma-next': () => nextTask(),
  'ma-dontknow': () => submit(true),
  'ma-tip': () => { const s = SKILL[S.cur.sid]; openSheet(`<h3>${esc(s.title)}</h3><div class="lesson">${s.lesson}</div><button class="btn primary" data-sheet="close">Zurück zur Aufgabe</button>`); }
};
export const forms = { 'ma-check': () => submit(false) };
export function quit() { clearInterval(timer); S = null; }
