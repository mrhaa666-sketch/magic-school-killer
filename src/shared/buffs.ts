import { FPS } from './constants';
import type { BuffDefinition, BuffId, BuffInstance, Fighter } from './types';

export const BUFF_REGISTRY: Record<BuffId, BuffDefinition> = {
  // 正面 Buff：疾风印（天宫 朔专属示例，叠层加速 + 普攻额外充能，3技能可消耗强化）
  wind_mark: {
    id: 'wind_mark',
    name: '疾风印',
    shortLabel: '风印',
    kind: 'buff',
    color: '#38bdf8',
    maxStacks: 3,
    defaultDurationFrames: 12 * FPS,
    modifiers: {
      moveSpeedMultPerStack: 0.1,
      energyGainBonusPerStack: 0.3,
    },
  },

  // 正面 Buff：斗志（通用增伤 Buff，后续角色可直接复用）
  atk_up: {
    id: 'atk_up',
    name: '斗志',
    shortLabel: '攻↑',
    kind: 'buff',
    color: '#f59e0b',
    maxStacks: 3,
    defaultDurationFrames: 8 * FPS,
    modifiers: {
      damageDealtMultPerStack: 0.12,
    },
  },

  // 负面 Debuff：裂痕（绯村 凛专属示例，叠层易伤 + 格挡掉盾加速 + 减速，1技能可引爆）
  fracture: {
    id: 'fracture',
    name: '裂痕',
    shortLabel: '裂痕',
    kind: 'debuff',
    color: '#f43f5e',
    maxStacks: 3,
    defaultDurationFrames: 10 * FPS,
    modifiers: {
      damageTakenMultPerStack: 0.1,
      guardTakenMultPerStack: 0.25,
      moveSpeedMultPerStack: -0.1,
    },
  },

  // 负面 Debuff：灼蚀（通用持续掉血 DoT，后续角色可直接复用）
  burn: {
    id: 'burn',
    name: '灼蚀',
    shortLabel: '灼',
    kind: 'debuff',
    color: '#fb923c',
    maxStacks: 5,
    defaultDurationFrames: 6 * FPS,
    modifiers: {
      dotDamagePerSecondPerStack: 10,
    },
  },

  // 负面 Debuff：奶渍（南城 北笙专属：叠层减速，3技能满3层引爆破盾）
  milk_soak: {
    id: 'milk_soak',
    name: '奶渍',
    shortLabel: '奶渍',
    kind: 'debuff',
    color: '#e0f2fe',
    maxStacks: 3,
    defaultDurationFrames: 10 * FPS,
    modifiers: {
      moveSpeedMultPerStack: -0.1,
    },
  },

  // 负面 Debuff：影蚀（琴吹 未月专属：5s 内受黑影攻击额外削减 +35% 格挡条）
  shadow_corrode: {
    id: 'shadow_corrode',
    name: '影蚀',
    shortLabel: '影蚀',
    kind: 'debuff',
    color: '#9d6bf0',
    maxStacks: 1,
    defaultDurationFrames: 5 * FPS,
    modifiers: {
      guardTakenMultPerStack: 0.35,
    },
  },

  // 正面 Buff：影法杖（琴吹 未月专属：10s 内普攻黑影获得有弧度追踪效果）
  shadow_staff: {
    id: 'shadow_staff',
    name: '影法杖',
    shortLabel: '影杖',
    kind: 'buff',
    color: '#7c3aed',
    maxStacks: 1,
    defaultDurationFrames: 10 * FPS,
    modifiers: {},
  },
};

export interface AggregatedBuffStats {
  damageDealtMult: number;
  damageTakenMult: number;
  moveSpeedMult: number;
  energyGainBonus: number;
  guardTakenMult: number;
  dotDamagePerSecond: number;
}

export function getBuffStacks(f: Fighter, buffId: BuffId): number {
  const inst = f.buffs.find((b) => b.id === buffId);
  return inst ? inst.stacks : 0;
}

/**
 * 施加或叠层 Buff / Debuff（叠层时刷新持续时间）
 */
