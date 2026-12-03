// Fair-Corridor Traffic Director, same-lane headway solver, and telegraphed lane changers.

import { LANE_COUNT, TRAFFIC_TYPES, TRAFFIC_TYPE_KEYS, laneCenterX } from './config.js';
import { acquireVehicle } from './pools.js';

const _candidateLanes = [0, 0, 0, 0, 0];
const _eligibleTypes = [];

export function createSpawnerState() {
  return {
    distSinceWave: 240,
    safeLane: 2,
    prevSafeLane: 2,
    wavesSpawned: 0,
  };
}

export function resetSpawnerState(spawner) {
  spawner.distSinceWave = 240;
  spawner.safeLane = 2;
  spawner.prevSafeLane = 2;
  spawner.wavesSpawned = 0;
}

function pickVehicleTypeForLane(lane, heavyBoost, rng) {
  _eligibleTypes.length = 0;
  let totalWeight = 0;
  for (let i = 0; i < TRAFFIC_TYPE_KEYS.length; i++) {
    const key = TRAFFIC_TYPE_KEYS[i];
    const spec = TRAFFIC_TYPES[key];
    // Check if lane is in preferredLanes
    let ok = false;
    for (let j = 0; j < spec.preferredLanes.length; j++) {
      if (spec.preferredLanes[j] === lane) {
        ok = true;
        break;
      }
    }
    if (!ok) continue;

    let w = spec.weight;
    if (key === 'truck' || key === 'bus') {
      w *= heavyBoost;
    }
    _eligibleTypes.push(key);
    totalWeight += w;
  }

  let r = rng() * totalWeight;
  for (let i = 0; i < _eligibleTypes.length; i++) {
    const key = _eligibleTypes[i];
    const spec = TRAFFIC_TYPES[key];
    let w = spec.weight;
    if (key === 'truck' || key === 'bus') w *= heavyBoost;
    r -= w;
    if (r <= 0) return key;
  }
  return _eligibleTypes[0] || 'hatch';
}

function hasLaneClearance(pools, lane, spawnY, vehicleLength, minGap = 115) {
  const arr = pools.vehicles;
  const halfNew = vehicleLength * 0.5;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!v.active) continue;
    if (v.lane !== lane && v.targetLane !== lane) continue;
    const dist = Math.abs(v.y - spawnY);
    if (dist < halfNew + v.length * 0.5 + minGap) {
      return false;
    }
  }
  return true;
}

function isLaneWindowClear(pools, lane, yCenter, halfWindow) {
  const arr = pools.vehicles;
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!v.active) continue;
    if (v.lane !== lane && v.targetLane !== lane) continue;
    if (Math.abs(v.y - yCenter) < halfWindow + v.length * 0.5) {
      return false;
    }
  }
  return true;
}

function countOpenLanesAroundY(pools, yCenter, halfWindow, excludeLane) {
  let open = 0;
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    if (lane === excludeLane) continue;
    if (isLaneWindowClear(pools, lane, yCenter, halfWindow)) {
      open += 1;
    }
  }
  return open;
}

export function spawnWave(spawner, pools, difficulty, rng = Math.random) {
  spawner.prevSafeLane = spawner.safeLane;

  // Wander safeLane by -1, 0, or +1 (weighted to encourage weaving)
  const stepRoll = rng();
  let delta = 0;
  if (stepRoll < 0.36) delta = -1;
  else if (stepRoll < 0.72) delta = 1;

  let nextSafe = spawner.safeLane + delta;
  if (nextSafe < 0) nextSafe = 1;
  if (nextSafe >= LANE_COUNT) nextSafe = LANE_COUNT - 2;
  spawner.safeLane = nextSafe;

  // Build candidate lanes excluding nextSafe
  let candCount = 0;
  for (let lane = 0; lane < LANE_COUNT; lane++) {
    if (lane === nextSafe) continue;
    // When spacing is tight and safeLane shifted, keep prevSafeLane open too for clean diagonal weave
    if (nextSafe !== spawner.prevSafeLane && lane === spawner.prevSafeLane && difficulty.waveSpacing < 275) {
      continue;
    }
    _candidateLanes[candCount++] = lane;
  }

  // Shuffle candidates in-place
  for (let i = candCount - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = _candidateLanes[i];
    _candidateLanes[i] = _candidateLanes[j];
    _candidateLanes[j] = tmp;
  }

  let desiredCount = 1;
  if (difficulty.maxVehiclesPerWave === 2) {
    desiredCount = rng() < 0.65 ? 2 : 1;
  } else if (difficulty.maxVehiclesPerWave === 3) {
    const r = rng();
    desiredCount = r < 0.25 ? 1 : r < 0.7 ? 2 : 3;
  } else if (difficulty.maxVehiclesPerWave >= 4) {
    const r = rng();
    if (r < difficulty.fourLaneChance) desiredCount = 4;
    else if (r < 0.72) desiredCount = 3;
    else desiredCount = 2;
  }

  if (desiredCount > candCount) desiredCount = candCount;

  for (let i = 0; i < desiredCount; i++) {
    const lane = _candidateLanes[i];
    const typeKey = pickVehicleTypeForLane(lane, difficulty.heavyWeightBoost, rng);
    const spec = TRAFFIC_TYPES[typeKey];
    const spawnY = -spec.length * 0.5 - 30 - rng() * 52;

    if (!hasLaneClearance(pools, lane, spawnY, spec.length, 110)) {
      continue;
    }

    const v = acquireVehicle(pools);
    if (!v) break;

    const x = laneCenterX(lane);
    const speedJitter = 0.92 + rng() * 0.16;
    const baseSpeed = difficulty.worldSpeed * spec.speedFactor * speedJitter;

    v.active = true;
    v.type = typeKey;
    v.colorIdx = Math.floor(rng() * spec.colors.length);
    v.lane = lane;
    v.targetLane = lane;
    v.x = x;
    v.prevX = x;
    v.y = spawnY;
    v.prevY = spawnY;
    v.width = spec.width;
    v.length = spec.length;
    v.baseSpeed = baseSpeed;
    v.speed = baseSpeed;
    v.braking = false;
    v.blinkerDir = 0;
    v.blinkerTimer = 0;
    v.changingLane = false;
    v.laneChangeT = 0;
    v.startChangeX = x;
    v.nearMissAwarded = false;
    v.honked = false;
  }

  spawner.wavesSpawned += 1;
}

