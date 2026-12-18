import { useCallback, useEffect, useState } from 'react';
import {
  Ban,
  Flag,
  RefreshCw,
  Search,
  Shield,
  X,
} from 'lucide-react';
import type { ChatReport, ModerationPlayerSummary } from '../types/game';
import {
  dismissReportById,
  fetchModerationDashboard,
  jailPlayerById,
} from '../utils/authApi';

interface OfficerPanelModalProps {
  onSyncReports?: () => void;
  onClose: () => void;
}

export function OfficerPanelModal({
  onSyncReports,
  onClose,
}: OfficerPanelModalProps) {
  const [tab, setTab] = useState<'reports' | 'ban'>('reports');
  const [players, setPlayers] = useState<ModerationPlayerSummary[]>([]);
  const [reports, setReports] = useState<ChatReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [banId, setBanId] = useState('');
  const [banReason, setBanReason] = useState('الشتم أو الإساءة في الشات');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const loadPatrol = useCallback(async () => {
    setLoading(true);
    const res = await fetchModerationDashboard('officer');
    setLoading(false);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر تحميل مكتب الضابط.');
      return;
    }
    setPlayers(res.players || []);
    setReports(res.reports || []);
  }, []);

  useEffect(() => {
    void loadPatrol();
  }, [loadPatrol]);

  const handleJail = async (playerId: string, reason: string) => {
    const clean = playerId.trim();
    if (!clean) return;
    setBusy(true);
    setFeedback(null);
    const res = await jailPlayerById(clean, reason, 0);
    setBusy(false);
    if (!res.ok) {
      setFeedback(res.error || 'تعذر حظر اللاعب.');
      return;
    }
    setBanId('');
    setFeedback(`تم حظر اللاعب (${clean}) وإرساله إلى السجن.`);
    await loadPatrol();
    onSyncReports?.();
  };

  const pendingCount = reports.filter((r) => r.status === 'pending').length;
  const q = search.trim().toLowerCase();
  const visiblePlayers = players.filter((p) => {
    if (p.role === 'admin' || p.role === 'officer') return false;
    if (!q) return true;
    return p.name.toLowerCase().includes(q) || p.playerId.toLowerCase().includes(q);
  });

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-xl bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[88vh]">
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 border border-[#D4A754]/80 flex items-center justify-center">
              <Shield className="w-5 h-5 text-[#FACC15]" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">مكتب الضابط — Yalla shaqawa</h2>
              <p className="text-[11px] text-sky-100/85">
                مراقبة الشتائم في الشات وحظر المخالفين بالإيدي إلى السجن
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => void loadPatrol()}
              className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white cursor-pointer"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="px-5 pt-3 pb-2 bg-white border-b border-stone-200 flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => setTab('reports')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
              tab === 'reports'
                ? 'bg-[#1E3A5F] text-white'
                : 'bg-stone-100 text-stone-700'
            }`}
          >
            <Flag className="w-3.5 h-3.5" />
            <span>بلاغات الشات</span>
            {pendingCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-full bg-rose-500 text-white text-[10px] tabular-nums">
                {pendingCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setTab('ban')}
            className={`px-3.5 py-2 rounded-xl text-xs font-extrabold flex items-center gap-1.5 cursor-pointer ${
              tab === 'ban'
                ? 'bg-[#1E3A5F] text-white'
                : 'bg-stone-100 text-stone-700'
            }`}
          >
            <Ban className="w-3.5 h-3.5" />
            <span>حظر بالإيدي</span>
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4">
          {feedback && (
            <div className="px-3.5 py-2 rounded-xl bg-amber-50 border border-amber-300 text-xs font-bold text-stone-800">
              {feedback}
            </div>
          )}

          {tab === 'reports' ? (
            <div className="space-y-2.5">
              {reports.length === 0 ? (
                <div className="text-center py-8 text-xs text-stone-500 bg-white rounded-2xl border border-stone-200">
                  لا توجد بلاغات شات حالياً.
                </div>
              ) : (
                reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-3.5 rounded-2xl bg-white border border-stone-200 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
                        <span>{rep.reportedPlayerName}</span>
                        <span className="text-[10px] font-mono bg-stone-100 px-1.5 py-0.5 rounded">
                          {rep.reportedPlayerId}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold text-stone-500">
                        {rep.status === 'pending'
                          ? 'معلق'
                          : rep.status === 'actioned'
                            ? 'تم السجن'
                            : 'مرفوض'}
                      </span>
                    </div>
                    <div className="p-2.5 rounded-xl bg-rose-50/70 border border-rose-200 text-xs">
                      &ldquo;{rep.messageText}&rdquo;
                    </div>
                    {rep.status === 'pending' && (
                      <div className="flex items-center justify-end gap-2">
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            void handleJail(
                              rep.reportedPlayerId,
                              `بلاغ ضابط: ${rep.messageText.slice(0, 60)}`
                            )
                          }
                          className="px-3 py-1 rounded-lg bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-bold cursor-pointer"
                        >
                          حظر للسجن
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            await dismissReportById(rep.id);
                            await loadPatrol();
                            onSyncReports?.();
                          }}
                          className="px-2.5 py-1 rounded-lg bg-stone-100 text-xs font-bold text-stone-700 cursor-pointer"
                        >
                          تجاهل
                        </button>
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          ) : (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleJail(banId, banReason);
                }}
                className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2.5"
              >
                <div className="text-xs font-extrabold text-stone-800">
                  سجن لاعب مخالف بالإيدي (ID)
                </div>
                <input
                  type="text"
                  required
                  dir="ltr"
                  value={banId}
                  onChange={(e) => setBanId(e.target.value)}
                  placeholder="إيدي اللاعب"
                  className="w-full px-3 py-2 text-xs text-left font-mono bg-stone-50 border border-stone-300 rounded-xl"
                />
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={banReason}
                    onChange={(e) => setBanReason(e.target.value)}
                    placeholder="سبب المخالفة..."
                    className="flex-1 px-3 py-2 text-xs bg-stone-50 border border-stone-300 rounded-xl"
                  />
                  <button
                    type="submit"
                    disabled={busy}
                    className="px-4 py-2 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-bold cursor-pointer"
                  >
                    حظر للسجن
                  </button>
                </div>
              </form>

              <div className="relative">
                <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="ابحث بالاسم أو الإيدي..."
                  className="w-full pr-9 pl-3 py-2 text-xs bg-white border border-stone-200 rounded-xl"
                />
              </div>

              <div className="space-y-2">
                {visiblePlayers.map((p) => (
                  <div
                    key={p.playerId}
                    className="p-3 rounded-xl bg-white border border-stone-200 flex items-center justify-between gap-2"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className={`w-2 h-2 rounded-full ${
                          p.online ? 'bg-emerald-500' : 'bg-stone-300'
                        }`}
                      />
                      <span className="text-xs font-extrabold">{p.name}</span>
                      <span className="text-[10px] font-mono text-stone-500 bg-stone-100 px-1.5 py-0.5 rounded">
                        {p.playerId}
                      </span>
                      {p.inPrison && (
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-rose-100 text-rose-700">
                          مسجون
                        </span>
                      )}
                    </div>
                    {!p.inPrison && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => void handleJail(p.playerId, 'مخالفة شات')}
                        className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold cursor-pointer"
                      >
                        سجن
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
