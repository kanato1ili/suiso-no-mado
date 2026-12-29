/* アマゾンの大河。雨季に水没した森の中を、窓からのぞく。生きものの大きさの比は実物より縮めてある（ピラルクーが縦長の画面にも収まるように） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise } = Tank, W = 14, D = 7, X = W / 2, Z = D / 2, SURF = 4.8, TAU = Math.PI * 2, PI = Math.PI;
  const ground = (x, z) => { const b = clamp((Z - z) / D, -.6, 1); return .30 + b * Math.abs(b) * .55 + (noise(x * .55 + 3, 1, z * .6) - .5) * .42 + (noise(x * 2.1, 5, z * 2.1) - .5) * .10; };
  const DROPS = 6;

  /* なめらかなノイズ。sin を使う作り方は、GPU によって升目の境で値が合わず四角い継ぎ目が出るので、掛け算だけで乱す */
  const NOISE = 'varying vec3 vO; float h3(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);} float n3(vec3 p){vec3 i=floor(p),f=p-i;f=f*f*(3.-2.*f);vec2 e=vec2(0.,1.);return mix(mix(mix(h3(i),h3(i+e.yxx),f.x),mix(h3(i+e.xyx),h3(i+e.yyx),f.x),f.y),mix(mix(h3(i+e.xxy),h3(i+e.yxy),f.x),mix(h3(i+e.xyy),h3(i+e.yyy),f.x),f.y),f.z);}\n';
  const stoneMat = (key, color, m) => Tank.aqua(new THREE.MeshPhongMaterial(m), { key, fhead: NOISE, vhead: 'varying vec3 vO;\n', shape: 'vO=position;', color });

  function build(k, api) {
    const { scene, U, add, many, aqua, rocks, rnd, lin, N, blade, join, turn, leafMat, leafDepth, tone, flat, VS, OUT, frond, netted } = k, A = X + 5.2;
    const mesh = (pos, idx, uv) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (uv) g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    /* 底。窓の手前まで続けて、切り口を見せない */
    { const g = new THREE.PlaneGeometry(A * 2, D + 3.8, 190, 84); g.rotateX(-Math.PI / 2); g.translate(0, 0, 1.9); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, ground(p.getX(i), p.getZ(i))); g.computeVertexNormals();
      add(g, stoneMat('silt', `mat3 R=mat3(.36,.48,-.80,-.80,.60,.0,.48,.64,.60); vec3 o=R*vO; float a1=n3(o*1.5+n3(o*3.)*.6),a2=n3(o*6.+a1)*.6+n3(R*o*13.)*.4,a3=n3(R*o*31.); float fine=sm(.6,.15,fwidth(vO.x*31.)); diffuseColor.rgb=mix(vec3(.075,.046,.024),vec3(.27,.185,.105),a1*.55+a2*.30+(a3-.5)*.4*fine+.05); diffuseColor.rgb*=.72+.4*a2;`, { shininess: 3, specular: 0x0c0905 }), 2); }
    /* 奥の森。水に沈んだ幹が、濁りの向こうへ重なって消える */
    { const b = flat(new THREE.PlaneGeometry(40, 9), VS, k.BACK + `float h1(float n){return fract(sin(n*91.7)*4373.5);}
        void main(){ vec3 c=back(vP); float y=clamp(vP.y/uBox.y,0.,1.); float sh=texture2D(uCaus,vec2((vP.x-vP.y*.22)*.045+uT*.002,.31)).r+texture2D(uCaus,vec2((vP.x-vP.y*.26)*.11-uT*.003,.67)).r*.6; c+=mix(uN1*.7,uBg*.55,uDay)*sh*y;
        for(int i=0;i<3;i++){ float f=float(i),s=2.9-f*.55,x=(vP.x+f*1.7+sin(vP.y*.7+f*2.)*.10)/s,id=floor(x),r=h1(id+f*17.3),cx=(id+.28+.44*r)*s-f*1.7,w=(.15+.20*h1(id+f*5.1+3.))*s*.34*(1.+.7*exp(-vP.y*(1.0+r))); float e=.10+.05*(2.-f),d=abs(vP.x+sin(vP.y*.7+f*2.)*.10-cx-(r-.5)*.05*vP.y);
          float m=sm(w+e,w-e,d)*step(.22,r); vec3 k=back(vP)*mix(.62,.30,f*.5); c=mix(c,k,m*(.45+.2*f)); } c=mix(c,mix(uN1,uB1*.92+uBg*.81*exp(-(vP.x+.6)*(vP.x+.6)/10.2),uDay),sm(3.2,4.5,vP.y));
        gl_FragColor=vec4(c,1.);` + OUT); b.position.set(0, 4.2, -Z - .2); b.renderOrder = -3; b.material.depthWrite = false; }
    /* 水面。こずえの隙間から空が明るく抜ける。息つぎや餌の輪が広がる */
    const drop = Array.from({ length: DROPS }, () => new THREE.Vector4(0, 0, 9, 0)); let di = 0; const ring = (x, z, a) => { drop[di++ % DROPS].set(x, z, 0, a); };
    { const f = flat(new THREE.PlaneGeometry(A * 2 + 8, D + 6), VS, k.BACK + `uniform vec4 uDrop[${DROPS}]; void main(){ vec2 q=vP.xz; float a=texture2D(uCaus,q*vec2(.13,.24)+vec2(uDrift*.05,0.)).r,b=texture2D(uCaus,q*vec2(.36,.55)-vec2(uT*.01,uDrift*.03)).r,l=texture2D(uCaus,q*vec2(.021,.043)+.37).r; float w=clamp(a*.7+b*.5,0.,1.4);
        float rg=0.; for(int i=0;i<${DROPS};i++){ vec4 d=uDrop[i]; float r=length(q-d.xy),e=r-d.z*.85; rg+=d.w*(exp(-e*e*70.)-.6*exp(-(e+.2)*(e+.2)*70.))*exp(-d.z*1.1); }
        float open=sm(.02,.45,l+w*.25); vec3 d=mix(vec3(.075,.042,.012),vec3(1.05,.80,.36),clamp(sm(.10,.95,w)*(.45+.75*open)+.22*open,0.,1.)), n=mix(vec3(.010,.014,.022),vec3(.24,.31,.42),sm(.15,.9,w)*(.3+.7*open)); vec3 c=mix(n,d,uDay)*(1.+rg*1.6)+vec3(.5,.42,.25)*max(rg,0.)*mix(.25,1.,uDay);
        float far=clamp((uBox.z-vP.z)/uBox.w,0.,1.2); c=mix(c,mix(uN1,uB1*.92+uBg*.81*exp(-(vP.x+.6)*(vP.x+.6)/10.2),uDay),sm(.35,1.,far)*.95); gl_FragColor=vec4(c,1.);` + OUT, { side: THREE.DoubleSide, uniforms: { ...U, uDrop: { value: drop } } }); f.rotation.x = -Math.PI / 2; f.position.set(0, SURF, 1.5); f.renderOrder = -2; f.material.depthWrite = false; }

    // 水面より上へ伸ばした幹や根を、水面に映った姿として見せる。波でくずれ、しだいに水面の色へ消える
    const MIRROR = ` { float h=vW.y-uBox.y; if(h>-.02){ float w=texture2D(uCaus,vW.xz*vec2(.13,.24)+vec2(vW.y*.35,vW.y*.2)).r,t=clamp(sm(-.02,1.15,h+w*.35)+.22,0.,1.); diffuseColor.rgb*=(1.-t)*.9; glowC=(vec3(.085,.046,.014)+vec3(.55,.40,.18)*w*w)*t*mix(vec3(.5,1.1,2.6),vec3(1.),uDay); } }`;
    /* 幹と板根。ひれのような根が、すそで四方へ張り出す */
    const bark = stoneMat('bark', `float wx=n3(vO*vec3(2.,.8,2.))*.35; float q1=n3(vec3(vO.x*7.+wx*5.,vO.y*.9,vO.z*7.-wx*3.)),q2=n3(vec3(vO.x*17.+vO.z*6.,vO.y*2.6+wx*4.,vO.z*17.-vO.x*6.)),q3=n3(vO*2.3); float cr=sm(.52,.36,q2)*.55+sm(.45,.3,q1)*.45; diffuseColor.rgb=mix(vec3(.30,.215,.125),vec3(.125,.080,.045),q1)*(1.-.62*cr); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.16,.17,.045),sm(.50,.72,q3)*.55*sm(.4,3.,vO.y)); diffuseColor.rgb*=.8+.35*q3;` + MIRROR, { shininess: 6, specular: 0x15100a });
    { const pos = [], idx = []; const trunk = (x, z, r, n, reach, kk, lean = 0, up = 1.5) => {
        const nh = 54, na = 92, o = pos.length / 3, y0 = ground(x, z) - .45;
        for (let i = 0; i <= nh; i++) { const h = Math.pow(i / nh, 1.35) * (SURF + 2.6 - y0), f = Math.exp(-h / up * 1.25), cx = x + lean * h + Math.sin(h * .8 + kk) * .07, cz = z + Math.cos(h * .7 + kk) * .06;
          for (let j = 0; j <= na; j++) { const a = j / na * TAU, c = Math.cos(a), s = Math.sin(a), wv = a + Math.sin(a * 2 + kk) * .22 + (noise(c * 2 + kk, h * .7, s * 2) - .5) * .25, fin = Math.pow(.5 + .5 * Math.cos(n * wv + kk), 4.5), big = .55 + .9 * noise(Math.floor(n * wv / TAU + kk) * 3.1, kk, 2);
            const q = r * (1 + .5 * f + (noise(c * 3 + kk, h * .5, s * 3) - .5) * .34 + (noise(c * 9, h * 1.1 + kk, s * 9) - .5) * .12) + reach * fin * f * big; pos.push(cx + c * q, y0 + h, cz + s * q * .9); } }
        for (let i = 0; i < nh; i++) for (let j = 0; j < na; j++) { const a = o + i * (na + 1) + j, b = a + na + 1; idx.push(a, b, a + 1, a + 1, b, b + 1); }
        rocks.push([x, .9, z, r + reach * .42]); for (let y = 1.9; y < SURF; y += .8) rocks.push([x + lean * (y - y0), y, z, r * 1.25]); };
      trunk(-3.1, -1.9, .42, 6, 1.15, 1.3, .02, 1.7); trunk(2.7, -2.2, .50, 7, 1.25, 4.1, -.03, 1.9); trunk(6.7, -.9, .46, 6, 1.0, 2.2, .04, 1.5); trunk(-6.9, .1, .52, 6, 1.1, 5.4, -.03, 1.6); trunk(-.4, -3.0, .24, 5, .55, 3.0, .05, 1.2); trunk(5.0, -3.0, .22, 5, .5, 6.0, -.06, 1.1); trunk(-5.2, -3.0, .26, 5, .6, 8.0, .03, 1.2); trunk(10.2, -2.2, .5, 6, 1, 9.1, 0, 1.6); trunk(-10.4, -2.4, .5, 6, 1, 7.7, 0, 1.6);
      add(mesh(pos, idx), bark); }
    /* からむ根・垂れる根・ハスの茎。1つの形にまとめる */
    const tubes = () => { const pos = [], idx = []; return { put(pts, r0, r1, m = 9, hit = 0) {
        const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = Math.max(6, Math.round(c.getLength() * 8)), fr = c.computeFrenetFrames(n), v = new THREE.Vector3(), o = pos.length / 3;
        for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), r = (r0 + (r1 - r0) * t) * (i % n ? 1 : .12); if (hit && i % 5 === 0) rocks.push([p.x, p.y, p.z, r + .05]); for (let j = 0; j <= m; j++) { const a = j / m * TAU, q = r * (.82 + .4 * noise(Math.cos(a) * 1.6 + 7, Math.sin(a) * 1.6, t * n * .35 + r0 * 90)); v.copy(p).addScaledVector(fr.normals[i], Math.cos(a) * q).addScaledVector(fr.binormals[i], Math.sin(a) * q); pos.push(v.x, v.y, v.z); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = o + i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } return c; }, done: () => mesh(pos, idx) }; };
    const root = tubes(), sprig = [];
    { const go = (x0, z0, y0, dir, len, r) => { const p = []; let x = x0, z = z0, a = dir; for (let i = 0; i <= 7; i++) { const t = i / 7, g = ground(x, z); p.push([x, y0 * (1 - t) * (1 - t) + g + r * .5 + Math.sin(i * 1.9 + dir * 5) * .07 + (i % 3 === 1 ? .10 : 0), z]); a += rnd(-.55, .55); x += Math.cos(a) * len / 7; z = clamp(z + Math.sin(a) * len / 7, -Z + .3, Z - .5); } root.put(p, r, r * .22, 9); };
      for (const [x, z, y, n] of [[-3.1, -1.7, 1.0, 6], [2.7, -2.0, 1.2, 6], [6.6, -.7, .9, 4], [-6.7, .3, 1.0, 4]]) for (let i = 0; i < n; i++) go(x, z, y * rnd(.4, 1), rnd(-.5, 3.6), rnd(1.6, 3.4), rnd(.05, .12));
      for (const [x, z, n] of [[-3.0, -1.4, 7], [2.5, -1.7, 8], [6.4, -.4, 5], [-6.4, .7, 5], [.3, -2.6, 5]]) for (let i = 0; i < n; i++) { const a = x + rnd(-1.1, 1.1), b = z + rnd(-.4, .5), l = rnd(1.2, 4.3); root.put([[a + rnd(-.3, .3), SURF + 2.2, b], [a, SURF, b], [a + rnd(-.2, .2), SURF - l * .4, b + rnd(-.1, .1)], [a + rnd(-.35, .35), SURF - l * .75, b + rnd(-.15, .15)], [a + rnd(-.4, .4), Math.max(ground(a, b), SURF - l), b + rnd(-.2, .2)]], rnd(.018, .045), .008, 6); }
      // 沈んだ倒木
      root.put([[-1.9, ground(-1.9, .9) + .11, .9], [-.8, ground(-.8, .35) + .14, .35], [.5, .86, -.2], [1.7, 1.25, -.9]], .17, .10, 14, 1); root.put([[.2, .85, -.1], [.45, 1.35, .15], [.9, 1.75, .2]], .07, .02, 9);
      root.put([[4.1, ground(4.1, 1.5) + .08, 1.5], [4.9, ground(4.9, 1.1) + .10, 1.1], [5.7, ground(5.7, .5) + .16, .5]], .14, .08, 12, 1);
      // 水に浸かった枝。葉はまだ緑のまま
      for (const p of [[[-5.6, SURF + .3, -1.6], [-4.9, 4.1, -1.1], [-4.4, 3.3, -.8], [-4.2, 2.6, -.7]], [[-5.0, 4.3, -1.2], [-5.3, 3.6, -.8], [-5.4, 3.0, -.6]], [[4.3, SURF + .3, -1.9], [4.7, 4.0, -1.4], [4.6, 3.2, -1.0], [4.9, 2.5, -.8]], [[4.65, 3.9, -1.35], [4.1, 3.5, -1.0], [3.8, 3.0, -.9]], [[.9, SURF + .3, -2.7], [.7, 4.2, -2.3], [.9, 3.5, -2.0]]]) sprig.push(root.put(p, .05, .014, 7));
      const g = root.done(); add(g, bark); }
    { // 枝の葉。柄があり、先がとがって水の中で垂れる。若葉・古い葉・虫食いのしみが混ざる
      const form = (w, q) => join([frond(9, 4, w, t => [Math.sin(t * 2 + q) * .03, t, -.22 * t * t, t < .11 ? .09 : Math.pow(Math.sin(PI * Math.pow((t - .11) / .89 * .96 + .03, .74)), .85) + .015], .10, .34, 1.6, q)]), G = [form(.185, .4), form(.15, 2.2)], c = tone('#1f3a16', '#55702a'), L = [[], []], v = new THREE.Vector3();
      for (const s of sprig) for (let i = 0; i < N(38); i++) { s.getPointAt(clamp(.16 + .84 * (i + rnd(-.5, .5)) / N(38), 0, 1), v); L[i % 2].push({ x: v.x, y: v.y, z: v.z, s: rnd(.28, .62), ry: i * 2.4 + rnd(-.6, .6), rx: rnd(1.9, 2.85), rz: rnd(-.45, .45), c: c() }); }
      const m = leafMat('sprig', netted + 'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.13,.085,.03),sm(.70,.80,ln(vec2(vV.x*7.+vR*40.,vV.y*11.+vR*13.)))*.7);', .17, 42); G.forEach((g, i) => many(g, m, L[i], 3, leafDepth)); }
    /* 沈んだ落ち葉と、流れてくる落ち葉 */
    const lay = g => { for (let i = 0; i < g.p.length; i += 3) { const y = g.p[i + 1]; g.p[i + 1] = g.p[i + 2]; g.p[i + 2] = y - .5; } return join([g]); }, fall = (w, q) => lay(frond(6, 2, w, t => [Math.sin(t * 3 + q) * .05, t, .045 * Math.sin(t * 3.3 + q * .4) + .015, Math.pow(Math.sin(PI * Math.min(.985, Math.pow(t, .82) * .95 + .03)), .9)], .12, .10, 1.4, q)), dead = fall(.23, .3), dead2 = fall(.15, 2.1), DEAD = 'float mid=sm(.09,.02,abs(vV.x-.5)),sd=sm(.7,.98,abs(fract(vV.y*7.-abs(vV.x-.5)*2.)-.5)*2.); diffuseColor.rgb*=.80+.22*sin(vV.y*3.+vV.x*4.); diffuseColor.rgb*=1.+.45*mid+.18*sd;';
    { const c = tone('#2a1b11', '#80603c'), l = [], l1 = []; for (let i = 0; i < N(2500); i++) { const x = rnd(-X - 2.5, X + 2.5), z = rnd(-Z + .3, Z + 2.2); if (noise(x * .8, 4, z * .8) < rnd(.15, .55)) continue; const s = rnd(.10, .32); (i % 5 < 3 ? l : l1).push({ x, y: ground(x, z) + rnd(.0, .045), z, s, ry: rnd(6.28), rx: rnd(-.16, .16), rz: rnd(-.20, .20), c: c() }); } const lm = leafMat('litter', DEAD, .08, 14); many(dead, lm, l, 2); many(dead2, lm, l1, 2);
      const d = []; for (let i = 0; i < N(46); i++) d.push({ x: rnd(-X - 2, X + 2), y: rnd(.9, SURF - .15), z: rnd(-2.6, 2.3), s: rnd(.14, .30), ry: rnd(6.28), c: c() });
      const LV = k.lv, m = aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 14, specular: 0x0c0906 }), { ...LV, key: 'adrift', leaf: .30, color: DEAD,
        shape: LV.shape + ' { vec3 b=instanceMatrix[3].xyz; float a=uT*(.35+.3*fract(b.x*3.7))+uDrift*1.6+b.z*9.,q=.7*sin(uT*.5+b.y*7.); transformed.yz=mat2(cos(a),sin(a),-sin(a),cos(a))*transformed.yz; transformed.xy=mat2(cos(q),sin(q),-sin(q),cos(q))*transformed.xy; }',
        move: ' { vec3 b=instanceMatrix[3].xyz; float sp=.6+.8*fract(b.z*5.3),L=uBox.x*2.+4.,nx=mod(b.x+uBox.x+2.+(uT*.10+uDrift*2.4)*sp,L)-uBox.x-2.; wp.x+=nx-b.x; wp.y+=sin(uT*.4*sp+b.x*2.)*.16; wp.z+=cos(uT*.3+b.y*3.)*.14; }' }); many(dead, m, d, 0); }
    /* オオオニバスを下から見る。放射状に枝分かれする太い葉脈と、それをつなぐ壁。とげがある */
    { const nr = 16, na = 84, p = [], q = [], idx = []; for (let i = 0; i <= nr; i++) for (let j = 0; j <= na; j++) { const r = Math.pow(i / nr, .8), a = (j / na * .985 + .0075) * TAU, e = 1 + .012 * Math.sin(a * 5); p.push(Math.cos(a) * r * e, .02 * Math.sin(a * 3 + r * 4) * r + .10 * Math.pow(r, 14) - .03 * (1 - r), Math.sin(a) * r * e); q.push(r, j / na); }
      for (let i = 0; i < nr; i++) for (let j = 0; j < na; j++) { const a = i * (na + 1) + j, b = a + na + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
      const pads = [[-4.5, -.9, 1.25], [-1.7, -1.5, 1.0], [1.2, -.4, 1.45], [4.4, -1.5, 1.15], [6.6, .9, 1.2], [-7.6, -1.9, 1.2], [3.1, -3.0, .8], [-3.0, 1.3, .62], [9.4, -1.6, 1.3]].map(([x, z, s], i) => ({ x, y: SURF - .055, z, s, ry: i * 1.7 + .4 }));
      const pad = aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 24, specular: 0x1a1510 }), { key: 'pad', vhead: 'varying vec2 vR;\n', shape: 'vR=uv;', move: ' wp.y+=sin(uT*.7+wp.x*.9+wp.z)*.012*(1.+uFlow*2.);', fhead: 'varying vec2 vR;\n' + Fish.fhead, leaf: .20, normal: Fish.normal,
        color: `{ float r=vR.x,rb=0.,wd=.034-.016*r; for(int i=0;i<4;i++){ float n=i==0?11.:i==1?22.:i==2?44.:88.,r0=i==0?0.:i==1?.26:i==2?.52:.80; float d=abs(fract(vR.y*n+(i==0?0.:.0))-.5)/n*6.283*max(r,.02); rb=max(rb,sm(wd*(1.-float(i)*.17),wd*.25,d)*sm(r0-.03,r0+.05,r)); }
          float rr=r*7.5+.18*sin(vR.y*69.); float cn=sm(.13,.04,abs(fract(rr)-.5)*.62)*.62*sm(.12,.25,r); float fr=sm(.93,.985,r); rb=max(rb,max(cn,fr)); float mt=.5+.5*sin(vR.y*139.+r*31.)*sin(r*47.);
          vec3 cell=mix(vec3(.30,.050,.050),vec3(.22,.24,.035),sm(.25,.95,r)*.55+mt*.25); diffuseColor.rgb=mix(cell,vec3(.66,.42,.22),rb); bumpH=rb*.06; }` });
      many(mesh(p, idx, q), pad, pads); const st = tubes(), sp = [], v = new THREE.Vector3(); for (const a of pads) { const gx = a.x * .92 + .3, gz = a.z * .9 - .3, c = st.put([[a.x, SURF - .05, a.z], [a.x + .1, SURF - 1.2, a.z - .05], [(a.x + gx) / 2 + .15, 2.2, (a.z + gz) / 2], [gx, ground(gx, gz) - .05, gz]], .030, .042, 8); for (let i = 0; i < 26; i++) { c.getPointAt((i + .5) / 26, v); const y = rnd(6.28); sp.push({ x: v.x + Math.sin(y) * .04, y: v.y, z: v.z + Math.cos(y) * .04, s: rnd(.05, .085), w: .010, ry: y, rx: 1.45 }); } }
      const sm = stoneMat('stalk', 'float s1=n3(vO*vec3(9.,1.6,9.)); diffuseColor.rgb=mix(vec3(.085,.075,.026),vec3(.20,.085,.045),s1)*(.55+.12*vO.y);', { shininess: 16, specular: 0x14120c }); add(st.done(), sm); const cone = new THREE.ConeGeometry(1, 1, 5); cone.translate(0, .5, 0); many(cone, sm, sp, 0); }

    /* 触ると底の泥が舞う */
    const cloud = { value: new THREE.Vector4(0, -9, 0, 9) }; { const n = 34, p = [], r = []; for (let i = 0; i < n; i++) { const a = rnd(TAU), q = Math.sqrt(rnd()); p.push(Math.cos(a) * q, rnd(), Math.sin(a) * q); r.push(rnd()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(r, 1));
      const m = new THREE.ShaderMaterial({ uniforms: { ...U, uPuff: cloud }, transparent: true, depthWrite: false, vertexShader: k.COMMON + 'uniform float uScale; uniform vec4 uPuff; attribute float aR; varying float vA; void main(){float t=uPuff.w,e=1.-exp(-t*1.6);vec3 p=uPuff.xyz+position*vec3(.75,.55,.55)*(.15+e)*(.6+.6*aR);p.x+=uFlow*t*.6;p.y+=.06*t*aR;vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.25+.55*e)*(.6+.6*aR)*uScale/-m.z;vA=exp(-t*.85)*sm(0.,.12,t)*.20;}', fragmentShader: k.COMMON + 'varying float vA; void main(){if(vA<.003)discard;float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.02,.022,.03),vec3(.36,.23,.10),uDay),sm(.5,.05,d)*vA);}' });
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; scene.add(o); }
    /* 木漏れ日。こずえの隙間から、太さの違う光の束が斜めに落ちる */
    { const g = new THREE.PlaneGeometry(1, 1); for (let i = 0; i < N(13); i++) { const o = flat(g, VS, `void main(){float e=sin(vU.x*3.1416);float n=texture2D(uCaus,vec2(vU.x*.09+${(i * .137).toFixed(3)}+uT*.003,${(i * .31).toFixed(2)}+uT*.005)).r;float a=e*e*sm(1.,.80,vU.y)*(.10+.90*vU.y)*(.35+n*1.3)*${(i % 3 ? .13 : .26).toFixed(2)}*mix(.30,1.,uDay);gl_FragColor=vec4(mix(vec3(.35,.48,.75),vec3(1.,.77,.36),uDay)*a,1.);}`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); o.scale.set(i % 3 ? rnd(.3, .8) : rnd(1.0, 1.9), SURF - .1, 1); o.position.set(-X - .4 + i * (W + 1.6) / 12 + rnd(-.5, .5), SURF / 2 + .1, rnd(-2.6, 1.6)); o.rotation.z = -.23; o.renderOrder = 8; } }
    k.motes(420, .20, 1.15, 'vec3(1.,.82,.50)');
    const sun = k.sun({ pos: [-2.2, 9.2, 3.4], day: '#ffe6b8', night: '#7f97d8', skyDay: '#dcc08a', skyNight: '#2f4468', groundDay: '#6b4a22', groundNight: '#0c1018', power: [.62, 2.9], fill: [.62, .56] });
    env.ring = ring; env.stir = (x, y, z) => cloud.value.set(x, y, z, 0);
    return {
      light: sun, step(dt) { for (const d of drop) d.z = Math.min(9, d.z + dt); cloud.value.w = Math.min(9, cloud.value.w + dt); const f = U.uFlow.value; U.uFog.value.z = FOG.haze + f * 1.15; },   // 増水で濁る。値は開くたびに stage が戻す
      feed(x) { for (let i = 0; i < 3; i++) ring(x + rnd(-.7, .7), Z - 1.7 + rnd(-.4, .4), .8); return false; },
      touch(x, y, z) { const g = ground(x, z); if (y < 1.35) env.stir(x, g + .05, z); if (y > 3.4) ring(x, z, .9); return false; },
      event() { const s = api.kindOf('pirarucu'), f = s.list[Math.floor(rnd(s.list.length))]; f.next = 0; }
    };
  }
  const env = {}, FOG = { far: .95, side: 1, haze: .12, net: .8 };

  /* ── 生きもの ── */
  const FINE = 'float fine=sm(.55,.22,fwidth(sq.x)); bumpH-=se*(1.-rim)*sf*.0019*LEN;';   // 大きい魚は、うろこの凹凸が強く出すぎるので弱める
  /* 息つぎ。水面の一点を餌のように目ざし、口が届いたら吸って、泡と輪を残して潜る */
  const breathe = (f, dt, A) => {
    f.full = 0; if ((f.next -= dt) < 0 && !f.food && f.scare < .1) { const c = f.gulp || (f.gulp = {}); Object.assign(c, { on: true, t: 1, tab: false, down: false, by: 1, x: clamp(f.x + Math.cos(f.yaw) * 2.6, -X + 1.3, X - 1.3), y: SURF - .34, z: clamp(f.z, -.6, 1.4) }); f.food = c; f.zeal = .95; f.next = A.rnd(20, 38); f.up = 9; }
    if (f.up > 0) { f.up -= dt; f.look = 1; if (!f.gulp.on) { f.up = 0; const h = Math.cos(f.yaw) * f.size * .46; env.ring(f.x + h, f.z, 1.8); A.puff(f.x + h, SURF - .30, f.z, 9); A.blip(190, .10); } else if (f.up <= 0 || f.food !== f.gulp) { f.up = 0; f.gulp.on = false; if (f.food === f.gulp) f.food = null; } }
    A.swim(f, dt);
  };
  const kinds = {
    pirarucu: { name: 'ピラルクー', note: '世界最大級の淡水魚。水面に上がって空気を吸う', n: 2, len: 2.55, lay: [1.75, 2.9], v: .46, spread: [2.6, .35, .5], wave: [.17, .05], turn: .42, lim: .5, low: 1.2, max: 2.2, dot: '#ff6a4a', part: [42, 4.6, .85, .20, .30, 17], iris: 'vec3(.52,.36,.14)',
      init(f, i) { f.next = 6 + i * 11; f.x = [-1.6, 3.4][i]; f.yaw = 0; }, act: breathe,
      lead(S, t) { S.ax = 4.6 * Math.sin(t * .085); S.ay = 2.3 + .5 * Math.sin(t * .06 + 2); S.az = .75 + .55 * Math.sin(t * .05); },
      shape(b, F) {
        b.body([.010, .034, .048, .059, .066, .070, .071, .069, .065, .058, .048, .037, .027], [.018, .042, .056, .066, .073, .076, .076, .073, .068, .059, .048, .037, .027], [.026, .049, .058, .064, .068, .069, .067, .062, .054, .043, .031, .020, .010], -.405, 46, 22);
        b.fin(F.TAIL, [-.385, -.030, 0], [-.385, .030, 0], [-.488, .062, 0], [-.488, -.062, 0], .16, 14, 7);
        b.fin(F.FIN, [-.165, .068, 0], [-.382, .030, 0], [-.432, .066, 0], [-.265, .134, 0], .12, 16, 5); b.fin(F.FIN, [-.175, -.066, 0], [-.382, -.030, 0], [-.432, -.066, 0], [-.27, -.130, 0], .12, 16, 5);
        F.pair(b, [.285, -.052, .052], [.262, -.066, .046], [.150, -.125, .105], [.165, -.085, .125]); F.pair(b, [-.035, -.074, .026], [-.06, -.074, .024], [-.145, -.112, .052], [-.115, -.118, .058]);
        b.eyes(.416, .022, .0475, .0125); return b.done();
      },
      skin: FINE + `
        vec3 bk=vec3(.052,.066,.052); col=mix(vec3(.185,.200,.145),bk,sm(-.15,.75,v)); col=mix(col,vec3(.40,.345,.25),sm(-.40,-.92,v)*.75*sm(.75,.45,u));
        float r=sm(.26,.92,u)*sm(1.02,.55,abs(v)*.6), cr=sm(.42,.70,se)*sm(1.0,.90,se)*(.6+.8*sh); cr=mix(.42,cr,fine); col=mix(col,vec3(.62,.045,.028),clamp(cr*r*1.05,0.,.95)*sm(.18,.24,u)); col=mix(col,vec3(.36,.045,.03),sm(.70,1.,u)*.38);
        float hd=sm(.205,.185,u); float pl=sin(u*150.+v*5.)*sin(v*17.+u*60.); col=mix(col,mix(vec3(.23,.215,.135),vec3(.075,.085,.062),sm(-.3,.7,v))*(1.+.16*pl),hd); bumpH+=hd*pl*.0004*LEN; sheen=.34; glow=vec3(.10,.004,.002)*cr*r*.35;
        if(part>.5){ float m=sin(w*19.+v*6.+sin(v*9.+seed*9.)*1.3)*sin(v*13.-w*7.+sin(w*17.)*1.2); col=mix(vec3(.10,.050,.036),vec3(.50,.052,.030),sm(-.5,.8,m)*(part<2.5?.85:.35)); alpha=.97; if(part>2.5){col=mix(col,vec3(.16,.11,.075),.6);alpha=.9;} }` },
    arowana: { name: 'シルバーアロワナ', note: '水面近くを泳ぎ、上を向いた口で落ちてきた虫などを食べる', n: 3, len: 1.5, lay: [SURF - .68, SURF - .56], v: .44, spread: [2.6, .06, .9], wave: [.11, .08], turn: .62, lim: .34, low: SURF - .5, max: 3.0, dot: '#e6efe9', part: [31, 2.15, 1, .215, .75, 26], iris: 'vec3(.72,.58,.26)',
      lead(S, t) { S.ax = 3.6 * Math.sin(t * .07 + 1.2); S.ay = SURF - .62; S.az = -.05 + .7 * Math.sin(t * .06); }, motion: 'transformed.z+=(.010+.010*aI.w)*sin(aI.y*.8-u*8.5)*sm(.1,.5,u);',
      shape(b, F) {
        const bow = u => u < .2 ? .030 * Math.pow(1 - u / .2, 1.6) : 0;
        b.body([.006, .022, .037, .046, .049, .050, .050, .049, .046, .041, .034, .026, .018], [.012, .058, .084, .097, .102, .102, .098, .090, .079, .065, .048, .031, .019], [.007, .023, .031, .035, .036, .036, .035, .032, .028, .022, .016, .010, .005], -.425, 42, 18, bow);
        b.fin(F.FIN, [-.075, .047, 0], [-.418, .018, 0], [-.452, .046, 0], [-.135, .092, 0], .16, 22, 4); b.fin(F.FIN, [.015, -.098, 0], [-.418, -.019, 0], [-.452, -.050, 0], [-.055, -.162, 0], .16, 26, 4); b.fin(F.TAIL, [-.415, -.018, 0], [-.415, .018, 0], [-.488, .036, 0], [-.488, -.036, 0], .2, 10, 5);
        F.pair(b, [.285, -.060, .030], [.268, -.078, .028], [.060, -.165, .115], [.085, -.120, .130]); F.pair(b, [.075, -.098, .012], [.055, -.098, .012], [-.055, -.150, .035], [-.035, -.155, .040]);
        for (const s of [-1, 1]) b.hair(F.LEG, [[.494, .020, .006 * s], [.520, .034, .012 * s], [.548, .052, .018 * s], [.578, .056, .024 * s]], .0042); b.eyes(.436, .022, .0225, .0165); return b.done();
      },
      skin: FINE + `
        col=mix(vec3(.56,.57,.52),vec3(.23,.27,.22),sm(.25,.95,v)); col=mix(col,vec3(.78,.76,.68),sm(.0,-.8,v)*.7); float ed=sm(.62,.93,se); col=mix(col,vec3(.62,.36,.33),ed*fine*.55*sm(.2,.3,u)); col+=vec3(.02,.05,.06)*(sh-.4)*fine;
        col=mix(col,vec3(.15,.17,.14),sm(.55,1.,v)*.55); sheen=.8; glow=vec3(.050,.050,.042); col*=1.-.55*sm(.010,.0,abs(v-.62+u*7.))*sm(.10,.08,u);
        if(part>.5){ sheen=.3; col=mix(vec3(.46,.43,.36),vec3(.40,.24,.21),v); alpha=.86; if(part>2.5){col=vec3(.58,.54,.44);alpha=.62*ray;} if(part>4.5){col=vec3(.62,.54,.42);alpha=1.;} }` },
    redtail: { name: 'レッドテールキャット', note: '赤い尾と白い腹、長いひげの大ナマズ。底で暮らす', n: 1, len: 1.65, lay: [0, 0], v: .34, spread: [2.6, 0, 1.5], floor: true, home: [.4, 3.2], zlo: 1.35, turn: .55, wave: [.14, .06], dot: '#ff8a3c', part: [20, 1, 0, .275, -.30, 12], iris: 'vec3(.30,.22,.12)',
      init(f) { f.x = 1.4; f.z = 1.7; f.yaw = 2.9; f.wait = 3; }, act(f, dt, A) { A.crawl(f, dt); f.pitch = Math.max(f.pitch, -.09); },
      shape(b, F) {
        b.body([.022, .058, .080, .094, .104, .108, .104, .092, .076, .060, .047, .040], [.024, .050, .060, .064, .068, .070, .068, .062, .054, .047, .042, .040], [.066, .108, .124, .130, .126, .112, .092, .070, .050, .034, .022, .013], -.335, 34, 20);
        F.fork(b, -.335, .038, .165, .125, .105); b.fin(F.FIN, [.115, .104, 0], [.005, .102, 0], [-.055, .175, 0], [.045, .235, 0], .12, 9, 6); b.fin(F.FIN, [-.155, .068, 0], [-.255, .046, 0], [-.300, .092, 0], [-.225, .112, 0], .1, 7, 4); b.fin(F.FIN, [-.150, -.052, 0], [-.225, -.045, 0], [-.285, -.105, 0], [-.215, -.120, 0], .1, 7, 4);
        F.pair(b, [.235, -.040, .110], [.185, -.048, .108], [.045, -.062, .230], [.125, -.055, .262]); F.pair(b, [.000, -.062, .050], [-.040, -.060, .046], [-.110, -.068, .120], [-.055, -.066, .135]);
        for (const s of [-1, 1]) { b.hair(F.LEG, [[.465, .010, .070 * s], [.520, .030, .125 * s], [.500, .010, .200 * s], [.420, -.030, .270 * s], [.310, -.055, .315 * s]], .0085); b.hair(F.LEG, [[.470, -.030, .040 * s], [.510, -.045, .070 * s], [.520, -.062, .115 * s], [.480, -.066, .160 * s]], .006); b.hair(F.LEG, [[.455, -.035, .022 * s], [.480, -.055, .035 * s], [.480, -.066, .060 * s]], .005); } b.eyes(.372, .062, .070, .0135); return b.done();
      },
      skin: `
        float ln=.02+.24*sm(.05,.45,u)-.10*sm(.6,1.,u)+.05*sin(u*19.+seed*5.); float top=sm(ln-.05,ln+.07,v); float mo=sin(u*47.+sin(v*7.)*2.)*sin(v*11.+u*29.);
        vec3 dk=vec3(.052,.047,.040)*(1.+.35*mo), wh=vec3(.80,.72,.55); col=mix(wh,dk,top); col=mix(col,vec3(.60,.47,.30),sm(.10,.0,abs(v-ln+.09))*.45*sm(.2,.4,u));
        vec2 q=vec2(u*62.,v*7.); float dt=sm(.30,.16,length(fract(q)-.5)+.12*sin(floor(q.x)*7.+floor(q.y)*3.)); col=mix(col,vec3(.022,.020,.018),dt*sm(.34,.22,u)*sm(-.15,.2,v)*.85); col=mix(col,vec3(.50,.46,.40),sm(-.55,-1.,v)*.35); col=mix(col,vec3(.70,.12,.03),sm(.93,1.,u)*.9); sheen=.35;
        if(part>.5){ if(part<1.5){col=mix(vec3(.80,.115,.022),vec3(.92,.20,.035),v);alpha=.97;col*=.8+.3*rib;glow=vec3(.10,.008,.0);} else if(part<2.5){col=mix(vec3(.060,.052,.045),vec3(.88,.23,.04),sm(.45,.9,v));alpha=.97;} else if(part<3.5){col=mix(vec3(.07,.06,.05),vec3(.62,.20,.06),sm(.6,1.,v));alpha=.96;} else if(part>4.5){col=mix(vec3(.62,.54,.42),vec3(.10,.085,.07),step(.0,v)*.55);alpha=1.;} }` },
    piranha: { name: 'ピラニア・ナッテリー', note: '赤い腹が目印。20〜30匹ほどの群れをつくる', n: 16, len: .62, lay: [1.5, 2.7], v: .62, spread: [1.35, .48, .85], wave: [.10, .06], low: .75, max: 4.6, fear: 2.1, dot: '#ffb08a', part: [44, 7.5, .5, .275, -.12, 12], iris: 'vec3(.70,.16,.05)',
      act(f, dt, A) { const c = f.food; A.swim(f, dt); if (c && c !== f.food && !c.on) { f.look = A.rnd(.08, .9); if (A.rnd() < .5) A.puff(f.x, f.y, f.z, 1); if (c.y > SURF - .3) env.ring(c.x, c.z, .8); } if (f.full > 3) f.full = 3; },
      shape(b, F) {
        b.body([.040, .098, .142, .172, .190, .195, .185, .162, .128, .088, .056, .040], [.050, .118, .160, .186, .196, .192, .174, .144, .106, .070, .048, .040], [.026, .052, .064, .070, .071, .067, .058, .046, .033, .022, .014, .009], -.305, 28, 16);
        F.fork(b, -.300, .040, .185, .165, .125); b.fin(F.FIN, [.030, .190, 0], [-.110, .160, 0], [-.170, .232, 0], [-.055, .300, 0], .08, 9, 5); b.fin(F.FIN, [-.190, .098, 0], [-.225, .078, 0], [-.262, .118, 0], [-.232, .136, 0], 0, 3, 2); b.fin(F.FIN, [-.075, -.172, 0], [-.290, -.042, 0], [-.325, -.095, 0], [-.155, -.262, 0], .05, 12, 5);
        F.pair(b, [.200, -.085, .068], [.190, -.118, .064], [.085, -.172, .115], [.105, -.110, .135]); F.pair(b, [.060, -.188, .022], [.030, -.190, .022], [-.030, -.245, .045], [.010, -.255, .045]); b.eyes(.362, .030, .0545, .037); return b.done();
      },
      skin: FINE + `
        col=mix(vec3(.40,.41,.39),vec3(.085,.098,.100),sm(.05,.85,v)); float gl=step(.80,sh)*fine; col=mix(col,vec3(.92,.88,.72),gl*.75*sm(.95,.4,abs(v))); vec2 q=vec2(u*21.,v*6.5); q.x+=.5*mod(floor(q.y),2.); col*=1.-.42*sm(.34,.18,length(fract(q)-.5))*sm(-.2,.2,v)*sm(.25,.35,u);
        float red=sm(.02,-.42,v+.10*sin(u*7.))*sm(.86,.48,u)*sm(-.02,.10,u); col=mix(col,vec3(.80,.105,.018),red*.94); sheen=1.7+gl*2.; glow=vec3(.17,.014,.0)*red*.6+vec3(.10,.095,.07)*gl; col*=1.-.4*sm(.10,.03,length(vec2((u-.315)*1.2,(v-.05)*.22)));
        if(part>.5){ if(part<1.5){col=mix(vec3(.12,.12,.11),vec3(.030,.030,.032),sm(.4,.85,v));alpha=mix(.72,.94,v)*(.8+.2*rib);} else if(part<2.5){ col=vec3(.070,.068,.064);alpha=.90; } else {col=vec3(.80,.20,.06);alpha=.72*ray;} }` },
    ray: { name: 'ポルカドット・スティングレイ', note: '淡水のエイ。黒地に白い水玉。ブラジルのシングー川にすむ', n: 2, len: 1.75, lay: [0, 0], v: .42, spread: [2.4, 0, 1.7], floor: true, home: [-1.2, 3.0], zlo: 1.5, turn: .6, wave: [0, 0], sort: false, dot: '#ffffff', part: [20, 1, 0, 0, 0, 4], iris: 'vec3(.62,.52,.32)',
      init(f, i) { f.x = [-2.0, 4.6][i]; f.z = [1.9, 2.2][i]; f.yaw = [.35, 3.6][i]; f.wait = i * 3 + 1; f.tilt = f.lift = 0; },
      act(f, dt, A) {   // 底すれすれをすべる。体は底の傾きに沿わせる
        A.crawl(f, dt); const c = Math.cos(f.yaw), s = -Math.sin(f.yaw), h = f.size * .16, q = A.near(dt, 5), sp = Math.hypot(f.vx, f.vz), a = Math.atan2(ground(f.x + c * h, f.z + s * h) - ground(f.x - c * h, f.z - s * h), h * 2), b = Math.atan2(ground(f.x + s * h, f.z - c * h) - ground(f.x - s * h, f.z + c * h), h * 2);
        f.tilt += (a - f.tilt) * q; f.lift += (clamp(sp * .5, 0, .3) - f.lift) * A.near(dt, 2); f.pitch = f.tilt; f.roll += (b + f.kH * .10 - f.roll) * q; f.y = ground(f.x, f.z) + .06 + f.lift * .55; f.amp = clamp(sp * 2.2, .10, 1.2); if (f.scare > .9 && !f.dust) { f.dust = 1; env.stir(f.x, f.y, f.z); } if (f.scare < .1) f.dust = 0;
      },
      vhead: 'varying vec2 vD;\n', fhead: 'varying vec2 vD;\n', motion: 'vD=position.xz; { float e=sm(.07,.27,abs(position.z)+max(0.,position.x-.30)*.8)*step(aK.z,.5); transformed.y+=e*(.010+.048*aI.w)*sin(aI.y*1.1-u*13.)+e*.012; }',
      shape(b, F) {
        const b1 = [.004, .013, .020, .028, .040, .052, .060, .060, .052, .038, .024, .016, .012];
        b.body(b1, b1.map(v => v * .32), [.030, .125, .190, .232, .258, .272, .276, .270, .252, .216, .158, .085, .026], -.055, 40, 40); b.hair(F.LEG, [[-.03, .006, 0], [-.10, .012, 0], [-.18, .012, 0], [-.27, .012, 0], [-.37, .014, 0], [-.50, .018, 0]], .024); b.hair(F.PEC, [[-.24, .018, 0], [-.29, .030, 0], [-.335, .032, 0]], .006);
        for (const s of [-1, 1]) b.fin(F.FIN, [-.010, .004, .085 * s], [-.050, .004, .018 * s], [-.105, .003, .035 * s], [-.085, .003, .110 * s], .2, 6, 4); b.eyes(.262, .058, .040, .0145); return b.done();
      },
      skin: `
        vec2 p=vD*13.; col=vec3(.026,.024,.024); float s=0.; vec2 g=floor(p),f0=fract(p); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){ vec2 c=vec2(float(i),float(j)),h=fract(sin(vec2(dot(g+c+floor(seed*50.),vec2(127.1,311.7)),dot(g+c,vec2(269.5,183.3))))*43758.5453); float d=length(c+.5+(h-.5)*.45-f0),R=.23+.13*h.x; float o=sm(R+.05,R-.04,d); if(h.y>.55)o*=1.-.9*sm(R*.55,R*.32,d); s=max(s,o); }
        float ed=sm(.215,.268,abs(vD.y)); s*=1.-.5*ed; if(part<.5){ col=mix(col,vec3(.86,.83,.72),s*step(.0,v)); if(v<-.02)col=vec3(.62,.58,.50); } sheen=.8; glow=vec3(.05,.047,.038)*s;
        if(part>.5){ alpha=1.; if(part>1.5&&part<2.5){col=mix(vec3(.030,.027,.026),vec3(.8,.76,.66),s*.7);} if(part>4.5){ float bn=sm(.0,.5,sin(v*52.)); col=mix(vec3(.030,.027,.026),vec3(.62,.58,.48),bn*.75); } if(part>2.5&&part<3.5)col=vec3(.55,.48,.36); }` },
    tetra: { name: 'カージナルテトラ', note: '体長3〜4cmの小さな魚。青い線の下は、頭から尾まで赤い', n: 26, len: .27, lay: [2.2, 3.7], v: .50, spread: [1.2, .42, .6], fear: 1.5, dot: '#4fd8f5', part: [34, 3.2, .5, .225, -.10, 9], iris: 'vec3(.16,.50,.58)', shadow: false, shape: () => Fish.shape.neon(),
      skin: `
        col=mix(vec3(.30,.31,.24),vec3(.070,.080,.045),sm(.30,.75,v)); float edge=.5-.30*sm(.55,.95,u),blue=sm(.0,.08,v)*sm(edge+.06,edge-.06,v)*sm(.98,.88,u)*sm(.02,.08,u),red=sm(.10,.18,u)*sm(.05,-.03,v)*sm(-.95,-.75,v);
        col=mix(col,vec3(.88,.035,.02),red); col=mix(col,vec3(.03,.60,.90),blue); glow=vec3(.0,.50,.70)*blue*.8+vec3(.42,.01,.0)*red*.35; sheen=.6+blue; if(part>.5){ col=clear; alpha=.24*ray; if(part<1.5){ col=mix(col,vec3(.8,.1,.08),sm(.35,.0,v)*.8); alpha=mix(alpha,.6,sm(.3,.0,v)); } }` }
  };
  Tanks.add({ key: 'amazon', poke: true, name: 'アマゾンの大河', sub: '水に沈んだ森の、巨大魚', hint: '上のほうを押すと餌が落ちます。底を押すと泥が舞います。', W, D, SURF, top: 4.62, base: .02, eyeY: 2.0, zBack: -2.0, ground, build, kinds, exposure: 1.10, bloom: .50, tools: { flow: '増水' },
    water: { night: [.012, .016, .022], low: [.034, .017, .006], high: [.165, .087, .026] }, back: { low: [.022, .011, .004], high: [.140, .072, .021], glow: [.36, .215, .066], nightLow: [.008, .010, .014], nightHigh: [.040, .052, .072] }, fog: FOG });
})();
