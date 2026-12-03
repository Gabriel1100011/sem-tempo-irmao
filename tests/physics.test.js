import test from 'node:test';
import assert from 'node:assert/strict';

import { FIXED_DT, LANE_WIDTH, laneCenterX } from '../src/config.js';
import { createPlayerState, queueLaneSwitch, stepPlayerPhysics } from '../src/physics.js';

test('magnetic spring crosses lane fast, has bouncy overshoot, and settles cleanly', () => {
  const player = createPlayerState(2);
  const startX = laneCenterX(2);
  const targetX = laneCenterX(3);

  const res = queueLaneSwitch(player, 1, 0);
  assert.equal(res.switched, true);
  assert.equal(res.targetLane, 3);

  let firstCrossTime = null;
  let maxOvershoot = 0;

  for (let step = 1; step <= 120; step++) {
    stepPlayerPhysics(player, FIXED_DT);
    const t = step * FIXED_DT;
    if (firstCrossTime === null && player.x >= targetX) {
      firstCrossTime = t;
    }
    if (player.x > targetX) {
      maxOvershoot = Math.max(maxOvershoot, player.x - targetX);
    }
  }

  assert.ok(firstCrossTime !== null && firstCrossTime < 0.11, `Expected crossing < 110ms, got ${firstCrossTime}`);
  const overshootPct = maxOvershoot / LANE_WIDTH;
  assert.ok(
    overshootPct >= 0.05 && overshootPct <= 0.22,
    `Expected bouncy overshoot between 5% and 22%, got ${(overshootPct * 100).toFixed(1)}%`
  );
  assert.ok(Math.abs(player.x - targetX) < 1.5, `Expected settled near ${targetX}, got ${player.x}`);
  assert.ok(player.x > startX);
});

test('clamps highway bounds and triggers edgeBump on boundary tap', () => {
  const player = createPlayerState(0);
  const resLeft = queueLaneSwitch(player, -1, 0);
  assert.equal(resLeft.switched, false);
  assert.equal(resLeft.edgeBump, -1);
  assert.equal(player.targetLane, 0);

  const pRight = createPlayerState(4);
  const resRight = queueLaneSwitch(pRight, 1, 0);
  assert.equal(resRight.switched, false);
  assert.equal(resRight.edgeBump, 1);
  assert.equal(pRight.targetLane, 4);
});

test('fixed 240Hz accumulation is deterministic across 60Hz, 120Hz, and 240Hz frame chunks', () => {
  function runAtRate(hz) {
    const p = createPlayerState(2);
    queueLaneSwitch(p, -1, 0);
    const frameDt = 1 / hz;
    let acc = 0;
    const totalSteps = hz; // 1 full second
    for (let f = 0; f < totalSteps; f++) {
      acc += frameDt;
      while (acc >= FIXED_DT - 1e-12) {
        stepPlayerPhysics(p, FIXED_DT);
        acc -= FIXED_DT;
      }
    }
    return { x: p.x, vx: p.vx };
  }

  const r60 = runAtRate(60);
  const r120 = runAtRate(120);
  const r240 = runAtRate(240);

  assert.ok(Math.abs(r60.x - r240.x) < 1e-9);
  assert.ok(Math.abs(r120.x - r240.x) < 1e-9);
  assert.ok(Math.abs(r60.vx - r240.vx) < 1e-9);
});
