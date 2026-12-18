import { useState } from 'react';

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
  const showInputVisual = chatFocused || chatText.length > 0;

  return (
    <div
      dir="ltr"
      className="fixed bottom-2 left-1/2 -translate-x-1/2 z-30 w-[min(98vw,920px)] select-none pointer-events-auto"
    >
      <div
        className="relative w-full overflow-hidden drop-shadow-[0_8px_20px_rgba(0,0,0,0.45)]"
        style={{ aspectRatio: '1565 / 134' }}
      >
        {/* Exact untouched image crop preserving 100% original aspect ratio, colors, icons & gloss */}
        <img
          src="/assets/aistudio/1797525217303_ba543470.png"
          alt="شريط التحكم"
          draggable={false}
          className="absolute max-w-none pointer-events-none select-none"
          style={{
            width: '108.3067%',
            height: '429.8507%',
            left: '-8.2428%',
            top: '-159.7015%',
          }}
        />

        {/* 1. Smartphone: Facebook & WhatsApp 1-on-1 private chat */}
        <button
          type="button"
          onClick={onOpenPhone}
          title="الموبايل (واتساب وفيسبوك)"
          aria-label="الموبايل"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '1.4%', width: '6.5%' }}
        />

        {/* 2. Pink Gift: Send gifts to nearby friends */}
        <button
          type="button"
          onClick={onOpenGift}
          title="الهدايا (إرسال هدية للأصدقاء)"
          aria-label="الهدايا"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '8.2%', width: '6.6%' }}
        />

        {/* 3. Blue Shirt: Wardrobe & Clothes Shop */}
        <button
          type="button"
          onClick={onOpenWardrobe}
          title="الدولاب والملابس"
          aria-label="الدولاب والملابس"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '15.0%', width: '5.8%' }}
        />

        {/* 4. Backpack: Bag (Fish, Gifts, Rods, Furniture) */}
        <button
          type="button"
          onClick={onOpenBag}
          title="الشنطة والمخزون"
          aria-label="الشنطة والمخزون"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '21.0%', width: '6.0%' }}
        />

        {/* 5. Purple Dancer: Poses & Animations */}
        <button
          type="button"
          onClick={onTogglePoses}
          title="الرقص والحركات"
          aria-label="الرقص والحركات"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '27.2%', width: '5.8%' }}
        />

        {/* 6. Center Public Chat Capsule ("اكتب ما تريد معرفه هنا ...") */}
        <form
          onSubmit={onSubmitChat}
          className="absolute flex items-center"
          style={{ left: '34.2%', width: '30.2%', top: '14%', height: '72%' }}
        >
          <input
            dir="rtl"
            type="text"
            maxLength={140}
            value={chatText}
            onChange={(e) => onChatTextChange(e.target.value)}
            onFocus={() => setChatFocused(true)}
            onBlur={() => setChatFocused(false)}
            placeholder={showInputVisual ? 'اكتب ما تريد معرفه هنا ...' : ''}
            aria-label="الشات العام"
            className={`w-full h-full rounded-full px-3 sm:px-4 text-center text-[11px] sm:text-xs font-bold focus:outline-none transition-colors ${
              showInputVisual
                ? 'bg-[#666A78] text-white placeholder-white/75 shadow-inner'
                : 'bg-transparent text-transparent caret-white'
            }`}
          />
        </form>

        {/* 7. Magnifying Glass with People: Search Friends & Teleport */}
        <button
          type="button"
          onClick={onOpenFriends}
          title="البحث عن الأصدقاء"
          aria-label="البحث عن الأصدقاء"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '65.8%', width: '6.4%' }}
        />

        {/* 8. Sunglasses Smiley: Player Mood */}
        <button
          type="button"
          onClick={onToggleMood}
          title="حالتي ومشاعري"
          aria-label="حالتي ومشاعري"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '72.4%', width: '6.2%' }}
        />

        {/* 9. Golden Trophy: Achievements */}
        <button
          type="button"
          onClick={onOpenAchievements}
          title="الإنجازات والجوائز"
          aria-label="الإنجازات والجوائز"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '78.8%', width: '6.4%' }}
        />

        {/* 10. House with Palm Tree: My House */}
        <button
          type="button"
          onClick={onGoHouse}
          title="بيتي"
          aria-label="بيتي"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '85.4%', width: '7.0%' }}
        />

        {/* 11. White Gear: Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="الإعدادات"
          aria-label="الإعدادات"
          className="absolute top-[6%] h-[88%] rounded-full bg-transparent hover:bg-white/10 active:bg-white/20 transition-colors cursor-pointer focus:outline-none"
          style={{ left: '92.8%', width: '6.2%' }}
        />
      </div>
    </div>
  );
}
