import type { Metadata } from 'next';
import { AccountCard } from '@/components/account-card';
import { BuntyExtensionCard } from '@/components/bunty-extension-card';
import { InstallButton } from '@/components/pwa';
import { TelegramCard } from '@/components/telegram-card';

export const metadata: Metadata = { title: 'Me' };

export default function MePage() {
  return (
    <main className="stagger space-y-3">
      <p style={{ '--i': 0 } as React.CSSProperties} className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Profile</p>
      <h1 style={{ '--i': 1 } as React.CSSProperties} className="text-[44px] leading-[.9] font-black uppercase [font-stretch:125%]">Me</h1>
      <p style={{ '--i': 2 } as React.CSSProperties} className="text-sm text-mute">
        Your account, your answers, the app, and Bunty on Telegram and in your browser.
      </p>
      <div style={{ '--i': 3 } as React.CSSProperties} className="pt-3">
        <AccountCard />
      </div>
      <div style={{ '--i': 3 } as React.CSSProperties} className="pt-3">
        <InstallButton />
      </div>
      <div style={{ '--i': 4 } as React.CSSProperties} className="pt-3">
        <TelegramCard />
      </div>
      <div style={{ '--i': 5 } as React.CSSProperties} className="pt-3">
        <BuntyExtensionCard />
      </div>
    </main>
  );
}
