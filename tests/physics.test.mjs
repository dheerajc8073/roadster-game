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
