/**
 * Card file: a rounded tray of application cards. Each card's tab sits by its
 * stage, left for saved, middle for applied, right for interviewing, so the
 * stages read as three runs without a word. At rest the one card interviewing
 * stands a little proud, with the bright edge. The card under the pointer
 * stands up and lifts; the ones in front lean forward and the ones behind lean
 * back, staggered outwards from it. The tab's dots count its place in its
 * stage. The slider is the stagger, in ms.
 */
const {
  Cam, clamp, facing, fillet, fit, hull, open, poly, proj, rad, ringAt, rrect, run, seg,
  tdone, tset, tval, tween, disposer, mk, place, pointer, reflect, register,
} = HL;

// The stages, back to front: name, tab slot, how many cards.
const STAGES = [["saved", 0, 4], ["applied", 1, 3], ["interviewing", 2, 1]];
const CARDS = STAGES.flatMap(([name, slot, n]) => Array.from({ length: n }, (_, k) => ({ name, slot, k })));
const N = CARDS.length, W = 84, H = 54, G = 13, TW = 22, TH = 7, TABS = [6, 31, 56], TK = 1.4;
const REST = -12, PROUD = -3, BACK = -24, FWD = 20, LIFT = 16, PROUD_LIFT = 6;
const X0 = -5, X1 = W + 5, Y0 = -9, Y1 = (N - 1) * G + 9, WH = 20, WR = 6, WT = 2.4;

/** A run of points ordered left to right on screen. */
const LR = (pts) => (pts[0][0] <= pts[pts.length - 1][0] ? pts : pts.slice().reverse());

/** The tray, which never moves: `far` is painted before the cards, `near` after them; each entry is [d, class]. */
function tray(P, front, outer, inner) {
  const far = [
    [poly(hull(ringAt(P, outer, 0).concat(ringAt(P, outer, WH)))), "sil"],
    [poly(ringAt(P, inner, WH)), "nf"],
    [open(ringAt(P, run(inner, (q) => !front(q)), 2.5)), "nf lo"],
  ];
  const iF = LR(ringAt(P, run(inner, front), WH)), oT = LR(ringAt(P, run(outer, front), WH)), oB = LR(ringAt(P, run(outer, front), 0));
  // a label holder on the front, as a card file has: a frame with a slot inside it
  const hx = (X0 + X1) / 2, onFront = (ring) => ring.map((q) => P(q.u, Y1, q.v));
  const near = [
    [poly([...iF, oT[oT.length - 1], ...oB.slice().reverse(), oT[0]]), "fo"],
    [open(oT), "nf lo"],
    [open(iF), "nf"],
    [open([oT[0], ...oB, oT[oT.length - 1]]), "nf sil"],
    [poly(onFront(rrect(hx - 15, 5.5, hx + 15, 14, 2.2, 5))), "nf"],
    [poly(onFront(rrect(hx - 12.5, 8, hx + 12.5, 11.5, 1.4, 5))), "nf lo"],
  ];
  return { far, near };
}

/** A card's filleted outline, upright in its own plane, its tab at the stage's slot. */
function outline(t0) {
  return fillet(
    [[0, 0], [W, 0], [W, H], [t0 + TW, H], [t0 + TW, H + TH], [t0, H + TH], [t0, H], [0, H]],
    [1, 1, 3.2, 1.8, 2.4, 2.4, 1.8, 3.2],
  );
}

/** Card i leaning th degrees (negative leans back) and lifted by `lift`: its paths, and where its four tab dots sit. */
function pose(P, i, t0, shape, th, lift) {
  const yb = i * G, s = Math.sin(rad(th)), c = Math.cos(rad(th));
  const w = (u, v) => P(u, yb + v * s, v * c + lift);
  const wb = (u, v) => P(u, yb + v * s - TK * c, v * c + TK * s + lift);
  const dots = [];
  for (let k = 0; k < 4; k++) dots.push(w(t0 + TW / 2 + (k - 1.5) * 4.2, H + TH / 2));
  return {
    back: poly(shape.map((p) => wb(p[0], p[1]))),
    face: poly(shape.map((p) => w(p[0], p[1]))),
    head: seg(w(6, H - 11), w(W - 6, H - 11)),
    rules: [H - 18, H - 25, H - 32].map((v) => seg(w(6, v), w(W - 34, v))).join(""),
    dots,
  };
}

