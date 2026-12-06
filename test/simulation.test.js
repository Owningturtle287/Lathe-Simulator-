import assert from 'node:assert/strict';
import test from 'node:test';
import { BED, GEARBOX, SPEEDS, inchDialMarks } from '../src/machine-data.js';
import { dimensions, Lathe } from '../src/simulation.js';

function advance(sim, duration) {
  for (let n = 0; n < duration * 120; n++) sim.integrate(1 / 120);
}
function motion(sim, axis, target) {
  assert.equal(sim.move(axis, target, 40), true);
  advance(sim, Math.abs(sim.position[axis] - target) / 40 + .05);
}
function running() {
  const sim = new Lathe();
  assert.equal(sim.setSpeed(1, 0), true);
  assert.equal(sim.spindle(1), true);
  advance(sim, .5);
  return sim;
}
function near(actual, expected, tolerance = .1) {
  assert.ok(Math.abs(actual - expected) <= tolerance, actual + ' != ' + expected);
}

test('photographed speed and standard feed selections are mapped to mechanical spindle speed', () => {
  assert.deepEqual(SPEEDS.flat().sort((a, b) => a - b), [40, 58, 85, 125, 180, 260, 370, 540, 800, 1200, 1700, 2500]);
  const lathe = running();
  assert.equal(lathe.selectedRpm, 260);
  assert.equal(lathe.setSpeed(0, 3), false);
  assert.equal(lathe.setGuard(false), false);
  assert.equal(lathe.spindle(-1), false);
  lathe.halt(true);
  advance(lathe, .3);
  assert.equal(lathe.rpm, 0);
  assert.equal(lathe.spindle(1), false);
  lathe.emergency = false;
  assert.equal(lathe.setGuard(false), true);
  assert.equal(lathe.spindle(1), false);
});

test('power feed follows RPM and rate per revolution, with a half-rate cross feed', () => {
  const lathe = running();
  lathe.position.z = 210;
  const feed = GEARBOX.F.find(o => o.code === 'AR4X');
  assert.equal(lathe.toggleFeed(), true);
  advance(lathe, 1);
  near(lathe.position.z, 210 - feed.mm * 260 / 60);
  assert.equal(lathe.toggleFeed(), true);
  lathe.feedAxis = 'x';
  lathe.position.x = 60;
  assert.equal(lathe.toggleFeed(), true);
  advance(lathe, 1);
  near(lathe.position.x, 60 - feed.mm * 260 / 60 * .5);
});

test('subtractive turning and facing leave a measured shoulder and shorten the stock', () => {
  const lathe = running();
  const before = dimensions(lathe.stock);
  motion(lathe, 'z', 106);
  motion(lathe, 'x', 20);
  motion(lathe, 'z', 30);
  near(lathe.inspect(70).localDiameter, 40);
  near(lathe.inspect(12).localDiameter, 50);
  motion(lathe, 'x', 31);
  motion(lathe, 'z', before.exposed - 1.5);
  motion(lathe, 'x', 0);
  assert.ok(dimensions(lathe.stock).length <= before.length - 1);
  assert.ok(lathe.removed > 0);
});

test('a drill opens an axial bore which the boring bar enlarges without cutting inaccessible material', () => {
  const lathe = new Lathe();
  assert.ok(lathe.setTool('drill12'));
  const end = dimensions(lathe.stock).exposed;
  lathe.position.t = end + 34;
  assert.ok(lathe.setSpeed(1, 0));
  assert.ok(lathe.spindle(1));
  advance(lathe, .4);
  motion(lathe, 'q', 68);
  near(lathe.inspect(end - 21).localBore, 12);
  near(lathe.inspect(end - 38).localBore, 0);
  lathe.halt();
  advance(lathe, .4);
  assert.ok(lathe.setTool('bore'));
  lathe.attachment = 'empty';
  assert.ok(lathe.spindle(1));
  advance(lathe, .4);
  lathe.position.z = end + 3;
  lathe.position.x = 8.5;
  motion(lathe, 'z', end - 23);
  near(lathe.inspect(end - 15).localBore, 17);
  near(lathe.inspect(end - 30).localBore, 12);
});

