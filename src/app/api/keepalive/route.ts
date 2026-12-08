// Daily keep-alive for the Supabase free plan (projects pause after 7 idle days).
// Vercel Cron calls this once a day — see vercel.json.
import { connection } from 'next/server';

export async function GET(request: Request) {
  await connection(); // always run at request time, never prerender
  const secret = process.env.CRON_SECRET;
  if (secret && request.headers.get('authorization') !== `Bearer ${secret}`) {
    return Response.json({ ok: false }, { status: 401 });
  }

  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const url = raw ? new URL(raw.trim()).origin : undefined;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return Response.json({ ok: false, reason: 'supabase not configured' });

  const res = await fetch(`${url}/rest/v1/rpc/ping`, {
    method: 'POST',
    // apikey header alone works for both the new publishable keys and legacy anon keys
    headers: { apikey: key, 'Content-Type': 'application/json' },
    body: '{}',
    cache: 'no-store',
  });
  return Response.json({ ok: res.ok, status: res.status, at: new Date().toISOString() });
}
