import type { BeijingDateParts } from './timeEngine';
import type { Lang } from './i18n';

export type StageId =
  | 'starlight' // Dec 6-10 (and earlier)
  | 'awakening' // Dec 11-15
  | 'wishes' // Dec 16-20
  | 'almost' // Dec 21-23
  | 'eve' // Dec 24
  | 'miracle'; // Dec 25

export interface GrowthStageInfo {
  id: StageId;
  rangeZh: string;
  rangeEn: string;
  nameZh: string;
  nameEn: string;
  descZh: string;
  descEn: string;
}

export interface DailyGrowthState {
  stage: GrowthStageInfo;
  stageIndex: number; // 0..5
  dayProgress: number; // 0..1 across Dec 6..25
  dateSeed: number; // deterministic integer seed for this calendar day
  lightDensity: number; // 0.42 .. 1.0
  baubleRatio: number; // 0.35 .. 1.0
  snowflakeOrnamentRatio: number; // 0.25 .. 1.0
  giftCount: number; // 2 .. 10
  spiralIntensity: number; // 0.65 .. 1.25
  stardustOpacity: number; // 0.65 .. 1.15
  auroraAmbient: number; // 0.08 .. 0.85
  starGlowBoost: number; // 0.85 .. 1.35
  snowBounceGlow: number; // 0.55 .. 1.15
  ambientSnowSpeed: number; // 0.85 .. 1.2
}

export const GROWTH_STAGES: GrowthStageInfo[] = [
  {
    id: 'starlight',
    rangeZh: '12月6日—10日',
    rangeEn: 'Dec 6 – 10',
    nameZh: '星光初现',
    nameEn: 'First Starlight',
    descZh: '松枝披雪，第一缕金色螺旋与初生星灯点亮冬夜。',
    descEn: 'Frosted boughs awaken with the first golden spiral and warm starlight.'
  },
  {
    id: 'awakening',
    rangeZh: '12月11日—15日',
    rangeEn: 'Dec 11 – 15',
    nameZh: '冬日苏醒',
    nameEn: 'Winter Awakening',
    descZh: '绯红与香槟金玻璃球挂满枝头，水晶雪花悄然凝结。',
    descEn: 'Crimson and champagne glass baubles emerge alongside crystalline snowflakes.'
  },
  {
    id: 'wishes',
    rangeZh: '12月16日—20日',
    rangeEn: 'Dec 16 – 20',
    nameZh: '愿望汇聚',
    nameEn: 'Gathering Wishes',
    descZh: '双重光带流转升腾，松树下开始汇聚系着丝带的冬夜礼盒。',
    descEn: 'Twin light ribbons swirl upward as ribboned gift boxes gather beneath the pines.'
  },
  {
    id: 'almost',
    rangeZh: '12月21日—23日',
    rangeEn: 'Dec 21 – 23',
    nameZh: '奇迹将至',
    nameEn: 'Almost Magic',
    descZh: '漫天星尘愈加丰盈，天际浮现微弱极光，节日气氛日渐浓郁。',
    descEn: 'Lush stardust shimmers brightly while faint aurora whispers along the horizon.'
  },
  {
    id: 'eve',
    rangeZh: '12月24日',
    rangeEn: 'Dec 24',
    nameZh: '平安夜',
    nameEn: 'Christmas Eve',
    descZh: '万千灯火暖耀雪原，极光轻舞，静待零点钟声响起。',
    descEn: 'Every bough glows in warm splendor beneath dancing northern lights awaiting midnight.'
  },
  {
    id: 'miracle',
    rangeZh: '12月25日',
    rangeEn: 'Dec 25',
    nameZh: '圣诞奇迹',
    nameEn: 'Christmas Miracle',
    descZh: '极光、流星、烟花与钟声齐鸣，完整的圣诞奇迹为你盛放。',
    descEn: 'Aurora, meteors, fireworks, and bells unite in the full Christmas celebration.'
  }
];

/**
 * Deterministic hash from YYYY-MM-DD string.
 */
export function hashString(input: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * Deterministic Mulberry32 PRNG so every visitor on the same calendar date sees the same decoration state.
 */
export function createSeededRandom(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function computeDailyGrowth(beijing: BeijingDateParts): DailyGrowthState {
  const { month, day, dateSeedKey } = beijing;
  const dateSeed = hashString(dateSeedKey);

  // Determine stage index
  let stageIndex = 0;
  let dayProgress = 0.08;

  if (month === 12) {
    if (day <= 10) {
      stageIndex = 0;
      dayProgress = Math.max(0.05, Math.min(0.26, (day - 5) / 20));
    } else if (day <= 15) {
      stageIndex = 1;
      dayProgress = 0.28 + ((day - 10) / 5) * 0.2;
    } else if (day <= 20) {
      stageIndex = 2;
      dayProgress = 0.5 + ((day - 15) / 5) * 0.2;
    } else if (day <= 23) {
      stageIndex = 3;
      dayProgress = 0.72 + ((day - 20) / 3) * 0.14;
    } else if (day === 24) {
      stageIndex = 4;
      dayProgress = 0.92;
    } else if (day === 25) {
      stageIndex = 5;
      dayProgress = 1.0;
    } else {
      // Dec 26-31: serene post-holiday quiet winter starlight (next year countdown cycle)
      stageIndex = 0;
      dayProgress = 0.12;
    }
  } else {
    // Jan-Nov: poetic early winter starlight aesthetic (still rich and artistic)
    stageIndex = 0;
    dayProgress = 0.12;
  }

  const stage = GROWTH_STAGES[stageIndex];

  // Smoothly interpolate visual richness so even Day 1 (Dec 6) looks like a gallery-grade digital artwork,
  // while Dec 24-25 bloom into breathtaking fullness.
  const p = dayProgress;
  const giftCount = stageIndex === 0 ? 3 : stageIndex === 1 ? 5 : stageIndex === 2 ? 7 : stageIndex === 3 ? 8 : 10;

  return {
    stage,
    stageIndex,
    dayProgress: p,
    dateSeed,
    lightDensity: 0.48 + p * 0.52,
    baubleRatio: 0.36 + p * 0.64,
    snowflakeOrnamentRatio: 0.28 + p * 0.72,
    giftCount,
    spiralIntensity: 0.74 + p * 0.52,
    stardustOpacity: 0.72 + p * 0.4,
    auroraAmbient:
      stageIndex <= 1 ? 0.06 : stageIndex === 2 ? 0.14 : stageIndex === 3 ? 0.28 : stageIndex === 4 ? 0.55 : 0.88,
    starGlowBoost: 0.88 + p * 0.45,
    snowBounceGlow: 0.65 + p * 0.5,
    ambientSnowSpeed: 0.9 + p * 0.25
  };
}

export function getStageLabel(stage: GrowthStageInfo, lang: Lang): string {
  return lang === 'zh' ? stage.nameZh : stage.nameEn;
}
