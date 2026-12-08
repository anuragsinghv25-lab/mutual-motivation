// First time only: the person chooses their own PIN. Nobody else ever sees it.
// Returns a one-time recovery code that only they keep.
import { admin, parseSide, isPin, bad, EMAIL, newRecoveryCode, hashCode, logEvent } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const side = parseSide(body.side);
  if (!side) return bad('Unknown person');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  const { data: profile } = await sb.from('profiles').select('id, pin_set').eq('side', side).maybeSingle();
  if (profile?.pin_set) return bad('This PIN is already set. Use “Forgot PIN?” instead.', 409);

  if (profile) {
    // Account exists but was reset to "not set" (see SETUP.md) → set the new PIN.
    const { error } = await sb.auth.admin.updateUserById(profile.id, { password: body.pin });
    if (error) return bad('Could not save the PIN', 500);
  } else {
    // Very first time → create the login. The database trigger creates the profile.
    const { error } = await sb.auth.admin.createUser({ email: EMAIL[side], password: body.pin, email_confirm: true });
    if (error) return bad(/already/i.test(error.message) ? 'Someone just set this up. Try logging in.' : 'Could not create the login', 409);
  }

  const code = newRecoveryCode();
  await sb.from('recovery_codes').upsert({ side, code_hash: hashCode(code), created_at: new Date().toISOString() });
  await sb.from('profiles').update({ pin_set: true }).eq('side', side);
  await logEvent(sb, side, 'pin_set');
  return Response.json({ ok: true, recoveryCode: code });
}
