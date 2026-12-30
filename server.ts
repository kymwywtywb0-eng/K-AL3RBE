import http from 'http';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import { assignUniqueCharacters } from './shared/characters';
import type {
  ClientWsMessage,
  Difficulty,
  RoomPlayer,
  RoomSnapshot,
  ServerWsMessage,
} from './shared/types';

const PORT = Number(process.env.PORT || 3000);
const MAX_PLAYERS_PER_ROOM = 4;
const MAX_ROOMS = 200;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;
const ROOM_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

interface InternalRoom extends RoomSnapshot {
  lastActiveAt: number;
  sockets: Map<string, WebSocket>;
}

const rooms = new Map<string, InternalRoom>();
const clientMeta = new WeakMap<WebSocket, { playerId: string; roomCode: string | null }>();

function safeName(raw: unknown): string {
  if (typeof raw !== 'string') return 'Warrior';
  const cleaned = raw.replace(/[\x00-\x1f\x7f<>]/g, '').trim().slice(0, 18);
  return cleaned || 'Warrior';
}

function safeRoomCode(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  return raw.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
}

function safeDifficulty(raw: unknown): Difficulty {
  return raw === 'hardcore' ? 'hardcore' : 'normal';
}

function safeLevel(raw: unknown): number {
  const n = typeof raw === 'number' ? Math.floor(raw) : 1;
  if (!Number.isFinite(n)) return 1;
  return Math.max(1, Math.min(100, n));
}

function generateRoomCode(): string {
  for (let attempt = 0; attempt < 40; attempt++) {
    let code = '';
    const bytes = crypto.randomBytes(5);
    for (let i = 0; i < 5; i++) {
      code += ROOM_CODE_ALPHABET[bytes[i] % ROOM_CODE_ALPHABET.length];
    }
    if (!rooms.has(code)) return code;
  }
  return crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 5);
}

function toSnapshot(room: InternalRoom): RoomSnapshot {
  return {
    code: room.code,
    hostId: room.hostId,
    level: room.level,
    difficulty: room.difficulty,
    status: room.status,
    matchSeed: room.matchSeed,
    winnerId: room.winnerId,
    startedAt: room.startedAt,
    players: room.players.map((p) => ({ ...p })),
  };
}

function sendJson(ws: WebSocket, msg: ServerWsMessage): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(msg));
  }
}

function broadcast(room: InternalRoom, msg: ServerWsMessage, excludeId?: string): void {
  const payload = JSON.stringify(msg);
  for (const [id, sock] of room.sockets.entries()) {
    if (excludeId && id === excludeId) continue;
    if (sock.readyState === WebSocket.OPEN) {
      sock.send(payload);
    }
  }
}

function pruneStaleRooms(): void {
  const now = Date.now();
  for (const [code, room] of rooms.entries()) {
    const empty = room.sockets.size === 0;
    if (empty || now - room.lastActiveAt > ROOM_TTL_MS) {
      if (empty) {
        rooms.delete(code);
      }
    }
  }
}

function leaveCurrentRoom(ws: WebSocket, sendLeftAck = false): void {
  const meta = clientMeta.get(ws);
  if (!meta || !meta.roomCode) return;

  const room = rooms.get(meta.roomCode);
  meta.roomCode = null;
  if (!room) {
    if (sendLeftAck) sendJson(ws, { type: 'room:left' });
    return;
  }

  room.sockets.delete(meta.playerId);
  room.players = room.players.filter((p) => p.id !== meta.playerId);
  room.lastActiveAt = Date.now();

  if (room.players.length === 0) {
    rooms.delete(room.code);
  } else {
    if (room.hostId === meta.playerId) {
      room.hostId = room.players[0].id;
      room.players.forEach((p) => {
        p.isHost = p.id === room.hostId;
      });
    }
    broadcast(room, { type: 'room:state', room: toSnapshot(room) });
  }

  if (sendLeftAck) {
    sendJson(ws, { type: 'room:left' });
  }
}

