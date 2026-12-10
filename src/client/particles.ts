/**
 * 轻量 Canvas 粒子系统（纯客户端表现层，不参与任何判定与战斗数值）。
 * 固定粒子池上限，超限时覆盖最旧粒子；每个游戏帧最多更新一次。
 */

type ParticleShape = 'dot' | 'streak' | 'ring' | 'shard' | 'star' | 'star5' | 'note' | 'petal' | 'mist' | 'casing' | 'diamond' | 'leaf' | 'fur' | 'paw';

interface Particle {
  shape: ParticleShape;
  x: number;
  y: number;
  vx: number;
  vy: number;
  gravity: number;
  drag: number;
  life: number;
  maxLife: number;
  size0: number;
  size1: number;
  color: string;
  alpha: number;
  rot: number;
  spin: number;
  ringAspect?: number;
}

const MAX_PARTICLES = 640;
const pool: Particle[] = [];
let cursor = 0;

export const MILK_WHITE = '#FFFFFF';
export const MILK_CREAM = '#F0F9FF';
export const MILK_BLUE = '#BAE6FD';
export const MILK_MINT = '#7DD3FC';

const PALETTE = [MILK_WHITE, MILK_WHITE, MILK_CREAM, MILK_BLUE, MILK_MINT];

const rand = (a: number, b: number): number => a + Math.random() * (b - a);
const pick = (): string => PALETTE[(Math.random() * PALETTE.length) | 0];

function spawn(p: Partial<Particle> & { x: number; y: number }): void {
  const full: Particle = {
    shape: 'dot',
    vx: 0,
    vy: 0,
    gravity: 0,
    drag: 0.96,
    life: 18,
    maxLife: 18,
    size0: 4,
    size1: 0,
    color: pick(),
    alpha: 0.78,
    rot: 0,
    spin: 0,
    ...p,
  };
  full.maxLife = full.life;
  if (pool.length < MAX_PARTICLES) {
    pool.push(full);
  } else {
    pool[cursor] = full;
    cursor = (cursor + 1) % MAX_PARTICLES;
  }
}

export function clearParticles(): void {
  pool.length = 0;
  cursor = 0;
}

/** 推进一帧：位置、重力、阻力、寿命。 */
export function updateParticles(): void {
  for (let i = pool.length - 1; i >= 0; i--) {
    const p = pool[i];
    p.life -= 1;
    if (p.life <= 0) {
      pool[i] = pool[pool.length - 1];
      pool.pop();
      if (cursor >= pool.length) cursor = 0;
      continue;
    }
    p.vx *= p.drag;
    p.vy = p.vy * p.drag + p.gravity;
    p.x += p.vx;
    p.y += p.vy;
    p.rot += p.spin;
  }
}

export function drawParticles(ctx: CanvasRenderingContext2D): void {
  if (pool.length === 0) return;
  ctx.save();
  ctx.lineCap = 'round';
  for (const p of pool) {
    const t = p.life / p.maxLife; // 1 -> 0
    const size = p.size1 + (p.size0 - p.size1) * t;
    ctx.globalAlpha = p.alpha * Math.min(1, t * 1.6);
    if (p.shape === 'dot') {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, Math.max(0.4, size), 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'streak') {
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(0.6, size);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      ctx.lineTo(p.x - p.vx * 2.2, p.y - p.vy * 2.2);
      ctx.stroke();
    } else if (p.shape === 'ring') {
      // size0 为最终半径，size1 为起始半径；默认扁椭圆贴地，可由 ringAspect 指定纵横比
      const r = p.size0 + (p.size1 - p.size0) * t;
      const aspect = p.ringAspect ?? 0.34;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = 1.5 + 4 * t;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, Math.max(1, r), Math.max(1, r * aspect), 0, 0, Math.PI * 2);
      ctx.stroke();
    } else if (p.shape === 'star') {
      // 现代二次元四芒星芒
      const s = Math.max(1, size);
      const inner = s * 0.28;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(inner, -inner);
      ctx.lineTo(s, 0);
      ctx.lineTo(inner, inner);
      ctx.lineTo(0, s);
      ctx.lineTo(-inner, inner);
      ctx.lineTo(-s, 0);
      ctx.lineTo(-inner, -inner);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'star5') {
      // 现代二次元五角星碎片（朝凪猫猫专属，轻量 10 顶点绘制）
      const s = Math.max(1.5, size);
      const inner = s * 0.44;
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      for (let k = 0; k < 10; k++) {
        const r = k % 2 === 0 ? s : inner;
        const a = -Math.PI / 2 + (k * Math.PI) / 5;
        const px = Math.cos(a) * r;
        const py = Math.sin(a) * r;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'note') {
      // 轻量现代八分音符剪影
      const s = Math.max(2, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.2, s * 0.24);
      // 椭圆符头
      ctx.beginPath();
      ctx.ellipse(-s * 0.25, s * 0.35, s * 0.45, s * 0.32, -0.35, 0, Math.PI * 2);
      ctx.fill();
      // 符干 + 符尾
      ctx.beginPath();
      ctx.moveTo(s * 0.12, s * 0.25);
      ctx.lineTo(s * 0.12, -s * 0.95);
      ctx.quadraticCurveTo(s * 0.72, -s * 0.68, s * 0.52, -s * 0.15);
      ctx.stroke();
      ctx.restore();
    } else if (p.shape === 'leaf') {
      // 森系翠绿/鎏金嫩叶（双弧叶身 + 中脉微光，轻量 60FPS）
      const s = Math.max(2.0, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-s * 1.15, 0);
      ctx.quadraticCurveTo(-s * 0.15, -s * 0.62, s * 1.15, 0);
      ctx.quadraticCurveTo(-s * 0.15, s * 0.62, -s * 1.15, 0);
      ctx.closePath();
      ctx.fill();
      // 细叶脉高光
      ctx.strokeStyle = 'rgba(254, 249, 195, 0.72)';
      ctx.lineWidth = Math.max(0.7, s * 0.12);
      ctx.beginPath();
      ctx.moveTo(-s * 0.75, 0);
      ctx.lineTo(s * 0.72, 0);
      ctx.stroke();
      ctx.restore();
    } else if (p.shape === 'petal') {
      // 现代二次元夜樱花瓣（尖端微缺口，轻盈旋转）
      const s = Math.max(1.8, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-s, 0);
      ctx.quadraticCurveTo(-s * 0.2, -s * 0.68, s * 0.85, -s * 0.24);
      ctx.lineTo(s * 0.55, 0);
      ctx.lineTo(s * 0.85, s * 0.24);
      ctx.quadraticCurveTo(-s * 0.2, s * 0.68, -s, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'mist') {
      // 灵猫白雾 / 战术硝烟（双层柔化圆团，轻量 60FPS）
      const r = Math.max(2, size);
      const baseAlpha = ctx.globalAlpha;
      ctx.fillStyle = p.color;
      ctx.globalAlpha = baseAlpha * 0.38;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 1.45, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = baseAlpha * 0.85;
      ctx.beginPath();
      ctx.arc(p.x, p.y, r * 0.75, 0, Math.PI * 2);
      ctx.fill();
    } else if (p.shape === 'casing') {
      // 旋转黄铜弹壳（M45A1 .45 ACP 抛壳）
      const s = Math.max(2.2, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.fillRect(-s * 0.85, -s * 0.36, s * 1.7, s * 0.72);
      ctx.fillStyle = '#FEF9C3';
      ctx.fillRect(-s * 0.65, -s * 0.28, s * 1.2, s * 0.22);
      ctx.fillStyle = '#78623E';
      ctx.fillRect(s * 0.55, -s * 0.36, s * 0.32, s * 0.72);
      ctx.restore();
    } else if (p.shape === 'fur') {
      // 暖棕/奶油白猫毛小撮（弯月柔毛，萌系轻量 60FPS）
      const s = Math.max(2.0, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(-s * 1.1, s * 0.25);
      ctx.quadraticCurveTo(0, -s * 0.85, s * 1.1, s * 0.15);
      ctx.quadraticCurveTo(0, -s * 0.12, -s * 1.1, s * 0.25);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'paw') {
      // 粉嫩猫爪小肉垫（主垫 + 3 颗小趾垫）
      const s = Math.max(2.4, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.ellipse(0, s * 0.22, s * 0.62, s * 0.46, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(-s * 0.56, -s * 0.34, s * 0.24, 0, Math.PI * 2);
      ctx.arc(0, -s * 0.54, s * 0.26, 0, Math.PI * 2);
      ctx.arc(s * 0.56, -s * 0.34, s * 0.24, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (p.shape === 'diamond') {
      // 现代二次元锐利菱形刃屑 / 战术微光
      const s = Math.max(1.4, size);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(s * 1.35, 0);
      ctx.lineTo(0, -s * 0.48);
      ctx.lineTo(-s * 1.35, 0);
      ctx.lineTo(0, s * 0.48);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    } else {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.moveTo(size, 0);
      ctx.lineTo(-size * 0.6, -size * 0.7);
      ctx.lineTo(-size * 0.4, size * 0.8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

// ───────────── 发射器 ─────────────

/** 奶泡弹/瓶炮飞行尾迹：小气泡 + 短水珠，随弹体后方漂散。 */
export function emitTrail(x: number, y: number, dir: number, strong = false): void {
  const n = strong ? 3 : 2;
  for (let i = 0; i < n; i++) {
    spawn({
      x: x - dir * rand(2, 12),
      y: y + rand(-9, 9),
      vx: -dir * rand(0.4, 1.8),
      vy: rand(-0.8, 0.4),
      gravity: 0.03,
      life: rand(12, 22),
      size0: rand(2, strong ? 6 : 4.5),
      size1: 0.5,
    });
  }
}

/** 奶泡弹命中/消散：圆形飞溅。 */
export function emitSplat(x: number, y: number, count = 14): void {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(1.5, 5.5);
    spawn({
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 1,
      gravity: 0.22,
      life: rand(14, 26),
      size0: rand(2, 5.5),
      size1: 0.5,
    });
  }
  spawn({ shape: 'ring', x, y, life: 12, size0: 8, size1: 40, color: MILK_BLUE, alpha: 0.7 });
}

/**
 * 沿水平方向喷射的奶束颗粒（2A 高压奶束 / 4A 瓶尾奶柱 / 奶潮炮）。
 * length 为束长，thickness 为束厚。
 */
export function emitSpray(
  x: number,
  y: number,
  dir: number,
  length: number,
  thickness: number,
  count = 4,
): void {
  for (let i = 0; i < count; i++) {
    const along = Math.pow(Math.random(), 0.8) * length;
    const off = rand(-thickness / 2, thickness / 2);
    spawn({
      shape: Math.random() < 0.4 ? 'streak' : 'dot',
      x: x + dir * along,
      y: y + off,
      vx: dir * rand(5, 12),
      vy: off * 0.06 + rand(-1.2, 0.6),
      gravity: 0.08,
      drag: 0.97,
      life: rand(10, 20),
      size0: rand(1.8, 4.5),
      size1: 0.5,
    });
  }
  // 喷口起始水雾
  spawn({
    x: x + dir * rand(0, 14),
    y: y + rand(-thickness / 3, thickness / 3),
    vx: dir * rand(2, 5),
    vy: rand(-1, 1),
    life: 12,
    size0: rand(5, 9),
    size1: 1,
    alpha: 0.5,
  });
}

/** 砸地冲击波：贴地扩散环 + 奶滴 + 地面尘粒。 */
export function emitShock(x: number, y: number, dir: number, big = false): void {
  spawn({ shape: 'ring', x, y, life: 16, size0: big ? 110 : 80, size1: 14, color: MILK_WHITE, alpha: 0.85 });
  spawn({ shape: 'ring', x, y, life: 22, size0: big ? 150 : 110, size1: 20, color: MILK_MINT, alpha: 0.55 });
  const n = big ? 22 : 16;
  for (let i = 0; i < n; i++) {
    const side = Math.random() < 0.75 ? dir : -dir;
    spawn({
      x: x + rand(-8, 8),
      y: y + rand(-4, 4),
      vx: side * rand(1.5, 7),
      vy: -rand(2, 7.5),
      gravity: 0.38,
      life: rand(16, 30),
      size0: rand(2.5, 6),
      size1: 0.6,
    });
  }
  for (let i = 0; i < 8; i++) {
    spawn({
      x: x + rand(-20, 20),
      y: y + rand(-2, 4),
      vx: rand(-2.5, 2.5),
      vy: -rand(0.4, 1.6),
      gravity: 0.02,
      life: rand(18, 28),
      size0: rand(5, 9),
      size1: 2,
      color: '#E2E8F0',
      alpha: 0.35,
    });
  }
}

/** 环涌奶浪：椭圆浪缘向外飞溅水花。 */
export function emitWaveSplash(cx: number, cy: number, rx: number, ry: number, count = 6): void {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    spawn({
      x: cx + ca * rx,
      y: cy + sa * ry,
      vx: ca * rand(1.5, 4.5),
      vy: sa * rand(0.6, 2) - rand(1.5, 4),
      gravity: 0.25,
      life: rand(14, 26),
      size0: rand(2.2, 5.5),
      size1: 0.5,
    });
  }
}

/** 蓄力吸聚：粒子从周围向炮口汇聚。p 为蓄力进度 0..1，越大越密越近。 */
export function emitCharge(x: number, y: number, p: number): void {
  const n = 2 + ((p * 3) | 0);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(60, 110) * (1.15 - p * 0.45);
    const life = 14;
    spawn({
      shape: Math.random() < 0.35 ? 'streak' : 'dot',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.8,
      vx: (-Math.cos(a) * d) / life,
      vy: (-Math.sin(a) * d * 0.8) / life,
      drag: 1,
      life,
      size0: rand(2.2, 4.5),
      size1: 1,
      alpha: 0.85,
    });
  }
}

/** 满层奶渍破盾：奶白/薄荷蓝碎片放射爆开。 */
export function emitShieldShatter(x: number, y: number): void {
  for (let i = 0; i < 26; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(2.5, 9);
    spawn({
      shape: i % 3 === 0 ? 'dot' : 'shard',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 1.5,
      gravity: 0.3,
      life: rand(18, 34),
      size0: rand(3, 7.5),
      size1: 0.8,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.4, 0.4),
      alpha: 0.9,
    });
  }
  spawn({ shape: 'ring', x, y, life: 14, size0: 70, size1: 12, color: MILK_WHITE, alpha: 0.9 });
  spawn({ shape: 'ring', x, y, life: 20, size0: 100, size1: 16, color: MILK_MINT, alpha: 0.6 });
}

// ───────────── 月城 恬溪专属发射器（暮紫 / 淡星紫 / 音符星芒 / 银紫剑气） ─────────────

export const TIANXI_WHITE = '#FFFFFF';
export const TIANXI_PALE = '#F3E8FF';
export const TIANXI_STAR = '#C4B5FD';
export const TIANXI_VIOLET = '#A78BFA';
export const TIANXI_DUSK = '#4C3D7A';

const TIANXI_SONIC_PALETTE = [TIANXI_WHITE, TIANXI_PALE, TIANXI_STAR, TIANXI_VIOLET];
const TIANXI_SWORD_PALETTE = [TIANXI_WHITE, TIANXI_PALE, TIANXI_STAR, '#DDD6FE', TIANXI_VIOLET];

const pickTianxiSonic = (): string =>
  TIANXI_SONIC_PALETTE[(Math.random() * TIANXI_SONIC_PALETTE.length) | 0];
const pickTianxiSword = (): string =>
  TIANXI_SWORD_PALETTE[(Math.random() * TIANXI_SWORD_PALETTE.length) | 0];

/** 恬溪音波飞行道具尾迹：星尘微粒 + 偶发小音符/四芒星。 */
export function emitTianxiTrail(x: number, y: number, dir: number, strong = false): void {
  const n = strong ? 3 : 1;
  for (let i = 0; i < n; i++) {
    const r = Math.random();
    const shape: ParticleShape = r < 0.25 ? 'star' : r < 0.42 && strong ? 'note' : 'dot';
    spawn({
      shape,
      x: x - dir * rand(4, 16),
      y: y + rand(-14, 14),
      vx: -dir * rand(0.5, 2.0),
      vy: rand(-0.9, 0.5),
      gravity: -0.015,
      drag: 0.95,
      life: rand(12, 22),
      size0: shape === 'note' ? rand(5, 7) : shape === 'star' ? rand(4, 6.5) : rand(2, 4),
      size1: 0.6,
      color: pickTianxiSonic(),
      alpha: strong ? 0.85 : 0.72,
      rot: rand(-0.35, 0.35),
      spin: shape === 'star' ? rand(-0.14, 0.14) : rand(-0.04, 0.04),
    });
  }
}

/** 音波弹消散 / 空中落音脉冲爆散：星芒 + 碎星尘 + 轻盈音波环。 */
export function emitTianxiSonicBurst(x: number, y: number, count = 12, withRing = true): void {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const s = rand(1.4, 5.2);
    const shape: ParticleShape = i % 4 === 0 ? 'star' : i % 6 === 1 ? 'note' : 'dot';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 0.5,
      gravity: 0.04,
      drag: 0.93,
      life: rand(14, 24),
      size0: shape === 'dot' ? rand(2, 4.2) : rand(4.5, 7.2),
      size1: 0.5,
      color: pickTianxiSonic(),
      alpha: 0.86,
      rot: rand(-0.4, 0.4),
      spin: shape === 'star' ? rand(-0.18, 0.18) : rand(-0.05, 0.05),
    });
  }
  if (withRing) {
    spawn({
      shape: 'ring',
      x,
      y,
      life: 13,
      size0: 44,
      size1: 8,
      color: TIANXI_STAR,
      alpha: 0.75,
      ringAspect: 0.85,
    });
  }
}

/** 2A 地涌音波 / 3A 天降声波：垂直流光 + 上浮/飞溅音符星芒 + 地面扩散环。 */
export function emitTianxiPillar(x: number, y: number, mode: 'rise' | 'drop'): void {
  spawn({ shape: 'ring', x, y, life: 16, size0: mode === 'drop' ? 92 : 76, size1: 14, color: TIANXI_STAR, alpha: 0.85 });
  spawn({ shape: 'ring', x, y, life: 22, size0: mode === 'drop' ? 124 : 100, size1: 20, color: TIANXI_PALE, alpha: 0.55 });
  const n = mode === 'drop' ? 18 : 14;
  for (let i = 0; i < n; i++) {
    const isUp = mode === 'rise';
    const shape: ParticleShape = i % 3 === 0 ? 'star' : i % 5 === 1 ? 'note' : 'streak';
    spawn({
      shape,
      x: x + rand(-28, 28),
      y: isUp ? y - rand(0, 32) : y - rand(0, 120),
      vx: rand(-2.4, 2.4),
      vy: isUp ? -rand(3.2, 8.2) : rand(-4.2, -1.2),
      gravity: isUp ? 0.02 : 0.16,
      drag: 0.94,
      life: rand(16, 28),
      size0: shape === 'streak' ? rand(2, 3.6) : rand(4.5, 7.5),
      size1: 0.8,
      color: pickTianxiSonic(),
      alpha: 0.88,
      rot: rand(-0.3, 0.3),
      spin: shape === 'star' ? rand(-0.16, 0.16) : rand(-0.04, 0.04),
    });
  }
}

/** 4A 音爆轰鸣：多层音爆环 + 放射星芒与音符爆散。 */
export function emitTianxiBomb(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 15, size0: 96, size1: 16, color: TIANXI_WHITE, alpha: 0.88, ringAspect: 0.92 });
  spawn({ shape: 'ring', x, y, life: 22, size0: 126, size1: 22, color: TIANXI_VIOLET, alpha: 0.62, ringAspect: 0.92 });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(2.6, 8.2);
    const shape: ParticleShape = i % 3 === 0 ? 'star' : i % 4 === 1 ? 'note' : 'streak';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      gravity: 0.03,
      drag: 0.92,
      life: rand(16, 28),
      size0: shape === 'streak' ? rand(2.2, 4) : rand(5, 8.5),
      size1: 0.7,
      color: pickTianxiSonic(),
      alpha: 0.9,
      rot: rand(-0.4, 0.4),
      spin: shape === 'star' ? rand(-0.2, 0.2) : rand(-0.06, 0.06),
    });
  }
}

