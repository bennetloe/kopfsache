// Tolerante Prüfung von Freitext-Antworten:
// ignoriert Groß-/Kleinschreibung, Akzente, Artikel, Satzzeichen
// und verzeiht kleine Tippfehler.

const ARTICLES = new Set(['der', 'die', 'das', 'den', 'dem', 'des', 'ein', 'eine', 'einen', 'einem', 'einer',
  'the', 'a', 'an', 'le', 'la', 'les']);
const NUMWORDS = {
  null: '0', eins: '1', zwei: '2', drei: '3', vier: '4', fuenf: '5', sechs: '6', sieben: '7', acht: '8',
  neun: '9', zehn: '10', elf: '11', zwoelf: '12', dreizehn: '13', vierzehn: '14', fuenfzehn: '15',
  sechzehn: '16', siebzehn: '17', achtzehn: '18', neunzehn: '19', zwanzig: '20'
};

export function normalize(s) {
  let t = String(s ?? '').toLowerCase().normalize('NFC');
  t = t.replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
  t = t.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  t = t.replace(/[\u2080-\u2089]/g, d => String(d.charCodeAt(0) - 0x2080));
  t = t.replace(/[\u00b2]/g, '2').replace(/[\u00b3]/g, '3');
  t = t.replace(/\b(\d{1,3})(?:\.(\d{3}))+\b/g, m => m.replace(/\./g, '')); // 1.000 → 1000
  t = t.replace(/(\d),(\d)/g, '$1.$2'); // 3,14 → 3.14
  t = t.replace(/(?<!\d)\.|\.(?!\d)/g, ' ');
  t = t.replace(/[^a-z0-9. ]+/g, ' ');
  return t.split(/\s+/).filter(Boolean).filter(w => !ARTICLES.has(w)).map(w => NUMWORDS[w] ?? w).join(' ');
}

function lev(a, b) {
  if (a === b) return 0;
  const m = a.length, n = b.length;
  if (!m) return n; if (!n) return m;
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const cur = [i];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

const allowed = len => (len <= 4 ? 0 : len <= 11 ? 1 : 2);

// Kleiner Tippfehler ja – aber Zahlen, kurze Wörter und der Anfangsbuchstabe müssen stimmen,
// damit z. B. „Vitamin C“ ≠ „Vitamin D“ und „Bundesrat“ ≠ „Bundestag“.
function fuzzy(v, inp) {
  const digits = x => (x.match(/\d+/g) || []).join(',');
  if (digits(v) !== digits(inp)) return false;
  if (v[0] !== inp[0]) return false;
  const tv = v.split(' '), ti = inp.split(' ');
  if (tv.length === ti.length) {
    return tv.every((a, i) => {
      const b = ti[i];
      if (a.length <= 4 || /\d/.test(a)) return a === b;
      return a[0] === b[0] && lev(a, b) <= allowed(a.length);
    });
  }
  const a = v.replace(/ /g, ''), b = inp.replace(/ /g, '');
  return a[a.length - 1] === b[b.length - 1] && lev(a, b) <= allowed(a.length);
}

/** Liefert {ok, exact} – exact=false bedeutet: mit kleinem Tippfehler akzeptiert. */
export function checkAnswer(input, candidates) {
  const inp = normalize(input);
  if (!inp) return { ok: false, exact: false };
  const variants = new Set();
  for (const c of candidates) {
    variants.add(normalize(c));
    const noParen = String(c).replace(/\s*\(.*?\)\s*/g, ' ');
    if (noParen !== c) variants.add(normalize(noParen));
    for (const m of String(c).matchAll(/\(([^)]+)\)/g)) variants.add(normalize(m[1]));
  }
  for (const v of variants) {
    if (!v) continue;
    if (v === inp || v.replace(/ /g, '') === inp.replace(/ /g, '')) return { ok: true, exact: true };
  }
  for (const v of variants) {
    if (v && fuzzy(v, inp)) return { ok: true, exact: false };
  }
  return { ok: false, exact: false };
}
