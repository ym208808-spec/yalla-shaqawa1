import { useMemo, useState } from 'react';
import { Coins, Gift, Send, ShoppingBag, Users, X } from 'lucide-react';
import { GIFT_CATALOG } from '../data/achievements';
import type { GiftId, GiftInventory, PlayerState } from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface GiftModalProps {
  sanil: number;
  giftInventory: GiftInventory;
  localPlayer: PlayerState;
  roomPlayers: PlayerState[];
  onBuyGift: (giftId: GiftId) => void;
  onSendGift: (giftId: GiftId, toPlayerId: string, buyIfEmpty: boolean) => void;
  onClose: () => void;
}

export function GiftModal({
  sanil,
  giftInventory,
  localPlayer,
  roomPlayers,
  onBuyGift,
  onSendGift,
  onClose,
}: GiftModalProps) {
  const sortedRecipients = useMemo(() => {
    return [...roomPlayers]
      .filter((p) => p.id !== localPlayer.id)
      .sort((a, b) => {
        const da = Math.hypot(a.x - localPlayer.x, a.y - localPlayer.y);
        const db = Math.hypot(b.x - localPlayer.x, b.y - localPlayer.y);
        return da - db;
      });
  }, [roomPlayers, localPlayer.id, localPlayer.x, localPlayer.y]);

  const [selectedGiftId, setSelectedGiftId] = useState<GiftId>('rose');
  const [selectedTargetId, setSelectedTargetId] = useState<string>(
    sortedRecipients[0]?.id || ''
  );

  const selectedGift = GIFT_CATALOG.find((g) => g.id === selectedGiftId) || GIFT_CATALOG[0];
  const ownedCount = giftInventory[selectedGiftId] || 0;
  const canAfford = sanil >= selectedGift.priceCoins;
  const targetPlayer = sortedRecipients.find((p) => p.id === selectedTargetId);

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-md bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #BE185D 0%, #831843 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-white/30 flex items-center justify-center">
              <Gift className="w-5 h-5 text-pink-200" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">إرسال الهدايا للأصدقاء</h2>
              <p className="text-[11px] text-pink-100/90">
                اختر هدية وأرسلها للاعبين المتواجدين حولك فوراً
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-2 rounded-xl bg-black/25 hover:bg-black/45 text-white cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-4 sm:p-5 space-y-4 overflow-y-auto">
          {/* Coins balance */}
          <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-900">
            <span>رصيدك الحالي</span>
            <span className="inline-flex items-center gap-1 tabular-nums">
              <Coins className="w-4 h-4 text-amber-500" />
              {sanil} كوينز
            </span>
          </div>

          {/* Gift picker */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-stone-800">1. اختر الهدية</div>
            <div className="grid grid-cols-2 gap-2">
              {GIFT_CATALOG.map((g) => {
                const qty = giftInventory[g.id] || 0;
                const active = selectedGiftId === g.id;
                return (
                  <button
                    key={g.id}
                    type="button"
                    onClick={() => setSelectedGiftId(g.id)}
                    className={`p-2.5 rounded-2xl border text-right cursor-pointer transition-all flex items-center justify-between gap-2 ${
                      active
                        ? 'bg-pink-600 text-white border-pink-700 shadow-md'
                        : 'bg-white text-stone-800 border-stone-200 hover:bg-pink-50'
                    }`}
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="text-2xl leading-none">{g.emoji}</span>
                      <div className="min-w-0">
                        <div className="text-xs font-extrabold truncate">{g.name}</div>
                        <div
                          className={`text-[10px] font-bold tabular-nums ${
                            active ? 'text-pink-100' : 'text-amber-700'
                          }`}
                        >
                          {g.priceCoins} كوينز
                        </div>
                      </div>
                    </div>
                    <span
                      className={`px-1.5 py-0.5 rounded-md text-[10px] font-black tabular-nums ${
                        active ? 'bg-white/25 text-white' : 'bg-stone-100 text-stone-700'
                      }`}
                    >
                      ×{qty}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center justify-between gap-2 pt-1">
              <span className="text-[11px] text-stone-500">
                في شنطتك: <strong className="text-stone-800 tabular-nums">{ownedCount}</strong> {selectedGift.name}
              </span>
              <button
                type="button"
                disabled={!canAfford}
                onClick={() => onBuyGift(selectedGiftId)}
                className="px-3 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-600 disabled:opacity-50 text-white text-[11px] font-extrabold inline-flex items-center gap-1 cursor-pointer"
              >
                <ShoppingBag className="w-3.5 h-3.5" />
                <span>شراء 1 للشنطة ({selectedGift.priceCoins} كوينز)</span>
              </button>
            </div>
          </div>

          {/* Recipient picker */}
          <div className="space-y-2">
            <div className="text-xs font-extrabold text-stone-800">
              2. اختر الصديق الموجود في الغرفة
            </div>

            {sortedRecipients.length === 0 ? (
              <div className="p-5 rounded-2xl bg-white border border-stone-200 text-center space-y-1.5">
                <Users className="w-7 h-7 mx-auto text-stone-300" />
                <p className="text-xs font-bold text-stone-700">
                  لا يوجد لاعبون آخرون في هذه الغرفة حالياً
                </p>
                <p className="text-[11px] text-stone-500">
                  انتقل إلى الساحة أو المقهى أو الشاطئ لإرسال الهدايا للأصدقاء المتواجدين حولك.
                </p>
              </div>
            ) : (
              <div className="space-y-1.5 max-h-44 overflow-y-auto">
                {sortedRecipients.map((p) => {
                  const dist = Math.hypot(p.x - localPlayer.x, p.y - localPlayer.y);
                  const isNear = dist <= 4.5;
                  const active = selectedTargetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => setSelectedTargetId(p.id)}
                      className={`w-full p-2 rounded-xl border flex items-center justify-between gap-2 text-right cursor-pointer transition-colors ${
                        active
                          ? 'bg-emerald-50 border-emerald-500 ring-1 ring-emerald-500'
                          : 'bg-white border-stone-200 hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-9 h-9 rounded-full overflow-hidden bg-stone-100 border border-stone-200 flex items-center justify-center shrink-0">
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
                              size={36}
                              animate={false}
                              showPedestal={false}
                            />
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-stone-900 truncate">
                            {p.name}
                          </div>
                          <div className="text-[10px] text-stone-500 tabular-nums">
                            ID: {p.id} · {isNear ? 'قريب منك ✨' : 'في نفس الغرفة'}
                          </div>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Footer Send */}
        <div className="p-4 bg-white border-t border-stone-200 shrink-0">
          <button
            type="button"
            disabled={!targetPlayer || (ownedCount <= 0 && !canAfford)}
            onClick={() => {
              if (!targetPlayer) return;
              onSendGift(selectedGiftId, targetPlayer.id, ownedCount <= 0);
              onClose();
            }}
            className="w-full py-2.5 px-4 rounded-xl bg-pink-600 hover:bg-pink-700 disabled:opacity-50 text-white text-xs font-extrabold flex items-center justify-center gap-2 cursor-pointer shadow-md"
          >
            <Send className="w-4 h-4" />
            <span>
              {!targetPlayer
                ? 'اختر لاعباً لإرسال الهدية'
                : ownedCount > 0
                  ? `إرسال ${selectedGift.emoji} ${selectedGift.name} من شنطتك إلى ${targetPlayer.name}`
                  : `شراء وإرسال ${selectedGift.emoji} ${selectedGift.name} (${selectedGift.priceCoins} كوينز)`}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
}
