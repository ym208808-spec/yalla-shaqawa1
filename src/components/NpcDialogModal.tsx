import { useEffect, useRef } from 'react';
import {
  Check,
  Coffee,
  Coins,
  Fish,
  Gem,
  ShoppingBag,
  Sofa,
  UtensilsCrossed,
  X,
} from 'lucide-react';
import { FISHING_RODS, FISH_SPECIES } from '../data/achievements';
import { drawCaptainFishermanAt } from '../game/renderer';
import type { FishInventory, FishingRodId, RoomNpc } from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

function CaptainPreviewCanvas({ size = 110 }: { size?: number }) {
  const ref = useRef<HTMLCanvasElement | null>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);
    drawCaptainFishermanAt(ctx, size * 0.44, size * 0.86, 800, (size / 110) * 1.05, true);
  }, [size]);
  return <canvas ref={ref} style={{ width: size, height: size }} className="block" />;
}

interface NpcDialogModalProps {
  npc: RoomNpc;
  sanil: number;
  gems: number;
  ownedRods: FishingRodId[];
  equippedRod: FishingRodId;
  fishInventory: FishInventory;
  onOpenShop: () => void;
  onOpenFurnitureShop: () => void;
  onOpenMiniGame: (game: 'barista' | 'fishing') => void;
  onBuyRod: (rodId: Exclude<FishingRodId, 'none'>) => void;
  onEquipRod: (rodId: FishingRodId) => void;
  onSellFish: (fishId: string, count: number) => void;
  onSellAllFish: () => void;
  onClose: () => void;
}

