import { fileURLToPath } from 'node:url';

// Point Tailwind at this folder's config explicitly: the dev server may be started from the repo root.
export default {
  plugins: {
    tailwindcss: { config: fileURLToPath(new URL('./tailwind.config.js', import.meta.url)) },
    autoprefixer: {},
  },
};
