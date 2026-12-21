/**
 * A guide's round profile picture (ADR 0058): the face cropped from their art when it exists
 * (GUIDE_MEDIA[id].face), otherwise their emoji on a soft disc of their own colour. Used by the
 * website's squad dock and the app's side menu, so a new guide gets a picture by adding art.
 */
import { GUIDE_COLORS, GUIDE_MEDIA } from '@/lib/mascots';

export function GuideAvatar({ id, emoji, size = 40, dim = false, className = '' }: { id: string; emoji: string; size?: number; dim?: boolean; className?: string }) {
  const media = GUIDE_MEDIA[id];
  const color = GUIDE_COLORS[id] ?? '#5b3df5';
  const face = media?.face;
  return (
    <span
      aria-hidden
      className={`relative inline-grid shrink-0 place-items-center overflow-hidden rounded-full bg-cover transition-[filter,opacity] duration-300 ${dim ? 'opacity-70 grayscale-[.65]' : ''} ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.5,
        backgroundColor: face ? '#f3eee6' : `color-mix(in oklab, ${color} 22%, white)`,
        ...(face && media ? { backgroundImage: `url(${media.image})`, backgroundSize: face.size, backgroundPosition: face.pos, backgroundRepeat: 'no-repeat' } : {}),
        boxShadow: `inset 0 0 0 2px color-mix(in oklab, ${color} ${dim ? 25 : 55}%, transparent)`,
      }}
    >
      {face ? null : <span className="leading-none">{emoji}</span>}
    </span>
  );
}
