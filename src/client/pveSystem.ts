import {
  DIFFICULTY_ORDER,
  DIFFICULTY_PROFILES,
  getDifficultyProfile,
  type DifficultyId,
} from '../shared/pve/difficulty';
import { DUNGEON_LIST, rollDungeonDrops, type DungeonConfig } from '../shared/pve/dungeons';
import {
  computePveBonuses,
  EQUIPMENT_BY_ID,
  getExpForNextLevel,
  RARITY_META,
  SLOT_LABEL,
  type ComputedPveBonuses,
  type EquipmentItem,
  type EquipmentSlot,
} from '../shared/pve/equipment';
import { CHARACTER_LIST, CHARACTER_PRESETS, type CharacterPresetId } from '../shared/skills';

const RPG_STORAGE_KEY = 'after_school_arena_rpg_save_v1';

interface RpgSaveData {
  level: number;
  exp: number;
  inventoryIds: string[];
  equipped: Partial<Record<EquipmentSlot, string>>;
  difficulty?: DifficultyId;
}

export interface ExpGrantResult {
  gainedExp: number;
  oldLevel: number;
  newLevel: number;
  leveledUp: boolean;
  sourceLabel: string;
}

export interface DungeonRewardResult {
  expResult: ExpGrantResult;
  drops: { item: EquipmentItem; isDuplicate: boolean }[];
}

export interface PveSystemHooks {
  onLaunchDungeon: (dungeon: DungeonConfig, playerCharId: CharacterPresetId) => void;
  onOpenEquipment: () => void;
}

const RARITY_ORDER: Record<EquipmentItem['rarity'], number> = {
  legendary: 4,
  epic: 3,
  rare: 2,
  common: 1,
};

function formatStatsLine(item: EquipmentItem): string {
  const parts: string[] = [];
  const s = item.stats;
  if (s.atkPct) parts.push(`攻击 +${Math.round(s.atkPct * 100)}%`);
  if (s.toughnessDmgPct) parts.push(`破韧 +${Math.round(s.toughnessDmgPct * 100)}%`);
  if (s.maxHpFlat) parts.push(`生命 +${s.maxHpFlat}`);
  if (s.guardFlat) parts.push(`格挡 +${s.guardFlat}`);
  if (s.energyGainPct) parts.push(`回能 +${Math.round(s.energyGainPct * 100)}%`);
  if (s.cdrPct) parts.push(`冷却 -${Math.round(s.cdrPct * 100)}%`);
  if (s.moveSpeedPct) parts.push(`移速 +${Math.round(s.moveSpeedPct * 100)}%`);
  return parts.join(' ｜ ');
}

export class PveProgressionSystem {
  private save: RpgSaveData = this.loadSave();
  private selectedDungeonCharId: CharacterPresetId = 'beisheng';
  private activeDungeon: DungeonConfig | null = null;

  // DOM 引用
  private readonly hubLevelBadge = document.getElementById('hubLevelBadge');
  private readonly hubExpFill = document.getElementById('hubExpFill');
  private readonly hubExpText = document.getElementById('hubExpText');
  private readonly hubEquipBtnCount = document.getElementById('hubEquipBtnCount');
  private readonly difficultySwitcher = document.getElementById('hubDifficultyTabs');

  private readonly dungeonCharTabs = document.getElementById('dungeonCharTabs');
  private readonly dungeonGrid = document.getElementById('dungeonGrid');

  private readonly equipSummaryEl = document.getElementById('equipStatsSummary');
  private readonly equipSlotsEl = document.getElementById('equipSlotsGrid');
  private readonly equipBagEl = document.getElementById('equipBagGrid');

  private readonly rewardPanelEl = document.getElementById('battleRewardPanel');
  private readonly rewardExpTextEl = document.getElementById('rewardExpText');
  private readonly rewardDropsEl = document.getElementById('rewardDropsList');

  constructor(private readonly hooks: PveSystemHooks) {
    this.syncLevelHud();
    this.renderDifficultyTabs();
    this.renderDungeonScreen();
    this.renderEquipmentScreen();
  }

