import { describe, it } from 'vitest';
import { TRACK_VERSION } from '../src/config';
import { buildShareQuery, buildShareUrl, parseShareQuery } from '../src/track/share';
import { check } from './helpers';

describe('share query', () => {
  it('round-trips preset and custom track identities', () => {
    const presetMeta = { mode: 'preset' as const, presetId: 'sunfall-sweep', seed: 1, version: TRACK_VERSION };
    const presetQuery = buildShareQuery(presetMeta);
    check('preset query contains preset id', presetQuery === 'preset=sunfall-sweep', String(presetQuery));
    const parsedPreset = parseShareQuery(`#/start?${presetQuery}`);
    check(
      'preset query parses',
      parsedPreset !== null && parsedPreset.mode === 'preset' && parsedPreset.presetId === 'sunfall-sweep',
      JSON.stringify(parsedPreset),
    );

    const customMeta = { mode: 'simple' as const, presetId: null, seed: 123456, version: TRACK_VERSION };
    const customQuery = buildShareQuery(customMeta);
    check(
      'custom query carries mode, seed and version',
      customQuery === `mode=simple&seed=123456&v=${TRACK_VERSION}`,
      String(customQuery),
    );
    const parsedCustom = parseShareQuery(`#/start?${customQuery}`);
    check(
      'custom query parses',
      parsedCustom !== null &&
        parsedCustom.mode === 'simple' &&
        parsedCustom.seed === 123456 &&
        parsedCustom.version === TRACK_VERSION,
      JSON.stringify(parsedCustom),
    );
    check('no query returns null', parseShareQuery('#/start') === null);
  });

  it('encodes preset ids and rejects missing or invalid parameters', () => {
    const encoded = buildShareQuery({ mode: 'preset', presetId: 'local-my track&x', seed: 0, version: 1 });
    check('preset id is URL-encoded', encoded === 'preset=local-my%20track%26x', String(encoded));
    const parsed = parseShareQuery(`#/start?${encoded}`);
    check(
      'encoded preset id decodes',
      parsed !== null && parsed.mode === 'preset' && parsed.presetId === 'local-my track&x',
      JSON.stringify(parsed),
    );
    check(
      'preset without id cannot be shared',
      buildShareQuery({ mode: 'preset', presetId: null, seed: 1, version: 1 }) === null,
    );
    check(
      'editor tracks are shared via GLB file rather than link',
      buildShareQuery({ mode: 'editor', presetId: null, seed: 1, version: 1 }) === null,
    );
    check('invalid mode rejected', parseShareQuery('#/start?mode=preset&seed=1') === null);
    check('missing seed rejected', parseShareQuery('#/start?mode=simple') === null);
    check('empty seed rejected', parseShareQuery('#/start?mode=simple&seed=') === null);
    check('negative seed rejected', parseShareQuery('#/start?mode=simple&seed=-5') === null);
    check('fractional seed rejected', parseShareQuery('#/start?mode=simple&seed=1.5') === null);
    check('non-numeric seed rejected', parseShareQuery('#/start?mode=simple&seed=abc') === null);
    check('negative version rejected', parseShareQuery('#/start?mode=simple&seed=1&v=-1') === null);
    const noVersion = parseShareQuery('#/start?mode=complex&seed=0');
    check(
      'missing version defaults to current version and seed 0 is valid',
      noVersion !== null && noVersion.mode === 'complex' && noVersion.seed === 0 && noVersion.version === TRACK_VERSION,
      JSON.stringify(noVersion),
    );
    check('empty preset falls back to mode parsing', parseShareQuery('#/start?preset=&mode=simple&seed=7') !== null);
  });

  it('builds absolute share URLs under the configured base path', () => {
    const meta = { mode: 'preset' as const, presetId: 'aurora-ring', seed: 20260, version: TRACK_VERSION };
    check(
      'root base',
      buildShareUrl(meta, 'https://example.com', '/') === 'https://example.com/#/start?preset=aurora-ring',
      String(buildShareUrl(meta, 'https://example.com', '/')),
    );
    check(
      'sub-path base',
      buildShareUrl(meta, 'https://example.com', '/racing-games/') ===
        'https://example.com/racing-games/#/start?preset=aurora-ring',
      String(buildShareUrl(meta, 'https://example.com', '/racing-games/')),
    );
    check(
      'base without trailing slash',
      buildShareUrl(meta, 'https://example.com', '/racing-games') ===
        'https://example.com/racing-games/#/start?preset=aurora-ring',
      String(buildShareUrl(meta, 'https://example.com', '/racing-games')),
    );
    check(
      'preset without id has no URL',
      buildShareUrl({ mode: 'preset', presetId: null, seed: 1, version: 1 }, 'https://example.com', '/') === null,
    );
  });
});
