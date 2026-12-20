/**
 * What the AI reads out of a timetable photo (ADR 0023). Shared by the server
 * route and the review screen; the student confirms every row before it's saved.
 */
import { z } from 'zod';

export const DAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;

export const ExtractedTimetable = z.object({
  /** False when the photo isn't a class timetable or can't be read. */
  readable: z.boolean(),
  /** One short line for the student: anything unclear they should check. */
  note: z.string(),
  subjects: z.array(
    z.object({
      name: z.string(),
      /** Short code as printed (e.g. "CS401" or "OS"); empty if none. */
      code: z.string(),
      type: z.enum(['theory', 'lab', 'tutorial']),
    }),
  ),
  classes: z.array(
    z.object({
      day: z.enum(DAYS),
      /** 24-hour HH:MM. */
      start: z.string(),
      end: z.string(),
      /** The subject's code if it has one, otherwise its name, exactly as in `subjects`. */
      subject: z.string(),
      room: z.string(),
    }),
  ),
});

export type ExtractedTimetable = z.infer<typeof ExtractedTimetable>;

/** What the AI reads out of an exam schedule photo (ADR 0029). */
export const ExtractedExams = z.object({
  readable: z.boolean(),
  note: z.string(),
  /** "mid" for mid-sem / internal / sessional, "end" for end-sem / final / university exams, "" if not said. */
  kind: z.enum(['mid', 'end', '']),
  papers: z.array(
    z.object({
      /** YYYY-MM-DD; year "0000" when the schedule doesn't print one. */
      date: z.string(),
      subject: z.string(),
      /** As printed, e.g. "10:00-13:00"; empty if none. */
      time: z.string(),
    }),
  ),
});

export type ExtractedExams = z.infer<typeof ExtractedExams>;

/** Which kind of document the photo is. */
/** A college academic calendar (ADR 0030): only days that change classes. Year 0000 when not printed. */
export const ExtractedCalendar = z.object({
  readable: z.boolean(),
  note: z.string(),
  /** When classes start and the last teaching day, if printed; otherwise "". */
  semesterStart: z.string(),
  lastTeachingDay: z.string(),
  entries: z.array(
    z.object({
      /** YYYY-MM-DD. */
      from: z.string(),
      to: z.string(),
      kind: z.enum(['holiday', 'exam-period', 'vacation', 'working-day']),
      name: z.string(),
      /** For a working day that runs another day's timetable, else "". */
      follows: z.enum(['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', '']),
    }),
  ),
});
export type ExtractedCalendar = z.infer<typeof ExtractedCalendar>;

export type DocKind = 'timetable' | 'exams' | 'calendar';

/**
 * Why no timetable came back. `not-configured`: KYA KARU's own readers are off (or their
 * free photos are used up) and the student has no key of their own.
 */
export type PhotoError =
  | 'not-configured'
  | 'too-big'
  | 'bad-image'
  | 'unreadable'
  | 'refused'
  | 'own-key-bad'
  | 'own-key-credit'
  | 'busy'
  | 'failed'
  /** The phone has no internet (decided on the phone, before calling the reader). */
  | 'offline';

/** Who read the photo: KYA KARU's paid reader, its free backup, or the student's own key. */
export type PhotoReader = 'kyakaru' | 'kyakaru-free' | 'own';

/** What the student's device sends besides the image. The key is used once, never stored. */
export interface OwnKey {
  readonly provider: string;
  readonly key: string;
  readonly model?: string;
  /** Use the student's key before KYA KARU's readers. */
  readonly first?: boolean;
}
