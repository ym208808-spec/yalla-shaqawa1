import { useRef, useState } from 'react';
import {
  BookOpen,
  Camera,
  Check,
  Crown,
  Gem,
  Globe,
  LogOut,
  Pencil,
  Settings,
  Shield,
  Trash2,
  Volume2,
  VolumeX,
  X,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { ADMIN_RULES, GAME_RULES } from '../data/rules';
import type { SaveProfile } from '../types/game';
import { changeCharacterName, checkCharacterNameAvailability } from '../utils/authApi';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface SettingsModalProps {
  profile: SaveProfile;
  muted: boolean;
  zoom: number;
  onChangeZoom: (nextZoom: number) => void;
  onToggleMute: () => void;
  onChangeLanguage: (lang: 'ar' | 'en') => void;
  onUpdateProfileDetails: (patch: { bio?: string; profileImage?: string | null }) => void;
  onNameChanged: (updatedProfile: SaveProfile) => void;
  onOpenAdminPanel?: () => void;
  onOpenOfficerPanel?: () => void;
  onLogout: () => void;
  onClose: () => void;
}

const NAME_CHANGE_GEM_COST = 50;

function resizeAvatarUpload(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        const size = 200;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('no_ctx'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export function SettingsModal({
  profile,
  muted,
  zoom,
  onChangeZoom,
  onToggleMute,
  onChangeLanguage,
  onUpdateProfileDetails,
  onNameChanged,
  onOpenAdminPanel,
  onOpenOfficerPanel,
  onLogout,
  onClose,
}: SettingsModalProps) {
  const [newName, setNewName] = useState(profile.name);
  const [bioDraft, setBioDraft] = useState(profile.bio || '');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [rulesTab, setRulesTab] = useState<'none' | 'game' | 'admin'>('none');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const lang = profile.language || 'ar';
  const canAffordNameChange = (profile.gems || 0) >= NAME_CHANGE_GEM_COST;

  const handleRenameSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccess(null);
    const clean = newName.trim();
    if (clean.length < 2 || clean.length > 16) {
      setError('يجب أن يكون الاسم بين حرفين و 16 حرفاً.');
      return;
    }
    if (clean.toLowerCase() === profile.name.trim().toLowerCase()) {
      setError('اكتب اسماً جديداً مختلفاً عن اسمك الحالي.');
      return;
    }
    if (!canAffordNameChange) {
      setError(`تحتاج إلى ${NAME_CHANGE_GEM_COST} جوهرة لتغيير الاسم.`);
      return;
    }

    setBusy(true);
    try {
      const check = await checkCharacterNameAvailability(clean, profile.playerId);
      if (!check.valid || !check.available) {
        setError(check.reason || 'هذا الاسم غير متاح أو مستخدم بالفعل.');
        return;
      }

      const res = await changeCharacterName(clean);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onNameChanged(res.profile);
      setSuccess(`تم تغيير اسمك إلى "${res.profile.name}" وحفظ الاسم السابق في السجل!`);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #1E293B 0%, #0F172A 100%)',
          }}
        >
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-[#D4A754]/80 flex items-center justify-center">
              <Settings className="w-5 h-5 text-[#F6D365]" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">
                {lang === 'en' ? 'Settings — Yalla shaqawa' : 'الإعدادات — Yalla shaqawa'}
              </h2>
              <p className="text-[11px] text-slate-300">
                {lang === 'en'
                  ? 'Profile, audio, language, screen zoom & rules'
                  : 'إدارة البروفايل، الصوت، اللغة، التكبير، والقوانين'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق الإعدادات"
            className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Profile Picture & Bio */}
          <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3 shadow-xs">
            <div className="text-xs font-extrabold text-stone-900 flex items-center gap-2">
              <Camera className="w-4 h-4 text-sky-600" />
              <span>صورة البروفايل والبايو</span>
            </div>

            <div className="flex items-center gap-3">
              <div className="w-16 h-16 rounded-2xl overflow-hidden border-2 border-[#D4A754] bg-stone-100 flex items-center justify-center shrink-0">
                {profile.profileImage ? (
                  <img
                    src={profile.profileImage}
                    alt={profile.name}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AvatarPreviewCanvas
                    avatar={profile.avatar}
                    pose="idle"
                    direction="SE"
                    size={64}
                    animate={false}
                    showPedestal={false}
                  />
                )}
              </div>

              <div className="flex-1 space-y-1.5">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      const dataUrl = await resizeAvatarUpload(file);
                      onUpdateProfileDetails({ profileImage: dataUrl });
                      setSuccess('تم تحديث صورة البروفايل بنجاح!');
                    } catch {
                      setError('تعذر قراءة الصورة.');
                    }
                  }}
                />
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="px-3 py-1.5 rounded-xl bg-sky-600 hover:bg-sky-700 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>تغيير صورة البروفايل</span>
                  </button>
                  {profile.profileImage && (
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateProfileDetails({ profileImage: null });
                        setSuccess('تمت إزالة الصورة وإرجاع الشخصية.');
                      }}
                      className="px-2.5 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 text-[11px] font-bold inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>حذف</span>
                    </button>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                maxLength={120}
                value={bioDraft}
                onChange={(e) => setBioDraft(e.target.value)}
                placeholder="اكتب نبذة (Bio) عنك تظهر في البروفايل..."
                className="flex-1 px-3 py-2 text-xs font-bold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="button"
                onClick={() => {
                  onUpdateProfileDetails({ bio: bioDraft.trim() });
                  setSuccess('تم حفظ البايو الجديد!');
                }}
                className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
              >
                حفظ البايو
              </button>
            </div>
          </div>

          {/* Language & Sound */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onToggleMute}
              className="p-3 rounded-2xl bg-white border border-stone-200 hover:bg-stone-100 flex items-center justify-between gap-2 cursor-pointer"
            >
              <span className="text-xs font-extrabold text-stone-800">
                {muted ? 'تشغيل الصوت (مكتوم)' : 'كتم الصوت (شغّال)'}
              </span>
              {muted ? (
                <VolumeX className="w-4 h-4 text-rose-500" />
              ) : (
                <Volume2 className="w-4 h-4 text-emerald-600" />
              )}
            </button>

            <div className="p-2 rounded-2xl bg-white border border-stone-200 flex items-center justify-between gap-2">
              <span className="text-xs font-extrabold text-stone-800 inline-flex items-center gap-1 pr-1">
                <Globe className="w-4 h-4 text-sky-600" />
                <span>اللغة</span>
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => onChangeLanguage('ar')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    lang === 'ar'
                      ? 'bg-sky-600 text-white'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  العربية
                </button>
                <button
                  type="button"
                  onClick={() => onChangeLanguage('en')}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-extrabold cursor-pointer ${
                    lang === 'en'
                      ? 'bg-sky-600 text-white'
                      : 'bg-stone-100 text-stone-700'
                  }`}
                >
                  English
                </button>
              </div>
            </div>
          </div>

          {/* Paid Name Change (50 Gems) */}
          <form
            onSubmit={handleRenameSubmit}
            className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3 shadow-xs"
          >
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-2">
                <Pencil className="w-4 h-4 text-sky-600" />
                <span className="text-xs font-extrabold text-stone-900">
                  تغيير اسم الشخصية
                </span>
              </div>
              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full bg-cyan-50 border border-cyan-300 text-cyan-800 text-[11px] font-extrabold tabular-nums">
                <Gem className="w-3.5 h-3.5 text-cyan-500" />
                {NAME_CHANGE_GEM_COST} جوهرة
              </span>
            </div>

            <p className="text-[11px] text-stone-500 leading-relaxed">
              تغيير الاسم مكلف بـ {NAME_CHANGE_GEM_COST} جوهرة (رصيدك الحالي:{' '}
              <strong className="text-cyan-700 tabular-nums">{profile.gems || 0}</strong> جوهرة).
            </p>

            {error && (
              <div className="px-3 py-2 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700">
                {error}
              </div>
            )}
            {success && (
              <div className="px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-1.5">
                <Check className="w-4 h-4 shrink-0" />
                <span>{success}</span>
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="text"
                minLength={2}
                maxLength={16}
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="أدخل الاسم الجديد..."
                className="flex-1 px-3 py-2 text-xs font-bold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <button
                type="submit"
                disabled={busy || !canAffordNameChange}
                className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0 whitespace-nowrap"
              >
                {busy ? 'جاري التغيير...' : `تغيير (${NAME_CHANGE_GEM_COST} 💎)`}
              </button>
            </div>
          </form>

          {/* Screen Zoom In / Zoom Out Control */}
          <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-2.5 shadow-xs">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <ZoomIn className="w-4 h-4 text-sky-600" />
                <span className="text-xs font-extrabold text-stone-900">
                  تكبير وتصغير الشاشة
                </span>
              </div>
              <div className="flex items-center gap-2">
                <span className="px-2 py-0.5 rounded-lg bg-sky-50 border border-sky-200 text-sky-800 text-xs font-black tabular-nums">
                  {Math.round(zoom * 100)}%
                </span>
                <button
                  type="button"
                  onClick={() => onChangeZoom(1)}
                  className="px-2 py-0.5 rounded-lg bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 cursor-pointer"
                >
                  افتراضي
                </button>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onChangeZoom(Math.max(0.55, Number((zoom - 0.1).toFixed(2))))}
                aria-label="تصغير الشاشة"
                className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ZoomOut className="w-4 h-4 text-rose-600" />
                <span>تصغير -</span>
              </button>

              <input
                type="range"
                min={0.55}
                max={1.45}
                step={0.05}
                value={zoom}
                onChange={(e) => onChangeZoom(Number(e.target.value))}
                aria-label="نسبة تقريب الشاشة"
                className="flex-1 accent-sky-600 cursor-pointer"
              />

              <button
                type="button"
                onClick={() => onChangeZoom(Math.min(1.45, Number((zoom + 0.1).toFixed(2))))}
                aria-label="تكبير الشاشة"
                className="px-3 py-2 rounded-xl bg-stone-100 hover:bg-stone-200 border border-stone-300 text-stone-900 text-xs font-extrabold flex items-center gap-1 cursor-pointer shrink-0"
              >
                <ZoomIn className="w-4 h-4 text-emerald-600" />
                <span>تكبير +</span>
              </button>
            </div>
          </div>

          {/* Role Shortcuts */}
          {(profile.role === 'admin' || profile.role === 'officer') && (
            <div className="grid grid-cols-1 gap-2">
              {profile.role === 'admin' && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminPanel();
                  }}
                  className="p-3 rounded-2xl bg-[#6D101B] hover:bg-[#520A13] text-[#F8DF95] border border-[#D4A754] flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer"
                >
                  <Crown className="w-4 h-4" />
                  <span>فتح لوحة تحكم الأدمن</span>
                </button>
              )}

              {profile.role === 'officer' && onOpenOfficerPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenOfficerPanel();
                  }}
                  className="p-3 rounded-2xl bg-[#1E3A5F] hover:bg-[#152B47] text-[#FACC15] border border-[#D4A754] flex items-center justify-center gap-2 text-xs font-extrabold cursor-pointer"
                >
                  <Shield className="w-4 h-4" />
                  <span>فتح مكتب الضابط</span>
                </button>
              )}
            </div>
          )}

          {/* Game Rules & Admin Rules Accordion */}
          <div className="p-4 rounded-2xl bg-white border border-stone-200 space-y-3">
            <div className="flex items-center justify-between gap-2 flex-wrap">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-900">
                <BookOpen className="w-4 h-4 text-amber-600" />
                <span>قوانين اللعب والإدارة</span>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => setRulesTab((t) => (t === 'game' ? 'none' : 'game'))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    rulesTab === 'game'
                      ? 'bg-sky-600 text-white'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  قوانين اللعب (4)
                </button>
                <button
                  type="button"
                  onClick={() => setRulesTab((t) => (t === 'admin' ? 'none' : 'admin'))}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold cursor-pointer ${
                    rulesTab === 'admin'
                      ? 'bg-[#6D101B] text-[#F8DF95]'
                      : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
                  }`}
                >
                  قوانين الإدارة (8)
                </button>
              </div>
            </div>

            {rulesTab === 'game' && (
              <div className="space-y-2 pt-1">
                {GAME_RULES.map((rule) => (
                  <div
                    key={rule.title}
                    className="p-2.5 rounded-xl bg-sky-50/70 border border-sky-200 text-[11px]"
                  >
                    <div className="font-extrabold text-sky-950">{rule.title}</div>
                    <p className="text-stone-600 mt-0.5 leading-relaxed">{rule.detail}</p>
                  </div>
                ))}
              </div>
            )}

            {rulesTab === 'admin' && (
              <div className="space-y-2 pt-1 max-h-52 overflow-y-auto">
                {ADMIN_RULES.map((rule) => (
                  <div
                    key={rule.title}
                    className="p-2.5 rounded-xl bg-amber-50/70 border border-amber-200 text-[11px]"
                  >
                    <div className="font-extrabold text-[#6D101B]">{rule.title}</div>
                    <p className="text-stone-600 mt-0.5 leading-relaxed">{rule.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Logout */}
          <button
            type="button"
            onClick={() => {
              onClose();
              onLogout();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-700 text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer"
          >
            <LogOut className="w-4 h-4" />
            <span>تسجيل الخروج من الحساب</span>
          </button>
        </div>
      </div>
    </div>
  );
}
