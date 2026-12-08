import { ArrowRight } from 'lucide-react';
import { useState } from 'react';
import { RESULT_HIGHLIGHTS } from '@/data/results';
import { SHOWCASE_FRUIT, type ShowcaseVideo } from '@/data/showcase';
import { useLang } from '@/lib/lang';
import { StartLink } from './StartLink';
import { VideoCard } from './VideoCard';
import { VideoLightbox } from './VideoLightbox';
import { VideoWall } from './VideoWall';

// the row of phones: the strongest fruit drama in the middle, smaller and lighter towards the edges
const ROW = [SHOWCASE_FRUIT[3], SHOWCASE_FRUIT[1], SHOWCASE_FRUIT[0], SHOWCASE_FRUIT[2], SHOWCASE_FRUIT[4]].filter(Boolean) as ShowcaseVideo[];
const SIZE = ['w-[17%] opacity-60', 'w-[20%] opacity-90', 'w-[25%]', 'w-[20%] opacity-90', 'w-[17%] opacity-60'];

/** Style C hero: one huge sentence, one black button, the videos as the product, a wall of videos drifting behind. */
export function Hero() {
  const [open, setOpen] = useState<ShowcaseVideo | null>(null);
  const lang = useLang(); const fr = lang === 'fr';
  return (
    <section className="relative overflow-hidden pt-28 sm:pt-36">
      <VideoWall columns={7} className="hidden md:block" />
      <VideoWall columns={4} opacity={0.16} className="md:hidden" />
      <div className="relative mx-auto max-w-5xl px-4 text-center md:px-6">
        <p className="text-xs font-semibold uppercase tracking-[0.14em] text-zinc-500">{fr ? 'Le studio des mini-séries de fruits' : 'The fruit mini-series studio'}</p>
        <h1 className="mt-4 font-display text-[3.6rem] leading-[0.95] text-zinc-50 sm:text-7xl md:text-8xl lg:text-[7.5rem]">
          {fr ? <>Une idée.<br /><span className="text-violet-400">Une série.</span></> : <>One idea.<br /><span className="text-violet-400">One series.</span></>}
        </h1>
        <p className="mx-auto mt-6 max-w-xl text-base leading-relaxed text-zinc-500 sm:text-xl">
          {fr ? 'Tu écris une phrase. Storyit crée la vidéo : personnages, voix, sous-titres et musique. Prête à poster sur TikTok.'
            : 'Write one sentence. Storyit makes the video: characters, voices, subtitles and music. Ready to post on TikTok.'}
        </p>
        <div className="mt-8 flex flex-col items-center justify-center gap-3 sm:flex-row sm:gap-6">
          <StartLink to="/app/prompts" className="touch-hit inline-flex h-12 items-center gap-2 rounded-full bg-violet-600 px-7 text-[15px] font-semibold text-white transition hover:bg-violet-500 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400 focus-visible:ring-offset-2 focus-visible:ring-offset-ink-950">
            {fr ? 'Créer ma première vidéo' : 'Make my first video'}
          </StartLink>
          <a href="#examples" className="touch-hit inline-flex h-12 items-center gap-1.5 rounded-full px-3 text-[15px] font-semibold text-zinc-50 transition hover:text-violet-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-400">
            {fr ? 'Voir les exemples' : 'See examples'} <ArrowRight className="h-4 w-4" aria-hidden />
          </a>
        </div>
        <p className="mt-4 text-xs text-zinc-500 sm:text-sm">{fr ? '3 jours gratuits · puis dès 9 $/mois · sans engagement' : '3 free days · then from $9/mo · cancel anytime'}</p>
        <a href="#results" className="mx-auto mt-5 inline-flex flex-wrap items-center justify-center gap-x-4 gap-y-1 rounded-full border border-line/10 bg-ink-900/80 px-4 py-2 text-xs text-zinc-400 backdrop-blur transition hover:border-line/25 sm:text-sm">
          {RESULT_HIGHLIGHTS.slice(0, 2).map((h) => (
            <span key={h.label}><strong className="font-display text-base tabular-nums text-zinc-50 sm:text-lg">{fr ? h.valueFr : h.value}</strong> {fr ? h.labelFr : h.label}</span>
          ))}
          <span className="font-semibold text-violet-400">{fr ? 'sur nos comptes TikTok →' : 'on our TikTok accounts →'}</span>
        </a>
      </div>
      <div className="relative mx-auto mt-12 flex max-w-5xl items-end justify-center gap-3 px-4 pb-10 sm:mt-16 sm:gap-5 md:px-6">
        {ROW.map((v, i) => (
          <div key={v.slug} className={`${SIZE[i]} ${i === 0 || i === 4 ? 'hidden sm:block' : 'min-w-[28%] sm:min-w-0'} max-w-[230px] shrink-0`}>
            <VideoCard video={v} compact onOpen={() => setOpen(v)} />
          </div>
        ))}
      </div>
      <VideoLightbox video={open} onClose={() => setOpen(null)} />
    </section>
  );
}
