import { describe, expect, it } from 'vitest';
import { extractJson, failureForStatus, replyText } from './readers';

describe('reader helpers', () => {
  it('pulls JSON out of fenced or chatty replies', () => {
    expect(extractJson('```json\n{"a":1}\n```')).toEqual({ a: 1 });
    expect(extractJson('Here you go: {"a":{"b":2}} hope it helps')).toEqual({ a: { b: 2 } });
    expect(extractJson('no json')).toBeUndefined();
  });
  it('reads reply text as a string or parts', () => {
    expect(replyText({ choices: [{ message: { content: 'hi' } }] })).toBe('hi');
    expect(replyText({ choices: [{ message: { content: [{ type: 'text', text: 'a' }, { type: 'text', text: 'b' }] } }] })).toBe('ab');
    expect(replyText(null)).toBe('');
  });
  it('maps provider errors', () => {
    expect(failureForStatus(401, '')).toBe('auth');
    expect(failureForStatus(429, 'You exceeded your current quota')).toBe('credit');
    expect(failureForStatus(429, 'rate limit')).toBe('limit');
    expect(failureForStatus(400, 'Invalid image data')).toBe('bad-image');
    expect(failureForStatus(503, 'This model is currently experiencing high demand')).toBe('limit');
    expect(failureForStatus(500, '')).toBe('failed');
  });
});
