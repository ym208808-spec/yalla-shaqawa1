import { useEffect, useState } from 'react';
import {
  MapPin,
  Navigation,
  Search,
  Sparkles,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { MOOD_CATALOG } from '../data/achievements';
import { ROOMS } from '../data/rooms';
import type { FriendSearchResult, RoomId } from '../types/game';
import {
  addFriendById,
  fetchFriendsList,
  removeFriendById,
  searchFriendsByQuery,
} from '../utils/authApi';
import { AvatarPreviewCanvas } from './AvatarPreviewCanvas';

interface FriendsModalProps {
  selfId: string;
  onTeleportToRoom: (roomId: RoomId, friendName: string) => void;
  onViewFriendProfile: (friend: FriendSearchResult) => void;
  onFriendsChanged?: (friendIds: string[]) => void;
  onClose: () => void;
}

export function FriendsModal({
  selfId,
  onTeleportToRoom,
  onViewFriendProfile,
  onFriendsChanged,
  onClose,
}: FriendsModalProps) {
  const [tab, setTab] = useState<'search' | 'friends'>('friends');
  const [query, setQuery] = useState('');
  const [loading, setLoading] = useState(false);
  const [searchResults, setSearchResults] = useState<FriendSearchResult[]>([]);
  const [friendsList, setFriendsList] = useState<FriendSearchResult[]>([]);

  const loadFriends = async () => {
    setLoading(true);
    try {
      const res = await fetchFriendsList();
      if (res.ok && res.friends) {
        setFriendsList(res.friends);
        onFriendsChanged?.(res.friends.map((f) => f.playerId));
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadFriends();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    const clean = query.trim();
    if (!clean) return;
    setTab('search');
    setLoading(true);
    try {
      const res = await searchFriendsByQuery(clean);
      if (res.ok && res.results) {
        setSearchResults(res.results.filter((r) => r.playerId !== selfId));
      }
    } finally {
      setLoading(false);
    }
  };

  const handleToggleFriend = async (item: FriendSearchResult) => {
    if (item.isFriend) {
      const res = await removeFriendById(item.playerId);
      if (res.ok) {
        setSearchResults((prev) =>
          prev.map((r) =>
            r.playerId === item.playerId ? { ...r, isFriend: false } : r
          )
        );
        setFriendsList((prev) => prev.filter((f) => f.playerId !== item.playerId));
        if (res.friends) onFriendsChanged?.(res.friends);
      }
    } else {
      const res = await addFriendById(item.playerId);
      if (res.ok) {
        const updated = { ...item, isFriend: true };
        setSearchResults((prev) =>
          prev.map((r) => (r.playerId === item.playerId ? updated : r))
        );
        setFriendsList((prev) =>
          prev.some((f) => f.playerId === item.playerId) ? prev : [...prev, updated]
        );
        if (res.friends) onFriendsChanged?.(res.friends);
      }
    }
  };

  const activeList = tab === 'friends' ? friendsList : searchResults;

  return (
    <div className="fixed inset-0 z-50 bg-black/75 backdrop-blur-xs flex items-center justify-center p-3 sm:p-4">
      <div className="w-full max-w-lg bg-stone-50 text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden flex flex-col max-h-[88vh]">
        {/* Header */}
        <div
          className="px-5 py-4 text-white flex items-center justify-between gap-3 shrink-0"
          style={{
            background: 'linear-gradient(135deg, #0369A1 0%, #0F172A 100%)',
          }}
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-white/15 border border-sky-300/40 flex items-center justify-center">
              <Search className="w-5 h-5 text-sky-200" />
            </div>
            <div>
              <h2 className="text-base font-extrabold">الأصدقاء والبحث</h2>
              <p className="text-[11px] text-sky-100/85">
                ابحث بالاسم أو الـ ID، أضف أصدقاءك، وانتقل لمكانهم فوراً!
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

        {/* Search Bar + Tabs */}
        <div className="p-4 bg-white border-b border-stone-200 space-y-3 shrink-0">
          <form onSubmit={handleSearch} className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search className="w-4 h-4 text-stone-400 absolute right-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="ابحث عن صديق بالاسم أو برقم ID..."
                className="w-full pr-9 pl-3 py-2 text-xs font-bold bg-stone-50 border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>
            <button
              type="submit"
              disabled={!query.trim() || loading}
              className="px-4 py-2 rounded-xl bg-sky-600 hover:bg-sky-700 disabled:opacity-50 text-white text-xs font-extrabold cursor-pointer shrink-0"
            >
              بحث
            </button>
          </form>

          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => {
                setTab('friends');
                void loadFriends();
              }}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'friends'
                  ? 'bg-sky-600 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Users className="w-3.5 h-3.5" />
              <span>قائمة أصدقائي ({friendsList.length})</span>
            </button>
            <button
              type="button"
              onClick={() => setTab('search')}
              className={`py-2 rounded-xl text-xs font-extrabold flex items-center justify-center gap-1.5 cursor-pointer ${
                tab === 'search'
                  ? 'bg-sky-600 text-white'
                  : 'bg-stone-100 text-stone-700 hover:bg-stone-200'
              }`}
            >
              <Search className="w-3.5 h-3.5" />
              <span>نتائج البحث ({searchResults.length})</span>
            </button>
          </div>
        </div>

        {/* List */}
        <div className="p-4 overflow-y-auto space-y-2.5 flex-1">
          {loading ? (
            <div className="py-10 text-center text-xs font-bold text-stone-500">
              جاري التحميل...
            </div>
          ) : activeList.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Users className="w-8 h-8 mx-auto text-stone-300" />
              <p className="text-xs font-bold text-stone-600">
                {tab === 'friends'
                  ? 'قائمة أصدقائك فارغة حالياً — ابحث عن أي لاعب بالأعلى لإضافته.'
                  : 'لا توجد نتائج مطابقة — جرّب البحث بالاسم أو برقم الـ ID.'}
              </p>
            </div>
          ) : (
            activeList.map((f) => {
              const moodDef =
                f.mood && f.mood !== 'none'
                  ? MOOD_CATALOG.find((m) => m.id === f.mood)
                  : undefined;
              const roomName = f.roomId ? ROOMS[f.roomId]?.name : undefined;
              return (
                <div
                  key={f.playerId}
                  className="p-3 rounded-2xl bg-white border border-stone-200 shadow-xs space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="relative w-12 h-12 rounded-full bg-stone-100 border border-stone-200 overflow-hidden flex items-center justify-center shrink-0">
                        {f.profileImage ? (
                          <img
                            src={f.profileImage}
                            alt={f.name}
                            className="w-full h-full object-cover"
                          />
                        ) : (
                          <AvatarPreviewCanvas
                            avatar={f.avatar}
                            pose="idle"
                            direction="SE"
                            size={48}
                            animate={false}
                            showPedestal={false}
                          />
                        )}
                        <span
                          className={`absolute bottom-0 right-0 w-3 h-3 rounded-full border-2 border-white ${
                            f.online ? 'bg-emerald-500' : 'bg-stone-400'
                          }`}
                        />
                      </div>

                      <div className="min-w-0">
                        <div className="text-xs font-extrabold text-stone-900 flex items-center gap-1.5 flex-wrap">
                          <span className="truncate">{f.name}</span>
                          <span className="px-1.5 py-0.2 rounded bg-amber-50 text-amber-800 border border-amber-200 text-[10px] inline-flex items-center gap-0.5 tabular-nums">
                            <Sparkles className="w-2.5 h-2.5" />
                            Lv.{f.level}
                          </span>
                          {moodDef && (
                            <span className="text-[10px] px-1.5 py-0.2 rounded bg-sky-50 text-sky-800 border border-sky-200">
                              {moodDef.emoji} {moodDef.label}
                            </span>
                          )}
                        </div>
                        <div className="text-[10px] text-stone-500 tabular-nums mt-0.5">
                          ID: {f.playerId} ·{' '}
                          {f.online
                            ? `متصل في: ${roomName || 'المدينة'}`
                            : 'غير متصل حالياً'}
                        </div>
                        {f.bio && (
                          <p className="text-[11px] text-stone-600 truncate mt-0.5">
                            {f.bio}
                          </p>
                        )}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={() => void handleToggleFriend(f)}
                      className={`px-2.5 py-1.5 rounded-xl text-[11px] font-extrabold flex items-center gap-1 cursor-pointer shrink-0 ${
                        f.isFriend
                          ? 'bg-stone-100 hover:bg-rose-50 text-stone-700 hover:text-rose-700 border border-stone-200'
                          : 'bg-emerald-600 hover:bg-emerald-700 text-white'
                      }`}
                    >
                      {f.isFriend ? (
                        <>
                          <UserMinus className="w-3.5 h-3.5" />
                          <span>إزالة</span>
                        </>
                      ) : (
                        <>
                          <UserPlus className="w-3.5 h-3.5" />
                          <span>إضافة صديق</span>
                        </>
                      )}
                    </button>
                  </div>

                  <div className="flex items-center gap-2 pt-1 border-t border-stone-100">
                    <button
                      type="button"
                      onClick={() => {
                        onClose();
                        onViewFriendProfile(f);
                      }}
                      className="flex-1 py-1.5 px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-stone-800 text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <UserCheck className="w-3.5 h-3.5 text-sky-600" />
                      <span>عرض البروفايل</span>
                    </button>

                    {f.online && f.roomId && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onTeleportToRoom(f.roomId!, f.name);
                        }}
                        className="flex-1 py-1.5 px-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-[11px] font-extrabold flex items-center justify-center gap-1 cursor-pointer shadow-xs"
                      >
                        <Navigation className="w-3.5 h-3.5" />
                        <span>اذهب لمكانه فوراً</span>
                      </button>
                    )}

                    {!f.online && (
                      <span className="flex-1 py-1.5 px-2.5 rounded-xl bg-stone-50 text-stone-400 text-[10px] font-bold flex items-center justify-center gap-1 border border-stone-200">
                        <MapPin className="w-3 h-3" />
                        <span>أوفلاين</span>
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
