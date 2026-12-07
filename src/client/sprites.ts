import {
  GUARD_BREAK_STUN_FRAMES,
  KNOCKDOWN_FRAMES,
  PERFECT_GUARD_FRAMES,
  WAKEUP_FRAMES,
} from '../shared/constants';
import { getFighterMove } from '../shared/skills';
import type { EffectEvent, Fighter, GameState, Projectile } from '../shared/types';

export interface GridSheetAsset {
  img: HTMLImageElement;
  loaded: boolean;
  cols: number;
  rows: number;
  totalFrames: number;
}

export interface SpriteDrawChoice {
  sheet: GridSheetAsset;
  frameIndex: number;
  drawSize: number;
  footOffsetY: number;
}

const BASE = `${import.meta.env.BASE_URL}sprites/beisheng_pack`;
const SPRITE_VERSION = 'v3_comic';

function loadGrid(
  path: string,
  cols: number,
  rows: number,
  totalFrames = cols * rows,
): GridSheetAsset {
  const img = new Image();
  const asset: GridSheetAsset = {
    img,
    loaded: false,
    cols,
    rows,
    totalFrames,
  };
  img.onload = () => {
    asset.loaded = true;
  };
  img.src = `${BASE}/${path}?v=${SPRITE_VERSION}`;
  return asset;
}

const charSheets = {
  idle: loadGrid('characters/beisheng_idle.png', 6, 1),
  run: loadGrid('characters/run.png', 4, 2),
  retreat: loadGrid('characters/retreat_strafe.png', 6, 1),
  dash: loadGrid('characters/energy_dash.png', 4, 1),
  guard: loadGrid('characters/guard.png', 6, 1),
  dashGuard: loadGrid('characters/dash_guard.png', 4, 1),
  guardBreak: loadGrid('characters/guard_break.png', 4, 1),
  hitLaunch: loadGrid('characters/hitstun_launched.png', 6, 1),
  kdWakeVic: loadGrid('characters/knockdown_wakeup_victory.png', 6, 1),
  atk1: loadGrid('characters/atk1_foam_shot.png', 6, 1),
  atk2: loadGrid('characters/atk2_milk_beam.png', 4, 2),
  atk3: loadGrid('characters/atk3_giant_smash.png', 4, 2),
  atk4: loadGrid('characters/atk4_rear_base_jet.png', 4, 2),
  atk5: loadGrid('characters/atk5_giant_toss.png', 4, 2),
  skill1: loadGrid('characters/skill1_bottle_cannon.png', 6, 1),
  skill2: loadGrid('characters/skill2_milk_wave.png', 4, 2),
  skill3: loadGrid('characters/skill3_milk_tide.png', 4, 2),
};

const projSheets = {
  foamOrb: loadGrid('projectiles/projectile_foam_orb.png', 4, 1),
  giantBottle: loadGrid('projectiles/projectile_giant_bottle.png', 4, 1),
  bottleCannon: loadGrid('projectiles/projectile_bottle_cannon.png', 4, 1),
  milkBeam: loadGrid('projectiles/projectile_milk_beam.png', 4, 1),
};

const vfxSheet = loadGrid('vfx/beisheng_vfx.png', 4, 4);

// 每格 512x512，地面脚底基准 y≈460（距底边 52px）；渲染尺寸 242px 时人物净高 ~162px，脚底偏移 ~25px
const DEFAULT_DRAW_SIZE = 242;
const DEFAULT_FOOT_OFFSET_Y = 25;

function clampIdx(i: number, maxExclusive: number): number {
  if (i < 0) return 0;
  if (i >= maxExclusive) return maxExclusive - 1;
  return i;
}

function progressFrame(current: number, total: number, frameCount: number): number {
  const ratio = Math.max(0, Math.min(0.999, current / Math.max(1, total)));
  return clampIdx(Math.floor(ratio * frameCount), frameCount);
}

function pick(
  sheet: GridSheetAsset,
  frameIndex: number,
  drawSize = DEFAULT_DRAW_SIZE,
  footOffsetY = DEFAULT_FOOT_OFFSET_Y,
): SpriteDrawChoice | null {
  if (!sheet.loaded) return null;
  return {
    sheet,
    frameIndex: clampIdx(frameIndex, sheet.totalFrames),
    drawSize,
    footOffsetY,
  };
}

/**
 * 为「南城 北笙」精准映射 17 套动作序列帧
 */
