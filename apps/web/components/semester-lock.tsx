'use client';

/**
 * The semester's end (ADR 0050). Once the student has confirmed the final last day and the
 * semester is over (last class day, or its end-sem / lab exams if later), Bunty moves it to
 * My semesters by himself, locked. Past a rough or unconfirmed last day, he asks once a day.
 */
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { buntySay } from '@/lib/bunty-bus';
import { localToday } from '@/lib/model';
import { readData, semesterOverDay, startNewSemester, useAppData, useHydrated } from '@/lib/store';

const ASKED = 'kyakaru:asked-final';

export function SemesterLock() {
  const hydrated = useHydrated();
  const data = useAppData();
  const router = useRouter();
  const sem = data.semester;
  const over = sem ? semesterOverDay(data) : null;

  useEffect(() => {
    if (!hydrated || !sem || !over) return;
    const today = localToday();
    if (today <= over) return;
    if (sem.endFinal) {
      const name = sem.name;
      startNewSemester(false, { locked: true });
      // Shown even when Bunty is quiet: the student should always know where their semester went.
      buntySay(
        { tone: 'cheer', title: `${name} is over 🎓`, text: 'Bunty moved it to My semesters with its full report. It’s locked now, nothing can change. Set up your next semester when you’re ready.' },
        { asked: true, action: { label: 'See the report', run: () => router.push('/attendance/semesters') } },
      );
      return;
    }
    // Not confirmed yet: ask once a day, never archive on a guess.
    try {
      if (localStorage.getItem(ASKED) === today) return;
      localStorage.setItem(ASKED, today);
    } catch {
      /* private mode: ask anyway */
    }
    const rough = !!readData().semester?.endGuess;
    buntySay(
      {
        tone: 'warn',
        title: 'Semester khatam? 🏁',
        text: `${rough ? 'Your last class day was a rough guess' : 'Your last class day has passed'}. Set the final date in Dates & target, and Bunty will move this semester to My semesters once it’s over.`,
      },
      { action: { label: 'Set final date', run: () => router.push('/attendance/setup/semester#sem-end') } },
    );
  }, [hydrated, sem, over, router]);

  return null;
}
