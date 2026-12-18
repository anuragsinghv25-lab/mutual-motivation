// "Delete my account": removes the login and everything linked to it (goals, focus, answers,
// letters, scores…). The companion simply goes back to solo. Cannot be undone.
import { caller, fail, json } from '@/lib/server/coach';

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const body = await request.json().catch(() => ({}));
  const { data: me } = await who.sb.from('profiles').select('username').eq('id', who.user.id).maybeSingle();
  const typed = String(body.confirm ?? '').trim().replace(/^@/, '').toLowerCase();
  if (!me?.username || typed !== me.username.toLowerCase()) return fail('Type your @username exactly to confirm');
  const { error } = await who.sb.auth.admin.deleteUser(who.user.id);
  if (error) return fail('Couldn’t delete the account. Try again?', 500);
  return json({ ok: true });
}
