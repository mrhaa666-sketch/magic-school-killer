# 项目档案：放学后决斗场（AFTER SCHOOL ARENA）

> 创建日期：2026-12-06

## 目标
- 做出一款手感扎实、玩法有趣、剧情好看的 2.5D 校园动漫风动作格斗游戏。
- 角色基于聊天群群友制作；先给朋友玩，后续有机会上架 Steam / bilibilitoys。

## 当前阶段
- **核心任务（2026-12-06）**：先补全角色，推进到完整可玩版本后再集中打磨。
- **已有系统**：本地/AI/WebSocket 联机对战、PVE 副本与 Boss/装备、剧情模式、双风格精灵资源管线。
- **已有角色**：`beisheng`、`tianxi`。
- **已定稿待做进代码的新角色（2026-12-06）**：
  - **泷泽 辰**：`brain/skills/character-design-balance/examples/takizawa-chen.md`
  - **琴吹 未夜**：`brain/skills/character-design-balance/examples/kotobuki-miya.md`

## 避坑与注意事项
- 数值与手感调好后严禁随意改动；新角色数值必须对齐既有基准（参考 `BASELINE_HP`、`FPS` 及现有角色帧数据与伤害结构），防止强度失衡。
- 改动代码保持最小范围，先跑 `npm run typecheck` 验证不破坏现有模块。

## 进展里程碑（2026-12-07 ~ 2026-12-08 追加）
- **2026-12-07**：完成「泷泽 辰（`chen`）」纯客户端特效、粒子系统（`stepChenParticles`）与动作张力（`enhanceChenPose`）重做，对标北笙；`npm run typecheck` 与 `npm run build` 通过。
- **2026-12-08**：工程已推送至公开 GitHub 仓库 https://github.com/mrhaa666-sketch/magic-school-killer （主分支 `main`），开启 GitHub Actions 自动部署 GitHub Pages，在线试玩地址 https://mrhaa666-sketch.github.io/magic-school-killer/ 实机验证可加载并进入战斗。
- **2026-12-08**：完成手机横屏与触控适配（commit `9b23650`，已推送至 `main`），在 `844×390` 尺寸实机通过标题页、大厅、选角、战斗四屏无裁切/无遮挡及触控进战斗验证。
