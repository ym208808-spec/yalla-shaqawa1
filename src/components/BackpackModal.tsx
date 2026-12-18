import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, Clock, UtensilsCrossed, X } from 'lucide-react';
import {
  BAG_FISH_RESTAURANT_PRICE,
  FISHING_RODS,
  FISH_EXPIRY_MS,
  FISH_SPECIES,
  GIFT_CATALOG,
  pruneExpiredFishEntries,
} from '../data/achievements';
import type {
  CaughtFishEntry,
  FishingRodId,
  GiftInventory,
  ReceivedGiftEntry,
  RoomId,
} from '../types/game';

interface BackpackModalProps {
  roomId: RoomId;
  inPrison?: boolean;
  sanil: number;
  caughtFishEntries: CaughtFishEntry[];
  giftInventory: GiftInventory;
  receivedGifts: ReceivedGiftEntry[];
  ownedRods: FishingRodId[];
  equippedRod: FishingRodId;
  onSellFish: (fishId: string, count: number) => void;
  onSellAllFish: () => void;
  onUseReceivedGift: (entry: ReceivedGiftEntry) => void;
  onEquipRod: (rodId: FishingRodId) => void;
  onOpenGiftModal: () => void;
  onGoToRestaurant: () => void;
  onClose: () => void;
}

type BagCategory = 'all' | 'fish' | 'items' | 'gifts';

interface VaultSlotEntry {
  key: string;
  kind: 'rod' | 'fish' | 'gift_owned' | 'gift_received';
  title: string;
  badgeText?: string;
  urgent?: boolean;
  color?: string;
  emoji?: string;
  rodId?: Exclude<FishingRodId, 'none'>;
  fishId?: string;
  fishCount?: number;
  receivedGift?: ReceivedGiftEntry;
}

function FishSlotSvg({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 40 24" className="w-8 h-5" aria-hidden="true">
      <path
        d="M28 12 C23 5, 13 5, 7 12 C13 19, 23 19, 28 12 Z"
        fill={color}
        stroke="#0F172A"
        strokeWidth="1.5"
      />
      <path
        d="M27 12 L36 6 L34 12 L36 18 Z"
        fill={color}
        stroke="#0F172A"
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <circle cx="12" cy="10.5" r="1.5" fill="#FFFFFF" />
      <circle cx="11.6" cy="10.5" r="0.8" fill="#0F172A" />
    </svg>
  );
}

function RodSlotSvg({ rodId }: { rodId: Exclude<FishingRodId, 'none'> }) {
  const shaft = rodId === 'gold' ? '#D97706' : '#78350F';
  const reel = rodId === 'gold' ? '#FACC15' : '#94A3B8';
  return (
    <svg viewBox="0 0 40 40" className="w-9 h-9" aria-hidden="true">
      <path
        d="M7 33 L31 9"
        stroke={shaft}
        strokeWidth="3.5"
        strokeLinecap="round"
      />
      <circle cx="14" cy="26" r="3.4" fill={reel} stroke="#1E293B" strokeWidth="1.3" />
      <path
        d="M31 9 Q34 18 32 28"
        fill="none"
        stroke="#475569"
        strokeWidth="1.2"
        strokeDasharray="2 2"
      />
      <circle cx="32" cy="30" r="2.6" fill="#EF4444" stroke="#1E293B" strokeWidth="1" />
    </svg>
  );
}

