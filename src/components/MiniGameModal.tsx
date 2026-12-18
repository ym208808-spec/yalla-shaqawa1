import { useEffect, useRef, useState } from 'react';
import { Coffee, Fish, Sparkles, X } from 'lucide-react';
import { FISH_SPECIES, FISHING_RODS } from '../data/achievements';
import type { AvatarAppearance, FishingRodId } from '../types/game';
import { sound } from '../utils/sound';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface MiniGameModalProps {
  game: 'barista' | 'fishing';
  avatar: AvatarAppearance;
  equippedRod: FishingRodId;
  onEarnSanil: (amount: number, reason: string) => void;
  onCompleteBaristaShift?: (servedCount: number) => void;
  onCatchFish?: (fishId: string, fishName: string, xp: number) => void;
  onClose: () => void;
}

const DRINKS = [
  { id: 'espresso', label: 'إسبريسو ساخن', emoji: '☕' },
  { id: 'latte', label: 'لاتيه بالحليب', emoji: '🥛' },
  { id: 'mint_tea', label: 'شاي بالنعناع', emoji: '🍵' },
  { id: 'mango', label: 'عصير مانجو', emoji: '🥭' },
];

export function MiniGameModal({
  game,
  avatar,
  equippedRod,
  onEarnSanil,
  onCompleteBaristaShift,
  onCatchFish,
  onClose,
}: MiniGameModalProps) {
  return (
    <div className="fixed inset-0 z-50 bg-stone-950/70 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-stone-50 text-stone-900 rounded-2xl shadow-2xl border border-stone-200 overflow-hidden">
        <div className="px-5 py-4 bg-white border-b border-stone-200 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            {game === 'barista' ? (
              <Coffee className="w-5 h-5 text-amber-600" />
            ) : (
              <Fish className="w-5 h-5 text-sky-600" />
            )}
            <h2 className="text-base font-bold">
              {game === 'barista' ? 'وظيفة الباريستا — مقهى الفانوس' : 'صيد الأسماك بالسنارة — شاطئ الشارع الرئيسي'}
            </h2>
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

        <div className="p-6">
          {game === 'barista' ? (
            <BaristaGame
              onEarnSanil={onEarnSanil}
              onCompleteShift={onCompleteBaristaShift}
              onClose={onClose}
            />
          ) : (
            <FishingGame
              avatar={avatar}
              equippedRod={equippedRod}
              onCatchFish={onCatchFish}
              onClose={onClose}
            />
          )}
        </div>
      </div>
    </div>
  );
}

