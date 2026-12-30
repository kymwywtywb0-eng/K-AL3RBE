import type { CharacterId, Difficulty } from '../../shared/types';

export type BiomeId = 'citadel' | 'foundry' | 'obsidian' | 'glacier' | 'eclipse';

export interface BiomeTheme {
  id: BiomeId;
  name: string;
  arabicTitle: string;
  levelRange: [number, number];
  skyTop: string;
  skyBottom: string;
  fogColor: string;
  farRidge: string;
  midRuins: string;
  stoneBase: string;
  stoneLight: string;
  stoneDark: string;
  mossOrRim: string;
  ambientDarkness: number; // 0..0.65 multiplicative night mask strength
  ambientTint: string;
  torchColor: string;
  accentColor: string;
  weather: 'rain' | 'dust' | 'embers' | 'snow' | 'ash';
  godRayColor: string;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Platform extends Rect {
  id: number;
  kind: 'solid' | 'moving' | 'crumble' | 'pillar';
  /** Moving platform endpoints */
  baseX: number;
  baseY: number;
  moveX: number;
  moveY: number;
  moveSpeed: number;
  phase: number;
  /** Crumble state (runtime) */
  crumbleState: 'intact' | 'shaking' | 'fallen';
  crumbleTimer: number;
  /** Current frame velocity delta for carrying player */
  dx: number;
  dy: number;
  hasTorches: boolean;
}

export interface SpikeStrip extends Rect {
  id: number;
  orientation: 'up' | 'down';
  spikeCount: number;
}

export interface LaserHazard {
  id: number;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  baseX: number;
  moveRangeX: number;
  moveSpeed: number;
  cycleDuration: number; // full on+telegraph+off period (s)
  telegraphDuration: number;
  activeDuration: number;
  phaseOffset: number;
  orientation: 'vertical' | 'horizontal';
  color: string;
}

export type LaserPhase = 'off' | 'telegraph' | 'active';

export type EnemyKind = 'melee' | 'ranged' | 'flying';

export interface Enemy {
  id: number;
  kind: EnemyKind;
  x: number;
  y: number;
  w: number;
  h: number;
  vx: number;
  vy: number;
  facing: 1 | -1;
  patrolMinX: number;
  patrolMaxX: number;
  anchorY: number;
  hp: number;
  maxHp: number;
  state: 'patrol' | 'telegraph' | 'attack' | 'recover' | 'ko';
  stateTimer: number;
  attackCooldown: number;
  hitFlash: number;
  koTimer: number;
  animTime: number;
  alive: boolean;
}

export interface Projectile {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  fromPlayer: boolean;
  color: string;
}

export interface TorchProp {
  x: number;
  y: number;
  radius: number;
  color: string;
  phase: number;
  isCheckpoint?: boolean;
  activated?: boolean;
}

export interface LevelData {
  level: number;
  difficulty: Difficulty;
  seed: number;
  biome: BiomeTheme;
  worldWidth: number;
  worldHeight: number;
  pitY: number;
  spawnX: number;
  spawnY: number;
  checkpointX: number;
  checkpointY: number;
  trophyX: number;
  trophyY: number;
  platforms: Platform[];
  spikes: SpikeStrip[];
  lasers: LaserHazard[];
  enemies: Enemy[];
  torches: TorchProp[];
  chains: Array<{ x: number; length: number; swayPhase: number }>;
  enemyCount: number;
  hazardCount: number;
}

export interface PlayerProgressRecord {
  level: number;
  trophies: number;
  bestTimeMs: number;
  clearedNormal: boolean;
  clearedHardcore: boolean;
}

export interface SaveData {
  totalTrophies: number;
  highestUnlocked: number;
  selectedCharacter: CharacterId;
  selectedDifficulty: Difficulty;
  muted: boolean;
  levels: Record<number, PlayerProgressRecord>;
}

export interface HudSnapshot {
  level: number;
  biomeName: string;
  biomeArabic: string;
  difficulty: Difficulty;
  characterId: CharacterId;
  hp: number;
  maxHp: number;
  lives: number;
  maxLives: number;
  totalTrophies: number;
  elapsedMs: number;
  progress: number; // 0..1
  dashCooldownRatio: number; // 0 ready .. 1 cooling
  checkpointActive: boolean;
  deaths: number;
  enemiesDefeated: number;
  totalEnemies: number;
  remoteProgress: Array<{
    id: string;
    name: string;
    characterId: CharacterId;
    progress: number;
    alive: boolean;
    reachedTrophy: boolean;
  }>;
  bannerText: string | null;
}