function formatCountdown(msLeft: number): string {
  const totalSec = Math.max(0, Math.floor(msLeft / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function BackpackModal({
  roomId,
  inPrison,
  sanil,
  caughtFishEntries,
  giftInventory,
  receivedGifts,
  ownedRods,
  equippedRod,
  onSellFish,
  onSellAllFish,
  onUseReceivedGift,
  onEquipRod,
  onOpenGiftModal,
  onGoToRestaurant,
  onClose,
}: BackpackModalProps) {
  const [category, setCategory] = useState<BagCategory>('all');
  const [search, setSearch] = useState('');
  const [page, setPage] = useState(1);
  const [now, setNow] = useState(() => Date.now());
  const [rodPrompt, setRodPrompt] = useState<Exclude<FishingRodId, 'none'> | null>(null);
  const [fishAction, setFishAction] = useState<{
    fishId: string;
    title: string;
    count: number;
  } | null>(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const liveEntries = pruneExpiredFishEntries(caughtFishEntries, now);
  const totalFishCount = liveEntries.length;
  const totalCoinsValue = totalFishCount * BAG_FISH_RESTAURANT_PRICE;

  // Build unified storage entries for the 5x3 = 15 beige slots
  const allEntries = useMemo<VaultSlotEntry[]>(() => {
    const list: VaultSlotEntry[] = [];

    // 1. Stored fishing rods — STRICT mutual exclusion: equippedRod NEVER appears inside storage grid slots!
    const validRods = ownedRods.filter(
      (r): r is Exclude<FishingRodId, 'none'> =>
        (r === 'wood' || r === 'gold') && r !== equippedRod
    );
    for (const r of validRods) {
      list.push({
        key: `rod_${r}`,
        kind: 'rod',
        title: FISHING_RODS[r].name,
        badgeText: 'في الخزنة',
        rodId: r,
      });
    }

    // 2. Live Fish species (each species in its own square with live count + 1h timer)
    for (const spec of FISH_SPECIES) {
      const matching = liveEntries
        .filter((e) => e.speciesId === spec.id)
        .sort((a, b) => a.caughtAt - b.caughtAt);
      if (matching.length > 0) {
        const earliestExpiryMs = Math.max(0, matching[0].caughtAt + FISH_EXPIRY_MS - now);
        list.push({
          key: `fish_${spec.id}`,
          kind: 'fish',
          title: spec.name,
          badgeText: formatCountdown(earliestExpiryMs),
          urgent: earliestExpiryMs < 10 * 60 * 1000,
          color: spec.color,
          fishId: spec.id,
          fishCount: matching.length,
        });
      }
    }

    // 3. Owned gifts & received gifts
    for (const g of GIFT_CATALOG) {
      const cnt = giftInventory[g.id] || 0;
      if (cnt > 0) {
        list.push({
          key: `gift_own_${g.id}`,
          kind: 'gift_owned',
          title: g.name,
          emoji: g.emoji,
          fishCount: cnt,
        });
      }
    }
    for (const rg of receivedGifts) {
      const def = GIFT_CATALOG.find((g) => g.id === rg.giftId);
      list.push({
        key: `gift_rec_${rg.id}`,
        kind: 'gift_received',
        title: rg.giftName,
        badgeText: `من ${rg.fromName}`,
        emoji: def?.emoji || '🎁',
        receivedGift: rg,
      });
    }

    return list;
  }, [ownedRods, equippedRod, liveEntries, now, giftInventory, receivedGifts]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return allEntries.filter((entry) => {
      if (category === 'fish' && entry.kind !== 'fish') return false;
      if (
        category === 'gifts' &&
        entry.kind !== 'gift_owned' &&
        entry.kind !== 'gift_received'
      ) {
        return false;
      }
      if (category === 'items' && entry.kind !== 'rod') {
        return false;
      }
      if (q && !entry.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [allEntries, category, search]);

  const pageSize = 15;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const slots: (VaultSlotEntry | null)[] = Array.from({ length: 15 }, (_, idx) => {
    return pageItems[idx] ?? null;
  });

  const activeEquippedRod =
    equippedRod === 'wood' || equippedRod === 'gold' ? equippedRod : null;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-[540px] aspect-[996/992] rounded-2xl shadow-2xl overflow-hidden select-none">
        {/* Exact Copy-Paste Vault Shell Image */}
        <img
          src="/assets/aistudio/image_719b2006_6463dc42.jpg"
          alt="مخزني الخزنة"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Top Bar Extra Label ("الخزنة") & Gold Pill */}
        <div className="absolute top-[2.2%] left-[12.5%] px-2.5 py-0.5 rounded-full bg-[#3E1F0D]/90 border border-[#D4A754] text-[#FDE68A] text-[11px] font-extrabold shadow-sm">
          الخزنة · 🪙 {sanil}
        </div>

        {/* Red X Close Button Overlay */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق الخزنة"
          className="absolute top-[0.8%] right-[0.8%] w-[10%] h-[10%] rounded-full cursor-pointer"
        />

        {/* 5x3 = 15 Beige Vault Grid Overlays */}
        <div className="absolute left-[3.8%] right-[3.8%] top-[14.2%] bottom-[29.8%] grid grid-cols-5 grid-rows-3 gap-[1.8%]">
          {slots.map((entry, idx) => {
            if (!entry) {
              return <div key={`empty_${idx}`} className="w-full h-full" />;
            }
            return (
              <button
                key={entry.key}
                type="button"
                onClick={() => {
                  if (entry.kind === 'rod' && entry.rodId) {
                    setRodPrompt(entry.rodId);
                    setFishAction(null);
                  } else if (entry.kind === 'fish' && entry.fishId) {
                    setFishAction({
                      fishId: entry.fishId,
                      title: entry.title,
                      count: entry.fishCount || 1,
                    });
                    setRodPrompt(null);
                  } else if (entry.kind === 'gift_received' && entry.receivedGift) {
                    onUseReceivedGift(entry.receivedGift);
                  } else if (entry.kind === 'gift_owned') {
                    onClose();
                    onOpenGiftModal();
                  }
                }}
                title={entry.title}
                className="relative w-full h-full rounded-xl flex flex-col items-center justify-center p-1 hover:bg-amber-900/10 active:scale-95 transition-transform cursor-pointer overflow-hidden"
              >
                {entry.kind === 'rod' && entry.rodId ? (
                  <RodSlotSvg rodId={entry.rodId} />
                ) : entry.kind === 'fish' ? (
                  <FishSlotSvg color={entry.color || '#38BDF8'} />
                ) : (
                  <span className="text-2xl sm:text-3xl leading-none">{entry.emoji}</span>
                )}

                <span className="mt-0.5 text-[9px] sm:text-[10px] font-extrabold text-[#4A2B11] leading-tight line-clamp-1 w-full text-center px-0.5">
                  {entry.title}
                </span>

                {/* Count badge */}
                {typeof entry.fishCount === 'number' && (
                  <span className="absolute top-1 right-1 px-1.5 py-0.2 rounded-full bg-[#5D3313] text-[#FEF3C7] text-[9px] font-black tabular-nums shadow">
                    {entry.fishCount}
                  </span>
                )}

                {/* Expiry countdown for caught fish */}
                {entry.kind === 'fish' && entry.badgeText && (
                  <span
                    className={`mt-0.5 inline-flex items-center gap-0.5 px-1.5 py-0.2 rounded-full text-[8px] font-extrabold tabular-nums ${
                      entry.urgent
                        ? 'bg-rose-600 text-white'
                        : 'bg-sky-700 text-white'
                    }`}
                  >
                    <Clock className="w-2 h-2" />
                    {entry.badgeText}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Bottom 4 Category Icon Buttons Overlays */}
        <button
          type="button"
          onClick={() => {
            setCategory('all');
            setPage(1);
          }}
          title="الكل"
          aria-label="الكل"
          className={`absolute left-[3.6%] top-[72.8%] w-[10.8%] h-[11.5%] rounded-xl cursor-pointer transition-all ${
            category === 'all' ? 'ring-2 ring-amber-600 bg-amber-400/20' : 'hover:bg-black/5'
          }`}
        />
        <button
          type="button"
          onClick={() => {
            setCategory(category === 'fish' ? 'all' : 'fish');
            setPage(1);
          }}
          title="الأسماك (صلاحية ساعة)"
          aria-label="الأسماك"
          className={`absolute left-[16.4%] top-[72.8%] w-[7.8%] h-[11.5%] rounded-xl cursor-pointer transition-all ${
            category === 'fish' ? 'ring-2 ring-sky-600 bg-sky-400/20' : 'hover:bg-black/5'
          }`}
        />
        <button
          type="button"
          onClick={() => {
            setCategory(category === 'items' ? 'all' : 'items');
            setPage(1);
          }}
          title="الصنارة"
          aria-label="الصنارة"
          className={`absolute left-[26.2%] top-[72.8%] w-[11.5%] h-[11.5%] rounded-xl cursor-pointer transition-all ${
            category === 'items' ? 'ring-2 ring-amber-700 bg-amber-400/20' : 'hover:bg-black/5'
          }`}
        />
        <button
          type="button"
          onClick={() => {
            setCategory(category === 'gifts' ? 'all' : 'gifts');
            setPage(1);
          }}
          title="الهدايا"
          aria-label="الهدايا"
          className={`absolute left-[38.2%] top-[72.8%] w-[10.5%] h-[11.5%] rounded-xl cursor-pointer transition-all ${
            category === 'gifts' ? 'ring-2 ring-pink-600 bg-pink-400/20' : 'hover:bg-black/5'
          }`}
        />

        {/* Search Input Overlay ("ابحث") */}
        <div className="absolute left-[51.2%] right-[4.3%] top-[74.1%] h-[9.2%] flex items-center">
          <input
            type="text"
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            placeholder="ابحث"
            className={`w-full h-full px-3 rounded-xl text-right text-sm font-bold text-[#3D2512] outline-none ${
              search ? 'bg-[#E5ECE9]' : 'bg-transparent placeholder:text-transparent'
            }`}
          />
        </div>

        {/* Pagination Controls Overlay ("< 1 / N >") */}
        <div className="absolute left-[2.6%] top-[86.8%] w-[36.6%] h-[9.2%] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            aria-label="السابق"
            className="w-[24%] h-full cursor-pointer disabled:opacity-40 flex items-center justify-center text-transparent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-[50%] h-[84%] rounded-lg bg-white flex items-center justify-center text-sm sm:text-base font-black text-[#291B0E] tabular-nums">
            {safePage} / {totalPages}
          </div>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            aria-label="التالي"
            className="w-[24%] h-full cursor-pointer disabled:opacity-40 flex items-center justify-center text-transparent"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>

        {/* Equipped Rod Indicator in open bottom-right space — Mutual Exclusion (not in grid slots!) */}
        {activeEquippedRod && (
          <button
            type="button"
            onClick={() => {
              setRodPrompt(activeEquippedRod);
              setFishAction(null);
            }}
            className="absolute right-[4.3%] bottom-[4.4%] h-[9.2%] px-3 rounded-xl bg-[#5D3313] hover:bg-[#4A270D] border-2 border-[#D4A754] text-[#FDE68A] flex items-center gap-2 shadow-md cursor-pointer"
          >
            <span className="text-[11px] font-extrabold whitespace-nowrap">
              في يدك: {FISHING_RODS[activeEquippedRod].name}
            </span>
          </button>
        )}

        {/* Quick Fish Sell Action Bar when not holding rod */}
        {!activeEquippedRod && totalFishCount > 0 && (
          <button
            type="button"
            onClick={onSellAllFish}
            className="absolute right-[4.3%] bottom-[4.4%] h-[9.2%] px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 border-2 border-emerald-400 text-white flex items-center gap-1.5 text-[11px] font-extrabold shadow-md cursor-pointer"
          >
            <UtensilsCrossed className="w-3.5 h-3.5" />
            <span>بيع الأسماك (+{totalCoinsValue} 🪙)</span>
          </button>
        )}

        {/* Rod Action Modal — STRICTLY ONLY 2 BUTTONS ("امسكها" and "اتركها") */}
        {rodPrompt && (
          <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-[300px] bg-[#FDF6E9] border-4 border-[#7C3F18] rounded-2xl p-4 shadow-2xl text-center space-y-3">
              <div className="flex flex-col items-center gap-1.5">
                <div className="w-16 h-16 rounded-2xl bg-[#F3E5CB] border-2 border-[#9C7438] flex items-center justify-center">
                  <RodSlotSvg rodId={rodPrompt} />
                </div>
                <h3 className="text-sm font-black text-[#4A2B11]">
                  {FISHING_RODS[rodPrompt].name}
                </h3>
              </div>

              <div className="grid grid-cols-2 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    onEquipRod(rodPrompt);
                    setRodPrompt(null);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-black shadow cursor-pointer"
                >
                  امسكها
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onEquipRod('none');
                    setRodPrompt(null);
                  }}
                  className="py-2.5 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-sm font-black shadow cursor-pointer"
                >
                  اتركها
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Quick Fish Popup when clicking a fish slot */}
        {fishAction && (
          <div className="absolute inset-0 z-30 bg-black/55 backdrop-blur-[1px] flex items-center justify-center p-4">
            <div className="w-full max-w-[310px] bg-[#FDF6E9] border-4 border-[#7C3F18] rounded-2xl p-4 shadow-2xl text-center space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-black text-[#4A2B11]">
                  {fishAction.title} (×{fishAction.count})
                </h3>
                <button
                  type="button"
                  onClick={() => setFishAction(null)}
                  className="p-1 text-[#7C3F18] hover:text-black cursor-pointer"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <div className="flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => {
                    onSellFish(fishAction.fishId, 1);
                    setFishAction(null);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-black cursor-pointer"
                >
                  بيع سمكة للمطعم (+{BAG_FISH_RESTAURANT_PRICE} 🪙)
                </button>
                {roomId !== 'restaurant' && !inPrison && (
                  <button
                    type="button"
                    onClick={() => {
                      setFishAction(null);
                      onClose();
                      onGoToRestaurant();
                    }}
                    className="w-full py-2 px-3 rounded-xl bg-amber-700 hover:bg-amber-800 text-white text-xs font-black cursor-pointer"
                  >
                    الذهاب إلى المطعم
                  </button>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
