// Last resort: forgot BOTH the PIN and the recovery code.
// The Supabase owner runs `select public.issue_reset('her')` in the SQL Editor and
// passes on the one-time code. It works once, within 30 minutes, 5 tries max.
// The person chooses a new PIN here; their data is untouched and nobody else learns the PIN.
import {
  admin, parseSide, isPin, bad, newRecoveryCode, hashCode, hashResetCode,
  isLocked, recordFailure, clearFailures, logEvent, LOCKED_MESSAGE,
} from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const side = parseSide(body.side);
  if (!side) return bad('Unknown person');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  if (typeof body.token !== 'string' || body.token.replace(/[^A-Za-z0-9]/g, '').length !== 16) return bad('Enter the 16-character reset code');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  if (await isLocked(sb, side, 'reset')) return bad(LOCKED_MESSAGE, 429);
  const { data: tok } = await sb.from('reset_tokens').select('token_hash, expires_at, used_at').eq('side', side).maybeSingle();
  const valid = tok && !tok.used_at && Date.parse(tok.expires_at) > Date.now() && tok.token_hash === hashResetCode(body.token);
  if (!valid) {
    await recordFailure(sb, side, 'reset');
    return bad('That reset code is wrong, used or expired', 401);
  }

  // Burn the code first, so it can never be used twice.
  const { data: burned } = await sb
    .from('reset_tokens')
    .update({ used_at: new Date().toISOString() })
    .eq('side', side)
    .is('used_at', null)
    .select('side');
  if (!burned?.length) return bad('That reset code was already used', 409);
  await clearFailures(sb, side, 'reset');

  const { data: profile } = await sb.from('profiles').select('id').eq('side', side).maybeSingle();
  if (!profile) return bad('No account yet', 404);
  const { error } = await sb.auth.admin.updateUserById(profile.id, { password: body.pin });
  if (error) return bad('Could not save the PIN', 500);

  const code = newRecoveryCode();
  await sb.from('recovery_codes').upsert({ side, code_hash: hashCode(code), created_at: new Date().toISOString() });
  await sb.from('profiles').update({ pin_set: true }).eq('side', side);
  await logEvent(sb, side, 'pin_owner_reset');
  return Response.json({ ok: true, recoveryCode: code });
}
