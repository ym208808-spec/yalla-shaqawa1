export type RoomId =
  | 'boulevard'
  | 'beach'
  | 'harbor'
  | 'garden'
  | 'cinema_lobby'
  | 'cinema_hall'
  | 'cafe'
  | 'boutique'
  | 'furniture_shop'
  | 'restaurant'
  | 'apartment'
  | 'prison';

export type UserRole = 'player' | 'officer' | 'admin';

export type Direction = 'SE' | 'SW' | 'NE' | 'NW';

export type AvatarPose =
  | 'idle'
  | 'walk'
  | 'sit'
  | 'dance'
  | 'wave'
  | 'cry'
  | 'fish'
  | 'laugh'
  | 'happy'
  | 'sleep';

export type PlayerMood =
  | 'none'
  | 'happy'
  | 'sad'
  | 'sleeping'
  | 'busy'
  | 'in_love'
  | 'hungry';

export type GiftId = 'rose' | 'heart' | 'gift_box' | 'chocolate';

export type GiftInventory = Partial<Record<GiftId, number>>;

export interface ReceivedGiftEntry {
  id: string;
  giftId: GiftId;
  giftName: string;
  fromId: string;
  fromName: string;
  receivedAt: number;
}

export interface ApartmentTheme {
  wallLeft: string;
  wallRight: string;
  floorColor: string;
}

export type FishingRodId = 'none' | 'wood' | 'gold';

export type FishInventory = Record<string, number>;

export interface CaughtFishEntry {
  id: string;
  speciesId: string;
  caughtAt: number;
}

export interface AdminAuditLog {
  id: string;
  action: 'jail' | 'unjail' | 'set_role' | 'reset_link';
  adminId: string;
  adminName: string;
  targetId: string;
  targetName?: string;
  reason: string;
  reportId?: string;
  createdAt: number;
}

export type CharacterGender = 'girl' | 'boy';

export type HairStyle =
  // 11 Girl hairstyles
  | 'girl_curly_bow'
  | 'girl_scrunchie'
  | 'girl_side_braid'
  | 'girl_bob_clip'
  | 'girl_twin_buns'
  | 'girl_flower_wavy'
  | 'girl_pigtail_bows'
  | 'girl_high_bun'
  | 'girl_long_straight'
  | 'girl_high_ponytail'
  | 'girl_curly_full'
  // 9 Boy hairstyles
  | 'boy_spiky_fade'
  | 'boy_messy_wavy'
  | 'boy_bowl'
  | 'boy_curly_afro'
  | 'boy_side_braids'
  | 'boy_cornrows'
  | 'boy_cap'
  | 'boy_side_part'
  | 'boy_smooth_long';

export type AccessoryId = 'none' | 'sunglasses' | 'headphones' | 'scarf' | 'crown';

export type TopStyleId =
  // Girl tops & dresses
  | 'girl_blue_bolero'
  | 'girl_pink_cargo'
  | 'girl_school_blazer'
  | 'girl_grey_pink_hoodie'
  | 'girl_denim_jacket_tee'
  | 'girl_pink_track_zip'
  | 'girl_yellow_dress'
  | 'girl_pink_flower_dress'
  | 'girl_winter_scarf'
  | 'girl_leather_jacket'
  | 'girl_green_dress'
  | 'girl_purple_tracksuit'
  | 'girl_denim_overall'
  | 'girl_red_polka_dress'
  // Boy tops
  | 'boy_black_hoodie_cargo'
  | 'boy_casual_olive'
  | 'boy_denim_jacket'
  | 'boy_formal_suit'
  | 'boy_green_track_top'
  | 'boy_red_tee'
  | 'boy_blue_hoodie'
  | 'boy_beach_set'
  | 'boy_white_khaki'
  | 'boy_winter_fur'
  | 'boy_soccer_10'
  | 'boy_orange_hoodie'
  | 'boy_yellow_shorts';

