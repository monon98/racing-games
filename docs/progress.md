# 进度记录（已完成 / 未完成）

> 本文件是**已完成进度的唯一权威**：里程碑与已完成清单都在这里；未完成项/不足与改进统一见 [shortcomings.md](shortcomings.md)。文档分工与维护约定见 [README.md](README.md)。
> 每次里程碑或重大变更后更新本文件；浏览器人工验收 2026-10-28 起由用户决定跳过（见下方「已决定不做/已跳过」），需要时再执行。
> 下方已完成条目中的用例数、包体等数字是**当时批次的实测结果**（历史记录）；现行总数与包体以 [tech-stack.md](tech-stack.md) 量化指标为准。

## 统一待办（未完成）

> 全部未完成项、已知不足与改进方向统一登记在 [shortcomings.md](shortcomings.md)（标 `[未完成]`，按物理遗留/平台输入/玩法广度/音画/性能架构分组）；已决定不做/已跳过的状态登记也在该文件末节，决策依据见 [requirements.md](requirements.md)「已决定不做」。本文件只管已完成进度，不再重复登记待办。

## 已决定不做/已跳过

> 见 [shortcomings.md](shortcomings.md)「已决定不做/已跳过」节（状态登记）与 [requirements.md](requirements.md)「已决定不做」节（决策依据）。

## 里程碑（M0-M3，原 roadmap 并入）

### M0 规范与工程（已完成）
- [x] git 初始化、Vite + TS 脚手架、pnpm 固化（packageManager/.npmrc）
- [x] AGENTS.md 项目规则
- [x] 项目技能 `.agents/skills/racing-game-dev/`（SKILL.md + references + openai.yaml + 校验通过）
- [x] docs 四件套（requirements / tech-stack / progress / discussion-log；roadmap 与 known-issues、resume-highlights 三篇已于 2026-12-14 并入本文件与 discussion-log，见 docs/README.md）

### M1 最小可玩版（已完成）
- [x] 启动页：玩家名称、汽车颜色、赛道模式、开始游戏、排行榜、重新生成（清榜确认）、导入/导出
- [x] 赛道初始化自动生成（简单平面）并写入 IndexedDB；单活动赛道
- [x] 汽车代码生成 + 颜色；轮子转动（物理驱动）+ 前轮转向
- [x] cannon-es RaycastVehicle 车辆 + 护栏/地面碰撞
- [x] 翻车/脱轨/坠落检测 → 重生 + 时间/距离惩罚（计入用时）
- [x] 游戏页：追尾相机、速度/计时/惩罚 HUD、2D 俯视小地图、空格暂停、返回首页
- [x] 单圈计时冲线结算 → 排行榜写入
- [x] GLB 导出 / .glb、.gltf 导入（含赛道数据校验）

### M2 复杂赛道（已完成）
- [x] 地形优先：2D 高度图地形（值噪声 + 平滑插值 + 坡度钳制，0~14m、双山丘）→ 画 2D 闭环轨道 → 采样地形高度（坡度 ≤12%）
- [x] 复杂模式物理：整片地形 Trimesh + y=-30 兜底平面；道路/护栏/环境贴地
- [x] 脱轨/翻车/逆行判定适配 3D 起伏（基于最近中心线投影；防抬头相对地面法线）

### M3 打磨与可选（已完成）
- [x] 环境装饰（树/石头等，随机大小/材质）
- [x] 自动化测试（vitest，9 个 spec、60 个用例，可针对性运行；2026-12-14 实测刷新，原记录 59 个用例）
- [x] 音效（2026-10-25，WebAudio 纯合成 + 静音按钮）
- [x] 光影细化（2026-10-25，ACES/天空穹顶/PMREM 反射/纹素对齐阴影，两页共享管线）
- [x] 性能/包体优化（2026-10-25，vendor 分块：three/cannon 独立包，主入口 60KB，为 2026-11-04 合批后实测值，原记录 55KB）
- [x] 多文件 `.gltf + .bin` 导入：2026-10-28 用户决定移除（当前自产 `.glb` 单文件往返已满足需求；若以后接外部 DCC 资产，优先做文件夹/zip 导入）

