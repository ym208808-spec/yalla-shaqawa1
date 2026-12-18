import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Ban,
  CheckCheck,
  ImagePlus,
  Lock,
  MessageCircle,
  Send,
  ShieldCheck,
  Smartphone,
  Smile,
  ThumbsUp,
  Users,
  X,
} from 'lucide-react';
import { ROOMS } from '../data/rooms';
import type {
  AvatarAppearance,
  PhoneDirectMessage,
  PhoneFbPost,
  PhoneOnlineFriend,
} from '../types/game';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

type PhoneTab = 'whatsapp' | 'facebook';

const QUICK_EMOJIS = ['😀', '😂', '😍', '❤️', '🔥', '🥳', '👍', '😢', '🌹', '🎁', '🤝', '✨'];

function resizeChatImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        const maxSide = 360;
        const scale = Math.min(1, maxSide / Math.max(img.width, img.height));
        const w = Math.max(40, Math.round(img.width * scale));
        const h = Math.max(40, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('no_ctx'));
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

interface PhoneModalProps {
  selfId: string;
  selfName: string;
  selfAvatar: AvatarAppearance;
  selfImage?: string;
  onlineFriends: PhoneOnlineFriend[];
  dmMessages: PhoneDirectMessage[];
  fbPosts: PhoneFbPost[];
  blockedIds: string[];
  onSendDm: (toPlayerId: string, text: string, image?: string) => void;
  onBlockUser: (targetId: string) => void;
  onUnblockUser: (targetId: string) => void;
  onRefreshOnline: () => void;
  onPublishFbPost: (text: string) => void;
  onToggleFbLike: (postId: string) => void;
  onCommentFbPost: (postId: string, text: string) => void;
  onClose: () => void;
}

