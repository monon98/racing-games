# 技术栈与架构

> 本文件是**技术实现与架构的唯一权威**：选型、模块地图、关键流程、量化指标与陷阱都写在这里。
> 需求与现行规则见 [requirements.md](requirements.md)，状态与待办见 [progress.md](progress.md)。量化数字为 2026-12-23 实测（`pnpm test` / `pnpm build`），变化时须以当次实测刷新并注明日期。

## 选型

| 领域 | 选择 | 理由 |
| --- | --- | --- |
| 包管理 | pnpm 11.17 | 已锁定 `packageManager` + `.npmrc package-manager-strict`；速度快、磁盘占用低 |
| 构建 | Vite 8 + TypeScript 7（strict） | 现代浏览器目标、秒级冷启动、原生 TS 优先 |
| UI | 原生 TS + DOM | 四个页面（启动/游戏/预览/编辑器），避免框架依赖；3D 游戏循环不受 React 渲染干扰 |
| 3D | three.js 0.185（WebGLRenderer） | 需求指定的基础库 |
| 物理 | cannon-es 0.20 | 纯 JS 刚体物理，内置 RaycastVehicle 悬架车辆；翻车/碰撞足够真实，集成简单 |
| 持久化 | 原生 IndexedDB（已移除 idb 依赖）+ localStorage | 赛道包（含 GLB Blob）、赛道库与排行榜存 IndexedDB；玩家名/颜色/模式/圈数存 localStorage |
| 赛道格式 | GLTF 2.0（.glb 导出；.glb/.gltf 导入） | 中心线等赛道数据写入 userData/extras 随 GLB 单文件往返 |
| 小地图 | 2D Canvas | 俯视投影绘制赛道轮廓+车辆，比第二视角 3D 渲染更轻、更清晰 |
| 路由 | hash 路由 | `#/start` / `#/game` / `#/preview`，无需服务器配置，静态部署即可 |
| 测试 | vitest | 17 个 spec（track/physics/gltf/rules/barrier-collision/barrier-respawn/lighting/steer-feel/crossing/race-clock/leaderboard/dispose/track-key/share/laps/input/editor-track）+ helpers，共 90 个用例；`pnpm test` 全量，`pnpm test:track/physics/gltf/rules` 针对性运行 |
| 音效 | WebAudio 纯合成 | 零音频素材依赖：引擎声双锯齿失谐随速度变调、碰撞带通噪声、漂移啸叫；AudioContext 在用户手势内初始化，暂停/结算静音 |
| 渲染 | three.js ACES + PMREM + 纹素对齐阴影 | 统一管线 `src/render/lighting.ts`（Game/预览页共用）：天空渐变穹顶与环境反射、太阳焦点吸附阴影纹素网格消除移车抖动；rolldown `advancedChunks` 拆 vendor 包 |

## 系统架构

```mermaid
flowchart LR
    subgraph Pages["页面层 src/pages/ + src/main.ts"]
        S[启动页 #/start]
        G[游戏页 #/game]
        P[预览页 #/preview]
        E[编辑器 #/editor]
    end
    subgraph Game["游戏主循环 src/game/"]
        GM["Game<br/>运行时钟/相机/HUD 驱动"]
        LAP[lapProgress 单圈进度]
        PEN[penalties 重生惩罚]
        WW[wrongWay 逆行判定]
        INP[input 键盘/手柄/触屏意图]
    end
    subgraph Track["赛道 src/track/"]
        GEN[generator 中心线/路面/护栏/地面]
        PRE[presets 预设数据]
        LOC[localPresets public 清单]
        GLTF[gltf GLB 往返]
        ENV[environment 装饰]
    end
    subgraph Phys["物理 src/physics/"]
        CAR[vehicle RaycastVehicle + 碰撞/翻车/脱轨]
        TUN[vehicle-tuning 调参常量]
    end
    subgraph Render["渲染/音频/存储"]
        CAR3["car/createCar 汽车模型"]
        LIGHT["render/lighting 统一光影管线"]
        AU["audio/engine WebAudio 合成"]
        DB[("storage IndexedDB<br/>赛道包 + 赛道库 + 排行榜")]
        LS[("localStorage<br/>玩家名/颜色/模式/静音")]
        MM[ui/minimap 2D 小地图]
        TC["ui/touchControls 触屏虚拟按键"]
    end
    S --> Track
    S --> DB
    S --> LS
    E --> Track
    E --> DB
    G --> GM
    GM --> Phys
    GM --> Track
    GM --> LAP & PEN & WW
    GM --> INP
    GM --> LIGHT & AU & MM
    TC --> GM
    Track --> Phys
    CAR3 --> GM
    TUN --> CAR
```