/** 5A 环音震荡：沿椭圆环缘 360° 外甩音符与星芒。 */
export function emitTianxiRingWave(cx: number, cy: number, rx: number, ry: number, count = 6): void {
  for (let i = 0; i < count; i++) {
    const a = rand(0, Math.PI * 2);
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const shape: ParticleShape = i % 3 === 0 ? 'note' : i % 2 === 0 ? 'star' : 'dot';
    spawn({
      shape,
      x: cx + ca * rx,
      y: cy + sa * ry,
      vx: ca * rand(2.0, 5.2),
      vy: sa * rand(0.8, 2.2) - rand(0.6, 1.8),
      gravity: 0.04,
      drag: 0.93,
      life: rand(14, 24),
      size0: shape === 'dot' ? rand(2.2, 4.2) : rand(4.5, 7),
      size1: 0.6,
      color: pickTianxiSonic(),
      alpha: 0.85,
      rot: rand(-0.3, 0.3),
      spin: rand(-0.12, 0.12),
    });
  }
}

/** 1 技能双声小恬溪：登场星芒涟漪。 */
export function emitTianxiSummonSpawn(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 16, size0: 46, size1: 8, color: TIANXI_STAR, alpha: 0.8, ringAspect: 0.6 });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    spawn({
      shape: i % 2 === 0 ? 'star' : 'note',
      x,
      y,
      vx: Math.cos(a) * rand(1.4, 3.2),
      vy: Math.sin(a) * rand(1.0, 2.4) - 1.2,
      gravity: 0.03,
      drag: 0.93,
      life: rand(16, 24),
      size0: rand(4.5, 6.5),
      size1: 0.6,
      color: pickTianxiSonic(),
      alpha: 0.85,
      rot: rand(-0.3, 0.3),
      spin: rand(-0.12, 0.12),
    });
  }
}

/** 2 技能声影穿身：高速星芒线与散落音符。 */
export function emitTianxiPhaseDash(x: number, y: number, dir: number): void {
  spawn({ shape: 'ring', x, y, life: 14, size0: 54, size1: 12, color: TIANXI_STAR, alpha: 0.78, ringAspect: 1.45 });
  for (let i = 0; i < 12; i++) {
    const shape: ParticleShape = i % 3 === 0 ? 'streak' : i % 3 === 1 ? 'star' : 'note';
    spawn({
      shape,
      x: x + rand(-18, 18),
      y: y + rand(-36, 36),
      vx: -dir * rand(2.5, 7.5) + rand(-1, 1),
      vy: rand(-1.6, 1.6),
      gravity: 0,
      drag: 0.91,
      life: rand(14, 24),
      size0: shape === 'streak' ? rand(2.2, 3.8) : rand(4.5, 7),
      size1: 0.6,
      color: pickTianxiSonic(),
      alpha: 0.86,
      rot: rand(-0.3, 0.3),
      spin: rand(-0.14, 0.14),
    });
  }
}

/** 3 技能音符化剑：变身大爆发（双层扩散环 + 音符/星芒/光刃碎片放射爆开）。 */
export function emitTianxiTransformBurst(x: number, y: number): void {
  spawn({ shape: 'ring', x, y: y + 48, life: 18, size0: 138, size1: 18, color: TIANXI_WHITE, alpha: 0.9 });
  spawn({ shape: 'ring', x, y: y + 48, life: 26, size0: 186, size1: 24, color: TIANXI_VIOLET, alpha: 0.65 });
  spawn({ shape: 'ring', x, y, life: 16, size0: 110, size1: 16, color: TIANXI_STAR, alpha: 0.8, ringAspect: 0.95 });
  for (let i = 0; i < 28; i++) {
    const a = (i / 28) * Math.PI * 2 + rand(-0.12, 0.12);
    const s = rand(3.0, 9.5);
    const shape: ParticleShape =
      i % 4 === 0 ? 'star' : i % 4 === 1 ? 'note' : i % 4 === 2 ? 'shard' : 'streak';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 1.2,
      gravity: 0.06,
      drag: 0.92,
      life: rand(18, 32),
      size0: shape === 'streak' ? rand(2.5, 4.2) : rand(5, 9),
      size1: 0.8,
      color: pickTianxiSword(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.26, 0.26),
    });
  }
}

/** 音剑形态 12s 常驻：脚下缓慢上浮的淡星紫微星尘（克制、不挡人物）。 */
export function emitTianxiSwordAura(x: number, y: number): void {
  const isStar = Math.random() < 0.35;
  spawn({
    shape: isStar ? 'star' : 'dot',
    x: x + rand(-34, 34),
    y: y - rand(2, 26),
    vx: rand(-0.35, 0.35),
    vy: -rand(1.1, 2.4),
    gravity: -0.015,
    drag: 0.98,
    life: rand(20, 34),
    size0: isStar ? rand(3.8, 5.8) : rand(1.8, 3.2),
    size1: 0.4,
    color: pickTianxiSword(),
    alpha: 0.68,
    rot: rand(0, Math.PI),
    spin: rand(-0.1, 0.1),
  });
}

/** 音剑斩击：沿斩击弧线飞溅锋利银紫光刃碎星与速度线。 */
export function emitTianxiSwordSlash(
  cx: number,
  cy: number,
  dir: number,
  angleStart: number,
  angleEnd: number,
  radius: number,
  heavy = false,
): void {
  const n = heavy ? 8 : 4;
  for (let i = 0; i < n; i++) {
    const a = rand(angleStart, angleEnd);
    const lx = Math.cos(a) * radius * dir;
    const ly = Math.sin(a) * radius;
    const tangX = -Math.sin(a) * dir;
    const tangY = Math.cos(a);
    const spd = rand(3.2, heavy ? 9.0 : 6.2);
    const shape: ParticleShape = i % 3 === 0 ? 'shard' : i % 3 === 1 ? 'streak' : 'star';
    spawn({
      shape,
      x: cx + lx + rand(-5, 5),
      y: cy + ly + rand(-5, 5),
      vx: tangX * spd + dir * rand(0.8, 2.6),
      vy: tangY * spd + rand(-1.0, 1.0),
      gravity: 0.05,
      drag: 0.9,
      life: rand(12, heavy ? 24 : 18),
      size0: shape === 'shard' ? rand(4, heavy ? 7.5 : 5.5) : shape === 'star' ? rand(4.5, 7.5) : rand(2, 3.6),
      size1: 0.5,
      color: pickTianxiSword(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.35, 0.35),
    });
  }
}

/** 完挡反弹（常态音波反弹 / 音剑剑气弹反）：同心音波波纹 + 反震星芒/光刃爆散。 */
export function emitTianxiReflect(x: number, y: number, swordOn: boolean): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 16,
    size0: swordOn ? 118 : 96,
    size1: 16,
    color: TIANXI_WHITE,
    alpha: 0.92,
    ringAspect: 0.95,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 24,
    size0: swordOn ? 156 : 128,
    size1: 22,
    color: swordOn ? TIANXI_VIOLET : TIANXI_STAR,
    alpha: 0.68,
    ringAspect: 0.95,
  });
  const n = swordOn ? 22 : 16;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.12, 0.12);
    const s = rand(2.8, swordOn ? 8.8 : 6.6);
    const shape: ParticleShape = swordOn
      ? i % 3 === 0
        ? 'shard'
        : i % 3 === 1
          ? 'star'
          : 'streak'
      : i % 3 === 0
        ? 'note'
        : i % 3 === 1
          ? 'star'
          : 'dot';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      gravity: 0.04,
      drag: 0.91,
      life: rand(16, 26),
      size0: shape === 'dot' ? rand(2.5, 4.5) : rand(4.8, 8.2),
      size1: 0.6,
      color: swordOn ? pickTianxiSword() : pickTianxiSonic(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.28, 0.28),
    });
  }
}

// ───────────── 泷泽 辰专属发射器（冰蓝银白刀光 + 白色灵猫雾气 + 夜樱粉高光） ─────────────

export const CHEN_WHITE = '#FFFFFF';
export const CHEN_ICE = '#E0F2FE';
export const CHEN_STEEL = '#93C5FD';
export const CHEN_AZURE = '#60A5FA';
export const CHEN_SAKURA = '#F4B6C2';
export const CHEN_SAKURA_DEEP = '#FB7185';
export const CHEN_MIST = '#F8FAFC';
export const CHEN_SLATE = '#CBD5E1';
export const CHEN_GOLD = '#FDE047';

const CHEN_SWORD_PALETTE = [CHEN_WHITE, CHEN_ICE, CHEN_STEEL, CHEN_AZURE, CHEN_WHITE];
const CHEN_SAKURA_PALETTE = [CHEN_SAKURA, '#FFE4E6', CHEN_SAKURA_DEEP, CHEN_WHITE];
const CHEN_MIST_PALETTE = [CHEN_WHITE, CHEN_MIST, '#E2E8F0', '#FFF1F2'];

const pickChenSword = (): string =>
  CHEN_SWORD_PALETTE[(Math.random() * CHEN_SWORD_PALETTE.length) | 0];
const pickChenSakura = (): string =>
  CHEN_SAKURA_PALETTE[(Math.random() * CHEN_SAKURA_PALETTE.length) | 0];
const pickChenMist = (): string =>
  CHEN_MIST_PALETTE[(Math.random() * CHEN_MIST_PALETTE.length) | 0];

/** 佩剑拔刀蓄势：腰间鞘口聚光火星与细樱瓣（仅 1A / 2 技前摇）。 */
export function emitChenSwordPrep(x: number, y: number, dir: number): void {
  for (let i = 0; i < 2; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(14, 30);
    const life = 9;
    spawn({
      shape: i === 0 ? 'streak' : 'star',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.75,
      vx: (-Math.cos(a) * d) / life,
      vy: (-Math.sin(a) * d * 0.75) / life,
      drag: 1,
      life,
      size0: i === 0 ? rand(1.6, 2.6) : rand(3.2, 4.8),
      size1: 0.6,
      color: Math.random() < 0.25 ? CHEN_SAKURA : pickChenSword(),
      alpha: 0.9,
      rot: rand(0, Math.PI),
      spin: rand(-0.2, 0.2),
    });
  }
  if (Math.random() < 0.35) {
    spawn({
      shape: 'petal',
      x: x - dir * rand(4, 14),
      y: y + rand(-10, 10),
      vx: -dir * rand(0.8, 2.2),
      vy: rand(-1.2, -0.3),
      gravity: 0.02,
      drag: 0.95,
      life: rand(16, 26),
      size0: rand(4.5, 6.5),
      size1: 2.2,
      color: pickChenSakura(),
      alpha: 0.82,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.18, 0.18),
    });
  }
}

/** 佩剑系斩击（1A~3A / 空A / 2技）：沿刀弧飞溅冰蓝银白锋芒 + 边缘夜樱高光瓣。 */
export function emitChenSwordSlash(
  cx: number,
  cy: number,
  dir: number,
  angleStart: number,
  angleEnd: number,
  radius: number,
  heavy = false,
): void {
  const n = heavy ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const a = rand(angleStart, angleEnd);
    const lx = Math.cos(a) * radius * dir;
    const ly = Math.sin(a) * radius;
    const tangX = -Math.sin(a) * dir;
    const tangY = Math.cos(a);
    const spd = rand(3.6, heavy ? 9.6 : 6.8);
    const isPetal = i === n - 1 && (heavy || Math.random() < 0.45);
    const shape: ParticleShape = isPetal
      ? 'petal'
      : i % 3 === 0
        ? 'shard'
        : i % 3 === 1
          ? 'streak'
          : 'star';
    spawn({
      shape,
      x: cx + lx + rand(-5, 5),
      y: cy + ly + rand(-5, 5),
      vx: tangX * spd + dir * rand(1.2, 3.2),
      vy: tangY * spd + rand(-1.2, 1.0),
      gravity: isPetal ? 0.04 : 0.06,
      drag: isPetal ? 0.94 : 0.89,
      life: isPetal ? rand(18, 30) : rand(10, heavy ? 20 : 15),
      size0: isPetal
        ? rand(5, 7.5)
        : shape === 'shard'
          ? rand(3.8, heavy ? 7.2 : 5.2)
          : shape === 'star'
            ? rand(4, 6.8)
            : rand(1.8, 3.4),
      size1: isPetal ? 2.5 : 0.4,
      color: isPetal ? pickChenSakura() : pickChenSword(),
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.34, 0.34),
    });
  }
}

