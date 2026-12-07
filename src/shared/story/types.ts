import type { CharacterPresetId } from '../skills';

export type StoryBackgroundId = 'rooftop' | 'courtyard' | 'gym' | 'dark';

export interface StoryPortraitSlot {
  /** 对应 CHARACTER_PRESETS 中的角色 ID，用于自动取配色与默认名称 */
  characterId?: CharacterPresetId;
  /** 显示名称（可覆盖默认角色名，或用于未实装 NPC） */
  name: string;
  /** 主题配色（未指定时自动取 characterId 配色） */
  accentColor?: string;
  /** 可选自定义立绘图片 URL（留空则使用校园扁平剪影名牌） */
  avatarUrl?: string;
  /** 当前是否处于发言高亮状态 */
  active?: boolean;
}

export interface StoryChoiceOption {
  label: string;
  nextNodeId: string;
}

export interface StoryDialogueNode {
  id: string;
  type: 'dialogue';
  background?: StoryBackgroundId;
  /** 说话人名称（旁白可留空或写“旁白”） */
  speaker: string;
  speakerColor?: string;
  text: string;
  leftPortrait?: StoryPortraitSlot;
  rightPortrait?: StoryPortraitSlot;
  /** 可选多选项分支（预留给后续分支剧情） */
  choices?: StoryChoiceOption[];
  /** 下一节点 ID（留空时默认顺序跳到下一条） */
  nextNodeId?: string;
}

export interface StoryBattleConfig {
  /** 玩家操控的角色 (1P) */
  playerCharacterId: CharacterPresetId;
  /** 人机对手角色 (2P) */
  enemyCharacterId: CharacterPresetId;
  /** 战斗场地主题 */
  stage: 'rooftop' | 'courtyard' | 'gym';
  /** 战前/战斗目标提示 */
  objectiveText: string;
  /** 敌方血量倍率（默认 1.0，Boss 战可设 1.3 等） */
  enemyHpMultiplier?: number;
  /** 回血药剂可用次数（默认 2 次） */
  hpPotionCount?: number;
  /** 能量药剂可用次数（默认 2 次） */
  energyPotionCount?: number;
  /** 单瓶回血药剂回复比例（默认 0.35，即 35% 最大生命） */
  hpPotionHealRatio?: number;
  /** 单瓶能量药剂回复量（默认 6 点能量） */
  energyPotionGain?: number;
}

export interface StoryBattleNode {
  id: string;
  type: 'battle';
  title: string;
  battle: StoryBattleConfig;
  /** 胜利后跳转的节点 ID（留空默认进入下一条） */
  winNodeId?: string;
  /** 战败后可选跳转的专属分支节点 ID（留空则弹出重新挑战按钮） */
  defeatNodeId?: string;
}

export interface StoryEndingNode {
  id: string;
  type: 'ending';
  title: string;
  summary: string;
  nextChapterId?: string;
}

export type StoryNode = StoryDialogueNode | StoryBattleNode | StoryEndingNode;

export interface StoryChapter {
  id: string;
  code: string;
  title: string;
  subtitle: string;
  summary: string;
  stageTag: string;
  featuredCharacters: CharacterPresetId[];
  /** 是否尚未写入正式剧情（仅展示筹备中占位卡片） */
  comingSoon?: boolean;
  nodes: StoryNode[];
}

export interface StoryProgressSave {
  completedChapterIds: string[];
  lastChapterId?: string;
}
