/* GS Enterprises 3D tour: pure movement maths (no DOM, no THREE).
 * Used by tour.html and by tests/test_tour_math.js.
 */
(function (root, factory) {
  var api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.GSTourMath = api;
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  function clamp(v, lo, hi) {
    return Math.max(lo, Math.min(hi, v));
  }

  // Is a circle (player, radius r, centre x,z) overlapping an axis-aligned box on the floor plane?
  function circleHitsBox(x, z, r, b) {
    var cx = clamp(x, b.minX, b.maxX);
    var cz = clamp(z, b.minZ, b.maxZ);
    var dx = x - cx, dz = z - cz;
    return dx * dx + dz * dz < r * r;
  }

  function blocked(x, z, r, boxes) {
    for (var i = 0; i < boxes.length; i++) {
      if (circleHitsBox(x, z, r, boxes[i])) return true;
    }
    return false;
  }

  // Move by (dx, dz). Each axis is tested separately so the player slides along walls
  // instead of stopping dead. Also keeps the centre inside the room bounds.
  function moveWithCollision(p, dx, dz, r, boxes, bounds) {
    var x = p.x, z = p.z;
    var nx = clamp(x + dx, bounds.minX + r, bounds.maxX - r);
    if (!blocked(nx, z, r, boxes)) x = nx;
    var nz = clamp(z + dz, bounds.minZ + r, bounds.maxZ - r);
    if (!blocked(x, nz, r, boxes)) z = nz;
    return { x: x, z: z };
  }

  // Joystick: raw pixel offset (dx, dy) from its centre, radius maxR.
  // Inside the dead zone -> (0,0). Outside -> unit direction scaled 0..1.
  function joystickVector(dx, dy, maxR, dead) {
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d <= dead) return { x: 0, y: 0 };
    var mag = clamp((d - dead) / (maxR - dead), 0, 1);
    return { x: (dx / d) * mag, y: (dy / d) * mag };
  }

  // Yaw that makes the camera look from (x0,z0) towards (x1,z1).
  // Convention: forward = (-sin(yaw), -cos(yaw)); yaw 0 looks towards -z.
  function yawToward(x0, z0, x1, z1) {
    return Math.atan2(-(x1 - x0), -(z1 - z0));
  }

  // Ease-in-out cubic for camera transitions.
  function ease(t) {
    t = clamp(t, 0, 1);
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  return {
    clamp: clamp,
    circleHitsBox: circleHitsBox,
    moveWithCollision: moveWithCollision,
    joystickVector: joystickVector,
    yawToward: yawToward,
    ease: ease
  };
});
