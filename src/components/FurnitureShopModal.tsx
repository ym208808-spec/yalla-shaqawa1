import { useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { SHOP_CATALOG } from '../data/catalog';
import type { FurnitureGroupId, PropType, ShopItem } from '../types/game';

interface FurnitureShopModalProps {
  sanil: number;
  gems: number;
  furnitureInventory: string[];
  onBuyItem: (item: ShopItem) => void;
  onClose: () => void;
}

const ROW_1_GROUPS: { id: FurnitureGroupId; label: string }[] = [
  { id: 'bed', label: 'أسرّة' },
  { id: 'window', label: 'شبابيك وستائر' },
  { id: 'guitar', label: 'آلات موسيقية' },
  { id: 'clock', label: 'ساعات' },
  { id: 'fridge', label: 'ثلاجات ومطبخ' },
  { id: 'vanity', label: 'تسريحات' },
  { id: 'door', label: 'أبواب' },
  { id: 'sofa', label: 'أرائك وكراسي' },
  { id: 'tv', label: 'شاشات' },
  { id: 'table', label: 'طاولات' },
];

const ROW_2_GROUPS: { id: FurnitureGroupId; label: string }[] = [
  { id: 'chair', label: 'كراسي' },
  { id: 'lamp', label: 'إضاءة' },
  { id: 'rug', label: 'سجاد' },
  { id: 'plant', label: 'نباتات' },
  { id: 'gears', label: 'ديكور جداري' },
  { id: 'statue', label: 'تماثيل' },
  { id: 'bathtub', label: 'حمام' },
  { id: 'wardrobe', label: 'دواليب' },
  { id: 'mystery', label: 'صناديق الحظ' },
];

function FurnitureMiniSvg({ propType }: { propType?: PropType }) {
  switch (propType) {
    case 'bed_cozy':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="7" y="16" width="10" height="19" rx="2.5" fill="#78350F" stroke="#451A03" strokeWidth="1.8" />
          <rect x="11" y="23" width="29" height="11" rx="3" fill="#F8FAFC" stroke="#64748B" strokeWidth="1.8" />
          <rect x="22" y="22" width="18" height="12" rx="3" fill="#6366F1" stroke="#3730A3" strokeWidth="1.8" />
        </svg>
      );
    case 'window_curtain':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="10" y="9" width="28" height="28" rx="3" fill="#BAE6FD" stroke="#78350F" strokeWidth="2" />
          <rect x="9" y="9" width="7" height="28" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
          <rect x="32" y="9" width="7" height="28" rx="2" fill="#F59E0B" stroke="#78350F" strokeWidth="1.5" />
        </svg>
      );
    case 'guitar_stand':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <ellipse cx="24" cy="31" rx="9" ry="10" fill="#D97706" stroke="#451A03" strokeWidth="2" />
          <circle cx="24" cy="30" r="3" fill="#292524" />
          <rect x="22" y="8" width="4" height="17" fill="#78350F" stroke="#451A03" strokeWidth="1.5" />
        </svg>
      );
    case 'wall_clock':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="24" cy="24" r="14" fill="#FEF3C7" stroke="#2563EB" strokeWidth="3" />
          <path d="M24 24 V15 M24 24 L31 27" stroke="#1E293B" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'fridge_retro':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="13" y="8" width="22" height="32" rx="4" fill="#6EE7B7" stroke="#065F46" strokeWidth="2" />
          <path d="M13 21 H35" stroke="#065F46" strokeWidth="1.8" />
          <path d="M30 13 V17 M30 25 V32" stroke="#FFFFFF" strokeWidth="2.2" strokeLinecap="round" />
        </svg>
      );
    case 'vanity_dresser':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <ellipse cx="24" cy="17" rx="9" ry="10" fill="#BAE6FD" stroke="#EC4899" strokeWidth="2.2" />
          <rect x="10" y="27" width="28" height="13" rx="3" fill="#FCE7F3" stroke="#DB2777" strokeWidth="2" />
        </svg>
      );
    case 'door_wood':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="14" y="8" width="20" height="32" rx="2.5" fill="#A16207" stroke="#451A03" strokeWidth="2" />
          <circle cx="30" cy="25" r="2.2" fill="#FACC15" />
        </svg>
      );
    case 'armchair_red':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="10" y="14" width="28" height="14" rx="5" fill="#DC2626" stroke="#7F1D1D" strokeWidth="2" />
          <rect x="8" y="24" width="32" height="11" rx="4" fill="#EF4444" stroke="#7F1D1D" strokeWidth="2" />
        </svg>
      );
    case 'sofa_velvet':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="8" y="16" width="32" height="14" rx="6" fill="#0F766E" stroke="#134E4A" strokeWidth="2" />
          <rect x="6" y="24" width="36" height="10" rx="4" fill="#14B8A6" stroke="#134E4A" strokeWidth="2" />
        </svg>
      );
    case 'tv_flat':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="8" y="11" width="32" height="20" rx="3" fill="#334155" stroke="#0F172A" strokeWidth="2" />
          <rect x="11" y="14" width="26" height="14" rx="1.5" fill="#38BDF8" />
          <path d="M24 31 V37 M16 37 H32" stroke="#1E293B" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'table_coffee':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <ellipse cx="24" cy="22" rx="16" ry="7" fill="#B45309" stroke="#451A03" strokeWidth="2" />
          <path d="M13 27 L11 37 M35 27 L37 37" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'chair_wood':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="15" y="10" width="18" height="13" rx="2" fill="#DC2626" stroke="#7F1D1D" strokeWidth="1.8" />
          <rect x="13" y="23" width="22" height="6" rx="2" fill="#EF4444" stroke="#7F1D1D" strokeWidth="1.8" />
          <path d="M16 29 V39 M32 29 V39" stroke="#78350F" strokeWidth="2.5" strokeLinecap="round" />
        </svg>
      );
    case 'lamp_floor':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <path d="M15 20 L19 10 H29 L33 20 Z" fill="#38BDF8" stroke="#0369A1" strokeWidth="2" strokeLinejoin="round" />
          <path d="M24 20 V38" stroke="#78350F" strokeWidth="2.6" strokeLinecap="round" />
          <ellipse cx="24" cy="39" rx="8" ry="3" fill="#B45309" />
        </svg>
      );
    case 'rug_persian':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <ellipse cx="24" cy="24" rx="18" ry="10" fill="#9F1239" stroke="#F59E0B" strokeWidth="2" />
          <ellipse cx="24" cy="24" rx="10" ry="5" fill="#FDE68A" />
        </svg>
      );
    case 'plant_palm':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <path d="M17 28 H31 L28 40 H20 Z" fill="#D97706" stroke="#78350F" strokeWidth="2" />
          <circle cx="19" cy="19" r="7" fill="#16A34A" stroke="#14532D" strokeWidth="1.6" />
          <circle cx="29" cy="19" r="7" fill="#22C55E" stroke="#14532D" strokeWidth="1.6" />
          <circle cx="24" cy="14" r="7" fill="#15803D" stroke="#14532D" strokeWidth="1.6" />
        </svg>
      );
    case 'wall_gears':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <circle cx="20" cy="20" r="8" fill="#64748B" stroke="#1E293B" strokeWidth="2" />
          <circle cx="31" cy="30" r="6" fill="#F59E0B" stroke="#78350F" strokeWidth="2" />
        </svg>
      );
    case 'statue_art':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="16" y="29" width="16" height="11" rx="2" fill="#CBD5E1" stroke="#475569" strokeWidth="1.8" />
          <circle cx="24" cy="19" r="8" fill="#FACC15" stroke="#92400E" strokeWidth="1.8" />
        </svg>
      );
    case 'bathtub_white':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <path d="M8 22 H40 L37 36 H11 Z" fill="#F8FAFC" stroke="#64748B" strokeWidth="2" strokeLinejoin="round" />
          <rect x="11" y="18" width="26" height="4" rx="2" fill="#38BDF8" />
        </svg>
      );
    case 'wardrobe_wood':
    case 'bookshelf':
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="13" y="9" width="22" height="31" rx="2.5" fill="#B45309" stroke="#451A03" strokeWidth="2" />
          <path d="M24 9 V40" stroke="#451A03" strokeWidth="1.8" />
          <circle cx="21" cy="24" r="1.5" fill="#FDE047" />
          <circle cx="27" cy="24" r="1.5" fill="#FDE047" />
        </svg>
      );
    case 'mystery_crate':
    case 'arcade_retro':
    default:
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <rect x="12" y="12" width="24" height="24" rx="4" fill="#9333EA" stroke="#3B0764" strokeWidth="2" />
          <text x="24" y="30" textAnchor="middle" fontSize="18" fontWeight="900" fill="#FDE047">
            ?
          </text>
        </svg>
      );
  }
}

