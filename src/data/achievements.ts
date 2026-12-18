import type { FishingRodId, GiftId, PlayerMood } from '../types/game';

export interface FishingRodDef {
  id: Exclude<FishingRodId, 'none'>;
  name: string;
  price: number;
  currency: 'coins' | 'gems';
  description: string;
  catchBonus: number;
  color: string;
  accent: string;
}

export interface FishSpeciesDef {
  id: string;
  name: string;
  sellCoins: number;
  sellGems: number;
  xp: number;
  rarity: string;
  color: string;
}

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  xpReward: number;
  coinReward: number;
  gemReward: number;
  targetCount?: number;
  progressType?: 'fish_total';
}

export interface GiftDef {
  id: GiftId;
  name: string;
  emoji: string;
  priceCoins: number;
  description: string;
}

export const GIFT_CATALOG: GiftDef[] = [
  {
    id: 'rose',
    name: 'وردة',
    emoji: '🌹',
    priceCoins: 15,
    description: 'وردة حمراء أنيقة لصديقك.',
  },
  {
    id: 'heart',
    name: 'قلب',
    emoji: '❤️',
    priceCoins: 25,
    description: 'قلب دافئ تعبيراً عن المحبة.',
  },
  {
    id: 'chocolate',
    name: 'شوكولاتة',
    emoji: '🍫',
    priceCoins: 20,
    description: 'علبة شوكولاتة فاخرة تبهج أي صديق.',
  },
  {
    id: 'gift_box',
    name: 'هدية',
    emoji: '🎁',
    priceCoins: 40,
    description: 'صندوق هدية مفاجآت مميز.',
  },
];

export interface MoodDef {
  id: Exclude<PlayerMood, 'none'>;
  label: string;
  emoji: string;
}

export const MOOD_CATALOG: MoodDef[] = [
  { id: 'happy', label: 'مبسوط', emoji: '😄' },
  { id: 'sad', label: 'زعلان', emoji: '😢' },
  { id: 'sleeping', label: 'نايم', emoji: '😴' },
  { id: 'busy', label: 'مشغول', emoji: '⛔' },
  { id: 'in_love', label: 'بحب', emoji: '😍' },
  { id: 'hungry', label: 'جعان', emoji: '🍔' },
];

export const BAG_FISH_RESTAURANT_PRICE = 15;

export const FISHING_RODS: Record<Exclude<FishingRodId, 'none'>, FishingRodDef> = {
  wood: {
    id: 'wood',
    name: 'سنارة خشبية',
    price: 80,
    currency: 'coins',
    description: 'سنارة صيد متينة للصيد على كورنيش الشارع الرئيسي.',
    catchBonus: 0,
    color: '#8B5A2B',
    accent: '#D97706',
  },
  gold: {
    id: 'gold',
    name: 'سنارة ذهبية احترافية',
    price: 8,
    currency: 'gems',
    description: 'سنارة ذهبية ترفع فرصة اصطياد السلمون الذهبي والجمبري.',
    catchBonus: 0.22,
    color: '#D97706',
    accent: '#FEF08A',
  },
};

export const FISH_SPECIES: FishSpeciesDef[] = [
  {
    id: 'tilapia',
    name: 'سمكة بلطي',
    sellCoins: 15,
    sellGems: 0,
    xp: 15,
    rarity: 'شائع',
    color: '#64748B',
  },
  {
    id: 'seabass',
    name: 'سمكة قاروص بحرية',
    sellCoins: 15,
    sellGems: 0,
    xp: 25,
    rarity: 'طازج',
    color: '#0284C7',
  },
  {
    id: 'crab',
    name: 'سلطعون بحري',
    sellCoins: 15,
    sellGems: 0,
    xp: 30,
    rarity: 'مميز',
    color: '#E11D48',
  },
  {
    id: 'shrimp',
    name: 'جمبري جامبو',
    sellCoins: 15,
    sellGems: 0,
    xp: 40,
    rarity: 'نادر',
    color: '#EA580C',
  },
  {
    id: 'golden_salmon',
    name: 'سلمون ذهبي',
    sellCoins: 15,
    sellGems: 0,
    xp: 65,
    rarity: 'أسطوري',
    color: '#D97706',
  },
];

export const FISH_EXPIRY_MS = 60 * 60 * 1000; // 1 hour

