import test from 'node:test';
import assert from 'node:assert/strict';

import {
  BASE_DAWN_BONUS,
  CYCLE_DURATION,
  DAWN_END_T,
  NIGHT_FULL_T,
  createTimeOfDayState,
  stepTimeOfDay,
} from '../src/timeOfDay.js';

test('starts at Pôr do Sol, enters full Madrugada, and awards Dawn bonus once per cycle', () => {
  const tod = createTimeOfDayState();
  assert.equal(tod.phaseId, 'sunset');
  assert.equal(tod.phaseLabel, 'Pôr do Sol');
  assert.ok(tod.nightFactor < 0.2);

  // Advance into Madrugada (45s)
  for (let i = 0; i < 45; i++) stepTimeOfDay(tod, 1);
  assert.equal(tod.phaseId, 'night');
  assert.equal(tod.nightFactor, 1);
  assert.equal(tod.headlightAlpha, 1);
  assert.equal(tod.nightsSurvived, 0);

  // Advance past DAWN_END_T (88s)
  let dawnTriggers = 0;
  let bonusSum = 0;
  for (let i = 45; i < 95; i++) {
    stepTimeOfDay(tod, 1);
    if (tod.dawnTriggered) {
      dawnTriggers += 1;
      bonusSum += tod.dawnBonusPoints;
    }
  }
  assert.equal(dawnTriggers, 1);
  assert.equal(bonusSum, BASE_DAWN_BONUS);
  assert.equal(tod.nightsSurvived, 1);

  // Advance through a second full cycle and verify scaled bonus (+5000)
  let secondCycleTriggers = 0;
  let secondBonus = 0;
  for (let i = 0; i < CYCLE_DURATION; i++) {
    stepTimeOfDay(tod, 1);
    if (tod.dawnTriggered) {
      secondCycleTriggers += 1;
      secondBonus += tod.dawnBonusPoints;
    }
  }
  assert.equal(secondCycleTriggers, 1);
  assert.equal(secondBonus, BASE_DAWN_BONUS * 2);
  assert.equal(tod.nightsSurvived, 2);
  assert.ok(NIGHT_FULL_T < DAWN_END_T);
});
