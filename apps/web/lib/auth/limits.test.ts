import { afterEach, describe, expect, it, vi } from 'vitest';
import { humanCheckOn, isHuman } from './human';
import { AI_PER_IP_HOUR, allowOurAi, allowSend, clientIp, memoryCounter, PER_EMAIL_HOUR, PER_IP_HOUR, redisCounter } from './limits';

const SECRET = 's'.repeat(40);
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function clock() {
  let t = 0;
  return { c: memoryCounter(() => t), go: (s: number) => (t += s * 1000) };
}

describe('login email limits (ADR 0060)', () => {
  it('per email: 30 s apart, 6 an hour', async () => {
    const { c, go } = clock();
    expect(await allowSend('z@x.com', '1.1.1.1', SECRET, c)).toEqual({ ok: true });
    go(10);
    expect(await allowSend('z@x.com', '1.1.1.1', SECRET, c)).toEqual({ ok: false, reason: 'wait', waitS: 20 });
    for (let i = 1; i < PER_EMAIL_HOUR; i++) {
      go(31);
      expect((await allowSend('z@x.com', '1.1.1.1', SECRET, c)).ok).toBe(true);
    }
    go(31);
    expect((await allowSend('z@x.com', '1.1.1.1', SECRET, c)).ok).toBe(false);
    go(3600);
    expect((await allowSend('z@x.com', '1.1.1.1', SECRET, c)).ok).toBe(true);
  });

  it('hostel-mates on one Wi-Fi can ask together, but one address stops at its hourly limit', async () => {
    const { c } = clock();
    let ok = 0;
    for (let i = 0; i < 100; i++) if ((await allowSend(`s${i}@x.com`, '9.9.9.9', SECRET, c)).ok) ok++;
    expect(ok).toBe(PER_IP_HOUR);
    expect((await allowSend('other@x.com', '8.8.8.8', SECRET, c)).ok).toBe(true);
  });

  it('with no trusted address everyone shares one limit', async () => {
    const { c } = clock();
    let ok = 0;
    for (let i = 0; i < 100; i++) if ((await allowSend(`s${i}@x.com`, null, SECRET, c)).ok) ok++;
    expect(ok).toBe(PER_IP_HOUR);
  });

  it('stops at the daily total, and blocked tries never use it up', async () => {
    vi.stubEnv('MAIL_DAILY_LIMIT', '3');
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const { c, go } = clock();
    for (let i = 0; i < 20; i++) await allowSend('same@x.com', '1.1.1.1', SECRET, c); // 1 sent, 19 blocked
    expect((await allowSend('a@x.com', '2.2.2.2', SECRET, c)).ok).toBe(true);
    expect((await allowSend('b@x.com', '3.3.3.3', SECRET, c)).ok).toBe(true);
    expect(await allowSend('c@x.com', '4.4.4.4', SECRET, c)).toMatchObject({ ok: false, reason: 'daily' });
    go(24 * 3600);
    expect((await allowSend('c@x.com', '4.4.4.4', SECRET, c)).ok).toBe(true);
  });

  it("believes only the host's own address header", () => {
    const h = new Headers({ 'x-forwarded-for': '6.6.6.6', 'x-vercel-forwarded-for': '1.2.3.4', 'x-real-ip': '6.6.6.6, 5.6.7.8' });
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('CLIENT_IP_HEADER', '');
    expect(clientIp(h)).toBeNull();
    vi.stubEnv('CLIENT_IP_HEADER', 'x-real-ip');
    expect(clientIp(h)).toBe('5.6.7.8');
    vi.stubEnv('VERCEL', '1');
    expect(clientIp(h)).toBe('1.2.3.4');
  });

  it('counts an IPv6 network as one visitor', () => {
    vi.stubEnv('VERCEL', '1');
    const ip = (v: string) => clientIp(new Headers({ 'x-vercel-forwarded-for': v }));
    expect(ip('2401:4900:1c2a:9f01:aaaa::1')).toBe(ip('2401:4900:1c2a:9f01:bbbb:1:2:3'));
    expect(ip('2401:4900:1c2a:9f01::1')).not.toBe(ip('2401:4900:1c2a:9f02::1'));
    expect(ip('2401:db8::1')).toBe('2401:db8:0:0::/64');
    expect(ip('::ffff:1.2.3.4')).toBe('1.2.3.4');
    expect(ip('<script>')).toBeNull();
  });

  it('shared store: one atomic call, no plain emails, and falls back when it is down', async () => {
    const calls: { url: string; body: string }[] = [];
    vi.stubGlobal('fetch', async (url: string, o: RequestInit) => {
      calls.push({ url, body: String(o.body) });
      return Response.json([{ result: 'OK' }, { result: 1 }, { result: 30 }]);
    });
    expect((await allowSend('riya@x.com', '1.1.1.1', SECRET, redisCounter('https://r.test/', 't', memoryCounter()))).ok).toBe(true);
    expect(calls).toHaveLength(5);
    expect(calls[0]!.url).toBe('https://r.test/multi-exec');
    expect(JSON.stringify(calls)).not.toMatch(/riya|1\.1\.1\.1/);

    vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async () => Response.json({ error: 'nope' }, { status: 401 }));
    const down = redisCounter('https://r.test', 't', memoryCounter());
    expect((await down.hit('k', 60)).n).toBe(1);
    expect((await down.hit('k', 60)).n).toBe(2);
  });
});

describe("KYA KARU's own AI key (ADR 0062)", () => {
  it('stops one visitor at the hourly limit, and everyone at the daily one', async () => {
    vi.stubEnv('AI_DAILY_LIMIT', String(AI_PER_IP_HOUR + 1));
    const { c } = clock();
    let ok = 0;
    for (let i = 0; i < 200; i++) if (await allowOurAi('1.1.1.1', c)) ok++;
    expect(ok).toBe(AI_PER_IP_HOUR);
    expect(await allowOurAi('2.2.2.2', c)).toBe(true); // the blocked tries didn't use up the day
    expect(await allowOurAi('3.3.3.3', c)).toBe(false);
  });
});

describe('human check (ADR 0060)', () => {
  const on = () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', 'site');
    vi.stubEnv('TURNSTILE_SECRET_KEY', 'secret');
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.spyOn(console, 'error').mockImplementation(() => {});
  };
  it('is off without both keys', async () => {
    vi.stubEnv('NEXT_PUBLIC_TURNSTILE_SITE_KEY', '');
    vi.stubEnv('TURNSTILE_SECRET_KEY', '');
    expect(humanCheckOn()).toBe(false);
    expect(await isHuman(undefined)).toBe(true);
  });
  it('refuses a missing or rejected token, and lets students in if Cloudflare is down', async () => {
    on();
    const say = (r: () => Response) => vi.stubGlobal('fetch', async () => r());
    say(() => Response.json({ success: true }));
    expect(await isHuman(undefined)).toBe(false);
    expect(await isHuman('x'.repeat(3000))).toBe(false);
    expect(await isHuman('good')).toBe(true);
    say(() => Response.json({ success: false, 'error-codes': ['invalid-input-response'] }));
    expect(await isHuman('forged')).toBe(false);
    say(() => new Response('', { status: 503 }));
    expect(await isHuman('any')).toBe(true);
  });
});
