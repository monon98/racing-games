import { describe, it } from 'vitest';
import { TRACK_VERSION } from '../src/config';
import { disposeObject3D } from '../src/render/dispose';
import { trackLeaderboardKey } from '../src/storage/trackKey';
import {
  defaultEditorControls,
  EDITOR_MIN_LENGTH_M,
  planarLoopLength,
  sampleEditorCenterline,
  validateEditorControls,
  type EditorControl,
} from '../src/track/editorTrack';
import { buildTrack, generateCenterlinePoints } from '../src/track/generator';
import { check } from './helpers';

const EDITOR_META = {
  id: 'editor-test',
  mode: 'editor' as const,
  presetId: null,
  seed: 42,
  version: TRACK_VERSION,
  createdAt: 0,
};

describe('editor track layout', () => {
  it('samples the default layout into a valid closed loop', () => {
    const controls = defaultEditorControls();
    const pts = sampleEditorCenterline(controls);
    check('enough sampled points', pts.length >= 300, String(pts.length));
    const length = planarLoopLength(pts);
    check('length above editor minimum', length >= EDITOR_MIN_LENGTH_M, String(length));
    const v = validateEditorControls(controls);
    check('default layout is valid', v.ok, v.ok ? '' : v.reason);
    if (v.ok) check('validation length matches samples', Math.abs(v.length - length) < 1e-6, `${v.length} vs ${length}`);
    check('sampled points sit on the ground plane', pts.every((p) => p.y === 0));
  });

  it('rejects too few, duplicate, collinear, tiny and self-intersecting layouts', () => {
    const tooFew = validateEditorControls(defaultEditorControls().slice(0, 3));
    check('fewer than 4 points rejected', !tooFew.ok, tooFew.ok ? '' : tooFew.reason);

    const duplicate: EditorControl[] = [
      { x: 0, z: 0 },
      { x: 0, z: 0 },
      { x: 100, z: 0 },
      { x: 100, z: 100 },
      { x: 0, z: 100 },
    ];
    const near = validateEditorControls(duplicate);
    check('duplicate adjacent point rejected', !near.ok, near.ok ? '' : near.reason);

    const collinear: EditorControl[] = [
      { x: 0, z: 0 },
      { x: 100, z: 0 },
      { x: 200, z: 0 },
      { x: 300, z: 0 },
      { x: 400, z: 0 },
    ];
    const line = validateEditorControls(collinear);
    check('collinear layout rejected', !line.ok, line.ok ? '' : line.reason);

    const tiny = defaultEditorControls().map((c) => ({ x: c.x * 0.05, z: c.z * 0.05 }));
    const small = validateEditorControls(tiny);
    check('tiny loop rejected as too short', !small.ok && small.reason.includes('过短'), small.ok ? '' : small.reason);

    const bowtie: EditorControl[] = [
      { x: -150, z: -100 },
      { x: 150, z: 100 },
      { x: 150, z: -100 },
      { x: -150, z: 100 },
      { x: -220, z: 0 },
    ];
    const cross = validateEditorControls(bowtie);
    check('self-intersecting layout rejected', !cross.ok && cross.reason.includes('自交'), cross.ok ? '' : cross.reason);
  });

  it('builds a flat editor track from the saved centerline only', () => {
    const points = sampleEditorCenterline(defaultEditorControls());
    const built = buildTrack(EDITOR_META, points);
    const expectedLength = planarLoopLength(points);
    check(
      'built track length matches samples',
      Math.abs(built.totalLength - expectedLength) < 1e-6,
      `${built.totalLength} vs ${expectedLength}`,
    );
    check('editor tracks are flat', built.terrain === null);
    check(
      'editor tracks get their own leaderboard identity',
      trackLeaderboardKey(EDITOR_META) === 'custom:editor:42:v1',
      trackLeaderboardKey(EDITOR_META),
    );
    let threw = false;
    try {
      generateCenterlinePoints(EDITOR_META);
    } catch {
      threw = true;
    }
    check('editor tracks cannot be regenerated from a seed', threw);
    disposeObject3D(built.group);
  });
});
