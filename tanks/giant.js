/* 大水槽。水族館の大きなアクリル窓の前に立って見上げる絵（1 = 約2m。幅32m・深さ約13m） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { U, noise, COMMON, rnd } = Tank, W = 16, D = 9, X = W / 2, Z = D / 2, SURF = 6.4, PI = Math.PI, TAU = PI * 2;
  const near = (d, k) => 1 - Math.exp(-d * k), wrap = a => a - TAU * Math.round(a / TAU), ground = (x, z) => .10 + ss(1.5, -4.5, z) * .35 + (noise(x * .45, 3, z * .45) - .5) * .35 * ss(4.5, 2, z);
  /* uSh: イワシの群れの真ん中と、光の波の位置  uPp: 人の動き（手を上げる強さ） */
  const my = { uSh: { value: new THREE.Vector4() }, uPp: { value: new THREE.Vector4() } }, all = Object.assign({}, U, my);
  let G;   // いま開いている水槽の、餌とイワシの群れの様子。build で作り直す

  /* ── 形 ── 頭が +x、背が +y */
  const { curve } = Fish.Builder(), cr = (P, t) => { const n = P.length - 1, f = Math.min(n - 1e-6, t * n), i = f | 0, k = f - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)]; return b.map((q, j) => q + .5 * k * (c[j] - a[j] + k * (2 * a[j] - 5 * q + 4 * c[j] - d[j] + k * (3 * (q - c[j]) + d[j] - a[j])))); };
  function mesh() {
    const pos = [], key = [], idx = [], vert = (p, a, b, c, d) => { pos.push(...p); key.push(a, b, c, d); return pos.length / 3 - 1; };
    const grid = (n, m, f) => { let q = null; for (let i = 0; i <= n; i++) { const r = []; for (let j = 0; j <= m; j++) r.push(f(i / n, j / m)); if (q) for (let j = 0; j < m; j++) idx.push(q[j], q[j + 1], r[j], q[j + 1], r[j + 1], r[j]); q = r; } };
    return {
      grid, vert,
      body(top, bot, wid, tx, { nu = 34, ns = 20, sq = .85, pw = 1.5, blunt = 0, bump = () => 1 } = {}) { grid(nu + 1, ns, (i, j) => { const e = i * (nu + 1) / nu, u = Math.min(1, Math.pow(Math.min(1, e), pw)), a = j * TAU, s = Math.sin(a), c = Math.cos(a), k = e > 1 ? .05 : 1, z = u * (top.length - 1), r = v => (!blunt && z < 1 ? v[0] + (v[1] - v[0]) * Math.sqrt(z) : curve(v, u)) * k, b = bump(u, s); return vert([.5 - u * (.5 - tx) - (e > 1 ? .012 : 0), (s > 0 ? r(top) : r(bot)) * s * b, r(wid) * Math.sign(c) * Math.pow(Math.abs(c), sq) * b], u * (.5 - tx), s, 0, 0); }); },
      sheet(part, A, B, { n = 8, m = 6, bul = 0, arch = 0, flip = [1] } = {}) { for (const g of flip) grid(n, m, (s, t) => { const a = cr(A, t), b = cr(B, t), k = 4 * s * (1 - s), x = a[0] + (b[0] - a[0]) * s - t * k * bul; return vert([x, a[1] + (b[1] - a[1]) * s + k * arch, (a[2] + (b[2] - a[2]) * s) * g], .5 - x, t, part, s); }); },
      eyes(x, y, z, r) { for (const s of [-1, 1]) grid(5, 10, (i, j) => { const a = i * PI * .55, b = j * TAU; return vert([x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(a) * Math.sin(b) * r, s * (z + Math.cos(a) * r * .5)], 0, Math.cos(a), 4, 0); }); },
      done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(key, 4)); g.setIndex(idx); g.computeVertexNormals(); return g; }
    };
  }
  const both = { flip: [-1, 1], n: 6, m: 8 };
  const shape = {
    whale() {   // 平たく幅の広い頭、口は頭の先端。背と脇に稜線
      const b = mesh(), T = [.023, .043, .057, .068, .076, .075, .064, .049, .035, .024, .016], B = [.026, .051, .063, .069, .069, .062, .049, .036, .025, .017, .012], Wd = [.071, .086, .090, .088, .082, .073, .060, .045, .031, .020, .013];
      b.body(T, B, Wd, -.36, { nu: 64, ns: 56, sq: .8, pw: 1.25, blunt: 1, bump: (u, s) => 1 + ss(.16, .3, u) * ss(1, .85, u) * (.055 * Math.exp(-Math.pow((s - .86) / .045, 2)) + .06 * Math.exp(-Math.pow((s - .55) / .06, 2)) + .06 * Math.exp(-Math.pow((s - .12) / .07, 2))) });
      b.grid(9, 28, (i, j) => { const a = j * TAU, s = Math.sin(a), c = Math.cos(a), q = Math.min(1, i * 3), h = Math.max(0, i * 1.5 - .5), k = (1 - .20 * q * q) * (1 - Math.pow(h, 3) * .99); return b.vert([.5 + .012 * Math.sin(q * PI * .8) - h * .09, (s > 0 ? T[0] : B[0]) * s * k, Wd[0] * Math.sign(c) * Math.pow(Math.abs(c), .8) * k], i < .12 ? 0 : -.008 - h * .06, s, 0, 0); });   // 丸い唇と、口の中
      b.sheet(1, [[-.33, .012, 0], [-.40, .062, 0], [-.46, .118, 0], [-.515, .162, 0]], [[-.375, .0, 0], [-.415, .035, 0], [-.462, .088, 0], [-.517, .160, 0]], { n: 7, m: 12 }); b.sheet(1, [[-.33, -.010, 0], [-.385, -.05, 0], [-.43, -.092, 0], [-.458, -.115, 0]], [[-.375, 0, 0], [-.405, -.022, 0], [-.435, -.062, 0], [-.460, -.113, 0]], { n: 7, m: 10 });
      b.sheet(2, [[-.045, .070, 0], [-.085, .115, 0], [-.135, .142, 0]], [[-.145, .050, 0], [-.146, .085, 0], [-.156, .136, 0]], { m: 8 }); b.sheet(2, [[-.215, .034, 0], [-.24, .052, 0], [-.262, .062, 0]], [[-.255, .026, 0], [-.262, .040, 0], [-.272, .058, 0]]); b.sheet(2, [[-.225, -.024, 0], [-.25, -.042, 0], [-.27, -.052, 0]], [[-.262, -.018, 0], [-.27, -.03, 0], [-.28, -.049, 0]]);
      b.sheet(2, [[.245, -.034, .072], [.20, -.052, .135], [.135, -.075, .195], [.075, -.092, .222]], [[.150, -.036, .066], [.130, -.052, .115], [.100, -.074, .170], [.070, -.092, .219]], { flip: [-1, 1], n: 8, m: 12 }); b.sheet(2, [[-.09, -.046, .030], [-.12, -.062, .052], [-.145, -.070, .062]], [[-.135, -.04, .026], [-.145, -.055, .044], [-.155, -.068, .058]], both);
      b.eyes(.452, -.004, .0815, .0062); return b.done();
    },
    manta() {   // 幅を 1 とした三角の翼。w = 中心から翼の先まで
      const b = mesh(), LE = [.200, .203, .196, .160, .122, .086, .050, .012, -.030, -.074, -.125], TE = [-.205, -.185, -.158, -.140, -.128, -.120, -.115, -.113, -.114, -.119, -.127], TH = [.056, .052, .042, .031, .023, .017, .0125, .009, .006, .004, .002];
      for (const g of [-1, 1]) for (const f of [1, -1]) b.grid(26, 16, (s, t) => { const a = Math.pow(s, .9), q = Math.pow(t, 1.35), x0 = a < 1 ? lerp(LE, a) : LE[10], x1 = lerp(TE, a), mouth = ss(.24, .16, a), pr = Math.min(1, Math.pow(q, .5) * 1.9) * Math.pow(1 - q, .8) * 1.12, h = lerp(TH, a) * Math.max(pr, mouth * .42 * (1 - q)); return b.vert([x0 + (x1 - x0) * q, (f > 0 ? h : -h * .72), g * a * .5], .5 - (x0 + (x1 - x0) * q), f, 0, a); });
      b.grid(2, 16, (i, j) => b.vert([.2 - i * .06, 0, (j - .5) * .19], -.05, 0, 0, 0));   // 口の奥
      b.sheet(3, [[.200, .012, .088], [.245, .008, .098], [.285, -.012, .092], [.300, -.030, .084]], [[.185, -.020, .104], [.235, -.032, .110], [.272, -.046, .100], [.292, -.050, .088]], { flip: [-1, 1], n: 5, m: 8 });   // 頭のひれ
      b.grid(14, 5, (i, j) => { const a = j * TAU, r = .0105 * (1 - i * .82); return b.vert([-.19 - i * .42, Math.sin(a) * r + .004, Math.cos(a) * r], .69 + i * .4, 1, 0, 0); }); b.sheet(2, [[-.165, .02, 0], [-.19, .042, 0]], [[-.205, .01, 0], [-.212, .034, 0]], { n: 3, m: 3 }); b.eyes(.168, -.004, .107, .008); return b.done();
    },
    hammer() {
      const b = mesh(); b.body([.012, .030, .046, .060, .068, .066, .056, .042, .028, .018, .012], [.012, .028, .044, .055, .058, .054, .045, .033, .022, .015, .011], [.016, .034, .044, .052, .055, .051, .042, .031, .021, .013, .009], -.27, { nu: 34, ns: 20 });
      for (const f of [1, -1]) b.grid(24, 8, (i, j) => { const s = i * 2 - 1, a = Math.abs(s), x0 = .518 - .050 * Math.pow(a, 1.7) - .010 * Math.exp(-s * s * 90) - .007 * Math.exp(-Math.pow((a - .55) / .14, 2)), x1 = .432 - .006 * a, h = .0135 * (1 - .35 * a) * Math.sqrt(Math.max(0, 1 - Math.pow(a, 9))); return b.vert([x0 + (x1 - x0) * j, f * h * Math.min(1, Math.sin(PI * (.06 + j * .88)) * 1.25) + .002, s * .128], .05, f, 0, 0); });
      b.eyes(.462, .002, .127, .0085); b.sheet(1, [[-.25, .010, 0], [-.34, .062, 0], [-.43, .125, 0], [-.50, .165, 0]], [[-.285, 0, 0], [-.355, .030, 0], [-.43, .092, 0], [-.505, .158, 0]], { m: 10 }); b.sheet(1, [[-.25, -.010, 0], [-.295, -.045, 0], [-.325, -.072, 0]], [[-.285, 0, 0], [-.305, -.022, 0], [-.332, -.066, 0]]);
      b.sheet(2, [[.215, .055, 0], [.165, .125, 0], [.115, .180, 0]], [[.105, .062, 0], [.105, .11, 0], [.088, .172, 0]], { m: 8 }); b.sheet(2, [[-.155, .028, 0], [-.18, .046, 0]], [[-.20, .02, 0], [-.225, .03, 0]], { m: 3 }); b.sheet(2, [[-.145, -.03, 0], [-.18, -.058, 0]], [[-.20, -.018, 0], [-.222, -.042, 0]], { m: 3 });
      b.sheet(2, [[.265, -.03, .046], [.215, -.055, .105], [.165, -.072, .145]], [[.195, -.034, .044], [.18, -.055, .09], [.152, -.072, .140]], both); b.sheet(2, [[-.03, -.046, .025], [-.06, -.06, .055]], [[-.08, -.04, .022], [-.085, -.056, .048]], both); return b.done();
    },
    zebra() {   // 尾びれが体と同じくらい長い。脇に稜線
      const b = mesh(); b.body([.020, .040, .052, .060, .062, .057, .049, .040, .031, .023, .017], [.020, .036, .040, .042, .042, .040, .035, .029, .023, .018, .014], [.026, .050, .058, .060, .058, .051, .042, .033, .024, .016, .010], -.06, { nu: 34, ns: 32, sq: .9, bump: (u, s) => 1 + ss(.2, .35, u) * ss(1, .9, u) * (.09 * Math.exp(-Math.pow((s - .62) / .07, 2)) + .08 * Math.exp(-Math.pow((s - .08) / .09, 2)) + .10 * Math.exp(-Math.pow((s - 1) / .02, 2))) });
      b.sheet(1, [[-.04, .016, 0], [-.18, .040, 0], [-.32, .052, 0], [-.44, .054, 0], [-.50, .040, 0]], [[-.04, -.013, 0], [-.18, -.030, 0], [-.32, -.022, 0], [-.44, .006, 0], [-.505, .032, 0]], { n: 6, m: 22 }); b.sheet(2, [[.21, .055, 0], [.16, .09, 0], [.125, .108, 0]], [[.08, .045, 0], [.082, .07, 0], [.078, .096, 0]]); b.sheet(2, [[.05, .035, 0], [.02, .06, 0], [-.005, .07, 0]], [[-.03, .02, 0], [-.025, .038, 0], [-.032, .058, 0]]);
      b.sheet(2, [[.33, -.02, .056], [.27, -.03, .13], [.20, -.034, .175]], [[.21, -.024, .054], [.17, -.032, .11], [.155, -.035, .16]], { ...both, bul: .015 }); b.sheet(2, [[.13, -.034, .03], [.10, -.04, .07]], [[.06, -.03, .026], [.045, -.038, .06]], both); b.eyes(.44, .016, .050, .0075); return b.done();
    },
    aji() {
      const b = mesh(); b.body([.010, .085, .125, .145, .146, .132, .105, .072, .042, .021, .015], [.010, .062, .098, .122, .132, .124, .100, .068, .038, .020, .015], [.006, .036, .050, .056, .056, .049, .039, .027, .017, .012, .008], -.35, { nu: 18, ns: 12 });
      for (const s of [1, -1]) b.sheet(1, [[-.34, .013 * s, 0], [-.40, .075 * s, 0], [-.46, .13 * s, 0], [-.52, .165 * s, 0]], [[-.36, 0, 0], [-.405, .03 * s, 0], [-.455, .085 * s, 0], [-.522, .162 * s, 0]], { n: 3, m: 6 }); b.sheet(2, [[.02, .135, 0], [-.04, .205, 0], [-.10, .235, 0]], [[-.32, .025, 0], [-.325, .035, 0], [-.335, .045, 0]], { n: 10, m: 3 }); b.sheet(2, [[-.03, -.125, 0], [-.08, -.18, 0], [-.12, -.2, 0]], [[-.32, -.022, 0], [-.325, -.032, 0], [-.335, -.04, 0]], { n: 9, m: 3 });
      b.sheet(3, [[.19, -.02, .05], [.09, -.05, .085], [-.01, -.10, .09]], [[.18, -.05, .048], [.08, -.075, .078], [-.012, -.103, .088]], { flip: [-1, 1], n: 3, m: 5 }); b.eyes(.385, .035, .040, .029); return b.done();
    },
    iwashi() { const b = mesh(); b.body([.01, .062, .082, .066, .03, .016], [.008, .062, .09, .070, .03, .016], [.005, .036, .046, .036, .016, .008], -.34, { nu: 6, ns: 6 }); for (const s of [1, -1]) b.sheet(1, [[-.32, .02 * s, 0], [-.5, .12 * s, 0]], [[-.36, 0, 0], [-.49, .10 * s, 0]], { n: 1, m: 2 }); return b.done(); }
  };
  function lerp(v, t) { const f = clamp(t) * (v.length - 1), i = Math.min(v.length - 2, f | 0); return v[i] + (v[i + 1] - v[i]) * (f - i); }
  const F = 'if(part>.5)', N2 = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1.,0.)),f.x),mix(h2(i+vec2(0.,1.)),h2(i+1.),f.x),f.y);}\n';
  const SPOT = N2 + 'float dots(vec2 p,float r,float j){vec2 i=floor(p),f=fract(p)-.5;vec2 o=(vec2(h2(i),h2(i+5.3))-.5)*j;float e=max(fwidth(p.x),fwidth(p.y));return sm(r+e*.7+.03,r-e*.7-.03,length(f-o))*min(1.,.35/max(e,.05));}\n';
  const skin = {
    whale: `float a=asin(clamp(v,-1.,1.)), be=sm(-.10,-.42,v+.05*sin(u*20.)); vec3 dk=mix(vec3(.060,.105,.150),vec3(.030,.058,.090),sm(.1,.9,v)); dk*=.55+.36*n2(vec2(u*46.,a*9.)); vec3 pl=vec3(.62,.72,.70);
      float hd=sm(.33,.26,u), cx=u*33., bars=sm(.16,.06,abs(fract(cx)-.5))*(.35+.65*n2(vec2(floor(cx),a*4.))), spt=dots(vec2(cx+.5,a*4.3+.2),.15,.14), hs=dots(vec2(u*78.,a*10.),.20,.6); float hz=sm(.07,.02,abs(fract(a*4.3+.7)-.5))*.35;
      float m=mix(max(spt,max(bars*.30,hz*.35)),hs*.9,hd)*(1.-be); col=mix(dk,pl,m*.85); col=mix(col,vec3(.60,.68,.70),be); float gs=0.; for(int i=0;i<5;i++) gs=max(gs,sm(.0030,.0008,abs(u-.192-float(i)*.0165-.012*v*v))); col*=1.-.75*gs*sm(-.45,-.2,v)*sm(.62,.4,v); bumpH-=gs*.01;
      col*=1.-.5*sm(.008,.0,u); if(u<-.005){ col=vec3(.050,.030,.035)*sm(-.075,-.01,u)+vec3(.004,.004,.006); } sheen=.35; glow=dk*.05;
      ${F}{ float q=dots(vec2(w*(part<1.5?4.5:6.),v*(part<1.5?15.:12.)),.17,.6); col=mix(vec3(.024,.045,.070),pl,q*.55); col*=.9+.2*rib; alpha=1.; }`,
    manta: `float tp=step(0.,v), x=.5-u, z=w*.5; vec3 bk=vec3(.012,.016,.026)*(.8+.5*n2(vec2(u*30.,w*20.))); float shd=sm(.035,.005,abs(x-.075-.10*sm(.10,.32,z)+z*.35))*sm(.045,.09,z)*sm(.30,.14,z); shd=max(shd,sm(.10,.0,length(vec2((x-.085)*1.5,z-.135)))*.9); vec3 up=mix(bk,vec3(.50,.56,.62),shd*.85); up=mix(up,vec3(.42,.47,.52),sm(.93,1.,w)*.7);
      vec3 lo=vec3(.56,.60,.62)*(.90+.12*n2(vec2(u*24.,w*18.))); float edge=sm(.045,.0,x+.128-.02*sin(w*9.)-sm(.35,.0,w)*-.07); lo=mix(lo,vec3(.17,.19,.23),edge*sm(.18,.42,w)*.85); lo=mix(lo,vec3(.20,.22,.26),sm(.80,1.,w)*.7);
      float gl=0.; for(int i=0;i<5;i++) gl=max(gl,sm(.0045,.0015,abs(x-.105+float(i)*.026-(z-.06)*.45))); gl*=sm(.030,.040,z)*sm(.098,.085,z); lo*=1.-.75*gl; float spt=dots(vec2(x*26.+seed*9.,z*26.),.26,.6)*step(.60,h2(floor(vec2(x*26.+seed*9.,z*26.))+seed*7.))*sm(.03,.0,x)*sm(.17,.12,z)*sm(-.17,-.13,x); lo=mix(lo,vec3(.03,.035,.045),spt);
      col=mix(lo,up,tp); if(u<0.) col=vec3(.02); if(u>.68){ col=bk; sheen=0.; } col=mix(col,bk,sm(.012,.0,abs(x-.2))*tp); sheen=.8; glow=lo*(1.-tp)*.045; ${F}{ col=mix(bk,vec3(.55,.6,.64),step(2.5,part)*sm(.55,1.,w)*.5); alpha=1.; }`,
    hammer: `col=mix(vec3(.235,.235,.205),vec3(.135,.140,.128),sm(.0,.8,v)); col=mix(col,vec3(.70,.72,.70),sm(-.10,-.45,v)); col*=.9+.18*n2(vec2(u*60.,v*9.)); float gs=0.; for(int i=0;i<5;i++) gs=max(gs,sm(.0032,.0010,abs(u-.190-float(i)*.0135))); col*=1.-.65*gs*sm(-.6,-.4,v)*sm(.35,.1,v); sheen=.5; ${F}{ col=mix(vec3(.18,.185,.165),vec3(.10,.10,.10),sm(.7,1.,v)*.7); alpha=1.; }`,
    zebra: `col=mix(vec3(.64,.55,.36),vec3(.50,.40,.23),sm(.0,.9,v)); float a=asin(clamp(v,-1.,1.)), spt=dots(vec2(u*44.,a*4.6),.27,.55); spt=max(spt,dots(vec2(u*71.+3.,a*7.+.3),.19,.6)*.8); col=mix(col,vec3(.075,.052,.032),spt*sm(-.45,-.1,v)*.92); col=mix(col,vec3(.78,.75,.64),sm(-.25,-.6,v)); sheen=.35; ${F}{ float q=dots(vec2(w*(part<1.5?4.:6.),v*(part<1.5?24.:7.)),.24,.6); col=mix(vec3(.58,.48,.30),vec3(.08,.055,.035),q*.9); alpha=1.; }`,
    aji: `col=mix(vec3(.62,.68,.70),vec3(.10,.17,.21),sm(.15,.75,v)); col=mix(col,vec3(.80,.83,.82),sm(-.1,-.7,v)); col=mix(col,vec3(.04,.05,.06),sm(.05,.02,abs(v+.02))*sm(.50,.56,u)*.6); col=mix(col,vec3(.02),sm(.020,.012,length(vec2(u-.245,(v-.52)*.13)))); sheen=1.5; glow=vec3(.03,.045,.05)*sm(.3,-.2,v); ${F}{ col=part<1.5?mix(vec3(.28,.30,.22),vec3(.10,.11,.10),w):vec3(.24,.28,.28); if(part>1.5&&part<2.5) col=mix(col,vec3(.75,.78,.76),sm(.8,.95,v)*step(w,.25)); alpha=.6*ray+.35; }`,
    iwashi: `col=mix(vec3(.66,.72,.76),vec3(.035,.10,.16),sm(.20,.45,v)); sheen=2.; ${F}{col=vec3(.4,.47,.5);}`
  };
  const EYE = { whale: 'vec3(.05,.05,.05)', manta: 'vec3(.03)', hammer: 'vec3(.62,.58,.40)', zebra: 'vec3(.10,.08,.05)', aji: 'vec3(.75,.74,.62)', iwashi: 'vec3(.6)' };
  /* 尾びれは根元より遅れてしなる。口は開いた形で作ってあるので、ふだんは唇を合わせて丸い鼻先に閉じ、餌のときだけ開ける（seed の小数） */
  const GAPE = '{ float e=max(u-.70,0.); transformed.z-=aI.w*1.15*e*e*cos(aI.y-u*4.2); } { float op=clamp(fract(aI.x)*1.12,0.,1.), k=clamp((position.x-.36)/.14,0.,1.); k*=k; transformed.y+=(position.y<0.?-.050:.022)*op*k*step(aK.z,.5)*(aK.x<0.?1.:sm(0.,.02,abs(position.y))); transformed.z*=1.+.06*op*k; if(aK.z<.5){ float sh=1.-sm(.0,.45,op), p=clamp((position.x-.425)/.075,0.,1.), f=aK.x<0.?.02:sqrt(max(1.-p*p*p,.0016)), zz=position.z/.075; transformed.y=mix(transformed.y,-.010*p+(transformed.y+.010*p)*f,sh); transformed.x-=sh*(aK.x<0.?.03:max(0.,position.x-.47)*.3+max(0.,position.x-.5)*.4)+sh*p*zz*zz*.008; } }';
  /* 羽ばたき。先ほど遅れて大きく動く。翼の傾きは向き（法線）にも写す */
  const FLAP = 'float sw=abs(position.z)*2., fp=aI.y-sw*1.25+position.x*1.6, fa=(.16+.17*aI.w); transformed.y+=fa*(sw*sw*(1.15-.35*sw)*sin(fp)+.13*sw*sw)-.05*fa*sin(aI.y+.5); transformed.z*=1.-.16*sw*sw*sin(fp)*sin(fp)*aI.w; transformed.x-=.03*sw*sw*cos(fp);';
  const TILT = 'vW=wp.xyz; { float sw=abs(position.z)*2., fp=aI.y-sw*1.25+position.x*1.6, fa=.16+.17*aI.w, dy=fa*((2.3*sw-1.05*sw*sw)*sin(fp)-1.25*sw*sw*(1.15-.35*sw)*cos(fp)+.26*sw)*2.*sign(position.z), dx=fa*sw*sw*(1.15-.35*sw)*cos(fp)*1.6; vec3 nn=normal; nn.z-=dy*nn.y; nn.x-=dx*nn.y; vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*nn)); }';

  /* ── 泳ぎ ── 大きなものは向いたほうへしか進まず、ゆっくり曲がる */
  const bow = (f, dt, k) => { f.kH += (k - f.kH) * near(dt, 1.6); f.kT += (f.kH - f.kT) * near(dt, 1.3); };   // 頭から曲がり、尾が遅れて続く
  function go(f, dt, tx, ty, tz, v, rate, lim = .35) {
    const L = f.L, lo = ground(f.x, f.z) + L * .12 + .15, hi = SURF - .25 - L * .05;
    for (const g of G.big) if (g !== f && g.L > L * .8) { const c = Math.cos(g.pitch), ax = Math.cos(g.yaw) * c, ay = Math.sin(g.pitch), az = -Math.sin(g.yaw) * c, q = clamp((f.x - g.x) * ax + (f.y - g.y) * ay + (f.z - g.z) * az, -g.L * .45, g.L * .45), ex = f.x - g.x - ax * q, ey = f.y - g.y - ay * q, ez = f.z - g.z - az * q, d = Math.hypot(ex, ey, ez), R = g.L * .14 + L * .32 + .35; if (d < R) { const p = (R - d) / R; ty += Math.sign(ey || 1) * p * 2.4; f.y += Math.sign(ey || 1) * p * dt * .9; f.z += ez / (d + .1) * p * dt * 1.1; f.x += ex / (d + .1) * p * dt * .5; } }   // 大きなものどうしは、体の軸から離れる
    const e = wrap(Math.atan2(-(tz - f.z), tx - f.x) - f.yaw); f.tr += (clamp(e * 1.2, -rate, rate) - f.tr) * near(dt, 1.6); f.yaw = wrap(f.yaw + f.tr * dt); f.sp += (v - f.sp) * near(dt, 1.1);
    f.pitch = wrap(f.pitch); f.pitch += (clamp(Math.atan2(clamp(ty, lo, hi) - f.y, Math.hypot(tx - f.x, tz - f.z) * .6 + 1), -lim, lim) - f.pitch) * near(dt, 1.3); const c = Math.cos(f.pitch); f.vx = Math.cos(f.yaw) * c * f.sp + U.uFlow.value * .12; f.vy = Math.sin(f.pitch) * f.sp; f.vz = -Math.sin(f.yaw) * c * f.sp; f.x += f.vx * dt; f.y = clamp(f.y + f.vy * dt, lo, hi + .2); f.z = clamp(f.z + f.vz * dt, -Z + .5, Z - .35 - L * .06);
    f.roll += (clamp(-f.tr * f.bank, -.9, .9) - f.roll) * near(dt, 2); bow(f, dt, clamp(f.tr * L / Math.max(f.sp, L * .22) * .8, -1.15, 1.15));
  }
  /* 楕円の道を回る。相手（同じ道の先）に近づきすぎたら外へよける */
  function lap(f, rx, rz, cz, reach) { let n = 0; const P = () => { f.gx = rx * Math.cos(f.q); f.gz = cz + rz * Math.sin(f.q); }; P(); while (Math.hypot(f.gx - f.x, f.gz - f.z) < reach && n++ < 40) { f.q += .07 * f.way; P(); } }
  const mouth = f => { const c = Math.cos(f.pitch); return [f.x + Math.cos(f.yaw) * c * f.L * .5, f.y + Math.sin(f.pitch) * f.L * .5, f.z - Math.sin(f.yaw) * c * f.L * .5]; };
  /* ジンベエザメの泳ぎ ── 水族館の映像から。頭が先に曲がり、体は半径およそ体長の6割の弧に沿ってC字になり、内側へ傾く。
     尾は、頭の通った道を数秒遅れてなぞる。向きは進んだ分しか変わらないので、その場では回れない */
  const BEND = 1.75;   // 体の曲がりの限り（体長 / 弧の半径）
  function cruise(f, dt, tx, ty, tz, v) {
    const L = f.L, lim = .26, e0 = wrap(Math.atan2(-(tz - f.z), tx - f.x) - f.yaw), e = clamp(Math.abs(e0) > 1.8 && Math.abs(f.kH) > .1 ? Math.abs(e0) * Math.sign(f.kH) : e0, -PI / 2, PI / 2), d = Math.max(L * .45, Math.hypot(tx - f.x, tz - f.z)), lo = ground(f.x, f.z) + L * .12 + .3, hi = SURF - .45 - L * .05;
    let k = clamp(2 * Math.sin(e) * L / d, -BEND, BEND); const hx = Math.cos(f.yaw), hz = -Math.sin(f.yaw);   // 曲がりきれる所で、早めにガラスから離れる
    let hit = false; const h = L * .46, Q = Math.hypot(L / BEND, h), lag = f.sp * (2.6 - 2 * Math.min(1, Math.abs(f.kH) / BEND)); const R = L / BEND, zf = Z - 1.1, zb = Z - .9, xe = X - 1; for (const [g, room] of [[hz, Z - f.z], [-hz, f.z + Z], [hx, X - f.x], [-hx, f.x + X]]) if (g > .02 && room - .12 < (g > h / Q ? Q - R * Math.sqrt(Math.max(0, 1 - g * g)) : h * g) * (f.esc ? 1.12 : 1) + g * lag) hit = true;   // 曲がりきるまでに鼻先が届く所まで見る
    if (!hit) f.esc = 0; else { if (!f.esc) { const over = q => { const cx = f.x - Math.sin(f.yaw) * R * q, cz = f.z - Math.cos(f.yaw) * R * q; return Math.max(0, cx + R - xe) + Math.max(0, R - xe - cx) + Math.max(0, cz + R - zf) + Math.max(0, R - zb - cz) + .45 * Math.abs(q * BEND - f.kH) - .2 * Math.sign(k) * q; }; f.esc = over(1) < over(-1) ? 1 : -1; } k = f.esc * BEND * 1.2; v *= .85; }   // 左右のうち、広く空いたほうへ
    f.kH += (k - f.kH) * near(dt, 1.1); f.kT += (f.kH - f.kT) * near(dt, .22 + f.sp / L * 2.6); f.sp += (v - f.sp) * near(dt, .55); f.fwd = f.sp;
    f.tr = f.sp / L * (f.kH * .7 + f.kT * .3); f.yaw = wrap(f.yaw + f.tr * dt); f.roll += (clamp(-f.kH * .20, -.36, .36) - f.roll) * near(dt, .9);
    const w = f.pitch > .4 ? .26 : .11; f.wP = (f.wP || 0) + (clamp((clamp(Math.atan2(clamp(ty, lo, hi) - f.y, L * .8), -lim, lim) - f.pitch) * .7, -w, w) - (f.wP || 0)) * near(dt, 1.1); f.pitch += f.wP * dt;
    const c = Math.cos(f.pitch); f.vx = Math.cos(f.yaw) * c * f.sp; f.vy = Math.sin(f.pitch) * f.sp; f.vz = -Math.sin(f.yaw) * c * f.sp; f.x = clamp(f.x + f.vx * dt, -X + .8, X - .8); f.y = clamp(f.y + f.vy * dt, lo, hi + .2); f.z = clamp(f.z + f.vz * dt, -Z + .7, Z - .95);
  }
  /* 時計回りの周回路（水族館の個体の多くがそう回る）。手前と奥のまっすぐと、両はしの半円。f.q は道のり。返すのは少し先の点と、1周の長さ */
  function lane(f, t) {
    const R = 2.75, A = 3.75 + .3 * Math.sin(t * .021 + f.i * 2.4), cz = .10 + .15 * Math.sin(t * .027 + f.i), T = 4 * A + TAU * R, at = q => { q = (q % T + T) % T; if (q < 2 * A) return [A - q, cz + R]; q -= 2 * A; if (q < PI * R) return [-A - R * Math.sin(q / R), cz + R * Math.cos(q / R)]; q -= PI * R; if (q < 2 * A) return [-A + q, cz - R]; q = (q - 2 * A) / R; return [A + R * Math.sin(q), cz - R * Math.cos(q)]; };
    let p = at(f.q), n = 0; while (Math.hypot(p[0] - f.x, p[1] - f.z) < f.L * .62 && n++ < 60) p = at(f.q += .1); return [p[0], p[1], T, A, R];
  }
  /* 餌を食べ終わったら、向いているほうの直線（左向きは手前、右向きは奥）の、少し先から周回路へ戻る */
  function join(f, t) { const l = lane(f, t), A = l[3], R = l[4], h = Math.cos(f.yaw); f.q = h < 0 ? A - f.x + f.L * .9 : 3 * A + PI * R + f.x + f.L * .9; }
  /* いまの向きから、無理なく餌へ曲がって行けるか */
  function reach(f, K) { if (f.stand) return false; const e = wrap(Math.atan2(-(K.z - f.z), K.x - f.x) - f.yaw), R = f.L / BEND * 1.45, s = e < 0 ? -1 : 1, d = Math.hypot(K.x - f.x, K.z - f.z); return d > f.L * .8 && Math.abs(e) < 1.7 && Math.hypot(K.x - f.x + Math.sin(f.yaw) * R * s, K.z - f.z + Math.cos(f.yaw) * R * s) > R; }
  const act = {
    whale(f, dt, a) {
      const K = G.krill, t = a.time, T = U.uTouch.value; let open = 0;
      if (T.w > .4 && f.seen !== a.touchN && Math.hypot(f.x - T.x, f.y - T.y) < 1.8) { f.seen = a.touchN; f.dash = rnd(.7, 1.2); } f.dash = Math.max(0, (f.dash || 0) - dt * .25);
      if (K.on && !K.eater && K.t > .8 && !(f.sated > t) && reach(f, K) && !G.whales.some(o => o !== f && (o.stand || Math.hypot(o.x - K.x, o.z - K.z) < o.L * .9 || !(o.sated > t) && reach(o, K) && Math.hypot(o.x - K.x, o.z - K.z) < Math.hypot(f.x - K.x, f.z - K.z)))) { K.eater = f; f.ate = 0; }
      if (f.stand && (f.ate = (f.ate || 0) + dt) > 24) { K.eater = null; f.ate = 0; f.sated = t + 25; }   // 餌が続いても、食べ続けず交代する
      const mine = K.on && K.eater === f, dx = K.x - f.x, dz = K.z - f.z, d = Math.hypot(dx, dz);
      const off = Math.abs(wrap(Math.atan2(-dz, dx) - f.yaw)); if (mine && !f.stand && (d < f.L * .95 && off > 1.2 || d < f.L * .62 && off > .6)) K.eater = null;   // 行き過ぎた。次に正面へ来たほうが食べる
      if (mine && K.eater === f && (f.stand || d < f.L * .60)) {   // 餌の下で止まり、尾を沈めて体を立て、吸い込む
        if (!f.stand) { const m = mouth(f), q = Math.min(1, .75 / (Math.hypot(m[0] - K.x, m[2] - K.z) + .01)); f.stand = true; f.up = 0; f.tw = 0; f.out = K.x < -1.5 || K.x < 1.5 && Math.abs(f.yaw) < PI / 2; f.p0 = f.pitch; f.mx = K.x + (m[0] - K.x) * q; f.mz = K.z + (m[2] - K.z) * q; } f.up = Math.min(1, f.up + dt / 5.5); const p = f.p0 + (1.34 - f.p0) * ss(0, 1, f.up), c = Math.cos(f.pitch); f.pitch += (p + Math.sin(t * .8) * .04 * f.up - f.pitch) * near(dt, 2); f.wP = 0;
        f.tw += ((f.up > .75 ? clamp(wrap((f.out ? 0 : PI) - f.yaw) * .5, -.24, .24) : 0) - f.tw) * near(dt, .8); f.yaw = wrap(f.yaw + f.tw * dt);   // 立っているあいだに体の軸まわりにゆっくり回り、泳ぎ出しやすい、水槽の長いほうを向く
        const gx = f.mx - Math.cos(f.yaw) * c * f.L * .47, gy = K.y - .10 - Math.sin(f.pitch) * f.L * .47, gz = f.mz + Math.sin(f.yaw) * c * f.L * .47, k = near(dt, .95 * Math.min(1, f.up * 2.2)), go = f.sp * Math.max(0, 1 - f.up * 2.2) * dt; f.x += Math.cos(f.yaw) * go; f.z -= Math.sin(f.yaw) * go; f.x += (gx - f.x) * k; f.y += (gy - f.y) * k; f.z += (gz - f.z) * k;
        f.sp += (.15 - f.sp) * near(dt, .8); f.fwd = f.sp; f.tr = 0; f.roll *= 1 - near(dt, .8); f.kH += (Math.sin(t * .7) * -.22 - f.kH) * near(dt, .8); f.kT += (f.kH - f.kT) * near(dt, .6); f.ph += dt * TAU * .26; f.amp += (.6 - f.amp) * near(dt, .7); open = f.up > .55 ? .35 + .62 * Math.pow(.5 + .5 * Math.sin(t * 2.3), .7) : 0;
      } else {
        if (f.off && !mine) join(f, t); f.stand = false; f.off = mine; const L = f.L, hungry = K.on && K.t > .5, o = G.whales[1 - f.i], P = lane(f, t); let tx, ty, tz, v = L * (.110 + .012 * Math.sin(t * .13 + f.i * 2) + .05 * f.dash - .10 * Math.min(f.pitch, .4));   // 沈むときは重みで速く、昇るときは遅い
        if (mine) { tx = K.x; ty = K.y - L * .30; tz = K.z; v = L * clamp(.07 + d / L * .13, .12, .28); f.q += f.sp * dt; } else {
          tx = P[0]; tz = P[1]; ty = f.hy + .62 * Math.sin(t * .072 + f.i * 2.6) + .28 * Math.sin(t * .031 + f.i); if (hungry) v = L * .18;
          if (o && !o.stand) { const T = P[2], q = ((f.q - o.q) % T + T) % T; v *= 1 + clamp((T / 2 - q) / T * .9, -.22, .22); }   // 2匹は同じ向きに回り、離れているほうが先をゆずる
        }
        if (o) { const ex = f.x - o.x, ez = f.z - o.z, w = ss(L * 1.7, L * .9, Math.hypot(ex, ez)); if (w > 0) { if (!f.side) f.side = Math.sign(f.y - o.y + (f.i ? -.01 : .01)); if (!mine) { ty += f.side * 1.3 * w; const e = Math.hypot(ex, ez) + .01; tx = clamp(tx + ex / e * 2.4 * w, 1.5 - X, X - 1.5); tz = clamp(tz + ez / e * 2.4 * w, 1.65 - Z, Z - 1.65); } if (Math.cos(f.yaw) * ex - Math.sin(f.yaw) * ez < 0) v *= 1 - .35 * w; } else f.side = 0; }   // すれ違うときは上下に分かれ、後ろのほうが速さをゆるめる
        cruise(f, dt, tx, ty, tz, v);
        const bent = Math.min(1, Math.abs(f.kH) / BEND), work = clamp(.70 + f.pitch * 3.0 + bent * .22 + f.dash * .4 + (mine ? .45 : hungry ? .25 : 0), .16, 1.3);   // 沈むあいだは尾を止めて滑り、昇るときと曲がるときに強くこぐ
        f.amp += (work - f.amp) * near(dt, .55); f.ph += dt * TAU * (.10 + .21 * f.amp);
      }
      f.open += (open - f.open) * near(dt, 4); f.seed = f.i + clamp(f.open, 0, .88);
    },
    manta(f, dt, a) {
      const K = G.krill, t = a.time, T = U.uTouch.value, hot = K.on && K.t > .8 + f.i * .7; if ((f.wait -= dt) < 0 && !f.loop && f.y < 4.1 && f.y > 1.3) { f.loop = TAU; f.p0 = f.pitch; f.wait = hot ? rnd(1.2, 3.5) : rnd(16, 38); }
      if (T.w > .4 && f.seen !== a.touchN && Math.hypot(f.x - T.x, f.y - T.y) < 1.5) { f.seen = a.touchN; f.dash = rnd(.9, 1.7); }
      f.dash = Math.max(0, (f.dash || 0) - dt * .8);
      if (f.loop > 0) {   // 宙返り。腹を見せて一回り
        const w = 1.75 * dt; f.loop -= w; f.pitch += w; f.sp += (1.0 - f.sp) * near(dt, 2); const c = Math.cos(f.pitch); f.x = clamp(f.x + Math.cos(f.yaw) * c * f.sp * dt, -X + .5, X - .5); f.y = clamp(f.y + Math.sin(f.pitch) * f.sp * dt, .7, SURF - .3); f.z = clamp(f.z - Math.sin(f.yaw) * c * f.sp * dt, -Z + .5, Z - .7); f.roll *= .95; f.tr *= .97; f.ph += dt * TAU * .75; f.amp += (1.1 - f.amp) * near(dt, 2); if (f.loop <= 0) { f.loop = 0; f.pitch = wrap(f.pitch); } return;
      }
      let gx, gy, gz, v = .62 + .16 * Math.sin(t * .23 + f.i * 2.1) + f.dash * 1.3; if (hot) { const q = t * .75 + f.i * 2.1; gx = K.x + Math.cos(q) * 1.6; gz = K.z + Math.sin(q) * 1.1; gy = K.y - .35 - f.i * .3; v = 1.25; } else { lap(f, 5.6 - f.i * .8, 2.3, -.1, 1.7); gx = f.gx; gz = f.gz; gy = f.hy + Math.sin(t * .19 + f.i * 1.9) * .85; }
      go(f, dt, gx, gy, gz, v, hot ? 1.3 : .62, .55); f.gl = (f.gl === undefined ? 1 : f.gl) + ((Math.sin(t * .37 + f.i * 1.7) > .55 && !hot ? .25 : 1) - (f.gl || 1)) * near(dt, 1.2); f.ph += dt * TAU * (.20 + v * .22) * (.35 + .65 * f.gl); f.amp += (clamp(.35 + v * .62, .4, 1.25) * f.gl - f.amp) * near(dt, 1.6);   // ときどき翼を止めて滑る
    },
    hammer(f, dt, a) { const t = a.time, T = U.uTouch.value; if (T.w > .4 && f.seen !== a.touchN && Math.hypot(f.x - T.x, f.y - T.y) < 1.6) { f.seen = a.touchN; f.dash = 1.4; f.way *= -1; } f.dash = Math.max(0, (f.dash || 0) - dt * .7); lap(f, 6.2, 2.6, -.5, 1.3); const v = (.62 + .22 * a.gait(f, dt)) * (1 + f.dash * 1.4); go(f, dt, f.gx, f.hy + Math.sin(t * .15 + f.i * 2) * .8, f.gz, v, .8 + f.dash * 2, .4); f.ph += dt * TAU * (.35 + v * .5); f.amp += (.55 + v * .45 - f.amp) * near(dt, 2); },
    zebra(f, dt, a) {   // 底で休み、ときどき長い尾をくねらせて移る
      if ((f.wait -= dt) < 0) { f.rest = !f.rest; f.wait = f.rest ? rnd(6, 12) : rnd(14, 24); } const T = U.uTouch.value; if (T.w > .4 && T.y < 1.6 && Math.abs(f.x - T.x) < 1.5) { f.rest = false; f.wait = 9; f.dash = 1; } f.dash = Math.max(0, (f.dash || 0) - dt * .5); const y = ground(f.x, f.z) + f.L * .055;
      if (f.rest) { f.sp *= 1 - near(dt, 1.4); f.x += Math.cos(f.yaw) * f.sp * dt; f.z = clamp(f.z - Math.sin(f.yaw) * f.sp * dt, -Z + .6, Z - .5); f.y += (y - f.y) * near(dt, 1.2); f.pitch *= .97; f.roll *= .96; f.amp += (.06 - f.amp) * near(dt, 1.2); f.ph += dt; bow(f, dt, 0); return; }
      lap(f, 5.4, 1.5, 1.7, 1.1); const v = .42 + f.dash * .9; go(f, dt, f.gx, .55, f.gz, v, .7, .25); f.y += (y + .22 - f.y) * near(dt, .8); f.ph += dt * TAU * (.55 + v * .5); f.amp += (1 - f.amp) * near(dt, 1.4);
    },
    iwashi(f) { const S = G.shoal; f.x = S.x; f.y = S.y; f.z = S.z; }
  };

  /* ── 人の影 ── 板に、丸と棒をなめらかにつないだ形を描く。aP = 子ども・髪・スカート・手を上げるか */
  const FOLK = [[-1.98, 1.9, .86, 0, 0, 0, 0], [-1.62, 1.8, .50, 1, 0, 0, 1], [-1.27, 1.95, .80, 0, 1, 1, 0], [-.42, 1.5, .56, 1, 1, 0, 1], [1.75, .8, .84, 0, 0, 0, 1], [2.9, 1.3, .81, 0, 1, 0, 0], [3.35, 1.25, .88, 0, 0, 0, 0], [-4.6, .9, .82, 0, 1, 1, 0], [-4.15, .85, .50, 1, 0, 0, 1], [-6.4, 1.3, .87, 0, 0, 0, 0], [5.6, 1.0, .52, 1, 1, 1, 1], [6.1, 1.1, .83, 0, 1, 0, 0], [7.2, 1.35, .86, 0, 0, 0, 0]];
  const FOLKFS = `varying vec4 vQ; varying vec3 vF; uniform vec4 uPp; float cap(vec2 p,vec2 a,vec2 b,float r,float s){vec2 d=b-a,q=p-a;float h=clamp(dot(q,d)/dot(d,d),0.,1.);return length(q-d*h)-mix(r,s,h);} float smin(float a,float b,float k){float h=max(k-abs(a-b),0.)/k;return min(a,b)-h*h*k*.25;}
    void main(){ vec2 p=vU; float kid=vQ.x, sd=vF.y, br=sin(uT*.9+sd*9.), hs=mix(1.,1.42,kid); p.x+=.006*sin(uT*.43+sd*20.)*p.y+.004*sin(uT*1.1+sd*7.)*p.y; vec2 hc=vec2(.012*sin(uT*.31+sd*31.),mix(.925,.885,kid)+.002*br); float sh=mix(.778,.735,kid)+.003*br, wd=mix(.088,.080,kid);
      vec2 h=(p-hc)/hs; float d=length(h*vec2(1.18,1.))-.063; d*=hs; if(vQ.y>.5) d=smin(d,cap(p,hc+vec2(0.,-.005),vec2(hc.x*.6,sh-.03),.060*hs,.050*hs),.02); d=smin(d,cap(p,vec2(0.,sh),vec2(0.,hc.y-.04),.030,.027),.02);
      float to=cap(p,vec2(-wd+.02,sh-.022),vec2(wd-.02,sh-.022),.034,.034); to=smin(to,cap(p,vec2(0.,sh-.05),vec2(0.,.50),.084,mix(.074,.080,vQ.z)),.05); d=smin(d,to,.03);
      float up=vQ.w*sm(.0,1.,uPp.x+.9*sin(uT*.21+sd*17.)-.25); vec2 e1=mix(vec2(wd+.016,sh-.155),vec2(wd+.055,sh-.02),up), h1=mix(vec2(wd+.012,sh-.295),vec2(wd+.075,sh+.125),up); float ar=min(cap(p,vec2(wd-.008,sh-.02),e1,.030,.024),cap(p,e1,h1,.024,.018)); vec2 q=vec2(-p.x,p.y); ar=min(ar,min(cap(q,vec2(wd-.008,sh-.02),vec2(wd+.015,sh-.155),.030,.024),cap(q,vec2(wd+.015,sh-.155),vec2(wd+.004+.015*sd,sh-.290),.024,.018))); d=smin(d,ar,.012);
      float lg=min(cap(p,vec2(-.040,.49),vec2(-.046-.01*sd,.045),.046,.026),cap(p,vec2(.040,.49),vec2(.050+.012*sd,.045),.046,.026)); lg=min(lg,min(cap(p,vec2(-.044,.028),vec2(-.062,.020),.024,.018),cap(p,vec2(.050,.028),vec2(.068,.020),.024,.018))); d=smin(d,lg,.02); if(vQ.z>.5) d=smin(d,cap(p,vec2(0.,.56),vec2(0.,.33),.072,.115)+max(0.,.30-p.y)*2.,.02);
      float px=max(fwidth(vU.y),.0005)*1.2, a=sm(px,-px,d); if(a<.01) discard; float rim=sm(-.013,.0,d)*sm(.35,1.05,p.y+.12*sin(p.x*30.))*.75; vec3 c=mix(vec3(.0012,.0025,.005),mix(vec3(.010,.022,.05),vec3(.022,.090,.19),uDay),rim*.8); float r=vF.x; a*=mix(1.,.38*sm(.75,.0,p.y),r); gl_FragColor=vec4(c,a);`;
  const VS = 'void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}', HALL = -.16;
  const ROCK = 'float a1=n3(vO*3.+vW*.5),a2=n3(vW*4.5),a4=n3(vW*13.); vec3 up=normalize(vO); diffuseColor.rgb=mix(vec3(.045,.050,.050),vec3(.20,.20,.18),a2*.6+a4*.4); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.13,.16),sm(.55,.7,n3(vW*1.7+5.))*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.19,.09),sm(.2,.8,up.y)*sm(.4,.65,a1)*.7); diffuseColor.rgb*=.5+.8*a4;';
  const SAND = 'float r1=sin(vW.x*5.+sin(vW.z*2.3+vW.x*.7)*1.6+n2(vW.xz*1.7)*3.)*.5+.5,g3=n2(vW.xz*60.); diffuseColor.rgb=mix(vec3(.20,.21,.20),vec3(.36,.36,.33),r1*.45+g3*.45); diffuseColor.rgb*=.80+.25*n2(vW.xz*.9);';

  function build(k, api) {
    const { scene, aqua, add, N } = k, SN = N(1300); G = { rays: [], big: [], whales: [], krill: { on: false, t: 0, x: 0, y: 4.4, z: .6, eater: null, left: 0 }, shoal: { x: -2, y: 3.1, z: .3 }}; my.uPp.value.set(0, 0, 0, 0); my.uSh.value.set(0, 3, 0, 0);
    const flat = (g, vs, fs, o) => k.flat(g, N2 + vs, N2 + fs, { uniforms: all, ...o });
    { const g = new THREE.PlaneGeometry(W, D, 90, 50); g.rotateX(-PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals(); add(g, aqua(new THREE.MeshPhongMaterial({ shininess: 4, specular: 0x111111 }), { key: 'sand', fhead: N2, color: SAND }), 2); }
    const mat = k.stoneMat('crag', ROCK, { shininess: 6, specular: 0x151515 }); for (const [x, z, r, sy, s, l] of [[-7.4, -3.4, 1.7, .85, 1, .2], [-5.0, -4.0, 1.3, .6, 2, 0], [7.2, -3.6, 1.8, .95, 3, -.2], [4.4, -4.1, 1.3, .7, 4, 0], [.6, -4.3, 1.5, .55, 5, 0], [-7.6, .6, .9, .8, 6, 0], [7.7, .3, 1.0, .9, 7, 0], [-1.9, -2.9, .55, .6, 8, 0], [2.6, -2.2, .4, .7, 9, .2]]) k.stone(mat, x, z, r, sy, s, l);
    /* 奥と横の壁。照明の下だけ明るい */
    const wall = (w, x, z, ry) => { const b = flat(new THREE.PlaneGeometry(w, 7), VS, `void main(){ float y=clamp(vP.y/uBox.y,0.,1.); vec3 c=mix(uWn,mix(uW0,uW1,y),uDay); float l=0.; for(int i=0;i<3;i++){ float q=vP.x-(float(i)-1.)*5.2-.3; l+=exp(-q*q*.30)*exp(-(1.-y)*2.0); } c+=mix(vec3(.010,.022,.075),vec3(.060,.21,.32),uDay)*l*(.85+.3*texture2D(uCaus,vP.xy*.07+uT*.002).r); c*=.93+.12*n2(vP.xy*.8+vP.z); gl_FragColor=vec4(c,1.);` + OUT, { side: THREE.DoubleSide }); b.position.set(x, 3.3, z); b.rotation.y = ry; b.renderOrder = 5; };
    wall(W, 0, -Z, 0); wall(D, -X, 0, PI / 2); wall(D, X, 0, -PI / 2);
    { const s = flat(new THREE.PlaneGeometry(W, D, 80, 40), 'void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);w.y+=.035*sin(w.x*2.1+uT*1.1+w.z)+.03*sin(w.x*3.7-uT*1.6-w.z*2.3);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', `void main(){ vec2 q=vP.xz; float a=texture2D(uCaus,q*vec2(.10,.17)+vec2(uDrift*.03,uT*.004)).r,b=texture2D(uCaus,q*vec2(.27,.38)-vec2(uT*.006,0.)).r,w=clamp(a*.75+b*.6,0.,1.4); float l=0.; for(int i=0;i<3;i++){ vec2 e=(q-vec2((float(i)-1.)*5.2+.3+.25*sin(q.y*6.+uT),-.3))*vec2(.55,.42); l+=exp(-dot(e,e)*(1.3-.5*w)); }
      vec3 d=mix(vec3(.02,.14,.30),vec3(.16,.52,.76),w)*.5+vec3(.75,1.05,1.15)*l*(.30+.8*w), n=mix(vec3(.006,.018,.06),vec3(.05,.11,.26),w)+vec3(.12,.22,.50)*l*(.25+w); vec3 c=mix(n,d,uDay); float far=clamp((uBox.z-vP.z)/uBox.w,0.,1.); gl_FragColor=vec4(mix(c,mix(uWn,uW1,uDay),1.-exp(-far*far*.8)),1.);` + OUT, { side: THREE.DoubleSide }); s.rotation.x = -PI / 2; s.position.y = SURF; s.renderOrder = 6; }
    k.rays({ n: 11, gain: .22, tilt: -.10, day: 'vec3(.45,.80,1.)', night: 'vec3(.22,.38,1.)' }); k.motes(300, .10, .8, 'vec3(.7,.9,1.)');

    /* 観覧の広間。窓の縁・光を映す床・人の影とその映り込み */
    { const f = flat(new THREE.PlaneGeometry(W + 12, 8.4), VS, `void main(){ float d=vP.z-uBox.z, y=d*.62; vec3 s=mix(uWn*1.6,mix(uW0,uW1,clamp(y*.22,0.,1.)),uDay); float r=texture2D(uCaus,vec2(vP.x*.05,vP.z*.10+uT*.003)).r; vec3 c=s*(.62*exp(-d*.42)+.05)*(.75+.5*r)*(.90+.2*n2(vP.xz*vec2(3.,26.))); c*=sm(-.02,.25,d); gl_FragColor=vec4(c,1.);` + OUT); f.rotation.x = -PI / 2; f.position.set(0, HALL, Z + 4.2); f.renderOrder = 6;
      const e = flat(new THREE.PlaneGeometry(W + 12, .30), VS, 'void main(){ gl_FragColor=vec4(mix(vec3(.001,.002,.004),mix(uWn,uW1,uDay)*.55,sm(.90,1.,vU.y)),1.);' + OUT); e.position.set(0, HALL + .14, Z + .02); e.renderOrder = 6;
      const p = [], u = [], q = [], fl = [], ix = []; FOLK.forEach(([x, z, h, ...a], i) => { for (const r of [1, 0]) { const o = p.length / 3; for (const [cx, cy] of [[-.26, -.01], [.26, -.01], [.26, 1.08], [-.26, 1.08]]) { p.push(x + cx * h, HALL + cy * h * (r ? -1 : 1), Z + z); u.push(cx, cy); q.push(...a); fl.push(r, (i * .618) % 1, 0); } ix.push(o, o + 1, o + 2, o, o + 2, o + 3); } });
      const g = new THREE.BufferGeometry(); for (const [n, a, s] of [['position', p, 3], ['uv', u, 2], ['aQ', q, 4], ['aF', fl, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, s)); g.setIndex(ix); const m = flat(g, 'attribute vec4 aQ; attribute vec3 aF; varying vec4 vQ; varying vec3 vF; void main(){vU=uv;vQ=aQ;vF=aF;vP=position;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}', FOLKFS + OUT, { extensions: { derivatives: true }, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide }); m.renderOrder = 14; }

    /* イワシの大群。1匹ずつ、群れの形の中の居場所を追い、大きなものと指をよける */
    const sm = aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 60, specular: 0x8899a0 }), { key: 'shoal', uniforms: my, vhead: 'attribute vec4 aK; attribute float aS; uniform vec4 uSh; varying vec4 vK; varying float vL;\n', shape: 'vK=aK; { float u=.5-position.x; transformed.z+=.11*u*u*sin(uT*(11.+aS*5.)+aS*40.-u*4.); vec3 c=instanceMatrix[3].xyz-uSh.xyz; float w=dot(c,vec3(.62,.35,.5))-uSh.w; vL=exp(-w*w*9.)+pow(.501+.499*sin(uT*(1.6+aS*2.)+aS*90.),24.)*.9; }', fhead: 'varying vec4 vK; varying float vL;\n', color: '{ float v=vK.y,p=vK.z; vec3 c=mix(vec3(.30,.40,.47),vec3(.015,.055,.10),sm(.15,.5,v)); if(p>.5) c=vec3(.25,.33,.38); diffuseColor.rgb=c; glowC=vec3(.42,.62,.72)*vL*sm(.45,.0,v)*step(p,.5)*.52; sheenK=1.6; }' });
    const sg = shape.iwashi(), P = new Float32Array(SN * 3), V = new Float32Array(SN * 3), H = new Float32Array(SN * 4), aS = new Float32Array(SN), sh = new THREE.InstancedMesh(sg, sm, SN); sh.instanceMatrix.setUsage(THREE.DynamicDrawUsage); sh.frustumCulled = false; sh.renderOrder = 7; scene.add(sh);
    for (let i = 0; i < SN; i++) { const c = rnd(-1, 1), a = rnd(TAU), r = Math.pow(rnd(), .42), s = Math.sqrt(1 - c * c); H[i * 4] = s * r; H[i * 4 + 1] = c * r; H[i * 4 + 2] = a; H[i * 4 + 3] = rnd(.78, 1.28); aS[i] = rnd(); P[i * 3] = -2 + Math.cos(a) * s * r * 1.6; P[i * 3 + 1] = 3.1 + c * r * .8; P[i * 3 + 2] = .3 + Math.sin(a) * s * r; } sg.setAttribute('aS', new THREE.InstancedBufferAttribute(aS, 1));
    const foe = new Float32Array(64); let spin = 0, wave = 0;
    function school(dt) {
      const t = api.time, S = G.shoal, fl = U.uFlow.value, T = U.uTouch.value; S.x = 4.3 * Math.sin(t * .061 - .55) + .6 * Math.sin(t * .17); S.y = 3.35 + .6 * Math.sin(t * .083 + 1); S.z = .55 + .95 * Math.sin(t * .071 + 2); spin += dt * (.50 + .28 * fl); wave += dt * 1.7; my.uSh.value.set(S.x, S.y, S.z, wave % 9 - 2.6);
      let n = 0; const put = (x, y, z, r, w) => { foe[n++] = x; foe[n++] = y; foe[n++] = z; foe[n++] = r; foe[n++] = w; };
      for (const Q of api.kinds) { const w = Q.key === 'whale', m = Q.key === 'manta', h = Q.key === 'hammer'; if (w || m || h) for (const f of Q.list) { const c = Math.cos(f.pitch), ax = Math.cos(f.yaw) * c, ay = Math.sin(f.pitch), az = -Math.sin(f.yaw) * c; if (w) for (const e of [.42, .16, -.12]) put(f.x + ax * f.L * e, f.y + ay * f.L * e, f.z + az * f.L * e, .78, 9); else put(f.x + ax * .3, f.y + ay * .3, f.z + az * .3, m ? .95 : .7, 9); } }
      const A = 2.15 + .55 * Math.sin(t * .23) + fl * .5, B = 1.05 + .3 * Math.sin(t * .31 + 1), C = 1.15 + .3 * Math.sin(t * .27 + 2), cy = Math.cos(t * .09), sy = Math.sin(t * .09), M = sh.instanceMatrix.array, k = near(dt, 2.6), sz = .165, hot = T.w > .12;
      for (let i = 0; i < SN; i++) {
        const i3 = i * 3, h = i * 4, a = H[h + 2] + spin * H[h + 3] * (1.25 - .45 * H[h]), r = H[h], lx = Math.cos(a) * r * A, lz = Math.sin(a) * r * C, x = P[i3], y = P[i3 + 1], z = P[i3 + 2];
        let vx = (S.x + lx * cy + lz * sy - x) * 1.6, vy = (S.y + H[h + 1] * B + .30 * Math.sin(lx * 1.7 + t * .6) + .10 * Math.sin(a * 3. + t) - y) * 1.6, vz = (S.z - lx * sy + lz * cy - z) * 1.6;
        let l = Math.sqrt(vx * vx + vy * vy + vz * vz); const top = 1.5 * H[h + 3]; if (l > top) { l = top / l; vx *= l; vy *= l; vz *= l; }
        for (let j = 0; j < n; j += 5) { const ex = x - foe[j], ey = y - foe[j + 1], ez = z - foe[j + 2], R = foe[j + 3], e = ex * ex + ey * ey + ez * ez; if (e < R * R) { const q = Math.sqrt(e) + .05, p = (R - q) / R * foe[j + 4] / q; vx += ex * p; vy += ey * p; vz += ez * p; } }
        let kk = k; if (hot) { const ex = x - T.x, ey = y - T.y, ez = (z - T.z) * .22, e = Math.sqrt(ex * ex + ey * ey + ez * ez) + .06, R = 1.75; if (e < R) { const p = (R - e) / R * T.w * 11 * H[h + 3] / e; vx += ex * p; vy += ey * p; vz += (z - S.z) * p * .12; kk = near(dt, 9); } }   // 指から割れる
        vx = V[i3] += (vx - V[i3]) * kk; vy = V[i3 + 1] += (vy - V[i3 + 1]) * kk; vz = V[i3 + 2] += (vz - V[i3 + 2]) * kk; P[i3] = x + vx * dt; P[i3 + 1] = clamp(y + vy * dt, .45, SURF - .12); P[i3 + 2] = clamp(z + vz * dt, -Z + .3, Z - .25);
        // 向きの行列を直に書く
        const hl = Math.sqrt(vx * vx + vz * vz) + 1e-4, ll = Math.sqrt(hl * hl + vy * vy), fx = vx / ll, fy = vy / ll, fz = vz / ll, sx = -vz / hl, szz = vx / hl, ux = -szz * fy, uy = szz * fx - sx * fz, uz = sx * fy, s = sz * (.8 + .4 * aS[i]), o = i * 16;
        M[o] = fx * s; M[o + 1] = fy * s; M[o + 2] = fz * s; M[o + 4] = ux * s; M[o + 5] = uy * s; M[o + 6] = uz * s; M[o + 8] = sx * s; M[o + 9] = 0; M[o + 10] = szz * s; M[o + 12] = P[i3]; M[o + 13] = P[i3 + 1]; M[o + 14] = P[i3 + 2]; M[o + 15] = 1;
      }
      sh.instanceMatrix.needsUpdate = true;
    }

    /* 餌のオキアミ。沈みながら散り、開いた口へ吸い込まれる */
    const KN = 620, kp = new Float32Array(KN * 3), ks = new Float32Array(KN), kv = new Float32Array(KN * 3), kg = new THREE.BufferGeometry(); kg.setAttribute('position', new THREE.BufferAttribute(kp, 3).setUsage(THREE.DynamicDrawUsage)); kg.setAttribute('aR', new THREE.BufferAttribute(ks, 1).setUsage(THREE.DynamicDrawUsage));
    { const o = new THREE.Points(kg, new THREE.ShaderMaterial({ uniforms: all, transparent: true, depthWrite: false, vertexShader: COMMON + 'uniform float uScale; attribute float aR; varying float vA,vR; void main(){vR=fract(aR*917.+uT*.12);vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aR*uScale/-m.z;vA=step(.001,aR);}', fragmentShader: COMMON + 'varying float vA,vR; void main(){vec2 q=gl_PointCoord-.5;float c=cos(vR*6.28),s=sin(vR*6.28);q=mat2(c,-s,s,c)*q;q.y+=q.x*q.x*1.1-.06;float a=sm(1.,.55,length(q*vec2(2.3,5.2)));if(a<.02||vA<.5)discard;gl_FragColor=vec4(mix(vec3(.30,.20,.34),vec3(.90,.46,.36),uDay)*(.75+.5*gl_PointCoord.y),a*.9);}' })); o.frustumCulled = false; o.renderOrder = 10; scene.add(o); }
    function krill(dt) {
      const K = G.krill; if (!K.on) return; K.t += dt; let left = 0; K.bite = Math.min(9, (K.bite || 0) + dt * 52); const w = K.eater, m = w && w.stand && w.open > .3 ? mouth(w) : null, fl = U.uFlow.value, t = api.time;
      for (let i = 0; i < KN; i++) { if (!ks[i]) continue; const j = i * 3; if (kp[j + 1] > SURF - 1.2) { kp[j + 1] -= dt * 2.2; left++; continue; } left++; kv[j] += (Math.sin(t * 1.3 + i) * .10 + (K.x - kp[j]) * .05 + fl * .16 - kv[j]) * near(dt, 2); kv[j + 1] += (-.055 + Math.sin(t * .9 + i * 2.1) * .05 + (K.y - kp[j + 1]) * .22 - kv[j + 1]) * near(dt, 2); kv[j + 2] += (Math.cos(t * 1.1 + i * 3.7) * .08 + (K.z - kp[j + 2]) * .06 - kv[j + 2]) * near(dt, 2);
        if (m) { const ex = m[0] - kp[j], ey = m[1] - kp[j + 1], ez = m[2] - kp[j + 2], e = Math.hypot(ex, ey, ez); if (e < .2) { if (K.bite > 1) { K.bite--; ks[i] = 0; continue; } kv[j] *= .9; kv[j + 1] *= .9; kv[j + 2] *= .9; } if (e < 1.3) { const p = w.open * w.open * 1.1 * Math.pow(1 - e / 1.3, 2.2) / Math.max(e, .05); kv[j] += ex * p * dt * 5; kv[j + 1] += ey * p * dt * 5; kv[j + 2] += ez * p * dt * 5; } }
        for (const f of G.rays) if (K.t > 5 && i % 9 === f.i && Math.hypot(f.x - kp[j], f.y - kp[j + 1], f.z - kp[j + 2]) < .42) ks[i] = 0;
        kp[j] = clamp(kp[j] + kv[j] * dt, -X + .1, X - .1); kp[j + 1] += kv[j + 1] * dt; kp[j + 2] = clamp(kp[j + 2] + kv[j + 2] * dt, -Z + .2, Z - .1); }
      K.left = left; if (left < 12 || K.t > 55) { K.on = false; K.eater = null; ks.fill(0); } kg.attributes.position.needsUpdate = kg.attributes.aR.needsUpdate = true;
    }
    const sun = k.sun({ pos: [-1.4, 9, 3.6], day: '#d9f4ff', night: '#5f86ff', skyDay: '#7fd0f0', skyNight: '#1e3c8a', groundDay: '#3f7088', groundNight: '#0a1634', power: [.45, 2.5], fill: [.32, .82] });
    return {
      light: sun,
      step(dt) {
        krill(dt); school(dt); const p = my.uPp.value, K = G.krill; p.x += ((K.on ? .9 : 0) - p.x) * near(dt, 1.2);
      },
      feed(x) { const K = G.krill, w = K.eater, busy = K.on && w && (w.stand || Math.hypot(w.x - K.x, w.z - K.z) < w.L * 1.5); if (!busy) { K.x = clamp(x, -X + 3, X - 3); K.y = 4.55; K.z = .3; K.eater = null; } K.t = busy ? Math.min(K.t, 5) : 0; K.on = true; /* 食べに来ているあいだは、同じ所へ足す */ for (let i = 0; i < KN; i++) { const j = i * 3; kp[j] = K.x + (rnd() + rnd() - 1) * 1.35; kp[j + 1] = SURF - .9 + rnd(0, 1.4); kp[j + 2] = K.z + (rnd() + rnd() - 1) * .8; kv[j] = kv[j + 1] = kv[j + 2] = 0; ks[i] = rnd(.045, .095); } api.puff(K.x, 4.9, K.z, 8); }
    };
  }
  const big = (L, o = {}) => (f, i) => { Object.assign(f, { L: Array.isArray(L) ? L[i] : L, tr: 0, sp: .4, bank: .9, way: 1, open: 0, hy: 2.9, wait: rnd(6, 20), q: 0 }, typeof o === 'function' ? o(i) : o); f.stretch = new THREE.Vector3(1, 1, 1).multiplyScalar(f.L / f.size); f.x = f.at[0]; f.z = f.at[1]; f.y = f.hy; f.yaw = f.at[2]; f.vx = f.vy = f.vz = 0; G.big.push(f); };
  const whale = init => (f, i) => { init(f, i); f.sp = f.L * .11; f.amp = .7; G.whales[i] = f; f.off = false; };
  /* 翼の傾きを材質へ足す。最初に描かれる前（用意のとき）に済ませる */
  const wing = init => (f, i, a) => { init(f, i); G.rays[i] = f; if (i) return; const m = f.S.o.material, g = m.onBeforeCompile; m.onBeforeCompile = s => { g(s); s.vertexShader = s.vertexShader.replace('vW=wp.xyz;', TILT); }; };
  const K = (key, o) => ({ shape: shape[key], skin: skin[key], iris: EYE[key], fhead: SPOT, act: act[key], spread: [0, 0, 0], lay: [2, 3], v: .5, ...o });
  Tanks.add({
    key: 'giant', poke: true, name: '大水槽', sub: 'ジンベエザメとマンタ', hint: 'イワシの群れを押すと、割れてまた集まります。餌をやると、ジンベエザメが立って吸い込みます。', W, D, SURF, top: 5.05, base: -.66, eyeY: 1.75, ground, build, zBack: -3.4, feedY: 4.7,
    water: { night: [.003, .010, .038], low: [.003, .030, .088], high: [.014, .125, .290] }, fog: { far: 1.15, side: 0, haze: .30, net: .85 }, exposure: 1.12, bloom: .55,
    kinds: {
      whale: K('whale', { name: 'ジンベエザメ', note: '世界でいちばん大きい魚。水族館では8mを超えるものもいる。餌は小さなプランクトン', n: 2, len: 2.1, dot: '#a9d4ee', wave: [.096, .02], arch: .22, part: [40, 6, 0, 0, 0, 12], motion: GAPE, init: whale(big([4.35, 3.95], i => ({ at: [[2.4, 2.75, PI], [-3.0, -2.6, 0]][i], q: [1.4, 17][i], hy: [3.15, 2.75][i] }))) }),
      manta: K('manta', { name: 'ナンヨウマンタ', note: '横幅はふつう3〜3.5m。翼を羽ばたかせて泳ぎ、頭のひれで餌を口へ集める', n: 3, len: 1.35, dot: '#dfe9f2', wave: [0, 0], part: [40, 6, 0, 0, 0, 8], motion: FLAP, init: wing(big([1.85, 1.7, 1.55], i => ({ at: [[-3.0, 1.2, PI], [1.0, -2.2, 0], [4.8, .6, 2.6]][i], q: [2.3, 5, .4][i], hy: [3.5, 3.0, 2.2][i], bank: 1.1, wait: [9, 21, 33][i] }))) }),
      hammer: K('hammer', { name: 'アカシュモクザメ', note: '金づちの形の頭の、両はしに目がある。頭の前の真ん中がへこむ', n: 2, len: 1.0, dot: '#9fb0ae', wave: [.10, .06], part: [40, 6, 0, 0, 0, 10], init: big([1.5, 1.3], i => ({ at: [[5.4, -1.4, PI], [-5, 1.2, 0]][i], q: [5.6, 2.6][i], way: [-1, -1][i], hy: [3.6, 1.9][i] })) }),
      zebra: K('zebra', { name: 'トラフザメ', note: '体と同じくらい長い尾びれ。昼は底で休むことが多い', n: 1, len: 1.0, dot: '#e3cf98', wave: [.13, .05], part: [40, 6, 0, 0, 0, 10], init: big(1.35, { at: [-.6, 2.7, 2.9], q: 1.6, hy: .3, wait: 14, rest: true }) }),
      aji: K('aji', { act: undefined, name: 'ギンガメアジ', note: '大きなアジのなかま。群れをつくって泳ぐ', n: 22, len: .36, lay: [1.5, 3.4], v: .75, spread: [1.3, .45, .8], turn: .8, dot: '#cfe0e6', wave: [.08, .05], part: [50, 6, .25, .25, -.05, 11], lead(S, t) { S.ax = 4.6 * Math.sin(t * .083 + 2.2); S.ay = 1.75 + .55 * Math.sin(t * .1); S.az = .2 + 1.3 * Math.sin(t * .12 + 1); if (G.krill.on && G.krill.t > 1.2) { S.ax = G.krill.x + .5 * Math.sin(t * .9); S.ay = G.krill.y - .75; S.az = G.krill.z; } } }),
      iwashi: K('iwashi', { name: 'マイワシ', note: '大きな群れで泳ぎ、敵が来るとかたまりのまま形を変える', n: 1, len: .5, dot: '#eaf6ff', wave: [.1, .03], part: [30, 4, 0, 0, 0, 7], shadow: false, init(f) { f.stretch = new THREE.Vector3(.33, .33, .33); f.x = -2; f.y = 3.1; f.z = .3; } })
    }
  });
})();
