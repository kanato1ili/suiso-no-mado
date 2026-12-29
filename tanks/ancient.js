/* 古代の海。約5億年前、カンブリア紀の海の底（バージェス頁岩の生きもの）。1 = 20cm。小さな生きものは、見えるように大きめに作る */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise, rnd } = Tank, PI = Math.PI, W = 15, D = 7, Z = 3.5, SURF = 8;
  const ground = (x, z) => .30 + Math.pow((Z - z) / D, 2) * .75 + ss(3.2, 0, Math.hypot(x + 5.6, (z + .8) * 1.1)) * .55 + ss(3, 0, Math.hypot(x - 5.4, (z + 1.2) * 1.1)) * .6 + (noise(x * .9, 5, z * .9) - .5) * .22 + (noise(x * 2.6, 1, z * 2.6) - .5) * .06;

  /* ── 形を作る部品 ── aQ=(部品の種類, 根元から先 0〜1, 何番目, 左右)、aP=動かすときの付け根。
     種類: 0 胴 1 ひれ 2 丸まる付属肢 3 目 4 尾の扇 5 足 6 触角 7 とげ 8 えら */
  function mold() {
    const pos = [], key = [], q = [], h = [], idx = [], C = Fish.Builder().curve;
    const V = (p, u, v, part, w, o, t) => { pos.push(p[0], p[1], p[2]); key.push(u, v, part, w); q.push(o.type || 0, t, o.id || 0, o.side || 0); h.push(...(o.h || [0, 0, 0])); return pos.length / 3 - 1; };
    const skin = (rows, loop) => { for (let i = 0; i < rows.length - 1; i++) for (let j = 0, n = rows[i].length; j < (loop ? n : n - 1); j++) { const k = (j + 1) % n; idx.push(rows[i][j], rows[i][k], rows[i + 1][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]); } };
    return {
      C,
      sheet(f, n, m, o = {}) { const rows = []; for (let i = 0; i <= n; i++) { const r = []; for (let j = 0; j <= m; j++) { const s = i / n, t = j / m, p = f(s, t); r.push(V(p, .5 - p[0], t, o.part === undefined ? 1 : o.part, s, o, o.t === undefined ? t : o.t)); } rows.push(r); } skin(rows); },
      /* 管。r(t) は [上下, 左右] の太さ */
      tube(f, r, n, ns, o = {}) {
        const rows = [], T = new THREE.Vector3(), B = new THREE.Vector3(), N = new THREE.Vector3(), up = new THREE.Vector3(), e = 1e-3;
        for (let i = 0; i <= n; i++) { const t = i / n, p = f(t), a = f(Math.max(0, t - e)), b = f(Math.min(1, t + e)), w = [].concat(r(t)), row = []; T.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize(); up.set(0, 1, 0); if (Math.abs(T.y) > .93) up.set(1, 0, 0); B.crossVectors(T, up).normalize(); N.crossVectors(B, T);
          for (let j = 0; j < ns; j++) { const g = j / ns * PI * 2, y = Math.sin(g) * w[0], z = Math.cos(g) * (w[1] === undefined ? w[0] : w[1]); row.push(V([p[0] + N.x * y + B.x * z, p[1] + N.y * y + B.y * z, p[2] + N.z * y + B.z * z], .5 - p[0], Math.sin(g), 0, j / ns, o, o.t === undefined ? t : o.t(t))); } rows.push(row); } skin(rows, true); },
      ball(c, r, o = {}, n = 8, m = 12) { const rows = []; for (let i = 0; i <= n; i++) { const a = i / n * PI, w = []; for (let j = 0; j < m; j++) { const g = j / m * PI * 2; w.push(V([c[0] + Math.sin(a) * Math.cos(g) * r[0], c[1] + Math.cos(a) * r[1], c[2] + Math.sin(a) * Math.sin(g) * r[2]], .5 - c[0], Math.cos(a), 0, j / m, o, i / n)); } rows.push(w); } skin(rows, true); },
      done(env) { const g = new THREE.BufferGeometry(), F = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); F('position', pos, 3); if (env) { const y = [], v = []; for (let i = 0; i < pos.length / 3; i++) { y.push(Math.max(0, pos[i * 3 + 1]) * env); v.push(key[i * 4 + 3], q[i * 4 + 1]); } F('aH', y, 1); F('aV', v, 2); } else { F('aK', key, 4); F('aQ', q, 4); F('aP', h, 3); } g.setIndex(idx); g.computeVertexNormals(); return g; }
    };
  }
  const L3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), arc = (...p) => { const c = new THREE.CatmullRomCurve3(p.map(v => new THREE.Vector3(...v))); return t => { const v = c.getPoint(t); return [v.x, v.y, v.z]; }; }, spike = (r, p = 1) => t => r * Math.max(.04, 1 - Math.pow(t, p)), LR = f => { f(-1); f(1); };
  /* 木の葉形のひれ。付け根 (x, y, z)、長さ l、根元の幅の半分 w */
  const flap = (b, x, y, z, l, w, side, o, sweep = .5, drop = .10, n = 7, m = 7) => b.sheet((s, t) => [x + w * (1 - 2 * s) * 1.18 * Math.sqrt(Math.max(0, 1 - Math.pow(t, 4.2))) - l * t * (.10 + sweep * t), y + (.5 - s) * w * .5 - l * drop * t * (.4 + t), side * (z + l * t * (1 - .05 * t))], n, m, { type: 1, side, h: [x, y, side * z], ...o });

  const shape = {
    anomalocaris() {
      const b = mold(), rz = [.036, .054, .046, .054, .072, .082, .081, .074, .064, .054, .043, .032, .022], ry = [.028, .043, .037, .040, .046, .048, .046, .042, .037, .032, .027, .022, .016], X = u => .475 - u * .845, yc = u => .012 * Math.sin(PI * u), U = x => (.475 - x) / .845, end = u => Math.sqrt(Math.max(0, Math.min(1, u / .035, (1.012 - u) / .035)));
      b.tube(t => [X(t), yc(t), 0], t => [b.C(ry, t) * end(t) * (1 + .035 * Math.sin((X(t) - .25) / .049 * PI * 2) * ss(.2, .3, t)), b.C(rz, t) * end(t)], 90, 22);
      const len = [.135, .168, .190, .197, .192, .181, .167, .151, .133, .115, .097, .079, .060];
      LR(q => {
        for (let i = 0; i < 3; i++) { const x = .352 - i * .030; flap(b, x, -.012, b.C(rz, U(x)) * .82, .048 + i * .012, .020, q, { id: i }, .3, .15, 4, 4); }
        for (let i = 0; i < 13; i++) { const x = .250 - i * .0475; flap(b, x, -.008 + yc(U(x)), b.C(rz, U(x)) * .80, len[i], .037 - i * .0008, q, { id: i + 3 }, .42, .10, 10, 10); }
        for (let i = 0; i < 12; i++) { const x = .262 - i * .0475, u = U(x), w = b.C(rz, u), y = b.C(ry, u); b.sheet((s, t) => { const z = .006 + s * w * .80; return [x - t * .050, yc(u) + y * Math.sqrt(1 - Math.pow(z / w, 2)) + .003 + .009 * t * (1 - s * .4), q * z]; }, 8, 2, { type: 8, side: q, id: i }); }
        // 尾の扇。左右3枚ずつ
        for (let i = 0; i < 3; i++) { const a = .30 + i * .36, l = .175 - i * .022, x = -.318 - (2 - i) * .014; b.sheet((s, t) => { const w = .030 * Math.sin(PI * Math.pow(t * .93 + .07, .7)) * (1 - 2 * s) + 0; return [x - l * t * .86 + w * .55, .006 + Math.sin(a) * l * t * .95 + w * .5, q * (.010 + Math.cos(a) * l * t * .62) - q * w * .15]; }, 6, 8, { type: 4, id: i, side: q, h: [x, .006, q * .01] }); }
        // 柄のある大きな目
        const ex = .418, e = [ex - .006, .034, q * .098]; b.tube(arc([ex, .012, q * .030], [ex, .026, q * .062], e), t => .013 + .004 * t, 6, 10, { type: 0 }); b.ball([e[0], e[1] + .004, e[2] + q * .014], [.037, .030, .032], { type: 3, side: q }, 12, 18);
        // 前の付属肢。まっすぐに作り、着色器で曲げる。節ごとに、内側へ1対のとげ
        const h = [.452, -.020, q * .027], l = .42, o = { type: 2, side: q, h }, R = t => .0205 * (1 - .74 * Math.pow(t, .9)); b.tube(t => [h[0] + l * t, h[1], h[2]], t => { const j = Math.abs(((t * 14) % 1) - .5) * 2, r = R(t) * (1 - .20 * Math.pow(j, 5)) * (t > .99 ? .1 : 1); return [r * 1.3, r]; }, 70, 10, o);
        for (let i = 1; i < 14; i++) { const t = (i + .5) / 14, e2 = (i % 2 ? .062 : .040) * (1 - .55 * t), x = h[0] + l * t; for (const z of [-1, 1]) { b.tube(arc([x, h[1] - R(t), h[2] + z * R(t) * .4], [x + .004, h[1] - R(t) - e2 * .5, h[2] + z * (R(t) * .5 + .003)], [x + .012, h[1] - R(t) - e2, h[2] + z * R(t) * .6]), spike(.0042), 4, 4, { ...o, id: 1, t: () => t }); for (const k of [.4, .65]) b.tube(t2 => [x + .004 + .013 * t2, h[1] - R(t) - e2 * k - .004 * t2, h[2] + z * R(t) * .55], spike(.0022), 1, 3, { ...o, id: 1, t: () => t }); } }
      });
      b.sheet((s, t) => [-.352 - t * .075, .010 + t * .030, (s - .5) * .044 * Math.sin(PI * (t * .85 + .15))], 4, 5, { type: 4, id: 3, h: [-.35, .01, 0] });
      b.ball([.435, .040, 0], [.050, .015, .044], { type: 9 }, 8, 18); b.ball([.408, -.036, 0], [.034, .014, .034], { type: 10 }, 8, 24);
      return b.done();
    },
    opabinia() {
      const b = mold(), R = t => Math.sqrt(Math.max(0, Math.min(1, t / .05, (1.01 - t) / .05))) * (.052 - .026 * Math.pow(t, 1.8)), X = t => .40 - t * .74, yc = t => .018 * Math.sin(PI * t);
      b.tube(t => [X(t), yc(t), 0], t => { const s = 1 + .05 * Math.sin((X(t) - .30) / .042 * PI * 2) * ss(.1, .2, t); return [R(t) * .92 * s, R(t) * s]; }, 80, 18);
      LR(q => {
        for (let i = 0; i < 15; i++) { const x = .300 - i * .042, t = (.40 - x) / .74; flap(b, x, yc(t) - R(t) * .35, R(t) * .78, .118 * (1 - .035 * Math.pow(Math.abs(i - 4), 1.25) * .6), .030, q, { id: i }, .30, .62, 7, 7); }
        for (let i = 0; i < 3; i++) { const a = .75 - i * .22, l = .150 - i * .02, x = -.300 + i * .022; b.sheet((s, t) => { const w = .026 * Math.sin(PI * Math.pow(t * .93 + .07, .75)) * (1 - 2 * s); return [x - l * t * .62 + w * .7, .010 + Math.sin(a) * l * t + w * .4, q * (.008 + Math.cos(a) * l * t * .75)]; }, 5, 7, { type: 4, id: i, side: q, h: [x, .01, q * .008] }); }
        b.tube(t => [.352 - .010 * t, .035 + .038 * t, q * (.030 + .026 * t)], t => .0085, 4, 8); b.ball([.341, .078, q * .059], [.023, .021, .023], { type: 3 }, 10, 14);
        b.tube(t => [.388 + .010 * t, .026 + .030 * t, q * (.014 + .008 * t)], t => .0075, 4, 8); b.ball([.400, .061, q * .024], [.018, .017, .017], { type: 3 }, 10, 14);
        // 管の先の、はさみ。向かい合う2本に、内向きのとげ
        const h = [.372, -.026, 0], o = { type: 2, h, side: q, id: 1 }, x0 = h[0] + .34; b.tube(arc([x0 - .012, h[1], 0], [x0 + .018, h[1] + q * .024, 0], [x0 + .050, h[1] + q * .022, 0], [x0 + .078, h[1] + q * .007, 0]), t => .0085 * (1 - .8 * t), 9, 8, { ...o, t: t => 1 + t }); for (let i = 0; i < 5; i++) { const t = .3 + i * .15, x = x0 + .008 + t * .064; b.tube(k => [x + .008 * k, h[1] + q * (.022 - Math.abs(t - .5) * .018 - .013 * k), 0], spike(.0032), 1, 4, { ...o, t: () => 1 + t }); }
      });
      b.tube(t => [.345, .045 + .036 * t, 0], t => .0075, 4, 8); b.ball([.345, .090, 0], [.019, .018, .019], { type: 3 }, 10, 14);
      { const h = [.372, -.026, 0]; b.tube(t => [h[0] + .34 * t, h[1], 0], t => .0165 * (1 - .28 * t) * (1 + .09 * Math.sin(t * 110)), 96, 9, { type: 2, h, id: 0 }); }
      return b.done();
    },
    hallucigenia() {
      const b = mold(), line = arc([.50, -.045, 0], [.44, .005, 0], [.36, .052, 0], [.26, .070, 0], [.10, .050, 0], [-.10, .062, 0], [-.30, .046, 0], [-.44, .020, 0]);
      b.tube(line, t => { const e = Math.sqrt(Math.max(0, Math.min(1, t / .03, (1.005 - t) / .04))); return (.020 + .007 * Math.sin(PI * clamp((t - .15) / .8, 0, 1)) + .006 * ss(.16, .05, t) + .0032 * Math.cos((t - .325) / .0905 * PI * 2) * ss(.25, .32, t)) * e; }, 64, 11);
      LR(q => {
        for (let i = 0; i < 7; i++) { const t = .325 + i * .0905, p = line(t), k = [.8, .95, 1, 1.02, 1, .92, .78][i]; b.tube(arc([p[0], p[1] + .014, q * .012], [p[0] - .012, p[1] + .13 * k, q * .046], [p[0] - .040, p[1] + .27 * k, q * .078]), t2 => .0125 * Math.max(.05, 1 - t2), 6, 7, { type: 7, side: q, id: i, h: [p[0], p[1], 0] }); }
        for (let i = 0; i < 8; i++) { const p = line(Math.min(.97, .325 + i * .0905)), h = [p[0], p[1] - .012, q * .014], y = -.147, dx = i > 5 ? -.03 : 0; b.tube(arc(h, [p[0] + .012 + dx * .4, p[1] - .055, q * .058], [p[0] + dx, (p[1] + y) * .5 - .03, q * .068], [p[0] + .006 + dx, y + .008, q * .076], [p[0] + .024 + dx, y, q * .078]), t => .0080 * (1 - .45 * t), 9, 6, { type: 5, side: q, id: i, h }); }
        for (let i = 0; i < 3; i++) { const p = line(.10 + i * .065), h = [p[0], p[1] - .012, q * .010]; b.tube(arc(h, [p[0] + .02, p[1] - .055, q * .036], [p[0] + .030, p[1] - .105 + i * .008, q * .044]), t => .0048 * (1 - .5 * t), 7, 6, { type: 5, side: q, id: i + 9, h }); } b.ball([.470, -.010, q * .014], [.0045, .0045, .003], { type: 3 }, 5, 6);
      });
      return b.done();
    },
    wiwaxia() {
      const b = mold(), a = .44, c = .27, H = .25, y0 = -.15, on = (e, g) => { const k = Math.pow(Math.cos(e), .8); return new THREE.Vector3(a * k * Math.cos(g), y0 + H * Math.sin(e), c * k * Math.sin(g)); }; b.ball([0, y0 + .005, 0], [a * .97, H * .96, c * .97], {}, 12, 24);
      const N = new THREE.Vector3(), T = new THREE.Vector3(), B = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), back = new THREE.Vector3(-1, 0, 0);
      for (let j = 6; j >= 0; j--) { const e = .05 + j * .205, n = Math.round(30 * Math.pow(Math.cos(e), .8)) + 4; for (let i = 0; i < n; i++) { const g = (i + (j % 2) * .5) / n * PI * 2, p = on(e, g); N.set(p.x / (a * a), (p.y - y0) / (H * H), p.z / (c * c)).normalize(); T.copy(back).multiplyScalar(.55 + j * .16).addScaledVector(up, -.9 + j * .06); T.addScaledVector(N, -T.dot(N)).normalize(); B.crossVectors(N, T); const l = .150 - j * .004, w = .040 - j * .0012, r = (noise(i * 3.1, j * 7.7, 2) - .5) * .4;
          b.sheet((s, t) => { const v = p.clone().addScaledVector(T, l * (t - .22)).addScaledVector(B, (2 * s - 1) * w * Math.sin(PI * Math.pow(t * .9 + .08, .75)) + r * l * t * .4).addScaledVector(N, .008 + .030 * t + .014 * (1 - Math.pow(2 * s - 1, 2)) - .035 * t * t); return [v.x, Math.max(v.y, -.148), v.z]; }, 4, 4, { type: 8, id: i, side: r, part: 0 }); } }
      LR(q => { for (let i = 0; i < 9; i++) { const f = i / 8, x = .27 - f * .56, k = [.42, .66, .88, 1, .74, 1.02, .92, .68, .44][i], p = [x, y0 + H * .80 * Math.sqrt(1 - x * x / .24), q * .095], l = .50 * k; b.sheet((s, t) => [p[0] - l * t * (.18 + .42 * f * t) + (1 - 2 * s) * .019 * (1 - Math.pow(t, 2.2)) , p[1] + l * t * (.95 - .10 * t), p[2] + q * l * (.20 * t + .20 * t * t) + q * .006 * (1 - Math.pow(2 * s - 1, 2))], 4, 9, { type: 7, id: i, side: q, h: p, part: 0 }); } });
      return b.done();
    },
    marrella() {
      const b = mold(); b.tube(t => [.33 - t * .76, .004 - .035 * t * t, 0], t => { const r = (.034 * (1 - .78 * t)) * (1 + .12 * Math.sin(t * 20 * PI * 2)); return t > .99 ? .002 : [r * .8, r]; }, 34, 6); b.ball([.350, .008, 0], [.075, .034, .052], {}, 8, 12);
      LR(q => {
        b.tube(arc([.375, .012, q * .030], [.33, .040, q * .125], [.16, .062, q * .205], [-.06, .066, q * .225], [-.27, .050, q * .195]), t => [.0115 * (1 - .88 * t), .0185 * (1 - .88 * t)], 11, 5, { type: 7, side: q }); b.tube(arc([.330, .030, q * .016], [.20, .078, q * .050], [-.05, .100, q * .078], [-.36, .078, q * .070]), t => [.0115 * (1 - .88 * t), .0165 * (1 - .88 * t)], 10, 5, { type: 7, side: q });
        const h = [.400, -.006, q * .020]; b.tube(arc(h, [.50, .010, q * .055], [.62, .0, q * .115], [.70, -.03, q * .19]), t => .0058 * (1 - .75 * t), 10, 3, { type: 6, side: q, h }); flap(b, .365, -.012, .034, .15, .017, q, { id: 0, type: 1 }, .1, .2, 3, 5);
        for (let i = 0; i < 17; i++) { const x = .275 - i * .039, k = 1 - Math.pow(i / 17, 1.6) * .80, y = -.012 - .03 * (i / 17) * (i / 17), g = [x, y, q * .022]; b.tube(arc(g, [x + .010, y - .035 * k, q * (.022 + .062 * k)], [x - .006, y - .085 * k, q * (.022 + .085 * k)]), t => .0055 * (1 - .7 * t), 3, 3, { type: 5, side: q, id: i, h: g }); b.sheet((s, t) => [x - s * .024 - .055 * k * t, y + .004 - .020 * k * t, q * (.022 + .110 * k * t)], 2, 3, { type: 1, side: q, id: i + 3, h: g }); }
      });
      return b.done();
    },
    olenoides() {
      const b = mold(), wd = t => .285 * (t < .30 ? Math.pow(Math.max(0, 1 - Math.pow((.30 - t) / .30, 2.1)), .5) : t < .68 ? 1 - .05 * (t - .30) / .38 : .95 * Math.pow(Math.max(0, 1 - Math.pow((t - .68) / .345, 2.3)), .5)), X = t => .46 - .92 * t, seg = t => t < .32 ? 0 : t < .68 ? (t - .32) / .36 * 7 % 1 : Math.min(5.99, (t - .68) / .30 * 6) % 1;
      const top = (t, k) => { const a = Math.abs(k), g = t < .32, ax = g ? ss(.42, .33, a) * ss(.045, .085, t) : ss(.40, .29, a) * ss(1.0, .93, t), e = seg(t), m = g ? 0 : t < .68 ? 1 : .55; let y = -.066 + .062 * Math.pow(Math.max(0, 1 - Math.pow(a, 2.4)), .6) * (g ? ss(.0, .16, t) : 1 - .35 * ss(.8, 1, t)) + ax * (g ? .036 : .030 - .010 * ss(.7, 1, t)); y += m * (.0085 * (e - .5) - .010 * ss(.12, .0, Math.abs(e - .06))) * ss(1, .85, a); if (g) y -= .012 * ax * ss(.02, 0, Math.abs(t - .275)) + .006 * ss(.03, 0, Math.abs(a - .40)) * ss(.05, .1, t); return y; };
      b.sheet((s, t) => { const k = 2 * s - 1; return [X(t) - .035 * k * k * ss(.2, .32, t) * (1 - ss(.7, 1, t) * .5), top(t, k), k * wd(t)]; }, 32, 66, { part: 0, type: 8 });
      LR(q => {
        const spine = (t, k, l, back, r = .012) => { const x = X(t) - .035 * k * k, z = q * wd(t) * k; b.tube(arc([x + .01, -.064, z * .97], [x - l * back * .5, -.068, z + q * l * (1 - back) * .55], [x - l * back, -.076, z + q * l * (1 - back) * .75]), t2 => [r * .5 * (1 - .92 * t2), r * (1 - .92 * t2)], 5, 6, { type: 7, side: q }); };
        spine(.29, .97, .27, .93, .021); for (let i = 0; i < 7; i++) spine(.345 + i * .0514, .98, .085 + i * .012, .80, .014); for (let i = 0; i < 5; i++) { const t = .73 + i * .052; spine(t, .97, .15 - i * .008, .90 + i * .015, .012); }
        b.ball([.255, -.012, q * .128], [.034, .016, .013], { type: 3 }, 6, 10);
        const h = [.43, -.085, q * .045]; b.tube(arc(h, [.56, -.075, q * .10], [.68, -.05, q * .22], [.66, -.045, q * .38], [.52, -.06, q * .50]), t => .0068 * (1 - .75 * t), 24, 5, { type: 6, side: q, h }); const c = [-.43, -.09, q * .035]; b.tube(arc(c, [-.55, -.085, q * .06], [-.70, -.10, q * .12]), t => .0055 * (1 - .75 * t), 10, 5, { type: 6, side: q, h: c });
        for (let i = 0; i < 12; i++) { const x = .30 - i * .058, w = wd(.5 - x / .92) , g = [x, -.085, q * .06]; b.tube(arc(g, [x + .012, -.082, q * w * .80], [x + .004, -.112, q * (w + .045)], [x - .008, -.148, q * (w + .062)]), t => .0085 * (1 - .65 * t), 6, 5, { type: 5, side: q, id: i, h: g }); }
      });
      return b.done();
    },
    pikaia() {
      const b = mold(), ry = [.010, .017, .028, .040, .048, .052, .052, .048, .040, .028, .008], R = t => b.C(ry, t); b.tube(t => [.47 - .97 * t, 0, 0], t => { const e = Math.sqrt(Math.min(1, t / .02 + .02)); return [R(t) * e, R(t) * .36 * e + .001]; }, 60, 12);
      for (const q of [-1, 1]) b.sheet((s, t) => { const u = .30 + s * .70; return [.47 - .97 * u - t * .012, q * (R(u) * .93 + t * .024 * Math.pow(Math.sin(PI * Math.min(1, s * .85 + .1)), .7)), 0]; }, 22, 2, { type: 1, id: 0 });
      LR(q => { const h = [.465, .004, q * .004]; b.tube(arc(h, [.50, .018, q * .018], [.535, .024, q * .034]), t => .0038 * (1 - .6 * t), 6, 5, { type: 6, side: q, h }); }); return b.done();
    }
  };

  /* ── 動き ── 付け根のまわりに回す。隣どうしの時間を少しずつずらすと、波が体を伝わる */
  const VH = 'attribute vec4 aQ; attribute vec3 aP; varying vec3 vO; varying vec4 vQ;\nvec3 rX(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(p.x,c*p.y-s*p.z,s*p.y+c*p.z);} vec3 rZ(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x-s*p.y,s*p.x+c*p.y,p.z);} vec3 rY(vec3 p,float a){float c=cos(a),s=sin(a);return vec3(c*p.x+s*p.z,p.y,c*p.z-s*p.x);}\n';
  const move = ({ flap: [am, k, lag] = [.4, .6, 1], curl = ['3.', '0.', '0.'], leg = [.5, .9], tail = .12, more = '' }) => `vO=position; vQ=aQ; float gp=floor(aI.x)/20.; vSeed=fract(aI.x); vec3 d=position-aP,nn=normal; float ty=floor(aQ.x+.5),t=aQ.y,id=aQ.z,sd=aQ.w,ph=aI.y,am=aI.w;
    if(ty==1.){ float a=${am.toFixed(3)}*(.55+.45*min(am,1.3))*sin(ph-id*${k.toFixed(3)}-t*${lag.toFixed(3)})*(.55+.45*t); d=rX(d,-sd*a); nn=rX(nn,-sd*a); float b=.16*cos(ph-id*${k.toFixed(3)}); d.x+=b*abs(d.z)*.6; }
    else if(ty==2.){ float K=${curl[0]}; if(abs(K)<.05) K=.05; float a0=${curl[1]},a=a0+K*d.x,c=cos(a),s=sin(a); float lz=d.x*d.x*(${curl[2]}); d=vec3((s-sin(a0))/K+s*d.y,(c-cos(a0))/K+c*d.y,d.z+lz); nn=vec3(c*nn.x+s*nn.y,c*nn.y-s*nn.x,nn.z); }
    else if(ty==4.){ float a=${tail.toFixed(3)}*sin(ph*.7-id*.6-t*1.5); d=rX(d,-sd*a); d=rZ(d,a*.6); nn=rX(nn,-sd*a); }
    else if(ty==5.){ float g=ph-id*${leg[1].toFixed(3)}+sd*1.57,a=${leg[0].toFixed(3)}*min(am,1.)*sin(g); d=rZ(d,a*(.4+.6*t)); d.y*=1.-.22*min(am,1.)*max(0.,cos(g))*t; }
    else if(ty==6.){ d=rY(d,sd*(.10*sin(uT*1.3+vSeed*30.+sd)+.09*sin(uT*2.9-t*2.5+vSeed*9.))*t); d.y+=.05*t*t*sin(uT*1.7-t*2.+sd*1.2+vSeed*20.); }
    ${more} transformed+=aP+d-position;
    #ifdef PHONG
    vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*nn));
    #endif
`;
  const FH = 'varying vec3 vO; varying vec4 vQ; float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 h=fract(sin(a)*43758.5453),k=fract(sin(a+113.)*43758.5453);vec4 m=mix(h,k,f.z);vec2 q=mix(m.xz,m.yw,f.x);return mix(q.x,q.y,f.y);}\n';
  const PRE = 'float ty=floor(vQ.x+.5),t=vQ.y,id=floor(vQ.z+.5),g1=n3(vO*13.+seed*20.),g2=n3(vO*41.+seed*7.); if(part>.5){ v*=.88; rib=mix(rib,.6,.35); }';
  const EYE = 'if(ty==3.){ vec2 fq=vec2(w*34.,v*9.); fq.x+=.5*mod(floor(fq.y),2.); float fc=length(fract(fq)-.5); col=mix(vec3(.030,.026,.030),vec3(.10,.060,.035),sm(.55,.1,fc)*sm(.6,.2,fwidth(fq.x))); sheen=2.2; alpha=1.; glow=vec3(0.); }';
  /* 色は化石から分からないので想像。今の海のシャコやエビ、イカを手がかりにした */
  const SKIN = {
    anomalocaris: `${PRE} float bd=sm(.30,.62,sin((vO.x-.2505)/.0475*6.2832)*.5+.5); col=mix(vec3(.50,.125,.040),vec3(.185,.036,.022),sm(.0,.85,v)); col=mix(col,col*.55,bd*sm(-.2,.4,v)*.7); col=mix(col,vec3(.78,.60,.42),sm(.0,-.65,v)*.9); col=mix(col,vec3(.86,.62,.34),sm(.60,.72,g2)*sm(.1,.5,v)*.55); sheen=.55; bumpH=(g2*.004+bd*.004)*LEN;
      if(ty==1.){ col=mix(vec3(.52,.110,.035),vec3(.88,.42,.17),sm(.05,.85,v)); float ln=sm(.55,.95,sin(w*30.)*.5+.5)*sm(.9,.2,v); col=mix(col,vec3(.24,.040,.030),ln*.55); float ed=sm(.62,.86,v+.10*(g1-.5)); col=mix(col,vec3(.10,.085,.15),ed*.80); col=mix(col,vec3(.96,.80,.52),sm(.70,.76,g2)*sm(.7,.4,v)*.7); alpha=mix(.96,.74,v); glow=col*.10; sheen=.6; }
      if(ty==8.){ col=mix(vec3(.40,.130,.080),vec3(.74,.40,.28),rib)*(.60+.55*v); alpha=.94; glow=col*.03; sheen=.2; }
      if(ty==4.){ col=mix(vec3(.46,.090,.032),vec3(.90,.50,.22),v); col=mix(col,vec3(.10,.085,.15),sm(.60,.80,v)); alpha=mix(.97,.80,v); glow=col*.08; }
      if(ty==2.){ float pj=abs(fract(t*14.)-.5)*2.; col=mix(vec3(.60,.160,.050),vec3(.30,.060,.030),sm(-.2,.8,v)); col=mix(col,vec3(.93,.72,.46),sm(.62,.98,pj)*.75); if(id>.5) col=vec3(.88,.66,.44); sheen=.8; }
      if(ty==9.){ col=mix(vec3(.42,.085,.035),vec3(.80,.50,.26),sm(.62,.35,abs(v))*.6+.3*g2); sheen=1.; } if(ty==10.){ float pl=sm(.80,.95,cos(w*6.2832*16.)); col=mix(vec3(.62,.44,.32),vec3(.20,.10,.08),pl*sm(.95,.3,abs(v))); col=mix(col,vec3(.05,.02,.02),sm(-.90,-.97,v)); } ${EYE}`,
    opabinia: `${PRE} float bd=sm(.35,.70,sin((vO.x-.30)/.042*6.2832)*.5+.5); col=mix(vec3(.105,.255,.260),vec3(.040,.105,.135),sm(-.1,.8,v)); col=mix(col,vec3(.62,.66,.52),sm(-.1,-.7,v)*.85); col=mix(col,vec3(.80,.52,.20),bd*sm(.2,.7,v)*.45); sheen=.6; bumpH=(bd*.006+g2*.003)*LEN;
      if(ty==1.){ col=mix(vec3(.10,.260,.270),vec3(.86,.50,.26),sm(.25,.9,v)); col=mix(col,vec3(.90,.80,.62),sm(.5,1.,sin(w*52.)*.5+.5)*sm(.7,.2,v)*.35); alpha=mix(.96,.78,v); glow=col*.07; } if(ty==4.){ col=mix(vec3(.10,.24,.26),vec3(.90,.52,.24),v); alpha=.92; glow=col*.07; }
      if(ty==2.){ col=mix(vec3(.80,.50,.28),vec3(.45,.20,.12),sm(-.2,.8,v))*(.78+.3*sin(t*110.)*step(t,1.)); if(id>.5)col=vec3(.50,.17,.085); sheen=.6; } ${EYE}`,
    hallucigenia: `${PRE} col=mix(vec3(.60,.42,.40),vec3(.34,.20,.235),sm(-.2,.8,v)); col=mix(col,vec3(.80,.66,.56),sm(.50,.68,g2)*.4); sheen=.4; bumpH=g2*.003*LEN; if(ty==7.){ float nst=sm(.75,1.,fract(t*3.3)); col=mix(vec3(.10,.075,.085),vec3(.52,.40,.30),sm(.05,.95,t)); col*=1.-.35*nst; sheen=1.1; } if(ty==5.){ col=mix(vec3(.62,.44,.42),vec3(.80,.60,.50),t); col=mix(col,vec3(.10,.06,.06),sm(.90,.95,t)); } ${EYE}`,
    wiwaxia: `${PRE} col=vec3(.22,.13,.07); if(ty==8.){ float rr=sin(w*44.)*.5+.5; vec3 ir=mix(vec3(.46,.30,.10),vec3(.20,.27,.12),sm(.30,.70,g1)); ir=mix(ir,vec3(.36,.16,.27),sm(.60,.80,g2)*.55); col=ir*(.55+.35*rr)*(.60+.75*t)*(1.+vQ.w*.8); col*=1.-.5*sm(.36,.50,abs(w-.5)); sheen=.55; bumpH=rr*.003*LEN; } if(ty==7.){ float rr=sin(w*30.)*.5+.5; col=mix(vec3(.30,.19,.08),vec3(.72,.56,.32),t)*(.65+.4*rr); sheen=.5; bumpH=rr*.003*LEN; }`,
    marrella: `${PRE} col=mix(vec3(.62,.34,.24),vec3(.30,.12,.12),sm(-.2,.8,v)); sheen=.8; if(ty==7.){ vec3 ir=.5+.5*cos(6.2832*(t*1.6+v*.35+seed*.3+vec3(.0,.33,.60))); col=mix(vec3(.42,.16,.16),ir*vec3(.55,.50,.72),.50); sheen=.8; glow=ir*.02; } if(ty==1.){ col=mix(vec3(.80,.50,.40),vec3(.95,.80,.70),v); alpha=.62; glow=col*.06; } if(ty==5.||ty==6.)col=vec3(.74,.46,.34);`,
    olenoides: `${PRE} if(ty==8.){ float k=abs(w-.5)*2.,tt=t; float ax=sm(.40,.30,k); col=mix(vec3(.170,.095,.045),vec3(.300,.170,.075),g1); col=mix(col,vec3(.110,.040,.026),ax*.6); col=mix(col,vec3(.56,.36,.17),sm(.56,.70,g2)*.40); float sg=tt<.32?.5:tt<.68?fract((tt-.32)/.36*7.):fract((tt-.68)/.30*6.); float fu=sm(.16,.0,min(sg,1.-sg)); col*=1.-.55*fu*step(.32,tt)*sm(1.,.8,k); col=mix(col,vec3(.62,.50,.32),sm(.90,1.,k)*.5); sheen=.35; bumpH=g2*.0025*LEN; }
      if(ty==7.){ col=mix(vec3(.30,.21,.12),vec3(.70,.55,.34),t); sheen=1.; } if(ty==5.||ty==6.){ col=mix(vec3(.52,.36,.22),vec3(.34,.18,.12),t); sheen=.6; } ${EYE}`,
    pikaia: `${PRE} float my=fract(u*32.-abs(v)*1.3),mz=sm(.60,.25,fwidth(u*32.)); col=mix(vec3(.62,.44,.40),vec3(.33,.22,.28),sm(-.2,.8,v)); col=mix(col,vec3(.86,.72,.66),sm(.30,.0,abs(v-.35))*.45); col*=1.-.55*sm(.60,1.,my)*mz*sm(.06,.14,u); bumpH=my*.004*LEN*mz; alpha=.90; sheen=.45; glow=col*.05; if(part>.5){ col=vec3(.80,.74,.74); alpha=.5; glow=col*.06; }`
  };

  /* ── ふるまい ── */
  const base = (f, i, a) => { f.s0 = Math.min(.995, f.seed); f.g = 0; f.jolt = 0; f.seenT = a.touchN; if (f.K.off) f.x = clamp(f.x + f.K.off, -a.X + .6, a.X - .6); };
  const grip = (f, g, dt, a) => { f.g += (clamp(g, 0, 1) - f.g) * a.near(dt, 5); f.seed = f.s0 + Math.round(f.g * 20); };
  const poked = (f, a, r) => { if (f.seenT === a.touchN) return false; f.seenT = a.touchN; return Math.hypot(f.x - a.T.x, f.y - a.T.y, (f.z - a.T.z) * .6) < r; };
  /* アノマロカリス。体の向きへだけ進む大きな弧。触られると、付属肢を丸めて向き直る */
  function hunt(f, dt, a) {
    const K = f.K, X = a.X; f.seed = f.s0; a.seekFood(f, dt); const gas = a.gait(f, dt), flow = a.U.uFlow.value;
    if (poked(f, a, 4.2)) { f.jolt = 1; f.stare = 2.6; f.px = a.T.x; f.py = a.T.y; f.pz = a.T.z; }
    f.jolt = Math.max(0, f.jolt - dt * .42); f.stare -= dt; f.grab = Math.max(0, (f.grab || 0) - dt * .9);
    let tx = f.gx, ty = f.gy, tz = f.gz, v = K.v * (.45 + .55 * gas) * (.7 + .3 * a.U.uDay.value), rate = .75;
    if (f.stare > 0) { tx = f.px; ty = f.py; tz = f.pz + .3; v = f.stare > 1.9 ? -.55 : .55; rate = f.stare > 1.9 ? 0 : .85; }   // まっすぐ後ろへ引いてから、前へ進みながら向き直る
    else if (f.food) { tx = f.food.x; ty = f.food.y + .10; tz = f.food.z; v = K.v * 1.9 * (.6 + .4 * f.zeal); rate = 1.5; }
    else if (Math.hypot(tx - f.x, tz - f.z) < .8 || (f.late -= dt) < 0) { f.late = a.rnd(7, 13); const o = f.S.list.find(g => g !== f); for (let i = 0; i < 6; i++) { f.gx = clamp((a.rnd() < .6 ? a.pan : 0) + a.rnd(-1, 1) * (a.rnd() < .5 ? 2.4 : 5.5), -X + 1.7, X - 1.7); f.gz = a.rnd(-1.0, 1.7); f.gy = a.rnd(1.9, 3.5); if (Math.hypot(f.gx - f.x, f.gz - f.z) > 2 && (!o || Math.hypot(f.gx - o.gx, (f.gz - o.gz) * 1.5, f.gy - o.gy) > 1.6)) break; } }
    const e = a.wrap(Math.atan2(-(tz - f.z), tx - f.x) - f.yaw), d = Math.hypot(tx - f.x, tz - f.z) + .01; let r = clamp(e * 1.5, -rate, rate); if (f.food && Math.abs(e) > 1.1) v *= .45;
    for (const g of f.S.list) if (g !== f) { const h = Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z); if (h < 1.7) { f.gy += (f.y > g.y ? 1 : -1) * dt * .5; f.vy += (f.y > g.y ? 1 : -1) * dt * (1.7 - h) * .8; f.z += Math.sign(f.z - g.z || 1) * dt * (1.7 - h) * .25; } }
    f.w = (f.w || 0) + (r - (f.w || 0)) * a.near(dt, 2.2); f.yaw = a.wrap(f.yaw + f.w * dt); f.sp = (f.sp || 0) + (v - (f.sp || 0)) * a.near(dt, f.stare > 0 ? 4 : 1.4);
    const vy = clamp((clamp(ty, 1.45, 3.9) - f.y) * .7, -.45, .45) * (f.food ? 1.8 : 1); f.vy += (vy - f.vy) * a.near(dt, 1.8); f.vx = Math.cos(f.yaw) * f.sp; f.vz = -Math.sin(f.yaw) * f.sp;
    f.x = clamp(f.x + (f.vx + flow * .22) * dt, -X + 1, X - 1); f.z = clamp(f.z + f.vz * dt, -1.9, Z - 1.15); f.y = clamp(f.y + (f.vy + Math.sin(a.time * .8 + f.s0 * 9) * .03) * dt, 1.3, 4.1);
    f.pitch += (clamp(Math.atan2(f.vy, Math.abs(f.sp) + .25), -.45, .45) - f.pitch) * a.near(dt, 2); f.roll += (clamp(-f.w * .42, -.5, .5) + .60 * Math.cos(f.yaw) - f.roll) * a.near(dt, 2); a.curl(f, dt, clamp(f.w * .55, -.6, .6), f.size);
    if (f.food) { const c = f.food, l = f.size * .60; if (Math.hypot(c.x - f.x - Math.cos(f.yaw) * l, c.y - f.y + .1, c.z - f.z + Math.sin(f.yaw) * l) < .38) { a.bite(f); f.grab = 1.2; } }
    f.amp += (clamp(.5 + Math.abs(f.sp) * .9 + Math.abs(f.w) * .3, .4, 1.4) - f.amp) * a.near(dt, 3); f.ph += dt * (2.6 + Math.abs(f.sp) * 5.2 + Math.abs(f.w) * 1.2) * (f.sp < -.05 ? -1 : 1);
    grip(f, Math.max(f.jolt * 1.5, f.grab), dt, a);
  }
  const drift = (tilt = 0) => (f, dt, a) => { f.seed = f.s0; if (poked(f, a, 2)) f.jolt = 1; f.jolt = Math.max(0, f.jolt - dt * .5); a.swim(f, dt); if (f.z < .2) f.z += (.2 - f.z) * a.near(dt, .8); f.pitch += tilt * dt; f.roll += (f.K.tip * Math.cos(f.yaw) - f.roll) * a.near(dt, 3); f.ph += dt * (2 + f.hot * 4); grip(f, Math.max(f.jolt, f.food ? .5 + .5 * Math.sin(a.time * 5) : 0), dt, a); };
  /* 底を歩くもの。still=触られても逃げず、身を低くして止まる */
  const walk = still => (f, dt, a) => { f.seed = f.s0; const w = a.T.w; if (still) { if (poked(f, a, 1.7)) f.jolt = 1; a.T.w = 0; f.jolt = Math.max(0, f.jolt - dt * .30); if (f.jolt > .1) { f.wait = Math.max(f.wait, .4); f.vx *= .8; f.vz *= .8; } } a.crawl(f, dt); a.T.w = w; const sp = Math.hypot(f.vx, f.vz); f.amp += (clamp(sp * 7, 0, 1) - f.amp) * a.near(dt, 6); f.amp = clamp(f.amp, 0, 1); f.ph += dt * sp * (still ? 0 : 14); grip(f, f.jolt * 1.4, dt, a); };
  const lead = (lo, hi, z = 1.5) => (S, t, a) => { const m = a.X - 1.6 - S.K.spread[0] * .7; S.ax = m * clamp(Math.sin(t * .061) * .8 + Math.sin(t * .027 + 1.7) * .4, -1, 1); S.az = z + .5 * Math.sin(t * .05 + S.ph); S.ay = lo + (hi - lo) * (.5 + .5 * Math.sin(t * .09 + 2)); };
  const kind = (key, name, note, n, len, o) => ({ name, note, n, len, shape: shape[key], skin: SKIN[key], part: [20, 1, 0, 0, 9, 9], vhead: VH, fhead: FH, init: base, wave: [.02, 0], flex: .8, tip: .45, lay: [1, 2], v: .3, spread: [1, .3, .6], mat: { shininess: 42, specular: 0x2c2a28 }, ...o });
  const kinds = {
    olenoides: kind('olenoides', 'オレノイデス', '三葉虫。約9cm。長い触角と、尾にも1対のひげを持つ', 4, .74, { floor: true, crawl: true, v: .22, act: walk(false), motion: move({ leg: [.55, .8] }), dot: '#c9a26a' }),
    hallucigenia: kind('hallucigenia', 'ハルキゲニア', '大きくて約5cm。背に7対のとげ、細い足で歩く', 4, .66, { floor: true, crawl: true, v: .07, off: 1.25, act: walk(true), motion: move({ leg: [.42, .95], more: 'if(ty!=5.){ d.y-=gp*.045; } else d.y+=(1.-t)*-gp*.045; if(ty==7.){ d=rX(d,-sd*gp*.22); }' }), dot: '#d9a5a8' }),
    wiwaxia: kind('wiwaxia', 'ウィワクシア', '約5cm。うろこと2列のとげで身を守り、底をはう', 4, .50, { floor: true, crawl: true, v: .05, off: -1.0, act: walk(true), motion: move({ more: 'if(ty==7.){ d=rX(d,-sd*(gp*.38+.02*sin(uT+id))); d=rZ(d,gp*.12); }' }), dot: '#a9a052' }),
    marrella: kind('marrella', 'マルレラ', '約2cm。バージェス頁岩でいちばん多く見つかる節足動物', 24, .40, { act: drift(), lead: lead(1.1, 3.0, 1.7), v: .40, spread: [1.9, .5, .75], fear: 2.6, max: 1.6, low: .5, motion: move({ flap: [.62, .55, .8], leg: [.75, .55] }), dot: '#f0a890', mat: { shininess: 40, specular: 0x24222a } }),
    pikaia: kind('pikaia', 'ピカイア', '約4cm。背骨のもとになるすじを持つ、私たちに近い仲間', 6, .56, { act: drift(), lead: lead(1.5, 3.4, 1.4), tip: 0, wave: [.30, 0], v: .34, spread: [1.0, .35, .6], low: .6, fear: 2, motion: move({ flap: [0, 0, 0] }), dot: '#e6dde0' }),
    opabinia: kind('opabinia', 'オパビニア', '約7cm。目が5つ。長い管の先のはさみで餌をつかむ', 3, .84, { act: drift(-.12), lead: lead(.95, 1.8, 1.7), v: .22, spread: [2.6, .3, .7], low: .5, turn: .6, fear: 1.6, motion: move({ flap: [.42, .52, .9], curl: ['3.6+1.5*sin(uT*.9+vSeed*20.)-gp*2.2', '.25+.3*sin(uT*.6+vSeed*11.)', '1.2*sin(uT*.7+vSeed*30.)'], tail: .14, more: 'if(ty==2.&&t>1.) d.y+=sd*(t-1.)*.022*(sin(uT*2.1+vSeed*17.)*.5+.5+gp);' }), dot: '#6fc4c0' }),
    anomalocaris: kind('anomalocaris', 'アノマロカリス', '体長は40cm近く。前の2本の付属肢で獲物をつかむ、当時の大きな狩人', 2, 2.05, { act: hunt, init(f, i, a) { base(f, i, a); f.size = i ? 1.65 : 2.1; f.x = i ? 4.2 : -2.6; f.y = i ? 3.3 : 2.75; f.z = i ? -.4 : .9; f.yaw = i ? PI : 0; f.gx = i ? -1 : 1.2; f.gy = f.y; f.gz = f.z; f.late = 9; f.stare = 0; }, v: .50, low: .7, max: 1.4, order: 7, motion: move({ flap: [.50, .62, 1.0], curl: ['2.9+.7*sin(uT*.8+vSeed*20.+sd*.35)+gp*8.5', '-.18+.06*sin(uT*.6)+gp*.3', 'sd*.12'], tail: .10 }), dot: '#ff8a55' })
  };

  /* ── 景色 ── */
  const LOOK = `float a1=sin(vW.x*1.3+sin(vW.z*1.1)*1.4),rp=sin(vW.x*8.5+sin(vW.z*2.3+vW.x*.7)*1.5+vW.z*2.),gr=nb(vec2(vW.x+vW.y*.3,(vW.z-vW.y)*.6)*30.)*.6+nb(vec2(vW.x+vW.y*.3,(vW.z-vW.y)*.6)*71.+7.)*.4; float fine=sm(.95,.35,abs(dFdx(vW.x))*46.);
    float gb=nb(vec2(vW.x,vW.z*.55)*13.+3.)*.6+gr*.4; vec3 mud=mix(vec3(.105,.092,.062),vec3(.290,.240,.150),.5+.32*rp+.16*a1); mud*=1.+(gr-.5)*.60*fine; mud=mix(mud,vec3(.40,.35,.25),sm(.64,.80,gb)*fine*.6); mud=mix(mud,vec3(.05,.05,.042),sm(.36,.22,gb)*fine*.6);
    float mt=sm(.42,.62,vS+.08*rp); mud=mix(mud,mix(vec3(.036,.062,.030),vec3(.105,.130,.045),.5+.5*rp),mt*.62); if(vW.z>3.502){ float ly=sin(vW.y*31.+sin(vW.x*.9)*1.3+sin(vW.x*2.3)*.5)*sin(vW.y*13.+sin(vW.x*.6)*2.); mud=mix(vec3(.060,.066,.060),vec3(.120,.112,.090),.5+.4*ly)*(.9+.25*gr*fine); } diffuseColor.rgb=mud;`;
  function build(k, api) {
    const { many, aqua, lin, N, blade, join, turn, leafMat, leafDepth, tone, rocks } = k, mat = (key, color, o = {}) => leafMat(key, color, o.leaf || .22, o.shine || 14), dep = leafDepth;
    // 左右の果てを見せないため、底と奥は水槽の幅より広く作る
    const { add, flat, VS, OUT, BACK } = k, mark = (x, z) => noise(x * 1.1 + 4, 7, z * 1.3), fm = aqua(new THREE.MeshPhongMaterial({ shininess: 6, specular: 0x111111 }), { key: 'umi', vhead: 'attribute float aS; varying float vS;\n', shape: 'vS=aS;', fhead: 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float nb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);} varying float vS;\n', color: LOOK });
    { const g = new THREE.PlaneGeometry(30, D, 190, 48).rotateX(-PI / 2), f = new THREE.PlaneGeometry(30, 1, 190, 1); for (const [q, top] of [[g, 0], [f, 1]]) { const p = q.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = top ? Z + .005 : p.getZ(i); p.setXYZ(i, x, top && p.getY(i) < 0 ? -3 : ground(x, z), z); a[i] = mark(x, z); } q.setAttribute('aS', new THREE.BufferAttribute(a, 1)); q.computeVertexNormals(); add(q, fm, top ? 0 : 2); }
      const b = flat(new THREE.PlaneGeometry(44, 9.6), VS, BACK + 'void main(){vec3 c=back(vP);c*=.94+.18*texture2D(uCaus,vP.xy*.07).r;gl_FragColor=vec4(c,1.);' + OUT); b.position.set(0, 4.4, -Z); b.renderOrder = 5; }
    { const m = k.stoneMat('ishi', 'float a1=n3(vO*3.+2.),a2=n3(vO*15.),ly=sin(vO.y*22.+a1*3.); diffuseColor.rgb=mix(vec3(.075,.085,.080),vec3(.215,.210,.170),a1*.6+a2*.3)*(.86+.12*ly); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.045),sm(.35,.9,normalize(vO).y)*sm(.38,.6,a2)*.7);'); for (const [x, z, r, s, a, l] of [[-5.5, -1.1, .95, .55, 1, .10], [-4.4, -.3, .5, .5, 2, -.1], [5.4, -1.3, 1.05, .6, 3, -.08], [6.4, .2, .55, .5, 4, .1], [1.7, -1.9, .7, .45, 5, .06], [-1.7, -2.4, .8, .4, 6, 0]]) k.stone(m, x, z, r, s, a, l);
      const g = new THREE.IcosahedronGeometry(1, 1), l = []; for (let i = 0; i < 150; i++) { const x = rnd(-7.3, 7.3), z = rnd(-2.2, 3.35), s = rnd(.018, .07); l.push({ x, y: ground(x, z) + s * .1, z, s: s * .6, w: s * rnd(1, 1.6), ry: rnd(6), rx: rnd(-.2, .2) }); } many(g, m, l, 2); }
    const put = (l, x, z, s, o = {}) => l.push({ x, y: ground(x, z) - .03, z, s, w: s * rnd(.85, 1.1), ry: rnd(6.28), rz: rnd(-.07, .07), ...o });
    { // ヴォークシア。枝分かれする海綿。表面は網目
      const b = mold(), limb = (p, d, l, r, n) => { const e = [p[0] + d[0] * l, p[1] + d[1] * l, p[2] + d[2] * l], m = L3(p, e, .5); m[0] += d[0] * l * .10; m[2] += d[2] * l * .10; m[1] -= l * .05; const c = arc(p, m, e); b.tube(c, t => r * (.80 + .34 * Math.sin(PI * Math.min(1, t * .95 + .08))) * (1 + .10 * (noise(t * 9 + r * 90, p[0] * 9, p[2] * 9) - .5) * 2) * (t > .97 ? .72 : 1), 7, 8, { type: 0 }); b.tube(t => [e[0], e[1] - t * r * .9, e[2]], t => r * .60 * (1 - t * .7), 1, 8, { type: 0, t: () => 2 }); if (n) for (let i = 0; i < 2 + (n > 1); i++) { const a = rnd(6.28), q = [d[0] * .45 + Math.cos(a) * .52, .84, d[2] * .45 + Math.sin(a) * .52], h = Math.hypot(...q); limb(c(rnd(.45, .9)), q.map(v => v / h), l * rnd(.62, .85), r * .82, n - 1); } };
      for (const [a, t] of [[0, .25], [2.2, .5], [4.1, .45]]) limb([0, 0, 0], [Math.cos(a) * t, 1 - t * .3, Math.sin(a) * t], .46, .052, 2); const g = b.done(.32), l = [], c = tone('#c98f4e', '#e2c98a'); for (const [x, z, s] of [[-3.4, .9, 1.0], [-6.1, .7, .95], [-4.9, .35, 1.25], [3.5, .5, 1.15], [4.4, 1.35, .85], [6.2, 1.0, 1.0], [.7, -.7, 1.2], [-1.0, -1.2, 1.35], [2.6, -1.4, 1.3], [-2.6, 2.3, .55], [2.2, 2.4, .5]]) put(l, x, z, s, { c: c() });
      many(g, mat('vaux', 'float n1=abs(sin(vV.x*31.4)),n2=abs(sin(vV.y*24.+floor(vV.x*10.)*1.57)); float net=sm(.16,.42,min(n1,n2)); float pa=ln(vec2(vV.x*5.+vR*30.,vV.y*3.+vH*4.)); net*=sm(1.4,.4,fwidth(vV.y)*24.); bumpH=-net*.007*step(vV.y,1.5); diffuseColor.rgb*=vV.y>1.5?.10:mix(1.10,.50,net)*(.55+.55*vH)*(.72+.5*pa); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.115,.125,.055),sm(.55,.80,pa)*sm(.7,.1,vH)*.6);', { leaf: .16 }), l, 3, dep); }
    { // 細長い筒の海綿（レプトミトゥス）
      const b = mold(); b.tube(arc([0, 0, 0], [.02, .4, .01], [-.01, .8, 0], [.015, 1, 0]), t => .020 + .026 * Math.pow(t, .7), 16, 12); b.tube(t => [.015, 1 - t * .12, 0], t => .040 * (1 - t * .5), 2, 12, { t: () => 2 }); const l = [], c = tone('#9fae8a', '#dcd8b0'); for (const [x, z, n] of [[-5.0, -.7, 4], [3.9, -.4, 4], [-.2, -1.6, 4], [6.5, -.6, 3], [-2.6, .1, 3], [1.3, .3, 2]]) for (let i = 0; i < n; i++) put(l, x + rnd(-.35, .35), z + rnd(-.25, .25), rnd(.75, 1.6), { w: rnd(.9, 1.35), rz: rnd(-.12, .12), c: c() });
      many(b.done(.5), mat('lepto', 'diffuseColor.rgb*=vV.y>1.5?.12:(.50+.50*vH)*(.74+.34*abs(sin(vV.x*50.)))*(.92+.10*sin(vV.y*90.))*(.70+.55*ln(vec2(vV.x*4.+vR*30.,vV.y*7.+vR*9.))); bumpH=abs(sin(vV.x*50.))*.004*step(vV.y,1.5);'), l, 3, dep); }
    { // タウマプティロン。葉のような形の動物。高さ約20cm
      const b = mold(); b.tube(arc([0, 0, 0], [0, .2, 0], [.02, .34, 0]), t => .022, 5, 8); b.sheet((s, t) => { const a = (2 * s - 1), w = .17 * Math.pow(Math.sin(PI * Math.pow(t * .94 + .05, .72)), .8) * (1 + .035 * Math.sin(t * 11 + (a > 0 ? 2 : 0))), ch = Math.sin((t - Math.abs(a) * .14) * 82); return [a * w, .26 + t * .76 + Math.abs(a) * w * .25, .07 * Math.sin(t * 2.4) + a * a * (.035 + .045 * Math.sin(t * 8 + a * 2)) + ch * .0025 * ss(0, .18, Math.abs(a)) * ss(1, .85, Math.abs(a))]; }, 10, 60); const l = [], c = tone('#7d5a62', '#c08f7c'); for (const [x, z, s] of [[-3.9, -.9, 1.35], [4.9, .1, 1.2], [.0, -.9, 1.25], [-6.4, -.2, 1.15], [2.9, -.5, 1.0], [-1.9, .9, .8]]) put(l, x, z, s, { ry: rnd(-.6, .6), c: c() });
      many(b.done(.55), mat('thau', 'float a=abs(vV.x-.5)*2.; float n1=ln(vec2(vV.x*6.+vR*20.,vV.y*9.)),rg=sin((vV.y-a*.14)*82.+(n1-.5)*1.2); diffuseColor.rgb*=(.52+.55*vH)*mix(1.,.62,sm(.10,.03,a))*(.66+.6*n1)*(.96+.07*rg); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.50,.36,.27),sm(.82,1.,a)*.35); bumpH=rg*.006*sm(.03,.16,a)*sm(1.,.88,a);', { leaf: .5 }), l, 3, dep); }
    { // コイア。円い盤から、長い針が放射状にのびる海綿
      const b = mold(); b.ball([0, .03, 0], [.16, .035, .16], { t: 0 }, 6, 20); for (let i = 0; i < 40; i++) { const a = i * 2.39996, r = .10 + (i % 4) * .012, e = (i % 3 ? .34 : .46) * (.85 + .3 * noise(i * 2.7, 1, 4)); b.tube(t => [Math.cos(a) * (r + (e - r) * t), .045 - .035 * t + .02 * Math.sin(PI * t), Math.sin(a) * (r + (e - r) * t)], spike(.0052), 2, 4); } const l = [], c = tone('#b9a37a', '#e8dcb8'); for (let i = 0; i < 13; i++) { const x = rnd(-6.8, 6.8), z = rnd(.4, 3.0); put(l, x, z, rnd(.55, 1.0), { rz: 0, c: c() }); } many(b.done(0), mat('choia', 'diffuseColor.rgb*=.85;'), l, 3, dep); }
    { // マルポリア。糸のように細い藻のかたまり
      const t0 = [], c = tone('#1f3319', '#55692f'), l = []; for (let i = 0; i < 17; i++) { const r = .15 + (i % 6) * .13, h = rnd(.55, 1), q = rnd((PI * 2)); t0.push(turn(blade(3, .0095, t => [Math.sin(t * 5 + q) * .09 * t, h * (1.25 * t - .45 * t * t), t * t * r + .05 * Math.sin(t * 7 + q) * t, 1 - t * .7]), i * 2.4)); }
      for (let i = 0; i < 46; i++) { const cx = rnd(-7.3, 7.3), cz = rnd(-2.4, 3.2); if (noise(cx * 1.1 + 4, 7, cz * 1.3) < .42) continue; const n = N(rnd(4, 15)), sp = rnd(.15, .42), big = rnd(.6, 1.1); for (let j = 0; j < n; j++) { const a = rnd((PI * 2)), q = Math.sqrt(rnd()), x = cx + Math.cos(a) * q * sp, z = clamp(cz + Math.sin(a) * q * sp * .8, -2.4, 3.3); if (rocks.some(r => Math.hypot(r[0] - x, r[2] - z) < r[3] * .7)) continue; put(l, x, z, rnd(.20, .40) * big * (1 - .45 * q), { w: rnd(.30, .52) * big, c: c() }); } }
      many(join(t0), mat('marp', 'diffuseColor.rgb*=.42+.80*vH;', { leaf: .30 }), l, 2); }
    k.rays({ n: 11, gain: .15, day: 'vec3(.62,1.,.88)', night: 'vec3(.30,.55,1.)', tilt: -.20 }); k.motes(420, .15, 1.15, 'vec3(.86,1.,.90)');
    const light = k.sun({ pos: [-2.0, 11, 4.2], day: '#e6fff0', night: '#5f8cff', skyDay: '#9fe3d6', skyNight: '#2a4f8c', groundDay: '#4d5a45', groundNight: '#0a1530', power: [.46, 2.5], fill: [.34, .74] });
    return {
      light,
      step(dt) { for (const c of api.crumbs) if (c.on && c.t >= 0) { if (c.hold > 0) { c.hold = 0; c.y = rnd(4.6, 5.1); c.z = clamp(c.z + rnd(-.9, .7), -.8, 2.8); } if (!c.down) c.y -= dt * (c.tab ? .1 : .16); } },   // 水面は画面の外なので、見える上端から降らせる
      event() { const f = api.kindOf('anomalocaris').list[0]; f.gx = clamp(api.pan, -5, 5); f.gy = 2.6; f.gz = 1.4; f.late = 12; }
    };
  }
  Tanks.add({
    key: 'ancient', poke: true, name: '古代の海', sub: '5億年前、カンブリア紀', hint: '水の中を押すと、生きものがそれぞれ違う動きをします。色は想像で、小さなものは大きめに描いています。', W, D, SURF, top: 4.75, feedY: 4.0, zBack: -1.6, ground, build, kinds,
    water: { night: [.008, .028, .062], low: [.026, .135, .150], high: [.120, .46, .44] }, back: { low: [.026, .135, .150], high: [.17, .66, .60], glow: [.22, .42, .30], nightLow: [.006, .022, .052], nightHigh: [.026, .085, .19] },
    fog: { far: .95, side: 1, haze: .36, net: 1 }, exposure: 1.14, bloom: .40, tools: { feed: '餌をまく', flow: '海流', night: '夜' }
  });
})();
