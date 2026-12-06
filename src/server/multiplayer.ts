import type { Server as HttpServer } from 'node:http';
import crypto from 'node:crypto';
import { WebSocketServer, WebSocket } from 'ws';
import type {
  CharacterCustomization,
  MapId,
  MansionMood,
  RemotePlayerState,
  RoomSummary,
  Vec3,
} from '../game/types';
import { getUserById, verifySessionToken } from './store';

interface ConnectedPeer {
  socket: WebSocket;
  userId: string;
  username: string;
  customization: CharacterCustomization;
  mapId: MapId;
  pos: Vec3;
  yaw: number;
  torchOn: boolean;
  isSpeaking: boolean;
}

interface RoomState {
  code: string;
  hostUserId: string;
  hostUsername: string;
  isPrivate: boolean;
  mapId: MapId;
  peers: Map<string, ConnectedPeer>;
  openedDoors: Set<string>;
  collectedItems: Set<string>;
  mansionMood: MansionMood;
  blackoutActive: boolean;
  npcLocations: Record<string, { mapId: MapId; roomId: string; pos: Vec3 }>;
  reflectionSeeds: Record<string, number>; // Per-player divergent mirror reflection seed in THE MAZE
  createdAt: number;
}

const rooms = new Map<string, RoomState>();

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[crypto.randomInt(0, chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

export function listPublicRooms(): RoomSummary[] {
  const list: RoomSummary[] = [];
  for (const room of rooms.values()) {
    if (!room.isPrivate) {
      list.push({
        code: room.code,
        hostUsername: room.hostUsername,
        mapId: room.mapId,
        isPrivate: room.isPrivate,
        playerCount: room.peers.size,
        maxPlayers: 4,
      });
    }
  }
  return list;
}

export function createMultiplayerRoom(
  hostUserId: string,
  hostUsername: string,
  isPrivate: boolean,
  mapId: MapId = 'mansion'
): RoomSummary {
  const code = generateRoomCode();
  const room: RoomState = {
    code,
    hostUserId,
    hostUsername,
    isPrivate,
    mapId,
    peers: new Map(),
    openedDoors: new Set(),
    collectedItems: new Set(),
    mansionMood: 'dormant',
    blackoutActive: false,
    npcLocations: {},
    reflectionSeeds: {},
    createdAt: Date.now(),
  };
  rooms.set(code, room);
  return {
    code: room.code,
    hostUsername: room.hostUsername,
    mapId: room.mapId,
    isPrivate: room.isPrivate,
    playerCount: 0,
    maxPlayers: 4,
  };
}

export function findOrCreatePublicRoom(userId: string, username: string): RoomSummary {
  for (const room of rooms.values()) {
    if (!room.isPrivate && room.peers.size < 4) {
      return {
        code: room.code,
        hostUsername: room.hostUsername,
        mapId: room.mapId,
        isPrivate: false,
        playerCount: room.peers.size,
        maxPlayers: 4,
      };
    }
  }
  return createMultiplayerRoom(userId, username, false, 'mansion');
}

export function getRoomSummary(code: string): RoomSummary | null {
  const room = rooms.get(code.toUpperCase());
  if (!room) return null;
  return {
    code: room.code,
    hostUsername: room.hostUsername,
    mapId: room.mapId,
    isPrivate: room.isPrivate,
    playerCount: room.peers.size,
    maxPlayers: 4,
  };
}

function sendJson(ws: WebSocket, type: string, payload: unknown) {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify({ type, payload }));
  }
}

function broadcastRoom(room: RoomState, type: string, payload: unknown, excludeUserId?: string) {
  const msg = JSON.stringify({ type, payload });
  for (const [uid, peer] of room.peers.entries()) {
    if (uid !== excludeUserId && peer.socket.readyState === WebSocket.OPEN) {
      peer.socket.send(msg);
    }
  }
}

function serializePeers(room: RoomState): RemotePlayerState[] {
  const list: RemotePlayerState[] = [];
  for (const p of room.peers.values()) {
    list.push({
      userId: p.userId,
      username: p.username,
      customization: p.customization,
      mapId: p.mapId,
      pos: p.pos,
      yaw: p.yaw,
      torchOn: p.torchOn,
      isSpeaking: p.isSpeaking,
    });
  }
  return list;
}