function mount({ stage, svg, read }, value) {
  const bag = disposer();
  let stag = value;

  // Fitted to the tray with a card lifted, so nothing leaves the frame in any pose.
  const C = Cam(45, 0.5, 1.62);
  fit(C, [[X0, Y0, 0], [X1, Y1, -8], [X1, Y0, 0], [X0, Y1, 0], [X0, Y0, H + TH], [X1, Y0, H + TH + LIFT]], 200, 166);
  const P = proj(C), front = facing(C);
  const outer = rrect(X0, Y0, X1, Y1, WR, 6), inner = rrect(X0 + WT, Y0 + WT, X1 - WT, Y1 - WT, WR - WT, 6);
  const paths = tray(P, front, outer, inner);

  const g = mk("g", {}, svg);
  reflect(svg, g, P, front, outer, 0, 14);
  for (const [d, cls] of paths.far) mk("path", { d, class: cls }, g);

  const proud = N - 1;
  const restOf = (i) => (i === proud ? [PROUD, PROUD_LIFT] : [REST, 0]);
  const cards = CARDS.map((info, i) => {
    const t0 = TABS[info.slot], shape = outline(t0), grp = mk("g", {}, g);
    const back = mk("path", { class: "lo" }, grp), face = mk("path", { class: "sil" }, grp);
    const head = mk("path", { class: "nf" }, grp), rules = mk("path", { class: "nf lo" }, grp);
    // the card's place in its stage: that many dots lit on its tab, out of four
    const dots = [0, 1, 2, 3].map((k) => mk("circle", { r: 1.05, class: "dot " + (k <= info.k ? "m" : "off") }, grp));
    const [th, lift] = restOf(i);
    return { ...info, t0, shape, back, face, head, rules, dots, a: tween(th), z: tween(lift) };
  });

  for (const [d, cls] of paths.near) mk("path", { d, class: cls }, g);

  // Hit bands: oblique strips along the RESTING top edges. They never move, and nothing draws them.
  const top = (i) => P(W / 2, i * G + H * Math.sin(rad(REST)), H * Math.cos(rad(REST)));
  const c0 = top(0), c1 = top(1), d = [c1[0] - c0[0], c1[1] - c0[1]];
  const px0 = P(0, 0, 0), px1 = P(1, 0, 0), ex = [px1[0] - px0[0], px1[1] - px0[1]];
  const HALF = W / 2 + 6, det = d[0] * ex[1] - d[1] * ex[0];

  /** The card whose band holds the point, in the band's own (s, r) coordinates; -1 outside. */
  function hit([x, y]) {
    const qx = x - c0[0], qy = y - c0[1];
    const s = (qx * ex[1] - qy * ex[0]) / det, r = (d[0] * qy - d[1] * qx) / det;
    if (Math.abs(r) > HALF || s < -0.5 || s > N + 1) return -1;
    return clamp(Math.round(s), 0, N - 1);
  }

  function draw(i, th, lift) {
    const cd = cards[i], q = pose(P, i, cd.t0, cd.shape, th, lift);
    cd.back.setAttribute("d", q.back);
    cd.face.setAttribute("d", q.face);
    cd.head.setAttribute("d", q.head);
    cd.rules.setAttribute("d", q.rules);
    cd.dots.forEach((el, k) => place(el, q.dots[k]));
  }

  const B = register(stage, (_dt, now) => {
    let moving = false;
    cards.forEach((cd, i) => { draw(i, tval(cd.a, now), tval(cd.z, now)); if (!tdone(cd.a, now) || !tdone(cd.z, now)) moving = true; });
    return moving;
  });
  bag.add(B.unregister);

  /** The bright edge and lit dots: on the card chosen, or the proud one at rest. */
  function light(on) {
    cards.forEach((cd, i) => {
      cd.face.classList.toggle("hi", i === on);
      cd.head.classList.toggle("hi", i === on);
      cd.dots.forEach((el, k) => el.classList.toggle("m", k <= cd.k && i !== on));
    });
  }
  light(proud);

  let act = -1;
  const caption = (a) => (a < 0 ? "rest" : cards[a].name === "interviewing" ? "interviewing" : `${cards[a].name} ${cards[a].k + 1}`);
  /** Pulls card a (-1 puts them all back). The stagger spreads out from the card pulled, or the one let go. */
  function setActive(a) {
    if (a === act) return;
    const now = performance.now(), from = a >= 0 ? a : act;
    act = a;
    cards.forEach((cd, i) => {
      const delay = Math.abs(i - from) * stag;
      const [th, lift] = a < 0 ? restOf(i) : i < a ? [BACK, 0] : i > a ? [FWD, 0] : [0, LIFT];
      tset(cd.a, th, now, delay);
      tset(cd.z, lift, now, delay);
    });
    light(a < 0 ? proud : a);
    read.textContent = caption(a);
    B.wake();
  }

  bag.add(pointer(stage, { move: (p) => setActive(hit(p)), leave: () => setActive(-1) }));
  bag.add(() => svg.replaceChildren());

  return {
    set: (v) => { stag = v; },
    destroy: bag.dispose,
  };
}

hairline({
  name: "card-file",
  means: "Job applications filed by stage: the card under the pointer stands up, and its neighbours lean away in turn.",
  rules: [1, 2, 5, 10],
  range: [0, 40, 90],
  mount,
});