function BaristaGame({
  onEarnSanil,
  onCompleteShift,
  onClose,
}: {
  onEarnSanil: (amount: number, reason: string) => void;
  onCompleteShift?: (servedCount: number) => void;
  onClose: () => void;
}) {
  const [phase, setPhase] = useState<'ready' | 'playing' | 'done'>('ready');
  const [timeLeft, setTimeLeft] = useState(20);
  const [served, setServed] = useState(0);
  const [currentOrder, setCurrentOrder] = useState(DRINKS[0]);
  const [feedback, setFeedback] = useState('');

  useEffect(() => {
    if (phase !== 'playing') return;
    if (timeLeft <= 0) {
      setPhase('done');
      const reward = served * 12;
      if (reward > 0) {
        onEarnSanil(reward, `أتممت ${served} طلبات قهوة في المقهى!`);
      }
      if (served > 0) {
        onCompleteShift?.(served);
      }
      return;
    }
    const t = setTimeout(() => setTimeLeft((prev) => prev - 1), 1000);
    return () => clearTimeout(t);
  }, [phase, timeLeft, served, onEarnSanil, onCompleteShift]);

  const startShift = () => {
    setServed(0);
    setTimeLeft(20);
    setFeedback('');
    setCurrentOrder(DRINKS[Math.floor(Math.random() * DRINKS.length)]);
    setPhase('playing');
  };

  const handleServe = (drinkId: string) => {
    if (phase !== 'playing') return;
    if (drinkId === currentOrder.id) {
      sound.playCoin();
      setServed((s) => s + 1);
      setFeedback('ممتاز! طلب صحيح +12 كوينز');
      setCurrentOrder(DRINKS[Math.floor(Math.random() * DRINKS.length)]);
    } else {
      sound.playError();
      setFeedback('طلب خاطئ! انتبه لما يريده الزبون.');
    }
  };

  if (phase === 'ready') {
    return (
      <div className="text-center space-y-4">
        <p className="text-sm text-stone-600 leading-relaxed">
          اضغط على المشروب المطابق لطلب الزبون بأقصى سرعة خلال 20 ثانية. تكسب 12 كوينز عن كل طلب صحيح!
        </p>
        <button
          type="button"
          onClick={startShift}
          className="w-full py-3 bg-amber-600 hover:bg-amber-700 text-white font-bold rounded-xl cursor-pointer"
        >
          ابدأ وردية العمل
        </button>
      </div>
    );
  }

  if (phase === 'done') {
    const earned = served * 12;
    return (
      <div className="text-center space-y-4">
        <div className="p-4 bg-amber-50 rounded-xl border border-amber-200">
          <p className="text-sm text-stone-600">انتهت الوردية!</p>
          <p className="text-2xl font-extrabold text-amber-700 tabular-nums mt-1">
            +{earned} كوينز
          </p>
          <p className="text-xs text-stone-500 mt-1">عدد الطلبات الناجحة: {served}</p>
        </div>
        <div className="flex gap-3">
          <button
            type="button"
            onClick={startShift}
            className="flex-1 py-2.5 bg-amber-600 hover:bg-amber-700 text-white text-sm font-bold rounded-xl cursor-pointer"
          >
            لعب مرة أخرى
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2.5 bg-stone-200 hover:bg-stone-300 text-stone-800 text-sm font-bold rounded-xl cursor-pointer"
          >
            عودة للمقهى
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between text-sm font-bold tabular-nums">
        <span className="text-stone-700">الطلبات: {served}</span>
        <span className={timeLeft <= 5 ? 'text-red-600' : 'text-amber-700'}>
          الوقت: {timeLeft} ث
        </span>
      </div>

      <div className="p-5 bg-amber-50 border border-amber-200 rounded-xl text-center">
        <span className="text-xs text-stone-500 block mb-1">الزبون يطلب الآن:</span>
        <div className="text-3xl mb-1">{currentOrder.emoji}</div>
        <div className="text-lg font-extrabold text-stone-900">{currentOrder.label}</div>
      </div>

      {feedback && (
        <p className="text-center text-xs font-semibold text-stone-600">{feedback}</p>
      )}

      <div className="grid grid-cols-2 gap-2.5">
        {DRINKS.map((d) => (
          <button
            key={d.id}
            type="button"
            onClick={() => handleServe(d.id)}
            className="p-3 bg-white hover:bg-stone-100 border border-stone-300 rounded-xl text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
          >
            <span>{d.emoji}</span>
            <span>{d.label}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

function FishingGame({
  avatar,
  equippedRod,
  onCatchFish,
  onClose,
}: {
  avatar: AvatarAppearance;
  equippedRod: FishingRodId;
  onCatchFish?: (fishId: string, fishName: string, xp: number) => void;
  onClose: () => void;
}) {
  const [stage, setStage] = useState<'idle' | 'waiting' | 'bite' | 'reeling'>('idle');
  const [pullProgress, setPullProgress] = useState(0);
  const [cursor, setCursor] = useState(50);
  const [result, setResult] = useState<{
    label: string;
    sellCoins: number;
    xp: number;
    caught: boolean;
  } | null>(null);
  const dirRef = useRef(1);

  const activeRod =
    equippedRod === 'gold' ? FISHING_RODS.gold : FISHING_RODS.wood;

  // Bite timer during waiting stage
  useEffect(() => {
    if (stage !== 'waiting') return;
    const delayMs = 2400 + Math.random() * 1800;
    const t = setTimeout(() => {
      sound.playPop();
      setStage('bite');
    }, delayMs);
    return () => clearTimeout(t);
  }, [stage]);

  // Escape timer if player misses the bite window
  useEffect(() => {
    if (stage !== 'bite') return;
    const t = setTimeout(() => {
      sound.playError();
      setStage('idle');
      setResult({
        label: 'تأخرت في السحب فهربت السمكة! جرّب مرة أخرى.',
        sellCoins: 0,
        xp: 0,
        caught: false,
      });
    }, 2400);
    return () => clearTimeout(t);
  }, [stage]);

  // Moving tension cursor during reeling stage
  useEffect(() => {
    if (stage !== 'reeling') return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setCursor((prev) => {
        let next = prev + dirRef.current * dt * 155;
        if (next >= 100) {
          next = 100;
          dirRef.current = -1;
        } else if (next <= 0) {
          next = 0;
          dirRef.current = 1;
        }
        return next;
      });
      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [stage]);

  const startCast = () => {
    setResult(null);
    setPullProgress(0);
    setStage('waiting');
  };

  const handleEarlyPull = () => {
    sound.playError();
    setStage('idle');
    setResult({
      label: 'سحبت مبكراً قبل أن تعض السمكة! انتظر اهتزاز السنارة.',
      sellCoins: 0,
      xp: 0,
      caught: false,
    });
  };

  const startReeling = () => {
    setCursor(12);
    dirRef.current = 1;
    setPullProgress(0);
    setStage('reeling');
  };

  const pullLine = () => {
    if (stage !== 'reeling') return;
    const dist = Math.abs(cursor - 50);
    const bonusWindow = equippedRod === 'gold' ? 5 : 0;

    if (dist > 28 + bonusWindow) {
      sound.playError();
      setStage('idle');
      setResult({
        label: 'شدّت السمكة الخيط وأفلتت! ركّز على المنطقة الخضراء والذهبية بالمنتصف.',
        sellCoins: 0,
        xp: 0,
        caught: false,
      });
      return;
    }

    const nextProgress = pullProgress + (dist <= 9 + bonusWindow ? 60 : 50);
    if (nextProgress < 100) {
      sound.playPop();
      setPullProgress(nextProgress);
      return;
    }

    setStage('idle');
    setPullProgress(100);

    let fishIdx = 0;
    if (dist <= 7 + bonusWindow) {
      fishIdx = 4; // golden_salmon
    } else if (dist <= 13 + bonusWindow) {
      fishIdx = 3; // shrimp
    } else if (dist <= 19 + bonusWindow) {
      fishIdx = 2; // crab
    } else if (dist <= 24 + bonusWindow) {
      fishIdx = 1; // seabass
    } else {
      fishIdx = 0; // tilapia
    }

    const fish = FISH_SPECIES[fishIdx];
    sound.playCoin();
    setResult({
      label: `اصطدت ${fish.name} (${fish.rarity}) بنجاح!`,
      sellCoins: fish.sellCoins,
      xp: fish.xp,
      caught: true,
    });
    onCatchFish?.(fish.id, fish.name, fish.xp);
  };

  return (
    <div className="space-y-4 text-center">
      <div className="rounded-2xl bg-gradient-to-b from-sky-100 to-cyan-200 border border-sky-300 p-3 flex flex-col items-center">
        <AvatarPreviewCanvas
          avatar={avatar}
          pose={stage !== 'idle' ? 'fish' : 'idle'}
          direction="SE"
          size={128}
          animate={true}
          showPedestal={false}
          holdingRod={equippedRod === 'none' ? 'wood' : equippedRod}
        />
        <span className="mt-1 px-2.5 py-0.5 rounded-full bg-white/85 border border-sky-300 text-[11px] font-bold text-sky-900">
          السنارة المستخدمة: {activeRod.name}
        </span>
      </div>

      <p className="text-xs text-stone-600">
        الصيد يحتاج لصبر ومهارة: انتظر عضّة السمكة ثم اسحبها مرتين في المنطقة الآمنة! (الجواهر تُكسب من الإنجازات فقط)
      </p>

      {stage === 'waiting' && (
        <div className="p-3 rounded-xl bg-sky-50 border border-sky-200 text-xs font-bold text-sky-800 animate-pulse">
          السنارة في البحر... انتظر حتى تعض السمكة الطُعم!
        </div>
      )}

      {stage === 'bite' && (
        <div className="p-3 rounded-xl bg-amber-100 border border-amber-400 text-sm font-extrabold text-amber-900 animate-bounce">
          السمكة تعض السنارة الآن! اسحب بسرعة! 🐟
        </div>
      )}

      {stage === 'reeling' && (
        <div className="space-y-2">
          <div className="flex items-center justify-between text-[11px] font-extrabold text-sky-900">
            <span>مقاومة السمكة — اسحب في المنتصف</span>
            <span>{Math.min(100, pullProgress)}%</span>
          </div>
          <div className="relative h-8 bg-sky-100 rounded-full border border-sky-300 overflow-hidden">
            <div
              className="absolute top-0 bottom-0 bg-emerald-300/75"
              style={{ left: '25%', right: '25%' }}
            />
            <div
              className="absolute top-0 bottom-0 bg-amber-400"
              style={{ left: '43%', right: '43%' }}
            />
            <div
              className="absolute top-0.5 bottom-0.5 w-3 bg-stone-900 rounded-full -translate-x-1/2"
              style={{ left: `${cursor}%` }}
            />
          </div>
        </div>
      )}

      {result && (
        <div
          className={`p-3.5 rounded-xl border space-y-1 ${
            result.caught
              ? 'bg-emerald-50 border-emerald-200'
              : 'bg-rose-50 border-rose-200'
          }`}
        >
          <p className="text-sm font-extrabold text-stone-900">{result.label}</p>
          {result.caught && (
            <p className="text-xs font-bold text-emerald-700 inline-flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              <span>
                حُفظت في خزنة السمك لمدة ساعة · +{result.xp} XP · تُباع في المطعم بـ {result.sellCoins} كوينز
              </span>
            </p>
          )}
        </div>
      )}

      <div className="flex gap-3">
        {stage === 'idle' && (
          <button
            type="button"
            onClick={startCast}
            className="flex-1 py-3 bg-sky-600 hover:bg-sky-700 text-white font-bold rounded-xl cursor-pointer"
          >
            {result ? 'ارمِ السنارة مجدداً' : 'ارمِ السنارة في البحر'}
          </button>
        )}
        {stage === 'waiting' && (
          <button
            type="button"
            onClick={handleEarlyPull}
            className="flex-1 py-3 bg-stone-600 hover:bg-stone-700 text-white font-bold rounded-xl cursor-pointer"
          >
            انتظر... (سحب الآن سيضيّع السمكة)
          </button>
        )}
        {stage === 'bite' && (
          <button
            type="button"
            onClick={startReeling}
            className="flex-1 py-3 bg-amber-600 hover:bg-amber-700 text-white font-extrabold rounded-xl cursor-pointer"
          >
            شد السنارة الآن! 🎣
          </button>
        )}
        {stage === 'reeling' && (
          <button
            type="button"
            onClick={pullLine}
            className="flex-1 py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-extrabold rounded-xl cursor-pointer"
          >
            اسحب السمكة! ({pullProgress >= 50 ? 'الشدة الأخيرة' : 'الشدة الأولى'})
          </button>
        )}
        <button
          type="button"
          onClick={onClose}
          className="px-4 py-3 bg-stone-200 hover:bg-stone-300 text-stone-800 text-sm font-bold rounded-xl cursor-pointer"
        >
          خروج
        </button>
      </div>
    </div>
  );
}
