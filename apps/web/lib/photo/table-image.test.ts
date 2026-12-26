import { describe, expect, it } from 'vitest';
import { cellsToRows, findTable, fixCode, readTableImage, snapCodes, type Page } from './table-image';

/** A clean 3 × 3 ruled table on white, 900 × 600. */
function ruledPage(lean = 0): Page {
  const [w, h] = [900, 600];
  const px = new Uint8Array(w * h).fill(245);
  const dot = (x: number, y: number) => {
    const yy = Math.round(y + (x - 450) * lean);
    for (const d of [0, 1]) if (x >= 0 && x < w && yy + d >= 0 && yy + d < h) px[(yy + d) * w + x] = 20;
  };
  for (const y of [90, 230, 370, 510]) for (let x = 60; x <= 840; x++) dot(x, y);
  for (const x of [60, 320, 580, 840]) for (let y = 90; y <= 510; y++) for (const d of [0, 1]) dot(x + d, y);
  return { w, h, px };
}

describe('finding the table in a photo', () => {
  it('finds every box of a ruled table', () => {
    const { tables } = findTable(ruledPage());
    expect(tables).toHaveLength(1);
    expect(tables[0]).toHaveLength(9);
  });

  it('still finds them when the photo is a little crooked', () => {
    expect(findTable(ruledPage(0.03)).tables[0]).toHaveLength(9);
  });

  it('finds nothing on a blank page', async () => {
    const blank: Page = { w: 400, h: 300, px: new Uint8Array(400 * 300).fill(240) };
    expect(findTable(blank).tables).toHaveLength(0);
    expect(await readTableImage(blank, async () => [])).toEqual({ rows: [], sure: 0 });
  });
});

describe('putting words back into boxes', () => {
  it('reads the boxes row by row', () => {
    const { tables } = findTable(ruledPage());
    const cells = [...tables[0]!].sort((a, b) => (Math.abs(a.y0 - b.y0) > 20 ? a.y0 - b.y0 : a.x0 - b.x0));
    const words = cells.map((c, i) => ({ text: `w${i}`, x: (c.x0 + c.x1) / 2 - 10, y: (c.y0 + c.y1) / 2 - 8, w: 20, h: 16 }));
    expect(cellsToRows(tables, words)).toEqual([['w0', 'w1', 'w2'], ['w3', 'w4', 'w5'], ['w6', 'w7', 'w8']]);
  });
});

describe('fixing mixed-up letters in subject codes', () => {
  it('turns letters that look like digits back into digits', () => {
    expect(fixCode('CS4O2')).toBe('CS402');
    expect(fixCode('Algorithm')).toBe('Algorithm');
  });

  it('snaps a rare misreading to the code seen elsewhere', () => {
    const at = (text: string, x: number) => ({ text, x, y: 0, w: 40, h: 12 });
    const out = snapCodes([at('CS402', 0), at('CS402', 50), at('CS402', 100), at('C5402', 150)]);
    expect(out[3]!.text).toBe('CS402');
  });
});
