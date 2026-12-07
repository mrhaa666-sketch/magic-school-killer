import type { InputFrame } from '../shared/types';

export class KeyboardInputManager {
  private readonly pressed = new Set<string>();
  private readonly onKeyDownBound: (e: KeyboardEvent) => void;
  private readonly onKeyUpBound: (e: KeyboardEvent) => void;
  private readonly onBlurBound: () => void;

  constructor(private readonly onShortcut?: (code: string) => void) {
    this.onKeyDownBound = this.handleKeyDown.bind(this);
    this.onKeyUpBound = this.handleKeyUp.bind(this);
    this.onBlurBound = () => this.pressed.clear();

    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    window.addEventListener('blur', this.onBlurBound);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const blockKeys = [
      'Space',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight',
      'F1',
    ];
    if (blockKeys.includes(e.code)) {
      e.preventDefault();
    }

    if (!e.repeat && this.onShortcut) {
      if (e.code === 'F1' || e.code === 'KeyR') {
        this.onShortcut(e.code);
      }
    }

    this.pressed.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.pressed.delete(e.code);
  }

  public getPlayer1Input(): InputFrame {
    const left = this.pressed.has('KeyA');
    const right = this.pressed.has('KeyD');
    const up = this.pressed.has('KeyW');
    const down = this.pressed.has('KeyS');

    return {
      moveX: left === right ? 0 : right ? 1 : -1,
      moveY: up === down ? 0 : down ? 1 : -1,
      attack: this.pressed.has('KeyJ'),
      skill1: this.pressed.has('KeyK'),
      skill2: this.pressed.has('KeyL'),
      skill3: this.pressed.has('KeyU'),
      domain: this.pressed.has('KeyH'),
      guard: this.pressed.has('KeyI'),
      dash: this.pressed.has('ShiftLeft') || this.pressed.has('KeyO'),
      jump: this.pressed.has('Space'),
    };
  }

  public getPlayer2Input(): InputFrame {
    const left = this.pressed.has('ArrowLeft');
    const right = this.pressed.has('ArrowRight');
    const up = this.pressed.has('ArrowUp');
    const down = this.pressed.has('ArrowDown');

    return {
      moveX: left === right ? 0 : right ? 1 : -1,
      moveY: up === down ? 0 : down ? 1 : -1,
      attack: this.pressed.has('Numpad1') || this.pressed.has('Digit1'),
      skill1: this.pressed.has('Numpad2') || this.pressed.has('Digit2'),
      skill2: this.pressed.has('Numpad3') || this.pressed.has('Digit3'),
      skill3: this.pressed.has('Numpad4') || this.pressed.has('Digit4'),
      domain: this.pressed.has('Numpad6') || this.pressed.has('Digit6'),
      guard:
        this.pressed.has('Numpad0') ||
        this.pressed.has('Digit0') ||
        this.pressed.has('Enter'),
      dash:
        this.pressed.has('ShiftRight') ||
        this.pressed.has('Numpad5') ||
        this.pressed.has('Digit5'),
      jump:
        this.pressed.has('Numpad7') ||
        this.pressed.has('Digit7') ||
        this.pressed.has('KeyM'),
    };
  }

  public destroy(): void {
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    window.removeEventListener('blur', this.onBlurBound);
  }
}

export function mergeInputs(a: InputFrame, b: InputFrame): InputFrame {
  return {
    moveX: b.moveX !== 0 ? b.moveX : a.moveX,
    moveY: b.moveY !== 0 ? b.moveY : a.moveY,
    attack: a.attack || b.attack,
    skill1: a.skill1 || b.skill1,
    skill2: a.skill2 || b.skill2,
    skill3: a.skill3 || b.skill3,
    domain: a.domain || b.domain,
    guard: a.guard || b.guard,
    dash: a.dash || b.dash,
    jump: a.jump || b.jump,
  };
}

