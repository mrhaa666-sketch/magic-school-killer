import '../style.css';
import { FRAME_MS } from '../shared/constants';
import { getDifficultyProfile } from '../shared/pve/difficulty';
import {
  createEmptyInput,
  createInitialGameState,
  stepGame,
  type MatchInitOptions,
} from '../shared/simulation';
import { CHARACTER_PRESETS } from '../shared/skills';
import type { CharacterConfig, GameState, PlayerId } from '../shared/types';
import { computeAiInput, type OpponentMode } from './ai';
import { SoundEngine } from './audio';
import { KeyboardInputManager, mergeInputs } from './input';
import { NetworkClient } from './network';
import { PveProgressionSystem } from './pveSystem';
import { renderGame, type StageThemeId } from './renderer';
import { StoryController } from './storyController';
import { isTouchDevice, TouchInputManager } from './touch';
import { GameUIController } from './ui';

const canvas = document.getElementById('gameCanvas') as HTMLCanvasElement;
const ctx = canvas.getContext('2d');
if (!ctx) {
  throw new Error('无法初始化 Canvas 2D 上下文');
}

type TouchMode = 'auto' | 'on' | 'off';

let currentP1: CharacterConfig = CHARACTER_PRESETS.beisheng;
let currentP2: CharacterConfig = CHARACTER_PRESETS.tianxi;
let opponentMode: OpponentMode = 'boss';
let stageTheme: StageThemeId = 'rooftop';
let currentMatchOptions: MatchInitOptions = { matchRule: 'pve', bossMode: true, bossHpMultiplier: 2.4 };
let state: GameState = createInitialGameState(currentP1, currentP2, currentMatchOptions);
let showHitboxes = false;
let touchMode: TouchMode = 'auto';

// 在线对战状态
let isOnlineMatch = false;
let onlinePlayerId: PlayerId = 0;
let matchRewardSettled = false;

const soundEngine = new SoundEngine();

function isTouchActive(): boolean {
  if (touchMode === 'on') return true;
  if (touchMode === 'off') return false;
  return isTouchDevice();
}

function resetMatch(): void {
  matchRewardSettled = false;
  pveSystem.hideRewardBanner();
  if (isOnlineMatch) {
    netClient.requestRematch();
    return;
  }
  const refreshedOptions: MatchInitOptions =
    currentMatchOptions.matchRule === 'pve'
      ? {
          ...currentMatchOptions,
          difficulty: pveSystem.getDifficulty(),
          p1PveBonuses: pveSystem.getCurrentPveBonuses(),
        }
      : { ...currentMatchOptions, p1PveBonuses: undefined };
  state = createInitialGameState(currentP1, currentP2, refreshedOptions);
  if (storyController.isPotionsEnabled()) {
    storyController.resetBattlePotions();
  }
  soundEngine.resetTracking(state);
  ui.setResultVisible(false);
}

