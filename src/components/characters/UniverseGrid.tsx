import { Check, SlidersHorizontal } from 'lucide-react';
import { cn } from '@/lib/cn';
import { UNIVERSES, type Universe } from '@shared/characters.ts';

export const universeImage = (u: Universe) => `/characters/universes/${u}.webp`;
/** a scene of each universe (two characters in a set), for the video wizard */
export const universeScene = (u: Universe) => `/studio/universes/${u}.webp`;

/** The universe tiles (a character on light grey for each), shared by the Personnages page and the video wizard. */
export function UniverseGrid({ value, onChange, label, cols = 'grid-cols-3 sm:grid-cols-5', hideCustom, imageFor = universeImage, ratio }: {
  value: Universe; onChange: (u: Universe) => void; label: string; cols?: string; hideCustom?: boolean; imageFor?: (u: Universe) => string;
  /** frame of the picture; defaults to the real ratio of the images used, so nothing (heads, faces) gets cut */
  ratio?: string;
}) {
  const list = (Object.keys(UNIVERSES) as Universe[]).filter((u) => !(hideCustom && u === 'perso'));
  const frame = ratio ?? (imageFor === universeScene ? 'aspect-[2/3]' : 'aspect-[3/4]');
  return (
    <div role="radiogroup" aria-label={label} className={cn('grid gap-2.5', cols)}>
      {list.map((u) => {
        const on = value === u;
        return (
          <button key={u} type="button" role="radio" aria-checked={on} onClick={() => onChange(u)} title={UNIVERSES[u].hint}
            className={cn('group relative flex flex-col overflow-hidden rounded-2xl border bg-ink-900 p-1.5 text-left transition [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60',
              on ? 'border-violet-500 ring-2 ring-violet-500/40' : 'border-line/10 hover:border-line/25')}>
            <span className={cn('relative block w-full overflow-hidden rounded-xl bg-line/[0.04]', frame)}>
              {u === 'perso' ? (
                <span className="absolute inset-0 grid place-items-center"><SlidersHorizontal className={cn('h-6 w-6', on ? 'text-violet-300' : 'text-zinc-500')} aria-hidden /></span>
              ) : (
                <img src={imageFor(u)} alt="" width={240} height={320} loading="lazy" className={cn('absolute inset-0 h-full w-full object-cover object-top transition duration-700 group-hover:scale-[1.04] motion-reduce:transition-none', on && 'scale-[1.04]')} />
              )}
              {on && <span className="anim-popin absolute right-1.5 top-1.5 grid h-5 w-5 place-items-center rounded-full bg-violet-600 text-white"><Check className="h-3 w-3" aria-hidden /></span>}
            </span>
            <span className={cn('block truncate px-1 pb-0.5 pt-1.5 text-[11px] font-semibold leading-tight sm:text-xs', on ? 'text-zinc-50' : 'text-zinc-300')}>{UNIVERSES[u].label}</span>
          </button>
        );
      })}
    </div>
  );
}
