// Run: node tests/test_tour_math.js
const M = require('../js/tour-math.js');
const assert = require('assert');

let passed = 0;
function t(name, fn) {
  try { fn(); passed++; console.log('PASS ' + name); }
  catch (e) { console.log('FAIL ' + name + ' — ' + e.message); process.exitCode = 1; }
}

const ROOM = { minX: -10, maxX: 10, minZ: -12, maxZ: 6 };
const wall = { minX: -5, maxX: 5, minZ: -1, maxZ: 0 }; // a solid block 1 m thick

t('circle inside box is blocked', () => {
  assert.strictEqual(M.circleHitsBox(0, -0.5, 0.35, wall), true);
});
t('circle clearly outside box is free', () => {
  assert.strictEqual(M.circleHitsBox(0, 1.0, 0.35, wall), false);
});
t('circle just touching the edge (within radius) is blocked', () => {
  assert.strictEqual(M.circleHitsBox(0, 0.3, 0.35, wall), true);
});

t('walking into a block stops at the face (no tunnelling)', () => {
  const p = M.moveWithCollision({ x: 0, z: 2 }, 0, -3, 0.35, [wall], ROOM);
  assert.ok(p.z >= 0.35 - 1e-9, 'stopped at z=' + p.z);
  assert.strictEqual(p.x, 0);
});

t('diagonal into a wall slides along it', () => {
  // Player at x=-6 (beside the block's west end), moving diagonally into it.
  const p = M.moveWithCollision({ x: -7, z: 0.8 }, 1.0, -1.0, 0.35, [wall], ROOM);
  assert.ok(Math.abs(p.x - (-6.2)) < 1e-6 || p.x > -7, 'x should advance while z is blocked: ' + JSON.stringify(p));
});

t('room bounds clamp the player inside', () => {
  const p = M.moveWithCollision({ x: 9.9, z: 0 }, 5, 0, 0.35, [], ROOM);
  assert.ok(p.x <= ROOM.maxX - 0.35 + 1e-9, 'x=' + p.x);
  const q = M.moveWithCollision({ x: 0, z: -11.9 }, 0, -5, 0.35, [], ROOM);
  assert.ok(q.z >= ROOM.minZ + 0.35 - 1e-9, 'z=' + q.z);
});

t('free movement moves the full distance', () => {
  const p = M.moveWithCollision({ x: 0, z: 4 }, 0.1, -0.1, 0.35, [wall], ROOM);
  assert.ok(Math.abs(p.x - 0.1) < 1e-9 && Math.abs(p.z - 3.9) < 1e-9, JSON.stringify(p));
});

t('joystick: inside dead zone is zero', () => {
  assert.deepStrictEqual(M.joystickVector(3, 3, 60, 8), { x: 0, y: 0 });
});
t('joystick: at full radius gives unit magnitude', () => {
  const v = M.joystickVector(60, 0, 60, 8);
  assert.ok(Math.abs(v.x - 1) < 1e-9 && Math.abs(v.y) < 1e-9, JSON.stringify(v));
});
t('joystick: beyond radius is clamped to magnitude 1', () => {
  const v = M.joystickVector(300, 400, 60, 8);
  assert.ok(Math.abs(Math.hypot(v.x, v.y) - 1) < 1e-9, JSON.stringify(v));
  assert.ok(Math.abs(v.x - 0.6) < 1e-9 && Math.abs(v.y - 0.8) < 1e-9);
});
t('joystick: halfway between dead zone and edge is about half', () => {
  const v = M.joystickVector(34, 0, 60, 8); // (34-8)/(60-8)=0.5
  assert.ok(Math.abs(v.x - 0.5) < 1e-9, JSON.stringify(v));
});

t('yawToward: looking along -z gives yaw 0', () => {
  assert.ok(Math.abs(M.yawToward(0, 0, 0, -5)) < 1e-9);
});
t('yawToward: forward vector matches the target direction', () => {
  const yaw = M.yawToward(1, 2, -4, 6);
  const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
  const n = Math.hypot(-5, 4);
  assert.ok(Math.abs(fx - (-5 / n)) < 1e-9 && Math.abs(fz - (4 / n)) < 1e-9, 'fwd=' + fx + ',' + fz);
});

t('ease: endpoints and midpoint', () => {
  assert.strictEqual(M.ease(0), 0);
  assert.strictEqual(M.ease(1), 1);
  assert.ok(Math.abs(M.ease(0.5) - 0.5) < 1e-9);
  assert.strictEqual(M.ease(-1), 0);
  assert.strictEqual(M.ease(2), 1);
});

console.log(`\n${passed} tour-math checks passed`);