test('the parting tool deposits the detached segment on the parts table', () => {
  const lathe = new Lathe();
  assert.ok(lathe.setTool('part'));
  assert.ok(lathe.setSpeed(1, 0));
  assert.ok(lathe.spindle(1));
  advance(lathe, .4);
  motion(lathe, 'z', 60);
  motion(lathe, 'x', 0);
  assert.equal(lathe.parts.length, 1);
  assert.equal(lathe.parts[0].profile.grip, 0);
  near(lathe.parts[0].length, 61, 2);
  near(dimensions(lathe.stock).exposed, 59, 2);
});

test('inch thread dial synchronizes the half nut and leaves helical thread depth in the stock', () => {
  const lathe = new Lathe();
  assert.deepEqual(inchDialMarks(11.5), [1, 5]);
  assert.deepEqual(inchDialMarks(13), [1, 3, 5, 7]);
  assert.ok(lathe.setTool('thread'));
  assert.ok(lathe.setGear('F', 'C1SY'));
  assert.ok(lathe.setSpeed(1, 1));
  lathe.position.z = 102;
  lathe.position.x = 24.5;
  assert.ok(lathe.spindle(1));
  advance(lathe, .5);
  assert.ok(lathe.toggleFeed(true));
  assert.equal(lathe.threadArmed, true);
  advance(lathe, 10);
  assert.equal(lathe.halfNut, true);
  near(lathe.stock.pitch, 25.4 / 16);
  assert.ok(lathe.stock.thread.some(depth => depth > .1));
  lathe.spindle(0);
  advance(lathe, .5);
  assert.equal(lathe.halfNut, true);
  assert.equal(lathe.toggleFeed(true), true);
  assert.equal(lathe.halfNut, false);
});

test('stock validation, DRO calibration, and the unload workflow maintain independent state', () => {
  const lathe = new Lathe();
  const old = lathe.stock;
  assert.equal(lathe.nextStock({ material: 'steel', diameter: 25, length: 90 }), false);
  assert.equal(lathe.stock, old);
  lathe.setGuard(false);
  lathe.setChuck(false);
  lathe.bed = BED.limit25;
  assert.equal(lathe.nextStock({ material: 'steel', diameter: 25, length: 600 }), false);
  assert.equal(lathe.stock, old);
  assert.ok(lathe.nextStock({ material: 'steel', diameter: 25, length: 92 }));
  assert.equal(lathe.stock.material, 'steel');
  lathe.units = 'mm';
  lathe.zero('x');
  lathe.position.x += .75;
  near(lathe.readings().x, 1.5);
  lathe.activeTool = 3;
  assert.notEqual(lathe.readings().x, 1.5);
  assert.equal(lathe.savePart('Demo'), true);
  assert.equal(lathe.stock, null);
  assert.equal(lathe.parts[0].name, 'Demo');
  near(lathe.parts[0].length, 92);
});

test('precision handwheel taps move and cut one 0.0002-inch radial increment', () => {
  const lathe = running();
  lathe.position.z = 42;
  lathe.position.x = 25;
  lathe.zero('x');
  lathe.zero('z');
  assert.ok(lathe.stepWheel('x', -1));
  advance(lathe, .05);
  near(lathe.position.x, 24.99492, 1e-10);
  near(lathe.inspect().localDiameter, 49.98984, 1e-10);
  near(lathe.readings().x, -.0004, 1e-10);
  lathe.diameterMode = false;
  near(lathe.readings().x, -.0002, 1e-10);
  assert.ok(lathe.chips >= 1);
  near(lathe.chipDepth, .00508, 1e-10);
  near(lathe.chipContact.x, 24.99492, 1e-10);

  assert.ok(lathe.stepWheel('z', -1));
  advance(lathe, .05);
  near(lathe.position.z, 41.99492, 1e-10);
  near(lathe.readings().z, -.0002, 1e-10);
  lathe.units = 'mm';
  lathe.zero('x');
  assert.ok(lathe.stepWheel('x', -1));
  advance(lathe, .05);
  near(lathe.readings().x, -.005, 1e-10);
  near(lathe.inspect().localDiameter, 49.97984, 1e-10);
});

test('a facing pass trims precisely one axial increment from the stock end', () => {
  const lathe = running();
  const end = dimensions(lathe.stock).exposed;
  lathe.position.x = 26;
  lathe.position.z = end;
  assert.ok(lathe.stepWheel('z', -1));
  advance(lathe, .05);
  motion(lathe, 'x', 0);
  near(dimensions(lathe.stock).length, 149.99492, 1e-10);
  near(dimensions(lathe.stock).exposed, end - .00508, 1e-10);
});
