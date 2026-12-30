import type {
  ClientWsMessage,
  Difficulty,
  RoomPlayer,
  RoomSnapshot,
  ServerWsMessage,
} from '../../shared/types';

export interface MultiplayerCallbacks {
  onConnectionChange?: (connected: boolean) => void;
  onWelcome?: (playerId: string) => void;
  onRoomState?: (room: RoomSnapshot) => void;
  onRoomLeft?: () => void;
  onRoomError?: (message: string) => void;
  onMatchStarted?: (room: RoomSnapshot) => void;
  onRemotePlayer?: (
    playerId: string,
    state: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      state: RoomPlayer['state'];
      alive: boolean;
      deaths: number;
    }
  ) => void;
  onPlayerClaimedTrophy?: (playerId: string, name: string, elapsedMs: number) => void;
}

export class MultiplayerClient {
  private ws: WebSocket | null = null;
  private callbacks: MultiplayerCallbacks = {};
  private playerId: string | null = null;
  private manualClose = false;
  private reconnectTimer: number | null = null;

  public setCallbacks(callbacks: MultiplayerCallbacks): void {
    this.callbacks = callbacks;
  }

  public getPlayerId(): string | null {
    return this.playerId;
  }

  public isConnected(): boolean {
    return this.ws !== null && this.ws.readyState === WebSocket.OPEN;
  }

  public connect(): void {
    if (this.ws && (this.ws.readyState === WebSocket.OPEN || this.ws.readyState === WebSocket.CONNECTING)) {
      return;
    }
    this.manualClose = false;
    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
    const url = `${protocol}//${window.location.host}/ws`;

    const ws = new WebSocket(url);
    this.ws = ws;

    ws.onopen = () => {
      this.callbacks.onConnectionChange?.(true);
    };

    ws.onmessage = (event) => {
      let msg: ServerWsMessage;
      try {
        msg = JSON.parse(event.data as string) as ServerWsMessage;
      } catch {
        return;
      }
      switch (msg.type) {
        case 'welcome':
          this.playerId = msg.playerId;
          this.callbacks.onWelcome?.(msg.playerId);
          break;
        case 'room:state':
          this.callbacks.onRoomState?.(msg.room);
          break;
        case 'room:left':
          this.callbacks.onRoomLeft?.();
          break;
        case 'room:error':
          this.callbacks.onRoomError?.(msg.message);
          break;
        case 'match:started':
          this.callbacks.onMatchStarted?.(msg.room);
          break;
        case 'player:remote':
          this.callbacks.onRemotePlayer?.(msg.playerId, {
            x: msg.x,
            y: msg.y,
            vx: msg.vx,
            vy: msg.vy,
            facing: msg.facing,
            state: msg.state,
            alive: msg.alive,
            deaths: msg.deaths,
          });
          break;
        case 'player:claimed_trophy':
          this.callbacks.onPlayerClaimedTrophy?.(msg.playerId, msg.name, msg.elapsedMs);
          break;
      }
    };

    ws.onclose = () => {
      this.ws = null;
      this.callbacks.onConnectionChange?.(false);
      if (!this.manualClose) {
        this.reconnectTimer = window.setTimeout(() => {
          this.connect();
        }, 2000);
      }
    };

    ws.onerror = () => {
      // handled cleanly by onclose
    };
  }

  public disconnect(): void {
    this.manualClose = true;
    if (this.reconnectTimer !== null) {
      window.clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
  }

  private send(msg: ClientWsMessage): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }

  public createRoom(playerName: string): void {
    this.connect();
    const attempt = () => {
      if (this.isConnected()) {
        this.send({ type: 'room:create', playerName });
      } else {
        window.setTimeout(attempt, 120);
      }
    };
    attempt();
  }

  public joinRoom(code: string, playerName: string): void {
    this.connect();
    const attempt = () => {
      if (this.isConnected()) {
        this.send({ type: 'room:join', code, playerName });
      } else {
        window.setTimeout(attempt, 120);
      }
    };
    attempt();
  }

  public leaveRoom(): void {
    this.send({ type: 'room:leave' });
  }

  public setReady(ready: boolean): void {
    this.send({ type: 'room:ready', ready });
  }

  public configureRoom(level: number, difficulty: Difficulty): void {
    this.send({ type: 'room:config', level, difficulty });
  }

  public startMatch(): void {
    this.send({ type: 'match:start' });
  }

  public returnToLobby(): void {
    this.send({ type: 'match:return_lobby' });
  }

  public syncPlayer(payload: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    state: RoomPlayer['state'];
    alive: boolean;
    deaths: number;
  }): void {
    this.send({ type: 'player:sync', ...payload });
  }

  public claimTrophy(elapsedMs: number): void {
    this.send({ type: 'player:trophy', elapsedMs });
  }
}

export const multiplayerClient = new MultiplayerClient();
