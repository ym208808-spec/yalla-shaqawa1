import { useMemo, useState } from 'react';
import { RotateCw, Shirt, X } from 'lucide-react';
import {
  FACE_STYLES,
  HAIR_COLORS,
  HAIR_STYLES_BY_GENDER,
  SHOP_CATALOG,
  SHOE_OPTIONS,
  SKIN_TONES,
  inferDefaultBottomForTop,
  isItemAllowedForGender,
} from '../data/catalog';
import type {
  AvatarAppearance,
  AvatarPose,
  Direction,
  ShopItem,
} from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface WardrobeModalProps {
  playerId: string;
  name: string;
  avatar: AvatarAppearance;
  ownedItems: string[];
  sanil: number;
  gems: number;
  onBuyItem: (item: ShopItem) => void;
  onSave: (name: string, avatar: AvatarAppearance) => Promise<string | null>;
  onClose: () => void;
}

const TOP_SWATCHES = ['#1EA6D6', '#F48FB1', '#1E3A5F', '#EF4444', '#15803D', '#23252A'];
const BOTTOM_SWATCHES = ['#1FA7D6', '#23252A', '#C5B091', '#EC4899', '#5D4037', '#1E293B'];

export function WardrobeModal({
  playerId: _playerId,
  name,
  avatar: initialAvatar,
  ownedItems,
  sanil,
  gems,
  onBuyItem,
  onSave,
  onClose,
}: WardrobeModalProps) {
  const [avatar, setAvatar] = useState<AvatarAppearance>({
    ...initialAvatar,
    faceStyle: initialAvatar.faceStyle || 'round',
    shoeStyle: initialAvatar.shoeStyle || 'sneaker',
    bottomId:
      initialAvatar.bottomId || inferDefaultBottomForTop(initialAvatar.topId),
  });
  const [previewDir, setPreviewDir] = useState<Direction>('SE');
  const [previewPose, setPreviewPose] = useState<AvatarPose>('idle');
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [showOwnedDrawer, setShowOwnedDrawer] = useState(false);

  const genderFaces = useMemo(
    () =>
      FACE_STYLES.filter(
        (f) => !f.gender || f.gender === 'unisex' || f.gender === avatar.gender
      ),
    [avatar.gender]
  );

  const genderShoeOptions = useMemo(
    () =>
      SHOE_OPTIONS.filter(
        (s) => !s.gender || s.gender === 'unisex' || s.gender === avatar.gender
      ),
    [avatar.gender]
  );

  const ownedTops = useMemo(() => {
    const owned = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'top' &&
        ownedItems.includes(i.id) &&
        isItemAllowedForGender(i, avatar.gender)
    );
    if (owned.length > 0) return owned;
    return SHOP_CATALOG.filter(
      (i) => i.category === 'top' && i.gender === avatar.gender
    ).slice(0, 3);
  }, [ownedItems, avatar.gender]);

  const ownedBottoms = useMemo(() => {
    const owned = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'bottom' &&
        ownedItems.includes(i.id) &&
        isItemAllowedForGender(i, avatar.gender)
    );
    if (owned.length > 0) return owned;
    return SHOP_CATALOG.filter(
      (i) => i.category === 'bottom' && isItemAllowedForGender(i, avatar.gender)
    ).slice(0, 3);
  }, [ownedItems, avatar.gender]);

  const ownedHairs = useMemo(() => {
    const owned = SHOP_CATALOG.filter(
      (i) =>
        i.category === 'hair' &&
        ownedItems.includes(i.id) &&
        i.gender === avatar.gender
    );
    if (owned.length > 0) {
      return owned.map((i) => ({ id: i.hairStyle!, label: i.name }));
    }
    return HAIR_STYLES_BY_GENDER[avatar.gender];
  }, [ownedItems, avatar.gender]);

  const ownedExtras = useMemo(
    () =>
      SHOP_CATALOG.filter(
        (i) =>
          (i.category === 'accessory' ||
            i.category === 'glasses' ||
            i.category === 'bag' ||
            i.category === 'cap') &&
          ownedItems.includes(i.id) &&
          isItemAllowedForGender(i, avatar.gender)
      ),
    [ownedItems, avatar.gender]
  );

  const ownedShoes = useMemo(
    () =>
      SHOP_CATALOG.filter(
        (i) =>
          i.category === 'shoes' &&
          ownedItems.includes(i.id) &&
          isItemAllowedForGender(i, avatar.gender)
      ),
    [ownedItems, avatar.gender]
  );

  const cycleSkin = (delta: number) => {
    const idx = Math.max(
      0,
      SKIN_TONES.findIndex((s) => s.hex.toLowerCase() === avatar.skinTone.toLowerCase())
    );
    const next = SKIN_TONES[(idx + delta + SKIN_TONES.length) % SKIN_TONES.length];
    setAvatar((prev) => ({ ...prev, skinTone: next.hex }));
  };

  const cycleFace = (delta: number) => {
    const idx = Math.max(
      0,
      genderFaces.findIndex((f) => f.id === (avatar.faceStyle || 'round'))
    );
    const next = genderFaces[(idx + delta + genderFaces.length) % genderFaces.length];
    setAvatar((prev) => ({ ...prev, faceStyle: next.id }));
  };

  const cycleHair = (delta: number) => {
    const idx = Math.max(
      0,
      ownedHairs.findIndex((h) => h.id === avatar.hairStyle)
    );
    const next = ownedHairs[(idx + delta + ownedHairs.length) % ownedHairs.length];
    setAvatar((prev) => ({ ...prev, hairStyle: next.id }));
  };

  const cycleHairColor = () => {
    const idx = Math.max(
      0,
      HAIR_COLORS.findIndex((c) => c.toLowerCase() === avatar.hairColor.toLowerCase())
    );
    const next = HAIR_COLORS[(idx + 1) % HAIR_COLORS.length];
    setAvatar((prev) => ({ ...prev, hairColor: next }));
  };

  const cycleTop = (delta: number) => {
    const idx = Math.max(
      0,
      ownedTops.findIndex((t) => t.topStyle === avatar.topId)
    );
    const next = ownedTops[(idx + delta + ownedTops.length) % ownedTops.length];
    if (!next?.topStyle) return;
    setAvatar((prev) => ({
      ...prev,
      topId: next.topStyle!,
      topColor: next.defaultColor || prev.topColor,
    }));
  };

  const cycleTopColor = () => {
    const idx = Math.max(
      0,
      TOP_SWATCHES.findIndex((c) => c.toLowerCase() === avatar.topColor.toLowerCase())
    );
    const next = TOP_SWATCHES[(idx + 1) % TOP_SWATCHES.length];
    setAvatar((prev) => ({ ...prev, topColor: next }));
  };

  const cycleBottom = (delta: number) => {
    const active = avatar.bottomId || inferDefaultBottomForTop(avatar.topId);
    const idx = Math.max(
      0,
      ownedBottoms.findIndex((b) => b.bottomStyle === active)
    );
    const next = ownedBottoms[(idx + delta + ownedBottoms.length) % ownedBottoms.length];
    if (!next?.bottomStyle) return;
    setAvatar((prev) => ({
      ...prev,
      bottomId: next.bottomStyle!,
      bottomColor: next.defaultColor || prev.bottomColor,
    }));
  };

  const cycleBottomColor = () => {
    const idx = Math.max(
      0,
      BOTTOM_SWATCHES.findIndex((c) => c.toLowerCase() === avatar.bottomColor.toLowerCase())
    );
    const next = BOTTOM_SWATCHES[(idx + 1) % BOTTOM_SWATCHES.length];
    setAvatar((prev) => ({ ...prev, bottomColor: next }));
  };

  const cycleShoes = (delta: number) => {
    if (ownedShoes.length > 0) {
      const idx = ownedShoes.findIndex(
        (s) =>
          s.shoeStyle === (avatar.shoeStyle || 'sneaker') &&
          (!s.defaultColor || s.defaultColor === avatar.shoeColor)
      );
      const allOptions = [
        ...genderShoeOptions.map((o) => ({ style: o.id, color: o.color })),
        ...ownedShoes.map((s) => ({
          style: s.shoeStyle || 'sneaker',
          color: s.defaultColor || '#18181B',
        })),
      ];
      const curIdx = Math.max(0, idx >= 0 ? genderShoeOptions.length + idx : 0);
      const picked = allOptions[(curIdx + delta + allOptions.length) % allOptions.length];
      setAvatar((prev) => ({ ...prev, shoeStyle: picked.style, shoeColor: picked.color }));
      return;
    }
    const idx = Math.max(
      0,
      genderShoeOptions.findIndex((s) => s.id === (avatar.shoeStyle || 'sneaker'))
    );
    const next =
      genderShoeOptions[(idx + delta + genderShoeOptions.length) % genderShoeOptions.length];
    setAvatar((prev) => ({ ...prev, shoeStyle: next.id, shoeColor: next.color }));
  };

  const cycleExtras = (delta: number) => {
    const slots: (ShopItem | null)[] = [null, ...ownedExtras];
    const curIdx = Math.max(
      0,
      slots.findIndex((s) => {
        if (!s) {
          return (
            avatar.accessoryId === 'none' &&
            !avatar.glassesId &&
            !avatar.bagId &&
            !avatar.capId
          );
        }
        return (
          (s.category === 'accessory' && s.accessoryId === avatar.accessoryId) ||
          (s.category === 'glasses' && s.id === avatar.glassesId) ||
          (s.category === 'bag' && s.id === avatar.bagId) ||
          (s.category === 'cap' && s.id === avatar.capId)
        );
      })
    );
    const picked = slots[(curIdx + delta + slots.length) % slots.length];
    if (!picked) {
      setAvatar((prev) => ({
        ...prev,
        accessoryId: 'none',
        glassesId: undefined,
        bagId: undefined,
        capId: undefined,
      }));
      return;
    }
    applyOwnedItem(picked);
  };

  const applyOwnedItem = (item: ShopItem) => {
    if (!isItemAllowedForGender(item, avatar.gender)) return;
    setAvatar((prev) => {
      const next = { ...prev, gender: initialAvatar.gender };
      if (item.category === 'top' && item.topStyle) {
        next.topId = item.topStyle;
        if (item.defaultColor) next.topColor = item.defaultColor;
      } else if (item.category === 'bottom' && item.bottomStyle) {
        next.bottomId = item.bottomStyle;
        if (item.defaultColor) next.bottomColor = item.defaultColor;
      } else if (item.category === 'hair' && item.hairStyle) {
        next.hairStyle = item.hairStyle;
      } else if (item.category === 'accessory' && item.accessoryId) {
        next.accessoryId = item.accessoryId;
      } else if (item.category === 'glasses') {
        next.glassesId = prev.glassesId === item.id ? undefined : item.id;
      } else if (item.category === 'bag') {
        next.bagId = prev.bagId === item.id ? undefined : item.id;
      } else if (item.category === 'cap') {
        next.capId = prev.capId === item.id ? undefined : item.id;
      } else if (item.category === 'shoes') {
        next.shoeStyle = item.shoeStyle || prev.shoeStyle;
        next.shoeColor = item.defaultColor || prev.shoeColor;
      }
      return next;
    });
  };

  const rotatePreview = () => {
    const dirs: Direction[] = ['SE', 'SW', 'NW', 'NE'];
    const idx = dirs.indexOf(previewDir);
    setPreviewDir(dirs[(idx + 1) % dirs.length]);
  };

  const handleConfirm = async () => {
    setSaveError(null);
    setSaving(true);
    try {
      const err = await onSave(name, { ...avatar, gender: initialAvatar.gender });
      if (err) {
        setSaveError(err);
      } else {
        onClose();
      }
    } finally {
      setSaving(false);
    }
  };

  const activeShoe =
    genderShoeOptions.find((s) => s.id === (avatar.shoeStyle || 'sneaker')) ||
    genderShoeOptions[0];
  const activeExtraLabel =
    ownedExtras.find(
      (e) =>
        (e.category === 'glasses' && e.id === avatar.glassesId) ||
        (e.category === 'bag' && e.id === avatar.bagId) ||
        (e.category === 'cap' && e.id === avatar.capId) ||
        (e.category === 'accessory' && e.accessoryId === avatar.accessoryId)
    )?.name || 'بدون إضافات';

  const rows: {
    label: string;
    onPrev: () => void;
    onNext: () => void;
    onWheel: () => void;
    topPct: string;
  }[] = [
    {
      label: 'لون البشرة',
      onPrev: () => cycleSkin(-1),
      onNext: () => cycleSkin(1),
      onWheel: () => cycleSkin(1),
      topPct: '24.1%',
    },
    {
      label: 'شكل الوش',
      onPrev: () => cycleFace(-1),
      onNext: () => cycleFace(1),
      onWheel: () => cycleFace(1),
      topPct: '30.0%',
    },
    {
      label: 'الشعر',
      onPrev: () => cycleHair(-1),
      onNext: () => cycleHair(1),
      onWheel: cycleHairColor,
      topPct: '35.9%',
    },
    {
      label: 'التيشيرت',
      onPrev: () => cycleTop(-1),
      onNext: () => cycleTop(1),
      onWheel: cycleTopColor,
      topPct: '41.8%',
    },
    {
      label: 'البنطلون',
      onPrev: () => cycleBottom(-1),
      onNext: () => cycleBottom(1),
      onWheel: cycleBottomColor,
      topPct: '47.7%',
    },
  ];

  const allWearableOwned = SHOP_CATALOG.filter(
    (i) =>
      i.category !== 'furniture' &&
      isItemAllowedForGender(i, avatar.gender) &&
      ownedItems.includes(i.id)
  );
  const allWearableShop = SHOP_CATALOG.filter(
    (i) =>
      i.category !== 'furniture' &&
      isItemAllowedForGender(i, avatar.gender) &&
      !ownedItems.includes(i.id)
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-xs flex items-center justify-center p-2 sm:p-4 overflow-y-auto">
      <div className="relative w-full max-w-[540px] aspect-[980/1024] rounded-2xl shadow-2xl overflow-hidden select-none shrink-0">
        {/* Exact Copy-Paste Wardrobe Room Shell (same as start screen) */}
        <img
          src="/assets/aistudio/image_56da43d6_2fbf0db7.jpg"
          alt="خزانة ملابسي وتعديل الشخصية"
          className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
        />

        {/* Top-Left Rivet Close Button */}
        <button
          type="button"
          onClick={onClose}
          title="إغلاق خزانة الملابس"
          aria-label="إغلاق خزانة الملابس"
          className="absolute left-[1.6%] top-[1.2%] w-[6.8%] h-[6.4%] rounded-full cursor-pointer flex items-center justify-center text-stone-800 hover:bg-black/15"
        >
          <X className="w-4 h-4 stroke-[3]" />
        </button>

        {/* Top-Right Balance Pill */}
        <div className="absolute top-[1.8%] right-[3%] px-2.5 py-0.5 rounded-full bg-black/45 border border-amber-300/60 text-white text-[11px] font-extrabold tabular-nums flex items-center gap-2">
          <span>🪙 {sanil}</span>
          <span className="text-cyan-300">💎 {gems}</span>
        </div>

        {/* Centered Live Character Preview */}
        <div className="absolute left-[38%] right-[35%] top-[18%] h-[34%] flex flex-col items-center justify-end pointer-events-none">
          <div className="scale-90 sm:scale-105 origin-bottom">
            <AvatarPreviewCanvas
              avatar={avatar}
              pose={previewPose}
              direction={previewDir}
              size={185}
              animate={true}
              showPedestal={false}
            />
          </div>
        </div>

        {/* 5 Exact Yellow Arrow Pairs + Color Wheels Overlays */}
        {rows.map((r) => (
          <div key={r.label} style={{ top: r.topPct }} className="contents">
            <span
              style={{ top: r.topPct }}
              className="absolute right-[68.2%] h-[5.2%] flex items-center px-1.5 rounded-md bg-white/75 text-[#5E281E] text-[10px] font-extrabold shadow-xs pointer-events-none"
            >
              {r.label}
            </span>
            <button
              type="button"
              onClick={r.onPrev}
              aria-label={`السابق - ${r.label}`}
              className="absolute left-[32.5%] w-[5.8%] h-[5.4%] rounded-lg cursor-pointer hover:bg-amber-300/20"
              style={{ top: r.topPct }}
            />
            <button
              type="button"
              onClick={r.onNext}
              aria-label={`التالي - ${r.label}`}
              className="absolute left-[66.2%] w-[5.8%] h-[5.4%] rounded-lg cursor-pointer hover:bg-amber-300/20"
              style={{ top: r.topPct }}
            />
            <button
              type="button"
              onClick={r.onWheel}
              title={`تغيير لون / نمط ${r.label}`}
              aria-label={`لون ${r.label}`}
              className="absolute left-[76.2%] w-[5.6%] h-[5.4%] rounded-full cursor-pointer hover:scale-110 transition-transform"
              style={{ top: r.topPct }}
            />
          </div>
        ))}

        {/* Center Green Reset Button Overlay */}
        <button
          type="button"
          onClick={() =>
            setAvatar({
              ...initialAvatar,
              faceStyle: initialAvatar.faceStyle || 'round',
              shoeStyle: initialAvatar.shoeStyle || 'sneaker',
              bottomId:
                initialAvatar.bottomId || inferDefaultBottomForTop(initialAvatar.topId),
            })
          }
          title="إرجاع الشكل السابق"
          aria-label="إرجاع الشكل السابق"
          className="absolute left-[48.3%] top-[53.2%] w-[7.4%] h-[6.8%] rounded-full cursor-pointer hover:scale-105 transition-transform"
        />

        {/* Lower Parquet Controls: Shoes + Extras + Gender + Owned Wardrobe Drawer */}
        <div className="absolute left-[11%] right-[11%] top-[61.4%] flex flex-col gap-1.5">
          {/* Shoes & Pose Bar */}
          <div className="flex items-center justify-between gap-1.5 bg-[#FFF6EB]/92 border-2 border-[#C78F64] rounded-xl px-2 py-1 shadow-sm">
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={() => cycleShoes(-1)}
                className="w-6 h-6 rounded-md bg-amber-400 hover:bg-amber-500 text-stone-900 font-black text-xs cursor-pointer"
              >
                ‹
              </button>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-[#5A2D18] whitespace-nowrap">
                الشوز: {activeShoe.label}
              </span>
              <button
                type="button"
                onClick={() => cycleShoes(1)}
                className="w-6 h-6 rounded-md bg-amber-400 hover:bg-amber-500 text-stone-900 font-black text-xs cursor-pointer"
              >
                ›
              </button>
            </div>

            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={rotatePreview}
                title="تدوير"
                className="px-2 py-1 rounded-lg bg-white border border-[#C78F64] text-[#5A2D18] text-[10px] font-bold flex items-center gap-1 cursor-pointer"
              >
                <RotateCw className="w-3 h-3" />
                <span>لف</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewPose((p) => (p === 'walk' ? 'idle' : 'walk'))}
                className="px-2 py-1 rounded-lg bg-white border border-[#C78F64] text-[#5A2D18] text-[10px] font-bold cursor-pointer"
              >
                {previewPose === 'walk' ? 'ثبات' : 'مشي'}
              </button>
            </div>
          </div>

          {/* Extras (Glasses / Bags / Caps) + Gender + All Owned Clothes Button */}
          <div className="bg-[#FFF6EB]/92 border-2 border-[#C78F64] rounded-xl p-1.5 shadow-sm space-y-1.5">
            <div className="flex items-center justify-between gap-1.5">
              <div className="flex items-center gap-1 min-w-0">
                <button
                  type="button"
                  onClick={() => cycleExtras(-1)}
                  className="w-6 h-6 rounded-md bg-pink-400 hover:bg-pink-500 text-white font-black text-xs cursor-pointer shrink-0"
                >
                  ‹
                </button>
                <span className="text-[10px] font-extrabold text-[#5A2D18] truncate max-w-[140px]">
                  إضافات: {activeExtraLabel}
                </span>
                <button
                  type="button"
                  onClick={() => cycleExtras(1)}
                  className="w-6 h-6 rounded-md bg-pink-400 hover:bg-pink-500 text-white font-black text-xs cursor-pointer shrink-0"
                >
                  ›
                </button>
              </div>

              <button
                type="button"
                onClick={() => setShowOwnedDrawer(true)}
                className="px-2.5 py-1 rounded-lg bg-[#6D101B] hover:bg-[#520A13] text-[#F8DF95] text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 shadow-xs"
              >
                <Shirt className="w-3 h-3" />
                <span>خزانة ملابسي ({allWearableOwned.length})</span>
              </button>
            </div>

            <div className="flex items-center justify-center py-1 px-2.5 rounded-lg bg-white border border-[#D4A784] text-[11px] font-extrabold text-[#5A2D18]">
              {avatar.gender === 'girl' ? 'شخصية بنت 👧 (مثبتة)' : 'شخصية ولد 👦 (مثبتة)'}
            </div>

            {saveError && (
              <p className="text-[11px] font-extrabold text-rose-700 text-center">
                {saveError}
              </p>
            )}
          </div>
        </div>

        {/* Bottom Blue "موافقة" Button Overlay */}
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleConfirm()}
          aria-label="موافقة وحفظ المظهر"
          className="absolute left-[34.2%] top-[87.8%] w-[34.8%] h-[9.2%] rounded-2xl cursor-pointer disabled:opacity-50 hover:bg-white/10 active:scale-[0.98] transition-all"
        />

        {/* Quick Owned Wardrobe & Instant Wear Overlay Drawer */}
        {showOwnedDrawer && (
          <div className="absolute inset-0 z-20 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3">
            <div className="w-full max-h-[88%] bg-[#FFF8EE] border-2 border-[#C78F64] rounded-2xl shadow-2xl flex flex-col overflow-hidden">
              <div className="px-3.5 py-2.5 bg-[#6D101B] text-[#F8DF95] flex items-center justify-between">
                <span className="text-xs font-extrabold">
                  خزانة ملابسي ({allWearableOwned.length} قطعة مملوكة)
                </span>
                <button
                  type="button"
                  onClick={() => setShowOwnedDrawer(false)}
                  className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 text-white flex items-center justify-center cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              <div className="p-3 overflow-y-auto space-y-3">
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                  {allWearableOwned.map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => {
                        applyOwnedItem(item);
                        setShowOwnedDrawer(false);
                      }}
                      className="p-2 rounded-xl bg-white border border-[#D4A784] hover:border-[#6D101B] text-right flex flex-col gap-0.5 cursor-pointer shadow-xs"
                    >
                      <span className="text-[11px] font-extrabold text-[#4A2B11] truncate">
                        {item.name}
                      </span>
                      <span className="text-[10px] font-bold text-emerald-700">
                        ارتداء الآن ✓
                      </span>
                    </button>
                  ))}
                </div>

                {allWearableShop.length > 0 && (
                  <div className="pt-2 border-t border-[#E5C9B0] space-y-1.5">
                    <div className="text-[11px] font-extrabold text-[#6D101B]">
                      شراء سريع وإضافة للخزانة
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                      {allWearableShop.slice(0, 12).map((item) => {
                        const usesGems = item.currency === 'gems';
                        const canAfford = usesGems
                          ? gems >= item.price
                          : sanil >= item.price;
                        return (
                          <button
                            key={item.id}
                            type="button"
                            disabled={!canAfford}
                            onClick={() => {
                              onBuyItem(item);
                              applyOwnedItem(item);
                            }}
                            className="p-2 rounded-xl bg-amber-50 border border-amber-300 disabled:opacity-45 text-right flex flex-col gap-0.5 cursor-pointer"
                          >
                            <span className="text-[11px] font-bold text-[#4A2B11] truncate">
                              {item.name}
                            </span>
                            <span className="text-[10px] font-black text-amber-800 tabular-nums">
                              شراء: {item.price} {usesGems ? '💎' : '🪙'}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
