/**
 * KYA KARU's side of Bunty on Telegram (ADR 0056): passes the app's requests to the bot service
 * (apps/bot) with the shared secret, so the browser never holds it and never talks to the bot.
 *   POST /api/bot/link | sync | ack | unlink | test
 *   GET  /api/bot/status → { online, username?, test? } (is the bot running, real or test mode)
 * Settings (apps/web/.env.local): BOT_URL (default http://127.0.0.1:3011), BOT_API_SECRET.
 */
import { allowLink, clientIp } from '@/lib/auth/limits';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const ACTIONS = new Set(['link', 'sync', 'ack', 'unlink', 'test']);
const DEV_SECRET = 'kyakaru-dev-secret'; // test mode only, matches apps/bot in test mode

export async function GET(_req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (action !== 'status') return Response.json({ error: 'route' }, { status: 404 });
  const base = (process.env.BOT_URL?.trim() || 'http://127.0.0.1:3011').replace(/\/$/, '');
  try {
    const res = await fetch(`${base}/health`, { signal: AbortSignal.timeout(4000), cache: 'no-store' });
    const j = (await res.json()) as { ok?: boolean; username?: string; test?: boolean };
    return Response.json({ online: !!j.ok, username: j.username, test: !!j.test }, { headers: { 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ online: false }, { headers: { 'cache-control': 'no-store' } });
  }
}

export async function POST(req: Request, ctx: { params: Promise<{ action: string }> }) {
  const { action } = await ctx.params;
  if (!ACTIONS.has(action)) return Response.json({ error: 'route' }, { status: 404 });
  const secret = process.env.BOT_API_SECRET?.trim() || (process.env.NODE_ENV !== 'production' ? DEV_SECRET : '');
  // The bot on Cloudflare needs no shared secret (ADR 0065); the one on a computer does.
  if (!secret && !process.env.BOT_URL?.trim()) return Response.json({ error: 'bot-off' }, { status: 503 });
  if (action === 'link' && !(await allowLink(clientIp(req.headers)))) return Response.json({ error: 'busy' }, { status: 429 });
  const base = (process.env.BOT_URL?.trim() || 'http://127.0.0.1:3011').replace(/\/$/, '');
  const body = await req.text();
  if (body.length > 200_000) return Response.json({ error: 'too-big' }, { status: 413 });
  try {
    const res = await fetch(`${base}/${action}`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', ...(secret ? { 'x-kk-secret': secret } : {}) },
      body: body || '{}',
      signal: AbortSignal.timeout(10_000),
      cache: 'no-store',
    });
    const text = await res.text();
    return new Response(text, { status: res.status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
  } catch {
    return Response.json({ error: 'bot-down' }, { status: 503 });
  }
}
