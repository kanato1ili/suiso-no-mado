/* 水の中を作る共通の道具: 乱数・水の中の見え方（材質）・石・水草・水面・光・泡。水槽ごとの中身は tanks/ に置く */
const Tank = (() => {
  'use strict';
  const { clamp, ss, LEVEL } = Shell, rich = clamp((LEVEL + 3) / 10, .45, 1.15);

  /* 種を固定した乱数と、なめらかなノイズ */
  const SEED = 20261228; let seed = SEED, scope = ''; const rnd = (a = 1, b) => { seed = (seed * 16807) % 2147483647; const r = seed / 2147483647; return b === undefined ? r * a : a + r * (b - a); };
  const hash = (x, y, z) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
  const noise = (x, y, z) => {
    const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = t => t * t * (3 - 2 * t), u = f(x - i), v = f(y - j), w = f(z - k), L = (a, b, t) => a + (b - a) * t, h = (a, b, c) => hash(i + a, j + b, k + c);
    return L(L(L(h(0, 0, 0), h(1, 0, 0), u), L(h(0, 1, 0), h(1, 1, 0), u), v), L(L(h(0, 0, 1), h(1, 0, 1), u), L(h(0, 1, 1), h(1, 1, 1), u), v), w);
  };
  const lin = h => new THREE.Color(h).convertSRGBToLinear();

  /* ── みんなで使う値 ── */
  const v3 = () => ({ value: new THREE.Vector3() });
  const U = {
    uT: { value: 0 }, uFlow: { value: 0 }, uDrift: { value: 0 }, uDay: { value: 1 }, uTouch: { value: new THREE.Vector4(0, 0, 0, 0) },
    uCaus: { value: null }, uScale: { value: 1000 },
    uBox: { value: new THREE.Vector4(6, 4.36, 2.25, 4.5) },   // 幅の半分・水面の高さ・奥行の半分・奥行
    uFog: { value: new THREE.Vector4(.62, 1, 0, 1) },         // 奥の濁り（2乗で効く）・左右の濁り・奥の濁り（距離に比例）・光の網の強さ
    uWn: v3(), uW0: v3(), uW1: v3(), uB0: v3(), uB1: v3(), uBg: v3(), uN0: v3(), uN1: v3()
  };

  /* ── 水の中の見え方を、three の材質に足す ──
     水面の光の網・奥ほど水の色に溶ける・水草の揺れ。影と合わせるため、位置はいったん世界座標で動かす */
  // sm は、向きが逆でも使える smoothstep（本家は、大きい方を先に書くと結果が決まっていない）
  const COMMON = 'uniform float uT,uFlow,uDay,uDrift; uniform vec4 uTouch,uBox,uFog; uniform vec3 uWn,uW0,uW1,uB0,uB1,uBg,uN0,uN1;\nfloat sm(float a,float b,float x){x=clamp((x-a)/(b-a),0.,1.);return x*x*(3.-2.*x);}\n';
  const SWAY = `
    { float k=aH*aH*length(instanceMatrix[1].xyz); vec3 b=instanceMatrix[3].xyz;
      float s=sin(uT*1.1+b.x*1.3+b.z*.9-aH*2.2)*.055+sin(uT*.63+b.x*2.7)*.035, g=sin(uT*5.+b.x*3.-aH*4.)*.05;
      wp.x+=k*(s*(1.+uFlow)+uFlow*(.42+g)); wp.z+=k*cos(uT*.8+b.x*1.9-aH*2.)*.045; wp.y-=k*uFlow*uFlow*.13;
      vec3 d=wp.xyz-uTouch.xyz; d.z*=.55; float f=exp(-dot(d,d)*1.5)*uTouch.w*min(k,1.6); wp.xyz+=normalize(d+vec3(.001,0.,0.))*f*.34; }`;
  function aqua(m, o = {}) {
    m.onBeforeCompile = s => {
      Object.assign(s.uniforms, U, o.uniforms);
      s.vertexShader = COMMON + 'varying vec3 vW;\n' + (o.vhead || '') + s.vertexShader
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.shape || ''))
        .replace('#include <project_vertex>', `vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwp=modelMatrix*wp;${o.move || ''}\nvW=wp.xyz; vec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`)
        .replace('#include <worldpos_vertex>', 'vec4 worldPosition=wp;');
      s.fragmentShader = COMMON + 'uniform sampler2D uCaus; varying vec3 vW; float glowA=0.; vec3 glowC=vec3(0.); float sheenK=1.;\n' + (o.fhead || '') + '\n' + s.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + (o.color || ''))
        .replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n' + (o.normal || ''))
        .replace('#include <lights_fragment_begin>', `#include <lights_fragment_begin>
          { vec2 cp=vW.xz*.30+vec2(vW.y*.10,vW.y*.05); float ca=texture2D(uCaus,cp).r; float up=clamp(vW.y/uBox.y,0.,1.);
            reflectedLight.directDiffuse*=mix(1.05,.50+ca*1.75,uFog.w)*(.62+.45*up); reflectedLight.directSpecular*=sheenK*(.6+ca);
            ${o.leaf ? `reflectedLight.directDiffuse+=diffuseColor.rgb*directionalLights[0].color*${o.leaf}*(.45+up*.8)*(.7+ca)*(.60+1.0*max(0.,-dot(normal,directionalLights[0].direction)));` : ''}${o.gloss || ''} }`)
        .replace('#include <tonemapping_fragment>', `
          { gl_FragColor.rgb+=glowC*mix(.18,1.,uDay); float far=clamp((uBox.z-vW.z)/uBox.w,0.,1.2), edge=clamp((abs(vW.x)-uBox.x+1.4)*.12,0.,.3)*uFog.y;
            vec3 water=mix(uWn,mix(uW0,uW1,clamp(vW.y/uBox.y,0.,1.)),uDay);
            gl_FragColor.rgb=mix(gl_FragColor.rgb,water,1.-exp(-(far*far*uFog.x+far*uFog.z+edge))); }
          #include <tonemapping_fragment>`);
    };
    m.customProgramCacheKey = (k => () => k)(scope + (o.key || 'aqua')); return m;
  }
  const depth = o => { const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, side: THREE.DoubleSide }); m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = COMMON + (o.vhead || '') + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + (o.shape || '')).replace('#include <project_vertex>', `vec4 wp=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nwp=instanceMatrix*wp;\n#endif\nwp=modelMatrix*wp;${o.move || ''}\nvec4 mvPosition=viewMatrix*wp; gl_Position=projectionMatrix*mvPosition;`); }; m.customProgramCacheKey = (k => () => k)(scope + 'd' + o.key); return m; };

  /* 押しのける相手（石など）: [x, y, z, 半径]。魚が避けるのにも使う */
  const rocks = [];
  const bubbleShader = 'void main(){float d=length(gl_PointCoord-.5)*2.;if(d>1.)discard;vec2 q=gl_PointCoord-vec2(.34,.30);float r=sm(.62,.95,d)*sm(1.,.93,d),h=sm(.17,.05,length(q));gl_FragColor=vec4(mix(vec3(.45,.6,.95),vec3(.94,1.,.98),uDay),(r*.75+h+.07)*vA);}';

  /* 三角形ごとに分かれた頂点の法線を、同じ位置どうしでならす */
  function smooth(g) { const p = g.attributes.position, n = g.attributes.normal, m = new Map(), key = i => Math.round(p.getX(i) * 2e3) + ',' + Math.round(p.getY(i) * 2e3) + ',' + Math.round(p.getZ(i) * 2e3); for (let i = 0; i < p.count; i++) { const k = key(i), v = m.get(k) || [0, 0, 0]; v[0] += n.getX(i); v[1] += n.getY(i); v[2] += n.getZ(i); m.set(k, v); } for (let i = 0; i < p.count; i++) { const v = m.get(key(i)), l = Math.hypot(...v) || 1; n.setXYZ(i, v[0] / l, v[1] / l, v[2] / l); } }

  /* 水面の光の網。小さな絵を毎コマ1枚作り、みんなで使う */
  let rt = null, cs, cc0;
  function caustic(R) {
    if (!rt) {
      rt = new THREE.WebGLRenderTarget(256, 256, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, depthBuffer: false }); cs = new THREE.Scene(); cc0 = new THREE.Camera();
    const cm = new THREE.ShaderMaterial({ uniforms: { t: U.uT, f: U.uFlow }, depthTest: false, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: `varying vec2 u;uniform float t,f;void main(){float T=t*.55+23.;vec2 p=mod(u*6.28318531,6.28318531)-250.,i=p;float c=1.;for(int n=0;n<4;n++){float q=T*(1.-3.5/float(n+1));i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));vec2 s=vec2(sin(i.x+q),cos(i.y+q)),e=p*.005*s.yx;c+=abs(s.x*s.y)/sqrt(dot(e,e)+1e-6);}c=1.17-pow(c/4.,1.4);c*=c;c*=c;c*=c;gl_FragColor=vec4(vec3(clamp(c,0.,1.)),1.);}` });
    cs.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), cm)); U.uCaus.value = rt.texture;
    }
    const a = R.autoClear; R.setRenderTarget(rt); R.render(cs, cc0); R.setRenderTarget(null); R.autoClear = a;
  }

  /* ── 水槽を開くとき、stage.js が最初に呼ぶ ── 寸法と水の色を決め、乱数を元に戻す */
  const WATER = { night: [.010, .030, .075], low: [.014, .075, .090], high: [.10, .31, .31] }, BACKC = { low: [.012, .070, .090], high: [.13, .43, .44], glow: [.20, .28, .21], nightLow: [.006, .018, .050], nightHigh: [.035, .085, .20] };
  function open(def) {
    seed = def.seed || SEED; scope = def.key + ':'; rocks.length = 0; const w = Object.assign({}, WATER, def.water), b = Object.assign({}, BACKC, def.back), f = Object.assign({ far: .62, side: 1, haze: 0, net: 1 }, def.fog);
    U.uBox.value.set(def.W / 2, def.SURF, def.D / 2, def.D); U.uFog.value.set(f.far, f.side, f.haze, f.net);
    for (const [k, c] of [['uWn', w.night], ['uW0', w.low], ['uW1', w.high], ['uB0', b.low], ['uB1', b.high], ['uBg', b.glow], ['uN0', b.nightLow], ['uN1', b.nightHigh]]) U[k].value.set(...c);
    U.uT.value = U.uFlow.value = U.uDrift.value = 0; U.uDay.value = 1; U.uTouch.value.set(0, 0, 0, 0);
  }

  /* ── 組み立ての道具 ── 水槽の build(kit) に渡す */
  function kit(scene, R, def) {
    const W = def.W, D = def.D, SURF = def.SURF, X = W / 2, Z = D / 2, ground = def.ground;
    const add = (g, m, sh = 3, dm) => { const o = new THREE.Mesh(g, m); o.castShadow = !!(sh & 1); o.receiveShadow = !!(sh & 2); if (dm) o.customDepthMaterial = dm; scene.add(o); return o; };
    const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
    const many = (g, m, list, sh = 3, dm) => {
      const o = new THREE.InstancedMesh(g, m, list.length); list.forEach((l, i) => { E.set(l.rx || 0, l.ry || 0, l.rz || 0, 'YXZ'); o.setMatrixAt(i, M4.compose(P.set(l.x, l.y, l.z), Q.setFromEuler(E), S.set(l.w || l.s, l.s, l.w || l.s))); if (l.c) o.setColorAt(i, l.c); });
      o.castShadow = !!(sh & 1); o.receiveShadow = !!(sh & 2); if (dm) o.customDepthMaterial = dm; o.frustumCulled = false; scene.add(o); return o;
    };
    /* 水草など。aH = 根元からの高さ 0〜1。揺れは SWAY */
    const blade = (n, w, f) => { const p = [], h = [], v = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j < 3; j++) { const t = i / n, [x, y, z, k] = f(t); p.push(x + (j - 1) * w * k, y, z + (j === 1 ? -w * k * .35 : 0)); h.push(t); v.push(j / 2, t); } for (let i = 0; i < n; i++) for (let j = 0; j < 2; j++) { const a = i * 3 + j; idx.push(a, a + 1, a + 3, a + 1, a + 4, a + 3); } return { p, h, v, idx }; };
    const join = list => { const p = [], h = [], v = [], idx = []; for (const g of list) { const o = p.length / 3; p.push(...g.p); h.push(...g.h); v.push(...g.v); idx.push(...g.idx.map(i => i + o)); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aH', new THREE.Float32BufferAttribute(h, 1)); g.setAttribute('aV', new THREE.Float32BufferAttribute(v, 2)); g.setIndex(idx); g.computeVertexNormals(); return g; };
    const turn = (g, ry, rz = 0, y = 0, s = 1) => { const m = new THREE.Matrix4().compose(new THREE.Vector3(0, y, 0), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, ry, rz, 'YXZ')), new THREE.Vector3(s, s, s)), q = new THREE.Vector3(), p = []; for (let i = 0; i < g.p.length; i += 3) { q.set(g.p[i], g.p[i + 1], g.p[i + 2]).applyMatrix4(m); p.push(q.x, q.y, q.z); } return { ...g, p }; };
    const lv = { vhead: 'attribute float aH; attribute vec2 aV; varying vec2 vV; varying float vH,vR;\n', shape: 'vV=aV; vH=aH;\n#ifdef USE_INSTANCING\nvR=fract(sin(dot(instanceMatrix[3].xyz+instanceMatrix[0].xyz,vec3(12.99,78.23,37.72)))*4375.85);\n#else\nvR=.5;\n#endif\n', fhead: 'varying vec2 vV; varying float vH,vR;\n' };
    const leafMat = (key, color, leaf = .34, shine = 30) => aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: shine, specular: 0x0c110e }), { ...lv, key, move: SWAY, leaf, fhead: lv.fhead + LEAFN, normal: Fish.normal, color: color + LEAFY });
    /* 本物らしい葉の仕上げ: 株ごとの色の差・古い葉の黄ばみ・むら・縁の茶色・根元の暗がり */
    const LEAFN = 'float bumpH=0.; float lh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float ln(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(lh(i),lh(i+vec2(1.,0.)),f.x),mix(lh(i+vec2(0.,1.)),lh(i+1.),f.x),f.y);}\n';
    const LEAFY = `{ float n1=ln(vec2(vV.x*2.5+vR*50.,vV.y*9.+vR*20.)),n2=ln(vec2(vV.x*9.+vR*30.,vV.y*46.)),ex=abs(vV.x-.5)*2.; vec3 c=diffuseColor.rgb; float g=dot(c,vec3(.3,.6,.1));
      c*=.72+.42*vR; c*=.74+.38*n1+.16*n2; c=mix(c,vec3(1.30,1.02,.34)*g,sm(.80,1.,vR)*.55*sm(.2,.8,n1+vV.y*.3)); c=mix(c,vec3(.17,.105,.035),sm(.62,.86,n1*.55+ex*.22+vV.y*.30)*.45);
      c*=mix(.42,1.,sm(.0,.42,vH)); diffuseColor.rgb=c; }`;
    /* 広い葉。幅方向にも分けて、縁を波打たせ、真ん中の筋で折る。f(t)=[x,y,z,幅]、ruff=縁の波、cup=折り */
    const frond = (n, m, w, f, ruff = 0, cup = .3, k = 5, ph = 0) => { const p = [], h = [], v = [], idx = []; for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const t = i / n, s = j / m * 2 - 1, [x, y, z, q] = f(t), e = Math.abs(s), u = w * q; p.push(x + s * u * (1 - cup * .25 * e), y, z + e * u * cup + Math.pow(e, 1.5) * u * ruff * Math.sin(t * k * 6.283 + ph + (s > 0 ? 1.9 : 0))); h.push(t); v.push(j / m, t); } for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); } return { p, h, v, idx }; };
    /* 広い葉の葉脈。縦に弓なりの筋と、その間をつなぐ細い筋。ふくらみも付ける */
    const netted = 'float sx=abs(vV.x-.5)*2.,mid=sm(.10,.02,sx),v1=abs(fract(sx*3.)-.5)*2.,lon=sm(.80,.97,v1)*sm(.98,.8,sx),cr=abs(fract(vV.y*21.+sx*2.2+vR*3.)-.5)*2.,lat=sm(.74,.95,cr)*sm(.30,.12,fwidth(vV.y*21.)); float ve=max(mid,max(lon*.5,lat*.22)); diffuseColor.rgb*=.86+.22*vV.y; diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.10*lat),diffuseColor.rgb*vec3(1.5,1.42,1.15),ve*.48); bumpH=-(mid+lon*.6)*.010*sm(.03,.12,vV.y)*sm(.035,.012,fwidth(sx));';
    const leafDepth = depth({ key: 'leaf', vhead: 'attribute float aH;\n', move: SWAY });
    const tone = (a, b) => { const c = lin(a), d = lin(b); return () => c.clone().lerp(d, rnd()); };
    const N = n => Math.round(n * rich);
    const vein = 'float mid=sm(.10,.02,abs(vV.x-.5)); diffuseColor.rgb*=.80+.35*vV.y; diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.55,mid*.5);';
    /* 光を受けない板（奥の壁・水面など）*/
    const flat = (g, vs, fs, o = {}) => { const m = new THREE.ShaderMaterial({ uniforms: U, vertexShader: 'varying vec2 vU; varying vec3 vP; ' + COMMON + vs, fragmentShader: 'varying vec2 vU; varying vec3 vP; uniform sampler2D uCaus; ' + COMMON + fs, ...o }), x = new THREE.Mesh(g, m); x.frustumCulled = false; scene.add(x); return x; };
    const VS = 'void main(){vU=uv;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', OUT = '\n#include <tonemapping_fragment>\n#include <encodings_fragment>\n}';
    const BACK = `vec3 back(vec3 p){ float y=clamp(p.y/(uBox.y*1.055),.0001,1.); vec3 d=mix(uB0,uB1,pow(y,1.5)); d+=uBg*exp(-(p.x+.6)*(p.x+.6)/10.2)*y*y; vec3 n=mix(uN0,uN1,pow(y,1.5)); return mix(n,d,uDay); }`;
    const ROCK = { fhead: 'varying vec3 vO; float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);vec4 a=vec4(0.,1.,57.,58.)+dot(i,vec3(1.,57.,113.));vec4 h=fract(sin(a)*43758.5453),k=fract(sin(a+113.)*43758.5453);vec4 m=mix(h,k,f.z);vec2 q=mix(m.xz,m.yw,f.x);return mix(q.x,q.y,f.y);}\n', vhead: 'varying vec3 vO;\n', shape: 'vO=position;' };
    /* 石の材質。color は GLSL（vO=石の上の位置、n3()=なめらかなノイズ が使える） */
    const stoneMat = (key = 'stone', color = 'float a1=n3(vO*5.),a2=n3(vO*17.),ve=sm(.022,.0,abs(n3(vO*2.1+a1*.5)-.5)); diffuseColor.rgb=mix(vec3(.050,.066,.076),vec3(.20,.225,.225),a1*.65+a2*.35)*(.7+.45*a2); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.44,.41),ve*.5); diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.06,.13,.035),sm(.35,.95,normalize(vO).y)*sm(.42,.62,a1)*.75);', m = { shininess: 12, specular: 0x222222 }) => aqua(new THREE.MeshPhongMaterial(m), { key, ...ROCK, color });
    const stone = (mat, x, z, r, sy, k, lean = 0) => { const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { let a = p.getX(i), b = p.getY(i), c = p.getZ(i); const e = Math.abs(noise(a * 1.7 + k, b * 1.7, c * 1.7) - .5) * 1.3, f = Math.abs(noise(a * 4.3 + k, b * 2.1 + 9, c * 4.3) - .5) * .5, d = 1.12 - e - f; p.setXYZ(i, a * d, b * d, c * d); } g.computeVertexNormals(); smooth(g);
        const o = add(g, mat); const y = ground(x, z) + r * sy * .42; o.position.set(x, y, z); o.scale.set(r, r * sy, r * .8); o.rotation.set(0, k * 2.1, lean); rocks.push([x, y, z, r * (.55 + sy * .35)]); return o; };
    /* 起伏のある底。look は GLSL（diffuseColor.rgb を決める）、mark(x,z) は頂点ごとの値 vS */
    function floor(look, { mark = () => 0, head = '', key = 'ground', nx = 150, nz = 56, front = true, m = { shininess: 4, specular: 0x111111 } } = {}) {
      const mat = () => aqua(new THREE.MeshPhongMaterial(m), { key, vhead: 'attribute float aS; varying float vS;\n', shape: 'vS=aS;', fhead: 'float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} varying float vS;' + head, color: look });
      const g = new THREE.PlaneGeometry(W, D, nx, nz); g.rotateX(-Math.PI / 2); const p = g.attributes.position, a = new Float32Array(p.count); for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i); p.setY(i, ground(x, z)); a[i] = mark(x, z); } g.setAttribute('aS', new THREE.BufferAttribute(a, 1)); g.computeVertexNormals(); const o = add(g, mat(), 2);
      if (front) { const f = new THREE.PlaneGeometry(W, 1, nx, 1), q = f.attributes.position, b = new Float32Array(q.count); for (let i = 0; i < q.count; i++) { const x = q.getX(i), top = q.getY(i) > 0; q.setXYZ(i, x, top ? ground(x, Z) : -.12, Z + .005); b[i] = mark(x, Z) * (top ? 1 : .55); } f.setAttribute('aS', new THREE.BufferAttribute(b, 1)); f.computeVertexNormals(); add(f, mat(), 0); }   // ガラス越しに見える断面
      return o;
    }
    /* 奥と左右の壁（水の色のぼかし）*/
    function walls({ top = 5 } = {}) {
      const b = flat(new THREE.PlaneGeometry(W, top), VS, BACK + 'void main(){vec3 c=back(vP);c*=mix(1.,.94+.18*texture2D(uCaus,vP.xy*.12).r,uFog.w); if(vP.y>uBox.y)c=mix(c,mix(vec3(.05,.08,.14),vec3(.80,.95,.90),uDay),.55); gl_FragColor=vec4(c,1.);' + OUT); b.position.set(0, top / 2 - .1, -Z); b.renderOrder = 5;
      for (const s of [-1, 1]) { const w = flat(new THREE.PlaneGeometry(D, top), VS, BACK + 'void main(){vec3 c=back(vP)*(.62+.25*clamp((uBox.z-vP.z)/uBox.w,0.,1.));gl_FragColor=vec4(c,1.);' + OUT, { side: THREE.DoubleSide }); w.position.set(s * X, top / 2 - .1, 0); w.rotation.y = -s * Math.PI / 2; w.renderOrder = 5; }
    }
    /* 水面を下から見たところ。色は GLSL の vec3 */
    function surface({ day = ['vec3(.05,.21,.22)', 'vec3(.80,1.02,.94)'], night = ['vec3(.015,.035,.08)', 'vec3(.16,.26,.44)'], line = true } = {}) {
      const f = flat(new THREE.PlaneGeometry(W, D), VS, `void main(){ vec2 q=vP.xz; float a=texture2D(uCaus,q*vec2(.16,.30)+vec2(uDrift*.05,0.)).r,b=texture2D(uCaus,q*vec2(.42,.65)-vec2(uT*.01,uDrift*.03)).r; float w=clamp(a*.8+b*.6,0.,1.4), n=clamp((vP.z+uBox.z)/uBox.w,0.,1.);
        vec3 d=mix(${day[0]},${day[1]},sm(.12,.95,w)*(.55+.45*n)), k=mix(${night[0]},${night[1]},sm(.2,1.,w)); gl_FragColor=vec4(mix(k,d,uDay),1.);` + OUT, { side: THREE.DoubleSide }); f.rotation.x = -Math.PI / 2; f.position.y = SURF; f.renderOrder = 4;
      if (line) { const l = flat(new THREE.PlaneGeometry(W, .11, 240, 1), 'void main(){vU=uv;vec3 p=position;p.y+=sin(p.x*3.+uT*1.3)*.007*(1.+uFlow*3.)+sin(p.x*7.-uT*2.1)*.004;vec4 w=modelMatrix*vec4(p,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}', 'void main(){float a=exp(-(vU.y-.55)*(vU.y-.55)*49.);gl_FragColor=vec4(mix(vec3(.35,.5,.75),vec3(.92,1.,.97),uDay),a*.75);' + OUT, { transparent: true, depthWrite: false }); l.position.set(0, SURF, Z + .01); l.renderOrder = 9; }   // 手前のガラスに当たる水際の線
    }
    /* 水槽の縁と台と灯り（ガラスの水槽に見せたいとき）*/
    const box = (w, h, d, x, y, z, c) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ color: lin(c) })); o.position.set(x, y, z); scene.add(o); return o; };
    function rim({ glass = '#7fb0ab', bar = '#5f8f89', stand = '#2a2320', lamp = true } = {}) {
      const t = SURF + .43; for (const s of [-1, 1]) box(.05, t + .21, .05, s * (X + .02), t / 2 + .005, Z + .02, glass); box(W + .14, .035, .06, 0, t, Z + .02, bar); box(60, 3, 3, 0, -1.62, Z - 1.3, stand);
      if (lamp) { const l = flat(new THREE.PlaneGeometry(W * .86, .10), VS, 'void main(){float e=sm(0.,.02,vU.x)*sm(1.,.98,vU.x);gl_FragColor=vec4(mix(vec3(.12,.2,.5),vec3(1.7,1.85,1.7),uDay)*e,1.);' + OUT); l.position.set(0, t + .01, -.3); l.renderOrder = 6; }
    }
    /* 光の筋 */
    function rays({ n = 9, day = 'vec3(.85,1.,.86)', night = 'vec3(.3,.5,1.)', gain = .17, tilt = -.16 } = {}) {
      const g = new THREE.PlaneGeometry(1, 1), h = SURF - .26; for (let i = 0; i < Math.round(n * rich); i++) { const x = -(X - .8) + i * (W - 1.6) / Math.max(1, n - 1) + rnd(-.4, .4), w = rnd(.7, 1.7), o = flat(g, VS, `void main(){float e=sin(vU.x*3.1416);float n=texture2D(uCaus,vec2(vU.x*.10+${(i * .137).toFixed(3)}+uT*.004,${(i * .31).toFixed(2)}+uT*.006)).r;float a=e*e*pow(clamp(vU.y,.0001,1.),1.5)*(.25+n*1.1)*${gain.toFixed(3)}*mix(.35,1.,uDay);gl_FragColor=vec4(mix(${night},${day},uDay)*a,1.);}`, { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }); o.scale.set(w, h, 1); o.position.set(x, .3 + h / 2, rnd(-(Z - 1.05), Z - 1.35)); o.rotation.z = tilt; o.renderOrder = 8; }
    }
    /* 点の集まり。f(i) は [x,y,z]、aR は 0〜1 の乱数。vs は gl_Position・gl_PointSize・vA を決める */
    const pts = (n, f, vs, fs) => { const g = new THREE.BufferGeometry(), p = [], s = []; for (let i = 0; i < n; i++) { const a = f(i); p.push(a[0], a[1], a[2]); s.push(rnd()); } g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('aR', new THREE.Float32BufferAttribute(s, 1)); const m = new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: COMMON + 'uniform float uScale; attribute float aR; varying float vA; ' + vs, fragmentShader: COMMON + 'varying float vA; ' + fs }), o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 10; scene.add(o); };
    /* ただよう細かい粒 */
    const motes = (n = 260, a = .16, size = 1, col = 'vec3(.95,1.,.92)') => pts(N(n), () => [rnd(-X, X), rnd(.5, SURF - .16), rnd(-(Z - .25), Z - .15)], `void main(){vec3 p=position;p.x=mod(p.x+uBox.x+uDrift*(.5+aR)+sin(uT*.2+aR*40.)*.12,uBox.x*2.)-uBox.x;p.y=.5+mod(p.y+sin(uT*.13+aR*20.)*.2-uT*.01*aR,uBox.y-.66);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.010+.016*aR)*${size.toFixed(2)}*uScale/-m.z;vA=${a.toFixed(3)}+${(a * 2.1875).toFixed(3)}*aR;}`, `void main(){float d=length(gl_PointCoord-.5);gl_FragColor=vec4(mix(vec3(.5,.65,1.),${col},uDay),sm(.5,.1,d)*vA);}`);
    /* エアストーンの泡の柱 */
    const airstone = (x, z, n = 120) => { const y0 = ground(x, z) + .05; pts(N(n), () => [x, y0, z], `void main(){float sp=.16+.07*fract(aR*13.),f=fract(aR*7.+uT*sp),y=f*(uBox.y-.02-position.y);vec3 p=position;p.y+=y;p.x+=sin(aR*50.+y*4.+uT)*(.03+.07*f)+uFlow*f*f*1.6;p.z+=cos(aR*90.+y*5.)*(.03+.05*f);vec4 m=viewMatrix*vec4(p,1.);gl_Position=projectionMatrix*m;gl_PointSize=(.030+.055*fract(aR*31.))*(.75+.4*f)*uScale/-m.z;vA=sm(0.,.04,f)*sm(1.,.985,f)*.9;}`, bubbleShader); };
    /* 光。昼と夜の色と強さ。返り値の light() は毎コマ stage.js が呼ぶ */
    function sun({ pos = [-1.6, 9, 3.2], day = '#fff6e2', night = '#6f93ff', skyDay = '#c9f0e6', skyNight = '#33508f', groundDay = '#5c5136', groundNight = '#0c1430', power = [.40, 2.55], fill = [.36, .66] } = {}) {
      const s = new THREE.DirectionalLight(0xffffff, 1), h = new THREE.HemisphereLight(0xffffff, 0xffffff, 1); s.position.set(...pos); s.castShadow = true; s.shadow.mapSize.set(LEVEL > 6 ? 2048 : 1536, LEVEL > 6 ? 1024 : 768); const c = s.shadow.camera; c.left = -X - .3; c.right = X + .3; c.top = Z + .95; c.bottom = -Z - .95; c.near = 3; c.far = 12.5 + Math.max(0, D - 4.5); s.shadow.bias = -.0012; s.shadow.normalBias = .025; s.shadow.radius = 2.5; scene.add(s, h);
      const a = [night, day, skyNight, skyDay, groundNight, groundDay].map(lin); return () => { const d = U.uDay.value; s.color.lerpColors(a[0], a[1], d); s.intensity = power[0] + (power[1] - power[0]) * d; h.color.lerpColors(a[2], a[3], d); h.groundColor.lerpColors(a[4], a[5], d); h.intensity = fill[0] + (fill[1] - fill[0]) * d; };
    }
    /* 茎に葉が付く草を1本。leaf(i, t, a)=高さ t・向き a の葉を返す。茎のゆるい曲がりに葉も乗せる */
    const sprout = (nodes, r, bend, leaf) => { const at = t => [Math.sin(t * 2.6 + bend) * .045 * t, t, Math.sin(t * 3.3 + bend * 2.1) * .04 * t], all = [blade(12, r, t => [...at(t), 1 - t * .45]), turn(blade(12, r, t => [0, t, 0, 1 - t * .45]), 1.57)]; { const g = all[1]; for (let i = 0; i < g.p.length; i += 3) { const c = at(g.p[i + 1]); g.p[i] += c[0]; g.p[i + 2] += c[2]; } }
      for (let i = 1; i <= nodes; i++) { const t = Math.pow(i / (nodes + .3), .9), c = at(t); for (const g of leaf(i, t)) { for (let j = 0; j < g.p.length; j += 3) { g.p[j] += c[0]; g.p[j + 1] += c[1]; g.p[j + 2] += c[2]; } g.h = g.h.map(() => t); all.push(g); } } return join(all); };
    /* 葉を az の向きへ、tilt（0=水平、1.57=真上）だけ起こして付ける。葉は +y へ伸びる形で作っておく */
    const aim = (g, az, tilt, s = 1) => { const p = [], ca = Math.cos(az), sa = Math.sin(az), ct = Math.cos(tilt), st = Math.sin(tilt); for (let i = 0; i < g.p.length; i += 3) { const x = g.p[i] * s, y = g.p[i + 1] * s, z = g.p[i + 2] * s, r = y * ct - z * st, u = y * st + z * ct; p.push(r * ca - x * sa, u, r * sa + x * ca); } return { ...g, p }; };
    return { W, D, X, Z, SURF, ground, scene, R, U, rocks, rnd, noise, lin, clamp, ss, rich, LEVEL, N, add, many, aqua, depth, COMMON, SWAY, smooth, frond, netted, sprout, aim, blade, join, turn, lv, leafMat, leafDepth, tone, vein, flat, VS, OUT, BACK, stoneMat, stone, floor, walls, surface, box, rim, rays, pts, motes, airstone, sun, bubbleShader };
  }
  return { U, COMMON, SWAY, aqua, depth, rocks, rnd, noise, lin, rich, open, kit, caustic, bubbleShader };
})();
/* 水槽の一覧。tanks/*.js が Tanks.add({...}) で加える */
const Tanks = { list: [], add(d) { this.list.push(d); }, get(k) { return this.list.find(d => d.key === k); } };
