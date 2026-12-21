/**
 * Rendered pictures and clips for the guides (ADR 0036), keyed by guide id from the registry.
 * A guide without an entry shows their emoji. When a new character is generated, clean the clip
 * (docs/design/02-mascot.md § Media pipeline), put it in public/mascots and add a line here.
 */
export interface GuideMedia {
  /** Still, cream studio background (or transparent). */
  readonly image: string;
  /** Short seamless loop, portrait 9:16, no audio. */
  readonly loop?: string;
  /** First frame of the loop. */
  readonly poster?: string;
  /**
   * Where the face sits in `image`, for round profile pictures (squad dock, sidebar):
   * CSS background-size and background-position that fill a circle with the head.
   */
  readonly face?: { readonly size: string; readonly pos: string };
}

export const GUIDE_MEDIA: Readonly<Record<string, GuideMedia>> = {
  sheru: { image: '/mascots/sheru.webp', loop: '/mascots/sheru-walk-sm.mp4', poster: '/mascots/sheru-poster.webp', face: { size: '207% auto', pos: '50% 2%' } },
  bunty: { image: '/mascots/bunty.webp', loop: '/mascots/bunty-loop.mp4', poster: '/mascots/bunty-poster.webp', face: { size: '194% auto', pos: '54% 4%' } },
};

/**
 * Each guide's own colour, taken from the character (website only: name underlines, picker).
 * Kept clear of indigo (brand) and of the red / amber / green attendance colours.
 */
export const GUIDE_COLORS: Readonly<Record<string, string>> = {
  sheru: '#c08a2e',
  bunty: '#ff6a2b',
  gilli: '#a8663a',
  gajju: '#6f7f98',
  cheeku: '#1f8fd6',
  mausi: '#d46a9a',
  kachhu: '#1d9a8a',
};

/**
 * A guide's dark surface (ADR 0043): ink blended toward the guide's own colour, with a soft
 * glow in one corner, so the card feels like theirs without being a slab of full colour.
 * Sets `--guide` too, for shadows and accents inside.
 */
export function guideSurface(id: string): import('react').CSSProperties {
  const c = GUIDE_COLORS[id] ?? '#5b3df5';
  return {
    '--guide': c,
    backgroundColor: '#0b0b0b',
    backgroundImage: `radial-gradient(120% 90% at 100% 0%, color-mix(in oklab, ${c} 50%, transparent) 0%, transparent 62%), linear-gradient(155deg, #0b0b0b 30%, color-mix(in oklab, ${c} 34%, #0b0b0b) 100%)`,
  } as import('react').CSSProperties;
}
