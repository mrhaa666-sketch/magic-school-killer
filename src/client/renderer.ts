import { BUFF_REGISTRY } from '../shared/buffs';
import {
  getActiveHitbox,
  getFighterHurtbox,
  getProjectileHitbox,
} from '../shared/collision';
import {
  ARENA_MAX_X,
  ARENA_MAX_Y,
  ARENA_MIN_X,
  ARENA_MIN_Y,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '../shared/constants';
import type { Box3D, EffectEvent, Fighter, GameState, Projectile, WarningZone } from '../shared/types';
import { drawHud } from './hud';
import { getFighterMove } from '../shared/skills';
import {
  clearParticles,
  drawParticles,
  emitCharge,
  emitChenBladeWaveBurst,
  emitChenBladeWaveTrail,
  emitChenClawCharge,
  emitChenClawDash,
  emitChenClawSlam,
  emitChenClawSwipe,
  emitChenClawsDissolve,
  emitChenClawsReform,
  emitChenDomainAmbient,
  emitChenDomainClawStrike,
  emitChenDomainOpen,
  emitChenGrabLock,
  emitChenGuardMelee,
  emitChenGuardRanged,
  emitChenSwordPrep,
  emitChenSwordSlash,
  emitChenWeakenedWisp,
  emitDomainClashInjectPulse,
  emitDomainClashRiftSparks,
  emitDomainClashShatter,
  emitGumiDomainAmbient,
  emitGumiDomainBurst,
  emitGumiHeavySlash,
  emitGumiSpatialCut,
  emitGumiSpatialTrail,
  emitGumiSwordDragSparks,
  emitHuihuikuAncientTreeAmbient,
  emitHuihuikuGuardLeaves,
  emitHuihuikuHealPulse,
  emitHuihuikuLeafBurst,
  emitHuihuikuLeafFan,
  emitHuihuikuLeafOrbTrail,
  emitHuihuikuRootSpike,
  emitHuihuikuSwordSlash,
  emitHuihuikuThrust,
  emitHuihuikuVineArmorBreak,
  emitHuihuikuWhip,
  emitMaomaoBreath,
  emitMaomaoCharge,
  emitMaomaoDomainAmbient,
  emitMaomaoMeteorImpact,
  emitMaomaoNebulaBurst,
  emitMaomaoStarShatter,
  emitMaomaoStarTrail,
  emitMiyaBladeSlash,
  emitMiyaBonusEnergyAmbient,
  emitMiyaBonusEnergyGain,
  emitMiyaBulletImpact,
  emitMiyaBulletTrail,
  emitMiyaCloakWind,
  emitMiyaCrossBurst,
  emitMiyaGroundShock,
  emitMiyaGunReload,
  emitMiyaGunShot,
  emitMiyaHitSparks,
  emitMiyaKnifeTrail,
  emitMiyaKnifeTurn,
  emitMiyaParryAura,
  emitMiyaParryBurst,
  emitMiyaParryWhiff,
  emitMiyaStanceSwitch,
  emitMiyaThrust,
  emitShieldShatter,
  emitShock,
  emitSplat,
  emitSpray,
  emitTianxiBomb,
  emitTianxiPhaseDash,
  emitTianxiPillar,
  emitTianxiReflect,
  emitTianxiRingWave,
  emitTianxiSonicBurst,
  emitYunxiangDashTrail,
  emitYunxiangEnergyProc,
  emitYunxiangExplosion,
  emitYunxiangRicochetTrail,
  emitYunxiangRollDust,
  emitYunxiangSlamBurst,
  emitYunxiangWallBounce,
  emitWeiyueBladeTrail,
  emitWeiyueCorrodeAura,
  emitWeiyueCrossPierce,
  emitWeiyueDomainAmbient,
  emitWeiyueShadowMist,
  emitWeiyueSkyDrop,
  emitWeiyueSpiralErupt,
  emitWeiyueSpiralPool,
  emitWeiyueStaffAura,
  emitWeiyueTentacleStrike,
  emitWeiyueWaveBurst,
  emitTianxiSummonSpawn,
  emitTianxiSwordAura,
  emitTianxiSwordSlash,
  emitTianxiTrail,
  emitTianxiTransformBurst,
  emitTrail,
  emitWaveSplash,
  updateParticles,
} from './particles';
import { drawComicMilkBottle, drawProceduralFighter } from './rigRenderer';

// ───────────── 北笙粒子驱动（从 GameState 推导，每个游戏帧只发射/更新一次）─────────────
let lastParticleFrame = -1;

let lastYunxiangParticleFrame = -1;
const yunxiangSeenEffects = new Set<number>();

let lastWeiyueParticleFrame = -1;
const weiyueSeenEffects = new Set<number>();

function stepWeiyueParticles(state: GameState): void {
  if (state.frame === lastWeiyueParticleFrame) return;
  if (state.frame < lastWeiyueParticleFrame) {
    weiyueSeenEffects.clear();
  }
  lastWeiyueParticleFrame = state.frame;

  let anyWeiyueDomain = false;
  for (const f of state.fighters) {
    // 任意目标身上带「影蚀」debuff：持续缠绕暗紫影蚀碎雾
    if (f.state !== 'ko' && state.frame % 4 === 0 && f.buffs.some((b) => b.id === 'shadow_corrode')) {
      emitWeiyueCorrodeAura(f.x, f.y - f.z);
    }
    if (f.config.visualStyle !== 'weiyue') continue;
    if (f.domainFrames > 0) anyWeiyueDomain = true;

    // 影法杖激活 10s 期间：法杖顶端暗月飘尘
    if (f.buffs.some((b) => b.id === 'shadow_staff') && state.frame % 3 === 0) {
      emitWeiyueStaffAura(f.x + f.facing * 26, f.y - f.z - 94, false);
    }
    // 移动/攻击时风衣边缘偶发极淡墨丝
    if ((f.state === 'move' || f.state === 'attack') && state.frame % 5 === 0) {
      emitWeiyueShadowMist(f.x - f.facing * 12, f.y - f.z - 36, f.facing, false, 1);
    }
  }

  if (anyWeiyueDomain && state.frame % 3 === 0) {
    emitWeiyueDomainAmbient(STAGE_WIDTH, STAGE_HEIGHT);
  }

  // 黑影弹幕拖尾（影法杖追踪期拖出亮紫尾焰）
  for (const p of state.projectiles) {
    if (p.visual === 'shadow_mist' || p.visual === 'shadow_orbit') {
      if (state.frame % 2 === 0) {
        emitWeiyueShadowMist(p.x, p.y - p.z, p.facing, Boolean(p.isShadowHoming), p.isShadowHoming ? 3 : 2);
      }
    } else if (p.visual === 'shadow_blade') {
      emitWeiyueBladeTrail(p.x, p.y - p.z, p.facing, Boolean(p.isShadowHoming));
    }
  }

  // 3 技螺旋黑影池蔓延气泡
  for (const pool of state.shadowPools) {
    if (state.frame % 2 === 0) {
      const prog = 1 - pool.remainingFrames / Math.max(1, pool.maxFrames);
      emitWeiyueSpiralPool(pool.x, pool.y, pool.currentRadiusX, pool.currentRadiusY, prog);
    }
  }

  // 一次性特效粒子爆发
  for (const e of state.effects) {
    if (weiyueSeenEffects.has(e.id)) continue;
    if (e.kind === 'shadowMistBurst') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueShadowMist(e.x, e.y - e.z, e.facing ?? 1, true, 12);
    } else if (e.kind === 'shadowSkyDrop') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueSkyDrop(e.x, e.y, e.facing ?? 1);
    } else if (e.kind === 'shadowWaveBurst') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueWaveBurst(e.x, e.y - e.z);
    } else if (e.kind === 'shadowStaffSummon') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueStaffAura(e.x, e.y - e.z, true);
    } else if (e.kind === 'shadowCrossPierce') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueCrossPierce(e.x, e.y);
    } else if (e.kind === 'shadowSpiralErupt') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueSpiralErupt(e.x, e.y);
    } else if (e.kind === 'shadowTentaclePierce') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueTentacleStrike(e.x, e.y, false);
    } else if (e.kind === 'shadowTentacleSlap') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueTentacleStrike(e.x, e.y, true);
    } else if (e.kind === 'shadowDomainBurst') {
      weiyueSeenEffects.add(e.id);
      emitWeiyueWaveBurst(e.x, e.y - e.z);
    }
  }
  if (weiyueSeenEffects.size > 200) weiyueSeenEffects.clear();
}

function stepYunxiangParticles(state: GameState): void {
  if (state.frame === lastYunxiangParticleFrame) return;
  if (state.frame < lastYunxiangParticleFrame) {
    yunxiangSeenEffects.clear();
  }
  lastYunxiangParticleFrame = state.frame;

  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'yunxiang') continue;
    if (f.state === 'ko' || f.catHiddenFrames > 0) continue;

    const screenY = f.y - f.z;
    const speed = Math.hypot(f.vx, f.vy);

    // 翻滚移动：滚地尘土 + 漂浮棕色猫毛
    if ((f.state === 'move' || f.dashFrames > 0) && speed > 1.2 && state.frame % 3 === 0) {
      emitYunxiangRollDust(f.x, f.y, f.vx >= 0 ? 1 : -1);
    }

    // 触发 50% 概率回能：头顶金色星芒+粉肉垫爆发
    if (f.catEnergyProcFrame === state.frame) {
      emitYunxiangEnergyProc(f.x, screenY - 56);
    }

    if (f.state === 'attack' && f.currentSkill) {
      if (f.currentSkill.startsWith('atk') || f.currentSkill === 'airAtk') {
        if (f.stateFrame >= 2 && f.stateFrame <= 13 && f.stateFrame % 2 === 0) {
          emitYunxiangDashTrail(f.x, screenY - 32, f.facing);
        }
      } else if (f.currentSkill === 'skill2' && f.catRicochetFrames > 0) {
        emitYunxiangRicochetTrail(
          f.x,
          screenY - 30,
          f.catRicochetVx,
          f.catRicochetVy,
          f.catRicochetBounces > 0,
        );
      }
    }
  }

  // 分裂猫球飞行微拖尾（按总量动态抽样，确保 40 只同屏时稳 60FPS）
  let catBallCount = 0;
  for (let i = 0; i < state.projectiles.length; i++) {
    if (state.projectiles[i].visual === 'cat_ball') catBallCount++;
  }
  const sampleMod = catBallCount > 24 ? 10 : catBallCount > 10 ? 6 : 3;
  for (let i = 0; i < state.projectiles.length; i++) {
    const p = state.projectiles[i];
    if (p.visual !== 'cat_ball') continue;
    if ((state.frame + p.id) % sampleMod === 0) {
      emitYunxiangRollDust(p.x, p.y - p.z * 0.65, p.vx >= 0 ? 1 : -1);
    }
  }

  // 一次性特效事件驱动粒子爆发
  for (const e of state.effects) {
    if (yunxiangSeenEffects.has(e.id)) continue;
    if (e.kind === 'catSlamWave') {
      yunxiangSeenEffects.add(e.id);
      emitYunxiangSlamBurst(e.x, e.y);
    } else if (e.kind === 'catWallBounce') {
      yunxiangSeenEffects.add(e.id);
      emitYunxiangWallBounce(e.x, e.y - e.z);
    } else if (e.kind === 'catExplosion') {
      yunxiangSeenEffects.add(e.id);
      emitYunxiangExplosion(e.x, e.y - e.z, e.maxLife >= 24);
    }
  }
  if (yunxiangSeenEffects.size > 160) yunxiangSeenEffects.clear();
}
const seenEffectIds = new Set<number>();
const prevBeishengProjectiles = new Map<number, { x: number; y: number; dir: number }>();

function stepBeishengParticles(state: GameState): void {
  if (state.frame === lastParticleFrame) return;
  if (state.frame < lastParticleFrame) {
    clearParticles();
    seenEffectIds.clear();
    prevBeishengProjectiles.clear();
  }
  lastParticleFrame = state.frame;
  updateParticles();

  const beishengIds = new Set<Fighter['id']>();
  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'beisheng') continue;
    beishengIds.add(f.id);
    if (f.state !== 'attack' || !f.currentSkill) continue;
    const move = getFighterMove(f, f.currentSkill);
    const sf = f.stateFrame;
    const dir = f.facing;
    const baseY = f.y - f.z;

    if (f.currentSkill === 'atk2' && sf >= move.activeStart && sf <= move.activeEnd) {
      emitSpray(f.x + dir * 64, baseY - 96, dir, 640, 24, 5);
    } else if (f.currentSkill === 'atk3' && sf === move.activeStart) {
      emitShock(f.x + dir * 56, f.y, dir, true);
    } else if (f.currentSkill === 'atk4' && sf >= move.activeStart && sf <= move.activeEnd + 3) {
      emitSpray(f.x + dir * 94, baseY - 20, dir, 340, 36, 4);
      if (sf === move.activeStart) emitShock(f.x + dir * 94, f.y, dir);
    } else if (f.currentSkill === 'skill2' && sf >= move.activeStart && sf <= move.activeEnd + 5) {
      const p = (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 5);
      const r = 42 + p * 98;
      emitWaveSplash(f.x, baseY - 68, r, r * 0.48, 6);
      if (sf === move.activeStart) emitShock(f.x, f.y, dir);
    } else if (f.currentSkill === 'skill3') {
      const charge = move.chargeFrames ?? 30;
      if (sf < charge) {
        emitCharge(f.x + dir * 64, baseY - 98, sf / Math.max(1, charge));
      } else if (sf >= move.activeStart && sf <= move.activeEnd + 5) {
        emitSpray(f.x + dir * 70, baseY - 98, dir, 558, 120, 9);
      }
    }
  }

  // 奶泡弹 / 奶瓶炮 / 巨瓶 飞行尾迹；消失时在末位置溅开
  const alive = new Set<number>();
  for (const p of state.projectiles) {
    if (!beishengIds.has(p.owner)) continue;
    const py = p.y - p.z;
    alive.add(p.id);
    emitTrail(p.x, py, p.facing, p.skillId !== 'atk1');
    prevBeishengProjectiles.set(p.id, { x: p.x, y: py, dir: p.facing });
  }
  for (const [id, last] of prevBeishengProjectiles) {
    if (!alive.has(id)) {
      emitSplat(last.x, last.y, 14);
      prevBeishengProjectiles.delete(id);
    }
  }

  // 满层奶渍破盾：破防特效出现且场上有人奶渍满层
  const soaked = state.fighters.some((f) =>
    f.buffs.some((b) => b.id === 'milk_soak' && b.stacks >= 3),
  );
  for (const e of state.effects) {
    if (seenEffectIds.has(e.id)) continue;
    seenEffectIds.add(e.id);
    if (e.kind === 'guardBreakBurst' && soaked) {
      emitShieldShatter(e.x, e.y - e.z);
    }
  }
  if (seenEffectIds.size > 600) seenEffectIds.clear();
}

// ───────────── 朝凪猫猫专属粒子与星云轻闪驱动（独立隔离，不影响现有角色） ─────────────
let lastMaomaoParticleFrame = -1;
const seenMaomaoEffectIds = new Set<number>();
let maomaoScreenFlashAlpha = 0;
let maomaoScreenFlashColor = '#FEF08A';

function triggerMaomaoFlash(alpha: number, color = '#FEF08A'): void {
  if (alpha > maomaoScreenFlashAlpha) {
    maomaoScreenFlashAlpha = alpha;
    maomaoScreenFlashColor = color;
  }
}

function drawMaomaoScreenFlash(ctx: CanvasRenderingContext2D): void {
  if (maomaoScreenFlashAlpha <= 0.004) return;
  ctx.save();
  ctx.fillStyle = maomaoScreenFlashColor;
  ctx.globalAlpha = maomaoScreenFlashAlpha;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}

function stepMaomaoParticles(state: GameState): void {
  if (state.frame === lastMaomaoParticleFrame) return;
  if (state.frame < lastMaomaoParticleFrame) {
    seenMaomaoEffectIds.clear();
    maomaoScreenFlashAlpha = 0;
  }
  lastMaomaoParticleFrame = state.frame;

  if (maomaoScreenFlashAlpha > 0.004) {
    maomaoScreenFlashAlpha *= 0.8;
  } else {
    maomaoScreenFlashAlpha = 0;
  }

  const maomaoIds = new Set<Fighter['id']>();
  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'maomao') continue;
    maomaoIds.add(f.id);
    const rainbow = f.domainFrames > 0;
    const baseY = f.y - f.z;
    const dir = f.facing;
    const mouthX = f.x + dir * 18;
    const mouthY = baseY - 114;

    // 领域展开期间常驻五彩星尘漂浮
    if (rainbow && state.frame % 3 === 0) {
      emitMaomaoDomainAmbient(f.x, baseY);
    }

    // 巨猫吐星雨期间，屏幕左侧猫嘴持续喷出轻星火
    if (f.catHeadRainFrames > 0 && state.frame % 4 === 0) {
      emitMaomaoBreath(76, (ARENA_MIN_Y + ARENA_MAX_Y) * 0.5 - 30, 1, rainbow, false);
    }

    if (f.state !== 'attack' || !f.currentSkill) continue;
    const sf = f.stateFrame;
    const move = getFighterMove(f, f.currentSkill);

    if (f.currentSkill === 'atk1' && sf === 5) {
      emitMaomaoBreath(mouthX, mouthY, dir, rainbow, false);
    } else if (f.currentSkill === 'atk2' && (sf === 5 || sf === 9 || sf === 13)) {
      emitMaomaoBreath(mouthX, mouthY, dir, rainbow, false);
    } else if (f.currentSkill === 'atk3' && sf === 8) {
      emitMaomaoBreath(mouthX, mouthY, dir, rainbow, true);
    } else if (f.currentSkill === 'atk4' && sf >= 2 && sf <= (move.chargeFrames ?? 16)) {
      emitMaomaoCharge(mouthX, mouthY, sf / Math.max(1, move.chargeFrames ?? 16), rainbow);
    } else if (f.currentSkill === 'atk5') {
      if (sf >= 2 && sf < 10) {
        emitMaomaoCharge(mouthX, mouthY, sf / 10, rainbow);
      } else if (sf === 10) {
        emitMaomaoBreath(mouthX, mouthY, dir, rainbow, true);
        triggerMaomaoFlash(0.12, rainbow ? '#F472B6' : '#FEF08A');
      }
    } else if (f.currentSkill === 'airAtk' && sf === 6) {
      emitMaomaoBreath(mouthX, mouthY + 10, dir, rainbow, false);
    } else if (f.currentSkill === 'skill1' && (sf === 6 || sf === 13 || sf === 20)) {
      emitMaomaoStarShatter(f.x, baseY - 108, rainbow, 8);
    } else if (f.currentSkill === 'skill2' && sf === 8) {
      emitMaomaoStarShatter(f.x, baseY - 72, rainbow, 18);
      triggerMaomaoFlash(0.14, rainbow ? '#38BDF8' : '#FEF08A');
    } else if (f.currentSkill === 'skill3' && sf === 10) {
      emitMaomaoBreath(82, (ARENA_MIN_Y + ARENA_MAX_Y) * 0.5 - 30, 1, rainbow, true);
      triggerMaomaoFlash(0.16, rainbow ? '#C084FC' : '#FDE047');
    }
  }

  // 星星弹幕流光尾迹（主星每帧发；海量 50+ 环绕/弹幕雨/五角星按模采样，稳 60FPS）
  for (const p of state.projectiles) {
    if (!maomaoIds.has(p.owner)) continue;
    const py = p.y - p.z;
    const isBig = p.visual === 'star_large';
    const isDense =
      p.visual === 'star_orbit' || p.visual === 'star_rain' || p.visual === 'star_pentagram';
    if (isDense) {
      if ((p.id + state.frame) % 6 !== 0) continue;
    } else if (!isBig && (p.id + state.frame) % 2 !== 0) {
      continue;
    }
    emitMaomaoStarTrail(p.x, py, p.vx, p.vy ?? 0, Boolean(p.isRainbow), isBig);
  }

  // 响应猫猫专属破碎 / 流星砸地 / 领域展开特效事件
  for (const e of state.effects) {
    if (seenMaomaoEffectIds.has(e.id)) continue;
    seenMaomaoEffectIds.add(e.id);
    const rainbow = e.color !== '#FACC15' && e.color !== '#FEF08A' && e.color !== '#FDE047';
    if (e.kind === 'starShatter') {
      emitMaomaoStarShatter(e.x, e.y - e.z, rainbow, 14);
    } else if (e.kind === 'starMeteorImpact') {
      emitMaomaoMeteorImpact(e.x, e.y, rainbow);
      triggerMaomaoFlash(0.14, e.color);
    } else if (e.kind === 'nebulaBurst') {
      emitMaomaoNebulaBurst(e.x, e.y - e.z);
      triggerMaomaoFlash(0.28, '#F472B6');
    }
  }
  if (seenMaomaoEffectIds.size > 600) seenMaomaoEffectIds.clear();
}

// ───────────── 绘绘骷森系活木、飞叶与万叶古树粒子驱动（对标北笙水准，独立隔离）─────────────
let lastHuihuikuParticleFrame = -1;
const seenHuihuikuEffectIds = new Set<number>();

function stepHuihuikuParticles(state: GameState): void {
  if (state.frame === lastHuihuikuParticleFrame) return;
  if (state.frame < lastHuihuikuParticleFrame) {
    seenHuihuikuEffectIds.clear();
  }
  lastHuihuikuParticleFrame = state.frame;

  const huiIds = new Set<Fighter['id']>();
  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'huihuiku') continue;
    huiIds.add(f.id);
    const baseY = f.y - f.z;
    const dir = f.facing;

    if (f.state === 'guard' && state.frame % 9 === 0) {
      emitHuihuikuGuardLeaves(f.x, baseY - 58, dir);
    }

    if (f.state === 'attack' && f.currentSkill) {
      const sf = f.stateFrame;
      if (f.currentSkill === 'atk1' && sf === 5) {
        emitHuihuikuThrust(f.x + dir * 32, baseY - 62, dir);
      } else if (f.currentSkill === 'atk2' && (sf === 5 || sf === 8)) {
        emitHuihuikuWhip(f.x + dir * 24, baseY - 60, dir);
      } else if ((f.currentSkill === 'atk3' || f.currentSkill === 'airAtk') && sf === 6) {
        emitHuihuikuSwordSlash(f.x + dir * 26, baseY - 64, dir);
      } else if (f.currentSkill === 'atk4' && (sf === 6 || sf === 10 || sf === 14)) {
        emitHuihuikuLeafFan(f.x + dir * 40, baseY - 60, dir);
      } else if (f.currentSkill === 'atk5' && sf === 9) {
        emitHuihuikuLeafFan(f.x + dir * 42, baseY - 62, dir);
      } else if (f.currentSkill === 'skill1' && sf === 7) {
        emitHuihuikuRootSpike(f.x + dir * 26, f.y);
      } else if (f.currentSkill === 'skill2' && sf >= 6 && sf % 7 === 0) {
        emitHuihuikuHealPulse(f.x, f.y, sf % 14 === 0);
      } else if (f.currentSkill === 'skill3' && sf === 10) {
        emitHuihuikuRootSpike(f.x + dir * 22, f.y);
      }
    }
  }

  // 万叶古树树冠持续飘落鎏金光屑与翠绿嫩叶
  for (const s of state.summons) {
    if (s.kind === 'ancient_tree' && state.frame % 3 === 0) {
      emitHuihuikuAncientTreeAmbient(s.x, s.y);
    }
  }

  // 5A 落叶弹尾迹（飞叶弹幕数量多，仅 5A 落叶弹和 4A 扇叶发粒子尾迹，保 60FPS）
  for (const p of state.projectiles) {
    if (!huiIds.has(p.owner)) continue;
    const py = p.y - p.z;
    if (p.visual === 'leaf_orb') {
      emitHuihuikuLeafOrbTrail(p.x, py, p.facing);
    } else if (p.visual === 'leaf_fan' && (p.id + state.frame) % 2 === 0) {
      emitHuihuikuLeafOrbTrail(p.x, py, p.facing);
    }
  }

  // 响应绘绘骷专属事件
  for (const e of state.effects) {
    if (seenHuihuikuEffectIds.has(e.id)) continue;
    seenHuihuikuEffectIds.add(e.id);
    if (e.kind === 'rootSpikeBurst') {
      emitHuihuikuRootSpike(e.x, e.y);
    } else if (e.kind === 'leafBurst') {
      emitHuihuikuLeafBurst(e.x, e.y - e.z, e.maxLife >= 20);
    } else if (e.kind === 'vineArmorBreak') {
      emitHuihuikuVineArmorBreak(e.x, e.y - e.z);
    } else if (e.kind === 'healPulse') {
      emitHuihuikuHealPulse(e.x, e.y, e.color === '#E5C158');
    } else if (e.kind === 'ancientTreeRise') {
      emitHuihuikuRootSpike(e.x, e.y);
      emitHuihuikuLeafBurst(e.x, e.y - 120, true);
    }
  }
  if (seenHuihuikuEffectIds.size > 600) seenHuihuikuEffectIds.clear();
}

// ───────────── 晓月 鴣糸（gumi）粒子与冷冽闪光驱动（重剑拖地擦火 + 宿傩式空间斩）─────────────
let lastGumiParticleFrame = -1;
const seenGumiEffectIds = new Set<number>();
let gumiScreenFlashAlpha = 0;
let gumiScreenFlashColor = '#E0F2FE';

function triggerGumiFlash(alpha: number, color = '#E0F2FE'): void {
  if (alpha > gumiScreenFlashAlpha) {
    gumiScreenFlashAlpha = alpha;
    gumiScreenFlashColor = color;
  }
}

function drawGumiScreenFlash(ctx: CanvasRenderingContext2D): void {
  if (gumiScreenFlashAlpha <= 0.004) return;
  ctx.save();
  ctx.fillStyle = gumiScreenFlashColor;
  ctx.globalAlpha = gumiScreenFlashAlpha;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}

