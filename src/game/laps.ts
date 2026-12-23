/** 冲线时本圈累计有效前进距离必须超过赛道总长的该比例，才计为完成一圈 */
export const LAP_COMPLETION_RATIO = 0.7;

/** 是否完成一圈：冲线且本圈有效前进距离超过阈值（防起点附近抖动误判） */
export function isLapComplete(crossedLine: boolean, completedDistance: number, totalLength: number): boolean {
  return crossedLine && totalLength > 0 && completedDistance > totalLength * LAP_COMPLETION_RATIO;
}

/** 本圈用时 = 累计运行时钟差值，负值按 0 处理 */
export function lapDurationMs(elapsedMs: number, lapStartMs: number): number {
  const duration = elapsedMs - lapStartMs;
  return duration > 0 ? duration : 0;
}

/** 已完成各圈中的最快圈用时；尚无完成圈返回 undefined */
export function bestLapMs(lapTimesMs: readonly number[]): number | undefined {
  let best: number | undefined;
  for (const lapMs of lapTimesMs) {
    if (best === undefined || lapMs < best) best = lapMs;
  }
  return best;
}
