import test from 'node:test';
import assert from 'node:assert/strict';

import { NEAR_MISS_CALLOUTS, laneCenterX } from '../src/config.js';
import { checkCollisions, createStreakState } from '../src/collision.js';
import { createPlayerState } from '../src/physics.js';
import { acquireVehicle, createPools } from '../src/pools.js';

test('forgiving hitboxes allow near-miss grazes without crashing and use requested PT-BR phrases', () => {
  const player = createPlayerState(2);
  const playerY = 600;
  const pools = createPools();
  const streak = createStreakState();

  const v = acquireVehicle(pools);
  v.active = true;
  v.type = 'uno_rebaixado';
  v.width = 39;
  v.length = 72;
  // Position just outside inset crash X, inside near-miss pad
  v.x = player.x + 36;
  v.y = playerY;
  v.nearMissAwarded = false;

  const res1 = checkCollisions(player, playerY, pools, 1.0, streak);
  assert.equal(res1.crashed, false);
  assert.equal(res1.nearMisses.length, 1);
  assert.ok(
    NEAR_MISS_CALLOUTS.includes(res1.nearMisses[0].phrase),
    `Unexpected callout: ${res1.nearMisses[0].phrase}`
  );
  assert.equal(streak.count, 1);

  // Second check on same vehicle does not double-award
  const res2 = checkCollisions(player, playerY, pools, 1.1, streak);
  assert.equal(res2.crashed, false);
  assert.equal(res2.nearMisses.length, 0);
});

test('solid overlap triggers crash', () => {
  const player = createPlayerState(2);
  const playerY = 600;
  const pools = createPools();
  const streak = createStreakState();

  const v = acquireVehicle(pools);
  v.active = true;
  v.width = 40;
  v.length = 74;
  v.x = laneCenterX(2) + 8;
  v.y = playerY + 10;

  const res = checkCollisions(player, playerY, pools, 2.0, streak);
  assert.equal(res.crashed, true);
  assert.equal(res.hitVehicle, v);
});
