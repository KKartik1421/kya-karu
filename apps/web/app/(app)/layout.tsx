import { AppLockGate } from '@/components/app-lock';
import { AskFirstHost } from '@/components/ask-first';
import { BottomNav } from '@/components/bottom-nav';
import { BrowserBunty } from '@/components/browser-bunty';
import { BuntyHost } from '@/components/bunty-host';
import { ReminderHost } from '@/components/pwa';
import { SemesterLock } from '@/components/semester-lock';
import { SideNav } from '@/components/side-nav';
import { TelegramSync } from '@/components/telegram-sync';
import { TimeAwayHost } from '@/components/time-away-host';
import { DOWNLOAD, TELEGRAM } from '@/lib/edition';

/** The app: side menu on desktop, bottom bar in phone browsers (ADR 0020), Bunty and reminders. */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <AppLockGate>
      <SideNav />
      <div className="lg:pl-72">
        <div className="mx-auto min-h-dvh w-full max-w-md px-5 pt-[max(env(safe-area-inset-top),1.25rem)] pb-32 md:max-w-2xl lg:max-w-6xl lg:px-10 lg:pt-10 lg:pb-28">
          {children}
        </div>
      </div>
      <BottomNav />
      <BuntyHost />
      <ReminderHost />
      <SemesterLock />
      {!DOWNLOAD && <BrowserBunty />}
      {TELEGRAM && <TelegramSync />}
      <TimeAwayHost />
      <AskFirstHost />
    </AppLockGate>
  );
}
