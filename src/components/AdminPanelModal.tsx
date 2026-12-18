import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Ban,
  BookOpen,
  ClipboardList,
  Copy,
  Crown,
  DoorOpen,
  Flag,
  KeyRound,
  LockOpen,
  RefreshCw,
  Search,
  Settings,
  Shield,
  ShieldOff,
  X,
} from 'lucide-react';
import { ADMIN_RULES, GAME_RULES } from '../data/rules';
import type {
  AdminAuditLog,
  ChatReport,
  ModerationPlayerSummary,
} from '../types/game';
import {
  createPasswordResetLink,
  dismissReportById,
  fetchModerationDashboard,
  jailPlayerById,
  lookupPlayerById,
  setPlayerRoleById,
  unjailPlayerById,
} from '../utils/authApi';

interface AdminPanelModalProps {
  currentPlayerId?: string;
  onEnterPrison: () => void;
  onSyncSelfRoleOrPlayers?: () => void;
  onClose: () => void;
}

type AdminTab = 'ban' | 'reports' | 'officers' | 'logs' | 'rules';

function formatShortDate(ts?: number): string {
  if (!ts) return 'غير مسجل';
  return new Date(ts).toLocaleString('ar-EG', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

function PlayerMetaBadges({ p }: { p: ModerationPlayerSummary }) {
  return (
    <div className="space-y-1 text-[11px] text-stone-600 mt-1">
      <div className="flex items-center gap-2 flex-wrap">
        <span dir="ltr" className="font-mono text-stone-500">
          {p.email}
        </span>
        <span>·</span>
        <span>المستوى: Lv.{p.level || 1}</span>
      </div>
      <div className="flex items-center gap-3 flex-wrap text-[10px] text-stone-500">
        <span>الإنشاء: {formatShortDate(p.createdAt)}</span>
        <span>آخر دخول: {formatShortDate(p.lastLoginAt)}</span>
      </div>
      {p.previousNames && p.previousNames.length > 0 && (
        <div className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200 rounded-lg px-2 py-0.5 inline-block">
          الأسماء السابقة: {p.previousNames.join(' ، ')}
        </div>
      )}
    </div>
  );
}

export function AdminPanelModal({
  currentPlayerId,
  onEnterPrison,
  onSyncSelfRoleOrPlayers,
  onClose,
}: AdminPanelModalProps) {
  const [tab, setTab] = useState<AdminTab>('ban');
  const [players, setPlayers] = useState<ModerationPlayerSummary[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [logs, setLogs] = useState<AdminAuditLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Ban by ID form
  const [banPlayerId, setBanPlayerId] = useState('');
  const [banReason, setBanReason] = useState('الشتم أو مخالفة القوانين في الشات');
  const [banMinutes, setBanMinutes] = useState<number>(0);
  const [busyId, setBusyId] = useState<string | null>(null);

  // ID Lookup + Password Reset Link state
  const [lookupId, setLookupId] = useState('');
  const [lookupResult, setLookupResult] = useState<ModerationPlayerSummary | null>(null);
  const [resetReason, setResetReason] = useState('نسيان كلمة المرور بعد التحقق من صاحب الحساب');
  const [generatedResetUrl, setGeneratedResetUrl] = useState<string | null>(null);

  // Mandatory unjail reason
  const [unjailReason, setUnjailReason] = useState('مراجعة إدارية وانتهاء العقوبة');

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    const res = await fetchModerationDashboard('admin');
    setLoading(false);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر تحميل لوحة الأدمن.');
      return;
    }
    setPlayers(res.players || []);
    setReports(res.reports || []);
    setLogs(res.logs || []);
  }, []);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const handleLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = lookupId.trim();
    if (!clean) return;
    setFeedback(null);
    setGeneratedResetUrl(null);
    const res = await lookupPlayerById(clean);
    if (!res.ok || !res.player) {
      setLookupResult(null);
      setFeedback(res.error || 'لم يتم العثور على لاعب بهذا الإيدي.');
      return;
    }
    setLookupResult(res.player);
  };

  const handleCreateResetLink = async (playerId: string) => {
    const cleanReason = resetReason.trim();
    if (cleanReason.length < 3) {
      setFeedback('يجب إدخال سبب واضح قبل إنشاء رابط إعادة تعيين كلمة المرور.');
      return;
    }
    setBusyId(playerId);
    setFeedback(null);
    const res = await createPasswordResetLink(playerId, cleanReason);
    setBusyId(null);
    if (!res.ok || !res.resetUrl) {
      setFeedback(res.error || 'تعذر إنشاء رابط إعادة تعيين كلمة المرور.');
      return;
    }
    const fullUrl =
      typeof window !== 'undefined' && res.resetUrl.startsWith('/')
        ? `${window.location.origin}${res.resetUrl}`
        : res.resetUrl;
    setGeneratedResetUrl(fullUrl);
    setFeedback(`تم إنشاء رابط إعادة تعيين صالح لمرة واحدة (15 دقيقة) للإيدي ${playerId}.`);
    await loadDashboard();
  };

  const handleJail = async (targetId: string, reason: string, minutes = 0) => {
    const cleanId = targetId.trim();
    const cleanReason = reason.trim();
    if (!cleanId) return;
    if (cleanReason.length < 2) {
      setFeedback('يجب كتابة سبب الحظر أولاً.');
      return;
    }
    setBusyId(cleanId);
    setFeedback(null);
    const res = await jailPlayerById(cleanId, cleanReason, minutes);
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر حظر اللاعب.');
      return;
    }
    setBanPlayerId('');
    setFeedback(`تم حظر اللاعب (${cleanId}) وإرساله إلى السجن المركزي.`);
    await loadDashboard();
    onSyncSelfRoleOrPlayers?.();
  };

  const handleUnjail = async (targetId: string) => {
    const cleanReason = unjailReason.trim();
    if (cleanReason.length < 3) {
      setFeedback('يجب كتابة سبب فك الحظر قبل إخراج اللاعب من السجن.');
      return;
    }
    setBusyId(targetId);
    setFeedback(null);
    const res = await unjailPlayerById(targetId, cleanReason);
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر فك الحظر.');
      return;
    }
    setFeedback(`تم فك الحظر وإخراج (${targetId}) من السجن.`);
    await loadDashboard();
    onSyncSelfRoleOrPlayers?.();
  };

  const handleChangeRole = async (
    p: ModerationPlayerSummary,
    nextRole: 'player' | 'officer' | 'admin'
  ) => {
    if (p.role === nextRole) return;
    setBusyId(p.playerId);
    setFeedback(null);
    const reason =
      nextRole === 'admin'
        ? 'ترقية إلى أدمن من لوحة التحكم'
        : nextRole === 'officer'
          ? 'تعيين كضابط مراقبة'
          : 'إعادة لصلاحية لاعب عادي';
    const res = await setPlayerRoleById(p.playerId, nextRole, reason);
    setBusyId(null);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر تغيير الصلاحية.');
      return;
    }
    setFeedback(
      nextRole === 'admin'
        ? `تم تعيين ${p.name} كأدمن بجميع الصلاحيات!`
        : nextRole === 'officer'
          ? `تم تعيين ${p.name} كضابط في Yalla shaqawa!`
          : `تمت إعادة ${p.name} إلى صلاحية لاعب عادي.`
    );
    await loadDashboard();
    onSyncSelfRoleOrPlayers?.();
  };

  const handleDismissReport = async (reportId: string) => {
    await dismissReportById(reportId);
    await loadDashboard();
    onSyncSelfRoleOrPlayers?.();
  };

  const pendingReports = reports.filter((r) => r.status === 'pending');
  const pendingReportsCount = pendingReports.length;
  const overdueReportsCount = pendingReports.filter(
    (r) => Date.now() - r.createdAt > 24 * 60 * 60 * 1000
  ).length;

  const normalizedSearch = search.trim().toLowerCase();
  const filteredPlayers = players.filter((p) => {
    if (!normalizedSearch) return true;
    return (
      p.name.toLowerCase().includes(normalizedSearch) ||
      p.playerId.toLowerCase().includes(normalizedSearch) ||
      p.email.toLowerCase().includes(normalizedSearch) ||
      (p.previousNames || []).some((n) => n.toLowerCase().includes(normalizedSearch))
    );
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-3xl bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[92vh]">
        {/* Crimson & Gold Admin Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #6D101B 0%, #31050A 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 border border-[#D4A754]/80 flex items-center justify-center">
              <Settings className="w-5 h-5 text-[#F6D365]" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <Crown className="w-4 h-4 text-[#F6D365]" />
                <h2 className="text-base font-extrabold">لوحة تحكم الأدمن</h2>
              </div>
              <p className="text-[11px] text-amber-100/85">
                فحص الإيدي · إيميلات مقنّعة للخصوصية · السجن · البلاغات · سجل الأدمن
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                onClose();
                onEnterPrison();
              }}
              className="px-3 py-1.5 rounded-xl bg-[#D4A754] hover:bg-[#E5B863] text-[#2A1006] text-xs font-extrabold flex items-center gap-1.5 cursor-pointer"
            >
              <DoorOpen className="w-3.5 h-3.5" />
              <span>دخول السجن</span>
            </button>
            <button
              type="button"
              onClick={() => void loadDashboard()}
              title="تحديث"
              className="p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-black/30 hover:bg-black/50 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="px-5 pt-3 pb-2 bg-white border-b border-stone-200 flex items-center gap-2 overflow-x-auto shrink-0">
          <button
            type="button"
            onClick={() => setTab('ban')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              tab === 'ban'
                ? 'bg-[#6D101B] text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            <span>السجل والحظر بالإيدي</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              tab === 'reports'
                ? 'bg-[#6D101B] text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>البلاغات</span>
            {pendingReportsCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] tabular-nums">
                {pendingReportsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('officers')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              tab === 'officers'
                ? 'bg-[#6D101B] text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <Shield className="w-3.5 h-3.5" />
            <span>الضباط والأدمن</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('logs')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              tab === 'logs'
                ? 'bg-[#6D101B] text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <ClipboardList className="w-3.5 h-3.5" />
            <span>سجل الأدمن ({logs.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setTab('rules')}
            className={`px-3 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer whitespace-nowrap ${
              tab === 'rules'
                ? 'bg-[#6D101B] text-white'
                : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
            }`}
          >
            <BookOpen className="w-3.5 h-3.5" />
            <span>قوانين الإدارة واللعبة</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div className="px-3.5 py-2.5 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-stone-800">
              {feedback}
            </div>
          )}

          {generatedResetUrl && (
            <div className="p-3.5 rounded-2xl bg-sky-50 border border-sky-300 space-y-2">
              <div className="text-xs font-extrabold text-sky-900 flex items-center gap-1.5">
                <KeyRound className="w-4 h-4" />
                <span>رابط إعادة تعيين كلمة المرور (لمرة واحدة خلال 15 دقيقة)</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  dir="ltr"
                  value={generatedResetUrl}
                  className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-sky-200 rounded-lg text-left"
                />
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(generatedResetUrl);
                    setFeedback('تم نسخ رابط إعادة التعيين بنجاح.');
                  }}
                  className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>نسخ</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB 1: Lookup, Ban by ID, Unjail with Reason, and Directory */}
          {tab === 'ban' && (
            <div className="space-y-4">
              {/* Lookup by ID + Password Reset */}
              <form
                onSubmit={handleLookup}
                className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2.5"
              >
                <div className="text-xs font-extrabold text-stone-900 flex items-center gap-1.5">
                  <Search className="w-3.5 h-3.5 text-[#6D101B]" />
                  <span>فحص لاعب بالإيدي وإصدار رابط استعادة كلمة المرور</span>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    dir="ltr"
                    value={lookupId}
                    onChange={(e) => setLookupId(e.target.value)}
                    placeholder="أدخل الإيدي مثل 100001"
                    className="w-40 px-3 py-2 text-xs font-mono text-left bg-stone-50 border border-stone-300 rounded-xl"
                  />
                  <input
                    type="text"
                    value={resetReason}
                    onChange={(e) => setResetReason(e.target.value)}
                    placeholder="سبب رابط الاستعادة أو الإجراء..."
                    className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    فحص
                  </button>
                </div>

                {lookupResult && (
                  <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-3 flex-wrap">
                    <div>
                      <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                        <span>{lookupResult.name}</span>
                        <span className="text-[10px] font-mono bg-white border border-stone-300 px-1.5 py-0.5 rounded">
                          {lookupResult.playerId}
                        </span>
                      </div>
                      <PlayerMetaBadges p={lookupResult} />
                    </div>
                    <button
                      type="button"
                      disabled={busyId === lookupResult.playerId}
                      onClick={() => void handleCreateResetLink(lookupResult.playerId)}
                      className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5" />
                      <span>إنشاء رابط كلمة سر</span>
                    </button>
                  </div>
                )}
              </form>

              {/* Ban by ID Form */}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleJail(banPlayerId, banReason, banMinutes);
                }}
                className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3"
              >
                <div className="text-xs font-extrabold text-stone-900">
                  حظر لاعب وإرساله للسجن باستخدام الإيدي (ID)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    required
                    dir="ltr"
                    value={banPlayerId}
                    onChange={(e) => setBanPlayerId(e.target.value)}
                    placeholder="إيدي اللاعب مثل: 100002"
                    className="px-3 py-2 text-xs text-left font-mono bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6D101B]"
                  />
                  <select
                    value={banMinutes}
                    onChange={(e) => setBanMinutes(Number(e.target.value))}
                    className="px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl focus:outline-none"
                  >
                    <option value={0}>سجن مفتوح (حتى فك الحظر)</option>
                    <option value={15}>سجن 15 دقيقة</option>
                    <option value={60}>سجن ساعة واحدة</option>
                    <option value={1440}>سجن 24 ساعة</option>
                  </select>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    required
                    maxLength={100}
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="سبب الحظر (مطلوب)..."
                    className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={busyId !== null}
                    className="px-4 py-2 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    حظر للسجن
                  </button>
                </div>
              </form>

              {/* Required reason input for Unjail */}
              <div className="p-3 rounded-2xl bg-emerald-50/70 border border-emerald-200 flex items-center gap-2 flex-wrap">
                <span className="text-[11px] font-extrabold text-emerald-900">
                  سبب فك الحظر (مطلوب عند إخراج أي سجين):
                </span>
                <input
                  type="text"
                  maxLength={100}
                  value={unjailReason}
                  onChange={(e) => setUnjailReason(e.target.value)}
                  placeholder="مثال: تعهد اللاعب بعدم تكرار المخالفة"
                  className="flex-1 min-w-[200px] px-3 py-1.5 text-xs bg-white border border-emerald-300 rounded-xl"
                />
              </div>

              {/* Search Registered Players */}
              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث بالاسم الحالي أو السابق أو الإيدي..."
                  className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-stone-200 rounded-xl"
                />
              </div>

              <div className="space-y-2">
                {filteredPlayers.map((p) => (
                  <div
                    key={p.playerId}
                    className="p-3 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-3 flex-wrap"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span
                          className={`w-2 h-2 rounded-full ${
                            p.online ? 'bg-emerald-500' : 'bg-stone-300'
                          }`}
                        />
                        <span className="text-xs font-extrabold text-stone-900">
                          {p.name}
                        </span>
                        <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
                          {p.playerId}
                        </span>
                        {p.role === 'admin' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#6D101B] text-[#F8DF95]">
                            {p.isRootAdmin ? 'الأدمن الرئيسي' : 'أدمن'}
                          </span>
                        )}
                        {p.role === 'officer' && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-[#1E3A5F] text-amber-300">
                            ضابط
                          </span>
                        )}
                        {p.inPrison && (
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                            مسجون حالياً
                          </span>
                        )}
                      </div>
                      <PlayerMetaBadges p={p} />
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      {!p.isRootAdmin && (
                        <button
                          type="button"
                          disabled={busyId === p.playerId}
                          onClick={() => void handleCreateResetLink(p.playerId)}
                          title="إنشاء رابط إعادة تعيين كلمة المرور"
                          className="px-2.5 py-1.5 rounded-lg bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                        >
                          <KeyRound className="w-3.5 h-3.5" />
                          <span>رابط سر</span>
                        </button>
                      )}
                      {p.role !== 'admin' &&
                        (p.inPrison ? (
                          <button
                            type="button"
                            disabled={busyId === p.playerId}
                            onClick={() => void handleUnjail(p.playerId)}
                            className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <LockOpen className="w-3.5 h-3.5" />
                            <span>فك الحظر</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyId === p.playerId}
                            onClick={() =>
                              void handleJail(p.playerId, 'حظر إداري من الأدمن', 0)
                            }
                            className="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                          >
                            <Ban className="w-3.5 h-3.5" />
                            <span>سجن</span>
                          </button>
                        ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Chat Abuse Reports with 24h SLA warning */}
          {tab === 'reports' && (
            <div className="space-y-2.5">
              {overdueReportsCount > 0 && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-300 text-xs font-extrabold text-rose-800 flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 shrink-0" />
                  <span>
                    تنبيه مهلة المراجعة: يوجد {overdueReportsCount} بلاغ معلق تجاوز 24 ساعة!
                  </span>
                </div>
              )}
              {reports.length === 0 ? (
                <div className="text-center py-10 text-xs text-stone-500 bg-white rounded-2xl border border-stone-200">
                  لا توجد بلاغات شات مسجلة حالياً.
                </div>
              ) : (
                reports.map((rep) => {
                  const ageHours = Math.floor(
                    (Date.now() - rep.createdAt) / (60 * 60 * 1000)
                  );
                  const slaWarning = rep.status === 'pending' && ageHours >= 18;
                  return (
                    <div
                      key={rep.id}
                      className="p-3.5 rounded-2xl bg-white border border-stone-200 space-y-2"
                    >
                      <div className="flex items-center justify-between gap-2 flex-wrap">
                        <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                          <span>المُبلَّغ عنه: {rep.reportedPlayerName}</span>
                          <span className="text-[10px] font-mono bg-stone-100 text-stone-600 px-1.5 py-0.5 rounded">
                            {rep.reportedPlayerId}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          {slaWarning && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-600 text-white">
                              قارب/تجاوز 24 ساعة
                            </span>
                          )}
                          <span
                            className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                              rep.status === 'pending'
                                ? 'bg-amber-100 text-amber-800'
                                : rep.status === 'actioned'
                                  ? 'bg-rose-100 text-rose-700'
                                  : 'bg-stone-100 text-stone-500'
                            }`}
                          >
                            {rep.status === 'pending'
                              ? 'بانتظار المراجعة'
                              : rep.status === 'actioned'
                                ? 'تم السجن'
                                : 'تم التجاهل'}
                          </span>
                        </div>
                      </div>

                      <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs text-stone-800">
                        &ldquo;{rep.messageText}&rdquo;
                      </div>

                      <div className="flex items-center justify-between gap-2 text-[11px] text-stone-500 flex-wrap">
                        <span>
                          بواسطة: {rep.reporterName} ·{' '}
                          {new Date(rep.createdAt).toLocaleString('ar-EG')}
                        </span>

                        {rep.status === 'pending' && (
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() =>
                                void handleJail(
                                  rep.reportedPlayerId,
                                  `شتم في الشات: ${rep.messageText.slice(0, 60)}`
                                )
                              }
                              className="px-3 py-1 rounded-lg bg-[#6D101B] hover:bg-[#520A13] text-white font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <Ban className="w-3 h-3" />
                              <span>حظر للسجن</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleDismissReport(rep.id)}
                              className="px-2.5 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 font-bold cursor-pointer"
                            >
                              تجاهل
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* TAB 3: Appoint / Revoke Officer & Admin Roles */}
          {tab === 'officers' && (
            <div className="space-y-3">
              <p className="text-xs text-stone-600 bg-white p-3 rounded-xl border border-stone-200">
                يمكنك تعيين أي لاعب كـ <strong className="text-[#6D101B]">أدمن</strong> ليحصل على كافة مميزات الأدمن (لوحة التحكم، الإعلانات الجانبية، السجن، وحظر اللاعبين)، أو تعيينه كـ <strong className="text-[#1E3A5F]">ضابط</strong> لمراقبة الشات وحظر المخالفين.
              </p>

              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو الإيدي لتغيير الرتبة..."
                  className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-stone-200 rounded-xl"
                />
              </div>

              <div className="space-y-2">
                {filteredPlayers.map((p) => {
                  const isRootAdmin = Boolean(p.isRootAdmin);
                  const isSelf = currentPlayerId === p.playerId;
                  return (
                    <div
                      key={p.playerId}
                      className="p-3 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-3 flex-wrap"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-extrabold text-stone-900">
                            {p.name}
                          </span>
                          <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
                            {p.playerId}
                          </span>
                          {p.role === 'admin' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#6D101B] text-[#F8DF95] text-[10px] font-bold inline-flex items-center gap-1">
                              <Crown className="w-3 h-3" />
                              {isRootAdmin ? 'الأدمن الرئيسي' : 'أدمن'}
                            </span>
                          )}
                          {p.role === 'officer' && (
                            <span className="px-2 py-0.5 rounded-full bg-[#1E3A5F] text-amber-300 text-[10px] font-bold">
                              ضابط
                            </span>
                          )}
                        </div>
                        <PlayerMetaBadges p={p} />
                      </div>

                      {!isRootAdmin && !isSelf && (
                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={busyId === p.playerId || p.role === 'admin'}
                            onClick={() => void handleChangeRole(p, 'admin')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                              p.role === 'admin'
                                ? 'bg-[#6D101B] text-[#F8DF95] opacity-90 cursor-default'
                                : 'bg-amber-50 hover:bg-[#6D101B] text-[#6D101B] hover:text-[#F8DF95] border border-[#D4A754]'
                            }`}
                          >
                            <Crown className="w-3 h-3" />
                            <span>أدمن</span>
                          </button>
                          <button
                            type="button"
                            disabled={busyId === p.playerId || p.role === 'officer'}
                            onClick={() => void handleChangeRole(p, 'officer')}
                            className={`px-2.5 py-1.5 rounded-lg text-[11px] font-bold flex items-center gap-1 cursor-pointer ${
                              p.role === 'officer'
                                ? 'bg-[#1E3A5F] text-amber-300 opacity-90 cursor-default'
                                : 'bg-sky-50 hover:bg-[#1E3A5F] text-[#1E3A5F] hover:text-amber-300 border border-sky-200'
                            }`}
                          >
                            <Shield className="w-3 h-3" />
                            <span>ضابط</span>
                          </button>
                          {p.role !== 'player' && (
                            <button
                              type="button"
                              disabled={busyId === p.playerId}
                              onClick={() => void handleChangeRole(p, 'player')}
                              className="px-2.5 py-1.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-bold flex items-center gap-1 cursor-pointer"
                            >
                              <ShieldOff className="w-3 h-3" />
                              <span>إزالة الرتبة</span>
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 4: Admin Audit Log */}
          {tab === 'logs' && (
            <div className="space-y-2.5">
              {logs.length === 0 ? (
                <div className="text-center py-10 text-xs text-stone-500 bg-white rounded-2xl border border-stone-200">
                  لا توجد إجراءات إدارية مسجلة بعد.
                </div>
              ) : (
                logs.map((log) => (
                  <div
                    key={log.id}
                    className="p-3 rounded-2xl bg-white border border-stone-200 flex items-start justify-between gap-3 flex-wrap"
                  >
                    <div className="space-y-1">
                      <div className="flex items-center gap-2 flex-wrap text-xs font-extrabold">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[10px] ${
                            log.action === 'jail'
                              ? 'bg-rose-100 text-rose-700'
                              : log.action === 'unjail'
                                ? 'bg-emerald-100 text-emerald-700'
                                : log.action === 'reset_link'
                                  ? 'bg-sky-100 text-sky-700'
                                  : 'bg-amber-100 text-amber-800'
                          }`}
                        >
                          {log.action === 'jail'
                            ? 'حظر وسجن'
                            : log.action === 'unjail'
                              ? 'فك حظر'
                              : log.action === 'reset_link'
                                ? 'رابط استعادة كلمة سر'
                                : 'تغيير رتبة'}
                        </span>
                        <span className="text-stone-900">
                          {log.targetName || log.targetId}
                        </span>
                        <span className="text-[10px] font-mono text-stone-500">
                          ({log.targetId})
                        </span>
                      </div>
                      <p className="text-[11px] text-stone-700">
                        السبب: <strong>{log.reason}</strong>
                      </p>
                      <p className="text-[10px] text-stone-500">
                        بواسطة: {log.adminName} ({log.adminId}) ·{' '}
                        {new Date(log.createdAt).toLocaleString('ar-EG')}
                      </p>
                    </div>
                  </div>
                ))
              )}
            </div>
          )}

          {/* TAB 5: 8 Admin Rules + 4 Game Rules */}
          {tab === 'rules' && (
            <div className="space-y-4">
              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-[#6D101B]">
                  قوانين الإدارة (8 قواعد إلزامية للأدمن والضباط)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {ADMIN_RULES.map((rule) => (
                    <div
                      key={rule.title}
                      className="p-3 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px]"
                    >
                      <div className="font-extrabold text-[#6D101B]">{rule.title}</div>
                      <p className="text-stone-700 mt-1 leading-relaxed">{rule.detail}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-2">
                <h3 className="text-xs font-extrabold text-sky-900">
                  قوانين اللعب (4 قواعد عامة لجميع اللاعبين)
                </h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {GAME_RULES.map((rule) => (
                    <div
                      key={rule.title}
                      className="p-3 rounded-xl bg-sky-50/70 border border-sky-200 text-[11px]"
                    >
                      <div className="font-extrabold text-sky-950">{rule.title}</div>
                      <p className="text-stone-700 mt-1 leading-relaxed">{rule.detail}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
