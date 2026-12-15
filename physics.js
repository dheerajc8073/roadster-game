(function (root) {
  'use strict';

  const TAU = Math.PI * 2;

  const MODES = {
    classic: {
      id: 'classic',
      label: 'Classic',
      gravity: 9.8,
      baseSpeed: 34,
      speedBonus: 6,
      fuelDrain: 24,
      thrust: 17,
      scoreMult: 1,
    },
    nitro: {
      id: 'nitro',
      label: 'Nitro',
      gravity: 10.6,
      baseSpeed: 40,
      speedBonus: 8,
      fuelDrain: 18,
      thrust: 21,
      scoreMult: 1.15,
    },
    moon: {
      id: 'moon',
      label: 'Low-G Moon',
      gravity: 5.4,
      baseSpeed: 30,
      speedBonus: 5,
      fuelDrain: 16,
      thrust: 13,
      scoreMult: 1.05,
    },
  };

  const PAINTS = {
    pearl: { id: 'pearl', label: 'Pearl', hex: 0xf3f5f8, css: '#f3f5f8' },
    blue: { id: 'blue', label: 'Electric', hex: 0x46b0ff, css: '#46b0ff' },
    amber: { id: 'amber', label: 'Sunset', hex: 0xffb347, css: '#ffb347' },
    crimson: { id: 'crimson', label: 'Crimson', hex: 0xff3b4e, css: '#ff3b4e' },
  };

  function clamp(v, a, b) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (!Number.isFinite(v)) return lo;
    return Math.min(hi, Math.max(lo, v));
  }

  function wrap(a) {
    if (!Number.isFinite(a)) return 0;
    a %= TAU;
    if (a > Math.PI) a -= TAU;
    if (a < -Math.PI) a += TAU;
    return a;
  }

  function classifyLanding(angleRad, verticalSpeed) {
    const safeAngle = Number.isFinite(angleRad) ? angleRad : Math.PI;
    const safeVs = Number.isFinite(verticalSpeed) ? verticalSpeed : -999;
    const deg = Math.abs(wrap(safeAngle)) * (180 / Math.PI);
    const vs = -safeVs;
    let tier = 3;
    if (deg < 15 && vs < 22) tier = 0;
    else if (deg < 30 && vs < 30) tier = 1;
    else if (deg < 45 && vs < 40) tier = 2;

    return {
      tier,
      mult: [1.5, 1.2, 1, 0.5][tier],
      label: ['Perfect landing', 'Good landing', 'Rough landing', 'Crashed'][tier],
      angleDeg: deg,
      verticalSpeed: vs,
    };
  }

  function computeLaunchParams(reactionSec, modeId) {
    const mode = MODES[modeId] || MODES.classic;
    const r = Number.isFinite(reactionSec) ? reactionSec : 1;
    const quality = clamp(1 - (r - 0.15) / 0.45, 0, 1);
    const initialSpeed = mode.baseSpeed + mode.speedBonus * quality;
    const acceleration = (initialSpeed * initialSpeed) / 200;
    return { mode, quality, initialSpeed, acceleration };
  }

  function computeRingPoints(combo) {
    const n = Number(combo);
    const safeCombo = Number.isFinite(n) ? Math.max(1, Math.floor(n)) : 1;
    return 100 * Math.min(safeCombo, 5);
  }

  function computeTotalScore(stats) {
    const s = stats && typeof stats === 'object' ? stats : {};
    const nonNeg = (val) => {
      const n = Number(val);
      return Number.isFinite(n) ? Math.max(0, n) : 0;
    };
    const altPts = Math.round(nonNeg(s.maxAlt) * 10);
    const airPts = Math.round(nonNeg(s.air) * 100);
    const base = nonNeg(s.ringPts) + nonNeg(s.flipPts) + altPts + airPts;
    const landingMult = nonNeg(s.landingMult ?? 1) || 1;
    const modeMult = nonNeg(s.modeMult ?? 1) || 1;
    const mult = landingMult * modeMult;
    return {
      altPts,
      airPts,
      base,
      total: Math.round(base * mult),
    };
  }

  const api = {
    TAU,
    MODES,
    PAINTS,
    clamp,
    wrap,
    classifyLanding,
    computeLaunchParams,
    computeRingPoints,
    computeTotalScore,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.RoadsterPhysics = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