const ui = new GameUIController({
  onStartMatch: (p1, p2, mode, stage) => {
    isOnlineMatch = false;
    onlinePlayerId = 0;
    matchRewardSettled = false;
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
    storyController.leaveStoryBattle();
    currentP1 = p1;
    currentP2 = p2;
    opponentMode = mode;
    stageTheme = stage;

    if (mode === 'boss') {
      currentMatchOptions = {
        matchRule: 'pve',
        difficulty: pveSystem.getDifficulty(),
        bossMode: true,
        bossHpMultiplier: 2.4,
        p1PveBonuses: pveSystem.getCurrentPveBonuses(),
      };
      storyController.enableFreePvePotions(`Boss 试炼 · 击败弹幕首领「${p2.name}」`);
    } else if (mode === 'ai') {
      currentMatchOptions = {
        matchRule: 'pve',
        difficulty: pveSystem.getDifficulty(),
        bossMode: false,
        p1PveBonuses: pveSystem.getCurrentPveBonuses(),
      };
      storyController.enableFreePvePotions(`PVE 对战 · 击败「${p2.name}」`);
    } else if (mode === 'pvp') {
      // PVP 模式严格禁用装备与等级属性加成
      currentMatchOptions = { matchRule: 'pvp' };
    } else {
      currentMatchOptions = {
        matchRule: 'pve',
        difficulty: pveSystem.getDifficulty(),
        bossMode: false,
        p1PveBonuses: pveSystem.getCurrentPveBonuses(),
      };
    }

    state = createInitialGameState(currentP1, currentP2, currentMatchOptions);
    soundEngine.resetTracking(state);
    ui.setResultVisible(false);
  },
  onRestartMatch: () => {
    resetMatch();
  },
  onPauseChange: () => {
    // 本地暂停时主循环自动停止步进
  },
  onCycleTouch: () => {
    touchMode = touchMode === 'auto' ? 'on' : touchMode === 'on' ? 'off' : 'auto';
    applyTouchModeUI();
  },
  onToggleHitboxes: () => {
    showHitboxes = !showHitboxes;
    ui.syncHitboxLabel(showHitboxes);
  },
  onToggleAudio: () => {
    const muted = soundEngine.toggleMute();
    ui.syncAudioLabel(muted);
  },
  onOpenOnlineLobby: () => {
    netClient.connect();
  },
  onLeaveOnline: () => {
    if (isOnlineMatch) {
      isOnlineMatch = false;
    }
    netClient.leaveRoom();
  },
  onQuickMatch: (charId) => {
    netClient.quickMatch(charId);
  },
  onCreateRoom: (charId) => {
    netClient.createRoom(charId);
  },
  onJoinRoom: (roomCode, charId) => {
    netClient.joinRoom(roomCode, charId);
  },
  onOpenStory: () => {
    isOnlineMatch = false;
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
    storyController.openChapterSelect();
  },
  onStoryContinue: () => {
    pveSystem.hideRewardBanner();
    storyController.proceedAfterBattle(state.winner === 0);
  },
  onExitStory: () => {
    storyController.leaveStoryBattle();
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
  },
  onOpenDungeon: () => {
    isOnlineMatch = false;
    storyController.leaveStoryBattle();
    pveSystem.hideRewardBanner();
    pveSystem.renderDungeonScreen();
    ui.setScreen('dungeonSelect');
  },
  onOpenEquipment: () => {
    pveSystem.openEquipment();
  },
});

const pveSystem = new PveProgressionSystem({
  onLaunchDungeon: (dungeon, playerCharId) => {
    isOnlineMatch = false;
    onlinePlayerId = 0;
    matchRewardSettled = false;
    pveSystem.hideRewardBanner();
    storyController.leaveStoryBattle();
    currentP1 = CHARACTER_PRESETS[playerCharId];
    currentP2 = CHARACTER_PRESETS[dungeon.bossCharacterId];
    opponentMode = 'boss';
    stageTheme = dungeon.stage;
    currentMatchOptions = {
      matchRule: 'pve',
      difficulty: pveSystem.getDifficulty(),
      bossMode: true,
      bossHpMultiplier: dungeon.bossHpMultiplier,
      p1PveBonuses: pveSystem.getCurrentPveBonuses(),
      pveEnhancedAction: true,
    };
    storyController.enableFreePvePotions(`副本【${dungeon.difficultyTag}】${dungeon.name}`);
    state = createInitialGameState(currentP1, currentP2, currentMatchOptions);
    soundEngine.resetTracking(state);
    ui.setResultVisible(false);
    ui.setScreen('playing', true);
  },
  onOpenEquipment: () => {
    ui.setScreen('equipment');
  },
});

