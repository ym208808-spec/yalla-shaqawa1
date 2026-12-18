import { useState } from 'react';
import {
  Backpack,
  Gift,
  Home,
  Search,
  Settings,
  Shirt,
  Smartphone,
  Smile,
  Trophy,
  UserRound,
  type LucideIcon,
} from 'lucide-react';

interface BottomDockBarProps {
  chatText: string;
  onChatTextChange: (value: string) => void;
  onSubmitChat: (e: React.FormEvent) => void;
  onOpenPhone: () => void;
  onOpenGift: () => void;
  onOpenWardrobe: () => void;
  onOpenBag: () => void;
  onTogglePoses: () => void;
  onOpenFriends: () => void;
  onToggleMood: () => void;
  onOpenAchievements: () => void;
  onGoHouse: () => void;
  onOpenSettings: () => void;
}

interface DockIconButtonProps {
  label: string;
  icon: LucideIcon;
  tint: string;
  onClick: () => void;
}

function DockIconButton({ label, icon: Icon, tint, onClick }: DockIconButtonProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/10 shadow-inner transition hover:-translate-y-0.5 hover:bg-white/20 focus:outline-none focus:ring-2 focus:ring-white/70 sm:h-10 sm:w-10"
    >
      <Icon className={`h-3.5 w-3.5 sm:h-[18px] sm:w-[18px] ${tint}`} strokeWidth={2.5} />
    </button>
  );
}

export function BottomDockBar({
  chatText,
  onChatTextChange,
  onSubmitChat,
  onOpenPhone,
  onOpenGift,
  onOpenWardrobe,
  onOpenBag,
  onTogglePoses,
  onOpenFriends,
  onToggleMood,
  onOpenAchievements,
  onGoHouse,
  onOpenSettings,
}: BottomDockBarProps) {
  const [chatFocused, setChatFocused] = useState(false);

  return (
    <div
      dir="rtl"
      className="fixed bottom-[calc(0.5rem+env(safe-area-inset-bottom))] left-1/2 z-30 w-[min(98vw,980px)] -translate-x-1/2 select-none"
    >
      <div className="flex flex-col gap-1.5 rounded-[22px] border border-white/30 bg-slate-950/45 p-2 shadow-[0_12px_36px_rgba(15,23,42,0.42)] ring-1 ring-white/10 backdrop-blur-xl sm:flex-row sm:items-center sm:gap-2">
        <form
          onSubmit={onSubmitChat}
          className="order-1 flex min-w-0 flex-1 items-center sm:order-2 sm:min-w-[180px]"
        >
          <input
            dir="rtl"
            type="text"
            maxLength={140}
            value={chatText}
            onChange={(e) => onChatTextChange(e.target.value)}
            onFocus={() => setChatFocused(true)}
            onBlur={() => setChatFocused(false)}
            placeholder="اكتب ما تريد معرفته هنا ..."
            aria-label="الشات العام"
            className={`h-9 w-full rounded-full border px-4 text-center text-xs font-bold text-white placeholder:text-white/70 focus:outline-none focus:ring-2 focus:ring-sky-200/80 ${
              chatFocused
                ? 'border-sky-200/80 bg-slate-800/80 shadow-inner'
                : 'border-white/20 bg-white/10'
            }`}
          />
        </form>

        <div className="order-2 flex items-center justify-between gap-1 sm:contents">
          <div className="order-1 flex items-center gap-0.5 sm:order-3 sm:gap-1">
            <DockIconButton label="الموبايل" icon={Smartphone} tint="text-cyan-100" onClick={onOpenPhone} />
            <DockIconButton label="الهدايا" icon={Gift} tint="text-pink-300" onClick={onOpenGift} />
            <DockIconButton label="الدولاب والملابس" icon={Shirt} tint="text-sky-200" onClick={onOpenWardrobe} />
            <DockIconButton label="الشنطة والمخزون" icon={Backpack} tint="text-amber-200" onClick={onOpenBag} />
            <DockIconButton label="الرقص والحركات" icon={UserRound} tint="text-violet-300" onClick={onTogglePoses} />
          </div>

          <div className="order-2 flex items-center gap-0.5 sm:order-1 sm:gap-1">
            <DockIconButton label="البحث عن الأصدقاء" icon={Search} tint="text-sky-100" onClick={onOpenFriends} />
            <DockIconButton label="حالتي ومشاعري" icon={Smile} tint="text-amber-100" onClick={onToggleMood} />
            <DockIconButton label="الإنجازات والجوائز" icon={Trophy} tint="text-yellow-200" onClick={onOpenAchievements} />
            <DockIconButton label="بيتي" icon={Home} tint="text-emerald-100" onClick={onGoHouse} />
            <DockIconButton label="الإعدادات" icon={Settings} tint="text-slate-100" onClick={onOpenSettings} />
          </div>
        </div>
      </div>
    </div>
  );
}
