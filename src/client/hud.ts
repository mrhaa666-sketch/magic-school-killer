import { BUFF_REGISTRY } from '../shared/buffs';
import {
  FPS,
  STAGE_HEIGHT,
  STAGE_WIDTH,
} from '../shared/constants';
import { getDifficultyProfile } from '../shared/pve/difficulty';
import type { Fighter, GameState } from '../shared/types';

export function drawHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  _hideBottomPanels = true,
): void {
  const [f0, f1] = state.fighters;

  drawTopBars(ctx, f0, true, state);
  drawTopBars(ctx, f1, false, state);

  // 正中手游盾牌式倒计时牌（PVP 倒计时 / PVE 计时）
  ctx.save();
  const cx = STAGE_WIDTH / 2;
  ctx.beginPath();
  ctx.moveTo(cx - 52, 14);
  ctx.lineTo(cx + 52, 14);
  ctx.lineTo(cx + 42, 68);
  ctx.lineTo(cx, 78);
  ctx.lineTo(cx - 42, 68);
  ctx.closePath();
  const timerGrad = ctx.createLinearGradient(cx, 14, cx, 78);
  timerGrad.addColorStop(0, 'rgba(15, 23, 42, 0.92)');
  timerGrad.addColorStop(1, 'rgba(30, 41, 59, 0.88)');
  ctx.fillStyle = timerGrad;
  ctx.fill();
  ctx.strokeStyle = state.matchRule === 'pve' ? '#c084fc' : '#facc15';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  ctx.textAlign = 'center';
  if (state.matchRule === 'pve') {
    const totalSec = Math.floor(state.elapsedFrames / FPS);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    const diff = getDifficultyProfile(state.difficulty);
    ctx.fillStyle = diff.color;
    ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
    ctx.fillText(diff.name, cx, 31);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 22px "Segoe UI", sans-serif';
    ctx.fillText(`${mm}:${ss}`, cx, 57);
  } else {
    const seconds = Math.ceil(state.roundTimerFrames / FPS);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 9px "Segoe UI", sans-serif';
    ctx.fillText('TIME', cx, 28);
    ctx.fillStyle = seconds <= 10 ? '#f87171' : '#fef08a';
    ctx.font = '900 30px "Segoe UI", sans-serif';
    ctx.fillText(String(seconds).padStart(2, '0'), cx, 60);
  }
  ctx.restore();

  if (f0.comboCount >= 2) {
    drawComboCounter(ctx, f0.comboCount, 128, 210, '#38bdf8');
  }
  if (f1.comboCount >= 2) {
    drawComboCounter(ctx, f1.comboCount, STAGE_WIDTH - 128, 210, '#fb7185');
  }

  if (state.domainClash) {
    drawDomainClashHud(ctx, state);
  }

  if (state.winner !== null) {
    drawWinnerOverlay(ctx, state);
  }
}

function drawSkewedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  skew: number,
): void {
  ctx.beginPath();
  ctx.moveTo(x + skew, y);
  ctx.lineTo(x + w + skew, y);
  ctx.lineTo(x + w, y + h);
  ctx.lineTo(x, y + h);
  ctx.closePath();
}

