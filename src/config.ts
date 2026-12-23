// 全局游戏常量：所有尺寸/规则调整先改这里

import type { LapCount } from './types';

/** 汽车尺寸（1 单位 = 1m）。2026-10-20 用户要求整车缩小以简化碰撞模型（原 2.0×1.4×4.2） */
export const CAR = {
  width: 1.7,
  height: 1.2,
  length: 3.6,
  wheelRadius: 0.4,
} as const;

/** 赛道基础宽 = 车宽 × 该系数（保持基础宽 12m：12 / 1.7；历史为 3.5 → 5 → 6 × 2.0m 车宽） */
export const ROAD_WIDTH_MULTIPLIER = 120 / 17;

/** 弯道加宽：曲率(rad/m) × 该系数 = 宽度增量比例（封顶见下） */
export const CURVE_WIDEN_STRENGTH = 16;

/** 弯道加宽最大比例（最急弯处基础宽的 1+该值 倍） */
export const CURVE_WIDEN_MAX = 0.4;

/** 护栏高度 = 车高 × 该系数（原需求一半；用户后续要求调高，取 1.1 → 车缩小后 1.32m；
 *  2026-10-28 用户再次要求加高防跳越：1.5 → 1.8m） */
export const BARRIER_HEIGHT_FACTOR = 1.5;

/** 护栏厚度（加大碰撞判定范围，防高速穿透） */
export const BARRIER_THICKNESS = 0.8;

/** 护栏**碰撞盒**向远离路面方向额外加厚的深度（内侧面与可见内侧面重合，只向外扩）：
 *  高速 55m/s 下每物理步位移 ≈0.92m，更深的外侧碰撞体让未接住的接触面在下一步仍保持重叠，
 *  求解器持续修正而不是让车身滑过薄体；纯隐形体积（埋在路外），不改变碰撞反馈位置。
 *  2026-10-28 0.8 → 1.2（修复旧公式把内侧面侵入路面的 bug 后，纯向外再加厚）。 */
export const BARRIER_COLLIDER_DEPTH_EXTRA = 1.2;

/** 每多少个视觉护栏段合并成一个静态 compound 碰撞体（按左右侧分别合并）。
 *  4 段/体在 1.2km 赛道上把 ~1200 个静态 Body 降到 ~300 个，SAP broadphase 候选对大幅减少；
 *  同时 chunk AABB 仍足够贴近路面，不会严重污染出生点判断（出生点另用每段细粒度 AABB）。 */
export const BARRIER_COLLIDER_GROUP_SIZE = 4;

/** 每次重生固定时间惩罚（ms） */
export const TIME_PENALTY_MS = 3000;

/** 距离惩罚折算秒数（秒/米） */
export const DISTANCE_PENALTY_SEC_PER_M = 0.1;

/** 单次重生距离惩罚下限（m）：进度回退不足 10m 也按 10m 计；回退更远则按实际距离累加。 */
export const MIN_DISTANCE_PENALTY_M = 10;

/** 翻车判定：车身上向量与竖直方向夹角（度） */
export const FLIP_ANGLE_DEG = 70;

/** 翻车持续判定时间（ms） */
export const FLIP_HOLD_MS = 1000;

/** 脱轨判定：超出路面半宽后的额外余量（m）
 *  2026-10-28 用户要求“轨道宽 UI 不变、判定加宽”：0.5 → 1.2，
 *  视觉路面/护栏仍按 12m 基础宽生成，仅放宽脱轨判定。 */
export const OFFTRACK_MARGIN = 1.2;

/** 脱轨持续判定时间（ms） */
export const OFFTRACK_HOLD_MS = 400;

/** 逆行判定：车头与切线方向点积小于该值视为“车头朝后” */
export const WRONG_WAY_HEADING_DOT = -0.5;

/** 逆行判定：车头朝后且沿车头方向前进速度（m/s）超过该值才触发（倒车不受影响） */
export const WRONG_WAY_SPEED = 2;

/** 逆行持续判定时间（ms） */
export const WRONG_WAY_HOLD_MS = 3000;

export const LEADERBOARD_SIZE = 10;

/** 可选择的多圈模式圈数（默认 1 圈） */
export const LAP_COUNT_OPTIONS: readonly LapCount[] = [1, 3, 5];

/** 赛道库最多保留的已保存赛道数（自定义/导入），超出按最近保存时间淘汰最旧的 */
export const TRACK_LIBRARY_SIZE = 30;

export const DEFAULT_CAR_COLOR = '#e53935';

export const TRACK_VERSION = 1;