## 模块地图

| 路径 | 职责 |
| --- | --- |
| `src/main.ts` | 入口：hash 路由分发到四页（含 `#/editor` 赛道编辑器） |
| `src/types.ts` | 公共数据类型（赛道包、元数据等） |
| `src/config.ts` | 赛道/规则常量唯一入口：车尺寸、路宽系数、弯道加宽、护栏、惩罚、脱轨/翻车/逆行阈值、排行榜上限、赛道库上限（`TRACK_LIBRARY_SIZE=30`）、默认颜色、赛道版本号 |
| `src/physics/vehicle-tuning.ts` | 车辆手感/物理调参唯一入口：时间步、悬挂、驱动/刹车、转向曲线、抓地、碰撞回弹等（2026-11-04 由 `vehicle.ts` 拆出，数值不变） |
| `src/track/presets.ts` | 三条官方预设固定控制点（`PRESET_TRACKS`）：极光环道（默认，1.8km）、落日余晖（1.8km）、回旋花廊（1.4km）；`presetId` 发布后不可改 |
| `src/track/generator.ts` | 中心线生成（简单 Catmull-Rom 闭环 / 复杂地形优先采样）、路面/护栏/地面构建（护栏 InstancedMesh + compound 静态体） |
| `src/track/editorTrack.ts` | 赛道编辑器纯函数：`defaultEditorControls`（示例布局）、`sampleEditorCenterline`（Catmull-Rom 闭环约 1.2m 采样）、`planarLoopLength`、`validateEditorControls`（≥4 点 / 相邻距离≥1m / 面积 / 400~6000m / 不自交） |
| `src/track/environment.ts` | 树/石头装饰（InstancedMesh 按「几何 × 材质」分批；RNG 调用顺序决定外观，改代码须保 seed 一致） |
| `src/track/gltf.ts` | GLB 导出（赛道数据写 `userData/extras`）与导入重建 |
| `src/track/localPresets.ts` | 读取 `public/presets/index.json` 清单，运行时加载本地预设（目录可为空） |
| `src/track/share.ts` | 赛道分享链接纯函数：`buildShareQuery`/`parseShareQuery`/`buildShareUrl`（预设 `preset=<presetId>`；自定义/导入 `mode+seed+v`） |
| `src/track/noise.ts` | 地形值噪声 |
| `src/car/createCar.ts` | 唯一汽车模型函数，仅颜色参数区分（车身 + 四轮，1.7×1.2×3.6m） |
| `src/physics/vehicle.ts` | cannon-es RaycastVehicle：整车单一碰撞盒、四驱、梯形转向跟踪、碰撞回弹、翻车/脱轨检测、`addGround()` |
| `src/game/Game.ts` | 游戏主循环：固定步进、运行时钟（`lastFrameAt` + `elapsedMs`）、多圈进度（`currentLap`/`lapTimesMs`/`completeLap`）、相机、HUD、键盘/手柄/触屏输入合并、失焦暂停、个人最佳读取、结算触发与结果展示 |
| `src/game/input.ts` | 输入层纯函数：`DriveIntent` 四向意图、`intentFromKeys`、`intentFromGamepad`（死区 0.2）、`mergeIntents`、`resolveDriveInput`（唯一车辆输入语义入口） |
| `src/game/lapProgress.ts` | 单圈进度纯函数（冲线判定；多圈每圈复用） |
| `src/game/laps.ts` | 多圈规则纯函数：`LAP_COMPLETION_RATIO=0.7`、`isLapComplete`、`lapDurationMs`（累计时钟差分、负值夹 0）、`bestLapMs` |
| `src/game/penalties.ts` | 重生惩罚纯函数（时间 + 距离，含 10m 下限） |
| `src/game/raceClock.ts` | 运行时钟与总成绩折算纯函数（暂停/结算冻结；`finalLapTimeMs`） |
| `src/game/wrongWay.ts` | 逆行判定纯函数 |
| `src/render/lighting.ts` | 统一光影管线：ACES + 曝光 0.85、天空穹顶、PMREM 环境、纹素对齐太阳焦点（Game 与 TrackPreview 共用） |
| `src/render/dispose.ts` | 场景子树资源释放：几何/材质/贴图去重 dispose（Game 与 TrackPreview 共用） |
| `src/audio/engine.ts` | WebAudio 纯合成音效 |
| `src/storage/db.ts` | 原生 IndexedDB 包装（v4）：`replaceActiveTrack`（单活动赛道，不清榜）、排行榜读写（`addLeaderboardEntry` 返回 `LeaderboardUpdate`）、`migrateLeaderboard`（旧 id 榜并入稳定键）、赛道库 `saveLibraryTrack`/`listLibraryTracks`（上限 30 条） |
| `src/storage/trackKey.ts` | 排行榜稳定赛道键：预设 `preset:<presetId>`；自定义/导入 `custom:<mode>:<seed>:v<version>`（不依赖随机 `meta.id`）；多圈追加 `:lapsN`（1 圈不追加） |
| `src/storage/leaderboard.ts` | 排行榜合并纯函数 `mergeLeaderboard`（升序、同成绩旧记录在前、截断前算名次、新纪录判定）与个人最佳 `pickPersonalBestMs` |
| `src/storage/settings.ts` | localStorage：玩家名/颜色/模式/圈数（`racing.lapCount`，1/3/5）/静音偏好 |
| `src/ui/hud.ts` / `src/ui/minimap.ts` / `src/ui/touchControls.ts` / `src/ui/confirmDialog.ts` / `src/ui/TrackPreview.ts` | HUD（速度/用时/圈数/最快圈/个人最佳/惩罚/结算名次与圈数）、小地图（静态底图缓存）、触屏虚拟按键（Pointer Events 多指）、自定义确认框、启动页背景/自由预览 |
| `src/pages/` | 启动页 / 游戏页 / 预览页 / 赛道编辑器（`#/editor`，`EditorPage.ts`） |
| `src/utils/` | 格式化与随机工具 |

