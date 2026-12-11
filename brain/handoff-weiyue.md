# handoff-weiyue.md — 制作新角色「琴吹未月（weiyue）」交接单

> 生成日期：2026-12-10
> 立绘参考：`brain/references/weiyue-sheet.jpg`（请用 `read_file` 直接查看原图）

## 1. 任务总目标
1. 将新角色 **琴吹未月（`weiyue`）** 完整做进《放学后决斗场》（立绘级矢量外观、数值配置、「影蚀」破盾 debuff、10s 影法杖追踪 buff、完挡直连 5A 黑影巨浪、螺旋黑影地面与终结上冲爆裂、12s 影之领域交替触手、接入全局 0 能+初始冷却+领域对抗规则、选人/HUD/完整渲染）。
2. **外观严格还原立绘**：浅香槟金大波浪外翻长卷发 `#EFE0C6` + 冷艳暗酒红御姐眼 `#8B4A5B` + 摩卡棕及踝长风衣 `#5C4942`（大翻领、肩袢、腰带长摆）+ 黑色高领修身内搭与过膝黑长裙 `#1C1B22` + 深棕短靴，与漆黑暗影特效形成极强反差美学。
3. **一开始就做到对标「南城 北笙（`beisheng`）」水准的 Canvas 粒子特效与细致动画**：配齐专属粒子系统 `stepWeiyueParticles` 与动效增强 `enhanceWeiyuePose`，突出长卷发与长风衣飘动、黑影雾气、流体墨迹、紫黑影蚀印记、影法杖与暗影触手的丝滑二次元张力。

## 2. 已校准的核心设计要点（详见 `brain/skills/character-design-balance/examples/kotobuki-weiyue.md`）
- **基础属性**：HP `1000` / 格挡条 `120`（凝聚黑影屏障格挡，默认减伤 50%，**完美格挡后直接衔接普攻第 5 段**）。
- **普攻 1A~5A**（总回能压在 `4.3`：`0 / 0.6 / 1.0 / 1.2 / 1.5`，忠于全部原招式形态）：
  - 1A 身后黑影雾气自动瞄准（伤 24，附 5s 影蚀 debuff：受黑影攻击额外削 `+35%` 格挡条）；
  - 2A 黑影剑气（伤 44）；
  - 3A 上方自动瞄准黑影斜坠击落（伤 48）；
  - 4A 五条黑影环绕自身一圈再飞出（11×5 = 55）；
  - 5A 自身中心黑影巨浪扩散（伤 74，僵直+击退）。
- **技能与领域**：
  - 技能 1（3 能，CD 12s）：手中凝聚 10s 影法杖，期间普攻黑影获得追踪效果；
  - 技能 2（4 能，CD 5s）：敌人脚下预警后大量黑影穿刺成 X 形（伤 135，僵直）；
  - 技能 3（7 能，CD 8s）：周围落下黑影 3s 内螺旋染黑地面（踩中 24/s 低伤），最后地面黑影全部向上飞出爆裂（伤 165，僵直+击退）；
  - 领域展开（**遵循 2026-12-10 新规：0 能 + 开局初始冷却 + 接入领域对抗**）：影场地 12s，短暂预警后黑色触手交替冒出（穿刺 42 伤+僵直 / 拍击 45 伤+击退）。

## 3. 涉及的核心文件参考
- 记忆与审美：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`、`brain/decisions.md`、`brain/skills/character-design-balance/examples/kotobuki-weiyue.md`
- 角色与战斗参考：`src/shared/constants.ts`、`src/shared/types.ts`、`src/shared/buffs.ts`（影蚀 debuff 参考）、`src/shared/simulation.ts`（领域新规、完挡跳段 `perfectGuardComboStep: 5`）、`src/shared/characters/`
- 特效与动画标杆：`src/client/renderer.ts`（`stepBeishengParticles`、领域场景绘制）与 `src/client/rigRenderer.ts`（`enhanceBeishengPose` 等）

## 4. 必须避开的坑
- **绝不改动**现有角色已调好的数值、手感与渲染。
- **遵循最新领域规则**：领域展开必须为 **0 能量消耗 + 开局自带初始冷却 + 接入领域对抗**，不要再按旧版 8 能耗能去写。
- **遵循最新 UI 红线（`brain/taste.md`）**：选人界面只保留角色名与简洁基础数值，不要往界面上堆一长串机制说明书。
- **追踪与触手留反制空间**：影法杖追踪要有合理转向弧度可被瞬步甩开；领域触手预警清晰、带 `protectionGain` 防无限连；螺旋黑影地面与触手注意 Canvas 性能保持 60FPS。
- **先出方案再动代码**：先给简洁修改计划、逐招黑影特效与动画清单及涉及文件清单，等用户确认后再动手。
