import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import {
  DEFAULT_APARTMENT_LAYOUT,
  DEFAULT_AVATAR_BY_GENDER,
  FACE_STYLES,
  HAIR_STYLES_BY_GENDER,
  SHOE_OPTIONS,
  SHOP_CATALOG,
  STARTER_FURNITURE_INVENTORY,
  getStarterOwnedItemsForGender,
  inferDefaultBottomForTop,
  isItemAllowedForGender,
} from './src/data/catalog.js';
import {
  GIFT_CATALOG,
  countsFromFishEntries,
  getLevelInfo,
  pruneExpiredFishEntries,
} from './src/data/achievements.js';
import type {
  AdminAnnouncement,
  AdminAuditLog,
  AvatarAppearance,
  CaughtFishEntry,
  ChatBubble,
  ChatReport,
  ClientMessage,
  FishingRodId,
  FriendSearchResult,
  FurniturePlacement,
  GiftId,
  ModerationPlayerSummary,
  PhoneDirectMessage,
  PhoneFbComment,
  PhoneFbPost,
  PhoneOnlineFriend,
  PlayerMood,
  PlayerState,
  ReceivedGiftEntry,
  RoomId,
  SaveProfile,
  ServerMessage,
  UserRole,
} from './src/types/game.js';
import {
  cleanDisplayName,
  isValidEmail,
  normalizeCharacterName,
  normalizeEmail,
} from './src/utils/validation.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR
  ? path.resolve(process.env.DATA_DIR)
  : path.resolve(__dirname, '.sanaland-data');
const ACCOUNTS_FILE = path.join(DATA_DIR, 'accounts.json');
const SESSIONS_FILE = path.join(DATA_DIR, 'sessions.json');
const REPORTS_FILE = path.join(DATA_DIR, 'reports.json');
const ADMIN_LOGS_FILE = path.join(DATA_DIR, 'admin-logs.json');
const SOCIAL_FEED_FILE = path.join(DATA_DIR, 'social-feed.json');
const PRIVATE_DMS_FILE = path.join(DATA_DIR, 'private-dms.json');
const SESSION_COOKIE = 'sanaland_sid';
const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const RESET_TOKEN_TTL_MS = 15 * 60 * 1000;
const ADMIN_EMAIL = normalizeEmail(process.env.ADMIN_EMAIL || 'egytown5@gmail.com');
const APP_ORIGINS = new Set(
  (process.env.APP_ORIGIN || '')
    .split(',')
    .map((origin) => origin.trim())
    .filter(Boolean)
);

interface StoredAccount {
  playerId: string;
  email: string;
  passwordSalt: string;
  passwordHash: string;
  normalizedName: string;
  profile: SaveProfile;
  createdAt: number;
  updatedAt: number;
}

interface StoredSession {
  tokenHash: string;
  playerId: string;
  email: string;
  expiresAt: number;
}

const accountsById = new Map<string, StoredAccount>();
const accountsByEmail = new Map<string, StoredAccount>();
const sessionsByHash = new Map<string, StoredSession>();
const resetTokens = new Map<string, { playerId: string; expiresAt: number }>();
let chatReports: ChatReport[] = [];
let adminLogs: AdminAuditLog[] = [];
let fbPosts: PhoneFbPost[] = [];
let privateDms: PhoneDirectMessage[] = [];
let latestAnnouncement: { data: AdminAnnouncement; expiresAt: number } | null = null;

function maskEmail(email: string): string {
  const parts = email.split('@');
  if (parts.length !== 2) return '***';
  const [local, domain] = parts;
  const domainParts = domain.split('.');
  const domName = domainParts[0] || '';
  const tld = domainParts.slice(1).join('.') || 'com';
  const maskedLocal = `${local.slice(0, 1) || '*'}***`;
  const maskedDomain = `${domName.slice(0, 1) || '*'}***`;
  return `${maskedLocal}@${maskedDomain}.${tld}`;
}

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function writeJsonAtomic(filePath: string, data: unknown) {
  ensureDataDir();
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf8');
  fs.renameSync(tmpPath, filePath);
}

function isNumericId(id: string): boolean {
  return /^\d{6,10}$/.test(id);
}

function generateNumericPlayerId(): string {
  for (let i = 0; i < 64; i++) {
    const candidate = String(crypto.randomInt(100000, 999999));
    if (!accountsById.has(candidate)) {
      return candidate;
    }
  }
  let fallback = String(crypto.randomInt(1000000, 9999999));
  while (accountsById.has(fallback)) {
    fallback = String(crypto.randomInt(1000000, 9999999));
  }
  return fallback;
}

