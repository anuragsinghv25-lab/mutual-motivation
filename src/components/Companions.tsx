'use client';

import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import Mascot from './Mascot';
import { Card, Label } from './ui';
import { BottomSheet } from '@astryxdesign/core/BottomSheet';
import { inviteUrl, whatsappInvite, cleanUsername, usernameOk, usernameAvailable, type useCompanions, type Side } from '@/lib/account';

type Comp = ReturnType<typeof useCompanions>;

const daysLeft = (iso: string) => Math.max(0, Math.ceil((Date.parse(iso) - Date.now()) / 86_400_000));
const since = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });

/** Top of Together: your companion, or how to get one. */
export function CompanionCard({ mode, myName, comp }: { mode: Side; myName: string; comp: Comp }) {
  const [target, setTarget] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);
  const [link, setLink] = useState<string | null>(null);
  const [confirmEnd, setConfirmEnd] = useState(false);
  const c = comp.companion;
  const out = comp.outgoing && comp.outgoing.state !== 'accepted' ? comp.outgoing : null;

  if (!comp.ready) {
    return (
      <Card>
        <div className="h-16 animate-pulse rounded-2xl bg-[var(--mm-primary-soft)]" />
      </Card>
    );
  }

  if (c) {
    return (
      <Card>
        <div className="flex items-center gap-3">
          <Mascot mode={c.side ?? (mode === 'her' ? 'him' : 'her')} mood="happy" size={56} />
          <div className="flex-1">
            <Label>Your companion</Label>
            <div className="text-lg font-extrabold leading-tight">{c.display_name}</div>
            <div className="text-xs text-[var(--mm-soft)]">
              {c.username ? `@${c.username} · ` : ''}since {since(c.since)}
            </div>
          </div>
        </div>
        {!confirmEnd ? (
          <button onClick={() => setConfirmEnd(true)} className="mt-3 text-xs font-bold text-[var(--mm-soft)] underline underline-offset-4">
            End companionship
          </button>
        ) : (
          <div className="mt-3 rounded-2xl bg-[var(--mm-primary-soft)] p-3 text-sm">
            <div className="font-bold">End your companionship with {c.display_name}?</div>
            <p className="mt-1 text-xs text-[var(--mm-soft)]">Sharing stops right away for both of you. Your own goals, focus and progress stay with you. You can add someone new later.</p>
            <div className="mt-3 flex gap-2">
              <button
                onClick={async () => {
                  setBusy(true);
                  const e = await comp.end();
                  setBusy(false);
                  setConfirmEnd(false);
                  if (e) setMsg(e);
                }}
                disabled={busy}
                className="flex-1 rounded-full bg-[var(--mm-ink)] py-2 text-xs font-bold text-[var(--mm-bg)]"
              >
                {busy ? 'Ending…' : 'Yes, end it'}
              </button>
              <button onClick={() => setConfirmEnd(false)} className="flex-1 rounded-full py-2 text-xs font-bold">
                Keep
              </button>
            </div>
          </div>
        )}
        {msg && <p className="mt-2 text-xs font-semibold text-[var(--mm-primary-ink)]">{msg}</p>}
      </Card>
    );
  }

  const sendWhatsApp = async () => {
    setBusy(true);
    setMsg(null);
    const r = await comp.createLink();
    setBusy(false);
    if (r.error || !r.token) return setMsg(r.error ?? 'Couldn’t make a link');
    const url = inviteUrl(r.token);
    setLink(url);
    window.open(whatsappInvite(myName, url), '_blank');
  };

  return (
    <Card>
      <div className="flex items-center gap-3">
        <Mascot mode={mode} mood="thinking" size={56} />
        <div className="flex-1">
          <Label>Companion</Label>
          <div className="text-lg font-extrabold leading-tight">Invite someone to keep you going</div>
        </div>
      </div>

      {out ? (
        <div className="mt-4 rounded-2xl bg-[var(--mm-primary-soft)] p-4">
          <div className="text-sm font-bold">{out.kind === 'link' ? 'Invite link sent' : `Request to ${out.target}`}</div>
          <div className="mt-0.5 text-xs text-[var(--mm-soft)]">
            {out.state === 'waiting'
              ? `Waiting · expires in ${daysLeft(out.expires_at)} ${daysLeft(out.expires_at) === 1 ? 'day' : 'days'}`
              : 'Request expired'}
          </div>
          {link && out.kind === 'link' && out.state === 'waiting' && (
            <button
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(link);
                  setMsg('Link copied ✓');
                } catch {}
              }}
              className="mt-2 block text-xs font-bold text-[var(--mm-primary-ink)] underline underline-offset-4"
            >
              Copy link
            </button>
          )}
          <div className="mt-3 flex gap-2">
            {out.state === 'waiting' ? (
              <>
                <button onClick={() => void comp.cancel()} className="flex-1 rounded-full bg-[var(--mm-card)] py-2 text-xs font-bold">
                  Cancel
                </button>
                {out.kind === 'direct' && (
                  <a
                    href={`https://wa.me/?text=${encodeURIComponent(`I sent you a companion request on tiny steps 🤝 Open ${location.origin} to accept!`)}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex-1 rounded-full bg-[#25D366] py-2 text-center text-xs font-bold text-white"
                  >
                    Nudge on WhatsApp
                  </a>
                )}
              </>
            ) : (
              <>
                <button
                  onClick={async () => {
                    const t = out.target;
                    await comp.cancel();
                    if (out.kind === 'direct') setTarget(t);
                  }}
                  className="flex-1 rounded-full bg-[var(--mm-ink)] py-2 text-xs font-bold text-[var(--mm-bg)]"
                >
                  Send again
                </button>
                <button onClick={() => void comp.cancel()} className="flex-1 rounded-full bg-[var(--mm-card)] py-2 text-xs font-bold">
                  Remove
                </button>
              </>
            )}
          </div>
        </div>
      ) : (
        <div className="mt-4 flex flex-col gap-3">
          <button onClick={() => void sendWhatsApp()} disabled={busy} className="flex h-12 items-center justify-center gap-2 rounded-full bg-[#25D366] text-sm font-bold text-white disabled:opacity-50">
            {busy ? 'Making a link…' : 'Invite on WhatsApp'}
          </button>
          <div className="text-center text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--mm-soft)]">or, if they’re already here</div>
          <div className="flex gap-2">
            <input
              value={target}
              onChange={(e) => setTarget(e.target.value)}
              placeholder="email or @username"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              className="h-12 flex-1 rounded-full bg-[var(--mm-primary-soft)] px-4 text-sm font-semibold outline-none placeholder:text-[var(--mm-soft)]"
            />
            <button
              disabled={busy || target.trim().length < 3}
              onClick={async () => {
                setBusy(true);
                setMsg(null);
                const e = await comp.send(target);
                setBusy(false);
                if (e) setMsg(e);
                else {
                  setMsg('Request sent 🤝 If they’re on tiny steps, they’ll see it next time they open the app.');
                  setTarget('');
                }
              }}
              className="h-12 rounded-full bg-[var(--mm-ink)] px-5 text-sm font-bold text-[var(--mm-bg)] disabled:opacity-40"
            >
              Send
            </button>
          </div>
        </div>
      )}
      {msg && <p className="mt-3 text-xs font-semibold text-[var(--mm-primary-ink)]">{msg}</p>}
    </Card>
  );
}

/** Pops up when someone sent you a request. */
export function IncomingPrompt({ mode, comp }: { mode: Side; comp: Comp }) {
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [hidden, setHidden] = useState<string[]>([]);
  const r = comp.incoming.find((x) => !hidden.includes(x.id));
  return (
    <AnimatePresence>
      {r && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-3 sm:items-center">
          <motion.div initial={{ y: 60 }} animate={{ y: 0 }} exit={{ y: 60 }} className="mm-card w-full max-w-md p-6 text-center">
            <div className="flex justify-center">
              <Mascot mode={r.side ?? (mode === 'her' ? 'him' : 'her')} mood="cheer" size={110} />
            </div>
            <div className="mt-3 text-xl font-extrabold leading-tight">{r.name} wants to be your companion 🤝</div>
            {r.username && <div className="mt-1 text-sm font-semibold text-[var(--mm-soft)]">@{r.username}</div>}
            <p className="mt-3 text-sm text-[var(--mm-soft)]">You’d be able to share progress, answer questions together, send letters and cheer each other on. Private things stay private.</p>
            {comp.companion && <p className="mt-2 text-xs font-semibold text-[var(--mm-primary-ink)]">You already have a companion — end that first to accept.</p>}
            {err && <p className="mt-2 text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
            <div className="mt-5 flex flex-col gap-2">
              <button
                disabled={busy || Boolean(comp.companion)}
                onClick={async () => {
                  setBusy(true);
                  setErr(null);
                  const e = await comp.respond(r.id, true);
                  setBusy(false);
                  if (e) setErr(e);
                }}
                className="h-12 rounded-full bg-[var(--mm-primary)] text-sm font-bold text-white disabled:opacity-40"
              >
                {busy ? 'Connecting…' : 'Accept'}
              </button>
              <button
                disabled={busy}
                onClick={async () => {
                  await comp.respond(r.id, false);
                  setHidden((h) => [...h, r.id]);
                }}
                className="h-12 rounded-full bg-[var(--mm-primary-soft)] text-sm font-bold"
              >
                Decline
              </button>
              <div className="mt-1 flex justify-center gap-6">
                <button onClick={() => setHidden((h) => [...h, r.id])} className="text-xs font-bold text-[var(--mm-soft)]">
                  Later
                </button>
                <button
                  onClick={async () => {
                    await comp.block(r.from_id);
                    setHidden((h) => [...h, r.id]);
                  }}
                  className="text-xs font-bold text-[var(--mm-soft)] underline underline-offset-4"
                >
                  Block
                </button>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

/** "Choose your companion" — opened from Share progress when you don't have one yet. */
export function ChooseCompanionSheet({ myName, comp, open, onOpenChange }: { myName: string; comp: Comp; open: boolean; onOpenChange: (v: boolean) => void }) {
  const [name, setName] = useState('');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);
  const u = cleanUsername(name);
  const out = comp.outgoing && comp.outgoing.state === 'waiting' ? comp.outgoing : null;

  const close = (v: boolean) => {
    onOpenChange(v);
    if (!v) {
      setErr(null);
      setSentTo(null);
      setName('');
    }
  };

  const send = async () => {
    if (!usernameOk(u) || busy) return;
    setBusy(true);
    setErr(null);
    if (await usernameAvailable(u)) {
      setBusy(false);
      return setErr(`No account called @${u}. Check the spelling, or invite them on WhatsApp.`);
    }
    const e = await comp.send(`@${u}`);
    setBusy(false);
    if (e) return setErr(e);
    setSentTo(u);
  };

  const whatsapp = async () => {
    setBusy(true);
    const r = await comp.createLink();
    setBusy(false);
    if (r.error || !r.token) return setErr(r.error ?? 'Couldn’t make a link');
    window.open(whatsappInvite(myName, inviteUrl(r.token)), '_blank');
  };

  return (
    <BottomSheet isOpen={open} onOpenChange={close} label="Choose your companion" height="hug">
      <div className="mm-root flex flex-col gap-4 px-1 pb-4" style={{ background: 'transparent' }}>
        {sentTo ? (
          <motion.div initial={{ scale: 0.9, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="py-6 text-center">
            <div className="text-5xl">🤝</div>
            <div className="mt-3 text-xl font-extrabold">Request sent to @{sentTo}</div>
            <p className="mt-1 text-sm text-[var(--mm-soft)]">They’ll get a notification to accept or decline. Once they accept, tap <b>Share progress</b> and they’ll be asked to share for 24 hours.</p>
            <button onClick={() => close(false)} className="mt-5 h-12 w-full rounded-full bg-[var(--mm-ink)] text-sm font-bold text-[var(--mm-bg)]">
              Done
            </button>
          </motion.div>
        ) : out ? (
          <div className="py-2">
            <div className="text-xl font-extrabold">Waiting for {out.target}</div>
            <p className="mt-1 text-sm text-[var(--mm-soft)]">Your companion request is still open. Once they accept, you can share progress. You can only have one request open at a time.</p>
            <div className="mt-4 flex gap-2">
              <button onClick={() => void comp.cancel()} className="h-12 flex-1 rounded-full bg-[var(--mm-primary-soft)] text-sm font-bold text-[var(--mm-primary-ink)]">
                Cancel request
              </button>
              <button onClick={() => close(false)} className="h-12 flex-1 rounded-full bg-[var(--mm-ink)] text-sm font-bold text-[var(--mm-bg)]">
                OK
              </button>
            </div>
          </div>
        ) : (
          <>
            <div>
              <div className="text-xl font-extrabold">First, choose a companion</div>
              <p className="mt-1 text-sm text-[var(--mm-soft)]">You can share progress with your companion. Type their @username — they’ll get a request to accept or decline.</p>
            </div>
            <div className="flex h-12 items-center rounded-full bg-[var(--mm-primary-soft)] px-4">
              <span className="font-bold text-[var(--mm-soft)]">@</span>
              <input
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  setErr(null);
                }}
                onKeyDown={(e) => e.key === 'Enter' && void send()}
                placeholder="username"
                autoCapitalize="none"
                autoCorrect="off"
                spellCheck={false}
                className="h-full flex-1 bg-transparent pl-1 text-base font-semibold outline-none placeholder:text-[var(--mm-soft)]"
              />
            </div>
            {err && <p className="-mt-2 text-center text-sm font-semibold text-[var(--mm-primary-ink)]">{err}</p>}
            <button
              onClick={() => void send()}
              disabled={!usernameOk(u) || busy}
              className="h-12 rounded-full bg-[var(--mm-ink)] text-sm font-bold text-[var(--mm-bg)] disabled:opacity-40"
            >
              {busy ? 'Sending…' : 'Send companion request'}
            </button>
            <div className="text-center text-[11px] font-bold uppercase tracking-[0.15em] text-[var(--mm-soft)]">not on tiny steps yet?</div>
            <button onClick={() => void whatsapp()} disabled={busy} className="h-12 rounded-full bg-[#25D366] text-sm font-bold text-white disabled:opacity-50">
              Invite on WhatsApp
            </button>
          </>
        )}
      </div>
    </BottomSheet>
  );
}
