import { Check, Minus, Plus, Wand2 } from 'lucide-react';
import { cn } from '@/lib/cn';
import { CLIP_SECONDS, isValidScenes, LENGTH_RANGE, MAX_SCENES, MIN_SCENES, SCENE_PRESETS, type ClipSeconds, type VideoLength } from '@shared/promptVideo.ts';

const sum = (s: number[]) => s.reduce((a, b) => a + b, 0);
/** "3 × 10 s", "6 × 6 s + 10 s" or "6 s + 10 s + 15 s" */
export function scenesLabel(s: number[]): string {
  const runs: [number, number][] = []; // consecutive equal scenes grouped: 6 × 6 s + 10 s
  for (const x of s) { const r = runs[runs.length - 1]; if (r && r[0] === x) r[1]++; else runs.push([x, 1]); }
  return runs.map(([x, k]) => (k > 1 ? `${k} × ${x} s` : `${x} s`)).join(' + ');
}

/** The wizard's cut: automatic (the studio picks the rhythm) or the customer's own scenes (count and length of each). */
export function ScenePicker({ length, value, onChange }: { length: VideoLength; value: number[] | null; onChange: (v: number[] | null) => void }) {
  const [lo, hi] = LENGTH_RANGE[length];
  const presets = SCENE_PRESETS[length];
  const custom = value !== null;
  const scenes = value ?? [];
  const total = sum(scenes);
  const ok = !custom || isValidScenes(scenes, length);
  const set = (i: number, s: ClipSeconds) => onChange(scenes.map((x, k) => (k === i ? s : x)));
  const remove = (i: number) => onChange(scenes.filter((_, k) => k !== i));
  const add = () => onChange([...scenes, 6]);

  return (
    <section aria-labelledby="w-scenes" className="mt-7">
      <h3 id="w-scenes" className="text-sm font-semibold text-zinc-100">Découpage en scènes</h3>
      <p className="mt-0.5 text-xs text-zinc-400">Chaque scène est un clip animé de 6, 10 ou 15 s. Tu les retrouveras un par un à la fin.</p>
      <div role="radiogroup" aria-label="Découpage en scènes" className="mt-3 grid gap-2 sm:grid-cols-2">
        {[
          { on: !custom, label: 'Automatique', hint: 'Le studio choisit le meilleur rythme', icon: Wand2, pick: () => onChange(null) },
          { on: custom, label: 'Je choisis mes scènes', hint: 'Nombre de scènes et durée de chacune', icon: Check, pick: () => !custom && onChange([...presets[1]!.scenes]) },
        ].map((o) => (
          <button key={o.label} type="button" role="radio" aria-checked={o.on} onClick={o.pick}
            className={cn('surface flex items-start gap-3 px-4 py-3 text-left transition [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60',
              o.on ? 'border-violet-500 ring-2 ring-violet-500/40' : 'hover:border-violet-400/40')}>
            <span className={cn('mt-0.5 grid h-5 w-5 shrink-0 place-items-center rounded-full border', o.on ? 'border-violet-600 bg-violet-600 text-white' : 'border-line/20')}>
              {o.on && <Check className="h-3 w-3" aria-hidden />}
            </span>
            <span className="min-w-0"><span className="block text-sm font-medium text-zinc-100">{o.label}</span><span className="block text-xs text-zinc-400">{o.hint}</span></span>
          </button>
        ))}
      </div>

      {custom && (
        <div className="anim-stepin mt-4 motion-reduce:animate-none">
          <div className="flex flex-wrap gap-2" aria-label="Découpages tout prêts">
            {presets.map((p) => {
              const on = scenes.length === p.scenes.length && scenes.every((x, k) => x === p.scenes[k]);
              return (
                <button key={p.id} type="button" onClick={() => onChange([...p.scenes])} aria-pressed={on}
                  className={cn('touch-hit inline-flex h-9 items-center gap-1.5 rounded-full border px-3 text-xs transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60',
                    on ? 'border-violet-600 bg-violet-600 text-white' : 'border-line/15 text-zinc-300 hover:border-violet-400/50 hover:text-zinc-100')}>
                  <span className="font-medium">{p.label}</span><span className={on ? 'text-white/70' : 'text-zinc-500'}>{scenesLabel(p.scenes)}</span>
                </button>
              );
            })}
          </div>

          {/* timeline: one block per scene, as wide as its length */}
          <div className="mt-4 flex h-9 gap-1" aria-hidden>
            {scenes.map((s, i) => (
              <span key={i} style={{ flexGrow: s }} className={cn('grid min-w-0 basis-0 place-items-center rounded-md text-[11px] font-semibold tabular-nums transition-[flex-grow] duration-300', i % 2 ? 'bg-violet-400/15 text-violet-300' : 'bg-violet-600 text-white')}>
                {s} s
              </span>
            ))}
          </div>

          <ol className="mt-3 space-y-2">
            {scenes.map((s, i) => (
              <li key={i} className="surface flex items-center gap-3 py-2 pl-3 pr-2">
                <span className="w-16 shrink-0 text-sm font-medium text-zinc-100">Scène {i + 1}</span>
                <div role="radiogroup" aria-label={`Durée de la scène ${i + 1}`} className="inline-flex flex-1 rounded-xl border border-line/10 p-0.5 sm:flex-none">
                  {CLIP_SECONDS.map((c) => (
                    <button key={c} type="button" role="radio" aria-checked={s === c} onClick={() => set(i, c)}
                      className={cn('h-9 flex-1 rounded-lg px-3 text-xs font-medium tabular-nums transition [touch-action:manipulation] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60 sm:flex-none',
                        s === c ? 'bg-violet-600 text-white' : 'text-zinc-400 hover:text-zinc-100')}>
                      {c} s
                    </button>
                  ))}
                </div>
                <button type="button" onClick={() => remove(i)} disabled={scenes.length <= MIN_SCENES} aria-label={`Retirer la scène ${i + 1}`}
                  className="touch-hit ml-auto grid h-9 w-9 shrink-0 place-items-center rounded-lg text-zinc-400 transition hover:bg-line/[0.06] hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/60 disabled:opacity-30">
                  <Minus className="h-4 w-4" aria-hidden />
                </button>
              </li>
            ))}
          </ol>
          <button type="button" onClick={add} disabled={scenes.length >= MAX_SCENES}
            className="mt-2 inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-dashed border-line/15 text-sm text-zinc-300 transition hover:border-violet-400/50 hover:text-zinc-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-violet-500/50 disabled:opacity-40">
            <Plus className="h-4 w-4" aria-hidden /> Ajouter une scène {scenes.length >= MAX_SCENES ? `(${MAX_SCENES} max)` : ''}
          </button>

          <p role="status" aria-live="polite" className={cn('mt-3 rounded-xl px-3 py-2 text-xs', ok ? 'bg-emerald-500/10 text-emerald-300' : 'bg-coral-500/10 text-coral-300')}>
            <span className="font-semibold tabular-nums">{scenes.length} scènes · {total} s</span>
            {ok ? ' : parfait pour une vidéo de cette durée.'
              : total < lo ? ` : il manque ${lo - total} s (il faut entre ${lo} et ${hi} s). Allonge une scène ou ajoute-en une.`
              : ` : ${total - hi} s de trop (il faut entre ${lo} et ${hi} s). Raccourcis ou retire une scène.`}
          </p>
        </div>
      )}
    </section>
  );
}