/** 2 技能拔刀剑气飞行拖尾：高速冰蓝光丝 + 银白碎芒 + 偶发夜樱瓣。 */
export function emitChenBladeWaveTrail(x: number, y: number, dir: number): void {
  for (let i = 0; i < 3; i++) {
    const isPetal = i === 2 && Math.random() < 0.38;
    const shape: ParticleShape = isPetal ? 'petal' : i === 0 ? 'streak' : 'star';
    spawn({
      shape,
      x: x - dir * rand(6, 22),
      y: y + rand(-30, 30),
      vx: -dir * rand(1.5, 4.6),
      vy: rand(-1.2, 1.2),
      gravity: isPetal ? 0.03 : 0,
      drag: 0.93,
      life: isPetal ? rand(18, 28) : rand(10, 18),
      size0: isPetal ? rand(4.5, 6.8) : shape === 'streak' ? rand(2, 3.4) : rand(3.5, 5.8),
      size1: isPetal ? 2 : 0.4,
      color: isPetal ? pickChenSakura() : pickChenSword(),
      alpha: 0.88,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 2 技能拔刀剑气命中/消散：冰蓝银白锋芒十字爆散 + 夜樱飞瓣。 */
export function emitChenBladeWaveBurst(x: number, y: number, dir: number): void {
  spawn({ shape: 'ring', x, y, life: 13, size0: 66, size1: 12, color: CHEN_WHITE, alpha: 0.92, ringAspect: 0.9 });
  spawn({ shape: 'ring', x, y, life: 18, size0: 94, size1: 16, color: CHEN_AZURE, alpha: 0.65, ringAspect: 0.9 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(2.8, 8.6);
    const isPetal = i % 5 === 0;
    const shape: ParticleShape = isPetal ? 'petal' : i % 3 === 0 ? 'shard' : i % 3 === 1 ? 'streak' : 'star';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s + dir * 1.4,
      vy: Math.sin(a) * s,
      gravity: isPetal ? 0.05 : 0.08,
      drag: 0.9,
      life: isPetal ? rand(20, 32) : rand(13, 22),
      size0: isPetal ? rand(5.5, 8) : shape === 'streak' ? rand(2.2, 3.8) : rand(4.2, 7.2),
      size1: isPetal ? 2.5 : 0.5,
      color: isPetal ? pickChenSakura() : pickChenSword(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.32, 0.32),
    });
  }
}

/** 4A / 5A 巨猫爪挥击：灵猫白雾气浪 + 淡樱粉高光丝（仅非虚弱态调用）。 */
export function emitChenClawSwipe(x: number, y: number, dir: number, angle: number, heavy = false): void {
  const n = heavy ? 8 : 5;
  for (let i = 0; i < n; i++) {
    const isMist = i % 2 === 0;
    const spread = rand(-0.45, 0.45);
    const spd = rand(2.4, heavy ? 8.2 : 5.8);
    const vx = Math.cos(angle + spread) * spd * dir;
    const vy = Math.sin(angle + spread) * spd;
    spawn({
      shape: isMist ? 'mist' : i % 3 === 0 ? 'petal' : 'streak',
      x: x + rand(-16, 16),
      y: y + rand(-16, 16),
      vx,
      vy,
      gravity: isMist ? -0.02 : 0.04,
      drag: isMist ? 0.93 : 0.9,
      life: isMist ? rand(16, 26) : rand(12, 22),
      size0: isMist ? rand(8, heavy ? 16 : 12) : i % 3 === 0 ? rand(5, 7.2) : rand(2.4, 4.2),
      size1: isMist ? 2.5 : 0.6,
      color: isMist ? pickChenMist() : Math.random() < 0.55 ? CHEN_SAKURA : CHEN_WHITE,
      alpha: isMist ? 0.62 : 0.88,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 1 技能猫拳冲刺：破风灵雾与高速气流线。 */
export function emitChenClawDash(x: number, y: number, dir: number): void {
  for (let i = 0; i < 4; i++) {
    const isMist = i < 2;
    spawn({
      shape: isMist ? 'mist' : 'streak',
      x: x - dir * rand(8, 28),
      y: y + rand(-34, 18),
      vx: -dir * rand(4.5, 10.5),
      vy: rand(-1.2, 1.0),
      gravity: isMist ? -0.02 : 0,
      drag: 0.91,
      life: isMist ? rand(14, 22) : rand(9, 15),
      size0: isMist ? rand(8, 14) : rand(2.2, 3.8),
      size1: isMist ? 2 : 0.5,
      color: isMist ? pickChenMist() : i === 2 ? CHEN_SAKURA : CHEN_WHITE,
      alpha: isMist ? 0.58 : 0.86,
    });
  }
}

/** 1 技能高举蓄势：灵猫白雾向高举巨爪聚拢。 */
export function emitChenClawCharge(x: number, y: number): void {
  for (let i = 0; i < 4; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(46, 86);
    const life = 10;
    spawn({
      shape: i % 2 === 0 ? 'mist' : 'streak',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.8,
      vx: (-Math.cos(a) * d) / life,
      vy: (-Math.sin(a) * d * 0.8) / life,
      drag: 1,
      life,
      size0: i % 2 === 0 ? rand(6, 11) : rand(2, 3.5),
      size1: 1.5,
      color: i === 3 ? CHEN_SAKURA : CHEN_WHITE,
      alpha: 0.72,
    });
  }
}

/**
 * 1 技能砸地 & 3 技能巨爪三连砸：炸裂级贴地冲击波 + 灵猫白雾喷涌 + 碎石樱粉火星。
 * power: 1（一砸/重击）| 2（二砸/1技砸地）| 3（三技终结砸，最炸裂）
 */
export function emitChenClawSlam(x: number, y: number, dir: number, power: 1 | 2 | 3 = 2): void {
  const rBase = power === 3 ? 175 : power === 2 ? 142 : 112;
  spawn({ shape: 'ring', x, y, life: 15, size0: rBase, size1: 18, color: CHEN_WHITE, alpha: 0.94 });
  spawn({ shape: 'ring', x, y, life: 22, size0: rBase * 1.28, size1: 24, color: CHEN_SAKURA, alpha: 0.76 });
  if (power >= 2) {
    spawn({ shape: 'ring', x, y, life: 28, size0: rBase * 1.55, size1: 30, color: CHEN_STEEL, alpha: 0.52 });
  }

  // 贴地翻涌白色灵雾
  const mistCount = power === 3 ? 16 : power === 2 ? 12 : 9;
  for (let i = 0; i < mistCount; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    spawn({
      shape: 'mist',
      x: x + rand(-28, 28),
      y: y + rand(-6, 6),
      vx: side * rand(2.6, 8.5 + power * 1.8) + dir * 0.8,
      vy: -rand(0.8, 3.8 + power * 0.8),
      gravity: 0.03,
      drag: 0.91,
      life: rand(18, 30),
      size0: rand(10, 16 + power * 3),
      size1: 3,
      color: pickChenMist(),
      alpha: 0.68,
    });
  }

  // 放射飞溅碎石、锋芒与夜樱瓣
  const shardCount = power === 3 ? 24 : power === 2 ? 18 : 13;
  for (let i = 0; i < shardCount; i++) {
    const side = Math.random() < 0.65 ? dir : -dir;
    const isPetal = i % 5 === 0;
    const shape: ParticleShape = isPetal ? 'petal' : i % 3 === 0 ? 'shard' : i % 3 === 1 ? 'streak' : 'star';
    spawn({
      shape,
      x: x + rand(-24, 24),
      y: y + rand(-6, 4),
      vx: side * rand(2.2, 9.2 + power * 1.6),
      vy: -rand(3.8, 9.8 + power * 1.5),
      gravity: isPetal ? 0.08 : 0.34,
      drag: 0.95,
      life: isPetal ? rand(24, 38) : rand(16, 28),
      size0: isPetal ? rand(5.5, 8.5) : shape === 'shard' ? rand(4, 8) : rand(2.4, 5.2),
      size1: isPetal ? 2.5 : 0.6,
      color: isPetal ? pickChenSakura() : i % 4 === 0 ? CHEN_SAKURA_DEEP : i % 2 === 0 ? CHEN_WHITE : CHEN_SLATE,
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.34, 0.34),
    });
  }
}

/** 3 技能抓取命中锁定：气环骤扩 + 灵雾收束。 */
export function emitChenGrabLock(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 14, size0: 88, size1: 18, color: CHEN_SAKURA, alpha: 0.9, ringAspect: 0.85 });
  spawn({ shape: 'ring', x, y, life: 18, size0: 118, size1: 24, color: CHEN_WHITE, alpha: 0.65, ringAspect: 0.85 });
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    spawn({
      shape: i % 2 === 0 ? 'mist' : 'star',
      x,
      y,
      vx: Math.cos(a) * rand(2.4, 6.2),
      vy: Math.sin(a) * rand(2.0, 5.2),
      drag: 0.9,
      life: rand(14, 22),
      size0: i % 2 === 0 ? rand(8, 13) : rand(4.5, 7),
      size1: 1.5,
      color: i % 3 === 0 ? CHEN_SAKURA : CHEN_WHITE,
      alpha: 0.85,
      rot: rand(0, Math.PI),
      spin: rand(-0.2, 0.2),
    });
  }
}

/** 近战佩剑格挡：金属火星迸射；完美格挡追加金白十字锋芒与双层扩散环。 */
export function emitChenGuardMelee(x: number, y: number, dir: number, isPerfect: boolean): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: isPerfect ? 16 : 11,
    size0: isPerfect ? 116 : 58,
    size1: 12,
    color: isPerfect ? CHEN_GOLD : CHEN_STEEL,
    alpha: 0.92,
    ringAspect: 0.92,
  });
  if (isPerfect) {
    spawn({ shape: 'ring', x, y, life: 22, size0: 152, size1: 18, color: CHEN_WHITE, alpha: 0.78, ringAspect: 0.92 });
  }
  const n = isPerfect ? 22 : 12;
  for (let i = 0; i < n; i++) {
    const a = rand(-Math.PI * 0.72, Math.PI * 0.72);
    const s = rand(3.2, isPerfect ? 10.2 : 6.8);
    const shape: ParticleShape = i % 3 === 0 ? 'star' : i % 2 === 0 ? 'streak' : 'shard';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s * dir,
      vy: Math.sin(a) * s - 0.8,
      gravity: 0.16,
      drag: 0.92,
      life: rand(12, isPerfect ? 24 : 18),
      size0: shape === 'star' ? rand(5, 8.5) : rand(2.2, 4.4),
      size1: 0.5,
      color: isPerfect ? (i % 2 === 0 ? CHEN_GOLD : CHEN_WHITE) : pickChenSword(),
      alpha: 0.95,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 远程巨猫爪格挡：纯白灵气护壁波纹 + 樱粉柔光 + 缓冲灵雾散开。 */
export function emitChenGuardRanged(x: number, y: number, dir: number): void {
  spawn({ shape: 'ring', x, y, life: 15, size0: 84, size1: 18, color: CHEN_WHITE, alpha: 0.88, ringAspect: 1.25 });
  spawn({ shape: 'ring', x, y, life: 20, size0: 108, size1: 24, color: CHEN_SAKURA, alpha: 0.65, ringAspect: 1.25 });
  for (let i = 0; i < 12; i++) {
    const isMist = i % 2 === 0;
    const a = rand(-Math.PI * 0.65, Math.PI * 0.65);
    const s = rand(1.6, 5.2);
    spawn({
      shape: isMist ? 'mist' : i % 3 === 0 ? 'petal' : 'dot',
      x: x + dir * rand(-6, 8),
      y: y + rand(-24, 24),
      vx: Math.cos(a) * s * dir,
      vy: Math.sin(a) * s,
      gravity: isMist ? -0.02 : 0.03,
      drag: 0.91,
      life: rand(16, 26),
      size0: isMist ? rand(9, 15) : rand(4, 6.5),
      size1: isMist ? 2.5 : 0.8,
      color: isMist ? pickChenMist() : pickChenSakura(),
      alpha: isMist ? 0.62 : 0.86,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.2, 0.2),
    });
  }
}

/** 领域·猫野大行军展开大爆发：超大结界环 + 漫天夜樱与灵火喷涌。 */
export function emitChenDomainOpen(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 22, size0: 360, size1: 28, color: CHEN_SAKURA, alpha: 0.92 });
  spawn({ shape: 'ring', x, y, life: 28, size0: 460, size1: 36, color: CHEN_WHITE, alpha: 0.72 });
  spawn({ shape: 'ring', x, y, life: 32, size0: 540, size1: 42, color: CHEN_STEEL, alpha: 0.52 });
  for (let i = 0; i < 42; i++) {
    const a = (i / 42) * Math.PI * 2 + rand(-0.1, 0.1);
    const s = rand(3.5, 11.5);
    const shape: ParticleShape = i % 3 === 0 ? 'petal' : i % 3 === 1 ? 'star' : 'mist';
    spawn({
      shape,
      x: x + rand(-20, 20),
      y: y + rand(-20, 10),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.55 - rand(1.5, 4.5),
      gravity: shape === 'petal' ? 0.04 : -0.02,
      drag: 0.93,
      life: rand(26, 46),
      size0: shape === 'mist' ? rand(10, 18) : shape === 'petal' ? rand(6, 9.5) : rand(4.5, 8),
      size1: shape === 'petal' ? 3 : 1,
      color: shape === 'mist' ? pickChenMist() : shape === 'petal' ? pickChenSakura() : i % 2 === 0 ? CHEN_WHITE : CHEN_STEEL,
      alpha: shape === 'mist' ? 0.56 : 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 领域持续氛围：克制的漫天飘落夜樱瓣 + 地面低位游离灵火（绝不挡预警线与人物）。 */
export function emitChenDomainAmbient(stageW: number, minY: number, maxY: number): void {
  // 夜樱花瓣斜飘
  spawn({
    shape: 'petal',
    x: rand(0, stageW),
    y: rand(24, minY + 40),
    vx: rand(1.2, 2.8),
    vy: rand(1.1, 2.2),
    gravity: 0.008,
    drag: 0.995,
    life: rand(44, 68),
    size0: rand(5.2, 8.2),
    size1: 3.4,
    color: pickChenSakura(),
    alpha: 0.68,
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.12, 0.12),
  });
  // 低位游离灵火微粒
  if (Math.random() < 0.6) {
    spawn({
      shape: Math.random() < 0.45 ? 'star' : 'dot',
      x: rand(60, stageW - 60),
      y: rand(minY + 12, maxY - 12),
      vx: rand(-0.4, 0.4),
      vy: -rand(0.8, 1.9),
      gravity: -0.01,
      drag: 0.985,
      life: rand(28, 46),
      size0: rand(2.6, 5.2),
      size1: 0.6,
      color: Math.random() < 0.5 ? CHEN_SAKURA : CHEN_ICE,
      alpha: 0.58,
      rot: rand(0, Math.PI),
      spin: rand(-0.08, 0.08),
    });
  }
}

/** 领域高空落爪命中：双层冲击波 + 裂爪樱粉/银白爆散 + 灵雾四散。 */
export function emitChenDomainClawStrike(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 16, size0: 156, size1: 24, color: CHEN_SAKURA, alpha: 0.9 });
  spawn({ shape: 'ring', x, y, life: 22, size0: 196, size1: 34, color: CHEN_WHITE, alpha: 0.66 });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(2.6, 8.8);
    const shape: ParticleShape = i % 4 === 0 ? 'petal' : i % 4 === 1 ? 'mist' : i % 4 === 2 ? 'shard' : 'streak';
    spawn({
      shape,
      x: x + rand(-26, 26),
      y: y + rand(-10, 8),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.55 - rand(1.4, 4.6),
      gravity: shape === 'mist' ? -0.01 : shape === 'petal' ? 0.05 : 0.22,
      drag: 0.92,
      life: rand(16, 30),
      size0: shape === 'mist' ? rand(9, 15) : shape === 'petal' ? rand(5.5, 8.5) : rand(3.5, 6.8),
      size1: shape === 'mist' ? 2.5 : 0.8,
      color: shape === 'mist' ? pickChenMist() : i % 2 === 0 ? pickChenSakura() : CHEN_WHITE,
      alpha: shape === 'mist' ? 0.58 : 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.28, 0.28),
    });
  }
}

/** 15s 虚弱期开启瞬间：左右巨猫爪位置大幅白雾崩散 + 上升碎雾消散。 */
export function emitChenClawsDissolve(leftX: number, leftY: number, rightX: number, rightY: number): void {
  for (const [cx, cy] of [
    [leftX, leftY],
    [rightX, rightY],
  ]) {
    spawn({ shape: 'ring', x: cx, y: cy, life: 18, size0: 76, size1: 14, color: CHEN_WHITE, alpha: 0.72, ringAspect: 0.95 });
    spawn({ shape: 'ring', x: cx, y: cy, life: 24, size0: 96, size1: 20, color: CHEN_SAKURA, alpha: 0.45, ringAspect: 0.95 });
    for (let i = 0; i < 18; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(1.2, 4.8);
      const isMist = i < 12;
      spawn({
        shape: isMist ? 'mist' : i % 2 === 0 ? 'petal' : 'dot',
        x: cx + rand(-18, 18),
        y: cy + rand(-22, 22),
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - rand(1.2, 3.2),
        gravity: -0.04,
        drag: 0.93,
        life: rand(24, 42),
        size0: isMist ? rand(10, 19) : rand(3.5, 6.2),
        size1: isMist ? 2 : 0.4,
        color: isMist ? pickChenMist() : CHEN_SAKURA,
        alpha: isMist ? 0.68 : 0.78,
        rot: rand(0, Math.PI * 2),
        spin: rand(-0.16, 0.16),
      });
    }
  }
}

