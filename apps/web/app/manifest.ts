import type { MetadataRoute } from 'next';
import { isOpenable, visibleFeatures } from '@kyakaru/core';

/**
 * Installable app (ADR 0032). Shortcuts (long-press the home-screen icon) come from the
 * feature registry, so a new feature gets one without touching this file (ADR 0011).
 */
export default function manifest(): MetadataRoute.Manifest {
  const icon = { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' };
  return {
    id: '/',
    name: 'KYA KARU?',
    short_name: 'KYA KARU',
    description: 'College में हूँ, अब क्या करूँ? Attendance, bunks, exams and trips home, with Bunty.',
    start_url: '/home?source=app',
    scope: '/',
    display: 'standalone',
    orientation: 'portrait',
    background_color: '#e9e6e1',
    theme_color: '#e9e6e1',
    lang: 'en-IN',
    categories: ['education', 'productivity', 'lifestyle'],
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Android: KYA KARU shows up in the share menu (WhatsApp, Gallery, Files). ADR 0034.
    share_target: {
      action: '/share-target',
      method: 'POST',
      enctype: 'multipart/form-data',
      params: {
        title: 'title',
        text: 'text',
        url: 'url',
        files: [
          {
            name: 'file',
            accept: [
              'image/*',
              'application/pdf',
              'text/csv',
              'text/plain',
              'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
              'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
              '.pdf',
              '.csv',
              '.xlsx',
              '.docx',
            ],
          },
        ],
      },
    },
    shortcuts: [
      ...visibleFeatures()
        .filter(isOpenable)
        .map((f) => ({ name: f.name, short_name: f.guide.name, url: f.route, icons: [icon] })),
      { name: 'Ask Sheru', short_name: 'Ask Sheru', url: '/ask', icons: [icon] },
    ],
  };
}
