import { FPS } from '../shared/constants';
import { getFighterMove } from '../shared/skills';
import type { DomainClashState, Fighter, InputFrame } from '../shared/types';

type TouchAction = 'attack' | 'skill1' | 'skill2' | 'skill3' | 'domain' | 'guard' | 'dash' | 'jump';

export class TouchInputManager {
  private moveX: -1 | 0 | 1 = 0;
  private moveY: -1 | 0 | 1 = 0;

  // 支持多指同时按住不同动作键（例如同时按住格挡 + 瞬步）
  private readonly activePointers = new Map<number, TouchAction>();
  private readonly actionCounts: Record<TouchAction, number> = {
    attack: 0,
    skill1: 0,
    skill2: 0,
    skill3: 0,
    domain: 0,
    guard: 0,
    dash: 0,
    jump: 0,
  };

  private joystickPointerId: number | null = null;

  private readonly joystickZone: HTMLElement | null;
  private readonly joystickKnob: HTMLElement | null;
  private readonly buttons = new Map<TouchAction, HTMLButtonElement>();
  private readonly subLabels = new Map<TouchAction, HTMLElement>();

  constructor() {
    this.joystickZone = document.getElementById('joystickZone');
    this.joystickKnob = document.getElementById('joystickKnob');

    this.bindJoystick();
    this.bindActionButtons();
  }

