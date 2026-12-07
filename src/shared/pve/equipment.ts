export type EquipmentSlot = 'weapon' | 'armor' | 'accessory';
export type EquipmentRarity = 'common' | 'rare' | 'epic' | 'legendary';

export interface EquipmentStats {
  maxHpFlat?: number;
  guardFlat?: number;
  atkPct?: number; // 攻击力加成（如 0.15 表示 +15%）
  toughnessDmgPct?: number; // 对 Boss 破韧效率加成
  energyGainPct?: number; // 普攻回能效率加成
  cdrPct?: number; // 技能冷却缩减
  moveSpeedPct?: number; // 移动速度加成
}

export interface EquipmentItem {
  id: string;
  name: string;
  slot: EquipmentSlot;
  rarity: EquipmentRarity;
  description: string;
  stats: EquipmentStats;
}

export interface ComputedPveBonuses {
  level: number;
  /** 全角色统一的等级百分比乘区 */
  maxHpMult: number;
  guardMult: number;
  /** 装备词条提供的固定值加成 */
  maxHpFlat: number;
  guardFlat: number;
  atkMult: number;
  toughnessDmgMult: number;
  energyGainMult: number;
  cooldownMult: number;
  moveSpeedMult: number;
}

/**
 * 全角色统一等级成长比例（所有角色严格共享同一套比例，保证强度平衡）：
 * - 每升 1 级（超过 Lv.1）：生命 +4% / 护盾 +2% / 攻击 +4% / 破韧 +2.5%
 */
export const LEVEL_SCALING_PER_LEVEL = {
  hpPct: 0.04,
  guardPct: 0.02,
  atkPct: 0.04,
  toughnessDmgPct: 0.025,
} as const;

export const RARITY_META: Record<
  EquipmentRarity,
  { label: string; color: string; bg: string }
> = {
  common: { label: '普通', color: '#64748b', bg: '#f1f5f9' },
  rare: { label: '精良', color: '#0284c7', bg: '#e0f2fe' },
  epic: { label: '史诗', color: '#7c3aed', bg: '#ede9fe' },
  legendary: { label: '传说', color: '#d97706', bg: '#fef3c7' },
};

export const SLOT_LABEL: Record<EquipmentSlot, string> = {
  weapon: '武器',
  armor: '护甲',
  accessory: '饰品',
};

/** 预置 12 件校园 PVE 装备（普通 / 精良 / 史诗 / 传说各 3 件） */
export const EQUIPMENT_CATALOG: EquipmentItem[] = [
  // ===== 武器槽 =====
  {
    id: 'wp_campus_baton',
    name: '社团练习指挥棒',
    slot: 'weapon',
    rarity: 'common',
    description: '轻巧顺手的社团基础装备，略微提升输出与破韧。',
    stats: { atkPct: 0.08, toughnessDmgPct: 0.08 },
  },
  {
    id: 'wp_milk_nozzle',
    name: '奶香加压喷嘴',
    slot: 'weapon',
    rarity: 'rare',
    description: '改造过的加压喷口，让每次命中都更具穿透力。',
    stats: { atkPct: 0.16, toughnessDmgPct: 0.15 },
  },
  {
    id: 'wp_silver_tuning_fork',
    name: '银紫共鸣音叉',
    slot: 'weapon',
    rarity: 'epic',
    description: '月城家传的共鸣音叉，大幅提升伤害与破韧速度。',
    stats: { atkPct: 0.28, toughnessDmgPct: 0.25 },
  },
  {
    id: 'wp_afterschool_finale',
    name: '绝响·放学后终章',
    slot: 'weapon',
    rarity: 'legendary',
    description: '凝聚夕阳天台决斗之魂的传说武装，摧枯拉朽。',
    stats: { atkPct: 0.42, toughnessDmgPct: 0.4, energyGainPct: 0.1 },
  },

  // ===== 护甲槽 =====
  {
    id: 'ar_student_blazer',
    name: '整洁校园西装',
    slot: 'armor',
    rarity: 'common',
    description: '标准银边校服外套，提供基础生命与格挡加成。',
    stats: { maxHpFlat: 120, guardFlat: 15 },
  },
  {
    id: 'ar_rooftop_windbreaker',
    name: '天台防风外套',
    slot: 'armor',
    rarity: 'rare',
    description: '常年在风口天台切磋的护身披风，格挡更稳固。',
    stats: { maxHpFlat: 240, guardFlat: 30 },
  },
  {
    id: 'ar_discipline_coat',
    name: '风纪委员长礼装',
    slot: 'armor',
    rarity: 'epic',
    description: '绣有金银纹章的特制礼装，极大提高生存容错。',
    stats: { maxHpFlat: 400, guardFlat: 45 },
  },
  {
    id: 'ar_sunset_aegis',
    name: '黄昏星穹校服',
    slot: 'armor',
    rarity: 'legendary',
    description: '传说级校园礼服，拥有傲视弹幕的厚重生命与护盾。',
    stats: { maxHpFlat: 620, guardFlat: 65, cdrPct: 0.08 },
  },

  // ===== 饰品槽 =====
  {
    id: 'ac_milk_charm',
    name: '奶瓶小挂件',
    slot: 'accessory',
    rarity: 'common',
    description: '可爱的便携挂件，略微加快能量回复与步频。',
    stats: { energyGainPct: 0.1, moveSpeedPct: 0.05 },
  },
  {
    id: 'ac_ribbon_brooch',
    name: '深蓝蝴蝶结胸针',
    slot: 'accessory',
    rarity: 'rare',
    description: '优雅精致的领结胸针，优化技能循环与移速。',
    stats: { energyGainPct: 0.18, cdrPct: 0.1, moveSpeedPct: 0.08 },
  },
  {
    id: 'ac_council_badge',
    name: '学生会星耀徽章',
    slot: 'accessory',
    rarity: 'epic',
    description: '象征校园顶点的荣誉徽章，大幅缩短技能冷却。',
    stats: { energyGainPct: 0.28, cdrPct: 0.18, moveSpeedPct: 0.12 },
  },
  {
    id: 'ac_eternal_score',
    name: '星夜永奏乐谱',
    slot: 'accessory',
    rarity: 'legendary',
    description: '传说饰品，带来极致回能、超短冷却与灵动步法。',
    stats: { energyGainPct: 0.4, cdrPct: 0.26, moveSpeedPct: 0.16, atkPct: 0.12 },
  },
];

