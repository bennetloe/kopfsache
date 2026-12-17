// Wiederholungsplanung nach FSRS-4.5 (Free Spaced Repetition Scheduler),
// dem Algorithmus, den auch Anki verwendet. Ziel: ~90 % Erinnerungsquote.
// Jede Karte hat eine Stabilität s (Tage, bis die Erinnerung auf 90 % fällt)
// und eine Schwierigkeit d (1–10).

const W = [0.4872, 1.4003, 3.7145, 13.8206, 5.1618, 1.2298, 0.8975, 0.031, 1.6474,
  0.1367, 1.0461, 2.1072, 0.0793, 0.3246, 1.587, 0.2272, 2.8755];
const DECAY = -0.5;
const FACTOR = 19 / 81;
export const DAY = 86400000;

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const initD = g => clamp(W[4] - (g - 3) * W[5], 1, 10);

function startOfDay(ts) {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Wahrscheinlichkeit (0–1), dass die Antwort jetzt noch sitzt. */
export function retrievability(card, now = Date.now()) {
  if (!card || !card.last || !card.s) return 0;
  const t = Math.max(0, (now - card.last) / DAY);
  return Math.pow(1 + FACTOR * t / card.s, DECAY);
}

/**
 * Bewertet eine Antwort und plant die nächste Wiederholung.
 * grade: 1 = falsch, 2 = geraten, 3 = gewusst, 4 = leicht
 */
export function schedule(card, grade, now = Date.now()) {
  const c = card ? { ...card } : { reps: 0, lapses: 0, streak: 0 };
  if (!c.s) {
    c.s = W[grade - 1];
    c.d = initD(grade);
  } else {
    const r = retrievability(c, now);
    if (grade === 1) {
      const sf = W[11] * Math.pow(c.d, -W[12]) * (Math.pow(c.s + 1, W[13]) - 1) * Math.exp(W[14] * (1 - r));
      c.s = Math.min(c.s, sf);
    } else {
      const hard = grade === 2 ? W[15] : 1;
      const easy = grade === 4 ? W[16] : 1;
      c.s = c.s * (1 + Math.exp(W[8]) * (11 - c.d) * Math.pow(c.s, -W[9]) *
        (Math.exp(W[10] * (1 - r)) - 1) * hard * easy);
    }
    const d = c.d - W[6] * (grade - 3);
    c.d = clamp(W[7] * initD(4) + (1 - W[7]) * d, 1, 10);
  }
  c.s = clamp(c.s, 0.1, 36500);
  if (grade === 1) { c.lapses = (c.lapses || 0) + 1; c.streak = 0; }
  else { c.streak = (c.streak || 0) + 1; }
  c.reps = (c.reps || 0) + 1;
  c.last = now;
  c.lastGrade = grade;
  // Bei 90 % Ziel-Erinnerung entspricht das Intervall der Stabilität.
  const ivl = grade === 1 ? 1 : Math.max(1, Math.round(c.s));
  c.ivl = ivl;
  c.due = startOfDay(now) + ivl * DAY;
  return c;
}
