// New account with @username + PIN (no email needed). Returns a private recovery code once.
import { randomUUID } from 'node:crypto';
import { hasRoom } from '@/lib/server/limits';
import { admin, bad, cleanUsername, isPin, isUsername, newRecoveryCode, hashCode, logEvent, passwordSession } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const username = cleanUsername(body.username);
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 40) : '';
  const side = body.side === 'her' || body.side === 'him' ? body.side : null;
  if (!isUsername(username)) return bad('Usernames are 3–20 letters, numbers, dots or underscores');
  if (!name) return bad('Tell us your name');
  if (!side) return bad('Pick Mimi or Momo');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  if (!(await hasRoom(sb))) return bad('The beta is full right now (30 people). Ask the person who invited you to check back soon 💛', 403);
  const { data: taken } = await sb.from('profiles').select('id').ilike('username', username).maybeSingle();
  if (taken) return bad('That @username is taken — try another', 409);

  // a private, never-emailed login address; people only ever see their @username
  const email = `pin-${randomUUID()}@pin.inscapio.in`;
  const { data: created, error } = await sb.auth.admin.createUser({ email, password: body.pin, email_confirm: true, user_metadata: { name } });
  if (error || !created.user) return bad('Couldn’t create the account. Try again?', 500);

  const { error: pErr } = await sb.from('profiles').upsert({ id: created.user.id, username, display_name: name, side, pin_set: true, email: null });
  if (pErr) {
    await sb.auth.admin.deleteUser(created.user.id);
    return bad(/duplicate|unique/i.test(pErr.message) ? 'That @username was just taken — try another' : 'Couldn’t create the account', 409);
  }
  const code = newRecoveryCode();
  await sb.from('pin_recovery').upsert({ user_id: created.user.id, code_hash: hashCode(code), created_at: new Date().toISOString() });
  await logEvent(sb, created.user.id, 'pin_set');
  const session = await passwordSession(email, body.pin);
  return Response.json({ ok: true, recoveryCode: code, session });
}