export type BottomStyleId =
  | 'bottom_blue_denim_shorts'
  | 'bottom_blue_cargo'
  | 'bottom_black_cargo'
  | 'bottom_school_plaid_skirt'
  | 'bottom_black_pants'
  | 'bottom_pink_track_pants'
  | 'bottom_purple_track_pants'
  | 'bottom_green_track_pants'
  | 'bottom_brown_cargo'
  | 'bottom_beige_chino'
  | 'bottom_suit_navy_pants'
  | 'bottom_blue_track_pants'
  | 'bottom_black_shorts'
  | 'bottom_khaki_pants'
  | 'bottom_denim_overall_pants'
  | 'bottom_winter_leggings'
  | 'bottom_beach_shorts'
  | 'bottom_soccer_shorts'
  | 'bottom_yellow_shorts';

export type FaceStyleId = 'round' | 'oval' | 'cute' | 'cool';

export type ShoeStyleId = 'sneaker' | 'boots' | 'heels' | 'classic';

export interface AvatarAppearance {
  gender: CharacterGender;
  skinTone: string;
  faceStyle?: FaceStyleId;
  hairStyle: HairStyle;
  hairColor: string;
  topId: TopStyleId;
  bottomId?: BottomStyleId;
  topColor: string;
  bottomColor: string;
  shoeColor: string;
  shoeStyle?: ShoeStyleId;
  accessoryId: AccessoryId;
  glassesId?: string;
  bagId?: string;
  capId?: string;
}

export interface PlayerState {
  id: string;
  name: string;
  role?: UserRole;
  inPrison?: boolean;
  roomId: RoomId;
  x: number;
  y: number;
  targetX?: number;
  targetY?: number;
  direction: Direction;
  pose: AvatarPose;
  seatId?: string;
  emote?: string;
  emoteUntil?: number;
  avatar: AvatarAppearance;
  level?: number;
  holdingRod?: FishingRodId;
  holdingPopcorn?: boolean;
  mood?: PlayerMood;
  profileImage?: string;
  profileColor?: string;
  bio?: string;
  partnerId?: string;
  partnerName?: string;
  partnerImage?: string;
  partnerAvatar?: AvatarAppearance;
}

export interface ChatBubble {
  id: string;
  clientMsgId?: string;
  playerId: string;
  playerName: string;
  text: string;
  roomId: RoomId;
  timestamp: number;
}

export type TileType =
  | 'cobble'
  | 'grass'
  | 'water'
  | 'sand'
  | 'wood'
  | 'marble'
  | 'carpet'
  | 'pier'
  | 'asphalt'
  | 'crosswalk'
  | 'prison_floor'
  | 'void';

export type PropType =
  | 'fountain'
  | 'palm'
  | 'park_tree'
  | 'christmas_tree'
  | 'flower_bed'
  | 'bench'
  | 'lamppost'
  | 'cafe_table'
  | 'cafe_counter'
  | 'espresso_machine'
  | 'jukebox'
  | 'booth_seat'
  | 'mannequin'
  | 'mirror'
  | 'clothing_rack'
  | 'cash_register'
  | 'fitting_room'
  | 'shelf_clothes'
  | 'umbrella'
  | 'lounger'
  | 'lifeguard_tower'
  | 'portal_sign'
  | 'sofa_velvet'
  | 'table_coffee'
  | 'plant_palm'
  | 'lamp_floor'
  | 'rug_persian'
  | 'arcade_retro'
  | 'bookshelf'
  | 'bed_cozy'
  | 'window_curtain'
  | 'guitar_stand'
  | 'wall_clock'
  | 'fridge_retro'
  | 'vanity_dresser'
  | 'door_wood'
  | 'armchair_red'
  | 'tv_flat'
  | 'chair_wood'
  | 'wall_gears'
  | 'statue_art'
  | 'bathtub_white'
  | 'wardrobe_wood'
  | 'mystery_crate'
  | 'prison_bars'
  | 'seafood_counter'
  | 'restaurant_grill'
  | 'aquarium'
  | 'hedge'
  | 'street_sign'
  | 'beach_stairs'
  | 'fishing_boat';

