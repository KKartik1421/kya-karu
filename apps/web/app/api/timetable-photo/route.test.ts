import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const readWith = vi.fn();
vi.mock('@/lib/photo/readers', async (orig) => ({ ...(await orig<typeof import('@/lib/photo/readers')>()), readWith: (...a: unknown[]) => readWith(...a) }));

const { POST } = await import('./route');
const { ReaderError } = await import('@/lib/photo/readers');

const OK = { readable: true, note: '', subjects: [], classes: [] };
const post = (extra: object = {}) =>
  POST(new Request('http://x/api/timetable-photo', { method: 'POST', body: JSON.stringify({ image: 'abc', mediaType: 'image/jpeg', ...extra }) }));
const own = { provider: 'gemini', key: 'AIza-student-key-123' };

beforeEach(() => {
  readWith.mockReset();
  vi.stubEnv('PHOTO_READERS', 'claude,gemini');
  vi.stubEnv('GEMINI_API_KEY', 'owner-gemini-key');
  vi.stubEnv('PHOTO_FREE_LIMIT', '');
});
afterEach(() => vi.unstubAllEnvs());

describe('photo reader chain', () => {
  it('uses KYA KARU’s Claude first', async () => {
    readWith.mockResolvedValueOnce(OK);
    const res = await post({ own });
    expect((await res.json()).reader).toBe('kyakaru');
    expect(readWith.mock.calls[0]![0]).toBe('claude');
  });

  it('falls back to the free Gemini key, then the student’s key', async () => {
    readWith
      .mockRejectedValueOnce(new ReaderError('credit'))
      .mockRejectedValueOnce(new ReaderError('limit'))
      .mockRejectedValueOnce(new ReaderError('limit'))
      .mockResolvedValueOnce(OK);
    const body = await (await post({ own })).json();
    expect(body.reader).toBe('own');
    expect(readWith.mock.calls.map((c) => [c[0], c[2], c[3]])).toEqual([
      ['claude', 'claude-opus-5-5', undefined],
      ['gemini', 'gemini-helium', 'owner-gemini-key'],
      ['gemini', 'gemini-3.5-flash-lite', 'owner-gemini-key'],
      ['gemini', 'gemini-helium', 'AIza-student-key-123'],
    ]);
  });

  it('tries Gemini’s lighter model when the first is busy', async () => {
    vi.stubEnv('PHOTO_READERS', 'gemini');
    readWith.mockRejectedValueOnce(new ReaderError('limit')).mockResolvedValueOnce(OK);
    const body = await (await post()).json();
    expect(body.model).toBe('gemini-3.5-flash-lite');
    expect(readWith.mock.calls.map((c) => c[2])).toEqual(['gemini-helium', 'gemini-3.5-flash-lite']);
  });

  it('does not try more models with a key that was refused', async () => {
    vi.stubEnv('PHOTO_READERS', 'none');
    readWith.mockRejectedValueOnce(new ReaderError('auth'));
    await post({ own });
    expect(readWith).toHaveBeenCalledTimes(1);
  });

  it('with readers switched off, only the student’s key is used', async () => {
    vi.stubEnv('PHOTO_READERS', 'none');
    readWith.mockResolvedValueOnce(OK);
    expect((await (await post({ own })).json()).reader).toBe('own');
    expect(readWith).toHaveBeenCalledTimes(1);
  });

  it('says the reader is off when nothing is available', async () => {
    vi.stubEnv('PHOTO_READERS', 'none');
    const res = await post();
    expect(res.status).toBe(503);
    expect((await res.json()).error).toBe('not-configured');
  });

  it('says the reader is off when KYA KARU is out of credit and there is no own key', async () => {
    vi.stubEnv('GEMINI_API_KEY', '');
    readWith.mockRejectedValueOnce(new ReaderError('credit'));
    expect((await (await post()).json()).error).toBe('not-configured');
  });

  it('stops using KYA KARU’s readers after the free photos', async () => {
    vi.stubEnv('PHOTO_FREE_LIMIT', '2');
    readWith.mockResolvedValueOnce(OK);
    await post({ own, freeUsed: 2 });
    expect(readWith.mock.calls[0]![3]).toBe('AIza-student-key-123');
    readWith.mockResolvedValueOnce(OK);
    await post({ own, freeUsed: 1 });
    expect(readWith.mock.calls[1]![0]).toBe('claude');
  });

  it('uses the student’s key first when they ask', async () => {
    readWith.mockResolvedValueOnce(OK);
    await post({ own: { ...own, first: true } });
    expect(readWith.mock.calls[0]![3]).toBe('AIza-student-key-123');
  });

  it('tells the student when their own key is wrong or empty', async () => {
    vi.stubEnv('PHOTO_READERS', 'none');
    readWith.mockRejectedValueOnce(new ReaderError('auth'));
    expect((await (await post({ own })).json()).error).toBe('own-key-bad');
    readWith.mockRejectedValueOnce(new ReaderError('credit'));
    expect((await (await post({ own })).json()).error).toBe('own-key-credit');
    expect((await (await post({ own: { provider: 'evil', key: 'x'.repeat(20) } })).json()).error).toBe('own-key-bad');
  });

  it('does not try other readers for a photo that is not a timetable', async () => {
    readWith.mockRejectedValueOnce(new ReaderError('unreadable'));
    expect((await (await post({ own })).json()).error).toBe('unreadable');
    expect(readWith).toHaveBeenCalledTimes(1);
  });
});
