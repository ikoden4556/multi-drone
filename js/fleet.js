// Fleet — n drones flying spring-damper routes to assigned targets (accelerate, cruise, brake).
// Interface: Fleet(n) -> { drones, setTargets(points), step(dt) }.
// setTargets requires points.length === n; assigns each point to the nearest free drone.
// drones[i]: {x,y,z, vx,vy,vz, ax,ay, tx,ty,tz, phase}. ax/ay are kept for render-side banking.
function Fleet(n) {
  var drones = [];
  for (var i = 0; i < n; i++) {
    drones.push({
      x: (Math.random() - 0.5) * 120, y: (Math.random() - 0.5) * 70, z: (Math.random() - 0.5) * 40,
      vx: 0, vy: 0, vz: 0, ax: 0, ay: 0,
      tx: 0, ty: 0, tz: 0, c: null,
      phase: Math.random() * Math.PI * 2
    });
  }
  var K = 6, DAMP = 4.2, MAX_ACC = 80, MAX_SPEED = 45;

  function setTargets(points) {
    // greedy nearest-free-drone: O(n^2), fine at n<=200, avoids most path crossings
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
      dd.tx = pt.x; dd.ty = pt.y; dd.tz = pt.z; dd.c = pt.c || null;
      free.splice(best, 1);
    }
  }

  function step(dt) {
    for (var i = 0; i < drones.length; i++) {
      var d = drones[i];
      var ax = (d.tx - d.x) * K - d.vx * DAMP;
      var ay = (d.ty - d.y) * K - d.vy * DAMP;
      var az = (d.tz - d.z) * K - d.vz * DAMP;
      var a = Math.sqrt(ax * ax + ay * ay + az * az);
      if (a > MAX_ACC) { var s = MAX_ACC / a; ax *= s; ay *= s; az *= s; }
      d.ax = ax; d.ay = ay;
      d.vx += ax * dt; d.vy += ay * dt; d.vz += az * dt;
      var v = Math.sqrt(d.vx * d.vx + d.vy * d.vy + d.vz * d.vz);
      if (v > MAX_SPEED) { var sv = MAX_SPEED / v; d.vx *= sv; d.vy *= sv; d.vz *= sv; }
      d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt;
    }
  }

  return { drones: drones, setTargets: setTargets, step: step };
}