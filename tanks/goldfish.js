/* 金魚の水槽。障子ごしの明るい座敷に置いた、幅120cm の水槽（1 = 10cm） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise, rnd } = Tank, Z = 2.25, D = 4.5, SURF = 4.36, PI = Math.PI;
  const ground = (x, z) => .34 + Math.pow((Z - z) / D, 2) * .34 + (noise(x * .8, 2, z * .8) - .5) * .16;
  let st = null;   // 開くたびに build で作り直す

  /* ── 金魚の形 ── 頭が +x。品種ごとの寸法 o から、胴・目・布のようなひれを作る。
     aT・aS は、ひれの「先へ」「幅方向へ」の傾きを測る向き。ひるがえった面の明るさを、頂点着色器で正しく出すために持つ */
  function goldfish(o) {
    const pos = [], key = [], gt = [], gs = [], idx = [], b = Fish.Builder(), C = b.curve, L = o.L;
    const vert = (p, u, v, part, w, t, s) => { pos.push(p[0], p[1], p[2]); key.push(u, v, part, w); gt.push(...(t || [0, 0, 0])); gs.push(...(s || [0, 0, 0])); return pos.length / 3 - 1; };
    const quad = (a, b, c, d) => idx.push(a, b, d, b, c, d), X = u => .5 - u * L;
    const bow = u => (o.bow || 0) * Math.pow(Math.max(0, (u - .55) / .45), 2);   // らんちゅうの、尾へ下がる背なり
    const wen = (u, s, c) => { if (!o.wen) return 0; const m = ss(.40, .24, u) * ss(0, .07, u) * (s > -.1 ? 1 : ss(-.95, -.1, s) * .8), q = noise(u * 34, s * 5.5 + 7, c * 5.5 + 3); return m * o.wen * (.35 + 1.1 * Math.abs(q - .5) * 2 + .25 * noise(u * 70, s * 11, c * 11)); };
    const at = (u, a) => { const s = Math.sin(a), c = Math.cos(a), k = u * (o.top.length - 1), n = v => k < 1 ? v[0] + (v[1] - v[0]) * Math.pow(k, .58) : C(v, u), e = 1 + wen(u, s, c) / .15; return [X(u) + (o.wen ? wen(u, s, c) * .5 * ss(.14, 0, u) : 0), (s > 0 ? n(o.top) : n(o.bot)) * s * e + bow(u), n(o.wid) * Math.sign(c) * Math.pow(Math.abs(c), .86) * e]; };
    { const nu = 40, ns = 30, rows = [], ring = f => { const r = []; for (let j = 0; j < ns; j++) r.push(f(j / ns * PI * 2)); rows.push(r); };
      ring(a => vert([.482, Math.sin(a) * .004, Math.cos(a) * .004], -.05, 0, 0, 0)); ring(a => vert([.494, Math.sin(a) * o.top[0] * .6, Math.cos(a) * o.wid[0] * .6], -.02, Math.sin(a), 0, 0));   // 口の中
      for (let i = 0; i <= nu; i++) { const u = Math.pow(i / nu, 1.35); ring(a => vert(at(u, a), u, Math.sin(a), 0, 0)); }
      ring(a => { const p = at(1, a); return vert([p[0] - .02, (p[1] - bow(1)) * .5 + bow(1), p[2] * .4], 1, Math.sin(a), 0, 0); });
      for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < ns; j++) { const k = (j + 1) % ns; quad(rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]); } }
    /* 布。f(s, t) は s=幅 0〜1、t=付け根0〜先1 */
    const cloth = (part, f, n, m) => { const rows = [], e = 1e-3, g = d => { const l = Math.max(d[0] * d[0] + d[1] * d[1] + d[2] * d[2], 4e-3); return d.map(v => v / l); }, dif = (p, q, h) => p.map((v, i) => (q[i] - v) / h);
      for (let i = 0; i <= n; i++) { const r = [], s = i / n; for (let j = 0; j <= m; j++) { const t = j / m, p = f(s, t); r.push(vert(p, .5 - p[0], t, part, s, g(t < .5 ? dif(p, f(s, t + e), e) : dif(f(s, t - e), p, e)), g(s < .5 ? dif(p, f(s + e, t), e) : dif(f(s - e, t), p, e)))); } rows.push(r); }
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]); };
    /* 尾。四つ尾は左右2枚が開き、それぞれが上下の葉に分かれる。side=0 は1枚のフナ尾・吹き流し */
    const T = o.tail, yb = bow(1);
    for (const q of T.single ? [0] : [-1, 1]) cloth(1, (s, t) => {
      const k = Math.abs(2 * s - 1), l = T.len * (T.notch + (1 - T.notch) * Math.pow(k, T.sharp || .9)) * (1 - .22 * Math.pow(k, 9)) * (s > .5 ? T.low || 1 : 1), a = T.a0 + (T.a1 - T.a0) * s, fi = q * (T.o0 + (T.o1 - T.o0) * s), h = C(o.top, 1) * (1 - 2 * s) * .95;
      return [.5 - L + .015 - Math.cos(a) * Math.cos(fi) * l * (t * .8 + t * t * .2), yb + h + Math.sin(a) * l * t * (1.22 - .34 * t) - (T.sag || 0) * l * t * t, q * .012 + Math.sin(fi) * l * t * (1.15 - .3 * t)]; }, T.single ? 26 : 24, 15);
    if (o.dorsal) { const d = o.dorsal; cloth(2, (s, t) => { const u = d.u0 + (d.u1 - d.u0) * s, h = d.h * (1 - (d.fall || .62) * Math.pow(s, .8)) * (s < .12 ? .55 + s * 3.75 : 1); return [X(u) - h * t * (d.lean + s * .5) , C(o.top, u) * .97 + bow(u) + h * t * (1 - .16 * t * s), 0]; }, 16, 8); }
    for (const q of [-1, 1]) {
      const pf = (u, y, z, l, w, a, out, part = 3) => cloth(part, (s, t) => { const e = l * t * (.55 + .45 * Math.sin(PI * (.18 + s * .72))), g = a + (s - .5) * w; return [X(u) - s * l * .18 - Math.cos(g) * e * Math.cos(out), y - Math.sin(g) * e, q * (z + Math.sin(out) * e)]; }, 7, 6), P = o.fin || 1;
      pf(.33, -C(o.bot, .33) * .52, C(o.wid, .33) * .78, .17 * P, 1.0, .55, .75); pf(.54, -C(o.bot, .54) * .93, C(o.wid, .54) * .25, .19 * P, .9, .85, .38); if (!T.single || q > 0) pf(.86, -C(o.bot, .86) * .9 + bow(.86), T.single ? 0 : .012, .16 * P, .8, .75, T.single ? 0 : .22, 2);
      // 目。出目金は、ほおから張り出した丸い目玉の先に付く
      const E = o.eye, m = E.out || 0, c = [X(E.u), E.y, 0], face = at(E.u, Math.asin(clamp(E.y / C(o.top, E.u), -1, 1))); c[2] = face[2] - E.r * .30 + m; const dir = new THREE.Vector3(.22, .06, 1).normalize(), qx = new THREE.Vector3(1, 0, -.22).normalize(), qy = new THREE.Vector3().crossVectors(dir, qx).normalize();
      const dome = (r, h, amax, part, z0, stretch) => { const rows = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * amax, w = []; for (let j = 0; j < 16; j++) { const g = j / 8 * PI, sx = Math.sin(a) * Math.cos(g) * r, sy = Math.sin(a) * Math.sin(g) * r, sz = Math.cos(a) * h + z0 - (stretch && a > PI / 2 ? stretch * (a - PI / 2) : 0); w.push(vert([c[0] + qx.x * sx + qy.x * sy + dir.x * sz, c[1] + qx.y * sx + qy.y * sy + dir.y * sz, q * (c[2] + qx.z * sx + qy.z * sy + dir.z * sz)], part ? 0 : E.u, part ? Math.cos(a) : .2 + Math.sin(g) * .3, part, 0)); } rows.push(w); }
        for (let i = 0; i < 8; i++) for (let j = 0; j < 16; j++) { const k = (j + 1) % 16; quad(rows[i][j], rows[i][k], rows[i + 1][k], rows[i + 1][j]); } };
      if (m) { dome(E.ball, E.ball * .92, PI * .80, 0, -E.ball * .55, .035); dome(E.r, E.r * .42, PI * .52, 4, E.ball * .22); } else dome(E.r, E.r * .42, PI * .55, 4, 0);
    }
    const g = new THREE.BufferGeometry(); for (const [n, a, k] of [['position', pos, 3], ['aK', key, 4], ['aT', gt, 3], ['aS', gs, 3]]) g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); g.setIndex(idx); g.computeVertexNormals(); return g;
  }
  /* 品種ごとの寸法。top・bot・wid は口先から尾の付け根までの、背・腹・厚み */
  const RYU = { L: .64, top: [.018, .076, .122, .204, .252, .252, .214, .144, .070], bot: [.018, .080, .142, .194, .222, .226, .198, .126, .060], wid: [.020, .072, .110, .138, .148, .140, .110, .064, .028], eye: { u: .175, y: .040, r: .036 }, fin: 1.15, dorsal: { u0: .40, u1: .82, h: .30, lean: .42 }, tail: { len: .74, notch: .42, a0: .62, a1: -.95, o0: .10, o1: .62, low: .86, sag: .10 } };
  const RAN = { L: .72, bow: -.075, wen: .042, top: [.026, .128, .162, .186, .208, .206, .184, .142, .092], bot: [.026, .112, .160, .196, .214, .212, .184, .132, .086], wid: [.030, .118, .156, .168, .176, .164, .130, .086, .048], eye: { u: .165, y: .035, r: .029 }, fin: .78, tail: { len: .27, notch: .66, a0: .95, a1: -.72, o0: .35, o1: .95, low: .9 } };
  const DEM = { ...RYU, L: .64, top: [.020, .080, .124, .186, .222, .224, .194, .134, .068], bot: [.020, .080, .138, .188, .214, .218, .188, .122, .060], eye: { u: .19, y: .045, r: .058, ball: .088, out: .082 }, tail: { ...RYU.tail, len: .66, o1: .72 } };
  const ORA = { L: .66, wen: .036, top: [.024, .116, .152, .184, .218, .218, .184, .124, .074], bot: [.024, .102, .150, .194, .220, .216, .178, .114, .068], wid: [.028, .106, .144, .156, .160, .146, .108, .064, .032], eye: { u: .165, y: .030, r: .031 }, fin: 1.1, dorsal: { u0: .38, u1: .80, h: .26, lean: .45 }, tail: { len: .68, notch: .44, a0: .60, a1: -.90, o0: .10, o1: .58, low: .9, sag: .08 } };
  const WAK = { L: .74, top: [.016, .066, .096, .124, .136, .130, .104, .072, .050], bot: [.016, .062, .096, .124, .134, .124, .096, .064, .046], wid: [.018, .056, .078, .088, .090, .080, .060, .038, .018], eye: { u: .165, y: .028, r: .026 }, fin: .85, dorsal: { u0: .36, u1: .78, h: .145, lean: .45 }, tail: { single: true, len: .30, notch: .46, a0: .72, a1: -.72, o0: 0, o1: 0 } };
  const COM = { ...WAK, L: .60, top: WAK.top.map(v => v * .86), bot: WAK.bot.map(v => v * .86), wid: WAK.wid.map(v => v * .84), eye: { u: .165, y: .024, r: .023 }, dorsal: { u0: .36, u1: .78, h: .17, lean: .55 }, tail: { single: true, len: .62, notch: .30, a0: .50, a1: -.50, o0: 0, o1: 0, sharp: 1.25, sag: .04 }, fin: 1.0 };

  /* ひれの布。先へ伝わる波と、斜めに走る細かい波、折り目。FL=なびく大きさ PL=折り目の深さ */
  const VH = 'attribute vec3 aT,aS; varying vec3 vO;\n';
  const cloth = (fl, pl, droop = .10) => `vO=position; float gp=floor(aI.x)/20.; vSeed=fract(aI.x);
    if(aK.z<.5&&aK.x<.09){ float k=1.-clamp(aK.x/.09,0.,1.); k*=k; transformed.y*=1.+gp*1.15*k; transformed.z*=1.+gp*.55*k; transformed.x+=aK.x<-.03?-gp*.03:gp*.022*k; }
    if(aK.z>.5&&aK.z<3.5){ float t=aK.y,s=aK.w,tl=step(aK.z,1.5),am=aI.w,k=${fl.toFixed(3)}*mix(.34,1.,tl),e=t*(.35+.65*t),de=.35+1.3*t,sd=sign(position.z)*tl;
      float a1=aI.y-t*3.4-s*1.5+sd*.5,a2=aI.y*.57-t*4.6+s*7.5+sd*1.7+vSeed*9.,A=.085+.075*am,B=.040+.012*am,pl=${pl.toFixed(3)}*mix(.4,1.,tl),sw=A*sin(a1)+B*sin(a2);
      float d=k*e*sw+pl*t*sin(s*17.+vSeed*5.),dt=k*(de*sw-e*(A*3.4*cos(a1)+B*4.6*cos(a2)))+pl*sin(s*17.+vSeed*5.),ds=k*e*(-1.5*A*cos(a1)+7.5*B*cos(a2))+pl*t*17.*cos(s*17.+vSeed*5.);
      transformed+=normal*d; float slow=1.25-min(am,1.25); transformed.y-=tl*${droop.toFixed(3)}*t*t*slow; transformed.z*=1.-.38*tl*t*sm(.5,1.6,am);
      #ifdef PHONG
      vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*normalize(normal-dt*aT-ds*aS)));
      #else
      transformed.y-=.10*min(1.,t*4.);   // 影だけ少し下げる（薄い布が自分の影で縞になるのを防ぐ）
      #endif
    }`;
  const FH = `varying vec3 vO; float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 h=fract(sin(a)*43758.5453),k=fract(sin(a+113.)*43758.5453);vec4 m=mix(h,k,f.z);vec2 q=mix(m.xz,m.yw,f.x);return mix(q.x,q.y,f.y);}
    float blot(vec3 p,float s){p+=.42*vec3(sin(p.y*1.9+s*30.),sin(p.z*2.1+p.x*1.3+s*9.),sin(p.x*1.7+p.y*1.1)); return n3(p+s*41.)*.72+n3(p*2.6+s*17.)*.28;}\n`;
  /* 模様。W=白地 RD=緋色。ひれは、付け根の色が先へ薄れて透ける */
  const fins = (gain, a0, a1) => `if(part>.5){ v*=.90; rib=mix(rib,.62,.42); float th=mix(${a0},${a1},sm(.05,.95,v)); col*=.80+.34*rib; alpha=th*mix(.72,1.12,rib); glow=col*${gain}*(1.-.5*v); sheen=.7; }`;
  const RED = 'vec3 W=vec3(.74,.70,.64),RD=mix(vec3(.78,.070,.010),vec3(.60,.030,.008),sm(.0,.9,v)); if(part<.5)RD=mix(RD,vec3(.92,.30,.045),sm(-.15,-.9,v));', GUM = 'if(part<.5&&u<0.)col=vec3(.10,.018,.014); if(part<.5)col=mix(col,vec3(.90,.52,.42),sm(.030,.012,abs(u-.012))*.35);';
  const WEN = 'if(part<.5){ float wm=sm(.36,.26,u)*sm(-.75,-.25,v)*sm(.02,.07,u),c1=n3(vO*46.),c2=n3(vO*88.); bumpH+=wm*(c1*.020+c2*.007)*LEN; col*=1.-wm*.34*sm(.52,.25,c1); sf*=1.-wm; }';
  const SARASA = (bias, f = 5.2) => `${RED} float rm=sm(.47,.51,blot(vO*vec3(${f.toFixed(1)},${(f * 1.2).toFixed(1)},${(f * .9).toFixed(1)}),seed)+${bias}); col=mix(W,RD,rm); sheen=mix(1.1,.95,rm); if(part>.5)col=mix(mix(W,vec3(.95,.93,.88),v),RD*1.12+vec3(.05,.03,.0)*v,rm);`;
  const SKIN = {
    ryukin: SARASA('(seed<.35?.05:seed<.7?.02:.12)') + fins('.16', '.92', '.46') + GUM,
    calico: `${RED} float asa=blot(vO*4.4+3.,seed),rm=sm(.55,.60,blot(vO*5.6+9.,seed)+.22*sm(.3,.0,u)*step(part,.5)),spt=sm(.66,.71,n3((vO+.012*vec3(sin(vO.y*70.),sin(vO.x*63.),0.))*mat3(.8,.6,0.,-.6,.8,0.,0.,0.,1.)*24.+seed*30.))*sm(.30,.55,asa+.22*v); col=mix(vec3(.80,.77,.74),vec3(.235,.315,.42),sm(.36,.62,asa+.20*v)*.92); col=mix(col,vec3(.84,.19,.035),rm*.95); col=mix(col,vec3(.018,.020,.028),spt*.95); sheen=.45+.9*step(.72,sh)*sf;
      if(part>.5){ col=mix(col,vec3(.93,.92,.90),.35*(1.-spt)); }` + fins('.14', '.90', '.44') + GUM,
    sakura: `${RED} float rm=sm(.53,.58,blot(vO*vec3(5.8,6.4,5.2)+5.,seed)+.10*sm(.35,.1,u)),fl=step(.62,sh)*sf; W=mix(vec3(.90,.66,.60),vec3(.92,.88,.84),sm(.35,.62,n3(vO*7.+seed*9.))); col=mix(W,mix(RD,vec3(.88,.24,.10),.4),rm); col=mix(col,col*1.12+.04,fl); sheen=.35+1.5*fl; ${WEN}` + fins('.18', '.88', '.46') + GUM,
    ranchu: SARASA('(seed<.5?.30:.045)', 5.0) + WEN + fins('.14', '.95', '.60') + GUM,
    demekin: `col=mix(vec3(.013,.012,.014),vec3(.048,.034,.024),sm(-.35,-.95,v)); col*=.75+.5*n3(vO*60.); sheen=.42; if(part>.5){ col=vec3(.016,.014,.017)+vec3(.045,.032,.026)*v*(1.-rib); } ` + fins('.0', '.97', '.70') + 'sheen=.10; if(part<.5&&u<0.)col=vec3(.03,.01,.01);',
    tancho: `${RED} col=mix(W,vec3(.93,.92,.90),sm(.2,-.8,v)*.6); float cap=sm(.31,.27,u+.03*(n3(vO*30.)-.5))*sm(.10,.30,v+.12*(n3(vO*22.)-.5))*step(part,.5)*sm(.015,.05,u); col=mix(col,vec3(.80,.045,.012),cap); sheen=mix(1.25,.7,cap); ${WEN} if(part>.5)col=vec3(.94,.94,.92);` + fins('.17', '.86', '.38') + GUM,
    wakin: SARASA('(seed<.45?.40:.03)', 5.6) + fins('.14', '.92', '.58') + GUM,
    comet: SARASA('(seed<.5?-.03:.02)', 5.0) + fins('.16', '.90', '.42') + GUM
  };

  /* ── 泳ぎ ── 指（触った所）と水面の餌に寄る。何度も続けて触ると、こわがって逃げる */
  function act(f, dt, a) {
    const K = f.S.K, c = st.call, p = st.party; f.seed = f.s0; f.K.v = K.v; f.K.fear = st.mash > 2.6 ? 2.7 : .001; let gulp = .10 + .10 * Math.sin(f.ph * .9), look = 0, up = 0; const w = a.time * .21 + f.s0 * 40, half = f.size * .5;
    const go = (x, y, z, v) => { const S = f.S; f.ox = x - S.ax - Math.sin(w) * .35; f.oy = y - S.ay - Math.sin(w * 1.3) * .14; f.oz = z - S.az - Math.cos(w * .8) * .2; f.mix = 1; f.was = true; f.K.v = v * (.8 + .4 * f.tame); };
    if (f.scare > .2 || f.food) { if (f.food && f.y > SURF - 1) { up = 1; const q = f.food, l = Math.cos(f.pitch) * half; if (Math.hypot(q.x - f.x - Math.cos(f.yaw) * l, q.y - f.y - Math.sin(f.pitch) * half, q.z - f.z + Math.sin(f.yaw) * l) < .24) a.bite(f); gulp = .5 + .5 * Math.sin(f.ph * 1.7 + a.time * 5); } }
    else if (p.t > 0 && f.full < 5 && Math.abs(f.x - p.x) < 5 && p.age > f.shy) { const x = p.x + f.side * (.30 + f.s0 * 1.5); go(x, SURF - .1 - half * .55, .05 + (f.tame - .45) * 2.2, K.v * 1.9 + .28); if (f.y > SURF - 1) { up = 1; gulp = .5 + .5 * Math.sin(f.ph * 1.7 + a.time * 5); } }
    else if (c.t > 0 && c.age > f.shy) {
      const dx = f.x - c.x, dy = f.y - c.y, dz = f.z - c.z, d = Math.hypot(dx, dy, dz) + .01; if (d < 2.2 + 3 * f.tame) { const r = half + .12 + (1 - f.tame) * 1.5, q = Math.max(.35, Math.abs(dx) / d); go(c.x + (dx < 0 ? -1 : 1) * r * q, c.y + clamp(dy / d, -.7, .7) * r, c.z + clamp(dz / d, -.6, .6) * r, d < r + .22 ? .10 : K.v * 1.8 + .30); if (d < r + .7) { look = 1; gulp = .35 + .4 * Math.sin(a.time * 6 + f.s0 * 20); } }
    }
    if (f.was && !f.mix0(p, c)) { f.was = false; f.mix = 0; }
    f.gaze = look ? Math.atan2(-(c.z - f.z) * .8, c.x - f.x) : undefined; a.swim(f, dt);   // 指のほうを見る。向きは舵に任せ、体を曲げて回り込む
    if (look) { f.pitch += (clamp(Math.atan2(c.y - f.y, .5), -.5, .5) - f.pitch) * a.near(dt, 3); }
    f.up += (up - f.up) * a.near(dt, 3); f.pitch += (.80 * f.up - f.pitch) * a.near(dt, 5) * f.up; f.pitch += (K.nose || 0) * dt * 2;
    f.roll = Math.sin(f.ph) * (K.rock || .015) * (.5 + f.amp); if (K.rock) f.yaw += Math.cos(f.ph) * K.rock * dt * 1.6;   // よちよち
    const lim = SURF - .03 - Math.max(Math.sin(Math.max(0, f.pitch)) * half, f.size * (K.back * Math.cos(f.pitch) + .22 * Math.sin(Math.max(0, f.pitch)))); if (f.y > lim) f.y += (lim - f.y) * a.near(dt, 9);
    if (f.z > Z - .62) f.z += (Z - .62 - f.z) * a.near(dt, 3);
    f.g += (clamp(gulp, 0, 1) - f.g) * a.near(dt, 14); f.seed = f.s0 + Math.round(f.g * 20);
  }
  const init = (f, i, a) => { f.s0 = Math.min(.995, f.seed); f.K = Object.create(f.S.K); f.tame = rnd(.45, 1); f.shy = rnd(.05, 1.3) * (1.4 - f.tame); f.side = rnd() < .5 ? -1 : 1; f.up = f.g = 0; f.was = false; f.mix0 = (p, c) => p.t > 0 || c.t > 0; f.size = f.S.K.len * rnd(.90, 1.08); };
  const kind = (name, note, n, len, o, skin, part, m, extra) => ({ name, note, n, len, skin: SKIN[skin], part, iris: 'vec3(.74,.50,.20)', shape: () => goldfish(o), vhead: VH, fhead: FH, motion: cloth(...m), act, init, back: Math.max(...o.top), lim: .5, low: .9, max: 1.5, mat: { shininess: 60, specular: 0x3a3630 }, ...extra });
  const kinds = {
    comet: kind('コメット', '細長い体と、長くのびた尾。すばやく泳ぐ', 3, .80, COM, 'comet', [30, 4.6, .8, .27, 9, 17], [.85, .012, .05], { wave: [.13, 0], lay: [2.2, 3.4], v: .60, spread: [2.4, .5, .8], turn: .9, dot: '#ffd9c8' }),
    wakin: kind('和金', 'いちばんフナに近い形の金魚。動きがすばやく丈夫', 4, .66, WAK, 'wakin', [30, 4.6, .8, .27, 9, 15], [.55, .010, .02], { wave: [.16, 0], lay: [1.3, 2.7], v: .66, spread: [2.0, .5, .8], turn: .95, dot: '#ff7a4a' }),
    ryukin: kind('琉金', '丸く高い体と、長くゆれる尾びれ。紅白の模様は更紗という', 3, .80, RYU, 'ryukin', [27, 5.0, .85, .30, 9, 21], [1, .020], { wave: [.075, 0], lay: [1.7, 3.2], v: .30, spread: [2.6, .55, .8], turn: .6, dot: '#ff8f6a' }),
    calico: kind('キャリコ琉金', '浅葱色・赤・黒・白がまじる琉金。三色出目金とのかけ合わせで生まれた', 2, .76, RYU, 'calico', [27, 5.0, .45, .30, 9, 21], [1, .020], { wave: [.075, 0], lay: [1.5, 3.0], v: .29, spread: [2.6, .55, .8], turn: .6, dot: '#9fb4c9' }),
    tancho: kind('丹頂', '白い体に、赤い頭。頭のこぶは肉瘤という', 2, .78, ORA, 'tancho', [28, 4.8, .7, .31, 9, 21], [1, .018], { wave: [.08, 0], lay: [1.9, 3.3], v: .30, spread: [2.4, .5, .8], turn: .6, dot: '#fff2ea' }),
    demekin: kind('黒出目金', '左右に飛び出た目と、黒い体。目を傷つけやすい', 2, .72, DEM, 'demekin', [27, 5.0, .35, .30, 9, 21], [1, .020], { wave: [.075, 0], lay: [1.2, 2.5], v: .25, spread: [2.4, .5, .8], turn: .55, iris: 'vec3(.085,.055,.030)', mat: { shininess: 14, specular: 0x16130f }, dot: '#30343c' }),
    ranchu: kind('らんちゅう', '背びれが無く、頭に肉瘤。よちよちと泳ぐ', 3, .66, RAN, 'ranchu', [27, 5.0, .85, .31, 9, 15], [.5, .012, .0], { wave: [.12, 0], lay: [.95, 1.8], v: .22, spread: [2.0, .35, .8], turn: .6, rock: .09, nose: -.05, dot: '#ff6a3a' }),
    sakura: kind('桜錦', 'らんちゅうに似た、背びれの無い金魚。桜色と赤のまだら', 2, .63, RAN, 'sakura', [27, 5.0, .6, .31, 9, 15], [.5, .012, .0], { wave: [.12, 0], lay: [.95, 1.9], v: .22, spread: [2.0, .35, .8], turn: .6, rock: .09, nose: -.05, dot: '#ffb3a6' })
  };

  /* 品種ごとの行き先は、横幅へ均等にばらして行き来させる（一か所に固まらないように） */
  Object.values(kinds).forEach((K, i, L) => { K.lead = (S, t, a) => { const q = (((a.time * .0065 + (i * 3 % L.length) / L.length) % 1) + 1) % 1, x = 1 - 4 * Math.abs(q - .5); S.ax = x * 3.9 + .5 * Math.sin(t * .09); S.az = (i % 2 ? .75 : -.05) + .4 * Math.sin(t * .053); S.ay = K.lay[0] + (K.lay[1] - K.lay[0]) * (.5 + .5 * Math.sin(t * .047 + 2.1)); }; K.spread = [K.spread[0] * .75, K.spread[1], K.spread[2]]; });

  /* ── 景色 ── */
  const LOOK = `vec2 gq=vec2(vW.x+vW.y*.31,vW.z*1.25-vW.y)*7.5; float bd=9.,b2=9.,id=0.; vec2 gi=floor(gq),gf=fract(gq),bo=vec2(0.); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=vec2(float(i),float(j)),o=vec2(h2(gi+c),h2(gi+c+19.7))*.8+.1-gf+c; float d=length(o); if(d<bd){b2=bd;bd=d;bo=o;id=h2(gi+c+7.3);}else b2=min(b2,d);}
    float ed=sm(.0,.34,b2-bd),li=.72+.35*clamp(1.-bd*1.3,0.,1.)+.30*dot(bo,vec2(.5,.7)); vec3 pc=id<.55?mix(vec3(.50,.47,.42),vec3(.74,.71,.65),id*1.8):id<.82?vec3(.30,.32,.32):vec3(.50,.36,.26); diffuseColor.rgb=mix(vec3(.20,.19,.155),pc*li,ed)*(vW.z>2.252?.62:.95);`;
  /* 奥の障子。水ごしなので桟はぼけ、竹の葉の影がゆれる。夜は行灯がともる */
  const SHOJI = `float h1(float n){return fract(sin(n*127.1)*43758.5453);}
    void main(){ vec2 p=vP.xy; float wa=step(p.y,uBox.y); p+=wa*(vec2(texture2D(uCaus,p*.10).r,texture2D(uCaus,p*.10+.4).r)-.3)*.055; float bl=mix(.012,.050,wa);
      vec2 g=vec2(abs(fract(p.x/.92)-.5)*.92,abs(fract((p.y-.1)/.78)-.5)*.78); float bar=max(sm(.022+bl,.022-bl*.4,.46-g.x),sm(.022+bl,.022-bl*.4,.39-g.y))*.62, fr=sm(.10+bl,.10-bl*.4,abs(mod(p.x+1.55,3.68)-1.84)); bar=max(bar,fr*.95);
      float sh=0.; for(int i=0;i<16;i++){ float n=float(i),m=floor(n/4.),e=n-m*4.; vec2 c=vec2(-4.6+m*2.9+h1(m)*.9,4.0-h1(m+3.)*1.1); float an=-.45-e*.52-h1(n+9.)*.3-(h1(m+7.)>.5?0.:.55)+.06*sin(uT*.7+m*1.3+e*.4)*(1.+uFlow); vec2 q=p-c-vec2(.05*sin(uT*.5+m),0.); q=vec2(cos(an)*q.x+sin(an)*q.y,-sin(an)*q.x+cos(an)*q.y); float x=q.x/(.72+.35*h1(n+2.)); float w=.062*sm(-.1,.22,x)*sm(1.,.25,x); sh=max(sh,sm(.03,-.03,abs(q.y)-w)*step(.0,x)*step(x,1.)*sm(1.,.9,x)); }
      float y=clamp(p.y/uBox.y,0.,1.1); vec3 pa=mix(vec3(.50,.60,.46),vec3(1.02,1.02,.84),sm(.0,.95,y)); pa*=1.+.22*exp(-(p.x+1.2)*(p.x+1.2)*.08); pa*=1.-.46*sh; vec3 d=mix(pa,vec3(.20,.165,.10),bar*.78);
      vec2 a=(p-vec2(1.9,2.0))*vec2(.62,.5); float gl=exp(-dot(a,a)*.9),core=exp(-dot(a,a)*7.); vec3 nt=vec3(.045,.036,.040)+vec3(.95,.42,.13)*gl*.62+vec3(1.,.62,.28)*core*.42; nt=mix(nt,nt*.22,bar*.9);
      vec3 c=mix(nt,d,uDay); vec3 wt=mix(uWn,mix(uW0,uW1,y),uDay); c=mix(c,wt,wa*(.50-.18*y)*mix(.55,1.,uDay)); gl_FragColor=vec4(c,1.);`;

  function build(k, api) {
    const { add, many, aqua, lin, N, blade, join, turn, frond, netted, sprout, aim, leafMat, leafDepth, tone, rocks, scene, flat, VS, OUT } = k;
    st = { call: { x: 0, y: 0, z: 0, t: 0, age: 0 }, party: { x: 0, t: 0, age: 0 }, mash: 0, bell: 4 };
    k.floor(LOOK, { nz: 40, nx: 120, m: { shininess: 30, specular: 0x222220 } });
    { // 玉砂利。手前ほど粒が見えるように、ガラス際へ寄せて置く
      const m = aqua(new THREE.MeshPhongMaterial({ shininess: 46, specular: 0x33332f }), { key: 'jari', vhead: 'varying vec3 vO;\n', shape: 'vO=position;', fhead: 'varying vec3 vO;\n', color: 'float ln=sin(vO.y*9.+sin(vO.x*4.)*1.5+vO.z*3.); diffuseColor.rgb*=.92+.10*ln;' }), g = new THREE.IcosahedronGeometry(1, 1), l = [], cs = ['#d8d2c4', '#c9c5ba', '#e6e1d4', '#a7a79f', '#8d9291', '#b89a7c', '#6f7678'].map(lin);
      for (let i = 0; i < N(900); i++) { const x = rnd(-5.95, 5.95), z = Z - .06 - Math.pow(rnd(), 1.5) * 3.7, s = rnd(.045, .105) * (rnd() < .06 ? 1.6 : 1); l.push({ x, y: ground(x, z) + s * .18, z, s: s * rnd(.5, .7), w: s, ry: rnd(6), rx: rnd(-.25, .25), rz: rnd(-.25, .25), c: cs[Math.floor(rnd(7))].clone().multiplyScalar(rnd(.7, 1)) }); }
      many(g, m, l, 2);
      const big = k.stoneMat('maru', 'float a1=n3(vO*3.),a2=n3(vO*22.); diffuseColor.rgb=mix(vec3(.10,.115,.12),vec3(.22,.235,.23),a1)*(.8+.35*a2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.075,.15,.035),sm(.45,.95,normalize(vO).y)*sm(.40,.62,a1)*.8);', { shininess: 34, specular: 0x2c2c2c }), sg = new THREE.IcosahedronGeometry(1, 9);
      for (const [x, z, r, h, a] of [[-3.55, -.35, .62, .62, .4], [-2.75, .25, .36, .6, 1.9], [3.75, -.2, .55, .66, 2.6]]) { const o = add(sg, big); o.position.set(x, ground(x, z) + r * h * .55, z); o.scale.set(r * 1.15, r * h, r * .9); o.rotation.set(0, a, .08); rocks.push([x, o.position.y, z, r * .95]); } }
    /* 水草。細い葉の集まりを1株ずつ */
    const needle = (len, w, az, tilt, y, up = 0) => { const q = blade(1, w, t => [0, 0, 0, 1 - t * .7]); q.p = []; const ca = Math.cos(az), sa = Math.sin(az); for (let i = 0; i <= 1; i++) for (let j = 0; j < 3; j++) { const r = i * len * Math.cos(tilt), o = (j - 1) * w * (1 - i * .7); q.p.push(ca * r - sa * o, y + i * len * Math.sin(tilt) + up * i, sa * r + ca * o); } q.h = q.h.map(() => clamp(y, 0, 1)); return q; };
    { // マツモ。輪に付く細い葉。先へ行くほど節がつまり、筆の穂のようになる
      const leafy = { p: [-.016, 0, 0, .016, 0, 0, 0, .46, -.04, -.11, 1, .10, .13, .93, .02], h: [0, 0, 0, 0, 0], v: [0, 0, 1, 0, .5, .5, 0, 1, 1, 1], idx: [0, 1, 2, 0, 2, 3, 1, 4, 2] };   // 二またに裂ける糸の葉
      const form = q => sprout(34, .0065, q, (i, t) => { const top = t > .90 ? (1 - t) / .10 : 1, s = .118 * (.45 + .55 * top) * rnd(.70, 1.22) * (t < .25 ? .55 + 1.8 * t : 1), dr = rnd(-.05, .38); return Array.from({ length: 8 }, (_, j) => j).filter(() => rnd() > (t < .3 ? .38 : .10)).map(j => aim(leafy, j * .785 + i * .41 + rnd(-.28, .28), dr + (1 - top) * .85 + rnd(-.25, .25), s * rnd(.75, 1.25))); });
      const G = [form(.2), form(2.7), form(5.1)], L = [[], [], []], c = tone('#2c4f1f', '#71893e'); for (const [cx, cz, n, h, sp] of [[-4.9, -1.2, 20, 3.0, .8], [-3.4, -1.65, 13, 2.5, .65], [4.9, -1.3, 19, 3.1, .75]]) for (let i = 0; i < N(n); i++) { const x = cx + rnd(-1, 1) * sp, z = clamp(cz + rnd(-.5, .5), -2.0, 1.5); L[i % 3].push({ x, y: ground(x, z) - .05, z, s: h * rnd(.32, 1.10), w: rnd(1.4, 2.3), ry: rnd(6), rz: rnd(-.22, .22), rx: rnd(-.10, .10), c: c() }); }
      const m = leafMat('matsumo', 'diffuseColor.rgb*=.62+.5*vH;', .30); G.forEach((g, i) => many(g, m, L[i], 3, leafDepth)); }
    { // カボンバ。向かい合う葉が、扇のように細かく裂ける
      const strand = (a, l) => ({ a, l }), rays = [-1.15, -.78, -.44, -.14, .14, .44, .78, 1.15].map(a => strand(a, 1 - .16 * a * a));
      const fan = (() => { const g = { p: [], h: [], v: [], idx: [] }; for (const r of rays) { const o = g.p.length / 3, dx = Math.sin(r.a), dy = Math.cos(r.a), w = .019; g.p.push(-dy * w, .16 + dx * w, 0, dy * w, .16 - dx * w, 0, dx * r.l * .55 + dy * w, .16 + dy * r.l * .5, -.05, dx * r.l * .86, .16 + dy * r.l * .84, .05); g.h.push(0, 0, 0, 0); g.v.push(0, 0, 1, 0, 1, .6, .5, 1); g.idx.push(o, o + 1, o + 2, o, o + 2, o + 3); } return g; })();
      const form = q => sprout(21, .0075, q, (i, t) => { const top = t > .78 ? (1 - t) / .22 : 1, s = .165 * (.42 + .58 * top) * rnd(.72, 1.20) * (t < .22 ? .6 + 1.8 * t : 1); return [0, 1].filter(() => rnd() > (t < .3 ? .25 : .05)).map(j => aim(fan, j * PI + i * 1.57 + rnd(-.45, .45), .12 + (1 - top) * .9 + rnd(-.28, .38), s * rnd(.8, 1.2))); });
      const G = [form(.5), form(3.1), form(4.6)], L = [[], [], []], c = tone('#375f24', '#829a48'); for (const [cx, cz, n, h, sp] of [[3.1, -1.6, 17, 2.3, .75], [-1.9, -1.75, 13, 1.9, .6], [5.35, -.2, 10, 1.5, .45], [-5.4, .1, 11, 1.6, .45], [.6, -1.85, 9, 1.5, .6]]) for (let i = 0; i < N(n); i++) { const x = clamp(cx + rnd(-1, 1) * sp, -5.8, 5.8), z = clamp(cz + rnd(-.4, .4), -2.0, 1.5); L[i % 3].push({ x, y: ground(x, z) - .05, z, s: h * rnd(.34, 1.10), w: rnd(1.2, 1.95), ry: rnd(6), rz: rnd(-.22, .22), rx: rnd(-.10, .10), c: c() }); }
      const m = leafMat('cabomba', 'diffuseColor.rgb=mix(diffuseColor.rgb*(.62+.45*vH),vec3(.40,.27,.11),sm(.86,1.,vH)*.35);', .32); G.forEach((g, i) => many(g, m, L[i], 3, leafDepth)); }
    { // 睡蓮の葉と、底からのびる茎。葉の裏は赤むらさき
      const bob = 'wp.y+=sin(uT*.9+wp.x*1.7+wp.z)*.012; wp.x+=uFlow*.10*sin(uT*1.3+wp.z*3.);', p = [0, 0, 0], ix = [], n = 40; for (let r = 1; r <= 4; r++) for (let i = 0; i <= n; i++) { const a = .13 + i / n * (PI * 2 - .26), q = r / 4 * (1 + .012 * Math.sin(a * 9)); p.push(Math.cos(a) * q, Math.pow(r / 4, 4) * .035 + Math.sin(a * 5) * .008 * r / 4, Math.sin(a) * q); }
      for (let i = 0; i < n; i++) { ix.push(0, i + 2, i + 1); for (let r = 0; r < 3; r++) { const a = 1 + r * (n + 1) + i, b = a + n + 1; ix.push(a, a + 1, b, a + 1, b + 1, b); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
      const m = aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 40, specular: 0x222a20 }), { key: 'pad', vhead: 'varying vec3 vO;\n', shape: 'vO=position;', move: bob, leaf: .25, fhead: 'varying vec3 vO;\n', color: 'float r=length(vO.xz),a=atan(vO.z,vO.x),ve=sm(.93,1.,abs(cos(a*9.)))*sm(1.,.2,r); vec3 un=mix(vec3(.30,.105,.10),vec3(.36,.24,.085),sm(.2,1.,r)); diffuseColor.rgb=mix(gl_FrontFacing?vec3(.13,.30,.055):un,vec3(.42,.42,.17),ve*.45);' });
      const pads = [[-2.05, .55, .56], [-1.15, -.35, .50], [-2.75, -.55, .46], [.55, -1.1, .42], [3.35, .35, .52], [4.25, -.45, .45]]; many(g, m, pads.map(([x, z, s], i) => ({ x, y: SURF - .035, z, s, ry: i * 1.9 + .6 })), 1, Tank.depth({ key: 'pad', move: bob }));
      const P = [], H = [], I = []; for (const [x, z] of pads) { const bx = x * .72 + (x < 0 ? -.6 : 1.1), bz = clamp(z - .7, -1.7, .4), y0 = ground(bx, bz) - .05, o = P.length / 3; for (let i = 0; i <= 22; i++) { const t = i / 22, e = t * t * (3 - 2 * t), r = .017; for (let j = 0; j < 5; j++) { const a = j * 1.2566; P.push(bx + (x - bx) * e + Math.cos(a) * r, y0 + (SURF - .04 - y0) * t, bz + (z - bz) * e + Math.sin(a) * r); H.push(t); } } for (let i = 0; i < 22; i++) for (let j = 0; j < 5; j++) { const a = o + i * 5 + j, b = o + i * 5 + (j + 1) % 5; I.push(a, b, a + 5, b, b + 5, a + 5); } }
      const s = new THREE.BufferGeometry(); s.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); s.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1)); s.setIndex(I); s.computeVertexNormals(); add(s, aqua(new THREE.MeshPhongMaterial({ color: lin('#7d6a3a'), shininess: 30 }), { key: 'kuki', vhead: 'attribute float aH;\n', move: 'wp.x+=sin(aH*3.1416)*(sin(uT*.7+aH*2.+wp.z*2.)*.05+uFlow*.28); wp.z+=sin(aH*3.1416)*cos(uT*.6+aH*2.)*.03;' }), 2); }
    { // ホテイアオイ。水面に浮く丸い浮き袋と、水中にたれる房のような根
      const root = [blade(9, .009, t => [Math.sin(t * 5) * .02, t, Math.cos(t * 4) * .02, 1 - t * .6])]; for (let i = 1; i < 20; i++) for (let j = 0; j < 4; j++) root.push(needle(.062 * (1.15 - i / 20), .0035, j * 1.57 + i, .5, i / 20)); const rl = [], bl = [], ll = [], c = tone('#3a2b3f', '#6d5a58'), lc = tone('#3a6b2a', '#719a48');
      for (const [x, z, s] of [[-4.55, .35, 1], [-3.75, .95, .85], [1.75, .75, .95], [5.0, .55, 1]]) { for (let i = 0; i < 18; i++) rl.push({ x: x + rnd(-.13, .13) * s, y: SURF - .02, z: z + rnd(-.13, .13) * s, s: s * rnd(.55, 1.12), w: rnd(1, 1.4), rx: PI + rnd(-.2, .2), rz: rnd(-.2, .2), ry: rnd(6), c: c() }); for (let i = 0; i < 6; i++) { const a = i * 1.05 + x, r = .17 * s; bl.push({ x: x + Math.cos(a) * r, y: SURF + .045, z: z + Math.sin(a) * r, s: .17 * s, w: .085 * s, ry: -a, rz: -.42 }); ll.push({ x: x + Math.cos(a) * r * 1.35, y: SURF + .13 * s, z: z + Math.sin(a) * r * 1.35, s: .50 * s, w: .9 * s, ry: PI / 2 - a, c: lc() }); } }
      many(join(root), leafMat('hroot', 'diffuseColor.rgb*=1.15-.5*vH;', .30), rl, 3, leafDepth); many(new THREE.SphereGeometry(1, 14, 10), aqua(new THREE.MeshPhongMaterial({ color: lin('#8fbb58'), shininess: 40, specular: 0x2a3322 }), { key: 'uki', leaf: .2 }), bl, 1);
      many(join([frond(9, 6, .15, t => [0, t * .85, t * t * .35, t < .15 ? .18 : Math.sin(PI * Math.pow((t - .15) / .85, .62)) + .05], .06, .3, 1.4)]), leafMat('hleaf', netted, .30, 55), ll, 1); }
    k.walls(); { const b = flat(new THREE.PlaneGeometry(26, 7), VS, SHOJI + OUT); b.position.set(0, 3.4, -Z + .02); b.renderOrder = 5; }
    k.surface({ day: ['vec3(.40,.60,.48)', 'vec3(1.0,1.08,.92)'], night: ['vec3(.050,.034,.030)', 'vec3(.55,.30,.13)'] }); k.rim({ glass: '#a8c4b4', bar: '#7b5636', stand: '#3b271b', lamp: false }); k.rays({ n: 7, gain: .10, day: 'vec3(1.,.97,.80)', night: 'vec3(1.,.55,.22)' }); k.motes(130, .10);
    const light = k.sun({ pos: [-2.2, 9, 3.6], day: '#fff3da', night: '#ffb066', skyDay: '#eef4e2', skyNight: '#6a4a38', groundDay: '#8f8a6a', groundNight: '#2a1a14', power: [.85, 2.05], fill: [.42, .72] });
    const S = api.sound, chime = () => { if (!S.ok) return; const ac = S.ac, t = ac.currentTime, hz = 2300 + rnd(-90, 90); for (const [m, g, d] of [[1, .016, 1.9], [1.52, .007, 1.1], [2.71, .006, .6]]) for (const at of [0, .16 + rnd(.1)]) { const o = ac.createOscillator(), v = ac.createGain(); o.frequency.value = hz * m; v.gain.setValueAtTime(0, t + at); v.gain.linearRampToValueAtTime(g * (at ? .5 : 1), t + at + .004); v.gain.exponentialRampToValueAtTime(1e-5, t + at + d); o.connect(v); v.connect(S.bus); v.connect(S.wet); o.start(t + at); o.stop(t + at + d + .05); } };
    return {
      light,
      step(dt) { const c = st.call, p = st.party; c.t -= dt; c.age += dt; p.t -= dt; p.age += dt; st.mash = Math.max(0, st.mash - dt * .55); for (const q of api.crumbs) if (q.on && q.t <= .1 && !q.tab && q.hold < 3.3) q.hold += rnd(3.4, 9); if ((st.bell -= dt) < 0) { st.bell = rnd(9, 26); chime(); } },
      feed(x) { Object.assign(st.party, { x: clamp(x, -4.8, 4.8), t: 11, age: 0 }); st.call.t = 0; return false; },
      touch(x, y, z) { st.mash += 1; if (st.mash > 2.6) { st.call.t = 0; return; } Object.assign(st.call, { x: clamp(x, -5.2, 5.2), y: clamp(y, .9, SURF - .5), z: z + .35, t: 6.5, age: 0 }); api.puff(x, y, z, 2); api.blip(640, .025); return false; },
      event() { Object.assign(st.party, { x: api.pan, t: 5, age: 0 }); }
    };
  }
  Tanks.add({
    key: 'goldfish', poke: true, name: '金魚の水槽', sub: '障子の明かりと、ゆれる尾びれ', hint: '水の中を押すと、金魚が指に寄ってきます。何度も続けて押すと逃げます。', W: 12, D, SURF, ground, build, kinds,
    water: { night: [.040, .030, .032], low: [.105, .270, .215], high: [.40, .72, .56] }, back: { low: [.11, .28, .22], high: [.48, .80, .60], glow: [.16, .14, .07], nightLow: [.030, .022, .024], nightHigh: [.16, .085, .045] },
    fog: { far: .30, side: .5, net: .55 }, exposure: .90, bloom: .28, tools: { feed: '餌をやる', flow: '水流', night: '夜' }
  });
})();
