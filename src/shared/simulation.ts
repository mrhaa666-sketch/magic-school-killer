import {
  MAOMAO_GOLD_CORE,
  MAOMAO_GOLD_STAR,
  MAOMAO_RAINBOW_COLORS,
} from './characters/maomao';
import {
  aggregateBuffStats,
  applyBuff,
  BUFF_REGISTRY,
  consumeBuffStacks,
  getBuffStacks,
  tickFighterBuffs,
} from './buffs';
import {
  boxesOverlap3D,
  getActiveHitbox,
  getFighterHurtbox,
  getProjectileHitbox,
} from './collision';
import {
  AIR_ATTACK_FLOAT_GRAVITY,
  AIR_FRICTION,
  AIR_MOVE_SPEED_X,
  AIR_MOVE_SPEED_Y,
  ARENA_MAX_X,
  ARENA_MAX_Y,
  ARENA_MIN_X,
  ARENA_MIN_Y,
  ATTACK_MAGNET_RANGE_X,
  ATTACK_MAGNET_RANGE_Y,
  ATTACK_MAGNET_STEP_X,
  ATTACK_MAGNET_STEP_Y,
  COMBO_DISPLAY_FRAMES,
  DASH_COOLDOWN_FRAMES,
  DASH_DURATION_FRAMES,
  DASH_INVINCIBLE_FRAMES_PVE,
  DASH_INVINCIBLE_FRAMES_PVP,
  DASH_SPEED_X,
  DASH_SPEED_Y,
  FPS,
  GRAVITY,
  GROUND_FRICTION,
  GUARD_BREAK_COOLDOWN_FRAMES,
  GUARD_BREAK_STUN_FRAMES,
  GUARD_DAMAGE_REDUCTION,
  GUARD_GAUGE_DAMAGE_RATIO,
  GUARD_MAX_HOLD_FRAMES,
  GUARD_REGEN_PER_FRAME,
  HITSTUN_MAX_PVE,
  HITSTUN_SCALE_PVE,
  HITSTUN_SCALE_PVP,
  INITIAL_ENERGY,
  INPUT_BUFFER_FRAMES,
  JUMP_VELOCITY_Z,
  KNOCKDOWN_FRAMES,
  MAX_ENERGY,
  MAX_GUARD_GAUGE,
  MOVE_SPEED_X,
  MOVE_SPEED_Y,
  PERFECT_DODGE_COUNTER_WINDOW,
  PERFECT_DODGE_ENERGY_GAIN,
  PERFECT_GUARD_COUNTER_WINDOW,
  PERFECT_GUARD_FRAMES,
  PERFECT_GUARD_GAUGE_COST,
  PROTECTED_GRAVITY,
  PROTECTION_DECAY_PER_FRAME,
  PROTECTION_THRESHOLD,
  PUSHBOX_MIN_SEP,
  PUSHBOX_SOFT_FACTOR,
  ROUND_TIME_FRAMES,
  STAGE_WIDTH,
  SUBSTITUTION_BEHIND_OFFSET_X,
  SUBSTITUTION_COOLDOWN_PVE,
  SUBSTITUTION_COOLDOWN_PVP,
  SUBSTITUTION_INVINCIBLE_PVE,
  SUBSTITUTION_INVINCIBLE_PVP,
  WAKEUP_FRAMES,
  WAKEUP_INVINCIBLE_FRAMES,
} from './constants';
import { stepBossDanmaku } from './pve/bossPatterns';
import { getDifficultyProfile } from './pve/difficulty';
import type { ComputedPveBonuses } from './pve/equipment';
import { BASIC_COMBO_ORDER, CHARACTER_PRESETS, getFighterMove } from './skills';
import type {
  BasicAttackId,
  BufferedAction,
  CharacterConfig,
  DifficultyTier,
  DomainClashState,
  EffectKind,
  Facing,
  Fighter,
  GameState,
  InputFrame,
  MatchRule,
  PlayerId,
  Projectile,
  SkillId,
  SkillMove,
} from './types';

const DOMAIN_INITIAL_COOLDOWN_FRAMES = 20 * FPS;
const DOMAIN_CLASH_DURATION_FRAMES = 3 * FPS;
const DOMAIN_CLASH_RESOLVE_FRAMES = 24;
const DOMAIN_CLASH_LOSS_WEAKENED_FRAMES = 10 * FPS;
const DOMAIN_CLASH_DRAW_WEAKENED_FRAMES = 4 * FPS;
const WEAKENED_MOVE_SPEED_MULT = 0.85;

export function createEmptyInput(): InputFrame {
  return {
    moveX: 0,
    moveY: 0,
    attack: false,
    skill1: false,
    skill2: false,
    skill3: false,
    domain: false,
    guard: false,
    dash: false,
    jump: false,
  };
}

function createFighter(
  id: PlayerId,
  config: CharacterConfig,
  x: number,
  y: number,
  facing: Facing,
): Fighter {
  const baseGuard = config.baseGuardGauge ?? MAX_GUARD_GAUGE;
  return {
    id,
    config,
    x,
    y,
    z: 0,
    vx: 0,
    vy: 0,
    vz: 0,
    facing,
    hp: config.maxHp,
    maxHp: config.maxHp,
    energy: INITIAL_ENERGY,
    maxEnergy: MAX_ENERGY,
    bonusEnergy: 0,
    maxBonusEnergy: config.maxBonusEnergy ?? 0,
    stance: 'reverse',
    parryActiveFrames: 0,
    ammoCount: 0,
    maxAmmoCount: 0,
    gunShotCooldownFrames: 0,
    lastSkill3WasShot: false,
    buffs: [],
    activeSkillDamageMult: 1,
    activeSkillUnblockable: false,
    guardGauge: baseGuard,
    maxGuardGauge: baseGuard,
    guardCooldownFrames: 0,
    guardHoldFrames: 0,
    perfectGuardWindowFrames: 0,
    formFrames: 0,
    maxFormFrames: 0,
    domainFrames: 0,
    maxDomainFrames: 0,
    domainTickTimer: 0,
    domainCooldownFrames: config.domainSkill
      ? (config.domainSkill.initialCooldownFrames ?? DOMAIN_INITIAL_COOLDOWN_FRAMES)
      : 0,
    domainTentacleToggle: false,
    weakenedFrames: 0,
    maxWeakenedFrames: 0,
    danmakuHitCooldown: 0,
    catHeadRainFrames: 0,
    catHeadRainMaxFrames: 0,
    catHeadRainTick: 0,
    vineArmorStacks: 0,
    healChannelTicksDone: 0,
    gumiConvergeFrames: 0,
    gumiConvergeMaxFrames: 0,
    gumiConvergeTick: 0,
    lastSpatialBatchId: 0,
    lastSpatialBatchDmg: 0,
    rollAngle: 0,
    catSquashFrames: 0,
    catSquashType: 'none',
    catBounceRemaining: 0,
    catRicochetFrames: 0,
    catRicochetBounces: 0,
    catRicochetVx: 0,
    catRicochetVy: 0,
    catHiddenFrames: 0,
    catHitTargetCooldown: 0,
    catEnergyProcFrame: -999,
    secondHitDone: false,
    grabbedTargetId: null,
    grabSlamCount: 0,
    basicAttackCooldownFrames: 0,
    lastGuardMode: 'none',
    dashFrames: 0,
    dashVx: 0,
    dashVy: 0,
    dashCooldownFrames: 0,
    airDashUsed: false,
    airAttackUsed: false,
    substitutionCooldownFrames: 0,
    maxSubstitutionCooldownFrames: SUBSTITUTION_COOLDOWN_PVE,
    state: 'idle',
    stateFrame: 0,
    stunFrames: 0,
    currentSkill: null,
    skillHitDone: false,
    skillLastHitFrame: -999,
    projectileSpawned: false,
    comboCount: 0,
    comboTimer: 0,
    protection: 0,
    yellowProtected: false,
    invincibleFrames: 0,
    superArmorFrames: 0,
    cooldowns: {
      skill1: 0,
      skill2: 0,
      skill3: 0,
    },
    bufferedAction: null,
    bufferTimer: 0,
    nextBasicComboIndex: 0,
    basicComboResetTimer: 0,
    isBoss: false,
    bossPhase: 1,
    toughness: 0,
    maxToughness: 0,
    staggerFrames: 0,
    danmakuCooldown: 0,
    danmakuPatternIndex: 0,
    pveAtkMult: 1,
    pveToughnessDmgMult: 1,
    pveEnergyGainMult: 1,
    pveCooldownMult: 1,
    pveMoveSpeedMult: 1,
    pveEnhancedAction: false,
    counter3AWindowFrames: 0,
  };
}

export interface MatchInitOptions {
  matchRule?: MatchRule;
  /** PVE / 剧情 / Boss 挑战难度：初心者 / 入局者 / 逆转者 */
  difficulty?: DifficultyTier;
  bossMode?: boolean;
  bossHpMultiplier?: number;
  /** 1P 的 PVE 装备与等级加成（仅在 matchRule === 'pve' 时生效，PVP 自动禁用） */
  p1PveBonuses?: ComputedPveBonuses;
  /** 副本与剧情模式专属强化：机动性+抗打断加强，支持闪避反击与格挡反击直入 3A */
  pveEnhancedAction?: boolean;
}

export function createInitialGameState(
  p1Config: CharacterConfig = CHARACTER_PRESETS.beisheng,
  p2Config: CharacterConfig = CHARACTER_PRESETS.tianxi,
  options?: MatchInitOptions,
): GameState {
  const matchRule: MatchRule = options?.matchRule ?? 'pvp';
  const difficulty: DifficultyTier = options?.difficulty ?? 'insider';
  const diffProfile = getDifficultyProfile(difficulty);
  const f0 = createFighter(0, p1Config, 360, 515, 1);
  const f1 = createFighter(1, p2Config, 920, 515, -1);
  const subMaxCd =
    matchRule === 'pve' ? SUBSTITUTION_COOLDOWN_PVE : SUBSTITUTION_COOLDOWN_PVP;
  f0.maxSubstitutionCooldownFrames = subMaxCd;
  f1.maxSubstitutionCooldownFrames = subMaxCd;

  // 仅在 PVE 模式注入统一比例的等级成长 + 装备加成；PVP 模式严格禁用
  if (matchRule === 'pve' && options?.p1PveBonuses) {
    const b = options.p1PveBonuses;
    f0.maxHp = Math.round(f0.maxHp * b.maxHpMult) + b.maxHpFlat;
    f0.hp = f0.maxHp;
    if (!f0.config.cannotGuard && f0.maxGuardGauge > 0) {
      f0.maxGuardGauge = Math.round(f0.maxGuardGauge * b.guardMult) + b.guardFlat;
      f0.guardGauge = f0.maxGuardGauge;
    }
    f0.pveAtkMult = b.atkMult;
    f0.pveToughnessDmgMult = b.toughnessDmgMult;
    f0.pveEnergyGainMult = b.energyGainMult;
    f0.pveCooldownMult = b.cooldownMult;
    f0.pveMoveSpeedMult = b.moveSpeedMult;
  }

  // 副本与剧情模式：角色机动性 +15%，开启抗打断与格挡/闪避反击直入 3A
  if (matchRule === 'pve' && options?.pveEnhancedAction) {
    f0.pveEnhancedAction = true;
    f0.pveMoveSpeedMult *= 1.15;
  }

  // PVE 难度数值缩放：实际影响敌人血量、攻击力与 Boss 韧性
  if (matchRule === 'pve') {
    f1.pveAtkMult = diffProfile.enemyAtkMult;
    if (options?.bossMode) {
      const mult = (options.bossHpMultiplier ?? 2.4) * diffProfile.enemyHpMult;
      const scaledHp = Math.max(650, Math.round(f1.maxHp * mult));
      f1.isBoss = true;
      f1.maxHp = scaledHp;
      f1.hp = scaledHp;
      const scaledToughness = Math.max(180, Math.round(320 * diffProfile.enemyToughnessMult));
      f1.maxToughness = scaledToughness;
      f1.toughness = scaledToughness;
      f1.danmakuCooldown = Math.round(95 * diffProfile.enemyDanmakuCooldownMult);
    } else {
      const scaledHp = Math.max(500, Math.round(f1.maxHp * diffProfile.enemyHpMult));
      f1.maxHp = scaledHp;
      f1.hp = scaledHp;
    }
  }

  return {
    frame: 0,
    matchRule,
    difficulty,
    elapsedFrames: 0,
    roundTimerFrames: ROUND_TIME_FRAMES,
    hitstopFrames: 0,
    screenShake: 0,
    fighters: [f0, f1],
    projectiles: [],
    summons: [],
    warningZones: [],
    spatialSlashes: [],
    shadowPools: [],
    effects: [],
    domainClash: null,
    nextEntityId: 1,
    winner: null,
    prevInputs: [createEmptyInput(), createEmptyInput()],
  };
}

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function roundEnergy(v: number): number {
  return Math.round(v * 100) / 100;
}

function getTotalEnergy(f: Fighter): number {
  return roundEnergy(f.energy + f.bonusEnergy);
}

/** 先扣普通能量，不够时自动用额外能量补足差额 */
function spendEnergy(f: Fighter, cost: number): void {
  if (cost <= 0) return;
  if (f.energy >= cost) {
    f.energy = roundEnergy(f.energy - cost);
    return;
  }
  const remain = roundEnergy(cost - f.energy);
  f.energy = 0;
  f.bonusEnergy = roundEnergy(Math.max(0, f.bonusEnergy - remain));
}

function grantBonusEnergy(f: Fighter, amount: number): number {
  if (f.maxBonusEnergy <= 0 || amount <= 0) return 0;
  const prev = f.bonusEnergy;
  f.bonusEnergy = roundEnergy(Math.min(f.maxBonusEnergy, f.bonusEnergy + amount));
  return roundEnergy(f.bonusEnergy - prev);
}

function pushEffect(
  state: GameState,
  kind: EffectKind,
  x: number,
  y: number,
  z: number,
  life: number,
  color: string,
  text?: string,
  facing?: Facing,
): void {
  state.effects.push({
    id: state.nextEntityId++,
    kind,
    x,
    y,
    z,
    life,
    maxLife: life,
    color,
    text,
    facing,
  });
}

function enterState(f: Fighter, next: Fighter['state']): void {
  f.state = next;
  f.stateFrame = 0;
  if (next !== 'attack') {
    f.currentSkill = null;
    f.skillHitDone = false;
    f.secondHitDone = false;
    f.grabbedTargetId = null;
    f.grabSlamCount = 0;
    f.skillLastHitFrame = -999;
    f.projectileSpawned = false;
    f.parryActiveFrames = 0;
    f.lastSkill3WasShot = false;
    f.vineArmorStacks = 0;
    f.healChannelTicksDone = 0;
  }
  if (next !== 'guard') {
    f.guardHoldFrames = 0;
    f.lastGuardMode = 'none';
  }
  // 仅被动受击/破防/击飞/倒地/KO 才打断普攻连段记忆；自发移动/瞬步/格挡后在窗口内可继续衔接下一段！
  if (
    next === 'guardBreak' ||
    next === 'hitstun' ||
    next === 'launched' ||
    next === 'knockdown' ||
    next === 'ko'
  ) {
    f.nextBasicComboIndex = 0;
    f.basicComboResetTimer = 0;
  }
}

function canUseSkillInCurrentState(f: Fighter, skillId: SkillId): boolean {
  if (f.state === 'idle' || f.state === 'move' || f.state === 'guard' || f.state === 'jump') {
    return true;
  }
  if (skillId === 'skill1' || skillId === 'skill2' || skillId === 'skill3') {
    const allowedFromChar = f.config.skillUsableInStates[skillId];
    const allowedFromSkill = getFighterMove(f, skillId).usableInStates;
    const allowed = allowedFromChar ?? allowedFromSkill;
    if (allowed && allowed.includes(f.state)) {
      return true;
    }
  }
  return false;
}

function getMaxBasicComboLength(f: Fighter): number {
  if (f.weakenedFrames > 0 && f.config.domainSkill) {
    return f.config.domainSkill.maxBasicComboWhenWeakened;
  }
  return BASIC_COMBO_ORDER.length;
}

function pickMaomaoStarColor(f: Fighter, seed: number): { color: string; coreColor: string; isRainbow: boolean } {
  if (f.domainFrames > 0) {
    const idx = Math.abs(Math.floor(seed)) % MAOMAO_RAINBOW_COLORS.length;
    return {
      color: MAOMAO_RAINBOW_COLORS[idx],
      coreColor: '#FFFFFF',
      isRainbow: true,
    };
  }
  return {
    color: MAOMAO_GOLD_STAR,
    coreColor: MAOMAO_GOLD_CORE,
    isRainbow: false,
  };
}

function getDomainAccentColor(f: Fighter): string {
  const kind = f.config.domainSkill?.kind;
  if (kind === 'shadow_moon') return '#9D6BF0';
  if (kind === 'spatial_rift') return '#A78BFA';
  if (kind === 'star_nebula') return '#F472B6';
  return '#f4b6c2';
}

function canCastDomainNow(f: Fighter): boolean {
  const spec = f.config.domainSkill;
  if (!spec) return false;
  if (f.domainFrames > 0 || f.weakenedFrames > 0 || f.domainCooldownFrames > 0) return false;
  if (getTotalEnergy(f) < spec.energyCost) return false;
  return (
    f.state === 'idle' ||
    f.state === 'move' ||
    f.state === 'guard' ||
    (f.state === 'attack' &&
      f.currentSkill !== null &&
      f.currentSkill.startsWith('atk') &&
      f.stateFrame >= getFighterMove(f, f.currentSkill).cancelStart)
  );
}

function activateDomainNow(state: GameState, f: Fighter): void {
  const spec = f.config.domainSkill;
  if (!spec) return;
  const isStarNebula = spec.kind === 'star_nebula';
  const isSpatialRift = spec.kind === 'spatial_rift';
  const isShadowMoon = spec.kind === 'shadow_moon';
  spendEnergy(f, spec.energyCost);
  f.domainFrames = spec.durationFrames;
  f.maxDomainFrames = spec.durationFrames;
  f.domainTickTimer = isSpatialRift ? 10 : isStarNebula ? 18 : isShadowMoon ? 24 : 15;
  f.domainTentacleToggle = false;
  f.dashFrames = 0;
  f.vx = 0;
  f.vy = 0;
  f.invincibleFrames = Math.max(f.invincibleFrames, 18);
  enterState(f, 'idle');

  state.hitstopFrames = Math.max(state.hitstopFrames, 12);
  state.screenShake = Math.max(state.screenShake, 10);
  const secs = Math.round(spec.durationFrames / FPS);
  if (isShadowMoon) {
    pushEffect(state, 'shadowDomainBurst', f.x, f.y, f.z + 64, 38, '#9D6BF0', spec.name);
    pushEffect(state, 'domainBurst', f.x, f.y, f.z + 60, 34, '#7C3AED', spec.name);
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 150, 48, '#DDD6FE', `${spec.name}! ${secs}s`);
  } else if (isSpatialRift) {
    pushEffect(state, 'spatialDomainBurst', f.x, f.y, f.z + 64, 36, '#A78BFA', spec.name);
    pushEffect(state, 'domainBurst', f.x, f.y, f.z + 60, 34, '#7DD3FC', spec.name);
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 150, 48, '#E0F2FE', `${spec.name}! ${secs}s`);
  } else if (isStarNebula) {
    pushEffect(state, 'nebulaBurst', f.x, f.y, f.z + 64, 36, '#F472B6', spec.name);
    pushEffect(state, 'domainBurst', f.x, f.y, f.z + 60, 34, '#38BDF8', spec.name);
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 150, 46, '#FDE047', `${spec.name}! ${secs}s`);
  } else {
    pushEffect(state, 'domainBurst', f.x, f.y, f.z + 60, 34, '#f4b6c2', spec.name);
    pushEffect(state, 'skill3Flash', f.x, f.y, f.z + 60, 32, '#f4b6c2', spec.name);
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 150, 44, '#fbcfe8', `${spec.name}! ${secs}s`);
  }
}

function startDomainClash(state: GameState, priorDomainOwner: PlayerId | null): void {
  const [f0, f1] = state.fighters;
  if (!f0.config.domainSkill || !f1.config.domainSkill) return;

  // 清空场上飞行道具、预警与空间斩，确保双方专心对波不受偷袭
  state.projectiles.length = 0;
  state.warningZones.length = 0;
  state.shadowPools.length = 0;
  state.spatialSlashes.length = 0;

  for (const f of state.fighters) {
    f.domainFrames = 0;
    f.maxDomainFrames = 0;
    f.domainTickTimer = 0;
    f.dashFrames = 0;
    f.vx = 0;
    f.vy = 0;
    f.vz = 0;
    f.z = 0;
    f.bufferedAction = null;
    f.bufferTimer = 0;
    f.invincibleFrames = Math.max(
      f.invincibleFrames,
      DOMAIN_CLASH_DURATION_FRAMES + DOMAIN_CLASH_RESOLVE_FRAMES + 20,
    );
    enterState(f, 'idle');
  }
  f0.facing = 1;
  f1.facing = -1;

  state.domainClash = {
    phase: 'active',
    remainingFrames: DOMAIN_CLASH_DURATION_FRAMES,
    maxFrames: DOMAIN_CLASH_DURATION_FRAMES,
    spentEnergy: [0, 0],
    lastInjectFrame: [-999, -999],
    balance: 0,
    winner: null,
    priorDomainOwner,
  };

  state.hitstopFrames = Math.max(state.hitstopFrames, 10);
  state.screenShake = Math.max(state.screenShake, 14);
  pushEffect(state, 'domainClashPulse', STAGE_WIDTH / 2, 515, 95, 28, '#FFFFFF', '领域对抗');
  pushEffect(state, 'floatingText', STAGE_WIDTH / 2, 460, 160, 42, '#FEF08A', '领域对抗!');
}

function finalizeDomainClash(state: GameState, clash: DomainClashState): void {
  state.domainClash = null;

  for (const f of state.fighters) {
    f.invincibleFrames = Math.max(f.invincibleFrames, 18);
    f.bufferedAction = null;
    f.bufferTimer = 0;
    enterState(f, 'idle');
  }

  if (clash.winner === 'draw') {
    for (const f of state.fighters) {
      const spec = f.config.domainSkill;
      f.weakenedFrames = DOMAIN_CLASH_DRAW_WEAKENED_FRAMES;
      f.maxWeakenedFrames = DOMAIN_CLASH_DRAW_WEAKENED_FRAMES;
      f.nextBasicComboIndex = 0;
      f.basicComboResetTimer = 0;
      const baseCd = spec?.clashLossCooldownFrames ?? spec?.cooldownFrames ?? 12 * FPS;
      f.domainCooldownFrames = Math.round(baseCd / 2);
    }
    pushEffect(state, 'floatingText', STAGE_WIDTH / 2, 480, 155, 48, '#FDE047', '结界同碎 · 短虚弱 4s!');
    return;
  }

  if (clash.winner === 0 || clash.winner === 1) {
    const winner = state.fighters[clash.winner];
    const loser = state.fighters[clash.winner === 0 ? 1 : 0];
    const loserSpec = loser.config.domainSkill;

    // 败者：结界崩碎，进入 10s 虚弱期 + 常规冷却
    loser.weakenedFrames = DOMAIN_CLASH_LOSS_WEAKENED_FRAMES;
    loser.maxWeakenedFrames = DOMAIN_CLASH_LOSS_WEAKENED_FRAMES;
    loser.nextBasicComboIndex = 0;
    loser.basicComboResetTimer = 0;
    loser.domainCooldownFrames =
      loserSpec?.clashLossCooldownFrames ?? loserSpec?.cooldownFrames ?? 12 * FPS;

    const weakText = loser.config.id === 'chen' ? '失爪虚弱 10s!' : '领域崩碎 · 虚弱 10s!';
    pushEffect(state, 'floatingText', loser.x, loser.y, loser.z + 145, 50, '#FB7185', weakText);

    // 胜者：压碎对手并展开自己的领域
    activateDomainNow(state, winner);
  }
}

function stepDomainClash(
  state: GameState,
  input0: InputFrame,
  input1: InputFrame,
): void {
  const clash = state.domainClash;
  if (!clash) return;
  const [f0, f1] = state.fighters;

  // 双方在冲击波下退至左右对峙点，保持定身蓄力姿态
  const targetX0 = 330;
  const targetX1 = STAGE_WIDTH - 330;
  const targetY = 515;
  f0.x += (targetX0 - f0.x) * 0.24;
  f1.x += (targetX1 - f1.x) * 0.24;
  f0.y += (targetY - f0.y) * 0.24;
  f1.y += (targetY - f1.y) * 0.24;
  f0.z = 0;
  f1.z = 0;
  f0.vx = 0;
  f0.vy = 0;
  f0.vz = 0;
  f1.vx = 0;
  f1.vy = 0;
  f1.vz = 0;
  f0.facing = 1;
  f1.facing = -1;
  f0.state = 'idle';
  f1.state = 'idle';
  f0.stateFrame++;
  f1.stateFrame++;

  if (clash.phase === 'active') {
    const inputs: [InputFrame, InputFrame] = [input0, input1];
    for (let p = 0 as PlayerId; p <= 1; p = (p + 1) as PlayerId) {
      const pressed = inputs[p].domain && !state.prevInputs[p].domain;
      const fighter = state.fighters[p];
      if (pressed && getTotalEnergy(fighter) >= 1) {
        spendEnergy(fighter, 1);
        clash.spentEnergy[p] += 1;
        clash.lastInjectFrame[p] = state.frame;
        state.screenShake = Math.max(state.screenShake, 7.5);
        const riftX = STAGE_WIDTH * (0.5 + clash.balance * 0.34);
        pushEffect(
          state,
          'domainClashPulse',
          riftX,
          targetY,
          100,
          18,
          getDomainAccentColor(fighter),
          `+1`,
          p === 0 ? 1 : -1,
        );
      }
    }

    const diff = clash.spentEnergy[0] - clash.spentEnergy[1];
    const targetBalance = clamp(diff / 5, -0.82, 0.82);
    clash.balance += (targetBalance - clash.balance) * 0.18;

    clash.remainingFrames--;
    if (clash.remainingFrames <= 0) {
      if (clash.spentEnergy[0] > clash.spentEnergy[1]) {
        clash.winner = 0;
      } else if (clash.spentEnergy[1] > clash.spentEnergy[0]) {
        clash.winner = 1;
      } else {
        clash.winner = 'draw';
      }
      clash.phase = 'resolving';
      clash.remainingFrames = DOMAIN_CLASH_RESOLVE_FRAMES;
      clash.maxFrames = DOMAIN_CLASH_RESOLVE_FRAMES;
      state.screenShake = 18;

      const riftX = STAGE_WIDTH * (0.5 + clash.balance * 0.34);
      const shatterColor =
        clash.winner === 0
          ? getDomainAccentColor(f0)
          : clash.winner === 1
            ? getDomainAccentColor(f1)
            : '#FEF08A';
      pushEffect(
        state,
        'domainClashShatter',
        riftX,
        targetY,
        95,
        DOMAIN_CLASH_RESOLVE_FRAMES + 8,
        shatterColor,
        clash.winner === 'draw' ? '结界同碎!' : '领域压制!',
        clash.winner === 0 ? 1 : clash.winner === 1 ? -1 : undefined,
      );
    }
  } else {
    const endTarget = clash.winner === 0 ? 1.15 : clash.winner === 1 ? -1.15 : 0;
    clash.balance += (endTarget - clash.balance) * 0.24;
    clash.remainingFrames--;
    if (clash.remainingFrames <= 0) {
      finalizeDomainClash(state, clash);
    }
  }
}

