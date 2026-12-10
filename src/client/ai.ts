import { ARENA_MAX_X, ARENA_MIN_X } from '../shared/constants';
import { getDifficultyProfile } from '../shared/pve/difficulty';
import { createEmptyInput } from '../shared/simulation';
import { BASIC_COMBO_ORDER, getFighterMove } from '../shared/skills';
import type { Fighter, GameState, InputFrame, PlayerId, SkillId, SkillMove } from '../shared/types';

export type OpponentMode = 'boss' | 'ai' | 'spectate' | 'dummy' | 'pvp';

type MoveIntent = 'approach' | 'retreat' | 'hold' | 'strafeUp' | 'strafeDown';

interface AiMemory {
  lastFrame: number;
  guardHoldUntil: number;
  intent: MoveIntent;
  intentUntil: number;
  aligningY: boolean;
  lastChannelEndFrame: number;
}

const aiMemories: [AiMemory, AiMemory] = [
  { lastFrame: -1, guardHoldUntil: 0, intent: 'hold', intentUntil: 0, aligningY: false, lastChannelEndFrame: -999 },
  { lastFrame: -1, guardHoldUntil: 0, intent: 'hold', intentUntil: 0, aligningY: false, lastChannelEndFrame: -999 },
];

function getMemory(playerId: PlayerId, frame: number): AiMemory {
  const mem = aiMemories[playerId];
  // 新对局重置时清空记忆
  if (frame < mem.lastFrame || frame <= 2) {
    mem.guardHoldUntil = 0;
    mem.intent = 'hold';
    mem.intentUntil = 0;
    mem.aligningY = false;
    mem.lastChannelEndFrame = -999;
  }
  mem.lastFrame = frame;
  return mem;
}

/**
 * 计算某个招式的真实有效攻击范围（X 最小/最大距离、Y 轴容差、是否需要面朝敌人）
 */
