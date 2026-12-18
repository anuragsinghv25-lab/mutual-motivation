'use client';

import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { HugeiconsIcon } from '@hugeicons/react';
import { LockIcon, Mail01Icon } from '@hugeicons/core-free-icons';
import Mascot from './Mascot';
import { Card, Label } from './ui';
import { THEMES, partnerColor, type Mode } from '@/lib/theme';
import { useSolo } from '@/lib/solo';
import {
  canNudge,
  needsSafety,
  saveFeeling,
  sendThinkingOfYou,
  useLetters,
  useNudges,
  useQuestion,
  type Feeling,
} from '@/lib/companion';

type Side = Exclude<Mode, 'neutral'>;
const LEVEL_NAME = ['', 'light', 'personal', 'deeper'];

/* ───────────────────────── shared question ───────────────────────── */

export function QuestionCard({ mode, userId, solo = false }: { mode: Side; userId: string | null; solo?: boolean }) {
  const t = THEMES[mode];
  const q = useQuestion(userId);
  const [draft, setDraft] = useState('');
  const [saving, setSaving] = useState(false);
  const [demoPartner] = useState(true);

  if (!q.ready) {
    return (
      <Card>
        <Label>Question</Label>
        <div className="mt-3 h-6 w-3/4 animate-pulse rounded-full bg-[var(--mm-primary-soft)]" />
      </Card>
    );
  }
  if (!q.question) return null;

  const partnerDone = solo ? true : q.live ? q.partnerAnswered : demoPartner;
  const both = Boolean(q.mine) && partnerDone;
  const deeperAsked = q.levels.me > q.question.level;
  const partnerWantsDeeper = q.levels.partner > q.question.level && !deeperAsked;

  const submit = async () => {
    if (!draft.trim() || saving) return;
    setSaving(true);
    await q.answer(draft.trim().slice(0, 600));
    setSaving(false);
  };

  return (
    <Card>
      <div className="flex items-center justify-between">
        <Label>{solo ? 'Journal prompt' : `Question · ${LEVEL_NAME[q.question.level]}`}</Label>
        <span className="mm-chip">every 2–3 days</span>
      </div>
      <p className="mt-3 text-lg font-bold leading-snug">{q.question.text}</p>

      {!q.mine ? (
        <div className="mt-3 flex flex-col gap-2">
          <textarea
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            rows={2}
            maxLength={600}
            placeholder="Your answer…"
            className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none placeholder:text-[var(--mm-soft)]"
          />
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1 text-xs font-semibold text-[var(--mm-soft)]">
              <HugeiconsIcon icon={LockIcon} size={14} />
              {solo ? 'Only you see this' : partnerDone ? `${t.partner} answered · hidden till you do` : `${t.partner} hasn’t answered yet`}
            </span>
            <button
              onClick={() => void submit()}
              disabled={!draft.trim() || saving}
              className="shrink-0 rounded-full bg-[var(--mm-primary)] px-4 py-2 text-sm font-bold text-white disabled:opacity-40"
            >
              {saving ? '…' : partnerDone && !solo ? 'Reveal' : 'Save'}
            </button>
          </div>
        </div>
      ) : (
        <motion.div initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 flex flex-col gap-2">
          <div className="self-end whitespace-pre-wrap rounded-2xl rounded-br-md bg-[var(--mm-primary)] px-3 py-2 text-sm text-white">{q.mine}</div>
          {solo ? (
            <div className="self-start text-xs font-semibold text-[var(--mm-soft)]">Saved privately · a new prompt in a couple of days</div>
          ) : both ? (
            <div className="self-start whitespace-pre-wrap rounded-2xl rounded-bl-md px-3 py-2 text-sm text-white" style={{ background: partnerColor[mode] }}>
              {q.live ? q.theirs : `(${t.partner}’s real answer shows here)`}
            </div>
          ) : (
            <div className="self-start rounded-2xl rounded-bl-md bg-[var(--mm-primary-soft)] px-3 py-2 text-xs font-semibold text-[var(--mm-soft)]">
              Waiting for {t.partner} · you’ll both see each other’s answer then
            </div>
          )}
        </motion.div>
      )}

      {q.live && !solo && q.question.level < 3 && (
        <div className="mt-4 flex items-center justify-between border-t border-[var(--mm-line)] pt-3">
          <span className="text-xs font-semibold text-[var(--mm-soft)]">
            {deeperAsked
              ? q.levels.partner > q.question.level
                ? 'You both said yes · next question goes deeper'
                : `Waiting for ${t.partner} to say yes too`
              : partnerWantsDeeper
                ? `${t.partner} would like deeper questions`
                : 'Deeper questions only if you both want'}
          </span>
          <button
            onClick={() => void q.setMyLevel(deeperAsked ? q.question!.level : q.question!.level + 1)}
            className="shrink-0 text-xs font-bold text-[var(--mm-primary-ink)] underline underline-offset-4"
          >
            {deeperAsked ? 'Undo' : 'Go deeper'}
          </button>
        </div>
      )}
    </Card>
  );
}

