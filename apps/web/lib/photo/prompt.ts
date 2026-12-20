/** The instructions every AI reader gets for a timetable image (ADR 0023, 0025). */
export const PROMPT = `This is a photo or screenshot of an Indian college class timetable. Read it into the structured format.

- subjects: every distinct subject, with its full name and the short code exactly as printed (empty if there is none; never repeat the name as the code). Mark labs/practicals as "lab", tutorials as "tutorial", everything else "theory". If only a code is printed and a legend gives the name, use the legend.
- classes: one row per class in the week (Mon–Sat). Times in 24-hour HH:MM: if the timetable shows "9:00-9:50" or "1:30" with no AM/PM, afternoon times (1–6) are PM. A lab spanning several periods is ONE row from its first start to its last end. Look at the cell borders: a merged cell that stretches across three period columns ends at the END time of the third column, not the second. Use the subject's code if it has one, otherwise its name, exactly as in subjects. room: as printed, or empty.
- Skip breaks, lunch, library/free periods and anything that is not a class.
- If one cell lists several batches or alternatives (e.g. "DS Lab (B1) / OS Lab (B2)"), include the first and say so in note.
- readable: false if this is not a class timetable or is too blurry to read; then leave subjects and classes empty.
- note: one short sentence telling the student what to double-check (or empty if everything was clear).
Never invent classes that are not in the image.`;

/** The instructions for an exam schedule image (ADR 0029). */
export const EXAM_PROMPT = `This is a photo or screenshot of an Indian college exam schedule (date sheet). Read it into the structured format.

- papers: one row per exam paper, in date order. date as YYYY-MM-DD; if the year is not printed anywhere, use 0000 as the year (e.g. 0000-05-12). Never guess a year. subject: the subject name, with its code in brackets if printed, e.g. "Operating Systems (CS402)". time: as printed (e.g. "10:00-13:00"), or empty.
- If the schedule covers several branches or semesters, read only the first one and say which in note.
- kind: "mid" for mid-sem / internal / sessional / class tests, "end" for end-sem / final / university / semester exams, "" if it doesn't say.
- readable: false if this is not an exam schedule or is too blurry; then leave papers empty.
- note: one short sentence on anything the student should double-check (or empty).
Never invent papers that are not in the image.`;

export const EXAM_JSON_REPLY = `

Reply with ONLY one JSON object, no other text, in exactly this shape:
{"readable": true, "note": "", "kind": "end", "papers": [{"date": "2026-05-12", "subject": "Operating Systems (CS402)", "time": "10:00-13:00"}]}`;

/** For readers without a schema option: the exact JSON shape to reply with. */
export const JSON_REPLY = `

Reply with ONLY one JSON object, no other text, in exactly this shape:
{"readable": true, "note": "", "subjects": [{"name": "Database Management Systems", "code": "CS301", "type": "theory"}], "classes": [{"day": "Mon", "start": "09:00", "end": "09:50", "subject": "CS301", "room": "LH-4"}]}
"type" is one of "theory", "lab", "tutorial". "day" is one of "Mon", "Tue", "Wed", "Thu", "Fri", "Sat".`;

export const CALENDAR_PROMPT = `This is a photo or screenshot of an Indian college academic calendar. Read only what changes classes.

- entries: every holiday, vacation or break, exam period (mid-sem, end-sem, sessionals, practical exams), and every extra working day (e.g. a Saturday declared working). Skip events that don't stop classes (registration, fee payment, result, orientation, fest rehearsals, meetings, submissions) unless the calendar says there are no classes that day.
  - from / to as YYYY-MM-DD (the same date for one day). If the year is not printed anywhere, use 0000 as the year. Never guess a year.
  - kind: "holiday", "vacation" (a break of several days: winter, summer, Diwali/Puja break), "exam-period" or "working-day".
  - name: as printed, short (e.g. "Diwali", "Mid-sem exams", "Winter vacation").
  - follows: for a working day that runs another weekday's timetable ("Saturday will follow Monday's timetable"), that weekday as Mon..Sat; otherwise "".
- semesterStart / lastTeachingDay: the date classes begin (commencement of classes) and the last teaching / instructional day, as YYYY-MM-DD (0000 year if not printed); "" if not given. If the calendar covers several semesters, read the one that starts first and say so in note.
- readable: false if this is not an academic calendar or is too blurry; then leave entries empty.
- note: one short sentence on anything the student should double-check (or empty).
Never invent dates that are not in the image.`;

export const CALENDAR_JSON_REPLY = `

Reply with ONLY one JSON object, no other text, in exactly this shape:
{"readable": true, "note": "", "semesterStart": "2026-07-20", "lastTeachingDay": "2026-11-14", "entries": [{"from": "2026-10-20", "to": "2026-10-24", "kind": "vacation", "name": "Diwali break", "follows": ""}]}`;