/** 15s 虚弱期脚下偶发淡粉/灰白残息（极克制，绝不冒出猫爪常驻粒子）。 */
export function emitChenWeakenedWisp(x: number, y: number): void {
  const isMist = Math.random() < 0.65;
  spawn({
    shape: isMist ? 'mist' : 'dot',
    x: x + rand(-26, 26),
    y: y - rand(2, 14),
    vx: rand(-0.35, 0.35),
    vy: -rand(0.5, 1.25),
    gravity: -0.01,
    drag: 0.97,
    life: rand(20, 32),
    size0: isMist ? rand(4.5, 8) : rand(1.8, 3.2),
    size1: 0.5,
    color: Math.random() < 0.55 ? CHEN_SAKURA : CHEN_SLATE,
    alpha: isMist ? 0.34 : 0.52,
  });
}

/** 15s 虚弱结束恢复双爪瞬间：白雾向双爪位置轻盈聚拢。 */
export function emitChenClawsReform(leftX: number, leftY: number, rightX: number, rightY: number): void {
  for (const [cx, cy] of [
    [leftX, leftY],
    [rightX, rightY],
  ]) {
    spawn({ shape: 'ring', x: cx, y: cy, life: 16, size0: 14, size1: 68, color: CHEN_WHITE, alpha: 0.75, ringAspect: 0.95 });
    for (let i = 0; i < 10; i++) {
      const a = (i / 10) * Math.PI * 2;
      const d = rand(42, 74);
      const life = 14;
      spawn({
        shape: i % 2 === 0 ? 'mist' : 'star',
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
        vx: (-Math.cos(a) * d) / life,
        vy: (-Math.sin(a) * d) / life,
        drag: 1,
        life,
        size0: i % 2 === 0 ? rand(7, 11) : rand(3.5, 5.5),
        size1: 1.8,
        color: i % 3 === 0 ? CHEN_SAKURA : CHEN_WHITE,
        alpha: 0.72,
      });
    }
  }
}

// ───────────── 琴吹 未夜（miya）专属粒子发射器（冷峻战术刀枪 + 深炭黑斗篷风压）─────────────

export const MIYA_CLOAK = '#2B2E36';
export const MIYA_CLOAK_EDGE = '#475569';
export const MIYA_MINT = '#9BB89F';
export const MIYA_MINT_BRIGHT = '#C7DEC9';
export const MIYA_MINT_CORE = '#E6F2E8';
export const MIYA_WHITE = '#FFFFFF';
export const MIYA_BRASS = '#C2A679';
export const MIYA_MUZZLE = '#FEF08A';
export const MIYA_EMBER = '#F59E0B';
export const MIYA_SMOKE = '#94A3B8';

const MIYA_BLADE_PALETTE = [MIYA_MINT, MIYA_MINT_BRIGHT, MIYA_MINT_CORE, MIYA_WHITE];
const pickMiyaBlade = (): string => MIYA_BLADE_PALETTE[(Math.random() * MIYA_BLADE_PALETTE.length) | 0];

/** 短刀斩击沿弧线抛洒的冷青绿刃屑与细锐切风线。 */
export function emitMiyaBladeSlash(
  cx: number,
  cy: number,
  dir: number,
  angleStart: number,
  angleEnd: number,
  radius: number,
  heavy = false,
  isForward = false,
): void {
  const count = heavy ? 11 : 6;
  for (let i = 0; i < count; i++) {
    const t = i / Math.max(1, count - 1);
    const localAng = angleStart + (angleEnd - angleStart) * t + rand(-0.12, 0.12);
    const r = radius + rand(-10, 10);
    const ox = Math.cos(localAng) * r * dir;
    const oy = Math.sin(localAng) * r * 0.82;
    const tangAng = localAng + (angleEnd >= angleStart ? Math.PI * 0.5 : -Math.PI * 0.5);
    const speed = rand(heavy ? 3.2 : 2.1, heavy ? 7.4 : 5.2);
    const shape: ParticleShape = i % 3 === 0 ? 'diamond' : i % 3 === 1 ? 'streak' : 'shard';
    spawn({
      shape,
      x: cx + ox,
      y: cy + oy,
      vx: Math.cos(tangAng) * speed * dir + dir * rand(0.6, 2.0),
      vy: Math.sin(tangAng) * speed * 0.8 + rand(-0.8, 0.8),
      gravity: shape === 'shard' ? 0.14 : 0.02,
      drag: 0.9,
      life: rand(heavy ? 12 : 9, heavy ? 22 : 16),
      size0:
        shape === 'diamond'
          ? rand(isForward ? 3.8 : 2.8, heavy ? 6.6 : 4.8)
          : shape === 'streak'
            ? rand(isForward ? 2.4 : 1.7, heavy ? 3.8 : 2.8)
            : rand(2.2, 4.2),
      size1: 0.4,
      color: i % 4 === 0 ? MIYA_WHITE : isForward && i % 3 === 2 ? MIYA_MINT_CORE : pickMiyaBlade(),
      alpha: heavy ? 0.92 : 0.82,
      rot: tangAng * dir,
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 突刺 / 凌空疾刺：刀尖前方穿刺风切粒子 + 破风椭圆环。 */
export function emitMiyaThrust(
  x: number,
  y: number,
  dir: number,
  length: number,
  isForward = false,
  burstRing = false,
): void {
  if (burstRing) {
    spawn({
      shape: 'ring',
      x: x + dir * 24,
      y,
      life: 11,
      size0: isForward ? 42 : 32,
      size1: 6,
      color: isForward ? MIYA_MINT_CORE : MIYA_MINT,
      alpha: 0.84,
      ringAspect: 1.55,
    });
  }
  const n = isForward ? 7 : 5;
  for (let i = 0; i < n; i++) {
    const along = rand(6, length);
    const spread = rand(-14, 14) * (1 - along / Math.max(1, length * 1.25));
    spawn({
      shape: i % 2 === 0 ? 'streak' : 'diamond',
      x: x + dir * along,
      y: y + spread,
      vx: dir * rand(5.5, isForward ? 11.5 : 9.2),
      vy: spread * 0.08 + rand(-0.5, 0.5),
      drag: 0.88,
      life: rand(8, 15),
      size0: i % 2 === 0 ? rand(2.0, isForward ? 3.8 : 2.9) : rand(2.4, 4.4),
      size1: 0.35,
      color: i === 0 ? MIYA_WHITE : pickMiyaBlade(),
      alpha: 0.88,
      rot: 0,
    });
  }
}

/** 深炭黑军装斗篷风压（切态/挥砍/冲刺/后坐力时从背后扫出冷灰+青绿滚边风线）。 */
export function emitMiyaCloakWind(x: number, y: number, dir: number, strong = false): void {
  const n = strong ? 7 : 3;
  for (let i = 0; i < n; i++) {
    const isEdge = i % 3 === 0;
    spawn({
      shape: isEdge ? 'streak' : 'mist',
      x: x - dir * rand(6, 26),
      y: y + rand(-34, 14),
      vx: -dir * rand(strong ? 2.4 : 1.2, strong ? 5.8 : 3.0),
      vy: rand(-1.2, 0.6),
      drag: 0.91,
      life: rand(10, strong ? 19 : 14),
      size0: isEdge ? rand(1.6, 2.8) : rand(4.2, strong ? 8.2 : 6.0),
      size1: isEdge ? 0.3 : 1.2,
      color: isEdge ? MIYA_MINT : i % 2 === 0 ? MIYA_CLOAK : MIYA_CLOAK_EDGE,
      alpha: isEdge ? 0.62 : 0.42,
    });
  }
}

/** 下劈 / 重刃落劈 / 正手 1A 贴地风压冲击环与碎尘。 */
export function emitMiyaGroundShock(x: number, y: number, dir: number, heavy = false): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: heavy ? 16 : 12,
    size0: heavy ? 78 : 52,
    size1: 10,
    color: MIYA_MINT,
    alpha: heavy ? 0.82 : 0.68,
    ringAspect: 0.32,
  });
  if (heavy) {
    spawn({
      shape: 'ring',
      x,
      y,
      life: 12,
      size0: 54,
      size1: 8,
      color: MIYA_WHITE,
      alpha: 0.72,
      ringAspect: 0.3,
    });
  }
  const n = heavy ? 10 : 6;
  for (let i = 0; i < n; i++) {
    const side = i % 2 === 0 ? 1 : -1;
    spawn({
      shape: i % 3 === 0 ? 'shard' : 'streak',
      x: x + rand(-18, 18),
      y: y + rand(-4, 4),
      vx: (side * rand(1.8, heavy ? 5.6 : 3.8) + dir * 1.4),
      vy: -rand(1.6, heavy ? 4.8 : 3.0),
      gravity: 0.22,
      drag: 0.92,
      life: rand(12, 22),
      size0: rand(2.2, heavy ? 4.4 : 3.2),
      size1: 0.4,
      color: i % 2 === 0 ? MIYA_MINT_BRIGHT : MIYA_CLOAK_EDGE,
      alpha: 0.78,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.24, 0.24),
    });
  }
}

/** 5A 往返飞刀飞行拖尾（反手旋转风刃微粒 / 正手高速直线破空风切）。 */
export function emitMiyaKnifeTrail(
  x: number,
  y: number,
  dir: number,
  isForward: boolean,
  returning: boolean,
): void {
  const moveDir = returning ? -dir : dir;
  if (isForward) {
    // 正手：高速直线寒光拖尾与破风粒子
    for (let i = 0; i < 3; i++) {
      spawn({
        shape: i === 0 ? 'streak' : 'diamond',
        x: x - moveDir * rand(4, 18),
        y: y + rand(-9, 9),
        vx: -moveDir * rand(2.2, 5.2),
        vy: rand(-0.4, 0.4),
        drag: 0.88,
        life: rand(8, 14),
        size0: i === 0 ? rand(2.2, 3.6) : rand(2.4, 4.2),
        size1: 0.35,
        color: i === 0 ? MIYA_WHITE : pickMiyaBlade(),
        alpha: 0.86,
        rot: 0,
      });
    }
  } else {
    // 反手：旋转风刃切向抛洒青绿微粒
    const a = rand(0, Math.PI * 2);
    for (let i = 0; i < 3; i++) {
      const ang = a + (i * Math.PI * 2) / 3;
      spawn({
        shape: i === 0 ? 'diamond' : 'streak',
        x: x + Math.cos(ang) * 16,
        y: y + Math.sin(ang) * 16,
        vx: -Math.sin(ang) * 3.4 - moveDir * 1.4,
        vy: Math.cos(ang) * 3.4,
        drag: 0.89,
        life: rand(9, 15),
        size0: rand(2.0, 3.6),
        size1: 0.4,
        color: i === 0 ? MIYA_WHITE : MIYA_MINT,
        alpha: 0.84,
        rot: ang,
        spin: 0.25,
      });
    }
  }
}

/** 5A 往返飞刀最远端折返点：寒光菱形闪 + 折返风压环。 */
export function emitMiyaKnifeTurn(x: number, y: number, isForward: boolean): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 12,
    size0: isForward ? 48 : 38,
    size1: 6,
    color: MIYA_MINT_BRIGHT,
    alpha: 0.88,
    ringAspect: 0.92,
  });
  spawn({
    shape: 'star',
    x,
    y,
    life: 10,
    size0: isForward ? 18 : 14,
    size1: 2,
    color: MIYA_WHITE,
    alpha: 0.95,
    rot: Math.PI * 0.25,
    spin: 0.14,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(2.4, isForward ? 6.2 : 4.8);
    spawn({
      shape: i % 2 === 0 ? 'diamond' : 'streak',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      drag: 0.88,
      life: rand(10, 17),
      size0: rand(2.6, 4.6),
      size1: 0.4,
      color: i % 3 === 0 ? MIYA_WHITE : MIYA_MINT,
      alpha: 0.88,
      rot: a,
    });
  }
}

/** 正手 4A 十字两连斩交错爆点：四芒星寒光 + 冲击环 + 金属火星。 */
export function emitMiyaCrossBurst(x: number, y: number, dir: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 14,
    size0: 66,
    size1: 10,
    color: MIYA_MINT,
    alpha: 0.9,
    ringAspect: 0.95,
  });
  spawn({
    shape: 'star',
    x,
    y,
    life: 12,
    size0: 22,
    size1: 3,
    color: MIYA_WHITE,
    alpha: 0.96,
    rot: Math.PI * 0.25,
    spin: 0.08,
  });
  for (let i = 0; i < 14; i++) {
    const a = (i / 14) * Math.PI * 2 + rand(-0.18, 0.18);
    const s = rand(3.2, 8.2);
    spawn({
      shape: i % 3 === 0 ? 'diamond' : i % 3 === 1 ? 'streak' : 'shard',
      x,
      y,
      vx: Math.cos(a) * s + dir * 1.2,
      vy: Math.sin(a) * s,
      gravity: i % 3 === 2 ? 0.14 : 0.02,
      drag: 0.9,
      life: rand(12, 22),
      size0: rand(2.4, 5.0),
      size1: 0.4,
      color: i % 3 === 0 ? MIYA_WHITE : pickMiyaBlade(),
      alpha: 0.92,
      rot: a,
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 1 技能正反手切换：手腕刀刃寒光四芒闪 + 斗篷风压鼓散。 */
export function emitMiyaStanceSwitch(x: number, y: number, dir: number, toForward: boolean): void {
  const handX = x + dir * 24;
  const handY = y - 62;
  spawn({
    shape: 'star',
    x: handX,
    y: handY,
    life: 11,
    size0: toForward ? 19 : 16,
    size1: 2,
    color: MIYA_WHITE,
    alpha: 0.96,
    rot: toForward ? 0 : Math.PI * 0.25,
    spin: dir * 0.24,
  });
  spawn({
    shape: 'ring',
    x: handX,
    y: handY,
    life: 11,
    size0: 38,
    size1: 6,
    color: toForward ? MIYA_MINT_CORE : MIYA_MINT,
    alpha: 0.84,
    ringAspect: 0.92,
  });
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const s = rand(2.0, 4.8);
    spawn({
      shape: i % 2 === 0 ? 'diamond' : 'streak',
      x: handX,
      y: handY,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      drag: 0.88,
      life: rand(9, 15),
      size0: rand(2.2, 4.0),
      size1: 0.35,
      color: i % 2 === 0 ? MIYA_WHITE : MIYA_MINT,
      alpha: 0.85,
      rot: a,
    });
  }
  emitMiyaCloakWind(x, y - 50, dir, true);
}

/** 2 技能 1.0s 强化招架架势期间：刀身前青绿战术警戒微粒呼吸。 */
export function emitMiyaParryAura(x: number, y: number, dir: number): void {
  const a = rand(-Math.PI * 0.58, Math.PI * 0.58);
  const r = rand(30, 46);
  spawn({
    shape: Math.random() < 0.6 ? 'diamond' : 'dot',
    x: x + dir * (16 + Math.cos(a) * r),
    y: y - 62 + Math.sin(a) * r,
    vx: dir * rand(0.2, 0.8),
    vy: -rand(0.5, 1.4),
    drag: 0.95,
    life: rand(12, 20),
    size0: rand(2.4, 4.2),
    size1: 0.4,
    color: Math.random() < 0.4 ? MIYA_WHITE : MIYA_MINT_BRIGHT,
    alpha: 0.82,
    rot: a,
  });
}

/** 2 技能弹反成功瞬间：未夜身前局部高张力迸裂（双环冲击波 + 金属火星 + 菱形刀芒，无全屏闪）。 */
export function emitMiyaParryBurst(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 15,
    size0: 112,
    size1: 16,
    color: MIYA_MINT,
    alpha: 0.96,
    ringAspect: 0.95,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 11,
    size0: 76,
    size1: 10,
    color: MIYA_WHITE,
    alpha: 0.95,
    ringAspect: 0.95,
  });
  spawn({
    shape: 'star',
    x,
    y,
    life: 14,
    size0: 32,
    size1: 4,
    color: MIYA_WHITE,
    alpha: 1,
    rot: 0,
    spin: 0.08,
  });
  for (let i = 0; i < 24; i++) {
    const a = (i / 24) * Math.PI * 2 + rand(-0.14, 0.14);
    const s = rand(4.0, 11.2);
    const shape: ParticleShape = i % 3 === 0 ? 'streak' : i % 3 === 1 ? 'diamond' : 'shard';
    spawn({
      shape,
      x: x + rand(-8, 8),
      y: y + rand(-8, 8),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      gravity: shape === 'shard' ? 0.16 : 0.03,
      drag: 0.91,
      life: rand(14, 26),
      size0: shape === 'streak' ? rand(2.5, 4.2) : rand(3.2, 6.2),
      size1: 0.45,
      color: i % 4 === 0 ? MIYA_WHITE : i % 4 === 1 ? MIYA_MUZZLE : pickMiyaBlade(),
      alpha: 0.96,
      rot: a,
      spin: rand(-0.28, 0.28),
    });
  }
}

