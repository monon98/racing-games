# 存储与 GLTF（storage-and-gltf）

## IndexedDB（原生封装，`src/storage/db.ts`）
- 库 `racing-game` **v3**，两个 store：`tracks`（keyPath `key`，活动赛道 key=`active`）、`leaderboard`（keyPath `trackId`，值为 `{trackId, entries[]}`）。
  - 版本历史：v2 曾加入 `presets` store（本地文件预设），v3 收回。本地 GLB 预设现走 **`public/presets/`**（`localPresets.ts` 运行时 fetch 清单），不进数据库。
- `TrackPackage = { meta, centerline: Point3[], glb: Blob | null }`；单活动赛道约束。
- `replaceActiveTrack`：覆盖活动赛道并删除旧 trackId 的排行榜（重新生成/切预设/导入即清榜）。
- 预设赛道为**代码文件定义**（`src/track/presets.ts`），不走数据库存储。
- `addLeaderboardEntry`：调用 `src/storage/leaderboard.ts` 的 `mergeLeaderboard` 按 `lapTimeMs` 升序、截取前 10，返回 `{entries, rank, previousBestMs?, isNewBest}`（同成绩旧记录在前、名次截断前按 1 起算、首个成绩不算新纪录）。

## localStorage（`src/storage/settings.ts`）
- 玩家名 `racing.playerName`（默认“玩家 + 5 位随机字母数字”）、颜色 `racing.carColor`、模式 `racing.trackMode`（`preset`/`simple`/`complex`，**默认 preset**）、预设选择 `racing.trackPreset`（仅内置 `PRESET_TRACKS` ID，非法回落第一个）。
- 音效静音 `racing-audio-muted`（`'1'`/`'0'`，`src/audio/engine.ts` 的 `readMutedPref`/`writeMutedPref` 读写；try/catch 包裹，存储不可用降级仅会话生效）。

## GLTF/GLB 往返（`src/track/gltf.ts`）
- 导出：`GLTFExporter.parseAsync(group, { binary: true })`；赛道数据写入 `group.userData`（type=`racing-game-track`、meta、roadWidth、barrierHeight、centerline），GLTFExporter 会序列化到 extras，GLTFLoader 会还原到 `scene.userData`。
- 导入：仅接受 `.glb` / `.gltf`（内嵌资源）；校验 `userData.type` 与 `centerline.length >= 20`，否则报“非本游戏导出的赛道文件”。meta 还原 `mode`（兼容旧文件回退 simple）与 `presetId`；preset 赛道由中心线+预设模式重建。
- 导入后以中心线重建视觉与物理（不依赖原 mesh），GLB 原样存入 DB 供再次导出。

## 注意
- 修改赛道数据结构（meta/centerline）时，同步 bump `TRACK_VERSION` 并保留旧数据兼容或迁移。
- 导出文件命名：`racing-track-<seed>.glb`。
