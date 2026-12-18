import type { AuthSessionInfo, AvatarAppearance, SaveProfile } from '../types/game';
import { sanitizeLoadedProfile } from './storage';
import { apiUrl } from './apiUrl';

let inMemoryAuthToken: string | null = null;

function buildHeaders(hasJsonBody = false): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'SanaLand',
  };
  if (hasJsonBody) {
    headers['Content-Type'] = 'application/json';
  }
  if (inMemoryAuthToken) {
    headers.Authorization = `Bearer ${inMemoryAuthToken}`;
  }
  return headers;
}

export function clearMemoryAuthToken() {
  inMemoryAuthToken = null;
}

export async function checkEmailAvailability(
  email: string
): Promise<{ available: boolean; email?: string; error?: string }> {
  const res = await fetch(apiUrl('/api/auth/check-email'), {
    method: 'POST',
    credentials: 'include',
    headers: buildHeaders(true),
    body: JSON.stringify({ email }),
  });
  const data = (await res.json()) as {
    available?: boolean;
    email?: string;
    error?: string;
  };
  return {
    available: Boolean(res.ok && data.available),
    email: data.email,
    error: data.error,
  };
}

export async function checkCharacterNameAvailability(
  name: string,
  excludePlayerId?: string
): Promise<{ valid: boolean; available: boolean; reason?: string }> {
  const params = new URLSearchParams({ name });
  if (excludePlayerId) params.set('excludePlayerId', excludePlayerId);
  const res = await fetch(apiUrl(`/api/auth/check-name?${params.toString()}`), {
    method: 'GET',
    credentials: 'include',
    headers: buildHeaders(false),
  });
  if (!res.ok) {
    return { valid: false, available: false, reason: 'تعذر التحقق من الاسم حالياً.' };
  }
  const data = (await res.json()) as {
    valid?: boolean;
    available?: boolean;
    reason?: string;
  };
  return {
    valid: Boolean(data.valid),
    available: Boolean(data.available),
    reason: data.reason,
  };
}

export async function fetchCurrentSession(): Promise<AuthSessionInfo | null> {
  try {
    const res = await fetch(apiUrl('/api/auth/me'), {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { email: string; profile: Partial<SaveProfile> };
    const cleanProfile = sanitizeLoadedProfile(data.profile);
    if (!cleanProfile) return null;
    return { email: data.email, profile: cleanProfile };
  } catch {
    return null;
  }
}

export async function loginAccount(
  email: string,
  password: string
): Promise<{ ok: true; session: AuthSessionInfo } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/auth/login'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ email, password }),
    });
    const data = (await res.json()) as {
      email?: string;
      profile?: Partial<SaveProfile>;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.email || !data.profile) {
      return {
        ok: false,
        error: data.error || 'تعذر تسجيل الدخول، تأكد من البريد الإلكتروني وكلمة المرور.',
      };
    }
    if (data.token) inMemoryAuthToken = data.token;
    const cleanProfile = sanitizeLoadedProfile(data.profile);
    if (!cleanProfile) {
      return { ok: false, error: 'بيانات الحساب غير صالحة.' };
    }
    return {
      ok: true,
      session: { email: data.email, profile: cleanProfile, token: data.token },
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، حاول مجدداً.' };
  }
}

export async function registerAccount(payload: {
  email: string;
  password: string;
  name: string;
  avatar: AvatarAppearance;
}): Promise<{ ok: true; session: AuthSessionInfo } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/auth/register'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      email?: string;
      profile?: Partial<SaveProfile>;
      token?: string;
      error?: string;
    };
    if (!res.ok || !data.email || !data.profile) {
      return {
        ok: false,
        error: data.error || 'تعذر إنشاء الحساب، حاول مرة أخرى.',
      };
    }
    if (data.token) inMemoryAuthToken = data.token;
    const cleanProfile = sanitizeLoadedProfile(data.profile);
    if (!cleanProfile) {
      return { ok: false, error: 'تعذر تهيئة ملف الشخصية.' };
    }
    return {
      ok: true,
      session: { email: data.email, profile: cleanProfile, token: data.token },
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم، حاول مجدداً.' };
  }
}

