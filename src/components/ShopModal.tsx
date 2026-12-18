import { useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight } from 'lucide-react';
import {
  SHOP_CATALOG,
  inferDefaultBottomForTop,
  isItemAllowedForGender,
} from '../data/catalog';
import type { AvatarAppearance, Direction, ShopItem } from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface ShopModalProps {
  sanil: number;
  gems: number;
  currentAvatar: AvatarAppearance;
  ownedItems: string[];
  furnitureInventory?: string[];
  onBuyItem: (item: ShopItem) => void;
  onEquipItem: (item: ShopItem) => void;
  onOpenCurrencySoon?: () => void;
  onClose: () => void;
}

type FashionTab =
  | 'all'
  | 'glasses'
  | 'bottom'
  | 'accessory'
  | 'tops'
  | 'bag'
  | 'hair'
  | 'cap'
  | 'shoes'
  | 'dresses';

const TOP_CATEGORY_SLOTS: { id: Exclude<FashionTab, 'all'>; label: string }[] = [
  { id: 'glasses', label: 'نظارات' },
  { id: 'bottom', label: 'بناطيل وشورتات' },
  { id: 'accessory', label: 'إكسسوارات' },
  { id: 'tops', label: 'بلوزات وجاكيتات' },
  { id: 'bag', label: 'حقائب' },
  { id: 'hair', label: 'تسريحات الشعر' },
  { id: 'cap', label: 'قبعات' },
  { id: 'shoes', label: 'أحذية' },
  { id: 'dresses', label: 'فساتين' },
];

const DRESS_IDS = new Set([
  'top_girl_yellow_dress',
  'top_girl_pink_flower_dress',
  'top_girl_green_dress',
  'top_girl_red_polka_dress',
]);

const DIRECTIONS: Direction[] = ['SE', 'SW', 'NW', 'NE'];

