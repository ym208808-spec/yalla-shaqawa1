import { useState } from 'react';
import {
  BookOpen,
  Check,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  LogIn,
  Mail,
  UserPlus,
} from 'lucide-react';
import { GAME_RULES } from '../data/rules';
import type { SaveProfile } from '../types/game';
import {
  checkEmailAvailability,
  loginAccount,
  redeemPasswordResetToken,
} from '../utils/authApi';
import { isValidEmail, normalizeEmail } from '../utils/validation';

interface AuthScreenProps {
  initialEmail?: string;
  resetToken?: string | null;
  onClearResetToken?: () => void;
  onProceedSignup: (email: string, password: string) => void;
  onLoggedIn: (email: string, profile: SaveProfile) => void;
}

const COVER_IMAGE_URL = '/assets/aistudio/IMG-20261215-WA0681_e30bb9c1.jpg';

export function AuthScreen({
  initialEmail = '',
  resetToken = null,
  onClearResetToken,
  onProceedSignup,
  onLoggedIn,
}: AuthScreenProps) {
  const [mode, setMode] = useState<'signup' | 'login' | 'reset'>(
    resetToken ? 'reset' : 'signup'
  );
  const [email, setEmail] = useState(initialEmail);
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resetDone, setResetDone] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [offerSwitchToLogin, setOfferSwitchToLogin] = useState(false);
  const [imgFailed, setImgFailed] = useState(false);

  const switchMode = (nextMode: 'signup' | 'login') => {
    setMode(nextMode);
    setError(null);
    setOfferSwitchToLogin(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setOfferSwitchToLogin(false);

    if (mode === 'reset') {
      if (!resetToken) {
        setError('رابط إعادة التعيين غير صالح.');
        return;
      }
      if (password.length < 6) {
        setError('كلمة المرور الجديدة يجب أن تكون 6 أحرف على الأقل.');
        return;
      }
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
      setLoading(true);
      try {
        const res = await redeemPasswordResetToken(resetToken, password);
        if (!res.ok) {
          setError(res.error || 'انتهت صلاحية الرابط أو تم استخدامه.');
          return;
        }
        setResetDone(true);
        setPassword('');
        setConfirmPassword('');
        onClearResetToken?.();
      } finally {
        setLoading(false);
      }
      return;
    }

    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      setError('يرجى إدخال بريد إلكتروني صحيح (مثل name@gmail.com).');
      return;
    }

    if (password.length < 6) {
      setError('كلمة المرور يجب أن تكون 6 أحرف على الأقل.');
      return;
    }

    if (mode === 'signup') {
      if (password !== confirmPassword) {
        setError('كلمتا المرور غير متطابقتين.');
        return;
      }
      setLoading(true);
      try {
        const res = await checkEmailAvailability(cleanEmail);
        if (!res.available) {
          setError(
            res.error || 'هذا البريد الإلكتروني مسجل بالفعل، يمكنك تسجيل الدخول مباشرة.'
          );
          setOfferSwitchToLogin(true);
          return;
        }
        onProceedSignup(cleanEmail, password);
      } catch {
        setError('تعذر الاتصال بالخادم، حاول مرة أخرى.');
      } finally {
        setLoading(false);
      }
      return;
    }

    setLoading(true);
    try {
      const res = await loginAccount(cleanEmail, password);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onLoggedIn(res.session.email, res.session.profile);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="relative w-screen h-screen overflow-y-auto flex items-center justify-center p-4 md:p-6 bg-stone-950">
      {/* Luxury dark gold backdrop */}
      <div
        className="fixed inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 20%, rgba(212, 167, 84, 0.22) 0%, #14110D 52%, #090806 100%)',
        }}
      />

      <div className="relative z-10 w-full max-w-md bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-amber-500/40 overflow-hidden">
        {/* Top Crest Header */}
        <div className="bg-stone-950 text-white px-6 py-5 flex items-center gap-4 border-b border-amber-500/30">
          <div className="w-16 h-16 rounded-2xl overflow-hidden border border-amber-400/60 bg-black shrink-0 flex items-center justify-center">
            {!imgFailed ? (
              <img
                src={COVER_IMAGE_URL}
                alt="شعار اللعبة"
                onError={() => setImgFailed(true)}
                className="w-full h-full object-contain"
              />
            ) : (
              <span className="text-xs font-extrabold text-amber-400">YS</span>
            )}
          </div>
          <div>
            <h1 className="text-lg font-extrabold text-amber-400 leading-tight">
              {mode === 'reset'
                ? 'استعادة كلمة المرور'
                : 'أهلاً بك في Yalla shaqawa'}
            </h1>
            <p className="text-xs text-stone-300 mt-1">
              {mode === 'reset'
                ? 'أدخل كلمة المرور الجديدة لحسابك الآن (رابط لمرة واحدة)'
                : 'سجّل بجيميل وكلمة مرور لحفظ شخصيتك وملابسك وأصدقائك دائماً'}
            </p>
          </div>
        </div>

        {/* Mode Tabs */}
        {mode !== 'reset' && (
          <div className="px-6 pt-5">
            <div className="grid grid-cols-2 gap-1.5 p-1 bg-stone-200/80 rounded-xl">
              <button
                type="button"
                onClick={() => switchMode('signup')}
                className={`py-2.5 text-xs font-extrabold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'signup'
                    ? 'bg-stone-900 text-amber-400 shadow-xs'
                    : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>إنشاء حساب جديد</span>
              </button>
              <button
                type="button"
                onClick={() => switchMode('login')}
                className={`py-2.5 text-xs font-extrabold rounded-lg flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                  mode === 'login'
                    ? 'bg-stone-900 text-amber-400 shadow-xs'
                    : 'text-stone-700 hover:text-stone-900'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>تسجيل الدخول</span>
              </button>
            </div>
          </div>
        )}

        {/* Form */}
        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {resetDone && (
            <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs font-bold text-emerald-800 space-y-2">
              <div className="flex items-center gap-1.5">
                <Check className="w-4 h-4" />
                <span>تم تحديث كلمة المرور بنجاح! يمكنك تسجيل الدخول الآن.</span>
              </div>
              <button
                type="button"
                onClick={() => {
                  setResetDone(false);
                  switchMode('login');
                }}
                className="text-emerald-950 underline underline-offset-4 cursor-pointer"
              >
                الذهاب لتسجيل الدخول
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs font-bold text-red-700 space-y-2">
              <p>{error}</p>
              {offerSwitchToLogin && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="text-stone-900 underline underline-offset-4 hover:text-amber-700 cursor-pointer"
                >
                  الانتقال لتسجيل الدخول بهذا الإيميل
                </button>
              )}
            </div>
          )}

          {mode !== 'reset' && (
            <div>
              <label
                htmlFor="auth-email"
                className="block text-xs font-bold text-stone-700 mb-1.5"
              >
                البريد الإلكتروني (Gmail)
              </label>
              <div className="relative">
                <Mail className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-email"
                  type="email"
                  required
                  dir="ltr"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@gmail.com"
                  autoComplete="email"
                  className="w-full pr-9 pl-3 py-2.5 text-sm text-left bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
            </div>
          )}

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-bold text-stone-700 mb-1.5"
            >
              {mode === 'reset' ? 'كلمة المرور الجديدة' : 'كلمة المرور'}
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="auth-password"
                type={showPassword ? 'text' : 'password'}
                required
                minLength={6}
                maxLength={128}
                dir="ltr"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="6 أحرف على الأقل"
                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                className="w-full pr-9 pl-10 py-2.5 text-sm text-left bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? 'إخفاء كلمة المرور' : 'إظهار كلمة المرور'}
                className="absolute left-2.5 top-1/2 -translate-y-1/2 text-stone-400 hover:text-stone-700 p-1 cursor-pointer"
              >
                {showPassword ? (
                  <EyeOff className="w-4 h-4" />
                ) : (
                  <Eye className="w-4 h-4" />
                )}
              </button>
            </div>
          </div>

          {(mode === 'signup' || mode === 'reset') && (
            <div>
              <label
                htmlFor="auth-confirm-password"
                className="block text-xs font-bold text-stone-700 mb-1.5"
              >
                تأكيد كلمة المرور
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
                <input
                  id="auth-confirm-password"
                  type={showPassword ? 'text' : 'password'}
                  required
                  minLength={6}
                  maxLength={128}
                  dir="ltr"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="أعد كتابة كلمة المرور"
                  autoComplete="new-password"
                  className="w-full pr-9 pl-3 py-2.5 text-sm text-left bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-amber-500 focus:border-amber-500"
                />
              </div>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-6 bg-amber-600 hover:bg-amber-700 disabled:opacity-60 text-white font-extrabold text-sm rounded-xl shadow-md transition-colors cursor-pointer flex items-center justify-center gap-2"
          >
            {mode === 'reset' && <KeyRound className="w-4 h-4" />}
            <span>
              {loading
                ? 'جاري التحقق...'
                : mode === 'reset'
                  ? 'تأكيد كلمة المرور الجديدة'
                  : mode === 'signup'
                    ? 'التالي: اختيار الشخصية والاسم'
                    : 'دخول إلى اللعبة'}
            </span>
          </button>

          {mode === 'reset' && (
            <button
              type="button"
              onClick={() => {
                onClearResetToken?.();
                switchMode('login');
              }}
              className="w-full py-2 text-xs font-bold text-stone-600 hover:text-stone-900 cursor-pointer"
            >
              العودة لتسجيل الدخول
            </button>
          )}

          <div className="pt-1 border-t border-stone-200">
            <button
              type="button"
              onClick={() => setShowRules((v) => !v)}
              className="w-full flex items-center justify-center gap-1.5 text-[11px] font-bold text-stone-600 hover:text-amber-700 cursor-pointer py-1"
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>{showRules ? 'إخفاء قوانين اللعب' : 'عرض قوانين اللعب (4)'}</span>
            </button>

            {showRules && (
              <div className="mt-2 space-y-1.5">
                {GAME_RULES.map((rule) => (
                  <div
                    key={rule.title}
                    className="p-2 rounded-xl bg-white border border-stone-200 text-[10px]"
                  >
                    <div className="font-extrabold text-stone-800">{rule.title}</div>
                    <p className="text-stone-500 mt-0.5">{rule.detail}</p>
                  </div>
                ))}
              </div>
            )}
          </div>

          <p className="text-[11px] text-center text-stone-500 leading-relaxed">
            جميع الحسابات والإيميلات محفوظة بشكل دائم ويمكنك العودة بنفس الجيميل في أي وقت.
          </p>
        </form>
      </div>
    </div>
  );
}

