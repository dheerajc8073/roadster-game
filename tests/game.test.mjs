import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';

const physicsSource = fs.readFileSync(path.resolve('physics.js'), 'utf8');
const gameSource = fs.readFileSync(path.resolve('game.js'), 'utf8');

function makeElement(id) {
  const attrs = new Map();
  const listeners = new Map();
  const classes = new Set();
  return {
    id,
    hidden: false,
    textContent: '',
    innerHTML: '',
    className: '',
    offsetWidth: 100,
    style: { width: '' },
    dataset: {},
    classList: {
      toggle(cls, force) {
        if (force === undefined) {
          if (classes.has(cls)) { classes.delete(cls); return false; }
          classes.add(cls); return true;
        }
        if (force) classes.add(cls); else classes.delete(cls);
        return Boolean(force);
      },
      add: (cls) => classes.add(cls),
      remove: (cls) => classes.delete(cls),
      contains: (cls) => classes.has(cls),
    },
    setAttribute: (k, v) => attrs.set(k, String(v)),
    getAttribute: (k) => attrs.get(k) ?? null,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, []);
      listeners.get(type).push(fn);
    },
    dispatch(type, event = {}) {
      for (const fn of listeners.get(type) || []) fn(event);
    },
    setPointerCapture() {},
    closest() { return null; },
  };
}

function makeThreeStub() {
  const vec = () => ({ set() { return this; }, copy() { return this; }, lerp() { return this; } });
  const mat = () => ({ color: { set() {}, setHex() {} }, rotation: { x: 0, z: 0 }, scale: { x: 1, setScalar() {} }, position: vec() });
  const mesh = () => ({
    position: vec(),
    rotation: { x: 0, y: 0, z: 0 },
    scale: { x: 1, y: 1, setScalar() {} },
    material: mat(),
    matrix: {},
    updateMatrix() {},
    add() {},
    setMatrixAt() {},
    setColorAt() {},
  });
  return {
    AdditiveBlending: 1,
    WebGLRenderer: class { setPixelRatio() {} setSize() {} render() {} },
    Scene: class { add() {} },
    Color: class {},
    FogExp2: class {},
    PerspectiveCamera: class { constructor() { this.position = vec(); this.fov = 55; } lookAt() {} updateProjectionMatrix() {} },
    HemisphereLight: class {},
    DirectionalLight: class { constructor() { this.position = vec(); } },
    MeshBasicMaterial: class { constructor() { this.color = { set() {}, setHex() {} }; } },
    MeshStandardMaterial: class { constructor() { this.color = { set() {}, setHex() {} }; } },
    PointsMaterial: class {},
    BufferGeometry: class { setAttribute() {} },
    BufferAttribute: class {},
    Points: class {},
    SphereGeometry: class {},
    RepeatWrapping: 1,
    CanvasTexture: class { constructor() { this.wrapS = 0; this.anisotropy = 1; this.repeat = { set() {} }; } },
    PlaneGeometry: class {},
    Shape: class { moveTo() {} lineTo() {} closePath() {} },
    ExtrudeGeometry: class { translate() {} },
    InstancedMesh: class { constructor() { return mesh(); } },
    BoxGeometry: class {},
    Object3D: class { constructor() { return mesh(); } },
    Group: class { constructor() { return mesh(); } },
    CylinderGeometry: class {},
    ConeGeometry: class { rotateX() { return this; } translate() { return this; } },
    TorusGeometry: class {},
    Mesh: class { constructor() { return mesh(); } },
    Vector3: class {},
  };
}