export function applyBuff(
  target: Fighter,
  buffId: BuffId,
  stacks = 1,
  durationFrames?: number,
): BuffInstance {
  const def = BUFF_REGISTRY[buffId];
  const dur = durationFrames ?? def.defaultDurationFrames;
  const existing = target.buffs.find((b) => b.id === buffId);

  if (existing) {
    existing.stacks = Math.min(def.maxStacks, existing.stacks + stacks);
    existing.remainingFrames = Math.max(existing.remainingFrames, dur);
    existing.maxDurationFrames = Math.max(existing.maxDurationFrames, dur);
    return existing;
  }

  const created: BuffInstance = {
    id: buffId,
    stacks: Math.min(def.maxStacks, Math.max(1, stacks)),
    remainingFrames: dur,
    maxDurationFrames: dur,
    dotTickCounter: 0,
  };
  target.buffs.push(created);
  return created;
}

/**
 * 消耗指定 Buff 的层数（默认消耗全部），返回实际消耗的层数
 */
export function consumeBuffStacks(
  target: Fighter,
  buffId: BuffId,
  maxToConsume?: number,
): number {
  const idx = target.buffs.findIndex((b) => b.id === buffId);
  if (idx === -1) return 0;

  const inst = target.buffs[idx];
  const consumed =
    maxToConsume === undefined ? inst.stacks : Math.min(inst.stacks, maxToConsume);
  inst.stacks -= consumed;
  if (inst.stacks <= 0) {
    target.buffs.splice(idx, 1);
  }
  return consumed;
}

/**
 * 聚合角色当前所有 Buff/Debuff 修正值（纯确定性）
 */
export function aggregateBuffStats(f: Fighter): AggregatedBuffStats {
  let damageDealtAdd = 0;
  let damageTakenAdd = 0;
  let moveSpeedAdd = 0;
  let energyGainBonus = 0;
  let guardTakenAdd = 0;
  let dotDamagePerSecond = 0;

  for (const inst of f.buffs) {
    const m = BUFF_REGISTRY[inst.id].modifiers;
    if (m.damageDealtMultPerStack) damageDealtAdd += m.damageDealtMultPerStack * inst.stacks;
    if (m.damageTakenMultPerStack) damageTakenAdd += m.damageTakenMultPerStack * inst.stacks;
    if (m.moveSpeedMultPerStack) moveSpeedAdd += m.moveSpeedMultPerStack * inst.stacks;
    if (m.energyGainBonusPerStack) energyGainBonus += m.energyGainBonusPerStack * inst.stacks;
    if (m.guardTakenMultPerStack) guardTakenAdd += m.guardTakenMultPerStack * inst.stacks;
    if (m.dotDamagePerSecondPerStack) {
      dotDamagePerSecond += m.dotDamagePerSecondPerStack * inst.stacks;
    }
  }

  return {
    damageDealtMult: Math.max(0.3, 1 + damageDealtAdd),
    damageTakenMult: Math.max(0.3, 1 + damageTakenAdd),
    moveSpeedMult: Math.max(0.45, Math.min(1.8, 1 + moveSpeedAdd)),
    energyGainBonus,
    guardTakenMult: Math.max(0.4, 1 + guardTakenAdd),
    dotDamagePerSecond,
  };
}

/**
 * 每帧更新角色身上的 Buff 剩余时长与 DoT 触发
 * 返回本帧因 DoT 造成的总伤害
 */
export function tickFighterBuffs(f: Fighter): number {
  let dotDamageThisFrame = 0;

  for (let i = f.buffs.length - 1; i >= 0; i--) {
    const inst = f.buffs[i];
    const def = BUFF_REGISTRY[inst.id];
    inst.remainingFrames--;

    if (def.modifiers.dotDamagePerSecondPerStack && inst.remainingFrames > 0) {
      inst.dotTickCounter++;
      if (inst.dotTickCounter >= FPS) {
        inst.dotTickCounter = 0;
        dotDamageThisFrame += Math.round(def.modifiers.dotDamagePerSecondPerStack * inst.stacks);
      }
    }

    if (inst.remainingFrames <= 0) {
      f.buffs.splice(i, 1);
    }
  }

  return dotDamageThisFrame;
}
