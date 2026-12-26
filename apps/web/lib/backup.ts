/** A plan as a file the student keeps (ADR 0062): plans live only on this device until cloud sign-in. */
import type { IsoDate } from '@kyakaru/core/calendar';
import { allSemesters, buildModel } from './model';
import { EMPTY_DATA, type AppData } from './store';

const APP = 'kyakaru-plan';

/** The Telegram link is a secret and belongs to this device, so it never goes in the file. */
export function makeBackup(data: AppData, today: IsoDate): string {
  const { telegram: _t, ...plan } = data;
  return JSON.stringify({ app: APP, savedOn: today, plan });
}

/** Null unless it's our file and every screen's numbers can be worked out from it. */
export function readBackup(text: string, today: IsoDate): AppData | null {
  try {
    const file = JSON.parse(text) as { app?: unknown; plan?: Partial<AppData> };
    const p = file.plan;
    if (file.app !== APP || !p || p.version !== 1) return null;
    const { telegram: _t, ...plan } = { ...EMPTY_DATA, ...p } as AppData;
    for (const [k, v] of Object.entries(EMPTY_DATA)) if (Array.isArray(v) && !Array.isArray(plan[k as keyof typeof plan])) return null;
    if (typeof plan.marks !== 'object' || plan.marks === null) return null;
    buildModel(plan, today);
    allSemesters(plan, today);
    return plan;
  } catch {
    return null;
  }
}
