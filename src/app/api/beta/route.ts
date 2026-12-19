// Is there room in the beta? (Shown before someone starts signing up.)
import { connection } from 'next/server';
import { admin } from '@/lib/server/admin';
import { hasRoom } from '@/lib/server/limits';

export async function GET() {
  await connection();
  const sb = admin();
  if (!sb) return Response.json({ full: false });
  return Response.json({ full: !(await hasRoom(sb)) });
}