### 反馈迭代（2026-10-25 ~ 10-27，已完成）
- [x] 驾驶手感包：油门缓入 / 刹车偏置 / 抗 squat 前馈 / 空中角阻尼
- [x] 高速碰撞加固：四场景最小场景回归（极速正撞/浅角蹭墙/接缝/边缘）
- [x] 转向顺滑：指数平滑改梯形速度曲线跟踪器（软启动、换向恒速过零、零过冲）
- [x] 光影与曝光：统一渲染管线，曝光按实驾反馈 1.05→0.85
- [x] 满舵十字路口可达性：干净满舵上限 50→60km/h，40/60km/h 级永久回归

### 后续待办（用户提出，均已处置）
- [x] 预设赛道路线：三条官方预设（极光环道 / 落日余晖 / 回旋花廊，2026-10-25）
- [x] 录像回放：2026-10-28 用户决定不做
- [x] 浏览器人工验收：2026-10-28 用户决定跳过（不阻塞交付）

## 已完成（按批次）

- [x] 需求梳理（`docs/requirements.md`，10 条原始需求映射 + 补充规则）
  - [x] 轨道预设制（2026-10-22）：默认官方预设轨道（固定控制点、确定性），随机生成归档为自定义模式；首发预设「极光环道」（约 1.8km 平地环道，16 控制点）；`presetId` 随 GLB 往返；新增预设只需扩 `PRESET_TRACKS`
- [x] 本地文件预设取消（2026-10-22）：按要求移除「本地文件预设」按钮与 IndexedDB `presets` store（DB v3 删除），本地预设改为代码文件定义（`PRESET_TRACKS` / editor 维护），不对外提供导入入口；预设下拉仅内置列表
- [x] 车辆操纵体验重做（2026-10-23）：速度敏感转向曲线（0.65→0.12 rad，随速度二次衰减）、移除 50km/h 过弯限速墙、转向回正 3→5.5/s、侧滑抑制加侧偏角门槛（漂移/甩尾不被强拉回）、防抬头 PD 修复前轮高速离地根因（阈值 0.03 折中）、抓地改前后差异化动态值（前 10 后 3.2）、漂移判定改侧偏角模型；36 用例全过
- [x] 本地 GLB 预设改为 public 目录方案（2026-10-22）：`public/presets/` + `index.json` 清单，运行时读取；预设下拉出现「本地预设 · <文件名>」，选中重新生成即激活（新 id 清榜、固定 seed）；目录可为空；新增 `localPresets.ts` 与 `importTrackFromUrl`、ID 派生测试（36 用例）
- [x] 预设模式即时生效（2026-10-22）：预设布局固定，**预设模式去掉「重新生成赛道」按钮**（仅自定义模式显示）；预设下拉选中 / 切到预设模式即生效（清榜前确认，取消则回退选择），自定义模式保留重新生成按钮
- [x] 技术栈分析与决策（`docs/tech-stack.md`：Vite 8 + TS 7 strict + three + cannon-es + 原生 IndexedDB + pnpm）
- [x] M0 规范与工程
  - [x] git 初始化；pnpm 固化（`packageManager` + `.npmrc`）
  - [x] `AGENTS.md` 项目规则
  - [x] 项目技能 `.agents/skills/racing-game-dev/`（SKILL.md + 3 份 references + agents/openai.yaml，`quick_validate.py` 通过）
  - [x] docs 四件套（requirements / tech-stack / progress / discussion-log；原 roadmap 已于 2026-12-14 并入本文件里程碑节）
