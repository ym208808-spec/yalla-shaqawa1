import { useRef, useState } from 'react';
import {
  Ban,
  Camera,
  Check,
  Coins,
  Copy,
  Flag,
  Gem,
  Heart,
  Link2,
  LogOut,
  Palette,
  Settings,
  Shirt,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import type { PlayerState, UserRole } from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface PlayerProfileModalProps {
  player: PlayerState;
  isSelf: boolean;
  viewerRole?: UserRole;
  sanil?: number;
  gems?: number;
  onUpdateProfile: (patch: {
    profileImage?: string | null;
    profileColor?: string;
    bio?: string;
  }) => void;
  onLinkPartner?: (query: string) => Promise<string | null>;
  onUnlinkPartner?: () => Promise<string | null>;
  onJailPlayer?: (playerId: string, reason: string) => Promise<string | null>;
  onReportPlayer?: (player: PlayerState, reason: string) => Promise<boolean>;
  onOpenAdminPanel?: () => void;
  onOpenWardrobe?: () => void;
  onLogout?: () => void;
  onClose: () => void;
}

const PROFILE_COLORS = [
  { hex: '#6D101B', label: 'عنابي ملكي' },
  { hex: '#17253B', label: 'كحلي داكن' },
  { hex: '#EA580C', label: 'برتقالي' },
  { hex: '#7C3AED', label: 'بنفسجي' },
  { hex: '#059669', label: 'زمردي' },
  { hex: '#0284C7', label: 'سماوي' },
  { hex: '#E11D48', label: 'وردي' },
  { hex: '#D4A754', label: 'ذهبي' },
];

function resizeImageFileToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        const size = 192;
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

function HexBadgeSlot({ role }: { role?: UserRole }) {
  if (role === 'admin') {
    return (
      <div
        title="شارة أدمن Yalla shaqawa"
        className="w-14 h-14 flex items-center justify-center drop-shadow-[0_4px_10px_rgba(109,16,27,0.45)]"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <defs>
            <linearGradient id="adminHexGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#8C1826" />
              <stop offset="100%" stopColor="#4A0710" />
            </linearGradient>
            <linearGradient id="goldCrownGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="#FFF0A8" />
              <stop offset="55%" stopColor="#E6B655" />
              <stop offset="100%" stopColor="#B88324" />
            </linearGradient>
          </defs>
          <polygon
            points="32,4 57,18 57,46 32,60 7,46 7,18"
            fill="url(#adminHexGrad)"
            stroke="#D4A754"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          <polygon
            points="32,8 53,20 53,44 32,56 11,44 11,20"
            fill="none"
            stroke="#F8DF95"
            strokeOpacity="0.4"
            strokeWidth="1"
            strokeLinejoin="round"
          />
          {/* 3-Point Royal Crown */}
          <path
            d="M19 40 L17 25 L25 32 L32 21 L39 32 L47 25 L45 40 Z"
            fill="url(#goldCrownGrad)"
            stroke="#582F08"
            strokeWidth="1.2"
            strokeLinejoin="round"
          />
          <rect
            x="19"
            y="40.5"
            width="26"
            height="3.5"
            rx="1.5"
            fill="url(#goldCrownGrad)"
            stroke="#582F08"
            strokeWidth="1"
          />
          <circle cx="17" cy="24" r="2.1" fill="#FFF3BD" />
          <circle cx="32" cy="20" r="2.4" fill="#FFF3BD" />
          <circle cx="47" cy="24" r="2.1" fill="#FFF3BD" />
        </svg>
      </div>
    );
  }

  if (role === 'officer') {
    return (
      <div
        title="شارة ضابط المدينة"
        className="w-14 h-14 flex items-center justify-center drop-shadow-[0_4px_10px_rgba(23,37,59,0.4)]"
      >
        <svg viewBox="0 0 64 64" className="w-full h-full">
          <defs>
            <linearGradient id="officerHexGrad" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stopColor="#1D4ED8" />
              <stop offset="100%" stopColor="#0F172A" />
            </linearGradient>
          </defs>
          <polygon
            points="32,4 57,18 57,46 32,60 7,46 7,18"
            fill="url(#officerHexGrad)"
            stroke="#D4A754"
            strokeWidth="3.2"
            strokeLinejoin="round"
          />
          {/* Police Shield & Star */}
          <path
            d="M32 18 L44 23 V32 C44 40 38 45.5 32 48 C26 45.5 20 40 20 32 V23 Z"
            fill="#FACC15"
            stroke="#713F12"
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <polygon
            points="32,24 34.2,29 39.5,29.5 35.4,33 36.7,38.2 32,35.3 27.3,38.2 28.6,33 24.5,29.5 29.8,29"
            fill="#1E3A8A"
          />
        </svg>
      </div>
    );
  }

  return (
    <div className="w-14 h-14 flex items-center justify-center">
      <svg viewBox="0 0 64 64" className="w-full h-full">
        <polygon
          points="32,5 56,18.5 56,45.5 32,59 8,45.5 8,18.5"
          fill="#E5E7EB"
          stroke="#CBD5E1"
          strokeWidth="2.2"
          strokeDasharray="4 3"
          strokeLinejoin="round"
        />
      </svg>
    </div>
  );
}

export function PlayerProfileModal({
  player,
  isSelf,
  viewerRole = 'player',
  sanil,
  gems,
  onUpdateProfile,
  onLinkPartner,
  onUnlinkPartner,
  onJailPlayer,
  onReportPlayer,
  onOpenAdminPanel,
  onOpenWardrobe,
  onLogout,
  onClose,
}: PlayerProfileModalProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [bioDraft, setBioDraft] = useState(player.bio || '');
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Partner edit UI state
  const [editingPartner, setEditingPartner] = useState(false);
  const [partnerQuery, setPartnerQuery] = useState('');
  const [partnerBusy, setPartnerBusy] = useState(false);
  const [partnerFeedback, setPartnerFeedback] = useState<string | null>(null);

  // Moderation / quick ban / report UI state
  const [showJailBox, setShowJailBox] = useState(false);
  const [jailReason, setJailReason] = useState('الشتم أو مخالفة القوانين في الشات');
  const [jailBusy, setJailBusy] = useState(false);
  const [modFeedback, setModFeedback] = useState<string | null>(null);

  const themeColor = player.profileColor || '#6D101B';
  const canModerateTarget =
    !isSelf &&
    (viewerRole === 'admin' || viewerRole === 'officer') &&
    player.role !== 'admin' &&
    !(viewerRole === 'officer' && player.role === 'officer');

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadError(null);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file);
      onUpdateProfile({ profileImage: dataUrl });
    } catch {
      setUploadError('تعذّر تحميل الصورة، جرب صورة أخرى.');
    } finally {
      e.target.value = '';
    }
  };

  const handleCopyId = async () => {
    try {
      await navigator.clipboard.writeText(player.id);
      setCopiedId(true);
      setTimeout(() => setCopiedId(false), 1800);
    } catch {
      setCopiedId(false);
    }
  };

  const handleLinkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onLinkPartner || !partnerQuery.trim()) return;
    setPartnerBusy(true);
    setPartnerFeedback(null);
    const err = await onLinkPartner(partnerQuery.trim());
    setPartnerBusy(false);
    if (err) {
      setPartnerFeedback(err);
    } else {
      setPartnerQuery('');
      setEditingPartner(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-[400px] bg-white text-stone-900 rounded-3xl shadow-2xl overflow-hidden border border-stone-200 flex flex-col max-h-[92vh]">
        {/* Crimson Velvet & Gold Banner */}
        <div
          className="relative px-5 pt-4 pb-12 flex items-start justify-between text-white shrink-0"
          style={{
            background: `linear-gradient(135deg, ${themeColor} 0%, #3A050B 100%)`,
          }}
        >
          <div>
            <div className="inline-block">
              <h2 className="text-lg font-extrabold tracking-tight drop-shadow-xs">
                {isSelf ? 'ملفي الشخصي' : `ملف ${player.name}`}
              </h2>
              <div className="h-[2px] w-full mt-0.5 rounded-full bg-gradient-to-l from-[#F6D365] via-[#D4A754] to-transparent" />
            </div>

            {isSelf && typeof sanil === 'number' && (
              <div className="mt-1.5 flex items-center gap-3 text-[11px] font-bold text-amber-100/95">
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Coins className="w-3.5 h-3.5 text-[#F6D365]" />
                  {sanil} كوينز
                </span>
                {typeof gems === 'number' && (
                  <span className="inline-flex items-center gap-1 tabular-nums">
                    <Gem className="w-3.5 h-3.5 text-cyan-300" />
                    {gems} جوهرة
                  </span>
                )}
              </div>
            )}
          </div>

          <div className="flex items-center gap-1.5">
            {isSelf &&
              (player.role === 'admin' || viewerRole === 'admin') &&
              onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminPanel();
                  }}
                  title="لوحة تحكم الأدمن"
                  className="px-2.5 h-8 rounded-full bg-[#3B060D]/80 hover:bg-[#520A13] border border-[#D4A754] text-[#F8DF95] text-xs font-extrabold flex items-center gap-1 transition-colors cursor-pointer shadow-xs"
                >
                  <Settings className="w-3.5 h-3.5" />
                  <span>لوحة التحكم</span>
                </button>
              )}

            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق البروفايل"
              className="w-8 h-8 rounded-full bg-black/30 hover:bg-black/50 text-white flex items-center justify-center transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Overlapping Square Rounded Portrait + Photo Buttons (relative z-10 keeps it cleanly above banner) */}
        <div className="relative z-10 px-5 -mt-10 flex items-end justify-between gap-3 shrink-0">
          <div className="flex items-end gap-2.5 min-w-0">
            <div className="w-20 h-20 rounded-2xl bg-stone-100 shadow-lg border-2 border-[#E6D2B5] overflow-hidden flex items-center justify-center shrink-0">
              {player.profileImage ? (
                <img
                  src={player.profileImage}
                  alt={player.name}
                  className="w-full h-full object-cover block"
                />
              ) : (
                <AvatarPreviewCanvas
                  avatar={player.avatar}
                  pose="idle"
                  direction="SE"
                  size={80}
                  animate={false}
                  showPedestal={false}
                />
              )}
            </div>

            <div className="pb-0.5 min-w-0">
              <div className="flex items-center gap-1.5 flex-wrap">
                <span className="text-base font-extrabold text-stone-900 truncate">
                  {player.name}
                </span>
                <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-md bg-amber-100 text-amber-800 text-[10px] font-extrabold border border-amber-300 tabular-nums">
                  <Sparkles className="w-2.5 h-2.5" />
                  Lv.{player.level || 1}
                </span>
                {player.role === 'admin' && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#6D101B] text-[#F8DF95] text-[10px] font-extrabold border border-[#D4A754]/60">
                    أدمن
                  </span>
                )}
                {player.role === 'officer' && (
                  <span className="px-1.5 py-0.5 rounded-md bg-[#1E3A5F] text-[#FACC15] text-[10px] font-extrabold border border-[#D4A754]/60">
                    ضابط
                  </span>
                )}
              </div>

              {/* Player ID Copy Pill */}
              <button
                type="button"
                onClick={handleCopyId}
                title="نسخ إيدي اللاعب"
                className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-stone-100 hover:bg-stone-200 text-stone-600 text-[10px] font-mono cursor-pointer transition-colors"
              >
                <span>ID: {player.id}</span>
                {copiedId ? (
                  <Check className="w-3 h-3 text-emerald-600" />
                ) : (
                  <Copy className="w-3 h-3" />
                )}
              </button>
            </div>
          </div>

          {isSelf && (
            <div className="flex items-center gap-1.5 pb-1 shrink-0">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="px-3 py-1.5 rounded-xl bg-[#3B060D] hover:bg-[#560B15] text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shadow-xs"
              >
                <Camera className="w-3.5 h-3.5" />
                <span>صورة</span>
              </button>
              <button
                type="button"
                disabled={!player.profileImage}
                onClick={() => onUpdateProfile({ profileImage: null })}
                title="حذف الصورة"
                aria-label="حذف الصورة"
                className="p-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 disabled:opacity-45 text-rose-600 border border-rose-200 cursor-pointer disabled:cursor-default transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Scrollable Card Body */}
        <div className="p-5 space-y-4 overflow-y-auto">
          {uploadError && (
            <div className="text-xs text-red-600 font-semibold bg-red-50 border border-red-200 rounded-xl px-3 py-2">
              {uploadError}
            </div>
          )}

          {/* 🔗 مرتبط بـ (Partner Link Section) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 text-xs font-extrabold text-stone-800">
                <Link2 className="w-4 h-4 text-[#8C1826]" />
                <span>مرتبط بـ</span>
              </div>
              {isSelf && onLinkPartner && (
                <button
                  type="button"
                  onClick={() => {
                    setEditingPartner((v) => !v);
                    setPartnerFeedback(null);
                  }}
                  className="text-[11px] font-bold text-[#6D101B] hover:underline cursor-pointer"
                >
                  {editingPartner
                    ? 'إغلاق'
                    : player.partnerName
                      ? 'تغيير / إلغاء'
                      : 'ربط شريك'}
                </button>
              )}
            </div>

            <div className="flex justify-start">
              <button
                type="button"
                onClick={() => {
                  if (isSelf && onLinkPartner) {
                    setEditingPartner((v) => !v);
                  }
                }}
                className={`inline-flex items-center gap-3 pl-4 pr-2 py-1.5 rounded-full bg-white border border-stone-200 shadow-xs text-right ${
                  isSelf && onLinkPartner ? 'cursor-pointer hover:border-[#D4A754]' : 'cursor-default'
                }`}
              >
                <div className="relative w-9 h-9 rounded-full bg-stone-200 border border-stone-300 flex items-center justify-center shrink-0 overflow-visible">
                  {player.partnerImage ? (
                    <img
                      src={player.partnerImage}
                      alt={player.partnerName || 'الشريك'}
                      className="w-full h-full rounded-full object-cover"
                    />
                  ) : player.partnerAvatar ? (
                    <div className="w-full h-full rounded-full overflow-hidden flex items-center justify-center bg-stone-100">
                      <AvatarPreviewCanvas
                        avatar={player.partnerAvatar}
                        pose="idle"
                        direction="SE"
                        size={36}
                        animate={false}
                        showPedestal={false}
                      />
                    </div>
                  ) : (
                    <div className="w-5 h-5 rounded-full bg-stone-400/70" />
                  )}
                  <span className="absolute -bottom-0.5 -right-0.5 w-4 h-4 rounded-full bg-rose-500 border-2 border-white flex items-center justify-center shadow-xs">
                    <Heart className="w-2.5 h-2.5 text-white fill-white" />
                  </span>
                </div>

                <span className="text-xs font-bold text-stone-700">
                  {player.partnerName ? `مرتبط بـ ${player.partnerName}` : 'مرتبط بـ ...'}
                </span>
              </button>
            </div>

            {isSelf && editingPartner && onLinkPartner && (
              <form
                onSubmit={handleLinkSubmit}
                className="p-3 rounded-2xl bg-stone-50 border border-stone-200 space-y-2"
              >
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    value={partnerQuery}
                    onChange={(e) => setPartnerQuery(e.target.value)}
                    placeholder="اكتب اسم أو ID الشخص..."
                    className="flex-1 min-w-0 px-3 py-1.5 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6D101B]"
                  />
                  <button
                    type="submit"
                    disabled={partnerBusy || !partnerQuery.trim()}
                    className="px-3 py-1.5 rounded-xl bg-[#6D101B] hover:bg-[#520A13] disabled:opacity-50 text-white text-xs font-bold cursor-pointer shrink-0"
                  >
                    {partnerBusy ? '...' : 'ربط'}
                  </button>
                </div>
                {player.partnerId && onUnlinkPartner && (
                  <button
                    type="button"
                    disabled={partnerBusy}
                    onClick={async () => {
                      setPartnerBusy(true);
                      const err = await onUnlinkPartner();
                      setPartnerBusy(false);
                      if (err) setPartnerFeedback(err);
                      else setEditingPartner(false);
                    }}
                    className="text-[11px] font-bold text-rose-600 hover:underline cursor-pointer"
                  >
                    إلغاء الارتباط الحالي
                  </button>
                )}
                {partnerFeedback && (
                  <p className="text-[11px] font-bold text-red-600">{partnerFeedback}</p>
                )}
              </form>
            )}
          </div>

          {/* Color Circles Swatch Row */}
          {isSelf && (
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] font-bold text-stone-500">
                <span className="inline-flex items-center gap-1">
                  <Palette className="w-3.5 h-3.5" />
                  <span>لون البروفايل</span>
                </span>
                <label className="inline-flex items-center gap-1 cursor-pointer">
                  <span>مخصص</span>
                  <input
                    type="color"
                    value={themeColor}
                    onChange={(e) => onUpdateProfile({ profileColor: e.target.value })}
                    className="w-5 h-5 rounded border border-stone-300 cursor-pointer bg-transparent p-0"
                  />
                </label>
              </div>
              <div className="flex items-center justify-between gap-1.5 flex-wrap">
                {PROFILE_COLORS.map((c) => {
                  const selected = themeColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      title={c.label}
                      onClick={() => onUpdateProfile({ profileColor: c.hex })}
                      style={{ backgroundColor: c.hex }}
                      className={`w-8 h-8 rounded-full border-2 cursor-pointer transition-transform ${
                        selected
                          ? 'border-stone-900 scale-110 ring-2 ring-[#D4A754]'
                          : 'border-white shadow-xs hover:scale-105'
                      }`}
                    />
                  );
                })}
              </div>
            </div>
          )}

          {/* Bio / Status Input (matches screenshot layout) */}
          {isSelf ? (
            <div className="space-y-1.5">
              <label className="block text-xs font-extrabold text-stone-800">
                النبذة / الحالة
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  maxLength={80}
                  value={bioDraft}
                  onChange={(e) => setBioDraft(e.target.value)}
                  placeholder="اكتب نبذة..."
                  className="flex-1 min-w-0 px-3.5 py-2 text-xs bg-white border border-stone-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6D101B]"
                />
                <button
                  type="button"
                  onClick={() => onUpdateProfile({ bio: bioDraft.trim() })}
                  className="px-4 py-2 rounded-xl bg-[#17253B] hover:bg-[#0F172A] text-white text-xs font-extrabold cursor-pointer transition-colors shrink-0"
                >
                  حفظ
                </button>
              </div>
            </div>
          ) : (
            <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-xs text-stone-700">
              <span className="font-extrabold text-stone-900 block mb-0.5">
                النبذة / الحالة
              </span>
              <span>{player.bio || 'لا توجد نبذة مضافة.'}</span>
            </div>
          )}

          {/* 4 Hexagonal Badges Row (Admin Crown / Officer Shield + 3 slots) */}
          <div className="flex items-center justify-center gap-2.5 pt-1">
            <HexBadgeSlot
              role={player.role === 'admin' || player.role === 'officer' ? player.role : undefined}
            />
            <HexBadgeSlot />
            <HexBadgeSlot />
            <HexBadgeSlot />
          </div>

          {/* Admin / Officer Moderation Actions when viewing another player */}
          {canModerateTarget && onJailPlayer && (
            <div className="p-3 rounded-2xl bg-rose-50 border border-rose-200 space-y-2">
              {!showJailBox ? (
                <button
                  type="button"
                  onClick={() => {
                    setShowJailBox(true);
                    setModFeedback(null);
                  }}
                  className="w-full py-2 px-3 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Ban className="w-3.5 h-3.5 text-[#F6D365]" />
                  <span>حظر اللاعب للسجن بالإيدي ({player.id})</span>
                </button>
              ) : (
                <div className="space-y-2">
                  <input
                    type="text"
                    maxLength={100}
                    value={jailReason}
                    onChange={(e) => setJailReason(e.target.value)}
                    placeholder="سبب السجن..."
                    className="w-full px-3 py-1.5 text-xs bg-white border border-rose-300 rounded-xl"
                  />
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={jailBusy}
                      onClick={async () => {
                        setJailBusy(true);
                        setModFeedback(null);
                        const err = await onJailPlayer(player.id, jailReason);
                        setJailBusy(false);
                        if (err) {
                          setModFeedback(err);
                        } else {
                          setShowJailBox(false);
                          setModFeedback('تم حظر اللاعب وإرساله إلى السجن.');
                        }
                      }}
                      className="flex-1 py-2 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-bold cursor-pointer"
                    >
                      {jailBusy ? 'جاري التنفيذ...' : 'تأكيد السجن الآن'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowJailBox(false)}
                      className="px-3 py-2 rounded-xl bg-white border border-stone-300 text-xs font-bold text-stone-700 cursor-pointer"
                    >
                      إلغاء
                    </button>
                  </div>
                </div>
              )}
              {modFeedback && (
                <p className="text-[11px] font-bold text-[#6D101B]">{modFeedback}</p>
              )}
            </div>
          )}

          {/* Regular player report button */}
          {!isSelf && !canModerateTarget && onReportPlayer && (
            <button
              type="button"
              onClick={async () => {
                const ok = await onReportPlayer(player, 'بلاغ من البروفايل الشخصي');
                setModFeedback(
                  ok ? 'تم إرسال البلاغ للأدمن والضابط.' : 'تعذّر إرسال البلاغ.'
                );
              }}
              className="w-full py-2 px-3 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Flag className="w-3.5 h-3.5" />
              <span>إبلاغ الإدارة عن هذا اللاعب</span>
            </button>
          )}
          {!canModerateTarget && modFeedback && (
            <p className="text-[11px] font-bold text-center text-emerald-700">
              {modFeedback}
            </p>
          )}

          {/* Bottom Action Buttons (matches screenshot's wide dark crimson button) */}
          {isSelf && (onOpenWardrobe || onOpenAdminPanel || onLogout) && (
            <div className="space-y-2 pt-1">
              {(player.role === 'admin' || viewerRole === 'admin') && onOpenAdminPanel && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenAdminPanel();
                  }}
                  className="w-full py-2.5 px-4 rounded-2xl bg-[#6D101B] hover:bg-[#520A13] text-[#F8DF95] border-2 border-[#D4A754] text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
                >
                  <Settings className="w-4 h-4" />
                  <span>لوحة تحكم الأدمن (حظر بالإيدي والضباط)</span>
                </button>
              )}

              {onOpenWardrobe && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenWardrobe();
                  }}
                  className="w-full py-3 px-4 rounded-2xl bg-[#3B060D] hover:bg-[#4F0913] text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer transition-colors shadow-md"
                >
                  <Shirt className="w-4 h-4 text-[#E6B655]" />
                  <span>تعديل الملابس والشعر</span>
                </button>
              )}

              {onLogout && (
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onLogout();
                  }}
                  className="w-full py-2 px-4 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-700 text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  <span>تسجيل الخروج / تبديل الحساب</span>
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