export async function saveServerProfile(
  patch: Omit<Partial<SaveProfile>, 'profileImage'> & { profileImage?: string | null }
): Promise<{ ok: true; profile: SaveProfile } | { ok: false; error: string; status?: number }> {
  try {
    const res = await fetch(apiUrl('/api/profile'), {
      method: 'PUT',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify(patch),
    });
    const data = (await res.json()) as {
      profile?: Partial<SaveProfile>;
      error?: string;
    };
    if (!res.ok || !data.profile) {
      return {
        ok: false,
        status: res.status,
        error: data.error || 'تعذر حفظ التعديلات.',
      };
    }
    const cleanProfile = sanitizeLoadedProfile(data.profile);
    if (!cleanProfile) {
      return { ok: false, error: 'تعذر قراءة الملف المحدّث.' };
    }
    return { ok: true, profile: cleanProfile };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function logoutAccount(): Promise<void> {
  try {
    await fetch(apiUrl('/api/auth/logout'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
  } finally {
    inMemoryAuthToken = null;
  }
}

export async function linkPartnerByQuery(
  query: string
): Promise<{ ok: true; profile: SaveProfile } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/profile/partner'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ query }),
    });
    const data = (await res.json()) as { profile?: Partial<SaveProfile>; error?: string };
    if (!res.ok || !data.profile) {
      return { ok: false, error: data.error || 'تعذر ربط الشريك.' };
    }
    const clean = sanitizeLoadedProfile(data.profile);
    if (!clean) return { ok: false, error: 'بيانات غير صالحة.' };
    return { ok: true, profile: clean };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function unlinkPartner(): Promise<
  { ok: true; profile: SaveProfile } | { ok: false; error: string }
> {
  try {
    const res = await fetch(apiUrl('/api/profile/partner'), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as { profile?: Partial<SaveProfile>; error?: string };
    if (!res.ok || !data.profile) {
      return { ok: false, error: data.error || 'تعذر إلغاء الارتباط.' };
    }
    const clean = sanitizeLoadedProfile(data.profile);
    if (!clean) return { ok: false, error: 'بيانات غير صالحة.' };
    return { ok: true, profile: clean };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function submitChatReport(payload: {
  reportedPlayerId: string;
  reportedPlayerName: string;
  messageId: string;
  messageText: string;
  roomId: string;
  reason?: string;
}): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/reports'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch {
    return { ok: false, error: 'تعذر إرسال البلاغ.' };
  }
}

export async function fetchModerationDashboard(mode: 'admin' | 'officer'): Promise<{
  ok: boolean;
  players?: import('../types/game').ModerationPlayerSummary[];
  reports?: import('../types/game').ChatReport[];
  logs?: import('../types/game').AdminAuditLog[];
  error?: string;
}> {
  try {
    const endpoint = mode === 'admin' ? '/api/admin/dashboard' : '/api/officer/dashboard';
    const res = await fetch(apiUrl(endpoint), {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as {
      players?: import('../types/game').ModerationPlayerSummary[];
      reports?: import('../types/game').ChatReport[];
      logs?: import('../types/game').AdminAuditLog[];
      error?: string;
    };
    if (!res.ok) return { ok: false, error: data.error || 'تعذر جلب البيانات.' };
    return {
      ok: true,
      players: data.players || [],
      reports: data.reports || [],
      logs: data.logs || [],
    };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function jailPlayerById(
  playerId: string,
  reason: string,
  durationMinutes = 0
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/moderation/jail'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ playerId, reason, durationMinutes }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch {
    return { ok: false, error: 'تعذر تنفيذ الحظر.' };
  }
}

export async function unjailPlayerById(
  playerId: string,
  reason = 'مراجعة إدارية',
  reportId?: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/moderation/unjail'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ playerId, reason, reportId }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch {
    return { ok: false, error: 'تعذر فك الحظر.' };
  }
}

export async function setPlayerRoleById(
  playerId: string,
  role: 'player' | 'officer' | 'admin',
  reason = 'تحديث صلاحيات من الأدمن'
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/admin/set-role'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ playerId, role, reason }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch {
    return { ok: false, error: 'تعذر تحديث الرتبة.' };
  }
}

export async function dismissReportById(reportId: string): Promise<boolean> {
  try {
    const res = await fetch(apiUrl(`/api/admin/reports/${encodeURIComponent(reportId)}/dismiss`), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function changeCharacterName(
  newName: string
): Promise<{ ok: true; profile: SaveProfile } | { ok: false; error: string }> {
  try {
    const res = await fetch(apiUrl('/api/profile/change-name'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ newName }),
    });
    const data = (await res.json()) as { profile?: Partial<SaveProfile>; error?: string };
    if (!res.ok || !data.profile) {
      return { ok: false, error: data.error || 'تعذر تغيير الاسم.' };
    }
    const clean = sanitizeLoadedProfile(data.profile);
    if (!clean) return { ok: false, error: 'بيانات غير صالحة.' };
    return { ok: true, profile: clean };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function lookupPlayerById(playerId: string): Promise<{
  ok: boolean;
  player?: import('../types/game').ModerationPlayerSummary;
  error?: string;
}> {
  try {
    const res = await fetch(apiUrl(`/api/admin/lookup/${encodeURIComponent(playerId.trim())}`), {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as {
      player?: import('../types/game').ModerationPlayerSummary;
      error?: string;
    };
    if (!res.ok || !data.player) {
      return { ok: false, error: data.error || 'لم يتم العثور على هذا الإيدي.' };
    }
    return { ok: true, player: data.player };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function createPasswordResetLink(
  playerId: string,
  reason: string
): Promise<{ ok: boolean; resetUrl?: string; expiresAt?: number; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/admin/reset-link'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ playerId, reason }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      resetUrl?: string;
      expiresAt?: number;
      error?: string;
    };
    if (!res.ok || !data.resetUrl) {
      return { ok: false, error: data.error || 'تعذر إنشاء رابط إعادة التعيين.' };
    }
    return { ok: true, resetUrl: data.resetUrl, expiresAt: data.expiresAt };
  } catch {
    return { ok: false, error: 'تعذر الاتصال بالخادم.' };
  }
}

export async function redeemPasswordResetToken(
  token: string,
  newPassword: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/auth/reset-password'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ token, newPassword }),
    });
    const data = (await res.json()) as { ok?: boolean; error?: string };
    return { ok: res.ok && Boolean(data.ok), error: data.error };
  } catch {
    return { ok: false, error: 'تعذر إعادة تعيين كلمة المرور.' };
  }
}

export async function searchFriendsByQuery(query: string): Promise<{
  ok: boolean;
  results: import('../types/game').FriendSearchResult[];
  error?: string;
}> {
  try {
    const res = await fetch(apiUrl(`/api/friends/search?q=${encodeURIComponent(query.trim())}`), {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as {
      results?: import('../types/game').FriendSearchResult[];
      error?: string;
    };
    if (!res.ok) return { ok: false, results: [], error: data.error };
    return { ok: true, results: data.results || [] };
  } catch {
    return { ok: false, results: [], error: 'تعذر البحث حالياً.' };
  }
}

export async function fetchFriendsList(): Promise<{
  ok: boolean;
  friends: import('../types/game').FriendSearchResult[];
}> {
  try {
    const res = await fetch(apiUrl('/api/friends/list'), {
      method: 'GET',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as {
      friends?: import('../types/game').FriendSearchResult[];
    };
    if (!res.ok) return { ok: false, friends: [] };
    return { ok: true, friends: data.friends || [] };
  } catch {
    return { ok: false, friends: [] };
  }
}

export async function addFriendById(targetId: string): Promise<{
  ok: boolean;
  friends?: string[];
  error?: string;
}> {
  try {
    const res = await fetch(apiUrl('/api/friends/add'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify({ targetId }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      friends?: string[];
      error?: string;
    };
    return { ok: res.ok && Boolean(data.ok), friends: data.friends, error: data.error };
  } catch {
    return { ok: false, error: 'تعذر إضافة الصديق.' };
  }
}

export async function removeFriendById(targetId: string): Promise<{
  ok: boolean;
  friends?: string[];
}> {
  try {
    const res = await fetch(apiUrl(`/api/friends/${encodeURIComponent(targetId)}`), {
      method: 'DELETE',
      credentials: 'include',
      headers: buildHeaders(false),
    });
    const data = (await res.json()) as { friends?: string[] };
    return { ok: res.ok, friends: data.friends };
  } catch {
    return { ok: false };
  }
}

export async function sendAdminAnnouncement(payload: {
  text: string;
  senderName?: string;
  senderImage?: string;
}): Promise<{ ok: boolean; announcement?: import('../types/game').AdminAnnouncement; error?: string }> {
  try {
    const res = await fetch(apiUrl('/api/admin/announce'), {
      method: 'POST',
      credentials: 'include',
      headers: buildHeaders(true),
      body: JSON.stringify(payload),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      announcement?: import('../types/game').AdminAnnouncement;
      error?: string;
    };
    return {
      ok: res.ok && Boolean(data.ok),
      announcement: data.announcement,
      error: data.error,
    };
  } catch {
    return { ok: false, error: 'تعذر إرسال الإعلان.' };
  }
}