function stepGumiParticles(state: GameState): void {
  if (state.frame === lastGumiParticleFrame) return;
  if (state.frame < lastGumiParticleFrame) {
    seenGumiEffectIds.clear();
    gumiScreenFlashAlpha = 0;
  }
  lastGumiParticleFrame = state.frame;

  if (gumiScreenFlashAlpha > 0.004) {
    gumiScreenFlashAlpha *= 0.78;
  } else {
    gumiScreenFlashAlpha = 0;
  }

  const gumiIds = new Set<Fighter['id']>();
  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'gumi') continue;
    gumiIds.add(f.id);
    const dir = f.facing;
    const baseY = f.y - f.z;

    // 领域展开·千系裂空：持续飘浮细长空间尘屑
    if (f.domainFrames > 0 && state.frame % 3 === 0) {
      emitGumiDomainAmbient();
    }

    // 单手拖重剑擦地火花（地面移动 / 瞬步冲刺时剑尖拖在身后擦出火花与尘烟）
    if (f.z <= 2 && (f.state === 'move' || f.dashFrames > 0)) {
      const fast = f.dashFrames > 0;
      if (fast || state.frame % 3 === 0) {
        emitGumiSwordDragSparks(f.x - dir * 36, f.y - 2, dir, fast);
      }
    }

    // 普攻与技能专属粒子节拍
    if (f.state === 'attack' && f.currentSkill) {
      const sf = f.stateFrame;
      if (f.currentSkill === 'atk1' && sf === 7) {
        emitGumiHeavySlash(f.x + dir * 48, baseY - 38, dir, 'up');
      } else if (f.currentSkill === 'atk2' && sf === 9) {
        emitGumiHeavySlash(f.x + dir * 56, f.y - 4, dir, 'down');
      } else if (f.currentSkill === 'atk3' && sf === 9) {
        emitGumiHeavySlash(f.x + dir * 58, baseY - 56, dir, 'sweep');
      } else if (f.currentSkill === 'atk5' && sf === 11) {
        emitGumiHeavySlash(f.x + dir * 56, f.y - 4, dir, 'slam');
        triggerGumiFlash(0.11, '#E0F2FE');
      } else if (f.currentSkill === 'airAtk' && sf === 7) {
        emitGumiHeavySlash(f.x + dir * 44, baseY - 26, dir, 'down');
      } else if (f.currentSkill === 'skill1' && sf === 10) {
        triggerGumiFlash(0.14, '#E0F2FE');
      }
    }
  }

  // 飞行空间斩尾迹光屑
  for (const p of state.projectiles) {
    if (p.visual === 'spatial_slash') {
      emitGumiSpatialTrail(p.x, p.y - p.z, p.vx, p.vy ?? 0);
    }
  }

  // 直线空间斩爆发瞬间迸发黑紫断层碎片与银紫光屑
  for (const sl of state.spatialSlashes) {
    if (sl.warningFrames === 0 && sl.life === sl.maxLife) {
      const mx = (sl.x1 + sl.x2) * 0.5;
      const my = (sl.y1 + sl.y2) * 0.5;
      const ang = Math.atan2(sl.y2 - sl.y1, sl.x2 - sl.x1);
      emitGumiSpatialCut(mx, my, ang, sl.source === 'atk4_x' || sl.source === 'skill1_octa');
    }
  }

  // 响应晓月鴣糸专属事件
  for (const e of state.effects) {
    if (seenGumiEffectIds.has(e.id)) continue;
    seenGumiEffectIds.add(e.id);
    if (e.kind === 'spatialSlashBurst') {
      emitGumiSpatialCut(e.x, e.y - e.z, 0.4, true);
    } else if (e.kind === 'spatialOctagonField') {
      emitGumiSpatialCut(e.x, e.y - e.z, 0.75, true);
      triggerGumiFlash(0.14, '#E0F2FE');
    } else if (e.kind === 'spatialDomainBurst') {
      emitGumiDomainBurst(e.x, e.y - e.z);
      triggerGumiFlash(0.26, '#C4B5FD');
    }
  }
  if (seenGumiEffectIds.size > 600) seenGumiEffectIds.clear();
}

// ───────────── 月城 恬溪粒子、穿身残影与轻闪驱动（独立隔离，不影响北笙等角色）─────────────
interface TianxiAfterimage {
  x: number;
  y: number;
  z: number;
  facing: number;
  life: number;
  maxLife: number;
  swordOn: boolean;
}

let lastTianxiParticleFrame = -1;
const seenTianxiEffectIds = new Set<number>();
const seenTianxiSummonIds = new Set<number>();
const prevTianxiProjectiles = new Map<
  number,
  { x: number; y: number; dir: number; isMain: boolean }
>();
const tianxiAfterimages: TianxiAfterimage[] = [];
let tianxiScreenFlashAlpha = 0;
let tianxiScreenFlashColor = '#EDE9FE';

function pushTianxiAfterimage(x: number, y: number, z: number, facing: number, life: number, swordOn: boolean): void {
  tianxiAfterimages.push({ x, y, z, facing, life, maxLife: life, swordOn });
  if (tianxiAfterimages.length > 12) {
    tianxiAfterimages.shift();
  }
}

function triggerTianxiFlash(alpha: number, color = '#EDE9FE'): void {
  if (alpha > tianxiScreenFlashAlpha) {
    tianxiScreenFlashAlpha = alpha;
    tianxiScreenFlashColor = color;
  }
}

function stepTianxiParticles(state: GameState): void {
  if (state.frame === lastTianxiParticleFrame) return;
  if (state.frame < lastTianxiParticleFrame) {
    seenTianxiEffectIds.clear();
    seenTianxiSummonIds.clear();
    prevTianxiProjectiles.clear();
    tianxiAfterimages.length = 0;
    tianxiScreenFlashAlpha = 0;
  }
  lastTianxiParticleFrame = state.frame;

  // 衰减恬溪专属残影与轻闪
  for (let i = tianxiAfterimages.length - 1; i >= 0; i--) {
    tianxiAfterimages[i].life -= 1;
    if (tianxiAfterimages[i].life <= 0) {
      tianxiAfterimages.splice(i, 1);
    }
  }
  if (tianxiScreenFlashAlpha > 0.004) {
    tianxiScreenFlashAlpha *= 0.78;
  } else {
    tianxiScreenFlashAlpha = 0;
  }

  const tianxiFighters: Fighter[] = [];
  const tianxiIds = new Set<Fighter['id']>();
  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'tianxi') continue;
    tianxiFighters.push(f);
    tianxiIds.add(f.id);
    const swordOn = f.formFrames > 0;
    const baseY = f.y - f.z;
    const dir = f.facing;

    // 音剑 12s 常驻：克制上浮微星尘
    if (swordOn && state.frame % 3 === 0) {
      emitTianxiSwordAura(f.x, baseY);
    }

    if (f.state !== 'attack' || !f.currentSkill) continue;
    const move = getFighterMove(f, f.currentSkill);
    const sf = f.stateFrame;

    if (f.currentSkill === 'airAtk') {
      if (swordOn) {
        if (sf >= move.activeStart && sf <= move.activeEnd) {
          emitTianxiSwordSlash(f.x + dir * 24, baseY - 64, dir, -0.65, 0.9, 88, false);
        }
      } else if (sf === move.activeStart) {
        emitTianxiSonicBurst(f.x + dir * 24, baseY - 46, 12, true);
      }
    } else if (swordOn && f.currentSkill.startsWith('atk')) {
      if (sf >= move.activeStart && sf <= move.activeEnd) {
        if (f.currentSkill === 'atk1') {
          emitTianxiSwordSlash(f.x + dir * 26, baseY - 72, dir, -0.75, 0.45, 86, false);
        } else if (f.currentSkill === 'atk2') {
          emitTianxiSwordSlash(f.x + dir * 28, baseY - 70, dir, 0.55, -0.75, 92, false);
        } else if (f.currentSkill === 'atk3') {
          emitTianxiSwordSlash(f.x + dir * 24, baseY - 76, dir, 0.35, -1.25, 96, false);
        } else if (f.currentSkill === 'atk4') {
          emitTianxiSwordSlash(f.x + dir * 26, baseY - 74, dir, -1.05, 0.85, 102, sf === move.activeStart);
        } else if (f.currentSkill === 'atk5') {
          emitTianxiSwordSlash(f.x + dir * 30, baseY - 72, dir, -1.15, 0.95, 118, true);
          if (sf === move.activeStart) {
            emitTianxiSonicBurst(f.x + dir * 64, baseY - 70, 14, true);
          }
        }
      }
    } else if (!swordOn && f.currentSkill === 'atk5') {
      if (sf >= move.activeStart && sf <= move.activeEnd + 4) {
        const p = (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 4);
        const r = 42 + p * 108;
        emitTianxiRingWave(f.x, baseY - 64, r, r * 0.45, 5);
        if (sf === move.activeStart) {
          emitTianxiSonicBurst(f.x, baseY - 64, 14, false);
        }
      }
    } else if (f.currentSkill === 'skill3' && sf === move.activeStart) {
      emitTianxiTransformBurst(f.x, baseY - 72);
      triggerTianxiFlash(0.16, '#EDE9FE');
    }
  }

  if (tianxiFighters.length === 0) return;

  // 恬溪 1A / 小恬溪音波弹尾迹与消散星芒爆散
  const aliveProj = new Set<number>();
  for (const p of state.projectiles) {
    if (!tianxiIds.has(p.owner)) continue;
    const py = p.y - p.z;
    const isMain = p.skillId === 'atk1';
    aliveProj.add(p.id);
    emitTianxiTrail(p.x, py, p.facing, isMain);
    prevTianxiProjectiles.set(p.id, { x: p.x, y: py, dir: p.facing, isMain });
  }
  for (const [id, last] of prevTianxiProjectiles) {
    if (!aliveProj.has(id)) {
      emitTianxiSonicBurst(last.x, last.y, last.isMain ? 12 : 6, last.isMain);
      prevTianxiProjectiles.delete(id);
    }
  }

  // 双声小恬溪登场星芒涟漪
  for (const s of state.summons) {
    if (s.kind !== 'mini_tianxi' || !tianxiIds.has(s.owner)) continue;
    if (!seenTianxiSummonIds.has(s.id)) {
      seenTianxiSummonIds.add(s.id);
      emitTianxiSummonSpawn(s.x, s.y - s.z);
    }
  }
  if (seenTianxiSummonIds.size > 120) seenTianxiSummonIds.clear();

  // 监听恬溪技能与完挡反弹特效事件
  const newPhaseTrails: EffectEvent[] = [];
  for (const e of state.effects) {
    if (seenTianxiEffectIds.has(e.id)) continue;
    seenTianxiEffectIds.add(e.id);

    if (e.kind === 'sonicPillar') {
      emitTianxiPillar(e.x, e.y - e.z, 'rise');
    } else if (e.kind === 'sonicSkyDrop') {
      emitTianxiPillar(e.x, e.y - e.z, 'drop');
    } else if (e.kind === 'sonicBomb') {
      emitTianxiBomb(e.x, e.y - e.z);
    } else if (e.kind === 'phaseTrail') {
      newPhaseTrails.push(e);
    } else if (
      e.kind === 'floatingText' &&
      e.text &&
      (e.text.startsWith('音波反弹') || e.text.startsWith('剑气弹反'))
    ) {
      const isSwordReflect = e.text.startsWith('剑气弹反');
      // 受反震目标点爆散
      emitTianxiReflect(e.x, e.y - Math.max(0, e.z - 60), isSwordReflect);
      // 恬溪本体同步释放音波波纹 + 极轻瞬闪
      const reflector = tianxiFighters.find((tf) => tf.state === 'guard' || tf.perfectGuardWindowFrames > 0) ?? tianxiFighters[0];
      if (reflector) {
        emitTianxiReflect(reflector.x, reflector.y - reflector.z - 68, isSwordReflect);
      }
      triggerTianxiFlash(0.14, isSwordReflect ? '#F5F3FF' : '#EDE9FE');
    }
  }

  // 声影穿身：成对起止 phaseTrail 生成路径 3 道半透明暮紫残影轮廓 + 穿身粒子
  if (newPhaseTrails.length >= 2) {
    const startE = newPhaseTrails[0];
    const endE = newPhaseTrails[newPhaseTrails.length - 1];
    const dir = endE.x >= startE.x ? 1 : -1;
    const caster = tianxiFighters.find((tf) => tf.currentSkill === 'skill2') ?? tianxiFighters[0];
    const swordOn = Boolean(caster && caster.formFrames > 0);
    for (let i = 0; i < 3; i++) {
      const t = i / 3; // 0, 0.33, 0.66
      const ax = startE.x + (endE.x - startE.x) * t;
      const ay = startE.y + (endE.y - startE.y) * t;
      const az = Math.max(0, (startE.z - 65) * (1 - t));
      pushTianxiAfterimage(ax, ay, az, dir, 10 + i * 2, swordOn);
    }
    emitTianxiPhaseDash(startE.x, startE.y - startE.z, dir);
    emitTianxiPhaseDash(endE.x, endE.y - endE.z, dir);
  } else if (newPhaseTrails.length === 1) {
    const e = newPhaseTrails[0];
    emitTianxiPhaseDash(e.x, e.y - e.z, e.facing ?? 1);
  }

  if (seenTianxiEffectIds.size > 600) seenTianxiEffectIds.clear();
}

function drawTianxiAfterimages(ctx: CanvasRenderingContext2D): void {
  if (tianxiAfterimages.length === 0) return;
  for (const img of tianxiAfterimages) {
    const ratio = img.life / img.maxLife;
    ctx.save();
    ctx.translate(img.x, img.y - img.z);
    ctx.scale(img.facing, 1);
    ctx.globalAlpha = ratio * 0.42;

    // 柔和暮紫音影外轮廓（不遮挡人物判定，清晰流线感）
    const grad = ctx.createLinearGradient(0, -135, 0, 0);
    grad.addColorStop(0, img.swordOn ? 'rgba(233, 213, 255, 0.92)' : 'rgba(196, 181, 253, 0.88)');
    grad.addColorStop(0.55, 'rgba(167, 139, 250, 0.65)');
    grad.addColorStop(1, 'rgba(45, 43, 64, 0.15)');
    ctx.fillStyle = grad;

    // 飘逸长发 + 前倾躯干剪影
    ctx.beginPath();
    ctx.moveTo(-26, -110);
    ctx.quadraticCurveTo(-34, -68, -22, -24);
    ctx.lineTo(14, -22);
    ctx.quadraticCurveTo(22, -62, 18, -98);
    ctx.closePath();
    ctx.fill();

    // 头部轮廓
    ctx.beginPath();
    ctx.arc(6, -116, 13, 0, Math.PI * 2);
    ctx.fill();

    // 音剑残影轮廓（若变身中）
    if (img.swordOn) {
      ctx.strokeStyle = 'rgba(243, 232, 255, 0.85)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(12, -76);
      ctx.lineTo(54, -98);
      ctx.stroke();
    }

    // 穿身细亮音律流光边线
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-36, -86);
    ctx.lineTo(10, -86);
    ctx.moveTo(-28, -54);
    ctx.lineTo(16, -54);
    ctx.stroke();

    ctx.restore();
  }
}

function drawTianxiScreenFlash(ctx: CanvasRenderingContext2D): void {
  if (tianxiScreenFlashAlpha <= 0.004) return;
  ctx.save();
  ctx.globalAlpha = tianxiScreenFlashAlpha;
  ctx.fillStyle = tianxiScreenFlashColor;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}

// ───────────── 泷泽 辰专属粒子、冲刺残影、砸地裂纹与强演出瞬闪（独立隔离）─────────────
interface ChenAfterimage {
  x: number;
  y: number;
  z: number;
  facing: number;
  life: number;
  maxLife: number;
  withClawFist: boolean;
}

interface ChenGroundCrack {
  x: number;
  y: number;
  scale: number;
  life: number;
  maxLife: number;
  seed: number;
}

let lastChenParticleFrame = -1;
const seenChenEffectIds = new Set<number>();
const prevChenProjectiles = new Map<number, { x: number; y: number; dir: number }>();
const prevChenWeakened = new Map<Fighter['id'], boolean>();
const prevChenGrabTarget = new Map<Fighter['id'], number | null>();
const chenAfterimages: ChenAfterimage[] = [];
const chenGroundCracks: ChenGroundCrack[] = [];
let chenScreenFlashAlpha = 0;
let chenScreenFlashColor = '#FFE4E6';

function pushChenAfterimage(
  x: number,
  y: number,
  z: number,
  facing: number,
  life: number,
  withClawFist: boolean,
): void {
  chenAfterimages.push({ x, y, z, facing, life, maxLife: life, withClawFist });
  if (chenAfterimages.length > 10) {
    chenAfterimages.shift();
  }
}

function pushChenGroundCrack(x: number, y: number, scale: number): void {
  chenGroundCracks.push({
    x,
    y,
    scale,
    life: 44,
    maxLife: 44,
    seed: ((x * 13 + y * 7) | 0) & 255,
  });
  if (chenGroundCracks.length > 8) {
    chenGroundCracks.shift();
  }
}

function triggerChenFlash(alpha: number, color = '#FFE4E6'): void {
  if (alpha > chenScreenFlashAlpha) {
    chenScreenFlashAlpha = alpha;
    chenScreenFlashColor = color;
  }
}

function stepChenParticles(state: GameState): void {
  if (state.frame === lastChenParticleFrame) return;
  if (state.frame < lastChenParticleFrame) {
    seenChenEffectIds.clear();
    prevChenProjectiles.clear();
    prevChenWeakened.clear();
    prevChenGrabTarget.clear();
    chenAfterimages.length = 0;
    chenGroundCracks.length = 0;
    chenScreenFlashAlpha = 0;
  }
  lastChenParticleFrame = state.frame;

  for (let i = chenAfterimages.length - 1; i >= 0; i--) {
    chenAfterimages[i].life -= 1;
    if (chenAfterimages[i].life <= 0) chenAfterimages.splice(i, 1);
  }
  for (let i = chenGroundCracks.length - 1; i >= 0; i--) {
    chenGroundCracks[i].life -= 1;
    if (chenGroundCracks[i].life <= 0) chenGroundCracks.splice(i, 1);
  }
  if (chenScreenFlashAlpha > 0.005) {
    chenScreenFlashAlpha *= 0.78;
  } else {
    chenScreenFlashAlpha = 0;
  }

  const chenFighters: Fighter[] = [];
  const chenIds = new Set<Fighter['id']>();

  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'chen') continue;
    chenFighters.push(f);
    chenIds.add(f.id);

    const dir = f.facing;
    const baseY = f.y - f.z;
    const isWeakened = f.weakenedFrames > 0;
    const wasWeakened = prevChenWeakened.get(f.id) ?? false;
    prevChenWeakened.set(f.id, isWeakened);

    // 15s 虚弱期切换：猫爪化雾崩散 / 虚弱结束聚雾恢复
    if (!wasWeakened && isWeakened) {
      emitChenClawsDissolve(f.x - dir * 46, baseY - 98, f.x + dir * 48, baseY - 94);
      triggerChenFlash(0.14, '#F8FAFC');
    } else if (wasWeakened && !isWeakened) {
      emitChenClawsReform(f.x - dir * 46, baseY - 98, f.x + dir * 48, baseY - 94);
    }

    // 虚弱期：脚下偶发极轻残息（绝不产生任何猫爪常驻粒子）
    if (isWeakened && state.frame % 7 === 0) {
      emitChenWeakenedWisp(f.x, f.y);
    }

    // 领域·猫野大行军：持续夜樱与低位灵火氛围
    if (f.domainFrames > 0 && state.frame % 3 === 0) {
      emitChenDomainAmbient(STAGE_WIDTH, ARENA_MIN_Y, ARENA_MAX_Y);
    }

    // 3 技能抓取锁定瞬间检测
    const prevGrab = prevChenGrabTarget.get(f.id) ?? null;
    if (f.currentSkill === 'skill3' && f.grabbedTargetId !== null && prevGrab === null && !isWeakened) {
      emitChenGrabLock(f.x + dir * 92, baseY - 68);
      triggerChenFlash(0.16, '#FFF1F2');
    }
    prevChenGrabTarget.set(f.id, f.grabbedTargetId);

    if (f.state !== 'attack' || !f.currentSkill) continue;
    const move = getFighterMove(f, f.currentSkill);
    const sf = f.stateFrame;

    // ── 佩剑系（1A~3A / 空A / 2技，正常态与虚弱态均纯佩剑特效）──
    if (f.currentSkill === 'atk1' || f.currentSkill === 'skill2') {
      const isS2 = f.currentSkill === 'skill2';
      if (sf < move.activeStart && sf % 2 === 0) {
        emitChenSwordPrep(f.x + dir * 10, baseY - 58, dir);
      } else if (sf >= move.activeStart && sf <= move.activeEnd) {
        emitChenSwordSlash(
          f.x + dir * 32,
          baseY - (isS2 ? 76 : 66),
          dir,
          -0.6,
          0.42,
          isS2 ? 114 : 96,
          isS2 || sf === move.activeStart,
        );
      }
    } else if (f.currentSkill === 'atk2') {
      if (sf >= move.activeStart && sf <= move.activeEnd) {
        emitChenSwordSlash(f.x + dir * 30, baseY - 72, dir, -1.15, 0.65, 92, sf === move.activeStart);
      }
    } else if (f.currentSkill === 'atk3') {
      if (sf >= move.activeStart && sf <= move.activeEnd) {
        emitChenSwordSlash(f.x + dir * 34, baseY - 68, dir, -0.78, 0.55, 108, true);
      }
    } else if (f.currentSkill === 'airAtk') {
      if (sf >= move.activeStart && sf <= move.activeEnd) {
        emitChenSwordSlash(f.x + dir * 26, baseY - 58, dir, -0.85, 0.95, 98, sf === move.activeStart);
      }
    } else if (!isWeakened) {
      // ── 巨猫爪系（4A~5A / 1技 / 3技，虚弱期严禁触发）──
      if (f.currentSkill === 'atk4') {
        if (sf >= move.activeStart && sf <= move.activeEnd) {
          emitChenClawSwipe(f.x + dir * 82, baseY - 74, dir, 0.72, sf === move.activeStart);
        }
      } else if (f.currentSkill === 'atk5') {
        if (sf >= move.activeStart && sf <= move.activeEnd) {
          emitChenClawSwipe(f.x + dir * 96, baseY - 78, dir, -0.18, true);
          if (sf === move.activeStart + 2) {
            emitChenClawSlam(f.x + dir * 94, f.y, dir, 1);
          }
        }
      } else if (f.currentSkill === 'skill1') {
        if (sf >= 7 && sf <= 18) {
          emitChenClawDash(f.x, baseY - 64, dir);
          if (sf % 3 === 1) {
            pushChenAfterimage(f.x, f.y, f.z, dir, 10, true);
          }
        } else if (sf >= 19 && sf <= 22) {
          emitChenClawCharge(f.x + dir * 56, baseY - 152);
        } else if (sf === 23) {
          const sx = f.x + dir * 94;
          emitChenClawSlam(sx, f.y, dir, 2);
          pushChenGroundCrack(sx, f.y, 1.08);
          triggerChenFlash(0.24, '#FFE4E6');
        }
      } else if (f.currentSkill === 'skill3') {
        if (sf >= 6 && sf <= 12 && sf % 3 === 0) {
          pushChenAfterimage(f.x, f.y, f.z, dir, 9, true);
        }
        if (sf === 24) {
          const sx = f.x + dir * 96;
          emitChenClawSlam(sx, f.y, dir, 1);
          pushChenGroundCrack(sx, f.y, 0.95);
          triggerChenFlash(0.18, '#FFF1F2');
        } else if (sf === 38) {
          const sx = f.x + dir * 96;
          emitChenClawSlam(sx, f.y, dir, 2);
          pushChenGroundCrack(sx, f.y, 1.2);
          triggerChenFlash(0.24, '#FFE4E6');
        } else if (sf === 52) {
          const sx = f.x + dir * 96;
          emitChenClawSlam(sx, f.y, dir, 3);
          pushChenGroundCrack(sx, f.y, 1.45);
          triggerChenFlash(0.32, '#FCE7F3');
        }
      }
    }
  }

  if (chenFighters.length === 0) return;

  // 2 技能拔刀剑气：飞行拖尾 + 命中/消散十字爆散
  const aliveProj = new Set<number>();
  for (const p of state.projectiles) {
    if (!chenIds.has(p.owner)) continue;
    const py = p.y - p.z;
    aliveProj.add(p.id);
    emitChenBladeWaveTrail(p.x, py, p.facing);
    prevChenProjectiles.set(p.id, { x: p.x, y: py, dir: p.facing });
  }
  for (const [id, last] of prevChenProjectiles) {
    if (!aliveProj.has(id)) {
      emitChenBladeWaveBurst(last.x, last.y, last.dir);
      prevChenProjectiles.delete(id);
    }
  }

  // 监听领域展开、落爪命中与双格挡反馈事件
  for (const e of state.effects) {
    if (seenChenEffectIds.has(e.id)) continue;
    seenChenEffectIds.add(e.id);

    if (e.kind === 'domainBurst') {
      emitChenDomainOpen(e.x, e.y - e.z);
      triggerChenFlash(0.34, '#FFE4E6');
    } else if (e.kind === 'catClawStrike') {
      emitChenDomainClawStrike(e.x, e.y - e.z);
      pushChenGroundCrack(e.x, e.y, 1.15);
      triggerChenFlash(0.14, '#FFF1F2');
    } else if (e.kind === 'guardSpark' || e.kind === 'perfectGuardFlash') {
      const guardChen = chenFighters.find(
        (cf) =>
          (cf.state === 'guard' || cf.perfectGuardWindowFrames > 0) &&
          Math.hypot(e.x - cf.x, e.y - cf.y) < 115,
      );
      if (guardChen) {
        const isPerfect = e.kind === 'perfectGuardFlash';
        if (!isPerfect && guardChen.lastGuardMode === 'ranged' && guardChen.weakenedFrames === 0) {
          emitChenGuardRanged(e.x, e.y - e.z, guardChen.facing);
        } else {
          emitChenGuardMelee(e.x, e.y - e.z, guardChen.facing, isPerfect);
          if (isPerfect) {
            triggerChenFlash(0.18, '#FEF9C3');
          }
        }
      }
    }
  }
  if (seenChenEffectIds.size > 600) seenChenEffectIds.clear();
}

