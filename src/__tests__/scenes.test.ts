import { describe, expect, it } from 'vitest';
import { applyScenes, buildPhasePrompt, isValidScenes, LENGTH_RANGE, MAX_SCENES, SCENE_PRESETS, VIDEO_LENGTHS } from '../../supabase/functions/_shared/promptStudio.ts';

describe('scenes picked by the customer', () => {
  it('every ready-made cut fits its length', () => {
    for (const l of VIDEO_LENGTHS) for (const p of SCENE_PRESETS[l]) {
      expect(isValidScenes(p.scenes, l)).toBe(true);
      expect(p.scenes.length).toBeLessThanOrEqual(MAX_SCENES);
    }
  });
  it('refuses odd lengths, too few / many scenes and wrong totals', () => {
    expect(isValidScenes([10, 10, 8], 30)).toBe(false);
    expect(isValidScenes([15, 15, 15], 30)).toBe(false); // 45 s for a 30 s video
    expect(isValidScenes([15, 15], 60)).toBe(false);
    expect(isValidScenes([6, 6, 6, 6, 6, 6, 6, 6, 6, 6], 60)).toBe(false); // 10 scenes
    expect(isValidScenes('nope', 30)).toBe(false);
    expect(isValidScenes([6, 6, 6, 10], 30)).toBe(true); // 28 s, lowest allowed
    expect(LENGTH_RANGE[30][0]).toBe(28);
  });
  it('the script prompt imposes the cut', () => {
    const p = buildPhasePrompt('script', { v4: true, length: 30, scenes: [10, 10, 10], story: 'x', universe: 'fruits' });
    expect(p).toContain('exactement 3 clips');
    expect(p).toContain('clip 3 = 10 s');
  });
  it('the code gives each clip its exact length and times the lines again', () => {
    const line = (t: string) => ({ character: 'A', start: 0, end: 0, text: t });
    const s = { clips: [{ seconds: 6, lines: [line('un deux trois quatre cinq six')] }, { seconds: 15, lines: [line('un deux trois quatre cinq six'), line('sept huit neuf dix onze douze')] }] };
    const out = applyScenes(s, [15, 15], 30);
    expect(out.clips.map((c) => c.seconds)).toEqual([15, 15]);
    expect(out.clips[0]!.lines[0]!.end).toBeCloseTo(14.9, 1);
    expect(applyScenes(s, [10, 10, 10], 30)).toBe(s); // another count: kept as written
  });
});
