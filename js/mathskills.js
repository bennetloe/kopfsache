// Kopfrechen-Techniken: Erklärung + Aufgabengenerator (3 Stufen) + Lösungsweg je Aufgabe.
// Jede Aufgabe: { q: Text, a: Ergebnis, steps: [...], unit?, tol? (absolut) , rel? (relative Toleranz) }

const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const pick = a => a[Math.floor(Math.random() * a.length)];
const R = x => Math.round(x * 1e9) / 1e9;
export const f = x => Number(R(x)).toLocaleString('de-DE', { maximumFractionDigits: 6 });
const gcd = (a, b) => (b ? gcd(b, a % b) : Math.abs(a));
const ceilTo = (x, m) => Math.ceil(x / m) * m;
const nonRound = (a, b) => { let x; do { x = rnd(a, b); } while (x % 10 === 0); return x; };
const eur = x => `${Number(R(x)).toLocaleString('de-DE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} €`;

// Hilfsfunktion „Ergänzen“: von b in Sprüngen bis a
function hops(b, a, bases, disp) {
  let cur = b; const parts = [], steps = [];
  for (const m of bases) {
    const nxt = ceilTo(cur, m);
    if (nxt > cur && nxt <= a) { steps.push(`${disp(cur)} → ${disp(nxt)}: +${disp(nxt - cur)}`); parts.push(nxt - cur); cur = nxt; }
  }
  if (cur < a) { steps.push(`${disp(cur)} → ${disp(a)}: +${disp(a - cur)}`); parts.push(a - cur); }
  steps.push(`Zusammen: ${parts.map(disp).join(' + ')} = ${disp(a - b)}`);
  return steps;
}

export const GROUPS = [
  { id: 'grund', name: 'Plus & Minus' },
  { id: 'malgeteilt', name: 'Mal & Geteilt' },
  { id: 'komma', name: 'Kommazahlen' },
  { id: 'prozent', name: 'Brüche & Prozent' },
  { id: 'alltag', name: 'Alltag & Schätzen' }
];

