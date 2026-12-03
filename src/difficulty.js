// Difficulty curve, speed escalation, and 5 Brazilian traffic phases.

import { PHASES } from './config.js';

export function createDifficultyState() {
  return {
    speedKmh: 102,
    worldSpeed: 470,
    waveSpacing: 390,
    maxVehiclesPerWave: 1,
    fourLaneChance: 0,
    laneChangerChance: 0,
    heavyWeightBoost: 1,
    phaseIndex: 0,
    phaseName: PHASES[0].name,
    phaseBanner: '',
  };
}

/**
 * Updates `out` in-place based on distance in meters (zero allocations).
 */
export function updateDifficulty(distanceMeters, out) {
  const d = distanceMeters < 0 ? 0 : distanceMeters;

  // Asymptotic speed ramp: 102 km/h -> ~235 km/h
  const ramp = 1 - Math.exp(-d / 2600);
  const speedKmh = 102 + 138 * ramp;
  out.speedKmh = speedKmh;
  out.worldSpeed = speedKmh * 4.6;

  // Wave spacing tightens from 390 down to 215 logical units
  const densityRamp = 1 - Math.exp(-d / 2200);
  out.waveSpacing = 390 - 175 * densityRamp;

  if (d < 200) {
    out.maxVehiclesPerWave = 1;
    out.fourLaneChance = 0;
  } else if (d < 700) {
    out.maxVehiclesPerWave = 2;
    out.fourLaneChance = 0;
  } else if (d < 1800) {
    out.maxVehiclesPerWave = 3;
    out.fourLaneChance = 0;
  } else {
    out.maxVehiclesPerWave = 4;
    out.fourLaneChance = Math.min(0.45, (d - 1800) / 5000);
  }

  out.laneChangerChance = d < 1500 ? 0 : Math.min(0.18, (d - 1500) / 14000);
  out.heavyWeightBoost = 1 + Math.min(0.8, d / 3500);

  let phaseIdx = 0;
  for (let i = PHASES.length - 1; i >= 0; i--) {
    if (d >= PHASES[i].minDist) {
      phaseIdx = i;
      break;
    }
  }
  out.phaseIndex = phaseIdx;
  out.phaseName = PHASES[phaseIdx].name;
  out.phaseBanner = PHASES[phaseIdx].banner;
}
