# 南城北笙序列帧贴图

全部图集使用带 Alpha 通道的 PNG，每格 512 × 512 像素。角色图按从左到右、从上到下的顺序播放，面向右侧。地面姿势以每格 y≈460 为脚底参考，腾空姿势保留垂直位移。

跑步为重画的自然跑姿，步幅适度收短，保留落地、缓冲、蹬地和腾空。待机保持直立，两脚踩实，呼吸动作限于上半身。5A 采用逐帧清单的八帧，第八帧为收势。第 7.1 节的标题写了四组，正文给了三组，包内第四组采用第 6.2 节的四帧高压奶束，供独立特效层使用。

| 文件 | 动作或道具 | 帧数 | 布局 |
| --- | --- | ---: | --- |
| `characters/beisheng_idle.png` | 战斗待机呼吸 | 6 | 1 行 × 6 列 |
| `characters/run.png` | 向前奔跑 | 8 | 2 行 × 4 列 |
| `characters/retreat_strafe.png` | 后撤与纵深走位 | 6 | 1 行 × 6 列 |
| `characters/energy_dash.png` | 耗能瞬步 | 4 | 1 行 × 4 列 |
| `characters/guard.png` | 格挡与完美格挡 | 6 | 1 行 × 6 列 |
| `characters/dash_guard.png` | 冲刺格挡 | 4 | 1 行 × 4 列 |
| `characters/guard_break.png` | 破防硬直 | 4 | 1 行 × 4 列 |
| `characters/hitstun_launched.png` | 受击硬直与浮空击飞 | 6 | 1 行 × 6 列 |
| `characters/knockdown_wakeup_victory.png` | 倒地、起身、KO 与胜利 | 6 | 1 行 × 6 列 |
| `characters/atk1_foam_shot.png` | 1A 奶泡弹 | 6 | 1 行 × 6 列 |
| `characters/atk2_milk_beam.png` | 2A 持续高压奶束 | 8 | 2 行 × 4 列 |
| `characters/atk3_giant_smash.png` | 3A 巨瓶重砸 | 8 | 2 行 × 4 列 |
| `characters/atk4_rear_base_jet.png` | 4A 瓶尾前喷 | 8 | 2 行 × 4 列 |
| `characters/atk5_giant_toss.png` | 5A 巨瓶抛投 | 8 | 2 行 × 4 列 |
| `characters/skill1_bottle_cannon.png` | 技能 1 极速奶瓶炮 | 6 | 1 行 × 6 列 |
| `characters/skill2_milk_wave.png` | 技能 2 环涌奶浪 | 8 | 2 行 × 4 列 |
| `characters/skill3_milk_tide.png` | 技能 3 终极奶潮炮 | 8 | 2 行 × 4 列 |
| `projectiles/projectile_foam_orb.png` | 飞行道具 · 奶泡团 | 4 | 1 行 × 4 列 |
| `projectiles/projectile_giant_bottle.png` | 飞行道具 · 旋转巨瓶 | 4 | 1 行 × 4 列 |
| `projectiles/projectile_bottle_cannon.png` | 飞行道具 · 音爆奶瓶炮 | 4 | 1 行 × 4 列 |
| `projectiles/projectile_milk_beam.png` | 独立特效 · 2A 高压奶束 | 4 | 1 行 × 4 列 |
| `vfx/beisheng_vfx.png` | 独立特效 | 16 | 4 行 × 4 列 |

独立特效从上到下每行依次为奶花受击、完挡金光、奶渍状态、破防碎盾。各行从左到右四帧。

角色动作的出招特效按逐帧稿保留。独立道具和特效图集也可单独取帧。
