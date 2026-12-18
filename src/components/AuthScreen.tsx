import { useState } from 'react';
import { BookOpen, LogIn, UserRound } from 'lucide-react';
import { GAME_RULES } from '../data/rules';
import type { SaveProfile } from '../types/game';
import { createInitialProfile, loadProfile, saveProfile } from '../utils/storage';
import { cleanDisplayName } from '../utils/validation';

interface AuthScreenProps {
  onLoggedIn: (profile: SaveProfile) => void;
}

const COVER_IMAGE_URL = '/assets/aistudio/IMG-20261215-WA0681_e30bb9c1.jpg';

export function AuthScreen({ onLoggedIn }: AuthScreenProps) {
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [showRules, setShowRules] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const cleanName = cleanDisplayName(name);
    if (cleanName.length < 2 || cleanName.length > 16) {
      setError('اكتب اسماً من حرفين إلى 16 حرفاً للدخول.');
      return;
    }

    const profile = loadProfile(cleanName) || {
      ...createInitialProfile(cleanName),
      name: cleanName,
    };
    profile.name = cleanName;
    saveProfile(profile);
    onLoggedIn(profile);
  };

  return (
    <div className="relative flex h-screen w-screen items-center justify-center overflow-y-auto bg-stone-950 p-4 md:p-6">
      <div
        className="fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 20%, rgba(212, 167, 84, 0.22) 0%, #14110D 52%, #090806 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md overflow-hidden rounded-3xl border-2 border-amber-500/40 bg-stone-50 text-stone-900 shadow-2xl">
        <div className="flex items-center gap-4 border-b border-amber-500/30 bg-stone-950 px-6 py-5 text-white">
          <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-amber-400/60 bg-black">
            {!imgFailed ? (
              <img
                src={COVER_IMAGE_URL}
                alt="شعار اللعبة"
                onError={() => setImgFailed(true)}
                className="h-full w-full object-contain"
              />
            ) : (
              <span className="text-xs font-extrabold text-amber-400">YS</span>
            )}
          </div>
          <div>
            <h1 className="text-lg font-extrabold leading-tight text-amber-400">
              أهلاً بك في Yalla shaqawa
            </h1>
            <p className="mt-1 text-xs text-stone-300">
              اكتب اسمك وادخل عالمك مباشرة — تقدمك محفوظ على هذا الجهاز.
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <label htmlFor="player-name" className="block text-xs font-bold text-stone-700">
            اسم اللاعب
          </label>
          <div className="relative">
            <UserRound className="pointer-events-none absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              id="player-name"
              type="text"
              required
              minLength={2}
              maxLength={16}
              autoComplete="nickname"
              dir="auto"
              value={name}
              onChange={(event) => {
                setName(event.target.value);
                setError(null);
              }}
              placeholder="اكتب اسمك هنا"
              className="w-full rounded-xl border border-stone-300 bg-white py-3 pl-3 pr-9 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500"
            />
          </div>

          {error && (
            <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs font-bold text-red-700">
              {error}
            </p>
          )}

          <button
            type="submit"
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-6 py-3 text-sm font-extrabold text-white shadow-md transition-colors hover:bg-amber-700"
          >
            <LogIn className="h-4 w-4" />
            دخول إلى اللعبة
          </button>

          <div className="border-t border-stone-200 pt-1">
            <button
              type="button"
              onClick={() => setShowRules((value) => !value)}
              className="flex w-full cursor-pointer items-center justify-center gap-1.5 py-1 text-[11px] font-bold text-stone-600 hover:text-amber-700"
            >
              <BookOpen className="h-3.5 w-3.5" />
              <span>{showRules ? 'إخفاء قوانين اللعب' : 'عرض قوانين اللعب (4)'}</span>
            </button>

            {showRules && (
              <div className="mt-2 space-y-1.5">
                {GAME_RULES.map((rule) => (
                  <div
                    key={rule.title}
                    className="rounded-xl border border-stone-200 bg-white p-2 text-[10px]"
                  >
                    <div className="font-extrabold text-stone-800">{rule.title}</div>
                    <p className="mt-0.5 text-stone-500">{rule.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-center text-[11px] leading-relaxed text-stone-500">
            الدخول محلي بلا بريد أو كلمة مرور. ملفاتك محفوظة في هذا المتصفح فقط، ولا تنتقل إلى أجهزة أخرى.
          </p>
        </form>
      </div>
    </div>
  );
}
