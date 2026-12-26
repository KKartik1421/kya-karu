/**
 * Login codes by email (ADR 0055).
 *   POST { action: 'send', email, human? }         → { token, exp, to }  (+ devCode while developing with no mailer)
 *        First the email is checked (lib/auth/check-email.ts): its shape, not a throwaway inbox, and its
 *        domain has a mail server. Otherwise { error: 'bad-email' | 'disposable' | 'no-mail', suggestion? }.
 *        Then the abuse checks (ADR 0060): the human check when it's on ('human'), and the limits per
 *        visitor, per email ('wait') and for the whole day ('daily'), with waitS.
 *   POST { action: 'verify', email, code, token }  → { ok: true } or { error }
 * No code or email is stored: the token is a signed ticket (lib/auth/otp.ts); limits keep hashed counts.
 */
import { authSecret, checkOtp, makeOtp } from '@/lib/auth/otp';
import { allowSend, clientIp } from '@/lib/auth/limits';
import { isHuman } from '@/lib/auth/human';
import { checkEmail } from '@/lib/auth/check-email';
import { mailer, sendCodeEmail } from '@/lib/auth/email';

export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const fail = (error: string, status: number, extra: Record<string, unknown> = {}) => Response.json({ error, ...extra }, { status });
const mask = (email: string) => email.replace(/^(.)(.*)(.@)/, (_, a: string, mid: string, b: string) => `${a}${'•'.repeat(Math.min(mid.length, 6))}${b}`);

export async function POST(req: Request) {
  const secret = authSecret();
  if (!secret) return fail('not-set-up', 503);
  let body: { action?: unknown; email?: unknown; code?: unknown; token?: unknown; human?: unknown };
  try {
    body = ((await req.json()) ?? {}) as typeof body;
  } catch {
    return fail('bad-request', 400);
  }
  const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
  if (!EMAIL.test(email) || email.length > 120) return fail('bad-email', 400);

  if (body.action === 'send') {
    if (!(await isHuman(body.human))) return fail('human', 403);
    const valid = await checkEmail(email);
    if (!valid.ok) return fail(valid.reason === 'shape' ? 'bad-email' : valid.reason, 400, valid.suggestion ? { suggestion: valid.suggestion } : {});
    const gate = await allowSend(email, clientIp(req.headers), secret);
    if (!gate.ok) return fail(gate.reason, 429, { waitS: gate.waitS });
    const { code, token, exp } = makeOtp(email, secret);
    const dev = process.env.NODE_ENV !== 'production';
    if (mailer()) {
      try {
        await sendCodeEmail(email, code);
      } catch (e) {
        console.error('[otp] email failed', (e as Error).message);
        return fail('email-failed', 502);
      }
      return Response.json({ token, exp, to: mask(email) });
    }
    if (!dev) return fail('not-set-up', 503);
    return Response.json({ token, exp, to: mask(email), devCode: code });
  }

  if (body.action === 'verify') {
    if (typeof body.code !== 'string' || typeof body.token !== 'string' || !/^\d{6}$/.test(body.code.trim())) return fail('wrong', 400);
    const r = await checkOtp(email, body.code, body.token, secret);
    return r === 'ok' ? Response.json({ ok: true }) : fail(r, r === 'too-many' ? 429 : 400);
  }
  return fail('bad-request', 400);
}
