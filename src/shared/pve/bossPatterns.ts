import { ARENA_MAX_X, ARENA_MAX_Y, ARENA_MIN_X, ARENA_MIN_Y } from '../constants';
import type { Facing, Fighter, GameState } from '../types';
import { getDifficultyProfile } from './difficulty';

function clamp(v: number, min: number, max: number): number {
  return v < min ? min : v > max ? max : v;
}

function getBossPalette(boss: Fighter): { main: string; core: string; warn: string } {
  if (boss.config.visualStyle === 'tianxi') {
    return { main: '#a78bfa', core: '#f5f3ff', warn: '#c084fc' };
  }
  if (boss.config.visualStyle === 'beisheng') {
    return { main: '#38bdf8', core: '#f0f9ff', warn: '#0ea5e9' };
  }
  return { main: boss.config.accentColor, core: '#ffffff', warn: '#f97316' };
}

function spawnBullet(
  state: GameState,
  boss: Fighter,
  vx: number,
  vy: number,
  damage: number,
  life: number,
  visual: 'orb' | 'ring_note' | 'aim_shard',
  color: string,
  coreColor: string,
): void {
  const facing: Facing = vx >= 0 ? 1 : -1;
  state.projectiles.push({
    id: state.nextEntityId++,
    owner: boss.id,
    skillId: 'atk1',
    x: boss.x + facing * 26,
    y: boss.y,
    z: Math.max(54, boss.z + 64),
    vx,
    vy,
    facing,
    width: visual === 'aim_shard' ? 32 : 26,
    height: 26,
    depthY: 22,
    life,
    maxLife: life,
    hitDone: false,
    color,
    coreColor,
    isDanmaku: true,
    grazed: false,
    visual,
    damageOverride: damage,
  });
}

/**
 * PVE Boss 弹幕与红圈预警调度器：
 * - 仅在 matchRule === 'pve' 且 boss.isBoss 为真时生效
 * - 破防虚弱期间暂停发射弹幕，给玩家完整的爆发窗口
 * - 血量 <= 50% 自动进入二阶段，解锁更密集的弹幕组合
 */
