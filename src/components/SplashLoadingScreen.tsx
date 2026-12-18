import { useEffect, useState } from 'react';

interface SplashLoadingScreenProps {
  onComplete: () => void;
  durationMs?: number;
}

const COVER_IMAGE_URL = '/assets/aistudio/IMG-20261215-WA0681_e30bb9c1.jpg';

export function SplashLoadingScreen({
  onComplete,
  durationMs = 2300,
}: SplashLoadingScreenProps) {
  const [progress, setProgress] = useState(4);
  const [imgFailed, setImgFailed] = useState(false);

  useEffect(() => {
    const start = performance.now();
    let rafId = 0;
    let finished = false;

    const tick = (now: number) => {
      const elapsed = now - start;
      const ratio = Math.min(1, elapsed / durationMs);
      // Smooth ease-out progress
      const eased = 1 - Math.pow(1 - ratio, 2.2);
      const pct = Math.max(4, Math.min(100, Math.round(eased * 100)));
      setProgress(pct);

      if (ratio >= 1 && !finished) {
        finished = true;
        setTimeout(onComplete, 180);
        return;
      }
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [durationMs, onComplete]);

  const statusText =
    progress < 35
      ? 'جاري تحميل عالم Yalla shaqawa...'
      : progress < 72
        ? 'تجهيز المتجر والشخصيات...'
        : progress < 96
          ? 'التحقق من الحسابات المحفوظة...'
          : 'مرحباً بك في Yalla shaqawa!';

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black flex flex-col items-center justify-center p-6 select-none">
      {/* Subtle golden glow behind cover */}
      <div
        className="pointer-events-none fixed inset-0 opacity-70"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(212, 167, 84, 0.22) 0%, rgba(15, 12, 8, 0.92) 55%, #000000 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md flex flex-col items-center gap-6">
        {/* Game Cover Artwork */}
        <div className="w-72 h-72 sm:w-84 sm:h-84 rounded-3xl overflow-hidden border-2 border-amber-400/50 shadow-[0_0_55px_rgba(212,167,84,0.28)] bg-black flex items-center justify-center">
          {!imgFailed ? (
            <img
              src={COVER_IMAGE_URL}
              alt="غلاف لعبة Yalla shaqawa"
              onError={() => setImgFailed(true)}
              className="w-full h-full object-contain"
            />
          ) : (
            <div className="text-center px-6">
              <div className="text-3xl font-extrabold text-amber-400">
                Yalla shaqawa
              </div>
              <div className="text-xs text-amber-200/80 mt-2">
                العالم الاجتماعي التفاعلي
              </div>
            </div>
          )}
        </div>

        {/* Loading Bar */}
        <div className="w-full max-w-xs space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold text-amber-200/90">
            <span>{statusText}</span>
            <span className="tabular-nums text-amber-400">{progress}%</span>
          </div>

          <div className="w-full h-3 rounded-full bg-stone-900 border border-amber-500/35 overflow-hidden p-0.5 shadow-inner">
            <div
              className="h-full rounded-full transition-all duration-75"
              style={{
                width: `${progress}%`,
                background:
                  'linear-gradient(90deg, #B7791F 0%, #F6D365 55%, #D4A754 100%)',
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
