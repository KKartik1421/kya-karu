import type { Metadata, Viewport } from 'next';
import { Archivo, Mukta } from 'next/font/google';
import Script from 'next/script';
import { AppHistory } from '@/components/app-history';
import { PwaHost } from '@/components/pwa';
import './globals.css';

const archivo = Archivo({ subsets: ['latin'], axes: ['wdth'], variable: '--font-archivo', display: 'swap' });
const mukta = Mukta({
  subsets: ['devanagari', 'latin'],
  weight: ['500', '700', '800'],
  variable: '--font-mukta',
  preload: false, // ~240 KB: fetched only by pages that show Hindi
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'KYA KARU?', template: '%s · KYA KARU?' },
  description: 'College में हूँ, अब क्या करूँ? Ask Sheru: attendance, money, food, notes and more for hostelers.',
  applicationName: 'KYA KARU',
  appleWebApp: { capable: true, title: 'KYA KARU', statusBarStyle: 'default' },
  icons: { apple: '/icons/apple-touch-icon.png' },
  formatDetection: { telephone: false },
};

export const viewport: Viewport = {
  themeColor: '#e9e6e1',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html suppressHydrationWarning lang="en" className={`${archivo.variable} ${mukta.variable}`}>
      <body className="min-h-dvh">
        {/* Website intro curtain: decide before paint whether it shows (once per tab), so nothing flashes. */}
        <Script id="kk-intro" strategy="beforeInteractive">
          {`try{var d=document.documentElement;if(location.pathname!=='/'||sessionStorage.getItem('kk:intro')==='1'||matchMedia('(prefers-reduced-motion: reduce)').matches){d.classList.add('intro-seen')}else{d.classList.add('site-intro')}}catch(e){}`}
        </Script>
        {/* The website (/) and the app (/home and everything under it) have their own layouts (ADR 0035). */}
        {children}
        <PwaHost />
        <AppHistory />
      </body>
    </html>
  );
}
