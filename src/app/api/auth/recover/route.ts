// Forgot PIN: the person proves it's them with their private recovery code,
// chooses a new PIN, and gets a fresh recovery code (the old one stops working).
import { admin, parseSide, isPin, bad, newRecoveryCode, hashCode } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const side = parseSide(body.side);
  if (!side) return bad('Unknown person');
  if (!isPin(body.pin)) return bad('PIN must be 6 digits');
  if (typeof body.code !== 'string' || body.code.length < 8) return bad('Enter your recovery code');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  const { data: rec } = await sb.from('recovery_codes').select('code_hash').eq('side', side).maybeSingle();
  if (!rec || rec.code_hash !== hashCode(body.code)) {
    await new Promise((r) => setTimeout(r, 800)); // slow down guessing
    return bad('That recovery code doesn’t match', 401);
  }

  const { data: profile } = await sb.from('profiles').select('id').eq('side', side).maybeSingle();
  if (!profile) return bad('No account yet', 404);
  const { error } = await sb.auth.admin.updateUserById(profile.id, { password: body.pin });
  if (error) return bad('Could not save the PIN', 500);

  const code = newRecoveryCode();
  await sb.from('recovery_codes').upsert({ side, code_hash: hashCode(code), created_at: new Date().toISOString() });
  return Response.json({ ok: true, recoveryCode: code });
}
