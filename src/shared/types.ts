export type PlayerId = 0 | 1;
export type Facing = 1 | -1;

export type FighterStateName =
  | 'idle'
  | 'move'
  | 'jump'
  | 'guard'
  | 'guardBreak'
  | 'attack'
  | 'hitstun'
  | 'launched'
  | 'knockdown'
  | 'wakeup'
  | 'ko';

export type BasicAttackId = 'atk1' | 'atk2' | 'atk3' | 'atk4' | 'atk5';
export type SkillId = BasicAttackId | 'airAtk' | 'skill1' | 'skill2' | 'skill3';

export type BuffId = 'wind_mark' | 'atk_up' | 'fracture' | 'burn' | 'milk_soak' | 'shadow_corrode' | 'shadow_staff';
export type BuffKind = 'buff' | 'debuff';

export interface BuffModifiers {
  damageDealtMultPerStack?: number;
  damageTakenMultPerStack?: number;
  moveSpeedMultPerStack?: number;
  energyGainBonusPerStack?: number;
  guardTakenMultPerStack?: number;
  dotDamagePerSecondPerStack?: number;
}

export interface BuffDefinition {
  id: BuffId;
  name: string;
  shortLabel: string;
  kind: BuffKind;
  color: string;
  maxStacks: number;
  defaultDurationFrames: number;
  modifiers: BuffModifiers;
}

export interface BuffInstance {
  id: BuffId;
  stacks: number;
  remainingFrames: number;
  maxDurationFrames: number;
  dotTickCounter: number;
}

export interface SkillBuffGrant {
  buffId: BuffId;
  stacks: number;
  durationFrames?: number;
}

/**
 * 技能与 Buff/Debuff 层数的联动规则：
 * - source: 读取自身('self')还是目标('target')身上的层数
 * - minStacks: 触发的最低层数阈值
 * - consumeOnTrigger: 触发后是否消耗掉全部层数（引爆）
 * - damageBonusPerStack: 每层附加伤害倍率（如 0.18 = +18%/层）
 * - bonusFlatDamagePerStack: 每层附加固定爆发伤害
 * - energyDrainTargetOnTrigger: 触发时额外削减目标的能量
 * - unblockableAtStacks: 达到指定层数时本次技能无视正面格挡
 */
export interface SkillStackSynergy {
  source: 'self' | 'target';
  buffId: BuffId;
  minStacks: number;
  consumeOnTrigger?: boolean;
  damageBonusPerStack?: number;
  bonusFlatDamagePerStack?: number;
  energyDrainTargetOnTrigger?: number;
  unblockableAtStacks?: number;
  triggerLabel?: string;
}

export interface SkillBuffConfig {
  onCastSelfBuffs?: SkillBuffGrant[];
  onHitSelfBuffs?: SkillBuffGrant[];
  onHitTargetBuffs?: SkillBuffGrant[];
  stackSynergy?: SkillStackSynergy;
}

export type BufferedAction = 'attack' | 'skill1' | 'skill2' | 'skill3' | 'domain' | null;

export interface InputFrame {
  moveX: -1 | 0 | 1;
  moveY: -1 | 0 | 1;
  attack: boolean;
  skill1: boolean;
  skill2: boolean;
  skill3: boolean;
  domain: boolean;
  guard: boolean;
  dash: boolean;
  jump: boolean;
}

export interface Box3D {
  x: number;
  w: number;
  z: number;
  h: number;
  y: number;
  depthY: number;
}

export interface ProjectileSpec {
  spawnFrame: number;
  offsetX: number;
  offsetZ: number;
  speedX: number;
  width: number;
  height: number;
  depthY: number;
  lifeFrames: number;
  color: string;
  coreColor: string;
}