/** 2 技能 1.0s 未触发弹反进入 18 帧空招收刀硬直：警戒碎散微尘与熄灭青绿碎屑。 */
export function emitMiyaParryWhiff(x: number, y: number, dir: number): void {
  const cx = x + dir * 24;
  const cy = y - 62;
  for (let i = 0; i < 9; i++) {
    const a = rand(-Math.PI * 0.55, Math.PI * 0.55);
    spawn({
      shape: i % 2 === 0 ? 'diamond' : 'mist',
      x: cx + dir * Math.cos(a) * 28,
      y: cy + Math.sin(a) * 28,
      vx: -dir * rand(0.6, 2.2),
      vy: rand(0.4, 1.8),
      gravity: 0.04,
      drag: 0.94,
      life: rand(14, 24),
      size0: i % 2 === 0 ? rand(2.2, 3.6) : rand(4.5, 7.5),
      size1: 0.4,
      color: i % 2 === 0 ? MIYA_MINT : MIYA_CLOAK_EDGE,
      alpha: i % 2 === 0 ? 0.62 : 0.36,
      rot: a,
    });
  }
}

/** 3 技能 M45A1 上膛：拉套筒金属反光 + 弹匣微粒；若消耗额外能量则触发青绿充能丝线汇聚枪身。 */
export function emitMiyaGunReload(
  x: number,
  y: number,
  dir: number,
  phase: 'rack' | 'charge',
  consumedBonus = 0,
): void {
  const gx = x + dir * 26;
  const gy = y - 70;
  if (phase === 'rack') {
    spawn({
      shape: 'star',
      x: gx,
      y: gy,
      life: 10,
      size0: 15,
      size1: 2,
      color: MIYA_WHITE,
      alpha: 0.95,
      rot: 0,
      spin: 0.16,
    });
    for (let i = 0; i < 6; i++) {
      const a = rand(0, Math.PI * 2);
      const s = rand(1.4, 3.8);
      spawn({
        shape: 'streak',
        x: gx,
        y: gy,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 0.6,
        gravity: 0.12,
        drag: 0.9,
        life: rand(9, 15),
        size0: rand(1.6, 2.8),
        size1: 0.3,
        color: i % 2 === 0 ? MIYA_MUZZLE : MIYA_BRASS,
        alpha: 0.88,
      });
    }
  } else if (consumedBonus > 0) {
    const count = 4 + consumedBonus * 2;
    const life = 11;
    for (let i = 0; i < count; i++) {
      const a = rand(0, Math.PI * 2);
      const dist = rand(38, 72);
      spawn({
        shape: i % 2 === 0 ? 'streak' : 'diamond',
        x: gx + Math.cos(a) * dist,
        y: gy + Math.sin(a) * dist,
        vx: (-Math.cos(a) * dist) / life,
        vy: (-Math.sin(a) * dist) / life,
        drag: 1,
        life,
        size0: rand(2.2, 4.0),
        size1: 0.8,
        color: i % 3 === 0 ? MIYA_WHITE : MIYA_MINT_BRIGHT,
        alpha: 0.9,
        rot: a,
      });
    }
  }
}

/** 3 技能 M45A1 点射瞬间：旋转黄铜抛壳 + 枪口炽热火星 + 轻硝烟。 */
export function emitMiyaGunShot(x: number, y: number, dir: number): void {
  // 1. 抛出旋转黄铜弹壳（向右后上方抛物线飞出）
  spawn({
    shape: 'casing',
    x: x - dir * 14,
    y: y - 4,
    vx: -dir * rand(2.6, 4.6),
    vy: -rand(4.2, 6.2),
    gravity: 0.32,
    drag: 0.985,
    life: 32,
    size0: 4.2,
    size1: 3.8,
    color: MIYA_BRASS,
    alpha: 0.96,
    rot: rand(0, Math.PI),
    spin: -dir * rand(0.32, 0.52),
  });
  // 2. 枪口轻硝烟（2~3 缕淡灰烟雾向斜上方漂散）
  for (let i = 0; i < 3; i++) {
    spawn({
      shape: 'mist',
      x: x + dir * rand(4, 14),
      y: y + rand(-4, 4),
      vx: dir * rand(1.2, 3.0),
      vy: -rand(0.6, 1.8),
      gravity: -0.02,
      drag: 0.93,
      life: rand(16, 26),
      size0: rand(5.5, 9.5),
      size1: 1.5,
      color: i === 0 ? '#CBD5E1' : MIYA_SMOKE,
      alpha: 0.42,
    });
  }
  // 3. 枪口前喷炽热火药星屑
  for (let i = 0; i < 8; i++) {
    const spread = rand(-0.42, 0.42);
    const speed = rand(4.5, 9.8);
    spawn({
      shape: i % 3 === 0 ? 'dot' : 'streak',
      x: x + dir * 6,
      y: y + rand(-3, 3),
      vx: Math.cos(spread) * speed * dir,
      vy: Math.sin(spread) * speed,
      gravity: 0.08,
      drag: 0.87,
      life: rand(7, 14),
      size0: rand(1.8, 3.2),
      size1: 0.3,
      color: i % 3 === 0 ? MIYA_WHITE : i % 2 === 0 ? MIYA_MUZZLE : MIYA_EMBER,
      alpha: 0.95,
    });
  }
}

/** M45A1 高速穿甲弹飞行尾迹（炽热微粒 + 极轻弹道硝烟）。 */
export function emitMiyaBulletTrail(x: number, y: number, dir: number): void {
  spawn({
    shape: 'streak',
    x: x - dir * rand(4, 14),
    y: y + rand(-3, 3),
    vx: -dir * rand(1.8, 4.2),
    vy: rand(-0.4, 0.4),
    drag: 0.88,
    life: rand(6, 11),
    size0: rand(1.6, 2.6),
    size1: 0.3,
    color: Math.random() < 0.45 ? MIYA_MUZZLE : MIYA_BRASS,
    alpha: 0.82,
  });
  if (Math.random() < 0.45) {
    spawn({
      shape: 'mist',
      x: x - dir * 10,
      y: y + rand(-2, 2),
      vx: -dir * 0.6,
      vy: -rand(0.15, 0.55),
      drag: 0.95,
      life: rand(10, 16),
      size0: rand(3.2, 5.2),
      size1: 0.8,
      color: MIYA_SMOKE,
      alpha: 0.28,
    });
  }
}

/** M45A1 子弹命中/消散：金属穿甲火花爆散 + 小型炽热冲击环 + 轻硝烟。 */
export function emitMiyaBulletImpact(x: number, y: number, dir: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 10,
    size0: 36,
    size1: 6,
    color: MIYA_MUZZLE,
    alpha: 0.86,
    ringAspect: 0.95,
  });
  for (let i = 0; i < 12; i++) {
    const a = rand(-Math.PI * 0.85, Math.PI * 0.85) + (dir > 0 ? Math.PI : 0);
    const s = rand(3.0, 8.2);
    spawn({
      shape: i % 3 === 0 ? 'shard' : 'streak',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 0.8,
      gravity: 0.16,
      drag: 0.9,
      life: rand(10, 19),
      size0: rand(2.0, 3.8),
      size1: 0.35,
      color: i % 3 === 0 ? MIYA_WHITE : i % 2 === 0 ? MIYA_MUZZLE : MIYA_EMBER,
      alpha: 0.95,
      rot: a,
    });
  }
  for (let i = 0; i < 2; i++) {
    spawn({
      shape: 'mist',
      x: x + rand(-6, 6),
      y: y + rand(-6, 6),
      vx: -dir * rand(0.6, 1.8),
      vy: -rand(0.6, 1.4),
      drag: 0.93,
      life: rand(14, 22),
      size0: rand(6, 10),
      size1: 1.5,
      color: MIYA_SMOKE,
      alpha: 0.38,
    });
  }
}

/** 未夜刀刃命中反馈火花（与实时刀光和打击顿挫对齐）。 */
export function emitMiyaHitSparks(x: number, y: number, dir: number, heavy = false): void {
  const n = heavy ? 12 : 7;
  spawn({
    shape: 'ring',
    x,
    y,
    life: heavy ? 11 : 8,
    size0: heavy ? 46 : 30,
    size1: 6,
    color: MIYA_MINT_BRIGHT,
    alpha: 0.82,
    ringAspect: 0.92,
  });
  for (let i = 0; i < n; i++) {
    const a = rand(-1.2, 1.2) + (dir > 0 ? 0 : Math.PI);
    const s = rand(heavy ? 3.8 : 2.6, heavy ? 8.8 : 6.2);
    spawn({
      shape: i % 2 === 0 ? 'streak' : 'diamond',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 0.5,
      gravity: 0.08,
      drag: 0.89,
      life: rand(9, heavy ? 18 : 14),
      size0: rand(2.2, heavy ? 4.4 : 3.2),
      size1: 0.35,
      color: i % 3 === 0 ? MIYA_WHITE : pickMiyaBlade(),
      alpha: 0.94,
      rot: a,
    });
  }
}

/** 被动·获得额外能量（+1 ~ 满 3 点）瞬间的青绿星芒回流收束。 */
export function emitMiyaBonusEnergyGain(x: number, y: number, stacks: number): void {
  const cy = y - 66;
  spawn({
    shape: 'ring',
    x,
    y: cy,
    life: 14,
    size0: 14,
    size1: 58 + stacks * 8,
    color: stacks >= 3 ? MIYA_WHITE : MIYA_MINT_BRIGHT,
    alpha: 0.88,
    ringAspect: 0.92,
  });
  const count = 6 + stacks * 2;
  const life = 13;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(-0.2, 0.2);
    const dist = rand(46, 78);
    spawn({
      shape: i % 2 === 0 ? 'star' : 'diamond',
      x: x + Math.cos(a) * dist,
      y: cy + Math.sin(a) * dist,
      vx: (-Math.cos(a) * dist) / life,
      vy: (-Math.sin(a) * dist) / life,
      drag: 1,
      life,
      size0: rand(3.2, 5.6),
      size1: 1.0,
      color: i % 3 === 0 ? MIYA_WHITE : MIYA_MINT_BRIGHT,
      alpha: 0.94,
      rot: a,
      spin: 0.16,
    });
  }
}

/** 持有额外能量时的低调身周呼吸微光（按 1~3 点稀疏发射，不糊屏）。 */
export function emitMiyaBonusEnergyAmbient(x: number, y: number, stacks: number): void {
  const a = rand(0, Math.PI * 2);
  const r = rand(18, 32);
  spawn({
    shape: stacks >= 3 ? 'star' : 'diamond',
    x: x + Math.cos(a) * r,
    y: y - 58 + Math.sin(a) * r * 0.7,
    vx: rand(-0.25, 0.25),
    vy: -rand(0.45, 1.15),
    drag: 0.96,
    life: rand(14, 22),
    size0: stacks >= 3 ? rand(3.0, 4.6) : rand(2.2, 3.4),
    size1: 0.4,
    color: stacks >= 3 && Math.random() < 0.45 ? MIYA_WHITE : MIYA_MINT,
    alpha: 0.68,
    rot: a,
    spin: 0.1,
  });
}

// ───────────── 朝凪猫猫专属发射器（常态暖金璀璨星尘 / 领域五彩星云粒子） ─────────────

export const MAOMAO_GOLD = '#FACC15';
export const MAOMAO_GOLD_BRIGHT = '#FEF08A';
export const MAOMAO_AMBER = '#F59E0B';
export const MAOMAO_CREAM = '#FFFBEB';

const MAOMAO_GOLD_PALETTE = [MAOMAO_CREAM, MAOMAO_GOLD_BRIGHT, MAOMAO_GOLD, MAOMAO_AMBER];
const MAOMAO_RAINBOW_PALETTE = ['#F472B6', '#38BDF8', '#C084FC', '#FDE047', '#34D399', '#FFFFFF'];

const pickMaomaoColor = (rainbow: boolean): string => {
  const pal = rainbow ? MAOMAO_RAINBOW_PALETTE : MAOMAO_GOLD_PALETTE;
  return pal[(Math.random() * pal.length) | 0];
};

/** 哈气吐星口部星火与轻雾（1A / 2A / 3A / 5A / 空A 瞬间喷发）。 */
export function emitMaomaoBreath(
  x: number,
  y: number,
  dir: number,
  rainbow: boolean,
  strong = false,
): void {
  const n = strong ? 10 : 5;
  for (let i = 0; i < n; i++) {
    const spread = rand(-0.65, 0.65);
    const spd = rand(2.4, strong ? 7.5 : 5.2);
    const shape: ParticleShape = i % 3 === 0 ? 'star5' : i % 3 === 1 ? 'star' : 'dot';
    spawn({
      shape,
      x: x + dir * rand(0, 8),
      y: y + rand(-6, 6),
      vx: Math.cos(spread) * spd * dir,
      vy: Math.sin(spread) * spd - rand(0.2, 1.0),
      gravity: 0.04,
      drag: 0.92,
      life: rand(12, strong ? 24 : 18),
      size0: shape === 'dot' ? rand(2.2, 4.0) : rand(4.2, strong ? 7.8 : 6.0),
      size1: 0.6,
      color: pickMaomaoColor(rainbow),
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.24, 0.24),
    });
  }
  spawn({
    shape: 'ring',
    x: x + dir * 6,
    y,
    life: 11,
    size0: strong ? 44 : 26,
    size1: 6,
    color: pickMaomaoColor(rainbow),
    alpha: 0.72,
    ringAspect: 1.25,
  });
}

/** 星星飞行道具流光尾迹（海量弹幕会降低调用频率以稳 60FPS）。 */
export function emitMaomaoStarTrail(
  x: number,
  y: number,
  vx: number,
  vy: number,
  rainbow: boolean,
  big = false,
): void {
  const n = big ? 2 : 1;
  for (let i = 0; i < n; i++) {
    const shape: ParticleShape =
      Math.random() < (big ? 0.45 : 0.28) ? 'star5' : Math.random() < 0.5 ? 'star' : 'dot';
    spawn({
      shape,
      x: x - vx * rand(0.2, 0.9) + rand(-6, 6),
      y: y - vy * rand(0.2, 0.9) + rand(-6, 6),
      vx: -vx * 0.12 + rand(-0.6, 0.6),
      vy: -vy * 0.12 + rand(-0.6, 0.4),
      gravity: 0.015,
      drag: 0.94,
      life: rand(10, big ? 20 : 14),
      size0: shape === 'dot' ? rand(1.8, big ? 3.8 : 2.8) : rand(3.2, big ? 6.5 : 4.8),
      size1: 0.4,
      color: pickMaomaoColor(rainbow),
      alpha: big ? 0.86 : 0.72,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.18, 0.18),
    });
  }
}

/** 吐星命中/消散破碎：星尘碎片 + 五角星碎屑 + 闪烁扩散环。 */
export function emitMaomaoStarShatter(
  x: number,
  y: number,
  rainbow: boolean,
  count = 14,
): void {
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(-0.22, 0.22);
    const s = rand(1.8, 6.4);
    const shape: ParticleShape = i % 3 === 0 ? 'star5' : i % 3 === 1 ? 'shard' : 'star';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - 0.8,
      gravity: 0.12,
      drag: 0.92,
      life: rand(14, 24),
      size0: shape === 'shard' ? rand(3.5, 6.2) : rand(3.8, 6.8),
      size1: 0.6,
      color: pickMaomaoColor(rainbow),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.32, 0.32),
    });
  }
  spawn({
    shape: 'ring',
    x,
    y,
    life: 12,
    size0: 46,
    size1: 8,
    color: rainbow ? '#F472B6' : MAOMAO_GOLD_BRIGHT,
    alpha: 0.78,
    ringAspect: 0.92,
  });
}