export interface RoomProp {
  id: string;
  type: PropType;
  x: number;
  y: number;
  rotation?: 0 | 1 | 2 | 3;
  walkable?: boolean;
  sittable?: boolean;
  seatDirection?: Direction;
  label?: string;
  interactAction?:
    | { type: 'portal'; targetRoom: RoomId; requiresTicket?: boolean }
    | { type: 'minigame'; game: 'barista' | 'fishing' }
    | { type: 'shop' }
    | { type: 'furniture_shop' }
    | { type: 'jukebox' }
    | { type: 'cinema_booth' }
    | { type: 'cinema_popcorn' }
    | { type: 'cinema_screen' };
}

export interface RoomNpc {
  id: string;
  name: string;
  role: string;
  x: number;
  y: number;
  direction: Direction;
  avatar: AvatarAppearance;
  greeting: string;
  action: 'barista' | 'shopkeeper' | 'furniture_stylist' | 'fisher' | 'chef' | 'cinema_clerk';
}

export interface CinemaVideoState {
  videoId: string;
  title?: string;
  startedBy: string;
  startedAt: number;
}

export interface RoomSceneImage {
  src: string;
  worldRect: { x: number; y: number; w: number; h: number };
  hideBottomRightBadges?: boolean;
}

export interface RoomDefinition {
  id: RoomId;
  name: string;
  subtitle: string;
  width: number;
  height: number;
  projection?: 'iso' | 'ortho';
  sceneImage?: RoomSceneImage;
  ambientTop: string;
  ambientBottom: string;
  wallColorLeft: string;
  wallColorRight: string;
  hasWalls: boolean;
  spawnX: number;
  spawnY: number;
  tiles: TileType[][];
  props: RoomProp[];
  npcs: RoomNpc[];
}

export interface FurniturePlacement {
  instanceId: string;
  itemId: string;
  x: number;
  y: number;
  rotation: 0 | 1 | 2 | 3;
}

export type FurnitureGroupId =
  | 'bed'
  | 'window'
  | 'guitar'
  | 'clock'
  | 'fridge'
  | 'vanity'
  | 'door'
  | 'sofa'
  | 'tv'
  | 'table'
  | 'chair'
  | 'lamp'
  | 'rug'
  | 'plant'
  | 'gears'
  | 'statue'
  | 'bathtub'
  | 'wardrobe'
  | 'mystery';

export interface ShopItem {
  id: string;
  name: string;
  category:
    | 'top'
    | 'bottom'
    | 'hair'
    | 'accessory'
    | 'glasses'
    | 'bag'
    | 'cap'
    | 'shoes'
    | 'furniture';
  furnitureGroup?: FurnitureGroupId;
  gender?: CharacterGender | 'unisex';
  price: number;
  currency?: 'coins' | 'gems';
  description: string;
  createdAt?: number;
  propType?: PropType;
  topStyle?: TopStyleId;
  bottomStyle?: BottomStyleId;
  hairStyle?: HairStyle;
  accessoryId?: AccessoryId;
  glassesId?: string;
  bagId?: string;
  capId?: string;
  shoeStyle?: ShoeStyleId;
  defaultColor?: string;
  walkable?: boolean;
  sittable?: boolean;
}

export interface SaveProfile {
  playerId: string;
  name: string;
  sanil: number;
  gems: number;
  role: UserRole;
  inPrison?: boolean;
  banReason?: string;
  bannedUntil?: number;
  avatar: AvatarAppearance;
  profileImage?: string;
  profileColor?: string;
  bio?: string;
  partnerId?: string;
  partnerName?: string;
  partnerImage?: string;
  partnerAvatar?: AvatarAppearance;
  ownedItems: string[];
  furnitureInventory: string[];
  apartmentLayout: FurniturePlacement[];
  apartmentTheme?: ApartmentTheme;
  dailyBonusLastClaimed?: string;
  questsCompleted: string[];
  level: number;
  xp: number;
  achievements: string[];
  claimedAchievements?: string[];
  ownedRods: FishingRodId[];
  equippedRod: FishingRodId;
  fishInventory: FishInventory;
  caughtFishEntries?: CaughtFishEntry[];
  fishCaughtTotal?: number;
  giftInventory?: GiftInventory;
  receivedGifts?: ReceivedGiftEntry[];
  friends?: string[];
  blockedIds?: string[];
  mood?: PlayerMood;
  language?: 'ar' | 'en';
  previousNames?: string[];
  createdAt?: number;
  lastLoginAt?: number;
  announcementPersona?: {
    name: string;
    image?: string;
  };
}