export interface SkillMove {
  id: SkillId;
  name: string;
  totalFrames: number;
  activeStart: number;
  activeEnd: number;
  cancelStart: number;
  nextCombo?: BasicAttackId;
  // 判定框 (相对角色面向)
  hitboxOffsetX: number;
  hitboxOffsetZ: number;
  hitboxW: number;
  hitboxH: number;
  depthY: number;
  // 自身位移
  dashStart?: number;
  dashEnd?: number;
  dashSpeedX?: number;
  // 命中效果
  damage: number;
  knockbackX: number;
  launchZ: number;
  // 击飞概率（0..1，缺省为 1；未触发击飞时改为纯水平击退）
  launchChance?: number;
  hitstun: number;
  hitstop: number;
  protectionGain: number;
  // 能量相关：
  // - energyGainMultiplier > 0 时按 multiplier * energyUnitX 充能
  // - flatEnergyGain > 0 时命中直接固定回能（如北笙 3A 回3、4A 回2、5A 回3、2A 每跳回0.25）
  energyGainMultiplier: number;
  flatEnergyGain?: number;
  energyCost: number;
  cooldownFrames: number;
  canHitGround: boolean;
  superArmor?: boolean;
  invincibleEnd?: number;
  // 按住引导型招式（如北笙 2A：按住普攻最长持续到 channelMaxFrames，松开提前收招）
  holdChannel?: {
    minFrames: number;
    maxFrames: number;
    hitIntervalFrames: number;
  };
  // 多段判定间隔（如北笙 3 技能巨量奶波：在 activeStart..activeEnd 期间每隔 N 帧重新判定一次）
  multiHitInterval?: number;
  // 无僵直纯击退（hitstun === 0 时只扣血/击退，不打断对手动作）
  noStun?: boolean;
  // 蓄力提示帧数（用于渲染蓄力光环）
  chargeFrames?: number;
  // 远程定位攻击（如恬溪 2A 敌脚下地涌音波 / 3A 天降声波 / 4A 空中音波炸弹）
  targetFootTrack?: {
    maxRangeX: number;
    maxRangeY: number;
    radiusX: number;
    effectKind?: 'sonicPillar' | 'sonicSkyDrop' | 'sonicBomb';
    fallbackOffsetX?: number;
  };
  // 化声穿身绕后技（如恬溪 2 技能：飞向敌人并穿过敌人身后显形）
  phaseThrough?: {
    triggerFrame: number;
    behindOffsetX: number;
  };
  // 召唤物配置（如恬溪 1 技能：召唤两只小恬溪持续发射短距音波）
  summonSpec?: {
    spawnFrame: number;
    count: number;
    durationFrames: number;
    fireIntervalFrames: number;
    damage: number;
    rangeX: number;
  };
  // 开启变身/强化形态（如恬溪 3 技能：12 秒内切换为音剑特殊普攻 + 双倍格挡条）
  activateFormFrames?: number;
  // 预留给后续角色设计的破防/抓取标签
  guardDamageMultiplier?: number;
  unblockable?: boolean;
  // 二段追加判定（如泷泽辰 1 技能：冲刺 45 + 下砸 80；琴吹未夜 4A/5A 二段）
  secondHit?: {
    activeStart: number;
    activeEnd: number;
    hitboxOffsetX: number;
    hitboxOffsetZ: number;
    hitboxW: number;
    hitboxH: number;
    depthY: number;
    damage: number;
    knockbackX: number;
    launchZ: number;
    hitstun: number;
    hitstop: number;
    shake?: number;
    flatEnergyGain?: number;
    protectionGain?: number;
    noStun?: boolean;
    effectKind?: EffectKind;
    effectColor?: string;
  };
  // 正反手姿态切换技（如琴吹未夜 1 技能：取消窗内无缝切姿态并续接下一段普攻）
  stanceToggle?: boolean;
  // 强化招架弹反技（如琴吹未夜 2 技能：60 帧完挡架势 + 18 帧空招硬直 + 抓取破招）
  parrySpec?: {
    activeFrames: number;
    recoveryFrames: number;
    counterDamage: number;
    counterStunFrames: number;
    counterKnockbackX: number;
    bonusEnergyGain: number;
  };
  // 弹匣上膛技（如琴吹未夜 3 技能：上膛吃光剩余额外能量加子弹，打空后进 CD）
  gunReloadSpec?: {
    baseAmmo: number;
    cooldownAfterEmptyFrames: number;
    shotCooldownFrames: number;
  };
  // 命中累计黄保值并在达到阈值时触发黄保落地保护
  triggerYellowGuard?: boolean;
  // 飞行道具独立伤害覆盖（如泷泽辰 2 技能：本体拔刀斩 45 + 飞出剑气 55）
  projectileDamageOverride?: number;
  // 抓取连砸技（如泷泽辰 3 技能：抓到后控住敌人并按帧触发 3 段下砸）
  grabSlam?: {
    slamFrames: number[];
    slamDamage: number;
    holdOffsetX: number;
    releaseKnockbackX: number;
    releaseLaunchZ: number;
    slamShake?: number;
  };
  // 允许在受击/击飞等异常状态下强行使用的状态列表
  usableInStates?: FighterStateName[];
  shake?: number;
  projectile?: ProjectileSpec;
  // 朝凪猫猫专属声明式弹幕/蓄力/流星/星幕/巨猫雨扩展
  selfEnergyOnCast?: number;
  starBurstSpec?: {
    frames: number[];
    damage: number;
    flatEnergyGain?: number;
    speedX: number;
  };
  spiralStarSpec?: {
    spawnFrame: number;
    smallDamage: number;
    speedX: number;
    ampZ: number;
  };
  starSplitSpec?: {
    count: number;
    damage: number;
    speedMin: number;
    speedMax: number;
    lifeFrames: number;
  };
  starMeteorSpec?: {
    spawnFrames: number[];
    damage: number;
    radiusX: number;
    radiusY: number;
    warningLeadFrames: number;
    maxRangeX: number;
  };
  starOrbitSpec?: {
    spawnFrame: number;
    count: number;
    damage: number;
    orbitFrames: number;
    launchSpeed: number;
  };
  catHeadRainSpec?: {
    triggerFrame: number;
    durationFrames: number;
    fireIntervalFrames: number;
    bulletDamage: number;
    bulletSpeedX: number;
  };
  // 绘绘骷专属声明式扩展：4A 扇形落叶连射 / 1 技全屏地脉木刺 / 2 技插地引导治疗+树藤护甲 / 3 技场地中央万叶古树
  leafVolleySpec?: {
    frames: number[];
    damage: number;
    knockbackX: number;
    flatEnergyGain: number;
    speedX: number;
  };
  rootSpikeSpec?: {
    spawnFrame: number;
    warningLeadFrames: number;
    damage: number;
    radiusX: number;
    radiusY: number;
    hitstun: number;
    knockbackX: number;
    launchZ: number;
    protectionGain: number;
  };
  healChannelSpec?: {
    startFrame: number;
    instantHeal: number;
    tickHeal: number;
    tickIntervalFrames: number;
    tickCount: number;
    vineArmorHits: number;
  };
  ancientTreeSpec?: {
    spawnFrame: number;
    durationFrames: number;
    fireIntervalFrames: number;
    leafDamage: number;
    leafSpeedMin: number;
    leafSpeedMax: number;
    maxActiveLeaves: number;
  };
  // 晓月鴣糸专属声明式扩展：4A X形双空间斩 / 5A 三道前飞空间斩 / 1技八方裂斩 / 2技五连空间斩 / 3技合围裂空
  spatialXSlashSpec?: {
    spawnFrames: [number, number];
    offsetX: number;
    offsetZ: number;
    length: number;
    damage: number;
    flatEnergyGain: number;
  };
  spatialFanSpec?: {
    spawnFrame: number;
    angles: number[];
    damage: number;
    capDamage: number;
    speed: number;
    lifeFrames: number;
    slashLength: number;
    flatEnergyGain: number;
  };
  spatialOctaSpec?: {
    waves: number[];
    slashesPerWave: number;
    radiusX: number;
    radiusY: number;
    warningFrames: number;
    damage: number;
    capDamage: number;
  };
  spatialRapidSpec?: {
    frames: number[];
    angles: number[];
    damage: number;
    speed: number;
    lifeFrames: number;
    slashLength: number;
  };
  spatialConvergeSpec?: {
    triggerFrame: number;
    durationFrames: number;
    intervalFrames: number;
    warningFrames: number;
    damage: number;
  };
  // 芸香专属：概率回能（如 0.5 = 50% 概率回 flatEnergyGain 点能量）
  energyGainChance?: number;
  // 芸香 1 技：肉弹蹦蹦砸（高高蹦起砸地 + 连续弹跳，中心高伤 / 边缘低伤）
  bounceSlamSpec?: {
    bounces: number;
    initialVz: number;
    bounceVz: number;
    forwardSpeed: number;
    centerRadiusX: number;
    centerRadiusY: number;
    edgeRadiusX: number;
    edgeRadiusY: number;
    centerDamage: number;
    edgeDamage: number;
    hitCooldownFrames: number;
  };
  // 芸香 2 技：疯狂猫球弹射（高速冲墙并四壁极速连弹，反弹后增伤）
  wallRicochetSpec?: {
    durationFrames: number;
    maxBounces: number;
    speed: number;
    initialDamage: number;
    bouncedDamage: number;
    hitCooldownFrames: number;
  };
  // 芸香 3 技：猫猫核爆分裂（本体爆炸隐身复原 + 5->10->20->40 梯度撞墙分裂）
  catSplitBurstSpec?: {
    hiddenFrames: number;
    initialCount: number;
    maxSplits: number;
    tierDamages: [number, number, number, number];
    tierRadii: [number, number, number, number];
    speedMin: number;
    speedMax: number;
    hitCooldownFrames: number;
    maxLifeFrames: number;
  };
  // 琴吹未月专属声明式扩展：1A 身后黑影雾气 / 3A 上方斜坠击落 / 4A 五影环射 / 5A 中心黑影巨浪 / 1技影法杖 / 2技X形穿刺 / 3技螺旋地爆
  shadowAutoAimSpec?: {
    spawnFrame: number;
    behindOffsetX: number;
    offsetZ: number;
    speed: number;
    width: number;
    height: number;
    depthY: number;
    lifeFrames: number;
  };
  shadowSkyDropSpec?: {
    spawnFrame: number;
    maxRangeX: number;
    maxRangeY: number;
    radiusX: number;
    radiusY: number;
    fallbackOffsetX: number;
  };
  shadowOrbitFiveSpec?: {
    spawnFrame: number;
    count: number;
    damage: number;
    flatEnergyGain: number;
    orbitFrames: number;
    staggerFrames: number;
    orbitRadius: number;
    launchSpeed: number;
    lifeFrames: number;
  };
  shadowWaveSpec?: {
    triggerFrame: number;
    radiusX: number;
    radiusY: number;
  };
  shadowStaffBuffSpec?: {
    triggerFrame: number;
    durationFrames: number;
  };
  shadowCrossPierceSpec?: {
    spawnFrame: number;
    warningLeadFrames: number;
    damage: number;
    radiusX: number;
    radiusY: number;
    hitstun: number;
    knockbackX: number;
    launchZ: number;
    protectionGain: number;
    maxRangeX: number;
  };
  shadowSpiralBurstSpec?: {
    triggerFrame: number;
    durationFrames: number;
    maxRadiusX: number;
    maxRadiusY: number;
    dotDamagePerSecond: number;
    dotIntervalFrames: number;
    burstDamage: number;
    burstHitstun: number;
    burstKnockbackX: number;
    burstLaunchZ: number;
    burstProtectionGain: number;
  };
}

