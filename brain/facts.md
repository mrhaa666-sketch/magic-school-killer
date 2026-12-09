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

## 仓库与在线部署（2026-12-08 核实）
- **GitHub 公开仓库**：https://github.com/mrhaa666-sketch/magic-school-killer （主分支：`main`）。
- **GitHub Pages 部署方式**：Repository Settings → Pages 的 Source 设为 **GitHub Actions**，通过 `.github/workflows/deploy-pages.yml` 在每次推送 `main` 时自动执行 `npm ci` + `VITE_BASE_PATH=/${{ github.event.repository.name }}/ npm run build` 并部署 `dist/`；配套新增 `vite.config.ts`、`src/vite-env.d.ts`、`.gitignore`，并将 `src/client/pveSystem.ts`、`src/client/ui.ts`、`src/client/sprites.ts` 的资源路径改为基于 `import.meta.env.BASE_URL`。
- **在线试玩地址**：https://mrhaa666-sketch.github.io/magic-school-killer/ （静态托管支持单机/PVE/剧情/副本/本地双人 PVP；在线联机仍需独立部署 WebSocket 服务端 `src/server/index.ts`）。
- **部署验证结果**：本地子路径构建（`VITE_BASE_PATH=/after-school-arena/ npm run build`）通过且 CSS 海报路径正确拼接；GitHub Actions `Deploy to GitHub Pages` 工作流（commit `f702af3`）运行成功；在线实机打开试玩网址验证标题页 → 模式大厅 → 自由对战选角 → Boss 试炼战斗画布、血条/护盾、弹幕、伤害跳字与判定框开关均正常。

## 近期已完成迭代与验证（2026-12-07 ~ 2026-12-08）
- **2026-12-07｜泷泽 辰（`chen`）特效与动效重做**：仅改动 `src/client/particles.ts`、`src/client/renderer.ts`、`src/client/rigRenderer.ts`（零改动战斗数值、帧数据、判定框及其他角色）。新增樱瓣/柔雾粒子与 `stepChenParticles`、`enhanceChenPose`，补全空A `airAtk` 拔刀与居合落斩，落地冰蓝银白+夜樱粉边佩剑刀光与 2 技剑气拖尾/爆散、猫爪白雾/冲刺残影/砸地裂纹与递增瞬闪、远近双格挡区分、领域展开/落爪爆散及 15s 虚弱期猫爪化雾崩散。**已验证**：`npm run typecheck`、`npm run build` 零报错；**未验证**：辰的逐招实机视觉体感待玩家验收。
- **2026-12-08｜手机横屏与触控适配**：修改 `src/style.css`（`100dvh`、`env(safe-area-inset-*)`、`max-height: 540px / 405px` 两档横屏布局）、`src/client/touch.ts`（按容器宽度动态计算摇杆行程与死区）、`src/client/main.ts`（同步 `#touchLayer` 的 `aria-hidden`）；提交 commit `9b23650` 并已推送至 `origin/main`。**已验证**：`npm run typecheck`、`npm run build` 零报错；本地 `http://localhost:5179/` 在 `844×390` 手机横屏尺寸实机巡检通过——标题页、大厅顶栏与 4 张模式卡、选角顶栏/6 角色槽/开始决斗、战斗画布/快捷栏/摇杆/8 键轮盘（含 `领域` 键）均零裁切零遮挡，且实测拖拽摇杆、点按跳跃与普攻均正常响应并命中 Boss 扣血。
- **2026-12-08｜新角色「朝凪 猫猫（`maomao`）」完整落地**：新增 `src/shared/characters/maomao.ts` 与 `public/portraits/maomao.jpg`，增量扩展 `src/shared/types.ts`、`src/shared/skills.ts`、`src/shared/simulation.ts`、`src/client/particles.ts`、`src/client/renderer.ts`、`src/client/rigRenderer.ts`、`src/client/hud.ts`、`src/client/touch.ts`、`src/client/ai.ts`（零改动北笙/恬溪/辰/未夜）。落地 HP 900 / 盾 90 / 5A 总回能 4.4、普攻 1A~5A（吐星破碎/哈气三连星/螺旋大小星/纯蓄力回能/爆裂大星炸 10 颗）、1 技指定区域 3 颗流星、2 技 54 颗小星双层环绕后放射飞出、3 技屏幕最左端巨型黄猫头吐 ~3.5s 可躲弹幕雨、独立领域「领域展开·星云迸发」（8 能 / 15s / 结束进 10s CD / 每秒巨星炸出 25 颗不等速彩星组成巨大手绘五角星），配齐 `stepMaomaoParticles`、`enhanceMaomaoPose`、`drawNebulaDomainStage` 与立绘级常态/领域彩缀版外观。**已验证**：`npm run typecheck`、`npm run build` 零报错；**未验证**：实机逐招手感、弹幕密度与 60FPS 观感待玩家验收。
- **2026-12-09｜全体角色血量基准翻倍**：修改 `src/shared/constants.ts` 的 `BASELINE_HP`（敏捷 `900 → 1800`、标准 `1000 → 2000`、重装 `1150 → 2300`），所有角色因均引用 `BASELINE_HP` / `MAX_HP` 自动翻倍；同步更新 `brain/skills/character-design-balance/SKILL.md` 与 `brain/evals/character-design-balance/grader.md` 中的血量基准。
