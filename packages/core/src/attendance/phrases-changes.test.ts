import { describe, expect, it } from 'vitest';
import { understand } from './phrases';

const ctx = {
  today: '2027-02-10',
  subjects: [
    { id: 'os', name: 'Operating Systems', code: 'OS', teacher: 'Sharma sir' },
    { id: 'dbms', name: 'Database Management Systems', code: 'DBMS', teacher: 'Iyer ma’am' },
    { id: 'cn', name: 'Computer Networks', code: 'CN', teacher: 'Sharma sir' },
    { id: 'maths', name: 'Maths' },
  ],
};

describe('class changes (ADR 0057)', () => {
  it('reads a swap in Hinglish and English', () => {
    expect(understand('aaj DBMS ki jagah OS hua', ctx)).toEqual({ kind: 'swap', date: '2027-02-10', from: 'dbms', to: 'os' });
    expect(understand('DBMS ke badle OS padhaya', ctx)).toMatchObject({ kind: 'swap', from: 'dbms', to: 'os' });
    expect(understand('today OS happened instead of DBMS', ctx)).toMatchObject({ kind: 'swap', from: 'dbms', to: 'os' });
    expect(understand('आज DBMS की जगह OS हुआ', ctx)).toMatchObject({ kind: 'swap' });
  });

  it('reads classes over', () => {
    expect(understand('OS ka syllabus khatam ho gaya', ctx)).toEqual({ kind: 'ended', subjectIds: ['os'], date: '2027-02-10' });
    expect(understand('maths course complete ho gaya', ctx)).toMatchObject({ kind: 'ended', subjectIds: ['maths'] });
    expect(understand('DBMS ki classes khatam', ctx)).toMatchObject({ kind: 'ended', subjectIds: ['dbms'] });
  });

  it('does not take one finished class for the whole subject', () => {
    expect(understand('aaj OS ki class hui', ctx).kind).not.toBe('ended');
  });

  it('reads a teacher on leave, by name or by subject', () => {
    expect(understand('Sharma sir 2 hafte chhutti pe hain', ctx)).toEqual({ kind: 'teacher-leave', subjectIds: ['os', 'cn'], from: '2027-02-10', to: '2027-02-23' });
    expect(understand('DBMS sir 15 feb tak nahi aayenge', ctx)).toMatchObject({ kind: 'teacher-leave', subjectIds: ['dbms'], from: '2027-02-10', to: '2027-02-15' });
    expect(understand('Iyer maam is on leave for 1 week', ctx)).toMatchObject({ kind: 'teacher-leave', subjectIds: ['dbms'], to: '2027-02-16' });
  });

  it('keeps plain holidays and no-class marks as before', () => {
    expect(understand('25 feb ko chutti hai', ctx).kind).toBe('calendar');
    expect(understand('aaj sir nahi aaye', ctx).kind).toBe('mark');
  });
});
