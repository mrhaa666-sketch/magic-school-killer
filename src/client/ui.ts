import { CHARACTER_LIST, CHARACTER_PRESETS, type CharacterPresetId } from '../shared/skills';
import type { CharacterConfig } from '../shared/types';
import type { OpponentMode } from './ai';
import type { StageThemeId } from './renderer';

export type ScreenName =
  | 'title'
  | 'home'
  | 'cpuSetup'
  | 'onlineLobby'
  | 'dungeonSelect'
  | 'equipment'
  | 'storySelect'
  | 'storyDialogue'
  | 'playing';

export interface UIHooks {
  onStartMatch: (
    p1: CharacterConfig,
    p2: CharacterConfig,
    mode: OpponentMode,
    stage: StageThemeId,
  ) => void;
  onRestartMatch: () => void;
  onPauseChange: (paused: boolean) => void;
  onCycleTouch: () => void;
  onToggleHitboxes: () => void;
  onToggleAudio: () => void;
  onOpenOnlineLobby: () => void;
  onLeaveOnline: () => void;
  onQuickMatch: (charId: CharacterPresetId) => void;
  onCreateRoom: (charId: CharacterPresetId) => void;
  onJoinRoom: (roomCode: string, charId: CharacterPresetId) => void;
  onOpenStory: () => void;
  onStoryContinue: () => void;
  onExitStory: () => void;
  onOpenDungeon: () => void;
  onOpenEquipment: () => void;
}

export class GameUIController {
  private screen: ScreenName = 'title';
  private paused = false;
  private selectedMode: OpponentMode = 'boss';
  private selectedStage: StageThemeId = 'rooftop';
  private p1Config: CharacterConfig = CHARACTER_PRESETS.beisheng;
  private p2Config: CharacterConfig = CHARACTER_PRESETS.tianxi;

  private readonly titleScreen = document.getElementById('titleScreen')!;
  private readonly homeScreen = document.getElementById('homeScreen')!;
  private readonly cpuScreen = document.getElementById('cpuScreen')!;
  private readonly onlineScreen = document.getElementById('onlineScreen')!;
  private readonly dungeonScreen = document.getElementById('dungeonScreen')!;
  private readonly equipmentScreen = document.getElementById('equipmentScreen')!;
  private readonly storySelectScreen = document.getElementById('storySelectScreen')!;
  private readonly storyDialogueScreen = document.getElementById('storyDialogueScreen')!;
  private readonly guideModal = document.getElementById('guideModal')!;
  private readonly pauseModal = document.getElementById('pauseModal')!;
  private readonly battleQuickBar = document.getElementById('battleQuickBar')!;
  private readonly resultBar = document.getElementById('resultBar')!;
  private readonly storyContinueBtn = document.getElementById('storyContinueBtn') as HTMLButtonElement;
  private readonly rematchBtn = document.getElementById('rematchBtn') as HTMLButtonElement;
  private readonly resultSetupBtn = document.getElementById('resultSetupBtn') as HTMLButtonElement;
  private readonly sceneTransition = document.getElementById('sceneTransition')!;

  private activePickSide: 'p1' | 'p2' = 'p1';
  private readonly csRosterBar = document.getElementById('csRosterBar')!;
  private readonly pickSideP1Btn = document.getElementById('pickSideP1Btn') as HTMLButtonElement;
  private readonly pickSideP2Btn = document.getElementById('pickSideP2Btn') as HTMLButtonElement;
  private readonly csP1Stage = document.getElementById('csP1Stage')!;
  private readonly csP2Stage = document.getElementById('csP2Stage')!;

  private readonly titleTouchBtn = document.getElementById('titleTouchBtn') as HTMLButtonElement | null;
  private readonly homeTouchBtn = document.getElementById('homeTouchBtn') as HTMLButtonElement;
  private readonly quickAudioBtn = document.getElementById('quickAudioBtn') as HTMLButtonElement;
  private readonly quickTouchBtn = document.getElementById('quickTouchBtn') as HTMLButtonElement;
  private readonly quickHitboxBtn = document.getElementById('quickHitboxBtn') as HTMLButtonElement;

