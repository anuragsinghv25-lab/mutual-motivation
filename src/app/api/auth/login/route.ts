// @username + PIN sign-in. The browser never learns which email an account uses.
import { admin, bad, cleanUsername, isPin, isUsername, findAccount, passwordSession, isLocked, recordFailure, clearFailures, LOCKED_MESSAGE } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const username = cleanUsername(body.username);
  if (!isUsername(username)) return bad('Check your @username');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  if (await isLocked(sb, username, 'login')) return bad(LOCKED_MESSAGE, 429);
  const account = await findAccount(sb, username);
  const session = account?.email ? await passwordSession(account.email, body.pin) : null;
  if (!session) {
    await recordFailure(sb, username, 'login');
    return bad('That @username and PIN don’t match', 401);
  }
  await clearFailures(sb, username, 'login');
  return Response.json({ ok: true, session });
}
