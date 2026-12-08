/**
 * Creative Studio → finished video: quality tiers, prices and the frozen generation plan. Pure: used by the
 * `prompt-videos` Edge Function and the tests (the browser mirrors the prices in src/services/credits.ts).
 */
import { castOf, coverPrompt, grokPrompt, imagePrompt, sheetPrompt, type VideoLength } from './promptStudio.ts';
export { CLIP_SECONDS, isValidScenes, MAX_SCENES, MIN_SCENES, SCENE_PRESETS, type ClipSeconds } from './promptStudio.ts';
export { DEFAULT_VIDEO_LENGTH, isVideoLength, LENGTH_RANGE, lengthLabel, VIDEO_LENGTHS, type VideoLength } from './promptStudio.ts';

export type VideoQuality = 'eco' | 'standard' | 'premium';
/** generation settings of each quality (the price comes from VIDEO_PRICES) */
export const VIDEO_TIERS: Record<VideoQuality, { image_model: string; image_quality: 'low' | 'medium' | 'high'; video_model: string; resolution: '480p' | '720p' }> = {
  eco: { image_model: 'gpt-image-2', image_quality: 'medium', video_model: 'grok-imagine-video-1.5-lite', resolution: '480p' },
  standard: { image_model: 'gpt-image-2', image_quality: 'medium', video_model: 'grok-imagine-video', resolution: '720p' },
  premium: { image_model: 'gpt-image-2', image_quality: 'high', video_model: 'grok-imagine-video-1.5', resolution: '720p' },
};
export const isQuality = (q: unknown): q is VideoQuality => typeof q === 'string' && q in VIDEO_TIERS;
/** qualities customers can order right now (Standard and Premium are paused: too costly for the price people pay) */
export const AVAILABLE_QUALITIES: VideoQuality[] = ['eco'];
/** fixed price per length and quality: 45 s costs what a minute used to, a minute a bit more */
export const VIDEO_PRICES: Record<VideoQuality, Record<VideoLength, number>> = {
  // Nov 22 2026: the story is free, the video price includes it (was 1,000 for the story + 2,500 / 3,800 / 5,000);
  // set so every plan keeps ≥ 50 % margin when all its credits go to videos
  eco: { 30: 3400, 45: 4600, 60: 5900 },
  standard: { 30: 10000, 45: 15000, 60: 19500 },
  premium: { 30: 20000, 45: 30000, 60: 39000 },
};
/** "Fait avec Storyit.fun" on the video: 10 % off the wizard's total (story + video), taken off the video part, rounded to 100 */
export const WATERMARK_DISCOUNT = 0.1;
export const watermarkSaving = (total: number) => Math.round((total * WATERMARK_DISCOUNT) / 100) * 100;
/** which length a script of `seconds` belongs to (older 66-75 s scripts count as a minute) */
export const lengthOf = (seconds: number): VideoLength => (seconds <= 38 ? 30 : seconds <= 53 ? 45 : 60);
export const videoCost = (q: VideoQuality, seconds: number) => VIDEO_PRICES[q][lengthOf(seconds)];

/** total length of the project's clips, or 0 */
export const projectSeconds = (d: any): number => (d?.script?.clips ?? []).reduce((s: number, c: any) => s + (Number(c?.seconds) || 0), 0);

/** how many clips from the start fit in `max` seconds (at least one) */
export function firstClips(clips: { seconds: number }[], max: number): number {
  let total = 0, n = 0;
  for (const c of clips) { if (n > 0 && total + Number(c.seconds) > max) break; total += Number(c.seconds); n++; }
  return Math.max(1, n);
}

/** why the project cannot be turned into a video yet (French, for the customer), or null when it can */
export function videoBlocker(d: any): string | null {
  if (!d?.v4) return 'Ce projet a été créé avec l’ancienne version du studio.';
  const n = d?.script?.clips?.length ?? 0;
  if (!n) return 'Générez d’abord le découpage (étape 2).';
  if ((d?.images?.clips?.length ?? 0) < n || !(d?.images?.sheet?.length)) return 'Générez d’abord les prompts image (étape 3).';
  if ((d?.videos?.clips?.length ?? 0) < n) return 'Générez d’abord les prompts Grok (étape 4).';
  return null;
}

/** Subtitles of the wizard (free options): a ready-made style (preset) the customer can then fine-tune (font, colours,
 *  size, position, words at a time, capitals, animation, outline). The worker burns them in (render-engine/promptvideo/run.py). */
