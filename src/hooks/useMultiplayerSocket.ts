import type {
  AdminAnnouncement,
  AvatarAppearance,
  AvatarPose,
  ChatBubble,
  ChatReport,
  ClientMessage,
  Direction,
  FishingRodId,
  FurniturePlacement,
  GiftInventory,
  PhoneDirectMessage,
  PhoneFbPost,
  PhoneOnlineFriend,
  PlayerMood,
  PlayerState,
  ReceivedGiftEntry,
  RoomId,
  UserRole,
} from '../types/game';

interface LocalSocketOptions {
  [key: string]: unknown;
  onRoomPlayersSync: (players: PlayerState[], serverRoomId: RoomId) => void;
  onRemotePlayerJoined: (player: PlayerState) => void;
  onRemotePlayerMoved: (playerId: string, x: number, y: number, direction: Direction) => void;
  onRemotePlayerPosed: (
    playerId: string,
    pose: AvatarPose,
    direction?: Direction,
    seatId?: string,
    emote?: string,
    emoteUntil?: number
  ) => void;
  onRemotePlayerUpdated: (payload: {
    playerId: string;
    avatar: AvatarAppearance;
    name: string;
    role?: UserRole;
    level?: number;
    holdingRod?: FishingRodId;
    mood?: PlayerMood;
    profileImage?: string;
    profileColor?: string;
    bio?: string;
    partnerId?: string;
    partnerName?: string;
    partnerImage?: string;
    partnerAvatar?: AvatarAppearance;
  }) => void;
  onRemotePlayerMood: (playerId: string, mood: PlayerMood) => void;
  onRemotePlayerLeft: (playerId: string) => void;
  onChatMessage: (msg: ChatBubble, historyReset?: ChatBubble[]) => void;
  onPlayerJailed: (reason: string, bannedUntil?: number) => void;
  onPlayerUnjailed: () => void;
  onAdminReport: (report: ChatReport) => void;
  onRoomDenied: (message: string, forcedRoomId: RoomId) => void;
  onAdminAnnouncement: (announcement: AdminAnnouncement) => void;
  onRoleUpdated: (role: UserRole) => void;
  onPhoneState: (
    posts: PhoneFbPost[],
    onlineFriends: PhoneOnlineFriend[],
    dmMessages?: PhoneDirectMessage[],
    blockedIds?: string[]
  ) => void;
  onPhoneOnlineList: (onlineFriends: PhoneOnlineFriend[]) => void;
  onPhoneDmMessage: (message: PhoneDirectMessage) => void;
  onPhoneDmError: (error: string) => void;
  onPhoneBlockedUpdated: (blockedIds: string[]) => void;
  onPhoneFbPosted: (post: PhoneFbPost) => void;
  onPhoneFbUpdated: (post: PhoneFbPost) => void;
  onGiftState: (
    sanil: number,
    giftInventory: GiftInventory,
    receivedGifts: ReceivedGiftEntry[],
    notice?: string
  ) => void;
  onGiftReceived: (entry: ReceivedGiftEntry, receivedGifts: ReceivedGiftEntry[]) => void;
  onHouseInvited: (fromId: string, fromName: string) => void;
}

export function useMultiplayerSocket(_options: LocalSocketOptions) {
  const sendMessage = (_message: ClientMessage) => undefined;
  return { connected: false, sendMessage };
}
