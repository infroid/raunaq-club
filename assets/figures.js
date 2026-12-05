/* Raunak Club — moving pictures of every exercise and game, drawn as animated SVG stick figures.

   FIG("sitToStand") returns an <svg> string that loops the move, like a GIF, but sharp on any
   screen and tiny to download. FIG.still("sitToStand") returns the first frame only (for print).
   Canvas is 200 x 132, floor at y = 121. Each picture is a list of poses; the figure moves
   smoothly from one pose to the next and back.

   A pose: { view: "side" | "front", hip, neck, a1: [elbow, hand], a2, l1: [knee, ankle], l2,
             head (offset from neck), foot1, foot2 (toe points, side view) }.
   Limb 1 is the near side (solid); limb 2 the far side (faded, side view only). */

const FIG = (() => {
  const INK = "var(--ink, #12302f)", PROP = "#6f8884", HOT = "var(--rani, #c2185b)", SUN = "#f2b100", LEAF = "#2e7d4f", SKY = "#2f6fb0";
  const R = (n) => Math.round(n * 10) / 10;

  /* ---------- Poses ---------- */
  const standS = (x, o = {}) => ({ view: "side", hip: [x, 76], neck: [x, 44], a1: [[x + 3, 60], [x + 5, 76]], a2: [[x - 2, 60], [x - 1, 76]], l1: [[x + 1, 98], [x, 118]], l2: [[x - 1, 98], [x - 5, 118]], ...o });
  const sitS = (x, o = {}) => ({ view: "side", hip: [x, 88], neck: [x - 1, 56], a1: [[x + 5, 72], [x + 16, 84]], a2: [[x + 3, 72], [x + 14, 85]], l1: [[x + 24, 88], [x + 25, 118]], l2: [[x + 22, 89], [x + 21, 118]], ...o });
  const standF = (x, o = {}) => ({ view: "front", hip: [x, 76], neck: [x, 44], a1: [[x - 13, 58], [x - 15, 74]], a2: [[x + 13, 58], [x + 15, 74]], l1: [[x - 5, 98], [x - 7, 118]], l2: [[x + 5, 98], [x + 7, 118]], ...o });
  const sitF = (x, o = {}) => ({ view: "front", hip: [x, 86], neck: [x, 54], a1: [[x - 13, 68], [x - 10, 84]], a2: [[x + 13, 68], [x + 10, 84]], l1: [[x - 9, 91], [x - 10, 118]], l2: [[x + 9, 91], [x + 10, 118]], ...o });
  const shift = (p, dx, dy = 0) => {
    const m = (pt) => [pt[0] + dx, pt[1] + dy];
    const q = { ...p, hip: m(p.hip), neck: m(p.neck), a1: p.a1.map(m), a2: p.a2.map(m), l1: p.l1.map(m), l2: p.l2.map(m) };
    if (p.foot1) q.foot1 = m(p.foot1);
    if (p.foot2) q.foot2 = m(p.foot2);
    return q;
  };
  // Hands meeting at the chest (arms crossed), side view.
  const crossS = (neck) => ({ a1: [[neck[0] + 8, neck[1] + 18], [neck[0] - 1, neck[1] + 12]], a2: [[neck[0] + 6, neck[1] + 19], [neck[0] + 8, neck[1] + 12]] });
  const armsUpF = (x, y) => ({ a1: [[x - 16, y + 8], [x - 8, y - 10]], a2: [[x + 16, y + 8], [x + 8, y - 10]] });

  /* A pose becomes a fixed list of shapes, so two poses of the same view can be animated. */
  function shapes(p, col) {
    if (typeof col !== "string") col = INK; // also called from map(), which passes an index
    const side = p.view !== "front";
    const far = side ? 0.4 : 1;
    const sh = [p.neck[0], p.neck[1] + 3];
    const ho = p.head || (side ? [3, -11] : [0, -11]);
    const out = [];
    const poly = (from, seg, op) => out.push({ t: "polyline", a: { points: `${R(from[0])},${R(from[1])} ${R(seg[0][0])},${R(seg[0][1])} ${R(seg[1][0])},${R(seg[1][1])}` }, s: `fill="none" stroke="${col}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" opacity="${op}"` });
    const ln = (a, b, op = 1) => out.push({ t: "line", a: { x1: R(a[0]), y1: R(a[1]), x2: R(b[0]), y2: R(b[1]) }, s: `stroke="${col}" stroke-width="5" stroke-linecap="round" opacity="${op}"` });
    poly(p.hip, p.l2, far);
    poly(sh, p.a2, far);
    if (side) ln(p.l2[1], p.foot2 || [p.l2[1][0] + 8, p.l2[1][1] + 1], far);
    else ln(p.l2[1], [p.l2[1][0] + 5, p.l2[1][1] + 1]);
    ln(p.neck, p.hip);
    poly(p.hip, p.l1, 1);
    poly(sh, p.a1, 1);
    if (side) ln(p.l1[1], p.foot1 || [p.l1[1][0] + 8, p.l1[1][1] + 1]);
    else ln(p.l1[1], [p.l1[1][0] - 5, p.l1[1][1] + 1]);
    out.push({ t: "circle", a: { cx: R(p.neck[0] + ho[0]), cy: R(p.neck[1] + ho[1]) }, s: `r="8.5" fill="${col}"` });
    return out;
  }

  /* Smooth loop through the keyframes and back to the start. */
  function animTag(attr, vals, dur) {
    const n = vals.length;
    const kt = vals.map((_, i) => R(i / (n - 1))).join(";");
    const ks = Array(n - 1).fill(".42 0 .58 1").join(";");
    return `<animate attributeName="${attr}" values="${vals.join(";")}" keyTimes="${kt}" calcMode="spline" keySplines="${ks}" dur="${dur}s" repeatCount="indefinite"/>`;
  }
  const loop = (arr) => (arr.length > 2 ? [...arr, arr[0]] : arr.length === 2 ? [arr[0], arr[1], arr[0]] : arr);

  function draw(list, dur) {
    // list: array of shape lists (one per keyframe), all the same structure
    const frames = loop(list);
    return frames[0].map((sh, i) => {
      const attrs = Object.keys(sh.a).map((k) => `${k}="${sh.a[k]}"`).join(" ");
      const anims = frames.length > 1 ? Object.keys(sh.a).filter((k) => frames.some((f) => f[i].a[k] !== sh.a[k]))
        .map((k) => animTag(k, frames.map((f) => f[i].a[k]), dur)).join("") : "";
      return anims ? `<${sh.t} ${attrs} ${sh.s}>${anims}</${sh.t}>` : `<${sh.t} ${attrs} ${sh.s}/>`;
    }).join("");
  }

  /* ---------- Props ---------- */
  const line = (a, b, c = PROP, w = 4, extra = "") => `<line x1="${a[0]}" y1="${a[1]}" x2="${b[0]}" y2="${b[1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}/>`;
  const chair = (x, dir = 1) => line([x, 58], [x, 120]) + line([x, 94], [x + 26 * dir, 94]) + line([x + 25 * dir, 94], [x + 25 * dir, 120]);
  const chairF = (x) => `<rect x="${x - 17}" y="56" width="34" height="37" rx="4" fill="none" stroke="${PROP}" stroke-width="4"/>` + line([x - 19, 94], [x + 19, 94]) + line([x - 17, 94], [x - 17, 120]) + line([x + 17, 94], [x + 17, 120]);
  const rail = (x1, x2, y = 64) => line([x1, y], [x2, y]) + line([x1 + 3, y], [x1 + 3, 120], PROP, 3) + line([x2 - 3, y], [x2 - 3, 120], PROP, 3);
  const wall = (x) => line([x, 8], [x, 120], PROP, 6);
  const table = (x1, x2, y = 84) => line([x1, y], [x2, y], PROP, 5) + line([x1 + 4, y], [x1 + 4, 120]) + line([x2 - 4, y], [x2 - 4, 120]);
  const step = (x, w = 50) => `<rect x="${x}" y="107" width="${w}" height="14" fill="none" stroke="${PROP}" stroke-width="4"/>`;
  const bucket = (x, y = 102) => `<path d="M${x - 10} ${y}h20l-3 18h-14z" fill="none" stroke="${PROP}" stroke-width="4" stroke-linejoin="round"/>`;
  const cone = (x) => `<path d="M${x} 100l7 20h-14z" fill="${PROP}"/>`;
  const tape = (x1, x2, y = 126) => line([x1, y], [x2, y], HOT, 3, 'stroke-dasharray="7 5"');
  const plate = (x, c, y = 123) => `<ellipse cx="${x}" cy="${y}" rx="13" ry="4" fill="${c}"/>`;
  const ring = (x) => `<ellipse cx="${x}" cy="121" rx="38" ry="6" fill="none" stroke="${HOT}" stroke-width="2.5" stroke-dasharray="5 4"/>`;
  const note = (x, y, d = 0) => `<text x="${x}" y="${y}" font-size="20" fill="${HOT}">♪<animate attributeName="y" values="${y};${y - 8};${y}" dur="1.6s" begin="${d}s" repeatCount="indefinite"/></text>`;
  const word = (x, y, t, c = HOT, size = 14) => `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${c}" font-family="sans-serif">${t}</text>`;
  const pulse = (x, y, t, dur = 2.4, c = HOT) => `<text x="${x}" y="${y}" font-size="14" font-weight="700" fill="${c}" font-family="sans-serif" opacity="0">${t}<animate attributeName="opacity" values="0;1;0" dur="${dur}s" repeatCount="indefinite"/></text>`;
  const arrow = (a, b, c = HOT) => {
    const ang = Math.atan2(b[1] - a[1], b[0] - a[0]), h = 7;
    const p1 = [R(b[0] - h * Math.cos(ang - 0.5)), R(b[1] - h * Math.sin(ang - 0.5))];
    const p2 = [R(b[0] - h * Math.cos(ang + 0.5)), R(b[1] - h * Math.sin(ang + 0.5))];
    return line(a, b, c, 3) + line(b, p1, c, 3) + line(b, p2, c, 3);
  };
  const cups = (x, y, rows = 3) => { // a pyramid of cups, base centred on x, sitting on y
    let s = "";
    for (let r = 0; r < rows; r++) for (let i = 0; i < rows - r; i++) {
      const cx = x - ((rows - r - 1) * 7) + i * 14, cy = y - r * 12;
      s += `<path d="M${cx - 5} ${cy - 11}h10l-2 11h-6z" fill="${r % 2 ? SUN : SKY}"/>`;
    }
    return s;
  };
  // A small thing that moves along with the keyframes: positions given per keyframe.
  const mover = (pts, dur, kind = "ball", c = HOT, size = 7) => {
    const f = loop(pts);
    const xs = f.map((p) => p[0]), ys = f.map((p) => p[1]);
    if (kind === "box") return `<rect x="${xs[0] - size}" y="${ys[0] - size}" width="${size * 2}" height="${size * 2}" rx="2" fill="${c}">${animTag("x", xs.map((v) => v - size), dur)}${animTag("y", ys.map((v) => v - size), dur)}</rect>`;
    if (kind === "bottle") return `<rect x="${xs[0] - 4}" y="${ys[0] - 10}" width="8" height="17" rx="3" fill="${c}">${animTag("x", xs.map((v) => v - 4), dur)}${animTag("y", ys.map((v) => v - 10), dur)}</rect>`;
    return `<circle cx="${xs[0]}" cy="${ys[0]}" r="${size}" fill="${c}">${animTag("cx", xs, dur)}${animTag("cy", ys, dur)}</circle>`;
  };
  // A line held between two moving points (a band, a tray, a dupatta).
  const held = (aPts, bPts, dur, c = HOT, w = 3, extra = "") => {
    const A = loop(aPts), B = loop(bPts);
    return `<line x1="${A[0][0]}" y1="${A[0][1]}" x2="${B[0][0]}" y2="${B[0][1]}" stroke="${c}" stroke-width="${w}" stroke-linecap="round" ${extra}>${animTag("x1", A.map((p) => p[0]), dur)}${animTag("y1", A.map((p) => p[1]), dur)}${animTag("x2", B.map((p) => p[0]), dur)}${animTag("y2", B.map((p) => p[1]), dur)}</line>`;
  };
  const hand = (poses, arm = "a1") => poses.map((p) => p[arm][1]);
  const flip = (svg) => `<g transform="translate(200,0) scale(-1,1)">${svg}</g>`;
  // Another person in the picture: any poses, colour, place and size.
  const figAt = (poses, dur, o = {}) => {
    const g = draw(poses.map((q) => shapes(q, o.col || INK)), dur);
    return `<g transform="translate(${o.x || 0} ${o.y || 0}) scale(${o.s || 1})">${o.flip ? flip(g) : g}</g>`;
  };
  // A smaller person standing on the same floor, centred on X (poses drawn at x = 100).
  const mini = (poses, X, dur, o = {}) => { const s = o.s || 0.55; return figAt(poses, dur, { ...o, s, x: X - 100 * s, y: 118 * (1 - s) }); };
  // Words that take turns: each shows for its share of the loop.
  const seq = (x, y, items, dur, c = HOT, size = 14) => items.map((t, i) => {
    const n = items.length, a = R(i / n), b = R((i + 1) / n);
    const vals = i === 0 ? "1;0;0" : "0;1;0;0", kt = i === 0 ? `0;${b};1` : `0;${a};${b};1`;
    return `<text x="${x}" y="${y}" font-size="${size}" font-weight="700" fill="${c}" font-family="sans-serif" opacity="${i === 0 ? 1 : 0}">${t}<animate attributeName="opacity" values="${vals}" keyTimes="${kt}" calcMode="discrete" dur="${dur}s" repeatCount="indefinite"/></text>`;
  }).join("");
  const bubble = (x, y, t, c = SKY) => `<g><rect x="${x}" y="${y}" width="${t.length * 7.4 + 14}" height="22" rx="9" fill="#fff" stroke="${c}" stroke-width="2"/><text x="${x + 7}" y="${y + 16}" font-size="13" font-weight="700" fill="${c}" font-family="sans-serif">${t}</text></g>`;
  const tag = (x, y, t, c = SKY) => `<text x="${x}" y="${y}" font-size="10" font-weight="700" fill="${c}" font-family="sans-serif" text-anchor="middle">${t}</text>`;
  const breath = (x, y, dur = 5) => `<circle cx="${x}" cy="${y}" r="6" fill="none" stroke="${SKY}" stroke-width="3">${animTag("r", [6, 16, 6], dur)}${animTag("opacity", [0.3, 1, 0.3], dur)}</circle>`;

  /* ---------- The pictures ---------- */
  // fig(label, poses, before, after, dur): props drawn before (behind) and after (in front of) the figure.
  const P = (label, poses, before = "", after = "", dur = 2.4) => ({ label, poses, before, after, dur });
  const per = (poses, fn) => fn(poses);

  const sitPose = (x) => sitS(x, crossS([x - 1, 56]));
  const leanPose = { view: "side", hip: [90, 82], neck: [104, 52], head: [5, -10], ...crossS([104, 52]), l1: [[110, 92], [107, 118]], l2: [[108, 93], [103, 118]] };
  const standUp = standS(104, { ...crossS([104, 44]), l1: [[106, 97], [107, 118]], l2: [[104, 97], [103, 118]] });
  const sitHands = sitS(82, { a1: [[90, 74], [98, 86]], a2: [[88, 75], [96, 87]] });
  const leanHands = { view: "side", hip: [90, 82], neck: [104, 54], head: [5, -10], a1: [[106, 72], [110, 88]], a2: [[104, 73], [107, 89]], l1: [[110, 92], [107, 118]], l2: [[108, 93], [103, 118]] };
  const standHands = standS(104, { a1: [[107, 62], [108, 80]], a2: [[103, 62], [104, 80]], l1: [[106, 97], [107, 118]], l2: [[104, 97], [103, 118]] });

  const walk = (x, o = {}) => [
    standS(x, { l1: [[104 - 96 + x, 98], [110 - 96 + x, 118]], l2: [[x - 4, 98], [x - 12, 118]], a1: [[x - 2, 60], [x - 6, 74]], a2: [[x + 4, 60], [x + 9, 74]], ...o }),
    standS(x, { l1: [[x - 3, 98], [x - 11, 118]], l2: [[x + 5, 98], [x + 11, 118]], a1: [[x + 4, 60], [x + 9, 74]], a2: [[x - 2, 60], [x - 6, 74]], ...o }),
  ];
  const marchS = (x) => [
    standS(x, { l1: [[x + 13, 88], [x + 8, 106]], foot1: [x + 16, 108], a1: [[x - 6, 60], [x - 10, 72]], a2: [[x + 8, 58], [x + 18, 52]] }),
    standS(x, { l2: [[x + 12, 89], [x + 7, 107]], foot2: [x + 15, 109], a2: [[x - 6, 60], [x - 10, 72]], a1: [[x + 8, 58], [x + 18, 52]] }),
  ];
  const seatedMarch = [
    sitS(82, { l1: [[104, 77], [107, 104]], foot1: [115, 106], a1: [[86, 72], [90, 88]] }),
    sitS(82, { l2: [[102, 78], [105, 105]], foot2: [113, 107], a1: [[86, 72], [90, 88]] }),
  ];

  const ART = {
    /* Legs */
    sitToStand: P("Standing up from a chair, arms crossed, and sitting down slowly", [sitPose(82), leanPose, standUp, leanPose], chair(70), "", 4),
    sitToStandHands: P("Standing up from a chair, hands on the thighs", [sitHands, leanHands, standHands, leanHands], chair(70), "", 4),
    heelRaise: P("Rising onto the toes, holding a chair", [
      standS(98, { a1: [[108, 54], [123, 60]], a2: [[106, 56], [123, 63]], hip: [98, 76], neck: [98, 44] }),
      { view: "side", hip: [98, 69], neck: [98, 37], a1: [[108, 52], [123, 60]], a2: [[106, 54], [123, 63]], l1: [[99, 92], [98, 112]], foot1: [106, 119], l2: [[97, 92], [94, 112]], foot2: [102, 119] },
    ], chair(124), arrow([74, 112], [74, 92])),
    miniSquat: P("Small knee bend, holding a chair", [
      standS(96, { a1: [[108, 56], [125, 62]], a2: [[106, 58], [125, 65]] }),
      { view: "side", hip: [90, 84], neck: [100, 53], head: [4, -11], a1: [[110, 62], [125, 62]], a2: [[108, 64], [125, 65]], l1: [[106, 98], [98, 118]], l2: [[103, 99], [93, 118]] },
    ], chair(126)),
    stepUp: P("Stepping up onto a low step, holding a rail", [
      standS(92, { a1: [[104, 56], [121, 62]], a2: [[90, 60], [89, 76]] }),
      { view: "side", hip: [104, 66], neck: [106, 34], a1: [[114, 48], [124, 62]], a2: [[104, 52], [103, 68]], l1: [[116, 86], [116, 104]], l2: [[104, 88], [110, 104]] },
    ], step(100, 56) + rail(118, 170, 62), "", 3),
    kneeExt: P("Seated, straightening one knee", [sitS(78), sitS(78, { l1: [[102, 88], [128, 86]], foot1: [131, 78] })], chair(68)),
    seatedMarch: P("Seated, marching the knees up in turn", seatedMarch, chair(72), "", 1.6),
    seatedHeel: P("Seated, lifting the heels", [sitS(82), sitS(82, { l1: [[106, 85], [107, 110]], foot1: [115, 119], l2: [[104, 86], [103, 110]], foot2: [111, 119] })], chair(72), "", 1.6),
    footCircle: P("Seated, drawing circles in the air with one foot", [
      sitS(78, { l1: [[102, 88], [126, 84]], foot1: [130, 77] }), sitS(78, { l1: [[102, 88], [128, 92]], foot1: [134, 87] }),
      sitS(78, { l1: [[102, 88], [126, 100]], foot1: [130, 95] }), sitS(78, { l1: [[102, 88], [122, 92]], foot1: [127, 85] }),
    ], chair(68), `<circle cx="130" cy="88" r="13" fill="none" stroke="${HOT}" stroke-width="2.5" stroke-dasharray="5 4"/>`, 3),
    stairs: P("Climbing a stair with a hand on the rail", [
      standS(70, { a1: [[80, 54], [92, 58]] }),
      { view: "side", hip: [96, 64], neck: [100, 32], a1: [[108, 44], [118, 46]], a2: [[98, 48], [96, 64]], l1: [[108, 82], [108, 102]], l2: [[94, 86], [100, 104]] },
    ], `<path d="M60 121h40v-14h30v-14h30v-14h26" fill="none" stroke="${PROP}" stroke-width="4"/>` + line([70, 46], [186, 20], PROP, 4), "", 3),
    slowSit: P("Sitting down slowly, taking three counts", [standUp, leanPose, sitPose(82)], chair(70), pulse(140, 40, "1… 2… 3…", 4), 4),

    /* Balance */
    oneLeg: P("Standing on one leg, one hand near the chair", [
      standS(98, { a1: [[108, 58], [123, 61]] }),
      standS(98, { l1: [[110, 92], [104, 108]], foot1: [112, 111], a1: [[108, 58], [123, 61]] }),
    ], chair(124), "", 3.2),
    twoHandHold: P("Standing with feet together, both hands on a chair", [
      standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]], l1: [[98, 98], [98, 118]], l2: [[102, 98], [102, 118]] }),
      standF(102, { a1: [[92, 62], [88, 68]], a2: [[112, 62], [112, 68]], l1: [[100, 98], [98, 118]], l2: [[104, 98], [102, 118]] }),
    ], rail(80, 120, 68), "", 3),
    tandemHold: P("Standing heel to toe, fingertips on a chair", [
      standS(100, { a1: [[110, 58], [127, 61]], a2: [[108, 60], [127, 64]], l1: [[103, 98], [106, 118]], l2: [[98, 98], [95, 118]] }),
      standS(101, { a1: [[111, 58], [127, 61]], a2: [[109, 60], [127, 64]], l1: [[104, 98], [106, 118]], l2: [[99, 98], [95, 118]] }),
    ], chair(128) + tape(70, 130), "", 3),
    tandemWalk: P("Walking heel to toe along a line", [
      standS(96, { a1: [[106, 58], [118, 64]], a2: [[86, 58], [76, 64]], l1: [[99, 98], [103, 118]], l2: [[94, 98], [90, 118]] }),
      standS(104, { a1: [[114, 58], [126, 64]], a2: [[94, 58], [84, 64]], l2: [[107, 98], [111, 118]], l1: [[102, 98], [98, 118]] }),
    ], rail(40, 160, 70) + tape(36, 166), "", 2.4),
    sideStep: P("Stepping sideways, toes forward", [
      standF(92, { l1: [[88, 98], [86, 118]], l2: [[96, 98], [98, 118]] }),
      standF(100, { l1: [[90, 98], [82, 118]], l2: [[110, 98], [116, 118]] }),
      standF(108, { l1: [[104, 98], [102, 118]], l2: [[112, 98], [114, 118]] }),
    ], "", arrow([130, 104], [152, 104]), 3),
    sideStepChair: P("Side steps along a row of chairs", [
      standF(88, { l1: [[84, 98], [82, 118]], l2: [[92, 98], [94, 118]], a1: [[76, 58], [80, 68]], a2: [[100, 58], [98, 68]] }),
      standF(98, { l1: [[90, 98], [84, 118]], l2: [[106, 98], [114, 118]], a1: [[86, 58], [90, 68]], a2: [[110, 58], [108, 68]] }),
      standF(108, { l1: [[104, 98], [102, 118]], l2: [[112, 98], [114, 118]], a1: [[96, 58], [100, 68]], a2: [[120, 58], [118, 68]] }),
    ], rail(60, 140, 70), arrow([146, 108], [166, 108]), 3),
    backStep: P("Small steps backwards beside the chairs", [
      standS(110, { a2: [[106, 60], [96, 66]] }),
      standS(96, { a2: [[92, 60], [82, 66]], l2: [[92, 98], [86, 118]], l1: [[98, 98], [100, 118]] }),
    ], rail(50, 150, 66), arrow([80, 104], [60, 104]), 2.6),
    clockStand: P("Standing on one leg, tapping the other foot around a clock", [
      standF(100, { a1: [[84, 58], [66, 62]], l2: [[106, 98], [112, 118]] }),
      standF(100, { a1: [[84, 58], [66, 62]], l2: [[112, 96], [130, 112]] }),
      standF(100, { a1: [[84, 58], [66, 62]], l2: [[108, 96], [118, 106]] }),
    ], chair(64, -1) + ring(104), "", 3),
    clockSeat: P("Seated, tapping one foot around a clock", [
      sitF(96, { l2: [[106, 91], [110, 118]] }), sitF(96, { l2: [[108, 91], [132, 114]] }), sitF(96, { l2: [[108, 91], [124, 106]] }),
    ], chairF(96) + ring(104), "", 3),
    taiChiStand: P("Standing wide, arms floating slowly side to side", [
      { view: "front", hip: [100, 80], neck: [100, 48], a1: [[82, 62], [92, 50]], a2: [[118, 66], [108, 78]], l1: [[86, 100], [80, 118]], l2: [[114, 100], [120, 118]] },
      { view: "front", hip: [104, 80], neck: [104, 48], a1: [[86, 66], [96, 78]], a2: [[122, 62], [112, 50]], l1: [[90, 100], [80, 118]], l2: [[118, 100], [120, 118]] },
    ], "", "", 4.5),
    taiChiSeat: P("Seated, arms floating slowly side to side", [
      sitF(100, { a1: [[82, 70], [92, 58]], a2: [[118, 74], [108, 86]] }), sitF(100, { a1: [[82, 74], [92, 86]], a2: [[118, 70], [108, 58]] }),
    ], chairF(100), "", 4.5),
    statue: P("Freeze like a statue on one leg", [
      standF(100, { a1: [[86, 52], [74, 40]], a2: [[114, 52], [126, 40]] }),
      standF(100, { a1: [[86, 52], [74, 40]], a2: [[114, 52], [126, 40]], l2: [[110, 92], [106, 104]] }),
    ], chair(60, -1), pulse(126, 24, "Freeze!", 3.2), 3.2),
    parade: P("Marching with a salute", [
      standS(96, { l1: [[108, 90], [104, 108]], foot1: [112, 110], a1: [[104, 50], [106, 34]], a2: [[90, 60], [86, 72]] }),
      standS(96, { l2: [[107, 91], [103, 109]], foot2: [111, 111], a1: [[104, 50], [106, 34]], a2: [[100, 60], [104, 72]] }),
    ], line([158, 30], [158, 120]) + `<path d="M158 32h26v6h-26z" fill="#ff9933"/><path d="M158 38h26v6h-26z" fill="#fff" stroke="#ddd" stroke-width=".5"/><path d="M158 44h26v6h-26z" fill="#138808"/><circle cx="171" cy="41" r="2" fill="#000080"/>`, "", 1.6),
    colourStep: P("Stepping onto the coloured plate that is called", [
      standF(100, { l1: [[96, 98], [94, 118]], l2: [[104, 98], [106, 118]] }),
      standF(96, { l1: [[90, 98], [74, 116]], l2: [[102, 98], [104, 118]] }),
      standF(100, { l1: [[96, 98], [94, 118]], l2: [[104, 98], [106, 118]] }),
      standF(104, { l2: [[110, 98], [126, 116]], l1: [[98, 98], [96, 118]] }),
    ], plate(72, HOT) + plate(128, SKY) + plate(100, SUN, 126), pulse(52, 30, "RED!", 6) , 6),
    stapu: P("Stepping a pattern on a taped floor grid", [
      standS(70, { l1: [[78, 96], [86, 116]], l2: [[68, 98], [62, 118]] }),
      standS(96, { l2: [[104, 96], [112, 116]], l1: [[94, 98], [88, 118]] }),
      standS(122, { l1: [[130, 96], [138, 116]], l2: [[120, 98], [114, 118]] }),
    ], `<g stroke="${HOT}" stroke-width="2.5" fill="none">${[40, 66, 92, 118, 144].map((x) => `<rect x="${x}" y="119" width="26" height="7"/>`).join("")}</g>`, "", 3.6),

    /* Arms and back */
    bottleStand: per([standS(96, { a1: [[99, 60], [101, 77]] }), standS(96, { a1: [[99, 62], [110, 48]] })],
      (p) => P("Standing, curling a water bottle up to the shoulder", p, "", mover(hand(p), 2.4, "bottle"))),
    bottleSeat: per([sitS(82, { a1: [[86, 74], [96, 85]] }), sitS(82, { a1: [[88, 74], [100, 60]] })],
      (p) => P("Seated, curling a water bottle", p, chair(72), mover(hand(p), 2.4, "bottle"))),
    pressStand: per([standF(100, { a1: [[84, 56], [86, 42]], a2: [[116, 56], [114, 42]] }), standF(100, armsUpF(100, 30))],
      (p) => P("Pressing two bottles overhead", p, "", mover(hand(p, "a1"), 2.4, "bottle") + mover(hand(p, "a2"), 2.4, "bottle"))),
    pressSeat: per([sitF(100, { a1: [[84, 66], [86, 52]], a2: [[116, 66], [114, 52]] }), sitF(100, armsUpF(100, 40))],
      (p) => P("Seated, pressing two bottles overhead", p, chairF(100), mover(hand(p, "a1"), 2.4, "bottle") + mover(hand(p, "a2"), 2.4, "bottle"))),
    wallPush: P("Push-up against a wall", [
      { view: "side", hip: [106, 78], neck: [120, 48], head: [5, -10], a1: [[136, 52], [154, 50]], a2: [[134, 55], [154, 55]], l1: [[101, 98], [94, 118]], l2: [[98, 99], [89, 118]] },
      { view: "side", hip: [112, 77], neck: [132, 48], head: [6, -9], a1: [[136, 64], [154, 50]], a2: [[134, 66], [154, 55]], l1: [[103, 98], [94, 118]], l2: [[100, 99], [89, 118]] },
    ], wall(156)),
    bandRowSeat: per([
      sitS(70, { a1: [[84, 74], [100, 80]], a2: [[86, 76], [102, 82]], l1: [[94, 90], [118, 112]], foot1: [124, 106], l2: [[92, 91], [114, 114]], foot2: [120, 108] }),
      sitS(70, { a1: [[60, 74], [80, 74]], a2: [[62, 76], [82, 77]], l1: [[94, 90], [118, 112]], foot1: [124, 106], l2: [[92, 91], [114, 114]], foot2: [120, 108] }),
    ], (p) => P("Seated, pulling a band back like rowing", p, chair(60), held(hand(p), p.map(() => [122, 108]), 2.4))),
    bandPullStand: per([standF(100, { a1: [[86, 54], [84, 50]], a2: [[114, 54], [116, 50]] }), standF(100, { a1: [[84, 52], [64, 50]], a2: [[116, 52], [136, 50]] })],
      (p) => P("Pulling a band apart at chest height", p, "", held(hand(p, "a1"), hand(p, "a2"), 2.4))),
    bandPullSeat: per([sitF(100, { a1: [[86, 64], [84, 60]], a2: [[114, 64], [116, 60]] }), sitF(100, { a1: [[84, 62], [64, 60]], a2: [[116, 62], [136, 60]] })],
      (p) => P("Seated, pulling a band apart at chest height", p, chairF(100), held(hand(p, "a1"), hand(p, "a2"), 2.4))),
    kite: per([standS(90, { a1: [[100, 50], [112, 38]], a2: [[98, 52], [110, 40]], l2: [[86, 98], [80, 118]] }), standS(88, { a1: [[86, 60], [96, 68]], a2: [[84, 62], [94, 70]], l2: [[84, 98], [78, 118]] })],
      (p) => P("Pulling in a kite string with both hands", p, `<path d="M160 14l10 12-10 12-10-12z" fill="${SUN}" stroke="${HOT}" stroke-width="2"/>`, held(hand(p), p.map(() => [160, 38]), 2.4, PROP, 2))),
    carryStand: per(walk(96, { a1: [[99, 60], [100, 78]], a2: [[94, 60], [90, 78]] }),
      (p) => P("Walking tall with a bag in each hand", p, "", mover(hand(p), 1.4, "box", HOT, 7), 1.4)),
    liftSeat: per([sitS(72, { a1: [[86, 80], [110, 96]], a2: [[84, 82], [108, 98]] }), sitS(72, { a1: [[82, 72], [96, 76]], a2: [[80, 74], [94, 78]] })],
      (p) => P("Seated, lifting a bag from a stool onto the lap", p, chair(62) + `<rect x="104" y="104" width="24" height="16" fill="none" stroke="${PROP}" stroke-width="4"/>`, mover(hand(p).map(([x, y]) => [x, y + 2]), 2.8, "box"), 2.8)),
    trayWalk: per(walk(96, { a1: [[104, 62], [116, 67]], a2: [[102, 64], [114, 69]] }),
      (p) => P("Walking round cones with a tray", p, cone(36) + cone(172), held(hand(p).map(([x, y]) => [x - 8, y]), hand(p).map(([x, y]) => [x + 16, y]), 1.4, PROP, 4) + mover(hand(p).map(([x, y]) => [x + 6, y - 6]), 1.4, "ball", HOT, 5), 1.4)),

    /* Games */
    balloonStand: per([standF(96, { a2: [[110, 50], [118, 30]] }), standF(96, { a2: [[110, 56], [120, 48]] })],
      (p) => P("Tapping a balloon up with an open hand", p, "", mover([[128, 18], [134, 0]], 2.4, "ball", HOT, 11))),
    balloonSeat: per([sitF(96, { a2: [[110, 60], [118, 40]] }), sitF(96, { a2: [[110, 66], [120, 58]] })],
      (p) => P("Seated, tapping a balloon up", p, chairF(96), mover([[128, 28], [134, 10]], 2.4, "ball", HOT, 11))),
    relayStand: per([standF(100, armsUpF(100, 30)), standF(100, { a1: [[86, 58], [94, 66]], a2: [[114, 58], [106, 66]] })],
      (p) => P("Passing a ball overhead to the next player", p, "", mover(p.map((q) => [100, (q.a1[1][1] + q.a2[1][1]) / 2 - 6]), 2.4, "ball", HOT, 8))),
    relaySeat: per([sitF(100, armsUpF(100, 40)), sitF(100, { a1: [[86, 68], [94, 76]], a2: [[114, 68], [106, 76]] })],
      (p) => P("Seated, passing a ball overhead", p, chairF(100), mover(p.map((q) => [100, (q.a1[1][1] + q.a2[1][1]) / 2 - 6]), 2.4, "ball", HOT, 8))),
    tossStand: P("Underarm throw of a bean bag into a bucket", [
      standS(64, { l1: [[68, 98], [74, 118]], l2: [[62, 98], [54, 118]], a1: [[60, 62], [50, 74]] }),
      standS(64, { l1: [[68, 98], [74, 118]], l2: [[62, 98], [54, 118]], a1: [[74, 60], [88, 56]] }),
    ], bucket(166), `<rect x="-5" y="-5" width="10" height="10" rx="2" fill="${HOT}"><animateMotion path="M86 56 Q128 0 166 100" dur="2.4s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.45;0.9;1" calcMode="linear"/></rect>`),
    tossSeat: P("Seated, underarm throw into a bucket", [
      sitS(50, { a1: [[52, 76], [44, 88]] }), sitS(50, { a1: [[62, 66], [78, 60]] }),
    ], chair(40) + bucket(166), `<rect x="-5" y="-5" width="10" height="10" rx="2" fill="${HOT}"><animateMotion path="M78 58 Q122 4 166 100" dur="2.4s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.45;0.9;1" calcMode="linear"/></rect>`),
    boccia: P("Rolling a soft ball towards the white target ball", [
      standS(52, { l1: [[60, 96], [68, 118]], a1: [[50, 62], [42, 76]] }),
      { view: "side", hip: [50, 80], neck: [62, 52], head: [5, -10], a1: [[70, 72], [80, 98]], a2: [[58, 66], [56, 80]], l1: [[64, 98], [70, 118]], l2: [[48, 100], [40, 118]] },
    ], `<circle cx="168" cy="115" r="5" fill="#fff" stroke="${INK}" stroke-width="1.5"/>`, `<circle cx="80" cy="113" r="7" fill="${SKY}"><animate attributeName="cx" values="80;80;158;158" keyTimes="0;0.45;0.9;1" dur="2.4s" repeatCount="indefinite"/></circle>`),
    pithu: P("Knocking down the cup tower with a soft ball", [
      standS(52, { l1: [[56, 98], [62, 118]], l2: [[50, 98], [42, 118]], a1: [[48, 62], [38, 74]] }),
      standS(52, { l1: [[56, 98], [62, 118]], l2: [[50, 98], [42, 118]], a1: [[62, 60], [76, 56]] }),
    ], table(130, 180) + cups(155, 84), `<circle r="6" fill="${HOT}"><animateMotion path="M76 56 Q110 40 146 70" dur="2.4s" repeatCount="indefinite" keyPoints="0;0;1;1" keyTimes="0;0.45;0.85;1" calcMode="linear"/></circle>`),
    cupStack: per([standS(80, { a1: [[90, 62], [106, 72]], a2: [[88, 64], [104, 74]] }), standS(80, { a1: [[92, 58], [112, 60]], a2: [[90, 60], [110, 62]] })],
      (p) => P("Stacking cups into a pyramid at a table", p, table(96, 170) + cups(140, 84), mover(hand(p).map(([x, y]) => [x + 4, y - 4]), 2.4, "box", SKY, 5))),
    dandiya: P("Two partners tapping dandiya sticks", [
      standS(70, { a1: [[80, 54], [92, 44]], a2: [[78, 58], [90, 60]] }),
      standS(72, { a1: [[82, 56], [96, 52]], a2: [[80, 58], [86, 68]] }),
    ], "", flip(draw([shapes(standS(70, { a1: [[80, 54], [92, 44]], a2: [[78, 58], [90, 60]] })), shapes(standS(72, { a1: [[82, 56], [96, 52]], a2: [[80, 58], [86, 68]] }))], 1.6)) + note(92, 26) + `<g stroke="${SUN}" stroke-width="4" stroke-linecap="round"><line x1="92" y1="44" x2="104" y2="34"/><line x1="108" y1="44" x2="96" y2="34"/></g>`, 1.6),
    danceStand: P("Step-touch dancing to the music", [
      standF(94, { a1: [[80, 46], [72, 28]], a2: [[108, 56], [118, 66]], l1: [[90, 98], [86, 118]], l2: [[98, 98], [104, 118]] }),
      standF(106, { a2: [[120, 46], [128, 28]], a1: [[92, 56], [82, 66]], l1: [[102, 98], [96, 118]], l2: [[110, 98], [114, 118]] }),
    ], "", note(146, 30) + note(40, 52, 0.8), 1.6),
    danceSeat: P("Chair dancing, arms up in turn", [
      sitF(100, { a1: [[84, 56], [74, 38]], a2: [[116, 64], [124, 76]] }), sitF(100, { a2: [[116, 56], [126, 38]], a1: [[84, 64], [76, 76]] }),
    ], chairF(100), note(146, 34) + note(40, 56, 0.8), 1.6),
    marchStand: P("Marching on the spot, arms swinging", marchS(96), "", note(140, 34), 1.4),
    clapStand: P("Marching and clapping on the beat", [
      standF(100, { a1: [[90, 50], [98, 34]], a2: [[110, 50], [102, 34]], l1: [[94, 90], [92, 108]] }),
      standF(100, { a1: [[84, 52], [80, 38]], a2: [[116, 52], [120, 38]], l2: [[106, 90], [108, 108]] }),
    ], "", pulse(122, 26, "Clap!", 1.4), 1.4),
    drumSeat: P("Drumming on an upturned bucket", [
      sitF(100, { a1: [[86, 64], [88, 50]], a2: [[114, 70], [110, 90]] }), sitF(100, { a2: [[114, 64], [112, 50]], a1: [[86, 70], [90, 90]] }),
    ], chairF(100), `<path d="M90 96h20l3 22h-26z" fill="${SKY}"/>` + note(140, 40), 1),
    scarfJuggle: P("Tossing and catching light scarves", [
      standF(100, armsUpF(100, 34)), standF(100, { a1: [[86, 58], [84, 70]], a2: [[114, 58], [116, 70]] }),
    ], "", mover([[86, 18], [84, 50]], 3, "box", HOT, 6) + mover([[116, 50], [118, 20]], 3, "box", SUN, 6), 3),
    scarfWave: per([standF(100, { a1: [[84, 46], [70, 30]], a2: [[116, 64], [130, 76]] }), standF(100, { a1: [[84, 64], [70, 76]], a2: [[116, 46], [130, 30]] })],
      (p) => P("Waving a dupatta in big, slow waves", p, "", held(hand(p, "a1"), hand(p, "a2"), 3, SUN, 4), 3)),
    charades: per([standF(100, { a1: [[86, 60], [96, 70]], a2: [[114, 60], [104, 72]] }), standF(100, { a1: [[86, 56], [92, 62]], a2: [[114, 56], [108, 64]] })],
      (p) => P("Acting out a word without speaking: kneading dough", p, table(70, 130, 84), `<ellipse cx="100" cy="80" rx="12" ry="5" fill="${SUN}"/>` + pulse(140, 30, "?", 1.6), 1.6)),
    wave: P("Waving hello and saying your name", [
      standF(100, { a2: [[114, 48], [124, 32]] }), standF(100, { a2: [[114, 48], [116, 30]] }),
    ], "", pulse(130, 30, "Namaste!", 2), 1),
    parcel: P("Passing a parcel round the circle", [
      sitF(70, { a2: [[82, 70], [94, 78]] }), sitF(70, { a2: [[84, 70], [102, 76]] }),
    ], chairF(70) + chairF(140), flip(draw([shapes(sitF(60, { a2: [[72, 70], [84, 80]] })), shapes(sitF(60, { a2: [[74, 70], [92, 78]] }))], 2.4)) + mover([[96, 74], [104, 74]], 2.4, "box", HOT, 7) + note(110, 30)),
    mirror: P("Mirror me: your partner copies your slow moves", [
      standS(60, { a1: [[68, 50], [80, 36]] }), standS(60, { a1: [[70, 58], [84, 58]] }),
    ], "", flip(draw([shapes(standS(60, { a1: [[68, 50], [80, 36]] })), shapes(standS(60, { a1: [[70, 58], [84, 58]] }))], 3)), 3),
    armCircles: P("Slow shoulder rolls and arm circles", [
      standF(100, { a1: [[86, 46], [78, 30]], a2: [[114, 46], [122, 30]] }), standF(100, { a1: [[84, 52], [66, 50]], a2: [[116, 52], [134, 50]] }),
      standF(100, { a1: [[86, 62], [80, 76]], a2: [[114, 62], [120, 76]] }), standF(100, { a1: [[84, 52], [66, 50]], a2: [[116, 52], [134, 50]] }),
    ], "", "", 4),

    /* Breathe and stretch */
    breatheSeat: P("Seated, breathing in slowly, then out", [
      sitF(100, { a1: [[88, 70], [94, 80]], a2: [[112, 70], [106, 80]] }), sitF(100, { neck: [100, 51], a1: [[84, 66], [88, 52]], a2: [[116, 66], [112, 52]] }),
    ], chairF(100), breath(150, 50, 5), 5),
    noseBreath: P("Alternate-nostril breathing, seated", [
      sitF(100, { a2: [[112, 66], [104, 44]] }), sitF(100, { a2: [[112, 66], [102, 44]] }),
    ], chairF(100), breath(146, 46, 6), 6),
    hum: P("Humming bee breath, fingers gently on the ears", [
      sitF(100, { a1: [[86, 54], [92, 42]], a2: [[114, 54], [108, 42]] }), sitF(100, { a1: [[86, 55], [92, 43]], a2: [[114, 55], [108, 43]] }),
    ], chairF(100), `<g fill="none" stroke="${SKY}" stroke-width="2.5"><path d="M128 40q6 6 0 12"><animate attributeName="opacity" values="0;1;0" dur="1.2s" repeatCount="indefinite"/></path><path d="M136 36q9 10 0 20"><animate attributeName="opacity" values="0;1;0" dur="1.2s" begin=".4s" repeatCount="indefinite"/></path></g>` + word(144, 52, "mmm", SKY, 12), 2),
    roseCandle: P("Smell the rose, then blow the candle gently", [
      sitS(82, { a1: [[88, 66], [100, 48]] }), sitS(82, { a1: [[88, 66], [100, 48]], head: [4, -11] }),
    ], chair(72), `<circle cx="103" cy="44" r="4" fill="${HOT}"/><path d="M136 70v14" stroke="${SUN}" stroke-width="5"/><path d="M136 58q5 6 0 12q-5-6 0-12z" fill="#ff9933"><animate attributeName="d" values="M136 58q5 6 0 12q-5-6 0-12z;M138 60q5 5 -2 10q-4-5 2-10z;M136 58q5 6 0 12q-5-6 0-12z" dur="1s" repeatCount="indefinite"/></path>` + pulse(112, 30, "in… and out", 5), 5),
    relax: P("Sitting quietly, eyes closed, relaxing from toes to head", [
      sitF(100, { a1: [[88, 70], [92, 84]], a2: [[112, 70], [108, 84]] }), sitF(100, { neck: [100, 55], a1: [[88, 71], [92, 85]], a2: [[112, 71], [108, 85]] }),
    ], chairF(100), word(128, 34, "z", SKY, 12) + word(138, 24, "z", SKY, 16), 6),
    laugh: P("Laughter yoga: arms wide, big laughs", [
      standF(100, { a1: [[84, 48], [70, 32]], a2: [[116, 48], [130, 32]] }), standF(100, { a1: [[86, 60], [92, 72]], a2: [[114, 60], [108, 72]] }),
    ], "", pulse(40, 30, "Ha ha!", 1.8) + pulse(140, 40, "Ho ho!", 1.8), 1.8),
    stretchSide: P("Seated side stretch, one arm reaching over", [
      sitF(100, { a2: [[112, 50], [110, 30]], a1: [[88, 70], [90, 86]] }), sitF(100, { neck: [94, 55], a2: [[106, 44], [90, 30]], a1: [[86, 70], [86, 86]] }),
    ], chairF(100), "", 4.5),
    stretchCalf: P("Calf stretch, hands on the chair back", [
      { view: "side", hip: [96, 76], neck: [104, 46], a1: [[114, 56], [126, 60]], a2: [[112, 58], [126, 63]], l1: [[106, 98], [110, 118]], l2: [[88, 98], [76, 118]] },
      { view: "side", hip: [100, 78], neck: [110, 48], a1: [[118, 58], [126, 60]], a2: [[116, 60], [126, 63]], l1: [[112, 98], [110, 118]], l2: [[90, 99], [76, 118]] },
    ], chair(128), "", 4.5),
    storyStretch: P("Holding a gentle stretch while a friend tells a story", [
      sitF(70, { a1: [[56, 52], [64, 36]], a2: [[84, 52], [76, 36]] }), sitF(70, { neck: [72, 54], a1: [[58, 52], [66, 36]], a2: [[86, 52], [78, 36]] }),
    ], chairF(70) + chairF(140), flip(draw([shapes(sitF(60)), shapes(sitF(60, { a1: [[46, 66], [38, 70]] }))], 3)) + `<path d="M150 22h40v18h-26l-6 6v-6h-8z" fill="#fff" stroke="${SKY}" stroke-width="2"/>` + word(156, 35, "…", SKY, 14), 4.5),

    /* Checks */
    gripMeter: P("Squeezing a grip meter", [
      standS(96, { a1: [[99, 62], [102, 80]] }), standS(96, { a1: [[99, 62], [102, 79]] }),
    ], "", `<rect x="97" y="76" width="10" height="16" rx="3" fill="${SKY}"/><text x="114" y="88" font-size="11" font-weight="700" fill="${SKY}" font-family="sans-serif">kg</text>`, 2),
    getUpGo: P("Get up and go: stand, walk round the cone, sit down", [
      sitHands, standHands, shift(standHands, 50), shift(standHands, 50), standHands,
    ], chair(70) + cone(170), "", 5),

    /* ---------- Step scenes: one for every kind of step ---------- */
    // Getting into position
    sitTall: P("Sit tall at the front of the chair, feet flat", [sitS(84, { hip: [90, 88], neck: [88, 58] }), sitS(84, { hip: [90, 88], neck: [90, 54] })], chair(70), arrow([128, 60], [128, 34], SKY), 2.4),
    sitBack: P("Sit back in the chair, feet flat, hands on the thighs", [sitHands, sitS(82, { neck: [80, 57], a1: [[88, 74], [98, 86]], a2: [[86, 75], [96, 87]] })], chair(70), "", 4),
    chairSide: P("Stand beside the chair, fingertips on its back", [standS(98, { a1: [[102, 62], [104, 78]] }), standS(98, { a1: [[108, 58], [123, 61]] }), standS(98, { a1: [[108, 58], [123, 61]] })], chair(124), "", 3),
    chairBehind: P("Stand behind the chair, both hands on its back", [
      standF(100, { a1: [[88, 62], [86, 76]], a2: [[112, 62], [114, 76]] }), standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]] }), standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]] }),
    ], rail(80, 120, 68), "", 3),
    chairFront: P("Stand in front of the chair, feet wide", [
      standF(100, { l1: [[97, 98], [96, 118]], l2: [[103, 98], [104, 118]] }), standF(100, { l1: [[93, 98], [86, 118]], l2: [[107, 98], [114, 118]] }), standF(100, { l1: [[93, 98], [86, 118]], l2: [[107, 98], [114, 118]] }),
    ], chairF(100), arrow([70, 112], [56, 112], SKY) + arrow([130, 112], [144, 112], SKY), 3),
    feetWide: P("Feet hip-width apart, knees soft", [
      standF(100, { l1: [[97, 98], [96, 118]], l2: [[103, 98], [104, 118]] }), standF(100, { hip: [100, 78], neck: [100, 46], l1: [[93, 99], [90, 118]], l2: [[107, 99], [110, 118]] }),
    ], "", arrow([80, 112], [70, 112], SKY) + arrow([120, 112], [130, 112], SKY), 2.6),
    feetTogether: P("Feet together, stand tall", [
      standF(100), standF(100, { l1: [[98, 98], [98, 118]], l2: [[102, 98], [102, 118]] }),
    ], "", arrow([74, 112], [88, 112], SKY) + arrow([126, 112], [112, 112], SKY), 2.6),
    stance: P("One foot a small step ahead of the other", [
      standS(96, { l1: [[100, 98], [104, 118]], l2: [[94, 98], [88, 118]] }), standS(96, { l1: [[103, 98], [112, 118]], l2: [[92, 98], [82, 118]] }),
    ], tape(124, 160), "", 2.6),
    eyesAhead: P("Stand tall, eyes on a spot on the wall", [standS(90), standS(90, { neck: [90, 42], hip: [90, 75] })], wall(176) + `<circle cx="176" cy="34" r="6" fill="${HOT}"/>`,
      `<line x1="98" y1="33" x2="168" y2="34" stroke="${HOT}" stroke-width="2" stroke-dasharray="5 4"><animate attributeName="stroke-dashoffset" values="18;0" dur="1s" repeatCount="indefinite"/></line>`, 3),
    lookBack: P("Look over your shoulder before stepping back", [
      standS(110, { head: [3, -11] }), standS(110, { head: [-4, -11] }), standS(102, { head: [-4, -11], l2: [[98, 98], [88, 118]] }), standS(110, { head: [3, -11] }),
    ], plate(70, SUN), "", 4),

    // People who help
    assist: P("An assistant stands beside you, a hand close", [
      standF(80, { a1: [[70, 62], [68, 68]], a2: [[90, 62], [92, 68]] }), standF(80, { a1: [[70, 62], [68, 68]], a2: [[90, 62], [92, 68]] }),
    ], rail(60, 100, 68), figAt([standF(140, { a1: [[128, 56], [112, 62]] }), standF(140, { a1: [[128, 58], [108, 66]] })], 2.4, { col: SKY }) + tag(140, 22, "Assistant"), 2.4),
    assistSeat: P("Seated, an assistant standing beside you", [sitHands, sitHands], chair(70),
      figAt([standS(56, { a1: [[64, 60], [76, 66]] }), standS(56, { a1: [[64, 60], [80, 62]] })], 2.4, { col: SKY, flip: true }) + tag(144, 22, "Assistant"), 2.4),
    assistWalk: P("Walking with a stick, an assistant beside you", walk(96, { a1: [[102, 60], [108, 76]] }), "",
      figAt(walk(96, { a2: [[92, 58], [86, 64]] }), 1.6, { col: SKY, x: -40 }) + tag(58, 22, "Assistant") + `<line x1="108" y1="76" x2="116" y2="120" stroke="${PROP}" stroke-width="3"/>` + arrow([140, 100], [170, 100], SKY), 1.6),
    assistGive: P("An assistant hands you the ball", [sitS(60, { a1: [[66, 70], [80, 72]] }), sitS(60, { a1: [[66, 70], [80, 72]] })], chair(50),
      figAt([standS(56, { a1: [[64, 60], [72, 72]] }), standS(56, { a1: [[66, 60], [98, 70]] })], 2.4, { col: SKY, flip: true }) + mover([[128, 66], [92, 66]], 2.4, "ball", HOT, 6) + tag(144, 22, "Assistant"), 2.4),

    // Counting, timing, resting
    count: P("Count every one out loud", [sitF(70, { a2: [[82, 60], [86, 46]] }), sitF(70, { a2: [[82, 62], [88, 52]] })], chairF(70), seq(120, 60, ["1", "2", "3", "4", "5"], 5, HOT, 28), 5),
    partnerCount: P("A partner counts each full stand", [sitPose(52), { ...leanPose, ...shift(leanPose, -30) }, shift(standUp, -30), shift(leanPose, -30)].map((q, i) => (i === 0 ? q : q)), chair(40),
      figAt([standF(160, { a1: [[148, 52], [146, 36]] }), standF(160, { a1: [[148, 52], [146, 36]] })], 4, { col: SKY }) + tag(160, 22, "Partner") + seq(120, 30, ["1", "2", "3", "4"], 4, HOT, 18), 4),
    umpire: P("A rival umpire holds the stopwatch", [
      standF(70, { a1: [[56, 52], [44, 40]], a2: [[84, 52], [96, 40]], l2: [[80, 92], [76, 104]] }), standF(70, { a1: [[56, 52], [44, 40]], a2: [[84, 52], [96, 40]], l2: [[80, 92], [76, 104]] }),
    ], "", figAt([standF(150, { a1: [[138, 58], [128, 58]] }), standF(150, { a1: [[138, 58], [128, 58]] })], 3, { col: SKY }) + `<circle cx="124" cy="58" r="7" fill="#fff" stroke="${SKY}" stroke-width="2.5"/><line x1="124" y1="58" x2="124" y2="53" stroke="${HOT}" stroke-width="2"><animateTransform attributeName="transform" type="rotate" from="0 124 58" to="360 124 58" dur="3s" repeatCount="indefinite"/></line>` + tag(150, 22, "Umpire"), 3),
    rest: P("Sit and rest", [sitF(100, { a1: [[88, 72], [92, 86]], a2: [[112, 72], [108, 86]] }), sitF(100, { neck: [100, 56], a1: [[88, 73], [92, 87]], a2: [[112, 73], [108, 87]] })], chairF(100), breath(150, 50, 4) + word(140, 28, "Rest", SKY, 16), 4),
    hold: P("Hold still and count", [standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]] }), standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]], neck: [100, 43] })], rail(80, 120, 68), seq(140, 40, ["1", "2", "3", "4", "5"], 5, HOT, 22), 5),
    swap: P("Change legs or sides, and do it again", [
      standF(100, { a1: [[88, 62], [86, 70]], l2: [[110, 92], [106, 104]] }), standF(100, { a1: [[88, 62], [86, 70]] }), standF(100, { a1: [[88, 62], [86, 70]], l1: [[90, 92], [94, 104]] }), standF(100, { a1: [[88, 62], [86, 70]] }),
    ], "", `<path d="M64 22q36-18 72 0" fill="none" stroke="${SKY}" stroke-width="3"/>` + arrow([128, 17], [136, 22], SKY) + `<path d="M136 34q-36 18-72 0" fill="none" stroke="${SKY}" stroke-width="3" opacity=".5"/>`, 4),
    card: P("Your card notes the result", [standS(80, { a1: [[90, 60], [104, 64]] }), standS(80, { a1: [[90, 60], [104, 66]] })], "",
      `<rect x="104" y="40" width="58" height="44" rx="5" fill="#fff" stroke="${SKY}" stroke-width="2.5"/>` + line([112, 54], [154, 54], PROP, 2) + line([112, 66], [154, 66], PROP, 2) + seq(140, 62, ["", "✓", "✓ ✓"], 3, LEAF, 13), 3),
    board: P("Points go up on the board", [standS(70, { a1: [[82, 50], [96, 44]] }), standS(70, { a1: [[82, 52], [98, 54]] })], `<rect x="96" y="16" width="86" height="64" rx="4" fill="#fff" stroke="${PROP}" stroke-width="3"/>` + line([140, 80], [140, 120], PROP, 3),
      word(104, 36, "Genda", SUN, 11) + word(104, 56, "Mor", SKY, 11) + seq(150, 36, ["I", "II", "III", "IIII"], 3, INK, 13) + seq(150, 56, ["I", "I", "II", "III"], 3, INK, 13) + word(104, 74, "Gulab", HOT, 11), 3),

    // Leader and group
    leader: P("The leader shows the move; everyone watches", [standF(150, { a1: [[136, 50], [126, 36]] }), standF(150, { a1: [[138, 58], [128, 70]] })], "",
      mini([sitF(100), sitF(100)], 40, 2.4, { s: 0.5 }) + mini([sitF(100), sitF(100)], 80, 2.4, { s: 0.5 }) + tag(150, 22, "Leader") + bubble(20, 8, "Watch me!"), 2.4),
    leaderCall: P("The leader calls; everyone answers", [standF(150, { a1: [[138, 50], [130, 34]] }), standF(150, { a1: [[138, 52], [132, 40]] })], "",
      mini([standF(100, armsUpF(100, 30)), standF(100)], 30, 1.6) + mini([standF(100), standF(100, armsUpF(100, 30))], 72, 1.6) + seq(90, 24, ["Ready?", "Yes!"], 1.6, HOT, 14) + tag(150, 22, "Leader"), 1.6),
    copy: P("Everyone copies the move ten times", [standF(100, armsUpF(100, 30)), standF(100)], "",
      mini([standF(100, armsUpF(100, 30)), standF(100)], 40, 2.4) + mini([standF(100, armsUpF(100, 30)), standF(100)], 160, 2.4) + seq(150, 28, ["× 1", "× 2", "… × 10"], 7.2, HOT, 14), 2.4),
    guess: P("Your team guesses together", [standF(60, armsUpF(60, 30)), standF(60, { a1: [[48, 56], [56, 64]], a2: [[72, 56], [64, 64]] })], "",
      mini([sitF(100), sitF(100)], 120, 2.4) + mini([sitF(100), sitF(100)], 165, 2.4) + seq(118, 34, ["?", "??", "Dough!"], 4.8, HOT, 18), 2.4),
    slip: P("Pick a slip from the bowl", [standS(80, { a1: [[90, 74], [106, 92]] }), standS(80, { a1: [[90, 60], [100, 48]] })], `<path d="M100 98h40q-3 18-20 18t-20-18z" fill="${SUN}"/>`,
      mover([[108, 92], [101, 44]], 2.4, "box", "#fff", 5), 2.4),
    circle: P("In a circle, one person at a time", [], "",
      mini([sitF(100), sitF(100)], 28, 4, { s: 0.5 }) + mini([sitF(100), sitF(100)], 72, 4, { s: 0.5 }) + mini([sitF(100), sitF(100)], 128, 4, { s: 0.5 }) + mini([sitF(100), sitF(100)], 172, 4, { s: 0.5 }) +
      `<circle r="5" fill="${HOT}"><animateMotion path="M28 64L72 64L128 64L172 64" dur="4s" repeatCount="indefinite" calcMode="discrete" keyPoints="0;0.333;0.667;1" keyTimes="0;0.25;0.5;0.75"/></circle>`, 4),
    pairs: P("Two partners face each other, an arm’s length apart", [standS(70, { a1: [[80, 56], [96, 56]] }), standS(70)], "",
      figAt([standS(70, { a1: [[80, 56], [96, 56]] }), standS(70)], 2.4, { flip: true }) + `<line x1="78" y1="106" x2="122" y2="106" stroke="${SKY}" stroke-width="2" stroke-dasharray="4 3"/>`, 2.4),
    pairsSeat: P("Two partners sit facing each other", [sitS(56), sitS(56, { a1: [[62, 70], [76, 76]] })], chair(46),
      figAt([sitS(56), sitS(56, { a1: [[62, 70], [76, 76]] })], 2.4, { flip: true }) + flip(chair(46)), 2.4),
    line: P("Teams line up, an arm’s length apart", [standS(140), standS(146)], "",
      mini([standS(100), standS(100)], 50, 2.4, { s: 0.7 }) + mini([standS(100), standS(100)], 80, 2.4, { s: 0.7 }) + mini([standS(100), standS(100)], 110, 2.4, { s: 0.7 }), 2.4),
    tag: P("Tag the next player", [standS(70, { a1: [[78, 50], [90, 38]] }), standS(80, { a1: [[90, 46], [100, 30]] })], "",
      figAt([standS(70, { a1: [[78, 50], [90, 38]] }), standS(80, { a1: [[90, 46], [100, 30]] })], 2, { flip: true, col: SKY }) + pulse(88, 20, "Tag!", 2), 2),
    station: P("Walk to the next station on the whistle", walk(90), chair(20) + wall(186),
      arrow([116, 100], [160, 100], SKY) + pulse(124, 84, "Next!", 1.6), 1.6),
    music: P("When the music stops, freeze!", [...marchS(96), standF(96, { a1: [[82, 52], [70, 40]], a2: [[110, 52], [122, 40]] }), standF(96, { a1: [[82, 52], [70, 40]], a2: [[110, 52], [122, 40]] })], "",
      seq(140, 34, ["♪ ♪", "♪ ♪", "Freeze!", "Freeze!"], 4, HOT, 18), 4),
    sing: P("Sing together while you move", marchS(96), "", note(140, 34) + note(40, 44, 0.6) + note(160, 60, 1.1) + bubble(118, 6, "La la la"), 1.4),
    ribbon: P("Pick a ribbon: its colour is your team", [standS(80, { a1: [[90, 74], [104, 96]] }), standS(80, { a1: [[90, 54], [98, 36]] })], `<path d="M96 100h34l-4 20h-26z" fill="${PROP}"/>`,
      `<g><rect x="96" y="32" width="5" height="22" fill="${SUN}"><animate attributeName="y" values="96;30;96" dur="2.4s" repeatCount="indefinite"/></rect></g>`, 2.4),
    team: P("Find your team-mates", [standF(100), standF(100, armsUpF(100, 30))], "",
      mini(walk(100), 40, 1.4) + mini(walk(100), 160, 1.4, { flip: true }) + `<rect x="97" y="50" width="6" height="10" fill="${SUN}"/>` + `<rect x="37" y="85" width="4" height="6" fill="${SUN}"/>` + `<rect x="157" y="85" width="4" height="6" fill="${SUN}"/>`, 2.4),
    cheer: P("Shout your team cheer!", [standF(100, armsUpF(100, 30)), standF(100, { a1: [[86, 52], [84, 40]], a2: [[114, 52], [116, 40]] })], "",
      mini([standF(100, armsUpF(100, 30)), standF(100)], 40, 1.2) + mini([standF(100), standF(100, armsUpF(100, 30))], 160, 1.2) + pulse(70, 22, "Genda! Genda!", 1.2), 1.2),
    handsUp: P("Hands up to answer", [sitF(100), sitF(100, { a2: [[114, 48], [118, 26]] })], chairF(100), mini([sitF(100), sitF(100)], 40, 2.4) + mini([sitF(100), sitF(100)], 160, 2.4) + pulse(128, 20, "Me!", 2.4), 2.4),
    huddle: P("Teams put their heads together", [standS(80, { neck: [86, 48] }), standS(80, { neck: [88, 50] })], "",
      figAt([standS(80, { neck: [86, 48] }), standS(80, { neck: [88, 50] })], 2.4, { flip: true }) + seq(100, 20, ["…", "Got it!"], 2.4, HOT, 14), 2.4),
    write: P("Write the answers down", [sitS(70, { a1: [[78, 74], [96, 84]] }), sitS(70, { a1: [[78, 74], [102, 84]] })], chair(60) + table(90, 150, 88),
      `<rect x="96" y="82" width="30" height="4" fill="#fff" stroke="${SKY}" stroke-width="1.5"/>`, 1.2),
    tray: P("Look at the tray, then it is covered", [standS(70, { neck: [74, 46] }), standS(70, { neck: [74, 46] })], table(96, 170),
      seq(104, 80, ["🍎 🔑 ✏️ 📿", "▬▬▬▬▬"], 4, INK, 16), 4),
    photo: P("Everyone together for a photo", [standF(100, armsUpF(100, 30)), standF(100)], "",
      mini([standF(100), standF(100, armsUpF(100, 30))], 50, 3) + mini([standF(100), standF(100, armsUpF(100, 30))], 150, 3) + `<circle cx="100" cy="14" r="60" fill="#fff" opacity="0"><animate attributeName="opacity" values="0;0;.8;0" keyTimes="0;.7;.75;1" dur="3s" repeatCount="indefinite"/></circle>` + word(66, 20, "3, 2, 1… Raunak!", HOT, 12), 3),
    medal: P("Medals for the winning team", [standF(100, armsUpF(100, 30)), standF(100)], "",
      `<circle cx="100" cy="64" r="7" fill="${SUN}"/><path d="M94 46l6 12 6-12" fill="none" stroke="${HOT}" stroke-width="3"/>` + pulse(30, 40, "👏", 1.2) + pulse(150, 40, "👏", 1.2), 2),
    film: P("Name the film or the song", [sitF(100), sitF(100, { a2: [[114, 48], [118, 26]] })], chairF(100), note(30, 40) + note(160, 46, 0.6) + seq(124, 24, ["", "Sholay!"], 2.4, HOT, 14), 2.4),
    ticket: P("Mark your number on the ticket", [sitS(70, { a1: [[78, 74], [96, 82]] }), sitS(70, { a1: [[78, 74], [100, 80]] })], chair(60) + table(90, 160, 88),
      `<rect x="96" y="62" width="60" height="20" fill="#fff" stroke="${SUN}" stroke-width="2"/>` + seq(104, 77, ["22", "22 ✓"], 2.4, HOT, 12) + bubble(100, 18, "Number 22!", SKY), 2.4),

    // Walking and turning
    turn: P("Turn slowly in small steps", [standS(100), standF(100), standS(100, { head: [-3, -11], a1: [[97, 60], [95, 76]], a2: [[102, 60], [101, 76]], l1: [[99, 98], [100, 118]], l2: [[101, 98], [105, 118]], foot1: [92, 119], foot2: [97, 119] }), standF(100)], "",
      `<path d="M70 124a30 6 0 1 0 60 0" fill="none" stroke="${SKY}" stroke-width="2.5" stroke-dasharray="4 3"/>`, 4),
    walkBack: P("Walk back beside the line", walk(100, {}).map((q) => ({ ...q })), tape(20, 180), arrow([60, 96], [24, 96], SKY), 1.4),
    pickBags: P("Pick up the bags, back straight, knees bent", [
      standS(96, { a1: [[99, 60], [100, 78]] }), { view: "side", hip: [90, 88], neck: [100, 56], head: [4, -11], a1: [[104, 76], [106, 96]], a2: [[102, 78], [104, 98]], l1: [[106, 100], [100, 118]], l2: [[104, 101], [96, 118]] }, standS(96, { a1: [[99, 60], [100, 78]] }),
    ], `<rect x="98" y="100" width="22" height="20" fill="none" stroke="${PROP}" stroke-width="3"/>`, "", 3),
    putDown: P("Put the bottles down on a chair, not the floor", [standS(80, { a1: [[86, 60], [92, 76]] }), { view: "side", hip: [80, 80], neck: [92, 52], head: [4, -11], a1: [[100, 70], [110, 88]], a2: [[98, 72], [108, 90]], l1: [[90, 98], [86, 118]], l2: [[88, 99], [82, 118]] }],
      chair(142, -1), mover([[92, 76], [124, 86]], 2.4, "bottle"), 2.4),
    shake: P("Shake out your hands", [standF(100, { a1: [[88, 62], [82, 76]], a2: [[112, 62], [118, 76]] }), standF(100, { a1: [[88, 62], [86, 78]], a2: [[112, 62], [114, 78]] })], "", "", 0.4),
    walkStick: P("Get up and go with your stick", walk(96, { a1: [[102, 60], [108, 76]] }), cone(170), `<line x1="108" y1="76" x2="116" y2="120" stroke="${PROP}" stroke-width="3"/>` + arrow([130, 100], [156, 100], SKY), 1.6),

    // Legs, balance and feet (extra)
    sideLeg: P("Lift one leg out to the side, holding the chair", [
      standF(100, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]] }), standF(98, { a1: [[90, 62], [88, 68]], a2: [[110, 62], [112, 68]], l2: [[112, 96], [124, 114]] }),
    ], rail(80, 120, 68), "", 2.4),
    toeLift: P("Rock back onto the heels and lift the toes", [
      standS(98, { a1: [[108, 54], [123, 60]], a2: [[106, 56], [123, 63]] }), standS(97, { a1: [[107, 54], [123, 60]], a2: [[105, 56], [123, 63]], foot1: [104, 112], foot2: [100, 112] }),
    ], chair(124), arrow([84, 118], [84, 102], SKY), 2.4),
    toeTapSeat: P("Seated toe taps to the beat", [sitS(82), sitS(82, { foot1: [113, 112], foot2: [109, 113] })], chair(72), note(150, 40), 0.8),
    rock: P("Feet apart, rock slowly from side to side", [
      standF(92, { a1: [[84, 62], [88, 68]], a2: [[104, 62], [108, 68]], neck: [94, 44], l1: [[88, 98], [86, 118]], l2: [[100, 98], [114, 118]] }),
      standF(108, { a1: [[92, 62], [92, 68]], a2: [[116, 62], [112, 68]], neck: [106, 44], l1: [[100, 98], [86, 118]], l2: [[112, 98], [114, 118]] }),
    ], rail(80, 120, 68), "", 3),
    kneeBend: P("Small knee bends to the beat", [standF(100), standF(100, { hip: [100, 84], neck: [100, 52], l1: [[92, 100], [94, 118]], l2: [[108, 100], [106, 118]] })], "", note(140, 34), 1),
    halt: P("On ‘Halt!’, feet together and stand tall", [...marchS(96), standS(96), standS(96)], "", seq(130, 30, ["Left!", "Right!", "Halt!", "Halt!"], 3, HOT, 15), 3),
    salute: P("Salute the flag", [standS(90, { a1: [[100, 50], [96, 34]] }), standS(90, { a1: [[100, 50], [96, 34]] })], "",
      line([158, 30], [158, 120]) + `<path d="M158 32h26v6h-26z" fill="#ff9933"/><path d="M158 38h26v6h-26z" fill="#fff" stroke="#ddd" stroke-width=".5"/><path d="M158 44h26v6h-26z" fill="#138808"/>`, 2.4),
    grid: P("Look at the pattern card, then step it", [standS(60, { a1: [[70, 56], [84, 52]] }), standS(60, { a1: [[70, 56], [84, 52]], neck: [62, 46] })], `<g stroke="${HOT}" stroke-width="2.5" fill="none">${[100, 126, 152].map((x) => `<rect x="${x}" y="119" width="26" height="7"/>`).join("")}</g>`,
      `<rect x="80" y="30" width="34" height="26" rx="3" fill="#fff" stroke="${SKY}" stroke-width="2"/>` + arrow([86, 48], [100, 48], HOT) + arrow([104, 50], [104, 38], HOT), 2.4),
    letters: P("Write letters in the air with your foot", [sitS(78, { l1: [[102, 88], [126, 84]], foot1: [130, 77] }), sitS(78, { l1: [[102, 88], [128, 92]], foot1: [134, 87] }), sitS(78, { l1: [[102, 88], [122, 90]], foot1: [127, 82] })], chair(68),
      seq(150, 50, ["A", "B", "C", "D"], 4, HOT, 22), 1.3),
    bucketStand: P("Standing, drum on the bucket on the chair", [standF(100, { a1: [[88, 60], [92, 74]], a2: [[112, 64], [106, 84]] }), standF(100, { a2: [[112, 60], [108, 74]], a1: [[88, 64], [94, 84]] })], chairF(100) + `<path d="M88 74h24l3 20h-30z" fill="${SKY}"/>`, note(146, 40), 1),

    // Arms (extra)
    punch: P("Seated punches, slow and long", [sitS(78, { a1: [[90, 66], [86, 74]] }), sitS(78, { a1: [[94, 62], [116, 60]] })], chair(68), "", 1.6),
    raiseFwd: P("Raise both arms forward to shoulder height", [sitS(78, { a1: [[82, 72], [92, 84]], a2: [[80, 73], [90, 85]] }), sitS(78, { a1: [[92, 62], [110, 60]], a2: [[90, 63], [108, 61]] })], chair(68), "", 2.4),
    palms: P("Press the palms together at the chest", [sitF(100, { a1: [[86, 70], [98, 64]], a2: [[114, 70], [102, 64]] }), sitF(100, { a1: [[84, 68], [99, 64]], a2: [[116, 68], [101, 64]] })], chairF(100),
      arrow([70, 64], [86, 64], HOT) + arrow([130, 64], [114, 64], HOT), 2),
    kneePress: P("Band round the knees, press them apart", [sitF(100, { l1: [[94, 91], [96, 118]], l2: [[106, 91], [104, 118]] }), sitF(100, { l1: [[88, 91], [90, 118]], l2: [[112, 91], [110, 118]] })], chairF(100),
      `<rect x="88" y="90" width="24" height="5" rx="2" fill="${HOT}"><animate attributeName="x" values="94;86;94" dur="2.4s" repeatCount="indefinite"/><animate attributeName="width" values="12;28;12" dur="2.4s" repeatCount="indefinite"/></rect>`, 2.4),
    bandCurl: P("Stand on the band and curl both hands up", [standS(96, { a1: [[99, 60], [101, 77]] }), standS(96, { a1: [[99, 62], [110, 48]] })], "",
      held([[101, 77], [110, 48]], [[100, 118], [100, 118]], 2.4, HOT, 3), 2.4),
    bandPartner: P("A partner holds the band; you pull it to your ribs", [standS(60, { a1: [[72, 58], [86, 60]] }), standS(60, { a1: [[54, 60], [70, 66]] })], "",
      figAt([standS(60, { a1: [[72, 60], [90, 62]] }), standS(60, { a1: [[72, 60], [90, 62]] })], 2.4, { flip: true, col: SKY }) + held([[86, 60], [70, 66]], [[110, 62], [110, 62]], 2.4), 2.4),
    clapKnees: P("Clap, then tap your knees", [sitF(100, { a1: [[90, 60], [98, 50]], a2: [[110, 60], [102, 50]] }), sitF(100, { a1: [[88, 72], [92, 88]], a2: [[112, 72], [108, 88]] })], chairF(100), pulse(130, 30, "Clap!", 1), 1),
    shimmy: P("Shoulder shimmy to the music", [sitF(98, { neck: [96, 54] }), sitF(102, { neck: [104, 54] })], chairF(100), note(150, 36), 0.6),

    // Stretches and breathing (extra)
    neck: P("Slow neck turns, left and right", [sitF(100, { head: [-5, -11] }), sitF(100, { head: [5, -11] })], chairF(100), arrow([80, 30], [70, 30], SKY) + arrow([120, 30], [130, 30], SKY), 3),
    shoulders: P("Slow shoulder rolls", [sitF(100), sitF(100, { neck: [100, 50], a1: [[87, 64], [90, 82]], a2: [[113, 64], [110, 82]] })], chairF(100), `<circle cx="80" cy="56" r="8" fill="none" stroke="${SKY}" stroke-width="2" stroke-dasharray="4 3"/><circle cx="120" cy="56" r="8" fill="none" stroke="${SKY}" stroke-width="2" stroke-dasharray="4 3"/>`, 2),
    wrists: P("Wrist circles and finger spreads", [sitF(100, { a1: [[88, 72], [94, 62]], a2: [[112, 72], [106, 62]] }), sitF(100, { a1: [[88, 72], [92, 60]], a2: [[112, 72], [108, 60]] })], chairF(100),
      `<circle cx="93" cy="60" r="5" fill="none" stroke="${HOT}" stroke-width="2"/><circle cx="107" cy="60" r="5" fill="none" stroke="${HOT}" stroke-width="2"/>`, 1.2),
    ankles: P("Point and flex the foot", [sitS(78, { l1: [[102, 88], [124, 96]], foot1: [132, 100] }), sitS(78, { l1: [[102, 88], [124, 96]], foot1: [128, 88] })], chair(68), "", 1.6),
    twist: P("Gentle twist, holding the chair back", [sitF(100), sitF(100, { neck: [97, 54], head: [-4, -11], a1: [[86, 66], [78, 76]], a2: [[110, 66], [90, 74]] })], chairF(100), "", 4),
    hamstring: P("Heel on the floor, lean forward a little", [sitS(76, { l1: [[100, 88], [126, 112]], foot1: [128, 104] }), sitS(76, { neck: [86, 58], head: [5, -10], a1: [[94, 72], [108, 90]], l1: [[100, 88], [126, 112]], foot1: [128, 104] })], chair(66), "", 4),
    leanForward: P("Lean forward gently over your knees", [sitS(80), sitS(80, { neck: [96, 64], head: [5, -9], a1: [[100, 80], [104, 100]], a2: [[98, 81], [102, 101]] })], chair(70), "", 4),
    chest: P("Hands clasped behind, open the chest", [standS(96, { a1: [[94, 62], [86, 78]], a2: [[92, 62], [86, 78]] }), standS(96, { neck: [98, 44], a1: [[92, 62], [80, 80]], a2: [[90, 62], [80, 80]] })], "", "", 4),
    backBend: P("Hands on hips, lean back gently", [standS(96, { a1: [[106, 66], [100, 76]], a2: [[86, 66], [92, 76]] }), standS(96, { neck: [92, 45], head: [1, -11], a1: [[102, 66], [99, 76]], a2: [[84, 66], [92, 76]] })], "", "", 4),
    hipStretch: P("Split stance at the chair, hip stretch", [standS(96, { a1: [[106, 58], [124, 62]], l1: [[104, 98], [110, 118]], l2: [[90, 98], [78, 118]] }), standS(98, { hip: [98, 80], a1: [[108, 58], [124, 62]], l1: [[108, 98], [110, 118]], l2: [[90, 100], [78, 118]] })], chair(126), "", 4),
    belly: P("Hands on the belly, slow breaths", [sitF(100, { a1: [[88, 74], [98, 80]], a2: [[112, 74], [102, 80]] }), sitF(100, { neck: [100, 52], a1: [[86, 74], [97, 80]], a2: [[114, 74], [103, 80]] })], chairF(100), breath(150, 50, 4), 4),
    laughWalk: P("Walk round and greet people with a laugh", walk(80), "", figAt([standF(160, { a1: [[148, 48], [140, 34]] }), standF(160, { a1: [[148, 48], [144, 32]] })], 1.4, { col: SKY }) + pulse(100, 22, "Ha ha!", 1.4), 1.4),
    stepStretch: P("Heel on a low step, lean forward", [standS(80, { l1: [[94, 96], [110, 104]], foot1: [114, 98] }), standS(82, { neck: [90, 48], l1: [[96, 96], [110, 104]], foot1: [114, 98] })], step(100, 40), "", 4),
  };

  // A key can carry a caption: "swap|Change legs" shows the swap picture with "Change legs" above it.
  function render(spec, still) {
    const [key, say] = String(spec).split("|");
    const f = ART[key];
    if (!f) return "";
    const body = !f.poses.length ? "" : still ? draw([shapes(f.poses[0])], f.dur) : draw(f.poses.map(shapes), f.dur);
    let props = f.before + body + f.after;
    if (still) props = props.replace(/<animate[^>]*\/>/g, "").replace(/<animateMotion[^>]*\/>/g, "").replace(/<animateTransform[^>]*\/>/g, "");
    const top = say ? 26 : 0;
    const cap = say ? `<rect x="4" y="-24" width="192" height="22" rx="11" fill="${SUN}"/><text x="100" y="-8.5" font-size="13" font-weight="700" fill="${INK}" font-family="sans-serif" text-anchor="middle">${say.replace(/&/g, "&amp;").replace(/</g, "&lt;")}</text>` : "";
    return `<svg viewBox="0 ${-top} 200 ${132 + top}" role="img" aria-label="${f.label}${say ? ": " + say.replace(/"/g, "&quot;") : ""}" class="fig">` + cap +
      `<line x1="14" y1="121" x2="186" y2="121" stroke="${PROP}" stroke-width="2"/>` + props + `</svg>`;
  }
  // People who ask their phone for less motion get the still picture everywhere.
  const calm = () => typeof window !== "undefined" && window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const api = (key) => render(key, calm());
  api.still = (key) => render(key, true);
  api.label = (spec) => { const [key, say] = String(spec).split("|"); return ART[key] ? ART[key].label + (say ? ": " + say : "") : ""; };
  api.has = (spec) => !!ART[String(spec).split("|")[0]];
  api.keys = () => Object.keys(ART);
  return api;
})();

if (typeof module !== "undefined") module.exports = { FIG };
