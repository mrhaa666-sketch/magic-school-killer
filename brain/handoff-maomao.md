# handoff-maomao.md — 制作新角色「朝凪猫猫（maomao）」交接单

> 生成日期：2026-12-08
> 立绘参考：`brain/references/maomao-sheet.jpg`（请用 `read_file` 直接查看原图）

## 1. 任务总目标
1. 将新角色 **朝凪猫猫（`maomao`）** 完整做进《放学后决斗场》（数值配置、独立领域技、50+ 弹幕池与性能保障、选人/HUD/完整渲染）。
2. **一开始就做到高水准 Canvas 粒子特效与细致动画**：粒子丰富度、特效层次、动作张力与命中反馈直接对标 **南城 北笙（`beisheng`）**，同步配齐 `stepMaomaoParticles` 和 `enhanceMaomaoPose`，还原立绘外观与「常态全金星 / 领域彩色星 + 彩色点缀衣服」的视觉切换。
3. **开发验收完成后上传至 GitHub**：跑通 `npm run typecheck` 和 `npm run build`，确认无误后执行 `git add` / `git commit` / `git push`（推送前先向用户展示 `git status` 与提交摘要确认，绝不 `--force`）。

## 2. 已校准的核心设计要点（详见 `brain/skills/character-design-balance/examples/asanagi-maomao.md`）
- **立绘还原**：橘金短发 + 橘金猫耳 + 天蓝大眼 + 鹅黄短款拉链外套（米白罗纹领/袖/摆、胸口金色五角星拉链、左袖猫爪贴布、后背白猫够金星刺绣）+ 鹅黄百褶裙（左下 3 颗小星）+ 米白袜 + 棕皮鞋；领域展开时衣服变为彩色点缀版。
- **核心数值校准**：
  - HP `900` / 格挡条 `90`；
  - 5A 普攻回能压在 `4.4`（`0 / 0.8 / 1.2 / 1.0 / 1.4`），绝不照搬原案 7 点回能导致能量崩盘；
  - 技能 2（至少 50 颗小星环绕后飞出）、技能 3（屏幕最左端巨型黄猫头吐可躲弹幕雨）、领域「星云迸发」（15s 每秒 1 颗巨星坠落炸出射速不等的彩色星星，组成巨大手绘五角星）均采用低单伤 + 无硬直 + 清晰躲避空隙/短时多段命中冷却，保证弹幕超级壮观但不秒杀、不屈死、60FPS 不掉帧。

## 3. 涉及的核心文件参考
- 记忆与审美：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`、`brain/skills/character-design-balance/examples/asanagi-maomao.md`、`brain/references/maomao-sheet.jpg`
- 角色与战斗参考：`src/shared/constants.ts`、`src/shared/types.ts`、`src/shared/characters/chen.ts`（含独立领域技参考）、`src/shared/simulation.ts`
- 特效与动画标杆：`src/client/renderer.ts`（`stepBeishengParticles`、`drawCatDomainStage` 等）与 `src/client/rigRenderer.ts`（`enhanceBeishengPose`、`isBeisheng` / `isChen` / `isMiya` 渲染结构）

## 4. 必须避开的坑
- **绝不改动**现有角色（北笙、恬溪、辰、未夜）已调好的数值、手感与渲染。
- **海量弹幕性能与防秒杀红线**：技能 2 至少 50 颗小星星 + 技能 3 弹幕雨 + 领域 15 秒持续五角星弹幕，必须注意 Canvas 批量绘制/粒子上限，避免 60FPS 掉帧；同时做好单颗低伤、无硬直和短时命中保护，防贴脸瞬秒。
- **先出方案再动代码**：先给简洁修改计划与涉及文件清单，等用户确认后再写代码。
- **GitHub 上传安全**：推送前先跑通 `typecheck` 和 `build`，检查 `git status` 确认无敏感文件或无关垃圾文件再 commit & push。