export function NpcDialogModal({
  npc,
  sanil,
  gems,
  ownedRods,
  equippedRod,
  fishInventory,
  onOpenShop,
  onOpenFurnitureShop,
  onOpenMiniGame,
  onBuyRod,
  onEquipRod,
  onSellFish,
  onSellAllFish,
  onClose,
}: NpcDialogModalProps) {
  const totalFishCount = FISH_SPECIES.reduce(
    (sum, f) => sum + (fishInventory[f.id] || 0),
    0
  );
  const totalCoinsValue = FISH_SPECIES.reduce(
    (sum, f) => sum + (fishInventory[f.id] || 0) * f.sellCoins,
    0
  );

  return (
    <div className="fixed inset-0 z-50 bg-stone-950/65 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-stone-50 text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden flex flex-col max-h-[90vh]">
        <div className="px-5 py-3.5 bg-white border-b border-stone-200 flex items-center justify-between shrink-0">
          <div>
            <h3 className="font-bold text-base text-stone-900">{npc.name}</h3>
            <p className="text-xs text-stone-500">{npc.role}</p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="p-1.5 rounded-lg text-stone-500 hover:text-stone-900 hover:bg-stone-100 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 flex flex-col items-center text-center gap-3.5 overflow-y-auto">
          <div className="bg-sky-50 rounded-xl p-2 border border-sky-200/80 shrink-0">
            {npc.action === 'fisher' ? (
              <CaptainPreviewCanvas size={114} />
            ) : (
              <AvatarPreviewCanvas
                avatar={npc.avatar}
                pose="wave"
                direction="SE"
                size={110}
              />
            )}
          </div>

          <p className="text-xs sm:text-sm text-stone-700 leading-relaxed bg-white p-3 rounded-xl border border-stone-200 w-full">
            &ldquo;{npc.greeting}&rdquo;
          </p>

          <div className="w-full flex flex-col gap-2.5">
            {npc.action === 'barista' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenMiniGame('barista');
                }}
                className="w-full py-2.5 px-4 bg-amber-600 hover:bg-amber-700 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Coffee className="w-4 h-4" />
                <span>ابدأ العمل كباريستا (+كوينز)</span>
              </button>
            )}

            {npc.action === 'shopkeeper' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenShop();
                }}
                className="w-full py-2.5 px-4 bg-sky-600 hover:bg-sky-700 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <ShoppingBag className="w-4 h-4" />
                <span>افتح متجر شقاوة للتسوق</span>
              </button>
            )}

            {npc.action === 'furniture_stylist' && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenFurnitureShop();
                }}
                className="w-full py-2.5 px-4 bg-purple-700 hover:bg-purple-800 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
              >
                <Sofa className="w-4 h-4" />
                <span>افتح متجر شقاوة للمفروشات</span>
              </button>
            )}

            {npc.action === 'fisher' && (
              <div className="space-y-3 text-right">
                <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-2">
                  <div className="text-xs font-extrabold text-stone-800 flex items-center justify-between">
                    <span>متجر سنانير الصياد رامي</span>
                    <span className="text-[11px] font-bold text-sky-700">
                      رصيدك: {sanil} كوينز · {gems} جوهرة
                    </span>
                  </div>

                  {(['wood', 'gold'] as const).map((rodId) => {
                    const rod = FISHING_RODS[rodId];
                    const owned = ownedRods.includes(rodId);
                    const equipped = equippedRod === rodId;
                    const canAfford =
                      rod.currency === 'gems' ? gems >= rod.price : sanil >= rod.price;

                    return (
                      <div
                        key={rodId}
                        className="p-2.5 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="text-xs font-extrabold text-stone-900">
                            {rod.name}
                          </div>
                          <div className="text-[10px] text-stone-500">
                            {rod.description}
                          </div>
                        </div>
                        {owned ? (
                          <button
                            type="button"
                            onClick={() => onEquipRod(equipped ? 'none' : rodId)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 cursor-pointer flex items-center gap-1 ${
                              equipped
                                ? 'bg-emerald-600 text-white'
                                : 'bg-sky-600 hover:bg-sky-700 text-white'
                            }`}
                          >
                            {equipped && <Check className="w-3 h-3" />}
                            <span>{equipped ? 'ممسوكة الآن' : 'امسك السنارة'}</span>
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={!canAfford}
                            onClick={() => onBuyRod(rodId)}
                            className={`px-3 py-1.5 rounded-lg text-[11px] font-extrabold shrink-0 inline-flex items-center gap-1 ${
                              canAfford
                                ? rod.currency === 'gems'
                                  ? 'bg-cyan-600 hover:bg-cyan-700 text-white cursor-pointer'
                                  : 'bg-amber-600 hover:bg-amber-700 text-white cursor-pointer'
                                : 'bg-stone-200 text-stone-400 cursor-not-allowed'
                            }`}
                          >
                            {rod.currency === 'gems' ? (
                              <Gem className="w-3 h-3" />
                            ) : (
                              <Coins className="w-3 h-3" />
                            )}
                            <span>
                              شراء ({rod.price} {rod.currency === 'gems' ? 'جوهرة' : 'كوينز'})
                            </span>
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>

                <div className="flex gap-2">
                  <button
                    type="button"
                    disabled={ownedRods.length === 0}
                    onClick={() => {
                      if (equippedRod === 'none' && ownedRods.length > 0) {
                        onEquipRod(ownedRods[0]);
                      }
                      onClose();
                      onOpenMiniGame('fishing');
                    }}
                    className={`flex-1 py-2.5 px-3 rounded-xl font-bold text-xs flex items-center justify-center gap-1.5 ${
                      ownedRods.length > 0
                        ? 'bg-sky-600 hover:bg-sky-700 text-white cursor-pointer'
                        : 'bg-stone-200 text-stone-500 cursor-not-allowed'
                    }`}
                  >
                    <Fish className="w-4 h-4" />
                    <span>
                      {ownedRods.length > 0
                        ? 'ابدأ الصيد الآن'
                        : 'اشترِ سنارة أولاً للصيد'}
                    </span>
                  </button>
                  {equippedRod !== 'none' && (
                    <button
                      type="button"
                      onClick={() => onEquipRod('none')}
                      className="px-3 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold cursor-pointer shrink-0"
                    >
                      ترك السنارة
                    </button>
                  )}
                </div>
              </div>
            )}

            {npc.action === 'chef' && (
              <div className="space-y-3 text-right">
                <div className="p-3 rounded-xl bg-white border border-stone-200 space-y-2">
                  <div className="flex items-center justify-between text-xs font-extrabold text-stone-800">
                    <span className="inline-flex items-center gap-1">
                      <UtensilsCrossed className="w-3.5 h-3.5 text-teal-700" />
                      سلة أسماكك الطازجة ({totalFishCount})
                    </span>
                    {totalFishCount > 0 && (
                      <span className="text-amber-700 tabular-nums">
                        الإجمالي: {totalCoinsValue} كوينز
                      </span>
                    )}
                  </div>

                  {totalFishCount === 0 ? (
                    <div className="p-3 rounded-xl bg-stone-50 border border-stone-200 text-center text-xs text-stone-500">
                      سلتك فارغة حالياً! اذهب إلى شاطئ الشارع الرئيسي واشترِ سنارة من الصياد رامي لتصطاد الأسماك وتبيعها هنا قبل مرور ساعة.
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-44 overflow-y-auto">
                      {FISH_SPECIES.map((fish) => {
                        const qty = fishInventory[fish.id] || 0;
                        if (qty <= 0) return null;
                        return (
                          <div
                            key={fish.id}
                            className="p-2 rounded-xl bg-stone-50 border border-stone-200 flex items-center justify-between gap-2"
                          >
                            <div>
                              <div className="text-xs font-extrabold text-stone-900">
                                {fish.name}{' '}
                                <span className="text-teal-700 tabular-nums">×{qty}</span>
                              </div>
                              <div className="text-[10px] text-stone-500">
                                السعر للواحدة: {fish.sellCoins} كوينز
                              </div>
                            </div>
                            <button
                              type="button"
                              onClick={() => onSellFish(fish.id, 1)}
                              className="px-2.5 py-1 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-[11px] font-bold cursor-pointer shrink-0"
                            >
                              بيع واحدة
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {totalFishCount > 0 && (
                  <button
                    type="button"
                    onClick={onSellAllFish}
                    className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold text-sm flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Coins className="w-4 h-4" />
                    <span>بيع كل الأسماك (+{totalCoinsValue} كوينز)</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