export const EQUIPMENT_BY_ID: Record<string, EquipmentItem> = Object.fromEntries(
  EQUIPMENT_CATALOG.map((item) => [item.id, item]),
);

/** 等级升级所需经验（Lv.1 -> Lv.2 需要 100，之后每级 +50） */
export function getExpForNextLevel(level: number): number {
  return 100 + Math.max(0, level - 1) * 50;
}

/**
 * 汇总 PVE 模式下的装备 + 等级属性加成（PVP 模式严禁调用此结果）
 * - 所有角色使用同一套等级百分比加成比例（LEVEL_SCALING_PER_LEVEL）
 */
export function computePveBonuses(
  equippedIds: Partial<Record<EquipmentSlot, string>>,
  playerLevel: number,
): ComputedPveBonuses {
  const safeLevel = Math.max(1, Math.floor(playerLevel));
  const extraLevels = safeLevel - 1;
  const maxHpMult = 1 + extraLevels * LEVEL_SCALING_PER_LEVEL.hpPct;
  const guardMult = 1 + extraLevels * LEVEL_SCALING_PER_LEVEL.guardPct;

  let maxHpFlat = 0;
  let guardFlat = 0;
  let atkPct = extraLevels * LEVEL_SCALING_PER_LEVEL.atkPct;
  let toughnessDmgPct = extraLevels * LEVEL_SCALING_PER_LEVEL.toughnessDmgPct;
  let energyGainPct = 0;
  let cdrPct = 0;
  let moveSpeedPct = 0;

  for (const slot of ['weapon', 'armor', 'accessory'] as EquipmentSlot[]) {
    const id = equippedIds[slot];
    if (!id) continue;
    const item = EQUIPMENT_BY_ID[id];
    if (!item) continue;
    maxHpFlat += item.stats.maxHpFlat ?? 0;
    guardFlat += item.stats.guardFlat ?? 0;
    atkPct += item.stats.atkPct ?? 0;
    toughnessDmgPct += item.stats.toughnessDmgPct ?? 0;
    energyGainPct += item.stats.energyGainPct ?? 0;
    cdrPct += item.stats.cdrPct ?? 0;
    moveSpeedPct += item.stats.moveSpeedPct ?? 0;
  }

  return {
    level: safeLevel,
    maxHpMult,
    guardMult,
    maxHpFlat,
    guardFlat,
    atkMult: 1 + atkPct,
    toughnessDmgMult: 1 + toughnessDmgPct,
    energyGainMult: 1 + energyGainPct,
    cooldownMult: Math.max(0.45, 1 - cdrPct),
    moveSpeedMult: 1 + moveSpeedPct,
  };
}