export interface ChatReport {
  id: string;
  reporterId: string;
  reporterName: string;
  reportedPlayerId: string;
  reportedPlayerName: string;
  messageId: string;
  messageText: string;
  roomId: RoomId;
  reason: string;
  status: 'pending' | 'actioned' | 'dismissed';
  createdAt: number;
}

export interface ModerationPlayerSummary {
  playerId: string;
  name: string;
  email: string; // Always masked on server (e.g. e***@g***.com)
  isRootAdmin?: boolean;
  role: UserRole;
  inPrison: boolean;
  banReason?: string;
  bannedUntil?: number;
  sanil: number;
  gems: number;
  level?: number;
  previousNames?: string[];
  createdAt?: number;
  lastLoginAt?: number;
  online: boolean;
}

export interface AuthSessionInfo {
  email: string;
  profile: SaveProfile;
  token?: string;
}

export interface AdminAnnouncement {
  id: string;
  senderId: string;
  senderName: string;
  senderAvatar: AvatarAppearance;
  senderImage?: string;
  text: string;
  createdAt: number;
}

export interface PhoneOnlineFriend {
  id: string;
  name: string;
  role?: UserRole;
  level?: number;
  roomId: RoomId;
  avatar: AvatarAppearance;
  profileImage?: string;
}

export interface FriendSearchResult {
  playerId: string;
  name: string;
  level: number;
  bio?: string;
  role?: UserRole;
  avatar: AvatarAppearance;
  profileImage?: string;
  profileColor?: string;
  mood?: PlayerMood;
  online: boolean;
  roomId?: RoomId;
  isFriend: boolean;
}

export interface PhoneDirectMessage {
  id: string;
  clientMsgId?: string;
  fromId: string;
  fromName: string;
  toId: string;
  toName: string;
  text: string;
  image?: string;
  createdAt: number;
}

export interface PhoneFbComment {
  id: string;
  authorId: string;
  authorName: string;
  text: string;
  createdAt: number;
}

export interface PhoneFbPost {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: AvatarAppearance;
  authorImage?: string;
  authorRole?: UserRole;
  text: string;
  likes: string[];
  comments: PhoneFbComment[];
  createdAt: number;
}

export type ClientMessage =
  | {
      type: 'room:join';
      roomId: RoomId;
      player: Omit<PlayerState, 'x' | 'y' | 'direction' | 'pose'>;
      apartmentLayout?: FurniturePlacement[];
    }
  | {
      type: 'player:move';
      x: number;
      y: number;
      direction: Direction;
    }
  | {
      type: 'player:pose';
      pose: AvatarPose;
      direction?: Direction;
      seatId?: string;
      emote?: string;
    }
  | {
      type: 'player:chat';
      text: string;
      clientMsgId?: string;
    }
  | {
      type: 'player:avatar';
      avatar: AvatarAppearance;
      name: string;
      holdingRod?: FishingRodId;
      holdingPopcorn?: boolean;
      level?: number;
      mood?: PlayerMood;
      profileImage?: string;
      profileColor?: string;
      bio?: string;
      partnerId?: string;
      partnerName?: string;
      partnerImage?: string;
      partnerAvatar?: AvatarAppearance;
    }
  | {
      type: 'player:mood';
      mood: PlayerMood;
    }
  | {
      type: 'apartment:update';
      layout: FurniturePlacement[];
    }
  | {
      type: 'house:invite';
      toPlayerId: string;
    }
  | {
      type: 'gift:buy';
      giftId: GiftId;
    }
  | {
      type: 'gift:send';
      giftId: GiftId;
      toPlayerId: string;
      buyIfEmpty?: boolean;
    }
  | {
      type: 'admin:announce';
      text: string;
      senderName?: string;
      senderImage?: string;
    }
  | {
      type: 'cinema:set_video';
      videoId: string | null;
      title?: string;
    }
  | {
      type: 'phone:dm';
      toPlayerId: string;
      text: string;
      image?: string;
      clientMsgId?: string;
    }
  | {
      type: 'phone:block';
      targetId: string;
    }
  | {
      type: 'phone:unblock';
      targetId: string;
    }
  | {
      type: 'phone:fb_post';
      text: string;
    }
  | {
      type: 'phone:fb_like';
      postId: string;
    }
  | {
      type: 'phone:fb_comment';
      postId: string;
      text: string;
    }
  | {
      type: 'phone:get_online';
    };

