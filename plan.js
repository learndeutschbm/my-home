/* The house plan, shared by the drawing board and the 3D house. All sizes in metres.
   x goes to the right along the road, y goes from the road side to the back.
   Rooms:     { i id, n name, x, y, w width, h depth, d arrow for stairs }
   Furniture: the same, plus f kind; d is the side its back or headboard is on.
   Openings:  { r room, s side, p centre along that side, t type, l length }
   Sides:     0 road, 1 right, 2 back, 3 left */
const HomePlan = (() => {
  const KEY = 'homeplan-live', DRAFT = 'homeplan-draft';
  const OPENINGS = { main: { l: 1.1, b: 0, h: 2.2 }, door: { l: .85, b: 0, h: 2.1 }, window: { l: 1.1, b: .8, h: 1.7, c: 2 }, window3: { l: 1.6, b: .8, h: 1.7, c: 3 }, small: { l: .6, b: 1.9, h: .6, c: 1 }, gap: { l: .9, b: 0, h: 2.6 } };
  const FURNITURE = {
    king: ['King bed', 1.83, 1.98], queen: ['Queen bed', 1.52, 1.98], ward: ['Wardrobe', 1.22, .6], desk: ['Table', 1.1, .48], tv: ['TV', 1.6, .3], shelf: ['Shelf unit', 1.9, .34],
    dine: ['Dining table', 1.4, .8], sofa: ['Sofa', 2, .85], low: ['Coffee table', .9, .55], fridge: ['Fridge', .7, .68], sink: ['Counter with sink', 2.75, .58], hob: ['Counter with hob', 2.45, .58],
    wash: ['Washing machine and sink', 1.3, .6], chairs: ['Two chairs', 1.5, .6], server: ['Camera screen and recorder', .84, .42], show: ['Wall showcase', 1.2, .12],
  };
  const rooms = [['Big bedroom', 0, 0, 3.8, 4], ['Toilet', 0, 4, 1.9, 1.8], ['Hand wash', 1.9, 4, 1.9, 1.8], ['Bedroom 2', 0, 5.8, 3.8, 3.4], ['Attached toilet', 3.8, 7.6, 2.05, 1.6], ['Shelf', 3.8, 7.2, 2.05, .4], ['Living and dining', 3.8, 1, 3.9, 6.2], ['Sit-out', 7.7, 1, 3.8, 2], ['Stairs', 7.7, 3, 3.8, 2.4, 1], ['Kitchen', 7.7, 5.4, 3.8, 3.8], ['Work area', 5.85, 7.2, 1.85, 2]];
  const items = [['king', 1.76, 1.2, 1.98, 1.83, 1], ['ward', .08, .08, .6, 1.22, 3], ['ward', .08, 3.05, .6, .72, 3], ['server', 2.86, .1, .84, .42, 0], ['queen', .95, 5.88, 1.52, 1.98, 0], ['ward', .08, 8.52, 1.22, .6, 2], ['desk', 1.4, 8.62, 1.1, .48, 2], ['tv', 5.98, 6.82, 1.6, .3, 2], ['shelf', 3.88, 7.22, 1.9, .34, 2], ['dine', 4.75, 5.05, 1.5, .9, 0], ['sofa', 3.95, 1.1, 2, .85, 0], ['sofa', 3.88, 2.15, .85, 1.5, 3], ['low', 5.1, 2.45, .9, .55, 0], ['fridge', 7.95, 3.12, .7, .68, 0], ['sink', 8.12, 8.55, 2.7, .58, 2], ['hob', 10.87, 6.1, .58, 3.03, 1], ['wash', 5.92, 7.28, .6, 1.3, 3], ['chairs', 9.6, 2.3, 1.5, .6, 2], ['show', 3.87, 1.4, .12, 1.2, 3]];
  const opens = [[7, 1, 1.06, 'main'], [1, 2, 1.23, 'door'], [1, 2, 3.1, 'door'], [4, 1, .6, 'door'], [4, 1, 2.45, 'door'], [7, 1, 5.37, 'door'], [10, 3, 2.86, 'door'], [11, 2, 1.17, 'door'], [1, 0, 1.99, 'window3'], [1, 3, 2.18, 'window3'], [7, 0, 1.08, 'window'], [7, 0, 3.11, 'window'], [4, 3, 1.69, 'window3'], [4, 2, 1.91, 'window'], [10, 2, 1.85, 'window'], [10, 1, 1.9, 'window'], [9, 1, 1.2, 'window'], [2, 3, .9, 'small'], [5, 2, .95, 'small'], [3, 1, .9, 'gap', 1.6], [7, 1, 3.2, 'gap', 2.2]];
  const base = () => {
    const r = rooms.map(([n, x, y, w, h, d = 0], i) => ({ i: i + 1, n, x, y, w, h, d }));
    items.forEach(([f, x, y, w, h, d], k) => r.push({ i: 100 + k, n: FURNITURE[f][0], f, x, y, w, h, d }));
    [['Koodu', 1, 10, 1.6, 1], ['Steps', 9.2, 9.9, 1.1, 2.4]].forEach(([n, x, y, w, h], k) => r.push({ i: 200 + k, n, x, y, w, h, d: 0 }));
    return { v: 3, b: 2, r, o: opens.map(([r, s, p, t, l]) => (l ? { r, s, p, t, l } : { r, s, p, t })), pen: [] };
  };
  const OUT = /koodu|well|tree|steps|\bcar\b|gate|drop|septic|tank/i;

  /* Plans can arrive through a shared link, so every value is checked and names lose any markup. */
  const clean = (q) => {
    const num = (v, a, b) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
    if (!q || !Array.isArray(q.r) || !Array.isArray(q.o) || q.r.length > 120 || q.o.length > 200) return null;
    const r = q.r.filter((a) => a && num(a.i, 0, 1e6) && num(a.x, -60, 90) && num(a.y, -60, 90) && num(a.w, .05, 60) && num(a.h, .05, 60))
      .map((a) => ({ i: a.i, n: String(a.n ?? 'Room').replace(/[<>&"'`\\]/g, '').slice(0, 30) || 'Room', x: a.x, y: a.y, w: a.w, h: a.h, d: [0, 1, 2, 3].includes(a.d) ? a.d : 0, ...(Object.hasOwn(FURNITURE, a.f) ? { f: a.f } : {}) }));
    const o = q.o.filter((a) => a && r.some((b) => b.i === a.r) && [0, 1, 2, 3].includes(a.s) && num(a.p, -1, 90) && Object.hasOwn(OPENINGS, a.t))
      .map((a) => ({ r: a.r, s: a.s, p: a.p, t: a.t, ...(num(a.l, .05, 60) ? { l: a.l } : {}) }));
    const pen = Array.isArray(q.pen) ? q.pen.filter((l) => Array.isArray(l) && l.length < 3000 && l.every((p) => Array.isArray(p) && num(p[0], -90, 120) && num(p[1], -90, 120))).slice(0, 200) : [];
    return { v: 3, b: q.b === 2 ? 2 : 1, r, o, pen };
  };
  /* plans saved before the inside photos came: move dining table and fridge to their real places unless they were moved by hand, and add the showcase */
  const upgrade = (q) => {
    if (!q || q.b === 2) return q; const now = base().r, was = { 109: [4.95, 4.55], 113: [8.68, 5.5] };
    for (const id in was) { const a = q.r.find((r) => r.i === +id && r.f), n = now.find((r) => r.i === +id); if (a && Math.hypot(a.x - was[id][0], a.y - was[id][1]) < .02) Object.assign(a, n); }
    if (q.r.some((r) => r.f) && !q.r.some((r) => r.i === 118)) { const i = q.r.findIndex((r) => r.i >= 200), n = now.find((r) => r.i === 118); i < 0 ? q.r.push(n) : q.r.splice(i, 0, n); }
    q.b = 2; return q;
  };
  const read = (k) => { try { return upgrade(clean(JSON.parse(localStorage.getItem(k)))); } catch (e) { return null; } };
  const write = (k, q) => { try { q ? localStorage.setItem(k, JSON.stringify(q)) : localStorage.removeItem(k); return true; } catch (e) { return false; } };

  const encode = (q) => {
    const c = (v) => Math.round(v * 100) / 100;
    const t = JSON.stringify([q.r.map((a) => [a.i, a.n, c(a.x), c(a.y), c(a.w), c(a.h), a.d, a.f || 0]), q.o.map((a) => [a.r, a.s, c(a.p), a.t, a.l ? c(a.l) : 0])]);
    return btoa(String.fromCharCode(...new TextEncoder().encode(t))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  };
  const decode = (s) => {
    try {
      const [r, o] = JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0))));
      return clean({ r: r.map(([i, n, x, y, w, h, d, f]) => ({ i, n, x, y, w, h, d, f })), o: o.map(([r, s, p, t, l]) => ({ r, s, p, t, l: l || undefined })) });
    } catch (e) { return null; }
  };

  /* Turn the drawing into walls, openings, floors and an outline for the 3D house. */
  const model = (q) => {
    let R = q.r.filter((r) => !r.f && !OUT.test(r.n) && r.w > .25 && r.h > .25).map((r) => ({ ...r }));
    if (!R.length) return null;
    const ox = Math.min(...R.map((r) => r.x)), oy = Math.min(...R.map((r) => r.y));
    const lines = (v) => { v.sort((a, b) => a - b); const g = []; for (const a of v) { const l = g[g.length - 1]; if (l && a - l[0] < .13) l.push(a); else g.push([a]); } return g.map((l) => +(l.reduce((a, b) => a + b, 0) / l.length).toFixed(3)); };
    const xs = lines(R.flatMap((r) => [r.x - ox, r.x - ox + r.w])), ys = lines(R.flatMap((r) => [r.y - oy, r.y - oy + r.h]));
    const at = (l, v) => l.reduce((b, a, i) => (Math.abs(a - v) < Math.abs(l[b] - v) ? i : b), 0);
    const zx = xs[0], zy = ys[0]; xs.forEach((v, i) => { xs[i] = +(v - zx).toFixed(3); }); ys.forEach((v, i) => { ys[i] = +(v - zy).toFixed(3); });
    R = R.map((r) => { const a = at(xs, r.x - ox), b = at(xs, r.x - ox + r.w), c = at(ys, r.y - oy), e = at(ys, r.y - oy + r.h); return { ...r, a, b, c, e, x: xs[a], y: ys[c], w: xs[b] - xs[a], h: ys[e] - ys[c] }; }).filter((r) => r.b > r.a && r.e > r.c);
    const W = xs[xs.length - 1], H = ys[ys.length - 1], nx = xs.length - 1, ny = ys.length - 1;
    if (!(W > 3 && W < 30 && H > 3 && H < 30)) return null;
    const type = (n) => (/sit.?out|porch|veranda/i.test(n) ? 'sit' : /stair/i.test(n) ? 'stair' : /shelf|passage|niche|corridor/i.test(n) ? 'pass' : /toilet|bath|wc|wash/i.test(n) ? 'wet' : /prayer|pooja/i.test(n) ? 'god' : /living|dining|hall|lounge/i.test(n) ? 'live' : 'room');
    R.forEach((r) => { r.k = type(r.n); });
    const G = Array.from({ length: ny }, () => Array(nx).fill(null)), pass = { n: '', k: 'pass', i: -1 };
    [...R].sort((a, b) => b.w * b.h - a.w * a.h).forEach((r) => { for (let j = r.c; j < r.e; j++) for (let i = r.a; i < r.b; i++) G[j][i] = r; });
    /* small leftover gaps between rooms count as passages */
    for (let t = 0; t < 2; t++) {
      for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!G[j][i]) {
        let a = i, b = i, c = j, e = j; while (a >= 0 && !G[j][a]) a--; while (b < nx && !G[j][b]) b++; while (c >= 0 && !G[c][i]) c--; while (e < ny && !G[e][i]) e++;
        if ((a >= 0 && b < nx && xs[b] - xs[a + 1] < 1.35) || (c >= 0 && e < ny && ys[e] - ys[c + 1] < 1.35)) G[j][i] = pass;
      }
    }
    const cell = (j, i) => (j < 0 || i < 0 || j >= ny || i >= nx ? null : G[j][i]);
    const wall = (a, b) => {
      if (a === b) return null; const A = a ? a.k : 'x', B = b ? b.k : 'x', any = (k) => A === k || B === k;
      if (any('sit') && any('x')) return null; if (any('x')) return 'n'; if (any('sit')) return 's';
      if (any('pass') && (any('live') || any('stair') || A === B)) return null; return 'i';
    };
    const seg = [];
    for (let i = 0; i <= nx; i++) { let l = null; for (let j = 0; j < ny; j++) { const k = wall(cell(j, i - 1), cell(j, i)); if (l && k === l.k) l.b = ys[j + 1]; else { l = k ? { v: 1, at: xs[i], a: ys[j], b: ys[j + 1], k, o: [] } : null; if (l) seg.push(l); } } }
    for (let j = 0; j <= ny; j++) { let l = null; for (let i = 0; i < nx; i++) { const k = wall(cell(j - 1, i), cell(j, i)); if (l && k === l.k) l.b = xs[i + 1]; else { l = k ? { v: 0, at: ys[j], a: xs[i], b: xs[i + 1], k, o: [] } : null; if (l) seg.push(l); } } }
    let door = null; const doors = [];
    for (const o of [...q.o].sort((a, b) => (b.t === 'gap') - (a.t === 'gap'))) {
      const r = R.find((r) => r.i === o.r), raw = q.r.find((r) => r.i === o.r); if (!r) continue;
      const v = o.s % 2, ln = [r.y, r.x + r.w, r.y + r.h, r.x][o.s], c = (v ? raw.y - oy - zy : raw.x - ox - zx) + o.p, T = OPENINGS[o.t], near = seg.filter((s) => s.v === v && Math.abs(s.at - ln) < .2);
      if (o.t === 'gap') { const l = o.l || T.l; for (const s of near) { const a = Math.max(s.a, c - l / 2), b = Math.min(s.b, c + l / 2); if (b - a > .1) { const m = s.o.find((p) => p[4] === 'o' && p[0] <= b - s.a + .02 && p[0] + p[1] >= a - s.a - .02); if (m) { const e = Math.max(m[0] + m[1], b - s.a); m[0] = Math.min(m[0], a - s.a); m[1] = e - m[0]; } else s.o.push([a - s.a, b - a, 0, T.h, 'o']); } } continue; }
      const s = near.filter((s) => c > s.a - .2 && c < s.b + .2).sort((a, b) => Math.abs(a.at - ln) - Math.abs(b.at - ln))[0]; if (!s) continue;
      const L = s.b - s.a, l = Math.min(o.l || T.l, L - .1); if (l < .25) continue; const p = Math.max(.05, Math.min(L - l - .05, c - s.a - l / 2));
      if (s.o.some((e) => p < e[0] + e[1] && p + l > e[0])) continue;
      if (o.t === 'door' || o.t === 'main') {
        const i = at(v ? xs : ys, s.at), mid = s.a + p + l / 2, k = (v ? ys : xs).findIndex((e, n, A) => mid >= e && mid < A[n + 1]), lo = v ? cell(k, i - 1) : cell(i - 1, k), hi = v ? cell(k, i) : cell(i, k), open = (e) => !e || e.k === 'sit' || e.k === 'pass';
        const score = (e) => (open(e) ? 0 : /toilet|bath/i.test(e.n) ? 4 : e.k === 'live' ? 1 : e.k === 'wet' ? 1 : 3) + (e && e.i === r.i ? .5 : 0), dir = score(lo) >= score(hi) ? -1 : 1, into = dir < 0 ? lo : hi, a0 = into && into.i > 0 ? (v ? into.y : into.x) : s.a, a1 = into && into.i > 0 ? (v ? into.y + into.h : into.x + into.w) : s.b;
        s.o.push([p, l, 0, T.h, 'd', s.a + p - a0 <= a1 - s.a - p - l ? 0 : 1, dir]);
        const e = { v, x: v ? s.at : mid, y: v ? mid : s.at, l, dir, ext: s.k !== 'i', sit: s.k === 's', main: o.t === 'main', a: lo, b: hi }; doors.push(e); if (e.main) door = e;
      } else s.o.push([p, l, T.b, T.h, 'g', T.c]);
    }
    const put = (s) => Object.assign(s.v ? [s.at, s.a, s.at, s.b, s.o] : [s.a, s.at, s.b, s.at, s.o], { stone: s.k === 's' });
    /* outline edges: start, end, outward direction, and whether each corner turns outwards (1) or inwards (-1) */
    const edges = [], inn = (j, i) => !!cell(j, i);
    for (let i = 0; i <= nx; i++) for (const s of [-1, 1]) { let l = null; for (let j = 0; j < ny; j++) { const a = s < 0 ? inn(j, i) && !inn(j, i - 1) : inn(j, i - 1) && !inn(j, i); if (a) { if (l) l.e = j; else { l = { i, b: j, e: j, s }; edges.push(l); } } else l = null; } }
    const E = edges.map((l) => { const o = l.s < 0 ? l.i - 1 : l.i; return { x1: xs[l.i], y1: ys[l.b], x2: xs[l.i], y2: ys[l.e + 1], nx: l.s, ny: 0, c1: inn(l.b - 1, o) ? -1 : 1, c2: inn(l.e + 1, o) ? -1 : 1 }; });
    edges.length = 0;
    for (let j = 0; j <= ny; j++) for (const s of [-1, 1]) { let l = null; for (let i = 0; i < nx; i++) { const a = s < 0 ? inn(j, i) && !inn(j - 1, i) : inn(j - 1, i) && !inn(j, i); if (a) { if (l) l.e = i; else { l = { j, b: i, e: i, s }; edges.push(l); } } else l = null; } }
    E.push(...edges.map((l) => { const o = l.s < 0 ? l.j - 1 : l.j; return { x1: xs[l.b], y1: ys[l.j], x2: xs[l.e + 1], y2: ys[l.j], nx: 0, ny: l.s, c1: inn(o, l.b - 1) ? -1 : 1, c2: inn(o, l.e + 1) ? -1 : 1 }; }));
    const cells = []; for (let j = 0; j < ny; j++) { let l = null; for (let i = 0; i < nx; i++) { if (!G[j][i]) { l = null; continue; } if (l && (l.k === 'stair') === (G[j][i].k === 'stair')) l.w = xs[i + 1] - l.x; else { l = { x: xs[i], y: ys[j], w: xs[i + 1] - xs[i], h: ys[j + 1] - ys[j], k: G[j][i].k }; cells.push(l); } } }
    const sit = R.find((r) => r.k === 'sit') || null, stair = R.find((r) => r.k === 'stair') || null;
    /* anchor lines that the upper floor follows */
    const front = (x) => { const i = Math.max(0, xs.findIndex((a, n) => x >= a && x < xs[n + 1])); for (let j = 0; j < ny; j++) if (G[j][i]) return ys[j]; return 0; };
    let fx = W * 3.8 / 11.5, rc = 0; if (front(.05) < .05) for (let i = 0; i < nx; i++) { const f = front(xs[i] + .01); if (f > .15) { if (xs[i] > W * .15 && xs[i] < W * .7) { fx = xs[i]; rc = Math.min(f, H * .3); } break; } }
    let sx = (sit || stair || { x: W * .67 }).x, so = sit ? sit.y + sit.h : stair ? stair.y : H * .33, st = stair ? stair.y + stair.h : H * .59;
    if (!(sx > fx + 1 && sx < W - 1.2)) sx = Math.max(fx + 1.2, W * .67); if (!(so > rc + .5 && so < H * .7)) so = Math.max(rc + 1, H * .33); if (!(st > so + 1 && st < H - .5)) st = Math.min(H - .6, so + 2.2);
    const cls = { sit: 'out', stair: 'old', pass: 'old', wet: 'wet', god: 'god' };
    return {
      W, H, xs, ys, rooms: R.map((r) => [r.n, r.x, r.y, r.w, r.h, cls[r.k] || 'room', r.k]), ext: seg.filter((s) => s.k !== 'i').map(put), int: seg.filter((s) => s.k === 'i').map(put), edges: E, cells, sit, stair, door, doors, area: cells.reduce((a, c) => a + c.w * c.h, 0),
      items: q.r.filter((r) => r.f).map((r) => ({ ...r, x: r.x - ox - zx, y: r.y - oy - zy })), K: { fx, rc, sx, so, st }, inside: (x, y) => cells.some((c) => x >= c.x && x <= c.x + c.w && y >= c.y && y <= c.y + c.h),
    };
  };
  return { KEY, DRAFT, OPENINGS, FURNITURE, OUT, base, clean, read, write, encode, decode, model };
})();
if (typeof module !== 'undefined') module.exports = HomePlan;