function tryStartDomain(state: GameState, f: Fighter): boolean {
  if (state.domainClash) return false;
  if (!canCastDomainNow(f)) return false;

  const opp = state.fighters[f.id === 0 ? 1 : 0];
  // 对手正处于领域展开期间且双方均具备领域技：触发领域对抗！
  if (opp.domainFrames > 0 && opp.config.domainSkill) {
    startDomainClash(state, opp.id);
    return true;
  }

  activateDomainNow(state, f);
  return true;
}

/**
 * 2.5D 出招防打空辅助：
 * - 若玩家未强行指定反方向且对手在附近，自动微转向面向对手
 * - 上下 Y 轴有小幅错位时，柔和向对手所在纵深吸附贴近
 * - 近战起手略微差半步时，轻轻往前垫一小步增强黏手感
 */
function applyAttackAutoAssist(
  state: GameState,
  f: Fighter,
  move: SkillMove,
  explicitMoveX: -1 | 0 | 1,
): void {
  if (move.stanceToggle || move.parrySpec || move.gunReloadSpec) return;
  const opp = state.fighters[f.id === 0 ? 1 : 0];
  if (opp.state === 'ko') return;

  const dx = opp.x - f.x;
  const dy = opp.y - f.y;
  const absDx = Math.abs(dx);
  const absDy = Math.abs(dy);

  if (absDx > ATTACK_MAGNET_RANGE_X || absDy > ATTACK_MAGNET_RANGE_Y) {
    return;
  }

  // 1. 玩家没按左右方向时，自动朝近身对手转向
  if (explicitMoveX === 0 && absDx > 6) {
    f.facing = dx >= 0 ? 1 : -1;
  }

  // 2. Y 轴柔和吸附，减少 2.5D 错轴挥空
  if (absDy > 4) {
    const stepY = Math.min(absDy, ATTACK_MAGNET_STEP_Y);
    f.y = clamp(f.y + Math.sign(dy) * stepY, ARENA_MIN_Y, ARENA_MAX_Y);
  }

  // 3. 近战小幅垫步追击
  const isMeleeMove =
    !move.projectile && !move.targetFootTrack && !move.holdChannel && move.hitboxW > 0;
  if (isMeleeMove && dx * f.facing > 0 && absDx > 68 && absDx <= 165) {
    const stepX = Math.min(absDx - 64, ATTACK_MAGNET_STEP_X);
    f.x = clamp(f.x + f.facing * stepX, ARENA_MIN_X, ARENA_MAX_X);
  }
}

function startSkill(
  state: GameState,
  f: Fighter,
  skillId: SkillId,
  explicitMoveX: -1 | 0 | 1 = 0,
): boolean {
  // 领域结束后的 15s 虚弱期：禁用全部技能，且普攻止步于 3A
  if (f.weakenedFrames > 0) {
    if (skillId === 'skill1' || skillId === 'skill2' || skillId === 'skill3') {
      return false;
    }
    const maxBasic = getMaxBasicComboLength(f);
    const basicIdxCheck = BASIC_COMBO_ORDER.indexOf(skillId as BasicAttackId);
    if (basicIdxCheck >= maxBasic) {
      return false;
    }
  }

  const isGunShot = skillId === 'skill3' && Boolean(f.config.gunShotMove) && f.ammoCount > 0;
  const move = isGunShot ? f.config.gunShotMove! : getFighterMove(f, skillId);
  const isBasicCheck = skillId.startsWith('atk');
  if (isBasicCheck && f.basicAttackCooldownFrames > 0) return false;
  if (skillId === 'skill1' && f.cooldowns.skill1 > 0) return false;
  if (skillId === 'skill2' && f.cooldowns.skill2 > 0) return false;
  if (skillId === 'skill3') {
    if (isGunShot) {
      if (f.gunShotCooldownFrames > 0) return false;
    } else if (f.cooldowns.skill3 > 0) {
      return false;
    }
  }
  if (move.energyCost > 0 && getTotalEnergy(f) < move.energyCost) return false;

  const cdScale = (state.matchRule === 'pve' && f.id === 0 ? 0.75 : 1) * f.pveCooldownMult;
  if (isBasicCheck && move.cooldownFrames > 0) {
    f.basicAttackCooldownFrames = move.cooldownFrames;
  }
  if (skillId === 'skill1') f.cooldowns.skill1 = Math.round(move.cooldownFrames * cdScale);
  if (skillId === 'skill2') f.cooldowns.skill2 = Math.round(move.cooldownFrames * cdScale);
  if (skillId === 'skill3') {
    if (isGunShot) {
      const reloadMove = f.config.customMoves?.skill3;
      const reloadSpec = reloadMove?.gunReloadSpec;
      f.ammoCount = Math.max(0, f.ammoCount - 1);
      f.gunShotCooldownFrames = reloadSpec?.shotCooldownFrames ?? 16;
      if (f.ammoCount === 0 && reloadSpec) {
        f.cooldowns.skill3 = Math.round(reloadSpec.cooldownAfterEmptyFrames * cdScale);
      }
    } else if (!move.gunReloadSpec) {
      f.cooldowns.skill3 = Math.round(move.cooldownFrames * cdScale);
    }
  }
  if (move.energyCost > 0) {
    spendEnergy(f, move.energyCost);
  }

  // 3 技能弹匣上膛（如琴吹未夜 M45A1：扣完 8 能后吃光全部剩余额外能量，每点 +1 发子弹）
  let reloadedAmmo = 0;
  if (skillId === 'skill3' && !isGunShot && move.gunReloadSpec) {
    const extraBullets = Math.floor(f.bonusEnergy);
    f.bonusEnergy = 0;
    reloadedAmmo = move.gunReloadSpec.baseAmmo + extraBullets;
    f.ammoCount = reloadedAmmo;
    f.maxAmmoCount = reloadedAmmo;
  }

  // 1 技能正反手切换（如琴吹未夜）：立即切姿态并保留下一段普攻进度
  if (move.stanceToggle) {
    f.stance = f.stance === 'reverse' ? 'forward' : 'reverse';
    pushEffect(
      state,
      'floatingText',
      f.x,
      f.y,
      f.z + 126,
      24,
      '#9BB89F',
      f.stance === 'forward' ? '切·正手' : '切·反手',
    );
    pushEffect(state, 'bladeSlash', f.x + f.facing * 24, f.y, f.z + 58, 10, '#9BB89F', undefined, f.facing);
  }

  // 若是在僵直或击飞状态强行释放的技能，清除异常状态并给提示
  if (f.state === 'hitstun' || f.state === 'launched' || f.state === 'knockdown') {
    f.stunFrames = 0;
    f.vz = 0;
    f.yellowProtected = false;
    pushEffect(
      state,
      'floatingText',
      f.x,
      f.y,
      f.z + 125,
      30,
      '#38bdf8',
      '反制爆发!',
    );
  }

  f.state = 'attack';
  f.stateFrame = 0;
  f.currentSkill = skillId;
  f.lastSkill3WasShot = isGunShot;
  f.parryActiveFrames = move.parrySpec ? move.parrySpec.activeFrames : 0;
  f.skillHitDone = false;
  f.secondHitDone = false;
  f.grabbedTargetId = null;
  f.grabSlamCount = 0;
  f.skillLastHitFrame = -999;
  f.projectileSpawned = false;
  f.activeSkillDamageMult = 1;
  f.activeSkillUnblockable = false;
  f.guardHoldFrames = 0;
  f.dashFrames = 0;
  f.vx = 0;
  f.vy = 0;
  applyAttackAutoAssist(state, f, move, explicitMoveX);

  // 更新本轮普攻连段推进索引：保证同一轮普攻严格按 1A->2A->3A->4A->5A 推进，虚弱期在 3A 截止
  // 注意：1 技能切姿态与 M45A1 点射均保留当前普攻段数记忆，支持无缝跨态连段与刀枪混连！
  const maxBasicLen = getMaxBasicComboLength(f);
  const basicIdx = BASIC_COMBO_ORDER.indexOf(skillId as BasicAttackId);
  if (basicIdx >= 0) {
    if (basicIdx < maxBasicLen - 1) {
      f.nextBasicComboIndex = basicIdx + 1;
      f.basicComboResetTimer = 60; // 整体放宽至 1.0 秒（含自发移动/格挡后衔接下一段）
    } else {
      f.nextBasicComboIndex = 0;
      f.basicComboResetTimer = 0;
    }
  } else if (move.stanceToggle || isGunShot) {
    if (f.nextBasicComboIndex > 0) {
      f.basicComboResetTimer = 60;
    }
  } else {
    f.nextBasicComboIndex = 0;
    f.basicComboResetTimer = 0;
  }

  // 4A 纯蓄力等发动即回能招式
  if (move.selfEnergyOnCast && move.selfEnergyOnCast > 0) {
    const gain = move.selfEnergyOnCast * (state.matchRule === 'pve' ? f.pveEnergyGainMult : 1);
    f.energy = roundEnergy(Math.min(f.maxEnergy, f.energy + gain));
    pushEffect(
      state,
      'floatingText',
      f.x,
      f.y,
      f.z + 132,
      26,
      f.domainFrames > 0 ? '#38BDF8' : '#FDE047',
      `蓄星 +${move.selfEnergyOnCast.toFixed(1)}能`,
    );
  }

  // 芸香 1 技：肉弹蹦蹦砸 — 高高蹦起砸向对手并连续弹跳
  if (move.bounceSlamSpec) {
    const bs = move.bounceSlamSpec;
    const opp = state.fighters[f.id === 0 ? 1 : 0];
    f.z = Math.max(f.z, 2);
    f.vz = bs.initialVz;
    f.catBounceRemaining = bs.bounces;
    f.catSquashType = 'launch';
    f.catSquashFrames = 10;
    const dx = opp.state !== 'ko' ? opp.x - f.x : f.facing * 200;
    const dy = opp.state !== 'ko' ? opp.y - f.y : 0;
    f.facing = dx >= 0 ? 1 : -1;
    f.vx = clamp(dx / 24, -bs.forwardSpeed, bs.forwardSpeed);
    if (Math.abs(f.vx) < 3.6) f.vx = f.facing * 5.2;
    f.vy = clamp(dy / 26, -4.5, 4.5);
  }

  // 芸香 2 技：疯狂猫球弹射 — 化作圆球冲向屏幕边缘并四壁极速连弹
  if (move.wallRicochetSpec) {
    const wr = move.wallRicochetSpec;
    const opp = state.fighters[f.id === 0 ? 1 : 0];
    f.catRicochetFrames = wr.durationFrames;
    f.catRicochetBounces = 0;
    f.catSquashType = 'launch';
    f.catSquashFrames = 8;
    const angleDirY = opp.state !== 'ko' && opp.y < f.y ? -0.44 : 0.44;
    const norm = Math.hypot(1, angleDirY);
    f.catRicochetVx = (f.facing / norm) * wr.speed;
    f.catRicochetVy = (angleDirY / norm) * wr.speed * 0.56;
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 118, 28, '#FBBF24', '疯狂弹射!');
  }

  // 芸香 3 技：猫猫核爆分裂 — 本体轰然爆炸短暂隐身无敌，炸出 5 只大胖棕猫弹球
  if (move.catSplitBurstSpec) {
    const cs = move.catSplitBurstSpec;
    f.catHiddenFrames = cs.hiddenFrames;
    f.invincibleFrames = Math.max(f.invincibleFrames, cs.hiddenFrames + 4);
    state.screenShake = Math.max(state.screenShake, 11);
    pushEffect(state, 'catExplosion', f.x, f.y, f.z + 44, 28, '#FBBF24');
    pushEffect(state, 'floatingText', f.x, f.y, f.z + 132, 38, '#FBBF24', '猫猫核爆分裂!');

    const baseR = cs.tierRadii[0];
    const baseDmg = cs.tierDamages[0];
    for (let k = 0; k < cs.initialCount; k++) {
      const angle = (Math.PI * 2 * k) / cs.initialCount + 0.31;
      const spd = cs.speedMin + ((k * 37) % 10) * ((cs.speedMax - cs.speedMin) / 10);
      const vx = Math.cos(angle) * spd;
      const vy = Math.sin(angle) * spd * 0.52;
      state.projectiles.push({
        id: state.nextEntityId++,
        owner: f.id,
        skillId: 'skill3',
        x: clamp(f.x + Math.cos(angle) * 26, ARENA_MIN_X + 18, ARENA_MAX_X - 18),
        y: clamp(f.y + Math.sin(angle) * 14, ARENA_MIN_Y + 10, ARENA_MAX_Y - 10),
        z: 26 + (k % 3) * 12,
        vx,
        vy,
        vz: 4.5 + (k % 3) * 1.4,
        facing: vx >= 0 ? 1 : -1,
        width: baseR * 2,
        height: baseR * 2,
        depthY: 44,
        life: cs.maxLifeFrames,
        maxLife: cs.maxLifeFrames,
        hitDone: false,
        color: '#8C5A3C',
        coreColor: '#E8C9A5',
        noStun: true,
        visual: 'cat_ball',
        damageOverride: baseDmg,
        catSplitTier: 0,
        catMaxSplits: cs.maxSplits,
        catTierDamages: [...cs.tierDamages],
        catTierRadii: [...cs.tierRadii],
        catRadius: baseR,
        catRollAngle: angle,
        catSquashFrames: 6,
        catSquashAxis: 'x',
        catHitCooldownFrames: cs.hitCooldownFrames,
      });
    }
  }

  // 技能释放时 Buff 与自身层数强化/消耗处理
  const buffCfg = f.config.skillBuffs[skillId];
  if (buffCfg?.onCastSelfBuffs) {
    for (const grant of buffCfg.onCastSelfBuffs) {
      const inst = applyBuff(f, grant.buffId, grant.stacks, grant.durationFrames);
      const def = BUFF_REGISTRY[grant.buffId];
      pushEffect(
        state,
        'floatingText',
        f.x,
        f.y,
        f.z + 128,
        28,
        def.color,
        `${def.name} ×${inst.stacks}`,
      );
    }
  }
  if (buffCfg?.stackSynergy && buffCfg.stackSynergy.source === 'self') {
    const syn = buffCfg.stackSynergy;
    const stacks = getBuffStacks(f, syn.buffId);
    if (stacks >= syn.minStacks) {
      const used = syn.consumeOnTrigger ? consumeBuffStacks(f, syn.buffId) : stacks;
      if (syn.damageBonusPerStack) {
        f.activeSkillDamageMult += syn.damageBonusPerStack * used;
      }
      if (syn.unblockableAtStacks !== undefined && used >= syn.unblockableAtStacks) {
        f.activeSkillUnblockable = true;
      }
      const tag = f.activeSkillUnblockable ? ' [破防!]' : '';
      pushEffect(
        state,
        'floatingText',
        f.x,
        f.y,
        f.z + 140,
        34,
        '#fde047',
        `${syn.triggerLabel ?? '层数强化!'} ×${used}${tag}`,
      );
    }
  }

  if (move.superArmor) {
    f.superArmorFrames = move.totalFrames;
  }
  // 副本与剧情模式抗打断加强：重段普攻 (3A/4A/5A) 与全部技能释放期间自带抗打断霸体
  if (
    f.pveEnhancedAction &&
    (skillId === 'atk3' ||
      skillId === 'atk4' ||
      skillId === 'atk5' ||
      skillId === 'skill1' ||
      skillId === 'skill2' ||
      skillId === 'skill3')
  ) {
    f.superArmorFrames = Math.max(f.superArmorFrames, move.totalFrames);
  }
  if (move.invincibleEnd) {
    f.invincibleFrames = Math.max(f.invincibleFrames, move.invincibleEnd);
  }
  if (move.activateFormFrames) {
    f.formFrames = move.activateFormFrames;
    f.maxFormFrames = move.activateFormFrames;
    if (f.config.formGuardGauge) {
      f.maxGuardGauge = f.config.formGuardGauge;
      f.guardGauge = Math.min(f.maxGuardGauge, f.guardGauge + f.config.formGuardGauge * 0.5);
      f.guardCooldownFrames = 0;
    }
    pushEffect(
      state,
      'floatingText',
      f.x,
      f.y,
      f.z + 142,
      36,
      '#c4b5fd',
      `音符化剑! 护盾${f.maxGuardGauge}`,
    );
  }
  if (skillId === 'skill3' && !isGunShot) {
    state.hitstopFrames = Math.max(state.hitstopFrames, 10);
    state.screenShake = Math.max(state.screenShake, 10);
    pushEffect(
      state,
      'skill3Flash',
      f.x,
      f.y,
      f.z + 60,
      28,
      f.config.accentColor,
      f.config.skillNames.skill3,
    );
    if (reloadedAmmo > 0) {
      pushEffect(
        state,
        'floatingText',
        f.x,
        f.y,
        f.z + 144,
        36,
        '#C2A679',
        `M45A1上膛! ${reloadedAmmo}发`,
      );
    }
  }
  return true;
}

/**
 * 火影式“替身脱身”：在受击僵直、击飞浮空或倒地时按闪避键触发
 * - 瞬间清除受击控制并无敌闪现到对手侧后方（若玩家按住方向则顺方向脱身）
 * - 独立于普通闪避冷却（PVE 6s / PVP 10s），保留“逼替身/抓空档”的博弈感
 */
function tryTriggerSubstitution(
  state: GameState,
  f: Fighter,
  input: InputFrame,
): boolean {
  if (f.substitutionCooldownFrames > 0) return false;
  if (
    f.state !== 'hitstun' &&
    f.state !== 'launched' &&
    f.state !== 'knockdown'
  ) {
    return false;
  }

  const opp = state.fighters[f.id === 0 ? 1 : 0];
  // 若正在被对手抓投（如泷泽辰 3 技能），立刻解除抓投绑定
  if (opp.grabbedTargetId === f.id) {
    opp.grabbedTargetId = null;
    opp.grabSlamCount = 0;
  }

  // 原地留下替身烟雾与残影
  pushEffect(state, 'substitutionPoof', f.x, f.y, f.z + 52, 22, '#e2e8f0');
  pushEffect(state, 'dashAfterimage', f.x, f.y, f.z, 14, '#38bdf8', undefined, f.facing);

  let targetX: number;
  let targetY = f.y;
  if (input.moveX !== 0 || input.moveY !== 0) {
    // 玩家明确推了方向，顺方向拉开/绕位
    targetX = clamp(f.x + input.moveX * 120, ARENA_MIN_X + 18, ARENA_MAX_X - 18);
    targetY = clamp(f.y + input.moveY * 52, ARENA_MIN_Y + 8, ARENA_MAX_Y - 8);
  } else {
    // 默认绕到对手身后，若身后贴墙则改落对手身前安全位
    const behindDir = opp.facing === 1 ? -1 : 1;
    const rawBehindX = opp.x + behindDir * SUBSTITUTION_BEHIND_OFFSET_X;
    if (rawBehindX >= ARENA_MIN_X + 20 && rawBehindX <= ARENA_MAX_X - 20) {
      targetX = rawBehindX;
    } else {
      targetX = clamp(
        opp.x - behindDir * SUBSTITUTION_BEHIND_OFFSET_X,
        ARENA_MIN_X + 20,
        ARENA_MAX_X - 20,
      );
    }
    targetY = clamp(opp.y, ARENA_MIN_Y + 8, ARENA_MAX_Y - 8);
  }

  f.x = targetX;
  f.y = targetY;
  f.z = 0;
  f.vx = 0;
  f.vy = 0;
  f.vz = 0;
  f.stunFrames = 0;
  f.yellowProtected = false;
  f.protection = 0;
  f.dashFrames = 0;
  f.facing = opp.x >= f.x ? 1 : -1;
  enterState(f, 'idle');

  const subCd =
    state.matchRule === 'pve'
      ? Math.round(SUBSTITUTION_COOLDOWN_PVE * f.pveCooldownMult)
      : SUBSTITUTION_COOLDOWN_PVP;
  f.maxSubstitutionCooldownFrames = subCd;
  f.substitutionCooldownFrames = subCd;
  f.invincibleFrames = Math.max(
    f.invincibleFrames,
    state.matchRule === 'pve' ? SUBSTITUTION_INVINCIBLE_PVE : SUBSTITUTION_INVINCIBLE_PVP,
  );
  f.counter3AWindowFrames = Math.max(f.counter3AWindowFrames, 36);

  state.hitstopFrames = Math.max(state.hitstopFrames, state.matchRule === 'pve' ? 5 : 4);
  pushEffect(state, 'substitutionPoof', f.x, f.y, 52, 18, '#38bdf8');
  pushEffect(
    state,
    'floatingText',
    f.x,
    f.y,
    f.z + 138,
    34,
    '#38bdf8',
    '替身脱身! →3A',
  );
  return true;
}

/**
 * 主动跳跃：在地面站立、移动、格挡或普攻取消窗后可随时起跳，躲避红圈/低空弹幕或打立体空战
 */
function tryStartJump(state: GameState, f: Fighter, input: InputFrame): boolean {
  if (f.z > 1) return false;
  const canJumpFromAttack =
    f.state === 'attack' &&
    f.currentSkill !== null &&
    f.currentSkill.startsWith('atk') &&
    f.stateFrame >= Math.max(1, getFighterMove(f, f.currentSkill).cancelStart - 2);
  if (
    f.state !== 'idle' &&
    f.state !== 'move' &&
    f.state !== 'guard' &&
    !canJumpFromAttack
  ) {
    return false;
  }

  const preserveDashVx = f.dashFrames > 0 ? f.dashVx * 0.65 : 0;
  f.dashFrames = 0;
  enterState(f, 'jump');
  f.z = 2;
  f.vz = JUMP_VELOCITY_Z;
  f.airDashUsed = false;
  f.airAttackUsed = false;
  if (input.moveX !== 0) {
    f.facing = input.moveX;
    f.vx = input.moveX * AIR_MOVE_SPEED_X;
  } else if (preserveDashVx !== 0) {
    f.vx = preserveDashVx;
  }
  f.vy = input.moveY * AIR_MOVE_SPEED_Y;

  pushEffect(state, 'dashAfterimage', f.x, f.y, 0, 8, '#e2e8f0', undefined, f.facing);
  return true;
}

function tryStartDash(state: GameState, f: Fighter, input: InputFrame): boolean {
  if (f.dashCooldownFrames > 0 || f.dashFrames > 0) return false;
  const isAirborne = f.z > 1 || f.state === 'jump';
  if (isAirborne && f.airDashUsed) return false;
  // 允许在 idle / move / guard / jump / attack 中随时发动闪避（普攻/技能与空中均可闪避！）
  if (
    f.state !== 'idle' &&
    f.state !== 'move' &&
    f.state !== 'guard' &&
    f.state !== 'jump' &&
    f.state !== 'attack'
  ) {
    return false;
  }
  const cost = f.config.dashEnergyCost;
  if (cost > 0 && getTotalEnergy(f) < cost) return false;

  // 若正在出招中闪避取消，干净退出攻击态但保留普攻连段记忆，方便闪完接着打下一段
  if (f.state === 'attack') {
    if (f.grabbedTargetId !== null) {
      f.grabbedTargetId = null;
      f.grabSlamCount = 0;
    }
    enterState(f, isAirborne ? 'jump' : 'move');
    f.bufferedAction = null;
    f.bufferTimer = 0;
  }

  if (isAirborne) {
    f.airDashUsed = true;
    f.vz = Math.max(f.vz, 2.2); // 空闪带轻微滞空托举感
  }

  if (cost > 0) {
    spendEnergy(f, cost);
  }
  f.dashFrames = DASH_DURATION_FRAMES;
  // 统一闪避冷却与无敌帧：PVE 宽松爽快，PVP 适度收敛防无限赖皮
  f.dashCooldownFrames = f.pveEnhancedAction
    ? Math.round(DASH_COOLDOWN_FRAMES * 0.65)
    : state.matchRule === 'pve'
      ? Math.round(DASH_COOLDOWN_FRAMES * 0.8)
      : DASH_COOLDOWN_FRAMES;
  const dashInvFrames =
    state.matchRule === 'pve'
      ? f.pveEnhancedAction
        ? DASH_INVINCIBLE_FRAMES_PVE + 2
        : DASH_INVINCIBLE_FRAMES_PVE
      : DASH_INVINCIBLE_FRAMES_PVP;
  f.invincibleFrames = Math.max(f.invincibleFrames, dashInvFrames);

  const dirX = input.moveX !== 0 ? input.moveX : input.moveY === 0 ? f.facing : 0;
  const dirY = input.moveY;
  if (dirX !== 0) {
    f.facing = dirX as Facing;
  }

  // 斜向位移做归一化，保持速度一致
  const diag = dirX !== 0 && dirY !== 0 ? 0.7071 : 1;
  const dashBoost = f.pveEnhancedAction ? 1.15 : 1;
  f.dashVx = dirX * DASH_SPEED_X * diag * dashBoost;
  f.dashVy = dirY * DASH_SPEED_Y * diag * dashBoost;

  pushEffect(
    state,
    'dashAfterimage',
    f.x,
    f.y,
    f.z,
    12,
    f.config.accentColor,
    undefined,
    f.facing,
  );
  return true;
}

