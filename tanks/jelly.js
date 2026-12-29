/* クラゲの水槽。暗い青の丸い水槽を、窓からのぞく（1 = 10cm）。底は作らず、暗がりへ溶かす */
(() => {
  'use strict';
  const W = 12, D = 7, SURF = 6.2, X = W / 2, Z = D / 2, TOP = 5.1, MID = 2.4, TAU = Math.PI * 2;
  /* 拍動。0 で開き、すばやく縮んで、ゆっくり開く。着色器の con() と同じ形にする */
  const s3 = x => { x = x < 0 ? 0 : x > 1 ? 1 : x; return x * x * (3 - 2 * x); }, con = p => p < .26 ? s3(p / .26) : 1 - s3((p - .26) / .62);

  /* ── 形 ── position = (付け根からの位置 0〜1, 角度, 幅方向 -1〜1)、aB = (部位, 乱数, 長さ, 太さ)
     部位: 0 傘の外側・1 傘の内側・2.x 触手（.x は生える所。.9 が傘の縁）・3.x ひらひらした口腕 */
  function mold(rnd, o) {
    const p = [], b = [], idx = []; const v = (s, a, w, ...k) => { p.push(s, a, w); b.push(...k); return p.length / 3 - 1; };
    const sheet = (n, m, f) => { const o0 = p.length / 3; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) f(i / n, j / m); for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o0 + i * (m + 1) + j, c = a + m + 1; idx.push(a, a + 1, c, a + 1, c + 1, c); } };
    for (const a of o.arms || []) for (let i = 0; i < a.n; i++) { const r = rnd(), l = a.len * rnd(.82, 1.08); sheet(a.seg, 8, (s, w) => v(s, (i + .5) / a.n * TAU, w * 2 - 1, 3 + a.root * .9, r, l, a.w)); }
    for (const a of o.hair || []) for (let i = 0; i < a.n; i++) { const r = rnd(), l = a.len * rnd(a.vary || .6, 1), t = (i + rnd(-.3, .3)) / a.n * TAU; sheet(a.seg, 1, (s, w) => v(s, t, w * 2 - 1, 2 + a.root * .9, r, l, a.w)); }
    for (const k of [1, 0]) sheet(20, 56, (s, a) => v(s, a * TAU, 0, k, 0, 0, 0));
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(b, 4)); g.setIndex(idx); return g;
  }

  const VERT = `uniform float uScale; attribute vec4 aB,iS,iX; attribute vec3 iA,iB,iC; varying vec4 vQ,vI; varying vec3 vN,vW; varying float vR;
    float con(float p){ return p<.26?sm(0.,.26,p):1.-sm(.26,.88,p); }
    vec3 bell(float s,float th,float k,float late){ float c=con(iS.x-s*.10-late)*iS.y, A=mix(A0,A1,c), h=mix(H0,H1,c), m=A>1.5708?1.:sin(A);
      float r=mix(1.,W1,c)*sin(s*A)/m, y=h*(cos(s*A)-cos(A))/(1.-cos(A)), s4=s*s*s*s; r*=1.-LD*pow(abs(cos(th*LN*.5))+1e-4,8.)*s4; r*=1.+.022*sin(th*2.+iS.z*40.)*s;
      y+=(.030*sin(th*3.+uT*.8+iS.z*30.)+.012*sin(th*LN+iS.z*9.))*s4; y-=k*THK*(1.-s4); r*=1.-k*.035; return vec3(r*cos(th),y,r*sin(th)); }
    void main(){ float ty=floor(aB.x), root=fract(aB.x)/.9, s=position.x, th=position.y, v=position.z, r=aB.y; vI=vec4(iS.w,iS.z,iX.y,1.); vR=r; mat3 B=mat3(instanceMatrix); vec3 O=instanceMatrix[3].xyz, w, n; float R=length(B[1]);
      if(ty<1.5){ vec3 a=bell(s,th,ty,0.); w=O+B*a; float e=s>.5?-.02:.02; vec3 d1=bell(s+e,th,ty,0.)-a, d2=bell(max(s,.03),th+.06,ty,0.)-bell(max(s,.03),th,ty,0.); n=B*(cross(d2,d1)*sign(e)); n=normalize(n+vec3(0.,1e-6,0.)); }
      else {
        float t=s*aB.z, q=1.-t; vec3 C=3.*q*q*t*iA+3.*q*t*t*iB+t*t*t*iC, T=normalize(3.*q*q*iA+6.*q*t*(iB-iA)+3.*t*t*(iC-iB)+vec3(0.,-1e-4,0.));
        vec3 b0=bell(root,th,1.,0.), b1=bell(root,th,1.,min(.42,s*.55)), base=B*b0; base+=(B*(b1-b0))*s;   // 縁の動きは、先ほど遅れて届く
        vec3 rad=B*vec3(cos(th),0.,sin(th)), tan2=B*vec3(-sin(th),0.,cos(th));
        if(ty<2.5){ float f=sin(t*WV-uT*1.5-iX.x+r*40.)*.6+sin(t*WV*2.3-uT*1.1+r*90.)*.3, g=cos(t*WV*.8-uT*1.2-iX.x+r*70.); w=O+base*(1.-SPR*t)+C+(tan2*f+rad*g)*WA*t; vec3 V=normalize(cameraPosition-w), sd=cross(T,V); sd/=max(length(sd),.05);
          float px=distance(cameraPosition,w)/uScale, wd=aB.w*R*(1.-.72*s), wp2=max(wd,px*.75); vI.w=wd/wp2; w+=sd*v*wp2; n=V; }
        else { float tw=TW*s+r*6.+iS.z*20.+.35*sin(uT*.4+r*9.); vec3 S0=tan2*cos(tw)+rad*sin(tw), S1=S0-T*dot(S0,T); S1/=max(length(S1),.02); vec3 N1=cross(T,S1);
          float wd=aB.w*R*(sm(0.,.10,s)*.75+.25)*mix(1.,.10,pow(s+1e-4,1.3)), av=abs(v), ru=sin(s*FR+v*1.6+r*30.-uT*.9)+.45*sin(s*FR*1.73-v*2.+r*70.+uT*.6)*sin(s*9.+r*50.), f=sin(t*WV*.7-uT*1.1-iX.x*.8+r*40.);
          w=O+base*(1.-.5*s)+C+(tan2*f*.5+rad*cos(t*WV*.6-uT*.9+r*20.)*.4)*WA*t+S1*v*wd*(.72+.14*ru*av)+N1*ru*av*av*wd*.42; n=normalize(N1-S1*ru*v*.8+T*cos(s*FR+v*1.6+r*30.-uT*.9)*av*.9); }
      }
      vQ=vec4(s,th,ty,v); vN=n; vW=w; gl_Position=projectionMatrix*viewMatrix*vec4(w,1.); }`;
  const FRAG = `uniform vec3 uL,uL2; varying vec4 vQ,vI; varying vec3 vN,vW; varying float vR; float h1(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
    float line(float x,float w){ float d=abs(fract(x)-.5), f=fwidth(x)+1e-4; return sm(w+f,max(w-f,0.),d)*min(1.,w*2.5/f); }
    void main(){ float s=clamp(vQ.x,1e-4,1.),th=vQ.y,ty=floor(vQ.z+.5),v=clamp(vQ.w,-1.,1.),fed=vI.x,seed=vI.y; vec3 N=normalize(vN+vec3(1e-4,0.,0.)),V=normalize(cameraPosition-vW); float nv=abs(dot(N,V)), fr=pow(max(1.-nv,.001),2.4), up=.5+.5*N.y*sign(dot(N,V)+1e-5);
      vec3 K=uL*(.55+.75*sm(-.2,1.,abs(N.y)))+uL2*.35, HW=mix(vec3(dot(uL,vec3(.4,.4,.3))),uL,.35)*vec3(1.15,1.,.85), c=vec3(0.); float a=0.; vec2 q=s*vec2(cos(th),sin(th));
      ${'LOOK'}
      float far=clamp((uBox.z-vW.z)/uBox.w,0.,1.), k=exp(-far*far*1.25)*sm(-1.4,1.3,vW.y)*sm(.0,.7,uBox.z+4.-vW.z); gl_FragColor=vec4(c*k,clamp(a,0.,1.)*k);
      #include <tonemapping_fragment>
    }`;

  /* ── 種ごとの見た目 ── A 傘の開き・H 高さ・W1 縮んだときの幅・L 縁の切れ込み・THK 厚み */
  const LOOKS = {
    moon: { def: { A0: 1.28, A1: 1.86, H0: .44, H1: .74, W1: .74, LD: .05, LN: 8, THK: .13, WA: .16, WV: 7, SPR: .1, TW: 1.6, FR: 27 },
      look: `if(ty<.5){ c=K*vec3(.86,.92,1.)*(.028+.46*fr+.10*pow(s+1e-4,10.)); a=.03+.30*fr; vec3 Hh=normalize(V+normalize(vec3(-.5,1.,.35))); c+=uL*pow(abs(dot(N,Hh))+1e-4,60.)*.28; }
      else if(ty<1.5){ float aq=mod(th,1.5707963)-.7853982; vec2 g=s*vec2(cos(aq),sin(aq))-vec2(.345,0.); float d=length(g*vec2(1.,.92))+.004*sin(atan(g.y,g.x+1e-4)*13.+seed*20.), gap=sm(-.135,-.07,g.x+abs(g.y)*.45), rg=(d-.148)/.028, ring=exp(-rg*rg)*gap, pouch=sm(.165,.10,d);
        float x=th*2.5464791+.10*sin(s*9.+seed*30.), cn=line(x,.030)*sm(.40,.55,s)+line(x*2.+.5+.12*sin(s*14.),.030)*sm(.52,.68,s)*.8+line(x*4.+.12*sin(s*20.),.032)*sm(.70,.84,s)*.6; float rim=sm(.955,.985,s);
        vec3 go=mix(vec3(.95,.90,1.),vec3(1.,.72,.74),step(.5,fract(seed*7.3))); go=mix(go,vec3(1.5,.62,.20),fed*.85);
        c=K*vec3(.84,.91,1.)*(.030+.22*fr+cn*.17+rim*.42)+(uL*.8+.12)*go*(ring*.95+pouch*(.12+.45*fed)); a=.035+.16*fr+cn*.05+rim*.22+ring*.42+pouch*.10; }
      else if(ty<2.5){ float e=1.-.75*s; c=K*vec3(.75,.88,1.)*.34*e*vI.w; a=.16*e*vI.w; }
      else { float ed=pow(abs(v)+1e-4,2.); c=K*mix(vec3(.80,.88,1.),vec3(1.4,.75,.35),fed*.45)*(.10+.24*ed+.30*fr)*(1.-.4*s); a=.10+.14*ed; }` },
    nettle: { def: { A0: 1.62, A1: 1.98, H0: .74, H1: .98, W1: .76, LD: .06, LN: 32, THK: .12, WA: .42, WV: 11, SPR: .35, TW: 3.2, FR: 58 },
      look: `if(ty<1.5){ float x=fract(th*2.5464791)-.5, o=.07+.30*sm(.12,1.,s), wd=.055+.050*sm(.2,.9,s), f=fwidth(x*1.)+.01, st=sm(wd+f,wd-f,abs(abs(x)-o))*sm(.10,.22,s)*sm(1.03,.90,s); float cap=sm(.17,.05,s); float gr=.8+.2*h1(floor(vec2(s*60.,th*50.)));
        vec3 bd=vec3(1.,.62,.32), sr=vec3(.60,.10,.030); float o1=ty<.5?1.:.55; c=HW*bd*(.12+.60*fr)*o1; a=.20*o1+.35*fr*o1; if(ty<.5){ st=max(st,cap*.8); c=mix(c,HW*sr*(.62+.7*fr)*gr,st*.92); a=mix(a,.86,st*.9); vec3 Hh=normalize(V+normalize(vec3(-.5,1.,.35))); c+=uL*pow(abs(dot(N,Hh))+1e-4,50.)*.22; }
        else { float ga=sm(.42,.2,s); c+=(uL*.7+.12)*mix(vec3(.9,.55,.35),vec3(1.5,.6,.15),fed)*ga*(.10+.35*fed); a+=ga*.12; } }
      else if(ty<2.5){ float e=1.-.6*s; c=HW*vec3(.80,.20,.07)*e*vI.w; a=.62*e*vI.w; }
      else { float ed=pow(abs(v)+1e-4,1.5); c=HW*mix(vec3(1.,.66,.46),vec3(1.,.88,.74),ed)*(.13+.34*ed+.26*fr)*(1.-.45*s); a=(.22+.26*ed)*(1.-.5*s); }` },
    tako: { def: { A0: 1.60, A1: 1.92, H0: .86, H1: 1.06, W1: .80, LD: .05, LN: 32, THK: .16, WA: .12, WV: 5, SPR: .3, TW: 1.2, FR: 30 },
      look: `if(ty<1.5){ float o1=ty<.5?1.:.6; vec2 g=vec2(s*8.,0.); float sp=0.; for(int i=0;i<2;i++){ float rr=floor(s*7.+float(i)*.5), n=max(4.,floor(rr*5.5)), x=th/6.2831853*n+rr*.37+float(i)*.3, id=h1(vec2(floor(x),rr+float(i)*31.)); vec2 e=vec2((fract(x)-.5)*6.2831853*s/n*7.,(fract(s*7.+float(i)*.5)-.5))+(id-.5)*.3; float z=.17+.17*id; sp=max(sp,sm(z+.07,z-.05,length(e))*step(.25,id)); }
        vec3 bd=mix(vec3(.62,.30,.09),vec3(.55,.38,.12),fract(seed*5.1)); c=HW*bd*(.42+.65*fr)*o1; a=.42*o1+.25*fr; if(ty<.5){ c=mix(c,HW*vec3(.98,.93,.80)*.66,sp*.85); a=mix(a,.8,sp*.7); } c+=K*vec3(1.,.85,.6)*sm(.93,.99,s)*.12; c+=(uL*.5+.1)*vec3(1.4,.6,.2)*fed*sm(.5,.1,s)*.35; }
      else if(ty<2.5){ c=(K*.6+.05)*vec3(.62,.66,.85)*(.35+.4*s)*vI.w; a=.55*vI.w; }
      else { float ed=pow(abs(v)+1e-4,1.4); c=HW*mix(vec3(.55,.36,.20),vec3(.98,.86,.66),ed)*(.30+.55*ed+.2*fr); a=.55+.3*ed; }` }
  };
  const FORM = {
    moon: { arms: [{ n: 4, seg: 64, len: .78, w: .19, root: .16 }], hair: [{ n: 190, seg: 5, len: .24, w: .006, root: 1, vary: .55 }] },
    nettle: { arms: [{ n: 4, seg: 150, len: .80, w: .24, root: .13 }], hair: [{ n: 32, seg: 36, len: 1, w: .013, root: .98, vary: .45 }] },
    tako: { arms: [{ n: 8, seg: 44, len: .60, w: .22, root: .30 }], hair: [{ n: 8, seg: 12, len: 1, w: .035, root: .24, vary: .8 }] }
  };
  const TAIL = { moon: 1.75, nettle: 5.6, tako: 2.1 };   // 触手と口腕の長さ（傘の半径の何倍か）

  function build(k, api) {
    const { U, rnd, scene, clamp, rich } = k, uL = { value: new THREE.Color() }, uL2 = { value: new THREE.Color() }, uni = Object.assign({}, U, { uL, uL2 });
    /* 奥の暗がり。上の灯りがぼんやり届き、下と端は溶ける */
    const bg = k.flat(new THREE.PlaneGeometry(44, 22), k.VS, `uniform vec3 uL,uL2; void main(){ vec2 p=vP.xy-vec2(uBox.x*.02,5.6); float r=length(p*vec2(.115,.20)), g=exp(-r*r*2.1), h=sm(-5.,8.,vP.y);
        float a=p.x/(9.-p.y*.9), ry=texture2D(uCaus,vec2(a*.33+uT*.0016,uT*.0021)).r*.6+texture2D(uCaus,vec2(a*.71-uT*.0013,.4+uT*.0015)).r*.4; vec3 c=mix(vec3(.0012,.0030,.0095),uL2*.030,h)+uL*uL*g*(.085+.085*ry*sm(-5.5,1.,p.y)); gl_FragColor=vec4(c,1.);` + k.OUT, { uniforms: uni });
    bg.position.set(0, 2.4, -Z - 1.6); bg.renderOrder = 5;

    /* 水に漂う細かい粒。流れでゆっくり回り、触ると押される */
    const orbit = 'vec2 e=p.xy/vec2(uBox.x,2.9)-vec2(0.,.83); float an=uDrift*.27, cs=cos(an), sn=sin(an); e=mat2(cs,sn,-sn,cs)*e; p.xy=(e+vec2(0.,.83))*vec2(uBox.x,2.9);';
    k.pts(k.N(420), () => { const a = rnd(TAU), r = Math.sqrt(rnd()) * 1.5; return [Math.cos(a) * r * X, 2.4 + Math.sin(a) * r * 2.9, rnd(-Z, Z - .2)]; }, `void main(){ vec3 p=position; ${orbit} p+=vec3(sin(uT*.21+aR*40.),sin(uT*.17+aR*70.)+.3,sin(uT*.15+aR*90.))*.14; vec3 d=p-uTouch.xyz; d.z*=.5; p+=normalize(d+vec3(.001))*exp(-dot(d,d)*.9)*uTouch.w*.55; vec4 m=viewMatrix*vec4(p,1.); gl_Position=projectionMatrix*m; gl_PointSize=(.008+.018*aR*aR)*uScale/-m.z; vA=(.05+.20*aR)*(.6+.4*sin(uT*.6+aR*60.)); }`,
      'void main(){ float d=length(gl_PointCoord-.5); gl_FragColor=vec4(vec3(.55,.75,1.),sm(.5,.05,d)*vA); }');

    /* ── クラゲ ── 絵は自前の InstancedMesh で描く。kinds の側は名前・見取り図・居場所だけに使う */
    const packs = {}; for (const key in LOOKS) {
      const n = KINDS[key].n, g = mold(rnd, FORM[key]), at = {}, L = LOOKS[key]; for (const [a, m] of [['iS', 4], ['iX', 4], ['iA', 3], ['iB', 3], ['iC', 3]]) g.setAttribute(a, at[a] = new THREE.InstancedBufferAttribute(new Float32Array(n * m), m).setUsage(THREE.DynamicDrawUsage));
      const def = Object.entries(L.def).map(([a, b]) => `#define ${a} ${b.toFixed(4)}\n`).join('');
      const m = new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, depthTest: false, side: THREE.DoubleSide, premultipliedAlpha: true, extensions: { derivatives: true }, vertexShader: k.COMMON + def + VERT, fragmentShader: k.COMMON + FRAG.replace('LOOK', L.look) });
      const o = new THREE.InstancedMesh(g, m, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.frustumCulled = false; o.renderOrder = { nettle: 6.8, moon: 7, tako: 7.2 }[key]; scene.add(o); packs[key] = { o, at };
    }

    /* 餌。プランクトンの細かい粒。触手に触れると、胃へ運ばれて消える */
    const NP = Math.round(520 * rich), pp = new Float32Array(NP * 3), pr = new Float32Array(NP), P = Array.from({ length: NP }, () => ({ on: 0, life: 0, a: 0, to: null, k: 0 })), pg = new THREE.BufferGeometry(); let pi = 0;
    pg.setAttribute('position', new THREE.BufferAttribute(pp, 3).setUsage(THREE.DynamicDrawUsage)); pg.setAttribute('aR', new THREE.BufferAttribute(pr, 1).setUsage(THREE.DynamicDrawUsage));
    { const o = new THREE.Points(pg, new THREE.ShaderMaterial({ uniforms: uni, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: k.COMMON + 'uniform float uScale; attribute float aR; varying float vA; void main(){ vec4 m=viewMatrix*vec4(position,1.); gl_Position=projectionMatrix*m; gl_PointSize=(.028+.024*fract(aR*17.))*uScale/-m.z*step(.001,aR); vA=min(1.,aR); }', fragmentShader: 'varying float vA; uniform vec3 uL; void main(){ float d=length(gl_PointCoord-.5)*2.; if(d>1.)discard; gl_FragColor=vec4((vec3(1.,.50,.17)+uL*.25)*(1.-d*d)*vA*.95,1.); }' })); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); }
    const feed = (x, n, wide) => { const m = Math.min(NP, n * 11); for (let i = 0; i < m; i++) { const p = P[pi], j = pi++ % NP; if (pi >= NP) pi = 0; const a = rnd(TAU), r = rnd() + rnd() * .4; p.on = 1; p.to = null; p.life = rnd(24, 44); p.a = rnd(100); p.k = rnd(-1.4, 0); pp[j * 3] = clamp(x + Math.cos(a) * r * wide * 1.25, -X, X); pp[j * 3 + 1] = (wide > 1 ? 3.7 : 4.3) + Math.sin(a) * r * (wide > 1 ? 1.25 : .4); pp[j * 3 + 2] = rnd(-1.4, Z - 1); } api.blip(640, .03); };

    /* 触ったときの水の押し。遠いほど遅れて届く */
    const waves = []; let wn = 0;
    const push = (x, y, z, w) => { const o = waves[wn] || (waves[wn] = {}); wn = (wn + 1) % 4; o.x = x; o.y = y; o.z = z; o.t = 0; o.w = w; };
    const gust = (x, y, z, out) => { out.set(0, 0, 0); for (const o of waves) { if (o.t > 1.6) continue; const dx = x - o.x, dy = y - o.y, dz = (z - o.z) * .45, d = Math.hypot(dx, dy, dz) + .15, q = (o.t - d * .14) / .34; if (q < 0 || q > 3) continue; const f = o.w * Math.exp(-q) * 7.5 / (1 + d * d * .75) / d; out.x += dx * f; out.y += dy * f; out.z += dz * f; } return out; };
    api.jelly = { gust, push, water: (x, y, out) => { const w = U.uFlow.value * .27 * .55; out.set(-(y - MID) / 2.9 * X * w, x / X * 2.9 * w, 0); return out; } };

    /* 灯り。ふだんは青。「照明」を押すと、青→紫→桃→緑とゆっくり移る */
    const pal = [[.30, .62, 1.35], [.70, .30, 1.45], [1.30, .26, .78], [.16, 1.05, .62]].map(c => new THREE.Color(...c)), blue = pal[0].clone(), c1 = new THREE.Color(); let hue = 0;
    const tone = (t, out) => { t = ((t % 4) + 4) % 4; const i = t | 0; return out.copy(pal[i]).lerp(pal[(i + 1) % 4], s3((t - i) * 1.25)); };
    const M = new THREE.Matrix4(), S = new THREE.Vector3(), O = new THREE.Vector3(), g3 = new THREE.Vector3();
    let ready = false, frame = 0, dirty = 0;
    return {
      feed, touch(x, y, z) { push(x, y, z + .2, 1); api.blip(300, .04); return false; },
      event() { const L = api.kindOf('moon').list, f = L[Math.floor(rnd(L.length))]; f.tx = clamp(api.pan + rnd(-1, 1), -5, 5); f.ty = 3.4; f.tz = Z - 1.6; f.hot = .8; },
      step(dt, real) {
        const nt = 1 - U.uDay.value; hue = api.night ? hue + dt * .11 : nt < .02 ? 0 : hue; tone(hue, c1); uL.value.copy(blue).lerp(c1, nt); tone(hue + .28, c1); uL2.value.copy(blue).multiplyScalar(.8).lerp(c1, nt);
        for (const o of waves) o.t += dt;
        for (const key in packs) { const { o, at } = packs[key], K = api.kindOf(key); if (!ready) K.o.visible = false; K.list.forEach((f, i) => { if (!f.q) return; o.setMatrixAt(i, M.compose(O.set(f.x, f.y, f.z), f.q, S.setScalar(f.size / 2))); at.iS.setXYZW(i, f.p, f.str, f.seed, f.fed); at.iX.setXYZW(i, f.sway, f.hot, 0, 0); const c = f.chain; at.iA.setXYZ(i, c[0].x - f.x, c[0].y - f.y, c[0].z - f.z); at.iB.setXYZ(i, c[1].x - f.x, c[1].y - f.y, c[1].z - f.z); at.iC.setXYZ(i, c[2].x - f.x, c[2].y - f.y, c[2].z - f.z); }); o.instanceMatrix.needsUpdate = true; for (const a in at) at[a].needsUpdate = true; }
        ready = true; let live = 0;
        for (let i = 0; i < NP; i++) { const p = P[i], j = i * 3; if (!p.on) continue; live++; let x = pp[j], y = pp[j + 1], z = pp[j + 2];
          if (p.to) { const f = p.to; p.k += dt * .55; const c = Math.min(1, p.k), q = c * c * .2 + .02, u = f.up; x += (f.x + u.x * f.size * .12 - x) * q; y += (f.y + u.y * f.size * .12 - y) * q; z += (f.z + u.z * f.size * .12 - z) * q; pr[i] = Math.max(0, 1 - p.k); if (p.k >= 1) { p.on = 0; pr[i] = 0; f.fed = Math.min(1, f.fed + .11); } }
          else { p.life -= dt; p.k = Math.min(1, p.k + dt); const t = api.time + p.a; api.jelly.water(x, y, g3); const wx = g3.x, wy = g3.y; gust(x, y, z, g3); x += dt * (Math.sin(t * .7) * .06 + Math.sin(t * 2.9) * .05 + wx + g3.x); y += dt * (Math.sin(t * .9 + 2) * .05 - .035 + wy + g3.y); z += dt * (Math.sin(t * .6 + 4) * .05 + g3.z);
            pr[i] = Math.max(0, Math.min(p.k, p.life * .3)); if (p.life < 0) { p.on = 0; pr[i] = 0; }
            if ((i + frame) % 3 === 0 && p.k > .5) for (const f of api.all) { const dx = x - f.x, dy = y - f.y, dz = z - f.z, R = f.size * .5, l = f.reach; if (dx * dx + dy * dy + dz * dz > (l + R) * (l + R)) continue; const h = dx * f.up.x + dy * f.up.y + dz * f.up.z; if (h > R * .15 || h < -l) continue; const r2 = dx * dx + dy * dy + dz * dz - h * h, w = R * (1.05 - .5 * -h / l); if (r2 < w * w && rnd() < .30) { p.to = f; p.k = 0; f.hot = Math.max(f.hot, .45); break; } } }
          pp[j] = x; pp[j + 1] = y; pp[j + 2] = z; }
        frame++; pg.setDrawRange(0, live ? NP : 0); if (live || dirty) pg.attributes.position.needsUpdate = pg.attributes.aR.needsUpdate = true; dirty = live;
      }
    };
  }

  /* ── 泳ぎ ── 縮むと進み、止めると沈む。触手は、体に引かれる3つの節で遅れてついてくる */
  const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), q0 = new THREE.Quaternion();
  function aim(f, api) { const r = api.rnd, K = f.S.K; f.tx = api.clamp(f.slot + r(-1.7, 1.7), -X + .6, X - .6); f.ty = r(...K.lay); f.tz = r(K.dz[0], K.dz[1]); f.turnT = r(12, 30); }
  function init(f, i, api) {
    const r = api.rnd, K = f.S.K, n = K.n; f.slot = -X + .7 + ((i * K.step + K.off) % n + .5) / n * (W - 1.4); aim(f, api); f.size *= r(.82, 1.28); f.x = f.slot + r(-.3, .3); f.y = r(...K.lay); f.z = K.dz[0] + (K.dz[1] - K.dz[0]) * ((i * .618 + .3) % 1);
    f.up = new THREE.Vector3(r(-.7, .7), 1, r(-.35, .5)).normalize(); f.q = new THREE.Quaternion(); f.spin = r(TAU); f.p = r(1.4); f.gap = r(.1, 1); f.str = r(.75, 1); f.beat0 = K.rate * r(.78, 1.28); f.c = 0; f.fed = 0; f.hot = 0; f.sway = r(TAU); f.reach = f.size * .5 * TAIL[f.S.key] * K.grab;
    f.chain = [1, 2, 3].map(j => new THREE.Vector3(f.x, f.y, f.z).addScaledVector(f.up, -j * f.size * .5 * TAIL[f.S.key] / 3)); f.vel = f.chain.map(() => new THREE.Vector3());
    f.K = Object.create(K, { name: { get() { api.jelly.push(f.x + f.up.x * f.size * .3 + .05, f.y + f.size * .35, f.z + .25, .8); f.hot = 1; return K.name; } } });   // 名前を読まれた = 押された。押された本人も水に押されて驚く
  }
  function act(f, dt, api) {
    const r = api.rnd, K = f.S.K, up = f.up, J = api.jelly, R = f.size * .5; if ((f.turnT -= dt) < 0) aim(f, api);
    let dx = f.tx - f.x, dy = f.ty - f.y, dz = (f.tz - f.z) * .8; const d = Math.hypot(dx, dy, dz) + .01, high = dy < -.7, rest = dy < -.1 || d < .3;
    f.hot = Math.max(0, f.hot - dt * .16); f.p += dt * f.beat0 * (1 + f.hot * 1.1) * (rest ? .82 : 1); if (f.p > .9 + f.gap * (1 - f.hot * .85)) { f.p = 0; f.gap = high ? r(1.6, 3.8) : rest ? r(.7, 2.2) : r(.02, .45); f.str = (rest ? r(.4, .75) : r(.72, 1.05)) + f.hot * .15; }
    const c = con(f.p) * f.str, dc = Math.max(0, c - f.c); f.c = c; f.sway += dt * f.beat0 * 2.4;
    J.water(f.x, f.y, v0); J.gust(f.x, f.y, f.z, v1); if (v1.lengthSq() > .04) f.hot = Math.min(1, f.hot + dt * v1.length() * 1.6);
    const a = api.near(dt, 1.15), s = dc * K.push * (.55 + .45 * f.size); f.vx += (v0.x - f.vx) * a + up.x * s + v1.x * dt * 3.2; f.vy += (v0.y - K.sink - f.vy) * a + up.y * s + v1.y * dt * 3.2; f.vz += (-f.vz) * a + up.z * s * .8 + v1.z * dt * 3.2;
    for (const g of api.all) { if (g === f) continue; const ex = f.x - g.x, ey = f.y - g.y, ez = f.z - g.z, w = (f.size + g.size) * .80, e = ex * ex + ey * ey + ez * ez; if (e < w * w) { const m = Math.sqrt(e) + .05, p = (w - m) / w / m * dt * 1.3; f.vx += ex * p; f.vy += ey * p; f.vz += ez * p; } }
    const e = X - R * .7; if (f.x > e) f.vx -= (f.x - e) * dt * 2.5; if (f.x < -e) f.vx -= (f.x + e) * dt * 2.5; if (f.y > TOP - .55) f.vy -= (f.y - TOP + .55) * dt * 2.5; if (f.y < K.lay[0] - .4) f.vy += (K.lay[0] - .4 - f.y) * dt * 1.5; if (f.z > Z - .9) f.vz -= (f.z - Z + .9) * dt * 3; if (f.z < -Z + .4) f.vz -= (f.z + Z - .4) * dt * 3;
    f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    // 傘の向き。行き先へゆっくり傾き、押されると大きく傾く
    dx = dx / d * 1.05; dz = dz / d * .7; dy = high ? .1 : rest ? .7 : Math.max(.12, dy / d) + .42; const t = dt * (rest ? .16 : .34) * K.lean; up.x += (dx - up.x) * t + v1.x * dt * .55; up.y += (dy - up.y) * t + v1.y * dt * .3; up.z += (dz - up.z) * t + v1.z * dt * .4; up.normalize(); f.spin += dt * .05 * (f.seed - .5); f.q.setFromUnitVectors(Y, up).multiply(q0.setFromAxisAngle(Y, f.spin)); f.yaw = 0;
    const l = R * TAIL[f.S.key] / 3; let px = f.x, py = f.y, pz = f.z; for (let i = 0; i < 3; i++) {
      const n = f.chain[i], v = f.vel[i]; J.water(n.x, n.y, v0); J.gust(n.x, n.y, n.z, v1); const b = api.near(dt, 2.2), sw = Math.sin(api.time * .35 + f.seed * 50 + i * 1.3) * .05; v.x += (v0.x + sw - v.x) * b + v1.x * dt * 3.4; v.y += (v0.y - .085 - v.y) * b + v1.y * dt * 3.4; v.z += (sw * .6 - v.z) * b + v1.z * dt * 3.4; n.addScaledVector(v, dt);
      if (i === 0) { const k = api.near(dt, 1.6); n.x += (px - up.x * l - n.x) * k; n.y += (py - up.y * l - n.y) * k; n.z += (pz - up.z * l - n.z) * k; }
      let ex = n.x - px, ey = n.y - py, ez = n.z - pz; const m = l / (Math.hypot(ex, ey, ez) + 1e-4), k = m > 1 ? 1 + (m - 1) * .25 : m; n.set(px + ex * k, py + ey * k, pz + ez * k); px = n.x; py = n.y; pz = n.z; }
    f.fed = Math.max(0, f.fed - dt * .010);
  }
  const base = { shape: b => { b.eyes(0, 0, 0, .001); return b.done(); }, skin: '', wave: [0, 0], part: [20, 1, 0, 0, 0, 5], v: 0, spread: [0, 0, 0], shadow: false, fast: true, init, act };
  const KINDS = {
    moon: { ...base, name: 'ミズクラゲ', note: '傘は15〜30cmほど。四つ葉の模様は生殖腺', n: 13, len: 1.26, lay: [.8, 3.9], dz: [-2.9, 2.2], step: 5, off: 0, rate: .62, push: .62, sink: .13, lean: 1, grab: .55, dot: '#a9d4ff' },
    nettle: { ...base, name: 'アカクラゲ', note: '傘に赤茶の筋。長い触手の毒は強い', n: 3, len: 1.2, lay: [2.6, 3.9], dz: [-2.2, -.1], step: 2, off: 1, rate: .74, push: .56, sink: .10, lean: .6, grab: .6, dot: '#ff9c62' },
    tako: { ...base, name: 'タコクラゲ', note: '傘は約10cm。体にすむ藻が光で作る栄養ももらう', n: 5, len: .60, lay: [.9, 3.7], dz: [.5, 2.4], step: 3, off: 2, rate: 1.35, push: .62, sink: .10, lean: 1.3, grab: .7, dot: '#d9b26a' }
  };
  /* 音。低くこもった水音と、ゆっくり満ち引きする和音 */
  function audio({ ac, bus, wet }) {
    const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let l = 0, z = 7; for (let i = 0; i < n; i++) { z = z * 16807 % 2147483647; l += (z / 1073741824 - 1 - l) * .03; d[i] = l; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ac.sampleRate; f.type = 'lowpass'; f.frequency.value = 300; g.gain.value = .6; s.connect(f).connect(g).connect(bus); s.start(); const all = [s];
    [110, 164.8, 220, 277.2, 329.6].forEach((hz, i) => { const o = ac.createOscillator(), a = ac.createGain(), m = ac.createOscillator(), mg = ac.createGain(); o.frequency.value = hz * (1 + i * .0007); a.gain.value = .016 / (1 + i * .35); m.frequency.value = .031 + i * .013; mg.gain.value = a.gain.value; m.connect(mg).connect(a.gain); o.connect(a); a.connect(bus); a.connect(wet); o.start(); m.start(); all.push(o, m); }); return all;
  }
  Tanks.add({ key: 'jelly', name: 'クラゲの水槽', sub: '青い水に、ただよう傘', hint: '水の中を触ると、クラゲが水に押されて流れます。クラゲを押すと名前が出ます。', W, D, SURF, top: TOP, base: -.15, eyeY: 2.5, feedY: TOP - .55, zBack: -3,
    water: { night: [.004, .008, .03], low: [.004, .012, .04], high: [.01, .05, .16] }, exposure: 1.18, bloom: .55, tools: { feed: '餌をやる', flow: '水流', night: '照明' }, ground: () => -1.5, build, kinds: KINDS, audio, pops: false });
})();
