export type CharacterId = 'abu_al_quroon' | 'matariq' | 'al_zaaqi' | 'boughaf';

export type Difficulty = 'normal' | 'hardcore';

export type GameMode = 'solo' | 'coop';

export type AppScreen =
  | 'title'
  | 'character_select'
  | 'level_select'
  | 'coop_lobby'
  | 'playing';

export type PlayState = 'playing' | 'paused' | 'victory' | 'gameover';

export interface CharacterMeta {
  id: CharacterId;
  arabicName: string;
  transliteration: string;
  role: string;
  accentHex: string;
  cloakHex: string;
  armorHex: string;
  visorGlowHex: string;
  /** Balanced movement multipliers around 1.0 */
  speedMult: number;
  jumpMult: number;
  dashMult: number;
  airControlMult: number;
  bonusHealthNormal: number;
  stompRadiusBonus: number;
  speedRating: number; // 1-10 display
  jumpRating: number; // 1-10 display
  strikeRating: number; // 1-10 display
  trait: string;
}

export interface RoomPlayer {
  id: string;
  name: string;
  isHost: boolean;
  ready: boolean;
  characterId: CharacterId | null;
  connected: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: 'idle' | 'run' | 'jump' | 'fall' | 'dash' | 'dead' | 'trophy';
  alive: boolean;
  reachedTrophy: boolean;
  deaths: number;
}

export interface RoomSnapshot {
  code: string;
  hostId: string;
  level: number;
  difficulty: Difficulty;
  status: 'lobby' | 'playing' | 'finished';
  players: RoomPlayer[];
  matchSeed: number;
  winnerId: string | null;
  startedAt: number | null;
}

export type ClientWsMessage =
  | { type: 'room:create'; playerName: string }
  | { type: 'room:join'; code: string; playerName: string }
  | { type: 'room:leave' }
  | { type: 'room:ready'; ready: boolean }
  | { type: 'room:config'; level: number; difficulty: Difficulty }
  | { type: 'match:start' }
  | { type: 'match:return_lobby' }
  | {
      type: 'player:sync';
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      state: RoomPlayer['state'];
      alive: boolean;
      deaths: number;
    }
  | { type: 'player:trophy'; elapsedMs: number }
  | { type: 'ping' };

export type ServerWsMessage =
  | { type: 'welcome'; playerId: string }
  | { type: 'room:state'; room: RoomSnapshot }
  | { type: 'room:left' }
  | { type: 'room:error'; message: string }
  | { type: 'match:started'; room: RoomSnapshot }
  | {
      type: 'player:remote';
      playerId: string;
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      state: RoomPlayer['state'];
      alive: boolean;
      deaths: number;
    }
  | { type: 'player:claimed_trophy'; playerId: string; name: string; elapsedMs: number }
  | { type: 'pong' };
