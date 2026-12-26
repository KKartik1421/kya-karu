/**
 * Finds the table in a photo, with no AI (ADR 0063): evens out shadows, straightens a tilted
 * or angled photo, takes the ruled lines out so the text reader isn't confused by them, and
 * returns the cells (merged ones too). Pure: greyscale pixels in, pixels and boxes out.
 */
import { placedToLines, type PlacedText } from './grid';

export interface Page {
  readonly w: number;
  readonly h: number;
  /** Greyscale, 0 black to 255 white. */
  readonly px: Uint8Array;
}

export interface Box {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

type Point = readonly [number, number];

/** Long side the page is worked on at: text is big enough to read, and a cheap phone copes. */
const WORK = 2000;

/** Each pixel against the brightness around it (255 = as light as the paper there), so shadows vanish. */
function flatten({ w, h, px }: Page): Uint8Array {
  const sum = new Float64Array((w + 1) * (h + 1));
  for (let y = 0; y < h; y++) {
    let row = 0;
    for (let x = 0; x < w; x++) {
      row += px[y * w + x]!;
      sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1]! + row;
    }
  }
  const r = Math.round(Math.max(w, h) / 60);
  const out = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    const y0 = Math.max(0, y - r);
    const y1 = Math.min(h, y + r + 1);
    for (let x = 0; x < w; x++) {
      const x0 = Math.max(0, x - r);
      const x1 = Math.min(w, x + r + 1);
      const mean = (sum[y1 * (w + 1) + x1]! - sum[y0 * (w + 1) + x1]! - sum[y1 * (w + 1) + x0]! + sum[y0 * (w + 1) + x0]!) / ((y1 - y0) * (x1 - x0));
      out[y * w + x] = Math.min(255, (px[y * w + x]! / Math.max(mean, 1)) * 255);
    }
  }
  return out;
}

/** Each pixel averaged with its neighbours: photocopy speckle fades, strokes stay. */
export function soften({ w, h, px }: Page): Page {
  const out = new Uint8Array(px);
  for (let y = 1; y < h - 1; y++) {
    for (let x = 1; x < w - 1; x++) {
      const i = y * w + x;
      out[i] = (px[i - w - 1]! + px[i - w]! + px[i - w + 1]! + px[i - 1]! + px[i]! + px[i + 1]! + px[i + w - 1]! + px[i + w]! + px[i + w + 1]!) / 9;
    }
  }
  return { w, h, px: out };
}

/** Dark marks: clearly darker than their surroundings. */
const inkOf = (p: Page): Uint8Array => flatten(p).map((v) => (v < 217 ? 1 : 0));

/** Redraws the page; `from` says which source point lands on each new pixel. */
function redraw(p: Page, w: number, h: number, from: (x: number, y: number) => Point): Page {
  const out = new Uint8Array(w * h);
  const clamp = (v: number, max: number) => Math.min(Math.max(v, 0), max - 1.001);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      // Beyond the photo, its edge carries on: a white corner there would look like a ruled line.
      const p0 = from(x, y);
      const sx = clamp(p0[0], p.w);
      const sy = clamp(p0[1], p.h);
      const ix = Math.floor(sx);
      const iy = Math.floor(sy);
      const fx = sx - ix;
      const fy = sy - iy;
      const i = iy * p.w + ix;
      out[y * w + x] = (p.px[i]! * (1 - fx) + p.px[i + 1]! * fx) * (1 - fy) + (p.px[i + p.w]! * (1 - fx) + p.px[i + p.w + 1]! * fx) * fy;
    }
  }
  return { w, h, px: out };
}