/** 4A 蓄力呼吸：周身金色/彩色星屑螺旋吸聚向嘴边。 */
export function emitMaomaoCharge(x: number, y: number, p: number, rainbow: boolean): void {
  const n = 2 + ((p * 2) | 0);
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const d = rand(46, 92) * (1.15 - p * 0.45);
    const life = 12;
    spawn({
      shape: i % 2 === 0 ? 'star5' : 'star',
      x: x + Math.cos(a) * d,
      y: y + Math.sin(a) * d * 0.75,
      vx: (-Math.cos(a) * d) / life,
      vy: (-Math.sin(a) * d * 0.75) / life,
      drag: 1,
      life,
      size0: rand(3.4, 5.8),
      size1: 1.0,
      color: pickMaomaoColor(rainbow),
      alpha: 0.88,
      rot: a,
      spin: 0.22,
    });
  }
}

/** 流星天降 / 领域巨星砸地爆散：双层星环 + 高速星火与五角星碎片。 */
export function emitMaomaoMeteorImpact(x: number, y: number, rainbow: boolean): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 16,
    size0: 112,
    size1: 16,
    color: rainbow ? '#38BDF8' : MAOMAO_CREAM,
    alpha: 0.9,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 24,
    size0: 158,
    size1: 24,
    color: rainbow ? '#F472B6' : MAOMAO_GOLD,
    alpha: 0.65,
  });
  for (let i = 0; i < 20; i++) {
    const a = (i / 20) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(2.5, 8.6);
    const shape: ParticleShape = i % 3 === 0 ? 'star5' : i % 3 === 1 ? 'streak' : 'star';
    spawn({
      shape,
      x: x + rand(-12, 12),
      y: y - rand(0, 14),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.6 - rand(1.6, 5.2),
      gravity: 0.24,
      drag: 0.94,
      life: rand(16, 28),
      size0: shape === 'streak' ? rand(2.4, 4.2) : rand(4.5, 8.0),
      size1: 0.7,
      color: pickMaomaoColor(rainbow),
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.28, 0.28),
    });
  }
}

/** 领域展开·星云迸发：全屏五彩星云爆发。 */
export function emitMaomaoNebulaBurst(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 20, size0: 160, size1: 18, color: '#FDE047', alpha: 0.92, ringAspect: 0.95 });
  spawn({ shape: 'ring', x, y, life: 28, size0: 230, size1: 26, color: '#F472B6', alpha: 0.72, ringAspect: 0.95 });
  spawn({ shape: 'ring', x, y, life: 34, size0: 290, size1: 32, color: '#38BDF8', alpha: 0.55, ringAspect: 0.95 });
  for (let i = 0; i < 36; i++) {
    const a = (i / 36) * Math.PI * 2 + rand(-0.1, 0.1);
    const s = rand(3.2, 11.2);
    const shape: ParticleShape = i % 3 === 0 ? 'star5' : i % 3 === 1 ? 'star' : 'streak';
    spawn({
      shape,
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s,
      gravity: 0.02,
      drag: 0.93,
      life: rand(22, 38),
      size0: shape === 'streak' ? rand(2.6, 4.4) : rand(5.2, 9.6),
      size1: 0.8,
      color: pickMaomaoColor(true),
      alpha: 0.95,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 领域展开期间角色周身飘散的五彩星尘。 */
export function emitMaomaoDomainAmbient(x: number, y: number): void {
  const shape: ParticleShape = Math.random() < 0.5 ? 'star5' : 'star';
  spawn({
    shape,
    x: x + rand(-38, 38),
    y: y - rand(8, 96),
    vx: rand(-0.5, 0.5),
    vy: -rand(0.9, 2.1),
    gravity: -0.012,
    drag: 0.98,
    life: rand(20, 34),
    size0: rand(3.6, 6.2),
    size1: 0.5,
    color: pickMaomaoColor(true),
    alpha: 0.82,
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.14, 0.14),
  });
}

// ============================================================
// 绘绘骷专属森系活木与世界树鎏金粒子（对标北笙丰富度与层次）
// ============================================================
const HUI_LEAF_BRIGHT = '#A3D977';
const HUI_LEAF_DEEP = '#4D7C4E';
const HUI_GOLD = '#E5C158';
const HUI_GOLD_LIGHT = '#FEF9C3';
const HUI_WOOD = '#6B4C35';
const HUI_WOOD_LIGHT = '#9A6F4F';
const HUI_PALETTE = [HUI_LEAF_BRIGHT, HUI_LEAF_BRIGHT, '#86EFAC', HUI_LEAF_DEEP, HUI_GOLD, HUI_GOLD_LIGHT];
const pickHuiColor = (): string => HUI_PALETTE[(Math.random() * HUI_PALETTE.length) | 0];

/** 1A 木臂突刺：木屑细线 + 翠绿嫩叶 + 浅金穿刺气浪。 */
export function emitHuihuikuThrust(x: number, y: number, dir: number): void {
  spawn({
    shape: 'ring',
    x: x + dir * 22,
    y,
    life: 11,
    size0: 36,
    size1: 8,
    color: HUI_GOLD_LIGHT,
    alpha: 0.72,
    ringAspect: 0.65,
  });
  for (let i = 0; i < 12; i++) {
    const isWood = i % 3 === 0;
    const shape: ParticleShape = isWood ? 'shard' : i % 3 === 1 ? 'leaf' : 'streak';
    spawn({
      shape,
      x: x + dir * rand(-6, 46),
      y: y + rand(-16, 16),
      vx: dir * rand(4.5, 11.5),
      vy: rand(-2.8, 2.2),
      gravity: isWood ? 0.18 : 0.04,
      drag: 0.91,
      life: rand(12, 22),
      size0: shape === 'leaf' ? rand(4.5, 7.2) : rand(2.2, 4.2),
      size1: 0.8,
      color: isWood ? HUI_WOOD_LIGHT : pickHuiColor(),
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.26, 0.26),
    });
  }
}

/** 2A 藤鞭抽击：翡翠+鎏金鞭梢残影与沿线飞叶。 */
export function emitHuihuikuWhip(x: number, y: number, dir: number): void {
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    const lx = x + dir * (22 + t * 124);
    const ly = y + Math.sin(t * Math.PI * 1.5) * 18 + rand(-8, 8);
    const shape: ParticleShape = i % 2 === 0 ? 'leaf' : 'streak';
    spawn({
      shape,
      x: lx,
      y: ly,
      vx: dir * rand(2.2, 6.4),
      vy: rand(-2.4, 1.8),
      gravity: 0.05,
      drag: 0.93,
      life: rand(14, 24),
      size0: shape === 'leaf' ? rand(4.4, 6.8) : rand(2.0, 3.6),
      size1: 0.6,
      color: i % 4 === 0 ? HUI_GOLD : HUI_LEAF_BRIGHT,
      alpha: 0.88,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 3A 木剑上挑 / 空A：缠叶木剑挑斩的鎏金花粉与飞叶弧光。 */
export function emitHuihuikuSwordSlash(x: number, y: number, dir: number): void {
  for (let i = 0; i < 16; i++) {
    const a = -Math.PI * 0.72 + (i / 16) * Math.PI * 1.15;
    const r = rand(26, 62);
    const shape: ParticleShape = i % 3 === 0 ? 'leaf' : i % 3 === 1 ? 'star' : 'streak';
    spawn({
      shape,
      x: x + dir * Math.cos(a) * r,
      y: y + Math.sin(a) * r,
      vx: dir * (Math.cos(a) * 3.8 + rand(1, 3.2)),
      vy: Math.sin(a) * 4.2 - rand(1.2, 3.2),
      gravity: 0.06,
      drag: 0.94,
      life: rand(15, 26),
      size0: shape === 'leaf' ? rand(4.8, 7.6) : rand(2.6, 5.0),
      size1: 0.7,
      color: shape === 'star' ? HUI_GOLD : pickHuiColor(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.24, 0.24),
    });
  }
}

/** 4A 落叶齐射：树枝收回振出扇形大量翠绿与鎏金落叶。 */
export function emitHuihuikuLeafFan(x: number, y: number, dir: number): void {
  for (let i = 0; i < 16; i++) {
    const spread = rand(-0.62, 0.62);
    const spd = rand(5.2, 12.2);
    const shape: ParticleShape = i % 4 === 0 ? 'star' : 'leaf';
    spawn({
      shape,
      x: x + rand(-8, 8),
      y: y + rand(-14, 14),
      vx: dir * Math.cos(spread) * spd,
      vy: Math.sin(spread) * spd * 0.75 + rand(-1.2, 1.2),
      gravity: 0.05,
      drag: 0.93,
      life: rand(18, 30),
      size0: shape === 'leaf' ? rand(5.0, 8.2) : rand(2.8, 4.6),
      size1: 1.2,
      color: i % 3 === 0 ? HUI_GOLD : pickHuiColor(),
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.32, 0.32),
    });
  }
}

/** 5A 落叶弹飞行尾迹：旋涡翠绿落叶 + 金色花粉。 */
export function emitHuihuikuLeafOrbTrail(x: number, y: number, dir: number): void {
  for (let i = 0; i < 2; i++) {
    const shape: ParticleShape = i === 0 ? 'leaf' : 'star';
    spawn({
      shape,
      x: x + rand(-12, 12),
      y: y + rand(-12, 12),
      vx: -dir * rand(1.2, 3.4) + rand(-0.8, 0.8),
      vy: rand(-1.6, 1.6),
      gravity: 0.03,
      drag: 0.94,
      life: rand(14, 24),
      size0: shape === 'leaf' ? rand(4.8, 7.2) : rand(2.6, 4.4),
      size1: 0.6,
      color: i === 0 ? pickHuiColor() : HUI_GOLD,
      alpha: 0.88,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.28, 0.28),
    });
  }
}

/** 落叶爆裂（5A 命中/消散、4A 齐射、古树散场）：双层金绿环 + 满屏旋转落叶。 */
export function emitHuihuikuLeafBurst(x: number, y: number, big = true): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 16,
    size0: big ? 116 : 64,
    size1: 14,
    color: HUI_LEAF_BRIGHT,
    alpha: 0.85,
    ringAspect: 0.82,
  });
  if (big) {
    spawn({
      shape: 'ring',
      x,
      y,
      life: 24,
      size0: 164,
      size1: 22,
      color: HUI_GOLD,
      alpha: 0.62,
      ringAspect: 0.82,
    });
  }
  const n = big ? 26 : 12;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + rand(-0.18, 0.18);
    const s = rand(2.4, big ? 9.2 : 6.2);
    const shape: ParticleShape = i % 4 === 0 ? 'star' : 'leaf';
    spawn({
      shape,
      x: x + rand(-10, 10),
      y: y + rand(-10, 10),
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s * 0.75 - rand(0.6, 2.6),
      gravity: 0.08,
      drag: 0.93,
      life: rand(18, 34),
      size0: shape === 'leaf' ? rand(5.2, 8.6) : rand(3.0, 5.2),
      size1: 1.0,
      color: pickHuiColor(),
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.34, 0.34),
    });
  }
}

/** 1 技地脉木刺破土：碎石、木屑、冲天落叶与金绿地环。 */
export function emitHuihuikuRootSpike(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 16, size0: 120, size1: 18, color: HUI_LEAF_BRIGHT, alpha: 0.88, ringAspect: 0.45 });
  spawn({ shape: 'ring', x, y, life: 24, size0: 170, size1: 26, color: HUI_GOLD, alpha: 0.65, ringAspect: 0.45 });
  for (let i = 0; i < 24; i++) {
    const isDebris = i % 3 === 0;
    const shape: ParticleShape = isDebris ? 'shard' : i % 3 === 1 ? 'leaf' : 'streak';
    spawn({
      shape,
      x: x + rand(-42, 42),
      y: y - rand(0, 36),
      vx: rand(-5.2, 5.2),
      vy: -rand(4.2, 11.4),
      gravity: isDebris ? 0.34 : 0.14,
      drag: 0.94,
      life: rand(16, 30),
      size0: shape === 'leaf' ? rand(5.4, 8.6) : rand(3.0, 5.8),
      size1: 0.9,
      color: isDebris ? (i % 6 === 0 ? HUI_WOOD : '#8B6F52') : pickHuiColor(),
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 2 技根脉汲取：地面上升的翠绿+鎏金生命光脉与治愈光叶。 */
export function emitHuihuikuHealPulse(x: number, y: number, isGold = false): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 18,
    size0: 88,
    size1: 18,
    color: isGold ? HUI_GOLD : '#86EFAC',
    alpha: 0.78,
    ringAspect: 0.42,
  });
  for (let i = 0; i < 14; i++) {
    const a = rand(0, Math.PI * 2);
    const rx = Math.cos(a) * rand(14, 46);
    const shape: ParticleShape = i % 3 === 0 ? 'leaf' : i % 3 === 1 ? 'star' : 'dot';
    spawn({
      shape,
      x: x + rx,
      y: y - rand(0, 26),
      vx: -rx * 0.025 + rand(-0.4, 0.4),
      vy: -rand(2.4, 5.4),
      gravity: -0.02,
      drag: 0.97,
      life: rand(20, 34),
      size0: shape === 'leaf' ? rand(4.5, 7.2) : rand(2.8, 5.2),
      size1: 0.6,
      color: i % 2 === 0 ? '#86EFAC' : HUI_GOLD,
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.18, 0.18),
    });
  }
}