  public getDifficulty(): DifficultyId {
    return this.save.difficulty ?? 'insider';
  }

  public setDifficulty(diff: DifficultyId): void {
    this.save.difficulty = diff;
    this.persistSave();
    this.renderDifficultyTabs();
    this.renderDungeonScreen();
  }

  private renderDifficultyTabs(): void {
    if (!this.difficultySwitcher) return;
    const cur = this.getDifficulty();
    this.difficultySwitcher.innerHTML = '';
    for (const id of DIFFICULTY_ORDER) {
      const prof = DIFFICULTY_PROFILES[id];
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `diff-tab ${cur === id ? 'active' : ''}`;
      btn.style.setProperty('--diff-color', prof.color);
      btn.title = prof.tagline;
      btn.textContent = prof.name;
      btn.addEventListener('click', () => this.setDifficulty(id));
      this.difficultySwitcher.appendChild(btn);
    }
  }

  public getActiveDungeon(): DungeonConfig | null {
    return this.activeDungeon;
  }

  public clearActiveDungeon(): void {
    this.activeDungeon = null;
  }

  public getCurrentPveBonuses(): ComputedPveBonuses {
    return computePveBonuses(this.save.equipped, this.save.level);
  }

  public getLevel(): number {
    return this.save.level;
  }

  /**
   * 统一发放经验（副本胜利 / 剧情战胜利 / 在线 PVP 胜利 / Boss 试炼胜利均可调用）
   */
  public grantExp(amount: number, sourceLabel: string): ExpGrantResult {
    const oldLevel = this.save.level;
    this.save.exp += Math.max(0, Math.round(amount));

    while (this.save.exp >= getExpForNextLevel(this.save.level)) {
      this.save.exp -= getExpForNextLevel(this.save.level);
      this.save.level += 1;
    }

    this.persistSave();
    this.syncLevelHud();
    this.renderEquipmentScreen();

    return {
      gainedExp: Math.max(0, Math.round(amount)),
      oldLevel,
      newLevel: this.save.level,
      leveledUp: this.save.level > oldLevel,
      sourceLabel,
    };
  }

  /** 副本通关结算：发放副本经验 + 随机掉落装备（重复装备自动折算 +35 经验） */
  public settleDungeonVictory(dungeon: DungeonConfig): DungeonRewardResult {
    const rolled = rollDungeonDrops(dungeon);
    const drops: { item: EquipmentItem; isDuplicate: boolean }[] = [];
    let duplicateBonusExp = 0;

    for (const item of rolled) {
      const exists = this.save.inventoryIds.includes(item.id);
      if (exists) {
        duplicateBonusExp += 35;
        drops.push({ item, isDuplicate: true });
      } else {
        this.save.inventoryIds.push(item.id);
        drops.push({ item, isDuplicate: false });
      }
    }

    const diff = getDifficultyProfile(this.getDifficulty());
    const totalExp = Math.round((dungeon.rewardExp + duplicateBonusExp) * diff.expRewardMult);
    const expResult = this.grantExp(totalExp, `副本通关[${diff.name}] · ${dungeon.name}`);
    this.renderEquipmentScreen();
    return { expResult, drops };
  }

