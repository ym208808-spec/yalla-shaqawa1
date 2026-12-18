import type {
  AdminAnnouncement,
  FriendSearchResult,
  ModerationPlayerSummary,
  SaveProfile,
} from '../types/game';
import {
  loadProfile,
  loadSavedProfiles,
  saveProfile,
} from './storage';

const offlineMessage = 'هذه الميزة تحتاج لاعبين آخرين واتصالاً بالإنترنت.';

export async function checkCharacterNameAvailability(
  name: string,
  excludePlayerId?: string
): Promise<{ valid: boolean; available: boolean; reason?: string }> {
  const cleanName = name.trim();
  const valid = cleanName.length >= 2 && cleanName.length <= 16;
  const nameTaken = loadSavedProfiles().some(
    (profile) =>
      profile.playerId !== excludePlayerId &&
      profile.name.toLocaleLowerCase() === cleanName.toLocaleLowerCase()
  );
  return {
    valid,
    available: valid && !nameTaken,
    reason: !valid
      ? 'الاسم يجب أن يكون بين حرفين و16 حرفاً.'
      : nameTaken
        ? 'هذا الاسم مستخدم في ملف محلي آخر.'
        : undefined,
  };
}

export async function linkPartnerByQuery(
  _query: string
): Promise<{ ok: true; profile: SaveProfile } | { ok: false; error: string }> {
  return { ok: false, error: offlineMessage };
}

export async function unlinkPartner(): Promise<
  { ok: true; profile: SaveProfile } | { ok: false; error: string }
> {
  return { ok: false, error: offlineMessage };
}

export async function submitChatReport(_payload: {
  reportedPlayerId: string;
  reportedPlayerName: string;
  messageId: string;
  messageText: string;
  roomId: string;
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: offlineMessage };
}

export async function fetchModerationDashboard(_mode: 'admin' | 'officer'): Promise<{
  ok: boolean;
  players?: ModerationPlayerSummary[];
  reports?: import('../types/game').ChatReport[];
  logs?: import('../types/game').AdminAuditLog[];
  error?: string;
}> {
  return { ok: false, players: [], reports: [], logs: [], error: offlineMessage };
}

export async function jailPlayerById(
  _playerId: string,
  _reason: string,
  _durationMinutes = 0
): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: offlineMessage };
}

export async function unjailPlayerById(
  _playerId: string,
  _reason = 'مراجعة إدارية',
  _reportId?: string
): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: offlineMessage };
}

export async function setPlayerRoleById(
  _playerId: string,
  _role: 'player' | 'officer' | 'admin',
  _reason = 'تحديث صلاحيات من الأدمن'
): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: offlineMessage };
}

export async function dismissReportById(_reportId: string): Promise<boolean> {
  return false;
}

export async function changeCharacterName(
  newName: string
): Promise<{ ok: true; profile: SaveProfile } | { ok: false; error: string }> {
  const current = loadProfile();
  if (!current) return { ok: false, error: 'لم يتم العثور على ملف اللاعب المحلي.' };
  const oldName = current.name;
  const next = { ...current, name: newName };
  if (oldName !== newName) {
    next.previousNames = Array.from(new Set([...(current.previousNames || []), oldName]));
  }
  saveProfile(next);
  return { ok: true, profile: next };
}

export async function lookupPlayerById(_playerId: string): Promise<{
  ok: boolean;
  player?: ModerationPlayerSummary;
  error?: string;
}> {
  return { ok: false, error: offlineMessage };
}

export async function createPasswordResetLink(
  _playerId: string,
  _reason: string
): Promise<{ ok: boolean; resetUrl?: string; expiresAt?: number; error?: string }> {
  return { ok: false, error: offlineMessage };
}

export async function redeemPasswordResetToken(
  _token: string,
  _newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  return { ok: false, error: 'لا توجد كلمات مرور أو روابط استعادة في الدخول المحلي.' };
}

function toFriendResult(profile: SaveProfile, isFriend: boolean): FriendSearchResult {
  return {
    playerId: profile.playerId,
    name: profile.name,
    level: profile.level,
    bio: profile.bio,
    role: 'player',
    avatar: profile.avatar,
    profileImage: profile.profileImage,
    profileColor: profile.profileColor,
    mood: profile.mood,
    online: false,
    isFriend,
  };
}

export async function searchFriendsByQuery(query: string): Promise<{
  ok: boolean;
  results: FriendSearchResult[];
  error?: string;
}> {
  const profile = loadProfile();
  if (!profile) return { ok: true, results: [] };
  const q = query.trim().toLocaleLowerCase();
  const results = loadSavedProfiles()
    .filter(
      (candidate) =>
        candidate.playerId !== profile.playerId &&
        (candidate.name.toLocaleLowerCase().includes(q) ||
          candidate.playerId.includes(q))
    )
    .map((candidate) =>
      toFriendResult(candidate, (profile.friends || []).includes(candidate.playerId))
    );
  return { ok: true, results };
}

export async function fetchFriendsList(): Promise<{
  ok: boolean;
  friends: FriendSearchResult[];
}> {
  const profile = loadProfile();
  const friends = profile
    ? loadSavedProfiles()
        .filter((candidate) => (profile.friends || []).includes(candidate.playerId))
        .map((candidate) => toFriendResult(candidate, true))
    : [];
  return { ok: true, friends };
}

export async function addFriendById(targetId: string): Promise<{
  ok: boolean;
  friends?: string[];
  error?: string;
}> {
  const profile = loadProfile();
  if (!profile || !loadSavedProfiles().some((candidate) => candidate.playerId === targetId)) {
    return { ok: false, error: 'لا يوجد لاعب بهذا الاسم محفوظ في هذا المتصفح.' };
  }
  const friends = Array.from(new Set([...(profile.friends || []), targetId]));
  saveProfile({ ...profile, friends });
  return { ok: true, friends };
}

export async function removeFriendById(targetId: string): Promise<{
  ok: boolean;
  friends?: string[];
}> {
  const profile = loadProfile();
  if (!profile) return { ok: false };
  const friends = (profile.friends || []).filter((friendId) => friendId !== targetId);
  saveProfile({ ...profile, friends });
  return { ok: true, friends };
}

export async function sendAdminAnnouncement(payload: {
  text: string;
  senderName?: string;
  senderImage?: string;
}): Promise<{ ok: boolean; announcement?: AdminAnnouncement; error?: string }> {
  const profile = loadProfile();
  if (!profile) return { ok: false, error: 'لم يتم العثور على ملف اللاعب المحلي.' };
  return {
    ok: true,
    announcement: {
      id: `local_${Date.now()}`,
      senderId: profile.playerId,
      senderName: payload.senderName || profile.name,
      senderAvatar: profile.avatar,
      senderImage: payload.senderImage,
      text: payload.text,
      createdAt: Date.now(),
    },
  };
}
