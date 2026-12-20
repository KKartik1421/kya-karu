/** What to tell the student when a photo or file can't be read (shared by every reader screen). */
import type { ImportError } from './files';
import type { PhotoError } from './schema';

export const READ_ERROR: Partial<Record<PhotoError | ImportError, string>> = {
  'not-configured': 'KYA KARU’s photo reader is off right now. Add your own AI key, upload Excel/Word/PDF, or paste the text.',
  'own-key-bad': 'Your AI key didn’t work. Check it, or try another way.',
  'own-key-credit': 'Your AI key is out of credit.',
  busy: 'The AI is busy right now. Try again in a minute.',
  unreadable: 'I couldn’t read that. Try a straighter, brighter photo.',
  'too-big': 'That photo is too big. Try a screenshot instead.',
  'bad-image': 'That image didn’t open. Try another photo.',
  refused: 'The AI wouldn’t read that one. Try another way.',
  'no-table': 'I couldn’t find any dates in that file.',
  unsupported: 'I can’t read that kind of file. Use a photo, PDF, Excel, Word or CSV.',
  'old-excel': 'That’s an old .xls file: save it as .xlsx or CSV first.',
  broken: 'I couldn’t open that file.',
  offline: 'No internet right now 📴 Reading a photo needs the net. Excel, Word, PDF and typing work offline.',
};

/** Errors where the student's own AI key would help. */
export const KEY_HELPS: ReadonlySet<string> = new Set(['not-configured', 'own-key-bad', 'own-key-credit']);