export function stepBossDanmaku(
  state: GameState,
  boss: Fighter,
  player: Fighter,
): void {
  if (state.matchRule !== 'pve' || !boss.isBoss) return;
  if (state.winner !== null || boss.state === 'ko' || player.state === 'ko') return;

  // 二阶段转换检测（血量 <= 50%）
  if (boss.bossPhase === 1 && boss.hp <= boss.maxHp * 0.5) {
    boss.bossPhase = 2;
    boss.danmakuCooldown = 40;
    boss.toughness = boss.maxToughness;
    boss.staggerFrames = 0;
    state.screenShake = Math.max(state.screenShake, 10);
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'skill3Flash',
      x: boss.x,
      y: boss.y,
      z: 60,
      life: 36,
      maxLife: 36,
      color: '#f43f5e',
      text: `${boss.config.name} · 二阶段弹幕狂暴!`,
    });
    return;
  }

  // 破防虚弱期间不发射弹幕
  if (boss.staggerFrames > 0) return;

  if (boss.danmakuCooldown > 0) {
    boss.danmakuCooldown--;
    return;
  }

  const pal = getBossPalette(boss);
  const diff = getDifficultyProfile(state.difficulty);
  const cdMult = diff.enemyDanmakuCooldownMult;
  const spdMult = diff.enemyDanmakuSpeedMult;
  const warnMult = diff.enemyWarningLeadMult;
  const phase2 = boss.bossPhase === 2;
  const pattern = boss.danmakuPatternIndex % 4;
  boss.danmakuPatternIndex++;

  const dx = player.x - boss.x;
  const dy = player.y - boss.y;
  const baseAngle = Math.atan2(dy, dx);

  if (pattern === 0) {
    // 1. 扇形散射弹幕（1 阶段 5 发，2 阶段 7 发）
    const count = phase2 ? 7 : 5;
    const spread = phase2 ? 0.96 : 0.76;
    const speed = (phase2 ? 8.2 : 7.0) * spdMult;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1) - 0.5;
      const ang = baseAngle + t * spread;
      spawnBullet(
        state,
        boss,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed * 0.42,
        phase2 ? 26 : 20,
        125,
        'orb',
        pal.main,
        pal.core,
      );
    }
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: boss.x,
      y: boss.y,
      z: boss.z + 135,
      life: 28,
      maxLife: 28,
      color: pal.main,
      text: '散射弹幕!',
    });
    boss.danmakuCooldown = Math.round((phase2 ? 125 : 170) * cdMult);
  } else if (pattern === 1) {
    // 2. 地面红圈预警轰炸（走位/闪避/跳跃皆可躲避）
    const zones = phase2 ? 3 : 2;
    const warnTimer = Math.max(30, Math.round((phase2 ? 48 : 54) * warnMult));
    for (let i = 0; i < zones; i++) {
      const offsetX = i === 0 ? 0 : (i === 1 ? 115 : -115);
      const offsetY = i === 0 ? 0 : (i === 1 ? -34 : 34);
      state.warningZones.push({
        id: state.nextEntityId++,
        owner: boss.id,
        x: clamp(player.x + offsetX, ARENA_MIN_X + 40, ARENA_MAX_X - 40),
        y: clamp(player.y + offsetY, ARENA_MIN_Y + 12, ARENA_MAX_Y - 12),
        radiusX: phase2 ? 66 : 58,
        radiusY: phase2 ? 32 : 28,
        timer: warnTimer,
        maxTimer: warnTimer,
        damage: phase2 ? 46 : 36,
        color: pal.warn,
      });
    }
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: boss.x,
      y: boss.y,
      z: boss.z + 135,
      life: 30,
      maxLife: 30,
      color: '#fb7185',
      text: '红圈预警 · 跳跃/闪避!',
    });
    boss.danmakuCooldown = Math.round((phase2 ? 135 : 185) * cdMult);
  } else if (pattern === 2) {
    // 3. 360° 环形弹幕（1 阶段 10 发，2 阶段 14 发）
    const count = phase2 ? 14 : 10;
    const speed = (phase2 ? 6.6 : 5.6) * spdMult;
    const rotOffset = (state.frame * 0.03) % (Math.PI * 2);
    for (let i = 0; i < count; i++) {
      const ang = rotOffset + (i * Math.PI * 2) / count;
      spawnBullet(
        state,
        boss,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed * 0.45,
        phase2 ? 24 : 18,
        145,
        'ring_note',
        pal.main,
        pal.core,
      );
    }
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: boss.x,
      y: boss.y,
      z: boss.z + 135,
      life: 28,
      maxLife: 28,
      color: pal.main,
      text: '环形弹幕!',
    });
    boss.danmakuCooldown = Math.round((phase2 ? 140 : 190) * cdMult);
  } else {
    // 4. 自机狙高速箭矢弹（锁定玩家当前方向）
    const speed = (phase2 ? 10.6 : 9.2) * spdMult;
    const offsets = phase2 ? [-0.14, 0, 0.14] : [-0.09, 0.09];
    for (const delta of offsets) {
      const ang = baseAngle + delta;
      spawnBullet(
        state,
        boss,
        Math.cos(ang) * speed,
        Math.sin(ang) * speed * 0.42,
        phase2 ? 30 : 24,
        115,
        'aim_shard',
        '#fb7185',
        '#fff1f2',
      );
    }
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: boss.x,
      y: boss.y,
      z: boss.z + 135,
      life: 28,
      maxLife: 28,
      color: '#fb7185',
      text: '锁定弹幕!',
    });
    boss.danmakuCooldown = Math.round((phase2 ? 115 : 160) * cdMult);
  }
}
