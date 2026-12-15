// The public half of the push key. Safe to share; phones need it to subscribe.
import { connection } from 'next/server';

export async function GET() {
  await connection();
  return Response.json({ key: process.env.VAPID_PUBLIC_KEY?.trim() || null });
}
