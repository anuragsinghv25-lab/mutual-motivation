// Setup check: says which parts are wired up. Reveals no keys or personal data.
import { admin, cleanUrl } from '@/lib/server/admin';
import { askJson, hasGemini } from '@/lib/server/gemini';

export const maxDuration = 60;

export async function GET(request: Request) {
  const sb = admin();
  const out: Record<string, string | boolean | number> = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    publicKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serverKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    urlWasClean: process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() === cleanUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    serverKeyType: process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().startsWith('sb_secret_') ? 'secret' : process.env.SUPABASE_SERVICE_ROLE_KEY?.trim().startsWith('eyJ') ? 'legacy-jwt' : 'unknown',
  };
  if (!sb) return Response.json(out);

  const tables = await sb.from('profiles').select('side', { count: 'exact', head: true });
  out.tables = tables.error ? `missing (${tables.error.code ?? tables.error.message})` : 'ok';
  out.profiles = tables.count ?? 0;

  const codes = await sb.from('recovery_codes').select('side', { count: 'exact', head: true });
  out.recoveryTable = codes.error ? 'missing' : 'ok';

  const goals = await sb.from('goals').select('id', { count: 'exact', head: true });
  out.goalTables = goals.error ? 'missing — run 0002_release2_goals.sql' : 'ok';
  out.geminiKey = Boolean(process.env.GEMINI_API_KEY);

  const users = await sb.auth.admin.listUsers({ page: 1, perPage: 10 });
  out.authAdmin = users.error ? `error (${users.error.status ?? ''} ${users.error.message})` : 'ok';
  out.logins = users.data?.users?.length ?? 0;

  // ?gemini=1 → one tiny real call, to prove the key and model work
  if (hasGemini() && new URL(request.url).searchParams.get('gemini') === '1') {
    try {
      const r = await askJson<{ ok: boolean }>({
        system: 'Reply with JSON only.',
        prompt: 'Return {"ok": true}.',
        schema: { type: 'object', properties: { ok: { type: 'boolean' } }, required: ['ok'] },
      });
      out.gemini = r.ok ? 'ok' : 'odd reply';
    } catch (e) {
      out.gemini = `error: ${(e as Error).message.replace(/AIza[\w-]+/g, '***').slice(0, 300)}`;
    }
  }
  return Response.json(out);
}
