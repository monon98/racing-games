import { describe, it } from 'vitest';
import { trackLeaderboardKey } from '../src/storage/trackKey';
import { check } from './helpers';

describe('track leaderboard key', () => {
  it('uses preset id for preset tracks, stable across seed/version changes', () => {
    const base = { mode: 'preset' as const, presetId: 'aurora-ring', seed: 1, version: 1 };
    check('built-in preset key', trackLeaderboardKey(base) === 'preset:aurora-ring', trackLeaderboardKey(base));
    check(
      'preset key ignores seed',
      trackLeaderboardKey({ ...base, seed: 12345 }) === 'preset:aurora-ring',
      trackLeaderboardKey({ ...base, seed: 12345 }),
    );
    check(
      'preset key ignores version',
      trackLeaderboardKey({ ...base, version: 9 }) === 'preset:aurora-ring',
      trackLeaderboardKey({ ...base, version: 9 }),
    );
    check(
      'local preset keeps its own id',
      trackLeaderboardKey({ ...base, presetId: 'local-custom-file' }) === 'preset:local-custom-file',
    );
    check(
      'missing preset id falls back to unknown',
      trackLeaderboardKey({ ...base, presetId: null }) === 'preset:unknown',
      trackLeaderboardKey({ ...base, presetId: null }),
    );
  });

  it('uses mode, seed and version for custom tracks', () => {
    const base = { mode: 'simple' as const, presetId: null, seed: 42, version: 1 };
    const key = trackLeaderboardKey(base);
    check('custom simple key format', key === 'custom:simple:42:v1', key);
    check('mode changes identity', trackLeaderboardKey({ ...base, mode: 'complex' }) !== key);
    check('seed changes identity', trackLeaderboardKey({ ...base, seed: 43 }) !== key);
    check('version changes identity', trackLeaderboardKey({ ...base, version: 2 }) !== key);
    check(
      'presetId is ignored for custom tracks',
      trackLeaderboardKey({ ...base, presetId: 'aurora-ring' }) === key,
    );
  });

  it('never derives identity from the random meta id', () => {
    // 同一预设/同一种子在多次生成（不同随机 id）下得到同一键
    const a = trackLeaderboardKey({ mode: 'preset', presetId: 'sunfall-sweep', seed: 7, version: 1 });
    const b = trackLeaderboardKey({ mode: 'preset', presetId: 'sunfall-sweep', seed: 7, version: 1 });
    check('identical descriptors yield identical keys', a === b);
    const c = trackLeaderboardKey({ mode: 'complex', presetId: null, seed: 7, version: 1 });
    const d = trackLeaderboardKey({ mode: 'complex', presetId: null, seed: 7, version: 1 });
    check('identical custom descriptors yield identical keys', c === d && c !== a);
  });

  it('separates multi-lap leaderboards while keeping single-lap keys stable', () => {
    const meta = { mode: 'preset' as const, presetId: 'aurora-ring', seed: 1, version: 1 };
    const single = trackLeaderboardKey(meta);
    check('default is the single-lap key', single === 'preset:aurora-ring', single);
    check('explicit 1 lap equals default', trackLeaderboardKey(meta, 1) === single);
    check('3 laps appends a suffix', trackLeaderboardKey(meta, 3) === 'preset:aurora-ring:laps3', trackLeaderboardKey(meta, 3));
    check('5 laps differs from 3', trackLeaderboardKey(meta, 5) !== trackLeaderboardKey(meta, 3));
    const custom = { mode: 'complex' as const, presetId: null, seed: 42, version: 1 };
    check(
      'custom multi-lap key',
      trackLeaderboardKey(custom, 3) === 'custom:complex:42:v1:laps3',
      trackLeaderboardKey(custom, 3),
    );
    check(
      'zero and negative laps fall back to single',
      trackLeaderboardKey(meta, 0) === single && trackLeaderboardKey(meta, -2) === single,
    );
    check('fractional laps floor to an integer suffix', trackLeaderboardKey(meta, 3.9) === 'preset:aurora-ring:laps3');
  });
});
