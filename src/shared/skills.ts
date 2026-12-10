import { BEISHENG_CHARACTER } from './characters/beisheng';
import { CHEN_CHARACTER } from './characters/chen';
import { GUMI_CHARACTER } from './characters/gumi';
import { HUIHUIKU_CHARACTER } from './characters/huihuiku';
import { MAOMAO_CHARACTER } from './characters/maomao';
import { MIYA_CHARACTER } from './characters/miya';
import { TIANXI_CHARACTER } from './characters/tianxi';
import { WEIYUE_CHARACTER } from './characters/weiyue';
import { YUNXIANG_CHARACTER } from './characters/yunxiang';
import { FPS, MAX_HP } from './constants';
import type { BasicAttackId, CharacterConfig, Fighter, SkillId, SkillMove } from './types';

export const BASIC_COMBO_ORDER: readonly BasicAttackId[] = [
  'atk1',
  'atk2',
  'atk3',
  'atk4',
  'atk5',
];

export type CharacterPresetId =
  | 'beisheng'
  | 'tianxi'
  | 'chen'
  | 'miya'
  | 'maomao'
  | 'huihuiku'
  | 'gumi'
  | 'yunxiang'
  | 'weiyue'
  | 'saku'
  | 'rin';

/**
 * 校园动漫风角色差异化模板
 * - 天宫 朔（连击型）：完挡接普攻直接从第 3 段起手，受击扣能 1，1技能可在僵直时强行释放
 * - 绯村 凛（反打型）：完挡接普攻直接从第 4 段起手，受击扣能 1.5，2技能可在僵直/击飞时强行释放
 */
export const CHARACTER_PRESETS: Record<CharacterPresetId, CharacterConfig> = {
  beisheng: BEISHENG_CHARACTER,
  tianxi: TIANXI_CHARACTER,
  chen: CHEN_CHARACTER,
  miya: MIYA_CHARACTER,
  maomao: MAOMAO_CHARACTER,
  huihuiku: HUIHUIKU_CHARACTER,
  gumi: GUMI_CHARACTER,
  yunxiang: YUNXIANG_CHARACTER,
  weiyue: WEIYUE_CHARACTER,
  saku: {
    id: 'saku',
    name: '天宫 朔',
    roleTag: '连击型 · 完挡3A · 1技解僵直',
    primaryColor: '#2563eb',
    accentColor: '#fb923c',
    maxHp: MAX_HP,
    energyUnitX: 1,
    energyLossOnHit: 0,
    perfectGuardComboStep: 3,
    dashEnergyCost: 0,
    skillUsableInStates: {
      skill1: ['hitstun'],
    },
    skillBuffs: {
      // 1技能命中叠 1 层「疾风印」（加速 + 普攻额外充能）
      skill1: {
        onHitSelfBuffs: [{ buffId: 'wind_mark', stacks: 1 }],
      },
      // 3技能释放时消耗全部「疾风印」：每层 +18% 伤害，满 3 层无视正面格挡！
      skill3: {
        stackSynergy: {
          source: 'self',
          buffId: 'wind_mark',
          minStacks: 1,
          consumeOnTrigger: true,
          damageBonusPerStack: 0.18,
          unblockableAtStacks: 3,
          triggerLabel: '疾风印爆发!',
        },
      },
    },
    skillNames: {
      skill1: '疾步冲拳',
      skill2: '苍空冲击波',
      skill3: '终结·天际连击',
    },
  },
  rin: {
    id: 'rin',
    name: '绯村 凛',
    roleTag: '反打型 · 完挡4A · 2技解击飞',
    primaryColor: '#1e293b',
    accentColor: '#f43f5e',
    maxHp: MAX_HP,
    energyUnitX: 1,
    energyLossOnHit: 0,
    perfectGuardComboStep: 4,
    dashEnergyCost: 0,
    skillUsableInStates: {
      skill2: ['hitstun', 'launched'],
    },
    skillBuffs: {
      // 2技能命中给敌人挂 1 层「裂痕」（易伤 + 格挡掉盾加速 + 减速）
      skill2: {
        onHitTargetBuffs: [{ buffId: 'fracture', stacks: 1 }],
      },
      // 1技能命中身上有 >=2 层「裂痕」的敌人时引爆：每层追加 45 伤 + 额外削 1.5 能量！
      skill1: {
        stackSynergy: {
          source: 'target',
          buffId: 'fracture',
          minStacks: 2,
          consumeOnTrigger: true,
          bonusFlatDamagePerStack: 45,
          energyDrainTargetOnTrigger: 1.5,
          triggerLabel: '裂痕引爆!',
        },
      },
    },
    skillNames: {
      skill1: '绯闪突刺',
      skill2: '星爆震荡',
      skill3: '终结·绯红绝响',
    },
  },
};

