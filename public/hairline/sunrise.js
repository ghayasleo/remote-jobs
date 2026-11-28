/**
 * Sunrise: the RemoteJobs sun, a disc cut by its two stripes into three slabs
 * (the dome, the band and the sliver), standing in a slot in a low block, the
 * horizon. The camera faces it (azimuth 0, a lower elevation), because the sun
 * is a mark and must read round, as it does in the logo. The pointer's height
 * sets the sun's: above its middle it climbs and the stripes open, the dome
 * most and the sliver least; below, it sets into the slot. At rest it is the
 * logo, the dome bright. The read-out is the hour that height makes: morning
 * on the left, evening on the right. The slider is how far it climbs.
 */
const {
  Cam, clamp, fillet, fit, hull, open, poly, prism, proj, facing, rings, run,
  spring, stepS, mk, solid, put, pointer, register, disposer,
} = HL;

const R = 40, T = 5, HZ = 18, BW = 50, BD = 12, G = 2.6, SINK = 16, B = 1.3;
const ZC = HZ - 2 + R; // at rest the sun's foot is just inside the slot
// The stripes' edges as heights over the centre, in radii (lib/brand-mark.ts: 0.6–0.67 and 0.76–0.86 of the diameter).
const [C1, C2, C3, C4] = [-0.2, -0.34, -0.52, -0.72].map((c) => c * R);
const SHARE = [1, 0.58, 0.24]; // of the climb, per slab: the stripes open as the sun rises
const MID = [ZC + 0.4 * R, ZC - 0.43 * R, ZC - 0.86 * R]; // each slab's middle at rest

const arc = (a0, a1, n) =>
  Array.from({ length: n + 1 }, (_, i) => { const a = a0 + ((a1 - a0) * i) / n; return [R * Math.cos(a), R * Math.sin(a)]; });
const as = (z) => Math.asin(z / R);

/** A slab's outline in the disc's plane (x across, z up), anticlockwise, its corners rounded, with outward normals. */
function outline(points, corners) {
  const pts = fillet(points, points.map((_, i) => (corners.includes(i) ? 2.2 : 0)), 4).filter(
    (p, i, all) => i === 0 || Math.hypot(p[0] - all[i - 1][0], p[1] - all[i - 1][1]) > 1e-6,
  );
  const n = pts.length;
  return pts.map((p, i) => {
    const a = pts[(i - 1 + n) % n], b = pts[(i + 1) % n], tx = b[0] - a[0], tz = b[1] - a[1], l = Math.hypot(tx, tz) || 1;
    return { u: p[0], v: p[1], nu: tz / l, nv: -tx / l };
  });
}

// The dome over the first stripe, the band between the stripes, the sliver under the second.
const dome = arc(as(C1), Math.PI - as(C1), 28);
const band = [...arc(as(C3), as(C2), 3), ...arc(Math.PI - as(C2), Math.PI - as(C3), 3)];
const sliver = arc(Math.PI - as(C4), 2 * Math.PI + as(C4), 14);
const SLABS = [
  outline(dome, [0, dome.length - 1]),
  outline(band, [0, 3, 4, 7]),
  outline(sliver, [0, sliver.length - 1]),
];

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let lift = value;

  const C = Cam(0, 0.34, 2.0);
  fit(C, [[-BW, -BD, 0], [BW, BD, 0], [-BW, -BD, HZ], [BW, -BD, HZ], [-R, 0, ZC], [R, 0, ZC], [0, 0, ZC + R + 24]], 200, 166);
  const P = proj(C), front = facing(C);
  const g = mk("g", {}, svg);

  /** Half the horizon: the block behind the slot or in front of it. */
  const block = (y0, y1) => {
    const [ring, inner] = rings(-BW, y0, BW, y1, 6, 1.4);
    put(solid(g), prism(P, front, ring, inner, 0, HZ));
  };

  // Back to front: the block behind the slot, the sun in it, the block in front, which hides what has set.
  block(-BD, -G);
  const slabs = SLABS.map((ring) => ({ ring, inner: ring.map((s) => ({ ...s, u: s.u - s.nu * B, v: s.v - s.nv * B })), el: solid(g), sp: spring(0), drawn: NaN }));
  block(G, BD);

  /** A slab raised by h: the hull of its two faces, and a crease inside the front face where its rim shows. */
  function draw(s) {
    const h = s.sp.x;
    if (h === s.drawn) return;
    s.drawn = h;
    const at = (y) => (p) => P(p.u, y, ZC + h + p.v);
    put(s.el, {
      sil: poly(hull([...s.ring.map(at(-T / 2)), ...s.ring.map(at(T / 2))])),
      crease: open(run(s.inner, (p) => p.nv > 0.05).map(at(T / 2))),
    });
  }

  const B2 = register(stage, (dt) => {
    let moving = false;
    for (const s of slabs) { if (stepS(s.sp, dt)) moving = true; draw(s); }
    return moving;
  });
  bag.add(B2.unregister);

  /** The bright edge: on the slab nearest the pointer's height in its target pose, of those above the horizon; the dome at rest. */
  const light = (on) => slabs.forEach((s, k) => s.el.sil.classList.toggle("hi", k === on));
  light(0);

  // The pointer is read against the sun at rest, on screen, which never moves (rule 01).
  const cx = P(0, 0, ZC)[0], syH = P(0, 0, HZ)[1], syT = P(0, 0, ZC + R)[1];
  let L = null;
  const hour = (l, left) => {
    const m = Math.round(((l + 1) / 2) * 36) * 10, t = left ? 360 + m : 1080 - m;
    return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };

  function retarget() {
    slabs.forEach((s, k) => { s.sp.t = L === null ? 0 : L >= 0 ? L * lift * SHARE[k] : L * SINK; });
    B2.wake();
  }

  bag.add(pointer(stage, {
    move: ([sx, sy]) => {
      const u = (syH - sy) / (syH - syT);
      L = clamp((u - 0.55) * 2.2, -1, 1);
      const z = HZ + u * (ZC + R - HZ);
      read.textContent = hour(L, sx < cx);
      retarget();
      const near = slabs.map((sl, k) => (MID[k] + sl.sp.t > HZ ? Math.abs(MID[k] + sl.sp.t - z) : Infinity));
      light(near.indexOf(Math.min(...near)));
    },
    leave: () => { L = null; light(0); read.textContent = "rest"; retarget(); },
  }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { lift = v; if (L !== null) retarget(); },
    destroy: bag.dispose,
  };
}

hairline({
  name: "sunrise",
  means: "The RemoteJobs sun in its slot on the horizon: it climbs toward the pointer, its stripes opening, and sets below it.",
  rules: [1, 3, 5, 9],
  range: [10, 17, 24],
  mount,
});