export const SKILLS = [
  // ---------------- Plus & Minus ----------------
  {
    id: 'add', group: 'grund', title: 'Plus: runden und ausgleichen', t: [6, 9, 12],
    lesson: `<p>Statt mühsam mit Übertrag zu rechnen, <b>rundest du die zweite Zahl auf</b> und ziehst den Rest wieder ab.</p>
      <div class="worked"><b>47 + 38</b><br>38 ist 2 weniger als 40<br>47 + 40 = 87<br>87 − 2 = <b>85</b></div>
      <p>Funktioniert besonders gut, wenn eine Zahl auf 7, 8 oder 9 endet. Bei 296 rundest du auf 300.</p>`,
    tip: 'Auf den nächsten Zehner (oder Hunderter) runden, dann ausgleichen.',
    gen(l) {
      let a, b;
      if (l === 1) { a = nonRound(21, 79); b = rnd(1, 6) * 10 + pick([7, 8, 9]); }
      else if (l === 2) { a = nonRound(120, 899); b = rnd(2, 9) * 10 + pick([7, 8, 9]); }
      else { a = nonRound(120, 799); b = rnd(1, 6) * 100 + pick([96, 97, 98, 99]); }
      const up = ceilTo(b, l === 3 ? 100 : 10), d = up - b;
      return { q: `${f(a)} + ${f(b)}`, a: a + b, steps: [`${f(b)} ist ${d} weniger als ${f(up)}`, `${f(a)} + ${f(up)} = ${f(a + up)}`, `${f(a + up)} − ${d} = ${f(a + b)}`] };
    }
  },
  {
    id: 'sub', group: 'grund', title: 'Minus: ergänzen wie beim Wechselgeld', t: [7, 11, 15],
    lesson: `<p>Statt abzuziehen, <b>zählst du von der kleinen Zahl hoch</b> – in bequemen Sprüngen bis zum nächsten Zehner, Hunderter usw.</p>
      <div class="worked"><b>82 − 47</b><br>47 → 50: +3<br>50 → 82: +32<br>Zusammen: 3 + 32 = <b>35</b></div>
      <p>So zählen Kassierer das Wechselgeld ab. Ideal, wenn die Zahlen nah beieinander liegen.</p>`,
    tip: 'Von der kleineren Zahl in Sprüngen zur größeren hochzählen.',
    gen(l) {
      if (l === 1) { const b = nonRound(12, 58), a = Math.min(99, b + rnd(14, 40)); return { q: `${a} − ${b}`, a: a - b, steps: hops(b, a, [10], f) }; }
      if (l === 2) { const b = nonRound(112, 480), a = b + rnd(60, 420); return { q: `${f(a)} − ${f(b)}`, a: a - b, steps: hops(b, a, [10, 100], f) }; }
      const P = pick([2000, 5000, 10000]);
      let price; do { price = rnd(Math.round(P * 0.15 / 5), Math.round(P * 0.9 / 5)) * 5; } while (price % 100 === 0);
      return { q: `Du zahlst mit ${f(P / 100)} € für ${eur(price / 100)}. Rückgeld?`, a: (P - price) / 100, unit: '€', steps: hops(price, P, [10, 100, 1000], v => f(v / 100)) };
    }
  },
  // ---------------- Mal & Geteilt ----------------
  {
    id: 'mul', group: 'malgeteilt', title: 'Mal: zerlegen', t: [7, 11, 15],
    lesson: `<p>Zerlege die größere Zahl in Zehner und Einer, multipliziere einzeln und addiere.</p>
      <div class="worked"><b>7 × 46</b><br>7 × 40 = 280<br>7 × 6 = 42<br>280 + 42 = <b>322</b></div>
      <p>Bei 13 × 24 zerlegst du die 13: 10 × 24 + 3 × 24 = 240 + 72 = 312.</p>`,
    tip: 'Zehner und Einer getrennt malnehmen, dann addieren.',
    gen(l) {
      if (l === 1) { const a = rnd(3, 9), b = nonRound(12, 98), T = b - b % 10, O = b % 10; return { q: `${a} × ${b}`, a: a * b, steps: [`${a} × ${T} = ${f(a * T)}`, `${a} × ${O} = ${a * O}`, `${f(a * T)} + ${a * O} = ${f(a * b)}`] }; }
      if (l === 2) { const a = rnd(3, 9), b = nonRound(102, 989), H = b - b % 100, rest = b % 100; return { q: `${a} × ${f(b)}`, a: a * b, steps: [`${a} × ${H} = ${f(a * H)}`, `${a} × ${rest} = ${f(a * rest)}`, `${f(a * H)} + ${f(a * rest)} = ${f(a * b)}`] }; }
      const a = rnd(11, 19), b = nonRound(21, 99);
      return { q: `${a} × ${b}`, a: a * b, steps: [`${a} = 10 + ${a - 10}`, `10 × ${b} = ${f(10 * b)}`, `${a - 10} × ${b} = ${f((a - 10) * b)}`, `${f(10 * b)} + ${f((a - 10) * b)} = ${f(a * b)}`] };
    }
  },
  {
    id: 'mul5', group: 'malgeteilt', title: '× 5, × 25, × 50', t: [6, 9, 12],
    lesson: `<p>5, 25 und 50 sind „halbe“ Zahlen: <b>5 = 10 ÷ 2</b>, <b>25 = 100 ÷ 4</b>, <b>50 = 100 ÷ 2</b>.</p>
      <div class="worked"><b>36 × 25</b><br>36 × 100 = 3.600<br>÷ 4 (zweimal halbieren): 1.800 → <b>900</b></div>
      <div class="worked"><b>68 × 5</b><br>68 × 10 = 680<br>÷ 2 = <b>340</b></div>`,
    tip: '× 5 = × 10 ÷ 2 · × 25 = × 100 ÷ 4 · × 50 = × 100 ÷ 2',
    gen(l) {
      if (l === 1) { const n = nonRound(13, 98); return { q: `${n} × 5`, a: n * 5, steps: [`${n} × 10 = ${f(n * 10)}`, `${f(n * 10)} ÷ 2 = ${f(n * 5)}`] }; }
      if (l === 2) { const n = nonRound(6, 48); return { q: `${n} × 25`, a: n * 25, steps: [`${n} × 100 = ${f(n * 100)}`, `halbieren: ${f(n * 50)}`, `nochmal halbieren: ${f(n * 25)}`] }; }
      if (Math.random() < 0.5) { const n = nonRound(13, 99); return { q: `${n} × 50`, a: n * 50, steps: [`${n} × 100 = ${f(n * 100)}`, `${f(n * 100)} ÷ 2 = ${f(n * 50)}`] }; }
      const x = nonRound(12, 98) / 10; return { q: `${f(x)} × 5`, a: R(x * 5), steps: [`${f(x)} × 10 = ${f(x * 10)}`, `${f(x * 10)} ÷ 2 = ${f(x * 5)}`] };
    }
  },
  {
    id: 'dh', group: 'malgeteilt', title: 'Verdoppeln und halbieren', t: [7, 10, 14],
    lesson: `<p>Halbierst du den einen Faktor und verdoppelst den anderen, <b>bleibt das Ergebnis gleich</b> – oft wird die Aufgabe dadurch viel einfacher.</p>
      <div class="worked"><b>16 × 35</b><br>= 8 × 70<br>= <b>560</b></div>
      <p>Besonders stark, wenn ein Faktor auf 5 endet: Verdoppelt wird er zu einer runden Zahl.</p>`,
    tip: 'Einen Faktor halbieren, den anderen verdoppeln – so lange, bis es rund wird.',
    gen(l) {
      let a, b, steps = [];
      if (l === 3 && Math.random() < 0.4) {
        a = rnd(3, 9) + 0.5; b = 2 * rnd(6, 14);
        return { q: `${f(a)} × ${b}`, a: R(a * b), steps: [`${f(a)} verdoppeln, ${b} halbieren:`, `${f(a * 2)} × ${b / 2} = ${f(a * b)}`] };
      }
      if (l === 1) { a = 2 * rnd(6, 24); b = pick([15, 25, 35, 45]); }
      else if (l === 2) { a = 4 * rnd(3, 16); b = pick([15, 25, 35, 45, 55, 75]); }
      else { a = 2 * rnd(6, 30); b = pick([45, 55, 65, 75, 85, 95, 125]); }
      const q = `${a} × ${b}`, A = a, B = b;
      while (a % 2 === 0 && b % 10 !== 0) { steps.push(`${a} × ${b} = ${a / 2} × ${b * 2}`); a /= 2; b *= 2; }
      steps.push(`${a} × ${f(b)} = ${f(A * B)}`);
      return { q, a: A * B, steps };
    }
  },
  {
    id: 'm911', group: 'malgeteilt', title: '× 9, × 11, × 99 und Co.', t: [6, 9, 12],
    lesson: `<p>Zahlen knapp neben einer runden Zahl: <b>erst mit der runden Zahl rechnen, dann korrigieren</b>.</p>
      <div class="worked"><b>34 × 9</b> = 34 × 10 − 34 = 340 − 34 = <b>306</b></div>
      <div class="worked"><b>27 × 101</b> = 2.700 + 27 = <b>2.727</b></div>
      <p>Bonus für × 11 bei zweistelligen Zahlen: Ziffern auseinanderziehen, Summe in die Mitte – 43 × 11 = 4|7|3 = 473.</p>`,
    tip: '× 9 = × 10 − 1× · × 11 = × 10 + 1× · × 99 = × 100 − 1×',
    gen(l) {
      if (l === 1) { const n = nonRound(12, 89), m = pick([9, 11]), base = 10, s = m === 9 ? '−' : '+'; const a = n * m; return { q: `${n} × ${m}`, a, steps: [`${m} = 10 ${s} 1`, `${n} × 10 = ${f(n * 10)}`, `${f(n * 10)} ${s} ${n} = ${f(a)}`] }; }
      if (l === 2) { const n = nonRound(12, 89), m = pick([99, 101]), s = m === 99 ? '−' : '+'; const a = n * m; return { q: `${n} × ${m}`, a, steps: [`${m} = 100 ${s} 1`, `${n} × 100 = ${f(n * 100)}`, `${f(n * 100)} ${s} ${n} = ${f(a)}`] }; }
      const m = pick([19, 21, 29, 31, 49, 51]), n = nonRound(12, 49), base = Math.round(m / 10) * 10, s = m < base ? '−' : '+';
      return { q: `${n} × ${m}`, a: n * m, steps: [`${m} = ${base} ${s} 1`, `${n} × ${base} = ${f(n * base)}`, `${f(n * base)} ${s} ${n} = ${f(n * m)}`] };
    }
  },
  {
    id: 'div', group: 'malgeteilt', title: 'Geteilt: halbieren und zerlegen', t: [8, 12, 16],
    lesson: `<p><b>÷ 4 = zweimal halbieren</b>, ÷ 8 = dreimal halbieren.</p>
      <p>Bei anderen Teilern <b>zerlegst du die Zahl</b> in Teile, die sich gut teilen lassen:</p>
      <div class="worked"><b>252 ÷ 7</b><br>252 = 210 + 42<br>210 ÷ 7 = 30, 42 ÷ 7 = 6<br>→ <b>36</b></div>
      <p>Für schwierige Teiler hilft Erweitern: ÷ 25 = × 4 ÷ 100, ÷ 15 → beide Zahlen verdoppeln und durch 30 teilen.</p>`,
    tip: 'Halbieren, zerlegen oder den Teiler „bequem machen“.',
    gen(l) {
      if (l === 1) {
        const d = pick([4, 8]), q = rnd(13, 99), n = d * q; const steps = []; let x = n;
        for (let i = 0; i < (d === 4 ? 2 : 3); i++) { steps.push(`halbieren: ${f(x)} → ${f(x / 2)}`); x /= 2; }
        return { q: `${f(n)} ÷ ${d}`, a: q, steps };
      }
      if (l === 2) {
        const d = pick([3, 6, 7, 9]), q = nonRound(13, 99), n = d * q, big = d * (q - q % 10), rest = n - big;
        return { q: `${f(n)} ÷ ${d}`, a: q, steps: [`${f(n)} = ${f(big)} + ${rest}`, `${f(big)} ÷ ${d} = ${q - q % 10}`, `${rest} ÷ ${d} = ${q % 10}`, `Zusammen: ${q}`] };
      }
      const d = pick([12, 15, 16, 24, 25]), q = rnd(6, 39), n = d * q; let steps;
      if (d === 12) steps = [`12 = 4 × 3`, `zweimal halbieren: ${f(n / 2)} → ${f(n / 4)}`, `÷ 3 = ${q}`];
      else if (d === 15) steps = [`Beide verdoppeln: ${f(2 * n)} ÷ 30`, `${f(2 * n)} ÷ 30 = ${q}`];
      else if (d === 16) steps = [`viermal halbieren: ${f(n / 2)} → ${f(n / 4)} → ${f(n / 8)} → ${q}`];
      else if (d === 24) steps = [`24 = 8 × 3`, `dreimal halbieren: ${f(n / 2)} → ${f(n / 4)} → ${f(n / 8)}`, `÷ 3 = ${q}`];
      else steps = [`÷ 25 = × 4 ÷ 100`, `${f(n)} × 4 = ${f(4 * n)}`, `÷ 100 = ${q}`];
      return { q: `${f(n)} ÷ ${d}`, a: q, steps };
    }
  },
  {
    id: 'quad', group: 'malgeteilt', title: 'Quadratzahlen und Tricks', t: [6, 9, 14],
    lesson: `<p>Die Quadrate bis 20 lohnen sich auswendig. Dazu zwei Tricks:</p>
      <div class="worked"><b>Endet auf 5:</b> 35² → 3 × 4 = 12, hinten 25 → <b>1.225</b></div>
      <div class="worked"><b>Nahe an 50 oder 100:</b> 48² = (50 − 2)² = 2.500 − 200 + 4 = <b>2.304</b></div>
      <p>Die Formel dahinter: (a ± b)² = a² ± 2ab + b².</p>`,
    tip: '(a ± b)² = a² ± 2ab + b² · …5² = n × (n+1) | 25',
    gen(l) {
      if (l === 1) { const n = pick([11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 25]); const e = n - 10; return { q: `${n}²`, a: n * n, steps: n === 25 ? ['25² = 625 (auswendig lernen)'] : [`(10 + ${e})² = 100 + 2 · 10 · ${e} + ${e * e}`, `= 100 + ${20 * e} + ${e * e} = ${n * n}`] }; }
      if (l === 2) { const n = pick([15, 25, 35, 45, 55, 65, 75, 85, 95]), t = (n - 5) / 10; return { q: `${n}²`, a: n * n, steps: [`${t} × ${t + 1} = ${t * (t + 1)}`, `hinten 25 anhängen → ${f(n * n)}`] }; }
      const near100 = Math.random() < 0.5; const b = near100 ? 100 : 50;
      let n; do { n = b + rnd(-9, 9); } while (n === b);
      const d = n - b, s = d < 0 ? '−' : '+', ad = Math.abs(d);
      return { q: `${n}²`, a: n * n, steps: [`(${b} ${s} ${ad})² = ${f(b * b)} ${s} 2 · ${b} · ${ad} + ${ad * ad}`, `= ${f(b * b)} ${s} ${f(2 * b * ad)} + ${ad * ad} = ${f(n * n)}`] };
    }
  },
  // ---------------- Kommazahlen ----------------
  {
    id: 'shift', group: 'komma', title: 'Komma verschieben (× / ÷ 10, 100, 0,1 …)', t: [5, 8, 12],
    lesson: `<p>× 10 / 100 / 1000 → Komma 1 / 2 / 3 Stellen nach <b>rechts</b>. ÷ → nach <b>links</b>.</p>
      <p><b>× 0,1 ist dasselbe wie ÷ 10</b> und <b>÷ 0,1 ist dasselbe wie × 10</b>.</p>
      <div class="worked"><b>0,04 × 300</b><br>4 × 3 = 12<br>0,04 (2 Stellen nach links) und 300 (2 Stellen nach rechts) heben sich auf → <b>12</b></div>`,
    tip: '× 0,1 = ÷ 10 · ÷ 0,01 = × 100',
    gen(l) {
      if (l === 1) {
        const x = pick([rnd(11, 99) / 10, rnd(2, 9) / 10, rnd(12, 99), rnd(101, 999) / 100]), mul = Math.random() < 0.5, k = rnd(1, mul || x % 1 === 0 ? 3 : 2), m = 10 ** k;
        const a = R(mul ? x * m : x / m);
        return { q: `${f(x)} ${mul ? '×' : '÷'} ${f(m)}`, a, steps: [`${mul ? '×' : '÷'} ${f(m)} → Komma ${k} Stelle${k > 1 ? 'n' : ''} nach ${mul ? 'rechts' : 'links'}`, `= ${f(a)}`] };
      }
      if (l === 2) {
        const x = pick([rnd(11, 99) / 10, rnd(12, 99), rnd(2, 9)]), k = rnd(1, 2), m = 10 ** -k, mul = Math.random() < 0.5;
        const a = R(mul ? x * m : x / m);
        return { q: `${f(x)} ${mul ? '×' : '÷'} ${f(m)}`, a, steps: [`${mul ? '×' : '÷'} ${f(m)} ist dasselbe wie ${mul ? '÷' : '×'} ${f(10 ** k)}`, `→ Komma ${k} Stelle${k > 1 ? 'n' : ''} nach ${mul ? 'links' : 'rechts'}: ${f(a)}`] };
      }
      if (Math.random() < 0.5) {
        const A = rnd(2, 9), ea = pick([-2, -1]), B = rnd(2, 9), eb = pick([1, 2, 3]);
        const x = R(A * 10 ** ea), y = R(B * 10 ** eb), a = R(A * B * 10 ** (ea + eb));
        return { q: `${f(x)} × ${f(y)}`, a, steps: [`Ohne Nullen und Komma: ${A} × ${B} = ${A * B}`, `Komma: ${-ea} Stelle${-ea > 1 ? 'n' : ''} nach links, ${eb} nach rechts → insgesamt ${ea + eb > 0 ? ea + eb + ' nach rechts' : ea + eb < 0 ? -(ea + eb) + ' nach links' : 'gleicht sich aus'}`, `= ${f(a)}`] };
      }
      const B = rnd(2, 9), k = rnd(1, 2), y = R(B * 10 ** -k), q = rnd(2, 9), x = B * q;
      const a = R(x / y);
      return { q: `${f(x)} ÷ ${f(y)}`, a, steps: [`${f(x)} ÷ ${B} = ${q}`, `÷ ${f(y)} statt ÷ ${B} → Ergebnis ${f(10 ** k)}-mal so groß`, `= ${f(a)}`] };
    }
  },
  {
    id: 'kmul', group: 'komma', title: 'Kommazahlen malnehmen', t: [7, 10, 14],
    lesson: `<p>Rechne erst <b>ohne Komma</b>, dann zählst du die <b>Nachkommastellen beider Zahlen zusammen</b> und setzt das Komma.</p>
      <div class="worked"><b>0,3 × 0,4</b><br>3 × 4 = 12<br>1 + 1 = 2 Nachkommastellen → <b>0,12</b></div>
      <div class="worked"><b>2,4 × 0,05</b><br>24 × 5 = 120<br>1 + 2 = 3 Stellen → 0,120 = <b>0,12</b></div>
      <p>Kontrolle per Überschlag: 2,4 × 0,05 ist „gut 2 × ein Zwanzigstel“, also etwa 0,1. Passt.</p>`,
    tip: 'Ohne Komma rechnen, Nachkommastellen addieren.',
    gen(l) {
      let X, p, Y, q;
      if (l === 1) { X = rnd(2, 9); p = 1; Y = rnd(2, 9); q = 0; }
      else if (l === 2) { if (Math.random() < 0.5) { X = rnd(2, 9); p = 1; Y = rnd(2, 9); q = 1; } else { X = nonRound(11, 25); p = 1; Y = rnd(2, 9); q = 1; } }
      else { if (Math.random() < 0.5) { X = nonRound(11, 48); p = 1; Y = rnd(2, 9); q = 2; } else { X = rnd(2, 9); p = 2; Y = nonRound(11, 30); q = 1; } }
      const x = X / 10 ** p, y = Y / 10 ** q, a = R(X * Y / 10 ** (p + q));
      return { q: `${f(x)} × ${f(y)}`, a, steps: [`Ohne Komma: ${X} × ${Y} = ${X * Y}`, `Nachkommastellen: ${p} + ${q} = ${p + q}`, `→ ${f(a)}`] };
    }
  },
  {
    id: 'kdiv', group: 'komma', title: 'Durch Kommazahlen teilen', t: [8, 12, 16],
    lesson: `<p>Verschiebe das Komma <b>in beiden Zahlen gleich weit</b>, bis der Teiler eine ganze Zahl ist. Das Ergebnis ändert sich dadurch nicht.</p>
      <div class="worked"><b>4,8 ÷ 0,6</b><br>beide × 10: 48 ÷ 6 = <b>8</b></div>
      <div class="worked"><b>7,2 ÷ 0,08</b><br>beide × 100: 720 ÷ 8 = <b>90</b></div>
      <p>Faustregel: Teilst du durch eine Zahl kleiner als 1, wird das Ergebnis <b>größer</b>.</p>`,
    tip: 'Komma in beiden Zahlen gleich weit verschieben, bis der Teiler ganz ist.',
    gen(l) {
      if (l === 1) { const d = rnd(2, 9), k = rnd(2, 12), x = d * k / 10; return { q: `${f(x)} ÷ ${f(d / 10)}`, a: k, steps: [`Beide × 10: ${f(d * k)} ÷ ${d}`, `= ${k}`] }; }
      if (l === 2) { const d = rnd(2, 9), k = rnd(2, 12) * pick([1, 10]), x = R(d * k / 100); return { q: `${f(x)} ÷ ${f(d / 100)}`, a: k, steps: [`Beide × 100: ${f(d * k)} ÷ ${d}`, `= ${f(k)}`] }; }
      const d = pick([2, 4, 6, 8]), k = pick([3, 5, 7, 9, 11, 13, 15]), x = R(d * k / 20), a = k / 2;
      return { q: `${f(x)} ÷ ${f(d / 10)}`, a, steps: [`Beide × 10: ${f(d * k / 2)} ÷ ${d}`, `= ${f(a)}`] };
    }
  },
  {
    id: 'halfq', group: 'komma', title: '× 0,5 · × 0,25 · × 1,5', t: [6, 9, 12],
    lesson: `<p>Manche Kommazahlen sind verkleidete Brüche:</p>
      <ul><li><b>× 0,5</b> = halbieren, <b>÷ 0,5</b> = verdoppeln</li>
      <li><b>× 0,25</b> = vierteln, <b>÷ 0,25</b> = × 4</li>
      <li><b>× 0,75</b> = ¾ davon, <b>× 1,5</b> = Zahl + Hälfte</li>
      <li><b>× 2,5</b> = × 10 ÷ 4</li></ul>
      <div class="worked"><b>36 × 1,5</b> = 36 + 18 = <b>54</b></div>`,
    tip: '0,5 = ½ · 0,25 = ¼ · 0,75 = ¾ · 1,5 = 1 + ½',
    gen(l) {
      if (l === 1) {
        const n = rnd(12, 98);
        return Math.random() < 0.5 ? { q: `${n} × 0,5`, a: n / 2, steps: [`× 0,5 = halbieren`, `${n} ÷ 2 = ${f(n / 2)}`] }
          : { q: `${n} ÷ 0,5`, a: n * 2, steps: [`÷ 0,5 = verdoppeln`, `${n} × 2 = ${f(n * 2)}`] };
      }
      if (l === 2) {
        const k = rnd(3, 30), n = 4 * k, v = rnd(0, 2);
        if (v === 0) return { q: `${n} × 0,25`, a: k, steps: [`× 0,25 = vierteln (zweimal halbieren)`, `${n} → ${n / 2} → ${k}`] };
        if (v === 1) { const m = rnd(6, 45); return { q: `${m} ÷ 0,25`, a: m * 4, steps: [`÷ 0,25 = × 4`, `${m} × 4 = ${m * 4}`] }; }
        return { q: `${n} × 0,75`, a: 3 * k, steps: [`0,75 = ¾`, `¼ von ${n} = ${k}`, `× 3 = ${3 * k}`] };
      }
      const v = rnd(0, 2);
      if (v === 0) { const n = 2 * rnd(6, 49); return { q: `${n} × 1,5`, a: n * 1.5, steps: [`× 1,5 = Zahl + Hälfte`, `${n} + ${n / 2} = ${f(n * 1.5)}`] }; }
      if (v === 1) { const n = 2 * rnd(4, 40); return { q: `${n} × 2,5`, a: n * 2.5, steps: [`× 2,5 = × 10 ÷ 4`, `${n} × 10 = ${n * 10}`, `÷ 4 = ${f(n * 2.5)}`] }; }
      const n = 3 * rnd(4, 40); return { q: `${n} ÷ 1,5`, a: n / 1.5, steps: [`÷ 1,5 = × 2 ÷ 3`, `${n} × 2 = ${2 * n}`, `÷ 3 = ${f(n / 1.5)}`] };
    }
  },
  // ---------------- Brüche & Prozent ----------------
  {
    id: 'bp', group: 'prozent', title: 'Brüche ↔ Prozent ↔ Dezimal', t: [5, 8, 12],
    lesson: `<p>Diese Paare solltest du ohne Nachdenken kennen:</p>
      <table class="mini-table"><tr><td>½</td><td>50 %</td><td>0,5</td></tr><tr><td>¼</td><td>25 %</td><td>0,25</td></tr><tr><td>⅕</td><td>20 %</td><td>0,2</td></tr>
      <tr><td>⅛</td><td>12,5 %</td><td>0,125</td></tr><tr><td>⅓</td><td>33,3 %</td><td>0,333…</td></tr><tr><td>⅒</td><td>10 %</td><td>0,1</td></tr><tr><td>1/20</td><td>5 %</td><td>0,05</td></tr></table>
      <p>Alles andere leitest du davon ab: <b>3/8</b> = 3 × 12,5 % = <b>37,5 %</b>.</p>`,
    tip: '⅛ = 12,5 % · ⅕ = 20 % · ⅓ ≈ 33,3 %',
    gen(l) {
      const H = { 2: '½ = 50 %', 4: '¼ = 25 %', 5: '⅕ = 20 %', 10: '⅒ = 10 %', 20: '1/20 = 5 %', 50: '1/50 = 2 %', 8: '⅛ = 12,5 %', 3: '⅓ ≈ 33,3 %', 6: '⅙ ≈ 16,7 %', 25: '1/25 = 4 %', 40: '1/40 = 2,5 %' };
      if (l <= 2) {
        const pool = l === 1 ? [[1, 2], [1, 4], [3, 4], [1, 5], [2, 5], [3, 5], [4, 5], [1, 10], [3, 10], [7, 10], [1, 20]]
          : [[1, 8], [3, 8], [5, 8], [7, 8], [1, 3], [2, 3], [1, 6], [1, 40], [3, 20], [1, 25], [7, 20], [9, 25]];
        const [n, d] = pick(pool), a = R(100 * n / d), rep = 100 % d !== 0 && ![8, 40].includes(d);
        const unit = d === 8 ? 12.5 : d === 40 ? 2.5 : 100 / d;
        const steps = [`Basis: ${H[d]}`];
        if (n > 1) steps.push(`${n} × ${f(R(unit))} % = ${f(a)} %${rep ? ' (gerundet)' : ''}`);
        return { q: `Wie viel Prozent sind ${n}/${d}?`, a, unit: '%', tol: rep ? 0.15 : 0, steps };
      }
      const pool = [[1, 8, '⅛ = 0,125'], [3, 8, '⅛ = 0,125 → × 3'], [5, 8, '⅛ = 0,125 → × 5'], [7, 8, '⅛ = 0,125 → × 7'], [1, 16, '1/16 = halbes Achtel = 0,0625'], [3, 16, '1/16 = 0,0625 → × 3'],
        [2, 3, '⅓ = 0,333… → × 2'], [5, 6, '⅙ = 0,1666… → × 5'], [1, 9, '1/9 = 0,111…'], [4, 9, '1/9 = 0,111… → × 4'], [1, 12, '1/12 = ⅓ ÷ 4 = 0,0833…'], [3, 40, '3/40 = ¾ ÷ 10'], [7, 25, '7/25 = 28/100']];
      const [n, d, h] = pick(pool), a = n / d, rep = ![8, 16, 40, 25].includes(d);
      return { q: `${n}/${d} als Dezimalzahl?`, a: R(a), tol: rep ? 0.006 : 0, steps: [h, `= ${f(Math.round(a * 10000) / 10000)}${rep ? '…' : ''}`] };
    }
  },
  {
    id: 'p10', group: 'prozent', title: 'Prozent mit 10 % und 1 % als Bausteinen', t: [7, 11, 16],
    lesson: `<p><b>10 %</b> = Komma eine Stelle nach links. <b>1 %</b> = zwei Stellen nach links. Daraus baust du jeden Prozentsatz zusammen.</p>
      <div class="worked"><b>23 % von 80</b><br>10 % = 8 → 20 % = 16<br>1 % = 0,8 → 3 % = 2,4<br>16 + 2,4 = <b>18,4</b></div>
      <p>5 % ist die Hälfte von 10 %. 15 % = 10 % + 5 %.</p>`,
    tip: '10 %: Komma 1 nach links · 1 %: Komma 2 nach links · dann zusammenbauen',
    gen(l) {
      let p, n;
      if (l === 1) { p = pick([10, 20, 30, 40, 5, 1, 2]); n = p === 5 ? 20 * rnd(2, 40) : p <= 2 ? pick([100 * rnd(2, 9), 10 * rnd(12, 90)]) : 10 * rnd(2, 90); }
      else if (l === 2) { p = pick([15, 35, 45, 12, 3, 4, 6, 11, 25]); n = 20 * rnd(2, 25); }
      else { do { p = rnd(11, 49); } while (p % 5 === 0); n = 10 * rnd(3, 60); }
      const a = R(p * n / 100), ten = n / 10, one = n / 100, tens = p - p % 10, ones = p % 10;
      const steps = [`10 % von ${f(n)} = ${f(ten)}`], parts = [];
      if (tens === 10) parts.push(ten);
      else if (tens > 10) { steps.push(`${tens} % = ${tens / 10} × ${f(ten)} = ${f(R(ten * tens / 10))}`); parts.push(R(ten * tens / 10)); }
      if (ones === 5) { steps.push(`5 % = Hälfte von 10 % = ${f(ten / 2)}`); parts.push(ten / 2); }
      else if (ones > 0) { steps.push(`1 % = ${f(one)}` + (ones > 1 ? ` → ${ones} % = ${f(R(one * ones))}` : '')); parts.push(R(one * ones)); }
      steps.push(parts.length > 1 ? `Zusammen: ${parts.map(f).join(' + ')} = ${f(a)}` : `→ ${f(a)}`);
      return { q: `${p} % von ${f(n)}`, a, steps };
    }
  },
  {
    id: 'pfrac', group: 'prozent', title: 'Prozent als Bruch rechnen', t: [6, 9, 12],
    lesson: `<p>Viele Prozentsätze sind einfache Brüche – dann teilst du einfach:</p>
      <div class="worked"><b>25 % von 64</b> = ¼ von 64 = <b>16</b></div>
      <div class="worked"><b>75 % von 36</b> = ¾ → 36 ÷ 4 = 9 → × 3 = <b>27</b></div>
      <div class="worked"><b>12,5 % von 48</b> = ⅛ → 48 ÷ 8 = <b>6</b></div>`,
    tip: '50 % = ½ · 25 % = ¼ · 20 % = ⅕ · 12,5 % = ⅛ · 33⅓ % = ⅓',
    gen(l) {
      const pools = {
        1: [['50 %', 1, 2], ['25 %', 1, 4], ['75 %', 3, 4], ['20 %', 1, 5], ['10 %', 1, 10]],
        2: [['12,5 %', 1, 8], ['40 %', 2, 5], ['60 %', 3, 5], ['80 %', 4, 5], ['33⅓ %', 1, 3]],
        3: [['37,5 %', 3, 8], ['62,5 %', 5, 8], ['87,5 %', 7, 8], ['66⅔ %', 2, 3], ['150 %', 3, 2], ['16⅔ %', 1, 6]]
      };
      const [lab, num, den] = pick(pools[l]), n = den * rnd(3, l === 1 ? 40 : 25), a = n * num / den;
      const steps = [`${lab} = ${num}/${den}`, `${f(n)} ÷ ${den} = ${f(n / den)}`];
      if (num > 1) steps.push(`× ${num} = ${f(a)}`);
      return { q: `${lab} von ${f(n)}`, a, steps };
    }
  },
  {
    id: 'ptausch', group: 'prozent', title: 'Prozent-Tausch-Trick', t: [6, 9, 12],
    lesson: `<p><b>x % von y = y % von x</b>. Tausch die Zahlen, wenn es dadurch leichter wird.</p>
      <div class="worked"><b>8 % von 50</b> = 50 % von 8 = <b>4</b></div>
      <div class="worked"><b>36 % von 25</b> = 25 % von 36 = ¼ von 36 = <b>9</b></div>
      <p>Warum? Beides ist x · y ÷ 100.</p>`,
    tip: 'x % von y = y % von x',
    gen(l) {
      let n, p, how;
      if (l === 1) { n = pick([50, 25]); p = n === 50 ? 2 * rnd(2, 49) : 4 * rnd(2, 24); how = n === 50 ? 'Hälfte' : 'ein Viertel'; }
      else if (l === 2) { n = pick([20, 200, 10]); p = n === 20 ? 5 * rnd(2, 19) : rnd(4, 49); how = n === 20 ? 'ein Fünftel' : n === 200 ? 'das Doppelte' : 'ein Zehntel'; }
      else { n = pick([75, 150, 40]); p = n === 40 ? 5 * rnd(2, 19) : 4 * rnd(2, 24); how = n === 75 ? 'drei Viertel' : n === 150 ? 'das Anderthalbfache' : 'zwei Fünftel'; }
      const a = R(p * n / 100);
      return { q: `${p} % von ${n}`, a, steps: [`${p} % von ${n} = ${n} % von ${p}`, `${n} % = ${how}`, `→ ${f(a)}`] };
    }
  },
  {
    id: 'psatz', group: 'prozent', title: 'Wie viel Prozent sind …?', t: [7, 11, 15],
    lesson: `<p>Schreib es als Bruch, <b>kürze</b> und übersetze den Bruch in Prozent.</p>
      <div class="worked"><b>18 von 72</b><br>18/72 = 1/4 = <b>25 %</b></div>
      <div class="worked"><b>27 von 60</b><br>27/60 = 9/20 = 45/100 = <b>45 %</b></div>
      <p>Tipp: Auf den Nenner 100 erweitern, wenn es geht.</p>`,
    tip: 'Bruch bilden → kürzen → in Prozent übersetzen',
    gen(l) {
      let p, B;
      if (l === 1) { p = pick([10, 20, 25, 50, 75, 5]); B = 20 * rnd(1, 20); }
      else if (l === 2) { p = pick([15, 35, 45, 60, 40, 30, 70, 80, 65]); B = 20 * rnd(1, 20); }
      else { p = pick([12.5, 37.5, 62.5, 2.5, 7.5, 120, 140, 150, 87.5]); B = 40 * rnd(1, 10); }
      const part = R(B * p / 100), g = gcd(Math.round(part * 10), B * 10), num = Math.round(part * 10) / g, den = B * 10 / g;
      return { q: `Wie viel Prozent sind ${f(part)} von ${f(B)}?`, a: p, unit: '%', steps: [`${f(part)}/${f(B)} = ${num}/${den}`, `= ${f(p)} %`] };
    }
  },
  // ---------------- Alltag ----------------
  {
    id: 'paufab', group: 'alltag', title: 'Rabatt und Mehrwertsteuer', t: [8, 12, 16],
    lesson: `<p><b>Rabatt:</b> Rechne den Abzug aus – oder direkt den Rest: −25 % heißt „¾ zahlen“.</p>
      <div class="worked"><b>80 € − 25 %</b> = ¾ von 80 = <b>60 €</b></div>
      <p><b>+19 % MwSt.:</b> 19 % = 20 % − 1 %.</p>
      <div class="worked"><b>40 € + 19 %</b><br>20 % = 8, 1 % = 0,40 → 19 % = 7,60<br>40 + 7,60 = <b>47,60 €</b></div>
      <p><b>Rückwärts:</b> Nach 20 % Rabatt kostet etwas 64 € → 64 € sind 80 % = ⅘ → 64 ÷ 4 × 5 = <b>80 €</b>.</p>`,
    tip: '−20 % = × 0,8 · +19 % = +20 % − 1 % · rückwärts: durch den Anteil teilen',
    gen(l) {
      if (l === 1) {
        const p = pick([10, 20, 25, 50, 30]), n = 20 * rnd(1, 15), disc = n * p / 100, a = n - disc;
        return { q: `${f(n)} € mit ${p} % Rabatt – neuer Preis?`, a, unit: '€', steps: [`${p} % von ${f(n)} = ${f(disc)}`, `${f(n)} − ${f(disc)} = ${f(a)} €`] };
      }
      if (l === 2) {
        if (Math.random() < 0.7) {
          const n = pick([10 * rnd(1, 30), 5 * rnd(3, 39)]), a = R(n * 1.19);
          return { q: `${f(n)} € netto + 19 % MwSt. – brutto?`, a, unit: '€', steps: [`20 % = ${f(n / 5)}`, `1 % = ${f(n / 100)}`, `19 % = ${f(n / 5)} − ${f(n / 100)} = ${f(R(n * 0.19))}`, `${f(n)} + ${f(R(n * 0.19))} = ${eur(a)}`] };
        }
        const p = pick([15, 5]), n = 20 * rnd(2, 20), up = R(n * p / 100), a = n + up;
        return { q: `Preis ${f(n)} € steigt um ${p} %. Neuer Preis?`, a, unit: '€', steps: p === 15 ? [`10 % = ${f(n / 10)}, 5 % = ${f(n / 20)}`, `15 % = ${f(up)}`, `${f(n)} + ${f(up)} = ${f(a)} €`] : [`5 % = Hälfte von 10 % = ${f(up)}`, `${f(n)} + ${f(up)} = ${f(a)} €`] };
      }
      if (Math.random() < 0.65) {
        const p = pick([20, 25, 50, 10]), share = { 20: [4, 5], 25: [3, 4], 50: [1, 2], 10: [9, 10] }[p];
        const orig = share[1] * rnd(2, 30) * (p === 10 ? 1 : 1), nw = orig * share[0] / share[1];
        return { q: `Nach ${p} % Rabatt kostet etwas ${f(nw)} €. Wie viel war es vorher?`, a: orig, unit: '€', steps: [`${f(nw)} € sind ${100 - p} % = ${share[0]}/${share[1]} des alten Preises`, `${f(nw)} ÷ ${share[0]} = ${f(nw / share[0])}`, `× ${share[1]} = ${f(orig)} €`] };
      }
      const k = pick([0.5, 1, 2, 3, 5, 10]), br = R(119 * k);
      return { q: `${eur(br)} brutto inkl. 19 % MwSt. – netto?`, a: 100 * k, unit: '€', steps: [`Brutto = 119 %`, `1 % = ${f(br)} ÷ 119 = ${f(k)}`, `Netto = 100 % = ${f(100 * k)} €`] };
    }
  },
  {
    id: 'veraend', group: 'alltag', title: 'Prozentuale Veränderung', t: [8, 12, 15],
    lesson: `<p><b>Veränderung in % = Differenz ÷ Ausgangswert</b>.</p>
      <div class="worked"><b>Von 80 auf 92</b><br>Differenz 12 → 12/80 = 15/100 = <b>15 %</b> mehr</div>
      <p><b>Achtung Falle:</b> +50 % und danach −50 % ergibt <b>nicht</b> den Ausgangswert: 100 → 150 → 75. Prozente beziehen sich immer auf den <i>aktuellen</i> Wert.</p>`,
    tip: 'Differenz ÷ alter Wert · Prozente beziehen sich auf den aktuellen Wert',
    gen(l) {
      if (l === 3 && Math.random() < 0.55) {
        return pick([
          { q: 'Ein Preis steigt um 50 % und fällt danach um 50 %. Wie viel Prozent des Anfangspreises sind es jetzt?', a: 75, unit: '%', steps: ['1,5 × 0,5 = 0,75', '→ 75 %'] },
          { q: 'Ein Preis steigt um 20 % und fällt danach um 20 %. Wie viel Prozent des Anfangspreises sind es jetzt?', a: 96, unit: '%', steps: ['1,2 × 0,8 = 0,96', '→ 96 %'] },
          { q: 'Zweimal hintereinander +10 %. Um wie viel Prozent ist der Wert insgesamt gestiegen?', a: 21, unit: '%', steps: ['1,1 × 1,1 = 1,21', '→ +21 % (nicht 20 %)'] },
          { q: 'Eine Aktie fällt um 20 %. Um wie viel Prozent muss sie steigen, um wieder beim Ausgangswert zu sein?', a: 25, unit: '%', steps: ['100 → 80', 'Von 80 zurück auf 100: +20 von 80 = ¼', '→ 25 %'] },
          { q: 'Ein Wert halbiert sich. Um wie viel Prozent muss er danach steigen, um wieder beim Ausgangswert zu sein?', a: 100, unit: '%', steps: ['100 → 50', 'Von 50 auf 100 = verdoppeln', '→ +100 %'] },
          { q: 'Ein Preis sinkt um 25 %. Um wie viel Prozent muss er steigen, um den alten Preis zu erreichen? (gerundet)', a: 33.33, tol: 0.5, unit: '%', steps: ['100 → 75', 'Von 75 auf 100: +25 von 75 = ⅓', '→ ≈ 33,3 %'] }
        ]);
      }
      const pool = l === 1 ? [[10, [20, 40, 50, 80, 200, 400, 300]], [20, [20, 40, 50, 80, 200, 400]], [25, [20, 40, 80, 200, 400]], [50, [20, 40, 50, 80, 200]]]
        : [[5, [40, 80, 200, 400, 120, 160]], [15, [40, 80, 200, 400, 120, 160]], [30, [40, 80, 200, 120, 50]], [40, [40, 80, 200, 50, 120]], [75, [40, 80, 200, 120, 160]], [12.5, [40, 80, 160, 200]]];
      const [p, bases] = pick(pool), B = pick(bases), up = Math.random() < 0.5, d = R(B * p / 100), N = up ? B + d : B - d;
      return { q: `Von ${f(B)} auf ${f(N)}: um wie viel Prozent ${up ? 'gestiegen' : 'gesunken'}?`, a: p, unit: '%', steps: [`Differenz: ${f(d)}`, `${f(d)} von ${f(B)} = ${f(d / B)}`, `= ${f(p)} %`] };
    }
  },
  {
    id: 'dreisatz', group: 'alltag', title: 'Dreisatz im Alltag', t: [9, 13, 18],
    lesson: `<p>Rechne erst auf <b>eine bequeme Einheit</b> runter, dann wieder hoch.</p>
      <div class="worked"><b>3 Brötchen kosten 1,50 €. Was kosten 7?</b><br>1 Brötchen = 0,50 €<br>7 × 0,50 = <b>3,50 €</b></div>
      <div class="worked"><b>4 kg kosten 10 €. Was kosten 6 kg?</b><br>2 kg = 5 € (gemeinsamer Teiler 2)<br>6 kg = 3 × 5 = <b>15 €</b></div>`,
    tip: 'Auf eine bequeme Einheit runterrechnen, dann hoch.',
    gen(l) {
      if (l === 1) {
        const [pl, sg] = pick([['Brötchen', 'Brötchen'], ['Äpfel', 'Apfel'], ['Hefte', 'Heft'], ['Kugeln Eis', 'Kugel']]);
        const u = 10 * rnd(2, 30), a = rnd(2, 6); let b; do { b = rnd(2, 12); } while (b === a);
        return { q: `${a} ${pl} kosten ${eur(u * a / 100)}. Was kosten ${b}?`, a: u * b / 100, unit: '€', steps: [`1 ${sg} = ${eur(u * a / 100)} ÷ ${a} = ${eur(u / 100)}`, `${b} × ${eur(u / 100)} = ${eur(u * b / 100)}`] };
      }
      if (l === 2) {
        const pairs = [[4, 6], [6, 9], [8, 12], [4, 10], [6, 15], [9, 12], [8, 10], [12, 18], [6, 4], [10, 4]];
        const [a, b] = pick(pairs), g = gcd(a, b), u = 10 * rnd(5, 60);
        const pa = u * a / 100, pg = u * g / 100, pb = u * b / 100;
        return { q: `${a} kg kosten ${eur(pa)}. Was kosten ${b} kg?`, a: R(pb), unit: '€', steps: [`${g} kg = ${eur(pa)} ÷ ${a / g} = ${eur(pg)}`, `${b} kg = ${b / g} × ${eur(pg)} = ${eur(pb)}`] };
      }
      const v = pick([60, 75, 80, 90, 100, 120]);
      const tStr = m => m % 60 === 0 ? `${m / 60} Stunde${m === 60 ? '' : 'n'}` : m > 60 && m % 30 === 0 ? `${f(m / 60)} Stunden` : `${m} Minuten`;
      if (Math.random() < 0.5) {
        const ts = [15, 20, 30, 40, 45, 90, 120, 150].filter(t => (v * t) % 60 === 0);
        const t1 = pick(ts); let t2; do { t2 = pick(ts); } while (t2 === t1);
        const d1 = v * t1 / 60, d2 = v * t2 / 60;
        return { q: `Du fährst ${f(d1)} km in ${tStr(t1)}. Wie weit kommst du im gleichen Tempo in ${tStr(t2)}?`, a: d2, unit: 'km', steps: [`Tempo: ${f(d1)} km in ${t1} min = ${v} km/h`, `${tStr(t2)} = ${t2} min → ${v} × ${t2}/60 = ${f(d2)} km`] };
      }
      const ms = [20, 30, 40, 45, 60, 80, 90].filter(m => (v * m) % 60 === 0), m = pick(ms), d = v * m / 60;
      return { q: `Wie viele Minuten brauchst du für ${f(d)} km bei ${v} km/h?`, a: m, unit: 'min', steps: [`${v} km/h = ${f(v / 60)} km pro Minute`, `${f(d)} ÷ ${f(v / 60)} = ${m} Minuten`] };
    }
  },
  {
    id: 'zeit', group: 'alltag', title: 'Zeit und Tempo umrechnen', t: [6, 9, 12],
    lesson: `<p><b>Stunden mit Komma</b> sind keine Minuten! 1,5 h = 1 h 30 min, 0,25 h = 15 min, 0,1 h = 6 min.</p>
      <div class="worked"><b>2,75 h</b> = 2 h + ¾ h = 120 + 45 = <b>165 min</b></div>
      <p><b>km/h ↔ m/s:</b> ÷ 3,6 bzw. × 3,6. Merke: 36 km/h = 10 m/s.</p>`,
    tip: '0,25 h = 15 min · 0,1 h = 6 min · km/h ÷ 3,6 = m/s',
    gen(l) {
      if (l === 1) { const h = pick([0.25, 0.5, 0.75, 1.25, 1.5, 1.75, 2.5, 3.25, 2.75, 0.1, 0.2]), w = Math.floor(h), fr = R(h - w); return { q: `${f(h)} Stunden = ? Minuten`, a: R(h * 60), unit: 'min', steps: [w ? `${w} h = ${w * 60} min` : '', `${f(fr)} h = ${f(R(fr * 60))} min`, `= ${f(R(h * 60))} min`].filter(Boolean) }; }
      if (l === 2) { const m = pick([15, 30, 45, 75, 90, 105, 135, 150, 6, 12, 18, 36, 165]), w = Math.floor(m / 60), r = m % 60; return { q: `${m} Minuten = ? Stunden`, a: R(m / 60), unit: 'h', steps: [`${m} min = ${w} h + ${r} min`, `${r} min = ${f(R(r / 60))} h`, `= ${f(R(m / 60))} h`] }; }
      if (Math.random() < 0.5) { const v = 18 * rnd(1, 7); return { q: `${v} km/h = ? m/s`, a: v / 3.6, unit: 'm/s', steps: [`÷ 3,6`, `${v} ÷ 3,6 = ${f(v / 3.6)} (Merkhilfe: 36 km/h = 10 m/s)`] }; }
      const v = 5 * rnd(1, 8); return { q: `${v} m/s = ? km/h`, a: R(v * 3.6), unit: 'km/h', steps: [`× 3,6`, `${v} × 3,6 = ${f(R(v * 3.6))}`] };
    }
  },
  {
    id: 'ueberschlag', group: 'alltag', title: 'Überschlagen und schätzen', t: [6, 9, 12],
    lesson: `<p>Oft reicht ein guter Schätzwert – und er schützt vor groben Fehlern. <b>Runde jede Zahl auf eine bequeme Zahl</b> (1–2 Stellen) und rechne damit.</p>
      <div class="worked"><b>487 × 21</b> ≈ 500 × 20 = <b>10.000</b> (exakt: 10.227)</div>
      <p>Hier zählt alles innerhalb von <b>±10 %</b> als richtig.</p>
      <p>Trick: Rundest du eine Zahl auf und die andere ab, gleichen sich die Fehler teilweise aus.</p>`,
    tip: 'Auf bequeme Zahlen runden – ±10 % reichen.',
    gen(l) {
      for (let tries = 0; tries < 50; tries++) {
        let q, exact, est, steps;
        const near = (base, spread) => base + pick([-1, 1]) * rnd(1, spread);
        if (l === 1) {
          const ra = 10 * rnd(2, 9), rb = 10 * rnd(2, 5), a = near(ra, 3), b = near(rb, 2);
          q = `${a} × ${b}`; exact = a * b; est = ra * rb; steps = [`${a} ≈ ${ra}, ${b} ≈ ${rb}`, `${ra} × ${rb} = ${f(est)}`];
        } else if (l === 2) {
          if (Math.random() < 0.5) { const ra = 100 * rnd(2, 9), rb = 10 * rnd(2, 9), a = near(ra, 15), b = near(rb, 2); q = `${a} × ${b}`; exact = a * b; est = ra * rb; steps = [`${a} ≈ ${ra}, ${b} ≈ ${rb}`, `${ra} × ${rb} = ${f(est)}`]; }
          else { const rb = 10 * rnd(2, 9), rq = 10 * rnd(2, 9), b = near(rb, 1), n = near(rb * rq, Math.round(rb * rq * 0.03)); q = `${f(n)} ÷ ${b}`; exact = n / b; est = rq; steps = [`${f(n)} ≈ ${f(rb * rq)}, ${b} ≈ ${rb}`, `${f(rb * rq)} ÷ ${rb} = ${rq}`]; }
        } else {
          if (Math.random() < 0.5) { const rp = pick([10, 20, 25, 50]), rn = 100 * rnd(2, 9), p = R(rp + pick([-1, 1]) * rnd(1, 9) / 10), n = near(rn, 9); q = `${f(p)} % von ${n}`; exact = p * n / 100; est = rp * rn / 100; steps = [`${f(p)} % ≈ ${rp} %, ${n} ≈ ${rn}`, `${rp} % von ${rn} = ${f(est)}`]; }
          else { const ra = rnd(2, 9), rb = 10 * rnd(2, 9), a = R(ra + pick([-1, 1]) * rnd(1, 2) / 10), b = R(rb + pick([-1, 1]) * rnd(1, 9) / 10); q = `${f(a)} × ${f(b)}`; exact = a * b; est = ra * rb; steps = [`${f(a)} ≈ ${ra}, ${f(b)} ≈ ${rb}`, `${ra} × ${rb} = ${f(est)}`]; }
        }
        if (Math.abs(est - exact) / exact <= 0.08) return { q: `Überschlage: ${q}`, a: R(exact), rel: 0.1, steps: [...steps, `Exakt wäre: ${f(Math.round(exact * 100) / 100)}`] };
      }
      return { q: 'Überschlage: 49 × 21', a: 1029, rel: 0.1, steps: ['49 ≈ 50, 21 ≈ 20', '50 × 20 = 1.000', 'Exakt wäre: 1.029'] };
    }
  }
];

export const SKILL = Object.fromEntries(SKILLS.map(s => [s.id, s]));
// Empfohlene Reihenfolge
export const PATH = ['add', 'sub', 'mul', 'mul5', 'dh', 'm911', 'div', 'shift', 'kmul', 'kdiv', 'halfq', 'bp', 'p10', 'pfrac', 'ptausch', 'psatz', 'paufab', 'veraend', 'dreisatz', 'zeit', 'ueberschlag', 'quad'];

// Antwort prüfen (deutsches Zahlenformat erlaubt)
export function parseNum(s) {
  let t = String(s).trim().replace(/\s|€|%/g, '').replace(/[−–]/g, '-');
  if (!t) return NaN;
  if (t.includes(',')) t = t.replace(/\./g, '').replace(',', '.');
  else if (/^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, '');
  return Number(t);
}
export function isCorrect(task, val) {
  if (!Number.isFinite(val)) return false;
  if (task.rel) return Math.abs(val - task.a) <= task.rel * Math.abs(task.a);
  const tol = task.tol ?? 0;
  return Math.abs(val - task.a) <= tol + 1e-9 * Math.max(1, Math.abs(task.a));
}