export type SubFont = 'inter' | 'anton' | 'bangers' | 'bebas' | 'luckiest' | 'marker';
export type SubAnim = 'none' | 'karaoke' | 'pop' | 'bounce' | 'fade' | 'highlight' | 'box';
export type SubOutline = 'thin' | 'thick' | 'box' | 'glow' | 'shadow';
export type SubSize = 's' | 'm' | 'l' | 'xl';
export type SubPosition = 'top' | 'middle' | 'bottom';
export interface SubtitleOptions {
  font: SubFont; color: string; active: string | null; size: SubSize; position: SubPosition; words: 1 | 2 | 3 | 4; upper: boolean; anim: SubAnim; outline: SubOutline;
}
/** fonts burned in by the worker (render-engine/public/fonts) and shown in the browser (public/fonts/sub): free licences (OFL / Apache) */
export const SUB_FONTS: { id: SubFont; label: string; family: string }[] = [
  { id: 'inter', label: 'Moderne', family: 'Inter Display' }, { id: 'anton', label: 'Impact', family: 'Anton' },
  { id: 'bebas', label: 'Affiche', family: 'Bebas Neue' }, { id: 'luckiest', label: 'Cartoon', family: 'Luckiest Guy' },
  { id: 'bangers', label: 'BD', family: 'Bangers' }, { id: 'marker', label: 'Marqueur', family: 'Permanent Marker' },
];
export const SUB_COLORS: { id: string; label: string; hex: string }[] = [
  { id: 'white', label: 'Blanc', hex: '#FFFFFF' }, { id: 'yellow', label: 'Jaune', hex: '#FFE500' }, { id: 'lime', label: 'Citron vert', hex: '#C6FF00' },
  { id: 'green', label: 'Vert', hex: '#2BEA5E' }, { id: 'cyan', label: 'Cyan', hex: '#22D3EE' }, { id: 'blue', label: 'Bleu', hex: '#3B82F6' },
  { id: 'violet', label: 'Violet', hex: '#A78BFA' }, { id: 'pink', label: 'Rose', hex: '#FF4FD8' }, { id: 'red', label: 'Rouge', hex: '#FF3B3B' },
  { id: 'orange', label: 'Orange', hex: '#FF9500' }, { id: 'black', label: 'Noir', hex: '#111111' },
];
export const SUB_SIZES: { id: SubSize; label: string; px: number }[] = [
  { id: 's', label: 'Petite', px: 70 }, { id: 'm', label: 'Moyenne', px: 92 }, { id: 'l', label: 'Grande', px: 116 }, { id: 'xl', label: 'Géante', px: 140 },
];
export const SUB_POSITIONS: { id: SubPosition; label: string }[] = [{ id: 'top', label: 'En haut' }, { id: 'middle', label: 'Au milieu' }, { id: 'bottom', label: 'En bas' }];
export const SUB_ANIMS: { id: SubAnim; label: string; hint: string }[] = [
  { id: 'none', label: 'Aucune', hint: 'Le texte s’affiche, simplement' },
  { id: 'karaoke', label: 'Karaoké', hint: 'Les mots se colorent au fil de la voix' },
  { id: 'highlight', label: 'Mot actif', hint: 'Le mot prononcé change de couleur et grossit' },
  { id: 'box', label: 'Mot encadré', hint: 'Le mot prononcé passe dans un bloc de couleur' },
  { id: 'pop', label: 'Pop', hint: 'Chaque bloc apparaît en grossissant' },
  { id: 'bounce', label: 'Rebond', hint: 'Chaque bloc arrive en rebondissant' },
  { id: 'fade', label: 'Fondu', hint: 'Apparition douce' },
];
export const SUB_OUTLINES: { id: SubOutline; label: string }[] = [
  { id: 'thin', label: 'Contour fin' }, { id: 'thick', label: 'Contour épais' }, { id: 'shadow', label: 'Ombre' }, { id: 'glow', label: 'Néon' }, { id: 'box', label: 'Fond noir' },
];
const O = (o: Partial<SubtitleOptions>): SubtitleOptions => ({ font: 'inter', color: 'white', active: null, size: 'm', position: 'bottom', words: 3, upper: true, anim: 'none', outline: 'thick', ...o });
export type SubtitleStyle = 'karaoke' | 'simple' | 'italique' | 'pop' | 'mot-actif' | 'encadre' | 'bd' | 'neon' | 'un-mot' | 'affiche' | 'marqueur' | 'jaune' | 'minimal' | 'boite' | 'none';
/** the ready-made styles (the first tiles of the wizard); "italique" is kept for the videos ordered before */
export const SUBTITLE_PRESETS: { id: SubtitleStyle; label: string; opts: SubtitleOptions }[] = [
  { id: 'karaoke', label: 'Karaoké', opts: O({ active: 'yellow', anim: 'karaoke' }) },
  { id: 'mot-actif', label: 'Mot actif', opts: O({ font: 'anton', active: 'green', anim: 'highlight', size: 'l' }) },
  { id: 'pop', label: 'Pop', opts: O({ font: 'luckiest', active: 'yellow', anim: 'pop', words: 2, size: 'l' }) },
  { id: 'encadre', label: 'Encadré', opts: O({ font: 'inter', active: 'violet', anim: 'box' }) },
  { id: 'un-mot', label: 'Un mot', opts: O({ font: 'anton', words: 1, size: 'xl', anim: 'pop', position: 'middle' }) },
  { id: 'bd', label: 'BD', opts: O({ font: 'bangers', color: 'yellow', anim: 'bounce', size: 'l', words: 2 }) },
  { id: 'neon', label: 'Néon', opts: O({ font: 'bebas', color: 'cyan', outline: 'glow', anim: 'fade', size: 'l' }) },
  { id: 'affiche', label: 'Affiche', opts: O({ font: 'bebas', active: 'red', anim: 'highlight', size: 'xl', words: 2 }) },
  { id: 'jaune', label: 'Jaune gras', opts: O({ color: 'yellow', anim: 'pop' }) },
  { id: 'boite', label: 'Boîte', opts: O({ outline: 'box', anim: 'fade', size: 's', words: 4 }) },
  { id: 'marqueur', label: 'Marqueur', opts: O({ font: 'marker', upper: false, anim: 'fade', outline: 'shadow' }) },
  { id: 'minimal', label: 'Minimal', opts: O({ upper: false, size: 's', outline: 'shadow', words: 4 }) },
  { id: 'simple', label: 'Simple', opts: O({}) },
  { id: 'italique', label: 'Italique', opts: O({ upper: false, outline: 'shadow' }) },
  { id: 'none', label: 'Aucun', opts: O({}) },
];
/** the tiles of the wizard (the old "italique" style is not offered any more, but still burned in for older orders) */
export const SUBTITLE_STYLES = SUBTITLE_PRESETS.filter((p) => p.id !== 'italique').map(({ id, label }) => ({ id, label }));
export const isSubtitleStyle = (s: unknown): s is SubtitleStyle => SUBTITLE_PRESETS.some((x) => x.id === s);
export const presetOptions = (id: SubtitleStyle): SubtitleOptions => ({ ...(SUBTITLE_PRESETS.find((p) => p.id === id)?.opts ?? O({})) });
export const subColor = (id: string | null | undefined) => SUB_COLORS.find((c) => c.id === id)?.hex ?? null;
/** a customer's options, every field checked against the lists (unknown values fall back on the preset's) */
export function normalizeSubtitleOptions(raw: unknown, preset: SubtitleStyle): SubtitleOptions {
  const base = presetOptions(preset); const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const pick = <T extends string>(v: unknown, list: { id: T }[], d: T): T => (list.some((x) => x.id === v) ? (v as T) : d);
  const words = [1, 2, 3, 4].includes(Number(r.words)) ? (Number(r.words) as 1 | 2 | 3 | 4) : base.words;
  return {
    font: pick(r.font, SUB_FONTS, base.font), color: pick(r.color, SUB_COLORS, base.color),
    active: r.active === null ? null : SUB_COLORS.some((c) => c.id === r.active) ? (r.active as string) : base.active,
    size: pick(r.size, SUB_SIZES, base.size), position: pick(r.position, SUB_POSITIONS, base.position), words,
    upper: typeof r.upper === 'boolean' ? r.upper : base.upper, anim: pick(r.anim, SUB_ANIMS, base.anim), outline: pick(r.outline, SUB_OUTLINES, base.outline),
  };
}
/** library tracks (public/music/{id}.mp3): the owner's licensed tracks, then Storyit's own royalty-free tracks */
export const MUSIC_TRACKS: { id: string; title: string; mood: string }[] = [
  // tracks supplied by the owner, who declared holding the rights to use them in customers' videos (Nov 2026)
  { id: 'yara-yara', title: 'Yara Yara Phonk (slowed)', mood: 'Phonk' },
  { id: 'batida-funk', title: 'Batida Funk Medley', mood: 'Funk' },
  { id: 'meow-meow', title: 'Meow Meow (triste)', mood: 'Mème triste' },
  { id: 'deep-slowed', title: 'Deep Slowed (Emin & Jony)', mood: 'Slowed + reverb' },
  { id: 'la-polizia', title: 'Nooo La Polizia', mood: 'Effet comique' },
  { id: 'phonk-nuit', title: 'Phonk de nuit', mood: 'Énergique' },
  { id: 'suspense', title: 'Suspense', mood: 'Tendu' },
  { id: 'drame', title: 'Drame', mood: 'Émouvant' },
  { id: 'comique', title: 'Comique', mood: 'Léger' },
  { id: 'epique', title: 'Épique', mood: 'Puissant' },
  { id: 'lofi', title: 'Lo-fi', mood: 'Calme' },
];
export const musicById = (id: unknown) => MUSIC_TRACKS.find((m) => m.id === id);

