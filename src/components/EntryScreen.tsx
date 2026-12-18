import { useEffect, useState } from 'react';
import { CheckCircle2, RotateCw, XCircle } from 'lucide-react';
import {
  DEFAULT_AVATAR_BY_GENDER,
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
  CharacterGender,
  Direction,
} from '../types/game';
import { checkCharacterNameAvailability } from '../utils/authApi';
import { cleanDisplayName } from '../utils/validation';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface EntryScreenProps {
  initialName: string;
  initialAvatar: AvatarAppearance;
  accountEmail?: string;
  onBackToAuth?: () => void;
  onEnterCity: (name: string, avatar: AvatarAppearance) => Promise<string | null>;
}

const TOP_SWATCHES = ['#1EA6D6', '#F48FB1', '#1E3A5F', '#EF4444', '#15803D', '#23252A'];
const BOTTOM_SWATCHES = ['#1FA7D6', '#23252A', '#C5B091', '#EC4899', '#5D4037', '#1E293B'];

export function EntryScreen({
  initialName,
  initialAvatar,
  accountEmail,
  onBackToAuth,
  onEnterCity,
}: EntryScreenProps) {
  const [name, setName] = useState(initialName);
  const [avatar, setAvatar] = useState<AvatarAppearance>({
    ...DEFAULT_AVATAR_BY_GENDER[initialAvatar.gender || 'boy'],
    ...initialAvatar,
    faceStyle: initialAvatar.faceStyle || 'round',
    shoeStyle: initialAvatar.shoeStyle || 'sneaker',
    bottomId:
      initialAvatar.bottomId || inferDefaultBottomForTop(initialAvatar.topId),
  });
  const [previewDir, setPreviewDir] = useState<Direction>('SE');
  const [previewPose, setPreviewPose] = useState<AvatarPose>('wave');
  const [nameStatus, setNameStatus] = useState<{
    checking: boolean;
    available: boolean | null;
    message?: string;
  }>({ checking: false, available: null });
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    const clean = cleanDisplayName(name);
    if (!clean) {
      setNameStatus({ checking: false, available: null });
      return;
    }
    if (clean.length < 2) {
      setNameStatus({
        checking: false,
        available: false,
        message: 'الاسم يجب أن يتكون من حرفين على الأقل.',
      });
      return;
    }

    let cancelled = false;
    setNameStatus({ checking: true, available: null });
    const timer = setTimeout(async () => {
      try {
        const res = await checkCharacterNameAvailability(clean);
        if (cancelled) return;
        setNameStatus({
          checking: false,
          available: res.valid && res.available,
          message: res.available
            ? 'الاسم متاح'
            : res.reason || 'هذا الاسم محجوز للاعب آخر.',
        });
      } catch {
        if (!cancelled) {
          setNameStatus({ checking: false, available: null });
        }
      }
    }, 260);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [name]);

  const starterTops = SHOP_CATALOG.filter(
    (item) => item.category === 'top' && item.gender === avatar.gender
  );
  const starterBottoms = SHOP_CATALOG.filter(
    (item) =>
      item.category === 'bottom' &&
      isItemAllowedForGender(item, avatar.gender)
  );
  const genderHairs = HAIR_STYLES_BY_GENDER[avatar.gender];
  const genderFaces = FACE_STYLES.filter(
    (f) => !f.gender || f.gender === 'unisex' || f.gender === avatar.gender
  );
  const genderShoes = SHOE_OPTIONS.filter(
    (s) => !s.gender || s.gender === 'unisex' || s.gender === avatar.gender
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
      genderHairs.findIndex((h) => h.id === avatar.hairStyle)
    );
    const next = genderHairs[(idx + delta + genderHairs.length) % genderHairs.length];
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
      starterTops.findIndex((t) => t.topStyle === avatar.topId)
    );
    const next = starterTops[(idx + delta + starterTops.length) % starterTops.length];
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
      starterBottoms.findIndex((b) => b.bottomStyle === active)
    );
    const next =
      starterBottoms[(idx + delta + starterBottoms.length) % starterBottoms.length];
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
    const idx = Math.max(
      0,
      genderShoes.findIndex((s) => s.id === (avatar.shoeStyle || 'sneaker'))
    );
    const next = genderShoes[(idx + delta + genderShoes.length) % genderShoes.length];
    setAvatar((prev) => ({ ...prev, shoeStyle: next.id, shoeColor: next.color }));
  };

  const switchGender = (gender: CharacterGender) => {
    const preset = DEFAULT_AVATAR_BY_GENDER[gender];
    setAvatar({ ...preset });
  };

  const resetCurrentCharacter = () => {
    setAvatar({ ...DEFAULT_AVATAR_BY_GENDER[avatar.gender] });
  };

  const rotatePreview = () => {
    const dirs: Direction[] = ['SE', 'SW', 'NW', 'NE'];
    const idx = dirs.indexOf(previewDir);
    setPreviewDir(dirs[(idx + 1) % dirs.length]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitError(null);
    const clean = cleanDisplayName(name);
    if (clean.length < 2) {
      setSubmitError('يرجى كتابة اسم مميز للشخصية (حرفين على الأقل).');
      return;
    }
    if (nameStatus.available === false) {
      setSubmitError(nameStatus.message || 'هذا الاسم محجوز للاعب آخر، اختر اسماً مختلفاً.');
      return;
    }
    setSubmitting(true);
    try {
      const err = await onEnterCity(clean, avatar);
      if (err) {
        setSubmitError(err);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const activeShoe =
    genderShoes.find((s) => s.id === (avatar.shoeStyle || 'sneaker')) || genderShoes[0];
  const activeFace =
    genderFaces.find((f) => f.id === (avatar.faceStyle || 'round')) || genderFaces[0];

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
      label: `شكل الوش`,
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

  return (
    <div className="relative w-screen h-screen overflow-y-auto flex items-start sm:items-center justify-center p-2 sm:p-4 bg-[#2E1310]">
      <form
        onSubmit={handleSubmit}
        className="w-full max-w-[540px] rounded-2xl shadow-2xl overflow-hidden select-none shrink-0 bg-[#FFF6EB] border-2 border-[#C78F64] my-auto"
      >
        {/* Top Dressing Room Stage (unobstructed so "موافقة" inside image is always visible & clickable) */}
        <div className="relative w-full aspect-[980/1024] overflow-hidden">
          <img
            src="/assets/aistudio/image_56da43d6_2fbf0db7.jpg"
            alt="تعديل الشخصية"
            className="absolute inset-0 w-full h-full object-fill pointer-events-none select-none"
          />

          {/* Back to auth rivet hotspot */}
          {onBackToAuth && (
            <button
              type="button"
              onClick={onBackToAuth}
              title="رجوع لتسجيل الدخول"
              aria-label="رجوع"
              className="absolute left-[1.6%] top-[1.2%] w-[6.5%] h-[6.2%] rounded-full cursor-pointer"
            />
          )}

          {accountEmail && (
            <div
              dir="ltr"
              className="absolute top-[2.1%] right-[3%] px-2 py-0.5 rounded-full bg-black/35 text-[10px] font-bold text-amber-100 max-w-[34%] truncate"
            >
              {accountEmail}
            </div>
          )}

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

          {/* 5 Exact Arrow Pairs + Color Wheels Overlays */}
          {rows.map((r) => (
            <div
              key={r.label}
              style={{ top: r.topPct }}
              className="contents"
            >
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
            onClick={resetCurrentCharacter}
            title="إرجاع الشكل الافتراضي"
            aria-label="إرجاع الشكل الافتراضي"
            className="absolute left-[48.3%] top-[53.2%] w-[7.4%] h-[6.8%] rounded-full cursor-pointer hover:scale-105 transition-transform"
          />

          {/* Compact Shoes + Rotate/Walk Bar on Parquet (stays well above 87.8% موافقة button) */}
          <div className="absolute left-[10%] right-[10%] top-[64%] flex items-center justify-between gap-1.5 bg-[#FFF6EB]/92 border-2 border-[#C78F64] rounded-xl px-2 py-1 shadow-sm">
            <div className="flex items-center gap-1 min-w-0">
              <button
                type="button"
                onClick={() => cycleShoes(-1)}
                className="w-6 h-6 shrink-0 rounded-md bg-amber-400 hover:bg-amber-500 text-stone-900 font-black text-xs cursor-pointer"
              >
                ‹
              </button>
              <span className="text-[10px] sm:text-[11px] font-extrabold text-[#5A2D18] truncate">
                الشوز: {activeShoe.label}
              </span>
              <button
                type="button"
                onClick={() => cycleShoes(1)}
                className="w-6 h-6 shrink-0 rounded-md bg-amber-400 hover:bg-amber-500 text-stone-900 font-black text-xs cursor-pointer"
              >
                ›
              </button>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              <span className="hidden sm:inline text-[10px] font-bold text-[#7B4B2A] px-1">
                {activeFace.label}
              </span>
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
                onClick={() => setPreviewPose((p) => (p === 'walk' ? 'wave' : 'walk'))}
                className="px-2 py-1 rounded-lg bg-white border border-[#C78F64] text-[#5A2D18] text-[10px] font-bold cursor-pointer"
              >
                {previewPose === 'walk' ? 'ثبات' : 'مشي'}
              </button>
            </div>
          </div>

          {/* Bottom Blue "موافقة" Button Overlay (unobstructed on all screen sizes) */}
          <button
            type="submit"
            disabled={submitting}
            aria-label="موافقة ودخول المدينة"
            className="absolute left-[34.2%] top-[87.8%] w-[34.8%] h-[9.2%] rounded-2xl cursor-pointer disabled:opacity-50 hover:bg-white/15 active:scale-[0.98] transition-all"
          />
        </div>

        {/* Clean Lower Setup Dock: Gender + Unique Name + Clear Confirm Button */}
        <div className="p-3 bg-[#FFF6EB] border-t-2 border-[#C78F64] space-y-2.5">
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => switchGender('girl')}
              className={`py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                avatar.gender === 'girl'
                  ? 'bg-rose-600 text-white shadow'
                  : 'bg-white text-[#5A2D18] border border-[#D4A784]'
              }`}
            >
              شخصية بنت 👧
            </button>
            <button
              type="button"
              onClick={() => switchGender('boy')}
              className={`py-1.5 rounded-xl text-xs font-extrabold cursor-pointer transition-colors ${
                avatar.gender === 'boy'
                  ? 'bg-sky-600 text-white shadow'
                  : 'bg-white text-[#5A2D18] border border-[#D4A784]'
              }`}
            >
              شخصية ولد 👦
            </button>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              required
              maxLength={20}
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                setSubmitError(null);
              }}
              placeholder="اكتب اسم شخصيتك الفريد هنا..."
              className="flex-1 px-3 py-2 rounded-xl bg-white border border-[#C78F64] text-xs font-bold text-[#3D1D10] focus:outline-none focus:ring-2 focus:ring-sky-500"
            />
            {nameStatus.available !== null && (
              <span
                className={`text-[11px] font-extrabold flex items-center gap-1 whitespace-nowrap ${
                  nameStatus.available ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {nameStatus.available ? (
                  <CheckCircle2 className="w-3.5 h-3.5" />
                ) : (
                  <XCircle className="w-3.5 h-3.5" />
                )}
                <span>{nameStatus.available ? 'متاح' : 'محجوز'}</span>
              </span>
            )}
          </div>

          {submitError && (
            <p className="text-[11px] font-extrabold text-rose-700 text-center">
              {submitError}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full py-2.5 px-4 rounded-xl bg-gradient-to-b from-sky-500 to-blue-600 hover:from-sky-400 hover:to-blue-500 disabled:opacity-60 text-white font-black text-sm shadow-md active:scale-[0.99] transition-all cursor-pointer flex items-center justify-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>{submitting ? 'جاري الدخول للعبة...' : 'تأكيد ودخول اللعبة'}</span>
          </button>
        </div>
      </form>
    </div>
  );
}