/** How far the page is turned, in radians: rows of text and lines pile up best at the right angle. */
function tilt(ink: Uint8Array, w: number, h: number): number {
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 3) if (ink[y * w + x]) xs.push(x), ys.push(y);
  let best = 0;
  let score = 0;
  for (let deg = -8; deg <= 8; deg += 0.25) {
    const t = Math.tan((deg * Math.PI) / 180);
    const bins = new Float64Array(Math.ceil((h + w) / 2) + 2);
    for (let i = 0; i < xs.length; i++) bins[Math.round((ys[i]! - xs[i]! * t + w * 0.15) / 2)]! += 1;
    let s = 0;
    for (const b of bins) s += b * b;
    if (s > score * 1.001) [best, score] = [deg, s];
  }
  return (best * Math.PI) / 180;
}

/**
 * Long straight strokes: the table's ruled lines. First the dead straight ones; then ones that lean
 * or bend, followed a pixel at a time. Those must be twice as long, or words would pass for lines.
 * `walls` runs each stroke on a touch, to bridge faint gaps.
 */
function ruled(page: Page): { lines: Uint8Array; walls: Uint8Array } {
  const { w, h } = page;
  const ink = inkOf(page);
  const reach = 14;
  const lines = new Uint8Array(w * h);
  const walls = new Uint8Array(w * h);
  const scan = (n: number, len: number, at: (i: number, j: number) => number) => {
    const mark = (path: readonly number[], start: number) => {
      const end = path.length - 1;
      const lean = (path[end]! - path[0]!) / Math.max(end, 1);
      path.forEach((i, k) => (lines[at(i, start + k)] = walls[at(i, start + k)] = 1));
      for (let k = 1; k <= reach; k++) {
        const [a, b] = [Math.round(path[0]! - lean * k), Math.round(path[end]! + lean * k)];
        if (start - k >= 0 && a >= 0 && a < n) walls[at(a, start - k)] = 1;
        if (start + end + k < len && b >= 0 && b < n) walls[at(b, start + end + k)] = 1;
      }
    };
    for (let i = 0; i < n; i++) {
      let start = -1;
      let last = -9;
      for (let j = 0; j <= len + 3; j++) {
        if (j < len && ink[at(i, j)]) {
          if (start < 0) start = j;
          last = j;
        } else if (start >= 0 && j - last > 2) {
          if (last - start >= WORK / 32) mark(new Array<number>(last - start + 1).fill(i), start);
          start = -1;
        }
      }
    }
    const used = new Uint8Array(w * h);
    for (let j = 0; j < len; j++) {
      for (let i = 1; i < n - 1; i++) {
        if (!ink[at(i, j)] || used[at(i, j)]) continue;
        const path = [i];
        let gap = 0;
        for (let k = j + 1, y = i; k < len && gap <= 2; k++) {
          const next = [y, y - 1, y + 1].find((v) => v >= 0 && v < n && ink[at(v, k)]);
          if (next === undefined) gap++;
          else [y, gap] = [next, 0];
          used[at(y, k)] = 1;
          path.push(y);
        }
        path.length -= gap;
        if (path.length >= WORK / 15 && Math.abs(path[path.length - 1]! - i) < path.length * 0.1) mark(path, j);
      }
    }
  };
  scan(h, w, (y, x) => y * w + x);
  scan(w, h, (x, y) => y * w + x);
  return { lines, walls };
}

function grow(mask: Uint8Array, w: number, h: number, r: number): Uint8Array {
  const out = new Uint8Array(mask.length);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (mask[y * w + x]) for (let b = Math.max(0, y - r); b <= Math.min(h - 1, y + r); b++) out.fill(1, b * w + Math.max(0, x - r), b * w + Math.min(w - 1, x + r) + 1);
  return out;
}

interface Blob extends Box {
  readonly area: number;
  /** Extreme points: top-left, top-right, bottom-right, bottom-left. */
  readonly corners: readonly [Point, Point, Point, Point];
}