export type VideoPlan = {
  quality: VideoQuality; image_model: string; image_quality: string; frame_quality?: string; video_model: string; resolution: string;
  title: string; sheet_prompt: string; cover_prompt: string;
  /** reference sheets of the picked characters ('storage:<path>' or '/characters/<slug>.webp'), turned into links at order time */
  sheet_refs?: string[];
  clips: { seconds: number; image_prompt: string; grok_prompt: string; lines?: { start: number; end: number; text: string }[] }[];
  /** wizard options, burned in by the worker: subtitle style and a music track of the library */
  subtitles?: SubtitleStyle; music?: string | null;
  /** the fine-tuned look of the subtitles (fonts, colours as hex, size in px…), resolved at order time */
  subtitle_look?: { font: string; color: string; active: string | null; size: number; position: SubPosition; words: number; upper: boolean; anim: SubAnim; outline: SubOutline; italic: boolean };
  /** "Fait avec Storyit.fun" burned in at the top left (the customer took the 10 % discount) */
  watermark?: boolean;
};

/** every prompt the worker needs, frozen at order time (later edits of the project do not change a running video) */
/** plans whose Éco videos are made in 720p (Grok Lite: +$0.01/s). Empty since Nov 22 2026: 480p for everyone keeps every
 *  plan above 50 % margin even when all its credits are used (an HD option may come back as a paid extra) */