依赖方向：页面 → Game/赛道生成 → 物理/渲染/存储；模型生成（`src/car/`）不依赖物理，物理状态由 `CarPhysics` 提供。

## 赛道生成

```mermaid
flowchart TD
    A[启动页选择赛道来源] --> B{来源}
    B -->|官方预设| C[presets.ts 固定控制点<br/>确定性、永不漂移]
    B -->|本地预设| D[listLocalPresets 读 public/presets 清单<br/>loadLocalPresetTrack 校验并覆盖 meta]
    B -->|自定义·简单| E[随机点 Catmull-Rom 光滑闭环]
    B -->|自定义·复杂| F["2D 高度图地形 0~14m 双山丘<br/>坡度钳 ≤12% → 画 2D 闭环轨道<br/>→ 采样地形高度，走廊找平 ±12m"]
    B -->|导入 .glb/.gltf| G[GLTFLoader 解析<br/>读取 extras 赛道数据校验]
    C --> H[buildTrack：中心线/切线/法线<br/>路面 + 护栏 InstancedMesh<br/>+ compound 碰撞体 + 环境]
    D --> H
    E --> H
    F --> H
    G --> H
    H --> I[replaceActiveTrack 写活动赛道<br/>排行榜按稳定轨道键保留<br/>自定义/导入入赛道库]
```

