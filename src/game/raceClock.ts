import { DISTANCE_PENALTY_SEC_PER_M } from '../config';

/**
 * 比赛时钟：只有物理模拟真正推进时才累计运行用时（单圈/多圈共用）。
 * 暂停、结算或帧间隔异常（<=0 / NaN）时保持不变，帧卡顿时计时与物理同步放慢。
 */
export function advanceRaceClock(elapsedMs: number, deltaMs: number, running: boolean): number {
  if (!running || !(deltaMs > 0)) return elapsedMs;
  return elapsedMs + deltaMs;
}

/** 单圈成绩 = 运行时钟 + 时间惩罚 + 距离惩罚折算（0.1s/m）。 */
export function finalLapTimeMs(elapsedMs: number, timePenaltyMs: number, distancePenaltyM: number): number {
  return elapsedMs + timePenaltyMs + distancePenaltyM * DISTANCE_PENALTY_SEC_PER_M * 1000;
}
