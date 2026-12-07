import { CHARACTER_PRESETS } from '../shared/skills';
import { getStoryChapterById, STORY_CHAPTERS } from '../shared/story/chapters';
import type {
  StoryBattleNode,
  StoryChapter,
  StoryDialogueNode,
  StoryEndingNode,
  StoryNode,
  StoryPortraitSlot,
  StoryProgressSave,
} from '../shared/story/types';
import type { GameState } from '../shared/types';

const STORAGE_KEY = 'after_school_arena_story_save_v1';
const POTION_COOLDOWN_MS = 1000;

export interface StoryHooks {
  onShowStorySelect: () => void;
  onShowStoryDialogue: () => void;
  onLaunchStoryBattle: (chapter: StoryChapter, node: StoryBattleNode) => void;
  onExitToHome: () => void;
}

export class StoryController {
  private save: StoryProgressSave = this.loadSave();
  private currentChapter: StoryChapter | null = null;
  private currentNodeIndex = -1;
  private activeBattleNode: StoryBattleNode | null = null;

  // 打字机状态
  private fullText = '';
  private shownChars = 0;
  private typewriterTimer: number | null = null;

  // 剧情对战药剂状态（默认各 2 次；同时支持自由 PVE 模式使用）
  private freePvePotionsEnabled = false;
  private hpPotionsLeft = 2;
  private hpPotionsMax = 2;
  private hpHealRatio = 0.35;
  private energyPotionsLeft = 2;
  private energyPotionsMax = 2;
  private energyGain = 6;
  private lastHpPotionTime = 0;
  private lastEnergyPotionTime = 0;

  // DOM 引用
  private readonly chapterListEl = document.getElementById('storyChapterList')!;
  private readonly dialogueStageEl = document.getElementById('storyDialogueStage')!;
  private readonly chapterBadgeEl = document.getElementById('storyChapterBadge')!;
  private readonly leftPortraitEl = document.getElementById('storyLeftPortrait')!;
  private readonly rightPortraitEl = document.getElementById('storyRightPortrait')!;
  private readonly speakerEl = document.getElementById('storySpeakerName')!;
  private readonly textEl = document.getElementById('storyDialogueText')!;
  private readonly nextHintEl = document.getElementById('storyNextHint')!;
  private readonly choicesEl = document.getElementById('storyChoices')!;
  private readonly dialogueBoxEl = document.getElementById('storyDialogueBox')!;
  private readonly endingCardEl = document.getElementById('storyEndingCard')!;
  private readonly endingTitleEl = document.getElementById('storyEndingTitle')!;
  private readonly endingSummaryEl = document.getElementById('storyEndingSummary')!;
  private readonly endingNextBtn = document.getElementById('storyEndingNextBtn') as HTMLButtonElement;

  // 剧情对战专属道具栏 DOM
  private readonly potionBarEl = document.getElementById('storyPotionBar')!;
  private readonly objectiveTagEl = document.getElementById('storyObjectiveTag')!;
  private readonly hpPotionBtn = document.getElementById('hpPotionBtn') as HTMLButtonElement;
  private readonly hpPotionCountEl = document.getElementById('hpPotionCount')!;
  private readonly energyPotionBtn = document.getElementById('energyPotionBtn') as HTMLButtonElement;
  private readonly energyPotionCountEl = document.getElementById('energyPotionCount')!;

  constructor(private readonly hooks: StoryHooks) {
    this.bindEvents();
    this.renderChapterList();
  }

  public isStoryBattleActive(): boolean {
    return this.activeBattleNode !== null;
  }

  public getActiveBattleNode(): StoryBattleNode | null {
    return this.activeBattleNode;
  }

  public openChapterSelect(): void {
    this.stopTypewriter();
    this.activeBattleNode = null;
    this.setPotionBarVisible(false);
    this.renderChapterList();
    this.hooks.onShowStorySelect();
  }

