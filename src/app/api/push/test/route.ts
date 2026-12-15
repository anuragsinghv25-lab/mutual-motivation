// "Send me a test" — only ever to yourself.
import { caller, fail, json } from '@/lib/server/coach';
import { notify, underDailyLimit } from '@/lib/server/push';

export async function POST(request: Request) {
  const who = await caller(request);
  if ('error' in who) return fail(who.error!, 401);
  if (!(await underDailyLimit(who.sb, who.user.id))) return fail('That’s a lot of tests for today 🙂', 429);
  const buddy = who.user.side === 'her' ? 'Mimi' : 'Momo';
  const r = await notify(who.sb, {
    from: who.user.id,
    to: who.user.id,
    kind: 'test',
    ref: String(Date.now()),
    setting: 'nudges',
    force: true,
    message: { title: `${buddy} says hi 👋`, body: 'Notifications are working. See you tomorrow!' },
  });
  return json(r);
}
