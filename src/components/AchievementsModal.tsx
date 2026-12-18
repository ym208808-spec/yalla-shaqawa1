import { Award, CheckCircle2, Coins, Gem, Gift, Lock, Sparkles, X } from 'lucide-react';
import { ACHIEVEMENTS_CATALOG, getLevelInfo } from '../data/achievements';

interface AchievementsModalProps {
  xp: number;
  unlockedIds: string[];
  claimedIds: string[];
  fishCaughtTotal: number;
  onClaimAchievement: (achievementId: string) => void;
  onClose: () => void;
}

export function AchievementsModal({
  xp,
  unlockedIds,
  claimedIds,
  fishCaughtTotal,
  onClaimAchievement,
  onClose,
}: AchievementsModalProps) {
  const levelInfo = getLevelInfo(xp);
  const unlockedSet = new Set(unlockedIds);
  const claimedSet = new Set(claimedIds);
  const completedCount = ACHIEVEMENTS_CATALOG.filter((a) => unlockedSet.has(a.id)).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header with Level Progress */}
        <div
          className="px-5 py-4 text-white space-y-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #6D101B 0%, #3A050B 100%)',
          }}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-10 h-10 rounded-xl bg-black/30 border border-[#D4A754] flex items-center justify-center">
                <Award className="w-5 h-5 text-[#F6D365]" />
              </div>
              <div>
                <h2 className="text-base font-extrabold">المستوى والإنجازات</h2>
                <p className="text-[11px] text-amber-100/85">
                  أكمل الإنجازات واضغط "استلام الجائزة" لربح الجواهر والكوينز!
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق"
              className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="p-3 rounded-2xl bg-black/30 border border-[#D4A754]/50 space-y-2">
            <div className="flex items-center justify-between text-xs font-extrabold">
              <span className="inline-flex items-center gap-1.5 text-[#F8DF95]">
                <Sparkles className="w-4 h-4" />
                المستوى {levelInfo.level} — {levelInfo.title}
              </span>
              <span className="text-amber-100 tabular-nums">
                {levelInfo.xpInLevel} / {levelInfo.xpForNext} XP
              </span>
            </div>
            <div className="h-2.5 w-full rounded-full bg-black/40 overflow-hidden border border-white/10">
              <div
                className="h-full rounded-full bg-gradient-to-l from-[#F6D365] to-[#D97706] transition-all duration-300"
                style={{ width: `${levelInfo.progressPct}%` }}
              />
            </div>
            <div className="flex items-center justify-between text-[11px] text-amber-100/80">
              <span>إجمالي السمك المصطاد: {fishCaughtTotal} 🐟</span>
              <span>
                الإنجازات المكتملة: {completedCount} / {ACHIEVEMENTS_CATALOG.length}
              </span>
            </div>
          </div>
        </div>

        {/* Achievements List */}
        <div className="p-4 sm:p-5 overflow-y-auto space-y-2.5">
          {ACHIEVEMENTS_CATALOG.map((ach) => {
            const target = ach.targetCount;
            const currentVal =
              ach.progressType === 'fish_total' && target
                ? Math.min(target, fishCaughtTotal)
                : unlockedSet.has(ach.id)
                  ? 1
                  : 0;
            const targetVal = target || 1;
            const isCompleted =
              unlockedSet.has(ach.id) || (target !== undefined && fishCaughtTotal >= target);
            const isClaimed = claimedSet.has(ach.id);
            const pct = Math.min(100, Math.round((currentVal / targetVal) * 100));

            return (
              <div
                key={ach.id}
                className={`p-3.5 rounded-2xl border flex flex-col gap-2.5 ${
                  isCompleted
                    ? 'bg-amber-50/85 border-amber-300'
                    : 'bg-white border-stone-200'
                }`}
              >
                <div className="flex items-center justify-between gap-3">
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 ${
                        isCompleted
                          ? 'bg-emerald-600 text-white'
                          : 'bg-stone-100 text-stone-400 border border-stone-200'
                      }`}
                    >
                      {isCompleted ? (
                        <CheckCircle2 className="w-5 h-5" />
                      ) : (
                        <Lock className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold text-stone-900">
                        {ach.title}
                      </div>
                      <p className="text-[11px] text-stone-500 mt-0.5 leading-relaxed">
                        {ach.description}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-col items-end gap-1 shrink-0 text-[11px] font-extrabold tabular-nums">
                    <span className="px-2 py-0.5 rounded-md bg-[#6D101B] text-[#F8DF95]">
                      +{ach.xpReward} XP
                    </span>
                    <div className="flex items-center gap-1.5 text-stone-700">
                      {ach.coinReward > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-amber-700">
                          <Coins className="w-3 h-3 text-amber-500" />
                          +{ach.coinReward}
                        </span>
                      )}
                      {ach.gemReward > 0 && (
                        <span className="inline-flex items-center gap-0.5 text-cyan-700">
                          <Gem className="w-3 h-3 text-cyan-500" />
                          +{ach.gemReward}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Progress Bar for Countable Achievements */}
                {target !== undefined && (
                  <div className="space-y-1">
                    <div className="flex items-center justify-between text-[10px] font-bold text-stone-600 tabular-nums">
                      <span>التقدم</span>
                      <span>
                        {Math.min(target, fishCaughtTotal)} / {target} سمكة ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-stone-200 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-l from-cyan-500 to-sky-600 transition-all"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                )}

                {/* Claim Reward Row */}
                {isCompleted && (
                  <div className="flex justify-end pt-1 border-t border-amber-200/60">
                    {isClaimed ? (
                      <span className="inline-flex items-center gap-1 text-[11px] font-extrabold text-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>تم استلام الجائزة</span>
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => onClaimAchievement(ach.id)}
                        className="px-3.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        <Gift className="w-3.5 h-3.5" />
                        <span>استلام الجائزة</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