function extractEdgeAction(curr: InputFrame, prev: InputFrame): BufferedAction {
  if (curr.domain && !prev.domain) return 'domain';
  if (curr.skill3 && !prev.skill3) return 'skill3';
  if (curr.skill2 && !prev.skill2) return 'skill2';
  if (curr.skill1 && !prev.skill1) return 'skill1';
  if (curr.attack && !prev.attack) return 'attack';
  return null;
}

function consumeBufferedAction(
  state: GameState,
  f: Fighter,
  input: InputFrame,
): void {
  if (!f.bufferedAction) return;

  // 0. 独立领域技（如泷泽辰「领域·猫野大行军」）
  if (f.bufferedAction === 'domain') {
    if (tryStartDomain(state, f)) {
      f.bufferedAction = null;
      f.bufferTimer = 0;
    }
    return;
  }

  // 1. 在普通/格挡/空中或“允许受击释放”的异常状态下直接出招
  if (f.bufferedAction === 'attack') {
    if (f.state === 'jump') {
      if (!f.airAttackUsed) {
        if (input.moveX !== 0) f.facing = input.moveX;
        if (startSkill(state, f, 'airAtk', input.moveX)) {
          f.airAttackUsed = true;
          f.vz = Math.max(f.vz, 4.2); // 空中出招自带轻微滞空托举
          f.bufferedAction = null;
          f.bufferTimer = 0;
        }
      }
      return;
    }
    if (f.state === 'idle' || f.state === 'move' || f.state === 'guard') {
      if (input.moveX !== 0) f.facing = input.moveX;
      const maxBasicLen = getMaxBasicComboLength(f);
      // 1. 副本/剧情模式闪避反击 & 格挡反击窗口：反击直接进入 3A（附带 +35% 反击增伤与霸体）
      let startAtk: BasicAttackId = 'atk1';
      let isCounter3A = false;
      if (f.counter3AWindowFrames > 0) {
        startAtk = BASIC_COMBO_ORDER[Math.min(2, maxBasicLen - 1)];
        isCounter3A = true;
        f.counter3AWindowFrames = 0;
        f.perfectGuardWindowFrames = 0;
        pushEffect(
          state,
          'floatingText',
          f.x,
          f.y,
          f.z + 136,
          30,
          '#fde047',
          '反击·直入3A!',
        );
      } else if (f.perfectGuardWindowFrames > 0) {
        const idx = clamp(f.config.perfectGuardComboStep - 1, 0, maxBasicLen - 1);
        startAtk = BASIC_COMBO_ORDER[idx];
        f.perfectGuardWindowFrames = 0;
        pushEffect(
          state,
          'floatingText',
          f.x,
          f.y,
          f.z + 130,
          28,
          '#fde047',
          `完挡反击·${idx + 1}A!`,
        );
      } else if (f.basicComboResetTimer > 0 && f.nextBasicComboIndex > 0 && f.nextBasicComboIndex < maxBasicLen) {
        startAtk = BASIC_COMBO_ORDER[clamp(f.nextBasicComboIndex, 0, maxBasicLen - 1)];
      }
      if (startSkill(state, f, startAtk, input.moveX)) {
        if (isCounter3A) {
          const counterMult = state.matchRule === 'pve' ? 1.35 : 1.2;
          f.activeSkillDamageMult = Math.max(f.activeSkillDamageMult, counterMult);
          f.superArmorFrames = Math.max(f.superArmorFrames, state.matchRule === 'pve' ? 24 : 14);
        }
        f.bufferedAction = null;
        f.bufferTimer = 0;
      }
      return;
    }
  } else if (canUseSkillInCurrentState(f, f.bufferedAction)) {
    if (input.moveX !== 0) f.facing = input.moveX;
    if (startSkill(state, f, f.bufferedAction, input.moveX)) {
      f.bufferedAction = null;
      f.bufferTimer = 0;
    }
    return;
  }

  // 2. 在攻击取消窗口内衔接下一段普攻或技能取消（适当提前 2 帧宽容度，手感更顺）
  if (f.state === 'attack' && f.currentSkill) {
    const curMove = getFighterMove(f, f.currentSkill);
    const isNonHitCancelable = Boolean(curMove.stanceToggle) || (f.currentSkill === 'skill3' && f.lastSkill3WasShot);
    const effectiveCancelStart = isNonHitCancelable
      ? curMove.cancelStart
      : Math.max(curMove.activeStart + 1, curMove.cancelStart - 2);
    if (f.stateFrame < effectiveCancelStart) return;

    if (f.bufferedAction === 'attack') {
      if (curMove.nextCombo) {
        const nextIdx = BASIC_COMBO_ORDER.indexOf(curMove.nextCombo);
        if (nextIdx >= 0 && nextIdx < getMaxBasicComboLength(f)) {
          if (input.moveX !== 0) f.facing = input.moveX;
          if (startSkill(state, f, curMove.nextCombo, input.moveX)) {
            f.bufferedAction = null;
            f.bufferTimer = 0;
          }
        }
        return;
      }
      // 1 技能切正反手或 M45A1 点射后可无缝续接下一段普攻（不重置回 1A）
      if (isNonHitCancelable) {
        const maxBasicLen = getMaxBasicComboLength(f);
        const resumeIdx =
          f.basicComboResetTimer > 0 && f.nextBasicComboIndex > 0 && f.nextBasicComboIndex < maxBasicLen
            ? f.nextBasicComboIndex
            : 0;
        const nextAtk = BASIC_COMBO_ORDER[resumeIdx];
        if (input.moveX !== 0) f.facing = input.moveX;
        if (startSkill(state, f, nextAtk, input.moveX)) {
          f.bufferedAction = null;
          f.bufferTimer = 0;
        }
        return;
      }
    }

    const isBasicAttack = f.currentSkill.startsWith('atk');
    if (
      (isBasicAttack || isNonHitCancelable) &&
      (f.bufferedAction === 'skill1' ||
        f.bufferedAction === 'skill2' ||
        f.bufferedAction === 'skill3')
    ) {
      // 防止同一技能在取消窗内自我无限重入（点射由 gunShotCooldownFrames 限制）
      if (f.bufferedAction === f.currentSkill && !curMove.stanceToggle) return;
      if (input.moveX !== 0) f.facing = input.moveX;
      if (startSkill(state, f, f.bufferedAction, input.moveX)) {
        f.bufferedAction = null;
        f.bufferTimer = 0;
      }
    }
  }
}

function triggerGuardBreak(state: GameState, defender: Fighter): void {
  defender.guardGauge = 0;
  defender.guardCooldownFrames = GUARD_BREAK_COOLDOWN_FRAMES;
  defender.stunFrames = GUARD_BREAK_STUN_FRAMES;
  defender.dashFrames = 0;
  defender.vx = -defender.facing * 6;
  enterState(defender, 'guardBreak');
  state.hitstopFrames = Math.max(state.hitstopFrames, 8);
  state.screenShake = Math.max(state.screenShake, 8);
  pushEffect(state, 'guardBreakBurst', defender.x, defender.y, defender.z + 60, 24, '#ef4444');
  pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 135, 38, '#f87171', '破防! 冷却2s');
}

function applyHit(
  state: GameState,
  attacker: Fighter,
  defender: Fighter,
  move: SkillMove,
  hitX: number,
  hitY: number,
  hitZ: number,
  sourceX: number,
): boolean {
  if (defender.state === 'ko') return false;
  if (defender.invincibleFrames > 0) {
    // 全模式极限闪避：在闪避无敌帧内躲过攻击时，激活反击直入 3A 窗口 + 回能奖励
    if (defender.dashFrames > 0 && defender.counter3AWindowFrames < 25) {
      defender.counter3AWindowFrames = PERFECT_DODGE_COUNTER_WINDOW;
      defender.energy = roundEnergy(
        Math.min(defender.maxEnergy, defender.energy + PERFECT_DODGE_ENERGY_GAIN),
      );
      state.hitstopFrames = Math.max(state.hitstopFrames, state.matchRule === 'pve' ? 5 : 3);
      pushEffect(state, 'perfectGuardFlash', defender.x, defender.y, defender.z + 65, 16, '#fde047');
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 140,
        32,
        '#fde047',
        '极限闪避! →3A',
      );
    }
    return false;
  }
  if (defender.state === 'knockdown' && !move.canHitGround) return false;
  if (defender.yellowProtected && defender.z <= 1) return false;

  const attStats = aggregateBuffStats(attacker);
  const defStats = aggregateBuffStats(defender);
  const buffCfg = attacker.config.skillBuffs[move.id];

  // 检查目标 Debuff 层数是否触发破防（例如北笙 3 技能打满 3 层奶渍破盾）
  const targetUnblockable =
    buffCfg?.stackSynergy?.source === 'target' &&
    buffCfg.stackSynergy.unblockableAtStacks !== undefined &&
    getBuffStacks(defender, buffCfg.stackSynergy.buffId) >=
      buffCfg.stackSynergy.unblockableAtStacks;

  const isUnblockable = Boolean(
    move.unblockable || attacker.activeSkillUnblockable || targetUnblockable,
  );

  // 强化招架弹反判定（如琴吹未夜 2 技能：60 帧内视为完挡不耗盾并触发特殊弹反；可被抓取技破招）
  if (
    defender.state === 'attack' &&
    defender.currentSkill === 'skill2' &&
    defender.parryActiveFrames > 0
  ) {
    const parryMove = getFighterMove(defender, 'skill2');
    const parrySpec = parryMove.parrySpec;
    if (parrySpec) {
      if (move.grabSlam) {
        // 抓取技直接破除强化招架！
        defender.parryActiveFrames = 0;
        pushEffect(
          state,
          'floatingText',
          defender.x,
          defender.y,
          defender.z + 142,
          34,
          '#fb7185',
          '抓取破招!',
        );
      } else {
        // 触发强化弹反：免伤、不耗格挡条、+1 额外能量、反击 135 伤 + 40 帧眩晕
        defender.parryActiveFrames = 0;
        defender.facing = attacker.x >= defender.x ? 1 : -1;
        enterState(defender, 'idle');
        defender.invincibleFrames = Math.max(defender.invincibleFrames, 14);
        const gained = grantBonusEnergy(defender, parrySpec.bonusEnergyGain);

        const pveBoost =
          state.matchRule === 'pve' && defender.id === 0 ? 1.25 * defender.pveAtkMult : 1;
        const bossMult = attacker.isBoss && attacker.staggerFrames > 0 ? 1.5 : 1;
        const counterDmg = Math.max(
          1,
          Math.round(parrySpec.counterDamage * pveBoost * bossMult),
        );

        state.hitstopFrames = Math.max(state.hitstopFrames, 10);
        state.screenShake = Math.max(state.screenShake, 8);
        pushEffect(state, 'parryFlash', hitX, hitY, hitZ, 20, '#9BB89F');
        pushEffect(
          state,
          'bladeSlash',
          attacker.x,
          attacker.y,
          attacker.z + 62,
          14,
          '#9BB89F',
          undefined,
          defender.facing,
        );

        if (attacker.state !== 'ko') {
          attacker.hp = Math.max(0, attacker.hp - counterDmg);
          defender.comboCount += 1;
          defender.comboTimer = COMBO_DISPLAY_FRAMES;
          const pushDir: Facing = defender.x <= attacker.x ? 1 : -1;
          attacker.vx = pushDir * parrySpec.counterKnockbackX;
          attacker.vy = 0;
          attacker.dashFrames = 0;
          if (attacker.hp <= 0) {
            attacker.vz = 12;
            attacker.stunFrames = 999;
            enterState(attacker, 'ko');
            state.winner = defender.id;
            state.hitstopFrames = 16;
            state.screenShake = 14;
          } else {
            attacker.stunFrames =
              state.matchRule === 'pve'
                ? Math.max(16, Math.round(parrySpec.counterStunFrames * 0.6))
                : parrySpec.counterStunFrames;
            enterState(attacker, 'hitstun');
          }
        }

        const energyTag = gained > 0 ? ` +${gained}额外能` : '';
        pushEffect(
          state,
          'floatingText',
          defender.x,
          defender.y,
          defender.z + 138,
          36,
          '#9BB89F',
          `强化弹反! -${counterDmg}${energyTag}`,
        );
        return true;
      }
    }
  }

  // 正面格挡判定：攻击来源位于防御者正前方（允许中心 14px 容差）
  const isFrontAttack = (sourceX - defender.x) * defender.facing >= -14;
  const isGuardingFront =
    defender.state === 'guard' &&
    isFrontAttack &&
    !isUnblockable &&
    defender.guardCooldownFrames === 0;

  if (isGuardingFront) {
    // 远近自动双格挡（如泷泽辰：按攻击来源距离区分远猫爪 70%不可完挡 / 近佩剑 50%可完挡，虚弱期失猫爪强制佩剑）
    const dualGuard = defender.config.dualGuard;
    let damageReduction = defender.config.baseGuardReduction ?? GUARD_DAMAGE_REDUCTION;
    let allowPerfectGuard = true;
    let guardLabelPrefix = defender.config.visualStyle === 'huihuiku' ? '木藤格挡' : '格挡';
    let guardSparkColor = defender.config.visualStyle === 'huihuiku' ? '#A3D977' : '#38bdf8';

    if (dualGuard) {
      const distToAttacker = Math.hypot(
        attacker.x - defender.x,
        (attacker.y - defender.y) * 1.4,
      );
      const isRangedByDist =
        defender.weakenedFrames === 0 && distToAttacker > dualGuard.rangedDistanceThreshold;
      if (isRangedByDist) {
        damageReduction = dualGuard.rangedReduction;
        allowPerfectGuard = dualGuard.rangedAllowPerfect;
        defender.lastGuardMode = 'ranged';
        guardLabelPrefix = '猫爪格挡';
        guardSparkColor = '#f4b6c2';
      } else {
        damageReduction = dualGuard.meleeReduction;
        allowPerfectGuard = dualGuard.meleeAllowPerfect;
        defender.lastGuardMode = 'melee';
        guardLabelPrefix = '佩剑格挡';
        guardSparkColor = '#93c5fd';
      }
    }

    const isPerfect = allowPerfectGuard && defender.guardHoldFrames <= PERFECT_GUARD_FRAMES;
    const guardMult = (move.guardDamageMultiplier ?? 1) * defStats.guardTakenMult;

    if (isPerfect) {
      // 完美格挡：完全抵挡伤害 + 大量消耗格挡条 + 激活跳段反击窗口
      const gaugeCost = PERFECT_GUARD_GAUGE_COST + move.damage * 0.2 * guardMult;
      defender.guardGauge = Math.max(0, defender.guardGauge - gaugeCost);
      defender.perfectGuardWindowFrames = PERFECT_GUARD_COUNTER_WINDOW;
      if (defender.pveEnhancedAction) {
        defender.counter3AWindowFrames = 45;
      }

      const bonusGained = grantBonusEnergy(defender, 1);

      state.hitstopFrames = Math.max(state.hitstopFrames, 9);
      state.screenShake = Math.max(state.screenShake, 5);
      pushEffect(state, 'perfectGuardFlash', hitX, hitY, hitZ, 18, '#facc15');

      // 角色专属完美格挡反弹（如恬溪常态音波反弹 60%、音剑弹反 85% + 反震硬直）
      const reflectRatio =
        defender.formFrames > 0
          ? defender.config.formPerfectGuardReflectRatio ?? defender.config.perfectGuardReflectRatio
          : defender.config.perfectGuardReflectRatio;
      if (reflectRatio && reflectRatio > 0 && attacker.state !== 'ko') {
        const reflectDmg = Math.max(1, Math.round(move.damage * reflectRatio));
        attacker.hp = Math.max(0, attacker.hp - reflectDmg);
        const label = defender.formFrames > 0 ? `剑气弹反 -${reflectDmg}!` : `音波反弹 -${reflectDmg}!`;
        pushEffect(state, 'floatingText', attacker.x, attacker.y, attacker.z + 125, 34, '#c4b5fd', label);
        pushEffect(state, 'hitSpark', attacker.x, attacker.y, attacker.z + 65, 12, '#c4b5fd');
        if (attacker.hp <= 0) {
          enterState(attacker, 'ko');
          state.winner = defender.id;
        } else if (defender.formFrames > 0 && attacker.superArmorFrames <= 0) {
          attacker.stunFrames = 16;
          enterState(attacker, 'hitstun');
        }
      } else {
        const perfLabel = dualGuard
          ? '佩剑完挡!'
          : bonusGained > 0
            ? `完美格挡! +${bonusGained}额外能`
            : '完美格挡!';
        pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 125, 34, '#fde047', perfLabel);
      }

      if (defender.guardGauge <= 0) {
        // 若格挡条耗尽，仍进入 2s 冷却但保留本次完美免伤
        defender.guardCooldownFrames = GUARD_BREAK_COOLDOWN_FRAMES;
        enterState(defender, 'idle');
        pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 95, 30, '#fb923c', '盾耗尽 2sCD');
      }
      return true;
    }

    // 普通正面格挡：按减伤比例扣血，按攻击力削减格挡条
    const reducedDamage = Math.max(1, Math.round(move.damage * (1 - damageReduction)));
    defender.hp = Math.max(0, defender.hp - reducedDamage);
    const gaugeCost = move.damage * GUARD_GAUGE_DAMAGE_RATIO * guardMult;
    defender.guardGauge = Math.max(0, defender.guardGauge - gaugeCost);

    const pushDir: Facing = sourceX <= defender.x ? 1 : -1;
    defender.vx = pushDir * move.knockbackX * 0.55;
    state.hitstopFrames = Math.max(state.hitstopFrames, Math.max(3, move.hitstop - 2));
    pushEffect(state, 'guardSpark', hitX, hitY, hitZ, 12, guardSparkColor);
    pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 115, 26, guardSparkColor, `${guardLabelPrefix} -${reducedDamage}`);

    if (defender.hp <= 0) {
      enterState(defender, 'ko');
      state.winner = attacker.id;
      state.hitstopFrames = 16;
      return true;
    }

    if (defender.guardGauge <= 0) {
      triggerGuardBreak(state, defender);
    } else if (defender.pveEnhancedAction) {
      // 副本/剧情模式：格挡成功后激活格挡反击窗口（按普攻直入 3A！）
      defender.counter3AWindowFrames = 45;
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 138,
        28,
        '#fde047',
        '格挡反击! →3A',
      );
    }
    return true;
  }

  // 抓取连砸起手命中（如泷泽辰 3 技能：捕获后锁定目标，交由后续 3 段砸地打出 3 × 90 伤害）
  if (move.grabSlam && move.damage === 0) {
    if (defender.vineArmorStacks > 0) {
      defender.vineArmorStacks--;
      state.hitstopFrames = Math.max(state.hitstopFrames, 5);
      state.screenShake = Math.max(state.screenShake, 4);
      pushEffect(state, 'vineArmorBreak', defender.x, defender.y, defender.z + 64, 20, '#A3D977');
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 135,
        30,
        '#A3D977',
        '树藤护甲抵挡!',
      );
      return true;
    }
    attacker.grabbedTargetId = defender.id;
    attacker.grabSlamCount = 0;
    defender.dashFrames = 0;
    defender.vx = 0;
    defender.vy = 0;
    defender.vz = 0;
    defender.z = 0;
    defender.stunFrames = 56;
    enterState(defender, 'hitstun');
    state.hitstopFrames = Math.max(state.hitstopFrames, move.hitstop);
    state.screenShake = Math.max(state.screenShake, 6);
    pushEffect(state, 'hitSpark', hitX, hitY, hitZ, 14, '#f4b6c2');
    pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 135, 32, '#fbcfe8', '巨爪捕获!');
    return true;
  }

  // 计算最终伤害（基础伤害 × 自身层数强化 × 攻方Buff × 守方易伤 + 目标层数引爆）
  let synergyDamageMult = attacker.activeSkillDamageMult;
  let bonusFlatDamage = 0;
  let extraEnergyDrain = 0;

  if (buffCfg?.stackSynergy && buffCfg.stackSynergy.source === 'target') {
    const syn = buffCfg.stackSynergy;
    const stacks = getBuffStacks(defender, syn.buffId);
    if (stacks >= syn.minStacks) {
      const used = syn.consumeOnTrigger ? consumeBuffStacks(defender, syn.buffId) : stacks;
      if (syn.damageBonusPerStack) synergyDamageMult += syn.damageBonusPerStack * used;
      if (syn.bonusFlatDamagePerStack) bonusFlatDamage += syn.bonusFlatDamagePerStack * used;
      if (syn.energyDrainTargetOnTrigger) extraEnergyDrain += syn.energyDrainTargetOnTrigger;
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 145,
        36,
        '#f43f5e',
        `${syn.triggerLabel ?? '印记引爆!'} ×${used}`,
      );
    }
  }

  // PVE 数值倍率：1P 玩家基础爽感 ×1.25 + 等级/装备攻击加成；2P 敌人受三档难度攻击倍率缩放；Boss 破防虚弱承伤 ×1.5
  const pvePlayerBoost =
    state.matchRule === 'pve'
      ? attacker.id === 0
        ? 1.25 * attacker.pveAtkMult
        : attacker.pveAtkMult
      : 1;
  const bossStaggerMult = defender.isBoss && defender.staggerFrames > 0 ? 1.5 : 1;

  const finalDamage = Math.max(
    1,
    Math.round(
      (move.damage * synergyDamageMult * attStats.damageDealtMult * defStats.damageTakenMult +
        bonusFlatDamage) *
        pvePlayerBoost *
        bossStaggerMult,
    ),
  );

  // 正常命中：扣血
  defender.hp = Math.max(0, defender.hp - finalDamage);

  // PVE Boss 韧性削减与破防虚弱触发
  if (defender.isBoss && defender.hp > 0 && defender.staggerFrames <= 0 && defender.maxToughness > 0) {
    const toughLoss = Math.max(6, Math.round(finalDamage * 0.65 * attacker.pveToughnessDmgMult));
    defender.toughness = Math.max(0, defender.toughness - toughLoss);
    if (defender.toughness <= 0) {
      defender.staggerFrames = 180; // 3 秒破防虚弱期（承伤 ×1.5）
      defender.stunFrames = 24;
      enterState(defender, 'hitstun');
      state.hitstopFrames = Math.max(state.hitstopFrames, 10);
      state.screenShake = Math.max(state.screenShake, 10);
      pushEffect(state, 'guardBreakBurst', defender.x, defender.y, defender.z + 65, 28, '#facc15');
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 152,
        45,
        '#fde047',
        '破韧虚弱! 承伤×1.5',
      );
    }
  }

  // 普攻充能：优先支持角色固定回能（flatEnergyGain），支持概率回能（如芸香 50% 概率回 1 能）
  const baseEnergyGain =
    move.flatEnergyGain !== undefined
      ? move.flatEnergyGain
      : move.energyGainMultiplier > 0
        ? move.energyGainMultiplier * attacker.config.energyUnitX
        : 0;
  if (baseEnergyGain > 0) {
    let shouldGainEnergy = true;
    if (move.energyGainChance !== undefined && move.energyGainChance < 1) {
      const eSeed =
        (state.frame * 2654435761) ^
        (Math.round(attacker.x * 7) * 374761393) ^
        (Math.round(defender.hp) * 668265263) ^
        ((attacker.id + 3) * 1442695041);
      const eRoll = ((eSeed >>> 0) % 100) / 100;
      shouldGainEnergy = eRoll < move.energyGainChance;
    }
    if (shouldGainEnergy) {
      const gain =
        (baseEnergyGain + (move.energyGainMultiplier > 0 ? attStats.energyGainBonus : 0)) *
        attacker.pveEnergyGainMult;
      attacker.energy = roundEnergy(Math.min(attacker.maxEnergy, attacker.energy + gain));
      if (move.energyGainChance !== undefined && move.energyGainChance < 1) {
        attacker.catEnergyProcFrame = state.frame;
        pushEffect(
          state,
          'floatingText',
          attacker.x,
          attacker.y,
          attacker.z + 124,
          30,
          '#FBBF24',
          `+${Math.round(gain * 10) / 10} 能!`,
        );
      }
    }
  }

  // 被攻击后按角色配置削减防御方能量（含引爆额外削能）
  const totalEnergyLoss = defender.config.energyLossOnHit + extraEnergyDrain;
  if (totalEnergyLoss > 0 && defender.energy > 0) {
    defender.energy = roundEnergy(Math.max(0, defender.energy - totalEnergyLoss));
  }

  // 技能命中施加 Buff / Debuff
  if (buffCfg?.onHitSelfBuffs) {
    for (const grant of buffCfg.onHitSelfBuffs) {
      const inst = applyBuff(attacker, grant.buffId, grant.stacks, grant.durationFrames);
      const def = BUFF_REGISTRY[grant.buffId];
      pushEffect(
        state,
        'floatingText',
        attacker.x,
        attacker.y,
        attacker.z + 132,
        28,
        def.color,
        `${def.name} ×${inst.stacks}`,
      );
    }
  }
  if (buffCfg?.onHitTargetBuffs && defender.hp > 0) {
    for (const grant of buffCfg.onHitTargetBuffs) {
      const inst = applyBuff(defender, grant.buffId, grant.stacks, grant.durationFrames);
      const def = BUFF_REGISTRY[grant.buffId];
      pushEffect(
        state,
        'floatingText',
        defender.x,
        defender.y,
        defender.z + 132,
        28,
        def.color,
        `${def.name} ×${inst.stacks}`,
      );
    }
  }

  // 连击计数
  attacker.comboCount += 1;
  attacker.comboTimer = COMBO_DISPLAY_FRAMES;

  // 顿帧与震屏
  state.hitstopFrames = Math.max(state.hitstopFrames, move.hitstop);
  if (move.shake) {
    state.screenShake = Math.max(state.screenShake, move.shake);
  }

  pushEffect(state, 'hitSpark', hitX, hitY, hitZ, 12, '#fde047');
  const label = isUnblockable && defender.state === 'guard'
    ? `破盾 -${finalDamage}`
    : !isFrontAttack && defender.state === 'guard'
      ? `背刺 -${finalDamage}`
      : `-${finalDamage}`;
  pushEffect(
    state,
    'floatingText',
    defender.x,
    defender.y,
    defender.z + 115,
    30,
    move.id === 'skill3' ? '#fb7185' : !isFrontAttack && defender.state === 'guard' ? '#f97316' : '#ffffff',
    label,
  );

  // KO 判定
  if (defender.hp <= 0) {
    defender.vx = attacker.facing * 10;
    defender.vz = 12;
    defender.dashFrames = 0;
    defender.stunFrames = 999;
    enterState(defender, 'ko');
    state.winner = attacker.id;
    state.hitstopFrames = 16;
    state.screenShake = 14;
    return true;
  }

  // 无僵直技能（如北笙 1A 奶泡 / 2A 奶束 / 飞叶弹幕）：只造成伤害与击退，不打断对手动作
  if (move.noStun || move.hitstun <= 0) {
    if (move.knockbackX > 0 && defender.superArmorFrames <= 0 && defender.vineArmorStacks <= 0) {
      const pushDir: Facing = sourceX <= defender.x ? 1 : -1;
      defender.x = clamp(defender.x + pushDir * move.knockbackX * 2.2, ARENA_MIN_X, ARENA_MAX_X);
    }
    return true;
  }

  // 绘绘骷 2 技 1 层树藤护甲：抵挡第 1 次带僵直攻击（护甲碎裂、保持治疗不中断），第 2 下正常打断
  if (defender.vineArmorStacks > 0) {
    defender.vineArmorStacks--;
    pushEffect(state, 'vineArmorBreak', defender.x, defender.y, defender.z + 64, 20, '#A3D977');
    pushEffect(
      state,
      'floatingText',
      defender.x,
      defender.y,
      defender.z + 135,
      30,
      '#A3D977',
      '树藤护甲抵挡!',
    );
    return true;
  }

  // 霸体或 PVE Boss 韧性未破时：只扣血不进僵直
  if (defender.superArmorFrames > 0 || (defender.isBoss && defender.toughness > 0 && defender.staggerFrames <= 0)) {
    if (defender.superArmorFrames > 0) {
      pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 85, 22, '#f59e0b', '霸体');
    }
    return true;
  }

  // 全模式统一缩短受击僵直（减少罚站感；PVE 更宽松，PVP 保留连段窗口但不过长）
  const effectiveHitstun =
    state.matchRule === 'pve'
      ? Math.max(4, Math.min(HITSTUN_MAX_PVE, Math.round(move.hitstun * HITSTUN_SCALE_PVE)))
      : Math.max(6, Math.round(move.hitstun * HITSTUN_SCALE_PVP));

  // 击退与浮空状态切换（支持确定性概率击飞：未触发击飞时转为纯击退且不造成僵直）
  const pushDir: Facing = sourceX <= defender.x ? 1 : -1;

  let shouldLaunchByMove = move.launchZ > 0;
  if (shouldLaunchByMove && move.launchChance !== undefined && move.launchChance < 1) {
    // 确定性哈希（保证联机双端结果完全一致）
    const seed =
      (state.frame * 2654435761) ^
      (Math.round(defender.x) * 374761393) ^
      (Math.round(defender.hp) * 668265263) ^
      ((attacker.id + 1) * 1442695041);
    const roll = ((seed >>> 0) % 100) / 100;
    if (roll >= move.launchChance) {
      // 触发击退而非击飞：只造成水平击退，不进入僵直也不打断对手动作
      const pushDist = Math.max(move.knockbackX, 7.5) * 2.4;
      defender.x = clamp(defender.x + pushDir * pushDist, ARENA_MIN_X, ARENA_MAX_X);
      return true;
    }
  }

  defender.facing = (pushDir * -1) as Facing;
  defender.dashFrames = 0;
  defender.vx = pushDir * move.knockbackX;
  defender.vy = 0;

  // 黄保值累计（用于防止枪械连射或重僵直招式在墙角无限连）
  if (move.triggerYellowGuard && move.protectionGain > 0 && !defender.yellowProtected) {
    defender.protection += move.protectionGain;
    if (defender.protection >= PROTECTION_THRESHOLD) {
      defender.yellowProtected = true;
      defender.vz = Math.max(7.5, move.launchZ);
      defender.vx = pushDir * Math.max(move.knockbackX, 7.0);
      defender.stunFrames = Math.max(14, effectiveHitstun);
      enterState(defender, 'launched');
      pushEffect(state, 'yellowGuard', defender.x, defender.y, defender.z + 60, 26, '#facc15');
      pushEffect(state, 'floatingText', defender.x, defender.y, defender.z + 145, 34, '#fde047', '黄保触发!');
      return true;
    }
  }

  const isAirborne = defender.z > 0 || shouldLaunchByMove || defender.state === 'knockdown';
  if (isAirborne) {
    const baseLaunch = shouldLaunchByMove ? move.launchZ : 7.5;
    defender.vz = baseLaunch;
    defender.stunFrames = effectiveHitstun;
    enterState(defender, 'launched');
  } else {
    defender.stunFrames = effectiveHitstun;
    enterState(defender, 'hitstun');
  }

  return true;
}

