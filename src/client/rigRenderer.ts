import { PERFECT_GUARD_FRAMES } from '../shared/constants';
import { getFighterMove } from '../shared/skills';
import type { Fighter, GameState } from '../shared/types';

interface RigPose {
  // 整体偏移与倾角 (rad)
  rootX: number;
  rootY: number;
  bodyLean: number; // 正值向前倾，负值向后仰
  headTilt: number;

  // 左腿(后) / 右腿(前)：相对垂直向下的角度，正值向前迈，负值向后蹬
  backHip: number;
  backKnee: number; // 正值向后弯折
  frontHip: number;
  frontKnee: number;

  // 左臂(后) / 右臂(前，持奶瓶手)：相对垂直向下的角度，正值向前抬，负值向后摆
  backShoulder: number;
  backElbow: number; // 正值向前弯曲
  frontShoulder: number;
  frontElbow: number;

  // 奶瓶状态
  bottleVisible: boolean;
  bottleScale: number;
  // 若 grounded=true 则奶瓶直接按世界局部坐标放置在前方地面(用于 3A 砸地 / 4A 瓶尾前喷)
  bottleGrounded?: boolean;
  bottleGroundX?: number;
  bottleGroundY?: number;
  bottleAngleOffset: number; // 相对前臂或地面的额外角度 (rad)

  // 月城 恬溪开大后的银紫音符长剑
  swordVisible?: boolean;
  swordAngleOffset?: number;

  // 泷泽 辰的黑金太刀（1A~3A、技能2、近战佩剑格挡时拔出）
  katanaVisible?: boolean;
  katanaAngleOffset?: number;

  // 琴吹 未夜的战术短刀（分正反手握姿）与卡其色 M45A1 手枪
  daggerVisible?: boolean;
  daggerReverseGrip?: boolean;
  daggerAngleOffset?: number;
  pistolVisible?: boolean;
  pistolAngleOffset?: number;

  // 晓月 鴣糸的银黑冰蓝重剑（常态单手拖行，释放空间斩时可顿插地面）
  greatswordVisible?: boolean;
  greatswordAngleOffset?: number;
  greatswordGrounded?: boolean;
  greatswordGroundX?: number;
  greatswordGroundY?: number;

  // 表情
  expression: 'calm' | 'focused' | 'hurt' | 'happy';
}

const DEG = Math.PI / 180;
const SOFT_EDGE = 'rgba(15, 23, 42, 0.18)';

function lerp(a: number, b: number, t: number): number {
  const ct = Math.max(0, Math.min(1, t));
  return a + (b - a) * ct;
}

function easeOutCubic(t: number): number {
  const ct = Math.max(0, Math.min(1, t));
  return 1 - Math.pow(1 - ct, 3);
}

function easeInOutQuad(t: number): number {
  const ct = Math.max(0, Math.min(1, t));
  return ct < 0.5 ? 2 * ct * ct : 1 - Math.pow(-2 * ct + 2, 2) / 2;
}

function getPalette(f: Fighter) {
  if (f.config.visualStyle === 'miya') {
    return {
      hair: '#4A4952', // 灰黑微卷中长发
      hairDark: '#2E2D35',
      hairHi: '#7C7A88',
      eye: '#8BA892', // 冷灰绿瞳
      skin: '#F7EAE6',
      skinShade: '#DFC7C1',
      blazer: '#2B2E36', // 深炭黑军装与斗篷
      blazerDark: '#1C1E24',
      piping: '#9BB89F', // 发尾青绿 / 领口滚边与橄榄叶徽章
      vest: '#23262E',
      shirt: '#1E2026',
      tie: '#9BB89F',
      tieStripe: '#C2A679',
      pants: '#22242B', // 深黑作战裤
      pantsDark: '#16181E',
      skirt: '',
      bow: '',
      shoe: '#14161B', // 系带军靴
      isBeisheng: false,
      isTianxi: false,
      isChen: false,
      isMiya: true,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: false,
      isGumi: false,
    };
  }
  if (f.config.visualStyle === 'maomao') {
    const domainOn = f.domainFrames > 0;
    return {
      hair: '#E99E64', // 橘金毛茸茸短发
      hairDark: '#C97B46',
      hairHi: '#FBD2A6',
      eye: '#5B9BD5', // 清澈天蓝眼眸
      skin: '#FCECE4',
      skinShade: '#E8CDC2',
      blazer: '#E8BE5A', // 鹅黄短款拉链外套
      blazerDark: '#C99B3B',
      piping: domainOn ? '#F472B6' : '#F5EFE2', // 常态米白罗纹 / 领域星云彩光点缀
      vest: '#E8BE5A',
      shirt: '#FAF8F5', // 白色内搭
      tie: domainOn ? '#38BDF8' : '#FACC15', // 胸口五角星拉链坠（常态金 / 领域彩）
      tieStripe: '#FEF08A',
      pants: '#F5F0E6', // 米白中筒袜
      pantsDark: '#DFD6C7',
      skirt: '#E2B652', // 鹅黄百褶裙
      bow: '#F4D4A8', // 猫耳内侧绒毛
      shoe: '#7C4D30', // 棕色玛丽珍皮鞋
      isBeisheng: false,
      isTianxi: false,
      isChen: false,
      isMiya: false,
      isMaomao: true,
      maomaoDomain: domainOn,
      isHuihuiku: false,
      isGumi: false,
    };
  }
  if (f.config.visualStyle === 'huihuiku') {
    return {
      hair: '#7C5848', // 栗棕微卷中短发
      hairDark: '#593D31',
      hairHi: '#A8826E',
      eye: '#D99B38', // 琥珀金瞳
      skin: '#FCECE4',
      skinShade: '#E6CCC1',
      blazer: '#3E5C43', // 森系墨绿披风
      blazerDark: '#2C4230',
      piping: '#E5C158', // 世界树鎏金绣纹
      vest: '#2B3040', // 深炭蓝收腰裙甲
      shirt: '#F3EFE6', // 白色领口与内衬裙
      tie: '#E5C158', // 胸口金色世界树圆扣
      tieStripe: '#A3D977', // 翠绿嫩叶
      pants: '#4A3222', // 深棕短靴
      pantsDark: '#352216',
      skirt: '#2B3040', // 深炭蓝不对称开叉裙摆
      bow: '#6B4C35', // 暖棕活木树藤
      shoe: '#4A3222', // 深棕系带短靴
      isBeisheng: false,
      isTianxi: false,
      isChen: false,
      isMiya: false,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: true,
      isGumi: false,
    };
  }
  if (f.config.visualStyle === 'gumi') {
    const domainOn = f.domainFrames > 0;
    return {
      hair: '#E6E8F2', // 银白微卷中长发
      hairDark: '#B5BACD',
      hairHi: '#FFFFFF',
      eye: '#8B74D6', // 冷淡紫罗兰瞳
      skin: '#F9ECE9',
      skinShade: '#E2CBC6',
      blazer: '#E4E7F0', // 白色/银灰高领长款机能风衣
      blazerDark: '#BCC2D4',
      piping: domainOn ? '#A78BFA' : '#7DD3FC', // 冰蓝挑染与导能纹（领域态泛空间紫）
      vest: '#262330', // 黑色系带束腰内搭
      shirt: '#1E1B26',
      tie: '#883344', // 酒红垂坠缎带
      tieStripe: '#C4B5FD', // 兽耳淡紫内绒
      pants: '#343040', // 深灰过膝丝袜
      pantsDark: '#23202E',
      skirt: '#3A3848', // 深灰百褶短裙
      bow: '#262330', // 深灰肩带皮扣
      shoe: '#E6E8F0', // 白黑系带短靴
      isBeisheng: false,
      isTianxi: false,
      isChen: false,
      isMiya: false,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: false,
      isGumi: true,
    };
  }
  if (f.config.visualStyle === 'chen') {
    return {
      hair: '#E6E4EC',
      hairDark: '#B8B5C6',
      hairHi: '#FFFFFF',
      eye: '#60A5FA',
      skin: '#F9EAE6',
      skinShade: '#E2C9C3',
      blazer: '#EEF1F7', // 白底和风宽袖羽织
      blazerDark: '#C9D0DE',
      piping: '#27304F', // 深靛蓝交领与水手披肩
      vest: '#27304F',
      shirt: '#FFFFFF',
      tie: '#9F1239', // 暗红梅花结绳与流苏
      tieStripe: '#F4B6C2',
      pants: '#1D2234', // 深蓝黑金边长靴
      pantsDark: '#131624',
      skirt: '#252E4A', // 深靛蓝百褶短裙
      bow: '#6B6878', // 深灰垂耳配色
      shoe: '#131624',
      isBeisheng: false,
      isTianxi: false,
      isChen: true,
      isMiya: false,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: false,
      isGumi: false,
    };
  }
  if (f.config.visualStyle === 'tianxi') {
    return {
      hair: '#C8BFD8',
      hairDark: '#A599BD',
      hairHi: '#ECE7F6',
      eye: '#6B7FA6',
      skin: '#F9E8E2',
      skinShade: '#E4C8C0',
      blazer: '#2A293D',
      blazerDark: '#1A1929',
      piping: '#D4D8E4',
      vest: '#232236',
      shirt: '#F8FAFC',
      tie: '#2E3458',
      tieStripe: '#CBD5E1',
      pants: '#23212E', // 过膝黑长筒袜
      pantsDark: '#171520',
      skirt: '#3E3859', // 紫灰格纹百褶短裙
      bow: '#1E1D2E', // 脑后深色蝴蝶结
      shoe: '#15151E',
      isBeisheng: false,
      isTianxi: true,
      isChen: false,
      isMiya: false,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: false,
      isGumi: false,
    };
  }
  if (f.config.visualStyle === 'beisheng') {
    return {
      hair: '#2B263B',
      hairDark: '#191526',
      hairHi: '#5A5278',
      eye: '#6E698A',
      skin: '#F7E4DC',
      skinShade: '#DFC3BA',
      blazer: '#2D2B40',
      blazerDark: '#191826',
      piping: '#D2D6E2',
      vest: '#232238',
      shirt: '#F8FAFC',
      tie: '#2C2845',
      tieStripe: '#CBD5E1',
      pants: '#28263A',
      pantsDark: '#181726',
      skirt: '',
      bow: '',
      shoe: '#15151E',
      isBeisheng: true,
      isTianxi: false,
      isChen: false,
      isMiya: false,
      isMaomao: false,
      maomaoDomain: false,
      isHuihuiku: false,
      isGumi: false,
    };
  }
  return {
    hair: f.id === 0 ? '#1E3A8A' : '#311B35',
    hairDark: '#111827',
    hairHi: '#64748B',
    eye: f.config.accentColor,
    skin: '#F7E4DC',
    skinShade: '#DFC3BA',
    blazer: f.config.primaryColor,
    blazerDark: '#111827',
    piping: '#E2E8F0',
    vest: '#1E293B',
    shirt: '#F8FAFC',
    tie: f.config.accentColor,
    tieStripe: '#FFFFFF',
    pants: '#1E293B',
    pantsDark: '#0F172A',
    skirt: '',
    bow: '',
    shoe: '#111827',
    isBeisheng: false,
    isTianxi: false,
    isChen: false,
    isMiya: false,
    isMaomao: false,
    maomaoDomain: false,
    isHuihuiku: false,
    isGumi: false,
  };
}

/** 北笙专属动作张力后处理：仅视觉放大/预备/回弹，不触碰任何战斗帧数与判定 */
function enhanceBeishengPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const q: RigPose = { ...p };
  // 整体肢体幅度放大，姿态更舒展
  q.bodyLean = p.bodyLean * 1.2;
  q.backHip = p.backHip * 1.12;
  q.frontHip = p.frontHip * 1.12;
  q.backShoulder = p.backShoulder * 1.1;
  q.frontShoulder = p.frontShoulder * 1.1;
  // 头部反向跟随躯干（头发和视线慢半拍的拉扯感）
  q.headTilt = p.headTilt - p.bodyLean * 0.28;
  if (f.state === 'attack') {
    const sf = f.stateFrame;
    // 出手前 4 帧：肩髋先拧后压，形成蓄势；之后躯干前冲拉长
    if (sf < 4) {
      const t = (4 - sf) / 4;
      q.bodyLean -= 7 * DEG * t;
      q.backShoulder -= 12 * DEG * t;
      q.rootY += 2 * t;
    } else {
      q.bodyLean += 5 * DEG * Math.max(0, 1 - (sf - 4) / 10);
      q.rootX += 3 * Math.max(0, 1 - (sf - 4) / 8);
    }
  } else if (f.state === 'idle') {
    // 待机放松侧肩，膝盖轻微松弛
    const sway = Math.sin(gf * 0.05);
    q.backKnee = p.backKnee + 3 * DEG + sway * 1.5 * DEG;
    q.frontKnee = p.frontKnee + 3 * DEG - sway * 1.5 * DEG;
  }
  return q;
}

/** 月城 恬溪专属动作张力后处理：仅视觉放大/蓄势/回弹，绝不触碰任何战斗帧数与判定 */
function enhanceTianxiPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const swordOn = f.formFrames > 0;
  const q: RigPose = { ...p };

  // 常态舒展优雅 / 音剑凌厉张力
  const leanMult = swordOn ? 1.24 : 1.16;
  const hipMult = swordOn ? 1.15 : 1.1;
  const armMult = swordOn ? 1.16 : 1.14;
  q.bodyLean = p.bodyLean * leanMult;
  q.backHip = p.backHip * hipMult;
  q.frontHip = p.frontHip * hipMult;
  q.backShoulder = p.backShoulder * armMult;
  q.frontShoulder = p.frontShoulder * armMult;
  // 头部轻微反向跟随，拉出长发与视线滞后感
  q.headTilt = p.headTilt - p.bodyLean * 0.26;

  if (f.state === 'attack' && f.currentSkill) {
    const sf = f.stateFrame;
    if (swordOn && (f.currentSkill.startsWith('atk') || f.currentSkill === 'airAtk')) {
      const isFinisher = f.currentSkill === 'atk5';
      // 音剑斩击：前 4 帧拉弓蓄势，随后前探挥斩，收招轻回弹
      if (sf < 4) {
        const t = (4 - sf) / 4;
        q.bodyLean -= (isFinisher ? 11 : 7.5) * DEG * t;
        q.rootY += (isFinisher ? 3.5 : 2) * t;
        q.swordAngleOffset = (p.swordAngleOffset ?? 0) - (isFinisher ? 18 : 12) * DEG * t;
      } else {
        const burst = Math.max(0, 1 - (sf - 4) / (isFinisher ? 12 : 9));
        q.bodyLean += (isFinisher ? 8 : 5) * DEG * burst;
        q.rootX += (isFinisher ? 7 : 4) * burst;
        q.swordAngleOffset = (p.swordAngleOffset ?? 0) + (isFinisher ? 14 : 8) * DEG * burst;
      }
    } else {
      // 常态指挥手势：前 3 帧轻收蓄势，随后优雅推出/上撩拉长
      if (sf < 3) {
        const t = (3 - sf) / 3;
        q.bodyLean -= 5 * DEG * t;
        q.rootY += 1.8 * t;
      } else {
        const follow = Math.max(0, 1 - (sf - 3) / 10);
        q.rootX += 2.6 * follow;
        q.bodyLean += 3.5 * DEG * follow;
      }
    }
  } else if (f.state === 'guard') {
    // 格挡稳固微沉重心
    q.rootY += 2.2;
    q.frontKnee = p.frontKnee + 5 * DEG;
    q.backKnee = p.backKnee + 4 * DEG;
  } else if (f.state === 'idle') {
    const sway = Math.sin(gf * (swordOn ? 0.09 : 0.06));
    q.backKnee = p.backKnee + 2.5 * DEG + sway * 1.4 * DEG;
    q.frontKnee = p.frontKnee + 2.5 * DEG - sway * 1.4 * DEG;
    if (swordOn) {
      q.swordAngleOffset = (p.swordAngleOffset ?? -20 * DEG) + sway * 4 * DEG;
    }
  }
  return q;
}

/** 泷泽 辰专属动作张力后处理：拔刀蓄势/出刀拉伸、指挥猫爪反作用力、格挡沉心与虚弱微疲态 */
function enhanceChenPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const isWeakened = f.weakenedFrames > 0;
  const q: RigPose = { ...p };

  // 整体动作幅度放大 + 头部反向滞后（银发马尾与垂耳跟随感）
  q.bodyLean = p.bodyLean * 1.18;
  q.backHip = p.backHip * 1.12;
  q.frontHip = p.frontHip * 1.12;
  q.backShoulder = p.backShoulder * 1.12;
  q.frontShoulder = p.frontShoulder * 1.12;
  q.headTilt = p.headTilt - p.bodyLean * 0.28;

  if (f.state === 'attack' && f.currentSkill) {
    const sf = f.stateFrame;
    const move = getFighterMove(f, f.currentSkill);
    const isSwordMove =
      f.currentSkill === 'atk1' ||
      f.currentSkill === 'atk2' ||
      f.currentSkill === 'atk3' ||
      f.currentSkill === 'airAtk' ||
      f.currentSkill === 'skill2';

    if (isSwordMove) {
      const isIai = f.currentSkill === 'atk1' || f.currentSkill === 'skill2';
      if (sf < move.activeStart) {
        const t = sf / Math.max(1, move.activeStart);
        q.rootY += (isIai ? 3.5 : 1.8) * t;
        q.bodyLean += (isIai ? 6 : -6) * DEG * t;
        q.katanaAngleOffset = (p.katanaAngleOffset ?? 0) - 10 * DEG * t;
      } else if (sf <= move.activeEnd) {
        const burst = Math.max(0, 1 - (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 2));
        q.rootX += (f.currentSkill === 'skill2' ? 7 : 4.5) * burst;
        q.bodyLean += (f.currentSkill === 'atk3' ? 7 : 5) * DEG * burst;
        q.katanaAngleOffset = (p.katanaAngleOffset ?? 0) + 12 * DEG * burst;
      }
    } else if (!isWeakened) {
      // 猫爪指挥系：蓄力微仰 -> 猛挥/砸地瞬间前压回弹
      if (f.currentSkill === 'skill1' && sf >= 23 && sf <= 28) {
        const slamT = 1 - (sf - 23) / 5;
        q.rootY += 4.5 * slamT;
        q.rootX += 5 * slamT;
        q.bodyLean += 8 * DEG * slamT;
      } else if (f.currentSkill === 'skill3') {
        const hitSlam =
          (sf >= 24 && sf <= 28) || (sf >= 38 && sf <= 42) || (sf >= 52 && sf <= 57);
        if (hitSlam) {
          q.rootY += 4.2;
          q.bodyLean += 9 * DEG;
        }
      } else if (sf < move.activeStart) {
        const t = sf / Math.max(1, move.activeStart);
        q.bodyLean -= 5 * DEG * t;
      } else if (sf <= move.activeEnd) {
        const burst = Math.max(0, 1 - (sf - move.activeStart) / 9);
        q.rootX += 5 * burst;
        q.bodyLean += 6 * DEG * burst;
      }
    }
  } else if (f.state === 'guard') {
    const isRanged = f.lastGuardMode === 'ranged' && !isWeakened;
    q.rootY += isRanged ? 1.5 : 3.2;
    q.frontKnee = p.frontKnee + (isRanged ? 3 : 7) * DEG;
    q.backKnee = p.backKnee + (isRanged ? 3 : 6) * DEG;
    if (!isRanged) {
      q.katanaAngleOffset = (p.katanaAngleOffset ?? -18 * DEG) - 16 * DEG;
    }
  } else if (f.state === 'idle') {
    const sway = Math.sin(gf * (isWeakened ? 0.11 : 0.065));
    q.backKnee = p.backKnee + 2.5 * DEG + sway * 1.4 * DEG;
    q.frontKnee = p.frontKnee + 2.5 * DEG - sway * 1.4 * DEG;
    if (isWeakened) {
      // 15s 虚弱期轻微喘息疲态，姿态一目了然
      q.bodyLean += (4 + Math.abs(sway) * 2.2) * DEG;
      q.rootY += 2.4 + sway * 1.4;
      q.headTilt += 4 * DEG;
    }
  }
  return q;
}

/** 琴吹 未夜专属动作张力后处理：正反手重心区分、切态甩腕、三连砍/十字斩躯干拧转、M45A1后坐力回弹（纯表现层） */
function enhanceMiyaPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const isForward = f.stance === 'forward';
  const q: RigPose = { ...p };

  // 正手稳重舒展、反手低重心迅捷
  const leanMult = isForward ? 1.24 : 1.18;
  const hipMult = isForward ? 1.14 : 1.12;
  const armMult = isForward ? 1.16 : 1.14;
  q.bodyLean = p.bodyLean * leanMult;
  q.backHip = p.backHip * hipMult;
  q.frontHip = p.frontHip * hipMult;
  q.backShoulder = p.backShoulder * armMult;
  q.frontShoulder = p.frontShoulder * armMult;
  // 头部反向跟随躯干，带出鸭舌帽与青绿挑染发尾的滞后张力
  q.headTilt = p.headTilt - p.bodyLean * 0.28;

  if (f.state === 'attack' && f.currentSkill) {
    const sf = f.stateFrame;
    const move = getFighterMove(f, f.currentSkill);

    if (f.currentSkill === 'skill1') {
      // 切态甩腕：短促轻弹重心 + 头部微压
      const snap = Math.sin(Math.min(1, sf / 8) * Math.PI);
      q.rootY -= snap * 2.5;
      q.headTilt -= snap * 5 * DEG;
    } else if (f.currentSkill === 'skill2') {
      if (f.parryActiveFrames > 0) {
        // 1.0s 招架警戒：低重心稳固架刀，带克制呼吸张力
        const taut = Math.sin(gf * 0.24) * 1.1;
        q.rootY += 2.2 + taut * 0.5;
        q.frontKnee += 5 * DEG;
        q.backKnee += 4 * DEG;
      } else {
        // 空招 18 帧收刀硬直：重心略前泄、卸力收刀
        q.bodyLean += 5 * DEG;
        q.headTilt += 4 * DEG;
      }
    } else if (f.currentSkill === 'skill3') {
      if (f.lastSkill3WasShot) {
        // M45A1 点射：保证正反手枪口高度一致；开枪帧(sf=3)平举对准 (50,-96)，随后后坐力回弹
        q.bodyLean = p.bodyLean * 1.1;
        q.frontShoulder = p.frontShoulder;
        const kick = sf >= 3 ? Math.max(0, 1 - (sf - 3) / 6) : 0;
        q.rootX -= kick * 3.5;
        q.bodyLean -= kick * 6 * DEG;
        q.headTilt += kick * 5 * DEG;
        q.frontKnee += kick * 4 * DEG;
      } else {
        // 22 帧上膛：拉套筒瞬间肩背紧收
        const rack = Math.sin(Math.min(1, sf / 22) * Math.PI);
        q.rootY += rack * 2.5;
        q.bodyLean += rack * 4 * DEG;
      }
    } else if (f.currentSkill === 'atk3' && !isForward) {
      // 反手 3A 三连砍：3 段切斩节拍（sf 5 / 11 / 17）高频拧身
      const beat = Math.sin(((sf - 5) / 6) * Math.PI * 2);
      if (sf >= 4 && sf <= 19) {
        q.bodyLean += (4 + beat * 7) * DEG;
        q.rootX += 4 + beat * 3.5;
        q.rootY += 2 - Math.abs(beat) * 1.5;
      }
    } else if (f.currentSkill === 'atk4' && isForward) {
      // 正手 4A 十字两连斩：第 1 斩压前，第 2 斩大开合反拉斜切
      if (sf < 6) {
        const w = (6 - sf) / 6;
        q.bodyLean -= 9 * DEG * w;
        q.rootY += 3 * w;
      } else if (sf <= 11) {
        q.bodyLean += 8 * DEG;
        q.rootX += 5;
      } else if (sf <= 18) {
        const p2 = (sf - 12) / 6;
        q.bodyLean += (10 - p2 * 6) * DEG;
        q.rootX += 6 * (1 - p2 * 0.4);
      }
    } else if (f.currentSkill === 'atk5') {
      // 5A 往返飞刀：掷出前压，末段接刀微顿
      if (sf < move.activeStart) {
        const w = (move.activeStart - sf) / Math.max(1, move.activeStart);
        q.bodyLean -= 9 * DEG * w;
        q.rootX -= 3 * w;
      } else if (sf >= move.totalFrames - 5) {
        const catchT = Math.sin(((sf - (move.totalFrames - 5)) / 5) * Math.PI);
        q.bodyLean -= catchT * 5 * DEG;
        q.rootX -= catchT * 2.5;
      }
    } else {
      // 其余 1A/2A/4A/空A：前 3 帧蓄势，出手前探，收招轻回弹
      const wind = Math.min(4, Math.max(2, move.activeStart - 1));
      if (sf < wind) {
        const t = (wind - sf) / wind;
        q.bodyLean -= (isForward ? 8.5 : 6.0) * DEG * t;
        q.backShoulder -= 10 * DEG * t;
        q.rootY += (isForward ? 2.6 : 1.8) * t;
      } else {
        const burst = Math.max(0, 1 - (sf - wind) / 9);
        q.bodyLean += (isForward ? 6.5 : 5.0) * DEG * burst;
        q.rootX += (isForward ? 4.0 : 3.2) * burst;
      }
    }
  } else if (f.state === 'guard') {
    q.rootY += 3.2;
    q.frontKnee += 6 * DEG;
    q.backKnee += 5 * DEG;
    q.daggerAngleOffset = (p.daggerAngleOffset ?? 0) - 14 * DEG;
  } else if (f.state === 'idle') {
    const sway = Math.sin(gf * (isForward ? 0.055 : 0.075));
    q.backKnee = p.backKnee + 3 * DEG + sway * 1.4 * DEG;
    q.frontKnee = p.frontKnee + 3 * DEG - sway * 1.4 * DEG;
    q.bodyLean += (isForward ? 1.5 : 3.2) * DEG;
  }
  return q;
}

/** 朝凪猫猫专属动作张力后处理：哈气吐星前倾回弹、4A 蓄力呼吸膨大、2 技双臂召星、领域微浮空 */
function enhanceMaomaoPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const domainOn = f.domainFrames > 0;
  const q: RigPose = { ...p };

  // 元气轻盈姿态放大 + 头部反向滞后（橘金发梢与猫耳跟随感）
  q.bodyLean = p.bodyLean * 1.18;
  q.backHip = p.backHip * 1.1;
  q.frontHip = p.frontHip * 1.1;
  q.backShoulder = p.backShoulder * 1.12;
  q.frontShoulder = p.frontShoulder * 1.12;
  q.headTilt = p.headTilt - p.bodyLean * 0.26;

  if (domainOn && f.state !== 'knockdown' && f.state !== 'ko') {
    // 领域展开期间带星云轻浮感
    q.rootY -= 4 + Math.sin(gf * 0.14) * 2.5;
  }

  if (f.state === 'attack' && f.currentSkill) {
    const sf = f.stateFrame;
    const sk = f.currentSkill;
    if (sk === 'atk1' || sk === 'airAtk') {
      // 轻快前探哈气吐星
      if (sf < 5) {
        const t = sf / 5;
        q.bodyLean -= 6 * DEG * t;
        q.headTilt -= 8 * DEG * t;
        q.rootY += 2 * t;
      } else {
        const burst = Math.max(0, 1 - (sf - 5) / 8);
        q.bodyLean += 10 * DEG * burst;
        q.headTilt += 7 * DEG * burst;
        q.rootX += 4.5 * burst;
        q.frontShoulder = 34 * DEG;
        q.frontElbow = 48 * DEG;
      }
    } else if (sk === 'atk2') {
      // 哈气三连星：5 / 9 / 13 帧三次脉冲前扑
      const pulse =
        Math.max(
          Math.max(0, 1 - Math.abs(sf - 5) / 3),
          Math.max(0, 1 - Math.abs(sf - 9) / 3),
          Math.max(0, 1 - Math.abs(sf - 13) / 3),
        );
      q.bodyLean += (4 + pulse * 10) * DEG;
      q.headTilt += pulse * 8 * DEG;
      q.rootX += pulse * 4;
      q.backShoulder = -18 * DEG - pulse * 14 * DEG;
      q.frontShoulder = 28 * DEG + pulse * 18 * DEG;
      q.frontElbow = 52 * DEG;
    } else if (sk === 'atk3') {
      // 螺旋星：蓄势半步前探大口吐出 + 双臂展开保持平衡
      if (sf < 8) {
        const t = sf / 8;
        q.bodyLean -= 9 * DEG * t;
        q.headTilt -= 10 * DEG * t;
        q.rootY += 3 * t;
      } else {
        const burst = Math.max(0, 1 - (sf - 8) / 11);
        q.bodyLean += 12 * DEG * burst;
        q.headTilt += 6 * DEG * burst;
        q.rootX += 5 * burst;
        q.backShoulder = -42 * DEG * burst;
        q.frontShoulder = 46 * DEG * burst;
      }
    } else if (sk === 'atk4') {
      // 4A 蓄力：鼓腮俯身呼吸膨大
      const breath = Math.sin(sf * 0.45);
      q.bodyLean = 12 * DEG + breath * 3 * DEG;
      q.headTilt = 8 * DEG;
      q.rootY += 4.5 + breath * 1.8;
      q.backShoulder = -28 * DEG;
      q.backElbow = 76 * DEG;
      q.frontShoulder = 18 * DEG;
      q.frontElbow = 92 * DEG;
      q.frontKnee += 10 * DEG;
      q.backKnee += 10 * DEG;
    } else if (sk === 'atk5') {
      // 5A 爆裂大星：深吸后仰 -> 第 10 帧猛烈前倾大口吐出 + 后坐回弹
      if (sf < 10) {
        const t = sf / 10;
        q.bodyLean -= 15 * DEG * t;
        q.headTilt -= 14 * DEG * t;
        q.rootY += 4 * t;
        q.backShoulder = -32 * DEG * t;
        q.frontShoulder = -16 * DEG * t;
      } else {
        const burst = Math.max(0, 1 - (sf - 10) / 12);
        q.bodyLean += 16 * DEG * burst - (1 - burst) * 5 * DEG;
        q.headTilt += 10 * DEG * burst;
        q.rootX += 6 * burst - (1 - burst) * 3;
        q.backShoulder = -52 * DEG * burst;
        q.frontShoulder = 58 * DEG * burst;
      }
    } else if (sk === 'skill1') {
      // 1 技能流星天降：高举右爪指天召唤
      q.bodyLean = -6 * DEG;
      q.headTilt = -10 * DEG;
      q.frontShoulder = -142 * DEG;
      q.frontElbow = 16 * DEG;
      q.backShoulder = -22 * DEG;
      q.backElbow = 58 * DEG;
    } else if (sk === 'skill2') {
      // 2 技能环绕星幕：双臂张开微浮蓄势 -> 外放一挥
      const openT = sf < 8 ? sf / 8 : Math.max(0.25, 1 - (sf - 8) / 16);
      q.rootY -= 6 * openT;
      q.bodyLean = -4 * DEG * openT;
      q.backShoulder = -78 * DEG * openT;
      q.backElbow = 14 * DEG;
      q.frontShoulder = 86 * DEG * openT;
      q.frontElbow = 16 * DEG;
    } else if (sk === 'skill3') {
      // 3 技能巨猫吐星雨：自信振臂呼唤
      q.bodyLean = -5 * DEG;
      q.frontShoulder = -124 * DEG;
      q.frontElbow = 26 * DEG;
      q.backShoulder = -36 * DEG;
      q.backElbow = 64 * DEG;
      q.expression = 'happy';
    }
  } else if (f.state === 'guard') {
    q.rootY += 2.5;
    q.frontShoulder = 54 * DEG;
    q.frontElbow = 72 * DEG;
  } else if (f.state === 'idle') {
    const sway = Math.sin(gf * 0.085);
    q.rootY += Math.abs(sway) * 1.4;
    q.backKnee = p.backKnee + 3 * DEG + sway * 1.8 * DEG;
    q.frontKnee = p.frontKnee + 3 * DEG - sway * 1.8 * DEG;
    q.frontShoulder = 22 * DEG + sway * 4 * DEG;
    q.frontElbow = 74 * DEG;
    q.backShoulder = -12 * DEG - sway * 3 * DEG;
  }
  return q;
}

function enhanceHuihuikuPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const q: RigPose = { ...p };
  const sf = f.stateFrame;
  const gf = state.frame;

  if (f.state === 'attack' && f.currentSkill) {
    const sk = f.currentSkill;
    if (sk === 'atk1') {
      // 1A 木臂突刺：低重心弓步前刺，右臂笔直前伸化作尖木刺
      const thrust = sf < 5 ? sf / 5 : sf <= 10 ? 1 : Math.max(0, 1 - (sf - 10) / 8);
      q.bodyLean = lerp(0.06, 0.34, thrust);
      q.rootY = lerp(0, 5, thrust);
      q.frontShoulder = lerp(18, -76, thrust) * DEG;
      q.frontElbow = lerp(65, -8, thrust) * DEG;
      q.backShoulder = lerp(-16, 48, thrust) * DEG;
      q.backElbow = 52 * DEG;
      q.frontHip = lerp(-12, -32, thrust) * DEG;
      q.backHip = lerp(14, 34, thrust) * DEG;
      q.expression = 'focused';
    } else if (sk === 'atk2') {
      // 2A 藤鞭抽击：侧身拉满后大弧度甩臂抽鞭
      const whip = sf < 5 ? sf / 5 : sf <= 10 ? 1 : Math.max(0, 1 - (sf - 10) / 7);
      const swing = sf < 5 ? lerp(0.22, -0.18, sf / 5) : lerp(-0.18, 0.28, Math.min(1, (sf - 5) / 5));
      q.bodyLean = swing;
      q.frontShoulder = (sf < 5 ? lerp(32, -125, sf / 5) : lerp(-125, -52, Math.min(1, (sf - 5) / 6))) * DEG;
      q.frontElbow = lerp(42, -16, whip) * DEG;
      q.backShoulder = 34 * DEG;
      q.expression = 'focused';
    } else if (sk === 'atk3') {
      // 3A 木剑上挑：由下而上大幅度挥起缠叶木剑
      const up = sf < 6 ? sf / 6 : sf <= 12 ? 1 : Math.max(0, 1 - (sf - 12) / 9);
      q.bodyLean = sf < 6 ? lerp(0.24, 0.02, sf / 6) : lerp(0.02, -0.18, up);
      q.rootY = sf < 6 ? 6 : lerp(6, -6, up);
      q.frontShoulder = (sf < 6 ? lerp(46, 20, sf / 6) : lerp(20, -142, up)) * DEG;
      q.frontElbow = lerp(38, -22, up) * DEG;
      q.backShoulder = 38 * DEG;
      q.expression = 'focused';
    } else if (sk === 'atk4') {
      // 4A 落叶齐射：树枝收回右臂后三次振臂扇形扫叶
      const wave = Math.sin(sf * 0.72) * 14;
      q.bodyLean = 0.14;
      q.frontShoulder = (-54 + wave) * DEG;
      q.frontElbow = (46 - wave * 0.6) * DEG;
      q.backShoulder = -32 * DEG;
      q.backElbow = 64 * DEG;
      q.expression = 'focused';
    } else if (sk === 'atk5') {
      // 5A 落叶弹：蓄势回拉再双臂前推推出旋涡落叶弹
      const push = sf < 9 ? 0 : Math.min(1, (sf - 9) / 5);
      q.bodyLean = sf < 9 ? -0.1 : lerp(-0.1, 0.26, push);
      q.frontShoulder = (sf < 9 ? lerp(28, 42, sf / 9) : lerp(42, -82, push)) * DEG;
      q.frontElbow = (sf < 9 ? 82 : lerp(82, -10, push)) * DEG;
      q.backShoulder = (sf < 9 ? 22 : -62) * DEG;
      q.expression = 'focused';
    } else if (sk === 'airAtk') {
      // 空A 坠藤斩：空中举木剑斜下劈
      const slash = Math.min(1, Math.max(0, (sf - 4) / 7));
      q.bodyLean = lerp(-0.18, 0.28, slash);
      q.frontShoulder = lerp(-148, -22, slash) * DEG;
      q.frontElbow = -16 * DEG;
      q.expression = 'focused';
    } else if (sk === 'skill1') {
      // 技能 1 地脉木刺：俯身右臂树根猛然向下扎入地面
      const plunge = sf < 7 ? sf / 7 : sf <= 18 ? 1 : Math.max(0, 1 - (sf - 18) / 8);
      q.bodyLean = lerp(0.06, 0.42, plunge);
      q.rootY = lerp(0, 14, plunge);
      q.frontShoulder = lerp(-20, 48, plunge) * DEG;
      q.frontElbow = lerp(40, 8, plunge) * DEG;
      q.backShoulder = -42 * DEG;
      q.frontHip = -26 * DEG;
      q.frontKnee = 42 * DEG;
      q.expression = 'focused';
    } else if (sk === 'skill2') {
      // 技能 2 根脉汲取：单膝微屈，右臂深插地底引导吸收生命能量
      const breath = Math.sin(gf * 0.16) * 2.2;
      q.bodyLean = 0.28;
      q.rootY = 16 + breath * 0.5;
      q.frontShoulder = 44 * DEG;
      q.frontElbow = 6 * DEG;
      q.backShoulder = -18 * DEG;
      q.backElbow = 72 * DEG;
      q.frontHip = -34 * DEG;
      q.frontKnee = 54 * DEG;
      q.backHip = 24 * DEG;
      q.backKnee = 36 * DEG;
      q.headTilt = -0.14;
      q.expression = 'calm';
    } else if (sk === 'skill3') {
      // 技能 3 万叶古树：高举蓄势后猛砸地面召唤世界古树
      const slam = sf < 10 ? 0 : Math.min(1, (sf - 10) / 5);
      q.bodyLean = sf < 10 ? -0.14 : lerp(-0.14, 0.44, slam);
      q.rootY = sf < 10 ? -4 : lerp(-4, 14, slam);
      q.frontShoulder = (sf < 10 ? -135 : lerp(-135, 52, slam)) * DEG;
      q.frontElbow = (sf < 10 ? 22 : 4) * DEG;
      q.backShoulder = (sf < 10 ? -95 : 44) * DEG;
      q.expression = 'focused';
    }
  } else if (f.state === 'guard') {
    // 弯曲木藤盾格挡架势：右臂横架身前形成稳固弧盾
    q.bodyLean = -0.06;
    q.rootY = 6;
    q.frontShoulder = -46 * DEG;
    q.frontElbow = 78 * DEG;
    q.backShoulder = -28 * DEG;
    q.backElbow = 82 * DEG;
    q.expression = 'focused';
  } else if (f.state === 'idle') {
    const sway = Math.sin(gf * 0.08);
    q.rootY += Math.abs(sway) * 1.2;
    q.frontShoulder = 18 * DEG + sway * 3 * DEG;
    q.frontElbow = 48 * DEG;
    q.backShoulder = -14 * DEG - sway * 3 * DEG;
  }

  return q;
}

/** 晓月 鴣糸专属动作张力后处理：单手拖重剑的沉重惯性 + 左手冷峻宿傩式空间斩反差演出 */
function enhanceGumiPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const sf = f.stateFrame;
  const q: RigPose = { ...p };
  q.bottleVisible = false;
  q.greatswordVisible = true;
  q.greatswordGrounded = false;
  q.greatswordAngleOffset = 0.62;

  if (f.state === 'attack' && f.currentSkill) {
    const sk = f.currentSkill;
    if (sk === 'atk1') {
      // 1A 重剑上劈：先沉肩低拉蓄力，再自下而上沉重撩劈
      const wind = Math.min(1, sf / 6);
      const swing = easeOutCubic(Math.max(0, (sf - 5) / 8));
      q.bodyLean = sf < 6 ? lerp(0.14, 0.28, wind) : lerp(0.28, -0.22, swing);
      q.rootY = sf < 6 ? lerp(2, 8, wind) : lerp(8, -4, swing);
      q.frontShoulder = (sf < 6 ? lerp(-42, -62, wind) : lerp(-62, 118, swing)) * DEG;
      q.frontElbow = (sf < 6 ? 12 : lerp(12, 24, swing)) * DEG;
      q.backShoulder = (sf < 6 ? 18 : -38) * DEG;
      q.greatswordAngleOffset = sf < 6 ? 0.92 : lerp(0.92, -0.35, swing);
      q.expression = 'focused';
    } else if (sk === 'atk2') {
      // 2A 重剑下劈：顺势高举过顶，再重重劈落砸地
      const raise = Math.min(1, sf / 7);
      const chop = easeOutCubic(Math.max(0, (sf - 6) / 7));
      q.bodyLean = sf < 7 ? lerp(-0.18, -0.24, raise) : lerp(-0.24, 0.36, chop);
      q.rootY = sf < 7 ? -4 : lerp(-4, 12, chop);
      q.frontShoulder = (sf < 7 ? lerp(110, 148, raise) : lerp(148, 38, chop)) * DEG;
      q.frontElbow = (sf < 7 ? 24 : 8) * DEG;
      q.backShoulder = (sf < 7 ? -26 : -48) * DEG;
      q.greatswordAngleOffset = sf < 7 ? -0.45 : lerp(-0.45, 0.32, chop);
      q.expression = 'focused';
    } else if (sk === 'atk3') {
      // 3A 横扫空间斩：拧腰大弧度水平横扫，挥出水平空间斩
      const sweep = easeOutCubic(Math.max(0, (sf - 6) / 8));
      q.bodyLean = sf < 7 ? -0.14 : lerp(-0.14, 0.28, sweep);
      q.rootY = 4;
      q.frontShoulder = (sf < 7 ? -74 : lerp(-74, 86, sweep)) * DEG;
      q.frontElbow = 12 * DEG;
      q.backShoulder = (sf < 7 ? 42 : -52) * DEG;
      q.greatswordAngleOffset = sf < 7 ? 0.52 : lerp(0.52, -0.12, sweep);
      q.expression = 'focused';
    } else if (sk === 'atk4') {
      // 4A 左手·双空间斩 X：重剑顿插地面，空出左手冷峻前挥切出 X 形空间裂痕！
      q.greatswordGrounded = true;
      q.greatswordGroundX = -16;
      q.greatswordGroundY = -2;
      q.greatswordAngleOffset = -0.1;
      const slash1 = easeOutCubic(Math.max(0, (sf - 4) / 5));
      const slash2 = easeOutCubic(Math.max(0, (sf - 9) / 6));
      q.bodyLean = 0.08;
      q.rootY = 2;
      q.frontShoulder = -18 * DEG;
      q.frontElbow = 16 * DEG;
      q.backShoulder =
        sf < 9
          ? lerp(32, 112, slash1) * DEG
          : lerp(112, 46, slash2) * DEG;
      q.backElbow = (sf < 9 ? 18 : 10) * DEG;
      q.expression = 'calm';
    } else if (sk === 'atk5') {
      // 5A 下砸·三道空间斩：高举重剑轰然下砸，向前切出三道疾驰空间斩
      const lift = Math.min(1, sf / 9);
      const slam = easeOutCubic(Math.max(0, (sf - 9) / 6));
      q.bodyLean = sf < 10 ? lerp(-0.1, -0.26, lift) : lerp(-0.26, 0.44, slam);
      q.rootY = sf < 10 ? lerp(0, -8, lift) : lerp(-8, 15, slam);
      q.frontShoulder = (sf < 10 ? lerp(80, 156, lift) : lerp(156, 48, slam)) * DEG;
      q.frontElbow = (sf < 10 ? 28 : 6) * DEG;
      q.backShoulder = (sf < 10 ? 124 : 36) * DEG;
      q.backElbow = 14 * DEG;
      q.greatswordAngleOffset = sf < 10 ? -0.5 : lerp(-0.5, 0.25, slam);
      q.expression = 'focused';
    } else if (sk === 'airAtk') {
      // 空中·重剑裂劈
      const slash = easeOutCubic(Math.max(0, (sf - 4) / 7));
      q.bodyLean = lerp(-0.22, 0.3, slash);
      q.frontShoulder = lerp(146, 26, slash) * DEG;
      q.frontElbow = 12 * DEG;
      q.greatswordAngleOffset = lerp(-0.4, 0.38, slash);
      q.expression = 'focused';
    } else if (sk === 'skill1') {
      // 技能 1 八方裂斩：重剑顿插地面，左手冷峻轻抬收指，八方空间切裂
      q.greatswordGrounded = true;
      q.greatswordGroundX = -18;
      q.greatswordGroundY = -2;
      q.greatswordAngleOffset = -0.08;
      const burst = easeOutCubic(Math.max(0, (sf - 6) / 6));
      q.bodyLean = sf < 7 ? 0.08 : lerp(0.08, -0.1, burst);
      q.rootY = sf < 7 ? 4 : -2;
      q.frontShoulder = -22 * DEG;
      q.frontElbow = 14 * DEG;
      q.backShoulder = (sf < 7 ? 58 : lerp(58, 118, burst)) * DEG;
      q.backElbow = (sf < 7 ? 42 : 12) * DEG;
      q.expression = 'calm';
    } else if (sk === 'skill2') {
      // 技能 2 五连空间斩：重剑单手垂立身侧，左手高频冷峻五连挥斩
      const flick = Math.sin(sf * 1.45);
      q.bodyLean = 0.06;
      q.frontShoulder = -24 * DEG;
      q.frontElbow = 8 * DEG;
      q.greatswordAngleOffset = 0.56;
      q.backShoulder = (82 + flick * 34) * DEG;
      q.backElbow = (18 + Math.abs(flick) * 16) * DEG;
      q.expression = 'calm';
    } else if (sk === 'skill3') {
      // 技能 3 合围裂空：重剑插地，左手高抬虚握后骤然合拢引爆四面合围
      q.greatswordGrounded = true;
      q.greatswordGroundX = -20;
      q.greatswordGroundY = -2;
      q.greatswordAngleOffset = -0.06;
      const clench = easeOutCubic(Math.max(0, (sf - 9) / 7));
      q.bodyLean = sf < 10 ? -0.08 : lerp(-0.08, 0.14, clench);
      q.rootY = sf < 10 ? -2 : 4;
      q.frontShoulder = -20 * DEG;
      q.frontElbow = 12 * DEG;
      q.backShoulder = (sf < 10 ? 132 : lerp(132, 74, clench)) * DEG;
      q.backElbow = (sf < 10 ? 16 : 56) * DEG;
      q.expression = 'calm';
    }
  } else if (f.state === 'guard') {
    // 格挡：重剑斜横身前稳固格挡
    q.bodyLean = -0.06;
    q.rootY = 6;
    q.frontShoulder = 44 * DEG;
    q.frontElbow = 72 * DEG;
    q.backShoulder = 34 * DEG;
    q.backElbow = 78 * DEG;
    q.greatswordAngleOffset = -1.15;
    q.expression = 'focused';
  } else if (f.state === 'move' || f.dashFrames > 0) {
    // 移动/瞬步：单手向后拖行重剑，重心前倾，剑尖贴地擦出火星！
    const fast = f.dashFrames > 0;
    q.bodyLean = fast ? 0.34 : 0.18;
    q.frontShoulder = (fast ? -56 : -44) * DEG;
    q.frontElbow = 6 * DEG;
    q.backShoulder = (fast ? 34 : 20) * DEG;
    q.backElbow = 26 * DEG;
    q.greatswordAngleOffset = fast ? 1.02 : 0.86;
  } else if (f.state === 'idle') {
    // 待机：冷淡微倾，单手低垂拖着重剑，剑尖轻触地面
    const sway = Math.sin(gf * 0.075);
    q.rootY += Math.abs(sway) * 1.1;
    q.bodyLean = 0.04 + sway * 0.015;
    q.frontShoulder = -26 * DEG + sway * 2 * DEG;
    q.frontElbow = 8 * DEG;
    q.backShoulder = 10 * DEG - sway * 2 * DEG;
    q.backElbow = 18 * DEG;
    q.greatswordAngleOffset = 0.68;
    q.expression = 'calm';
  }

  return q;
}

function enhanceYunxiangPose(p: RigPose, f: Fighter, state: GameState): RigPose {
  // 芸香为非人形圆胖棕猫，姿态控制由 drawYunxiangFatCat 专属驱动；此处同步表情与呼吸偏移以保持统一管线
  const q: RigPose = { ...p };
  const gf = state.frame;
  if (f.state === 'idle') {
    q.rootY = Math.sin(gf * 0.14) * 2.5;
    q.expression = 'calm';
  } else if (f.state === 'attack') {
    q.expression = f.currentSkill === 'skill2' ? 'hurt' : 'focused';
  } else if (f.state === 'hitstun' || f.state === 'launched' || f.state === 'knockdown' || f.state === 'ko') {
    q.expression = 'hurt';
  }
  return q;
}

function enhanceWeiyuePose(p: RigPose, f: Fighter, state: GameState): RigPose {
  const q: RigPose = { ...p };
  const gf = state.frame;
  const sf = f.stateFrame;
  const hasStaff = f.buffs.some((b) => b.id === 'shadow_staff');

  if (f.state === 'idle') {
    q.rootY = Math.sin(gf * 0.085) * 2.2;
    q.bodyLean = 2 * DEG + Math.sin(gf * 0.06) * 1.2 * DEG;
    q.headTilt = -2 * DEG;
    q.backShoulder = -14 * DEG;
    q.backElbow = 16 * DEG;
    q.frontShoulder = hasStaff ? 28 * DEG : 12 * DEG;
    q.frontElbow = hasStaff ? 34 * DEG : 18 * DEG;
    q.expression = 'calm';
  } else if (f.state === 'move') {
    const stride = Math.sin(gf * 0.28);
    q.bodyLean = 9 * DEG;
    q.rootY = -Math.abs(stride) * 3.2;
    q.frontHip = stride * 24 * DEG;
    q.backHip = -stride * 24 * DEG;
    q.frontKnee = Math.max(0, -stride) * 22 * DEG + 6 * DEG;
    q.backKnee = Math.max(0, stride) * 22 * DEG + 6 * DEG;
    q.frontShoulder = hasStaff ? 32 * DEG : -stride * 18 * DEG;
    q.frontElbow = hasStaff ? 32 * DEG : 16 * DEG;
    q.backShoulder = stride * 18 * DEG - 8 * DEG;
    q.expression = 'calm';
  } else if (f.state === 'guard') {
    q.bodyLean = -5 * DEG;
    q.frontShoulder = 68 * DEG;
    q.frontElbow = 26 * DEG;
    q.backShoulder = 24 * DEG;
    q.backElbow = 38 * DEG;
    q.expression = 'focused';
  } else if (f.state === 'attack' && f.currentSkill) {
    const sk = f.currentSkill;
    q.expression = 'focused';
    if (sk === 'atk1') {
      // 1A：侧身轻抬指尖，身后涌出黑影雾气
      const t = easeOutCubic(Math.min(1, sf / 8));
      q.bodyLean = lerp(-2 * DEG, 8 * DEG, t);
      q.frontShoulder = lerp(24 * DEG, 78 * DEG, t);
      q.frontElbow = lerp(42 * DEG, 12 * DEG, t);
      q.backShoulder = lerp(-12 * DEG, -38 * DEG, t);
    } else if (sk === 'atk2') {
      // 2A：身侧凝影成剑斜挥斩出
      if (sf < 6) {
        const t = easeOutCubic(sf / 6);
        q.bodyLean = lerp(0, -10 * DEG, t);
        q.frontShoulder = lerp(20 * DEG, 128 * DEG, t);
        q.frontElbow = lerp(20 * DEG, 36 * DEG, t);
      } else {
        const t = easeOutCubic(Math.min(1, (sf - 6) / 8));
        q.bodyLean = lerp(-10 * DEG, 16 * DEG, t);
        q.frontShoulder = lerp(128 * DEG, 22 * DEG, t);
        q.frontElbow = lerp(36 * DEG, 8 * DEG, t);
        q.backShoulder = -32 * DEG;
      }
    } else if (sk === 'atk3' || sk === 'airAtk') {
      // 3A：抬手上指，头顶压迫感引落黑影斜坠
      const t = easeOutCubic(Math.min(1, sf / 8));
      q.bodyLean = lerp(-4 * DEG, 6 * DEG, t);
      q.frontShoulder = lerp(40 * DEG, 136 * DEG, t);
      q.frontElbow = lerp(32 * DEG, 10 * DEG, t);
      q.backShoulder = -22 * DEG;
      q.headTilt = -6 * DEG;
    } else if (sk === 'atk4') {
      // 4A：优雅旋身张臂，五影环绕周身
      const t = easeInOutQuad(Math.min(1, sf / 14));
      q.bodyLean = Math.sin(t * Math.PI) * -8 * DEG;
      q.rootY = -Math.sin(t * Math.PI) * 7;
      q.frontShoulder = lerp(30 * DEG, 98 * DEG, t);
      q.frontElbow = 16 * DEG;
      q.backShoulder = lerp(-15 * DEG, -76 * DEG, t);
      q.backElbow = 18 * DEG;
    } else if (sk === 'atk5') {
      // 5A：先微伏蓄力，再猛然双臂外展掀起黑影巨浪
      if (sf < 8) {
        const t = easeOutCubic(sf / 8);
        q.rootY = lerp(0, 8, t);
        q.bodyLean = lerp(0, 14 * DEG, t);
        q.frontShoulder = lerp(20 * DEG, 42 * DEG, t);
        q.frontElbow = 64 * DEG;
        q.backShoulder = lerp(0, 34 * DEG, t);
        q.backElbow = 64 * DEG;
      } else {
        const t = easeOutCubic(Math.min(1, (sf - 8) / 8));
        q.rootY = lerp(8, -6, t);
        q.bodyLean = lerp(14 * DEG, -8 * DEG, t);
        q.frontShoulder = lerp(42 * DEG, 114 * DEG, t);
        q.frontElbow = lerp(64 * DEG, 12 * DEG, t);
        q.backShoulder = lerp(34 * DEG, -84 * DEG, t);
        q.backElbow = 14 * DEG;
      }
    } else if (sk === 'skill1') {
      // 技能 1：高举右手凝聚暗月影法杖
      const t = easeOutCubic(Math.min(1, sf / 9));
      q.rootY = -Math.sin(t * Math.PI) * 5;
      q.bodyLean = -5 * DEG;
      q.frontShoulder = lerp(28 * DEG, 124 * DEG, t);
      q.frontElbow = lerp(30 * DEG, 18 * DEG, t);
      q.backShoulder = -24 * DEG;
    } else if (sk === 'skill2') {
      // 技能 2：双指交叉收束后拉爆 X 形影刺
      const t = easeOutCubic(Math.min(1, sf / 10));
      q.bodyLean = lerp(-4 * DEG, 10 * DEG, t);
      q.frontShoulder = lerp(74 * DEG, 102 * DEG, t);
      q.frontElbow = lerp(62 * DEG, 18 * DEG, t);
      q.backShoulder = lerp(48 * DEG, -42 * DEG, t);
    } else if (sk === 'skill3') {
      // 技能 3：微浮空张开双臂，风衣猎猎飞舞
      const t = easeOutCubic(Math.min(1, sf / 12));
      q.rootY = -12 * Math.sin(Math.min(1, sf / 28) * Math.PI);
      q.bodyLean = -10 * DEG * t;
      q.headTilt = -8 * DEG * t;
      q.frontShoulder = lerp(30 * DEG, 126 * DEG, t);
      q.frontElbow = 14 * DEG;
      q.backShoulder = lerp(-10 * DEG, -96 * DEG, t);
      q.backElbow = 16 * DEG;
    }
  } else if (f.state === 'hitstun' || f.state === 'launched' || f.state === 'knockdown' || f.state === 'ko') {
    q.expression = 'hurt';
  }

  return q;
}

function computePose(f: Fighter, state: GameState): RigPose {
  const raw = computePoseRaw(f, state);
  if (f.config.visualStyle === 'beisheng') return enhanceBeishengPose(raw, f, state);
  if (f.config.visualStyle === 'tianxi') return enhanceTianxiPose(raw, f, state);
  if (f.config.visualStyle === 'chen') return enhanceChenPose(raw, f, state);
  if (f.config.visualStyle === 'miya') return enhanceMiyaPose(raw, f, state);
  if (f.config.visualStyle === 'maomao') return enhanceMaomaoPose(raw, f, state);
  if (f.config.visualStyle === 'huihuiku') return enhanceHuihuikuPose(raw, f, state);
  if (f.config.visualStyle === 'gumi') return enhanceGumiPose(raw, f, state);
  if (f.config.visualStyle === 'yunxiang') return enhanceYunxiangPose(raw, f, state);
  if (f.config.visualStyle === 'weiyue') return enhanceWeiyuePose(raw, f, state);
  return raw;
}

function computePoseRaw(f: Fighter, state: GameState): RigPose {
  const gf = state.frame;
  const isBeisheng = f.config.visualStyle === 'beisheng';
  const isTianxi = f.config.visualStyle === 'tianxi';
  const isChen = f.config.visualStyle === 'chen';
  const isMiya = f.config.visualStyle === 'miya';
  const swordOn = isTianxi && f.formFrames > 0;
  const miyaPistolOut = isMiya && f.state === 'attack' && f.currentSkill === 'skill3';
  const chenSwordDrawn =
    isChen &&
    ((f.state === 'attack' &&
      (f.currentSkill === 'atk1' ||
        f.currentSkill === 'atk2' ||
        f.currentSkill === 'atk3' ||
        f.currentSkill === 'airAtk' ||
        f.currentSkill === 'skill2')) ||
      (f.state === 'guard' && (f.lastGuardMode !== 'ranged' || f.weakenedFrames > 0)));

  // 基础站姿模板
  const base: RigPose = {
    rootX: 0,
    rootY: 0,
    bodyLean: 3 * DEG,
    headTilt: 0,
    backHip: -12 * DEG,
    backKnee: 10 * DEG,
    frontHip: 14 * DEG,
    frontKnee: 10 * DEG,
    backShoulder: -8 * DEG,
    backElbow: 18 * DEG,
    frontShoulder: swordOn ? 24 * DEG : isMiya ? (f.stance === 'reverse' ? 12 * DEG : 26 * DEG) : 18 * DEG,
    frontElbow: swordOn ? 46 * DEG : isMiya ? (f.stance === 'reverse' ? 76 * DEG : 48 * DEG) : 64 * DEG,
    bottleVisible: isBeisheng,
    bottleScale: 1,
    bottleAngleOffset: -36 * DEG,
    swordVisible: swordOn,
    swordAngleOffset: -20 * DEG,
    katanaVisible: chenSwordDrawn,
    katanaAngleOffset: -18 * DEG,
    daggerVisible: isMiya && !miyaPistolOut,
    daggerReverseGrip: isMiya && f.stance === 'reverse',
    daggerAngleOffset: isMiya && f.stance === 'reverse' ? 16 * DEG : -16 * DEG,
    pistolVisible: miyaPistolOut,
    pistolAngleOffset: 0,
    expression: 'calm',
  };

  // 胜利定格
  if (state.winner === f.id && (f.state === 'idle' || f.state === 'move')) {
    const bob = Math.sin(gf * 0.1) * 2;
    return {
      ...base,
      rootY: bob,
      bodyLean: -2 * DEG,
      frontShoulder: 58 * DEG,
      frontElbow: 85 * DEG,
      bottleAngleOffset: -20 * DEG,
      expression: 'happy',
    };
  }

  switch (f.state) {
    case 'idle': {
      const breath = Math.sin(gf * 0.1);
      return {
        ...base,
        rootY: breath * 2.2,
        bodyLean: (2 + breath * 1.2) * DEG,
        frontShoulder: (16 + breath * 3) * DEG,
        frontElbow: (64 + breath * 4) * DEG,
        backShoulder: (-8 - breath * 2) * DEG,
        bottleAngleOffset: (-36 + breath * 3) * DEG,
      };
    }

    case 'move': {
      // 耗能瞬步：极速低伏前冲
      if (f.dashFrames > 0) {
        return {
          ...base,
          rootY: 8,
          bodyLean: 36 * DEG,
          headTilt: -18 * DEG,
          frontHip: 44 * DEG,
          frontKnee: 62 * DEG,
          backHip: -48 * DEG,
          backKnee: 20 * DEG,
          backShoulder: -56 * DEG,
          backElbow: 24 * DEG,
          frontShoulder: -18 * DEG,
          frontElbow: 52 * DEG,
          bottleAngleOffset: -18 * DEG,
          expression: 'focused',
        };
      }

      // 向前帅气大步疾跑（挺胸、宽跨步、大幅自然摆臂，彻底杜绝小偷跑！）
      const movingForward = f.vx * f.facing >= -0.2;
      if (movingForward) {
        const phase = gf * 0.34;
        const s = Math.sin(phase);
        const c = Math.cos(phase);
        const bounce = -Math.abs(c) * 6;
        return {
          ...base,
          rootY: bounce + 3,
          bodyLean: 16 * DEG,
          headTilt: -8 * DEG,
          frontHip: s * 44 * DEG,
          frontKnee: (s > 0 ? 18 + (1 - s) * 35 : 58) * DEG,
          backHip: -s * 44 * DEG,
          backKnee: (s < 0 ? 18 + (1 + s) * 35 : 58) * DEG,
          // 左臂大幅前后摆臂，右手持奶瓶轻松摆动不抱怀里
          backShoulder: (-s * 48 - 4) * DEG,
          backElbow: (55 + Math.max(0, -s) * 28) * DEG,
          frontShoulder: (s * 30 - 4) * DEG,
          frontElbow: (56 - s * 14) * DEG,
          bottleAngleOffset: (-28 + s * 14) * DEG,
          expression: 'focused',
        };
      }

      // 后撤 / 纵深滑步
      const p = gf * 0.28;
      const s = Math.sin(p);
      return {
        ...base,
        rootY: Math.abs(s) * 3,
        bodyLean: 6 * DEG,
        frontHip: (16 + s * 18) * DEG,
        frontKnee: 24 * DEG,
        backHip: (-18 - s * 18) * DEG,
        backKnee: 24 * DEG,
        frontShoulder: 36 * DEG,
        frontElbow: 74 * DEG,
        backShoulder: -18 * DEG,
        backElbow: 45 * DEG,
        expression: 'focused',
      };
    }

    case 'jump': {
      if (f.dashFrames > 0) {
        return {
          ...base,
          rootY: 4,
          bodyLean: 34 * DEG,
          headTilt: -14 * DEG,
          frontHip: 48 * DEG,
          frontKnee: 74 * DEG,
          backHip: -44 * DEG,
          backKnee: 28 * DEG,
          backShoulder: -52 * DEG,
          backElbow: 28 * DEG,
          frontShoulder: -16 * DEG,
          frontElbow: 54 * DEG,
          bottleAngleOffset: -18 * DEG,
          expression: 'focused',
        };
      }
      const rising = f.vz >= 0;
      return {
        ...base,
        rootY: rising ? -4 : 2,
        bodyLean: (rising ? 10 : 18) * DEG,
        headTilt: (rising ? -6 : 6) * DEG,
        frontHip: (rising ? 46 : 26) * DEG,
        frontKnee: (rising ? 72 : 42) * DEG,
        backHip: (rising ? -18 : -32) * DEG,
        backKnee: (rising ? 52 : 28) * DEG,
        backShoulder: (rising ? -38 : -62) * DEG,
        backElbow: 36 * DEG,
        frontShoulder: (rising ? 26 : -24) * DEG,
        frontElbow: 52 * DEG,
        bottleAngleOffset: -24 * DEG,
        expression: 'focused',
      };
    }

    case 'guard': {
      // 冲刺格挡联动：前倾举奶瓶盾滑冲
      if (f.dashFrames > 0) {
        return {
          ...base,
          rootY: 6,
          bodyLean: 24 * DEG,
          headTilt: -10 * DEG,
          frontHip: 38 * DEG,
          frontKnee: 46 * DEG,
          backHip: -42 * DEG,
          backKnee: 22 * DEG,
          frontShoulder: 58 * DEG,
          frontElbow: 62 * DEG,
          backShoulder: 52 * DEG,
          backElbow: 68 * DEG,
          bottleAngleOffset: -40 * DEG,
          expression: 'focused',
        };
      }
      // 奶瓶正面格挡 / 完美格挡
      return {
        ...base,
        rootY: 5,
        bodyLean: 4 * DEG,
        frontHip: 22 * DEG,
        frontKnee: 28 * DEG,
        backHip: -24 * DEG,
        backKnee: 22 * DEG,
        frontShoulder: 52 * DEG,
        frontElbow: 66 * DEG,
        backShoulder: 46 * DEG,
        backElbow: 74 * DEG,
        bottleAngleOffset: -46 * DEG,
        expression: 'focused',
      };
    }

    case 'guardBreak': {
      const wobble = Math.sin(gf * 0.9) * 5 * DEG;
      return {
        ...base,
        rootY: 4,
        bodyLean: -20 * DEG + wobble,
        headTilt: -14 * DEG,
        frontHip: 18 * DEG,
        frontKnee: 26 * DEG,
        backHip: -20 * DEG,
        backKnee: 32 * DEG,
        frontShoulder: -38 * DEG,
        frontElbow: 24 * DEG,
        backShoulder: 58 * DEG,
        backElbow: 28 * DEG,
        bottleAngleOffset: 10 * DEG,
        expression: 'hurt',
      };
    }

    case 'hitstun': {
      return {
        ...base,
        rootX: -6,
        rootY: 3,
        bodyLean: -18 * DEG,
        headTilt: -18 * DEG,
        frontHip: 16 * DEG,
        frontKnee: 22 * DEG,
        backHip: -18 * DEG,
        backKnee: 28 * DEG,
        frontShoulder: -16 * DEG,
        frontElbow: 46 * DEG,
        backShoulder: 38 * DEG,
        backElbow: 68 * DEG,
        expression: 'hurt',
      };
    }

    case 'launched': {
      const airLean = f.vz > 0 ? -42 * DEG : -66 * DEG;
      return {
        ...base,
        rootY: -12,
        bodyLean: airLean,
        headTilt: -12 * DEG,
        frontHip: 34 * DEG,
        frontKnee: 56 * DEG,
        backHip: 12 * DEG,
        backKnee: 68 * DEG,
        frontShoulder: -32 * DEG,
        frontElbow: 30 * DEG,
        backShoulder: 66 * DEG,
        backElbow: 34 * DEG,
        expression: 'hurt',
      };
    }

    case 'knockdown':
    case 'ko': {
      return {
        ...base,
        rootY: 54,
        bodyLean: -88 * DEG,
        headTilt: 6 * DEG,
        frontHip: 8 * DEG,
        frontKnee: 16 * DEG,
        backHip: -6 * DEG,
        backKnee: 22 * DEG,
        frontShoulder: -10 * DEG,
        frontElbow: 22 * DEG,
        backShoulder: 18 * DEG,
        backElbow: 28 * DEG,
        bottleAngleOffset: 15 * DEG,
        expression: 'hurt',
      };
    }

    case 'wakeup': {
      const t = Math.min(1, f.stateFrame / 16);
      return {
        ...base,
        rootY: lerp(26, 0, t),
        bodyLean: lerp(30 * DEG, 4 * DEG, t),
        frontHip: lerp(52 * DEG, 14 * DEG, t),
        frontKnee: lerp(86 * DEG, 12 * DEG, t),
        backHip: lerp(-24 * DEG, -12 * DEG, t),
        backKnee: lerp(70 * DEG, 10 * DEG, t),
        frontShoulder: lerp(24 * DEG, 18 * DEG, t),
        frontElbow: lerp(42 * DEG, 64 * DEG, t),
        backShoulder: lerp(45 * DEG, -8 * DEG, t),
        backElbow: lerp(15 * DEG, 18 * DEG, t),
        expression: 'focused',
      };
    }

    case 'attack': {
      if (!f.currentSkill) return base;
      const move = getFighterMove(f, f.currentSkill);
      const t = Math.min(1, f.stateFrame / Math.max(1, move.totalFrames));

      // 琴吹 未夜专属双刀/招架/M45A1 动作姿态（逐招三段式干脆动效）
      if (isMiya) {
        const sf = f.stateFrame;
        const isRev = f.stance === 'reverse';

        if (f.currentSkill === 'skill1') {
          // 1 技能：瞬切正反手，手腕干脆翻转短刀
          const spin = Math.sin(t * Math.PI);
          return {
            ...base,
            bodyLean: (4 + spin * 8) * DEG,
            frontShoulder: (18 + spin * 38) * DEG,
            frontElbow: (72 - spin * 28) * DEG,
            backShoulder: (-14 - spin * 16) * DEG,
            daggerVisible: true,
            daggerReverseGrip: isRev,
            daggerAngleOffset: spin * 175 * DEG,
            expression: 'focused',
          };
        }
        if (f.currentSkill === 'skill2') {
          // 2 技能：1.0s 强化招架架势 + 18 帧空招收刀硬直
          const isParryActive = f.parryActiveFrames > 0;
          const recoverT = isParryActive ? 0 : Math.min(1, Math.max(0, (sf - 60) / 18));
          return {
            ...base,
            rootY: isParryActive ? 5 : lerp(5, 1, recoverT),
            bodyLean: isParryActive ? -7 * DEG : lerp(-4 * DEG, 10 * DEG, recoverT),
            frontHip: isParryActive ? 24 * DEG : lerp(22 * DEG, 12 * DEG, recoverT),
            frontKnee: isParryActive ? 24 * DEG : lerp(22 * DEG, 10 * DEG, recoverT),
            backHip: -20 * DEG,
            frontShoulder: isParryActive ? 46 * DEG : lerp(36 * DEG, 8 * DEG, recoverT),
            frontElbow: isParryActive ? 98 * DEG : lerp(84 * DEG, 34 * DEG, recoverT),
            backShoulder: isParryActive ? 30 * DEG : lerp(20 * DEG, -14 * DEG, recoverT),
            backElbow: isParryActive ? 72 * DEG : lerp(58 * DEG, 18 * DEG, recoverT),
            daggerVisible: true,
            daggerReverseGrip: true,
            daggerAngleOffset: isParryActive ? -38 * DEG : lerp(-20 * DEG, 18 * DEG, recoverT),
            expression: 'focused',
          };
        }
        if (f.currentSkill === 'skill3') {
          if (f.lastSkill3WasShot) {
            // M45A1 单发点射：前 3 帧稳定举枪瞄准(枪口精准位于 50, -96)，第 3 帧开火后产生后坐力上跳回弹
            const recoil = sf >= 3 ? Math.max(0, 1 - (sf - 3) / 7) : 0;
            const aimT = sf < 3 ? easeOutCubic(sf / 3) : 1;
            return {
              ...base,
              rootX: -recoil * 4,
              bodyLean: lerp(2 * DEG, -2 * DEG, aimT) - recoil * 4 * DEG,
              frontHip: (16 + recoil * 4) * DEG,
              backHip: (-16 - recoil * 4) * DEG,
              frontShoulder: lerp(68 * DEG, 80 * DEG, aimT) - recoil * 10 * DEG,
              frontElbow: lerp(24 * DEG, 10 * DEG, aimT) + recoil * 8 * DEG,
              backShoulder: (-18 - recoil * 10) * DEG,
              backElbow: (34 + recoil * 12) * DEG,
              daggerVisible: false,
              pistolVisible: true,
              pistolAngleOffset: -recoil * 18 * DEG,
              expression: 'focused',
            };
          }
          // M45A1 上膛（22 帧）：拔枪 -> 双手后拉套筒 -> 咔哒复位
          const rack = Math.sin(t * Math.PI);
          const pullBack = sf >= 7 && sf <= 15 ? Math.sin(((sf - 7) / 8) * Math.PI) : 0;
          return {
            ...base,
            rootY: 3 + pullBack * 2,
            bodyLean: (4 + pullBack * 4) * DEG,
            frontShoulder: (44 + rack * 26 - pullBack * 8) * DEG,
            frontElbow: (80 - rack * 26 + pullBack * 16) * DEG,
            backShoulder: (38 + rack * 22 + pullBack * 14) * DEG,
            backElbow: (86 - rack * 24 + pullBack * 12) * DEG,
            daggerVisible: false,
            pistolVisible: true,
            pistolAngleOffset: (-18 - pullBack * 10) * DEG,
            expression: 'focused',
          };
        }

        // 空中普攻：反手凌空疾刺 vs 正手重刃落劈
        if (f.currentSkill === 'airAtk') {
          if (isRev) {
            const p = easeOutCubic(Math.min(1, sf / Math.max(1, move.activeEnd)));
            const rec = sf > move.activeEnd ? (sf - move.activeEnd) / Math.max(1, move.totalFrames - move.activeEnd) : 0;
            return {
              ...base,
              rootX: lerp(0, 14, p) * (1 - rec * 0.6),
              bodyLean: lerp(14 * DEG, 26 * DEG, p) * (1 - rec * 0.4),
              frontHip: 28 * DEG,
              frontKnee: 46 * DEG,
              backHip: -24 * DEG,
              backKnee: 32 * DEG,
              frontShoulder: lerp(24 * DEG, 102 * DEG, p),
              frontElbow: lerp(72 * DEG, 6 * DEG, p),
              backShoulder: -38 * DEG,
              daggerVisible: true,
              daggerReverseGrip: true,
              daggerAngleOffset: 12 * DEG,
              expression: 'focused',
            };
          } else {
            // 正手空A：高举重刃 -> 斜下重劈
            if (sf < move.activeStart) {
              const p = sf / Math.max(1, move.activeStart);
              return {
                ...base,
                bodyLean: lerp(4 * DEG, -14 * DEG, p),
                frontHip: 30 * DEG,
                frontKnee: 52 * DEG,
                backHip: -20 * DEG,
                backKnee: 34 * DEG,
                frontShoulder: lerp(30 * DEG, 148 * DEG, p),
                frontElbow: lerp(52 * DEG, 22 * DEG, p),
                backShoulder: -34 * DEG,
                daggerVisible: true,
                daggerReverseGrip: false,
                daggerAngleOffset: -42 * DEG,
                expression: 'focused',
              };
            }
            const p = easeOutCubic(Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart)));
            return {
              ...base,
              rootX: lerp(4, 12, p),
              bodyLean: lerp(-12 * DEG, 24 * DEG, p),
              frontHip: 24 * DEG,
              frontKnee: 38 * DEG,
              backHip: -26 * DEG,
              backKnee: 28 * DEG,
              frontShoulder: lerp(148 * DEG, 28 * DEG, p),
              frontElbow: lerp(22 * DEG, 14 * DEG, p),
              backShoulder: -44 * DEG,
              daggerVisible: true,
              daggerReverseGrip: false,
              daggerAngleOffset: lerp(-42 * DEG, 34 * DEG, p),
              expression: 'focused',
            };
          }
        }

        // 突刺段：反手 2A / 正手 3A
        if ((f.currentSkill === 'atk2' && isRev) || (f.currentSkill === 'atk3' && !isRev)) {
          const lung = sf < move.activeStart
            ? -(sf / Math.max(1, move.activeStart)) * 0.25
            : Math.sin(Math.min(1, (sf - move.activeStart + 1) / Math.max(1, move.totalFrames - move.activeStart)) * Math.PI);
          const reach = isRev ? 13 : 16;
          return {
            ...base,
            rootX: lung * reach,
            rootY: Math.max(0, lung) * 3,
            bodyLean: (8 + lung * (isRev ? 16 : 20)) * DEG,
            frontHip: (16 + Math.max(0, lung) * 24) * DEG,
            frontKnee: (14 + Math.max(0, lung) * 14) * DEG,
            backHip: (-16 - Math.max(0, lung) * 20) * DEG,
            frontShoulder: (26 + Math.max(0, lung) * 70) * DEG,
            frontElbow: (56 - Math.max(0, lung) * 52) * DEG,
            backShoulder: (-16 - Math.max(0, lung) * 24) * DEG,
            daggerVisible: true,
            daggerReverseGrip: isRev,
            daggerAngleOffset: isRev ? 8 * DEG : -4 * DEG,
            expression: 'focused',
          };
        }

        // 5A 往返飞刀：蓄力拉臂 -> 甩臂掷出 -> 后撤收势 -> 末段接刀
        if (f.currentSkill === 'atk5') {
          const throwT = easeOutCubic(Math.min(1, sf / Math.max(1, move.activeStart + 4)));
          const catchT = sf >= move.totalFrames - 5 ? (sf - (move.totalFrames - 5)) / 5 : 0;
          return {
            ...base,
            rootX: sf < move.activeStart ? -4 : lerp(8, -2, Math.min(1, (sf - move.activeStart) / 14)),
            bodyLean: sf < move.activeStart ? -10 * DEG : lerp(18 * DEG, 4 * DEG, Math.min(1, (sf - move.activeStart) / 16)),
            frontHip: (16 + throwT * 18) * DEG,
            backHip: (-14 - throwT * 14) * DEG,
            frontShoulder:
              catchT > 0
                ? lerp(78 * DEG, 26 * DEG, catchT)
                : lerp(-28 * DEG, isRev ? 96 * DEG : 108 * DEG, throwT),
            frontElbow:
              catchT > 0
                ? lerp(20 * DEG, 64 * DEG, catchT)
                : lerp(92 * DEG, 10 * DEG, throwT),
            backShoulder: (-12 - throwT * 26) * DEG,
            daggerVisible: sf < move.activeStart - 1 || sf > move.totalFrames - 4,
            daggerReverseGrip: isRev,
            daggerAngleOffset: isRev ? 14 * DEG : -16 * DEG,
            expression: 'focused',
          };
        }

        // 反手 3A：三连砍（5 / 11 / 17 三段独立方向高频挥斩）
        if (f.currentSkill === 'atk3' && isRev) {
          const phase = sf < 10 ? 0 : sf < 16 ? 1 : 2;
          const localP =
            phase === 0
              ? Math.min(1, Math.max(0, (sf - 3) / 7))
              : phase === 1
                ? Math.min(1, Math.max(0, (sf - 10) / 6))
                : Math.min(1, Math.max(0, (sf - 16) / 7));
          const sh =
            phase === 0
              ? lerp(118 * DEG, 28 * DEG, easeOutCubic(localP))
              : phase === 1
                ? lerp(16 * DEG, 124 * DEG, easeOutCubic(localP))
                : lerp(108 * DEG, 44 * DEG, easeOutCubic(localP));
          return {
            ...base,
            rootX: 6 + (phase === 2 ? 5 : phase * 2),
            bodyLean: (phase === 1 ? 6 : 15) * DEG,
            frontHip: (20 + phase * 4) * DEG,
            backHip: (-18 - phase * 3) * DEG,
            frontShoulder: sh,
            frontElbow: (phase === 2 ? 16 : 28) * DEG,
            backShoulder: (phase === 1 ? 18 : -28) * DEG,
            daggerVisible: true,
            daggerReverseGrip: true,
            daggerAngleOffset: (phase === 1 ? -34 : 38) * DEG,
            expression: 'focused',
          };
        }

        // 正手 4A：十字两连斩（7~11 右下斜劈，13~17 左下大开合反切）
        if (f.currentSkill === 'atk4' && !isRev) {
          if (sf < 7) {
            const p = sf / 7;
            return {
              ...base,
              bodyLean: lerp(4 * DEG, -12 * DEG, p),
              frontShoulder: lerp(26 * DEG, 144 * DEG, p),
              frontElbow: lerp(48 * DEG, 26 * DEG, p),
              backShoulder: -24 * DEG,
              daggerVisible: true,
              daggerReverseGrip: false,
              daggerAngleOffset: -44 * DEG,
              expression: 'focused',
            };
          }
          if (sf <= 12) {
            const p = easeOutCubic((sf - 7) / 5);
            return {
              ...base,
              rootX: lerp(2, 10, p),
              bodyLean: lerp(-8 * DEG, 18 * DEG, p),
              frontHip: 26 * DEG,
              backHip: -22 * DEG,
              frontShoulder: lerp(144 * DEG, 22 * DEG, p),
              frontElbow: lerp(26 * DEG, 12 * DEG, p),
              backShoulder: -36 * DEG,
              daggerVisible: true,
              daggerReverseGrip: false,
              daggerAngleOffset: lerp(-44 * DEG, 34 * DEG, p),
              expression: 'focused',
            };
          }
          const p2 = easeOutCubic(Math.min(1, (sf - 13) / 7));
          return {
            ...base,
            rootX: lerp(10, 14, p2),
            bodyLean: lerp(16 * DEG, 8 * DEG, p2),
            frontHip: 28 * DEG,
            backHip: -24 * DEG,
            frontShoulder: lerp(18 * DEG, 134 * DEG, p2),
            frontElbow: lerp(14 * DEG, 18 * DEG, p2),
            backShoulder: lerp(-36 * DEG, 18 * DEG, p2),
            daggerVisible: true,
            daggerReverseGrip: false,
            daggerAngleOffset: lerp(34 * DEG, -38 * DEG, p2),
            expression: 'focused',
          };
        }

        // 正手 2A：上挑斩（蹲身贴地 -> 挺身上挑）
        if (f.currentSkill === 'atk2' && !isRev) {
          if (sf < move.activeStart) {
            const p = sf / Math.max(1, move.activeStart);
            return {
              ...base,
              rootY: p * 6,
              bodyLean: lerp(4 * DEG, 16 * DEG, p),
              frontShoulder: lerp(26 * DEG, -14 * DEG, p),
              frontElbow: 42 * DEG,
              daggerVisible: true,
              daggerReverseGrip: false,
              daggerAngleOffset: 24 * DEG,
              expression: 'focused',
            };
          }
          const p = easeOutCubic(Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 3)));
          return {
            ...base,
            rootX: lerp(2, 10, p),
            rootY: lerp(6, -3, p),
            bodyLean: lerp(14 * DEG, -4 * DEG, p),
            frontHip: 24 * DEG,
            backHip: -20 * DEG,
            frontShoulder: lerp(-12 * DEG, 138 * DEG, p),
            frontElbow: lerp(42 * DEG, 16 * DEG, p),
            backShoulder: -28 * DEG,
            daggerVisible: true,
            daggerReverseGrip: false,
            daggerAngleOffset: lerp(24 * DEG, -36 * DEG, p),
            expression: 'focused',
          };
        }

        // 下劈类：反手 4A / 正手 1A
        if ((f.currentSkill === 'atk4' && isRev) || (f.currentSkill === 'atk1' && !isRev)) {
          if (sf < move.activeStart) {
            const p = sf / Math.max(1, move.activeStart);
            return {
              ...base,
              bodyLean: lerp(4 * DEG, -12 * DEG, p),
              frontShoulder: lerp(24 * DEG, 146 * DEG, p),
              frontElbow: lerp(54 * DEG, 24 * DEG, p),
              backShoulder: -24 * DEG,
              daggerVisible: true,
              daggerReverseGrip: isRev,
              daggerAngleOffset: isRev ? 12 * DEG : -40 * DEG,
              expression: 'focused',
            };
          }
          const p = easeOutCubic(Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 2)));
          return {
            ...base,
            rootX: lerp(2, 10, p),
            rootY: lerp(0, 4, p),
            bodyLean: lerp(-10 * DEG, 20 * DEG, p),
            frontHip: 24 * DEG,
            backHip: -20 * DEG,
            frontShoulder: lerp(146 * DEG, 24 * DEG, p),
            frontElbow: lerp(24 * DEG, 16 * DEG, p),
            backShoulder: -34 * DEG,
            daggerVisible: true,
            daggerReverseGrip: isRev,
            daggerAngleOffset: isRev ? lerp(12 * DEG, 46 * DEG, p) : lerp(-40 * DEG, 34 * DEG, p),
            expression: 'focused',
          };
        }

        // 反手 1A：快抽横砍
        const swing = Math.sin(Math.min(1, t * 1.45) * Math.PI);
        return {
          ...base,
          rootX: swing * 9,
          bodyLean: (8 + swing * 12) * DEG,
          frontHip: (16 + swing * 18) * DEG,
          frontShoulder: (20 + swing * 76) * DEG,
          frontElbow: (68 - swing * 48) * DEG,
          backShoulder: (-14 - swing * 22) * DEG,
          daggerVisible: true,
          daggerReverseGrip: isRev,
          daggerAngleOffset: (isRev ? 32 : -28) * DEG,
          expression: 'focused',
        };
      }
      const sf = f.stateFrame;

      if (isChen) {
        // ===== 泷泽 辰专属三段式连续动作：蓄力前摇 -> 挥击/拔刀轨迹 -> 惯性收招 =====
        const windupT = Math.min(1, sf / Math.max(1, move.activeStart));
        const activeT =
          sf < move.activeStart
            ? 0
            : Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart));
        const recoverT =
          sf <= move.activeEnd
            ? 0
            : Math.min(1, (sf - move.activeEnd) / Math.max(1, move.totalFrames - move.activeEnd));

        // 空中·居合落斩：空中缩身蓄势 -> 高速斜下斩 -> 轻盈回势
        if (f.currentSkill === 'airAtk') {
          if (sf < move.activeStart) {
            const p = easeInOutQuad(windupT);
            return {
              ...base,
              rootY: lerp(0, -4, p),
              bodyLean: lerp(8 * DEG, -14 * DEG, p),
              frontHip: 34 * DEG,
              frontKnee: 56 * DEG,
              backHip: -18 * DEG,
              backKnee: 36 * DEG,
              frontShoulder: lerp(24 * DEG, 142 * DEG, p),
              frontElbow: lerp(54 * DEG, 26 * DEG, p),
              backShoulder: -36 * DEG,
              katanaVisible: true,
              katanaAngleOffset: lerp(-18 * DEG, -68 * DEG, p),
              expression: 'focused',
            };
          }
          if (sf <= move.activeEnd) {
            const p = easeOutCubic(activeT);
            return {
              ...base,
              rootY: lerp(-4, 6, p),
              bodyLean: lerp(-14 * DEG, 32 * DEG, p),
              frontHip: 38 * DEG,
              frontKnee: 46 * DEG,
              backHip: -30 * DEG,
              backKnee: 24 * DEG,
              frontShoulder: lerp(142 * DEG, 28 * DEG, p),
              frontElbow: lerp(26 * DEG, 8 * DEG, p),
              backShoulder: -52 * DEG,
              katanaVisible: true,
              katanaAngleOffset: lerp(-68 * DEG, 56 * DEG, p),
              expression: 'focused',
            };
          }
          const p = easeInOutQuad(recoverT);
          return {
            ...base,
            rootY: lerp(6, 0, p),
            bodyLean: lerp(32 * DEG, 8 * DEG, p),
            frontHip: 30 * DEG,
            frontKnee: 44 * DEG,
            backHip: -20 * DEG,
            frontShoulder: lerp(28 * DEG, 18 * DEG, p),
            frontElbow: lerp(8 * DEG, 64 * DEG, p),
            katanaVisible: recoverT < 0.72,
            katanaAngleOffset: lerp(56 * DEG, -18 * DEG, p),
            expression: 'focused',
          };
        }

        // 1A 拔刀斩 & 技能 2 拔刀剑气：低身按鞘蓄势 -> 高速抽刀横拉 -> 收刀归鞘
        if (f.currentSkill === 'atk1' || f.currentSkill === 'skill2') {
          const isS2 = f.currentSkill === 'skill2';
          if (sf < move.activeStart) {
            const p = easeInOutQuad(windupT);
            return {
              ...base,
              rootY: lerp(0, 9, p),
              bodyLean: lerp(3 * DEG, 22 * DEG, p),
              headTilt: lerp(0, -8 * DEG, p),
              frontHip: lerp(14 * DEG, 34 * DEG, p),
              frontKnee: lerp(10 * DEG, 40 * DEG, p),
              backHip: lerp(-12 * DEG, -30 * DEG, p),
              backKnee: lerp(10 * DEG, 24 * DEG, p),
              frontShoulder: lerp(18 * DEG, 12 * DEG, p), // 右手探向身前腰侧剑柄
              frontElbow: lerp(64 * DEG, 96 * DEG, p),
              backShoulder: lerp(-8 * DEG, 24 * DEG, p), // 左手扶住剑鞘
              backElbow: lerp(18 * DEG, 62 * DEG, p),
              katanaVisible: false, // 出刀前剑在鞘内
              expression: 'focused',
            };
          }
          if (sf <= move.activeEnd) {
            const p = easeOutCubic(activeT);
            return {
              ...base,
              rootY: lerp(9, 4, p),
              bodyLean: lerp(22 * DEG, (isS2 ? 32 : 26) * DEG, p),
              frontHip: 34 * DEG,
              frontKnee: 32 * DEG,
              backHip: -32 * DEG,
              backKnee: 18 * DEG,
              frontShoulder: lerp(18 * DEG, (isS2 ? 126 : 114) * DEG, p), // 从腰侧高速甩臂抽出
              frontElbow: lerp(88 * DEG, 8 * DEG, p),
              backShoulder: lerp(24 * DEG, -44 * DEG, p),
              backElbow: lerp(62 * DEG, 30 * DEG, p),
              katanaVisible: true,
              katanaAngleOffset: lerp(72 * DEG, -26 * DEG, p),
              expression: 'focused',
            };
          }
          const p = easeInOutQuad(recoverT);
          return {
            ...base,
            rootY: lerp(4, 0, p),
            bodyLean: lerp((isS2 ? 32 : 26) * DEG, 3 * DEG, p),
            frontHip: lerp(34 * DEG, 14 * DEG, p),
            frontKnee: lerp(32 * DEG, 10 * DEG, p),
            backHip: lerp(-32 * DEG, -12 * DEG, p),
            backKnee: lerp(18 * DEG, 10 * DEG, p),
            frontShoulder: lerp((isS2 ? 126 : 114) * DEG, 18 * DEG, p),
            frontElbow: lerp(8 * DEG, 64 * DEG, p),
            backShoulder: lerp(-44 * DEG, -8 * DEG, p),
            backElbow: lerp(30 * DEG, 18 * DEG, p),
            katanaVisible: recoverT < 0.72, // 收招末段入鞘
            katanaAngleOffset: lerp(-26 * DEG, 30 * DEG, p),
            expression: 'focused',
          };
        }

        // 2A 下挥刀：高举过顶蓄力 -> 自上而下劈落 -> 收剑
        if (f.currentSkill === 'atk2') {
          if (sf < move.activeStart) {
            const p = easeInOutQuad(windupT);
            return {
              ...base,
              rootY: lerp(0, -3, p),
              bodyLean: lerp(3 * DEG, -12 * DEG, p),
              frontShoulder: lerp(18 * DEG, 152 * DEG, p), // 高举过头
              frontElbow: lerp(64 * DEG, 32 * DEG, p),
              backShoulder: lerp(-8 * DEG, -28 * DEG, p),
              katanaVisible: true,
              katanaAngleOffset: lerp(-18 * DEG, -62 * DEG, p),
              expression: 'focused',
            };
          }
          if (sf <= move.activeEnd) {
            const p = easeOutCubic(activeT);
            return {
              ...base,
              rootY: lerp(-3, 6, p),
              bodyLean: lerp(-12 * DEG, 26 * DEG, p),
              frontHip: lerp(16 * DEG, 32 * DEG, p),
              frontKnee: lerp(12 * DEG, 34 * DEG, p),
              backHip: lerp(-14 * DEG, -28 * DEG, p),
              frontShoulder: lerp(152 * DEG, 38 * DEG, p), // 猛力竖劈向下
              frontElbow: lerp(32 * DEG, 10 * DEG, p),
              backShoulder: -38 * DEG,
              katanaVisible: true,
              katanaAngleOffset: lerp(-62 * DEG, 54 * DEG, p),
              expression: 'focused',
            };
          }
          const p = easeInOutQuad(recoverT);
          return {
            ...base,
            rootY: lerp(6, 0, p),
            bodyLean: lerp(26 * DEG, 3 * DEG, p),
            frontHip: lerp(32 * DEG, 14 * DEG, p),
            frontKnee: lerp(34 * DEG, 10 * DEG, p),
            backHip: lerp(-28 * DEG, -12 * DEG, p),
            frontShoulder: lerp(38 * DEG, 18 * DEG, p),
            frontElbow: lerp(10 * DEG, 64 * DEG, p),
            katanaVisible: recoverT < 0.78,
            katanaAngleOffset: lerp(54 * DEG, -18 * DEG, p),
            expression: 'focused',
          };
        }

        // 3A 横劈：向后引剑蓄势 -> 跨步大横扫 -> 收剑归鞘
        if (f.currentSkill === 'atk3') {
          if (sf < move.activeStart) {
            const p = easeInOutQuad(windupT);
            return {
              ...base,
              rootY: lerp(0, 4, p),
              bodyLean: lerp(3 * DEG, -14 * DEG, p),
              frontShoulder: lerp(18 * DEG, -38 * DEG, p), // 向后蓄力引剑
              frontElbow: lerp(64 * DEG, 26 * DEG, p),
              backShoulder: lerp(-8 * DEG, 32 * DEG, p),
              katanaVisible: true,
              katanaAngleOffset: lerp(-18 * DEG, -75 * DEG, p),
              expression: 'focused',
            };
          }
          if (sf <= move.activeEnd) {
            const p = easeOutCubic(activeT);
            return {
              ...base,
              rootY: 5,
              bodyLean: lerp(-14 * DEG, 28 * DEG, p),
              frontHip: lerp(18 * DEG, 36 * DEG, p),
              frontKnee: lerp(16 * DEG, 34 * DEG, p),
              backHip: lerp(-14 * DEG, -34 * DEG, p),
              frontShoulder: lerp(-38 * DEG, 112 * DEG, p), // 大范围横劈
              frontElbow: lerp(26 * DEG, 8 * DEG, p),
              backShoulder: lerp(32 * DEG, -44 * DEG, p),
              katanaVisible: true,
              katanaAngleOffset: lerp(-75 * DEG, 18 * DEG, p),
              expression: 'focused',
            };
          }
          const p = easeInOutQuad(recoverT);
          return {
            ...base,
            rootY: lerp(5, 0, p),
            bodyLean: lerp(28 * DEG, 3 * DEG, p),
            frontHip: lerp(36 * DEG, 14 * DEG, p),
            frontKnee: lerp(34 * DEG, 10 * DEG, p),
            backHip: lerp(-34 * DEG, -12 * DEG, p),
            frontShoulder: lerp(112 * DEG, 18 * DEG, p),
            frontElbow: lerp(8 * DEG, 64 * DEG, p),
            katanaVisible: recoverT < 0.72,
            katanaAngleOffset: lerp(18 * DEG, -18 * DEG, p),
            expression: 'focused',
          };
        }

        // 4A / 5A / 技能 1 / 技能 3：双臂有过程地挥动指挥白色巨猫爪（剑在鞘内）
        if (f.currentSkill === 'atk4' || f.currentSkill === 'atk5') {
          const is5A = f.currentSkill === 'atk5';
          if (sf < move.activeStart) {
            const p = easeInOutQuad(windupT);
            return {
              ...base,
              rootY: lerp(0, -3, p),
              bodyLean: lerp(3 * DEG, -10 * DEG, p),
              frontShoulder: lerp(18 * DEG, is5A ? 42 * DEG : 138 * DEG, p),
              frontElbow: lerp(64 * DEG, 32 * DEG, p),
              backShoulder: lerp(-8 * DEG, is5A ? 34 * DEG : -20 * DEG, p),
              katanaVisible: false,
              expression: 'focused',
            };
          }
          if (sf <= move.activeEnd) {
            const p = easeOutCubic(activeT);
            return {
              ...base,
              rootY: lerp(-3, 5, p),
              bodyLean: lerp(-10 * DEG, 24 * DEG, p),
              frontHip: 30 * DEG,
              frontKnee: 28 * DEG,
              backHip: -26 * DEG,
              frontShoulder: lerp(is5A ? 42 * DEG : 138 * DEG, is5A ? 118 * DEG : 52 * DEG, p),
              frontElbow: 14 * DEG,
              backShoulder: lerp(is5A ? 34 * DEG : -20 * DEG, is5A ? -46 * DEG : 68 * DEG, p),
              katanaVisible: false,
              expression: 'focused',
            };
          }
          const p = easeInOutQuad(recoverT);
          return {
            ...base,
            rootY: lerp(5, 0, p),
            bodyLean: lerp(24 * DEG, 3 * DEG, p),
            frontShoulder: lerp(is5A ? 118 * DEG : 52 * DEG, 18 * DEG, p),
            frontElbow: lerp(14 * DEG, 64 * DEG, p),
            katanaVisible: false,
            expression: 'focused',
          };
        }

        // 技能 1（冲刺 0..19 -> 高举蓄力 19..23 -> 下砸 23..31 -> 收招 31..42）
        if (f.currentSkill === 'skill1') {
          if (sf < 19) {
            const p = easeOutCubic(sf / 19);
            return {
              ...base,
              rootY: 4,
              bodyLean: lerp(8 * DEG, 26 * DEG, p),
              frontHip: 32 * DEG,
              frontKnee: 32 * DEG,
              backHip: -30 * DEG,
              frontShoulder: lerp(20 * DEG, 96 * DEG, p),
              frontElbow: lerp(64 * DEG, 12 * DEG, p),
              backShoulder: lerp(-10 * DEG, 72 * DEG, p),
              katanaVisible: false,
              expression: 'focused',
            };
          }
          if (sf < 23) {
            const p = easeInOutQuad((sf - 19) / 4);
            return {
              ...base,
              rootY: lerp(4, -10, p),
              bodyLean: lerp(26 * DEG, -10 * DEG, p),
              frontShoulder: lerp(96 * DEG, 152 * DEG, p),
              backShoulder: lerp(72 * DEG, 138 * DEG, p),
              frontElbow: 20 * DEG,
              katanaVisible: false,
              expression: 'focused',
            };
          }
          if (sf <= 31) {
            const p = easeOutCubic((sf - 23) / 8);
            return {
              ...base,
              rootY: lerp(-10, 6, p),
              bodyLean: lerp(-10 * DEG, 28 * DEG, p),
              frontShoulder: lerp(152 * DEG, 46 * DEG, p),
              backShoulder: lerp(138 * DEG, 40 * DEG, p),
              frontElbow: 14 * DEG,
              katanaVisible: false,
              expression: 'focused',
            };
          }
          const p = easeInOutQuad((sf - 31) / 11);
          return {
            ...base,
            rootY: lerp(6, 0, p),
            bodyLean: lerp(28 * DEG, 3 * DEG, p),
            frontShoulder: lerp(46 * DEG, 18 * DEG, p),
            backShoulder: lerp(40 * DEG, -8 * DEG, p),
            frontElbow: lerp(14 * DEG, 64 * DEG, p),
            katanaVisible: false,
            expression: 'focused',
          };
        }

        // 技能 3（巨爪三连砸：与 24 / 38 / 52 砸地帧精准同步抬砸）
        const slamPhase = sf < 16 ? sf / 16 : ((sf - 16) % 14) / 14;
        const slamLift = sf < 54 ? Math.sin(slamPhase * Math.PI) : 0;
        return {
          ...base,
          rootY: 4 - slamLift * 7,
          bodyLean: (22 - slamLift * 18) * DEG,
          frontHip: 28 * DEG,
          frontKnee: 28 * DEG,
          backHip: -26 * DEG,
          frontShoulder: (58 + slamLift * 84) * DEG,
          frontElbow: 18 * DEG,
          backShoulder: (48 + slamLift * 76) * DEG,
          backElbow: 20 * DEG,
          katanaVisible: false,
          expression: 'focused',
        };
      }

      if (isTianxi) {
        // ===== 月城 恬溪专属三段式连续骨骼招式（常态指挥家音波手势 / 开大 5 段音剑连斩） =====
        const actStart = move.activeStart >= 90 ? 5 : move.activeStart;
        const actEnd = move.activeEnd >= 90 ? Math.min(move.totalFrames - 4, 14) : move.activeEnd;
        const wT = easeInOutQuad(Math.min(1, sf / Math.max(1, actStart)));
        const aT =
          sf < actStart
            ? 0
            : easeOutCubic(Math.min(1, (sf - actStart) / Math.max(1, actEnd - actStart)));
        const rT =
          sf <= actEnd
            ? 0
            : easeInOutQuad(Math.min(1, (sf - actEnd) / Math.max(1, move.totalFrames - actEnd)));
        // 三段平滑驱动函数：起手 -> 蓄势 -> 爆发 -> 收招回位
        const blend3 = (rest: number, prep: number, peak: number): number => {
          if (sf < actStart) return lerp(rest, prep, wT);
          if (sf <= actEnd) return lerp(prep, peak, aT);
          return lerp(peak, rest, rT);
        };

        if (swordOn && f.currentSkill.startsWith('atk')) {
          // 音剑 5 连斩：每段均有独立蓄势角度 -> 挥砍轨迹 -> 收势回位
          const slashMap: Record<
            string,
            { prepSh: number; peakSh: number; prepSw: number; peakSw: number; prepLean: number; peakLean: number }
          > = {
            atk1: { prepSh: 138, peakSh: 42, prepSw: -65, peakSw: 38, prepLean: -8, peakLean: 22 },
            atk2: { prepSh: -20, peakSh: 112, prepSw: -80, peakSw: 25, prepLean: -10, peakLean: 20 },
            atk3: { prepSh: 26, peakSh: 146, prepSw: 52, peakSw: -54, prepLean: 12, peakLean: -12 },
            atk4: { prepSh: 148, peakSh: 50, prepSw: -70, peakSw: 45, prepLean: -12, peakLean: 24 },
            atk5: { prepSh: 162, peakSh: 36, prepSw: -85, peakSw: 62, prepLean: -16, peakLean: 30 },
          };
          const s = slashMap[f.currentSkill] ?? slashMap.atk1;
          return {
            ...base,
            rootY: blend3(0, -3, 5),
            bodyLean: blend3(3, s.prepLean, s.peakLean) * DEG,
            frontHip: blend3(14, 18, 32) * DEG,
            frontKnee: blend3(10, 18, 34) * DEG,
            backHip: blend3(-12, -16, -30) * DEG,
            backKnee: blend3(10, 14, 20) * DEG,
            frontShoulder: blend3(24, s.prepSh, s.peakSh) * DEG,
            frontElbow: blend3(46, 36, 12) * DEG,
            backShoulder: blend3(-8, 18, -46) * DEG,
            backElbow: blend3(18, 42, 30) * DEG,
            swordVisible: true,
            swordAngleOffset: blend3(-20, s.prepSw, s.peakSw) * DEG,
            expression: 'focused',
          };
        }

        // 常态音波 5A + 1/2/3 技能手势（全三段缓动）
        switch (f.currentSkill) {
          case 'airAtk': // 空中落音脉冲：前倾单手向下震音
            return {
              ...base,
              bodyLean: blend3(8, 22, 14) * DEG,
              frontHip: 34 * DEG,
              frontKnee: 54 * DEG,
              backHip: -22 * DEG,
              frontShoulder: blend3(-32, 92, 42) * DEG,
              frontElbow: blend3(62, 12, 36) * DEG,
              backShoulder: -42 * DEG,
              expression: 'focused',
            };
          case 'atk1': // 1A：侧身收手蓄力 -> 单手前推发射音波 -> 回位
            return {
              ...base,
              bodyLean: blend3(3, -6, 14) * DEG,
              frontHip: blend3(14, 12, 26) * DEG,
              backHip: blend3(-12, -12, -22) * DEG,
              frontShoulder: blend3(18, -14, 96) * DEG,
              frontElbow: blend3(64, 88, 8) * DEG,
              backShoulder: blend3(-8, 16, -38) * DEG,
              backElbow: blend3(18, 48, 34) * DEG,
              expression: 'focused',
            };
          case 'atk2': // 2A：微蹲低手 -> 单手优雅上撩召出地涌音波 -> 回落
            return {
              ...base,
              rootY: blend3(0, 5, -3),
              bodyLean: blend3(3, 10, -8) * DEG,
              frontShoulder: blend3(18, 16, 152) * DEG,
              frontElbow: blend3(64, 52, 14) * DEG,
              backShoulder: blend3(-8, -12, -28) * DEG,
              expression: 'focused',
            };
          case 'atk3': // 3A：双手低收 -> 双手同步高举天降声波 -> 收手
            return {
              ...base,
              rootY: blend3(0, 6, -4),
              bodyLean: blend3(3, 8, -12) * DEG,
              frontShoulder: blend3(18, 22, 160) * DEG,
              frontElbow: blend3(64, 62, 12) * DEG,
              backShoulder: blend3(-8, 18, 154) * DEG,
              backElbow: blend3(18, 56, 14) * DEG,
              expression: 'focused',
            };
          case 'atk4': // 4A：双臂胸前合拢 -> 向两侧大幅展开引爆音波炸弹 -> 收臂
            return {
              ...base,
              rootY: blend3(0, 4, -2),
              bodyLean: blend3(3, 12, -6) * DEG,
              frontShoulder: blend3(18, 34, 104) * DEG,
              frontElbow: blend3(64, 92, 8) * DEG,
              backShoulder: blend3(-8, 28, -94) * DEG,
              backElbow: blend3(18, 86, 10) * DEG,
              expression: 'focused',
            };
          case 'atk5': // 5A：双臂高举蓄势 -> 猛然向下震荡释放环形音波 -> 起身
            return {
              ...base,
              rootY: blend3(0, -5, 10),
              bodyLean: blend3(3, -10, 22) * DEG,
              frontHip: blend3(14, 16, 28) * DEG,
              frontKnee: blend3(10, 14, 40) * DEG,
              backHip: blend3(-12, -14, -28) * DEG,
              backKnee: blend3(10, 14, 34) * DEG,
              frontShoulder: blend3(18, 148, 32) * DEG,
              frontElbow: blend3(64, 32, 12) * DEG,
              backShoulder: blend3(-8, 138, -36) * DEG,
              backElbow: blend3(18, 34, 14) * DEG,
              expression: 'focused',
            };
          default: // 技能 1/2/3：蓄力收臂 -> 指挥高举/化声/拔音剑 -> 收势
            return {
              ...base,
              rootY: blend3(0, 5, -3),
              bodyLean: blend3(3, 12, -6) * DEG,
              frontShoulder: blend3(18, 28, 132) * DEG,
              frontElbow: blend3(64, 78, 18) * DEG,
              backShoulder: blend3(-8, 20, -52) * DEG,
              backElbow: blend3(18, 56, 26) * DEG,
              swordVisible: swordOn || (f.currentSkill === 'skill3' && sf >= actStart),
              swordAngleOffset: blend3(-20, -68, -18) * DEG,
              expression: 'focused',
            };
        }
      }

      if (!isBeisheng) {
        // 其他角色（天宫 朔 / 绯村 凛）全招式三段式连续动作（区分直拳/侧踢/上挑/连踢/回旋重击/技能）
        const wT = easeInOutQuad(Math.min(1, sf / Math.max(1, move.activeStart)));
        const aT =
          sf < move.activeStart
            ? 0
            : easeOutCubic(Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart)));
        const rT =
          sf <= move.activeEnd
            ? 0
            : easeInOutQuad(Math.min(1, (sf - move.activeEnd) / Math.max(1, move.totalFrames - move.activeEnd)));
        const b3 = (rest: number, prep: number, peak: number): number => {
          if (sf < move.activeStart) return lerp(rest, prep, wT);
          if (sf <= move.activeEnd) return lerp(prep, peak, aT);
          return lerp(peak, rest, rT);
        };

        if (f.currentSkill === 'atk2' || f.currentSkill === 'atk4') {
          // 侧踢 / 连环踢：前腿高抬踢出
          return {
            ...base,
            rootY: b3(0, 4, -4),
            bodyLean: b3(3, 8, -18) * DEG,
            frontHip: b3(14, 24, 92) * DEG,
            frontKnee: b3(10, 68, 8) * DEG,
            backHip: b3(-12, -16, -24) * DEG,
            backKnee: b3(10, 22, 14) * DEG,
            frontShoulder: b3(18, 42, -32) * DEG,
            frontElbow: b3(64, 72, 40) * DEG,
            backShoulder: b3(-8, -24, 48) * DEG,
            expression: 'focused',
          };
        }
        if (f.currentSkill === 'atk3') {
          // 上挑升空斩/拳：低蹲蓄力 -> 猛然向上挑击
          return {
            ...base,
            rootY: b3(0, 10, -8),
            bodyLean: b3(3, 18, -14) * DEG,
            frontHip: b3(14, 30, 24) * DEG,
            frontKnee: b3(10, 46, 10) * DEG,
            backHip: b3(-12, -26, -22) * DEG,
            frontShoulder: b3(18, -16, 152) * DEG,
            frontElbow: b3(64, 78, 12) * DEG,
            backShoulder: b3(-8, 22, -42) * DEG,
            expression: 'focused',
          };
        }
        // 1A 直拳 / 5A 回旋重击 / 技能 1~3：后拉蓄势 -> 全力前突挥拳爆发 -> 惯性收势
        const isHeavy = f.currentSkill === 'atk5' || f.currentSkill.startsWith('skill');
        return {
          ...base,
          rootY: b3(0, 6, isHeavy ? 2 : 4),
          bodyLean: b3(3, -12, isHeavy ? 30 : 22) * DEG,
          frontHip: b3(14, 12, 34) * DEG,
          frontKnee: b3(10, 18, 34) * DEG,
          backHip: b3(-12, -10, -32) * DEG,
          backKnee: b3(10, 14, 20) * DEG,
          frontShoulder: b3(18, -28, isHeavy ? 114 : 98) * DEG,
          frontElbow: b3(64, 92, 8) * DEG,
          backShoulder: b3(-8, 36, -48) * DEG,
          backElbow: b3(18, 52, 34) * DEG,
          expression: 'focused',
        };
      }

      // ===== 南城 北笙全套专属骨骼招式 =====
      switch (f.currentSkill) {
        case 'airAtk': {
          // 空中奶瓶重压：举瓶前倾向下砸击
          const slam = Math.sin(Math.min(1, sf / 12) * Math.PI);
          return {
            ...base,
            bodyLean: (10 + slam * 22) * DEG,
            frontHip: 38 * DEG,
            frontKnee: 56 * DEG,
            backHip: -26 * DEG,
            frontShoulder: (-36 + slam * 136) * DEG,
            frontElbow: (74 - slam * 56) * DEG,
            backShoulder: -44 * DEG,
            bottleScale: 1.25,
            bottleAngleOffset: (-20 + slam * 35) * DEG,
            expression: 'focused',
          };
        }
        case 'atk1': {
          // 1A：轻盈前推奶瓶发射奶泡（奶嘴尖端对齐发射点 x=66, z=98）
          const thrust = sf >= 5 && sf <= 12 ? 1 : sf < 5 ? sf / 5 : Math.max(0, 1 - (sf - 12) / 6);
          return {
            ...base,
            bodyLean: (6 + thrust * 6) * DEG,
            frontHip: (16 + thrust * 10) * DEG,
            frontKnee: 18 * DEG,
            backHip: (-14 - thrust * 8) * DEG,
            frontShoulder: lerp(24 * DEG, 74 * DEG, thrust),
            frontElbow: lerp(78 * DEG, 18 * DEG, thrust),
            backShoulder: -24 * DEG,
            backElbow: 42 * DEG,
            bottleAngleOffset: lerp(-35 * DEG, 12 * DEG, thrust),
            expression: 'focused',
          };
        }

        case 'atk2': {
          // 2A：双脚扎稳、双手端平奶瓶持续高压喷射奶束
          const recoil = Math.sin(gf * 0.9) * 2;
          return {
            ...base,
            rootX: -recoil * 0.5,
            rootY: 5,
            bodyLean: 4 * DEG,
            frontHip: 24 * DEG,
            frontKnee: 30 * DEG,
            backHip: -26 * DEG,
            backKnee: 24 * DEG,
            frontShoulder: 68 * DEG,
            frontElbow: 36 * DEG,
            backShoulder: 62 * DEG,
            backElbow: 46 * DEG,
            bottleAngleOffset: -14 * DEG,
            expression: 'focused',
          };
        }

        case 'atk3': {
          // 3A：奶瓶变大 2.4x 高举过顶 → 全力下砸前方地面 + 重压后摇
          if (sf < 9) {
            const t = sf / 9;
            return {
              ...base,
              rootY: -4 * t,
              bodyLean: lerp(4 * DEG, -16 * DEG, t),
              frontHip: 22 * DEG,
              frontKnee: 24 * DEG,
              backHip: -26 * DEG,
              backKnee: 16 * DEG,
              frontShoulder: lerp(60 * DEG, 158 * DEG, t),
              frontElbow: lerp(45 * DEG, 22 * DEG, t),
              backShoulder: lerp(50 * DEG, 152 * DEG, t),
              backElbow: lerp(45 * DEG, 26 * DEG, t),
              bottleScale: lerp(1.2, 2.35, t),
              bottleAngleOffset: -20 * DEG,
              expression: 'focused',
            };
          }
          // 砸地与重压后摇（巨瓶立砸在前方地面）
          const recT = sf > 26 ? (sf - 26) / 10 : 0;
          return {
            ...base,
            rootY: lerp(16, 4, recT),
            bodyLean: lerp(34 * DEG, 10 * DEG, recT),
            headTilt: -10 * DEG,
            frontHip: 34 * DEG,
            frontKnee: 56 * DEG,
            backHip: -36 * DEG,
            backKnee: 26 * DEG,
            frontShoulder: lerp(52 * DEG, 34 * DEG, recT),
            frontElbow: lerp(24 * DEG, 46 * DEG, recT),
            backShoulder: lerp(46 * DEG, 26 * DEG, recT),
            backElbow: lerp(28 * DEG, 48 * DEG, recT),
            bottleScale: lerp(2.35, 1.0, recT),
            bottleGrounded: sf <= 28,
            bottleGroundX: 54,
            bottleGroundY: -44,
            bottleAngleOffset: 0, // 竖直巨瓶砸地
            expression: 'focused',
          };
        }

        case 'atk4': {
          // 4A：砸在地上的巨型奶瓶横卧前方（奶嘴朝角色，瓶底朝前），从瓶底向正前方喷射牛奶！
          const lift = sf > 18 ? (sf - 18) / 8 : 0;
          return {
            ...base,
            rootY: lerp(18, 6, lift),
            bodyLean: lerp(28 * DEG, 12 * DEG, lift),
            headTilt: -12 * DEG,
            frontHip: 34 * DEG,
            frontKnee: 58 * DEG,
            backHip: -34 * DEG,
            backKnee: 32 * DEG,
            frontShoulder: lerp(44 * DEG, 56 * DEG, lift),
            frontElbow: lerp(18 * DEG, 42 * DEG, lift),
            backShoulder: -34 * DEG,
            backElbow: 46 * DEG,
            bottleScale: 2.2,
            bottleGrounded: sf <= 20,
            bottleGroundX: 58,
            bottleGroundY: -18,
            bottleAngleOffset: -Math.PI / 2, // 奶嘴朝左(角色)，瓶底朝右(角色正前方)!
            expression: 'focused',
          };
        }

        case 'atk5': {
          // 5A：将变大的奶瓶转腰全力抛出，随后掌心闪现新奶瓶
          if (sf < 9) {
            const t = sf / 9;
            return {
              ...base,
              rootY: 6,
              bodyLean: lerp(-18 * DEG, 18 * DEG, t),
              frontHip: 26 * DEG,
              frontKnee: 34 * DEG,
              backHip: -30 * DEG,
              backKnee: 24 * DEG,
              frontShoulder: lerp(-24 * DEG, 98 * DEG, t),
              frontElbow: lerp(65 * DEG, 12 * DEG, t),
              backShoulder: lerp(40 * DEG, -38 * DEG, t),
              backElbow: 36 * DEG,
              bottleScale: 2.1,
              bottleAngleOffset: -20 * DEG,
              expression: 'focused',
            };
          }
          // 脱手后挥 + 末尾闪现新常态奶瓶
          const reloaded = sf >= 21;
          return {
            ...base,
            rootY: 4,
            bodyLean: lerp(24 * DEG, 6 * DEG, (sf - 9) / 21),
            frontHip: 26 * DEG,
            frontKnee: 28 * DEG,
            backHip: -26 * DEG,
            backKnee: 20 * DEG,
            frontShoulder: lerp(96 * DEG, 26 * DEG, (sf - 9) / 21),
            frontElbow: lerp(12 * DEG, 60 * DEG, (sf - 9) / 21),
            backShoulder: -32 * DEG,
            backElbow: 36 * DEG,
            bottleVisible: reloaded,
            bottleScale: 1,
            bottleAngleOffset: -30 * DEG,
            expression: 'focused',
          };
        }

        case 'skill1': {
          // 1技能：平滑后拉蓄力 -> 极速掷出奶瓶炮 -> 惯性回位换出新奶瓶
          if (sf < 7) {
            const p = easeInOutQuad(sf / 7);
            return {
              ...base,
              rootY: lerp(0, 10, p),
              bodyLean: lerp(3 * DEG, 24 * DEG, p),
              frontHip: lerp(14 * DEG, 34 * DEG, p),
              frontKnee: lerp(10 * DEG, 48 * DEG, p),
              backHip: lerp(-12 * DEG, -38 * DEG, p),
              backKnee: lerp(10 * DEG, 24 * DEG, p),
              frontShoulder: lerp(18 * DEG, -16 * DEG, p),
              frontElbow: lerp(64 * DEG, 88 * DEG, p),
              backShoulder: lerp(-8 * DEG, 44 * DEG, p),
              backElbow: lerp(18 * DEG, 52 * DEG, p),
              bottleAngleOffset: lerp(-36 * DEG, -5 * DEG, p),
              expression: 'focused',
            };
          }
          const throwT = easeOutCubic(Math.min(1, (sf - 7) / 6));
          const recT = sf > 13 ? easeInOutQuad(Math.min(1, (sf - 13) / 13)) : 0;
          const reloaded = sf >= 15;
          return {
            ...base,
            rootY: lerp(6, 0, recT),
            bodyLean: lerp(24 * DEG, 6 * DEG, recT),
            frontHip: lerp(34 * DEG, 16 * DEG, recT),
            frontKnee: lerp(40 * DEG, 12 * DEG, recT),
            backHip: lerp(-36 * DEG, -14 * DEG, recT),
            backKnee: lerp(20 * DEG, 10 * DEG, recT),
            frontShoulder: sf <= 13 ? lerp(-16 * DEG, 98 * DEG, throwT) : lerp(98 * DEG, 24 * DEG, recT),
            frontElbow: sf <= 13 ? lerp(88 * DEG, 8 * DEG, throwT) : lerp(8 * DEG, 62 * DEG, recT),
            backShoulder: lerp(44 * DEG, -42 * DEG, throwT),
            backElbow: 36 * DEG,
            bottleVisible: reloaded,
            bottleScale: 1,
            bottleAngleOffset: -25 * DEG,
            expression: 'focused',
          };
        }

        case 'skill2': {
          // 2技能：平滑抱瓶蹲聚 -> 双臂大张 360° 环涌奶浪 -> 惯性收势
          if (sf < 6) {
            const p = easeInOutQuad(sf / 6);
            return {
              ...base,
              rootY: lerp(0, 10, p),
              bodyLean: lerp(3 * DEG, 14 * DEG, p),
              frontHip: lerp(14 * DEG, 22 * DEG, p),
              frontKnee: lerp(10 * DEG, 46 * DEG, p),
              backHip: lerp(-12 * DEG, -20 * DEG, p),
              backKnee: lerp(10 * DEG, 46 * DEG, p),
              frontShoulder: lerp(18 * DEG, 36 * DEG, p),
              frontElbow: lerp(64 * DEG, 102 * DEG, p),
              backShoulder: lerp(-8 * DEG, 32 * DEG, p),
              backElbow: lerp(18 * DEG, 102 * DEG, p),
              expression: 'focused',
            };
          }
          const openT = easeOutCubic(Math.min(1, (sf - 6) / 7));
          const recT = sf > 16 ? easeInOutQuad(Math.min(1, (sf - 16) / 10)) : 0;
          return {
            ...base,
            rootY: sf <= 16 ? lerp(10, -4, openT) : lerp(-4, 0, recT),
            bodyLean: sf <= 16 ? lerp(14 * DEG, -10 * DEG, openT) : lerp(-10 * DEG, 3 * DEG, recT),
            headTilt: sf <= 16 ? lerp(0, -12 * DEG, openT) : lerp(-12 * DEG, 0, recT),
            frontHip: lerp(28 * DEG, 14 * DEG, recT),
            frontKnee: lerp(24 * DEG, 10 * DEG, recT),
            backHip: lerp(-28 * DEG, -12 * DEG, recT),
            backKnee: lerp(24 * DEG, 10 * DEG, recT),
            frontShoulder: sf <= 16 ? lerp(36 * DEG, 94 * DEG, openT) : lerp(94 * DEG, 18 * DEG, recT),
            frontElbow: sf <= 16 ? lerp(102 * DEG, 14 * DEG, openT) : lerp(14 * DEG, 64 * DEG, recT),
            backShoulder: sf <= 16 ? lerp(32 * DEG, -80 * DEG, openT) : lerp(-80 * DEG, -8 * DEG, recT),
            backElbow: sf <= 16 ? lerp(102 * DEG, 16 * DEG, openT) : lerp(16 * DEG, 18 * DEG, recT),
            bottleScale: lerp(1.25, 1, recT),
            bottleAngleOffset: -20 * DEG,
            expression: 'focused',
          };
        }

        case 'skill3': {
          // 3技能：0.5s(30帧) 不可移动蓄力 -> 巨量奶潮炮后坐力稳架
          const charge = move.chargeFrames ?? 30;
          if (sf < charge) {
            const vib = Math.sin(gf * 1.6) * 1.5;
            return {
              ...base,
              rootX: vib,
              rootY: 10,
              bodyLean: 14 * DEG,
              frontHip: 34 * DEG,
              frontKnee: 48 * DEG,
              backHip: -36 * DEG,
              backKnee: 32 * DEG,
              frontShoulder: 56 * DEG,
              frontElbow: 64 * DEG,
              backShoulder: 50 * DEG,
              backElbow: 70 * DEG,
              bottleScale: 1.45,
              bottleAngleOffset: -18 * DEG,
              expression: 'focused',
            };
          }
          const recoil = Math.sin(gf * 1.3) * 2.5;
          return {
            ...base,
            rootX: -4 + recoil,
            rootY: 8,
            bodyLean: -6 * DEG,
            headTilt: 6 * DEG,
            frontHip: 36 * DEG,
            frontKnee: 34 * DEG,
            backHip: -38 * DEG,
            backKnee: 36 * DEG,
            frontShoulder: 82 * DEG,
            frontElbow: 24 * DEG,
            backShoulder: 76 * DEG,
            backElbow: 30 * DEG,
            bottleScale: 1.55,
            bottleAngleOffset: -6 * DEG,
            expression: 'focused',
          };
        }
      }
    }
  }
}

function drawLimbSegment(
  ctx: CanvasRenderingContext2D,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  thickness: number,
  fill: string,
): void {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  const ang = Math.atan2(dy, dx);

  ctx.save();
  ctx.translate(x1, y1);
  ctx.rotate(ang);

  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.roundRect(-thickness * 0.25, -thickness / 2, len + thickness * 0.5, thickness, thickness * 0.48);
  ctx.fill();
  ctx.restore();
}

export function drawComicMilkBottle(
  ctx: CanvasRenderingContext2D,
  scale = 1,
): void {
  ctx.save();
  ctx.scale(scale, scale);

  const w = 16;
  const h = 34;

  // 圆润婴儿奶瓶：半透明瓶身 + 奶白液面 + 暖橙粉奶嘴盖圈 + 刻度与高光（作为北笙唯一暖色亮点）
  // 瓶身底层（半透明冷白）
  ctx.fillStyle = 'rgba(226, 232, 248, 0.88)';
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 7);
  ctx.fill();

  // 奶白液体（上沿微弧，带液面高光）
  ctx.fillStyle = '#FFFDF7';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 1.6, -h * 0.12, w - 3.2, h * 0.58, [3, 3, 5.5, 5.5]);
  ctx.fill();
  ctx.fillStyle = '#FFE9D2';
  ctx.beginPath();
  ctx.ellipse(0, -h * 0.12, (w - 3.2) / 2, 1.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 刻度线（长短交替）
  ctx.fillStyle = 'rgba(120, 110, 160, 0.75)';
  ctx.fillRect(w * 0.08, -5, 5, 1.3);
  ctx.fillRect(w * 0.08, 0, 3.4, 1.2);
  ctx.fillRect(w * 0.08, 5, 5, 1.3);
  ctx.fillRect(w * 0.08, 10, 3.4, 1.2);

  // 左侧竖向高光
  ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
  ctx.beginPath();
  ctx.roundRect(-w / 2 + 2, -h / 2 + 4, 2.2, h * 0.5, 1.1);
  ctx.fill();

  // 瓶盖圈（暖橙粉，带上沿亮边）
  ctx.fillStyle = '#FB8F7B';
  ctx.beginPath();
  ctx.roundRect(-w * 0.54, -h / 2 - 6.5, w * 1.08, 8, 3.5);
  ctx.fill();
  ctx.fillStyle = '#FFC1AE';
  ctx.fillRect(-w * 0.44, -h / 2 - 5.6, w * 0.88, 1.6);

  // 奶嘴（奶黄圆头 + 小顶尖）
  ctx.fillStyle = '#FFE3B8';
  ctx.beginPath();
  ctx.moveTo(-3.6, -h / 2 - 6);
  ctx.quadraticCurveTo(-4.4, -h / 2 - 12, 0, -h / 2 - 13);
  ctx.quadraticCurveTo(4.4, -h / 2 - 12, 3.6, -h / 2 - 6);
  ctx.closePath();
  ctx.fill();

  // 柔和描边
  ctx.strokeStyle = SOFT_EDGE;
  ctx.lineWidth = 1.2 / Math.sqrt(scale);
  ctx.beginPath();
  ctx.roundRect(-w / 2, -h / 2, w, h, 7);
  ctx.stroke();

  ctx.restore();
}

function drawGumiBackHair(
  ctx: CanvasRenderingContext2D,
  pal: ReturnType<typeof getPalette>,
  frame: number,
): void {
  const wave = Math.sin(frame * 0.1) * 2.8;
  // 1. 底层冰蓝内挑染微卷发尾（还原立绘内层冰蓝挑染）
  ctx.fillStyle = '#7DD3FC';
  ctx.beginPath();
  ctx.moveTo(-12, -22);
  ctx.quadraticCurveTo(-24 + wave * 0.9, 2, -20 + wave * 1.25, 22);
  ctx.quadraticCurveTo(-13 + wave * 1.1, 31, -4 + wave * 0.8, 25);
  ctx.quadraticCurveTo(6 + wave * 0.5, 29, 12 + wave * 0.4, 17);
  ctx.quadraticCurveTo(10, -2, 6, -18);
  ctx.closePath();
  ctx.fill();

  // 2. 主层银白及肩微卷中长发
  ctx.fillStyle = pal.hairDark;
  ctx.beginPath();
  ctx.moveTo(-14, -28);
  ctx.quadraticCurveTo(-25 + wave * 0.8, -6, -21 + wave * 1.15, 16);
  ctx.quadraticCurveTo(-15 + wave * 1.0, 24, -7 + wave * 0.7, 19);
  ctx.quadraticCurveTo(2 + wave * 0.5, 23, 8 + wave * 0.35, 12);
  ctx.quadraticCurveTo(9, -6, 5, -24);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.moveTo(-11, -30);
  ctx.quadraticCurveTo(-20 + wave * 0.65, -8, -17 + wave * 0.95, 13);
  ctx.quadraticCurveTo(-10 + wave * 0.8, 19, -3 + wave * 0.55, 14);
  ctx.quadraticCurveTo(4 + wave * 0.4, 17, 7, 8);
  ctx.quadraticCurveTo(7, -8, 4, -26);
  ctx.closePath();
  ctx.fill();
}

function drawHuihuikuBackHair(
  ctx: CanvasRenderingContext2D,
  pal: ReturnType<typeof getPalette>,
  frame: number,
): void {
  const wave = Math.sin(frame * 0.11) * 3.2;

  // 1. 底层栗棕微卷披肩长发（自然垂落至后背/腰际，带蓬松大波浪发尾）
  ctx.fillStyle = pal.hairDark;
  ctx.beginPath();
  ctx.moveTo(-13, -30);
  ctx.quadraticCurveTo(-26 + wave * 0.8, -6, -24 + wave * 1.25, 22);
  ctx.quadraticCurveTo(-22 + wave * 1.4, 38, -12 + wave * 1.1, 41);
  ctx.quadraticCurveTo(-4 + wave * 0.85, 45, 3 + wave * 0.65, 34);
  ctx.quadraticCurveTo(9 + wave * 0.45, 16, 4, -14);
  ctx.closePath();
  ctx.fill();

  // 2. 中层栗棕柔顺主发束（层次微卷轮廓）
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.moveTo(-10, -32);
  ctx.quadraticCurveTo(-21 + wave * 0.7, -6, -19 + wave * 1.05, 20);
  ctx.quadraticCurveTo(-16 + wave * 1.15, 34, -7 + wave * 0.85, 35);
  ctx.quadraticCurveTo(1 + wave * 0.55, 31, 4 + wave * 0.3, 12);
  ctx.quadraticCurveTo(4, -6, 1, -18);
  ctx.closePath();
  ctx.fill();

  // 3. 暖栗光泽高光弧线
  ctx.strokeStyle = pal.hairHi;
  ctx.lineWidth = 2.0;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -10);
  ctx.quadraticCurveTo(-16 + wave * 0.55, 6, -12 + wave * 0.85, 22);
  ctx.stroke();
}

function drawTianxiBackHair(
  ctx: CanvasRenderingContext2D,
  pal: ReturnType<typeof getPalette>,
  frame: number,
): void {
  const longSway = Math.sin(frame * 0.1) * 3.6;

  // 1. 底层及腰银紫微卷长发（带飘逸波浪发梢，严格垫在西装背后）
  ctx.fillStyle = pal.hairDark;
  ctx.beginPath();
  ctx.moveTo(-14, -30);
  ctx.quadraticCurveTo(-27 + longSway * 0.85, -2, -23 + longSway * 1.4, 46);
  ctx.quadraticCurveTo(-15 + longSway * 1.2, 56, -7 + longSway * 0.9, 48);
  ctx.quadraticCurveTo(-1 + longSway * 0.8, 55, 3 + longSway * 0.6, 40);
  ctx.quadraticCurveTo(6 + longSway * 0.4, 14, 2, -16);
  ctx.closePath();
  ctx.fill();

  // 2. 中层柔顺银紫主发层
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  ctx.moveTo(-11, -32);
  ctx.quadraticCurveTo(-22 + longSway * 0.75, -2, -18 + longSway * 1.15, 40);
  ctx.quadraticCurveTo(-10 + longSway * 0.8, 49, -2 + longSway * 0.55, 37);
  ctx.quadraticCurveTo(3 + longSway * 0.3, 12, 0, -18);
  ctx.closePath();
  ctx.fill();

  // 3. 长发柔光丝绸高光弧
  ctx.strokeStyle = pal.hairHi;
  ctx.lineWidth = 2.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-14, -8);
  ctx.quadraticCurveTo(-16 + longSway * 0.5, 10, -12 + longSway * 0.8, 24);
  ctx.stroke();

  // 4. 脑后标志性深藏青双翼大蝴蝶结 + 两条飘逸垂带
  const bx = -16 + longSway * 0.25;
  ctx.fillStyle = '#151424';
  // 飘带
  ctx.beginPath();
  ctx.moveTo(bx + 1, -13);
  ctx.quadraticCurveTo(bx - 5 + longSway * 0.6, -2, bx - 3 + longSway * 0.9, 10);
  ctx.lineTo(bx + 1 + longSway * 0.8, 8);
  ctx.quadraticCurveTo(bx + 2 + longSway * 0.4, -2, bx + 3, -13);
  ctx.closePath();
  ctx.fill();
  // 双翼蝴蝶结
  ctx.fillStyle = pal.bow;
  ctx.beginPath();
  ctx.ellipse(bx, -19, 7.2, 3.8, -0.52, 0, Math.PI * 2);
  ctx.ellipse(bx + 1, -11.5, 6.8, 3.6, 0.52, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#33314A';
  ctx.beginPath();
  ctx.arc(bx + 1.5, -15.2, 2.4, 0, Math.PI * 2);
  ctx.fill();
}

function drawMiniStar5(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  r: number,
  color: string,
  stroke?: string,
): void {
  const inner = r * 0.44;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let k = 0; k < 10; k++) {
    const rad = k % 2 === 0 ? r : inner;
    const a = -Math.PI / 2 + (k * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (k === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = 0.8;
    ctx.stroke();
  }
  ctx.restore();
}

function drawAnimeHead(
  ctx: CanvasRenderingContext2D,
  pal: ReturnType<typeof getPalette>,
  expr: RigPose['expression'],
  frame: number,
  maomaoMouthMode: 'none' | 'spit' | 'puff' = 'none',
): void {
  const sway = Math.sin(frame * 0.1) * 0.9;

  // 颈部
  ctx.fillStyle = pal.skinShade;
  ctx.fillRect(-4, -6, 8, 9);

  // 1. 底层暗发（贴合后脑轮廓，不向下越界盖住躯干；恬溪的及腰长发已在躯干后层绘制）
  ctx.fillStyle = pal.hairDark;
  ctx.beginPath();
  ctx.moveTo(-5, -3);
  ctx.quadraticCurveTo(-13 + sway * 0.5, -6, -15 + sway * 0.7, -13);
  ctx.quadraticCurveTo(-20 + sway, -22, -16, -32);
  ctx.quadraticCurveTo(-10, -40, 2, -39.5);
  ctx.quadraticCurveTo(14, -38.5, 17.5, -26);
  ctx.lineTo(14, -14);
  ctx.lineTo(-4, -6);
  ctx.closePath();
  ctx.fill();

  // 2. 少年侧面微 3/4 脸型（柔和鼻尖与干净下颌）
  ctx.fillStyle = pal.skin;
  ctx.beginPath();
  ctx.moveTo(-9, -28);
  ctx.lineTo(10, -28);
  ctx.lineTo(13.2, -18);
  ctx.lineTo(14.8, -14.8);
  ctx.lineTo(13, -12.8);
  ctx.lineTo(12, -6.8);
  ctx.quadraticCurveTo(8.5, -2.5, 3, -2.5);
  ctx.lineTo(-6.5, -5.5);
  ctx.lineTo(-9.5, -14);
  ctx.closePath();
  ctx.fill();

  // 柔和耳廓
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.ellipse(-5.5, -14.5, 2.5, 3.6, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // 冷灰紫半垂动漫眼眸
  if (expr === 'hurt') {
    ctx.strokeStyle = pal.hairDark;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(4, -17.5);
    ctx.lineTo(10.5, -15.5);
    ctx.lineTo(5, -13.5);
    ctx.stroke();
  } else {
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(4.2, -17.4, 7.2, 4);
    ctx.fillStyle = pal.eye;
    ctx.beginPath();
    ctx.roundRect(6.8, -17.2, 4, 3.6, 1.4);
    ctx.fill();
    // 瞳孔深色与精致高光点
    ctx.fillStyle = '#1E1B4B';
    ctx.beginPath();
    ctx.arc(8.9, -15.3, 1.15, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(7.8, -16.4, 0.85, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.hairDark;
    ctx.fillRect(3.8, -18, 8.2, 1.5);
  }

  // 恬溪淡粉腮红、猫猫元气腮红与张嘴哈气/鼓腮表情 & 北笙标志性温和浅笑
  if (pal.isTianxi) {
    ctx.fillStyle = 'rgba(244, 143, 177, 0.34)';
    ctx.beginPath();
    ctx.ellipse(5.5, -11.4, 3.4, 1.5, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.isMaomao) {
    // 朝凪猫猫柔和粉腮红
    ctx.fillStyle = 'rgba(251, 146, 160, 0.38)';
    ctx.beginPath();
    ctx.ellipse(5.2, -11.2, 3.6, 1.7, 0, 0, Math.PI * 2);
    ctx.fill();
    if (maomaoMouthMode === 'spit') {
      // 哈气吐星张嘴表情 + 可爱小虎牙 + 口内金/彩微光
      ctx.fillStyle = '#9F1239';
      ctx.beginPath();
      ctx.ellipse(10.8, -7.8, 3.2, 3.6, 0.12, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = pal.maomaoDomain ? '#F472B6' : '#FEF08A';
      ctx.beginPath();
      ctx.arc(11.4, -7.6, 1.8, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.moveTo(9.8, -10.8);
      ctx.lineTo(10.8, -9.0);
      ctx.lineTo(11.6, -10.6);
      ctx.closePath();
      ctx.fill();
    } else if (maomaoMouthMode === 'puff') {
      // 4A 蓄力鼓腮嘟嘴
      ctx.fillStyle = pal.skin;
      ctx.beginPath();
      ctx.arc(10.5, -8.5, 3.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(146, 64, 14, 0.72)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(11.6, -8.0, 1.2, 0, Math.PI * 2);
      ctx.stroke();
    } else if (expr !== 'hurt') {
      // 日常软萌猫猫嘴
      ctx.strokeStyle = 'rgba(120, 72, 58, 0.72)';
      ctx.lineWidth = 1.1;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(8.2, -7.8);
      ctx.quadraticCurveTo(10.2, -6.9, 11.6, -8.0);
      ctx.stroke();
    }
  } else if (pal.isBeisheng && expr !== 'hurt') {
    ctx.strokeStyle = 'rgba(100, 65, 65, 0.65)';
    ctx.lineWidth = 1.1;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(7.5, -8.2);
    ctx.quadraticCurveTo(10.5, -7.2, 11.8, -8.6);
    ctx.stroke();
  }

  // 3. 主发层（严格对齐参考图：蓬松圆润微卷短发，无扎刺尖角，柔和内扣发束与垂落刘海）
  ctx.fillStyle = pal.hair;
  ctx.beginPath();
  // 后颈内收碎发尾 -> 饱满后脑波浪弧线 -> 蓬松头顶
  ctx.moveTo(-6, -6);
  ctx.quadraticCurveTo(-11, -8, -13 + sway * 0.4, -13);
  ctx.quadraticCurveTo(-18 + sway * 0.8, -17, -17.5 + sway * 0.7, -24);
  ctx.quadraticCurveTo(-18.5 + sway * 0.5, -31, -11, -37);
  ctx.quadraticCurveTo(-2, -41.5, 8, -38.5);
  ctx.quadraticCurveTo(16, -35.5, 17.5, -25.5);
  // 前额轻柔微弯的分层刘海（贴近眉眼，柔和自然）
  ctx.quadraticCurveTo(17.5, -20, 14.2, -16.5);
  ctx.quadraticCurveTo(13.5, -21, 11.2, -22.5);
  ctx.quadraticCurveTo(11, -17.5, 8.5, -15.2);
  ctx.quadraticCurveTo(7.5, -20.5, 5.2, -22);
  ctx.quadraticCurveTo(4.5, -17, 1.8, -15.5);
  ctx.quadraticCurveTo(0.8, -20.5, -1.5, -21);
  // 贴耳垂落的柔和鬓角（微露耳朵）
  ctx.quadraticCurveTo(-2.8, -14, -4.5, -10.5);
  ctx.quadraticCurveTo(-5.8, -14.5, -6.5, -16.5);
  ctx.quadraticCurveTo(-8.5, -11, -6, -6);
  ctx.closePath();
  ctx.fill();

  // 4. 参考图同款蓬松分层发束柔和冷紫高光弧（表现微卷层次感）
  ctx.fillStyle = pal.hairHi;
  ctx.beginPath();
  ctx.moveTo(-11, -29);
  ctx.quadraticCurveTo(-1, -37.5, 11.5, -30);
  ctx.quadraticCurveTo(3, -33.5, -5.5, -29);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(-14.5, -22);
  ctx.quadraticCurveTo(-9, -28.5, -1, -25);
  ctx.quadraticCurveTo(-8, -24.5, -12.5, -19.5);
  ctx.closePath();
  ctx.fill();

  // 5. 恬溪专属：耳前轻垂至肩头的一缕纤细侧发（对齐参考图 FACE SIDE，不遮脸不挡领结）
  if (pal.isTianxi) {
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-2, -18);
    ctx.quadraticCurveTo(-5, -4, -3.5 + sway * 0.5, 9);
    ctx.quadraticCurveTo(-1.2 + sway * 0.4, 11, 0.2 + sway * 0.3, 6);
    ctx.quadraticCurveTo(-0.5, -4, 0.8, -16);
    ctx.closePath();
    ctx.fill();
  }

  // 6. 泷泽 辰专属：脑后小束银白低马尾 + 头顶一对深灰垂耳（对齐角色设定立绘）
  if (pal.isChen) {
    // 脑后小马尾（暗红发绳 + 银白尾束）
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-12, -8);
    ctx.quadraticCurveTo(-21 + sway * 1.4, -2, -18 + sway * 1.8, 12);
    ctx.quadraticCurveTo(-13 + sway * 1.4, 11, -10 + sway * 0.8, 2);
    ctx.quadraticCurveTo(-9, -4, -10, -8);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#1E293B';
    ctx.beginPath();
    ctx.arc(-11.5, -6.5, 2.3, 0, Math.PI * 2);
    ctx.fill();

    // 头顶单侧一只深灰软垂耳（侧面视角只露朝向镜头一侧，对齐 FACE SIDE 立绘）
    ctx.fillStyle = '#535060';
    ctx.beginPath();
    ctx.ellipse(-2.5, -34.5, 8.2, 4.6, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = pal.bow;
    ctx.beginPath();
    ctx.ellipse(-2, -35.2, 7.2, 3.8, -0.45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#9490A4';
    ctx.beginPath();
    ctx.ellipse(-1.2, -36, 4.2, 1.8, -0.45, 0, Math.PI * 2);
    ctx.fill();
  }

  // 7. 琴吹 未夜专属：灰黑微卷中长发+青绿挑染发尾 + 黑色军帽与护目镜（对齐角色设定立绘）
  if (pal.isMiya) {
    // 垂肩波浪后发（灰黑主体 + 底部青绿发尾挑染 #9BB89F）
    ctx.fillStyle = pal.hairDark;
    ctx.beginPath();
    ctx.moveTo(-12, -16);
    ctx.quadraticCurveTo(-20 + sway * 1.2, -2, -16 + sway * 1.6, 15);
    ctx.quadraticCurveTo(-10 + sway * 1.2, 18, -5 + sway * 0.8, 12);
    ctx.quadraticCurveTo(-6, -2, -8, -14);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.piping; // 青绿挑染发尾
    ctx.beginPath();
    ctx.moveTo(-16 + sway * 1.4, 8);
    ctx.quadraticCurveTo(-18 + sway * 1.7, 15, -13 + sway * 1.5, 19);
    ctx.quadraticCurveTo(-9 + sway * 1.2, 16, -9 + sway * 1.0, 9);
    ctx.closePath();
    ctx.fill();

    // 耳前青绿发尾侧绺
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-1, -15);
    ctx.quadraticCurveTo(-4, -3, -2.5 + sway * 0.5, 9);
    ctx.lineTo(0.8 + sway * 0.4, 7);
    ctx.quadraticCurveTo(0, -4, 1.5, -14);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.piping;
    ctx.beginPath();
    ctx.arc(-1.4 + sway * 0.5, 9.5, 2.2, 0, Math.PI * 2);
    ctx.fill();

    // 黑色军装鸭舌帽（帽冠 + 帽檐 + 护目镜）
    ctx.fillStyle = '#23252C';
    ctx.beginPath();
    ctx.ellipse(-1, -29.5, 16.5, 9.5, -0.08, Math.PI, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
    // 帽带
    ctx.fillStyle = '#16181E';
    ctx.fillRect(-16.5, -30.5, 31, 4.2);
    // 帽带金属小卡扣
    ctx.fillStyle = '#9BB89F';
    ctx.fillRect(-6, -30.2, 2.2, 3.6);
    ctx.fillRect(-2.5, -30.2, 1.8, 3.6);
    // 向前探出的鸭舌帽檐
    ctx.fillStyle = '#181A20';
    ctx.beginPath();
    ctx.moveTo(4, -27.5);
    ctx.quadraticCurveTo(18, -26.5, 22, -23.2);
    ctx.quadraticCurveTo(14, -22.5, 4, -24.5);
    ctx.closePath();
    ctx.fill();
    // 护目镜镜框与暗色反光镜片
    ctx.fillStyle = '#333742';
    ctx.beginPath();
    ctx.roundRect(1, -35.8, 12.5, 7.2, 3);
    ctx.fill();
    ctx.fillStyle = '#14171E';
    ctx.beginPath();
    ctx.roundRect(2.6, -34.4, 9.4, 4.4, 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(4.5, -33.4);
    ctx.lineTo(10, -33.4);
    ctx.stroke();
  }

  // 朝凪猫猫专属：橘金毛茸茸尖猫耳（随动作与哈气弹性微动）+ 领域彩星发饰
  if (pal.isMaomao) {
    const twitch =
      maomaoMouthMode === 'spit'
        ? -2.8 + Math.sin(frame * 1.4) * 1.6
        : maomaoMouthMode === 'puff'
          ? -1.6
          : Math.sin(frame * 0.12) * 1.1;

    // 后侧猫耳（偏左上方）
    ctx.fillStyle = pal.hairDark;
    ctx.beginPath();
    ctx.moveTo(-10, -33);
    ctx.lineTo(-14.5 + twitch * 0.7, -48.5);
    ctx.lineTo(-1.5, -37.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.bow;
    ctx.beginPath();
    ctx.moveTo(-8.8, -34.5);
    ctx.lineTo(-12.2 + twitch * 0.55, -44.8);
    ctx.lineTo(-3.5, -37.2);
    ctx.closePath();
    ctx.fill();

    // 前侧猫耳（偏右上方，带高光毛尖）
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(0.5, -36.5);
    ctx.lineTo(6.2 + twitch, -50.2);
    ctx.lineTo(12.2, -33.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = pal.bow;
    ctx.beginPath();
    ctx.moveTo(2.4, -36.2);
    ctx.lineTo(6.2 + twitch * 0.85, -45.8);
    ctx.lineTo(9.8, -34.6);
    ctx.closePath();
    ctx.fill();
    // 耳尖淡金高光
    ctx.strokeStyle = pal.hairHi;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(1.5, -37.5);
    ctx.lineTo(6.2 + twitch, -50.0);
    ctx.stroke();

    // 领域展开时发梢点缀迷你彩星发卡
    if (pal.maomaoDomain) {
      drawMiniStar5(ctx, -4, -31, 3.2, '#F472B6', '#FFFFFF');
      drawMiniStar5(ctx, 1.5, -28.5, 2.5, '#38BDF8', '#FFFFFF');
    }
  }

  // 绘绘骷专属：栗棕微卷披肩前发束 + 左侧金边深色发夹 + 琥珀金水滴耳坠
  if (pal.isHuihuiku) {
    const lockSway = Math.sin(frame * 0.11) * 1.4;
    // 两侧垂落过肩的栗棕微卷鬓发/长发束（让长发在正面与侧面都一眼可见）
    ctx.fillStyle = pal.hairDark;
    ctx.beginPath();
    ctx.moveTo(-13, -18);
    ctx.quadraticCurveTo(-18 + lockSway * 0.8, -2, -14 + lockSway, 16);
    ctx.quadraticCurveTo(-9 + lockSway * 0.7, 20, -6 + lockSway * 0.4, 11);
    ctx.quadraticCurveTo(-7, -2, -8, -15);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-11, -20);
    ctx.quadraticCurveTo(-16 + lockSway * 0.7, -4, -12 + lockSway * 0.9, 13);
    ctx.quadraticCurveTo(-7 + lockSway * 0.5, 16, -5 + lockSway * 0.3, 7);
    ctx.closePath();
    ctx.fill();

    // 右颊前垂落的一缕细长微卷发丝
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(9, -18);
    ctx.quadraticCurveTo(13 + lockSway * 0.4, -5, 9.5 + lockSway * 0.6, 10);
    ctx.quadraticCurveTo(6.5 + lockSway * 0.4, 12, 6, 3);
    ctx.quadraticCurveTo(7.5, -6, 6.5, -16);
    ctx.closePath();
    ctx.fill();

    // 左侧双杠金边深炭发夹（还原立绘）
    ctx.save();
    ctx.translate(-3.5, -28.5);
    ctx.rotate(-0.24);
    ctx.fillStyle = '#2B3040';
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 0.95;
    ctx.beginPath();
    ctx.roundRect(-4.6, -1.8, 9.2, 3.6, 1.4);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E5C158';
    ctx.fillRect(-2.8, -0.45, 5.6, 0.9);
    ctx.restore();

    // 琥珀水滴耳坠（随头部微晃）
    const dropSway = Math.sin(frame * 0.12) * 0.8;
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(-4.8, -12.8);
    ctx.lineTo(-4.8 + dropSway * 0.4, -8.5);
    ctx.stroke();
    ctx.fillStyle = '#EAB308';
    ctx.beginPath();
    ctx.ellipse(-4.8 + dropSway * 0.6, -7.2, 1.8, 2.6, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FEF9C3';
    ctx.beginPath();
    ctx.arc(-5.3 + dropSway * 0.6, -8.0, 0.75, 0, Math.PI * 2);
    ctx.fill();
  }

  // 晓月 鴣糸专属：银白淡紫内耳兽耳 + 额前冰蓝挑染 + 银白微卷鬓发 + 白色高领菱形颈环
  if (pal.isGumi) {
    const lockSway = Math.sin(frame * 0.1) * 1.3;

    // 1. 银白狼/猫兽耳（淡紫内耳绒毛）
    for (const [ex, ey, tilt] of [
      [-8.5, -31.5, -0.34],
      [6.5, -31.5, 0.3],
    ]) {
      ctx.save();
      ctx.translate(ex, ey);
      ctx.rotate(tilt);
      ctx.fillStyle = pal.hair;
      ctx.strokeStyle = pal.hairDark;
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.moveTo(-6, 4);
      ctx.quadraticCurveTo(-5, -8, 0, -13);
      ctx.quadraticCurveTo(5, -7, 6, 4);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // 淡紫内耳绒毛
      ctx.fillStyle = pal.tieStripe;
      ctx.beginPath();
      ctx.moveTo(-3.2, 2.5);
      ctx.quadraticCurveTo(-2.4, -4.5, 0, -8.5);
      ctx.quadraticCurveTo(2.4, -4.5, 3.2, 2.5);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 2. 两侧银白微卷垂落鬓发（带冰蓝发尾挑染）
    ctx.fillStyle = pal.hair;
    ctx.beginPath();
    ctx.moveTo(-12.5, -20);
    ctx.quadraticCurveTo(-16.5 + lockSway * 0.6, -4, -13 + lockSway, 10);
    ctx.quadraticCurveTo(-8.5 + lockSway * 0.5, 13, -6.5, 4);
    ctx.quadraticCurveTo(-8, -6, -8, -17);
    ctx.closePath();
    ctx.fill();

    // 额前右侧标志性冰蓝挑染一缕（还原立绘 FACE FRONT）
    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.moveTo(4.2, -31);
    ctx.quadraticCurveTo(8.2, -21, 5.8 + lockSway * 0.35, -9.5);
    ctx.quadraticCurveTo(3.6, -12, 4.4, -20);
    ctx.quadraticCurveTo(2.4, -26, 2.2, -30.5);
    ctx.closePath();
    ctx.fill();

    // 右颊前垂落银白+冰蓝挑染发束
    ctx.fillStyle = '#7DD3FC';
    ctx.beginPath();
    ctx.moveTo(9.5, -16);
    ctx.quadraticCurveTo(13.2 + lockSway * 0.4, -3, 10.5 + lockSway * 0.5, 10);
    ctx.quadraticCurveTo(7.8, 11, 7.2, 2);
    ctx.closePath();
    ctx.fill();

    // 3. 白色高领颈环 + 银色菱形金属坠饰
    ctx.fillStyle = '#E6E8F0';
    ctx.fillRect(-5.2, -2.8, 10.4, 4.6);
    ctx.fillStyle = '#262330';
    ctx.fillRect(-5.2, -1.0, 10.4, 1.3);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -3.2);
    ctx.lineTo(2.2, -0.4);
    ctx.lineTo(0, 2.4);
    ctx.lineTo(-2.2, -0.4);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
}

function drawTorsoBlazer(
  ctx: CanvasRenderingContext2D,
  pal: ReturnType<typeof getPalette>,
  katanaDrawn = false,
  miyaCloakFlare = 0,
): void {
  // 晓月 鴣糸专属：白色/淡银灰高领长款机能风衣（深灰肩带皮扣、酒红垂坠缎带、燕尾下摆菱形金属坠饰）+ 黑色束腰内搭 + 深灰百褶短裙
  if (pal.isGumi) {
    // 1. 风衣背后长燕尾下摆（左右开叉 + 尖端银色菱形金属坠饰）
    ctx.fillStyle = pal.blazerDark;
    ctx.beginPath();
    ctx.moveTo(-14, -12);
    ctx.lineTo(-24, 34);
    ctx.lineTo(-14, 43);
    ctx.lineTo(-4, 24);
    ctx.lineTo(4, 24);
    ctx.lineTo(14, 43);
    ctx.lineTo(24, 34);
    ctx.lineTo(14, -12);
    ctx.closePath();
    ctx.fill();

    // 燕尾下摆尖端银色菱形金属坠饰
    for (const dx of [-14, 14]) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.moveTo(dx, 42);
      ctx.lineTo(dx, 46);
      ctx.stroke();
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(dx, 45);
      ctx.lineTo(dx + 2.4, 49);
      ctx.lineTo(dx, 53);
      ctx.lineTo(dx - 2.4, 49);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // 2. 深灰百褶短裙（底部双细白边）
    ctx.fillStyle = pal.skirt;
    ctx.beginPath();
    ctx.moveTo(-11.5, -5);
    ctx.lineTo(11.5, -5);
    ctx.lineTo(17.5, 21);
    ctx.lineTo(-17.5, 21);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#262330';
    ctx.lineWidth = 1.1;
    for (const px of [-10, -5, 0, 5, 10]) {
      ctx.beginPath();
      ctx.moveTo(px * 0.65, -4);
      ctx.lineTo(px * 1.1, 20.5);
      ctx.stroke();
    }
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-17, 19);
    ctx.lineTo(17, 19);
    ctx.stroke();

    // 3. 黑色系带束腰内搭
    ctx.fillStyle = pal.vest;
    ctx.beginPath();
    ctx.moveTo(-10.5, -41);
    ctx.lineTo(10.5, -41);
    ctx.lineTo(11, -5);
    ctx.lineTo(-11, -5);
    ctx.closePath();
    ctx.fill();

    // 胸前交叉黑皮带与银色菱形扣
    ctx.strokeStyle = '#475569';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-7, -39);
    ctx.lineTo(7, -27);
    ctx.moveTo(7, -39);
    ctx.lineTo(-7, -27);
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(0, -35.5);
    ctx.lineTo(2.4, -33);
    ctx.lineTo(0, -30.5);
    ctx.lineTo(-2.4, -33);
    ctx.closePath();
    ctx.fill();

    // 4. 白色/淡银灰高领长款机能风衣左右前襟
    ctx.fillStyle = pal.blazer;
    ctx.strokeStyle = pal.blazerDark;
    ctx.lineWidth = 0.9;
    // 左前襟
    ctx.beginPath();
    ctx.moveTo(-13.5, -42);
    ctx.lineTo(-4.5, -42);
    ctx.lineTo(-6.5, -6);
    ctx.lineTo(-19.5, 29);
    ctx.lineTo(-23, 21);
    ctx.lineTo(-14.5, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 右前襟
    ctx.beginPath();
    ctx.moveTo(13.5, -42);
    ctx.lineTo(4.5, -42);
    ctx.lineTo(6.5, -6);
    ctx.lineTo(19.5, 29);
    ctx.lineTo(23, 21);
    ctx.lineTo(14.5, -10);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 高立机能翻领（深灰内衬）
    ctx.fillStyle = '#E6E8F0';
    ctx.strokeStyle = '#262330';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-12, -41);
    ctx.lineTo(-15.5, -47);
    ctx.lineTo(-5.5, -44);
    ctx.lineTo(5.5, -44);
    ctx.lineTo(15.5, -47);
    ctx.lineTo(12, -41);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 深灰肩带皮扣 + 腰带
    ctx.fillStyle = '#262330';
    ctx.fillRect(-13.5, -40, 5.2, 3.2);
    ctx.fillRect(8.3, -40, 5.2, 3.2);
    ctx.fillRect(-11.5, -10, 23, 3.2);
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(-2.2, -10.3, 4.4, 3.8);

    // 标志性酒红垂坠缎带（从腰侧斜垂至腿侧，带银色菱形纹）
    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.moveTo(6.5, -8);
    ctx.lineTo(11.5, -8);
    ctx.lineTo(16.5, 30);
    ctx.lineTo(13.2, 34);
    ctx.lineTo(10.5, 28);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.moveTo(13.0, 20);
    ctx.lineTo(14.8, 23);
    ctx.lineTo(13.0, 26);
    ctx.lineTo(11.2, 23);
    ctx.closePath();
    ctx.fill();
    return;
  }

  // 绘绘骷专属：墨绿带兜帽森系短披风（胸口金色世界树圆扣+金枝绣纹+立体绿叶）+ 深炭蓝收腰裙甲 + 皮带腰包 + 不对称开叉裙摆
  if (pal.isHuihuiku) {
    // 1. 内层白色短衬裙
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.moveTo(-11, -3);
    ctx.lineTo(11, -3);
    ctx.lineTo(17, 21);
    ctx.lineTo(-17, 21);
    ctx.closePath();
    ctx.fill();

    // 2. 不对称开叉外裙（深炭蓝主裙 + 墨绿拼接侧摆 + 金色树枝刺绣）
    ctx.fillStyle = '#3E5C43';
    ctx.beginPath();
    ctx.moveTo(-13, -4);
    ctx.lineTo(-4, -4);
    ctx.lineTo(-11, 29);
    ctx.lineTo(-23, 25);
    ctx.closePath();
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(5, -4);
    ctx.lineTo(14, -4);
    ctx.lineTo(24, 28);
    ctx.lineTo(13, 30);
    ctx.closePath();
    ctx.fill();

    // 主层深炭蓝斜开叉裙片
    ctx.fillStyle = pal.skirt;
    ctx.beginPath();
    ctx.moveTo(-12.5, -5);
    ctx.lineTo(12.5, -5);
    ctx.lineTo(20, 26);
    ctx.lineTo(7, 17);
    ctx.lineTo(-4, 24);
    ctx.lineTo(-19, 27);
    ctx.closePath();
    ctx.fill();

    // 裙摆鎏金滚边与金枝纹
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-19, 26.5);
    ctx.lineTo(-4, 23.5);
    ctx.lineTo(7, 16.5);
    ctx.lineTo(20, 25.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(11, 8);
    ctx.quadraticCurveTo(15, 14, 17, 21);
    ctx.moveTo(13, 13);
    ctx.lineTo(16.5, 12.5);
    ctx.stroke();

    // 3. 深炭蓝收腰紧身裙甲与立领
    ctx.fillStyle = pal.vest;
    ctx.beginPath();
    ctx.roundRect(-12, -38, 24, 34, 4);
    ctx.fill();
    // 胸前白色衬衫菱形内衬与金扣
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.moveTo(-3.5, -36);
    ctx.lineTo(4.5, -36);
    ctx.lineTo(2.5, -18);
    ctx.lineTo(-2.5, -18);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(-5.5, -34);
    ctx.lineTo(-3.5, -12);
    ctx.moveTo(6.5, -34);
    ctx.lineTo(4.5, -12);
    ctx.stroke();

    // 4. 棕色收腰皮带 + 右侧小腰包
    ctx.fillStyle = '#5C3D28';
    ctx.fillRect(-12.5, -9.5, 25, 4.2);
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.1;
    ctx.strokeRect(-2.2, -9.8, 4.8, 4.6);
    // 右侧小腰包（还原立绘）
    ctx.fillStyle = '#6B4C35';
    ctx.strokeStyle = '#3B281B';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(7, -8, 8.5, 9.5, 2.2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E5C158';
    ctx.beginPath();
    ctx.arc(11.2, -4.5, 1.3, 0, Math.PI * 2);
    ctx.fill();

    // 5. 墨绿色带兜帽森系短披风（层次折边 + 立体嫩叶 + 金枝绣纹 + 胸口金色世界树圆扣）
    // 背后垂落兜帽轮廓
    ctx.fillStyle = pal.blazerDark;
    ctx.beginPath();
    ctx.moveTo(-15, -37);
    ctx.quadraticCurveTo(-22, -30, -19, -18);
    ctx.lineTo(-8, -22);
    ctx.closePath();
    ctx.fill();

    // 主披风肩摆
    ctx.fillStyle = pal.blazer;
    ctx.beginPath();
    ctx.moveTo(-16, -37);
    ctx.quadraticCurveTo(0, -41, 16, -37);
    ctx.lineTo(22, -20);
    ctx.quadraticCurveTo(10, -16, 0, -20);
    ctx.quadraticCurveTo(-11, -16, -21, -20);
    ctx.closePath();
    ctx.fill();

    // 披风金枝绣纹与底边金线
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.15;
    ctx.beginPath();
    ctx.moveTo(-20, -21);
    ctx.quadraticCurveTo(-10, -17.5, 0, -21);
    ctx.quadraticCurveTo(10, -17.5, 21, -21);
    ctx.stroke();

    // 披风肩部立体绿叶饰带
    for (const [lx, ly, lr] of [
      [-12, -31, -0.5],
      [-7, -33, -0.3],
      [9, -33, 0.35],
      [14, -30, 0.55],
    ]) {
      ctx.save();
      ctx.translate(lx, ly);
      ctx.rotate(lr);
      ctx.fillStyle = '#A3D977';
      ctx.beginPath();
      ctx.moveTo(-4, 0);
      ctx.quadraticCurveTo(0, -2.4, 4.5, 0);
      ctx.quadraticCurveTo(0, 2.4, -4, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    // 胸口金色世界树圆扣（核心标志！）
    ctx.fillStyle = '#2B3040';
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(2.5, -33, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // 圆扣内迷你金色世界树剪影
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 1.0;
    ctx.beginPath();
    ctx.moveTo(2.5, -29.8);
    ctx.lineTo(2.5, -35.8);
    ctx.moveTo(2.5, -33.2);
    ctx.lineTo(0.2, -34.8);
    ctx.moveTo(2.5, -33.2);
    ctx.lineTo(4.8, -34.8);
    ctx.stroke();
    return;
  }

  // 朝凪猫猫专属：鹅黄短款拉链外套 + 米白罗纹领/摆 + 金/彩五角星拉链坠 + 背面刺绣微露 + 鹅黄百褶裙（左下 3 颗小星）
  if (pal.isMaomao) {
    const domainOn = pal.maomaoDomain;

    // 1. 鹅黄百褶裙（带清晰褶皱阴影 + 左下角 3 颗米白/彩色小星）
    ctx.fillStyle = pal.skirt;
    ctx.beginPath();
    ctx.moveTo(-12.5, -4);
    ctx.lineTo(12.5, -4);
    ctx.lineTo(20.5, 24);
    ctx.lineTo(-20.5, 24);
    ctx.closePath();
    ctx.fill();

    // 百褶裙立体折痕
    ctx.strokeStyle = pal.blazerDark;
    ctx.lineWidth = 1.2;
    for (const px of [-12, -6, 0, 6, 12]) {
      ctx.beginPath();
      ctx.moveTo(px * 0.65, -3);
      ctx.lineTo(px * 1.15, 23.5);
      ctx.stroke();
    }
    // 领域态裙摆加星云彩光滚边
    if (domainOn) {
      ctx.strokeStyle = '#38BDF8';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-20.5, 23.6);
      ctx.lineTo(20.5, 23.6);
      ctx.stroke();
    }

    // 裙摆左下角 3 颗小星（常态米白 / 领域三彩星）
    const skirtStarColors = domainOn
      ? ['#F472B6', '#38BDF8', '#C084FC']
      : ['#FAF6EC', '#FAF6EC', '#FAF6EC'];
    drawMiniStar5(ctx, -13.5, 19.5, 2.6, skirtStarColors[0], domainOn ? '#FFFFFF' : '#C99B3B');
    drawMiniStar5(ctx, -8.2, 17.6, 2.6, skirtStarColors[1], domainOn ? '#FFFFFF' : '#C99B3B');
    drawMiniStar5(ctx, -2.8, 15.8, 2.6, skirtStarColors[2], domainOn ? '#FFFFFF' : '#C99B3B');

    // 2. 鹅黄短款拉链外套主体
    ctx.fillStyle = pal.blazer;
    ctx.beginPath();
    ctx.moveTo(-12.5, -42);
    ctx.lineTo(12.5, -42);
    ctx.lineTo(13.5, -6);
    ctx.lineTo(-13.5, -6);
    ctx.closePath();
    ctx.fill();

    // 外套侧背微露「白猫够金星刺绣」细节（贴合立绘背面特征）
    ctx.fillStyle = '#FAF8F5';
    ctx.beginPath();
    ctx.ellipse(-9.2, -21, 3.2, 4.4, -0.15, 0, Math.PI * 2);
    ctx.fill();
    drawMiniStar5(ctx, -7.8, -28.5, 2.4, domainOn ? '#FDE047' : '#FACC15');

    // 米白罗纹下摆（领域态带彩光细线）
    ctx.fillStyle = '#F5EFE2';
    ctx.fillRect(-13.5, -9.2, 27, 4.5);
    ctx.strokeStyle = domainOn ? '#F472B6' : '#D6CBB8';
    ctx.lineWidth = 0.9;
    for (let rx = -11; rx <= 11; rx += 3.2) {
      ctx.beginPath();
      ctx.moveTo(rx, -9.0);
      ctx.lineTo(rx, -4.8);
      ctx.stroke();
    }

    // 白色圆领内搭 + 米白罗纹翻领
    ctx.fillStyle = pal.shirt;
    ctx.beginPath();
    ctx.moveTo(-5.5, -43);
    ctx.lineTo(6.5, -43);
    ctx.lineTo(4.5, -34);
    ctx.lineTo(-2.5, -34);
    ctx.closePath();
    ctx.fill();

    ctx.fillStyle = '#F5EFE2';
    ctx.strokeStyle = domainOn ? '#38BDF8' : '#D6CBB8';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(-10.5, -43.5);
    ctx.lineTo(-4.5, -45.5);
    ctx.lineTo(-2.5, -36.5);
    ctx.lineTo(-11.5, -37.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(4.5, -45.5);
    ctx.lineTo(11, -43.2);
    ctx.lineTo(11.8, -37.2);
    ctx.lineTo(3.8, -36.2);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // 中央银色拉链线 + 胸口金色/彩色五角星拉链坠
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(3.2, -34);
    ctx.lineTo(3.2, -5);
    ctx.stroke();
    drawMiniStar5(
      ctx,
      3.2,
      -31.5,
      4.4,
      domainOn ? '#F472B6' : '#FACC15',
      domainOn ? '#FFFFFF' : '#92400E',
    );
    if (domainOn) {
      drawMiniStar5(ctx, 3.2, -31.5, 2.1, '#FEF08A');
    }
    return;
  }

  // 琴吹 未夜专属：黑色立领军装上衣 + 不对称黑色长斗篷 + 青绿领口滚边与橄榄叶袖徽 + 斜挎战术腰包
  if (pal.isMiya) {
    // 1. 背后飘扬的不对称长斗篷下摆（深炭黑 #2B2E36 + 随动作风压动态扬起 + 冷青绿内衬滚边）
    const flare = miyaCloakFlare;
    ctx.fillStyle = pal.blazerDark;
    ctx.beginPath();
    ctx.moveTo(-14, -42);
    ctx.quadraticCurveTo(-24 - flare * 12, -8 - flare * 4, -24 - flare * 20, 24 - flare * 8);
    ctx.lineTo(-7 - flare * 14, 30 - flare * 6);
    ctx.quadraticCurveTo(-1 - flare * 6, 16, 4 - flare * 3, 10);
    ctx.lineTo(10, -40);
    ctx.closePath();
    ctx.fill();

    // 斗篷扬起时微露冷青绿战术滚边高光，增强高速挥砍/切态辨识度
    if (Math.abs(flare) > 0.12) {
      ctx.strokeStyle = `rgba(155, 184, 159, ${Math.min(0.72, Math.abs(flare) * 0.65)})`;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(-24 - flare * 20, 24 - flare * 8);
      ctx.lineTo(-7 - flare * 14, 30 - flare * 6);
      ctx.stroke();
    }

    // 2. 黑色收腰军装上衣 + 不对称斜切衣摆
    ctx.fillStyle = pal.blazer;
    ctx.beginPath();
    ctx.moveTo(-13, -43);
    ctx.lineTo(13, -43);
    ctx.lineTo(14, 2);
    ctx.lineTo(-10, 9);
    ctx.lineTo(-13, 0);
    ctx.closePath();
    ctx.fill();

    // 立领与青绿领口滚边
    ctx.fillStyle = '#1E2027';
    ctx.fillRect(-7, -49, 14, 7.5);
    ctx.strokeStyle = pal.piping;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(-7, -48.5);
    ctx.lineTo(7, -48.5);
    ctx.stroke();

    // 披肩式斗篷上层 + 银色领扣与双排金属扣
    ctx.fillStyle = '#252830';
    ctx.beginPath();
    ctx.moveTo(-15, -42);
    ctx.lineTo(14, -42);
    ctx.lineTo(16, -24);
    ctx.lineTo(-17, -18);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(2, -39, 6.5, 2.4);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(4, -33, 1.5, 0, Math.PI * 2);
    ctx.arc(4, -29, 1.5, 0, Math.PI * 2);
    ctx.fill();

    // 青绿橄榄叶袖徽（肩侧）
    ctx.strokeStyle = pal.piping;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(-12, -26);
    ctx.lineTo(-7, -33);
    ctx.stroke();

    // 斜挎皮带与黑色腰带、右侧小腰包
    ctx.strokeStyle = '#15171C';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.moveTo(-10, -35);
    ctx.lineTo(11, -7);
    ctx.stroke();
    ctx.fillStyle = '#15171C';
    ctx.fillRect(-13.5, -10, 27, 4.2);
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(0, -9.6, 4.5, 3.4);
    ctx.fillStyle = '#1E2028';
    ctx.beginPath();
    ctx.roundRect(7, -6, 8.5, 9, 2);
    ctx.fill();
    return;
  }

  // 泷泽 辰专属：白底云纹樱花和风交领羽织 + 深靛蓝水手披肩双滚边 + 金梅花结与双流苏 + 多层腰封 + 真实带剑黑金太刀鞘 + 百褶裙与樱纹白长摆
  if (pal.isChen) {
    // 1. 白色和风上衣基底与浅紫灰云纹层次
    ctx.fillStyle = pal.blazer;
    ctx.beginPath();
    ctx.roundRect(-15, -44, 30, 44, 7);
    ctx.fill();

    ctx.fillStyle = pal.blazerDark;
    ctx.beginPath();
    ctx.roundRect(-15, -44, 10, 44, [7, 0, 0, 7]);
    ctx.fill();

    // 浅紫灰云纹波浪饰带
    ctx.fillStyle = 'rgba(148, 154, 184, 0.35)';
    ctx.beginPath();
    ctx.ellipse(-6, -18, 8, 3.2, -0.2, 0, Math.PI * 2);
    ctx.ellipse(7, -14, 6.5, 2.8, 0.15, 0, Math.PI * 2);
    ctx.fill();

    // 2. 深靛蓝水手披肩与交领（带精细银白双滚边）
    ctx.fillStyle = pal.piping;
    ctx.beginPath();
    ctx.moveTo(-15, -44);
    ctx.lineTo(15, -44);
    ctx.lineTo(13, -31);
    ctx.lineTo(2, -16);
    ctx.lineTo(-14, -29);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(226, 232, 240, 0.85)';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(-13, -31);
    ctx.lineTo(2, -19);
    ctx.lineTo(12, -32);
    ctx.stroke();

    // 交领内衬白边 + 暗靛蓝斜襟
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.moveTo(-1, -44);
    ctx.lineTo(9.5, -44);
    ctx.lineTo(5, -30);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#1E243B';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(-1, -43);
    ctx.lineTo(5.5, -28);
    ctx.stroke();

    // 3. 胸前精致金色五瓣梅花结 + 暗红编绳 + 靛蓝/暗红双流苏
    ctx.fillStyle = '#EAB308';
    for (let i = 0; i < 5; i++) {
      const a = (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(8.5 + Math.cos(a) * 2.2, -34 + Math.sin(a) * 2.2, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.arc(8.5, -34, 1.6, 0, Math.PI * 2);
    ctx.fill();
    // 暗红流苏与靛蓝流苏
    ctx.strokeStyle = pal.tie;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(8.5, -31.5);
    ctx.lineTo(11, -20);
    ctx.stroke();
    ctx.strokeStyle = '#334168';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(7.5, -31.5);
    ctx.lineTo(5.8, -21);
    ctx.stroke();

    // 4. 多层和风腰封 + 暗红双绳结 + 金色腰扣 + 垂坠小木牌
    ctx.fillStyle = '#1A2036';
    ctx.fillRect(-15.5, -10.5, 31, 9.5);
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1;
    ctx.strokeRect(-15, -10, 30, 8.5);
    ctx.strokeStyle = pal.tie;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-15, -6);
    ctx.lineTo(15, -6);
    ctx.stroke();
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(-2.5, -8, 5, 4);
    // 侧边垂坠御守/小木牌
    ctx.fillStyle = '#475569';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 0.9;
    ctx.fillRect(9.5, -1, 4.5, 8);
    ctx.strokeRect(9.5, -1, 4.5, 8);

    // 5. 深靛蓝百褶短裙（清晰暗褶线） + 右侧带云纹樱花的白色长下摆
    ctx.fillStyle = pal.skirt;
    ctx.beginPath();
    ctx.moveTo(-14.5, -1);
    ctx.lineTo(14.5, -1);
    ctx.lineTo(20, 19);
    ctx.lineTo(-20, 19);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 19, 36, 0.55)';
    ctx.lineWidth = 1.3;
    for (const sx of [-11, -6, -1, 4]) {
      ctx.beginPath();
      ctx.moveTo(sx, -1);
      ctx.lineTo(sx * 1.3, 19);
      ctx.stroke();
    }
    // 右侧白色云纹樱花长下摆
    ctx.fillStyle = '#F1F4FA';
    ctx.beginPath();
    ctx.moveTo(2, -1);
    ctx.lineTo(14, -1);
    ctx.lineTo(18.5, 25);
    ctx.lineTo(5.5, 23.5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#8B93B2';
    ctx.beginPath();
    ctx.ellipse(11.5, 17.5, 5.5, 2.2, 0.1, 0, Math.PI * 2);
    ctx.fill();
    // 五瓣淡樱花点缀
    for (const [fx, fy] of [
      [10.5, 9],
      [-9, -17],
      [13.5, 20.5],
    ]) {
      ctx.fillStyle = '#F4B6C2';
      ctx.beginPath();
      ctx.arc(fx, fy, 2.3, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FFF1F2';
      ctx.beginPath();
      ctx.arc(fx, fy, 0.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // 6. 腰间斜挂黑金太刀鞘（标准佩刀方向：鞘尾斜向身后下方，鞘口与剑柄朝向身前腰侧方便拔刀！）
    ctx.save();
    ctx.translate(0, -3);
    ctx.rotate(-0.56); // +X 指向身前斜上方（剑柄侧），-X 指向身后斜下方（鞘尾侧）
    // 刀鞘主体（黑漆 + 金口金铛 + 暗红下绪绳结）
    ctx.fillStyle = '#141724';
    ctx.strokeStyle = '#D4AF37';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.roundRect(-34, -2.8, 44, 5.6, 2);
    ctx.fill();
    ctx.stroke();
    // 鞘尾金饰（铛，在身后下方）与鞘口金环（鲤口，在身前腰侧）
    ctx.fillStyle = '#EAB308';
    ctx.fillRect(-34, -3, 4.5, 6);
    ctx.fillRect(5.5, -3, 4.5, 6);
    // 鞘身暗红下绪缠绳
    ctx.fillStyle = pal.tie;
    ctx.fillRect(-10, -3.2, 5.5, 6.4);

    if (!katanaDrawn) {
      // 未拔刀：真实可见的银白刃根（鎺）+ 金色刀锷（护手）+ 黑底金菱纹缠柄（柄卷）+ 金柄头（朝前伸出）
      ctx.fillStyle = '#E2E8F0';
      ctx.fillRect(9.8, -2.2, 2.6, 4.4);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(12.2, -6.2, 2.8, 12.4);
      ctx.fillStyle = '#181C2E';
      ctx.fillRect(15, -2.5, 14, 5);
      // 金色菱形柄卷纹理
      ctx.strokeStyle = '#D4AF37';
      ctx.lineWidth = 1.1;
      for (const hx of [18, 22, 26]) {
        ctx.beginPath();
        ctx.moveTo(hx - 1.5, -2);
        ctx.lineTo(hx + 1.5, 2);
        ctx.moveTo(hx + 1.5, -2);
        ctx.lineTo(hx - 1.5, 2);
        ctx.stroke();
      }
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(29, -2.8, 2.4, 5.6);
    } else {
      // 已拔刀：空鞘口（暗色中空 + 拔刀残留冰蓝微光）
      ctx.fillStyle = '#090B12';
      ctx.fillRect(7.5, -1.8, 3, 3.6);
      ctx.strokeStyle = 'rgba(147, 197, 253, 0.75)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(10.5, 0);
      ctx.lineTo(16.5, 0);
      ctx.stroke();
    }
    ctx.restore();
    return;
  }

  // 精修校园深藏青西装（对齐北笙/恬溪设定表：双翻领滚边 + V领毛衣背心 + 校徽 + 领带/格纹领结）
  ctx.fillStyle = pal.blazer;
  ctx.beginPath();
  ctx.roundRect(-14.5, -44, 29, 44, 7);
  ctx.fill();

  // 柔和暗面二分
  ctx.fillStyle = pal.blazerDark;
  ctx.beginPath();
  ctx.roundRect(-14.5, -44, 10, 44, [7, 0, 0, 7]);
  ctx.fill();

  // 内搭深灰针织 V 领毛衣背心
  ctx.fillStyle = pal.vest;
  ctx.beginPath();
  ctx.moveTo(-1, -43);
  ctx.lineTo(12, -43);
  ctx.lineTo(8.5, -16);
  ctx.lineTo(2, -16);
  ctx.closePath();
  ctx.fill();

  // 简洁白衬衫领口
  ctx.fillStyle = pal.shirt;
  ctx.beginPath();
  ctx.moveTo(0.5, -44);
  ctx.lineTo(11.2, -44);
  ctx.lineTo(6.5, -29);
  ctx.closePath();
  ctx.fill();

  // 领结(恬溪深蓝格纹大蝴蝶结) / 领带(北笙深蓝银斜条纹领带)
  if (pal.isTianxi) {
    ctx.fillStyle = '#1E2A4A';
    // 双垂带
    ctx.beginPath();
    ctx.moveTo(5.5, -35);
    ctx.lineTo(3.2, -26);
    ctx.lineTo(6.2, -27);
    ctx.moveTo(7.5, -35);
    ctx.lineTo(10.5, -26.5);
    ctx.lineTo(7.5, -27);
    ctx.fill();
    // 饱满双翼大蝴蝶结
    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.ellipse(4.0, -35.8, 4.8, 3.0, -0.32, 0, Math.PI * 2);
    ctx.ellipse(9.6, -35.8, 4.8, 3.0, 0.32, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(203, 213, 225, 0.45)';
    ctx.lineWidth = 0.9;
    ctx.beginPath();
    ctx.moveTo(2, -36);
    ctx.lineTo(11.5, -35.5);
    ctx.stroke();
    ctx.fillStyle = '#1E243B';
    ctx.beginPath();
    ctx.arc(6.8, -35.8, 1.8, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // 北笙深蓝斜条纹领带
    ctx.fillStyle = pal.tie;
    ctx.beginPath();
    ctx.moveTo(5.2, -42.5);
    ctx.lineTo(8.4, -42.5);
    ctx.lineTo(8.0, -28);
    ctx.lineTo(6.6, -25.5);
    ctx.lineTo(5.2, -28);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = pal.tieStripe;
    ctx.lineWidth = 1;
    for (const ty of [-39, -35, -31]) {
      ctx.beginPath();
      ctx.moveTo(5.2, ty);
      ctx.lineTo(8.2, ty - 2);
      ctx.stroke();
    }
  }

  // 全套银灰西装滚边（翻领、门襟、口袋盖与下摆）
  ctx.strokeStyle = pal.piping;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(-2, -43.5);
  ctx.lineTo(6.5, -23.5);
  ctx.lineTo(11.5, -43.5);
  ctx.moveTo(-13.5, -2.2);
  ctx.lineTo(13.5, -2.2);
  ctx.stroke();

  // 口袋银边 + 金属银扣（北笙 2 粒银扣，恬溪 1 粒银扣）
  ctx.strokeStyle = 'rgba(210, 214, 226, 0.8)';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(-10.5, -13.5, 8.5, 4.5);
  ctx.fillStyle = '#E2E8F0';
  ctx.beginPath();
  ctx.arc(5.5, -18, 1.35, 0, Math.PI * 2);
  if (pal.isBeisheng) {
    ctx.arc(5.5, -10.5, 1.35, 0, Math.PI * 2);
  }
  ctx.fill();

  // 胸口精致银边校徽盾牌（对齐设定表枫叶/校园盾徽）
  if (pal.isBeisheng || pal.isTianxi) {
    ctx.fillStyle = '#1E243B';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(-10.5, -32);
    ctx.lineTo(-4.5, -32);
    ctx.lineTo(-4.5, -27.5);
    ctx.lineTo(-7.5, -25.2);
    ctx.lineTo(-10.5, -27.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.arc(-7.5, -29, 1.3, 0, Math.PI * 2);
    ctx.fill();
  }

  // 月城 恬溪专属：深紫灰真实格纹百褶短裙
  if (pal.isTianxi && pal.skirt) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(-14.5, -2);
    ctx.lineTo(14.5, -2);
    ctx.lineTo(20, 18);
    ctx.lineTo(-20, 18);
    ctx.closePath();
    ctx.fillStyle = pal.skirt;
    ctx.fill();
    ctx.clip();

    // 横向浅紫格纹细带
    ctx.fillStyle = 'rgba(196, 181, 253, 0.28)';
    ctx.fillRect(-20, 3, 40, 2.5);
    ctx.fillRect(-20, 11, 40, 2.5);
    ctx.fillStyle = 'rgba(20, 18, 36, 0.32)';
    ctx.fillRect(-20, 7, 40, 2);

    // 竖向格纹与百褶暗线
    ctx.strokeStyle = 'rgba(20, 18, 36, 0.5)';
    ctx.lineWidth = 1.4;
    for (const sx of [-12, -6, 0, 6, 12]) {
      ctx.beginPath();
      ctx.moveTo(sx, -2);
      ctx.lineTo(sx * 1.32, 18);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(221, 214, 254, 0.3)';
    ctx.lineWidth = 1;
    for (const sx of [-9, -3, 3, 9]) {
      ctx.beginPath();
      ctx.moveTo(sx, -2);
      ctx.lineTo(sx * 1.3, 18);
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawChenKatana(ctx: CanvasRenderingContext2D): void {
  // 黑金柄 + 寒光银蓝太刀刀身（腰间佩剑拔出态）
  ctx.save();
  // 刀柄与金饰锷
  ctx.fillStyle = '#181C2E';
  ctx.fillRect(-3.2, -14, 6.4, 18);
  ctx.fillStyle = '#EAB308';
  ctx.fillRect(-7.5, -16, 15, 3.6);
  // 寒光银蓝刀身
  const grad = ctx.createLinearGradient(0, -16, 0, -96);
  grad.addColorStop(0, '#E2E8F0');
  grad.addColorStop(0.55, '#FFFFFF');
  grad.addColorStop(1, '#93C5FD');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-3.2, -16);
  ctx.lineTo(3.2, -16);
  ctx.lineTo(2.4, -84);
  ctx.lineTo(0, -98);
  ctx.lineTo(-2.8, -84);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(51, 65, 104, 0.7)';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  ctx.restore();
}

function drawSpiritCatPaw(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  scale: number,
  rot: number,
  alpha: number,
  isFist = false,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  ctx.globalAlpha = alpha;

  // 外层柔和纯白灵气光晕
  ctx.fillStyle = 'rgba(255, 255, 255, 0.28)';
  ctx.beginPath();
  ctx.ellipse(0, 6, 30, 34, 0, 0, Math.PI * 2);
  ctx.fill();

  // 向下垂落的白色毛绒猫腕 + 主掌
  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 2.2;
  ctx.beginPath();
  ctx.moveTo(-16, -24);
  ctx.quadraticCurveTo(0, -30, 16, -24);
  ctx.quadraticCurveTo(25, -8, 23, 8);
  ctx.quadraticCurveTo(0, 18, -23, 8);
  ctx.quadraticCurveTo(-25, -8, -16, -24);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // 柔和银灰阴影（表现蓬松白毛立体感）
  ctx.fillStyle = 'rgba(203, 213, 225, 0.45)';
  ctx.beginPath();
  ctx.ellipse(-10, -4, 9, 14, -0.15, 0, Math.PI * 2);
  ctx.fill();

  // 淡樱粉嫩主肉垫（偏下方）
  ctx.fillStyle = '#F9C6D0';
  ctx.beginPath();
  ctx.ellipse(0, 2, 11.5, 8, 0, 0, Math.PI * 2);
  ctx.fill();

  if (!isFist) {
    // 4 根自然向下垂落的白色圆润猫爪指 + 淡粉小肉垫 + 银白利爪尖
    const toes = [
      { ox: -17, oy: 15, a: 0.28 },
      { ox: -6, oy: 20, a: 0.08 },
      { ox: 6, oy: 20, a: -0.08 },
      { ox: 17, oy: 15, a: -0.28 },
    ];
    for (const t of toes) {
      ctx.save();
      ctx.translate(t.ox, t.oy);
      ctx.rotate(t.a);
      ctx.fillStyle = '#FFFFFF';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(0, 0, 6.4, 9.5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = '#F9C6D0';
      ctx.beginPath();
      ctx.ellipse(0, -1, 3.3, 4.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // 向下微露的银白利爪
      ctx.fillStyle = '#E2E8F0';
      ctx.beginPath();
      ctx.moveTo(-2.2, 8);
      ctx.lineTo(0, 14.5);
      ctx.lineTo(2.2, 8);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
  ctx.restore();
}

function drawChenCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'chen') return;
  const sf = f.stateFrame;
  const hasClaws = f.weakenedFrames === 0;

  // 1. 两侧悬浮白色向下垂的巨猫爪（虚弱期完全消失！）
  if (hasClaws) {
    const hoverA = Math.sin(frame * 0.085) * 5;
    const hoverB = Math.cos(frame * 0.085) * 5;
    let backX = -46;
    let backY = -98 + hoverA;
    let backRot = 0.08; // 自然微垂
    let backScale = 0.9;

    let frontX = 48;
    let frontY = -94 + hoverB;
    let frontRot = -0.08;
    let frontScale = 0.96;
    let isFist = false;

    if (f.state === 'guard' && f.lastGuardMode === 'ranged') {
      // 远程猫爪格挡：双白巨爪放大横挡身前
      backX = 38;
      backY = -104;
      backRot = -0.2;
      backScale = 1.18;
      frontX = 54;
      frontY = -66;
      frontRot = 0.15;
      frontScale = 1.24;
    } else if (f.state === 'attack' && f.currentSkill) {
      const move = getFighterMove(f, f.currentSkill);
      const wT = Math.min(1, sf / Math.max(1, move.activeStart));
      const aT =
        sf < move.activeStart
          ? 0
          : Math.min(1, (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart));
      const rT =
        sf <= move.activeEnd
          ? 0
          : Math.min(1, (sf - move.activeEnd) / Math.max(1, move.totalFrames - move.activeEnd));

      if (f.currentSkill === 'atk4') {
        // 4A 猫爪下挠：高高抬起蓄势 -> 弧线高速下拍抓挠 -> 飘回身侧
        if (sf < move.activeStart) {
          const p = easeInOutQuad(wT);
          frontX = lerp(48, 34, p);
          frontY = lerp(-94, -152, p);
          frontRot = lerp(-0.08, 0.35, p);
          frontScale = lerp(0.96, 1.18, p);
        } else if (sf <= move.activeEnd) {
          const p = easeOutCubic(aT);
          frontX = lerp(34, 108, p);
          frontY = lerp(-152, -32, p);
          frontRot = lerp(0.35, -0.58, p);
          frontScale = lerp(1.18, 1.3, p);
        } else {
          const p = easeInOutQuad(rT);
          frontX = lerp(108, 48, p);
          frontY = lerp(-32, -94, p);
          frontRot = lerp(-0.58, -0.08, p);
          frontScale = lerp(1.3, 0.96, p);
        }
      } else if (f.currentSkill === 'atk5') {
        // 5A 猫爪外挥：双白爪向身前聚拢蓄势 -> 大弧度向外横扫击飞 -> 飘回两侧
        if (sf < move.activeStart) {
          const p = easeInOutQuad(wT);
          frontX = lerp(48, 16, p);
          frontY = lerp(-94, -82, p);
          frontRot = lerp(-0.08, 0.45, p);
          backX = lerp(-46, -12, p);
          backY = lerp(-98, -106, p);
          backRot = lerp(0.08, 0.4, p);
        } else if (sf <= move.activeEnd) {
          const p = easeOutCubic(aT);
          frontX = lerp(16, 124, p);
          frontY = lerp(-82, -74, p);
          frontRot = lerp(0.45, -1.05, p);
          frontScale = lerp(1.0, 1.36, p);
          backX = lerp(-12, 74, p);
          backY = lerp(-106, -110, p);
          backRot = lerp(0.4, -0.75, p);
          backScale = lerp(0.95, 1.16, p);
        } else {
          const p = easeInOutQuad(rT);
          frontX = lerp(124, 48, p);
          frontY = lerp(-74, -94, p);
          frontRot = lerp(-1.05, -0.08, p);
          frontScale = lerp(1.36, 0.96, p);
          backX = lerp(74, -46, p);
          backY = lerp(-110, -98, p);
          backRot = lerp(-0.75, 0.08, p);
          backScale = lerp(1.16, 0.9, p);
        }
      } else if (f.currentSkill === 'skill1') {
        // 1技能：握拳后拉蓄力 -> 冲刺前推 -> 高举过顶 -> 猛砸地面 -> 松拳回位
        isFist = sf < 34;
        if (sf < 7) {
          const p = easeInOutQuad(sf / 7);
          frontX = lerp(48, 22, p);
          frontY = lerp(-94, -76, p);
          frontRot = lerp(-0.08, -Math.PI / 2, p);
          backX = lerp(-46, -24, p);
          backY = lerp(-98, -86, p);
          backRot = lerp(0.08, -Math.PI / 2, p);
        } else if (sf < 19) {
          const p = easeOutCubic((sf - 7) / 12);
          frontX = lerp(22, 92, p);
          frontY = -72;
          frontRot = -Math.PI / 2;
          frontScale = lerp(1.05, 1.3, p);
          backX = lerp(-24, 54, p);
          backY = -88;
          backRot = -Math.PI / 2;
          backScale = lerp(0.95, 1.1, p);
        } else if (sf < 23) {
          const p = easeInOutQuad((sf - 19) / 4);
          frontX = lerp(92, 62, p);
          frontY = lerp(-72, -162, p);
          frontRot = lerp(-Math.PI / 2, 0.15, p);
          frontScale = 1.32;
          backX = lerp(54, 40, p);
          backY = lerp(-88, -150, p);
          backRot = lerp(-Math.PI / 2, 0.1, p);
          backScale = 1.15;
        } else if (sf <= 31) {
          const p = easeOutCubic((sf - 23) / 8);
          frontX = lerp(62, 102, p);
          frontY = lerp(-162, -24, p);
          frontRot = lerp(0.15, 0, p);
          frontScale = lerp(1.32, 1.48, p);
          backX = lerp(40, 78, p);
          backY = lerp(-150, -34, p);
          backRot = 0;
          backScale = lerp(1.15, 1.26, p);
        } else {
          const p = easeInOutQuad((sf - 31) / 11);
          frontX = lerp(102, 48, p);
          frontY = lerp(-24, -94, p);
          frontRot = lerp(0, -0.08, p);
          frontScale = lerp(1.48, 0.96, p);
          backX = lerp(78, -46, p);
          backY = lerp(-34, -98, p);
          backRot = lerp(0, 0.08, p);
          backScale = lerp(1.26, 0.9, p);
        }
      } else if (f.currentSkill === 'skill3') {
        // 3技能：前探抓取 -> 与 24 / 38 / 52 砸地帧精准同步的 3 次高举重砸 -> 飘回
        if (sf < 12) {
          const p = easeOutCubic(sf / 12);
          frontX = lerp(48, 96, p);
          frontY = lerp(-94, -68, p);
          frontScale = lerp(0.96, 1.32, p);
          backX = lerp(-46, 78, p);
          backY = lerp(-98, -82, p);
          backScale = lerp(0.9, 1.18, p);
        } else if (sf <= 54) {
          const cyc = ((sf - 12) % 14) / 14;
          // 前 70% 抬起，后 30% 急速猛砸
          const lift = cyc < 0.7 ? easeInOutQuad(cyc / 0.7) : 1 - easeOutCubic((cyc - 0.7) / 0.3);
          frontX = 96;
          frontY = lerp(-24, -142, lift);
          frontRot = lerp(-0.1, 0.2, lift);
          frontScale = lerp(1.42, 1.24, lift);
          backX = 82;
          backY = lerp(-38, -132, lift);
          backRot = lerp(0.1, -0.15, lift);
          backScale = lerp(1.24, 1.12, lift);
        } else {
          const p = easeInOutQuad((sf - 54) / 10);
          frontX = lerp(96, 48, p);
          frontY = lerp(-24, -94, p);
          frontScale = lerp(1.42, 0.96, p);
          backX = lerp(82, -46, p);
          backY = lerp(-38, -98, p);
          backScale = lerp(1.24, 0.9, p);
        }
      }
    }

    // 挥爪/冲砸期间增加一层轻微半透明拖影残像，增强大爪挥动速度感
    const isClawActive =
      f.state === 'attack' &&
      (f.currentSkill === 'atk4' ||
        f.currentSkill === 'atk5' ||
        f.currentSkill === 'skill1' ||
        f.currentSkill === 'skill3');
    if (isClawActive) {
      drawSpiritCatPaw(ctx, backX - 10, backY - 6, backScale * 0.96, backRot - 0.12, 0.24, isFist);
      drawSpiritCatPaw(ctx, frontX - 14, frontY - 8, frontScale * 0.96, frontRot - 0.15, 0.28, isFist);
    }

    drawSpiritCatPaw(ctx, backX, backY, backScale, backRot, 0.88, isFist);
    drawSpiritCatPaw(ctx, frontX, frontY, frontScale, frontRot, 0.96, isFist);
  } else {
    // 15s 虚弱期视觉提示：脚下旋转淡粉断续残息环（绝无猫爪残影）
    const wPulse = 0.72 + Math.sin(frame * 0.14) * 0.24;
    ctx.save();
    ctx.strokeStyle = `rgba(251, 113, 133, ${0.55 * wPulse})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([7, 7]);
    ctx.lineDashOffset = -frame * 0.9;
    ctx.beginPath();
    ctx.ellipse(0, -6, 38, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.strokeStyle = `rgba(244, 182, 194, ${0.26 * wPulse})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(0, -6, 26, 8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 2. 远近双格挡光效（远程猫爪白粉灵气护壁 vs 近战佩剑冰蓝银月刀盾/金白完挡锋芒）
  if (f.state === 'guard') {
    const isRangedGuard = f.lastGuardMode === 'ranged' && hasClaws;
    const isPerfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES && !isRangedGuard;
    const pulse = 0.85 + Math.sin(frame * 0.28) * 0.15;
    ctx.save();
    if (isRangedGuard) {
      // 远程巨猫爪格挡：双层纯白灵雾护壁 + 樱粉波纹
      const barrierGrad = ctx.createRadialGradient(46, -74, 8, 46, -74, 62);
      barrierGrad.addColorStop(0, 'rgba(255, 255, 255, 0.34)');
      barrierGrad.addColorStop(0.6, 'rgba(249, 198, 208, 0.28)');
      barrierGrad.addColorStop(1, 'rgba(249, 198, 208, 0)');
      ctx.fillStyle = barrierGrad;
      ctx.beginPath();
      ctx.arc(42, -74, 58, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(42, -74, 54, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();

      ctx.strokeStyle = `rgba(244, 182, 194, ${0.85 * pulse})`;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.arc(48, -74, 44, -Math.PI * 0.42, Math.PI * 0.42);
      ctx.stroke();
    } else {
      // 近战佩剑格挡：锋利冰蓝银白刀盾（完挡窗口金白十字星芒）
      ctx.fillStyle = isPerfect ? 'rgba(254, 240, 138, 0.22)' : 'rgba(147, 197, 253, 0.18)';
      ctx.beginPath();
      ctx.arc(36, -74, 48, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = isPerfect ? '#FDE047' : '#60A5FA';
      ctx.lineWidth = isPerfect ? 5.2 : 3.6;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(36, -74, 48, -Math.PI * 0.46, Math.PI * 0.46);
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = isPerfect ? 2.6 : 1.8;
      ctx.beginPath();
      ctx.arc(40, -74, 45, -Math.PI * 0.4, Math.PI * 0.4);
      ctx.stroke();

      if (isPerfect) {
        // 完美格挡锋芒十字闪光
        const glintR = 14 + Math.sin(frame * 0.6) * 4;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(84 - glintR, -74);
        ctx.lineTo(84 + glintR, -74);
        ctx.moveTo(84, -74 - glintR * 1.2);
        ctx.lineTo(84, -74 + glintR * 1.2);
        ctx.stroke();
      }
    }
    ctx.restore();
    return;
  }

  // 3. 拔刀斩居合闪光 + 佩剑系多层次刀光 + 猫爪系爪风气浪
  if (f.state === 'attack' && f.currentSkill) {
    const move = getFighterMove(f, f.currentSkill);
    const isIaiMove = f.currentSkill === 'atk1' || f.currentSkill === 'skill2';

    // 拔刀前摇：身前腰侧鞘口居合蓄力四芒星闪光！
    if (isIaiMove && sf < move.activeStart) {
      const glow = sf / Math.max(1, move.activeStart);
      ctx.save();
      ctx.translate(10, -58);
      ctx.globalAlpha = 0.7 + glow * 0.3;
      const r = 10 + glow * 20;
      ctx.strokeStyle = '#60A5FA';
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      ctx.moveTo(-r, 0);
      ctx.lineTo(r, 0);
      ctx.moveTo(0, -r * 0.72);
      ctx.lineTo(0, r * 0.72);
      ctx.stroke();
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    if (sf >= move.activeStart && sf <= move.activeEnd + 3) {
      const slashProg = easeOutCubic(
        Math.min(1, (sf - move.activeStart + 1) / Math.max(1, move.activeEnd - move.activeStart + 1)),
      );
      const slashAlpha = sf > move.activeEnd ? Math.max(0, 1 - (sf - move.activeEnd) / 4) : 1;

      if (isIaiMove) {
        // 1A / 2技拔刀斩：冰蓝外晕 + 纯白锋芯 + 夜樱粉边缘高光弧
        const isS2 = f.currentSkill === 'skill2';
        const endX = lerp(28, isS2 ? 152 : 126, slashProg);
        ctx.save();
        ctx.globalAlpha = slashAlpha;
        ctx.lineCap = 'round';

        ctx.strokeStyle = 'rgba(96, 165, 250, 0.42)';
        ctx.lineWidth = isS2 ? 22 : 16;
        ctx.beginPath();
        ctx.moveTo(6, -58);
        ctx.quadraticCurveTo((6 + endX) * 0.5, -90, endX, -58);
        ctx.stroke();

        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = isS2 ? 12 : 9;
        ctx.beginPath();
        ctx.moveTo(8, -58);
        ctx.quadraticCurveTo((8 + endX) * 0.5, -86, endX, -60);
        ctx.stroke();

        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = isS2 ? 5.5 : 4.2;
        ctx.beginPath();
        ctx.moveTo(10, -58);
        ctx.quadraticCurveTo((10 + endX) * 0.5, -84, endX + 5, -60);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(244, 182, 194, 0.85)';
        ctx.lineWidth = 2.8;
        ctx.beginPath();
        ctx.arc(34, -68, isS2 ? 88 : 78, -0.58, lerp(-0.46, 0.44, slashProg));
        ctx.stroke();
        ctx.restore();
      } else if (
        f.currentSkill === 'atk2' ||
        f.currentSkill === 'atk3' ||
        f.currentSkill === 'airAtk'
      ) {
        // 2A 竖劈 / 3A 大横劈 / 空A 居合落斩：冷冽冰蓝银白双层弧 + 夜樱粉细边
        const isAir = f.currentSkill === 'airAtk';
        const is3A = f.currentSkill === 'atk3';
        const startAng = isAir ? -Math.PI * 0.58 : is3A ? -Math.PI * 0.52 : -Math.PI * 0.68;
        const targetEnd = isAir ? Math.PI * 0.55 : is3A ? Math.PI * 0.42 : Math.PI * 0.46;
        const endAng = lerp(startAng + 0.16, targetEnd, slashProg);
        const rad = is3A ? 90 : isAir ? 78 : 74;
        const cy = isAir ? -56 : -72;

        ctx.save();
        ctx.globalAlpha = slashAlpha;
        ctx.lineCap = 'round';
        // 外层冰蓝柔晕
        ctx.strokeStyle = 'rgba(96, 165, 250, 0.36)';
        ctx.lineWidth = is3A ? 20 : 15;
        ctx.beginPath();
        ctx.arc(28, cy, rad, startAng, endAng);
        ctx.stroke();
        // 中层冷钢蓝锋芒
        ctx.strokeStyle = '#60A5FA';
        ctx.lineWidth = is3A ? 10 : 8.5;
        ctx.beginPath();
        ctx.arc(28, cy, rad, startAng, endAng);
        ctx.stroke();
        // 纯白刀刃内芯
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = is3A ? 4.8 : 3.8;
        ctx.beginPath();
        ctx.arc(32, cy, rad - 2, startAng + 0.05, endAng);
        ctx.stroke();
        // 尾缘一抹夜樱粉高光
        ctx.strokeStyle = 'rgba(244, 182, 194, 0.82)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.arc(22, cy, rad - 10, startAng + 0.1, endAng - 0.06);
        ctx.stroke();
        ctx.restore();
      } else if (hasClaws && (f.currentSkill === 'atk4' || f.currentSkill === 'atk5')) {
        // 4A 下挠 / 5A 外挥：多道灵猫白雾 + 樱粉爪风轨迹弧
        const is5A = f.currentSkill === 'atk5';
        const clawCount = is5A ? 4 : 3;
        ctx.save();
        ctx.globalAlpha = slashAlpha * 0.92;
        ctx.lineCap = 'round';
        for (let i = 0; i < clawCount; i++) {
          const offset = (i - (clawCount - 1) / 2) * (is5A ? 16 : 14);
          const r = (is5A ? 96 : 80) + offset * 0.35;
          const a0 = is5A ? -0.78 : -1.15;
          const a1 = lerp(a0 + 0.2, is5A ? 0.42 : 0.55, slashProg);

          ctx.strokeStyle = 'rgba(244, 182, 194, 0.72)';
          ctx.lineWidth = is5A ? 8 : 6.5;
          ctx.beginPath();
          ctx.arc(30, -76 + offset * 0.6, r, a0, a1);
          ctx.stroke();

          ctx.strokeStyle = '#FFFFFF';
          ctx.lineWidth = is5A ? 3.8 : 3;
          ctx.beginPath();
          ctx.arc(34, -76 + offset * 0.6, r - 2, a0 + 0.05, a1);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // 1 技能冲刺破风气锥 & 砸地重击弧（仅非虚弱态）
    if (hasClaws && f.currentSkill === 'skill1') {
      if (sf >= 7 && sf <= 18) {
        ctx.save();
        ctx.globalAlpha = 0.78;
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 3.5;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(118, -74);
        ctx.lineTo(44, -108);
        ctx.moveTo(118, -74);
        ctx.lineTo(44, -40);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(244, 182, 194, 0.75)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(106, -74);
        ctx.lineTo(28, -96);
        ctx.moveTo(106, -74);
        ctx.lineTo(28, -52);
        ctx.stroke();
        ctx.restore();
      } else if (sf >= 23 && sf <= 30) {
        const p = (sf - 23) / 7;
        ctx.save();
        ctx.globalAlpha = Math.max(0, 1 - p);
        ctx.strokeStyle = '#F4B6C2';
        ctx.lineWidth = 6 * (1 - p) + 1.5;
        ctx.beginPath();
        ctx.ellipse(94, -4, 48 + p * 86, 18 + p * 32, 0, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    }

    // 3 技能三连砸局部重击闪光环（与 24 / 38 / 52 砸地帧精准对齐）
    if (hasClaws && f.currentSkill === 'skill3') {
      for (const [idx, slamF] of [24, 38, 52].entries()) {
        if (sf >= slamF && sf <= slamF + 7) {
          const p = (sf - slamF) / 7;
          const mult = 1 + idx * 0.22;
          ctx.save();
          ctx.globalAlpha = Math.max(0, 1 - p);
          ctx.strokeStyle = idx === 2 ? '#FB7185' : '#F4B6C2';
          ctx.lineWidth = (6.5 - p * 4.5) * mult;
          ctx.beginPath();
          ctx.ellipse(96, -4, (44 + p * 92) * mult, (16 + p * 34) * mult, 0, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }
    }
  }
}

function drawNoteSword(ctx: CanvasRenderingContext2D, frame: number): void {
  ctx.save();
  const pulse = 0.78 + Math.sin(frame * 0.24) * 0.22;

  // 剑身外缘淡星紫柔光晕
  ctx.fillStyle = `rgba(196, 181, 253, ${0.26 * pulse})`;
  ctx.beginPath();
  ctx.moveTo(-7.5, -6);
  ctx.lineTo(7.5, -6);
  ctx.lineTo(4.6, -60);
  ctx.lineTo(0, -73);
  ctx.lineTo(-4.6, -60);
  ctx.closePath();
  ctx.fill();

  // 剑柄与音符护手（深暮紫柄 + 银紫双翼护手 + 中心星钻）
  ctx.fillStyle = '#2D2B40';
  ctx.fillRect(-2.6, -4, 5.2, 16);
  ctx.fillStyle = '#A78BFA';
  ctx.beginPath();
  ctx.arc(0, 13, 3.2, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = '#E9D5FF';
  ctx.beginPath();
  ctx.moveTo(-12, -5.5);
  ctx.quadraticCurveTo(-5, -10.5, 0, -7.5);
  ctx.quadraticCurveTo(5, -10.5, 12, -5.5);
  ctx.lineTo(9, -3);
  ctx.lineTo(-9, -3);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.arc(0, -6.2, 2.1, 0, Math.PI * 2);
  ctx.fill();

  // 修长清透银紫光刃剑身
  const grad = ctx.createLinearGradient(0, -7, 0, -70);
  grad.addColorStop(0, '#8B5CF6');
  grad.addColorStop(0.35, '#C4B5FD');
  grad.addColorStop(0.75, '#F3E8FF');
  grad.addColorStop(1, '#FFFFFF');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(-4.8, -7);
  ctx.lineTo(4.8, -7);
  ctx.lineTo(2.7, -59);
  ctx.lineTo(0, -70);
  ctx.lineTo(-2.7, -59);
  ctx.closePath();
  ctx.fill();

  // 剑脊流动高光线
  const sheenY = -12 - ((frame * 2.2) % 52);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0, -10);
  ctx.lineTo(0, -64);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.beginPath();
  ctx.ellipse(0, sheenY, 2.2, 7.5, 0, 0, Math.PI * 2);
  ctx.fill();

  // 剑尖四芒星微闪
  const tipS = 5.5 * pulse;
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.moveTo(0, -70 - tipS);
  ctx.lineTo(1.2, -71.2);
  ctx.lineTo(tipS, -70);
  ctx.lineTo(1.2, -68.8);
  ctx.lineTo(0, -70 + tipS);
  ctx.lineTo(-1.2, -68.8);
  ctx.lineTo(-tipS, -70);
  ctx.lineTo(-1.2, -71.2);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

function drawTianxiStarGlint(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, color = '#FFFFFF'): void {
  const inner = r * 0.28;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.lineTo(x + inner, y - inner);
  ctx.lineTo(x + r, y);
  ctx.lineTo(x + inner, y + inner);
  ctx.lineTo(x, y + r);
  ctx.lineTo(x - inner, y + inner);
  ctx.lineTo(x - r, y);
  ctx.lineTo(x - inner, y - inner);
  ctx.closePath();
  ctx.fill();
}

function drawTianxiSlashArc(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  radius: number,
  startAng: number,
  endAng: number,
  thickness: number,
  alpha: number,
): void {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  // 外层深暮紫-亮紫剑气晕染
  ctx.strokeStyle = 'rgba(139, 92, 246, 0.42)';
  ctx.lineWidth = thickness * 1.9;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng, endAng);
  ctx.stroke();
  // 中层淡星紫主月牙刃
  ctx.strokeStyle = '#C4B5FD';
  ctx.lineWidth = thickness;
  ctx.beginPath();
  ctx.arc(cx, cy, radius, startAng + 0.04, endAng);
  ctx.stroke();
  // 内层纯白锋利高光锋线
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(2.2, thickness * 0.36);
  ctx.beginPath();
  ctx.arc(cx, cy, radius + thickness * 0.14, startAng + 0.09, endAng);
  ctx.stroke();
  // 锋端星芒闪点
  const tipX = cx + Math.cos(endAng) * radius;
  const tipY = cy + Math.sin(endAng) * radius;
  drawTianxiStarGlint(ctx, tipX, tipY, Math.max(6, thickness * 0.85), '#FFFFFF');
  ctx.restore();
}

function drawTianxiCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'tianxi') return;
  const swordOn = f.formFrames > 0;

  // 音剑变身态 12s 常驻：脚下淡紫星芒音律底环（不遮挡人物本体）
  if (swordOn) {
    const fade = Math.min(1, f.formFrames / 20);
    const pulse = 0.92 + Math.sin(frame * 0.14) * 0.08;
    ctx.save();
    ctx.globalAlpha = 0.78 * fade;
    // 外圈柔光贴地椭圆
    ctx.fillStyle = 'rgba(196, 181, 253, 0.14)';
    ctx.beginPath();
    ctx.ellipse(0, 2, 46 * pulse, 15 * pulse, 0, 0, Math.PI * 2);
    ctx.fill();
    // 旋转虚线音律环
    ctx.strokeStyle = 'rgba(196, 181, 253, 0.78)';
    ctx.lineWidth = 2.2;
    ctx.setLineDash([10, 7]);
    ctx.lineDashOffset = -frame * 0.9;
    ctx.beginPath();
    ctx.ellipse(0, 2, 44 * pulse, 14 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // 内圈细白星环
    ctx.strokeStyle = 'rgba(243, 232, 255, 0.65)';
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    ctx.ellipse(0, 2, 30 * pulse, 9.5 * pulse, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 4 颗绕脚旋转微星芒
    for (let i = 0; i < 4; i++) {
      const a = frame * 0.055 + (i * Math.PI) / 2;
      const sx = Math.cos(a) * 44 * pulse;
      const sy = 2 + Math.sin(a) * 14 * pulse;
      drawTianxiStarGlint(ctx, sx, sy, i % 2 === 0 ? 4.5 : 3.2, '#F3E8FF');
    }
    ctx.restore();
  }

  // 格挡特效：常态分层音波弧盾 / 音剑菱纹护盾 + 完挡双色星芒闪光
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES || f.perfectGuardWindowFrames > 14;
    ctx.save();
    ctx.lineCap = 'round';
    const mainColor = isPerfect
      ? 'rgba(253, 224, 71, 0.95)'
      : swordOn
        ? 'rgba(216, 180, 254, 0.95)'
        : 'rgba(196, 181, 253, 0.9)';
    const subColor = isPerfect
      ? 'rgba(233, 213, 255, 0.85)'
      : swordOn
        ? 'rgba(139, 92, 246, 0.72)'
        : 'rgba(167, 139, 250, 0.65)';

    // 半透明柔光护幕
    ctx.fillStyle = isPerfect
      ? 'rgba(253, 224, 71, 0.16)'
      : 'rgba(196, 181, 253, 0.16)';
    ctx.beginPath();
    ctx.ellipse(54, -74, 12, 46, 0, 0, Math.PI * 2);
    ctx.fill();

    // 双层音波/音剑弧盾
    ctx.strokeStyle = subColor;
    ctx.lineWidth = isPerfect ? 6 : 4;
    ctx.beginPath();
    ctx.arc(20, -74, 54, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();

    ctx.strokeStyle = mainColor;
    ctx.lineWidth = isPerfect ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.arc(24, -74, 40, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();

    // 音剑形态额外菱纹锋角 / 常态音波短刻度
    if (swordOn) {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.82)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(56, -112);
      ctx.lineTo(68, -74);
      ctx.lineTo(56, -36);
      ctx.stroke();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.75)';
      ctx.lineWidth = 2;
      for (const ang of [-0.28, 0, 0.28]) {
        const r1 = 44;
        const r2 = 52;
        ctx.beginPath();
        ctx.moveTo(22 + Math.cos(ang) * r1, -74 + Math.sin(ang) * r1);
        ctx.lineTo(22 + Math.cos(ang) * r2, -74 + Math.sin(ang) * r2);
        ctx.stroke();
      }
    }

    if (isPerfect) {
      drawTianxiStarGlint(ctx, 56, -74, 24, '#FFFFFF');
      drawTianxiStarGlint(ctx, 56, -74, 14, '#E9D5FF');
    }
    ctx.restore();
  }

  if (f.state !== 'attack' || !f.currentSkill) return;
  const move = getFighterMove(f, f.currentSkill);
  const sf = f.stateFrame;

  // 音剑形态：空中断弦 + 1A~5A 每段差异化多层月牙剑气
  if (
    swordOn &&
    (f.currentSkill.startsWith('atk') || f.currentSkill === 'airAtk') &&
    sf >= move.activeStart - 1 &&
    sf <= move.activeEnd + 3
  ) {
    const dur = Math.max(1, move.activeEnd + 3 - (move.activeStart - 1));
    const prog = Math.min(1, (sf - (move.activeStart - 1)) / dur);
    const alpha = Math.min(1, (1 - prog) * 1.45 + 0.15);

    if (f.currentSkill === 'airAtk') {
      drawTianxiSlashArc(ctx, 22, -62, 92, -0.85, lerp(-0.5, 0.95, prog), 11, alpha);
    } else if (f.currentSkill === 'atk1') {
      drawTianxiSlashArc(ctx, 24, -74, 86, -0.95, lerp(-0.6, 0.45, prog), 10, alpha);
    } else if (f.currentSkill === 'atk2') {
      drawTianxiSlashArc(ctx, 26, -70, 92, lerp(-0.65, -0.85, prog), 0.62, 11, alpha);
    } else if (f.currentSkill === 'atk3') {
      // 三斩升弦：上挑高弧双层剑气
      drawTianxiSlashArc(ctx, 22, -78, 96, -1.32, lerp(-0.95, 0.35, prog), 12, alpha);
      drawTianxiSlashArc(ctx, 18, -80, 74, -1.2, lerp(-0.85, 0.25, prog), 5, alpha * 0.75);
    } else if (f.currentSkill === 'atk4') {
      // 四斩旋音：前后双弧环斩
      drawTianxiSlashArc(ctx, 24, -74, 102, -1.15, lerp(-0.7, 0.85, prog), 13, alpha);
      drawTianxiSlashArc(ctx, 14, -72, 78, -0.85, lerp(-0.4, 0.65, prog), 6, alpha * 0.8);
    } else {
      // 五斩终章断弦：超大双层交叉月牙剑气
      drawTianxiSlashArc(ctx, 28, -74, 118, -1.2, lerp(-0.75, 0.95, prog), 16, alpha);
      drawTianxiSlashArc(ctx, 20, -68, 98, -0.55, lerp(-0.2, 0.72, prog), 9, alpha * 0.88);
    }
    return;
  }

  // 常态空中普攻：掌心下震双层银紫音波脉冲环
  if (!swordOn && f.currentSkill === 'airAtk' && sf >= move.activeStart - 1 && sf <= move.activeEnd + 2) {
    const p = (sf - (move.activeStart - 1)) / Math.max(1, move.activeEnd - move.activeStart + 3);
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 4.5 * (1 - p * 0.5);
    ctx.beginPath();
    ctx.ellipse(24, -44, 24 + p * 54, 14 + p * 28, 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.ellipse(24, -44, 14 + p * 34, 8 + p * 18, 0.25, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // 常态 1A：侧身出手掌心星芒与渐层音波闪光弧
  if (f.currentSkill === 'atk1' && sf >= 4 && sf <= 11) {
    const p = (sf - 4) / 7;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.85);
    ctx.lineCap = 'round';
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(34, -74, 18 + p * 24, -0.82, 0.82);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(38, -74, 12 + p * 18, -0.72, 0.72);
    ctx.stroke();
    drawTianxiStarGlint(ctx, 42, -74, 9 * (1 - p * 0.6), '#FFFFFF');
    ctx.restore();
  }

  // 常态 2A / 3A / 4A / 1技能：角色起手优雅聚音微环与星芒点
  if (
    (f.currentSkill === 'atk2' ||
      f.currentSkill === 'atk3' ||
      f.currentSkill === 'atk4' ||
      f.currentSkill === 'skill1') &&
    sf >= 4 &&
    sf <= 14
  ) {
    const p = (sf - 4) / 10;
    const cy = f.currentSkill === 'atk2' ? -92 : -108;
    ctx.save();
    ctx.globalAlpha = Math.max(0, (1 - p * 0.78) * 0.9);
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 2.6;
    ctx.setLineDash([8, 6]);
    ctx.lineDashOffset = -frame * 1.4;
    ctx.beginPath();
    ctx.arc(0, cy, 20 + p * 22, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    drawTianxiStarGlint(ctx, 0, cy, 8 * (1 - p * 0.5), '#F3E8FF');
    ctx.restore();
  }

  // 常态 5A：身体周围双层立体环形音波震荡
  if (f.currentSkill === 'atk5' && sf >= move.activeStart && sf <= move.activeEnd + 4) {
    const p = (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 4);
    const r = 42 + p * 112;
    ctx.save();
    // 柔光暮紫填充盘
    ctx.fillStyle = `rgba(196, 181, 253, ${0.34 * (1 - p * 0.65)})`;
    ctx.beginPath();
    ctx.ellipse(0, -64, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.fill();
    // 外层亮紫音波环
    ctx.strokeStyle = `rgba(167, 139, 250, ${0.9 * (1 - p * 0.55)})`;
    ctx.lineWidth = 6 * (1 - p * 0.45);
    ctx.beginPath();
    ctx.ellipse(0, -64, r, r * 0.45, 0, 0, Math.PI * 2);
    ctx.stroke();
    // 内层纯白高光细环
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.92 * (1 - p * 0.6)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(0, -64, r * 0.72, r * 0.32, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // 技能 3：音符化剑变身双层旋转星芒爆发环 + 拔剑微光柱
  if (f.currentSkill === 'skill3' && sf >= move.activeStart && sf <= move.activeEnd + 5) {
    const p = (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 5);
    const r = 46 + p * 74;
    ctx.save();
    ctx.globalAlpha = Math.max(0, 1 - p * 0.78);
    // 中心竖向银紫聚光微柱
    const beamGrad = ctx.createLinearGradient(0, -180, 0, 6);
    beamGrad.addColorStop(0, 'rgba(243, 232, 255, 0)');
    beamGrad.addColorStop(0.5, 'rgba(233, 213, 255, 0.38)');
    beamGrad.addColorStop(1, 'rgba(196, 181, 253, 0.12)');
    ctx.fillStyle = beamGrad;
    ctx.fillRect(-34 * (1 - p * 0.3), -180, 68 * (1 - p * 0.3), 186);

    // 外层旋转音律环
    ctx.strokeStyle = '#C4B5FD';
    ctx.lineWidth = 6 * (1 - p * 0.4);
    ctx.setLineDash([16, 10]);
    ctx.lineDashOffset = -frame * 2.2;
    ctx.beginPath();
    ctx.arc(0, -72, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);

    // 内层纯白冲击环
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 3 * (1 - p * 0.5);
    ctx.beginPath();
    ctx.arc(0, -72, r * 0.68, 0, Math.PI * 2);
    ctx.stroke();

    // 四角星芒点缀
    for (let i = 0; i < 4; i++) {
      const a = frame * 0.14 + (i * Math.PI) / 2;
      drawTianxiStarGlint(ctx, Math.cos(a) * r, -72 + Math.sin(a) * r, 9 * (1 - p * 0.5), '#FFFFFF');
    }
    ctx.restore();
  }
}

function drawBeishengCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'beisheng') return;

  // 正面格挡护盾（柔和扁平半透明色块，无黑线）
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES || f.perfectGuardWindowFrames > 14;
    ctx.save();
    ctx.strokeStyle = isPerfect ? 'rgba(253, 224, 71, 0.92)' : 'rgba(56, 189, 248, 0.85)';
    ctx.fillStyle = isPerfect ? 'rgba(253, 224, 71, 0.25)' : 'rgba(125, 211, 252, 0.22)';
    ctx.lineWidth = isPerfect ? 5 : 3.5;
    ctx.beginPath();
    ctx.arc(24, -76, 52, -Math.PI * 0.4, Math.PI * 0.4);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(52, -76, 11, 48, 0, 0, Math.PI * 2);
    ctx.fill();

    if (isPerfect) {
      ctx.fillStyle = 'rgba(255, 255, 255, 0.92)';
      ctx.beginPath();
      ctx.moveTo(52, -124);
      ctx.lineTo(59, -82);
      ctx.lineTo(96, -76);
      ctx.lineTo(59, -70);
      ctx.lineTo(52, -28);
      ctx.lineTo(45, -70);
      ctx.lineTo(8, -76);
      ctx.lineTo(45, -82);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // 瞬步柔和气流线
  if (f.dashFrames > 0) {
    ctx.save();
    ctx.strokeStyle = f.state === 'guard' ? 'rgba(125, 211, 252, 0.75)' : 'rgba(255, 255, 255, 0.65)';
    ctx.lineWidth = 2.5;
    for (const [lx, ly, len] of [
      [-60, -96, 38],
      [-70, -66, 48],
      [-54, -36, 34],
    ]) {
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + len, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  if (f.state !== 'attack' || !f.currentSkill) return;
  const move = getFighterMove(f, f.currentSkill);
  const sf = f.stateFrame;

  // 2A：柔和扁平高压奶束（从奶嘴 x=64, y=-96 射出，加长至 640px）
  if (f.currentSkill === 'atk2' && sf >= move.activeStart) {
    const wave = Math.sin(frame * 0.9) * 3;
    ctx.save();
    ctx.fillStyle = 'rgba(240, 249, 255, 0.92)';
    ctx.beginPath();
    ctx.roundRect(64, -108 + wave * 0.3, 640, 24, 12);
    ctx.fill();
    ctx.fillStyle = 'rgba(186, 230, 253, 0.85)';
    ctx.fillRect(70, -95 + wave * 0.3, 626, 7);
    ctx.restore();
  }

  // 3A：过顶劈砸弧光 + 砸地奶花冲击波
  if (f.currentSkill === 'atk3') {
    if (sf >= 7 && sf <= 12) {
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.75)';
      ctx.lineWidth = 12;
      ctx.beginPath();
      ctx.arc(24, -76, 84, -Math.PI * 0.72, Math.PI * 0.12);
      ctx.stroke();
      ctx.restore();
    }
    if (sf >= move.activeStart && sf <= move.activeEnd + 6) {
      ctx.save();
      ctx.fillStyle = 'rgba(240, 249, 255, 0.82)';
      ctx.beginPath();
      ctx.ellipse(56, -6, 66, 19, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // 4A：砸地奶瓶从瓶底 (x=94) 向角色正前方喷射牛奶（加长至 340px）
  if (f.currentSkill === 'atk4' && sf >= move.activeStart && sf <= move.activeEnd + 3) {
    ctx.save();
    const grad = ctx.createLinearGradient(94, -20, 434, -20);
    grad.addColorStop(0, 'rgba(255, 255, 255, 0.96)');
    grad.addColorStop(0.7, 'rgba(186, 230, 253, 0.84)');
    grad.addColorStop(1, 'rgba(255, 255, 255, 0.18)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(94, -38, 340, 36, 16);
    ctx.fill();
    ctx.restore();
  }

  // 技能 2：360° 柔和奶浪（居中于躯干 y=-68）
  if (f.currentSkill === 'skill2' && sf >= move.activeStart && sf <= move.activeEnd + 5) {
    const p = (sf - move.activeStart) / Math.max(1, move.activeEnd - move.activeStart + 5);
    const r = 42 + p * 98;
    ctx.save();
    ctx.fillStyle = `rgba(224, 242, 254, ${0.68 * (1 - p * 0.45)})`;
    ctx.strokeStyle = `rgba(255, 255, 255, ${0.9 * (1 - p * 0.4)})`;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -68, r, r * 0.48, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.restore();
  }

  // 技能 3：0.5s 霸体聚能 -> 半屏巨量柔和奶潮炮（对齐巨瓶奶嘴 x=72, y=-98）
  if (f.currentSkill === 'skill3') {
    const charge = move.chargeFrames ?? 30;
    if (sf < charge) {
      const p = sf / Math.max(1, charge);
      ctx.save();
      ctx.strokeStyle = 'rgba(186, 230, 253, 0.85)';
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.arc(64, -98, 70 - p * 34, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.beginPath();
      ctx.arc(64, -98, 10 + p * 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (sf >= move.activeStart && sf <= move.activeEnd + 5) {
      const pulse = Math.sin(frame * 1.1) * 7;
      const grad = ctx.createLinearGradient(70, -162, 70, -34);
      grad.addColorStop(0, 'rgba(186, 230, 253, 0.85)');
      grad.addColorStop(0.5, 'rgba(255, 255, 255, 0.96)');
      grad.addColorStop(1, 'rgba(125, 211, 252, 0.85)');
      ctx.save();
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(70, -162 - pulse * 0.5, 558, 128 + pulse, 44);
      ctx.fill();
      ctx.restore();
    }
  }
}

/**
 * 渲染纯代码 2D 多关节骨骼角色（潮流漫画风）
 */
function drawMiyaDagger(
  ctx: CanvasRenderingContext2D,
  reverseGrip: boolean,
  bonusEnergy = 0,
): void {
  ctx.save();
  // 反手刀刃朝手腕后侧延伸，正手刀刃朝前方伸出
  if (reverseGrip) {
    ctx.scale(-1, 1);
  }
  // 黑色战术刀柄与护手
  ctx.fillStyle = '#181A20';
  ctx.fillRect(-8, -2.5, 11, 5);
  ctx.fillStyle = '#64748B';
  ctx.fillRect(2, -5.5, 2.5, 11);
  // 额外能量（1~3点）在刃身外侧呈现低调冷青绿导光辉晕
  if (bonusEnergy > 0) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle =
      bonusEnergy >= 3 ? 'rgba(230, 242, 232, 0.72)' : 'rgba(155, 184, 159, 0.48)';
    ctx.lineWidth = 2.6 + bonusEnergy * 0.9;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(6, 0);
    ctx.lineTo(34, 0);
    ctx.stroke();
    ctx.restore();
  }
  // 战术直刃（冷灰钢 + 青绿刃口微光）
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(4.5, -3.2);
  ctx.lineTo(28, -1.2);
  ctx.lineTo(34, 0);
  ctx.lineTo(26, 3.2);
  ctx.lineTo(4.5, 3.2);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = bonusEnergy >= 3 ? '#E6F2E8' : '#9BB89F';
  ctx.lineWidth = bonusEnergy >= 2 ? 1.6 : 1.2;
  ctx.beginPath();
  ctx.moveTo(5, -2.6);
  ctx.lineTo(33, 0);
  ctx.stroke();
  ctx.restore();
}

function drawMiyaPistol(ctx: CanvasRenderingContext2D): void {
  ctx.save();
  // 卡其色 M45A1 套筒与枪管 (#C2A679)
  ctx.fillStyle = '#C2A679';
  ctx.beginPath();
  ctx.roundRect(-2, -6.5, 22, 6.5, 1.5);
  ctx.fill();
  // 枪口与套筒散热纹
  ctx.fillStyle = '#1E2026';
  ctx.fillRect(19, -5.5, 3, 4.5);
  ctx.fillRect(2, -5.5, 1.4, 4);
  ctx.fillRect(5, -5.5, 1.4, 4);
  // 深色握把与扳机护圈
  ctx.fillStyle = '#332C24';
  ctx.beginPath();
  ctx.moveTo(-2, -1);
  ctx.lineTo(5, -1);
  ctx.lineTo(2, 9.5);
  ctx.lineTo(-4.5, 9.5);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#9A825B';
  ctx.lineWidth = 1.3;
  ctx.strokeRect(5, -0.5, 5, 4);
  ctx.restore();
}

/** 实时程序化导光带：沿椭圆弧动态生成头尖尾细的变宽弯曲光带 + 渐变辉光 + 锋利冷白导光芯 */
function drawMiyaEnergyRibbon(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  startAng: number,
  endAng: number,
  thickness: number,
  alpha: number,
  options?: {
    tilt?: number;
    isForward?: boolean;
    tipStar?: boolean;
    outerColor?: string;
    midColor?: string;
  },
): void {
  if (alpha <= 0.02) return;
  const steps = 16;
  const tilt = options?.tilt ?? 0;
  const isForward = options?.isForward ?? false;
  const outerColor = options?.outerColor ?? (isForward ? '#A8C5AC' : '#9BB89F');
  const midColor = options?.midColor ?? (isForward ? '#E6F2E8' : '#C7DEC9');

  ctx.save();
  ctx.translate(cx, cy);
  if (tilt !== 0) ctx.rotate(tilt);

  const outerPts: Array<[number, number]> = [];
  const innerPts: Array<[number, number]> = [];
  const corePts: Array<[number, number]> = [];

  for (let i = 0; i <= steps; i++) {
    const u = i / steps; // 0 = 尾端, 1 = 刀尖前沿
    const ang = startAng + (endAng - startAng) * u;
    const ca = Math.cos(ang);
    const sa = Math.sin(ang);
    // 尾部尖细、中后段饱满、刀尖锋利收束的现代二次元刀光宽度曲线
    const widthFactor = Math.sin(Math.pow(u, 0.72) * Math.PI);
    const w = thickness * (0.12 + 0.88 * widthFactor);
    const ox = ca * (rx + w * 0.45);
    const oy = sa * (ry + w * 0.45);
    const ix = ca * Math.max(4, rx - w * 0.65);
    const iy = sa * Math.max(4, ry - w * 0.65);
    outerPts.push([ox, oy]);
    innerPts.push([ix, iy]);
    corePts.push([ca * (rx + w * 0.12), sa * (ry + w * 0.12)]);
  }

  const tail = outerPts[0];
  const tip = outerPts[steps];

  // 第 1 层：外层冷青绿渐变辉光（lighter 叠加，模拟实时导光散射）
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const glowGrad = ctx.createLinearGradient(tail[0], tail[1], tip[0], tip[1]);
  glowGrad.addColorStop(0, 'rgba(155, 184, 159, 0)');
  glowGrad.addColorStop(0.45, `rgba(155, 184, 159, ${(alpha * 0.34).toFixed(3)})`);
  glowGrad.addColorStop(0.85, `rgba(199, 222, 201, ${(alpha * 0.52).toFixed(3)})`);
  glowGrad.addColorStop(1, `rgba(255, 255, 255, ${(alpha * 0.68).toFixed(3)})`);
  ctx.fillStyle = glowGrad;
  ctx.beginPath();
  ctx.moveTo(outerPts[0][0], outerPts[0][1]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
  for (let i = steps; i >= 0; i--) ctx.lineTo(innerPts[i][0], innerPts[i][1]);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 第 2 层：高对比青绿主体光带（尾透明 -> 前沿冷青白）
  const bodyGrad = ctx.createLinearGradient(tail[0], tail[1], tip[0], tip[1]);
  bodyGrad.addColorStop(0, 'rgba(43, 46, 54, 0)');
  bodyGrad.addColorStop(0.28, outerColor);
  bodyGrad.addColorStop(0.75, midColor);
  bodyGrad.addColorStop(1, '#FFFFFF');
  ctx.globalAlpha = Math.min(1, alpha * 0.92);
  ctx.fillStyle = bodyGrad;
  ctx.beginPath();
  ctx.moveTo(outerPts[0][0], outerPts[0][1]);
  for (let i = 1; i <= steps; i++) ctx.lineTo(outerPts[i][0], outerPts[i][1]);
  for (let i = steps; i >= 0; i--) ctx.lineTo(innerPts[i][0], innerPts[i][1]);
  ctx.closePath();
  ctx.fill();

  // 第 3 层：锋利冷白导光刃芯线
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = Math.max(1.6, thickness * (isForward ? 0.22 : 0.17));
  ctx.lineCap = 'round';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.beginPath();
  ctx.moveTo(corePts[Math.floor(steps * 0.25)][0], corePts[Math.floor(steps * 0.25)][1]);
  for (let i = Math.floor(steps * 0.25) + 1; i <= steps; i++) {
    ctx.lineTo(corePts[i][0], corePts[i][1]);
  }
  ctx.stroke();

  // 刀尖前沿锐利四芒寒光闪
  if (options?.tipStar && alpha > 0.35) {
    drawMiyaGlintStar(ctx, tip[0], tip[1], 11 + thickness * 0.45, alpha, 0.25);
  }

  ctx.restore();
}

/** 实时四芒战术寒光星芒（刀尖 / 切态 / 折返点 / 十字交叉点） */
function drawMiyaGlintStar(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  radius: number,
  alpha: number,
  rot = 0,
): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.globalCompositeOperation = 'lighter';
  const glow = ctx.createRadialGradient(0, 0, 1, 0, 0, radius * 1.1);
  glow.addColorStop(0, `rgba(255, 255, 255, ${(alpha * 0.9).toFixed(3)})`);
  glow.addColorStop(0.45, `rgba(155, 184, 159, ${(alpha * 0.55).toFixed(3)})`);
  glow.addColorStop(1, 'rgba(155, 184, 159, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(0, 0, radius * 1.1, 0, Math.PI * 2);
  ctx.fill();

  const inner = radius * 0.18;
  ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, alpha).toFixed(3)})`;
  ctx.beginPath();
  ctx.moveTo(0, -radius);
  ctx.lineTo(inner, -inner);
  ctx.lineTo(radius * 1.2, 0);
  ctx.lineTo(inner, inner);
  ctx.lineTo(0, radius);
  ctx.lineTo(-inner, inner);
  ctx.lineTo(-radius * 1.2, 0);
  ctx.lineTo(-inner, -inner);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

/** 实时穿刺光锥（反手空A / 反手2A / 正手3A） */
function drawMiyaThrustBeam(
  ctx: CanvasRenderingContext2D,
  startX: number,
  y: number,
  length: number,
  halfHeight: number,
  progress: number,
  alpha: number,
  tilt = 0,
): void {
  if (alpha <= 0.02) return;
  ctx.save();
  ctx.translate(startX, y);
  if (tilt !== 0) ctx.rotate(tilt);

  // 外层青绿穿刺渐变锥
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const coneGrad = ctx.createLinearGradient(0, 0, length, 0);
  coneGrad.addColorStop(0, 'rgba(155, 184, 159, 0)');
  coneGrad.addColorStop(0.35, `rgba(155, 184, 159, ${(alpha * 0.55).toFixed(3)})`);
  coneGrad.addColorStop(0.8, `rgba(230, 242, 232, ${(alpha * 0.85).toFixed(3)})`);
  coneGrad.addColorStop(1, `rgba(255, 255, 255, ${alpha.toFixed(3)})`);
  ctx.fillStyle = coneGrad;
  ctx.beginPath();
  ctx.moveTo(0, -halfHeight * 0.25);
  ctx.lineTo(length * 0.72, -halfHeight);
  ctx.lineTo(length, 0);
  ctx.lineTo(length * 0.72, halfHeight);
  ctx.lineTo(0, halfHeight * 0.25);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 内层锋利冷白穿刺射线
  ctx.strokeStyle = '#FFFFFF';
  ctx.globalAlpha = Math.min(1, alpha);
  ctx.lineWidth = Math.max(2, halfHeight * 0.24);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(length * 0.14, 0);
  ctx.lineTo(length * 0.98, 0);
  ctx.stroke();

  // 2 道随穿刺进度向前掠过的透视破风椭圆环
  for (let i = 0; i < 2; i++) {
    const ringX = length * (0.28 + i * 0.34) + progress * 14;
    const ringH = halfHeight * (1.25 - i * 0.25) * (0.8 + progress * 0.35);
    ctx.strokeStyle = i === 0 ? 'rgba(155, 184, 159, 0.85)' : 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = i === 0 ? 2.4 : 1.8;
    ctx.beginPath();
    ctx.ellipse(ringX, 0, ringH * 0.32, ringH, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  drawMiyaGlintStar(ctx, length, 0, halfHeight * 0.85, alpha, 0);
  ctx.restore();
}

function drawMiyaCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'miya') return;

  // 0. 额外能量（1~3 点）身周低调战术菱形光点常驻指示（绝不糊屏、双方可读）
  const bonusStacks = Math.floor(f.bonusEnergy);
  if (bonusStacks > 0) {
    ctx.save();
    for (let i = 0; i < bonusStacks; i++) {
      const ang = frame * 0.065 + (i * Math.PI * 2) / bonusStacks;
      const ox = Math.cos(ang) * 28;
      const oy = -66 + Math.sin(ang) * 16;
      const pulse = 0.72 + Math.sin(frame * 0.16 + i) * 0.22;
      ctx.save();
      ctx.translate(ox, oy);
      ctx.globalCompositeOperation = 'lighter';
      ctx.fillStyle = bonusStacks >= 3 ? `rgba(230, 242, 232, ${pulse})` : `rgba(155, 184, 159, ${pulse})`;
      const s = bonusStacks >= 3 ? 5.2 : 4.2;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.65, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.65, 0);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // 瞬步深炭黑斗篷风压导流线
  if (f.dashFrames > 0) {
    ctx.save();
    for (const [lx, ly, len, isMint] of [
      [-64, -92, 42, true],
      [-74, -64, 54, false],
      [-58, -36, 38, true],
    ] as const) {
      ctx.strokeStyle = isMint ? 'rgba(155, 184, 159, 0.78)' : 'rgba(43, 46, 54, 0.72)';
      ctx.lineWidth = isMint ? 2.4 : 4.0;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(lx, ly);
      ctx.lineTo(lx + len, ly);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 正面格挡战术刀光微弧（区别于 2 技能强化招架）
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES || f.perfectGuardWindowFrames > 14;
    ctx.save();
    ctx.strokeStyle = isPerfect ? 'rgba(230, 242, 232, 0.95)' : 'rgba(155, 184, 159, 0.78)';
    ctx.lineWidth = isPerfect ? 4.2 : 2.8;
    ctx.beginPath();
    ctx.arc(22, -68, 42, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();
    if (isPerfect) {
      drawMiyaGlintStar(ctx, 64, -68, 18, 0.95, 0);
    }
    ctx.restore();
  }

  if (f.state !== 'attack' || !f.currentSkill) return;
  const move = getFighterMove(f, f.currentSkill);
  const sf = f.stateFrame;
  const isForward = f.stance === 'forward';

  // ── 技能 1：正反手切换（手腕实时切风弧光 + 菱形寒光 + 斗篷风压弧）──
  if (f.currentSkill === 'skill1') {
    const p = Math.min(1, sf / Math.max(1, move.totalFrames));
    const alpha = Math.sin(p * Math.PI);
    drawMiyaEnergyRibbon(
      ctx,
      24,
      -62,
      36,
      30,
      isForward ? -Math.PI * 0.75 : Math.PI * 0.75,
      isForward ? Math.PI * 0.45 : -Math.PI * 0.45,
      11,
      alpha,
      { isForward, tipStar: true },
    );
    // 斗篷鼓风青绿滚边气弧
    ctx.save();
    ctx.strokeStyle = `rgba(155, 184, 159, ${(alpha * 0.65).toFixed(3)})`;
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(-10, -54, 28 + p * 18, Math.PI * 0.72, Math.PI * 1.28);
    ctx.stroke();
    ctx.restore();
    return;
  }

  // ── 技能 2：1.0s 强化招架警戒环 / 18 帧空招收刀断弧消散 ──
  if (f.currentSkill === 'skill2') {
    if (f.parryActiveFrames > 0) {
      const pulse = 0.9 + Math.sin(frame * 0.38) * 0.1;
      const remainRatio = Math.min(1, f.parryActiveFrames / 60);
      ctx.save();
      ctx.translate(20, -64);

      // 外层渐变青绿导光盾弧
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const shieldGrad = ctx.createRadialGradient(8, 0, 12, 8, 0, 52 * pulse);
      shieldGrad.addColorStop(0, 'rgba(230, 242, 232, 0.22)');
      shieldGrad.addColorStop(0.65, 'rgba(155, 184, 159, 0.34)');
      shieldGrad.addColorStop(1, 'rgba(155, 184, 159, 0)');
      ctx.fillStyle = shieldGrad;
      ctx.beginPath();
      ctx.arc(0, 0, 50 * pulse, -Math.PI * 0.62, Math.PI * 0.62);
      ctx.fill();
      ctx.restore();

      // 主战术警戒双弧（随剩余时间微妙收缩可读）
      ctx.strokeStyle = '#9BB89F';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, 42 * pulse, -Math.PI * 0.62 * (0.45 + remainRatio * 0.55), Math.PI * 0.62 * (0.45 + remainRatio * 0.55));
      ctx.stroke();

      ctx.strokeStyle = '#E6F2E8';
      ctx.lineWidth = 2.0;
      ctx.beginPath();
      ctx.arc(0, 0, 34 * pulse, -Math.PI * 0.5, Math.PI * 0.5);
      ctx.stroke();

      // 战术刻度短线与中心菱形盾纹
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
      ctx.lineWidth = 1.6;
      for (const a of [-0.75, -0.35, 0, 0.35, 0.75]) {
        const r1 = 35 * pulse;
        const r2 = (a === 0 ? 48 : 44) * pulse;
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.stroke();
      }
      drawMiyaGlintStar(ctx, 36 * pulse, 0, 12 * pulse, 0.88, frame * 0.05);
      ctx.restore();
    } else {
      // 18 帧空招收刀硬直：警戒弧快速衰减碎裂
      const rec = Math.min(1, Math.max(0, (sf - 60) / 14));
      const a = (1 - rec) * 0.65;
      if (a > 0.04) {
        ctx.save();
        ctx.translate(20, -64);
        ctx.strokeStyle = `rgba(155, 184, 159, ${a.toFixed(3)})`;
        ctx.lineWidth = 2.4 * (1 - rec);
        ctx.setLineDash([8, 10]);
        ctx.beginPath();
        ctx.arc(0, 0, 38 + rec * 14, -Math.PI * 0.45, Math.PI * 0.45);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }
    }
    return;
  }

  // ── 技能 3：M45A1 上膛金属拉丝光与充能导光环 / 点射枪口实时回流焰 ──
  if (f.currentSkill === 'skill3') {
    if (!f.lastSkill3WasShot) {
      // 上膛 22 帧：7~15 帧拉套筒高光闪 + 充能导光收缩环
      if (sf >= 6 && sf <= 18) {
        const p = (sf - 6) / 12;
        const glowAlpha = Math.sin(p * Math.PI);
        drawMiyaGlintStar(ctx, 26, -70, 14 * glowAlpha + 4, glowAlpha, p * 0.8);
        ctx.save();
        ctx.strokeStyle = `rgba(194, 166, 121, ${(glowAlpha * 0.75).toFixed(3)})`;
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(26, -70, 32 * (1 - p * 0.65), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }
    } else if (sf >= 3 && sf <= 7) {
      // 点射枪口贴身实时导光瞬闪（对齐 M45A1 枪口锚点 x=50, y=-96）
      const a = 1 - (sf - 3) / 5;
      ctx.save();
      ctx.translate(50, -96);
      ctx.globalCompositeOperation = 'lighter';
      const rad = ctx.createRadialGradient(4, 0, 1, 6, 0, 26 * a + 8);
      rad.addColorStop(0, `rgba(255, 255, 255, ${a.toFixed(3)})`);
      rad.addColorStop(0.45, `rgba(254, 240, 138, ${(a * 0.75).toFixed(3)})`);
      rad.addColorStop(1, 'rgba(194, 166, 121, 0)');
      ctx.fillStyle = rad;
      ctx.beginPath();
      ctx.arc(6, 0, 26 * a + 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    return;
  }

  // ── 空中普攻：反手凌空疾刺 vs 正手重刃落劈 ──
  if (f.currentSkill === 'airAtk') {
    if (sf >= move.activeStart - 1 && sf <= move.activeEnd + 2) {
      const p = (sf - (move.activeStart - 1)) / Math.max(1, move.activeEnd - move.activeStart + 3);
      const a = Math.sin(Math.min(1, p) * Math.PI);
      if (!isForward) {
        drawMiyaThrustBeam(ctx, 18, -58, 96, 18, p, a, 0.14);
      } else {
        drawMiyaEnergyRibbon(ctx, 20, -64, 72, 66, -Math.PI * 0.78, Math.PI * 0.42, 24, a, {
          isForward: true,
          tipStar: true,
        });
      }
    }
    return;
  }

  // ── 5A 往返飞刀：反手旋转风刃 vs 正手高速直线投掷 ──
  if (f.currentSkill === 'atk5' && sf >= move.activeStart - 1 && sf <= move.totalFrames - 3) {
    const progress = (sf - (move.activeStart - 1)) / Math.max(1, move.totalFrames - move.activeStart - 1);
    const outAndBack = Math.sin(Math.min(1, progress) * Math.PI);
    const returning = progress > 0.5;
    const maxDist = isForward ? 168 : 144;
    const knifeX = 30 + outAndBack * maxDist;
    const knifeY = -62;

    if (isForward) {
      // 正手 5A：高速直线寒光往返拖尾带 + 前端破空光锥 + 音爆环
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const trailStart = returning ? Math.min(knifeX + 82, 30 + maxDist + 14) : Math.max(26, knifeX - 96);
      const trailGrad = ctx.createLinearGradient(trailStart, knifeY, knifeX, knifeY);
      trailGrad.addColorStop(0, 'rgba(155, 184, 159, 0)');
      trailGrad.addColorStop(0.55, 'rgba(155, 184, 159, 0.75)');
      trailGrad.addColorStop(1, '#FFFFFF');
      ctx.fillStyle = trailGrad;
      ctx.beginPath();
      ctx.moveTo(trailStart, knifeY - 2);
      ctx.lineTo(knifeX, knifeY - 12);
      ctx.lineTo(knifeX + (returning ? -18 : 22), knifeY);
      ctx.lineTo(knifeX, knifeY + 12);
      ctx.lineTo(trailStart, knifeY + 2);
      ctx.closePath();
      ctx.fill();
      ctx.restore();

      // 破空音爆椭圆环
      ctx.save();
      ctx.strokeStyle = returning ? 'rgba(230, 242, 232, 0.92)' : 'rgba(155, 184, 159, 0.85)';
      ctx.lineWidth = returning ? 3.2 : 2.4;
      ctx.beginPath();
      ctx.ellipse(knifeX + (returning ? 8 : -8), knifeY, 9, returning ? 26 : 20, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      // 直线高速飞刀本体
      ctx.save();
      ctx.translate(knifeX, knifeY);
      if (returning) ctx.scale(-1, 1);
      drawMiyaDagger(ctx, false, Math.floor(f.bonusEnergy));
      ctx.restore();
    } else {
      // 反手 5A：双层螺旋旋转风刃导光环 + 曲线拉丝尾迹 + 高速自转短刀
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const tailX = Math.max(24, knifeX - (returning ? -52 : 68));
      const wakeGrad = ctx.createLinearGradient(tailX, knifeY, knifeX, knifeY);
      wakeGrad.addColorStop(0, 'rgba(155, 184, 159, 0)');
      wakeGrad.addColorStop(1, 'rgba(199, 222, 201, 0.58)');
      ctx.strokeStyle = wakeGrad;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(tailX, knifeY);
      ctx.lineTo(knifeX, knifeY);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.translate(knifeX, knifeY);
      ctx.rotate(frame * 0.98);
      drawMiyaEnergyRibbon(ctx, 0, 0, 26, 24, 0, Math.PI * 1.35, 9, 0.92, { isForward: false });
      drawMiyaEnergyRibbon(ctx, 0, 0, 20, 18, Math.PI, Math.PI * 2.2, 6, 0.85, {
        outerColor: '#E6F2E8',
        midColor: '#FFFFFF',
      });
      drawMiyaDagger(ctx, false, Math.floor(f.bonusEnergy));
      ctx.restore();
    }

    // 折返顶点寒光瞬闪
    if (progress > 0.44 && progress < 0.58) {
      const turnAlpha = 1 - Math.abs(progress - 0.51) / 0.07;
      drawMiyaGlintStar(ctx, knifeX, knifeY, isForward ? 26 : 20, turnAlpha, frame * 0.15);
    }
    return;
  }

  // ── 反手 3A：三连砍（3 段独立方向实时导光带 + 交叉光网）──
  if (f.currentSkill === 'atk3' && !isForward) {
    // 第 1 斩：右上斜劈 (sf 4~11)
    if (sf >= 4 && sf <= 11) {
      const p1 = (sf - 4) / 7;
      drawMiyaEnergyRibbon(ctx, 26, -66, 62, 46, -Math.PI * 0.65, Math.PI * 0.32, 16, Math.sin(p1 * Math.PI), {
        tilt: -0.18,
        tipStar: sf <= 8,
      });
    }
    // 第 2 斩：左下反挑 (sf 10~16)
    if (sf >= 10 && sf <= 16) {
      const p2 = (sf - 10) / 6;
      drawMiyaEnergyRibbon(ctx, 28, -62, 64, 48, Math.PI * 0.55, -Math.PI * 0.45, 17, Math.sin(p2 * Math.PI), {
        tilt: 0.16,
        tipStar: sf <= 14,
      });
    }
    // 第 3 斩：加宽水平疾切终结 (sf 15~21)
    if (sf >= 15 && sf <= 21) {
      const p3 = (sf - 15) / 6;
      drawMiyaEnergyRibbon(ctx, 30, -64, 72, 28, -Math.PI * 0.58, Math.PI * 0.42, 22, Math.sin(p3 * Math.PI), {
        outerColor: '#C7DEC9',
        midColor: '#FFFFFF',
        tipStar: true,
      });
    }
    return;
  }

  // ── 正手 4A：十字两连斩（右下斜劈残留 + 左下反切交错点亮 X 形导光裂痕）──
  if (f.currentSkill === 'atk4' && isForward) {
    // 第 1 斩：右下斜劈 (activeStart 7~11，留痕至 18 帧)
    if (sf >= 6 && sf <= 18) {
      const a1 = sf <= 11 ? Math.sin(((sf - 6) / 5) * Math.PI * 0.5 + 0.2) : Math.max(0, 1 - (sf - 11) / 7) * 0.72;
      drawMiyaEnergyRibbon(ctx, 28, -66, 74, 58, -Math.PI * 0.72, Math.PI * 0.36, 22, a1, {
        tilt: 0.14,
        isForward: true,
        tipStar: sf <= 11,
      });
    }
    // 第 2 斩：左下大开合反切 (secondHit 13~17)
    if (sf >= 12 && sf <= 21) {
      const p2 = (sf - 12) / 9;
      const a2 = Math.sin(Math.min(1, p2) * Math.PI);
      drawMiyaEnergyRibbon(ctx, 30, -64, 78, 60, Math.PI * 0.62, -Math.PI * 0.48, 25, a2, {
        tilt: -0.14,
        isForward: true,
        outerColor: '#C7DEC9',
        midColor: '#FFFFFF',
        tipStar: true,
      });

      // 十字交错瞬间：在中心实时点亮 X 形青绿+纯白导光裂痕
      const crossAlpha = Math.sin(Math.min(1, p2 * 1.15) * Math.PI);
      if (crossAlpha > 0.08) {
        ctx.save();
        ctx.translate(64, -64);
        ctx.globalCompositeOperation = 'lighter';
        const arm = 36 + p2 * 24;
        for (const [rot, w, col] of [
          [Math.PI * 0.25, 8 * crossAlpha, 'rgba(155, 184, 159, 0.85)'],
          [-Math.PI * 0.25, 8 * crossAlpha, 'rgba(155, 184, 159, 0.85)'],
          [Math.PI * 0.25, 3 * crossAlpha, '#FFFFFF'],
          [-Math.PI * 0.25, 3 * crossAlpha, '#FFFFFF'],
        ] as const) {
          ctx.save();
          ctx.rotate(rot);
          ctx.strokeStyle = col;
          ctx.lineWidth = w;
          ctx.lineCap = 'round';
          ctx.beginPath();
          ctx.moveTo(-arm, 0);
          ctx.lineTo(arm, 0);
          ctx.stroke();
          ctx.restore();
        }
        drawMiyaGlintStar(ctx, 0, 0, 24 * crossAlpha + 6, crossAlpha, Math.PI * 0.25);
        ctx.restore();
      }
    }
    return;
  }

  // ── 其余地面普攻（反手 1A/2A/4A，正手 1A/2A/3A）──
  if (f.currentSkill.startsWith('atk') && sf >= move.activeStart - 1 && sf <= move.activeEnd + 2) {
    const p = (sf - (move.activeStart - 1)) / Math.max(1, move.activeEnd - move.activeStart + 3);
    const a = Math.sin(Math.min(1, p) * Math.PI);

    if ((!isForward && f.currentSkill === 'atk2') || (isForward && f.currentSkill === 'atk3')) {
      // 反手 2A / 正手 3A 突刺
      drawMiyaThrustBeam(ctx, 22, -64, isForward ? 104 : 86, isForward ? 20 : 15, p, a, 0);
    } else if (!isForward && f.currentSkill === 'atk1') {
      // 反手 1A：水平快切横砍
      drawMiyaEnergyRibbon(ctx, 24, -64, 62, 24, -Math.PI * 0.56, Math.PI * 0.42, 16, a, {
        isForward: false,
        tipStar: true,
      });
    } else if (isForward && f.currentSkill === 'atk2') {
      // 正手 2A：升龙上挑斩
      drawMiyaEnergyRibbon(ctx, 26, -60, 68, 62, Math.PI * 0.52, -Math.PI * 0.56, 21, a, {
        isForward: true,
        tipStar: true,
      });
    } else {
      // 反手 4A 下劈 / 正手 1A 重挥下砍
      drawMiyaEnergyRibbon(ctx, 24, -66, isForward ? 68 : 58, isForward ? 64 : 56, -Math.PI * 0.72, Math.PI * 0.34, isForward ? 22 : 17, a, {
        isForward,
        tipStar: true,
      });
    }
  }
}

/** 绘绘骷专属：右臂常驻缠绕鲜活树藤 + 5 种战斗形态变形（尖木刺 / 长藤鞭 / 缠叶木剑 / 落叶收回振发 / 弯曲木藤盾与扎地树根） */
function drawHuihuikuLivingWoodArm(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
  shX: number,
  shY: number,
  elbX: number,
  elbY: number,
  handX: number,
  handY: number,
): void {
  const drawLeaf = (lx: number, ly: number, rot: number, sz = 4.6, col = '#A3D977') => {
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(rot);
    ctx.fillStyle = col;
    ctx.beginPath();
    ctx.moveTo(-sz, 0);
    ctx.quadraticCurveTo(0, -sz * 0.56, sz * 1.1, 0);
    ctx.quadraticCurveTo(0, sz * 0.56, -sz, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // 1. 常驻缠绕右臂的双股活木树藤 + 嫩绿小叶（还原立绘核心标志）
  ctx.save();
  ctx.strokeStyle = '#6B4C35';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(shX, shY);
  ctx.quadraticCurveTo(lerp(shX, elbX, 0.5) + 4.5, lerp(shY, elbY, 0.5) - 3, elbX, elbY);
  ctx.quadraticCurveTo(lerp(elbX, handX, 0.5) - 4.5, lerp(elbY, handY, 0.5) + 3, handX, handY);
  ctx.stroke();

  ctx.strokeStyle = '#4A3222';
  ctx.lineWidth = 1.9;
  ctx.beginPath();
  ctx.moveTo(shX + 1, shY + 2);
  ctx.quadraticCurveTo(lerp(shX, elbX, 0.5) - 4, lerp(shY, elbY, 0.5) + 3, elbX, elbY);
  ctx.quadraticCurveTo(lerp(elbX, handX, 0.5) + 4, lerp(elbY, handY, 0.5) - 3, handX, handY);
  ctx.stroke();

  const armAng = Math.atan2(handY - elbY, handX - elbX);
  drawLeaf(lerp(shX, elbX, 0.42) + 3, lerp(shY, elbY, 0.42) - 4, armAng - 0.7, 4.4);
  drawLeaf(lerp(elbX, handX, 0.35) - 3, lerp(elbY, handY, 0.35) + 4, armAng + 0.9, 4.8);
  drawLeaf(lerp(elbX, handX, 0.78) + 2, lerp(elbY, handY, 0.78) - 4, armAng - 0.5, 4.2, '#86EFAC');

  const sk = f.state === 'attack' ? f.currentSkill : null;
  const sf = f.stateFrame;

  // 2. 格挡形态：弯曲木藤盾（右臂树藤向前弯拱展开成厚实弧盾）
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= 8;
    const pulse = 0.8 + Math.sin(frame * 0.25) * 0.2;
    ctx.save();
    ctx.translate(handX + 10, handY - 2);

    // 盾面半透明森系微光底
    ctx.fillStyle = isPerfect ? 'rgba(229, 193, 88, 0.34)' : 'rgba(163, 217, 119, 0.24)';
    ctx.beginPath();
    ctx.moveTo(-6, -38);
    ctx.quadraticCurveTo(22, 0, -6, 38);
    ctx.quadraticCurveTo(4, 0, -6, -38);
    ctx.closePath();
    ctx.fill();

    // 三股交织弯曲活木主干
    for (const [ox, lw, col] of [
      [0, 6.5, '#5D402C'],
      [3, 4.0, '#7B583E'],
      [6, 2.2, isPerfect ? '#FEF9C3' : '#E5C158'],
    ] as const) {
      ctx.strokeStyle = col;
      ctx.lineWidth = lw;
      ctx.beginPath();
      ctx.moveTo(-6 + ox * 0.4, -38);
      ctx.quadraticCurveTo(20 + ox, 0, -6 + ox * 0.4, 38);
      ctx.stroke();
    }

    // 盾缘嫩叶簇
    drawLeaf(8, -24, -0.5, 5.8);
    drawLeaf(13, -6, 0.1, 6.2, '#86EFAC');
    drawLeaf(12, 14, 0.45, 5.8);
    drawLeaf(6, 28, 0.8, 5.2, '#E5C158');

    if (isPerfect) {
      ctx.strokeStyle = `rgba(254, 249, 195, ${0.88 * pulse})`;
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.arc(8, 0, 34, -Math.PI * 0.48, Math.PI * 0.48);
      ctx.stroke();
    }
    ctx.restore();
    ctx.restore();
    return;
  }

  // 3. 1A 形态：尖锐木刺（笔直伸长 96px 锥形尖木枪前戳）
  if (sk === 'atk1' && sf >= 3 && sf <= 14) {
    const ext = sf < 5 ? (sf - 2) / 3 : sf <= 10 ? 1 : Math.max(0.15, 1 - (sf - 10) / 4);
    const len = 98 * ext;
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(armAng);
    ctx.fillStyle = '#5D402C';
    ctx.strokeStyle = '#2B1D13';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(-4, -8.5);
    ctx.lineTo(len, 0);
    ctx.lineTo(-4, 8.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 螺旋金脉缠绕木刺
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    ctx.moveTo(4, -5);
    ctx.quadraticCurveTo(len * 0.45, 4, len * 0.92, 0);
    ctx.stroke();
    drawLeaf(len * 0.28, -7, -0.4, 5.2);
    drawLeaf(len * 0.56, 5.5, 0.35, 4.8, '#86EFAC');
    ctx.restore();
  }

  // 4. 2A 形态：柔韧带叶长藤鞭（154px S 形弯曲甩抽）
  if (sk === 'atk2' && sf >= 3 && sf <= 14) {
    const ext = sf < 5 ? (sf - 2) / 3 : sf <= 10 ? 1 : Math.max(0.2, 1 - (sf - 10) / 4);
    const len = 152 * ext;
    const wave = Math.sin((sf - 4) * 1.15) * 24;
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(armAng * 0.35);

    // 外层翠绿残影
    ctx.strokeStyle = 'rgba(163, 217, 119, 0.42)';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.35, -wave, len * 0.72, wave * 1.15, len, -wave * 0.45);
    ctx.stroke();

    // 主藤鞭（暖棕 + 鎏金高光）
    ctx.strokeStyle = '#6B4C35';
    ctx.lineWidth = 5.2;
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(len * 0.35, -wave, len * 0.72, wave * 1.15, len, -wave * 0.45);
    ctx.stroke();

    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.bezierCurveTo(len * 0.35, -wave * 0.85, len * 0.72, wave * 0.95, len * 0.96, -wave * 0.4);
    ctx.stroke();

    // 沿鞭生长的 5 片翠绿嫩叶
    for (let k = 1; k <= 5; k++) {
      const t = k / 5.5;
      const lx = len * t;
      const ly = Math.sin(t * Math.PI * 1.6) * wave * (k % 2 === 0 ? 0.55 : -0.45);
      drawLeaf(lx, ly, k % 2 === 0 ? 0.6 : -0.6, 5.2, k === 5 ? '#E5C158' : '#A3D977');
    }
    ctx.restore();
  }

  // 5. 3A / 空A 形态：缠叶木剑（宽刃木剑 + 鎏金剑脊 + 翠绿剑叶）
  if ((sk === 'atk3' || sk === 'airAtk') && sf >= 2 && sf <= 18) {
    ctx.save();
    ctx.translate(handX, handY);
    ctx.rotate(armAng - 0.15);
    // 剑柄护手藤蔓
    ctx.fillStyle = '#4A3222';
    ctx.fillRect(-5, -11, 7, 22);
    // 宽刃木剑主体
    ctx.fillStyle = '#6B4C35';
    ctx.strokeStyle = '#2B1D13';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(2, -9.5);
    ctx.lineTo(62, -6);
    ctx.lineTo(78, 0);
    ctx.lineTo(62, 6);
    ctx.lineTo(2, 9.5);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // 鎏金剑脊与翠绿刃光
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(4, 0);
    ctx.lineTo(70, 0);
    ctx.stroke();
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(8, -8.5);
    ctx.lineTo(62, -5.2);
    ctx.lineTo(76, 0);
    ctx.stroke();
    drawLeaf(14, -10, -0.55, 5.8);
    drawLeaf(36, 8, 0.5, 5.4, '#86EFAC');
    drawLeaf(52, -7.5, -0.35, 4.8, '#E5C158');
    ctx.restore();
  }

  // 6. 4A 形态：树枝收回盘绕右臂 + 振叶发光环
  if (sk === 'atk4' && sf >= 3 && sf <= 19) {
    ctx.save();
    ctx.translate(handX + 8, handY);
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(0, 0, 16 + (sf % 4) * 3, -0.9, 0.9);
    ctx.stroke();
    drawLeaf(12, -10, -0.5, 6.2);
    drawLeaf(15, 0, 0, 6.4, '#E5C158');
    drawLeaf(12, 10, 0.5, 6.2, '#86EFAC');
    ctx.restore();
  }

  // 7. 5A 形态：旋涡凝聚环（蓄势帧 0..9 在掌前凝聚旋转落叶球）
  if (sk === 'atk5' && sf <= 12) {
    const charge = Math.min(1, sf / 9);
    ctx.save();
    ctx.translate(handX + 18, handY - 2);
    ctx.rotate(frame * 0.3);
    ctx.strokeStyle = '#E5C158';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.arc(0, 0, 8 + charge * 14, 0, Math.PI * 1.5);
    ctx.stroke();
    ctx.fillStyle = 'rgba(163, 217, 119, 0.45)';
    ctx.beginPath();
    ctx.arc(0, 0, 6 + charge * 11, 0, Math.PI * 2);
    ctx.fill();
    for (let k = 0; k < 4; k++) {
      const a = (k / 4) * Math.PI * 2;
      drawLeaf(Math.cos(a) * (10 + charge * 8), Math.sin(a) * (10 + charge * 8), a + 0.8, 4.8);
    }
    ctx.restore();
  }

  // 8. 技能 1 / 2 / 3 形态：粗壮树根从右臂深扎地底（y = 0 为脚底地面）
  if (
    (sk === 'skill1' && sf >= 5 && sf <= 20) ||
    (sk === 'skill2' && sf >= 4) ||
    (sk === 'skill3' && sf >= 8 && sf <= 24)
  ) {
    const isHeal = sk === 'skill2';
    const rootPulse = 0.78 + Math.sin(frame * 0.24) * 0.22;
    ctx.save();
    // 主根直插地面
    ctx.strokeStyle = '#5D402C';
    ctx.lineWidth = isHeal ? 8.5 : 7.5;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.quadraticCurveTo(handX + 8, handY * 0.48, handX + 12, 2);
    ctx.stroke();
    // 缠绕树根的发光金绿生命脉络
    ctx.strokeStyle = isHeal ? `rgba(134, 239, 172, ${0.9 * rootPulse})` : '#E5C158';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(handX, handY);
    ctx.quadraticCurveTo(handX + 8, handY * 0.48, handX + 12, 2);
    ctx.stroke();
    // 扎地处铺开的根须
    ctx.strokeStyle = '#4A3222';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(handX + 12, 2);
    ctx.lineTo(handX - 10, 4);
    ctx.moveTo(handX + 12, 2);
    ctx.lineTo(handX + 34, 4);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

/** 绘绘骷专属战斗视觉特效：3A/空A 翠绿鎏金新月斩光、2 技世界树治愈法阵 + 1 层树藤护甲护光。 */
function drawGumiGreatsword(
  ctx: CanvasRenderingContext2D,
  frame: number,
  domainOn: boolean,
): void {
  // 厚重冷峻银黑/冰蓝重剑：长 ~108px，剑柄在 (0,0)，剑尖朝 +Y 方向（方便垂地拖拽与大弧度挥砍）
  ctx.save();

  // 1. 剑柄与酒红尾穗
  ctx.fillStyle = '#1E1B26';
  ctx.fillRect(-3.2, -20, 6.4, 22);
  ctx.strokeStyle = '#64748B';
  ctx.lineWidth = 0.9;
  for (let y = -16; y <= -4; y += 4) {
    ctx.beginPath();
    ctx.moveTo(-3.2, y);
    ctx.lineTo(3.2, y + 2);
    ctx.stroke();
  }
  // 银色菱形配重剑首
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(0, -25);
  ctx.lineTo(4.2, -21);
  ctx.lineTo(0, -17);
  ctx.lineTo(-4.2, -21);
  ctx.closePath();
  ctx.fill();

  // 2. 机能暗钢护手（两侧斜翼 + 中央冰蓝晶核）
  ctx.fillStyle = '#262330';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-14, 0);
  ctx.lineTo(-10, 6);
  ctx.lineTo(10, 6);
  ctx.lineTo(14, 0);
  ctx.lineTo(8, -2);
  ctx.lineTo(-8, -2);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  const coreCol = domainOn ? '#A78BFA' : '#7DD3FC';
  ctx.fillStyle = coreCol;
  ctx.beginPath();
  ctx.moveTo(0, -1);
  ctx.lineTo(3.4, 3);
  ctx.lineTo(0, 7);
  ctx.lineTo(-3.4, 3);
  ctx.closePath();
  ctx.fill();

  // 3. 厚重银黑宽刃剑身（深曜石剑脊 + 银白锐利外刃 + 冰蓝发光导能刻槽）
  ctx.fillStyle = '#1C1B29';
  ctx.beginPath();
  ctx.moveTo(-9.5, 6);
  ctx.lineTo(9.5, 6);
  ctx.lineTo(11.2, 74);
  ctx.lineTo(0, 96);
  ctx.lineTo(-11.2, 74);
  ctx.closePath();
  ctx.fill();

  // 银白外刃斜坡（右侧主刃更宽亮，强化金属厚重感）
  ctx.fillStyle = '#CBD5E1';
  ctx.beginPath();
  ctx.moveTo(5.2, 6);
  ctx.lineTo(9.5, 6);
  ctx.lineTo(11.2, 74);
  ctx.lineTo(0, 96);
  ctx.lineTo(5.8, 72);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = '#94A3B8';
  ctx.beginPath();
  ctx.moveTo(-9.5, 6);
  ctx.lineTo(-5.8, 6);
  ctx.lineTo(-6.2, 72);
  ctx.lineTo(0, 96);
  ctx.lineTo(-11.2, 74);
  ctx.closePath();
  ctx.fill();

  // 冰蓝/空间紫导能刻槽（随时间微脉冲）
  const pulse = 0.72 + 0.28 * Math.sin(frame * 0.16);
  ctx.strokeStyle = coreCol;
  ctx.globalAlpha = pulse;
  ctx.lineWidth = 2.0;
  ctx.beginPath();
  ctx.moveTo(0, 11);
  ctx.lineTo(0, 78);
  ctx.stroke();
  ctx.strokeStyle = '#FFFFFF';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(0, 14);
  ctx.lineTo(0, 74);
  ctx.stroke();

  // 剑身冷硬金属轮廓线
  ctx.globalAlpha = 1;
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.0;
  ctx.beginPath();
  ctx.moveTo(-9.5, 6);
  ctx.lineTo(9.5, 6);
  ctx.lineTo(11.2, 74);
  ctx.lineTo(0, 96);
  ctx.lineTo(-11.2, 74);
  ctx.closePath();
  ctx.stroke();

  ctx.restore();
}

function drawGumiCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'gumi') return;

  // 格挡：重剑斜横身前激发冰蓝冷冽偏转屏障
  if (f.state === 'guard') {
    const perfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES;
    ctx.save();
    ctx.strokeStyle = perfect ? '#FFFFFF' : '#7DD3FC';
    ctx.lineWidth = perfect ? 3.2 : 2.2;
    ctx.globalAlpha = 0.86;
    ctx.beginPath();
    ctx.arc(14, -64, 48, -Math.PI * 0.44, Math.PI * 0.44);
    ctx.stroke();
    ctx.strokeStyle = '#A78BFA';
    ctx.lineWidth = 1.4;
    ctx.globalAlpha = 0.6;
    ctx.beginPath();
    ctx.arc(16, -64, 54, -Math.PI * 0.36, Math.PI * 0.36);
    ctx.stroke();
    ctx.restore();
    return;
  }

  if (f.state !== 'attack' || !f.currentSkill) return;
  const sf = f.stateFrame;
  const sk = f.currentSkill;

  ctx.save();
  ctx.lineCap = 'round';
  if (sk === 'atk1' && sf >= 6 && sf <= 13) {
    // 1A 重剑上劈：自下而上凌厉冷白+冰蓝重斩弧
    const t = 1 - (sf - 6) / 8;
    ctx.strokeStyle = '#09061B';
    ctx.globalAlpha = 0.65 * t;
    ctx.lineWidth = 11 * t;
    ctx.beginPath();
    ctx.arc(18, -56, 78, 0.72, -1.25, true);
    ctx.stroke();
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = 0.85 * t;
    ctx.lineWidth = 5.5 * t;
    ctx.beginPath();
    ctx.arc(18, -56, 78, 0.72, -1.25, true);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = t;
    ctx.lineWidth = 2.4 * t;
    ctx.beginPath();
    ctx.arc(18, -56, 80, 0.68, -1.22, true);
    ctx.stroke();
  } else if ((sk === 'atk2' || sk === 'airAtk') && sf >= 6 && sf <= 14) {
    // 2A / 空A 重剑下劈：高举重劈弧光 + 地面银白斩压
    const t = 1 - (sf - 6) / 9;
    ctx.strokeStyle = '#1E1B4B';
    ctx.globalAlpha = 0.7 * t;
    ctx.lineWidth = 12 * t;
    ctx.beginPath();
    ctx.arc(20, -64, 84, -1.55, 0.62);
    ctx.stroke();
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = 0.9 * t;
    ctx.lineWidth = 5.5 * t;
    ctx.beginPath();
    ctx.arc(20, -64, 84, -1.55, 0.62);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = t;
    ctx.lineWidth = 2.4 * t;
    ctx.beginPath();
    ctx.arc(20, -64, 86, -1.52, 0.58);
    ctx.stroke();
  } else if (sk === 'atk3' && sf >= 7 && sf <= 15) {
    // 3A 横扫空间斩：极细水平空间切裂主线 + 黑紫断层
    const t = 1 - (sf - 7) / 9;
    ctx.strokeStyle = '#09061B';
    ctx.globalAlpha = 0.85 * t;
    ctx.lineWidth = 9 * t;
    ctx.beginPath();
    ctx.moveTo(-26, -64);
    ctx.lineTo(132, -64);
    ctx.stroke();
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = 0.9 * t;
    ctx.lineWidth = 4 * t;
    ctx.beginPath();
    ctx.moveTo(-30, -64);
    ctx.lineTo(140, -64);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = t;
    ctx.lineWidth = 2.0 * t;
    ctx.beginPath();
    ctx.moveTo(-36, -64);
    ctx.lineTo(148, -64);
    ctx.stroke();
  } else if (sk === 'atk5' && sf >= 10 && sf <= 19) {
    // 5A 重剑下砸：地面黑紫空间裂纹震波
    const p = (sf - 10) / 9;
    const t = 1 - p;
    ctx.strokeStyle = '#A78BFA';
    ctx.globalAlpha = 0.85 * t;
    ctx.lineWidth = 3.5 * t;
    ctx.beginPath();
    ctx.ellipse(54, -4, 24 + p * 86, 10 + p * 28, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#FFFFFF';
    ctx.globalAlpha = t;
    ctx.lineWidth = 1.8 * t;
    ctx.beginPath();
    ctx.moveTo(54, -6);
    ctx.lineTo(138 + p * 40, -24);
    ctx.moveTo(54, -6);
    ctx.lineTo(146 + p * 44, -4);
    ctx.moveTo(54, -6);
    ctx.lineTo(138 + p * 40, 14);
    ctx.stroke();
  } else if (sk === 'atk4' || sk === 'skill1' || sk === 'skill2' || sk === 'skill3') {
    // 左手宿傩式空间斩释法微芒：极细十字星芒在手前瞬闪
    const pulse = 0.55 + 0.45 * Math.sin(frame * 0.9);
    const gx = 28;
    const gy = -78;
    ctx.strokeStyle = '#7DD3FC';
    ctx.globalAlpha = 0.72 * pulse;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(gx - 18, gy);
    ctx.lineTo(gx + 18, gy);
    ctx.moveTo(gx, gy - 18);
    ctx.lineTo(gx, gy + 18);
    ctx.stroke();
    ctx.fillStyle = '#FFFFFF';
    ctx.globalAlpha = 0.95 * pulse;
    ctx.beginPath();
    ctx.arc(gx, gy, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function drawHuihuikuCombatVfx(ctx: CanvasRenderingContext2D, f: Fighter, frame: number): void {
  if (f.config.visualStyle !== 'huihuiku') return;
  const sk = f.state === 'attack' ? f.currentSkill : null;
  const sf = f.stateFrame;

  // 3A 木剑上挑 / 空A 坠藤斩：墨绿底+翠绿亮边+鎏金新月斩光
  if ((sk === 'atk3' || sk === 'airAtk') && sf >= 5 && sf <= 14) {
    const alpha = Math.max(0, 1 - Math.abs(sf - 9) / 6);
    ctx.save();
    ctx.globalAlpha = alpha * 0.9;
    ctx.strokeStyle = '#3E5C43';
    ctx.lineWidth = 18;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(24, -66, 66, -Math.PI * 0.62, Math.PI * 0.35);
    ctx.stroke();
    ctx.strokeStyle = '#A3D977';
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.arc(26, -66, 68, -Math.PI * 0.58, Math.PI * 0.3);
    ctx.stroke();
    ctx.strokeStyle = '#FEF9C3';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    ctx.arc(28, -66, 70, -Math.PI * 0.52, Math.PI * 0.24);
    ctx.stroke();
    ctx.restore();
  }

  // 2 技根脉汲取：脚下旋转世界树鎏金治疗法阵 + 生命光柱 + 1 层树藤护甲清晰护光
  if (sk === 'skill2' && sf >= 5) {
    const pulse = 0.78 + Math.sin(frame * 0.2) * 0.22;
    ctx.save();
    // 脚下法阵
    ctx.fillStyle = `rgba(134, 239, 172, ${0.18 * pulse})`;
    ctx.beginPath();
    ctx.ellipse(4, 2, 58, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = `rgba(229, 193, 88, ${0.85 * pulse})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.ellipse(4, 2, 54, 18, 0, 0, Math.PI * 2);
    ctx.stroke();

    // 1 层树藤护甲环绕护光（明确提示玩家/对手当前有 1 层防打断护甲）
    if (f.vineArmorStacks > 0) {
      ctx.strokeStyle = `rgba(163, 217, 119, ${0.85 * pulse})`;
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.ellipse(2, -56, 38, 56, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = `rgba(229, 193, 88, ${0.62 * pulse})`;
      ctx.lineWidth = 1.6;
      ctx.setLineDash([8, 6]);
      ctx.beginPath();
      ctx.ellipse(2, -56, 44, 62, 0, frame * 0.08, frame * 0.08 + Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
  }
}

function drawMaomaoCombatVfx(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  frame: number,
): void {
  if (f.config.visualStyle !== 'maomao') return;
  const rainbow = f.domainFrames > 0;
  const mainCol = rainbow ? '#F472B6' : '#FACC15';
  const subCol = rainbow ? '#38BDF8' : '#FEF08A';

  // 格挡状态：前方展开二次元五角星光盾
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= 8;
    ctx.save();
    ctx.translate(30, -68);
    ctx.strokeStyle = isPerfect ? '#FFFFFF' : mainCol;
    ctx.lineWidth = isPerfect ? 4.2 : 3;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, 14, 42, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = rainbow ? 'rgba(56, 189, 248, 0.24)' : 'rgba(250, 204, 21, 0.22)';
    ctx.fill();
    ctx.rotate(frame * 0.12);
    drawMiniStar5(ctx, 0, 0, 13, subCol, '#FFFFFF');
    ctx.restore();
    return;
  }

  if (f.state !== 'attack' || !f.currentSkill) return;
  const sf = f.stateFrame;
  const sk = f.currentSkill;

  // 4A 蓄力：脚下与真实嘴部位置 (18, -114) 金色/彩色聚星光环
  if (sk === 'atk4') {
    const p = Math.min(1, sf / 16);
    ctx.save();
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 2.6;
    ctx.globalAlpha = 0.72 * (1 - p * 0.25);
    ctx.beginPath();
    ctx.ellipse(0, -4, 44 * (1.2 - p * 0.35), 16 * (1.2 - p * 0.35), 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.translate(18, -114);
    ctx.rotate(frame * 0.25);
    drawMiniStar5(ctx, 0, 0, 5.5 + p * 7.5, subCol, mainCol);
    ctx.restore();
  }

  // 1A / 2A / 3A / 5A / 空A 吐星瞬间：紧贴真实嘴部 (16, -114) 的吐息光锥与星芒气浪
  const isSpitFlash =
    (sk === 'atk1' && sf >= 5 && sf <= 9) ||
    (sk === 'atk2' && ((sf >= 5 && sf <= 7) || (sf >= 9 && sf <= 11) || (sf >= 13 && sf <= 15))) ||
    (sk === 'atk3' && sf >= 8 && sf <= 13) ||
    (sk === 'atk5' && sf >= 10 && sf <= 16) ||
    (sk === 'airAtk' && sf >= 6 && sf <= 10);
  if (isSpitFlash) {
    const big = sk === 'atk5' || sk === 'atk3';
    const mouthY = sk === 'airAtk' ? -108 : -114;
    ctx.save();
    ctx.translate(16, mouthY);
    // 从嘴口向前喷出的星光吐息光锥，明确体现“张嘴吐星”的出发位置
    const coneLen = big ? 36 : 24;
    const coneHalfH = big ? 14 : 9;
    const coneGrad = ctx.createLinearGradient(0, 0, coneLen, 0);
    coneGrad.addColorStop(0, '#FFFFFF');
    coneGrad.addColorStop(0.45, subCol);
    coneGrad.addColorStop(1, 'rgba(250, 204, 21, 0)');
    ctx.fillStyle = coneGrad;
    ctx.globalAlpha = 0.78;
    ctx.beginPath();
    ctx.moveTo(0, -2);
    ctx.lineTo(coneLen, -coneHalfH);
    ctx.lineTo(coneLen, coneHalfH);
    ctx.lineTo(0, 2);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = subCol;
    ctx.lineWidth = big ? 3.2 : 2.0;
    ctx.globalAlpha = 0.88;
    ctx.beginPath();
    ctx.ellipse(8, 0, big ? 9 : 6, big ? 22 : 14, 0, 0, Math.PI * 2);
    ctx.stroke();
    drawMiniStar5(ctx, 12, 0, big ? 9.5 : 6.2, mainCol, '#FFFFFF');
    ctx.restore();
  }

  // 1 技流星天降：高举指尖的召唤星阵
  if (sk === 'skill1' && sf <= 24) {
    ctx.save();
    ctx.translate(14, -126);
    ctx.rotate(frame * 0.15);
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 2.2;
    ctx.globalAlpha = 0.85;
    ctx.beginPath();
    ctx.arc(0, 0, 18, 0, Math.PI * 2);
    ctx.stroke();
    drawMiniStar5(ctx, 0, 0, 11, subCol, '#FFFFFF');
    ctx.restore();
  }

  // 2 技环绕星幕：星环展开瞬间的双层星光波纹
  if (sk === 'skill2' && sf >= 6 && sf <= 22) {
    const p = (sf - 6) / 16;
    ctx.save();
    ctx.translate(0, -68);
    ctx.strokeStyle = mainCol;
    ctx.lineWidth = 3 * (1 - p) + 1;
    ctx.globalAlpha = (1 - p) * 0.85;
    ctx.beginPath();
    ctx.ellipse(0, 0, 32 + p * 82, 18 + p * 36, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * 芸香（yunxiang）非人形专属绘制：圆滚滚很胖的棕猫
 * - 360° 翻滚移动、Q 弹挤压拉伸（Squash & Stretch）、暖棕圆球身 + 奶油白大肚皮 + 深棕虎斑 + 粉嫩小耳与小肉垫
 * - 随状态动态切换呆萌圆眼 / 超凶眯眯眼 / 高速弹射蚊香眼
 */
function drawYunxiangFatCat(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  state: GameState,
): void {
  const frame = state.frame;

  // 技能 3 本体爆炸后短暂隐身：只留极淡复原预告光晕，不绘制本体
  if (f.catHiddenFrames > 0) {
    ctx.save();
    ctx.translate(f.x, f.y);
    const pulse = 0.22 + 0.14 * Math.sin(frame * 0.45);
    ctx.strokeStyle = `rgba(251, 191, 36, ${pulse.toFixed(2)})`;
    ctx.lineWidth = 2.2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.ellipse(0, 0, 26, 12, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
    return;
  }

  const blinkAlpha = f.invincibleFrames > 0 && frame % 6 < 3 ? 0.48 : 1;
  const R = 38; // 圆滚滚大胖猫半径
  const isDashingAtk =
    f.state === 'attack' &&
    f.currentSkill !== null &&
    (f.currentSkill.startsWith('atk') || f.currentSkill === 'airAtk');
  const isBounceSlam = f.state === 'attack' && f.currentSkill === 'skill1';
  const isRicochet = f.state === 'attack' && f.currentSkill === 'skill2' && f.catRicochetFrames > 0;
  const isMoving = f.state === 'move' || f.dashFrames > 0;
  const isHurt = f.state === 'hitstun' || f.state === 'launched' || f.state === 'knockdown' || f.state === 'ko';

  // 1) 计算 Q 弹挤压拉伸（Squash & Stretch）与翻滚角
  let scaleX = 1;
  let scaleY = 1;
  let roll = 0;

  if (f.catSquashFrames > 0) {
    const t = f.catSquashFrames / 12;
    if (f.catSquashType === 'land') {
      scaleX = 1 + t * 0.38;
      scaleY = 1 - t * 0.34;
    } else if (f.catSquashType === 'launch') {
      scaleX = 1 - t * 0.22;
      scaleY = 1 + t * 0.28;
    } else if (f.catSquashType === 'wallX') {
      scaleX = 1 - t * 0.3;
      scaleY = 1 + t * 0.28;
    } else if (f.catSquashType === 'wallY') {
      scaleX = 1 + t * 0.28;
      scaleY = 1 - t * 0.28;
    }
  } else if (isRicochet) {
    const wob = Math.sin(frame * 0.9) * 0.08;
    scaleX = 1.14 + wob;
    scaleY = 0.88 - wob;
    roll = f.rollAngle * f.facing * 2.2;
  } else if (isDashingAtk) {
    scaleX = 1.24;
    scaleY = 0.82;
    roll = f.rollAngle * f.facing * 1.45;
  } else if (isBounceSlam) {
    if (f.vz > 2) {
      scaleX = 0.82;
      scaleY = 1.22;
    } else if (f.vz < -4) {
      scaleX = 0.84;
      scaleY = 1.2;
    }
    roll = f.rollAngle * f.facing;
  } else if (isMoving) {
    const wob = Math.sin(frame * 0.55) * 0.05;
    scaleX = 1.06 + wob;
    scaleY = 0.95 - wob;
    roll = f.rollAngle * f.facing;
  } else if (f.state === 'jump') {
    scaleX = f.vz > 0 ? 0.88 : 1.08;
    scaleY = f.vz > 0 ? 1.14 : 0.94;
    roll = f.rollAngle * f.facing;
  } else if (isHurt) {
    scaleX = 1.12;
    scaleY = 0.88;
    roll = f.state === 'ko' ? Math.PI * 0.92 : Math.sin(frame * 0.8) * 0.28;
  } else {
    // 待机软萌呼吸起伏
    const breath = Math.sin(frame * 0.12) * 0.045;
    scaleX = 1 + breath;
    scaleY = 1 - breath;
  }

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  // 圆心位于脚底上方 R 处
  ctx.translate(f.x, f.y - f.z - R * scaleY + 4);
  ctx.scale(f.facing, 1);

  // 黄保 / 霸体底环
  if (f.yellowProtected) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, R + 12, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.superArmorFrames > 0) {
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, 0, R + 14, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 技能 2 疯狂弹射高速残影光环（反弹增伤后变亮金橘）
  if (isRicochet) {
    const boosted = f.catRicochetBounces > 0;
    ctx.save();
    ctx.strokeStyle = boosted ? '#FBBF24' : '#E8C9A5';
    ctx.lineWidth = boosted ? 4.5 : 3;
    ctx.globalAlpha = 0.82;
    ctx.beginPath();
    ctx.arc(0, 0, R + 9 + Math.sin(frame * 0.7) * 3, 0, Math.PI * 2);
    ctx.stroke();
    if (boosted) {
      ctx.strokeStyle = '#FB923C';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(0, 0, R + 16, frame * 0.4, frame * 0.4 + Math.PI * 1.35);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 普攻纯冲刺：前方风压突破弧线 + 后方滚动残影
  if (isDashingAtk && f.stateFrame >= 2 && f.stateFrame <= 13) {
    ctx.save();
    ctx.globalAlpha = 0.32;
    ctx.fillStyle = '#8C5A3C';
    ctx.beginPath();
    ctx.ellipse(-26, 2, R * 0.95, R * 0.72, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 0.78;
    ctx.strokeStyle = '#FEF3C7';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(14, 0, R + 6, -0.78, 0.78);
    ctx.stroke();
    ctx.strokeStyle = '#FBBF24';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(22, 0, R + 12, -0.55, 0.55);
    ctx.stroke();
    ctx.restore();
  }

  // 应用 Q 弹形变与 360° 翻滚
  ctx.scale(scaleX, scaleY);
  ctx.rotate(roll);

  // 2) 短粗翘尾（带深棕环纹与奶油尾尖）
  const tailWag = Math.sin(frame * 0.22) * 0.22;
  ctx.save();
  ctx.translate(-R * 0.76, R * 0.18);
  ctx.rotate(-0.45 + tailWag);
  ctx.fillStyle = '#8C5A3C';
  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 2.8;
  ctx.beginPath();
  ctx.ellipse(-10, -4, 15, 8.5, -0.35, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // 尾巴深棕条纹 + 奶油尖
  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(-10, -10);
  ctx.lineTo(-7, 2);
  ctx.stroke();
  ctx.fillStyle = '#E8C9A5';
  ctx.beginPath();
  ctx.arc(-20, -8, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 3) 一对圆润三角小猫耳（暖棕外耳 + 粉嫩内耳）
  for (const side of [-1, 1] as const) {
    ctx.fillStyle = '#8C5A3C';
    ctx.strokeStyle = '#5A3622';
    ctx.lineWidth = 2.8;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(side * 12, -R * 0.76);
    ctx.lineTo(side * 28, -R * 1.18);
    ctx.lineTo(side * 33, -R * 0.44);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#F4A5AE';
    ctx.beginPath();
    ctx.moveTo(side * 16, -R * 0.78);
    ctx.lineTo(side * 26, -R * 1.03);
    ctx.lineTo(side * 29, -R * 0.56);
    ctx.closePath();
    ctx.fill();
  }

  // 4) 暖棕色超级圆胖身体
  const bodyGrad = ctx.createRadialGradient(-10, -14, 6, 0, 0, R + 4);
  bodyGrad.addColorStop(0, '#A56D4B');
  bodyGrad.addColorStop(0.62, '#8C5A3C');
  bodyGrad.addColorStop(1, '#6F442B');
  ctx.fillStyle = bodyGrad;
  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 3.2;
  ctx.beginPath();
  ctx.arc(0, 0, R, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();

  // 5) 饱满奶油白大肚皮与圆润腮帮
  ctx.fillStyle = '#E8C9A5';
  ctx.beginPath();
  ctx.ellipse(4, 11, R * 0.64, R * 0.56, 0, 0, Math.PI * 2);
  ctx.fill();
  // 顶光小高光（动漫圆润质感）
  ctx.fillStyle = 'rgba(255, 248, 236, 0.26)';
  ctx.beginPath();
  ctx.ellipse(-10, -20, 12, 6, -0.4, 0, Math.PI * 2);
  ctx.fill();

  // 6) 头顶三道 & 侧面深棕虎斑条纹
  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 3.2;
  ctx.lineCap = 'round';
  ctx.beginPath();
  // 头顶三道
  ctx.moveTo(3, -R + 3);
  ctx.lineTo(3, -R + 14);
  ctx.moveTo(-6, -R + 5);
  ctx.lineTo(-3, -R + 14);
  ctx.moveTo(12, -R + 5);
  ctx.lineTo(9, -R + 14);
  // 背部两道
  ctx.moveTo(-R + 5, -4);
  ctx.lineTo(-R + 15, -1);
  ctx.moveTo(-R + 4, 7);
  ctx.lineTo(-R + 14, 9);
  ctx.stroke();

  // 7) 脸部表情（朝向右侧略偏前，更有 2.5D 立体感）
  const fx = 8;
  const fy = -6;
  // 粉嫩腮红
  ctx.fillStyle = 'rgba(244, 165, 174, 0.72)';
  ctx.beginPath();
  ctx.ellipse(fx - 14, fy + 8, 6.2, 3.6, 0, 0, Math.PI * 2);
  ctx.ellipse(fx + 14, fy + 8, 6.2, 3.6, 0, 0, Math.PI * 2);
  ctx.fill();

  // 眼睛：高速弹射/受击 -> 爆笑蚊香眼；冲刺/砸人 -> 超凶 > < 眯眯眼；平常 -> 呆萌水灵大圆眼
  if (isRicochet || isHurt) {
    ctx.strokeStyle = '#2B1810';
    ctx.lineWidth = 2.2;
    for (const ex of [fx - 10, fx + 10]) {
      ctx.beginPath();
      for (let a = 0; a < 10; a++) {
        const ang = a * 0.85 + frame * 0.35;
        const sr = a * 0.58;
        const px = ex + Math.cos(ang) * sr;
        const py = fy + Math.sin(ang) * sr;
        if (a === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }
  } else if (isDashingAtk || isBounceSlam) {
    ctx.strokeStyle = '#2B1810';
    ctx.lineWidth = 2.8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    // > < 凶萌冲刺眼
    ctx.moveTo(fx - 15, fy - 4);
    ctx.lineTo(fx - 6, fy + 1);
    ctx.lineTo(fx - 15, fy + 5);
    ctx.moveTo(fx + 15, fy - 4);
    ctx.lineTo(fx + 6, fy + 1);
    ctx.lineTo(fx + 15, fy + 5);
    ctx.stroke();
  } else {
    // 呆萌圆眼 + 闪亮高光点
    ctx.fillStyle = '#2B1810';
    ctx.beginPath();
    ctx.arc(fx - 10, fy, 4.6, 0, Math.PI * 2);
    ctx.arc(fx + 10, fy, 4.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(fx - 8.5, fy - 1.6, 1.8, 0, Math.PI * 2);
    ctx.arc(fx + 11.5, fy - 1.6, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  // 小粉鼻 + ω 猫嘴
  ctx.fillStyle = '#F4A5AE';
  ctx.beginPath();
  ctx.arc(fx, fy + 4.5, 2.8, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 2.1;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.arc(fx - 3.6, fy + 8.5, 3.6, 0.15, Math.PI - 0.15);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(fx + 3.6, fy + 8.5, 3.6, 0.15, Math.PI - 0.15);
  ctx.stroke();

  // 胡须
  ctx.strokeStyle = '#5A3622';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(fx - 18, fy + 4);
  ctx.lineTo(fx - 29, fy + 2);
  ctx.moveTo(fx - 18, fy + 9);
  ctx.lineTo(fx - 28, fy + 11);
  ctx.moveTo(fx + 18, fy + 4);
  ctx.lineTo(fx + 29, fy + 2);
  ctx.moveTo(fx + 18, fy + 9);
  ctx.lineTo(fx + 28, fy + 11);
  ctx.stroke();

  // 8) 四只圆滚滚小爪与粉肉垫（下爪贴地，上爪揣在胖肚皮前）
  const pawPositions: Array<[number, number, boolean]> = [
    [-16, R - 4, false],
    [16, R - 4, false],
    [-8, 16, true],
    [16, 16, true],
  ];
  for (const [px, py, showPad] of pawPositions) {
    ctx.fillStyle = '#E8C9A5';
    ctx.strokeStyle = '#5A3622';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    ctx.ellipse(px, py, 7.2, 5.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (showPad) {
      ctx.fillStyle = '#F4A5AE';
      ctx.beginPath();
      ctx.arc(px, py + 0.5, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  ctx.restore();
}

function drawWeiyueFighter(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  state: GameState,
): void {
  const frame = state.frame;
  const pose = computePose(f, state);
  const blinkAlpha = f.invincibleFrames > 0 && frame % 6 < 3 ? 0.45 : 1;
  const hasStaff =
    f.buffs.some((b) => b.id === 'shadow_staff') ||
    (f.state === 'attack' && f.currentSkill === 'skill1' && f.stateFrame >= 6);
  const inDomain = f.domainFrames > 0;
  const wind = Math.sin(frame * 0.11 + f.id) * 4 + (f.vx * f.facing) * -1.4 + (f.state === 'attack' ? -5 : 0);

  // 三视图精确配色
  const HAIR = '#EFE0C6';
  const HAIR_SHADE = '#D6BE9B';
  const HAIR_HI = '#FFF8EB';
  const SKIN = '#FAF0EC';
  const SKIN_SHADE = '#E7CEC7';
  const EYE = '#8B4A5B';
  const COAT = '#5C4942';
  const COAT_DARK = '#42332E';
  const COAT_LIGHT = '#755F56';
  const DRESS = '#1C1B22';
  const DRESS_SHADE = '#121118';
  const BOOT = '#2D2220';
  const INK = '#14121B';
  const PURPLE = '#9D6BF0';
  const VIOLET = '#7C3AED';

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  ctx.translate(f.x, f.y - f.z);
  ctx.scale(f.facing, 1);

  // 完挡反击金光 / 黄保 / 霸体 / 领域底环
  if (f.perfectGuardWindowFrames > 0) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -72, 54 + Math.sin(frame * 0.8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.yellowProtected) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -68, 42, 66, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.superArmorFrames > 0) {
    ctx.strokeStyle = '#9D6BF0';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -68, 46, 70, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (inDomain || hasStaff) {
    const pulse = 0.25 + 0.12 * Math.sin(frame * 0.14);
    ctx.save();
    ctx.globalAlpha = pulse;
    const aura = ctx.createRadialGradient(0, -68, 12, 0, -68, inDomain ? 76 : 58);
    aura.addColorStop(0, 'rgba(124, 58, 237, 0.55)');
    aura.addColorStop(0.6, 'rgba(20, 18, 27, 0.35)');
    aura.addColorStop(1, 'rgba(20, 18, 27, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(0, -68, inDomain ? 76 : 58, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 高挑御姐骨骼点（脚底 y=0，总高约 132px）
  const hipX = pose.rootX;
  const hipY = -70 + pose.rootY;
  const thighLen = 36;
  const shinLen = 35;
  const torsoLen = 36;
  const upperArmLen = 23;
  const foreArmLen = 22;

  const shoulderX = hipX + Math.sin(pose.bodyLean) * torsoLen;
  const shoulderY = hipY - Math.cos(pose.bodyLean) * torsoLen;
  const headX = shoulderX + Math.sin(pose.bodyLean + pose.headTilt) * 16;
  const headY = shoulderY - Math.cos(pose.bodyLean + pose.headTilt) * 16;

  // 双腿解算
  const legPos = (hipA: number, kneeA: number, ox: number) => {
    const kx = hipX + ox + Math.sin(hipA) * thighLen;
    const ky = hipY + Math.cos(hipA) * thighLen;
    const fx = kx + Math.sin(hipA - kneeA) * shinLen;
    const fy = ky + Math.cos(hipA - kneeA) * shinLen;
    return { kx, ky, fx, fy };
  };
  const backLeg = legPos(pose.backHip, pose.backKnee, -5);
  const frontLeg = legPos(pose.frontHip, pose.frontKnee, 5);

  // 双臂解算
  const armPos = (shA: number, elA: number, ox: number) => {
    const sx = shoulderX + ox;
    const sy = shoulderY + 4;
    const ex = sx + Math.sin(shA) * upperArmLen;
    const ey = sy + Math.cos(shA) * upperArmLen;
    const hx = ex + Math.sin(shA + elA) * foreArmLen;
    const hy = ey + Math.cos(shA + elA) * foreArmLen;
    return { sx, sy, ex, ey, hx, hy };
  };
  const backArm = armPos(pose.backShoulder, pose.backElbow, -6);
  const frontArm = armPos(pose.frontShoulder, pose.frontElbow, 6);

  // 1. 后层香槟金大波浪外翻长卷发（蓬松大卷+外翻发尾）
  ctx.save();
  ctx.fillStyle = HAIR_SHADE;
  ctx.beginPath();
  ctx.moveTo(headX - 12, headY - 10);
  ctx.bezierCurveTo(
    headX - 30 + wind * 0.5,
    headY + 12,
    headX - 34 + wind * 1.1,
    headY + 42,
    headX - 18 + wind * 1.3,
    headY + 66,
  );
  ctx.quadraticCurveTo(headX - 28 + wind * 1.5, headY + 56, headX - 36 + wind * 1.4, headY + 44);
  ctx.quadraticCurveTo(headX - 10 + wind * 0.9, headY + 72, headX + 8 + wind * 0.7, headY + 62);
  ctx.bezierCurveTo(
    headX + 20 + wind * 0.5,
    headY + 44,
    headX + 18,
    headY + 14,
    headX + 10,
    headY - 10,
  );
  ctx.closePath();
  ctx.fill();

  // 后层蓬松主金发波浪
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.moveTo(headX - 10, headY - 12);
  ctx.bezierCurveTo(
    headX - 26 + wind * 0.4,
    headY + 14,
    headX - 26 + wind * 0.9,
    headY + 38,
    headX - 12 + wind * 1.2,
    headY + 58,
  );
  // 外翻大卷发尾
  ctx.quadraticCurveTo(headX - 24 + wind * 1.4, headY + 52, headX - 28 + wind * 1.3, headY + 40);
  ctx.quadraticCurveTo(headX - 6 + wind * 0.9, headY + 64, headX + 12 + wind * 0.5, headY + 52);
  ctx.quadraticCurveTo(headX + 22 + wind * 0.4, headY + 34, headX + 12, headY - 10);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 2. 后层及踝摩卡棕长风衣大摆
  ctx.save();
  ctx.fillStyle = COAT_DARK;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 10, shoulderY + 4);
  ctx.lineTo(hipX - 13, hipY + 2);
  ctx.quadraticCurveTo(hipX - 26 + wind * 1.1, hipY + 34, hipX - 32 + wind * 1.5, -10);
  ctx.lineTo(hipX + 14 + wind * 0.5, -12);
  ctx.quadraticCurveTo(hipX + 12, hipY + 28, hipX + 10, hipY);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // 3. 后臂（摩卡棕风衣袖 + 手）
  ctx.save();
  ctx.strokeStyle = COAT_DARK;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(backArm.sx, backArm.sy);
  ctx.lineTo(backArm.ex, backArm.ey);
  ctx.lineTo(backArm.hx, backArm.hy);
  ctx.stroke();
  ctx.fillStyle = SKIN_SHADE;
  ctx.beginPath();
  ctx.arc(backArm.hx, backArm.hy, 4.2, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 4. 双腿与深棕短靴
  const drawLeg = (leg: { kx: number; ky: number; fx: number; fy: number }, isBack: boolean) => {
    ctx.save();
    // 裸露小腿（过膝长裙下摆与短靴之间）
    ctx.strokeStyle = isBack ? SKIN_SHADE : SKIN;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(leg.kx, leg.ky);
    ctx.lineTo(leg.fx, leg.fy - 8);
    ctx.stroke();
    // 深棕短靴
    ctx.strokeStyle = isBack ? '#201816' : BOOT;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(leg.fx - (leg.fx - leg.kx) * 0.34, leg.fy - 18);
    ctx.lineTo(leg.fx, leg.fy - 2);
    ctx.stroke();
    ctx.fillStyle = isBack ? '#201816' : BOOT;
    ctx.beginPath();
    ctx.ellipse(leg.fx + 4, leg.fy - 2, 8.5, 4.2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };
  drawLeg(backLeg, true);
  drawLeg(frontLeg, false);

  // 5. 黑色高腰过膝长裙 + 黑色修身针织高领内搭
  ctx.save();
  ctx.fillStyle = DRESS;
  ctx.beginPath();
  ctx.moveTo(hipX - 10, hipY - 2);
  ctx.lineTo(hipX + 10, hipY - 2);
  ctx.quadraticCurveTo(hipX + 16 + wind * 0.2, hipY + 26, hipX + 18 + wind * 0.35, -18);
  ctx.quadraticCurveTo(hipX + wind * 0.4, -14, hipX - 17 + wind * 0.6, -18);
  ctx.quadraticCurveTo(hipX - 14 + wind * 0.3, hipY + 24, hipX - 10, hipY - 2);
  ctx.closePath();
  ctx.fill();
  // 裙摆暗褶
  ctx.strokeStyle = DRESS_SHADE;
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(hipX - 3, hipY + 4);
  ctx.lineTo(hipX - 6 + wind * 0.4, -17);
  ctx.moveTo(hipX + 5, hipY + 4);
  ctx.lineTo(hipX + 8 + wind * 0.3, -17);
  ctx.stroke();

  // 黑色高领上衣躯干
  ctx.fillStyle = DRESS;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 11, shoulderY + 2);
  ctx.lineTo(shoulderX + 11, shoulderY + 2);
  ctx.lineTo(hipX + 9, hipY + 2);
  ctx.lineTo(hipX - 9, hipY + 2);
  ctx.closePath();
  ctx.fill();
  // 高领领口
  ctx.fillStyle = '#24222C';
  ctx.fillRect(shoulderX - 5.5, shoulderY - 6, 11, 9);
  ctx.restore();

  // 6. 摩卡棕及踝长款双排扣风衣（前开襟两片长摆 + 大翻领 + 肩袢 + 纽扣）
  ctx.save();
  // 左侧（后侧）开襟前摆
  ctx.fillStyle = COAT;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 12, shoulderY + 2);
  ctx.lineTo(shoulderX - 3, shoulderY + 12);
  ctx.lineTo(hipX - 5, hipY + 4);
  ctx.quadraticCurveTo(hipX - 14 + wind * 0.6, hipY + 34, hipX - 24 + wind * 1.15, -12);
  ctx.lineTo(hipX - 30 + wind * 1.3, -14);
  ctx.quadraticCurveTo(hipX - 20 + wind * 0.7, hipY + 26, hipX - 11, hipY + 1);
  ctx.closePath();
  ctx.fill();

  // 右侧（前侧）开襟前摆
  ctx.fillStyle = COAT;
  ctx.beginPath();
  ctx.moveTo(shoulderX + 4, shoulderY + 12);
  ctx.lineTo(shoulderX + 13, shoulderY + 2);
  ctx.lineTo(hipX + 12, hipY + 2);
  ctx.quadraticCurveTo(hipX + 22 + wind * 0.4, hipY + 32, hipX + 26 + wind * 0.6, -13);
  ctx.lineTo(hipX + 13 + wind * 0.4, -12);
  ctx.quadraticCurveTo(hipX + 12 + wind * 0.25, hipY + 26, hipX + 6, hipY + 4);
  ctx.closePath();
  ctx.fill();

  // 大翻领（左/右）
  ctx.fillStyle = COAT_LIGHT;
  ctx.beginPath();
  ctx.moveTo(shoulderX - 12, shoulderY + 1);
  ctx.lineTo(shoulderX - 2, shoulderY + 15);
  ctx.lineTo(shoulderX - 15, shoulderY + 16);
  ctx.closePath();
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(shoulderX + 13, shoulderY + 1);
  ctx.lineTo(shoulderX + 4, shoulderY + 15);
  ctx.lineTo(shoulderX + 16, shoulderY + 15);
  ctx.closePath();
  ctx.fill();

  // 肩袢 + 风衣纽扣
  ctx.fillStyle = COAT_DARK;
  ctx.fillRect(shoulderX - 13, shoulderY - 1, 8, 3);
  ctx.fillRect(shoulderX + 6, shoulderY - 1, 8, 3);
  ctx.beginPath();
  ctx.arc(hipX + 9, hipY - 10, 1.8, 0, Math.PI * 2);
  ctx.arc(hipX + 9, hipY + 2, 1.8, 0, Math.PI * 2);
  ctx.arc(hipX + 10, hipY + 14, 1.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 7. 头部（冷艳御姐脸 + 暗酒红细长眼 + 香槟金偏分斜刘海与垂落大卷鬓发）
  ctx.save();
  ctx.translate(headX, headY);
  ctx.rotate(pose.headTilt * 0.65);

  // 颈部阴影与瓜子脸
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.moveTo(-9, -6);
  ctx.quadraticCurveTo(-10, 8, 1, 13);
  ctx.quadraticCurveTo(11, 8, 10, -6);
  ctx.arc(0, -6, 10, 0, Math.PI, true);
  ctx.closePath();
  ctx.fill();

  // 冷艳暗酒红御姐眼眸
  ctx.fillStyle = '#FFFFFF';
  ctx.beginPath();
  ctx.ellipse(4.5, 0.5, 4.1, 2.3, -0.06, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = EYE;
  ctx.beginPath();
  ctx.ellipse(5.0, 0.6, 2.4, 2.2, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2B111A';
  ctx.beginPath();
  ctx.arc(5.3, 0.7, 1.1, 0, Math.PI * 2);
  ctx.fill();
  // 瞳孔高光与冷艳上眼线
  ctx.fillStyle = '#FFF5F7';
  ctx.beginPath();
  ctx.arc(4.2, -0.2, 0.85, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#3A2329';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(0.2, -0.8);
  ctx.quadraticCurveTo(4.8, -2.5, 9.2, -0.4);
  ctx.stroke();
  // 淡唇线
  ctx.strokeStyle = pose.expression === 'hurt' ? '#B96B78' : '#CFA0A8';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(1.5, 7.6);
  ctx.quadraticCurveTo(3.5, 8.2, 5.2, 7.5);
  ctx.stroke();

  // 蓬松头顶金发 + 偏分斜刘海 + 两侧长卷鬓发
  ctx.fillStyle = HAIR;
  ctx.beginPath();
  ctx.arc(0, -6, 12.5, Math.PI * 0.9, Math.PI * 2.12);
  ctx.lineTo(13, -1);
  // 斜刘海扫过眉梢
  ctx.quadraticCurveTo(7, -1, 2, -6);
  ctx.quadraticCurveTo(4, 2, 11, 2);
  ctx.quadraticCurveTo(1, 3, -3, -5);
  ctx.quadraticCurveTo(-7, 2, -12, 2);
  ctx.closePath();
  ctx.fill();

  // 脸侧两缕大波浪长鬓发
  ctx.beginPath();
  ctx.moveTo(-10, -5);
  ctx.bezierCurveTo(-15, 10, -14 + wind * 0.3, 24, -7 + wind * 0.5, 34);
  ctx.quadraticCurveTo(-11 + wind * 0.3, 22, -7, 4);
  ctx.closePath();
  ctx.fill();

  // 天使环高光
  ctx.strokeStyle = HAIR_HI;
  ctx.lineWidth = 1.6;
  ctx.globalAlpha = 0.72;
  ctx.beginPath();
  ctx.arc(0, -11, 8.5, Math.PI * 1.15, Math.PI * 1.85);
  ctx.stroke();
  ctx.restore();

  // 8. 前臂（摩卡棕风衣袖 + 袖扣 + 手掌）
  ctx.save();
  ctx.strokeStyle = COAT;
  ctx.lineWidth = 9.5;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(frontArm.sx, frontArm.sy);
  ctx.lineTo(frontArm.ex, frontArm.ey);
  ctx.lineTo(frontArm.hx, frontArm.hy);
  ctx.stroke();
  // 袖口深棕扣饰
  ctx.strokeStyle = COAT_DARK;
  ctx.lineWidth = 2.6;
  ctx.beginPath();
  ctx.moveTo(frontArm.hx - (frontArm.hx - frontArm.ex) * 0.2, frontArm.hy - (frontArm.hy - frontArm.ey) * 0.2);
  ctx.lineTo(frontArm.hx - (frontArm.hx - frontArm.ex) * 0.1, frontArm.hy - (frontArm.hy - frontArm.ey) * 0.1);
  ctx.stroke();
  ctx.fillStyle = SKIN;
  ctx.beginPath();
  ctx.arc(frontArm.hx, frontArm.hy, 4.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  // 9. 影法杖（1 技激活 10s 期间握持在右手，顶端悬浮暗月光核）
  if (hasStaff) {
    ctx.save();
    ctx.translate(frontArm.hx, frontArm.hy);
    const staffAngle =
      f.state === 'attack' ? -0.35 + Math.sin(frame * 0.25) * 0.08 : -0.22 + Math.sin(frame * 0.08) * 0.04;
    ctx.rotate(staffAngle);
    // 墨黑紫边修长杖身
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4.6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 36);
    ctx.lineTo(0, -56);
    ctx.stroke();
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, 30);
    ctx.lineTo(0, -54);
    ctx.stroke();
    // 顶端弯月托环
    ctx.strokeStyle = INK;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -66, 12, Math.PI * 0.18, Math.PI * 1.45);
    ctx.stroke();
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(0, -66, 12, Math.PI * 0.18, Math.PI * 1.45);
    ctx.stroke();
    // 悬浮暗月光核
    const corePulse = 5.5 + Math.sin(frame * 0.22) * 1.4;
    const coreGrad = ctx.createRadialGradient(0, -66, 1, 0, -66, corePulse * 2.4);
    coreGrad.addColorStop(0, '#F5F3FF');
    coreGrad.addColorStop(0.4, PURPLE);
    coreGrad.addColorStop(0.75, 'rgba(124, 58, 237, 0.35)');
    coreGrad.addColorStop(1, 'rgba(20, 18, 27, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, -66, corePulse * 2.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = INK;
    ctx.beginPath();
    ctx.arc(0, -66, corePulse * 0.72, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // 10. 2A 挥斩凝影长剑与墨黑紫边斩弧
  if (f.state === 'attack' && f.currentSkill === 'atk2' && f.stateFrame >= 4 && f.stateFrame <= 15) {
    const t = (f.stateFrame - 4) / 11;
    ctx.save();
    ctx.globalAlpha = 1 - t * 0.65;
    ctx.strokeStyle = INK;
    ctx.lineWidth = 14 * (1 - t * 0.45);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(14, -72, 58, -1.25 + t * 0.5, 0.65 + t * 0.45);
    ctx.stroke();
    ctx.strokeStyle = PURPLE;
    ctx.lineWidth = 4 * (1 - t * 0.4);
    ctx.beginPath();
    ctx.arc(14, -72, 62, -1.2 + t * 0.5, 0.7 + t * 0.45);
    ctx.stroke();
    ctx.restore();
  }

  // 11. 格挡：凝聚多层弧形墨黑紫纹黑影屏障
  if (f.state === 'guard') {
    const isPerfect = f.guardHoldFrames <= PERFECT_GUARD_FRAMES;
    ctx.save();
    ctx.translate(36, -68);
    // 暗影屏障主体
    const shieldGrad = ctx.createRadialGradient(-10, 0, 8, 6, 0, 56);
    shieldGrad.addColorStop(0, 'rgba(20, 18, 27, 0.12)');
    shieldGrad.addColorStop(0.65, 'rgba(20, 18, 27, 0.72)');
    shieldGrad.addColorStop(1, isPerfect ? 'rgba(253, 224, 71, 0.92)' : 'rgba(157, 107, 240, 0.88)');
    ctx.fillStyle = shieldGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 54, 0, -Math.PI * 0.52, Math.PI * 0.52);
    ctx.closePath();
    ctx.fill();
    // 外沿暗紫/完挡金光护边
    ctx.strokeStyle = isPerfect ? '#FDE047' : PURPLE;
    ctx.lineWidth = isPerfect ? 4.5 : 3.2;
    ctx.beginPath();
    ctx.ellipse(0, 0, 22, 54, 0, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    // 内层旋转暗纹弧
    ctx.strokeStyle = VIOLET;
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.ellipse(-4, 0, 14, 42, 0, -Math.PI * 0.42 + Math.sin(frame * 0.25) * 0.1, Math.PI * 0.42);
    ctx.stroke();
    ctx.restore();
  }

  ctx.restore();
}

export function drawProceduralFighter(
  ctx: CanvasRenderingContext2D,
  f: Fighter,
  state: GameState,
): void {
  if (f.config.visualStyle === 'yunxiang') {
    drawYunxiangFatCat(ctx, f, state);
    return;
  }
  if (f.config.visualStyle === 'weiyue') {
    drawWeiyueFighter(ctx, f, state);
    return;
  }
  const frame = state.frame;
  const pal = getPalette(f);
  const pose = computePose(f, state);
  const blinkAlpha = f.invincibleFrames > 0 && frame % 6 < 3 ? 0.45 : 1;

  ctx.save();
  ctx.globalAlpha = blinkAlpha;
  ctx.translate(f.x, f.y - f.z);
  ctx.scale(f.facing, 1);

  // 完挡反击金光 / 黄保 / 霸体底环
  if (f.perfectGuardWindowFrames > 0) {
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(0, -72, 54 + Math.sin(frame * 0.8) * 3, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.yellowProtected) {
    ctx.strokeStyle = '#FACC15';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.ellipse(0, -68, 42, 66, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  if (f.superArmorFrames > 0) {
    ctx.strokeStyle = '#FB923C';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.ellipse(0, -68, 46, 70, 0, 0, Math.PI * 2);
    ctx.stroke();
  }

  // 髋部基准点 (脚底在 y = 0)
  const hipX = pose.rootX;
  const hipY = (pal.isBeisheng ? -69 : -66) + pose.rootY;
  const thighLen = pal.isBeisheng ? 35 : 33;
  const shinLen = pal.isBeisheng ? 35 : 33;
  const upperArmLen = 23;
  const foreArmLen = 22;

  // 计算双腿关节点
  const backKneeX = hipX - 4 + Math.sin(pose.backHip) * thighLen;
  const backKneeY = hipY + Math.cos(pose.backHip) * thighLen;
  const backFootX = backKneeX + Math.sin(pose.backHip - pose.backKnee) * shinLen;
  const backFootY = backKneeY + Math.cos(pose.backHip - pose.backKnee) * shinLen;

  const frontKneeX = hipX + 4 + Math.sin(pose.frontHip) * thighLen;
  const frontKneeY = hipY + Math.cos(pose.frontHip) * thighLen;
  const frontFootX = frontKneeX + Math.sin(pose.frontHip - pose.frontKnee) * shinLen;
  const frontFootY = frontKneeY + Math.cos(pose.frontHip - pose.frontKnee) * shinLen;

  // 计算肩部基准点（随躯干倾角旋转）
  const shoulderX = hipX + Math.sin(pose.bodyLean) * 40;
  const shoulderY = hipY - Math.cos(pose.bodyLean) * 40;

  // 后臂（左臂）关节点
  const backShX = shoulderX + 4;
  const backShY = shoulderY + 2;
  const backElbX = backShX + Math.sin(pose.backShoulder) * upperArmLen;
  const backElbY = backShY + Math.cos(pose.backShoulder) * upperArmLen;
  const backHandX = backElbX + Math.sin(pose.backShoulder + pose.backElbow) * foreArmLen;
  const backHandY = backElbY + Math.cos(pose.backShoulder + pose.backElbow) * foreArmLen;

  // 前臂（右臂，持瓶手）关节点
  const frontShX = shoulderX - 5;
  const frontShY = shoulderY + 2;
  const frontElbX = frontShX + Math.sin(pose.frontShoulder) * upperArmLen;
  const frontElbY = frontShY + Math.cos(pose.frontShoulder) * upperArmLen;
  const frontHandX = frontElbX + Math.sin(pose.frontShoulder + pose.frontElbow) * foreArmLen;
  const frontHandY = frontElbY + Math.cos(pose.frontShoulder + pose.frontElbow) * foreArmLen;

  // 1. 先画后臂（左臂）
  drawLimbSegment(ctx, backShX, backShY, backElbX, backElbY, 10, pal.blazerDark);
  drawLimbSegment(ctx, backElbX, backElbY, backHandX, backHandY, 9, pal.blazerDark);
  ctx.fillStyle = pal.skinShade;
  ctx.beginPath();
  ctx.arc(backHandX, backHandY, 4.5, 0, Math.PI * 2);
  ctx.fill();

  // 2. 画后腿（左腿：恬溪为白皙大腿 + 深黑过膝长筒袜；辰为白皙大腿 + 深蓝黑金边长靴；猫猫为白皙大腿 + 米白中筒袜）
  if (pal.isTianxi || pal.isChen) {
    drawLimbSegment(ctx, hipX - 4, hipY, backKneeX, backKneeY, 10.5, pal.skinShade);
    drawLimbSegment(ctx, backKneeX, backKneeY, backFootX, backFootY, 9, pal.pantsDark);
    if (pal.isChen) {
      // 长靴顶部金边与暗红小绑带
      ctx.fillStyle = '#D4AF37';
      ctx.fillRect(backKneeX - 4.5, backKneeY - 1, 9, 2.4);
      ctx.fillStyle = pal.tie;
      ctx.fillRect(backKneeX - 4.5, backKneeY + 2, 9, 1.8);
    } else if (pal.isTianxi) {
      // 过膝黑长筒袜袜口微亮边
      ctx.fillStyle = '#312E42';
      ctx.fillRect(backKneeX - 4.5, backKneeY - 2, 9, 2.2);
    }
  } else if (pal.isMaomao) {
    // 朝凪猫猫：白皙大腿 + 半截小腿肌肤 + 米白中筒袜
    const sockX = lerp(backKneeX, backFootX, 0.42);
    const sockY = lerp(backKneeY, backFootY, 0.42);
    drawLimbSegment(ctx, hipX - 4, hipY, backKneeX, backKneeY, 10, pal.skinShade);
    drawLimbSegment(ctx, backKneeX, backKneeY, sockX, sockY, 8.6, pal.skinShade);
    drawLimbSegment(ctx, sockX, sockY, backFootX, backFootY, 8.8, pal.pantsDark);
  } else if (pal.isHuihuiku) {
    // 绘绘骷后腿：白皙大腿 + 深棕系带短靴（靴口点缀翠绿嫩叶）
    const bootX = lerp(backKneeX, backFootX, 0.56);
    const bootY = lerp(backKneeY, backFootY, 0.56);
    drawLimbSegment(ctx, hipX - 4, hipY, backKneeX, backKneeY, 10, pal.skinShade);
    drawLimbSegment(ctx, backKneeX, backKneeY, bootX, bootY, 8.4, pal.skinShade);
    drawLimbSegment(ctx, bootX, bootY, backFootX, backFootY, 9.4, pal.pantsDark);
    ctx.fillStyle = '#A3D977';
    ctx.beginPath();
    ctx.ellipse(bootX - 3, bootY - 1.5, 3.2, 1.6, -0.5, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.isGumi) {
    // 晓月鴣糸后腿：白皙大腿 + 深灰过膝丝袜 + 白黑系带短靴
    const sockTopX = lerp(hipX - 4, backKneeX, 0.62);
    const sockTopY = lerp(hipY, backKneeY, 0.62);
    const bootX = lerp(backKneeX, backFootX, 0.62);
    const bootY = lerp(backKneeY, backFootY, 0.62);
    drawLimbSegment(ctx, hipX - 4, hipY, sockTopX, sockTopY, 10, pal.skinShade);
    drawLimbSegment(ctx, sockTopX, sockTopY, bootX, bootY, 9.0, pal.pantsDark);
    drawLimbSegment(ctx, bootX, bootY, backFootX, backFootY, 9.6, '#CBD5E1');
  } else {
    drawLimbSegment(ctx, hipX - 4, hipY, backKneeX, backKneeY, pal.isBeisheng ? 10.5 : 12, pal.pantsDark);
    drawLimbSegment(ctx, backKneeX, backKneeY, backFootX, backFootY, pal.isBeisheng ? 8.6 : 10, pal.pantsDark);
  }
  // 后脚光泽乐福鞋 / 玛丽珍皮鞋
  ctx.fillStyle = pal.shoe;
  ctx.beginPath();
  ctx.ellipse(backFootX + 3, backFootY + 1, pal.isBeisheng ? 10 : 8.5, pal.isBeisheng ? 3.8 : 4.2, 0, 0, Math.PI * 2);
  ctx.fill();

  // 3. 画前腿（右腿）
  if (pal.isTianxi || pal.isChen) {
    drawLimbSegment(ctx, hipX + 4, hipY, frontKneeX, frontKneeY, 11, pal.skin);
    drawLimbSegment(ctx, frontKneeX, frontKneeY, frontFootX, frontFootY, 9.5, pal.pants);
    if (pal.isChen) {
      ctx.fillStyle = '#EAB308';
      ctx.fillRect(frontKneeX - 5, frontKneeY - 1, 10, 2.6);
      ctx.fillStyle = pal.tie;
      ctx.fillRect(frontKneeX - 5, frontKneeY + 2.2, 10, 2);
    } else if (pal.isTianxi) {
      ctx.fillStyle = '#38344B';
      ctx.fillRect(frontKneeX - 4.8, frontKneeY - 2, 9.6, 2.2);
    }
  } else if (pal.isMaomao) {
    // 朝凪猫猫前腿：白皙大腿 + 米白中筒袜（带袜口罗纹线）
    const sockX = lerp(frontKneeX, frontFootX, 0.42);
    const sockY = lerp(frontKneeY, frontFootY, 0.42);
    drawLimbSegment(ctx, hipX + 4, hipY, frontKneeX, frontKneeY, 10.5, pal.skin);
    drawLimbSegment(ctx, frontKneeX, frontKneeY, sockX, sockY, 9.0, pal.skin);
    drawLimbSegment(ctx, sockX, sockY, frontFootX, frontFootY, 9.2, pal.pants);
    ctx.fillStyle = pal.maomaoDomain ? '#38BDF8' : '#E5DDD0';
    ctx.fillRect(sockX - 4.6, sockY - 1, 9.2, 2.2);
  } else if (pal.isHuihuiku) {
    // 绘绘骷前腿：白皙大腿 + 右腿双皮环 + 深棕系带短靴（靴口嫩叶与金扣）
    const bootX = lerp(frontKneeX, frontFootX, 0.56);
    const bootY = lerp(frontKneeY, frontFootY, 0.56);
    drawLimbSegment(ctx, hipX + 4, hipY, frontKneeX, frontKneeY, 10.5, pal.skin);
    drawLimbSegment(ctx, frontKneeX, frontKneeY, bootX, bootY, 8.8, pal.skin);
    drawLimbSegment(ctx, bootX, bootY, frontFootX, frontFootY, 9.8, pal.pants);
    // 右大腿双皮环（还原立绘）
    const thX = lerp(hipX + 4, frontKneeX, 0.52);
    const thY = lerp(hipY, frontKneeY, 0.52);
    ctx.fillStyle = '#4A3222';
    ctx.fillRect(thX - 5.2, thY - 3.5, 10.4, 2.2);
    ctx.fillRect(thX - 5.0, thY + 0.5, 10.0, 2.2);
    // 靴口嫩绿小叶与金扣
    ctx.fillStyle = '#E5C158';
    ctx.fillRect(bootX - 4.5, bootY + 2, 9.0, 1.6);
    ctx.fillStyle = '#A3D977';
    ctx.beginPath();
    ctx.ellipse(bootX - 4.2, bootY - 1.5, 3.6, 1.8, -0.6, 0, Math.PI * 2);
    ctx.ellipse(bootX + 4.2, bootY - 1.5, 3.6, 1.8, 0.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (pal.isGumi) {
    // 晓月鴣糸前腿：白皙大腿 + 单黑皮环 + 深灰过膝丝袜 + 白黑系带机能短靴
    const sockTopX = lerp(hipX + 4, frontKneeX, 0.62);
    const sockTopY = lerp(hipY, frontKneeY, 0.62);
    const bootX = lerp(frontKneeX, frontFootX, 0.62);
    const bootY = lerp(frontKneeY, frontFootY, 0.62);
    drawLimbSegment(ctx, hipX + 4, hipY, sockTopX, sockTopY, 10.5, pal.skin);
    drawLimbSegment(ctx, sockTopX, sockTopY, bootX, bootY, 9.4, pal.pants);
    drawLimbSegment(ctx, bootX, bootY, frontFootX, frontFootY, 10.0, '#E6E8F0');
    // 大腿黑皮环（还原立绘左腿）
    const garterX = lerp(hipX + 4, sockTopX, 0.55);
    const garterY = lerp(hipY, sockTopY, 0.55);
    ctx.fillStyle = '#262330';
    ctx.fillRect(garterX - 5.2, garterY - 1.5, 10.4, 2.4);
    // 过膝袜口银扣与短靴黑鞋带
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(sockTopX - 4.6, sockTopY - 1.2, 9.2, 1.6);
    ctx.fillStyle = '#262330';
    ctx.fillRect(bootX - 4.2, bootY + 2, 8.4, 1.8);
    ctx.fillRect(bootX - 4.0, bootY + 6, 8.0, 1.8);
  } else {
    drawLimbSegment(ctx, hipX + 4, hipY, frontKneeX, frontKneeY, pal.isBeisheng ? 11 : 12.5, pal.pants);
    drawLimbSegment(ctx, frontKneeX, frontKneeY, frontFootX, frontFootY, pal.isBeisheng ? 9 : 10.5, pal.pants);
    if (pal.isBeisheng) {
      // 西裤中缝折痕 + 裤脚收口
      ctx.strokeStyle = pal.pantsDark;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(hipX + 4, hipY + 3);
      ctx.lineTo(frontKneeX, frontKneeY);
      ctx.lineTo(frontFootX, frontFootY - 2);
      ctx.stroke();
      ctx.fillStyle = pal.pantsDark;
      ctx.beginPath();
      ctx.arc(frontFootX, frontFootY - 1, 4.8, 0, Math.PI * 2);
      ctx.fill();
    }
    if (pal.isMiya) {
      // 右大腿战术枪套 + 未拔枪时露出的卡其色 M45A1 握把
      const thighMidX = (hipX + 4 + frontKneeX) * 0.5;
      const thighMidY = (hipY + frontKneeY) * 0.5;
      ctx.fillStyle = '#14161B';
      ctx.fillRect(thighMidX - 6.5, thighMidY - 2, 13, 3.5);
      ctx.beginPath();
      ctx.roundRect(thighMidX - 3.5, thighMidY - 5, 7, 13, 2);
      ctx.fill();
      if (!pose.pistolVisible) {
        ctx.fillStyle = '#C2A679';
        ctx.fillRect(thighMidX - 2.5, thighMidY - 9, 5.5, 5);
      }
      // 战术护膝
      ctx.fillStyle = '#2E313B';
      ctx.beginPath();
      ctx.arc(frontKneeX + 1, frontKneeY, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // 前脚光泽乐福鞋 + 鞋面反光亮线
  ctx.fillStyle = pal.shoe;
  ctx.beginPath();
  ctx.ellipse(frontFootX + 3.5, frontFootY + 1, pal.isBeisheng ? 10.5 : 9, pal.isBeisheng ? 4 : 4.4, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(226, 232, 240, 0.42)';
  ctx.lineWidth = 1.2;
  ctx.beginPath();
  ctx.moveTo(frontFootX + 1, frontFootY - 0.5);
  ctx.lineTo(frontFootX + 7, frontFootY - 0.5);
  ctx.stroke();

  // 4. 画躯干西装 + 头部（恬溪的及腰长发垫在西装背后，避免遮挡前胸）
  ctx.save();
  ctx.translate(hipX, hipY);
  ctx.rotate(pose.bodyLean);
  if (pal.isTianxi) {
    ctx.save();
    ctx.translate(0, -45);
    ctx.rotate(pose.headTilt * 0.55);
    drawTianxiBackHair(ctx, pal, frame);
    ctx.restore();
  } else if (pal.isHuihuiku) {
    ctx.save();
    ctx.translate(0, -45);
    ctx.rotate(pose.headTilt * 0.55);
    drawHuihuikuBackHair(ctx, pal, frame);
    ctx.restore();
  } else if (pal.isGumi) {
    ctx.save();
    ctx.translate(0, -45);
    ctx.rotate(pose.headTilt * 0.55);
    drawGumiBackHair(ctx, pal, frame);
    ctx.restore();
  }
  let miyaCloakFlare = 0;
  if (pal.isMiya) {
    const idleWave = Math.sin(frame * 0.1) * 0.14;
    if (f.dashFrames > 0) {
      miyaCloakFlare = 1.15;
    } else if (f.state === 'attack' && f.currentSkill) {
      if (f.currentSkill === 'skill1') miyaCloakFlare = 0.95;
      else if (f.currentSkill === 'skill2') miyaCloakFlare = f.parryActiveFrames > 0 ? 0.25 + idleWave * 0.5 : -0.15;
      else if (f.currentSkill === 'skill3' && f.lastSkill3WasShot) miyaCloakFlare = Math.max(0.2, 0.9 - f.stateFrame * 0.08);
      else if (f.currentSkill === 'atk3' && f.stance === 'reverse') miyaCloakFlare = 0.72 + Math.sin(f.stateFrame * 1.1) * 0.35;
      else if (f.currentSkill === 'atk4' && f.stance === 'forward') miyaCloakFlare = 0.85 + Math.sin(f.stateFrame * 0.7) * 0.35;
      else miyaCloakFlare = 0.65 + idleWave;
    } else if (f.state === 'move') {
      miyaCloakFlare = 0.52 + Math.sin(frame * 0.24) * 0.18;
    } else if (f.z > 2) {
      miyaCloakFlare = 0.78 + idleWave;
    } else {
      miyaCloakFlare = 0.16 + idleWave;
    }
  }
  drawTorsoBlazer(ctx, pal, Boolean(pose.katanaVisible), miyaCloakFlare);
  ctx.translate(0, -45);
  ctx.rotate(pose.headTilt);
  if (pal.isBeisheng) ctx.scale(0.94, 0.94); // 头身比更修长
  let maomaoMouthMode: 'none' | 'spit' | 'puff' = 'none';
  if (pal.isMaomao && f.state === 'attack' && f.currentSkill) {
    const sf = f.stateFrame;
    const sk = f.currentSkill;
    if (sk === 'atk4' || (sk === 'atk5' && sf < 9)) {
      maomaoMouthMode = 'puff';
    } else if (
      (sk === 'atk1' && sf >= 4 && sf <= 11) ||
      (sk === 'atk2' && sf >= 4 && sf <= 16) ||
      (sk === 'atk3' && sf >= 7 && sf <= 16) ||
      (sk === 'atk5' && sf >= 9 && sf <= 19) ||
      (sk === 'airAtk' && sf >= 5 && sf <= 12)
    ) {
      maomaoMouthMode = 'spit';
    }
  }
  drawAnimeHead(ctx, pal, pose.expression, frame, maomaoMouthMode);
  ctx.restore();

  // 5. 若奶瓶处于砸地/倒卧地面状态，先画地面巨型奶瓶
  if (pose.bottleVisible && pose.bottleGrounded) {
    ctx.save();
    ctx.translate(pose.bottleGroundX ?? 54, pose.bottleGroundY ?? -40);
    ctx.rotate(pose.bottleAngleOffset);
    drawComicMilkBottle(ctx, pose.bottleScale);
    ctx.restore();
  }

  // 晓月鴣糸：释放 4A / 技能 1 / 技能 3 时重剑顿插在身侧地面
  if (pose.greatswordVisible && pose.greatswordGrounded) {
    ctx.save();
    ctx.translate(pose.greatswordGroundX ?? -18, (pose.greatswordGroundY ?? -2) - 88);
    ctx.rotate(pose.greatswordAngleOffset ?? -0.08);
    drawGumiGreatsword(ctx, frame, f.domainFrames > 0);
    ctx.restore();
  }

  // 6. 画前臂（右臂）+ 手中握持的武器（辰为和风宽袖+靛蓝袖口；绘绘骷为裸露手臂缠绕鲜活棕色树藤+翠绿嫩叶）
  drawLimbSegment(
    ctx,
    frontShX,
    frontShY,
    frontElbX,
    frontElbY,
    pal.isChen ? 12.5 : pal.isHuihuiku ? 9.4 : 10.5,
    pal.isHuihuiku ? pal.skin : pal.blazer,
  );
  drawLimbSegment(
    ctx,
    frontElbX,
    frontElbY,
    frontHandX,
    frontHandY,
    pal.isChen ? 13 : pal.isHuihuiku ? 8.6 : 9.5,
    pal.isHuihuiku ? pal.skin : pal.blazer,
  );
  if (pal.isHuihuiku) {
    drawHuihuikuLivingWoodArm(
      ctx,
      f,
      frame,
      frontShX,
      frontShY,
      frontElbX,
      frontElbY,
      frontHandX,
      frontHandY,
    );
  } else if (pal.isChen) {
    const cuffAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX, frontHandY);
    ctx.rotate(cuffAngle);
    ctx.fillStyle = pal.piping;
    ctx.fillRect(-5, -7.5, 4.5, 15);
    ctx.fillStyle = '#F4B6C2';
    ctx.beginPath();
    ctx.arc(-9, -2, 2.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  } else if (pal.isMaomao) {
    // 朝凪猫猫：米白罗纹袖口 + 上臂米白猫爪贴布（还原立绘左袖标志特征）
    const cuffAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX, frontHandY);
    ctx.rotate(cuffAngle);
    ctx.fillStyle = '#F5EFE2';
    ctx.fillRect(-5.2, -5.2, 3.8, 10.4);
    ctx.restore();

    const pawX = lerp(frontShX, frontElbX, 0.45);
    const pawY = lerp(frontShY, frontElbY, 0.45);
    ctx.fillStyle = '#FAF5E8';
    ctx.strokeStyle = pal.maomaoDomain ? '#F472B6' : '#C99B3B';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.ellipse(pawX, pawY + 1, 3.2, 2.4, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    for (const [ox, oy] of [
      [-2.3, -1.8],
      [0, -2.6],
      [2.3, -1.8],
    ]) {
      ctx.beginPath();
      ctx.arc(pawX + ox, pawY + oy, 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pal.isBeisheng || pal.isTianxi) {
    // 校服西装精致白衬衫袖口微露 + 银色袖扣
    const cuffAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX, frontHandY);
    ctx.rotate(cuffAngle);
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(-3.8, -4.6, 2.4, 9.2);
    ctx.fillStyle = '#CBD5E1';
    ctx.beginPath();
    ctx.arc(-6.5, 2.6, 1.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (pose.bottleVisible && !pose.bottleGrounded) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 2, frontHandY);
    ctx.rotate(forearmAngle + Math.PI / 2 + pose.bottleAngleOffset);
    drawComicMilkBottle(ctx, pose.bottleScale);
    ctx.restore();
  }

  if (pose.swordVisible) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 2, frontHandY);
    ctx.rotate(forearmAngle + Math.PI / 2 + (pose.swordAngleOffset ?? 0));
    drawNoteSword(ctx, frame);
    ctx.restore();
  }

  if (pose.katanaVisible) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 2, frontHandY);
    ctx.rotate(forearmAngle + Math.PI / 2 + (pose.katanaAngleOffset ?? 0));
    drawChenKatana(ctx);
    ctx.restore();
  }

  if (pose.daggerVisible) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 1, frontHandY);
    ctx.rotate(forearmAngle + (pose.daggerAngleOffset ?? 0));
    drawMiyaDagger(ctx, Boolean(pose.daggerReverseGrip), Math.floor(f.bonusEnergy));
    ctx.restore();
  }

  if (pose.pistolVisible) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 2, frontHandY);
    ctx.rotate(forearmAngle + (pose.pistolAngleOffset ?? 0));
    drawMiyaPistol(ctx);
    ctx.restore();
  }

  if (pose.greatswordVisible && !pose.greatswordGrounded) {
    const forearmAngle = Math.atan2(frontHandY - frontElbY, frontHandX - frontElbX);
    ctx.save();
    ctx.translate(frontHandX + 1, frontHandY);
    ctx.rotate(forearmAngle - Math.PI / 2 + (pose.greatswordAngleOffset ?? 0.62));
    drawGumiGreatsword(ctx, frame, f.domainFrames > 0);
    ctx.restore();
  }

  // 握武器右手掌（未夜佩戴黑色战术手套）
  ctx.fillStyle = pal.isMiya ? '#1B1D24' : pal.skin;
  ctx.beginPath();
  ctx.arc(frontHandX, frontHandY, 4.8, 0, Math.PI * 2);
  ctx.fill();

  // 7. 角色专属扁平技能与格挡特效
  drawBeishengCombatVfx(ctx, f, frame);
  drawTianxiCombatVfx(ctx, f, frame);
  drawChenCombatVfx(ctx, f, frame);
  drawMiyaCombatVfx(ctx, f, frame);
  drawMaomaoCombatVfx(ctx, f, frame);
  drawHuihuikuCombatVfx(ctx, f, frame);
  drawGumiCombatVfx(ctx, f, frame);

  // 非正式测试角色攻击弧光
  if (!pal.isBeisheng && !pal.isTianxi && !pal.isChen && !pal.isMiya && !pal.isMaomao && !pal.isHuihuiku && !pal.isGumi && f.state === 'attack' && f.currentSkill) {
    const move = getFighterMove(f, f.currentSkill);
    if (f.stateFrame >= move.activeStart - 1 && f.stateFrame <= move.activeEnd + 2) {
      ctx.strokeStyle = f.config.accentColor;
      ctx.lineWidth = f.currentSkill === 'skill3' ? 14 : 7;
      ctx.beginPath();
      ctx.arc(28, -72, f.currentSkill === 'skill3' ? 92 : 58, -Math.PI * 0.45, Math.PI * 0.35);
      ctx.stroke();
    }
  }

  ctx.restore();

  // 奶渍减速状态环（潮流漫画水花）
  const hasSoak = f.buffs.some((b) => b.id === 'milk_soak' && b.stacks > 0);
  if (hasSoak) {
    ctx.save();
    ctx.translate(f.x, f.y - f.z - 64);
    ctx.strokeStyle = '#38BDF8';
    ctx.fillStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    for (let i = 0; i < 4; i++) {
      const a = frame * 0.08 + (i * Math.PI) / 2;
      const dx = Math.cos(a) * 34;
      const dy = Math.sin(a) * 16;
      ctx.beginPath();
      ctx.arc(dx, dy, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }
    ctx.restore();
  }

  // 头顶 1P / 2P 标识
  ctx.save();
  ctx.fillStyle = f.id === 0 ? '#38bdf8' : '#fb7185';
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.textAlign = 'center';
  const badge =
    f.counter3AWindowFrames > 0
      ? `${f.id === 0 ? '1P' : '2P'} [反击→3A!]`
      : f.parryActiveFrames > 0
        ? `${f.id === 0 ? '1P' : '2P'} [招架中]`
        : f.perfectGuardWindowFrames > 0
        ? `${f.id === 0 ? '1P' : '2P'} [完挡→${f.config.perfectGuardComboStep}A]`
        : f.domainFrames > 0
          ? `${f.id === 0 ? '1P' : '2P'} [领域]`
          : f.weakenedFrames > 0
            ? `${f.id === 0 ? '1P' : '2P'} [失爪虚弱]`
            : f.state === 'guardBreak'
              ? `${f.id === 0 ? '1P' : '2P'} [破防!]`
              : f.id === 0
                ? '1P'
                : '2P';
  ctx.fillText(badge, f.x, f.y - f.z - 156);
  ctx.restore();
}