/** Connected areas where the mask equals `value`. */
function blobs(mask: Uint8Array, w: number, h: number, value: 0 | 1): Blob[] {
  const seen = new Uint8Array(mask.length);
  const stack: number[] = [];
  const out: Blob[] = [];
  for (let s = 0; s < mask.length; s++) {
    if (seen[s] || mask[s] !== value) continue;
    seen[s] = 1;
    stack.push(s);
    let [x0, y0, x1, y1, area] = [w, h, 0, 0, 0];
    const ext = [Infinity, -Infinity, -Infinity, Infinity];
    const pts: [Point, Point, Point, Point] = [[0, 0], [0, 0], [0, 0], [0, 0]];
    while (stack.length) {
      const i = stack.pop()!;
      const x = i % w;
      const y = (i - x) / w;
      area++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      if (x + y < ext[0]!) (ext[0] = x + y), (pts[0] = [x, y]);
      if (x - y > ext[1]!) (ext[1] = x - y), (pts[1] = [x, y]);
      if (x + y > ext[2]!) (ext[2] = x + y), (pts[2] = [x, y]);
      if (x - y < ext[3]!) (ext[3] = x - y), (pts[3] = [x, y]);
      const push = (n: number) => {
        if (!seen[n] && mask[n] === value) (seen[n] = 1), stack.push(n);
      };
      if (x > 0) push(i - 1);
      if (x < w - 1) push(i + 1);
      if (y > 0) push(i - w);
      if (y < h - 1) push(i + w);
    }
    out.push({ x0, y0, x1, y1, area, corners: pts });
  }
  return out;
}

/** Maps the unit square onto four corners (a flat table seen at an angle). */
function onto([a, b, c, d]: Blob['corners']): (u: number, v: number) => Point {
  const dx1 = b[0] - c[0];
  const dx2 = d[0] - c[0];
  const sx = a[0] - b[0] + c[0] - d[0];
  const dy1 = b[1] - c[1];
  const dy2 = d[1] - c[1];
  const sy = a[1] - b[1] + c[1] - d[1];
  const den = dx1 * dy2 - dx2 * dy1;
  const g = (sx * dy2 - dx2 * sy) / den;
  const k = (dx1 * sy - sx * dy1) / den;
  return (u, v) => {
    const z = g * u + k * v + 1;
    return [((b[0] - a[0] + g * b[0]) * u + (d[0] - a[0] + k * d[0]) * v + a[0]) / z, ((b[1] - a[1] + g * b[1]) * u + (d[1] - a[1] + k * d[1]) * v + a[1]) / z];
  };
}

export interface FoundTable {
  /** The page, straight, evenly lit, lines gone: ready for the text reader. */
  readonly page: Page;
  /** The same, untouched: for cells with a dark background. */
  readonly photo: Page;
  /** Each ruled table's cells, top table first. Empty when the page has none. */
  readonly tables: readonly (readonly Box[])[];
}

const within = (c: Box, t: Box) => c.x0 >= t.x0 && c.x1 <= t.x1 && c.y0 >= t.y0 && c.y1 <= t.y1;

/** Every set of joined-up lines with cells inside it, most cells first. */
function tablesIn(walls: Uint8Array, w: number, h: number): { frame: Blob; cells: Box[] }[] {
  const free = new Set<Box>(
    blobs(walls, w, h, 0).filter((c) => {
      const [cw, ch] = [c.x1 - c.x0, c.y1 - c.y0];
      return cw > 28 && ch > 18 && cw * ch < w * h * 0.2 && c.area > cw * ch * 0.6 && c.x0 > 0 && c.y0 > 0 && c.x1 < w - 1 && c.y1 < h - 1;
    }),
  );
  const out: { frame: Blob; cells: Box[] }[] = [];
  // Shortest first, so a paper edge around two tables doesn't swallow them both.
  for (const frame of blobs(walls, w, h, 1).sort((p, q) => p.y1 - p.y0 - (q.y1 - q.y0))) {
    const mine = [...free].filter((c) => within(c, frame));
    if (mine.length < 6) continue;
    mine.forEach((c) => free.delete(c));
    out.push({ frame, cells: mine });
  }
  return out.sort((p, q) => q.cells.length - p.cells.length);
}

