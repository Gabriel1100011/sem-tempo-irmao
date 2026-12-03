// Forgiving inset AABB crash detection and near-miss ("PASSOU RASPANDO!", "TROCOU TINTA!", "POR UM FIO!") detector.

import {
  HITBOX_INSET_H,
  HITBOX_INSET_W,
  NEAR_MISS_BASE_POINTS,
  NEAR_MISS_CALLOUTS,
  NEAR_MISS_PAD_X,
  NEAR_MISS_PAD_Y,
  NEAR_MISS_STREAK_WINDOW,
  PLAYER_HITBOX_H,
  PLAYER_HITBOX_W,
} from './config.js';

export function createStreakState() {
  return {
    count: 0,
    lastTime: -10,
    calloutCursor: 0,
  };
}

export function resetStreakState(streak) {
  streak.count = 0;
  streak.lastTime = -10;
  streak.calloutCursor = 0;
}

const _nearMissResults = [];

export function checkCollisions(player, playerY, pools, nowSec, streakState) {
  _nearMissResults.length = 0;

  const pHalfW = PLAYER_HITBOX_W * 0.5;
  const pHalfH = PLAYER_HITBOX_H * 0.5;
  const arr = pools.vehicles;

  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!v.active) continue;

    const vHalfW = v.width * HITBOX_INSET_W * 0.5;
    const vHalfH = v.length * HITBOX_INSET_H * 0.5;

    const dx = Math.abs(player.x - v.x);
    const dy = Math.abs(playerY - v.y);

    // 1. Crash check
    if (dx < pHalfW + vHalfW && dy < pHalfH + vHalfH) {
      return {
        crashed: true,
        hitVehicle: v,
        nearMisses: _nearMissResults,
      };
    }

    // 2. Near-miss check (once per vehicle)
    if (
      !v.nearMissAwarded &&
      dx < pHalfW + vHalfW + NEAR_MISS_PAD_X &&
      dy < pHalfH + vHalfH + NEAR_MISS_PAD_Y &&
      Math.abs(v.y - playerY) < (PLAYER_HITBOX_H + v.length) * 0.48
    ) {
      v.nearMissAwarded = true;

      if (nowSec - streakState.lastTime <= NEAR_MISS_STREAK_WINDOW) {
        streakState.count += 1;
      } else {
        streakState.count = 1;
      }
      streakState.lastTime = nowSec;

      const phrase = NEAR_MISS_CALLOUTS[streakState.calloutCursor % NEAR_MISS_CALLOUTS.length];
      streakState.calloutCursor += 1;

      const points = NEAR_MISS_BASE_POINTS * streakState.count;
      _nearMissResults.push({
        vehicle: v,
        phrase,
        points,
        streak: streakState.count,
        x: (player.x + v.x) * 0.5,
        y: playerY - 36,
      });
    }
  }

  return {
    crashed: false,
    hitVehicle: null,
    nearMisses: _nearMissResults,
  };
}
