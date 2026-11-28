// Sequence — step-by-step playback clock for shows. Pure: caller supplies the clock.
// Interface: Sequence(steps, nowMs) -> { item, i, tick(nowMs) -> changed }.
// steps[i]: { kind, value, dwell ms }. Loops forever; tick advances at most one step per call.
function Sequence(steps, now) {
  var nextAt = now + steps[0].dwell;
  var s = {
    item: steps[0],
    i: 0,
    tick: function (t) {
      if (t < nextAt) return false;
      s.i = (s.i + 1) % steps.length;
      s.item = steps[s.i];
      nextAt = t + s.item.dwell;
      return true;
    }
  };
  return s;
}
