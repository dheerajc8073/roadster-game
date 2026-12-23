import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const physics = require('../physics.js');

test('wrap normalizes angles into [-pi, pi]', () => {
  assert.ok(Math.abs(physics.wrap(Math.PI * 2)) < 1e-9);
  assert.ok(Math.abs(physics.wrap(Math.PI * 2.5) - Math.PI / 2) < 1e-9);
  assert.ok(Math.abs(physics.wrap(-Math.PI * 2.5) + Math.PI / 2) < 1e-9);
});

test('classifyLanding assigns tiers and multipliers accurately', () => {
  const perfect = physics.classifyLanding(0.1, -10);
  assert.equal(perfect.tier, 0);
  assert.equal(perfect.mult, 1.5);
  assert.equal(perfect.label, 'Perfect landing');

  const good = physics.classifyLanding(20 * Math.PI / 180, -25);
  assert.equal(good.tier, 1);
  assert.equal(good.mult, 1.2);

  const rough = physics.classifyLanding(35 * Math.PI / 180, -35);
  assert.equal(rough.tier, 2);
  assert.equal(rough.mult, 1);

  const crash = physics.classifyLanding(60 * Math.PI / 180, -10);
  assert.equal(crash.tier, 3);
  assert.equal(crash.mult, 0.5);
  assert.equal(crash.label, 'Crashed');
});

test('computeRingPoints caps combo multiplier at 5x', () => {
  assert.equal(physics.computeRingPoints(1), 100);
  assert.equal(physics.computeRingPoints(3), 300);
  assert.equal(physics.computeRingPoints(5), 500);
  assert.equal(physics.computeRingPoints(9), 500);
});

test('computeTotalScore applies landing and mode multipliers', () => {
  const res = physics.computeTotalScore({
    ringPts: 300,
    flipPts: 500,
    maxAlt: 20,
    air: 4.5,
    landingMult: 1.5,
    modeMult: physics.MODES.nitro.scoreMult,
  });
  assert.equal(res.altPts, 200);
  assert.equal(res.airPts, 450);
  assert.equal(res.base, 1450);
  assert.equal(res.total, Math.round(1450 * 1.5 * 1.15));
});

test('clamp handles reversed bounds safely', () => {
  assert.equal(physics.clamp(5, 10, 0), 5);
  assert.equal(physics.clamp(-3, 10, 0), 0);
  assert.equal(physics.clamp(15, 10, 0), 10);
});

test('computeRingPoints and computeTotalScore guard non-finite and negative inputs', () => {
  assert.equal(physics.computeRingPoints(NaN), 100);
  assert.equal(physics.computeRingPoints(0), 100);
  assert.equal(physics.computeRingPoints(2.9), 200);

  const empty = physics.computeTotalScore(null);
  assert.equal(empty.total, 0);

  const negative = physics.computeTotalScore({
    ringPts: -50,
    flipPts: NaN,
    maxAlt: -10,
    air: -2,
    landingMult: 1,
    modeMult: 1,
  });
  assert.equal(negative.altPts, 0);
  assert.equal(negative.airPts, 0);
  assert.equal(negative.total, 0);
});

test('wrap, clamp, and classifyLanding guard non-finite inputs', () => {
  assert.equal(physics.wrap(Number.NaN), 0);
  assert.equal(physics.wrap(Number.POSITIVE_INFINITY), 0);
  assert.equal(physics.clamp(Number.NaN, 2, 10), 2);

  const invalid = physics.classifyLanding(Number.NaN, Number.NaN);
  assert.equal(invalid.tier, 3);
  assert.ok(Number.isFinite(invalid.angleDeg));
});

test('computeLaunchParams scales speed by reaction time and game mode', () => {
  const fast = physics.computeLaunchParams(0.1, 'nitro');
  const slow = physics.computeLaunchParams(0.8, 'nitro');
  assert.equal(fast.quality, 1);
  assert.equal(slow.quality, 0);
  assert.ok(fast.initialSpeed > slow.initialSpeed);
  assert.equal(fast.acceleration, (fast.initialSpeed * fast.initialSpeed) / 200);
});

test('computeHudTelemetry computes speed, angle tier, combo badge, and clamped fuel', () => {
  const airHud = physics.computeHudTelemetry(
    { ringPts: 200, flipPts: 500, maxAlt: 12.4, air: 2.1, vx: 30, vy: 40, y: 10.7, fl: 1, th: 0.4, combo: 7, fuel: 140 },
    { mode: 'air' },
    0.7,
  );
  assert.equal(airHud.score, 200 + 500 + 124 + 210);
  assert.equal(airHud.speedKmh, Math.round(50 * 3.6));
  assert.equal(airHud.altitudeM, 10);
  assert.equal(airHud.angleClass, 'ang-warn');
  assert.equal(airHud.comboVisible, true);
  assert.equal(airHud.comboText, 'Combo x5');
  assert.equal(airHud.fuelPct, 100);

  const safeFallback = physics.computeHudTelemetry({ fuel: -10, combo: 1, th: NaN }, { mode: 'menu' }, 0.7);
  assert.equal(safeFallback.score, 0);
  assert.equal(safeFallback.fuelPct, 0);
  assert.equal(safeFallback.comboVisible, false);
});