export function attachMultiplayerWebSocket(server: HttpServer) {
  const wss = new WebSocketServer({ server, path: '/ws' });

  // Living Mansion background sync tick for active multiplayer rooms
  const shiftTimer = setInterval(() => {
    for (const room of rooms.values()) {
      if (room.peers.size === 0) continue;
      // Periodically toggle subtle blackout or mood pulse across all connected peers
      if (Math.random() < 0.12) {
        room.blackoutActive = !room.blackoutActive;
        broadcastRoom(room, 'world:blackout', { active: room.blackoutActive });
      }
    }
  }, 22000);

  wss.on('close', () => clearInterval(shiftTimer));

  wss.on('connection', async (socket, req) => {
    const url = new URL(req.url || '/ws', 'http://localhost:3000');
    const token = url.searchParams.get('token') || '';
    const roomCode = (url.searchParams.get('room') || '').toUpperCase();

    const userId = verifySessionToken(token);
    if (!userId) {
      sendJson(socket, 'error', { message: 'Authentication required for multiplayer.' });
      socket.close(1008, 'Unauthorized');
      return;
    }

    const user = await getUserById(userId);
    if (!user) {
      socket.close(1008, 'User not found');
      return;
    }

    let room = rooms.get(roomCode);
    if (!room) {
      // Allow reconnect to auto-recreate private room if host returns
      createMultiplayerRoom(user.id, user.username, true, 'mansion');
      // Use exact requested code if missing
      const created = Array.from(rooms.values()).pop()!;
      rooms.delete(created.code);
      created.code = roomCode || created.code;
      rooms.set(created.code, created);
      room = created;
    }

    if (room.peers.size >= 4 && !room.peers.has(user.id)) {
      sendJson(socket, 'error', { message: 'Room is full.' });
      socket.close(1008, 'Room full');
      return;
    }

    const reflectionSeed = room.reflectionSeeds[user.id] ?? crypto.randomInt(100, 9999);
    room.reflectionSeeds[user.id] = reflectionSeed;

    const peer: ConnectedPeer = {
      socket,
      userId: user.id,
      username: user.username,
      customization: user.customization,
      mapId: room.mapId,
      pos: { x: 0, y: 0, z: 6 },
      yaw: 0,
      torchOn: true,
      isSpeaking: false,
    };
    room.peers.set(user.id, peer);

    // Send full authoritative initial state sync
    sendJson(socket, 'world:sync', {
      roomCode: room.code,
      mapId: room.mapId,
      peers: serializePeers(room),
      openedDoors: Array.from(room.openedDoors),
      collectedItems: Array.from(room.collectedItems),
      mansionMood: room.mansionMood,
      blackoutActive: room.blackoutActive,
      reflectionSeed, // Unique per-player mirror divergence seed in THE MAZE
    });

    broadcastRoom(
      room,
      'player:joined',
      {
        userId: peer.userId,
        username: peer.username,
        customization: peer.customization,
        mapId: peer.mapId,
        pos: peer.pos,
        yaw: peer.yaw,
        torchOn: peer.torchOn,
      },
      user.id
    );

    socket.on('message', (raw) => {
      try {
        const msg = JSON.parse(raw.toString()) as { type: string; payload?: Record<string, unknown> };
        const p = msg.payload || {};

        if (msg.type === 'player:move') {
          const pos = p.pos as Vec3 | undefined;
          if (pos && typeof pos.x === 'number' && typeof pos.y === 'number' && typeof pos.z === 'number') {
            peer.pos = {
              x: Math.max(-200, Math.min(200, pos.x)),
              y: Math.max(-50, Math.min(80, pos.y)),
              z: Math.max(-200, Math.min(200, pos.z)),
            };
          }
          if (typeof p.yaw === 'number') peer.yaw = p.yaw;
          if (typeof p.mapId === 'string') peer.mapId = p.mapId as MapId;
          if (typeof p.torchOn === 'boolean') peer.torchOn = p.torchOn;
          if (typeof p.isSpeaking === 'boolean') peer.isSpeaking = p.isSpeaking;

          broadcastRoom(
            room!,
            'player:moved',
            {
              userId: peer.userId,
              username: peer.username,
              customization: peer.customization,
              mapId: peer.mapId,
              pos: peer.pos,
              yaw: peer.yaw,
              torchOn: peer.torchOn,
              isSpeaking: peer.isSpeaking,
            },
            peer.userId
          );
        } else if (msg.type === 'world:interact') {
          const action = String(p.action || '');
          const targetId = String(p.targetId || '');
          if (action === 'open_door' && targetId) {
            room!.openedDoors.add(targetId);
          } else if (action === 'collect_item' && targetId) {
            room!.collectedItems.add(targetId);
          } else if (action === 'change_map' && typeof p.mapId === 'string') {
            room!.mapId = p.mapId as MapId;
          } else if (action === 'mood_shift' && typeof p.mood === 'string') {
            room!.mansionMood = p.mood as MansionMood;
          }
          broadcastRoom(room!, 'world:event', {
            byUserId: peer.userId,
            byUsername: peer.username,
            action,
            targetId,
            extra: p.extra || null,
          });
        } else if (msg.type === 'voice:signal') {
          // Relay WebRTC signaling strictly to targeted peer in same room
          const targetUserId = String(p.targetUserId || '');
          const targetPeer = room!.peers.get(targetUserId);
          if (targetPeer) {
            sendJson(targetPeer.socket, 'voice:signal', {
              fromUserId: peer.userId,
              signal: p.signal,
            });
          }
        } else if (msg.type === 'voice:audio') {
          // Relay proximity voice PCM/opus frame with sender coordinates
          broadcastRoom(
            room!,
            'voice:audio',
            {
              fromUserId: peer.userId,
              pos: peer.pos,
              mapId: peer.mapId,
              data: p.data,
            },
            peer.userId
          );
        } else if (msg.type === 'chat:message') {
          const text = String(p.text || '').trim().slice(0, 220);
          if (text) {
            broadcastRoom(room!, 'chat:message', {
              userId: peer.userId,
              username: peer.username,
              text,
              timestamp: Date.now(),
            });
          }
        }
      } catch {
        // Ignore malformed socket frames
      }
    });

    socket.on('close', () => {
      if (!room) return;
      room.peers.delete(user.id);
      broadcastRoom(room, 'player:left', { userId: user.id, username: user.username });
      if (room.peers.size === 0) {
        // Keep room briefly or prune empty public rooms
        setTimeout(() => {
          const r = rooms.get(room!.code);
          if (r && r.peers.size === 0) {
            rooms.delete(r.code);
          }
        }, 60000);
      }
    });
  });
}