  public startChapter(chapterId: string): void {
    const chapter = getStoryChapterById(chapterId);
    if (!chapter || chapter.comingSoon || chapter.nodes.length === 0) return;

    this.currentChapter = chapter;
    this.activeBattleNode = null;
    this.save.lastChapterId = chapter.id;
    this.persistSave();
    this.goToNodeIndex(0);
  }

  /**
   * 剧情对战结束后由主循环/按钮触发：
   * - victory === true：进入战后剧情节点
   * - victory === false：若配置了战败分支则跳转，否则留在结算栏允许重试
   */
  public proceedAfterBattle(victory: boolean): void {
    if (!this.currentChapter || !this.activeBattleNode) return;
    const node = this.activeBattleNode;
    this.activeBattleNode = null;
    this.setPotionBarVisible(false);

    if (victory) {
      if (node.winNodeId) {
        this.goToNodeById(node.winNodeId);
      } else {
        this.goToNodeIndex(this.currentNodeIndex + 1);
      }
      return;
    }

    if (node.defeatNodeId) {
      this.goToNodeById(node.defeatNodeId);
    }
  }

  public isPotionsEnabled(): boolean {
    return this.activeBattleNode !== null || this.freePvePotionsEnabled;
  }

  /** 在自由 PVE（Boss 试炼 / 普通人机）中启用回血与能量药剂各 2 次 */
  public enableFreePvePotions(objectiveText: string): void {
    this.activeBattleNode = null;
    this.freePvePotionsEnabled = true;
    this.hpPotionsMax = 2;
    this.hpPotionsLeft = 2;
    this.hpHealRatio = 0.35;
    this.energyPotionsMax = 2;
    this.energyPotionsLeft = 2;
    this.energyGain = 6;
    this.lastHpPotionTime = 0;
    this.lastEnergyPotionTime = 0;
    this.objectiveTagEl.textContent = objectiveText;
    this.syncPotionButtons();
    this.setPotionBarVisible(true);
  }

  /** 重新挑战当前剧情对战或自由 PVE 时，重置药剂次数为满次数（默认各 2 次） */
  public resetBattlePotions(): void {
    if (this.activeBattleNode) {
      const cfg = this.activeBattleNode.battle;
      this.hpPotionsMax = cfg.hpPotionCount ?? 2;
      this.hpPotionsLeft = this.hpPotionsMax;
      this.hpHealRatio = cfg.hpPotionHealRatio ?? 0.35;
      this.energyPotionsMax = cfg.energyPotionCount ?? 2;
      this.energyPotionsLeft = this.energyPotionsMax;
      this.energyGain = cfg.energyPotionGain ?? 6;
    } else if (this.freePvePotionsEnabled) {
      this.hpPotionsMax = 2;
      this.hpPotionsLeft = 2;
      this.hpHealRatio = 0.35;
      this.energyPotionsMax = 2;
      this.energyPotionsLeft = 2;
      this.energyGain = 6;
    } else {
      return;
    }
    this.lastHpPotionTime = 0;
    this.lastEnergyPotionTime = 0;
    this.syncPotionButtons();
  }

  public setPotionBarVisible(visible: boolean): void {
    this.potionBarEl.classList.toggle('hidden', !visible);
  }