function formatTime(ts: number): string {
  try {
    return new Date(ts).toLocaleTimeString('ar-EG', {
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
}

export function PhoneModal({
  selfId,
  selfName,
  selfAvatar,
  selfImage,
  onlineFriends,
  dmMessages,
  fbPosts,
  blockedIds,
  onSendDm,
  onBlockUser,
  onUnblockUser,
  onRefreshOnline,
  onPublishFbPost,
  onToggleFbLike,
  onCommentFbPost,
  onClose,
}: PhoneModalProps) {
  const [tab, setTab] = useState<PhoneTab>('whatsapp');
  const [activeChatId, setActiveChatId] = useState<string | null>(null);
  const [manualFriendId, setManualFriendId] = useState('');
  const [dmDraft, setDmDraft] = useState('');
  const [dmImageDraft, setDmImageDraft] = useState<string | undefined>(undefined);
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);
  const [fbDraft, setFbDraft] = useState('');
  const [commentDrafts, setCommentDrafts] = useState<Record<string, string>>({});
  const imageInputRef = useRef<HTMLInputElement | null>(null);

  const otherOnline = useMemo(
    () => onlineFriends.filter((f) => f.id !== selfId),
    [onlineFriends, selfId]
  );

  // Merge online friends + anyone we have DM history with
  const chatContacts = useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        online: boolean;
        roomName?: string;
        avatar?: AvatarAppearance;
        profileImage?: string;
        lastMessage?: PhoneDirectMessage;
      }
    >();

    for (const f of otherOnline) {
      map.set(f.id, {
        id: f.id,
        name: f.name,
        online: true,
        roomName: ROOMS[f.roomId]?.name,
        avatar: f.avatar,
        profileImage: f.profileImage,
      });
    }

    for (const m of dmMessages) {
      const peerId = m.fromId === selfId ? m.toId : m.fromId;
      const peerName = m.fromId === selfId ? m.toName : m.fromName;
      if (peerId === selfId) continue;
      const prev = map.get(peerId);
      if (prev) {
        if (!prev.lastMessage || m.createdAt >= prev.lastMessage.createdAt) {
          prev.lastMessage = m;
        }
      } else {
        map.set(peerId, {
          id: peerId,
          name: peerName,
          online: false,
          lastMessage: m,
        });
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      const ta = a.lastMessage?.createdAt || 0;
      const tb = b.lastMessage?.createdAt || 0;
      if (ta !== tb) return tb - ta;
      return Number(b.online) - Number(a.online);
    });
  }, [otherOnline, dmMessages, selfId]);

  const activePeer = useMemo(() => {
    if (!activeChatId) return null;
    const found = chatContacts.find((c) => c.id === activeChatId);
    if (found) return found;
    return {
      id: activeChatId,
      name: `صديق #${activeChatId}`,
      online: false,
    };
  }, [activeChatId, chatContacts]);

  const isActivePeerBlocked = activePeer ? blockedIds.includes(activePeer.id) : false;

  const threadMessages = useMemo(() => {
    if (!activeChatId) return [];
    return dmMessages.filter(
      (m) =>
        (m.fromId === selfId && m.toId === activeChatId) ||
        (m.fromId === activeChatId && m.toId === selfId)
    );
  }, [dmMessages, selfId, activeChatId]);

  const handleSendDmSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeChatId || isActivePeerBlocked) return;
    if (!dmDraft.trim() && !dmImageDraft) return;
    onSendDm(activeChatId, dmDraft.trim(), dmImageDraft);
    setDmDraft('');
    setDmImageDraft(undefined);
    setShowEmojiPicker(false);
  };

  const handleStartManualChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = manualFriendId.trim();
    if (!clean || clean === selfId) return;
    setActiveChatId(clean);
    setManualFriendId('');
  };

  const handlePublishPost = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = fbDraft.trim();
    if (!clean) return;
    onPublishFbPost(clean);
    setFbDraft('');
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-xs flex items-center justify-center p-3">
      {/* Sleek Smartphone Frame */}
      <div className="w-full max-w-[390px] h-[610px] max-h-[90vh] bg-stone-900 rounded-[36px] p-2.5 shadow-2xl border-4 border-stone-700 flex flex-col">
        {/* Phone Screen */}
        <div className="flex-1 bg-white rounded-[26px] overflow-hidden flex flex-col">
          {/* Status Notch Bar */}
          <div className="bg-stone-950 text-white px-4 py-1.5 flex items-center justify-between text-[11px] font-bold shrink-0">
            <span className="flex items-center gap-1">
              <Smartphone className="w-3.5 h-3.5 text-sky-400" />
              <span>هاتف Yalla shaqawa</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="إغلاق الهاتف"
              className="w-6 h-6 rounded-full bg-white/15 hover:bg-white/25 flex items-center justify-center cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* App Header */}
          {tab === 'whatsapp' && (
            <div className="bg-[#075E54] text-white px-3 py-2.5 flex items-center justify-between gap-2 shrink-0">
              {activePeer ? (
                <>
                  <div className="flex items-center gap-2 min-w-0">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveChatId(null);
                        setShowEmojiPicker(false);
                        setDmImageDraft(undefined);
                      }}
                      className="p-1 rounded-full hover:bg-white/15 cursor-pointer"
                      aria-label="رجوع"
                    >
                      <ArrowRight className="w-4 h-4" />
                    </button>
                    <div className="w-8 h-8 rounded-full bg-white/20 overflow-hidden flex items-center justify-center shrink-0">
                      {activePeer.profileImage ? (
                        <img
                          src={activePeer.profileImage}
                          alt={activePeer.name}
                          className="w-full h-full object-cover"
                        />
                      ) : activePeer.avatar ? (
                        <AvatarPreviewCanvas
                          avatar={activePeer.avatar}
                          pose="idle"
                          direction="SE"
                          size={32}
                          animate={false}
                          showPedestal={false}
                        />
                      ) : (
                        <Users className="w-4 h-4" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <div className="text-xs font-extrabold truncate">{activePeer.name}</div>
                      <div className="text-[10px] text-emerald-200 truncate">
                        {isActivePeerBlocked
                          ? 'محظور (بلوك)'
                          : activePeer.online
                            ? `متصل الآن${activePeer.roomName ? ` · ${activePeer.roomName}` : ''}`
                            : `ID: ${activePeer.id}`}
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      isActivePeerBlocked
                        ? onUnblockUser(activePeer.id)
                        : onBlockUser(activePeer.id)
                    }
                    className={`px-2 py-1 rounded-lg text-[10px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 ${
                      isActivePeerBlocked
                        ? 'bg-emerald-500 hover:bg-emerald-600 text-white'
                        : 'bg-rose-600 hover:bg-rose-700 text-white'
                    }`}
                  >
                    {isActivePeerBlocked ? (
                      <>
                        <ShieldCheck className="w-3 h-3" />
                        <span>فك البلوك</span>
                      </>
                    ) : (
                      <>
                        <Ban className="w-3 h-3" />
                        <span>بلوك</span>
                      </>
                    )}
                  </button>
                </>
              ) : (
                <div className="flex items-center justify-between w-full">
                  <div className="flex items-center gap-2">
                    <MessageCircle className="w-4 h-4 text-[#25D366]" />
                    <span className="text-sm font-black">واتساب خاص (1-1)</span>
                  </div>
                  <button
                    type="button"
                    onClick={onRefreshOnline}
                    className="px-2 py-1 rounded-lg bg-white/15 hover:bg-white/25 text-[10px] font-bold cursor-pointer"
                  >
                    تحديث ({otherOnline.length})
                  </button>
                </div>
              )}
            </div>
          )}

          {tab === 'facebook' && (
            <div className="bg-[#1877F2] text-white px-4 py-2.5 flex items-center justify-between shrink-0">
              <span className="text-base font-black tracking-tight">facebook</span>
              <span className="text-[11px] font-bold bg-white/20 px-2 py-0.5 rounded-full">
                حائط المدينة
              </span>
            </div>
          )}

          {/* Main Screen Body */}
          <div className="flex-1 overflow-y-auto">
            {/* WHATSAPP TAB */}
            {tab === 'whatsapp' && !activePeer && (
              <div className="p-3 space-y-3 bg-stone-50 min-h-full">
                <div className="px-2.5 py-1.5 rounded-xl bg-emerald-50 border border-emerald-200 text-[10px] font-bold text-emerald-900 flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    الشات البرايفت هنا خاص بك وبالطرف الآخر فقط — لا يظهر في الشات العام ولا يراه الأدمن.
                  </span>
                </div>

                {/* Direct chat by Friend ID */}
                <form
                  onSubmit={handleStartManualChat}
                  className="flex items-center gap-1.5 bg-white p-2 rounded-xl border border-stone-200 shadow-xs"
                >
                  <input
                    type="text"
                    value={manualFriendId}
                    onChange={(e) => setManualFriendId(e.target.value)}
                    placeholder="اكتب ID صديق لبدء محادثة واتساب..."
                    className="flex-1 min-w-0 px-2.5 py-1.5 text-xs bg-stone-50 border border-stone-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#25D366]"
                  />
                  <button
                    type="submit"
                    className="px-3 py-1.5 rounded-lg bg-[#25D366] hover:bg-[#1EB954] text-white text-xs font-extrabold cursor-pointer shrink-0"
                  >
                    محادثة
                  </button>
                </form>

                {blockedIds.length > 0 && (
                  <div className="p-2.5 rounded-xl bg-rose-50 border border-rose-200 space-y-1.5">
                    <div className="text-[11px] font-extrabold text-rose-800 flex items-center gap-1">
                      <Ban className="w-3.5 h-3.5" />
                      <span>المحظورون (بلوك): {blockedIds.length}</span>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      {blockedIds.map((bid) => (
                        <button
                          key={bid}
                          type="button"
                          onClick={() => onUnblockUser(bid)}
                          className="px-2 py-0.5 rounded-full bg-white border border-rose-300 text-[10px] font-bold text-rose-700 hover:bg-emerald-50 hover:text-emerald-700 cursor-pointer"
                        >
                          ID: {bid} · فك البلوك
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                {chatContacts.length === 0 ? (
                  <div className="text-center py-8 px-4 space-y-2">
                    <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-700 mx-auto flex items-center justify-center">
                      <MessageCircle className="w-6 h-6" />
                    </div>
                    <p className="text-xs font-extrabold text-stone-700">
                      لا يوجد أصدقاء متصلون حالياً في الغرف
                    </p>
                    <p className="text-[11px] text-stone-500">
                      عندما يدخل أصدقاؤك المدينة سيظهرون هنا فوراً، أو اكتب رقم ID الصديق بالأعلى.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1.5">
                    {chatContacts.map((c) => {
                      const isBlocked = blockedIds.includes(c.id);
                      return (
                        <button
                          key={c.id}
                          type="button"
                          onClick={() => setActiveChatId(c.id)}
                          className="w-full p-2.5 rounded-xl bg-white hover:bg-emerald-50/60 border border-stone-200 flex items-center gap-2.5 text-right cursor-pointer transition-colors"
                        >
                          <div className="relative w-10 h-10 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
                            {c.profileImage ? (
                              <img
                                src={c.profileImage}
                                alt={c.name}
                                className="w-full h-full object-cover"
                              />
                            ) : c.avatar ? (
                              <AvatarPreviewCanvas
                                avatar={c.avatar}
                                pose="idle"
                                direction="SE"
                                size={40}
                                animate={false}
                                showPedestal={false}
                              />
                            ) : (
                              <Users className="w-4 h-4 text-stone-400" />
                            )}
                            {c.online && !isBlocked && (
                              <span className="absolute bottom-0 right-0 w-2.5 h-2.5 rounded-full bg-[#25D366] border-2 border-white" />
                            )}
                          </div>

                          <div className="flex-1 min-w-0">
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-xs font-extrabold text-stone-900 truncate flex items-center gap-1">
                                <span>{c.name}</span>
                                {isBlocked && (
                                  <span className="px-1.5 py-0.2 rounded bg-rose-100 text-rose-700 text-[9px]">
                                    محظور
                                  </span>
                                )}
                              </span>
                              {c.lastMessage && (
                                <span className="text-[10px] text-stone-400 shrink-0">
                                  {formatTime(c.lastMessage.createdAt)}
                                </span>
                              )}
                            </div>
                            <div className="text-[11px] text-stone-500 truncate mt-0.5">
                              {c.lastMessage
                                ? c.lastMessage.image && !c.lastMessage.text
                                  ? '📷 صورة'
                                  : c.lastMessage.text
                                : c.online
                                  ? `متصل في ${c.roomName || 'المدينة'} · اضغط للدردشة`
                                  : `ID: ${c.id}`}
                            </div>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            {tab === 'whatsapp' && activePeer && (
              <div className="flex flex-col h-full bg-[#ECE5DD]">
                <div className="flex-1 p-3 space-y-2 overflow-y-auto">
                  <div className="text-center mb-2">
                    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-[#FFF5C4] text-stone-700 text-[10px] font-bold shadow-xs">
                      <Lock className="w-3 h-3 text-amber-700" />
                      <span>محادثة خاصة بينك وبين {activePeer.name} فقط</span>
                    </span>
                  </div>

                  {threadMessages.length === 0 ? (
                    <div className="text-center py-8 text-[11px] font-bold text-stone-500">
                      أرسل رسالة، إيموجي، أو صورة خاصة الآن!
                    </div>
                  ) : (
                    threadMessages.map((m) => {
                      const isMine = m.fromId === selfId;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isMine ? 'justify-start' : 'justify-end'}`}
                        >
                          <div
                            className={`max-w-[82%] px-2.5 py-1.5 rounded-xl text-xs shadow-xs space-y-1 ${
                              isMine
                                ? 'bg-[#DCF8C6] text-stone-900 rounded-tr-xs'
                                : 'bg-white text-stone-900 rounded-tl-xs'
                            }`}
                          >
                            {m.image && (
                              <img
                                src={m.image}
                                alt="صورة مرسلة"
                                className="rounded-lg max-h-44 w-auto object-cover border border-black/10"
                              />
                            )}
                            {m.text && (
                              <p className="break-words leading-relaxed">{m.text}</p>
                            )}
                            <div className="mt-0.5 flex items-center justify-end gap-1 text-[9px] text-stone-500">
                              <span>{formatTime(m.createdAt)}</span>
                              {isMine && <CheckCheck className="w-3 h-3 text-sky-600" />}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>

                {isActivePeerBlocked ? (
                  <div className="p-3 bg-rose-50 border-t border-rose-200 flex items-center justify-between gap-2 shrink-0">
                    <span className="text-[11px] font-bold text-rose-800">
                      قمت بعمل بلوك لهذا المستخدم.
                    </span>
                    <button
                      type="button"
                      onClick={() => onUnblockUser(activePeer.id)}
                      className="px-3 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-extrabold cursor-pointer"
                    >
                      فك البلوك
                    </button>
                  </div>
                ) : (
                  <div className="bg-[#F0F2F5] border-t border-stone-300 shrink-0">
                    {showEmojiPicker && (
                      <div className="px-2.5 py-1.5 bg-white border-b border-stone-200 flex flex-wrap gap-1.5">
                        {QUICK_EMOJIS.map((em) => (
                          <button
                            key={em}
                            type="button"
                            onClick={() => setDmDraft((prev) => `${prev}${em}`)}
                            className="text-lg hover:scale-125 transition-transform cursor-pointer"
                          >
                            {em}
                          </button>
                        ))}
                      </div>
                    )}

                    {dmImageDraft && (
                      <div className="px-3 pt-2 flex items-center gap-2">
                        <div className="relative">
                          <img
                            src={dmImageDraft}
                            alt="معاينة الصورة"
                            className="w-14 h-14 rounded-lg object-cover border border-stone-300"
                          />
                          <button
                            type="button"
                            onClick={() => setDmImageDraft(undefined)}
                            className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-rose-600 text-white flex items-center justify-center cursor-pointer"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                        <span className="text-[10px] font-bold text-stone-600">
                          صورة جاهزة للإرسال
                        </span>
                      </div>
                    )}

                    <form
                      onSubmit={handleSendDmSubmit}
                      className="p-2 flex items-center gap-1"
                    >
                      <input
                        ref={imageInputRef}
                        type="file"
                        accept="image/*"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          try {
                            const dataUrl = await resizeChatImage(file);
                            setDmImageDraft(dataUrl);
                          } catch {
                            // Ignore invalid image
                          }
                        }}
                      />
                      <button
                        type="button"
                        onClick={() => setShowEmojiPicker((v) => !v)}
                        aria-label="إيموجي"
                        className="w-8 h-8 rounded-full bg-white hover:bg-stone-100 border border-stone-300 text-amber-500 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Smile className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => imageInputRef.current?.click()}
                        aria-label="إرفاق صورة"
                        className="w-8 h-8 rounded-full bg-white hover:bg-stone-100 border border-stone-300 text-sky-600 flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <ImagePlus className="w-4 h-4" />
                      </button>
                      <input
                        type="text"
                        maxLength={280}
                        value={dmDraft}
                        onChange={(e) => setDmDraft(e.target.value)}
                        placeholder="اكتب رسالة خاصة..."
                        className="flex-1 min-w-0 px-3 py-2 text-xs bg-white rounded-full border border-stone-300 focus:outline-none"
                      />
                      <button
                        type="submit"
                        aria-label="إرسال رسالة واتساب"
                        className="w-8 h-8 rounded-full bg-[#128C7E] hover:bg-[#075E54] text-white flex items-center justify-center cursor-pointer shrink-0"
                      >
                        <Send className="w-4 h-4" />
                      </button>
                    </form>
                  </div>
                )}
              </div>
            )}

            {/* FACEBOOK TAB */}
            {tab === 'facebook' && (
              <div className="p-3 space-y-3 bg-[#F0F2F5] min-h-full">
                <form
                  onSubmit={handlePublishPost}
                  className="bg-white rounded-2xl p-3 border border-stone-200 shadow-xs space-y-2"
                >
                  <div className="flex items-center gap-2">
                    <div className="w-9 h-9 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
                      {selfImage ? (
                        <img
                          src={selfImage}
                          alt={selfName}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <AvatarPreviewCanvas
                          avatar={selfAvatar}
                          pose="idle"
                          direction="SE"
                          size={36}
                          animate={false}
                          showPedestal={false}
                        />
                      )}
                    </div>
                    <input
                      type="text"
                      maxLength={300}
                      value={fbDraft}
                      onChange={(e) => setFbDraft(e.target.value)}
                      placeholder={`بم تفكر يا ${selfName}؟`}
                      className="flex-1 min-w-0 px-3 py-2 text-xs bg-[#F0F2F5] rounded-full border border-stone-200 focus:outline-none focus:bg-white focus:ring-2 focus:ring-[#1877F2]"
                    />
                  </div>
                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={!fbDraft.trim()}
                      className="px-4 py-1.5 rounded-xl bg-[#1877F2] hover:bg-[#166FE5] disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer"
                    >
                      نشر على فيسبوك
                    </button>
                  </div>
                </form>

                {fbPosts.length === 0 ? (
                  <div className="bg-white rounded-2xl p-6 text-center text-xs text-stone-500 border border-stone-200">
                    لا توجد منشورات بعد — كن أول من ينشر بوست لأصدقائك في المدينة!
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    {fbPosts.map((post) => {
                      const liked = post.likes.includes(selfId);
                      const cDraft = commentDrafts[post.id] || '';
                      return (
                        <div
                          key={post.id}
                          className="bg-white rounded-2xl p-3 border border-stone-200 shadow-xs space-y-2"
                        >
                          <div className="flex items-center gap-2">
                            <div className="w-9 h-9 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
                              {post.authorImage ? (
                                <img
                                  src={post.authorImage}
                                  alt={post.authorName}
                                  className="w-full h-full object-cover"
                                />
                              ) : (
                                <AvatarPreviewCanvas
                                  avatar={post.authorAvatar}
                                  pose="idle"
                                  direction="SE"
                                  size={36}
                                  animate={false}
                                  showPedestal={false}
                                />
                              )}
                            </div>
                            <div className="min-w-0">
                              <div className="text-xs font-extrabold text-stone-900 flex items-center gap-1.5">
                                <span className="truncate">{post.authorName}</span>
                                {post.authorRole === 'admin' && (
                                  <span className="px-1.5 py-0.2 rounded bg-[#6D101B] text-[#F8DF95] text-[9px]">
                                    أدمن
                                  </span>
                                )}
                              </div>
                              <div className="text-[10px] text-stone-400">
                                {formatTime(post.createdAt)}
                              </div>
                            </div>
                          </div>

                          <p className="text-xs text-stone-800 leading-relaxed break-words">
                            {post.text}
                          </p>

                          <div className="pt-1.5 border-t border-stone-100 flex items-center justify-between text-[11px]">
                            <button
                              type="button"
                              onClick={() => onToggleFbLike(post.id)}
                              className={`px-2.5 py-1 rounded-lg flex items-center gap-1 font-bold cursor-pointer transition-colors ${
                                liked
                                  ? 'bg-blue-50 text-[#1877F2]'
                                  : 'text-stone-600 hover:bg-stone-100'
                              }`}
                            >
                              <ThumbsUp className="w-3.5 h-3.5" />
                              <span>أعجبني ({post.likes.length})</span>
                            </button>
                            <span className="text-stone-500 font-bold">
                              {post.comments.length} تعليق
                            </span>
                          </div>

                          {post.comments.length > 0 && (
                            <div className="space-y-1 pt-1 border-t border-stone-100">
                              {post.comments.slice(-4).map((cm) => (
                                <div
                                  key={cm.id}
                                  className="px-2.5 py-1.5 rounded-xl bg-[#F0F2F5] text-[11px]"
                                >
                                  <span className="font-extrabold text-stone-900">
                                    {cm.authorName}:{' '}
                                  </span>
                                  <span className="text-stone-700 break-words">{cm.text}</span>
                                </div>
                              ))}
                            </div>
                          )}

                          <form
                            onSubmit={(e) => {
                              e.preventDefault();
                              if (!cDraft.trim()) return;
                              onCommentFbPost(post.id, cDraft.trim());
                              setCommentDrafts((prev) => ({ ...prev, [post.id]: '' }));
                            }}
                            className="flex items-center gap-1.5"
                          >
                            <input
                              type="text"
                              maxLength={180}
                              value={cDraft}
                              onChange={(e) =>
                                setCommentDrafts((prev) => ({
                                  ...prev,
                                  [post.id]: e.target.value,
                                }))
                              }
                              placeholder="اكتب تعليقاً..."
                              className="flex-1 min-w-0 px-2.5 py-1 text-[11px] bg-[#F0F2F5] rounded-full border border-stone-200 focus:outline-none focus:bg-white"
                            />
                            <button
                              type="submit"
                              className="px-2.5 py-1 rounded-full bg-[#1877F2] text-white text-[10px] font-bold cursor-pointer"
                            >
                              رد
                            </button>
                          </form>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

          </div>

          {/* Bottom Phone App Dock (WhatsApp | Facebook) */}
          <div className="bg-white border-t border-stone-200 px-2 py-1.5 grid grid-cols-2 gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setTab('whatsapp');
                onRefreshOnline();
              }}
              className={`py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'whatsapp'
                  ? 'bg-[#25D366] text-white shadow-xs'
                  : 'bg-emerald-50 text-emerald-800 hover:bg-emerald-100'
              }`}
            >
              <MessageCircle className="w-3.5 h-3.5" />
              <span>واتساب</span>
            </button>

            <button
              type="button"
              onClick={() => setTab('facebook')}
              className={`py-2 rounded-xl text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                tab === 'facebook'
                  ? 'bg-[#1877F2] text-white shadow-xs'
                  : 'bg-blue-50 text-blue-800 hover:bg-blue-100'
              }`}
            >
              <ThumbsUp className="w-3.5 h-3.5" />
              <span>فيسبوك</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
