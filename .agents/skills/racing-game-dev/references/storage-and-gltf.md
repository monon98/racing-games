# 存储与 GLTF（storage-and-gltf）

## IndexedDB（原生封装，`src/storage/db.ts`）
- 库 `racing-game` **v4**，三个 store：`tracks`（keyPath `key`，活动赛道 key=`active`）、`leaderboard`（keyPath `trackId`，值为 `{trackId, entries[]}`）、`library`（keyPath `key`，赛道库，行 `{key, meta, centerline, glb: null, savedAt}`）。
  - 版本历史：v2 曾加入 `presets` store（本地文件预设），v3 收回；v4（2026-12-23）加入 `library` 赛道库。本地 GLB 预设现走 **`public/presets/`**（`localPresets.ts` 运行时 fetch 清单），不进数据库。
- `TrackPackage = { meta, centerline: Point3[], glb: Blob | null }`；单活动赛道约束。
- 排行榜稳定键（`src/storage/trackKey.ts`）：预设 `preset:<presetId>`；自定义/导入 `custom:<mode>:<seed>:v<version>`（不依赖随机 `meta.id`）；多圈追加 `:lapsN`（1 圈不追加、3/5 圈独立分榜）。`Game` 结算写入 `trackLeaderboardKey(meta, totalLaps)`；旧榜迁移始终针对基础键。分享链接只带赛道身份，不带圈数。
- `replaceActiveTrack`：覆盖活动赛道，**不再删除旧排行榜**（2026-12-23 起切换/重新生成/导入均不清榜）；`migrateLeaderboard(oldId, newId)` 把旧版按随机 `meta.id` 存的榜合并迁移到稳定键（启动页渲染榜、Game 结算时调用）。
- 赛道库（2026-12-23）：`saveLibraryTrack(track)` 自动保存非预设赛道（同稳定键覆盖、`glb: null`、按 `savedAt` 淘汰超出 `TRACK_LIBRARY_SIZE=30` 的旧项；预设不存）；`listLibraryTracks()` 按最近保存降序返回，启动页「赛道库」下拉切回（保留原 meta/id）。赛道库读写失败不阻塞当前赛道。
- 预设赛道为**代码文件定义**（`src/track/presets.ts`），不走数据库存储。
- `addLeaderboardEntry`：调用 `src/storage/leaderboard.ts` 的 `mergeLeaderboard` 按 `lapTimeMs` 升序、截取前 10，返回 `{entries, rank, previousBestMs?, isNewBest}`（同成绩旧记录在前、名次截断前按 1 起算、首个成绩不算新纪录）。`LeaderboardEntry` 可选 `laps`（总圈数）与 `bestLapMs`（各圈最快纯圈时，不含惩罚）；多圈成绩 `lapTimeMs` 为总用时。
- 个人最佳（2026-12-23）：`pickPersonalBestMs(entries, playerName)` 只统计同名玩家、取最小 `lapTimeMs`；Game 开局异步 `migrateLeaderboard` + `getLeaderboard` 读取，HUD「个人最佳」无记录/读取失败显示 `--`。
- 赛道分享（2026-12-23，`src/track/share.ts`）：`buildShareQuery(meta)` 预设输出 `preset=<encodeURIComponent(presetId)>`，自定义/导入输出 `mode=<simple|complex>&seed=<seed>&v=<version>`；`parseShareQuery(hash)` 校验（seed 非负安全整数、`v` 缺省按当前 `TRACK_VERSION`、非法返回 null）；`buildShareUrl(meta, origin, baseUrl)` 拼接 `origin + BASE_URL + #/start?query`。StartPage 打开后自动按身份载入并清理查询串，同身份共享榜单。
- 编辑器赛道（2026-12-24）：`mode='editor'`，中心线随赛道包保存、不能按种子重建，`buildShareQuery` 对其返回 null；排行榜键 `custom:editor:<seed>:v<version>`；GLB 导入导出保留 `editor` 模式。

## localStorage（`src/storage/settings.ts`）
- 玩家名 `racing.playerName`（默认“玩家 + 5 位随机字母数字”）、颜色 `racing.carColor`、模式 `racing.trackMode`（`preset`/`simple`/`complex`，**默认 preset**）、预设选择 `racing.trackPreset`（仅内置 `PRESET_TRACKS` ID，非法回落第一个）。
- 圈数 `racing.lapCount`（2026-12-23，可选 `1`/`3`/`5`，默认 1；非法值回落 1，由 `saveLapCount` 写入、`loadSettings().lapCount` 读取，Game 经 `GameOptions.laps` 接收）。
- 音效静音 `racing-audio-muted`（`'1'`/`'0'`，`src/audio/engine.ts` 的 `readMutedPref`/`writeMutedPref` 读写；try/catch 包裹，存储不可用降级仅会话生效）。

## GLTF/GLB 往返（`src/track/gltf.ts`）
- 导出：`GLTFExporter.parseAsync(group, { binary: true })`；赛道数据写入 `group.userData`（type=`racing-game-track`、meta、roadWidth、barrierHeight、centerline），GLTFExporter 会序列化到 extras，GLTFLoader 会还原到 `scene.userData`。
- 导入：仅接受 `.glb` / `.gltf`（内嵌资源）；校验 `userData.type` 与 `centerline.length >= 20`，否则报“非本游戏导出的赛道文件”。meta 还原 `mode`（保持 `complex`/`preset`/`editor`，兼容旧文件回退 simple）与 `presetId`；preset 赛道由中心线+预设模式重建，editor 赛道直接使用中心线。
- 导入后以中心线重建视觉与物理（不依赖原 mesh），GLB 原样存入活动赛道包；赛道库条目 `glb` 为 null（再次导出时按中心线重建）。

## 注意
- 修改赛道数据结构（meta/centerline）时，同步 bump `TRACK_VERSION` 并保留旧数据兼容或迁移。
- 导出文件命名：`racing-track-<seed>.glb`。
