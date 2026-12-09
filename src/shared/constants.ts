export const FPS = 60;
export const FRAME_MS = 1000 / FPS;

// 场地逻辑尺寸 (16:9 画布)
export const STAGE_WIDTH = 1280;
export const STAGE_HEIGHT = 720;

// 角色可移动边界 (2.5D 地面带)
export const ARENA_MIN_X = 80;
export const ARENA_MAX_X = 1200;
export const ARENA_MIN_Y = 385;
export const ARENA_MAX_Y = 635;

// 角色基础体型
export const FIGHTER_BODY_W = 54;
export const FIGHTER_BODY_H = 112;
export const FIGHTER_DEPTH_Y = 36;
export const DEPTH_Y_TOLERANCE_BONUS = 10; // 2.5D 纵深额外容错，避免上下微错位打空气

// 物理参数 (每帧，60FPS)
export const MOVE_SPEED_X = 6.8;
export const MOVE_SPEED_Y = 4.3;
export const GRAVITY = 0.82;
export const PROTECTED_GRAVITY = 1.75;
export const GROUND_FRICTION = 0.78;
export const AIR_FRICTION = 0.96;

// 主动跳跃与空中动作参数（2.5D 立体机动，可跃过红圈与低空弹幕）
export const JUMP_VELOCITY_Z = 15.2;
export const AIR_MOVE_SPEED_X = 6.6;
export const AIR_MOVE_SPEED_Y = 3.8;
export const AIR_ATTACK_FLOAT_GRAVITY = 0.28;

// ============================================================
// 全局数值基准（后续新角色统一按此标尺设计；2026-12-09 全体角色血量翻倍）
// 1. 血量基准 (HP): 敏捷远程 1800 | 标准均衡 2000 | 重装坦克 2300（原 900/1000/1150）
// 2. 护盾基准 (Guard): 标准 100 | 普通正面格挡减伤 50%，掉盾 = 原伤 × 0.85 × 削盾倍率
//                      完美格挡免伤 100%，掉盾 = 42 + 原伤 × 0.20 × 削盾倍率
//                      破防硬直 0.6s + 冷却 2s | 非格挡恢复 21/s
// 3. 伤害基准 (沿用原数值标尺，配合 2000 HP 标准血量拉长对局博弈):
//    - 轻骚扰 / 无僵直远程: 20 ~ 30
//    - 常规普攻单段 / 引导单跳: 35 ~ 55 (引导多段每跳 15 ~ 22)
//    - 重型普攻 / 终结段: 60 ~ 85
//    - 1 技能 (2~3 能): 95 ~ 130
//    - 2 技能 (5 能): 120 ~ 160 (解控保命型偏低，纯输出型偏高)
//    - 3 技能 (10 能): 260 ~ 320 (叠层引爆可到 350 ~ 380)
// ============================================================
export const BASELINE_HP = {
  agile: 1800,
  standard: 2000,
  heavy: 2300,
} as const;

export const MAX_HP = BASELINE_HP.standard;
export const MAX_ENERGY = 12;
export const INITIAL_ENERGY = 3;
export const ROUND_TIME_SECONDS = 60;
export const ROUND_TIME_FRAMES = ROUND_TIME_SECONDS * FPS;

// 格挡系统参数
export const MAX_GUARD_GAUGE = 100;
export const GUARD_MAX_HOLD_FRAMES = 90; // 单次格挡最长持续 1.5s
export const PERFECT_GUARD_FRAMES = 8; // 开启格挡瞬间前 8 帧 (~0.13s) 为完美格挡
export const PERFECT_GUARD_COUNTER_WINDOW = 28; // 完挡后 28 帧内按普攻可跳段
export const PERFECT_GUARD_GAUGE_COST = 42; // 完美格挡大量消耗格挡条
export const GUARD_DAMAGE_REDUCTION = 0.5; // 普通正面格挡减伤 50%
export const GUARD_GAUGE_DAMAGE_RATIO = 0.85; // 格挡攻击按攻击力削减格挡条比例
export const GUARD_BREAK_COOLDOWN_FRAMES = 2 * FPS; // 格挡条归零强制解除并冷却 2s
export const GUARD_BREAK_STUN_FRAMES = 36; // 破防硬直 0.6s
export const GUARD_REGEN_PER_FRAME = 0.35; // 非格挡时自动恢复格挡条 (21/s)

// 瞬步 / 闪避参数（0 耗能，全模式带无敌帧，可随时打断普攻/技能）
export const DASH_DURATION_FRAMES = 11;
export const DASH_SPEED_X = 18.5;
export const DASH_SPEED_Y = 11.5;
export const DASH_COOLDOWN_FRAMES = 24;
export const DASH_INVINCIBLE_FRAMES_PVE = 13;
export const DASH_INVINCIBLE_FRAMES_PVP = 8;
export const PERFECT_DODGE_COUNTER_WINDOW = 45;
export const PERFECT_DODGE_ENERGY_GAIN = 0.5;

// 出招自动微转向 & 2.5D 小幅吸附追人（防打空）
export const ATTACK_MAGNET_RANGE_X = 240;
export const ATTACK_MAGNET_RANGE_Y = 95;
export const ATTACK_MAGNET_STEP_Y = 22;
export const ATTACK_MAGNET_STEP_X = 16;

// 贴脸柔推碰撞参数（闪避时完全穿身，平时极轻推开不卡位）
export const PUSHBOX_MIN_SEP = 34;
export const PUSHBOX_SOFT_FACTOR = 0.25;

// 受击硬直缩减与火影式“替身脱身”参数
export const HITSTUN_SCALE_PVE = 0.55;
export const HITSTUN_MAX_PVE = 14;
export const HITSTUN_SCALE_PVP = 0.78;
export const SUBSTITUTION_COOLDOWN_PVE = 6 * FPS;
export const SUBSTITUTION_COOLDOWN_PVP = 10 * FPS;
export const SUBSTITUTION_INVINCIBLE_PVE = 24;
export const SUBSTITUTION_INVINCIBLE_PVP = 16;
export const SUBSTITUTION_BEHIND_OFFSET_X = 88;

// 落地保护（黄保）
export const PROTECTION_THRESHOLD = 100;
export const PROTECTION_DECAY_PER_FRAME = 0.35;

export const KNOCKDOWN_FRAMES = 10;
export const WAKEUP_FRAMES = 6;
export const WAKEUP_INVINCIBLE_FRAMES = 18;

export const INPUT_BUFFER_FRAMES = 16;
export const COMBO_DISPLAY_FRAMES = 95;
