// Saves this phone's push address for the logged-in person.
import { caller, fail, json } from '@/lib/server/coach';

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  const body = await request.json().catch(() => null);
  const sub = body?.subscription;
  const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint : '';
  const p256dh = sub?.keys?.p256dh;
  const auth = sub?.keys?.auth;
  if (!/^https:\/\//.test(endpoint) || endpoint.length > 1000 || typeof p256dh !== 'string' || typeof auth !== 'string') {
    return fail('That doesn’t look like a push subscription');
  }
  // one phone = one owner: whoever logged in on it last
  const { error } = await who.sb.from('push_subscriptions').upsert(
    { user_id: who.user.id, endpoint, p256dh, auth, device: String(body?.device ?? '').slice(0, 60) || null, created_at: new Date().toISOString() },
    { onConflict: 'endpoint' },
  );
  if (error) return fail('Couldn’t save — has 0005_release5_notifications.sql been run?', 500);
  await who.sb.from('notify_settings').upsert({ user_id: who.user.id }, { onConflict: 'user_id', ignoreDuplicates: true });
  return json({ ok: true });
}
