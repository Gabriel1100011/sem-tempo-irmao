import test from 'node:test';
import assert from 'node:assert/strict';

import { LANE_COUNT } from '../src/config.js';
import { createDifficultyState, updateDifficulty } from '../src/difficulty.js';
import { createPools } from '../src/pools.js';
import { createSpawnerState, stepTraffic } from '../src/spawner.js';

function makeRng(seed = 42) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

test('spawner escalates traffic across 6000m+ without same-lane overlaps or 5-lane walls', () => {
  const pools = createPools();
  const spawner = createSpawnerState();
  const diff = createDifficultyState();
  const rng = makeRng(98765);

  let distanceMeters = 0;
  const dt = 1 / 60;
  const worldHeight = 820;

  let initialSpeed = 0;
  let peakSpeed = 0;

  for (let frame = 0; frame < 7600; frame++) {
    updateDifficulty(distanceMeters, diff);
    if (frame === 0) initialSpeed = diff.speedKmh;
    peakSpeed = Math.max(peakSpeed, diff.speedKmh);

    stepTraffic(spawner, pools, diff, worldHeight, dt, rng);
    distanceMeters += (diff.speedKmh / 3.6) * dt;

    // 1. Verify no two active vehicles in the same lane overlap
    const active = pools.vehicles.filter((v) => v.active);
    for (let i = 0; i < active.length; i++) {
      for (let j = i + 1; j < active.length; j++) {
        const a = active[i];
        const b = active[j];
        if (!a.changingLane && !b.changingLane && a.lane === b.lane) {
          const minDist = (a.length + b.length) * 0.5;
          const actualDist = Math.abs(a.y - b.y);
          assert.ok(
            actualDist >= minDist - 0.5,
            `Overlap in lane ${a.lane}: dist=${actualDist.toFixed(1)} < ${minDist}`
          );
        }
      }
    }

    // 2. Verify no horizontal band ever blocks all 5 lanes simultaneously
    for (let bandY = -100; bandY <= worldHeight; bandY += 90) {
      let blockedLanes = 0;
      for (let lane = 0; lane < LANE_COUNT; lane++) {
        const blocked = active.some(
          (v) =>
            (v.lane === lane || v.targetLane === lane) &&
            Math.abs(v.y - bandY) < v.length * 0.5 + 32
        );
        if (blocked) blockedLanes += 1;
      }
      assert.ok(blockedLanes < LANE_COUNT, `All 5 lanes blocked near y=${bandY} at frame=${frame}`);
    }
  }

  assert.ok(distanceMeters > 6000, `Expected >6000m simulated, got ${distanceMeters}`);
  assert.ok(peakSpeed > initialSpeed + 100, 'Expected substantial speed escalation');
  assert.ok(spawner.wavesSpawned > 100, 'Expected many waves spawned');
});