## GLB 往返

```mermaid
flowchart LR
    subgraph 导出
        A[生成 TrackPackage<br/>meta + centerline + seed] --> B[GLTFExporter<br/>extras 写赛道数据]
        B --> C[.glb 单文件下载]
    end
    subgraph 导入
        C --> D[GLTFLoader 解析]
        D --> E{extras 数据校验<br/>版本/长度/点数}
        E -->|presetId 存在| F[按 presetId 确定性重建]
        E -->|自定义数据| G[按 extras 中心线重建]
        F --> H[buildTrack 重新生成几何与物理]
        G --> H
    end
```

要点：导出为自包含 `.glb`（JSON + BIN + 贴图内嵌），赛道数据在 `extras`；多文件 `.gltf + .bin` 导入已决定移除（见 [requirements.md](requirements.md) 已决定不做）。护栏 `InstancedMesh` 导出为 `EXT_mesh_gpu_instancing`，导入路径只读 `userData.centerline` 后重建，往返安全。预设赛道走平地（Plane + 护栏）管线，与简单模式一致。

## 物理步进

```mermaid
flowchart TD
    A[Game 主循环<br/>performance.now 帧间隔 + 运行时钟累计 dt] --> B{固定步进<br/>1/60s，最多 3 子步}
    B --> C[输入处理：油门缓入/刹车偏置/梯形转向]
    C --> D[RaycastVehicle 悬挂步进<br/>四驱力 + 倒车钳速]
    D --> E[world.step 推进刚体]
    E --> F{碰撞事件}
    F -->|撞护栏/地面| G[沿接触法线回弹 0.35×<br/>保留 80% 切向速度]
    F -->|无碰撞| H[姿态控制：防抬头 PD<br/>空中角阻尼/上升速度钳 2m/s]
    G --> I[判定：翻车 70°/1s<br/>脱轨 半宽+1.2m/0.4s<br/>逆行 朝后前进>2m/s/3s]
    H --> I
    I -->|触发| J[重生安全出生点<br/>+3s 与距离惩罚计入用时]
    I -->|正常| K[更新车轮视觉/相机/HUD/小地图]
```

要点：子步保持 1/60 不变（120Hz 全局加密会松油俯仰失稳）；碰撞法线用接触点（`contact.ri/rj`）而非 body 原点（compound body 原点在 chunk 左上角，用旧逻辑会把法线判反）；出生点用每段 `barrierAabbs` 而非 compound 整体 AABB（弯道整体 AABB 横跨路面）。

## 存储

```mermaid
flowchart TD
    A[启动页：切换预设/赛道库/重新生成/导入] --> B[生成或读取 TrackPackage]
    B --> C["replaceActiveTrack 写活动赛道（不再删旧榜）"]
    C --> D[非预设赛道 saveLibraryTrack 入赛道库<br/>上限 30 条按 savedAt 淘汰]
    D --> E[("IndexedDB：tracks 活动赛道<br/>library 赛道库 + leaderboard 按稳定键分存前 10")]
    E --> F[游戏页开局读取活动赛道<br/>结算写入键 trackLeaderboardKey(meta)]
    G[旧版随机 id 榜 → migrateLeaderboard 并入稳定键]
    G --> E
    H[玩家名/颜色/模式/静音] --> I[("localStorage")]
```

