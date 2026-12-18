import { useState } from 'react';
import { Check, Copy, Link2, Users, Wifi, WifiOff, X } from 'lucide-react';
import type { PlayerState, RoomId } from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface InviteFriendsModalProps {
  connected: boolean;
  roomId: RoomId;
  roomName: string;
  localPlayer: PlayerState;
  remotePlayers: PlayerState[];
  onSelectPlayer: (player: PlayerState) => void;
  onClose: () => void;
}

export function InviteFriendsModal({
  connected,
  roomId,
  roomName,
  localPlayer,
  remotePlayers,
  onSelectPlayer,
  onClose,
}: InviteFriendsModalProps) {
  const [copied, setCopied] = useState(false);

  const shareUrl =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}?room=${roomId}`
      : '';

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2200);
    } catch {
      setCopied(false);
    }
  };

  const allPlayers = [localPlayer, ...remotePlayers];

  return (
    <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-stone-50 text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Users className="w-5 h-5 text-amber-600" />
            <div>
              <h2 className="text-base font-extrabold text-stone-900">
                اللعب أونلاين ودعوة الأصحاب
              </h2>
              <p className="text-xs text-stone-500 flex items-center gap-1.5">
                {connected ? (
                  <>
                    <Wifi className="w-3.5 h-3.5 text-emerald-600" />
                    <span className="text-emerald-700 font-semibold">
                      متصل بالسيرفر المباشر
                    </span>
                  </>
                ) : (
                  <>
                    <WifiOff className="w-3.5 h-3.5 text-amber-600" />
                    <span className="text-amber-700 font-semibold">
                      جاري الاتصال بالسيرفر...
                    </span>
                  </>
                )}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 space-y-5 overflow-y-auto">
          {/* Invite Link Box */}
          <div className="bg-amber-50/80 border border-amber-200 rounded-xl p-4 space-y-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-amber-900">
              <Link2 className="w-4 h-4 text-amber-600" />
              <span>ابعت الرابط ده لصحابك عشان يدخلوا معاك في «{roomName}»</span>
            </div>

            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareUrl}
                onClick={(e) => (e.target as HTMLInputElement).select()}
                dir="ltr"
                className="flex-1 min-w-0 px-3 py-2 text-xs font-mono bg-white border border-amber-300 rounded-lg text-stone-700 focus:outline-none"
              />
              <button
                type="button"
                onClick={handleCopy}
                className="px-3.5 py-2 rounded-lg bg-stone-900 hover:bg-stone-800 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors shrink-0"
              >
                {copied ? (
                  <>
                    <Check className="w-3.5 h-3.5 text-emerald-400" />
                    <span>تم النسخ</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-3.5 h-3.5" />
                    <span>نسخ الرابط</span>
                  </>
                )}
              </button>
            </div>

            <p className="text-[11px] text-amber-800/85 leading-relaxed">
              أي صديق يفتح الرابط يقدر يختار شخصيته ويدخل معاك فوراً في نفس المكان وتتكلموا وتشوفوا حركات بعض لايف.
            </p>
          </div>

          {/* Online Players in Current Room */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between text-xs font-extrabold text-stone-700">
              <span>المتواجدون في {roomName} الآن</span>
              <span className="tabular-nums text-amber-700">
                {allPlayers.length} لاعب
              </span>
            </div>

            <div className="space-y-2">
              {allPlayers.map((p) => {
                const isSelf = p.id === localPlayer.id;
                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => {
                      onClose();
                      onSelectPlayer(p);
                    }}
                    className="w-full p-2.5 rounded-xl bg-white border border-stone-200 hover:border-amber-400 flex items-center justify-between gap-3 text-right cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div
                        className="w-10 h-10 rounded-xl border-2 overflow-hidden flex items-center justify-center shrink-0 bg-stone-100"
                        style={{ borderColor: p.profileColor || '#D4A754' }}
                      >
                        {p.profileImage ? (
                          <img
                            src={p.profileImage}
                            alt={p.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <AvatarPreviewCanvas
                            avatar={p.avatar}
                            pose="idle"
                            direction="SE"
                            size={38}
                            animate={false}
                            showPedestal={false}
                          />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-stone-900 truncate">
                          {p.name} {isSelf ? '(أنت)' : ''}
                        </div>
                        {p.bio && (
                          <div className="text-[11px] text-stone-500 truncate">
                            {p.bio}
                          </div>
                        )}
                      </div>
                    </div>

                    <span className="text-[11px] font-bold text-amber-700 shrink-0">
                      عرض البروفايل
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
