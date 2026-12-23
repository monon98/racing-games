# 文档索引与维护约定

> 本目录只保留 6 篇文档，同一主题只在一处写权威内容，其余地方只放指针，不复制数值。
> 整理日期：2026-12-14（基于 git `e22de88` 之后的源码实测）。2026-12-14 之前三篇文档的内容已迁入下表对应位置：`roadmap.md` → [progress.md](progress.md)「里程碑」节；`known-issues.md` → [shortcomings.md](shortcomings.md)（未完成项与不足）与 [tech-stack.md](tech-stack.md)「已知陷阱」节；`resume-highlights.md` → [discussion-log.md](discussion-log.md) 尾部附录（简历要点与面试故事）。

## 文档地图（唯一权威分工）

| 文档 | 管什么（权威） | 什么时候更新 |
| --- | --- | --- |
| [requirements.md](requirements.md) | 原始需求映射、现行比赛/车辆/赛道规则、已决定不做的范围 | 需求或规则变化时，先改此文件再改代码 |
| [tech-stack.md](tech-stack.md) | 技术选型、架构与模块地图、关键流程图、量化指标、已知陷阱 | 技术/架构变化，或实测数字变化时 |
| [progress.md](progress.md) | 里程碑与已完成清单（只管已完成进度） | 每个里程碑完成或状态变化时 |
| [shortcomings.md](shortcomings.md) | 全部未完成项、已知不足与改进方向、已决定不做的状态登记 | 发现问题/立项/关闭一项时 |
| [discussion-log.md](discussion-log.md) | 按日期追加的历史决策与修改记录（过程档案） | 对话中确认决策/发现问题/修改方式时追加一节 |
| 本文件（README.md） | 索引、维护约定、流程图索引 | 文档结构变化时 |

## 阅读顺序

1. 先读本文件了解分工；2. 改规则/玩法读 [requirements.md](requirements.md)；3. 改代码实现读 [tech-stack.md](tech-stack.md)；4. 查已完成进度读 [progress.md](progress.md)、查未完成与不足读 [shortcomings.md](shortcomings.md)；5. 追溯“为什么”读 [discussion-log.md](discussion-log.md)。

## 事实来源（冲突时以源码为准）

| 事实 | 唯一来源 |
| --- | --- |
| 赛道/规则常量（车尺寸、路宽、护栏、惩罚阈值、排行榜上限） | `src/config.ts` |
| 车辆手感/物理调参（转向、抓地、驱动、碰撞回弹） | `src/physics/vehicle-tuning.ts` |
| 预设赛道数据与长度 | `src/track/presets.ts` |
| 依赖版本、脚本命令 | `package.json` |
| 测试数量与通过状态、包体大小 | 实测 `pnpm test` / `pnpm build` 输出（见 [tech-stack.md](tech-stack.md) 量化指标，须注明实测日期） |
| CI 行为 | `.github/workflows/deploy.yml` |

## 维护约定

- **一处权威**：数值与规则只写在上表归属文档里；其他文档引用时写“见 X”，不复制数字（避免多处漂移）。`discussion-log.md` 中的历史数字是过程记录，属例外，但不得当作现行值引用。
- **先测后写**：测试数、包体、性能等量化数字必须来自当次实测命令输出，并注明日期；不凭记忆抄旧值。
- **状态三分类**：进度只用三种状态——已完成（正常清单，进 [progress.md](progress.md)）、`[未完成]`（真待办与不足/改进，只进 [shortcomings.md](shortcomings.md)）、已决定不做/已跳过（在 [shortcomings.md](shortcomings.md) 末节登记状态、依据在 [requirements.md](requirements.md)，不冒充待办）。已关闭的问题要写明决定日期与依据，不静默删除。
- **历史不回写**：[discussion-log.md](discussion-log.md) 只追加、不改写既有条目；后来被取代的中间值保留原样并在该文件头部声明“以现行文档为准”。
- **需求先行**：需求变化先更新 [requirements.md](requirements.md)，再改代码（见 `AGENTS.md`）。
- **删除门槛**：文档合并/删除前，须确认被删内容的每个要点已迁入目标文档或 [discussion-log.md](discussion-log.md) 归档，并跑引用检查（全仓 grep 无指向已删文件的链接文字）。

## 流程图索引

| 流程 | 位置 |
| --- | --- |
| 单圈比赛与重生惩罚 | [requirements.md](requirements.md)「单圈与重生流程」 |
| 系统架构（页面→游戏→物理/渲染/存储） | [tech-stack.md](tech-stack.md)「系统架构」 |
| 赛道来源与生成管线 | [tech-stack.md](tech-stack.md)「赛道生成」 |
| GLB 导出/导入往返 | [tech-stack.md](tech-stack.md)「GLB 往返」 |
| 物理步进与碰撞判定 | [tech-stack.md](tech-stack.md)「物理步进」 |
| 存储：单活动赛道、赛道库与分赛道榜 | [tech-stack.md](tech-stack.md)「存储」 |