function updateFighter(
  state: GameState,
  f: Fighter,
  input: InputFrame,
  prevInput: InputFrame,
): void {
  // 计时器递减
  if (f.invincibleFrames > 0) f.invincibleFrames--;
  if (f.superArmorFrames > 0) f.superArmorFrames--;
  if (f.cooldowns.skill1 > 0) f.cooldowns.skill1--;
  if (f.cooldowns.skill2 > 0) f.cooldowns.skill2--;
  if (f.cooldowns.skill3 > 0) f.cooldowns.skill3--;
  if (f.gunShotCooldownFrames > 0) f.gunShotCooldownFrames--;
  if (f.parryActiveFrames > 0) f.parryActiveFrames--;
  if (f.basicAttackCooldownFrames > 0) f.basicAttackCooldownFrames--;
  if (f.dashCooldownFrames > 0) f.dashCooldownFrames--;
  if (f.substitutionCooldownFrames > 0) f.substitutionCooldownFrames--;
  if (f.perfectGuardWindowFrames > 0) f.perfectGuardWindowFrames--;
  if (f.counter3AWindowFrames > 0) f.counter3AWindowFrames--;
  if (f.domainCooldownFrames > 0) f.domainCooldownFrames--;
  if (f.danmakuHitCooldown > 0) f.danmakuHitCooldown--;
  if (f.catSquashFrames > 0) {
    f.catSquashFrames--;
    if (f.catSquashFrames === 0) f.catSquashType = 'none';
  }
  if (f.catHitTargetCooldown > 0) f.catHitTargetCooldown--;
  if (f.catHiddenFrames > 0) {
    f.catHiddenFrames--;
    if (f.catHiddenFrames === 0) {
      f.catSquashType = 'land';
      f.catSquashFrames = 12;
      pushEffect(state, 'catExplosion', f.x, f.y, f.z + 36, 18, '#E8C9A5');
      pushEffect(state, 'floatingText', f.x, f.y, f.z + 114, 24, '#F4A5AE', '嘭! 复原');
    }
  }

  if (f.guardCooldownFrames > 0) {
    f.guardCooldownFrames--;
    if (f.guardCooldownFrames === 0 && f.guardGauge < f.maxGuardGauge * 0.3) {
      f.guardGauge = f.maxGuardGauge * 0.3;
    }
  } else if (f.state !== 'guard' && f.guardGauge < f.maxGuardGauge) {
    // 非格挡状态下自动恢复格挡条
    f.guardGauge = Math.min(f.maxGuardGauge, f.guardGauge + GUARD_REGEN_PER_FRAME);
  }

  // 变身/强化形态倒计时（结束时护盾上限回归常态）
  if (f.formFrames > 0) {
    f.formFrames--;
    if (f.formFrames === 0) {
      const baseGuard = f.config.baseGuardGauge ?? MAX_GUARD_GAUGE;
      f.maxGuardGauge = baseGuard;
      f.guardGauge = Math.min(f.guardGauge, baseGuard);
      pushEffect(state, 'floatingText', f.x, f.y, f.z + 125, 28, '#cbd5e1', '形态结束');
    }
  }

  // 独立领域技倒计时（泷泽辰「领域·猫野大行军」/ 朝凪猫猫「领域展开·星云迸发」/ 晓月鴣糸「领域展开·千系裂空」）
  if (f.domainFrames > 0 && f.config.domainSkill) {
    const spec = f.config.domainSkill;
    const isStarNebula = spec.kind === 'star_nebula';
    const isSpatialRift = spec.kind === 'spatial_rift';
    const isShadowMoon = spec.kind === 'shadow_moon';
    f.domainFrames--;
    if (state.winner === null && f.state !== 'ko') {
      f.domainTickTimer--;
      if (f.domainTickTimer <= 0 && f.domainFrames >= 1) {
        f.domainTickTimer = spec.tickIntervalFrames;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        if (opp.state !== 'ko') {
          if (isShadowMoon) {
            // 琴吹未月「深影蚀月」：每 1.25s 在敌人附近交替冒出 穿刺触手(42伤+僵直) / 拍击触手(45伤+击退)
            const isSlap = f.domainTentacleToggle;
            f.domainTentacleToggle = !f.domainTentacleToggle;
            const jitterX = (((state.frame * 37 + f.id * 97) % 51) - 25);
            const jitterY = (((state.frame * 29 + f.id * 53) % 25) - 12);
            const tx = clamp(opp.x + jitterX, ARENA_MIN_X + 32, ARENA_MAX_X - 32);
            const ty = clamp(opp.y + jitterY, ARENA_MIN_Y + 14, ARENA_MAX_Y - 14);
            state.warningZones.push({
              id: state.nextEntityId++,
              owner: f.id,
              x: tx,
              y: ty,
              radiusX: spec.clawRadiusX,
              radiusY: spec.clawRadiusY,
              timer: spec.warningLeadFrames,
              maxTimer: spec.warningLeadFrames,
              damage: isSlap ? 45 : 42,
              color: isSlap ? '#7C3AED' : '#9D6BF0',
              kind: isSlap ? 'shadow_tentacle_slap' : 'shadow_tentacle_pierce',
              hitstun: isSlap ? 14 : 18,
              knockbackX: isSlap ? 11.5 : 3.2,
              launchZ: isSlap ? 4.8 : 2.5,
              protectionGain: isSlap ? 12 : 14,
            });
          } else if (isSpatialRift) {
            // 每 0.1s 在全图随机位置释放 1 道随机角度直线空间斩（带 0.28s 极细预警线）
            const seq = Math.floor((spec.durationFrames - f.domainFrames) / Math.max(1, spec.tickIntervalFrames));
            const h1 = ((seq * 2654435761 + state.frame * 97 + f.id * 313) >>> 0) % 10000;
            const h2 = ((seq * 2246822519 + state.frame * 53 + f.id * 719) >>> 0) % 10000;
            const h3 = ((seq * 3266489917 + state.frame * 37 + f.id * 911) >>> 0) % 10000;
            const r1 = h1 / 10000;
            const r2 = h2 / 10000;
            const r3 = h3 / 10000;
            // 约 1/3 概率锚点略微靠近对手附近形成压迫，其余全图随机
            const cx =
              seq % 3 === 0
                ? clamp(opp.x + (r1 - 0.5) * 260, ARENA_MIN_X + 40, ARENA_MAX_X - 40)
                : ARENA_MIN_X + 30 + r1 * (ARENA_MAX_X - ARENA_MIN_X - 60);
            const cy =
              seq % 3 === 0
                ? clamp(opp.y - opp.z - 56 + (r2 - 0.5) * 160, 260, ARENA_MAX_Y - 12)
                : 250 + r2 * (ARENA_MAX_Y - 260);
            const angle = r3 * Math.PI;
            const halfLen = 190 + ((h1 + h2) % 110);
            const dx = Math.cos(angle) * halfLen;
            const dy = Math.sin(angle) * halfLen;
            if (state.spatialSlashes.length >= 56) {
              state.spatialSlashes.shift();
            }
            state.spatialSlashes.push({
              id: state.nextEntityId++,
              owner: f.id,
              x1: cx - dx,
              y1: cy - dy,
              x2: cx + dx,
              y2: cy + dy,
              groundY: clamp(cy + 40, ARENA_MIN_Y, ARENA_MAX_Y),
              depthY: 999,
              warningFrames: spec.warningLeadFrames,
              maxWarningFrames: spec.warningLeadFrames,
              life: 20,
              maxLife: 20,
              damage: spec.clawDamage,
              noStun: true,
              knockbackX: 2.4,
              hitCooldownFrames: spec.spatialHitCooldownFrames ?? 15,
              hitDone: false,
              source: 'domain_rift',
            });
          } else if (isStarNebula) {
            // 每 0.5s 在地图全区域随机降落 1 颗星云巨星，落地后分裂为双倍密度与双倍弹速的不等速彩色五角星弹幕
            const seq = Math.floor((spec.durationFrames - f.domainFrames) / Math.max(1, spec.tickIntervalFrames));
            const rx = ((seq * 397 + state.frame * 53 + f.id * 131) % 997) / 997;
            const ry = ((seq * 613 + state.frame * 29 + f.id * 277) % 991) / 991;
            const tx = ARENA_MIN_X + 70 + rx * (ARENA_MAX_X - ARENA_MIN_X - 140);
            const ty = ARENA_MIN_Y + 24 + ry * (ARENA_MAX_Y - ARENA_MIN_Y - 48);
            state.warningZones.push({
              id: state.nextEntityId++,
              owner: f.id,
              x: tx,
              y: ty,
              radiusX: spec.clawRadiusX,
              radiusY: spec.clawRadiusY,
              timer: spec.warningLeadFrames,
              maxTimer: spec.warningLeadFrames,
              damage: spec.clawDamage,
              color: MAOMAO_RAINBOW_COLORS[seq % MAOMAO_RAINBOW_COLORS.length],
              kind: 'nebula_giant_star',
              noStun: true,
              isRainbow: true,
              pentagramStarDamage: spec.pentagramStarDamage ?? 12,
            });
          } else {
            state.warningZones.push({
              id: state.nextEntityId++,
              owner: f.id,
              x: clamp(opp.x, ARENA_MIN_X + 20, ARENA_MAX_X - 20),
              y: clamp(opp.y, ARENA_MIN_Y + 12, ARENA_MAX_Y - 12),
              radiusX: spec.clawRadiusX,
              radiusY: spec.clawRadiusY,
              timer: spec.warningLeadFrames,
              maxTimer: spec.warningLeadFrames,
              damage: spec.clawDamage,
              color: '#f4b6c2',
              kind: 'cat_claw',
              noStun: true,
            });
          }
        }
      }
    }
    if (f.domainFrames === 0) {
      if (spec.cooldownFrames && spec.cooldownFrames > 0) {
        f.domainCooldownFrames = spec.cooldownFrames;
      }
      if (spec.weakenedDurationFrames > 0) {
        f.weakenedFrames = spec.weakenedDurationFrames;
        f.maxWeakenedFrames = spec.weakenedDurationFrames;
        f.nextBasicComboIndex = 0;
        f.basicComboResetTimer = 0;
        pushEffect(
          state,
          'floatingText',
          f.x,
          f.y,
          f.z + 140,
          44,
          '#fb7185',
          '领域结束 · 失爪虚弱 15s!',
        );
      } else {
        pushEffect(
          state,
          'floatingText',
          f.x,
          f.y,
          f.z + 140,
          36,
          isSpatialRift ? '#A78BFA' : '#38BDF8',
          isSpatialRift ? '千系裂空结束' : '星云领域结束',
        );
      }
    }
  } else if (f.weakenedFrames > 0) {
    f.weakenedFrames--;
    if (f.weakenedFrames === 0) {
      pushEffect(
        state,
        'floatingText',
        f.x,
        f.y,
        f.z + 135,
        36,
        '#bae6fd',
        f.config.id === 'chen' ? '猫爪回归!' : '虚弱解除!',
      );
    }
  }

  // 晓月鴣糸 3 技能：合围裂空（屏幕四周向中央汇聚切割 ~2.5s，单道低伤无硬直 + 短时命中保护）
  if (f.gumiConvergeFrames > 0) {
    f.gumiConvergeFrames--;
    f.gumiConvergeTick++;
    const convSpec = getFighterMove(f, 'skill3').spatialConvergeSpec;
    if (
      convSpec &&
      state.winner === null &&
      f.state !== 'ko' &&
      f.gumiConvergeTick % convSpec.intervalFrames === 0
    ) {
      const wave = Math.floor(f.gumiConvergeTick / convSpec.intervalFrames);
      const prog = 1 - f.gumiConvergeFrames / Math.max(1, f.gumiConvergeMaxFrames); // 0 -> 1
      const centerX = (ARENA_MIN_X + ARENA_MAX_X) / 2; // 640
      const centerY = 475;
      // 随进度从屏幕四边向正中收束
      const radiusX = Math.max(24, (1 - prog * 0.92) * 560);
      const radiusY = Math.max(18, (1 - prog * 0.92) * 235);
      const cutsThisWave = prog > 0.82 ? 3 : 2;
      for (let k = 0; k < cutsThisWave; k++) {
        const theta = wave * 0.86 + k * Math.PI + (prog > 0.82 ? k * 0.68 : 0);
        const cx = centerX + Math.cos(theta) * radiusX;
        const cy = clamp(centerY + Math.sin(theta) * radiusY, 175, 650);
        // 切线方向：略偏切向/斜向，越靠近中心越交错成网
        const slashAng = theta + Math.PI * 0.5 + Math.sin(wave * 1.7 + k * 2.1) * 0.48;
        const halfLen = prog > 0.82 ? 250 : 210 + (wave % 3) * 24;
        const dx = Math.cos(slashAng) * halfLen;
        const dy = Math.sin(slashAng) * halfLen;
        if (state.spatialSlashes.length >= 56) {
          state.spatialSlashes.shift();
        }
        state.spatialSlashes.push({
          id: state.nextEntityId++,
          owner: f.id,
          x1: cx - dx,
          y1: cy - dy,
          x2: cx + dx,
          y2: cy + dy,
          groundY: clamp(cy + 36, ARENA_MIN_Y, ARENA_MAX_Y),
          depthY: 999,
          warningFrames: convSpec.warningFrames,
          maxWarningFrames: convSpec.warningFrames,
          life: 18,
          maxLife: 18,
          damage: convSpec.damage,
          noStun: true,
          knockbackX: 2.2,
          hitCooldownFrames: 11,
          hitDone: false,
          source: 'skill3_converge',
        });
      }
      if (f.gumiConvergeFrames === 10) {
        state.screenShake = Math.max(state.screenShake, 7);
        pushEffect(state, 'spatialDomainBurst', centerX, centerY + 35, 55, 24, '#A78BFA');
      }
    }
  }

  // 朝凪猫猫 3 技能：屏幕最左端巨大黄猫头持续张嘴喷射可躲避弹幕雨（~3.5s）
  if (f.catHeadRainFrames > 0) {
    f.catHeadRainFrames--;
    f.catHeadRainTick++;
    const rainSpec = getFighterMove(f, 'skill3').catHeadRainSpec;
    if (
      rainSpec &&
      state.winner === null &&
      f.state !== 'ko' &&
      f.catHeadRainTick % rainSpec.fireIntervalFrames === 0
    ) {
      // 动态留出宽约 112px 的波形安全走廊，每波仅发射 2~3 颗，确保大部分弹幕都能靠走位或瞬步躲开
      const waveIdx = Math.floor(f.catHeadRainTick / rainSpec.fireIntervalFrames);
      const laneSpan = ARENA_MAX_Y - ARENA_MIN_Y;
      const safeCenterY =
        ARENA_MIN_Y + laneSpan * (0.5 + 0.3 * Math.sin(waveIdx * 0.42));
      const safeHalfGap = 56;
      const laneCount = 4;
      for (let k = 0; k < laneCount; k++) {
        const laneRatio = (k + 0.5) / laneCount;
        const jitter = ((waveIdx * 17 + k * 31) % 13) - 6;
        const py = clamp(ARENA_MIN_Y + laneRatio * laneSpan + jitter, ARENA_MIN_Y + 8, ARENA_MAX_Y - 8);
        if (Math.abs(py - safeCenterY) < safeHalfGap) continue;
        const starCol = pickMaomaoStarColor(f, waveIdx * 4 + k);
        const speedJitter = (((waveIdx + k * 3) % 5) - 2) * 0.35;
        const vyDrift = Math.sin(waveIdx * 0.6 + k * 1.4) * 0.32;
        state.projectiles.push({
          id: state.nextEntityId++,
          owner: f.id,
          skillId: 'skill3',
          x: 68,
          y: py,
          z: 54 + ((k + waveIdx) % 3) * 14,
          vx: rainSpec.bulletSpeedX + speedJitter,
          vy: vyDrift,
          facing: 1,
          width: 26,
          height: 26,
          depthY: 24,
          life: 145,
          maxLife: 145,
          hitDone: false,
          color: starCol.color,
          coreColor: starCol.coreColor,
          noStun: true,
          isRainbow: starCol.isRainbow,
          visual: 'star_rain',
          damageOverride: rainSpec.bulletDamage,
        });
      }
    }
  }

  // PVE Boss 破防虚弱期倒计时（结束后恢复满韧性）
  if (f.isBoss && f.staggerFrames > 0) {
    f.staggerFrames--;
    if (f.staggerFrames === 0) {
      f.toughness = f.maxToughness;
      pushEffect(state, 'floatingText', f.x, f.y, f.z + 135, 32, '#94a3b8', '韧性恢复');
    }
  }

  if (f.comboTimer > 0) {
    f.comboTimer--;
    if (f.comboTimer === 0) f.comboCount = 0;
  }
  if (f.state !== 'attack' && f.basicComboResetTimer > 0) {
    f.basicComboResetTimer--;
    if (f.basicComboResetTimer === 0) {
      f.nextBasicComboIndex = 0;
    }
  }

  if (f.state === 'idle' || f.state === 'move' || f.state === 'attack' || f.state === 'guard') {
    f.protection = Math.max(0, f.protection - PROTECTION_DECAY_PER_FRAME);
  }

  // Buff / Debuff 持续时间递减与 DoT 结算
  if (state.winner === null && f.state !== 'ko') {
    const dotDmg = tickFighterBuffs(f);
    if (dotDmg > 0) {
      f.hp = Math.max(0, f.hp - dotDmg);
      pushEffect(state, 'floatingText', f.x, f.y, f.z + 108, 24, '#fb923c', `-${dotDmg}`);
      if (f.hp <= 0) {
        enterState(f, 'ko');
        state.winner = f.id === 0 ? 1 : 0;
        return;
      }
    }
  }

  // 闪避 / 受击替身触发检测（上升沿）：受击/浮空/倒地优先交“替身脱身”，其余态触发自由闪避
  if (input.dash && !prevInput.dash && state.winner === null) {
    if (!tryTriggerSubstitution(state, f, input)) {
      tryStartDash(state, f, input);
    }
  }

  // 主动跳跃触发检测（上升沿）
  if (input.jump && !prevInput.jump && state.winner === null) {
    tryStartJump(state, f, input);
  }

  // 格挡进入检测：在 idle / move 状态按下格挡即可举盾（即使正在瞬步中也可举盾 -> 冲上去格挡！）
  const canGuard =
    state.winner === null &&
    !f.config.cannotGuard &&
    f.maxGuardGauge > 0 &&
    f.guardCooldownFrames === 0 &&
    f.guardGauge > 0 &&
    (f.state === 'idle' || f.state === 'move');
  if (canGuard && input.guard) {
    enterState(f, 'guard');
    f.guardHoldFrames = 0;
  }

  // 记录输入缓冲
  const edge = extractEdgeAction(input, prevInput);
  if (edge && state.winner === null) {
    f.bufferedAction = edge;
    f.bufferTimer = INPUT_BUFFER_FRAMES;
  } else if (f.bufferTimer > 0) {
    f.bufferTimer--;
    if (f.bufferTimer === 0) f.bufferedAction = null;
  }

  // 消费输入缓冲（支持完挡跳段、普攻连段、受击强放技能）
  if (state.winner === null) {
    consumeBufferedAction(state, f, input);
  }

  f.stateFrame++;

  // 状态主逻辑
  switch (f.state) {
    case 'idle':
    case 'move': {
      if (state.winner !== null) {
        f.vx *= GROUND_FRICTION;
        f.vy *= GROUND_FRICTION;
        f.state = 'idle';
        break;
      }
      if (f.dashFrames > 0) {
        f.state = 'move';
        f.vx = f.dashVx;
        f.vy = f.dashVy;
      } else if (input.moveX !== 0 || input.moveY !== 0) {
        const weakSpeedMult = f.weakenedFrames > 0 ? WEAKENED_MOVE_SPEED_MULT : 1;
        const speedMult = aggregateBuffStats(f).moveSpeedMult * f.pveMoveSpeedMult * weakSpeedMult;
        f.state = 'move';
        f.vx = input.moveX * MOVE_SPEED_X * speedMult;
        f.vy = input.moveY * MOVE_SPEED_Y * speedMult;
        if (input.moveX !== 0) {
          f.facing = input.moveX;
        }
      } else {
        f.state = 'idle';
        f.vx *= GROUND_FRICTION;
        f.vy *= GROUND_FRICTION;
        if (Math.abs(f.vx) < 0.1) f.vx = 0;
        if (Math.abs(f.vy) < 0.1) f.vy = 0;
      }
      break;
    }

    case 'jump': {
      if (state.winner !== null) {
        f.vx *= AIR_FRICTION;
        f.vy *= AIR_FRICTION;
      } else if (f.dashFrames > 0) {
        // 空中闪避：高速水平/纵深位移 + 极缓下落
        f.vx = f.dashVx;
        f.vy = f.dashVy;
      } else {
        const weakSpeedMult = f.weakenedFrames > 0 ? WEAKENED_MOVE_SPEED_MULT : 1;
        const speedMult = aggregateBuffStats(f).moveSpeedMult * f.pveMoveSpeedMult * weakSpeedMult;
        if (input.moveX !== 0) {
          f.vx = input.moveX * AIR_MOVE_SPEED_X * speedMult;
          f.facing = input.moveX;
        } else {
          f.vx *= 0.88;
          if (Math.abs(f.vx) < 0.1) f.vx = 0;
        }
        if (input.moveY !== 0) {
          f.vy = input.moveY * AIR_MOVE_SPEED_Y * speedMult;
        } else {
          f.vy *= 0.85;
          if (Math.abs(f.vy) < 0.1) f.vy = 0;
        }
      }

      const airG = f.dashFrames > 0 ? GRAVITY * 0.16 : GRAVITY;
      f.vz -= airG;
      f.z += f.vz;
      if (f.z <= 0) {
        f.z = 0;
        f.vz = 0;
        f.airDashUsed = false;
        f.airAttackUsed = false;
        enterState(f, 'idle');
      }
      break;
    }

    case 'guard': {
      f.guardHoldFrames++;
      // 瞬步与格挡可同时进行：若正在瞬步，保持瞬步位移冲上去格挡！
      if (f.dashFrames > 0) {
        f.vx = f.dashVx;
        f.vy = f.dashVy;
      } else {
        f.vx *= GROUND_FRICTION;
        f.vy *= GROUND_FRICTION;
        if (Math.abs(f.vx) < 0.1) f.vx = 0;
        if (Math.abs(f.vy) < 0.1) f.vy = 0;
      }

      // 松开格挡键、达到单次格挡上限时间或对局结束时收盾
      if (
        !input.guard ||
        f.guardHoldFrames >= GUARD_MAX_HOLD_FRAMES ||
        state.winner !== null
      ) {
        enterState(f, 'idle');
      }
      break;
    }

    case 'guardBreak': {
      f.vx *= GROUND_FRICTION;
      f.vy *= GROUND_FRICTION;
      f.stunFrames--;
      if (f.stunFrames <= 0) {
        enterState(f, 'idle');
      }
      break;
    }

    case 'attack': {
      const move = f.currentSkill ? getFighterMove(f, f.currentSkill) : null;
      if (!move) {
        enterState(f, 'idle');
        break;
      }

      // 按住引导型招式（如北笙 2A 奶束）：超过最小帧数后，松开普攻键立刻结束引导
      if (move.holdChannel) {
        if (
          f.stateFrame >= move.holdChannel.minFrames &&
          (!input.attack || f.stateFrame >= move.holdChannel.maxFrames)
        ) {
          enterState(f, 'idle');
          break;
        }
      }

      if (
        move.dashStart !== undefined &&
        move.dashEnd !== undefined &&
        move.dashSpeedX !== undefined &&
        f.stateFrame >= move.dashStart &&
        f.stateFrame <= move.dashEnd
      ) {
        f.vx = f.facing * move.dashSpeedX;
      } else {
        f.vx *= 0.72;
      }
      f.vy = 0;

      // 若角色在空中释放了空中普攻或技能，带轻盈滞空感缓慢下落；空 A 落地后干净无缝收招
      if (f.z > 0) {
        const floatG = f.currentSkill === 'airAtk' ? AIR_ATTACK_FLOAT_GRAVITY : GRAVITY * 0.45;
        f.vz -= floatG;
        f.z = Math.max(0, f.z + f.vz);
        if (f.z === 0) {
          f.vz = 0;
          f.airDashUsed = false;
          f.airAttackUsed = false;
          if (f.currentSkill === 'airAtk') {
            enterState(f, 'idle');
            break;
          }
        }
      }

      // 化声穿身绕后技（如恬溪 2 技能：飞向敌人并穿过敌人身后显形）
      if (
        move.phaseThrough &&
        f.stateFrame === move.phaseThrough.triggerFrame
      ) {
        const opponent = state.fighters[f.id === 0 ? 1 : 0];
        pushEffect(state, 'phaseTrail', f.x, f.y, f.z + 65, 16, '#c4b5fd');
        const dirToEnemy: Facing = opponent.x >= f.x ? 1 : -1;
        const targetX = clamp(
          opponent.x + dirToEnemy * move.phaseThrough.behindOffsetX,
          ARENA_MIN_X,
          ARENA_MAX_X,
        );
        f.x = targetX;
        f.y = opponent.y;
        f.z = 0;
        f.vz = 0;
        f.facing = opponent.x >= f.x ? 1 : -1;
        pushEffect(state, 'phaseTrail', f.x, f.y, 65, 16, '#e9d5ff');
      }

      // 召唤物生成（如恬溪 1 技能：两只小恬溪从天而降，同屏上限 2 只，重复释放刷新）
      if (
        move.summonSpec &&
        !f.projectileSpawned &&
        f.stateFrame >= move.summonSpec.spawnFrame
      ) {
        f.projectileSpawned = true;
        const spec = move.summonSpec;
        // 清理该角色旧召唤物，保证场上最多同时存在 1 组
        state.summons = state.summons.filter((s) => s.owner !== f.id);
        const offsets = [
          { dx: f.facing * 56, dy: -36 },
          { dx: -f.facing * 42, dy: 34 },
        ];
        for (let i = 0; i < spec.count; i++) {
          const off = offsets[i % offsets.length];
          state.summons.push({
            id: state.nextEntityId++,
            owner: f.id,
            kind: 'mini_tianxi',
            x: clamp(f.x + off.dx, ARENA_MIN_X, ARENA_MAX_X),
            y: clamp(f.y + off.dy, ARENA_MIN_Y, ARENA_MAX_Y),
            z: 220 + i * 35, // 从天而降！
            facing: f.facing,
            life: spec.durationFrames,
            maxLife: spec.durationFrames,
            fireCooldown: 20 + i * 16,
            fireInterval: spec.fireIntervalFrames,
            damage: spec.damage,
            rangeX: spec.rangeX,
          });
        }
        pushEffect(state, 'floatingText', f.x, f.y, f.z + 130, 30, '#c4b5fd', '双声降临!');
      }

      // 抓取连砸 3 段结算（如泷泽辰 3 技能：按 slamFrames 依次抬起并砸地 3 × 90，最后松开击飞）
      if (move.grabSlam && f.grabbedTargetId !== null) {
        const grab = move.grabSlam;
        const target = state.fighters[f.grabbedTargetId];
        if (target.state === 'ko') {
          f.grabbedTargetId = null;
        } else {
          const holdX = clamp(f.x + f.facing * grab.holdOffsetX, ARENA_MIN_X, ARENA_MAX_X);
          target.x = holdX;
          target.y = f.y;
          target.vx = 0;
          target.vy = 0;
          target.vz = 0;
          target.stunFrames = Math.max(target.stunFrames, 14);

          const nextSlamFrame = grab.slamFrames[f.grabSlamCount];
          if (nextSlamFrame !== undefined) {
            const framesToSlam = nextSlamFrame - f.stateFrame;
            if (framesToSlam > 0 && framesToSlam <= 9) {
              // 砸地前将目标高高抓起，再猛砸回地面
              target.z = Math.round(Math.sin((framesToSlam / 9) * Math.PI) * 58);
            } else {
              target.z = 0;
            }

            if (f.stateFrame === nextSlamFrame) {
              f.grabSlamCount++;
              target.z = 0;
              const pvePlayerBoost =
                state.matchRule === 'pve' && f.id === 0 ? 1.25 * f.pveAtkMult : 1;
              const bossStaggerMult =
                target.isBoss && target.staggerFrames > 0 ? 1.5 : 1;
              const slamDmg = Math.max(
                1,
                Math.round(grab.slamDamage * pvePlayerBoost * bossStaggerMult),
              );
              target.hp = Math.max(0, target.hp - slamDmg);
              f.comboCount += 1;
              f.comboTimer = COMBO_DISPLAY_FRAMES;
              state.hitstopFrames = Math.max(state.hitstopFrames, 6);
              state.screenShake = Math.max(state.screenShake, grab.slamShake ?? 12);
              pushEffect(state, 'catClawStrike', target.x, target.y, 18, 18, '#f4b6c2', undefined, f.facing);
              pushEffect(state, 'hitSpark', target.x, target.y, 35, 12, '#fde047');
              pushEffect(
                state,
                'floatingText',
                target.x,
                target.y,
                target.z + 128,
                32,
                '#fb7185',
                `重砸${f.grabSlamCount} -${slamDmg}`,
              );

              if (target.hp <= 0) {
                target.vx = f.facing * 10;
                target.vz = 12;
                target.stunFrames = 999;
                enterState(target, 'ko');
                state.winner = f.id;
                state.hitstopFrames = 16;
                state.screenShake = 14;
                f.grabbedTargetId = null;
              } else if (f.grabSlamCount >= grab.slamFrames.length) {
                // 第 3 段砸完后松开目标并击飞
                f.grabbedTargetId = null;
                target.facing = (f.facing * -1) as Facing;
                target.vx = f.facing * grab.releaseKnockbackX;
                target.vz = grab.releaseLaunchZ;
                target.stunFrames = 26;
                enterState(target, 'launched');
              }
            }
          }
        }
      }

      if (
        move.projectile &&
        !f.projectileSpawned &&
        f.stateFrame >= move.projectile.spawnFrame
      ) {
        f.projectileSpawned = true;
        const spec = move.projectile;
        const isMiyaShot = f.currentSkill === 'skill3' && f.lastSkill3WasShot;
        const isMaomao = f.config.visualStyle === 'maomao';
        const isHuihuiku = f.config.visualStyle === 'huihuiku';
        const isGumi = f.config.visualStyle === 'gumi';
        const isWeiyue = f.config.visualStyle === 'weiyue';
        const hasShadowStaff = isWeiyue && getBuffStacks(f, 'shadow_staff') > 0;
        const spawnX = f.x + f.facing * spec.offsetX;
        const spawnZ = f.z + spec.offsetZ;
        if (isMiyaShot) {
          pushEffect(
            state,
            'muzzleFlash',
            spawnX,
            f.y,
            spawnZ,
            7,
            '#C2A679',
            undefined,
            f.facing,
          );
        }
        const starCol = isMaomao ? pickMaomaoStarColor(f, state.frame + state.nextEntityId) : null;
        const maomaoVisual = isMaomao
          ? move.id === 'atk3' || move.id === 'atk5'
            ? 'star_large'
            : 'star_small'
          : undefined;
        const huihuikuVisual = isHuihuiku && move.id === 'atk5' ? 'leaf_orb' : undefined;
        const gumiVisual = isGumi ? 'spatial_slash' : undefined;
        const weiyueVisual = isWeiyue ? 'shadow_blade' : undefined;
        state.projectiles.push({
          id: state.nextEntityId++,
          owner: f.id,
          skillId: move.id,
          x: spawnX,
          y: f.y,
          z: spawnZ,
          vx: f.facing * spec.speedX,
          vz: isMaomao && move.id === 'airAtk' ? -3.4 : undefined,
          facing: f.facing,
          width: spec.width,
          height: spec.height,
          depthY: spec.depthY,
          life: spec.lifeFrames,
          maxLife: spec.lifeFrames,
          hitDone: false,
          color: starCol ? starCol.color : spec.color,
          coreColor: starCol ? starCol.coreColor : spec.coreColor,
          isRainbow: starCol ? starCol.isRainbow : undefined,
          visual: isMiyaShot
            ? 'm45a1_bullet'
            : (maomaoVisual ?? huihuikuVisual ?? gumiVisual ?? weiyueVisual),
          damageOverride: move.projectileDamageOverride,
          moveOverride: isMiyaShot ? move : undefined,
          splitOnEnd: move.starSplitSpec ? { ...move.starSplitSpec } : undefined,
          slashAngle: isGumi ? 0 : undefined,
          slashLength: isGumi ? 112 : undefined,
          homingMaxTurnRate: hasShadowStaff && move.id.startsWith('atk') ? 0.068 : undefined,
          isShadowHoming: hasShadowStaff && move.id.startsWith('atk') ? true : undefined,
        });
      }

      // 朝凪猫猫 2A：哈气三连星（从嘴部精准吐出）
      if (move.starBurstSpec) {
        const burstIdx = move.starBurstSpec.frames.indexOf(f.stateFrame);
        if (burstIdx >= 0) {
          const starCol = pickMaomaoStarColor(f, state.frame + burstIdx * 2);
          const zOff = burstIdx === 1 ? 118 : burstIdx === 2 ? 110 : 114;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: f.x + f.facing * 18,
            y: f.y,
            z: f.z + zOff,
            vx: f.facing * move.starBurstSpec.speedX,
            facing: f.facing,
            width: 26,
            height: 26,
            depthY: 32,
            life: 36,
            maxLife: 36,
            hitDone: false,
            color: starCol.color,
            coreColor: starCol.coreColor,
            isRainbow: starCol.isRainbow,
            visual: 'star_small',
            damageOverride: move.starBurstSpec.damage,
          });
        }
      }

      // 朝凪猫猫 3A：2 颗螺旋小星绕大星推进（从嘴部精准吐出）
      if (move.spiralStarSpec && f.stateFrame === move.spiralStarSpec.spawnFrame) {
        const sp = move.spiralStarSpec;
        for (let k = 0; k < 2; k++) {
          const starCol = pickMaomaoStarColor(f, state.frame + k * 2 + 1);
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: f.x + f.facing * 20,
            y: f.y + (k === 0 ? -10 : 10),
            z: f.z + 114,
            vx: f.facing * sp.speedX,
            facing: f.facing,
            width: 24,
            height: 24,
            depthY: 36,
            life: 46,
            maxLife: 46,
            hitDone: false,
            color: starCol.color,
            coreColor: starCol.coreColor,
            isRainbow: starCol.isRainbow,
            noStun: true,
            visual: 'star_spiral',
            damageOverride: sp.smallDamage,
            spiralAmp: sp.ampZ,
            spiralFreq: 0.34,
            spiralPhase: k === 0 ? 0 : Math.PI,
            baseZ: f.z + 114,
            age: 0,
          });
        }
      }

      // 朝凪猫猫 1 技能：流星天降（自动锁敌脚下 + 方向键微调落点偏移，依次召唤 3 颗高伤流星）
      if (move.starMeteorSpec) {
        const mSpec = move.starMeteorSpec;
        const mIdx = mSpec.spawnFrames.indexOf(f.stateFrame);
        if (mIdx >= 0) {
          const opp = state.fighters[f.id === 0 ? 1 : 0];
          const baseTx =
            opp.state !== 'ko'
              ? clamp(opp.x, f.x - mSpec.maxRangeX, f.x + mSpec.maxRangeX)
              : f.x + f.facing * 260;
          const baseTy = opp.state !== 'ko' ? opp.y : f.y;
          // 方向键微调落点
          const aimX = baseTx + input.moveX * 95;
          const aimY = baseTy + input.moveY * 45;
          // 3 颗流星形成紧凑三角错落
          const offsets: [number, number][] = [
            [0, 0],
            [-46 * f.facing, -18],
            [46 * f.facing, 18],
          ];
          const [ox, oy] = offsets[mIdx % offsets.length];
          const tx = clamp(aimX + ox, ARENA_MIN_X + 36, ARENA_MAX_X - 36);
          const ty = clamp(aimY + oy, ARENA_MIN_Y + 14, ARENA_MAX_Y - 14);
          const starCol = pickMaomaoStarColor(f, state.frame + mIdx * 2);
          state.warningZones.push({
            id: state.nextEntityId++,
            owner: f.id,
            x: tx,
            y: ty,
            radiusX: mSpec.radiusX,
            radiusY: mSpec.radiusY,
            timer: mSpec.warningLeadFrames,
            maxTimer: mSpec.warningLeadFrames,
            damage: mSpec.damage,
            color: starCol.color,
            kind: 'star_meteor',
            isRainbow: starCol.isRainbow,
          });
        }
      }

      // 朝凪猫猫 2 技能：环绕星幕 — 先在身体周围坠落 3 颗大星星 -> 砸落爆裂出 54 颗小星 -> 被吸引聚拢回身周 -> 环绕旋转 -> 放射飞出
      if (move.starOrbitSpec && f.stateFrame === move.starOrbitSpec.spawnFrame) {
        const oSpec = move.starOrbitSpec;
        const seedOffsets: Array<[number, number, number]> = [
          [-92, -16, 13],
          [92, 16, 16],
          [0, -34, 19],
        ];
        const perSeed = Math.ceil(oSpec.count / seedOffsets.length); // 18 × 3 = 54 颗
        for (let sIdx = 0; sIdx < seedOffsets.length; sIdx++) {
          const [ox, oy, lead] = seedOffsets[sIdx];
          const sx = clamp(f.x + ox, ARENA_MIN_X + 24, ARENA_MAX_X - 24);
          const sy = clamp(f.y + oy, ARENA_MIN_Y + 10, ARENA_MAX_Y - 10);
          const starCol = pickMaomaoStarColor(f, state.frame + sIdx * 2);
          state.warningZones.push({
            id: state.nextEntityId++,
            owner: f.id,
            x: sx,
            y: sy,
            radiusX: 44,
            radiusY: 22,
            timer: lead,
            maxTimer: lead,
            damage: 0,
            color: starCol.color,
            kind: 'star_orbit_seed',
            isRainbow: starCol.isRainbow,
            orbitSeedIndex: sIdx,
            orbitSeedCount: perSeed,
            orbitStarDamage: oSpec.damage,
            orbitDurationFrames: oSpec.orbitFrames,
            orbitLaunchSpeed: oSpec.launchSpeed,
          });
        }
      }

      // 朝凪猫猫 3 技能：激活屏幕最左端巨大黄猫头吐弹幕雨（~3.5s）
      if (move.catHeadRainSpec && f.stateFrame === move.catHeadRainSpec.triggerFrame) {
        f.catHeadRainFrames = move.catHeadRainSpec.durationFrames;
        f.catHeadRainMaxFrames = move.catHeadRainSpec.durationFrames;
        f.catHeadRainTick = 0;
        state.screenShake = Math.max(state.screenShake, 8);
        pushEffect(
          state,
          'floatingText',
          f.x,
          f.y,
          f.z + 146,
          38,
          f.domainFrames > 0 ? '#38BDF8' : '#FDE047',
          '巨猫吐星雨!',
        );
      }

      // 绘绘骷 4A：树收回右臂振出 3 波扇形落叶齐射（每波 18 伤 + 0.6 回能 + 击退）
      if (move.leafVolleySpec) {
        const vIdx = move.leafVolleySpec.frames.indexOf(f.stateFrame);
        if (vIdx >= 0) {
          const lv = move.leafVolleySpec;
          const vyOff = vIdx === 0 ? 0 : vIdx === 1 ? -1.4 : 1.4;
          const spawnX = f.x + f.facing * 42;
          const spawnZ = f.z + 56 + (vIdx === 1 ? 10 : vIdx === 2 ? -8 : 0);
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: spawnX,
            y: f.y,
            z: spawnZ,
            vx: f.facing * lv.speedX,
            vy: vyOff,
            facing: f.facing,
            width: 68,
            height: 58,
            depthY: 50,
            life: 24,
            maxLife: 24,
            hitDone: false,
            color: vIdx === 1 ? '#E5C158' : '#A3D977',
            coreColor: '#FEF9C3',
            visual: 'leaf_fan',
            damageOverride: lv.damage,
          });
          pushEffect(state, 'leafBurst', spawnX, f.y, spawnZ, 16, '#A3D977', undefined, f.facing);
        }
      }

      // 绘绘骷 1 技能：地脉木刺（全屏直接锁定敌人当前脚下，先出 0.35s 土裂+金绿根须预警圈）
      if (move.rootSpikeSpec && f.stateFrame === move.rootSpikeSpec.spawnFrame) {
        const rs = move.rootSpikeSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        const tx = clamp(
          opp.state !== 'ko' ? opp.x : f.x + f.facing * 260,
          ARENA_MIN_X + 36,
          ARENA_MAX_X - 36,
        );
        const ty = clamp(
          opp.state !== 'ko' ? opp.y : f.y,
          ARENA_MIN_Y + 14,
          ARENA_MAX_Y - 14,
        );
        state.warningZones.push({
          id: state.nextEntityId++,
          owner: f.id,
          x: tx,
          y: ty,
          radiusX: rs.radiusX,
          radiusY: rs.radiusY,
          timer: rs.warningLeadFrames,
          maxTimer: rs.warningLeadFrames,
          damage: rs.damage,
          color: '#A3D977',
          kind: 'root_spike',
          hitstun: rs.hitstun,
          knockbackX: rs.knockbackX,
          launchZ: rs.launchZ,
          protectionGain: rs.protectionGain,
        });
        state.screenShake = Math.max(state.screenShake, 3);
      }

      // ======================== 琴吹未月专属招式 ========================
      // 1A：身后黑影雾气自动瞄准飞出（命中挂 5s 影蚀；影法杖期间获得追踪）
      if (move.shadowAutoAimSpec && f.stateFrame === move.shadowAutoAimSpec.spawnFrame) {
        const sa = move.shadowAutoAimSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        const hasStaff = getBuffStacks(f, 'shadow_staff') > 0;
        const spawnX = clamp(f.x + f.facing * sa.behindOffsetX, ARENA_MIN_X + 12, ARENA_MAX_X - 12);
        const spawnY = f.y;
        const spawnZ = f.z + sa.offsetZ;
        let vx = f.facing * sa.speed;
        let vy = 0;
        let vz = 0;
        if (opp.state !== 'ko') {
          const dx = opp.x - spawnX;
          const dy = opp.y - spawnY;
          const dz = opp.z + 52 - spawnZ;
          const dist = Math.hypot(dx, dy) || 1;
          vx = (dx / dist) * sa.speed;
          vy = (dy / dist) * sa.speed * 0.65;
          vz = clamp(dz / Math.max(16, dist / sa.speed), -2.4, 2.4);
        }
        state.projectiles.push({
          id: state.nextEntityId++,
          owner: f.id,
          skillId: move.id,
          x: spawnX,
          y: spawnY,
          z: spawnZ,
          vx,
          vy,
          vz: Math.abs(vz) > 0.15 ? vz : undefined,
          facing: vx >= 0 ? 1 : -1,
          width: sa.width,
          height: sa.height,
          depthY: sa.depthY,
          life: sa.lifeFrames,
          maxLife: sa.lifeFrames,
          hitDone: false,
          color: '#14121B',
          coreColor: '#9D6BF0',
          visual: 'shadow_mist',
          homingMaxTurnRate: hasStaff ? 0.074 : undefined,
          isShadowHoming: hasStaff ? true : undefined,
        });
        pushEffect(state, 'shadowMistBurst', spawnX, spawnY, spawnZ, 18, '#9D6BF0', undefined, f.facing);
      }

      // 3A：上方自动瞄准黑影斜坠击落（对浮空目标向下砸落）
      if (move.shadowSkyDropSpec && f.stateFrame === move.shadowSkyDropSpec.spawnFrame) {
        const sd = move.shadowSkyDropSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        const hasStaff = getBuffStacks(f, 'shadow_staff') > 0;
        const maxRange = sd.maxRangeX + (hasStaff ? 120 : 0);
        const inRange =
          opp.state !== 'ko' &&
          Math.abs(opp.x - f.x) <= maxRange &&
          Math.abs(opp.y - f.y) <= sd.maxRangeY;
        const tx = clamp(
          inRange ? opp.x : f.x + f.facing * sd.fallbackOffsetX,
          ARENA_MIN_X + 24,
          ARENA_MAX_X - 24,
        );
        const ty = clamp(inRange ? opp.y : f.y, ARENA_MIN_Y + 12, ARENA_MAX_Y - 12);
        pushEffect(state, 'shadowSkyDrop', tx, ty, 0, 22, hasStaff ? '#A855F7' : '#9D6BF0', undefined, f.facing);
        state.screenShake = Math.max(state.screenShake, 5.5);
        if (opp.state !== 'ko') {
          const nx = (opp.x - tx) / sd.radiusX;
          const ny = (opp.y - ty) / sd.radiusY;
          if (nx * nx + ny * ny <= 1.1 && opp.z < 210) {
            const hit = applyHit(state, f, opp, move, tx, ty, Math.max(24, opp.z + 30), tx - f.facing * 24);
            if (hit && opp.z > 8) {
              // 强力击落浮空目标
              opp.vz = Math.min(opp.vz, -11.5);
            }
          }
        }
      }

      // 4A：五条黑影先环绕自身一圈，再依次飞出瞄准敌人（5×11伤，每条回0.4能）
      if (move.shadowOrbitFiveSpec && f.stateFrame === move.shadowOrbitFiveSpec.spawnFrame) {
        const os = move.shadowOrbitFiveSpec;
        const hasStaff = getBuffStacks(f, 'shadow_staff') > 0;
        for (let i = 0; i < os.count; i++) {
          const baseAngle = (i / os.count) * Math.PI * 2;
          const orbFrames = os.orbitFrames + i * os.staggerFrames;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: f.x + Math.cos(baseAngle) * os.orbitRadius,
            y: clamp(f.y + Math.sin(baseAngle) * os.orbitRadius * 0.45, ARENA_MIN_Y, ARENA_MAX_Y),
            z: f.z + 62 + Math.sin(baseAngle) * 14,
            vx: 0,
            vy: 0,
            facing: f.facing,
            width: 30,
            height: 28,
            depthY: 36,
            life: orbFrames + os.lifeFrames,
            maxLife: orbFrames + os.lifeFrames,
            hitDone: false,
            color: '#14121B',
            coreColor: '#9D6BF0',
            visual: 'shadow_orbit',
            damageOverride: os.damage,
            flatEnergyGainOverride: os.flatEnergyGain,
            orbitFrames: orbFrames,
            orbitAngle: baseAngle,
            orbitRadius: os.orbitRadius,
            orbitSpeed: (Math.PI * 2) / os.orbitFrames,
            orbitLaunchSpeed: os.launchSpeed,
            orbitZOffset: 62 + ((i % 3) - 1) * 12,
            orbitYScale: 0.44,
            orbitTargetAim: true,
            homingMaxTurnRate: hasStaff ? 0.068 : undefined,
            isShadowHoming: hasStaff ? true : undefined,
          });
        }
        pushEffect(state, 'shadowMistBurst', f.x, f.y, f.z + 60, 20, '#7C3AED', undefined, f.facing);
      }

      // 5A：以自身为中心黑影巨浪扩散（高伤 + 僵直 + 击退，完挡后可直接衔接）
      if (move.shadowWaveSpec && f.stateFrame === move.shadowWaveSpec.triggerFrame) {
        const sw = move.shadowWaveSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        pushEffect(state, 'shadowWaveBurst', f.x, f.y, f.z + 24, 24, '#9D6BF0', undefined, f.facing);
        state.screenShake = Math.max(state.screenShake, 8.5);
        if (opp.state !== 'ko') {
          const nx = (opp.x - f.x) / sw.radiusX;
          const ny = (opp.y - f.y) / sw.radiusY;
          if (nx * nx + ny * ny <= 1.08 && opp.z < 125) {
            applyHit(state, f, opp, move, opp.x, opp.y, opp.z + 44, f.x);
          }
        }
      }

      // 技能 1：影法杖 — 凝聚持续 10s 的影法杖，期间普攻黑影获得追踪效果
      if (move.shadowStaffBuffSpec && f.stateFrame === move.shadowStaffBuffSpec.triggerFrame) {
        const sb = move.shadowStaffBuffSpec;
        applyBuff(f, 'shadow_staff', 1, sb.durationFrames);
        pushEffect(state, 'shadowStaffSummon', f.x, f.y, f.z + 72, 26, '#9D6BF0', undefined, f.facing);
        pushEffect(state, 'floatingText', f.x, f.y, f.z + 144, 38, '#DDD6FE', '影法杖! 10s');
        state.screenShake = Math.max(state.screenShake, 4);
      }

      // 技能 2：影刺十字 — 敌人脚下 0.32s 预警后大量黑影穿刺成 X 形（高伤 + 僵直）
      if (move.shadowCrossPierceSpec && f.stateFrame === move.shadowCrossPierceSpec.spawnFrame) {
        const sc = move.shadowCrossPierceSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        const inRange = opp.state !== 'ko' && Math.abs(opp.x - f.x) <= sc.maxRangeX;
        const tx = clamp(
          inRange ? opp.x : f.x + f.facing * 260,
          ARENA_MIN_X + 36,
          ARENA_MAX_X - 36,
        );
        const ty = clamp(
          inRange ? opp.y : f.y,
          ARENA_MIN_Y + 14,
          ARENA_MAX_Y - 14,
        );
        state.warningZones.push({
          id: state.nextEntityId++,
          owner: f.id,
          x: tx,
          y: ty,
          radiusX: sc.radiusX,
          radiusY: sc.radiusY,
          timer: sc.warningLeadFrames,
          maxTimer: sc.warningLeadFrames,
          damage: sc.damage,
          color: '#9D6BF0',
          kind: 'shadow_cross',
          hitstun: sc.hitstun,
          knockbackX: sc.knockbackX,
          launchZ: sc.launchZ,
          protectionGain: sc.protectionGain,
        });
        state.screenShake = Math.max(state.screenShake, 3.5);
      }

      // 技能 3：暗影螺旋爆 — 3s 内螺旋染黑周围地面（踩中 24/s 低伤），结束全部向上飞出爆裂（165高伤+僵直+击退）
      if (move.shadowSpiralBurstSpec && f.stateFrame === move.shadowSpiralBurstSpec.triggerFrame) {
        const sp = move.shadowSpiralBurstSpec;
        const dotPerTick = Math.round((sp.dotDamagePerSecond * sp.dotIntervalFrames) / FPS);
        state.shadowPools.push({
          id: state.nextEntityId++,
          owner: f.id,
          x: f.x,
          y: f.y,
          currentRadiusX: sp.maxRadiusX * 0.25,
          currentRadiusY: sp.maxRadiusY * 0.25,
          maxRadiusX: sp.maxRadiusX,
          maxRadiusY: sp.maxRadiusY,
          remainingFrames: sp.durationFrames,
          maxFrames: sp.durationFrames,
          dotDamagePerTick: dotPerTick,
          dotIntervalFrames: sp.dotIntervalFrames,
          dotTimer: 12,
          burstDamage: sp.burstDamage,
          burstHitstun: sp.burstHitstun,
          burstKnockbackX: sp.burstKnockbackX,
          burstLaunchZ: sp.burstLaunchZ,
          burstProtectionGain: sp.burstProtectionGain,
        });
        pushEffect(state, 'shadowMistBurst', f.x, f.y, f.z + 32, 26, '#7C3AED', undefined, f.facing);
        pushEffect(state, 'floatingText', f.x, f.y, f.z + 148, 36, '#C4B5FD', '暗影螺旋!');
        state.screenShake = Math.max(state.screenShake, 6);
      }

      // 绘绘骷 2 技能：根脉汲取（插地瞬间保底回 60 + 每 14 帧回 40 × 5 = 260 HP，自带 1 层树藤护甲）
      if (move.healChannelSpec) {
        const hc = move.healChannelSpec;
        if (f.stateFrame === hc.startFrame) {
          f.vineArmorStacks = hc.vineArmorHits;
          f.healChannelTicksDone = 0;
          const prevHp = f.hp;
          f.hp = Math.min(f.maxHp, f.hp + hc.instantHeal);
          const gained = f.hp - prevHp;
          pushEffect(state, 'healPulse', f.x, f.y, f.z + 18, 22, '#A3D977');
          pushEffect(
            state,
            'floatingText',
            f.x,
            f.y,
            f.z + 132,
            32,
            '#86EFAC',
            gained > 0 ? `+${gained} HP` : '生命已满',
          );
        } else if (
          f.stateFrame > hc.startFrame &&
          f.healChannelTicksDone < hc.tickCount &&
          (f.stateFrame - hc.startFrame) % hc.tickIntervalFrames === 0
        ) {
          f.healChannelTicksDone++;
          const prevHp = f.hp;
          f.hp = Math.min(f.maxHp, f.hp + hc.tickHeal);
          const gained = f.hp - prevHp;
          pushEffect(state, 'healPulse', f.x, f.y, f.z + 24, 18, '#E5C158');
          if (gained > 0) {
            pushEffect(
              state,
              'floatingText',
              f.x,
              f.y,
              f.z + 124 + f.healChannelTicksDone * 4,
              26,
              '#86EFAC',
              `+${gained} HP`,
            );
          }
        }
      }

      // 绘绘骷 3 技能：万叶古树（场地正中央破土升起世界古树持续 6s，全图高频随机发射飞叶，期间本体自由行动）
      if (move.ancientTreeSpec && f.stateFrame === move.ancientTreeSpec.spawnFrame) {
        const at = move.ancientTreeSpec;
        for (let idx = state.summons.length - 1; idx >= 0; idx--) {
          if (state.summons[idx].owner === f.id && state.summons[idx].kind === 'ancient_tree') {
            state.summons.splice(idx, 1);
          }
        }
        const treeX = (ARENA_MIN_X + ARENA_MAX_X) / 2;
        const treeY = (ARENA_MIN_Y + ARENA_MAX_Y) / 2;
        state.summons.push({
          id: state.nextEntityId++,
          owner: f.id,
          kind: 'ancient_tree',
          x: treeX,
          y: treeY,
          z: 0,
          facing: 1,
          life: at.durationFrames,
          maxLife: at.durationFrames,
          fireCooldown: 14,
          fireInterval: at.fireIntervalFrames,
          damage: at.leafDamage,
          rangeX: 900,
          leafSpeedMin: at.leafSpeedMin,
          leafSpeedMax: at.leafSpeedMax,
          maxActiveLeaves: at.maxActiveLeaves,
          fireCount: 0,
        });
        state.screenShake = Math.max(state.screenShake, 11);
        pushEffect(state, 'ancientTreeRise', treeX, treeY, 0, 32, '#E5C158');
        pushEffect(state, 'floatingText', treeX, treeY, 220, 42, '#E5C158', '万叶古树降临!');
      }

      // 晓月鴣糸 4A：左手·双空间斩 X（前方瞬间切出两道交错 X 形空间裂痕）
      if (move.spatialXSlashSpec) {
        const xs = move.spatialXSlashSpec;
        const idx = xs.spawnFrames.indexOf(f.stateFrame);
        if (idx >= 0) {
          const cx = clamp(f.x + f.facing * xs.offsetX, ARENA_MIN_X - 40, ARENA_MAX_X + 40);
          const cy = f.y - f.z - xs.offsetZ;
          const ang = idx === 0 ? -0.72 * f.facing : 0.72 * f.facing;
          const half = xs.length * 0.5;
          const dx = Math.cos(ang) * half;
          const dy = Math.sin(ang) * half;
          state.spatialSlashes.push({
            id: state.nextEntityId++,
            owner: f.id,
            x1: cx - dx,
            y1: cy - dy,
            x2: cx + dx,
            y2: cy + dy,
            groundY: f.y,
            depthY: move.depthY + 12,
            warningFrames: 2,
            maxWarningFrames: 2,
            life: 18,
            maxLife: 18,
            damage: xs.damage,
            hitstun: move.hitstun,
            knockbackX: move.knockbackX,
            launchZ: 0,
            protectionGain: move.protectionGain,
            flatEnergyGain: xs.flatEnergyGain,
            hitDone: false,
            source: 'atk4_x',
          });
          pushEffect(state, 'spatialSlashBurst', cx, f.y, f.z + xs.offsetZ, 14, '#7DD3FC');
        }
      }

      // 晓月鴣糸 5A：重剑下砸向前方扇面切出 3 道前飞空间斩（与砸地合计封顶 71）
      if (move.spatialFanSpec && f.stateFrame === move.spatialFanSpec.spawnFrame) {
        const sf = move.spatialFanSpec;
        const batchId = state.nextEntityId++;
        const remainingCap = f.skillHitDone ? Math.max(0, sf.capDamage - move.damage) : sf.capDamage;
        for (let k = 0; k < sf.angles.length; k++) {
          const ang = sf.angles[k];
          const vx = f.facing * Math.cos(ang) * sf.speed;
          const vy = Math.sin(ang) * sf.speed * 0.55;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: f.x + f.facing * 56,
            y: f.y,
            z: f.z + 58 + (k - 1) * 14,
            vx,
            vy,
            facing: f.facing,
            width: 68,
            height: 30,
            depthY: 38,
            life: sf.lifeFrames,
            maxLife: sf.lifeFrames,
            hitDone: false,
            color: '#7DD3FC',
            coreColor: '#F8FAFC',
            visual: 'spatial_slash',
            damageOverride: sf.damage,
            slashAngle: ang * f.facing,
            slashLength: sf.slashLength,
            batchId,
            batchCapDamage: remainingCap,
          });
        }
        pushEffect(state, 'spatialSlashBurst', f.x + f.facing * 58, f.y, f.z + 40, 18, '#A78BFA');
      }

      // 晓月鴣糸 1 技能：八方裂斩（自身 10 米内八边形范围爆发 3 波共 21 道密集交错空间斩，同目标封顶 130 伤）
      if (move.spatialOctaSpec) {
        const os = move.spatialOctaSpec;
        const waveIdx = os.waves.indexOf(f.stateFrame);
        if (waveIdx >= 0) {
          const batchId = 700000 + f.id * 100000 + (state.frame - f.stateFrame);
          const cx = f.x;
          const cy = f.y - f.z - 56;
          // 预计算八边形 8 个顶点（旋转 22.5° 使上下左右均为平直边，八边形轮廓最清晰）
          const verts: Array<{ x: number; y: number }> = [];
          for (let v = 0; v < 8; v++) {
            const a = (v / 8) * Math.PI * 2 + Math.PI / 8;
            verts.push({
              x: cx + Math.cos(a) * os.radiusX,
              y: cy + Math.sin(a) * os.radiusY,
            });
          }

          // 第 1 波时亮起八边形结界框与爆发反馈
          if (waveIdx === 0) {
            state.screenShake = Math.max(state.screenShake, 7);
            pushEffect(state, 'spatialOctagonField', f.x, f.y, f.z + 56, 28, '#7DD3FC');
            pushEffect(state, 'spatialSlashBurst', f.x, f.y, f.z + 56, 20, '#A78BFA');
          }

          // 在八边形内部沿不同边之间密集交错切割（起止点严格落在八边形边上）
          for (let k = 0; k < os.slashesPerWave; k++) {
            const seed = ((waveIdx * 7919 + k * 2654435761 + state.frame * 97 + f.id * 313) >>> 0);
            const e1 = (waveIdx * 3 + k) % 8;
            // 选择对面或斜对面边（间隔 3~5 条边），确保斩线贯穿八边形内部形成密集刀网
            const e2 = (e1 + 3 + (seed % 3)) % 8;
            const t1 = 0.12 + ((seed % 1000) / 1000) * 0.76;
            const t2 = 0.12 + (((seed >>> 10) % 1000) / 1000) * 0.76;
            const a1 = verts[e1];
            const b1 = verts[(e1 + 1) % 8];
            const a2 = verts[e2];
            const b2 = verts[(e2 + 1) % 8];
            const x1 = a1.x + (b1.x - a1.x) * t1;
            const y1 = a1.y + (b1.y - a1.y) * t1;
            const x2 = a2.x + (b2.x - a2.x) * t2;
            const y2 = a2.y + (b2.y - a2.y) * t2;

            if (state.spatialSlashes.length >= 64) {
              state.spatialSlashes.shift();
            }
            state.spatialSlashes.push({
              id: state.nextEntityId++,
              owner: f.id,
              x1,
              y1,
              x2,
              y2,
              groundY: f.y,
              depthY: move.depthY + 24,
              warningFrames: os.warningFrames,
              maxWarningFrames: os.warningFrames,
              life: 16,
              maxLife: 16,
              damage: os.damage,
              hitstun: waveIdx === 0 ? move.hitstun : 10,
              knockbackX: waveIdx === os.waves.length - 1 ? move.knockbackX : 2.2,
              launchZ: waveIdx === os.waves.length - 1 ? move.launchZ : 0,
              protectionGain: 2,
              hitDone: false,
              source: 'skill1_octa',
              batchId,
              batchCapDamage: os.capDamage,
            });
          }
        }
      }

      // 晓月鴣糸 2 技能：五连空间斩（前方高频连续发射 5 道角度交错的空间斩）
      if (move.spatialRapidSpec) {
        const rs = move.spatialRapidSpec;
        const idx = rs.frames.indexOf(f.stateFrame);
        if (idx >= 0) {
          const ang = rs.angles[idx % rs.angles.length];
          const zOff = 48 + ((idx * 17) % 34);
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: f.id,
            skillId: move.id,
            x: f.x + f.facing * 52,
            y: f.y + ((idx % 2 === 0 ? -1 : 1) * 6),
            z: f.z + zOff,
            vx: f.facing * rs.speed,
            vy: Math.sin(ang) * 1.4,
            facing: f.facing,
            width: 72,
            height: 30,
            depthY: 40,
            life: rs.lifeFrames,
            maxLife: rs.lifeFrames,
            hitDone: false,
            color: '#7DD3FC',
            coreColor: '#F8FAFC',
            noStun: true,
            visual: 'spatial_slash',
            damageOverride: rs.damage,
            slashAngle: ang * f.facing,
            slashLength: rs.slashLength,
          });
          pushEffect(state, 'spatialSlashBurst', f.x + f.facing * 52, f.y, f.z + zOff, 12, '#A78BFA');
        }
      }

      // 晓月鴣糸 3 技能：合围裂空（激活 ~2.5s 屏幕四周向中央合围切割）
      if (move.spatialConvergeSpec && f.stateFrame === move.spatialConvergeSpec.triggerFrame) {
        const cs = move.spatialConvergeSpec;
        f.gumiConvergeFrames = cs.durationFrames;
        f.gumiConvergeMaxFrames = cs.durationFrames;
        f.gumiConvergeTick = 0;
        state.screenShake = Math.max(state.screenShake, 8);
        pushEffect(state, 'spatialDomainBurst', f.x, f.y, f.z + 64, 28, '#A78BFA', '合围裂空');
        pushEffect(state, 'floatingText', f.x, f.y, f.z + 148, 40, '#E0F2FE', '合围裂空!');
      }

      // 芸香 1 技：肉弹蹦蹦砸 — 空中重力下落，每次着陆触发中心高伤 45 / 边缘冲击波 28 并连续弹跳 3 次
      if (move.bounceSlamSpec) {
        const bs = move.bounceSlamSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        f.vz -= GRAVITY * 1.18;
        f.z += f.vz;
        // 撞到左右墙面顺势反弹，保持在场内
        if (f.x + f.vx <= ARENA_MIN_X + 12 || f.x + f.vx >= ARENA_MAX_X - 12) {
          f.vx = -f.vx * 0.85;
          f.facing = f.vx >= 0 ? 1 : -1;
        }
        if (f.z <= 0) {
          f.z = 0;
          f.catSquashType = 'land';
          f.catSquashFrames = 12;
          state.screenShake = Math.max(state.screenShake, 6.5);
          pushEffect(state, 'catSlamWave', f.x, f.y, 4, 22, '#FBBF24');

          // 落地判定：正中心高伤 45 / 边缘冲击波 28
          if (opp.state !== 'ko' && f.catHitTargetCooldown <= 0) {
            const dx = Math.abs(opp.x - f.x);
            const dy = Math.abs(opp.y - f.y);
            const inCenter = dx <= bs.centerRadiusX && dy <= bs.centerRadiusY && opp.z <= 92;
            const inEdge = dx <= bs.edgeRadiusX && dy <= bs.edgeRadiusY && opp.z <= 80;
            if (inCenter || inEdge) {
              const slamMove: SkillMove = {
                ...move,
                damage: inCenter ? bs.centerDamage : bs.edgeDamage,
                knockbackX: inCenter ? 8.2 : 5.4,
                launchZ: inCenter ? 9.2 : 4.2,
                hitstun: inCenter ? 20 : 14,
                hitstop: inCenter ? 5 : 3,
                shake: inCenter ? 8 : 5,
              };
              const hit = applyHit(state, f, opp, slamMove, opp.x, opp.y, opp.z + 36, f.x);
              if (hit) {
                f.catHitTargetCooldown = bs.hitCooldownFrames;
                if (inCenter) {
                  pushEffect(state, 'floatingText', opp.x, opp.y, opp.z + 132, 26, '#FBBF24', '正中重砸!');
                }
              }
            }
          }

          if (f.catBounceRemaining > 0) {
            f.catBounceRemaining--;
            f.vz = bs.bounceVz;
            f.z = 2;
            const dx = opp.state !== 'ko' ? opp.x - f.x : f.facing * 160;
            const dy = opp.state !== 'ko' ? opp.y - f.y : 0;
            f.facing = dx >= 0 ? 1 : -1;
            f.vx = clamp(dx / 20, -bs.forwardSpeed, bs.forwardSpeed);
            if (Math.abs(f.vx) < 3.2) f.vx = f.facing * 4.8;
            f.vy = clamp(dy / 22, -4.2, 4.2);
          } else {
            f.vz = 0;
            f.vx *= 0.35;
            f.vy *= 0.35;
            enterState(f, 'idle');
          }
        }
        break;
      }

      // 芸香 2 技：疯狂猫球弹射 — 四壁极速连弹 12~15 次，反弹后伤害由 26 提升至 38
      if (move.wallRicochetSpec) {
        const wr = move.wallRicochetSpec;
        const opp = state.fighters[f.id === 0 ? 1 : 0];
        if (f.catRicochetFrames > 0 && f.catRicochetBounces < wr.maxBounces) {
          f.catRicochetFrames--;
          f.vx = f.catRicochetVx;
          f.vy = f.catRicochetVy;
          // 贴地悬空高速滚弹
          f.z = 16 + Math.abs(Math.sin(f.stateFrame * 0.45)) * 12;

          let bounced = false;
          let bounceAxis: 'x' | 'y' = 'x';
          const nextX = f.x + f.vx;
          const nextY = f.y + f.vy;
          if (nextX <= ARENA_MIN_X + 18) {
            f.x = ARENA_MIN_X + 18;
            f.catRicochetVx = Math.abs(f.catRicochetVx);
            bounced = true;
            bounceAxis = 'x';
          } else if (nextX >= ARENA_MAX_X - 18) {
            f.x = ARENA_MAX_X - 18;
            f.catRicochetVx = -Math.abs(f.catRicochetVx);
            bounced = true;
            bounceAxis = 'x';
          }
          if (nextY <= ARENA_MIN_Y + 10) {
            f.y = ARENA_MIN_Y + 10;
            f.catRicochetVy = Math.abs(f.catRicochetVy);
            bounced = true;
            bounceAxis = 'y';
          } else if (nextY >= ARENA_MAX_Y - 10) {
            f.y = ARENA_MAX_Y - 10;
            f.catRicochetVy = -Math.abs(f.catRicochetVy);
            bounced = true;
            bounceAxis = 'y';
          }

          if (bounced) {
            f.catRicochetBounces++;
            // 反弹时略微朝向对手偏移，增加追击乐子但仍保留弹球轨迹感
            if (opp.state !== 'ko') {
              const toOppX = opp.x - f.x;
              const toOppY = opp.y - f.y;
              const dist = Math.hypot(toOppX, toOppY) || 1;
              f.catRicochetVx = f.catRicochetVx * 0.82 + (toOppX / dist) * wr.speed * 0.22;
              f.catRicochetVy = f.catRicochetVy * 0.82 + (toOppY / dist) * wr.speed * 0.14;
              const curSpd = Math.hypot(f.catRicochetVx, f.catRicochetVy / 0.56) || 1;
              const targetSpd = wr.speed * Math.min(1.22, 1 + f.catRicochetBounces * 0.018);
              f.catRicochetVx = (f.catRicochetVx / curSpd) * targetSpd;
              f.catRicochetVy = (f.catRicochetVy / curSpd) * targetSpd;
            }
            f.vx = f.catRicochetVx;
            f.vy = f.catRicochetVy;
            f.facing = f.catRicochetVx >= 0 ? 1 : -1;
            f.catSquashType = bounceAxis === 'x' ? 'wallX' : 'wallY';
            f.catSquashFrames = 8;
            state.screenShake = Math.max(state.screenShake, 5.5);
            pushEffect(state, 'catWallBounce', f.x, f.y, f.z + 24, 14, '#FBBF24');
            if (f.catRicochetBounces === 1) {
              pushEffect(state, 'floatingText', f.x, f.y, f.z + 116, 26, '#FB923C', '反弹增伤!');
            }
          }

          // 弹射碰撞检测对手
          if (opp.state !== 'ko' && f.catHitTargetCooldown <= 0) {
            const dx = Math.abs(opp.x - f.x);
            const dy = Math.abs(opp.y - f.y);
            if (dx <= 54 && dy <= 42 && opp.z <= 86) {
              const dmg = f.catRicochetBounces > 0 ? wr.bouncedDamage : wr.initialDamage;
              const ricochetMove: SkillMove = {
                ...move,
                damage: dmg,
                knockbackX: f.catRicochetBounces > 0 ? 7.6 : 5.2,
                launchZ: f.catRicochetBounces > 0 ? 6.2 : 3.2,
                hitstun: 14,
                hitstop: 3,
                shake: f.catRicochetBounces > 0 ? 6.5 : 4.5,
              };
              const hit = applyHit(state, f, opp, ricochetMove, opp.x, opp.y, opp.z + 40, f.x);
              if (hit) {
                f.catHitTargetCooldown = wr.hitCooldownFrames;
              }
            }
          }
        } else {
          f.catRicochetFrames = 0;
          f.vx *= 0.45;
          f.vy *= 0.45;
          f.z = 0;
          enterState(f, 'idle');
        }
        break;
      }

      if (f.stateFrame >= move.totalFrames) {
        enterState(f, f.z > 1 ? 'jump' : 'idle');
      }
      break;
    }

    case 'hitstun': {
      f.vx *= GROUND_FRICTION;
      f.vy *= GROUND_FRICTION;
      f.stunFrames--;
      if (f.stunFrames <= 0) {
        enterState(f, 'idle');
      }
      break;
    }

    case 'launched': {
      f.vx *= AIR_FRICTION;
      const g = f.yellowProtected ? PROTECTED_GRAVITY : GRAVITY;
      f.vz -= g;
      f.z += f.vz;

      if (f.z <= 0) {
        f.z = 0;
        if (Math.abs(f.vz) > 6 && !f.yellowProtected) {
          f.vz = Math.abs(f.vz) * 0.32;
          f.vx *= 0.6;
        } else {
          f.vz = 0;
          f.vx *= 0.4;
          enterState(f, 'knockdown');
          if (f.yellowProtected) {
            f.invincibleFrames = Math.max(
              f.invincibleFrames,
              KNOCKDOWN_FRAMES + WAKEUP_INVINCIBLE_FRAMES,
            );
          }
        }
      }
      break;
    }

    case 'knockdown': {
      f.vx *= 0.78;
      if (f.stateFrame >= KNOCKDOWN_FRAMES) {
        f.invincibleFrames = Math.max(f.invincibleFrames, WAKEUP_INVINCIBLE_FRAMES);
        f.yellowProtected = false;
        f.protection = 0;
        enterState(f, 'wakeup');
      }
      break;
    }

    case 'wakeup': {
      f.vx *= 0.75;
      if (f.stateFrame >= WAKEUP_FRAMES) {
        enterState(f, 'idle');
      }
      break;
    }

    case 'ko': {
      f.vx *= AIR_FRICTION;
      if (f.z > 0 || f.vz > 0) {
        f.vz -= GRAVITY;
        f.z += f.vz;
        if (f.z <= 0) {
          f.z = 0;
          f.vz = 0;
          f.vx *= 0.5;
        }
      } else {
        f.vx *= GROUND_FRICTION;
      }
      break;
    }
  }

  // 瞬步帧递减与残影生成
  if (f.dashFrames > 0) {
    if (f.dashFrames % 3 === 0) {
      pushEffect(
        state,
        'dashAfterimage',
        f.x,
        f.y,
        f.z,
        10,
        f.state === 'guard' ? '#38bdf8' : f.config.accentColor,
        undefined,
        f.facing,
      );
    }
    f.dashFrames--;
  }

  // 位置积分与场地边界限制
  f.x = clamp(f.x + f.vx, ARENA_MIN_X, ARENA_MAX_X);
  f.y = clamp(f.y + f.vy, ARENA_MIN_Y, ARENA_MAX_Y);
  if (f.z < 0) f.z = 0;

  // 芸香专属：全程 360° 滚球翻滚角度推进 + 移动接触伤害判定
  if (f.config.visualStyle === 'yunxiang') {
    const moveSpd = Math.hypot(f.vx, f.vy * 1.3);
    if (moveSpd > 0.35) {
      const dir = f.vx !== 0 ? Math.sign(f.vx) : f.facing;
      f.rollAngle += dir * moveSpd * 0.042;
    }

    // 只要芸香正在主动移动（滚地/闪避/空中前滚）且接触到对手，立即触发滚撞伤害判定（带 0.4s 冷却防粘身秒杀）
    if (
      state.winner === null &&
      f.catHiddenFrames <= 0 &&
      (f.state === 'move' || f.state === 'jump') &&
      moveSpd > 1.2 &&
      f.catHitTargetCooldown <= 0
    ) {
      const opp = state.fighters[f.id === 0 ? 1 : 0];
      if (
        opp.state !== 'ko' &&
        Math.abs(opp.x - f.x) <= 50 &&
        Math.abs(opp.y - f.y) <= 38 &&
        Math.abs(opp.z - f.z) <= 68
      ) {
        const rollContactMove: SkillMove = {
          id: 'atk1',
          name: '翻滚撞击',
          totalFrames: 1,
          activeStart: 0,
          activeEnd: 1,
          cancelStart: 1,
          hitboxOffsetX: 0,
          hitboxOffsetZ: 0,
          hitboxW: 0,
          hitboxH: 0,
          depthY: 38,
          damage: 20,
          knockbackX: 4.2,
          launchZ: 0,
          hitstun: 0,
          hitstop: 1,
          protectionGain: 2,
          energyGainMultiplier: 0,
          flatEnergyGain: 0,
          energyCost: 0,
          cooldownFrames: 0,
          canHitGround: true,
          noStun: true,
          shake: 2.2,
        };
        const hit = applyHit(
          state,
          f,
          opp,
          rollContactMove,
          (f.x + opp.x) * 0.5,
          opp.y,
          opp.z + 36,
          f.x,
        );
        if (hit) {
          f.catHitTargetCooldown = 24; // 0.4s 冷却防每帧贴脸瞬秒
          f.catSquashType = 'wallX';
          f.catSquashFrames = 6;
        }
      }
    }
  }
}

