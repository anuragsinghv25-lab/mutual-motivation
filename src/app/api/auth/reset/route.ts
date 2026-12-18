// Last resort: the app owner made a one-time code with  select public.issue_reset_for('username');
import { admin, bad, cleanUsername, isPin, isUsername, newRecoveryCode, hashCode, hashResetCode, isLocked, recordFailure, clearFailures, logEvent, findAccount, passwordSession, LOCKED_MESSAGE } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const username = cleanUsername(body.username);
  if (!isUsername(username)) return bad('Check your @username');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  if (typeof body.token !== 'string' || body.token.length < 12) return bad('Enter the reset code');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  if (await isLocked(sb, username, 'reset')) return bad(LOCKED_MESSAGE, 429);
  const account = await findAccount(sb, username);
  const { data: tok } = account ? await sb.from('pin_reset').select('token_hash, expires_at, used_at').eq('user_id', account.id).maybeSingle() : { data: null };
  const valid = account && tok && !tok.used_at && Date.parse(tok.expires_at) > Date.now() && tok.token_hash === hashResetCode(body.token);
  if (!valid || !account) {
    await recordFailure(sb, username, 'reset');
    return bad('That reset code isn’t valid (it works once, for 30 minutes)', 401);
  }
  const { data: used } = await sb.from('pin_reset').update({ used_at: new Date().toISOString() }).eq('user_id', account.id).is('used_at', null).select('user_id');
  if (!used?.length) return bad('That reset code was already used', 409);
  await clearFailures(sb, username, 'reset');

  const { error } = await sb.auth.admin.updateUserById(account.id, { password: body.pin });
  if (error) return bad('Could not save the PIN', 500);
  const code = newRecoveryCode();
  await sb.from('pin_recovery').upsert({ user_id: account.id, code_hash: hashCode(code), created_at: new Date().toISOString() });
  await sb.from('profiles').update({ pin_set: true }).eq('id', account.id);
  await logEvent(sb, account.id, 'pin_owner_reset');
  return Response.json({ ok: true, recoveryCode: code, side: account.side, session: await passwordSession(account.email, body.pin) });
}
