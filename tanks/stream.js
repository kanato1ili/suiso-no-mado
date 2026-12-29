/* 日本の清流。初夏の川の中。左が上流で、流れはいつも右へ。魚は上流を向いて同じ場所にとどまる（1 = およそ14cm） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise } = Tank, W = 13, D = 6.5, X = W / 2, Z = D / 2, SURF = 4.2, TAU = Math.PI * 2, PI = Math.PI, DROPS = 8, BASE = .22;
  const ground = (x, z) => { const b = clamp((Z - z) / D, -.6, 1); return .26 + b * Math.abs(b) * .75 + (noise(x * .6 + 9, 1, z * .7) - .5) * .30 + (noise(x * 2.3, 5, z * 2.3) - .5) * .08; };
  const env = {};   // 開くたびに build が入れ直す
  /* 石の上に乗った高さ */
  const height = (x, z) => { let y = ground(x, z); for (const s of env.stones) { const a = (x - s.x) / s.rx, b = (z - s.z) / s.rz, q = 1 - a * a - b * b; if (q > 0) y = Math.max(y, s.y + s.ry * Math.sqrt(q)); } return y; };

  /* なめらかなノイズ。sin を使う作り方は、GPU によって升目の境で値が合わず四角い継ぎ目が出るので、掛け算だけで乱す */
  const NOISE = 'varying vec3 vO; float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}\n';
  const stoneMat = (key, color, m) => Tank.aqua(new THREE.MeshPhongMaterial(m), { key, fhead: NOISE, vhead: 'varying vec3 vO;\n', shape: 'vO=position;', color });

  function build(k, api) {
    const { scene, U, add, many, aqua, rocks, rnd, lin, N, blade, join, turn, leafMat, tone, flat, VS, OUT, smooth } = k, A = X + 5; env.stones = [];
    U.uFlow.value = BASE;
    /* 川底。砂と細かな砂利 */
    { const g = new THREE.PlaneGeometry(A * 2, D + 3.8, 170, 80); g.rotateX(-PI / 2); g.translate(0, 0, 1.9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals();
      add(g, stoneMat('bed', `float best=9.,id=0.; vec2 gq=vO.xz*11.+n3(vO*3.)*.7,gi=floor(gq),gf=fract(gq); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=vec2(float(i),float(j)),h=fract(sin(vec2(dot(gi+c,vec2(127.1,311.7)),dot(gi+c,vec2(269.5,183.3))))*43758.5453); float d=length(c+h-gf); if(d<best){best=d;id=h.x;} }
        float fine=sm(.7,.2,fwidth(gq.x)+fwidth(gq.y)*.5),gd=mix(.8,sm(.72,.12,best),fine); id=mix(.5,id,fine); float big=n3(vO*1.7),gr=n3(vO*41.); vec3 pb=id<.3?vec3(.25,.27,.26):id<.6?vec3(.37,.33,.26):id<.85?vec3(.21,.23,.20):vec3(.52,.50,.45);
        diffuseColor.rgb=mix(vec3(.36,.32,.23)*(.75+.5*gr),pb,sm(.38,.60,big+gr*.12))*(.42+.68*gd); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.16,.05),sm(.45,.8,n3(vO*2.6+5.))*.45);`, { shininess: 10, specular: 0x1a1c1a }), 2); }

    /* 川石。丸くすり減った形。上の面に藻が付き、アユの食べたあと（はみ跡）が残る */
    { const ROCKY = `float a1=n3(vW*2.6),a2=n3(vW*9.),a3=n3(vW*34.),ba=n3(vec3(vW.x*1.5+vW.z,vW.y*7.+a1*2.,vW.z*2.)); float fine=sm(.7,.15,fwidth(vW.x*34.)); vec3 no=normalize(vO); diffuseColor.rgb*=.34+.34*a1+.30*a2; diffuseColor.rgb*=1.+(a3-.5)*1.1*fine; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.7+.05,sm(.62,.70,ba)*.30);
        float al=sm(.10,.75,no.y+(a1-.5)*.9)*sm(.25,.55,a2*.5+a1*.6); vec3 film=mix(vec3(.085,.095,.020),vec3(.20,.17,.045),a2);
        vec2 q=mat2(.86,.5,-.5,.86)*vW.xz*vec2(5.2,2.1)+vec2(0.,a1); vec2 id=floor(q),f=fract(q)-.5; float h=fract(sin(dot(id,vec2(12.99,78.2)))*43758.5),mk=sm(.30,.16,abs(abs(f.x)-.16)*3.4+pow(abs(f.y)*1.7+.001,2.2)*.75)*step(.52,h)*sm(.45,.7,no.y); al*=1.-.80*mk; diffuseColor.rgb=mix(diffuseColor.rgb,film,al*.86);
        float a4=n3(vW*17.),mo=sm(.50,.60,n3(vW*1.35+7.)+no.y*.14+(a2-.5)*.26+(a4-.5)*.16+(a3-.5)*.14*fine)*sm(.05,.5,no.y); vec3 mc=mix(vec3(.030,.060,.014),vec3(.115,.185,.040),a4*.6+a2*.4)*(.50+1.0*mix(.5,a3,fine)); mc=mix(mc,vec3(.17,.14,.05),sm(.60,.78,a1*.5+a4*.5)*.5); diffuseColor.rgb=mix(diffuseColor.rgb,mc,mo*.92);`;
      const mat = stoneMat('river', ROCKY, { shininess: 12, specular: 0x0e1010 }), geo = (det, kk) => { const g = new THREE.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const a = p.getX(i), b = p.getY(i), c = p.getZ(i), d = 1 + (noise(a * 1.2 + kk, b * 1.2, c * 1.2) - .5) * .52 + (noise(a * 2.8 + kk, b * 2.8 + 4, c * 2.8) - .5) * .16; p.setXYZ(i, a * d, b * d, c * d); } g.computeVertexNormals(); smooth(g); return g; };
      const cols = ['#8d938f', '#6f7a7c', '#a49c8a', '#5b6a66', '#b9b4a6', '#7d7466', '#8b8f98'].map(lin), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler();
      const put = (g, l) => { const o = new THREE.InstancedMesh(g, mat, l.length); l.forEach((s, i) => { E.set(s.tx || 0, s.ry, s.tz || 0); o.setMatrixAt(i, M.compose(new THREE.Vector3(s.x, s.y, s.z), Q.setFromEuler(E), new THREE.Vector3(s.rx, s.h, s.rz))); o.setColorAt(i, cols[Math.floor(rnd(cols.length))].clone().multiplyScalar(rnd(.75, 1.15))); }); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; scene.add(o); };
      const big = [[-4.7, -.5, 1.05, .72], [-2.6, .55, .78, .50], [-3.3, -1.7, .95, .85], [-.9, -.9, .92, .62], [.75, .75, .66, .42], [1.9, -1.5, 1.15, .95], [3.3, .2, .86, .60], [5.1, -.8, 1.10, .82], [4.6, 1.35, .50, .36], [-5.7, 1.2, .62, .44], [-1.2, 1.75, .42, .28], [6.6, .7, .8, .6], [-6.9, -1.5, 1.2, 1.1], [.2, -2.5, 1.0, 1.0], [3.7, -2.6, .9, 1.05], [-8.6, .2, 1.1, .8], [8.8, -1.2, 1.3, 1.0], [-5.2, -2.7, .9, .9], [6.2, -2.7, 1.0, 1.1]];
      const L = big.map(([x, z, r, h]) => { const rz = r * rnd(.72, .9), y = ground(x, z) + h * .38; env.stones.push({ x, y, z, rx: r, ry: h, rz }); rocks.push([x, y, z, (r + h) * .5]); return { x, y, z, rx: r, rz, h, ry: (x * 7.3 + z * 3.1) % .5 }; }); put(geo(9, 2), L);
      const mid = []; for (let i = 0; i < N(120); i++) { const x = rnd(-X - 2, X + 2), z = rnd(-Z + .1, Z + 1.6), r = rnd(.12, .36); if (env.stones.some(s => s.rx > .4 && Math.hypot(s.x - x, s.z - z) < s.rx * .8)) continue; const h = r * rnd(.5, .75), y = ground(x, z) + h * .35; if (r > .2 && z < Z) env.stones.push({ x, y, z, rx: r * .92, ry: h, rz: r * .85 }); mid.push({ x, y, z, rx: r, rz: r * rnd(.7, .95), h, ry: rnd(TAU), tx: rnd(-.15, .15) }); } put(geo(4, 5), mid);
      const s = []; for (let i = 0; i < N(760); i++) { const x = rnd(-X - 2.4, X + 2.4), z = rnd(-Z + .1, Z + 2.2); if (noise(x * 1.1, 8, z * 1.1) < rnd(.25, .6)) continue; const r = rnd(.03, .11); s.push({ x, y: ground(x, z) + r * .25, z, rx: r, rz: r * rnd(.7, 1), h: r * rnd(.45, .8), ry: rnd(TAU) }); } put(geo(1, 9), s);
      // 石の苔（ヤナギゴケの仲間）。細い枝が流れの向きにそろって寝る
      const tuft = join(Array.from({ length: 6 }, (_, i) => { const y = rnd(.42, .62), z = rnd(.7, 1.05); return turn(blade(2, rnd(.085, .130), t => [0, y * t - .22 * t * t, t * z, 1 - t * .75]), 1.571 + (i / 5 - .5) * 2.1); })), c = tone('#22401a', '#66802f'), l = []; for (const st of env.stones.slice(0, 19)) { if (noise(st.x * 1.7, 2, st.z) < .36) continue; for (let i = 0; i < N(260); i++) { const a = rnd(TAU), q = Math.sqrt(rnd()) * .90, x = st.x + Math.cos(a) * q * st.rx, z = st.z + Math.sin(a) * q * st.rz; if (noise(x * 2.4, 6, z * 2.4) < rnd(.40, .54)) continue; l.push({ x, y: st.y + st.ry * Math.sqrt(1 - q * q) - .03, z, s: rnd(.11, .24), ry: rnd(-.5, .5), rz: rnd(-.25, .25) - q * .4 * Math.cos(a), c: c() }); } }
      many(tuft, leafMat('moss', 'diffuseColor.rgb*=.50+.75*vH;', .26), l, 2); }

    /* 向こう岸。水の色の奥に、石と草の緑がぼんやり */
    { const b = flat(new THREE.PlaneGeometry(36, 8), VS, k.BACK + `void main(){ vec3 c=back(vP); vec2 q=vP.xy; float y=clamp(vP.y/uBox.y,0.,1.); float n1=texture2D(uCaus,q*vec2(.018,.030)+.13).r,n2=texture2D(uCaus,q*vec2(.047,.060)+.51).r,n=n1*.6+n2*.5; float bank=sm(2.7,1.0,vP.y+(n-.4)*2.4+sin(q.x*.9)*.35); float st=sm(.10,.75,texture2D(uCaus,q*vec2(.030,.055)+.7).r+n1*.4);
        c=mix(c,mix(uN0*1.2,mix(vec3(.020,.058,.036),vec3(.095,.145,.062),st),uDay),bank*.80); float gl=sm(.35,1.,y)*sm(.06,.55,n2+n1*.4); c+=mix(uN1*.35,vec3(.24,.36,.045),uDay)*gl; float sh=texture2D(uCaus,vec2((q.x-q.y*.25)*.05+uT*.003,.4)).r; c*=1.+.35*sh*y; c=mix(c,mix(uN1*1.1,uB1*.95+uBg*.85*exp(-(vP.x+.6)*(vP.x+.6)/10.2),uDay),sm(2.7,3.95,vP.y)); gl_FragColor=vec4(c,1.);` + OUT); b.position.set(0, 3.6, -Z - .2); b.renderOrder = -3; b.material.depthWrite = false; }
    /* 水面。流れの筋がきらめき、木々の緑と空がにじむ。食いついたところに輪が広がる */
    const drop = Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 9, 0)); let di = 0; const ring = env.ring = (x, z, a) => { drop[di++ % DROPS].set(x, z, 0, a); };
    { const f = flat(new THREE.PlaneGeometry(A * 2 + 8, D + 6), VS, `uniform vec4 uDrop[${DROPS}]; void main(){ vec2 q=vP.xz; float go=uT*.16+uDrift*1.1; float wob=sin(q.x*1.3+q.y*2.1+uT*.7)*.05; float a=texture2D(uCaus,vec2(q.x*.055-go*.075,q.y*.34+wob)).r,b=texture2D(uCaus,vec2(q.x*.16-go*.20,q.y*.62-wob)+.4).r,c1=texture2D(uCaus,vec2(q.x*.35-go*.42,q.y*.95+wob)+.7).r,l=texture2D(uCaus,vec2(q.x*.022-uT*.0008,q.y*.05)+.2).r;
        float rg=0.; for(int i=0;i<${DROPS};i++){ vec4 d=uDrop[i]; float r=length(q-d.xy-vec2(d.z*.30,0.)),e=r-d.z*.62; rg+=d.w*(exp(-e*e*150.)-.7*exp(-(e+.13)*(e+.13)*150.))*exp(-d.z*1.3); }
        float w=clamp(a*.75+b*.55+c1*.30,0.,1.5),sky=sm(.05,.42,l+a*.25); vec3 deep=mix(vec3(.055,.120,.075),vec3(.17,.33,.075),sm(.10,.6,b+l*.5)); vec3 d=mix(deep,vec3(.92,1.06,.90),clamp(sm(.22,1.05,w)*(.45+.65*sky)+sky*.10,0.,1.)),n=mix(vec3(.008,.016,.026),vec3(.10,.17,.26),sm(.25,1.2,w)*(.4+.6*sky));
        vec3 c=mix(n,d,uDay)*(1.+rg*1.5)+vec3(.55,.62,.5)*max(rg,0.)*mix(.22,1.,uDay); float far=clamp((uBox.z-vP.z)/uBox.w,0.,1.2); c=mix(c,mix(uN1*1.1,uB1*.95+uBg*.85*exp(-(vP.x+.6)*(vP.x+.6)/10.2),uDay),sm(.45,1.02,far)); gl_FragColor=vec4(c,1.);` + OUT, { side: THREE.DoubleSide, uniforms: { ...U, uDrop: { value: drop } } }); f.rotation.x = -PI / 2; f.position.set(0, SURF, 1.5); f.renderOrder = -2; f.material.depthWrite = false; }
    /* 川べりの木の葉。姿は見せず、まだらな影だけを水の中へ落とす */
    { const list = []; for (let i = 0; i < N(300); i++) { const x = rnd(-X - 1, X + 1), z = rnd(-Z - 1.5, Z + 1.5); if (noise(x * .5, 3, z * .55) < .44) continue; list.push({ x, y: rnd(5.0, 5.7), z, s: rnd(.24, .55), rx: rnd(-.5, .5), ry: rnd(TAU) }); } const g = new THREE.CircleGeometry(1, 6); g.rotateX(-PI / 2); const m = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false });
      const dm = Tank.depth({ key: 'canopy', move: ' wp.x+=sin(uT*.9+wp.z*1.3+wp.x*.7)*.07; wp.z+=cos(uT*.7+wp.x)*.05;' }); many(g, m, list, 1, dm); }

    /* バイカモと、細長い葉の水草。根元から流れに沿って伸び、波のように体をくねらせる */
    const STREAM = 'vV=aV; vH=aH; vR=fract(sin(dot(instanceMatrix[3].xz,vec2(12.99,78.23)))*4375.85); { float sd=instanceMatrix[3].x*3.7+instanceMatrix[3].z*2.3,s=position.x,f=uFlow; transformed.y+=(.30+.26*sin(sd*7.))*(1.-exp(-s*3.4))*(1.-.42*f)+.05*s; float w=uT*(2.0+2.6*f)-s*(5.2+f*2.)+sd*3.; transformed.y+=s*(.050+.02*sin(sd))*sin(w)*(1.-.25*f); transformed.z+=s*.085*sin(w*.73+sd*2.)+s*s*.05*sin(uT*.6+sd); transformed.x-=.10*s*s*(1.-f); }';
    const PUSH = ' { vec3 d=wp.xyz-uTouch.xyz; d.z*=.55; float f=exp(-dot(d,d)*1.5)*uTouch.w*min(aH*1.6,1.); wp.xyz+=normalize(d+vec3(.001,0.,0.))*f*.30; }';
    const trail = (key, color, leaf) => aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 20, specular: 0x030503 }), { vhead: k.lv.vhead, fhead: k.lv.fhead, key, shape: STREAM, move: PUSH, leaf, color });
    const trailD = Tank.depth({ key: 'trail', vhead: 'attribute float aH; attribute vec2 aV; varying vec2 vV; varying float vH,vR;\n', shape: STREAM, move: PUSH });
    { // aV=(種類, 明るさ)。種類 0=茎と葉, 1=花びら, 2=花の芯
      const strand = flowers => { const p = [], h = [], v = [], idx = [], tri = (a, b, c, s, t, q) => { const o = p.length / 3; for (const e of [a, b, c]) { p.push(...e); h.push(s); v.push(t, q); } idx.push(o, o + 1, o + 2); }, ns = 26;
        for (let i = 0; i < ns; i++) { const s = i / ns, e = (i + 1) / ns, w = .010 * (1 - s * .6); for (const [dy, dz] of [[w, 0], [0, w]]) { tri([s, -dy, -dz], [e, -dy, -dz], [s, dy, dz], s, 0, .30); tri([e, -dy, -dz], [e, dy, dz], [s, dy, dz], s, 0, .30); } }
        // 節ごとに2枚。1枚の葉が3本、さらに3本ずつの糸に裂けて、流れに寝る
        for (let i = 0; i < 20; i++) for (const sd of [0, 1]) { const s = .035 + .945 * Math.pow((i + rnd(.5)) / 20, .94), L = .168 * (1 - .45 * Math.pow(s, 4)) * rnd(.65, 1.2), a = i * 2.4 + sd * PI + rnd(-.5, .5), ca = Math.cos(a), sa = Math.sin(a), P = (u, o, w) => [s + u * L, (ca * o - sa * w) * L, (sa * o + ca * w) * L], th = (A, B, w, q) => tri([A[0], A[1] - w, A[2] - w * .5], [A[0], A[1] + w, A[2] + w * .5], B, s, 0, q), f1 = P(.26, .13, 0); th([s, 0, 0], f1, .0040, .45); for (const q of [-1, 0, 1]) { const f2 = P(.26 + rnd(.26, .40), .13 + rnd(.02, .12), q * .13 + rnd(-.04, .04)); th(f1, f2, .0036, rnd(.45, .8)); for (let j = 0; j < 3; j++) th(f2, P(rnd(.86, 1.35), .20 + rnd(-.14, .16), q * .20 + (j - 1) * .10 + rnd(-.05, .05)), .0032, rnd(.6, 1.35)); } }
        if (flowers) for (const s of [.42, .60, .76, .90]) { const cy = .075, cx = s + .02; tri([s - .004, 0, 0], [s + .004, 0, 0], [cx, cy, .012], s, 0, 1); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU, r = .033, P = (q, rr, up) => [cx + Math.cos(a + q) * rr, cy + Math.sin(a + q) * rr * .80 + up * .5, .012 + up - Math.sin(a + q) * rr * .55]; const o = P(0, 0, 0), l1 = P(-.52, r * .8, .010), r1 = P(.52, r * .8, .010), t1 = P(-.22, r * 1.12, .012), t2 = P(.22, r * 1.12, .012); tri(o, l1, r1, s, 1, 1); tri(l1, t1, r1, s, 1, 1.05); tri(t1, t2, r1, s, 1, 1.05); } for (let j = 0; j < 5; j++) { const a = j / 5 * TAU, b = a + 1.257, r = .0135, C = q => [cx + Math.cos(q) * r, cy + .006 + Math.sin(q) * r * .8, .022 - Math.sin(q) * r * .55]; tri([cx, cy + .008, .025], C(a), C(b), s, 2, 1); } }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 2)); g.setIndex(idx); g.computeVertexNormals(); const n = g.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, n.getX(i) * .3, .8, n.getZ(i) * .3 + .5); return g; };   // 細い葉は、束として上から照らす
      const m = trail('baika', 'if(vV.x<.5){ diffuseColor.rgb*=vV.y*(.42+.78*vH)*(.72+.5*vR); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.105,.085,.030)*vV.y,sm(.55,.0,vH)*(.25+.5*vR)); } else if(vV.x<1.5){ diffuseColor.rgb=vec3(.47,.49,.45); } else { diffuseColor.rgb=vec3(.78,.52,.04); }', .38), c = tone('#2c5a20', '#668f38'), plain = [], bloom = [];
      for (const [x, z, n, len, sp] of [[-5.4, .35, 24, 2.2, .50], [-1.75, -.25, 28, 2.5, .62], [2.4, .75, 18, 1.8, .42], [4.2, -1.7, 20, 2.5, .6], [-8.2, -1.2, 14, 2.6, .5], [-2.3, -2.4, 14, 2.4, .5]]) for (let i = 0; i < N(n); i++) { const a = rnd(TAU), r = Math.sqrt(rnd()) * sp, px = x + Math.cos(a) * r * .8, pz = z + Math.sin(a) * r, s = len * rnd(.62, 1.1); (i % 3 === 0 ? bloom : plain).push({ x: px, y: ground(px, pz) - .02, z: pz, s, ry: rnd(-.16, .16), c: c() }); }
      many(strand(true), m, bloom, 2); many(strand(false), m, plain, 3, trailD);
      // セキショウモのような細長い葉。1枚ごとにねじれ、古い葉は茶色くなる
      const rib = ph => { const g = { p: [], h: [], v: [], idx: [] }, n = 24; for (let i = 0; i <= n; i++) for (let j = 0; j < 3; j++) { const t = i / n, a = ph + 1.5 * Math.sin(t * 2.8 + ph * 2) + .5 * t, w = (j - 1) * .017 * Math.min(1, .55 + t * 3) * (1 - Math.pow(t, 6) * .92); g.p.push(t, w * Math.sin(a) + (j === 1 ? .0025 : 0), w * Math.cos(a) + .05 * t * t * Math.sin(ph * 3)); g.h.push(t); g.v.push(j / 2, t); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; g.idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } return join([g]); }, rc = tone('#37601f', '#7f9a3c'), G = [.3, 1.4, 2.6].map(rib), L = [[], [], []]; for (const [x, z, n, len] of [[.4, -1.7, 34, 2.7], [5.9, .1, 26, 2.2], [-4.2, -1.2, 24, 2.5], [7.4, -1.8, 20, 2.6]]) for (let i = 0; i < N(n * 1.5); i++) { const px = x + rnd(-.38, .38), pz = z + rnd(-.5, .5), s = len * rnd(.35, 1.12); L[i % 3].push({ x: px, y: ground(px, pz) - .02, z: pz, s, w: s * rnd(.7, 1.25), ry: rnd(-.18, .18), c: rc() }); }
      const rm = trail('ribbon', 'float ls=sin(vV.x*31.)*.5+.5,od=sm(.62,.95,vR+vV.y*.22+.10*sin(vV.y*37.+vR*40.)); diffuseColor.rgb*=(.45+.65*vV.y)*(.88+.16*ls)*(.75+.45*vR); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.35,sm(.12,.02,abs(vV.x-.5))*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.125,.045),od*.65);', .34); G.forEach((g, i) => many(g, rm, L[i], 3, trailD)); }

    /* 流れてくるもの: 細かなごみ・泡・若葉 */
    const drift = (n, lo, hi, size, sp, al, fs) => k.pts(N(n), () => [rnd(-X - 2, X + 2), rnd(lo, hi), rnd(-Z + .4, Z - .1)], `void main(){vec3 p=position;float L=uBox.x*2.+4.;p.x=mod(p.x+uBox.x+2.+(uT*${sp.toFixed(2)}+uDrift*2.2)*(.7+.6*aR),L)-uBox.x-2.;p.y+=sin(uT*(.6+aR)+aR*40.)*.07;p.z+=cos(uT*.7+aR*60.)*.06;p.y=min(p.y,uBox.y-.03);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=${size}*(.5+aR)*uScale/-m.z;vA=${al}*(.4+.6*fract(aR*17.));}`, fs);
    drift(230, .4, SURF - .1, '.017', .42, '.42', 'void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.4,.55,.8),vec3(.95,1.,.80),uDay),sm(.5,.1,d)*vA);}'); drift(90, SURF - .75, SURF - .04, '.050', .62, '.75', k.bubbleShader);
    { const LV = k.lv, g = join([blade(5, .20, t => [0, .05 * Math.sin(t * 3.1), t - .5, Math.sin(PI * Math.min(.98, Math.pow(t, .85) * .95 + .03))])]), c = tone('#3c5a20', '#8a7a34'), l = []; for (let i = 0; i < N(20); i++) l.push({ x: rnd(-X - 2, X + 2), y: i % 3 ? SURF - .04 : rnd(1, SURF - .5), z: rnd(-2.6, 2.2), s: rnd(.20, .36), ry: rnd(TAU), c: c() });
      many(g, aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 30, specular: 0x141a10 }), { ...LV, key: 'float', leaf: .16, color: k.vein, shape: LV.shape + ' { vec3 b=instanceMatrix[3].xyz; float a=(uT*.7+uDrift*2.)*step(b.y,uBox.y-.3)+b.z; transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz; }', move: ' { vec3 b=instanceMatrix[3].xyz; float L=uBox.x*2.+4.,sp=.8+.4*fract(b.z*5.3); wp.x+=mod(b.x+uBox.x+2.+(uT*.48+uDrift*2.4)*sp,L)-uBox.x-2.-b.x; wp.z+=sin(uT*.3+b.x)*.15; }' }), l, 1); }
    /* 木漏れ日の筋 */
    { const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < N(10); i++) { const o = flat(g, VS, `void main(){float e=sin(vU.x*3.1416);float n=texture2D(uCaus,vec2(vU.x*.10+${(i * .137).toFixed(3)}+uT*.006,${(i * .31).toFixed(2)}+uT*.008)).r;float a=e*e*sm(1.,.80,vU.y)*(.05+.95*vU.y)*(.25+n*1.2)*.105*mix(.22,1.,uDay);gl_FragColor=vec4(mix(vec3(.3,.5,.9),vec3(.90,1.,.66),uDay)*a,1.);}`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); o.scale.set(rnd(.4, 1.5), SURF - .1, 1); o.position.set(-X + i * W / 9 + rnd(-.4, .4), SURF / 2 + .1, rnd(-2.4, 1.2)); o.rotation.z = -.18; o.renderOrder = 8; } }

    /* ゲンジボタル。夜だけ、水面の向こうを飛ぶ。4秒ごとに、ほぼそろって光る（東日本の型） */
    k.pts(34, () => [rnd(-X - 1, X + 1), rnd(SURF + .62, SURF + 1.7), rnd(-1.5, 1.6)], `void main(){vec3 p=position;float t=uT*(.10+.09*aR);p.x+=sin(t*2.+aR*50.)*.9+sin(t*5.+aR*9.)*.2;p.y+=sin(t*3.1+aR*20.)*.16;p.z+=cos(t*1.7+aR*33.)*.5;p.x+=sin(p.z*9.+uT*3.)*.02;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=.42*(.7+.5*aR)*uScale/-m.z;float c=fract(uT/4.+aR*.13+.02*sin(aR*70.));vA=sm(.02,.26,c)*sm(.62,.30,c)*(1.-uDay);}`, 'void main(){if(vA<.004)discard;vec2 q=(gl_PointCoord-.5)*2.;q.y*=1.25;q.x+=sin(q.y*9.+uT*4.)*.05;float d=length(q);float g=exp(-d*d*42.)*1.6+exp(-d*d*6.)*.34*sm(1.,.5,d);gl_FragColor=vec4(vec3(.72,1.,.20)*1.5,g*vA);}');

    /* 羽虫（カゲロウ）。餌の粒を芯にして水面を流す。姿はここで描く */
    const bugs = []; const bugG = (() => { const p = [], idx = [], c = [], t = (a, b, d, col) => { const o = p.length / 3; p.push(...a, ...b, ...d); for (let i = 0; i < 3; i++) c.push(...col); idx.push(o, o + 1, o + 2); }, br = [.10, .065, .03], wg = [.62, .60, .48]; for (let j = 0; j < 6; j++) { const a = j / 6 * TAU, b = (j + 1) / 6 * TAU, C = (x, r, q) => [x, Math.cos(q) * r, Math.sin(q) * r]; for (const [x0, r0, x1, r1] of [[-.5, .01, -.36, .085], [-.36, .085, -.12, .10], [-.12, .10, .5, .025]]) { t(C(x0, r0, a), C(x1, r1, a), C(x1, r1, b), br); t(C(x0, r0, a), C(x1, r1, b), C(x0, r0, b), br); } }
      for (const s of [-1, 1]) { t([-.25, .05, .05 * s], [-.05, .05, .05 * s], [.12, .28, .72 * s], wg); t([-.05, .05, .05 * s], [.32, .16, .55 * s], [.12, .28, .72 * s], wg); t([.5, 0, 0], [.52, .02, 0], [1.15, .05, .16 * s], br); for (let i = 0; i < 3; i++) t([-.3 + i * .1, -.05, .05 * s], [-.27 + i * .1, -.05, .05 * s], [-.45 + i * .3, -.10, .42 * s], br); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3)); g.setIndex(idx); g.computeVertexNormals(); return g; })();
    const NBUG = 20, bugM = new THREE.InstancedMesh(bugG, aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, vertexColors: true, shininess: 20 }), { key: 'bug', leaf: .5 }), NBUG); bugM.frustumCulled = false; bugM.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(bugM);
    const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    const feed = (x, n, wide) => { let left = n > 12 ? 9 : 3; for (const c of api.crumbs) { if (!left || bugs.length >= NBUG) break; if (c.on || bugs.some(b => b.c === c)) continue; left--; const cx = clamp(x - .9 + (rnd() + rnd() - 1) * (wide + .3), -X + .3, X - 1); Object.assign(c, { on: true, x: cx, y: SURF + rnd(.2, .9), z: rnd(-.5, 1.7), t: -rnd(0, 1.6), hold: 99, s: .0001, by: 0, down: false, tab: false, r: rnd(TAU) }); bugs.push({ c, wet: false, r: rnd(TAU), s: rnd(.15, .23) }); }
      for (const f of api.all) if (!f.K.fast && !f.K.floor) { f.look = Math.min(f.look, rnd(.2, 2.6)); if (f.full > 3) f.full = 2; } };
    const mist = k.sun({ pos: [-1.4, 9, 2.9], day: '#fff4d6', night: '#7fa0ff', skyDay: '#c4e6d4', skyNight: '#33506f', groundDay: '#5a6038', groundNight: '#0c1626', power: [.50, 3.1], fill: [.44, .56] });
    env.visit = 9; env.guest = null;
    return {
      light: mist, feed,
      touch(x, y, z) { if (y > SURF - .95) ring(x, z, 1); return false; },
      event() { feed(api.pan, 8, .8); },
      step(dt) {
        U.uFlow.value = Math.max(U.uFlow.value, BASE);   // 川なので、止めても少しは流れる
        for (const d of drop) d.z = Math.min(9, d.z + dt); const f = U.uFlow.value;
        for (let i = bugs.length - 1; i >= 0; i--) { const b = bugs[i], c = b.c; if (c.on && c.t >= 0 && c.y < SURF) { if (!b.wet) { b.wet = true; ring(c.x, c.z, .45); } c.x += dt * (.30 + f * .5); if (c.x > X - .3) c.on = false; } if (!c.on) { if (b.wet && c.x < X - .32) { ring(c.x, c.z, 1.9); api.puff(c.x, SURF - .08, c.z, 3); api.blip(330, .07); } bugs.splice(i, 1); } }
        for (let i = 0; i < NBUG; i++) { const b = bugs[i], on = b && b.c.t >= 0; if (on) b.r += dt * .5 * Math.sin(api.time * 1.3 + b.s * 90); const s = on ? b.s : 0; bugM.setMatrixAt(i, M.compose(P.set(on ? b.c.x : 0, on ? Math.min(b.c.y, SURF + 2) - .015 : 0, on ? b.c.z : 0), Q.setFromEuler(E.set(0, on ? b.r : 0, 0)), S.setScalar(s))); } bugM.instanceMatrix.needsUpdate = true;
        // アユのなわばり: ときどき1匹がよその石へ入り、持ち主に追い払われる
        if ((env.visit -= dt) < 0) { const L = api.kindOf('ayu').list, a = L[Math.floor(rnd(L.length))], b = L[(L.indexOf(a) + 1 + Math.floor(rnd(L.length - 1))) % L.length]; env.visit = rnd(13, 26); if (a !== b && a.home && b.home) { a.guest = b; a.guestT = 9; b.foe = a; a.dash = 1; } }
      }
    };
  }

  /* ── 流れの中での泳ぎ ── 上流を向いて一か所にとどまり、ときどき場所を替える。(tx,ty,tz) へ top 以下の速さで寄る */
  const hold = (f, dt, A, tx, ty, tz, top, snap = 1) => {
    const near = A.near, gas = A.gait(f, dt), fl = A.U.uFlow.value, cur = .75 + fl * 1.5, t = A.time, s = f.seed * 60; let dx = tx + Math.sin(t * .8 * f.pace + s) * .10 + Math.sin(t * 2.1 + s * 3) * .025 * (1 + fl) - f.x, dy = ty + Math.sin(t * .63 + s * 2) * .06 - f.y, dz = tz + Math.cos(t * .7 * f.pace + s) * .07 - f.z;
    const d = Math.hypot(dx, dy, dz) || 1e-3, v = Math.min(top, d * 1.5 * snap) * (.45 + .55 * gas); dx = dx / d * v; dy = dy / d * v; dz = dz / d * v;
    for (const g of A.all) { if (g === f || g.K.floor) continue; const ex = f.x - g.x, ey = f.y - g.y, ez = f.z - g.z; if (ex > 1 || ex < -1 || ez > 1 || ez < -1) continue; const e = Math.hypot(ex, ey * 1.3, ez) + .02, r = (f.size + g.size) * .36; if (e < r) { const p = (r - e) / r / e * .7; dx += ex * p; dy += ey * p * .7; dz += ez * p; } }
    if (!f.nod || f.nod < .1) for (const r of A.rocks) { const ex = f.x - r[0], ey = f.y - r[1], ez = f.z - r[2], q = r[3] + f.size * .26, e = Math.hypot(ex, ey, ez); if (e < q) { const p = (q - e) / q * 1.6 / (e + .05); dx += ex * p; dy += (ey + .1) * p; dz += (ez + .1) * p; } }
    const a = near(dt, 2.2 + snap); f.vx += (dx - f.vx) * a; f.vy += (dy - f.vy) * a; f.vz += (dz - f.vz) * a; f.x = clamp(f.x + f.vx * dt, -X + .3, X - .3); f.z = clamp(f.z + f.vz * dt, -Z + .7, Z - .3); f.y = clamp(f.y + f.vy * dt, ground(f.x, f.z) + f.size * .13, SURF - .14);
    const wx = f.vx - cur, h = Math.hypot(wx, f.vz), e = A.wrap(Math.atan2(-f.vz * 1.1, wx) - f.yaw), mr = 4.4 / (.5 + .6 * f.size), tr = clamp(e * 4, -mr, mr); f.yaw = A.wrap(f.yaw + tr * dt); A.curl(f, dt, clamp(tr * .55, -1.3, 1.3), f.size, .3); f.fwd = h; f.pitch += (clamp(Math.atan2(f.vy, h), -.5, .5) - (f.nod || 0) * .62 - f.pitch) * near(dt, 6); f.roll += ((f.nod || 0) * (f.seed > .5 ? .7 : -.7) - f.roll) * near(dt, 7);
    const work = f.burst ? 1.3 : .75, sp = h + Math.abs(f.vy); f.amp += (clamp((.26 + (sp - .7) * .55) * work, .16, 1.7) - f.amp) * near(dt, 5); f.ph += dt * (4.2 + sp * 6 / (.4 + f.size)) * work; f.scare = Math.max(0, f.scare - dt);
  };
  const spooked = (f, A) => f.scare > .05 || A.T.w > .3 && Math.hypot(f.x - A.T.x, f.y - A.T.y, (f.z - A.T.z) * .6) < (f.K.fear || 1.7);
  const flee = (f, dt, A) => { f.ox = f.hx - f.S.ax; f.oy = f.hy - f.S.ay; f.oz = f.hz - f.S.az; f.mix = 9; f.roll *= .9; A.swim(f, dt); };
  /* 流れに乗った虫を待つ魚。居場所は f.hx,hy,hz */
  const seat = (f, A) => { const K = f.K; f.hx = clamp(K.at[0] + A.rnd(-1, 1) * K.spread[0], -X + .8, X - .8); f.hy = A.rnd(K.lay[0], K.lay[1]); f.hz = clamp(K.at[1] + A.rnd(-1, 1) * K.spread[2], -1.7, Z - .7); f.stay = A.rnd(5, 19); };
  const waiter = {
    init(f, i, A) { seat(f, A); f.x = f.hx; f.y = f.hy; f.z = f.hz; f.yaw = PI; f.stay = A.rnd(1, 14); },
    lead(S) { S.ax = 0; S.ay = (S.K.lay[0] + S.K.lay[1]) / 2; S.az = 0; },
    act(f, dt, A) { A.seekFood(f, dt); if (f.food || spooked(f, A)) return flee(f, dt, A); if ((f.stay -= dt) < 0) { seat(f, A); f.hop = A.rnd(.5, 1.6); } hold(f, dt, A, f.hx, f.hy, f.hz, (f.hop || .7) * f.K.v * 2.2); }
  };
  /* アユ: 自分の石を守り、体を傾けて藻をはむ */
  const ayuAct = (f, dt, A) => {
    const H = f.home; f.hx = H.x; f.hy = H.top + .34; f.hz = H.z + .12; if (spooked(f, A)) { f.nod = 0; f.foe = f.guest = null; return flee(f, dt, A); }
    if (f.guest) { const g = f.guest.home; f.guestT -= dt; f.nod = 0; hold(f, dt, A, g.x + .55, g.top + .32, g.z + .1, 1.5, 1.4); if (f.guestT < 0) f.guest = null; return; }
    if (f.foe) { const e = f.foe; f.nod = 0; if (!e.guest) { f.foe = null; return; } const d = Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z), near = Math.hypot(e.x - H.x, e.z - H.z) < 1.5; if (near) { hold(f, dt, A, e.x, e.y, e.z, 3.4 * f.pace, 4); if (d < .85) { e.guest = null; e.scare = .5; e.vx += (e.x - f.x) * 3; e.vy += 1; e.vz += (e.z - f.z) * 3; e.graze = 6; f.foe = null; } } else hold(f, dt, A, f.hx, f.hy, f.hz, 1); return; }
    if ((f.graze -= dt) < 0 && !f.bites) { f.bites = 2 + Math.floor(A.rnd(4)); f.stroke = 0; }
    if (f.bites) { if ((f.stroke -= dt) < 0) { f.stroke = A.rnd(.55, 1.05); if (--f.bites === 0) { f.graze = A.rnd(3, 11); f.nod = 0; } f.gx = H.x + A.rnd(-.45, .45) * H.r; f.gz = H.z + A.rnd(0, .55) * H.r; } if (f.bites) { const on = f.stroke > .28, y = height(f.gx - .25, f.gz); f.nod += ((on ? 1 : .35) - f.nod) * A.near(dt, 9); return hold(f, dt, A, f.gx + .32, y + (on ? f.size * .20 : .36), f.gz, 1.7, 3); } }
    f.nod = (f.nod || 0) * (1 - A.near(dt, 6)); hold(f, dt, A, f.hx, f.hy, f.hz, .9);
  };
  /* 底の石に乗るハゼ。じっとして、ときどき短く跳ねるように動く */
  const perch = (f, dt, A) => {
    const near = A.near; if (A.T.w > .3 && Math.hypot(f.x - A.T.x, f.z - A.T.z) < 1.3 && A.T.y < 2.2 && A.startle(f, dt)) { f.wait = 0; f.scare = 1; }
    if ((f.wait -= dt) < 0 && !f.fly) {   // 休んでいるあいだは向きを変えない。次のひと跳ねで、前へ進みながら少しずつ上流へ向き直る
      if (f.x < f.hx - 1.8) f.back = true; else if (f.x > f.hx + .3) f.back = false; const to = f.back ? Math.atan2(f.z - f.hz, f.hx + .6 - f.x) : PI;   // 上流へ寄りすぎたら、もとの石のあたりへ戻る
      const s = f.scare > .5 ? 1.6 : 1; let best = 1e9; for (let i = 0; i < 12; i++) { const t = clamp(A.wrap(to - f.yaw) * A.rnd(.2, .8) + A.rnd(-.6, .6) * (1 + i * .12), -1.5, 1.5), D = A.rnd(.35, .85) * s, m = f.yaw + t / 2, x = f.x + Math.cos(m) * D, z = f.z - Math.sin(m) * D, gap = A.all.reduce((q, o) => o === f || o.S !== f.S ? q : Math.max(q, .6 - Math.hypot(o.x - x, o.z - z)), 0), bad = gap + Math.max(0, Math.abs(x) - X + .8) + Math.max(0, .1 - z) + Math.max(0, z - Z + .5) + Math.max(0, height(x, z) - 1.25); if (bad < best) { best = bad; f.y0 = f.yaw; f.hop = t; f.far = D; } if (!bad) break; }
      f.fly = .001; f.eh = 0; f.dur = f.far / (f.scare > .5 ? 2.6 : 1.3) + .12; f.wait = A.rnd(1.2, 8);
    }
    f.scare = Math.max(0, f.scare - dt); let up = 0, bend = 0; const go = !!f.fly;
    if (go) { f.fly = Math.min(1, f.fly + dt / f.dur); const e = 1 - Math.pow(1 - f.fly, 2.2), d = (e - f.eh) * f.far, m = f.y0 + f.hop * (e + f.eh) / 2; f.x = clamp(f.x + Math.cos(m) * d, -X + .4, X - .4); f.z = clamp(f.z - Math.sin(m) * d, 0, Z - .3); f.yaw = A.wrap(f.y0 + f.hop * e); f.eh = e; up = Math.sin(e * PI) * .10; bend = clamp(f.hop * f.size / f.far, -1.6, 1.6) * (1 - e); if (f.fly >= 1) f.fly = 0; }
    A.curl(f, dt, bend, f.size, 1); f.y += (height(f.x, f.z) + f.size * .085 + up - f.y) * near(dt, 12); const c = Math.cos(f.yaw), s = -Math.sin(f.yaw), r = f.size * .3; f.pitch += (clamp(Math.atan2(height(f.x + c * r, f.z + s * r) - height(f.x - c * r, f.z - s * r), r * 2), -.6, .6) * .8 + .07 - f.pitch) * near(dt, 7); f.amp += ((go ? 1.5 : .05) - f.amp) * near(dt, 10); f.ph += dt * (go ? 22 : 1.6); f.vx = f.vz = 0;
  };
  /* サワガニ: 横歩き。驚くとはさみを上げて走る */
  const scuttle = (f, dt, A) => {
    const near = A.near; if (A.T.w > .3 && A.T.y < 2.2) { const ex = f.x - A.T.x, ez = f.z - A.T.z, e = Math.hypot(ex, ez); if (e < 1.5 && A.startle(f, dt) && f.scare < .5) { f.scare = 1.6; f.wait = 0; f.gx = clamp(f.x + ex / (e + .1) * 1.6, -X + .6, X - .6); f.gz = clamp(f.z + ez / (e + .1) * .8, .3, Z - .35); } }
    f.scare = Math.max(0, f.scare - dt); let vx = 0, vz = 0; const dx = f.gx - f.x, dz = f.gz - f.z, d = Math.hypot(dx, dz) || 1e-3;
    if (f.wait > 0) f.wait -= dt; else if (d < .06 || (f.late += dt) > 8) { f.wait = A.rnd(1, 8); f.late = 0; f.leg = A.rnd(.5, 1.7); for (let i = 0; i < 8; i++) { f.gx = clamp(f.x + A.rnd(-1.4, 1.4), -X + .6, X - .6); f.gz = clamp(f.z + A.rnd(-.6, .6), .35, Z - .35); if (height(f.gx, f.gz) - ground(f.gx, f.gz) < .28) break; } } else { const v = f.scare > 0 ? 1.15 : .26 * f.leg; vx = dx / d * v; vz = dz / d * v; }
    f.vx += (vx - f.vx) * near(dt, 8); f.vz += (vz - f.vz) * near(dt, 8); { const nx = f.x + f.vx * dt, nz = f.z + f.vz * dt, a = height(nx, nz) - ground(nx, nz); if (a > .16 && a > height(f.x, f.z) - ground(f.x, f.z)) { f.vx = f.vz = 0; f.gx = f.x; f.gz = f.z; f.wait = Math.min(f.wait, .3); } else { f.x = nx; f.z = nz; } }   // 大きな石には登らず、行き先を選び直す
    const sp = Math.hypot(f.vx, f.vz);
    if (sp > .04) { const m = Math.atan2(-f.vz, f.vx), a = A.wrap(m + PI / 2 - f.yaw), b = A.wrap(m - PI / 2 - f.yaw); f.yaw = A.wrap(f.yaw + (Math.abs(a) < Math.abs(b) ? a : b) * near(dt, 5)); }
    const r = f.size * .3, c = Math.cos(f.yaw), s = -Math.sin(f.yaw), h = height(f.x, f.z), q = near(dt, 8); f.y += (h + f.size * .16 - f.y) * q; f.pitch += (Math.atan2(height(f.x + c * r, f.z + s * r) - height(f.x - c * r, f.z - s * r), r * 2) * .7 - f.pitch) * q; f.roll += (-Math.atan2(height(f.x - s * r, f.z + c * r) - height(f.x + s * r, f.z - c * r), r * 2) * .7 - f.roll) * q;
    f.ph += dt * sp * 52; f.amp += ((f.scare > 0 ? 1 : .12 + .12 * Math.sin(A.time * 1.7 + f.seed * 30)) - f.amp) * near(dt, 6); f.bend = 0;
  };

  /* 甲羅や貝のための形の部品。玉と、太さの変わる管 */
  const Solid = () => {
    const pos = [], key = [], idx = [], grid = (nu, nv, f) => { const o = pos.length / 3; for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const [p, q] = f(i / nu, j / nv); pos.push(...p); key.push(...q); } for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = o + i * (nv + 1) + j, b = a + nv + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); } };
    return { grid,
      ball(part, c, r, u, warp = p => p) { grid(12, 14, (s, t) => { const a = s * PI, b = t * TAU, p = warp([Math.cos(a), Math.sin(a) * Math.cos(b), Math.sin(a) * Math.sin(b)]); return [[c[0] + p[0] * r[0], c[1] + p[1] * r[1], c[2] + p[2] * r[2]], [u === undefined ? s : u, p[1], part, .5]]; }); },
      tube(part, pts, rad, m = 6, v0) { const cv = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = (pts.length - 1) * 4, fr = cv.computeFrenetFrames(n), v = new THREE.Vector3(); grid(n, m, (s, t) => { const i = Math.round(s * n), a = t * TAU, k = s * (rad.length - 1), j = Math.min(rad.length - 2, k | 0), r = rad[j] + (rad[j + 1] - rad[j]) * (k - j); cv.getPoint(s, v).addScaledVector(fr.normals[i], Math.cos(a) * r).addScaledVector(fr.binormals[i], Math.sin(a) * r); return [[v.x, v.y, v.z], [.3, v0 === undefined ? s : v0, part, t]]; }); },
      done() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(key, 4)); g.setIndex(idx); g.computeVertexNormals(); return g; } };
  };

  /* ── 生きもの ── */
  const SPOT = `float spots(vec2 p,float dens){ vec2 g=floor(p),f=fract(p); float s=0.; for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=vec2(float(i),float(j)),h=fract(sin(vec2(dot(g+c,vec2(127.1,311.7)),dot(g+c,vec2(269.5,183.3))))*43758.5453); s=max(s,sm(.30,.17,length(c+.5+(h-.5)*.6-f))*step(h.x,dens)); } return s; }\n`;
  const kinds = {
    ayu: { name: 'アユ', note: '石についた藻を食べる。なわばりを持つと、胸の黄色い斑がはっきりする', n: 5, len: 1.32, lay: [.9, 1.6], v: .55, spread: [1, .2, .5], wave: [.13, .06], fast: true, fear: 1.6, dot: '#ffe34f', part: [58, 7.5, .28, .235, -.05, 13], iris: 'vec3(.74,.66,.40)', lead: waiter.lead, act: ayuAct,
      init(f, i, A) { const s = env.stones[[1, 3, 4, 6, 0][i]]; f.home = { x: s.x, z: s.z, r: s.rx, top: s.y + s.ry }; f.x = s.x; f.y = f.home.top + .4; f.z = s.z + .1; f.yaw = PI; f.graze = A.rnd(.5, 7); f.nod = 0; },
      shape(b, F) {
        b.body([.012, .036, .054, .067, .075, .079, .078, .073, .065, .054, .042, .033, .029], [.013, .040, .058, .072, .081, .085, .084, .078, .067, .054, .042, .033, .029], [.010, .027, .036, .042, .044, .044, .041, .037, .030, .023, .016, .011, .008], -.330, 34, 16);
        F.fork(b, -.330, .029, .172, .122, .098); b.fin(F.FIN, [.085, .078, 0], [-.035, .072, 0], [-.115, .118, 0], [.030, .186, 0], .08, 12, 6); b.fin(F.FIN, [-.200, .044, 0], [-.222, .040, 0], [-.262, .062, 0], [-.236, .080, 0], .1, 4, 3); b.fin(F.FIN, [-.110, -.066, 0], [-.262, -.036, 0], [-.292, -.068, 0], [-.142, -.132, 0], .02, 12, 5);
        F.pair(b, [.248, -.040, .038], [.232, -.056, .034], [.108, -.110, .082], [.125, -.075, .098]); F.pair(b, [.020, -.083, .018], [-.004, -.082, .018], [-.078, -.130, .042], [-.050, -.138, .044]); b.eyes(.396, .016, .0325, .0215); return b.done();
      },
      skin: `
        col=mix(vec3(.50,.50,.36),vec3(.115,.130,.050),sm(.05,.80,v)); col=mix(col,vec3(.80,.80,.70),sm(-.05,-.75,v)*.9); col=mix(col,vec3(.62,.54,.16),sm(.45,.0,abs(v-.12))*.30*sm(.2,.4,u)); col*=1.+.10*sin(u*40.+sin(v*6.)*2.)*sm(.1,.5,v);
        float yb=sm(1.15,.45,length(vec2((u-.305)/.062,(v-.10)/.34))); col=mix(col,vec3(.86,.62,.06),yb*.82); glow=vec3(.09,.06,.0)*yb; col=mix(col,vec3(.75,.60,.20),sm(.23,.12,u)*sm(.1,-.5,v)*.5); sheen=.6;
        if(part>.5){ col=mix(vec3(.44,.40,.17),vec3(.66,.54,.20),v); alpha=.72*ray; if(part<1.5){col=mix(col,vec3(.10,.10,.045),sm(.6,1.,v)*.6);} if(part>2.5)alpha=.46*ray; }
        if(part>1.5&&part<2.5&&vA0>.5){ col=mix(vec3(.55,.50,.20),vec3(.96,.40,.06),sm(.35,.8,v)); alpha=.95; }`,
      vhead: 'varying float vA0;\n', fhead: 'varying float vA0;\n', motion: 'vA0=step(position.x,-.195)*step(.035,position.y)*step(1.5,aK.z)*step(aK.z,2.5);' },
    yamame: { name: 'ヤマメ', note: '体の横に小判形の模様（パーマーク）が並ぶ。水生昆虫や、落ちてくる虫を食べる', n: 3, len: 1.48, lay: [1.55, 2.75], at: [-.4, .3], v: .62, spread: [4.4, 0, 1.0], wave: [.13, .06], low: 1.4, max: 4.0, turn: 1, lim: .75, dot: '#e8a0a0', part: [70, 9, .2, .245, .10, 13], iris: 'vec3(.62,.54,.34)', ...waiter, vhead: 'varying float vA0;\n', fhead: 'varying float vA0;\n' + SPOT, motion: 'vA0=step(position.x,-.20)*step(.040,position.y);',
      shape(b, F) {
        b.body([.016, .046, .066, .081, .091, .096, .095, .088, .077, .063, .049, .040, .036], [.018, .050, .070, .086, .096, .101, .100, .092, .079, .063, .049, .040, .036], [.013, .034, .045, .051, .053, .052, .049, .043, .035, .026, .018, .012, .008], -.335, 34, 18);
        F.fork(b, -.335, .036, .158, .118, .118); b.fin(F.FIN, [.070, .095, 0], [-.048, .086, 0], [-.095, .130, 0], [.018, .176, 0], .08, 10, 5); b.fin(F.FIN, [-.205, .052, 0], [-.228, .047, 0], [-.272, .068, 0], [-.244, .090, 0], .1, 4, 3); b.fin(F.FIN, [-.150, -.070, 0], [-.245, -.046, 0], [-.280, -.082, 0], [-.196, -.140, 0], .03, 8, 5);
        F.pair(b, [.232, -.052, .045], [.215, -.068, .041], [.100, -.118, .088], [.118, -.086, .104]); F.pair(b, [-.010, -.098, .020], [-.034, -.097, .020], [-.108, -.138, .046], [-.080, -.146, .048]); b.eyes(.386, .022, .0415, .0262); return b.done();
      },
      skin: `
        col=mix(vec3(.62,.58,.44),vec3(.165,.165,.070),sm(.05,.75,v)); col=mix(col,vec3(.90,.88,.80),sm(-.10,-.70,v)); col=mix(col,vec3(.86,.50,.42),sm(.34,.0,abs(v+.02))*.38*sm(.1,.3,u));
        float px=(u-.245)*11.2,pi=floor(px),pf=fract(px)-.5; float hh=fract(sin(pi*17.3+seed*9.)*91.7),pr=sm(1.05,.72,length(vec2(pf/(.33+.06*hh),(v-.02+.06*(hh-.5))/(.50-.012*pi))))*step(0.,pi)*step(pi,8.); col=mix(col,vec3(.125,.160,.185),pr*.74); float pm=sm(1.,.6,length(vec2((fract(px+.5)-.5)/.16,(v+.52)/.14)))*step(1.,px)*step(px,7.5); col=mix(col,vec3(.20,.22,.22),pm*.40);
        float dk=spots(vec2(u*24.+seed*7.,asin(clamp(v,-1.,1.))*3.6),.62)*sm(.16,.36,v); col=mix(col,vec3(.018,.018,.016),dk*.92); sheen=.55;
        if(part>.5){ col=mix(vec3(.55,.46,.26),vec3(.72,.46,.22),v); alpha=.74*ray; if(part<1.5)col=mix(col,vec3(.42,.32,.18),.4); else if(part<2.5){ if(vA0>.5){col=vec3(.42,.36,.18);alpha=.95;} else { col=mix(col,vec3(.05,.045,.03),spots(vec2(w*7.,v*5.),.5)*step(0.,.5)*.55*step(u,.62)); } } else {col=vec3(.80,.52,.22);alpha=.56*ray;} }` },
    oikawa: { name: 'オイカワ', note: '初夏、オスは青緑と赤の婚姻色になり、顔が黒くなる。尻びれも長い', n: 9, len: .92, lay: [2.35, 3.45], at: [.6, .2], v: .60, spread: [3.6, 0, 1.3], wave: [.12, .06], low: 1.8, max: 3.8, lim: .75, dot: '#6fe0d0', part: [42, 4.4, .5, .235, .12, 11], iris: 'vec3(.72,.40,.20)', ...waiter, fhead: SPOT,
      motion: 'if(aK.z>1.5&&aK.z<2.5&&position.y<-.04&&vSeed<.48){ transformed.y=mix(transformed.y,-.048-.30*(transformed.y*-1.-.05),.62); transformed.x+=aK.y*.035; }',
      shape(b, F) {
        b.body([.013, .043, .064, .080, .090, .095, .093, .085, .073, .058, .045, .037, .034], [.014, .050, .073, .090, .101, .105, .102, .092, .077, .060, .045, .037, .034], [.010, .028, .037, .042, .043, .041, .038, .033, .027, .020, .014, .010, .007], -.320, 28, 14);
        F.fork(b, -.320, .034, .178, .128, .105); b.fin(F.FIN, [.035, .094, 0], [-.055, .082, 0], [-.120, .120, 0], [-.005, .178, 0], .06, 8, 5); b.fin(F.FIN, [-.075, -.086, 0], [-.205, -.050, 0], [-.345, -.115, 0], [-.150, -.215, 0], .16, 12, 6);
        F.pair(b, [.242, -.046, .038], [.226, -.062, .034], [.098, -.108, .078], [.115, -.078, .092]); F.pair(b, [.040, -.102, .017], [.016, -.101, .017], [-.068, -.146, .040], [-.040, -.154, .042]); b.eyes(.392, .020, .0335, .0245); return b.done();
      },
      skin: `
        float male=step(.48,seed); vec3 fe=mix(vec3(.64,.66,.60),vec3(.23,.27,.19),sm(.15,.85,v)); fe=mix(fe,vec3(.86,.86,.82),sm(-.1,-.8,v)); fe=mix(fe,vec3(.62,.56,.50),sm(.16,.02,abs(v-.05))*.35*sm(.3,.6,u));
        vec3 ml=mix(vec3(.10,.50,.47),vec3(.045,.145,.120),sm(.20,.85,v)); ml=mix(ml,vec3(.26,.66,.62),sm(.25,.0,abs(v-.10))*.55); float bx=(u-.29)*12.5+v*.7+sin(v*5.+u*20.)*.18; float bar=sm(.36,.20,abs(fract(bx)-.5))*sm(.27,.33,u)*sm(.97,.88,u)*sm(.70,.35,v)*sm(-.86,-.55,v); ml=mix(ml,vec3(.80,.235,.17),bar*.88); ml=mix(ml,vec3(.88,.42,.26),sm(-.42,-.85,v)*.85);
        float face=sm(.225,.165,u+max(v,0.)*.035); ml=mix(ml,mix(vec3(.030,.034,.040),vec3(.26,.045,.030),sm(-.2,-.75,v)),face*.96); float tb=spots(vec2(u*64.,v*5.),.55)*sm(.20,.14,u)*sm(.55,-.1,v)*sm(-.95,-.6,v)*sm(.03,.06,u); ml=mix(ml,vec3(.80,.80,.76),tb*.85); col=mix(fe,ml,male); sheen=.7; glow=vec3(.0,.055,.050)*male*(1.-bar)*(1.-face)*sm(-.5,.0,v)+vec3(.07,.012,.0)*bar*male;
        if(part>.5){ vec3 fm=mix(vec3(.62,.60,.52),vec3(.72,.66,.54),v),mm=mix(vec3(.20,.50,.50),vec3(.92,.30,.20),sm(.15,.75,v)); if(part<1.5)mm=mix(vec3(.32,.46,.42),vec3(.62,.46,.36),v); if(part>2.5)mm=vec3(.90,.42,.26); col=mix(fm,mm,male); alpha=mix(.40,.84,male)*ray; if(part>2.5)alpha*=.7; }` },
    kawamutsu: { name: 'カワムツ', note: '体の横を走る、太い紺色の帯が目印', n: 6, len: .98, lay: [1.35, 2.3], at: [.3, -.3], v: .55, spread: [4.6, 0, .9], wave: [.12, .06], low: 1.5, max: 3.6, lim: .75, dot: '#c9a24a', part: [46, 5, .4, .245, -.05, 11], iris: 'vec3(.72,.56,.28)', ...waiter,
      shape(b, F) {
        b.body([.020, .054, .075, .089, .097, .100, .097, .089, .076, .061, .048, .040, .037], [.022, .056, .077, .092, .101, .104, .101, .091, .076, .060, .048, .040, .037], [.016, .036, .046, .051, .052, .050, .046, .040, .032, .024, .017, .012, .008], -.325, 28, 14);
        F.fork(b, -.325, .037, .165, .115, .105); b.fin(F.FIN, [.020, .099, 0], [-.065, .086, 0], [-.118, .118, 0], [-.015, .176, 0], .08, 8, 5); b.fin(F.FIN, [-.085, -.086, 0], [-.200, -.052, 0], [-.262, -.105, 0], [-.140, -.170, 0], .1, 9, 5);
        F.pair(b, [.232, -.050, .044], [.215, -.066, .040], [.095, -.114, .086], [.112, -.082, .100]); F.pair(b, [.030, -.102, .020], [.006, -.101, .020], [-.070, -.144, .044], [-.044, -.152, .046]); b.eyes(.384, .020, .0415, .0262); return b.done();
      },
      skin: `
        col=mix(vec3(.60,.52,.32),vec3(.215,.175,.080),sm(.15,.80,v)); col=mix(col,vec3(.86,.80,.62),sm(-.18,-.8,v)); float wv=.045*sin(u*13.+seed*5.); float band=sm(.235,.13,abs(v-.10+wv+.10*sm(.6,1.,u)))*sm(.10,.24,u)*mix(.75,1.,sm(.3,.7,u)); col=mix(col,vec3(.040,.055,.110),band*.92); col=mix(col,vec3(.72,.56,.24),sm(.10,.0,abs(v-.36))*.35*sm(.2,.4,u)); sheen=.8;
        if(part>.5){ col=mix(vec3(.74,.54,.20),vec3(.78,.62,.34),v); alpha=.62*ray; if(part>1.5&&part<2.5&&u<.6){col=mix(col,vec3(.80,.24,.08),sm(.40,.10,w));alpha=mix(alpha,.85,sm(.4,.1,w));} if(part>2.5)alpha=.46*ray; }` },
    goby: { name: 'ヨシノボリ', note: '川底で暮らすハゼのなかま。腹びれが吸盤になっていて、石に張り付ける', n: 4, len: .58, lay: [0, 0], v: .3, spread: [0, 0, 0], floor: true, fast: true, wave: [.16, .06], dot: '#c79a62', part: [34, 4, .5, .285, -.25, 11], iris: 'vec3(.55,.42,.22)',
      init(f, i, A) { f.x = [-3.6, -.1, 2.5, 4.9][i]; f.z = [1.9, 1.55, 1.9, 1.5][i]; f.y = height(f.x, f.z) + .05; f.yaw = PI; f.wait = A.rnd(1, 6); f.fly = 0; f.hx = f.x; f.hz = f.z; f.back = false; }, act: perch,
      shape(b, F) {
        b.body([.030, .070, .086, .090, .088, .084, .079, .072, .064, .056, .049, .044, .042], [.030, .056, .062, .062, .062, .062, .060, .056, .051, .046, .042, .040, .040], [.034, .066, .078, .080, .070, .060, .052, .044, .036, .028, .020, .014, .009], -.325, 28, 16);
        b.fin(F.TAIL, [-.310, -.040, 0], [-.310, .042, 0], [-.480, .070, 0], [-.480, -.066, 0], .20, 12, 6); b.fin(F.FIN, [.140, .086, 0], [.035, .080, 0], [-.010, .150, 0], [.085, .205, 0], .1, 7, 5); b.fin(F.FIN, [-.005, .078, 0], [-.225, .052, 0], [-.290, .110, 0], [-.045, .170, 0], .06, 14, 5); b.fin(F.FIN, [-.050, -.056, 0], [-.225, -.044, 0], [-.280, -.082, 0], [-.090, -.110, 0], .06, 12, 4);
        F.pair(b, [.200, .020, .072], [.190, -.048, .068], [.030, -.075, .155], [.040, .045, .165]); F.pair(b, [.190, -.058, .012], [.140, -.060, .030], [.075, -.074, .062], [.120, -.076, .004]); b.eyes(.378, .064, .036, .0285); return b.done();
      },
      skin: `
        col=mix(vec3(.50,.38,.22),vec3(.30,.205,.110),sm(.0,.85,v)); col=mix(col,vec3(.70,.62,.46),sm(-.35,-.85,v)); float bl=sm(.42,.18,length(vec2(fract(u*6.5+.2)-.5,(v-.02)*.85)))*sm(.24,.34,u); col=mix(col,vec3(.085,.058,.036),bl*.75); float mo=sin(u*57.+sin(v*9.)*2.)*sin(v*9.+u*31.); col*=1.+.28*mo*sm(-.4,.1,v); col=mix(col,vec3(.40,.10,.05),sm(.30,.12,u)*sm(.025,.0,abs(v-.45+(u-.05)*1.6))*.8); sheen=.35;
        if(part>.5){ col=mix(vec3(.46,.33,.18),vec3(.66,.50,.30),v); float ln=sm(.1,.7,sin(v*22.+w*3.)); alpha=.72*ray; col=mix(col,vec3(.22,.12,.06),ln*.5); if(part>2.5&&part<3.5)alpha=.60*ray; }` },
    crab: { name: 'サワガニ', note: '一生を淡水で過ごす、日本固有のカニ。甲羅の幅は3cmほど', n: 4, len: .66, lay: [0, 0], v: .3, spread: [0, 0, 0], floor: true, fast: true, crawl: true, wave: [0, 0], dot: '#ff5a3a', part: [20, 1, 0, 0, 0, 4], iris: 'vec3(.02)', act: scuttle,
      init(f, i, A) { f.x = [-1.9, 1.75, -4.2, 5.4][i]; f.z = [2.05, 1.95, 2.3, 2.2][i]; f.y = height(f.x, f.z) + .1; f.gx = f.x + .5; f.gz = f.z; f.yaw = rndYaw(i); f.wait = A.rnd(.5, 4); f.late = 0; f.leg = 1; },
      motion: 'if(aK.z>4.5){ float w=aI.y+position.x*23.+sign(position.z)*1.57; transformed.y+=.085*aK.y*max(0.,sin(w)); transformed.z+=.060*aK.y*cos(w); transformed.x-=.03*aK.y*sin(aI.y+position.x*34.+sign(position.z)*1.5); } if(aK.z>2.5&&aK.z<3.5){ float h=sm(.12,.34,position.x); transformed.y+=h*aI.w*.17; transformed.x-=h*aI.w*.05; }',
      shape() {
        const b = Solid(); b.ball(0, [0, .015, 0], [.150, .078, .205], undefined, p => { const f = p[0], w = 1 + .10 * f - .16 * Math.max(0, -f); return [f * (1 - .10 * p[2] * p[2]), p[1] > 0 ? Math.pow(p[1], .8) : p[1] * .72, Math.sign(p[2]) * Math.pow(Math.abs(p[2]), .82) * w]; });
        for (const s of [-1, 1]) { for (let i = 0; i < 4; i++) { const x = .085 - i * .062, sw = .085 - i * .075, L = [.92, 1.05, 1.04, .86][i]; b.tube(5, [[x, -.012, .165 * s], [x + sw * .5, .070, (.165 + .150 * L) * s], [x + sw * .95, .012, (.165 + .245 * L) * s], [x + sw * 1.15, -.128, (.165 + .300 * L) * s]], [.024, .024, .016, .004], 6); }
          const g = s > 0 ? 1.65 : 1.12; b.tube(3, [[.095, -.010, .150 * s], [.165, .010, .215 * s], [.230, -.004, .205 * s]], [.026, .032, .030], 7, 0); b.ball(3, [.272, -.006, (.168 - .02 * g) * s], [.074 * g, .044 * g, .038 * g], .3); b.tube(3, [[.300, .012 * g, (.140 - .02 * g) * s], [.345, .030 * g, .112 * s], [.372, .006, .070 * s]], [.024 * g, .019 * g, .005], 6, 0); b.tube(3, [[.300, -.022 * g, (.140 - .02 * g) * s], [.342, -.030 * g, .108 * s], [.366, -.008, .070 * s]], [.022 * g, .016 * g, .005], 6, 0);
          b.tube(2.6, [[.128, .040, .062 * s], [.150, .072, .070 * s]], [.010, .010], 5, 0); b.ball(4, [.153, .080, .071 * s], [.0165, .0165, .0165], .3, p => p); }
        return b.done();
      },
      skin: `
        vec3 sh2=mix(vec3(.30,.075,.035),vec3(.155,.050,.030),sm(.2,.9,v)); float mo=sin(u*17.+v*4.)*sin(w*3.+v*13.+u*9.); col=sh2*(1.+.18*mo); col=mix(col,vec3(.52,.13,.045),sm(.35,-.1,v)*.7); col=mix(col,vec3(.72,.54,.36),sm(-.25,-.7,v)); sheen=.9; float gr=sm(.05,.0,abs(abs(u-.55)-.10-.05*v)); col*=1.-.30*gr*step(.3,v);
        if(part>.5){ alpha=1.; col=vec3(.56,.085,.028); if(part>4.5){ col=mix(vec3(.52,.080,.026),vec3(.70,.20,.07),v); col=mix(col,vec3(.24,.09,.05),sm(.90,1.,v)); } else if(part>2.8){ col=vec3(.64,.105,.034); } }` },
    snail: { name: 'カワニナ', note: '川底や石の上をはう細長い巻き貝。ゲンジボタルの幼虫の餌になる', n: 10, len: .27, lay: [0, 0], v: .1, spread: [0, 0, 0], floor: true, fast: true, wave: [0, 0], part: [20, 1, 0, 0, 0, 4], iris: 'vec3(.02)',
      init(f, i) { const s = env.stones[[1, 1, 4, 3, 6, 6, 8, 10, 0, 11][i]], a = f.seed * TAU, q = .35 + .4 * ((i * .37) % 1); f.x = s.x + Math.cos(a) * q * s.rx; f.z = s.z + Math.abs(Math.sin(a)) * q * s.rz; f.yaw = f.seed * TAU; f.a0 = f.yaw; f.amp = 0; f.hx = clamp(f.x, 1 - X, X - 1); f.hz = Math.min(f.z, Z - 1.2); },   // hx,hz=すみか。離れたら少しずつ向きを戻す
      act(f, dt, A) { const t = A.time, c = Math.cos(f.yaw), s = -Math.sin(f.yaw), v = .010 * (1 + Math.sin(t * .9 + f.seed * 30)); f.yaw = f.a0 + Math.sin(t * .05 * f.pace + f.seed * 20) * 1.6; if (A.T.w > .3 && Math.hypot(f.x - A.T.x, f.z - A.T.z) < 1) f.hide = 2.5; f.hide = Math.max(0, (f.hide || 0) - dt); f.a0 += A.wrap(Math.atan2(f.z - f.hz, f.hx - f.x) - f.a0) * A.near(dt, .02 * ss(.4, 1, Math.hypot(f.x - f.hx, f.z - f.hz))); if (!f.hide) { f.x += c * v * dt; f.z = Math.min(f.z + s * v * dt, Z - .16); } const r = .06, h = height(f.x, f.z); f.y = h + .034; f.pitch = Math.atan2(height(f.x + c * r, f.z + s * r) - height(f.x - c * r, f.z - s * r), r * 2) * .8; f.roll = -Math.atan2(height(f.x - s * r, f.z + c * r) - height(f.x + s * r, f.z - c * r), r * 2) * .8; f.bend += ((f.hide ? 1 : 0) - f.bend) * A.near(dt, 5); },
      motion: 'if(aK.z>4.5){ transformed.x-=aI.z*.16; transformed.y+=aI.z*.03; } transformed.z-=aI.z*q*q;',
      shape() {
        const b = Solid(), T = 5.2; b.grid(70, 12, (s, t) => { const a = s * T * TAU, R = .150 * Math.pow(1 - s * .93, 1.15), r = R * .62, x = .16 - .60 * (1 - Math.pow(1 - s, 1.25)), th = t * TAU, q = R * .48 + Math.cos(th) * r; return [[x + Math.sin(th) * r * 1.15, Math.sin(a) * q + .05, Math.cos(a) * q], [s, Math.cos(th), 0, t]]; });
        b.ball(5, [.13, -.085, 0], [.24, .040, .085], .3); b.ball(5, [.33, -.055, 0], [.065, .040, .045], .3); for (const s of [-1, 1]) b.tube(5, [[.35, -.04, .025 * s], [.42, -.025, .060 * s], [.47, -.03, .075 * s]], [.010, .007, .003], 5); return b.done();
      },
      skin: `col=mix(vec3(.115,.085,.045),vec3(.050,.038,.024),sm(.2,.9,u)); col*=1.+.35*sin(w*60.)*.4; col=mix(col,vec3(.16,.17,.06),sm(.3,.9,sin(u*31.+w*5.))*.45); col*=.55+.45*sm(-1.,.2,v); sheen=.7; if(part>.5){ col=vec3(.060,.055,.050); alpha=1.; }` }
  };
  const rndYaw = i => PI / 2 + [.3, -.4, .2, -.2][i % 4];


  /* せせらぎ。低い水音に、泡のはじける細かな音を重ねる */
  function audio({ ac, bus }) {
    let q = 20261228; const r = () => (q = q * 16807 % 2147483647) / 2147483647, sr = ac.sampleRate, n = sr * 7 | 0, F = 4000, b = ac.createBuffer(1, n, sr), d = b.getChannelData(0); let l = 0, h = 0; for (let i = 0; i < n; i++) { const w = r() * 2 - 1; l += (w - l) * .05; h += (w - h) * .30; d[i] = l * .8 + (h - l) * .10; }
    for (let j = 0; j < 420; j++) { const at = r() * (n - sr * .2) | 0, hz = 380 + r() * r() * 1700, len = sr * (.02 + r() * .07) | 0, v = .02 + r() * r() * .10; let p = 0; for (let i = 0; i < len; i++) { const t = i / len; p += TAU * hz * (1 + t * .5) / sr; d[at + i] += Math.sin(p) * v * Math.min(1, t * 12) * (1 - t) * (1 - t); } }
    for (let i = 0; i < F; i++) d[i] = d[i] * i / F + d[n - F + i] * (1 - i / F); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - F) / sr; g.gain.value = .50; s.connect(g).connect(bus); s.start();
  }
  Tanks.add({ key: 'stream', poke: true, name: '日本の清流', sub: '初夏の川の、流れの中', hint: '上のほうを押すと虫が流れてきます。夜はホタルが光ります。', W, D, SURF, top: 4.04, base: .02, eyeY: 1.85, zBack: -1.9, ground, build, kinds, audio, pops: false, exposure: 1.10, bloom: .46, tools: { feed: '虫を落とす', flow: '流れ' },
    water: { night: [.010, .024, .040], low: [.050, .130, .105], high: [.150, .310, .225] }, back: { low: [.040, .105, .085], high: [.165, .345, .245], glow: [.150, .200, .080], nightLow: [.006, .014, .024], nightHigh: [.028, .062, .095] }, fog: { far: .46, side: 1, haze: .02, net: 1.22 } });
})();