export interface DualGuardSpec {
  rangedDistanceThreshold: number;
  rangedReduction: number;
  rangedAllowPerfect: boolean;
  meleeReduction: number;
  meleeAllowPerfect: boolean;
}

export interface DomainSpec {
  name: string;
  kind?: 'cat_claw' | 'star_nebula' | 'spatial_rift' | 'shadow_moon';
  energyCost: number;
  durationFrames: number;
  weakenedDurationFrames: number;
  cooldownFrames?: number;
  /** 开局初始冷却帧数（缺省由模拟层统一为 20s） */
  initialCooldownFrames?: number;
  /** 领域对抗落败后的冷却帧数（缺省读取 cooldownFrames 或 12s） */
  clashLossCooldownFrames?: number;
  tickIntervalFrames: number;
  warningLeadFrames: number;
  clawDamage: number;
  clawRadiusX: number;
  clawRadiusY: number;
  maxBasicComboWhenWeakened: number;
  pentagramStarDamage?: number;
  spatialHitCooldownFrames?: number;
}

export interface DomainClashState {
  /** 'active': 3.0s 主动注能拔河；'resolving': 0.35s 结界碎裂定格 */
  phase: 'active' | 'resolving';
  remainingFrames: number;
  maxFrames: number;
  /** 双方在本次对抗中累计投入的能量点数 [P1, P2] */
  spentEnergy: [number, number];
  /** 双方最近一次注能的帧号（用于脉冲闪光与电弧爆发） */
  lastInjectFrame: [number, number];
  /** 平滑拉锯偏移 [-1, 1]：>0 表示左方(P1)优势向右推进，<0 表示右方(P2)优势向左推进 */
  balance: number;
  /** 结算结果：0 = P1胜，1 = P2胜，'draw' = 平局，null = 进行中 */
  winner: PlayerId | 'draw' | null;
  /** 触发对抗前原本已展开领域的先手方（null 表示同帧对开） */
  priorDomainOwner: PlayerId | null;
}