test('computeRunSummary calculates new best, tier title, and speed without negative NaNs', () => {
  const summary = physics.computeRunSummary(
    { ringPts: 300, flipPts: 500, maxAlt: 15, air: 3.24 },
    { mult: 1.5, land: 0, top: 40 },
    1000,
    'moon',
  );
  assert.equal(summary.title, 'Perfect landing');
  assert.equal(summary.newBest, true);
  assert.equal(summary.nextBest, summary.score.total);
  assert.equal(summary.topSpeedKmh, 144);
  assert.equal(summary.airSec, '3.2');
});

test('physics helpers reject booleans, blank strings, and Object.prototype mode keys', () => {
  const launchProto = physics.computeLaunchParams(true, 'constructor');
  assert.equal(launchProto.mode.id, 'classic');
  assert.equal(launchProto.quality, physics.computeLaunchParams(1, 'classic').quality);

  const scoreBool = physics.computeTotalScore({
    ringPts: true,
    flipPts: '',
    maxAlt: false,
    air: null,
  });
  assert.equal(scoreBool.total, 0);

  const hud = physics.computeHudTelemetry({ fuel: '', combo: true }, { mode: 'menu' }, 0.7);
  assert.equal(hud.fuelPct, 100);
  assert.equal(hud.comboVisible, false);

  const summary = physics.computeRunSummary({ maxAlt: 10 }, { mult: 1, land: 0 }, true, 'toString');
  assert.equal(summary.mode.id, 'classic');
});

test('getMode, getPaint, and formatReactionLabel handle valid and invalid inputs safely', () => {
  assert.equal(physics.getMode('nitro').id, 'nitro');
  assert.equal(physics.getMode('constructor').id, 'classic');
  assert.equal(physics.getMode(null).id, 'classic');

  assert.equal(physics.getPaint('crimson').id, 'crimson');
  assert.equal(physics.getPaint('toString').id, 'pearl');
  assert.equal(physics.getPaint(undefined).id, 'pearl');

  assert.equal(physics.formatReactionLabel(0.234), '234 ms');
  assert.equal(physics.formatReactionLabel(-0.5), '0 ms');
  assert.equal(physics.formatReactionLabel(1.0), 'Late launch');
  assert.equal(physics.formatReactionLabel(Number.NaN), 'Late launch');
});

test('computeHudTelemetry and computeRunSummary ignore boolean speed, altitude, and airtime values', () => {
  const hudRun = physics.computeHudTelemetry({ v: true, y: true, fl: true, th: true }, { mode: 'run' }, 0.7);
  assert.equal(hudRun.speedKmh, 0);
  assert.equal(hudRun.altitudeM, 0);
  assert.equal(hudRun.flips, 0);
  assert.equal(hudRun.angleDeg, 0);

  const hudSlide = physics.computeHudTelemetry({ vx: true }, { mode: 'slide' }, 0.7);
  assert.equal(hudSlide.speedKmh, 0);

  const summary = physics.computeRunSummary(
    { maxAlt: true, air: true },
    { mult: 1, land: 0, top: true },
    0,
    'classic',
  );
  assert.equal(summary.topSpeedKmh, 0);
  assert.equal(summary.peakAltM, 0);
  assert.equal(summary.airSec, '0.0');
});

test('computeRunSummary sanitizes rings/flips and helpers ignore array inputs', () => {
  const summary = physics.computeRunSummary(
    { rings: -3, fl: 2.9, maxAlt: 5, air: 1 },
    { mult: 1.2, land: 1, top: 20 },
    0,
    'classic',
  );
  assert.equal(summary.rings, 0);
  assert.equal(summary.flips, 2);

  assert.equal(physics.computeTotalScore(['bad']).total, 0);
  assert.equal(physics.computeHudTelemetry(['bad'], ['bad'], 0.7).score, 0);
  assert.equal(physics.computeRunSummary(['bad'], ['bad'], 0, 'classic').rings, 0);
});

test('classifyLanding avoids -0 verticalSpeed and computeTotalScore guards finite overflow', () => {
  const zeroVert = physics.classifyLanding(0, 0);
  assert.equal(Object.is(zeroVert.verticalSpeed, -0), false);
  assert.equal(zeroVert.verticalSpeed, 0);

  const overflow = physics.computeTotalScore({
    maxAlt: 1e308,
    air: 1e308,
    ringPts: 1e308,
    flipPts: 1e308,
    landingMult: 1e308,
  });
  assert.equal(overflow.altPts, 0);
  assert.equal(overflow.airPts, 0);
  assert.equal(overflow.base, 0);
  assert.equal(overflow.total, 0);

  const multOverflow = physics.computeTotalScore({
    ringPts: 100,
    landingMult: 1e308,
    modeMult: 10,
  });
  assert.equal(multOverflow.base, 100);
  assert.equal(multOverflow.total, 0);
});

