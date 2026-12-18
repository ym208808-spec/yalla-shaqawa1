import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  DoorOpen,
  Droplets,
  Fish,
  Gift,
  Hand,
  Home,
  Laugh,
  Megaphone,
  Moon,
  Music,
  Palette,
  RotateCw,
  Shield,
  ShieldAlert,
  Smile,
  Sofa,
  Sparkles,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { AchievementsModal } from './components/AchievementsModal';
import { AdminPanelModal } from './components/AdminPanelModal';
import { AuthScreen } from './components/AuthScreen';
import { AvatarPreviewCanvas } from './components/AvatarPreviewCanvas';
import { BackpackModal } from './components/BackpackModal';
import { BottomDockBar } from './components/BottomDockBar';
import { EntryScreen } from './components/EntryScreen';
import { FriendsModal } from './components/FriendsModal';
import { FurnitureShopModal } from './components/FurnitureShopModal';
import { GiftModal } from './components/GiftModal';
import { InviteFriendsModal } from './components/InviteFriendsModal';
import { MiniGameModal } from './components/MiniGameModal';
import { NpcDialogModal } from './components/NpcDialogModal';
import { OfficerPanelModal } from './components/OfficerPanelModal';
import { PhoneModal } from './components/PhoneModal';
import { PlayerProfileModal } from './components/PlayerProfileModal';
import { SettingsModal } from './components/SettingsModal';
import { ShopModal } from './components/ShopModal';
import { SplashLoadingScreen } from './components/SplashLoadingScreen';
import { WardrobeModal } from './components/WardrobeModal';
import {
  ACHIEVEMENTS_CATALOG,
  FISHING_RODS,
  FISH_SPECIES,
  GIFT_CATALOG,
  MOOD_CATALOG,
  countsFromFishEntries,
  getLevelInfo,
  pruneExpiredFishEntries,
} from './data/achievements';
import { SHOP_CATALOG, isItemAllowedForGender } from './data/catalog';
import { ROOMS } from './data/rooms';
import { findPath, getDirection, gridToScreen, isTileWalkable, screenToGrid } from './game/isoMath';
import { renderIsometricScene } from './game/renderer';
import { useMultiplayerSocket } from './hooks/useMultiplayerSocket';
import type {
  AdminAnnouncement,
  ApartmentTheme,
  AuthSessionInfo,
  AvatarAppearance,
  AvatarPose,
  CaughtFishEntry,
  ChatBubble,
  Direction,
  FishingRodId,
  FurniturePlacement,
  PhoneDirectMessage,
  PhoneFbPost,
  PhoneOnlineFriend,
  PlayerMood,
  PlayerState,
  ReceivedGiftEntry,
  RoomId,
  RoomNpc,
  RoomProp,
  SaveProfile,
  ShopItem,
} from './types/game';
import {
  fetchCurrentSession,
  fetchModerationDashboard,
  jailPlayerById,
  linkPartnerByQuery,
  logoutAccount,
  registerAccount,
  saveServerProfile,
  sendAdminAnnouncement,
  submitChatReport,
  unlinkPartner,
} from './utils/authApi';
import { sound } from './utils/sound';
import { createInitialProfile } from './utils/storage';

type GamePhase = 'LOADING' | 'AUTH' | 'CHARACTER_SETUP' | 'PLAYING';

type SeaFishingState =
  | { phase: 'idle' }
  | { phase: 'waiting'; waterX: number; waterY: number }
  | {
      phase: 'bite';
      waterX: number;
      waterY: number;
      pullsDone: number;
      pullsNeeded: number;
    };

function GemClusterSvg() {
  return (
    <svg viewBox="0 0 48 44" className="w-7 h-6 drop-shadow-sm shrink-0" aria-hidden="true">
      {/* Top Diamond */}
      <polygon points="21,3 31,11 26,22 15,21 12,11" fill="#38BDF8" stroke="#0C4A6E" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="21,3 26,11 21,21 15,11" fill="#BAE6FD" opacity="0.85" />
      {/* Right Diamond */}
      <polygon points="32,12 43,19 37,31 25,29 24,18" fill="#0EA5E9" stroke="#0C4A6E" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="32,12 38,19 32,29 26,19" fill="#E0F2FE" opacity="0.8" />
      {/* Bottom Left Diamond */}
      <polygon points="15,21 25,25 22,38 9,35 7,25" fill="#0284C7" stroke="#0C4A6E" strokeWidth="1.8" strokeLinejoin="round" />
      <polygon points="15,21 20,26 16,36 10,27" fill="#7DD3FC" opacity="0.8" />
    </svg>
  );
}

function GoldCoinStackSvg() {
  return (
    <svg viewBox="0 0 50 46" className="w-7 h-6 drop-shadow-sm shrink-0" aria-hidden="true">
      {/* Back Large Gold Coin */}
      <circle cx="21" cy="20" r="15.5" fill="#FACC15" stroke="#92400E" strokeWidth="2" />
      <circle cx="21" cy="20" r="11.5" fill="#FDE047" stroke="#D97706" strokeWidth="1.4" />
      <path d="M16 14 V26 H26 V22 H19 V14 Z" fill="#D97706" opacity="0.55" />
      {/* Right Medium Gold Coin */}
      <circle cx="34" cy="24" r="11.5" fill="#FBBF24" stroke="#92400E" strokeWidth="2" />
      <circle cx="34" cy="24" r="8.2" fill="#FEF08A" stroke="#D97706" strokeWidth="1.2" />
      <path d="M31 19 V29 H37 V26 H33.5 V19 Z" fill="#D97706" opacity="0.55" />
      {/* Bottom Small Gold Coin */}
      <circle cx="23" cy="34" r="8.5" fill="#FACC15" stroke="#92400E" strokeWidth="1.8" />
      <circle cx="23" cy="34" r="5.8" fill="#FEF08A" stroke="#D97706" strokeWidth="1.1" />
    </svg>
  );
}

