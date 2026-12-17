// Speichert den Lernfortschritt lokal auf dem Gerät.
const KEY = 'allgemeinwissen.v1'; // bewusst unverändert, damit der Lernstand erhalten bleibt

export function todayKey(d = new Date()) {
  const y = d.getFullYear(), m = String(d.getMonth() + 1).padStart(2, '0'), dd = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dd}`;
}

const fresh = () => ({
  cards: {},      // Allgemeinwissen: id → Lernstand
  log: {},        // Tag → {n, c, new, en:{n,c,new}, ma:{n,c}}
  settings: {
    newPerDay: 10, weights: {},
    en: { newPerDay: 8, accent: 'en-GB', autoplay: false },
    ma: { perSession: 10, timer: true }
  },
  feedback: {},   // id → {vote, reasons, note, ts}
  hidden: {},     // id → true
  en: { cards: {}, custom: [], introSeen: false },
  ma: { skills: {} },
  created: Date.now()
});

const dayActive = l => !!(l && (l.n || l.en?.n || l.ma?.n));

class Store {
  constructor(d) {
    const f = fresh();
    this.d = Object.assign(f, d || {});
    this.d.settings = Object.assign(f.settings, this.d.settings || {});
    this.d.settings.en = Object.assign(fresh().settings.en, this.d.settings.en || {});
    this.d.settings.ma = Object.assign(fresh().settings.ma, this.d.settings.ma || {});
    this.d.en = Object.assign(fresh().en, this.d.en || {});
    this.d.ma = Object.assign(fresh().ma, this.d.ma || {});
  }
  static load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch (e) { /* leer */ }
    return new Store(d);
  }
  save() {
    try { localStorage.setItem(KEY, JSON.stringify(this.d)); }
    catch (e) { console.warn('Speichern fehlgeschlagen', e); }
  }
  ensureWeights(categories) {
    for (const c of categories) {
      if (this.d.settings.weights[c.id] === undefined) this.d.settings.weights[c.id] = c.weight;
    }
    this.save();
  }
  card(id) { return this.d.cards[id]; }
  setCard(id, c) { this.d.cards[id] = c; this.save(); }
  day(k = todayKey()) { return this.d.log[k] || (this.d.log[k] = { n: 0, c: 0, new: 0 }); }
  // Allgemeinwissen
  logAnswer(correct, isNew) {
    const l = this.day();
    l.n++; if (correct) l.c++; if (isNew) l.new++;
    this.save();
  }
  newToday() { return this.d.log[todayKey()]?.new || 0; }
  // Englisch / Rechnen
  logModule(mod, correct, isNew = false) {
    const l = this.day();
    const m = l[mod] || (l[mod] = { n: 0, c: 0, new: 0 });
    m.n++; if (correct) m.c++; if (isNew) m.new++;
    this.save();
  }
  moduleToday(mod) { return this.d.log[todayKey()]?.[mod] || { n: 0, c: 0, new: 0 }; }
  activeOn(k) { return dayActive(this.d.log[k]); }
  dayCount(k) { const l = this.d.log[k]; return l ? (l.n || 0) + (l.en?.n || 0) + (l.ma?.n || 0) : 0; }
  streak() {
    const d = new Date();
    if (!dayActive(this.d.log[todayKey(d)])) d.setDate(d.getDate() - 1);
    let n = 0;
    while (dayActive(this.d.log[todayKey(d)])) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  bestStreak() {
    const days = Object.keys(this.d.log).filter(k => dayActive(this.d.log[k])).sort();
    let best = 0, cur = 0, prev = null;
    for (const k of days) {
      const t = new Date(k + 'T12:00:00').getTime();
      cur = prev && Math.round((t - prev) / 86400000) === 1 ? cur + 1 : 1;
      best = Math.max(best, cur); prev = t;
    }
    return best;
  }
  exportJSON() {
    return JSON.stringify({ app: 'kopfsache', type: 'backup', v: 2, exported: new Date().toISOString(), data: this.d });
  }
  importJSON(text) {
    const o = JSON.parse(text);
    const d = o.data || o;
    if (!d || typeof d.cards !== 'object') throw new Error('Das ist keine gültige Sicherung.');
    this.d = new Store(d).d;
    this.save();
  }
  reset() { const s = this.d.settings, custom = this.d.en.custom; this.d = fresh(); this.d.settings = s; this.d.en.custom = custom; this.save(); }
}

export { Store };