export function findTable(src: Page): FoundTable {
  const scale = Math.min(3, WORK / Math.max(src.w, src.h));
  const w = Math.round(src.w * scale);
  const h = Math.round(src.h * scale);
  let page = redraw(src, w, h, (x, y) => [x / scale, y / scale]);

  const a = tilt(inkOf(page), w, h);
  if (Math.abs(a) > 0.003) {
    const before = page;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    page = redraw(before, w, h, (x, y) => [w / 2 + (x - w / 2) * cos - (y - h / 2) * sin, h / 2 + (x - w / 2) * sin + (y - h / 2) * cos]);
  }

  // Pull the main table's four corners square, which straightens the whole page with it.
  let { lines, walls } = ruled(page);
  let tables = tablesIn(walls, w, h);
  if (tables[0]) {
    const { corners } = tables[0].frame;
    const [tl, tr, br, bl] = corners;
    const x0 = (tl[0] + bl[0]) / 2;
    const x1 = (tr[0] + br[0]) / 2;
    const y0 = (tl[1] + tr[1]) / 2;
    const y1 = (bl[1] + br[1]) / 2;
    const off = Math.max(Math.abs(tl[0] - bl[0]), Math.abs(tr[0] - br[0]), Math.abs(tl[1] - tr[1]), Math.abs(bl[1] - br[1]));
    if (off > 6 && off < w * 0.2 && x1 - x0 > 100 && y1 - y0 > 100) {
      const map = onto(corners);
      page = redraw(page, w, h, (x, y) => map((x - x0) / (x1 - x0), (y - y0) / (y1 - y0)));
      ({ lines, walls } = ruled(page));
      tables = tablesIn(walls, w, h);
    }
  }

  const fat = grow(lines, w, h, 2);
  // Lines out, and text pulled darker so faint or blurry print still reads.
  const clean = flatten(page).map((v, i) => (fat[i] ? 255 : Math.min(255, Math.max(0, (v - 120) * 2.4))));
  return { page: { w, h, px: clean }, photo: page, tables: tables.map((x) => x.cells).sort((p, q) => p[0]!.y0 - q[0]!.y0) };
}

const LETTER: Record<string, string> = { '€': 'C', '0': 'O', '1': 'I', '3': 'S', '5': 'S', '8': 'S' };
const DIGIT: Record<string, string> = { a: '4', A: '4', O: '0', o: '0', Q: '0', I: '1', l: '1', '|': '1', Z: '2', S: '5', s: '5', B: '8' };

/** "C8401" or "€s40l" → "CS401": course codes are letters then three digits, so mix-ups can be undone. */
export function fixCode(word: string): string {
  const m = /^([A-Za-z€][A-Za-z€01358]{1,3})([0-9OoQIl|ZSsBaA]{3})$/.exec(word);
  if (!m || (m[2]!.match(/\d/g)?.length ?? 0) < 2) return word;
  return [...m[1]!].map((c) => LETTER[c] ?? c.toUpperCase()).join('') + [...m[2]!].map((c) => DIGIT[c] ?? c).join('');
}

const shape = (code: string) => code.replace(/[A-Z]/g, 'A').replace(/[a-z]/g, 'a').replace(/\d/g, '0');

/** One letter added, dropped or changed. */
function oneOff(a: string, b: string): boolean {
  if (Math.abs(a.length - b.length) > 1 || a === b) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  const [ra, rb] = [a.slice(i), b.slice(i)];
  return ra.slice(1) === rb.slice(1) || ra === rb.slice(1) || ra.slice(1) === rb;
}

/**
 * "CSS402" or "CSa02" in a table full of CS401, CS402… → "CS402". Only for a word whose shape is
 * off: a real CS404 seen once looks just like its neighbours and is never touched.
 */
