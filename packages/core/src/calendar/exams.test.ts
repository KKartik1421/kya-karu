import { describe, expect, it } from 'vitest';
import { BOOKING_RULES, bookingPlan, paperGaps, predictExams, travelDay, type ExamSchedule } from './exams';

// This semester: classes 2027-01-04 to 2027-04-30 (a Friday).
const SEM = { start: '2027-01-04', lastTeachingDay: '2027-04-30' };

const papers = (...dates: string[]) => dates.map((date, i) => ({ date, subject: `S${i + 1}` }));

// Seniors 2026: last class Fri 1 May, papers from Thu 7 May every 2–3 days, classes again 20 Jul.
const s2026: ExamSchedule = {
  id: 'a',
  label: 'Seniors 2026',
  source: 'senior',
  kind: 'end',
  anchor: '2026-05-01',
  papers: papers('2026-05-07', '2026-05-09', '2026-05-12', '2026-05-14', '2026-05-16'),
  nextStart: '2026-07-20',
};
// Seniors 2025: last class 2 May, papers 9–18 May.
const s2025: ExamSchedule = { id: 'b', label: 'Seniors 2025', source: 'senior', kind: 'end', anchor: '2025-05-02', papers: papers('2025-05-09', '2025-05-12', '2025-05-14', '2025-05-16', '2025-05-18') };
// The student's own past end-sem, typed in quickly: 8 to 17 Dec, 5 papers, 1 day off between.
const own: ExamSchedule = { id: 'c', label: 'My sem 3', source: 'own', kind: 'end', anchor: '2026-12-01', papers: papers('2026-12-08', '2026-12-17'), rangeOnly: true, paperCount: 5, gap: 1 };

describe('exam predictor', () => {
  it('needs at least one past schedule lined up with its semester', () => {
    expect(predictExams([], SEM)).toBeNull();
    const { anchor: _drop, ...noAnchor } = s2026;
    expect(predictExams([noAnchor], SEM)).toBeNull();
  });

  it('one schedule: a wide window and low confidence', () => {
    const p = predictExams([s2026], SEM)!;
    // Offset 6 days ±3 → 3–9 days after 30 Apr.
    expect(p.start).toEqual({ from: '2027-05-03', to: '2027-05-09' });
    // Ran 9 days; end window widened by a day.
    expect(p.end).toEqual({ from: '2027-05-12', to: '2027-05-19' });
    expect(p.confidence).toBe('low');
    expect(p.basis).toBe(1);
    expect(p.leaveOn).toEqual({ from: '2027-05-13', to: '2027-05-20' });
    expect(p.papers).toBe(5);
    expect(p.gap).toEqual({ min: 2, max: 3, typical: 2 });
    expect(p.prep).toEqual({ min: 2, max: 8 });
    // Vacation 65 days after the last paper → back the day before.
    expect(p.backBy).toEqual({ from: '2027-07-15', to: '2027-07-22' });
    // Papers in the seniors' order, shifted to the earliest likely start.
    expect(p.guess.map((g) => g.date)).toEqual(['2027-05-03', '2027-05-05', '2027-05-08', '2027-05-10', '2027-05-12']);
  });

  it('more schedules that agree: narrower and more confident', () => {
    const p = predictExams([s2026, s2025, own], SEM)!;
    expect(p.basis).toBe(3);
    // Offsets 6, 7, 7: no widening with three.
    expect(p.start).toEqual({ from: '2027-05-06', to: '2027-05-07' });
    expect(p.confidence).toBe('high');
    // A typed gap of 1 day off = papers 2 days apart.
    expect(p.gap!.min).toBe(2);
  });

  it('two schedules that disagree a lot stay low confidence', () => {
    const late = { ...s2025, id: 'd', anchor: '2025-04-10' };
    expect(predictExams([s2026, late], SEM)!.confidence).toBe('low');
  });

  it('mid-sems line up against when classes started, end-sems are ignored', () => {
    const mid: ExamSchedule = { id: 'm', label: 'Mid-sem 2026', source: 'senior', kind: 'mid', anchor: '2026-01-05', papers: papers('2026-02-23', '2026-02-27'), rangeOnly: true, paperCount: 5, gap: 0 };
    const p = predictExams([mid, s2026], SEM, 'mid')!;
    expect(p.basis).toBe(1);
    // 49 days after classes started ±3.
    expect(p.start).toEqual({ from: '2027-02-19', to: '2027-02-25' });
    expect(p.prep).toEqual({ min: 0, max: 0 });
    expect(p.gap).toEqual({ min: 1, max: 1, typical: 1 });
    expect(predictExams([mid], SEM, 'end')).toBeNull();
  });

  it('a schedule far from its anchor is ignored as mismatched', () => {
    expect(predictExams([{ ...s2026, anchor: '2025-11-01' }], SEM)).toBeNull();
  });

  it('an official schedule replaces the prediction and says how far off it was', () => {
    const official: ExamSchedule = { id: 'o', label: 'Official', source: 'official', kind: 'end', papers: papers('2027-05-12', '2027-05-14', '2027-05-17') };
    const p = predictExams([s2026, official], SEM)!;
    expect(p.confidence).toBe('official');
    expect(p.start).toEqual({ from: '2027-05-12', to: '2027-05-12' });
    expect(p.leaveOn).toEqual({ from: '2027-05-18', to: '2027-05-18' });
    // Predicted start 3–9 May; the real one is 12 May → 3 days late.
    expect(p.offBy).toBe(3);
    expect(p.papers).toBe(3);
  });

  it('gaps between distinct exam days', () => {
    expect(paperGaps(papers('2027-05-03', '2027-05-03', '2027-05-05', '2027-05-09'))).toEqual([2, 4]);
  });
});

describe('ticket booking', () => {
  it('train: opens 60 days before, Tatkal the day before', () => {
    const plan = bookingPlan('2027-05-20', BOOKING_RULES.train, '2027-01-10');
    expect(plan.opensOn).toBe('2027-03-21');
    expect(plan.daysUntil).toBe(70);
    expect(plan.status).toBe('not-yet');
    expect(plan.tatkalOn).toBe('2027-05-19');
  });

  it('open once the day comes, gone after the journey', () => {
    expect(bookingPlan('2027-05-20', BOOKING_RULES.train, '2027-03-21').status).toBe('open');
    expect(bookingPlan('2027-05-20', BOOKING_RULES.train, '2027-05-20').status).toBe('gone');
    expect(bookingPlan('2027-05-20', BOOKING_RULES.bus, '2027-01-10').tatkalOn).toBeUndefined();
  });

  it('books for the day after the latest likely last paper', () => {
    expect(travelDay(predictExams([s2026], SEM)!)).toBe('2027-05-20');
  });
});
