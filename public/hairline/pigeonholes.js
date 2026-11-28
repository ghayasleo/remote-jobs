/**
 * Pigeonholes: a mail rack of six holes, one per region the site filters by,
 * west to east in columns and north over south in rows: US & Canada over Latin
 * America, Europe over the Middle East & Africa, Asia Pacific over Anywhere.
 * Each hole holds a stack of envelopes, the top one's flap showing. The hole under the pointer
 * slides its stack out in a cascade, the bottom envelope furthest; its
 * neighbours come out a little, staggered outwards from it. At rest the
 * tallest stack's top envelope stands proud, with the bright edge. The slider
 * is how far the envelopes come out.
 */
const {
  Cam, fit, proj, facing, rings, prism, open, tween, tset, tval, tdone,
  mk, solid, put, pointer, register, disposer,
} = HL;

const T = 2.4, CW = 34, CH = 24, D = 32, NC = 3, NR = 2, OH = 1.6;
const W = NC * CW + (NC + 1) * T, H = NR * CH + (NR + 1) * T;
const EW = 28, ED = 22, ET = 1.7, STEP = 45, PROUD = 5;
// The holes in paint order, the bottom row first: name, column, row, envelopes.
const HOLES = [
  ["latin america", 0, 0, 2], ["middle east & africa", 1, 0, 1], ["anywhere", 2, 0, 5],
  ["us & canada", 0, 1, 6], ["europe", 1, 1, 4], ["asia pacific", 2, 1, 2],
];
const colX = (c) => T + c * (CW + T), rowZ = (r) => T + r * (CH + T);

/** The share of the slide a hole takes at grid distance d from the one chosen: 1 → .3 → .14 → .06, its floor. */
const share = (d) => (d === 0 ? 1 : d <= 1 ? 0.3 : d < 2 ? 0.14 : 0.06);

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let out = value;

  const C = Cam(45, 0.5, 2.15);
  fit(C, [[-OH, -OH, 0], [W + OH, -OH, 0], [-OH, D + 19, 0], [W + OH, D + 19, 0], [-OH, -OH, H], [W + OH, -OH, H], [W + OH, D + OH, H]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);

  /** One plate of the rack, which never moves. Thin walls take a small round and a shallow crease. */
  const plate = (x0, y0, x1, y1, z0, z1, r = 1, b = 0.6) => {
    const [ring, inner] = rings(x0, y0, x1, y1, r, b);
    put(solid(g), prism(P, front, ring, inner, z0, z1));
  };

  // Back to front: the back and the base, the far wall, then each row's holes west to east, each
  // followed by the divider on its near side; the shelf between rows; the near wall; the top.
  plate(T, 0, W - T, T, T, H - T);
  plate(-OH, -OH, W + OH, D + OH, 0, T, 2.6, 1.1);
  plate(0, 0, T, D, T, H - T);

  const holes = HOLES.map(([name, c, r, n], i) => ({ name, c, r, n, i, env: [] }));
  for (const h of holes) {
    if (h.c === 0 && h.r === 1) plate(T, T, W - T, D, T + CH, 2 * T + CH);
    for (let k = 0; k < h.n; k++) {
      // a little out of true, as a stack really is: never two alike, never a column
      const jx = (((k * 5 + h.c * 3 + h.r) % 5) - 2) * 0.55, jit = ((k * 7 + h.c + h.r * 2) % 4) * 0.8;
      const proud = h.name === "us & canada" && k === h.n - 1 ? PROUD : 0;
      const s = solid(g), flap = k === h.n - 1 ? mk("path", { class: "nf lo" }, s.g) : null;
      h.env.push({ k, s, flap, x0: colX(h.c) + (CW - EW) / 2 + jx, z0: rowZ(h.r) + k * ET, jit, rest: jit + proud, tw: tween(jit + proud), drawn: NaN });
    }
    if (h.c < NC - 1) plate(colX(h.c) + CW, T, colX(h.c) + CW + T, D, rowZ(h.r), rowZ(h.r) + CH);
  }
  plate(W - T, 0, W, D, T, H - T);
  plate(-OH, -OH, W + OH, D + OH, H - T, H, 2.6, 1.1);

  const top = holes.find((h) => h.name === "us & canada");
  const proudEnv = top.env[top.n - 1];

  /** An envelope slid out by s: its plate and, on the top one, the flap's V, its edge on the open side. */
  function drawEnv(e, s) {
    if (s === e.drawn) return;
    e.drawn = s;
    const x0 = e.x0, y0 = D - 3 - ED + s, z1 = e.z0 + ET;
    const [ring, inner] = rings(x0, y0, x0 + EW, y0 + ED, 2.2, 0.8);
    put(e.s, prism(P, front, ring, inner, e.z0, z1));
    const y1 = y0 + ED - 1.6;
    if (e.flap) e.flap.setAttribute("d", open([P(x0 + 1.6, y1, z1), P(x0 + EW / 2, y1 - ED * 0.55, z1), P(x0 + EW - 1.6, y1, z1)]));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    for (const h of holes) for (const e of h.env) { drawEnv(e, tval(e.tw, now)); if (!tdone(e.tw, now)) moving = true; }
    return moving;
  });
  bag.add(B.unregister);

  /** The bright edge: on every envelope of the hole chosen, or on the proud one at rest. */
  function light(on) {
    for (const h of holes) for (const e of h.env) e.s.sil.classList.toggle("hi", on < 0 ? e === proudEnv : h.i === on);
  }
  light(-1);

  // Each hole's opening at rest, on screen. The rack never moves, so the pointer is matched to these (rule 01).
  const mouths = holes.map((h) => P(colX(h.c) + CW / 2, D, rowZ(h.r) + CH / 2));
  /** The hole whose opening is nearest the pointer, within reach of it; -1 off the rack. */
  function hit([sx, sy]) {
    let best = -1, bd = 40 * 40;
    mouths.forEach((m, i) => {
      const d = (m[0] - sx) ** 2 + (m[1] - sy) ** 2;
      if (d < bd) { bd = d; best = i; }
    });
    return best;
  }

  let act = -1, last = -1;
  /** Slides hole a's stack out (-1 puts them all back), spreading out from it, or from the one let go. */
  function setActive(a, force = false) {
    if (a === act && !force) return;
    const now = performance.now(), from = a >= 0 ? a : last;
    act = a;
    if (a >= 0) last = a;
    for (const h of holes) {
      const d = from < 0 ? 0 : Math.hypot(h.c - holes[from].c, h.r - holes[from].r);
      for (const e of h.env) {
        const fan = 1 - (e.k / h.n) * 0.75;
        tset(e.tw, a < 0 ? e.rest : e.jit + share(d) * out * fan, now, d * STEP + e.k * 18);
      }
    }
    light(a);
    read.textContent = a < 0 ? "rest" : holes[a].name;
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { out = v; if (act >= 0) setActive(act, true); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "pigeonholes",
  means: "Roles sorted by region, as envelopes in a mail rack: the hole under the pointer slides its stack out, its neighbours a little.",
  rules: [1, 2, 3, 5],
  range: [8, 13, 18],
  mount,
});