  /** 使用回血药剂（键位 1 或点击按钮） */
  public useHpPotion(state: GameState): boolean {
    if (!this.isPotionsEnabled() || state.winner !== null) return false;
    const now = performance.now();
    if (this.hpPotionsLeft <= 0 || now - this.lastHpPotionTime < POTION_COOLDOWN_MS) return false;

    const p1 = state.fighters[0];
    if (p1.state === 'ko' || p1.hp >= p1.maxHp) return false;

    const heal = Math.round(p1.maxHp * this.hpHealRatio);
    const actualHeal = Math.min(p1.maxHp - p1.hp, heal);
    p1.hp += actualHeal;
    this.hpPotionsLeft -= 1;
    this.lastHpPotionTime = now;

    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: p1.x,
      y: p1.y,
      z: p1.z + 138,
      life: 36,
      maxLife: 36,
      color: '#4ade80',
      text: `回血药剂 +${actualHeal}`,
    });
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'yellowGuard',
      x: p1.x,
      y: p1.y,
      z: p1.z + 65,
      life: 20,
      maxLife: 20,
      color: '#4ade80',
    });

    this.syncPotionButtons();
    return true;
  }

  /** 使用能量药剂（键位 2 或点击按钮） */
  public useEnergyPotion(state: GameState): boolean {
    if (!this.isPotionsEnabled() || state.winner !== null) return false;
    const now = performance.now();
    if (this.energyPotionsLeft <= 0 || now - this.lastEnergyPotionTime < POTION_COOLDOWN_MS) {
      return false;
    }

    const p1 = state.fighters[0];
    if (p1.state === 'ko' || p1.energy >= p1.maxEnergy) return false;

    const actualGain = Math.min(p1.maxEnergy - p1.energy, this.energyGain);
    p1.energy = Math.round((p1.energy + actualGain) * 100) / 100;
    this.energyPotionsLeft -= 1;
    this.lastEnergyPotionTime = now;

    state.effects.push({
      id: state.nextEntityId++,
      kind: 'floatingText',
      x: p1.x,
      y: p1.y,
      z: p1.z + 138,
      life: 36,
      maxLife: 36,
      color: '#38bdf8',
      text: `能量药剂 +${actualGain}`,
    });
    state.effects.push({
      id: state.nextEntityId++,
      kind: 'yellowGuard',
      x: p1.x,
      y: p1.y,
      z: p1.z + 65,
      life: 20,
      maxLife: 20,
      color: '#38bdf8',
    });

    this.syncPotionButtons();
    return true;
  }

  /** 对话界面按空格/回车推进 */
  public handleDialogueKeyAdvance(): void {
    const node = this.getCurrentNode();
    if (!node || node.type !== 'dialogue') return;
    if (node.choices && node.choices.length > 0 && this.shownChars >= this.fullText.length) {
      return;
    }
    this.advanceDialogue();
  }

  public leaveStoryBattle(): void {
    this.activeBattleNode = null;
    this.freePvePotionsEnabled = false;
    this.setPotionBarVisible(false);
  }

  private getCurrentNode(): StoryNode | null {
    if (!this.currentChapter) return null;
    return this.currentChapter.nodes[this.currentNodeIndex] ?? null;
  }

  private goToNodeById(nodeId: string): void {
    if (!this.currentChapter) return;
    const idx = this.currentChapter.nodes.findIndex((n) => n.id === nodeId);
    if (idx >= 0) {
      this.goToNodeIndex(idx);
    } else {
      this.openChapterSelect();
    }
  }

  private goToNodeIndex(index: number): void {
    if (!this.currentChapter) return;
    const node = this.currentChapter.nodes[index];
    if (!node) {
      this.openChapterSelect();
      return;
    }

    this.currentNodeIndex = index;
    this.stopTypewriter();

    if (node.type === 'dialogue') {
      this.activeBattleNode = null;
      this.setPotionBarVisible(false);
      this.renderDialogueNode(node);
      this.hooks.onShowStoryDialogue();
      return;
    }

    if (node.type === 'battle') {
      this.activeBattleNode = node;
      this.resetBattlePotions();
      this.objectiveTagEl.textContent = `${node.title} · ${node.battle.objectiveText}`;
      this.setPotionBarVisible(true);
      this.hooks.onLaunchStoryBattle(this.currentChapter, node);
      return;
    }

    if (node.type === 'ending') {
      this.activeBattleNode = null;
      this.setPotionBarVisible(false);
      this.markChapterCompleted(this.currentChapter.id);
      this.renderEndingNode(node);
      this.hooks.onShowStoryDialogue();
    }
  }

  private renderDialogueNode(node: StoryDialogueNode): void {
    this.endingCardEl.classList.add('hidden');
    this.dialogueBoxEl.classList.remove('hidden');

    this.dialogueStageEl.dataset.bg = node.background ?? 'rooftop';
    this.chapterBadgeEl.textContent = this.currentChapter
      ? `${this.currentChapter.code} · ${this.currentChapter.title}`
      : 'STORY MODE';

    this.renderPortraitSlot(this.leftPortraitEl, node.leftPortrait);
    this.renderPortraitSlot(this.rightPortraitEl, node.rightPortrait);

    this.speakerEl.textContent = node.speaker || '旁白';
    this.speakerEl.style.color = node.speakerColor ?? '#38bdf8';

    this.choicesEl.innerHTML = '';
    this.choicesEl.classList.add('hidden');
    this.nextHintEl.classList.remove('hidden');

    this.fullText = node.text;
    this.shownChars = 0;
    this.textEl.textContent = '';

    this.typewriterTimer = window.setInterval(() => {
      this.shownChars += 1;
      this.textEl.textContent = this.fullText.slice(0, this.shownChars);
      if (this.shownChars >= this.fullText.length) {
        this.finishTypewriter(node);
      }
    }, 24);
  }

  private finishTypewriter(node: StoryDialogueNode): void {
    this.stopTypewriter();
    this.shownChars = this.fullText.length;
    this.textEl.textContent = this.fullText;

    if (node.choices && node.choices.length > 0) {
      this.nextHintEl.classList.add('hidden');
      this.choicesEl.innerHTML = '';
      for (const opt of node.choices) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'story-choice-btn';
        btn.textContent = opt.label;
        btn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.goToNodeById(opt.nextNodeId);
        });
        this.choicesEl.appendChild(btn);
      }
      this.choicesEl.classList.remove('hidden');
    }
  }

  private advanceDialogue(): void {
    const node = this.getCurrentNode();
    if (!node || node.type !== 'dialogue') return;

    if (this.shownChars < this.fullText.length) {
      this.finishTypewriter(node);
      return;
    }

    if (node.choices && node.choices.length > 0) return;

    if (node.nextNodeId) {
      this.goToNodeById(node.nextNodeId);
    } else {
      this.goToNodeIndex(this.currentNodeIndex + 1);
    }
  }

  private skipDialogueSegment(): void {
    if (!this.currentChapter) return;
    this.stopTypewriter();
    for (let i = this.currentNodeIndex + 1; i < this.currentChapter.nodes.length; i++) {
      const n = this.currentChapter.nodes[i];
      if (n.type === 'battle' || n.type === 'ending') {
        this.goToNodeIndex(i);
        return;
      }
    }
    this.openChapterSelect();
  }

  private renderEndingNode(node: StoryEndingNode): void {
    this.dialogueBoxEl.classList.add('hidden');
    this.choicesEl.classList.add('hidden');
    this.endingCardEl.classList.remove('hidden');

    this.endingTitleEl.textContent = node.title;
    this.endingSummaryEl.textContent = node.summary;

    const nextChapter = node.nextChapterId ? getStoryChapterById(node.nextChapterId) : undefined;
    if (nextChapter && !nextChapter.comingSoon) {
      this.endingNextBtn.classList.remove('hidden');
      this.endingNextBtn.textContent = `进入下一话：${nextChapter.title}`;
      this.endingNextBtn.onclick = () => this.startChapter(nextChapter.id);
    } else {
      this.endingNextBtn.classList.add('hidden');
    }
  }

  private renderPortraitSlot(container: HTMLElement, slot?: StoryPortraitSlot): void {
    if (!slot) {
      container.classList.add('empty');
      container.classList.remove('active');
      container.innerHTML = '';
      return;
    }

    const preset = slot.characterId ? CHARACTER_PRESETS[slot.characterId] : undefined;
    const primary = preset?.primaryColor ?? '#334155';
    const accent = slot.accentColor ?? preset?.accentColor ?? '#38bdf8';

    container.classList.remove('empty');
    container.classList.toggle('active', Boolean(slot.active));

    if (slot.avatarUrl) {
      container.innerHTML = `
        <div class="portrait-frame" style="--char-primary:${primary}; --char-accent:${accent}">
          <img src="${slot.avatarUrl}" alt="${slot.name}" class="portrait-img" />
          <div class="portrait-name">${slot.name}</div>
        </div>
      `;
    } else {
      const initial = slot.name.slice(-2);
      container.innerHTML = `
        <div class="portrait-frame" style="--char-primary:${primary}; --char-accent:${accent}">
          <div class="portrait-silhouette">
            <span class="portrait-monogram">${initial}</span>
          </div>
          <div class="portrait-name">${slot.name}</div>
        </div>
      `;
    }
  }

  private renderChapterList(): void {
    this.chapterListEl.innerHTML = '';
    for (const chapter of STORY_CHAPTERS) {
      const completed = this.save.completedChapterIds.includes(chapter.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = `story-chapter-card ${chapter.comingSoon ? 'locked' : ''} ${completed ? 'completed' : ''}`;
      card.disabled = Boolean(chapter.comingSoon);

      const charNames = chapter.featuredCharacters
        .map((id) => CHARACTER_PRESETS[id]?.name ?? id)
        .join(' · ');

      card.innerHTML = `
        <div class="chapter-top">
          <span class="chapter-code">${chapter.code}</span>
          <span class="chapter-status ${completed ? 'done' : chapter.comingSoon ? 'soon' : 'ready'}">
            ${completed ? '已通关 ✓' : chapter.comingSoon ? '待编写' : '可游玩'}
          </span>
        </div>
        <div class="chapter-title">${chapter.title}</div>
        <div class="chapter-sub">${chapter.subtitle}</div>
        <div class="chapter-summary">${chapter.summary}</div>
        <div class="chapter-meta">场地：${chapter.stageTag} ｜ 角色：${charNames}</div>
      `;

      if (!chapter.comingSoon) {
        card.addEventListener('click', () => this.startChapter(chapter.id));
      }
      this.chapterListEl.appendChild(card);
    }
  }

  private syncPotionButtons(): void {
    this.hpPotionCountEl.textContent = `${this.hpPotionsLeft}/${this.hpPotionsMax}`;
    this.hpPotionBtn.disabled = this.hpPotionsLeft <= 0;
    this.hpPotionBtn.classList.toggle('depleted', this.hpPotionsLeft <= 0);

    this.energyPotionCountEl.textContent = `${this.energyPotionsLeft}/${this.energyPotionsMax}`;
    this.energyPotionBtn.disabled = this.energyPotionsLeft <= 0;
    this.energyPotionBtn.classList.toggle('depleted', this.energyPotionsLeft <= 0);
  }

  private stopTypewriter(): void {
    if (this.typewriterTimer !== null) {
      window.clearInterval(this.typewriterTimer);
      this.typewriterTimer = null;
    }
  }

  private markChapterCompleted(chapterId: string): void {
    if (!this.save.completedChapterIds.includes(chapterId)) {
      this.save.completedChapterIds.push(chapterId);
      this.persistSave();
    }
  }

  private loadSave(): StoryProgressSave {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return { completedChapterIds: [] };
      const parsed = JSON.parse(raw) as StoryProgressSave;
      return {
        completedChapterIds: Array.isArray(parsed.completedChapterIds)
          ? parsed.completedChapterIds
          : [],
        lastChapterId: parsed.lastChapterId,
      };
    } catch {
      return { completedChapterIds: [] };
    }
  }

  private persistSave(): void {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      // 忽略无痕模式等存储异常
    }
  }

  private bindEvents(): void {
    this.dialogueBoxEl.addEventListener('click', () => this.advanceDialogue());
    document.getElementById('storySkipBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.skipDialogueSegment();
    });
    document.getElementById('storyBackChaptersBtn')?.addEventListener('click', (e) => {
      e.stopPropagation();
      this.openChapterSelect();
    });
    document.getElementById('storyEndingChaptersBtn')?.addEventListener('click', () => {
      this.openChapterSelect();
    });
    document.getElementById('storyEndingHomeBtn')?.addEventListener('click', () => {
      this.hooks.onExitToHome();
    });
  }
}
