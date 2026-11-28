// main — UI wiring + frame loop.
(function () {
  var canvas = document.getElementById('sky');
  Render.init(canvas);
  var count = 120;
  var fleet = Fleet(count);
  var spec = { type: 'text', value: 'HELLO' };
  var wordInput = document.getElementById('word');
  var shapeBtns = document.querySelectorAll('#ui button[data-shape]');
  var seq = null, seqWords = [];
  var seqEl = document.getElementById('seq');
  var paletteSel = document.getElementById('palette');
  var trailsBtn = document.getElementById('trails');
  var trailsOn = false;

  function apply() { fleet.setTargets(Formations.points(spec, count)); }

  function setActive(btn) {
    for (var i = 0; i < shapeBtns.length; i++) shapeBtns[i].className = shapeBtns[i] === btn ? 'active' : '';
  }

  function flyWord() {
    var v = wordInput.value.replace(/\s+/g, ' ').trim();
    var words = (v || 'HELLO').split(' ');
    seqWords = words;
    seq = words.length > 1 ? Sequence(words, 4000, performance.now()) : null;
    spec = { type: 'text', value: words[0] };
    seqEl.textContent = seq ? '1/' + words.length : '';
    setActive(null);
    apply();
    syncHash();
  }

  document.getElementById('go').addEventListener('click', flyWord);
  wordInput.addEventListener('keydown', function (e) { if (e.key === 'Enter') flyWord(); });
  for (var i = 0; i < shapeBtns.length; i++) {
    shapeBtns[i].addEventListener('click', function () {
      spec = { type: 'shape', name: this.getAttribute('data-shape') };
      seq = null; seqEl.textContent = '';
      setActive(this);
      apply();
      syncHash();
    });
  }
  var countInput = document.getElementById('count');
  var countVal = document.getElementById('countVal');
  countInput.addEventListener('input', function () { countVal.textContent = countInput.value; });
  countInput.addEventListener('change', function () {
    count = parseInt(countInput.value, 10);
    fleet = Fleet(count);
    apply();
    syncHash();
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
      spec = { type: 'picture', source: img };
      seq = null; seqEl.textContent = '';
      setActive(null);
      apply();
      history.replaceState(null, '', location.pathname + location.search); // pictures can't ride in a URL
    };
    img.onerror = function () { URL.revokeObjectURL(url); };
    img.src = url;
  });
  paletteSel.addEventListener('change', function () {
    Render.setPalette(paletteSel.value);
    syncHash();
  });
  trailsBtn.addEventListener('click', function () {
    trailsOn = !trailsOn;
    Render.setTrails(trailsOn);
    trailsBtn.className = trailsOn ? 'active' : '';
    syncHash();
  });

  window.addEventListener('resize', function () { Render.resize(); });

  var fpsEl = document.getElementById('fps');
  var frames = 0, fpsLast = performance.now(), ema = 60, dropped = false;
  var raf = 0, last = performance.now();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    var dt = Math.min((now - last) / 1000, 1 / 30);
    if (dt > 0) fleet.step(dt);
    last = now;
    if (seq && seq.tick(now)) {
      spec = { type: 'text', value: seq.word };
      seqEl.textContent = (seq.i + 1) + '/' + seqWords.length;
      apply();
    }
    Render.draw(fleet.drones, now / 1000);
    frames++;
    if (now - fpsLast >= 500) {
      var fps = frames * 1000 / (now - fpsLast);
      ema = ema * 0.7 + fps * 0.3;
      fpsEl.textContent = Math.round(fps) + ' fps';
      frames = 0; fpsLast = now;
      // shortcut: one-way quality drop only; revisit if a quality menu is ever added
      if (!dropped && ema < 40 && now > 3000) { dropped = true; Render.setQuality(1); }
    }
  }

  document.addEventListener('visibilitychange', function () {
    if (document.hidden) { cancelAnimationFrame(raf); raf = 0; }
    else if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  });

  function syncHash() {
    history.replaceState(null, '', Share.encode({
      w: wordInput.value, n: count, p: paletteSel.value, t: trailsOn,
      s: spec.type === 'shape' ? spec.name : ''
    }));
  }

  var st = Share.decode(location.hash);
  if (st) {
    wordInput.value = st.w;
    count = st.n;
    countInput.value = count; countVal.textContent = count;
    fleet = Fleet(count);
    paletteSel.value = st.p; Render.setPalette(st.p);
    trailsOn = st.t; Render.setTrails(trailsOn);
    trailsBtn.className = trailsOn ? 'active' : '';
    if (st.s) {
      spec = { type: 'shape', name: st.s };
      setActive(document.querySelector('#ui button[data-shape="' + st.s + '"]'));
    }
  }
  if (st && !st.s) flyWord(); else apply();
  raf = requestAnimationFrame(frame);
})();