function resolveCombatHits(state: GameState): void {
  const [f0, f1] = state.fighters;
  const pairs: [Fighter, Fighter][] = [
    [f0, f1],
    [f1, f0],
  ];

  for (const [attacker, defender] of pairs) {
    if (attacker.state !== 'attack' || !attacker.currentSkill) {
      continue;
    }
    const move = getFighterMove(attacker, attacker.currentSkill);
    const repeatInterval = move.holdChannel?.hitIntervalFrames ?? move.multiHitInterval;
    const canCheckPrimary = repeatInterval
      ? attacker.stateFrame - attacker.skillLastHitFrame >= repeatInterval
      : !attacker.skillHitDone;

    // 二段追加判定（如泷泽辰 1 技能：冲刺 45 之后在 activeStart..activeEnd 触发下砸 80）
    if (
      move.secondHit &&
      !attacker.secondHitDone &&
      attacker.stateFrame >= move.secondHit.activeStart &&
      attacker.stateFrame <= move.secondHit.activeEnd
    ) {
      const sh = move.secondHit;
      const shX =
        attacker.facing === 1
          ? attacker.x + sh.hitboxOffsetX
          : attacker.x - sh.hitboxOffsetX - sh.hitboxW;
      const shBox = {
        x: shX,
        w: sh.hitboxW,
        z: attacker.z + sh.hitboxOffsetZ,
        h: sh.hitboxH,
        y: attacker.y,
        depthY: sh.depthY,
      };
      const hurtbox = getFighterHurtbox(defender);
      if (attacker.stateFrame === sh.activeStart) {
        const fxKind =
          sh.effectKind ?? (attacker.config.visualStyle === 'chen' ? 'catClawStrike' : undefined);
        if (fxKind) {
          pushEffect(
            state,
            fxKind,
            attacker.x + attacker.facing * (sh.hitboxOffsetX + sh.hitboxW * 0.5),
            attacker.y,
            fxKind === 'catClawStrike' ? 16 : 52,
            16,
            sh.effectColor ?? '#f4b6c2',
            undefined,
            attacker.facing,
          );
        }
      }
      if (boxesOverlap3D(shBox, hurtbox)) {
        const shMove: SkillMove = {
          ...move,
          damage: sh.damage,
          knockbackX: sh.knockbackX,
          launchZ: sh.launchZ,
          hitstun: sh.hitstun,
          hitstop: sh.hitstop,
          shake: sh.shake ?? move.shake,
          flatEnergyGain: sh.flatEnergyGain !== undefined ? sh.flatEnergyGain : move.flatEnergyGain,
          protectionGain: sh.protectionGain !== undefined ? sh.protectionGain : move.protectionGain,
          noStun: sh.noStun !== undefined ? sh.noStun : move.noStun,
        };
        const hitX =
          (Math.max(shBox.x, hurtbox.x) + Math.min(shBox.x + shBox.w, hurtbox.x + hurtbox.w)) / 2;
        const hitZ =
          (Math.max(shBox.z, hurtbox.z) + Math.min(shBox.z + shBox.h, hurtbox.z + hurtbox.h)) / 2;
        const hit = applyHit(state, attacker, defender, shMove, hitX, defender.y, hitZ, attacker.x);
        if (hit) {
          attacker.secondHitDone = true;
        }
      }
    }

    if (!canCheckPrimary) {
      continue;
    }

    // 远程定位攻击（如恬溪 2A 地涌音波 / 3A 天降声波 / 4A 空中音波炸弹）
    if (move.targetFootTrack) {
      if (attacker.stateFrame >= move.activeStart && attacker.stateFrame <= move.activeEnd) {
        const track = move.targetFootTrack;
        const fxKind = track.effectKind ?? 'sonicPillar';
        const dx = (defender.x - attacker.x) * attacker.facing;
        const dy = Math.abs(defender.y - attacker.y);
        if (
          dx >= -24 &&
          dx <= track.maxRangeX &&
          dy <= track.maxRangeY
        ) {
          const hit = applyHit(
            state,
            attacker,
            defender,
            move,
            defender.x,
            defender.y,
            defender.z + 40,
            attacker.x,
          );
          if (!attacker.projectileSpawned && (hit || attacker.stateFrame === move.activeStart)) {
            attacker.projectileSpawned = true;
            pushEffect(
              state,
              fxKind,
              defender.x,
              defender.y,
              fxKind === 'sonicBomb' ? Math.max(76, defender.z + 64) : 0,
              fxKind === 'sonicBomb' ? 18 : 16,
              '#c4b5fd',
            );
          }
          if (hit) {
            attacker.skillHitDone = true;
            attacker.skillLastHitFrame = attacker.stateFrame;
          }
        } else if (
          !attacker.projectileSpawned &&
          attacker.stateFrame === move.activeStart &&
          track.fallbackOffsetX !== undefined
        ) {
          attacker.projectileSpawned = true;
          // 未在范围内时也在前方远程点位生成视觉特效，避免空放无画面
          const fxX = clamp(
            attacker.x + attacker.facing * track.fallbackOffsetX,
            ARENA_MIN_X,
            ARENA_MAX_X,
          );
          pushEffect(
            state,
            fxKind,
            fxX,
            attacker.y,
            fxKind === 'sonicBomb' ? 86 : 0,
            fxKind === 'sonicBomb' ? 18 : 16,
            '#c4b5fd',
          );
        }
      }
      continue;
    }

    const hitbox = getActiveHitbox(attacker);
    if (!hitbox) continue;
    const hurtbox = getFighterHurtbox(defender);

    if (boxesOverlap3D(hitbox, hurtbox)) {
      const hitX =
        (Math.max(hitbox.x, hurtbox.x) + Math.min(hitbox.x + hitbox.w, hurtbox.x + hurtbox.w)) / 2;
      const hitZ =
        (Math.max(hitbox.z, hurtbox.z) + Math.min(hitbox.z + hitbox.h, hurtbox.z + hurtbox.h)) / 2;
      const hit = applyHit(state, attacker, defender, move, hitX, defender.y, hitZ, attacker.x);
      if (hit) {
        attacker.skillHitDone = true;
        attacker.skillLastHitFrame = attacker.stateFrame;
      }
    }
  }

  // 召唤物步进（小恬溪悬浮音波 / 绘绘骷场地中央万叶古树全图高频飞叶）
  for (let i = state.summons.length - 1; i >= 0; i--) {
    const s = state.summons[i];
    s.life--;
    if (s.life <= 0) {
      if (s.kind === 'ancient_tree') {
        pushEffect(state, 'leafBurst', s.x, s.y, 120, 26, '#E5C158');
      }
      state.summons.splice(i, 1);
      continue;
    }

    if (s.kind === 'ancient_tree') {
      s.fireCooldown--;
      if (s.fireCooldown <= 0) {
        const count = s.fireCount ?? 0;
        s.fireCount = count + 1;
        // 交替 2/3 帧发射 => 约 24 片/秒（翻倍弹幕密度），并带柔和半追踪
        s.fireCooldown = count % 2 === 0 ? s.fireInterval : s.fireInterval + 1;

        let activeTreeLeaves = 0;
        for (let k = 0; k < state.projectiles.length; k++) {
          const proj = state.projectiles[k];
          if (proj.owner === s.owner && proj.visual === 'tree_leaf') activeTreeLeaves++;
        }
        if (activeTreeLeaves < (s.maxActiveLeaves ?? 72)) {
          const enemy = state.fighters[s.owner === 0 ? 1 : 0];
          const seed = (state.frame * 2654435761 + s.id * 97 + count * 374761393) >>> 0;
          const r1 = (seed % 1000) / 1000;
          const r2 = ((seed >>> 10) % 1000) / 1000;
          const r3 = ((seed >>> 20) % 1000) / 1000;

          // 每第 2 片略偏向对手所在扇区，其余全图随机扩散，并全员赋予柔和半追踪转向
          let angle = r1 * Math.PI * 2;
          if (count % 2 === 0 && enemy.state !== 'ko') {
            const toEnemy = Math.atan2((enemy.y - s.y) / 0.56, enemy.x - s.x);
            angle = toEnemy + (r1 - 0.5) * 1.1;
          }
          const spdMin = s.leafSpeedMin ?? 11.2;
          const spdMax = s.leafSpeedMax ?? 16.2;
          const spd = spdMin + (spdMax - spdMin) * r2;
          const spawnZ = 92 + r3 * 118;
          const spawnOffX = Math.cos(angle) * (24 + r2 * 40);
          const spawnOffY = Math.sin(angle) * 18;
          const isGoldLeaf = count % 4 === 0;
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: s.owner,
            skillId: 'skill3',
            x: s.x + spawnOffX,
            y: clamp(s.y + spawnOffY, ARENA_MIN_Y - 12, ARENA_MAX_Y + 12),
            z: spawnZ,
            vx: Math.cos(angle) * spd,
            vy: Math.sin(angle) * spd * 0.54,
            vz: -(0.75 + r2 * 0.85),
            facing: Math.cos(angle) >= 0 ? 1 : -1,
            width: 24,
            height: 20,
            depthY: 36,
            life: 64,
            maxLife: 64,
            hitDone: false,
            color: isGoldLeaf ? '#E5C158' : '#A3D977',
            coreColor: '#FEF9C3',
            noStun: true,
            visual: 'tree_leaf',
            damageOverride: s.damage,
            homingStrength: 0.042,
          });
        }
      }
      continue;
    }

    // 从天而降至悬浮高度 z=68
    if (s.z > 68) {
      s.z = Math.max(68, s.z - 9);
    }

    const enemy = state.fighters[s.owner === 0 ? 1 : 0];
    s.facing = enemy.x >= s.x ? 1 : -1;

    s.fireCooldown--;
    if (s.fireCooldown <= 0 && s.z <= 72) {
      s.fireCooldown = s.fireInterval;
      state.projectiles.push({
        id: state.nextEntityId++,
        owner: s.owner,
        skillId: 'skill1', // 复用 skill1 的低伤/noStun/0回能属性
        x: s.x + s.facing * 18,
        y: s.y,
        z: s.z + 12,
        vx: s.facing * 10.5,
        facing: s.facing,
        width: 34,
        height: 28,
        depthY: 36,
        life: Math.round(s.rangeX / 10.5),
        maxLife: Math.round(s.rangeX / 10.5),
        hitDone: false,
        color: '#c4b5fd',
        coreColor: '#ffffff',
      });
    }
  }

  const spawnStarSplit = (p: Projectile, attacker: Fighter) => {
    if (!p.splitOnEnd) return;
    const sp = p.splitOnEnd;
    p.splitOnEnd = undefined;
    pushEffect(state, 'starShatter', p.x, p.y, p.z, 20, p.color);
    for (let k = 0; k < sp.count; k++) {
      // 均匀扇区 + 确定性伪随机扰动，形成四面八方随机爆裂 10 颗小星
      const seed = p.id * 37 + k * 19 + state.frame;
      const jitter = (((seed * 9301 + 49297) % 233280) / 233280 - 0.5) * 0.52;
      const angle = (k / sp.count) * Math.PI * 2 + jitter;
      const spdRatio = ((seed * 4391 + 12345) % 1000) / 1000;
      const spd = sp.speedMin + (sp.speedMax - sp.speedMin) * spdRatio;
      const starCol = pickMaomaoStarColor(attacker, k + p.id);
      state.projectiles.push({
        id: state.nextEntityId++,
        owner: p.owner,
        skillId: p.skillId,
        x: p.x,
        y: p.y,
        z: Math.max(24, p.z),
        vx: Math.cos(angle) * spd,
        vy: Math.sin(angle) * spd * 0.48,
        facing: Math.cos(angle) >= 0 ? 1 : -1,
        width: 22,
        height: 22,
        depthY: 28,
        life: sp.lifeFrames,
        maxLife: sp.lifeFrames,
        hitDone: false,
        color: starCol.color,
        coreColor: starCol.coreColor,
        noStun: true,
        isRainbow: starCol.isRainbow,
        visual: 'star_small',
        damageOverride: sp.damage,
      });
    }
  };

  for (let i = state.projectiles.length - 1; i >= 0; i--) {
    const p = state.projectiles[i];
    const isFirstFrame = p.life === p.maxLife;
    const prevX = p.x;
    const attacker = state.fighters[p.owner];
    const defender = state.fighters[p.owner === 0 ? 1 : 0];

    if (p.visual === 'cat_ball') {
      // 芸香 3 技分裂猫球专属物理：Q 弹小跳 + 撞击场地四壁分裂（严格 5->10->20->40 封顶）
      if (p.catSquashFrames && p.catSquashFrames > 0) p.catSquashFrames--;
      p.x += p.vx;
      p.y += p.vy ?? 0;
      p.vz = (p.vz ?? 0) - 0.55;
      p.z += p.vz;
      if (p.z <= 8) {
        p.z = 8;
        p.vz = Math.max(4.6, Math.abs(p.vz) * 0.84);
      }
      p.catRollAngle = (p.catRollAngle ?? 0) + (p.vx >= 0 ? 1 : -1) * Math.hypot(p.vx, p.vy ?? 0) * 0.045;

      const r = p.catRadius ?? 24;
      let hitWallX = false;
      let hitWallY = false;
      if (p.x <= ARENA_MIN_X + r * 0.5) {
        p.x = ARENA_MIN_X + r * 0.5;
        p.vx = Math.abs(p.vx);
        hitWallX = true;
      } else if (p.x >= ARENA_MAX_X - r * 0.5) {
        p.x = ARENA_MAX_X - r * 0.5;
        p.vx = -Math.abs(p.vx);
        hitWallX = true;
      }
      if (p.y <= ARENA_MIN_Y + 6) {
        p.y = ARENA_MIN_Y + 6;
        p.vy = Math.abs(p.vy ?? 3.5);
        hitWallY = true;
      } else if (p.y >= ARENA_MAX_Y - 6) {
        p.y = ARENA_MAX_Y - 6;
        p.vy = -Math.abs(p.vy ?? 3.5);
        hitWallY = true;
      }

      if (hitWallX || hitWallY) {
        p.facing = p.vx >= 0 ? 1 : -1;
        p.catSquashFrames = 7;
        p.catSquashAxis = hitWallX ? 'x' : 'y';
        const curTier = p.catSplitTier ?? 0;
        const maxSplits = p.catMaxSplits ?? 4;
        const tierDamages = p.catTierDamages ?? [22, 15, 10, 6];
        const tierRadii = p.catTierRadii ?? [34, 26, 20, 14];

        if (curTier >= maxSplits - 1) {
          // 第 4 档（40 只迷你猫球）再撞墙：化作猫毛爆散消散
          pushEffect(state, 'catWallBounce', p.x, p.y, p.z + 10, 10, '#E8C9A5');
          p.life = 0;
          state.projectiles.splice(i, 1);
          continue;
        } else {
          // 撞墙一分为二：当前猫升级到下一档，并在总活跃猫球 <= 40 封顶下再分裂出 1 只
          const nextTier = curTier + 1;
          const nextR = tierRadii[nextTier] ?? 14;
          const nextDmg = tierDamages[nextTier] ?? 6;
          p.catSplitTier = nextTier;
          p.catRadius = nextR;
          p.width = nextR * 2;
          p.height = nextR * 2;
          p.damageOverride = nextDmg;

          // 偏转一点角度避免两只重叠
          const baseAng = Math.atan2((p.vy ?? 0) / 0.54, p.vx);
          const spd = Math.hypot(p.vx, (p.vy ?? 0) / 0.54) * 1.04;
          const clampedSpd = clamp(spd, 11.5, 19.5);
          const angA = baseAng + 0.28;
          const angB = baseAng - 0.28;
          p.vx = Math.cos(angA) * clampedSpd;
          p.vy = Math.sin(angA) * clampedSpd * 0.54;
          p.facing = p.vx >= 0 ? 1 : -1;

          // 严格统计当前施法者的活跃猫球总数，绝不超过 40 只封顶
          let activeCats = 0;
          for (let k = 0; k < state.projectiles.length; k++) {
            const other = state.projectiles[k];
            if (other.owner === p.owner && other.visual === 'cat_ball') activeCats++;
          }
          if (activeCats < 40) {
            state.projectiles.push({
              id: state.nextEntityId++,
              owner: p.owner,
              skillId: p.skillId,
              x: p.x,
              y: p.y,
              z: p.z + 4,
              vx: Math.cos(angB) * clampedSpd,
              vy: Math.sin(angB) * clampedSpd * 0.54,
              vz: 6.2,
              facing: Math.cos(angB) >= 0 ? 1 : -1,
              width: nextR * 2,
              height: nextR * 2,
              depthY: 40,
              life: Math.max(90, p.life),
              maxLife: p.maxLife,
              hitDone: false,
              color: '#8C5A3C',
              coreColor: '#E8C9A5',
              noStun: true,
              visual: 'cat_ball',
              damageOverride: nextDmg,
              catSplitTier: nextTier,
              catMaxSplits: maxSplits,
              catTierDamages: tierDamages,
              catTierRadii: tierRadii,
              catRadius: nextR,
              catRollAngle: angB,
              catSquashFrames: 7,
              catSquashAxis: hitWallX ? 'x' : 'y',
              catHitCooldownFrames: p.catHitCooldownFrames,
            });
          }
          pushEffect(state, 'catWallBounce', p.x, p.y, p.z + 12, 12, '#FBBF24');
          state.screenShake = Math.max(state.screenShake, nextTier === 1 ? 5 : 3);
        }
      }
    } else if (p.orbitScatterFrames !== undefined && p.orbitScatterFrames > 0) {
      // 环绕星幕前段：大星刚爆裂 -> 前 7 帧向外四散弹开，后 11 帧被猫猫吸引聚拢到环绕轨道！
      p.orbitScatterFrames--;
      const maxSc = p.orbitScatterMaxFrames ?? 18;
      const elapsed = maxSc - p.orbitScatterFrames;
      p.orbitAngle = (p.orbitAngle ?? 0) + (p.orbitSpeed ?? 0.12) * 0.65;
      const r = p.orbitRadius ?? 72;
      const yScale = p.orbitYScale ?? 0.46;
      const targetX = attacker.x + Math.cos(p.orbitAngle) * r;
      const targetY = clamp(
        attacker.y + Math.sin(p.orbitAngle) * r * yScale,
        ARENA_MIN_Y - 24,
        ARENA_MAX_Y + 24,
      );
      const targetZ = attacker.z + (p.orbitZOffset ?? 60);

      if (elapsed <= 7) {
        p.x += p.vx;
        p.y += p.vy ?? 0;
        p.z = Math.max(14, p.z + (p.vz ?? 0));
        p.vx *= 0.88;
        if (p.vy !== undefined) p.vy *= 0.88;
        if (p.vz !== undefined) p.vz = p.vz * 0.88 - 0.18;
      } else {
        // 引力吸拢阶段：平滑加速飞向猫猫身周环绕轨道
        const pull = 0.24 + ((elapsed - 7) / Math.max(1, maxSc - 7)) * 0.42;
        const dx = targetX - p.x;
        const dy = targetY - p.y;
        const dz = targetZ - p.z;
        p.vx = dx * pull;
        p.vy = dy * pull;
        p.x += p.vx;
        p.y += p.vy;
        p.z += dz * pull;
      }
      if (p.orbitScatterFrames === 0) {
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }
    } else if (p.orbitFrames !== undefined && p.orbitFrames > 0) {
      // 环绕星幕蓄势期：绕施法者高速旋转
      p.orbitFrames--;
      p.orbitAngle = (p.orbitAngle ?? 0) + (p.orbitSpeed ?? 0.12);
      const r = p.orbitRadius ?? 72;
      const yScale = p.orbitYScale ?? 0.46;
      p.x = attacker.x + Math.cos(p.orbitAngle) * r;
      p.y = clamp(
        attacker.y + Math.sin(p.orbitAngle) * r * yScale,
        ARENA_MIN_Y - 24,
        ARENA_MAX_Y + 24,
      );
      p.z = attacker.z + (p.orbitZOffset ?? 60);
      if (p.orbitFrames === 0) {
        const launchSpd = p.orbitLaunchSpeed ?? 10.5;
        if (p.orbitTargetAim && defender.state !== 'ko') {
          const dx = defender.x - p.x;
          const dy = defender.y - p.y;
          const dz = defender.z + 52 - p.z;
          const dist = Math.hypot(dx, dy) || 1;
          p.vx = (dx / dist) * launchSpd;
          p.vy = (dy / dist) * launchSpd * 0.65;
          p.vz = clamp(dz / Math.max(14, dist / launchSpd), -2.4, 2.4);
          p.facing = p.vx >= 0 ? 1 : -1;
        } else {
          // 环绕结束，沿当前方向向外放射飞出
          p.vx = Math.cos(p.orbitAngle) * launchSpd;
          p.vy = Math.sin(p.orbitAngle) * launchSpd * 0.52;
          p.facing = p.vx >= 0 ? 1 : -1;
        }
      }
    } else if (!isFirstFrame) {
      // 未月影法杖追踪：受最大转向角速度限制，敌人瞬步/无敌期间暂停锁敌，保证可被瞬步干脆甩开
      if (
        p.homingMaxTurnRate &&
        p.life > 12 &&
        defender.state !== 'ko' &&
        defender.dashFrames === 0 &&
        defender.invincibleFrames === 0
      ) {
        const dx = defender.x - p.x;
        const dy = defender.y - p.y;
        const dist2D = Math.hypot(dx, dy);
        if (dist2D > 20) {
          const spd = Math.hypot(p.vx, p.vy ?? 0) || 12;
          const curAngle = Math.atan2(p.vy ?? 0, p.vx);
          const targetAngle = Math.atan2(dy * 0.72, dx);
          let diff = targetAngle - curAngle;
          while (diff > Math.PI) diff -= Math.PI * 2;
          while (diff < -Math.PI) diff += Math.PI * 2;
          const step = clamp(diff, -p.homingMaxTurnRate, p.homingMaxTurnRate);
          const nextAngle = curAngle + step;
          p.vx = Math.cos(nextAngle) * spd;
          p.vy = Math.sin(nextAngle) * spd;
          p.facing = p.vx >= 0 ? 1 : -1;
        }
        if (p.vz !== undefined) {
          const dz = defender.z + 52 - p.z;
          p.vz = clamp(p.vz + clamp(dz * 0.014, -0.32, 0.24), -3.0, 2.2);
        }
      }
      // 半追踪飞行道具（如绘绘骷 3 技万叶古树飞叶）：前中段柔和转向目标，末段自然滑行，仍可瞬步/走位闪避
      if (p.homingStrength && p.life > 14 && defender.state !== 'ko') {
        const dx = defender.x - p.x;
        const dy = defender.y - p.y;
        const dz = defender.z + 52 - p.z;
        const dist2D = Math.hypot(dx, dy);
        if (dist2D > 18) {
          const spd = Math.hypot(p.vx, p.vy ?? 0) || 12;
          const desiredVx = (dx / dist2D) * spd;
          const desiredVy = (dy / dist2D) * spd * 0.62;
          const h = p.homingStrength;
          p.vx += (desiredVx - p.vx) * h;
          p.vy = (p.vy ?? 0) + (desiredVy - (p.vy ?? 0)) * h;
          const newSpd = Math.hypot(p.vx, p.vy) || 1;
          const scale = spd / newSpd;
          p.vx *= scale;
          p.vy *= scale;
          p.facing = p.vx >= 0 ? 1 : -1;
        }
        if (p.vz !== undefined) {
          p.vz += clamp(dz * 0.015, -0.35, 0.25);
          p.vz = clamp(p.vz, -3.2, 2.2);
        }
      }
      p.x += p.vx;
      if (p.vy) p.y += p.vy;
      if (p.vz) {
        p.z += p.vz;
        if (p.z <= 8) {
          p.z = 8;
          p.life = 0;
        }
      }
      if (p.spiralAmp) {
        p.age = (p.age ?? 0) + 1;
        p.z = Math.max(
          16,
          (p.baseZ ?? 86) + Math.sin(p.age * (p.spiralFreq ?? 0.34) + (p.spiralPhase ?? 0)) * p.spiralAmp,
        );
      }
    }
    p.life--;

    const baseBox = getProjectileHitbox(p);
    // 扫掠包围盒：首帧覆盖角色胸前到枪口/刀尖防贴身穿模，飞行中覆盖 prevX->p.x 防高速弹体跳帧漏判
    const sweepOriginX =
      isFirstFrame && !p.isDanmaku && !p.noStun
        ? attacker.x + p.facing * 14
        : prevX;
    const sweepMinX = Math.min(sweepOriginX, p.x) - p.width / 2;
    const sweepMaxX = Math.max(sweepOriginX, p.x) + p.width / 2;
    const pBox = {
      ...baseBox,
      x: sweepMinX,
      w: Math.max(baseBox.w, sweepMaxX - sweepMinX),
    };
    const hurtbox = getFighterHurtbox(defender);

    // PVE 擦弹机制：玩家瞬步无敌期间穿过弹幕，触发擦弹回能 +0.5！
    if (
      (p.isDanmaku || p.noStun) &&
      !p.grazed &&
      !p.hitDone &&
      defender.dashFrames > 0 &&
      defender.invincibleFrames > 0 &&
      Math.abs(p.x - defender.x) < 52 &&
      Math.abs(p.y - defender.y) < 38
    ) {
      p.grazed = true;
      if (p.isDanmaku) {
        defender.energy = roundEnergy(Math.min(defender.maxEnergy, defender.energy + 0.5));
        if (defender.pveEnhancedAction) {
          defender.counter3AWindowFrames = 45;
        }
        pushEffect(
          state,
          'floatingText',
          defender.x,
          defender.y,
          defender.z + 132,
          24,
          '#fde047',
          defender.pveEnhancedAction ? '闪避反击 +0.5能 →3A' : '擦弹 +0.5能!',
        );
      }
    }

    const blockedByDanmakuIFrame = Boolean(p.noStun && defender.danmakuHitCooldown > 0);
    if (!p.hitDone && !blockedByDanmakuIFrame && boxesOverlap3D(pBox, hurtbox)) {
      const baseMove = p.moveOverride ?? getFighterMove(attacker, p.skillId);
      let effectiveDmg = p.damageOverride ?? baseMove.damage;
      if (p.batchId !== undefined && p.batchCapDamage !== undefined) {
        const used = defender.lastSpatialBatchId === p.batchId ? defender.lastSpatialBatchDmg : 0;
        const remain = Math.max(0, p.batchCapDamage - used);
        effectiveDmg = Math.min(effectiveDmg, remain);
        if (effectiveDmg <= 0) {
          p.hitDone = true;
          p.life = 0;
          continue;
        }
      }
      const move: SkillMove = p.isDanmaku
        ? {
            ...baseMove,
            damage: p.damageOverride ?? 22,
            knockbackX: 2.5,
            launchZ: 0,
            hitstun: 0,
            noStun: true,
            hitstop: 0,
            protectionGain: 0,
            energyGainMultiplier: 0,
            flatEnergyGain: 0,
            shake: 2,
          }
        : p.noStun
          ? {
              ...baseMove,
              damage: effectiveDmg,
              knockbackX: 1.8,
              launchZ: 0,
              hitstun: 0,
              noStun: true,
              hitstop: 0,
              protectionGain: 0,
              energyGainMultiplier: 0,
              flatEnergyGain: 0,
              shake: 1.2,
            }
          : p.damageOverride !== undefined ||
              p.batchId !== undefined ||
              p.flatEnergyGainOverride !== undefined
            ? {
                ...baseMove,
                damage: effectiveDmg,
                flatEnergyGain:
                  p.flatEnergyGainOverride !== undefined
                    ? p.flatEnergyGainOverride
                    : p.visual === 'spatial_slash' && p.skillId === 'atk3'
                      ? 0.5
                      : p.visual === 'spatial_slash' && p.skillId === 'atk5'
                        ? 0.5
                        : baseMove.flatEnergyGain,
              }
            : baseMove;

      const wasPerfectGuard =
        defender.state === 'guard' && defender.guardHoldFrames <= PERFECT_GUARD_FRAMES;
      const hit = applyHit(state, attacker, defender, move, p.x, defender.y, p.z, p.x - p.vx);
      if (hit) {
        if (p.batchId !== undefined) {
          if (defender.lastSpatialBatchId !== p.batchId) {
            defender.lastSpatialBatchId = p.batchId;
            defender.lastSpatialBatchDmg = effectiveDmg;
          } else {
            defender.lastSpatialBatchDmg += effectiveDmg;
          }
        }
        if (p.noStun) {
          // 芸香分裂猫球采用 0.22s（13 帧）命中冷却；其余海量轻弹幕保持 6 帧保护
          defender.danmakuHitCooldown =
            p.visual === 'cat_ball' ? (p.catHitCooldownFrames ?? 13) : 6;
        }
        if (p.isDanmaku && wasPerfectGuard) {
          defender.energy = roundEnergy(Math.min(defender.maxEnergy, defender.energy + 0.5));
          pushEffect(
            state,
            'floatingText',
            defender.x,
            defender.y,
            defender.z + 148,
            26,
            '#38bdf8',
            '清弹 +0.5能',
          );
        }
        if (p.visual === 'star_small' || p.visual === 'star_large' || p.visual === 'star_spiral') {
          pushEffect(state, 'starShatter', p.x, p.y, p.z, 16, p.color);
        } else if (p.visual === 'leaf_orb' || p.visual === 'leaf_fan') {
          pushEffect(state, 'leafBurst', p.x, p.y, p.z, p.visual === 'leaf_orb' ? 22 : 14, p.color);
        } else if (p.visual === 'spatial_slash') {
          pushEffect(state, 'spatialSlashBurst', p.x, p.y, p.z, 16, '#7DD3FC');
        }
        if (p.splitOnEnd) {
          spawnStarSplit(p, attacker);
        }
        if (p.visual === 'cat_ball') {
          // 分裂猫球撞到对手后反弹继续满屏弹跳，不销毁
          p.vx = -p.vx * 0.96;
          p.facing = p.vx >= 0 ? 1 : -1;
          p.vz = Math.max(p.vz ?? 0, 5.5);
          p.catSquashFrames = 6;
          p.catSquashAxis = 'x';
        } else {
          p.hitDone = true;
          p.life = 0;
        }
      }
    }

    if (
      p.life <= 0 ||
      p.x < -120 ||
      p.x > 1400 ||
      p.y < ARENA_MIN_Y - 120 ||
      p.y > ARENA_MAX_Y + 120
    ) {
      if (!p.hitDone) {
        if (p.splitOnEnd) {
          spawnStarSplit(p, attacker);
        } else if (p.visual === 'star_small' || p.visual === 'star_large') {
          pushEffect(state, 'starShatter', p.x, p.y, p.z, 14, p.color);
        } else if (p.visual === 'leaf_orb') {
          pushEffect(state, 'leafBurst', p.x, p.y, p.z, 20, p.color);
        }
      }
      state.projectiles.splice(i, 1);
    }
  }

  // 地面预警轰炸 / 领域猫爪落击 / 猫猫流星天降 / 星云领域巨星五角星爆炸结算
  for (let i = state.warningZones.length - 1; i >= 0; i--) {
    const wz = state.warningZones[i];
    wz.timer--;
    if (wz.timer <= 0) {
      const attacker = state.fighters[wz.owner];
      const defender = state.fighters[wz.owner === 0 ? 1 : 0];
      if (wz.kind === 'star_orbit_seed') {
        // 2 技大星星坠落砸地 -> 爆裂出 18 颗小星星（3 颗共 54 颗）先向外炸开再被吸引回身周环绕旋转
        const seedIdx = wz.orbitSeedIndex ?? 0;
        const count = wz.orbitSeedCount ?? 18;
        const dmg = wz.orbitStarDamage ?? 6;
        const orbitDur = wz.orbitDurationFrames ?? 36;
        const launchSpd = wz.orbitLaunchSpeed ?? 10.6;
        pushEffect(state, 'starShatter', wz.x, wz.y, 28, 18, wz.color);
        state.screenShake = Math.max(state.screenShake, 4);
        for (let k = 0; k < count; k++) {
          const globalIdx = seedIdx * count + k;
          const isInner = globalIdx % 2 === 0;
          const burstAngle = (k / count) * Math.PI * 2 + seedIdx * 0.55;
          const burstSpd = 4.2 + ((k * 7 + seedIdx * 3) % 5) * 0.9;
          const orbitAngle = (globalIdx / 54) * Math.PI * 2;
          const radius = isInner ? 58 : 96;
          const orbitSpeed = isInner ? 0.135 : -0.098;
          const zOff = isInner ? 58 + (k % 3) * 14 : 44 + (k % 4) * 15;
          const starCol = pickMaomaoStarColor(attacker, globalIdx);
          state.projectiles.push({
            id: state.nextEntityId++,
            owner: wz.owner,
            skillId: 'skill2',
            x: wz.x,
            y: wz.y,
            z: 28,
            vx: Math.cos(burstAngle) * burstSpd,
            vy: Math.sin(burstAngle) * burstSpd * 0.45,
            vz: 3.2 + (k % 4) * 0.9,
            facing: attacker.facing,
            width: 22,
            height: 22,
            depthY: 26,
            life: 18 + orbitDur + 62,
            maxLife: 18 + orbitDur + 62,
            hitDone: false,
            color: starCol.color,
            coreColor: starCol.coreColor,
            noStun: true,
            isRainbow: starCol.isRainbow,
            visual: 'star_orbit',
            damageOverride: dmg,
            orbitScatterFrames: 18,
            orbitScatterMaxFrames: 18,
            orbitFrames: orbitDur + (isInner ? 0 : 8),
            orbitAngle,
            orbitRadius: radius,
            orbitSpeed,
            orbitLaunchSpeed: launchSpd * (isInner ? 1.06 : 0.94),
            orbitZOffset: zOff,
            orbitYScale: 0.46,
          });
        }
        state.warningZones.splice(i, 1);
        continue;
      }

      const isCatClaw = wz.kind === 'cat_claw';
      const isStarMeteor = wz.kind === 'star_meteor';
      const isNebulaGiant = wz.kind === 'nebula_giant_star';
      const isRootSpike = wz.kind === 'root_spike';
      const isShadowCross = wz.kind === 'shadow_cross';
      const isShadowPierce = wz.kind === 'shadow_tentacle_pierce';
      const isShadowSlap = wz.kind === 'shadow_tentacle_slap';
      const isShadowBurst = isShadowCross || isShadowPierce || isShadowSlap;
      const fxKind = isShadowCross
        ? 'shadowCrossPierce'
        : isShadowPierce
          ? 'shadowTentaclePierce'
          : isShadowSlap
            ? 'shadowTentacleSlap'
            : isRootSpike
              ? 'rootSpikeBurst'
              : isCatClaw
                ? 'catClawStrike'
                : isStarMeteor || isNebulaGiant
                  ? 'starMeteorImpact'
                  : 'sonicBomb';
      pushEffect(
        state,
        fxKind,
        wz.x,
        wz.y,
        isShadowBurst || isRootSpike ? 0 : isCatClaw ? 24 : isStarMeteor || isNebulaGiant ? 36 : 48,
        isShadowCross ? 26 : isShadowPierce || isShadowSlap ? 24 : isRootSpike ? 24 : isNebulaGiant ? 26 : isCatClaw ? 22 : 20,
        wz.color,
        undefined,
        attacker.facing,
      );
      state.screenShake = Math.max(
        state.screenShake,
        isShadowCross ? 9 : isShadowPierce || isShadowSlap ? 6.5 : isRootSpike ? 7 : isNebulaGiant ? 7 : isStarMeteor ? 6 : isCatClaw ? 6 : 5,
      );
      const normX = (defender.x - wz.x) / wz.radiusX;
      const normY = (defender.y - wz.y) / wz.radiusY;
      const zCap = isShadowCross ? 128 : isShadowBurst ? 114 : isRootSpike ? 112 : isCatClaw ? 105 : isStarMeteor || isNebulaGiant ? 115 : 75;
      if (normX * normX + normY * normY <= 1.05 && defender.z < zCap) {
        const blastMove: SkillMove = {
          ...getFighterMove(
            attacker,
            isShadowCross ? 'skill2' : isRootSpike || isStarMeteor ? 'skill1' : 'atk1',
          ),
          damage: wz.damage,
          knockbackX: isShadowBurst
            ? (wz.knockbackX ?? 5.5)
            : isRootSpike
              ? (wz.knockbackX ?? 5.5)
              : wz.noStun
                ? 2.5
                : isStarMeteor
                  ? 4.2
                  : 5.0,
          launchZ: isShadowBurst ? (wz.launchZ ?? 3.5) : isRootSpike ? (wz.launchZ ?? 9.0) : 0,
          hitstun: isShadowBurst
            ? (wz.hitstun ?? 18)
            : isRootSpike
              ? (wz.hitstun ?? 28)
              : wz.noStun
                ? 0
                : isStarMeteor
                  ? 8
                  : 8,
          noStun: isShadowBurst || isRootSpike ? false : Boolean(wz.noStun),
          hitstop: isShadowCross ? 7 : isShadowPierce || isShadowSlap ? 4 : isRootSpike ? 7 : wz.noStun ? 2 : isStarMeteor ? 2 : 2,
          protectionGain: isShadowBurst ? (wz.protectionGain ?? 14) : isRootSpike ? (wz.protectionGain ?? 16) : isStarMeteor ? 4 : 0,
          energyGainMultiplier: 0,
          flatEnergyGain: 0,
          canHitGround: true,
          guardDamageMultiplier: isShadowCross ? 1.2 : 1.0,
          shake: isShadowCross ? 9 : isShadowBurst ? 6 : isRootSpike ? 8 : isStarMeteor ? 5 : isCatClaw ? 5 : 4,
        };
        applyHit(state, attacker, defender, blastMove, wz.x, wz.y, 40, wz.x);
      }

      // 星云领域每 0.5s 巨星落地爆炸：分裂出 50 颗（弹幕翻倍）射速均不相等且弹速翻倍的彩色星星，扩散勾勒出「巨大手绘五角星」！
      if (isNebulaGiant) {
        const starDmg = wz.pentagramStarDamage ?? 12;
        const rotOffset = ((wz.id * 0.41) % (Math.PI * 2)) - Math.PI * 0.5;
        // 5 个顶点按一笔手绘五角星顺序连线：0 -> 2 -> 4 -> 1 -> 3 -> 0
        const verts: [number, number][] = [];
        for (let v = 0; v < 5; v++) {
          const a = rotOffset + (v * Math.PI * 2) / 5;
          verts.push([Math.cos(a), Math.sin(a)]);
        }
        const edgeOrder: [number, number][] = [
          [0, 2],
          [2, 4],
          [4, 1],
          [1, 3],
          [3, 0],
        ];
        const samplesPerEdge = 10; // 5 条边 × 10 颗 = 50 颗（原 25 颗翻倍）
        const baseSpeed = 16.8; // 原 8.4 翻倍
        for (let eIdx = 0; eIdx < edgeOrder.length; eIdx++) {
          const [aIdx, bIdx] = edgeOrder[eIdx];
          const [ax, ay] = verts[aIdx];
          const [bx, by] = verts[bIdx];
          const edgeColor = MAOMAO_RAINBOW_COLORS[eIdx % MAOMAO_RAINBOW_COLORS.length];
          for (let s = 0; s < samplesPerEdge; s++) {
            const t = (s + 0.15) / samplesPerEdge;
            // 轻微手绘感微扰，让每颗星星射速严格各不相同
            const handJitter = 1 + ((eIdx * 7 + s * 11) % 5 - 2) * 0.018;
            const px = (ax + (bx - ax) * t) * handJitter;
            const py = (ay + (by - ay) * t) * handJitter;
            state.projectiles.push({
              id: state.nextEntityId++,
              owner: wz.owner,
              skillId: 'skill3',
              x: wz.x,
              y: wz.y,
              z: 52,
              vx: px * baseSpeed,
              vy: py * baseSpeed * 0.56,
              facing: px >= 0 ? 1 : -1,
              width: 24,
              height: 24,
              depthY: 26,
              life: 44,
              maxLife: 44,
              hitDone: false,
              color: edgeColor,
              coreColor: '#FFFFFF',
              noStun: true,
              isRainbow: true,
              visual: 'star_pentagram',
              damageOverride: starDmg,
            });
          }
        }
      }
      state.warningZones.splice(i, 1);
    }
  }

  // 晓月鴣糸：宿傩式直线空间斩预警与切裂判定（4A X 斩 / 1 技八方 / 3 技合围 / 领域千系裂空）
  for (let i = state.spatialSlashes.length - 1; i >= 0; i--) {
    const sl = state.spatialSlashes[i];
    if (sl.warningFrames > 0) {
      sl.warningFrames--;
      continue;
    }

    // 爆发瞬间前 3 帧进行线段-角色躯干碰撞检测
    if (!sl.hitDone && sl.life >= sl.maxLife - 2) {
      const attacker = state.fighters[sl.owner];
      const defender = state.fighters[sl.owner === 0 ? 1 : 0];
      const blockedByCooldown = Boolean(sl.noStun && defender.danmakuHitCooldown > 0);
      if (
        defender.state !== 'ko' &&
        defender.invincibleFrames <= 0 &&
        !blockedByCooldown &&
        Math.abs(defender.y - sl.groundY) <= sl.depthY
      ) {
        // 计算角色躯干中心到空间斩线段的距离
        const px = defender.x;
        const py = defender.y - defender.z - 56;
        const vx = sl.x2 - sl.x1;
        const vy = sl.y2 - sl.y1;
        const lenSq = vx * vx + vy * vy || 1;
        const t = clamp(((px - sl.x1) * vx + (py - sl.y1) * vy) / lenSq, 0, 1);
        const nearX = sl.x1 + t * vx;
        const nearY = sl.y1 + t * vy;
        const dist = Math.hypot(px - nearX, py - nearY);

        if (dist <= 38) {
          let effectiveDmg = sl.damage;
          if (sl.batchId !== undefined && sl.batchCapDamage !== undefined) {
            const used = defender.lastSpatialBatchId === sl.batchId ? defender.lastSpatialBatchDmg : 0;
            const remain = Math.max(0, sl.batchCapDamage - used);
            effectiveDmg = Math.min(effectiveDmg, remain);
          }

          if (effectiveDmg > 0) {
            const slashMove: SkillMove = {
              id:
                sl.source === 'atk4_x'
                  ? 'atk4'
                  : sl.source === 'skill1_octa'
                    ? 'skill1'
                    : 'skill3',
              name:
                sl.source === 'domain_rift'
                  ? '千系裂空'
                  : sl.source === 'skill3_converge'
                    ? '合围裂空'
                    : sl.source === 'skill1_octa'
                      ? '八方裂斩'
                      : '双空间斩 X',
              totalFrames: 1,
              activeStart: 0,
              activeEnd: 1,
              cancelStart: 1,
              hitboxOffsetX: 0,
              hitboxOffsetZ: 0,
              hitboxW: 0,
              hitboxH: 0,
              depthY: sl.depthY,
              damage: effectiveDmg,
              knockbackX: sl.knockbackX ?? 2.4,
              launchZ: sl.launchZ ?? 0,
              hitstun: sl.noStun ? 0 : (sl.hitstun ?? 14),
              noStun: sl.noStun,
              hitstop: sl.noStun ? 0 : 2,
              protectionGain: sl.noStun ? 0 : (sl.protectionGain ?? 4),
              energyGainMultiplier: 0,
              flatEnergyGain: sl.flatEnergyGain ?? 0,
              energyCost: 0,
              cooldownFrames: 0,
              canHitGround: true,
              shake: sl.noStun ? 1.4 : 3.2,
            };
            const hit = applyHit(
              state,
              attacker,
              defender,
              slashMove,
              nearX,
              defender.y,
              Math.max(12, defender.y - nearY),
              (sl.x1 + sl.x2) * 0.5,
            );
            if (hit) {
              sl.hitDone = true;
              if (sl.batchId !== undefined) {
                if (defender.lastSpatialBatchId !== sl.batchId) {
                  defender.lastSpatialBatchId = sl.batchId;
                  defender.lastSpatialBatchDmg = effectiveDmg;
                } else {
                  defender.lastSpatialBatchDmg += effectiveDmg;
                }
              }
              if (sl.noStun) {
                defender.danmakuHitCooldown = Math.max(
                  defender.danmakuHitCooldown,
                  sl.hitCooldownFrames ?? 12,
                );
              }
              pushEffect(
                state,
                'spatialSlashBurst',
                nearX,
                defender.y,
                Math.max(18, defender.y - nearY),
                14,
                sl.source === 'domain_rift' ? '#A78BFA' : '#7DD3FC',
              );
            }
          } else {
            sl.hitDone = true;
          }
        }
      }
    }

    sl.life--;
    if (sl.life <= 0) {
      state.spatialSlashes.splice(i, 1);
    }
  }

  // 琴吹未月 3 技：暗影螺旋黑影池（3s 内螺旋扩张染黑地面踩中每秒低伤，结束瞬间全池冲天爆裂）
  for (let i = state.shadowPools.length - 1; i >= 0; i--) {
    const pool = state.shadowPools[i];
    const attacker = state.fighters[pool.owner];
    const defender = state.fighters[pool.owner === 0 ? 1 : 0];

    pool.remainingFrames--;
    const progress = clamp(1 - pool.remainingFrames / Math.max(1, pool.maxFrames), 0, 1);
    const eased = 0.25 + 0.75 * Math.pow(progress, 0.78);
    pool.currentRadiusX = pool.maxRadiusX * eased;
    pool.currentRadiusY = pool.maxRadiusY * eased;

    if (pool.remainingFrames > 0) {
      pool.dotTimer--;
      if (pool.dotTimer <= 0 && defender.state !== 'ko') {
        pool.dotTimer = pool.dotIntervalFrames;
        const nx = (defender.x - pool.x) / Math.max(1, pool.currentRadiusX);
        const ny = (defender.y - pool.y) / Math.max(1, pool.currentRadiusY);
        if (nx * nx + ny * ny <= 1.0 && defender.z < 22) {
          const dotMove: SkillMove = {
            ...getFighterMove(attacker, 'skill3'),
            damage: pool.dotDamagePerTick,
            knockbackX: 0.6,
            launchZ: 0,
            hitstun: 0,
            noStun: true,
            hitstop: 0,
            protectionGain: 0,
            energyGainMultiplier: 0,
            flatEnergyGain: 0,
            canHitGround: true,
            shake: 1.2,
          };
          applyHit(state, attacker, defender, dotMove, defender.x, defender.y, 18, pool.x);
        }
      }
    } else {
      // 3s 结束：地面黑影全部向上飞出爆裂（高伤 165 + 僵直 + 击退）
      pushEffect(state, 'shadowSpiralErupt', pool.x, pool.y, 0, 32, '#9D6BF0', undefined, attacker.facing);
      state.screenShake = Math.max(state.screenShake, 11);
      if (defender.state !== 'ko') {
        const nx = (defender.x - pool.x) / Math.max(1, pool.maxRadiusX);
        const ny = (defender.y - pool.y) / Math.max(1, pool.maxRadiusY);
        if (nx * nx + ny * ny <= 1.06 && defender.z < 160) {
          const burstMove: SkillMove = {
            ...getFighterMove(attacker, 'skill3'),
            damage: pool.burstDamage,
            knockbackX: pool.burstKnockbackX,
            launchZ: pool.burstLaunchZ,
            hitstun: pool.burstHitstun,
            noStun: false,
            hitstop: 9,
            protectionGain: pool.burstProtectionGain,
            energyGainMultiplier: 0,
            flatEnergyGain: 0,
            canHitGround: true,
            guardDamageMultiplier: 1.35,
            shake: 11,
          };
          applyHit(state, attacker, defender, burstMove, defender.x, defender.y, Math.max(36, defender.z + 36), pool.x);
        }
      }
      state.shadowPools.splice(i, 1);
    }
  }
}

