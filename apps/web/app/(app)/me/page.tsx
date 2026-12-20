import type { Metadata } from 'next';
import { BuntyExtensionCard } from '@/components/bunty-extension-card';
import { InstallButton } from '@/components/pwa';

export const metadata: Metadata = { title: 'Me' };

export default function MePage() {
  return (
    <main className="stagger space-y-3">
      <p style={{ '--i': 0 } as React.CSSProperties} className="text-[10px] font-bold tracking-[.3em] text-mute uppercase">Profile</p>
      <h1 style={{ '--i': 1 } as React.CSSProperties} className="text-[44px] leading-[.9] font-black uppercase [font-stretch:125%]">Me</h1>
      <p style={{ '--i': 2 } as React.CSSProperties} className="text-sm text-mute">
        Sign-in, your semester, college and privacy settings will live here.
      </p>
      <div style={{ '--i': 3 } as React.CSSProperties} className="pt-3">
        <InstallButton />
      </div>
      <div style={{ '--i': 4 } as React.CSSProperties} className="pt-3">
        <BuntyExtensionCard />
      </div>
    </main>
  );
}
