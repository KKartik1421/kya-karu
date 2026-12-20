/**
 * Before a login code is sent (founder, 2026-12-20): is this an email that can actually receive
 * mail? Three checks, cheapest first:
 *   1. the shape (something@domain.tld);
 *   2. not a throwaway inbox (a short list of the common ones);
 *   3. the domain has a mail server (an MX record; a "null MX" means the domain never takes mail).
 * Plus a typo hint for the usual slips ("gmial.com" → "gmail.com"), shown on the form.
 * Server only (DNS). A DNS outage never blocks login: if the lookup itself fails, the email passes.
 */
import { promises as dns } from 'node:dns';
import { suggestEmail } from './email-typo';

const SHAPE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const DISPOSABLE = new Set([
  'mailinator.com', 'guerrillamail.com', 'guerrillamail.info', '10minutemail.com', 'tempmail.com', 'temp-mail.org',
  'yopmail.com', 'trashmail.com', 'getnada.com', 'sharklasers.com', 'dispostable.com', 'maildrop.cc', 'throwawaymail.com',
  'fakeinbox.com', 'mintemail.com', 'mohmal.com', 'emailondeck.com', 'tempail.com', 'moakt.com',
]);

export type EmailCheck = { ok: true } | { ok: false; reason: 'shape' | 'disposable' | 'no-mail'; suggestion?: string };

export interface Resolver {
  resolveMx(domain: string): Promise<{ exchange: string; priority: number }[]>;
}

const withTimeout = <T>(p: Promise<T>, ms: number) =>
  Promise.race([p, new Promise<never>((_, reject) => setTimeout(() => reject(Object.assign(new Error('timeout'), { code: 'ETIMEOUT' })), ms))]);

const NOT_FOUND = new Set(['ENOTFOUND', 'ENODATA', 'ENOTIMP', 'EREFUSED_DOMAIN', 'ESERVFAIL_DOMAIN']);

/**
 * Does the domain take mail? true / false, or null when DNS itself couldn't answer.
 * Needs a mail server (MX). The old "an address will do" fallback is left out on purpose: typo
 * domains like gmial.com have an address but no mail server, and real inboxes always have MX.
 */
async function domainTakesMail(domain: string, r: Resolver): Promise<boolean | null> {
  try {
    const mx = await withTimeout(r.resolveMx(domain), 4000);
    return mx.length > 0 && !mx.every((m) => m.exchange === '' || m.exchange === '.'); // "null MX" (RFC 7505) = no mail
  } catch (e) {
    const code = (e as { code?: string }).code ?? '';
    return NOT_FOUND.has(code) ? false : null;
  }
}

export async function checkEmail(email: string, resolver: Resolver = dns): Promise<EmailCheck> {
  const clean = email.trim().toLowerCase();
  if (!SHAPE.test(clean)) return { ok: false, reason: 'shape' };
  const domain = clean.slice(clean.lastIndexOf('@') + 1);
  const suggestion = suggestEmail(clean) ?? undefined;
  if (DISPOSABLE.has(domain)) return { ok: false, reason: 'disposable' };
  const mail = await domainTakesMail(domain, resolver);
  if (mail === false) return { ok: false, reason: 'no-mail', ...(suggestion ? { suggestion } : {}) };
  return { ok: true };
}
