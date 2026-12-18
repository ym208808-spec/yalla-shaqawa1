import {
  ALL_HAIR_STYLES,
  DEFAULT_APARTMENT_LAYOUT,
  DEFAULT_AVATAR,
  DEFAULT_AVATAR_BY_GENDER,
  FACE_STYLES,
  HAIR_STYLES_BY_GENDER,
  SHOE_OPTIONS,
  SHOP_CATALOG,
  STARTER_FURNITURE_INVENTORY,
  getStarterOwnedItemsForGender,
  inferDefaultBottomForTop,
  isItemAllowedForGender,
} from '../data/catalog';
import type { AvatarAppearance, CaughtFishEntry, CharacterGender, FishingRodId, SaveProfile } from '../types/game';
import { countsFromFishEntries, getLevelInfo, pruneExpiredFishEntries } from '../data/achievements';

const STORAGE_KEY = 'sanaland_profiles_v2';
const LEGACY_STORAGE_KEY = 'sanaland_profile_v1';
const ACTIVE_PROFILE_KEY = 'sanaland_active_profile_v1';

const VALID_HAIR_IDS = new Set(ALL_HAIR_STYLES.map((h) => h.id));

function isAllowedShopField<T extends string>(
  category: 'top' | 'bottom' | 'hair' | 'glasses' | 'bag' | 'cap',
  value: T | undefined,
  gender: CharacterGender
): value is T {
  if (!value) return false;
  const item = SHOP_CATALOG.find(
    (c) =>
      c.category === category &&
      (category === 'top'
        ? c.topStyle === value
        : category === 'bottom'
          ? c.bottomStyle === value
          : category === 'hair'
            ? c.hairStyle === value
            : c.id === value)
  );
  if (!item) return false;
  return isItemAllowedForGender(item, gender);
}

function sanitizeAvatar(raw?: Partial<AvatarAppearance>): AvatarAppearance {
  const gender: CharacterGender = raw?.gender === 'girl' ? 'girl' : 'boy';
  const base: AvatarAppearance = { ...DEFAULT_AVATAR_BY_GENDER[gender] };
  if (!raw) return base;

  const allowedTop = isAllowedShopField('top', raw.topId, gender) ? raw.topId : base.topId;
  const inferredBottom = inferDefaultBottomForTop(allowedTop);
  const allowedBottom = isAllowedShopField('bottom', raw.bottomId, gender)
    ? raw.bottomId
    : isAllowedShopField('bottom', inferredBottom, gender)
      ? inferredBottom
      : base.bottomId;

  const allowedHairs = new Set(HAIR_STYLES_BY_GENDER[gender].map((h) => h.id));
  const hairStyle =
    raw.hairStyle && VALID_HAIR_IDS.has(raw.hairStyle) && allowedHairs.has(raw.hairStyle)
      ? raw.hairStyle
      : base.hairStyle;

  const allowedFaces = new Set(
    FACE_STYLES.filter((f) => !f.gender || f.gender === 'unisex' || f.gender === gender).map((f) => f.id)
  );
  const faceStyle = raw.faceStyle && allowedFaces.has(raw.faceStyle) ? raw.faceStyle : base.faceStyle || 'round';

  const allowedShoes = new Set(
    SHOE_OPTIONS.filter((s) => !s.gender || s.gender === 'unisex' || s.gender === gender).map((s) => s.id)
  );
  const shoeStyle =
    raw.shoeStyle && allowedShoes.has(raw.shoeStyle) ? raw.shoeStyle : base.shoeStyle || 'sneaker';

  const glassesId =
    typeof raw.glassesId === 'string' && isAllowedShopField('glasses', raw.glassesId, gender)
      ? raw.glassesId
      : undefined;
  const bagId =
    typeof raw.bagId === 'string' && isAllowedShopField('bag', raw.bagId, gender)
      ? raw.bagId
      : undefined;
  const capId =
    typeof raw.capId === 'string' && isAllowedShopField('cap', raw.capId, gender)
      ? raw.capId
      : undefined;

  return {
    ...base,
    ...raw,
    gender,
    faceStyle,
    shoeStyle,
    glassesId,
    bagId,
    capId,
    hairStyle,
    topId: allowedTop,
    bottomId: allowedBottom,
  };
}

export function createInitialProfile(name = 'لاعب جديد'): SaveProfile {
  return {
    playerId: String(Math.floor(100000 + Math.random() * 900000)),
    name,
    sanil: 1000,
    gems: 0,
    role: 'player',
    avatar: { ...DEFAULT_AVATAR },
    profileColor: '#6D101B',
    bio: '',
    ownedItems: getStarterOwnedItemsForGender(DEFAULT_AVATAR.gender),
    furnitureInventory: [...STARTER_FURNITURE_INVENTORY],
    apartmentLayout: [...DEFAULT_APARTMENT_LAYOUT],
    apartmentTheme: {
      wallLeft: '#F3EDE2',
      wallRight: '#E7DEC9',
      floorColor: '#C49A6C',
    },
    questsCompleted: [],
    level: 1,
    xp: 30,
    achievements: ['ach_first_step'],
    claimedAchievements: [],
    ownedRods: [],
    equippedRod: 'none',
    fishInventory: {},
    caughtFishEntries: [],
    fishCaughtTotal: 0,
    giftInventory: { rose: 2, heart: 1, chocolate: 1, gift_box: 1 },
    receivedGifts: [],
    friends: [],
    blockedIds: [],
    mood: 'none',
    language: 'ar',
    previousNames: [],
  };
}

