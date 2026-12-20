/**
 * Sends the login code (ADR 0055). Three providers, picked by which key is set (apps/web/.env.local):
 *   SENDER_API_KEY + MAIL_FROM  (Sender.net: free 15,000 emails a month, shared with any newsletters;
 *                                MAIL_FROM must be on a domain verified in Sender)
 *   BREVO_API_KEY  + MAIL_FROM  (Brevo: free 300 emails a day; only the sender address needs verifying)
 *   RESEND_API_KEY + MAIL_FROM  (Resend: needs a verified domain to email anyone)
 * Neither set: nothing is sent, and while developing the login page shows the code instead.
 */
export type Mailer = 'sender' | 'brevo' | 'resend' | null;

export function mailer(): Mailer {
  if (!process.env.MAIL_FROM?.trim()) return null;
  if (process.env.SENDER_API_KEY?.trim()) return 'sender';
  if (process.env.BREVO_API_KEY?.trim()) return 'brevo';
  if (process.env.RESEND_API_KEY?.trim()) return 'resend';
  return null;
}

const html = (code: string) => `<!doctype html><html><body style="margin:0;background:#e9e6e1;font-family:Arial,Helvetica,sans-serif;color:#0b0b0b">
<div style="max-width:440px;margin:0 auto;padding:32px 20px">
<p style="font-size:12px;letter-spacing:.3em;font-weight:bold;color:#77736d;margin:0">🦁 SHERU · KYA KARU?</p>
<h1 style="font-size:26px;margin:12px 0 8px;text-transform:uppercase">Tera login code</h1>
<p style="font-size:15px;color:#55514b;margin:0 0 20px">Ye code KYA KARU pe daal. 10 minute tak chalega.</p>
<p style="font-size:38px;font-weight:900;letter-spacing:.35em;background:#fff;border-radius:18px;padding:18px 0;text-align:center;margin:0">${code}</p>
<p style="font-size:12px;color:#77736d;margin:20px 0 0">Tune login nahi kiya? Ye email ignore kar de. Koi aur tera account nahi khol sakta bina is code aur tere password ke.</p>
</div></body></html>`;

export async function sendCodeEmail(to: string, code: string): Promise<void> {
  const from = process.env.MAIL_FROM!.trim();
  const subject = `${code} · tera KYA KARU login code`;
  const which = mailer();
  const text = `Tera KYA KARU login code: ${code}\nYe 10 minute tak chalega. Tune login nahi kiya? Ye email ignore kar de.`;
  const res =
    which === 'sender'
      ? await fetch('https://api.sender.net/v2/message/send', {
          method: 'POST',
          headers: { authorization: `Bearer ${process.env.SENDER_API_KEY!.trim()}`, 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ from: { email: from, name: 'KYA KARU' }, to: { email: to }, subject, text, html: html(code), headers: { charset: 'utf-8' } }),
          signal: AbortSignal.timeout(15_000),
        })
      : which === 'brevo'
      ? await fetch('https://api.brevo.com/v3/smtp/email', {
          method: 'POST',
          headers: { 'api-key': process.env.BREVO_API_KEY!.trim(), 'content-type': 'application/json', accept: 'application/json' },
          body: JSON.stringify({ sender: { email: from, name: 'KYA KARU' }, to: [{ email: to }], subject, htmlContent: html(code) }),
          signal: AbortSignal.timeout(15_000),
        })
      : await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: { authorization: `Bearer ${process.env.RESEND_API_KEY!.trim()}`, 'content-type': 'application/json' },
          body: JSON.stringify({ from: `KYA KARU <${from}>`, to: [to], subject, html: html(code) }),
          signal: AbortSignal.timeout(15_000),
        });
  if (!res.ok) {
    // The status and the provider's own words (never the key or the code) go to the server log, to fix setup.
    const why = (await res.text().catch(() => '')).replace(code, '••••••').slice(0, 300);
    console.error(`[login email] ${which} said ${res.status}: ${why}`);
    throw new Error(`${which} ${res.status}`);
  }
  if (which === 'sender') {
    const j = (await res.json().catch(() => ({}))) as { success?: boolean; message?: string };
    if (j.success === false) {
      console.error(`[login email] sender refused: ${String(j.message).slice(0, 200)}`);
      throw new Error('sender refused');
    }
  }
}