export interface CharacterConfig {
  id: string;
  name: string;
  roleTag: string;
  primaryColor: string;
  accentColor: string;
  maxHp: number;
  energyUnitX: number; // 普攻充能基准值 x (2A=x, 3A=2x, 4A=3x, 5A=4x)
  energyLossOnHit: number; // 被攻击命中时削减的能量
  perfectGuardComboStep: 1 | 2 | 3 | 4 | 5; // 完美格挡后接普攻的起始段数
  dashEnergyCost: number; // 瞬步消耗能量
  // 每个角色可覆盖的技能可用状态（如哪些技能允许僵直/击飞使用）
  skillUsableInStates: Partial<Record<'skill1' | 'skill2' | 'skill3', FighterStateName[]>>;
  // 每个角色的技能 Buff / Debuff / 层数联动配置
  skillBuffs: Partial<Record<SkillId, SkillBuffConfig>>;
  // 角色专属招式覆盖表（正式角色独立 5A 与 1/2/3 技能动作数据）
  customMoves?: Partial<Record<SkillId, SkillMove>>;
  // 变身/强化形态下的专属招式覆盖表（如恬溪大招 5 段音剑斩击）
  formMoves?: Partial<Record<SkillId, SkillMove>>;
  // 角色专属格挡条上限（默认 100，恬溪常态 70 / 开大 140，未夜 70）
  baseGuardGauge?: number;
  formGuardGauge?: number;
  // 非完美格挡减伤覆盖（默认 0.5，琴吹未夜 0.2）
  baseGuardReduction?: number;
  // 额外能量上限（默认 0，琴吹未夜 3）
  maxBonusEnergy?: number;
  // 双姿态普攻/招式覆盖表（如琴吹未夜 反手 reverse / 正手 forward）
  stanceMoves?: Partial<Record<'reverse' | 'forward', Partial<Record<SkillId, SkillMove>>>>;
  // 有子弹时点按 3 技能触发的枪械射击动作（如琴吹未夜 M45A1）
  gunShotMove?: SkillMove;
  // 完美格挡反弹伤害比例（常态 / 变身态）
  perfectGuardReflectRatio?: number;
  formPerfectGuardReflectRatio?: number;
  // 远近自动双格挡配置（如泷泽辰：远距猫爪 70% 不可完挡 / 近距佩剑 50% 可完挡）
  dualGuard?: DualGuardSpec;
  // 是否完全无法格挡（如芸香：禁用格挡与格挡条）
  cannotGuard?: boolean;
  // 独立领域技配置（如泷泽辰「领域·猫野大行军」）
  domainSkill?: DomainSpec;
  // 视觉主题标识（用于渲染角色专属外观与技能特效）
  visualStyle?: 'default' | 'beisheng' | 'tianxi' | 'chen' | 'miya' | 'maomao' | 'huihuiku' | 'gumi' | 'yunxiang' | 'weiyue';
  skillNames: {
    skill1: string;
    skill2: string;
    skill3: string;
    domain?: string;
  };
}

