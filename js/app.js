// Einstieg: lädt Daten, verteilt Tabs und Aktionen an die Bereiche.
import { Store, todayKey } from './store.js';
import { G, $app, $tabbar, esc, toast, endView, vote, openReport, shareFile, speak, DAY } from './ui.js';
import * as K from './knowledge.js';
import * as EN from './english.js';
import * as MA from './math.js';

const TABS = { wissen: () => K.renderHome(), englisch: () => EN.renderHome(), rechnen: () => MA.renderHome(), statistik: renderStats, einstellungen: renderSettings };
const st = () => G.store;

function render() {
  if (G.session) return G.session.render();
  $tabbar.hidden = false;
  $tabbar.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.tab === G.tab));
  (TABS[G.tab] || TABS.wissen)();
  window.scrollTo(0, 0);
}
G.render = render;

// ---------- Statistik ----------
function renderStats() {
  const weeks = 16;
  const start = new Date(); start.setHours(12, 0, 0, 0);
  start.setDate(start.getDate() - ((start.getDay() + 6) % 7) - (weeks - 1) * 7);
  let cells = '';
  for (let w = 0; w < weeks; w++) for (let d = 0; d < 7; d++) {
    const day = new Date(start); day.setDate(start.getDate() + w * 7 + d);
    const n = st().dayCount(todayKey(day));
    const lvl = day > new Date() ? -1 : n === 0 ? 0 : n < 15 ? 1 : n < 35 ? 2 : n < 70 ? 3 : 4;
    cells += `<i class="h${lvl}" style="grid-column:${w + 1};grid-row:${d + 1}"></i>`;
  }
  const cards = [...K.forecastCards(), ...EN.forecastCards()];
  const sod = new Date(); sod.setHours(0, 0, 0, 0);
  const fc = Array.from({ length: 7 }, (_, i) => { const a = sod.getTime() + i * DAY, b = a + DAY; return cards.filter(c => i === 0 ? c.due < b : c.due >= a && c.due < b).length; });
  const fmax = Math.max(1, ...fc);
  const days = ['Heute', ...Array.from({ length: 6 }, (_, i) => { const d = new Date(); d.setDate(d.getDate() + i + 1); return d.toLocaleDateString('de-DE', { weekday: 'short' }); })];
  const learnDays = Object.keys(st().d.log).filter(k => st().activeOn(k)).length;
  $app.innerHTML = `
    <div class="screen">
      <header class="top"><h1>Statistik</h1></header>
      <section class="card">
        <div class="kpis"><div><b>${st().streak()}${st().streak() ? '🔥' : ''}</b><span>Tage Serie</span></div><div><b>${st().bestStreak()}</b><span>beste Serie</span></div><div><b>${learnDays}</b><span>Lerntage</span></div></div>
        <div class="heat">${cells}</div>
        <p class="hint">Jedes Kästchen ist ein Tag – je dunkler, desto mehr hast du geübt (alle Bereiche zusammen).</p>
      </section>
      <section class="card">
        <h3 class="section in">Wiederholungen der nächsten Tage</h3>
        <div class="forecast">${fc.map((n, i) => `<div><span class="fc-n">${n}</span><i style="height:${Math.round(n / fmax * 100)}%"></i><small>${days[i]}</small></div>`).join('')}</div>
        <p class="hint">Allgemeinwissen und Englisch zusammen</p>
      </section>
      ${K.statsSection()}
      ${EN.statsSection()}
      ${MA.statsSection()}
    </div>`;
}

// ---------- Einstellungen ----------
const WEIGHT_LABEL = ['Aus', 'Wenig', 'Normal', 'Viel'];
const seg = (opts, cur, action, attr = 'v') => `<div class="seg">${opts.map(([v, l]) => `<button class="${cur === v ? 'on' : ''}" data-action="${action}" data-${attr}="${v}">${l}</button>`).join('')}</div>`;

