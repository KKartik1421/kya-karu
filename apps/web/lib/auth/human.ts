/**
 * "Are you human?" before a login code goes out (ADR 0060): Cloudflare Turnstile, server side.
 * On only when both keys are set. Most students never see it; suspected bots get a checkbox.
 */
const VERIFY = 'https://challenges.cloudflare.com/turnstile/v0/siteverify';
let warned = false;

export function humanCheckOn(): boolean {
  const site = !!process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY?.trim();
  const secret = !!process.env.TURNSTILE_SECRET_KEY?.trim();
  if (site !== secret && !warned) {
    warned = true;
    console.warn('[human check] is off: it needs both NEXT_PUBLIC_TURNSTILE_SITE_KEY and TURNSTILE_SECRET_KEY.');
  }
  return site && secret;
}

/** True when the check passed, is off, or Cloudflare itself is down (the send limits still hold). */
export async function isHuman(token: unknown): Promise<boolean> {
  if (!humanCheckOn()) return true;
  if (typeof token !== 'string' || !token || token.length > 2048) return false;
  try {
    const res = await fetch(VERIFY, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ secret: process.env.TURNSTILE_SECRET_KEY!.trim(), response: token }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.status >= 500) throw new Error(`status ${res.status}`);
    const json = (await res.json()) as { success?: boolean; 'error-codes'?: string[] };
    if (json.success !== true) console.warn('[human check] refused:', (json['error-codes'] ?? []).join(', '));
    return json.success === true;
  } catch (e) {
    console.error('[human check] Cloudflare unreachable, relying on the send limits:', (e as Error).message);
    return true;
  }
}