- [x] M1 最小可玩版（全部功能项，见本文件「里程碑」M1 节）
- [x] M2 复杂赛道（地形优先：2D 高度图地形 + 2D 闭环轨道 + 整片地形 Trimesh 物理）
- [x] 对话决策记录文档 `docs/discussion-log.md`（后续决策/问题/修改方式持续追加）
- [x] Bug 修复：开局即掉落（Plane 默认法线为竖直面，已旋转为水平）；vitest 新增“车辆不下坠”回归断言
- [x] Bug 修复：轮子消失（轮子改场景直属 + 物理世界变换）、前轮不触地导致转向无效（静态地面旋转后补 `updateAABB()`）、倒车（油门力取反）、滑行过长（阻尼 + 发动机制动）
- [x] 赛道加宽至 5 倍车宽（10m）；轮距外扩 + 相机降低使前轮在视野中可见
- [x] 赛车模型优化（车身降低、更流线，相机 2.65m/7.6m 清晰看到前轮转向）；赛道再加宽至 6 倍车宽（12m）且弯道按曲率最多加宽 40%
- [x] Bug 修复：左右键反向（键位映射翻转）；倒车限速限加速（0.35 倍力 + 8m/s 上限）；高速松油前翻（降重心、加硬悬架、减轻发动机制动，复测俯仰峰值 2.4°）
- [x] Bug 修复：弯道脱轨无碰撞（护栏加厚 0.55m + 段重叠防穿透、脱轨判定收紧 0.5m/0.4s、撞护栏镜头震动+红闪反馈）；到终点不结束（冲线判断顺序错误，提取 `updateLapProgress` 纯函数修复）
- [x] 手感调整：倒车加速度调大（0.35→0.5 倍力）；高速急刹不再前翻（刹车力 170→70、角阻尼 0.7、压缩阻尼 9.5，复测俯仰峰值 10.9°）
- [x] Bug 修复：复活下落/按住前进后翻（出生高度 1.1m + 防抬头 80ms 延时）、加速超 80 后翻、满舵不转向+车身震动（舵角 0.65、转向 7/s、缓慢回中）、松开左右键侧滑（水平侧滑抑制）
- [x] 手感调整：0-100km/h 约 2.5s（发动机力 3500、线性阻尼 0.12）、发动机限速 200km/h（下坡允许超速）、轮子放大 0.45、车身落位轮顶、护栏 1.05m 按路面边缘对齐
- [x] 小地图镜像修复（X 轴与 3D 视角一致）；启动页赛道/赛车改为全屏 3D 背景预览（颜色实时同步）
- [x] 赛道生成规则重做：简单=多边形圆角（保底长直线、光滑圆弧）；复杂=布局多样（八字/多边形）+ 弯道平台不倾斜 + 直道短坡（水平差、可连续、无断崖）；长度 1200~2200m 随机
- [x] 生成器从零重做（1C2A3A4B）：简单=随机点 Catmull-Rom 光滑闭环（不要求直线、不突左突右）；复杂=随机有机八字/lemniscate（非圆环）+ 海拔区段（弯道平台、段界短坡、重叠强制高度差、无断崖）；长度 1600~2600m
- [x] 转向限速 50km/h；复活/出生安全落点（不与护栏重叠，护栏碰撞不再失效）
- [x] 高速上坡不飞起：质量 550→750、悬架阻尼加强、空中上升速度钳制 3.5m/s（实测 0.02m/s）、发动机制动 50
- [x] 转向幅度加大（0.8 rad）；首页赛道模式移到“当前赛道”卡片（生成时生效、去掉括号提示）；卡片半透明
- [x] GitHub Pages 部署配置（workflow + 动态 base + .nojekyll），已验证本地与 `/racing-games/` 两种路径构建
- [x] 复杂赛道重做：随机 M×N 高度矩阵（2/4/6 行 × N 列）+ 可行驶斜坡（相邻格高差 ≤1m、坡度 ≤9%、交叉净空 ≥2m）
- [x] 测试迁移 vitest（`tests/game.spec.ts`，`pnpm test`）；移除 idb（原生 IndexedDB 包装）
- [x] 逆行检测：反方向行驶 >2m/s 显示“逆行中”警告，持续 3s 自动重生并计惩罚
- [x] 0-100km/h 提速至约 2s（发动机力 4300 + 俯仰限功/角速度阻尼）；阴影相机跟随车辆消除抖动
- [x] 环境随机大小：树/石头多套材质、随机尺寸与朝向（`src/track/environment.ts`）
- [x] 满舵+油门抖动 → 漂移失控：第二次抖动进入侧滑（frictionSlip 3.2→2.4）、HUD 提示、松开转向恢复；含回归测试
- [x] 复杂赛道生成卡死修复：随机 M×N 高度矩阵 + 哈密顿路径（`4dd9a9e`），不再考虑交叉轨道
- [x] 逆行判定改为“车头朝后 + 向前开”：倒车不再误判逆行（`isWrongWay` 纯函数 + 单元断言）
- [x] 滑行手感：松油门缓慢滑行（阻尼 0.05 + 滑行制动 4），带转向/按后退快速降速；转向限速改主动制动
- [x] 倒车+转向最高倒车速度先按 10 km/h 实现，后按用户确认改为 10 m/s（四轮动力 + 绝对速度钳制；直线倒车仍 8 m/s）+ 回归测试
- [x] 复杂赛道“地形优先”重做：2D 高度图地形（值噪声 + 坡度钳制 + 强制山丘）→ 画 2D 闭环轨道 → 采样地形高度；地面/护栏/环境全部贴地；删除哈密顿路径
- [x] 重新生成赛道确认改为自定义对话框（支持 Enter/Esc/点背景取消）
- [x] 护栏加宽加高（0.8m / 1.54m），底盘与车身同宽 + 四轮碰撞盒，整车纳入碰撞判定
- [x] 测试拆分：track/physics/gltf/rules 四个 spec + helpers，新增 `pnpm test:*` 针对性运行
- [x] 复杂赛道道路不再露绿：贴地路面抬高 0.05m
- [x] 复杂赛道起伏增强：地形 0~14m + 双山丘 + 坡度 10%（空中方案后续改为纯重力下落，见下条）
- [x] 赛道/赛车自由镜头预览页（`#/preview`，OrbitControls），首页添加入口
- [x] 飞车纯重力下落：移除人工下压力/部分离地钳制，仅四轮全离地限 2m/s 防极端弹射
- [x] 默认玩家名：玩家 + 5 位随机字母数字（空名/无存档自动生成）
- [x] 首页展示来源链接（代码仓库）github.com/monon98/racing-games
- [x] 预览页新增“赛车 / 整个场景”快速视角切换按钮（`setView`）
- [x] 首页背景预览定位为赛车视角（以车为中心、近景取景）
- [x] 倒车松开后快速归零（与前进缓慢滑行不同）+ 回归测试
- [x] 预览初始镜头从车头方向观察；起始线抬高避免被路面遮挡
- [x] “赛道 / 赛车预览”按钮移到“当前赛道”面板（背景预览保持全屏）
- [x] 陡坡爬坡修复：防抬头俯仰改为相对地面法线，后轮不再离地/后溜/翻车 + 爬坡回归测试
- [x] 预览轮子贴地：静态预览把轮子放到地面高度，不再“四轮朝天”
- [x] 陡坡后溜翻车修复：确认是侧坡致单侧轮胎离地；道路走廊找平（±12m）保证轮距左右等高 + 回归断言
- [x] 工程验证：`pnpm typecheck`、`pnpm test`（vitest：赛道生成/物理/GLB 往返/规则）、`pnpm build` 全部通过
- [x] 碰撞手感：撞护栏立即回弹（0.35×法向冲击、最低 0.8m/s）+ 整体保留 80% 速度；低于 1.2m/s 贴墙接触不回弹防抖
- [x] 整车缩小与单一碰撞盒：车 2.0×1.4×4.2 → 1.7×1.2×3.6m（轮径 0.45→0.4），删除 4 个轮位碰撞盒改为整车单一 Box；赛道基础宽保持 12m（`ROAD_WIDTH_MULTIPLIER = 12/1.7`），护栏高随车高 1.32m；`CHASSIS_SPAWN_HEIGHT` 1.1→1.05
- [x] 爬坡测试断言适配小车：固定 1s 快照改为爬坡启动段（前 50 帧）≥3 轮着地占比 ≥70%（小车更早冲出最陡段进入过脊弹跳）
- [x] 操纵修复：油门+满舵侧翻 / S 变向迟钝（2026-10-23 用户实机反馈）
  - 前轴抓地 10（≈2.8g 超倾翻阈 1.8g）→ 5（≈1.4g）；rollInfluence 0.08→0.05
  - 角阻尼 1.0（每步清零角速度、旋转动力学失真）→ 0.75（真实感，斜坡稳定）
  - 打角/回正速率随速度自适应（+8×t，45m/s 时 15/13.5 per s，松手甩尾根因之一）
  - 新增接地滚转稳定器（up.y<0.97 时沿车头轴反侧倾力矩，空中不介入）
  - 防抬头 PD 改带符号 `asin(forward·normal)` + 空中加强版上限 48000（坡顶弹射后空翻根因）
  - 回归测试：满油门+满舵转圈不翻车、行进 S 变向横摆反向（双模式带护栏）；40 用例全过