/** 2 技 1 层树藤护甲挡下第 1 击碎裂：木藤碎片 + 翠绿碎叶 + 金色护盾波纹。 */
export function emitHuihuikuVineArmorBreak(x: number, y: number): void {
  spawn({ shape: 'ring', x, y, life: 15, size0: 96, size1: 16, color: HUI_LEAF_BRIGHT, alpha: 0.92, ringAspect: 0.9 });
  spawn({ shape: 'ring', x, y, life: 22, size0: 130, size1: 20, color: HUI_GOLD, alpha: 0.72, ringAspect: 0.9 });
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + rand(-0.15, 0.15);
    const s = rand(3.2, 8.0);
    const isWood = i % 2 === 0;
    spawn({
      shape: isWood ? 'shard' : 'leaf',
      x,
      y,
      vx: Math.cos(a) * s,
      vy: Math.sin(a) * s - rand(0.5, 2.4),
      gravity: isWood ? 0.22 : 0.08,
      drag: 0.93,
      life: rand(16, 26),
      size0: isWood ? rand(3.4, 6.0) : rand(5.2, 8.0),
      size1: 0.8,
      color: isWood ? HUI_WOOD_LIGHT : pickHuiColor(),
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 3 技万叶古树树冠飘落的鎏金光屑与翠绿飞叶。 */
export function emitHuihuikuAncientTreeAmbient(x: number, y: number): void {
  const shape: ParticleShape = Math.random() < 0.65 ? 'leaf' : 'star';
  spawn({
    shape,
    x: x + rand(-115, 115),
    y: y - rand(110, 235),
    vx: rand(-1.6, 1.6),
    vy: rand(0.4, 2.0),
    gravity: 0.025,
    drag: 0.98,
    life: rand(24, 42),
    size0: shape === 'leaf' ? rand(4.8, 7.6) : rand(2.6, 4.6),
    size1: 0.8,
    color: shape === 'star' ? HUI_GOLD : pickHuiColor(),
    alpha: 0.86,
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.16, 0.16),
  });
}

/** 绘绘骷弯曲木藤盾格挡时的嫩叶与金粉。 */
export function emitHuihuikuGuardLeaves(x: number, y: number, dir: number): void {
  for (let i = 0; i < 6; i++) {
    spawn({
      shape: i % 2 === 0 ? 'leaf' : 'star',
      x: x + dir * rand(14, 30),
      y: y + rand(-28, 18),
      vx: dir * rand(1.4, 4.2) + rand(-1.2, 1.2),
      vy: rand(-2.8, 1.2),
      gravity: 0.06,
      drag: 0.94,
      life: rand(14, 22),
      size0: rand(4.0, 6.5),
      size1: 0.7,
      color: i % 3 === 0 ? HUI_GOLD : HUI_LEAF_BRIGHT,
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.24, 0.24),
    });
  }
}

// ============================================================
// 晓月鴣糸（gumi）专属粒子系统：重剑拖地擦火 + 宿傩式空间斩碎裂光屑与黑紫断层残粒
// ============================================================
export const GUMI_WHITE = '#F8FAFC';
export const GUMI_ICE = '#7DD3FC';
export const GUMI_VIOLET = '#A78BFA';
export const GUMI_RIFT = '#1E1B4B';
export const GUMI_SPARK = '#FDE68A';

const GUMI_SHARD_PALETTE = [GUMI_WHITE, GUMI_ICE, GUMI_VIOLET, '#C4B5FD', GUMI_RIFT];
const pickGumiShard = (): string =>
  GUMI_SHARD_PALETTE[(Math.random() * GUMI_SHARD_PALETTE.length) | 0];

/** 单手拖行重剑时剑尖擦地迸发的金属火星与冰蓝微屑。 */
export function emitGumiSwordDragSparks(x: number, y: number, dir: number, fast = false): void {
  const count = fast ? 3 : 1;
  for (let i = 0; i < count; i++) {
    const isIce = Math.random() < 0.45;
    spawn({
      shape: 'streak',
      x: x + rand(-4, 4),
      y: y + rand(-2, 2),
      vx: -dir * rand(fast ? 3.5 : 1.8, fast ? 7.8 : 4.2) + rand(-0.8, 0.8),
      vy: rand(-3.6, -1.0),
      gravity: 0.19,
      drag: 0.93,
      life: rand(9, 16),
      size0: rand(fast ? 7 : 4.5, fast ? 12 : 8),
      size1: 1,
      color: isIce ? GUMI_ICE : Math.random() < 0.55 ? GUMI_WHITE : GUMI_SPARK,
      alpha: 0.88,
    });
  }
  if (fast || Math.random() < 0.35) {
    spawn({
      shape: 'mist',
      x: x + rand(-6, 6),
      y: y + rand(-2, 2),
      vx: -dir * rand(0.8, 2.2),
      vy: rand(-0.9, -0.2),
      gravity: -0.01,
      drag: 0.95,
      life: rand(12, 20),
      size0: rand(5, 9),
      size1: rand(11, 16),
      color: '#CBD5E1',
      alpha: 0.24,
    });
  }
}

/** 重剑近战挥砍/下劈/砸地的沉重火星、碎石与冰蓝斩压。 */
export function emitGumiHeavySlash(
  x: number,
  y: number,
  dir: number,
  mode: 'up' | 'down' | 'sweep' | 'slam',
): void {
  const n = mode === 'slam' ? 16 : mode === 'down' ? 12 : 9;
  for (let i = 0; i < n; i++) {
    const ang =
      mode === 'up'
        ? (dir > 0 ? -0.9 : Math.PI + 0.9) + rand(-0.55, 0.55)
        : mode === 'down' || mode === 'slam'
          ? rand(-Math.PI, 0)
          : (dir > 0 ? 0 : Math.PI) + rand(-0.42, 0.42);
    const spd = rand(mode === 'slam' ? 4.5 : 3.2, mode === 'slam' ? 11.5 : 8.5);
    const isRift = i % 4 === 0;
    spawn({
      shape: i % 3 === 0 ? 'shard' : 'streak',
      x: x + rand(-12, 12),
      y: y + rand(-14, 10),
      vx: Math.cos(ang) * spd,
      vy: Math.sin(ang) * spd - (mode === 'slam' ? 1.8 : 0.4),
      gravity: mode === 'slam' || mode === 'down' ? 0.22 : 0.08,
      drag: 0.92,
      life: rand(12, 22),
      size0: rand(5, 12),
      size1: 1,
      color: isRift ? GUMI_RIFT : i % 2 === 0 ? GUMI_ICE : GUMI_WHITE,
      alpha: 0.92,
      rot: ang,
      spin: rand(-0.22, 0.22),
    });
  }
  if (mode === 'down' || mode === 'slam') {
    spawn({
      shape: 'ring',
      x,
      y,
      life: mode === 'slam' ? 18 : 13,
      size0: 14,
      size1: mode === 'slam' ? 92 : 58,
      color: mode === 'slam' ? GUMI_VIOLET : GUMI_ICE,
      alpha: 0.72,
      ringAspect: 0.34,
    });
  }
}

/** 宿傩式空间斩瞬间切裂：极细冷白切屑 + 黑紫空间断层碎片 + 冰蓝银紫光屑。 */
export function emitGumiSpatialCut(x: number, y: number, angle = 0, strong = false): void {
  const count = strong ? 14 : 8;
  for (let i = 0; i < count; i++) {
    const along = i % 2 === 0;
    const a = along
      ? angle + (Math.random() < 0.5 ? 0 : Math.PI) + rand(-0.14, 0.14)
      : angle + Math.PI * 0.5 + rand(-0.8, 0.8);
    const spd = along ? rand(4.5, strong ? 12.5 : 9.2) : rand(1.6, strong ? 5.6 : 3.8);
    const shape: ParticleShape = i % 3 === 0 ? 'diamond' : i % 2 === 0 ? 'streak' : 'shard';
    spawn({
      shape,
      x: x + rand(-10, 10),
      y: y + rand(-10, 10),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      gravity: 0.015,
      drag: 0.9,
      life: rand(10, strong ? 22 : 16),
      size0: shape === 'streak' ? rand(9, strong ? 18 : 14) : rand(3.2, strong ? 6.8 : 5.0),
      size1: 0.6,
      color: i % 4 === 0 ? GUMI_RIFT : pickGumiShard(),
      alpha: i % 4 === 0 ? 0.94 : 0.88,
      rot: a,
      spin: rand(-0.26, 0.26),
    });
  }
}

/** 飞行空间斩尾迹的极细银紫/冰蓝碎裂光屑。 */
export function emitGumiSpatialTrail(x: number, y: number, vx: number, vy: number): void {
  if (Math.random() > 0.6) return;
  spawn({
    shape: Math.random() < 0.5 ? 'diamond' : 'streak',
    x: x + rand(-8, 8),
    y: y + rand(-8, 8),
    vx: -vx * 0.12 + rand(-0.8, 0.8),
    vy: -vy * 0.12 + rand(-0.8, 0.8),
    gravity: 0,
    drag: 0.91,
    life: rand(8, 14),
    size0: rand(3.0, 6.2),
    size1: 0.4,
    color: Math.random() < 0.35 ? GUMI_RIFT : Math.random() < 0.65 ? GUMI_ICE : GUMI_VIOLET,
    alpha: 0.82,
    rot: Math.atan2(vy, vx),
    spin: rand(-0.2, 0.2),
  });
}

/** 领域展开·千系裂空 / 3 技合围裂空的冷冽爆发与空间碎屑。 */
export function emitGumiDomainBurst(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 24,
    size0: 18,
    size1: 165,
    color: GUMI_ICE,
    alpha: 0.85,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 20,
    size0: 10,
    size1: 120,
    color: GUMI_VIOLET,
    alpha: 0.78,
  });
  for (let i = 0; i < 22; i++) {
    const a = (i / 22) * Math.PI * 2 + rand(-0.1, 0.1);
    const spd = rand(4.5, 13.0);
    spawn({
      shape: i % 2 === 0 ? 'streak' : 'diamond',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      gravity: 0.01,
      drag: 0.92,
      life: rand(16, 28),
      size0: i % 2 === 0 ? rand(12, 22) : rand(4, 7.5),
      size1: 0.8,
      color: i % 4 === 0 ? GUMI_RIFT : pickGumiShard(),
      alpha: 0.92,
      rot: a,
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 领域展开·千系裂空期间全图漂浮的细长银紫/冰蓝空间尘屑。 */
export function emitGumiDomainAmbient(): void {
  const x = rand(60, 1220);
  const y = rand(140, 650);
  spawn({
    shape: Math.random() < 0.6 ? 'diamond' : 'streak',
    x,
    y,
    vx: rand(-0.9, 0.9),
    vy: rand(-1.4, -0.3),
    gravity: 0,
    drag: 0.98,
    life: rand(22, 40),
    size0: rand(2.5, 5.5),
    size1: 0.5,
    color: Math.random() < 0.5 ? GUMI_ICE : GUMI_VIOLET,
    alpha: 0.62,
    rot: rand(0, Math.PI),
    spin: rand(-0.12, 0.12),
  });
}

// ───────────── 芸香（圆胖棕猫）专属发射器 ─────────────

const YUNXIANG_BROWN = '#8C5A3C';
const YUNXIANG_CREAM = '#E8C9A5';
const YUNXIANG_STRIPE = '#5A3622';
const YUNXIANG_PINK = '#F4A5AE';
const YUNXIANG_GOLD = '#FBBF24';
const YUNXIANG_ORANGE = '#FB923C';

function pickYunxiangFur(): string {
  const r = Math.random();
  if (r < 0.5) return YUNXIANG_BROWN;
  if (r < 0.8) return YUNXIANG_CREAM;
  return YUNXIANG_STRIPE;
}

/** 芸香翻滚移动：脚底暖色滚地尘土 + 零星漂浮棕色猫毛。 */
export function emitYunxiangRollDust(x: number, y: number, dir: number): void {
  spawn({
    shape: 'mist',
    x: x - dir * rand(8, 20),
    y: y + rand(-4, 4),
    vx: -dir * rand(1.0, 2.6),
    vy: rand(-1.2, -0.3),
    gravity: -0.02,
    drag: 0.92,
    life: rand(12, 20),
    size0: rand(5, 9),
    size1: 1.5,
    color: YUNXIANG_CREAM,
    alpha: 0.45,
  });
  if (Math.random() < 0.45) {
    spawn({
      shape: 'fur',
      x: x + rand(-14, 14),
      y: y - rand(8, 28),
      vx: -dir * rand(0.8, 2.2) + rand(-0.6, 0.6),
      vy: rand(-2.2, -0.6),
      gravity: 0.05,
      drag: 0.96,
      life: rand(18, 30),
      size0: rand(4.5, 7.5),
      size1: 1.5,
      color: pickYunxiangFur(),
      alpha: 0.82,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 芸香 1~5A 纯冲刺：高速风压线 + 暖棕滚动猫毛。 */
export function emitYunxiangDashTrail(x: number, y: number, dir: number): void {
  for (let i = 0; i < 2; i++) {
    spawn({
      shape: 'streak',
      x: x - dir * rand(6, 22),
      y: y + rand(-18, 16),
      vx: -dir * rand(5.5, 9.5),
      vy: rand(-0.8, 0.8),
      gravity: 0,
      drag: 0.88,
      life: rand(8, 14),
      size0: rand(2.6, 4.4),
      size1: 0.4,
      color: i === 0 ? YUNXIANG_CREAM : YUNXIANG_GOLD,
      alpha: 0.78,
    });
  }
  spawn({
    shape: Math.random() < 0.25 ? 'paw' : 'fur',
    x: x + rand(-10, 10),
    y: y + rand(-14, 14),
    vx: -dir * rand(1.5, 4.0),
    vy: rand(-2.5, -0.4),
    gravity: 0.08,
    drag: 0.95,
    life: rand(14, 24),
    size0: rand(5.0, 8.0),
    size1: 1.5,
    color: Math.random() < 0.25 ? YUNXIANG_PINK : pickYunxiangFur(),
    alpha: 0.85,
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.28, 0.28),
  });
}

/** 芸香 50% 概率回能触发：金色光环 + 金星 + 粉肉垫欢呼爆发。 */
export function emitYunxiangEnergyProc(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 18,
    size0: 14,
    size1: 68,
    color: YUNXIANG_GOLD,
    alpha: 0.9,
    ringAspect: 0.75,
  });
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2 + rand(-0.15, 0.15);
    const spd = rand(3.2, 7.2);
    spawn({
      shape: i % 3 === 0 ? 'paw' : 'star5',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - 1.5,
      gravity: 0.12,
      drag: 0.93,
      life: rand(16, 26),
      size0: i % 3 === 0 ? rand(6.0, 8.5) : rand(4.5, 7.0),
      size1: 1,
      color: i % 3 === 0 ? YUNXIANG_PINK : YUNXIANG_GOLD,
      alpha: 0.95,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 芸香 1 技落地砸地：双层贴地冲击波 + 碎石 + 猫毛 + 粉肉垫四溅。 */
export function emitYunxiangSlamBurst(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 20,
    size0: 20,
    size1: 132,
    color: YUNXIANG_GOLD,
    alpha: 0.88,
    ringAspect: 0.42,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 16,
    size0: 14,
    size1: 86,
    color: YUNXIANG_BROWN,
    alpha: 0.82,
    ringAspect: 0.42,
  });
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2 + rand(-0.1, 0.1);
    const spd = rand(4.0, 9.5);
    spawn({
      shape: i % 4 === 0 ? 'paw' : i % 2 === 0 ? 'fur' : 'shard',
      x: x + rand(-12, 12),
      y: y + rand(-6, 6),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.45 - rand(2.5, 6.0),
      gravity: 0.28,
      drag: 0.94,
      life: rand(16, 28),
      size0: rand(5.0, 8.5),
      size1: 1.5,
      color: i % 4 === 0 ? YUNXIANG_PINK : i % 2 === 0 ? pickYunxiangFur() : YUNXIANG_CREAM,
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 芸香 2 技高速弹球光轨：初冲暖棕，撞墙增伤后升级为金橘烈焰光轨。 */
export function emitYunxiangRicochetTrail(
  x: number,
  y: number,
  vx: number,
  vy: number,
  bounced: boolean,
): void {
  for (let i = 0; i < 2; i++) {
    spawn({
      shape: 'streak',
      x: x + rand(-10, 10),
      y: y + rand(-10, 10),
      vx: -vx * 0.22 + rand(-1.5, 1.5),
      vy: -vy * 0.22 + rand(-1.5, 1.5),
      gravity: 0,
      drag: 0.86,
      life: rand(8, 13),
      size0: bounced ? rand(3.6, 5.8) : rand(2.4, 4.2),
      size1: 0.5,
      color: bounced ? (i === 0 ? YUNXIANG_GOLD : YUNXIANG_ORANGE) : YUNXIANG_CREAM,
      alpha: 0.86,
    });
  }
  if (Math.random() < 0.55) {
    spawn({
      shape: 'fur',
      x: x + rand(-12, 12),
      y: y + rand(-12, 12),
      vx: -vx * 0.14 + rand(-1.2, 1.2),
      vy: rand(-2.0, 0.5),
      gravity: 0.06,
      drag: 0.94,
      life: rand(12, 20),
      size0: rand(4.5, 7.0),
      size1: 1.2,
      color: bounced ? YUNXIANG_GOLD : pickYunxiangFur(),
      alpha: 0.82,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.32, 0.32),
    });
  }
}

/** 芸香 2/3 技撞墙星芒火花与猫毛飞溅。 */
export function emitYunxiangWallBounce(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 14,
    size0: 10,
    size1: 62,
    color: YUNXIANG_GOLD,
    alpha: 0.88,
    ringAspect: 0.85,
  });
  for (let i = 0; i < 10; i++) {
    const a = rand(0, Math.PI * 2);
    const spd = rand(3.5, 9.5);
    spawn({
      shape: i % 3 === 0 ? 'star' : i % 2 === 0 ? 'streak' : 'fur',
      x,
      y,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd,
      gravity: 0.12,
      drag: 0.9,
      life: rand(10, 20),
      size0: rand(4.0, 7.5),
      size1: 0.8,
      color: i % 3 === 0 ? YUNXIANG_GOLD : i % 2 === 0 ? YUNXIANG_ORANGE : pickYunxiangFur(),
      alpha: 0.92,
      rot: a,
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 芸香 3 技猫猫核爆分裂 / 复原爆闪：暖棕+金橘烟花 + 满天粉肉垫与猫毛。 */
export function emitYunxiangExplosion(x: number, y: number, big = true): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: big ? 24 : 16,
    size0: 16,
    size1: big ? 170 : 88,
    color: YUNXIANG_GOLD,
    alpha: 0.92,
    ringAspect: 0.72,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: big ? 20 : 14,
    size0: 12,
    size1: big ? 120 : 60,
    color: YUNXIANG_PINK,
    alpha: 0.82,
    ringAspect: 0.72,
  });
  const count = big ? 26 : 12;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + rand(-0.14, 0.14);
    const spd = big ? rand(4.5, 13.5) : rand(2.5, 7.5);
    spawn({
      shape: i % 4 === 0 ? 'paw' : i % 3 === 0 ? 'star5' : 'fur',
      x: x + rand(-8, 8),
      y: y + rand(-8, 8),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - rand(1.0, 3.5),
      gravity: 0.14,
      drag: 0.93,
      life: big ? rand(20, 34) : rand(14, 22),
      size0: i % 4 === 0 ? rand(7.0, 10.5) : rand(5.5, 9.0),
      size1: 1.5,
      color:
        i % 4 === 0
          ? YUNXIANG_PINK
          : i % 3 === 0
            ? YUNXIANG_GOLD
            : pickYunxiangFur(),
      alpha: 0.95,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.32, 0.32),
    });
  }
}

// ---------------------------------------------------------------------------
// 领域对抗（Domain Clash）高张力粒子：中央裂痕电弧、注能脉冲、败者结界碎裂
// ---------------------------------------------------------------------------

/** 领域对抗期间沿中央动态空间裂痕持续迸发的电弧火花与碎片 */
export function emitDomainClashRiftSparks(
  riftX: number,
  stageHeight: number,
  leftColor: string,
  rightColor: string,
): void {
  for (let i = 0; i < 6; i++) {
    const y = rand(90, stageHeight - 60);
    const side = i % 2 === 0 ? -1 : 1;
    spawn({
      shape: i % 3 === 0 ? 'shard' : i % 2 === 0 ? 'streak' : 'diamond',
      x: riftX + rand(-10, 10),
      y,
      vx: side * rand(3.5, 11.5),
      vy: rand(-4.2, 4.2),
      gravity: 0.04,
      drag: 0.92,
      life: rand(12, 22),
      size0: i % 3 === 0 ? rand(3.2, 6.2) : rand(2.2, 4.0),
      size1: 0.4,
      color: i === 0 ? '#FFFFFF' : side < 0 ? leftColor : rightColor,
      alpha: 0.92,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.35, 0.35),
    });
  }
}

/** 任一方在对抗中点按注能（+1）时，在裂痕中心炸出单向冲击波与飞散晶屑 */
export function emitDomainClashInjectPulse(
  riftX: number,
  y: number,
  color: string,
  dir: number,
): void {
  spawn({
    shape: 'ring',
    x: riftX,
    y,
    life: 16,
    size0: 14,
    size1: 145,
    color: '#FFFFFF',
    alpha: 0.92,
    ringAspect: 1.35,
  });
  spawn({
    shape: 'ring',
    x: riftX,
    y,
    life: 20,
    size0: 18,
    size1: 195,
    color,
    alpha: 0.85,
    ringAspect: 1.2,
  });
  for (let i = 0; i < 18; i++) {
    const spreadAng = rand(-1.05, 1.05);
    const spd = rand(6.5, 16.5);
    spawn({
      shape: i % 3 === 0 ? 'diamond' : i % 2 === 0 ? 'streak' : 'star',
      x: riftX + rand(-6, 6),
      y: y + rand(-140, 140),
      vx: dir * Math.cos(spreadAng) * spd,
      vy: Math.sin(spreadAng) * spd * 0.7,
      drag: 0.91,
      life: rand(14, 26),
      size0: rand(2.8, 5.8),
      size1: 0.4,
      color: i % 4 === 0 ? '#FFFFFF' : color,
      alpha: 0.95,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 领域对抗结算瞬间：败者结界轰然崩碎的满屏玻璃碎片与光爆（loserSide: 'left' | 'right' | 'both'） */
export function emitDomainClashShatter(
  riftX: number,
  stageWidth: number,
  stageHeight: number,
  loserColor: string,
  winnerColor: string,
  loserSide: 'left' | 'right' | 'both',
): void {
  spawn({
    shape: 'ring',
    x: riftX,
    y: stageHeight * 0.5,
    life: 24,
    size0: 24,
    size1: 360,
    color: '#FFFFFF',
    alpha: 0.96,
    ringAspect: 1.0,
  });
  spawn({
    shape: 'ring',
    x: riftX,
    y: stageHeight * 0.5,
    life: 28,
    size0: 36,
    size1: 460,
    color: winnerColor,
    alpha: 0.88,
    ringAspect: 0.92,
  });

  const count = loserSide === 'both' ? 68 : 54;
  for (let i = 0; i < count; i++) {
    const side =
      loserSide === 'both' ? (i % 2 === 0 ? -1 : 1) : loserSide === 'left' ? -1 : 1;
    const xMin = side < 0 ? 40 : Math.min(stageWidth - 60, riftX);
    const xMax = side < 0 ? Math.max(60, riftX) : stageWidth - 40;
    const px = rand(xMin, xMax);
    const py = rand(70, stageHeight - 50);
    spawn({
      shape: i % 3 === 0 ? 'diamond' : i % 2 === 0 ? 'shard' : 'streak',
      x: px,
      y: py,
      vx: side * rand(4.5, 16.0) + rand(-2.5, 2.5),
      vy: rand(-8.5, 4.5),
      gravity: 0.24,
      drag: 0.95,
      life: rand(24, 44),
      size0: rand(5.5, 12.5),
      size1: 1.2,
      color: i % 5 === 0 ? '#FFFFFF' : i % 4 === 0 ? winnerColor : loserColor,
      alpha: 0.94,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.42, 0.42),
    });
  }
}

// ============================================================
// 琴吹未月（weiyue）专属黑影流体粒子发射器
// ============================================================
const WEIYUE_INK = '#14121B';
const WEIYUE_DEEP = '#241B35';
const WEIYUE_VIOLET = '#7C3AED';
const WEIYUE_GLOW = '#9D6BF0';
const WEIYUE_LILAC = '#DDD6FE';
const WEIYUE_PALETTE = [WEIYUE_INK, WEIYUE_INK, WEIYUE_DEEP, WEIYUE_VIOLET, WEIYUE_GLOW];
const pickWeiyue = (): string => WEIYUE_PALETTE[(Math.random() * WEIYUE_PALETTE.length) | 0];

/** 1A 身后黑影雾气涌出 / 飞行拖尾 / 影法杖追踪尾焰 */
export function emitWeiyueShadowMist(
  x: number,
  y: number,
  facing: number,
  isHoming = false,
  count = 5,
): void {
  for (let i = 0; i < count; i++) {
    spawn({
      shape: i % 3 === 0 ? 'mist' : i % 2 === 0 ? 'dot' : 'streak',
      x: x + rand(-10, 10),
      y: y + rand(-10, 10),
      vx: -facing * rand(0.6, 2.8) + rand(-0.8, 0.8),
      vy: rand(-1.2, 0.8),
      gravity: -0.02,
      drag: 0.93,
      life: rand(14, 26),
      size0: i % 3 === 0 ? rand(9, 16) : rand(3, 6.5),
      size1: i % 3 === 0 ? 2 : 0.4,
      color: isHoming && i % 2 === 0 ? WEIYUE_GLOW : pickWeiyue(),
      alpha: isHoming ? 0.88 : 0.76,
    });
  }
}

/** 2A 黑影剑气挥斩墨迹与紫芒尾迹 */
export function emitWeiyueBladeTrail(
  x: number,
  y: number,
  facing: number,
  isHoming = false,
): void {
  for (let i = 0; i < 4; i++) {
    spawn({
      shape: i === 0 ? 'streak' : i === 1 ? 'mist' : 'shard',
      x: x + rand(-8, 8),
      y: y + rand(-16, 16),
      vx: -facing * rand(2.0, 5.2),
      vy: rand(-1.4, 1.4),
      gravity: 0.04,
      drag: 0.92,
      life: rand(12, 22),
      size0: i === 1 ? rand(10, 15) : rand(3.5, 7),
      size1: 0.6,
      color: isHoming && i % 2 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.85,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 3A 上方黑影斜坠砸地溅射 */
export function emitWeiyueSkyDrop(x: number, y: number, facing: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 20,
    size0: 88,
    size1: 12,
    color: WEIYUE_GLOW,
    alpha: 0.85,
    ringAspect: 0.36,
  });
  for (let i = 0; i < 18; i++) {
    const a = rand(0, Math.PI * 2);
    const spd = rand(2.4, 8.6);
    spawn({
      shape: i % 3 === 0 ? 'mist' : i % 2 === 0 ? 'shard' : 'streak',
      x: x + rand(-16, 16) - facing * rand(0, 14),
      y: y - rand(0, 32),
      vx: Math.cos(a) * spd,
      vy: -rand(2.0, 7.2),
      gravity: 0.28,
      drag: 0.94,
      life: rand(16, 30),
      size0: i % 3 === 0 ? rand(10, 16) : rand(4, 8),
      size1: 1,
      color: i % 4 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.3, 0.3),
    });
  }
}

/** 5A 中心黑影巨浪扩散爆发 */
export function emitWeiyueWaveBurst(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 24,
    size0: 195,
    size1: 18,
    color: WEIYUE_VIOLET,
    alpha: 0.92,
    ringAspect: 0.42,
  });
  spawn({
    shape: 'ring',
    x,
    y,
    life: 18,
    size0: 145,
    size1: 10,
    color: WEIYUE_LILAC,
    alpha: 0.75,
    ringAspect: 0.42,
  });
  for (let i = 0; i < 32; i++) {
    const a = (i / 32) * Math.PI * 2 + rand(-0.08, 0.08);
    const spd = rand(5.0, 12.5);
    spawn({
      shape: i % 3 === 0 ? 'mist' : i % 2 === 0 ? 'streak' : 'shard',
      x: x + Math.cos(a) * 18,
      y: y + Math.sin(a) * 8,
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd * 0.42 - rand(0.6, 2.8),
      gravity: 0.08,
      drag: 0.93,
      life: rand(18, 32),
      size0: i % 3 === 0 ? rand(12, 20) : rand(4.5, 9),
      size1: 1.2,
      color: i % 5 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.92,
      rot: a,
      spin: rand(-0.22, 0.22),
    });
  }
}

/** 技能 1 影法杖凝聚与周身暗月飘尘 */
export function emitWeiyueStaffAura(x: number, y: number, burst = false): void {
  if (burst) {
    spawn({
      shape: 'ring',
      x,
      y,
      life: 22,
      size0: 78,
      size1: 10,
      color: WEIYUE_GLOW,
      alpha: 0.9,
      ringAspect: 0.92,
    });
  }
  const n = burst ? 20 : 2;
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2);
    const spd = burst ? rand(2.2, 6.8) : rand(0.3, 1.2);
    spawn({
      shape: i % 3 === 0 ? 'diamond' : i % 2 === 0 ? 'mist' : 'dot',
      x: x + rand(-18, 18),
      y: y + rand(-24, 18),
      vx: Math.cos(a) * spd,
      vy: Math.sin(a) * spd - (burst ? 1.2 : 0.9),
      gravity: -0.02,
      drag: 0.94,
      life: burst ? rand(18, 30) : rand(14, 24),
      size0: i % 3 === 0 ? rand(4, 7.5) : rand(5, 11),
      size1: 0.6,
      color: i % 2 === 0 ? WEIYUE_GLOW : WEIYUE_INK,
      alpha: 0.85,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.18, 0.18),
    });
  }
}

/** 技能 2 影刺十字 X 形穿刺爆发 */
export function emitWeiyueCrossPierce(x: number, y: number): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 22,
    size0: 112,
    size1: 14,
    color: WEIYUE_GLOW,
    alpha: 0.92,
    ringAspect: 0.44,
  });
  for (let i = 0; i < 28; i++) {
    const diag = i % 2 === 0 ? 1 : -1;
    const spd = rand(4.5, 11.5);
    spawn({
      shape: i % 3 === 0 ? 'shard' : i % 2 === 0 ? 'streak' : 'mist',
      x: x + rand(-22, 22),
      y: y - rand(8, 72),
      vx: diag * spd * rand(0.65, 1.05),
      vy: -spd * rand(0.55, 0.95),
      gravity: 0.18,
      drag: 0.94,
      life: rand(18, 32),
      size0: i % 3 === 0 ? rand(6, 11) : rand(4, 9),
      size1: 0.8,
      color: i % 5 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.94,
      rot: diag * 0.78,
      spin: rand(-0.2, 0.2),
    });
  }
}