  public showRewardBanner(
    expResult: ExpGrantResult,
    drops?: { item: EquipmentItem; isDuplicate: boolean }[],
  ): void {
    if (!this.rewardPanelEl || !this.rewardExpTextEl || !this.rewardDropsEl) return;

    const levelUpTag = expResult.leveledUp
      ? `  🎉 升级！Lv.${expResult.oldLevel} → Lv.${expResult.newLevel}`
      : `  (当前 Lv.${expResult.newLevel})`;
    this.rewardExpTextEl.textContent = `${expResult.sourceLabel}：经验 +${expResult.gainedExp} EXP${levelUpTag}`;

    this.rewardDropsEl.innerHTML = '';
    if (drops && drops.length > 0) {
      for (const entry of drops) {
        const meta = RARITY_META[entry.item.rarity];
        const chip = document.createElement('div');
        chip.className = 'reward-drop-chip';
        chip.style.borderColor = meta.color;
        chip.style.background = meta.bg;
        chip.innerHTML = `
          <span class="drop-rarity" style="color:${meta.color}">[${meta.label}·${SLOT_LABEL[entry.item.slot]}]</span>
          <strong>${entry.item.name}</strong>
          <span class="drop-extra">${entry.isDuplicate ? '已拥有 → 折算 +35 EXP' : '新入手！已存入装备库'}</span>
        `;
        this.rewardDropsEl.appendChild(chip);
      }
      this.rewardDropsEl.classList.remove('hidden');
    } else {
      this.rewardDropsEl.classList.add('hidden');
    }

    this.rewardPanelEl.classList.remove('hidden');
  }

  public hideRewardBanner(): void {
    this.rewardPanelEl?.classList.add('hidden');
  }

  public syncLevelHud(): void {
    const need = getExpForNextLevel(this.save.level);
    const pct = Math.min(100, Math.round((this.save.exp / Math.max(1, need)) * 100));
    if (this.hubLevelBadge) this.hubLevelBadge.textContent = `Lv.${this.save.level}`;
    if (this.hubExpFill) this.hubExpFill.style.width = `${pct}%`;
    if (this.hubExpText) this.hubExpText.textContent = `${this.save.exp} / ${need} EXP`;

    const equippedCount = (['weapon', 'armor', 'accessory'] as EquipmentSlot[]).filter(
      (s) => Boolean(this.save.equipped[s]),
    ).length;
    if (this.hubEquipBtnCount) {
      this.hubEquipBtnCount.textContent = `${equippedCount}/3`;
    }
  }