export interface SummonEntity {
  id: number;
  owner: PlayerId;
  kind: 'mini_tianxi' | 'ancient_tree';
  x: number;
  y: number;
  z: number;
  facing: Facing;
  life: number;
  maxLife: number;
  fireCooldown: number;
  fireInterval: number;
  damage: number;
  rangeX: number;
  leafSpeedMin?: number;
  leafSpeedMax?: number;
  maxActiveLeaves?: number;
  fireCount?: number;
}

export type MatchRule = 'pve' | 'pvp';
export type DifficultyTier = 'beginner' | 'insider' | 'reverser';

export type ProjectileVisual =
  | 'default'
  | 'orb'
  | 'ring_note'
  | 'aim_shard'
  | 'm45a1_bullet'
  | 'star_small'
  | 'star_large'
  | 'star_spiral'
  | 'star_orbit'
  | 'star_rain'
  | 'star_pentagram'
  | 'leaf_fan'
  | 'leaf_orb'
  | 'tree_leaf'
  | 'spatial_slash'
  | 'cat_ball'
  | 'shadow_mist'
  | 'shadow_blade'
  | 'shadow_orbit';

export interface Projectile {
  id: number;
  owner: PlayerId;
  skillId: SkillId;
  x: number;
  y: number;
  z: number;
  vx: number;
  /** 2.5D 深度方向速度（支持多方向弹幕扩散） */
  vy?: number;
  /** 高度方向速度（支持空中斜射或立体弹幕） */
  vz?: number;
  facing: Facing;
  width: number;
  height: number;
  depthY: number;
  life: number;
  maxLife: number;
  hitDone: boolean;
  color: string;
  coreColor: string;
  /** PVE 弹幕标记：无僵直、支持玩家瞬步擦弹回能与完挡清弹 */
  isDanmaku?: boolean;
  /** 纯无硬直轻弹幕（如猫猫海量星弹，触发短时多段命中保护防瞬秒） */
  noStun?: boolean;
  /** 领域展开彩色星标记 */
  isRainbow?: boolean;
  grazed?: boolean;
  visual?: ProjectileVisual;
  damageOverride?: number;
  /** 独立招式数据快照（如未夜最后一发 M45A1 子弹飞行期间不因弹匣归零而读错招式） */
  moveOverride?: SkillMove;
  /** 3A 螺旋星参数 */
  spiralAmp?: number;
  spiralFreq?: number;
  spiralPhase?: number;
  baseZ?: number;
  age?: number;
  /** 2 技环绕星幕参数：先爆散被吸引过来，再绕身旋转，最后放射飞出 */
  orbitScatterFrames?: number;
  orbitScatterMaxFrames?: number;
  orbitFrames?: number;
  orbitAngle?: number;
  orbitRadius?: number;
  orbitSpeed?: number;
  orbitLaunchSpeed?: number;
  orbitZOffset?: number;
  orbitYScale?: number;
  /** 5A 爆裂大星分裂配置 */
  splitOnEnd?: {
    count: number;
    damage: number;
    speedMin: number;
    speedMax: number;
    lifeFrames: number;
  };
  /** 半追踪转向强度（如绘绘骷 3 技万叶古树飞叶：飞行中柔和偏向目标，但仍可瞬步/走位躲避） */
  homingStrength?: number;
  /** 未月影法杖追踪参数：最大单帧转向弧度（可被瞬步甩开）与亮紫尾焰标记 */
  homingMaxTurnRate?: number;
  isShadowHoming?: boolean;
  /** 未月 4A 五影环射：环绕结束后直接瞄准敌人射出 */
  orbitTargetAim?: boolean;
  /** 独立固定回能覆盖（如未月 4A 每条黑影 0.4 能） */
  flatEnergyGainOverride?: number;
  /** 空间斩专属：斩线倾角（弧度）、斩线长度、同批次封顶伤害 */
  slashAngle?: number;
  slashLength?: number;
  batchId?: number;
  batchCapDamage?: number;
  /** 芸香 3 技分裂猫球专属参数（严格 5->10->20->40 封顶） */
  catSplitTier?: number;
  catMaxSplits?: number;
  catTierDamages?: number[];
  catTierRadii?: number[];
  catRadius?: number;
  catRollAngle?: number;
  catSquashFrames?: number;
  catSquashAxis?: 'x' | 'y';
  catHitCooldownFrames?: number;
}

