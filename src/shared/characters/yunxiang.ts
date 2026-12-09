import { BASELINE_HP, FPS } from '../constants';
import type { BasicAttackId, CharacterConfig, SkillId, SkillMove } from '../types';

export const YUNXIANG_BROWN = '#8C5A3C';
export const YUNXIANG_CREAM = '#E8C9A5';
export const YUNXIANG_STRIPE = '#5A3622';
export const YUNXIANG_PINK = '#F4A5AE';
export const YUNXIANG_GOLD = '#FBBF24';

function makePureDashMove(
  id: BasicAttackId,
  name: string,
  nextCombo?: BasicAttackId,
): SkillMove {
  return {
    id,
    name,
    totalFrames: 18,
    activeStart: 3,
    activeEnd: 13,
    cancelStart: 12,
    nextCombo,
    hitboxOffsetX: 10,
    hitboxOffsetZ: 10,
    hitboxW: 76,
    hitboxH: 72,
    depthY: 42,
    dashStart: 2,
    dashEnd: 12,
    dashSpeedX: 11.8,
    damage: 45,
    knockbackX: 6.2,
    launchZ: 0,
    hitstun: 16,
    hitstop: 4,
    protectionGain: 7,
    energyGainMultiplier: 0,
    flatEnergyGain: 1,
    energyGainChance: 0.5,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    shake: 3.8,
  };
}

