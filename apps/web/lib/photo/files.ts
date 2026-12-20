/**
 * Turns whatever the student picks into either a table (read here, free, no AI)
 * or an image (sent to an AI reader). ADR 0025. Runs in the browser; the heavy
 * libraries load only when that kind of file is picked.
 */
'use client';

import { placedToRows, type PlacedText } from './grid';

export type ImportResult =
  | { readonly kind: 'table'; readonly rows: string[][]; readonly source: string }
  | { readonly kind: 'image'; readonly data: string; readonly preview: string; readonly source: string }
  | { readonly kind: 'error'; readonly error: ImportError };

export type ImportError = 'unsupported' | 'old-excel' | 'no-table' | 'broken';

/** What the file picker accepts. */
export const ACCEPT = 'image/*,.pdf,.csv,.tsv,.txt,.xlsx,.docx,application/pdf';

const ext = (name: string) => name.toLowerCase().split('.').pop() ?? '';

/** Shrinks a photo to ≤ 1600 px and JPEG, so it uploads fast on hostel Wi-Fi. */
export function canvasToJpeg(canvas: HTMLCanvasElement): { data: string; preview: string } {
  const preview = canvas.toDataURL('image/jpeg', 0.85);
  return { data: preview.slice(preview.indexOf(',') + 1), preview };
}

export async function shrinkImage(file: Blob): Promise<{ data: string; preview: string }> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const i = new Image();
      i.onload = () => resolve(i);
      i.onerror = reject;
      i.src = url;
    });
    const scale = Math.min(1, 1600 / Math.max(img.naturalWidth, img.naturalHeight));
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(img.naturalWidth * scale);
    canvas.height = Math.round(img.naturalHeight * scale);
    canvas.getContext('2d')!.drawImage(img, 0, 0, canvas.width, canvas.height);
    return canvasToJpeg(canvas);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A small CSV/TSV reader: quoted cells, commas or tabs or semicolons. */
