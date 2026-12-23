import { describe, it } from 'vitest';
import { mergeLeaderboard, pickPersonalBestMs } from '../src/storage/leaderboard';
import type { LeaderboardEntry } from '../src/types';
import { check } from './helpers';

function entry(lapTimeMs: number, playerName = 'p', date = lapTimeMs): LeaderboardEntry {
  return {
    trackId: 't',
    playerName,
    lapTimeMs,
    timePenaltyMs: 0,
    distancePenaltyM: 0,
    flips: 0,
    date,
  };
}

describe('leaderboard merge', () => {
  it('sorts ascending, truncates to limit and computes rank before truncation', () => {
    const existing = Array.from({ length: 10 }, (_, i) => entry((i + 1) * 1000, `old${i + 1}`));
    const slower = entry(11000, 'new');
    const update = mergeLeaderboard(existing, slower, 10);
    check('10 entries plus slower new keeps board size 10', update.entries.length === 10, String(update.entries.length));
    check('slower new entry is not stored', !update.entries.includes(slower));
    check('rank is computed before truncation', update.rank === 11, String(update.rank));
    check('previous best is the old minimum', update.previousBestMs === 1000, String(update.previousBestMs));
    check('slower than best is not a new best', !update.isNewBest);

    const faster = entry(4500, 'new');
    const update2 = mergeLeaderboard(existing, faster, 10);
    check('faster entry is inserted in order', update2.entries[4] === faster, String(update2.entries[4]?.lapTimeMs));
    check('faster entry rank is 5', update2.rank === 5, String(update2.rank));
    check('board still holds 10 entries', update2.entries.length === 10, String(update2.entries.length));
    check('fastest old entry is dropped from tail', update2.entries[9].lapTimeMs === 9000, String(update2.entries[9].lapTimeMs));
  });

  it('keeps older entries ahead on ties and does not mutate inputs', () => {
    const oldA = entry(100, 'oldA');
    const oldB = entry(100, 'oldB');
    const existing = [oldA, oldB, entry(120, 'oldC')];
    const existingSnapshot = JSON.stringify(existing);
    const tie = entry(100, 'new');
    const update = mergeLeaderboard(existing, tie, 10);
    check('tie goes after older equal entries', update.entries[0] === oldA && update.entries[1] === oldB && update.entries[2] === tie);
    check('tie rank counts older entries first', update.rank === 3, String(update.rank));
    check('tie is not a new best', !update.isNewBest);
    check('existing array is not mutated', JSON.stringify(existing) === existingSnapshot);
    check('existing entries keep their objects', update.entries[0] === oldA && update.entries[1] === oldB);
  });

  it('treats the first result as a first score rather than a new record', () => {
    const first = entry(90000, 'first');
    const update = mergeLeaderboard([], first, 10);
    check('first entry is stored at rank 1', update.rank === 1 && update.entries.length === 1 && update.entries[0] === first);
    check('first score has no previous best', update.previousBestMs === undefined);
    check('first score is not flagged as new best', !update.isNewBest);
  });

  it('flags a new best only when beating an existing best', () => {
    const existing = [entry(90000, 'a'), entry(100000, 'b')];
    const fast = mergeLeaderboard(existing, entry(85000, 'fast'), 10);
    check('faster than previous best is a new best', fast.isNewBest && fast.rank === 1);
    check('previous best is reported', fast.previousBestMs === 90000, String(fast.previousBestMs));

    const slow = mergeLeaderboard(existing, entry(95000, 'slow'), 10);
    check('between existing scores is not a new best', !slow.isNewBest && slow.rank === 2, String(slow.rank));
    check('previous best is still reported', slow.previousBestMs === 90000, String(slow.previousBestMs));

    const equal = mergeLeaderboard(existing, entry(90000, 'equal'), 10);
    check('matching best is not a new best', !equal.isNewBest && equal.rank === 2, String(equal.rank));
  });
});

describe('personal best', () => {
  it('picks the fastest entry for the given player only', () => {
    const entries = [
      entry(90000, 'alice'),
      entry(85000, 'bob'),
      entry(88000, 'alice'),
      entry(92000, 'bob'),
    ];
    check('alice best ignores bob entries', pickPersonalBestMs(entries, 'alice') === 88000);
    check('bob best is his fastest entry', pickPersonalBestMs(entries, 'bob') === 85000);
    check('unknown player has no best', pickPersonalBestMs(entries, 'carol') === undefined);
    check('empty board has no best', pickPersonalBestMs([], 'alice') === undefined);
  });
});