export interface SpatialSlashLine {
  id: number;
  owner: PlayerId;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  /** 2.5D 纵深中心与容错（领域/合围设为极大值表示全屏纵深） */
  groundY: number;
  depthY: number;
  warningFrames: number;
  maxWarningFrames: number;
  life: number;
  maxLife: number;
  damage: number;
  noStun?: boolean;
  hitstun?: number;
  knockbackX?: number;
  launchZ?: number;
  protectionGain?: number;
  flatEnergyGain?: number;
  hitCooldownFrames?: number;
  hitDone: boolean;
  source: 'atk4_x' | 'skill1_octa' | 'skill3_converge' | 'domain_rift';
  batchId?: number;
  batchCapDamage?: number;
}

export interface WarningZone {
  id: number;
  owner: PlayerId;
  x: number;
  y: number;
  radiusX: number;
  radiusY: number;
  timer: number;
  maxTimer: number;
  damage: number;
  color: string;
  kind?:
    | 'boss_bomb'
    | 'cat_claw'
    | 'star_meteor'
    | 'nebula_giant_star'
    | 'star_orbit_seed'
    | 'root_spike'
    | 'shadow_cross'
    | 'shadow_tentacle_pierce'
    | 'shadow_tentacle_slap';
  noStun?: boolean;
  isRainbow?: boolean;
  hitstun?: number;
  knockbackX?: number;
  launchZ?: number;
  protectionGain?: number;
  pentagramStarDamage?: number;
  orbitSeedIndex?: number;
  orbitSeedCount?: number;
  orbitStarDamage?: number;
  orbitDurationFrames?: number;
  orbitLaunchSpeed?: number;
}

