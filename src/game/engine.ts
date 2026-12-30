import { CHARACTERS } from '../../shared/characters';
import type { CharacterId, Difficulty, RoomPlayer } from '../../shared/types';
import { soundEngine } from './audio';
import {
  BASE_AIR_ACCEL,
  BASE_AIR_DECEL,
  BASE_GROUND_ACCEL,
  BASE_GROUND_DECEL,
  BASE_JUMP_VEL,
  BASE_RUN_SPEED,
  COYOTE_TIME,
  DASH_COOLDOWN,
  DASH_DURATION,
  DASH_SPEED,
  GRAVITY,
  JUMP_BUFFER_TIME,
  JUMP_CUT_MULT,
  MAX_FALL_SPEED,
  PLAYER_H,
  PLAYER_W,
} from './constants';
import { generateLevel } from './levelGenerator';
import {
  drawEnemy,
  drawHangingChains,
  drawLaser,
  drawParallaxBackground,
  drawPlatform,
  drawProjectile,
  drawSpikes,
  drawTorch,
  drawTrophyAltar,
  drawWarrior,
  type RenderPlayer,
} from './renderer';
import {
  getDifficultyConfig,
  getLaserBeamRect,
  getLaserPhase,
  isStompHit,
  rectsOverlap,
} from './rules';
import { getBiomeTextures, type BiomeTexturePack } from './textures';
import type { HudSnapshot, LevelData, Projectile } from './types';

interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
}

interface WeatherDrop {
  x: number;
  y: number;
  speed: number;
  len: number;
  alpha: number;
}

interface RemoteActor {
  id: string;
  name: string;
  characterId: CharacterId;
  x: number;
  y: number;
  targetX: number;
  targetY: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  state: RoomPlayer['state'];
  alive: boolean;
  reachedTrophy: boolean;
  walkDist: number;
}

export interface GameEngineCallbacks {
  onHudUpdate: (snapshot: HudSnapshot) => void;
  onVictory: (stats: {
    level: number;
    difficulty: Difficulty;
    elapsedMs: number;
    deaths: number;
    enemiesDefeated: number;
    totalEnemies: number;
  }) => void;
  onGameOver: (stats: {
    level: number;
    difficulty: Difficulty;
    elapsedMs: number;
    progress: number;
    deaths: number;
    enemiesDefeated: number;
    totalEnemies: number;
  }) => void;
  onPauseChange: (paused: boolean) => void;
  onSyncLocalPlayer?: (state: {
    x: number;
    y: number;
    vx: number;
    vy: number;
    facing: 1 | -1;
    state: RoomPlayer['state'];
    alive: boolean;
    deaths: number;
  }) => void;
}

const MAX_PARTICLES = 320;
const MAX_PROJECTILES = 40;
const WEATHER_COUNT = 72;

