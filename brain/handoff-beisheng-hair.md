# handoff-beisheng-hair.md — 重绘「南城 北笙」发型交接单

> 生成日期：2026-12-07

## 1. 任务目标
- 精细重绘 **南城 北笙（`beisheng`）** 在游戏中的发型渲染，解决目前发型不够精细的问题。
- 贴合 `brain/taste.md`：现代二次元动漫质感（分层发束、发丝轮廓、高光渐变、动态飘动感），绝不走复古像素风或敷衍几何色块。

## 2. 涉及的核心文件
- 记忆与审美：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`
- 渲染源码：`src/client/rigRenderer.ts`（第 149 行起为 `beisheng` 专属配色 `isBeisheng: true`，以及后续头部/前发/后发绘制逻辑）
- 若涉及角色头像或精灵图同步：先向用户确认是否只改 `rigRenderer.ts` 实时渲染，还是也要改头像/精灵图（位于 `assets/sprite_pack/`、`assets/sprite_pack_comic/`）。

## 3. 必须避开的坑
- **只动北笙的发型相关绘制**（用 `isBeisheng` 分支隔离），绝不要误伤其他角色（月城恬溪、泷泽辰、琴吹未夜等）的发型、脸部或服装渲染。
- **绝不改动任何战斗数值、帧数据或碰撞框**（如 `beisheng.ts`、`simulation.ts`、`constants.ts`）。
- 重绘时注意保持不同动作（待机、跑动、跳跃、受击、放技能、转身翻转）下发型的层次与自然跟随，不要穿模或漂移。
- 动手改代码前，先确认用户想要的发型细节（或请用户贴参考图），再动手修改并跑 `npm run typecheck` 和 `npm run build` 验证。