function renderSettings() {
  const s = st().d.settings;
  const fbCount = Object.keys(st().d.feedback).length;
  const hidden = Object.keys(st().d.hidden).length;
  $app.innerHTML = `
    <div class="screen">
      <header class="top"><h1>Einstellungen</h1></header>
      <section class="card">
        <h3 class="section in">🧠 Allgemeinwissen – neue Fragen pro Tag</h3>
        ${seg([[5, '5'], [10, '10'], [15, '15'], [20, '20'], [30, '30']], s.newPerDay, 'set-knew')}
        <h3 class="section in" style="margin-top:18px">Gewichtung der Themen</h3>
        <div class="weights">${K.DATA.categories.map(c => `
          <div class="w-row"><span>${c.icon} ${esc(c.name)}</span>
          <div class="seg small">${WEIGHT_LABEL.map((l, i) => `<button class="${K.weightOf(c.id) === i ? 'on' : ''}" data-action="set-weight" data-cat="${c.id}" data-v="${i}">${l}</button>`).join('')}</div></div>`).join('')}
        </div>
      </section>
      <section class="card">
        <h3 class="section in">🇬🇧 Englisch – neue Wörter pro Tag</h3>
        ${seg([[3, '3'], [5, '5'], [8, '8'], [10, '10'], [15, '15']], s.en.newPerDay, 'set-ennew')}
        <h3 class="section in" style="margin-top:18px">Aussprache</h3>
        ${seg([['en-GB', 'Britisch'], ['en-US', 'Amerikanisch']], s.en.accent, 'set-accent')}
        <label class="check"><input type="checkbox" data-action="set-autoplay" ${s.en.autoplay ? 'checked' : ''}> Nach jeder Antwort automatisch vorlesen</label>
        <button class="btn ghost" data-action="say" data-say="This is how the pronunciation sounds.">🔊 Stimme testen</button>
      </section>
      <section class="card">
        <h3 class="section in">➗ Kopfrechnen – Aufgaben pro Training</h3>
        ${seg([[8, '8'], [10, '10'], [15, '15'], [20, '20']], s.ma.perSession, 'set-maper')}
        <label class="check"><input type="checkbox" data-action="set-timer" ${s.ma.timer ? 'checked' : ''}> Laufende Zeit anzeigen</label>
      </section>
      <section class="card">
        <h3 class="section in">Feedback zu Fragen</h3>
        <p class="hint top0">${fbCount ? `Du hast ${fbCount} Einträge bewertet.` : 'Noch keine Bewertungen.'} Exportiere die Datei und gib sie Claude (oder leg sie in den Ordner <code>feedback/</code>) – dann werden Inhalte und Schwierigkeit verbessert. Deine Rechen-Statistik ist mit drin.</p>
        <button class="btn" data-action="export-feedback">Feedback exportieren</button>
        ${hidden ? `<button class="btn ghost" data-action="unhide">${hidden} ausgeblendete Einträge wieder einblenden</button>` : ''}
      </section>
      <section class="card">
        <h3 class="section in">Sicherung</h3>
        <p class="hint top0">Dein Fortschritt liegt nur auf diesem Gerät. Sichere ihn ab und zu, z. B. in iCloud Drive.</p>
        <div class="row"><button class="btn" data-action="backup">Sichern</button><button class="btn" data-action="restore">Laden</button></div>
        <input type="file" id="restore-file" accept="application/json,.json" hidden>
      </section>
      <section class="card"><button class="btn danger" data-action="reset">Lernfortschritt zurücksetzen</button></section>
      <p class="foot">${K.Q.size} Wissensfragen · Stand ${esc(K.DATA.version)}<br>Wiederholung nach der FSRS-Methode</p>
    </div>`;
}

function feedbackExport() {
  const entries = Object.entries(st().d.feedback).map(([id, f]) => {
    const base = K.feedbackEntry(id, f) || EN.feedbackEntry(id);
    if (!base) return null;
    return { ...base, bewertung: f.vote === 1 ? 'gut' : f.vote === -1 ? 'schlecht' : null, gruende: f.reasons || [], notiz: f.note || '', ausgeblendet: !!st().d.hidden[id] };
  }).filter(Boolean);
  return JSON.stringify({ app: 'kopfsache', type: 'feedback', fragenStand: K.DATA.version, exportiert: new Date().toISOString(),
    feedback: entries, oftFalsch: [...K.oftFalsch(), ...EN.oftFalsch()], kopfrechnen: MA.exportStats() }, null, 2);
}