function loadPersistedState() {
  ensureDataDir();
  const migratedIds = new Map<string, string>();
  try {
    if (fs.existsSync(ACCOUNTS_FILE)) {
      const raw = fs.readFileSync(ACCOUNTS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoredAccount[];
      if (Array.isArray(parsed)) {
        for (const acc of parsed) {
          if (!acc || !acc.playerId || !acc.email || !acc.profile) continue;
          const cleanEmail = normalizeEmail(acc.email);
          const cleanName = cleanDisplayName(acc.profile.name || '') || 'لاعب';
          const normalizedName = normalizeCharacterName(cleanName);
          acc.email = cleanEmail;
          acc.normalizedName = normalizedName;
          acc.profile.name = cleanName;
          if (cleanEmail === ADMIN_EMAIL) {
            acc.profile.role = 'admin';
            acc.profile.inPrison = false;
            acc.profile.banReason = undefined;
            acc.profile.bannedUntil = undefined;
          } else if (acc.profile.role !== 'admin' && acc.profile.role !== 'officer') {
            acc.profile.role = 'player';
          }
          if (typeof acc.profile.gems !== 'number') {
            acc.profile.gems = 0;
          }
          if (typeof acc.profile.xp !== 'number' || !Number.isFinite(acc.profile.xp)) {
            acc.profile.xp = 30;
          }
          acc.profile.level = getLevelInfo(acc.profile.xp).level;
          if (!Array.isArray(acc.profile.achievements)) {
            acc.profile.achievements = ['ach_first_step'];
          }
          if (!Array.isArray(acc.profile.claimedAchievements)) {
            acc.profile.claimedAchievements = [];
          }
          if (!Array.isArray(acc.profile.ownedRods)) {
            acc.profile.ownedRods = [];
          }
          if (acc.profile.equippedRod !== 'wood' && acc.profile.equippedRod !== 'gold') {
            acc.profile.equippedRod = 'none';
          }
          if (!acc.profile.fishInventory || typeof acc.profile.fishInventory !== 'object') {
            acc.profile.fishInventory = {};
          }
          if (typeof acc.profile.fishCaughtTotal !== 'number') {
            acc.profile.fishCaughtTotal = 0;
          }
          if (!acc.profile.giftInventory || typeof acc.profile.giftInventory !== 'object') {
            acc.profile.giftInventory = { rose: 2, heart: 1, chocolate: 1, gift_box: 1 };
          }
          if (!Array.isArray(acc.profile.receivedGifts)) {
            acc.profile.receivedGifts = [];
          }
          if (!Array.isArray(acc.profile.friends)) {
            acc.profile.friends = [];
          }
          if (!Array.isArray(acc.profile.blockedIds)) {
            acc.profile.blockedIds = [];
          }
          if (!acc.profile.mood) {
            acc.profile.mood = 'none';
          }
          if (!acc.profile.apartmentTheme) {
            acc.profile.apartmentTheme = {
              wallLeft: '#F3EDE2',
              wallRight: '#E7DEC9',
              floorColor: '#C49A6C',
            };
          }
          if (acc.profile.language !== 'en') {
            acc.profile.language = 'ar';
          }
          if (!Array.isArray(acc.profile.previousNames)) {
            acc.profile.previousNames = [];
          }
          if (!acc.profile.createdAt) {
            acc.profile.createdAt = acc.createdAt || Date.now();
          }
          if (!acc.profile.lastLoginAt) {
            acc.profile.lastLoginAt = acc.updatedAt || acc.createdAt || Date.now();
          }
          if (Array.isArray(acc.profile.caughtFishEntries)) {
            acc.profile.caughtFishEntries = pruneExpiredFishEntries(acc.profile.caughtFishEntries);
            acc.profile.fishInventory = countsFromFishEntries(acc.profile.caughtFishEntries);
          } else {
            acc.profile.caughtFishEntries = [];
          }
          if (!isNumericId(acc.playerId)) {
            const oldId = acc.playerId;
            const newId =
              acc.profile.role === 'admin' && !accountsById.has('100001')
                ? '100001'
                : generateNumericPlayerId();
            migratedIds.set(oldId, newId);
            acc.playerId = newId;
            acc.profile.playerId = newId;
          } else {
            acc.profile.playerId = acc.playerId;
          }
          accountsById.set(acc.playerId, acc);
          accountsByEmail.set(cleanEmail, acc);
        }

        if (migratedIds.size > 0) {
          for (const acc of accountsById.values()) {
            if (acc.profile.partnerId && migratedIds.has(acc.profile.partnerId)) {
              acc.profile.partnerId = migratedIds.get(acc.profile.partnerId);
            }
          }
          saveAccounts();
        }

        // Ensure at least one Admin exists when migrating pre-RBAC persisted accounts
        const hasAdmin = Array.from(accountsById.values()).some(
          (a) => a.profile.role === 'admin'
        );
        if (!hasAdmin && accountsById.size > 0) {
          const targetAdmin =
            accountsByEmail.get(ADMIN_EMAIL) ||
            findAccountByNormalizedName('bveer') ||
            Array.from(accountsById.values()).sort((a, b) => a.createdAt - b.createdAt)[0];
          if (targetAdmin) {
            targetAdmin.profile.role = 'admin';
            targetAdmin.profile.inPrison = false;
            targetAdmin.profile.banReason = undefined;
            targetAdmin.profile.bannedUntil = undefined;
            if (!targetAdmin.profile.profileColor || targetAdmin.profile.profileColor === '#D4A754') {
              targetAdmin.profile.profileColor = '#6D101B';
            }
            saveAccounts();
          }
        }
      }
    }
  } catch (err) {
    console.error('Failed to load accounts store:', err);
  }

  try {
    if (fs.existsSync(SESSIONS_FILE)) {
      const raw = fs.readFileSync(SESSIONS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as StoredSession[];
      const now = Date.now();
      let sessionsDirty = false;
      if (Array.isArray(parsed)) {
        for (const sess of parsed) {
          if (!sess || !sess.tokenHash || !sess.playerId) continue;
          if (migratedIds.has(sess.playerId)) {
            sess.playerId = migratedIds.get(sess.playerId)!;
            sessionsDirty = true;
          }
          if (sess.expiresAt > now && accountsById.has(sess.playerId)) {
            sessionsByHash.set(sess.tokenHash, sess);
          }
        }
      }
      if (sessionsDirty) {
        saveSessions();
      }
    }
  } catch (err) {
    console.error('Failed to load sessions store:', err);
  }

  try {
    if (fs.existsSync(REPORTS_FILE)) {
      const raw = fs.readFileSync(REPORTS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as ChatReport[];
      if (Array.isArray(parsed)) {
        let reportsDirty = false;
        chatReports = parsed.slice(-300).map((rep) => {
          const nextRep = { ...rep };
          if (migratedIds.has(nextRep.reporterId)) {
            nextRep.reporterId = migratedIds.get(nextRep.reporterId)!;
            reportsDirty = true;
          }
          if (migratedIds.has(nextRep.reportedPlayerId)) {
            nextRep.reportedPlayerId = migratedIds.get(nextRep.reportedPlayerId)!;
            reportsDirty = true;
          }
          return nextRep;
        });
        if (reportsDirty) {
          saveReports();
        }
      }
    }
  } catch (err) {
    console.error('Failed to load reports store:', err);
  }

  try {
    if (fs.existsSync(ADMIN_LOGS_FILE)) {
      const raw = fs.readFileSync(ADMIN_LOGS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as AdminAuditLog[];
      if (Array.isArray(parsed)) {
        adminLogs = parsed.slice(-500);
      }
    }
  } catch (err) {
    console.error('Failed to load admin logs store:', err);
  }

  try {
    if (fs.existsSync(SOCIAL_FEED_FILE)) {
      const raw = fs.readFileSync(SOCIAL_FEED_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PhoneFbPost[];
      if (Array.isArray(parsed)) {
        fbPosts = parsed.slice(0, 50);
      }
    }
  } catch (err) {
    console.error('Failed to load social feed store:', err);
  }

  try {
    if (fs.existsSync(PRIVATE_DMS_FILE)) {
      const raw = fs.readFileSync(PRIVATE_DMS_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PhoneDirectMessage[];
      if (Array.isArray(parsed)) {
        privateDms = parsed.slice(-500);
      }
    }
  } catch (err) {
    console.error('Failed to load private DMs store:', err);
  }
}

function saveAccounts() {
  writeJsonAtomic(ACCOUNTS_FILE, Array.from(accountsById.values()));
}

function saveReports() {
  writeJsonAtomic(REPORTS_FILE, chatReports.slice(-300));
}

function saveAdminLogs() {
  writeJsonAtomic(ADMIN_LOGS_FILE, adminLogs.slice(-500));
}

function saveSocialFeed() {
  writeJsonAtomic(SOCIAL_FEED_FILE, fbPosts.slice(0, 50));
}

function savePrivateDms() {
  writeJsonAtomic(PRIVATE_DMS_FILE, privateDms.slice(-500));
}

function getAllOnlineFriends(): PhoneOnlineFriend[] {
  const list = new Map<string, PhoneOnlineFriend>();
  for (const [rId, ch] of rooms.entries()) {
    for (const p of ch.players.values()) {
      list.set(p.id, {
        id: p.id,
        name: p.name,
        role: p.role,
        level: p.level,
        roomId: rId,
        avatar: p.avatar,
        profileImage: p.profileImage,
      });
    }
  }
  return Array.from(list.values());
}

function recordAdminLog(entry: Omit<AdminAuditLog, 'id' | 'createdAt'>) {
  const full: AdminAuditLog = {
    ...entry,
    id: `log_${crypto.randomBytes(4).toString('hex')}`,
    createdAt: Date.now(),
  };
  adminLogs.push(full);
  if (adminLogs.length > 500) {
    adminLogs = adminLogs.slice(-500);
  }
  saveAdminLogs();
  return full;
}

function saveSessions() {
  const now = Date.now();
  for (const [hash, s] of sessionsByHash.entries()) {
    if (s.expiresAt <= now) {
      sessionsByHash.delete(hash);
    }
  }
  writeJsonAtomic(SESSIONS_FILE, Array.from(sessionsByHash.values()));
}

function hashPassword(password: string, salt: string): string {
  return crypto.scryptSync(password, salt, 64).toString('hex');
}

function verifyPassword(password: string, salt: string, expectedHex: string): boolean {
  try {
    const actual = Buffer.from(hashPassword(password, salt), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  } catch {
    return false;
  }
}

function hashToken(rawToken: string): string {
  return crypto.createHash('sha256').update(rawToken).digest('hex');
}

function parseCookies(cookieHeader: string | undefined): Record<string, string> {
  const out: Record<string, string> = {};
  if (!cookieHeader) return out;
  for (const part of cookieHeader.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function setSessionCookie(req: express.Request, res: express.Response, token: string) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  const maxAgeSec = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${SESSION_COOKIE}=${encodeURIComponent(token)}`,
    'Path=/',
    `Max-Age=${maxAgeSec}`,
    'HttpOnly',
  ];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: express.Request, res: express.Response) {
  const isHttps =
    req.secure ||
    String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim() === 'https';
  const parts = [`${SESSION_COOKIE}=`, 'Path=/', 'Max-Age=0', 'HttpOnly'];
  if (isHttps) {
    parts.push('Secure', 'SameSite=None', 'Partitioned');
  } else {
    parts.push('SameSite=Lax');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function extractRawToken(req: express.Request): { token: string | null; fromCookie: boolean } {
  const auth = req.headers.authorization;
  if (typeof auth === 'string' && auth.startsWith('Bearer ')) {
    const bearer = auth.slice(7).trim();
    if (bearer) return { token: bearer, fromCookie: false };
  }
  const cookies = parseCookies(req.headers.cookie);
  if (cookies[SESSION_COOKIE]) {
    return { token: cookies[SESSION_COOKIE], fromCookie: true };
  }
  return { token: null, fromCookie: false };
}

function authenticateRequest(req: express.Request): {
  account: StoredAccount;
  session: StoredSession;
  fromCookie: boolean;
} | null {
  const { token, fromCookie } = extractRawToken(req);
  if (!token) return null;
  const session = sessionsByHash.get(hashToken(token));
  if (!session || session.expiresAt <= Date.now()) {
    if (session) {
      sessionsByHash.delete(session.tokenHash);
      saveSessions();
    }
    return null;
  }
  const account = accountsById.get(session.playerId);
  if (!account) return null;
  return { account, session, fromCookie };
}

function verifyMutationOrigin(req: express.Request): boolean {
  if (req.headers['x-requested-with'] === 'SanaLand') return true;
  const origin = req.headers.origin;
  if (!origin) return true;
  const host = String(req.headers['x-forwarded-host'] || req.headers.host || '');
  try {
    const parsed = new URL(origin);
    return Boolean(host && parsed.host === host);
  } catch {
    return false;
  }
}

function findAccountByNormalizedName(
  normalizedName: string,
  excludePlayerId?: string
): StoredAccount | undefined {
  for (const acc of accountsById.values()) {
    if (excludePlayerId && acc.playerId === excludePlayerId) continue;
    if (acc.normalizedName === normalizedName) {
      return acc;
    }
  }
  return undefined;
}

function isAllowedAvatarField(
  category: 'top' | 'bottom' | 'hair' | 'glasses' | 'bag' | 'cap',
  value: unknown,
  gender: 'girl' | 'boy'
): value is string {
  if (typeof value !== 'string' || !value.trim()) return false;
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

function sanitizeAvatarInput(
  raw?: Partial<AvatarAppearance>,
  lockedGender?: 'girl' | 'boy'
): AvatarAppearance {
  const gender: 'girl' | 'boy' =
    lockedGender ?? (raw?.gender === 'girl' ? 'girl' : 'boy');
  const base = { ...DEFAULT_AVATAR_BY_GENDER[gender] };
  if (!raw || typeof raw !== 'object') return base;

  const allowedFaces = new Set(
    FACE_STYLES.filter(
      (f) => !f.gender || f.gender === 'unisex' || f.gender === gender
    ).map((f) => f.id)
  );
  const faceStyle =
    raw.faceStyle && allowedFaces.has(raw.faceStyle)
      ? raw.faceStyle
      : base.faceStyle || 'round';

  const allowedShoes = new Set(
    SHOE_OPTIONS.filter(
      (s) => !s.gender || s.gender === 'unisex' || s.gender === gender
    ).map((s) => s.id)
  );
  const shoeStyle =
    raw.shoeStyle && allowedShoes.has(raw.shoeStyle)
      ? raw.shoeStyle
      : base.shoeStyle || 'sneaker';

  const allowedHairs = new Set(HAIR_STYLES_BY_GENDER[gender].map((h) => h.id));
  const hairStyle =
    raw.hairStyle && allowedHairs.has(raw.hairStyle)
      ? raw.hairStyle
      : base.hairStyle;

  const topId = isAllowedAvatarField('top', raw.topId, gender)
    ? (raw.topId as AvatarAppearance['topId'])
    : base.topId;
  const inferredBottom = inferDefaultBottomForTop(topId);
  const bottomId = isAllowedAvatarField('bottom', raw.bottomId, gender)
    ? (raw.bottomId as AvatarAppearance['bottomId'])
    : isAllowedAvatarField('bottom', inferredBottom, gender)
      ? inferredBottom
      : base.bottomId;

  return {
    gender,
    skinTone: typeof raw.skinTone === 'string' ? raw.skinTone.slice(0, 24) : base.skinTone,
    faceStyle,
    hairStyle,
    hairColor: typeof raw.hairColor === 'string' ? raw.hairColor.slice(0, 24) : base.hairColor,
    topId,
    bottomId,
    topColor: typeof raw.topColor === 'string' ? raw.topColor.slice(0, 24) : base.topColor,
    bottomColor:
      typeof raw.bottomColor === 'string' ? raw.bottomColor.slice(0, 24) : base.bottomColor,
    shoeColor: typeof raw.shoeColor === 'string' ? raw.shoeColor.slice(0, 24) : base.shoeColor,
    shoeStyle,
    accessoryId: raw.accessoryId || 'none',
    glassesId: isAllowedAvatarField('glasses', raw.glassesId, gender)
      ? raw.glassesId.slice(0, 48)
      : undefined,
    bagId: isAllowedAvatarField('bag', raw.bagId, gender)
      ? raw.bagId.slice(0, 48)
      : undefined,
    capId: isAllowedAvatarField('cap', raw.capId, gender)
      ? raw.capId.slice(0, 48)
      : undefined,
  };
}

function determineInitialRole(email: string): UserRole {
  if (email === ADMIN_EMAIL) return 'admin';
  for (const acc of accountsById.values()) {
    if (acc.profile.role === 'admin') {
      return 'player';
    }
  }
  // First-run bootstrap: first account created on a fresh server gets admin
  return 'admin';
}

function buildStarterProfile(
  playerId: string,
  name: string,
  avatar: AvatarAppearance,
  role: UserRole
): SaveProfile {
  const starterMatches = SHOP_CATALOG.filter(
    (item) =>
      isItemAllowedForGender(item, avatar.gender) &&
      ((item.category === 'top' && item.topStyle === avatar.topId) ||
        (item.category === 'bottom' && item.bottomStyle === avatar.bottomId) ||
        (item.category === 'hair' && item.hairStyle === avatar.hairStyle))
  ).map((item) => item.id);

  return {
    playerId,
    name,
    sanil: 1000,
    gems: 0,
    role,
    avatar,
    profileColor: role === 'admin' ? '#6D101B' : '#D4A754',
    bio: '',
    ownedItems: Array.from(
      new Set([...getStarterOwnedItemsForGender(avatar.gender), ...starterMatches])
    ),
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
    createdAt: Date.now(),
    lastLoginAt: Date.now(),
  };
}

function isSafeProfileImage(val: unknown): val is string {
  if (typeof val !== 'string' || val.length > 260000) return false;
  return val.startsWith('data:image/jpeg;base64,') || val.startsWith('data:image/png;base64,') || val.startsWith('data:image/webp;base64,');
}

const VALID_MOODS = new Set<PlayerMood>([
  'none',
  'happy',
  'sad',
  'sleeping',
  'busy',
  'in_love',
  'hungry',
]);

function getPlayerOnlineRoom(playerId: string): RoomId | undefined {
  for (const [rId, ch] of rooms.entries()) {
    if (ch.players.has(playerId)) return rId;
  }
  return undefined;
}

function refreshPrisonStatus(account: StoredAccount): boolean {
  if (
    account.profile.inPrison &&
    account.profile.bannedUntil &&
    Date.now() >= account.profile.bannedUntil
  ) {
    account.profile.inPrison = false;
    account.profile.banReason = undefined;
    account.profile.bannedUntil = undefined;
    saveAccounts();
    return true;
  }
  return false;
}

interface RoomChannel {
  players: Map<string, PlayerState>;
  messages: ChatBubble[];
  apartmentLayout?: FurniturePlacement[];
}

interface ClientConnection {
  ws: WebSocket;
  playerId: string | null;
  roomId: RoomId | null;
  isAlive: boolean;
}

const ROOM_SPAWNS: Record<RoomId, { x: number; y: number }> = {
  boulevard: { x: 6, y: 6 },
  cafe: { x: 6, y: 9 },
  boutique: { x: 6, y: 9 },
  furniture_shop: { x: 6, y: 10 },
  beach: { x: 6, y: 4 },
  harbor: { x: 6, y: 7 },
  garden: { x: 9, y: 14 },
  cinema_lobby: { x: 3, y: 8 },
  cinema_hall: { x: 7, y: 12 },
  restaurant: { x: 6, y: 10 },
  apartment: { x: 6, y: 7 },
  prison: { x: 5, y: 6 },
};

const rooms = new Map<RoomId, RoomChannel>();
const clients = new Map<WebSocket, ClientConnection>();

function getRoom(roomId: RoomId): RoomChannel {
  let room = rooms.get(roomId);
  if (!room) {
    room = {
      players: new Map(),
      messages: [],
    };
    rooms.set(roomId, room);
  }
  return room;
}

function sendJson(ws: WebSocket, msg: ServerMessage) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcastToRoom(roomId: RoomId, msg: ServerMessage, excludePlayerId?: string) {
  const payload = JSON.stringify(msg);
  for (const conn of clients.values()) {
    if (
      conn.roomId === roomId &&
      conn.ws.readyState === WebSocket.OPEN &&
      conn.playerId !== excludePlayerId
    ) {
      conn.ws.send(payload);
    }
  }
}

function broadcastToAllClients(msg: ServerMessage) {
  const payload = JSON.stringify(msg);
  for (const conn of clients.values()) {
    if (conn.playerId && conn.ws.readyState === WebSocket.OPEN) {
      conn.ws.send(payload);
    }
  }
}

function removePlayerFromCurrentRoom(conn: ClientConnection) {
  if (!conn.roomId || !conn.playerId) return;
  const room = getRoom(conn.roomId);
  if (room.players.delete(conn.playerId)) {
    broadcastToRoom(
      conn.roomId,
      { type: 'player:left', playerId: conn.playerId },
      conn.playerId
    );
    broadcastToAllClients({
      type: 'phone:online_list',
      onlineFriends: getAllOnlineFriends(),
    });
  }
  conn.roomId = null;
}

function sanitizeText(raw: string, maxLen = 140): string {
  return raw.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

async function startServer() {
  loadPersistedState();

  const app = express();
  app.set('trust proxy', 1);
  app.use((req, res, next) => {
    const origin = req.headers.origin;
    if (!origin) return next();

    const sameOrigin = origin === `${req.protocol}://${req.get('host')}`;
    if (!sameOrigin && !APP_ORIGINS.has(origin)) {
      return res.status(403).json({ error: 'Origin not allowed.' });
    }

    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Access-Control-Allow-Methods', 'GET,POST,PUT,PATCH,DELETE,OPTIONS');
    res.setHeader('Access-Control-Allow-Headers', 'Authorization,Content-Type,X-Requested-With');
    res.setHeader('Vary', 'Origin');
    if (req.method === 'OPTIONS') return res.sendStatus(204);
    next();
  });
  app.use(express.json({ limit: '512kb' }));

  app.get('/api/health', (_req, res) => {
    let totalOnline = 0;
    const roomCounts: Record<string, number> = {};
    for (const [id, ch] of rooms.entries()) {
      roomCounts[id] = ch.players.size;
      totalOnline += ch.players.size;
    }
    res.json({ ok: true, online: totalOnline, rooms: roomCounts });
  });

  app.post('/api/auth/check-email', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({
        ok: false,
        available: false,
        error: 'يرجى إدخال بريد إلكتروني صحيح (مثل name@gmail.com).',
      });
    }
    const email = normalizeEmail(rawEmail);
    const exists = accountsByEmail.has(email);
    return res.json({
      ok: true,
      email,
      available: !exists,
      error: exists ? 'هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول مباشرة.' : undefined,
    });
  });

  app.get('/api/auth/check-name', (req, res) => {
    const rawName = typeof req.query.name === 'string' ? req.query.name : '';
    const excludePlayerId =
      typeof req.query.excludePlayerId === 'string' ? req.query.excludePlayerId : undefined;
    const cleanName = cleanDisplayName(rawName);
    if (cleanName.length < 2) {
      return res.json({
        ok: true,
        valid: false,
        available: false,
        reason: 'الاسم يجب أن يتكون من حرفين على الأقل.',
      });
    }
    const normalized = normalizeCharacterName(cleanName);
    const takenBy = findAccountByNormalizedName(normalized, excludePlayerId);
    return res.json({
      ok: true,
      valid: true,
      available: !takenBy,
      normalizedName: normalized,
      reason: takenBy
        ? 'هذا الاسم محجوز للاعب آخر ولا يمكن تقليده، اختر اسماً مختلفاً.'
        : undefined,
    });
  });

  app.post('/api/auth/register', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';
    const rawName = typeof req.body?.name === 'string' ? req.body.name : '';

    if (!isValidEmail(rawEmail)) {
      return res.status(400).json({
        error: 'يرجى إدخال بريد إلكتروني صحيح (مثل name@gmail.com).',
      });
    }
    if (rawPassword.length < 6 || rawPassword.length > 128) {
      return res.status(400).json({
        error: 'كلمة المرور يجب أن تكون بين 6 و 128 حرفاً.',
      });
    }

    const email = normalizeEmail(rawEmail);
    if (accountsByEmail.has(email)) {
      return res.status(409).json({
        error: 'هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول بحسابك.',
      });
    }

    const cleanName = cleanDisplayName(rawName);
    if (cleanName.length < 2) {
      return res.status(400).json({
        error: 'يرجى كتابة اسم للشخصية من حرفين على الأقل.',
      });
    }

    const normalizedName = normalizeCharacterName(cleanName);
    if (findAccountByNormalizedName(normalizedName)) {
      return res.status(409).json({
        error: 'هذا الاسم مستخدم بالفعل من لاعب آخر ولا يمكن تقليده، اختر اسماً آخر.',
      });
    }

    const playerId = generateNumericPlayerId();
    const avatar = sanitizeAvatarInput(req.body?.avatar);
    const initialRole = determineInitialRole(email);
    const profile = buildStarterProfile(playerId, cleanName, avatar, initialRole);
    const passwordSalt = crypto.randomBytes(16).toString('hex');
    const passwordHash = hashPassword(rawPassword, passwordSalt);
    const now = Date.now();

    const account: StoredAccount = {
      playerId,
      email,
      passwordSalt,
      passwordHash,
      normalizedName,
      profile,
      createdAt: now,
      updatedAt: now,
    };

    accountsById.set(playerId, account);
    accountsByEmail.set(email, account);
    saveAccounts();

    const rawToken = crypto.randomBytes(32).toString('hex');
    const session: StoredSession = {
      tokenHash: hashToken(rawToken),
      playerId,
      email,
      expiresAt: now + SESSION_TTL_MS,
    };
    sessionsByHash.set(session.tokenHash, session);
    saveSessions();

    setSessionCookie(req, res, rawToken);
    return res.status(201).json({
      email: account.email,
      profile: account.profile,
      token: rawToken,
    });
  });

  app.post('/api/auth/login', (req, res) => {
    const rawEmail = typeof req.body?.email === 'string' ? req.body.email : '';
    const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(rawEmail) || !rawPassword) {
      return res.status(400).json({
        error: 'أدخل البريد الإلكتروني وكلمة المرور.',
      });
    }

    const email = normalizeEmail(rawEmail);
    const account = accountsByEmail.get(email);
    if (
      !account ||
      !verifyPassword(rawPassword, account.passwordSalt, account.passwordHash)
    ) {
      return res.status(401).json({
        error: 'البريد الإلكتروني أو كلمة المرور غير صحيحة.',
      });
    }

    if (account.email === ADMIN_EMAIL && account.profile.role !== 'admin') {
      account.profile.role = 'admin';
      account.profile.inPrison = false;
    }
    account.profile.lastLoginAt = Date.now();
    account.updatedAt = account.profile.lastLoginAt;
    refreshPrisonStatus(account);
    saveAccounts();

    const rawToken = crypto.randomBytes(32).toString('hex');
    const session: StoredSession = {
      tokenHash: hashToken(rawToken),
      playerId: account.playerId,
      email: account.email,
      expiresAt: Date.now() + SESSION_TTL_MS,
    };
    sessionsByHash.set(session.tokenHash, session);
    saveSessions();

    setSessionCookie(req, res, rawToken);
    return res.json({
      email: account.email,
      profile: account.profile,
      token: rawToken,
    });
  });

  app.get('/api/auth/me', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) {
      return res.status(401).json({ error: 'غير مسجل الدخول.' });
    }
    auth.account.profile.lastLoginAt = Date.now();
    refreshPrisonStatus(auth.account);
    saveAccounts();
    return res.json({
      email: auth.account.email,
      profile: auth.account.profile,
    });
  });

  // Redeem single-use password reset token generated by Admin
  app.post('/api/auth/reset-password', (req, res) => {
    const rawToken = typeof req.body?.token === 'string' ? req.body.token.trim() : '';
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!rawToken) {
      return res.status(400).json({ error: 'رمز إعادة التعيين مفقود أو غير صالح.' });
    }
    if (newPassword.length < 6 || newPassword.length > 128) {
      return res.status(400).json({ error: 'كلمة المرور الجديدة يجب أن تكون بين 6 و 128 حرفاً.' });
    }
    const tokenHash = hashToken(rawToken);
    const entry = resetTokens.get(tokenHash);
    if (!entry || entry.expiresAt <= Date.now()) {
      resetTokens.delete(tokenHash);
      return res.status(400).json({ error: 'انتهت صلاحية الرابط أو تم استخدامه بالفعل.' });
    }
    const account = accountsById.get(entry.playerId);
    if (!account) {
      resetTokens.delete(tokenHash);
      return res.status(404).json({ error: 'الحساب غير موجود.' });
    }
    const newSalt = crypto.randomBytes(16).toString('hex');
    account.passwordSalt = newSalt;
    account.passwordHash = hashPassword(newPassword, newSalt);
    account.updatedAt = Date.now();
    saveAccounts();
    resetTokens.delete(tokenHash);

    // Revoke existing sessions for security
    for (const [hash, s] of sessionsByHash.entries()) {
      if (s.playerId === account.playerId) {
        sessionsByHash.delete(hash);
      }
    }
    saveSessions();

    return res.json({ ok: true });
  });

  app.post('/api/auth/logout', (req, res) => {
    const auth = authenticateRequest(req);
    if (auth?.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth) {
      sessionsByHash.delete(auth.session.tokenHash);
      saveSessions();
    }
    clearSessionCookie(req, res);
    return res.json({ ok: true });
  });

  app.put('/api/profile', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) {
      return res.status(401).json({ error: 'انتهت الجلسة، سجل الدخول مجدداً.' });
    }
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }

    const { account } = auth;
    const body = req.body as Partial<SaveProfile>;
    const nextProfile: SaveProfile = { ...account.profile };

    // Character name can only be changed via POST /api/profile/change-name (costs 50 Gems)
    if (typeof body.name === 'string') {
      const cleanName = cleanDisplayName(body.name);
      const nextNormalized = normalizeCharacterName(cleanName);
      if (nextNormalized !== account.normalizedName) {
        return res.status(400).json({
          error: 'تغيير الاسم يتطلب 50 جوهرة من قائمة الإعدادات.',
        });
      }
    }

    const lockedGender = account.profile.avatar.gender;
    if (body.avatar && typeof body.avatar === 'object') {
      nextProfile.avatar = sanitizeAvatarInput(body.avatar, lockedGender);
    }

    if (typeof body.sanil === 'number' && Number.isFinite(body.sanil)) {
      nextProfile.sanil = Math.max(0, Math.min(1000000, Math.round(body.sanil)));
    }

    if (typeof body.gems === 'number' && Number.isFinite(body.gems)) {
      nextProfile.gems = Math.max(0, Math.min(1000000, Math.round(body.gems)));
    }

    if (body.profileImage === null || body.profileImage === undefined) {
      if ('profileImage' in body) {
        nextProfile.profileImage = undefined;
      }
    } else if (isSafeProfileImage(body.profileImage)) {
      nextProfile.profileImage = body.profileImage;
    }

    if (typeof body.profileColor === 'string') {
      nextProfile.profileColor = sanitizeText(body.profileColor, 24) || '#6D101B';
    }

    if (typeof body.bio === 'string') {
      nextProfile.bio = sanitizeText(body.bio, 100);
    }

    if (Array.isArray(body.ownedItems)) {
      nextProfile.ownedItems = Array.from(
        new Set([
          ...getStarterOwnedItemsForGender(lockedGender),
          ...body.ownedItems.filter((x): x is string => {
            if (typeof x !== 'string') return false;
            const def = SHOP_CATALOG.find((c) => c.id === x);
            return Boolean(def && isItemAllowedForGender(def, lockedGender));
          }),
        ])
      ).slice(0, 500);
    }

    if (Array.isArray(body.furnitureInventory)) {
      nextProfile.furnitureInventory = body.furnitureInventory
        .filter((x): x is string => typeof x === 'string')
        .slice(0, 500);
    }

    if (Array.isArray(body.apartmentLayout)) {
      nextProfile.apartmentLayout = body.apartmentLayout.slice(0, 120);
    }

    if (typeof body.dailyBonusLastClaimed === 'string') {
      nextProfile.dailyBonusLastClaimed = body.dailyBonusLastClaimed.slice(0, 20);
    }

    if (Array.isArray(body.questsCompleted)) {
      nextProfile.questsCompleted = body.questsCompleted
        .filter((x): x is string => typeof x === 'string')
        .slice(0, 100);
    }

    if (typeof body.xp === 'number' && Number.isFinite(body.xp)) {
      nextProfile.xp = Math.max(0, Math.min(5000000, Math.round(body.xp)));
      nextProfile.level = getLevelInfo(nextProfile.xp).level;
    }

    if (Array.isArray(body.achievements)) {
      nextProfile.achievements = Array.from(
        new Set([
          'ach_first_step',
          ...body.achievements.filter((x): x is string => typeof x === 'string'),
        ])
      ).slice(0, 100);
    }

    if (Array.isArray(body.claimedAchievements)) {
      nextProfile.claimedAchievements = Array.from(
        new Set(body.claimedAchievements.filter((x): x is string => typeof x === 'string'))
      ).slice(0, 100);
    }

    if (typeof body.fishCaughtTotal === 'number' && Number.isFinite(body.fishCaughtTotal)) {
      nextProfile.fishCaughtTotal = Math.max(
        nextProfile.fishCaughtTotal || 0,
        Math.min(1000000, Math.floor(body.fishCaughtTotal))
      );
    }

    if (body.mood && VALID_MOODS.has(body.mood)) {
      nextProfile.mood = body.mood;
    }

    if (body.language === 'ar' || body.language === 'en') {
      nextProfile.language = body.language;
    }

    if (body.apartmentTheme && typeof body.apartmentTheme === 'object') {
      const wl = sanitizeText(String(body.apartmentTheme.wallLeft || ''), 16);
      const wr = sanitizeText(String(body.apartmentTheme.wallRight || ''), 16);
      const fl = sanitizeText(String(body.apartmentTheme.floorColor || ''), 16);
      if (wl && wr && fl) {
        nextProfile.apartmentTheme = { wallLeft: wl, wallRight: wr, floorColor: fl };
      }
    }

    if (Array.isArray(body.ownedRods)) {
      nextProfile.ownedRods = Array.from(
        new Set(
          body.ownedRods.filter((r): r is FishingRodId => r === 'wood' || r === 'gold')
        )
      );
    }

    if (body.equippedRod === 'none' || body.equippedRod === 'wood' || body.equippedRod === 'gold') {
      if (
        body.equippedRod === 'none' ||
        nextProfile.ownedRods.includes(body.equippedRod)
      ) {
        nextProfile.equippedRod = body.equippedRod;
      }
    }

    if (body.fishInventory && typeof body.fishInventory === 'object') {
      const cleanedFish: Record<string, number> = {};
      for (const [k, v] of Object.entries(body.fishInventory)) {
        if (typeof v === 'number' && Number.isFinite(v) && v > 0) {
          cleanedFish[sanitizeText(k, 32)] = Math.min(999, Math.floor(v));
        }
      }
      nextProfile.fishInventory = cleanedFish;
    }

    if (Array.isArray(body.caughtFishEntries)) {
      const sanitizedEntries: CaughtFishEntry[] = [];
      for (const item of body.caughtFishEntries.slice(-120)) {
        if (
          item &&
          typeof item.id === 'string' &&
          typeof item.speciesId === 'string' &&
          typeof item.caughtAt === 'number' &&
          Number.isFinite(item.caughtAt)
        ) {
          sanitizedEntries.push({
            id: sanitizeText(item.id, 48),
            speciesId: sanitizeText(item.speciesId, 32),
            caughtAt: item.caughtAt,
          });
        }
      }
      const pruned = pruneExpiredFishEntries(sanitizedEntries);
      nextProfile.caughtFishEntries = pruned;
      nextProfile.fishInventory = countsFromFishEntries(pruned);
    }

    if (body.announcementPersona && typeof body.announcementPersona.name === 'string') {
      const pName = cleanDisplayName(body.announcementPersona.name) || account.profile.name;
      nextProfile.announcementPersona = {
        name: pName,
        image: isSafeProfileImage(body.announcementPersona.image)
          ? body.announcementPersona.image
          : account.profile.profileImage,
      };
    }

    account.profile = nextProfile;
    account.updatedAt = Date.now();
    saveAccounts();

    return res.json({
      email: account.email,
      profile: account.profile,
    });
  });

  // Friend Search & Friends List REST endpoints (safe public fields only)
  function toFriendResult(target: StoredAccount, viewerFriends: Set<string>): FriendSearchResult {
    const roomId = getPlayerOnlineRoom(target.playerId);
    return {
      playerId: target.playerId,
      name: target.profile.name,
      level: target.profile.level || 1,
      bio: target.profile.bio,
      role: target.profile.role,
      avatar: target.profile.avatar,
      profileImage: target.profile.profileImage,
      profileColor: target.profile.profileColor,
      mood: target.profile.mood || 'none',
      online: Boolean(roomId),
      roomId,
      isFriend: viewerFriends.has(target.playerId),
    };
  }

  app.get('/api/friends/search', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    const q = sanitizeText(String(req.query?.q || ''), 32).toLowerCase();
    const viewerFriends = new Set(auth.account.profile.friends || []);
    const results: FriendSearchResult[] = [];
    for (const acc of accountsById.values()) {
      if (acc.playerId === auth.account.playerId) continue;
      if (
        !q ||
        acc.playerId.toLowerCase().includes(q) ||
        acc.profile.name.toLowerCase().includes(q)
      ) {
        results.push(toFriendResult(acc, viewerFriends));
      }
    }
    results.sort((a, b) => Number(b.online) - Number(a.online) || (b.level - a.level));
    return res.json({ results: results.slice(0, 30) });
  });

  app.get('/api/friends/list', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    const friendIds = auth.account.profile.friends || [];
    const viewerFriends = new Set(friendIds);
    const friends: FriendSearchResult[] = [];
    for (const fid of friendIds) {
      const acc = accountsById.get(fid);
      if (acc) friends.push(toFriendResult(acc, viewerFriends));
    }
    friends.sort((a, b) => Number(b.online) - Number(a.online));
    return res.json({ friends });
  });

  app.post('/api/friends/add', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    const targetId = sanitizeText(String(req.body?.targetId || ''), 32);
    if (!targetId || targetId === auth.account.playerId) {
      return res.status(400).json({ error: 'معرف الصديق غير صالح.' });
    }
    if (!accountsById.has(targetId)) {
      return res.status(404).json({ error: 'اللاعب غير موجود.' });
    }
    const list = new Set(auth.account.profile.friends || []);
    list.add(targetId);
    auth.account.profile.friends = Array.from(list).slice(0, 200);
    auth.account.updatedAt = Date.now();
    saveAccounts();
    return res.json({ ok: true, friends: auth.account.profile.friends });
  });

  app.delete('/api/friends/:targetId', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    const targetId = sanitizeText(String(req.params.targetId || ''), 32);
    auth.account.profile.friends = (auth.account.profile.friends || []).filter(
      (id) => id !== targetId
    );
    auth.account.updatedAt = Date.now();
    saveAccounts();
    return res.json({ ok: true, friends: auth.account.profile.friends });
  });

  // Paid character name change (50 Gems) with history tracking
  app.post('/api/profile/change-name', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    const { account } = auth;
    const rawNewName = typeof req.body?.newName === 'string' ? req.body.newName : '';
    const cleanNewName = cleanDisplayName(rawNewName);
    if (cleanNewName.length < 2) {
      return res.status(400).json({ error: 'الاسم الجديد يجب أن يتكون من حرفين على الأقل.' });
    }
    const nextNormalized = normalizeCharacterName(cleanNewName);
    if (nextNormalized === account.normalizedName) {
      return res.status(400).json({ error: 'هذا هو اسمك الحالي بالفعل.' });
    }
    if (findAccountByNormalizedName(nextNormalized, account.playerId)) {
      return res.status(409).json({
        error: 'هذا الاسم مستخدم بالفعل من لاعب آخر ولا يمكن تقليده.',
      });
    }
    const currentGems = Number(account.profile.gems || 0);
    if (currentGems < 50) {
      return res.status(400).json({
        error: 'تحتاج إلى 50 جوهرة على الأقل لتغيير اسم الشخصية.',
      });
    }

    const oldName = account.profile.name;
    const prevList = Array.isArray(account.profile.previousNames)
      ? [...account.profile.previousNames]
      : [];
    if (oldName && !prevList.includes(oldName)) {
      prevList.unshift(oldName);
    }

    account.profile.previousNames = prevList.slice(0, 20);
    account.profile.name = cleanNewName;
    account.normalizedName = nextNormalized;
    account.profile.gems = currentGems - 50;
    account.updatedAt = Date.now();
    saveAccounts();

    // Update live player state across connected rooms
    for (const conn of clients.values()) {
      if (conn.playerId === account.playerId && conn.roomId) {
        const room = getRoom(conn.roomId);
        const rp = room.players.get(account.playerId);
        if (rp) {
          rp.name = cleanNewName;
          broadcastToRoom(conn.roomId, {
            type: 'player:updated',
            playerId: rp.id,
            avatar: rp.avatar,
            name: rp.name,
            role: rp.role,
            level: rp.level,
            holdingRod: rp.holdingRod,
            profileImage: rp.profileImage,
            profileColor: rp.profileColor,
            bio: rp.bio,
            partnerId: rp.partnerId,
            partnerName: rp.partnerName,
            partnerImage: rp.partnerImage,
            partnerAvatar: rp.partnerAvatar,
          });
        }
      }
    }

    return res.json({ profile: account.profile });
  });

  // Partner / Relationship link endpoints
  app.post('/api/profile/partner', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    const rawQuery = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!rawQuery) {
      return res.status(400).json({ error: 'اكتب اسم أو ID الشخص المراد الارتباط به.' });
    }
    const target =
      accountsById.get(rawQuery) ||
      findAccountByNormalizedName(normalizeCharacterName(rawQuery));
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على لاعب بهذا الاسم أو الإيدي.' });
    }
    if (target.playerId === auth.account.playerId) {
      return res.status(400).json({ error: 'لا يمكنك ربط البروفايل بنفسك.' });
    }

    auth.account.profile.partnerId = target.playerId;
    auth.account.profile.partnerName = target.profile.name;
    auth.account.profile.partnerImage = target.profile.profileImage;
    auth.account.profile.partnerAvatar = target.profile.avatar;
    auth.account.updatedAt = Date.now();
    saveAccounts();

    return res.json({ profile: auth.account.profile });
  });

  app.delete('/api/profile/partner', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    auth.account.profile.partnerId = undefined;
    auth.account.profile.partnerName = undefined;
    auth.account.profile.partnerImage = undefined;
    auth.account.profile.partnerAvatar = undefined;
    auth.account.updatedAt = Date.now();
    saveAccounts();
    return res.json({ profile: auth.account.profile });
  });

  // Chat Abuse Reporting (available to any authenticated player)
  app.post('/api/reports', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }

    const reportedPlayerId = sanitizeText(String(req.body?.reportedPlayerId || ''), 48);
    const messageId = sanitizeText(String(req.body?.messageId || ''), 48);
    const messageText = sanitizeText(String(req.body?.messageText || ''), 160);
    const roomId = (req.body?.roomId || 'boulevard') as RoomId;
    const reason = sanitizeText(String(req.body?.reason || 'شتم أو إساءة في الشات'), 120);

    if (!reportedPlayerId || !messageText) {
      return res.status(400).json({ error: 'بيانات البلاغ غير مكتملة.' });
    }
    if (reportedPlayerId === auth.account.playerId) {
      return res.status(400).json({ error: 'لا يمكنك الإبلاغ عن نفسك.' });
    }

    const reportedAcc = accountsById.get(reportedPlayerId);
    const report: ChatReport = {
      id: `rep_${crypto.randomBytes(5).toString('hex')}`,
      reporterId: auth.account.playerId,
      reporterName: auth.account.profile.name,
      reportedPlayerId,
      reportedPlayerName:
        reportedAcc?.profile.name ||
        sanitizeText(String(req.body?.reportedPlayerName || 'لاعب'), 20),
      messageId,
      messageText,
      roomId: ROOM_SPAWNS[roomId] ? roomId : 'boulevard',
      reason: reason || 'شتم أو إساءة في الشات',
      status: 'pending',
      createdAt: Date.now(),
    };

    chatReports.push(report);
    saveReports();

    // Notify all currently connected Admins and Officers in real time
    for (const conn of clients.values()) {
      if (!conn.playerId || conn.ws.readyState !== WebSocket.OPEN) continue;
      const viewerAcc = accountsById.get(conn.playerId);
      if (viewerAcc?.profile.role === 'admin' || viewerAcc?.profile.role === 'officer') {
        sendJson(conn.ws, { type: 'admin:report', report });
      }
    }

    return res.status(201).json({ ok: true, report });
  });

  function isPlayerOnline(playerId: string): boolean {
    for (const conn of clients.values()) {
      if (conn.playerId === playerId && conn.ws.readyState === WebSocket.OPEN) {
        return true;
      }
    }
    return false;
  }

  function buildModerationSummary(acc: StoredAccount, includeMaskedEmail: boolean): ModerationPlayerSummary {
    refreshPrisonStatus(acc);
    return {
      playerId: acc.playerId,
      name: acc.profile.name,
      email: includeMaskedEmail ? maskEmail(acc.email) : '',
      isRootAdmin: acc.email === ADMIN_EMAIL,
      role: acc.profile.role || 'player',
      inPrison: Boolean(acc.profile.inPrison),
      banReason: acc.profile.banReason,
      bannedUntil: acc.profile.bannedUntil,
      sanil: acc.profile.sanil,
      gems: acc.profile.gems ?? 0,
      level: acc.profile.level ?? 1,
      previousNames: acc.profile.previousNames || [],
      createdAt: acc.profile.createdAt || acc.createdAt,
      lastLoginAt: acc.profile.lastLoginAt || acc.updatedAt,
      online: isPlayerOnline(acc.playerId),
    };
  }

  // Admin-only dashboard
  app.get('/api/admin/dashboard', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'لوحة التحكم خاصة بالأدمن فقط.' });
    }
    const players = Array.from(accountsById.values())
      .map((a) => buildModerationSummary(a, true))
      .sort((a, b) => Number(b.online) - Number(a.online));
    const reports = [...chatReports].sort((a, b) => b.createdAt - a.createdAt);
    const logs = [...adminLogs].sort((a, b) => b.createdAt - a.createdAt);
    return res.json({ players, reports, logs });
  });

  // Admin-only ID lookup (masked email ONLY, no passwords/secrets)
  app.get('/api/admin/lookup/:playerId', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'البحث بالإيدي متاح للأدمن فقط.' });
    }
    const targetId = sanitizeText(String(req.params.playerId || ''), 48);
    const target = accountsById.get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على لاعب بهذا الإيدي.' });
    }
    return res.json({ player: buildModerationSummary(target, true) });
  });

  // Admin-only single-use password reset link generator
  app.post('/api/admin/reset-link', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'هذه الصلاحية للأدمن فقط.' });
    }
    const targetId = sanitizeText(String(req.body?.playerId || ''), 48);
    const reason = sanitizeText(String(req.body?.reason || ''), 120);
    if (!reason) {
      return res.status(400).json({ error: 'يجب كتابة سبب إصدار رابط استعادة كلمة المرور.' });
    }
    const target = accountsById.get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على لاعب بهذا الإيدي.' });
    }
    const rawResetToken = crypto.randomBytes(24).toString('hex');
    const expiresAt = Date.now() + RESET_TOKEN_TTL_MS;
    resetTokens.set(hashToken(rawResetToken), {
      playerId: target.playerId,
      expiresAt,
    });
    recordAdminLog({
      action: 'reset_link',
      adminId: auth.account.playerId,
      adminName: auth.account.profile.name,
      targetId: target.playerId,
      targetName: target.profile.name,
      reason,
    });
    const host = String(req.headers['x-forwarded-host'] || req.headers.host || 'localhost:3000');
    const proto = req.secure || String(req.headers['x-forwarded-proto'] || '').includes('https') ? 'https' : 'http';
    const resetUrl = `${proto}://${host}/?resetToken=${rawResetToken}`;
    return res.json({ ok: true, resetUrl, expiresAt });
  });

  // Officer patrol dashboard (reports + player IDs, no user emails exposed)
  app.get('/api/officer/dashboard', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.account.profile.role !== 'officer' && auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'هذه اللوحة مخصصة للضباط والأدمن فقط.' });
    }
    const players = Array.from(accountsById.values())
      .map((a) => buildModerationSummary(a, false))
      .sort((a, b) => Number(b.online) - Number(a.online));
    const reports = [...chatReports].sort((a, b) => b.createdAt - a.createdAt);
    return res.json({ players, reports });
  });

  // Jail / Ban by Player ID (Admin & Officer)
  app.post('/api/moderation/jail', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    const callerRole = auth.account.profile.role;
    if (callerRole !== 'admin' && callerRole !== 'officer') {
      return res.status(403).json({ error: 'غير مسموح لك بتنفيذ الحظر.' });
    }

    const targetId = sanitizeText(String(req.body?.playerId || ''), 48);
    const reason =
      sanitizeText(String(req.body?.reason || ''), 120) || 'مخالفة القوانين والشتم في الشات';
    const durationMinutes = Number(req.body?.durationMinutes || 0);

    const target = accountsById.get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على لاعب بهذا الإيدي.' });
    }
    if (target.playerId === auth.account.playerId) {
      return res.status(400).json({ error: 'لا يمكنك حظر نفسك.' });
    }
    if (target.profile.role === 'admin') {
      return res.status(403).json({ error: 'لا يمكن حظر أو سجن أدمن اللعبة.' });
    }
    if (callerRole === 'officer' && target.profile.role === 'officer') {
      return res.status(403).json({ error: 'لا يمكن للضابط حظر ضابط آخر.' });
    }

    const bannedUntil =
      Number.isFinite(durationMinutes) && durationMinutes > 0
        ? Date.now() + Math.min(durationMinutes, 10080) * 60 * 1000
        : undefined;

    target.profile.inPrison = true;
    target.profile.banReason = reason;
    target.profile.bannedUntil = bannedUntil;
    target.updatedAt = Date.now();
    saveAccounts();
    recordAdminLog({
      action: 'jail',
      adminId: auth.account.playerId,
      adminName: auth.account.profile.name,
      targetId: target.playerId,
      targetName: target.profile.name,
      reason,
    });

    // Mark related pending reports as actioned
    let reportsChanged = false;
    for (const r of chatReports) {
      if (r.reportedPlayerId === targetId && r.status === 'pending') {
        r.status = 'actioned';
        reportsChanged = true;
      }
    }
    if (reportsChanged) saveReports();

    // Immediately remove from non-prison room and force online target into prison over WebSocket
    for (const conn of clients.values()) {
      if (conn.playerId === targetId && conn.ws.readyState === WebSocket.OPEN) {
        if (conn.roomId && conn.roomId !== 'prison') {
          removePlayerFromCurrentRoom(conn);
        }
        sendJson(conn.ws, { type: 'player:jailed', reason, bannedUntil });
      }
    }

    return res.json({
      ok: true,
      playerId: target.playerId,
      name: target.profile.name,
      inPrison: true,
    });
  });

  // Unjail / Release from Prison (Admin-only, requires clear reason)
  app.post('/api/moderation/unjail', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'فك الحظر متاح للأدمن فقط.' });
    }
    const targetId = sanitizeText(String(req.body?.playerId || ''), 48);
    const reason = sanitizeText(String(req.body?.reason || ''), 120);
    const reportId = sanitizeText(String(req.body?.reportId || ''), 48) || undefined;
    if (!reason) {
      return res.status(400).json({ error: 'يجب كتابة سبب واضح لفك الحظر عن اللاعب.' });
    }
    const target = accountsById.get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على اللاعب.' });
    }
    target.profile.inPrison = false;
    target.profile.banReason = undefined;
    target.profile.bannedUntil = undefined;
    target.updatedAt = Date.now();
    saveAccounts();
    recordAdminLog({
      action: 'unjail',
      adminId: auth.account.playerId,
      adminName: auth.account.profile.name,
      targetId: target.playerId,
      targetName: target.profile.name,
      reason,
      reportId,
    });

    for (const conn of clients.values()) {
      if (conn.playerId === targetId && conn.ws.readyState === WebSocket.OPEN) {
        sendJson(conn.ws, { type: 'player:unjailed' });
      }
    }

    return res.json({ ok: true, playerId: target.playerId });
  });

  // Appoint or remove Officer / Admin role (Admin-only)
  app.post('/api/admin/set-role', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'تعيين الرتب خاص بالأدمن فقط.' });
    }
    const targetId = sanitizeText(String(req.body?.playerId || ''), 48);
    const rawRole = req.body?.role;
    const nextRole: UserRole =
      rawRole === 'admin' ? 'admin' : rawRole === 'officer' ? 'officer' : 'player';
    const target = accountsById.get(targetId);
    if (!target) {
      return res.status(404).json({ error: 'لم يتم العثور على اللاعب.' });
    }
    if (target.email === ADMIN_EMAIL || target.playerId === auth.account.playerId) {
      return res.status(400).json({ error: 'لا يمكن تغيير رتبة الأدمن الرئيسي.' });
    }
    target.profile.role = nextRole;
    if (nextRole === 'admin') {
      target.profile.inPrison = false;
      target.profile.banReason = undefined;
      target.profile.bannedUntil = undefined;
      if (!target.profile.profileColor || target.profile.profileColor === '#D4A754') {
        target.profile.profileColor = '#6D101B';
      }
    }
    target.updatedAt = Date.now();
    saveAccounts();
    const roleReason = sanitizeText(String(req.body?.reason || 'تعيين صلاحيات من لوحة الأدمن'), 120);
    recordAdminLog({
      action: 'set_role',
      adminId: auth.account.playerId,
      adminName: auth.account.profile.name,
      targetId: target.playerId,
      targetName: target.profile.name,
      reason: `${roleReason} (${nextRole})`,
    });

    // Sync updated role to target player & their room if online
    for (const conn of clients.values()) {
      if (conn.playerId === targetId && conn.ws.readyState === WebSocket.OPEN) {
        sendJson(conn.ws, { type: 'role:updated', role: nextRole });
        if (conn.roomId) {
          const room = getRoom(conn.roomId);
          const rp = room.players.get(targetId);
          if (rp) {
            rp.role = nextRole;
            if (nextRole === 'admin') rp.inPrison = false;
            broadcastToRoom(conn.roomId, {
              type: 'player:updated',
              playerId: targetId,
              avatar: rp.avatar,
              name: rp.name,
              role: nextRole,
              level: rp.level,
              holdingRod: rp.holdingRod,
              profileImage: rp.profileImage,
              profileColor: rp.profileColor,
              bio: rp.bio,
              partnerId: rp.partnerId,
              partnerName: rp.partnerName,
              partnerImage: rp.partnerImage,
              partnerAvatar: rp.partnerAvatar,
            });
          }
        }
      }
    }

    return res.json({ ok: true, playerId: targetId, role: nextRole });
  });

  // Dismiss chat report (Admin or Officer)
  app.post('/api/admin/reports/:id/dismiss', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth.account.profile.role !== 'admin' && auth.account.profile.role !== 'officer') {
      return res.status(403).json({ error: 'غير مصرح لك.' });
    }
    const rep = chatReports.find((r) => r.id === req.params.id);
    if (rep) {
      rep.status = 'dismissed';
      saveReports();
    }
    return res.json({ ok: true });
  });

  // Broadcast live side announcement to all connected players (Admin only, 15s TTL)
  app.post('/api/admin/announce', (req, res) => {
    const auth = authenticateRequest(req);
    if (!auth) return res.status(401).json({ error: 'غير مسجل الدخول.' });
    if (auth.fromCookie && !verifyMutationOrigin(req)) {
      return res.status(403).json({ error: 'طلب غير مصرح به.' });
    }
    if (auth.account.profile.role !== 'admin') {
      return res.status(403).json({ error: 'ميزة الإعلان الجانبي متاحة للأدمن فقط.' });
    }
    const text = sanitizeText(String(req.body?.text || ''), 140);
    if (!text) {
      return res.status(400).json({ error: 'اكتب نص الإعلان أولاً.' });
    }
    const customName =
      typeof req.body?.senderName === 'string' ? cleanDisplayName(req.body.senderName) : '';
    const savedPersona = auth.account.profile.announcementPersona;
    const senderName = customName || savedPersona?.name || auth.account.profile.name;
    const senderImage = isSafeProfileImage(req.body?.senderImage)
      ? req.body.senderImage
      : savedPersona?.image || auth.account.profile.profileImage;

    auth.account.profile.announcementPersona = {
      name: senderName,
      image: senderImage,
    };
    saveAccounts();

    const announcement: AdminAnnouncement = {
      id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      senderId: auth.account.playerId,
      senderName,
      senderAvatar: auth.account.profile.avatar,
      senderImage,
      text,
      createdAt: Date.now(),
    };
    latestAnnouncement = { data: announcement, expiresAt: Date.now() + 15000 };
    broadcastToAllClients({ type: 'admin:announcement', announcement });
    return res.json({ ok: true, announcement });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({
    server,
    path: '/ws',
    verifyClient: ({ origin, req }, done) => {
      if (!origin) return done(true);
      const forwardedHost = req.headers['x-forwarded-host'];
      const host = (Array.isArray(forwardedHost) ? forwardedHost[0] : forwardedHost)?.split(',')[0].trim()
        || req.headers.host;
      const forwardedProto = req.headers['x-forwarded-proto'];
      const protocol = (Array.isArray(forwardedProto) ? forwardedProto[0] : forwardedProto)?.split(',')[0].trim()
        || 'http';
      const sameOrigin = origin === `${protocol}://${host}`;
      const allowed = sameOrigin || APP_ORIGINS.has(origin);
      done(allowed, allowed ? undefined : 403, allowed ? undefined : 'Origin not allowed.');
    },
  });

  wss.on('connection', (ws) => {
    const conn: ClientConnection = {
      ws,
      playerId: null,
      roomId: null,
      isAlive: true,
    };
    clients.set(ws, conn);

    ws.on('pong', () => {
      conn.isAlive = true;
    });

    ws.on('message', (data) => {
      let msg: ClientMessage;
      try {
        msg = JSON.parse(data.toString()) as ClientMessage;
      } catch {
        return;
      }

      if (msg.type === 'room:join') {
        let roomId = msg.roomId;
        if (!ROOM_SPAWNS[roomId]) return;

        removePlayerFromCurrentRoom(conn);

        const playerId = sanitizeText(msg.player.id, 48) || String(crypto.randomInt(100000, 999999));
        const registered = accountsById.get(playerId);
        if (registered) {
          refreshPrisonStatus(registered);
        }
        const authoritativeRole: UserRole = registered?.profile.role || 'player';
        const isJailed = Boolean(registered?.profile.inPrison);

        if (isJailed && roomId !== 'prison') {
          roomId = 'prison';
          sendJson(ws, {
            type: 'room:denied',
            message: 'أنت مسجون حالياً ولا يمكنك مغادرة السجن حتى فك الحظر من الأدمن.',
            forcedRoomId: 'prison',
          });
        } else if (
          roomId === 'prison' &&
          !isJailed &&
          authoritativeRole !== 'admin'
        ) {
          roomId = 'boulevard';
          sendJson(ws, {
            type: 'room:denied',
            message: 'أوضة السجن مخصصة للمسجونين والأدمن فقط.',
            forcedRoomId: 'boulevard',
          });
        }

        const spawn = ROOM_SPAWNS[roomId];
        const playerName = registered
          ? registered.profile.name
          : cleanDisplayName(msg.player.name || '') || 'لاعب';

        const joinedPlayer: PlayerState = {
          id: playerId,
          name: playerName,
          role: authoritativeRole,
          inPrison: isJailed,
          level: registered ? registered.profile.level : msg.player.level || 1,
          holdingRod: registered ? registered.profile.equippedRod : msg.player.holdingRod || 'none',
          mood: registered ? registered.profile.mood || 'none' : msg.player.mood || 'none',
          roomId,
          x: spawn.x,
          y: spawn.y,
          direction: 'SE',
          pose: 'idle',
          avatar: msg.player.avatar,
          profileImage: isSafeProfileImage(msg.player.profileImage)
            ? msg.player.profileImage
            : undefined,
          profileColor:
            typeof msg.player.profileColor === 'string'
              ? sanitizeText(msg.player.profileColor, 24)
              : undefined,
          bio:
            typeof msg.player.bio === 'string'
              ? sanitizeText(msg.player.bio, 100)
              : undefined,
          partnerId: registered ? registered.profile.partnerId : msg.player.partnerId,
          partnerName: registered ? registered.profile.partnerName : msg.player.partnerName,
          partnerImage: registered ? registered.profile.partnerImage : msg.player.partnerImage,
          partnerAvatar: registered ? registered.profile.partnerAvatar : msg.player.partnerAvatar,
        };

        conn.playerId = playerId;
        conn.roomId = roomId;

        const room = getRoom(roomId);
        room.players.set(playerId, joinedPlayer);

        if (roomId === 'apartment' && Array.isArray(msg.apartmentLayout)) {
          room.apartmentLayout = msg.apartmentLayout.slice(0, 60);
        }

        // Send full current room state to joining player
        sendJson(ws, {
          type: 'room:state',
          roomId,
          players: Array.from(room.players.values()),
          messages: room.messages.slice(-25),
          apartmentLayout: room.apartmentLayout,
        });

        // Notify others in room + sync strictly isolated private 1-on-1 DMs & phone state
        broadcastToRoom(
          roomId,
          { type: 'player:joined', player: joinedPlayer },
          playerId
        );
        const onlineFriends = getAllOnlineFriends();
        const myBlocked = registered?.profile.blockedIds || [];
        const myPrivateDms = privateDms
          .filter((m) => m.fromId === playerId || m.toId === playerId)
          .slice(-100);
        sendJson(ws, {
          type: 'phone:state',
          posts: fbPosts.slice(0, 50),
          onlineFriends,
          dmMessages: myPrivateDms,
          blockedIds: myBlocked,
        });
        broadcastToAllClients({
          type: 'phone:online_list',
          onlineFriends,
        });
        if (latestAnnouncement && latestAnnouncement.expiresAt > Date.now()) {
          sendJson(ws, { type: 'admin:announcement', announcement: latestAnnouncement.data });
        } else {
          latestAnnouncement = null;
        }
        return;
      }

      if (!conn.roomId || !conn.playerId) return;
      const room = getRoom(conn.roomId);
      const player = room.players.get(conn.playerId);
      if (!player) return;

      if (msg.type === 'player:move') {
        const x = Math.max(0, Math.min(21, Math.round(msg.x)));
        const y = Math.max(0, Math.min(21, Math.round(msg.y)));
        player.x = x;
        player.y = y;
        player.direction = msg.direction;
        player.pose = 'idle';
        player.seatId = undefined;

        broadcastToRoom(
          conn.roomId,
          {
            type: 'player:moved',
            playerId: player.id,
            x,
            y,
            direction: msg.direction,
          },
          player.id
        );
        return;
      }

      if (msg.type === 'player:pose') {
        player.pose = msg.pose;
        if (msg.direction) player.direction = msg.direction;
        player.seatId = msg.seatId;
        player.emote = msg.emote ? sanitizeText(msg.emote, 8) : undefined;
        player.emoteUntil = msg.emote ? Date.now() + 2600 : undefined;

        broadcastToRoom(
          conn.roomId,
          {
            type: 'player:posed',
            playerId: player.id,
            pose: player.pose,
            direction: player.direction,
            seatId: player.seatId,
            emote: player.emote,
            emoteUntil: player.emoteUntil,
          },
          player.id
        );
        return;
      }

      if (msg.type === 'player:chat') {
        const text = sanitizeText(msg.text, 140);
        if (!text) return;
        const clientMsgId =
          typeof msg.clientMsgId === 'string' ? sanitizeText(msg.clientMsgId, 48) : undefined;
        const bubble: ChatBubble = {
          id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
          clientMsgId,
          playerId: player.id,
          playerName: player.name,
          text,
          roomId: conn.roomId,
          timestamp: Date.now(),
        };
        room.messages.push(bubble);
        if (room.messages.length > 40) {
          room.messages = room.messages.slice(-40);
        }

        broadcastToRoom(conn.roomId, {
          type: 'chat:message',
          message: bubble,
        });
        return;
      }

      if (msg.type === 'player:avatar') {
        const registered = accountsById.get(player.id);
        const lockedGender = registered?.profile.avatar.gender || player.avatar.gender;
        player.avatar = sanitizeAvatarInput(msg.avatar, lockedGender);
        const cleanName = cleanDisplayName(msg.name || '');
        if (cleanName.length >= 2) {
          const norm = normalizeCharacterName(cleanName);
          if (!findAccountByNormalizedName(norm, player.id)) {
            player.name = cleanName;
          }
        }
        if (msg.profileImage !== undefined) {
          player.profileImage = isSafeProfileImage(msg.profileImage)
            ? msg.profileImage
            : undefined;
        }
        if (msg.profileColor !== undefined) {
          player.profileColor = sanitizeText(msg.profileColor, 24) || undefined;
        }
        if (msg.bio !== undefined) {
          player.bio = sanitizeText(msg.bio, 100);
        }
        if (msg.holdingRod === 'none' || msg.holdingRod === 'wood' || msg.holdingRod === 'gold') {
          player.holdingRod = msg.holdingRod;
        }
        if (typeof msg.level === 'number' && Number.isFinite(msg.level)) {
          player.level = Math.max(1, Math.floor(msg.level));
        }
        if (registered) {
          player.role = registered.profile.role;
          player.level = registered.profile.level;
          player.holdingRod = registered.profile.equippedRod;
          player.partnerId = registered.profile.partnerId;
          player.partnerName = registered.profile.partnerName;
          player.partnerImage = registered.profile.partnerImage;
          player.partnerAvatar = registered.profile.partnerAvatar;
        }
        broadcastToRoom(
          conn.roomId,
          {
            type: 'player:updated',
            playerId: player.id,
            avatar: player.avatar,
            name: player.name,
            role: player.role,
            level: player.level,
            holdingRod: player.holdingRod,
            profileImage: player.profileImage,
            profileColor: player.profileColor,
            bio: player.bio,
            partnerId: player.partnerId,
            partnerName: player.partnerName,
            partnerImage: player.partnerImage,
            partnerAvatar: player.partnerAvatar,
          },
          player.id
        );
        return;
      }

      if (msg.type === 'apartment:update' && conn.roomId === 'apartment') {
        room.apartmentLayout = msg.layout.slice(0, 60);
        broadcastToRoom(
          'apartment',
          { type: 'apartment:updated', layout: room.apartmentLayout },
          player.id
        );
        return;
      }

      if (msg.type === 'admin:announce') {
        const registered = accountsById.get(player.id);
        if (registered?.profile.role !== 'admin') return;
        const text = sanitizeText(msg.text, 140);
        if (!text) return;
        const customName =
          typeof msg.senderName === 'string' ? cleanDisplayName(msg.senderName) : '';
        const savedPersona = registered.profile.announcementPersona;
        const senderName = customName || savedPersona?.name || registered.profile.name;
        const senderImage = isSafeProfileImage(msg.senderImage)
          ? msg.senderImage
          : savedPersona?.image || registered.profile.profileImage;
        registered.profile.announcementPersona = {
          name: senderName,
          image: senderImage,
        };
        saveAccounts();
        const announcement: AdminAnnouncement = {
          id: `ann_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          senderId: player.id,
          senderName,
          senderAvatar: registered.profile.avatar,
          senderImage,
          text,
          createdAt: Date.now(),
        };
        latestAnnouncement = { data: announcement, expiresAt: Date.now() + 15000 };
        broadcastToAllClients({ type: 'admin:announcement', announcement });
        return;
      }

      if (msg.type === 'player:mood') {
        const mood = VALID_MOODS.has(msg.mood) ? msg.mood : 'none';
        player.mood = mood;
        const reg = accountsById.get(player.id);
        if (reg) {
          reg.profile.mood = mood;
          saveAccounts();
        }
        broadcastToRoom(conn.roomId, {
          type: 'player:mood_updated',
          playerId: player.id,
          mood,
        });
        return;
      }

      if (msg.type === 'house:invite') {
        const targetId = sanitizeText(String(msg.toPlayerId || ''), 32);
        if (!targetId || targetId === player.id) return;
        for (const c of clients.values()) {
          if (c.playerId === targetId && c.ws.readyState === WebSocket.OPEN) {
            sendJson(c.ws, {
              type: 'house:invited',
              fromId: player.id,
              fromName: player.name,
            });
          }
        }
        return;
      }

      if (msg.type === 'gift:buy') {
        const reg = accountsById.get(player.id);
        const giftDef = GIFT_CATALOG.find((g) => g.id === msg.giftId);
        if (!reg || !giftDef) return;
        if (reg.profile.sanil < giftDef.priceCoins) {
          sendJson(ws, {
            type: 'gift:state',
            sanil: reg.profile.sanil,
            giftInventory: reg.profile.giftInventory || {},
            receivedGifts: reg.profile.receivedGifts || [],
            notice: 'رصيدك من الذهب غير كافٍ لشراء هذه الهدية.',
          });
          return;
        }
        reg.profile.sanil -= giftDef.priceCoins;
        const inv = { ...(reg.profile.giftInventory || {}) };
        inv[giftDef.id] = (inv[giftDef.id] || 0) + 1;
        reg.profile.giftInventory = inv;
        saveAccounts();
        sendJson(ws, {
          type: 'gift:state',
          sanil: reg.profile.sanil,
          giftInventory: inv,
          receivedGifts: reg.profile.receivedGifts || [],
          notice: `اشتريت ${giftDef.name} وإضيفت لحقيبتك!`,
        });
        return;
      }

      if (msg.type === 'gift:send') {
        const senderAcc = accountsById.get(player.id);
        const targetId = sanitizeText(String(msg.toPlayerId || ''), 32);
        const targetAcc = accountsById.get(targetId);
        const giftDef = GIFT_CATALOG.find((g) => g.id === msg.giftId);
        if (!senderAcc || !targetAcc || !giftDef || targetId === player.id) return;

        const senderInv = { ...(senderAcc.profile.giftInventory || {}) };
        const ownedCount = senderInv[giftDef.id] || 0;
        if (ownedCount > 0) {
          senderInv[giftDef.id] = ownedCount - 1;
        } else if (msg.buyIfEmpty && senderAcc.profile.sanil >= giftDef.priceCoins) {
          senderAcc.profile.sanil -= giftDef.priceCoins;
        } else {
          sendJson(ws, {
            type: 'gift:state',
            sanil: senderAcc.profile.sanil,
            giftInventory: senderInv,
            receivedGifts: senderAcc.profile.receivedGifts || [],
            notice: 'لا تملك هذه الهدية في حقيبتك ورصيدك غير كافٍ.',
          });
          return;
        }
        senderAcc.profile.giftInventory = senderInv;

        const entry: ReceivedGiftEntry = {
          id: `gift_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          giftId: giftDef.id as GiftId,
          giftName: giftDef.name,
          fromId: senderAcc.playerId,
          fromName: senderAcc.profile.name,
          receivedAt: Date.now(),
        };
        const targetReceived = [entry, ...(targetAcc.profile.receivedGifts || [])].slice(0, 80);
        targetAcc.profile.receivedGifts = targetReceived;
        saveAccounts();

        sendJson(ws, {
          type: 'gift:state',
          sanil: senderAcc.profile.sanil,
          giftInventory: senderInv,
          receivedGifts: senderAcc.profile.receivedGifts || [],
          notice: `تم إرسال ${giftDef.name} إلى ${targetAcc.profile.name} بنجاح!`,
        });

        for (const c of clients.values()) {
          if (c.playerId === targetId && c.ws.readyState === WebSocket.OPEN) {
            sendJson(c.ws, {
              type: 'gift:received',
              entry,
              receivedGifts: targetReceived,
            });
          }
        }
        return;
      }

      if (msg.type === 'phone:get_online') {
        sendJson(ws, {
          type: 'phone:online_list',
          onlineFriends: getAllOnlineFriends(),
        });
        return;
      }

      if (msg.type === 'phone:block' || msg.type === 'phone:unblock') {
        const reg = accountsById.get(player.id);
        const targetId = sanitizeText(String(msg.targetId || ''), 32);
        if (!reg || !targetId || targetId === player.id) return;
        const set = new Set(reg.profile.blockedIds || []);
        if (msg.type === 'phone:block') {
          set.add(targetId);
        } else {
          set.delete(targetId);
        }
        reg.profile.blockedIds = Array.from(set).slice(0, 200);
        saveAccounts();
        sendJson(ws, {
          type: 'phone:blocked_updated',
          blockedIds: reg.profile.blockedIds,
        });
        return;
      }

      if (msg.type === 'phone:dm') {
        const targetId = sanitizeText(String(msg.toPlayerId || ''), 32);
        const text = sanitizeText(String(msg.text || ''), 280);
        const safeImage = isSafeProfileImage(msg.image) ? msg.image : undefined;
        if (!targetId || (!text && !safeImage) || targetId === player.id) return;

        const senderAcc = accountsById.get(player.id);
        const targetAcc = accountsById.get(targetId);
        if ((senderAcc?.profile.blockedIds || []).includes(targetId)) {
          sendJson(ws, {
            type: 'phone:dm_error',
            error: 'قمت بحظر هذا اللاعب. قم بفك الحظر أولاً لإرسال رسالة.',
          });
          return;
        }
        if ((targetAcc?.profile.blockedIds || []).includes(player.id)) {
          sendJson(ws, {
            type: 'phone:dm_error',
            error: 'لا يمكنك إرسال رسالة لهذا المستخدم حالياً.',
          });
          return;
        }

        const onlineList = getAllOnlineFriends();
        const targetOnline = onlineList.find((f) => f.id === targetId);
        const toName = targetOnline?.name || targetAcc?.profile.name || `لاعب #${targetId}`;
        const clientMsgId =
          typeof msg.clientMsgId === 'string' ? sanitizeText(msg.clientMsgId, 48) : undefined;
        const dm: PhoneDirectMessage = {
          id: `dm_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          clientMsgId,
          fromId: player.id,
          fromName: player.name,
          toId: targetId,
          toName,
          text,
          image: safeImage,
          createdAt: Date.now(),
        };
        // Persist strictly private 1-on-1 DM (never sent to room chat, bubbles, or admin endpoints)
        privateDms.push(dm);
        if (privateDms.length > 500) {
          privateDms = privateDms.slice(-500);
        }
        savePrivateDms();

        // Deliver ONLY to the sender and recipient
        for (const c of clients.values()) {
          if ((c.playerId === targetId || c.playerId === player.id) && c.ws.readyState === WebSocket.OPEN) {
            sendJson(c.ws, { type: 'phone:dm_message', message: dm });
          }
        }
        return;
      }

      if (msg.type === 'phone:fb_post') {
        const text = sanitizeText(String(msg.text || ''), 320);
        if (!text) return;
        const post: PhoneFbPost = {
          id: `fb_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
          authorId: player.id,
          authorName: player.name,
          authorAvatar: player.avatar,
          authorImage: player.profileImage,
          authorRole: player.role,
          text,
          likes: [],
          comments: [],
          createdAt: Date.now(),
        };
        fbPosts.unshift(post);
        if (fbPosts.length > 50) {
          fbPosts = fbPosts.slice(0, 50);
        }
        saveSocialFeed();
        broadcastToAllClients({ type: 'phone:fb_posted', post });
        return;
      }

      if (msg.type === 'phone:fb_like') {
        const post = fbPosts.find((p) => p.id === msg.postId);
        if (!post) return;
        const idx = post.likes.indexOf(player.id);
        if (idx === -1) {
          post.likes.push(player.id);
        } else {
          post.likes.splice(idx, 1);
        }
        saveSocialFeed();
        broadcastToAllClients({ type: 'phone:fb_updated', post });
        return;
      }

      if (msg.type === 'phone:fb_comment') {
        const post = fbPosts.find((p) => p.id === msg.postId);
        const text = sanitizeText(String(msg.text || ''), 180);
        if (!post || !text) return;
        const comment: PhoneFbComment = {
          id: `fbc_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          authorId: player.id,
          authorName: player.name,
          text,
          createdAt: Date.now(),
        };
        post.comments.push(comment);
        if (post.comments.length > 30) {
          post.comments = post.comments.slice(-30);
        }
        saveSocialFeed();
        broadcastToAllClients({ type: 'phone:fb_updated', post });
      }
    });

    ws.on('close', () => {
      removePlayerFromCurrentRoom(conn);
      clients.delete(ws);
    });

    ws.on('error', () => {
      removePlayerFromCurrentRoom(conn);
      clients.delete(ws);
    });
  });

  // Heartbeat to prune stale sockets
  const interval = setInterval(() => {
    for (const [ws, conn] of clients.entries()) {
      if (!conn.isAlive) {
        removePlayerFromCurrentRoom(conn);
        clients.delete(ws);
        ws.terminate();
        continue;
      }
      conn.isAlive = false;
      ws.ping();
    }
  }, 30000);

  wss.on('close', () => clearInterval(interval));

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        watch:
          process.env.DISABLE_HMR === 'true'
            ? null
            : { ignored: ['**/.sanaland-data/**'] },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`SanaLand server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SanaLand server:', err);
  process.exit(1);
});
