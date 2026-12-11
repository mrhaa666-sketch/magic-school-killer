# handoff-huihuiku.md — 制作新角色「绘绘骷（huihuiku）」交接单

> 生成日期：2026-12-09
> 立绘参考：`brain/references/huihuiku-sheet.jpg`（请用 `read_file` 直接查看原图）

## 1. 任务总目标
1. 将新角色 **绘绘骷（`huihuiku`）** 完整做进《放学后决斗场》（数值配置、右臂树变形动画、120 盾 40% 非完挡减伤、地底锁定突刺、可打断插地引导治疗、场地中央高频飞叶古树、选人/HUD/立绘级渲染）。
2. **一开始就做到对标「南城 北笙（`beisheng`）」水准的 Canvas 粒子特效与细致动画**：配齐专属粒子系统 `stepHuihuikuParticles` 与动作动效增强 `enhanceHuihuikuPose`，完整呈现森系木藤变形、漫天翠绿与鎏金落叶、生命光脉与世界树古树演出。

## 2. 已校准的核心设计要点（详见 `brain/skills/character-design-balance/examples/huihuiku.md`）
- **立绘还原**：163 cm，栗棕微卷中短发（左侧发夹）+ 琥珀金瞳 + 琥珀耳坠 + **右臂缠绕带叶棕色树藤** + 墨绿森系兜帽披风（胸口金色世界树圆扣、金枝绣纹、立体绿叶）+ 深炭蓝收腰裙甲与皮带腰包 + 棕靴靴口嫩叶。
- **核心数值校准**：
  - HP `1000` / 格挡条 `120` / 非完美格挡减伤 `40%`（树弯曲格挡）；
  - 5A 普攻总回能压缩至 `4.3`（`0 / 0.6 / 0.7 / 1.8 / 1.2`），避免原案 7 点回能破坏 12 能经济；
  - 技能 2（5 能治疗）已加强：引导缩短至 **1.2s**，插地瞬间先保底回 **60 HP**，随后 5 跳 × 40 HP，满读总计回 **260 HP**；期间不可移动，**自带 1 层树藤护甲（免疫 1 次轻骚扰/无僵直弹幕，防白亏 5 能）**，但会被带僵直的重击/强控/抓取打断，CD 8s；
  - 技能 3（10 能场地中央古树）持续 6s 全图高频随机发射飞叶，单叶 `14` 伤、无硬直、短时命中保护，保证弹幕壮观且 60FPS 流畅不秒杀。

## 3. 涉及的核心文件参考
- 记忆与审美：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`、`brain/skills/character-design-balance/examples/huihuiku.md`、`brain/references/huihuiku-sheet.jpg`
- 角色与战斗参考：`src/shared/constants.ts`、`src/shared/types.ts`、`src/shared/characters/`（现有角色）与 `src/shared/simulation.ts`
- 特效与动画标杆：`src/client/renderer.ts`（`stepBeishengParticles` 等）与 `src/client/rigRenderer.ts`（`enhanceBeishengPose` 等）

## 4. 必须避开的坑
- **绝不改动**现有角色（北笙、恬溪、辰、未夜、朝凪猫猫等）已调好的数值、手感与渲染。
- **右臂树变形必须有明显视觉区分**：1A 尖木刺、2A 弯曲长藤鞭、3A 缠叶木剑、4A 收回爆散落叶、5A 落叶弹、格挡时弯曲成木藤盾、1/2 技树根扎入地面——这是角色最核心的帅点。
- **技能 3 高频飞叶性能与防秒杀**：做好飞叶对象数量上限与 Canvas 轻量绘制，保证 60FPS 不掉帧。
- **先出方案再动代码**：先给简洁修改计划、逐招特效与变形动画清单及涉及文件清单，等用户确认后再动手。