  private bindPortrait(imgEl: HTMLImageElement, fallbackEl: HTMLElement, charId: string): void {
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

  public renderDungeonScreen(): void {
    const selectedChar = CHARACTER_PRESETS[this.selectedDungeonCharId] ?? CHARACTER_PRESETS.beisheng;
    const glowEl = document.getElementById('dungeonPortraitGlow');
    const imgEl = document.getElementById('dungeonPortraitImg') as HTMLImageElement | null;
    const fallbackEl = document.getElementById('dungeonPortraitFallback');
    const glyphEl = document.getElementById('dungeonPortraitGlyph');
    const nameEl = document.getElementById('dungeonCharName');
    const tagEl = document.getElementById('dungeonCharTag');
    const statsEl = document.getElementById('dungeonCharStats');

    if (glowEl) {
      glowEl.style.background = `radial-gradient(circle at 50% 45%, ${selectedChar.accentColor}66, ${selectedChar.primaryColor}33 55%, transparent 78%)`;
    }
    if (fallbackEl && glyphEl && imgEl) {
      fallbackEl.style.borderColor = selectedChar.accentColor;
      fallbackEl.style.background = `radial-gradient(circle at 35% 30%, ${selectedChar.accentColor}55, ${selectedChar.primaryColor}cc)`;
      glyphEl.textContent = selectedChar.name.slice(-1);
      this.bindPortrait(imgEl, fallbackEl, selectedChar.id);
    }
    if (nameEl) nameEl.textContent = selectedChar.name;
    if (tagEl) tagEl.textContent = selectedChar.roleTag;
    if (statsEl) {
      const b = this.getCurrentPveBonuses();
      const hpMax = Math.round(selectedChar.maxHp * b.maxHpMult) + b.maxHpFlat;
      const guardMax = Math.round((selectedChar.baseGuardGauge ?? 100) * b.guardMult) + b.guardFlat;
      statsEl.innerHTML = `
        <span class="cs-stat-pill">HP <strong>${hpMax}</strong></span>
        <span class="cs-stat-pill">护盾 <strong>${guardMax}</strong></span>
        <span class="cs-stat-pill">攻击 <strong>+${Math.round((b.atkMult - 1) * 100)}%</strong></span>
      `;
    }

    if (this.dungeonCharTabs) {
      this.dungeonCharTabs.innerHTML = '';
      for (const c of CHARACTER_LIST) {
        const isSelected = c.id === this.selectedDungeonCharId;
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
        this.bindPortrait(slotImg, slotGlyph, c.id);
        btn.addEventListener('click', () => {
          this.selectedDungeonCharId = c.id as CharacterPresetId;
          this.renderDungeonScreen();
        });
        this.dungeonCharTabs.appendChild(btn);
      }
    }

    if (!this.dungeonGrid) return;
    this.dungeonGrid.innerHTML = '';

    for (const dungeon of DUNGEON_LIST) {
      const bossName = CHARACTER_PRESETS[dungeon.bossCharacterId]?.name ?? dungeon.bossCharacterId;
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'dungeon-card';
      card.innerHTML = `
        <div class="dungeon-top">
          <span class="dungeon-diff" style="background:${dungeon.difficultyColor}">${dungeon.difficultyTag}</span>
          <span class="dungeon-rec">推荐 Lv.${dungeon.recommendedLevel}</span>
        </div>
        <div class="dungeon-title">${dungeon.name}</div>
        <div class="dungeon-sub">${dungeon.subtitle}</div>
        <div class="dungeon-meta">
          <span>首领：${bossName} (${dungeon.bossHpMultiplier}x HP)</span>
          <span>奖励：+${dungeon.rewardExp} EXP · 掉落 ${dungeon.dropCount} 件装备</span>
        </div>
      `;
      card.addEventListener('click', () => {
        this.activeDungeon = dungeon;
        this.hooks.onLaunchDungeon(dungeon, this.selectedDungeonCharId);
      });
      this.dungeonGrid.appendChild(card);
    }
  }

  public renderEquipmentScreen(): void {
    this.syncLevelHud();
    const b = this.getCurrentPveBonuses();

    if (this.equipSummaryEl) {
      const hpPct = Math.round((b.maxHpMult - 1) * 100);
      const guardPct = Math.round((b.guardMult - 1) * 100);
      this.equipSummaryEl.innerHTML = `
        <div class="stat-pill">等级 <strong>Lv.${this.save.level}</strong></div>
        <div class="stat-pill">生命 <strong>+${hpPct}% / +${b.maxHpFlat}</strong></div>
        <div class="stat-pill">攻击 <strong>+${Math.round((b.atkMult - 1) * 100)}%</strong></div>
        <div class="stat-pill">破韧 <strong>+${Math.round((b.toughnessDmgMult - 1) * 100)}%</strong></div>
        <div class="stat-pill">格挡 <strong>+${guardPct}% / +${b.guardFlat}</strong></div>
        <div class="stat-pill">回能 <strong>+${Math.round((b.energyGainMult - 1) * 100)}%</strong></div>
        <div class="stat-pill">冷却 <strong>-${Math.round((1 - b.cooldownMult) * 100)}%</strong></div>
        <div class="stat-pill">移速 <strong>+${Math.round((b.moveSpeedMult - 1) * 100)}%</strong></div>
      `;
    }

    if (this.equipSlotsEl) {
      this.equipSlotsEl.innerHTML = '';
      for (const slot of ['weapon', 'armor', 'accessory'] as EquipmentSlot[]) {
        const eqId = this.save.equipped[slot];
        const item = eqId ? EQUIPMENT_BY_ID[eqId] : undefined;
        const card = document.createElement('div');
        card.className = `equip-slot-card ${item ? 'filled' : 'empty'}`;
        if (item) {
          const meta = RARITY_META[item.rarity];
          card.style.borderColor = meta.color;
          card.innerHTML = `
            <div class="equip-slot-head">
              <span class="equip-slot-label">${SLOT_LABEL[slot]}</span>
              <span class="equip-rarity-tag" style="background:${meta.bg}; color:${meta.color}">${meta.label}</span>
            </div>
            <div class="equip-item-name">${item.name}</div>
            <div class="equip-item-stats">${formatStatsLine(item)}</div>
            <button type="button" class="mini-btn unequip-btn">卸下</button>
          `;
          card.querySelector('.unequip-btn')?.addEventListener('click', () => {
            delete this.save.equipped[slot];
            this.persistSave();
            this.renderEquipmentScreen();
          });
        } else {
          card.innerHTML = `
            <div class="equip-slot-head">
              <span class="equip-slot-label">${SLOT_LABEL[slot]}</span>
              <span class="equip-rarity-tag">未穿戴</span>
            </div>
            <div class="equip-empty-hint">点击下方背包中的${SLOT_LABEL[slot]}即可穿戴</div>
          `;
        }
        this.equipSlotsEl.appendChild(card);
      }
    }

    if (this.equipBagEl) {
      this.equipBagEl.innerHTML = '';
      const ownedItems = this.save.inventoryIds
        .map((id) => EQUIPMENT_BY_ID[id])
        .filter((x): x is EquipmentItem => Boolean(x))
        .sort((a, bItem) => RARITY_ORDER[bItem.rarity] - RARITY_ORDER[a.rarity]);

      for (const item of ownedItems) {
        const meta = RARITY_META[item.rarity];
        const isEquipped = this.save.equipped[item.slot] === item.id;
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = `equip-bag-card ${isEquipped ? 'equipped' : ''}`;
        btn.style.borderColor = meta.color;
        btn.innerHTML = `
          <div class="equip-slot-head">
            <span class="equip-rarity-tag" style="background:${meta.bg}; color:${meta.color}">${meta.label} · ${SLOT_LABEL[item.slot]}</span>
            ${isEquipped ? '<span class="equipped-badge">已穿戴</span>' : ''}
          </div>
          <div class="equip-item-name">${item.name}</div>
          <div class="equip-item-stats">${formatStatsLine(item)}</div>
          <div class="equip-item-desc">${item.description}</div>
        `;
        btn.addEventListener('click', () => {
          if (isEquipped) {
            delete this.save.equipped[item.slot];
          } else {
            this.save.equipped[item.slot] = item.id;
          }
          this.persistSave();
          this.renderEquipmentScreen();
        });
        this.equipBagEl.appendChild(btn);
      }
    }
  }

  public openEquipment(): void {
    this.renderEquipmentScreen();
    this.hooks.onOpenEquipment();
  }

  private loadSave(): RpgSaveData {
    const defaultSave: RpgSaveData = {
      level: 1,
      exp: 0,
      inventoryIds: ['wp_campus_baton', 'ar_student_blazer', 'ac_milk_charm'],
      equipped: { weapon: 'wp_campus_baton' },
      difficulty: 'insider',
    };
    try {
      const raw = window.localStorage.getItem(RPG_STORAGE_KEY);
      if (!raw) return defaultSave;
      const parsed = JSON.parse(raw) as Partial<RpgSaveData>;
      const validDiff: DifficultyId =
        parsed.difficulty === 'beginner' ||
        parsed.difficulty === 'insider' ||
        parsed.difficulty === 'reverser'
          ? parsed.difficulty
          : 'insider';
      return {
        level: typeof parsed.level === 'number' && parsed.level >= 1 ? Math.floor(parsed.level) : 1,
        exp: typeof parsed.exp === 'number' && parsed.exp >= 0 ? Math.floor(parsed.exp) : 0,
        inventoryIds:
          Array.isArray(parsed.inventoryIds) && parsed.inventoryIds.length > 0
            ? parsed.inventoryIds
            : defaultSave.inventoryIds,
        equipped: parsed.equipped && typeof parsed.equipped === 'object' ? parsed.equipped : {},
        difficulty: validDiff,
      };
    } catch {
      return defaultSave;
    }
  }

  private persistSave(): void {
    try {
      window.localStorage.setItem(RPG_STORAGE_KEY, JSON.stringify(this.save));
    } catch {
      // 忽略无痕模式存储异常
    }
  }
}