export function parseDelimited(text: string): string[][] {
  const first = text.split(/\r?\n/, 1)[0] ?? '';
  const sep = (first.match(/\t/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? '\t' : (first.match(/;/g)?.length ?? 0) > (first.match(/,/g)?.length ?? 0) ? ';' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!;
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (ch === '"') quoted = false;
      else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === sep) {
      row.push(cell);
      cell = '';
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += ch;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

/** An Excel time is a fraction of a day; dates and numbers become text. */
function excelCell(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) {
    const time = `${String(v.getUTCHours()).padStart(2, '0')}:${String(v.getUTCMinutes()).padStart(2, '0')}`;
    // Excel keeps a time alone on 30 Dec 1899; anything later is a real date (exam schedules).
    if (v.getUTCFullYear() > 1900) return v.toISOString().slice(0, 10) + (time === '00:00' ? '' : ` ${time}`);
    return time;
  }
  if (typeof v === 'number' && v > 0 && v < 1) {
    const mins = Math.round(v * 24 * 60);
    return `${String(Math.floor(mins / 60)).padStart(2, '0')}:${String(mins % 60).padStart(2, '0')}`;
  }
  return String(v);
}

/** HTML tables → rows; a merged cell's extra columns/rows arrive empty. */
export function tablesFromHtml(html: string): string[][][] {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  return [...doc.querySelectorAll('table')].map((table) => {
    const grid: string[][] = [];
    [...table.querySelectorAll('tr')].forEach((tr, r) => {
      grid[r] ??= [];
      let c = 0;
      for (const td of tr.querySelectorAll('td,th')) {
        while (grid[r]![c] !== undefined) c++;
        const text = (td as HTMLElement).innerText ?? td.textContent ?? '';
        const cs = Number(td.getAttribute('colspan')) || 1;
        const rs = Number(td.getAttribute('rowspan')) || 1;
        for (let dr = 0; dr < rs; dr++) {
          grid[r + dr] ??= [];
          for (let dc = 0; dc < cs; dc++) grid[r + dr]![c + dc] = dr === 0 && dc === 0 ? text.replace(/\s+/g, ' ').trim() : '';
        }
        c += cs;
      }
    });
    return grid.map((row) => Array.from(row, (x) => x ?? ''));
  });
}

const DAYISH = /\b(mon|tue|wed|thu|fri|sat)/i;
/** The table that looks most like a timetable (most day names). */
/** What a useful cell looks like: a weekday heading for timetables, a date for exam schedules. */
export type TableWant = 'timetable' | 'exams' | 'calendar';
const DATEISH = /\d{1,2}[/.-]\d{1,2}|\d{4}-\d{2}-\d{2}|\b\d{1,2}(st|nd|rd|th)?[\s.-]*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)/i;
const useful = (want: TableWant) => (c: string) => (want === 'timetable' ? DAYISH.test(c) && c.length < 12 : DATEISH.test(c));

function bestTable(tables: string[][][], want: TableWant = 'timetable'): string[][] | null {
  let best: string[][] | null = null;
  let score = 0;
  for (const t of tables) {
    const s = t.flat().filter(useful(want)).length;
    if (s > score) [best, score] = [t, s];
  }
  return score >= 2 ? best : null;
}

async function readPdf(file: File): Promise<ImportResult> {
  const pdfjs = await import('pdfjs-dist');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  const doc = await task.promise;
  try {
    // Text made on a computer: rebuild the table from where each word sits.
    for (let n = 1; n <= Math.min(doc.numPages, 3); n++) {
      const page = await doc.getPage(n);
      const viewport = page.getViewport({ scale: 1 });
      const content = await page.getTextContent();
      const items: PlacedText[] = [];
      for (const it of content.items) {
        if (!('str' in it) || !it.str.trim()) continue;
        const [, , , d, e, f] = it.transform as number[];
        const h = Math.abs(it.height || d || 10);
        items.push({ text: it.str, x: e!, y: viewport.height - f! - h, w: it.width, h });
      }
      const rows = placedToRows(items);
      if (rows.length > 1) return { kind: 'table', rows, source: 'PDF' };
    }
    // A scanned PDF has no text: send its first page as a picture to the AI reader.
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: Math.min(3, 1600 / Math.max(base.width, base.height)) });
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    await page.render({ canvas, viewport }).promise;
    return { kind: 'image', ...canvasToJpeg(canvas), source: 'scanned PDF' };
  } finally {
    void task.destroy();
  }
}

export async function importFile(file: File, want: TableWant = 'timetable'): Promise<ImportResult> {
  const e = ext(file.name);
  try {
    if (file.type.startsWith('image/')) return { kind: 'image', ...(await shrinkImage(file)), source: 'photo' };
    if (e === 'csv' || e === 'tsv' || e === 'txt' || file.type === 'text/csv') {
      const rows = parseDelimited(await file.text());
      return rows.length > 1 ? { kind: 'table', rows, source: 'CSV' } : { kind: 'error', error: 'no-table' };
    }
    if (e === 'xls') return { kind: 'error', error: 'old-excel' };
    if (e === 'xlsx') {
      const { default: readXlsxFile } = await import('read-excel-file/browser');
      const sheets = await readXlsxFile(file);
      const table = bestTable(sheets.map((s) => s.data.map((r) => r.map(excelCell))), want);
      return table ? { kind: 'table', rows: table, source: 'Excel' } : { kind: 'error', error: 'no-table' };
    }
    if (e === 'docx') {
      const mammoth = await import('mammoth');
      const { value } = await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() });
      const table = bestTable(tablesFromHtml(value), want);
      return table ? { kind: 'table', rows: table, source: 'Word' } : { kind: 'error', error: 'no-table' };
    }
    if (e === 'pdf' || file.type === 'application/pdf') return await readPdf(file);
    return { kind: 'error', error: 'unsupported' };
  } catch {
    return { kind: 'error', error: 'broken' };
  }
}
