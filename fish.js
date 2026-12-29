/* 生きものの形と模様。長さの単位は 1 = 10cm。
   形は頭が +x、背が +y。体長を 1 として作り、泳がせるときに実際の長さへ伸ばす。
   頂点ごとの aK = (頭からの位置 0〜1, 背+1〜腹-1（ひれは付け根0〜先1）, 部位, ひれの幅方向 0〜1) を使い、模様は着色器の式で描く。 */
const Fish = (() => {
  'use strict';
  const BODY = 0, TAIL = 1, FIN = 2, PEC = 3, EYE = 4, LEG = 5;

  /* ── 形を作る部品 ── */
  function Builder() {
    const pos = [], key = [], idx = [];
    const vert = (x, y, z, a, b, c, d) => { pos.push(x, y, z); key.push(a, b, c, d); return pos.length / 3 - 1; };
    const quad = (a, b, c, d) => idx.push(a, b, d, b, c, d);
    // 等間隔に並べた値を、なめらかにつないで読む
    const curve = (v, t) => {
      const n = v.length - 1, f = Math.min(n - 1e-6, Math.max(0, t * n)), i = f | 0, k = f - i;
      const p0 = v[Math.max(0, i - 1)], p1 = v[i], p2 = v[i + 1], p3 = v[Math.min(n, i + 2)];
      return Math.max(0, p1 + .5 * k * (p2 - p0 + k * (2 * p0 - 5 * p1 + 4 * p2 - p3 + k * (3 * (p1 - p2) + p3 - p0))));
    };
    return {
      curve,
      /* 胴。top・bot・wid は頭から尾の付け根までの、背の高さ・腹の深さ・厚み */
      body(top, bot, wid, tailX, nu = 22, ns = 14, bow = () => 0) {
        const rows = [];
        for (let i = 0; i <= nu; i++) {
          const u = Math.pow(i / nu, 1.7), x = .5 - u * (.5 - tailX), k = u * (top.length - 1), nose = v => k < 1 ? v[0] + (v[1] - v[0]) * Math.pow(k, .5) : curve(v, u), t = nose(top), b = nose(bot), w = nose(wid), row = [];   // 鼻先は丸く
          for (let j = 0; j <= ns; j++) { const a = j / ns * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); row.push(vert(x, (s > 0 ? t : b) * s + bow(u), w * Math.sign(c) * Math.pow(Math.abs(c), .85), u, s, BODY, 0)); }
          rows.push(row);
        }
        for (const [k, dx, u] of [[.72, .012, 1.0], [.02, .026, 1.0]]) { const row = [], y = bow(1); for (let j = 0; j <= ns; j++) { const a = j / ns * Math.PI * 2, s = Math.sin(a), c = Math.cos(a); row.push(vert(tailX - dx, (s > 0 ? curve(top, 1) : curve(bot, 1)) * s * k + y, curve(wid, 1) * c * k * .6, u, s, BODY, 0)); } rows.push(row); } nu += 2;
        for (let i = 0; i < nu; i++) for (let j = 0; j < ns; j++) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
      },
      /* ひれ。付け根 a→b、先 d→c の布。bulge は先のふくらみ */
      fin(part, a, b, c, d, bulge = 0, n = 8, m = 5) {
        const rows = [], L = (p, q, t) => p.map((v, i) => v + (q[i] - v) * t);
        for (let i = 0; i <= n; i++) {
          const s = i / n, base = L(a, b, s), tip = L(d, c, s), k = 4 * s * (1 - s) * bulge - (part === FIN ? .20 * Math.pow(Math.abs(2 * s - 1), 5) : 0), row = [];   // 背びれなどは角を丸く
          for (let j = 0; j <= m; j++) { const t = j / m, p = L(base, tip, t * (1 + k)); row.push(vert(p[0], p[1], p[2], .5 - p[0], t, part, s)); }
          rows.push(row);
        }
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
      },
      eyes(x, y, z, r) {
        for (const side of [-1, 1]) {
          const rows = [];
          for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI * .55, row = []; for (let j = 0; j <= 10; j++) { const b = j / 10 * Math.PI * 2; row.push(vert(x + Math.sin(a) * Math.cos(b) * r, y + Math.sin(a) * Math.sin(b) * r, side * (z + Math.cos(a) * r * .36), 0, Math.cos(a), EYE, 0)); } rows.push(row); }
          for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) quad(rows[i][j], rows[i][j + 1], rows[i + 1][j + 1], rows[i + 1][j]);
        }
      },
      /* 細い足・ひげ。点を順につなぐ先細りの三角柱 */
      hair(part, pts, r) {
        let prev = null; pts.forEach((p, i) => {
          const t = i / (pts.length - 1), w = r * (1 - t * .8), row = [0, 1, 2].map(k => vert(p[0], p[1] + Math.sin(k * 2.09) * w, p[2] + Math.cos(k * 2.09) * w, .5 - p[0], t, part, k / 3));
          if (prev) for (let k = 0; k < 3; k++) quad(prev[k], prev[(k + 1) % 3], row[(k + 1) % 3], row[k]); prev = row;
        });
      },
      done() {
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(key, 4)); g.setIndex(idx); g.computeVertexNormals(); return g;
      }
    };
  }

  /* 二またの尾びれ */
  const fork = (b, x, h, len, spread, notch) => { b.fin(TAIL, [x + .02, 0, 0], [x + .01, h, 0], [x - len, spread, 0], [x - notch, .004, 0], .05); b.fin(TAIL, [x + .02, 0, 0], [x + .01, -h, 0], [x - len, -spread, 0], [x - notch, -.004, 0], .05); };
  const pair = (b, a, c, d, e, n) => { for (const s of [-1, 1]) b.fin(PEC, ...[a, c, d, e].map(p => [p[0], p[1], p[2] * s]), .1, 4, 4); };

  const shape = {
    neon() {
      const b = Builder(); b.body([.016, .062, .087, .099, .1, .09, .07, .048, .034], [.014, .056, .086, .105, .106, .088, .062, .044, .034], [.010, .040, .051, .054, .052, .045, .033, .021, .011], -.3);
      fork(b, -.3, .034, .2, .13, .09); b.fin(FIN, [.06, .095, 0], [-.05, .09, 0], [-.1, .17, 0], [.0, .2, 0]); b.fin(FIN, [-.19, .056, 0], [-.22, .05, 0], [-.255, .085, 0], [-.23, .09, 0], 0, 2, 2);
      b.fin(FIN, [-.02, -.1, 0], [-.21, -.055, 0], [-.23, -.09, 0], [-.07, -.185, 0]); pair(b, [.2, -.04, .045], [.2, -.065, .04], [.09, -.11, .085], [.1, -.05, .1]); pair(b, [.07, -.1, .02], [.03, -.105, .02], [-.03, -.165, .035], [.02, -.17, .035]);
      b.eyes(.392, .016, .034, .034); return b.done();
    },
    rasbora() {
      const b = Builder(); b.body([.016, .076, .121, .151, .16, .14, .1, .06, .038], [.014, .070, .114, .145, .152, .128, .086, .052, .036], [.004, .036, .052, .058, .056, .046, .033, .021, .011], -.28);
      fork(b, -.28, .036, .22, .16, .1); b.fin(FIN, [.05, .155, 0], [-.07, .13, 0], [-.13, .2, 0], [-.02, .28, 0]); b.fin(FIN, [-.05, -.14, 0], [-.19, -.068, 0], [-.2, -.12, 0], [-.11, -.23, 0]);
      pair(b, [.2, -.04, .05], [.2, -.07, .045], [.08, -.12, .1], [.1, -.05, .11]); pair(b, [.09, -.14, .02], [.05, -.145, .02], [-.02, -.21, .04], [.03, -.22, .04]); b.eyes(.392, .024, .036, .036); return b.done();
    },
    guppy() {
      const b = Builder(); b.body([.012, .04, .056, .066, .066, .058, .05, .044, .042], [.006, .044, .07, .076, .064, .05, .044, .042, .04], [.01, .036, .046, .046, .038, .028, .02, .015, .01], -.06);
      b.fin(TAIL, [-.05, -.04, 0], [-.05, .042, 0], [-.44, .21, 0], [-.44, -.21, 0], .13, 12, 8); b.fin(FIN, [.12, .062, 0], [.06, .056, 0], [-.13, .13, 0], [.02, .19, 0], .1); b.fin(FIN, [.13, -.07, 0], [.1, -.066, 0], [.0, -.11, 0], [.03, -.115, 0], 0, 2, 3);
      pair(b, [.27, -.02, .042], [.27, -.045, .04], [.17, -.075, .09], [.18, -.02, .1]); b.eyes(.408, .014, .034, .031); return b.done();
    },
    gourami() {
      const b = Builder(); b.body([.014, .066, .108, .145, .162, .155, .13, .092, .06], [.013, .070, .118, .15, .16, .15, .122, .085, .056], [.006, .036, .05, .056, .054, .046, .034, .022, .012], -.3);
      fork(b, -.3, .056, .2, .13, .15); b.fin(FIN, [.02, .155, 0], [-.13, .14, 0], [-.27, .23, 0], [-.07, .26, 0], .06); b.fin(FIN, [.13, -.155, 0], [-.27, -.066, 0], [-.31, -.13, 0], [-.02, -.23, 0], .16, 12, 5);
      pair(b, [.2, -.03, .052], [.2, -.06, .05], [.03, -.11, .12], [.04, -.02, .13]);
      for (const s of [-1, 1]) b.hair(PEC, [[.16, -.14, .02 * s], [.12, -.23, .05 * s], [.05, -.32, .07 * s], [-.06, -.39, .08 * s], [-.18, -.43, .08 * s]], .006);
      b.eyes(.398, .022, .035, .030); return b.done();
    },
    cory() {
      const b = Builder(); b.body([.02, .09, .15, .178, .172, .142, .108, .078, .056], [.03, .075, .084, .086, .084, .075, .062, .052, .046], [.022, .07, .092, .098, .092, .074, .052, .03, .014], -.28, 22, 16);
      fork(b, -.28, .052, .22, .16, .13); b.fin(FIN, [.14, .172, 0], [.0, .155, 0], [-.07, .25, 0], [.07, .33, 0], .05); b.fin(FIN, [-.17, .085, 0], [-.21, .075, 0], [-.24, .115, 0], [-.215, .135, 0], 0, 2, 2); b.fin(FIN, [-.13, -.068, 0], [-.19, -.06, 0], [-.23, -.12, 0], [-.18, -.135, 0], 0, 3, 3);
      pair(b, [.25, -.05, .08], [.2, -.06, .085], [.08, -.09, .19], [.17, -.075, .22]); pair(b, [.02, -.08, .04], [-.03, -.08, .04], [-.1, -.1, .11], [-.03, -.1, .13]);
      for (const s of [-1, 1]) { b.hair(PEC, [[.48, -.02, .02 * s], [.51, -.055, .035 * s], [.515, -.095, .045 * s]], .007); b.hair(PEC, [[.47, -.035, .012 * s], [.485, -.075, .02 * s], [.48, -.1, .024 * s]], .006); }
      b.eyes(.345, .07, .064, .031); return b.done();
    },
    oto() {
      const b = Builder(); b.body([.03, .066, .086, .092, .084, .068, .052, .04, .032], [.03, .05, .055, .055, .052, .046, .04, .034, .03], [.034, .066, .078, .076, .066, .05, .034, .02, .012], -.3);
      fork(b, -.3, .03, .19, .1, .13); b.fin(FIN, [.12, .09, 0], [.03, .08, 0], [-.05, .16, 0], [.05, .22, 0]); pair(b, [.24, -.035, .065], [.2, -.04, .066], [.06, -.045, .2], [.15, -.04, .21]); pair(b, [.08, -.045, .04], [.03, -.045, .04], [-.05, -.05, .13], [.02, -.05, .14]); b.eyes(.36, .035, .058, .024); return b.done();
    },
    shrimp() {
      const b = Builder(), bow = u => u < .34 ? 0 : .030 * Math.sin(Math.min(1, (u - .34) / .4) * Math.PI) - .17 * Math.pow((u - .34) / .66, 2.4);
      b.body([.008, .044, .068, .080, .082, .078, .066, .048, .026], [.006, .046, .066, .066, .048, .042, .036, .028, .016], [.005, .030, .046, .050, .048, .043, .035, .025, .015], -.4, 34, 12, bow);
      b.fin(TAIL, [-.38, -.145, -.012], [-.38, -.145, .012], [-.5, -.185, .07], [-.5, -.185, -.07], .12, 5, 3); b.fin(FIN, [.47, .012, 0], [.36, .045, 0], [.44, .05, 0], [.56, .035, 0], 0, 3, 2);
      for (const s of [-1, 1]) {
        for (let i = 0; i < 5; i++) { const x = .3 - i * .065; b.hair(LEG, [[x, -.04, .03 * s], [x + .05 - i * .02, -.06, .1 * s], [x + .07 - i * .035, -.155, .13 * s]], .010); }
        for (let i = 0; i < 4; i++) { const x = -.06 - i * .075, y = bow((.5 - x) / .9); b.fin(LEG, [x, y - .035, .02 * s], [x - .03, y - .035, .02 * s], [x - .04, y - .085, .03 * s], [x - .01, y - .085, .03 * s], 0, 2, 2); }
        b.hair(PEC, [[.47, .01, .014 * s], [.6, .07, .06 * s], [.72, .08, .16 * s], [.82, .03, .28 * s], [.86, -.03, .36 * s]], .0075); b.hair(PEC, [[.47, .015, .01 * s], [.56, .08, .03 * s], [.63, .13, .07 * s]], .006);
      }
      b.eyes(.43, .03, .034, .017); return b.done();
    }
  };

  /* ── 模様 ── u=頭から v=背腹 part=部位 w=ひれの幅方向 seed=個体差。col と、光り方 sheen・自分から光る glow・透け alpha を決める */
  const HEAD = `
    float bodyv=step(part,.5); vec3 col=vec3(.5),glow=vec3(0.); float alpha=1.,sheen=.5;
    // ひれの筋。先で二またに分かれる
    float rw=fwidth(w*RAYN), rf=sm(1.1,.45,rw), r1=abs(fract(w*RAYN)-.5)*2., r2=abs(fract(w*RAYN*2.+.5)-.5)*2., rib=mix(.35,mix(sm(.62,.95,r1),max(sm(.62,.95,r1)*.7,sm(.55,.95,r2)),sm(.35,.6,v)),rf); float ray=.34+.95*rib; vec3 clear=vec3(.66,.74,.70);
    // うろこ。尾の側へ丸く重なる。遠くて細かすぎるときは消す
    vec2 sq=vec2(u*SCN,asin(clamp(v,-1.,1.))*SCM); float sr=floor(sq.y), sy=fract(sq.y)-.5, sp=sq.x+.5*mod(sr,2.)+2.*sy*sy, se=fract(sp), sf=bodyv*sm(.55,.22,fwidth(sq.x))*sm(GILL,GILL+.05,u)*SCK;
    float rim=sm(.70,.97,se), sh=fract(sin(dot(vec2(floor(sp),sr),vec2(12.99,78.23)))*43758.55);`;
  const skin = {
    neon: `
      col=mix(vec3(.40,.43,.36),vec3(.075,.095,.050),sm(.30,.75,v)); col=mix(col,vec3(.62,.66,.63),sm(-.35,-.85,v)*.8);
      float edge=.5-.30*sm(.55,.95,u); float blue=sm(.0,.08,v)*sm(edge+.06,edge-.06,v)*sm(.93,.80,u)*sm(.02,.08,u);
      float red=sm(.42,.52,u)*sm(.05,-.03,v)*sm(-.80,-.62,v);
      col=mix(col,vec3(.86,.03,.03),red); col=mix(col,vec3(.02,.52,.86),blue); glow=vec3(.0,.42,.62)*blue*.55+vec3(.40,.0,.0)*red*.28; sheen=.5+blue*1.2;
      if(part>.5){ col=clear; alpha=.26*ray; if(part<1.5){ col=mix(col,vec3(.8,.1,.08),sm(.35,.0,v)*.8); alpha=mix(alpha,.6,sm(.3,.0,v)); } }`,
    rasbora: `
      col=mix(vec3(.76,.205,.055),vec3(.33,.105,.035),sm(.25,.95,v)); col=mix(col,vec3(.76,.56,.44),sm(-.25,-.95,v)); col=mix(col,vec3(.66,.40,.26),sm(.40,.22,u)*.55); col=mix(col,vec3(.56,.34,.19),sm(.22,.08,u)*.6);
      float t=clamp((u-.50)/.50,0.,1.); float wedge=sm(.485,.505,u+v*.05)*sm(.05,-.05,abs(v+.06*(1.-t))-mix(.80,.24,pow(max(t,.0001),.8)));
      col=mix(col,vec3(.018,.022,.035),wedge); sheen=.55+wedge*.5; glow=vec3(.0,.02,.06)*wedge+vec3(.05,.012,.0)*(1.-wedge);
      if(part>.5){ col=mix(vec3(.92,.34,.14),vec3(.95,.66,.42),v); alpha=mix(.72,.30,v)*ray; if(part>2.5){col=clear;alpha=.24*ray;} }`,
    guppy: `
      vec3 a=seed<.34?vec3(.93,.16,.05):seed<.67?vec3(.06,.26,.88):vec3(.98,.68,.08), c2=seed<.34?vec3(1.,.55,.10):seed<.67?vec3(.12,.78,.86):vec3(.12,.10,.08);
      col=mix(vec3(.44,.46,.36),vec3(.20,.23,.15),sm(.2,.9,v)); col=mix(col,vec3(.62,.62,.56),sm(-.3,-.9,v)); col=mix(col,a,sm(.50,.95,u)*.85);
      float spot=sm(.09,.05,length(vec2(u-.52,(v-.10)*.22))); col=mix(col,vec3(.95,.38,.06),spot); col=mix(col,vec3(.02,.03,.04),sm(.05,.03,length(vec2(u-.66,(v+.18)*.2))));
      float ir=sm(.25,.0,abs(v-.25))*sm(.25,.4,u); col=mix(col,vec3(.10,.70,.72),ir*.5); sheen=1.; glow=a*sm(.6,1.,u)*.10;
      if(part>.5){ float rr=.80+.20*sin(w*70.); vec2 q=vec2(w*15.,v*8.); float leo=sm(.10,.32,sin(q.x+sin(q.y*1.7)*1.3)*sin(q.y+sin(q.x*1.1)*1.2)); col=mix(a,c2,leo*(seed<.67?.65:.92))*rr; alpha=.93-.28*v; glow=col*.14; sheen=.5; if(part>2.5){col=clear;alpha=.22*ray;glow=vec3(0.);} }`,
    gourami: `
      col=mix(vec3(.30,.205,.130),vec3(.165,.110,.070),sm(.2,.9,v)); col=mix(col,vec3(.42,.32,.245),sm(-.2,-.9,v)*.7);
      float pearl=sm(.30,.13,length(vec2(se-.42,sy*.9)))*sm(.12,.26,u)*(.65+.35*sh);
      float line=sm(.10,.05,abs(v-.02+.03*sin(u*34.)))*sm(1.01,.94,u); line=max(line,sm(.05,.035,length(vec2(u-.97,v*.06)))); col=mix(col,vec3(.05,.035,.03),line*.92);
      col=mix(col,vec3(.70,.72,.70),pearl*(1.-line)*.85); float male=step(.5,seed); col=mix(col,vec3(.93,.30,.05),male*sm(.56,.30,u)*sm(.0,-.4,v)*.92); sheen=.9; glow=vec3(.05)*pearl;
      if(part>.5){ vec2 r=vec2(w*11.,v*4.); r.x+=.5*mod(floor(r.y),2.); float d=sm(.36,.2,length(fract(r)-.5)); col=mix(vec3(.36,.235,.140),vec3(.76,.74,.66),d*.8); if(part>1.5&&part<2.5)col=mix(col,vec3(.90,.42,.16),male*.35); alpha=mix(.95,.60,v)*ray; if(part>2.5){col=mix(vec3(.50,.42,.32),vec3(.90,.36,.08),male*.8);alpha=.42*ray;} }`,
    cory: `
      col=mix(vec3(.72,.46,.32),vec3(.54,.33,.21),sm(.1,.9,v)); col=mix(col,vec3(.80,.64,.53),sm(-.2,-.9,v)); float g=sm(.35,.0,abs(v-.15))*sm(.22,.4,u)*sm(.95,.7,u); col=mix(col,vec3(.42,.62,.46),g*.42);
      float pl=fract(u*24.+abs(v-.1)*1.6), pz=sm(.30,.36,u)*sm(.30,.12,fwidth(u*24.)); float pe=sm(.80,.98,pl); col*=1.-.34*pe*pz; bumpH=pl*(1.-pe)*pz*.006*LEN; col*=1.-.25*sm(.05,.0,abs(v-.1))*pz; float mask=sm(.115,.075,length(vec2((u-.195)*.9,(v-.40)*.13))+.012*sin(v*9.)); mask=max(mask,sm(.058,.040,abs(u-.195))*step(-.55,v)*step(v,.95)); float band=sm(.83,.87,u)*sm(1.03,.985,u);
      col=mix(col,vec3(.03,.028,.03),max(mask,band)*.96); sheen=.9;
      if(part>.5){ col=vec3(.86,.78,.70); alpha=.46*ray; if(part>1.5&&part<2.5&&u<.6){col=vec3(.035,.032,.035);alpha=mix(.98,.45,sm(.55,1.,v));} if(part>2.5){col=vec3(.90,.74,.62);alpha=.66;} }`,
    oto: `
      col=mix(vec3(.28,.235,.130),vec3(.145,.120,.070),sm(.2,.9,v)); float mo=sin(u*61.+sin(v*9.)*2.)*sin(v*8.+u*23.); col*=.88+.22*mo; col=mix(col,vec3(.36,.31,.18),sm(.35,.8,mo)*.35); col=mix(col,vec3(.62,.58,.45),sm(-.15,-.45,v)); col=mix(col,vec3(.07,.055,.04),sm(.22,.12,abs(v-.02))*.92); sheen=.3;
      if(part>.5){ col=vec3(.66,.62,.48); alpha=.5*ray; if(part<1.5)col=mix(col,vec3(.08,.06,.04),sm(.5,.0,v)); }`,
    shrimp: `
      col=mix(vec3(.34,.30,.20),vec3(.21,.195,.115),v*.5+.5); float back=sm(.93,.99,v); col=mix(col,vec3(.72,.66,.50),back*.6);
      float seg=fract(u*11.); float dots=0.; for(int i=0;i<2;i++){float yy=i==0?.12:-.32; dots=max(dots,sm(.34,.20,length(vec2(fract(u*24.+float(i)*.5)-.5,(v-yy)*2.2))));} col=mix(col,vec3(.42,.13,.09),dots*.85); float ab=sm(.36,.40,u); col*=1.-.45*ab*sm(.80,.98,seg); bumpH=ab*seg*(1.-sm(.85,1.,seg))*.010*LEN; col*=1.-.4*sm(.014,.0,abs(u-.365+.05*v*v)); col=mix(col,vec3(.20,.13,.06),sm(.55,.0,length(vec2((u-.24)*7.,(v-.25)*1.1)))*.55); alpha=.62+.34*max(dots,back)+.1*sm(.4,.2,u); sheen=1.0;
      if(part>.5){ col=mix(vec3(.40,.25,.14),vec3(.60,.42,.26),v); alpha=.85; if(part<1.5){col=mix(vec3(.55,.5,.4),vec3(.16,.32,.5),sm(.3,.1,abs(v-.7))*.6);alpha=.8;} }`
  };
  /* 仕上げ。うろこの縁とふくらみ・えらぶた・口・ひれの縁・目。bumpH は表面の凹凸、irid は鏡のような照り返しの強さ */
  const EYES = `
    if(part<.5){
      float mt=fv(vec2(u*9.+seed*31.,v*2.6))*.6+fv(vec2(u*27.,v*7.+seed*17.))*.4, gr=fv(vec2(u*150.,v*34.)), nr=sm(.5,.15,fwidth(u*150.)*.5);   // 皮ふのむらと、細かな色素の粒
      col*=.80+.40*mt; col=mix(col,vec3(dot(col,vec3(.35,.5,.15))),.16*sm(.35,.75,mt)); col*=1.-.30*sm(.62,.80,gr)*nr*sm(-.5,.6,v);
      col*=1.+sf*(.26*sm(.25,.66,se)*(1.-rim)-.10); col*=1.-.42*rim*sf; col*=1.+(sh-.5)*.26*sf; float ll=GON*sm(GILL,GILL+.06,u)*sm(.98,.9,u); col*=1.-.30*ll*sm(.055,.02,abs(v-.06-.10*sm(.5,.2,u)))*sm(.30,.12,abs(se-.5))*sm(.0,.4,sf);   // 側線
      col*=mix(.66,1.,sm(-1.,-.40,v))*mix(1.,.60,sm(.22,.92,v)); col*=mix(vec3(.80,.84,.86),vec3(1.10),sm(.62,.10,abs(v-.02)));   // 背は暗く腹は影、横腹は明るい
      col*=1.-.22*sm(.5,.9,fv(vec2(u*5.+3.,v*1.7+seed*9.)))*sm(.2,.9,v); glow*=1.+(sh-.5)*.35*sf-rim*.4*sf; bumpH+=se*(1.-rim)*sf*.0026*LEN; irid=sheen*(.42+.30*sh*sf)*sm(-1.,.1,v)+sheen*.42*sm(.42,.05,abs(v-.14))*(.6+.6*mt);
      float gd=u-(GILL-.050*v*v), plate=sm(.004,-.02,gd)*sm(.05,.12,u)*GON; col*=1.-(.30*sm(.010,.001,abs(gd))+.30*sm(.045,.0,gd)*step(0.,gd))*sm(.95,.5,abs(v+.1))*GON; col*=1.-.16*plate*sm(.45,.75,fv(vec2(gd*70.,v*5.+2.)));   // えらぶたの後ろは影でぼかす
      bumpH+=.006*LEN*sm(.012,-.012,gd)*GON; col=mix(col,col*1.12+vec3(.035,.04,.035),plate*sm(.45,-.1,v)); irid+=plate*.35;
      col*=1.-.72*GON*sm(.20,.05,abs(v-MOUTH+u*5.))*sm(.050,.034,u); col*=1.+.10*sin(u*90.+sin(v*13.)*2.)*sin(v*21.+u*40.)*sm(.35,.1,fwidth(u*90.)*.25);
    } else if(part<3.5){ float jn=sm(.35,.5,abs(fract(v*17.+rib*.2)-.5))*sm(.45,.2,fwidth(v*17.)), tear=fv(vec2(w*RAYN*1.5+seed*40.,1.5)); col*=(.66+.50*rib)*(1.-.10*jn*rib); col*=.90+.2*fv(vec2(w*9.+seed*20.,v*5.));   // 節のある筋と、薄い膜
      if(part<2.5) alpha*=sm(1.0,.93,v+.07*(1.-rib)+.12*sm(.55,.85,tear)); alpha=min(1.,alpha*(1.+.55*sm(.07,.0,min(w,1.-w)))); irid=.10+.10*rib; if(part>2.5){ col*=.74; alpha*=.82; } }
    if(part>.5&&part<2.5) alpha=mix(max(alpha,.9),alpha,sm(.0,.22,v));
    if(part>3.5&&part<4.5){ float er=sqrt(max(0.,1.-v*v)); vec3 ic=IRIS; ic*=.72+.42*sin(er*26.)*.5+.30*sm(.2,.95,er); col=mix(vec3(.006),ic,sm(.50,.56,er)); col=mix(col,ic*1.5+.10,sm(.05,.0,abs(er-.575))*.7); col*=1.-.85*sm(.80,.95,er); col*=.75+.5*sm(-1.,.6,1.-er*2.*abs(w-.5)); alpha=1.; sheen=3.; irid=.30; bumpH=0.; glow=vec3(0.); }`;
  const IRIS = { neon: 'vec3(.16,.50,.58)', rasbora: 'vec3(.74,.56,.32)', guppy: 'vec3(.70,.66,.46)', gourami: 'vec3(.86,.44,.14)', cory: 'vec3(.20,.16,.11)', oto: 'vec3(.62,.52,.30)', shrimp: 'vec3(.02)' };

  /* 種ごとの決まり。len=絵での長さ（小さい魚は見やすいよう実物の約1.25倍）、lay=泳ぐ高さ、v=ふだんの速さ */
  const KINDS = {
    neon:    { wave: [.10, .05], name: 'ネオンテトラ', note: '約4cm。群れで中ほどの深さを泳ぐ', n: 22, len: .50, lay: [1.2, 2.7], v: .55, spread: [1.25, .42, .75], dot: '#4fd8f5' },
    rasbora: { wave: [.10, .05], name: 'ラスボラ・ヘテロモルファ', note: '約4cm。後ろ半分の黒い三角が目印', n: 12, len: .54, lay: [1.9, 3.2], v: .48, spread: [.95, .40, .65], dot: '#ff9a55' },
    guppy:   { wave: [.07, .10], name: 'グッピー', note: 'オスは尾びれが大きく色とりどり。水面近くが好き', n: 6, len: .62, lay: [2.9, 4.0], v: .42, spread: [2.2, .45, 1.1], low: 1.9, dot: '#ffd34f' },
    gourami: { wave: [.07, .06], name: 'パールグラミー', note: '約12cm。真珠のような点々。水面で空気も吸う', n: 2, len: 1.28, lay: [2.0, 3.7], v: .26, spread: [1.3, .45, .6], dot: '#e9d9c0' },
    cory:    { wave: [.10, .05], name: 'コリドラス・パンダ', note: '約5cm。底で砂をつつき、落ちた餌を食べる', n: 6, len: .62, lay: [0, 0], v: .30, spread: [1.3, 0, .7], floor: true, home: [.55, 1.5], dot: '#f2c9ae' },
    oto:     { wave: [.10, .04], name: 'オトシンクルス', note: '約4cm。口でガラスに張り付いてコケを食べる', n: 3, len: .46, lay: [0, 0], v: .5, spread: [0, 0, 0], glass: true, dot: '#a89a6a' },
    shrimp:  { wave: [0, .01], name: 'ヤマトヌマエビ', note: '約3〜5cm。コケや食べ残しを片づける', n: 5, len: .52, lay: [0, 0], v: .12, spread: [0, 0, 0], floor: true, crawl: true, home: [.55, 1.5], dot: '#c98f76' }
  };
  /* 種ごとの細部: うろこの数（体の長さ方向・胴回り）と濃さ、えらぶたの位置（0 は無し）、口の高さ、ひれの筋の数 */
  const PART = { neon: [34, 3.2, .75, .225, -.10, 11], rasbora: [27, 3.6, .9, .235, .0, 11], guppy: [27, 2.6, .85, .225, .35, 9], gourami: [36, 4.6, .55, .25, .15, 15], cory: [24, 1, 0, .275, -.45, 9], oto: [26, 2, .35, .28, -.6, 9], shrimp: [20, 1, 0, 0, 0, 5] };
  const fx = n => n.toFixed(4), skinOf = (k, K = KINDS[k]) => { const [n, m, d, g, mo, r] = K.part || PART[k], T = { SCN: n, SCM: m, SCK: d, GILL: g, GON: g ? 1 : 0, MOUTH: mo, RAYN: r, LEN: K.len }; return (HEAD + (K.skin || skin[k]) + EYES.replace('IRIS', K.iris || IRIS[k] || 'vec3(.5,.45,.3)')).replace(/\b(SCN|SCM|SCK|GILL|GON|MOUTH|RAYN|LEN)\b/g, w => T[w] < 0 ? '(' + fx(T[w]) + ')' : fx(T[w])); };
  /* 表面の凹凸を向きに写す・水面の明かりの照り返し */
  const normal = `{ vec3 p=-vViewPosition,sx=dFdx(p),sy=dFdy(p); float s=max(max(length(sx),length(sy)),1e-3); sx/=s; sy/=s; vec3 r1=cross(sy,normal),r2=cross(normal,sx); float det=dot(sx,r1); vec3 g=sign(det)*(dFdx(bumpH)/s*r1+dFdy(bumpH)/s*r2); float ad=max(abs(det),.01),lim=.55*ad/max(length(g),.001); normal=normalize(ad*normal-g*min(1.,lim)); }`;   // 1画素の大きさで割って桁をそろえる（精度の低い端末で 0 になるのを防ぐ）
  const gloss = `{ vec3 V=normalize(vViewPosition),r=reflect(-V,normal); float fr=pow(1.0001-clamp(dot(normal,V),0.,1.),3.); vec3 sky=mix(vec3(.010,.035,.035),vec3(.52,.74,.68),sm(-.10,.95,r.y))*mix(.12,1.,uDay); reflectedLight.directSpecular+=sky*(irid*(.10+.45*fr)*(.7+.6*ca)+fr*.10);
    vec3 film=.5+.5*cos(6.283*(vec3(.0,.33,.60)+fr*1.6+vK.x*.7)); if(vK.z<.5) reflectedLight.directSpecular+=sky*film*irid*sheenK*.075;   // 皮ふの下の銀の層。見る向きで色がかわる
    if(vK.z>3.5&&vK.z<4.5) reflectedLight.directSpecular+=vec3(1.1,1.15,1.05)*sm(.88,.95,dot(r,normalize(vec3(-.30,.72,.62))))*mix(.35,1.,uDay); }`;   // 目にうつる明かり
  const fhead = 'float bumpH=0.,irid=0.; float fh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float fv(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(fh(i),fh(i+vec2(1.,0.)),f.x),mix(fh(i+vec2(0.,1.)),fh(i+1.),f.x),f.y);}\n';
  const make = (k, K) => K.shape ? K.shape(Builder(), { fork, pair, BODY, TAIL, FIN, PEC, EYE, LEG }) : shape[k]();
  return { KINDS, shape, make, Builder, normal, gloss, fhead, skin: skinOf };
})();
