import { posterSrc, SHOWCASE, SHOWCASE_FRUIT } from '@/data/showcase';
import { cn } from '@/lib/cn';

// every example video, fruit dramas first; each column shows a different slice and holds its list twice (endless loop)
const ALL = [...SHOWCASE_FRUIT, ...SHOWCASE].map((v) => v.slug).filter((s, i, a) => a.indexOf(s) === i && !s.endsWith('-en'));
const column = (k: number, n = 5) => Array.from({ length: n }, (_, i) => ALL[(k * 3 + i * 2) % ALL.length]!);

/** Decorative backdrop of the public pages (style C): columns of real Storyit videos drifting slowly up and down,
 *  very transparent, faded out behind the content. Static when the visitor asks for reduced motion. */
export function VideoWall({ className, columns = 7, opacity = 0.14, fade = 'center' }: {
  className?: string; columns?: number; opacity?: number; fade?: 'center' | 'left' | 'none';
}) {
  return (
    <div aria-hidden className={cn('pointer-events-none absolute inset-0 overflow-hidden', className)}>
      <div className="absolute -inset-x-[8%] -inset-y-[20%] grid gap-3 [transform:rotate(-8deg)] sm:gap-4" style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`, opacity }}>
        {Array.from({ length: columns }, (_, k) => {
          const list = column(k);
          return (
            <div key={k} className="flex flex-col gap-3 motion-safe:animate-[marquee-up_linear_infinite] sm:gap-4"
              style={{ animationDuration: `${46 + (k % 3) * 9}s`, animationDirection: k % 2 ? 'reverse' : 'normal' }}>
              {[...list, ...list].map((slug, i) => (
                <img key={i} src={posterSrc(slug)} alt="" loading="lazy" decoding="async" width={180} height={320}
                  className="aspect-[9/16] w-full rounded-2xl object-cover grayscale-[30%]" />
              ))}
            </div>
          );
        })}
      </div>
      {fade !== 'none' && (
        <div className="absolute inset-0" style={{ background: fade === 'center'
          ? 'radial-gradient(ellipse 62% 55% at 50% 38%, rgb(var(--ink-950)) 35%, rgb(var(--ink-950) / 0.6) 62%, rgb(var(--ink-950) / 0) 100%)'
          : 'linear-gradient(90deg, rgb(var(--ink-950)) 30%, rgb(var(--ink-950) / 0.55) 60%, rgb(var(--ink-950) / 0) 100%)' }} />
      )}
      <div className="absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-ink-950" />
    </div>
  );
}
