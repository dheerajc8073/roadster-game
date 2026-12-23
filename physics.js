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

  function finiteNum(val, fallback) {
    if (typeof val === 'boolean' || val === null || val === undefined) return fallback;
    if (typeof val === 'string' && val.trim() === '') return fallback;
    const n = Number(val);
    return Number.isFinite(n) ? n : fallback;
  }

  function getMode(modeId) {
    return typeof modeId === 'string' && Object.hasOwn(MODES, modeId) ? MODES[modeId] : MODES.classic;
  }

  function getPaint(paintId) {
    return typeof paintId === 'string' && Object.hasOwn(PAINTS, paintId) ? PAINTS[paintId] : PAINTS.pearl;
  }

  function formatReactionLabel(reactionSec) {
    const r = Math.max(0, finiteNum(reactionSec, 1));
    return r >= 1 ? 'Late launch' : Math.round(r * 1000) + ' ms';
  }

  function clamp(v, a, b) {
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    const n = finiteNum(v, lo);
    return Math.min(hi, Math.max(lo, n));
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
    const vs = safeVs === 0 ? 0 : -safeVs;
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
    const mode = getMode(modeId);
    const r = Math.max(0, finiteNum(reactionSec, 1));
    const quality = clamp(1 - (r - 0.15) / 0.45, 0, 1);
    const initialSpeed = mode.baseSpeed + mode.speedBonus * quality;
    const acceleration = (initialSpeed * initialSpeed) / 200;
    return { mode, quality, initialSpeed, acceleration };
  }

  function computeRingPoints(combo) {
    const n = finiteNum(combo, 1);
    const safeCombo = Math.max(1, Math.floor(n));
    return 100 * Math.min(safeCombo, 5);
  }

  function isPlainRecord(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
  }

  function computeTotalScore(stats) {
    const s = isPlainRecord(stats) ? stats : {};
    const nonNeg = (val) => Math.max(0, finiteNum(val, 0));
    const altRaw = nonNeg(s.maxAlt) * 10;
    const airRaw = nonNeg(s.air) * 100;
    const altPts = Number.isFinite(altRaw) ? Math.round(altRaw) : 0;
    const airPts = Number.isFinite(airRaw) ? Math.round(airRaw) : 0;
    const baseRaw = nonNeg(s.ringPts) + nonNeg(s.flipPts) + altPts + airPts;
    const base = Number.isFinite(baseRaw) ? baseRaw : 0;
    const landingMult = nonNeg(s.landingMult ?? 1) || 1;
    const modeMult = nonNeg(s.modeMult ?? 1) || 1;
    const mult = landingMult * modeMult;
    const totalRaw = base * mult;
    return {
      altPts,
      airPts,
      base,
      total: Number.isFinite(totalRaw) ? Math.round(totalRaw) : 0,
    };
  }

  function computeHudTelemetry(player, runState, rideHeight) {
    const p = isPlainRecord(player) ? player : {};
    const s = isPlainRecord(runState) ? runState : {};
    const rh = Number.isFinite(rideHeight) ? rideHeight : 0.7;
    const score = computeTotalScore({
      ringPts: p.ringPts,
      flipPts: p.flipPts,
      maxAlt: p.maxAlt,
      air: p.air,
      landingMult: 1,
      modeMult: 1,
    }).total;

    let rawSpeed = finiteNum(p.v, 0);
    if (s.mode === 'air' || s.mode === 'crash') {
      const vx = finiteNum(p.vx, 0);
      const vy = finiteNum(p.vy, 0);
      rawSpeed = Math.hypot(vx, vy);
    } else if (s.mode === 'slide') {
      rawSpeed = finiteNum(p.vx, 0);
    }
    const speedKmh = Math.round((Number.isFinite(rawSpeed) ? Math.abs(rawSpeed) : 0) * 3.6);
    const altitudeM = Math.round(Math.max(0, finiteNum(p.y, rh) - rh));
    const flips = Math.max(0, Math.floor(finiteNum(p.fl, 0)));
    const angleDeg = Math.round(Math.abs(wrap(finiteNum(p.th, 0))) * (180 / Math.PI));
    const angleClass = angleDeg < 15 ? 'ang-ok' : angleDeg < 30 ? 'ang-warn' : 'ang-bad';
    const combo = Math.floor(finiteNum(p.combo, 0));
    const comboVisible = combo >= 2;
    const comboText = comboVisible ? 'Combo x' + Math.min(combo, 5) : '';
    const fuelRaw = finiteNum(p.fuel, 100);
    const fuelPct = clamp(fuelRaw, 0, 100);

    return {
      score,
      speedKmh,
      altitudeM,
      flips,
      angleDeg,
      angleClass,
      comboVisible,
      comboText,
      fuelPct,
    };
  }

  function computeRunSummary(player, runState, bestScore, modeId) {
    const p = isPlainRecord(player) ? player : {};
    const s = isPlainRecord(runState) ? runState : {};
    const mode = getMode(modeId);
    const prevBest = Math.max(0, finiteNum(bestScore, 0));
    const landRaw = finiteNum(s.mult, 1);
    const landMult = landRaw > 0 ? landRaw : 1;
    const score = computeTotalScore({
      ringPts: p.ringPts,
      flipPts: p.flipPts,
      maxAlt: p.maxAlt,
      air: p.air,
      landingMult: landMult,
      modeMult: mode.scoreMult,
    });
    const newBest = score.total > prevBest;
    const nextBest = newBest ? score.total : prevBest;
    const tierIdx = Number.isInteger(s.land) && s.land >= 0 && s.land <= 3 ? s.land : 3;
    const rings = Math.max(0, Math.floor(finiteNum(p.rings, 0)));
    const flips = Math.max(0, Math.floor(finiteNum(p.fl, 0)));
    return {
      score,
      newBest,
      nextBest,
      title: ['Perfect landing', 'Good landing', 'Rough landing', 'Crashed'][tierIdx],
      mode,
      landingMult: landMult,
      rings,
      flips,
      topSpeedKmh: Math.round(Math.max(0, finiteNum(s.top, 0)) * 3.6),
      peakAltM: Math.round(Math.max(0, finiteNum(p.maxAlt, 0))),
      airSec: Math.max(0, finiteNum(p.air, 0)).toFixed(1),
    };
  }

  const api = {
    TAU,
    MODES,
    PAINTS,
    getMode,
    getPaint,
    formatReactionLabel,
    clamp,
    wrap,
    classifyLanding,
    computeLaunchParams,
    computeRingPoints,
    computeTotalScore,
    computeHudTelemetry,
    computeRunSummary,
  };

  if (typeof module === 'object' && module.exports) {
    module.exports = api;
  }
  if (root) {
    root.RoadsterPhysics = api;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