要点：启动页读取/生成/写库失败时，先回退内置首个预设（极光环道）在内存中构建的临时赛道（不写 IndexedDB）并提示「本地存档不可用，本次使用临时赛道」；切换预设/导入写库失败保留当前赛道并回退下拉；赛道库读写失败不阻塞当前赛道。排行榜按稳定赛道身份（`src/storage/trackKey.ts`）长期保留，同一预设/同一种子再次进入共享原榜，旧版按随机 `meta.id` 的当前榜在首次读取或结算时迁移合并到新键。结算时 Game 等待 `addLeaderboardEntry` 返回的合并结果再显示名次/新纪录/保存状态，写入失败仍展示成绩并提示「成绩保存失败」（详见 [requirements.md](requirements.md)）。启动页可复制分享链接（`src/track/share.ts`），打开 `#/start?preset=...` 或 `#/start?mode=...&seed=...&v=...` 后按身份自动载入并清理查询串；Game 开局异步读取当前玩家在本赛道榜内的个人最佳（HUD「--」表示暂无记录）。

多圈（2026-12-23）：启动页「圈数」下拉（`LAP_COUNT_OPTIONS = [1,3,5]`，存 `racing.lapCount`）经 `GameOptions.laps` 传入 Game；`updateRules` 中冲线后由 `isLapComplete(crossedLine, completedDistance, totalLength)` 判定本圈完成——未达总圈数时 `completeLap()` 记录纯圈时、重置 `completedDistance=0` 与 `lastS`（冲线点）继续；达到总圈数时以累计运行时钟 + 全部惩罚结算并按 `trackLeaderboardKey(meta, totalLaps)` 写入对应圈数分榜（`LeaderboardEntry` 带 `laps`/`bestLapMs`）。单圈键不变，旧榜迁移始终针对基础键；分享链接只带赛道身份、不携带圈数。

输入层（2026-12-24）：`Game.computeInput` 每帧把键盘（`keys`）、手柄（`navigator.getGamepads()` 第一个已连接手柄）与触屏（`src/ui/touchControls.ts` 虚拟按键）归一化为 `DriveIntent`，经 `mergeIntents` 按位或合并后交给 `resolveDriveInput(intent, state.forwardSpeed)`，输出原 `VehicleInput`（不改变物理与手感数值）。触屏按键仅 `maxTouchPoints > 0` 或 `pointer: coarse` 时显示，Pointer Events + `setPointerCapture` 支持多指同按；失焦/自动暂停调用 `touch.reset()` 清空按压状态；`Game.dispose` 移除触屏监听。手柄读取异常或无手柄时回退空意图。

赛道编辑器（2026-12-24）：`#/editor`（`src/pages/EditorPage.ts`，启动页「赛道编辑器」进入）在 2D 画布上编辑控制点（点击空白追加、拖动、右键或 Delete/Backspace 删除），实时显示控制点数、预计长度与校验状态；`src/track/editorTrack.ts` 提供 `defaultEditorControls`（取首个预设控制点作示例）、`sampleEditorCenterline`（Catmull-Rom 闭环 tension 0.6、约 1.2m 采样）、`planarLoopLength`、`validateEditorControls`（≥4 点、相邻控制点距离 ≥1m、面积 ≥100、长度 400~6000m、稀疏采样自交检测）。保存前用 `buildTrack` 预构建并 `disposeObject3D` 释放，写活动赛道与赛道库（`mode='editor'`、`glb: null`，仅平地管线）；`generateCenterlinePoints` 对 editor 抛错（不能按种子重建），GLB 导入导出保留 editor 模式，分享链接对 editor 返回不可用（提示改用 GLB 导出）；排行榜键 `custom:editor:<seed>:v<version>`。

## 量化指标（实测快照）

实测日期 2026-12-24（沙箱内 vite 子进程 spawn EPERM 属环境权限问题，提升权限后重跑通过）：

