// Brain games. Everything is generated from a seed (the date), so both of you get
// exactly the same daily puzzle and the same daily sprint — no server, no AI, and
// every puzzle is built backwards from a known answer, so it is always solvable.

/* ───────────────────────── seeded random ───────────────────────── */

export function rng(seed: string) {
  let h = 1779033703 ^ seed.length;
  for (let i = 0; i < seed.length; i++) {
    h = Math.imul(h ^ seed.charCodeAt(i), 3432918353);
    h = (h << 13) | (h >>> 19);
  }
  let a = h >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const int = (r: () => number, lo: number, hi: number) => lo + Math.floor(r() * (hi - lo + 1));
function shuffle<T>(r: () => number, list: T[]): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/* ───────────────────────── math sprint ───────────────────────── */

export type Op = '+' | '−' | '×' | '÷';
export interface SprintConfig {
  ops: Op[];
  digits: 1 | 2 | 3 | 4;
  mode: 'blitz' | 'twenty'; // 60 seconds, or 20 questions against the clock
}
export interface SprintQ {
  a: number;
  b: number;
  op: Op;
  answer: number;
}
export const DAILY_SPRINT: SprintConfig = { ops: ['+', '−', '×', '÷'], digits: 2, mode: 'blitz' };
export const configKey = (c: SprintConfig) => `${[...c.ops].sort().join('')}|${c.digits}|${c.mode}`;

const lo = (d: number) => (d === 1 ? 2 : 10 ** (d - 1));
const hi = (d: number) => 10 ** d - 1;

export function sprintQuestions(seed: string, c: SprintConfig, count = 120): SprintQ[] {
  const r = rng(seed);
  const out: SprintQ[] = [];
  for (let i = 0; i < count; i++) {
    const op = c.ops[Math.floor(r() * c.ops.length)];
    const d = c.digits;
    let a: number;
    let b: number;
    if (op === '+') {
      a = int(r, lo(d), hi(d));
      b = int(r, lo(d), hi(d));
    } else if (op === '−') {
      a = int(r, lo(d), hi(d));
      b = int(r, lo(d), hi(d));
      if (b === a) a += 1;
      if (b > a) [a, b] = [b, a];
    } else if (op === '×') {
      // keep × humane: the second number gets smaller as the first grows
      a = int(r, lo(d), hi(d));
      b = int(r, 2, [9, 19, 12, 9][d - 1]);
    } else {
      // a ÷ b where a has `d` digits and the answer is whole
      b = int(r, 2, [9, 12, 25, 99][d - 1]);
      const qLo = Math.max(2, Math.ceil(lo(d) / b));
      const qHi = Math.max(qLo, Math.floor(hi(d) / b));
      a = b * int(r, qLo, qHi);
    }
    const answer = op === '+' ? a + b : op === '−' ? a - b : op === '×' ? a * b : a / b;
    // no repeats back to back
    const prev = out[out.length - 1];
    if (prev && prev.a === a && prev.b === b && prev.op === op) {
      i--;
      continue;
    }
    out.push({ a, b, op, answer });
  }
  return out;
}

/* ───────────────────────── daily puzzle ───────────────────────── */

export type PuzzleKind = 'sudoku' | 'code' | 'target' | 'sequence';
const ROTATION: PuzzleKind[] = ['sudoku', 'code', 'target', 'sequence'];

export function puzzleKindFor(day: string): PuzzleKind {
  const n = Math.floor(Date.parse(`${day}T12:00:00Z`) / 86_400_000);
  return ROTATION[n % ROTATION.length];
}

export const PUZZLE_INFO: Record<PuzzleKind, { name: string; emoji: string; how: string }> = {
  sudoku: { name: 'Mini sudoku', emoji: '🔢', how: 'Fill the 6×6 grid so every row, column and 2×3 box has 1–6 exactly once.' },
  code: { name: 'Code breaker', emoji: '🔐', how: 'Guess the 4-colour code (no colour twice). ● right colour, right place · ○ right colour, wrong place. 8 tries.' },
  target: { name: 'Make the number', emoji: '🎯', how: 'Combine the numbers with + − × ÷ to hit the target. Tap a number, an operation, then another number.' },
  sequence: { name: 'What comes next?', emoji: '🔮', how: 'Find the pattern in each row and type the next number. Three rows.' },
};

/* — mini sudoku 6×6 (2×3 boxes), unique solution — */

export interface Sudoku {
  kind: 'sudoku';
  givens: number[]; // 36 cells, 0 = empty
  solution: number[];
}

function sudokuOk(g: number[], i: number, v: number) {
  const r = Math.floor(i / 6);
  const c = i % 6;
  for (let k = 0; k < 6; k++) if (g[r * 6 + k] === v || g[k * 6 + c] === v) return false;
  const br = r - (r % 2);
  const bc = c - (c % 3);
  for (let y = 0; y < 2; y++) for (let x = 0; x < 3; x++) if (g[(br + y) * 6 + bc + x] === v) return false;
  return true;
}
export function countSolutions(g: number[], limit = 2): number {
  const i = g.indexOf(0);
  if (i < 0) return 1;
  let n = 0;
  for (let v = 1; v <= 6 && n < limit; v++) {
    if (sudokuOk(g, i, v)) {
      g[i] = v;
      n += countSolutions(g, limit - n);
      g[i] = 0;
    }
  }
  return n;
}
export function sudokuValid(cells: number[]) {
  for (let i = 0; i < 36; i++) {
    const v = cells[i];
    if (v < 1 || v > 6) return false;
    cells[i] = 0;
    const ok = sudokuOk(cells, i, v);
    cells[i] = v;
    if (!ok) return false;
  }
  return true;
}

function makeSudoku(r: () => number): Sudoku {
  const digits = shuffle(r, [1, 2, 3, 4, 5, 6]);
  const bands = shuffle(r, [0, 1, 2]).flatMap((b) => shuffle(r, [0, 1]).map((x) => b * 2 + x));
  const stacks = shuffle(r, [0, 1]).flatMap((s) => shuffle(r, [0, 1, 2]).map((x) => s * 3 + x));
  const base = (row: number, col: number) => ((row % 2) * 3 + Math.floor(row / 2) + col) % 6;
  const solution = Array.from({ length: 36 }, (_, i) => digits[base(bands[Math.floor(i / 6)], stacks[i % 6])]);
  const givens = [...solution];
  for (const i of shuffle(r, [...Array(36).keys()])) {
    const keep = givens[i];
    givens[i] = 0;
    if (countSolutions([...givens]) !== 1) givens[i] = keep;
    if (givens.filter(Boolean).length <= 12) break;
  }
  return { kind: 'sudoku', givens, solution };
}

/* — code breaker — */

export const CODE_COLORS = ['#EF4444', '#F59E0B', '#EAB308', '#22C55E', '#3B82F6', '#A855F7'];
export interface CodePuzzle {
  kind: 'code';
  secret: number[]; // 4 distinct indexes into CODE_COLORS
  tries: number;
}
export function scoreGuess(secret: number[], guess: number[]) {
  let exact = 0;
  let near = 0;
  guess.forEach((g, i) => {
    if (secret[i] === g) exact++;
    else if (secret.includes(g)) near++;
  });
  return { exact, near };
}

/* — make the number — */

export interface TargetPuzzle {
  kind: 'target';
  numbers: number[];
  target: number;
  example: string; // one known way (shown only after solving or giving up)
}
function makeTarget(r: () => number): TargetPuzzle {
  for (;;) {
    const numbers = [int(r, 1, 9), int(r, 1, 9), int(r, 2, 12), [25, 50, 75, 10][int(r, 0, 3)], int(r, 1, 9)];
    let pool = numbers.map((n) => ({ v: n, e: String(n) }));
    pool = shuffle(r, pool);
    let ok = true;
    // combine 3–4 times along a random path
    const steps = int(r, 3, 4);
    for (let s = 0; s < steps && pool.length > 1; s++) {
      const a = pool.shift()!;
      const bIdx = Math.floor(r() * pool.length);
      const b = pool.splice(bIdx, 1)[0];
      const ops = shuffle(r, ['+', '−', '×', '÷'] as Op[]);
      let made: { v: number; e: string } | null = null;
      for (const op of ops) {
        const [x, y] = a.v >= b.v ? [a, b] : [b, a];
        if (op === '+') made = { v: x.v + y.v, e: `(${x.e} + ${y.e})` };
        else if (op === '−' && x.v - y.v > 0) made = { v: x.v - y.v, e: `(${x.e} − ${y.e})` };
        else if (op === '×' && x.v * y.v <= 999 && y.v > 1) made = { v: x.v * y.v, e: `(${x.e} × ${y.e})` };
        else if (op === '÷' && y.v > 1 && x.v % y.v === 0) made = { v: x.v / y.v, e: `(${x.e} ÷ ${y.e})` };
        else made = null;
        if (made) break;
      }
      if (!made) {
        ok = false;
        break;
      }
      pool.unshift(made);
    }
    const best = pool[0];
    if (ok && best.v >= 30 && best.v <= 500 && !numbers.includes(best.v)) {
      return { kind: 'target', numbers, target: best.v, example: best.e.replace(/^\((.*)\)$/, '$1') };
    }
  }
}

/* — sequences — */

export interface SequencePuzzle {
  kind: 'sequence';
  rows: { shown: number[]; answer: number; rule: string }[];
}
function makeSequenceRow(r: () => number, type: number) {
  const n = 5;
  let s: number[] = [];
  let rule = '';
  switch (type % 7) {
    case 0: {
      const a = int(r, 2, 30);
      const d = int(r, 3, 13);
      s = Array.from({ length: n + 1 }, (_, i) => a + d * i);
      rule = `add ${d} each time`;
      break;
    }
    case 1: {
      const a = int(r, 1, 5);
      const k = int(r, 2, 3);
      s = Array.from({ length: n + 1 }, (_, i) => a * k ** i);
      rule = `multiply by ${k}`;
      break;
    }
    case 2: {
      const a = int(r, 2, 9);
      const d = int(r, 1, 4);
      s = [a];
      for (let i = 1; i <= n; i++) s.push(s[i - 1] + d * i);
      rule = `add ${d}, ${2 * d}, ${3 * d}… (the jump grows)`;
      break;
    }
    case 3: {
      const k = int(r, 0, 9);
      const start = int(r, 1, 4);
      s = Array.from({ length: n + 1 }, (_, i) => (start + i) ** 2 + k);
      rule = k ? `squares plus ${k}` : 'square numbers';
      break;
    }
    case 4: {
      let a = int(r, 1, 4);
      let b = int(r, 2, 6);
      s = [a, b];
      while (s.length < n + 1) {
        [a, b] = [b, a + b];
        s.push(b);
      }
      rule = 'each number is the sum of the two before it';
      break;
    }
    case 5: {
      const a = int(r, 1, 6);
      s = [a];
      for (let i = 1; i <= n; i++) s.push(s[i - 1] * 2 + 1);
      rule = 'double it, then add 1';
      break;
    }
    default: {
      const a = int(r, 20, 50);
      const up = int(r, 5, 12);
      const down = int(r, 2, up - 1);
      s = [a];
      for (let i = 1; i <= n; i++) s.push(i % 2 ? s[i - 1] + up : s[i - 1] - down);
      rule = `+${up}, then −${down}, repeating`;
    }
  }
  return { shown: s.slice(0, n), answer: s[n], rule };
}

export type Puzzle = Sudoku | CodePuzzle | TargetPuzzle | SequencePuzzle;

export function dailyPuzzle(day: string): Puzzle {
  const kind = puzzleKindFor(day);
  const r = rng(`tiny-steps-puzzle-${day}`);
  if (kind === 'sudoku') return makeSudoku(r);
  if (kind === 'code') return { kind: 'code', secret: shuffle(r, [0, 1, 2, 3, 4, 5]).slice(0, 4), tries: 8 };
  if (kind === 'target') return makeTarget(r);
  const types = shuffle(r, [0, 1, 2, 3, 4, 5, 6]).slice(0, 3);
  return { kind: 'sequence', rows: types.map((t) => makeSequenceRow(r, t)) };
}

export const fmtTime = (ms: number) => {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
};