function bootGame(initialStorage = {}) {
  const ids = [
    'c', 'nogl', 'menu', 'hud', 'pause', 'result', 'pausebtn', 'mute',
    'modeb', 'msg', 'score', 'spd', 'alt', 'flp', 'ang', 'combo', 'fuelb',
    'best', 'bl', 'br', 'bt', 'resume', 'restart-pause', 'to-menu',
    'start', 'retry', 'modes', 'paints', 'rt', 'rs',
  ];
  const elements = Object.fromEntries(ids.map((id) => [id, makeElement(id)]));
  const modeButtons = ['classic', 'nitro', 'moon'].map((m) => {
    const b = makeElement(`mode-${m}`);
    b.dataset.mode = m;
    return b;
  });
  const paintButtons = ['pearl', 'blue', 'amber', 'crimson'].map((p) => {
    const b = makeElement(`paint-${p}`);
    b.dataset.paint = p;
    return b;
  });
  const lights = [0, 1, 2, 3].map((i) => makeElement(`light-${i}`));
  const storageMap = new Map(Object.entries(initialStorage));
  const globalListeners = new Map();

  const context = {
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    Promise,
    JSON,
    innerWidth: 1280,
    innerHeight: 720,
    devicePixelRatio: 1,
    performance: { now: () => 0 },
    setTimeout: () => 1,
    clearTimeout: () => {},
    requestAnimationFrame: () => 1,
    matchMedia: () => ({ matches: false }),
    localStorage: {
      getItem: (k) => (storageMap.has(k) ? storageMap.get(k) : null),
      setItem: (k, v) => storageMap.set(k, String(v)),
    },
    THREE: makeThreeStub(),
    addEventListener(type, fn) {
      if (!globalListeners.has(type)) globalListeners.set(type, []);
      globalListeners.get(type).push(fn);
    },
    document: {
      getElementById: (id) => elements[id] || makeElement(id),
      createElement: () => ({
        width: 0,
        height: 0,
        getContext: () => ({ fillStyle: '', fillRect() {} }),
      }),
      querySelectorAll(sel) {
        if (sel === '.l') return lights;
        if (sel === '#modes .chip') return modeButtons;
        if (sel === '#paints .swatch') return paintButtons;
        return [];
      },
    },
  };
  context.window = context;
  context.globalThis = context;

  vm.runInNewContext(`${physicsSource}\n${gameSource}`, context);

  return {
    elements,
    modeButtons,
    paintButtons,
    storageMap,
    triggerKey(code, extra = {}) {
      let prevented = false;
      const ev = { code, repeat: false, preventDefault: () => { prevented = true; }, ...extra };
      for (const fn of globalListeners.get('keydown') || []) fn(ev);
      return prevented;
    },
  };
}

test('game.js boots with sanitized stored state and handles mute, start, pause, and menu transitions', () => {
  const { elements, modeButtons, paintButtons, storageMap, triggerKey } = bootGame({
    fr_best: 'not-a-number',
    fr_mode: 'constructor',
    fr_paint: 'toString',
    fr_mute: '0',
  });

  assert.equal(elements.best.textContent, 'Best 0');
  assert.equal(modeButtons[0].getAttribute('aria-checked'), 'true');
  assert.equal(elements.mute.textContent, 'Sound on');

  // Toggle mute via keyboard M
  triggerKey('KeyM');
  assert.equal(elements.mute.textContent, 'Sound off');
  assert.equal(elements.mute.getAttribute('aria-pressed'), 'true');
  assert.equal(storageMap.get('fr_mute'), '1');

  // Pausing from menu is ignored
  triggerKey('KeyP');
  assert.equal(elements.pause.hidden, false); // unchanged initial mock value until startRun hides it

  // Start run from menu via Enter
  triggerKey('Enter');
  assert.equal(elements.menu.hidden, true);
  assert.equal(elements.hud.hidden, false);
  assert.equal(elements.pause.hidden, true);
  assert.equal(elements.modeb.textContent, 'Classic');

  // Pause and resume via KeyP / Escape
  triggerKey('KeyP');
  assert.equal(elements.pause.hidden, false);
  assert.equal(elements.pausebtn.getAttribute('aria-pressed'), 'true');

  triggerKey('Escape');
  assert.equal(elements.pause.hidden, true);
  assert.equal(elements.pausebtn.getAttribute('aria-pressed'), 'false');

  // Return to menu from pause dialog button clears toast message too
  assert.equal(elements.msg.classList.contains('on'), true);
  elements['to-menu'].dispatch('click');
  assert.equal(elements.menu.hidden, false);
  assert.equal(elements.hud.hidden, true);
  assert.equal(elements.msg.classList.contains('on'), false);

  // Mode and paint selection updates aria-checked and localStorage
  elements.modes.dispatch('click', { target: { closest: () => modeButtons[1] } });
  assert.equal(modeButtons[1].getAttribute('aria-checked'), 'true');
  assert.equal(modeButtons[0].getAttribute('aria-checked'), 'false');
  assert.equal(storageMap.get('fr_mode'), 'nitro');

  elements.paints.dispatch('click', { target: { closest: () => paintButtons[2] } });
  assert.equal(paintButtons[2].getAttribute('aria-checked'), 'true');
  assert.equal(storageMap.get('fr_paint'), 'amber');

  // KeyR restarts an active run and ignores menu state
  triggerKey('KeyR');
  assert.equal(elements.menu.hidden, false);
  triggerKey('Enter');
  assert.equal(elements.modeb.textContent, 'Nitro');
  triggerKey('KeyP');
  assert.equal(elements.pause.hidden, false);
  triggerKey('KeyR');
  assert.equal(elements.pause.hidden, true);
});
