/* どの水槽にも共通の、魚の動き・餌・眺め・操作・水槽の入れ替え。水槽ごとの中身は tanks/ にある。約束ごとは shell.js（物語の窓と同じ）に合わせる */
(() => {
  'use strict';
  const $ = id => document.getElementById(id), fail = t => { document.documentElement.classList.remove('on'); $('waitText').textContent = t; $('wait').style.opacity = 1; };
  if (typeof THREE === 'undefined' || typeof Tank === 'undefined' || !Tanks.list.length) return fail('部品を読み込めませんでした。通信を確かめて、開き直してください。');
  const { clamp, ss, CALM, WALL, LEVEL } = Shell, { U, rocks, rnd } = Tank, cv = $('gl');
  let def, kit, env = {}, X = 6, Z = 2.25, SURF = 4.36, ground = () => .4, zBack = -.95;   // いま開いている水槽
  const PI = Math.PI, TAU = PI * 2, near = (d, k) => 1 - Math.exp(-d * k), wrap = a => a - TAU * Math.round(a / TAU);

  let R; try { R = new THREE.WebGLRenderer({ canvas: cv, antialias: false, alpha: false, powerPreference: 'low-power' }); } catch (e) { return fail('この端末では 3D を描けませんでした。'); }
  R.setPixelRatio(1); R.shadowMap.enabled = true; R.shadowMap.type = THREE.PCFSoftShadowMap; R.shadowMap.autoUpdate = false; R.debug.checkShaderErrors = !Shell.APP;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, .5, 40);
  scene.background = new THREE.Color(0x05090a);

  /* ── 魚を用意する ── */
  const all = [], kinds = [];
  /* 背骨。頭側 aB.x と尾側 aB.y の曲がりで、体を弧に沿って巻く（長さは変わらない）。頭の骨は曲がらない */
  const spine = lit => ` { float s=transformed.x,sc=clamp(s,-.85,.22),kk=s>0.?aB.z:aB.w; kk=abs(kk)<.001?.001:kk; float th=kk*sc,c0=cos(th),s0=sin(th),d=s-sc,y0=transformed.y; transformed.x=s0/kk+c0*d-s0*y0; transformed.y=(1.-c0)/kk+s0*d+c0*y0; ${lit ? 'vec3 sd=normalize(normalMatrix*(mat3(instanceMatrix)*vec3(0.,0.,1.))); vNormal=vNormal*c0+cross(sd,vNormal)*s0+sd*dot(sd,vNormal)*(1.-c0);' : ''} }
    { float s=transformed.x,sc=clamp(s,-.85,.22),kk=s>0.?aB.x:aB.y; kk=abs(kk)<.001?.001:kk; float th=kk*sc,c0=cos(th),s0=sin(th),d=s-sc,z0=transformed.z; transformed.x=s0/kk+c0*d+s0*z0; transformed.z=-(1.-c0)/kk-s0*d+c0*z0; ${lit ? 'vec3 up=normalize(normalMatrix*(mat3(instanceMatrix)*vec3(0.,1.,0.))); vNormal=vNormal*c0+cross(up,vNormal)*s0+up*dot(up,vNormal)*(1.-c0);' : ''} }`;
  function hatch() {
  for (const [key, K] of Object.entries(def.kinds || {})) {
    const n = K.n, g = Fish.make(key, K), I = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aI', I); const B = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute('aB', B);
    const [wave, flex] = K.wave || [.10, .05], vhead = 'attribute vec4 aK,aI; attribute vec4 aB; varying vec4 vK; varying float vSeed;\n' + (K.vhead || '');
    const shape = `vK=aK; vSeed=aI.x; { float u=.5-position.x, q=max(u-.12,0.);
      transformed.z+=aI.w*(${wave.toFixed(3)}*q*q*1.5+.006)*sin(aI.y-u*4.2)+aI.z*q*q;
      if(aK.z>.5&&aK.z<1.5) transformed.z+=${flex.toFixed(3)}*aK.y*(.35+aI.w*.6)*sin(aI.y-u*5.-aK.w*1.6);
      if(aK.z>1.5&&aK.z<2.5) transformed.z+=.018*aK.y*sin(aI.y*.6-u*9.);
      if(aK.z>2.5&&aK.z<3.5){ transformed.z*=1.+.30*aK.y*sin(aI.y*.55+position.y*4.); transformed.y+=.03*aK.y*sin(aI.y*.55+1.); }
      if(aK.z>4.5) transformed.x+=.03*aK.y*sin(aI.y+position.x*34.+sign(position.z)*1.5); ${K.motion || ''} }`;
    const mat = Tank.aqua(new THREE.MeshPhongMaterial({ side: THREE.DoubleSide, shininess: 38, specular: 0x232b29, transparent: true, ...K.mat }), { key: 'fish-' + key, vhead, shape: shape + spine(true), fhead: 'varying vec4 vK; varying float vSeed;\n' + Fish.fhead + (K.fhead || ''), normal: Fish.normal, gloss: Fish.gloss,
      color: `{ float u=vK.x,v=vK.y,part=floor(vK.z+.5),w=vK.w,seed=vSeed; ${Fish.skin(key, K)} diffuseColor=vec4(col,alpha); glowC=glow; sheenK=sheen; }` });
    const o = new THREE.InstancedMesh(g, mat, n); o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); o.castShadow = K.shadow !== false; o.receiveShadow = K.shadow !== false; o.frustumCulled = false; o.renderOrder = K.order || 7;
    o.customDepthMaterial = Tank.depth({ key: 'fish-' + key, vhead, shape: shape + spine(false) + ' if(aK.z>2.5&&aK.z<3.5) transformed*=0.;' }); scene.add(o);
    const S = { key, K, o, I, B, list: [], ax: 0, ay: 0, az: 0, ph: rnd(100), sp: rnd(.85, 1.15) };
    for (let i = 0; i < n; i++) {
      const a = rnd(TAU), r = Math.sqrt(rnd()), f = { S, K, i, seed: (i * .618 + .11) % 1, size: K.len * rnd(.88, 1.1), ox: Math.cos(a) * r * K.spread[0], oy: rnd(-1, 1) * K.spread[1], oz: Math.sin(a) * r * K.spread[2],
        x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: rnd() < .5 ? 0 : PI, pitch: 0, roll: 0, bend: 0, kH: 0, kT: 0, wT: 0, fwd: .2, sx: 0, sz: 0, spun: 0, out: 0, vH: 0, vT: 0, wV: 0, lift: 0, pitch0: 0, ph: rnd(TAU), amp: .5, food: null, look: rnd(.4), full: 0, rest: 0, gx: 0, gz: 0, wait: rnd(3), air: 0, scare: 0, dir: rnd(TAU),
        pace: rnd(.72, 1.38), gas: 1, goal: 1, beat: rnd(1.5), burst: false, hot: 0, zeal: 1, leg: 1, seen: 0, lag: 0, dart: 1, veer: 0, mix: rnd(2, 10) };
      S.list.push(f); all.push(f);
    }
    kinds.push(S);
  }
  settle();
  }
  const kindOf = k => kinds.find(s => s.key === k);

  /* 群れの行き先。周期の違う波を重ねて、ゆっくり水槽を行き来する */
  let time = 0;
  const lead = S => {
    if (S.K.lead) return S.K.lead(S, time * S.sp + S.ph, API2); const K = S.K, t = time * S.sp + S.ph, m = X - .9 - K.spread[0] * .8;
    S.ax = m * clamp(Math.sin(t * .071) * .78 + Math.sin(t * .031 + 1.7) * .42, -1, 1); S.az = .45 + .55 * Math.sin(t * .053 + S.ph); if (K.home) S.ax = K.home[0] + K.home[1] * Math.sin(t * .071);   // 底のものは砂の広場が好き
    S.ay = K.lay[0] + (K.lay[1] - K.lay[0]) * (.5 + .5 * Math.sin(t * .047 + 2.1));
  };
  const K0 = (f, w) => f.K.zlo === undefined ? (w ? .1 : -.1) : f.K.zlo;
  const spot = f => {   // 底の生きものの、次の行き先
    const S = f.S, w = f.K.crawl; for (let i = 0; i < 8; i++) { f.gx = clamp(w ? f.x + rnd(-1.2, 1.2) : S.ax + rnd(-1, 1) * f.K.spread[0], -X + .5, X - .5); f.gz = clamp(w ? f.z + rnd(-.7, .7) : .9 + rnd(-1, 1) * f.K.spread[2], K0(f, w), Z - .3); if (!rocks.some(r => r[1] < 1.1 && Math.hypot(r[0] - f.gx, r[2] - f.gz) < r[3] + .2)) return; }
  };
  function settle() { for (const S of kinds) {
    lead(S); S.list.forEach((f, i) => {
      f.x = clamp(S.ax + f.ox, -X + .4, X - .4); f.y = S.ay + f.oy; f.z = clamp(S.az + f.oz, zBack - .05, Z - .55);
      if (f.K.crawl) { f.x = -X + 1.6 + i * (X * 2 - 3.6) / Math.max(1, S.K.n - 1) + rnd(-.3, .3); f.z = rnd(Z - 1.55, Z - .45); } if (f.K.floor) { spot(f); if (!f.K.crawl) { f.x = f.gx; f.z = f.gz; } f.y = ground(f.x, f.z) + .07; }
      if (f.K.glass) { f.x = [-3.9, .3, 3.6][i % 3]; f.y = [2.6, 3.1, 1.7][i % 3]; f.z = Z - .045 * 1; f.gx = f.x; f.gy = f.y; }
      if (f.K.init) f.K.init(f, i, API2);
    });
  } }

  /* ── 餌 ── 水面にしばらく浮き、ゆれながら沈み、底に落ちる */
  const FOOD = 90, crumbs = Array.from({ length: FOOD }, () => ({ on: false, x: 0, y: 0, z: 0, t: 0, s: 1, by: 0, down: false, r: 0 })), crumbCol = ['#d9792e', '#b8552a', '#8a9a3a', '#e2a24a'].map(c => new THREE.Color(c).convertSRGBToLinear());
  const flakes = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 0), Tank.aqua(new THREE.MeshPhongMaterial({ flatShading: true, shininess: 5 }), { key: 'flake' }), FOOD); flakes.frustumCulled = false; flakes.instanceMatrix.setUsage(THREE.DynamicDrawUsage); crumbs.forEach((c, i) => flakes.setColorAt(i, crumbCol[i % 4]));
  let eaten = 0;
  let hintT = 14; const used = () => { hintT = Math.min(hintT, 4); };   // 使い方の説明は、触ってもらえたら引っ込める
  function feed(x, n = 26, wide = 1.7) {
    used(); if (env.feed && env.feed(x, n, wide) !== false) return;
    x = clamp(x, -X + .6, X - .6); let left = n; const tabs = Math.ceil(n / 5); for (const c of crumbs) { if (!left) break; if (c.on) continue; left--; Object.assign(c, { on: true, x: clamp(x + (rnd() + rnd() - 1) * wide, -X + .3, X - .3), y: SURF + rnd(.1, .55), z: Z - 1.7 + (rnd() + rnd() - 1) * .8, t: -rnd(.0, .7), hold: rnd(.6, 3.2), s: rnd(.022, .040), by: 0, down: false, r: rnd(TAU), tab: left < tabs }); if (c.tab) { c.s = .05; c.hold = .15; } }   // tab は底の魚とエビ用の、すぐ沈む餌
    puff(x, SURF - .06, .7, 5); plip(); all.forEach(f => { f.look = Math.min(f.look, rnd(.05, 1.8)); if (f.full > 3) f.full = 2; });
  }
  function sink(dt) {
    for (const c of crumbs) {
      if (!c.on) continue; c.t += dt; if (c.t < 0) continue; const flow = U.uFlow.value;
      if (c.y > SURF) { c.y -= dt * 2.6; if (c.y <= SURF) { c.y = SURF - .01; c.t = 0; } }
      else if (c.t < c.hold) { c.y = SURF - .02 + Math.sin(time * 1.6 + c.r) * .006; c.x += dt * (.02 * Math.sin(c.r) + flow * .5); }
      else if (!c.down) { c.y -= dt * (c.tab ? .85 : .17 + c.s * 3.4); c.x += dt * (Math.sin(time * 1.9 + c.r) * .07 + flow * .42); c.z += dt * Math.cos(time * 1.5 + c.r * 2) * .05; const g = ground(c.x, c.z) + .015; if (c.y < g) { c.y = g; c.down = true; c.t = c.hold; c.far = c.z < zBack - .05 || rocks.some(r => r[1] < 1.2 && Math.hypot(r[0] - c.x, r[2] - c.z) < r[3] + .02); } }   // far は、石の中や奥に落ちて届かないもの
      c.x = clamp(c.x, -X + .15, X - .15); c.z = clamp(c.z, -Z + .55, Z - .15); if (c.down && c.t > c.hold + 50) c.on = false;
    }
  }
  const wants = (f, c) => f.K.fast ? false : c.on && c.t >= 0 && c.y <= SURF && (f.K.floor ? !(c.down && c.far) && c.y < (f.K.crawl ? ground(c.x, c.z) + .1 : ground(c.x, c.z) + .5) : !c.tab && !c.down && c.y > (f.K.low || 1.15));
  /* 緩急。尾を数回打ってぐっと出て、止めて滑る。間合いは1匹ずつ違い、餌や驚き（hot）で差が大きくなる */
  function gait(f, dt) {
    f.hot += (Math.max(Math.min(1, f.scare * 1.5), f.food ? 1 : 0) - f.hot) * near(dt, 4); const h = f.hot;
    if ((f.beat -= dt) < 0) { f.burst = !f.burst; if (f.burst) { f.beat = rnd(.25, .7); f.goal = rnd(1.35, 2.1) + h * rnd(0, 1.1); } else { f.beat = rnd(.5, 2) * (1 - .6 * h); f.goal = rnd(.30, .85) * (1 - .2 * h); } }
    f.gas += (f.goal * f.pace - f.gas) * near(dt, f.burst ? 8 : 1.8); return f.gas;
  }
  /* 触られたとき。気づくまでの間・逃げる速さ・逃げる向きは1匹ずつ違う */
  let touchN = 0;
  function startle(f, dt) { if (f.seen !== touchN) { f.seen = touchN; f.lag = rnd(0, .28); f.dart = rnd(.5, 1.7); f.veer = rnd(-.8, .8); } return (f.lag -= dt) < 0; }
  function seekFood(f, dt) {
    if (f.food && !wants(f, f.food)) { f.food.by--; f.food = null; }
    if (f.full >= 5) { if ((f.rest += dt) > 26) f.full = f.rest = 0; return; }
    if ((f.look -= dt) > 0) return; f.look = rnd(.35, .6);
    // 近さと、先客の多さで選ぶ（みんなが同じ粒へ殺到しない）
    let best = null, bd = f.K.crawl ? 2.2 : 7; for (const c of crumbs) if (wants(f, c)) { const d = Math.hypot(c.x - f.x, c.y - f.y, c.z - f.z) + (c.by - (c === f.food)) * .55; if (d < bd) { bd = d; best = c; } }
    if (best !== f.food) { f.eat = 0; if (f.food) f.food.by--; f.food = best; f.zeal = .4 + 1.9 * Math.pow(rnd(), 1.5); if (best) best.by++; }
  }
  function bite(f) { const c = f.food; c.on = false; for (const g of all) if (g.food === c) g.food = null; c.by = 0; f.full++; f.look = rnd(.7, 1.8); eaten++; }

  /* ── 泳ぐ ── */
  const T = new THREE.Vector4(0, 0, 0, 0); U.uTouch.value = T;
  function swim(f, dt) {
    const K = f.K, S = f.S, flow = U.uFlow.value * .5, day = .5 + .5 * U.uDay.value; if (!K.floor) seekFood(f, dt); const gas = gait(f, dt); let v = K.v * day * gas, tx, ty, tz, k = f.burst ? 3.6 : 1.3;
    if ((f.mix -= dt) < 0) { f.mix = rnd(4, 13); let bs = -9; for (let i = 0; i < 4; i++) { const a = rnd(TAU), r = Math.sqrt(rnd()), ox = Math.cos(a) * r * K.spread[0], oz = Math.sin(a) * r * K.spread[2], ex = S.ax + ox - f.x, ez = S.az + oz - f.z, q = (ex * Math.cos(f.yaw) - ez * Math.sin(f.yaw)) / (Math.hypot(ex, ez) + .3) + rnd(.6); if (q > bs) { bs = q; f.ox = ox; f.oz = oz; } } f.oy = rnd(-1, 1) * K.spread[1] * (rnd() < .4 ? 2.3 : 1.1); }   // 群れの中の居場所を、ときどき替える
    if (f.air > 0) { f.air -= dt; if (f.y > SURF - .16) { f.air = 0; puff(f.x, f.y, f.z, 3); } }
    if (f.air > 0) { tx = f.x + Math.cos(f.dir) * .3; ty = SURF; tz = f.z; v = K.floor ? 2.6 : .8; k = 4; }
    else if (f.food) { const c = f.food; tx = c.x; ty = c.y; tz = c.z; v = Math.min(K.max || 2.7, (K.v * 2.1 + .35) * f.zeal * (.3 + .7 * gas)); k = 3.5; }
    else { const w = time * .21 + f.seed * 40; tx = S.ax + f.ox + Math.sin(w) * .35; ty = clamp(S.ay + f.oy + Math.sin(w * 1.3) * .14, Math.min(S.ay, ground(f.x, f.z) + .3 + f.size * .3), Math.max(S.ay, SURF - .22 - f.size * .22)); tz = S.az + f.oz + Math.cos(w * .8) * .2; }
    let dx = tx - f.x, dy = ty - f.y, dz = tz - f.z; const d = Math.hypot(dx, dy, dz) || 1e-3, nose = f.yaw + f.kH * .16, m = f.x + Math.cos(nose) * f.size * .5, mz = f.z - Math.sin(nose) * f.size * .5, my = f.y + Math.sin(f.pitch) * f.size * .5;
    if (f.food && Math.hypot(tx - m, ty - my, tz - mz) < .07 + f.size * .07) bite(f);
    const calm = !f.food && !(f.air > 0), fr = Math.min(1, d / (f.size * 2 + .55)), far = calm ? fr * fr : Math.min(1, d * 2.5), go = v * (calm ? 1.35 * far : Math.max(.35, far)); if (calm && d < f.size * .8 && f.mix > 1.4) f.mix = rnd(.3, 1.4); dx = dx / d * go; dy = calm ? clamp(dy * 1.1, -.62, .62) * Math.max(go, v * .55) * (dy > 0 ? .55 + .45 * Math.min(1.6, gas) : 1.25 - .35 * Math.min(1.6, gas)) : dy / d * go;   // 尾を打つときに昇り、滑るときに沈む
    dz = dz / d * go * (f.food ? 1 : .5);
    if (!f.food && !(f.air > 0)) { const c = v * .60 * (1 - far) + .03; dx += Math.cos(f.yaw) * c; dz -= Math.sin(f.yaw) * c; }
    let ux = -dx, uz = -dz;   // 仲間・石・ガラスをよける力だけを取り出し、胸びれで横へずれる分に使う
    // 仲間と離れる・向きをそろえる
    let ax = 0, az = 0, n = 0; for (const g of all) {
      if (g === f || g.K.floor || g.K.glass) continue; const ex = f.x - g.x, ez = f.z - g.z; if (ex > 1.1 || ex < -1.1 || ez > 1 || ez < -1) continue; const ey = f.y - g.y, q = ex * ex + ey * ey * 1.6 + ez * ez, r = (f.size + g.size) * .46;
      if (q < r * r) { const e = Math.sqrt(q) + .02, p = (r - e) / r / e * (f.food ? 1.0 : 1.2); dx += ex * p; dy += ey * p; dz += ez * p; } else if (g.S === S && q < 1) { ax += g.vx; az += g.vz; n++; }
    }
    ux += dx; uz += dz; if (n && !f.food) { const q = Math.hypot(f.vx, f.vz) / (Math.hypot(ax, az) + .02); dx += (ax * q - f.vx) * .35; dz += (az * q - f.vz) * .25; }   // そろえるのは向きだけ。速さは各自のまま
    // 石と流木をよける
    ux -= dx; uz -= dz; if (!(f.air > 0)) for (const r of rocks) { const ex = f.x - r[0], ey = f.y - r[1], ez = f.z - r[2], q = r[3] + f.size * .42; if (ex > q || ex < -q || ez > q || ez < -q || ey > q || ey < -q) continue; const e = Math.hypot(ex, ey, ez); if (e < q) { const p = (q - e) / q * 1.9 / (e + .05); dx += ex * p; dy += ey * p; dz += (ez + .12) * p; } }
    ux += dx; uz += dz;
    // 触られたら、さっと逃げる
    if (T.w > .3) { const ex = f.x - T.x, ey = f.y - T.y, ez = (f.z - T.z) * .6, e = Math.hypot(ex, ey, ez); const fr = K.fear || 1.7; if (e < fr && startle(f, dt)) { const p = (fr - e) * T.w * 3.2 * f.dart / (e + .15), c = Math.cos(f.veer), s = Math.sin(f.veer), qx = ex || .1; dx += (qx * c - ey * s) * p; dy += (qx * s + ey * c) * p * .5; dz += ez * p; f.scare = 1; } }
    f.scare = Math.max(0, f.scare - dt * 1.1 / (.4 + .6 * f.dart)); k += f.scare * 6;
    // ガラスと水面と底
    const e = X - .28 - f.size * .3, hx = f.x + Math.cos(f.yaw) * f.fwd * .4, hz = f.z - Math.sin(f.yaw) * f.fwd * .4; ux -= dx; uz -= dz; if (hx > e) dx -= (hx - e) * 5; if (hx < -e) dx -= (hx + e) * 5; if (hz > Z - .4) dz -= (hz - Z + .4) * 6; if (hz < zBack) dz -= (hz - zBack) * 4; ux += dx; uz += dz; const lo = ground(f.x, f.z) + .22 + f.size * .22; if (f.y < lo && !K.floor) dy += (lo - f.y) * 5; if (f.y > SURF - .12) dy -= (f.y - SURF + .12) * 8;
    dx -= flow * .85;   // 流れに押されるぶんを、泳いで打ち消す（自然に上流を向く）
    const top = (f.scare > .4 ? 2.6 * f.dart : f.air > 0 ? 2.8 : f.food ? v * 1.25 : v * 1.8) + flow, l = Math.hypot(dx, dy, dz); if (l > top) { dx *= top / l; dy *= top / l; dz *= top / l; }
    const a = near(dt, k + flow * 2), go2 = Math.hypot(dx, dz), go3 = Math.hypot(go2, dy); if (f.gaze !== undefined) helm(f, dt, f.gaze, Math.max(0, dx * Math.cos(f.yaw) - dz * Math.sin(f.yaw)), d); else if (go2 > .02) helm(f, dt, Math.atan2(-dz * .8, dx), go3, f.food ? d : 9); else curl(f, dt, 0, f.size);
    f.sx += clamp(f.vx - (f.px === undefined ? f.vx : f.px), -.3, .3); f.sz += clamp(f.vz - (f.pz === undefined ? f.vz : f.pz), -.3, .3);   // 水槽ごとの動きが、外から足した勢い
    const q0 = Math.hypot(ux, uz), q1 = Math.min(.45, (.12 + f.size * .16) / (q0 + .01)); f.sx += (ux * q1 - f.sx) * near(dt, 4); f.sz += (uz * q1 - f.sz) * near(dt, 4); { const c = Math.cos(f.yaw), s = -Math.sin(f.yaw), b = Math.min(0, f.sx * c + f.sz * s + f.fwd * .15); f.sx -= c * b; f.sz -= s * b; }   // よける力の後ろ向きの分は捨てる（前進が止まると、その場で回って見える）
    // 体の向いた先へ進む。胸びれと浮き袋でまっすぐ上下できるのは、少しだけ。昇るときは胸びれが持ち上げるので、体の向きより急な道になる
    f.lift += clamp(f.vy - (f.pvy === undefined ? f.vy : f.pvy), -.3, .3); const cp = Math.cos(f.pitch), sp3 = Math.sin(f.pitch), hov = f.air > 0 ? 4 : (f.food ? .16 : .04) + f.size * .06 + f.scare * .5; f.lift += (clamp(dy - sp3 * f.fwd, -hov, hov + (sp3 > 0 ? .22 * f.fwd : 0)) - f.lift) * near(dt, f.air > 0 ? 6 : 3);
    f.vy = sp3 * f.fwd + f.lift; f.pvy = f.vy; f.vx = Math.cos(f.yaw) * cp * f.fwd + f.sx; f.vz = -Math.sin(f.yaw) * cp * f.fwd + f.sz; f.px = f.vx; f.pz = f.vz; f.x += (f.vx + flow * .85) * dt; f.y += f.vy * dt; f.z += f.vz * dt;
    f.x = clamp(f.x, -X + .18, X - .18); f.z = clamp(f.z, zBack - .75, Z - .16); f.y = Math.min(f.y, SURF - .05); pose(f, dt, go2, dy, K.lim || .72);
  }
  /* ── 舵 ── 魚は、向いているほうへしか進めない。先に頭が曲がり、尾で水をかいて前へ進みながら弧を描く。
     尾は頭の通った道を遅れてなぞり、向き終わると反対へ少し打ち返す（kH=頭側、kT=尾側の曲がり。1で体長と同じ半径の弧）*/
  function curl(f, dt, want, L, hot = 0) {
    f.kH += (want - f.kH) * near(dt, (4.2 + 6 * hot) / (.6 + .6 * L)); const w = Math.min(14, (8 + 5 * hot) / (.6 + .45 * L)), n = Math.ceil(dt * w / .3), h = dt / n;
    for (let i = 0; i < n; i++) { f.wT += ((f.kH * 1.1 - f.kT) * w * w - 1.05 * w * f.wT) * h; f.kT += f.wT * h; }
  }
  function helm(f, dt, to, v, near0 = 9) {   // to=向きたい方角、v=出したい速さ、near0=目当てまでの距離
    const L = f.size, K = f.K, hot = Math.min(1, Math.max(f.scare, f.food ? .5 : 0)), kM = (K.flex || 1.45) * (1 + .35 * hot); let e = wrap(to - f.yaw), side = 0;
    if (Math.abs(e) > 2.3) { side = Math.abs(f.kH) > .15 ? Math.sign(f.kH) : Math.sign(Math.cos(f.yaw) * (f.z - (Z + zBack) * .5)); if (side && e * side < 0) e += side * TAU; }   // 真後ろへは、広く空いたほうから回る
    f.spun *= Math.exp(-dt * .3); if (Math.abs(f.spun) > 4.4) { f.out = rnd(.5, 1.1); f.spun = 0; } if (f.out > 0) { f.out -= dt; e *= .12; }   // 輪を描き続けない。いったん通り過ぎて、回り込み直す
    const bl = f.fwd / L; curl(f, dt, clamp(e * 1.7 / Math.max(1, bl * .5), -kM, kM), L, hot);
    const bent = Math.min(1, Math.abs(f.kH) / kM), tight = near0 < L && Math.abs(e) > 1.1 ? .4 : 1; v = Math.max(v * (1 - .3 * bent), L * (.62 + .5 * hot) * bent * tight);   // 曲がるにも、前へ進む勢いが要る
    f.fwd += (v - f.fwd) * near(dt, v > f.fwd ? (f.burst ? 4.5 : 2.2) + f.scare * 7 : 1.7); const om = clamp((f.fwd / L + .18) * (f.kH * .75 + f.kT * .25) * 1.35 * Math.sqrt(K.turn || 1), -7, 7); f.yaw = wrap(f.yaw + om * dt); f.spun += om * dt; return om;
  }
  /* 縦の舵 ── 上下も同じ。先に頭が上（下）を向き、尾でこいで、向いた先へ斜めに進む。背骨は縦には少ししか曲がらない。
     体の反り（vH=頭側、vT=尾側）は、どの動き方の魚でも、実際に起きた傾きの変わり方から付ける */
  function arch(f, dt) {
    const L = f.size, w = wrap(f.pitch - f.pitch0) / Math.max(dt, 1e-3), m = f.K.arch === undefined ? .42 : f.K.arch; f.pitch0 = f.pitch; if (f.K.floor && f.K.arch === undefined) return;
    f.vH += (clamp(w * L * .9 / Math.max(f.fwd, L * .5), -m, m) - f.vH) * near(dt, 3.6 / (.6 + .6 * L)); const k = Math.min(12, 6.5 / (.6 + .45 * L)); f.wV += ((f.vH - f.vT) * k * k - 1.3 * k * f.wV) * Math.min(dt, .04); f.vT += f.wV * Math.min(dt, .04);
  }
  function pose(f, dt, sp, vy, lim) {   // 体の傾きと、尾の振り
    const nod = (1.1 + 1.5 * Math.min(1.5, sp / f.size) + 2.5 * Math.min(1, f.scare)) / (.55 + .5 * f.size); f.wP = (f.wP || 0) + (clamp((clamp(Math.atan2(vy, sp + .12), -lim, lim) - f.pitch) * 2, -nod, nod) - (f.wP || 0)) * near(dt, 4.5); f.pitch += f.wP * dt;   // 傾ける速さは、泳ぐ速さで決まる
    if (!f.K.floor) f.roll += (clamp(-f.kH * (.10 + .16 * Math.min(1.5, sp / f.size)), -.42, .42) * (f.K.lean === undefined ? 1 : f.K.lean) - f.roll) * near(dt, 3.5);   // 曲がるときは、内側へ体を傾ける
    const bent = Math.min(1, Math.abs(f.kH) / 1.5), work = f.K.floor ? 1 : Math.max(f.burst ? 1.35 : .55, bent * 1.1);   // 滑っているあいだは、尾をあまり振らない
    f.amp += (clamp((.35 + sp * .75) * work * (1 - .3 * bent), .2, 1.8) - f.amp) * near(dt, 5); f.ph += dt * (3.2 + sp * 11 / (.35 + f.size)) * (.4 + .6 * work);
  }
  /* 呼ぶ側が f.vx・f.vz で動かしたあとに使う。動いた分を「向いているほうへ進んだ」道に直す */
  function face(f, dt, vx, vy, vz, lim) {
    const h = Math.hypot(vx, vz);
    if (f.K.crawl) { if (h > .03) f.yaw = wrap(f.yaw + clamp(wrap(Math.atan2(-vz * .8, vx) - f.yaw) * (2.6 + h * 2.4), -7, 7) * (f.K.turn || 1) * dt); pose(f, dt, h, vy, lim); return; }   // 歩くものは、足でその場でも向きを変えられる
    if (h > .03) helm(f, dt, Math.atan2(-vz * .8, vx), h); else { curl(f, dt, 0, f.size); f.fwd *= 1 - near(dt, 2.5); }
    const c = Math.cos(f.yaw), s = -Math.sin(f.yaw), side = (f.vz * c - f.vx * s) * .25; f.x += (c * f.fwd - s * side - f.vx) * dt; f.z += (s * f.fwd + c * side - f.vz) * dt; pose(f, dt, Math.max(h, f.fwd), vy, lim);
  }
  function crawl(f, dt) {   // 底で暮らすもの（コリドラス・エビ）
    const K = f.K; if (f.air > 0) { if (f.food) { f.food.by--; f.food = null; } return swim(f, dt); } seekFood(f, dt); if (!f.food) f.eat = 0;
    const day = K.crawl ? 1 : .6 + .4 * U.uDay.value, g0 = ground(f.x, f.z) + f.size * (K.crawl ? .15 : .10); if (f.y > g0 + .25) { f.y -= dt * 1.1; }
    let v = 0, tx = f.gx, tz = f.gz; if (f.food) { tx = f.food.x; tz = f.food.z; v = (K.crawl ? .34 : 1.05) * f.zeal * f.pace; f.wait = 0; }
    const dx = tx - f.x, dz = tz - f.z, d = Math.hypot(dx, dz) || 1e-3, reach = f.food ? f.size * .5 + .05 : .09;
    if (f.food && d < reach + .06) { if (f.food.y < f.y + .16 && (f.eat = (f.eat || 0) + dt) > (K.crawl ? 1.2 : .25)) { bite(f); f.eat = 0; } v = 0; } else if (!f.food) { if (f.wait > 0) { f.wait -= dt; } else if (d < reach || (f.late = (f.late || 0) + dt) > 9) { f.wait = K.crawl ? rnd(1.5, 7) : rnd(.6, 4.2); f.late = 0; f.leg = rnd(.55, 1.8); spot(f); } else v = K.v * day * f.leg * f.pace; }
    let wx = dx / d * v, wz = dz / d * v;
    for (const r of rocks) { if (r[1] - r[3] > f.y + .1) continue; const ex = f.x - r[0], ez = f.z - r[2], q = r[3] + f.size * .32, e = Math.hypot(ex, ez); if (e < q) { const p = (q - e) / q * 1.6 / (e + .05); wx += ex * p; wz += ez * p; } }
    for (const g of all) if (g !== f && g.K.floor) { const ex = f.x - g.x, ez = f.z - g.z, e = Math.hypot(ex, ez), q = (f.size + g.size) * .34; if (e < q) { const p = (q - e) / q * .6 / (e + .04); wx += ex * p; wz += ez * p; } }
    if (T.w > .3 && T.y < 1.6) { const ex = f.x - T.x, ez = f.z - T.z, e = Math.hypot(ex, ez); if (e < 1.3 && startle(f, dt)) { const p = (1.3 - e) * T.w * 2.4 * f.dart / (e + .15); wx += (ex || .1) * p; wz += ez * p; f.scare = 1; f.wait = 0; } }
    f.scare = Math.max(0, f.scare - dt); const top = f.scare > .4 ? 1.8 * f.dart : f.food ? 1.7 : 1.1, l = Math.hypot(wx, wz); if (l > top) { wx *= top / l; wz *= top / l; }
    const a = near(dt, 5); f.vx += (wx - f.vx) * a; f.vz += (wz - f.vz) * a; f.x = clamp(f.x + f.vx * dt, -X + .25, X - .25); f.z = clamp(f.z + f.vz * dt, zBack - .25, Z - .2);
    const sp = Math.hypot(f.vx, f.vz), g = ground(f.x, f.z) + f.size * (K.crawl ? .15 : .10); f.vy = 0; face(f, dt, sp > .05 ? f.vx : 0, 0, sp > .05 ? f.vz : 0, .3);
    const cx = Math.cos(f.yaw), sz = -Math.sin(f.yaw), slope = Math.atan2(ground(f.x + cx * .15, f.z + sz * .15) - ground(f.x - cx * .15, f.z - sz * .15), .3), dig = K.crawl ? 0 : sp < .08 ? -.17 + Math.sin(f.ph * .8) * .05 : 0;
    f.pitch += (slope + dig - f.pitch) * near(dt, 6); f.y += (g + (K.crawl ? 0 : Math.min(.12, sp * .12)) - f.y) * near(dt, f.y > g + .3 ? 1.5 : 7); if (K.crawl) { f.ph += dt * (1.5 + sp * 40); f.amp = .4; }
  }
  function cling(f, dt) {   // ガラスに張り付くもの（オトシンクルス）。ときどき少し進む
    f.z = Z - .045; if ((f.wait -= dt) < 0) { f.wait = rnd(5, 14); f.dir += rnd(-1.3, 1.3); const s = rnd(.3, .8), x = f.x + Math.cos(f.dir) * s, y = f.y + Math.sin(f.dir) * s; if (Math.abs(x) < X - .6 && y > 1.1 && y < SURF - .46) { f.gx = x; f.gy = y; } else f.dir += PI; }
    if (T.w > .5 && Math.hypot(f.x - T.x, f.y - T.y) < .7) { f.dir = Math.atan2(f.y - T.y, f.x - T.x); f.gx = clamp(f.x + Math.cos(f.dir), -X + .6, X - .6); f.gy = clamp(f.y + Math.sin(f.dir), 1.1, SURF - .46); }
    const dx = f.gx - f.x, dy = f.gy - f.y, d = Math.hypot(dx, dy), e = d > .04 ? wrap(Math.atan2(dy, dx) - f.yaw) : 0, go = Math.min(1.1, d * 1.9) * Math.max(.25, Math.cos(e)) * (d > .04 ? 1 : 0); curl(f, dt, clamp(-e * 1.6, -1.5, 1.5), f.size, .5); f.yaw = wrap(f.yaw + clamp(e * 5, -4, 4) * dt); f.x += Math.cos(f.yaw) * go * dt; f.y += Math.sin(f.yaw) * go * dt; f.amp += (clamp(d * 1.6, .12, 1.2) - f.amp) * near(dt, 5); f.ph += dt * (2 + d * 16);
  }

  /* ── あぶく ── 触ったところや息つぎで少しだけ */
  const NB = 48, bp = new Float32Array(NB * 3), br = new Float32Array(NB), bv = Array.from({ length: NB }, () => ({ s: 0 })), bg = new THREE.BufferGeometry(); let bi = 0;
  bg.setAttribute('position', new THREE.BufferAttribute(bp, 3).setUsage(THREE.DynamicDrawUsage)); bg.setAttribute('aR', new THREE.BufferAttribute(br, 1).setUsage(THREE.DynamicDrawUsage));
  const bubbles = new THREE.Points(bg, new THREE.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, vertexShader: Tank.COMMON + 'uniform float uScale; attribute float aR; varying float vA; void main(){vec4 m=viewMatrix*vec4(position,1.);gl_Position=projectionMatrix*m;gl_PointSize=aR*uScale/-m.z;vA=step(.001,aR)*.9;}', fragmentShader: Tank.COMMON + 'varying float vA; ' + Tank.bubbleShader })); bubbles.frustumCulled = false; bubbles.renderOrder = 10;
  function puff(x, y, z, n) { for (let i = 0; i < n; i++) { const k = bi++ % NB; bp[k * 3] = x + rnd(-.12, .12); bp[k * 3 + 1] = Math.min(y + rnd(-.1, .1), SURF - .05); bp[k * 3 + 2] = z + rnd(-.1, .1); br[k] = rnd(.025, .075); bv[k].s = rnd(TAU); } }
  function rise(dt) { for (let k = 0; k < NB; k++) if (br[k] > 0) { bp[k * 3 + 1] += dt * (.5 + br[k] * 7); bp[k * 3] += dt * (Math.sin(time * 6 + bv[k].s) * .12 + U.uFlow.value * .5); if (bp[k * 3 + 1] > SURF - .02) br[k] = 0; } bg.attributes.position.needsUpdate = bg.attributes.aR.needsUpdate = true; }

  /* ── 眺め ── 手前のガラスを窓枠とみなし、目の位置だけを動かす（奥ほど大きくずれて見える） */
  let EYE = 8.6, TOP = 4.80, W = 1, H = 1, bottom = -.3, spanH = 5, spanW = 5, pan = WALL ? -.6 : -.9, panTo = pan, panV = 0, zoomK = 1, zoomTo = 1, eyeX = 0, eyeY = 0, hx = 0, hy = 0, shot = 0;
  const room = () => Math.max(0, X + .06 - spanW / zoomK / 2);
  function frame() {
    const w = spanW / zoomK, h = spanH / zoomK, mid = bottom + spanH * (zoomK > 1 ? .5 : .5), y0 = zoomK > 1 ? clamp(TOP / 2 - h / 2, bottom, TOP - h) : mid - h / 2, n = .5, k = n / EYE, ex = pan + eyeX, ey = (def.eyeY || 2.75) + eyeY;
    cam.position.set(ex, ey, Z + EYE); cam.rotation.set(0, 0, 0); cam.updateMatrixWorld(); cam.projectionMatrix.makePerspective((pan - w / 2 - ex) * k, (pan + w / 2 - ex) * k, (y0 + h - ey) * k, (y0 - ey) * k, n, 40); cam.projectionMatrixInverse.copy(cam.projectionMatrix).invert(); U.uScale.value = rtH / h * EYE;
  }
  /* 画面の点が、奥行き z の面のどこに当たるか */
  const ray = new THREE.Vector3(), at = (x, y, z) => { ray.set(x, y, .5).unproject(cam).sub(cam.position); const t = (z - cam.position.z) / ray.z; return [cam.position.x + ray.x * t, cam.position.y + ray.y * t]; };

  /* ── 描く先と仕上げ ── */
  const gl = R.getContext(), full = new THREE.PlaneGeometry(2, 2), ps = new THREE.Scene(), pc = new THREE.Camera(), quad = new THREE.Mesh(full, null); quad.frustumCulled = false; ps.add(quad);
  const post = (fs, u) => new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, uniforms: Object.assign({ t: { value: null }, px: { value: new THREE.Vector2() } }, u), vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 vU;uniform sampler2D t;uniform vec2 px;' + fs });
  const pass = (m, rt) => { quad.material = m; R.setRenderTarget(rt); R.render(ps, pc); };
  // 色は軽い形式（R11F）を使う。three r128 は RGB の描画先を作れないので、頼む所だけ差し替える。使えない端末では半精度、それもだめなら8ビット
  const HALF = R.capabilities.isWebGL2 && !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float')); let slim = false;
  if (R.capabilities.isWebGL2 && gl.getExtension('EXT_color_buffer_float')) {
    const a = gl.texImage2D, b = gl.renderbufferStorageMultisample; gl.texImage2D = function (...x) { if (slim && x.length === 9 && x[2] === gl.RGBA16F && !x[8]) { x[2] = gl.R11F_G11F_B10F; x[6] = gl.RGB; } return a.apply(gl, x); };
    gl.renderbufferStorageMultisample = function (t, s, i, w, h) { return b.call(gl, t, s, slim && i === gl.RGBA16F ? gl.R11F_G11F_B10F : i, w, h); };
  }
  const target = (w, h, aa, depth) => { const o = { type: HALF ? THREE.HalfFloatType : THREE.UnsignedByteType, depthBuffer: !!depth, stencilBuffer: false }, r = aa && R.capabilities.isWebGL2 ? new THREE.WebGLMultisampleRenderTarget(w, h, o) : new THREE.WebGLRenderTarget(w, h, o); if (aa) r.samples = aa; slim = true; R.setRenderTarget(r); R.setRenderTarget(null); slim = false; return r; };
  let rtM, rtA, rtB, rtH = 1;
  const pDown = post('void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=max(texture2D(t,vU+o*px).rgb,0.);}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(min(c,vec3(3.))*smoothstep(.55,1.3,l),1.);}');
  const pBlur = post('uniform vec2 dir;void main(){vec3 c=texture2D(t,vU).rgb*.227;c+=(texture2D(t,vU+dir*px*1.385).rgb+texture2D(t,vU-dir*px*1.385).rgb)*.316;c+=(texture2D(t,vU+dir*px*3.231).rgb+texture2D(t,vU-dir*px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}', { dir: { value: new THREE.Vector2() } });
  const pOut = post(Shell.FIN + `uniform sampler2D b;uniform float ex,gl0;
    void main(){ vec3 c=max(texture2D(t,vU).rgb,0.)+texture2D(b,vU).rgb*gl0; c*=ex; c=c*(1.+c*.10)/(1.+c*.62)*1.18; float l=dot(c,vec3(.3,.59,.11)); c=mix(vec3(l),c,1.14);
      vec2 q=vU-.5; c*=1.-dot(q,q)*.34; c=mix(c*12.92,1.055*pow(max(c,vec3(.0031)),vec3(.41667))-.055,step(.0031308,c)); c+=(fract(sin(dot(gl_FragCoord.xy,vec2(12.9898,78.233)))*43758.5453)-.5)/255.; gl_FragColor=vec4(shellFin(clamp(c,0.,1.),vU),1.); }`, { b: { value: null }, ex: { value: 1.12 }, gl0: { value: .42 }, uFin: { value: new THREE.Vector3() } });
  let dprNow = 1;
  function resize(w, h, dpr) {
    dprNow = dpr;
    W = w; H = h; const pw = Math.max(2, Math.round(w * dpr)), ph = Math.max(2, Math.round(h * dpr)); rtH = ph; R.setSize(pw, ph, false); [rtM, rtA, rtB].forEach(r => r && r.dispose());
    rtM = target(pw, ph, LEVEL > 7 ? 4 : LEVEL > 1 ? 2 : 0, true); const qw = Math.max(2, pw >> 2), qh = Math.max(2, ph >> 2); rtA = target(qw, qh); rtB = target(qw, qh);
    // ページでは、下の操作盤のぶんだけ水槽を上へ寄せる
    const fit = () => {
    const dock = WALL ? 0 : clamp(($('dock').offsetHeight + 24) / h, 0, .42), base = def.base !== undefined ? def.base : WALL ? -.3 : -.16; spanH = (TOP - base) / (1 - dock); bottom = TOP - spanH; spanW = spanH * w / h; if (spanW > X * 2 + .1) { const k = (X * 2 + .1) / spanW; spanW *= k; spanH *= k; bottom = WALL ? TOP / 2 - .2 - spanH / 2 : bottom + (TOP - bottom - spanH) * .35; }
    };
    $('map').hidden = false; fit(); const hide = room() < .15; if (hide) { $('map').hidden = true; if (!WALL) fit(); }   // 見取り図の有無で操作盤の高さが変わる
    panTo = clamp(panTo, -room(), room()); pan = clamp(pan, -room(), room()); miniSize(); frame();
  }

  /* ── 時間を進める ── */
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P3 = new THREE.Vector3(), S3 = new THREE.Vector3(), bx = new THREE.Vector3(), by = new THREE.Vector3(0, 0, -1), bz = new THREE.Vector3();
  let nightOn = false, flowOn = false, ticks = 0, tag = null, tagT = 0, tagEnd = 0, tagOff = 0,   // tagEnd は、隠れているあいだに時間が過ぎた説明を、戻ったときに残さないため
     miniT = 0, popT = 1;
  function place() {
    for (const S of kinds) {
      const L = S.list; if (S.K.sort !== false) L.sort((a, b) => a.z - b.z);   // 透けたひれのために、奥から描く
      for (let i = 0; i < L.length; i++) { const f = L[i]; if (f.K.glass) { bx.set(Math.cos(f.yaw), Math.sin(f.yaw), 0); bz.crossVectors(bx, by); M.makeBasis(bx, by, bz); Q.setFromRotationMatrix(M); } else f.quat ? Q.copy(f.quat) : Q.setFromEuler(E.set(f.roll, f.yaw, f.pitch, 'YZX')); S.o.setMatrixAt(i, M.compose(P3.set(f.x, f.y, f.z), Q, f.stretch ? S3.copy(f.stretch).multiplyScalar(f.size) : S3.setScalar(f.size))); S.I.setXYZW(i, f.seed, f.ph % (TAU * 220), f.bend, f.amp); S.B.setXYZW(i, f.kH, f.kT, f.vH, f.vT); }
      S.o.instanceMatrix.needsUpdate = S.I.needsUpdate = S.B.needsUpdate = true;
    }
    for (let i = 0; i < FOOD; i++) { const c = crumbs[i], s = c.on && c.t >= 0 ? c.s : 0; flakes.setMatrixAt(i, M.compose(P3.set(c.x, c.y, c.z), Q.setFromEuler(E.set(c.r, c.r * 2 + (c.down ? 0 : time * .7), .3, 'XYZ')), S3.set(s, s * .4, s))); } flakes.instanceMatrix.needsUpdate = true;
  }
  /* 壁紙の設定（アプリの Settings.kt の toJson）。水流と明かりは毎コマ設定に合わせ、水槽を入れ替えても続くようにする */
  let roamTo = 1, calmFor = 0;   // 自動で見渡す向きと、最後に指で動かしてからの時間
  const lampOnly = () => !!(def.tools && def.tools.night && def.tools.night !== '夜');   // 深海のライト・クラゲの照明は、昼夜ではなく明かりの入り切り
  function wish(real) {
    const O = Shell.O; if (O.flow !== undefined) flowOn = !!O.flow; if (O.night !== undefined) nightOn = !!O.night; calmFor += real;
    if (O.roam > 0 && !O.still && calmFor > 6) { panTo += roamTo * O.roam * real * .16; if (Math.abs(panTo) >= room()) roamTo = panTo > 0 ? -1 : 1; }
  }
  function step(dt, real) {
    if (CALM) dt *= .35; time += dt; ticks++; U.uT.value = time;
    if (WALL) wish(real); const sky = Shell.sky, day = Shell.O.clock && !lampOnly() ? Math.max(sky.day, sky.dusk * .55) : nightOn ? 0 : 1; U.uDay.value += (day - U.uDay.value) * near(real, 1.6); U.uFlow.value += ((flowOn ? 1 : 0) - U.uFlow.value) * near(dt, 1.1); U.uDrift.value += U.uFlow.value * dt * .55; T.w *= Math.exp(-dt * 1.7);
    sink(dt); for (const S of kinds) lead(S); for (const f of all) f.K.act ? f.K.act(f, dt, API2) : f.K.glass ? cling(f, dt) : f.K.floor ? crawl(f, dt) : swim(f, dt); for (const f of all) if (!f.K.glass && !f.K.crawl) arch(f, dt); rise(dt); if (env.step) env.step(dt, real); place(); if (env.light) env.light();
    if (keys) panTo += keys * real * 3.2; panTo = clamp(panTo + panV * real, -room(), room()); panV *= Math.exp(-real * 3.5); pan += (panTo - pan) * near(real, 9); zoomK += (zoomTo - zoomK) * near(real, 9);
    const L = Shell.lean, k = near(real, 4); eyeX += (-L.x * 1.5 + hx * .55 - eyeX) * k; eyeY += (-L.y * .5 + hy * .18 - eyeY) * k; frame();   // 傾けると、スマホの背を向けたほうが見える（窓をのぞく向きとは左右が逆。自分の目で見ている感じを優先）
    if (hintT > 0 && (hintT -= real) <= 0) $('hint').style.opacity = 0; if (tag && ((tagT -= real) < 0 || performance.now() > tagEnd)) hush(); if (tag) hang(); if (!WALL && (miniT -= real) < 0) { miniT = .1; mini(); }
    if (def.pops !== false && Shell.Sound.ok && (popT -= real) < 0) { popT = rnd(.12, .7); blip(rnd(420, 1100), .012); }
  }
  let shadeAt = -9, count = [0, 0];
  function draw() {
    Tank.caustic(R); if (ticks - shadeAt > 1 || ticks < shadeAt) { shadeAt = ticks; R.shadowMap.needsUpdate = true; }   // 影は1コマおき
    R.setRenderTarget(rtM); R.render(scene, cam); count = [R.info.render.calls, R.info.render.triangles]; pDown.uniforms.t.value = rtM.texture; pDown.uniforms.px.value.set(1 / rtM.width, 1 / rtM.height); pass(pDown, rtA); const b = pBlur.uniforms; b.px.value.set(1 / rtA.width, 1 / rtA.height);
    for (const s of [1, 2.2]) { b.t.value = rtA.texture; b.dir.value.set(s, 0); pass(pBlur, rtB); b.t.value = rtB.texture; b.dir.value.set(0, s); pass(pBlur, rtA); }
    const o = pOut.uniforms; o.t.value = rtM.texture; o.b.value = rtA.texture; Shell.fin(o.uFin.value); pass(pOut, null);
  }

  /* ── 触る ── 魚なら名前、水面なら餌、水の中なら魚が逃げて草がなびく */
  const v2 = new THREE.Vector3();
  function tap(x, y) {
    used();
    let best = null, bd = 1e9; const asp = W / H, slop = (WALL ? 22 : 14) / H; for (const f of all) {
      v2.set(f.x, f.y, f.z).project(cam); const dx = (v2.x - x) * asp, dy = v2.y - y, r = f.size * .5 / spanH * zoomK * 2 + slop, c = Math.abs(Math.cos(f.yaw)) * .6 + .4; let e = Math.hypot(dx / c, dy * 1.5) / r;
      const L = f.size * (f.stretch ? f.stretch.x : 1); if (L > 1.25 && !f.quat && !(f.q && f.q.isQuaternion) && !f.K.glass) { const p = Math.cos(f.pitch) * L * .42, ax = Math.cos(f.yaw) * p, ay = Math.sin(f.pitch) * L * .42, az = -Math.sin(f.yaw) * p; v2.set(f.x + ax, f.y + ay, f.z + az).project(cam); const x0 = (v2.x - x) * asp, y0 = v2.y - y; v2.set(f.x - ax, f.y - ay, f.z - az).project(cam); const x1 = (v2.x - x) * asp - x0, y1 = v2.y - y - y0, q = clamp(-(x0 * x1 + y0 * y1) / (x1 * x1 + y1 * y1 + 1e-9), 0, 1); e = Math.hypot(x0 + x1 * q, y0 + y1 * q) / (L * .15 / spanH * zoomK * 2 + slop); }   // 大きなものは、頭から尾までのどこを押してもよい
      if (e < 1 && e - f.z * .1 < bd) { bd = e - f.z * .1; best = f; }
    }
    const [wx, wy] = at(x, y, Z - 1.55); if (WALL && Shell.O.tap === 'feed' || wy > (def.feedY || SURF - .61)) { feed(wx, 8, .35); return; }
    if (best && tag === best) { hush(); return; }   // もう一度押すと消える
    hush(); if (best && !(WALL && Shell.O.tap === 'quiet')) { tag = best; tagT = 6; tagEnd = performance.now() + 9000; clearTimeout(tagOff); tagOff = setTimeout(hush, 9100); const b = document.createElement('b'); b.textContent = best.K.name; $('tag').replaceChildren(b, best.K.note); $('tag').style.opacity = 1; hang(); if (def.poke) { T.set(best.x, best.y, best.z, 1); touchN++; if (env.touch) env.touch(T.x, T.y, T.z); } return; }
    T.set(clamp(wx, -X, X), clamp(wy, .4, SURF), Z - 1.55, 1); touchN++; if (env.touch && env.touch(T.x, T.y, T.z) === false) return; puff(T.x, T.y, .8, 6); blip(520, .05);
  }
  function hush() { clearTimeout(tagOff); if (tag) { tag = null; $('tag').style.opacity = 0; } }
  function hang() { const e = $('tag'), top = WALL ? 44 : 8; v2.set(tag.x, tag.y, tag.z).project(cam); const x = (v2.x * .5 + .5) * W, y = (.5 - v2.y * .5) * H, w = e.offsetWidth, h = e.offsetHeight, r = tag.size * .3 / spanH * zoomK * H + 14, up = y - r - h > top; e.style.transform = `translate(${clamp(x - w / 2, 8, Math.max(8, W - w - 8)).toFixed(1)}px,${(up ? y - r - h : y + r).toFixed(1)}px)`; if (x < -60 || x > W + 60) tagT = Math.min(tagT, .2); }

  /* ── 音 ── ろ過の水音と、ときどきの泡。どれも小さく */
  const Sd = Shell.Sound;
  let outs = [], srcs = [];   // いまの水槽の音の出口（直接・残響）と、鳴り続ける音源。入れ替えるときに止める
  function audio({ ac, bus, wet }) {
    srcs.forEach(n => { try { n.stop(); } catch (e) { } }); outs.forEach(g => g.disconnect()); srcs = []; outs = [bus, wet].map(to => { const g = ac.createGain(); g.connect(to); return g; });
    const mk = ['createOscillator', 'createBufferSource']; for (const k of mk) ac[k] = function () { const n = AudioContext0.prototype[k].call(ac); srcs.push(n); return n; };   // 用意のあいだに作られた音源を控える
    try { (def.audio || water)({ ac, bus: outs[0], wet: outs[1] }); } finally { for (const k of mk) delete ac[k]; }
  }
  const AudioContext0 = window.AudioContext || window.webkitAudioContext;
  function water({ ac, bus }) {
    const n = ac.sampleRate * 4, b = ac.createBuffer(1, n, ac.sampleRate), d = b.getChannelData(0); let l = 0; for (let i = 0; i < n; i++) { l += ((Math.random() * 2 - 1) - l) * .06; d[i] = l; } for (let i = 0; i < 4000; i++) d[i] = d[i] * i / 4000 + d[n - 4000 + i] * (1 - i / 4000);
    const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = b; s.loop = true; s.loopEnd = (n - 4000) / ac.sampleRate; f.type = 'lowpass'; f.frequency.value = 520; g.gain.value = .55; s.connect(f).connect(g).connect(bus); s.start();
  }
  function blip(hz, vol) { if (!Sd.ok) return; const ac = Sd.ac, t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(hz, t); o.frequency.exponentialRampToValueAtTime(hz * 1.7, t + .07); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .13); o.connect(g); g.connect(Sd.bus); g.connect(Sd.wet); o.start(t); o.stop(t + .15); }
  const plip = () => { blip(700, .05); };

  /* ── 小さな見取り図 ── どこを見ているかと、魚の居場所 */
  const mc = $('mini'), mx = mc.getContext('2d');
  function miniSize() { const r = Math.min(2, devicePixelRatio || 1); mc.width = Math.max(1, mc.clientWidth * r); mc.height = Math.max(1, mc.clientHeight * r); }
  function mini() {
    if ($('map').hidden) return; const w = mc.width, h = mc.height, r = h / 46; mx.clearRect(0, 0, w, h); const sx = x => (x / (X * 2) + .5) * w, vw = spanW / zoomK;
    mx.fillStyle = '#e9fff214'; mx.fillRect(sx(pan - vw / 2), 0, vw / (X * 2) * w, h); mx.strokeStyle = '#e9fff2b0'; mx.lineWidth = 1.5 * r; mx.beginPath(); mx.roundRect ? mx.roundRect(sx(pan - vw / 2) + r, r, vw / (X * 2) * w - 2 * r, h - 2 * r, 9 * r) : mx.rect(sx(pan - vw / 2) + r, r, vw / (X * 2) * w - 2 * r, h - 2 * r); mx.stroke();
    for (const f of all) { if (!f.K.dot) continue; mx.fillStyle = f.K.dot; const y = h * (1 - (f.y + .1) / (TOP - .1)), l = f.size * w / 34; mx.beginPath(); mx.ellipse(sx(f.x), y, Math.max(1.6 * r, l), 1.3 * r, 0, 0, TAU); mx.fill(); } mx.fillStyle = '#c9f27b'; for (const c of crumbs) if (c.on && c.t >= 0) mx.fillRect(sx(c.x), h * (1 - (c.y + .1) / (TOP - .1)), 1.5 * r, 1.5 * r);
    const v = room() ? Math.round(panTo / room() * 1000) : 0; if (document.activeElement !== $('pan') || Math.abs(v - $('pan').value) > 4) $('pan').value = v;
  }

  /* ── 操作 ── */
  let keys = 0; const press = (id, on) => $(id).setAttribute('aria-pressed', on);
  const API = { feed: x => feed(x === undefined ? pan : x), flow(on) { flowOn = on === undefined ? !flowOn : !!on; press('flow', flowOn); return flowOn; }, night(on) { nightOn = on === undefined ? !nightOn : !!on; press('night', nightOn); return nightOn; }, pan(x) { panV = 0; calmFor = 0; panTo = clamp(x, -room(), room()); }, move(d) { API.pan(panTo + d * spanW / zoomK * .7); }, tank: k => k ? change(k) : def.key, tanks: () => Tanks.list.map(d => [d.key, d.name]) };
  $('feed').onclick = () => API.feed(); $('flow').onclick = () => API.flow(); $('night').onclick = () => API.night(); $('snd').onclick = () => press('snd', Shell.toggleSound()); $('pan').oninput = e => { panV = 0; panTo = e.target.value / 1000 * room(); };
  cv.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') keys = -1; else if (e.key === 'ArrowRight') keys = 1; else return; e.preventDefault(); }); cv.addEventListener('keyup', e => { if (e.key.startsWith('Arrow')) keys = 0; }); cv.addEventListener('blur', () => { keys = 0; });


  /* ── 水槽を開く・入れ替える ── */
  const API2 = {   // 水槽ごとの act・lead・step から使う道具
    near, wrap, clamp, ss, rnd, all, kinds, kindOf, crumbs, T, U, cam, rocks, gait, startle, seekFood, wants, bite, swim, crawl, cling, face, helm, curl, spot, feed, puff, blip, get time() { return time; }, get touchN() { return touchN; }, get X() { return X; }, get Z() { return Z; }, get SURF() { return SURF; }, get zBack() { return zBack; }, get pan() { return pan; }, get night() { return nightOn; }, get flow() { return flowOn; }, ground: (x, z) => ground(x, z), sound: Shell.Sound
  };
  function drop() {   // 前の水槽を GPU からも片づける
    hush(); if (env.close) env.close(); scene.remove(flakes, bubbles); const m = new Set();
    scene.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); [].concat(o.material || [], o.customDepthMaterial || []).forEach(x => m.add(x)); if (o.shadow && o.shadow.map) { o.shadow.map.dispose(); o.shadow.map = null; } }); m.forEach(x => x.dispose()); scene.clear(); all.length = kinds.length = 0; env = {};
  }
  function open(d) {
    if (def) drop(); def = d; Tank.open(d); X = d.W / 2; Z = d.D / 2; SURF = d.SURF; ground = d.ground; zBack = d.zBack === undefined ? -(Z - 1.3) : d.zBack; EYE = d.eye || 8.6; TOP = d.top || SURF + .44;
    time = 0; ticks = 0; shadeAt = -9; eaten = 0; pan = panTo = (WALL ? -.6 : -.9) * X / 6; panV = 0; zoomK = zoomTo = 1; nightOn = flowOn = false; for (const c of crumbs) c.on = false; br.fill(0); touchN = 0;
    pOut.uniforms.ex.value = d.exposure || 1.12; pOut.uniforms.gl0.value = d.bloom === undefined ? .42 : d.bloom;
    kit = Tank.kit(scene, R, d); env = d.build(kit, API2) || {}; hatch(); scene.add(flakes, bubbles); if (Sd.ac) audio(Sd);
    const t = Object.assign({ feed: '餌をやる', flow: '水流', night: '夜' }, d.tools); for (const k in t) $(k).textContent = t[k]; press('flow', false); press('night', false);
    $('title').textContent = d.name; $('hint').textContent = d.hint; $('hint').style.opacity = 1; hintT = 14; cv.setAttribute('aria-label', d.name + '。左右の矢印キーで見る場所を動かせます'); for (const b of $('list').children) b.setAttribute('aria-current', b.dataset.key === d.key);
  }
  const KEY = 'suiso.tank', recall = () => { try { return localStorage.getItem(KEY); } catch (e) { return null; } };
  let moving = 0;
  function change(key) {   // 幕を下ろしてから入れ替える
    const d = Tanks.get(key); if (!d) return; const wait = moving; clearTimeout(moving); moving = 0; try { localStorage.setItem(KEY, key); } catch (e) { } if (d === def) { if (wait) Ginga.resume(); return; }
    const go = () => { try { open(d); resize(W, H, dprNow); return true; } catch (e) { console.error(e); fail('この水槽を用意できませんでした。ページを開き直してください。'); } };
    if (Shell.APP || WALL) { if (go() && Shell.O.still) Ginga.resume(); return; }   // 止めた絵のときは、1枚描き直す
    $('waitText').textContent = d.name; Ginga.pause(); document.documentElement.classList.remove('on'); moving = setTimeout(() => { moving = 0; if (go()) Ginga.resume(); }, 450);
  }
  const pick = $('pick'); for (const d of Tanks.list) { const b = document.createElement('button'), i = document.createElement('img'), n = document.createElement('b'), s = document.createElement('span'); b.dataset.key = d.key; i.src = 'thumbs/' + d.key + '.jpg'; i.alt = ''; i.loading = 'lazy'; i.onerror = () => i.remove(); n.textContent = d.name; s.textContent = d.sub; b.append(i, n, s); b.onclick = () => { pick.close(); change(d.key); }; $('list').append(b); }
  $('choose').onclick = () => pick.showModal(); $('shut').onclick = () => pick.close(); pick.onclick = e => { if (e.target === pick) pick.close(); };

  const VIEW = { shore: -.9, front: -3.6, window: 3.4, air: 0 };
  try {
    open(Tanks.get((location.search.match(/[?&]tank=(\w+)/) || [])[1]) || Tanks.get(recall()) || Tanks.list[0]);
    Shell.begin({
      canvas: cv, stops: 1, resize, step, draw, tap, audio, fail,
      hover(x, y) { hx = x; hy = y; }, drag(dx) { calmFor = 0; const d = -dx * spanH / zoomK; panTo = clamp(panTo + d, -room(), room()); panV = clamp(panV * .6 + d * 22, -5, 5) * .5; },
      zoom(k, free) { if (free) { zoomK *= k; zoomTo *= k; } else zoomTo = clamp(zoomTo * k, 1, 2.6); },
      view(n, quick) { panTo = clamp((VIEW[n] || 0) * X / 6, -room(), room()); if (quick) pan = panTo; },
      event() { if (env.event) return env.event(); const v = def.visit; if (!v) return; const s = v[rnd() < .6 ? 0 : v.length - 1], L = kindOf(s).list, f = L[Math.floor(rnd(L.length))]; f.air = 5; f.dir = f.yaw; },   // 水面へ息を吸いに行く
      info: () => ({ tank: def.key, fish: all.length, food: crumbs.filter(c => c.on).length, eaten, pan, room: room(), mem: [R.info.memory.geometries, R.info.memory.textures, R.info.programs.length], calls: count[0], tris: count[1], bad: all.filter(f => !isFinite(f.x + f.y + f.z + f.yaw)).length, all, scene })
    });
    Object.assign(window.Ginga, API);
  } catch (e) { console.error(e); fail('水槽を用意できませんでした。ページを開き直してください。'); }
})();