const storyController = new StoryController({
  onShowStorySelect: () => {
    ui.setScreen('storySelect');
  },
  onShowStoryDialogue: () => {
    ui.setScreen('storyDialogue', true);
  },
  onLaunchStoryBattle: (_chapter, node) => {
    isOnlineMatch = false;
    onlinePlayerId = 0;
    matchRewardSettled = false;
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
    currentP1 = CHARACTER_PRESETS[node.battle.playerCharacterId];
    currentP2 = CHARACTER_PRESETS[node.battle.enemyCharacterId];
    opponentMode = 'boss';
    stageTheme = node.battle.stage;
    // 副本刷到的装备与等级属性直接带入剧情模式！
    currentMatchOptions = {
      matchRule: 'pve',
      difficulty: pveSystem.getDifficulty(),
      bossMode: true,
      bossHpMultiplier: node.battle.enemyHpMultiplier ? node.battle.enemyHpMultiplier * 1.8 : 2.0,
      p1PveBonuses: pveSystem.getCurrentPveBonuses(),
      pveEnhancedAction: true,
    };
    state = createInitialGameState(currentP1, currentP2, currentMatchOptions);
    soundEngine.resetTracking(state);
    ui.setResultVisible(false);
    ui.setScreen('playing', true);
  },
  onExitToHome: () => {
    storyController.leaveStoryBattle();
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
    ui.setScreen('home', true);
  },
});

// 剧情对战药剂按钮点击绑定（点击后立刻 blur 避免抢占键盘焦点）
const hpPotionBtn = document.getElementById('hpPotionBtn') as HTMLButtonElement | null;
const energyPotionBtn = document.getElementById('energyPotionBtn') as HTMLButtonElement | null;
hpPotionBtn?.addEventListener('click', () => {
  if (ui.isPlayingActive()) storyController.useHpPotion(state);
  hpPotionBtn.blur();
});
energyPotionBtn?.addEventListener('click', () => {
  if (ui.isPlayingActive()) storyController.useEnergyPotion(state);
  energyPotionBtn.blur();
});

const netClient = new NetworkClient({
  onStatusChange: (connected, text) => {
    ui.setOnlineStatus(connected, text);
  },
  onRoomCreated: (roomCode) => {
    ui.setCreatedRoomCode(roomCode);
  },
  onWaitingMatch: (msg) => {
    ui.showOnlineMessage(msg);
  },
  onMatchStart: (_roomCode, playerId, initialState) => {
    storyController.leaveStoryBattle();
    pveSystem.clearActiveDungeon();
    pveSystem.hideRewardBanner();
    matchRewardSettled = false;
    isOnlineMatch = true;
    onlinePlayerId = playerId;
    state = initialState;
    soundEngine.resetTracking(state);
    ui.setResultVisible(false);
    ui.setScreen('playing', true);
  },
  onStateUpdate: (serverState) => {
    if (!isOnlineMatch) return;
    state = serverState;
    soundEngine.syncFromState(state);
  },
  onOpponentLeft: (msg) => {
    isOnlineMatch = false;
    ui.setScreen('onlineLobby', true);
    ui.showOnlineMessage(msg);
  },
  onError: (msg) => {
    ui.showOnlineMessage(msg);
  },
});

function applyTouchModeUI(): void {
  const active = isTouchActive();
  document.body.classList.toggle('touch-active', active);
  const touchLayer = document.getElementById('touchLayer');
  if (touchLayer) {
    touchLayer.setAttribute('aria-hidden', String(!active));
  }
  const label =
    touchMode === 'auto'
      ? active
        ? '触控: 自动(开)'
        : '触控: 自动(关)'
      : touchMode === 'on'
        ? '触控: 开'
        : '触控: 关';
  ui.syncTouchLabel(label, active);
}

const inputManager = new KeyboardInputManager((code) => {
  if (code === 'F1') {
    showHitboxes = !showHitboxes;
    ui.syncHitboxLabel(showHitboxes);
  }
  if (code === 'KeyR' && ui.getScreen() === 'playing') {
    resetMatch();
  }
});

window.addEventListener('keydown', (e) => {
  if (e.code === 'Escape' && !e.repeat && ui.getScreen() === 'playing') {
    ui.setPaused(!ui.isPaused());
    return;
  }
  if (!e.repeat && ui.getScreen() === 'title' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    ui.setScreen('home', true);
    return;
  }
  if (!e.repeat && ui.getScreen() === 'storyDialogue' && (e.code === 'Space' || e.code === 'Enter')) {
    e.preventDefault();
    storyController.handleDialogueKeyAdvance();
    return;
  }
  if (!e.repeat && ui.isPlayingActive() && storyController.isPotionsEnabled()) {
    if (e.code === 'Digit1') {
      storyController.useHpPotion(state);
    } else if (e.code === 'Digit2') {
      storyController.useEnergyPotion(state);
    }
  }
});