| 指标 | 数值 |
| --- | --- |
| 测试 | 17 个 spec、90 个用例全过（`pnpm test`）；`pnpm typecheck` 通过 |
| 源码/测试规模 | `src/` TS 文件 39 个共 5,457 行；`tests/` 18 个文件共 2,083 行（含 helpers） |
| 主入口包体 | `index-*.js` 73.90KB（gzip 25.54KB）；`vendor-three` 665.70KB（gzip 168.83KB）；`vendor-cannon` 99.04KB（gzip 28.67KB）；CSS 10.33KB（gzip 2.78KB） |
| 预设赛道 | 极光环道 1.8km（默认）/ 落日余晖 1.8km / 回旋花廊 1.4km |
| 车辆规格 | 1.7×1.2×3.6m、轮径 0.4m、整车单一碰撞盒、极速 200km/h |
| 满舵转弯半径 | 11.1m/s→6.5m；14.6→7.5m；16.6→8.2m（12m 路宽 90° 弯可达，回归见 `tests/crossing.spec.ts`） |
| 碰撞验收 | 55m/s 四工况穿透 0、垂直弹跳 ≤2.6m/s、无翻车（`tests/barrier-collision.spec.ts`） |
| 场景合批 | 简单赛道 Mesh 1,433→18、唯一几何 1,433→8；环境 14 个 InstancedMesh（2026-11-04 Node/Vitest 实测） |
| 护栏物理 | 简单赛道 Body 1,224→306、极光 1,000→250；每侧 4 段 compound，形状不变 |
| 物理 step（Node） | 简单 5.67→0.58ms；极光 2.17→0.31ms；复杂 12.83→5.55ms（地形基线 4.27ms） |
| 渲染 | ACES 曝光 0.85、2048 阴影图、0.088m 阴影纹素对齐；单方向光，像素比上限 2 |

部署：GitHub Actions（`.github/workflows/deploy.yml`）push 到 `master` 或手动触发，只跑 `pnpm typecheck` + `pnpm build` 后发布 GitHub Pages（不跑测试，2026-10-28 用户决定暂不加入，测试保持本地门禁）。

## 已知陷阱

- **静态体 AABB 不刷新（穿墙根因，2026-10-28 修复）**：静态护栏 Body 构造期 AABB 在原点，之后设置 `position`/`quaternion` 不会自动刷新；`SAPBroadphase` 按错误 `lowerBound` 排序并在 `checkBounds` 提前 `break`，护栏 pair 根本不进入 narrowphase，表现为第一次脱轨重生后直接穿墙、反复脱轨（发卡弯 12 秒 6 次、碰撞回调 0 次）。修复：护栏创建后与 `CarPhysics.addGround()` 均显式 `updateAABB()`；静态碰撞体设置 position/quaternion 后必须 `updateAABB()`（项目硬规则，见 `AGENTS.md`）。合批后：碰撞法线改用接触点（`contact.ri/rj`），出生点用每段 `barrierAabbs`。
- **物理子步不要全局加密到 120Hz**：会松油俯仰失稳；高速可靠性靠护栏碰撞盒纯向外加厚 1.2m（未接住的接触体下一步仍与护栏重叠、求解器持续修正）+ 回归测试盯最小场景。若真实轨道仍偶然穿墙，再评估“速度相关子步加密”（需把闭环控制改到子步内施加）。
- **自定义 ShaderMaterial 会绕过 three 色调映射链路**：改用顶点色 MeshBasicMaterial 规避（踩坑已记入讨论日志）。
- **cannon `wheel.engineForce` 跨帧残留**：四轮每帧都必须设置发动机力（含归零），否则旧力残留。
- **环境外观依赖 RNG 调用顺序**：改为 InstancedMesh 后逐项保留了 RNG 顺序，同 seed 外观不变；改装饰生成代码时不要重排随机调用。
- **小地图 X 镜像**：3D 追尾视角 +X 在屏幕左侧，小地图必须镜像 X 轴，否则左右相反；底图离屏缓存，每帧只画底图 + 车标。
