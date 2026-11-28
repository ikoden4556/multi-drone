// AudioBeat — music-reactive level/beat from a user-picked audio file. WebAudio analyser, no deps.
// Interface: AudioBeat.load(file) -> ok, AudioBeat.toggle() -> on, AudioBeat.isOn(),
//            AudioBeat.level() -> 0..1 (low-band energy), AudioBeat.beat(tSec) -> true on onsets.
var AudioBeat = (function () {
  var actx = null, analyser = null, data = null, el = null, on = false;
  var avg = 0, lastBeat = 0;

  function ensureCtx() {
    if (actx) return true;
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    actx = new AC();
    analyser = actx.createAnalyser();
    analyser.fftSize = 256;
    analyser.smoothingTimeConstant = 0.6;
    data = new Uint8Array(analyser.frequencyBinCount);
    analyser.connect(actx.destination);
    return true;
  }

  function load(file) {
    if (!ensureCtx()) return false;
    if (el) { el.pause(); URL.revokeObjectURL(el.src); }
    el = new Audio(URL.createObjectURL(file));
    el.loop = true;
    actx.createMediaElementSource(el).connect(analyser);
    on = true;
    el.play();
    if (actx.resume) actx.resume();
    return true;
  }

  function toggle() {
    if (!el) return false;
    on = !on;
    if (on) { el.play(); if (actx.resume) actx.resume(); } else el.pause();
    return on;
  }

  function level() {
    if (!on || !analyser) return 0;
    analyser.getByteFrequencyData(data);
    var s = 0, n = 10;
    for (var i = 1; i <= n; i++) s += data[i];
    return s / (n * 255);
  }

  function beat(t) {
    var l = level();
    avg = avg * 0.96 + l * 0.04;
    if (l > avg * 1.35 + 0.06 && t - lastBeat > 0.25) { lastBeat = t; return true; }
    return false;
  }

  return {
    load: load, toggle: toggle, beat: beat, level: level,
    isOn: function () { return on; }
  };
})();