const touchManager = new TouchInputManager();
applyTouchModeUI();
ui.syncHitboxLabel(showHitboxes);
ui.syncAudioLabel(soundEngine.isMuted());
window.addEventListener('resize', applyTouchModeUI);

// 固定 60Hz 逻辑步进循环
let lastTime = performance.now();
let accumulator = 0;

function loop(now: number): void {
  const delta = Math.min(100, now - lastTime);
  lastTime = now;
  accumulator += delta;

  const inPlayingScreen = ui.getScreen() === 'playing';
  const inActiveBattle = ui.isPlayingActive();

  while (accumulator >= FRAME_MS) {
    if (isOnlineMatch && inPlayingScreen) {
      // 在线对战：将本地键盘与右下角扇形轮盘操作合并发送给 60Hz 权威服务端
      const kbLocal = inputManager.getPlayer1Input();
      const localInput = mergeInputs(kbLocal, touchManager.getInput());
      netClient.sendInput(localInput);
    } else if (inActiveBattle) {
      const kbP1 = inputManager.getPlayer1Input();
      const p1Input =
        opponentMode === 'spectate'
          ? computeAiInput(state, 0)
          : mergeInputs(kbP1, touchManager.getInput());
      const p2Input =
        opponentMode === 'pvp'
          ? inputManager.getPlayer2Input()
          : opponentMode === 'boss' || opponentMode === 'ai' || opponentMode === 'spectate'
            ? computeAiInput(state, 1)
            : createEmptyInput();

      stepGame(state, p1Input, p2Input);
      soundEngine.syncFromState(state);
    }
    accumulator -= FRAME_MS;
  }

  if (inPlayingScreen) {
    const isStory = storyController.isStoryBattleActive();
    const showResult = state.winner !== null && !ui.isPaused();
    ui.setResultVisible(showResult, isStory, state.winner === 0);

    // 统一胜利经验 & 副本装备掉落结算（每局只结算一次）
    if (state.winner !== null && !matchRewardSettled) {
      matchRewardSettled = true;
      if (isOnlineMatch) {
        if (state.winner === onlinePlayerId) {
          const res = pveSystem.grantExp(100, '在线 PVP 胜利');
          pveSystem.showRewardBanner(res);
        }
      } else if (state.winner === 0) {
        const activeDungeon = pveSystem.getActiveDungeon();
        if (activeDungeon) {
          const dungeonRes = pveSystem.settleDungeonVictory(activeDungeon);
          pveSystem.showRewardBanner(dungeonRes.expResult, dungeonRes.drops);
        } else if (isStory) {
          const diff = getDifficultyProfile(state.difficulty);
          const res = pveSystem.grantExp(Math.round(120 * diff.expRewardMult), `剧情对战胜利[${diff.name}]`);
          pveSystem.showRewardBanner(res);
        } else if (opponentMode === 'boss') {
          const diff = getDifficultyProfile(state.difficulty);
          const res = pveSystem.grantExp(Math.round(90 * diff.expRewardMult), `Boss 试炼胜利[${diff.name}]`);
          pveSystem.showRewardBanner(res);
        } else if (opponentMode === 'ai') {
          const diff = getDifficultyProfile(state.difficulty);
          const res = pveSystem.grantExp(Math.round(50 * diff.expRewardMult), `PVE 对战胜利[${diff.name}]`);
          pveSystem.showRewardBanner(res);
        }
      }
    }

    const myFighter = isOnlineMatch
      ? state.fighters[onlinePlayerId]
      : state.fighters[0];
    touchManager.syncHudState(myFighter, inputManager.getPlayer1Input(), state.domainClash);

    renderGame(ctx!, state, {
      showHitboxes,
      hideBottomHud: true,
      stageTheme,
    });
  }

  requestAnimationFrame(loop);
}

requestAnimationFrame(loop);
