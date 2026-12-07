import type { GameState } from '../shared/types';

/**
 * 零外部音频依赖的 Web Audio 格斗打击音效合成器
 * 纯状态事件驱动：通过检测 state.effects 新增 ID 与 winner 变化自动触发，
 * 本地人机对战与 WebSocket 在线对战均可自动播放。
 */
export class SoundEngine {
  private ctx: AudioContext | null = null;
  private muted = false;
  private lastSeenEffectId = 0;
  private lastDashSoundAt = 0;
  private lastWinner: GameState['winner'] = null;

  public isMuted(): boolean {
    return this.muted;
  }

  public setMuted(flag: boolean): void {
    this.muted = flag;
  }

  public toggleMute(): boolean {
    this.muted = !this.muted;
    return this.muted;
  }

  public resetTracking(state: GameState): void {
    this.lastSeenEffectId = state.nextEntityId - 1;
    this.lastWinner = state.winner;
  }

  private ensureContext(): AudioContext | null {
    if (this.muted) return null;
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!AudioCtx) return null;
      this.ctx = new AudioCtx();
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  public syncFromState(state: GameState): void {
    if (state.nextEntityId - 1 < this.lastSeenEffectId) {
      // 对局重置
      this.lastSeenEffectId = 0;
    }

    const now = performance.now();

    for (const e of state.effects) {
      if (e.id <= this.lastSeenEffectId) continue;

      switch (e.kind) {
        case 'hitSpark':
          this.playHit();
          break;
        case 'guardSpark':
          this.playGuard();
          break;
        case 'perfectGuardFlash':
          this.playPerfectGuard();
          break;
        case 'guardBreakBurst':
          this.playGuardBreak();
          break;
        case 'dashAfterimage':
          if (now - this.lastDashSoundAt > 160) {
            this.lastDashSoundAt = now;
            this.playDash();
          }
          break;
        case 'skill3Flash':
          this.playUltimate();
          break;
        case 'yellowGuard':
          this.playYellowGuard();
          break;
      }
    }

    if (state.effects.length > 0) {
      const maxId = state.effects[state.effects.length - 1].id;
      if (maxId > this.lastSeenEffectId) {
        this.lastSeenEffectId = maxId;
      }
    }

    if (state.winner !== null && this.lastWinner === null) {
      this.playKo();
    }
    this.lastWinner = state.winner;
  }

  private playHit(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // 低频拳脚冲击
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(195, t);
    osc.frequency.exponentialRampToValueAtTime(52, t + 0.09);
    gain.gain.setValueAtTime(0.28, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.1);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.1);

    // 短促脆击噪声
    this.playNoiseBurst(ctx, t, 0.045, 0.14, 1800);
  }

  private playGuard(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(520, t);
    osc.frequency.exponentialRampToValueAtTime(240, t + 0.08);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.09);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.09);
  }

  private playPerfectGuard(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    // 清脆双频完挡金鸣
    for (const freq of [1046.5, 1568, 2093]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t);
      gain.gain.setValueAtTime(0.14, t);
      gain.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t);
      osc.stop(t + 0.28);
    }
  }

  private playGuardBreak(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    this.playNoiseBurst(ctx, t, 0.22, 0.28, 3200);
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(280, t);
    osc.frequency.exponentialRampToValueAtTime(65, t + 0.22);
    gain.gain.setValueAtTime(0.2, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.24);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.24);
  }

  private playDash(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    this.playNoiseBurst(ctx, ctx.currentTime, 0.09, 0.1, 2400);
  }

  private playUltimate(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;

    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.setValueAtTime(140, t);
    osc.frequency.exponentialRampToValueAtTime(420, t + 0.18);
    osc.frequency.exponentialRampToValueAtTime(90, t + 0.45);
    gain.gain.setValueAtTime(0.22, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.48);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.48);
  }

  private playYellowGuard(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(660, t);
    osc.frequency.setValueAtTime(880, t + 0.06);
    gain.gain.setValueAtTime(0.14, t);
    gain.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
    osc.connect(gain).connect(ctx.destination);
    osc.start(t);
    osc.stop(t + 0.18);
  }

  private playKo(): void {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const t = ctx.currentTime;
    for (const [freq, delay] of [
      [440, 0],
      [330, 0.1],
      [220, 0.22],
    ]) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, t + delay);
      gain.gain.setValueAtTime(0.22, t + delay);
      gain.gain.exponentialRampToValueAtTime(0.001, t + delay + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t + delay);
      osc.stop(t + delay + 0.36);
    }
  }

  private playNoiseBurst(
    ctx: AudioContext,
    startTime: number,
    duration: number,
    volume: number,
    cutoffHz: number,
  ): void {
    const sampleCount = Math.floor(ctx.sampleRate * duration);
    const buffer = ctx.createBuffer(1, sampleCount, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < sampleCount; i++) {
      data[i] = (Math.random() * 2 - 1) * (1 - i / sampleCount);
    }

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(cutoffHz, startTime);

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(volume, startTime);
    gain.gain.exponentialRampToValueAtTime(0.001, startTime + duration);

    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start(startTime);
  }
}