export const HD_PLANS: string[] = [];
/** what the worker needs to burn the subtitles: font family, colours as hex, size in px */
export function subtitleLook(preset: SubtitleStyle, raw?: unknown): VideoPlan['subtitle_look'] {
  const o = normalizeSubtitleOptions(raw, preset);
  return { font: SUB_FONTS.find((f) => f.id === o.font)!.family, color: subColor(o.color) ?? '#FFFFFF', active: subColor(o.active), size: SUB_SIZES.find((x) => x.id === o.size)!.px,
    position: o.position, words: o.words, upper: o.upper, anim: o.anim, outline: o.outline, italic: preset === 'italique' };
}
export function buildVideoPlan(d: any, quality: VideoQuality, accountPlan = 'free'): VideoPlan {
  const t = { ...VIDEO_TIERS[quality], ...(quality === 'eco' && HD_PLANS.includes(accountPlan) ? { resolution: '720p' as const } : {}) };
  return {
    // the clip start frames only feed the animation: low quality is enough (4x cheaper); the character sheet and the cover stay sharp
    quality, image_model: t.image_model, image_quality: t.image_quality, frame_quality: quality === 'eco' ? 'low' : t.image_quality, video_model: t.video_model, resolution: t.resolution,
    title: String(d?.script?.title ?? 'Vidéo Creative Studio').slice(0, 160),
    sheet_prompt: sheetPrompt(d),
    sheet_refs: castOf(d).map((c) => c.sheet).filter((x): x is string => !!x),
    cover_prompt: d?.pack?.cover ? coverPrompt(d) : '',
    clips: (d.script.clips as any[]).map((c, i) => ({ seconds: Math.min(15, Math.max(1, Number(c.seconds) || 6)), image_prompt: imagePrompt(d, i), grok_prompt: grokPrompt(d, i),
      lines: (c.lines ?? []).map((l: any) => ({ start: Number(l.start) || 0, end: Number(l.end) || 0, text: String(l.text ?? '').replace(/^[«"\s]+|[»"\s]+$/g, '') })) })),
    subtitles: isSubtitleStyle(d?.options?.subtitles) ? d.options.subtitles : 'none',
    subtitle_look: subtitleLook(isSubtitleStyle(d?.options?.subtitles) ? d.options.subtitles : 'none', d?.options?.subtitle_opts),
    music: typeof d?.options?.music === 'string' && d.options.music.startsWith('upload:') ? d.options.music : musicById(d?.options?.music)?.id ?? null,
    watermark: d?.options?.watermark === true,
  };
}
