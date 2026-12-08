// Setup check: says which parts are wired up. Reveals no keys or personal data.
import { admin } from '@/lib/server/admin';

export async function GET() {
  const sb = admin();
  const out: Record<string, string | boolean | number> = {
    supabaseUrl: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    publicKey: Boolean(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY),
    serverKey: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
  };
  if (!sb) return Response.json(out);

  const tables = await sb.from('profiles').select('side', { count: 'exact', head: true });
  out.tables = tables.error ? `missing (${tables.error.code ?? tables.error.message})` : 'ok';
  out.profiles = tables.count ?? 0;

  const codes = await sb.from('recovery_codes').select('side', { count: 'exact', head: true });
  out.recoveryTable = codes.error ? 'missing' : 'ok';

  const users = await sb.auth.admin.listUsers({ page: 1, perPage: 10 });
  out.authAdmin = users.error ? `error (${users.error.status ?? ''} ${users.error.message})` : 'ok';
  out.logins = users.data?.users?.length ?? 0;

  return Response.json(out);
}