export type EffectKind =
  | 'hitSpark'
  | 'guardSpark'
  | 'perfectGuardFlash'
  | 'guardBreakBurst'
  | 'dashAfterimage'
  | 'skill3Flash'
  | 'yellowGuard'
  | 'sonicPillar'
  | 'sonicSkyDrop'
  | 'sonicBomb'
  | 'phaseTrail'
  | 'catClawStrike'
  | 'domainBurst'
  | 'parryFlash'
  | 'muzzleFlash'
  | 'bladeSlash'
  | 'substitutionPoof'
  | 'starShatter'
  | 'starMeteorImpact'
  | 'nebulaBurst'
  | 'rootSpikeBurst'
  | 'leafBurst'
  | 'vineArmorBreak'
  | 'healPulse'
  | 'ancientTreeRise'
  | 'spatialSlashBurst'
  | 'spatialOctagonField'
  | 'spatialDomainBurst'
  | 'catSlamWave'
  | 'catWallBounce'
  | 'catExplosion'
  | 'domainClashPulse'
  | 'domainClashShatter'
  | 'shadowMistBurst'
  | 'shadowSkyDrop'
  | 'shadowWaveBurst'
  | 'shadowStaffSummon'
  | 'shadowCrossPierce'
  | 'shadowSpiralErupt'
  | 'shadowTentaclePierce'
  | 'shadowTentacleSlap'
  | 'shadowDomainBurst'
  | 'floatingText';

export interface EffectEvent {
  id: number;
  kind: EffectKind;
  x: number;
  y: number;
  z: number;
  life: number;
  maxLife: number;
  color: string;
  text?: string;
  facing?: Facing;
}

export interface Fighter {
  id: PlayerId;
  config: CharacterConfig;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  facing: Facing;

  hp: number;
  maxHp: number;

  // 能量系统 (0..12) + 专属额外能量（如琴吹未夜 0..3）
  energy: number;
  maxEnergy: number;
  bonusEnergy: number;
  maxBonusEnergy: number;

  // 琴吹未夜专属状态：正反手姿态、强化招架有效帧、M45A1 弹匣与射击状态
  stance: 'reverse' | 'forward';
  parryActiveFrames: number;
  ammoCount: number;
  maxAmmoCount: number;
  gunShotCooldownFrames: number;
  lastSkill3WasShot: boolean;

  // Buff / Debuff 状态列表
  buffs: BuffInstance[];
  // 当前释放中的技能快照（如出招时消耗层数后记录本次强化倍率/破防属性）
  activeSkillDamageMult: number;
  activeSkillUnblockable: boolean;

  // 格挡系统
  guardGauge: number;
  maxGuardGauge: number;
  guardCooldownFrames: number; // 格挡条归零后 2s 强制冷却
  guardHoldFrames: number; // 当前这次格挡持续帧数（用于判定完美格挡与单次持续上限）
  perfectGuardWindowFrames: number; // 完美格挡成功后，接普攻跳段的有效窗口

  // 变身/强化形态（如恬溪 3 技能音剑形态，>0 表示激活中）
  formFrames: number;
  maxFormFrames: number;

  // 独立领域技与失爪虚弱期状态（如泷泽辰「领域·猫野大行军」/ 朝凪猫猫「领域展开·星云迸发」/ 琴吹未月「领域展开·深影蚀月」）
  domainFrames: number;
  maxDomainFrames: number;
  domainTickTimer: number;
  domainCooldownFrames: number;
  domainTentacleToggle: boolean;
  weakenedFrames: number;
  maxWeakenedFrames: number;