export function FurnitureShopModal({
  sanil,
  gems,
  furnitureInventory,
  onBuyItem,
  onClose,
}: FurnitureShopModalProps) {
  const [group, setGroup] = useState<FurnitureGroupId>('bed');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'price_asc' | 'price_desc'>('date');
  const [page, setPage] = useState(1);

  const furnitureCatalog = useMemo(
    () => SHOP_CATALOG.filter((item) => item.category === 'furniture'),
    []
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = furnitureCatalog.filter((item) => {
      if (item.furnitureGroup !== group) return false;
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [furnitureCatalog, group, search, sortBy]);

  const pageSize = 12;
  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const countInInventory = (id: string) =>
    furnitureInventory.filter((fid) => fid === id).length;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-[590px] aspect-[925/1120] rounded-2xl shadow-2xl overflow-hidden select-none">
        {/* Exact Copy-Paste Furniture Store Shell */}
        <img
          src="/assets/aistudio/image_2521a8e6_b5493398.jpg"
          alt="متجر شقاوة للمفروشات"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Balance Pill on Top Left Purple Header */}
        <div className="absolute top-[1.8%] left-[12.5%] px-2.5 py-0.5 rounded-full bg-black/45 border border-amber-300/60 text-white text-[11px] font-extrabold tabular-nums flex items-center gap-2">
          <span>🪙 {sanil}</span>
          <span className="text-cyan-300">💎 {gems}</span>
        </div>

        {/* Red X Close Button Overlay */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق متجر المفروشات"
          className="absolute top-[0.6%] right-[0.4%] w-[8.8%] h-[6.5%] rounded-full cursor-pointer"
        />

        {/* Row 1 Category Overlays (10 Icons, LTR matches baked-in icon order left-to-right) */}
        <div
          dir="ltr"
          className="absolute left-[13.6%] right-[13.4%] top-[9.3%] h-[6.1%] grid grid-cols-10 gap-0.5"
        >
          {ROW_1_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              title={g.label}
              aria-label={g.label}
              onClick={() => {
                setGroup(g.id);
                setPage(1);
              }}
              className={`w-full h-full rounded-lg cursor-pointer transition-all ${
                group === g.id
                  ? 'border-2 border-[#EA580C] ring-2 ring-[#F97316] bg-orange-400/20 shadow-[0_0_8px_rgba(249,115,22,0.5)]'
                  : 'hover:bg-white/25'
              }`}
            />
          ))}
        </div>

        {/* Row 2 Category Overlays (9 Icons, LTR matches baked-in icon order left-to-right) */}
        <div
          dir="ltr"
          className="absolute left-[16.9%] right-[17%] top-[15.5%] h-[6.2%] grid grid-cols-9 gap-0.5"
        >
          {ROW_2_GROUPS.map((g) => (
            <button
              key={g.id}
              type="button"
              title={g.label}
              aria-label={g.label}
              onClick={() => {
                setGroup(g.id);
                setPage(1);
              }}
              className={`w-full h-full rounded-lg cursor-pointer transition-all ${
                group === g.id
                  ? 'border-2 border-[#EA580C] ring-2 ring-[#F97316] bg-orange-400/20 shadow-[0_0_8px_rgba(249,115,22,0.5)]'
                  : 'hover:bg-white/25'
              }`}
            />
          ))}
        </div>

        {/* 4x3 = 12 Beige Furniture Cards Grid */}
        <div className="absolute left-[4.8%] right-[4.8%] top-[23.6%] bottom-[16.2%] grid grid-cols-4 grid-rows-3 gap-[2.2%]">
          {Array.from({ length: 12 }, (_, idx) => {
            const item = pageItems[idx];
            if (!item) return <div key={`empty_${idx}`} />;
            const usesGems = item.currency === 'gems';
            const canAfford = usesGems ? gems >= item.price : sanil >= item.price;
            const ownedCount = countInInventory(item.id);
            return (
              <div
                key={item.id}
                className="relative w-full h-full rounded-xl p-1 sm:p-1.5 flex flex-col items-center justify-between text-center"
              >
                {ownedCount > 0 && (
                  <span className="absolute top-1 right-1 px-1.5 rounded-full bg-emerald-600 text-white text-[9px] font-black tabular-nums shadow">
                    ×{ownedCount}
                  </span>
                )}
                <div className="flex-1 flex items-center justify-center pt-1">
                  <FurnitureMiniSvg propType={item.propType} />
                </div>
                <div className="w-full space-y-0.5">
                  <div className="text-[9px] sm:text-[10px] font-extrabold text-[#4A2B11] truncate px-0.5">
                    {item.name}
                  </div>
                  <button
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onBuyItem(item)}
                    className={`w-full py-0.5 sm:py-1 rounded-lg text-[9px] sm:text-[10px] font-black tabular-nums cursor-pointer transition-colors ${
                      canAfford
                        ? usesGems
                          ? 'bg-cyan-600 hover:bg-cyan-700 text-white shadow-xs'
                          : 'bg-amber-600 hover:bg-amber-700 text-white shadow-xs'
                        : 'bg-stone-300 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    {item.price} {usesGems ? '💎' : '🪙'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>

        {/* Bottom Search Input Overlay ("إبحث عن المنتج") */}
        <input
          type="text"
          value={search}
          onChange={(e) => {
            setSearch(e.target.value);
            setPage(1);
          }}
          placeholder="إبحث عن المنتج"
          className={`absolute left-[3.2%] top-[86.9%] w-[33.2%] h-[4.5%] px-7 rounded-xl text-right text-xs font-bold text-[#4A2B11] outline-none ${
            search ? 'bg-[#FDFBF5]' : 'bg-transparent placeholder:text-transparent'
          }`}
        />

        {/* Bottom Sort Button Overlay ("رتب حسب التاريخ") */}
        <button
          type="button"
          onClick={() => {
            setSortBy((s) =>
              s === 'date' ? 'price_asc' : s === 'price_asc' ? 'price_desc' : 'date'
            );
            setPage(1);
          }}
          className="absolute left-[3.2%] top-[92.3%] w-[33.2%] h-[4.5%] px-4 rounded-xl text-center text-xs font-extrabold text-[#4A2B11] cursor-pointer"
        >
          <span className={sortBy === 'date' ? 'opacity-0' : 'bg-[#FDFBF5] px-2 rounded'}>
            {sortBy === 'price_asc' ? 'الأرخص أولاً' : sortBy === 'price_desc' ? 'الأغلى أولاً' : ''}
          </span>
        </button>

        {/* Bottom Pagination Overlay ("< 1 / 4 >") */}
        <div className="absolute left-[39.2%] top-[92.2%] w-[20.6%] h-[4.6%] flex items-center justify-between">
          <button
            type="button"
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            disabled={safePage <= 1}
            aria-label="السابق"
            className="w-[24%] h-full cursor-pointer disabled:opacity-40 text-transparent"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="w-[50%] h-[88%] rounded-lg bg-white flex items-center justify-center text-xs sm:text-sm font-black text-[#291B0E] tabular-nums">
            {safePage} / {totalPages}
          </div>
          <button
            type="button"
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            disabled={safePage >= totalPages}
            aria-label="التالي"
            className="w-[24%] h-full cursor-pointer disabled:opacity-40 text-transparent"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
}
