import type { Metadata } from 'next';
import { AppLockGate } from '@/components/app-lock';
import { IntroFlow } from '@/components/login/intro-flow';

export const metadata: Metadata = { title: 'Welcome', description: 'Sheru and the squad get to know you.' };

/** The questions after login (ADR 0054): full screen, each guide in their own colour. */
export default function WelcomePage() {
  return (
    <AppLockGate>
      <IntroFlow />
    </AppLockGate>
  );
}
