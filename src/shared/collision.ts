import {
  DEPTH_Y_TOLERANCE_BONUS,
  FIGHTER_BODY_H,
  FIGHTER_BODY_W,
  FIGHTER_DEPTH_Y,
} from './constants';
import { getFighterMove } from './skills';
import type { Box3D, Fighter, Projectile } from './types';

export function getFighterHurtbox(f: Fighter): Box3D {
  const isDown = f.state === 'knockdown';
  const w = isDown ? FIGHTER_BODY_H * 0.72 : FIGHTER_BODY_W;
  const h = isDown ? 36 : FIGHTER_BODY_H;
  return {
    x: f.x - w / 2,
    w,
    z: f.z,
    h,
    y: f.y,
    depthY: FIGHTER_DEPTH_Y,
  };
}

export function getActiveHitbox(f: Fighter): Box3D | null {
  if (f.state !== 'attack' || !f.currentSkill) return null;
  const move = getFighterMove(f, f.currentSkill);
  if (move.hitboxW <= 0 || move.hitboxH <= 0) return null;
  if (f.stateFrame < move.activeStart || f.stateFrame > move.activeEnd) {
    return null;
  }

  const left =
    f.facing === 1
      ? f.x + move.hitboxOffsetX
      : f.x - move.hitboxOffsetX - move.hitboxW;

  return {
    x: left,
    w: move.hitboxW,
    z: f.z + move.hitboxOffsetZ,
    h: move.hitboxH,
    y: f.y,
    depthY: move.depthY,
  };
}

export function getProjectileHitbox(p: Projectile): Box3D {
  return {
    x: p.x - p.width / 2,
    w: p.width,
    z: Math.max(0, p.z - p.height / 2),
    h: p.height,
    y: p.y,
    depthY: p.depthY,
  };
}

/**
 * 2.5D 判定检测：X 轴重叠 + Z 轴(高度)重叠 + Y 轴纵深容差
 */
export function boxesOverlap3D(a: Box3D, b: Box3D): boolean {
  const overlapX = a.x < b.x + b.w && a.x + a.w > b.x;
  if (!overlapX) return false;

  const overlapZ = a.z < b.z + b.h && a.z + a.h > b.z;
  if (!overlapZ) return false;

  const distY = Math.abs(a.y - b.y);
  return distY <= a.depthY + b.depthY + DEPTH_Y_TOLERANCE_BONUS;
}
