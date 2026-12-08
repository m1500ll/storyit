import { Download, Film } from 'lucide-react';
import { useEffect, useState } from 'react';
import { promptVideos, type PromptVideoClip } from '@/services/promptVideos';

/** Each animated scene of a finished video, on its own: watch it and download it (to re-edit it in CapCut, etc.). */
export function SceneClips({ videoId }: { videoId: string }) {
  const [clips, setClips] = useState<PromptVideoClip[] | null>(null);
  useEffect(() => {
    setClips(null);
    promptVideos.clips(videoId).then(setClips).catch(() => setClips([]));
  }, [videoId]);

  if (clips === null) return (
    <div className="mt-5 grid grid-cols-3 gap-2 sm:grid-cols-4" aria-hidden>
      {[0, 1, 2].map((i) => <div key={i} className="aspect-[9/16] animate-pulse rounded-xl bg-line/10 motion-reduce:animate-none" />)}
    </div>
  );
  if (!clips.length) return null; // videos made before the scenes were kept
  return (
    <section aria-labelledby={`scenes-${videoId}`} className="mt-5">
      <h3 id={`scenes-${videoId}`} className="flex items-center gap-1.5 text-sm font-semibold text-zinc-100"><Film className="h-4 w-4 text-violet-300" aria-hidden /> Les {clips.length} scènes de ta vidéo</h3>
      <p className="mt-0.5 text-xs text-zinc-400">Chaque clip seul, sans sous-titres ni musique : remonte-les comme tu veux (CapCut, TikTok…).</p>
      <ul className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {clips.map((c) => (
          <li key={c.scene} className="min-w-0">
            {c.url
              ? <video src={c.url} controls playsInline preload="metadata" aria-label={`Scène ${c.scene}`} className="aspect-[9/16] w-full rounded-xl bg-black object-cover" />
              : <div className="aspect-[9/16] w-full rounded-xl bg-line/10" />}
            <div className="mt-1 flex items-center justify-between gap-1">
              <span className="truncate text-xs text-zinc-300">Scène {c.scene}{c.seconds ? <span className="text-zinc-500"> · {c.seconds} s</span> : null}</span>
              {c.download && (
                <a href={c.download} aria-label={`Télécharger la scène ${c.scene}`}
                  className="touch-hit grid h-8 w-8 shrink-0 place-items-center rounded-lg text-zinc-400 transition hover:bg-line/[0.06] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">
                  <Download className="h-4 w-4" aria-hidden />
                </a>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
