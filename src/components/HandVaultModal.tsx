import { Check, Hand, Sparkles, X } from 'lucide-react';
import { FISHING_RODS } from '../data/achievements';
import type { FishingRodId } from '../types/game';

interface HandVaultModalProps {
  ownedRods: FishingRodId[];
  equippedRod: FishingRodId;
  onEquipRod: (rodId: FishingRodId) => void;
  onClose: () => void;
}

function RodArtwork({ rodId }: { rodId: Exclude<FishingRodId, 'none'> }) {
  const isGold = rodId === 'gold';
  return (
    <svg viewBox="0 0 64 48" className="w-12 h-9 shrink-0" aria-hidden="true">
      <path
        d="M10 38 L52 10"
        stroke={isGold ? '#D97706' : '#78350F'}
        strokeWidth="4"
        strokeLinecap="round"
      />
      <path
        d="M10 38 L22 30"
        stroke={isGold ? '#FBBF24' : '#B91C1C'}
        strokeWidth="5.5"
        strokeLinecap="round"
      />
      <path
        d="M52 10 C55 18, 54 27, 50 34"
        fill="none"
        stroke="#94A3B8"
        strokeWidth="1.6"
        strokeDasharray="2 2"
      />
      <circle cx="50" cy="36" r="3" fill={isGold ? '#F59E0B' : '#EF4444'} stroke="#1E293B" strokeWidth="1" />
    </svg>
  );
}

export function HandVaultModal({
  ownedRods,
  equippedRod,
  onEquipRod,
  onClose,
}: HandVaultModalProps) {
  const validRods = ownedRods.filter(
    (r): r is Exclude<FishingRodId, 'none'> => r === 'wood' || r === 'gold'
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #1E3A5F 0%, #0F172A 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-black/30 border border-[#D4A754]/80 flex items-center justify-center">
              <Hand className="w-5 h-5 text-[#F6D365]" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">خزنة الإيد</h2>
              <p className="text-[11px] text-sky-100/85">
                الأدوات التي تمسكها في يدك (بعيداً عن خزانة الملابس)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق خزنة الإيد"
            className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {equippedRod !== 'none' && (
            <div className="p-3 rounded-2xl bg-emerald-50 border border-emerald-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-emerald-700">ممسوك حالياً في يدك</div>
                <div className="text-sm font-extrabold text-stone-900 truncate">
                  {FISHING_RODS[equippedRod].name}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onEquipRod('none')}
                className="px-3.5 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shrink-0 shadow-xs"
              >
                ترك السنارة من اليد
              </button>
            </div>
          )}

          <div className="space-y-2.5">
            <h3 className="text-xs font-extrabold text-stone-800 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5 text-amber-600" />
              <span>سنانير الصيد وأدوات اليد ({validRods.length})</span>
            </h3>

            {validRods.length === 0 ? (
              <div className="p-5 rounded-2xl bg-white border border-stone-200 text-center space-y-1.5">
                <Hand className="w-7 h-7 mx-auto text-sky-400 opacity-75" />
                <p className="text-xs font-bold text-stone-700">خزنة الإيد فارغة</p>
                <p className="text-[11px] text-stone-500">
                  اذهب إلى شاطئ الشارع الرئيسي واشترِ سنارة من الصياد رامي لتظهر هنا ويمكنك مسكها أو تركها في أي وقت.
                </p>
              </div>
            ) : (
              <div className="space-y-2">
                {validRods.map((rodId) => {
                  const rod = FISHING_RODS[rodId];
                  const isEquipped = equippedRod === rodId;
                  return (
                    <div
                      key={rodId}
                      className="p-3 rounded-2xl bg-white border border-stone-200 flex items-center justify-between gap-3"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-12 h-11 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center shrink-0">
                          <RodArtwork rodId={rodId} />
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-stone-900">
                            {rod.name}
                          </div>
                          <div className="text-[10px] text-stone-500 truncate">
                            {rod.description}
                          </div>
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => onEquipRod(isEquipped ? 'none' : rodId)}
                        className={`px-3 py-2 rounded-xl text-[11px] font-extrabold shrink-0 cursor-pointer flex items-center gap-1 ${
                          isEquipped
                            ? 'bg-rose-600 hover:bg-rose-700 text-white'
                            : 'bg-sky-600 hover:bg-sky-700 text-white'
                        }`}
                      >
                        {isEquipped && <Check className="w-3 h-3" />}
                        <span>{isEquipped ? 'ترك من اليد' : 'امسك باليد'}</span>
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
