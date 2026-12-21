import { describe, expect, it } from 'vitest';
import { sessionKey, summarise } from '@kyakaru/core/attendance';
import { buntyReply } from './bunty-chat';
import { allSemesters, buildModel, countsInOverall, overallSubjectInputs, subjectRules, swappedFrom } from './model';
import { sampleData } from './sample';
import type { AppData } from './store';

const TODAY = '2026-12-16';

describe('class changes (ADR 0057)', () => {
  const data = sampleData(TODAY);
  const model = buildModel(data, TODAY);
  const subject = data.subjects[0]!;
  const other = data.subjects.find((s) => s.id !== subject.id && model.sessions.some((x) => x.subjectId === s.id))!;
  const count = (m: ReturnType<typeof buildModel>, id: string) => m.sessions.filter((s) => s.subjectId === id).length;

  it('classes over: nothing after the last class counts, the record so far stays', () => {
    const end = model.sessions.find((s) => s.subjectId === subject.id && s.date > TODAY)!.date;
    const after = buildModel({ ...data, subjects: data.subjects.map((s) => (s.id === subject.id ? { ...s, endedOn: end } : s)) }, TODAY);
    expect(after.sessions.some((s) => s.subjectId === subject.id && s.date > end)).toBe(false);
    expect(after.sessions.filter((s) => s.subjectId === subject.id && s.date <= end)).toHaveLength(model.sessions.filter((s) => s.subjectId === subject.id && s.date <= end).length);
    expect(after.inputs[subject.id]!.attended).toBe(model.inputs[subject.id]!.attended);
    expect(after.inputs[subject.id]!.remaining).toBeLessThan(model.inputs[subject.id]!.remaining);
    // Other subjects untouched.
    expect(count(after, other.id)).toBe(count(model, other.id));
  });

  it('teacher on leave: only that subject’s classes in those days drop out', () => {
    const from = '2026-12-17';
    const to = '2026-12-30';
    const leave = { id: 't1', subjectIds: [subject.id], from, to };
    const after = buildModel({ ...data, teacherLeaves: [leave] }, TODAY);
    expect(after.sessions.some((s) => s.subjectId === subject.id && s.date >= from && s.date <= to)).toBe(false);
    const dropped = model.sessions.filter((s) => s.subjectId === subject.id && s.date >= from && s.date <= to).length;
    expect(count(after, subject.id)).toBe(count(model, subject.id) - dropped);
    expect(count(after, other.id)).toBe(count(model, other.id));
  });

  it('swap: the slot counts for the subject taught; the timetable subject loses it', () => {
    const s = model.sessions.find((x) => x.subjectId === subject.id && x.date >= TODAY)!;
    const key = sessionKey(s.date, s.slotId);
    const swapped: AppData = { ...data, swaps: { [key]: other.id }, marks: { ...data.marks, [key]: 'attended' } };
    const after = buildModel(swapped, '2027-06-01');
    const slot = after.sessions.find((x) => x.date === s.date && x.slotId === s.slotId)!;
    expect(slot.subjectId).toBe(other.id);
    expect(swappedFrom(swapped, slot)).toBe(subject.id);
    expect(count(after, subject.id)).toBe(count(model, subject.id) - 1);
    expect(count(after, other.id)).toBe(count(model, other.id) + 1);
  });

  it('a lenient subject is on its own: out of the overall, planned to its own aim', () => {
    const lenient: AppData = { ...data, subjects: data.subjects.map((s) => (s.id === subject.id ? { ...s, relaxed: true, relaxedTarget: 50, relaxedInOverall: true } : s)) };
    const s = lenient.subjects.find((x) => x.id === subject.id)!;
    expect(countsInOverall(s)).toBe(false);
    const m = buildModel(lenient, TODAY);
    expect(Object.keys(overallSubjectInputs(lenient, m.inputs))).not.toContain(subject.id);
    const rule = subjectRules(lenient).find((r) => r.subjectId === subject.id)!;
    expect(rule.minPercent).toBe(50);
    expect('relaxed' in rule).toBe(false); // an aim means Bunty plans it
    const free = subjectRules({ ...lenient, subjects: lenient.subjects.map((x) => (x.id === subject.id ? { ...x, relaxedTarget: 0 } : x)) }).find((r) => r.subjectId === subject.id)!;
    expect(free).toMatchObject({ minPercent: 0, relaxed: true });
    expect(summarise(m.inputs[subject.id]!).percent).not.toBeUndefined();
  });

  it('the semester report and its graph leave a lenient subject out of the overall', () => {
    const lenient: AppData = { ...data, subjects: data.subjects.map((s) => (s.id === subject.id ? { ...s, relaxed: true, relaxedTarget: 50 } : s)) };
    const m = buildModel(lenient, TODAY);
    const own = m.inputs[subject.id]!;
    const all = allSemesters(data, TODAY).find((s) => s.current)!;
    const without = allSemesters(lenient, TODAY).find((s) => s.current)!;
    expect(without.held).toBe(all.held - own.held);
    expect(without.attended).toBe(all.attended - own.attended);
    // The graph's running line ends on the same numbers as the report.
    const last = without.points.at(-1)!;
    expect(Math.round(last.percent)).toBe(Math.round((100 * without.attended) / without.held));
  });

  it('Bunty’s chat makes all three changes, with Undo', () => {
    const name = subject.code || subject.name;
    const otherName = other.code || other.name;
    const day = model.sessions.find((x) => x.subjectId === subject.id && x.date >= TODAY)!.date;
    const swap = buntyReply(`${day.slice(8, 10)} dec ko ${name} ki jagah ${otherName} hua`, data, TODAY, () => 0);
    expect(swap.intent).toBe('swap');
    expect(Object.values(swap.change!(data).swaps ?? {})).toContain(other.id);

    const ended = buntyReply(`${name} ka syllabus khatam`, data, TODAY, () => 0);
    expect(ended.intent).toBe('ended');
    expect(ended.change!(data).subjects.find((s) => s.id === subject.id)?.endedOn).toBe(TODAY);

    const withTeacher: AppData = { ...data, subjects: data.subjects.map((s) => (s.id === subject.id ? { ...s, teacher: 'Sharma sir' } : s)) };
    const leave = buntyReply('Sharma sir 2 hafte chhutti pe hain', withTeacher, TODAY, () => 0);
    expect(leave.intent).toBe('teacher-leave');
    expect(leave.change!(withTeacher).teacherLeaves?.[0]).toMatchObject({ subjectIds: [subject.id], from: TODAY, to: '2026-12-29', teacher: 'Sharma sir' });
  });
});
