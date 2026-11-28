// Render — pre-rendered sprites + cheap perspective projection. No per-frame gradients or shadows.
// Interface: Render.init(canvas), Render.resize(), Render.draw(drones, t), Render.setQuality(dprCap).
var Render = (function () {
  var cv, ctx, W, H, dpr, bg, sprite, scale, glowCache = {};
  var qualityCap = 2, trails = false;
  var F = 240; // perspective focal length in world units
  var PALETTES = {
    mix: ['#4de3ff', '#ff5db1', '#ffc24d', '#7dff8a', '#c9a0ff'],
    ice: ['#4de3ff', '#7fb8ff', '#b0f0ff', '#ffffff'],
    fire: ['#ffc24d', '#ff7a4d', '#ff5db1', '#ffe9a0'],
    mono: ['#ffffff']
  };
  var COLORS = PALETTES.mix;

  function makeSprite() {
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
      g.fillStyle = 'rgba(165,185,215,0.30)'; // translucent disc reads as spinning blur at show size
      g.beginPath(); g.arc(x, y, 11, 0, 6.2832); g.fill();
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

  function makeBg() {
    var c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(W * dpr)); c.height = Math.max(1, Math.round(H * dpr));
    var g = c.getContext('2d');
    g.scale(dpr, dpr);
    var grad = g.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, '#04040f');
    grad.addColorStop(0.55, '#0b0e2a');
    grad.addColorStop(0.85, '#1a1440');
    grad.addColorStop(1, '#241a4a');
    g.fillStyle = grad; g.fillRect(0, 0, W, H);
    for (var i = 0; i < 130; i++) {
      g.fillStyle = 'rgba(255,255,255,' + (0.15 + Math.random() * 0.5).toFixed(2) + ')';
      var big = Math.random() < 0.15 ? 2 : 1;
      g.fillRect(Math.random() * W, Math.random() * H * 0.7, big, big);
    }
    var hg = g.createRadialGradient(W / 2, H, 0, W / 2, H, W * 0.7);
    hg.addColorStop(0, 'rgba(90,60,160,0.25)');
    hg.addColorStop(1, 'rgba(90,60,160,0)');
    g.fillStyle = hg; g.fillRect(0, 0, W, H);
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
    sprite = makeSprite();
    resize();
  }

  function draw(drones, t) {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.globalAlpha = trails ? 0.3 : 1; // faded blit leaves motion streaks instead of clearing
    ctx.drawImage(bg, 0, 0, W, H);
    ctx.globalAlpha = 1;
    var i, k, d;
    var order = [];
    for (i = 0; i < drones.length; i++) order.push(i);
    order.sort(function (a, b) { return drones[a].z - drones[b].z; });
    var cx = W / 2, cy = H * 0.46;
    var px = [], py = [], ps = [];
    for (i = 0; i < drones.length; i++) {
      d = drones[i];
      var p = F / (F - d.z);
      var bobY = Math.sin(t * 2.2 + d.phase) * 0.5;
      var bobX = Math.sin(t * 1.3 + d.phase * 1.7) * 0.3;
      px[i] = cx + (d.x + bobX) * scale * p;
      py[i] = cy - (d.y * 0.92 + d.z * 0.22 + bobY) * scale * p;
      ps[i] = scale * p;
    }
    ctx.globalCompositeOperation = 'lighter';
    for (k = 0; k < order.length; k++) {
      i = order[k];
      var gs = 6 * ps[i];
      ctx.drawImage(glowFor(drones[i].c || COLORS[i % COLORS.length]), px[i] - gs / 2, py[i] - gs / 2, gs, gs);
    }
    ctx.globalCompositeOperation = 'source-over';
    for (k = 0; k < order.length; k++) {
      i = order[k];
      d = drones[i];
      var bank = Math.max(-0.35, Math.min(0.35, d.ax * 0.010));
      var squash = 0.62 - Math.min(0.18, Math.abs(d.ay) * 0.0015);
      var bs = 3.2 * ps[i];
      if (bs < 14) {
        // LOD: bank/squash is invisible at this size; plain blit skips transform state churn
        ctx.drawImage(sprite, px[i] - bs / 2, py[i] - bs * 0.31, bs, bs * 0.62);
      } else {
        ctx.save();
        ctx.translate(px[i], py[i]);
        ctx.rotate(bank);
        ctx.scale(1, squash);
        ctx.drawImage(sprite, -bs / 2, -bs / 2, bs, bs);
        ctx.restore();
      }
    }
  }

  function setQuality(cap) { qualityCap = cap; resize(); }

  function setPalette(name) {
    COLORS = PALETTES[name] || PALETTES.mix;
    glowCache = {};
  }

  function setTrails(on) { trails = on; }

  return { init: init, resize: resize, draw: draw, setQuality: setQuality, setPalette: setPalette, setTrails: setTrails };
})();