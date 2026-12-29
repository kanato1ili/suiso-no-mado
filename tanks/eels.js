/* チンアナゴの砂地。流れのある白い砂地に、巣穴から体を出した何十匹ものアナゴ（1 = 10cm） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise, U } = Tank, W = 16, D = 8, Z = D / 2, PI = Math.PI, TAU = PI * 2, LV = 2.4, NC = 46, NN = 19, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
  const DEN = [-1.15, 2.75], DARTS = [[1.55, 1.7], [1.98, 1.35], [-4.4, 1.3]];   // 共生ハゼの巣穴と、ハタタテハゼの巣穴
  const ground = (x, z) => { const b = (Z - z) / D, r = Math.sin(z * 9 + x * 1.6 + noise(x * .8, 2, z * .8) * 7); return .42 + b * b * .30 + (noise(x * .5, 5, z * .6) - .5) * .30 + r * .014 * ss(.2, .6, noise(x * .4, 8, z * .5)) + ss(.55, 0, Math.hypot(x - DEN[0] - .16, (z - DEN[1] + .16) * 1.2)) * .13; };
  const SAND = `vec2 gq=vec2(vW.x+vW.y*.31,vW.z-vW.y)*66.,gi=floor(gq),gf=fract(gq); float gr=.5,best=9.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=vec2(float(i),float(j)),o=vec2(h2(gi+c),h2(gi+c+19.7)); float d=length(c+o-gf); if(d<best){best=d;gr=h2(gi+c+7.3);}}
    float fine=sm(.7,.2,fwidth(gq.x)+fwidth(gq.y)*.5), big=.5+.5*sin(vW.x*1.7+sin(vW.z*2.3)*1.3)*sin(vW.z*2.1+vW.x*.6); vec3 s=mix(vec3(.42,.375,.295),vec3(.60,.545,.445),mix(.5,gr,fine))*(.88+.14*big)*mix(1.,mix(.90,1.04,sm(.75,.15,best)),fine);
    s=mix(s,vec3(.33,.27,.23),step(.955,gr)*.7*fine); s=mix(s,vec3(.60,.42,.36),step(gr,.03)*.6*fine); diffuseColor.rgb=s;`;

  /* 体の曲がり。流れに押されて下流へたわみ、頭のほうで上流へ向き直る。着色器（MOVE）と同じ式で、頭の位置も求める */
  const N = 10, MOVE = `{ float e=aI.w,h=-position.x,l=e-h,fl=uFlow; vec3 C=vec3(0.,clamp(l,-.40,0.),0.); float th=0.,ps=0.;
      if(l>0.){ float dl=l/${N}.,s=dl*.5; for(int i=0;i<=${N};i++){ if(i==${N}) s=l; float k=min(s,1.); th=aI.z*sm(.66,.03,e-s)-(.15+.42*fl)*sin(3.1416*min(s/max(e,.05),1.))*min(e,1.)+(.10+.05*fl)*k*sin(aI.y-s*2.6); ps=.10*k*sin(aI.y*.71+aI.x*40.-s*2.); if(i<${N}) C+=dl*vec3(sin(th),cos(th),ps); s+=dl; } }
      vec3 a=normalize(vec3(sin(th),cos(th),ps)),n=vec3(-cos(th),sin(th),0.),b=normalize(cross(a,n)); transformed=C+n*position.y+b*position.z; transformed.y-=e*.5;
      #ifdef PHONG
      vNormal=normalize(normalMatrix*(mat3(instanceMatrix)*(a*normal.x+n*normal.y+b*normal.z)));
      #endif
    }`;
  const H = V(), head = f => {
    const e = f.amp, fl = U.uFlow.value, dl = e / N; let x = 0, y = 0, z = 0; if (e > 0) for (let i = 0; i < N; i++) { const s = (i + .5) * dl, k = Math.min(s, 1), th = f.bend * ss(.66, .03, e - s) - (.15 + .42 * fl) * Math.sin(PI * Math.min(s / Math.max(e, .05), 1)) * Math.min(e, 1) + (.10 + .05 * fl) * k * Math.sin(f.ph - s * 2.6); x += dl * Math.sin(th); y += dl * Math.cos(th); z += dl * .1 * k * Math.sin(f.ph * .71 + f.seed * 40 - s * 2); } else y = e;
    const c = Math.cos(f.yaw), s = Math.sin(f.yaw); return H.set(f.hx + c * x + s * z, f.hy + y, f.hz - s * x + c * z);
  };
  let G;   // 開くたびに build が作り直す: 巣穴の場所・触られた所

  function build(k, api) {
    const { aqua, rnd, lin, add, rocks, scene } = k, HF = 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}\n';
    G = { holes: [], n: 0, x: 0, y: 0, z: 0, hot: 0, spawn: 0, cur: -.4 };
    k.floor(SAND, { nx: 220, nz: 110 });
    /* ── 岩 ── 奥の小さな根と、砂に半分うまったがれき */
    const F3 = 'float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 h=fract(sin(a)*43758.5453),k=fract(sin(a+113.)*43758.5453);vec4 m=mix(h,k,f.z);vec2 q=mix(m.xz,m.yw,f.x);return mix(q.x,q.y,f.y);} const mat3 RT=mat3(.36,.48,-.8,-.8,.6,0.,.48,.64,.6);\n';
    const rockM = aqua(new THREE.MeshPhongMaterial({ shininess: 8, specular: 0x141414 }), { key: 'rubblerock', normal: Fish.normal, fhead: Fish.fhead + F3, color: `vec3 P=RT*vW; float a2=n3(RT*P*7.3+5.),a4=n3(P*17.),a5=mix(.5,n3(RT*P*38.),sm(.9,.3,length(fwidth(P))*38.)),a3=n3(P*2.1+20.)*.62+a2*.24+a4*.14,dt=a4*.55+a5*.45; vec3 c=mix(vec3(.15,.125,.105),vec3(.44,.39,.32),a2*.45+dt*.6); c=mix(c,mix(vec3(.28,.09,.17),vec3(.54,.27,.38),dt),sm(.52,.62,a3)*.8); c=mix(c,mix(vec3(.10,.12,.05),vec3(.28,.30,.12),dt),sm(.58,.68,n3(P*2.7+60.)*.7+a4*.3)*.7); diffuseColor.rgb=c*(.5+.8*dt); bumpH=(a2*.5+a4*.28)*.05;` });
    [[-5.9, -2.7, 1.15, .95, 1], [-4.9, -3.1, .8, .8, 2], [-6.9, -2.2, .7, .8, 3], [5.4, -3.1, 1.0, .8, 4], [6.6, -2.6, 1.3, 1.0, 5], [1.2, -3.5, .55, .6, 6], [1.82, 1.52, .17, .7, 7], [-4.62, 1.12, .20, .7, 8], [DEN[0] + .30, DEN[1] - .22, .17, .7, 9], [DEN[0] + .10, DEN[1] - .33, .13, .8, 10], [4.6, 2.5, .22, .6, 11]].forEach(a => k.stone(rockM, ...a));
    { const l = []; const pile = (x, z, r, n) => { for (let i = 0; i < n; i++) { const a = rnd(TAU), q = Math.sqrt(rnd()) * r, s = rnd(.018, .055), X = x + Math.cos(a) * q * 1.5, Q = Math.min(3.7, z + Math.sin(a) * q); l.push({ x: X, y: ground(X, Q) + s * .3, z: Q, s: s * rnd(.6, 1), w: s * rnd(1, 1.6), rx: rnd(-.5, .5), ry: rnd(6), c: lin(['#d5ccba', '#c9a79c', '#a79b88', '#e4ddcd'][i % 4]) }); } };
      pile(DEN[0] + .1, DEN[1] - .1, .34, 34); for (const [x, z] of DARTS) pile(x, z, .30, 20); for (let i = 0; i < 24; i++) pile(rnd(-7.5, 7.5), rnd(-3, 3.7), .3, 5); k.many(new THREE.IcosahedronGeometry(1, 1), aqua(new THREE.MeshPhongMaterial({ shininess: 8, specular: 0x111111 }), { key: 'bits' }), l); }
    /* ── 巣穴 ── ほどよく離し、ところどころに密な集まりを作る */
    const taken = (x, z, r) => G.holes.some(h => Math.hypot(h[0] - x, h[1] - z) < r) || rocks.some(r => Math.hypot(r[0] - x, r[2] - z) < r[3] + .30) || Math.hypot(x - DEN[0], (z - DEN[1]) * .8) < .62 || DARTS.some(d => Math.hypot(d[0] - x, d[1] - z) < .5);
    const beds = [[-.75, 1.7, 1.5], [-3.3, .5, 1.7], [2.9, .9, 1.7], [.6, -.6, 1.9], [5.6, 1.1, 1.3], [-5.8, .9, 1.2]];
    for (let i = 0, t = 0; i < NC + NN && t < 6000; t++) { const b = beds[i < 13 ? 0 : t % 6], a = rnd(TAU), q = Math.sqrt(rnd()) * b[2], x = b[0] + Math.cos(a) * q * 1.25, z = b[1] + Math.sin(a) * q; if (z > 2.95 || z < -2.5 || Math.abs(x) > 7.2 || taken(x, z, .40)) continue; G.holes.push([x, z, ground(x, z)]); i++; }
    { const n = 22, R = [.0, .066, .078, .10, .135, .18, .24, .32, .40], p = [], h = [], idx = []; R.forEach((r, i) => { for (let j = 0; j <= n; j++) { const a = j / n * TAU, w = r * (1 + .16 * Math.sin(a * 3 + 1) * ss(.08, .3, r)), y = i < 2 ? -.035 : .062 * Math.exp(-Math.pow((r - .11) / .085, 2)) * (1 + .35 * Math.sin(a * 2 + 2)) - ss(.30, .40, r) * .045; p.push(Math.cos(a) * w, y, Math.sin(a) * w); h.push(ss(.066, .10, r)); } }); for (let i = 0; i < R.length - 1; i++) for (let j = 0; j < n; j++) { const a = i * (n + 1) + j, b = a + n + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); g.setIndex(idx); g.computeVertexNormals();
      k.many(g, aqua(new THREE.MeshPhongMaterial({ shininess: 4, specular: 0x111111, side: THREE.DoubleSide }), { key: 'mound', vhead: 'attribute float aH; varying float vH;\n', shape: 'vH=aH;', fhead: 'varying float vH;' + HF, color: SAND + 'diffuseColor.rgb*=.10+.90*vH;' }), [...G.holes.map(h => ({ x: h[0], y: h[2], z: h[1], s: rnd(.7, 1.25), w: rnd(.85, 1.2), ry: rnd(TAU) })), ...DARTS.map(d => ({ x: d[0], y: ground(...d), z: d[1], s: .8, w: 1.25, ry: 1 }))], 2);
      // 共生ハゼとエビの巣穴は、斜めに口を開ける
      const hole = add(new THREE.CircleGeometry(1, 20), aqua(new THREE.MeshPhongMaterial({ shininess: 0, side: THREE.DoubleSide }), { key: 'den', vhead: 'varying vec2 vB;\n', shape: 'vB=position.xy;', fhead: 'varying vec2 vB;\n', color: 'diffuseColor.rgb=mix(vec3(.012,.011,.012),vec3(.50,.45,.36),sm(.62,.95,length(vB)));' }), 0); hole.position.set(DEN[0] + .07, ground(DEN[0] + .07, DEN[1] - .02) + .035, DEN[1] - .02); hole.rotation.set(-1.05, .25, 0); hole.scale.set(.15, .085, 1); }

    k.walls({ top: 6.4 }); k.rays({ n: 11, gain: .13, tilt: -.22, day: 'vec3(.72,.92,1.)' });
    /* ただようプランクトン。流れに乗って横切る。流れの向きは stage と同じ uDrift と、ふだんの弱い逆向きの流れから */
    k.pts(k.N(260), () => [rnd(-8, 8), rnd(.6, 5), rnd(-3.6, 3.8)], 'void main(){vec3 p=position;p.x=mod(p.x+uBox.x-uT*.16*(.7+.6*aR)+uDrift*1.6*(.7+aR)+sin(uT*.3+aR*40.)*.1,uBox.x*2.)-uBox.x;p.y+=sin(uT*.23+aR*20.)*.12;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.010+.014*aR)*uScale/-m.z;vA=.10+.22*aR;}', 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.45,.6,1.),vec3(.95,1.,1.),uDay),sm(.5,.1,d)*vA);}');

    /* 餌は、上流から水の中を流れてくる */
    const drop = (x, y, z, s) => { const c = api.crumbs.find(c => !c.on); if (c) Object.assign(c, { on: true, x: clamp(x, -7.5, 7.5), y, z, t: 0, hold: 0, s, by: 0, down: false, far: false, r: rnd(TAU), tab: false }); };
    const poke = (x, y, z) => { G.x = x; G.y = y; G.z = z; G.n++; };
    G.poke = poke; G.dist = f => { const c = api.cam.position, t = (f.z - c.z) / (G.z - c.z); return Math.hypot(c.x + (G.x - c.x) * t - f.x, (c.y + (G.y - c.y) * t - f.y) * .45); };   // 画面で指に近い順
    return {
      light: k.sun({ pos: [-2.4, 9, 3], day: '#fff8ea', night: '#4766ff', skyDay: '#bfe6ff', skyNight: '#24399c', groundDay: '#9a9c94', groundNight: '#0b1240', power: [.75, 2.35], fill: [.55, .80] }),
      feed(x, n) { const s = -Math.sign(G.cur); for (let i = 0; i < n * 1.9; i++) drop(x + s * rnd(.1, 2.6), rnd(1.3, 2.9), rnd(-1.4, 2.9), rnd(.017, .031)); G.hot = 9; api.puff(x, 3.2, 1.5, 4); api.blip(640, .05); },
      touch(x, y, z) { poke(x, y, z); },
      step(dt) {
        G.cur = -.42 + 1.5 * U.uFlow.value; G.hot = Math.max(0, G.hot - dt); let n = 0;
        for (const c of api.crumbs) if (c.on) { n++; if (c.down) { if (c.t > c.hold + 9) c.on = false; continue; } c.x += dt * (G.cur - U.uFlow.value * .42); c.y += dt * (.17 + c.s * 3.4) * .80; if (Math.abs(c.x) > 7.6) c.on = false; }
        if ((G.spawn -= dt) < 0) { G.spawn = rnd(.25, .9); if (n < 26) drop(clamp(api.pan - Math.sign(G.cur) * rnd(1, 7), -7.4, 7.4), rnd(1.0, 2.3), rnd(-1.8, 2.8), rnd(.008, .013)); }
      },
      event() { const h = G.holes[Math.floor(rnd(G.holes.length))]; poke(h[0], h[2] + .6, h[1]); }
    };
  }

  /* ── アナゴの動き ── mode 0:伸びて揺れる 1:引っ込んだ 2:顔だけ出す 3:少しずつ伸びる 4:半分だけ引く */
  const eelInit = base => (f, i, api) => {
    const { rnd } = api, h = G.holes[base + i]; f.hx = h[0]; f.hz = h[1]; f.hy = h[2] + .01; f.size = 1; f.long = (base ? rnd(.85, 1.40) : rnd(.90, 1.72)) * (1 + .05 * (Z - h[1]) / D); f.shy = rnd(.6, 1.6); f.hook = rnd(.85, 1.55); f.face = rnd(-.38, .30); f.turnAt = rnd(.12, .62); f.spin = rnd(1.3, 3.4); f.way = rnd() < .5 ? 1 : -1; f.pk = 0; f.mode = 0; f.tm = rnd(20, 90); f.amp = f.long; f.bend = f.hook; f.goal = f.long; f.up = .3; f.v = 10; f.lag = 0; f.cd = rnd(2); f.st = 0; f.dE = f.dB = f.dY = 0; f.yaw = f.face; f.pitch = f.roll = 0; f.x = f.hx; f.z = f.hz; f.y = f.hy + f.amp / 2;
    f.K = Object.create(f.S.K, { name: { get() { G.poke(f.x, f.y, f.z); return f.S.K.name; } } });   // 押されて名前が読まれたら、いっしょに引っ込む（魚を押したときは touch が呼ばれないため）
  };
  const eelAct = (f, dt, api) => {
    const { rnd, near, wrap } = api, fl = U.uFlow.value, awake = U.uDay.value > .25 + .5 * f.seed; f.x = f.hx; f.z = f.hz;
    if (f.pk !== G.n) { f.pk = G.n; const d = G.dist(f); if (d < 1.9) { f.lag = .03 + d * .23 * rnd(.75, 1.25) + rnd(0, .08); f.near = 1 - d / 1.9; } else if (d < 4 && rnd() < .8) { f.lag = .15 + d * .14; f.near = -1; } }
    if (f.lag > 0 && (f.lag -= dt) <= 0) { f.lag = 0; f.st = 0; f.v = rnd(9, 19); if (f.near < 0) { if (!f.mode) { f.mode = 4; f.goal = f.amp * rnd(.35, .75); f.tm = rnd(.7, 2.6); } } else { f.mode = 1; f.goal = -.14; f.tm = (rnd(.8, 2.4) + f.near * rnd(.4, 2.6)) * f.shy; } }
    let full = f.long * (1 - .30 * fl) * (1 + (G.hot > 0 ? .20 : 0)) * (1 + .06 * Math.sin(api.time * .31 + f.seed * 50)); if (!awake) full = f.seed * 7 % 1 < .5 ? -.14 : .14 + .22 * f.seed;   // 夜は巣穴へ
    if ((f.tm -= dt) < 0) {
      if (f.mode === 1 || f.mode === 2 && rnd() < .32) { if (f.mode === 1) { f.mode = 2; f.goal = rnd(.07, .19); f.up = rnd(.10, .32); f.tm = rnd(1, 3.1) * f.shy; } else { f.goal = -.12; f.v = rnd(8, 15); f.mode = 1; f.tm = rnd(.5, 1.9); } }
      else if (f.mode === 2 || f.mode === 4) { f.mode = 3; f.goal = f.long * rnd(.35, .75); f.up = rnd(.16, .55); f.tm = rnd(1.4, 3.6); }
      else if (f.mode === 3 && f.amp > .35 && rnd() < .24) { f.goal = f.amp * rnd(.3, .7); f.v = rnd(7, 13); f.tm = rnd(.5, 1.6); }
      else if (f.mode === 3) { f.mode = 0; f.up = rnd(.16, .5); f.tm = rnd(25, 100); }
      else { f.mode = 4; f.goal = f.amp * rnd(.4, .8); f.v = 6; f.tm = rnd(.5, 1.5); }   // 何もなくても、ときどき少し引く
    }
    if (!awake && f.mode > 1) f.mode = 0; const goal = f.mode ? f.goal : full + f.dE;
    if (goal < f.amp) f.amp += (goal - f.amp) * near(dt, f.mode ? f.v : f.st > 0 ? 12 : 1.1); else f.amp += Math.min(goal - f.amp, dt * (f.st > 0 ? 2.6 : f.up * clamp(.55 + .75 * Math.sin(f.ph * 1.7 + f.seed * 30), .04, 1.3) * (G.hot > 0 ? 1.7 : 1)));
    /* ついばむ */
    f.cd -= dt; if (f.mode === 0 && awake && f.amp > .5) {
      if (f.st > 0) { f.st -= dt; const c = f.tc; if (!c.on) { f.st = 0; } else { const h = head(f), d = Math.hypot(c.x - h.x, c.y - h.y, c.z - h.z); if (d < .32) { const q = near(dt, 16); c.x += (h.x - c.x) * q; c.y += (h.y - c.y) * q; c.z += (h.z - c.z) * q; } if (d < .07) { f.food = c; api.bite(f); f.st = 0; f.cd = rnd(.15, 1.1); } } if (f.st <= 0) f.dE = f.dB = f.dY = 0; }
      else if (f.cd < 0) { f.cd = rnd(.10, .26); const h = head(f), hx = h.x, hy = h.y, hz = h.z; let b = null, bd = .52; for (const c of api.crumbs) if (c.on && !c.down && c.t >= 0) { const d = Math.hypot(c.x - hx, c.y - hy, c.z - hz); if (d < bd) { bd = d; b = c; } } if (b) { f.tc = b; f.st = .42; f.cd = .5; f.dE = clamp((b.y - hy) * 1.1, -.35, .35); f.dB = clamp((hy - b.y) * 1.3, -.5, .45); f.dY = clamp(wrap(Math.atan2(-(b.z - f.hz), b.x - f.hx) - f.yaw), -.8, .8); } }
    } else f.st = f.dE = f.dB = f.dY = 0;
    const to = (fl > f.turnAt ? PI * f.way : 0) + f.face * (fl > f.turnAt ? -1 : 1) + Math.sin(api.time * .23 + f.seed * 60) * .16 + (f.st > 0 ? f.dY : 0); let e = to - f.yaw; f.yaw += clamp(e * (f.st > 0 ? 9 : 2.2), -f.spin * (f.st > 0 ? 3 : 1), f.spin * (f.st > 0 ? 3 : 1)) * dt;
    const turning = Math.min(1, Math.abs(e) * .6); f.bend += ((f.hook + .10 * Math.sin(f.ph * .6) + (f.st > 0 ? f.dB : 0) - turning * .5) * ss(.12, .75, f.amp) - f.bend) * near(dt, f.st > 0 ? 14 : 3); f.ph += dt * (.75 + .5 * f.pace + 1.9 * fl);
    f.y = f.hy + f.amp / 2;
  };
  const eelShape = (r, snout) => b => { const prof = Array.from({ length: 61 }, (_, i) => { const h = i / 60 * LV; return r * (snout + (1 - snout) * ss(0, .10, h)) * (1 + .07 * Math.exp(-Math.pow((h - .13) / .07, 2))) * (1 - .10 * ss(.5, 2.4, h)); }); prof[0] = r * .22; b.body(prof, prof.map(v => v * .98), prof.map(v => v * .94), .5 - LV, 40, 10); b.eyes(.5 - .068, r * .26, r * .70, r * .50); const g = b.done(); g.translate(-.5, 0, 0); return g; };
  const EEL = { act: eelAct, wave: [0, 0], len: 1, lay: [1, 1], v: 0, spread: [0, 0, 0], fast: true, floor: true, sort: true, mat: { transparent: false, shininess: 30, specular: 0x1c2020 }, motion: MOVE };

  /* ── ハタタテハゼ ── 巣穴の上で流れに向かって止まり、背びれをぴっと立てる。驚くと頭から飛び込む */
  const dartAct = (f, dt, api) => {
    const { rnd, near } = api, h = f.home, fl = U.uFlow.value; if (f.pk !== G.n) { f.pk = G.n; if (G.dist(f) < 2.4) { f.lag = rnd(.03, .22); } } if (f.lag > 0 && (f.lag -= dt) <= 0) { f.mode = 1; f.tm = rnd(2.5, 6.5); f.dart = rnd(.8, 1.5); }
    const night = U.uDay.value < .4; if ((f.tm -= dt) < 0) { if (night) { f.mode = 1; f.tm = 2; } else if (f.mode === 1) { f.mode = 2; f.tm = rnd(1.4, 3.5); } else { f.mode = 0; f.tm = rnd(2, 5); f.ox = rnd(-.32, .32); f.oy = rnd(.42, .95); f.oz = rnd(-.18, .2); } }
    const s = fl > .3 + f.seed * .3 ? -1 : 1, w = api.time * (.8 + f.seed * .5) + f.seed * 30; let tx, ty, tz, v, k; if (f.mode === 0) api.seekFood(f, dt); else if (f.food) { f.food.by--; f.food = null; } if (f.food && Math.hypot(f.food.x - h[0], f.food.z - h[1]) > 1.1) { f.food.by--; f.food = null; }
    if (f.mode === 1) { const over = Math.hypot(f.x - h[0], f.z - h[1]) > .10 && f.y > f.g + .12; tx = h[0]; tz = h[1]; ty = over ? f.g + .16 : f.g - .62; v = 3.4 * f.dart; k = 11; } else if (f.mode === 2) { tx = h[0]; tz = h[1]; ty = f.g + .02; v = .35; k = 3; } else if (f.food) { tx = f.food.x - s * .4; ty = f.food.y; tz = f.food.z; v = 1.5; k = 5; } else { tx = h[0] + f.ox + s * .1 + Math.sin(w * .7) * .07; tz = h[1] + f.oz; ty = f.g + f.oy * (1 - .4 * fl) + Math.sin(w) * .05; v = .45 * api.gait(f, dt); k = 3; }
    const dx = tx - f.x, dy = ty - f.y, dz = tz - f.z, d = Math.hypot(dx, dy, dz) || .001, q = v * Math.min(1, d * 3) / d, a = near(dt, k); f.vx += (dx * q - f.vx) * a; f.vy += (dy * q - f.vy) * a; f.vz += (dz * q - f.vz) * a; f.x += f.vx * dt; f.y += f.vy * dt; f.z += f.vz * dt; if (f.food && Math.hypot(f.food.x - f.x - s * .42, f.food.y - f.y, f.food.z - f.z) < .16) api.bite(f);
    const yaw = s > 0 ? -.18 : PI + .18; const yr = clamp((yaw - f.yaw) * 2.6, -3.2, 3.2), adv = Math.abs(yr) * f.size * .33 * dt; api.curl(f, dt, clamp(yr * .5, -1.3, 1.3), f.size, .4); f.yaw += yr * dt; f.x += Math.cos(f.yaw) * adv; f.z -= Math.sin(f.yaw) * adv; const p = f.mode === 1 ? -1.25 : f.mode === 2 ? 1.15 : .16 + clamp(f.vy * .7, -.5, .5); f.pitch += (p - f.pitch) * near(dt, f.mode === 1 ? 9 : 3); f.amp += (.35 + Math.min(1, Math.hypot(f.vx, f.vy)) - f.amp) * near(dt, 5); f.ph += dt * (5 + 6 * f.amp); f.bend *= .95;
  };
  /* ── 共生ハゼとエビ ── ハゼは穴の口で見張り、エビは砂を運び出しては戻る。ハゼが逃げ込むとエビも引っ込む */
  const gobyAct = (f, dt, api) => {
    const { rnd, near } = api; if (f.pk !== G.n) { f.pk = G.n; if (G.dist(f) < 1.9) f.lag = rnd(.05, .2); } if (f.lag > 0 && (f.lag -= dt) <= 0) { f.mode = 1; f.tm = rnd(3, 6.5); } if ((f.tm -= dt) < 0) { if (U.uDay.value < .4) { f.mode = 1; f.tm = 2; } else if (f.mode === 1) { f.mode = 2; f.tm = rnd(1.5, 4); f.out = rnd(.10, .2); } else { f.mode = 0; f.tm = rnd(3, 9); f.out = rnd(.36, .52); } }
    const o = f.mode === 1 ? -.75 : f.out; f.at += (o - f.at) * near(dt, f.mode === 1 ? 10 : 1.6); const x = DEN[0] + .02 - f.at * .92, z = DEN[1] + f.at * .30, dive = Math.max(0, .12 - f.at); f.x = x; f.z = z; f.y = ground(x, z) + .085 - dive * .85; f.yaw = PI + .32 + Math.sin(api.time * .5) * .05; const g = ground(x - .3, z + .1) - ground(x + .3, z - .1); f.pitch = Math.atan2(g, .63) + .10 + dive * .7; f.amp = f.mode === 1 ? 1 : .10 + .12 * Math.max(0, Math.sin(api.time * .9)); f.ph += dt * (f.mode === 1 ? 20 : 4); G.watch = f.mode; G.gx = x;
  };
  const shrimpAct = (f, dt, api) => {
    const { rnd, near } = api; if (G.watch === 1) { f.mode = 1; f.tm = rnd(1.5, 3.5); } if ((f.tm -= dt) < 0) { f.mode = f.mode ? 0 : 1; f.tm = f.mode ? rnd(1.6, 4.5) : rnd(2.5, 6); f.out = rnd(.18, .42); }
    const o = f.mode ? -.55 : f.out + .03 * Math.sin(api.time * 5); f.at += clamp((o - f.at) * near(dt, G.watch === 1 ? 9 : 2.5), -dt * 2.6, dt * .34); const x = DEN[0] + .04 - f.at * .80, z = DEN[1] + .03 + f.at * .72, dive = Math.max(0, .10 - f.at); f.x = x; f.z = z; f.y = ground(x, z) + .070 - dive * .9; f.yaw = PI + .72 + .08 * Math.sin(api.time * 1.3); f.pitch = dive * .7 - .05; f.ph += dt * (f.mode ? 6 : 14); f.amp = .4;
  };
  const kinds = {
    garden: { ...EEL, name: 'チンアナゴ', note: '最大約40cm。巣穴に体を残し、流れてくるプランクトンを食べる', n: NC, dot: '#f4f1e6', init: eelInit(0), shape: eelShape(.066, .62), part: [30, 3, 0, 0, 0, 5], iris: 'vec3(.80,.78,.66)',
      skin: `float h=u*${LV.toFixed(1)}, as=asin(clamp(v,-1.,1.))/3.1416; col=mix(vec3(.80,.78,.70),vec3(.70,.67,.57),sm(.1,.95,v)); vec2 q=vec2(h*27.+seed*50.,as*7.+.5),ci=floor(q),cf=fract(q); float dots=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=vec2(float(i),float(j)),s=ci+c; float a=fract(sin(dot(s,vec2(12.99,78.23)))*43758.55),b=fract(sin(dot(s,vec2(39.35,11.13)))*43758.55); dots=max(dots,sm(.12,-.04,length(c+vec2(a,b)*.75+.12-cf)-.17-.20*fract(a*7.3))*step(.16,b)); }
        dots*=sm(1.3,.5,fwidth(q.x))*sm(.012,.03,h); col=mix(col,vec3(.055,.045,.045),dots*.88); float b1=length(vec2((h-.285)*11.,(v+.05)*.95)), b2=length(vec2((h-.98-.14*seed)*8.,(v+.1)*.85)); float wob=.10*sin(h*60.+v*5.); col=mix(col,vec3(.018,.015,.018),max(sm(1.05,.85,b1+wob),sm(1.05,.85,b2+wob))); col=mix(col,vec3(.05,.04,.04),sm(.20,.05,abs(v+.42-h*5.5))*sm(.085,.065,h)*.8); sheen=.35;` },
    splendid: { ...EEL, name: 'ニシキアナゴ', note: '最大約40cm。オレンジと白のしま。チンアナゴより少し細い', n: NN, dot: '#ff9c3a', init: eelInit(NC), shape: eelShape(.052, .52), part: [30, 3, 0, 0, 0, 5], iris: 'vec3(.85,.66,.30)',
      skin: `float h=u*${LV.toFixed(1)}, t=h*7.2+.10+.10*sin(h*3.+seed*20.), f=abs(fract(t)-.5)*2.+.05*sin(v*4.+t*9.); float wh=sm(.46,.58,f)*sm(.09,.13,h); col=mix(mix(vec3(.90,.36,.030),vec3(.78,.25,.015),sm(.0,.9,v)),vec3(.86,.85,.80),wh); col=mix(col,col*vec3(.62,.45,.35),sm(.14,.0,abs(f-.50))*.55*sm(.09,.13,h)); col=mix(col,vec3(.92,.62,.22),sm(.10,.02,h)*.6); col=mix(col,vec3(.16,.06,.02),sm(.20,.05,abs(v+.42-h*6.))*sm(.075,.055,h)*.8); sheen=.35;` },
    dart: { name: 'ハタタテハゼ', note: '約9cm。背びれの先が長くのび、驚くと巣穴に飛び込む', n: 3, len: .92, lay: [1, 1], v: .4, spread: [0, 0, 0], low: .7, wave: [.08, .06], dot: '#ff6a4a', part: [44, 4, .12, .22, .15, 11], iris: 'vec3(.20,.35,.55)', act: dartAct,
      init(f, i) { f.home = DARTS[i]; f.g = ground(...f.home); f.size = [.92, .84, .95][i]; f.mode = 0; f.tm = 2 + i; f.ox = .1 - i * .1; f.oy = .55 + i * .12; f.oz = 0; f.lag = 0; f.pk = 0; f.x = f.home[0] + f.ox; f.y = f.g + f.oy; f.z = f.home[1]; f.yaw = 0; },
      motion: 'if(aK.z>1.5&&aK.z<2.5&&position.y>.0&&position.x>.10){ float k=.5+.5*sin(aI.y*.21+aI.x*30.); k=k*k*k; transformed.x-=aK.y*aK.y*.17*(1.-k); transformed.y-=aK.y*aK.y*.14*(1.-k); }',
      shape(b, F) { b.body([.016, .052, .070, .076, .077, .074, .068, .058, .046], [.016, .048, .066, .074, .076, .074, .068, .056, .044], [.014, .038, .046, .048, .046, .042, .034, .022, .012], -.30, 24, 12); b.fin(F.TAIL, [-.29, .045, 0], [-.29, -.045, 0], [-.48, -.085, 0], [-.48, .085, 0], .05, 8, 4); b.fin(F.FIN, [.215, .068, 0], [.190, .073, 0], [.105, .47, 0], [.110, .475, 0], 0, 3, 9); b.fin(F.FIN, [.185, .073, 0], [.11, .075, 0], [.04, .13, 0], [.145, .20, 0], 0, 5, 4); b.fin(F.FIN, [.085, .075, 0], [-.26, .052, 0], [-.35, .125, 0], [.03, .150, 0], .06, 14, 4); b.fin(F.FIN, [.02, -.074, 0], [-.26, -.050, 0], [-.35, -.120, 0], [-.03, -.142, 0], .06, 12, 4); F.pair(b, [.22, .0, .045], [.215, -.045, .043], [.09, -.07, .09], [.09, .02, .10]); F.pair(b, [.21, -.065, .015], [.18, -.068, .015], [.07, -.115, .02], [.10, -.12, .02]); b.eyes(.405, .018, .034, .031); return b.done(); },
      skin: `float s=part<.5?u:u/.80; vec3 fr=vec3(.86,.82,.70), re=vec3(.86,.12,.035); col=mix(fr,vec3(.92,.50,.26),sm(.44,.60,s)); col=mix(col,re,sm(.55,.78,s)); col=mix(col,vec3(.36,.02,.03),sm(.86,1.08,s)); col=mix(col,vec3(.88,.70,.16),sm(.20,.04,s)*sm(-.4,.4,v)*step(part,.5)*.9); sheen=.7; glow=re*.10*sm(.55,.78,s);
        if(part>.5){ if(part<1.5){ col=mix(vec3(.62,.05,.03),vec3(.10,.015,.02),sm(.25,.75,v)); col=mix(col,vec3(.85,.25,.06),sm(.10,.03,abs(abs(w-.5)-.26))*.8); alpha=.92; } else if(part<2.5){ if(s<.52&&vK.w<1.1&&v>-.5&&u<.42){ col=mix(vec3(.90,.88,.76),vec3(.92,.80,.35),v); col=mix(col,vec3(.75,.12,.08),sm(.25,.05,w)*.6); alpha=.95; } else { col=mix(col,vec3(.10,.10,.05),sm(.62,.80,v)*.6); alpha=.86*ray+.1; } } else { col=vec3(.86,.86,.80); alpha=.28*ray; } }` },
    goby: { name: 'ダテハゼ', note: 'テッポウエビの巣穴にすみ、入口で見張りをする', n: 1, len: .95, lay: [0, 0], v: .2, spread: [0, 0, 0], fast: true, wave: [.06, .04], dot: '#e0a68c', part: [40, 4, .25, .27, -.35, 11], iris: 'vec3(.62,.40,.16)', act: gobyAct, init(f) { f.size = .95; f.mode = 0; f.tm = 5; f.out = f.at = .46; f.lag = 0; f.pk = 0; },
      shape(b, F) { b.body([.022, .070, .088, .088, .084, .078, .066, .052, .042], [.026, .062, .074, .074, .070, .064, .056, .046, .038], [.028, .064, .072, .068, .062, .052, .040, .025, .013], -.28, 22, 14); b.fin(F.TAIL, [-.27, .042, 0], [-.27, -.040, 0], [-.45, -.080, 0], [-.45, .085, 0], .12, 9, 5); b.fin(F.FIN, [.17, .086, 0], [.0, .082, 0], [-.06, .19, 0], [.10, .235, 0], .10, 8, 4); b.fin(F.FIN, [-.03, .080, 0], [-.23, .052, 0], [-.31, .135, 0], [-.07, .175, 0], .06, 9, 4); b.fin(F.FIN, [-.05, -.066, 0], [-.23, -.044, 0], [-.30, -.09, 0], [-.09, -.12, 0], .05, 7, 3); F.pair(b, [.21, .0, .066], [.20, -.055, .062], [.04, -.075, .13], [.05, .04, .14]); F.pair(b, [.22, -.066, .02], [.18, -.068, .03], [.09, -.085, .07], [.15, -.09, .08]); b.eyes(.365, .070, .034, .030); return b.done(); },
      skin: `float s=part<.5?u:u/.78; col=mix(vec3(.74,.66,.56),vec3(.56,.46,.37),sm(.0,.95,v)); float t=(s+.05*v-.10)*5.2, bd=sm(.30,.20,abs(fract(t)-.5))*sm(.05,.12,s); col=mix(col,vec3(.40,.13,.065),bd*(.80-.2*sm(-.2,-.9,v))); vec2 q=vec2(u*46.,v*5.); q.x+=.5*mod(floor(q.y),2.); col=mix(col,vec3(.80,.40,.14),sm(.34,.2,length(fract(q)-.5))*sm(.34,.24,u)*.7); sheen=.45;
        if(part>.5){ vec2 r=vec2(w*9.,v*5.); r.x+=.5*mod(floor(r.y),2.); float d=sm(.30,.16,length(fract(r)-.5)); col=mix(vec3(.86,.64,.44),vec3(.70,.18,.07),d*.85); alpha=part>2.5?.40*ray:mix(.95,.70,v)*ray+.12; }` },
    pistol: { name: 'ニシキテッポウエビ', note: '約4〜5cm。巣穴を掘り、ハゼといっしょに暮らす。赤い触角', n: 1, len: .50, lay: [0, 0], v: .1, spread: [0, 0, 0], fast: true, wave: [0, .01], part: [20, 1, 0, 0, 0, 5], iris: 'vec3(.05)', act: shrimpAct, init(f) { f.size = .50; f.mode = 0; f.tm = 6; f.out = f.at = .34; },
      shape(b, F) { const bow = u => u < .34 ? 0 : .02 - .10 * Math.pow((u - .34) / .66, 2); b.body([.020, .070, .095, .100, .096, .088, .076, .060, .036], [.016, .060, .080, .076, .060, .052, .046, .036, .022], [.016, .060, .080, .084, .080, .072, .060, .044, .028], -.36, 30, 12, bow); b.fin(F.TAIL, [-.35, -.07, -.03], [-.35, -.07, .03], [-.48, -.09, .10], [-.48, -.09, -.10], .15, 6, 3); b.eyes(.44, .055, .026, .018);
        for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = .22 - i * .07; b.hair(F.LEG, [[x, -.05, .05 * s], [x + .04 - i * .03, -.03, .15 * s], [x + .05 - i * .045, -.13, .20 * s]], .013); } b.hair(F.PEC, [[.48, .02, .02 * s], [.62, .12, .10 * s], [.78, .14, .22 * s], [.95, .06, .34 * s], [1.05, -.02, .42 * s]], .009); b.hair(F.PEC, [[.48, .03, .012 * s], [.58, .10, .04 * s], [.66, .14, .08 * s]], .008);
          const k = s > 0 ? 1.25 : .85; b.hair(F.LEG, [[.32, -.02, .07 * s], [.40, -.03, .14 * s], [.46, -.05, .15 * s]], .022); for (const y of [0, .026, -.026]) b.hair(F.LEG, [[.43, -.05 + y * .6, .15 * s], [.52, -.045 + y, .15 * s], [.62, -.045 + y, .14 * s], [.72, -.055 + y * .4, .12 * s]], .050 * k); } return b.done(); },
      skin: `col=mix(vec3(.80,.70,.42),vec3(.66,.52,.26),sm(.0,.9,v)); float m=sin(u*33.+sin(v*3.)*1.2)+.5*sin(u*71.+v*4.); col=mix(col,vec3(.30,.12,.08),sm(.15,.55,m)*.85); float ab=sm(.36,.40,u); col*=1.-.35*ab*sm(.80,.98,fract(u*10.)); sheen=.8; if(part>.5){ col=mix(vec3(.76,.62,.34),vec3(.34,.13,.08),step(.5,fract(u*9.+v*2.))); if(part>2.5&&part<3.5)col=vec3(.80,.09,.05); alpha=1.; }` }
  };
  Tanks.add({ key: 'eels', name: 'チンアナゴの砂地', sub: '押すと、いっせいに引っ込む', hint: 'アナゴを押すと、近い順に砂へ引っ込みます。上のほうを押すと餌が流れてきます。', W, D, SURF: 6, top: 3.45, base: .08, eyeY: 2.95, feedY: 2.6, zBack: -2.8, ground, build, kinds, exposure: 1.08, bloom: .36, tools: { flow: '流れ' },
    water: { night: [.007, .016, .075], low: [.040, .22, .36], high: [.09, .42, .62] }, back: { low: [.050, .26, .42], high: [.07, .42, .78], glow: [.10, .20, .18], nightLow: [.005, .012, .06], nightHigh: [.018, .055, .23] }, fog: { far: .55, haze: .22, side: .8 } });
})();
