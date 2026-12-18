import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const html = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf8');

test('index.html references existing local assets and sets accessible radio roles', () => {
  assert.match(html, /<link\s+rel="stylesheet"\s+href="style\.css">/);
  assert.match(html, /<script\s+src="physics\.js"><\/script>/);
  assert.match(html, /<script\s+src="game\.js"><\/script>/);
  assert.ok(fs.existsSync(path.join(rootDir, 'style.css')));
  assert.ok(fs.existsSync(path.join(rootDir, 'privacy.html')));

  const modeRadios = html.match(/role="radio"\s+aria-checked="(?:true|false)"\s+data-mode=/g) || [];
  const paintRadios = html.match(/role="radio"\s+aria-checked="(?:true|false)"\s+data-paint=/g) || [];
  assert.equal(modeRadios.length, 3);
  assert.equal(paintRadios.length, 4);

  assert.match(html, /id="pausebtn"[^>]*aria-pressed="false"/);
  assert.match(html, /id="mute"[^>]*aria-pressed="false"/);
  assert.match(html, /id="msg"\s+role="status"\s+aria-live="polite"/);
  assert.match(html, /id="pause"[^>]*role="dialog"\s+aria-modal="true"\s+aria-labelledby="pause-title"/);
  assert.match(html, /id="result"[^>]*role="dialog"\s+aria-modal="true"\s+aria-labelledby="rt"/);
});

test('game.js uses Object.hasOwn for persisted mode/paint and resets camera/input state in startRun', () => {
  const gameJs = fs.readFileSync(path.join(rootDir, 'game.js'), 'utf8');
  assert.match(gameJs, /Number\.isFinite\(rawBest\)/);
  assert.match(gameJs, /Object\.hasOwn\(PH\.MODES,/);
  assert.match(gameJs, /Object\.hasOwn\(PH\.PAINTS,/);
  assert.match(gameJs, /function startRun\(\)\{clearTimeout\(falseStartTimer\);paused=false;shake=0;camB=0;keys\.l=keys\.r=keys\.t=0;/);
});