function resizePersonaImage(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('read_failed'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('decode_failed'));
      img.onload = () => {
        const size = 160;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('no_ctx'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.8));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

export default function App() {
  const [profile, setProfile] = useState<SaveProfile>(() => createInitialProfile(''));
  const [accountEmail, setAccountEmail] = useState<string>('');
  const [pendingSignup, setPendingSignup] = useState<{
    email: string;
    password: string;
  } | null>(null);
  const initialRoomFromUrl = useMemo<RoomId>(() => {
    if (typeof window === 'undefined') return 'boulevard';
    const param = new URLSearchParams(window.location.search).get('room') as RoomId | null;
    return param && ROOMS[param] ? param : 'boulevard';
  }, []);

  const [phase, setPhase] = useState<GamePhase>('LOADING');
  const [roomId, setRoomId] = useState<RoomId>(initialRoomFromUrl);
  const bootSessionRef = useRef<{ done: boolean; session: AuthSessionInfo | null }>({
    done: false,
    session: null,
  });
  const skipNextServerSyncRef = useRef(false);

  const [resetToken, setResetToken] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    return new URLSearchParams(window.location.search).get('resetToken');
  });

  // Modals & drawers
  const [showShop, setShowShop] = useState(false);
  const [showFurnitureShop, setShowFurnitureShop] = useState(false);
  const [showWardrobe, setShowWardrobe] = useState(false);
  const [showPosesMenu, setShowPosesMenu] = useState(false);
  const [showMoodMenu, setShowMoodMenu] = useState(false);
  const [showGiftModal, setShowGiftModal] = useState(false);
  const [showFriendsModal, setShowFriendsModal] = useState(false);
  const [showPhoneModal, setShowPhoneModal] = useState(false);
  const showPhoneModalRef = useRef(false);
  showPhoneModalRef.current = showPhoneModal;
  const [phoneOnlineFriends, setPhoneOnlineFriends] = useState<PhoneOnlineFriend[]>([]);
  const [phoneDmMessages, setPhoneDmMessages] = useState<PhoneDirectMessage[]>([]);
  const [phoneFbPosts, setPhoneFbPosts] = useState<PhoneFbPost[]>([]);
  const [phoneBlockedIds, setPhoneBlockedIds] = useState<string[]>([]);
  const [incomingGiftBanner, setIncomingGiftBanner] = useState<ReceivedGiftEntry | null>(null);
  const [incomingHouseInvite, setIncomingHouseInvite] = useState<{
    fromId: string;
    fromName: string;
  } | null>(null);
  const [showHouseInviteDrawer, setShowHouseInviteDrawer] = useState(false);
  const [showInviteModal, setShowInviteModal] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showOfficerPanel, setShowOfficerPanel] = useState(false);
  const [showAchievements, setShowAchievements] = useState(false);
  const [showBackpack, setShowBackpack] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const [showCurrencySoonModal, setShowCurrencySoonModal] = useState(false);
  const [cameraZoom, setCameraZoom] = useState(0.94);
  const [showAnnounceComposer, setShowAnnounceComposer] = useState(false);
  const [announceText, setAnnounceText] = useState('');
  const [announceSenderName, setAnnounceSenderName] = useState('');
  const [announceSenderImage, setAnnounceSenderImage] = useState<string | undefined>(undefined);
  const [activeAnnouncement, setActiveAnnouncement] = useState<AdminAnnouncement | null>(null);
  const [announcementOpen, setAnnouncementOpen] = useState(false);
  const [pendingReportsCount, setPendingReportsCount] = useState(0);
  const [localPose, setLocalPose] = useState<AvatarPose>('idle');
  const [activeNpc, setActiveNpc] = useState<RoomNpc | null>(null);
  const [activeProfilePlayer, setActiveProfilePlayer] = useState<PlayerState | null>(null);
  const [activeMiniGame, setActiveMiniGame] = useState<'barista' | 'fishing' | null>(null);
  const [seaFishing, setSeaFishing] = useState<SeaFishingState>({ phase: 'idle' });
  const [muted, setMuted] = useState(false);
  const [jukeboxOn, setJukeboxOn] = useState(false);
  const [toast, setToast] = useState<string | null>(null);
  const [nearbyEntranceId, setNearbyEntranceId] = useState<string | null>(null);

  // Decorate apartment mode & colors
  const [decorateMode, setDecorateMode] = useState(false);
  const [selectedFurnItemId, setSelectedFurnItemId] = useState<string | null>(null);
  const [showHouseThemePicker, setShowHouseThemePicker] = useState(false);

  // Chat input
  const [chatText, setChatText] = useState('');

  // Live room players state in ref for 60fps canvas + count state for HUD
  const localPlayerRef = useRef<PlayerState>({
    id: profile.playerId,
    name: profile.name || 'زائر',
    roomId: 'boulevard',
    x: ROOMS.boulevard.spawnX,
    y: ROOMS.boulevard.spawnY,
    direction: 'SE',
    pose: 'idle',
    avatar: profile.avatar,
    level: profile.level || 1,
    holdingRod: profile.equippedRod || 'none',
    profileImage: profile.profileImage,
    profileColor: profile.profileColor,
    bio: profile.bio,
  });
  const remotePlayersRef = useRef<Map<string, PlayerState>>(new Map());
  const pathQueueRef = useRef<{ x: number; y: number }[]>([]);
  const nearbyEntranceIdRef = useRef<string | null>(null);
  const pendingInteractionRef = useRef<
    | { kind: 'portal'; targetRoom: RoomId }
    | { kind: 'seat'; seatId: string; direction: Direction }
    | { kind: 'npc'; npc: RoomNpc }
    | { kind: 'minigame'; game: 'barista' | 'fishing' }
    | { kind: 'sea_fish'; waterX: number; waterY: number }
    | { kind: 'shop' }
    | { kind: 'jukebox' }
    | null
  >(null);
  const fishingTimerRef = useRef<number | null>(null);
  const announceFileInputRef = useRef<HTMLInputElement | null>(null);

  const [remotePlayersList, setRemotePlayersList] = useState<PlayerState[]>([]);

  // Camera & canvas refs
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const cameraRef = useRef({ x: 0, y: 180, zoom: 0.94 });
  const dragRef = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    camStartX: number;
    camStartY: number;
  }>({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    camStartX: 0,
    camStartY: 0,
  });
  const hoverTileRef = useRef<{ x: number; y: number } | null>(null);
  const bubblesRef = useRef<ChatBubble[]>([]);

  // Check existing server session while splash cover loads
  useEffect(() => {
    let cancelled = false;
    fetchCurrentSession()
      .then((session) => {
        if (cancelled) return;
        bootSessionRef.current = { done: true, session };
      })
      .catch(() => {
        if (!cancelled) {
          bootSessionRef.current = { done: true, session: null };
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Persist profile changes to server database whenever playing
  useEffect(() => {
    if (phase !== 'PLAYING' || !accountEmail) return;
    if (skipNextServerSyncRef.current) {
      skipNextServerSyncRef.current = false;
      return;
    }
    const timer = setTimeout(() => {
      void saveServerProfile({
        avatar: profile.avatar,
        sanil: profile.sanil,
        gems: profile.gems,
        xp: profile.xp,
        achievements: profile.achievements,
        claimedAchievements: profile.claimedAchievements,
        ownedRods: profile.ownedRods,
        equippedRod: profile.equippedRod,
        fishInventory: profile.fishInventory,
        caughtFishEntries: profile.caughtFishEntries,
        fishCaughtTotal: profile.fishCaughtTotal,
        mood: profile.mood,
        language: profile.language,
        apartmentTheme: profile.apartmentTheme,
        announcementPersona: profile.announcementPersona,
        profileImage: profile.profileImage === undefined ? null : profile.profileImage,
        profileColor: profile.profileColor,
        bio: profile.bio,
        ownedItems: profile.ownedItems,
        furnitureInventory: profile.furnitureInventory,
        apartmentLayout: profile.apartmentLayout,
        dailyBonusLastClaimed: profile.dailyBonusLastClaimed,
        questsCompleted: profile.questsCompleted,
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [profile, phase, accountEmail]);

  // Toast helper
  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  const updateZoom = useCallback((nextZoom: number) => {
    const clamped = Math.max(0.55, Math.min(1.45, Number(nextZoom.toFixed(2))));
    cameraRef.current.zoom = clamped;
    setCameraZoom(clamped);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    if (!activeAnnouncement) {
      setAnnouncementOpen(false);
      return;
    }
    setAnnouncementOpen(true);
    const t = setTimeout(() => {
      setActiveAnnouncement(null);
      setAnnouncementOpen(false);
    }, 15000);
    return () => clearTimeout(t);
  }, [activeAnnouncement]);

  useEffect(() => {
    return () => {
      if (fishingTimerRef.current !== null) {
        clearTimeout(fishingTimerRef.current);
      }
    };
  }, []);

  // Automatically remove fish that exceeded 1 hour lifetime inside the Fish Chest
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const interval = window.setInterval(() => {
      const now = Date.now();
      setProfile((prev) => {
        const current = prev.caughtFishEntries || [];
        if (current.length === 0) return prev;
        const alive = pruneExpiredFishEntries(current, now);
        if (alive.length === current.length) return prev;
        return {
          ...prev,
          caughtFishEntries: alive,
          fishInventory: countsFromFishEntries(alive),
        };
      });
    }, 15000);
    return () => window.clearInterval(interval);
  }, [phase]);

  const currentRoom = ROOMS[roomId];

  // Convert apartment layout into RoomProp[]
  const apartmentProps: RoomProp[] = useMemo(() => {
    if (roomId !== 'apartment') return [];
    return profile.apartmentLayout
      .map((pl) => {
        const item = SHOP_CATALOG.find((c) => c.id === pl.itemId);
        if (!item || !item.propType) return null;
        return {
          id: pl.instanceId,
          type: item.propType,
          x: pl.x,
          y: pl.y,
          rotation: pl.rotation,
          walkable: item.walkable,
          sittable: item.sittable,
          seatDirection: 'SE',
          label: item.name,
        } satisfies RoomProp;
      })
      .filter(Boolean) as RoomProp[];
  }, [roomId, profile.apartmentLayout]);

  const refreshPendingReports = useCallback(async (role: SaveProfile['role']) => {
    if (role !== 'admin' && role !== 'officer') {
      setPendingReportsCount(0);
      return;
    }
    const res = await fetchModerationDashboard(role === 'admin' ? 'admin' : 'officer');
    if (res.ok && res.reports) {
      setPendingReportsCount(res.reports.filter((r) => r.status === 'pending').length);
    }
  }, []);

  const forceEnterRoom = useCallback((target: RoomId) => {
    const dest = ROOMS[target];
    if (fishingTimerRef.current !== null) {
      clearTimeout(fishingTimerRef.current);
      fishingTimerRef.current = null;
    }
    setSeaFishing({ phase: 'idle' });
    pathQueueRef.current = [];
    pendingInteractionRef.current = null;
    nearbyEntranceIdRef.current = null;
    setNearbyEntranceId(null);
    setDecorateMode(false);
    setSelectedFurnItemId(null);
    setShowHouseThemePicker(false);
    setShowHouseInviteDrawer(false);

    localPlayerRef.current = {
      ...localPlayerRef.current,
      roomId: target,
      x: dest.spawnX,
      y: dest.spawnY,
      pose: 'idle',
      direction: 'SE',
    };
    const screen = gridToScreen(dest.spawnX, dest.spawnY);
    cameraRef.current.x = screen.x;
    cameraRef.current.y = screen.y - 30;
    setRoomId(target);
  }, []);

  // WebSocket multiplayer sync
  const { connected, sendMessage } = useMultiplayerSocket({
    active: phase === 'PLAYING',
    playerId: profile.playerId,
    playerName: profile.name,
    avatar: profile.avatar,
    level: profile.level,
    holdingRod: profile.equippedRod,
    mood: profile.mood,
    profileImage: profile.profileImage,
    profileColor: profile.profileColor,
    bio: profile.bio,
    roomId,
    apartmentLayout: profile.apartmentLayout,
    onRoomPlayersSync: (players, serverRoomId) => {
      if (serverRoomId && serverRoomId !== roomId) {
        forceEnterRoom(serverRoomId);
      }
      const next = new Map<string, PlayerState>();
      for (const p of players) {
        if (p.id !== profile.playerId) {
          next.set(p.id, p);
        }
      }
      remotePlayersRef.current = next;
      const list = Array.from(next.values());
      setRemotePlayersList(list);
    },
    onRemotePlayerJoined: (player) => {
      if (player.id === profile.playerId) return;
      remotePlayersRef.current.set(player.id, player);
      const list = Array.from(remotePlayersRef.current.values());
      setRemotePlayersList(list);
      showToast(`انضم ${player.name} إلى الغرفة`);
    },
    onRemotePlayerMoved: (pid, x, y, direction) => {
      const p = remotePlayersRef.current.get(pid);
      if (p) {
        p.targetX = x;
        p.targetY = y;
        p.direction = direction;
        p.pose = 'walk';
      }
    },
    onRemotePlayerPosed: (pid, pose, direction, seatId, emote, emoteUntil) => {
      const p = remotePlayersRef.current.get(pid);
      if (p) {
        p.pose = pose;
        if (direction) p.direction = direction;
        p.seatId = seatId;
        p.emote = emote;
        p.emoteUntil = emoteUntil;
      }
    },
    onRemotePlayerUpdated: ({
      playerId: pid,
      avatar,
      name,
      role,
      level,
      holdingRod,
      mood,
      profileImage,
      profileColor,
      bio,
      partnerId,
      partnerName,
      partnerImage,
      partnerAvatar,
    }) => {
      const p = remotePlayersRef.current.get(pid);
      if (p) {
        p.avatar = avatar;
        p.name = name;
        if (role !== undefined) p.role = role;
        if (level !== undefined) p.level = level;
        if (holdingRod !== undefined) p.holdingRod = holdingRod;
        if (mood !== undefined) p.mood = mood;
        if (profileImage !== undefined) p.profileImage = profileImage;
        if (profileColor !== undefined) p.profileColor = profileColor;
        if (bio !== undefined) p.bio = bio;
        p.partnerId = partnerId;
        p.partnerName = partnerName;
        p.partnerImage = partnerImage;
        p.partnerAvatar = partnerAvatar;
        setRemotePlayersList(Array.from(remotePlayersRef.current.values()));
      }
    },
    onRemotePlayerMood: (pid, nextMood) => {
      const p = remotePlayersRef.current.get(pid);
      if (p) {
        p.mood = nextMood;
        setRemotePlayersList(Array.from(remotePlayersRef.current.values()));
      }
    },
    onRemotePlayerLeft: (pid) => {
      const leftPlayer = remotePlayersRef.current.get(pid);
      if (remotePlayersRef.current.delete(pid)) {
        const list = Array.from(remotePlayersRef.current.values());
        setRemotePlayersList(list);
        if (leftPlayer) {
          showToast(`غادر ${leftPlayer.name} الغرفة`);
        }
      }
    },
    onChatMessage: (msg, historyReset) => {
      if (historyReset) {
        bubblesRef.current = historyReset;
        return;
      }
      if (!msg.text) return;
      const existingIdx = bubblesRef.current.findIndex(
        (b) => b.id === msg.id || (msg.clientMsgId && b.id === msg.clientMsgId)
      );
      let next: ChatBubble[];
      if (existingIdx !== -1) {
        next = bubblesRef.current.map((b, i) => (i === existingIdx ? msg : b));
      } else {
        next = [...bubblesRef.current, msg].slice(-40);
      }
      bubblesRef.current = next;
    },
    onPlayerJailed: (reason, bannedUntil) => {
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({
        ...prev,
        inPrison: true,
        banReason: reason,
        bannedUntil,
      }));
      localPlayerRef.current.inPrison = true;
      setShowShop(false);
      forceEnterRoom('prison');
      showToast(`تم حظرك وإرسالك إلى السجن: ${reason}`);
    },
    onPlayerUnjailed: () => {
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({
        ...prev,
        inPrison: false,
        banReason: undefined,
        bannedUntil: undefined,
      }));
      localPlayerRef.current.inPrison = false;
      showToast('تم فك الحظر عنك! يمكنك الآن الخروج من السجن عبر الخريطة.');
    },
    onAdminReport: (report) => {
      setPendingReportsCount((c) => c + 1);
      showToast(`بلاغ شات جديد على ${report.reportedPlayerName}`);
    },
    onAdminAnnouncement: (announcement) => {
      sound.playPop();
      setActiveAnnouncement(announcement);
    },
    onRoleUpdated: (newRole) => {
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({
        ...prev,
        role: newRole,
        ...(newRole === 'admin'
          ? { inPrison: false, banReason: undefined, bannedUntil: undefined }
          : {}),
      }));
      localPlayerRef.current.role = newRole;
      if (newRole === 'admin') {
        localPlayerRef.current.inPrison = false;
      }
      void refreshPendingReports(newRole);
      showToast(
        newRole === 'admin'
          ? 'تمت ترقيتك إلى أدمن! أصبحت لديك جميع مميزات الأدمن.'
          : newRole === 'officer'
            ? 'تم تعيينك كضابط في المدينة!'
            : 'تم تحديث صلاحيات حسابك.'
      );
    },
    onRoomDenied: (message, forcedRoomId) => {
      showToast(message);
      forceEnterRoom(forcedRoomId);
    },
    onPhoneState: (posts, onlineFriends, dmMessages, blockedIds) => {
      setPhoneFbPosts(posts);
      setPhoneOnlineFriends(onlineFriends);
      if (dmMessages) {
        setPhoneDmMessages(dmMessages);
      }
      if (blockedIds) {
        setPhoneBlockedIds(blockedIds);
        skipNextServerSyncRef.current = true;
        setProfile((prev) => ({ ...prev, blockedIds }));
      }
    },
    onPhoneOnlineList: (onlineFriends) => {
      setPhoneOnlineFriends(onlineFriends);
    },
    onPhoneDmMessage: (dm) => {
      setPhoneDmMessages((prev) => {
        const idx = prev.findIndex(
          (m) => m.id === dm.id || (dm.clientMsgId && m.id === dm.clientMsgId)
        );
        if (idx !== -1) {
          return prev.map((m, i) => (i === idx ? dm : m));
        }
        return [...prev, dm].slice(-100);
      });
      if (dm.fromId !== profile.playerId && !showPhoneModalRef.current) {
        showToast(`رسالة واتساب خاصة من ${dm.fromName}`);
      }
    },
    onPhoneDmError: (err) => {
      showToast(err);
    },
    onPhoneBlockedUpdated: (blockedIds) => {
      setPhoneBlockedIds(blockedIds);
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({ ...prev, blockedIds }));
    },
    onPhoneFbPosted: (post) => {
      setPhoneFbPosts((prev) => {
        if (prev.some((p) => p.id === post.id)) return prev;
        return [post, ...prev].slice(0, 50);
      });
    },
    onPhoneFbUpdated: (post) => {
      setPhoneFbPosts((prev) => prev.map((p) => (p.id === post.id ? post : p)));
    },
    onGiftState: (sanil, giftInventory, receivedGifts, notice) => {
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({
        ...prev,
        sanil,
        giftInventory,
        receivedGifts,
      }));
      if (notice) showToast(notice);
    },
    onGiftReceived: (entry, receivedGifts) => {
      skipNextServerSyncRef.current = true;
      setProfile((prev) => ({ ...prev, receivedGifts }));
      setIncomingGiftBanner(entry);
      showToast(`وصلك هدية (${entry.giftName}) من ${entry.fromName} 🎁`);
    },
    onHouseInvited: (fromId, fromName) => {
      setIncomingHouseInvite({ fromId, fromName });
      showToast(`${fromName} يدعوك لزيارة بيته 🏡`);
    },
  });

  // Switch room helper
  const travelToRoom = useCallback(
    (target: RoomId) => {
      if (target === roomId) return;
      if (profile.inPrison && target !== 'prison') {
        sound.playError();
        showToast('أنت مسجون حالياً ولا يمكنك مغادرة السجن حتى فك الحظر من الأدمن.');
        return;
      }
      if (
        target === 'prison' &&
        !profile.inPrison &&
        profile.role !== 'admin'
      ) {
        sound.playError();
        showToast('أوضة السجن مخصصة للمسجونين والأدمن فقط.');
        return;
      }
      sound.playDoor();
      forceEnterRoom(target);
      showToast(`وصلت إلى ${ROOMS[target].name}`);
    },
    [roomId, profile.inPrison, profile.role, forceEnterRoom, showToast]
  );

  const enterPlayingWithSession = useCallback(
    (email: string, loadedProfile: SaveProfile) => {
      skipNextServerSyncRef.current = true;
      setAccountEmail(email);
      setProfile(loadedProfile);
      setPhoneBlockedIds(loadedProfile.blockedIds || []);
      setAnnounceSenderName(
        loadedProfile.announcementPersona?.name || loadedProfile.name
      );
      setAnnounceSenderImage(
        loadedProfile.announcementPersona?.image || loadedProfile.profileImage
      );
      let startRoomId: RoomId = initialRoomFromUrl;
      if (loadedProfile.inPrison) {
        startRoomId = 'prison';
      } else if (startRoomId === 'prison' && loadedProfile.role !== 'admin') {
        startRoomId = 'boulevard';
      }
      const startRoom = ROOMS[startRoomId];
      localPlayerRef.current = {
        ...localPlayerRef.current,
        id: loadedProfile.playerId,
        name: loadedProfile.name,
        role: loadedProfile.role,
        inPrison: loadedProfile.inPrison,
        level: loadedProfile.level || 1,
        holdingRod: loadedProfile.equippedRod || 'none',
        mood: loadedProfile.mood || 'none',
        roomId: startRoomId,
        avatar: loadedProfile.avatar,
        profileImage: loadedProfile.profileImage,
        profileColor: loadedProfile.profileColor,
        bio: loadedProfile.bio,
        partnerId: loadedProfile.partnerId,
        partnerName: loadedProfile.partnerName,
        partnerImage: loadedProfile.partnerImage,
        partnerAvatar: loadedProfile.partnerAvatar,
        x: startRoom.spawnX,
        y: startRoom.spawnY,
        pose: 'idle',
        direction: 'SE',
      };
      const screen = gridToScreen(startRoom.spawnX, startRoom.spawnY);
      cameraRef.current.x = screen.x;
      cameraRef.current.y = screen.y - 30;
      setRoomId(startRoomId);
      setPhase('PLAYING');
      void refreshPendingReports(loadedProfile.role);
    },
    [initialRoomFromUrl, refreshPendingReports]
  );

  const handleSplashComplete = useCallback(async () => {
    if (resetToken) {
      setPhase('AUTH');
      return;
    }
    let session = bootSessionRef.current.session;
    if (!bootSessionRef.current.done) {
      session = await fetchCurrentSession();
    }
    if (session) {
      enterPlayingWithSession(session.email, session.profile);
    } else {
      setPhase('AUTH');
    }
  }, [enterPlayingWithSession, resetToken]);

  // Register account & enter city from character setup
  const handleEnterCity = async (
    name: string,
    avatar: AvatarAppearance
  ): Promise<string | null> => {
    if (!pendingSignup) {
      setPhase('AUTH');
      return 'انتهت خطوة التسجيل، أدخل البريد الإلكتروني وكلمة المرور مجدداً.';
    }
    const res = await registerAccount({
      email: pendingSignup.email,
      password: pendingSignup.password,
      name,
      avatar,
    });
    if (!res.ok) {
      sound.playError();
      return res.error;
    }
    sound.playDoor();
    setPendingSignup(null);
    enterPlayingWithSession(res.session.email, res.session.profile);
    return null;
  };

  const handleLogout = useCallback(async () => {
    await logoutAccount();
    remotePlayersRef.current.clear();
    setRemotePlayersList([]);
    bubblesRef.current = [];
    setShowShop(false);
    setShowWardrobe(false);
    setShowPosesMenu(false);
    setShowMoodMenu(false);
    setShowGiftModal(false);
    setShowFriendsModal(false);
    setShowPhoneModal(false);
    setPhoneOnlineFriends([]);
    setPhoneDmMessages([]);
    setPhoneFbPosts([]);
    setPhoneBlockedIds([]);
    setIncomingGiftBanner(null);
    setIncomingHouseInvite(null);
    setShowHouseInviteDrawer(false);
    setShowInviteModal(false);
    setShowAdminPanel(false);
    setShowOfficerPanel(false);
    setShowAchievements(false);
    setShowBackpack(false);
    setShowSettings(false);
    setShowCurrencySoonModal(false);
    setSeaFishing({ phase: 'idle' });
    setPendingReportsCount(0);
    setActiveNpc(null);
    setActiveProfilePlayer(null);
    setActiveMiniGame(null);
    setAccountEmail('');
    setPendingSignup(null);
    setProfile(createInitialProfile(''));
    setPhase('AUTH');
  }, []);

  // XP, Level & Achievements engine
  const grantXpAndAchievement = useCallback(
    (xpDelta: number, achievementId?: string) => {
      let toastMessage: string | null = null;
      setProfile((prev) => {
        const alreadyUnlocked = achievementId
          ? prev.achievements.includes(achievementId)
          : true;
        const achDef =
          achievementId && !alreadyUnlocked
            ? ACHIEVEMENTS_CATALOG.find((a) => a.id === achievementId)
            : undefined;

        const gainedXp = xpDelta + (achDef ? achDef.xpReward : 0);
        if (gainedXp === 0 && !achDef) return prev;

        const prevLevel = prev.level || 1;
        const nextXp = (prev.xp || 0) + gainedXp;
        const nextLevel = getLevelInfo(nextXp).level;
        const nextAchievements = achDef
          ? Array.from(new Set([...prev.achievements, achDef.id]))
          : prev.achievements;

        localPlayerRef.current.level = nextLevel;
        if (nextLevel > prevLevel) {
          toastMessage = `مبروك! ارتفع مستواك إلى المستوى ${nextLevel} ⭐`;
          sendMessage({
            type: 'player:avatar',
            avatar: prev.avatar,
            name: prev.name,
            level: nextLevel,
            holdingRod: prev.equippedRod,
          });
        } else if (achDef) {
          toastMessage = `إنجاز جديد مكتمل: ${achDef.title} — افتح الإنجازات لاستلام الجائزة!`;
        }

        return {
          ...prev,
          xp: nextXp,
          level: nextLevel,
          achievements: nextAchievements,
        };
      });
      if (toastMessage) {
        setTimeout(() => showToast(toastMessage!), 120);
      }
    },
    [sendMessage, showToast]
  );

  const handleClaimAchievement = useCallback(
    (achId: string) => {
      const achDef = ACHIEVEMENTS_CATALOG.find((a) => a.id === achId);
      if (!achDef) return;
      const totalFish = profile.fishCaughtTotal || 0;
      const isUnlocked =
        profile.achievements.includes(achId) ||
        (achDef.targetCount !== undefined && totalFish >= achDef.targetCount);
      const alreadyClaimed = (profile.claimedAchievements || []).includes(achId);
      if (!isUnlocked || alreadyClaimed) return;

      sound.playCoin();
      setProfile((prev) => {
        const nextXp = (prev.xp || 0) + achDef.xpReward;
        const nextLevel = getLevelInfo(nextXp).level;
        localPlayerRef.current.level = nextLevel;
        return {
          ...prev,
          sanil: prev.sanil + achDef.coinReward,
          gems: (prev.gems || 0) + achDef.gemReward,
          xp: nextXp,
          level: nextLevel,
          achievements: Array.from(new Set([...prev.achievements, achId])),
          claimedAchievements: Array.from(
            new Set([...(prev.claimedAchievements || []), achId])
          ),
        };
      });
      showToast(
        `تم استلام جائزة "${achDef.title}": +${achDef.gemReward} جوهرة و +${achDef.coinReward} كوينز!`
      );
    },
    [profile.achievements, profile.claimedAchievements, profile.fishCaughtTotal, showToast]
  );

  // Earn Coins helper
  const handleEarnSanil = useCallback(
    (amount: number, reason: string) => {
      setProfile((prev) => ({ ...prev, sanil: prev.sanil + amount }));
      showToast(`${reason} (+${amount} كوينز)`);
    },
    [showToast]
  );

  // Buy & Equip Fishing Rods (Captain Rami)
  const handleBuyRod = useCallback(
    (rodId: Exclude<FishingRodId, 'none'>) => {
      const rod = FISHING_RODS[rodId];
      if (!rod || profile.ownedRods.includes(rodId)) return;
      const canAfford =
        rod.currency === 'gems' ? profile.gems >= rod.price : profile.sanil >= rod.price;
      if (!canAfford) {
        sound.playError();
        showToast('رصيدك غير كافٍ لشراء هذه السنارة.');
        return;
      }
      sound.playCoin();
      setProfile((prev) => {
        const nextOwned = Array.from(new Set([...prev.ownedRods, rodId]));
        localPlayerRef.current.holdingRod = rodId;
        sendMessage({
          type: 'player:avatar',
          avatar: prev.avatar,
          name: prev.name,
          holdingRod: rodId,
          level: prev.level,
        });
        return {
          ...prev,
          sanil: rod.currency === 'gems' ? prev.sanil : prev.sanil - rod.price,
          gems: rod.currency === 'gems' ? prev.gems - rod.price : prev.gems,
          ownedRods: nextOwned,
          equippedRod: rodId,
        };
      });
      showToast(`تم شراء وإمساك ${rod.name}! اذهب لرصيف الصيد الآن.`);
      grantXpAndAchievement(15, 'ach_first_rod');
    },
    [profile.ownedRods, profile.gems, profile.sanil, sendMessage, showToast, grantXpAndAchievement]
  );

  const handleEquipRod = useCallback(
    (rodId: FishingRodId) => {
      sound.playPop();
      setProfile((prev) => {
        if (rodId !== 'none' && !prev.ownedRods.includes(rodId)) return prev;
        localPlayerRef.current.holdingRod = rodId;
        sendMessage({
          type: 'player:avatar',
          avatar: prev.avatar,
          name: prev.name,
          holdingRod: rodId,
          level: prev.level,
        });
        return { ...prev, equippedRod: rodId };
      });
      showToast(rodId === 'none' ? 'تم إخفاء السنارة.' : 'أصبحت تمسك سنارة الصيد الآن!');
    },
    [sendMessage, showToast]
  );

  const openFishingAtBeach = useCallback(() => {
    if (profile.ownedRods.length === 0) {
      sound.playError();
      showToast('اشترِ سنارة صيد من القبطان رامي أولاً لتتمكن من الصيد!');
      const captain = ROOMS.beach.npcs.find((n) => n.action === 'fisher');
      if (captain) setActiveNpc(captain);
      return;
    }
    const rodToUse =
      profile.equippedRod !== 'none' ? profile.equippedRod : profile.ownedRods[0];
    if (profile.equippedRod === 'none') {
      handleEquipRod(rodToUse);
    }
    const lp = localPlayerRef.current;
    lp.pose = 'fish';
    lp.holdingRod = rodToUse;
    setLocalPose('fish');
    sendMessage({ type: 'player:pose', pose: 'fish' });
    setActiveMiniGame('fishing');
  }, [profile.ownedRods, profile.equippedRod, handleEquipRod, sendMessage, showToast]);

  const handleCatchFish = useCallback(
    (fishId: string, fishName: string, xp: number) => {
      const now = Date.now();
      const newEntry: CaughtFishEntry = {
        id: `fish_${now}_${Math.random().toString(36).slice(2, 6)}`,
        speciesId: fishId,
        caughtAt: now,
      };
      let nextTotal = 0;
      setProfile((prev) => {
        const alive = pruneExpiredFishEntries(prev.caughtFishEntries || [], now);
        const nextEntries = [...alive, newEntry];
        nextTotal = (prev.fishCaughtTotal || 0) + 1;
        const unlocked = new Set(prev.achievements || []);
        if (nextTotal >= 100) unlocked.add('ach_catch_100');
        if (nextTotal >= 1000) unlocked.add('ach_catch_1000');
        return {
          ...prev,
          caughtFishEntries: nextEntries,
          fishInventory: countsFromFishEntries(nextEntries),
          fishCaughtTotal: nextTotal,
          achievements: Array.from(unlocked),
        };
      });
      showToast(`اصطدت ${fishName}! في الشنطة الآن (تُباع للمطعم بـ 15 ذهب)`);
      grantXpAndAchievement(xp, 'ach_first_fish');
    },
    [showToast, grantXpAndAchievement]
  );

  const cancelSeaFishing = useCallback(() => {
    if (fishingTimerRef.current !== null) {
      clearTimeout(fishingTimerRef.current);
      fishingTimerRef.current = null;
    }
    setSeaFishing({ phase: 'idle' });
    if (localPlayerRef.current.pose === 'fish') {
      localPlayerRef.current.pose = 'idle';
      setLocalPose('idle');
      sendMessage({
        type: 'player:pose',
        pose: 'idle',
        direction: localPlayerRef.current.direction,
      });
    }
  }, [sendMessage]);

  // Direct Sea-Click Fishing: waits patiently for a nibble then requires 2 pulls before catching!
  const startCastAtWater = useCallback(
    (waterX: number, waterY: number) => {
      if (profile.ownedRods.length === 0) {
        sound.playError();
        showToast('اشترِ سنارة صيد من القبطان رامي في شاطئ الغروب أولاً!');
        if (roomId === 'beach') {
          const captain = ROOMS.beach.npcs.find((n) => n.action === 'fisher');
          if (captain) setActiveNpc(captain);
        }
        return;
      }

      if (fishingTimerRef.current !== null) {
        clearTimeout(fishingTimerRef.current);
        fishingTimerRef.current = null;
      }

      const rodToUse =
        profile.equippedRod !== 'none' ? profile.equippedRod : profile.ownedRods[0];
      if (profile.equippedRod === 'none') {
        handleEquipRod(rodToUse);
      }

      const lp = localPlayerRef.current;
      lp.direction = getDirection(lp.x, lp.y, waterX, waterY);
      lp.pose = 'fish';
      lp.holdingRod = rodToUse;
      setLocalPose('fish');
      sendMessage({
        type: 'player:pose',
        pose: 'fish',
        direction: lp.direction,
      });
      sound.playPop();
      setSeaFishing({ phase: 'waiting', waterX, waterY });
      showToast('رميت السنارة... انتظر اهتزاز الطُعم في الماء 🎣');

      const waitMs = 2400 + Math.floor(Math.random() * 1700);
      fishingTimerRef.current = window.setTimeout(() => {
        fishingTimerRef.current = null;
        sound.playPop();
        setSeaFishing({
          phase: 'bite',
          waterX,
          waterY,
          pullsDone: 0,
          pullsNeeded: 2,
        });
        showToast('سمكة عضّت الطُعم! اضغط "اسحب السنارة" مرتين بسرعة 🎣');

        fishingTimerRef.current = window.setTimeout(() => {
          fishingTimerRef.current = null;
          sound.playError();
          setSeaFishing({ phase: 'idle' });
          if (localPlayerRef.current.pose === 'fish') {
            localPlayerRef.current.pose = 'idle';
            setLocalPose('idle');
            sendMessage({
              type: 'player:pose',
              pose: 'idle',
              direction: localPlayerRef.current.direction,
            });
          }
          showToast('هربت السمكة في الأعماق! جرّب الرمي والتركيز أسرع.');
        }, 4800);
      }, waitMs);
    },
    [
      profile.ownedRods,
      profile.equippedRod,
      roomId,
      handleEquipRod,
      sendMessage,
      showToast,
    ]
  );

  const handleSeaReelPull = useCallback(() => {
    if (seaFishing.phase !== 'bite') return;
    const nextPulls = seaFishing.pullsDone + 1;
    if (nextPulls < seaFishing.pullsNeeded) {
      sound.playPop();
      setSeaFishing({ ...seaFishing, pullsDone: nextPulls });
      return;
    }

    if (fishingTimerRef.current !== null) {
      clearTimeout(fishingTimerRef.current);
      fishingTimerRef.current = null;
    }
    const rodToUse =
      profile.equippedRod !== 'none' ? profile.equippedRod : profile.ownedRods[0];
    const isGold = rodToUse === 'gold';
    const r = Math.random() + (isGold ? 0.16 : 0);
    const caught =
      r > 1.05
        ? FISH_SPECIES[4]
        : r > 0.88
          ? FISH_SPECIES[3]
          : r > 0.68
            ? FISH_SPECIES[2]
            : r > 0.4
              ? FISH_SPECIES[1]
              : FISH_SPECIES[0];

    sound.playCoin();
    handleCatchFish(caught.id, caught.name, caught.xp);
    setSeaFishing({ phase: 'idle' });

    if (localPlayerRef.current.pose === 'fish') {
      localPlayerRef.current.pose = 'idle';
      setLocalPose('idle');
      sendMessage({
        type: 'player:pose',
        pose: 'idle',
        direction: localPlayerRef.current.direction,
      });
    }
  }, [seaFishing, profile.equippedRod, profile.ownedRods, handleCatchFish, sendMessage]);

  const handleSellFish = useCallback(
    (fishId: string, count = 1) => {
      const spec = FISH_SPECIES.find((f) => f.id === fishId);
      const now = Date.now();
      const alive = pruneExpiredFishEntries(profile.caughtFishEntries || [], now);
      const matchingCount = alive.filter((e) => e.speciesId === fishId).length;
      if (!spec || matchingCount <= 0) return;

      const qtyToSell = Math.min(count, matchingCount);
      const coinsEarned = spec.sellCoins * qtyToSell;
      sound.playCoin();

      setProfile((prev) => {
        const currentAlive = pruneExpiredFishEntries(
          prev.caughtFishEntries || [],
          Date.now()
        ).sort((a, b) => a.caughtAt - b.caughtAt);
        let toRemove = qtyToSell;
        const remaining: CaughtFishEntry[] = [];
        for (const entry of currentAlive) {
          if (toRemove > 0 && entry.speciesId === fishId) {
            toRemove -= 1;
          } else {
            remaining.push(entry);
          }
        }
        return {
          ...prev,
          sanil: prev.sanil + coinsEarned,
          caughtFishEntries: remaining,
          fishInventory: countsFromFishEntries(remaining),
        };
      });
      showToast(`بِعت ${spec.name} (+${coinsEarned} كوينز)`);
      grantXpAndAchievement(15 * qtyToSell, 'ach_sell_restaurant');
    },
    [profile.caughtFishEntries, showToast, grantXpAndAchievement]
  );

  const handleSellAllFish = useCallback(() => {
    const now = Date.now();
    const alive = pruneExpiredFishEntries(profile.caughtFishEntries || [], now);
    if (alive.length === 0) return;
    let coinsEarned = 0;
    for (const entry of alive) {
      const spec = FISH_SPECIES.find((f) => f.id === entry.speciesId);
      if (spec) coinsEarned += spec.sellCoins;
    }
    if (coinsEarned === 0) return;
    sound.playCoin();
    setProfile((prev) => ({
      ...prev,
      sanil: prev.sanil + coinsEarned,
      caughtFishEntries: [],
      fishInventory: {},
    }));
    showToast(`بِعت ${alive.length} أسماك في المطعم! (+${coinsEarned} كوينز)`);
    grantXpAndAchievement(20 + alive.length * 10, 'ach_sell_restaurant');
  }, [profile.caughtFishEntries, showToast, grantXpAndAchievement]);

  const applyShopItemToAvatar = (
    current: AvatarAppearance,
    item: ShopItem
  ): AvatarAppearance => {
    const nextAvatar: AvatarAppearance = { ...current };
    if (item.category === 'top' && item.topStyle) {
      nextAvatar.topId = item.topStyle;
      if (item.defaultColor) nextAvatar.topColor = item.defaultColor;
    } else if (item.category === 'bottom' && item.bottomStyle) {
      nextAvatar.bottomId = item.bottomStyle;
      if (item.defaultColor) nextAvatar.bottomColor = item.defaultColor;
    } else if (item.category === 'hair' && item.hairStyle) {
      nextAvatar.hairStyle = item.hairStyle;
    } else if (item.category === 'accessory' && item.accessoryId) {
      nextAvatar.accessoryId = item.accessoryId;
    } else if (item.category === 'glasses') {
      nextAvatar.glassesId = item.glassesId || item.id;
    } else if (item.category === 'bag') {
      nextAvatar.bagId = item.bagId || item.id;
    } else if (item.category === 'cap') {
      nextAvatar.capId = item.capId || item.id;
    } else if (item.category === 'shoes') {
      if (item.shoeStyle) nextAvatar.shoeStyle = item.shoeStyle;
      if (item.defaultColor) nextAvatar.shoeColor = item.defaultColor;
    }
    return nextAvatar;
  };

  // Shop purchase & equip (supports Coins & Gems)
  const handleBuyItem = (item: ShopItem) => {
    if (
      item.category !== 'furniture' &&
      !isItemAllowedForGender(item, profile.avatar.gender)
    ) {
      sound.playError();
      showToast('هذا العنصر غير متاح لنوع شخصيتك.');
      return;
    }
    const usesGems = item.currency === 'gems';
    if (usesGems ? profile.gems < item.price : profile.sanil < item.price) {
      sound.playError();
      return;
    }
    sound.playCoin();
    if (item.category === 'furniture') {
      setProfile((prev) => ({
        ...prev,
        sanil: usesGems ? prev.sanil : prev.sanil - item.price,
        gems: usesGems ? prev.gems - item.price : prev.gems,
        furnitureInventory: [...prev.furnitureInventory, item.id],
      }));
      showToast(`تم شراء "${item.name}" وإضافته لمخزون شقتك!`);
      grantXpAndAchievement(20, 'ach_decorator');
    } else {
      setProfile((prev) => {
        const nextAvatar = applyShopItemToAvatar(prev.avatar, item);
        localPlayerRef.current.avatar = nextAvatar;
        sendMessage({
          type: 'player:avatar',
          avatar: nextAvatar,
          name: prev.name,
          holdingRod: prev.equippedRod,
          level: prev.level,
        });
        return {
          ...prev,
          sanil: usesGems ? prev.sanil : prev.sanil - item.price,
          gems: usesGems ? prev.gems - item.price : prev.gems,
          ownedItems: Array.from(new Set([...prev.ownedItems, item.id])),
          avatar: nextAvatar,
        };
      });
      showToast(`تم شراء وارتداء "${item.name}"!`);
      grantXpAndAchievement(20, 'ach_fashionista');
    }
  };

  const handleEquipItem = (item: ShopItem) => {
    if (
      item.category !== 'furniture' &&
      !isItemAllowedForGender(item, profile.avatar.gender)
    ) {
      sound.playError();
      return;
    }
    sound.playPop();
    setProfile((prev) => {
      const nextAvatar = applyShopItemToAvatar(prev.avatar, item);
      localPlayerRef.current.avatar = nextAvatar;
      sendMessage({
        type: 'player:avatar',
        avatar: nextAvatar,
        name: prev.name,
        holdingRod: prev.equippedRod,
        level: prev.level,
      });
      return { ...prev, avatar: nextAvatar };
    });
    showToast(`تم ارتداء "${item.name}"`);
  };

  // Emotes & poses
  const triggerPose = (pose: AvatarPose, emote?: string) => {
    sound.playPop();
    const lp = localPlayerRef.current;
    lp.pose = pose;
    lp.emote = emote;
    lp.emoteUntil = emote ? Date.now() + 2600 : undefined;
    setLocalPose(pose);
    sendMessage({ type: 'player:pose', pose, emote });
    setActiveProfilePlayer((curr) =>
      curr && curr.id === lp.id ? { ...lp } : curr
    );
  };

  const rotateLocalDirection = () => {
    sound.playPop();
    const dirs: Direction[] = ['SE', 'SW', 'NW', 'NE'];
    const lp = localPlayerRef.current;
    const nextDir = dirs[(dirs.indexOf(lp.direction) + 1) % dirs.length];
    lp.direction = nextDir;
    sendMessage({ type: 'player:pose', pose: lp.pose, direction: nextDir, seatId: lp.seatId });
  };

  const handleSetMood = (mood: PlayerMood) => {
    sound.playPop();
    localPlayerRef.current.mood = mood;
    setProfile((prev) => ({ ...prev, mood }));
    sendMessage({ type: 'player:mood', mood });
    const moodDef = MOOD_CATALOG.find((m) => m.id === mood);
    showToast(moodDef ? `حالتك الآن: ${moodDef.emoji} ${moodDef.label}` : 'تمت إزالة الحالة.');
  };

  const handleUpdateCustomProfile = (patch: {
    profileImage?: string | null;
    profileColor?: string;
    bio?: string;
  }) => {
    sound.playPop();
    setProfile((prev) => {
      const nextProfileImage =
        patch.profileImage === null
          ? undefined
          : patch.profileImage !== undefined
            ? patch.profileImage
            : prev.profileImage;
      const nextProfileColor =
        patch.profileColor !== undefined ? patch.profileColor : prev.profileColor;
      const nextBio = patch.bio !== undefined ? patch.bio : prev.bio;

      const next: SaveProfile = {
        ...prev,
        profileImage: nextProfileImage,
        profileColor: nextProfileColor,
        bio: nextBio,
      };
      localPlayerRef.current.profileImage = nextProfileImage;
      localPlayerRef.current.profileColor = nextProfileColor;
      localPlayerRef.current.bio = nextBio;
      setActiveProfilePlayer({ ...localPlayerRef.current });

      sendMessage({
        type: 'player:avatar',
        avatar: prev.avatar,
        name: prev.name,
        profileImage: nextProfileImage,
        profileColor: nextProfileColor,
        bio: nextBio,
      });
      return next;
    });
    if (patch.bio !== undefined || patch.profileImage !== undefined) {
      showToast('تم حفظ تعديلات البروفايل!');
    }
  };

  // Send chat bubble
  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const clean = chatText.trim();
    if (!clean) return;
    sound.playPop();
    const clientMsgId = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    const msg: ChatBubble = {
      id: clientMsgId,
      clientMsgId,
      playerId: profile.playerId,
      playerName: profile.name,
      text: clean.slice(0, 140),
      roomId,
      timestamp: Date.now(),
    };
    const next = [...bubblesRef.current, msg].slice(-40);
    bubblesRef.current = next;
    sendMessage({ type: 'player:chat', text: clean, clientMsgId });
    setChatText('');
    grantXpAndAchievement(5, 'ach_social_chat');
  };

  // WASD / Arrow movement
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        document.activeElement?.tagName === 'INPUT' ||
        document.activeElement?.tagName === 'TEXTAREA'
      ) {
        return;
      }
      let dx = 0;
      let dy = 0;
      if (e.key === 'ArrowUp' || e.key === 'w' || e.key === 'W') dy = -1;
      else if (e.key === 'ArrowDown' || e.key === 's' || e.key === 'S') dy = 1;
      else if (e.key === 'ArrowLeft' || e.key === 'a' || e.key === 'A') dx = -1;
      else if (e.key === 'ArrowRight' || e.key === 'd' || e.key === 'D') dx = 1;
      else return;

      e.preventDefault();
      if (fishingTimerRef.current !== null) {
        clearTimeout(fishingTimerRef.current);
        fishingTimerRef.current = null;
      }
      setSeaFishing({ phase: 'idle' });
      const lp = localPlayerRef.current;
      const nx = Math.round(lp.x) + dx;
      const ny = Math.round(lp.y) + dy;
      if (isTileWalkable(currentRoom, nx, ny, apartmentProps, false)) {
        pathQueueRef.current = [{ x: nx, y: ny }];
        pendingInteractionRef.current = null;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, currentRoom, apartmentProps]);

  // Main 60fps canvas game loop
  useEffect(() => {
    if (phase !== 'PLAYING') return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let lastTime = performance.now();
    let stepSoundCooldown = 0;

    const loop = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // Resize high-DPI canvas
      const dpr = window.devicePixelRatio || 1;
      const w = window.innerWidth;
      const h = window.innerHeight;
      if (canvas.width !== Math.floor(w * dpr) || canvas.height !== Math.floor(h * dpr)) {
        canvas.width = Math.floor(w * dpr);
        canvas.height = Math.floor(h * dpr);
      }

      // Move local player along pathQueue
      const lp = localPlayerRef.current;
      if (pathQueueRef.current.length > 0) {
        const nextNode = pathQueueRef.current[0];
        const dx = nextNode.x - lp.x;
        const dy = nextNode.y - lp.y;
        const dist = Math.hypot(dx, dy);
        const speed = 3.25; // tiles per second

        lp.pose = 'walk';
        lp.direction = getDirection(lp.x, lp.y, nextNode.x, nextNode.y);

        if (dist <= speed * dt) {
          lp.x = nextNode.x;
          lp.y = nextNode.y;
          pathQueueRef.current.shift();

          stepSoundCooldown -= dt;
          if (stepSoundCooldown <= 0) {
            sound.playStep();
            stepSoundCooldown = 0.25;
          }

          sendMessage({
            type: 'player:move',
            x: lp.x,
            y: lp.y,
            direction: lp.direction,
          });

          if (pathQueueRef.current.length === 0) {
            lp.pose = 'idle';
            setLocalPose('idle');
            // Execute pending interaction upon arrival
            const pending = pendingInteractionRef.current;
            pendingInteractionRef.current = null;

            if (pending) {
              if (pending.kind === 'portal') {
                travelToRoom(pending.targetRoom);
              } else if (pending.kind === 'seat') {
                lp.pose = 'sit';
                lp.direction = pending.direction;
                lp.seatId = pending.seatId;
                setLocalPose('sit');
                sendMessage({
                  type: 'player:pose',
                  pose: 'sit',
                  direction: pending.direction,
                  seatId: pending.seatId,
                });
              } else if (pending.kind === 'npc') {
                if (pending.npc.action === 'shopkeeper') {
                  setShowShop(true);
                } else if (pending.npc.action === 'furniture_stylist') {
                  setShowFurnitureShop(true);
                } else {
                  setActiveNpc(pending.npc);
                }
              } else if (pending.kind === 'minigame') {
                if (pending.game === 'fishing') {
                  openFishingAtBeach();
                } else {
                  setActiveMiniGame(pending.game);
                }
              } else if (pending.kind === 'sea_fish') {
                startCastAtWater(pending.waterX, pending.waterY);
              } else if (pending.kind === 'shop') {
                setShowShop(true);
              } else if (pending.kind === 'jukebox') {
                setJukeboxOn((v) => !v);
                sound.playPop();
              }
            } else {
              // Check if stepped directly onto a portal tile
              const portal = currentRoom.props.find(
                (pr) =>
                  pr.x === lp.x &&
                  pr.y === lp.y &&
                  pr.interactAction?.type === 'portal'
              );
              if (portal && portal.interactAction?.type === 'portal') {
                if (roomId === 'boulevard' && portal.id.startsWith('city_entrance_')) {
                  nearbyEntranceIdRef.current = portal.id;
                  setNearbyEntranceId(portal.id);
                } else {
                  travelToRoom(portal.interactAction.targetRoom);
                }
              }
            }
          }
        } else {
          lp.x += (dx / dist) * speed * dt;
          lp.y += (dy / dist) * speed * dt;
        }
      }

      const nearbyEntrance =
        roomId === 'boulevard'
          ? currentRoom.props.find(
              (prop) =>
                prop.id.startsWith('city_entrance_') &&
                Math.hypot(lp.x - prop.x, lp.y - prop.y) <= 0.85
            )
          : undefined;
      const nextEntranceId = nearbyEntrance?.id || null;
      if (nearbyEntranceIdRef.current !== nextEntranceId) {
        nearbyEntranceIdRef.current = nextEntranceId;
        setNearbyEntranceId(nextEntranceId);
      }

      // Smoothly interpolate remote players
      for (const rp of remotePlayersRef.current.values()) {
        if (rp.targetX !== undefined && rp.targetY !== undefined) {
          const dx = rp.targetX - rp.x;
          const dy = rp.targetY - rp.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 0.08) {
            rp.x = rp.targetX;
            rp.y = rp.targetY;
            rp.targetX = undefined;
            rp.targetY = undefined;
            if (rp.pose === 'walk') rp.pose = 'idle';
          } else {
            rp.x += (dx / dist) * 4.2 * dt;
            rp.y += (dy / dist) * 4.2 * dt;
          }
        }
      }

      // Gently follow local player if not dragging
      if (!dragRef.current.active) {
        const targetScreen = gridToScreen(lp.x, lp.y);
        cameraRef.current.x += (targetScreen.x - cameraRef.current.x) * 0.06;
        cameraRef.current.y += (targetScreen.y - 30 - cameraRef.current.y) * 0.06;
      }

      // Check decorate preview validity
      let decoratePreview: { propType: RoomProp['type']; valid: boolean } | null = null;
      if (decorateMode && selectedFurnItemId && hoverTileRef.current) {
        const item = SHOP_CATALOG.find((c) => c.id === selectedFurnItemId);
        if (item?.propType) {
          const ht = hoverTileRef.current;
          const valid =
            ht.x >= 0 &&
            ht.y >= 1 &&
            ht.x < currentRoom.width &&
            ht.y < currentRoom.height &&
            !profile.apartmentLayout.some((p) => p.x === ht.x && p.y === ht.y) &&
            !(ht.x === 5 && ht.y === 10);
          decoratePreview = { propType: item.propType, valid };
        }
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      renderIsometricScene({
        ctx,
        width: w,
        height: h,
        room: currentRoom,
        extraProps: apartmentProps,
        players: [lp, ...Array.from(remotePlayersRef.current.values())],
        localPlayerId: profile.playerId,
        bubbles: bubblesRef.current,
        cameraX: cameraRef.current.x,
        cameraY: cameraRef.current.y,
        zoom: cameraRef.current.zoom,
        hoverTile: hoverTileRef.current,
        decorateItem: decoratePreview,
        apartmentTheme: profile.apartmentTheme,
        time: now,
        jukeboxOn,
      });

      rafId = requestAnimationFrame(loop);
    };

    rafId = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(rafId);
  }, [
    phase,
    currentRoom,
    apartmentProps,
    profile.playerId,
    profile.apartmentLayout,
    profile.apartmentTheme,
    decorateMode,
    selectedFurnItemId,
    jukeboxOn,
    sendMessage,
    travelToRoom,
    roomId,
  ]);

  // Convert client mouse coords to grid tile
  const clientToGrid = (clientX: number, clientY: number) => {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const cam = cameraRef.current;
    const worldX = (clientX - w / 2) / cam.zoom + cam.x;
    const worldY = (clientY - h / 2) / cam.zoom + cam.y;
    return screenToGrid(worldX, worldY);
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
    dragRef.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      camStartX: cameraRef.current.x,
      camStartY: cameraRef.current.y,
    };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
    hoverTileRef.current = clientToGrid(e.clientX, e.clientY);
    if (!dragRef.current.active) return;
    const dx = e.clientX - dragRef.current.startX;
    const dy = e.clientY - dragRef.current.startY;
    if (Math.hypot(dx, dy) > 6) {
      dragRef.current.moved = true;
      cameraRef.current.x = dragRef.current.camStartX - dx / cameraRef.current.zoom;
      cameraRef.current.y = dragRef.current.camStartY - dy / cameraRef.current.zoom;
    }
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const wasMoved = dragRef.current.moved;
    dragRef.current.active = false;
    if (wasMoved) return;

    const tile = clientToGrid(e.clientX, e.clientY);
    if (
      tile.x < 0 ||
      tile.y < 0 ||
      tile.x >= currentRoom.width ||
      tile.y >= currentRoom.height
    ) {
      return;
    }

    // Decorate mode in apartment
    if (decorateMode && roomId === 'apartment') {
      // If clicking existing furniture, rotate or remove if no item selected
      const existing = profile.apartmentLayout.find(
        (p) => p.x === tile.x && p.y === tile.y
      );
      if (existing && !selectedFurnItemId) {
        sound.playPop();
        setProfile((prev) => ({
          ...prev,
          apartmentLayout: prev.apartmentLayout.map((p) =>
            p.instanceId === existing.instanceId
              ? { ...p, rotation: ((p.rotation + 1) % 4) as 0 | 1 | 2 | 3 }
              : p
          ),
        }));
        return;
      }

      if (selectedFurnItemId && !existing && tile.y >= 1 && !(tile.x === 5 && tile.y === 10)) {
        const idx = profile.furnitureInventory.indexOf(selectedFurnItemId);
        if (idx === -1) return;
        sound.playPop();
        const nextInv = [...profile.furnitureInventory];
        nextInv.splice(idx, 1);
        const newPlacement: FurniturePlacement = {
          instanceId: `f_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
          itemId: selectedFurnItemId,
          x: tile.x,
          y: tile.y,
          rotation: 0,
        };
        const nextLayout = [...profile.apartmentLayout, newPlacement];
        setProfile((prev) => ({
          ...prev,
          furnitureInventory: nextInv,
          apartmentLayout: nextLayout,
        }));
        sendMessage({ type: 'apartment:update', layout: nextLayout });
        if (!nextInv.includes(selectedFurnItemId)) {
          setSelectedFurnItemId(null);
        }
      }
      return;
    }

    const lp = localPlayerRef.current;

    // 1. Check NPC click
    const npc = currentRoom.npcs.find((n) => n.x === tile.x && n.y === tile.y);
    if (npc) {
      // Walk to adjacent walkable tile then open dialog
      const adj = [
        { x: npc.x, y: npc.y + 1 },
        { x: npc.x + 1, y: npc.y },
        { x: npc.x - 1, y: npc.y },
        { x: npc.x, y: npc.y - 1 },
      ].find((c) => isTileWalkable(currentRoom, c.x, c.y, apartmentProps, false));

      if (adj && (Math.round(lp.x) !== adj.x || Math.round(lp.y) !== adj.y)) {
        const path = findPath(currentRoom, lp.x, lp.y, adj.x, adj.y, apartmentProps);
        if (path.length > 0) {
          pathQueueRef.current = path;
          pendingInteractionRef.current = { kind: 'npc', npc };
          return;
        }
      }
      if (npc.action === 'shopkeeper') {
        setShowShop(true);
      } else if (npc.action === 'furniture_stylist') {
        setShowFurnitureShop(true);
      } else {
        setActiveNpc(npc);
      }
      return;
    }

    // 2. Check interactive prop click
    const allProps = [...currentRoom.props, ...apartmentProps];
    const prop = allProps.find((p) => p.x === tile.x && p.y === tile.y);
    if (prop) {
      if (prop.interactAction) {
        const act = prop.interactAction;
        if (act.type === 'portal') {
          const isCityEntrance =
            roomId === 'boulevard' && prop.id.startsWith('city_entrance_');
          const path = findPath(currentRoom, lp.x, lp.y, prop.x, prop.y, apartmentProps);
          if (path.length > 0) {
            pathQueueRef.current = path;
            pendingInteractionRef.current = isCityEntrance
              ? null
              : { kind: 'portal', targetRoom: act.targetRoom };
          } else if (isCityEntrance) {
            nearbyEntranceIdRef.current = prop.id;
            setNearbyEntranceId(prop.id);
          } else {
            travelToRoom(act.targetRoom);
          }
          return;
        }
        if (act.type === 'minigame') {
          if (act.game === 'fishing') {
            const path = findPath(currentRoom, lp.x, lp.y, prop.x, prop.y, apartmentProps);
            if (path.length > 0) {
              pathQueueRef.current = path;
              pendingInteractionRef.current = { kind: 'minigame', game: 'fishing' };
            } else {
              openFishingAtBeach();
            }
          } else {
            setActiveMiniGame(act.game);
          }
          return;
        }
        if (act.type === 'shop') {
          setShowShop(true);
          return;
        }
        if (act.type === 'furniture_shop') {
          setShowFurnitureShop(true);
          return;
        }
        if (act.type === 'jukebox') {
          setJukeboxOn((v) => !v);
          sound.playPop();
          showToast(!jukeboxOn ? 'تم تشغيل الجوك بوكس ♫' : 'تم إيقاف الجوك بوكس');
          return;
        }
      }

      if (prop.sittable) {
        const path = findPath(currentRoom, lp.x, lp.y, prop.x, prop.y, apartmentProps);
        if (path.length > 0) {
          pathQueueRef.current = path;
          pendingInteractionRef.current = {
            kind: 'seat',
            seatId: prop.id,
            direction: prop.seatDirection || 'SE',
          };
        } else if (Math.round(lp.x) === prop.x && Math.round(lp.y) === prop.y) {
          lp.pose = 'sit';
          lp.direction = prop.seatDirection || 'SE';
          sendMessage({ type: 'player:pose', pose: 'sit', direction: lp.direction, seatId: prop.id });
        }
        return;
      }
    }

    // 3. Direct Sea-Click Fishing (clicking sea water casts fishing rod)
    const clickedTile = currentRoom.tiles[tile.y]?.[tile.x];
    const isSeaTile =
      clickedTile === 'water' &&
      (roomId === 'beach' || (roomId === 'boulevard' && tile.x >= 16));
    if (isSeaTile) {
      if (fishingTimerRef.current !== null) {
        clearTimeout(fishingTimerRef.current);
        fishingTimerRef.current = null;
      }
      if (profile.ownedRods.length === 0) {
        sound.playError();
        showToast('اشترِ سنارة صيد من القبطان رامي في شاطئ الغروب أولاً!');
        if (roomId === 'beach') {
          const captain = ROOMS.beach.npcs.find((n) => n.action === 'fisher');
          if (captain) setActiveNpc(captain);
        }
        return;
      }

      // Find nearest walkable shoreline/pier tile bordering sea water
      const directNeighbors = [
        { x: tile.x - 1, y: tile.y },
        { x: tile.x + 1, y: tile.y },
        { x: tile.x, y: tile.y - 1 },
        { x: tile.x, y: tile.y + 1 },
      ].filter((c) => isTileWalkable(currentRoom, c.x, c.y, apartmentProps, false));

      let candidates = directNeighbors;
      if (candidates.length === 0) {
        const edgeCandidates: { x: number; y: number }[] = [];
        for (let gy = 0; gy < currentRoom.height; gy++) {
          for (let gx = 0; gx < currentRoom.width; gx++) {
            if (!isTileWalkable(currentRoom, gx, gy, apartmentProps, false)) continue;
            if (roomId === 'boulevard' && gx < 15) continue;
            const touchesSea = [
              currentRoom.tiles[gy - 1]?.[gx],
              currentRoom.tiles[gy + 1]?.[gx],
              currentRoom.tiles[gy]?.[gx - 1],
              currentRoom.tiles[gy]?.[gx + 1],
            ].some((t) => t === 'water');
            if (touchesSea) edgeCandidates.push({ x: gx, y: gy });
          }
        }
        candidates = edgeCandidates;
      }

      candidates.sort((a, b) => {
        const aPier = currentRoom.tiles[a.y]?.[a.x] === 'pier' ? -1.5 : 0;
        const bPier = currentRoom.tiles[b.y]?.[b.x] === 'pier' ? -1.5 : 0;
        const da = Math.hypot(a.x - tile.x, a.y - tile.y) + aPier;
        const db = Math.hypot(b.x - tile.x, b.y - tile.y) + bPier;
        return da - db;
      });

      const spot = candidates[0];
      if (!spot) return;

      if (Math.round(lp.x) === spot.x && Math.round(lp.y) === spot.y) {
        startCastAtWater(tile.x, tile.y);
        return;
      }
      const path = findPath(currentRoom, lp.x, lp.y, spot.x, spot.y, apartmentProps);
      if (path.length > 0) {
        pathQueueRef.current = path;
        pendingInteractionRef.current = {
          kind: 'sea_fish',
          waterX: tile.x,
          waterY: tile.y,
        };
      }
      return;
    }

    // 4. Normal walkable tile movement
    if (fishingTimerRef.current !== null) {
      clearTimeout(fishingTimerRef.current);
      fishingTimerRef.current = null;
    }
    setSeaFishing({ phase: 'idle' });
    const path = findPath(currentRoom, lp.x, lp.y, tile.x, tile.y, apartmentProps);
    if (path.length > 0) {
      pendingInteractionRef.current = null;
      pathQueueRef.current = path;
    }
  };

  const handleWheel = (e: React.WheelEvent<HTMLCanvasElement>) => {
    const delta = e.deltaY > 0 ? -0.08 : 0.08;
    updateZoom(cameraRef.current.zoom + delta);
  };

  const toggleMute = () => {
    sound.muted = !muted;
    setMuted(!muted);
  };

  const storeAllFurniture = () => {
    if (profile.apartmentLayout.length === 0) return;
    sound.playPop();
    const returned = profile.apartmentLayout.map((p) => p.itemId);
    setProfile((prev) => ({
      ...prev,
      furnitureInventory: [...prev.furnitureInventory, ...returned],
      apartmentLayout: [],
    }));
    sendMessage({ type: 'apartment:update', layout: [] });
    showToast('تم إرجاع كل الأثاث إلى المخزون');
  };

  if (phase === 'LOADING') {
    return <SplashLoadingScreen onComplete={handleSplashComplete} />;
  }

  if (phase === 'AUTH') {
    return (
      <AuthScreen
        resetToken={resetToken}
        onClearResetToken={() => {
          setResetToken(null);
          if (typeof window !== 'undefined' && window.location.search.includes('resetToken')) {
            const url = new URL(window.location.href);
            url.searchParams.delete('resetToken');
            window.history.replaceState({}, '', url.pathname + url.search);
          }
        }}
        onProceedSignup={(email, password) => {
          setPendingSignup({ email, password });
          setProfile(createInitialProfile(''));
          setPhase('CHARACTER_SETUP');
        }}
        onLoggedIn={(email, loadedProfile) => {
          sound.playDoor();
          enterPlayingWithSession(email, loadedProfile);
        }}
      />
    );
  }

  if (phase === 'CHARACTER_SETUP') {
    return (
      <EntryScreen
        initialName=""
        initialAvatar={profile.avatar}
        accountEmail={pendingSignup?.email}
        onBackToAuth={() => setPhase('AUTH')}
        onEnterCity={handleEnterCity}
      />
    );
  }

  // Unique furniture counts in inventory for Decorate Mode bar
  const invCounts = profile.furnitureInventory.reduce<Record<string, number>>((acc, id) => {
    acc[id] = (acc[id] || 0) + 1;
    return acc;
  }, {});
  const nearbyEntrance =
    roomId === 'boulevard'
      ? currentRoom.props.find(
          (prop) =>
            prop.id === nearbyEntranceId &&
            prop.interactAction?.type === 'portal'
        )
      : undefined;
  const entranceTarget =
    nearbyEntrance?.interactAction?.type === 'portal'
      ? nearbyEntrance.interactAction.targetRoom
      : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      {/* Main Full-Viewport Isometric Canvas */}
      <canvas
        ref={canvasRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onWheel={handleWheel}
        className="block w-full h-full cursor-pointer touch-none"
      />

      {nearbyEntrance && entranceTarget && (
        <button
          type="button"
          onClick={() => travelToRoom(entranceTarget)}
          className="fixed bottom-28 left-1/2 z-40 flex -translate-x-1/2 items-center gap-2 rounded-full border border-white/70 bg-gradient-to-r from-blue-600 to-sky-500 px-5 py-3 text-sm font-extrabold text-white shadow-[0_8px_28px_rgba(14,116,200,0.4)] backdrop-blur-md transition hover:scale-[1.03] hover:from-blue-500 hover:to-sky-400 focus:outline-none focus:ring-4 focus:ring-sky-200/70"
          aria-label={nearbyEntrance.label || 'دخول المكان'}
        >
          <DoorOpen className="h-5 w-5" />
          <span>{nearbyEntrance.label || 'دخول المكان'}</span>
        </button>
      )}

      {/* Top HUD Bar: Gold Coins & Gems (+ Officer shortcut) in top-right (RTL start), keeping top-left clear for Profile Bubble */}
      <header className="fixed top-2.5 left-3 right-3 z-30 flex items-start justify-start gap-2 pointer-events-none">
        {/* Sanalika-Style Gems & Gold Coins Capsules in top-right corner */}
        <div
          dir="ltr"
          className="pointer-events-auto flex items-center gap-4 sm:gap-5 pr-0.5 pl-3 shrink-0"
        >
          {/* Gems Capsule (الجولد/الجواهر) */}
          <div className="relative flex items-center shrink-0">
            <div className="-mr-4 z-10 pointer-events-none select-none">
              <GemClusterSvg />
            </div>
            <div
              onClick={() => setShowCurrencySoonModal(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setShowCurrencySoonModal(true);
              }}
              title="الجواهر (تُكسب من الإنجازات)"
              className="flex items-center justify-between gap-2 pl-5 pr-0.5 py-0.5 min-w-[84px] sm:min-w-[100px] rounded-lg border-2 border-white shadow-[0_2px_8px_rgba(14,116,144,0.34)] cursor-pointer select-none"
              style={{
                background:
                  'linear-gradient(180deg, #E8F6FF 0%, #B7E2FA 52%, #90CEF5 100%)',
              }}
            >
              <span
                className="flex-1 text-center text-xs sm:text-sm font-black text-white tabular-nums tracking-wide"
                style={{
                  textShadow:
                    '0 1px 2px rgba(7,89,133,0.9), 0 0 3px rgba(12,74,110,0.75)',
                }}
              >
                {profile.gems || 0}
              </span>
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-[#0A84FF] hover:bg-[#0070E0] border border-white/90 text-white font-black text-xs leading-none flex items-center justify-center shadow-xs">
                +
              </span>
            </div>
          </div>

          {/* Coins Capsule (الدهب) */}
          <div className="relative flex items-center shrink-0">
            <div className="-mr-4 z-10 pointer-events-none select-none">
              <GoldCoinStackSvg />
            </div>
            <div
              onClick={() => setShowCurrencySoonModal(true)}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') setShowCurrencySoonModal(true);
              }}
              title="الذهب"
              className="flex items-center justify-between gap-2 pl-5 pr-0.5 py-0.5 min-w-[88px] sm:min-w-[108px] rounded-lg border-2 border-white shadow-[0_2px_8px_rgba(14,116,144,0.34)] cursor-pointer select-none"
              style={{
                background:
                  'linear-gradient(180deg, #E8F6FF 0%, #B7E2FA 52%, #90CEF5 100%)',
              }}
            >
              <span
                className="flex-1 text-center text-xs sm:text-sm font-black text-white tabular-nums tracking-wide"
                style={{
                  textShadow:
                    '0 1px 2px rgba(7,89,133,0.9), 0 0 3px rgba(12,74,110,0.75)',
                }}
              >
                {profile.sanil}
              </span>
              <span className="w-5 h-5 sm:w-6 sm:h-6 rounded-md bg-[#0A84FF] hover:bg-[#0070E0] border border-white/90 text-white font-black text-xs leading-none flex items-center justify-center shadow-xs">
                +
              </span>
            </div>
          </div>
        </div>

        {/* Officer shortcut beside currency bar (only shown for Officer role) */}
        {profile.role === 'officer' && (
          <button
            type="button"
            onClick={() => setShowOfficerPanel(true)}
            title="مكتب الضابط"
            className="pointer-events-auto relative px-2.5 py-1.5 bg-[#1E3A5F] hover:bg-[#152B47] text-[#FACC15] border border-[#D4A754] text-[11px] font-extrabold rounded-xl flex items-center gap-1 transition-colors cursor-pointer whitespace-nowrap shadow-lg shrink-0"
          >
            <Shield className="w-3.5 h-3.5" />
            <span>الضابط</span>
            {pendingReportsCount > 0 && (
              <span className="px-1.5 py-0.2 rounded-full bg-rose-500 text-white text-[10px] tabular-nums">
                {pendingReportsCount}
              </span>
            )}
          </button>
        )}
      </header>

      {/* Active Prison Confinement Notice */}
      {profile.inPrison && (
        <div className="fixed top-24 sm:top-18 left-1/2 -translate-x-1/2 z-30 bg-[#6D101B]/95 text-white px-4 py-2 rounded-xl shadow-xl border border-[#D4A754] flex items-center gap-2 text-xs font-bold max-w-[92vw]">
          <ShieldAlert className="w-4 h-4 text-[#F6D365] shrink-0" />
          <span className="truncate">
            أنت مسجون في السجن المركزي{profile.banReason ? ` · ${profile.banReason}` : ''}
          </span>
        </div>
      )}

      {/* Top-Left Corner Column: 1) Profile Bubble + Name, 2) Circular Side Announcement Bubble Directly Underneath */}
      <div
        dir="ltr"
        className="fixed top-2 left-3 z-40 flex flex-col items-start gap-2 pointer-events-none"
      >
        {/* 1. Top-Left Profile Bubble (Pastel White/Pink Interior + Shiny Gold-Pink Frame + Colored Name Box) */}
        <button
          type="button"
          onClick={() => {
            sound.playPop();
            setActiveProfilePlayer({
              ...localPlayerRef.current,
              name: profile.name,
              role: profile.role,
              level: profile.level,
              mood: profile.mood,
              avatar: profile.avatar,
              profileImage: profile.profileImage,
              profileColor: profile.profileColor,
              bio: profile.bio,
              partnerId: profile.partnerId,
              partnerName: profile.partnerName,
              partnerImage: profile.partnerImage,
              partnerAvatar: profile.partnerAvatar,
            });
          }}
          title="فتح البروفايل الشخصي"
          className="pointer-events-auto flex items-center gap-1.5 cursor-pointer group"
        >
          <span className="p-[2.5px] rounded-full bg-gradient-to-tr from-[#F59E0B] via-[#FDE68A] to-[#EC4899] shadow-[0_3px_14px_rgba(236,72,153,0.45)] group-hover:scale-105 transition-transform shrink-0">
            <span className="w-12 h-12 rounded-full overflow-hidden bg-gradient-to-b from-white via-[#FDF2F8] to-[#FCE7F3] flex items-center justify-center">
              {profile.profileImage ? (
                <img
                  src={profile.profileImage}
                  alt={profile.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <AvatarPreviewCanvas
                  avatar={profile.avatar}
                  pose="idle"
                  direction="SE"
                  size={44}
                  animate={false}
                  showPedestal={false}
                />
              )}
            </span>
          </span>
          <span
            dir="rtl"
            className="px-2.5 py-0.5 rounded-lg bg-gradient-to-r from-[#EC4899] via-[#D946EF] to-[#8B5CF6] text-white text-[11px] font-extrabold shadow-md border border-white/85 max-w-[115px] truncate"
          >
            {profile.name}
          </span>
        </button>

        {/* 2. Round Side Announcement Bubble Directly Under Profile Bubble */}
        <div className="pointer-events-auto flex flex-col items-start gap-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sound.playPop();
                if (activeAnnouncement) {
                  setAnnouncementOpen((v) => !v);
                } else if (profile.role === 'admin') {
                  setShowAnnounceComposer((v) => !v);
                }
              }}
              title={
                activeAnnouncement
                  ? 'عرض أو إخفاء الإعلان الجانبي'
                  : profile.role === 'admin'
                    ? 'كتابة إعلان جانبي للجميع'
                    : 'الإعلان الجانبي'
              }
              aria-label="الإعلان الجانبي"
              className={`relative w-11 h-11 rounded-full border-2 flex items-center justify-center cursor-pointer transition-all ${
                activeAnnouncement
                  ? 'bg-gradient-to-br from-[#F59E0B] via-[#EC4899] to-[#8B5CF6] text-white border-[#FDE68A] shadow-[0_0_18px_rgba(245,158,11,0.85)] animate-pulse'
                  : 'bg-gradient-to-b from-white via-[#FDF2F8] to-[#F3E8FF] text-[#6D101B] border-[#EC4899]/75 shadow-md hover:scale-105'
              }`}
            >
              <Megaphone className="w-4 h-4" />
              {activeAnnouncement && (
                <span className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-rose-600 border-2 border-white text-white text-[10px] font-black flex items-center justify-center shadow">
                  1
                </span>
              )}
            </button>

            {profile.role === 'admin' && (
              <button
                type="button"
                onClick={() => setShowAnnounceComposer((v) => !v)}
                className={`px-2.5 py-1 rounded-xl border text-[11px] font-extrabold shadow cursor-pointer transition-colors ${
                  showAnnounceComposer
                    ? 'bg-[#6D101B] text-[#F8DF95] border-[#D4A754]'
                    : 'bg-gradient-to-br from-[#6D101B] to-[#3A050B] text-[#F8DF95] border-[#D4A754] hover:from-[#831522]'
                }`}
              >
                كتابة إعلان
              </button>
            )}
          </div>

          {/* Admin-Only Announcement Composer */}
          {profile.role === 'admin' && showAnnounceComposer && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const clean = announceText.trim();
                if (!clean) return;
                const cleanName = (announceSenderName || profile.name).trim().slice(0, 18);
                sound.playPop();
                const savedPersona = {
                  name: cleanName || profile.name,
                  image: announceSenderImage,
                };
                setProfile((prev) => ({
                  ...prev,
                  announcementPersona: savedPersona,
                }));
                setAnnounceText('');
                setShowAnnounceComposer(false);
                const res = await sendAdminAnnouncement({
                  text: clean,
                  senderName: savedPersona.name,
                  senderImage: savedPersona.image,
                });
                if (res.ok && res.announcement) {
                  setActiveAnnouncement(res.announcement);
                } else {
                  sendMessage({
                    type: 'admin:announce',
                    text: clean,
                    senderName: savedPersona.name,
                    senderImage: savedPersona.image,
                  });
                }
              }}
              className="w-72 bg-stone-50/95 backdrop-blur-md border-2 border-[#D4A754] rounded-2xl shadow-2xl p-3 space-y-2.5"
            >
              <div className="text-[11px] font-extrabold text-[#6D101B] flex items-center justify-between">
                <span>إرسال إعلان عام (15 ثانية)</span>
                <button
                  type="button"
                  onClick={() => setShowAnnounceComposer(false)}
                  className="text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="p-2 rounded-xl bg-white border border-stone-200 flex items-center gap-2">
                <div className="w-10 h-10 rounded-full overflow-hidden border-2 border-[#D4A754] bg-stone-100 flex items-center justify-center shrink-0">
                  {announceSenderImage ? (
                    <img
                      src={announceSenderImage}
                      alt={announceSenderName || profile.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <AvatarPreviewCanvas
                      avatar={profile.avatar}
                      pose="idle"
                      direction="SE"
                      size={40}
                      animate={false}
                      showPedestal={false}
                    />
                  )}
                </div>
                <div className="flex-1 min-w-0 space-y-1">
                  <input
                    type="text"
                    maxLength={18}
                    value={announceSenderName}
                    onChange={(e) => setAnnounceSenderName(e.target.value)}
                    placeholder="اسم المعلن..."
                    className="w-full px-2 py-1 text-[11px] font-bold bg-stone-50 border border-stone-300 rounded-lg"
                  />
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={announceFileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        try {
                          const dataUrl = await resizePersonaImage(file);
                          setAnnounceSenderImage(dataUrl);
                          setProfile((prev) => ({
                            ...prev,
                            announcementPersona: {
                              name: (announceSenderName || prev.name).trim() || prev.name,
                              image: dataUrl,
                            },
                          }));
                        } catch {
                          showToast('تعذر تحميل صورة الإعلان.');
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => announceFileInputRef.current?.click()}
                      className="px-2 py-0.5 rounded bg-stone-100 hover:bg-stone-200 text-[10px] font-bold text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                    >
                      <Camera className="w-3 h-3" />
                      <span>تغيير الصورة</span>
                    </button>
                    {announceSenderImage && (
                      <button
                        type="button"
                        onClick={() => {
                          setAnnounceSenderImage(undefined);
                          setProfile((prev) => ({
                            ...prev,
                            announcementPersona: {
                              name: (announceSenderName || prev.name).trim() || prev.name,
                              image: undefined,
                            },
                          }));
                        }}
                        className="text-[10px] text-rose-600 font-bold cursor-pointer"
                      >
                        حذف
                      </button>
                    )}
                  </div>
                </div>
              </div>

              <textarea
                rows={2}
                maxLength={140}
                value={announceText}
                onChange={(e) => setAnnounceText(e.target.value)}
                placeholder="اكتب إعلاناً يظهر للجميع في الجنب اليمين..."
                className="w-full px-2.5 py-1.5 text-xs bg-white border border-stone-300 rounded-xl focus:outline-none focus:ring-2 focus:ring-[#6D101B] resize-none"
              />
              <button
                type="submit"
                className="w-full py-2 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-[#F8DF95] text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
              >
                <Megaphone className="w-3.5 h-3.5" />
                <span>نشر الإعلان للجميع</span>
              </button>
            </form>
          )}
        </div>
      </div>

      {/* Side Announcement Speech Bubble on Right Side (Just Like Original, Auto-disappears after 15s) */}
      {activeAnnouncement && announcementOpen && (
        <div className="fixed right-3 top-[66px] sm:top-[64px] z-35 max-w-[270px] sm:max-w-[300px]">
          <div className="relative bg-[#0B0B0D]/95 text-white rounded-2xl px-4 py-3 shadow-2xl border-2 border-[#D4A754]/80">
            <button
              type="button"
              onClick={() => setAnnouncementOpen(false)}
              aria-label="إغلاق الإعلان"
              className="absolute -top-2.5 -left-2.5 w-6 h-6 rounded-full bg-[#09160E] hover:bg-[#112A1C] border-2 border-[#22C55E] text-[#22C55E] flex items-center justify-center shadow-lg cursor-pointer"
            >
              <X className="w-3.5 h-3.5 stroke-[3]" />
            </button>
            <div className="flex items-center justify-end gap-1.5 mb-1.5 border-b border-white/15 pb-1">
              <span className="text-[11px] font-extrabold text-[#F8DF95] truncate">
                {activeAnnouncement.senderName}
              </span>
              <span className="w-6 h-6 rounded-full overflow-hidden border border-[#FDE68A]/70 bg-gradient-to-b from-white to-[#FDF2F8] flex items-center justify-center shrink-0">
                {activeAnnouncement.senderImage ? (
                  <img
                    src={activeAnnouncement.senderImage}
                    alt={activeAnnouncement.senderName}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <AvatarPreviewCanvas
                    avatar={activeAnnouncement.senderAvatar}
                    pose="idle"
                    direction="SE"
                    size={22}
                    animate={false}
                    showPedestal={false}
                  />
                )}
              </span>
            </div>
            <p
              dir="rtl"
              className="text-sm font-extrabold leading-relaxed text-right break-words"
            >
              {activeAnnouncement.text}
            </p>
          </div>
        </div>
      )}

      {/* Apartment Decorate Bar + Colors & Friend Invites */}
      {roomId === 'apartment' && (
        <div className="fixed top-14 sm:top-3 left-1/2 -translate-x-1/2 z-30 flex flex-col items-center gap-2">
          <div className="flex flex-wrap items-center justify-end gap-1.5">
            <button
              type="button"
              onClick={() => {
                setDecorateMode((v) => !v);
                setShowHouseThemePicker(false);
                setShowHouseInviteDrawer(false);
                setSelectedFurnItemId(null);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold shadow-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                decorateMode
                  ? 'bg-emerald-600 text-white border-emerald-700'
                  : 'bg-stone-50/95 text-stone-900 border-stone-200 hover:bg-white'
              }`}
            >
              <Sofa className="w-4 h-4" />
              <span>{decorateMode ? 'إنهاء الأثاث' : 'تعديل الأثاث'}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowHouseThemePicker((v) => !v);
                setDecorateMode(false);
                setShowHouseInviteDrawer(false);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold shadow-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                showHouseThemePicker
                  ? 'bg-amber-600 text-white border-amber-700'
                  : 'bg-stone-50/95 text-stone-900 border-stone-200 hover:bg-white'
              }`}
            >
              <Palette className="w-4 h-4" />
              <span>ألوان البيت</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowHouseInviteDrawer((v) => {
                  const next = !v;
                  if (next) sendMessage({ type: 'phone:get_online' });
                  return next;
                });
                setDecorateMode(false);
                setShowHouseThemePicker(false);
              }}
              className={`px-3 py-2 rounded-xl text-xs font-bold shadow-lg border flex items-center gap-1.5 cursor-pointer transition-colors ${
                showHouseInviteDrawer
                  ? 'bg-sky-600 text-white border-sky-700'
                  : 'bg-stone-50/95 text-stone-900 border-stone-200 hover:bg-white'
              }`}
            >
              <UserPlus className="w-4 h-4" />
              <span>دعوة أصدقاء</span>
            </button>
          </div>

          {decorateMode && (
            <div className="w-64 bg-stone-50/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-xl p-3 space-y-2.5 max-h-[55vh] overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-bold text-stone-700">
                <span>اختر قطعة لوضعها على البلاط</span>
                <button
                  type="button"
                  onClick={storeAllFurniture}
                  title="إرجاع كل الأثاث للمخزون"
                  className="text-red-600 hover:text-red-700 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  <span>تفريغ</span>
                </button>
              </div>

              <p className="text-[11px] text-stone-500 flex items-center gap-1">
                <RotateCw className="w-3 h-3" />
                <span>اضغط بدون اختيار قطعة على أي أثاث لتدويره</span>
              </p>

              {Object.keys(invCounts).length === 0 ? (
                <p className="text-xs text-stone-500 py-2 text-center">
                  مخزونك فارغ — اشترِ أثاثاً من المتجر!
                </p>
              ) : (
                <div className="space-y-1.5">
                  {Object.entries(invCounts).map(([itemId, count]) => {
                    const item = SHOP_CATALOG.find((c) => c.id === itemId);
                    if (!item) return null;
                    const active = selectedFurnItemId === itemId;
                    return (
                      <button
                        key={itemId}
                        type="button"
                        onClick={() =>
                          setSelectedFurnItemId(active ? null : itemId)
                        }
                        className={`w-full px-3 py-2 rounded-lg border text-right text-xs font-semibold flex items-center justify-between cursor-pointer ${
                          active
                            ? 'bg-emerald-600 text-white border-emerald-700'
                            : 'bg-white text-stone-800 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        <span>{item.name}</span>
                        <span className="tabular-nums opacity-80">×{count}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {showHouseThemePicker && (
            <div className="w-64 bg-stone-50/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-xl p-3 space-y-3">
              <div className="flex items-center justify-between text-xs font-extrabold text-stone-800">
                <span>تغيير ألوان الجدران والأرضية</span>
                <button
                  type="button"
                  onClick={() => setShowHouseThemePicker(false)}
                  className="text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                {(
                  [
                    {
                      label: 'كلاسيك دافئ',
                      theme: { wallLeft: '#E7D8C5', wallRight: '#D6C2AA', floorColor: '#B8895A' },
                    },
                    {
                      label: 'سماوي مودرن',
                      theme: { wallLeft: '#DBEAFE', wallRight: '#BFDBFE', floorColor: '#94A3B8' },
                    },
                    {
                      label: 'وردي لطيف',
                      theme: { wallLeft: '#FCE7F3', wallRight: '#FBCFE8', floorColor: '#C490A4' },
                    },
                    {
                      label: 'ملكي فاخر',
                      theme: { wallLeft: '#FEF3C7', wallRight: '#FDE68A', floorColor: '#785A3C' },
                    },
                  ] as { label: string; theme: ApartmentTheme }[]
                ).map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => {
                      sound.playPop();
                      setProfile((prev) => ({
                        ...prev,
                        apartmentTheme: preset.theme,
                      }));
                      showToast(`تم تغيير ديكور البيت إلى: ${preset.label}`);
                    }}
                    className="p-2 rounded-lg bg-white hover:bg-stone-100 border border-stone-200 flex items-center gap-2 text-[11px] font-bold text-stone-800 cursor-pointer"
                  >
                    <span
                      className="w-4 h-4 rounded-full border border-stone-300 shrink-0"
                      style={{ backgroundColor: preset.theme.wallLeft }}
                    />
                    <span className="truncate">{preset.label}</span>
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-2 pt-1 border-t border-stone-200 text-[11px] font-bold text-stone-700">
                <label className="flex items-center justify-between gap-1 bg-white px-2 py-1.5 rounded-lg border border-stone-200 cursor-pointer">
                  <span>الجدران</span>
                  <input
                    type="color"
                    value={profile.apartmentTheme?.wallLeft || '#E7D8C5'}
                    onChange={(e) => {
                      const col = e.target.value;
                      setProfile((prev) => ({
                        ...prev,
                        apartmentTheme: {
                          wallLeft: col,
                          wallRight: col,
                          floorColor: prev.apartmentTheme?.floorColor || '#B8895A',
                        },
                      }));
                    }}
                    className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>

                <label className="flex items-center justify-between gap-1 bg-white px-2 py-1.5 rounded-lg border border-stone-200 cursor-pointer">
                  <span>الأرضية</span>
                  <input
                    type="color"
                    value={profile.apartmentTheme?.floorColor || '#B8895A'}
                    onChange={(e) => {
                      const col = e.target.value;
                      setProfile((prev) => ({
                        ...prev,
                        apartmentTheme: {
                          wallLeft: prev.apartmentTheme?.wallLeft || '#E7D8C5',
                          wallRight: prev.apartmentTheme?.wallRight || '#D6C2AA',
                          floorColor: col,
                        },
                      }));
                    }}
                    className="w-6 h-5 rounded cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>
          )}

          {showHouseInviteDrawer && (
            <div className="w-64 bg-stone-50/95 backdrop-blur-md border border-stone-200 rounded-xl shadow-xl p-3 space-y-2 max-h-60 overflow-y-auto">
              <div className="flex items-center justify-between text-xs font-extrabold text-stone-800">
                <span>دعوة أصدقاء لبيتي</span>
                <button
                  type="button"
                  onClick={() => setShowHouseInviteDrawer(false)}
                  className="text-stone-400 hover:text-stone-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
              {phoneOnlineFriends.filter((f) => f.id !== profile.playerId).length === 0 ? (
                <p className="text-[11px] text-stone-500 text-center py-3">
                  لا يوجد أصدقاء متصلون حالياً لدعوتهم.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {phoneOnlineFriends
                    .filter((f) => f.id !== profile.playerId)
                    .map((f) => (
                      <div
                        key={f.id}
                        className="p-2 rounded-lg bg-white border border-stone-200 flex items-center justify-between gap-2"
                      >
                        <span className="text-xs font-bold text-stone-800 truncate">
                          {f.name}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            sound.playPop();
                            sendMessage({ type: 'house:invite', toPlayerId: f.id });
                            showToast(`تم إرسال دعوة دخول البيت إلى ${f.name}`);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-sky-600 hover:bg-sky-700 text-white text-[10px] font-extrabold cursor-pointer shrink-0"
                        >
                          دعوة
                        </button>
                      </div>
                    ))}
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* Incoming Gift Banner ("وصلك هدية من فلان") */}
      {incomingGiftBanner && (() => {
        const giftEmoji =
          GIFT_CATALOG.find((g) => g.id === incomingGiftBanner.giftId)?.emoji || '🎁';
        return (
          <div className="fixed top-16 left-1/2 -translate-x-1/2 z-40 bg-gradient-to-r from-pink-600 to-rose-700 text-white px-4 py-2.5 rounded-2xl shadow-2xl border-2 border-pink-200 flex items-center gap-3 max-w-[92vw]">
            <Gift className="w-5 h-5 text-pink-100 shrink-0 animate-bounce" />
            <div className="text-xs font-extrabold leading-snug">
              وصلك هدية ({giftEmoji} {incomingGiftBanner.giftName}) من{' '}
              {incomingGiftBanner.fromName}!
            </div>
            <button
              type="button"
              onClick={() => {
                triggerPose(
                  'happy',
                  `${giftEmoji} شكراً يا ${incomingGiftBanner.fromName}!`
                );
                setIncomingGiftBanner(null);
              }}
              className="px-2.5 py-1 rounded-xl bg-white text-pink-700 text-[11px] font-black cursor-pointer shrink-0"
            >
              استلام واستخدام
            </button>
          <button
            type="button"
            onClick={() => setIncomingGiftBanner(null)}
            aria-label="إغلاق إشعار الهدية"
            className="text-white/80 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
        );
      })()}

      {/* Incoming House Invite Banner */}
      {incomingHouseInvite && (
        <div className="fixed top-28 left-1/2 -translate-x-1/2 z-40 bg-emerald-900/95 text-white px-4 py-2.5 rounded-2xl shadow-2xl border-2 border-emerald-300 flex items-center gap-3 max-w-[92vw]">
          <Home className="w-5 h-5 text-emerald-300 shrink-0" />
          <span className="text-xs font-extrabold">
            {incomingHouseInvite.fromName} يدعوك لزيارة بيته!
          </span>
          <button
            type="button"
            onClick={() => {
              setIncomingHouseInvite(null);
              travelToRoom('apartment');
            }}
            className="px-3 py-1 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-stone-950 text-[11px] font-black cursor-pointer shrink-0"
          >
            دخول البيت
          </button>
          <button
            type="button"
            onClick={() => setIncomingHouseInvite(null)}
            aria-label="رفض الدعوة"
            className="text-white/80 hover:text-white cursor-pointer shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div className="fixed top-24 sm:top-20 left-1/2 -translate-x-1/2 z-40 bg-stone-900 text-white px-4 py-2 rounded-xl shadow-xl text-xs font-bold border border-stone-700 max-w-[90vw] text-center">
          {toast}
        </div>
      )}

      {/* Interactive Sea-Fishing Waiting / Bite Pull Prompt */}
      {seaFishing.phase !== 'idle' && (
        <div className="fixed bottom-[92px] sm:bottom-[104px] left-1/2 -translate-x-1/2 z-40 bg-sky-950/95 text-white px-4 py-2.5 rounded-2xl shadow-2xl border-2 border-sky-400 flex items-center gap-3 max-w-[94vw]">
          {seaFishing.phase === 'waiting' ? (
            <>
              <Fish className="w-5 h-5 text-sky-300 animate-bounce shrink-0" />
              <span className="text-xs font-extrabold">
                السنارة في البحر... انتظر حركة الطُعم
              </span>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={handleSeaReelPull}
                className="px-4 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-stone-950 text-xs font-black cursor-pointer animate-pulse shadow-md"
              >
                اسحب السمكة الآن! ({seaFishing.pullsDone}/{seaFishing.pullsNeeded}) 🎣
              </button>
            </>
          )}
          <button
            type="button"
            onClick={cancelSeaFishing}
            className="px-2.5 py-1 rounded-lg bg-rose-600/90 hover:bg-rose-600 text-[11px] font-bold cursor-pointer shrink-0"
          >
            إلغاء الصيد
          </button>
        </div>
      )}

      {/* Collapsible Poses & Animations Drawer (opened from purple dancer icon) */}
      {showPosesMenu && (
        <aside className="fixed bottom-[92px] sm:bottom-[104px] left-3 z-30 bg-white/95 backdrop-blur-md border border-stone-200 rounded-2xl shadow-2xl p-2 flex flex-col gap-1 w-40 max-h-[calc(100vh-200px)] overflow-y-auto">
          <div className="px-2 py-1 text-[11px] font-extrabold text-purple-800 border-b border-stone-200 flex items-center justify-between">
            <span>الرقص والحركات</span>
            <button
              type="button"
              onClick={() => setShowPosesMenu(false)}
              className="text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {(
            [
              { id: 'idle', label: 'وقوف', icon: <UserCheck className="w-3.5 h-3.5" /> },
              { id: 'dance', label: 'رقص', icon: <Music className="w-3.5 h-3.5" /> },
              { id: 'laugh', label: 'ضحك', icon: <Laugh className="w-3.5 h-3.5" /> },
              { id: 'happy', label: 'فرح', icon: <Smile className="w-3.5 h-3.5" /> },
              { id: 'wave', label: 'تحية', icon: <Hand className="w-3.5 h-3.5" /> },
              { id: 'cry', label: 'بكاء', icon: <Droplets className="w-3.5 h-3.5" /> },
              { id: 'sleep', label: 'نوم', icon: <Moon className="w-3.5 h-3.5" /> },
              ...(profile.ownedRods.length > 0
                ? [{ id: 'fish' as AvatarPose, label: 'صيد', icon: <Fish className="w-3.5 h-3.5" /> }]
                : []),
            ] as { id: AvatarPose; label: string; icon: React.ReactNode }[]
          ).map((p) => {
            const active = localPose === p.id;
            return (
              <button
                key={p.id}
                type="button"
                onClick={() => {
                  triggerPose(p.id);
                  setShowPosesMenu(false);
                }}
                className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors ${
                  active
                    ? 'bg-purple-600 text-white'
                    : 'bg-stone-50 text-stone-800 hover:bg-purple-50 border border-stone-200/70'
                }`}
              >
                {p.icon}
                <span>{p.label}</span>
              </button>
            );
          })}

          <button
            type="button"
            onClick={rotateLocalDirection}
            className="w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center gap-2 bg-stone-900 hover:bg-stone-800 text-white cursor-pointer transition-colors mt-0.5"
          >
            <RotateCw className="w-3.5 h-3.5 text-amber-400" />
            <span>تدوير الاتجاه</span>
          </button>
        </aside>
      )}

      {/* Collapsible Player Mood Picker (opened from sunglasses smiley icon) */}
      {showMoodMenu && (
        <aside className="fixed bottom-[92px] sm:bottom-[104px] right-3 z-30 bg-white/95 backdrop-blur-md border border-stone-200 rounded-2xl shadow-2xl p-2.5 flex flex-col gap-1.5 w-48 max-h-[calc(100vh-200px)] overflow-y-auto">
          <div className="px-1.5 py-1 text-[11px] font-extrabold text-amber-800 border-b border-stone-200 flex items-center justify-between">
            <span>حالتي ومشاعري</span>
            <button
              type="button"
              onClick={() => setShowMoodMenu(false)}
              className="text-stone-400 hover:text-stone-700 cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
          {MOOD_CATALOG.map((m) => {
            const active = (profile.mood || 'none') === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => {
                  handleSetMood(m.id);
                  setShowMoodMenu(false);
                }}
                className={`w-full px-2.5 py-2 rounded-xl text-xs font-bold flex items-center justify-between cursor-pointer transition-colors ${
                  active
                    ? 'bg-amber-500 text-white'
                    : 'bg-stone-50 text-stone-800 hover:bg-amber-50 border border-stone-200/70'
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="text-base leading-none">{m.emoji}</span>
                  <span>{m.label}</span>
                </span>
                {active && <Check className="w-3.5 h-3.5" />}
              </button>
            );
          })}
          {profile.mood && profile.mood !== 'none' && (
            <button
              type="button"
              onClick={() => {
                handleSetMood('none');
                setShowMoodMenu(false);
              }}
              className="w-full px-2.5 py-1.5 rounded-xl text-[11px] font-bold bg-stone-100 hover:bg-stone-200 text-stone-600 cursor-pointer"
            >
              إزالة الحالة
            </button>
          )}
        </aside>
      )}

      {/* Exact Pixel-for-Pixel Bottom Action Dock Bar (fixed, untouched image + 11 interactive slots) */}
      <BottomDockBar
        chatText={chatText}
        onChatTextChange={setChatText}
        onSubmitChat={handleSendChat}
        onOpenPhone={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          sendMessage({ type: 'phone:get_online' });
          setShowPhoneModal(true);
        }}
        onOpenGift={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowGiftModal(true);
        }}
        onOpenWardrobe={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowWardrobe(true);
        }}
        onOpenBag={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowBackpack(true);
        }}
        onTogglePoses={() => {
          setShowMoodMenu(false);
          setShowPosesMenu((v) => !v);
        }}
        onOpenFriends={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowFriendsModal(true);
        }}
        onToggleMood={() => {
          setShowPosesMenu(false);
          setShowMoodMenu((v) => !v);
        }}
        onOpenAchievements={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowAchievements(true);
        }}
        onGoHouse={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          travelToRoom('apartment');
        }}
        onOpenSettings={() => {
          setShowPosesMenu(false);
          setShowMoodMenu(false);
          setShowSettings(true);
        }}
      />

      {/* Modals */}

      {showShop && (
        <ShopModal
          sanil={profile.sanil}
          gems={profile.gems}
          currentAvatar={profile.avatar}
          ownedItems={profile.ownedItems}
          furnitureInventory={profile.furnitureInventory}
          onBuyItem={handleBuyItem}
          onEquipItem={handleEquipItem}
          onOpenCurrencySoon={() => setShowCurrencySoonModal(true)}
          onClose={() => setShowShop(false)}
        />
      )}

      {showFurnitureShop && (
        <FurnitureShopModal
          sanil={profile.sanil}
          gems={profile.gems}
          furnitureInventory={profile.furnitureInventory}
          onBuyItem={handleBuyItem}
          onClose={() => setShowFurnitureShop(false)}
        />
      )}

      {showWardrobe && (
        <WardrobeModal
          playerId={profile.playerId}
          name={profile.name}
          avatar={profile.avatar}
          ownedItems={profile.ownedItems}
          sanil={profile.sanil}
          gems={profile.gems}
          onBuyItem={handleBuyItem}
          onSave={async (_newName, newAvatar) => {
            const res = await saveServerProfile({
              avatar: newAvatar,
            });
            if (!res.ok) {
              sound.playError();
              return res.error;
            }
            skipNextServerSyncRef.current = true;
            localPlayerRef.current.avatar = res.profile.avatar;
            setProfile(res.profile);
            sendMessage({
              type: 'player:avatar',
              avatar: res.profile.avatar,
              name: res.profile.name,
              level: res.profile.level,
              holdingRod: res.profile.equippedRod,
              profileImage: res.profile.profileImage,
              profileColor: res.profile.profileColor,
              bio: res.profile.bio,
            });
            showToast('تم تحديث مظهر شخصيتك!');
            return null;
          }}
          onClose={() => setShowWardrobe(false)}
        />
      )}

      {activeProfilePlayer && (
        <PlayerProfileModal
          player={
            activeProfilePlayer.id === profile.playerId
              ? {
                  ...activeProfilePlayer,
                  role: profile.role,
                  level: profile.level,
                  mood: profile.mood,
                  partnerId: profile.partnerId,
                  partnerName: profile.partnerName,
                  partnerImage: profile.partnerImage,
                  partnerAvatar: profile.partnerAvatar,
                }
              : activeProfilePlayer
          }
          isSelf={activeProfilePlayer.id === profile.playerId}
          viewerRole={profile.role}
          sanil={profile.sanil}
          gems={profile.gems}
          onUpdateProfile={handleUpdateCustomProfile}
          onLinkPartner={async (query) => {
            const res = await linkPartnerByQuery(query);
            if (!res.ok) return res.error;
            skipNextServerSyncRef.current = true;
            setProfile(res.profile);
            localPlayerRef.current.partnerId = res.profile.partnerId;
            localPlayerRef.current.partnerName = res.profile.partnerName;
            localPlayerRef.current.partnerImage = res.profile.partnerImage;
            localPlayerRef.current.partnerAvatar = res.profile.partnerAvatar;
            sendMessage({
              type: 'player:avatar',
              avatar: res.profile.avatar,
              name: res.profile.name,
              level: res.profile.level,
              holdingRod: res.profile.equippedRod,
              profileImage: res.profile.profileImage,
              profileColor: res.profile.profileColor,
              bio: res.profile.bio,
              partnerId: res.profile.partnerId,
              partnerName: res.profile.partnerName,
              partnerImage: res.profile.partnerImage,
              partnerAvatar: res.profile.partnerAvatar,
            });
            showToast(`تم ربط بروفايلك بـ ${res.profile.partnerName}!`);
            return null;
          }}
          onUnlinkPartner={async () => {
            const res = await unlinkPartner();
            if (!res.ok) return res.error;
            skipNextServerSyncRef.current = true;
            setProfile(res.profile);
            localPlayerRef.current.partnerId = undefined;
            localPlayerRef.current.partnerName = undefined;
            localPlayerRef.current.partnerImage = undefined;
            localPlayerRef.current.partnerAvatar = undefined;
            sendMessage({
              type: 'player:avatar',
              avatar: res.profile.avatar,
              name: res.profile.name,
              level: res.profile.level,
              holdingRod: res.profile.equippedRod,
              profileImage: res.profile.profileImage,
              profileColor: res.profile.profileColor,
              bio: res.profile.bio,
            });
            showToast('تم إلغاء الارتباط.');
            return null;
          }}
          onJailPlayer={async (targetId, reason) => {
            const res = await jailPlayerById(targetId, reason);
            if (!res.ok) return res.error || 'تعذر تنفيذ السجن.';
            showToast('تم حظر اللاعب وإرساله إلى السجن.');
            return null;
          }}
          onReportPlayer={async (targetPlayer, reason) => {
            const res = await submitChatReport({
              reportedPlayerId: targetPlayer.id,
              reportedPlayerName: targetPlayer.name,
              messageId: `prof_${Date.now()}`,
              messageText: reason,
              roomId,
              reason,
            });
            if (res.ok) {
              showToast('تم إرسال البلاغ للأدمن والضابط.');
            }
            return res.ok;
          }}
          onOpenAdminPanel={() => setShowAdminPanel(true)}
          onOpenWardrobe={() => setShowWardrobe(true)}
          onLogout={handleLogout}
          onClose={() => setActiveProfilePlayer(null)}
        />
      )}

      {showAdminPanel && profile.role === 'admin' && (
        <AdminPanelModal
          currentPlayerId={profile.playerId}
          onEnterPrison={() => travelToRoom('prison')}
          onSyncSelfRoleOrPlayers={() => void refreshPendingReports(profile.role)}
          onClose={() => setShowAdminPanel(false)}
        />
      )}

      {showOfficerPanel && profile.role === 'officer' && (
        <OfficerPanelModal
          onSyncReports={() => void refreshPendingReports(profile.role)}
          onClose={() => setShowOfficerPanel(false)}
        />
      )}

      {showAchievements && (
        <AchievementsModal
          xp={profile.xp || 0}
          unlockedIds={profile.achievements || []}
          claimedIds={profile.claimedAchievements || []}
          fishCaughtTotal={profile.fishCaughtTotal || 0}
          onClaimAchievement={handleClaimAchievement}
          onClose={() => setShowAchievements(false)}
        />
      )}

      {showBackpack && (
        <BackpackModal
          roomId={roomId}
          inPrison={profile.inPrison}
          sanil={profile.sanil}
          caughtFishEntries={profile.caughtFishEntries || []}
          giftInventory={profile.giftInventory || {}}
          receivedGifts={profile.receivedGifts || []}
          ownedRods={profile.ownedRods || []}
          equippedRod={profile.equippedRod || 'none'}
          onSellFish={handleSellFish}
          onSellAllFish={handleSellAllFish}
          onUseReceivedGift={(entry) => {
            const giftEmoji =
              GIFT_CATALOG.find((g) => g.id === entry.giftId)?.emoji || '🎁';
            triggerPose('happy', `${giftEmoji} شكراً يا ${entry.fromName}!`);
            setShowBackpack(false);
          }}
          onEquipRod={handleEquipRod}
          onOpenGiftModal={() => setShowGiftModal(true)}
          onGoToRestaurant={() => travelToRoom('restaurant')}
          onClose={() => setShowBackpack(false)}
        />
      )}

      {showGiftModal && (
        <GiftModal
          sanil={profile.sanil}
          giftInventory={profile.giftInventory || {}}
          localPlayer={localPlayerRef.current}
          roomPlayers={remotePlayersList}
          onBuyGift={(giftId) => {
            sound.playCoin();
            sendMessage({ type: 'gift:buy', giftId });
          }}
          onSendGift={(giftId, toPlayerId, buyIfEmpty) => {
            sound.playPop();
            sendMessage({ type: 'gift:send', giftId, toPlayerId, buyIfEmpty });
          }}
          onClose={() => setShowGiftModal(false)}
        />
      )}

      {showFriendsModal && (
        <FriendsModal
          selfId={profile.playerId}
          onTeleportToRoom={(targetRoom, friendName) => {
            if (targetRoom === 'prison' && profile.role !== 'admin' && !profile.inPrison) {
              sound.playError();
              showToast(`${friendName} موجود داخل السجن حالياً.`);
              return;
            }
            travelToRoom(targetRoom);
          }}
          onViewFriendProfile={(friend) => {
            setActiveProfilePlayer({
              id: friend.playerId,
              name: friend.name,
              role: friend.role,
              level: friend.level,
              mood: friend.mood,
              roomId: friend.roomId || 'boulevard',
              x: 0,
              y: 0,
              direction: 'SE',
              pose: 'idle',
              avatar: friend.avatar,
              profileImage: friend.profileImage,
              bio: friend.bio,
            });
          }}
          onFriendsChanged={(friendIds) => {
            setProfile((prev) => ({ ...prev, friends: friendIds }));
          }}
          onClose={() => setShowFriendsModal(false)}
        />
      )}

      {showPhoneModal && (
        <PhoneModal
          selfId={profile.playerId}
          selfName={profile.name}
          selfAvatar={profile.avatar}
          selfImage={profile.profileImage}
          onlineFriends={phoneOnlineFriends}
          dmMessages={phoneDmMessages}
          fbPosts={phoneFbPosts}
          blockedIds={phoneBlockedIds}
          onSendDm={(toPlayerId, text, image) => {
            const clientMsgId = `dmc_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
            const target = phoneOnlineFriends.find((f) => f.id === toPlayerId);
            const optimistic: PhoneDirectMessage = {
              id: clientMsgId,
              clientMsgId,
              fromId: profile.playerId,
              fromName: profile.name,
              toId: toPlayerId,
              toName: target?.name || `صديق #${toPlayerId}`,
              text,
              image,
              createdAt: Date.now(),
            };
            setPhoneDmMessages((prev) => [...prev, optimistic].slice(-100));
            sendMessage({ type: 'phone:dm', toPlayerId, text, image, clientMsgId });
            sound.playPop();
          }}
          onBlockUser={(targetId) => {
            sound.playPop();
            sendMessage({ type: 'phone:block', targetId });
          }}
          onUnblockUser={(targetId) => {
            sound.playPop();
            sendMessage({ type: 'phone:unblock', targetId });
          }}
          onRefreshOnline={() => sendMessage({ type: 'phone:get_online' })}
          onPublishFbPost={(text) => {
            sendMessage({ type: 'phone:fb_post', text });
            sound.playPop();
          }}
          onToggleFbLike={(postId) => {
            sendMessage({ type: 'phone:fb_like', postId });
            sound.playPop();
          }}
          onCommentFbPost={(postId, text) => {
            sendMessage({ type: 'phone:fb_comment', postId, text });
            sound.playPop();
          }}
          onClose={() => setShowPhoneModal(false)}
        />
      )}

      {showSettings && (
        <SettingsModal
          profile={profile}
          muted={muted}
          zoom={cameraZoom}
          onChangeZoom={updateZoom}
          onToggleMute={toggleMute}
          onChangeLanguage={(lang) => {
            setProfile((prev) => ({ ...prev, language: lang }));
            showToast(
              lang === 'en' ? 'Language switched to English' : 'تم تغيير اللغة إلى العربية'
            );
          }}
          onUpdateProfileDetails={handleUpdateCustomProfile}
          onNameChanged={(updatedProfile) => {
            skipNextServerSyncRef.current = true;
            setProfile(updatedProfile);
            localPlayerRef.current.name = updatedProfile.name;
            sendMessage({
              type: 'player:avatar',
              avatar: updatedProfile.avatar,
              name: updatedProfile.name,
              level: updatedProfile.level,
              holdingRod: updatedProfile.equippedRod,
              profileImage: updatedProfile.profileImage,
              profileColor: updatedProfile.profileColor,
              bio: updatedProfile.bio,
            });
            showToast(`تم تغيير اسم شخصيتك إلى "${updatedProfile.name}"!`);
          }}
          onOpenAdminPanel={
            profile.role === 'admin' ? () => setShowAdminPanel(true) : undefined
          }
          onOpenOfficerPanel={
            profile.role === 'officer' ? () => setShowOfficerPanel(true) : undefined
          }
          onLogout={handleLogout}
          onClose={() => setShowSettings(false)}
        />
      )}

      {showCurrencySoonModal && (
        <div className="fixed inset-0 z-[60] bg-black/70 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="w-full max-w-sm bg-white text-stone-900 rounded-3xl shadow-2xl border-2 border-[#D4A754] overflow-hidden text-center p-6 space-y-4">
            <div className="w-14 h-14 mx-auto rounded-2xl bg-gradient-to-br from-[#6D101B] to-[#3A050B] border-2 border-[#D4A754] flex items-center justify-center text-[#F6D365] shadow-lg">
              <Sparkles className="w-7 h-7" />
            </div>
            <div className="space-y-1.5">
              <h3 className="text-xl font-extrabold text-[#6D101B]">قريباً ✨</h3>
              <p className="text-xs text-stone-600 leading-relaxed">
                متجر شحن الكوينز والجواهر سيكون متاحاً قريباً! حالياً يمكنك كسب الكوينز عبر العمل في المقهى وبيع الأسماك في المطعم، والجواهر تُكسب من الإنجازات فقط.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowCurrencySoonModal(false)}
              className="w-full py-2.5 rounded-xl bg-[#6D101B] hover:bg-[#520A13] text-white text-xs font-extrabold cursor-pointer flex items-center justify-center gap-1.5"
            >
              <X className="w-4 h-4" />
              <span>حسناً</span>
            </button>
          </div>
        </div>
      )}

      {activeNpc && (
        <NpcDialogModal
          npc={activeNpc}
          sanil={profile.sanil}
          gems={profile.gems}
          ownedRods={profile.ownedRods || []}
          equippedRod={profile.equippedRod || 'none'}
          fishInventory={profile.fishInventory || {}}
          onOpenShop={() => setShowShop(true)}
          onOpenFurnitureShop={() => setShowFurnitureShop(true)}
          onOpenMiniGame={(game) => {
            if (game === 'fishing') {
              openFishingAtBeach();
            } else {
              setActiveMiniGame(game);
            }
          }}
          onBuyRod={handleBuyRod}
          onEquipRod={handleEquipRod}
          onSellFish={handleSellFish}
          onSellAllFish={handleSellAllFish}
          onClose={() => setActiveNpc(null)}
        />
      )}

      {showInviteModal && (
        <InviteFriendsModal
          connected={connected}
          roomId={roomId}
          roomName={currentRoom.name}
          localPlayer={{ ...localPlayerRef.current }}
          remotePlayers={remotePlayersList}
          onSelectPlayer={(p) => setActiveProfilePlayer({ ...p })}
          onClose={() => setShowInviteModal(false)}
        />
      )}

      {activeMiniGame && (
        <MiniGameModal
          game={activeMiniGame}
          avatar={profile.avatar}
          equippedRod={profile.equippedRod || 'none'}
          onEarnSanil={handleEarnSanil}
          onCompleteBaristaShift={(served) =>
            grantXpAndAchievement(served * 5 + 15, 'ach_barista_shift')
          }
          onCatchFish={handleCatchFish}
          onClose={() => {
            setActiveMiniGame(null);
            if (localPlayerRef.current.pose === 'fish') {
              localPlayerRef.current.pose = 'idle';
              setLocalPose('idle');
              sendMessage({ type: 'player:pose', pose: 'idle' });
            }
          }}
        />
      )}
    </div>
  );
}
