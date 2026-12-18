// Invite links shared on WhatsApp: /join/<token> → the app, which shows "Anurag invited you".
import { connection } from 'next/server';

export async function GET(request: Request, ctx: RouteContext<'/join/[token]'>) {
  await connection();
  const { token } = await ctx.params;
  const clean = token.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 32);
  return Response.redirect(new URL(`/?invite=${clean}`, request.url), 302);
}
