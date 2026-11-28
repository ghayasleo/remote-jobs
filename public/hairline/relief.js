/**
 * Relief: the world's land as rounded pillars on a plinth, one per 20° cell,
 * west to east along x and north to south along y. The camera turns to 20°
 * so the map reads west to east, as a map must; the elevation stays 2:1. The pointer is projected
 * onto the ground, and each pillar takes its height from its distance to it,
 * on its own spring. At rest the land is a gentle relief, highest where the
 * most remote roles are posted. A 3 × 3 dot mark rides the lid under the
 * pointer, or the highest pillar at rest; pillars above half height take the
 * bright stroke. The slider is the radius, in cells. The page may also point
 * the field at a place by longitude and latitude (`focus`), as the pointer would.
 */
const {
  Cam, clamp, facing, fit, prism, proj, rings, unproj, spring, stepS,
  flatDot, mk, place, pointer, put, register, disposer, solid,
} = HL;

// Land by row, north (60–80°N) to south (40–60°S): the columns (20° of longitude each, from 180°W) that hold land.
const LAND = [
  [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15, 16, 17],
  [2, 3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15],
  [3, 4, 5, 8, 9, 10, 11, 12, 13, 14, 15],
  [4, 5, 8, 9, 10, 11, 12, 13, 14],
  [5, 6, 7, 9, 10, 14, 15, 16],
  [5, 6, 9, 10, 14, 15, 16],
  [5, 17],
];
const COLS = 18, ROWS = LAND.length, CELL = 12, FOOT = 9.4, HMAX = 46, PB = 5, M = 7;
const EX = COLS * CELL, EY = ROWS * CELL;

/** The region a land cell belongs to, for the read-out. */
function region(i, j) {
  if (i <= 7) return "americas";
  if (j >= 4 && i >= 14) return "oceania";
  if (i === 17) return "oceania";
  if (i <= 10 && j <= 1) return "europe";
  if (i <= 11 && j >= 2) return "africa";
  return "asia";
}

/** The share of full height at u radii from the pointer: 1 → .31 at 42% → .09 at the edge and beyond. */
const falloff = (u) =>
  u <= 0 ? 1 : u <= 0.417 ? 1 - (u / 0.417) * 0.6875 : u <= 1 ? 0.3125 - ((u - 0.417) / 0.583) * 0.2185 : 0.094;