const YUNXIANG_MOVES: Partial<Record<SkillId, SkillMove>> = {
  // 空中普攻：同样是纯粹的圆猫冲刺碰撞
  airAtk: {
    id: 'airAtk',
    name: '空中·圆猫冲刺',
    totalFrames: 18,
    activeStart: 3,
    activeEnd: 13,
    cancelStart: 12,
    hitboxOffsetX: 10,
    hitboxOffsetZ: 6,
    hitboxW: 76,
    hitboxH: 72,
    depthY: 44,
    dashStart: 2,
    dashEnd: 12,
    dashSpeedX: 12.2,
    damage: 45,
    knockbackX: 6.5,
    launchZ: 3.5,
    hitstun: 16,
    hitstop: 4,
    protectionGain: 7,
    energyGainMultiplier: 0,
    flatEnergyGain: 1,
    energyGainChance: 0.5,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    shake: 4,
  },

  // 严格忠于设定：无传统普攻，1~5 段全部是纯粹的圆猫冲刺碰撞（伤 45，每次 50% 概率回 1 能）
  atk1: makePureDashMove('atk1', '一段·圆猫冲刺', 'atk2'),
  atk2: makePureDashMove('atk2', '二段·圆猫冲刺', 'atk3'),
  atk3: makePureDashMove('atk3', '三段·圆猫冲刺', 'atk4'),
  atk4: makePureDashMove('atk4', '四段·圆猫冲刺', 'atk5'),
  atk5: makePureDashMove('atk5', '五段·圆猫冲刺'),

  // 技能 1（4 能 · CD 5s）：肉弹蹦蹦砸 — 高高蹦起砸人并连续弹跳 3 次（共 4 次着陆），正中心高伤 45 / 边缘 28
  skill1: {
    id: 'skill1',
    name: '肉弹蹦蹦砸',
    totalFrames: 118,
    activeStart: 999,
    activeEnd: 999,
    cancelStart: 110,
    hitboxOffsetX: 0,
    hitboxOffsetZ: 0,
    hitboxW: 0,
    hitboxH: 0,
    depthY: 48,
    damage: 45,
    knockbackX: 7.5,
    launchZ: 8.5,
    hitstun: 20,
    hitstop: 5,
    protectionGain: 9,
    energyGainMultiplier: 0,
    flatEnergyGain: 0,
    energyCost: 4,
    cooldownFrames: 5 * FPS,
    canHitGround: true,
    superArmor: true,
    shake: 7,
    bounceSlamSpec: {
      bounces: 3, // 初跳 + 3 次弹跳 = 共 4 次着陆
      initialVz: 18.8,
      bounceVz: 14.2,
      forwardSpeed: 8.4,
      centerRadiusX: 62,
      centerRadiusY: 36,
      edgeRadiusX: 128,
      edgeRadiusY: 66,
      centerDamage: 45,
      edgeDamage: 28,
      hitCooldownFrames: 16,
    },
  },

  // 技能 2（4 能 · CD 6s）：疯狂猫球弹射 — 冲刺至屏幕边缘并四壁极速连弹 12~15 次，反弹后伤害 26 -> 38
  skill2: {
    id: 'skill2',
    name: '疯狂猫球弹射',
    totalFrames: 200,
    activeStart: 999,
    activeEnd: 999,
    cancelStart: 194,
    hitboxOffsetX: 0,
    hitboxOffsetZ: 0,
    hitboxW: 0,
    hitboxH: 0,
    depthY: 46,
    damage: 26,
    knockbackX: 6.4,
    launchZ: 4.5,
    hitstun: 14,
    hitstop: 3,
    protectionGain: 6,
    energyGainMultiplier: 0,
    flatEnergyGain: 0,
    energyCost: 4,
    cooldownFrames: 6 * FPS,
    canHitGround: true,
    superArmor: true,
    invincibleEnd: 8,
    shake: 6,
    wallRicochetSpec: {
      durationFrames: 192, // 3.2s
      maxBounces: 15,
      speed: 24.5,
      initialDamage: 26,
      bouncedDamage: 38,
      hitCooldownFrames: 18, // 0.3s
    },
  },

  // 技能 3（8 能 · CD 8s）：猫猫核爆分裂 — 本体爆炸隐身复原 + 5->10->20->40 梯度撞墙分裂
  skill3: {
    id: 'skill3',
    name: '猫猫核爆分裂',
    totalFrames: 60,
    activeStart: 999,
    activeEnd: 999,
    cancelStart: 56,
    hitboxOffsetX: 0,
    hitboxOffsetZ: 0,
    hitboxW: 0,
    hitboxH: 0,
    depthY: 60,
    damage: 22,
    knockbackX: 4.2,
    launchZ: 0,
    hitstun: 0,
    hitstop: 2,
    protectionGain: 2,
    energyGainMultiplier: 0,
    flatEnergyGain: 0,
    energyCost: 8,
    cooldownFrames: 8 * FPS,
    canHitGround: true,
    invincibleEnd: 56,
    noStun: true,
    shake: 11,
    catSplitBurstSpec: {
      hiddenFrames: 54, // 0.9s 短暂隐身无敌后原地「嘭」地复原
      initialCount: 5,
      maxSplits: 4, // 5 -> 10 -> 20 -> 40（共 4 档）
      tierDamages: [22, 15, 10, 6],
      tierRadii: [34, 26, 20, 14],
      speedMin: 12.5,
      speedMax: 17.5,
      hitCooldownFrames: 13, // ~0.22s
      maxLifeFrames: 300, // 5s 兜底消散
    },
  },
};

export const YUNXIANG_CHARACTER: CharacterConfig = {
  id: 'yunxiang',
  name: '芸香',
  roleTag: '无盾重装弹球棕猫 · 翻滚冲刺 · 50%回能 · 满屏分裂',
  primaryColor: YUNXIANG_BROWN,
  accentColor: YUNXIANG_PINK,
  maxHp: BASELINE_HP.heavy,
  energyUnitX: 0,
  energyLossOnHit: 0,
  perfectGuardComboStep: 1,
  dashEnergyCost: 0,
  baseGuardGauge: 0,
  cannotGuard: true,
  visualStyle: 'yunxiang',
  skillUsableInStates: {
    skill2: ['hitstun'],
  },
  skillBuffs: {},
  customMoves: YUNXIANG_MOVES,
  skillNames: {
    skill1: '肉弹蹦蹦砸',
    skill2: '疯狂猫球弹射',
    skill3: '猫猫核爆分裂',
  },
};
