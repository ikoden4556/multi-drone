// Fleet — n drones flying spring-damper routes to assigned targets (accelerate, cruise, brake).
// Interface: Fleet(n) -> { drones, setTargets(points), setMotion(on), setTrans(name), burst(),
//                        setPointer(x, y, on), step(dt, t) }.
// setTargets requires points.length === n; assigns each point to the nearest free drone.
// Motion adds a gentle sway/pulse/wave to the targets; retargets ripple in per the transition style:
// spring = staggered by phase, wipe = swept left-to-right, burst = stagger none + outward velocity kick.
// setPointer adds a repulsor at world (x, y) while on — touch play factor.
// drones[i]: {x,y,z, vx,vy,vz, ax,ay, tx,ty,tz, px,py,pz, rt, delay, c, phase}. ax/ay are kept for render-side banking.
function Fleet(n) {
  var drones = [];
  for (var i = 0; i < n; i++) {
    var phase = Math.random() * Math.PI * 2;
    drones.push({
      x: (Math.random() - 0.5) * 120, y: (Math.random() - 0.5) * 70, z: (Math.random() - 0.5) * 40,
      vx: 0, vy: 0, vz: 0, ax: 0, ay: 0,
      tx: 0, ty: 0, tz: 0, px: 0, py: 0, pz: 0, rt: -1e9, delay: (phase / (Math.PI * 2)) * 0.7,
      c: null, phase: phase
    });
  }
  var K = 6, DAMP = 4.2, MAX_ACC = 80, MAX_SPEED = 45;
  var motion = true, trans = 'spring';
  var ptx = 0, pty = 0, pOn = false;

  function kick(lo, hi) {
    for (var i = 0; i < drones.length; i++) {
      var a = Math.random() * 6.2832, s = lo + Math.random() * (hi - lo);
      drones[i].vx += Math.cos(a) * s; drones[i].vy += Math.sin(a) * s; drones[i].vz += (Math.random() - 0.5) * s * 0.6;
    }
  }

  function setTargets(points) {
    // greedy nearest-free-drone: O(n^2) one-off per retarget, fine at n<=1000
    var rt = performance.now() / 1000;
    var free = [];
    for (var i = 0; i < drones.length; i++) free.push(i);
    for (var p = 0; p < points.length; p++) {
      var pt = points[p], best = 0, bd = Infinity;
      for (var j = 0; j < free.length; j++) {
        var d = drones[free[j]];
        var dx = d.x - pt.x, dy = d.y - pt.y, dz = d.z - pt.z;
        var dist = dx * dx + dy * dy + dz * dz;
        if (dist < bd) { bd = dist; best = j; }
      }
      var dd = drones[free[best]];
      dd.px = dd.tx; dd.py = dd.ty; dd.pz = dd.tz;
      dd.tx = pt.x; dd.ty = pt.y; dd.tz = pt.z; dd.c = pt.c || null;
      dd.rt = rt;
      dd.delay = trans === 'wipe' ? Math.max(0, Math.min(0.9, (dd.x + 90) / 200)) : (dd.phase / (Math.PI * 2)) * 0.7;
      free.splice(best, 1);
    }
    if (trans === 'burst') kick(40, 70);
  }

  function setMotion(on) { motion = !!on; }

  function setTrans(name) { trans = name === 'wipe' || name === 'burst' ? name : 'spring'; }

  function setPointer(x, y, on) { ptx = x; pty = y; pOn = !!on; }

  function burst() { kick(50, 90); }

  function step(dt, t) {
    var sw = motion ? Math.sin(t * 0.5) * 0.06 : 0;
    var cw = Math.cos(sw), sn = Math.sin(sw);
    var pulse = motion ? 1 + 0.03 * Math.sin(t * 0.9) : 1;
    for (var i = 0; i < drones.length; i++) {
      var d = drones[i];
      var bx = d.tx, by = d.ty, bz = d.tz;
      if (t < d.rt + d.delay) { bx = d.px; by = d.py; bz = d.pz; }
      if (motion) {
        var rx = (bx * cw - by * sn) * pulse;
        by = (bx * sn + by * cw) * pulse + Math.sin(t * 1.4 + bx * 0.08) * 2.2;
        bx = rx;
      }
      var ax = (bx - d.x) * K - d.vx * DAMP;
      var ay = (by - d.y) * K - d.vy * DAMP;
      var az = (bz - d.z) * K - d.vz * DAMP;
      if (pOn) {
        var dx = d.x - ptx, dy = d.y - pty;
        var dd = Math.sqrt(dx * dx + dy * dy);
        if (dd < 18 && dd > 0.001) {
          var f = (1 - dd / 18) * 220;
          ax += dx / dd * f; ay += dy / dd * f;
        }
      }
      var a = Math.sqrt(ax * ax + ay * ay + az * az);
      if (a > MAX_ACC) { var s = MAX_ACC / a; ax *= s; ay *= s; az *= s; }
      d.ax = ax; d.ay = ay;
      d.vx += ax * dt; d.vy += ay * dt; d.vz += az * dt;
      var v = Math.sqrt(d.vx * d.vx + d.vy * d.vy + d.vz * d.vz);
      if (v > MAX_SPEED) { var sv = MAX_SPEED / v; d.vx *= sv; d.vy *= sv; d.vz *= sv; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    }
  }

  return { drones: drones, setTargets: setTargets, setMotion: setMotion, setTrans: setTrans, setPointer: setPointer, burst: burst, step: step };
}
