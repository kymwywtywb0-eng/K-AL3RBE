import type { Difficulty } from '../../shared/types';
import {
  BASE_GROUND_Y,
  getBiomeForLevel,
  PIT_Y,
  PLAYER_H,
  SAFE_MAX_GAP,
  SAFE_MAX_STEP_UP,
  WORLD_HEIGHT,
} from './constants';
import { createSeededRng, getDifficultyConfig } from './rules';
import type {
  Enemy,
  LaserHazard,
  LevelData,
  Platform,
  SpikeStrip,
  TorchProp,
} from './types';

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function makePlatform(
  id: number,
  x: number,
  y: number,
  w: number,
  h: number,
  kind: Platform['kind'] = 'solid',
  extra?: Partial<Platform>
): Platform {
  return {
    id,
    x: Math.round(x),
    y: Math.round(y),
    w: Math.round(w),
    h: Math.round(h),
    kind,
    baseX: Math.round(x),
    baseY: Math.round(y),
    moveX: extra?.moveX ?? 0,
    moveY: extra?.moveY ?? 0,
    moveSpeed: extra?.moveSpeed ?? 0,
    phase: extra?.phase ?? 0,
    crumbleState: 'intact',
    crumbleTimer: 0,
    dx: 0,
    dy: 0,
    hasTorches: extra?.hasTorches ?? false,
  };
}

/**
 * Generates any of the 100 distinct progressive levels deterministically.
 * Every gap and vertical step obeys SAFE_MAX_GAP and SAFE_MAX_STEP_UP so all 100 levels
 * are challenging yet physically completable by all 4 characters.
 */
