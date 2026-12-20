import { describe, expect, it } from 'vitest';
import { FEATURES, type Feature } from './features';
import { SHERU_INTRO, introVisible, isAnswered, type IntroQuestion } from './intro';

const sets: [string, readonly IntroQuestion[]][] = [
  ['sheru', SHERU_INTRO],
  ...(FEATURES as readonly Feature[]).map((f): [string, readonly IntroQuestion[]] => [f.guide.id, f.intro ?? []]),
];

describe('intro questions (ADR 0054)', () => {
  it('every guide asks something, Sheru asks the name first', () => {
    for (const [id, qs] of sets) expect(qs.length, id).toBeGreaterThan(0);
    expect(SHERU_INTRO[0]?.id).toBe('name');
  });

  it('question ids are unique per guide and choices have real options', () => {
    for (const [id, qs] of sets) {
      const ids = qs.map((q) => q.id);
      expect(new Set(ids).size, id).toBe(ids.length);
      for (const q of qs) {
        expect(q.ask.trim(), `${id}.${q.id}`).not.toBe('');
        expect(q.askEn.trim(), `${id}.${q.id}`).not.toBe('');
        if (q.kind === 'text') expect(q.placeholder, `${id}.${q.id}`).toBeTruthy();
        else {
          expect(q.options.length, `${id}.${q.id}`).toBeGreaterThanOrEqual(2);
          const values = q.options.map((o) => o.value);
          expect(new Set(values).size, `${id}.${q.id}`).toBe(values.length);
        }
      }
    }
  });

  it('a follow-up question points back to an earlier question and a real option', () => {
    for (const [id, qs] of sets) {
      qs.forEach((q, i) => {
        if (!q.showIf) return;
        const parent = qs.slice(0, i).find((p) => p.id === q.showIf!.question);
        expect(parent, `${id}.${q.id}`).toBeDefined();
        expect(parent!.kind === 'text' ? [] : parent!.options.map((o) => o.value), `${id}.${q.id}`).toContain(q.showIf.value);
      });
    }
  });

  it('shows a follow-up only for the matching answer', () => {
    const protein = (FEATURES as readonly Feature[]).find((f) => f.guide.id === 'gilli')!.intro!.find((q) => q.id === 'protein')!;
    expect(introVisible(protein, { gym: 'yes' })).toBe(true);
    expect(introVisible(protein, { gym: 'no' })).toBe(false);
    expect(introVisible(protein, {})).toBe(false);
  });

  it('counts blank text and empty picks as not answered', () => {
    expect(isAnswered(undefined)).toBe(false);
    expect(isAnswered('  ')).toBe(false);
    expect(isAnswered([])).toBe(false);
    expect(isAnswered('Kartik')).toBe(true);
    expect(isAnswered(['gate'])).toBe(true);
  });
});