function drawChenGroundCracks(ctx: CanvasRenderingContext2D): void {
  if (chenGroundCracks.length === 0) return;
  for (const c of chenGroundCracks) {
    const ratio = c.life / c.maxLife;
    const alpha = Math.min(1, ratio * 1.8) * 0.78;
    ctx.save();
    ctx.translate(c.x, c.y);
    ctx.scale(c.scale, c.scale * 0.42);
    ctx.globalAlpha = alpha;

    // 中心焦灼凹坑与樱粉余韵
    const craterGrad = ctx.createRadialGradient(0, 0, 4, 0, 0, 52);
    craterGrad.addColorStop(0, 'rgba(15, 23, 42, 0.72)');
    craterGrad.addColorStop(0.5, 'rgba(51, 65, 104, 0.36)');
    craterGrad.addColorStop(1, 'rgba(244, 182, 194, 0)');
    ctx.fillStyle = craterGrad;
    ctx.beginPath();
    ctx.arc(0, 0, 52, 0, Math.PI * 2);
    ctx.fill();

    // 7 道放射状地面裂纹
    ctx.lineCap = 'round';
    for (let i = 0; i < 7; i++) {
      const ang = (i / 7) * Math.PI * 2 + (c.seed % 11) * 0.08;
      const len = 46 + ((c.seed + i * 29) % 34);
      const midLen = len * 0.52;
      const bend = ((i % 2 === 0 ? 1 : -1) * 0.16);
      const mx = Math.cos(ang + bend) * midLen;
      const my = Math.sin(ang + bend) * midLen;
      const ex = Math.cos(ang) * len;
      const ey = Math.sin(ang) * len;

      ctx.strokeStyle = 'rgba(15, 23, 42, 0.85)';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(mx, my);
      ctx.lineTo(ex, ey);
      ctx.stroke();

      ctx.strokeStyle = 'rgba(244, 182, 194, 0.55)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(mx, my);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawChenAfterimages(ctx: CanvasRenderingContext2D): void {
  if (chenAfterimages.length === 0) return;
  for (const img of chenAfterimages) {
    const ratio = img.life / img.maxLife;
    ctx.save();
    ctx.translate(img.x, img.y - img.z);
    ctx.scale(img.facing, 1);
    ctx.globalAlpha = ratio * 0.44;

    const grad = ctx.createLinearGradient(-30, -130, 60, 0);
    grad.addColorStop(0, 'rgba(248, 250, 252, 0.88)');
    grad.addColorStop(0.55, 'rgba(147, 197, 253, 0.52)');
    grad.addColorStop(1, 'rgba(244, 182, 194, 0.28)');
    ctx.fillStyle = grad;

    // 前冲身形剪影
    ctx.beginPath();
    ctx.moveTo(-22, -104);
    ctx.quadraticCurveTo(6, -110, 24, -84);
    ctx.lineTo(18, -22);
    ctx.lineTo(-18, -24);
    ctx.closePath();
    ctx.fill();

    // 头部剪影
    ctx.beginPath();
    ctx.arc(14, -112, 12, 0, Math.PI * 2);
    ctx.fill();

    // 冲刺巨猫拳破风残影
    if (img.withClawFist) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.58)';
      ctx.beginPath();
      ctx.ellipse(66, -72, 28, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(244, 182, 194, 0.72)';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(-24, -86);
      ctx.lineTo(54, -86);
      ctx.moveTo(-14, -56);
      ctx.lineTo(68, -56);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawChenScreenFlash(ctx: CanvasRenderingContext2D): void {
  if (chenScreenFlashAlpha <= 0.005) return;
  ctx.save();
  ctx.globalAlpha = chenScreenFlashAlpha;
  ctx.fillStyle = chenScreenFlashColor;
  ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  ctx.restore();
}

// ───────────── 琴吹 未夜（miya）粒子与斗篷风压残影驱动（独立隔离，无全屏瞬闪）─────────────
interface MiyaAfterimage {
  x: number;
  y: number;
  z: number;
  facing: number;
  life: number;
  maxLife: number;
  isForward: boolean;
}

let lastMiyaParticleFrame = -1;
const seenMiyaEffectIds = new Set<number>();
const prevMiyaProjectiles = new Map<number, { x: number; y: number; dir: number }>();
const prevMiyaBonusEnergy = new Map<Fighter['id'], number>();
const prevMiyaParryActive = new Map<Fighter['id'], number>();
const miyaReloadConsumedBonus = new Map<Fighter['id'], number>();
const miyaAfterimages: MiyaAfterimage[] = [];

function pushMiyaAfterimage(
  x: number,
  y: number,
  z: number,
  facing: number,
  life: number,
  isForward: boolean,
): void {
  miyaAfterimages.push({ x, y, z, facing, life, maxLife: life, isForward });
  if (miyaAfterimages.length > 10) {
    miyaAfterimages.shift();
  }
}

function stepMiyaParticles(state: GameState): void {
  if (state.frame === lastMiyaParticleFrame) return;
  if (state.frame < lastMiyaParticleFrame) {
    seenMiyaEffectIds.clear();
    prevMiyaProjectiles.clear();
    prevMiyaBonusEnergy.clear();
    prevMiyaParryActive.clear();
    miyaReloadConsumedBonus.clear();
    miyaAfterimages.length = 0;
  }
  lastMiyaParticleFrame = state.frame;

  for (let i = miyaAfterimages.length - 1; i >= 0; i--) {
    miyaAfterimages[i].life -= 1;
    if (miyaAfterimages[i].life <= 0) miyaAfterimages.splice(i, 1);
  }

  const miyaFighters: Fighter[] = [];
  const miyaIds = new Set<Fighter['id']>();

  for (const f of state.fighters) {
    if (f.config.visualStyle !== 'miya') continue;
    miyaFighters.push(f);
    miyaIds.add(f.id);

    const dir = f.facing;
    const baseY = f.y - f.z;
    const isForward = f.stance === 'forward';
    const curBonus = Math.floor(f.bonusEnergy);
    const prevBonus = prevMiyaBonusEnergy.get(f.id) ?? 0;

    // 额外能量获得 / 上膛消耗检测
    if (curBonus > prevBonus) {
      emitMiyaBonusEnergyGain(f.x, baseY, curBonus);
    } else if (
      curBonus === 0 &&
      prevBonus > 0 &&
      f.state === 'attack' &&
      f.currentSkill === 'skill3' &&
      !f.lastSkill3WasShot
    ) {
      miyaReloadConsumedBonus.set(f.id, prevBonus);
    }
    prevMiyaBonusEnergy.set(f.id, curBonus);

    if (curBonus > 0 && state.frame % 9 === 0) {
      emitMiyaBonusEnergyAmbient(f.x, baseY, curBonus);
    }

    // 2 技能 1.0s 招架警戒与空招收刀硬直检测
    const prevParry = prevMiyaParryActive.get(f.id) ?? 0;
    if (f.parryActiveFrames > 0) {
      if (state.frame % 3 === 0) {
        emitMiyaParryAura(f.x, baseY, dir);
      }
    } else if (prevParry > 0 && f.state === 'attack' && f.currentSkill === 'skill2') {
      // 未触发弹反，进入 18 帧空招收刀硬直
      emitMiyaParryWhiff(f.x, baseY, dir);
    }
    prevMiyaParryActive.set(f.id, f.parryActiveFrames);

    // 瞬步斗篷风压
    if (f.dashFrames > 0 && state.frame % 2 === 0) {
      emitMiyaCloakWind(f.x, baseY - 46, dir, false);
    }

    if (f.state !== 'attack' || !f.currentSkill) {
      miyaReloadConsumedBonus.delete(f.id);
      continue;
    }

    const move = getFighterMove(f, f.currentSkill);
    const sf = f.stateFrame;

    if (f.currentSkill === 'skill1') {
      if (sf === 1) {
        emitMiyaStanceSwitch(f.x, baseY, dir, isForward);
        pushMiyaAfterimage(f.x, f.y, f.z, dir, 7, isForward);
      }
    } else if (f.currentSkill === 'skill3') {
      if (f.lastSkill3WasShot) {
        if (sf === 3) {
          emitMiyaGunShot(f.x + dir * 50, baseY - 96, dir);
          emitMiyaCloakWind(f.x, baseY - 48, -dir, false);
        }
      } else {
        const consumed = miyaReloadConsumedBonus.get(f.id) ?? 0;
        if (consumed > 0 && (sf === 3 || sf === 8 || sf === 13)) {
          emitMiyaGunReload(f.x, baseY, dir, 'charge', consumed);
        }
        if (sf === 10) {
          emitMiyaGunReload(f.x, baseY, dir, 'rack', consumed);
        }
      }
    } else if (f.currentSkill === 'airAtk') {
      if (!isForward) {
        if (sf >= move.activeStart && sf <= move.activeEnd) {
          emitMiyaThrust(f.x + dir * 20, baseY - 58, dir, 96, false, sf === move.activeStart);
          if (sf === move.activeStart) {
            pushMiyaAfterimage(f.x, f.y, f.z, dir, 8, false);
            emitMiyaCloakWind(f.x, baseY - 52, dir, true);
          }
        }
      } else {
        if (sf >= move.activeStart && sf <= move.activeEnd) {
          emitMiyaBladeSlash(f.x + dir * 22, baseY - 64, dir, -1.9, 0.9, 68, sf === move.activeStart, true);
          if (sf === move.activeStart) {
            pushMiyaAfterimage(f.x, f.y, f.z, dir, 9, true);
            emitMiyaCloakWind(f.x, baseY - 52, dir, true);
          }
        }
      }
    } else if (f.currentSkill === 'atk5') {
      if (sf >= move.activeStart && sf <= move.totalFrames - 3) {
        const progress = (sf - (move.activeStart - 1)) / Math.max(1, move.totalFrames - move.activeStart - 1);
        const outAndBack = Math.sin(Math.min(1, progress) * Math.PI);
        const returning = progress > 0.5;
        const maxDist = isForward ? 168 : 144;
        const knifeX = f.x + dir * (30 + outAndBack * maxDist);
        const knifeY = baseY - 62;
        emitMiyaKnifeTrail(knifeX, knifeY, dir, isForward, returning);
        if (sf === move.activeStart) {
          emitMiyaCloakWind(f.x, baseY - 50, dir, true);
        }
        const turnFrame = isForward ? 15 : 13;
        if (sf === turnFrame) {
          emitMiyaKnifeTurn(knifeX, knifeY, isForward);
        }
      }
    } else if (!isForward && f.currentSkill === 'atk3') {
      // 反手 3A：三连砍（5 / 11 / 17 三拍独立爆发）
      if (sf === 5 || sf === 11 || sf === 17) {
        const isLast = sf === 17;
        emitMiyaBladeSlash(
          f.x + dir * 28,
          baseY - 64,
          dir,
          sf === 11 ? 1.2 : -1.5,
          sf === 11 ? -1.1 : 0.9,
          isLast ? 70 : 62,
          isLast,
          false,
        );
        emitMiyaCloakWind(f.x, baseY - 48, dir, isLast);
        pushMiyaAfterimage(f.x, f.y, f.z, dir, 7, false);
      }
    } else if (isForward && f.currentSkill === 'atk4') {
      // 正手 4A：十字两连斩
      if (sf === 7) {
        emitMiyaBladeSlash(f.x + dir * 28, baseY - 66, dir, -1.7, 0.9, 72, true, true);
        emitMiyaCloakWind(f.x, baseY - 50, dir, true);
        pushMiyaAfterimage(f.x, f.y, f.z, dir, 8, true);
      } else if (sf === 13) {
        emitMiyaBladeSlash(f.x + dir * 30, baseY - 64, dir, 1.5, -1.2, 76, true, true);
        emitMiyaCrossBurst(f.x + dir * 64, baseY - 64, dir);
        pushMiyaAfterimage(f.x, f.y, f.z, dir, 9, true);
      }
    } else if ((!isForward && f.currentSkill === 'atk2') || (isForward && f.currentSkill === 'atk3')) {
      // 反手 2A / 正手 3A 突刺
      if (sf >= move.activeStart && sf <= move.activeEnd) {
        emitMiyaThrust(f.x + dir * 22, baseY - 64, dir, isForward ? 104 : 86, isForward, sf === move.activeStart);
        if (sf === move.activeStart) {
          pushMiyaAfterimage(f.x, f.y, f.z, dir, 7, isForward);
          emitMiyaCloakWind(f.x, baseY - 50, dir, isForward);
        }
      }
    } else if (f.currentSkill === 'atk1' || f.currentSkill === 'atk2' || f.currentSkill === 'atk4') {
      if (sf === move.activeStart) {
        const isUp = isForward && f.currentSkill === 'atk2';
        const isDown = (!isForward && f.currentSkill === 'atk4') || (isForward && f.currentSkill === 'atk1');
        emitMiyaBladeSlash(
          f.x + dir * 26,
          baseY - 64,
          dir,
          isUp ? 1.3 : -1.6,
          isUp ? -1.4 : 0.85,
          isForward ? 68 : 60,
          isForward,
          isForward,
        );
        emitMiyaCloakWind(f.x, baseY - 48, dir, isForward);
        if (isDown) {
          emitMiyaGroundShock(f.x + dir * 56, f.y, dir, isForward);
        }
      }
    }
  }

  if (miyaFighters.length === 0) return;

  // M45A1 高速穿甲弹：飞行尾迹 + 命中/消散火花爆散
  const aliveBullets = new Set<number>();
  for (const p of state.projectiles) {
    if (!miyaIds.has(p.owner) || p.visual !== 'm45a1_bullet') continue;
    const py = p.y - p.z;
    aliveBullets.add(p.id);
    emitMiyaBulletTrail(p.x, py, p.facing);
    prevMiyaProjectiles.set(p.id, { x: p.x, y: py, dir: p.facing });
  }
  for (const [id, last] of prevMiyaProjectiles) {
    if (!aliveBullets.has(id)) {
      emitMiyaBulletImpact(last.x, last.y, last.dir);
      prevMiyaProjectiles.delete(id);
    }
  }

  // 弹反爆发 & 刀刃命中火花同步
  for (const e of state.effects) {
    if (seenMiyaEffectIds.has(e.id)) continue;
    seenMiyaEffectIds.add(e.id);
    const ey = e.y - e.z;
    if (e.kind === 'parryFlash') {
      emitMiyaParryBurst(e.x, ey);
    } else if (e.kind === 'hitSpark') {
      const attacker = miyaFighters.find(
        (m) =>
          m.state === 'attack' &&
          m.currentSkill !== 'skill3' &&
          Math.abs(e.x - m.x) < 220 &&
          Math.abs(e.y - m.y) < 90,
      );
      if (attacker) {
        const isHeavy =
          attacker.stance === 'forward' ||
          attacker.currentSkill === 'atk5' ||
          attacker.currentSkill === 'airAtk';
        emitMiyaHitSparks(e.x, ey, attacker.facing, isHeavy);
      }
    }
  }
  if (seenMiyaEffectIds.size > 600) seenMiyaEffectIds.clear();
}

/** 未夜深炭黑军装斗篷风压残影（切态/三连砍/十字斩/突刺，轻量 60FPS） */
function drawMiyaAfterimages(ctx: CanvasRenderingContext2D): void {
  if (miyaAfterimages.length === 0) return;
  for (const img of miyaAfterimages) {
    const t = img.life / img.maxLife;
    ctx.save();
    ctx.translate(img.x, img.y - img.z);
    ctx.scale(img.facing, 1);
    ctx.globalAlpha = t * 0.36;

    // 飘扬的深炭黑长斗篷剪影
    ctx.fillStyle = '#2B2E36';
    ctx.beginPath();
    ctx.moveTo(-16, -106);
    ctx.lineTo(14, -104);
    ctx.lineTo(16, -54);
    ctx.lineTo(-10, -24);
    ctx.lineTo(-36, -34);
    ctx.closePath();
    ctx.fill();

    // 军帽轮廓剪影
    ctx.beginPath();
    ctx.arc(2, -116, 12, 0, Math.PI * 2);
    ctx.fill();

    // 边缘冷青绿导光勾边
    ctx.strokeStyle = img.isForward ? 'rgba(230, 242, 232, 0.85)' : 'rgba(155, 184, 159, 0.85)';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.moveTo(-36, -34);
    ctx.lineTo(-16, -106);
    ctx.lineTo(18, -104);
    ctx.stroke();

    ctx.restore();
  }
}

export type StageThemeId = 'rooftop' | 'courtyard' | 'gym';

export interface RenderOptions {
  showHitboxes: boolean;
  hideBottomHud?: boolean;
  stageTheme?: StageThemeId;
}

export function renderGame(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  options: RenderOptions,
): void {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.save();

  if (state.screenShake > 0.2) {
    const sx = Math.sin(state.frame * 2.7) * state.screenShake;
    const sy = Math.cos(state.frame * 3.3) * state.screenShake * 0.7;
    ctx.translate(sx, sy);
  }

  // 领域对抗：双领域半屏对撞；否则若有单方领域开启则替换整个战斗场地，结束时恢复原场地
  if (state.domainClash) {
    drawDomainClashStage(ctx, state);
  } else {
    const domainCaster = state.fighters.find((f) => f.domainFrames > 0);
    if (domainCaster) {
      drawSingleDomainStage(ctx, domainCaster, state.frame, false);
    } else {
      drawArenaBackground(ctx, options.stageTheme ?? 'rooftop', state.frame);
    }
  }

  const hasUltFlash = state.effects.some((e) => e.kind === 'skill3Flash');
  if (hasUltFlash) {
    ctx.fillStyle = 'rgba(10, 12, 24, 0.45)';
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  }

  // 地面投影阴影与辰砸地裂纹贴花（画在预警线与角色下方，绝不遮挡预警）
  drawChenGroundCracks(ctx);
  for (const f of state.fighters) {
    drawShadow(ctx, f.x, f.y, f.z, 36);
  }
  for (const s of state.summons) {
    drawShadow(ctx, s.x, s.y, s.z, s.kind === 'ancient_tree' ? 84 : 18);
  }
  for (const p of state.projectiles) {
    if (p.visual === 'tree_leaf') continue;
    drawShadow(ctx, p.x, p.y, p.z, 22);
  }

  // 琴吹未月 3 技：螺旋蔓延暗影地面（画在地面阴影上方、角色下方）
  for (const pool of state.shadowPools) {
    drawShadowSpiralPool(ctx, pool, state.frame);
  }

  // 地面红圈预警（PVE Boss 轰炸提示，画在地面阴影上方、角色下方）
  for (const wz of state.warningZones) {
    drawWarningZone(ctx, wz, state.frame);
  }

  // 瞬步残影、恬溪声影穿身残影与辰猫拳破风残影
  for (const e of state.effects) {
    if (e.kind === 'dashAfterimage') {
      drawDashAfterimage(ctx, e);
    }
  }
  drawTianxiAfterimages(ctx);
  drawChenAfterimages(ctx);
  drawMiyaAfterimages(ctx);

  // 按 Y 轴深度从远到近排序绘制角色、召唤物与飞行道具
  type DrawItem =
    | { y: number; kind: 'fighter'; data: Fighter }
    | { y: number; kind: 'summon'; data: GameState['summons'][number] }
    | { y: number; kind: 'projectile'; data: Projectile };

  const items: DrawItem[] = [];
  for (const f of state.fighters) {
    items.push({ y: f.y, kind: 'fighter', data: f });
  }
  for (const s of state.summons) {
    items.push({ y: s.y, kind: 'summon', data: s });
  }
  for (const p of state.projectiles) {
    items.push({ y: p.y, kind: 'projectile', data: p });
  }
  items.sort((a, b) => a.y - b.y);

  for (const item of items) {
    if (item.kind === 'fighter') {
      drawProceduralFighter(ctx, item.data, state);
      // 影蚀 debuff 目标周身暗紫影蚀印记
      if (item.data.state !== 'ko' && item.data.buffs.some((b) => b.id === 'shadow_corrode')) {
        ctx.save();
        ctx.translate(item.data.x, item.data.y - item.data.z - 64);
        const rot = state.frame * 0.06;
        ctx.strokeStyle = 'rgba(157, 107, 240, 0.78)';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.ellipse(0, 0, 34, 14, rot * 0.35, 0, Math.PI * 2);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(20, 18, 27, 0.85)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(0, 0, 26, rot, rot + Math.PI * 1.15);
        ctx.stroke();
        ctx.fillStyle = '#C4B5FD';
        for (let k = 0; k < 3; k++) {
          const a = rot + (k * Math.PI * 2) / 3;
          ctx.beginPath();
          ctx.arc(Math.cos(a) * 28, Math.sin(a) * 14, 2.8, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
    } else if (item.kind === 'summon') {
      if (item.data.kind === 'ancient_tree') {
        drawAncientWorldTree(ctx, item.data, state.frame);
      } else {
        drawMiniTianxiSummon(ctx, item.data, state.frame);
      }
    } else {
      drawProjectile(ctx, item.data, state, state.frame);
    }
  }

  // 朝凪猫猫 3 技能：屏幕最左端巨大黄色猫头演出（画在人物/弹幕侧方，吐出可躲避弹幕雨）
  for (const f of state.fighters) {
    if (f.catHeadRainFrames > 0) {
      drawGiantCatHeadLeft(ctx, f, state.frame);
    }
  }

  // 领域对抗前景：中央空间裂痕电弧、对波冲击光柱与碎裂高光（绘制在角色之上）
  if (state.domainClash) {
    drawDomainClashForeground(ctx, state);
  }

  // 晓月鴣糸：宿傩式直线空间斩（绘制在人物与弹幕之上，呈现凭空撕裂空间的压迫感）
  if (state.spatialSlashes.length > 0) {
    drawSpatialSlashes(ctx, state);
  }

  // 前景特效（受击火花、完挡金光、破防碎盾、大招横幅、飘字）
  for (const e of state.effects) {
    if (e.kind !== 'dashAfterimage') {
      drawForegroundEffect(ctx, e);
    }
  }

  // 北笙、恬溪、辰、未夜、猫猫、绘绘骷与晓月鴣糸动态粒子（画在特效之上、HUD 之下）
  stepBeishengParticles(state);
  stepTianxiParticles(state);
  stepChenParticles(state);
  stepMiyaParticles(state);
  stepMaomaoParticles(state);
  stepHuihuikuParticles(state);
  stepGumiParticles(state);
  stepYunxiangParticles(state);
  stepWeiyueParticles(state);
  stepDomainClashParticles(state);
  drawParticles(ctx);
  drawTianxiScreenFlash(ctx);
  drawChenScreenFlash(ctx);
  drawMaomaoScreenFlash(ctx);
  drawGumiScreenFlash(ctx);

  if (options.showHitboxes) {
    drawDebugBoxes(ctx, state);
  }

  ctx.restore();

  drawHud(ctx, state, Boolean(options.hideBottomHud));
}

function drawArenaBackground(
  ctx: CanvasRenderingContext2D,
  theme: StageThemeId,
  frame: number,
): void {
  if (theme === 'courtyard') {
    drawCourtyardBackground(ctx, frame);
    return;
  }
  if (theme === 'gym') {
    drawGymBackground(ctx);
    return;
  }

  // 放学后天台（晴空晚霞）
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y);
  sky.addColorStop(0, '#2563eb');
  sky.addColorStop(0.45, '#60a5fa');
  sky.addColorStop(0.8, '#fdba74');
  sky.addColorStop(1, '#fb923c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y);

  ctx.fillStyle = 'rgba(255, 250, 240, 0.72)';
  const drift = (frame * 0.12) % (STAGE_WIDTH + 240);
  const clouds = [
    [190, 118, 95, 24],
    [250, 108, 65, 20],
    [760, 96, 110, 26],
    [830, 88, 72, 22],
    [1080, 134, 88, 22],
  ];
  for (const [cx, cy, rx, ry] of clouds) {
    const x = ((cx + drift) % (STAGE_WIDTH + 240)) - 120;
    ctx.beginPath();
    ctx.ellipse(x, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = 'rgba(51, 65, 105, 0.58)';
  const buildings = [
    [30, 240, 110, 145],
    [155, 205, 85, 180],
    [260, 255, 150, 130],
    [450, 220, 120, 165],
    [640, 248, 170, 137],
    [850, 195, 95, 190],
    [970, 235, 135, 150],
    [1130, 215, 120, 170],
  ];
  for (const [bx, by, bw, bh] of buildings) {
    ctx.fillRect(bx, by, bw, bh);
    ctx.fillStyle = 'rgba(254, 240, 138, 0.32)';
    for (let wy = by + 16; wy < ARENA_MIN_Y - 30; wy += 24) {
      for (let wx = bx + 12; wx < bx + bw - 14; wx += 22) {
        ctx.fillRect(wx, wy, 12, 12);
      }
    }
    ctx.fillStyle = 'rgba(51, 65, 105, 0.58)';
  }

  const fenceTop = ARENA_MIN_Y - 88;
  ctx.fillStyle = 'rgba(226, 232, 240, 0.14)';
  ctx.fillRect(0, fenceTop, STAGE_WIDTH, 88);

  ctx.strokeStyle = 'rgba(241, 245, 249, 0.24)';
  ctx.lineWidth = 1;
  for (let x = -80; x < STAGE_WIDTH + 80; x += 28) {
    ctx.beginPath();
    ctx.moveTo(x, fenceTop);
    ctx.lineTo(x + 68, ARENA_MIN_Y);
    ctx.moveTo(x + 68, fenceTop);
    ctx.lineTo(x, ARENA_MIN_Y);
    ctx.stroke();
  }

  ctx.fillStyle = '#475569';
  ctx.fillRect(0, fenceTop, STAGE_WIDTH, 5);
  ctx.fillRect(0, ARENA_MIN_Y - 12, STAGE_WIDTH, 12);
  for (let x = 40; x < STAGE_WIDTH; x += 150) {
    ctx.fillRect(x, fenceTop, 8, 88);
  }

  const ground = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  ground.addColorStop(0, '#94a3b8');
  ground.addColorStop(0.55, '#7c8ca3');
  ground.addColorStop(1, '#5b6980');
  ctx.fillStyle = ground;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  drawArenaFloorGrid(ctx, 'rgba(248, 250, 252, 0.22)', 'rgba(255, 255, 255, 0.45)');
}

function drawCourtyardBackground(ctx: CanvasRenderingContext2D, frame: number): void {
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y);
  sky.addColorStop(0, '#0284c7');
  sky.addColorStop(0.55, '#7dd3fc');
  sky.addColorStop(1, '#fef3c7');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y);

  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(140, 150, 1000, ARENA_MIN_Y - 150);
  ctx.fillStyle = '#cbd5e1';
  ctx.fillRect(140, 150, 1000, 14);
  ctx.fillStyle = '#38bdf8';
  for (let row = 0; row < 3; row++) {
    for (let col = 0; col < 10; col++) {
      ctx.fillRect(185 + col * 92, 185 + row * 62, 62, 38);
    }
  }

  const drawTree = (tx: number) => {
    ctx.fillStyle = '#78350f';
    ctx.fillRect(tx - 16, 260, 32, ARENA_MIN_Y - 260);
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.arc(tx, 230, 88, 0, Math.PI * 2);
    ctx.arc(tx - 54, 255, 62, 0, Math.PI * 2);
    ctx.arc(tx + 54, 255, 62, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fbcfe8';
    ctx.beginPath();
    ctx.arc(tx - 16, 210, 56, 0, Math.PI * 2);
    ctx.fill();
  };
  drawTree(95);
  drawTree(STAGE_WIDTH - 95);

  const ground = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  ground.addColorStop(0, '#e2e8f0');
  ground.addColorStop(0.6, '#cbd5e1');
  ground.addColorStop(1, '#94a3b8');
  ctx.fillStyle = ground;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  drawArenaFloorGrid(ctx, 'rgba(100, 116, 139, 0.24)', 'rgba(255, 255, 255, 0.65)');

  ctx.fillStyle = 'rgba(244, 114, 182, 0.8)';
  for (let i = 0; i < 16; i++) {
    const px = ((i * 97 + frame * 1.4) % (STAGE_WIDTH + 60)) - 30;
    const py = (i * 53 + frame * 0.9 + Math.sin(frame * 0.04 + i) * 18) % STAGE_HEIGHT;
    ctx.beginPath();
    ctx.ellipse(px, py, 6, 3.2, frame * 0.03 + i, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawGymBackground(ctx: CanvasRenderingContext2D): void {
  const wall = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y);
  wall.addColorStop(0, '#0f172a');
  wall.addColorStop(0.6, '#1e293b');
  wall.addColorStop(1, '#334155');
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y);

  for (const lx of [260, 640, 1020]) {
    const beam = ctx.createRadialGradient(lx, 30, 10, lx, 220, 260);
    beam.addColorStop(0, 'rgba(254, 249, 195, 0.35)');
    beam.addColorStop(1, 'rgba(254, 249, 195, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(lx - 260, 0, 520, ARENA_MIN_Y);
    ctx.fillStyle = '#fef08a';
    ctx.fillRect(lx - 24, 10, 48, 8);
  }

  ctx.fillStyle = 'rgba(56, 189, 248, 0.16)';
  for (let x = 90; x < STAGE_WIDTH - 90; x += 180) {
    ctx.fillRect(x, 120, 120, 90);
  }

  const floor = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  floor.addColorStop(0, '#c08446');
  floor.addColorStop(0.55, '#a1622e');
  floor.addColorStop(1, '#78441e');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  drawArenaFloorGrid(ctx, 'rgba(255, 247, 237, 0.2)', 'rgba(255, 255, 255, 0.55)');
}

function drawArenaFloorGrid(
  ctx: CanvasRenderingContext2D,
  gridColor: string,
  borderColor: string,
): void {
  ctx.strokeStyle = gridColor;
  ctx.lineWidth = 1.5;
  const rows = 5;
  for (let i = 0; i <= rows; i++) {
    const y = ARENA_MIN_Y + ((ARENA_MAX_Y - ARENA_MIN_Y) * i) / rows;
    ctx.beginPath();
    ctx.moveTo(ARENA_MIN_X - 20, y);
    ctx.lineTo(ARENA_MAX_X + 20, y);
    ctx.stroke();
  }
  for (let x = ARENA_MIN_X; x <= ARENA_MAX_X; x += 140) {
    ctx.beginPath();
    ctx.moveTo(x, ARENA_MIN_Y);
    ctx.lineTo(x, ARENA_MAX_Y);
    ctx.stroke();
  }

  ctx.strokeStyle = borderColor;
  ctx.lineWidth = 2.5;
  ctx.strokeRect(
    ARENA_MIN_X,
    ARENA_MIN_Y,
    ARENA_MAX_X - ARENA_MIN_X,
    ARENA_MAX_Y - ARENA_MIN_Y,
  );
}

function drawShadow(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  z: number,
  baseRadius: number,
): void {
  const scale = Math.max(0.35, 1 - z / 280);
  ctx.fillStyle = `rgba(0, 0, 0, ${0.42 * scale})`;
  ctx.beginPath();
  ctx.ellipse(x, y, baseRadius * scale, baseRadius * 0.34 * scale, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawDashAfterimage(ctx: CanvasRenderingContext2D, e: EffectEvent): void {
  const ratio = e.life / e.maxLife;
  ctx.save();
  ctx.globalAlpha = ratio * 0.36;
  ctx.translate(e.x, e.y - e.z);
  ctx.fillStyle = e.color;
  ctx.beginPath();
  ctx.roundRect(-18, -106, 36, 62, 10);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, -122, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** 绘绘骷 3 技能：场地中央「万叶古树」宏伟世界树本体（破土升起 + 金脉树干 + 摇曳翠绿树冠 + 剩余时长光环，零 shadowBlur 稳 60FPS） */
function drawAncientWorldTree(
  ctx: CanvasRenderingContext2D,
  s: GameState['summons'][number],
  frame: number,
): void {
  const age = s.maxLife - s.life;
  const growT = Math.min(1, age / 18);
  const growEase = 1 - Math.pow(1 - growT, 3);
  const fadeOut = s.life < 22 ? s.life / 22 : 1;
  const sway = Math.sin(frame * 0.08 + s.id) * 5.5;
  const pulse = 0.78 + Math.sin(frame * 0.14) * 0.22;

  ctx.save();
  ctx.translate(s.x, s.y);
  ctx.globalAlpha = fadeOut;

  // 1. 地面鎏金世界树法阵与破土隆起根脉
  const lifeRatio = Math.max(0, s.life / Math.max(1, s.maxLife));
  ctx.save();
  ctx.fillStyle = `rgba(62, 92, 67, ${0.22 * growEase})`;
  ctx.beginPath();
  ctx.ellipse(0, 2, 108 * growEase, 36 * growEase, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = `rgba(229, 193, 88, ${0.72 * pulse})`;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.ellipse(0, 2, 102 * growEase, 34 * growEase, 0, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * lifeRatio);
  ctx.stroke();

  ctx.strokeStyle = `rgba(163, 217, 119, ${0.55 * pulse})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 2, 74 * growEase, 24 * growEase, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 按生长进度缩放古树高度
  ctx.scale(0.86 + 0.14 * growEase, growEase);

  // 2. 粗壮盘根与暖棕主干
  ctx.fillStyle = '#523927';
  ctx.strokeStyle = '#2B1D13';
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  ctx.moveTo(-58, 8);
  ctx.quadraticCurveTo(-30, -8, -22, -46);
  ctx.quadraticCurveTo(-24, -104, -16 + sway * 0.25, -148);
  ctx.lineTo(18 + sway * 0.25, -148);
  ctx.quadraticCurveTo(24, -102, 22, -46);
  ctx.quadraticCurveTo(32, -8, 60, 8);
  ctx.quadraticCurveTo(24, 4, 14, -10);
  ctx.quadraticCurveTo(0, 12, -16, -8);
  ctx.quadraticCurveTo(-28, 4, -58, 8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 主干向两侧伸展的粗枝
  ctx.strokeStyle = '#5E412D';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-8 + sway * 0.2, -118);
  ctx.quadraticCurveTo(-48 + sway * 0.5, -142, -74 + sway * 0.8, -172);
  ctx.moveTo(10 + sway * 0.2, -122);
  ctx.quadraticCurveTo(50 + sway * 0.5, -148, 76 + sway * 0.8, -176);
  ctx.moveTo(0 + sway * 0.2, -132);
  ctx.quadraticCurveTo(4 + sway * 0.5, -170, sway, -206);
  ctx.stroke();

  // 3. 树干发光世界树鎏金光脉
  ctx.strokeStyle = `rgba(229, 193, 88, ${0.85 * pulse})`;
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.moveTo(-26, 2);
  ctx.quadraticCurveTo(-6, -42, -4 + sway * 0.2, -116);
  ctx.quadraticCurveTo(-26 + sway * 0.5, -142, -52 + sway * 0.7, -162);
  ctx.moveTo(28, 2);
  ctx.quadraticCurveTo(8, -44, 6 + sway * 0.2, -120);
  ctx.quadraticCurveTo(28 + sway * 0.5, -146, 56 + sway * 0.7, -166);
  ctx.moveTo(0, -18);
  ctx.quadraticCurveTo(2 + sway * 0.2, -86, sway * 0.5, -174);
  ctx.stroke();

  // 4. 分层森系墨绿 + 翠绿 + 鎏金高光宏伟树冠（轻量椭圆叠层）
  const crownClusters: Array<[number, number, number, number, string]> = [
    [-76, -168, 56, 40, '#2F4A36'],
    [76, -170, 58, 42, '#2F4A36'],
    [0, -208, 78, 52, '#35543C'],
    [-52, -196, 54, 38, '#3E5C43'],
    [54, -196, 54, 38, '#3E5C43'],
    [0, -180, 68, 44, '#4C734D'],
    [-36, -214, 42, 30, '#6B9B59'],
    [38, -212, 42, 30, '#6B9B59'],
    [0, -228, 48, 30, '#A3D977'],
  ];
  for (let i = 0; i < crownClusters.length; i++) {
    const [cx, cy, rx, ry, col] = crownClusters[i];
    const localSway = sway * (0.75 + (i % 3) * 0.14);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.ellipse(cx + localSway, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // 树冠外轮廓与世界树圣光高光点
  ctx.fillStyle = `rgba(254, 249, 195, ${0.42 * pulse})`;
  ctx.beginPath();
  ctx.ellipse(sway * 0.9, -224, 38, 16, 0, 0, Math.PI * 2);
  ctx.fill();

  const goldDots: Array<[number, number, number]> = [
    [-68, -172, 4.2],
    [66, -176, 4.4],
    [-28, -208, 4.8],
    [32, -210, 4.5],
    [0, -234, 5.2],
    [-86, -158, 3.6],
    [84, -162, 3.8],
  ];
  ctx.fillStyle = '#E5C158';
  for (let i = 0; i < goldDots.length; i++) {
    const [gx, gy, gr] = goldDots[i];
    const tw = 0.65 + 0.35 * Math.sin(frame * 0.22 + i * 1.4);
    ctx.globalAlpha = fadeOut * tw;
    ctx.beginPath();
    ctx.arc(gx + sway * 0.85, gy, gr * tw, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function drawMiniTianxiSummon(
  ctx: CanvasRenderingContext2D,
  s: GameState['summons'][number],
  frame: number,
): void {
  const bob = Math.sin(frame * 0.16 + s.id) * 5;
  const pulse = 0.88 + Math.sin(frame * 0.22 + s.id) * 0.12;
  ctx.save();
  ctx.translate(s.x, s.y - s.z + bob);
  ctx.scale(s.facing, 1);

  // 底部轻量音律悬浮光环
  ctx.strokeStyle = 'rgba(196, 181, 253, 0.55)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.ellipse(0, 12, 16 * pulse, 5.5 * pulse, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Q 版悬浮小恬溪柔和星紫光晕
  const glow = ctx.createRadialGradient(0, -12, 4, 0, -12, 27 * pulse);
  glow.addColorStop(0, 'rgba(233, 213, 255, 0.42)');
  glow.addColorStop(0.6, 'rgba(196, 181, 253, 0.2)');
  glow.addColorStop(1, 'rgba(196, 181, 253, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, -12, 27 * pulse, 0, Math.PI * 2);
  ctx.fill();

  // 小银紫披发 + 发丝高光
  ctx.fillStyle = '#C8BFD8';
  ctx.beginPath();
  ctx.arc(-2, -18, 12, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(-6, -8, 8, 11, 0.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(236, 231, 246, 0.85)';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(-2, -20, 8, -2.2, -0.6);
  ctx.stroke();

  // 小脸与小身子
  ctx.fillStyle = '#F9E8E2';
  ctx.beginPath();
  ctx.arc(2, -16, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#6B7FA6';
  ctx.fillRect(4.5, -17.5, 4, 2.5);

  ctx.fillStyle = '#2A293D';
  ctx.beginPath();
  ctx.roundRect(-6, -8, 12, 14, 4);
  ctx.fill();

  // 脑后小黑蝴蝶结
  ctx.fillStyle = '#1E1D2E';
  ctx.fillRect(-12, -20, 5, 5);

  // 右侧漂浮微型星芒点缀
  const sx = 16;
  const sy = -22 + Math.sin(frame * 0.25 + s.id * 2) * 3;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.beginPath();
  ctx.moveTo(sx, sy - 4.5);
  ctx.lineTo(sx + 1.3, sy - 1.3);
  ctx.lineTo(sx + 4.5, sy);
  ctx.lineTo(sx + 1.3, sy + 1.3);
  ctx.lineTo(sx, sy + 4.5);
  ctx.lineTo(sx - 1.3, sy + 1.3);
  ctx.lineTo(sx - 4.5, sy);
  ctx.lineTo(sx - 1.3, sy - 1.3);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function getDomainClashTheme(f: Fighter): { primary: string; secondary: string; glow: string } {
  const kind = f.config.domainSkill?.kind;
  if (kind === 'spatial_rift') {
    return { primary: '#A78BFA', secondary: '#7DD3FC', glow: 'rgba(167, 139, 250, 0.55)' };
  }
  if (kind === 'star_nebula') {
    return { primary: '#F472B6', secondary: '#FDE047', glow: 'rgba(244, 114, 182, 0.55)' };
  }
  return { primary: '#F4B6C2', secondary: '#93C5FD', glow: 'rgba(244, 182, 194, 0.55)' };
}

function drawSingleDomainStage(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
  clashMode: boolean,
): void {
  if (caster.config.domainSkill?.kind === 'shadow_moon') {
    drawShadowMoonDomainStage(ctx, caster, frame, clashMode);
  } else if (caster.config.domainSkill?.kind === 'spatial_rift') {
    drawSpatialDomainStage(ctx, caster, frame, clashMode);
  } else if (caster.config.domainSkill?.kind === 'star_nebula') {
    drawNebulaDomainStage(ctx, caster, frame, clashMode);
  } else {
    drawCatDomainStage(ctx, caster, frame, clashMode);
  }
}

function drawShadowMoonDomainStage(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
  clashMode: boolean,
): void {
  const fade = clashMode
    ? 1
    : Math.min(1, caster.domainFrames / 24, (caster.maxDomainFrames - caster.domainFrames + 12) / 24);
  ctx.save();
  ctx.globalAlpha = 0.96 * Math.max(0.25, fade);

  // 1. 深邃墨紫冷月夜幕
  const sky = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y + 20);
  sky.addColorStop(0, '#07060D');
  sky.addColorStop(0.5, '#130E24');
  sky.addColorStop(1, '#23183D');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y + 20);

  // 2. 高悬冷月与紫黑蚀环
  const moonX = STAGE_WIDTH * 0.5;
  const moonY = 148;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 44, moonX, moonY, 210);
  moonGlow.addColorStop(0, 'rgba(221, 214, 254, 0.55)');
  moonGlow.addColorStop(0.38, 'rgba(157, 107, 240, 0.34)');
  moonGlow.addColorStop(0.75, 'rgba(20, 18, 27, 0.2)');
  moonGlow.addColorStop(1, 'rgba(20, 18, 27, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 210, 0, Math.PI * 2);
  ctx.fill();

  // 月盘（冷银白）+ 暗影蚀月黑盘
  ctx.fillStyle = '#EDE9FE';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 64, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#120E1D';
  ctx.beginPath();
  ctx.arc(moonX + 18 + Math.sin(frame * 0.025) * 3, moonY - 4, 56, 0, Math.PI * 2);
  ctx.fill();

  // 3. 远景流动暗影丝带
  ctx.strokeStyle = 'rgba(157, 107, 240, 0.22)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 4; i++) {
    ctx.beginPath();
    const baseY = 120 + i * 62;
    for (let x = 0; x <= STAGE_WIDTH; x += 64) {
      const y = baseY + Math.sin(x * 0.008 + frame * 0.04 + i * 1.4) * 18;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
  }

  // 4. 漆黑墨池波纹地面
  const floor = ctx.createLinearGradient(0, ARENA_MIN_Y - 12, 0, STAGE_HEIGHT);
  floor.addColorStop(0, '#161224');
  floor.addColorStop(0.45, '#0F0D18');
  floor.addColorStop(1, '#08070E');
  ctx.fillStyle = floor;
  ctx.fillRect(0, ARENA_MIN_Y - 12, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y + 12);

  // 地面暗紫同心墨纹涟漪
  ctx.strokeStyle = 'rgba(157, 107, 240, 0.24)';
  ctx.lineWidth = 2;
  for (let r = 0; r < 5; r++) {
    const phase = ((frame * 1.4 + r * 52) % 260) / 260;
    ctx.globalAlpha = (1 - phase) * 0.32 * fade;
    ctx.beginPath();
    ctx.ellipse(
      STAGE_WIDTH * 0.5,
      (ARENA_MIN_Y + ARENA_MAX_Y) * 0.52,
      120 + phase * 540,
      32 + phase * 150,
      0,
      0,
      Math.PI * 2,
    );
    ctx.stroke();
  }

  ctx.restore();
}

function drawShadowSpiralPool(
  ctx: CanvasRenderingContext2D,
  pool: GameState['shadowPools'][number],
  frame: number,
): void {
  const prog = 1 - pool.remainingFrames / Math.max(1, pool.maxFrames);
  const imminent = pool.remainingFrames <= 30;
  const flash = imminent ? 0.65 + 0.35 * Math.sin(frame * 0.75) : 1;

  ctx.save();
  ctx.translate(pool.x, pool.y);

  // 1. 漆黑暗影底池
  const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, pool.currentRadiusX);
  grad.addColorStop(0, 'rgba(12, 10, 18, 0.94)');
  grad.addColorStop(0.72, 'rgba(20, 16, 32, 0.86)');
  grad.addColorStop(0.92, `rgba(124, 58, 237, ${0.55 * flash})`);
  grad.addColorStop(1, 'rgba(157, 107, 240, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.ellipse(0, 0, pool.currentRadiusX, pool.currentRadiusY, 0, 0, Math.PI * 2);
  ctx.fill();

  // 2. 旋转螺旋墨纹（3 条双螺旋臂向外蔓延）
  ctx.strokeStyle = imminent ? `rgba(221, 214, 254, ${0.88 * flash})` : 'rgba(157, 107, 240, 0.72)';
  ctx.lineWidth = imminent ? 3.2 : 2.2;
  const spin = frame * 0.085;
  for (let arm = 0; arm < 3; arm++) {
    ctx.beginPath();
    const steps = 28;
    for (let s = 0; s <= steps; s++) {
      const t = s / steps;
      const a = spin + arm * ((Math.PI * 2) / 3) + t * Math.PI * 3.4;
      const px = Math.cos(a) * pool.currentRadiusX * t * 0.96;
      const py = Math.sin(a) * pool.currentRadiusY * t * 0.96;
      if (s === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
  }

  // 3. 外圈扩散预警边缘（临近 3s 结束时亮紫闪烁提示冲天爆裂）
  ctx.strokeStyle = imminent ? '#DDD6FE' : '#7C3AED';
  ctx.lineWidth = imminent ? 3.5 : 2;
  ctx.globalAlpha = 0.75 * flash;
  ctx.beginPath();
  ctx.ellipse(0, 0, pool.currentRadiusX, pool.currentRadiusY, 0, 0, Math.PI * 2);
  ctx.stroke();

  // 4. 池面沸腾紫黑气泡
  for (let b = 0; b < 7; b++) {
    const ba = (b * 1.9 + frame * 0.04) % (Math.PI * 2);
    const br = ((b * 0.27 + prog * 1.3) % 0.85) + 0.1;
    const bx = Math.cos(ba) * pool.currentRadiusX * br;
    const by = Math.sin(ba) * pool.currentRadiusY * br;
    const rad = 3.5 + ((frame + b * 11) % 14) * 0.32;
    ctx.fillStyle = b % 2 === 0 ? 'rgba(157, 107, 240, 0.65)' : 'rgba(12, 10, 18, 0.85)';
    ctx.beginPath();
    ctx.arc(bx, by, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.restore();
}

function buildDomainClashRiftPoly(
  riftX: number,
  frame: number,
  jitterAmp: number,
): Array<{ x: number; y: number }> {
  const segs = 14;
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const y = t * STAGE_HEIGHT;
    const edgeWeight = Math.sin(t * Math.PI);
    const wave =
      Math.sin(frame * 0.52 + i * 2.15) * jitterAmp +
      Math.cos(frame * 1.15 - i * 1.65) * (jitterAmp * 0.45);
    pts.push({
      x: Math.max(24, Math.min(STAGE_WIDTH - 24, riftX + wave * (0.35 + 0.65 * edgeWeight))),
      y,
    });
  }
  return pts;
}

function drawBarrierCracks(
  ctx: CanvasRenderingContext2D,
  side: 'left' | 'right',
  riftX: number,
  progress: number,
  color: string,
): void {
  ctx.save();
  const cx = side === 'left' ? riftX * 0.52 : riftX + (STAGE_WIDTH - riftX) * 0.48;
  const cy = STAGE_HEIGHT * 0.48;
  ctx.globalAlpha = Math.min(1, 0.45 + progress * 0.55);
  ctx.fillStyle = `rgba(255, 255, 255, ${0.14 + progress * 0.28})`;
  ctx.fillRect(side === 'left' ? 0 : riftX, 0, side === 'left' ? riftX : STAGE_WIDTH - riftX, STAGE_HEIGHT);

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.6;
  for (let i = 0; i < 9; i++) {
    const ang = (i / 9) * Math.PI * 2 + 0.25;
    const len = (180 + (i % 3) * 110) * (0.55 + progress * 0.7);
    const mx = cx + Math.cos(ang + 0.14) * len * 0.52;
    const my = cy + Math.sin(ang + 0.14) * len * 0.52;
    const ex = cx + Math.cos(ang) * len;
    const ey = cy + Math.sin(ang) * len;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(mx, my);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = color;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(mx + Math.cos(ang - 0.5) * len * 0.34, my + Math.sin(ang - 0.5) * len * 0.34);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.4;
  }
  ctx.restore();
}

/** 领域对抗背景层：双领域沿动态空间裂痕各占半屏，随投入能量实时拉锯偏移 */
function drawDomainClashStage(ctx: CanvasRenderingContext2D, state: GameState): void {
  const clash = state.domainClash;
  if (!clash) return;
  const [f0, f1] = state.fighters;
  const leftTheme = getDomainClashTheme(f0);
  const rightTheme = getDomainClashTheme(f1);

  const riftX = Math.max(48, Math.min(STAGE_WIDTH - 48, STAGE_WIDTH * (0.5 + clash.balance * 0.34)));
  const recentPulse =
    state.frame - clash.lastInjectFrame[0] < 10 || state.frame - clash.lastInjectFrame[1] < 10;
  const jitterAmp = clash.phase === 'resolving' ? 22 : recentPulse ? 18 : 11;
  const poly = buildDomainClashRiftPoly(riftX, state.frame, jitterAmp);
  const resolveProg =
    clash.phase === 'resolving' ? 1 - clash.remainingFrames / Math.max(1, clash.maxFrames) : 0;

  // 1. 左半屏：1P 领域
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, 0);
  for (const pt of poly) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(0, STAGE_HEIGHT);
  ctx.closePath();
  ctx.clip();
  drawSingleDomainStage(ctx, f0, state.frame, true);
  if (clash.phase === 'resolving' && (clash.winner === 1 || clash.winner === 'draw')) {
    drawBarrierCracks(ctx, 'left', riftX, resolveProg, leftTheme.primary);
  }
  ctx.restore();

  // 2. 右半屏：2P 领域
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(STAGE_WIDTH, 0);
  for (const pt of poly) ctx.lineTo(pt.x, pt.y);
  ctx.lineTo(STAGE_WIDTH, STAGE_HEIGHT);
  ctx.closePath();
  ctx.clip();
  drawSingleDomainStage(ctx, f1, state.frame, true);
  if (clash.phase === 'resolving' && (clash.winner === 0 || clash.winner === 'draw')) {
    drawBarrierCracks(ctx, 'right', riftX, resolveProg, rightTheme.primary);
  }
  ctx.restore();

  // 3. 双方脚下蓄力结界法阵与冲天气柱（画在角色背后）
  for (let p = 0; p < 2; p++) {
    const f = state.fighters[p];
    const theme = p === 0 ? leftTheme : rightTheme;
    const spent = clash.spentEnergy[p];
    const pulseBoost = state.frame - clash.lastInjectFrame[p] < 12 ? 1.25 : 1;
    const radius = (68 + Math.min(48, spent * 7)) * pulseBoost;

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const pillarGrad = ctx.createLinearGradient(f.x, f.y + 10, f.x, f.y - 310);
    pillarGrad.addColorStop(0, theme.glow);
    pillarGrad.addColorStop(0.55, `${theme.secondary}33`);
    pillarGrad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(f.x - radius * 0.72, f.y - 310, radius * 1.44, 320);

    ctx.strokeStyle = theme.primary;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, radius, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = theme.secondary;
    ctx.lineWidth = 1.6;
    ctx.setLineDash([10, 8]);
    ctx.lineDashOffset = (p === 0 ? -1 : 1) * state.frame * 2.4;
    ctx.beginPath();
    ctx.ellipse(f.x, f.y, radius * 0.72, radius * 0.24, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }
}

/** 领域对抗前景层：双方对波光束、中央空间裂痕电弧与中心能量奇点 */
function drawDomainClashForeground(ctx: CanvasRenderingContext2D, state: GameState): void {
  const clash = state.domainClash;
  if (!clash) return;
  const [f0, f1] = state.fighters;
  const leftTheme = getDomainClashTheme(f0);
  const rightTheme = getDomainClashTheme(f1);

  const riftX = Math.max(48, Math.min(STAGE_WIDTH - 48, STAGE_WIDTH * (0.5 + clash.balance * 0.34)));
  const coreY = 445;
  const recentP0 = state.frame - clash.lastInjectFrame[0] < 10;
  const recentP1 = state.frame - clash.lastInjectFrame[1] < 10;
  const jitterAmp = clash.phase === 'resolving' ? 22 : recentP0 || recentP1 ? 18 : 11;
  const poly = buildDomainClashRiftPoly(riftX, state.frame, jitterAmp);

  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  // 1. 左右对波光束从角色胸前汇聚至中央奇点
  const leftBeamW = 14 + Math.min(26, clash.spentEnergy[0] * 3.5) + (recentP0 ? 12 : 0);
  const rightBeamW = 14 + Math.min(26, clash.spentEnergy[1] * 3.5) + (recentP1 ? 12 : 0);

  const drawBeam = (
    sx: number,
    sy: number,
    ex: number,
    ey: number,
    w: number,
    theme: { primary: string; secondary: string },
  ) => {
    const grad = ctx.createLinearGradient(sx, sy, ex, ey);
    grad.addColorStop(0, `${theme.secondary}55`);
    grad.addColorStop(0.55, `${theme.primary}CC`);
    grad.addColorStop(1, '#FFFFFF');
    ctx.strokeStyle = grad;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = Math.max(3, w * 0.34);
    ctx.beginPath();
    ctx.moveTo(sx, sy);
    ctx.lineTo(ex, ey);
    ctx.stroke();
  };

  drawBeam(f0.x + 34, f0.y - 72, riftX, coreY, leftBeamW, leftTheme);
  drawBeam(f1.x - 34, f1.y - 72, riftX, coreY, rightBeamW, rightTheme);

  // 2. 中央动态空间裂痕：双色外晕 + 闪电枝杈 + 白炽裂心
  const riftGrad = ctx.createLinearGradient(riftX - 28, 0, riftX + 28, 0);
  riftGrad.addColorStop(0, leftTheme.primary);
  riftGrad.addColorStop(0.5, '#FFFFFF');
  riftGrad.addColorStop(1, rightTheme.primary);

  ctx.strokeStyle = riftGrad;
  ctx.lineWidth = recentP0 || recentP1 ? 22 : 14;
  ctx.globalAlpha = 0.62;
  ctx.beginPath();
  poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // 两侧跃动电弧枝杈
  ctx.globalAlpha = 0.85;
  for (let i = 2; i < poly.length - 2; i += 2) {
    const pt = poly[i];
    const dir = (i + Math.floor(state.frame / 3)) % 2 === 0 ? 1 : -1;
    const len = 34 + ((state.frame * 13 + i * 29) % 44);
    const midX = pt.x + dir * len * 0.55;
    const midY = pt.y + Math.sin(state.frame * 0.9 + i) * 22;
    const endX = pt.x + dir * len;
    const endY = midY + Math.cos(state.frame * 0.7 - i) * 24;
    ctx.strokeStyle = dir < 0 ? leftTheme.secondary : rightTheme.secondary;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(pt.x, pt.y);
    ctx.lineTo(midX, midY);
    ctx.lineTo(endX, endY);
    ctx.stroke();
  }

  // 纯白裂痕核心
  ctx.globalAlpha = 0.96;
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = recentP0 || recentP1 ? 5.5 : 3.6;
  ctx.beginPath();
  poly.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
  ctx.stroke();

  // 3. 中央对撞奇点球与十字光耀
  const orbR = 34 + Math.sin(state.frame * 0.6) * 5 + (recentP0 || recentP1 ? 18 : 0);
  const orbGrad = ctx.createRadialGradient(riftX, coreY, 4, riftX, coreY, orbR * 2.1);
  orbGrad.addColorStop(0, '#FFFFFF');
  orbGrad.addColorStop(0.35, clash.balance >= 0 ? leftTheme.primary : rightTheme.primary);
  orbGrad.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = orbGrad;
  ctx.beginPath();
  ctx.arc(riftX, coreY, orbR * 2.1, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 2.4;
  const flareLen = orbR * 2.3;
  ctx.beginPath();
  ctx.moveTo(riftX - flareLen, coreY);
  ctx.lineTo(riftX + flareLen, coreY);
  ctx.moveTo(riftX, coreY - flareLen * 0.85);
  ctx.lineTo(riftX, coreY + flareLen * 0.85);
  ctx.stroke();

  // 4. 结算定格瞬间白闪
  if (clash.phase === 'resolving') {
    const prog = clash.remainingFrames / Math.max(1, clash.maxFrames);
    ctx.fillStyle = `rgba(255, 255, 255, ${0.42 * prog})`;
    ctx.fillRect(0, 0, STAGE_WIDTH, STAGE_HEIGHT);
  }
  ctx.restore();
}

let lastDomainClashParticleFrame = -1;
const domainClashSeenEffects = new Set<number>();

function stepDomainClashParticles(state: GameState): void {
  if (state.frame === lastDomainClashParticleFrame) return;
  if (state.frame < lastDomainClashParticleFrame) {
    domainClashSeenEffects.clear();
  }
  lastDomainClashParticleFrame = state.frame;

  const clash = state.domainClash;
  const [f0, f1] = state.fighters;
  const leftTheme = getDomainClashTheme(f0);
  const rightTheme = getDomainClashTheme(f1);

  if (clash && clash.phase === 'active' && state.frame % 2 === 0) {
    const riftX = Math.max(48, Math.min(STAGE_WIDTH - 48, STAGE_WIDTH * (0.5 + clash.balance * 0.34)));
    emitDomainClashRiftSparks(riftX, STAGE_HEIGHT, leftTheme.primary, rightTheme.primary);
  }

  for (const e of state.effects) {
    if (domainClashSeenEffects.has(e.id)) continue;
    if (e.kind === 'domainClashPulse') {
      domainClashSeenEffects.add(e.id);
      emitDomainClashInjectPulse(e.x, e.y - e.z, e.color, e.facing ?? 1);
    } else if (e.kind === 'domainClashShatter') {
      domainClashSeenEffects.add(e.id);
      const loserSide: 'left' | 'right' | 'both' =
        e.facing === 1 ? 'right' : e.facing === -1 ? 'left' : 'both';
      const loserColor =
        loserSide === 'left'
          ? leftTheme.primary
          : loserSide === 'right'
            ? rightTheme.primary
            : '#FDE047';
      emitDomainClashShatter(e.x, STAGE_WIDTH, STAGE_HEIGHT, loserColor, e.color, loserSide);
    }
  }
  if (domainClashSeenEffects.size > 120) domainClashSeenEffects.clear();
}

function drawCatDomainStage(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
  clashMode = false,
): void {
  const fade = clashMode ? 1 : Math.min(1, caster.domainFrames / 20);
  ctx.save();

  // 1. 深靛紫夜樱天空
  const skyGrad = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y);
  skyGrad.addColorStop(0, '#0C1026');
  skyGrad.addColorStop(0.55, '#1D1E42');
  skyGrad.addColorStop(1, '#3B2854');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y + 20);

  // 2. 巨大樱月 + 旋转结界法阵
  const moonX = STAGE_WIDTH * 0.5;
  const moonY = 152;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 18, moonX, moonY, 170);
  moonGlow.addColorStop(0, 'rgba(255, 241, 242, 0.92)');
  moonGlow.addColorStop(0.42, 'rgba(244, 182, 194, 0.48)');
  moonGlow.addColorStop(1, 'rgba(244, 182, 194, 0)');
  ctx.fillStyle = moonGlow;
  ctx.beginPath();
  ctx.arc(moonX, moonY, 170, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFF1F2';
  ctx.beginPath();
  ctx.arc(moonX, moonY, 74, 0, Math.PI * 2);
  ctx.fill();

  // 缓慢旋转的樱粉结界环
  ctx.save();
  ctx.translate(moonX, moonY);
  ctx.rotate(frame * 0.008);
  ctx.strokeStyle = 'rgba(244, 182, 194, 0.72)';
  ctx.lineWidth = 2.5;
  ctx.setLineDash([14, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 108, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = 'rgba(147, 197, 253, 0.45)';
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 126, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  // 3. 远景连绵山影与神社轮廓
  ctx.fillStyle = '#171936';
  ctx.beginPath();
  ctx.moveTo(0, ARENA_MIN_Y);
  ctx.lineTo(0, 295);
  ctx.quadraticCurveTo(220, 230, 440, 288);
  ctx.quadraticCurveTo(680, 245, 920, 282);
  ctx.quadraticCurveTo(1120, 232, STAGE_WIDTH, 286);
  ctx.lineTo(STAGE_WIDTH, ARENA_MIN_Y);
  ctx.closePath();
  ctx.fill();

  // 4. 远景「猫野大行军」：缓缓奔跑/列队巡游的白色灵猫剪影！
  for (let i = 0; i < 6; i++) {
    const speed = 1.35 + (i % 3) * 0.45;
    const cx = ((i * 230 + frame * speed) % (STAGE_WIDTH + 140)) - 70;
    const bob = Math.abs(Math.sin(frame * 0.14 + i * 1.4)) * 7;
    const cy = 338 - bob;
    const s = 0.75 + (i % 3) * 0.18;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(s, s);
    ctx.fillStyle = 'rgba(248, 250, 252, 0.34)';
    // 猫身 + 猫头 + 尖耳 + 翘尾
    ctx.beginPath();
    ctx.ellipse(0, 0, 28, 14, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(24, -10, 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(16, -18);
    ctx.lineTo(20, -30);
    ctx.lineTo(25, -19);
    ctx.moveTo(24, -19);
    ctx.lineTo(31, -30);
    ctx.lineTo(33, -16);
    ctx.fill();
    ctx.strokeStyle = 'rgba(248, 250, 252, 0.38)';
    ctx.lineWidth = 4.5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-24, -4);
    ctx.quadraticCurveTo(-40, -24, -30, -34);
    ctx.stroke();
    ctx.restore();
  }

  // 5. 两侧朱红神社鸟居 + 石灯笼
  for (const tx of [210, STAGE_WIDTH - 210]) {
    ctx.fillStyle = '#9F1239';
    ctx.fillRect(tx - 66, 224, 14, 162);
    ctx.fillRect(tx + 52, 224, 14, 162);
    ctx.fillStyle = '#BE123C';
    ctx.fillRect(tx - 84, 214, 168, 14);
    ctx.fillStyle = '#1E1B3A';
    ctx.fillRect(tx - 88, 208, 176, 8);
    ctx.fillStyle = '#9F1239';
    ctx.fillRect(tx - 74, 252, 148, 10);
  }
  for (const lx of [390, STAGE_WIDTH - 390]) {
    ctx.fillStyle = '#2A2F4F';
    ctx.fillRect(lx - 6, 318, 12, 66);
    ctx.fillRect(lx - 14, 304, 28, 16);
    ctx.fillStyle = '#FDE68A';
    ctx.fillRect(lx - 7, 307, 14, 10);
    ctx.fillStyle = '#1E243B';
    ctx.beginPath();
    ctx.moveTo(lx - 20, 305);
    ctx.lineTo(lx, 290);
    ctx.lineTo(lx + 20, 305);
    ctx.closePath();
    ctx.fill();
  }

  // 6. 神社夜樱石板战斗地面（透视石砖 + 中央猫爪纹章 + 发光结界边界）
  const floorGrad = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  floorGrad.addColorStop(0, '#222645');
  floorGrad.addColorStop(0.55, '#191C36');
  floorGrad.addColorStop(1, '#101225');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  // 石板透视网格线
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
  ctx.lineWidth = 1.5;
  for (let y = ARENA_MIN_Y + 42; y < STAGE_HEIGHT; y += 52) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STAGE_WIDTH, y);
    ctx.stroke();
  }
  for (let i = -5; i <= 5; i++) {
    ctx.beginPath();
    ctx.moveTo(STAGE_WIDTH / 2 + i * 115, ARENA_MIN_Y);
    ctx.lineTo(STAGE_WIDTH / 2 + i * 190, STAGE_HEIGHT);
    ctx.stroke();
  }

  // 地面中央巨型半透明樱粉猫爪领域法阵（呼吸发光 + 外圈符文旋转）
  const pulse = 0.85 + Math.sin(frame * 0.08) * 0.15;
  ctx.save();
  ctx.translate(STAGE_WIDTH / 2, (ARENA_MIN_Y + ARENA_MAX_Y) / 2);
  ctx.strokeStyle = `rgba(244, 182, 194, ${0.42 * fade * pulse})`;
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 260, 88, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.strokeStyle = `rgba(147, 197, 253, ${0.26 * fade * pulse})`;
  ctx.lineWidth = 1.8;
  ctx.setLineDash([18, 12]);
  ctx.lineDashOffset = -frame * 1.1;
  ctx.beginPath();
  ctx.ellipse(0, 0, 294, 100, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = `rgba(244, 182, 194, ${0.11 * fade * pulse})`;
  ctx.beginPath();
  ctx.ellipse(0, 8, 72, 26, 0, 0, Math.PI * 2);
  ctx.fill();
  for (const [ox, oy] of [
    [-86, -24],
    [-30, -38],
    [30, -38],
    [86, -24],
  ]) {
    ctx.beginPath();
    ctx.ellipse(ox, oy, 26, 13, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // 发光结界边界线
  ctx.strokeStyle = `rgba(244, 182, 194, ${0.72 * fade})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ARENA_MIN_X, ARENA_MIN_Y);
  ctx.lineTo(ARENA_MAX_X, ARENA_MIN_Y);
  ctx.moveTo(ARENA_MIN_X, ARENA_MAX_Y);
  ctx.lineTo(ARENA_MAX_X, ARENA_MAX_Y);
  ctx.stroke();

  // 7. 漫天飘落樱花花瓣与星尘
  for (let i = 0; i < 26; i++) {
    const px = ((i * 157 + frame * (2.0 + (i % 3) * 0.6)) % (STAGE_WIDTH + 80)) - 40;
    const py = ((i * 89 + frame * (1.5 + (i % 4) * 0.45)) % (STAGE_HEIGHT - 40)) + 20;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(frame * 0.05 + i);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(255, 241, 242, 0.78)' : 'rgba(244, 182, 194, 0.72)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 7.5, 3.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  ctx.restore();
}

function drawStar5Path(ctx: CanvasRenderingContext2D, r: number, innerRatio = 0.44): void {
  const inner = r * innerRatio;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 === 0 ? r : inner;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

/** 晓月鴣糸独立领域「领域展开·千系裂空」：冷冽银黑/暗紫裂空结界 + 纵横发光空间丝线 + 碎裂镜面地面 */
function drawSpatialDomainStage(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
  clashMode = false,
): void {
  const fade = clashMode ? 1 : Math.min(1, caster.domainFrames / 20);
  ctx.save();

  // 深邃冷峻银黑/暗紫裂空穹顶
  const skyGrad = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y + 30);
  skyGrad.addColorStop(0, '#050610');
  skyGrad.addColorStop(0.45, '#0F0D24');
  skyGrad.addColorStop(0.82, '#1B1538');
  skyGrad.addColorStop(1, '#261E4A');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y + 20);

  // 高空冷月裂环（被空间切线切开的银白残月光晕）
  const moonX = STAGE_WIDTH * 0.5;
  const moonY = 148;
  const moonGlow = ctx.createRadialGradient(moonX, moonY, 16, moonX, moonY, 195);
  moonGlow.addColorStop(0, `rgba(224, 242, 254, ${0.22 * fade})`);
  moonGlow.addColorStop(0.45, `rgba(167, 139, 250, ${0.14 * fade})`);
  moonGlow.addColorStop(1, 'rgba(15, 13, 36, 0)');
  ctx.fillStyle = moonGlow;
  ctx.fillRect(moonX - 200, moonY - 200, 400, 400);

  // 背景纵横交错的极细发光空间丝线（轻量 18 条，零 shadowBlur）
  ctx.lineCap = 'round';
  for (let i = 0; i < 18; i++) {
    const drift = Math.sin(frame * 0.018 + i * 1.37) * 28;
    const x1 = ((i * 173 + 40) % (STAGE_WIDTH + 160)) - 80 + drift;
    const y1 = 0;
    const x2 = x1 + ((i % 2 === 0 ? 1 : -1) * (160 + (i % 4) * 55));
    const y2 = ARENA_MIN_Y + 12;
    ctx.strokeStyle = i % 3 === 0 ? '#7DD3FC' : i % 3 === 1 ? '#A78BFA' : '#E2E8F0';
    ctx.globalAlpha = (0.09 + 0.06 * Math.sin(frame * 0.05 + i)) * fade;
    ctx.lineWidth = i % 4 === 0 ? 1.4 : 0.85;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;

  // 裂空结界地面（深灰曜石 + 冰蓝/银紫透视空间网格）
  const floorGrad = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  floorGrad.addColorStop(0, '#16142B');
  floorGrad.addColorStop(0.55, '#100E20');
  floorGrad.addColorStop(1, '#090814');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  // 透视空间切分线
  ctx.strokeStyle = `rgba(125, 211, 252, ${0.14 * fade})`;
  ctx.lineWidth = 1;
  for (let row = 0; row <= 4; row++) {
    const y = ARENA_MIN_Y + (row / 4) * (ARENA_MAX_Y - ARENA_MIN_Y);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(STAGE_WIDTH, y);
    ctx.stroke();
  }
  ctx.strokeStyle = `rgba(167, 139, 250, ${0.12 * fade})`;
  for (let col = -5; col <= 5; col++) {
    const topX = STAGE_WIDTH * 0.5 + col * 110;
    const botX = STAGE_WIDTH * 0.5 + col * 185;
    ctx.beginPath();
    ctx.moveTo(topX, ARENA_MIN_Y);
    ctx.lineTo(botX, STAGE_HEIGHT);
    ctx.stroke();
  }

  // 地平线极细银白冰蓝结界线
  ctx.strokeStyle = `rgba(224, 242, 254, ${0.42 * fade})`;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, ARENA_MIN_Y);
  ctx.lineTo(STAGE_WIDTH, ARENA_MIN_Y);
  ctx.stroke();

  // 顶部冷冽领域标牌（对抗半屏模式下隐藏单人标牌，由中央拔河 HUD 接管）
  if (!clashMode) {
    const remainSec = (caster.domainFrames / 60).toFixed(1);
    ctx.globalAlpha = 0.9 * fade;
    ctx.fillStyle = 'rgba(10, 9, 26, 0.72)';
    ctx.fillRect(STAGE_WIDTH / 2 - 148, 84, 296, 26);
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(STAGE_WIDTH / 2 - 148, 84, 296, 26);
    ctx.fillStyle = '#E0F2FE';
    ctx.font = '700 13px "Segoe UI", "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`领域展开 · 千系裂空   ${remainSec}s`, STAGE_WIDTH / 2, 101);
  }
  ctx.restore();
}

/** 晓月鴣糸宿傩式直线空间斩渲染：极细预警切线 -> 瞬闪黑紫空间断层裂痕 + 纯白/冰蓝锋刃切线 */
function drawSpatialSlashes(ctx: CanvasRenderingContext2D, state: GameState): void {
  ctx.save();
  ctx.lineCap = 'round';
  for (const sl of state.spatialSlashes) {
    const dx = sl.x2 - sl.x1;
    const dy = sl.y2 - sl.y1;
    const len = Math.hypot(dx, dy) || 1;
    const nx = -dy / len;
    const ny = dx / len;
    const ux = dx / len;
    const uy = dy / len;

    if (sl.warningFrames > 0) {
      // 预警阶段：极细冰蓝/纯白切线，越临近切裂越锐利清晰
      const p = 1 - sl.warningFrames / Math.max(1, sl.maxWarningFrames);
      const urgent = sl.warningFrames <= 4;
      ctx.save();
      ctx.strokeStyle = urgent ? '#FFFFFF' : '#7DD3FC';
      ctx.globalAlpha = 0.28 + p * 0.62;
      ctx.lineWidth = urgent ? 1.8 : 1.1;
      if (!urgent) {
        ctx.setLineDash([12, 8]);
      }
      ctx.beginPath();
      ctx.moveTo(sl.x1, sl.y1);
      ctx.lineTo(sl.x2, sl.y2);
      ctx.stroke();
      ctx.setLineDash([]);

      // 两端极细锚点菱星提示方向
      ctx.fillStyle = urgent ? '#FFFFFF' : '#C4B5FD';
      ctx.globalAlpha = 0.45 + p * 0.45;
      const r = 2.6 + p * 1.4;
      for (const [ex, ey] of [
        [sl.x1, sl.y1],
        [sl.x2, sl.y2],
      ]) {
        ctx.beginPath();
        ctx.moveTo(ex, ey - r);
        ctx.lineTo(ex + r, ey);
        ctx.lineTo(ex, ey + r);
        ctx.lineTo(ex - r, ey);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      continue;
    }

    // 爆发与黑紫空间断层残痕衰减阶段
    const age = sl.maxLife - sl.life;
    const t = sl.life / Math.max(1, sl.maxLife);
    const isBurst = age <= 4;
    const mx = (sl.x1 + sl.x2) * 0.5;
    const my = (sl.y1 + sl.y2) * 0.5;

    // 1) 黑紫空间断层裂隙（两头尖锐收束成针尖，中段撕开暗黑虚空）
    const riftHalfW = (isBurst ? 6.8 : 4.2) * Math.pow(t, 0.72);
    ctx.globalAlpha = Math.min(0.95, t * 1.18);
    ctx.fillStyle = '#09061B';
    ctx.strokeStyle = '#8B5CF6';
    ctx.lineWidth = isBurst ? 1.5 : 1.0;
    ctx.beginPath();
    ctx.moveTo(sl.x1, sl.y1);
    ctx.lineTo(mx + nx * riftHalfW, my + ny * riftHalfW);
    ctx.lineTo(sl.x2, sl.y2);
    ctx.lineTo(mx - nx * riftHalfW, my - ny * riftHalfW);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2) 冰蓝外沿锋光
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = isBurst ? 0.88 : t * 0.65;
    ctx.lineWidth = isBurst ? 3.8 : 1.9 * t;
    ctx.beginPath();
    ctx.moveTo(sl.x1 - ux * 12, sl.y1 - uy * 12);
    ctx.lineTo(sl.x2 + ux * 12, sl.y2 + uy * 12);
    ctx.stroke();

    // 3) 极细纯白高亮主切线（宿傩式一闪而过的绝对锋利感）
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = isBurst ? 1 : Math.max(0, (t - 0.15) * 1.15);
    ctx.lineWidth = isBurst ? 2.2 : 1.05 * t;
    ctx.beginPath();
    ctx.moveTo(sl.x1 - ux * 20, sl.y1 - uy * 20);
    ctx.lineTo(sl.x2 + ux * 20, sl.y2 + uy * 20);
    ctx.stroke();

    // 4) 爆发前 5 帧的垂直空间碎裂微痕
    if (age <= 5) {
      ctx.strokeStyle = '#E0F2FE';
      ctx.globalAlpha = 0.75 * (1 - age / 6);
      ctx.lineWidth = 1.1;
      for (const ratio of [0.28, 0.5, 0.72]) {
        const px = sl.x1 + dx * ratio;
        const py = sl.y1 + dy * ratio;
        const tick = (ratio === 0.5 ? 11 : 7) * (1 - age / 7);
        ctx.beginPath();
        ctx.moveTo(px - nx * tick, py - ny * tick);
        ctx.lineTo(px + nx * tick, py + ny * tick);
        ctx.stroke();
      }
    }
  }
  ctx.restore();
}

/** 朝凪猫猫独立领域「领域展开·星云迸发」：深邃宇宙星云穹顶 + 旋转星环 + 极光星带 + 地面星光倒影 */
function drawNebulaDomainStage(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
  clashMode = false,
): void {
  const fade = clashMode ? 1 : Math.min(1, caster.domainFrames / 20);
  const nebulaColors = ['#F472B6', '#38BDF8', '#C084FC', '#FDE047', '#34D399'];
  ctx.save();

  const skyGrad = ctx.createLinearGradient(0, 0, 0, ARENA_MIN_Y + 30);
  skyGrad.addColorStop(0, '#07081C');
  skyGrad.addColorStop(0.42, '#16113A');
  skyGrad.addColorStop(0.78, '#2C1754');
  skyGrad.addColorStop(1, '#1E2452');
  ctx.fillStyle = skyGrad;
  ctx.fillRect(0, 0, STAGE_WIDTH, ARENA_MIN_Y + 30);

  const clouds: Array<[number, number, number, string]> = [
    [260 + Math.sin(frame * 0.01) * 28, 128, 220, 'rgba(244, 114, 182, 0.24)'],
    [640 + Math.cos(frame * 0.008) * 32, 152, 265, 'rgba(192, 132, 252, 0.26)'],
    [1010 + Math.sin(frame * 0.012 + 1.5) * 26, 134, 230, 'rgba(56, 189, 248, 0.24)'],
    [480, 245, 200, 'rgba(253, 224, 71, 0.12)'],
  ];
  for (const [cx, cy, rad, col] of clouds) {
    const g = ctx.createRadialGradient(cx, cy, 16, cx, cy, rad);
    g.addColorStop(0, col);
    g.addColorStop(1, 'rgba(15, 23, 42, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.fill();
  }

  const coreX = STAGE_WIDTH * 0.5;
  const coreY = 156;
  const order = [0, 2, 4, 1, 3, 0];
  ctx.save();
  ctx.translate(coreX, coreY);
  ctx.rotate(frame * 0.007);
  ctx.strokeStyle = `rgba(253, 224, 71, ${0.42 * fade})`;
  ctx.lineWidth = 2.4;
  ctx.setLineDash([16, 10]);
  ctx.beginPath();
  ctx.arc(0, 0, 118, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.strokeStyle = `rgba(244, 114, 182, ${0.48 * fade})`;
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  for (let i = 0; i < order.length; i++) {
    const a = -Math.PI / 2 + (order[i] * Math.PI * 2) / 5;
    const vx = Math.cos(a) * 96;
    const vy = Math.sin(a) * 96;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.stroke();
  ctx.rotate(-frame * 0.015);
  ctx.strokeStyle = `rgba(56, 189, 248, ${0.42 * fade})`;
  ctx.lineWidth = 1.8;
  ctx.beginPath();
  ctx.arc(0, 0, 142, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();

  ctx.save();
  ctx.globalAlpha = 0.24 * fade;
  ctx.strokeStyle = '#38BDF8';
  ctx.lineWidth = 22;
  ctx.beginPath();
  ctx.moveTo(0, 268);
  ctx.bezierCurveTo(
    320,
    210 + Math.sin(frame * 0.03) * 24,
    820,
    305 + Math.cos(frame * 0.025) * 24,
    STAGE_WIDTH,
    228,
  );
  ctx.stroke();
  ctx.strokeStyle = '#F472B6';
  ctx.lineWidth = 12;
  ctx.beginPath();
  ctx.moveTo(0, 286);
  ctx.bezierCurveTo(
    360,
    236 + Math.cos(frame * 0.028) * 18,
    860,
    288 + Math.sin(frame * 0.032) * 18,
    STAGE_WIDTH,
    252,
  );
  ctx.stroke();
  ctx.restore();

  for (let i = 0; i < 36; i++) {
    const sx = ((i * 197 + 43) % (STAGE_WIDTH - 40)) + 20;
    const sy = ((i * 83 + 29) % (ARENA_MIN_Y - 36)) + 16;
    const tw = 0.45 + 0.55 * Math.sin(frame * 0.09 + i * 1.7);
    const r = i % 4 === 0 ? 5.2 : 2.6;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.globalAlpha = tw * 0.82 * fade;
    ctx.fillStyle = nebulaColors[i % nebulaColors.length];
    if (i % 4 === 0) {
      ctx.rotate(frame * 0.02 + i);
      drawStar5Path(ctx, r, 0.44);
      ctx.fill();
    } else {
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  const floorGrad = ctx.createLinearGradient(0, ARENA_MIN_Y, 0, STAGE_HEIGHT);
  floorGrad.addColorStop(0, '#1B1945');
  floorGrad.addColorStop(0.55, '#121030');
  floorGrad.addColorStop(1, '#09071A');
  ctx.fillStyle = floorGrad;
  ctx.fillRect(0, ARENA_MIN_Y, STAGE_WIDTH, STAGE_HEIGHT - ARENA_MIN_Y);

  const pulse = 0.84 + Math.sin(frame * 0.09) * 0.16;
  ctx.save();
  ctx.translate(STAGE_WIDTH / 2, (ARENA_MIN_Y + ARENA_MAX_Y) / 2);
  ctx.strokeStyle = `rgba(192, 132, 252, ${0.42 * fade * pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, 280, 92, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = `rgba(56, 189, 248, ${0.32 * fade * pulse})`;
  ctx.lineWidth = 2;
  ctx.setLineDash([16, 12]);
  ctx.lineDashOffset = -frame * 1.4;
  ctx.beginPath();
  ctx.ellipse(0, 0, 320, 106, 0, 0, Math.PI * 2);
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.strokeStyle = `rgba(253, 224, 71, ${0.34 * fade * pulse})`;
  ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = 0; i < order.length; i++) {
    const a = -Math.PI / 2 + frame * 0.004 + (order[i] * Math.PI * 2) / 5;
    const vx = Math.cos(a) * 245;
    const vy = Math.sin(a) * 80;
    if (i === 0) ctx.moveTo(vx, vy);
    else ctx.lineTo(vx, vy);
  }
  ctx.stroke();
  ctx.restore();

  ctx.strokeStyle = `rgba(244, 114, 182, ${0.72 * fade})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(ARENA_MIN_X, ARENA_MIN_Y);
  ctx.lineTo(ARENA_MAX_X, ARENA_MIN_Y);
  ctx.moveTo(ARENA_MIN_X, ARENA_MAX_Y);
  ctx.lineTo(ARENA_MAX_X, ARENA_MAX_Y);
  ctx.stroke();

  ctx.restore();
}

/** 朝凪猫猫 3 技能：屏幕最左端巨大二次元黄色猫头张嘴喷射弹幕雨 */
function drawGiantCatHeadLeft(
  ctx: CanvasRenderingContext2D,
  caster: Fighter,
  frame: number,
): void {
  const maxF = Math.max(1, caster.catHeadRainMaxFrames);
  const rem = caster.catHeadRainFrames;
  const elapsed = maxF - rem;
  const enterT = Math.min(1, elapsed / 14);
  const exitT = Math.min(1, rem / 16);
  const slide = enterT * exitT;
  const rainbow = caster.domainFrames > 0;

  const cx = -110 + slide * 132;
  const cy = (ARENA_MIN_Y + ARENA_MAX_Y) * 0.5 - 24 + Math.sin(frame * 0.16) * 6;
  const jawOpen = 0.72 + Math.sin(frame * 0.45) * 0.22;

  ctx.save();
  ctx.translate(cx, cy);
  ctx.globalAlpha = Math.min(1, slide * 1.15);

  const aura = ctx.createRadialGradient(34, 0, 24, 34, 0, 210);
  aura.addColorStop(0, rainbow ? 'rgba(244, 114, 182, 0.45)' : 'rgba(250, 204, 21, 0.48)');
  aura.addColorStop(0.55, rainbow ? 'rgba(56, 189, 248, 0.22)' : 'rgba(254, 240, 138, 0.2)');
  aura.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(34, 0, 210, 0, Math.PI * 2);
  ctx.fill();

  const outline = rainbow ? '#F472B6' : '#92400E';
  const furMain = '#F6C85F';
  const furShade = '#E2A43B';
  const earInner = '#FDE6C4';

  const earTwitch = Math.sin(frame * 0.35) * 5;
  ctx.fillStyle = furMain;
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4.5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(-26, -110);
  ctx.lineTo(-42 + earTwitch * 0.4, -208);
  ctx.lineTo(36, -142);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = earInner;
  ctx.beginPath();
  ctx.moveTo(-18, -118);
  ctx.lineTo(-30 + earTwitch * 0.3, -182);
  ctx.lineTo(22, -138);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = furMain;
  ctx.beginPath();
  ctx.moveTo(22, -124);
  ctx.lineTo(54 + earTwitch, -214);
  ctx.lineTo(94, -122);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = earInner;
  ctx.beginPath();
  ctx.moveTo(32, -126);
  ctx.lineTo(54 + earTwitch * 0.8, -188);
  ctx.lineTo(80, -126);
  ctx.closePath();
  ctx.fill();

  const headGrad = ctx.createRadialGradient(26, -34, 20, 12, 0, 152);
  headGrad.addColorStop(0, '#FCE08B');
  headGrad.addColorStop(0.68, furMain);
  headGrad.addColorStop(1, furShade);
  ctx.fillStyle = headGrad;
  ctx.beginPath();
  ctx.ellipse(10, 0, 126, 134, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = '#D97706';
  for (const [tx, ty, tw, th] of [
    [22, -116, 18, 36],
    [48, -112, 16, 32],
    [-4, -112, 16, 30],
  ]) {
    ctx.beginPath();
    ctx.ellipse(tx, ty, tw * 0.45, th * 0.5, 0.18, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(68, -42, 24, 26, -0.08, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#38BDF8';
  ctx.beginPath();
  ctx.ellipse(73, -41, 15, 19, -0.05, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#1D4ED8';
  ctx.beginPath();
  ctx.ellipse(75, -42, 8, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(67, -49, 6, 0, Math.PI * 2);
  ctx.arc(80, -34, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(251, 113, 133, 0.42)';
  ctx.beginPath();
  ctx.ellipse(38, -8, 22, 11, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#92400E';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  for (const wy of [-16, -2, 12]) {
    ctx.beginPath();
    ctx.moveTo(14, wy);
    ctx.lineTo(-28, wy + wy * 0.25);
    ctx.stroke();
  }

  ctx.fillStyle = '#FB7185';
  ctx.beginPath();
  ctx.moveTo(110, -14);
  ctx.lineTo(122, -6);
  ctx.lineTo(110, 2);
  ctx.closePath();
  ctx.fill();

  const mouthRx = 44 + jawOpen * 16;
  const mouthRy = 42 + jawOpen * 22;
  ctx.fillStyle = '#7F1D1D';
  ctx.strokeStyle = outline;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.ellipse(94, 42, mouthRx, mouthRy, 0.1, -Math.PI * 0.65, Math.PI * 0.65);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const mGlow = ctx.createRadialGradient(112, 42, 6, 108, 42, 58);
  mGlow.addColorStop(0, '#FFFFFF');
  mGlow.addColorStop(0.45, rainbow ? '#F472B6' : '#FDE047');
  mGlow.addColorStop(1, 'rgba(250, 204, 21, 0)');
  ctx.fillStyle = mGlow;
  ctx.beginPath();
  ctx.arc(110, 42, 58, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(94, 4);
  ctx.lineTo(106, 22);
  ctx.lineTo(112, 6);
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = rainbow ? 'rgba(56, 189, 248, 0.78)' : 'rgba(254, 240, 138, 0.85)';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.ellipse(134, 42, 16 + Math.sin(frame * 0.5) * 6, 62 + Math.cos(frame * 0.4) * 8, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.restore();
}

function drawWarningZone(
  ctx: CanvasRenderingContext2D,
  wz: WarningZone,
  frame: number,
): void {
  const progress = 1 - wz.timer / Math.max(1, wz.maxTimer);
  const pulse = 0.72 + Math.sin(frame * 0.4) * 0.16;
  ctx.save();
  ctx.translate(wz.x, wz.y);

  if (wz.kind === 'shadow_cross' || wz.kind === 'shadow_tentacle_pierce' || wz.kind === 'shadow_tentacle_slap') {
    const isCross = wz.kind === 'shadow_cross';
    const isSlap = wz.kind === 'shadow_tentacle_slap';
    // 漆黑墨雾预警底圈
    ctx.fillStyle = `rgba(18, 14, 28, ${0.32 + progress * 0.44})`;
    ctx.strokeStyle = isSlap ? '#7C3AED' : '#9D6BF0';
    ctx.lineWidth = 2.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX, wz.radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 内缩紧迫蓄力环
    const inner = Math.max(0.12, 1 - progress * 0.85);
    ctx.strokeStyle = `rgba(221, 214, 254, ${0.45 + progress * 0.5})`;
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX * inner, wz.radiusY * inner, 0, 0, Math.PI * 2);
    ctx.stroke();

    if (isCross) {
      // 2 技 X 形交叉裂纹预警线
      ctx.strokeStyle = `rgba(157, 107, 240, ${0.55 + progress * 0.45})`;
      ctx.lineWidth = 3.2;
      const rx = wz.radiusX * (0.45 + progress * 0.5);
      const ry = wz.radiusY * (0.45 + progress * 0.5);
      ctx.beginPath();
      ctx.moveTo(-rx, -ry);
      ctx.lineTo(rx, ry);
      ctx.moveTo(rx, -ry);
      ctx.lineTo(-rx, ry);
      ctx.stroke();
    } else if (isSlap) {
      // 拍击触手：横扫弧形预警
      ctx.strokeStyle = `rgba(196, 181, 253, ${0.5 + progress * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.ellipse(0, 0, wz.radiusX * 0.78, wz.radiusY * 0.78, 0, -0.4, Math.PI + 0.4);
      ctx.stroke();
    } else {
      // 穿刺触手：中心破土黑雾涡与尖刺提示
      ctx.fillStyle = `rgba(157, 107, 240, ${0.3 + progress * 0.55})`;
      ctx.beginPath();
      ctx.moveTo(-14, 0);
      ctx.lineTo(0, -28 * progress - 8);
      ctx.lineTo(14, 0);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
    return;
  }

  if (wz.kind === 'root_spike') {
    // 绘绘骷 1 技能：0.35s 地脉土裂 + 金绿根须预警圈（清晰提示可跳/瞬步躲）
    ctx.fillStyle = `rgba(62, 92, 67, ${0.18 + progress * 0.28})`;
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX, wz.radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 内扩蓄力金绿圆
    ctx.fillStyle = `rgba(229, 193, 88, ${0.18 + progress * 0.38})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX * progress, wz.radiusY * progress, 0, 0, Math.PI * 2);
    ctx.fill();

    // 土裂放射纹 + 扭动金绿根须
    ctx.strokeStyle = '#3B281B';
    ctx.lineWidth = 2.6;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + 0.3;
      const r = (0.35 + progress * 0.62);
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * wz.radiusX * r, Math.sin(a) * wz.radiusY * r);
      ctx.stroke();
    }
    ctx.strokeStyle = `rgba(229, 193, 88, ${0.75 * pulse})`;
    ctx.lineWidth = 2.0;
    for (let k = 0; k < 5; k++) {
      const a = (k / 5) * Math.PI * 2 + frame * 0.11;
      const r = 0.25 + progress * 0.65;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.quadraticCurveTo(
        Math.cos(a + 0.4) * wz.radiusX * r * 0.6,
        Math.sin(a + 0.4) * wz.radiusY * r * 0.6,
        Math.cos(a) * wz.radiusX * r,
        Math.sin(a) * wz.radiusY * r,
      );
      ctx.stroke();
    }

    // 即将破土的微露木刺尖端（后 35% 帧）
    if (progress > 0.62) {
      const tipH = ((progress - 0.62) / 0.38) * 26;
      ctx.fillStyle = '#6B4C35';
      ctx.strokeStyle = '#E5C158';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-12, 0);
      ctx.lineTo(0, -tipH);
      ctx.lineTo(12, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  if (
    wz.kind === 'star_meteor' ||
    wz.kind === 'nebula_giant_star' ||
    wz.kind === 'star_orbit_seed'
  ) {
    const isNebula = wz.kind === 'nebula_giant_star';
    const isOrbitSeed = wz.kind === 'star_orbit_seed';
    const col = wz.color;

    ctx.fillStyle = isNebula
      ? `rgba(192, 132, 252, ${0.14 + progress * 0.22})`
      : `rgba(250, 204, 21, ${0.14 + progress * 0.2})`;
    ctx.strokeStyle = col;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX, wz.radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = isNebula
      ? `rgba(244, 114, 182, ${0.22 + progress * 0.34})`
      : `rgba(254, 240, 138, ${0.24 + progress * 0.36})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX * progress, wz.radiusY * progress, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.save();
    ctx.scale(1, wz.radiusY / Math.max(1, wz.radiusX));
    ctx.rotate(frame * 0.08);
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = 0.72 * pulse;
    ctx.lineWidth = 2.4;
    drawStar5Path(ctx, wz.radiusX * 0.78, 0.42);
    ctx.stroke();
    ctx.restore();

    const fallFrac = Math.pow(progress, 1.55);
    const startOffX = isNebula ? 95 : isOrbitSeed ? ((wz.orbitSeedIndex ?? 0) - 1) * 55 : -130;
    const startOffY = isNebula ? -420 : isOrbitSeed ? -310 : -380;
    const mx = startOffX * (1 - fallFrac);
    const my = startOffY * (1 - fallFrac) - 18;
    const tailX = mx + (startOffX > 0 ? 48 : startOffX < 0 ? -64 : 0);
    const tailY = my - (isOrbitSeed ? 86 : 110);

    const tailGrad = ctx.createLinearGradient(mx, my, tailX, tailY);
    tailGrad.addColorStop(0, '#FFFFFF');
    tailGrad.addColorStop(0.35, col);
    tailGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.strokeStyle = tailGrad;
    ctx.lineWidth = isNebula ? 26 : 20;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(tailX, tailY);
    ctx.stroke();

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(frame * 0.25);
    const starR = isNebula ? 32 : 25;
    ctx.globalAlpha = 0.4;
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.arc(0, 0, starR * 1.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
    ctx.fillStyle = col;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6;
    drawStar5Path(ctx, starR, 0.44);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    drawStar5Path(ctx, starR * 0.46, 0.44);
    ctx.fill();
    ctx.restore();

    ctx.restore();
    return;
  }

  if (wz.kind === 'cat_claw') {
    // 领域·猫野大行军：超大范围猫爪预警路线 + 高空下压爪影
    ctx.fillStyle = `rgba(190, 24, 93, ${0.2 + progress * 0.22})`;
    ctx.strokeStyle = `rgba(244, 182, 194, ${pulse})`;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX, wz.radiusY, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    // 随倒计时扩散的实心危险区
    ctx.fillStyle = `rgba(244, 114, 182, ${0.28 + progress * 0.36})`;
    ctx.beginPath();
    ctx.ellipse(0, 0, wz.radiusX * progress, wz.radiusY * progress, 0, 0, Math.PI * 2);
    ctx.fill();

    // 4 道斜向猫爪抓击路线标线
    ctx.strokeStyle = `rgba(255, 241, 242, ${0.65 + progress * 0.35})`;
    ctx.lineWidth = 3;
    for (let i = -1.5; i <= 1.5; i += 1) {
      const ox = i * (wz.radiusX * 0.32);
      ctx.beginPath();
      ctx.moveTo(ox - 24, -wz.radiusY * 0.65);
      ctx.lineTo(ox + 24, wz.radiusY * 0.65);
      ctx.stroke();
    }

    // 上方急速压下的白色向下垂落巨猫爪虚影
    const dropY = -220 * (1 - progress) - 24;
    ctx.save();
    ctx.translate(0, dropY);
    ctx.globalAlpha = 0.42 + progress * 0.5;
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 38, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 淡樱粉主肉垫
    ctx.fillStyle = '#F9C6D0';
    ctx.beginPath();
    ctx.ellipse(0, 6, 26, 16, 0, 0, Math.PI * 2);
    ctx.fill();
    // 4 根向下垂落的白色爪指
    for (let i = -1.5; i <= 1.5; i += 1) {
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.beginPath();
      ctx.ellipse(i * 26, 32, 13, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F9C6D0';
      ctx.beginPath();
      ctx.ellipse(i * 26, 30, 6.5, 9, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();

    ctx.restore();
    return;
  }

  // 外圈红色警示范围
  ctx.fillStyle = `rgba(244, 63, 94, ${0.18 + progress * 0.16})`;
  ctx.strokeStyle = `rgba(251, 113, 133, ${pulse})`;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(0, 0, wz.radiusX, wz.radiusY, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 内部随倒计时扩散的实心填充圈（填满即引爆）
  ctx.fillStyle = `rgba(244, 63, 94, ${0.32 + progress * 0.35})`;
  ctx.beginPath();
  ctx.ellipse(0, 0, wz.radiusX * progress, wz.radiusY * progress, 0, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

function drawProjectile(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  state: GameState,
  frame: number,
): void {
  ctx.save();
  ctx.translate(p.x, p.y - p.z);

  // 琴吹未夜 M45A1 高速穿甲弹（独立实时导光弹道 + 破风尾线 + 炽热弹头）
  if (p.visual === 'm45a1_bullet') {
    const dir = p.facing;

    // 1. 外层炽热渐变光晕（lighter 混合）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const aura = ctx.createRadialGradient(dir * 6, 0, 1, dir * 2, 0, 22);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.78)');
    aura.addColorStop(0.42, 'rgba(254, 240, 138, 0.52)');
    aura.addColorStop(1, 'rgba(194, 166, 121, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.ellipse(dir * 2, 0, 24, 10, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 变宽弹道热浪拖尾光带（尾细头饱满）
    const trailGrad = ctx.createLinearGradient(-dir * 74, 0, dir * 12, 0);
    trailGrad.addColorStop(0, 'rgba(194, 166, 121, 0)');
    trailGrad.addColorStop(0.45, 'rgba(194, 166, 121, 0.62)');
    trailGrad.addColorStop(0.82, 'rgba(254, 240, 138, 0.92)');
    trailGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = trailGrad;
    ctx.beginPath();
    ctx.moveTo(-dir * 74, 0);
    ctx.lineTo(dir * 6, -4.4);
    ctx.lineTo(dir * 14, 0);
    ctx.lineTo(dir * 6, 4.4);
    ctx.closePath();
    ctx.fill();

    // 3. 上下高速破风细线
    ctx.strokeStyle = 'rgba(254, 249, 195, 0.55)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-dir * 42, -5.5);
    ctx.lineTo(dir * 4, -3.5);
    ctx.moveTo(-dir * 42, 5.5);
    ctx.lineTo(dir * 4, 3.5);
    ctx.stroke();

    // 4. 黄铜穿甲弹头 + 炽白高光芯
    ctx.fillStyle = '#C2A679';
    ctx.beginPath();
    ctx.ellipse(dir * 6, 0, 9.5, 3.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(dir * 8, 0, 5.5, 1.9, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // PVE Boss 专属弹幕渲染（高辨识度、扁平动漫风）
  if (p.isDanmaku) {
    if (p.visual === 'aim_shard') {
      const ang = Math.atan2(p.vy ?? 0, p.vx);
      ctx.rotate(ang);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.lineTo(-4, -9);
      ctx.lineTo(-14, 0);
      ctx.lineTo(-4, 9);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(2, 0, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (p.visual === 'ring_note') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = p.coreColor;
      ctx.beginPath();
      ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    // 默认 orb 弹幕
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = p.coreColor;
    ctx.beginPath();
    ctx.arc(0, 0, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  const owner = state.fighters[p.owner];
  if (owner.config.visualStyle === 'tianxi') {
    ctx.scale(p.facing, 1);
    ctx.lineCap = 'round';
    if (p.skillId === 'atk1') {
      // 1A：渐层暮紫-银紫三层音波月牙 + 拖尾柔光 + 前端四芒星芒
      const aura = ctx.createRadialGradient(4, 0, 4, 0, 0, 32);
      aura.addColorStop(0, 'rgba(243, 232, 255, 0.5)');
      aura.addColorStop(0.55, 'rgba(167, 139, 250, 0.26)');
      aura.addColorStop(1, 'rgba(45, 43, 64, 0)');
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();

      // 后层深暮紫余波弧
      ctx.strokeStyle = 'rgba(139, 92, 246, 0.58)';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(-14, 0, 26, -0.82, 0.82);
      ctx.stroke();

      // 中层淡星紫主音波弧
      ctx.strokeStyle = '#C4B5FD';
      ctx.lineWidth = 6.5;
      ctx.beginPath();
      ctx.arc(2, 0, 22, -0.92, 0.92);
      ctx.stroke();

      // 前层纯白高光锋弧
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(12, 0, 15, -0.84, 0.84);
      ctx.stroke();

      // 弹体前端微星芒
      const glint = 5.5 + Math.sin(frame * 0.6) * 1.4;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(27, -glint);
      ctx.lineTo(28.6, -1.6);
      ctx.lineTo(27 + glint, 0);
      ctx.lineTo(28.6, 1.6);
      ctx.lineTo(27, glint);
      ctx.lineTo(25.4, 1.6);
      ctx.lineTo(27 - glint, 0);
      ctx.lineTo(25.4, -1.6);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
      return;
    }

    // 小恬溪发射的轻盈银紫双层音波弧 + 柔光
    const miniGlow = ctx.createRadialGradient(2, 0, 2, 0, 0, 18);
    miniGlow.addColorStop(0, 'rgba(233, 213, 255, 0.45)');
    miniGlow.addColorStop(1, 'rgba(196, 181, 253, 0)');
    ctx.fillStyle = miniGlow;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(-2, 0, 15, -0.85, 0.85);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(5, 0, 10, -0.78, 0.78);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (owner.config.visualStyle === 'chen') {
    // 泷泽 辰 2技能：冰蓝银白多层月牙拔刀剑气 + 边缘夜樱粉高光
    ctx.scale(p.facing, 1);

    // 外层冷冰蓝柔光气场
    const waveGlow = ctx.createRadialGradient(4, 0, 6, 4, 0, 48);
    waveGlow.addColorStop(0, 'rgba(224, 242, 254, 0.55)');
    waveGlow.addColorStop(0.55, 'rgba(96, 165, 250, 0.3)');
    waveGlow.addColorStop(1, 'rgba(96, 165, 250, 0)');
    ctx.fillStyle = waveGlow;
    ctx.beginPath();
    ctx.ellipse(2, 0, 42, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    // 后拖速度风切线
    ctx.strokeStyle = 'rgba(147, 197, 253, 0.58)';
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-42, -24);
    ctx.lineTo(-4, -22);
    ctx.moveTo(-48, 0);
    ctx.lineTo(-2, 0);
    ctx.moveTo(-40, 24);
    ctx.lineTo(-4, 22);
    ctx.stroke();

    // 锋利月牙斩波填充主体（冰蓝渐变到纯白锋刃）
    const bladeGrad = ctx.createLinearGradient(-16, 0, 32, 0);
    bladeGrad.addColorStop(0, 'rgba(96, 165, 250, 0.25)');
    bladeGrad.addColorStop(0.55, 'rgba(147, 197, 253, 0.92)');
    bladeGrad.addColorStop(1, '#FFFFFF');
    ctx.fillStyle = bladeGrad;
    ctx.beginPath();
    ctx.arc(-8, 0, 40, -1.12, 1.12);
    ctx.arc(-20, 0, 34, 0.98, -0.98, true);
    ctx.closePath();
    ctx.fill();

    // 亮白锋刃内芯弧线
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.2;
    ctx.beginPath();
    ctx.arc(-4, 0, 37, -1.0, 1.0);
    ctx.stroke();

    // 边缘一抹夜樱粉高光尾弧
    ctx.strokeStyle = 'rgba(244, 182, 194, 0.88)';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.arc(-18, 0, 33, -0.92, 0.92);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (owner.config.visualStyle === 'beisheng') {
    if (p.skillId === 'atk1') {
      // 1A：潮流漫画奶泡弹
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#0284C7';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, 0, 15, 0, Math.PI * 2);
      ctx.arc(-9, -6, 9, 0, Math.PI * 2);
      ctx.arc(9, 5, 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (p.skillId === 'skill1') {
      // 1技能：极速音爆奶瓶炮
      ctx.save();
      ctx.scale(p.facing, 1);
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(36, 0);
      ctx.lineTo(-26, -24);
      ctx.moveTo(36, 0);
      ctx.lineTo(-26, 24);
      ctx.stroke();
      ctx.rotate(Math.PI / 2);
      drawComicMilkBottle(ctx, 1.35);
      ctx.restore();
      ctx.restore();
      return;
    }

    // 5A：高速旋转巨型奶瓶
    ctx.rotate(frame * 0.38 * p.facing);
    drawComicMilkBottle(ctx, 1.85);
    ctx.restore();
    return;
  }

  if (p.visual === 'tree_leaf' || p.visual === 'leaf_fan' || p.visual === 'leaf_orb') {
    // 绘绘骷森系落叶弹幕（轻量零 shadowBlur，稳守 60FPS）
    if (p.visual === 'leaf_orb') {
      // 5A 旋涡状大型落叶弹
      const rot = frame * 0.26 * p.facing;
      ctx.globalAlpha = 0.32;
      ctx.fillStyle = '#A3D977';
      ctx.beginPath();
      ctx.arc(0, 0, 32, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      ctx.save();
      ctx.rotate(rot);
      ctx.strokeStyle = '#E5C158';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(0, 0, 22, 0, Math.PI * 1.45);
      ctx.stroke();
      ctx.strokeStyle = '#A3D977';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, Math.PI * 0.4, Math.PI * 1.85);
      ctx.stroke();

      // 6 片旋涡环绕翠绿/鎏金落叶
      for (let k = 0; k < 6; k++) {
        ctx.save();
        ctx.rotate((k / 6) * Math.PI * 2);
        ctx.translate(18, 0);
        ctx.rotate(0.55);
        ctx.fillStyle = k % 2 === 0 ? '#A3D977' : '#E5C158';
        ctx.beginPath();
        ctx.moveTo(-10, 0);
        ctx.quadraticCurveTo(-2, -5.5, 10, 0);
        ctx.quadraticCurveTo(-2, 5.5, -10, 0);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();

      ctx.fillStyle = '#FEF9C3';
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
      return;
    }

    if (p.visual === 'leaf_fan') {
      // 4A 扇形落叶齐射波（5 片叠层翠绿/鎏金刃叶）
      const ang = Math.atan2(p.vy ?? 0, p.vx);
      ctx.rotate(ang);
      const fanOffsets: Array<[number, number, number, string]> = [
        [8, 0, 0, '#A3D977'],
        [0, -16, -0.26, '#86EFAC'],
        [0, 16, 0.26, '#86EFAC'],
        [-10, -26, -0.45, '#E5C158'],
        [-10, 26, 0.45, '#E5C158'],
      ];
      for (const [lx, ly, lr, col] of fanOffsets) {
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(lr);
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(-14, 0);
        ctx.quadraticCurveTo(-2, -6.5, 15, 0);
        ctx.quadraticCurveTo(-2, 6.5, -14, 0);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = '#FEF9C3';
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(-9, 0);
        ctx.lineTo(10, 0);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    // 3 技万叶古树高速飞叶（极轻量双路径绘制，支持同屏 36+ 片零掉帧）
    const ang = Math.atan2((p.vy ?? 0) - (p.vz ?? 0) * 0.5, p.vx);
    ctx.rotate(ang);
    ctx.strokeStyle = p.color;
    ctx.globalAlpha = 0.35;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-26, 0);
    ctx.lineTo(-4, 0);
    ctx.stroke();
    ctx.globalAlpha = 1;

    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.moveTo(-12, 0);
    ctx.quadraticCurveTo(-2, -5.8, 13, 0);
    ctx.quadraticCurveTo(-2, 5.8, -12, 0);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = p.coreColor;
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-8, 0);
    ctx.lineTo(9, 0);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (p.visual === 'shadow_mist' || p.visual === 'shadow_blade' || p.visual === 'shadow_orbit') {
    const angle = Math.atan2(p.vy ?? 0, p.vx || p.facing);
    const isHoming = Boolean(p.isShadowHoming);
    ctx.rotate(angle);

    // 影法杖激活期：亮紫追踪尾焰
    if (isHoming) {
      const tailLen = p.visual === 'shadow_blade' ? 54 : 38;
      const tailGrad = ctx.createLinearGradient(-tailLen, 0, 8, 0);
      tailGrad.addColorStop(0, 'rgba(124, 58, 237, 0)');
      tailGrad.addColorStop(0.55, 'rgba(157, 107, 240, 0.55)');
      tailGrad.addColorStop(1, 'rgba(221, 214, 254, 0.92)');
      ctx.fillStyle = tailGrad;
      ctx.beginPath();
      ctx.moveTo(8, -9);
      ctx.lineTo(-tailLen, 0);
      ctx.lineTo(8, 9);
      ctx.closePath();
      ctx.fill();
    }

    if (p.visual === 'shadow_mist') {
      // 1A：翻滚墨黑紫边黑影雾气
      const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 24);
      g.addColorStop(0, '#14121B');
      g.addColorStop(0.62, 'rgba(28, 20, 44, 0.92)');
      g.addColorStop(0.86, 'rgba(157, 107, 240, 0.78)');
      g.addColorStop(1, 'rgba(124, 58, 237, 0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, 24, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#0D0B14';
      ctx.beginPath();
      ctx.arc(3, Math.sin(frame * 0.4 + p.id) * 3, 12, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isHoming ? '#DDD6FE' : '#9D6BF0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 15, frame * 0.25, frame * 0.25 + Math.PI * 1.3);
      ctx.stroke();
    } else if (p.visual === 'shadow_blade') {
      // 2A：锐利月牙墨黑紫边黑影剑气
      ctx.fillStyle = '#14121B';
      ctx.strokeStyle = isHoming ? '#DDD6FE' : '#9D6BF0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(26, 0);
      ctx.quadraticCurveTo(6, -28, -18, -32);
      ctx.quadraticCurveTo(2, 0, -18, 32);
      ctx.quadraticCurveTo(6, 28, 26, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.strokeStyle = '#7C3AED';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(2, -18, -10, -22);
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(2, 18, -10, 22);
      ctx.stroke();
    } else {
      // 4A：五条灵动环绕流体黑影箭簇
      ctx.fillStyle = '#14121B';
      ctx.strokeStyle = isHoming ? '#DDD6FE' : '#9D6BF0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(18, 0);
      ctx.quadraticCurveTo(2, -10, -16, -6);
      ctx.quadraticCurveTo(-8, 0, -16, 6);
      ctx.quadraticCurveTo(2, 10, 18, 0);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    ctx.restore();
    return;
  }

  if (p.visual === 'cat_ball') {
    // 芸香 3 技分裂猫球：圆滚滚胖棕猫（4 档体型，旋转 + 撞墙挤压拉伸 + 虎斑 + 粉耳 + 呆萌蚊香眼）
    const r = p.catRadius ?? 24;
    const sqT = p.catSquashFrames ? p.catSquashFrames / 7 : 0;
    const scaleX = p.catSquashAxis === 'x' ? 1 - sqT * 0.28 : 1 + sqT * 0.24;
    const scaleY = p.catSquashAxis === 'y' ? 1 - sqT * 0.28 : 1 + sqT * 0.24;

    ctx.scale(scaleX, scaleY);
    ctx.rotate(p.catRollAngle ?? 0);

    // 1) 圆胖小耳朵（暖棕外耳 + 粉嫩内耳）
    for (const side of [-1, 1] as const) {
      ctx.fillStyle = '#8C5A3C';
      ctx.strokeStyle = '#5A3622';
      ctx.lineWidth = Math.max(1.2, r * 0.08);
      ctx.beginPath();
      ctx.moveTo(side * r * 0.34, -r * 0.72);
      ctx.lineTo(side * r * 0.78, -r * 1.12);
      ctx.lineTo(side * r * 0.86, -r * 0.42);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = '#F4A5AE';
      ctx.beginPath();
      ctx.moveTo(side * r * 0.46, -r * 0.74);
      ctx.lineTo(side * r * 0.72, -r * 0.98);
      ctx.lineTo(side * r * 0.76, -r * 0.54);
      ctx.closePath();
      ctx.fill();
    }

    // 2) 暖棕圆球身 + 奶油白大肚皮
    ctx.fillStyle = '#8C5A3C';
    ctx.strokeStyle = '#5A3622';
    ctx.lineWidth = Math.max(1.4, r * 0.09);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#E8C9A5';
    ctx.beginPath();
    ctx.ellipse(0, r * 0.24, r * 0.66, r * 0.56, 0, 0, Math.PI * 2);
    ctx.fill();

    // 3) 额头三道深棕虎斑
    ctx.strokeStyle = '#5A3622';
    ctx.lineWidth = Math.max(1.2, r * 0.09);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.92);
    ctx.lineTo(0, -r * 0.54);
    ctx.moveTo(-r * 0.24, -r * 0.86);
    ctx.lineTo(-r * 0.16, -r * 0.56);
    ctx.moveTo(r * 0.24, -r * 0.86);
    ctx.lineTo(r * 0.16, -r * 0.56);
    ctx.stroke();

    // 4) 高速弹射表情（大/中猫画呆萌咪咪眼+粉腮红，迷你猫简化成可爱圆眼保 60FPS）
    ctx.fillStyle = '#2B1810';
    if (r >= 20) {
      ctx.strokeStyle = '#2B1810';
      ctx.lineWidth = Math.max(1.4, r * 0.09);
      // 搞笑 > < 眼
      ctx.beginPath();
      ctx.moveTo(-r * 0.42, -r * 0.18);
      ctx.lineTo(-r * 0.2, -r * 0.06);
      ctx.lineTo(-r * 0.42, r * 0.06);
      ctx.moveTo(r * 0.42, -r * 0.18);
      ctx.lineTo(r * 0.2, -r * 0.06);
      ctx.lineTo(r * 0.42, r * 0.06);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(-r * 0.28, -r * 0.08, Math.max(1.5, r * 0.12), 0, Math.PI * 2);
      ctx.arc(r * 0.28, -r * 0.08, Math.max(1.5, r * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
    // 小粉鼻 + 粉腮红
    ctx.fillStyle = '#F4A5AE';
    ctx.beginPath();
    ctx.arc(0, r * 0.06, Math.max(1.4, r * 0.1), 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
    return;
  }

  if (p.visual === 'spatial_slash') {
    // 晓月鴣糸飞行空间斩：绝非粗笨月牙波，而是极细纯白/冰蓝锋线 + 黑紫空间断层裂隙
    const halfLen = (p.slashLength ?? 108) * 0.5;
    const tilt = p.slashAngle ?? 0;
    ctx.save();
    ctx.rotate(tilt);

    // 1) 黑紫空间断层裂隙（两头收成极细针尖）
    ctx.fillStyle = '#09061B';
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 1.25;
    ctx.globalAlpha = 0.92;
    ctx.beginPath();
    ctx.moveTo(-halfLen, 0);
    ctx.lineTo(0, -4.8);
    ctx.lineTo(halfLen, 0);
    ctx.lineTo(0, 4.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 2) 冰蓝外沿极细锋光
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 3.2;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(-halfLen - 10, 0);
    ctx.lineTo(halfLen + 10, 0);
    ctx.stroke();

    // 3) 纯白极细主切线
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.9;
    ctx.globalAlpha = 1;
    ctx.beginPath();
    ctx.moveTo(-halfLen - 16, 0);
    ctx.lineTo(halfLen + 16, 0);
    ctx.stroke();

    // 4) 拖尾平行空间残痕细丝
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 0.95;
    ctx.globalAlpha = 0.45;
    ctx.beginPath();
    ctx.moveTo(-halfLen * 0.75 - p.facing * 20, -6.5);
    ctx.lineTo(halfLen * 0.4 - p.facing * 12, -6.5);
    ctx.moveTo(-halfLen * 0.65 - p.facing * 16, 6.5);
    ctx.lineTo(halfLen * 0.45 - p.facing * 10, 6.5);
    ctx.stroke();

    ctx.restore();
    ctx.restore();
    return;
  }

  if (owner.config.visualStyle === 'maomao' || p.visual?.startsWith('star_')) {
    // 朝凪猫猫高性能二次元五角星弹幕（零 shadowBlur，轻量双层叠光稳 60FPS）
    const isLarge = p.visual === 'star_large';
    const isOrbit = p.visual === 'star_orbit';
    const isPentagram = p.visual === 'star_pentagram';
    const isRain = p.visual === 'star_rain';
    const isSpiral = p.visual === 'star_spiral';
    // 从嘴部吐出的主星前 4 帧弹性弹出放大，强化“从嘴里吐出来”的位置衔接感
    const age = p.maxLife - p.life;
    const spitPop =
      (p.visual === 'star_small' || isLarge || isSpiral) && age < 4
        ? 0.42 + (age / 4) * 0.58
        : 1;
    const r =
      (isLarge ? 25 : isPentagram ? 14 : isRain ? 13 : isSpiral ? 11.5 : isOrbit ? 10.5 : 13) *
      spitPop;

    const spdSq = p.vx * p.vx + (p.vy ?? 0) * (p.vy ?? 0);
    if (spdSq > 2) {
      const tailScale = isLarge ? 3.2 : isRain ? 2.6 : 1.9;
      ctx.strokeStyle = p.color;
      ctx.globalAlpha = isLarge ? 0.55 : 0.42;
      ctx.lineWidth = isLarge ? 12 : 6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(-p.vx * tailScale, -(p.vy ?? 0) * tailScale);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    ctx.globalAlpha = isLarge ? 0.36 : 0.28;
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.48, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;

    if (isLarge) {
      ctx.save();
      ctx.rotate(-frame * 0.18 * p.facing);
      ctx.strokeStyle = p.coreColor;
      ctx.globalAlpha = 0.72;
      ctx.lineWidth = 2.4;
      ctx.setLineDash([10, 8]);
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.32, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.restore();
    }

    const spinSpeed = isLarge ? 0.16 : isOrbit ? 0.24 : 0.2;
    ctx.rotate(frame * spinSpeed * (p.id % 2 === 0 ? 1 : -1) + p.id);
    ctx.fillStyle = p.color;
    ctx.strokeStyle = p.isRainbow ? '#FFFFFF' : '#92400E';
    ctx.lineWidth = isLarge ? 3 : 1.8;
    ctx.lineJoin = 'round';
    drawStar5Path(ctx, r, 0.44);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = p.coreColor;
    drawStar5Path(ctx, r * 0.48, 0.44);
    ctx.fill();

    ctx.restore();
    return;
  }

  // 其他角色能量飞行道具
  const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, p.width * 0.58);
  grad.addColorStop(0, p.coreColor);
  grad.addColorStop(0.55, p.color);
  grad.addColorStop(1, 'rgba(56, 189, 248, 0)');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(0, 0, p.width * 0.58, 0, Math.PI * 2);
  ctx.fill();

  ctx.rotate(frame * 0.45 * p.facing);
  ctx.fillStyle = p.coreColor;
  for (let i = 0; i < 4; i++) {
    ctx.rotate(Math.PI / 2);
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(26, 0);
    ctx.lineTo(0, 6);
    ctx.closePath();
    ctx.fill();
  }

  ctx.restore();
}

function drawForegroundEffect(
  ctx: CanvasRenderingContext2D,
  e: EffectEvent,
): void {
  const ratio = e.life / e.maxLife;
  ctx.save();

  if (e.kind === 'hitSpark' || e.kind === 'guardSpark') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const radius = (1 - ratio) * 48 + 14;
    ctx.strokeStyle = e.kind === 'guardSpark' ? '#38BDF8' : '#0284C7';
    ctx.lineWidth = 4;
    for (let i = 0; i < 6; i++) {
      const ang = (i * Math.PI) / 3 + 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(ang) * 6, Math.sin(ang) * 6);
      ctx.lineTo(Math.cos(ang) * radius, Math.sin(ang) * radius);
      ctx.stroke();
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(0, 0, 10 * ratio + 3, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'perfectGuardFlash') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const r = (1 - ratio) * 86 + 26;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'sonicPillar') {
    // 恬溪 2A：敌方脚下双层紫白星芒底座 + 螺旋光带上升银紫音波柱
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const h = 162 * (0.72 + p * 0.35);
    // 外层淡星紫光柱
    const grad = ctx.createLinearGradient(0, 0, 0, -h);
    grad.addColorStop(0, 'rgba(167, 139, 250, 0.85)');
    grad.addColorStop(0.55, 'rgba(233, 213, 255, 0.68)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(-32, -h, 64, h, 22);
    ctx.fill();
    // 中心纯白音核柱
    const coreGrad = ctx.createLinearGradient(0, 0, 0, -h * 0.9);
    coreGrad.addColorStop(0, 'rgba(255, 255, 255, 0.92)');
    coreGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.roundRect(-11, -h * 0.9, 22, h * 0.9, 10);
    ctx.fill();
    // 上升螺旋音环（3 道）
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.86)';
    ctx.lineWidth = 2.4;
    for (let i = 0; i < 3; i++) {
      const yy = -18 - i * 40 - p * 34;
      ctx.beginPath();
      ctx.ellipse(0, yy, 28 + i * 4, 8, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 脚下双层星芒扩散底环
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 36 + p * 26, 13 + p * 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 + p * 16, 7 + p * 5, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'sonicSkyDrop') {
    // 恬溪 3A：高空星芒聚光竖柱砸落 + 落地双层扩散音波环
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const w = 74 * (0.72 + ratio * 0.34);
    const grad = ctx.createLinearGradient(0, -300, 0, 0);
    grad.addColorStop(0, 'rgba(167, 139, 250, 0.04)');
    grad.addColorStop(0.4, 'rgba(233, 213, 255, 0.72)');
    grad.addColorStop(0.85, 'rgba(196, 181, 253, 0.9)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.95)');
    ctx.fillStyle = grad;
    ctx.fillRect(-w / 2, -300, w, 300);
    // 亮白内芯束
    ctx.fillStyle = `rgba(255, 255, 255, ${0.58 * ratio})`;
    ctx.fillRect(-w * 0.18, -290, w * 0.36, 290);
    // 下压声波横纹环
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.8;
    for (let i = 0; i < 4; i++) {
      const yy = -26 - i * 62 + p * 48;
      ctx.beginPath();
      ctx.ellipse(0, yy, w * (0.52 + i * 0.04), 9, 0, 0, Math.PI * 2);
      ctx.stroke();
    }
    // 落地双层扩散环 + 中心十字星芒
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 + p * 44, 16 + p * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + p * 24, 9 + p * 6, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'sonicBomb') {
    // 恬溪 4A：多层渐变银紫音爆球 + 十字星芒射线
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const r = 34 + p * 70;
    const bg = ctx.createRadialGradient(0, 0, 4, 0, 0, r);
    bg.addColorStop(0, `rgba(255, 255, 255, ${0.9 * ratio})`);
    bg.addColorStop(0.45, `rgba(233, 213, 255, ${0.72 * ratio})`);
    bg.addColorStop(0.8, `rgba(167, 139, 250, ${0.35 * ratio})`);
    bg.addColorStop(1, 'rgba(45, 43, 64, 0)');
    ctx.fillStyle = bg;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    // 外圈亮紫环 + 内圈白环
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 5 * ratio + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.5 * ratio + 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.56, 0, Math.PI * 2);
    ctx.stroke();
    // 十字四芒星射线
    const ray = r * 1.15;
    ctx.fillStyle = `rgba(255, 255, 255, ${0.85 * ratio})`;
    ctx.beginPath();
    ctx.moveTo(0, -ray);
    ctx.lineTo(7 * ratio, -7 * ratio);
    ctx.lineTo(ray, 0);
    ctx.lineTo(7 * ratio, 7 * ratio);
    ctx.lineTo(0, ray);
    ctx.lineTo(-7 * ratio, 7 * ratio);
    ctx.lineTo(-ray, 0);
    ctx.lineTo(-7 * ratio, -7 * ratio);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'phaseTrail') {
    // 恬溪 2 技能：化声穿身双层折跃声波环
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 4.2 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 24 + p * 46, 54 * ratio + 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2 * ratio + 0.8;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14 + p * 28, 36 * ratio + 8, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'substitutionPoof') {
    // 替身脱身烟雾与疾风环
    ctx.translate(e.x, e.y - e.z);
    const prog = 1 - ratio;
    ctx.globalAlpha = ratio * 0.9;
    ctx.fillStyle = e.color;
    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2 + prog * 0.8;
      const dist = 10 + prog * 34;
      const rad = (14 + (i % 2) * 5) * ratio;
      ctx.beginPath();
      ctx.arc(Math.cos(ang) * dist, Math.sin(ang) * dist * 0.72, Math.max(2, rad), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3 * ratio;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + prog * 42, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'starShatter') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const prog = 1 - ratio;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 3.2 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 12 + prog * 36, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.rotate(prog * 1.4);
    drawStar5Path(ctx, 14 * ratio + 4, 0.42);
    ctx.fill();
  } else if (e.kind === 'shadowMistBurst') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    const prog = 1 - ratio;
    const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 22 + prog * 48);
    g.addColorStop(0, 'rgba(20, 18, 27, 0.9)');
    g.addColorStop(0.65, 'rgba(124, 58, 237, 0.5)');
    g.addColorStop(1, 'rgba(157, 107, 240, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + prog * 48, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shadowSkyDrop') {
    // 3A：上方裂口撕开 + 高速斜坠黑影巨矛 + 落地暗紫波纹
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prog = 1 - ratio;
    const dir = e.facing ?? 1;
    // 头顶暗影裂隙
    ctx.fillStyle = '#14121B';
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(-dir * 54, -225, 42 * ratio + 8, 12 * ratio + 3, -dir * 0.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 高速斜坠黑影巨矛
    ctx.strokeStyle = '#14121B';
    ctx.lineWidth = 24 * ratio + 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-dir * 54, -225);
    ctx.lineTo(0, 0);
    ctx.stroke();
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 5 * ratio + 1.5;
    ctx.beginPath();
    ctx.moveTo(-dir * 54, -225);
    ctx.lineTo(0, 0);
    ctx.stroke();
    // 落地暗紫放射冲击环
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 4 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 2, 34 + prog * 74, 14 + prog * 30, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'shadowWaveBurst') {
    // 5A：以自身为中心厚重 360° 黑影巨浪扩散
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prog = 1 - ratio;
    const rx = 44 + prog * 165;
    const ry = 22 + prog * 82;
    ctx.fillStyle = `rgba(20, 18, 27, ${0.58 * ratio})`;
    ctx.beginPath();
    ctx.ellipse(0, 10, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#14121B';
    ctx.lineWidth = 18 * ratio + 4;
    ctx.beginPath();
    ctx.ellipse(0, 6, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 5 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, rx * 0.96, ry * 0.96, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 2.5 * ratio;
    ctx.beginPath();
    ctx.ellipse(0, 2, rx * 0.72, ry * 0.72, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'shadowStaffSummon') {
    // 1 技：掌心凝聚影法杖暗月光环
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    const prog = 1 - ratio;
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 4 * ratio + 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + prog * 68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 2.5 * ratio;
    ctx.beginPath();
    ctx.arc(0, 0, 48 * ratio + 6, 0, Math.PI * 1.4);
    ctx.stroke();
  } else if (e.kind === 'shadowCrossPierce') {
    // 2 技：大量黑影交叉穿刺成巨大凌厉 X 形棘刺
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.min(1, ratio * 1.3);
    const prog = 1 - ratio;
    const thrust = prog < 0.24 ? prog / 0.24 : 1 - (prog - 0.24) * 0.35;
    const len = 148 * Math.max(0.25, thrust);
    // 地面冲击环
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 4 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 4, 46 + prog * 76, 18 + prog * 34, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 巨大 X 形双主刺 + 4 根副刺
    const spears: Array<[number, number, number, number, number]> = [
      [-68, 10, 68, -len, 18],
      [68, 10, -68, -len, 18],
      [-92, 6, 46, -len * 0.82, 10],
      [92, 6, -46, -len * 0.82, 10],
      [-46, 14, 88, -len * 0.78, 9],
      [46, 14, -88, -len * 0.78, 9],
    ];
    for (const [x1, y1, x2, y2, w] of spears) {
      const dx = x2 - x1;
      const dy = y2 - y1;
      const dist = Math.hypot(dx, dy) || 1;
      const nx = (-dy / dist) * (w * 0.5);
      const ny = (dx / dist) * (w * 0.5);
      ctx.fillStyle = '#14121B';
      ctx.strokeStyle = '#9D6BF0';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(x1 - nx, y1 - ny);
      ctx.lineTo(x2, y2);
      ctx.lineTo(x1 + nx, y1 + ny);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
    // X 交点高光爆发
    ctx.fillStyle = '#EDE9FE';
    ctx.beginPath();
    ctx.arc(0, -len * 0.46, 16 * ratio + 4, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'shadowSpiralErupt') {
    // 3 技终结：全池地面黑影冲天飞出爆裂（万千影柱冲天）
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.min(1, ratio * 1.3);
    const prog = 1 - ratio;
    const h = 290 * (0.35 + 0.65 * Math.sin(Math.min(1, prog * 2.2) * Math.PI * 0.5));
    // 地面爆裂光环
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 5 * ratio + 2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 160 + prog * 130, 68 + prog * 54, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 11 根交错冲天墨黑影柱
    const pillars = [-180, -140, -102, -64, -30, 0, 32, 68, 106, 144, 182];
    for (let i = 0; i < pillars.length; i++) {
      const px = pillars[i];
      const py = Math.sin(i * 1.7) * 34;
      const ph = h * (0.65 + (1 - Math.abs(px) / 210) * 0.45);
      const pw = (16 + (i % 3) * 6) * (0.45 + ratio * 0.65);
      ctx.fillStyle = '#14121B';
      ctx.strokeStyle = i % 2 === 0 ? '#9D6BF0' : '#7C3AED';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(px - pw, py + 8);
      ctx.lineTo(px, py - ph);
      ctx.lineTo(px + pw, py + 8);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }
  } else if (e.kind === 'shadowTentaclePierce') {
    // 领域穿刺触手：粗壮流体黑影触手破地穿刺
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prog = 1 - ratio;
    const thrust = prog < 0.26 ? prog / 0.26 : 1 - (prog - 0.26) * 0.4;
    const h = 162 * Math.max(0.2, thrust);
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 3.5 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 4, 42 + prog * 48, 18 + prog * 22, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 扭曲流体触手主体
    ctx.fillStyle = '#14121B';
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(-22, 6);
    ctx.bezierCurveTo(-24, -h * 0.38, 16, -h * 0.68, 4, -h);
    ctx.bezierCurveTo(22, -h * 0.65, 22, -h * 0.3, 22, 6);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'shadowTentacleSlap') {
    // 领域拍击触手：粗壮黑影触手破地横扫拍击
    ctx.translate(e.x, e.y);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prog = 1 - ratio;
    const dir = e.facing ?? 1;
    // 横扫暗紫残影弧
    ctx.strokeStyle = '#7C3AED';
    ctx.lineWidth = 14 * ratio + 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.ellipse(0, -34, 72 + prog * 36, 26 + prog * 12, 0, -Math.PI * 0.85, Math.PI * 0.15);
    ctx.stroke();
    // 流体黑色拍击触手
    ctx.fillStyle = '#14121B';
    ctx.strokeStyle = '#DDD6FE';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-dir * 18, 8);
    ctx.bezierCurveTo(-dir * 34, -56, dir * 24, -76, dir * 88 * (0.4 + prog * 0.6), -26);
    ctx.bezierCurveTo(dir * 30, -44, dir * 12, -18, dir * 16, 8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (e.kind === 'shadowDomainBurst') {
    // 领域展开·深影蚀月爆发
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = Math.min(1, ratio * 1.2);
    const prog = 1 - ratio;
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 7 * ratio + 2;
    ctx.beginPath();
    ctx.arc(0, 0, 36 + prog * 340, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#14121B';
    ctx.lineWidth = 16 * ratio + 4;
    ctx.beginPath();
    ctx.arc(0, 0, 22 + prog * 280, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'rootSpikeBurst') {
    // 绘绘骷 1 技：粗壮缠金巨木刺破土上穿 + 地面裂环
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = Math.min(1, ratio * 1.25);
    const prog = 1 - ratio;
    const thrust = prog < 0.25 ? prog / 0.25 : 1 - (prog - 0.25) * 0.35;
    const h = 152 * Math.max(0.2, thrust);

    // 地面冲击双环
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 4 * ratio + 1.2;
    ctx.beginPath();
    ctx.ellipse(0, 4, 52 + prog * 68, 20 + prog * 24, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 3 根交错破土尖木刺（主刺高耸 + 两侧副刺）
    const spikes: Array<[number, number, number, number]> = [
      [-26, -12, h * 0.62, 16],
      [26, 10, h * 0.58, 15],
      [0, 0, h, 24],
    ];
    for (const [sx, tilt, sh, bw] of spikes) {
      ctx.fillStyle = '#5D402C';
      ctx.strokeStyle = '#2B1D13';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(sx - bw, 6);
      ctx.quadraticCurveTo(sx - bw * 0.45 + tilt * 0.4, -sh * 0.52, sx + tilt, -sh);
      ctx.quadraticCurveTo(sx + bw * 0.45 + tilt * 0.4, -sh * 0.52, sx + bw, 6);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 鎏金木脉高光
      ctx.strokeStyle = '#E5C158';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(sx, 2);
      ctx.quadraticCurveTo(sx + tilt * 0.5, -sh * 0.5, sx + tilt * 0.92, -sh * 0.88);
      ctx.stroke();
    }
  } else if (e.kind === 'leafBurst') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 3.5 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + p * 66, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 2 * ratio + 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + p * 44, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'vineArmorBreak') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 5 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 28 + p * 54, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 2.5 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 18 + p * 38, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'healPulse') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio * 0.88;
    const p = 1 - ratio;
    const grad = ctx.createLinearGradient(0, 14, 0, -120);
    grad.addColorStop(0, `rgba(134, 239, 172, ${0.55 * ratio})`);
    grad.addColorStop(0.55, `rgba(229, 193, 88, ${0.32 * ratio})`);
    grad.addColorStop(1, 'rgba(134, 239, 172, 0)');
    ctx.fillStyle = grad;
    ctx.fillRect(-36, -120, 72, 134);
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 2.8 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 10, 44 + p * 34, 16 + p * 12, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'ancientTreeRise') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const beam = ctx.createLinearGradient(0, 20, 0, -340);
    beam.addColorStop(0, `rgba(163, 217, 119, ${0.72 * ratio})`);
    beam.addColorStop(0.5, `rgba(229, 193, 88, ${0.46 * ratio})`);
    beam.addColorStop(1, 'rgba(229, 193, 88, 0)');
    ctx.fillStyle = beam;
    ctx.fillRect(-75 * (1 - p * 0.35), -340, 150 * (1 - p * 0.35), 360);
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 4.5 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 4, 72 + p * 145, 24 + p * 48, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'starMeteorImpact') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const spread = 1 - ratio;
    const glow = ctx.createRadialGradient(0, 18, 10, 0, 18, 115 + spread * 55);
    glow.addColorStop(0, `rgba(255, 255, 255, ${0.72 * ratio})`);
    glow.addColorStop(0.45, e.color);
    glow.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.ellipse(0, 18, 115 + spread * 55, 44 + spread * 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = e.color;
    ctx.lineWidth = 5 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 18, 76 + spread * 82, 32 + spread * 30, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 18, 48 + spread * 48, 20 + spread * 18, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'nebulaBurst') {
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const pillarW = (1 - p * 0.35) * 160;
    const pillarGrad = ctx.createLinearGradient(0, 30, 0, -360);
    pillarGrad.addColorStop(0, `rgba(253, 224, 71, ${0.75 * ratio})`);
    pillarGrad.addColorStop(0.5, `rgba(244, 114, 182, ${0.48 * ratio})`);
    pillarGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(-pillarW / 2, -360, pillarW, 390);

    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4 * ratio + 1;
    ctx.rotate(p * 0.6);
    drawStar5Path(ctx, 44 + p * 180, 0.44);
    ctx.stroke();
  } else if (e.kind === 'spatialSlashBurst') {
    // 宿傩式空间切裂命中瞬闪：极细冷白十字切芒 + 黑紫菱形空间裂口
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const r = 18 + p * 38;
    ctx.fillStyle = '#09061B';
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.34);
    ctx.lineTo(r * 0.34, 0);
    ctx.lineTo(0, r * 0.34);
    ctx.lineTo(-r * 0.34, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.0 * ratio + 0.6;
    ctx.beginPath();
    ctx.moveTo(-r, -r * 0.25);
    ctx.lineTo(r, r * 0.25);
    ctx.moveTo(r * 0.55, -r * 0.65);
    ctx.lineTo(-r * 0.55, r * 0.65);
    ctx.stroke();
  } else if (e.kind === 'spatialOctagonField') {
    // 技能 1：自身 10 米内八边形空间斩结界轮廓（暗紫空间暗化 + 极细冰蓝/纯白八边形边框与顶点菱星）
    ctx.translate(e.x, e.y - e.z);
    const p = 1 - ratio;
    const scale = p < 0.15 ? 0.72 + (p / 0.15) * 0.28 : 1;
    const rx = 265 * scale;
    const ry = 175 * scale;

    const traceOctagon = (sx: number, sy: number) => {
      ctx.beginPath();
      for (let v = 0; v < 8; v++) {
        const a = (v / 8) * Math.PI * 2 + Math.PI / 8;
        const vx = Math.cos(a) * sx;
        const vy = Math.sin(a) * sy;
        if (v === 0) ctx.moveTo(vx, vy);
        else ctx.lineTo(vx, vy);
      }
      ctx.closePath();
    };

    // 暗紫空间切面底色
    ctx.fillStyle = '#09061B';
    ctx.globalAlpha = 0.24 * ratio;
    traceOctagon(rx, ry);
    ctx.fill();

    // 内层空间紫细框
    ctx.strokeStyle = '#A78BFA';
    ctx.globalAlpha = 0.7 * ratio;
    ctx.lineWidth = 1.6;
    traceOctagon(rx * 0.94, ry * 0.94);
    ctx.stroke();

    // 外层冰蓝 + 纯白锋利八边形主边框
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = 0.88 * ratio;
    ctx.lineWidth = 3.2 * ratio + 0.8;
    traceOctagon(rx, ry);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = ratio;
    ctx.lineWidth = 1.5;
    traceOctagon(rx, ry);
    ctx.stroke();

    // 八个顶点极细菱星锚点
    ctx.fillStyle = '#FFFFFF';
    for (let v = 0; v < 8; v++) {
      const a = (v / 8) * Math.PI * 2 + Math.PI / 8;
      const vx = Math.cos(a) * rx;
      const vy = Math.sin(a) * ry;
      const r = 3.8 * ratio + 1;
      ctx.beginPath();
      ctx.moveTo(vx, vy - r);
      ctx.lineTo(vx + r, vy);
      ctx.lineTo(vx, vy + r);
      ctx.lineTo(vx - r, vy);
      ctx.closePath();
      ctx.fill();
    }
  } else if (e.kind === 'catSlamWave') {
    // 芸香 1 技落地双层冲击波：内圈亮金高伤区 + 外圈暖棕边缘震荡波
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = '#8C5A3C';
    ctx.lineWidth = 4.5 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 36 + p * 105, (36 + p * 105) * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 3.2 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, 18 + p * 60, (18 + p * 60) * 0.46, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
    ctx.beginPath();
    ctx.ellipse(0, 0, 22 + p * 46, (22 + p * 46) * 0.46, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'catWallBounce') {
    // 芸香 2/3 技撞墙星芒火花闪
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = e.color || '#FBBF24';
    ctx.lineWidth = 2.6 * ratio + 0.8;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI * 2 + p * 0.5;
      const r0 = 8 + p * 14;
      const r1 = 22 + p * 44;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * r0, Math.sin(a) * r0);
      ctx.lineTo(Math.cos(a) * r1, Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2 * ratio;
    ctx.beginPath();
    ctx.arc(0, 0, 10 + p * 34, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'catExplosion') {
    // 芸香 3 技核爆分裂 / 复原爆闪：暖棕金橘双环 + 奶油白闪核
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    const isBig = e.maxLife >= 24;
    const maxR = isBig ? 155 : 78;
    const grad = ctx.createRadialGradient(0, 0, 4, 0, 0, 24 + p * maxR);
    grad.addColorStop(0, 'rgba(255, 251, 235, 0.92)');
    grad.addColorStop(0.45, 'rgba(251, 191, 36, 0.58)');
    grad.addColorStop(0.78, 'rgba(140, 90, 60, 0.35)');
    grad.addColorStop(1, 'rgba(140, 90, 60, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, 24 + p * maxR, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F4A5AE';
    ctx.lineWidth = 3 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 16 + p * maxR * 0.85, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'spatialDomainBurst') {
    // 千系裂空 / 合围裂空展开：冷冽银白/冰蓝扩张结界环 + 6 道瞬闪极细空间丝线
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;
    ctx.strokeStyle = '#7DD3FC';
    ctx.lineWidth = 2.6 * ratio + 0.8;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + p * 210, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 1.6 * ratio + 0.5;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + p * 150, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5 * ratio + 0.4;
    for (let k = 0; k < 6; k++) {
      const a = (k / 6) * Math.PI + p * 0.35;
      const d = 50 + p * 180;
      ctx.beginPath();
      ctx.moveTo(-Math.cos(a) * d, -Math.sin(a) * d * 0.65);
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d * 0.65);
      ctx.stroke();
    }
  } else if (e.kind === 'catClawStrike') {
    // 泷泽 辰：巨型猫爪落击 + 双层地面冲击波 + 四道高对比度裂爪痕
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const spread = 1 - ratio;

    // 地面冲击光晕与双层椭圆波纹
    const impactGlow = ctx.createRadialGradient(0, 12, 8, 0, 12, 110 + spread * 50);
    impactGlow.addColorStop(0, `rgba(255, 241, 242, ${0.55 * ratio})`);
    impactGlow.addColorStop(0.5, `rgba(244, 182, 194, ${0.32 * ratio})`);
    impactGlow.addColorStop(1, 'rgba(244, 182, 194, 0)');
    ctx.fillStyle = impactGlow;
    ctx.beginPath();
    ctx.ellipse(0, 12, 110 + spread * 55, 42 + spread * 24, 0, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#F4B6C2';
    ctx.lineWidth = 5.5 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 12, 85 + spread * 84, 34 + spread * 30, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.6 * ratio + 1;
    ctx.beginPath();
    ctx.ellipse(0, 12, 54 + spread * 54, 22 + spread * 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 四道凌厉深靛外描 + 樱粉过渡 + 纯白内芯裂爪痕
    ctx.lineCap = 'round';
    for (let i = -1.5; i <= 1.5; i += 1) {
      const ox = i * 35;
      const topY = -104 + Math.abs(i) * 8;
      const botY = 28 + Math.abs(i) * 4;
      ctx.strokeStyle = '#1E293B';
      ctx.lineWidth = 13 * ratio + 2.5;
      ctx.beginPath();
      ctx.moveTo(ox - 32, topY);
      ctx.quadraticCurveTo(ox + 4, (topY + botY) * 0.45, ox + 28, botY);
      ctx.stroke();

      ctx.strokeStyle = '#FB7185';
      ctx.lineWidth = 8 * ratio + 1.5;
      ctx.beginPath();
      ctx.moveTo(ox - 28, topY + 4);
      ctx.quadraticCurveTo(ox + 4, (topY + botY) * 0.45, ox + 25, botY - 2);
      ctx.stroke();

      ctx.strokeStyle = '#FFF1F2';
      ctx.lineWidth = 3.8 * ratio + 1;
      ctx.beginPath();
      ctx.moveTo(ox - 24, topY + 8);
      ctx.quadraticCurveTo(ox + 4, (topY + botY) * 0.45, ox + 22, botY - 4);
      ctx.stroke();
    }
  } else if (e.kind === 'domainBurst') {
    // 领域展开结界大爆发：三层扩散结界环 + 樱月光柱 + 放射符纹线
    ctx.translate(e.x, e.y - e.z);
    ctx.globalAlpha = ratio;
    const p = 1 - ratio;

    // 垂直冲天夜樱光柱（瞬时爆发感）
    const pillarW = (1 - p * 0.4) * 140;
    const pillarGrad = ctx.createLinearGradient(0, 20, 0, -340);
    pillarGrad.addColorStop(0, `rgba(255, 241, 242, ${0.7 * ratio})`);
    pillarGrad.addColorStop(0.45, `rgba(244, 182, 194, ${0.42 * ratio})`);
    pillarGrad.addColorStop(1, 'rgba(147, 197, 253, 0)');
    ctx.fillStyle = pillarGrad;
    ctx.fillRect(-pillarW / 2, -340, pillarW, 360);

    // 三层扩散结界椭圆
    ctx.strokeStyle = '#F4B6C2';
    ctx.lineWidth = 9 * ratio + 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 44 + p * 480, 22 + p * 205, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 4.5 * ratio + 1.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, 28 + p * 380, 14 + p * 160, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#93C5FD';
    ctx.lineWidth = 3 * ratio + 1;
    ctx.setLineDash([16, 12]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 18 + p * 310, 9 + p * 130, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  } else if (e.kind === 'domainClashPulse') {
    // 领域对抗注能脉冲：中心十字星芒 + 双层冲击波
    ctx.translate(e.x, e.y - e.z);
    const p = 1 - ratio;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ratio * 0.92;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 7 * ratio + 2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 26 + p * 170, 38 + p * 230, 0, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3 * ratio + 1;
    ctx.beginPath();
    ctx.moveTo(-140 * (0.4 + p), 0);
    ctx.lineTo(140 * (0.4 + p), 0);
    ctx.moveTo(0, -180 * (0.4 + p));
    ctx.lineTo(0, 180 * (0.4 + p));
    ctx.stroke();
  } else if (e.kind === 'domainClashShatter') {
    // 领域对抗决胜瞬间的结界碎裂爆波
    ctx.translate(e.x, e.y - e.z);
    const p = 1 - ratio;
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = ratio;
    const rad = 60 + p * 560;
    const grad = ctx.createRadialGradient(0, 0, 8, 0, 0, rad);
    grad.addColorStop(0, `rgba(255, 255, 255, ${0.95 * ratio})`);
    grad.addColorStop(0.35, e.color);
    grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(0, 0, rad, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 8 * ratio + 2;
    ctx.beginPath();
    ctx.arc(0, 0, 36 + p * 440, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'parryFlash') {
    // 琴吹未夜 2 技能强化招架弹反局部爆发（多层渐变辉光 + 双冲击波环 + 菱形刃框 + 锐利四芒十字，无全屏闪）
    ctx.translate(e.x, e.y - e.z);
    const expand = 1 - ratio;

    // 1. 局部冷青绿+纯白渐变爆发辉光
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const burstR = 46 + expand * 78;
    const burstGrad = ctx.createRadialGradient(0, 0, 2, 0, 0, burstR);
    burstGrad.addColorStop(0, `rgba(255, 255, 255, ${(ratio * 0.95).toFixed(3)})`);
    burstGrad.addColorStop(0.35, `rgba(199, 222, 201, ${(ratio * 0.72).toFixed(3)})`);
    burstGrad.addColorStop(0.7, `rgba(155, 184, 159, ${(ratio * 0.35).toFixed(3)})`);
    burstGrad.addColorStop(1, 'rgba(155, 184, 159, 0)');
    ctx.fillStyle = burstGrad;
    ctx.beginPath();
    ctx.arc(0, 0, burstR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 双层错峰扩散冲击波环
    ctx.globalAlpha = ratio;
    ctx.strokeStyle = e.color;
    ctx.lineWidth = 6 * ratio + 2;
    ctx.beginPath();
    ctx.arc(0, 0, 26 + expand * 92, 0, Math.PI * 2);
    ctx.stroke();

    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3 * ratio + 1;
    ctx.beginPath();
    ctx.arc(0, 0, 14 + expand * 66, 0, Math.PI * 2);
    ctx.stroke();

    // 3. 战术菱形共振框
    const dia = 24 + expand * 52;
    ctx.strokeStyle = '#E6F2E8';
    ctx.lineWidth = 2.6 * ratio + 1;
    ctx.beginPath();
    ctx.moveTo(0, -dia);
    ctx.lineTo(dia, 0);
    ctx.lineTo(0, dia);
    ctx.lineTo(-dia, 0);
    ctx.closePath();
    ctx.stroke();

    // 4. 锋利变宽四芒十字迸裂闪光（尖锐拉长）
    const arm = 48 + expand * 76;
    const w = 8 * ratio + 1.5;
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(0, -arm);
    ctx.lineTo(w, -w);
    ctx.lineTo(arm * 1.15, 0);
    ctx.lineTo(w, w);
    ctx.lineTo(0, arm);
    ctx.lineTo(-w, w);
    ctx.lineTo(-arm * 1.15, 0);
    ctx.lineTo(-w, -w);
    ctx.closePath();
    ctx.fill();
  } else if (e.kind === 'muzzleFlash') {
    // 琴吹未夜 M45A1 三层战术枪口焰（热晕 + 制退侧焰 + 尖锐主焰 + 炽白核心）
    ctx.translate(e.x, e.y - e.z);
    ctx.scale(e.facing ?? 1, 1);

    // 1. 外层暖黄热晕（lighter）
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const flashGrad = ctx.createRadialGradient(8, 0, 2, 12, 0, 34 * ratio + 12);
    flashGrad.addColorStop(0, `rgba(255, 255, 255, ${ratio.toFixed(3)})`);
    flashGrad.addColorStop(0.45, `rgba(254, 240, 138, ${(ratio * 0.78).toFixed(3)})`);
    flashGrad.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = flashGrad;
    ctx.beginPath();
    ctx.arc(10, 0, 34 * ratio + 12, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 2. 多瓣尖锐枪口焰（前喷主锥 + 上下侧喷制退焰）
    ctx.globalAlpha = ratio;
    ctx.fillStyle = '#FEF08A';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(14 * ratio + 5, -16 * ratio - 4);
    ctx.lineTo(12 * ratio + 4, -4 * ratio);
    ctx.lineTo(44 * ratio + 12, 0);
    ctx.lineTo(12 * ratio + 4, 4 * ratio);
    ctx.lineTo(14 * ratio + 5, 16 * ratio + 4);
    ctx.closePath();
    ctx.fill();

    // 3. 炽白高光内核
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.ellipse(10 * ratio + 4, 0, 14 * ratio + 4, 4.5 * ratio + 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (e.kind === 'bladeSlash') {
    // 琴吹未夜短刀切态 / 弹反 / 二段斩击实时导光弧带
    ctx.translate(e.x, e.y - e.z);
    ctx.scale(e.facing ?? 1, 1);

    // 1. 外层青绿导光辉晕
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const slashGrad = ctx.createLinearGradient(-32, -40, 42, 34);
    slashGrad.addColorStop(0, 'rgba(155, 184, 159, 0)');
    slashGrad.addColorStop(0.45, `rgba(155, 184, 159, ${(ratio * 0.85).toFixed(3)})`);
    slashGrad.addColorStop(0.85, `rgba(230, 242, 232, ${(ratio * 0.95).toFixed(3)})`);
    slashGrad.addColorStop(1, `rgba(255, 255, 255, ${ratio.toFixed(3)})`);
    ctx.fillStyle = slashGrad;
    ctx.beginPath();
    ctx.moveTo(-30, -38);
    ctx.quadraticCurveTo(28, -10, 42, 32);
    ctx.quadraticCurveTo(14, 2, -30, -38);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // 2. 锋利纯白导光内芯
    ctx.globalAlpha = ratio;
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3.2 * ratio + 1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(-22, -30);
    ctx.quadraticCurveTo(22, -4, 36, 26);
    ctx.stroke();
  } else if (e.kind === 'guardBreakBurst' || e.kind === 'yellowGuard') {
    ctx.translate(e.x, e.y - e.z);
    ctx.strokeStyle = e.color;
    ctx.globalAlpha = ratio;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(0, 0, (1 - ratio) * 82 + 20, 0, Math.PI * 2);
    ctx.stroke();
  } else if (e.kind === 'skill3Flash') {
    ctx.globalAlpha = Math.min(1, ratio * 1.6);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fillRect(0, STAGE_HEIGHT * 0.32, STAGE_WIDTH, 76);
    ctx.fillStyle = '#fde047';
    ctx.font = 'italic 900 38px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(e.text ?? '三技能爆发!', STAGE_WIDTH / 2, STAGE_HEIGHT * 0.32 + 52);
  } else if (e.kind === 'floatingText' && e.text) {
    const rise = (1 - ratio) * 38;
    ctx.globalAlpha = Math.min(1, ratio * 1.5);
    ctx.font = 'bold 20px "Microsoft YaHei", sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
    ctx.strokeText(e.text, e.x, e.y - e.z - rise);
    ctx.fillStyle = e.color;
    ctx.fillText(e.text, e.x, e.y - e.z - rise);
  }

  ctx.restore();
}

function drawBox3DDebug(
  ctx: CanvasRenderingContext2D,
  box: Box3D,
  stroke: string,
  fill: string,
): void {
  ctx.fillStyle = fill;
  ctx.strokeStyle = stroke;
  ctx.lineWidth = 1.5;
  ctx.fillRect(box.x, box.y - box.depthY, box.w, box.depthY * 2);
  ctx.strokeRect(box.x, box.y - box.depthY, box.w, box.depthY * 2);

  const topY = box.y - box.z - box.h;
  ctx.fillRect(box.x, topY, box.w, box.h);
  ctx.strokeRect(box.x, topY, box.w, box.h);
}

function drawDebugBoxes(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  for (const f of state.fighters) {
    drawBox3DDebug(
      ctx,
      getFighterHurtbox(f),
      'rgba(74, 222, 128, 0.95)',
      'rgba(74, 222, 128, 0.14)',
    );
    const hitbox = getActiveHitbox(f);
    if (hitbox) {
      drawBox3DDebug(
        ctx,
        hitbox,
        'rgba(248, 113, 113, 0.98)',
        'rgba(248, 113, 113, 0.25)',
      );
    }

    const buffSummary =
      f.buffs.length > 0
        ? f.buffs.map((b) => `${BUFF_REGISTRY[b.id].shortLabel}x${b.stacks}`).join(' ')
        : 'no-buff';

    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(f.x - 92, f.y + 12, 184, 56);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '11px monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `${f.state}${f.currentSkill ? ':' + f.currentSkill : ''} f=${f.stateFrame} dash=${f.dashFrames}`,
      f.x,
      f.y + 27,
    );
    ctx.fillText(
      `E=${f.energy.toFixed(1)} G=${Math.round(f.guardGauge)} prot=${Math.round(f.protection)}`,
      f.x,
      f.y + 43,
    );
    ctx.fillStyle = '#fde047';
    ctx.fillText(buffSummary, f.x, f.y + 59);
  }

  for (const p of state.projectiles) {
    drawBox3DDebug(
      ctx,
      getProjectileHitbox(p),
      'rgba(251, 146, 60, 0.95)',
      'rgba(251, 146, 60, 0.22)',
    );
  }
}