export function generateLevel(
  levelInput: number,
  difficulty: Difficulty,
  seedOverride?: number
): LevelData {
  const level = clamp(Math.floor(levelInput), 1, 100);
  const biome = getBiomeForLevel(level);
  const diffCfg = getDifficultyConfig(difficulty);
  const seed = seedOverride ?? level * 2654435761 + (difficulty === 'hardcore' ? 997 : 101);
  const rng = createSeededRng(seed);

  // Progressive difficulty knob (0.0 at level 1 -> 1.0 at level 100)
  const tier = (level - 1) / 99;
  const hardcoreBump = difficulty === 'hardcore' ? 0.22 : 0;
  const intensity = clamp(tier + hardcoreBump, 0, 1.15);

  const platforms: Platform[] = [];
  const spikes: SpikeStrip[] = [];
  const lasers: LaserHazard[] = [];
  const enemies: Enemy[] = [];
  const torches: TorchProp[] = [];
  const chains: Array<{ x: number; length: number; swayPhase: number }> = [];

  let nextPlatformId = 1;
  let nextSpikeId = 1;
  let nextLaserId = 1;
  let nextEnemyId = 1;

  // 1. Safe Starting Bastion (open runway >= 420px, zero hazards/enemies near spawn)
  const startW = 460;
  const startY = BASE_GROUND_Y;
  platforms.push(makePlatform(nextPlatformId++, -40, startY, startW + 40, 260, 'solid', { hasTorches: true }));
  torches.push(
    { x: 48, y: startY - 46, radius: 250, color: biome.torchColor, phase: 0.4 },
    { x: 375, y: startY - 46, radius: 235, color: biome.torchColor, phase: 2.1 }
  );
  chains.push({ x: 230, length: 240, swayPhase: 0.6 });

  const spawnX = 110;
  const spawnY = startY - PLAYER_H - 2;

  let cursorX = startW;
  let cursorY = startY;

  // Segment count scales cleanly from 7 (level 1) up to 16 (level 100)
  const totalSegments = Math.round(7 + tier * 9);
  const checkpointIndex = Math.max(2, Math.floor(totalSegments * 0.5));
  let checkpointX = spawnX;
  let checkpointY = startY;

  const addSpikes = (x: number, surfaceY: number, width: number) => {
    const safeW = Math.max(44, Math.min(width, 132));
    const spikeCount = Math.max(2, Math.round(safeW / 22));
    spikes.push({
      id: nextSpikeId++,
      x: Math.round(x),
      y: Math.round(surfaceY - 22),
      w: Math.round(safeW),
      h: 22,
      orientation: 'up',
      spikeCount,
    });
  };

  const addVerticalLaser = (x: number, floorY: number, moveRangeX: number) => {
    const cycleBase = Math.max(1.85, 3.2 - tier * 1.1);
    const telegraph = Math.max(0.4, 0.72 * diffCfg.laserTelegraphMult - tier * 0.14);
    const active = Math.min(cycleBase - telegraph - 0.5, (0.85 + tier * 0.35) * diffCfg.laserActiveMult);
    const yTop = Math.max(95, floorY - 245);
    lasers.push({
      id: nextLaserId++,
      x1: Math.round(x),
      y1: Math.round(yTop),
      x2: Math.round(x),
      y2: Math.round(floorY),
      baseX: Math.round(x),
      moveRangeX: Math.round(moveRangeX),
      moveSpeed: 1.15 + tier * 1.2,
      cycleDuration: cycleBase,
      telegraphDuration: telegraph,
      activeDuration: Math.max(0.55, active),
      phaseOffset: rng() * cycleBase,
      orientation: 'vertical',
      color: '#ff4238',
    });
  };

  const addEnemy = (kind: Enemy['kind'], x: number, surfaceY: number, minX: number, maxX: number) => {
    if (kind === 'melee') {
      const w = 34;
      const h = 42;
      enemies.push({
        id: nextEnemyId++,
        kind: 'melee',
        x: Math.round(x),
        y: Math.round(surfaceY - h),
        w,
        h,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: Math.round(minX + 12),
        patrolMaxX: Math.round(Math.max(minX + 60, maxX - w - 12)),
        anchorY: Math.round(surfaceY - h),
        hp: 1,
        maxHp: 1,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 0.4 + rng() * 0.6,
        hitFlash: 0,
        koTimer: 0,
        animTime: rng() * 6,
        alive: true,
      });
    } else if (kind === 'ranged') {
      const w = 32;
      const h = 48;
      enemies.push({
        id: nextEnemyId++,
        kind: 'ranged',
        x: Math.round(x),
        y: Math.round(surfaceY - h),
        w,
        h,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: Math.round(minX + 10),
        patrolMaxX: Math.round(maxX - w - 10),
        anchorY: Math.round(surfaceY - h),
        hp: 1,
        maxHp: 1,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 0.9 + rng() * 0.8,
        hitFlash: 0,
        koTimer: 0,
        animTime: rng() * 6,
        alive: true,
      });
    } else {
      const w = 40;
      const h = 28;
      const hoverY = clamp(surfaceY - 145 - rng() * 45, 165, 390);
      enemies.push({
        id: nextEnemyId++,
        kind: 'flying',
        x: Math.round(x),
        y: Math.round(hoverY),
        w,
        h,
        vx: 0,
        vy: 0,
        facing: -1,
        patrolMinX: Math.round(minX - 60),
        patrolMaxX: Math.round(maxX + 60),
        anchorY: Math.round(hoverY),
        hp: 1,
        maxHp: 1,
        state: 'patrol',
        stateTimer: 0,
        attackCooldown: 1.0 + rng() * 1.1,
        hitFlash: 0,
        koTimer: 0,
        animTime: rng() * 6,
        alive: true,
      });
    }
  };

  for (let i = 0; i < totalSegments; i++) {
    // Decorative hanging chain occasionally
    if (rng() < 0.55) {
      chains.push({
        x: Math.round(cursorX + 60 + rng() * 140),
        length: Math.round(160 + rng() * 200),
        swayPhase: rng() * Math.PI * 2,
      });
    }

    // Mid-level Checkpoint Sanctuary
    if (i === checkpointIndex) {
      const gap = Math.round(92 + rng() * 58);
      cursorX += gap;
      cursorY = clamp(cursorY + (rng() < 0.5 ? -36 : 24), 390, 560);
      const cpW = 280;
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, cpW, 280, 'solid', { hasTorches: true }));
      checkpointX = cursorX + cpW * 0.5;
      checkpointY = cursorY;
      torches.push({
        x: checkpointX,
        y: cursorY - 52,
        radius: 250,
        color: diffCfg.checkpointsEnabled ? '#ffbe4a' : '#4a5568',
        phase: 0,
        isCheckpoint: true,
        activated: false,
      });
      cursorX += cpW;
      continue;
    }

    // Choose modular archetype
    const roll = rng();
    const isOpeningSegment = i === 0;
    const isEarlyLevel = level <= 3 && i < 2;

    if (isOpeningSegment) {
      // Approachable first jump with clear visual telegraphing
      const gap = 98;
      cursorX += gap;
      const platW = 300;
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, platW, 260, 'solid', { hasTorches: true }));
      torches.push({ x: cursorX + platW - 44, y: cursorY - 46, radius: 200, color: biome.torchColor, phase: rng() * 6 });
      // Safe melee enemy far enough ahead to teach stomp/dash
      addEnemy('melee', cursorX + platW * 0.62, cursorY, cursorX + 70, cursorX + platW);
      cursorX += platW;
      continue;
    }

    if (roll < 0.24 && !isEarlyLevel) {
      // Archetype A: Moving Steel Viaduct over bottomless pit
      const entryGap = Math.round(88 + rng() * 52);
      const moveRange = Math.round(52 + tier * 40);
      const movingW = Math.round(clamp(132 - tier * 24, 98, 136));
      const moverY = clamp(cursorY + (rng() - 0.5) * 60, 360, 560);
      const moverX = cursorX + entryGap + moveRange;
      platforms.push(
        makePlatform(nextPlatformId++, moverX, moverY, movingW, 28, 'moving', {
          moveX: moveRange,
          moveY: rng() < 0.35 ? 38 : 0,
          moveSpeed: 1.15 + tier * 0.9,
          phase: rng() * Math.PI * 2,
        })
      );

      // Optional swooping flying enemy guarding the chasm
      if (i >= 1 && (rng() < 0.5 + intensity * 0.35)) {
        addEnemy('flying', moverX + movingW * 0.5, moverY, moverX - 90, moverX + movingW + 90);
      }

      // Landing bastion after moving platform
      cursorX = moverX + movingW + moveRange + Math.round(92 + rng() * 48);
      cursorY = clamp(moverY + (rng() - 0.5) * 50, 370, 560);
      const landW = Math.round(250 + rng() * 90);
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, landW, 280, 'solid'));
      torches.push({ x: cursorX + 40, y: cursorY - 46, radius: 195, color: biome.torchColor, phase: rng() * 6 });

      if (rng() < 0.58 + tier * 0.3) {
        addVerticalLaser(cursorX + landW * 0.55, cursorY, rng() < 0.35 + tier * 0.3 ? 34 : 0);
      } else {
        addEnemy('melee', cursorX + landW * 0.6, cursorY, cursorX + 40, cursorX + landW);
      }

      cursorX += landW;
    } else if (roll < 0.48) {
      // Archetype B: Stepped Laser & Spike Gauntlet
      const gap = Math.round(95 + rng() * Math.min(75, SAFE_MAX_GAP - 110));
      cursorX += gap;
      const stepDelta = Math.round((rng() * 2 - 1) * SAFE_MAX_STEP_UP * 0.8);
      cursorY = clamp(cursorY + stepDelta, 355, 575);

      const platW = Math.round(clamp(340 + rng() * 140, 320, 480));
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, platW, 280, 'solid', { hasTorches: true }));
      torches.push({ x: cursorX + 36, y: cursorY - 46, radius: 200, color: biome.torchColor, phase: rng() * 6 });

      // Spike strip with generous jump-over margin on both sides
      const spikeW = rng() < 0.5 ? 66 : 88;
      const spikeX = cursorX + 108;
      addSpikes(spikeX, cursorY, spikeW);

      // Timed vertical laser beyond spikes (always spaced cleanly)
      if (!isEarlyLevel || i === totalSegments - 1) {
        const laserX = cursorX + platW - 102;
        if (laserX - (spikeX + spikeW) > 52) {
          addVerticalLaser(laserX, cursorY, level >= 8 && rng() < 0.45 ? 28 : 0);
        }
      }

      // Elevated optional sniper perch holding a ranged enemy
      if (platW >= 360 && rng() < 0.62 + tier * 0.25) {
        const perchY = clamp(cursorY - 96, 250, 470);
        const perchW = 110;
        const perchX = cursorX + platW * 0.5 - perchW * 0.5;
        platforms.push(makePlatform(nextPlatformId++, perchX, perchY, perchW, 22, 'solid'));
        addEnemy('ranged', perchX + perchW * 0.5 - 16, perchY, perchX, perchX + perchW);
      }

      cursorX += platW;
    } else if (roll < 0.72) {
      // Archetype C: Crumbling Bridge & Aerial Swoopers
      const count = 2 + (tier > 0.45 && rng() < 0.5 ? 1 : 0);
      for (let c = 0; c < count; c++) {
        const gap = Math.round(92 + rng() * 58);
        cursorX += gap;
        cursorY = clamp(cursorY + (rng() < 0.45 ? -44 : 26), 360, 565);
        const cW = Math.round(clamp(124 - tier * 16, 102, 132));
        platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, cW, 26, 'crumble'));
        if (c === 1 && rng() < 0.65 + intensity * 0.25) {
          addEnemy('flying', cursorX + cW * 0.5, cursorY, cursorX - 100, cursorX + cW + 100);
        }
        cursorX += cW;
      }

      const landGap = Math.round(95 + rng() * 48);
      cursorX += landGap;
      cursorY = clamp(cursorY - 22, 370, 560);
      const landW = 240;
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, landW, 280, 'solid'));
      torches.push({ x: cursorX + landW - 36, y: cursorY - 46, radius: 195, color: biome.torchColor, phase: rng() * 6 });
      addEnemy('melee', cursorX + landW * 0.55, cursorY, cursorX + 36, cursorX + landW);
      cursorX += landW;
    } else {
      // Archetype D: Split-Tier Citadel Combat Deck (Melee + Ranged + Spikes)
      const gap = Math.round(96 + rng() * 64);
      cursorX += gap;
      cursorY = clamp(cursorY + (rng() < 0.5 ? -62 : 42), 365, 570);
      const platW = Math.round(330 + rng() * 110);
      platforms.push(makePlatform(nextPlatformId++, cursorX, cursorY, platW, 280, 'solid', { hasTorches: true }));
      torches.push(
        { x: cursorX + 42, y: cursorY - 46, radius: 205, color: biome.torchColor, phase: rng() * 6 },
        { x: cursorX + platW - 42, y: cursorY - 46, radius: 205, color: biome.torchColor, phase: rng() * 6 }
      );

      // Melee charger on the deck
      addEnemy('melee', cursorX + platW * 0.42, cursorY, cursorX + 36, cursorX + platW - 90);

      // Ranged shooter at the far back
      if (platW >= 340) {
        addEnemy('ranged', cursorX + platW - 64, cursorY, cursorX + platW - 100, cursorX + platW);
      }

      // Optional spike hazard mid-deck for tighter footwork on higher levels
      if (level >= 4 && rng() < 0.55) {
        addSpikes(cursorX + 115, cursorY, 44);
      }

      // Aerial threat on harder tiers
      if (rng() < 0.35 + intensity * 0.45) {
        addEnemy('flying', cursorX + platW * 0.65, cursorY, cursorX, cursorX + platW);
      }

      cursorX += platW;
    }
  }

  // Ensure every level contains at least one of each enemy archetype & hazard type
  // so players immediately experience the full roster on any trial they launch.
  const hasMelee = enemies.some((e) => e.kind === 'melee');
  const hasRanged = enemies.some((e) => e.kind === 'ranged');
  const hasFlying = enemies.some((e) => e.kind === 'flying');
  const solidMid = platforms.find((p) => p.kind === 'solid' && p.x > 650 && p.w >= 220);

  if (!hasMelee && solidMid) {
    addEnemy('melee', solidMid.x + solidMid.w * 0.5, solidMid.y, solidMid.x + 20, solidMid.x + solidMid.w - 20);
  }
  if (!hasRanged && solidMid) {
    addEnemy('ranged', solidMid.x + solidMid.w - 52, solidMid.y, solidMid.x + solidMid.w - 90, solidMid.x + solidMid.w - 10);
  }
  if (!hasFlying) {
    const midX = Math.max(820, cursorX * 0.55);
    addEnemy('flying', midX, BASE_GROUND_Y - 30, midX - 160, midX + 160);
  }
  if (spikes.length === 0 && solidMid) {
    addSpikes(solidMid.x + 88, solidMid.y, 44);
  }
  if (lasers.length === 0 && solidMid) {
    addVerticalLaser(solidMid.x + solidMid.w * 0.68, solidMid.y, 0);
  }

  // Final Sanctuary Altar holding the Trophy Cup
  const finalGap = Math.round(clamp(108 + tier * 38, 100, SAFE_MAX_GAP - 20));
  cursorX += finalGap;
  const altarY = clamp(cursorY - 34, 370, 520);
  const altarW = 360;
  platforms.push(makePlatform(nextPlatformId++, cursorX, altarY, altarW, 340, 'solid', { hasTorches: true }));

  const trophyX = cursorX + altarW * 0.58;
  const trophyY = altarY - 56;
  torches.push(
    { x: cursorX + 54, y: altarY - 46, radius: 220, color: '#ffcf6b', phase: 0.7 },
    { x: trophyX, y: trophyY + 12, radius: 310, color: '#ffd97a', phase: 1.5 },
    { x: cursorX + altarW - 46, y: altarY - 46, radius: 220, color: '#ffcf6b', phase: 2.8 }
  );

  return {
    level,
    difficulty,
    seed,
    biome,
    worldWidth: cursorX + altarW + 120,
    worldHeight: WORLD_HEIGHT,
    pitY: PIT_Y,
    spawnX,
    spawnY,
    checkpointX,
    checkpointY,
    trophyX,
    trophyY,
    platforms,
    spikes,
    lasers,
    enemies,
    torches,
    chains,
    enemyCount: enemies.length,
    hazardCount: spikes.length + lasers.length,
  };
}