const LEGACY_OWNED_MIGRATION: Record<string, string[]> = {
  girl_blue_bolero: ['top_girl_blue_bolero', 'bottom_blue_denim_shorts'],
  girl_pink_cargo: ['top_girl_pink_cargo', 'bottom_blue_cargo'],
  girl_winter_scarf: ['top_girl_winter_scarf', 'bottom_winter_leggings'],
  girl_leather_jacket: ['top_girl_leather_jacket', 'bottom_black_pants'],
  girl_green_dress: ['top_girl_green_dress'],
  girl_purple_tracksuit: ['top_girl_purple_tracksuit', 'bottom_purple_track_pants'],
  girl_denim_overall: ['top_girl_denim_overall', 'bottom_denim_overall_pants'],
  girl_red_polka_dress: ['top_girl_red_polka_dress'],
  boy_black_hoodie_cargo: ['top_boy_black_hoodie_cargo', 'bottom_black_cargo'],
  boy_beach_set: ['top_boy_beach_set', 'bottom_beach_shorts'],
  boy_white_khaki: ['top_boy_white_khaki', 'bottom_khaki_pants'],
  boy_winter_fur: ['top_boy_winter_fur', 'bottom_black_pants'],
  boy_soccer_10: ['top_boy_soccer_10', 'bottom_soccer_shorts'],
  boy_orange_hoodie: ['top_boy_orange_hoodie', 'bottom_black_shorts'],
  boy_yellow_shorts: ['top_boy_yellow_shorts', 'bottom_yellow_shorts'],
};

function migrateOwnedItems(items: string[], gender: CharacterGender): string[] {
  const expanded: string[] = [...getStarterOwnedItemsForGender(gender)];
  for (const id of items) {
    const candidates = LEGACY_OWNED_MIGRATION[id] || [id];
    for (const cid of candidates) {
      const def = SHOP_CATALOG.find((c) => c.id === cid);
      if (def && isItemAllowedForGender(def, gender)) {
        expanded.push(cid);
      }
    }
  }
  return Array.from(new Set(expanded));
}

