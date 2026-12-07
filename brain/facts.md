# facts.md — 已核实的项目事实

> 更新日期：2026-12-06（新增事实须标注日期，绝不编造）

## 项目概览
- **游戏名称**：《放学后决斗场 · AFTER SCHOOL ARENA》（`package.json` 包名：`shinobi-arena-demo`，版本 `0.1.0`）
- **游戏类型**：校园动漫风格 2.5D 动作格斗游戏（含 X 轴移动、Y 轴纵深、Z 轴跳跃浮空）。
- **角色来源**：根据作者聊天群的群友原型制作。
- **目标平台**：当前为 Web 端可玩版本；未来有机会希望上架 Steam 或 B站（bilibilitoys）。
- **当前阶段重点（2026-12-06）**：先补全角色。

## 技术栈与代码结构（2026-12-06 核实）
- **前端**：TypeScript + Vite + HTML5 Canvas（1280×720 战斗画布），支持键盘与触控。
- **联机服务端**：Node.js + `ws`（WebSocket），启动命令 `npm run server`（`tsx src/server/index.ts`）。
- **常用命令**：`npm run dev` / `npm run server` / `npm run typecheck` / `npm run build`。
- **核心目录**：
  - `src/shared/characters/`：角色配置与招式帧数据（目前已有 `beisheng.ts`、`tianxi.ts`）。
  - `src/shared/`：战斗模拟（`simulation.ts`）、碰撞判定（`collision.ts`）、技能与 Buff（`skills.ts`、`buffs.ts`）、常量与类型（`constants.ts`、`types.ts`）、联机协议（`netProtocol.ts`）。
  - `src/shared/pve/`：PVE 副本、Boss 行为模式、装备系统。
  - `src/shared/story/`：剧情模式章节与类型定义。
  - `src/client/`：渲染（`renderer.ts`、`rigRenderer.ts`、`sprites.ts`）、HUD/UI、AI、音效、输入与触控、剧情控制、网络客户端。
  - `assets/sprite_pack/` 与 `assets/sprite_pack_comic/`：角色动作、飞行道具与特效精灵图资源。

## 已有角色（2026-12-06 核实）
- `beisheng`：奶泡/奶瓶主题招式（如一段·奶泡弹等）。
- `tianxi`：音波主题招式（如一段·侧身音波等）。