function drawTopBars(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  isLeft: boolean,
  state: GameState,
): void {
  const avatarR = 30;
  const avatarCx = isLeft ? 50 : STAGE_WIDTH - 50;
  const avatarCy = 48;

  const barW = 456;
  const barH = 22;
  const x = isLeft ? 90 : STAGE_WIDTH - 90 - barW;
  const y = 26;
  const skew = isLeft ? -10 : 10;
  const hpRatio = Math.max(0, f.hp / f.maxHp);

  ctx.save();

  // 0. 圆形手游角色头像徽章
  ctx.save();
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR + 4, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle =
    f.domainFrames > 0
      ? '#f4b6c2'
      : f.weakenedFrames > 0
        ? '#fb7185'
        : isLeft
          ? '#38bdf8'
          : '#fb7185';
  ctx.stroke();

  const avGrad = ctx.createRadialGradient(
    avatarCx - 8,
    avatarCy - 10,
    4,
    avatarCx,
    avatarCy,
    avatarR,
  );
  avGrad.addColorStop(0, f.config.accentColor);
  avGrad.addColorStop(1, f.config.primaryColor);
  ctx.beginPath();
  ctx.arc(avatarCx, avatarCy, avatarR, 0, Math.PI * 2);
  ctx.fillStyle = avGrad;
  ctx.fill();

  // 头像内角色名首字/简称
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 22px "Microsoft YaHei", sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const glyph = f.config.name.slice(-1);
  ctx.fillText(glyph, avatarCx, avatarCy + 1);
  // 1P/2P 角标
  ctx.fillStyle = isLeft ? '#0284c7' : '#e11d48';
  ctx.beginPath();
  ctx.roundRect(avatarCx - 16, avatarCy + 19, 32, 15, 7);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 10px "Segoe UI", sans-serif';
  ctx.fillText(isLeft ? '1P' : '2P', avatarCx, avatarCy + 27);
  ctx.restore();

  // 名称 + 血量数值
  ctx.fillStyle = f.isBoss && f.bossPhase === 2 ? '#fda4af' : '#f8fafc';
  ctx.font = 'bold 14px "Microsoft YaHei", sans-serif';
  ctx.textAlign = isLeft ? 'left' : 'right';
  const bossTag = f.isBoss ? (f.bossPhase === 2 ? '[BOSS·狂暴] ' : '[BOSS] ') : '';
  ctx.fillText(`${bossTag}${f.config.name}`, isLeft ? x : x + barW, y - 7);

  ctx.fillStyle = '#cbd5e1';
  ctx.font = 'bold 12px monospace';
  ctx.textAlign = isLeft ? 'right' : 'left';
  ctx.fillText(`${f.hp} / ${f.maxHp}`, isLeft ? x + barW - 4 : x + 4, y - 7);

  // 1. 斜切动漫血条
  drawSkewedRect(ctx, x, y, barW, barH, skew);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
  ctx.fill();

  const fillW = barW * hpRatio;
  const fillX = isLeft ? x : x + (barW - fillW);
  if (fillW > 1) {
    ctx.save();
    drawSkewedRect(ctx, x + 2, y + 2, barW - 4, barH - 4, skew * 0.85);
    ctx.clip();
    const grad = ctx.createLinearGradient(x, y, x + barW, y);
    if (hpRatio < 0.25) {
      grad.addColorStop(0, '#ef4444');
      grad.addColorStop(1, '#f97316');
    } else if (isLeft) {
      grad.addColorStop(0, '#10b981');
      grad.addColorStop(1, '#a3e635');
    } else {
      grad.addColorStop(0, '#fb7185');
      grad.addColorStop(1, '#f59e0b');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(fillX, y + 2, fillW, barH - 4);
    // 顶部玻璃高光
    ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(fillX, y + 2, fillW, 6);
    ctx.restore();
  }

  drawSkewedRect(ctx, x, y, barW, barH, skew);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // 2. 分格能量豆条 (12 格奥义豆风格 + 琴吹未夜 3 格青绿额外能量豆)
  const enY = y + barH + 7;
  const slots = f.maxEnergy; // 12
  const bonusSlots = f.maxBonusEnergy; // 默认 0，未夜 3
  const segW = 20;
  const segGap = 3;
  const totalEnW = slots * (segW + segGap) - segGap;
  const enStartX = isLeft ? x + 2 : x + barW - totalEnW - 2;

  for (let i = 0; i < slots; i++) {
    const idx = isLeft ? i : slots - 1 - i;
    const sx = enStartX + i * (segW + segGap);
    const fillFrac = Math.max(0, Math.min(1, f.energy - idx));
    drawSkewedRect(ctx, sx, enY, segW, 10, skew * 0.4);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
    ctx.fill();
    if (fillFrac > 0) {
      ctx.save();
      drawSkewedRect(ctx, sx, enY, segW, 10, skew * 0.4);
      ctx.clip();
      ctx.fillStyle = f.energy >= 8 ? '#facc15' : f.energy >= 4 ? '#fb923c' : '#38bdf8';
      ctx.fillRect(isLeft ? sx - 4 : sx + segW * (1 - fillFrac) - 4, enY, segW * fillFrac + 6, 10);
      ctx.restore();
    }
    drawSkewedRect(ctx, sx, enY, segW, 10, skew * 0.4);
    ctx.strokeStyle = fillFrac >= 1 ? 'rgba(255,255,255,0.65)' : 'rgba(148,163,184,0.35)';
    ctx.lineWidth = 1;
    ctx.stroke();
  }

  // 额外能量豆（紧接在 12 格能量条末端，青绿色高亮）
  let energyNumX = isLeft ? enStartX + totalEnW + 8 : enStartX - 8;
  if (bonusSlots > 0) {
    const bSegW = 16;
    const bGap = 3;
    const bGroupGap = 7;
    const bTotalW = bonusSlots * (bSegW + bGap) - bGap;
    const bStartX = isLeft
      ? enStartX + totalEnW + bGroupGap
      : enStartX - bGroupGap - bTotalW;

    for (let i = 0; i < bonusSlots; i++) {
      const idx = isLeft ? i : bonusSlots - 1 - i;
      const sx = bStartX + i * (bSegW + bGap);
      const fillFrac = Math.max(0, Math.min(1, f.bonusEnergy - idx));
      drawSkewedRect(ctx, sx, enY, bSegW, 10, skew * 0.4);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.86)';
      ctx.fill();
      if (fillFrac > 0) {
        ctx.save();
        drawSkewedRect(ctx, sx, enY, bSegW, 10, skew * 0.4);
        ctx.clip();
        ctx.fillStyle = '#9BB89F';
        ctx.fillRect(
          isLeft ? sx - 4 : sx + bSegW * (1 - fillFrac) - 4,
          enY,
          bSegW * fillFrac + 6,
          10,
        );
        ctx.restore();
      }
      drawSkewedRect(ctx, sx, enY, bSegW, 10, skew * 0.4);
      ctx.strokeStyle = fillFrac >= 1 ? '#d1fae5' : 'rgba(155, 184, 159, 0.5)';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }
    energyNumX = isLeft ? bStartX + bTotalW + 8 : bStartX - 8;
  }

  ctx.fillStyle = '#fef08a';
  ctx.font = 'bold 11px monospace';
  ctx.textAlign = isLeft ? 'left' : 'right';
  const energyText =
    bonusSlots > 0 && f.bonusEnergy > 0
      ? `${f.energy.toFixed(1)}+${Math.floor(f.bonusEnergy)}`
      : `${f.energy.toFixed(1)}`;
  ctx.fillText(energyText, energyNumX, enY + 9);

  // 3. 紧凑护盾条 + 专属状态胶囊（领域 / 虚弱 / 音剑形态 / 无格挡提示）
  const gY = enY + 15;
  const gW = 165;
  const gH = 7;
  const gX = isLeft ? x + 2 : x + barW - gW - 2;
  const isNoGuard = Boolean(f.config.cannotGuard) || f.maxGuardGauge <= 0;
  const gRatio = isNoGuard ? 0 : Math.max(0, f.guardGauge / f.maxGuardGauge);

  ctx.fillStyle = isNoGuard ? 'rgba(69, 43, 30, 0.72)' : 'rgba(15, 23, 42, 0.85)';
  ctx.beginPath();
  ctx.roundRect(gX, gY, gW, gH, 4);
  ctx.fill();
  if (!isNoGuard) {
    ctx.fillStyle =
      f.guardCooldownFrames > 0 ? '#ef4444' : gRatio < 0.3 ? '#f97316' : '#60a5fa';
    const gFillW = gW * gRatio;
    ctx.beginPath();
    ctx.roundRect(isLeft ? gX : gX + (gW - gFillW), gY, gFillW, gH, 4);
    ctx.fill();
  }

  ctx.fillStyle = isNoGuard ? '#f4a5ae' : f.guardCooldownFrames > 0 ? '#fca5a5' : '#bae6fd';
  ctx.font = 'bold 10px "Microsoft YaHei", sans-serif';
  ctx.textAlign = isLeft ? 'left' : 'right';
  const guardLabel = isNoGuard
    ? '无格挡'
    : f.guardCooldownFrames > 0
      ? `破防 ${(f.guardCooldownFrames / FPS).toFixed(1)}s`
      : `盾 ${Math.round(f.guardGauge)}/${f.maxGuardGauge}`;
  ctx.fillText(guardLabel, isLeft ? gX + gW + 8 : gX - 8, gY + 7);

  // 状态胶囊标签（替身状态 / 领域 / 失爪虚弱 / 音剑形态 / 未夜正反手与 M45A1 弹匣）
  const pills: Array<{ text: string; color: string; width: number }> = [];
  if (!f.isBoss) {
    if (f.substitutionCooldownFrames > 0) {
      pills.push({
        text: `替身 ${(f.substitutionCooldownFrames / FPS).toFixed(1)}s`,
        color: '#94a3b8',
        width: 78,
      });
    } else {
      pills.push({
        text: '替身 就绪',
        color: '#38bdf8',
        width: 74,
      });
    }
  }
  if (f.formFrames > 0) {
    pills.push({ text: `音剑 ${(f.formFrames / FPS).toFixed(1)}s`, color: '#c4b5fd', width: 106 });
  } else if (f.domainFrames > 0 && f.config.domainSkill) {
    const kind = f.config.domainSkill.kind;
    const label =
      kind === 'spatial_rift' ? '千系领域' : kind === 'star_nebula' ? '星云领域' : '猫野领域';
    const color =
      kind === 'spatial_rift' ? '#A78BFA' : kind === 'star_nebula' ? '#F472B6' : '#f4b6c2';
    pills.push({
      text: `${label} ${(f.domainFrames / FPS).toFixed(1)}s`,
      color,
      width: 118,
    });
  } else if (f.weakenedFrames > 0) {
    const weakLabel = f.config.id === 'chen' ? '失爪虚弱' : '领域虚弱';
    pills.push({ text: `${weakLabel} ${(f.weakenedFrames / FPS).toFixed(1)}s`, color: '#fb7185', width: 118 });
  } else if (f.config.domainSkill) {
    if (f.domainCooldownFrames > 0) {
      pills.push({
        text: `领域CD ${(f.domainCooldownFrames / FPS).toFixed(1)}s`,
        color: '#94a3b8',
        width: 106,
      });
    } else {
      const kind = f.config.domainSkill.kind;
      const readyColor =
        kind === 'spatial_rift' ? '#7DD3FC' : kind === 'star_nebula' ? '#FDE047' : '#fbcfe8';
      pills.push({
        text: '领域 就绪',
        color: readyColor,
        width: 82,
      });
    }
  }

  if (f.config.stanceMoves) {
    pills.push({
      text: f.stance === 'forward' ? '正手·重刃' : '反手·疾刃',
      color: f.stance === 'forward' ? '#e2e8f0' : '#9BB89F',
      width: 78,
    });
  }
  if (f.ammoCount > 0) {
    pills.push({
      text: `弹匣 ${f.ammoCount}/${f.maxAmmoCount}`,
      color: '#C2A679',
      width: 82,
    });
  }
  if (f.vineArmorStacks > 0) {
    pills.push({
      text: `树藤护甲 ×${f.vineArmorStacks}`,
      color: '#A3D977',
      width: 90,
    });
  }
  const ancientTree = state.summons.find((s) => s.owner === f.id && s.kind === 'ancient_tree');
  if (ancientTree) {
    pills.push({
      text: `万叶古树 ${(ancientTree.life / FPS).toFixed(1)}s`,
      color: '#E5C158',
      width: 112,
    });
  } else if (f.parryActiveFrames > 0) {
    pills.push({
      text: `招架 ${(f.parryActiveFrames / FPS).toFixed(1)}s`,
      color: '#9BB89F',
      width: 82,
    });
  }

  if (pills.length > 0) {
    let cursorX = isLeft ? x + barW : x;
    for (const pill of pills) {
      const px = isLeft ? cursorX - pill.width : cursorX;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.88)';
      ctx.strokeStyle = pill.color;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(px, gY - 5, pill.width, 18, 9);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = pill.color;
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(pill.text, px + pill.width / 2, gY + 8);
      cursorX = isLeft ? px - 6 : px + pill.width + 6;
    }
  }

  // PVE Boss 韧性破防条（取代旧黄保条）
  if (f.isBoss && f.maxToughness > 0) {
    const tW = 150;
    const tX = isLeft ? gX + gW + 96 : gX - 96 - tW;
    const isStaggered = f.staggerFrames > 0;
    const tRatio = isStaggered
      ? f.staggerFrames / 180
      : Math.max(0, f.toughness / f.maxToughness);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
    ctx.fillRect(tX, gY, tW, 10);
    ctx.fillStyle = isStaggered ? '#f43f5e' : '#facc15';
    ctx.fillRect(tX, gY, tW * tRatio, 10);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
    ctx.strokeRect(tX, gY, tW, 10);
    ctx.fillStyle = isStaggered ? '#fda4af' : '#fef08a';
    ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
    ctx.textAlign = isLeft ? 'left' : 'right';
    ctx.fillText(
      isStaggered ? `破防虚弱 ${(f.staggerFrames / FPS).toFixed(1)}s` : `韧性 ${Math.round(f.toughness)}`,
      isLeft ? tX : tX + tW,
      gY + 23,
    );
  }

  // 4. Buff / Debuff 状态栏（带层数角标与剩余时长进度条）
  if (f.buffs.length > 0) {
    const buffY = gY + 16;
    const chipW = 74;
    const chipH = 22;
    const gap = 8;

    f.buffs.forEach((inst, idx) => {
      const def = BUFF_REGISTRY[inst.id];
      const cx = isLeft
        ? x + idx * (chipW + gap)
        : x + barW - chipW - idx * (chipW + gap);
      const ratio = Math.max(0, inst.remainingFrames / Math.max(1, inst.maxDurationFrames));

      ctx.fillStyle =
        def.kind === 'buff' ? 'rgba(15, 23, 42, 0.86)' : 'rgba(69, 10, 26, 0.88)';
      ctx.strokeStyle = def.color;
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.roundRect(cx, buffY, chipW, chipH, 6);
      ctx.fill();
      ctx.stroke();

      // 底部剩余时长进度条
      ctx.fillStyle = def.color;
      ctx.fillRect(cx + 3, buffY + chipH - 4, (chipW - 6) * ratio, 2.5);

      // Buff 简称 + 层数
      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 11px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(def.shortLabel, cx + 6, buffY + 14);

      ctx.fillStyle = '#fde047';
      ctx.font = '900 11px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(`×${inst.stacks}`, cx + chipW - 6, buffY + 14);
    });
  }

  ctx.restore();
}

