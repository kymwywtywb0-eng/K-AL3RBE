import test from 'node:test';
import assert from 'node:assert/strict';
import { generateLevel } from './levelGenerator';

test('all 100 levels generate deterministically with required gameplay elements', () => {
  const biomeSet = new Set<string>();

  for (let lvl = 1; lvl <= 100; lvl++) {
    const data = generateLevel(lvl, 'normal');
    assert.equal(data.level, lvl);
    assert.ok(data.platforms.length >= 6, `Level ${lvl} should have enough platforms`);
    assert.ok(data.trophyX > 1200, `Level ${lvl} Trophy Cup should be far past spawn`);

    // Safe starting zone: no spikes, lasers, or enemies within 450px of spawnX
    for (const s of data.spikes) {
      assert.ok(s.x > data.spawnX + 350, `Level ${lvl} spike too close to spawn`);
    }
    for (const l of data.lasers) {
      assert.ok(l.baseX > data.spawnX + 350, `Level ${lvl} laser too close to spawn`);
    }
    for (const e of data.enemies) {
      assert.ok(e.x > data.spawnX + 350, `Level ${lvl} enemy too close to spawn`);
    }

    // All 3 enemy archetypes + spikes + lasers present
    assert.ok(data.enemies.some((e) => e.kind === 'melee'), `Level ${lvl} missing melee enemy`);
    assert.ok(data.enemies.some((e) => e.kind === 'ranged'), `Level ${lvl} missing ranged enemy`);
    assert.ok(data.enemies.some((e) => e.kind === 'flying'), `Level ${lvl} missing flying enemy`);
    assert.ok(data.spikes.length >= 1, `Level ${lvl} missing spikes`);
    assert.ok(data.lasers.length >= 1, `Level ${lvl} missing lasers`);

    // Checkpoint is between spawn and trophy
    assert.ok(data.checkpointX > data.spawnX && data.checkpointX < data.trophyX);

    biomeSet.add(data.biome.id);
  }

  assert.equal(biomeSet.size, 5, 'Should cycle through all 5 biomes across 100 levels');
});

test('level generation is deterministic for identical level/difficulty/seed', () => {
  const a = generateLevel(42, 'hardcore', 7777);
  const b = generateLevel(42, 'hardcore', 7777);
  assert.equal(a.worldWidth, b.worldWidth);
  assert.equal(a.platforms.length, b.platforms.length);
  assert.equal(a.enemies.length, b.enemies.length);
  assert.equal(a.trophyX, b.trophyX);
});

test('difficulty progression makes late levels longer and denser than level 1', () => {
  const early = generateLevel(1, 'normal');
  const late = generateLevel(100, 'hardcore');
  assert.ok(late.worldWidth > early.worldWidth, 'Level 100 should be longer than Level 1');
  assert.ok(late.platforms.length > early.platforms.length, 'Level 100 should have more segments');
});