export const CHARACTER_LIST: CharacterConfig[] = [
  CHARACTER_PRESETS.beisheng,
  CHARACTER_PRESETS.tianxi,
  CHARACTER_PRESETS.chen,
  CHARACTER_PRESETS.miya,
  CHARACTER_PRESETS.maomao,
  CHARACTER_PRESETS.huihuiku,
  CHARACTER_PRESETS.gumi,
  CHARACTER_PRESETS.yunxiang,
  CHARACTER_PRESETS.weiyue,
  CHARACTER_PRESETS.saku,
  CHARACTER_PRESETS.rin,
];

export function getFighterMove(f: Fighter, skillId: SkillId): SkillMove {
  if (f.formFrames > 0 && f.config.formMoves?.[skillId]) {
    return f.config.formMoves[skillId]!;
  }
  if (skillId === 'skill3' && f.config.gunShotMove) {
    // 若当前正在播 3 技能动作，按本次释放类型返回（避免最后一发打空瞬间切回上膛动作）；否则按弹匣是否还有子弹决定
    if (f.state === 'attack' && f.currentSkill === 'skill3') {
      if (f.lastSkill3WasShot) return f.config.gunShotMove;
    } else if (f.ammoCount > 0) {
      return f.config.gunShotMove;
    }
  }
  if (f.config.stanceMoves?.[f.stance]?.[skillId]) {
    return f.config.stanceMoves[f.stance]![skillId]!;
  }
  return f.config.customMoves?.[skillId] ?? SKILLS[skillId];
}

