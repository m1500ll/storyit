import { ChevronDown, SlidersHorizontal } from 'lucide-react';
import { useEffect, useState, type CSSProperties } from 'react';
import { cn } from '@/lib/cn';
import {
  SUB_ANIMS, SUB_COLORS, SUB_FONTS, SUB_OUTLINES, SUB_POSITIONS, SUB_SIZES, SUBTITLE_STYLES, presetOptions, subColor,
  type SubtitleOptions, type SubtitleStyle,
} from '@shared/promptVideo.ts';

const SAMPLE = ['Tu', 'm’as', 'menti', 'depuis', 'le', 'début'];
/** browser families of the subtitle fonts (Inter Display is the clipping caption face) */
const FAMILY: Record<string, string> = { inter: "'Clip Caption'", anton: "'Anton'", bebas: "'Bebas Neue'", luckiest: "'Luckiest Guy'", bangers: "'Bangers'", marker: "'Permanent Marker'" };
const STROKE = (c: string, w: number) => `0 ${w}px 0 ${c},0 -${w}px 0 ${c},${w}px 0 0 ${c},-${w}px 0 0 ${c},${w}px ${w}px 0 ${c},-${w}px -${w}px 0 ${c},${w}px -${w}px 0 ${c},-${w}px ${w}px 0 ${c}`;

/** the subtitle as it will be burned in, animated: the words cycle like in the video (karaoke, active word, pop…) */
export function SubtitleText({ opts, scale = 1, words = SAMPLE }: { opts: SubtitleOptions; scale?: number; words?: string[] }) {
  const [tick, setTick] = useState(0);
  const per = opts.words;
  const blocks: string[][] = [];
  for (let i = 0; i < words.length; i += per) blocks.push(words.slice(i, i + per));
  const reduced = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  useEffect(() => {
    if (reduced) return;
    const t = setInterval(() => setTick((n) => n + 1), 420);
    return () => clearInterval(t);
  }, [reduced]);
  const total = words.length;
  const at = reduced ? 1 : tick % (total + 2);            // index of the word being said
  const bi = Math.min(blocks.length - 1, Math.floor(Math.min(at, total - 1) / per));
  const block = blocks[bi] ?? [];
  const first = bi * per;
  const color = subColor(opts.color) ?? '#fff';
  const active = subColor(opts.active) ?? '#FFE500';
  const px = (SUB_SIZES.find((s) => s.id === opts.size)?.px ?? 92) / 92 * 16 * scale;
  const outline = opts.outline === 'thin' ? STROKE('#000', 1) : opts.outline === 'thick' ? STROKE('#000', 2)
    : opts.outline === 'shadow' ? '0 3px 8px rgba(0,0,0,.85)' : opts.outline === 'glow' ? `0 0 6px ${color},0 0 14px ${color}` : 'none';
  const style: CSSProperties = { fontFamily: FAMILY[opts.font], fontSize: px, color, textShadow: outline, lineHeight: 1.1, fontWeight: opts.font === 'inter' ? 800 : 400 };
  const anim = opts.anim === 'pop' ? 'subpop .42s both' : opts.anim === 'bounce' ? 'subbounce .5s both' : opts.anim === 'fade' ? 'subfade .5s both' : undefined;
  return (
    <span key={bi} className={cn('inline-block max-w-full text-center', opts.outline === 'box' && 'rounded-md bg-black/60 px-2 py-0.5')} style={{ ...style, animation: anim }}>
      {block.map((w, i) => {
        const said = first + i <= at;
        const now = first + i === Math.min(at, total - 1);
        const s: CSSProperties = {};
        if (opts.anim === 'karaoke' && said) s.color = active;
        if (opts.anim === 'highlight' && now) { s.color = active; s.display = 'inline-block'; s.transform = 'scale(1.12)'; }
        if (opts.anim === 'box' && now) { s.background = active; s.color = '#fff'; s.borderRadius = 6; s.padding = '0 .18em'; s.textShadow = 'none'; }
        return <span key={i} style={s} className="mx-[0.12em]">{opts.upper ? w.toUpperCase() : w}</span>;
      })}
    </span>
  );
}

function Chips<T extends string | number | boolean>({ label, value, items, onPick }: { label: string; value: T; items: { id: T; label: string }[]; onPick: (v: T) => void }) {
  return (
    <div>
      <p className="text-xs font-semibold text-zinc-300">{label}</p>
      <div role="radiogroup" aria-label={label} className="mt-1.5 flex flex-wrap gap-1.5">
        {items.map((it) => (
          <button key={String(it.id)} type="button" role="radio" aria-checked={value === it.id} onClick={() => onPick(it.id)}
            className={cn('touch-hit h-9 rounded-lg border px-3 text-xs font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60',
              value === it.id ? 'border-violet-500 bg-violet-600/20 text-violet-100' : 'border-line/10 text-zinc-300 hover:border-violet-400/40')}>
            {it.label}
          </button>
        ))}
      </div>
    </div>
  );
}