function drawComboCounter(
  ctx: CanvasRenderingContext2D,
  count: number,
  x: number,
  y: number,
  color: string,
): void {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.font = 'italic 900 44px "Segoe UI", sans-serif';
  ctx.lineWidth = 6;
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.85)';
  ctx.strokeText(`${count}`, x, y);
  ctx.fillStyle = color;
  ctx.fillText(`${count}`, x, y);

  ctx.font = 'italic 800 16px "Segoe UI", sans-serif';
  ctx.strokeText('HITS!', x, y + 20);
  ctx.fillStyle = '#fef08a';
  ctx.fillText('HITS!', x, y + 20);
  ctx.restore();
}

function drawDomainClashHud(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  const clash = state.domainClash;
  if (!clash) return;
  const [f0, f1] = state.fighters;
  const cx = STAGE_WIDTH / 2;
  const barW = 480;
  const barH = 22;
  const barX = cx - barW / 2;
  const barY = 104;

  const getThemeColor = (f: Fighter): string => {
    const kind = f.config.domainSkill?.kind;
    if (kind === 'spatial_rift') return '#A78BFA';
    if (kind === 'star_nebula') return '#F472B6';
    return '#F4B6C2';
  };
  const leftColor = getThemeColor(f0);
  const rightColor = getThemeColor(f1);

  ctx.save();
  // 1. 顶部居中标题 + 倒计时
  ctx.textAlign = 'center';
  ctx.font = '900 18px "Microsoft YaHei", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10, 14, 28, 0.9)';
  const headline =
    clash.phase === 'resolving'
      ? clash.winner === 'draw'
        ? '结界同碎!'
        : `${state.fighters[clash.winner!].config.name} 领域压制!`
      : `领域对抗  ${(clash.remainingFrames / FPS).toFixed(1)}s`;
  ctx.strokeText(headline, cx, barY - 12);
  ctx.fillStyle = clash.phase === 'resolving' ? '#FDE047' : '#FFFFFF';
  ctx.fillText(headline, cx, barY - 12);

  // 2. 双色拔河进度条
  const splitRatio = Math.max(0.08, Math.min(0.92, 0.5 + clash.balance * 0.42));
  const splitX = barX + barW * splitRatio;

  ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
  ctx.beginPath();
  ctx.roundRect(barX - 3, barY - 3, barW + 6, barH + 6, 11);
  ctx.fill();

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 8);
  ctx.clip();

  ctx.fillStyle = leftColor;
  ctx.fillRect(barX, barY, splitX - barX, barH);
  ctx.fillStyle = rightColor;
  ctx.fillRect(splitX, barY, barX + barW - splitX, barH);

  // 顶部玻璃高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.fillRect(barX, barY, barW, 6);
  ctx.restore();

  // 外框与中央白色拉锯分界标
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(barX, barY, barW, barH, 8);
  ctx.stroke();

  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(splitX, barY - 6);
  ctx.lineTo(splitX + 6, barY + barH / 2);
  ctx.lineTo(splitX, barY + barH + 6);
  ctx.lineTo(splitX - 6, barY + barH / 2);
  ctx.closePath();
  ctx.fill();

  // 3. 左右投入能量数字（简洁直观）
  ctx.font = '900 20px "Segoe UI", sans-serif';
  ctx.lineWidth = 4;
  ctx.strokeStyle = 'rgba(10, 14, 28, 0.92)';
  ctx.textAlign = 'right';
  ctx.strokeText(`${clash.spentEnergy[0]}能`, barX - 14, barY + 18);
  ctx.fillStyle = leftColor;
  ctx.fillText(`${clash.spentEnergy[0]}能`, barX - 14, barY + 18);

  ctx.textAlign = 'left';
  ctx.strokeText(`${clash.spentEnergy[1]}能`, barX + barW + 14, barY + 18);
  ctx.fillStyle = rightColor;
  ctx.fillText(`${clash.spentEnergy[1]}能`, barX + barW + 14, barY + 18);

  // 4. 极简操作闪烁提示（仅对抗窗口内显示）
  if (clash.phase === 'active') {
    const pulse = 0.65 + 0.35 * Math.sin(state.frame * 0.38);
    ctx.globalAlpha = pulse;
    ctx.textAlign = 'center';
    ctx.font = 'bold 13px "Microsoft YaHei", sans-serif';
    ctx.strokeText('连按领域键注能（1能/次）', cx, barY + barH + 22);
    ctx.fillStyle = '#FEF08A';
    ctx.fillText('连按领域键注能（1能/次）', cx, barY + barH + 22);
  }
  ctx.restore();
}

function drawWinnerOverlay(
  ctx: CanvasRenderingContext2D,
  state: GameState,
): void {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 14, 24, 0.62)';
  ctx.fillRect(0, STAGE_HEIGHT / 2 - 74, STAGE_WIDTH, 148);

  const title =
    state.winner === 'draw'
      ? 'TIME OVER · 平局'
      : `K.O. · ${state.fighters[state.winner!].config.name} 获胜!`;

  ctx.textAlign = 'center';
  ctx.font = 'italic 900 46px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#fde047';
  ctx.fillText(title, STAGE_WIDTH / 2, STAGE_HEIGHT / 2 + 4);

  ctx.font = '18px "Microsoft YaHei", sans-serif';
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('按 R 键或点击右上角「重置对局」再来一局', STAGE_WIDTH / 2, STAGE_HEIGHT / 2 + 46);
  ctx.restore();
}
