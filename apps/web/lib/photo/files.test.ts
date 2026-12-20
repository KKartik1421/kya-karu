import { describe, expect, it } from 'vitest';
import { parseDelimited } from './files';
import { tableToTimetable } from './grid';

describe('parseDelimited', () => {
  it('reads commas, quotes and Windows line ends', () => {
    expect(parseDelimited('Day,"9:00-9:50","CS301, DBMS"\r\nMon,OS,"say ""hi"""\r\n')).toEqual([
      ['Day', '9:00-9:50', 'CS301, DBMS'],
      ['Mon', 'OS', 'say "hi"'],
    ]);
  });
  it('detects tabs and semicolons', () => {
    expect(parseDelimited('a\tb\nc\td')).toEqual([['a', 'b'], ['c', 'd']]);
    expect(parseDelimited('a;b\nc;d')).toEqual([['a', 'b'], ['c', 'd']]);
  });
  it('feeds the table reader', () => {
    const t = tableToTimetable(parseDelimited('Day,9:00-9:50,9:50-10:40\nMon,OS,DBMS\nTue,DBMS,OS'));
    expect(t.classes).toHaveLength(4);
  });
});