export function pruneExpiredFishEntries(
  entries: import('../types/game').CaughtFishEntry[] | undefined,
  now = Date.now()
): import('../types/game').CaughtFishEntry[] {
  if (!Array.isArray(entries)) return [];
  return entries.filter(
    (entry) =>
      entry &&
      typeof entry.id === 'string' &&
      typeof entry.speciesId === 'string' &&
      typeof entry.caughtAt === 'number' &&
      now - entry.caughtAt < FISH_EXPIRY_MS
  );
}

export function countsFromFishEntries(
  entries: import('../types/game').CaughtFishEntry[]
): Record<string, number> {
  const out: Record<string, number> = {};
  for (const e of entries) {
    out[e.speciesId] = (out[e.speciesId] || 0) + 1;
  }
  return out;
}

export const ACHIEVEMENTS_CATALOG: AchievementDef[] = [
  {
    id: 'ach_first_step',
    title: 'أول خطوة في المدينة',
    description: 'دخولك الأول إلى عالم Yalla shaqawa.',
    xpReward: 30,
    coinReward: 25,
    gemReward: 0,
  },
  {
    id: 'ach_social_chat',
    title: 'صوت الساحة',
    description: 'أرسل أول رسالة في الشات للتواصل مع اللاعبين.',
    xpReward: 40,
    coinReward: 30,
    gemReward: 0,
  },
  {
    id: 'ach_fashionista',
    title: 'أيقونة الأناقة',
    description: 'اشترِ قطعة ملابس أو إكسسوار من متجر الأزياء.',
    xpReward: 50,
    coinReward: 40,
    gemReward: 0,
  },
  {
    id: 'ach_decorator',
    title: 'مصمم الديكور',
    description: 'اشترِ قطعة أثاث أو رتّب شقتك الخاصة.',
    xpReward: 50,
    coinReward: 40,
    gemReward: 0,
  },
  {
    id: 'ach_barista_shift',
    title: 'باريستا محترف',
    description: 'أنهِ وردية عمل بنجاح في مقهى الفانوس.',
    xpReward: 60,
    coinReward: 50,
    gemReward: 1,
  },
  {
    id: 'ach_first_rod',
    title: 'عاشق البحر',
    description: 'اشترِ أول سنارة صيد من الصياد رامي على الشاطئ.',
    xpReward: 60,
    coinReward: 40,
    gemReward: 1,
  },
  {
    id: 'ach_first_fish',
    title: 'صياد الشاطئ',
    description: 'اصطد أول سمكة بالسنارة من شاطئ الشارع الرئيسي.',
    xpReward: 70,
    coinReward: 50,
    gemReward: 0,
  },
  {
    id: 'ach_sell_restaurant',
    title: 'مورّد المطعم',
    description: 'بِع الأسماك التي اصطدتها إلى المطعم.',
    xpReward: 90,
    coinReward: 70,
    gemReward: 2,
  },
  {
    id: 'ach_catch_100',
    title: 'صياد محترف (100 سمكة)',
    description: 'اصطاد 100 سمكة من البحر واحصل على 50 جوهرة!',
    xpReward: 200,
    coinReward: 150,
    gemReward: 50,
    targetCount: 100,
    progressType: 'fish_total',
  },
  {
    id: 'ach_catch_1000',
    title: 'أسطورة الصيد (1000 سمكة)',
    description: 'اصطاد 1000 سمكة من البحر واحصل على 500 جوهرة!',
    xpReward: 1000,
    coinReward: 1000,
    gemReward: 500,
    targetCount: 1000,
    progressType: 'fish_total',
  },
];

export function xpNeededForLevel(level: number): number {
  return 80 + Math.max(0, level - 1) * 60;
}

export function getLevelInfo(totalXp: number): {
  level: number;
  xpInLevel: number;
  xpForNext: number;
  progressPct: number;
  title: string;
} {
  let remaining = Math.max(0, Math.floor(totalXp));
  let level = 1;
  while (remaining >= xpNeededForLevel(level) && level < 99) {
    remaining -= xpNeededForLevel(level);
    level++;
  }
  const xpForNext = xpNeededForLevel(level);
  const progressPct = Math.min(100, Math.round((remaining / xpForNext) * 100));

  const titles = [
    'مبتدئ الشقاوة',
    'مستكشف المدينة',
    'نجم الساحة',
    'صياد محترف',
    'تاجر الميناء',
    'سفير Yalla shaqawa',
  ];
  const title = titles[Math.min(level - 1, titles.length - 1)];

  return {
    level,
    xpInLevel: remaining,
    xpForNext,
    progressPct,
    title,
  };
}
