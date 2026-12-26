/** The bot's links in one JSON file, for running it on a computer. */
import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { Store, type Link } from './store';

export function fileStore(file: string): { store: Store; flush: () => void } {
  let links: Record<string, Link> = {};
  try {
    links = (JSON.parse(readFileSync(file, 'utf8')) as { links: Record<string, Link> }).links;
  } catch (e) {
    // Missing is a first run. A damaged file is kept aside, never written over.
    if (existsSync(file)) {
      renameSync(file, `${file}.damaged-${Date.now()}`);
      console.error('[bunty] the saved links could not be read; kept as a .damaged file', (e as Error).message);
    }
  }
  let timer: NodeJS.Timeout | null = null;
  const flush = () => {
    mkdirSync(dirname(file), { recursive: true });
    const tmp = `${file}.tmp`;
    writeFileSync(tmp, JSON.stringify({ links }));
    renameSync(tmp, file);
  };
  // Debounced, atomic save.
  const store = new Store(links, () => {
    timer ??= setTimeout(() => {
      timer = null;
      flush();
    }, 300);
  });
  return { store, flush };
}