export function resolveFighterSprite(
  f: Fighter,
  state: GameState,
): SpriteDrawChoice | null {
  if (f.config.visualStyle !== 'beisheng') return null;

  const gf = state.frame;

  // 胜利定格（对局获胜时播放胜利抛瓶微笑帧 4 -> 5）
  if (state.winner === f.id && (f.state === 'idle' || f.state === 'move')) {
    const idx = Math.floor(gf / 22) % 2 === 0 ? 4 : 5;
    return pick(charSheets.kdWakeVic, idx);
  }

  switch (f.state) {
    case 'idle': {
      const idx = Math.floor(gf / 8) % 6;
      return pick(charSheets.idle, idx);
    }

    case 'move': {
      if (f.dashFrames > 0) {
        const elapsed = 10 - f.dashFrames;
        return pick(charSheets.dash, progressFrame(elapsed, 10, 4));
      }
      // 面向与水平速度同向 -> 8 帧向前疾跑；否则 -> 6 帧后撤/纵深走位
      const movingForward = f.vx * f.facing > 0.5;
      if (movingForward) {
        const idx = Math.floor(gf / 4) % 8;
        return pick(charSheets.run, idx);
      }
      const idx = Math.floor(gf / 6) % 6;
      return pick(charSheets.retreat, idx);
    }

    case 'jump': {
      if (f.dashFrames > 0) {
        const elapsed = 11 - f.dashFrames;
        return pick(charSheets.dash, progressFrame(elapsed, 11, 4));
      }
      const idx = f.vz > 3.5 ? 3 : f.vz > -3.5 ? 4 : 5;
      return pick(charSheets.hitLaunch, idx);
    }

    case 'guard': {
      if (f.dashFrames > 0) {
        const elapsed = 10 - f.dashFrames;
        return pick(charSheets.dashGuard, progressFrame(elapsed, 10, 4));
      }
      if (f.perfectGuardWindowFrames > 14) {
        return pick(charSheets.guard, 1); // 完美格挡金光帧
      }
      if (f.guardHoldFrames <= Math.min(4, PERFECT_GUARD_FRAMES)) {
        return pick(charSheets.guard, 0); // 举瓶起盾
      }
      // 持续格挡稳态/受震循环（帧 2, 3, 4）
      const idx = 2 + (Math.floor(gf / 8) % 3);
      return pick(charSheets.guard, idx);
    }

    case 'guardBreak': {
      const elapsed = GUARD_BREAK_STUN_FRAMES - f.stunFrames;
      return pick(charSheets.guardBreak, progressFrame(elapsed, GUARD_BREAK_STUN_FRAMES, 4));
    }

    case 'hitstun': {
      const idx = f.stateFrame < 5 ? 0 : f.stateFrame < 13 ? 1 : 2;
      return pick(charSheets.hitLaunch, idx);
    }

    case 'launched': {
      // 3: 起飞, 4: 顶点, 5: 下坠
      const idx = f.vz > 3.5 ? 3 : f.vz > -3.5 ? 4 : 5;
      return pick(charSheets.hitLaunch, idx);
    }

    case 'knockdown': {
      const idx = f.stateFrame < Math.min(8, KNOCKDOWN_FRAMES) ? 0 : 1;
      return pick(charSheets.kdWakeVic, idx);
    }

    case 'ko': {
      return pick(charSheets.kdWakeVic, 1);
    }

    case 'wakeup': {
      const idx = f.stateFrame < WAKEUP_FRAMES / 2 ? 2 : 3;
      return pick(charSheets.kdWakeVic, idx);
    }

    case 'attack': {
      if (!f.currentSkill) return pick(charSheets.idle, 0);
      const move = getFighterMove(f, f.currentSkill);
      const sf = f.stateFrame;

      switch (f.currentSkill) {
        case 'atk1':
          return pick(charSheets.atk1, progressFrame(sf, move.totalFrames, 6));

        case 'atk2': {
          // 0~1 起手，2~5 按住持续奶束循环，末尾 6~7 收招
          if (sf < 6) return pick(charSheets.atk2, sf < 3 ? 0 : 1);
          if (sf >= move.totalFrames - 8) {
            return pick(charSheets.atk2, sf >= move.totalFrames - 4 ? 7 : 6);
          }
          const loopIdx = 2 + (Math.floor((sf - 6) / 4) % 4);
          return pick(charSheets.atk2, loopIdx);
        }

        case 'atk3':
          return pick(charSheets.atk3, progressFrame(sf, move.totalFrames, 8), 268, 28);

        case 'atk4':
          return pick(charSheets.atk4, progressFrame(sf, move.totalFrames, 8), 264, 27);

        case 'atk5':
          return pick(charSheets.atk5, progressFrame(sf, move.totalFrames, 8), 262, 27);

        case 'airAtk':
          return pick(charSheets.atk3, progressFrame(sf, move.totalFrames, 8), 268, 28);

        case 'skill1':
          return pick(charSheets.skill1, progressFrame(sf, move.totalFrames, 6), 252, 26);

        case 'skill2':
          return pick(charSheets.skill2, progressFrame(sf, move.totalFrames, 8), 278, 30);

        case 'skill3': {
          const charge = move.chargeFrames ?? 30;
          if (sf < charge) {
            // 0.5s 霸体蓄力：帧 0 -> 1 -> 2
            return pick(charSheets.skill3, progressFrame(sf, charge, 3), 290, 31);
          }
          if (sf <= move.activeEnd) {
            // 多段巨量奶潮炮喷发循环：帧 3 -> 4 -> 5
            const loopIdx = 3 + (Math.floor((sf - charge) / 4) % 3);
            return pick(charSheets.skill3, loopIdx, 290, 31);
          }
          // 收招断流：帧 6 -> 7
          const recIdx = sf < move.activeEnd + 5 ? 6 : 7;
          return pick(charSheets.skill3, recIdx, 290, 31);
        }
      }
    }
  }
}