export function stepTraffic(spawner, pools, difficulty, worldHeight, dt, rng = Math.random) {
  const arr = pools.vehicles;

  // 1. Advance vehicles & handle lane-change state machine
  for (let i = 0; i < arr.length; i++) {
    const v = arr[i];
    if (!v.active) continue;

    v.prevX = v.x;
    v.prevY = v.y;

    // Telegraphed lane-changer trigger
    if (
      difficulty.laneChangerChance > 0 &&
      v.blinkerDir === 0 &&
      !v.changingLane &&
      v.type !== 'bus' &&
      v.type !== 'truck' &&
      v.y > 40 &&
      v.y < worldHeight * 0.34 &&
      rng() < difficulty.laneChangerChance * dt * 1.4
    ) {
      const tryDir = rng() < 0.5 ? -1 : 1;
      const adjLane = v.lane + tryDir;
      if (
        adjLane >= 0 &&
        adjLane < LANE_COUNT &&
        isLaneWindowClear(pools, adjLane, v.y, 165) &&
        countOpenLanesAroundY(pools, v.y, 140, adjLane) >= 1
      ) {
        v.blinkerDir = tryDir;
        v.blinkerTimer = 0.75;
        v.targetLane = adjLane;
      }
    }

    if (v.blinkerDir !== 0 && !v.changingLane) {
      v.blinkerTimer -= dt;
      if (v.blinkerTimer <= 0) {
        // Re-verify target lane is still safe and won't wall off highway
        if (
          isLaneWindowClear(pools, v.targetLane, v.y, 145) &&
          countOpenLanesAroundY(pools, v.y, 130, v.targetLane) >= 1
        ) {
          v.changingLane = true;
          v.laneChangeT = 0;
          v.startChangeX = v.x;
        } else {
          // Abort lane change cleanly
          v.blinkerDir = 0;
          v.targetLane = v.lane;
        }
      }
    }

    if (v.changingLane) {
      v.laneChangeT += dt / 0.45;
      if (v.laneChangeT >= 1) {
        v.x = laneCenterX(v.targetLane);
        v.lane = v.targetLane;
        v.changingLane = false;
        v.blinkerDir = 0;
      } else {
        // Smooth ease-in-out
        const t = v.laneChangeT;
        const ease = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        v.x = v.startChangeX + (laneCenterX(v.targetLane) - v.startChangeX) * ease;
      }
    }

    // Move downward relative to player forward velocity
    v.y += (difficulty.worldSpeed - v.speed) * dt;

    if (v.y - v.length * 0.5 > worldHeight + 80) {
      v.active = false;
    }
  }

  // 2. Same-lane headway solver (prevent overlapping cars in the same lane)
  for (let i = 0; i < arr.length; i++) {
    const follower = arr[i];
    if (!follower.active) continue;

    let minGap = Infinity;
    let leaderSpeed = follower.baseSpeed;

    for (let j = 0; j < arr.length; j++) {
      if (i === j) continue;
      const leader = arr[j];
      if (!leader.active) continue;
      if (leader.lane !== follower.lane && leader.targetLane !== follower.lane) continue;

      // Leader is ahead of follower (higher Y on screen, i.e. closer to player / further down?
      // Wait: traffic moves DOWN the screen as player overtakes them!
      // A slower vehicle ahead in the highway has SMALLER y (higher up on screen).
      // A faster trailing vehicle below it has LARGER y and moves UP relative to slower car (smaller downward speed).
      if (leader.y < follower.y) {
        const edgeGap = (follower.y - follower.length * 0.5) - (leader.y + leader.length * 0.5);
        if (edgeGap < minGap) {
          minGap = edgeGap;
          leaderSpeed = leader.speed;
        }
      }
    }

    if (minGap < 48) {
      if (follower.speed > leaderSpeed) {
        follower.speed = leaderSpeed;
      }
      follower.braking = true;
      // Hard safety separation if spawned close
      if (minGap < 18) {
        follower.y += (18 - minGap);
      }
    } else {
      follower.braking = false;
      if (follower.speed < follower.baseSpeed) {
        follower.speed = Math.min(follower.baseSpeed, follower.speed + 180 * dt);
      }
    }
  }

  // 3. Wave spawner accumulator
  spawner.distSinceWave += difficulty.worldSpeed * dt * 0.55;
  if (spawner.distSinceWave >= difficulty.waveSpacing) {
    spawner.distSinceWave -= difficulty.waveSpacing;
    spawnWave(spawner, pools, difficulty, rng);
  }
}