function getMoveEffectiveRange(move: SkillMove): {
  minX: number;
  maxX: number;
  maxY: number;
  requiresFacing: boolean;
} {
  if (move.targetFootTrack) {
    return {
      minX: 0,
      maxX: Math.max(80, move.targetFootTrack.maxRangeX - 24),
      maxY: Math.max(24, move.targetFootTrack.maxRangeY - 8),
      requiresFacing: true,
    };
  }
  if (move.projectile) {
    const reach = move.projectile.offsetX + move.projectile.speedX * move.projectile.lifeFrames;
    return {
      minX: 0,
      maxX: Math.max(120, reach - 24),
      maxY: Math.max(26, move.projectile.depthY - 4),
      requiresFacing: true,
    };
  }
  if (move.phaseThrough) {
    return {
      minX: 60,
      maxX: 520,
      maxY: 64,
      requiresFacing: false,
    };
  }
  if (move.starBurstSpec) {
    return {
      minX: 0,
      maxX: 460,
      maxY: 36,
      requiresFacing: true,
    };
  }
  if (move.selfEnergyOnCast) {
    return {
      minX: 0,
      maxX: 520,
      maxY: 160,
      requiresFacing: false,
    };
  }
  if (move.starMeteorSpec) {
    return {
      minX: 0,
      maxX: move.starMeteorSpec.maxRangeX,
      maxY: 160,
      requiresFacing: false,
    };
  }
  if (move.shadowAutoAimSpec) {
    return {
      minX: 0,
      maxX: 520,
      maxY: 160,
      requiresFacing: false,
    };
  }
  if (move.shadowSkyDropSpec) {
    return {
      minX: 0,
      maxX: move.shadowSkyDropSpec.maxRangeX,
      maxY: move.shadowSkyDropSpec.maxRangeY,
      requiresFacing: false,
    };
  }
  if (move.shadowOrbitFiveSpec) {
    return {
      minX: 0,
      maxX: 480,
      maxY: 150,
      requiresFacing: false,
    };
  }
  if (move.shadowWaveSpec) {
    return {
      minX: 0,
      maxX: move.shadowWaveSpec.radiusX,
      maxY: move.shadowWaveSpec.radiusY,
      requiresFacing: false,
    };
  }
  if (move.shadowStaffBuffSpec) {
    return {
      minX: 0,
      maxX: 1200,
      maxY: 320,
      requiresFacing: false,
    };
  }
  if (move.shadowCrossPierceSpec) {
    return {
      minX: 0,
      maxX: move.shadowCrossPierceSpec.maxRangeX,
      maxY: 220,
      requiresFacing: false,
    };
  }
  if (move.shadowSpiralBurstSpec) {
    return {
      minX: 0,
      maxX: move.shadowSpiralBurstSpec.maxRadiusX,
      maxY: move.shadowSpiralBurstSpec.maxRadiusY,
      requiresFacing: false,
    };
  }
  if (move.starOrbitSpec) {
    return {
      minX: 0,
      maxX: 340,
      maxY: 110,
      requiresFacing: false,
    };
  }
  if (move.catHeadRainSpec) {
    return {
      minX: 0,
      maxX: 1100,
      maxY: 260,
      requiresFacing: false,
    };
  }
  if (move.spatialXSlashSpec) {
    return {
      minX: 40,
      maxX: move.spatialXSlashSpec.offsetX + 100,
      maxY: 56,
      requiresFacing: true,
    };
  }
  if (move.spatialOctaSpec) {
    return {
      minX: 0,
      maxX: move.spatialOctaSpec.radiusX - 15,
      maxY: 110,
      requiresFacing: false,
    };
  }
  if (move.spatialRapidSpec) {
    return {
      minX: 40,
      maxX: 540,
      maxY: 48,
      requiresFacing: true,
    };
  }
  if (move.spatialConvergeSpec) {
    return {
      minX: 0,
      maxX: 1150,
      maxY: 260,
      requiresFacing: false,
    };
  }
  if (move.bounceSlamSpec) {
    return {
      minX: 0,
      maxX: 340,
      maxY: 110,
      requiresFacing: false,
    };
  }
  if (move.wallRicochetSpec) {
    return {
      minX: 0,
      maxX: 980,
      maxY: 240,
      requiresFacing: false,
    };
  }
  if (move.catSplitBurstSpec) {
    return {
      minX: 0,
      maxX: 1150,
      maxY: 260,
      requiresFacing: false,
    };
  }
  if (move.summonSpec) {
    return {
      minX: 80,
      maxX: move.summonSpec.rangeX + 90,
      maxY: 90,
      requiresFacing: false,
    };
  }
  // 自身周围全向判定（如北笙 S2、恬溪 5A、恬溪 S3）
  const isCenteredAoe = move.hitboxOffsetX < -20 && move.hitboxW + move.hitboxOffsetX > 20;
  if (isCenteredAoe) {
    return {
      minX: 0,
      maxX: Math.max(60, move.hitboxW * 0.5 - 8),
      maxY: Math.max(30, move.depthY - 6),
      requiresFacing: false,
    };
  }
  return {
    minX: Math.max(0, move.hitboxOffsetX - 18),
    maxX: Math.max(70, move.hitboxOffsetX + move.hitboxW - 10),
    maxY: Math.max(24, move.depthY - 6),
    requiresFacing: true,
  };
}

/**
 * 判断以当前站位和朝向释放某招式是否真的能命中敌人
 */
function canMoveHitTarget(
  ai: Fighter,
  target: Fighter,
  move: SkillMove,
  allowTurnOnCast: boolean,
): boolean {
  const dx = target.x - ai.x;
  const absX = Math.abs(dx);
  const absY = Math.abs(target.y - ai.y);
  const range = getMoveEffectiveRange(move);

  if (absY > range.maxY) return false;
  if (absX < range.minX || absX > range.maxX) return false;

  if (range.requiresFacing && !allowTurnOnCast) {
    const dirToTarget = dx >= 0 ? 1 : -1;
    if (ai.facing !== dirToTarget) return false;
  }
  return true;
}

/**
 * 预测下一步按普攻将会打出的段数
 */
