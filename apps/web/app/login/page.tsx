import type { Metadata, Viewport } from 'next';
import { LoginStage } from '@/components/login/login-stage';

export const metadata: Metadata = { title: 'Login', description: 'Sheru pulls the curtain: login to KYA KARU and keep your own plan.' };
export const viewport: Viewport = { themeColor: '#000000' };

/** Full screen, no app chrome: the curtain is the whole page (ADR 0053). */
export default function LoginPage() {
  return <LoginStage />;
}