  private bindJoystick(): void {
    const zone = this.joystickZone;
    if (!zone) return;

    const updateStick = (clientX: number, clientY: number) => {
      const rect = zone.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = clientX - cx;
      const dy = clientY - cy;
      const dist = Math.hypot(dx, dy);

      const maxRadius = Math.max(24, rect.width * 0.34);
      const deadzone = Math.max(8, rect.width * 0.09);
      const clampedDist = Math.min(dist, maxRadius);
      const angle = Math.atan2(dy, dx);
      const kx = dist > 0 ? Math.cos(angle) * clampedDist : 0;
      const ky = dist > 0 ? Math.sin(angle) * clampedDist : 0;

      if (this.joystickKnob) {
        this.joystickKnob.style.transform = `translate(${kx}px, ${ky}px)`;
      }

      if (dist < deadzone) {
        this.moveX = 0;
        this.moveY = 0;
        return;
      }

      const normX = dx / dist;
      const normY = dy / dist;
      this.moveX = Math.abs(normX) > 0.34 ? (normX > 0 ? 1 : -1) : 0;
      this.moveY = Math.abs(normY) > 0.34 ? (normY > 0 ? 1 : -1) : 0;
    };

    const resetStick = () => {
      this.joystickPointerId = null;
      this.moveX = 0;
      this.moveY = 0;
      if (this.joystickKnob) {
        this.joystickKnob.style.transform = 'translate(0px, 0px)';
      }
    };

    zone.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      if (this.joystickPointerId !== null) return;
      this.joystickPointerId = e.pointerId;
      zone.setPointerCapture(e.pointerId);
      updateStick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointermove', (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      e.preventDefault();
      updateStick(e.clientX, e.clientY);
    });

    zone.addEventListener('pointerup', (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      e.preventDefault();
      resetStick();
    });

    zone.addEventListener('pointercancel', (e) => {
      if (e.pointerId !== this.joystickPointerId) return;
      resetStick();
    });
  }

  private bindActionButtons(): void {
    const nodeList = document.querySelectorAll<HTMLButtonElement>('.pad-btn[data-action]');
    nodeList.forEach((btn) => {
      const action = btn.dataset.action as TouchAction | undefined;
      if (!action) return;
      this.buttons.set(action, btn);
      const sub = btn.querySelector<HTMLElement>('.pad-sub');
      if (sub) this.subLabels.set(action, sub);

      const releasePointer = (pointerId: number) => {
        const boundAction = this.activePointers.get(pointerId);
        if (!boundAction) return;
        this.activePointers.delete(pointerId);
        this.actionCounts[boundAction] = Math.max(0, this.actionCounts[boundAction] - 1);
        if (this.actionCounts[boundAction] === 0) {
          this.buttons.get(boundAction)?.classList.remove('pressed');
        }
      };

      btn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        btn.setPointerCapture(e.pointerId);
        this.activePointers.set(e.pointerId, action);
        this.actionCounts[action]++;
        btn.classList.add('pressed');
      });

      btn.addEventListener('pointerup', (e) => {
        e.preventDefault();
        releasePointer(e.pointerId);
      });

      btn.addEventListener('pointercancel', (e) => {
        releasePointer(e.pointerId);
      });
    });

    window.addEventListener('blur', () => {
      this.activePointers.clear();
      (Object.keys(this.actionCounts) as TouchAction[]).forEach((k) => {
        this.actionCounts[k] = 0;
        this.buttons.get(k)?.classList.remove('pressed');
      });
      this.moveX = 0;
      this.moveY = 0;
      if (this.joystickKnob) {
        this.joystickKnob.style.transform = 'translate(0px, 0px)';
      }
    });
  }

  public getInput(): InputFrame {
    return {
      moveX: this.moveX,
      moveY: this.moveY,
      attack: this.actionCounts.attack > 0,
      skill1: this.actionCounts.skill1 > 0,
      skill2: this.actionCounts.skill2 > 0,
      skill3: this.actionCounts.skill3 > 0,
      domain: this.actionCounts.domain > 0,
      guard: this.actionCounts.guard > 0,
      dash: this.actionCounts.dash > 0,
      jump: this.actionCounts.jump > 0,
    };
  }

  /**
   * 同步 1P 能量、冷却、键盘按压反馈与完美格挡反击状态到手游扇形技能轮盘上
   */
  public syncHudState(
    f: Fighter,
    kbInput?: InputFrame,
    domainClash?: DomainClashState | null,
  ): void {
    const updateBtn = (
      action: TouchAction,
      ready: boolean,
      subText: string,
      highlight = false,
      kbPressed = false,
    ) => {
      const btn = this.buttons.get(action);
      if (!btn) return;
      btn.classList.toggle('unavailable', !ready);
      btn.classList.toggle('highlight-counter', highlight);
      btn.classList.toggle('kb-pressed', kbPressed);
      const sub = this.subLabels.get(action);
      if (sub && sub.textContent !== subText) {
        sub.textContent = subText;
      }
    };

    const isWeakened = f.weakenedFrames > 0;
    const hasCounter3A = f.counter3AWindowFrames > 0;
    const hasCounter = f.perfectGuardWindowFrames > 0;
    updateBtn(
      'attack',
      f.basicAttackCooldownFrames === 0,
      hasCounter3A
        ? '反击3A!'
        : hasCounter
          ? `直出${f.config.perfectGuardComboStep}A!`
          : f.basicAttackCooldownFrames > 0
            ? `${(f.basicAttackCooldownFrames / FPS).toFixed(1)}s`
            : isWeakened && f.config.domainSkill
              ? `${f.config.domainSkill.maxBasicComboWhenWeakened}A`
              : '5A',
      hasCounter3A || hasCounter,
      Boolean(kbInput?.attack),
    );

    const s1Cost = getFighterMove(f, 'skill1').energyCost;
    const s2Cost = getFighterMove(f, 'skill2').energyCost;
    const s3Cost = getFighterMove(f, 'skill3').energyCost;

    const weakTag = f.config.id === 'chen' ? '失爪' : '虚弱';
    updateBtn(
      'skill1',
      !isWeakened && f.cooldowns.skill1 === 0 && f.energy >= s1Cost,
      isWeakened ? weakTag : f.cooldowns.skill1 > 0 ? `${(f.cooldowns.skill1 / FPS).toFixed(1)}s` : `${s1Cost}能`,
      false,
      Boolean(kbInput?.skill1),
    );

    updateBtn(
      'skill2',
      !isWeakened && f.cooldowns.skill2 === 0 && f.energy >= s2Cost,
      isWeakened ? weakTag : f.cooldowns.skill2 > 0 ? `${(f.cooldowns.skill2 / FPS).toFixed(1)}s` : `${s2Cost}能`,
      false,
      Boolean(kbInput?.skill2),
    );

    updateBtn(
      'skill3',
      !isWeakened && f.cooldowns.skill3 === 0 && f.energy >= s3Cost,
      isWeakened ? weakTag : f.cooldowns.skill3 > 0 ? `${(f.cooldowns.skill3 / FPS).toFixed(1)}s` : `${s3Cost}能`,
      false,
      Boolean(kbInput?.skill3),
    );

    const domainBtn = this.buttons.get('domain');
    if (domainBtn) {
      const spec = f.config.domainSkill;
      domainBtn.classList.toggle('hidden', !spec);
      if (spec) {
        const clash = domainClash ?? null;
        const totalEn = f.energy + f.bonusEnergy;
        if (clash) {
          const canInject = clash.phase === 'active' && totalEn >= 1;
          updateBtn(
            'domain',
            canInject,
            clash.phase === 'active' ? '注能' : '结算',
            clash.phase === 'active',
            Boolean(kbInput?.domain),
          );
        } else {
          const ready =
            f.domainFrames === 0 &&
            f.weakenedFrames === 0 &&
            f.domainCooldownFrames === 0 &&
            totalEn >= spec.energyCost;
          const subText =
            f.domainFrames > 0
              ? `${(f.domainFrames / FPS).toFixed(0)}s`
              : f.weakenedFrames > 0
                ? `虚弱${(f.weakenedFrames / FPS).toFixed(0)}s`
                : f.domainCooldownFrames > 0
                  ? `${(f.domainCooldownFrames / FPS).toFixed(1)}s`
                  : spec.energyCost > 0
                    ? `${spec.energyCost}能`
                    : '就绪';
          updateBtn('domain', ready, subText, f.domainFrames > 0, Boolean(kbInput?.domain));
        }
      }
    }

    const isNoGuard = Boolean(f.config.cannotGuard) || f.maxGuardGauge <= 0;
    updateBtn(
      'guard',
      !isNoGuard && f.guardCooldownFrames === 0 && f.guardGauge > 0,
      isNoGuard
        ? '无格挡'
        : f.guardCooldownFrames > 0
          ? `${(f.guardCooldownFrames / FPS).toFixed(1)}s`
          : `${Math.round(f.guardGauge)}`,
      false,
      !isNoGuard && Boolean(kbInput?.guard),
    );

    const canSubNow =
      f.substitutionCooldownFrames === 0 &&
      (f.state === 'hitstun' || f.state === 'launched' || f.state === 'knockdown');
    updateBtn(
      'dash',
      canSubNow || (f.dashCooldownFrames === 0 && f.energy >= f.config.dashEnergyCost),
      canSubNow
        ? '替身!'
        : f.dashCooldownFrames > 0
          ? `${(f.dashCooldownFrames / FPS).toFixed(1)}s`
          : f.config.dashEnergyCost > 0
            ? `${f.config.dashEnergyCost}能`
            : '免费',
      canSubNow,
      Boolean(kbInput?.dash),
    );
    updateBtn(
      'jump',
      f.z <= 1 && (f.state === 'idle' || f.state === 'move' || f.state === 'guard' || f.state === 'attack'),
      f.z > 1 ? '滞空' : 'Spc',
      false,
      Boolean(kbInput?.jump),
    );
  }
}

export function isTouchDevice(): boolean {
  return (
    window.matchMedia('(pointer: coarse)').matches ||
    navigator.maxTouchPoints > 0
  );
}
