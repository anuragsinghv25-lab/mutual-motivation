// Forgot PIN: @username + private recovery code → new PIN and a fresh recovery code.
import { admin, bad, cleanUsername, isPin, isUsername, newRecoveryCode, hashCode, isLocked, recordFailure, clearFailures, logEvent, findAccount, passwordSession, LOCKED_MESSAGE } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const username = cleanUsername(body.username);
  if (!isUsername(username)) return bad('Check your @username');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  if (typeof body.code !== 'string' || body.code.length < 8) return bad('Enter your recovery code');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  if (await isLocked(sb, username, 'recovery')) return bad(LOCKED_MESSAGE, 429);
  const account = await findAccount(sb, username);
  const { data: rec } = account ? await sb.from('pin_recovery').select('code_hash').eq('user_id', account.id).maybeSingle() : { data: null };
  if (!account || !rec || rec.code_hash !== hashCode(body.code)) {
    await recordFailure(sb, username, 'recovery');
    return bad('That @username and recovery code don’t match', 401);
  }
  await clearFailures(sb, username, 'recovery');

  const { error } = await sb.auth.admin.updateUserById(account.id, { password: body.pin });
  if (error) return bad('Could not save the PIN', 500);
  const code = newRecoveryCode();
  await sb.from('pin_recovery').upsert({ user_id: account.id, code_hash: hashCode(code), created_at: new Date().toISOString() });
  await sb.from('profiles').update({ pin_set: true }).eq('id', account.id);
  await logEvent(sb, account.id, 'pin_recovered');
  return Response.json({ ok: true, recoveryCode: code, side: account.side, session: await passwordSession(account.email, body.pin) });
}
