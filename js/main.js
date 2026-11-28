// main — UI wiring + frame loop.
(function () {
  var SHAPES = ['circle', 'heart', 'star', 'grid', 'sphere', 'tube', 'helix'];
  var PRESETS = [
    { w: 'LOVE', n: 200, p: 'fire', t: 0, s: '', m: 1, tr: 'spring', f: 0, q: [
      { k: 's', v: 'heart', d: 3 }, { k: 'w', v: 'LOVE YOU', d: 4 }, { k: 'b', v: '', d: 3 } ] },
    { w: 'PARTY', n: 300, p: 'mix', t: 1, s: '', m: 1, tr: 'wipe', f: 1, q: [
      { k: 'w', v: 'PARTY', d: 2 }, { k: 'w', v: 'ALL NIGHT', d: 3 }, { k: 's', v: 'circle', d: 3 }, { k: 'b', v: '', d: 2 } ] },
    { w: 'GOOD NIGHT', n: 240, p: 'ice', t: 0, s: '', m: 1, tr: 'spring', f: 0, q: [
      { k: 'w', v: 'GOOD', d: 3 }, { k: 'w', v: 'NIGHT', d: 3 }, { k: 's', v: 'star', d: 3 }, { k: 'b', v: '', d: 3 } ] }
  ];
  var reduced = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var canvas = document.getElementById('sky');
  Render.init(canvas);
  var count = 120;
  var fleet = Fleet(count);
  var spec = { type: 'text', value: 'HELLO' };
  var wordInput = document.getElementById('word');
  var shapeBtns = document.querySelectorAll('#ui button[data-shape]');
  var seq = null, seqLen = 0;
  var seqEl = document.getElementById('seq');
  var paletteSel = document.getElementById('palette');
  var transSel = document.getElementById('trans');
  var fontSel = document.getElementById('font');
  var trailsBtn = document.getElementById('trails');
  var motionBtn = document.getElementById('motion');
  var drawBtn = document.getElementById('draw');
  var musicBtn = document.getElementById('music');
  var trailsOn = false, motionOn = !reduced;
  var lastImg = null, musicLoaded = false;
  var drawMode = false, drawing = false, pDown = false, strokePts = [];
  var steps = []; // show builder: {kind:'text'|'shape'|'picture'|'burst', value, dwell ms, p, t, m}
  var stepIn = document.getElementById('stepIn');
  var dwellIn = document.getElementById('dwell');
  var stepsEl = document.getElementById('steps');
  var recentEl = document.getElementById('recent');
  var countInput = document.getElementById('count');
  var countVal = document.getElementById('countVal');

  fleet.setMotion(motionOn);
  motionBtn.className = motionOn ? 'active' : '';

  function is3d() { return spec.type === 'shape' && (spec.name === 'sphere' || spec.name === 'tube' || spec.name === 'helix'); }

  function apply() { fleet.setTargets(Formations.points(spec, count)); Render.setOrbit(is3d()); }

  function specOf(item) {
    if (item.kind === 'shape') return { type: 'shape', name: item.value };
    if (item.kind === 'picture') return { type: 'picture', source: lastImg };
    return { type: 'text', value: item.value };
  }

  function applyLook(it) {
    if (it.p) { paletteSel.value = it.p; Render.setPalette(it.p); }
    if (it.t !== undefined) { trailsOn = !!it.t; Render.setTrails(trailsOn); trailsBtn.className = trailsOn ? 'active' : ''; }
    if (it.m !== undefined) { motionOn = !!it.m; fleet.setMotion(motionOn); motionBtn.className = motionOn ? 'active' : ''; }
  }

  function setActive(btn) {
    for (var i = 0; i < shapeBtns.length; i++) shapeBtns[i].className = shapeBtns[i] === btn ? 'active' : '';
  }

  function showLabel() { seqEl.textContent = seq ? (seq.i + 1) + '/' + seqLen : ''; }

  function hasPic() {
    for (var i = 0; i < steps.length; i++) if (steps[i].kind === 'picture') return true;
    return false;
  }

  function writeHash() {
    if (steps.length && hasPic()) { history.replaceState(null, '', location.pathname + location.search); return; } // pictures can't ride in a URL
    history.replaceState(null, '', Share.encode({
      w: wordInput.value, n: count, p: paletteSel.value, t: trailsOn, m: motionOn,
      tr: transSel.value, f: parseInt(fontSel.value, 10),
      s: spec.type === 'shape' ? spec.name : '',
      q: steps.length ? steps.map(function (s) {
        return { k: s.kind === 'text' ? 'w' : s.kind === 'shape' ? 's' : 'b', v: s.value, d: Math.round(s.dwell / 1000), p: s.p, t: s.t, m: s.m };
      }) : null
    }));
  }

  function remember() {
    try {
      var h = location.hash;
      if (h.indexOf('#s=') !== 0) return;
      var list = JSON.parse(localStorage.getItem('drone-recent') || '[]');
      list = list.filter(function (x) { return x !== h; });
      list.unshift(h);
      localStorage.setItem('drone-recent', JSON.stringify(list.slice(0, 5)));
      renderRecent();
    } catch (e) { /* private mode: no recents */ }
  }

  function renderRecent() {
    recentEl.textContent = '';
    var list = [];
    try { list = JSON.parse(localStorage.getItem('drone-recent') || '[]'); } catch (e) { return; }
    for (var i = 0; i < list.length; i++) {
      var st = Share.decode(list[i]);
      if (!st) continue;
      var b = document.createElement('button');
      b.className = 'chip';
      b.textContent = st.q ? 'show ' + (i + 1) : (st.w || st.s || 'show');
      b.setAttribute('data-h', list[i]);
      recentEl.appendChild(b);
    }
  }

  function flyWord() {
    var v = wordInput.value.replace(/\s+/g, ' ').trim();
    var words = (v || 'HELLO').split(' ');
    seq = words.length > 1 ? Sequence(words.map(function (w) { return { kind: 'text', value: w, dwell: 4000 }; }), performance.now()) : null;
    seqLen = words.length;
    spec = { type: 'text', value: words[0] };
    showLabel();
    setActive(null);
    apply();
    writeHash();
  }

  function playShow() {
    seq = Sequence(steps.map(function (s) { return { kind: s.kind, value: s.value, dwell: s.dwell, p: s.p, t: s.t, m: s.m }; }), performance.now());
    seqLen = steps.length;
    applyLook(seq.item);
    if (seq.item.kind === 'burst') fleet.burst();
    else { spec = specOf(seq.item); apply(); }
    showLabel();
    setActive(null);
    writeHash();
    remember();
  }

  function renderChips() {
    stepsEl.textContent = '';
    for (var i = 0; i < steps.length; i++) {
      var chip = document.createElement('span');
      chip.className = 'chip';
      var label = document.createElement('span');
      label.textContent = steps[i].kind === 'picture' ? 'pic' : steps[i].value || steps[i].kind;
      var x = document.createElement('button');
      x.textContent = '×';
      x.setAttribute('data-i', String(i));
      x.setAttribute('aria-label', 'Remove step ' + (i + 1));
      chip.appendChild(label);
      chip.appendChild(x);
      stepsEl.appendChild(chip);
    }
  }

  function applyState(st) {
    wordInput.value = st.w;
    count = st.n;
    countInput.value = count; countVal.textContent = count;
    fleet = Fleet(count);
    paletteSel.value = st.p; Render.setPalette(st.p);
    trailsOn = st.t; Render.setTrails(trailsOn);
    trailsBtn.className = trailsOn ? 'active' : '';
    motionOn = st.m === null ? !reduced : st.m;
    fleet.setMotion(motionOn);
    motionBtn.className = motionOn ? 'active' : '';
    transSel.value = st.tr; fleet.setTrans(st.tr);
    fontSel.value = String(st.f); Formations.setFont(st.f);
    steps = st.q ? st.q.map(function (q) {
      return { kind: q.k === 'w' ? 'text' : q.k === 's' ? 'shape' : 'burst', value: q.v, dwell: q.d * 1000, p: q.p, t: q.t, m: q.m };
    }) : [];
    renderChips();
    if (steps.length) { playShow(); return; }
    if (st.s) {
      spec = { type: 'shape', name: st.s };
      setActive(document.querySelector('#ui button[data-shape="' + st.s + '"]'));
      apply();
      writeHash();
      return;
    }
    flyWord();
  }

  document.getElementById('go').addEventListener('click', flyWord);
  wordInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') flyWord(); });
  for (var i = 0; i < shapeBtns.length; i++) {
    shapeBtns[i].addEventListener('click', function () {
      spec = { type: 'shape', name: this.getAttribute('data-shape') };
      seq = null; showLabel();
      setActive(this);
      apply();
      writeHash();
    });
  }
  countInput.addEventListener('input', function () { countVal.textContent = countInput.value; });
  countInput.addEventListener('change', function () {
    count = parseInt(countInput.value, 10);
    fleet = Fleet(count);
    fleet.setMotion(motionOn);
    apply();
    writeHash();
  });

  var fileInput = document.getElementById('file');
  document.getElementById('pic').addEventListener('click', function () { fileInput.click(); });
  fileInput.addEventListener('change', function () {
    var f = fileInput.files[0];
    fileInput.value = '';
    if (!f || f.type.indexOf('image/') !== 0) return;
    var url = URL.createObjectURL(f);
    var img = new Image();
    img.onload = function () {
      URL.revokeObjectURL(url);
      lastImg = img;
      spec = { type: 'picture', source: img };
      seq = null; showLabel();
      setActive(null);
      apply();
      history.replaceState(null, '', location.pathname + location.search); // pictures can't ride in a URL
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  });

  var audioInput = document.getElementById('audiofile');
  musicBtn.addEventListener('click', function () {
    if (!musicLoaded) { audioInput.click(); return; }
    musicBtn.className = AudioBeat.toggle() ? 'active' : '';
  });
  audioInput.addEventListener('change', function () {
    var f = audioInput.files[0];
    audioInput.value = '';
    if (!f || f.type.indexOf('audio/') !== 0) return;
    if (AudioBeat.load(f)) { musicLoaded = true; musicBtn.className = 'active'; }
  });

  paletteSel.addEventListener('change', function () {
    Render.setPalette(paletteSel.value);
    writeHash();
  });
  transSel.addEventListener('change', function () {
    fleet.setTrans(transSel.value);
    writeHash();
  });
  fontSel.addEventListener('change', function () {
    Formations.setFont(parseInt(fontSel.value, 10));
    apply();
    writeHash();
  });
  trailsBtn.addEventListener('click', function () {
    trailsOn = !trailsOn;
    Render.setTrails(trailsOn);
    trailsBtn.className = trailsOn ? 'active' : '';
    writeHash();
  });
  motionBtn.addEventListener('click', function () {
    motionOn = !motionOn;
    fleet.setMotion(motionOn);
    motionBtn.className = motionOn ? 'active' : '';
    writeHash();
  });
  drawBtn.addEventListener('click', function () {
    drawMode = !drawMode;
    drawBtn.className = drawMode ? 'active' : '';
    if (!drawMode) fleet.setPointer(0, 0, false);
  });

  function evPos(e) {
    var r = canvas.getBoundingClientRect();
    var t = e.touches && e.touches.length ? e.touches[0] : (e.changedTouches && e.changedTouches.length ? e.changedTouches[0] : e);
    return Render.toWorld(t.clientX - r.left, t.clientY - r.top);
  }
  function pDown_(e) {
    if (drawMode) { drawing = true; strokePts = [evPos(e)]; return; }
    pDown = true;
    var w = evPos(e);
    fleet.setPointer(w.x, w.y, true);
  }
  function pMove(e) {
    if (drawMode) {
      if (drawing) { strokePts.push(evPos(e)); if (e.preventDefault) e.preventDefault(); }
      return;
    }
    if (pDown) { var w = evPos(e); fleet.setPointer(w.x, w.y, true); }
  }
  function pUp() {
    if (drawMode && drawing) {
      drawing = false;
      if (strokePts.length > 1) {
        spec = { type: 'stroke', pts: strokePts };
        seq = null; showLabel(); setActive(null);
        apply();
        writeHash();
      }
      return;
    }
    pDown = false;
    fleet.setPointer(0, 0, false);
  }
  canvas.addEventListener('touchstart', pDown_);
  canvas.addEventListener('touchmove', pMove, false);
  canvas.addEventListener('touchend', pUp);
  canvas.addEventListener('mousedown', pDown_);
  window.addEventListener('mousemove', pMove);
  window.addEventListener('mouseup', pUp);

  document.getElementById('add').addEventListener('click', function () {
    var v = stepIn.value.replace(/\s+/g, ' ').trim();
    if (!v) return;
    var kind = v === 'burst' ? 'burst' : SHAPES.indexOf(v) >= 0 ? 'shape' : (v === 'pic' && lastImg) ? 'picture' : 'text';
    var d = Math.max(1, Math.min(60, parseInt(dwellIn.value, 10) || 4));
    steps.push({
      kind: kind, value: kind === 'picture' || kind === 'burst' ? '' : v, dwell: d * 1000,
      p: paletteSel.value, t: trailsOn ? 1 : 0, m: motionOn ? 1 : 0
    });
    stepIn.value = '';
    renderChips();
    writeHash();
  });
  document.getElementById('play').addEventListener('click', function () { if (steps.length) playShow(); });
  document.getElementById('clear').addEventListener('click', function () {
    steps = [];
    renderChips();
    writeHash();
  });
  stepsEl.addEventListener('click', function (e) {
    var idx = e.target.getAttribute ? e.target.getAttribute('data-i') : null;
    if (idx === null) return;
    steps.splice(parseInt(idx, 10), 1);
    renderChips();
    writeHash();
  });
  recentEl.addEventListener('click', function (e) {
    var h = e.target.getAttribute ? e.target.getAttribute('data-h') : null;
    if (!h) return;
    var st = Share.decode(h);
    if (st) applyState(st);
  });

  var presetBtns = document.querySelectorAll('#ui button[data-preset]');
  for (i = 0; i < presetBtns.length; i++) {
    presetBtns[i].addEventListener('click', function () {
      applyState(PRESETS[parseInt(this.getAttribute('data-preset'), 10)]);
    });
  }

  document.getElementById('snap').addEventListener('click', function () {
    var url = canvas.toDataURL('image/png');
    var a = document.createElement('a');
    if (a.download === undefined) { window.open(url); return; } // old iOS: open the image, long-press to save
    a.href = url;
    a.download = 'drone-show.png';
    a.click();
  });
  document.getElementById('fs').addEventListener('click', function () {
    if (document.fullscreenElement) { if (document.exitFullscreen) document.exitFullscreen(); }
    else if (canvas.requestFullscreen) canvas.requestFullscreen();
  });

  window.addEventListener('resize', function () { Render.resize(); });

  var fpsEl = document.getElementById('fps');
  var frames = 0, fpsLast = performance.now(), ema = 60, dropped = false, dropped2 = false;
  var raf = 0, last = performance.now();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 1 / 30);
    if (dt > 0) fleet.step(dt, now / 1000);
    last = now;
    var aOn = AudioBeat.isOn();
    Render.setBeat(aOn ? AudioBeat.level() : 0, aOn ? AudioBeat.beat(now / 1000) : false);
    if (seq && seq.tick(now)) {
      applyLook(seq.item);
      if (seq.item.kind === 'burst') fleet.burst();
      else { spec = specOf(seq.item); apply(); }
      showLabel();
    }
    Render.draw(fleet.drones, now / 1000);
    frames++;
    if (now - fpsLast >= 500) {
      var fps = frames * 1000 / (now - fpsLast);
      ema = ema * 0.7 + fps * 0.3;
      fpsEl.textContent = Math.round(fps) + ' fps';
      frames = 0; fpsLast = now;
      // shortcut: one-way degrade ladder only; revisit if a quality menu is ever added
      if (!dropped && ema < 40 && now > 3000) { dropped = true; Render.setQuality(1); }
      else if (dropped && !dropped2 && ema < 40 && now > 6000) { dropped2 = true; Render.setEffects(false); }
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });

  var st = Share.decode(location.hash);
  if (st) applyState(st);
  else apply();
  renderRecent();
  raf = requestAnimationFrame(frame);

  if (location.protocol === 'https:') { // PWA only makes sense hosted; manifest link errors under file://
    var ml = document.createElement('link');
    ml.rel = 'manifest';
    ml.href = 'manifest.webmanifest';
    document.head.appendChild(ml);
    if (navigator.serviceWorker) navigator.serviceWorker.register('sw.js');
  }
})();
