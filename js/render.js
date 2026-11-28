// Render — pre-rendered sprites + cheap perspective projection. No per-frame gradients or shadows.
// Interface: Render.init(canvas), Render.resize(), Render.draw(drones, t), Render.setQuality(dprCap),
//            Render.setPalette(name), Render.setTrails(on), Render.setOrbit(on), Render.setEffects(on),
//            Render.setBeat(level, beat), Render.toWorld(sx, sy).
var Render = (function () {
  var cv, ctx, W, H, dpr, bg, spriteA, spriteB, cloud, cone, scale, glowCache = {}, comboCache = {};
  var qualityCap = 2, trails = false;
  var stars = [], lastT = 0, bloom = 0;
  var orbit = false, effects = true, beatPulse = 0, beatLevel = 0;
  var F = 240; // perspective focal length in world units
  var PALETTES = {
    mix: ['#4de3ff', '#ff5db1', '#ffc24d', '#7dff8a', '#c9a0ff'],
    ice: ['#4de3ff', '#7fb8ff', '#b0f0ff', '#ffffff'],
    fire: ['#ffc24d', '#ff7a4d', '#ff5db1', '#ffe9a0'],
    mono: ['#ffffff'],
    aurora: ['#7dff8a', '#4de3ff', '#c9a0ff', '#b0f0ff', '#ffffff'],
    sunset: ['#ff7a4d', '#ffc24d', '#ff5db1', '#c9a0ff', '#ffe9a0']
  };
  var SKY = {
    mix: ['#04040f', '#0b0e2a', '#1a1440', '#241a4a', '90,60,160'],
    ice: ['#02060f', '#0a1a33', '#123055', '#1a4a6e', '80,160,220'],
    fire: ['#0f0406', '#2a0e12', '#40181a', '#55201a', '255,120,60'],
    mono: ['#050505', '#101010', '#1a1a1a', '#242424', '200,200,200'],
    aurora: ['#020a06', '#06231c', '#0a3a2e', '#124a3a', '80,255,170'],
    sunset: ['#0a0410', '#2a1030', '#4a1a40', '#6a2a40', '255,140,90']
  };
  var COLORS = PALETTES.mix, skyName = 'mix';

  function makeSprite(discAlpha, discR) {
    var s = 64, c = document.createElement('canvas');
    c.width = c.height = s;
    var g = c.getContext('2d');
    g.translate(s / 2, s / 2);
    var arms = [[-1, -1], [1, -1], [-1, 1], [1, 1]], i;
    g.strokeStyle = '#2a2f3a'; g.lineWidth = 5; g.lineCap = 'round';
    for (i = 0; i < 4; i++) {
      g.beginPath(); g.moveTo(0, 0); g.lineTo(arms[i][0] * 18, arms[i][1] * 18); g.stroke();
    }
    for (i = 0; i < 4; i++) {
      var x = arms[i][0] * 18, y = arms[i][1] * 18;
      g.fillStyle = 'rgba(165,185,215,' + discAlpha + ')'; // translucent disc reads as spinning blur at show size
      g.beginPath(); g.arc(x, y, discR, 0, 6.2832); g.fill();
      g.fillStyle = '#39404e';
      g.beginPath(); g.arc(x, y, 3, 0, 6.2832); g.fill();
    }
    g.fillStyle = '#3b4252';
    g.beginPath(); g.ellipse(0, 0, 10, 7, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#5e81ac';
    g.beginPath(); g.ellipse(0, -1.5, 5, 3, 0, 0, 6.2832); g.fill();
    g.fillStyle = '#9ff3ff';
    g.beginPath(); g.arc(0, 4.5, 1.8, 0, 6.2832); g.fill();
    return c;
  }

  function makeCloud() {
    var c = document.createElement('canvas'); c.width = 220; c.height = 70;
    var g = c.getContext('2d');
    g.fillStyle = 'rgba(8,10,26,0.55)';
    for (var i = 0; i < 7; i++) {
      g.beginPath(); g.ellipse(30 + i * 28, 36 + (i % 2) * 8, 34, 16 + (i % 3) * 5, 0, 0, 6.2832); g.fill();
    }
    return c;
  }

  function makeCone() {
    var c = document.createElement('canvas'); c.width = 140; c.height = 320;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 320, 0, 0);
    grad.addColorStop(0, 'rgba(255,255,240,0.16)');
    grad.addColorStop(1, 'rgba(255,255,240,0)');
    g.fillStyle = grad;
    g.beginPath(); g.moveTo(66, 320); g.lineTo(74, 320); g.lineTo(140, 0); g.lineTo(0, 0); g.closePath(); g.fill();
    return c;
  }

  function makeGlow(hex) {
    var r = parseInt(hex.slice(1, 3), 16), g = parseInt(hex.slice(3, 5), 16), b = parseInt(hex.slice(5, 7), 16);
    var c = document.createElement('canvas'); c.width = c.height = 48;
    var x = c.getContext('2d');
    var grad = x.createRadialGradient(24, 24, 0, 24, 24, 24);
    grad.addColorStop(0, 'rgba(' + r + ',' + g + ',' + b + ',0.6)');
    grad.addColorStop(0.35, 'rgba(' + r + ',' + g + ',' + b + ',0.22)');
    grad.addColorStop(1, 'rgba(' + r + ',' + g + ',' + b + ',0)');
    x.fillStyle = grad; x.fillRect(0, 0, 48, 48);
    return c;
  }

  function glowFor(hex) {
    var g = glowCache[hex];
    if (!g) { g = makeGlow(hex); glowCache[hex] = g; }
    return g;
  }

  function makeCombo(hex) {
    var c = document.createElement('canvas'); c.width = c.height = 96;
    var g = c.getContext('2d');
    g.drawImage(glowFor(hex), 0, 0, 96, 96);
    var bs = 96 / 1.875; // glow spans 6*ps on screen, body 3.2*ps, so body is 1/1.875 of the combo
    g.drawImage(spriteA, (96 - bs) / 2, 48 - bs * 0.62 / 2, bs, bs * 0.62);
    return c;
  }

  function comboFor(hex) {
    var c = comboCache[hex];
    if (!c) { c = makeCombo(hex); comboCache[hex] = c; }
    return c;
  }

  function makeBg() {
    var sky = SKY[skyName] || SKY.mix;
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, sky[0]);
    grad.addColorStop(0.55, sky[1]);
    grad.addColorStop(0.85, sky[2]);
    grad.addColorStop(1, sky[3]);
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 130; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.15 + Math.random() * 0.5).toFixed(2) + ')';
      var big = Math.random() < 0.15 ? 2 : 1;
      g.fillRect(Math.random() * W, Math.random() * H * 0.7, big, big);
    }
    var mx = W * 0.8, my = H * 0.14;
    var mg = g.createRadialGradient(mx, my, 0, mx, my, 70);
    mg.addColorStop(0, 'rgba(230,236,245,0.35)');
    mg.addColorStop(1, 'rgba(230,236,245,0)');
    g.fillStyle = mg; g.fillRect(mx - 70, my - 70, 140, 140);
    g.fillStyle = '#e8ecf2';
    g.beginPath(); g.arc(mx, my, 16, 0, 6.2832); g.fill();
    g.fillStyle = 'rgba(180,190,205,0.6)';
    g.beginPath(); g.arc(mx - 5, my - 3, 3, 0, 6.2832); g.fill();
    g.beginPath(); g.arc(mx + 4, my + 5, 2, 0, 6.2832); g.fill();
    var hg = g.createRadialGradient(W / 2, H, 0, W / 2, H, W * 0.7);
    hg.addColorStop(0, 'rgba(' + sky[4] + ',0.25)');
    hg.addColorStop(1, 'rgba(' + sky[4] + ',0)');
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
    var hz = g.createLinearGradient(0, H * 0.72, 0, H);
    hz.addColorStop(0, 'rgba(' + sky[4] + ',0)');
    hz.addColorStop(1, 'rgba(' + sky[4] + ',0.10)');
    g.fillStyle = hz; g.fillRect(0, H * 0.72, W, H * 0.28);
    var tops = [], bx = 0;
    g.fillStyle = '#04040a';
    while (bx < W) {
      var bw = 18 + Math.random() * 34, bh = 26 + Math.random() * 70;
      g.fillRect(bx, H - bh, bw, bh);
      if (Math.random() < 0.3) g.fillRect(bx + bw / 2 - 1, H - bh - 8, 2, 8);
      tops.push([bx, bw, bh]);
      bx += bw + 2 + Math.random() * 10;
    }
    g.fillStyle = 'rgba(255,214,140,0.30)'; // lit windows
    for (var bi = 0; bi < tops.length; bi++)
      for (var wy = H - tops[bi][2] + 6; wy < H - 4; wy += 10)
        for (var wx = tops[bi][0] + 4; wx < tops[bi][0] + tops[bi][1] - 4; wx += 8)
          if (Math.random() < 0.10) g.fillRect(wx, wy, 2, 3);
    var vg = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.45, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, 'rgba(0,0,0,0.35)');
    g.fillStyle = vg; g.fillRect(0, 0, W, H);
    return c;
  }

  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, qualityCap);
    W = cv.clientWidth || window.innerWidth;
    H = cv.clientHeight || window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    scale = Math.min(W / 110, H / 78);
    bg = makeBg();
  }

  function init(canvas) {
    cv = canvas; ctx = cv.getContext('2d');
    spriteA = makeSprite(0.30, 11);
    spriteB = makeSprite(0.16, 12.5);
    cloud = makeCloud();
    cone = makeCone();
    resize();
  }

  function toWorld(sx, sy) {
    return { x: (sx - W / 2) / scale, y: (H * 0.46 - sy) / (scale * 0.92) };
  }

  function draw(drones, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = trails ? 0.3 : 1; // faded blit leaves motion streaks instead of clearing
    ctx.drawImage(bg, 0, 0, W, H);
    ctx.globalAlpha = 1;
    var i, k, d;
    var dt = t - lastT;
    if (dt < 0 || dt > 1) dt = 0.016;
    lastT = t;
    beatPulse = Math.max(0, beatPulse - dt * 2.5);
    if (effects) ctx.drawImage(cloud, ((t * 7) % (W + 300)) - 240, H * 0.10);
    if (effects && stars.length < 3 && Math.random() < 0.012) stars.push({ x: Math.random() * W * 0.8, y: Math.random() * H * 0.3, vx: 260 + Math.random() * 160, vy: 90 + Math.random() * 60, life: 1 });
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineWidth = 1.5;
    for (i = stars.length - 1; i >= 0; i--) {
      var sh = stars[i];
      sh.x += sh.vx * dt; sh.y += sh.vy * dt; sh.life -= dt * 0.7;
      if (sh.life <= 0 || sh.x > W + 40) { stars.splice(i, 1); continue; }
      ctx.strokeStyle = 'rgba(255,255,255,' + (0.5 * sh.life).toFixed(3) + ')';
      ctx.beginPath(); ctx.moveTo(sh.x, sh.y); ctx.lineTo(sh.x - sh.vx * 0.09, sh.y - sh.vy * 0.09); ctx.stroke();
    }
    if (effects) {
      for (i = 0; i < 2; i++) {
        var ang = Math.sin(t * 0.23 + i * 2.1) * 0.45;
        ctx.save();
        ctx.translate(W * (i ? 0.82 : 0.18), H - 40);
        ctx.rotate(ang);
        ctx.drawImage(cone, -70, -320, 140, 320);
        ctx.restore();
      }
    }
    var order = [];
    for (i = 0; i < drones.length; i++) order.push(i);
    order.sort(function (a, b) { return drones[a].z - drones[b].z; });
    var cr = 1, sr = 0;
    if (orbit) { var rot = t * 0.15; cr = Math.cos(rot); sr = Math.sin(rot); }
    var cx = W / 2, cy = H * 0.46;
    var px = [], py = [], ps = [], bs = [], fa = [], sumX = 0, sumY = 0, sumV = 0;
    for (i = 0; i < drones.length; i++) {
      d = drones[i];
      var wx = d.x, wz = d.z;
      if (orbit) { var xr = wx * cr - wz * sr; wz = wx * sr + wz * cr; wx = xr; }
      var p = F / (F - wz);
      var bobY = Math.sin(t * 2.2 + d.phase) * 0.5;
      var bobX = Math.sin(t * 1.3 + d.phase * 1.7) * 0.3;
      px[i] = cx + (wx + bobX) * scale * p;
      py[i] = cy - (d.y * 0.92 + wz * 0.22 + bobY) * scale * p;
      ps[i] = scale * p;
      bs[i] = 3.2 * ps[i];
      sumX += px[i]; sumY += py[i];
      var v2 = d.vx * d.vx + d.vy * d.vy + d.vz * d.vz;
      sumV += v2;
      if (effects && v2 > 3000 && stars.length < 40 && Math.random() < 0.05) // burst sparks trail fast drones
        stars.push({ x: px[i], y: py[i], vx: -d.vx * scale * 0.4, vy: d.vy * scale * 0.4, life: 0.5 });
    }
    bloom += ((sumV / drones.length < 400 ? 1 : 0) - bloom) * Math.min(1, dt * 2);
    if (effects) {
      var us = W * 0.55 * (1 + 0.25 * beatLevel);
      ctx.drawImage(glowFor(COLORS[0]), sumX / drones.length - us / 2, sumY / drones.length - us / 2, us, us);
    }
    for (k = 0; k < order.length; k++) {
      i = order[k];
      d = drones[i];
      var fog = 0.6 + Math.max(0, Math.min(1, (ps[i] / scale - 0.923) * 2.4)) * 0.4; // depth fog: far lights dim
      var age = t - d.rt;
      if (effects && age >= 0 && age < 1.2 && px[i] < ((age / 1.2) * 1.4 - 0.2) * W) fog += 0.45 * (1 - age / 1.2); // ignition shimmer sweep
      fa[i] = Math.min(1, fog * (1 + 0.10 * bloom + 0.35 * beatPulse));
      if (bs[i] < 14) continue; // LOD tier gets its glow baked into the single combo blit below
      var gs = 6 * ps[i] * (1 + 0.12 * Math.sin(t * 3 + d.phase));
      var hex = d.c || COLORS[(i + Math.floor(t * 0.5 + d.phase)) % COLORS.length];
      ctx.globalAlpha = fa[i];
      ctx.drawImage(glowFor(hex), px[i] - gs / 2, py[i] - gs / 2, gs, gs);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    var frame2 = effects ? (t * 8 | 0) % 2 : 0;
    for (k = 0; k < order.length; k++) {
      i = order[k];
      d = drones[i];
      var hexB = d.c || COLORS[(i + Math.floor(t * 0.5 + d.phase)) % COLORS.length];
      ctx.globalAlpha = fa[i];
      if (bs[i] < 7) {
        var fs = 6 * ps[i];
        ctx.drawImage(glowFor(hexB), px[i] - fs / 2, py[i] - fs / 2, fs, fs); // far LOD: light only, no body
      } else if (bs[i] < 14) {
        var cs = 6 * ps[i];
        ctx.drawImage(comboFor(hexB), px[i] - cs / 2, py[i] - cs / 2, cs, cs);
      } else {
        var bank = Math.max(-0.35, Math.min(0.35, d.ax * 0.010));
        var squash = 0.62 - Math.min(0.18, Math.abs(d.ay) * 0.0015);
        ctx.save();
        ctx.translate(px[i], py[i]);
        ctx.rotate(bank);
        ctx.scale(1, squash);
        ctx.drawImage((frame2 + i) % 2 ? spriteB : spriteA, -bs[i] / 2, -bs[i] / 2, bs[i], bs[i]);
        ctx.restore();
      }
      if (effects && ((t * 1.7 + d.phase) % 1.3) < 0.10) { // anti-collision strobe
        ctx.globalAlpha = 1;
        ctx.fillStyle = '#fff';
        ctx.fillRect(px[i] - 1, py[i] - 2, 2, 2);
        ctx.globalAlpha = fa[i];
      }
    }
    ctx.globalAlpha = 1;
  }

  function setQuality(cap) { qualityCap = cap; resize(); }

  function setPalette(name) {
    COLORS = PALETTES[name] || PALETTES.mix;
    skyName = SKY[name] ? name : 'mix';
    glowCache = {};
    comboCache = {};
    if (bg) bg = makeBg();
  }

  function setTrails(on) { trails = on; }

  function setOrbit(on) { orbit = !!on; }

  function setEffects(on) { effects = !!on; }

  function setBeat(level, beat) {
    beatLevel = level;
    if (beat) beatPulse = 1;
  }

  return {
    init: init, resize: resize, draw: draw, setQuality: setQuality, setPalette: setPalette,
    setTrails: setTrails, setOrbit: setOrbit, setEffects: setEffects, setBeat: setBeat, toWorld: toWorld
  };
})();