/** The rest relief: a low land, rising over North America, Europe and East Asia. */
const relief = (i, j) => {
  const bump = (ci, cj, h, s) => h * Math.exp(-((i - ci) ** 2 + (j - cj) ** 2) / s);
  return 3 + bump(4, 1.8, 22, 2.4) + bump(9.4, 1.2, 15, 1.6) + bump(14.4, 2, 8, 2.2);
};

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  const C = Cam(20, 0.5, 1.5);
  fit(C, [[-M, -M, -PB], [EX + M, EY + M, -PB], [EX + M, -M, -PB], [-M, EY + M, -PB], [EX * 0.5, 0, HMAX * 0.8]], 200, 166);
  const P = proj(C), front = facing(C);
  let R = value * CELL, over = null;

  const g = mk("g", {}, svg), cols = [];
  const [pr, pi] = rings(-M, -M, EX + M, EY + M, 9, 2.2);
  put(solid(g), prism(P, front, pr, pi, -PB, 0));
  // Back to front: by the screen height of each foot, farthest (highest on screen) first.
  const cells = LAND.flatMap((row, j) => row.map((i) => [i, j]));
  cells.sort((a, b) => P((a[0] + 0.5) * CELL, (a[1] + 0.5) * CELL, 0)[1] - P((b[0] + 0.5) * CELL, (b[1] + 0.5) * CELL, 0)[1]);
  for (const [i, j] of cells) {
    const h0 = relief(i, j), x0 = i * CELL + (CELL - FOOT) / 2, y0 = j * CELL + (CELL - FOOT) / 2;
    const [ring, inner] = rings(x0, y0, x0 + FOOT, y0 + FOOT, 2.4, 0.9);
    cols.push({ i, j, h0, ring, inner, sp: spring(h0, { eps: 0.04 }), el: solid(g), drawn: NaN });
  }

  // The mark: a 3 × 3 of dots on one lid, moved in the paint order to just after its pillar.
  const mark = mk("g", {}, g), md = [];
  for (let k = 0; k < 9; k++) md.push(flatDot(mark, C, 0.55, k === 4 ? "dot" : "dot m"));
  const peak = cols.reduce((a, b) => (b.h0 > a.h0 ? b : a));
  let mc = null, want = peak;

  function drawMark() {
    if (want !== mc) { mc = want; mc.el.g.after(mark); }
    const cx = (mc.i + 0.5) * CELL, cy = (mc.j + 0.5) * CELL, h = Math.max(0.6, mc.sp.x);
    md.forEach((el, k) => place(el, P(cx + ((k % 3) - 1) * 2.2, cy + (Math.floor(k / 3) - 1) * 2.2, h)));
  }
  // A pillar whose spring hasn't moved keeps its paths.
  function drawCol(c) {
    const h = Math.max(0.6, c.sp.x);
    if (h === c.drawn) return;
    c.drawn = h;
    put(c.el, prism(P, front, c.ring, c.inner, 0, h));
    c.el.sil.classList.toggle("hi", h > HMAX * 0.5);
  }

  const B = register(stage, (dt) => {
    let m = false;
    for (const c of cols) { if (stepS(c.sp, dt)) m = true; drawCol(c); }
    drawMark();
    return m;
  });
  bag.add(B.unregister);

  // Each pillar's lid at REST, on screen: the pointer is matched to these, which never move (rule 01).
  for (const c of cols) c.lid = P((c.i + 0.5) * CELL, (c.j + 0.5) * CELL, c.h0);
  /** The pillar whose resting lid is nearest the pointer, within a cell's reach; null over the sea. */
  function nearest([sx, sy]) {
    let best = null, bd = 9 * 9;
    for (const c of cols) {
      const d = (c.lid[0] - sx) ** 2 + (c.lid[1] - sy) ** 2;
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }
  let on = null;

  function retarget() {
    for (const c of cols) {
      if (!over) { c.sp.t = c.h0; continue; }
      const dx = (c.i + 0.5) * CELL - over[0], dy = (c.j + 0.5) * CELL - over[1];
      c.sp.t = Math.max(c.h0 * 0.5, HMAX * falloff(Math.hypot(dx, dy) / R));
    }
    if (on) { want = on; read.textContent = region(on.i, on.j); }
    else if (over) { read.textContent = "sea"; }
    else { want = peak; read.textContent = "rest"; }
    B.wake();
  }

  bag.add(pointer(stage, {
    move: (p) => {
      // Over a pillar, the field centres on it; elsewhere on the plinth, on the ground point under the pointer.
      on = nearest(p);
      const q = unproj(C, p[0], p[1], 0);
      const inside = q[0] >= -M && q[1] >= -M && q[0] <= EX + M && q[1] <= EY + M;
      over = on ? [(on.i + 0.5) * CELL, (on.j + 0.5) * CELL] : inside ? [clamp(q[0], 0, EX), clamp(q[1], 0, EY)] : null;
      retarget();
    },
    leave: () => { on = null; over = null; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  /** Points the field at [longitude, latitude], as the pointer would, the mark on the nearest land; null lets go. */
  function focus(ll) {
    if (!ll) { on = null; over = null; retarget(); return; }
    const x = clamp(((ll[0] + 180) / 20) * CELL, 0, EX), y = clamp(((80 - ll[1]) / 20) * CELL, 0, EY);
    const far = (c) => Math.hypot((c.i + 0.5) * CELL - x, (c.j + 0.5) * CELL - y);
    on = cols.reduce((a, c) => (far(c) < far(a) ? c : a));
    over = [x, y];
    retarget();
  }

  return {
    set: (v) => { R = v * CELL; if (over) retarget(); },
    destroy: bag.dispose,
    focus,
  };
}

hairline({
  name: "relief",
  means: "The world's land as pillars: those near the pointer rise, falling off with distance.",
  rules: [1, 3, 5, 9],
  range: [1.5, 3, 5],
  mount,
});