/** 技能 3 螺旋黑影池蔓延气泡 + 终结冲天爆裂 */
export function emitWeiyueSpiralPool(
  x: number,
  y: number,
  rx: number,
  ry: number,
  progress: number,
): void {
  const count = progress > 0.75 ? 4 : 2;
  for (let i = 0; i < count; i++) {
    const angle = progress * Math.PI * 10 + i * 2.1 + rand(-0.3, 0.3);
    const r = Math.sqrt(rand(0.15, 1.0));
    const px = x + Math.cos(angle) * rx * r;
    const py = y + Math.sin(angle) * ry * r;
    spawn({
      shape: i % 2 === 0 ? 'mist' : 'dot',
      x: px,
      y: py,
      vx: rand(-0.6, 0.6),
      vy: -rand(1.2, 3.4),
      gravity: -0.04,
      drag: 0.95,
      life: rand(14, 24),
      size0: i % 2 === 0 ? rand(8, 15) : rand(3, 6),
      size1: 0.8,
      color: i % 2 === 0 ? WEIYUE_INK : WEIYUE_GLOW,
      alpha: 0.84,
    });
  }
}

export function emitWeiyueSpiralErupt(x: number, y: number, rx = 240, ry = 110): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 28,
    size0: rx * 1.15,
    size1: 24,
    color: WEIYUE_GLOW,
    alpha: 0.94,
    ringAspect: 0.44,
  });
  for (let i = 0; i < 44; i++) {
    const a = rand(0, Math.PI * 2);
    const r = Math.sqrt(rand(0.05, 1.0));
    const px = x + Math.cos(a) * rx * r;
    const py = y + Math.sin(a) * ry * r;
    spawn({
      shape: i % 3 === 0 ? 'streak' : i % 2 === 0 ? 'shard' : 'mist',
      x: px,
      y: py,
      vx: Math.cos(a) * rand(0.8, 3.2),
      vy: -rand(9.5, 20.5),
      gravity: 0.22,
      drag: 0.96,
      life: rand(22, 38),
      size0: i % 3 === 0 ? rand(5, 10) : rand(9, 17),
      size1: 1.2,
      color: i % 5 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.95,
      rot: -Math.PI * 0.5,
      spin: rand(-0.18, 0.18),
    });
  }
}

/** 领域触手穿刺/拍击碎墨爆发 */
export function emitWeiyueTentacleStrike(x: number, y: number, isSlap: boolean): void {
  spawn({
    shape: 'ring',
    x,
    y,
    life: 20,
    size0: isSlap ? 105 : 84,
    size1: 12,
    color: isSlap ? WEIYUE_VIOLET : WEIYUE_GLOW,
    alpha: 0.88,
    ringAspect: 0.42,
  });
  for (let i = 0; i < 20; i++) {
    const a = rand(0, Math.PI * 2);
    spawn({
      shape: i % 3 === 0 ? 'mist' : i % 2 === 0 ? 'streak' : 'shard',
      x: x + rand(-24, 24),
      y: y - rand(4, 48),
      vx: isSlap ? rand(-10.5, 10.5) : Math.cos(a) * rand(2.2, 6.2),
      vy: isSlap ? -rand(1.5, 5.5) : -rand(5.5, 13.5),
      gravity: 0.24,
      drag: 0.94,
      life: rand(16, 28),
      size0: i % 3 === 0 ? rand(10, 16) : rand(4, 8.5),
      size1: 0.8,
      color: i % 4 === 0 ? WEIYUE_LILAC : pickWeiyue(),
      alpha: 0.9,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.25, 0.25),
    });
  }
}

/** 影蚀 debuff 目标周身缠绕暗紫影蚀碎雾 */
export function emitWeiyueCorrodeAura(x: number, y: number): void {
  spawn({
    shape: Math.random() < 0.5 ? 'mist' : 'diamond',
    x: x + rand(-24, 24),
    y: y - rand(14, 92),
    vx: rand(-0.6, 0.6),
    vy: -rand(0.5, 1.4),
    gravity: -0.01,
    drag: 0.95,
    life: rand(16, 26),
    size0: rand(4.5, 9),
    size1: 0.8,
    color: Math.random() < 0.55 ? WEIYUE_GLOW : WEIYUE_INK,
    alpha: 0.78,
    rot: rand(0, Math.PI * 2),
    spin: rand(-0.15, 0.15),
  });
}

/** 深影蚀月领域环境飘尘与冷月碎影 */
export function emitWeiyueDomainAmbient(stageWidth: number, stageHeight: number): void {
  for (let i = 0; i < 2; i++) {
    spawn({
      shape: i === 0 ? 'mist' : 'diamond',
      x: rand(40, stageWidth - 40),
      y: rand(120, stageHeight - 40),
      vx: rand(-0.7, 0.7),
      vy: -rand(0.6, 1.8),
      gravity: -0.01,
      drag: 0.98,
      life: rand(30, 54),
      size0: i === 0 ? rand(12, 22) : rand(3, 5.5),
      size1: 1,
      color: i === 0 ? WEIYUE_INK : WEIYUE_GLOW,
      alpha: i === 0 ? 0.32 : 0.65,
      rot: rand(0, Math.PI * 2),
      spin: rand(-0.08, 0.08),
    });
  }
}