function getNextBasicSkillId(ai: Fighter): SkillId {
  if (ai.state === 'attack' && ai.currentSkill) {
    const cur = getFighterMove(ai, ai.currentSkill);
    if (cur.nextCombo) return cur.nextCombo;
  }
  if (ai.perfectGuardWindowFrames > 0) {
    const idx = Math.max(0, Math.min(BASIC_COMBO_ORDER.length - 1, ai.config.perfectGuardComboStep - 1));
    return BASIC_COMBO_ORDER[idx];
  }
  if (ai.basicComboResetTimer > 0 && ai.nextBasicComboIndex > 0) {
    const idx = Math.max(0, Math.min(BASIC_COMBO_ORDER.length - 1, ai.nextBasicComboIndex));
    return BASIC_COMBO_ORDER[idx];
  }
  return 'atk1';
}

/**
 * 通用稳定战斗 AI（支持 1P/2P 人机对战与斗蛐蛐观战）：
 * - 严格检查自身朝向、X 轴射程与 Y 轴厚度，打不到或背对敌人时绝不瞎挥，先转身/对齐
 * - 格挡与走位均带迟滞与持续时间承诺，彻底消除高频抽搐与墙角鬼畜
 * - 支持北笙 2A 奶射线按住引导与远程/近战形态动态切换
 */
