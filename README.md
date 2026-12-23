# 极速赛道 Racing

[![部署状态](https://img.shields.io/github/actions/workflow/status/monon98/racing-games/deploy.yml?branch=master)](https://github.com/monon98/racing-games/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![three.js](https://img.shields.io/badge/three.js-0.185-black)](https://threejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-7%20(strict)-3178c6)](https://www.typescriptlang.org/)

基于 [three.js](https://threejs.org/) 的代码生成赛车游戏：赛道与汽车全部由代码实时生成，支持简单/复杂两种赛道模式、1/3/5 圈计时排行榜、赛道分享链接、GLTF/GLB 导入导出、本地持久化与 GitHub Pages 部署。

**在线试玩**：<https://monon98.github.io/racing-games/>（push 到 `master` 后由 GitHub Actions 自动构建发布）

## 特性

- **三个页面**：启动页（设置、排行榜、赛道管理）+ 游戏页（HUD、小地图、暂停）+ 预览页（自由镜头查看赛道与赛车）。
- **预设赛道（默认）**：官方预设为代码内固定控制点布局（确定性、不随生成器版本漂移），现有三条——「极光环道」1.8km 平地环道（默认）、「落日余晖」1.8km 大半径高速环道 + 回旋弯、「回旋花廊」1.4km 双发卡回旋 + 直道；下拉可扩展多预设，另支持把本游戏导出的 `.glb` 放进 `public/presets/`（`index.json` 登记）作为「本地预设」。
- **自定义赛道**（1600~2600m 随机）：
  - 简单模式：随机控制点 + Catmull-Rom 光滑闭环，不突左突右、不自交。
  - 复杂模式（地形优先）：先随机生成 0~14m 起伏的高度图地形（强制双山丘、坡度钳制、中心线两侧约 24m 走廊找平保证轮距左右等高），再绘制 2D 闭环轨道并逐点采样地形高度。
- **代码生成汽车**：同一模型函数仅按颜色区分，轮子转向/滚动由物理驱动；轮距外扩、相机视角可清晰看到前轮。
- **物理**：cannon-es 四轮悬架车辆（整车单一碰撞盒）；四驱（前轴叠加 0.5 驱动力）；油门缓入、刹车偏置、抗 squat 前馈、空中角阻尼；速度敏感转向 + 梯形速度曲线跟踪器（软启动、换向恒速过零、零过冲），满舵 60km/h 级仍能走干净弧线过直角弯；翻车/脱轨/逆行/坠落重生并计入时间与距离惩罚。
- **音效**：WebAudio 纯合成（零音频素材）——引擎声随速度变调、碰撞闷响、漂移啸叫；HUD 静音按钮，偏好存 localStorage。
- **光影**：Game 与预览页共用渲染管线——ACES 色调映射、天空渐变穹顶、PMREM 环境反射、太阳阴影纹素对齐（移车零抖动）。
- **数据与赛道库**：IndexedDB 持久化单活动赛道、赛道库与按稳定赛道身份分存的排行榜（预设按 `presetId`，自定义/导入按 `模式+种子+版本`；切换/重新生成/导入均不清榜，自定义与导入赛道自动入库、最多 30 条可切回）；GLB 导出 / `.glb`、`.gltf` 导入；玩家名/颜色/模式与静音偏好存 localStorage。
- **分享与个人最佳**：启动页「复制分享链接」生成赛道链接（预设按 `presetId`，自定义/导入按模式+种子+版本），打开链接自动载入对应赛道；游戏 HUD 显示当前玩家名的个人最佳基准。
- **计时与结算**：开始前可选 1 / 3 / 5 圈（按赛道身份+圈数独立分榜，记录总用时与最快圈）；暂停/失焦/后台冻结计时并自动清键暂停；结算展示名次、新纪录/个人最佳与保存状态；本地存档不可用时启动页回退内置预设的临时赛道。
- **多端输入**：键盘 WASD/方向键、标准手柄（左摇杆/十字键转向，RT/A 加速，LT/B 刹车/倒车）、触屏虚拟按键（左下转向、右下刹车/油门，支持多指同按，触控设备自动显示）；三种输入统一映射到同一驾驶语义。
- **赛道编辑器**：`#/editor` 2D 画布手动编辑控制点（点击空白追加、拖动、右键或 Delete 删除），实时显示长度与校验（≥4 点、400~6000m、不自交），保存到赛道库并设为当前赛道；编辑器赛道走平地管线，可 GLB 导出/导入（不支持链接分享）。
- **部署**：内置 GitHub Pages 工作流。

## 技术栈

| 类别 | 选型 |
| --- | --- |
| 语言 | TypeScript 7（strict 模式） |
| 构建 | Vite 8（rolldown）· pnpm |
| 渲染 | three.js 0.185（ACES 色调映射、天空穹顶、PMREM 环境反射、纹素对齐阴影） |
| 物理 | cannon-es 0.20（RaycastVehicle 四轮悬架车辆） |
| 音效 | WebAudio 纯合成（零音频素材） |
| 存储 | IndexedDB（赛道包 + 赛道库 + 分赛道/圈数排行榜）· localStorage（玩家名/颜色/模式/圈数/静音） |
| 测试 | Vitest 4（17 个 spec、90 个用例） |
| 部署 | GitHub Actions → GitHub Pages |
| 许可证 | [MIT](LICENSE) |

## 规模快照（2026-12-24 实测）

| 指标 | 数值 |
| --- | --- |
| 源码 | `src/` 39 个 TS 文件、约 5,457 行 |
| 测试 | `tests/` 17 个 spec、90 个用例、约 2,083 行 |
| 预设赛道 | 3 条（极光环道 1.8km 默认 / 落日余晖 1.8km / 回旋花廊 1.4km） |
| 主入口包体 | 约 74KB（gzip 约 26KB）；three / cannon-es 各自独立 vendor 包缓存 |
| 文档 | `docs/` 共 6 篇（索引、需求规则、技术架构、进度、不足与改进、决策记录） |
| 提交 | 66 次（自 2026-08-11） |

## 快速开始

```bash
pnpm install
pnpm dev        # 开发服务器
pnpm typecheck  # 类型检查
pnpm test       # vitest 全量（15 个 spec、80 个用例）
pnpm build      # 生产构建到 dist/
pnpm preview    # 预览生产构建
```

> 本机 PowerShell 下 `npm.ps1` 被执行策略禁用；pnpm 写入全局配置目录时需授权执行。

## 脚本

| 命令 | 说明 |
| --- | --- |
| `pnpm dev` | 启动开发服务器 |
| `pnpm build` | 生产构建到 `dist/` |
| `pnpm preview` | 预览生产构建 |
| `pnpm typecheck` | TypeScript 类型检查（`tsc --noEmit`） |
| `pnpm test` | Vitest 全量测试（17 个 spec、90 个用例） |
| `pnpm test:track` / `test:physics` / `test:gltf` / `test:rules` | 按主题单独运行测试 |
| `pnpm test:watch` | Vitest 监听模式 |

## 操作方式

| 按键 | 功能 |
| --- | --- |
| W / ↑ | 加速 |
| S / ↓ | 刹车 / 倒车 |
| A / ← 、D / → | 左右转向 |
| 空格 | 暂停 / 继续 |
| 手柄 | 左摇杆 / 十字键左右转向 · RT / A / 十字键上加速 · LT / B / 十字键下刹车/倒车（摇杆死区 0.2） |
| 触屏 | 左下 ◀ ▶ 转向 · 右下 刹车 / 油门（多指可同时按；触控设备自动显示） |
| 赛道编辑器 | 点击空白追加控制点 · 拖动调整 · 右键 / Delete 删除 · 保存为当前赛道或保存并预览 |
| 返回首页按钮 | 回到启动页 |
| 预览页 | OrbitControls 自由镜头：拖动旋转 / 右键平移 / 滚轮缩放，「赛车 / 整个场景」快速切换 |

## 玩法

- 多圈计时赛：开始前可选 1 / 3 / 5 圈（默认 1 圈）；每圈冲线需完成本圈 70% 以上，完成一圈后重置进度继续，达到总圈数后以总用时（运行时钟 + 全部惩罚）写入「赛道身份 + 圈数」对应的排行榜（用时升序前 10），并记录最快纯圈时。
- 翻车（车身侧倾 >70° 持续 1s）、脱轨（偏离路面半宽 +1.2m 持续 0.4s）或坠落会重生到最近赛道点，并产生固定 +3s 时间惩罚与距离惩罚（每次至少 10m，回退更远按实际距离；均计入用时）。
- 转向能力随速度自然衰减（无“50km/h 限速墙”）；发动机限速 200km/h（下坡可超速）。
- 车头朝后且沿车头方向前进（>2m/s 持续 3s）触发“逆行中”警告并自动重生；倒车不误判。
- 排行榜按稳定赛道身份保留：切换预设、重新生成、从赛道库切回或导入都不会清除已有成绩；自定义与导入赛道自动保存到赛道库（最多 30 条）。
- 分享链接：启动页「复制分享链接」生成 `#/start?preset=<presetId>` 或 `#/start?mode=<simple|complex>&seed=<seed>&v=<version>`，打开链接自动载入对应赛道（支持 Pages 子路径；无法复制时弹出链接供手动复制）；HUD 显示当前玩家名的个人最佳基准。

## 赛道生成规则

- 预设（默认）：代码内固定控制点 + Catmull-Rom 闭环，缩放到预设目标长度（现有 1.8km ×2 + 1.4km 三条）；相同 presetId 必定生成完全相同轨道，随 GLB 导出可确定性重建。
- 简单/复杂（自定义）：随机点 + 光滑曲线，不要求直线，不突左突右，自交自动换种子重试；复杂为地形优先——高度图地形（0~14m 起伏、双山丘、坡度钳制、道路走廊找平保证轮距左右等高）→ 2D 闭环轨道逐点采样地形高度。
- 护栏：按局部宽度端点对齐，跨弯心自动拆短段，杜绝横穿；护栏高 = 车高 1.5 倍（1.8m），厚 0.8m，碰撞盒再向路外扩 1.2m 防穿墙。
- 碰撞：撞护栏立即沿接触法线回弹（0.35 × 冲击速度，最低 0.8m/s）并整体保留 80% 速度。
- 赛道宽 = 车宽 × 6（12m），弯道按曲率最多加宽 40%。

## 项目结构

```text
src/
  pages/        启动页 / 游戏页 / 预览页 / 赛道编辑器（hash 路由）
  track/        预设轨道数据、赛道生成、分享链接、GLTF/GLB 导入导出
  car/          汽车模型生成
  physics/      cannon-es 车辆与规则
  render/       共享光影管线（ACES/天空穹顶/环境贴图/纹素对齐阴影）
  audio/        WebAudio 合成音效
  ui/           HUD、小地图、触屏虚拟按键、启动页 3D 背景预览与预览页相机
  storage/      IndexedDB（活动赛道、赛道库、分赛道排行榜）、稳定赛道键与 localStorage
  game/         游戏主循环、运行时钟、输入层（键盘/手柄/触屏）、单圈进度、多圈规则（laps）、逆行判定与个人最佳
docs/           文档索引与维护约定 / 需求规则 / 技术架构 / 进度 / 不足与改进 / 决策记录
.agents/skills/racing-game-dev/   项目技能（agent 协作规范）
tests/          vitest 测试套件
```

## 部署到 GitHub Pages

1. 推送仓库到 GitHub（仓库名建议保持 `racing-games`）。
2. 仓库 Settings → Pages → Source 选择 **GitHub Actions**。
3. push 到 `master` 即自动构建发布（见 `.github/workflows/deploy.yml`），访问 `https://monon98.github.io/racing-games/`。

## 文档

- [文档索引与维护约定](docs/README.md)
- [需求梳理与现行规则](docs/requirements.md)
- [技术栈与架构](docs/tech-stack.md)
- [进度记录（已完成）](docs/progress.md)
- [不足与改进（未完成事项）](docs/shortcomings.md)
- [决策与修改记录](docs/discussion-log.md)

## 贡献

欢迎提交 Issue 与 Pull Request。

- 包管理一律使用 **pnpm**；依赖锁定为 three.js 与 cannon-es，未经讨论不要引入新依赖（尤其不要引入 UI 框架）。
- 提交/交付前必须通过 `pnpm typecheck`、`pnpm test` 与 `pnpm build`。
- 需求变化先更新 [docs/requirements.md](docs/requirements.md) 再改代码；里程碑完成后同步更新 [docs/progress.md](docs/progress.md)（已完成）与 [docs/shortcomings.md](docs/shortcomings.md)（未完成/不足），决策与问题追加到 [docs/discussion-log.md](docs/discussion-log.md)。文档分工见 [docs/README.md](docs/README.md)。
- 赛道/规则常量集中在 `src/config.ts`，车辆手感调参集中在 `src/physics/vehicle-tuning.ts`，改动前先查对应文件；数值类文档数字须先实测再写入并注明日期。

## 作者

[monon98](https://github.com/monon98)

## 许可

[MIT](LICENSE) © 2026 monon98
