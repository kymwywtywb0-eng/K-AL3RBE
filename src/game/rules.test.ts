import test from 'node:test';
import assert from 'node:assert/strict';
import { CHARACTER_IDS, CHARACTERS } from '../../shared/characters';
import {
  assignUniqueCharacters,
  computeMaxJumpReach,
  formatTimeMs,
  getDifficultyConfig,
  getLaserBeamRect,
  getLaserPhase,
  isStompHit,
  recordTrophyWin,
  rectsOverlap,
} from './rules';
import { BASE_JUMP_VEL, BASE_RUN_SPEED, GRAVITY, SAFE_MAX_GAP, SAFE_MAX_STEP_UP } from './constants';
import type { LaserHazard, SaveData } from './types';

test('assignUniqueCharacters assigns distinct unique characters for 1..4 players across 50 runs', () => {
  for (let count = 1; count <= 4; count++) {
    const ids = Array.from({ length: count }, (_, i) => `player_${i + 1}`);
    for (let run = 0; run < 50; run++) {
      const assigned = assignUniqueCharacters(ids);
      const values = ids.map((id) => assigned[id]);
      assert.equal(values.length, count);
      const unique = new Set(values);
      assert.equal(unique.size, count, 'No two players should share a character');
      for (const v of values) {
        assert.ok(CHARACTER_IDS.includes(v), `Invalid character ID: ${v}`);
      }
    }
  }
});

test('assignUniqueCharacters rejects > 4 players', () => {
  assert.throws(() => assignUniqueCharacters(['a', 'b', 'c', 'd', 'e']));
});

test('all 4 characters can physically clear SAFE_MAX_GAP and SAFE_MAX_STEP_UP', () => {
  for (const id of CHARACTER_IDS) {
    const meta = CHARACTERS[id];
    const reach = computeMaxJumpReach(
      BASE_RUN_SPEED * meta.speedMult,
      BASE_JUMP_VEL * meta.jumpMult,
      GRAVITY
    );
    assert.ok(
      reach.maxHeight > SAFE_MAX_STEP_UP + 20,
      `${meta.transliteration} max jump height ${reach.maxHeight.toFixed(1)} must exceed SAFE_MAX_STEP_UP ${SAFE_MAX_STEP_UP}`
    );
    assert.ok(
      reach.maxGap > SAFE_MAX_GAP + 30,
      `${meta.transliteration} max gap ${reach.maxGap.toFixed(1)} must exceed SAFE_MAX_GAP ${SAFE_MAX_GAP}`
    );
  }
});

test('rectsOverlap detects overlapping and separated boxes accurately', () => {
  assert.equal(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 5, y: 5, w: 10, h: 10 }), true);
  assert.equal(rectsOverlap({ x: 0, y: 0, w: 10, h: 10 }, { x: 10, y: 0, w: 10, h: 10 }), false);
});

test('isStompHit distinguishes downward stomp from side collision', () => {
  assert.equal(isStompHit(104, 240, 100, 42), true);
  assert.equal(isStompHit(135, 240, 100, 42), false);
  assert.equal(isStompHit(102, -100, 100, 42), false);
});

test('getLaserPhase cycles through off -> telegraph -> active cleanly', () => {
  const laser: LaserHazard = {
    id: 1,
    x1: 200,
    y1: 100,
    x2: 200,
    y2: 350,
    baseX: 200,
    moveRangeX: 25,
    moveSpeed: 2,
    cycleDuration: 3.0,
    telegraphDuration: 0.6,
    activeDuration: 0.9,
    phaseOffset: 0,
    orientation: 'vertical',
    color: '#ff4238',
  };
  assert.equal(getLaserPhase(laser, 0.5).phase, 'off');
  assert.equal(getLaserPhase(laser, 1.8).phase, 'telegraph');
  assert.equal(getLaserPhase(laser, 2.5).phase, 'active');

  const rect = getLaserBeamRect(laser, 10);
  assert.equal(rect.h, 250);
  assert.equal(rect.x, 205);
});

test('difficulty config has only Normal and Hardcore behavior with Hardcore stricter', () => {
  const normal = getDifficultyConfig('normal');
  const hardcore = getDifficultyConfig('hardcore');
  assert.equal(normal.baseMaxHp, 3);
  assert.equal(normal.checkpointsEnabled, true);
  assert.equal(hardcore.baseMaxHp, 1);
  assert.equal(hardcore.baseLives, 1);
  assert.equal(hardcore.checkpointsEnabled, false);
  assert.ok(hardcore.enemySpeedMult > normal.enemySpeedMult);
  assert.ok(hardcore.laserTelegraphMult < normal.laserTelegraphMult);
});

test('recordTrophyWin unlocks next level and increments trophies on replay', () => {
  const initial: SaveData = {
    totalTrophies: 0,
    highestUnlocked: 1,
    selectedCharacter: 'abu_al_quroon',
    selectedDifficulty: 'normal',
    muted: false,
    levels: {},
  };
  const afterFirst = recordTrophyWin(initial, 1, 'normal', 25400);
  assert.equal(afterFirst.totalTrophies, 1);
  assert.equal(afterFirst.highestUnlocked, 2);
  assert.equal(afterFirst.levels[1].trophies, 1);
  assert.equal(afterFirst.levels[1].bestTimeMs, 25400);
  assert.equal(afterFirst.levels[1].clearedNormal, true);

  const afterReplay = recordTrophyWin(afterFirst, 1, 'hardcore', 19800);
  assert.equal(afterReplay.totalTrophies, 2);
  assert.equal(afterReplay.highestUnlocked, 2);
  assert.equal(afterReplay.levels[1].trophies, 2);
  assert.equal(afterReplay.levels[1].bestTimeMs, 19800);
  assert.equal(afterReplay.levels[1].clearedHardcore, true);
});

test('formatTimeMs formats seconds and minutes cleanly', () => {
  assert.equal(formatTimeMs(12340), '12.3s');
  assert.equal(formatTimeMs(75400), '1:15.4');
});
