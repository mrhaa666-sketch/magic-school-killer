# handoff-tianxi-vfx.md — 重做「月城 恬溪」特效与动效交接单

> 生成日期：2026-12-07

## 1. 任务目标与标杆
- **目标**：全面重做 **月城 恬溪（`tianxi`）** 的技能特效、粒子系统与动作动效，提升打击感与二次元演出张力。
- **质量标杆**：**对标「南城 北笙（`beisheng`）」的特效与动效精细程度**（更多分层粒子、飞行道具拖尾/爆散、技能光效与动作动态张力）。
- **角色主题与配色**（`src/shared/characters/tianxi.ts`）：
  - 主题：远程音波 · 完挡反弹 · 音剑变身（主色 `#2D2B40` 深暮紫 · 强调色 `#C4B5FD` 淡星紫 · 高光 `#FFFFFF` / 音符星芒）。
  - 重点覆盖：常态音波普攻（1A~5A）、1 技能「双声小恬溪」召唤与协同攻击、2 技能「声影穿身」位移残影、3 技能「音符化剑」变身爆发 + 音剑形态常驻光环与 1A~5A 斩击剑气粒子、完挡反弹专属音波震荡特效。

## 2. 已定位的代码参考（直接照北笙架构看齐）
- **北笙高精细度标杆实现**：
  - `src/client/renderer.ts` 第 35 行起：`stepBeishengParticles(state)`（专属粒子生成、飞行道具轨迹拖尾、命中/消散粒子爆裂）与第 951 行起的技能/飞行道具特效绘制。
  - `src/client/rigRenderer.ts` 第 202 行起：`enhanceBeishengPose(...)`（角色专属动效增强与动作张力）。
- **恬溪当前实现位置**：
  - `src/client/renderer.ts`：第 457 行 `drawMiniTianxiSummon`、第 881 行 `tianxi` 飞行道具绘制。
  - `src/client/rigRenderer.ts`：第 123 行配色、`isTianxi` 与 `swordOn`（音剑形态）分支、第 970 行相关渲染。
- **记忆与审美**：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`。

## 3. 必须避开的坑
- **绝不改动任何战斗数值、帧数据、判定框或冷却**（不要动 `src/shared/characters/tianxi.ts` 和 `simulation.ts` 里的数值逻辑，纯做视觉特效与动效升级）。
- **绝不破坏南城北笙及其他角色的渲染与特效**（用独立的 `stepTianxiParticles` / `enhanceTianxiPose` 或 `isTianxi` 分支隔离）。
- **注意 Canvas 性能与画面可读性**：粒子要有数量上限与合理生命周期，光效帅气但不遮挡人物本体和受击判定，保持 60FPS 流畅不掉帧。
- 动手改代码前，**先出一份简洁的特效改造清单（逐招列出加什么粒子与动效）和涉及文件清单，等用户确认后再写代码**。

---

## 4. 落地完成记录（2026-12-08 补记；代码完成于 2026-12-07）

### 4.1 已确认的视觉方向（2026-12-07）
- **双重反差**：常态偏「优雅音符星芒 + 淡紫音波纹」，音剑形态切到「凌厉银紫月牙剑气 + 锋利光刃碎星」。
- **克制残影与轻闪**：2 技能「声影穿身」留 3 道半透明暮紫音影残影（位于人物层后方）；仅开大「音符化剑」与「完挡反弹」触发极轻紫白短闪，不遮挡判定。
- **12s 音剑常驻**：脚下淡紫星芒音律底环 + 剑身流动高光与剑尖四芒星 + 少量上浮微星尘。

### 4.2 特效、粒子与动作动效改动
- `src/client/particles.ts`：新增四芒星（`star`）、现代八分音符（`note`）粒子形状与 `ringAspect` 支持，粒子池上限调至 `520`；新增恬溪专属发射器（`emitTianxiTrail`、`emitTianxiSonicBurst`、`emitTianxiPillar`、`emitTianxiBomb`、`emitTianxiRingWave`、`emitTianxiSummonSpawn`、`emitTianxiPhaseDash`、`emitTianxiTransformBurst`、`emitTianxiSwordAura`、`emitTianxiSwordSlash`、`emitTianxiReflect`）。
- `src/client/renderer.ts`：新增独立驱动 `stepTianxiParticles(state)`、穿身残影 `drawTianxiAfterimages` 与极轻瞬闪 `drawTianxiScreenFlash`；升级 `drawMiniTianxiSummon`、恬溪音波 `drawProjectile` 及 `sonicPillar`/`sonicSkyDrop`/`sonicBomb`/`phaseTrail` 前景特效，不干扰北笙等其他角色。
- `src/client/rigRenderer.ts`：新增 `enhanceTianxiPose` 并在 `computePose` 独立分支接入；升级 `drawNoteSword` 与 `drawTianxiCombatVfx`（音剑脚底星芒环、常态/音剑双态格挡护盾、音剑 1A~5A 及空攻差异化多层月牙剑气、常态 1A~5A/空攻/1&3 技能光环）。

### 4.3 后续确认落地的攻速节奏与技能距离调整（2026-12-07）
> 注：第 3 节「不改帧数据/判定框」仅适用于第一阶段纯视觉重做；第二阶段经用户明确要求并确认后落地以下手感与射程调整（所有伤害、能量、冷却及普攻距离均未改动）。
- `src/shared/characters/tianxi.ts`：
  - **攻速节奏**：常态空攻 / 1A~5A（22 / 23 / 28 / 30 / 34 / 38 帧）、音剑空攻 / 1A~5A（25 / 24 / 26 / 28 / 31 / 38 帧）、1/2/3 技能（30 / 32 / 32 帧）同步延展生效窗并将 `cancelStart` 严格置于 `activeEnd` 之后，防止连按吞特效。
  - **仅拉长 1/2/3 技能距离**：1 技能「双声小恬溪」`rangeX` `270 → 420`；2 技能「声影穿身」`hitboxW` `190 → 260`（`offsetX: -65 → -95`，`depthY: 54 → 66`）；3 技能「音符化剑」`hitboxW` `190 → 280`（`offsetX: -95 → -140`，`depthY: 60 → 76`）。
- `src/shared/characters/beisheng.ts`：
  - **攻速节奏**：空攻（24 帧）、1A（24 帧，发弹 7）、2A 取消点（`14 → 20`）、3A（42 帧）、4A（33 帧）、5A（36 帧，发弹 11）、1 技能（32 帧，发弹 8）、2 技能（36 帧）同步放宽帧数与取消窗，3 技能奶潮炮保持不变。

### 4.4 验证状态与待实机确认项
- **已实测通过（2026-12-07）**：`npm run typecheck`、`npm run build` 均零报错通过。
- **待实机确认（`npm run dev`）**：
  - 恬溪常态 1A~5A、双声小恬溪、声影穿身 3 道残影、音符化剑爆发与 12s 脚底光环、音剑 1A~5A 差异化月牙剑气、完挡反弹波纹的实机观感与 60FPS 流畅度（不遮挡人物与判定）。
  - 恬溪与北笙调整后的连招攻速节奏手感，以及恬溪 1/2/3 技能加长后的实战距离体验。
  - 南城北笙及其他角色渲染与粒子无回归异常。