export function sanitizeLoadedProfile(parsed: Partial<SaveProfile>): SaveProfile | null {
  if (!parsed || !parsed.playerId || !parsed.avatar) return null;
  const avatar = sanitizeAvatar(parsed.avatar);
  return {
    ...createInitialProfile(parsed.name || 'لاعب'),
    ...parsed,
    role: 'player',
    gems: typeof parsed.gems === 'number' && Number.isFinite(parsed.gems) ? parsed.gems : 0,
    avatar,
    ownedItems: Array.isArray(parsed.ownedItems)
      ? migrateOwnedItems(parsed.ownedItems, avatar.gender)
      : getStarterOwnedItemsForGender(avatar.gender),
    furnitureInventory: Array.isArray(parsed.furnitureInventory)
      ? parsed.furnitureInventory
      : [...STARTER_FURNITURE_INVENTORY],
    apartmentLayout: Array.isArray(parsed.apartmentLayout)
      ? parsed.apartmentLayout
      : [...DEFAULT_APARTMENT_LAYOUT],
    questsCompleted: Array.isArray(parsed.questsCompleted)
      ? parsed.questsCompleted
      : [],
    xp: typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : 30,
    level: getLevelInfo(
      typeof parsed.xp === 'number' && Number.isFinite(parsed.xp) ? Math.max(0, parsed.xp) : 30
    ).level,
    achievements: Array.isArray(parsed.achievements)
      ? Array.from(new Set(['ach_first_step', ...parsed.achievements]))
      : ['ach_first_step'],
    claimedAchievements: Array.isArray(parsed.claimedAchievements)
      ? Array.from(
          new Set(
            parsed.claimedAchievements.filter((id): id is string => typeof id === 'string')
          )
        )
      : [],
    ownedRods: Array.isArray(parsed.ownedRods)
      ? (parsed.ownedRods.filter((r): r is FishingRodId => r === 'wood' || r === 'gold'))
      : [],
    equippedRod:
      parsed.equippedRod === 'wood' || parsed.equippedRod === 'gold'
        ? parsed.equippedRod
        : 'none',
    fishInventory: (() => {
      const pruned = pruneExpiredFishEntries(parsed.caughtFishEntries);
      if (pruned.length > 0) {
        return countsFromFishEntries(pruned);
      }
      if (Array.isArray(parsed.caughtFishEntries)) {
        return {};
      }
      return parsed.fishInventory && typeof parsed.fishInventory === 'object'
        ? parsed.fishInventory
        : {};
    })(),
    caughtFishEntries: ((): CaughtFishEntry[] => {
      const pruned = pruneExpiredFishEntries(parsed.caughtFishEntries);
      if (pruned.length > 0 || Array.isArray(parsed.caughtFishEntries)) {
        return pruned;
      }
      // Migrate legacy fishInventory counts into fresh 1-hour entries
      const migrated: CaughtFishEntry[] = [];
      if (parsed.fishInventory && typeof parsed.fishInventory === 'object') {
        const now = Date.now();
        let idx = 0;
        for (const [speciesId, count] of Object.entries(parsed.fishInventory)) {
          if (typeof count === 'number' && count > 0) {
            for (let i = 0; i < Math.min(50, Math.floor(count)); i++) {
              migrated.push({
                id: `fish_${now}_${idx++}`,
                speciesId,
                caughtAt: now,
              });
            }
          }
        }
      }
      return migrated;
    })(),
    fishCaughtTotal:
      typeof parsed.fishCaughtTotal === 'number' && Number.isFinite(parsed.fishCaughtTotal)
        ? Math.max(0, Math.floor(parsed.fishCaughtTotal))
        : 0,
    giftInventory:
      parsed.giftInventory && typeof parsed.giftInventory === 'object'
        ? parsed.giftInventory
        : { rose: 2, heart: 1, chocolate: 1, gift_box: 1 },
    receivedGifts: Array.isArray(parsed.receivedGifts) ? parsed.receivedGifts : [],
    friends: Array.isArray(parsed.friends)
      ? Array.from(new Set(parsed.friends.filter((f): f is string => typeof f === 'string')))
      : [],
    blockedIds: Array.isArray(parsed.blockedIds)
      ? Array.from(new Set(parsed.blockedIds.filter((b): b is string => typeof b === 'string')))
      : [],
    mood: parsed.mood || 'none',
    language: parsed.language === 'en' ? 'en' : 'ar',
    apartmentTheme:
      parsed.apartmentTheme && typeof parsed.apartmentTheme.wallLeft === 'string'
        ? parsed.apartmentTheme
        : {
            wallLeft: '#F3EDE2',
            wallRight: '#E7DEC9',
            floorColor: '#C49A6C',
          },
    previousNames: Array.isArray(parsed.previousNames)
      ? parsed.previousNames.filter((n): n is string => typeof n === 'string')
      : [],
    announcementPersona:
      parsed.announcementPersona && typeof parsed.announcementPersona.name === 'string'
        ? {
            name: parsed.announcementPersona.name,
            image: parsed.announcementPersona.image,
          }
        : undefined,
  };
}

function readStoredProfiles(): Record<string, Partial<SaveProfile>> {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, Partial<SaveProfile>>;
    }
  } catch {
    return {};
  }
  return {};
}

function normalizedName(name: string): string {
  return name.trim().toLocaleLowerCase();
}

export function loadProfile(name?: string): SaveProfile | null {
  try {
    let candidates = Object.values(readStoredProfiles());
    if (name) {
      const normalized = normalizedName(name);
      candidates = candidates.filter(
        (profile) =>
          typeof profile.name === 'string' &&
          normalizedName(profile.name) === normalized
      );
    } else {
      const activeId = localStorage.getItem(ACTIVE_PROFILE_KEY);
      candidates = candidates.filter((profile) => profile.playerId === activeId);
    }

    if (candidates.length === 0) {
      const legacyRaw = localStorage.getItem(LEGACY_STORAGE_KEY);
      if (legacyRaw) {
        const legacyProfile = sanitizeLoadedProfile(
          JSON.parse(legacyRaw) as Partial<SaveProfile>
        );
        if (
          legacyProfile &&
          (!name || normalizedName(legacyProfile.name) === normalizedName(name))
        ) {
          saveProfile(legacyProfile);
          return legacyProfile;
        }
      }
      return null;
    }

    const profile = sanitizeLoadedProfile(candidates[0]);
    if (profile) localStorage.setItem(ACTIVE_PROFILE_KEY, profile.playerId);
    return profile;
  } catch {
    return null;
  }
}

export function loadSavedProfiles(): SaveProfile[] {
  return Object.values(readStoredProfiles())
    .map((profile) => sanitizeLoadedProfile(profile))
    .filter((profile): profile is SaveProfile => profile !== null);
}

export function saveProfile(profile: SaveProfile): void {
  try {
    const profiles = readStoredProfiles();
    profiles[profile.playerId] = profile;
    localStorage.setItem(STORAGE_KEY, JSON.stringify(profiles));
    localStorage.setItem(ACTIVE_PROFILE_KEY, profile.playerId);
  } catch {
    console.error('Unable to save the local player profile.');
  }
}
