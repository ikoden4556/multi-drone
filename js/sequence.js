// Sequence — word-by-word playback clock for sentences. Pure: caller supplies the clock.
// Interface: Sequence(words, dwellMs, now) -> { word, i, tick(now) -> changed }.
// Loops forever; tick advances at most one word per call.
function Sequence(words, dwell, now) {
  var s = {
    word: words[0],
    i: 0,
    tick: function (t) {
      if (t < nextAt) return false;
      s.i = (s.i + 1) % words.length;
      s.word = words[s.i];
      nextAt = t + dwell;
      return true;
    }
  };
  var nextAt = now + dwell;
  return s;
}