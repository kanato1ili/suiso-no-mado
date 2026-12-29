/* 激流の海。鳴門のような潮の速い海峡の中（1 = 約70cm）。潮は左から右へ流れ、魚は左を向いて踏ん張る */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { U, noise, COMMON, rnd } = Tank, W = 15, D = 9, X = W / 2, Z = D / 2, SURF = 4.7, PI = Math.PI, TAU = PI * 2;
  const near = (d, k) => 1 - Math.exp(-d * k), wrap = a => a - TAU * Math.round(a / TAU), ground = (x, z) => .30 + ss(2.5, -4.5, z) * .55 + (noise(x * .5, 3, z * .5) - .5) * .9 * ss(4.5, .5, z) + (noise(x * 1.9, 7, z * 1.9) - .5) * .22;
  /* uTide: 潮の強さ・流れた距離  uVor: 渦の x・z・強さ  uSw: 触った所の x・y・z・たった秒 */
  const u4 = () => ({ value: new THREE.Vector4() }), my = { uTide: u4(), uVor: u4(), uSw: u4() }, all = Object.assign({}, U, my), HEAD = 'uniform vec4 uTide,uVor,uSw;\n';
  const N2 = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}\n';
  let G;   // いま開いている水槽の、潮と小魚の様子。build で作り直す

  /* ── 形 ── 頭が +x、背が +y。sheet は、付け根→先の2本の線の間に張るひれ */
  const { curve } = Fish.Builder(), cr = (P, t) => { const n = P.length - 1, f = Math.min(n - 1e-6, t * n), i = f | 0, k = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((q, j) => q + .5 * k * (c[j] - a[j] + k * (2 * a[j] - 5 * q + 4 * c[j] - d[j] + k * (3 * (q - c[j]) + d[j] - a[j])))); };
  function mesh() {
    const pos = [], key = [], idx = [], vert = (p, a, b, c, d) => { pos.push(...p); key.push(a, b, c, d); return pos.length / 3 - 1; };
    const grid = (n, m, f) => { let q = null; for (let i = 0; i <= n; i++) { const r = []; for (let j = 0; j <= m; j++) r.push(f(i / n, j / m)); if (q) for (let j = 0; j < m; j++) idx.push(q[j], q[j + 1], r[j], q[j + 1], r[j + 1], r[j]); q = r; } };
    return {
      body(top, bot, wid, tx, nu = 34, ns = 20, sq = .85) { grid(nu + 1, ns, (i, j) => { const e = i * (nu + 1) / nu, u = Math.min(1, Math.pow(Math.min(1, e), 1.5)), a = j * TAU, s = Math.sin(a), c = Math.cos(a), k = e > 1 ? .05 : 1, z = u * (top.length - 1), r = v => (z < 1 ? v[0] + (v[1] - v[0]) * Math.sqrt(z) : curve(v, u)) * k; return vert([.5 - u * (.5 - tx) - (e > 1 ? .012 : 0), (s > 0 ? r(top) : r(bot)) * s, r(wid) * Math.sign(c) * Math.pow(Math.abs(c), sq)], u, s, 0, 0); }); },
      sheet(part, A, B, { n = 8, m = 6, bul = 0, arch = 0, flip = [1] } = {}) { for (const g of flip) grid(n, m, (s, t) => { const a = cr(A, t), b = cr(B, t), k = 4 * s * (1 - s), x = a[0] + (b[0] - a[0]) * s - t * k * bul; return vert([x, a[1] + (b[1] - a[1]) * s + k * arch, (a[2] + (b[2] - a[2]) * s) * g], .5 - x, t, part, s); }); },
      eyes(x, y, z, r) { for (const s of [-1, 1]) grid(6, 12, (i, j) => { const a = i * PI * .55, b = j * TAU; return vert([x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(a) * Math.sin(b) * r, s * (z + Math.cos(a) * r * .34)], 0, Math.cos(a), 4, 0); }); },
      done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(key, 4)); g.setIndex(idx); g.computeVertexNormals(); return g; }
    };
  }
  const both = { flip: [-1, 1], n: 5 };
  const shape = {
    tuna() {   // 紡錘形。三日月の尾、第2背びれと尻びれの後ろに小離鰭
      const b = mesh(); b.body([.006, .062, .098, .122, .133, .131, .115, .088, .054, .024, .012], [.007, .056, .094, .121, .133, .133, .117, .088, .053, .023, .012], [.004, .044, .072, .088, .094, .091, .078, .057, .035, .023, .013], -.43, 44, 24);
      for (const s of [1, -1]) b.sheet(1, [[-.415, .004 * s, 0], [-.45, .068 * s, 0], [-.495, .135 * s, 0], [-.555, .19 * s, 0]], [[-.438, 0, 0], [-.468, .055 * s, 0], [-.508, .125 * s, 0], [-.556, .188 * s, 0]], { n: 5, m: 10 });
      b.sheet(2, [[.19, .11, 0], [.165, .165, 0], [.12, .205, 0]], [[-.03, .125, 0], [-.032, .13, 0], [-.036, .138, 0]], { n: 12, bul: 0, arch: -.012 }); b.sheet(2, [[-.03, .12, 0], [-.07, .18, 0], [-.135, .225, 0]], [[-.10, .10, 0], [-.115, .135, 0], [-.142, .222, 0]], { m: 8 });
      b.sheet(2, [[-.09, -.105, 0], [-.125, -.165, 0], [-.185, -.205, 0]], [[-.155, -.08, 0], [-.168, -.12, 0], [-.192, -.20, 0]], { m: 8 });
      for (let i = 0; i < 9; i++) { const x = -.135 - i * .031, y = curve([.1, .086, .066, .045, .026, .013], i / 8.4); for (const s of [1, -1]) if (s > 0 || i > 1) b.sheet(2.3, [[x, y * s * .9, 0], [x - .013, (y + .012) * s, 0], [x - .027, (y + .015) * s, 0]], [[x - .013, y * s * .8, 0], [x - .02, (y + .004) * s, 0], [x - .029, (y + .012) * s, 0]], { n: 2, m: 4 }); }
      b.sheet(3, [[.23, -.012, .083], [.17, -.022, .112], [.085, -.045, .125]], [[.205, -.04, .082], [.15, -.048, .108], [.083, -.052, .123]], both); b.sheet(3, [[.19, -.105, .03], [.15, -.14, .045], [.115, -.158, .05]], [[.15, -.112, .03], [.125, -.14, .04], [.108, -.157, .05]], both);
      b.sheet(.3, [[-.36, .004, .026], [-.40, .003, .04], [-.44, 0, .012]], [[-.36, -.004, .026], [-.40, -.003, .04], [-.44, -.001, .012]], both);   // 尾の付け根の隆起
      b.eyes(.405, .012, .051, .019); return b.done();
    },
    buri() {
      const b = mesh(); b.body([.008, .055, .083, .1, .108, .106, .096, .078, .054, .030, .018], [.008, .052, .082, .102, .112, .11, .096, .074, .05, .028, .018], [.005, .038, .056, .066, .07, .067, .057, .043, .028, .018, .010], -.39);
      for (const s of [1, -1]) b.sheet(1, [[-.375, .014 * s, 0], [-.42, .062 * s, 0], [-.47, .115 * s, 0], [-.525, .15 * s, 0]], [[-.395, 0, 0], [-.435, .03 * s, 0], [-.478, .082 * s, 0], [-.527, .147 * s, 0]], { m: 8 });
      b.sheet(2, [[.14, .098, 0], [.10, .13, 0]], [[.06, .10, 0], [.04, .118, 0]], { m: 3 }); b.sheet(2, [[.03, .1, 0], [-.01, .15, 0], [-.05, .178, 0]], [[-.34, .03, 0], [-.35, .038, 0], [-.365, .048, 0]], { n: 16, arch: .018 }); b.sheet(2, [[-.08, -.095, 0], [-.11, -.135, 0], [-.14, -.153, 0]], [[-.34, -.03, 0], [-.35, -.037, 0], [-.365, -.046, 0]], { n: 12, arch: -.014 });
      b.sheet(3, [[.225, -.025, .062], [.17, -.04, .09], [.12, -.06, .098]], [[.21, -.05, .06], [.16, -.065, .085], [.118, -.07, .095]], both); b.sheet(3, [[.17, -.1, .02], [.11, -.15, .045], [.07, -.165, .05]], [[.13, -.105, .02], [.08, -.135, .035], [.062, -.16, .05]], both); b.eyes(.40, .018, .045, .021); return b.done();
    },
    kue() {   // ずんぐりして口が大きい。尾は丸い
      const b = mesh(); b.body([.018, .083, .122, .149, .160, .154, .136, .108, .078, .056, .050], [.028, .092, .124, .142, .148, .140, .118, .088, .064, .052, .048], [.014, .064, .088, .1, .102, .094, .078, .058, .038, .025, .016], -.33, 34, 22, .9);
      b.sheet(1, [[-.31, .048, 0], [-.38, .098, 0], [-.45, .118, 0]], [[-.31, -.046, 0], [-.38, -.092, 0], [-.45, -.11, 0]], { n: 14, bul: .055 }); b.sheet(2, [[.19, .135, 0], [.16, .185, 0]], [[-.10, .125, 0], [-.13, .17, 0]], { n: 20, m: 4, arch: .022 }); b.sheet(2, [[-.09, .13, 0], [-.14, .195, 0], [-.17, .22, 0]], [[-.28, .052, 0], [-.32, .09, 0], [-.355, .108, 0]], { n: 12, arch: .02, bul: .02 }); b.sheet(2, [[-.13, -.12, 0], [-.17, -.18, 0], [-.21, -.195, 0]], [[-.27, -.055, 0], [-.31, -.09, 0], [-.335, -.10, 0]], { arch: -.02, bul: .02 });
      b.sheet(3, [[.17, .0, .098], [.10, .02, .16], [.03, .01, .19]], [[.16, -.075, .092], [.08, -.115, .145], [.02, -.105, .175]], { ...both, bul: .03, n: 9 }); b.sheet(3, [[.17, -.135, .04], [.11, -.185, .07], [.06, -.195, .08]], [[.12, -.14, .035], [.06, -.175, .055], [.03, -.18, .07]], both); b.eyes(.37, .062, .068, .021); return b.done();
    },
    madai() {   // 額の立った楕円の体
      const b = mesh(); b.body([.012, .105, .163, .190, .196, .183, .156, .118, .078, .044, .036], [.014, .082, .122, .144, .150, .144, .124, .092, .060, .038, .034], [.008, .048, .066, .074, .073, .066, .055, .041, .027, .017, .010], -.33);
      for (const s of [1, -1]) b.sheet(1, [[-.315, .034 * s, 0], [-.36, .085 * s, 0], [-.42, .138 * s, 0], [-.475, .165 * s, 0]], [[-.335, 0, 0], [-.375, .012 * s, 0], [-.415, .055 * s, 0], [-.468, .145 * s, 0]], { m: 8 });
      b.sheet(2, [[.17, .165, 0], [.14, .225, 0], [.11, .245, 0]], [[-.26, .055, 0], [-.285, .085, 0], [-.31, .098, 0]], { n: 24, arch: .055 }); b.sheet(2, [[-.08, -.135, 0], [-.11, -.18, 0], [-.13, -.195, 0]], [[-.26, -.045, 0], [-.285, -.075, 0], [-.31, -.085, 0]], { n: 10, arch: -.018 });
      b.sheet(3, [[.19, -.03, .068], [.10, -.05, .11], [-.02, -.085, .125]], [[.175, -.065, .064], [.09, -.095, .1], [-.015, -.10, .12]], both); b.sheet(3, [[.16, -.135, .02], [.09, -.20, .05], [.05, -.225, .06]], [[.12, -.14, .02], [.06, -.18, .04], [.035, -.215, .06]], both); b.eyes(.355, .05, .054, .032); return b.done();
    },
    iwashi() {
      const b = mesh(); b.body([.01, .046, .066, .076, .078, .07, .054, .034, .022], [.008, .044, .068, .082, .086, .078, .058, .036, .022], [.005, .03, .041, .046, .046, .04, .03, .018, .009], -.34, 12, 8);
      for (const s of [1, -1]) b.sheet(1, [[-.32, .02 * s, 0], [-.41, .07 * s, 0], [-.5, .11 * s, 0]], [[-.35, 0, 0], [-.41, .028 * s, 0], [-.495, .1 * s, 0]], { n: 2, m: 3 }); b.sheet(2, [[.03, .07, 0], [-.01, .13, 0]], [[-.06, .066, 0], [-.07, .08, 0]], { n: 3, m: 2 }); b.eyes(.40, .012, .034, .024); return b.done();
    }
  };
  const FINS = 'if(part>.5)';
  const skin = {
    tuna: `float bk=sm(.02,.40,v+.05*sin(u*7.)); col=mix(vec3(.40,.46,.50),vec3(.006,.014,.040),bk); col=mix(col,vec3(.02,.12,.27),sm(.20,.0,abs(v-.30))*.6); col=mix(col,vec3(.70,.73,.72),sm(.0,-.65,v)); col*=.86+.14*n2(vec2(u*9.,v*4.));
      float ba=sm(.30,.05,abs(fract(u*30.+v*.8)-.5))*sm(.05,-.2,v)*sm(-.95,-.6,v)*sm(.30,.42,u)*sm(.95,.8,u); col*=1.-.13*ba; col=mix(col,vec3(.03,.045,.07),sm(.93,.99,u)*.7); col*=1.-.75*sm(.035,.008,abs(v+.30-u*2.2))*sm(.105,.09,u); col=mix(col,vec3(.05,.08,.12),sm(.10,.04,length(vec2(u-.1,(v-.12)*.10)))*.35); sheen=1.5; glow=vec3(.0,.004,.012)*bk+vec3(.030,.040,.036)*sm(.1,-.3,v);
      ${FINS}{ col=vec3(.030,.040,.060); alpha=.97; sheen=.6; if(part>1.5&&part<2.5){ if(vK.z>2.2){ col=mix(vec3(.90,.60,.05),vec3(.05,.045,.03),sm(.45,1.,w)*.8); glow=vec3(.07,.045,.0)*(1.-w); } else col=mix(vec3(.05,.065,.085),vec3(.42,.32,.10),sm(.45,1.,v)*step(.5,u)); } }`,
    buri: `float bk=sm(.14,.40,v); col=mix(vec3(.62,.68,.68),vec3(.022,.075,.105),bk); col=mix(col,vec3(.05,.21,.24),sm(.22,.0,abs(v-.42))*.5); col=mix(col,vec3(.84,.86,.83),sm(-.05,-.6,v)); float yl=sm(.115,.04,abs(v-.15))*sm(.03,.10,u); col=mix(col,vec3(.93,.66,.08),yl*.9); sheen=1.3; glow=vec3(.07,.045,.0)*yl;
      ${FINS}{ col=part<1.5?mix(vec3(.10,.13,.10),vec3(.62,.50,.12),sm(.1,.7,v)):part<2.5?mix(vec3(.12,.15,.12),vec3(.52,.46,.16),v):vec3(.70,.60,.25); alpha=.45*ray+.48; }`,
    kue: `float q=u*7.4-v*.75+.30*sin(v*5.+u*19.)+.22*sin(u*41.+v*8.), bd=sm(.18,.44,abs(fract(q)-.5)), mo=sin(u*58.+sin(v*11.)*2.1)*sin(v*13.+u*31.+sin(u*70.));
      col=mix(vec3(.34,.27,.185),vec3(.20,.155,.105),sm(.1,.9,v)); col=mix(col,vec3(.52,.45,.34),sm(-.2,-.9,v)*.8); col=mix(col,vec3(.055,.038,.026),bd*.72*sm(-.95,-.3,v)); col*=1.+.30*mo; col=mix(col,vec3(.60,.53,.38),sm(.55,.85,mo)*.34); col=mix(col,vec3(.05,.035,.025),sm(.018,.004,abs(length(vec2(u-.13,(v-.45)*.13))-.05-.035*sin(v*3.)))*.35); sheen=.35;
      ${FINS}{ float sp=sm(.2,.7,sin(w*29.)*sin(v*9.+w*13.)); col=mix(vec3(.115,.085,.058),vec3(.40,.33,.22),sp*.7); alpha=.96; }`,
    madai: `col=mix(vec3(.78,.33,.28),vec3(.47,.085,.065),sm(-.05,.75,v)); col=mix(col,vec3(.90,.72,.68),sm(-.05,-.75,v)); col*=1.-.22*sm(.25,.05,u); vec2 c=vec2(u*34.,asin(clamp(v,-1.,1.))*9.),ci=floor(c); float h=fract(sin(dot(ci,vec2(12.9,78.2)))*43758.5); float dt=sm(.30,.14,length(fract(c)-.5+(h-.5)*.4))*step(.62,h)*sm(.05,.30,v)*sm(.22,.30,u); col=mix(col,vec3(.12,.50,.95),dt); glow=vec3(.0,.10,.26)*dt; col=mix(col,vec3(.18,.22,.55),sm(.020,.008,abs(length(vec2(u-.145,(v-.36)*.20))-.052))*step(.36,v)*.55); sheen=1.2;
      ${FINS}{ col=mix(vec3(.72,.20,.15),vec3(.88,.45,.36),v); if(part<1.5){ col=mix(col,vec3(.04,.02,.03),sm(.86,.97,w)); } alpha=.42*ray+.48; if(part>1.5&&part<2.5) col=mix(col,vec3(.15,.4,.8),sm(.35,.2,length(fract(vec2(w*18.,v*3.))-.5))*.5); }`,
    iwashi: `col=mix(vec3(.72,.78,.80),vec3(.035,.115,.16),sm(.20,.45,v)); col=mix(col,vec3(.03,.05,.07),sm(.022,.010,length(vec2(fract(u*11.)/11.-.045,(v-.12)*.11)))*sm(.25,.3,u)*sm(.8,.7,u)*.9); sheen=2.4; glow=vec3(.20,.25,.24)*sm(.25,.0,v); ${FINS}{col=vec3(.45,.52,.50);alpha=.8;glow=vec3(0.);}`
  };
  /* マグロは体を固く保ち、尾の付け根から先だけを振る */
  const STIFF = 'float q2=clamp((u-.58)/.42,0.,1.2); transformed.z+=aI.w*.075*q2*q2*sin(aI.y-q2*.9)-aI.w*.006*sin(aI.y+.6)*(1.-u); if(aK.z>.5&&aK.z<1.5) transformed.x-=abs(cos(aI.y))*.01*aK.y;';

  /* ── 泳ぎ ── 向いたほうへしか進めない。その上に潮の速さが足される */
  const cur = () => G.tide * .95;
  function move(f, dt, tx, ty, tz, v, rate, lim = .5, a) {
    const lo = ground(f.x, f.z) + f.size * .16 + .12, hi = SURF - .35 - f.size * .07; ty = clamp(ty, lo + .1, hi);
    for (const r of Tank.rocks) { const ex = f.x - r[0], ez = f.z - r[2], q = r[3] + f.size * .32, e = Math.hypot(ex, (f.y - r[1]) * .9, ez); if (e < q) { ty += (q - e) * 2.2; tz += (q - e) * 1.6 * Math.sign(ez || 1); } }
    for (const g of f.S.list) if (g !== f) { const ey = f.y - g.y, ez = f.z - g.z, e = Math.hypot((f.x - g.x) * .8, ey * 1.4, ez * 1.4), q = f.size * .62; if (e < q) { const p = (q - e) * 1.6; ty += p * Math.sign(ey || f.seed - g.seed); tz += p * Math.sign(ez || f.seed - g.seed) * 1.2; } }
    let dx = tx - f.x - cur() * .55, dz = tz - f.z; const T = U.uTouch.value;
    if (f.flip > 0) f.flip -= dt; else if (T.w > .3 && f.seen2 !== a.touchN) { const e = Math.hypot(f.x - T.x, (f.y - T.y) * .8, (f.z - T.z) * .4); if (e < 2.2 + f.size * .5) { if ((f.lag2 = (f.lag2 === undefined ? rnd(.0, .22) : f.lag2) - dt) < 0) { f.seen2 = a.touchN; f.lag2 = undefined; f.flip = rnd(.75, 1.25); f.side = f.z > .5 ? -1 : rnd() < .5 ? -1 : 1; f.hard = rnd(.75, 1.4); f.fy = f.y > T.y ? 1 : -1; } } }
    if (f.flip > 0) { dx = Math.cos(f.yaw) * 1.2 - (f.x - T.x) * -.5; dz = f.side * 4; ty = clamp(f.y + f.fy * 1.2, lo + .1, hi); v = v * 1.35 + 2.3 * f.hard; rate = rate * 1.5 + 2.4 * f.hard; }   // 身をひるがえす
    const e = wrap(Math.atan2(-dz, dx) - f.yaw); f.tr = (f.tr || 0) + (clamp(e * 2.4, -rate, rate) - (f.tr || 0)) * near(dt, f.flip > 0 ? 9 : 4); f.yaw = wrap(f.yaw + f.tr * dt); f.sp = (f.sp === undefined ? v : f.sp) + (v - f.sp || 0) * near(dt, v > f.sp ? 2.6 : 1.1);
    f.pitch += (clamp(Math.atan2(ty - f.y, Math.hypot(tx - f.x, dz) + .7), -lim, lim) - f.pitch) * near(dt, 2.6); const c = Math.cos(f.pitch); f.vx = Math.cos(f.yaw) * c * f.sp + cur(); f.vz = -Math.sin(f.yaw) * c * f.sp; f.vy = Math.sin(f.pitch) * f.sp;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; f.y = clamp(f.y, lo, hi); f.z = clamp(f.z, -Z - .4, Z - .5);
    const roll = clamp(-f.tr * .38, -.6, .6) + (f.flip > 0 ? -Math.sign(f.tr) * Math.sin(Math.min(1, f.flip) * PI) * .85 * f.hard : 0); f.roll += (roll - f.roll) * near(dt, 6); a.curl(f, dt, clamp(f.tr * f.size / Math.max(f.sp, f.size) * .9, -1.4, 1.4), f.size, f.flip > 0 ? 1 : .2);
  }
  const beat = (f, dt, hz, amp) => { f.ph += dt * TAU * hz; f.amp += (amp - f.amp) * near(dt, 4); };
  /* 小魚を追う。食いつくか、通り過ぎたら、少し間を置いてまた狙う */
  function hunt(f, dt, a, keen) {
    const B = G.bait; if (!B.on || B.t < f.late0) { f.prey = null; return null; }
    if (f.cool > 0) { f.cool -= dt; return null; }
    if (!f.prey || !f.prey.live) { let b = null, bd = 1e9; for (const g of B.S.list) if (g.live) { const d = Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z) + (g.i * 7 % 10) * .25 * f.seed; if (d < bd) { bd = d; b = g; } } f.prey = b; f.zeal = rnd(.65, 1.35); f.tryT = 0; if (!b) return null; }
    const p = f.prey, mx = f.x + Math.cos(f.yaw) * f.size * .47, mz = f.z - Math.sin(f.yaw) * f.size * .47, my2 = f.y + Math.sin(f.pitch) * f.size * .47, d = Math.hypot(p.x - mx, p.y - my2, p.z - mz); f.tryT += dt;
    if (d < .12 + f.size * .09) { p.live = false; p.y = -9; f.prey = null; f.cool = rnd(.7, 2.2) / keen; G.sparks++; a.puff(mx, my2, mz, 2); return null; }
    if (f.tryT > 2.6) { f.prey = null; f.cool = rnd(.3, 1); return null; } return p;
  }
  const act = {
    tuna(f, dt, a) {   // 手前を上流へ、奥を下流へ、大きく回る
      if (f.q === undefined) f.q = 0; let n = 0; const P = () => { f.gx = 6.4 * Math.cos(f.q) + f.ox; f.gz = -1.15 + 2.9 * Math.sin(f.q) + f.oz; }; P(); while (Math.hypot(f.gx - f.x, f.gz - f.z) < 2.5 && n++ < 40) { f.q += .09; P(); }
      const gas = a.gait(f, dt), p = hunt(f, dt, a, 1); if (p) { move(f, dt, p.x, p.y, p.z, (3.6 + 2.2 * gas) * f.zeal, 2.5, .8, a); beat(f, dt, 3.4, 1.5); return; }
      let gap = 1; for (const g of f.S.list) { const d = wrap((g.q || 0) - f.q); if (g !== f && d > 0 && d < 1.7) gap = .72; } const strain = clamp(G.tide - 1.05, 0, 1.4); move(f, dt, f.gx, 2.35 + f.oy + Math.sin(a.time * .23 + f.seed * 30) * .55, f.gz, (1.55 + .55 * gas + G.held * .85) * (f.cool > 0 ? 1.5 : 1) * gap, .85, .4, a); beat(f, dt, 1.0 + gas * .45 + strain * 1.1, .62 + .3 * gas + strain * .45);
    },
    buri(f, dt, a) { hold(f, dt, a, 1.5); }, madai(f, dt, a) { hold(f, dt, a, .9); },
    kue(f, dt, a) {   // 岩陰でじっとして、ときどき場所を替える
      const D0 = [[-2.35, .55], [-1.2, .95], [2.6, .8]]; if ((f.wait -= dt) < 0) { f.wait = rnd(9, 20); f.at = Math.floor(rnd(2.99)); } const d = D0[f.at || 0], near2 = G.bait.on && Math.hypot(G.bait.x - f.x, G.bait.z - f.z) < 4.2 ? hunt(f, dt, a, .6) : null;
      if (near2 && near2.y < 3.1 || f.flip > 0) { const q = near2 || f; move(f, dt, q.x, q.y, q.z, 2.6 * f.zeal, 2.6, .7, a); beat(f, dt, 2.2, 1.5); return; }
      const T = U.uTouch.value, dx = d[0] - f.x, dz = d[1] - f.z, l = Math.hypot(dx, dz), y = ground(f.x, f.z) + .30 + Math.sin(a.time * .7) * .03; if (T.w > .4 && Math.hypot(f.x - T.x, f.y - T.y) < 1.7 && f.seen2 !== a.touchN) { f.seen2 = a.touchN; f.flip = .8; f.side = -1; f.hard = 1; f.fy = 0; }
      const go = Math.min(.55, l * .7), a1 = near(dt, 1.6); f.vx += ((l > .05 ? dx / l * go : 0) + (G.tide - G.held) * .5 - f.vx) * a1; f.vz += ((l > .05 ? dz / l * go : 0) - f.vz) * a1; f.x += f.vx * dt; f.z += f.vz * dt; f.y += (y + Math.min(.25, l * .3) - f.y) * near(dt, 2);
      const e = wrap(Math.atan2(-f.vz * 1.2, f.vx - .5 - G.tide * .35) + Math.sin(a.time * .31) * .12 - f.yaw), t = clamp(e * 1.3, -.9, .9); f.yaw = wrap(f.yaw + t * dt); a.curl(f, dt, clamp(t * 1.1, -.9, .9), f.size); f.pitch += (.05 - f.pitch) * near(dt, 2); f.roll *= .96; beat(f, dt, .55 + G.tide * .5 + Math.abs(f.vx) * .8, .35 + G.tide * .35);
    },
    iwashi(f, dt, a) {
      const B = G.bait; if (!B.on || !f.live) { f.y = -9; f.x = 0; f.vx = f.vz = 0; return; } const t = a.time * 1.3 + f.seed * TAU, r = B.r * (.35 + .65 * f.ring), w = t * f.pace * .8;
      let tx = B.x + Math.cos(w) * r * 1.5, ty = B.y + f.oy * B.r * .8 + Math.sin(w * 1.7) * .1, tz = B.z + Math.sin(w) * r, ax = (tx - f.x) * 3, ay = (ty - f.y) * 3, az = (tz - f.z) * 3;
      for (const S of a.kinds) if (S.key !== 'iwashi') for (const g of S.list) { const ex = f.x - g.x - Math.cos(g.yaw) * g.size * .3, ey = f.y - g.y, ez = f.z - g.z + Math.sin(g.yaw) * g.size * .3, e = Math.hypot(ex, ey, ez), q = .34 + g.size * .17; if (e < q) { const p = (q - e) / q * 7 / (e + .1); ax += ex * p; ay += ey * p; az += ez * p; } }
      const T = U.uTouch.value; if (T.w > .3) { const ex = f.x - T.x, ey = f.y - T.y, e = Math.hypot(ex, ey) + .1; if (e < 1.6) { ax += ex / e * 9 * T.w; ay += ey / e * 7 * T.w; } }
      const l = Math.hypot(ax, ay, az), m = 4.6 * f.pace; if (l > m) { ax *= m / l; ay *= m / l; az *= m / l; } const k = near(dt, 5.5); f.vx += (ax - f.vx) * k; f.vy += (ay - f.vy) * k; f.vz += (az - f.vz) * k; f.x += f.vx * dt; f.y = clamp(f.y + f.vy * dt, ground(f.x, f.z) + .2, SURF - .3); f.z += f.vz * dt;
      f.yaw = wrap(f.yaw + wrap(Math.atan2(-f.vz, f.vx - .7) - f.yaw) * near(dt, 8)); f.pitch += (clamp(Math.atan2(f.vy, Math.hypot(f.vx, f.vz) + .3), -.8, .8) - f.pitch) * near(dt, 7); f.roll = Math.sin(t * 2.1) * .35; beat(f, dt, 4.5, 1.1);
    }
  };
  /* 群れで潮に向かって位置を保つ。強い潮には一度押し流され、尾を強く打って戻る */
  function hold(f, dt, a, v0) {
    const S = f.S, K = f.K, gas = a.gait(f, dt), p = hunt(f, dt, a, 1.4); if (p) { move(f, dt, p.x, p.y, p.z, (2.6 + 1.6 * gas) * f.zeal, 3.4, .9, a); beat(f, dt, 3.6, 1.5); return; } if (f.flip > 0) { move(f, dt, f.x - 2, f.y, f.z, 2, 2, .7, a); beat(f, dt, 4, 1.6); return; }
    if ((f.mix -= dt) < 0) { f.mix = rnd(5, 14); const q = rnd(TAU), r = Math.sqrt(rnd()); f.ox = Math.cos(q) * r * K.spread[0]; f.oy = rnd(-1, 1) * K.spread[1]; f.oz = Math.sin(q) * r * K.spread[2]; }
    const slip = (G.tide - G.held) * (2.1 - f.pace) * 2.2; let vx = (S.ax + f.ox + slip - f.x) * .9 + (gas - 1) * -.35, vy = (S.ay + f.oy - f.y) * .8, vz = (S.az + f.oz - f.z) * .8;
    for (const g of S.list) if (g !== f) { const ex = f.x - g.x, ey = f.y - g.y, ez = f.z - g.z, e = Math.hypot(ex * .7, ey * 1.5, ez), r = f.size * .62; if (e < r) { const q = (r - e) / r * 1.6 / (e + .05); vx += ex * q; vy += ey * q; vz += ez * q; } }
    for (const r of Tank.rocks) { const ex = f.x - r[0], ey = f.y - r[1], ez = f.z - r[2], q = r[3] + f.size * .4, e = Math.hypot(ex, ey, ez); if (e < q) { const k = (q - e) / q * 3 / (e + .05); vx += ex * k * .4; vy += Math.abs(ey) * k; vz += (ez + .3) * k; } }
    const lo = ground(f.x, f.z) + .3 + f.size * .15; if (f.y < lo) vy += (lo - f.y) * 5; if (f.y > SURF - .6) vy -= (f.y - SURF + .6) * 5; const T = U.uTouch.value; if (T.w > .3 && f.seen2 !== a.touchN) { const e = Math.hypot(f.x - T.x, f.y - T.y, (f.z - T.z) * .5); if (e < 2.1 && (f.lag2 = (f.lag2 === undefined ? rnd(.0, .28) : f.lag2) - dt) < 0) { f.seen2 = a.touchN; f.lag2 = undefined; f.flip = rnd(.5, 1); f.side = f.z > T.z ? 1 : -1; f.hard = rnd(.7, 1.5); f.fy = f.y > T.y ? 1 : -1; } }
    const top = v0 * 1.3, l = Math.hypot(vx, vy, vz); if (l > top) { vx *= top / l; vy *= top / l; vz *= top / l; } const k = near(dt, 2.2); f.vx += (vx - f.vx) * k; f.vy += (vy - f.vy) * k; f.vz += (vz - f.vz) * k; f.x += f.vx * dt; f.y += f.vy * dt; f.z = clamp(f.z + f.vz * dt, -Z, Z - .6);
    const wx = f.vx - cur() - .55, e = wrap(Math.atan2(-f.vz * .9, wx) - f.yaw), t = clamp(e * 3, -2.6, 2.6); f.tr = t; f.sp = Math.hypot(wx, f.vz); f.yaw = wrap(f.yaw + t * dt); a.curl(f, dt, clamp(t * .7, -1.3, 1.3), f.size, .3); f.pitch += (clamp(Math.atan2(f.vy, f.sp + .3), -.5, .5) - f.pitch) * near(dt, 4); f.roll += (clamp(-t * .22, -.5, .5) - f.roll) * near(dt, 5);
    const w = f.sp / f.size; beat(f, dt, .9 + w * .85 * (.7 + .4 * gas), clamp(.35 + f.sp * .30 * gas, .3, 1.5));
  }

  /* ── 景色 ── */
  const BEND = `{ float L=aH*length(instanceMatrix[1].xyz),s=uTide.x; vec3 b=instanceMatrix[3].xyz,o=wp.xyz-b; o.y-=L; float g=.16*sin(uT*1.9-b.x*.9+b.z)+.10*sin(uT*3.7-b.x*2.1), th=clamp((.70+.42*s+g)*(.55+.55*aH),0.,1.52), fl=aH*L*(.05+.075*s), p1=uT*(7.+4.*s)-aH*8.+b.x*5.+b.z*3.;
      wp.xyz=b+vec3(L*sin(th),L*cos(th),0.)+vec3(o.x*cos(th),o.y-o.x*sin(th)*.6,o.z)+vec3(0.,sin(p1)*fl*.8,cos(p1*.83)*fl); vec3 d=wp.xyz-uTouch.xyz; d.z*=.5; float f=exp(-dot(d,d)*1.1)*uTouch.w*min(L,1.5); wp.xyz+=normalize(d+vec3(.001,0.,0.))*f*.5; }`;
  const ROCK = `float a1=n3(vO*4.+vW*.6),a2=n3(vW*7.),a3=n3(vW*2.3+5.),a4=n3(vW*19.); vec3 up=normalize(vO); diffuseColor.rgb=mix(vec3(.040,.042,.036),vec3(.19,.17,.13),a2*.6+a4*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.34,.12,.14),sm(.50,.66,a3)*.75*(.6+.5*a4)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.23,.06),sm(.62,.70,n3(vW*3.1+17.))*.8*(.6+.6*a4)); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.12,.030),sm(.1,.8,up.y)*sm(.35,.6,a1)*.85);
      vec3 bp=vW*17.,bi=floor(bp),bf=fract(bp)-.5; float bh=fract(sin(dot(bi,vec3(12.9,78.2,37.7)))*43758.5), bd=length(bf+(bh-.5)*.3); float bn=step(.60,bh)*sm(.44,.60,n3(vW*1.7+31.)); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.05),vec3(.62,.60,.52),sm(.08,.20,bd)),bn*sm(.42,.34,bd)*.85); diffuseColor.rgb*=.55+.75*a4;`;
  const LOOK = `float g1=n2(vW.xz*2.1),g2=n2(vW.xz*9.),g3=n2(vW.xz*34.); diffuseColor.rgb=mix(vec3(.075,.070,.052),vec3(.30,.27,.20),g2*.5+g3*.5); vec2 q=vW.xz*7.,i=floor(q); float h=h2(i),d=length(fract(q)-.5+(h-.5)*.35); diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.10,.10,.09),vec3(.42,.37,.30),h2(i+3.)),sm(.42,.30,d)*step(.45,h)); diffuseColor.rgb*=.6+.55*sm(.0,.4,abs(d-.42)+.12); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.07,.085,.03),sm(.5,.7,g1)*.7); diffuseColor.rgb*=(.75+.5*g3)*.52;`;
  const WATER = 'vec3 sea(float y){return mix(uWn,mix(uW0,uW1,clamp(y/uBox.y,0.,1.)),uDay);}\n', VS = 'void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';

  function build(k, api) {
    const { scene, aqua, add, many, N, lin } = k; G = { tide: 1, held: 1, drift: 0, sparks: 0, sw: 9, bait: { on: false, t: 0, x: 0, y: 2.5, z: .6, r: 1, S: null } };
    for (const n in my) my[n].value.set(0, 0, 0, 0); my.uSw.value.w = 9;
    const flat = (g, vs, fs, o) => k.flat(g, HEAD + N2 + vs, HEAD + N2 + WATER + fs, { uniforms: all, ...o });
    { const g = new THREE.PlaneGeometry(36, 15, 130, 56); g.rotateX(-PI / 2); g.translate(0, 0, 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals(); add(g, aqua(new THREE.MeshPhongMaterial({ shininess: 5, specular: 0x111111 }), { key: 'bed', fhead: N2, color: LOOK }), 2); }
    /* 岩。ごつごつした塊を重ねる */
    const mat = k.stoneMat('reef', ROCK, { shininess: 9, specular: 0x1c1c1c }), top = [];
    const rock = (x, z, r, sy, s, lean = 0, det = 11) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), e = Math.abs(noise(a * 1.5 + s, b * 1.5, c * 1.5) - .5) * 1.25, f = Math.abs(noise(a * 3.9 + s, b * 2.6 + 9, c * 3.9) - .5) * .55, h = (noise(a * 11 + s, b * 11, c * 11) - .5) * .10, d = 1.13 - e - f + h; p.setXYZ(i, a * d, b * d, c * d); } g.computeVertexNormals(); k.smooth(g);
      const o = add(g, mat), y = ground(x, z) + r * sy * .38; o.position.set(x, y, z); o.scale.set(r, r * sy, r * .85); o.rotation.set(0, s * 2.1, lean); o.updateMatrixWorld(); k.rocks.push([x, y, z, r * (.42 + sy * .36)]); const n = g.attributes.normal, v = new THREE.Vector3(); for (let i = 0; i < p.count; i += 1) if (n.getY(i) > .25 && rnd() < 90 * r / p.count) { v.set(p.getX(i), p.getY(i), p.getZ(i)).applyMatrix4(o.matrixWorld); top.push([v.x, v.y, v.z]); } };
    rock(-4.7, -1.5, 1.75, 1.35, 1, .2); rock(-6.6, .2, 1.3, 1.1, 2, -.2); rock(-3.3, .1, .78, .95, 3, .3); rock(5.3, -1.9, 2.0, 1.25, 4, -.25); rock(6.9, .3, 1.3, .9, 5); rock(3.9, .1, .82, .9, 6, .2); rock(1.0, -1.6, .95, .85, 7, -.3); rock(-.35, .75, .42, .8, 8, .1, 8); rock(1.75, 1.6, .5, .7, 9, 0, 8); rock(-2.0, 2.3, .4, .7, 10, 0, 8); rock(-.9, 3.3, .34, .6, 14, 0, 8); rock(.75, 3.0, .26, .6, 15, 0, 8); rock(3.1, 2.7, .5, .7, 16, .1, 8); rock(-4.6, 2.7, .55, .75, 17, 0, 8); rock(5.6, 3.0, .45, .7, 18, 0, 8); rock(-9.5, -2.6, 2.4, 1.3, 11, 0, 9); rock(10, -2.5, 2.3, 1.2, 12, 0, 9); rock(-1.6, -3.7, 1.1, .9, 13, 0, 8);
    { const l = []; for (let i = 0; i < N(230); i++) { const z = rnd(-3, 5.6), x = rnd(-9.5, 9.5), s = .05 + .24 * Math.pow(rnd(), 2.6); l.push({ x, y: ground(x, z) + s * .18, z, s: s * rnd(.55, .85), w: s * rnd(.9, 1.5), ry: rnd(6), rx: rnd(-.4, .4), rz: rnd(-.4, .4) }); } const g = new THREE.IcosahedronGeometry(1, 2), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), d = .72 + Math.abs(noise(a * 1.4 + 4, b * 1.4, c * 1.4) - .5) * .9; p.setXYZ(i, a * d, b * d, c * d); } g.computeVertexNormals(); k.smooth(g); many(g, k.stoneMat('cobble', 'float a1=n3(vO*2.3+vW*3.),a2=n3(vW*14.),a3=n3(vW*41.); diffuseColor.rgb=mix(vec3(.055,.057,.050),vec3(.21,.195,.155),a1*.6+a2*.4)*(.55+.7*a3); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.26,.10,.11),sm(.56,.72,n3(vW*2.1+9.))*.55*a2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.095,.028),sm(.2,.9,normalize(vO).y)*sm(.40,.62,a1)*.7);'), l); }
    /* 流れになびく海藻と、岩に付いた生きもの */
    const lv = { ...k.lv, vhead: HEAD + k.lv.vhead, fhead: k.lv.fhead + N2, uniforms: my }, weed = (key, color, leaf, side) => aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 22, specular: 0x10130c }), { ...lv, key, move: BEND, leaf, color }), dm = k.depth({ key: 'weed', vhead: 'attribute float aH;\n' + HEAD, move: BEND }); { const f = dm.onBeforeCompile; dm.onBeforeCompile = s => { f(s); Object.assign(s.uniforms, my); }; }
    const spot = () => { const t = top[Math.floor(rnd(top.length))]; return rnd() < .62 ? t : (x => { const z = rnd(-3.4, 3.3); return [x, ground(x, z), z]; })(rnd(-8, 8)); };
    const upright = g => ({ ...g, h: g.p.filter((_, i) => i % 3 === 1).map(y => Math.max(0, y)) });   // BEND は高さで曲げるので、aH を実際の高さにそろえる
    { // ワカメ。太い中肋の両側に、長さも幅もふぞろいな裂片が付く
      const waka = q => { const at = t => [.035 * Math.sin(t * 3 + q), t, .05 * Math.sin(t * 2.3 + q * 2)], rib = k.blade(14, .017, t => [...at(t), 1.15 - .85 * t]); rib.v = rib.v.map((v, i) => i % 2 ? v : .5); const all = [rib];
        for (const sd of [-1, 1]) for (let i = 0; i < 12; i++) { const t0 = .12 + .83 * (i + rnd(-.25, .25) + (sd > 0 ? .4 : 0)) / 12, c = at(t0), len = .25 * Math.pow(Math.sin(PI * clamp(t0 * .88 + .09, 0, 1)), .7) * rnd(.55, 1.18), up = rnd(.35, .75), w = rnd(.034, .046), ph = rnd(TAU), g = { p: [], h: [], v: [], idx: [] };
          for (let j = 0; j <= 4; j++) for (const e of [-1, 1]) { const u = j / 4, ww = w * [1.05, .82, .74, .52, .06][j]; g.p.push(c[0] + sd * u * len, c[1] + u * u * len * up + u * len * .22 + e * ww, c[2] + .06 * u * Math.sin(u * 4 + ph) + e * u * .022 * Math.sin(u * 9 + ph)); g.h.push(0); g.v.push(.5 + sd * u * .5, clamp(t0 + e * .02, 0, 1)); }
          for (let j = 0; j < 4; j++) { const a = j * 2; g.idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } all.push(g); }
        return k.join(all.map(upright)); };
      const G = [.4, 1.9, 3.7].map(waka), c = k.tone('#3a3716', '#75642a'), l = [[], [], []]; for (let i = 0; i < N(130); i++) { const [x, y, z] = spot(); if (z > 2.6 && Math.abs(x) < 4) continue; const s = rnd(.6, 1.9); l[i % 3].push({ x, y: y - .04, z, s, w: s * rnd(.65, 1.1), ry: rnd(-.9, .9), c: c() }); }
      const m = weed('kelp', 'float e=abs(vV.x-.5)*2.,nn=n2(vec2(vV.x*13.+vR*31.,vV.y*24.)),n1=n2(vec2(vV.x*3.+vR*9.,vV.y*6.+vR*17.)); diffuseColor.rgb*=(.42+.55*vH)*(.66+.55*vR)*(.72+.30*nn+.30*n1); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.05,1.25,.75),sm(.4,1.,e)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.255,.200,.085)*(.6+.5*vH),sm(.09,.02,e)*.75); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.36,.33,.22),sm(.72,.86,nn)*sm(.5,.9,vV.y)*.4);', .48); G.forEach((g, i) => many(g, m, l[i], 3, dm));
      // カジメ。1本の茎の先に、しわのある帯が束になって付く
      const kaji = q => { const st = () => k.blade(5, .017, t => [.02 * Math.sin(t * 3 + q), t * .30, 0, 1.2 - .3 * t]), all = [st(), k.turn(st(), 1.57)]; all.forEach(g => { g.v = g.v.map((v, i) => i % 2 ? 0 : v); });
        for (let i = 0; i < 10; i++) { const L = rnd(.48, .78), w = rnd(.055, .085), lay = rnd(.35, .75), g = k.frond(7, 2, w, t => [0, .28 + L * (.95 * t - .38 * t * t), L * (.12 * t + lay * t * t), t < .1 ? .5 : .35 + .72 * Math.sin(PI * Math.min(1, t * .86 + .10))], .30, .25, 2.6, i * 1.7); g.v = g.v.map((v, j) => j % 2 ? .15 + v * .85 : v); all.push(k.turn(g, 1.57 + (i / 10 - .5) * 3.9 + rnd(-.2, .2))); }
        return k.join(all.map(upright)); };
      const K = [.6, 2.5].map(kaji), l2 = [[], []], c2 = k.tone('#3d2f14', '#6e5324'); for (let i = 0; i < N(120); i++) { const [x, y, z] = spot(), s = rnd(.5, 1.25); l2[i % 2].push({ x, y: y - .04, z, s, w: s * rnd(.8, 1.15), ry: rnd(-.7, .7), c: c2() }); }
      const m2 = weed('strap', 'float n1=n2(vec2(vV.x*4.+vR*20.,vV.y*9.+vR*7.)),wr=n2(vec2(vV.x*7.+vR*9.,vV.y*44.)); diffuseColor.rgb*=(.45+.75*vV.y)*(.68+.5*vR)*(.70+.35*n1+.25*wr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.30,.26,.13),sm(.70,.9,n1)*.35);', .42); K.forEach((g, i) => many(g, m2, l2[i], 3, dm)); }
    { // 岩の短い海藻。二またに枝分かれする紅藻と、細かく白っぽい石灰藻
      const fork = (n, w, sp) => { const g = { p: [], h: [], v: [], idx: [] }, go = (x, y, z, a, b, l, r, d) => { const cb = Math.cos(b), sb = Math.sin(b), X = x + Math.sin(a) * l * cb, Y = y + Math.cos(a) * l, Z = z + Math.sin(a) * l * sb, o = g.p.length / 3, ax = Math.cos(a) * cb, ay = -Math.sin(a), az = Math.cos(a) * sb, q = d ? r : r * .45; g.p.push(x - ax * r * .8, y - ay * r * .8, z - az * r * .8, x + ax * r * .8, y + ay * r * .8, z + az * r * .8, X - ax * q, Y - ay * q, Z - az * q, X + ax * q, Y + ay * q, Z + az * q); g.h.push(0, 0, 0, 0); g.v.push(0, (2 - d) / 3, 1, (2 - d) / 3, 0, (3 - d) / 3, 1, (3 - d) / 3); g.idx.push(o, o + 1, o + 2, o + 1, o + 3, o + 2); if (d) for (const s of [-1, 1]) go(X, Y, Z, a + s * sp * rnd(.5, 1.3), b + rnd(-.7, .7), l * rnd(.62, .9), r * .85, d - 1); }; for (let i = 0; i < n; i++) go(0, 0, 0, rnd(.1, .75), i / n * TAU + rnd(.6), rnd(.32, .44), w, 2); return k.join([upright(g)]); };
      const G = [fork(5, .085, .55), fork(6, .034, .70)], l = [[], []], cs = [k.tone('#451721', '#7d3540'), k.tone('#3c4419', '#6b7430'), k.tone('#553018', '#8f5c30'), k.tone('#8a6a68', '#c0a8a0')]; for (let i = 0; i < N(1700); i++) { const t = rnd() < .85 ? top[Math.floor(rnd(top.length))] : spot(), j = clamp(Math.floor(noise(t[0] * 1.1, t[1], t[2] * 1.1) * 5.2 - .6), 0, 3), s = rnd(.08, .23); l[j === 3 ? 1 : 0].push({ x: t[0] + rnd(-.09, .09), y: t[1] - .025, z: t[2] + rnd(-.09, .09), s, w: s * rnd(.8, 1.3), ry: rnd(-.8, .8), c: cs[j]() }); }
      const m = weed('turf', 'diffuseColor.rgb*=(.38+.85*vV.y)*(.70+.55*vR);', .32); G.forEach((g, i) => many(g, m, l[i], 2)); }
    /* 奥の明かり（逆光）と、濁りの幕 */
    { const b = flat(new THREE.PlaneGeometry(50, 16), VS, 'void main(){ vec3 c=sea(vP.y); vec2 q=(vP.xy-vec2(.4,5.0))/vec2(6.5,3.7); float g=exp(-dot(q,q)), n=n2(vec2(vP.x*.35-uTide.y*.05,vP.y*.9+vP.x*.12)); c+=mix(vec3(.02,.04,.09),vec3(.46,.58,.36),uDay)*g*(.65+.7*n); gl_FragColor=vec4(c,1.);' + OUT); b.position.set(0, 3, -Z - 1.6); b.renderOrder = 5; }
    [[-2.5, .50], [-.6, .34], [2.4, .20]].forEach(([z, a], i) => { const b = flat(new THREE.PlaneGeometry(34, 8), VS, `void main(){ vec2 q=vec2(vP.x*.30-uTide.y*${(.16 + i * .06).toFixed(2)},vP.y*.95+vP.x*.16+${i}.7); float n=n2(q+n2(q*2.3)*.7)*.65+n2(q*vec2(2.6,3.4)-vec2(uTide.y*.12,0.))*.35; float a=sm(.34,.86,n)*${a.toFixed(2)}*(.8+.25*uTide.x)*sm(-.2,1.,vP.y); float w=n2(vec2(q.x*1.7,q.y*3.6+n*1.5)),f=sm(.50,.86,w*.6+n*.5)*sm(1.6,4.6,vP.y+(n-.5)*2.)*(.35+.4*uTide.x); gl_FragColor=vec4(mix(sea(vP.y+.5)*1.08,mix(vec3(.06,.11,.17),vec3(.62,.82,.66),uDay),f),clamp(a+f*.42,0.,.85));` + OUT, { transparent: true, depthWrite: false }); b.position.set(0, 2.4, z); b.renderOrder = 8; });
    /* うねる水面。白い泡の筋と渦 */
    { const wave = 'float dip(vec2 q){float r=length(q-uVor.xy);return uVor.z*.9/(1.+r*r*1.9);}\n', s = flat(new THREE.PlaneGeometry(36, 15, 120, 50), wave + 'void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);float a=.10+.07*uTide.x;w.y+=a*(sin(w.x*.9-uT*1.7+w.z*.5)+.6*sin(w.x*1.9-uT*2.6-w.z*1.3)+.35*sin(w.x*3.7-uT*3.9+w.z*2.2))-dip(w.xz);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}',
      `void main(){ vec2 q=vP.xz,d=q-uVor.xy; float r=length(d)+.02, sw=uVor.z*4.2/(1.+r*1.6), c=cos(sw),s=sin(sw); vec2 e=uVor.xy+mat2(c,-s,s,c)*d; vec2 f=vec2(e.x*.42-uTide.y*.26,e.y*1.25); float n=n2(f+n2(f*2.)*1.1)*.6+n2(f*vec2(3.1,3.7))*.4;
        float an=atan(d.y,d.x), arm=.5+.5*sin(an*2.+log(r)*5.5+uT*4.2), foam=sm(.47,.74,n+.10*uTide.x)+uVor.z*exp(-r*1.15)*(.35+.9*arm*n2(q*6.+uT)); float l=texture2D(uCaus,q*vec2(.13,.24)-vec2(uTide.y*.02,0.)).r; float far=clamp((uBox.z-vP.z)/uBox.w,0.,1.2);
        vec3 day=mix(vec3(.05,.17,.135),vec3(.42,.68,.50),l*.8+.2*n)+vec3(.55,.60,.50)*exp(-d.x*0.-pow(abs(q.x-.4)*.2+1e-4,2.)); vec3 k=mix(day*.72,vec3(.80,.95,.82),clamp(foam,0.,1.)*.74), m=mix(vec3(.012,.035,.06),vec3(.16,.27,.40),clamp(l*.5+foam*.6,0.,1.)); k=mix(m,k,uDay); gl_FragColor=vec4(mix(k,sea(vP.y),1.-exp(-far*far*1.0-far*.25)),1.);` + OUT, { side: THREE.DoubleSide }); s.rotation.x = -PI / 2; s.position.set(0, SURF, 2); s.renderOrder = 6; }
    k.rays({ n: 9, gain: .22, tilt: -.34, day: 'vec3(.72,.95,.66)' });
    /* 斜めに走る粒の筋。細い板を流れの向きに寝かせる */
    { const n = N(2300), p = [], c = [], r = [], ix = []; for (let i = 0; i < n; i++) { const b = [rnd(-12, 12), rnd(-1.6, 6.4), rnd(-3.6, 5.6)], q = [rnd(), rnd(), rnd()]; for (const o of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.push(...b); c.push(...o); r.push(...q); } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aC', new THREE.Float32BufferAttribute(c, 2)); g.setAttribute('aQ', new THREE.Float32BufferAttribute(r, 3)); g.setIndex(ix);
      const o = flat(g, `attribute vec2 aC; attribute vec3 aQ; varying float vA; void main(){ vU=aC; vec3 p=position; float sp=.65+.7*aQ.x; p.x=mod(p.x+uTide.y*sp+12.,24.)-12.; float k=p.x*.55+p.z*1.3+uT*.5; p.y+=-.15*p.x+.26*sin(k); vec2 d=normalize(vec2(1.,-.15+.143*cos(k))); float l=.014+.13*uTide.x*sp*(.3+aQ.y), h=.0045+.013*aQ.y*aQ.y; p.xy+=d*aC.x*l+vec2(-d.y,d.x)*aC.y*h; vP=p; float far=clamp((uBox.z-p.z)/uBox.w,0.,1.2); vA=exp(-far*2.2)*(.22+.62*aQ.z)*sm(uBox.y,uBox.y-.25,p.y); gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`,
        'varying float vA; void main(){ float a=(1.-vU.x*vU.x)*(1.-vU.y*vU.y); gl_FragColor=vec4(mix(vec3(.22,.50,.85),vec3(.92,1.,.86),uDay),a*min(vA*mix(.6,1.5,uDay),1.)); }', { transparent: true, depthWrite: false }); o.renderOrder = 10; }
    /* 泡。流れの筋に乗るもの・渦に巻き込まれて柱になるもの・触った所で渦を巻くもの */
    const dots = (n, f, vs) => { const g = new THREE.BufferGeometry(), p = [], r = []; for (let i = 0; i < n; i++) { p.push(...f(i)); r.push(rnd()); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 1)); const o = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: all, transparent: true, depthWrite: false, vertexShader: COMMON + HEAD + 'uniform float uScale; attribute float aR; varying float vA;\n' + vs, fragmentShader: COMMON + 'varying float vA; ' + k.bubbleShader })); o.frustumCulled = false; o.renderOrder = 10; scene.add(o); };
    const END = 'vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;', line = Array.from({ length: 11 }, () => [rnd(1.2, 4.6), rnd(-2.6, 3.2), rnd(-12, 12)]);
    dots(N(1000), i => { const q = line[i % 11], s = Math.pow(rnd(), 1.4); return [q[2] - s * 6.5, q[0] + rnd(-1, 1) * (.05 + s * .30), q[1] + rnd(-1, 1) * (.05 + s * .35)]; }, `void main(){vec3 p=position;p.x=mod(p.x+uTide.y*.95+12.,24.)-12.;float k=p.x*.55+p.z*1.3+uT*.5;p.y+=-.13*p.x+.26*sin(k)+.06*sin(uT*3.+aR*40.);${END}gl_PointSize=(.014+.040*aR*aR*aR)*uScale/-m.z;vA=exp(-clamp((uBox.z-p.z)/uBox.w,0.,1.2)*1.9)*.9*sm(uBox.y,uBox.y-.2,p.y);}`);
    dots(N(420), () => [rnd(), rnd(), rnd()], `void main(){float f=fract(position.x+uT*(.10+.10*aR)),d=1.-f,y=(.15+2.5*uVor.z)*f; float r=(.05+.42*pow(clamp(d,.0001,1.),1.6))*(.75+.5*position.y), a=position.z*6.2832+uT*(5.+4.*f)+f*7.; vec3 p=vec3(uVor.x+cos(a)*r+f*f*(.5+.5*uTide.x)*1.2,uBox.y-.35-uVor.z*.35-y,uVor.y+sin(a)*r);${END}gl_PointSize=(.014+.045*aR*aR)*uScale/-m.z;vA=uVor.z*sm(1.,.75,f)*sm(0.,.06,f)*.85;}`);
    dots(150, () => [rnd(), rnd(), rnd()], `void main(){float t=uSw.w,e=t*(.7+.6*aR),r=(.10+1.15*(1.-exp(-e*1.6)))*(.25+.75*position.x),a=position.y*6.2832+(7.+5.*(1.-position.x))*(1.-exp(-t*.9)); vec3 p=uSw.xyz+vec3(cos(a)*r+t*t*.35*uTide.x,sin(a)*r*.75+t*.22+(position.z-.5)*.2,sin(a)*r*.55+(position.z-.5)*.5);${END}gl_PointSize=(.018+.075*aR*aR)*uScale/-m.z;vA=sm(0.,.05,t)*sm(3.2,1.2,t+aR*.9)*.95;}`);

    const sun = k.sun({ pos: [-2.2, 9, 1.8], day: '#f4ffe0', skyDay: '#a9d6bd', groundDay: '#3c4a38', power: [.30, 2.7], fill: [.34, .82] });
    return {
      light: sun,
      step(dt) {
        const t = api.time, B = G.bait, want = 1.0 + .42 * Math.sin(t * .37 + 1.2) + .26 * Math.sin(t * .91) + U.uFlow.value * 1.0; G.tide += (Math.max(.15, want) - G.tide) * near(dt, 1.6); G.held += (G.tide - G.held) * near(dt, .55); G.drift += dt * G.tide * 3.1; my.uTide.value.set(G.tide, G.drift % 2400, 0, 0);
        const c = (t / 19 + .35) % 1, s = ss(0, .22, c) * ss(1, .8, c); my.uVor.value.set(-4.2 + c * 7.6, -.2 + Math.sin(t * .13) * .9, s * (.55 + .35 * Math.min(1.6, G.tide)), 0); if (G.sw < 9) my.uSw.value.w = G.sw += dt;
        if (B.on) { B.t += dt; B.x = B.tx - 8 * Math.exp(-B.t * 1.25) + Math.sin(t * .9) * .4 + (B.t > 10 ? Math.pow(B.t - 10, 2) * 1.3 : 0); B.y = 2.55 + Math.sin(t * .6) * .35; B.z = 1.35 + Math.sin(t * .47) * .5; B.r = .62 + .2 * Math.sin(t * 1.1) + .1 * Math.min(4, B.t); if (B.t > 14) B.on = false; }
      },
      feed(x) { const B = G.bait; B.S = api.kindOf('iwashi'); B.tx = clamp(x, -X + 1.5, X - 1.5); if (!B.on || B.t > 9) { B.on = true; B.t = 0; } else B.t = Math.min(B.t, 3); B.x = B.on && B.t ? B.x : B.tx - 8; for (const f of B.S.list) if (!f.live) { f.live = true; f.x = B.tx - 8 - rnd(0, 2.5); f.y = 2.5 + rnd(-.8, .8); f.z = .7 + rnd(-.8, .8); f.vx = 5; f.vy = f.vz = 0; f.yaw = 0; } for (const f of api.all) f.late0 = rnd(1.5, 4); },
      touch(x, y, z) { my.uSw.value.set(x, y, z + .5, 0); G.sw = 0; api.blip(260, .06); return false; }
    };
  }
  /* 潮の音。低いうなりが、寄せては引くように強弱する */
  function audio({ ac, bus }) {
    const n = ac.sampleRate * 5 | 0, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0), m = 6000; let l = 0, q = 7; for (let i = 0; i < n; i++) { q = q * 16807 % 2147483647; l += (q / 1073741823.5 - 1 - l) * .09; d[i] = l; } for (let i = 0; i < m; i++) d[i] = d[i] * i / m + d[n - m + i] * (1 - i / m);
    for (const [hz, vol, lfo, dep] of [[240, .85, .07, .35], [900, .22, .13, .12]]) { const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), a = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - m) / ac.sampleRate; f.type = 'lowpass'; f.frequency.value = hz; g.gain.value = vol; o.frequency.value = lfo; a.gain.value = dep; o.connect(a).connect(g.gain); s.connect(f).connect(g).connect(bus); s.start(); o.start(); }
  }
  Tanks.add({
    key: 'rapids', poke: true, name: '激流の海', sub: '濁りの奥から巨大魚', hint: '水の中を押すと、魚が身をひるがえします。小魚をまくと、大きな魚が突っ込んできます。', W, D, SURF, top: 4.4, base: -.1, eyeY: 2.45, ground, build, audio, zBack: -4.2, feedY: 4.2,
    water: { night: [.007, .024, .042], low: [.010, .050, .047], high: [.088, .250, .180] }, fog: { far: 1.9, side: 0, haze: 1.05, net: .6 }, exposure: 1.12, bloom: .6, tools: { feed: '小魚をまく', flow: '激流', night: '夜' },
    kinds: {
      tuna: { name: 'クロマグロ', note: '全長3mにもなる。体を固く保ち、尾で進む', n: 3, len: 3.3, lay: [2, 3], v: 2, spread: [.6, .35, .5], dot: '#8fb8e8', wave: [0, 0], shape: shape.tuna, skin: skin.tuna, part: [80, 11, .12, .245, -.12, 13], iris: 'vec3(.42,.46,.44)', fhead: N2, motion: STIFF, act: act.tuna, init(f, i) { f.q = [.35, 2.9, 4.7][i]; f.x = 7.6 * Math.cos(f.q); f.z = -1.15 + 2.9 * Math.sin(f.q); f.y = 2.3; f.yaw = [2.6, 2.2, 0][i]; f.late0 = 0; } },
      buri: { name: 'ブリ', note: '約1m。体の横に黄色い線が通る', n: 9, len: 1.3, lay: [2.5, 3.5], v: 1, spread: [2.0, .55, 1.0], dot: '#ffd84f', wave: [.055, .03], shape: shape.buri, skin: skin.buri, part: [60, 8, .2, .235, -.05, 13], iris: 'vec3(.72,.66,.38)', act: act.buri, init(f) { f.yaw = PI; f.late0 = 0; }, lead(S, t) { S.ax = 3.3 * Math.sin(t * .075 + .4) - .2; S.ay = 3.0 + .45 * Math.sin(t * .11); S.az = -.4 + 1.3 * Math.sin(t * .09 + 1); } },
      madai: { name: 'マダイ', note: '大きいもので約1m。体に青い点が散る。鳴門の速い潮のものは「鳴門鯛」と呼ばれる', n: 5, len: .92, lay: [1.2, 1.9], v: .8, spread: [2.3, .35, .8], dot: '#ff8f7a', wave: [.05, .035], shape: shape.madai, skin: skin.madai, part: [44, 6, .7, .27, .0, 15], iris: 'vec3(.80,.62,.36)', act: act.madai, init(f) { f.yaw = PI; f.late0 = 0; }, lead(S, t) { S.ax = 1.6 * Math.sin(t * .05 + 2.6) + .3; S.ay = 1.62 + .2 * Math.sin(t * .13); S.az = 1.15 + .35 * Math.sin(t * .1); } },
      kue: { name: 'クエ', note: '1mを超えるハタのなかま。昼は岩陰にひそむ', n: 1, len: 1.62, lay: [.8, .8], v: .5, spread: [0, 0, 0], dot: '#b99a6a', wave: [.05, .05], shape: shape.kue, skin: skin.kue, part: [64, 9, .28, .285, -.25, 17], iris: 'vec3(.55,.42,.20)', act: act.kue, init(f) { f.x = -2.35; f.z = .55; f.y = ground(f.x, f.z) + .3; f.yaw = PI; f.at = 0; f.wait = 14; f.zeal = 1; f.late0 = 0; } },
      iwashi: { name: 'マイワシ', note: '体の横に黒い点が並ぶ。大きな魚の大事な食べもの', n: 72, len: .34, lay: [-9, -9], v: 1, spread: [0, 1, 0], wave: [.09, .03], shape: shape.iwashi, skin: skin.iwashi, part: [30, 4, .4, .25, .1, 7], act: act.iwashi, shadow: false, init(f, i) { f.live = false; f.y = -9; f.x = 0; f.ring = Math.sqrt((i * .381) % 1); } }
    }
  });
})();
