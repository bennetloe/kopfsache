// Gemeinsame Bausteine für alle Bereiche der App.
import { todayKey } from './store.js';

export const G = {
  store: null,       // Store-Instanz
  session: null,     // { render } – laufende Lernrunde oder Unteransicht
  tab: 'wissen',
  render: () => {}
};

export const $app = document.getElementById('app');
export const $tabbar = document.getElementById('tabbar');
const $sheet = document.getElementById('sheet');
const $toast = document.getElementById('toast');

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const fmt = n => Number(n).toLocaleString('de-DE', { maximumFractionDigits: 6 });
export const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
export const endOfToday = () => { const d = new Date(); d.setHours(23, 59, 59, 999); return d.getTime(); };
export const DAY = 86400000;
export { todayKey };

export function toast(msg) {
  $toast.textContent = msg;
  $toast.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => $toast.classList.remove('show'), 2800);
}

export function startView(render) {
  G.session = { render };
  $tabbar.hidden = true;
  render();
  window.scrollTo(0, 0);
}
export function endView() {
  G.session = null;
  G.render();
}

// ---------- Bottom-Sheet ----------
export function openSheet(html, onClick) {
  $sheet.innerHTML = `<div class="sheet-panel" role="dialog"><div class="grab"></div>${html}</div>`;
  $sheet.hidden = false;
  requestAnimationFrame(() => $sheet.classList.add('open'));
  $sheet.onclick = e => {
    if (e.target === $sheet || e.target.closest('[data-sheet="close"]')) return closeSheet();
    onClick?.(e);
  };
}
export function closeSheet() {
  $sheet.classList.remove('open');
  setTimeout(() => { $sheet.hidden = true; $sheet.innerHTML = ''; }, 250);
}

// ---------- Bewertung & Melden (für alle Bereiche) ----------
const REASONS = ['Antwort falsch', 'Frage unklar', 'Antwortoptionen schlecht', 'Zu leicht', 'Zu schwer', 'Uninteressant', 'Veraltet'];

export function rateRow(id) {
  const fb = G.store.d.feedback[id] || {};
  return `<div class="rate">
      <span>Bewerten</span>
      <button class="vote ${fb.vote === 1 ? 'on' : ''}" data-action="vote" data-id="${esc(id)}" data-v="1" aria-label="Gut">👍</button>
      <button class="vote ${fb.vote === -1 ? 'on' : ''}" data-action="vote" data-id="${esc(id)}" data-v="-1" aria-label="Schlecht">👎</button>
      <button class="vote report ${fb.reasons?.length || fb.note ? 'on' : ''}" data-action="report" data-id="${esc(id)}">⚑ Melden</button>
    </div>`;
}

export function vote(id, v) {
  const st = G.store;
  const fb = st.d.feedback[id] || {};
  fb.vote = fb.vote === v ? undefined : v;
  fb.ts = Date.now();
  if (fb.vote === undefined && !fb.reasons?.length && !fb.note) delete st.d.feedback[id]; else st.d.feedback[id] = fb;
  st.save();
  if (fb.vote === -1) toast('Notiert. Über „Melden“ kannst du sagen, was dich stört.');
}

export function openReport(id, text, onDone) {
  const st = G.store;
  const fb = st.d.feedback[id] || {};
  openSheet(`
      <h3>Was stimmt nicht?</h3>
      <p class="sub">${esc(text)}</p>
      <div class="reasons">${REASONS.map(r => `<button class="pill ${fb.reasons?.includes(r) ? 'on' : ''}" data-reason="${esc(r)}">${r}</button>`).join('')}</div>
      <textarea id="report-note" rows="3" placeholder="Optional: was genau? (z. B. die richtige Antwort)">${esc(fb.note || '')}</textarea>
      <label class="check"><input type="checkbox" id="report-hide" ${st.d.hidden[id] ? 'checked' : ''}> Nicht mehr zeigen</label>
      <div class="row"><button class="btn ghost" data-sheet="close">Abbrechen</button><button class="btn primary" data-sheet="save">Speichern</button></div>`,
    e => {
      const pill = e.target.closest('[data-reason]');
      if (pill) { pill.classList.toggle('on'); return; }
      if (!e.target.closest('[data-sheet="save"]')) return;
      const reasons = [...document.querySelectorAll('[data-reason].on')].map(b => b.dataset.reason);
      const note = document.getElementById('report-note').value.trim();
      st.d.feedback[id] = { ...fb, reasons, note, ts: Date.now() };
      if (!reasons.length && !note && fb.vote === undefined) delete st.d.feedback[id];
      if (document.getElementById('report-hide').checked) st.d.hidden[id] = true; else delete st.d.hidden[id];
      st.save();
      closeSheet();
      toast('Danke! Feedback gespeichert.');
      onDone?.();
    });
}

// ---------- Dateien teilen ----------
export async function shareFile(name, text) {
  const file = new File([text], name, { type: 'application/json' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try { await navigator.share({ files: [file], title: name }); return; }
    catch (e) { if (e.name === 'AbortError') return; }
  }
  const url = URL.createObjectURL(file);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
}

// ---------- Aussprache ----------
export function speak(text) {
  const synth = window.speechSynthesis;
  if (!synth || !window.SpeechSynthesisUtterance) { toast('Sprachausgabe wird hier nicht unterstützt.'); return; }
  try {
    synth.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const lang = G.store.d.settings.en.accent || 'en-GB';
    u.lang = lang;
    const voices = synth.getVoices();
    const v = voices.find(v => v.lang === lang && /enhanced|premium/i.test(v.name)) || voices.find(v => v.lang === lang) || voices.find(v => v.lang.startsWith('en'));
    if (v) u.voice = v;
    u.rate = 0.92;
    synth.speak(u);
  } catch (e) { /* ignorieren */ }
}
export const sayBtn = text => `<button class="say" data-action="say" data-say="${esc(text)}" aria-label="Vorlesen">🔊</button>`;

// Fortschrittsbalken + Beenden-Knopf oben in einer Runde
export function sessionTop(i, total) {
  const p = Math.round((i / Math.max(1, total)) * 100);
  return `<div class="session-top">
      <button class="icon-btn" data-action="quit" aria-label="Beenden">✕</button>
      <div class="bar"><div style="width:${p}%"></div></div>
      <span class="count">${Math.min(i + 1, total)}/${total}</span>
    </div>`;
}

export function median(arr) {
  if (!arr.length) return 0;
  const s = [...arr].sort((a, b) => a - b), m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}