export class GameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private lightCanvas: HTMLCanvasElement;
  private lightCtx: CanvasRenderingContext2D;
  private callbacks: GameEngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private viewW = 1280;
  private viewH = 720;
  private dpr = 1;
  private resizeObserver: ResizeObserver | null = null;

  private level!: LevelData;
  private tex!: BiomeTexturePack;
  private characterId: CharacterId = 'abu_al_quroon';
  private difficulty: Difficulty = 'normal';
  private totalTrophies = 0;

  // Player state
  private px = 110;
  private py = 460;
  private vx = 0;
  private vy = 0;
  private facing: 1 | -1 = 1;
  private grounded = false;
  private coyoteTimer = 0;
  private jumpBufferTimer = 0;
  private dashTimer = 0;
  private dashCooldown = 0;
  private invulnTimer = 0;
  private scaleX = 1;
  private scaleY = 1;
  private walkDist = 0;
  private alive = true;
  private respawnTimer = 0;

  private hp = 3;
  private maxHp = 3;
  private lives = 3;
  private maxLives = 3;
  private checkpointActive = false;
  private deaths = 0;
  private enemiesDefeated = 0;
  private elapsedMs = 0;
  private simTime = 0;
  private hitstopTimer = 0;
  private trauma = 0;
  private bannerText: string | null = null;
  private bannerTimer = 0;

  private camX = 0;
  private camY = 0;

  private state: 'playing' | 'paused' | 'victory' | 'gameover' = 'playing';

  // Input hub
  private keysHeld = new Set<string>();
  private touchLeft = false;
  private touchRight = false;
  private touchJumpHeld = false;
  private jumpJustPressed = false;
  private dashJustPressed = false;

  // Zero-GC pools
  private particles: Particle[] = [];
  private particleCursor = 0;
  private projectiles: Projectile[] = [];
  private weather: WeatherDrop[] = [];

  // Co-op remote players
  private remotes = new Map<string, RemoteActor>();
  private lastSyncAt = 0;
  private lastHudAt = 0;

  constructor(canvas: HTMLCanvasElement, callbacks: GameEngineCallbacks) {
    this.canvas = canvas;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error('Canvas 2D context unavailable');
    this.ctx = ctx;

    this.lightCanvas = document.createElement('canvas');
    this.lightCanvas.width = 480;
    this.lightCanvas.height = 270;
    const lCtx = this.lightCanvas.getContext('2d');
    if (!lCtx) throw new Error('Light canvas unavailable');
    this.lightCtx = lCtx;

    this.callbacks = callbacks;

    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        size: 3,
        life: 0,
        maxLife: 1,
        color: '#fff',
        gravity: 0,
      });
    }
    for (let i = 0; i < MAX_PROJECTILES; i++) {
      this.projectiles.push({
        active: false,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        radius: 5,
        life: 0,
        fromPlayer: false,
        color: '#ff6a33',
      });
    }
    for (let i = 0; i < WEATHER_COUNT; i++) {
      this.weather.push({
        x: Math.random() * 1600,
        y: Math.random() * 900,
        speed: 140 + Math.random() * 260,
        len: 8 + Math.random() * 12,
        alpha: 0.14 + Math.random() * 0.25,
      });
    }

    this.bindEvents();
    this.handleResize();
  }

  public startLevel(params: {
    level: number;
    difficulty: Difficulty;
    characterId: CharacterId;
    totalTrophies: number;
    seed?: number;
    remotePlayers?: RoomPlayer[];
    localPlayerId?: string | null;
  }): void {
    this.difficulty = params.difficulty;
    this.characterId = params.characterId;
    this.totalTrophies = params.totalTrophies;
    this.level = generateLevel(params.level, params.difficulty, params.seed);
    this.tex = getBiomeTextures(this.ctx, this.level.biome);

    const diffCfg = getDifficultyConfig(this.difficulty);
    const meta = CHARACTERS[this.characterId];
    this.maxHp =
      this.difficulty === 'normal'
        ? diffCfg.baseMaxHp + meta.bonusHealthNormal
        : diffCfg.baseMaxHp;
    this.hp = this.maxHp;
    this.maxLives = diffCfg.baseLives;
    this.lives = this.maxLives;

    this.px = this.level.spawnX;
    this.py = this.level.spawnY;
    this.vx = 0;
    this.vy = 0;
    this.facing = 1;
    this.grounded = false;
    this.coyoteTimer = 0;
    this.jumpBufferTimer = 0;
    this.dashTimer = 0;
    this.dashCooldown = 0;
    this.invulnTimer = 0.6;
    this.scaleX = 1;
    this.scaleY = 1;
    this.walkDist = 0;
    this.alive = true;
    this.respawnTimer = 0;
    this.checkpointActive = false;
    this.deaths = 0;
    this.enemiesDefeated = 0;
    this.elapsedMs = 0;
    this.simTime = 0;
    this.hitstopTimer = 0;
    this.trauma = 0;
    this.bannerText = `${this.level.biome.name}`;
    this.bannerTimer = 2.6;

    this.clearPools();
    this.clearInputs();

    this.remotes.clear();
    if (params.remotePlayers) {
      for (const rp of params.remotePlayers) {
        if (params.localPlayerId && rp.id === params.localPlayerId) continue;
        if (!rp.characterId) continue;
        this.remotes.set(rp.id, {
          id: rp.id,
          name: rp.name,
          characterId: rp.characterId,
          x: rp.x || this.level.spawnX + 30,
          y: rp.y || this.level.spawnY,
          targetX: rp.x || this.level.spawnX + 30,
          targetY: rp.y || this.level.spawnY,
          vx: 0,
          vy: 0,
          facing: 1,
          state: 'idle',
          alive: true,
          reachedTrophy: false,
          walkDist: 0,
        });
      }
    }

    this.camX = Math.max(0, this.px - this.viewW * 0.25);
    this.camY = 0;
    this.state = 'playing';
    document.body.dataset.state = 'playing';

    this.emitHud(true);

    if (this.rafId === null) {
      this.lastTimestamp = performance.now();
      this.rafId = requestAnimationFrame(this.loop);
    }
  }

  public setTotalTrophies(count: number): void {
    this.totalTrophies = count;
    this.emitHud(true);
  }

  public updateRemotePlayer(
    playerId: string,
    payload: {
      x: number;
      y: number;
      vx: number;
      vy: number;
      facing: 1 | -1;
      state: RoomPlayer['state'];
      alive: boolean;
      deaths: number;
    }
  ): void {
    const remote = this.remotes.get(playerId);
    if (!remote) return;
    remote.targetX = payload.x;
    remote.targetY = payload.y;
    remote.vx = payload.vx;
    remote.vy = payload.vy;
    remote.facing = payload.facing;
    remote.state = payload.state;
    remote.alive = payload.alive;
  }

  public markRemoteTrophy(playerId: string, name: string): void {
    const remote = this.remotes.get(playerId);
    if (remote) {
      remote.reachedTrophy = true;
    }
    this.bannerText = `${name} claimed the Trophy Cup`;
    this.bannerTimer = 3.0;
    this.emitHud(true);
  }

  public togglePause(): void {
    if (this.state === 'playing') {
      this.state = 'paused';
      document.body.dataset.state = 'paused';
      this.clearInputs();
      this.callbacks.onPauseChange(true);
    } else if (this.state === 'paused') {
      this.state = 'playing';
      document.body.dataset.state = 'playing';
      this.lastTimestamp = performance.now();
      this.callbacks.onPauseChange(false);
    }
  }

  public setPaused(paused: boolean): void {
    if (paused && this.state === 'playing') {
      this.state = 'paused';
      document.body.dataset.state = 'paused';
      this.clearInputs();
    } else if (!paused && this.state === 'paused') {
      this.state = 'playing';
      document.body.dataset.state = 'playing';
      this.lastTimestamp = performance.now();
    }
  }

  public setTouchInput(control: 'left' | 'right' | 'jump' | 'dash', pressed: boolean): void {
    soundEngine.unlock();
    if (control === 'left') this.touchLeft = pressed;
    if (control === 'right') this.touchRight = pressed;
    if (control === 'jump') {
      if (pressed && !this.touchJumpHeld) this.jumpJustPressed = true;
      if (!pressed && this.touchJumpHeld && this.vy < -140) {
        this.vy *= JUMP_CUT_MULT;
      }
      this.touchJumpHeld = pressed;
    }
    if (control === 'dash' && pressed) {
      this.dashJustPressed = true;
    }
  }

  public destroy(): void {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.clearInputs);
    document.removeEventListener('visibilitychange', this.onVisibilityChange);
    this.resizeObserver?.disconnect();
  }

  private clearPools(): void {
    for (const p of this.particles) p.active = false;
    for (const pr of this.projectiles) pr.active = false;
  }

  private clearInputs = (): void => {
    this.keysHeld.clear();
    this.touchLeft = false;
    this.touchRight = false;
    this.touchJumpHeld = false;
    this.jumpJustPressed = false;
    this.dashJustPressed = false;
  };

  private onVisibilityChange = (): void => {
    if (document.hidden) {
      this.clearInputs();
    }
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.clearInputs);
    document.addEventListener('visibilitychange', this.onVisibilityChange);

    if (typeof ResizeObserver !== 'undefined') {
      this.resizeObserver = new ResizeObserver(() => this.handleResize());
      if (this.canvas.parentElement) {
        this.resizeObserver.observe(this.canvas.parentElement);
      }
    }
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const width = parent ? parent.clientWidth : window.innerWidth;
    const height = parent ? parent.clientHeight : window.innerHeight;
    this.viewW = Math.max(320, width);
    this.viewH = Math.max(240, height);
    this.dpr = Math.min(2, window.devicePixelRatio || 1);

    this.canvas.width = Math.round(this.viewW * this.dpr);
    this.canvas.height = Math.round(this.viewH * this.dpr);
    this.canvas.style.width = `${this.viewW}px`;
    this.canvas.style.height = `${this.viewH}px`;

    // Light map at lower resolution for smooth 60FPS ambient masking
    this.lightCanvas.width = Math.max(240, Math.round(this.viewW * 0.45));
    this.lightCanvas.height = Math.max(135, Math.round(this.viewH * 0.45));
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (code === 'Escape' || code === 'KeyP') {
      if (this.state === 'playing' || this.state === 'paused') {
        this.togglePause();
      }
      return;
    }

    if (code === 'KeyR' && this.state === 'playing') {
      this.startLevel({
        level: this.level.level,
        difficulty: this.difficulty,
        characterId: this.characterId,
        totalTrophies: this.totalTrophies,
        seed: this.level.seed,
      });
      return;
    }

    soundEngine.unlock();
    const wasHeld = this.keysHeld.has(code);
    this.keysHeld.add(code);

    if (!wasHeld) {
      if (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') {
        this.jumpJustPressed = true;
      }
      if (code === 'ShiftLeft' || code === 'ShiftRight' || code === 'KeyJ' || code === 'KeyF' || code === 'KeyX') {
        this.dashJustPressed = true;
      }
    }
  };

  private onKeyUp = (e: KeyboardEvent): void => {
    const code = e.code;
    this.keysHeld.delete(code);
    if (
      (code === 'Space' || code === 'ArrowUp' || code === 'KeyW') &&
      this.vy < -140 &&
      this.state === 'playing'
    ) {
      this.vy *= JUMP_CUT_MULT;
    }
  };

  private spawnParticle(
    x: number,
    y: number,
    vx: number,
    vy: number,
    size: number,
    maxLife: number,
    color: string,
    gravity = 0
  ): void {
    const p = this.particles[this.particleCursor];
    this.particleCursor = (this.particleCursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = x;
    p.y = y;
    p.vx = vx;
    p.vy = vy;
    p.size = size;
    p.life = maxLife;
    p.maxLife = maxLife;
    p.color = color;
    p.gravity = gravity;
  }

  private spawnBurst(x: number, y: number, count: number, color: string, speed = 220, gravity = 460): void {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spd = speed * (0.35 + Math.random() * 0.75);
      this.spawnParticle(
        x,
        y,
        Math.cos(angle) * spd,
        Math.sin(angle) * spd - 45,
        2 + Math.random() * 3.2,
        0.26 + Math.random() * 0.34,
        color,
        gravity
      );
    }
  }

  private spawnProjectile(x: number, y: number, vx: number, vy: number, color: string): void {
    for (const pr of this.projectiles) {
      if (!pr.active) {
        pr.active = true;
        pr.x = x;
        pr.y = y;
        pr.vx = vx;
        pr.vy = vy;
        pr.radius = 5.5;
        pr.life = 2.8;
        pr.fromPlayer = false;
        pr.color = color;
        return;
      }
    }
  }

  private loop = (ts: number): void => {
    const rawDt = (ts - this.lastTimestamp) / 1000;
    this.lastTimestamp = ts;
    const dt = Math.min(Math.max(rawDt, 0.001), 0.05);

    if (this.state === 'playing') {
      if (this.hitstopTimer > 0) {
        this.hitstopTimer -= dt;
      } else {
        this.updateSimulation(dt);
      }
      this.trauma = Math.max(0, this.trauma - dt * 1.9);
      if (this.bannerTimer > 0) {
        this.bannerTimer -= dt;
        if (this.bannerTimer <= 0) this.bannerText = null;
      }
    }

    this.render();
    this.emitHud(false);
    this.rafId = requestAnimationFrame(this.loop);
  };

  private updateSimulation(dt: number): void {
    this.simTime += dt;
    this.elapsedMs += dt * 1000;

    // 1. Update platforms (moving viaducts + crumbling stones)
    for (const plat of this.level.platforms) {
      const prevX = plat.x;
      const prevY = plat.y;
      if (plat.kind === 'moving') {
        const s = Math.sin(this.simTime * plat.moveSpeed + plat.phase);
        plat.x = plat.baseX + s * plat.moveX;
        plat.y = plat.baseY + Math.cos(this.simTime * plat.moveSpeed * 0.8 + plat.phase) * plat.moveY;
      } else if (plat.kind === 'crumble') {
        if (plat.crumbleState === 'shaking') {
          plat.crumbleTimer -= dt;
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'fallen';
            plat.crumbleTimer = 3.2; // Respawns after 3.2s
            this.spawnBurst(plat.x + plat.w * 0.5, plat.y + 12, 16, this.level.biome.stoneLight, 150, 720);
          }
        } else if (plat.crumbleState === 'fallen') {
          plat.crumbleTimer -= dt;
          if (plat.crumbleTimer <= 0) {
            plat.crumbleState = 'intact';
          }
        }
      }
      plat.dx = plat.x - prevX;
      plat.dy = plat.y - prevY;
    }

    // 2. Player physics or respawn delay
    if (!this.alive) {
      this.respawnTimer -= dt;
      if (this.respawnTimer <= 0) {
        this.finishDeathOrRespawn();
      }
    } else {
      this.updatePlayer(dt);
    }

    // 3. Enemies & projectiles
    this.updateEnemies(dt);
    this.updateProjectiles(dt);

    // 4. Particles & ambient weather
    for (const p of this.particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
    }

    for (const w of this.weather) {
      if (this.level.biome.weather === 'rain') {
        w.x -= w.speed * 0.25 * dt;
        w.y += w.speed * 1.9 * dt;
        if (w.y > this.viewH + 30) {
          w.y = -20;
          w.x = Math.random() * (this.viewW + 300);
        }
      } else if (this.level.biome.weather === 'embers') {
        w.x += Math.sin(this.simTime * 1.8 + w.len) * 30 * dt;
        w.y -= w.speed * 0.28 * dt;
        if (w.y < -20) {
          w.y = this.viewH + 20;
          w.x = Math.random() * this.viewW;
        }
      } else if (this.level.biome.weather === 'snow') {
        w.x -= 48 * dt + Math.sin(this.simTime + w.len) * 18 * dt;
        w.y += w.speed * 0.36 * dt;
        if (w.y > this.viewH + 15) {
          w.y = -15;
          w.x = Math.random() * (this.viewW + 180);
        }
      } else {
        w.x += 28 * dt;
        w.y -= 10 * dt;
        if (w.x > this.viewW + 20) w.x = -20;
        if (w.y < -20) w.y = this.viewH + 20;
      }
    }

    // 5. Smooth camera interpolation with forward look-ahead
    const lookAhead = this.facing * 120;
    const targetCamX = Math.max(
      0,
      Math.min(
        Math.max(0, this.level.worldWidth - this.viewW),
        this.px - this.viewW * 0.38 + lookAhead
      )
    );
    const desiredCamY = Math.max(-80, Math.min(80, this.py - this.viewH * 0.56));
    const smooth = 1 - Math.exp(-7.5 * dt);
    this.camX += (targetCamX - this.camX) * smooth;
    this.camY += (desiredCamY - this.camY) * (1 - Math.exp(-4.5 * dt));

    // 6. Remote co-op players interpolation & outbound sync (20Hz)
    for (const remote of this.remotes.values()) {
      const prevX = remote.x;
      remote.x += (remote.targetX - remote.x) * (1 - Math.exp(-12 * dt));
      remote.y += (remote.targetY - remote.y) * (1 - Math.exp(-12 * dt));
      remote.walkDist += Math.abs(remote.x - prevX);
    }

    if (this.callbacks.onSyncLocalPlayer && performance.now() - this.lastSyncAt > 50) {
      this.lastSyncAt = performance.now();
      const animState: RoomPlayer['state'] = !this.alive
        ? 'dead'
        : this.dashTimer > 0
        ? 'dash'
        : !this.grounded
        ? this.vy < 0
          ? 'jump'
          : 'fall'
        : Math.abs(this.vx) > 20
        ? 'run'
        : 'idle';
      this.callbacks.onSyncLocalPlayer({
        x: Math.round(this.px),
        y: Math.round(this.py),
        vx: Math.round(this.vx),
        vy: Math.round(this.vy),
        facing: this.facing,
        state: animState,
        alive: this.alive,
        deaths: this.deaths,
      });
    }
  }

  private updatePlayer(dt: number): void {
    const meta = CHARACTERS[this.characterId];
    const diffCfg = getDifficultyConfig(this.difficulty);

    this.invulnTimer = Math.max(0, this.invulnTimer - dt);
    this.dashCooldown = Math.max(0, this.dashCooldown - dt);
    this.scaleX += (1 - this.scaleX) * (1 - Math.exp(-14 * dt));
    this.scaleY += (1 - this.scaleY) * (1 - Math.exp(-14 * dt));

    const moveLeft = this.keysHeld.has('ArrowLeft') || this.keysHeld.has('KeyA') || this.touchLeft;
    const moveRight = this.keysHeld.has('ArrowRight') || this.keysHeld.has('KeyD') || this.touchRight;
    const axis = (moveRight ? 1 : 0) - (moveLeft ? 1 : 0);

    if (axis !== 0 && this.dashTimer <= 0) {
      this.facing = axis > 0 ? 1 : -1;
    }

    // Input buffering
    if (this.jumpJustPressed) {
      this.jumpBufferTimer = JUMP_BUFFER_TIME;
      this.jumpJustPressed = false;
    } else {
      this.jumpBufferTimer = Math.max(0, this.jumpBufferTimer - dt);
    }

    if (this.dashJustPressed) {
      this.dashJustPressed = false;
      if (this.dashCooldown <= 0 && this.dashTimer <= 0) {
        this.dashTimer = DASH_DURATION;
        this.dashCooldown = DASH_COOLDOWN;
        this.vx = this.facing * DASH_SPEED * meta.dashMult;
        this.vy = 0;
        this.scaleX = 1.24;
        this.scaleY = 0.82;
        soundEngine.dash();
        this.spawnBurst(this.px + PLAYER_W * 0.5, this.py + PLAYER_H * 0.5, 10, meta.visorGlowHex, 170, 0);
      }
    }

    // Horizontal velocity
    if (this.dashTimer > 0) {
      this.dashTimer -= dt;
      this.spawnParticle(
        this.px + PLAYER_W * 0.5,
        this.py + 10 + Math.random() * 28,
        -this.facing * 50,
        (Math.random() - 0.5) * 30,
        3.5,
        0.16,
        meta.visorGlowHex,
        0
      );
    } else {
      const targetSpeed = axis * BASE_RUN_SPEED * meta.speedMult;
      const accel = this.grounded
        ? axis !== 0
          ? BASE_GROUND_ACCEL
          : BASE_GROUND_DECEL
        : (axis !== 0 ? BASE_AIR_ACCEL : BASE_AIR_DECEL) * meta.airControlMult;
      if (this.vx < targetSpeed) {
        this.vx = Math.min(targetSpeed, this.vx + accel * dt);
      } else if (this.vx > targetSpeed) {
        this.vx = Math.max(targetSpeed, this.vx - accel * dt);
      }
    }

    // Coyote time & buffered jump execution
    if (this.grounded) {
      this.coyoteTimer = COYOTE_TIME;
    } else {
      this.coyoteTimer = Math.max(0, this.coyoteTimer - dt);
    }

    if (this.jumpBufferTimer > 0 && this.coyoteTimer > 0) {
      this.vy = BASE_JUMP_VEL * meta.jumpMult;
      this.grounded = false;
      this.coyoteTimer = 0;
      this.jumpBufferTimer = 0;
      this.scaleX = 0.82;
      this.scaleY = 1.22;
      soundEngine.jump();
      this.spawnBurst(this.px + PLAYER_W * 0.5, this.py + PLAYER_H, 6, this.level.biome.mossOrRim, 95, 280);
    }

    // Gravity
    if (this.dashTimer <= 0) {
      this.vy = Math.min(MAX_FALL_SPEED, this.vy + GRAVITY * dt);
    }

    // Move & resolve X collisions
    this.px += this.vx * dt;
    this.px = Math.max(0, Math.min(this.level.worldWidth - PLAYER_W, this.px));
    const pRectX = { x: this.px, y: this.py + 2, w: PLAYER_W, h: PLAYER_H - 4 };
    for (const plat of this.level.platforms) {
      if (plat.crumbleState === 'fallen') continue;
      if (rectsOverlap(pRectX, plat)) {
        if (this.vx > 0) {
          this.px = plat.x - PLAYER_W;
        } else if (this.vx < 0) {
          this.px = plat.x + plat.w;
        }
        this.vx = 0;
        pRectX.x = this.px;
      }
    }

    // Move & resolve Y collisions
    const prevBottom = this.py + PLAYER_H;
    const wasGrounded = this.grounded;
    this.grounded = false;
    this.py += this.vy * dt;
    const pRectY = { x: this.px + 2, y: this.py, w: PLAYER_W - 4, h: PLAYER_H };

    for (const plat of this.level.platforms) {
      if (plat.crumbleState === 'fallen') continue;
      if (rectsOverlap(pRectY, plat)) {
        if (this.vy >= 0 && prevBottom <= plat.y + 20) {
          this.py = plat.y - PLAYER_H;
          if (!wasGrounded && this.vy > 220) {
            this.scaleX = 1.24;
            this.scaleY = 0.78;
            soundEngine.land();
            this.spawnBurst(this.px + PLAYER_W * 0.5, this.py + PLAYER_H, 5, this.level.biome.stoneLight, 85, 220);
          }
          this.vy = 0;
          this.grounded = true;
          // Carry player on moving viaduct
          if (plat.kind === 'moving') {
            this.px += plat.dx;
            this.py += plat.dy;
          }
          // Trigger crumbling stone ledge
          if (plat.kind === 'crumble' && plat.crumbleState === 'intact') {
            plat.crumbleState = 'shaking';
            plat.crumbleTimer = 0.58;
          }
          pRectY.y = this.py;
        } else if (this.vy < 0 && this.py >= plat.y + plat.h - 20) {
          this.py = plat.y + plat.h;
          this.vy = 0;
          pRectY.y = this.py;
        }
      }
    }

    if (this.grounded) {
      this.walkDist += Math.abs(this.vx * dt);
    }

    const playerBox = { x: this.px + 3, y: this.py + 3, w: PLAYER_W - 6, h: PLAYER_H - 4 };

    // Instant-death Bottomless Pit / Void
    if (this.py > this.level.pitY) {
      this.killPlayer('Fell into the void');
      return;
    }

    // Mid-level Checkpoint Brazier (Normal mode only)
    if (diffCfg.checkpointsEnabled && !this.checkpointActive) {
      if (Math.abs(this.px - this.level.checkpointX) < 52 && Math.abs(this.py + PLAYER_H - this.level.checkpointY) < 90) {
        this.checkpointActive = true;
        const cpTorch = this.level.torches.find((t) => t.isCheckpoint);
        if (cpTorch) cpTorch.activated = true;
        soundEngine.checkpoint();
        this.spawnBurst(this.level.checkpointX, this.level.checkpointY - 40, 22, '#ffd36b', 210, 120);
        this.bannerText = 'Checkpoint Lit';
        this.bannerTimer = 2.0;
        this.emitHud(true);
      }
    }

    // Instant-death Sharp Spikes (Pins)
    for (const s of this.level.spikes) {
      const hitBox = { x: s.x + 4, y: s.y + 4, w: s.w - 8, h: s.h - 4 };
      if (rectsOverlap(playerBox, hitBox)) {
        this.killPlayer('Impaled on iron spikes');
        return;
      }
    }

    // Instant-death Active Laser Beams
    for (const laser of this.level.lasers) {
      const { phase, offsetX } = getLaserPhase(laser, this.simTime);
      if (phase === 'active') {
        const beamRect = getLaserBeamRect(laser, offsetX);
        if (rectsOverlap(playerBox, beamRect)) {
          soundEngine.laserZap();
          this.killPlayer('Incinerated by laser beam');
          return;
        }
      }
    }

    // Trophy Cup Victory Altar!
    const trophyRect = {
      x: this.level.trophyX - 28,
      y: this.level.trophyY - 26,
      w: 56,
      h: 64,
    };
    if (rectsOverlap(playerBox, trophyRect)) {
      this.triggerVictory();
      return;
    }

    // Enemy interactions (Stomp / Dash-Strike vs Damage)
    for (const e of this.level.enemies) {
      if (!e.alive || e.state === 'ko') continue;
      const eRect = { x: e.x, y: e.y, w: e.w, h: e.h };
      if (rectsOverlap(playerBox, eRect)) {
        const stomp = isStompHit(prevBottom, this.vy, e.y, e.h + meta.stompRadiusBonus);
        if (this.dashTimer > 0 || stomp) {
          this.defeatEnemy(e, stomp);
        } else if (this.invulnTimer <= 0) {
          this.damagePlayer(1, e.x + e.w * 0.5 < this.px + PLAYER_W * 0.5 ? 1 : -1);
        }
      }
    }
  }

  private defeatEnemy(e: LevelData['enemies'][number], isStomp: boolean): void {
    e.alive = false;
    e.state = 'ko';
    e.koTimer = 0;
    e.hitFlash = 0.08;
    this.enemiesDefeated++;
    this.hitstopTimer = 0.045;
    this.trauma = Math.min(1, this.trauma + 0.42);
    soundEngine.stompKill();
    this.spawnBurst(e.x + e.w * 0.5, e.y + e.h * 0.5, 18, '#ff9044', 240, 420);
    if (isStomp) {
      this.vy = BASE_JUMP_VEL * 0.72;
      this.scaleX = 1.2;
      this.scaleY = 0.8;
    }
    this.emitHud(true);
  }

  private damagePlayer(amount: number, knockDir: 1 | -1): void {
    this.hp -= amount;
    this.trauma = Math.min(1, this.trauma + 0.55);
    this.hitstopTimer = 0.05;
    this.spawnBurst(this.px + PLAYER_W * 0.5, this.py + PLAYER_H * 0.5, 14, '#ff543d', 230, 380);
    if (this.hp <= 0) {
      this.killPlayer('Overwhelmed in combat');
      return;
    }
    this.invulnTimer = 1.15;
    this.vx = knockDir * 280;
    this.vy = -340;
    soundEngine.playerHurt();
    this.emitHud(true);
  }

  private killPlayer(reason: string): void {
    if (!this.alive) return;
    this.alive = false;
    this.deaths++;
    this.lives--;
    this.respawnTimer = 0.65;
    this.trauma = 0.9;
    this.bannerText = reason;
    this.bannerTimer = 1.8;
    soundEngine.death();
    this.spawnBurst(this.px + PLAYER_W * 0.5, this.py + PLAYER_H * 0.5, 26, '#ff683e', 280, 480);
    this.emitHud(true);
  }

  private finishDeathOrRespawn(): void {
    const diffCfg = getDifficultyConfig(this.difficulty);
    if (this.lives <= 0 || this.difficulty === 'hardcore') {
      this.state = 'gameover';
      document.body.dataset.state = 'gameover';
      this.callbacks.onGameOver({
        level: this.level.level,
        difficulty: this.difficulty,
        elapsedMs: this.elapsedMs,
        progress: this.computeProgress(),
        deaths: this.deaths,
        enemiesDefeated: this.enemiesDefeated,
        totalEnemies: this.level.enemyCount,
      });
      return;
    }

    // Normal mode respawn at checkpoint or start
    this.hp = this.maxHp;
    if (diffCfg.checkpointsEnabled && this.checkpointActive) {
      this.px = this.level.checkpointX - PLAYER_W * 0.5;
      this.py = this.level.checkpointY - PLAYER_H - 4;
    } else {
      this.px = this.level.spawnX;
      this.py = this.level.spawnY;
    }
    this.vx = 0;
    this.vy = 0;
    this.alive = true;
    this.invulnTimer = 1.25;
    this.dashCooldown = 0;
    // Reset fallen crumble stones so player is never stranded
    for (const plat of this.level.platforms) {
      if (plat.kind === 'crumble') {
        plat.crumbleState = 'intact';
        plat.crumbleTimer = 0;
      }
    }
    this.emitHud(true);
  }

  private triggerVictory(): void {
    this.state = 'victory';
    document.body.dataset.state = 'gameover';
    soundEngine.trophyFanfare();
    this.spawnBurst(this.level.trophyX, this.level.trophyY, 34, '#ffd76a', 260, 260);
    this.callbacks.onVictory({
      level: this.level.level,
      difficulty: this.difficulty,
      elapsedMs: this.elapsedMs,
      deaths: this.deaths,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.level.enemyCount,
    });
  }

  private updateEnemies(dt: number): void {
    const diffCfg = getDifficultyConfig(this.difficulty);
    const pCx = this.px + PLAYER_W * 0.5;
    const pCy = this.py + PLAYER_H * 0.5;

    for (const e of this.level.enemies) {
      e.animTime += dt;
      if (e.hitFlash > 0) e.hitFlash -= dt;

      if (e.state === 'ko') {
        e.koTimer += dt;
        continue;
      }

      const eCx = e.x + e.w * 0.5;
      const eCy = e.y + e.h * 0.5;
      const dx = pCx - eCx;
      const dy = pCy - eCy;
      const dist = Math.hypot(dx, dy);

      // Pause distant offscreen AI for efficiency & fairness
      if (dist > 820) continue;

      e.attackCooldown = Math.max(0, e.attackCooldown - dt);

      if (e.kind === 'melee') {
        if (e.state === 'patrol') {
          e.x += e.facing * 72 * diffCfg.enemySpeedMult * dt;
          if (e.x <= e.patrolMinX) {
            e.x = e.patrolMinX;
            e.facing = 1;
          } else if (e.x >= e.patrolMaxX) {
            e.x = e.patrolMaxX;
            e.facing = -1;
          }
          if (this.alive && Math.abs(dy) < 62 && Math.abs(dx) < 230 && e.attackCooldown <= 0) {
            e.facing = dx >= 0 ? 1 : -1;
            e.state = 'telegraph';
            e.stateTimer = 0.34;
            soundEngine.enemyTelegraph();
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'attack';
            e.stateTimer = 0.48;
          }
        } else if (e.state === 'attack') {
          e.x += e.facing * 260 * diffCfg.enemySpeedMult * dt;
          e.x = Math.max(e.patrolMinX, Math.min(e.patrolMaxX, e.x));
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.4;
          }
        } else if (e.state === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.attackCooldown = 1.0;
          }
        }
      } else if (e.kind === 'ranged') {
        e.facing = dx >= 0 ? 1 : -1;
        if (e.state === 'patrol') {
          if (this.alive && dist < 520 && e.attackCooldown <= 0) {
            e.state = 'telegraph';
            e.stateTimer = this.difficulty === 'hardcore' ? 0.42 : 0.6;
            soundEngine.enemyTelegraph();
          }
        } else if (e.state === 'telegraph') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const len = Math.max(1, Math.hypot(pCx - (eCx + e.facing * 14), pCy - (eCy - 16)));
            const spd = 290 * diffCfg.projectileSpeedMult;
            this.spawnProjectile(
              eCx + e.facing * 14,
              eCy - 16,
              ((pCx - (eCx + e.facing * 14)) / len) * spd,
              ((pCy - (eCy - 16)) / len) * spd,
              '#ff6a33'
            );
            soundEngine.enemyShoot();
            e.state = 'recover';
            e.stateTimer = 0.45;
          }
        } else if (e.state === 'recover') {
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.attackCooldown = this.difficulty === 'hardcore' ? 1.55 : 2.25;
          }
        }
      } else if (e.kind === 'flying') {
        if (e.state === 'patrol') {
          e.x += e.facing * 88 * diffCfg.enemySpeedMult * dt;
          e.y = e.anchorY + Math.sin(this.simTime * 2.6 + e.id) * 28;
          if (e.x <= e.patrolMinX) e.facing = 1;
          if (e.x >= e.patrolMaxX) e.facing = -1;
          if (this.alive && dist < 290 && dy > 25 && e.attackCooldown <= 0) {
            e.facing = dx >= 0 ? 1 : -1;
            e.state = 'telegraph';
            e.stateTimer = 0.42;
            soundEngine.enemyTelegraph();
          }
        } else if (e.state === 'telegraph') {
          e.y -= 35 * dt;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            const len = Math.max(1, Math.hypot(dx, dy));
            const spd = 305 * diffCfg.enemySpeedMult;
            e.vx = (dx / len) * spd;
            e.vy = (dy / len) * spd;
            e.state = 'attack';
            e.stateTimer = 0.65;
          }
        } else if (e.state === 'attack') {
          e.x += e.vx * dt;
          e.y += e.vy * dt;
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'recover';
            e.stateTimer = 0.7;
          }
        } else if (e.state === 'recover') {
          e.y += (e.anchorY - e.y) * (1 - Math.exp(-3 * dt));
          e.stateTimer -= dt;
          if (e.stateTimer <= 0) {
            e.state = 'patrol';
            e.attackCooldown = 1.65;
          }
        }
      }
    }
  }

  private updateProjectiles(dt: number): void {
    const pRect = { x: this.px + 4, y: this.py + 4, w: PLAYER_W - 8, h: PLAYER_H - 6 };

    for (const pr of this.projectiles) {
      if (!pr.active) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.active = false;
        continue;
      }
      pr.x += pr.vx * dt;
      pr.y += pr.vy * dt;

      // Hit solid platform
      for (const plat of this.level.platforms) {
        if (plat.crumbleState === 'fallen') continue;
        if (pr.x >= plat.x && pr.x <= plat.x + plat.w && pr.y >= plat.y && pr.y <= plat.y + plat.h) {
          this.spawnBurst(pr.x, pr.y, 7, '#ff9848', 130, 180);
          pr.active = false;
          break;
        }
      }
      if (!pr.active || !this.alive || pr.fromPlayer) continue;

      const box = { x: pr.x - pr.radius, y: pr.y - pr.radius, w: pr.radius * 2, h: pr.radius * 2 };
      if (rectsOverlap(box, pRect) && this.invulnTimer <= 0) {
        pr.active = false;
        this.damagePlayer(1, pr.vx >= 0 ? 1 : -1);
      }
    }
  }

  private render(): void {
    const ctx = this.ctx;
    ctx.save();
    ctx.scale(this.dpr, this.dpr);

    // Trauma camera shake
    const shakeMag = this.trauma * this.trauma * 11;
    const shakeX = (Math.random() * 2 - 1) * shakeMag;
    const shakeY = (Math.random() * 2 - 1) * shakeMag;

    // 1. Parallax atmospheric citadel background
    drawParallaxBackground(ctx, this.viewW, this.viewH, this.camX, this.level.biome, this.simTime);

    // 2. World space layer
    ctx.save();
    ctx.translate(Math.round(-this.camX + shakeX), Math.round(-this.camY + shakeY));

    drawHangingChains(ctx, this.level, this.camX, this.viewW, this.simTime);

    const diffCfg = getDifficultyConfig(this.difficulty);

    // Platforms
    for (const plat of this.level.platforms) {
      if (plat.x + plat.w < this.camX - 80 || plat.x > this.camX + this.viewW + 80) continue;
      drawPlatform(ctx, plat, this.level.biome, this.tex);
    }

    // Spikes
    for (const s of this.level.spikes) {
      if (s.x + s.w < this.camX - 40 || s.x > this.camX + this.viewW + 40) continue;
      drawSpikes(ctx, s);
    }

    // Torches & Checkpoint Brazier
    for (const t of this.level.torches) {
      if (t.x < this.camX - 100 || t.x > this.camX + this.viewW + 100) continue;
      drawTorch(ctx, t, this.simTime, diffCfg.checkpointsEnabled);
    }

    // Timed / Moving Laser Beams
    for (const laser of this.level.lasers) {
      if (laser.baseX + laser.moveRangeX < this.camX - 100 || laser.baseX - laser.moveRangeX > this.camX + this.viewW + 100) {
        continue;
      }
      drawLaser(ctx, laser, this.simTime, this.tex);
    }

    // Trophy Cup Sanctuary Altar
    drawTrophyAltar(ctx, this.level.trophyX, this.level.trophyY, this.simTime, this.tex);

    // Enemies
    const pCx = this.px + PLAYER_W * 0.5;
    const pCy = this.py + PLAYER_H * 0.5;
    for (const e of this.level.enemies) {
      if (e.state === 'ko' && e.koTimer > 0.36) continue;
      if (e.x + e.w < this.camX - 100 || e.x > this.camX + this.viewW + 100) continue;
      drawEnemy(ctx, e, this.simTime, pCx, pCy);
    }

    // Remote Co-op Players
    for (const remote of this.remotes.values()) {
      const rp: RenderPlayer = {
        characterId: remote.characterId,
        x: remote.x,
        y: remote.y,
        w: PLAYER_W,
        h: PLAYER_H,
        vx: remote.vx,
        vy: remote.vy,
        facing: remote.facing,
        grounded: remote.state === 'idle' || remote.state === 'run',
        dashing: remote.state === 'dash',
        invulnTimer: 0,
        scaleX: 1,
        scaleY: 1,
        walkDist: remote.walkDist,
        animTime: this.simTime,
        alive: remote.alive,
        label: remote.name,
      };
      drawWarrior(ctx, rp, this.simTime, true);
    }

    // Local Player
    if (this.alive) {
      drawWarrior(
        ctx,
        {
          characterId: this.characterId,
          x: this.px,
          y: this.py,
          w: PLAYER_W,
          h: PLAYER_H,
          vx: this.vx,
          vy: this.vy,
          facing: this.facing,
          grounded: this.grounded,
          dashing: this.dashTimer > 0,
          invulnTimer: this.invulnTimer,
          scaleX: this.scaleX,
          scaleY: this.scaleY,
          walkDist: this.walkDist,
          animTime: this.simTime,
          alive: true,
        },
        this.simTime,
        false
      );
    }

    // Projectiles
    for (const pr of this.projectiles) {
      drawProjectile(ctx, pr, this.tex);
    }

    // Particles
    for (const p of this.particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size * 0.5, p.y - p.size * 0.5, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Rising chasm mist below platforms
    const chasmGrad = ctx.createLinearGradient(0, this.level.pitY - 120, 0, this.level.pitY + 40);
    chasmGrad.addColorStop(0, 'rgba(0,0,0,0)');
    chasmGrad.addColorStop(1, 'rgba(7, 9, 13, 0.92)');
    ctx.fillStyle = chasmGrad;
    ctx.fillRect(this.camX - 40, this.level.pitY - 120, this.viewW + 80, 160);

    ctx.restore();

    // 3. Dynamic Multiplicative Lighting Pass (half-res offscreen light map)
    this.renderDynamicLighting(ctx, diffCfg.checkpointsEnabled);

    // 4. Foreground atmospheric weather particles
    this.renderWeather(ctx);

    // 5. Subtle cinematic perimeter vignette
    const vig = ctx.createRadialGradient(
      this.viewW * 0.5,
      this.viewH * 0.5,
      this.viewW * 0.32,
      this.viewW * 0.5,
      this.viewH * 0.5,
      this.viewW * 0.72
    );
    vig.addColorStop(0, 'rgba(0,0,0,0)');
    vig.addColorStop(1, 'rgba(4,6,9,0.52)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, this.viewW, this.viewH);

    ctx.restore();
  }

  private renderDynamicLighting(ctx: CanvasRenderingContext2D, checkpointsEnabled: boolean): void {
    const lCtx = this.lightCtx;
    const lw = this.lightCanvas.width;
    const lh = this.lightCanvas.height;
    const sx = lw / this.viewW;
    const sy = lh / this.viewH;

    // Fill with dark ambient tint
    lCtx.globalCompositeOperation = 'source-over';
    lCtx.clearRect(0, 0, lw, lh);
    lCtx.fillStyle = this.level.biome.ambientTint;
    lCtx.globalAlpha = this.level.biome.ambientDarkness;
    lCtx.fillRect(0, 0, lw, lh);

    // Punch warm light cutouts using destination-out
    lCtx.globalCompositeOperation = 'destination-out';
    lCtx.globalAlpha = 1;

    const punch = (wx: number, wy: number, radius: number) => {
      const rx = (wx - this.camX) * sx;
      const ry = (wy - this.camY) * sy;
      const rr = radius * sx;
      if (rx + rr < 0 || rx - rr > lw || ry + rr < 0 || ry - rr > lh) return;
      lCtx.drawImage(this.tex.glowWhite, rx - rr, ry - rr, rr * 2, rr * 2);
    };

    // Player rim/lantern light
    punch(this.px + PLAYER_W * 0.5, this.py + PLAYER_H * 0.45, this.characterId === 'boughaf' ? 250 : 200);

    // Remote co-op players
    for (const remote of this.remotes.values()) {
      if (remote.alive) {
        punch(remote.x + PLAYER_W * 0.5, remote.y + PLAYER_H * 0.45, 165);
      }
    }

    // Torches & checkpoints
    for (const t of this.level.torches) {
      if (t.isCheckpoint && !checkpointsEnabled) continue;
      const pulse = 1 + Math.sin(this.simTime * 10 + t.phase) * 0.06;
      punch(t.x, t.y, t.radius * pulse);
    }

    // Active laser glow cutouts
    for (const laser of this.level.lasers) {
      const { phase, offsetX } = getLaserPhase(laser, this.simTime);
      if (phase === 'active') {
        punch(laser.baseX + offsetX, (laser.y1 + laser.y2) * 0.5, 220);
      }
    }

    // Composite lighting over main scene
    ctx.drawImage(this.lightCanvas, 0, 0, this.viewW, this.viewH);

    // Additive warm atmospheric bloom halos & wet stone reflection pools over torches
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const t of this.level.torches) {
      if (t.isCheckpoint && !checkpointsEnabled) continue;
      const tx = t.x - this.camX;
      const ty = t.y - this.camY;
      if (tx < -180 || tx > this.viewW + 180) continue;
      const flicker = 0.92 + Math.sin(this.simTime * 11 + t.phase) * 0.08;
      ctx.globalAlpha = (t.isCheckpoint ? 0.44 : 0.34) * flicker;
      ctx.drawImage(this.tex.glowAmber, tx - 120, ty - 115, 240, 230);
      // Warm ground reflection pool on wet basalt ledge
      ctx.globalAlpha = (t.isCheckpoint ? 0.34 : 0.26) * flicker;
      ctx.drawImage(this.tex.glowAmber, tx - 90, ty + 28, 180, 38);
    }
    ctx.restore();
  }

  private renderWeather(ctx: CanvasRenderingContext2D): void {
    const type = this.level.biome.weather;
    ctx.save();
    for (const w of this.weather) {
      ctx.globalAlpha = w.alpha;
      if (type === 'rain') {
        ctx.strokeStyle = '#9dbbd6';
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.moveTo(w.x, w.y);
        ctx.lineTo(w.x - w.len * 0.22, w.y + w.len * 1.4);
        ctx.stroke();
      } else if (type === 'embers') {
        ctx.fillStyle = '#ff7b3b';
        ctx.fillRect(w.x, w.y, 2.5, 2.5);
      } else if (type === 'snow') {
        ctx.fillStyle = '#dcebf7';
        ctx.beginPath();
        ctx.arc(w.x, w.y, 1.8, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillStyle = type === 'dust' ? '#d9b589' : '#c9b8a3';
        ctx.fillRect(w.x, w.y, 2, 2);
      }
    }
    ctx.restore();
  }

  private computeProgress(): number {
    const span = Math.max(1, this.level.trophyX - this.level.spawnX);
    return Math.max(0, Math.min(1, (this.px - this.level.spawnX) / span));
  }

  private emitHud(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastHudAt < 200) return;
    this.lastHudAt = now;

    const span = Math.max(1, this.level.trophyX - this.level.spawnX);
    const remoteProgress = Array.from(this.remotes.values()).map((r) => ({
      id: r.id,
      name: r.name,
      characterId: r.characterId,
      progress: Math.max(0, Math.min(1, (r.x - this.level.spawnX) / span)),
      alive: r.alive,
      reachedTrophy: r.reachedTrophy,
    }));

    this.callbacks.onHudUpdate({
      level: this.level.level,
      biomeName: this.level.biome.name,
      biomeArabic: this.level.biome.arabicTitle,
      difficulty: this.difficulty,
      characterId: this.characterId,
      hp: Math.max(0, this.hp),
      maxHp: this.maxHp,
      lives: Math.max(0, this.lives),
      maxLives: this.maxLives,
      totalTrophies: this.totalTrophies,
      elapsedMs: this.elapsedMs,
      progress: this.computeProgress(),
      dashCooldownRatio: Math.max(0, Math.min(1, this.dashCooldown / DASH_COOLDOWN)),
      checkpointActive: this.checkpointActive,
      deaths: this.deaths,
      enemiesDefeated: this.enemiesDefeated,
      totalEnemies: this.level.enemyCount,
      remoteProgress,
      bannerText: this.bannerTimer > 0 ? this.bannerText : null,
    });
  }
}
