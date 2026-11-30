import { Music, SlidersHorizontal } from 'lucide-react';
import { universeScene } from '@/components/characters/UniverseGrid';
import { cn } from '@/lib/cn';
import { UNIVERSES, type Universe } from '@shared/characters.ts';
import type { SubtitleOptions, SubtitleStyle, VideoLength } from '@shared/promptVideo.ts';
import { presetOptions } from '@shared/promptVideo.ts';
import { SubtitleText } from './SubtitleLook';
import { lengthLabel } from '@shared/promptVideo.ts';

/** the subtitle as it will be burned in, animated on the preview (same look as the wizard's settings) */
function LiveSubtitle({ style, opts }: { style: SubtitleStyle; opts?: SubtitleOptions }) {
  if (style === 'none') return null;
  return <p className="px-3 text-center"><SubtitleText opts={opts ?? presetOptions(style)} /></p>;
}

/** The video being put together: the universe's scene drifting, the cast, the length, subtitles and music. */
export function WizardPreview({ universe, cast, length, subtitles, subOpts, music, story, className, mini, watermark }: {
  universe: Universe; cast: { id: string; name: string; image: string | null }[]; length: VideoLength;
  subtitles: SubtitleStyle; subOpts?: SubtitleOptions; music: string | null; story: string; className?: string; mini?: boolean; watermark?: boolean;
}) {
  return (
    <figure className={cn('relative aspect-[9/16] w-full overflow-hidden rounded-[1.75rem] border-[5px] border-zinc-900 bg-zinc-900 shadow-2xl shadow-violet-900/30', className)}
      aria-label={`Aperçu : univers ${UNIVERSES[universe].label}, ${lengthLabel(length)}`}>
      {universe === 'perso' ? (
        <div className="absolute inset-0 grid place-items-center bg-gradient-to-br from-violet-900 via-zinc-900 to-coral-900/60"><SlidersHorizontal className="h-10 w-10 text-violet-300/70" aria-hidden /></div>
      ) : (
        <div key={universe} className="anim-fadein absolute inset-0">
          <img src={universeScene(universe)} alt="" className="anim-kenburns h-full w-full object-cover motion-reduce:animate-none" />
        </div>
      )}
      <div className="absolute inset-0 bg-gradient-to-b from-black/50 via-transparent to-black/70" />

      <div className="absolute inset-x-0 top-0 flex items-start justify-between gap-2 p-3">
        <span className="flex flex-col items-start gap-1.5">
          <span key={length} className="anim-popin rounded-full bg-black/55 px-2.5 py-1 text-[11px] font-semibold tabular-nums text-white backdrop-blur">{lengthLabel(length)}</span>
          {watermark && !mini && (
            <span className="anim-popin inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-violet-500 via-fuchsia-400 to-coral-500 p-px shadow-lg shadow-black/30">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-zinc-950/80 py-0.5 pl-0.5 pr-2">
                <img src="/brand/storyit-icon-48.png" alt="" className="h-4 w-4 rounded-[5px]" />
                <span className="flex flex-col leading-none"><span className="text-[5px] font-bold uppercase tracking-[0.2em] text-white/70">Fait avec</span><span className="whitespace-nowrap text-[9px] font-extrabold text-white">Storyit.fun</span></span>
              </span>
            </span>
          )}
        </span>
        {!mini && cast.length > 0 && (
          <span className="flex -space-x-2">
            {cast.slice(0, 5).map((c) => (
              <span key={c.id} className="anim-popin h-8 w-8 overflow-hidden rounded-full border-2 border-white/80 bg-zinc-800" title={c.name}>
                {c.image && <img src={c.image} alt="" className="h-full w-full object-cover object-[12%_0%] [transform:scale(2.2)] [transform-origin:12%_0%]" />}
              </span>
            ))}
          </span>
        )}
      </div>

      {!mini && subOpts && subOpts.position !== 'bottom' && (
        <div className={subOpts.position === 'top' ? 'absolute inset-x-0 top-[22%]' : 'absolute inset-x-0 top-1/2 -translate-y-1/2'}><LiveSubtitle style={subtitles} opts={subOpts} /></div>
      )}
      {!mini && <figcaption className="absolute inset-x-0 bottom-0 space-y-3 p-3 pb-4">
        {story.trim() && <p className="line-clamp-2 px-1 text-center text-[11px] text-white/80">{story.trim()}</p>}
        {(subOpts?.position ?? 'bottom') === 'bottom' && <LiveSubtitle style={subtitles} opts={subOpts} />}
        <div className="flex items-center justify-center">
          {music ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-black/55 px-2.5 py-1 text-[11px] text-white backdrop-blur">
              <Music className="h-3 w-3" aria-hidden />
              <span className="flex h-3 items-end gap-[2px]" aria-hidden>
                {[0, 1, 2, 3].map((i) => <span key={i} className="anim-eq h-3 w-[3px] rounded-full bg-coral-400" style={{ animationDelay: `${i * 0.15}s` }} />)}
              </span>
              Musique
            </span>
          ) : <span className="rounded-full bg-black/40 px-2.5 py-1 text-[11px] text-white/70">Sans musique</span>}
        </div>
      </figcaption>}
    </figure>
  );
}
