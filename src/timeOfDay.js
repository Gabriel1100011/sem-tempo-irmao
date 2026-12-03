// Dynamic Day/Night Cycle starting at Pôr do Sol and rewarding Dawn survival.

export const CYCLE_DURATION = 115; // seconds per full day/night cycle
export const NIGHT_START_T = 18;
export const NIGHT_FULL_T = 32;
export const DAWN_START_T = 72;
export const DAWN_END_T = 88;
export const DAY_END_T = 103;
export const BASE_DAWN_BONUS = 2500;

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function smoothstep(a, b, x) {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

export function createTimeOfDayState() {
  const state = {
    elapsed: 0,
    cycleCount: 0,
    nightsSurvived: 0,
    dawnAwardedInCycle: false,
    dawnTriggered: false,
    dawnBonusPoints: 0,
    phaseId: 'sunset',
    phaseLabel: 'Pôr do Sol',
    phaseIcon: '🌇',
    nightFactor: 0.12,
    headlightAlpha: 0.18,
    streetLightAlpha: 0.15,
    nightProgress: -1,
    tintStyle: 'rgba(255,140,66,0.14)',
    asphaltStyle: '#272935',
    _lastKey: '',
  };
  evaluateTimeOfDay(state, 0);
  return state;
}

export function resetTimeOfDayState(state) {
  state.elapsed = 0;
  state.cycleCount = 0;
  state.nightsSurvived = 0;
  state.dawnAwardedInCycle = false;
  state.dawnTriggered = false;
  state.dawnBonusPoints = 0;
  state._lastKey = '';
  evaluateTimeOfDay(state, 0);
}

export function stepTimeOfDay(state, dt) {
  state.dawnTriggered = false;
  state.dawnBonusPoints = 0;
  state.elapsed += dt;

  const newCycle = Math.floor(state.elapsed / CYCLE_DURATION);
  if (newCycle > state.cycleCount) {
    state.cycleCount = newCycle;
    state.dawnAwardedInCycle = false;
  }

  const t = state.elapsed % CYCLE_DURATION;

  // Award dawn survival bonus once per cycle upon crossing DAWN_END_T
  if (t >= DAWN_END_T && !state.dawnAwardedInCycle) {
    state.dawnAwardedInCycle = true;
    state.nightsSurvived += 1;
    state.dawnTriggered = true;
    state.dawnBonusPoints = BASE_DAWN_BONUS * state.nightsSurvived;
  }

  evaluateTimeOfDay(state, t);
}

function evaluateTimeOfDay(state, t) {
  let nightFactor = 0;
  let headlightAlpha = 0;
  let streetLightAlpha = 0;
  let nightProgress = -1;

  // Overlay tint RGB + Alpha
  let tintR = 255;
  let tintG = 140;
  let tintB = 66;
  let tintA = 0.14;

  // Base asphalt RGB
  let aspR = 39;
  let aspG = 41;
  let aspB = 53;

  if (t < NIGHT_START_T) {
    // 0-18s: Golden Pôr do Sol
    const k = smoothstep(0, NIGHT_START_T, t);
    state.phaseId = 'sunset';
    state.phaseLabel = 'Pôr do Sol';
    state.phaseIcon = '🌇';
    nightFactor = lerp(0.12, 0.25, k);
    headlightAlpha = lerp(0.18, 0.35, k);
    streetLightAlpha = lerp(0.12, 0.3, k);
    tintR = lerp(255, 210, k);
    tintG = lerp(142, 92, k);
    tintB = lerp(64, 118, k);
    tintA = lerp(0.14, 0.20, k);
    aspR = lerp(42, 34, k);
    aspG = lerp(43, 35, k);
    aspB = lerp(54, 48, k);
  } else if (t < NIGHT_FULL_T) {
    // 18-32s: Anoitecendo
    const k = smoothstep(NIGHT_START_T, NIGHT_FULL_T, t);
    state.phaseId = 'dusk';
    state.phaseLabel = 'Anoitecendo';
    state.phaseIcon = '🌆';
    nightFactor = lerp(0.25, 1.0, k);
    headlightAlpha = lerp(0.35, 1.0, k);
    streetLightAlpha = lerp(0.3, 1.0, k);
    nightProgress = (t - NIGHT_START_T) / (DAWN_END_T - NIGHT_START_T);
    tintR = lerp(210, 10, k);
    tintG = lerp(92, 16, k);
    tintB = lerp(118, 42, k);
    tintA = lerp(0.20, 0.44, k);
    aspR = lerp(34, 24, k);
    aspG = lerp(35, 26, k);
    aspB = lerp(48, 38, k);
  } else if (t < DAWN_START_T) {
    // 32-72s: Madrugada / Full Night
    state.phaseId = 'night';
    state.phaseLabel = 'Madrugada';
    state.phaseIcon = '🌙';
    nightFactor = 1.0;
    headlightAlpha = 1.0;
    streetLightAlpha = 1.0;
    nightProgress = (t - NIGHT_START_T) / (DAWN_END_T - NIGHT_START_T);
    tintR = 10;
    tintG = 16;
    tintB = 42;
    tintA = 0.44;
    aspR = 24;
    aspG = 26;
    aspB = 38;
  } else if (t < DAWN_END_T) {
    // 72-88s: Amanhecendo
    const k = smoothstep(DAWN_START_T, DAWN_END_T, t);
    state.phaseId = 'dawn';
    state.phaseLabel = 'Amanhecendo';
    state.phaseIcon = '🌅';
    nightFactor = lerp(1.0, 0.0, k);
    headlightAlpha = lerp(1.0, 0.08, k);
    streetLightAlpha = lerp(1.0, 0.05, k);
    nightProgress = (t - NIGHT_START_T) / (DAWN_END_T - NIGHT_START_T);
    tintR = lerp(10, 255, k);
    tintG = lerp(16, 178, k);
    tintB = lerp(42, 118, k);
    tintA = lerp(0.44, 0.14, k);
    aspR = lerp(24, 48, k);
    aspG = lerp(26, 51, k);
    aspB = lerp(38, 60, k);
  } else if (t < DAY_END_T) {
    // 88-103s: Dia Claro
    const k = smoothstep(DAWN_END_T, DAY_END_T, t);
    state.phaseId = 'day';
    state.phaseLabel = 'Dia Claro';
    state.phaseIcon = '☀️';
    nightFactor = 0;
    headlightAlpha = 0;
    streetLightAlpha = 0;
    tintR = 255;
    tintG = 225;
    tintB = 180;
    tintA = lerp(0.10, 0.04, k);
    aspR = 48;
    aspG = 51;
    aspB = 60;
  } else {
    // 103-115s: Fim de Tarde -> back to sunset
    const k = smoothstep(DAY_END_T, CYCLE_DURATION, t);
    state.phaseId = 'late_afternoon';
    state.phaseLabel = 'Fim de Tarde';
    state.phaseIcon = '🌇';
    nightFactor = lerp(0, 0.12, k);
    headlightAlpha = lerp(0, 0.18, k);
    streetLightAlpha = lerp(0, 0.12, k);
    tintR = 255;
    tintG = lerp(225, 142, k);
    tintB = lerp(180, 64, k);
    tintA = lerp(0.04, 0.14, k);
    aspR = lerp(48, 42, k);
    aspG = lerp(51, 43, k);
    aspB = lerp(60, 54, k);
  }

  state.nightFactor = nightFactor;
  state.headlightAlpha = headlightAlpha;
  state.streetLightAlpha = streetLightAlpha;
  state.nightProgress = nightProgress;

  // Quantize string creation to avoid per-frame allocations
  const qR = Math.round(tintR);
  const qG = Math.round(tintG);
  const qB = Math.round(tintB);
  const qA = Math.round(tintA * 50) / 50;
  const aR = Math.round(aspR);
  const aG = Math.round(aspG);
  const aB = Math.round(aspB);
  const key = `${qR},${qG},${qB},${qA}|${aR},${aG},${aB}`;
  if (key !== state._lastKey) {
    state._lastKey = key;
    state.tintStyle = `rgba(${qR},${qG},${qB},${qA.toFixed(2)})`;
    state.asphaltStyle = `rgb(${aR},${aG},${aB})`;
  }
}
