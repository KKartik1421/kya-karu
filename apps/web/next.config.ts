import { copyFileSync, existsSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import type { NextConfig } from 'next';

// The on-device photo reader's files, served from our own site (ADR 0063). "7" is tesseract.js's major version.
const ocr = join(__dirname, 'public/ocr/7');
if (!existsSync(join(ocr, 'eng.traineddata.gz'))) {
  mkdirSync(ocr, { recursive: true });
  const from = createRequire(join(__dirname, 'package.json'));
  const tesseract = dirname(from.resolve('tesseract.js/package.json'));
  const core = dirname(createRequire(join(tesseract, 'package.json')).resolve('tesseract.js-core/package.json'));
  for (const kind of ['', '-simd', '-relaxedsimd']) copyFileSync(join(core, `tesseract-core${kind}-lstm.wasm.js`), join(ocr, `tesseract-core${kind}-lstm.wasm.js`));
  copyFileSync(join(tesseract, 'dist/worker.min.js'), join(ocr, 'worker.min.js'));
  copyFileSync(join(dirname(from.resolve('@tesseract.js-data/eng/package.json')), '4.0.0_best_int/eng.traineddata.gz'), join(ocr, 'eng.traineddata.gz'));
}

const dev = process.env.NODE_ENV !== 'production';
const TURNSTILE = 'https://challenges.cloudflare.com';

// Pages are static, so inline scripts can't carry a nonce; everything else is locked to our own site (ADR 0062).
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline' 'wasm-unsafe-eval' ${TURNSTILE}${dev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "media-src 'self' blob:",
  "font-src 'self' data:",
  `connect-src 'self'${dev ? ' ws:' : ''}`,
  "worker-src 'self' blob:",
  `frame-src ${TURNSTILE}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

// The version students download (ADR 0064) builds next to the normal one, never over it.
const download = process.env.NEXT_PUBLIC_EDITION === 'download';

const config: NextConfig = {
  ...(download ? { distDir: '.next-download' } : {}),
  async redirects() {
    return download && process.env.NEXT_PUBLIC_BOT !== '1' ? [{ source: '/attendance/telegram', destination: '/attendance', permanent: false }] : [];
  },
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'Content-Security-Policy', value: csp },
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), payment=(), microphone=(self)' },
        ],
      },
      { source: '/ocr/:file*', headers: [{ key: 'Cache-Control', value: 'public, max-age=31536000, immutable' }] },
      // Clips and pictures: keep them for a day, then check for a newer one in the background.
      { source: '/(mascots|login)/:file(.+\\.(?:mp4|webp|jpg))', headers: [{ key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' }] },
    ];
  },
  // Workspace packages ship TypeScript source; Next compiles them.
  transpilePackages: ['@kyakaru/core'],
  reactStrictMode: true,
  poweredByHeader: false,
};

export default config;
