/**
 * Reads a table photo on the phone itself: free, no key, nothing uploaded (ADR 0063).
 * Tesseract (open source) reads the words; table-image.ts finds the table around them.
 * The reader's files (about 7 MB) load from our own site the first time a photo is picked.
 */
'use client';

import type { Page, ReadWord } from './table-image';
import type { FromWorker, ToWorker } from './table-worker';

const FILES = '/ocr/7';
/** Below this the words are mostly guesses: say so, don't fill the timetable with them. */
const SURE_ENOUGH = 65;
const GIVE_UP_MS = 120_000;

function toPage(canvas: HTMLCanvasElement): Page {
  const { width: w, height: h } = canvas;
  const d = canvas.getContext('2d')!.getImageData(0, 0, w, h).data;
  const px = new Uint8Array(w * h);
  for (let i = 0; i < px.length; i++) px[i] = (d[i * 4]! * 3 + d[i * 4 + 1]! * 6 + d[i * 4 + 2]!) / 10;
  return { w, h, px };
}

function toCanvas({ w, h, px }: Page): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const g = canvas.getContext('2d')!;
  const im = g.createImageData(w, h);
  for (let i = 0; i < px.length; i++) {
    im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = px[i]!;
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
  return canvas;
}

/** The photo's rows, or null when the phone can't read it well enough (or the reader didn't load). */
export async function readOnPhone(canvas: HTMLCanvasElement): Promise<string[][] | null> {
  const stop: (() => unknown)[] = [];
  try {
    return await new Promise<string[][] | null>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('too slow')), GIVE_UP_MS);
      stop.push(() => clearTimeout(timer));
      void (async () => {
        const { createWorker, PSM } = await import('tesseract.js');
        const reader = await createWorker('eng', 1, {
          workerPath: `${FILES}/worker.min.js`,
          corePath: FILES,
          langPath: FILES,
          workerBlobURL: false,
          cacheMethod: 'none',
          errorHandler: reject,
        });
        stop.push(() => reader.terminate());
        const finder = new Worker(new URL('./table-worker.ts', import.meta.url), { type: 'module' });
        stop.push(() => finder.terminate());
        const tell = (m: ToWorker) => finder.postMessage(m);
        let last = '';
        const recognise = async (image: Page, mode: 'page' | 'cell'): Promise<ReadWord[]> => {
          if (mode !== last) await reader.setParameters({ tessedit_pageseg_mode: mode === 'page' ? PSM.SPARSE_TEXT : PSM.SINGLE_BLOCK, user_defined_dpi: '200' });
          last = mode;
          const { data } = await reader.recognize(toCanvas(image), {}, { blocks: true });
          const lines = (data.blocks ?? []).flatMap((b) => b.paragraphs.flatMap((p) => p.lines));
          return lines.flatMap((l) =>
            l.words.map((x) => ({ text: x.text, sure: x.confidence, x: x.bbox.x0, y: l.bbox.y0, w: x.bbox.x1 - x.bbox.x0, h: l.bbox.y1 - l.bbox.y0 })),
          );
        };
        // One picture at a time: the reader's mode must not change half way through one.
        let queue: Promise<unknown> = Promise.resolve();
        finder.onerror = reject;
        finder.onmessage = (e: MessageEvent<FromWorker>) => {
          const m = e.data;
          if ('done' in m) resolve(m.done.sure >= SURE_ENOUGH ? m.done.rows : null);
          else queue = queue.then(async () => tell({ id: m.ask.id, words: await recognise(m.ask.image, m.ask.mode) })).catch(reject);
        };
        tell({ page: toPage(canvas) });
      })().catch(reject);
    });
  } catch {
    return null;
  } finally {
    stop.forEach((s) => void s());
  }
}
