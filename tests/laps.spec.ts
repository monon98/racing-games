import { describe, it } from 'vitest';
import { bestLapMs, isLapComplete, lapDurationMs, LAP_COMPLETION_RATIO } from '../src/game/laps';
import { check } from './helpers';

describe('lap completion', () => {
  it('requires crossing the line after covering enough distance', () => {
    check('crossing after a full lap completes', isLapComplete(true, 1000, 1000));
    check('crossing just above 70% completes', isLapComplete(true, 700.1, 1000));
    check('crossing at exactly 70% does not complete', !isLapComplete(true, 700, 1000));
    check('no crossing never completes', !isLapComplete(false, 1000, 1000));
    check('zero-length track never completes', !isLapComplete(true, 100, 0));
    check('threshold constant is 0.7', LAP_COMPLETION_RATIO === 0.7);
  });
});

describe('lap duration and best lap', () => {
  it('measures per-lap duration from the cumulative race clock', () => {
    check('first lap duration', lapDurationMs(30000, 0) === 30000);
    check('second lap duration', lapDurationMs(62000, 30000) === 32000);
    check('negative duration clamps to zero', lapDurationMs(100, 200) === 0);
    check('equal timestamps give zero', lapDurationMs(200, 200) === 0);
  });

  it('returns the fastest completed lap and undefined when none', () => {
    check('no laps yet', bestLapMs([]) === undefined);
    check('single lap is the best', bestLapMs([32000]) === 32000);
    check('minimum wins', bestLapMs([32000, 30500, 33000]) === 30500);
    check('tie keeps the same value', bestLapMs([30000, 30000]) === 30000);
  });
});
