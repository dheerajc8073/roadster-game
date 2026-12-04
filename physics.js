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
    return Math.min(b, Math.max(a, v));
  }

  function wrap(a) {
    a %= TAU;
    if (a > Math.PI) a -= TAU;
    if (a < -Math.PI) a += TAU;
    return a;
  }

  function classifyLanding(angleRad, verticalSpeed) {
    const deg = Math.abs(wrap(angleRad)) * (180 / Math.PI);
    const vs = -verticalSpeed;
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

  function computeRingPoints(combo) {
    const safeCombo = Math.max(1, Math.floor(combo));
    return 100 * Math.min(safeCombo, 5);
  }

  function computeTotalScore(stats) {
    const altPts = Math.round((stats.maxAlt || 0) * 10);
    const airPts = Math.round((stats.air || 0) * 100);
    const base = (stats.ringPts || 0) + (stats.flipPts || 0) + altPts + airPts;
    const mult = (stats.landingMult || 1) * (stats.modeMult || 1);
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
