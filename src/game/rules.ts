import { assignUniqueCharacters } from '../../shared/characters';
import type { Difficulty } from '../../shared/types';
import type { LaserHazard, LaserPhase, Rect, SaveData } from './types';

export { assignUniqueCharacters };

/** Deterministic Mulberry32 PRNG */
export function createSeededRng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function rectsOverlap(a: Rect, b: Rect): boolean {
  return (
    a.x < b.x + b.w &&
    a.x + a.w > b.x &&
    a.y < b.y + b.h &&
    a.y + a.h > b.y
  );
}

/**
 * Computes whether a player falling onto an enemy executes a valid stomp attack.
 */
export function isStompHit(
  playerPrevBottom: number,
  playerVy: number,
  enemyTop: number,
  enemyHeight: number
): boolean {
  if (playerVy <= 40) return false;
  const forgiveness = Math.min(22, enemyHeight * 0.42);
  return playerPrevBottom <= enemyTop + forgiveness;
}

/**
 * Computes the phase of a timed laser hazard at elapsed time t.
 */
export function getLaserPhase(laser: LaserHazard, timeSec: number): {
  phase: LaserPhase;
  phaseProgress: number;
  offsetX: number;
} {
  const cycle = Math.max(0.8, laser.cycleDuration);
  const local = ((timeSec + laser.phaseOffset) % cycle + cycle) % cycle;
  const offEnd = Math.max(0, cycle - laser.telegraphDuration - laser.activeDuration);

  let phase: LaserPhase = 'off';
  let phaseProgress = 0;

  if (local < offEnd) {
    phase = 'off';
    phaseProgress = offEnd > 0 ? local / offEnd : 1;
  } else if (local < offEnd + laser.telegraphDuration) {
    phase = 'telegraph';
    phaseProgress = (local - offEnd) / Math.max(0.01, laser.telegraphDuration);
  } else {
    phase = 'active';
    phaseProgress = (local - offEnd - laser.telegraphDuration) / Math.max(0.01, laser.activeDuration);
  }

  const offsetX =
    laser.moveRangeX > 0
      ? Math.sin(timeSec * laser.moveSpeed + laser.phaseOffset) * laser.moveRangeX
      : 0;

  return { phase, phaseProgress, offsetX };
}

/**
 * Computes the active beam bounding rect for collision checks.
 */
export function getLaserBeamRect(laser: LaserHazard, offsetX: number): Rect {
  const thickness = 10;
  if (laser.orientation === 'vertical') {
    const x = laser.baseX + offsetX;
    return {
      x: x - thickness * 0.5,
      y: Math.min(laser.y1, laser.y2),
      w: thickness,
      h: Math.abs(laser.y2 - laser.y1),
    };
  }
  const y = laser.y1;
  return {
    x: Math.min(laser.x1, laser.x2) + offsetX,
    y: y - thickness * 0.5,
    w: Math.abs(laser.x2 - laser.x1),
    h: thickness,
  };
}

/**
 * Computes difficulty tuning multipliers strictly for Normal and Hardcore.
 */
export function getDifficultyConfig(difficulty: Difficulty): {
  baseMaxHp: number;
  baseLives: number;
  checkpointsEnabled: boolean;
  enemySpeedMult: number;
  projectileSpeedMult: number;
  laserTelegraphMult: number;
  laserActiveMult: number;
  instantDeathOnTrap: boolean;
} {
  if (difficulty === 'hardcore') {
    return {
      baseMaxHp: 1,
      baseLives: 1,
      checkpointsEnabled: false,
      enemySpeedMult: 1.32,
      projectileSpeedMult: 1.35,
      laserTelegraphMult: 0.72,
      laserActiveMult: 1.28,
      instantDeathOnTrap: true,
    };
  }
  return {
    baseMaxHp: 3,
    baseLives: 3,
    checkpointsEnabled: true,
    enemySpeedMult: 1.0,
    projectileSpeedMult: 1.0,
    laserTelegraphMult: 1.0,
    laserActiveMult: 1.0,
    instantDeathOnTrap: true,
  };
}

/**
 * Updates save data after a player claims the Trophy Cup at the end of a level.
 * Supports replaying any completed level to earn additional Trophy Cups.
 */
export function recordTrophyWin(
  save: SaveData,
  level: number,
  difficulty: Difficulty,
  elapsedMs: number
): SaveData {
  const safeLevel = Math.max(1, Math.min(100, Math.floor(level)));
  const existing = save.levels[safeLevel] ?? {
    level: safeLevel,
    trophies: 0,
    bestTimeMs: 0,
    clearedNormal: false,
    clearedHardcore: false,
  };

  const nextBest =
    existing.bestTimeMs <= 0 ? elapsedMs : Math.min(existing.bestTimeMs, elapsedMs);

  const updatedRecord = {
    level: safeLevel,
    trophies: existing.trophies + 1,
    bestTimeMs: Math.round(nextBest),
    clearedNormal: existing.clearedNormal || difficulty === 'normal',
    clearedHardcore: existing.clearedHardcore || difficulty === 'hardcore',
  };

  return {
    ...save,
    totalTrophies: save.totalTrophies + 1,
    highestUnlocked: Math.min(100, Math.max(save.highestUnlocked, safeLevel + 1)),
    levels: {
      ...save.levels,
      [safeLevel]: updatedRecord,
    },
  };
}

/**
 * Computes conservative horizontal jump reach for a character's multipliers.
 */
export function computeMaxJumpReach(
  runSpeed: number,
  jumpVel: number,
  gravity: number
): { maxHeight: number; maxGap: number; airTime: number } {
  const v = Math.abs(jumpVel);
  const airTime = (2 * v) / gravity;
  const maxHeight = (v * v) / (2 * gravity);
  const maxGap = runSpeed * airTime;
  return { maxHeight, maxGap, airTime };
}

export function formatTimeMs(ms: number): string {
  const totalSec = Math.max(0, ms / 1000);
  const mins = Math.floor(totalSec / 60);
  const secs = Math.floor(totalSec % 60);
  const tenths = Math.floor((totalSec * 10) % 10);
  if (mins > 0) {
    return `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`;
  }
  return `${secs}.${tenths}s`;
}
