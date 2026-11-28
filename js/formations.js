// Formations — target point sets in world space (x right, y up, z toward viewer; show plane z=0).
// Interface: Formations.points(spec, n) -> array of exactly n {x,y,z[,c]}; Formations.setFont(i).
// spec: {type:'text', value} | {type:'picture', source} | {type:'stroke', pts} | {type:'shape', name}.
var Formations = (function () {
  var EXTENT_X = 90, EXTENT_Y = 52;
  var FONTS = ['900 100px Arial, sans-serif', '900 100px Impact, sans-serif', '900 100px Georgia, serif', '900 100px "Courier New", monospace'];
  var font = FONTS[0];

  function circle(n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = (i / n) * Math.PI * 2;
      pts.push({ x: Math.cos(a) * 34, y: Math.sin(a) * 34, z: 0 });
    }
    return pts;
  }

  function heart(n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var t = (i / n) * Math.PI * 2;
      var x = 16 * Math.pow(Math.sin(t), 3);
      var y = 13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t);
      pts.push({ x: x * 2.1, y: y * 2.1 + 4, z: 0 });
    }
    return pts;
  }

  function samplePolygon(v, n, open) {
    var segs = [], total = 0, i;
    var m = open ? v.length - 1 : v.length;
    for (i = 0; i < m; i++) {
      var a = v[i], b = v[(i + 1) % v.length];
      var len = Math.sqrt((b.x - a.x) * (b.x - a.x) + (b.y - a.y) * (b.y - a.y));
      segs.push({ a: a, b: b, len: len });
      total += len;
    }
    var pts = [];
    for (i = 0; i < n; i++) {
      var d = (i / n) * total, s = segs[0];
      for (var j = 0; j < segs.length; j++) {
        if (d <= segs[j].len) { s = segs[j]; break; }
        d -= segs[j].len;
      }
      var t = s.len ? d / s.len : 0;
      pts.push({ x: s.a.x + (s.b.x - s.a.x) * t, y: s.a.y + (s.b.y - s.a.y) * t, z: 0 });
    }
    return pts;
  }

  function star(n) {
    var v = [];
    for (var i = 0; i < 10; i++) {
      var r = i % 2 ? 15 : 36, a = -Math.PI / 2 + i * Math.PI / 5;
      v.push({ x: Math.cos(a) * r, y: Math.sin(a) * r });
    }
    return samplePolygon(v, n, false);
  }

  function stroke(pts, n) {
    if (!pts || pts.length < 2) return circle(n);
    return samplePolygon(pts, n, true);
  }

  function sphere(n) {
    var pts = [], ga = 2.399963229728653;
    for (var i = 0; i < n; i++) {
      var y = 1 - (i / Math.max(n - 1, 1)) * 2;
      var r = Math.sqrt(Math.max(0, 1 - y * y)), th = ga * i;
      pts.push({ x: Math.cos(th) * r * 34, y: y * 34, z: Math.sin(th) * r * 34 });
    }
    return pts;
  }

  function tube(n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var a = i * 2.399963229728653;
      pts.push({ x: Math.cos(a) * 26, y: ((i % 8) / 7 - 0.5) * 56, z: Math.sin(a) * 26 });
    }
    return pts;
  }

  function helix(n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var t = i / n, a = t * Math.PI * 6;
      pts.push({ x: Math.cos(a) * 26, y: (t - 0.5) * 64, z: Math.sin(a) * 26 });
    }
    return pts;
  }

  function grid(n) {
    var cols = Math.ceil(Math.sqrt(n * 1.6)), rows = Math.ceil(n / cols);
    var sx = Math.min(7, EXTENT_X / Math.max(cols - 1, 1));
    var sy = Math.min(7, EXTENT_Y / Math.max(rows - 1, 1));
    var pts = [];
    for (var i = 0; i < n; i++) {
      var r = Math.floor(i / cols), c = i % cols;
      pts.push({ x: (c - (cols - 1) / 2) * sx, y: ((rows - 1) / 2 - r) * sy, z: 0 });
    }
    return pts;
  }

  function text(str, n) {
    var cv = document.createElement('canvas');
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.font = font;
    var words = str.split(/\s+/), lines = [], line = words[0] || '', i;
    var cap = Math.max(620, Math.ceil(ctx.measureText(str).width / 3)); // balanced wrap: never more than 3 lines
    for (i = 1; i < words.length; i++) {
      if (lines.length < 2 && ctx.measureText(line + ' ' + words[i]).width > cap) { lines.push(line); line = words[i]; }
      else line += ' ' + words[i];
    }
    lines.push(line);
    var w = 20, lineH = 120;
    for (i = 0; i < lines.length; i++) w = Math.max(w, Math.ceil(ctx.measureText(lines[i]).width) + 20);
    cv.width = w; cv.height = lines.length * lineH + 20;
    ctx.font = font; // canvas resize resets state
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff';
    for (i = 0; i < lines.length; i++) ctx.fillText(lines[i], w / 2, 10 + lineH / 2 + i * lineH);
    var data = ctx.getImageData(0, 0, w, cv.height).data;
    var colored = /[\uD800-\uDBFF]/.test(str); // astral chars are emoji: keep their own colors
    var cells = [], step = 3, x, y;
    for (y = 0; y < cv.height; y += step)
      for (x = 0; x < w; x += step) {
        var o = (y * w + x) * 4;
        if (data[o + 3] > 128) cells.push(colored ? { x: x, y: y, r: data[o], g: data[o + 1], b: data[o + 2] } : { x: x, y: y });
      }
    if (!cells.length) return circle(n); // blank input falls back to a ring
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9;
    for (var k = 0; k < cells.length; k++) {
      var c = cells[k];
      if (c.x < minX) minX = c.x; if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y; if (c.y > maxY) maxY = c.y;
    }
    var scale = Math.min(EXTENT_X / (maxX - minX || 1), EXTENT_Y / (maxY - minY || 1));
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var pts = [];
    for (i = 0; i < n; i++) {
      var p = cells[Math.floor(i * cells.length / n)];
      pts.push({
        x: (p.x - cx) * scale + (Math.random() - 0.5) * 0.8,
        y: (cy - p.y) * scale + (Math.random() - 0.5) * 0.8,
        z: 0,
        c: colored ? '#' + ((1 << 24) + (p.r << 16) + (p.g << 8) + p.b).toString(16).slice(1) : undefined
      });
    }
    return pts;
  }

  function picture(src, n) {
    var s = Math.min(1, 140 / Math.max(src.width, src.height));
    var w = Math.max(1, Math.round(src.width * s)), h = Math.max(1, Math.round(src.height * s));
    var cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    var ctx = cv.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(src, 0, 0, w, h);
    var data = ctx.getImageData(0, 0, w, h).data;
    var cells = [], x, y;
    for (y = 0; y < h; y += 2)
      for (x = 0; x < w; x += 2) {
        var o = (y * w + x) * 4;
        if (data[o + 3] > 128) cells.push({ x: x, y: y, r: data[o], g: data[o + 1], b: data[o + 2] });
      }
    if (!cells.length) return circle(n); // fully transparent image falls back to a ring
    var minX = 1e9, maxX = -1e9, minY = 1e9, maxY = -1e9, i;
    for (i = 0; i < cells.length; i++) {
      var c = cells[i];
      if (c.x < minX) minX = c.x; if (c.x > maxX) maxX = c.x;
      if (c.y < minY) minY = c.y; if (c.y > maxY) maxY = c.y;
    }
    var scale = Math.min(EXTENT_X / (maxX - minX || 1), EXTENT_Y / (maxY - minY || 1));
    var cx = (minX + maxX) / 2, cy = (minY + maxY) / 2;
    var pts = [];
    for (i = 0; i < n; i++) {
      var p = cells[Math.floor(i * cells.length / n)];
      pts.push({
        x: (p.x - cx) * scale, y: (cy - p.y) * scale, z: 0,
        c: '#' + ((1 << 24) + (p.r << 16) + (p.g << 8) + p.b).toString(16).slice(1)
      });
    }
    return pts;
  }

  function points(spec, n) {
    if (spec.type === 'text') return text(spec.value, n);
    if (spec.type === 'picture') return picture(spec.source, n);
    if (spec.type === 'stroke') return stroke(spec.pts, n);
    if (spec.name === 'circle') return circle(n);
    if (spec.name === 'heart') return heart(n);
    if (spec.name === 'star') return star(n);
    if (spec.name === 'sphere') return sphere(n);
    if (spec.name === 'tube') return tube(n);
    if (spec.name === 'helix') return helix(n);
    return grid(n);
  }

  function setFont(i) { font = FONTS[i] || FONTS[0]; }

  return { points: points, setFont: setFont };
})();
