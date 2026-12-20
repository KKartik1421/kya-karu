import { describe, expect, it } from 'vitest';
import { planDay, recommendDay, type DayClass, type SubjectInputs } from './dayplan';

// A day with 4 classes; DBMS twice.
const SUBJECTS: SubjectInputs = {
  dbms: { attended: 30, held: 36, remaining: 24, minPercent: 75 }, // 83%, 9 safe skips
  maths: { attended: 23, held: 30, remaining: 6, minPercent: 75 }, // 76.7%, 2 safe skips
  os: { attended: 20, held: 27, remaining: 25, minPercent: 75 }, // 74%: below the minimum
};
const TODAY: DayClass[] = [
  { id: 'c1', subjectId: 'dbms' }, // 09:00
  { id: 'c2', subjectId: 'maths' }, // 10:00
  { id: 'c3', subjectId: 'os' }, // 11:00
  { id: 'c4', subjectId: 'dbms' }, // 14:00
];
const outcome = (r: ReturnType<typeof planDay>, id: string) => r.subjects.find((s) => s.subjectId === id)!;

describe('planDay: "skip the first 2, go for the last 2"', () => {
  const plan = planDay(SUBJECTS, TODAY, { c1: 'skip', c2: 'skip', c3: 'attend', c4: 'attend' });

  it('marks each class on its own', () => {
    expect(plan.skippedUnits).toBe(2);
    expect(plan.attendedUnits).toBe(2);
    // DBMS: skipped one, attended one → 31/38
    expect(outcome(plan, 'dbms').after.percent).toBeCloseTo((100 * 31) / 38);
  });

  it('warns that skipping Maths drops it below 75%', () => {
    const maths = outcome(plan, 'maths');
    expect(maths.before.meetsMinimum).toBe(true);
    expect(maths.after.meetsMinimum).toBe(false); // 23/31 = 74.2%
    expect(maths.newlyInDanger).toBe(true);
  });

  it('shows that attending OS brings it back to exactly 75%', () => {
    const os = outcome(plan, 'os');
    expect(os.before.meetsMinimum).toBe(false);
    expect(os.after.meetsMinimum).toBe(true); // 21/28
    expect(os.newlyInDanger).toBe(false);
  });

  it('attending everything never puts a subject newly in danger', () => {
    const all = planDay(SUBJECTS, TODAY, { c1: 'attend', c2: 'attend', c3: 'attend', c4: 'attend' });
    expect(all.subjects.some((s) => s.newlyInDanger)).toBe(false);
  });

  it('needs a choice for every class and numbers for every subject', () => {
    expect(() => planDay(SUBJECTS, TODAY, { c1: 'skip' })).toThrow(RangeError);
    expect(() => planDay(SUBJECTS, [{ id: 'x', subjectId: 'unknown' }], { x: 'skip' })).toThrow(RangeError);
  });
});

describe('recommendDay', () => {
  const rec = recommendDay(SUBJECTS, TODAY);
  const verdicts = rec.classes.map((c) => `${c.classId}:${c.verdict}:${c.recommend}`);

  it('skips the comfortable classes and keeps the risky ones', () => {
    expect(verdicts).toEqual([
      'c1:can-skip:skip', // DBMS has plenty
      'c2:your-call:attend', // Maths would dip into the reserve
      'c3:must-go:attend', // OS is below the minimum
      'c4:can-skip:skip', // DBMS still has plenty after the morning skip
    ]);
  });

  it('counts a morning skip against the same subject in the afternoon', () => {
    expect(rec.classes[0]!.safeSkipsAfterSkip).toBe(8);
    expect(rec.classes[3]!.safeSkipsAfterSkip).toBe(7);
  });

  it('never recommends a plan that puts a subject newly in danger', () => {
    expect(rec.plan.subjects.some((s) => s.newlyInDanger)).toBe(false);
  });

  it('suggests a whole day off when every class is comfortably skippable', () => {
    const easy = recommendDay({ dbms: SUBJECTS.dbms! }, [TODAY[0]!, TODAY[3]!]);
    expect(easy.wholeDayOff).toBe(true);
    expect(rec.wholeDayOff).toBe(false);
  });

  it('attends an important class even with skips to spare', () => {
    const r = recommendDay(SUBJECTS, [{ id: 'c1', subjectId: 'dbms', important: true }]);
    expect(r.classes[0]).toMatchObject({ verdict: 'must-go', reason: 'important', recommend: 'attend' });
  });

  it('never puts a lenient professor’s subject in danger, and suggests skipping it (ADR 0024)', () => {
    const subjects = { chill: { attended: 2, held: 10, remaining: 20, minPercent: 75, relaxed: true } };
    const rec = recommendDay(subjects, [{ id: 'c1', subjectId: 'chill' }]);
    expect(rec.classes[0]).toMatchObject({ verdict: 'can-skip', reason: 'relaxed', recommend: 'skip' });
    expect(rec.plan.subjects[0]!.inDanger).toBe(false);
    const important = recommendDay(subjects, [{ id: 'c1', subjectId: 'chill', important: true }]);
    expect(important.classes[0]!.verdict).toBe('must-go');
  });
});