function Swatches({ label, value, onPick, allowNone }: { label: string; value: string | null; onPick: (v: string | null) => void; allowNone?: boolean }) {
  return (
    <div>
      <p className="text-xs font-semibold text-zinc-300">{label}</p>
      <div role="radiogroup" aria-label={label} className="mt-1.5 flex flex-wrap gap-1.5">
        {allowNone && (
          <button type="button" role="radio" aria-checked={value === null} aria-label="Aucune" onClick={() => onPick(null)}
            className={cn('touch-hit grid h-9 w-9 place-items-center rounded-full border text-[10px] text-zinc-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60', value === null ? 'border-violet-500 ring-2 ring-violet-500/50' : 'border-line/20')}>
            —
          </button>
        )}
        {SUB_COLORS.map((c) => (
          <button key={c.id} type="button" role="radio" aria-checked={value === c.id} aria-label={c.label} title={c.label} onClick={() => onPick(c.id)}
            className={cn('touch-hit h-9 w-9 rounded-full border-2 transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60', value === c.id ? 'border-white ring-2 ring-violet-500' : 'border-white/15')}
            style={{ background: c.hex }} />
        ))}
      </div>
    </div>
  );
}

/** The subtitle step of the video wizard: ready-made styles, then every setting to make them one's own. */
export function SubtitlePicker({ preset, opts, onPreset, onOpts }: {
  preset: SubtitleStyle; opts: SubtitleOptions; onPreset: (p: SubtitleStyle) => void; onOpts: (o: SubtitleOptions) => void;
}) {
  const [open, setOpen] = useState(false);
  const set = (patch: Partial<SubtitleOptions>) => onOpts({ ...opts, ...patch });
  return (
    <div>
      <div role="radiogroup" aria-label="Style des sous-titres" className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-4">
        {SUBTITLE_STYLES.map((st) => (
          <button key={st.id} type="button" role="radio" aria-checked={preset === st.id} onClick={() => onPreset(st.id)}
            className={cn('surface overflow-hidden text-center transition [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60',
              preset === st.id ? 'border-violet-500 ring-2 ring-violet-500/40' : 'hover:border-violet-400/40')}>
            <span className="grid h-20 place-items-center overflow-hidden bg-gradient-to-b from-zinc-700 to-zinc-900 px-2">
              {st.id === 'none' ? <span className="text-xs text-zinc-400">Sans sous-titres</span>
                : <SubtitleText opts={preset === st.id ? opts : presetOptions(st.id)} scale={1.05} words={['Tu', 'm’as', 'menti', 'hier']} />}
            </span>
            <span className={cn('block py-2 text-xs font-medium', preset === st.id ? 'text-violet-200' : 'text-zinc-300')}>{st.label}</span>
          </button>
        ))}
      </div>
      {preset !== 'none' && (
        <div className="mt-3 rounded-2xl border border-line/10">
          <button type="button" onClick={() => setOpen(!open)} aria-expanded={open}
            className="touch-hit flex w-full items-center justify-between gap-2 rounded-2xl px-4 py-3 text-left text-sm font-semibold text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60">
            <span className="flex items-center gap-2"><SlidersHorizontal className="h-4 w-4 text-violet-300" aria-hidden /> Personnaliser : police, couleurs, taille, animation…</span>
            <ChevronDown className={cn('h-4 w-4 text-zinc-400 transition', open && 'rotate-180')} aria-hidden />
          </button>
          {open && (
            <div className="space-y-4 border-t border-line/10 p-4">
              <div className="grid h-24 place-items-center overflow-hidden rounded-xl bg-gradient-to-b from-zinc-600 via-zinc-800 to-zinc-900 px-3"><SubtitleText opts={opts} scale={1.3} /></div>
              <Chips label="Police" value={opts.font} items={SUB_FONTS.map((f) => ({ id: f.id, label: f.label }))} onPick={(v) => set({ font: v })} />
              <Swatches label="Couleur du texte" value={opts.color} onPick={(v) => v && set({ color: v })} />
              <Swatches label="Couleur du mot prononcé" value={opts.active} allowNone onPick={(v) => set({ active: v })} />
              <Chips label="Animation" value={opts.anim} items={SUB_ANIMS.map((a) => ({ id: a.id, label: a.label }))} onPick={(v) => set({ anim: v })} />
              <p className="-mt-2 text-[11px] text-zinc-500">{SUB_ANIMS.find((a) => a.id === opts.anim)?.hint}</p>
              <Chips label="Taille" value={opts.size} items={SUB_SIZES.map((s) => ({ id: s.id, label: s.label }))} onPick={(v) => set({ size: v })} />
              <Chips label="Position" value={opts.position} items={SUB_POSITIONS} onPick={(v) => set({ position: v })} />
              <Chips label="Mots à la fois" value={opts.words} items={[1, 2, 3, 4].map((n) => ({ id: n as 1 | 2 | 3 | 4, label: String(n) }))} onPick={(v) => set({ words: v })} />
              <Chips label="Contour" value={opts.outline} items={SUB_OUTLINES} onPick={(v) => set({ outline: v })} />
              <Chips label="Lettres" value={opts.upper} items={[{ id: true, label: 'MAJUSCULES' }, { id: false, label: 'Normales' }]} onPick={(v) => set({ upper: v })} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
