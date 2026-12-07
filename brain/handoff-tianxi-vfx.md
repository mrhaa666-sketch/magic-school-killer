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
