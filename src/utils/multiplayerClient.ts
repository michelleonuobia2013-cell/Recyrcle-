import type { MapId, MansionMood, RemotePlayerState, Vec3 } from '../game/types';

export interface MultiplayerEvents {
  onStatus: (status: 'disconnected' | 'connecting' | 'connected' | 'reconnecting') => void;
  onSync: (payload: {
    roomCode: string;
    mapId: MapId;
    peers: RemotePlayerState[];
    openedDoors: string[];
    collectedItems: string[];
    mansionMood: MansionMood;
    blackoutActive: boolean;
    reflectionSeed: number;
  }) => void;
  onPeerUpdate: (peer: RemotePlayerState) => void;
  onPeerLeft: (userId: string) => void;
  onWorldEvent: (ev: {
    byUserId: string;
    byUsername: string;
    action: string;
    targetId: string;
    extra: Record<string, unknown> | null;
  }) => void;
  onBlackout: (active: boolean) => void;
  onChat: (msg: { userId: string; username: string; text: string; timestamp: number }) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private token: string;
  private roomCode: string;
  private events: MultiplayerEvents;
  private closedManually = false;
  private reconnectAttempts = 0;
  private reconnectTimer: number | null = null;

  constructor(token: string, roomCode: string, events: MultiplayerEvents) {
    this.token = token;
    this.roomCode = roomCode.toUpperCase();
    this.events = events;
    this.connect();
  }

  private connect() {
    if (this.closedManually) return;
    this.events.onStatus(this.reconnectAttempts > 0 ? 'reconnecting' : 'connecting');

    const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${proto}//${window.location.host}/ws?token=${encodeURIComponent(this.token)}&room=${encodeURIComponent(this.roomCode)}`;
    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.reconnectAttempts = 0;
      this.events.onStatus('connected');
    };

    ws.onmessage = (ev) => {
      try {
        const msg = JSON.parse(String(ev.data)) as { type: string; payload: any };
        switch (msg.type) {
          case 'world:sync':
            this.events.onSync(msg.payload);
            break;
          case 'player:joined':
          case 'player:moved':
            this.events.onPeerUpdate(msg.payload);
            break;
          case 'player:left':
            this.events.onPeerLeft(msg.payload.userId);
            break;
          case 'world:event':
            this.events.onWorldEvent(msg.payload);
            break;
          case 'world:blackout':
            this.events.onBlackout(Boolean(msg.payload.active));
            break;
          case 'chat:message':
            this.events.onChat(msg.payload);
            break;
        }
      } catch {
        // Ignore malformed server frame
      }
    };

    ws.onclose = () => {
      this.ws = null;
      if (this.closedManually) {
        this.events.onStatus('disconnected');
        return;
      }
      this.events.onStatus('reconnecting');
      this.reconnectAttempts += 1;
      const delay = Math.min(8000, 1000 * Math.pow(1.5, this.reconnectAttempts));
      this.reconnectTimer = window.setTimeout(() => this.connect(), delay);
    };
  }

  public sendMove(mapId: MapId, pos: Vec3, yaw: number, torchOn: boolean, isSpeaking = false) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'player:move',
          payload: { mapId, pos, yaw, torchOn, isSpeaking },
        })
      );
    }
  }

  public sendInteract(action: string, targetId: string, extra?: Record<string, unknown>) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(
        JSON.stringify({
          type: 'world:interact',
          payload: { action, targetId, mapId: extra?.mapId, extra },
        })
      );
    }
  }

  public sendChat(text: string) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ type: 'chat:message', payload: { text } }));
    }
  }

  public disconnect() {
    this.closedManually = true;
    if (this.reconnectTimer !== null) {
      clearTimeout(this.reconnectTimer);
    }
    this.ws?.close();
    this.ws = null;
  }
}
