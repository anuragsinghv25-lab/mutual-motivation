import { caller, fail, json } from '@/lib/server/coach';

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const body = await request.json().catch(() => null);
  if (typeof body?.endpoint !== 'string') return fail('Missing device');
  await who.sb.from('push_subscriptions').delete().eq('endpoint', body.endpoint).eq('user_id', who.user.id);
  return json({ ok: true });
}
