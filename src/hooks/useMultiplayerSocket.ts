import { useCallback, useEffect, useRef, useState } from 'react';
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
  ServerMessage,
  UserRole,
} from '../types/game';
import { sound } from '../utils/sound';

interface UseMultiplayerSocketProps {
  active: boolean;
  playerId: string;
  playerName: string;
  avatar: AvatarAppearance;
  profileImage?: string;
  profileColor?: string;
  bio?: string;
  level?: number;
  holdingRod?: FishingRodId;
  mood?: PlayerMood;
  roomId: RoomId;
  apartmentLayout: FurniturePlacement[];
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
  onRemotePlayerMood?: (playerId: string, mood: PlayerMood) => void;
  onRemotePlayerLeft: (playerId: string) => void;
  onChatMessage: (msg: ChatBubble, historyReset?: ChatBubble[]) => void;
  onApartmentSync?: (layout: FurniturePlacement[]) => void;
  onPlayerJailed?: (reason: string, bannedUntil?: number) => void;
  onPlayerUnjailed?: () => void;
  onAdminReport?: (report: ChatReport) => void;
  onRoomDenied?: (message: string, forcedRoomId: RoomId) => void;
  onAdminAnnouncement?: (announcement: AdminAnnouncement) => void;
  onRoleUpdated?: (role: UserRole) => void;
  onPhoneState?: (
    posts: PhoneFbPost[],
    onlineFriends: PhoneOnlineFriend[],
    dmMessages?: PhoneDirectMessage[],
    blockedIds?: string[]
  ) => void;
  onPhoneOnlineList?: (onlineFriends: PhoneOnlineFriend[]) => void;
  onPhoneDmMessage?: (message: PhoneDirectMessage) => void;
  onPhoneDmError?: (error: string) => void;
  onPhoneBlockedUpdated?: (blockedIds: string[]) => void;
  onPhoneFbPosted?: (post: PhoneFbPost) => void;
  onPhoneFbUpdated?: (post: PhoneFbPost) => void;
  onGiftState?: (
    sanil: number,
    giftInventory: GiftInventory,
    receivedGifts: ReceivedGiftEntry[],
    notice?: string
  ) => void;
  onGiftReceived?: (entry: ReceivedGiftEntry, receivedGifts: ReceivedGiftEntry[]) => void;
  onHouseInvited?: (fromId: string, fromName: string) => void;
}

