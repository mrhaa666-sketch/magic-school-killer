export type DifficultyId = 'beginner' | 'insider' | 'reverser';

export interface DifficultyProfile {
  id: DifficultyId;
  name: string;
  tagline: string;
  color: string;
  /** 敌人数值倍率 */
  enemyHpMult: number;
  enemyAtkMult: number;
  enemyToughnessMult: number;
  enemyDanmakuCooldownMult: number;
  enemyDanmakuSpeedMult: number;
  enemyWarningLeadMult: number;
  /** 敌人 AI 策略差异 */
  aiAttackIntervalScale: number;
  aiGuardChanceScale: number;
  aiSkillAggressionScale: number;
  aiComboFollowupChance: number;
  aiCanUseSubstitution: boolean;
  aiCanAirEvade: boolean;
  /** 通关经验奖励倍率 */
  expRewardMult: number;
}

export const DIFFICULTY_PROFILES: Record<DifficultyId, DifficultyProfile> = {
  beginner: {
    id: 'beginner',
    name: '初心者',
    tagline: '轻松体验剧情与连招，敌人出招较缓且不交替身',
    color: '#22c55e',
    enemyHpMult: 0.78,
    enemyAtkMult: 0.72,
    enemyToughnessMult: 0.78,
    enemyDanmakuCooldownMult: 1.35,
    enemyDanmakuSpeedMult: 0.85,
    enemyWarningLeadMult: 1.2,
    aiAttackIntervalScale: 1.55,
    aiGuardChanceScale: 0.4,
    aiSkillAggressionScale: 0.6,
    aiComboFollowupChance: 0.45,
    aiCanUseSubstitution: false,
    aiCanAirEvade: false,
    expRewardMult: 0.9,
  },
  insider: {
    id: 'insider',
    name: '入局者',
    tagline: '标准动作博弈节奏，敌人会格挡、追击并择机交替身',
    color: '#38bdf8',
    enemyHpMult: 1.0,
    enemyAtkMult: 1.0,
    enemyToughnessMult: 1.0,
    enemyDanmakuCooldownMult: 1.0,
    enemyDanmakuSpeedMult: 1.0,
    enemyWarningLeadMult: 1.0,
    aiAttackIntervalScale: 1.0,
    aiGuardChanceScale: 1.0,
    aiSkillAggressionScale: 1.0,
    aiComboFollowupChance: 0.78,
    aiCanUseSubstitution: true,
    aiCanAirEvade: true,
    expRewardMult: 1.0,
  },
  reverser: {
    id: 'reverser',
    name: '逆转者',
    tagline: '高强度 Boss 与 AI 压迫，高收益极限挑战',
    color: '#f43f5e',
    enemyHpMult: 1.38,
    enemyAtkMult: 1.32,
    enemyToughnessMult: 1.35,
    enemyDanmakuCooldownMult: 0.75,
    enemyDanmakuSpeedMult: 1.18,
    enemyWarningLeadMult: 0.86,
    aiAttackIntervalScale: 0.68,
    aiGuardChanceScale: 1.45,
    aiSkillAggressionScale: 1.4,
    aiComboFollowupChance: 0.95,
    aiCanUseSubstitution: true,
    aiCanAirEvade: true,
    expRewardMult: 1.35,
  },
};

export const DIFFICULTY_ORDER: readonly DifficultyId[] = [
  'beginner',
  'insider',
  'reverser',
];

export function getDifficultyProfile(id?: DifficultyId): DifficultyProfile {
  if (id && DIFFICULTY_PROFILES[id]) {
    return DIFFICULTY_PROFILES[id];
  }
  return DIFFICULTY_PROFILES.insider;
}
