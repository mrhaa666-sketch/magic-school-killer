# handoff-chen-vfx.md — 重做「泷泽 辰」特效与动效交接单

> 生成日期：2026-12-07

## 1. 任务目标与标杆
- **目标**：全面重做 **泷泽 辰（`chen`）** 的攻击特效、粒子系统与动作动效，提升打击感、招式辨识度与演出张力。
- **质量标杆**：**对标「南城 北笙（`beisheng`）」的特效与动效精细程度**（参考 `stepBeishengParticles`、`enhanceBeishengPose`，以及同级别的持续分层粒子与动态张力）。
- **重点覆盖招式与状态**（详见 `src/shared/characters/chen.ts`）：
  - **佩剑系（1A~3A、空中居合落斩、技能 2 拔刀剑气）**：凌厉刀光弧线、剑气飞行拖尾与命中爆散、居合火星/樱瓣粒子。
  - **巨猫爪系（4A~5A、技能 1 冲刺下砸、技能 3 抓取 3 段连砸）**：爪风气浪、灵猫白雾、冲刺破风残影、砸地冲击波与裂纹碎屑。
  - **远近双格挡区分特效**：近战佩剑格挡（金属火星/完挡闪光）vs 远程巨猫爪格挡（灵气护壁波纹与缓冲雾气）。
  - **独立领域「领域·猫野大行军」与 15s 虚弱期**：领域开启结界爆波、全场持续夜樱/灵火氛围粒子、高空落爪预警与命中裂爪爆散；领域结束进入 15s 虚弱期时的**猫爪化雾消散动效**与清晰虚弱视觉反馈。
  - **常态与动作动效增强**：对标 `enhanceBeishengPose` 增加 `enhanceChenPose`（拔刀蓄势、挥剑/指挥猫爪的躯干与头部反向跟随张力、双巨猫爪悬浮呼吸与出招拖拽感）。

## 2. 已定位的代码参考
- **标杆实现**：
  - `src/client/renderer.ts`：`stepBeishengParticles(state)`（及已升级的恬溪粒子系统）、北笙技能与飞行道具特效绘制。
  - `src/client/rigRenderer.ts`：`enhanceBeishengPose(...)`。
- **辰当前实现位置**：
  - `src/shared/characters/chen.ts`（只读参考招式与状态，不改数值）
  - `src/client/renderer.ts`：第 407 行与 815 行 `drawCatDomainStage`（猫神社夜樱结界）、第 1027 行领域落爪预警、第 1270 行 `chen` 飞行道具、第 1554/1582 行裂爪与 `domainBurst`
  - `src/client/rigRenderer.ts`：第 97/119 行 `isChen` 配色、第 307/311 行 `isChen` 与 `chenSwordDrawn`、第 744/914/1836/2022/2388 行猫爪与佩剑渲染
- **记忆与审美**：`brain/AGENTS.md`、`brain/me.md`、`brain/voice.md`、`brain/taste.md`。

## 3. 必须避开的坑
- **纯做视觉特效与动效**：绝不要改动 `src/shared/characters/chen.ts` 或 `simulation.ts` 里的战斗数值、帧数据、判定框或虚弱期规则。
- **状态自洽**：虚弱期（无猫爪、普攻止步 3A）绝不能冒出猫爪常驻粒子或猫爪残影；1A~3A 只用佩剑系特效，4A~5A 才用猫爪系特效。
- **独立分支隔离**：绝不要影响北笙、恬溪、未夜等其他角色的渲染与特效。
- **性能与可读性**：粒子要有数量上限与合理生命周期，领域开启时华丽但不糊屏、不遮挡预警路线与人物判定，保持 60FPS 流畅。
- 动手改代码前，**先出一份简洁的「辰逐招特效与动效改造清单」和涉及文件清单，等用户确认后再写代码**。

## 4. 完成状态（2026-12-07）
- **状态**：代码改造已完成（仅修改 `src/client/particles.ts`、`src/client/renderer.ts`、`src/client/rigRenderer.ts`，零改动数值、帧数据与判定框）。
- **已验证**：`npm run typecheck` 与 `npm run build` 零报错通过。
- **待验证**：游戏内逐招特效与虚弱期化雾动效的实机手感/视觉验收。