export type ServerMessage =
  | {
      type: 'room:state';
      roomId: RoomId;
      players: PlayerState[];
      messages: ChatBubble[];
      apartmentLayout?: FurniturePlacement[];
      cinemaVideo?: CinemaVideoState | null;
    }
  | {
      type: 'player:joined';
      player: PlayerState;
    }
  | {
      type: 'player:moved';
      playerId: string;
      x: number;
      y: number;
      direction: Direction;
    }
  | {
      type: 'player:posed';
      playerId: string;
      pose: AvatarPose;
      direction?: Direction;
      seatId?: string;
      emote?: string;
      emoteUntil?: number;
    }
  | {
      type: 'player:updated';
      playerId: string;
      avatar: AvatarAppearance;
      name: string;
      role?: UserRole;
      level?: number;
      holdingRod?: FishingRodId;
      holdingPopcorn?: boolean;
      mood?: PlayerMood;
      profileImage?: string;
      profileColor?: string;
      bio?: string;
      partnerId?: string;
      partnerName?: string;
      partnerImage?: string;
      partnerAvatar?: AvatarAppearance;
    }
  | {
      type: 'player:mood_updated';
      playerId: string;
      mood: PlayerMood;
    }
  | {
      type: 'player:left';
      playerId: string;
    }
  | {
      type: 'chat:message';
      message: ChatBubble;
    }
  | {
      type: 'apartment:updated';
      layout: FurniturePlacement[];
    }
  | {
      type: 'house:invited';
      fromId: string;
      fromName: string;
    }
  | {
      type: 'gift:state';
      sanil: number;
      giftInventory: GiftInventory;
      receivedGifts: ReceivedGiftEntry[];
      notice?: string;
    }
  | {
      type: 'gift:received';
      entry: ReceivedGiftEntry;
      receivedGifts: ReceivedGiftEntry[];
    }
  | {
      type: 'player:jailed';
      reason: string;
      bannedUntil?: number;
    }
  | {
      type: 'player:unjailed';
    }
  | {
      type: 'admin:report';
      report: ChatReport;
    }
  | {
      type: 'room:denied';
      message: string;
      forcedRoomId: RoomId;
    }
  | {
      type: 'admin:announcement';
      announcement: AdminAnnouncement;
    }
  | {
      type: 'cinema:video_updated';
      roomId: RoomId;
      cinemaVideo: CinemaVideoState | null;
    }
  | {
      type: 'role:updated';
      role: UserRole;
    }
  | {
      type: 'phone:state';
      posts: PhoneFbPost[];
      onlineFriends: PhoneOnlineFriend[];
      dmMessages?: PhoneDirectMessage[];
      blockedIds?: string[];
    }
  | {
      type: 'phone:online_list';
      onlineFriends: PhoneOnlineFriend[];
    }
  | {
      type: 'phone:dm_message';
      message: PhoneDirectMessage;
    }
  | {
      type: 'phone:dm_error';
      error: string;
    }
  | {
      type: 'phone:blocked_updated';
      blockedIds: string[];
    }
  | {
      type: 'phone:fb_posted';
      post: PhoneFbPost;
    }
  | {
      type: 'phone:fb_updated';
      post: PhoneFbPost;
    };