export function computeAiInput(state: GameState, playerId: PlayerId = 1): InputFrame {
  const input = createEmptyInput();
  if (state.winner !== null) return input;

  const enemyId: PlayerId = playerId === 0 ? 1 : 0;
  const ai = state.fighters[playerId];
  const target = state.fighters[enemyId];
  const mem = getMemory(playerId, state.frame);
  const f = state.frame + playerId * 11;
  const diff = getDifficultyProfile(state.difficulty);

  // 0. 领域对抗期间：按难度与剩余能量主动点按领域键注能拔河（仅在上升沿脉冲触发）
  if (state.domainClash) {
    const clash = state.domainClash;
    const totalEn = ai.energy + ai.bonusEnergy;
    if (clash.phase === 'active' && totalEn >= 1) {
      const mySpent = clash.spentEnergy[playerId];
      const oppSpent = clash.spentEnergy[enemyId];
      const desiredLead =
        state.difficulty === 'reverser' ? 2 : state.difficulty === 'insider' ? 1 : 0;
      const maxBudget =
        state.difficulty === 'reverser' ? 12 : state.difficulty === 'insider' ? 7 : 4;
      const tapInterval =
        state.difficulty === 'reverser' ? 10 : state.difficulty === 'insider' ? 16 : 26;
      const urgentCatchup = clash.remainingFrames <= 42 && mySpent <= oppSpent;
      const wantMore =
        mySpent < maxBudget &&
        (mySpent < oppSpent + desiredLead || urgentCatchup || (mySpent === 0 && clash.remainingFrames < 155));
      if (wantMore && f % (urgentCatchup ? Math.max(6, Math.floor(tapInterval * 0.6)) : tapInterval) === 0) {
        input.domain = true;
      }
    }
    return input;
  }
  // 按三档难度动态调整 AI 决策周期：初心者更慢更宽容，逆转者更果断高压
  const attackMod = Math.max(3, Math.round(7 * diff.aiAttackIntervalScale));
  const comboMod = Math.max(2, Math.round(4 * diff.aiAttackIntervalScale));
  const guardMod = Math.max(2, Math.round(5 / Math.max(0.3, diff.aiGuardChanceScale)));
  const skill1Mod = Math.max(10, Math.round(26 / diff.aiSkillAggressionScale));
  const skill2Mod = Math.max(12, Math.round(32 / diff.aiSkillAggressionScale));
  const skill3Mod = Math.max(6, Math.round(14 / diff.aiSkillAggressionScale));

  const dx = target.x - ai.x;
  const dy = target.y - ai.y;
  const absX = Math.abs(dx);
  const absY = Math.abs(dy);
  const dirToTarget: -1 | 1 = dx >= 0 ? 1 : -1;
  const isFacingTarget = ai.facing === dirToTarget;

  // 判定当前 AI 是否处于远程形态（恬溪常态、北笙、朝凪猫猫、琴吹未月）
  const isRangedStyle =
    (ai.config.visualStyle === 'tianxi' && ai.formFrames <= 0) ||
    ai.config.visualStyle === 'beisheng' ||
    ai.config.visualStyle === 'maomao' ||
    ai.config.visualStyle === 'weiyue';

  const s1Move = getFighterMove(ai, 'skill1');
  const s2Move = getFighterMove(ai, 'skill2');
  const s3Move = getFighterMove(ai, 'skill3');

  // 提前检测正面来袭威胁（直接无视恬溪召唤物等无僵直低伤小音波，避免 AI 对召唤物傻傻举盾）
  const incomingProj = state.projectiles.some((p) => {
    if (p.owner !== enemyId) return false;
    const pMove = getFighterMove(target, p.skillId);
    if (pMove.summonSpec || (pMove.noStun && pMove.damage <= 15)) return false;
    return (
      Math.abs(p.y - ai.y) < 52 &&
      Math.abs(p.x - ai.x) < 175 &&
      (ai.x - p.x) * p.facing > -10
    );
  });
  const enemyThreatClose =
    target.state === 'attack' &&
    target.currentSkill !== null &&
    (() => {
      const tMove = getFighterMove(target, target.currentSkill);
      if (tMove.summonSpec || (tMove.noStun && tMove.damage <= 15)) return false;
      return canMoveHitTarget(target, ai, tMove, false);
    })();

  // 0. 正在按住引导招式（如北笙 2A 奶射线）：根据局势决定继续扫射还是立刻松手变招
  if (ai.state === 'attack' && ai.currentSkill) {
    const curMove = getFighterMove(ai, ai.currentSkill);
    if (curMove.holdChannel) {
      const stillInBeam = canMoveHitTarget(ai, target, curMove, false);
      const enemyGuarding = target.state === 'guard';
      const dangerNear = incomingProj || enemyThreatClose || absX < 135;
      const readyBigSkill =
        (ai.energy >= s3Move.energyCost && ai.cooldowns.skill3 === 0) ||
        (ai.energy >= s1Move.energyCost && ai.cooldowns.skill1 === 0 && ai.stateFrame >= 28);
      // 刚滋过一次 2A 后短时间内不再久留；正常最多引导 0.6~0.75 秒就主动收招衔接后续连段/走位
      const recentlyChanneled = state.frame - mem.lastChannelEndFrame < 95;
      const maxDesiredHold = recentlyChanneled ? curMove.holdChannel.minFrames + 2 : 36 + (f % 10);

      if (
        stillInBeam &&
        !enemyGuarding &&
        !dangerNear &&
        !readyBigSkill &&
        ai.stateFrame < maxDesiredHold
      ) {
        input.attack = true;
      } else {
        mem.lastChannelEndFrame = state.frame;
      }
      return input;
    }
  }

  // 1.5 琴吹 未夜专属 AI：威胁来袭优先 2 技强化招架、有子弹时中远距点射/连段穿插、8 能上膛、偶发 1 技跨态连段
  if (ai.config.visualStyle === 'miya') {
    const totalEnergy = ai.energy + ai.bonusEnergy;
    // 面临敌方攻击或飞行道具时尝试 2 技强化招架
    if (
      (enemyThreatClose || incomingProj) &&
      (ai.state === 'idle' || ai.state === 'move' || ai.state === 'guard') &&
      totalEnergy >= s2Move.energyCost &&
      ai.cooldowns.skill2 === 0 &&
      f % 5 === 0
    ) {
      input.moveX = dirToTarget;
      input.skill2 = true;
      return input;
    }
    // 有子弹时：中距离对齐后穿插 M45A1 点射
    if (
      ai.ammoCount > 0 &&
      ai.gunShotCooldownFrames === 0 &&
      absY <= 36 &&
      absX >= 95 &&
      absX <= 520 &&
      isFacingTarget &&
      (ai.state === 'idle' || ai.state === 'move' || (ai.state === 'attack' && ai.currentSkill?.startsWith('atk'))) &&
      f % 14 === 0
    ) {
      input.skill3 = true;
      return input;
    }
    // 无子弹且能量 >= 8、安全距离时上膛
    if (
      ai.ammoCount === 0 &&
      totalEnergy >= s3Move.energyCost &&
      ai.cooldowns.skill3 === 0 &&
      (ai.state === 'idle' || ai.state === 'move') &&
      absX >= 140 &&
      !enemyThreatClose &&
      !incomingProj &&
      f % 16 === 0
    ) {
      input.skill3 = true;
      return input;
    }
    // 普攻连段取消窗内偶发 1 技能切正反手打混连
    if (
      ai.state === 'attack' &&
      ai.currentSkill &&
      (ai.currentSkill === 'atk1' || ai.currentSkill === 'atk2' || ai.currentSkill === 'atk3') &&
      ai.cooldowns.skill1 === 0 &&
      f % 29 === 0
    ) {
      const curM = getFighterMove(ai, ai.currentSkill);
      if (ai.stateFrame >= curM.cancelStart) {
        input.skill1 = true;
        return input;
      }
    }
  }

  // 1. 僵直或击飞时：入局者/逆转者择机交「替身脱身」或受击反制 2 技；初心者不交替身
  if (
    diff.aiCanUseSubstitution &&
    (ai.state === 'hitstun' || ai.state === 'launched' || ai.state === 'knockdown') &&
    ai.substitutionCooldownFrames === 0 &&
    !ai.isBoss &&
    target.comboCount >= (diff.id === 'reverser' ? 2 : 3) &&
    f % (diff.id === 'reverser' ? 5 : 11) === 0
  ) {
    input.dash = true;
    return input;
  }

  const s2AllowedStates = ai.config.skillUsableInStates.skill2 ?? s2Move.usableInStates;
  if (
    (ai.state === 'hitstun' || ai.state === 'launched') &&
    s2AllowedStates?.includes(ai.state) &&
    ai.energy >= s2Move.energyCost &&
    ai.cooldowns.skill2 === 0 &&
    target.comboCount >= 2 &&
    f % Math.max(4, Math.round(8 / diff.aiSkillAggressionScale)) === 0
  ) {
    input.moveX = dirToTarget;
    input.skill2 = true;
    return input;
  }

  // 空中态主动衔接空中普攻或顺势落地
  if (ai.state === 'jump') {
    if (!ai.airAttackUsed && absX < 130 && absY < 60 && ai.z < 115 && f % 3 === 0) {
      input.moveX = dirToTarget;
      input.attack = true;
    } else {
      input.moveX = dirToTarget;
    }
    return input;
  }

  // 受击、倒地、破防期间不输出多余走位
  if (
    ai.state === 'hitstun' ||
    ai.state === 'launched' ||
    ai.state === 'knockdown' ||
    ai.state === 'wakeup' ||
    ai.state === 'guardBreak' ||
    ai.state === 'ko'
  ) {
    return input;
  }

  // 2. 完美格挡反击窗口：确认能打中对手时立刻反击
  if (ai.perfectGuardWindowFrames > 0) {
    const nextAtk = getFighterMove(ai, getNextBasicSkillId(ai));
    if (canMoveHitTarget(ai, target, nextAtk, true)) {
      input.moveX = dirToTarget;
      input.attack = true;
      return input;
    }
  }

  // 3. 持续格挡承诺（避免每帧反复开关格挡导致抽搐；无格挡角色跳过）
  const canAiGuard = !ai.config.cannotGuard && ai.maxGuardGauge > 0;
  if (canAiGuard && state.frame < mem.guardHoldUntil && ai.guardCooldownFrames === 0 && ai.guardGauge > 18) {
    if (!isFacingTarget) {
      // 背对敌人时先转身再格挡
      input.moveX = dirToTarget;
      return input;
    }
    input.guard = true;
    return input;
  }

  // 检测到真实正面威胁（敌方飞行道具飞向自己，或对手正面向自己出招且在射程内）时稳定举盾或跳跃/闪避
  if (
    (incomingProj || enemyThreatClose) &&
    ai.state !== 'attack' &&
    f % guardMod === 0
  ) {
    // 无法格挡的角色（如芸香）：遇到威胁优先瞬步/跳跃躲避
    if (!canAiGuard) {
      if (ai.dashCooldownFrames === 0) {
        input.moveX = incomingProj ? dirToTarget : (-dirToTarget as -1 | 1);
        input.dash = true;
        return input;
      }
      if (ai.z <= 1) {
        input.moveX = dirToTarget;
        input.jump = true;
        return input;
      }
    }
    // 入局者/逆转者偶尔用跳跃越过低空飞行道具并反打
    if (diff.aiCanAirEvade && incomingProj && ai.z <= 1 && f % 19 === 0) {
      input.moveX = dirToTarget;
      input.jump = true;
      return input;
    }
    if (canAiGuard && ai.guardCooldownFrames === 0 && ai.guardGauge > 26) {
      if (!isFacingTarget) {
        input.moveX = dirToTarget;
        return input;
      }
      mem.guardHoldUntil = state.frame + (diff.id === 'reverser' ? 16 : 12);
      input.guard = true;
      if (incomingProj && ai.dashCooldownFrames === 0 && f % 20 === 0) {
        input.moveX = dirToTarget;
        input.dash = true;
      }
      return input;
    }
  }

  // 4. 正在打连段时：只在取消窗口到达后、且下一段真的能打中敌人的情况下衔接（受难度连段欲望影响）
  if (ai.state === 'attack' && ai.currentSkill) {
    const curMove = getFighterMove(ai, ai.currentSkill);
    if (ai.stateFrame >= curMove.cancelStart && curMove.nextCombo) {
      const nextIdx = BASIC_COMBO_ORDER.indexOf(curMove.nextCombo);
      const maxBasic =
        ai.weakenedFrames > 0 && ai.config.domainSkill
          ? ai.config.domainSkill.maxBasicComboWhenWeakened
          : BASIC_COMBO_ORDER.length;
      if (nextIdx >= 0 && nextIdx < maxBasic) {
        const nextMove = getFighterMove(ai, curMove.nextCombo);
        const allowFollowup = ((f * 17) % 100) / 100 < diff.aiComboFollowupChance;
        const canHitNext =
          nextMove.leafVolleySpec !== undefined
            ? absX < 340 && absY < 68
            : canMoveHitTarget(ai, target, nextMove, true);
        if (allowFollowup && canHitNext && f % comboMod === 0) {
          input.moveX = dirToTarget;
          input.attack = true;
        }
      }
    }
    return input;
  }

  // 4.5 独立领域技（0 能量消耗 + 初始冷却；若对手已开领域且己方有能量，优先反开触发领域对抗）
  if (
    ai.config.domainSkill &&
    ai.domainFrames === 0 &&
    ai.weakenedFrames === 0 &&
    ai.domainCooldownFrames === 0 &&
    ai.energy + ai.bonusEnergy >= ai.config.domainSkill.energyCost
  ) {
    const oppDomainActive = target.domainFrames > 0 && Boolean(target.config.domainSkill);
    const shouldCounterClash = oppDomainActive && ai.energy + ai.bonusEnergy >= 2 && f % 14 === 0;
    const shouldNormalOpen =
      !oppDomainActive &&
      absX < 620 &&
      f % Math.max(18, Math.round(38 / diff.aiSkillAggressionScale)) === 0;
    if (shouldCounterClash || shouldNormalOpen) {
      input.domain = true;
      return input;
    }
  }

  // 5. 释放 3 技能大招（虚弱期禁技）
  if (
    ai.weakenedFrames === 0 &&
    ai.energy >= s3Move.energyCost &&
    ai.cooldowns.skill3 === 0 &&
    f % skill3Mod === 0
  ) {
    const canCastS3 = s3Move.activateFormFrames
      ? absX < 460
      : s3Move.ancientTreeSpec
        ? !state.summons.some((s) => s.owner === ai.id && s.kind === 'ancient_tree')
        : canMoveHitTarget(ai, target, s3Move, true);
    if (canCastS3) {
      if (!isFacingTarget && !s3Move.activateFormFrames && !s3Move.ancientTreeSpec) {
        input.moveX = dirToTarget;
        return input;
      }
      input.moveX = dirToTarget;
      input.skill3 = true;
      return input;
    }
  }

  // 6. 释放 1 技能（虚弱期禁技）
  if (
    ai.weakenedFrames === 0 &&
    ai.energy >= s1Move.energyCost &&
    ai.cooldowns.skill1 === 0 &&
    (s1Move.rootSpikeSpec ? target.state !== 'ko' : canMoveHitTarget(ai, target, s1Move, true)) &&
    f % skill1Mod === 0
  ) {
    if (!isFacingTarget && !s1Move.summonSpec && !s1Move.rootSpikeSpec) {
      input.moveX = dirToTarget;
      return input;
    }
    input.moveX = dirToTarget;
    input.skill1 = true;
    return input;
  }

  // 7. 释放 2 技能（虚弱期禁技；绘绘骷治疗技仅在血量 < 72% 且距离较安全时施放）
  if (
    ai.weakenedFrames === 0 &&
    ai.energy >= s2Move.energyCost &&
    ai.cooldowns.skill2 === 0 &&
    (s2Move.healChannelSpec
      ? ai.hp < ai.maxHp * 0.72 && absX > 170 && !enemyThreatClose && !incomingProj
      : canMoveHitTarget(ai, target, s2Move, true)) &&
    f % skill2Mod === 0
  ) {
    input.moveX = dirToTarget;
    input.skill2 = true;
    return input;
  }

  // 8. 普攻起手：严格检查下一段普攻在当前距离与 Y 轴是否真的能打中，且背对敌人时先转身
  // 若下一段是站桩引导 2A，当对手正在举盾、贴脸逼近或刚释放过 2A 时，先走位/变招而不无脑复读 2A
  const nextBasicMove = getFighterMove(ai, getNextBasicSkillId(ai));
  const avoidChannelNow =
    Boolean(nextBasicMove.holdChannel) &&
    (target.state === 'guard' ||
      absX < 145 ||
      incomingProj ||
      enemyThreatClose ||
      state.frame - mem.lastChannelEndFrame < 95);

  if (!avoidChannelNow && canMoveHitTarget(ai, target, nextBasicMove, true)) {
    if (!isFacingTarget && nextBasicMove.hitboxOffsetX >= -20) {
      input.moveX = dirToTarget;
      return input;
    }
    if (f % attackMod === 0) {
      input.moveX = dirToTarget;
      input.attack = true;
      return input;
    }
  }

  // 9. 稳定走位（带 Y 轴迟滞 + 墙角防卡死 + 意图保持，彻底杜绝抽搐）
  if (absY > 34) {
    mem.aligningY = true;
  } else if (absY < 14) {
    mem.aligningY = false;
  }

  if (mem.aligningY) {
    input.moveY = dy > 0 ? 1 : -1;
  }

  const nearLeftWall = ai.x < ARENA_MIN_X + 95;
  const nearRightWall = ai.x > ARENA_MAX_X - 95;
  const retreatDir: -1 | 1 = dx >= 0 ? -1 : 1;
  const blockedFromRetreat =
    (retreatDir === -1 && nearLeftWall) || (retreatDir === 1 && nearRightWall);

  const desiredMaxDist = isRangedStyle ? 300 : 108;
  const desiredMinDist = isRangedStyle ? 170 : 72;

  // 贴得太近时立刻中断前进意图，防止双方互相撞在一起
  if (absX < 74 && mem.intent === 'approach') {
    mem.intentUntil = 0;
  }

  if (state.frame >= mem.intentUntil) {
    mem.intentUntil = state.frame + 18 + (f % 10);
    if (absX > desiredMaxDist) {
      mem.intent = 'approach';
    } else if (absX < desiredMinDist && !blockedFromRetreat) {
      mem.intent = 'retreat';
    } else if (absX < desiredMinDist && blockedFromRetreat) {
      // 靠墙退无可退时不再往墙里抽搐，改为上下绕行脱身
      mem.intent = ai.y > 510 ? 'strafeUp' : 'strafeDown';
    } else {
      mem.intent = 'hold';
    }
  }

  if (mem.intent === 'approach' && absX > 76) {
    input.moveX = dirToTarget;
    // 距离过远且有富余能量时偶尔瞬步拉近
    if (absX > desiredMaxDist + 220 && ai.energy >= 4 && ai.dashCooldownFrames === 0 && f % 60 === 0) {
      input.dash = true;
    }
  } else if (mem.intent === 'retreat') {
    if (!blockedFromRetreat) {
      input.moveX = retreatDir;
    }
  } else if (mem.intent === 'strafeUp') {
    input.moveY = -1;
    if (!isFacingTarget) input.moveX = dirToTarget;
  } else if (mem.intent === 'strafeDown') {
    input.moveY = 1;
    if (!isFacingTarget) input.moveX = dirToTarget;
  } else if (!isFacingTarget && absX > 18) {
    // 原地立回时确保始终面朝敌人
    input.moveX = dirToTarget;
  }

  return input;
}
