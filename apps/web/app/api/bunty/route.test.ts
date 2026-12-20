import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const ask = vi.fn();
vi.mock('@/lib/chat-ai/ai', () => ({ ask: (...a: unknown[]) => ask(...a) }));

const { POST } = await import('./route');
const { ReaderError } = await import('@/lib/photo/readers');

const FACTS = { today: '16/12/2026', weekday: 'Wednesday', rules: 'college minimum 75%', overall: '80%', subjects: [], days: [] };
const OK = { kind: 'run', phrases: ['missed all classes on 14/12/2026'], reply: 'Samajh gaya 👍' };
const own = { provider: 'gemini', key: 'AIza-student-key-123' };
const post = (extra: object = {}) =>
  POST(new Request('http://x/api/bunty', { method: 'POST', body: JSON.stringify({ message: 'monday nahi gaya tha', lang: 'hinglish', facts: FACTS, history: [], used: 0, ...extra }) }));

beforeEach(() => {
  ask.mockReset();
  vi.stubEnv('CHAT_READERS', 'gemini');
  vi.stubEnv('GEMINI_API_KEY', 'owner-gemini-key');
  vi.stubEnv('CHAT_DAILY_LIMIT', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('Bunty AI helper route', () => {
  it('uses KYA KARU’s Gemini key, light model first', async () => {
    ask.mockResolvedValueOnce(OK);
    const body = await (await post()).json();
    expect(body).toMatchObject({ kind: 'run', reader: 'kyakaru', limit: 20 });
    expect(ask.mock.calls[0]![0]).toBe('gemini');
    expect(ask.mock.calls[0]![3]).toBe('gemini-3.5-flash-lite');
    expect(ask.mock.calls[0]![4]).toBe('owner-gemini-key');
    // The facts and the message reach the AI; the prompt says the student has no key.
    expect(ask.mock.calls[0]![2]).toContain('monday nahi gaya tha');
    expect(ask.mock.calls[0]![2]).toContain("student's own AI key: no");
  });

  it('tries the main model when the light one is busy', async () => {
    ask.mockRejectedValueOnce(new ReaderError('limit')).mockResolvedValueOnce(OK);
    await post();
    expect(ask.mock.calls.map((c) => c[3])).toEqual(['gemini-3.5-flash-lite', 'gemini-helium']);
  });

  it('stops at 20 a day on KYA KARU’s key', async () => {
    const res = await post({ used: 20 });
    expect(res.status).toBe(429);
    expect((await res.json()).error).toBe('daily-limit');
    expect(ask).not.toHaveBeenCalled();
  });

  it('the student’s own key has no daily limit', async () => {
    ask.mockResolvedValueOnce(OK);
    const body = await (await post({ used: 20, own })).json();
    expect(body.reader).toBe('own');
    expect(ask.mock.calls[0]![4]).toBe('AIza-student-key-123');
    expect(ask.mock.calls[0]![2]).toContain("student's own AI key: yes");
  });

  it('CHAT_DAILY_LIMIT changes the limit', async () => {
    vi.stubEnv('CHAT_DAILY_LIMIT', '5');
    expect((await post({ used: 5 })).status).toBe(429);
  });

  it('says not configured when there is no AI at all', async () => {
    vi.stubEnv('CHAT_READERS', 'none');
    const res = await post();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('not-configured');
  });

  it('reports a bad student key', async () => {
    vi.stubEnv('CHAT_READERS', 'none');
    ask.mockRejectedValueOnce(new ReaderError('auth'));
    const res = await post({ own });
    expect((await res.json()).error).toBe('own-key-bad');
  });

  it('refuses huge or empty messages', async () => {
    expect((await post({ message: 'x'.repeat(501) })).status).toBe(400);
    expect((await post({ message: '  ' })).status).toBe(400);
  });
});