// ---------- Ereignisse ----------
const actions = {
  ...K.actions, ...EN.actions, ...MA.actions,
  tab: el => { G.tab = el.dataset.tab; render(); },
  quit: () => { K.quit(); EN.quit(); MA.quit(); endView(); },
  vote: el => { vote(el.dataset.id, +el.dataset.v); G.session?.render(); },
  report: el => { const id = el.dataset.id; openReport(id, K.questionText(id) || EN.itemText(id) || id, () => G.session?.render()); },
  say: el => speak(el.dataset.say),
  'set-knew': el => { st().d.settings.newPerDay = +el.dataset.v; st().save(); render(); },
  'set-weight': el => { st().d.settings.weights[el.dataset.cat] = +el.dataset.v; st().save(); render(); },
  'set-ennew': el => { st().d.settings.en.newPerDay = +el.dataset.v; st().save(); render(); },
  'set-accent': el => { st().d.settings.en.accent = el.dataset.v; st().save(); render(); speak('Hello, how are you today?'); },
  'set-maper': el => { st().d.settings.ma.perSession = +el.dataset.v; st().save(); render(); },
  'export-feedback': () => shareFile(`kopfsache-feedback-${todayKey()}.json`, feedbackExport()),
  unhide: () => { st().d.hidden = {}; st().save(); toast('Alles ist wieder dabei.'); render(); },
  backup: () => shareFile(`kopfsache-sicherung-${todayKey()}.json`, st().exportJSON()),
  restore: () => document.getElementById('restore-file').click(),
  reset: () => {
    if (confirm('Wirklich den gesamten Lernfortschritt (alle Bereiche) löschen? Eigene Wörter bleiben erhalten. Das lässt sich nicht rückgängig machen.')) {
      st().reset(); toast('Zurückgesetzt.'); render();
    }
  }
};
const toggles = {
  'set-autoplay': el => { st().d.settings.en.autoplay = el.checked; st().save(); },
  'set-timer': el => { st().d.settings.ma.timer = el.checked; st().save(); }
};
const forms = { ...K.forms, ...EN.forms, ...MA.forms };

document.addEventListener('click', e => {
  const el = e.target.closest('[data-action]');
  if (!el || el.disabled) return;
  if (toggles[el.dataset.action]) return; // Checkboxen über „change“
  const fn = actions[el.dataset.action];
  if (fn) { e.preventDefault(); fn(el, e); }
});
document.addEventListener('change', async e => {
  const t = toggles[e.target.dataset?.action];
  if (t) return t(e.target);
  if (e.target.id !== 'restore-file') return;
  const file = e.target.files?.[0];
  if (!file) return;
  try { st().importJSON(await file.text()); st().ensureWeights(K.DATA.categories); toast('Sicherung geladen.'); render(); }
  catch (err) { toast(err.message || 'Datei konnte nicht gelesen werden.'); }
});
document.addEventListener('submit', e => {
  const fn = forms[e.target.dataset.form];
  if (fn) { e.preventDefault(); fn(); }
});
// Enter in mehrzeiligen Antwortfeldern = Prüfen (Zeilenumbruch mit Shift)
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && !e.shiftKey && e.target.tagName === 'TEXTAREA' && e.target.closest('form')) {
    e.preventDefault(); e.target.closest('form').requestSubmit();
  }
});

// ---------- Start ----------
async function init() {
  G.store = Store.load();
  try {
    const [qd, ed] = await Promise.all(['data/questions.json', 'data/english.json'].map(u => fetch(u, { cache: 'no-cache' }).then(r => r.json())));
    K.init(qd); EN.init(ed);
  } catch (e) {
    $app.innerHTML = '<div class="screen"><p class="hint">Die Inhalte konnten nicht geladen werden. Bitte einmal mit Internet öffnen.</p></div>';
    return;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  if (navigator.storage?.persist) navigator.storage.persist().catch(() => {});
  window.speechSynthesis?.getVoices();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && !G.session) render(); });
  render();
}
init();
