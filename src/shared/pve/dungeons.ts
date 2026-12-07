import type { CharacterPresetId } from '../skills';
import { EQUIPMENT_CATALOG, type EquipmentItem, type EquipmentRarity } from './equipment';

export interface DungeonConfig {
  id: string;
  difficultyTag: string;
  difficultyColor: string;
  name: string;
  subtitle: string;
  recommendedLevel: number;
  stage: 'rooftop' | 'courtyard' | 'gym';
  bossCharacterId: CharacterPresetId;
  bossHpMultiplier: number;
  rewardExp: number;
  dropCount: number;
  /** 各品质装备掉落权重 */
  rarityWeights: Record<EquipmentRarity, number>;
}

export const DUNGEON_LIST: DungeonConfig[] = [
  {
    id: 'dungeon_rooftop_1',
    difficultyTag: '普通',
    difficultyColor: '#22c55e',
    name: '夕阳天台 · 音浪初试',
    subtitle: '入门弹幕副本，适合刷取精良基础装备',
    recommendedLevel: 1,
    stage: 'rooftop',
    bossCharacterId: 'tianxi',
    bossHpMultiplier: 1.8,
    rewardExp: 80,
    dropCount: 1,
    rarityWeights: { common: 55, rare: 40, epic: 5, legendary: 0 },
  },
  {
    id: 'dungeon_courtyard_2',
    difficultyTag: '进阶',
    difficultyColor: '#0ea5e9',
    name: '樱花中庭 · 奶潮压境',
    subtitle: '中阶火力副本，概率产出强力史诗装备',
    recommendedLevel: 3,
    stage: 'courtyard',
    bossCharacterId: 'beisheng',
    bossHpMultiplier: 2.4,
    rewardExp: 140,
    dropCount: 1,
    rarityWeights: { common: 15, rare: 55, epic: 28, legendary: 2 },
  },
  {
    id: 'dungeon_gym_3',
    difficultyTag: '困难',
    difficultyColor: '#a855f7',
    name: '夜晚体育馆 · 绝响音剑',
    subtitle: '高密度弹幕首领战，稳定产出史诗并有概率出传说',
    recommendedLevel: 5,
    stage: 'gym',
    bossCharacterId: 'tianxi',
    bossHpMultiplier: 3.2,
    rewardExp: 220,
    dropCount: 2,
    rarityWeights: { common: 0, rare: 30, epic: 55, legendary: 15 },
  },
  {
    id: 'dungeon_abyss_4',
    difficultyTag: '深渊',
    difficultyColor: '#f43f5e',
    name: '终局天台 · 极境奶潮',
    subtitle: '极限弹幕与高韧性终局副本，高概率掉落传说神装',
    recommendedLevel: 8,
    stage: 'rooftop',
    bossCharacterId: 'beisheng',
    bossHpMultiplier: 4.0,
    rewardExp: 340,
    dropCount: 2,
    rarityWeights: { common: 0, rare: 10, epic: 50, legendary: 40 },
  },
];

export function getDungeonById(id: string): DungeonConfig | undefined {
  return DUNGEON_LIST.find((d) => d.id === id);
}

/** 根据副本掉落权重随机抽取装备 */
export function rollDungeonDrops(dungeon: DungeonConfig): EquipmentItem[] {
  const results: EquipmentItem[] = [];
  const rarities: EquipmentRarity[] = ['common', 'rare', 'epic', 'legendary'];
  const totalWeight = rarities.reduce((sum, r) => sum + (dungeon.rarityWeights[r] ?? 0), 0);

  for (let i = 0; i < dungeon.dropCount; i++) {
    let pick = Math.random() * totalWeight;
    let chosenRarity: EquipmentRarity = 'common';
    for (const r of rarities) {
      const w = dungeon.rarityWeights[r] ?? 0;
      if (pick < w) {
        chosenRarity = r;
        break;
      }
      pick -= w;
    }

    const pool = EQUIPMENT_CATALOG.filter((item) => item.rarity === chosenRarity);
    if (pool.length > 0) {
      const item = pool[Math.floor(Math.random() * pool.length)];
      results.push(item);
    }
  }
  return results;
}