- [x] 四轮驱动（2026-10-23 用户要求）：前轴每轮叠加 `force × FRONT_DRIVE_RATIO`（0.5，前轴总驱动 ≈ 后轴一半），前轮接地时生效、悬空时自然回退纯后驱（直线 0-100/极速几乎不变，起步/出弯/爬坡更有力）；四轮每帧都设置发动机力（修掉 cannon `wheel.engineForce` 跨帧残留的潜在 bug）；倒车+转向保持四轮满力行为；新增四驱回归测试，42 用例全过
- [x] 驾驶手感包（2026-10-25，用户选定六项中的批 1）：油门缓入（14/s 指数平滑）、刹车偏置（前 0.6/后 1.4）、抗 squat 前馈反扭矩（0.45×总驱动力 + <30m/s 门 + 12000 上限，直行全油门前轮接地率 17%→58%）、空中角速度阻尼（1.2/s）；新增前轮贴地回归测试，44 用例全过
- [x] 高速碰撞加固（2026-10-25，known-issues #1 批 2）：最小场景实测四工况（极速正撞/浅角蹭墙/接缝/边缘）基线全接住并由 `tests/barrier-collision.spec.ts` 固化；护栏碰撞盒向路外加厚 0.8m（前内侧面不变）；子步保持 1/60；known-issues #1 下调为"大幅缓解"；46 用例全过
- [x] 浏览器人工验收：2026-10-28 用户决定跳过（不阻塞交付；保留 `pnpm dev` 自测能力，后续需要时再执行）
- [x] 光影细化（2026-10-25 用户追加，M3 项之一）：共享渲染管线 `src/render/lighting.ts`（Game 与 TrackPreview 一致）——ACES 色管 + 曝光（见下验收反馈批调至 0.85）、天空渐变穹顶（雾色=地平线色）、PMREM 环境贴图（车金属反射，environmentIntensity 0.5）、太阳纹素对齐跟随（焦点按 0.088m 纹素网格吸附，根治移车阴影抖动）+ bias/normalBias、起始线补 receiveShadow；新增 lighting.spec 2 用例（纹素整数步进/偏移保持/幂等/视锥切换、穹顶材质断言）
- [x] 满舵十字路口可达性（2026-10-26 用户反馈"最大转角需要能正常过十字路口"）：满舵稳态半径实测建档（11.1m/s→6.5m、14.6→7.5m、16.6→8.2m；调参前 15m/s+ 即陀螺式自转）；三处调优——`maxSteerAt` 幂 1.7 衰减（低速 ~+7%、中速 ~+18%，端点不变）、`GRIP_FRONT_SLIDING` 3.3→3.8（深弯欠转）、`GRIP_REAR` 3.2→3.5（压自转，干净满舵上限 14.6→16.6 m/s）；新增 crossing.spec 2 用例（40/60km/h 级半径+自转率+不打翻）；56 用例全绿
- [x] 验收反馈批（2026-10-25 转向顺滑 + 曝光）：①曝光 1.05→0.85（用户反馈偏亮，全局明暗单旋钮）；②转向顺滑（用户反馈"左右向控制不够顺滑"）——指数平滑改梯形速度曲线跟踪器（角加速度受限软启动 ~0.005 rad/帧、匀速中段、√(2a·d) 二次制动零过冲、换向过零恒速不发黏、reset 清速度态），新增 steer-feel.spec 2 用例（软启动/步长上界/到锁帧数/单调过零/回正无尾）；54 用例全绿
- [x] 音效停止与静音按钮居中（2026-10-28 用户验收反馈）：①终点结算后引擎/漂移循环音残留——根因是 `setPaused(true)` 只置标志，真正推增益的 `update()` 在结算/暂停后不再执行；改为暂停时立即把 `engineGain`/`driftGain` 以 0.06s 时间常数推向 0，恢复交给下一帧 `update()` 自然淡入（暂停与终点共用）；②🔊/🔇 图标不居中——`.btn` 的 `inline-block + padding:10px 16px` 在 44px 定宽内只剩 12px 内容区，`.hud-audio` 改 `inline-flex` 居中、`padding:0`、`line-height:1`、44×42；dev server 实测 `display:flex / align-items:center / justify-content:center / padding:0`；56 用例全绿
- [x] 距罚下限（2026-10-28 用户确认）：单次重生距离惩罚至少 **10m**（`MIN_DISTANCE_PENALTY_M`），实际回退超过 10m 按实际距离累加、不封顶；抽纯函数 `respawnDistancePenaltyM` + rules.spec 回归；59 用例全绿
- [x] 护栏加高 + 判定加宽 + 出轨后碰撞失效修复（2026-10-28 用户反馈）：①护栏 1.32 → **1.8m**（`BARRIER_HEIGHT_FACTOR` 1.1 → 1.5，防高速/坡顶越过）；②脱轨判定余量 0.5 → **1.2m**（`OFFTRACK_MARGIN`，视觉/UI 轨道宽仍按 12m 基础宽 + 弯道最多 40%）；③定位并修复“出轨一次后车与护栏碰撞失效、反复出轨”——静态护栏 Body 构造期 AABB 固定在原点，之后设置 `position`/`quaternion` 不会自动刷新，`SAPBroadphase` 按错误 lowerBound 排序并在 `checkBounds` 提前 break，漏掉碰撞对；护栏创建后 `updateAABB()`，`CarPhysics.addGround()` 防御性刷新；④碰撞盒半厚改为 `t/2 + extra/2`（旧公式使内侧面侵入路面 0.35m，与注释相反），`BARRIER_COLLIDER_DEPTH_EXTRA` 0.8 → 1.2 且纯向外扩展；⑤`reset()` 清零 `steerCurrent`/`steerVel`、刷新底盘 AABB，出生朝向改用实际安全出生点切线；永久回归：三预设护栏 AABB 角点校验 + 发卡弯“出轨→重生→满舵 3s”不再重复脱轨；58 用例全绿
- [x] 性能与架构优化（2026-11-04）：①护栏视觉 1000~1268 个 Mesh → **1 个 InstancedMesh**（单位盒 + 每实例 TRS）；②环境树/石 164~211 个 Mesh → **14 个 InstancedMesh**（4 份基础几何 × 材质分组，RNG 顺序不变）；③护栏物理按左右侧每 4 段合并为 compound 静态体（1000~1268 Body → **250~319 Body**，每段 Box 形状/位置/朝向完全不变）；④碰撞法线改用接触点（适配 compound），出生点改用每段细粒度 `barrierAabbs`；⑤小地图静态底图缓存（每帧只 drawImage + 车标）；⑥新增 `src/physics/vehicle-tuning.ts`，集中车辆调参常量与内联数值（纯维护性重构，数值不变）。Node/Vitest 实测：简单赛道物理 5.67→**0.58ms/step**、极光 2.17→**0.31ms/step**、复杂 12.83→**5.55ms/step**（复杂地形基线 4.27ms）；简单赛道构建 117→**47ms**；GLB 简单 2.98→**0.28MB**、复杂 3.42→**0.63MB**；场景 Mesh 1433→**18**、唯一几何 1433→**8**。LOD 暂缓（当前总三角形 <40k，等内容量上来再做）。60 用例全绿。
- [x] 文档盘点与简历物料（2026-10-27）：README/roadmap/tech-stack 事实校准（三预设、8 spec 56 用例、移除 50km/h 限速旧描述、补音效/光影/渲染结构、文档索引补 known-issues）；新增 `docs/resume-highlights.md`（简历要点 9 条 + 量化数据表 + 不足记录 + 面试讲述建议）；`known-issues.md` 增补 #5「工程与体验层面的不足」盘点（人工验收未闭环/无移动端/CI 未跑测试/玩法广度/音画简化/物理近似/性能架构）
- [x] M3 打磨与可选：全部完成（音效 2026-10-25：WebAudio 纯合成引擎/碰撞/漂移声 + 静音按钮；代码分割 2026-10-25：three/cannon 独立 vendor 包，主入口 55KB；光影细化 2026-10-25；环境装饰与 vitest 已完成；多文件 `.gltf+.bin` 导入 2026-10-28 用户决定移除——当前自产 `.glb` 单文件往返已满足需求）
- [x] 新增更多预设赛道（2026-10-25 批 5 完成）：`PRESET_TRACKS` 现为三条——「极光环道」（默认）+ 新增「落日余晖」`sunfall-sweep`（大半径高速环道+左侧回旋弯，1800m）与「回旋花廊」`windmill-corridor`（双发卡回旋+底部直道，1400m）；首页下拉数据驱动自动出现；新增 registry 与逐预设确定性/平滑/间距/可驾驶回归测试（track.spec 11 用例）
- [x] 预设赛道浏览器人工验收：随 2026-10-28 人工验收整体跳过
- [x] 录像回放：2026-10-28 用户决定不做
- [x] 文档整理（2026-12-14）：docs 由 7 篇收敛——新建 `docs/README.md` 总索引与维护约定；`roadmap.md` 并入本文件「里程碑」节；`known-issues.md` 并入 `tech-stack.md`「已知陷阱」节与新建的 `shortcomings.md`（不足与改进）；`resume-highlights.md` 并入 `discussion-log.md` 尾部附录；`requirements.md`/`tech-stack.md` 按源码实测刷新数字（60 用例、主入口 60.21KB、TS 29 文件 4,131 行、坡度钳制 12%）；删除三篇原文件并同步修正根 README 索引与分支名（master）。
- [x] 不足与改进单列（2026-12-14）：新建 `docs/shortcomings.md`，全部 `[未完成]` 项、已知不足/改进方向与「已决定不做/已跳过」状态登记统一收敛于此（按物理遗留/平台输入/玩法广度/音画/性能架构/工程维护分组）；本文件「统一待办」节改为指针，docs 现共 6 篇。
- [x] 第一批 P0 体验稳定性优化（2026-12-23）：①单圈计时改用运行时钟（`src/game/raceClock.ts`，暂停/结算/失焦冻结、帧卡顿与物理同步放慢、首帧 dt=0）；②失焦/后台自动暂停并清空按键，空格暂停/恢复统一入口同步遮罩与音频；③结算等待排行榜写入后展示名次、新纪录/首个成绩/个人最佳/保存失败（`src/storage/leaderboard.ts` 的 `mergeLeaderboard` 纯函数）；④启动页本地存档不可用时回退内置首个预设的内存临时赛道（不写库），切换/导入写库失败保留当前赛道并回退下拉；⑤`src/render/dispose.ts` 释放场景几何/材质/贴图（Game 与 TrackPreview 共用，切赛道/换色/销毁不再泄漏）；⑥新增 `tests/race-clock.spec.ts`、`tests/leaderboard.spec.ts`、`tests/dispose.spec.ts`，`pnpm typecheck`、`pnpm test`（12 spec / 69 用例）、`pnpm build` 全绿。
- [x] 第二批 P1 分赛道排行榜与赛道库（2026-12-23）：①新增 `src/storage/trackKey.ts` 稳定赛道键（预设 `preset:<presetId>`、自定义/导入 `custom:<mode>:<seed>:v<version>`），排行榜不再随切换/重新生成/导入清除，`Game` 结算写入稳定键；②IndexedDB v4 新增 `library` store，自定义/导入非预设赛道自动入库（`saveLibraryTrack`/`listLibraryTracks`，上限 `TRACK_LIBRARY_SIZE=30`、按最近保存淘汰、不重复存 GLB），启动页新增「赛道库」下拉切回；③旧版按随机 `meta.id` 存的活动榜通过 `migrateLeaderboard` 合并迁移到稳定键；④`replaceActiveTrack` 不再删旧榜，预设切换即时生效不再清榜确认，重新生成确认文案改为保留旧赛道；⑤新增 `tests/track-key.spec.ts`，`pnpm typecheck`、`pnpm test`（13 spec / 72 用例）、`pnpm build` 全绿。
- [x] 第三批 P1 分享链接与个人最佳基准（2026-12-23）：①新增 `src/track/share.ts`（`buildShareQuery`/`parseShareQuery`/`buildShareUrl`），预设按 `preset=<presetId>`、自定义/导入按 `mode+seed+v` 生成分享链接，启动页新增「复制分享链接」（剪贴板不可用时弹窗手动复制）并在打开 `#/start?...` 时自动按身份载入、清理查询串（版本不一致/预设不可用/参数非法仅提示）；②Game 开局异步读取当前玩家在赛道榜内的个人最佳（`pickPersonalBestMs`，旧 id 榜先迁移），HUD 左上显示「个人最佳」；③新增 `tests/share.spec.ts` 并扩充 leaderboard 用例，`pnpm typecheck`、`pnpm test`（14 spec / 76 用例）、`pnpm build` 全绿。
- [x] 第四批 P1 多圈模式（2026-12-23）：①新增 `src/game/laps.ts`（`LAP_COMPLETION_RATIO=0.7`、`isLapComplete`、`lapDurationMs`、`bestLapMs` 纯函数）；启动页新增「圈数」下拉（1/3/5，`LAP_COUNT_OPTIONS`，默认 1，存 `racing.lapCount`），经 `GameOptions.laps` 传入 Game；②Game 每圈冲线成功后重置本圈进度继续，达到总圈数才结算；运行时钟跨圈累计，总用时 = 运行时钟 + 全部惩罚，另记录各圈最快纯圈时；③排行榜按 `trackLeaderboardKey(meta, laps)` 分榜（1 圈沿用旧键、多圈追加 `:lapsN`），`LeaderboardEntry` 记录可选 `laps`/`bestLapMs`；HUD 多圈时显示「圈数 x/N」「最快圈」，结算标题与成绩行显示圈数/最快圈；分享链接不携带圈数；④新增 `tests/laps.spec.ts` 并扩充 `tests/track-key.spec.ts`，`pnpm typecheck`、`pnpm test`（15 spec / 80 用例）、`pnpm build` 全绿。
- [x] 第五批 P1 输入层：键盘 + 手柄 + 触屏（2026-12-24）：①新增 `src/game/input.ts`：键盘/手柄/触屏统一归一化为 `DriveIntent`，`resolveDriveInput` 保留既有语义（前进优先；后退速度 >1m/s 为刹车否则 -0.55 倒车；左转 +1），`mergeIntents` 支持多输入源叠加；②标准 Gamepad 映射（左摇杆带 0.2 死区、十字键、RT/LT、A/B）；③新增 `src/ui/touchControls.ts`：触屏虚拟按键（◀ ▶ / 刹车 / 油门，Pointer Events + pointerCapture 支持多指），仅触控设备显示，桌面隐藏；失焦/暂停清空触屏状态；④`Game.computeInput` 接入三源输入，`Game.dispose` 释放触屏监听；⑤补充 `styles.css` 触屏按键与移动端响应式布局（隐藏桌面提示、缩小小地图/HUD、启动页窄屏适配）；⑥新增 `tests/input.spec.ts`（7 用例），`pnpm typecheck`、`pnpm test`（16 spec / 87 用例）、`pnpm build` 全绿。
- [x] 第六批 P2 赛道编辑器（2026-12-24）：①新增 `src/track/editorTrack.ts` 纯函数（`defaultEditorControls` 取首个预设控制点、`sampleEditorCenterline` Catmull-Rom 闭环约 1.2m 采样、`planarLoopLength`、`validateEditorControls` 校验点数/相邻距离/面积/400~6000m 长度/自交）；②新增 `#/editor` 页面 `src/pages/EditorPage.ts`（2D 画布网格与路面示意、点击追加/拖动/右键或 Delete 删除控制点、状态与预计长度实时显示、保存为当前赛道/保存并预览；保存前 `buildTrack` 预构建并释放几何，写入活动赛道与赛道库）；③`TrackMode` 增加 `editor`，`generateCenterlinePoints` 对编辑器赛道抛错（只能使用保存的中心线），GLB 导入导出保留 editor 模式，分享链接对编辑器赛道返回不可用（提示改用 GLB 导出）；④启动页新增「赛道编辑器」入口，赛道库/信息栏/描述兼容编辑器赛道；⑤新增 `tests/editor-track.spec.ts`（3 用例）并补充 share 用例，`pnpm typecheck`、`pnpm test`（17 spec / 90 用例）、`pnpm build` 全绿。

## 环境备注
- PowerShell 下 `npm.ps1` 被执行策略禁用；pnpm 写入 `AppData\Local\pnpm` 全局配置目录需授权执行。
- 本机未安装可用浏览器（Chrome/Edge/Playwright），浏览器验证需人工进行。