export const SKILLS: Record<SkillId, SkillMove> = {
  // 1A: 快起手直拳（不攒能量）
  atk1: {
    id: 'atk1',
    name: '一段·直拳',
    totalFrames: 17,
    activeStart: 5,
    activeEnd: 9,
    cancelStart: 8,
    nextCombo: 'atk2',
    hitboxOffsetX: 28,
    hitboxOffsetZ: 34,
    hitboxW: 64,
    hitboxH: 52,
    depthY: 30,
    dashStart: 3,
    dashEnd: 7,
    dashSpeedX: 3.0,
    damage: 30,
    knockbackX: 4.0,
    launchZ: 0,
    hitstun: 19,
    hitstop: 4,
    protectionGain: 7,
    energyGainMultiplier: 0,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: false,
    shake: 2,
  },

  // 2A: 侧踢（攒 1x 能量）
  atk2: {
    id: 'atk2',
    name: '二段·侧踢',
    totalFrames: 19,
    activeStart: 6,
    activeEnd: 10,
    cancelStart: 10,
    nextCombo: 'atk3',
    hitboxOffsetX: 30,
    hitboxOffsetZ: 30,
    hitboxW: 72,
    hitboxH: 56,
    depthY: 32,
    dashStart: 4,
    dashEnd: 8,
    dashSpeedX: 4.2,
    damage: 38,
    knockbackX: 4.8,
    launchZ: 0,
    hitstun: 21,
    hitstop: 4,
    protectionGain: 9,
    energyGainMultiplier: 1,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: false,
    shake: 3,
  },

  // 3A: 上挑（攒 2x 能量，微浮空 + 扫地）
  atk3: {
    id: 'atk3',
    name: '三段·升空挑',
    totalFrames: 23,
    activeStart: 7,
    activeEnd: 12,
    cancelStart: 12,
    nextCombo: 'atk4',
    hitboxOffsetX: 26,
    hitboxOffsetZ: 10,
    hitboxW: 76,
    hitboxH: 92,
    depthY: 36,
    dashStart: 5,
    dashEnd: 10,
    dashSpeedX: 5.0,
    damage: 46,
    knockbackX: 4.2,
    launchZ: 10.5,
    hitstun: 24,
    hitstop: 5,
    protectionGain: 12,
    energyGainMultiplier: 2,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    shake: 4,
  },

  // 4A: 空中追击连踢（攒 3x 能量）
  atk4: {
    id: 'atk4',
    name: '四段·连环踢',
    totalFrames: 25,
    activeStart: 7,
    activeEnd: 13,
    cancelStart: 13,
    nextCombo: 'atk5',
    hitboxOffsetX: 28,
    hitboxOffsetZ: 16,
    hitboxW: 82,
    hitboxH: 96,
    depthY: 38,
    dashStart: 5,
    dashEnd: 11,
    dashSpeedX: 5.8,
    damage: 56,
    knockbackX: 4.8,
    launchZ: 11.8,
    hitstun: 26,
    hitstop: 6,
    protectionGain: 14,
    energyGainMultiplier: 3,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    shake: 5,
  },

  // 5A: 终结重击（攒 4x 能量，高击飞）
  atk5: {
    id: 'atk5',
    name: '五段·回旋重击',
    totalFrames: 32,
    activeStart: 9,
    activeEnd: 16,
    cancelStart: 20,
    hitboxOffsetX: 30,
    hitboxOffsetZ: 8,
    hitboxW: 94,
    hitboxH: 96,
    depthY: 40,
    dashStart: 6,
    dashEnd: 13,
    dashSpeedX: 6.8,
    damage: 78,
    knockbackX: 12.0,
    launchZ: 14.0,
    hitstun: 30,
    hitstop: 8,
    protectionGain: 20,
    energyGainMultiplier: 4,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    guardDamageMultiplier: 1.25,
    shake: 8,
  },

  // 空中普攻：滞空斜劈/下砸，起手快、可打地面目标、落地无缝接地面连段
  airAtk: {
    id: 'airAtk',
    name: '空中·凌空斩',
    totalFrames: 20,
    activeStart: 4,
    activeEnd: 12,
    cancelStart: 12,
    hitboxOffsetX: 16,
    hitboxOffsetZ: -18,
    hitboxW: 96,
    hitboxH: 96,
    depthY: 44,
    dashStart: 3,
    dashEnd: 9,
    dashSpeedX: 5.5,
    damage: 48,
    knockbackX: 6.5,
    launchZ: 8.5,
    hitstun: 20,
    hitstop: 5,
    protectionGain: 8,
    energyGainMultiplier: 0,
    flatEnergyGain: 1,
    energyCost: 0,
    cooldownFrames: 0,
    canHitGround: true,
    shake: 4,
  },

  // 1技能：消耗 2 能量，突进起手
  skill1: {
    id: 'skill1',
    name: '一技能·疾步冲拳',
    totalFrames: 34,
    activeStart: 7,
    activeEnd: 20,
    cancelStart: 23,
    hitboxOffsetX: 16,
    hitboxOffsetZ: 12,
    hitboxW: 94,
    hitboxH: 88,
    depthY: 42,
    dashStart: 6,
    dashEnd: 19,
    dashSpeedX: 14.5,
    damage: 105,
    knockbackX: 7.0,
    launchZ: 13.5,
    hitstun: 30,
    hitstop: 7,
    protectionGain: 22,
    energyGainMultiplier: 0,
    energyCost: 2,
    cooldownFrames: 1 * FPS,
    canHitGround: true,
    superArmor: true,
    shake: 8,
  },

  // 2技能：消耗 5 能量，震荡反打 + 远程冲击波
  skill2: {
    id: 'skill2',
    name: '二技能·苍空冲击波',
    totalFrames: 28,
    activeStart: 6,
    activeEnd: 13,
    cancelStart: 20,
    hitboxOffsetX: -36,
    hitboxOffsetZ: 4,
    hitboxW: 112,
    hitboxH: 108,
    depthY: 50,
    damage: 135,
    knockbackX: 9.5,
    launchZ: 13.0,
    hitstun: 30,
    hitstop: 8,
    protectionGain: 24,
    energyGainMultiplier: 0,
    energyCost: 5,
    cooldownFrames: 1.5 * FPS,
    canHitGround: true,
    superArmor: true,
    invincibleEnd: 12,
    shake: 9,
    projectile: {
      spawnFrame: 9,
      offsetX: 52,
      offsetZ: 48,
      speedX: 14.0,
      width: 70,
      height: 56,
      depthY: 48,
      lifeFrames: 48,
      color: '#38bdf8',
      coreColor: '#ffffff',
    },
  },

  // 3技能：消耗 10 能量，终结爆发
  skill3: {
    id: 'skill3',
    name: '三技能·终结爆发',
    totalFrames: 54,
    activeStart: 12,
    activeEnd: 34,
    cancelStart: 48,
    hitboxOffsetX: -30,
    hitboxOffsetZ: 0,
    hitboxW: 240,
    hitboxH: 155,
    depthY: 92,
    dashStart: 10,
    dashEnd: 24,
    dashSpeedX: 9.2,
    damage: 295,
    knockbackX: 15.5,
    launchZ: 17.5,
    hitstun: 44,
    hitstop: 14,
    protectionGain: 45,
    energyGainMultiplier: 0,
    energyCost: 10,
    cooldownFrames: 2 * FPS,
    canHitGround: true,
    superArmor: true,
    invincibleEnd: 34,
    guardDamageMultiplier: 1.6,
    shake: 16,
  },
};
