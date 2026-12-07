import type { StoryChapter } from './types';

/**
 * 剧情模式章节注册表
 * 后续编写正式剧情时，直接修改此文件或拆分独立章节文件后导出加入 STORY_CHAPTERS 即可。
 */
export const STORY_CHAPTERS: StoryChapter[] = [
  {
    id: 'prologue_demo',
    code: 'PROLOGUE',
    title: '序章 · 放学后的邀约（框架示例）',
    subtitle: '天台偶遇与初次交锋',
    summary: '用于验证剧情对话、剧情对战（含回血/能量药剂各 2 次）与通关存档的占位示例章节，后续可直接替换为正式剧本。',
    stageTag: '放学后天台',
    featuredCharacters: ['beisheng', 'tianxi'],
    nodes: [
      {
        id: 'p0_1',
        type: 'dialogue',
        background: 'rooftop',
        speaker: '旁白',
        speakerColor: '#94a3b8',
        text: '放学后的钟声刚刚落下，夕阳把校园天台的铁丝网染成一片金橘色。',
        leftPortrait: { characterId: 'beisheng', name: '南城 北笙', active: false },
      },
      {
        id: 'p0_2',
        type: 'dialogue',
        background: 'rooftop',
        speaker: '月城 恬溪',
        speakerColor: '#c4b5fd',
        text: '（占位台词）既然在天台碰上了，就顺便切磋一场吧。小心别被我的音波拉开距离哦。',
        leftPortrait: { characterId: 'beisheng', name: '南城 北笙', active: false },
        rightPortrait: { characterId: 'tianxi', name: '月城 恬溪', active: true },
      },
      {
        id: 'p0_3',
        type: 'dialogue',
        background: 'rooftop',
        speaker: '南城 北笙',
        speakerColor: '#38bdf8',
        text: '（占位台词）正合我意！剧情对战中随身带了 2 瓶回血药剂和 2 瓶能量药剂（按 1 / 2 或点击按钮使用），随时可以开打！',
        leftPortrait: { characterId: 'beisheng', name: '南城 北笙', active: true },
        rightPortrait: { characterId: 'tianxi', name: '月城 恬溪', active: false },
      },
      {
        id: 'p0_battle_1',
        type: 'battle',
        title: '剧情战 · 夕阳天台的切磋',
        battle: {
          playerCharacterId: 'beisheng',
          enemyCharacterId: 'tianxi',
          stage: 'rooftop',
          objectiveText: '操控「南城 北笙」击败「月城 恬溪」',
          enemyHpMultiplier: 1.0,
          hpPotionCount: 2,
          energyPotionCount: 2,
          hpPotionHealRatio: 0.35,
          energyPotionGain: 6,
        },
        winNodeId: 'p0_4',
      },
      {
        id: 'p0_4',
        type: 'dialogue',
        background: 'rooftop',
        speaker: '月城 恬溪',
        speakerColor: '#c4b5fd',
        text: '（战后占位台词）不错嘛，比我想象的还能打。下次再继续吧。',
        leftPortrait: { characterId: 'beisheng', name: '南城 北笙', active: false },
        rightPortrait: { characterId: 'tianxi', name: '月城 恬溪', active: true },
      },
      {
        id: 'p0_end',
        type: 'ending',
        title: '序章通关 · 框架验证完成',
        summary: '你已完整跑通「选章 → 对话演出 → 剧情对战（回血/能量药剂） → 战后剧情 → 通关存档」流程，后续只需在 chapters.ts 中填入正式剧本即可。',
      },
    ],
  },
  {
    id: 'chapter_1_placeholder',
    code: 'CHAPTER 01',
    title: '第一章 · 待编写',
    subtitle: '敬请期待正式剧本',
    summary: '预留章节槽位，后续写好第一章剧本后将 comingSoon 移除并填入 nodes 即可解锁游玩。',
    stageTag: '樱花中庭',
    featuredCharacters: ['tianxi', 'beisheng'],
    comingSoon: true,
    nodes: [],
  },
];

export function getStoryChapterById(id: string): StoryChapter | undefined {
  return STORY_CHAPTERS.find((c) => c.id === id);
}