export function drawGridCell(
  ctx: CanvasRenderingContext2D,
  sheet: GridSheetAsset,
  frameIndex: number,
  dx: number,
  dy: number,
  dw: number,
  dh: number,
): void {
  const cellW = sheet.img.naturalWidth / sheet.cols;
  const cellH = sheet.img.naturalHeight / sheet.rows;
  const col = frameIndex % sheet.cols;
  const row = Math.floor(frameIndex / sheet.cols);
  ctx.drawImage(sheet.img, col * cellW, row * cellH, cellW, cellH, dx, dy, dw, dh);
}

export function drawSpriteFrame(
  ctx: CanvasRenderingContext2D,
  choice: SpriteDrawChoice,
  facing: 1 | -1,
): void {
  const { sheet, frameIndex, drawSize, footOffsetY } = choice;
  ctx.save();
  ctx.scale(facing, 1);
  drawGridCell(
    ctx,
    sheet,
    frameIndex,
    -drawSize / 2,
    -drawSize + footOffsetY,
    drawSize,
    drawSize,
  );
  ctx.restore();
}

/**
 * 渲染北笙专属飞行道具序列帧（返回 true 表示已用高清贴图绘制）
 */
export function drawBeishengProjectileSprite(
  ctx: CanvasRenderingContext2D,
  p: Projectile,
  ownerVisualStyle: string | undefined,
  globalFrame: number,
): boolean {
  if (ownerVisualStyle !== 'beisheng') return false;

  let sheet: GridSheetAsset | null = null;
  let size = 110;
  if (p.skillId === 'atk1') {
    sheet = projSheets.foamOrb;
    size = 86;
  } else if (p.skillId === 'atk5') {
    sheet = projSheets.giantBottle;
    size = 136;
  } else if (p.skillId === 'skill1') {
    sheet = projSheets.bottleCannon;
    size = 148;
  }

  if (!sheet || !sheet.loaded) return false;

  const idx = Math.floor(globalFrame / 4) % 4;
  ctx.save();
  ctx.translate(p.x, p.y - p.z);
  ctx.scale(p.facing, 1);
  drawGridCell(ctx, sheet, idx, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

/**
 * 渲染独立 VFX 序列帧（beisheng_vfx.png 4×4：
 * Row 0 奶花受击、Row 1 完挡金光、Row 2 奶渍状态、Row 3 破防碎盾）
 */
export function drawVfxEventSprite(
  ctx: CanvasRenderingContext2D,
  e: EffectEvent,
): boolean {
  if (!vfxSheet.loaded) return false;

  let row = -1;
  let size = 128;
  if (e.kind === 'hitSpark') {
    row = 0;
    size = 118;
  } else if (e.kind === 'perfectGuardFlash') {
    row = 1;
    size = 170;
  } else if (e.kind === 'guardBreakBurst') {
    row = 3;
    size = 165;
  }

  if (row === -1) return false;

  const elapsed = e.maxLife - e.life;
  const col = progressFrame(elapsed, e.maxLife, 4);
  const frameIndex = row * 4 + col;

  ctx.save();
  ctx.translate(e.x, e.y - e.z);
  drawGridCell(ctx, vfxSheet, frameIndex, -size / 2, -size / 2, size, size);
  ctx.restore();
  return true;
}

/**
 * 为身上带有「奶渍 (milk_soak)」Debuff 的角色叠加独立水花特效（Row 2）
 */
export function drawMilkSoakOverlay(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  globalFrame: number,
): void {
  if (!vfxSheet.loaded) return;
  const hasSoak = f.buffs.some((b) => b.id === 'milk_soak' && b.stacks > 0);
  if (!hasSoak) return;

  const col = Math.floor(globalFrame / 7) % 4;
  const frameIndex = 2 * 4 + col;
  const size = 124;

  ctx.save();
  ctx.globalAlpha = 0.82;
  ctx.translate(f.x, f.y - f.z - 52);
  drawGridCell(ctx, vfxSheet, frameIndex, -size / 2, -size / 2, size, size);
  ctx.restore();
}
