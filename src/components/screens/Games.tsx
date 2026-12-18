'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { ArrowLeft01Icon } from '@hugeicons/core-free-icons';
import { Card, Label } from '../ui';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';
import { useGames, type ScoreRow } from '@/lib/gamesData';
import { useSolo } from '@/lib/solo';
import {
  CODE_COLORS,
  DAILY_SPRINT,
  PUZZLE_INFO,
  configKey,
  dailyPuzzle,
  fmtTime,
  scoreGuess,
  sprintQuestions,
  sudokuValid,
  type CodePuzzle,
  type Op,
  type Puzzle,
  type SequencePuzzle,
  type SprintConfig,
  type Sudoku,
  type TargetPuzzle,
} from '@/lib/games';

type Side = Exclude<Mode, 'neutral'>;
type Games = ReturnType<typeof useGames>;

export default function GamesScreen({ mode, userId, onBack }: { mode: Side; userId: string | null; onBack: () => void }) {
  const t = THEMES[mode];
  const g = useGames(userId);
  const solo = useSolo();
  const puzzle = useMemo(() => dailyPuzzle(g.today), [g.today]);
  const [playing, setPlaying] = useState<null | { kind: 'puzzle' } | { kind: 'sprint'; config: SprintConfig; daily: boolean; seed: string }>(null);
  const [practice, setPractice] = useState<SprintConfig>({ ops: ['+', '−'], digits: 2, mode: 'blitz' });

  const myPuzzle = g.myDaily('puzzle');
  // solo: race your own best instead of a companion
  const pastBest = (game: 'puzzle' | 'sprint') => {
    const past = g.history.filter((r) => r.game === game && r.daily && r.day !== g.today && r.solved && (game === 'sprint' || r.config === puzzle.kind));
    if (!past.length) return null;
    return game === 'sprint' ? past.reduce((a, b) => (b.score > a.score ? b : a)) : past.reduce((a, b) => ((b.ms ?? 1e9) < (a.ms ?? 1e9) ? b : a));
  };
  const theirPuzzle = solo ? pastBest('puzzle') : g.theirDaily('puzzle');
  const mySprint = g.myDaily('sprint');
  const theirSprint = solo ? pastBest('sprint') : g.theirDaily('sprint');
  const info = PUZZLE_INFO[puzzle.kind];
  const pb = g.best(configKey(practice));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center gap-2 pt-2">
        <button onClick={onBack} aria-label="Back" className="mm-glass grid h-10 w-10 place-items-center rounded-full">
          <HugeiconsIcon icon={ArrowLeft01Icon} size={22} />
        </button>
        <div className="text-[34px] font-extrabold leading-none tracking-tight">Brain games</div>
      </div>

      {/* Daily puzzle */}
      <Card>
        <div className="flex items-center justify-between">
          <Label>Today’s puzzle</Label>
          {g.puzzleStreak > 1 && <span className="mm-chip">🔥 {g.puzzleStreak} days</span>}
        </div>
        <div className="mt-3 flex items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--mm-primary-soft)] text-3xl">{info.emoji}</div>
          <div className="flex-1">
            <div className="text-lg font-extrabold">{info.name}</div>
            <div className="text-xs text-[var(--mm-soft)]">{solo ? 'A new puzzle every day · beat your best' : `Same puzzle for you and ${t.partner} · new every day`}</div>
          </div>
        </div>
        <Versus mode={mode} mine={myPuzzle} theirs={theirPuzzle} partnerPlayed={solo ? Boolean(theirPuzzle) : g.partnerPlayed.puzzle} kind="puzzle" solo={solo} />
        {!myPuzzle && (
          <button onClick={() => setPlaying({ kind: 'puzzle' })} className="mt-4 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
            Solve it
          </button>
        )}
      </Card>

      {/* Daily sprint */}
      <Card>
        <Label>Today’s sprint</Label>
        <div className="mt-3 flex items-center gap-3">
          <div className="grid h-14 w-14 place-items-center rounded-2xl bg-[var(--mm-primary-soft)] text-3xl">⚡</div>
          <div className="flex-1">
            <div className="text-lg font-extrabold">60 seconds · + − × ÷</div>
            <div className="text-xs text-[var(--mm-soft)]">{solo ? 'One try a day. Beat your best score.' : 'The same questions for both of you. One try counts.'}</div>
          </div>
        </div>
        <Versus mode={mode} mine={mySprint} theirs={theirSprint} partnerPlayed={solo ? Boolean(theirSprint) : g.partnerPlayed.sprint} kind="sprint" solo={solo} />
        {!mySprint && (
          <button onClick={() => setPlaying({ kind: 'sprint', config: DAILY_SPRINT, daily: true, seed: `sprint-${g.today}` })} className="mt-4 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
            Start sprint
          </button>
        )}
      </Card>

      {/* Practice */}
      <Card>
        <Label>Practice sprint</Label>
        <div className="mt-3 text-xs font-bold text-[var(--mm-soft)]">Operations</div>
        <div className="mt-1.5 flex gap-2">
          {(['+', '−', '×', '÷'] as Op[]).map((op) => {
            const on = practice.ops.includes(op);
            return (
              <button
                key={op}
                onClick={() => setPractice((p) => ({ ...p, ops: on ? (p.ops.length > 1 ? p.ops.filter((x) => x !== op) : p.ops) : [...p.ops, op] }))}
                className={`h-12 flex-1 rounded-2xl text-xl font-extrabold ${on ? 'bg-[var(--mm-primary)] text-white' : 'mm-glass'}`}
              >
                {op}
              </button>
            );
          })}
        </div>
        <div className="mt-3 text-xs font-bold text-[var(--mm-soft)]">Digits</div>
        <div className="mt-1.5 flex gap-2">
          {([1, 2, 3, 4] as const).map((d) => (
            <button key={d} onClick={() => setPractice((p) => ({ ...p, digits: d }))} className={`h-11 flex-1 rounded-2xl text-sm font-extrabold ${practice.digits === d ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'mm-glass'}`}>
              {'9'.repeat(d)}
            </button>
          ))}
        </div>
        <div className="mt-3 text-xs font-bold text-[var(--mm-soft)]">Mode</div>
        <div className="mt-1.5 flex gap-2">
          {[
            { k: 'blitz' as const, l: '60 s blitz' },
            { k: 'twenty' as const, l: '20 questions' },
          ].map((m) => (
            <button key={m.k} onClick={() => setPractice((p) => ({ ...p, mode: m.k }))} className={`h-11 flex-1 rounded-2xl text-sm font-bold ${practice.mode === m.k ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'mm-glass'}`}>
              {m.l}
            </button>
          ))}
        </div>
        <div className="mt-4 flex items-center justify-between">
          <span className="text-xs font-semibold text-[var(--mm-soft)]">
            {pb ? `Your best: ${practice.mode === 'blitz' ? `${pb.score} correct` : fmtTime(pb.ms ?? 0)}` : 'No best yet for this setup'}
          </span>
          <button onClick={() => setPlaying({ kind: 'sprint', config: practice, daily: false, seed: `p-${Date.now()}` })} className="rounded-full bg-[var(--mm-primary)] px-5 py-2.5 text-sm font-bold text-white">
            Go
          </button>
        </div>
      </Card>

      <p className="px-2 pb-2 text-center text-xs text-[var(--mm-soft)]">A 2-minute brain warm-up before focus works wonders. 🧠</p>

      <AnimatePresence>
        {playing?.kind === 'puzzle' && <PuzzlePlayer mode={mode} puzzle={puzzle} day={g.today} games={g} onClose={() => setPlaying(null)} />}
        {playing?.kind === 'sprint' && (
          <SprintPlayer mode={mode} config={playing.config} daily={playing.daily} seed={playing.seed} games={g} onClose={() => setPlaying(null)} />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ───────────────────────── you vs partner ───────────────────────── */

function Versus({
  mode,
  mine,
  theirs,
  partnerPlayed,
  kind,
  solo = false,
}: {
  mode: Side;
  mine: ScoreRow | null;
  theirs: ScoreRow | null;
  partnerPlayed: boolean;
  kind: 'puzzle' | 'sprint';
  solo?: boolean;
}) {
  const t = THEMES[mode];
  const show = (r: ScoreRow) => (kind === 'puzzle' ? (r.solved ? `${fmtTime(r.ms ?? 0)}${r.correct ? ` · ${r.correct} ${r.correct === 1 ? 'slip' : 'slips'}` : ''}` : 'gave up') : `${r.score} correct`);
  const score = (r: ScoreRow) => (kind === 'puzzle' ? (r.solved ? -(r.ms ?? 0) : -Infinity) : r.score);
  const winner = mine && theirs ? (score(mine) > score(theirs) ? 'me' : score(mine) < score(theirs) ? 'them' : 'tie') : null;
  return (
    <div className="mt-4 grid grid-cols-2 gap-2 text-center">
      <div className="rounded-2xl bg-[var(--mm-primary-soft)] px-2 py-3">
        <div className="text-[11px] font-bold text-[var(--mm-soft)]">You</div>
        <div className="text-lg font-extrabold tabular-nums">{mine ? show(mine) : '–'}</div>
        {(winner === 'me' || winner === 'tie') && <div className="text-[11px] font-bold">🏆</div>}
      </div>
      <div className="rounded-2xl px-2 py-3" style={{ background: `color-mix(in srgb, ${partnerColor[mode]} 18%, transparent)` }}>
        <div className="text-[11px] font-bold text-[var(--mm-soft)]">{solo ? 'Your best' : t.partner}</div>
        <div className="text-lg font-extrabold tabular-nums">
          {solo ? (theirs ? show(theirs) : 'first try!') : theirs && mine ? show(theirs) : partnerPlayed || theirs ? (mine ? '…' : '🔒 played') : 'not yet'}
        </div>
        {(winner === 'them' || winner === 'tie') && <div className="text-[11px] font-bold">🏆</div>}
        {!solo && !mine && (partnerPlayed || theirs) && <div className="text-[10px] font-semibold text-[var(--mm-soft)]">play to see</div>}
      </div>
    </div>
  );
}

/* ───────────────────────── full-screen shell ───────────────────────── */

function Shell({ children, onClose, title }: { children: React.ReactNode; onClose: () => void; title: string }) {
  return (
    <motion.div
      initial={{ opacity: 0, y: 30 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 30 }}
      className="mm-root fixed inset-0 z-50 flex flex-col overflow-y-auto bg-[var(--mm-bg)] px-5 pb-[max(20px,env(safe-area-inset-bottom))] pt-[max(16px,env(safe-area-inset-top))]"
    >
      <div className="mb-3 flex items-center justify-between">
        <div className="text-lg font-extrabold">{title}</div>
        <button onClick={onClose} className="mm-glass rounded-full px-4 py-2 text-sm font-bold">
          Close
        </button>
      </div>
      {children}
    </motion.div>
  );
}

function Keypad({ onKey, extra }: { onKey: (k: string) => void; extra?: React.ReactNode }) {
  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'C', '0', '⌫'];
  return (
    <div className="grid grid-cols-3 gap-2">
      {keys.map((k) => (
        <motion.button
          key={k}
          whileTap={{ scale: 0.92 }}
          onPointerDown={(e) => {
            e.preventDefault();
            onKey(k);
          }}
          className={`h-14 rounded-2xl text-2xl font-extrabold ${k === 'C' || k === '⌫' ? 'mm-glass text-[var(--mm-soft)]' : 'bg-[var(--mm-primary-soft)]'}`}
        >
          {k}
        </motion.button>
      ))}
      {extra}
    </div>
  );
}

/* ───────────────────────── sprint ───────────────────────── */

function SprintPlayer({ mode, config, daily, seed, games, onClose }: { mode: Side; config: SprintConfig; daily: boolean; seed: string; games: Games; onClose: () => void }) {
  const questions = useMemo(() => sprintQuestions(seed, config, config.mode === 'twenty' ? 20 : 200), [seed, config]);
  const [count, setCount] = useState(3);
  const [i, setI] = useState(0);
  const [typed, setTyped] = useState('');
  const [correct, setCorrect] = useState(0);
  const [wrong, setWrong] = useState(0);
  const [shake, setShake] = useState(0);
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const [result, setResult] = useState<null | { score: number; ms: number }>(null);
  const [prevBest] = useState(() => games.best(configKey(config)));
  const saved = useRef(false);

  // 3-2-1
  useEffect(() => {
    if (count <= 0) return;
    const id = setTimeout(() => {
      if (count === 1) {
        const t = Date.now();
        setStartedAt(t);
        setNow(t);
      }
      setCount((c) => c - 1);
    }, 700);
    return () => clearTimeout(id);
  }, [count]);

  useEffect(() => {
    if (!startedAt || result) return;
    const id = setInterval(() => setNow(Date.now()), 100);
    return () => clearInterval(id);
  }, [startedAt, result]);

  const elapsed = startedAt ? now - startedAt : 0;
  const left = Math.max(0, 60_000 - elapsed);

  const finish = (score: number, ms: number) => {
    if (saved.current) return;
    saved.current = true;
    setResult({ score, ms });
    void games.save({ game: 'sprint', daily, config: daily ? 'daily' : configKey(config), score, correct: score, total: score + wrong, ms, solved: true });
  };

  useEffect(() => {
    if (config.mode === 'blitz' && startedAt && left === 0 && !result) {
      const id = setTimeout(() => finish(correct, 60_000), 0);
      return () => clearTimeout(id);
    }
  });

  const q = questions[i % questions.length];
  const press = (k: string) => {
    if (!startedAt || result) return;
    if (k === 'C') return setTyped('');
    if (k === '⌫') return setTyped((x) => x.slice(0, -1));
    const next = (typed + k).slice(0, 7);
    if (Number(next) === q.answer) {
      const c = correct + 1;
      setCorrect(c);
      setTyped('');
      setI((n) => n + 1);
      if (config.mode === 'twenty' && c >= 20) finish(20, Date.now() - startedAt);
      return;
    }
    if (next.length >= String(q.answer).length) {
      setWrong((w) => w + 1);
      setShake((s) => s + 1);
      setTyped('');
      return;
    }
    setTyped(next);
  };
  const skip = () => {
    if (!startedAt || result) return;
    setWrong((w) => w + 1);
    setTyped('');
    setI((n) => n + 1);
  };

  const theirs = daily ? games.theirDaily('sprint') : null;
  const isBest =
    result && !daily && (!prevBest || (config.mode === 'blitz' ? result.score > prevBest.score : result.ms < (prevBest.ms ?? Infinity)));

  return (
    <Shell onClose={onClose} title={daily ? '⚡ Today’s sprint' : '⚡ Practice'}>
      {result ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="text-6xl">{isBest ? '🏆' : '🎉'}</div>
          <div className="mt-4 text-5xl font-extrabold tabular-nums">{config.mode === 'blitz' ? result.score : fmtTime(result.ms)}</div>
          <div className="mt-1 text-sm font-semibold text-[var(--mm-soft)]">
            {config.mode === 'blitz' ? `correct in 60 s · ${wrong} missed` : `for 20 questions · ${wrong} missed`}
          </div>
          {isBest && <div className="mt-3 rounded-full bg-[var(--mm-primary)] px-4 py-1.5 text-sm font-bold text-white">New personal best!</div>}
          {daily && theirs && (
            <div className="mt-4 text-sm font-bold">
              {THEMES[mode].partner}: {theirs.score} · {result.score > theirs.score ? 'you win today 🏆' : result.score === theirs.score ? 'a tie 🤝' : `${THEMES[mode].partner} wins today`}
            </div>
          )}
          <button onClick={onClose} className="mt-8 w-full max-w-xs rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
            Done
          </button>
        </div>
      ) : count > 0 ? (
        <div className="flex flex-1 items-center justify-center">
          <motion.div key={count} initial={{ scale: 1.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="text-8xl font-extrabold">
            {count}
          </motion.div>
        </div>
      ) : (
        <div className="flex flex-1 flex-col">
          <div className="flex items-center justify-between text-sm font-bold">
            <span className="tabular-nums">✓ {correct}</span>
            <span className="tabular-nums text-[var(--mm-soft)]">{config.mode === 'blitz' ? `${Math.ceil(left / 1000)}s` : `${correct}/20 · ${fmtTime(elapsed)}`}</span>
          </div>
          <div className="mt-2 h-2 overflow-hidden rounded-full bg-[var(--mm-primary-soft)]">
            <div className="h-full rounded-full bg-[var(--mm-primary)]" style={{ width: `${config.mode === 'blitz' ? (left / 60_000) * 100 : (correct / 20) * 100}%` }} />
          </div>
          <div className="flex flex-1 flex-col items-center justify-center py-6">
            <motion.div key={`${i}-${shake}`} animate={shake ? { x: [0, -10, 10, -6, 6, 0] } : {}} transition={{ duration: 0.3 }} className="text-5xl font-extrabold tabular-nums">
              {q.a} {q.op} {q.b}
            </motion.div>
            <div className="mt-5 h-16 min-w-[140px] rounded-2xl border-2 border-[var(--mm-primary)] px-4 text-center text-4xl font-extrabold leading-[60px] tabular-nums">{typed || ' '}</div>
          </div>
          <Keypad onKey={press} />
          <button onClick={skip} className="mt-3 text-center text-xs font-bold text-[var(--mm-soft)]">
            Skip this one
          </button>
        </div>
      )}
    </Shell>
  );
}

/* ───────────────────────── daily puzzle ───────────────────────── */

function PuzzlePlayer({ mode, puzzle, day, games, onClose }: { mode: Side; puzzle: Puzzle; day: string; games: Games; onClose: () => void }) {
  const info = PUZZLE_INFO[puzzle.kind];
  const key = `mm-puzzle-start-${day}`;
  // the clock keeps running if you close and come back
  const [start] = useState(() => {
    try {
      const s = Number(localStorage.getItem(key));
      if (s) return s;
      const t = Date.now();
      localStorage.setItem(key, String(t));
      return t;
    } catch {
      return Date.now();
    }
  });
  const [now, setNow] = useState(start);
  const [done, setDone] = useState<null | { solved: boolean; ms: number; slips: number }>(null);
  const [showHow, setShowHow] = useState(true);

  useEffect(() => {
    if (done) return;
    const id = setInterval(() => setNow(Date.now()), 500);
    return () => clearInterval(id);
  }, [done]);

  const finish = (solved: boolean, slips: number) => {
    if (done) return;
    const ms = Date.now() - start;
    setDone({ solved, ms, slips });
    void games.save({ game: 'puzzle', daily: true, config: puzzle.kind, score: solved ? 1 : 0, correct: slips, total: null, ms, solved });
  };
  const theirs = games.theirDaily('puzzle');

  return (
    <Shell onClose={onClose} title={`${info.emoji} ${info.name}`}>
      {done ? (
        <div className="flex flex-1 flex-col items-center justify-center text-center">
          <div className="text-6xl">{done.solved ? '🎉' : '💛'}</div>
          <div className="mt-4 text-4xl font-extrabold">{done.solved ? fmtTime(done.ms) : 'Good try'}</div>
          <div className="mt-1 text-sm text-[var(--mm-soft)]">{done.solved ? `solved · ${done.slips} ${done.slips === 1 ? 'slip' : 'slips'}` : 'New puzzle tomorrow — come back fresh.'}</div>
          {theirs && (
            <div className="mt-4 text-sm font-bold">
              {THEMES[mode].partner}: {theirs.solved ? fmtTime(theirs.ms ?? 0) : 'didn’t finish'}
            </div>
          )}
          {puzzle.kind === 'target' && <div className="mt-4 text-sm text-[var(--mm-soft)]">One way: {puzzle.example} = {puzzle.target}</div>}
          {puzzle.kind === 'sequence' && (
            <ul className="mt-4 text-left text-sm text-[var(--mm-soft)]">
              {puzzle.rows.map((r, k) => (
                <li key={k}>• {r.shown.join(', ')}, <b>{r.answer}</b> — {r.rule}</li>
              ))}
            </ul>
          )}
          <button onClick={onClose} className="mt-8 w-full max-w-xs rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
            Done
          </button>
        </div>
      ) : (
        <>
          <div className="mb-3 flex items-center justify-between text-sm font-bold">
            <button onClick={() => setShowHow((s) => !s)} className="text-[var(--mm-primary-ink)] underline underline-offset-4">
              {showHow ? 'Hide rules' : 'Rules'}
            </button>
            <span className="tabular-nums text-[var(--mm-soft)]">⏱ {fmtTime(now - start)}</span>
          </div>
          {showHow && <p className="mb-4 rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm leading-snug">{info.how}</p>}
          {puzzle.kind === 'sudoku' && <SudokuGame p={puzzle} onDone={finish} />}
          {puzzle.kind === 'code' && <CodeGame p={puzzle} onDone={finish} />}
          {puzzle.kind === 'target' && <TargetGame p={puzzle} onDone={finish} />}
          {puzzle.kind === 'sequence' && <SequenceGame p={puzzle} onDone={finish} />}
        </>
      )}
    </Shell>
  );
}

type Done = (solved: boolean, slips: number) => void;

function SudokuGame({ p, onDone }: { p: Sudoku; onDone: Done }) {
  const [cells, setCells] = useState<number[]>(p.givens);
  const [sel, setSel] = useState<number | null>(p.givens.indexOf(0));
  const [slips, setSlips] = useState(0);

  const conflict = (i: number) => {
    const v = cells[i];
    if (!v) return false;
    const r = Math.floor(i / 6);
    const c = i % 6;
    return cells.some((w, j) => {
      if (j === i || w !== v) return false;
      const rj = Math.floor(j / 6);
      const cj = j % 6;
      return rj === r || cj === c || (Math.floor(rj / 2) === Math.floor(r / 2) && Math.floor(cj / 3) === Math.floor(c / 3));
    });
  };

  const put = (v: number) => {
    if (sel === null || p.givens[sel]) return;
    const next = [...cells];
    next[sel] = v;
    setCells(next);
    if (v && v !== p.solution[sel]) {
      // count a slip only when it clashes with something visible (no hidden answer checking)
      const r = Math.floor(sel / 6);
      const c = sel % 6;
      const clash = next.some((w, j) => j !== sel && w === v && (Math.floor(j / 6) === r || j % 6 === c || (Math.floor(j / 12) === Math.floor(r / 2) && Math.floor((j % 6) / 3) === Math.floor(c / 3))));
      if (clash) setSlips((s) => s + 1);
    }
    if (next.every(Boolean) && sudokuValid([...next])) setTimeout(() => onDone(true, slips), 400);
    else if (v) {
      const empties = next.map((x, k) => (x ? -1 : k)).filter((k) => k >= 0);
      const after = empties.find((k) => k > sel) ?? empties[0];
      if (after !== undefined) setSel(after);
    }
  };

  return (
    <div className="flex flex-col items-center gap-5">
      <div className="grid w-full max-w-[340px] grid-cols-6 overflow-hidden rounded-2xl border-2 border-[var(--mm-ink)]">
        {cells.map((v, i) => {
          const r = Math.floor(i / 6);
          const c = i % 6;
          const given = Boolean(p.givens[i]);
          return (
            <button
              key={i}
              onClick={() => setSel(i)}
              className={`aspect-square text-2xl font-extrabold tabular-nums ${sel === i ? 'bg-[var(--mm-primary)] text-white' : given ? 'bg-[var(--mm-primary-soft)]' : 'text-[var(--mm-primary-ink)]'} ${
                conflict(i) && sel !== i ? 'text-red-500' : ''
              }`}
              style={{
                borderRight: c === 2 ? '2px solid var(--mm-ink)' : c < 5 ? '1px solid var(--mm-line)' : 'none',
                borderBottom: r % 2 === 1 && r < 5 ? '2px solid var(--mm-ink)' : r < 5 ? '1px solid var(--mm-line)' : 'none',
                opacity: given ? 1 : 0.95,
              }}
            >
              {v || ''}
            </button>
          );
        })}
      </div>
      <div className="grid w-full max-w-[340px] grid-cols-7 gap-1.5">
        {[1, 2, 3, 4, 5, 6].map((n) => (
          <motion.button key={n} whileTap={{ scale: 0.9 }} onClick={() => put(n)} className="h-14 rounded-2xl bg-[var(--mm-primary-soft)] text-2xl font-extrabold">
            {n}
          </motion.button>
        ))}
        <button onClick={() => put(0)} className="mm-glass h-14 rounded-2xl text-xl font-bold text-[var(--mm-soft)]">
          ⌫
        </button>
      </div>
      <button onClick={() => onDone(false, slips)} className="text-xs font-bold text-[var(--mm-soft)]">
        Give up for today
      </button>
    </div>
  );
}

function CodeGame({ p, onDone }: { p: CodePuzzle; onDone: Done }) {
  const [guess, setGuess] = useState<number[]>([]);
  const [history, setHistory] = useState<{ g: number[]; exact: number; near: number }[]>([]);
  const add = (c: number) => guess.length < 4 && !guess.includes(c) && setGuess([...guess, c]);
  const submit = () => {
    if (guess.length < 4) return;
    const s = scoreGuess(p.secret, guess);
    const h = [...history, { g: guess, ...s }];
    setHistory(h);
    setGuess([]);
    if (s.exact === 4) setTimeout(() => onDone(true, h.length - 1), 600);
    else if (h.length >= p.tries) setTimeout(() => onDone(false, h.length), 900);
  };
  const Peg = ({ c, size = 34 }: { c: number | null; size?: number }) => (
    <span className="inline-block rounded-full border-2 border-[var(--mm-line)]" style={{ width: size, height: size, background: c === null ? 'transparent' : CODE_COLORS[c] }} />
  );
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-2">
        {history.map((h, k) => (
          <motion.div key={k} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-2">
            <span className="w-5 text-xs font-bold text-[var(--mm-soft)]">{k + 1}</span>
            {h.g.map((c, i) => (
              <Peg key={i} c={c} size={30} />
            ))}
            <span className="ml-auto text-lg tracking-wider">
              {'●'.repeat(h.exact)}
              <span className="text-[var(--mm-soft)]">{'○'.repeat(h.near)}</span>
              {h.exact + h.near === 0 && <span className="text-xs text-[var(--mm-soft)]">none</span>}
            </span>
          </motion.div>
        ))}
      </div>
      <div className="mt-2 flex items-center gap-2 rounded-2xl bg-[var(--mm-primary-soft)] p-3">
        {[0, 1, 2, 3].map((i) => (
          <button key={i} onClick={() => setGuess(guess.filter((_, k) => k !== i))}>
            <Peg c={guess[i] ?? null} />
          </button>
        ))}
        <span className="ml-auto text-xs font-bold text-[var(--mm-soft)]">{p.tries - history.length} tries left</span>
      </div>
      <div className="flex justify-between gap-2">
        {CODE_COLORS.map((col, c) => (
          <motion.button key={c} whileTap={{ scale: 0.88 }} onClick={() => add(c)} className="h-12 flex-1 rounded-2xl" style={{ background: col, opacity: guess.includes(c) ? 0.3 : 1 }} aria-label={`colour ${c + 1}`} />
        ))}
      </div>
      <button onClick={submit} disabled={guess.length < 4} className="rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-40">
        Check
      </button>
    </div>
  );
}

function TargetGame({ p, onDone }: { p: TargetPuzzle; onDone: Done }) {
  type Tile = { id: number; v: number };
  const initial = p.numbers.map((v, id) => ({ id, v }));
  const [tiles, setTiles] = useState<Tile[]>(initial);
  const [steps, setSteps] = useState<{ before: Tile[]; text: string }[]>([]);
  const [first, setFirst] = useState<number | null>(null);
  const [op, setOp] = useState<Op | null>(null);
  const [msg, setMsg] = useState<string | null>(null);
  const [nextId, setNextId] = useState(100);

  const tap = (id: number) => {
    setMsg(null);
    if (first === null || op === null) return setFirst(first === id ? null : id);
    if (id === first) return;
    const a = tiles.find((x) => x.id === first)!;
    const b = tiles.find((x) => x.id === id)!;
    let v: number | null = null;
    if (op === '+') v = a.v + b.v;
    if (op === '−') v = a.v - b.v > 0 ? a.v - b.v : null;
    if (op === '×') v = a.v * b.v;
    if (op === '÷') v = b.v !== 0 && a.v % b.v === 0 ? a.v / b.v : null;
    if (v === null) {
      setMsg(op === '−' ? 'Keep it above zero — try the bigger number first' : 'That doesn’t divide evenly');
      setOp(null);
      return;
    }
    const made = { id: nextId, v };
    setNextId((n) => n + 1);
    const next = [...tiles.filter((x) => x.id !== a.id && x.id !== b.id), made];
    setSteps([...steps, { before: tiles, text: `${a.v} ${op} ${b.v} = ${v}` }]);
    setTiles(next);
    setFirst(made.id);
    setOp(null);
    if (v === p.target) setTimeout(() => onDone(true, 0), 600);
  };
  const undo = () => {
    const last = steps[steps.length - 1];
    if (!last) return;
    setTiles(last.before);
    setSteps(steps.slice(0, -1));
    setFirst(null);
    setOp(null);
  };
  const closest = tiles.reduce((a, b) => (Math.abs(b.v - p.target) < Math.abs(a.v - p.target) ? b : a));

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-3xl bg-[var(--mm-primary)] py-5 text-center text-white">
        <div className="text-xs font-bold uppercase tracking-[0.2em] opacity-80">Target</div>
        <div className="text-6xl font-extrabold tabular-nums">{p.target}</div>
        <div className="text-xs opacity-80">closest so far: {closest.v}</div>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {tiles.map((x) => (
          <motion.button
            key={x.id}
            layout
            whileTap={{ scale: 0.9 }}
            onClick={() => tap(x.id)}
            className={`h-16 min-w-16 rounded-2xl px-3 text-2xl font-extrabold tabular-nums ${first === x.id ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'bg-[var(--mm-primary-soft)]'}`}
          >
            {x.v}
          </motion.button>
        ))}
      </div>
      <div className="grid grid-cols-4 gap-2">
        {(['+', '−', '×', '÷'] as Op[]).map((o) => (
          <button key={o} onClick={() => first !== null && setOp(o)} disabled={first === null} className={`h-14 rounded-2xl text-2xl font-extrabold disabled:opacity-30 ${op === o ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'mm-glass'}`}>
            {o}
          </button>
        ))}
      </div>
      {msg && <p className="text-center text-xs font-semibold text-[var(--mm-primary-ink)]">{msg}</p>}
      <div className="flex flex-col gap-1 text-sm text-[var(--mm-soft)]">
        {steps.map((s, k) => (
          <div key={k}>{s.text}</div>
        ))}
      </div>
      <div className="flex gap-2">
        <button onClick={undo} disabled={!steps.length} className="mm-glass flex-1 rounded-full py-2.5 text-sm font-bold disabled:opacity-40">
          Undo
        </button>
        <button
          onClick={() => {
            setTiles(initial);
            setSteps([]);
            setFirst(null);
            setOp(null);
          }}
          className="mm-glass flex-1 rounded-full py-2.5 text-sm font-bold"
        >
          Start over
        </button>
      </div>
      <button onClick={() => onDone(false, 0)} className="text-xs font-bold text-[var(--mm-soft)]">
        Give up & see one way
      </button>
    </div>
  );
}

function SequenceGame({ p, onDone }: { p: SequencePuzzle; onDone: Done }) {
  const [vals, setVals] = useState<string[]>(p.rows.map(() => ''));
  const [ok, setOk] = useState<boolean[]>(p.rows.map(() => false));
  const [active, setActive] = useState(0);
  const [slips, setSlips] = useState(0);
  const [shake, setShake] = useState(0);

  const press = (k: string) => {
    const v = vals[active];
    let next = v;
    if (k === 'C') next = '';
    else if (k === '⌫') next = v.slice(0, -1);
    else next = (v + k).slice(0, 6);
    const copy = [...vals];
    copy[active] = next;
    setVals(copy);
  };
  const check = () => {
    const r = p.rows[active];
    if (Number(vals[active]) === r.answer) {
      const o = [...ok];
      o[active] = true;
      setOk(o);
      const nextRow = o.findIndex((x) => !x);
      if (nextRow < 0) setTimeout(() => onDone(true, slips), 500);
      else setActive(nextRow);
    } else {
      setSlips((s) => s + 1);
      setShake((s) => s + 1);
    }
  };

  return (
    <div className="flex flex-col gap-3">
      {p.rows.map((r, k) => (
        <motion.button
          key={k}
          onClick={() => !ok[k] && setActive(k)}
          animate={k === active && shake ? { x: [0, -8, 8, -5, 5, 0] } : {}}
          transition={{ duration: 0.3 }}
          className={`flex flex-wrap items-center gap-x-2 rounded-2xl px-4 py-3 text-left text-xl font-extrabold tabular-nums ${k === active ? 'border-2 border-[var(--mm-primary)]' : 'mm-glass'}`}
        >
          {r.shown.join(', ')},
          <span className={`min-w-[52px] rounded-xl px-2 text-center ${ok[k] ? 'bg-emerald-500 text-white' : 'bg-[var(--mm-primary-soft)]'}`}>{vals[k] || '?'}</span>
        </motion.button>
      ))}
      <div className="mt-2">
        <Keypad onKey={press} />
      </div>
      <button onClick={check} disabled={!vals[active]} className="rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-40">
        Check
      </button>
      <button onClick={() => onDone(false, slips)} className="text-xs font-bold text-[var(--mm-soft)]">
        Give up & see the patterns
      </button>
    </div>
  );
}
