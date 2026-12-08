// Has this person already chosen their PIN?
import { admin, parseSide, bad } from '@/lib/server/admin';

export async function GET(request: Request) {
  const side = parseSide(new URL(request.url).searchParams.get('side'));
  if (!side) return bad('Unknown person');
  const sb = admin();
  if (!sb) return bad('Server not configured', 500);

  const { data } = await sb.from('profiles').select('pin_set').eq('side', side).maybeSingle();
  return Response.json({ pinSet: data?.pin_set ?? false });
}
