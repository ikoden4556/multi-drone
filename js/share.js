// Share — URL-hash codec for a show setup. Pure; decode validates untrusted hash input.
// Interface: Share.encode(state) -> '#s=...'; Share.decode(hash) -> state | null.
// state: {w, n, p, t, s, m (null = unspecified), tr, f, q}; q is a show-builder step list
// [{k:'w'|'s'|'b', v, d seconds, p?, t?, m?}] or null.
var Share = (function () {
  var PALETTES = ['mix', 'ice', 'fire', 'mono', 'aurora', 'sunset'];
  var SHAPES = ['circle', 'heart', 'star', 'grid', 'sphere', 'tube', 'helix'];
  var TRANS = ['spring', 'wipe', 'burst'];

  function encode(st) {
    return '#s=' + encodeURIComponent(JSON.stringify({
      w: st.w, n: st.n, p: st.p, t: st.t ? 1 : 0, s: st.s || '', m: st.m ? 1 : 0,
      tr: st.tr || 'spring', f: st.f || 0, q: st.q || null
    }));
  }

  function decode(hash) {
    if (hash.indexOf('#s=') !== 0) return null;
    var o;
    try { o = JSON.parse(decodeURIComponent(hash.slice(3))); } catch (e) { return null; }
    if (!o || typeof o.w !== 'string' || o.w.length > 60) return null;
    if (typeof o.n !== 'number' || o.n < 30 || o.n > 1000 || o.n % 10 !== 0) return null;
    if (PALETTES.indexOf(o.p) < 0) return null;
    if (o.s && SHAPES.indexOf(o.s) < 0) return null;
    var q = null;
    if (o.q !== null && o.q !== undefined) {
      if (!(o.q instanceof Array) || !o.q.length || o.q.length > 20) return null;
      q = [];
      for (var i = 0; i < o.q.length; i++) {
        var st = o.q[i];
        if (!st || typeof st.d !== 'number' || st.d < 1 || st.d > 60) return null;
        if (st.k === 'w') { if (typeof st.v !== 'string' || !st.v || st.v.length > 60) return null; }
        else if (st.k === 's') { if (SHAPES.indexOf(st.v) < 0) return null; }
        else if (st.k === 'b') { if (st.v) return null; }
        else return null;
        var step = { k: st.k, v: st.v || '', d: st.d };
        if (st.p !== undefined && PALETTES.indexOf(st.p) >= 0) step.p = st.p;
        if (st.t !== undefined) step.t = st.t ? 1 : 0;
        if (st.m !== undefined) step.m = st.m ? 1 : 0;
        q.push(step);
      }
    }
    return {
      w: o.w, n: o.n, p: o.p, t: !!o.t, s: o.s || '', m: o.m === undefined ? null : !!o.m,
      tr: TRANS.indexOf(o.tr) >= 0 ? o.tr : 'spring',
      f: typeof o.f === 'number' && o.f >= 0 && o.f <= 3 ? Math.floor(o.f) : 0,
      q: q
    };
  }

  return { encode: encode, decode: decode };
})();
