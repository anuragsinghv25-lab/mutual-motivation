// Join the waitlist. Email is optional for now (we'll write when a spot opens — later).
import { admin, bad } from '@/lib/server/admin';

export async function POST(request: Request) {
  const body = await request.json().catch(() => ({}));
  const name = typeof body.name === 'string' ? body.name.trim().slice(0, 60) : '';
  const email = typeof body.email === 'string' && body.email.trim() ? body.email.trim().toLowerCase().slice(0, 120) : null;
  const goal = typeof body.goal === 'string' && body.goal.trim() ? body.goal.trim().slice(0, 300) : null;
  if (!name) return bad('Tell us your name');
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('That email doesn’t look right');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);
  // light spam guard: at most 60 new entries an hour across everyone
  const { count } = await sb.from('waitlist').select('id', { count: 'exact', head: true }).gte('created_at', new Date(Date.now() - 3_600_000).toISOString());
  if ((count ?? 0) >= 60) return bad('Lots of people joining right now — try again in a bit 💛', 429);
  const { error } = await sb.from('waitlist').insert({ name, email, goal });
  if (error && !/duplicate|unique/i.test(error.message)) return bad('Couldn’t save. Try again?', 500);
  return Response.json({ ok: true, already: Boolean(error) });
}