  private readonly onlineRosterBar = document.getElementById('onlineRosterBar')!;
  private readonly onlineStatusDot = document.getElementById('onlineStatusDot')!;
  private readonly onlineStatusText = document.getElementById('onlineStatusText')!;
  private readonly createdRoomCodeEl = document.getElementById('createdRoomCode')!;
  private readonly copyRoomBtn = document.getElementById('copyRoomBtn') as HTMLButtonElement;
  private readonly joinRoomInput = document.getElementById('joinRoomInput') as HTMLInputElement;
  private readonly onlineFeedback = document.getElementById('onlineFeedback')!;

  constructor(private readonly hooks: UIHooks) {
    this.renderRoster();
    this.bindEvents();
    this.setScreen('title');
  }

  public getScreen(): ScreenName {
    return this.screen;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public isPlayingActive(): boolean {
    return this.screen === 'playing' && !this.paused;
  }

  public setScreen(next: ScreenName, withTransition = false): void {
    const apply = () => {
      this.screen = next;
      this.paused = false;

      this.titleScreen.classList.toggle('hidden', next !== 'title');
      this.homeScreen.classList.toggle('hidden', next !== 'home');
      this.cpuScreen.classList.toggle('hidden', next !== 'cpuSetup');
      this.onlineScreen.classList.toggle('hidden', next !== 'onlineLobby');
      this.dungeonScreen.classList.toggle('hidden', next !== 'dungeonSelect');
      this.equipmentScreen.classList.toggle('hidden', next !== 'equipment');
      this.storySelectScreen.classList.toggle('hidden', next !== 'storySelect');
      this.storyDialogueScreen.classList.toggle('hidden', next !== 'storyDialogue');
      this.battleQuickBar.classList.toggle('hidden', next !== 'playing');
      this.pauseModal.classList.add('hidden');
      this.resultBar.classList.add('hidden');
      document.body.classList.toggle('in-battle', next === 'playing');

      this.hooks.onPauseChange(false);
    };

    if (!withTransition) {
      apply();
      return;
    }

    this.sceneTransition.classList.add('active');
    window.setTimeout(() => {
      apply();
      window.setTimeout(() => {
        this.sceneTransition.classList.remove('active');
      }, 60);
    }, 180);
  }

  public setPaused(flag: boolean): void {
    if (this.screen !== 'playing') return;
    this.paused = flag;
    this.pauseModal.classList.toggle('hidden', !flag);
    this.hooks.onPauseChange(flag);
  }

  public setResultVisible(visible: boolean, isStoryBattle = false, playerWon = false): void {
    if (this.screen !== 'playing') {
      this.resultBar.classList.add('hidden');
      return;
    }
    this.resultBar.classList.toggle('hidden', !visible);
    if (visible) {
      this.storyContinueBtn.classList.toggle('hidden', !(isStoryBattle && playerWon));
      this.rematchBtn.textContent = isStoryBattle ? '重新挑战 (R)' : '再来一局 (R)';
      this.resultSetupBtn.textContent = isStoryBattle ? '返回选章' : '更换角色';
    }
  }

  public syncTouchLabel(text: string, active: boolean): void {
    if (this.titleTouchBtn) {
      this.titleTouchBtn.textContent = text;
      this.titleTouchBtn.classList.toggle('active', active);
    }
    this.homeTouchBtn.textContent = text;
    this.homeTouchBtn.classList.toggle('active', active);
    this.quickTouchBtn.textContent = text;
    this.quickTouchBtn.classList.toggle('active', active);
  }

  public syncHitboxLabel(enabled: boolean): void {
    this.quickHitboxBtn.textContent = enabled ? '判定框: 开' : '判定框';
    this.quickHitboxBtn.classList.toggle('active', enabled);
  }

  public syncAudioLabel(muted: boolean): void {
    this.quickAudioBtn.textContent = muted ? '音效: 关' : '音效: 开';
    this.quickAudioBtn.classList.toggle('active', !muted);
  }

  public setOnlineStatus(connected: boolean, text: string): void {
    this.onlineStatusText.textContent = text;
    this.onlineStatusDot.style.background = connected ? '#22c55e' : '#f59e0b';
  }

  public setCreatedRoomCode(code: string): void {
    this.createdRoomCodeEl.textContent = code;
    this.copyRoomBtn.disabled = false;
    this.showOnlineFeedback(`房间 ${code} 已创建！把房间码发给好友（或开第二个浏览器标签页加入）即可开战。`);
  }

  public showOnlineMessage(msg: string): void {
    this.showOnlineFeedback(msg);
  }

  public getSelectedP1Id(): CharacterPresetId {
    return (this.p1Config.id in CHARACTER_PRESETS ? this.p1Config.id : 'beisheng') as CharacterPresetId;
  }

  private bindPortraitImage(
    imgEl: HTMLImageElement,
    fallbackEl: HTMLElement,
    charId: string,
  ): void {
    imgEl.classList.add('hidden');
    fallbackEl.classList.remove('hidden');

    const tryLoad = (exts: string[]) => {
      if (exts.length === 0) return;
      const [ext, ...rest] = exts;
      const url = `${import.meta.env.BASE_URL}portraits/${charId}.${ext}?v=2`;
      const probe = new Image();
      probe.onload = () => {
        imgEl.src = url;
        imgEl.classList.remove('hidden');
        fallbackEl.classList.add('hidden');
      };
      probe.onerror = () => tryLoad(rest);
      probe.src = url;
    };
    tryLoad(['png', 'jpg', 'webp']);
  }

  private renderFighterShowcase(side: 'p1' | 'p2', char: CharacterConfig): void {
    const prefix = side === 'p1' ? 'csP1' : 'csP2';
    const stageEl = side === 'p1' ? this.csP1Stage : this.csP2Stage;
    const glowEl = document.getElementById(`${prefix}Glow`)!;
    const imgEl = document.getElementById(`${prefix}Img`) as HTMLImageElement;
    const fallbackEl = document.getElementById(`${prefix}Fallback`)!;
    const glyphEl = document.getElementById(`${prefix}Glyph`)!;
    const nameEl = document.getElementById(`${prefix}Name`)!;
    const tagEl = document.getElementById(`${prefix}Tag`)!;
    const statsEl = document.getElementById(`${prefix}Stats`)!;
    const skillsEl = document.getElementById(`${prefix}Skills`)!;

    glowEl.style.background = `radial-gradient(circle at 50% 45%, ${char.accentColor}66, ${char.primaryColor}33 55%, transparent 78%)`;
    fallbackEl.style.borderColor = char.accentColor;
    fallbackEl.style.background = `radial-gradient(circle at 35% 30%, ${char.accentColor}55, ${char.primaryColor}cc)`;
    glyphEl.textContent = char.name.slice(-1);
    this.bindPortraitImage(imgEl, fallbackEl, char.id);

    nameEl.textContent = char.name;
    tagEl.textContent = char.roleTag;
    const guardMax = char.baseGuardGauge ?? 100;
    const noGuard = Boolean(char.cannotGuard) || guardMax <= 0;
    statsEl.innerHTML = noGuard
      ? `
      <span class="cs-stat-pill">HP <strong>${char.maxHp}</strong></span>
      <span class="cs-stat-pill">格挡 <strong>无格挡</strong></span>
      <span class="cs-stat-pill">普攻 <strong>全冲刺50%回能</strong></span>
    `
      : `
      <span class="cs-stat-pill">HP <strong>${char.maxHp}</strong></span>
      <span class="cs-stat-pill">护盾 <strong>${guardMax}</strong></span>
      <span class="cs-stat-pill">完挡接 <strong>${char.perfectGuardComboStep}A</strong></span>
    `;

    const skillBadges = [
      `<span class="cs-skill-chip"><b>1技</b> ${char.skillNames.skill1}</span>`,
      `<span class="cs-skill-chip"><b>2技</b> ${char.skillNames.skill2}</span>`,
      `<span class="cs-skill-chip"><b>3技</b> ${char.skillNames.skill3}</span>`,
    ];
    if (char.skillNames.domain) {
      skillBadges.push(
        `<span class="cs-skill-chip domain"><b>领域</b> ${char.skillNames.domain}</span>`,
      );
    }
    skillsEl.innerHTML = skillBadges.join('');

    // 触发立绘入场微动效
    stageEl.classList.remove('enter-flash');
    void stageEl.offsetWidth;
    stageEl.classList.add('enter-flash');
  }

  private renderRoster(): void {
    this.csP1Stage.classList.toggle('active-pick', this.activePickSide === 'p1');
    this.csP2Stage.classList.toggle('active-pick', this.activePickSide === 'p2');

    this.pickSideP1Btn.classList.toggle('active', this.activePickSide === 'p1');
    this.pickSideP2Btn.classList.toggle('active', this.activePickSide === 'p2');
    this.pickSideP1Btn.textContent = this.activePickSide === 'p1' ? '正在选：1P' : '切换选 1P';
    this.pickSideP2Btn.textContent = this.activePickSide === 'p2' ? '正在选：2P' : '切换选 2P';

    this.renderFighterShowcase('p1', this.p1Config);
    this.renderFighterShowcase('p2', this.p2Config);

    this.csRosterBar.innerHTML = '';
    for (const char of CHARACTER_LIST) {
      const isP1 = char.id === this.p1Config.id;
      const isP2 = char.id === this.p2Config.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cs-slot ${isP1 ? 'picked-p1' : ''} ${isP2 ? 'picked-p2' : ''}`;
      btn.style.setProperty('--char-primary', char.primaryColor);
      btn.style.setProperty('--char-accent', char.accentColor);
      btn.innerHTML = `
        <div class="cs-slot-avatar">
          <img class="cs-slot-img hidden" alt="${char.name}" />
          <span class="cs-slot-glyph">${char.name.slice(-1)}</span>
        </div>
        <div class="cs-slot-name">${char.name}</div>
        ${isP1 ? '<span class="cs-slot-mark p1">1P</span>' : ''}
        ${isP2 ? '<span class="cs-slot-mark p2">2P</span>' : ''}
      `;
      const slotImg = btn.querySelector<HTMLImageElement>('.cs-slot-img')!;
      const slotGlyph = btn.querySelector<HTMLElement>('.cs-slot-glyph')!;
      this.bindPortraitImage(slotImg, slotGlyph, char.id);

      btn.addEventListener('click', () => {
        if (this.activePickSide === 'p1') this.p1Config = char;
        else this.p2Config = char;
        this.renderRoster();
      });
      this.csRosterBar.appendChild(btn);
    }

    this.renderOnlineSoloSelector();
  }

  private renderOnlineSoloSelector(): void {
    const char = this.p1Config;
    const glowEl = document.getElementById('onlinePortraitGlow');
    const imgEl = document.getElementById('onlinePortraitImg') as HTMLImageElement | null;
    const fallbackEl = document.getElementById('onlinePortraitFallback');
    const glyphEl = document.getElementById('onlinePortraitGlyph');
    const nameEl = document.getElementById('onlineCharName');
    const tagEl = document.getElementById('onlineCharTag');
    const statsEl = document.getElementById('onlineCharStats');

    if (glowEl) {
      glowEl.style.background = `radial-gradient(circle at 50% 45%, ${char.accentColor}66, ${char.primaryColor}33 55%, transparent 78%)`;
    }
    if (fallbackEl && glyphEl && imgEl) {
      fallbackEl.style.borderColor = char.accentColor;
      fallbackEl.style.background = `radial-gradient(circle at 35% 30%, ${char.accentColor}55, ${char.primaryColor}cc)`;
      glyphEl.textContent = char.name.slice(-1);
      this.bindPortraitImage(imgEl, fallbackEl, char.id);
    }
    if (nameEl) nameEl.textContent = char.name;
    if (tagEl) tagEl.textContent = char.roleTag;
    if (statsEl) {
      const guardMax = char.baseGuardGauge ?? 100;
      const noGuard = Boolean(char.cannotGuard) || guardMax <= 0;
      statsEl.innerHTML = noGuard
        ? `
        <span class="cs-stat-pill">HP <strong>${char.maxHp}</strong></span>
        <span class="cs-stat-pill">格挡 <strong>无格挡</strong></span>
        <span class="cs-stat-pill">普攻 <strong>全冲刺50%回能</strong></span>
      `
        : `
        <span class="cs-stat-pill">HP <strong>${char.maxHp}</strong></span>
        <span class="cs-stat-pill">护盾 <strong>${guardMax}</strong></span>
        <span class="cs-stat-pill">完挡接 <strong>${char.perfectGuardComboStep}A</strong></span>
      `;
    }

    if (!this.onlineRosterBar) return;
    this.onlineRosterBar.innerHTML = '';
    for (const c of CHARACTER_LIST) {
      const isSelected = c.id === char.id;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `cs-slot solo-slot ${isSelected ? 'picked-p1' : ''}`;
      btn.style.setProperty('--char-primary', c.primaryColor);
      btn.style.setProperty('--char-accent', c.accentColor);
      btn.innerHTML = `
        <div class="cs-slot-avatar">
          <img class="cs-slot-img hidden" alt="${c.name}" />
          <span class="cs-slot-glyph">${c.name.slice(-1)}</span>
        </div>
        <div class="cs-slot-name">${c.name}</div>
      `;
      const slotImg = btn.querySelector<HTMLImageElement>('.cs-slot-img')!;
      const slotGlyph = btn.querySelector<HTMLElement>('.cs-slot-glyph')!;
      this.bindPortraitImage(slotImg, slotGlyph, c.id);
      btn.addEventListener('click', () => {
        this.p1Config = c;
        this.renderRoster();
      });
      this.onlineRosterBar.appendChild(btn);
    }
  }

  private showOnlineFeedback(msg: string): void {
    this.onlineFeedback.textContent = msg;
    this.onlineFeedback.classList.remove('hidden');
  }

  private bindEvents(): void {
    // 标题启动页「开始游戏」→ 转场进入模式大厅
    document.getElementById('pressStartBtn')?.addEventListener('click', () => {
      this.setScreen('home', true);
    });
    document.getElementById('backToTitleBtn')?.addEventListener('click', () => {
      this.setScreen('title', true);
    });

    // 主界面入口
    document.getElementById('enterStoryBtn')?.addEventListener('click', () => {
      this.hooks.onOpenStory();
    });
    document.getElementById('enterDungeonBtn')?.addEventListener('click', () => {
      this.hooks.onOpenDungeon();
    });
    document.getElementById('openEquipBtn')?.addEventListener('click', () => {
      this.hooks.onOpenEquipment();
    });
    document.getElementById('dungeonEquipBtn')?.addEventListener('click', () => {
      this.hooks.onOpenEquipment();
    });
    document.getElementById('storyEquipBtn')?.addEventListener('click', () => {
      this.hooks.onOpenEquipment();
    });
    document.getElementById('enterCpuBtn')?.addEventListener('click', () => {
      this.setScreen('cpuSetup');
    });
    document.getElementById('enterOnlineBtn')?.addEventListener('click', () => {
      this.onlineFeedback.classList.add('hidden');
      this.setScreen('onlineLobby');
      this.hooks.onOpenOnlineLobby();
    });

    // 返回按钮
    document.querySelectorAll<HTMLElement>('[data-nav="home"]').forEach((el) => {
      el.addEventListener('click', () => {
        this.hooks.onLeaveOnline();
        this.setScreen('home');
      });
    });

    // 操作说明弹窗
    document.getElementById('titleGuideBtn')?.addEventListener('click', () => {
      this.guideModal.classList.remove('hidden');
    });
    document.getElementById('homeGuideBtn')?.addEventListener('click', () => {
      this.guideModal.classList.remove('hidden');
    });
    document.getElementById('closeGuideBtn')?.addEventListener('click', () => {
      this.guideModal.classList.add('hidden');
    });

    // 音效、触控与判定框按钮
    this.quickAudioBtn.addEventListener('click', () => {
      this.hooks.onToggleAudio();
      this.quickAudioBtn.blur();
    });
    this.titleTouchBtn?.addEventListener('click', () => this.hooks.onCycleTouch());
    this.homeTouchBtn.addEventListener('click', () => this.hooks.onCycleTouch());
    this.quickTouchBtn.addEventListener('click', () => {
      this.hooks.onCycleTouch();
      this.quickTouchBtn.blur();
    });
    this.quickHitboxBtn.addEventListener('click', () => {
      this.hooks.onToggleHitboxes();
      this.quickHitboxBtn.blur();
    });

    // 子模式选择（AI / 木桩 / 双人）
    document.querySelectorAll<HTMLButtonElement>('#submodeTabs .submode-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const mode = tab.dataset.mode as OpponentMode | undefined;
        if (!mode) return;
        this.selectedMode = mode;
        document.querySelectorAll('#submodeTabs .submode-tab').forEach((t) => {
          t.classList.toggle('active', t === tab);
        });
      });
    });

    // 场地选择（放学后天台 / 樱花中庭 / 夜晚体育馆）
    document.querySelectorAll<HTMLButtonElement>('#stageTabs .stage-tab').forEach((tab) => {
      tab.addEventListener('click', () => {
        const stage = tab.dataset.stage as StageThemeId | undefined;
        if (!stage) return;
        this.selectedStage = stage;
        document.querySelectorAll('#stageTabs .stage-tab').forEach((t) => {
          t.classList.toggle('active', t === tab);
        });
      });
    });

    // 1P / 2P 选人侧切换（点底部开关或直接点左右立绘舞台均可切换）
    this.pickSideP1Btn.addEventListener('click', () => {
      this.activePickSide = 'p1';
      this.renderRoster();
    });
    this.pickSideP2Btn.addEventListener('click', () => {
      this.activePickSide = 'p2';
      this.renderRoster();
    });
    this.csP1Stage.addEventListener('click', () => {
      if (this.activePickSide !== 'p1') {
        this.activePickSide = 'p1';
        this.renderRoster();
      }
    });
    this.csP2Stage.addEventListener('click', () => {
      if (this.activePickSide !== 'p2') {
        this.activePickSide = 'p2';
        this.renderRoster();
      }
    });

    // 开始人机/本地对战（带场景转场切入战斗场地）
    document.getElementById('startCpuMatchBtn')?.addEventListener('click', () => {
      this.hooks.onStartMatch(
        this.p1Config,
        this.p2Config,
        this.selectedMode,
        this.selectedStage,
      );
      this.setScreen('playing', true);
    });

    // 在线大厅真实 WebSocket 交互
    document.getElementById('quickMatchBtn')?.addEventListener('click', () => {
      this.hooks.onQuickMatch(this.getSelectedP1Id());
    });

    document.getElementById('createRoomBtn')?.addEventListener('click', () => {
      this.hooks.onCreateRoom(this.getSelectedP1Id());
    });

    this.copyRoomBtn.addEventListener('click', () => {
      const code = this.createdRoomCodeEl.textContent?.trim();
      if (!code || code.includes('-')) return;
      navigator.clipboard?.writeText(code).catch(() => {});
      this.showOnlineFeedback(`房间码 ${code} 已复制到剪贴板。`);
    });

    document.getElementById('joinRoomBtn')?.addEventListener('click', () => {
      const code = this.joinRoomInput.value.trim().toUpperCase();
      if (code.length < 4) {
        this.showOnlineFeedback('请输入有效的房间码（6 位字母或数字）。');
        return;
      }
      this.hooks.onJoinRoom(code, this.getSelectedP1Id());
    });

    // 战斗中暂停 & 结算
    document.getElementById('quickPauseBtn')?.addEventListener('click', () => {
      this.setPaused(!this.paused);
    });
    document.getElementById('resumeBtn')?.addEventListener('click', () => {
      this.setPaused(false);
    });
    document.getElementById('pauseRestartBtn')?.addEventListener('click', () => {
      this.hooks.onRestartMatch();
      this.setPaused(false);
    });
    document.getElementById('pauseSwitchCharBtn')?.addEventListener('click', () => {
      this.hooks.onLeaveOnline();
      this.hooks.onExitStory();
      this.setScreen('cpuSetup', true);
    });
    document.getElementById('pauseHomeBtn')?.addEventListener('click', () => {
      this.hooks.onLeaveOnline();
      this.hooks.onExitStory();
      this.setScreen('home', true);
    });

    this.storyContinueBtn.addEventListener('click', () => {
      this.hooks.onStoryContinue();
    });
    document.getElementById('rematchBtn')?.addEventListener('click', () => {
      this.hooks.onRestartMatch();
    });
    document.getElementById('resultSetupBtn')?.addEventListener('click', () => {
      this.hooks.onLeaveOnline();
      if (this.resultSetupBtn.textContent === '返回选章') {
        this.hooks.onOpenStory();
      } else {
        this.hooks.onExitStory();
        this.setScreen('cpuSetup', true);
      }
    });
    document.getElementById('resultHomeBtn')?.addEventListener('click', () => {
      this.hooks.onLeaveOnline();
      this.hooks.onExitStory();
      this.setScreen('home', true);
    });
  }
}