  // 海量轻弹幕短时命中保护 & 朝凪猫猫 3 技巨猫吐星雨状态
  danmakuHitCooldown: number;
  catHeadRainFrames: number;
  catHeadRainMaxFrames: number;
  catHeadRainTick: number;
  // 绘绘骷 2 技引导治疗专属：1 层树藤护甲与已完成跳数
  vineArmorStacks: number;
  healChannelTicksDone: number;
  // 晓月鴣糸专属：3 技合围裂空状态 & 同批次空间斩封顶伤害追踪
  gumiConvergeFrames: number;
  gumiConvergeMaxFrames: number;
  gumiConvergeTick: number;
  lastSpatialBatchId: number;
  lastSpatialBatchDmg: number;
  // 芸香专属：圆胖棕猫翻滚角度、Q 弹挤压拉伸、弹跳砸地、四壁弹射与 3 技短暂隐身
  rollAngle: number;
  catSquashFrames: number;
  catSquashType: 'none' | 'land' | 'launch' | 'wallX' | 'wallY';
  catBounceRemaining: number;
  catRicochetFrames: number;
  catRicochetBounces: number;
  catRicochetVx: number;
  catRicochetVy: number;
  catHiddenFrames: number;
  catHitTargetCooldown: number;
  catEnergyProcFrame: number;

  // 招式辅助状态（二段命中、抓投目标、普攻段间冷却与双格挡反馈）
  secondHitDone: boolean;
  grabbedTargetId: PlayerId | null;
  grabSlamCount: number;
  basicAttackCooldownFrames: number;
  lastGuardMode: 'none' | 'melee' | 'ranged';

  // 瞬步系统（与格挡正交，可同时进行）
  dashFrames: number;
  dashVx: number;
  dashVy: number;
  dashCooldownFrames: number;
  // 主动跳跃与空中动作计数（每次滞空最多 1 次空闪 + 1 次空中普攻，落地重置）
  airDashUsed: boolean;
  airAttackUsed: boolean;
  // 火影式替身脱身冷却（受击/浮空/倒地时按闪避键触发）
  substitutionCooldownFrames: number;
  maxSubstitutionCooldownFrames: number;

  state: FighterStateName;
  stateFrame: number;
  stunFrames: number;

  currentSkill: SkillId | null;
  skillHitDone: boolean;
  skillLastHitFrame: number; // 用于引导/多段技能按间隔重复判定
  projectileSpawned: boolean;

  comboCount: number;
  comboTimer: number;

  protection: number;
  yellowProtected: boolean;

  invincibleFrames: number;
  superArmorFrames: number;

  cooldowns: {
    skill1: number;
    skill2: number;
    skill3: number;
  };

  bufferedAction: BufferedAction;
  bufferTimer: number;
  // 本轮普攻连段记忆（防止同一轮普攻里因错过取消帧而重复打出相同段数）
  nextBasicComboIndex: number;
  basicComboResetTimer: number;

  // PVE Boss 专属状态（PVP 模式恒为 false / 0）
  isBoss: boolean;
  bossPhase: 1 | 2;
  toughness: number;
  maxToughness: number;
  staggerFrames: number;
  danmakuCooldown: number;
  danmakuPatternIndex: number;

  // PVE 装备与等级属性乘区（PVP 模式恒为 1，严禁生效）
  pveAtkMult: number;
  pveToughnessDmgMult: number;
  pveEnergyGainMult: number;
  pveCooldownMult: number;
  pveMoveSpeedMult: number;
  // 副本与剧情模式专属动作强化（高机动 + 抗打断 + 闪避/格挡反击直入 3A）
  pveEnhancedAction: boolean;
  counter3AWindowFrames: number;
}

export interface ShadowSpiralPool {
  id: number;
  owner: PlayerId;
  x: number;
  y: number;
  currentRadiusX: number;
  currentRadiusY: number;
  maxRadiusX: number;
  maxRadiusY: number;
  remainingFrames: number;
  maxFrames: number;
  dotDamagePerTick: number;
  dotIntervalFrames: number;
  dotTimer: number;
  burstDamage: number;
  burstHitstun: number;
  burstKnockbackX: number;
  burstLaunchZ: number;
  burstProtectionGain: number;
}

export interface GameState {
  frame: number;
  matchRule: MatchRule;
  /** PVE / 剧情 / Boss 挑战三档难度：初心者 / 入局者 / 逆转者 */
  difficulty: DifficultyTier;
  elapsedFrames: number;
  roundTimerFrames: number;
  hitstopFrames: number;
  screenShake: number;
  fighters: [Fighter, Fighter];
  projectiles: Projectile[];
  summons: SummonEntity[];
  warningZones: WarningZone[];
  spatialSlashes: SpatialSlashLine[];
  shadowPools: ShadowSpiralPool[];
  effects: EffectEvent[];
  domainClash: DomainClashState | null;
  nextEntityId: number;
  winner: PlayerId | 'draw' | null;
  prevInputs: [InputFrame, InputFrame];
}