export function useMultiplayerSocket({
  active,
  playerId,
  playerName,
  avatar,
  profileImage,
  profileColor,
  bio,
  level,
  holdingRod,
  mood,
  roomId,
  apartmentLayout,
  onRoomPlayersSync,
  onRemotePlayerJoined,
  onRemotePlayerMoved,
  onRemotePlayerPosed,
  onRemotePlayerUpdated,
  onRemotePlayerMood,
  onRemotePlayerLeft,
  onChatMessage,
  onApartmentSync,
  onPlayerJailed,
  onPlayerUnjailed,
  onAdminReport,
  onRoomDenied,
  onAdminAnnouncement,
  onRoleUpdated,
  onPhoneState,
  onPhoneOnlineList,
  onPhoneDmMessage,
  onPhoneDmError,
  onPhoneBlockedUpdated,
  onPhoneFbPosted,
  onPhoneFbUpdated,
  onGiftState,
  onGiftReceived,
  onHouseInvited,
}: UseMultiplayerSocketProps) {
  const wsRef = useRef<WebSocket | null>(null);
  const [connected, setConnected] = useState(false);

  const latestPropsRef = useRef({
    playerId,
    playerName,
    avatar,
    profileImage,
    profileColor,
    bio,
    level,
    holdingRod,
    mood,
    roomId,
    apartmentLayout,
    onRoomPlayersSync,
    onRemotePlayerJoined,
    onRemotePlayerMoved,
    onRemotePlayerPosed,
    onRemotePlayerUpdated,
    onRemotePlayerMood,
    onRemotePlayerLeft,
    onChatMessage,
    onApartmentSync,
    onPlayerJailed,
    onPlayerUnjailed,
    onAdminReport,
    onRoomDenied,
    onAdminAnnouncement,
    onRoleUpdated,
    onPhoneState,
    onPhoneOnlineList,
    onPhoneDmMessage,
    onPhoneDmError,
    onPhoneBlockedUpdated,
    onPhoneFbPosted,
    onPhoneFbUpdated,
    onGiftState,
    onGiftReceived,
    onHouseInvited,
  });
  latestPropsRef.current = {
    playerId,
    playerName,
    avatar,
    profileImage,
    profileColor,
    bio,
    level,
    holdingRod,
    mood,
    roomId,
    apartmentLayout,
    onRoomPlayersSync,
    onRemotePlayerJoined,
    onRemotePlayerMoved,
    onRemotePlayerPosed,
    onRemotePlayerUpdated,
    onRemotePlayerMood,
    onRemotePlayerLeft,
    onChatMessage,
    onApartmentSync,
    onPlayerJailed,
    onPlayerUnjailed,
    onAdminReport,
    onRoomDenied,
    onAdminAnnouncement,
    onRoleUpdated,
    onPhoneState,
    onPhoneOnlineList,
    onPhoneDmMessage,
    onPhoneDmError,
    onPhoneBlockedUpdated,
    onPhoneFbPosted,
    onPhoneFbUpdated,
    onGiftState,
    onGiftReceived,
    onHouseInvited,
  };

  const sendMessage = useCallback((msg: ClientMessage) => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }, []);

  useEffect(() => {
    if (!active) return;

    let closedByCleanup = false;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const connect = () => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws`;
      const ws = new WebSocket(url);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnected(true);
        const p = latestPropsRef.current;
        ws.send(
          JSON.stringify({
            type: 'room:join',
            roomId: p.roomId,
            player: {
              id: p.playerId,
              name: p.playerName,
              roomId: p.roomId,
              avatar: p.avatar,
              profileImage: p.profileImage,
              profileColor: p.profileColor,
              bio: p.bio,
              level: p.level,
              holdingRod: p.holdingRod,
              mood: p.mood,
            },
            apartmentLayout:
              p.roomId === 'apartment' ? p.apartmentLayout : undefined,
          } satisfies ClientMessage)
        );
      };

      ws.onmessage = (event) => {
        let msg: ServerMessage;
        try {
          msg = JSON.parse(event.data) as ServerMessage;
        } catch {
          return;
        }
        const handlers = latestPropsRef.current;
        switch (msg.type) {
          case 'room:state':
            handlers.onRoomPlayersSync(msg.players, msg.roomId);
            handlers.onChatMessage(
              {
                id: 'init',
                playerId: '',
                playerName: '',
                text: '',
                roomId: msg.roomId,
                timestamp: 0,
              },
              msg.messages
            );
            if (msg.apartmentLayout && handlers.onApartmentSync) {
              handlers.onApartmentSync(msg.apartmentLayout);
            }
            break;
          case 'player:joined':
            handlers.onRemotePlayerJoined(msg.player);
            break;
          case 'player:moved':
            handlers.onRemotePlayerMoved(msg.playerId, msg.x, msg.y, msg.direction);
            break;
          case 'player:posed':
            handlers.onRemotePlayerPosed(
              msg.playerId,
              msg.pose,
              msg.direction,
              msg.seatId,
              msg.emote,
              msg.emoteUntil
            );
            break;
          case 'player:updated':
            handlers.onRemotePlayerUpdated({
              playerId: msg.playerId,
              avatar: msg.avatar,
              name: msg.name,
              role: msg.role,
              level: msg.level,
              holdingRod: msg.holdingRod,
              mood: msg.mood,
              profileImage: msg.profileImage,
              profileColor: msg.profileColor,
              bio: msg.bio,
              partnerId: msg.partnerId,
              partnerName: msg.partnerName,
              partnerImage: msg.partnerImage,
              partnerAvatar: msg.partnerAvatar,
            });
            break;
          case 'player:mood_updated':
            if (handlers.onRemotePlayerMood) {
              handlers.onRemotePlayerMood(msg.playerId, msg.mood);
            }
            break;
          case 'player:left':
            handlers.onRemotePlayerLeft(msg.playerId);
            break;
          case 'chat:message':
            sound.playPop();
            handlers.onChatMessage(msg.message);
            break;
          case 'apartment:updated':
            if (handlers.onApartmentSync) {
              handlers.onApartmentSync(msg.layout);
            }
            break;
          case 'house:invited':
            sound.playPop();
            if (handlers.onHouseInvited) {
              handlers.onHouseInvited(msg.fromId, msg.fromName);
            }
            break;
          case 'gift:state':
            if (handlers.onGiftState) {
              handlers.onGiftState(
                msg.sanil,
                msg.giftInventory,
                msg.receivedGifts,
                msg.notice
              );
            }
            break;
          case 'gift:received':
            sound.playCoin();
            if (handlers.onGiftReceived) {
              handlers.onGiftReceived(msg.entry, msg.receivedGifts);
            }
            break;
          case 'player:jailed':
            sound.playError();
            if (handlers.onPlayerJailed) {
              handlers.onPlayerJailed(msg.reason, msg.bannedUntil);
            }
            break;
          case 'player:unjailed':
            sound.playCoin();
            if (handlers.onPlayerUnjailed) {
              handlers.onPlayerUnjailed();
            }
            break;
          case 'admin:report':
            sound.playPop();
            if (handlers.onAdminReport) {
              handlers.onAdminReport(msg.report);
            }
            break;
          case 'room:denied':
            sound.playError();
            if (handlers.onRoomDenied) {
              handlers.onRoomDenied(msg.message, msg.forcedRoomId);
            }
            break;
          case 'admin:announcement':
            sound.playCoin();
            if (handlers.onAdminAnnouncement) {
              handlers.onAdminAnnouncement(msg.announcement);
            }
            break;
          case 'role:updated':
            sound.playCoin();
            if (handlers.onRoleUpdated) {
              handlers.onRoleUpdated(msg.role);
            }
            break;
          case 'phone:state':
            if (handlers.onPhoneState) {
              handlers.onPhoneState(
                msg.posts,
                msg.onlineFriends,
                msg.dmMessages,
                msg.blockedIds
              );
            }
            break;
          case 'phone:online_list':
            if (handlers.onPhoneOnlineList) {
              handlers.onPhoneOnlineList(msg.onlineFriends);
            }
            break;
          case 'phone:dm_message':
            sound.playPop();
            if (handlers.onPhoneDmMessage) {
              handlers.onPhoneDmMessage(msg.message);
            }
            break;
          case 'phone:dm_error':
            sound.playError();
            if (handlers.onPhoneDmError) {
              handlers.onPhoneDmError(msg.error);
            }
            break;
          case 'phone:blocked_updated':
            if (handlers.onPhoneBlockedUpdated) {
              handlers.onPhoneBlockedUpdated(msg.blockedIds);
            }
            break;
          case 'phone:fb_posted':
            sound.playPop();
            if (handlers.onPhoneFbPosted) {
              handlers.onPhoneFbPosted(msg.post);
            }
            break;
          case 'phone:fb_updated':
            if (handlers.onPhoneFbUpdated) {
              handlers.onPhoneFbUpdated(msg.post);
            }
            break;
        }
      };

      ws.onclose = () => {
        setConnected(false);
        if (!closedByCleanup) {
          reconnectTimer = setTimeout(connect, 2000);
        }
      };
    };

    connect();

    return () => {
      closedByCleanup = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (wsRef.current) {
        wsRef.current.close();
        wsRef.current = null;
      }
    };
  }, [active]);

  // Send room:join whenever roomId changes while connected
  useEffect(() => {
    if (!active || !connected) return;
    sendMessage({
      type: 'room:join',
      roomId,
      player: {
        id: playerId,
        name: playerName,
        roomId,
        avatar,
        profileImage,
        profileColor,
        bio,
        level,
        holdingRod,
        mood,
      },
      apartmentLayout: roomId === 'apartment' ? apartmentLayout : undefined,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId, active, connected]);

  return { connected, sendMessage };
}
