import { Lock, MapPin, ShieldAlert, X } from 'lucide-react';
import { ROOMS } from '../data/rooms';
import type { RoomId, UserRole } from '../types/game';

interface CityMapModalProps {
  currentRoomId: RoomId;
  role?: UserRole;
  inPrison?: boolean;
  onSelectRoom: (roomId: RoomId) => void;
  onClose: () => void;
}

const PUBLIC_ROOMS: RoomId[] = [
  'boulevard',
  'cafe',
  'boutique',
  'furniture_shop',
  'beach',
  'harbor',
  'restaurant',
  'apartment',
];

export function CityMapModal({
  currentRoomId,
  role = 'player',
  inPrison = false,
  onSelectRoom,
  onClose,
}: CityMapModalProps) {
  const canSeePrison = inPrison || role === 'admin';
  const roomOrder: RoomId[] = canSeePrison ? [...PUBLIC_ROOMS, 'prison'] : PUBLIC_ROOMS;

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-xl bg-stone-50 text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden">
        <div className="px-6 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <MapPin className="w-5 h-5 text-amber-600" />
            <h2 className="text-lg font-bold">خريطة مدينة Yalla shaqawa</h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {inPrison && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-bold text-rose-700 flex items-center gap-2">
            <ShieldAlert className="w-4 h-4 shrink-0" />
            <span>أنت مسجون حالياً داخل السجن المركزي ولا يمكنك التنقل حتى فك الحظر من الأدمن.</span>
          </div>
        )}

        <div className="p-6 grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          {roomOrder.map((id) => {
            const room = ROOMS[id];
            const isCurrent = id === currentRoomId;
            const lockedForJailed = inPrison && id !== 'prison';
            const isPrison = id === 'prison';
            return (
              <button
                key={id}
                type="button"
                disabled={lockedForJailed}
                onClick={() => {
                  if (lockedForJailed) return;
                  onSelectRoom(id);
                  onClose();
                }}
                className={`p-4 rounded-xl border text-right transition-colors flex flex-col justify-between gap-2 ${
                  lockedForJailed
                    ? 'bg-stone-100 border-stone-200 text-stone-400 cursor-not-allowed opacity-70'
                    : isCurrent
                      ? 'bg-amber-50 border-amber-500 text-stone-900 cursor-pointer'
                      : isPrison
                        ? 'bg-rose-50/70 border-rose-300 hover:border-rose-500 text-stone-900 cursor-pointer'
                        : 'bg-white border-stone-200 hover:border-stone-400 text-stone-800 cursor-pointer'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-base">{room.name}</span>
                    {isCurrent && (
                      <span className="text-xs font-bold text-amber-700">
                        موقعك الحالي
                      </span>
                    )}
                    {lockedForJailed && <Lock className="w-4 h-4 text-stone-400" />}
                  </div>
                  <p className="text-xs text-stone-500 mt-1">{room.subtitle}</p>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    lockedForJailed
                      ? 'text-stone-400'
                      : isPrison
                        ? 'text-rose-700'
                        : 'text-sky-700'
                  }`}
                >
                  {isCurrent
                    ? 'أنت هنا'
                    : lockedForJailed
                      ? 'مغلق أثناء السجن'
                      : isPrison
                        ? 'دخول السجن (للأدمن فقط) ←'
                        : 'انتقال سريع ←'}
                </span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
