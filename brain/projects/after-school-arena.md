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
