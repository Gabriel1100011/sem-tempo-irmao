// Underdamped magnetic lane-switching physics & edge guardrail bounce.

import {
  EDGE_BUMP_IMPULSE,
  LANE_COUNT,
  MAX_YAW_RAD,
  SHOULDER_WIDTH,
  SPRING_C,
  SPRING_K,
  SWITCH_IMPULSE,
  WORLD_WIDTH,
  laneCenterX,
} from './config.js';

export function createPlayerState(startLane = 2) {
  const x = laneCenterX(startLane);
  return {
    lane: startLane,
    targetLane: startLane,
    x,
    prevX: x,
    vx: 0,
    angle: 0,
    prevAngle: 0,
    squashX: 1,
    squashY: 1,
    laneLockPulse: 0,
    switchCount: 0,
    lastSwitchDir: 0,
    comboPitchStep: 0,
    lastSwitchTime: -10,
  };
}

export function resetPlayerState(player, startLane = 2) {
  const x = laneCenterX(startLane);
  player.lane = startLane;
  player.targetLane = startLane;
  player.x = x;
  player.prevX = x;
  player.vx = 0;
  player.angle = 0;
  player.prevAngle = 0;
  player.squashX = 1;
  player.squashY = 1;
  player.laneLockPulse = 0;
  player.switchCount = 0;
  player.lastSwitchDir = 0;
  player.comboPitchStep = 0;
  player.lastSwitchTime = -10;
}

/**
 * Queues a magnetic lane shift (-1 left, +1 right).
 * Returns { switched, edgeBump, targetLane, comboPitchStep }.
 */
export function queueLaneSwitch(player, dir, nowSec = 0) {
  if (dir !== -1 && dir !== 1) {
    return { switched: false, edgeBump: 0, targetLane: player.targetLane, comboPitchStep: 0 };
  }

  const nextLane = player.targetLane + dir;
  if (nextLane < 0 || nextLane >= LANE_COUNT) {
    // Tactile guardrail spring recoil without changing lane
    player.vx += dir * EDGE_BUMP_IMPULSE;
    player.laneLockPulse = 0.7;
    return {
      switched: false,
      edgeBump: dir,
      targetLane: player.targetLane,
      comboPitchStep: 0,
    };
  }

  player.targetLane = nextLane;
  player.vx += dir * SWITCH_IMPULSE;
  player.laneLockPulse = 1;
  player.switchCount += 1;
  player.lastSwitchDir = dir;

  if (nowSec - player.lastSwitchTime <= 0.45) {
    player.comboPitchStep = Math.min(player.comboPitchStep + 1, 6);
  } else {
    player.comboPitchStep = 0;
  }
  player.lastSwitchTime = nowSec;

  return {
    switched: true,
    edgeBump: 0,
    targetLane: nextLane,
    comboPitchStep: player.comboPitchStep,
  };
}

/**
 * Advances the magnetic spring-damper physics by a fixed step dt.
 */
export function stepPlayerPhysics(player, dt) {
  player.prevX = player.x;
  player.prevAngle = player.angle;

  const targetX = laneCenterX(player.targetLane);
  const displacement = targetX - player.x;
  const accelX = SPRING_K * displacement - SPRING_C * player.vx;

  player.vx += accelX * dt;
  player.x += player.vx * dt;

  const minX = SHOULDER_WIDTH + 22;
  const maxX = WORLD_WIDTH - SHOULDER_WIDTH - 22;
  if (player.x < minX) {
    player.x = minX;
    if (player.vx < 0) player.vx = -player.vx * 0.5;
  } else if (player.x > maxX) {
    player.x = maxX;
    if (player.vx > 0) player.vx = -player.vx * 0.5;
  }

  // Update nearest logical lane index
  let nearest = Math.round((player.x - SHOULDER_WIDTH) / 76 - 0.5);
  if (nearest < 0) nearest = 0;
  if (nearest >= LANE_COUNT) nearest = LANE_COUNT - 1;
  player.lane = nearest;

  // Dynamic yaw & subtle elastic squash/stretch from lateral velocity
  let yaw = player.vx * 0.00055;
  if (yaw > MAX_YAW_RAD) yaw = MAX_YAW_RAD;
  else if (yaw < -MAX_YAW_RAD) yaw = -MAX_YAW_RAD;
  player.angle = yaw;

  const stretch = Math.min(Math.abs(player.vx) * 0.00007, 0.05);
  player.squashX = 1 + stretch;
  player.squashY = 1 / player.squashX;

  if (player.laneLockPulse > 0) {
    player.laneLockPulse = Math.max(0, player.laneLockPulse - dt * 4.5);
  }
}