function resolveFighterPushbox(state: GameState): void {
  const [f0, f1] = state.fighters;
  if (f0.state === 'ko' || f1.state === 'ko') return;
  // 任意一方在闪避或抓投演出时完全无视贴脸碰撞，实现丝滑穿身绕后
  if (
    f0.dashFrames > 0 ||
    f1.dashFrames > 0 ||
    f0.grabbedTargetId !== null ||
    f1.grabbedTargetId !== null
  ) {
    return;
  }
  if (Math.abs(f0.y - f1.y) > 22 || Math.abs(f0.z - f1.z) > 48) return;

  const minSep = PUSHBOX_MIN_SEP;
  const dx = f1.x - f0.x;
  const absX = Math.abs(dx);
  if (absX >= minSep) return;

  const overlap = minSep - absX;
  const dir = dx === 0 ? (f0.id < f1.id ? 1 : -1) : dx > 0 ? 1 : -1;
  const softHalf = overlap * PUSHBOX_SOFT_FACTOR * 0.5;
  f0.x = clamp(f0.x - dir * softHalf, ARENA_MIN_X, ARENA_MAX_X);
  f1.x = clamp(f1.x + dir * softHalf, ARENA_MIN_X, ARENA_MAX_X);
}

export function stepGame(
  state: GameState,
  input0: InputFrame,
  input1: InputFrame,
): void {
  state.frame++;

  if (state.screenShake > 0) {
    state.screenShake = Math.max(0, state.screenShake - 0.9);
  }

  for (let i = state.effects.length - 1; i >= 0; i--) {
    state.effects[i].life--;
    if (state.effects[i].life <= 0) {
      state.effects.splice(i, 1);
    }
  }

  if (state.hitstopFrames > 0) {
    state.hitstopFrames--;
    state.prevInputs[0] = { ...input0 };
    state.prevInputs[1] = { ...input1 };
    return;
  }

  // 领域对抗进行中：双方定身对波注能，暂停常规战斗与回合计时
  if (state.domainClash) {
    stepDomainClash(state, input0, input1);
    state.prevInputs[0] = { ...input0 };
    state.prevInputs[1] = { ...input1 };
    return;
  }

  // 同帧双领域对开检测：双方均具备领域技且同帧触发时直接切入领域对抗
  if (state.winner === null) {
    const [f0, f1] = state.fighters;
    const p0WantsDomain =
      (input0.domain && !state.prevInputs[0].domain) || f0.bufferedAction === 'domain';
    const p1WantsDomain =
      (input1.domain && !state.prevInputs[1].domain) || f1.bufferedAction === 'domain';
    if (
      p0WantsDomain &&
      p1WantsDomain &&
      canCastDomainNow(f0) &&
      canCastDomainNow(f1)
    ) {
      startDomainClash(state, null);
      state.prevInputs[0] = { ...input0 };
      state.prevInputs[1] = { ...input1 };
      return;
    }
  }

  if (state.winner === null) {
    state.elapsedFrames++;
    // 仅 PVP 保留 99 秒超时判血；PVE 不限时长，改为记录通关耗时
    if (state.matchRule === 'pvp' && state.roundTimerFrames > 0) {
      state.roundTimerFrames--;
      if (state.roundTimerFrames === 0) {
        const [f0, f1] = state.fighters;
        if (f0.hp > f1.hp) state.winner = 0;
        else if (f1.hp > f0.hp) state.winner = 1;
        else state.winner = 'draw';
      }
    }
  }

  updateFighter(state, state.fighters[0], input0, state.prevInputs[0]);
  updateFighter(state, state.fighters[1], input1, state.prevInputs[1]);
  resolveFighterPushbox(state);

  if (state.winner === null) {
    stepBossDanmaku(state, state.fighters[1], state.fighters[0]);
    resolveCombatHits(state);
  }

  state.prevInputs[0] = { ...input0 };
  state.prevInputs[1] = { ...input1 };
}
