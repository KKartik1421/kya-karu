/** Runs the picture work off the main thread, so a cheap phone doesn't freeze (ADR 0063). */
import { readTableImage, type Page, type ReadWord } from './table-image';

export type ToWorker = { readonly page: Page } | { readonly id: number; readonly words: ReadWord[] };
export type FromWorker =
  | { readonly ask: { readonly id: number; readonly image: Page; readonly mode: 'page' | 'cell' } }
  | { readonly done: { readonly rows: string[][]; readonly sure: number } };

const waiting = new Map<number, (words: ReadWord[]) => void>();
let next = 0;
const send = (m: FromWorker) => self.postMessage(m);

self.onmessage = async (e: MessageEvent<ToWorker>) => {
  const m = e.data;
  if ('words' in m) {
    waiting.get(m.id)?.(m.words);
    waiting.delete(m.id);
    return;
  }
  const done = await readTableImage(
    m.page,
    (image, mode) =>
      new Promise((resolve) => {
        const id = next++;
        waiting.set(id, resolve);
        send({ ask: { id, image, mode } });
      }),
  );
  send({ done });
};