/* ───────────────────────── "Open when" letters ───────────────────────── */

const OCCASIONS = [
  'when you doubt yourself',
  'when you miss me',
  'when you can’t focus',
  'when you had a bad day',
  'when you achieve something',
  'when you can’t sleep',
];

export function LettersCard({ mode, userId }: { mode: Side; userId: string | null }) {
  const t = THEMES[mode];
  const L = useLetters(userId);
  const [reading, setReading] = useState<{ occasion: string; body: string } | null>(null);
  const [writing, setWriting] = useState(false);
  const [occasion, setOccasion] = useState(OCCASIONS[0]);
  const [body, setBody] = useState('');
  const [msg, setMsg] = useState<string | null>(null);

  const send = async () => {
    if (body.trim().length < 3) return;
    const err = await L.write(occasion, body.trim().slice(0, 4000));
    if (err) setMsg(err);
    else {
      setBody('');
      setWriting(false);
      setMsg(`Sealed 💌 ${t.partner} will see it in their “open when” list.`);
    }
  };

  return (
    <Card>
      <div className="flex items-center gap-3">
        <div className="grid h-11 w-11 place-items-center rounded-2xl bg-[var(--mm-accent-soft)]" style={{ color: 'var(--mm-accent)' }}>
          <HugeiconsIcon icon={Mail01Icon} size={22} />
        </div>
        <div className="flex-1">
          <div className="font-extrabold">Open when…</div>
          <div className="text-xs font-semibold text-[var(--mm-soft)]">Letters for the right moment</div>
        </div>
        <button onClick={() => setWriting((w) => !w)} className="rounded-full bg-[var(--mm-primary)] px-3 py-1.5 text-xs font-bold text-white">
          {writing ? 'Close' : 'Write'}
        </button>
      </div>

      {writing && (
        <div className="mt-4 flex flex-col gap-2">
          <div className="text-xs font-bold text-[var(--mm-soft)]">For {t.partner}, open…</div>
          <div className="flex flex-wrap gap-1.5">
            {OCCASIONS.map((o) => (
              <button
                key={o}
                onClick={() => setOccasion(o)}
                className={`rounded-full px-3 py-1.5 text-xs font-bold ${occasion === o ? 'bg-[var(--mm-ink)] text-[var(--mm-bg)]' : 'mm-glass'}`}
              >
                {o}
              </button>
            ))}
          </div>
          <textarea
            value={body}
            onChange={(e) => setBody(e.target.value)}
            rows={5}
            maxLength={4000}
            placeholder={`Dear ${t.partner}…`}
            className="resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none placeholder:text-[var(--mm-soft)]"
          />
          <button onClick={() => void send()} disabled={body.trim().length < 3} className="rounded-full bg-[var(--mm-primary)] py-2.5 text-sm font-bold text-white disabled:opacity-40">
            Seal it 💌
          </button>
          <p className="text-[11px] text-[var(--mm-soft)]">{t.partner} only sees the “open when…” line until they open it. You’ll know when they do.</p>
        </div>
      )}
      {msg && <p className="mt-3 text-xs font-semibold text-[var(--mm-primary-ink)]">{msg}</p>}

      <div className="mt-4 flex flex-col gap-2">
        {L.sealed.length === 0 && L.opened.length === 0 && <p className="text-sm text-[var(--mm-soft)]">No letters for you yet</p>}
        {L.sealed.map((s) => (
          <motion.button
            key={s.id}
            whileTap={{ scale: 0.97 }}
            onClick={async () => setReading({ occasion: s.occasion, body: await L.open(s.id) })}
            className="flex items-center justify-between rounded-2xl bg-[var(--mm-primary-soft)] px-4 py-3 text-left"
          >
            <span className="text-sm font-bold">✉️ Open {s.occasion}</span>
            <span className="text-xs font-semibold text-[var(--mm-soft)]">sealed</span>
          </motion.button>
        ))}
        {L.opened.slice(0, 5).map((l) => (
          <button key={l.id} onClick={() => setReading({ occasion: l.occasion, body: l.body })} className="flex items-center justify-between rounded-2xl px-4 py-2 text-left">
            <span className="text-sm font-semibold text-[var(--mm-soft)]">📖 {l.occasion}</span>
            <span className="text-xs text-[var(--mm-soft)]">read again</span>
          </button>
        ))}
        {L.written.length > 0 && (
          <div className="mt-1 text-[11px] font-semibold text-[var(--mm-soft)]">
            You wrote {L.written.length} · {L.written.filter((w) => w.opened_at).length} opened
          </div>
        )}
      </div>

      <AnimatePresence>
        {reading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-6"
            style={{ background: mode === 'her' ? 'rgba(255,228,239,0.96)' : 'rgba(8,13,26,0.96)' }}
            onClick={() => setReading(null)}
          >
            <motion.div initial={{ y: 30, rotate: -2 }} animate={{ y: 0, rotate: 0 }} className="mm-card max-h-[75vh] w-full max-w-sm overflow-y-auto p-6" onClick={(e) => e.stopPropagation()}>
              <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-[var(--mm-soft)]">Open {reading.occasion}</div>
              <p className="mt-4 whitespace-pre-wrap text-[16px] leading-relaxed">{reading.body}</p>
              <div className="mt-6 text-right text-sm font-bold">— {t.partner}</div>
              <button onClick={() => setReading(null)} className="mt-6 w-full rounded-full bg-[var(--mm-primary)] py-2.5 text-sm font-bold text-white">
                Close 💛
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  );
}

/* ───────────────────────── nudges ───────────────────────── */

export function NudgeBanner({ mode, userId }: { mode: Side; userId: string | null }) {
  const t = THEMES[mode];
  const { inbox, dismiss } = useNudges(userId);
  const n = inbox[0];
  return (
    <AnimatePresence>
      {n && (
        <motion.button
          key={n.id}
          initial={{ y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: -60, opacity: 0 }}
          onClick={() => void dismiss(n.id)}
          className="fixed inset-x-4 top-4 z-40 mx-auto flex max-w-md items-center gap-3 rounded-3xl bg-[var(--mm-ink)] px-4 py-3 text-left text-[var(--mm-bg)] shadow-[var(--mm-shadow)]"
        >
          <span className="text-2xl">{n.kind === 'thinking_of_you' ? '💭' : '💌'}</span>
          <span className="flex-1 text-sm font-bold">
            {n.kind === 'thinking_of_you' ? `${t.partner} is thinking of you` : `${t.partner} opened your letter`}
          </span>
          <span className="text-xs opacity-60">ok</span>
        </motion.button>
      )}
    </AnimatePresence>
  );
}

/* ───────────────────────── feelings (private) ───────────────────────── */

const FEELINGS: { key: Feeling; emoji: string; label: string }[] = [
  { key: 'anxious', emoji: '😟', label: 'Anxious' },
  { key: 'low', emoji: '😔', label: 'Low' },
  { key: 'overwhelmed', emoji: '🤯', label: 'Too much' },
  { key: 'frustrated', emoji: '😤', label: 'Frustrated' },
  { key: 'drained', emoji: '🪫', label: 'Drained' },
  { key: 'lonely', emoji: '🥺', label: 'Lonely' },
];

export function FeelingsCard({ mode, userId, onHug }: { mode: Side; userId: string | null; onHug: () => void }) {
  const [open, setOpen] = useState<Feeling | null>(null);
  const pick = (f: Feeling) => {
    setOpen(f);
    if (userId) void saveFeeling(f);
  };
  return (
    <Card>
      <Label>How are you feeling?</Label>
      <div className="mt-3 grid grid-cols-3 gap-2">
        {FEELINGS.map((f) => (
          <motion.button key={f.key} whileTap={{ scale: 0.94 }} onClick={() => pick(f.key)} className="mm-glass flex flex-col items-center gap-1 rounded-2xl py-3">
            <span className="text-2xl">{f.emoji}</span>
            <span className="text-xs font-bold">{f.label}</span>
          </motion.button>
        ))}
      </div>
      <p className="mt-3 flex items-center gap-1 text-[11px] font-semibold text-[var(--mm-soft)]">
        <HugeiconsIcon icon={LockIcon} size={12} /> Only you see this. Never shared, never sent to AI.
      </p>
      <AnimatePresence>
        {open && <FeelingTool mode={mode} userId={userId} feeling={open} onClose={() => setOpen(null)} onHug={onHug} />}
      </AnimatePresence>
    </Card>
  );
}

export function SafetyNote() {
  return (
    <div className="mt-4 rounded-2xl bg-[var(--mm-accent-soft)] p-4 text-left text-sm leading-relaxed">
      <div className="font-extrabold">You matter, and you don’t have to carry this alone.</div>
      <p className="mt-1">
        Please talk to someone right now. In India, Tele-MANAS is free and 24×7: call <a href="tel:14416" className="font-extrabold underline">14416</a> or{' '}
        <a href="tel:18008914416" className="font-extrabold underline">1-800-891-4416</a>. If you’re in danger, call <a href="tel:112" className="font-extrabold underline">112</a>.
      </p>
      <p className="mt-1">Calling someone you trust — a friend, family, or each other — helps too.</p>
    </div>
  );
}

function FeelingTool({ mode, userId, feeling, onClose, onHug }: { mode: Side; userId: string | null; feeling: Feeling; onClose: () => void; onHug: () => void }) {
  const t = THEMES[mode];
  const solo = useSolo();
  const [text, setText] = useState('');
  const [step, setStep] = useState(0);
  const [burned, setBurned] = useState(false);
  const [sent, setSent] = useState(false);
  const [napEnds, setNapEnds] = useState<number | null>(null);
  const [now, setNow] = useState(0);
  const savedNote = useRef(false);
  const unsafe = needsSafety(text);

  useEffect(() => {
    if (!napEnds) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [napEnds]);

  const keepNote = () => {
    if (savedNote.current || !text.trim() || !userId || feeling === 'frustrated') return;
    savedNote.current = true;
    void saveFeeling(feeling, text.slice(0, 1000));
  };

  const ground = ['5 things you can see', '4 things you can touch', '3 things you can hear', '2 things you can smell', '1 slow breath'];
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  const napLeft = napEnds ? Math.max(0, Math.round((napEnds - now) / 1000)) : 0;

  let content: React.ReactNode = null;
  if (feeling === 'anxious') {
    content = (
      <>
        <div className="text-xl font-extrabold">Let’s ground you</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">Tap when you’ve found each one.</p>
        <motion.button key={step} initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} onClick={() => setStep((s) => s + 1)} className="mt-5 w-full rounded-3xl bg-[var(--mm-primary-soft)] py-8 text-xl font-extrabold">
          {step < ground.length ? ground[step] : 'You’re here. You’re safe. 💛'}
        </motion.button>
        {step >= ground.length && (
          <button onClick={onHug} className="mt-3 w-full rounded-full bg-[var(--mm-primary)] py-2.5 text-sm font-bold text-white">Breathe with {t.companion}</button>
        )}
      </>
    );
  } else if (feeling === 'low') {
    content = (
      <>
        <div className="text-xl font-extrabold">Come here first 🤗</div>
        <button onClick={onHug} className="mt-3 w-full rounded-full bg-[var(--mm-primary)] py-2.5 text-sm font-bold text-white">Get a hug</button>
        <p className="mt-4 text-sm font-bold">Then, 3 tiny good things from today?</p>
        <textarea value={text} onChange={(e) => setText(e.target.value)} onBlur={keepNote} rows={3} placeholder={'warm chai\na song\nI got out of bed'} className="mt-2 w-full resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none" />
        {lines.length >= 3 && !unsafe && <p className="mt-2 text-sm font-semibold text-[var(--mm-primary-ink)]">See? Even today had light in it. Proud of you.</p>}
      </>
    );
  } else if (feeling === 'overwhelmed') {
    content = (
      <>
        <div className="text-xl font-extrabold">Empty your head</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">One thing per line. Then pick just one.</p>
        <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} onBlur={keepNote} rows={4} className="mt-3 w-full resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none" />
        {lines.length > 1 && !unsafe && (
          <div className="mt-3 flex flex-col gap-1.5">
            {lines.slice(0, 8).map((l, k) => (
              <button key={k} onClick={() => setStep(k + 1)} className={`rounded-2xl px-3 py-2 text-left text-sm font-semibold ${step === k + 1 ? 'bg-[var(--mm-primary)] text-white' : 'mm-glass'}`}>
                {l}
              </button>
            ))}
            {step > 0 && <p className="mt-1 text-sm font-semibold text-[var(--mm-primary-ink)]">Just this one. The rest can wait — they’re written down now.</p>}
          </div>
        )}
      </>
    );
  } else if (feeling === 'frustrated') {
    content = (
      <>
        <div className="text-xl font-extrabold">Let it out</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">Type anything. Nobody will ever read it — it burns.</p>
        <AnimatePresence mode="wait">
          {!burned ? (
            <motion.div key="w" exit={{ opacity: 0, scale: 0.6, y: -40, filter: 'blur(8px)' }} transition={{ duration: 0.8 }}>
              <textarea autoFocus value={text} onChange={(e) => setText(e.target.value)} rows={4} className="mt-3 w-full resize-none rounded-2xl bg-[var(--mm-primary-soft)] px-3 py-2 text-sm outline-none" />
              {!unsafe && (
                <button onClick={() => setBurned(true)} disabled={!text.trim()} className="mt-2 w-full rounded-full bg-[var(--mm-primary)] py-2.5 text-sm font-bold text-white disabled:opacity-40">
                  Burn it 🔥
                </button>
              )}
            </motion.div>
          ) : (
            <motion.p key="b" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="mt-5 text-center text-lg font-extrabold">
              Gone. 🔥 Shoulders down, one deep breath.
            </motion.p>
          )}
        </AnimatePresence>
      </>
    );
  } else if (feeling === 'drained') {
    content = (
      <>
        <div className="text-xl font-extrabold">Rest is allowed</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">Water, then a short power nap. Today can be a minimum day.</p>
        {!napEnds ? (
          <div className="mt-4 grid grid-cols-2 gap-2">
            {[10, 20].map((m) => (
              <button
                key={m}
                onClick={() => {
                  setNow(Date.now());
                  setNapEnds(Date.now() + m * 60_000);
                }}
                className="rounded-2xl bg-[var(--mm-primary)] py-3 text-sm font-bold text-white"
              >
                {m} min nap
              </button>
            ))}
          </div>
        ) : (
          <div className="mt-5 text-center">
            <Mascot mode={mode} mood="sleepy" size={110} />
            <div className="mt-2 text-4xl font-extrabold tabular-nums">
              {Math.floor(napLeft / 60)}:{String(napLeft % 60).padStart(2, '0')}
            </div>
            <p className="mt-1 text-xs text-[var(--mm-soft)]">{napLeft === 0 ? 'Welcome back 🌤️' : 'Keep this screen open'}</p>
          </div>
        )}
      </>
    );
  } else if (feeling === 'lonely' && solo) {
    content = (
      <>
        <div className="text-xl font-extrabold">You’re not alone</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">{t.companion} is right here. And reaching out to one person can change the whole evening.</p>
        <button onClick={onHug} className="mt-4 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white">
          A hug from {t.companion} 🤍
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent('Hey, was just thinking of you 💭 How are you?')}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block w-full rounded-full bg-[#25D366] py-3 text-center text-sm font-bold text-white"
        >
          Message a friend on WhatsApp
        </a>
        <p className="mt-3 text-center text-xs text-[var(--mm-soft)]">Want someone on this journey with you? Invite a companion from Together.</p>
      </>
    );
  } else if (feeling === 'lonely') {
    content = (
      <>
        <div className="text-xl font-extrabold">You’re not alone</div>
        <p className="mt-1 text-sm text-[var(--mm-soft)]">Let {t.partner} know you’re thinking of them. No words needed.</p>
        <button
          onClick={() => {
            if (!canNudge()) return setSent(true);
            void sendThinkingOfYou(userId);
            setSent(true);
          }}
          disabled={sent}
          className="mt-4 w-full rounded-full bg-[var(--mm-primary)] py-3 text-sm font-bold text-white disabled:opacity-60"
        >
          {sent ? `Sent 💭 ${t.partner} will see it` : `💭 Thinking of you, ${t.partner}`}
        </button>
        <a
          href={`https://wa.me/?text=${encodeURIComponent('Thinking of you 💭')}`}
          target="_blank"
          rel="noreferrer"
          className="mt-2 block w-full rounded-full bg-[#25D366] py-3 text-center text-sm font-bold text-white"
        >
          Say it on WhatsApp
        </a>
        <button onClick={onHug} className="mt-2 w-full rounded-full py-2 text-sm font-bold text-[var(--mm-primary-ink)]">Or a hug from {t.companion}</button>
      </>
    );
  }

  return (
    <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-3" onClick={onClose}>
      <motion.div
        initial={{ y: 60 }}
        animate={{ y: 0 }}
        exit={{ y: 60 }}
        className="mm-card max-h-[85vh] w-full max-w-md overflow-y-auto p-6"
        onClick={(e) => e.stopPropagation()}
      >
        {content}
        {unsafe && <SafetyNote />}
        <button onClick={onClose} className="mt-5 w-full text-center text-xs font-bold text-[var(--mm-soft)]">
          Close
        </button>
      </motion.div>
    </motion.div>
  );
}
