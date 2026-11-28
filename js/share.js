// Share — URL-hash codec for a show setup. Pure; decode validates untrusted hash input.
// Interface: Share.encode(state) -> '#s=...'; Share.decode(hash) -> state | null.
// state: {w: word/sentence, n: drone count, p: palette, t: trails, s: shape name or ''}.
var Share = (function () {
  var PALETTES = ['mix', 'ice', 'fire', 'mono'];
  var SHAPES = ['circle', 'heart', 'star', 'grid'];

  function encode(st) {
    return '#s=' + encodeURIComponent(JSON.stringify({ w: st.w, n: st.n, p: st.p, t: st.t ? 1 : 0, s: st.s || '' }));
  }

  function decode(hash) {
    if (hash.indexOf('#s=') !== 0) return null;
    var o;
    try { o = JSON.parse(decodeURIComponent(hash.slice(3))); } catch (e) { return null; }
    if (!o || typeof o.w !== 'string' || o.w.length > 60) return null;
    if (typeof o.n !== 'number' || o.n < 30 || o.n > 400 || o.n % 10 !== 0) return null;
    if (PALETTES.indexOf(o.p) < 0) return null;
    if (o.s && SHAPES.indexOf(o.s) < 0) return null;
    return { w: o.w, n: o.n, p: o.p, t: !!o.t, s: o.s || '' };
  }

  return { encode: encode, decode: decode };
})();