function FashionItemSvg({
  item,
  hairColor,
}: {
  item: ShopItem;
  hairColor: string;
}) {
  const color = item.defaultColor || '#38BDF8';

  if (item.category === 'glasses') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <rect x="6" y="18" width="15" height="10" rx="3.5" fill={color} stroke="#1E293B" strokeWidth="2" />
        <rect x="27" y="18" width="15" height="10" rx="3.5" fill={color} stroke="#1E293B" strokeWidth="2" />
        <path d="M21 22 H27" stroke="#1E293B" strokeWidth="2.4" />
      </svg>
    );
  }
  if (item.category === 'bag') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path d="M18 17 C18 11, 30 11, 30 17" fill="none" stroke="#451A03" strokeWidth="2.5" />
        <rect x="11" y="17" width="26" height="20" rx="4" fill={color} stroke="#451A03" strokeWidth="2" />
        <rect x="21" y="23" width="6" height="5" rx="1.5" fill="#FDE047" />
      </svg>
    );
  }
  if (item.category === 'cap') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path d="M11 28 C11 15, 37 15, 37 28 Z" fill={color} stroke="#1E293B" strokeWidth="2" />
        <ellipse cx="29" cy="29" rx="14" ry="3.5" fill={color} stroke="#1E293B" strokeWidth="1.8" />
      </svg>
    );
  }
  if (item.category === 'shoes') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path
          d="M11 30 L16 17 L24 22 L38 26 C40 27, 40 33, 37 34 H11 Z"
          fill={color}
          stroke="#1E293B"
          strokeWidth="2"
          strokeLinejoin="round"
        />
        <path d="M11 33 H38" stroke="#FFFFFF" strokeWidth="2.5" strokeLinecap="round" />
      </svg>
    );
  }
  if (item.category === 'top') {
    if (DRESS_IDS.has(item.id)) {
      return (
        <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
          <path
            d="M16 8 L20 13 H28 L32 8 L36 12 L32 22 L39 40 H9 L16 22 L12 12 Z"
            fill={color}
            stroke="#2D1B0E"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M16 22 H32" stroke="#FFFFFF" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    }
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path
          d="M14 10 L19 7 L24 11 L29 7 L34 10 L42 18 L37 25 L34 22 V40 H14 V22 L11 25 L6 18 Z"
          fill={color}
          stroke="#2D1B0E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (item.category === 'bottom') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path
          d="M13 8 H35 L37 40 H27 L24 22 L21 40 H11 Z"
          fill={color}
          stroke="#2D1B0E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (item.category === 'hair') {
    return (
      <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
        <path
          d="M10 34 C9 16, 16 8, 24 8 C32 8, 39 16, 38 34 C35 38, 31 35, 31 28 C31 20, 28 17, 24 17 C20 17, 17 20, 17 28 C17 35, 13 38, 10 34 Z"
          fill={hairColor}
          stroke="#2D1B0E"
          strokeWidth="2"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 48 48" className="w-11 h-11" aria-hidden="true">
      <path
        d="M9 35 L7 16 L17 24 L24 12 L31 24 L41 16 L39 35 Z"
        fill="#FACC15"
        stroke="#78350F"
        strokeWidth="2"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function ShopModal({
  sanil,
  gems,
  currentAvatar,
  ownedItems,
  onBuyItem,
  onEquipItem,
  onOpenCurrencySoon,
  onClose,
}: ShopModalProps) {
  const [category, setCategory] = useState<FashionTab>('tops');
  const [search, setSearch] = useState('');
  const [sortBy, setSortBy] = useState<'date' | 'price_asc' | 'price_desc'>('date');
  const [page, setPage] = useState(1);
  const [tryOnItem, setTryOnItem] = useState<ShopItem | null>(null);
  const [previewDir, setPreviewDir] = useState<Direction>('SE');
  const [previewWalk, setPreviewWalk] = useState(false);

  // Clothing / Accessories / Shoes ONLY — strictly filtered by character gender (no opposite-gender clothing)
  const fashionCatalog = useMemo(
    () =>
      SHOP_CATALOG.filter(
        (item) =>
          item.category !== 'furniture' &&
          isItemAllowedForGender(item, currentAvatar.gender)
      ),
    [currentAvatar.gender]
  );

  const items = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = fashionCatalog.filter((item) => {
      if (category === 'tops') {
        if (item.category !== 'top' || DRESS_IDS.has(item.id)) return false;
      } else if (category === 'dresses') {
        if (item.category !== 'top' || !DRESS_IDS.has(item.id)) return false;
      } else if (category !== 'all') {
        if (item.category !== category) return false;
      }
      if (q && !item.name.toLowerCase().includes(q)) return false;
      return true;
    });
    return [...list].sort((a, b) => {
      if (sortBy === 'price_asc') return a.price - b.price;
      if (sortBy === 'price_desc') return b.price - a.price;
      return (b.createdAt || 0) - (a.createdAt || 0);
    });
  }, [fashionCatalog, category, search, sortBy]);

  const pageSize = 9;
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const pageItems = items.slice((safePage - 1) * pageSize, safePage * pageSize);

  const activeBottom =
    currentAvatar.bottomId || inferDefaultBottomForTop(currentAvatar.topId);

  const isItemOwned = (item: ShopItem) => ownedItems.includes(item.id);

  const isItemEquipped = (item: ShopItem) =>
    (item.category === 'top' && currentAvatar.topId === item.topStyle) ||
    (item.category === 'bottom' && activeBottom === item.bottomStyle) ||
    (item.category === 'hair' && currentAvatar.hairStyle === item.hairStyle) ||
    (item.category === 'accessory' && currentAvatar.accessoryId === item.accessoryId) ||
    (item.category === 'glasses' && currentAvatar.glassesId === item.id) ||
    (item.category === 'bag' && currentAvatar.bagId === item.id) ||
    (item.category === 'cap' && currentAvatar.capId === item.id) ||
    (item.category === 'shoes' &&
      (item.shoeStyle ? currentAvatar.shoeStyle === item.shoeStyle : false) &&
      (!item.defaultColor ||
        currentAvatar.shoeColor?.toLowerCase() === item.defaultColor.toLowerCase()));

  const stageAvatar = useMemo<AvatarAppearance>(() => {
    if (!tryOnItem || !isItemAllowedForGender(tryOnItem, currentAvatar.gender)) {
      return currentAvatar;
    }
    const base: AvatarAppearance = { ...currentAvatar };

    if (tryOnItem.category === 'top' && tryOnItem.topStyle) {
      return {
        ...base,
        topId: tryOnItem.topStyle,
        topColor: tryOnItem.defaultColor || base.topColor,
      };
    }
    if (tryOnItem.category === 'bottom' && tryOnItem.bottomStyle) {
      return {
        ...base,
        bottomId: tryOnItem.bottomStyle,
        bottomColor: tryOnItem.defaultColor || base.bottomColor,
      };
    }
    if (tryOnItem.category === 'hair' && tryOnItem.hairStyle) {
      return { ...base, hairStyle: tryOnItem.hairStyle };
    }
    if (tryOnItem.category === 'accessory') {
      return { ...currentAvatar, accessoryId: tryOnItem.accessoryId || 'none' };
    }
    if (tryOnItem.category === 'glasses') {
      return { ...currentAvatar, glassesId: tryOnItem.id };
    }
    if (tryOnItem.category === 'bag') {
      return { ...currentAvatar, bagId: tryOnItem.id };
    }
    if (tryOnItem.category === 'cap') {
      return { ...currentAvatar, capId: tryOnItem.id };
    }
    if (tryOnItem.category === 'shoes') {
      return {
        ...currentAvatar,
        shoeStyle: tryOnItem.shoeStyle || currentAvatar.shoeStyle,
        shoeColor: tryOnItem.defaultColor || currentAvatar.shoeColor,
      };
    }
    return currentAvatar;
  }, [tryOnItem, currentAvatar]);

  const rotatePreview = (delta: number) => {
    const idx = DIRECTIONS.indexOf(previewDir);
    setPreviewDir(DIRECTIONS[(idx + delta + DIRECTIONS.length) % DIRECTIONS.length]);
  };

  const selectedOwned = tryOnItem ? isItemOwned(tryOnItem) : false;
  const selectedUsesGems = tryOnItem?.currency === 'gems';
  const selectedCanAfford = tryOnItem
    ? selectedUsesGems
      ? gems >= tryOnItem.price
      : sanil >= tryOnItem.price
    : false;

  const handleBagAction = () => {
    if (!tryOnItem) return;
    if (selectedOwned) {
      onEquipItem(tryOnItem);
    } else if (selectedCanAfford) {
      onBuyItem(tryOnItem);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4">
      <div className="relative w-full max-w-[590px] aspect-[925/1120] rounded-2xl shadow-2xl overflow-hidden select-none">
        {/* Exact Copy-Paste Fashion Shopping Store Shell */}
        <img
          src="/assets/aistudio/image_80c723e8_3cc7e92c.jpg"
          alt="متجر شقاوة للتسوق"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Balance Pill on Top Left Purple Header */}
        <button
          type="button"
          onClick={onOpenCurrencySoon}
          className="absolute top-[1.8%] left-[12.5%] px-2.5 py-0.5 rounded-full bg-black/45 border border-amber-300/60 text-white text-[11px] font-extrabold tabular-nums flex items-center gap-2 cursor-pointer"
        >
          <span>🪙 {sanil}</span>
          <span className="text-cyan-300">💎 {gems}</span>
        </button>

        {/* Red X Close Button Overlay */}
        <button
          type="button"
          onClick={onClose}
          aria-label="إغلاق المتجر"
          className="absolute top-[0.6%] right-[0.4%] w-[8.8%] h-[6.5%] rounded-full cursor-pointer"
        />

        {/* Top 9 Category Icon Overlays (LTR matches baked-in icon order left-to-right) */}
        <div
          dir="ltr"
          className="absolute left-[17%] right-[15%] top-[9.8%] h-[7.1%] grid grid-cols-9"
        >
          {TOP_CATEGORY_SLOTS.map((slot) => {
            if (slot.id === 'dresses' && currentAvatar.gender !== 'girl') {
              return (
                <div
                  key={slot.id}
                  aria-hidden="true"
                  className="w-full h-full rounded-lg bg-[#DDD7EE]/85 pointer-events-none"
                />
              );
            }
            return (
              <button
                key={slot.id}
                type="button"
                title={slot.label}
                aria-label={slot.label}
                onClick={() => {
                  setCategory(slot.id);
                  setPage(1);
                }}
                className={`w-full h-full rounded-lg cursor-pointer transition-all ${
                  category === slot.id
                    ? 'border-2 border-[#EA580C] ring-2 ring-[#F97316] bg-orange-400/20 shadow-[0_0_8px_rgba(249,115,22,0.5)]'
                    : 'hover:bg-white/20'
                }`}
              />
            );
          })}
        </div>

        {/* 3x3 Beige Cards Grid */}
        <div className="absolute left-[5.2%] w-[62.2%] top-[20.3%] bottom-[17%] grid grid-cols-3 grid-rows-3 gap-[2.2%]">
          {Array.from({ length: 9 }, (_, idx) => {
            const item = pageItems[idx];
            if (!item) return <div key={`empty_${idx}`} />;
            const isSelected = tryOnItem?.id === item.id;
            const owned = isItemOwned(item);
            const equipped = isItemEquipped(item);
            const usesGems = item.currency === 'gems';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTryOnItem(item)}
                className={`relative w-full h-full rounded-xl p-1 sm:p-1.5 flex flex-col items-center justify-between text-center cursor-pointer transition-all ${
                  isSelected
                    ? 'ring-2 ring-amber-500 bg-amber-100/45 shadow-md'
                    : 'hover:bg-amber-900/5'
                }`}
              >
                {equipped && (
                  <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-emerald-600 text-white flex items-center justify-center shadow">
                    <Check className="w-2.5 h-2.5" />
                  </span>
                )}
                <div className="flex-1 flex items-center justify-center pt-1">
                  <FashionItemSvg
                    item={item}
                    hairColor={currentAvatar.hairColor}
                  />
                </div>
                <div className="w-full space-y-0.5">
                  <div className="text-[9px] sm:text-[10px] font-extrabold text-[#4A2B11] truncate">
                    {item.name}
                  </div>
                  <div className="text-[9px] sm:text-[10px] font-black tabular-nums">
                    {equipped ? (
                      <span className="text-emerald-700">مُجهَّز ✓</span>
                    ) : owned ? (
                      <span className="text-amber-800">مملوك · ارتداء</span>
                    ) : item.price === 0 ? (
                      <span className="text-emerald-700">مجاني</span>
                    ) : (
                      <span className={usesGems ? 'text-cyan-700' : 'text-[#B45309]'}>
                        {item.price} {usesGems ? '💎' : '🪙'}
                      </span>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Right Lit Pedestal Live Character Try-On */}
        <div className="absolute left-[71%] right-[1.5%] top-[36%] bottom-[31%] flex flex-col items-center justify-end pointer-events-none">
          <div className="scale-[0.82] sm:scale-95 origin-bottom">
            <AvatarPreviewCanvas
              avatar={stageAvatar}
              pose={previewWalk ? 'walk' : 'idle'}
              direction={previewDir}
              size={158}
              animate={true}
              showPedestal={false}
            />
          </div>
        </div>

        {/* Pedestal Rotate Left & Right Arrows */}
        <button
          type="button"
          onClick={() => rotatePreview(-1)}
          aria-label="تدوير يسار"
          className="absolute left-[71.2%] top-[64.5%] w-[6.8%] h-[5.2%] rounded-lg cursor-pointer"
        />
        <button
          type="button"
          onClick={() => rotatePreview(1)}
          aria-label="تدوير يمين"
          className="absolute left-[91.8%] top-[64.5%] w-[6.8%] h-[5.2%] rounded-lg cursor-pointer"
        />

        {/* Selected Item Price Pill right under pedestal */}
        {tryOnItem && (
          <div className="absolute left-[71.8%] w-[26.2%] top-[71.6%] text-center pointer-events-none">
            <span className="inline-block px-2 py-0.2 rounded-full bg-[#4A2B11] text-[#FEF3C7] text-[9px] font-extrabold truncate max-w-full shadow">
              {selectedOwned
                ? 'اضغط الشنطة لارتدائه'
                : `${tryOnItem.price} ${selectedUsesGems ? '💎' : '🪙'} للشراء`}
            </span>
          </div>
        )}

        {/* Yellow "إمسح" Button Overlay (Clears Try-On) */}
        <button
          type="button"
          onClick={() => setTryOnItem(null)}
          aria-label="إمسح المعاينة"
          className="absolute left-[71.8%] top-[75.1%] w-[26.2%] h-[6.4%] rounded-xl cursor-pointer hover:bg-white/15 active:scale-95 transition-transform"
        />

        {/* Purple Mirror Button Overlay (Toggle Walk Preview) */}
        <button
          type="button"
          onClick={() => setPreviewWalk((v) => !v)}
          title={previewWalk ? 'إيقاف المشي' : 'معاينة المشي'}
          aria-label="معاينة المشي"
          className="absolute left-[73.2%] top-[87.6%] w-[8.5%] h-[9.2%] rounded-xl cursor-pointer hover:bg-purple-500/15"
        />

        {/* Red Shopping Bag Button Overlay (Buy or Equip Selected Try-On Item) */}
        <button
          type="button"
          disabled={!tryOnItem || (!selectedOwned && !selectedCanAfford)}
          onClick={handleBagAction}
          title={selectedOwned ? 'ارتداء القطعة' : 'شراء وارتداء'}
          aria-label="شراء"
          className={`absolute left-[84.5%] top-[87.4%] w-[9.2%] h-[9.2%] rounded-xl cursor-pointer transition-transform ${
            tryOnItem && (selectedOwned || selectedCanAfford)
              ? 'ring-2 ring-emerald-500 bg-emerald-400/20 hover:scale-105'
              : 'opacity-70 cursor-not-allowed'
          }`}
        />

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

        {/* Bottom Pagination Overlay ("< 1 / N >") */}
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