export function snapCodes(words: readonly PlacedText[]): PlacedText[] {
  const good = [...new Set(words.map((t) => t.text).filter((t) => /^[A-Z]{2,4}\d{3}$/.test(t)))];
  const count = (s: string) => good.filter((g) => shape(g) === s).length;
  return words.map((t) => {
    if (!/^[A-Za-z0-9]{4,8}$/.test(t.text) || !/\d/.test(t.text)) return t;
    const near = good.filter((g) => oneOff(g, t.text) && shape(g) !== shape(t.text) && count(shape(g)) > count(shape(t.text)));
    return near.length === 1 ? { ...t, text: near[0]! } : t;
  });
}

/** Edges that nearly line up are one edge. One cell's edge alone is a smudge, not a column. */
function edges(values: readonly number[]): number[] {
  const out: number[][] = [];
  for (const v of [...values].sort((a, b) => a - b)) {
    const g = out[out.length - 1];
    if (g && v - g[g.length - 1]! < 16) g.push(v);
    else out.push([v]);
  }
  return out.filter((g) => g.length > 1).map((g) => g.reduce((a, b) => a + b, 0) / g.length);
}

/** One table's words → its rows. */
function rowsOf(cells: readonly Box[], words: readonly PlacedText[]): string[][] {
  const xs = edges(cells.map((c) => c.x0));
  const ys = edges(cells.map((c) => c.y0));
  const at = (list: number[], v: number) => list.reduce((b, x, i) => (Math.abs(x - v) < Math.abs(list[b]! - v) ? i : b), 0);
  const rows = ys.map(() => xs.map(() => ''));
  for (const cell of cells) {
    const mine = words.filter((t) => inBox(t, cell));
    if (mine.length === 0) continue;
    const [c0, r0] = [at(xs, cell.x0), at(ys, cell.y0)];
    const cols = xs.filter((x, i) => i >= c0 && x < cell.x1 - 16).length;
    const deep = ys.filter((y, i) => i >= r0 && y < cell.y1 - 16).length;
    if (cols >= 5 || deep >= 5) continue;
    const text = placedToLines(mine)
      .map((l) => l.join(' '))
      .join(' ');
    for (let r = r0; r < r0 + deep; r++) for (let c = c0; c < c0 + cols; c++) rows[r]![c] = text;
  }
  return rows;
}

const inBox = (t: PlacedText, c: Box) => t.x + t.w / 2 >= c.x0 && t.x + t.w / 2 <= c.x1 && t.y + t.h / 2 >= c.y0 && t.y + t.h / 2 <= c.y1;

/**
 * Words and cells → rows, down the page. A merged cell's text repeats in every period it covers;
 * one running across 5 or more is a heading or a lunch strip, not a class, and is left out.
 * Text outside the tables (a title, a legend) comes as rows of its own.
 */
export function cellsToRows(tables: FoundTable['tables'], read: readonly PlacedText[]): string[][] {
  const words = snapCodes(read.map((t) => ({ ...t, text: fixCode(t.text) })));
  let loose = words.filter((t) => !tables.some((cells) => cells.some((c) => inBox(t, c))));
  const out: string[][] = [];
  for (const cells of tables) {
    const top = Math.min(...cells.map((c) => c.y0));
    out.push(...placedToLines(loose.filter((t) => t.y < top)), ...rowsOf(cells, words));
    loose = loose.filter((t) => t.y >= top);
  }
  return [...out, ...placedToLines(loose)];
}

export interface ReadWord extends PlacedText {
  /** 0 to 100. */
  readonly sure: number;
}

/** The text reader (Tesseract): `page` finds scattered words, `cell` reads one small block. */
export type Recognise = (image: Page, mode: 'page' | 'cell') => Promise<ReadWord[]>;

const DARK = 150;