function makeRoomPlayer(id: string, name: string, isHost: boolean): RoomPlayer {
  return {
    id,
    name,
    isHost,
    ready: isHost,
    characterId: null,
    connected: true,
    x: 120,
    y: 420,
    vx: 0,
    vy: 0,
    facing: 1,
    state: 'idle',
    alive: true,
    reachedTrophy: false,
    deaths: 0,
  };
}

async function startServer(): Promise<void> {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '32kb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = safeRoomCode(req.params.code);
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ error: 'Room not found' });
      return;
    }
    res.json({
      code: room.code,
      playerCount: room.players.length,
      maxPlayers: MAX_PLAYERS_PER_ROOM,
      status: room.status,
      level: room.level,
      difficulty: room.difficulty,
    });
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  const server = http.createServer(app);

  const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 8192,
  });

  const cleanupInterval = setInterval(pruneStaleRooms, 60_000);
  cleanupInterval.unref?.();

  wss.on('connection', (ws: WebSocket) => {
    const playerId = crypto.randomUUID();
    clientMeta.set(ws, { playerId, roomCode: null });
    sendJson(ws, { type: 'welcome', playerId });

    ws.on('message', (rawBuf) => {
      const meta = clientMeta.get(ws);
      if (!meta) return;

      let msg: ClientWsMessage;
      try {
        msg = JSON.parse(rawBuf.toString()) as ClientWsMessage;
      } catch {
        sendJson(ws, { type: 'room:error', message: 'Invalid message format.' });
        return;
      }

      if (!msg || typeof msg !== 'object' || typeof msg.type !== 'string') {
        return;
      }

      switch (msg.type) {
        case 'ping': {
          sendJson(ws, { type: 'pong' });
          return;
        }

        case 'room:create': {
          pruneStaleRooms();
          if (rooms.size >= MAX_ROOMS) {
            sendJson(ws, { type: 'room:error', message: 'Server room limit reached. Try again soon.' });
            return;
          }
          leaveCurrentRoom(ws, false);
          const code = generateRoomCode();
          const name = safeName(msg.playerName);
          const room: InternalRoom = {
            code,
            hostId: playerId,
            level: 1,
            difficulty: 'normal',
            status: 'lobby',
            matchSeed: 1,
            winnerId: null,
            startedAt: null,
            players: [makeRoomPlayer(playerId, name, true)],
            lastActiveAt: Date.now(),
            sockets: new Map([[playerId, ws]]),
          };
          rooms.set(code, room);
          meta.roomCode = code;
          sendJson(ws, { type: 'room:state', room: toSnapshot(room) });
          return;
        }

        case 'room:join': {
          const code = safeRoomCode(msg.code);
          if (!code || code.length < 4) {
            sendJson(ws, { type: 'room:error', message: 'Enter a valid 5-character room code.' });
            return;
          }
          const room = rooms.get(code);
          if (!room) {
            sendJson(ws, { type: 'room:error', message: `Room ${code} was not found.` });
            return;
          }
          if (room.players.length >= MAX_PLAYERS_PER_ROOM) {
            sendJson(ws, { type: 'room:error', message: 'This squad is full (4/4 players).' });
            return;
          }
          if (room.status === 'playing') {
            sendJson(ws, { type: 'room:error', message: 'This squad is already inside a trial.' });
            return;
          }
          leaveCurrentRoom(ws, false);
          const name = safeName(msg.playerName);
          room.players.push(makeRoomPlayer(playerId, name, false));
          room.sockets.set(playerId, ws);
          room.lastActiveAt = Date.now();
          meta.roomCode = code;
          broadcast(room, { type: 'room:state', room: toSnapshot(room) });
          return;
        }

        case 'room:leave': {
          leaveCurrentRoom(ws, true);
          return;
        }

        case 'room:ready': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'lobby') return;
          const player = room.players.find((p) => p.id === playerId);
          if (!player) return;
          player.ready = Boolean(msg.ready);
          room.lastActiveAt = Date.now();
          broadcast(room, { type: 'room:state', room: toSnapshot(room) });
          return;
        }

        case 'room:config': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== playerId || room.status !== 'lobby') return;
          room.level = safeLevel(msg.level);
          room.difficulty = safeDifficulty(msg.difficulty);
          room.lastActiveAt = Date.now();
          broadcast(room, { type: 'room:state', room: toSnapshot(room) });
          return;
        }

        case 'match:start': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== playerId) return;

          // Randomly assign unique characters so no two players share one.
          const assigned = assignUniqueCharacters(room.players.map((p) => p.id));
          room.players.forEach((p, idx) => {
            p.characterId = assigned[p.id];
            p.alive = true;
            p.reachedTrophy = false;
            p.deaths = 0;
            p.x = 120 + idx * 34;
            p.y = 420;
            p.vx = 0;
            p.vy = 0;
            p.facing = 1;
            p.state = 'idle';
          });
          room.status = 'playing';
          room.winnerId = null;
          room.matchSeed = crypto.randomInt(1, 2_000_000_000);
          room.startedAt = Date.now();
          room.lastActiveAt = Date.now();

          broadcast(room, { type: 'match:started', room: toSnapshot(room) });
          return;
        }

        case 'match:return_lobby': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.hostId !== playerId) return;
          room.status = 'lobby';
          room.winnerId = null;
          room.startedAt = null;
          room.players.forEach((p) => {
            p.ready = p.isHost;
            p.alive = true;
            p.reachedTrophy = false;
            p.deaths = 0;
          });
          room.lastActiveAt = Date.now();
          broadcast(room, { type: 'room:state', room: toSnapshot(room) });
          return;
        }

        case 'player:sync': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'playing') return;
          const player = room.players.find((p) => p.id === playerId);
          if (!player) return;

          const x = Number.isFinite(msg.x) ? Math.max(-500, Math.min(30000, msg.x)) : player.x;
          const y = Number.isFinite(msg.y) ? Math.max(-1000, Math.min(3000, msg.y)) : player.y;
          const vx = Number.isFinite(msg.vx) ? Math.max(-2000, Math.min(2000, msg.vx)) : 0;
          const vy = Number.isFinite(msg.vy) ? Math.max(-2000, Math.min(2000, msg.vy)) : 0;
          const facing: 1 | -1 = msg.facing === -1 ? -1 : 1;
          const allowedStates = ['idle', 'run', 'jump', 'fall', 'dash', 'dead', 'trophy'] as const;
          const state = allowedStates.includes(msg.state) ? msg.state : 'idle';
          const alive = Boolean(msg.alive);
          const deaths = Number.isFinite(msg.deaths) ? Math.max(0, Math.min(999, Math.floor(msg.deaths))) : player.deaths;

          player.x = x;
          player.y = y;
          player.vx = vx;
          player.vy = vy;
          player.facing = facing;
          player.state = state;
          player.alive = alive;
          player.deaths = deaths;
          room.lastActiveAt = Date.now();

          broadcast(
            room,
            {
              type: 'player:remote',
              playerId,
              x,
              y,
              vx,
              vy,
              facing,
              state,
              alive,
              deaths,
            },
            playerId
          );
          return;
        }

        case 'player:trophy': {
          if (!meta.roomCode) return;
          const room = rooms.get(meta.roomCode);
          if (!room || room.status !== 'playing') return;
          const player = room.players.find((p) => p.id === playerId);
          if (!player || player.reachedTrophy) return;
          player.reachedTrophy = true;
          player.state = 'trophy';
          if (!room.winnerId) {
            room.winnerId = playerId;
          }
          room.lastActiveAt = Date.now();
          const elapsedMs = Number.isFinite(msg.elapsedMs) ? Math.max(0, Math.floor(msg.elapsedMs)) : 0;
          broadcast(room, {
            type: 'player:claimed_trophy',
            playerId,
            name: player.name,
            elapsedMs,
          });
          broadcast(room, { type: 'room:state', room: toSnapshot(room) });
          return;
        }
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(ws, false);
    });

    ws.on('error', () => {
      leaveCurrentRoom(ws, false);
    });
  });

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`AL-QURUN server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