/** Dark print on a dark, speckled header: smooth the speckle, then stretch what's left to black on white. */
function brighten(photo: Page, c: Box): Page {
  // A touch wider than the cell: its found edges can clip a letter here.
  const [x0, y0] = [Math.max(0, c.x0 - 4), Math.max(0, c.y0 - 4)];
  const [w, h] = [Math.min(photo.w, c.x1 + 5) - x0, Math.min(photo.h, c.y1 + 5) - y0];
  const px = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) px.set(photo.px.subarray((y0 + y) * photo.w + x0, (y0 + y) * photo.w + x0 + w), y * w);
  const soft = soften(soften(soften({ w, h, px })));
  const sorted = [...soft.px].sort((a, b) => a - b);
  const [lo, hi] = [sorted[Math.floor(sorted.length * 0.05)]!, sorted[Math.floor(sorted.length * 0.3)]!];
  const out = soft.px.map((v) => Math.min(255, Math.max(0, ((v - lo) / Math.max(hi - lo, 1)) * 255)));
  // What's left of the speckle is small or hangs off the edge; letters are neither.
  const dark = out.map((v) => (v < 130 ? 1 : 0));
  const letters = blobs(dark, w, h, 1).filter((b) => b.y1 - b.y0 >= 11 && b.area >= 45 && b.x0 > 0 && b.y0 > 0 && b.x1 < w - 1 && b.y1 < h - 1);
  const px2 = new Uint8Array(w * h).fill(255);
  for (const b of letters) for (let y = b.y0; y <= b.y1; y++) for (let x = b.x0; x <= b.x1; x++) if (dark[y * w + x]) px2[y * w + x] = out[y * w + x]! >> 1;
  return { w, h, px: px2 };
}

/** The part of a cell that holds print, with a white margin; null when the cell is empty. */
function cropCell(page: Page, photo: Page, c: Box): { image: Page; x: number; y: number } | null {
  let [x0, y0, x1, y1, n] = [c.x1, c.y1, c.x0, c.y0, 0];
  for (let y = c.y0 + 3; y < c.y1 - 3; y++) {
    for (let x = c.x0 + 3; x < c.x1 - 3; x++) {
      if (page.px[y * page.w + x]! >= DARK) continue;
      n++;
      x0 = Math.min(x0, x);
      x1 = Math.max(x1, x);
      y0 = Math.min(y0, y);
      y1 = Math.max(y1, y);
    }
  }
  if (n < 40) return null;
  if (n > (c.x1 - c.x0) * (c.y1 - c.y0) * 0.22 && c.x1 - c.x0 > 40 && c.y1 - c.y0 > 30) return { image: brighten(photo, c), x: Math.max(0, c.x0 - 4), y: Math.max(0, c.y0 - 4) };
  const m = 12;
  const w = x1 - x0 + 1 + 2 * m;
  const h = y1 - y0 + 1 + 2 * m;
  const px = new Uint8Array(w * h).fill(255);
  for (let y = y0; y <= y1; y++) px.set(page.px.subarray(y * page.w + x0, y * page.w + x1 + 1), (y - y0 + m) * w + m);
  return { image: { w, h, px }, x: x0 - m, y: y0 - m };
}

const score = (ts: readonly ReadWord[]) => ts.reduce((s, t) => s + (t.sure - 40) * t.text.length, 0);

/** Photo → table rows, and how sure the reading is (0 to 100). Every cell is read twice, once with the page and once alone; the surer reading wins. */
export async function readTableImage(src: Page, recognise: Recognise): Promise<{ rows: string[][]; sure: number }> {
  const { page, photo, tables } = findTable(src);
  const all = (await recognise(page, 'page')).filter((t) => t.sure > 10);
  const cells = tables.flat();
  const words = all.filter((t) => !cells.some((c) => inBox(t, c)));
  for (const c of cells) {
    const crop = cropCell(page, photo, c);
    if (!crop) continue;
    const alone = (await recognise(crop.image, 'cell')).filter((t) => t.sure > 10).map((t) => ({ ...t, x: t.x + crop.x, y: t.y + crop.y }));
    const withPage = all.filter((t) => inBox(t, c));
    words.push(...(score(alone) >= score(withPage) ? alone : withPage));
  }
  const letters = words.reduce((s, t) => s + t.text.length, 0);
  return { rows: cellsToRows(tables, words), sure: letters ? words.reduce((s, t) => s + t.sure * t.text.length, 0) / letters : 0 };
}
