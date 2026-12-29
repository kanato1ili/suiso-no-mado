/* 熱帯魚の水槽。幅120×高さ48×奥行45cm の水草水槽（1 = 10cm） */
(() => {
  'use strict';
  const { ss, clamp } = Shell, { noise } = Tank, Z = 2.25, D = 4.5;
  /* 中ほどの手前は明るい砂の広場、まわりは土。奥へ高くなる */
  const sandy = (x, z) => { const c = .55 + Math.sin(x * .7) * .35, w = 2.7 + Math.sin(z * 1.7) * .4; return ss(1.05, .55, Math.abs(x - c + (z - 1) * .35) / w + Math.max(0, (.2 - z)) * .42 + (noise(x * 2.3, 0, z * 2.3) - .5) * .3); };
  const ground = (x, z) => {
      const back = (Z - z) / D, m = ss(2.3, 0, Math.hypot((x + 3.4) * .8, (z + .7) * 1.2)) * .42 + ss(2, 0, Math.hypot((x - 4) * .9, (z + .9) * 1.2)) * .36;
      return .36 + back * back * .55 + m * (1 - sandy(x, z) * .7) + (noise(x * 1.7, 3, z * 1.7) - .5) * .09 - sandy(x, z) * .06;
    };
  const LOOK = `vec2 gq=vec2(vW.x+vW.y*.31,vW.z-vW.y)*38.; float gr=.5,gd=.8,best=9.; vec2 gi=floor(gq),gf=fract(gq); for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 c=vec2(float(i),float(j)),o=vec2(h2(gi+c),h2(gi+c+19.7)); float d=length(c+o-gf); if(d<best){best=d;gr=h2(gi+c+7.3);}} gd=sm(.75,.15,best);
        float fine=sm(.55,.15,fwidth(gq.x)+fwidth(gq.y)*.5); gr=mix(.5,gr,fine); gd=mix(.72,gd,fine); float big=h2(floor(vW.xz*3.))*0.+.5+.5*sin(vW.x*3.1+sin(vW.z*4.))*sin(vW.z*3.7+vW.x);
        vec3 sand=mix(vec3(.27,.195,.115),vec3(.56,.45,.30),gr)*mix(.55,1.05,gd)*(.86+.16*big), soil=mix(vec3(.030,.020,.014),vec3(.100,.066,.044),gr)*mix(.35,1.1,gd); float mk=sm(.38,.62,vS+(gr-.5)*.45); diffuseColor.rgb=mix(soil,sand,mk);`;

  function build(k) {
    const { add, many, aqua, rocks, rnd, lin, N, blade, join, turn, frond, netted, sprout, aim, leafMat, leafDepth, tone } = k, PI = Math.PI;
    k.floor(LOOK, { mark: sandy });
    { const mat = k.stoneMat(), stone = (...a) => k.stone(mat, ...a);   // 青みのある灰色の石と、小石
      stone(-1.55, -.15, .62, 1.05, 1, .25); stone(-2.3, .75, .40, .8, 2, -.2); stone(-.75, .55, .26, .7, 3); stone(3.0, .1, .72, 1.25, 4, -.22); stone(3.85, .75, .42, .8, 5, .2); stone(2.25, .65, .25, .7, 6); stone(5.3, .5, .36, .8, 7);
      const list = []; for (let i = 0; i < 170; i++) { const x = rnd(-5.8, 5.8), z = rnd(-.6, 2.15), near = Math.min(...rocks.map(r => Math.hypot(r[0] - x, r[2] - z) - r[3])); if (near > .55 && rnd() < .72) continue; const s = rnd(.025, .085); list.push({ x, y: ground(x, z) + s * .3, z, s, w: s * rnd(1, 1.5), ry: rnd(6), rx: rnd(-.3, .3) }); } const pg = new THREE.IcosahedronGeometry(1, 1); many(pg, mat, list); }
    /* 流木。曲がった幹と枝を、先細りの管で */
    const bark = [];
    { const parts = []; const branch = (pts, r0, r1) => {
        const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = Math.round(c.getLength() * 16), m = 14, fr = c.computeFrenetFrames(n), pos = [], uv = [], idx = [], v = new THREE.Vector3();
        for (let i = 0; i <= n; i++) { const t = i / n, p = c.getPointAt(t), r = (r0 + (r1 - r0) * Math.pow(t, .8)) * (i === n ? .2 : 1); if (i % 5 === 0) { rocks.push([p.x, p.y, p.z, r + .06]); if (t < .93) bark.push([p.clone(), r, fr.normals[i].clone(), fr.binormals[i].clone()]); }
          for (let j = 0; j <= m; j++) { const a = j / m * Math.PI * 2, q = r * (1 + (noise(Math.cos(a) * 1.8 + 5, Math.sin(a) * 1.8, t * 9 + r0 * 40) - .5) * .75 + (noise(Math.cos(a) * 4, Math.sin(a) * 4, t * 3) - .5) * .35); v.copy(p).addScaledVector(fr.normals[i], Math.cos(a) * q).addScaledVector(fr.binormals[i], Math.sin(a) * q); pos.push(v.x, v.y, v.z); uv.push(j / m, t * n / 16); } }
        for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; idx.push(a, a + 1, b, a + 1, b + 1, b); }
        const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); parts.push(g); };
      branch([[-5.0, .45, -.9], [-4.1, .95, -.75], [-3.2, 1.75, -.55], [-2.3, 2.35, -.2], [-1.2, 2.55, .15], [-.2, 2.95, .3]], .34, .05);
      branch([[-3.3, 1.65, -.55], [-3.0, 2.5, -.75], [-3.35, 3.2, -.6], [-3.0, 3.85, -.35]], .19, .035); branch([[-2.4, 2.3, -.25], [-1.7, 2.95, -.55], [-1.25, 3.6, -.4]], .14, .03);
      branch([[-4.2, .9, -.75], [-4.7, 1.6, -.3], [-5.1, 2.4, -.1], [-4.95, 3.0, .15]], .17, .035); branch([[-2.9, 1.95, -.45], [-2.4, 1.6, .35], [-1.9, 1.05, .95], [-1.55, .42, 1.25]], .16, .06);
      branch([[4.9, .6, -.9], [4.2, 1.25, -.6], [3.5, 1.95, -.4], [2.6, 2.3, -.15]], .22, .04); branch([[4.2, 1.25, -.6], [4.5, 2.1, -.3], [4.25, 2.85, -.1]], .12, .03);
      const mat = aqua(new THREE.MeshPhongMaterial({ shininess: 10, specular: 0x1a1410 }), { key: 'wood', vhead: 'varying vec2 vB;\n', shape: 'vB=uv;', fhead: 'varying vec2 vB; float hb(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);} float nb(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hb(i),hb(i+vec2(1.,0.)),f.x),mix(hb(i+vec2(0.,1.)),hb(i+1.),f.x),f.y);}\n',
        color: 'vec2 q=vec2(vB.x*26.,vB.y*2.6); float a1=nb(q),a2=nb(q*vec2(2.7,3.)+7.); diffuseColor.rgb=mix(vec3(.060,.032,.018),vec3(.33,.19,.10),a1*.7+a2*.3); diffuseColor.rgb*=.55+.6*sm(.15,.45,a2);' });
      parts.forEach(g => add(g, mat)); }
    /* ── 水草 ── */
    { // 奥の長い葉（バリスネリア）。根元が細く、ねじれながら伸び、長い葉は水面でしなだれる
      const c = tone('#2a5a1c', '#6c9a34'), form = (q, over) => join([frond(13, 2, .021, t => { const o = Math.max(0, t - .72) / .28; return [Math.sin(t * 2.6 + q) * .055 * t + over * o * o * .20, t - Math.abs(over) * o * o * .10, Math.sin(t * 3.4 + q * 2) * .045 * t, Math.min(1, .42 + t * 3.2) * (1 - Math.pow(t, 7) * .9)]; }, 0, .35)]);
      const put = (g, n) => { const l = []; for (let i = 0; i < N(n); i++) { const k = rnd(), mid = k >= .42 && k < .72, x = k < .42 ? rnd(-5.8, -3.4) : mid ? rnd(-1.0, 2.0) : rnd(4.2, 5.8), z = rnd(-2.1, -1.2); l.push({ x: x + Math.sin(x * 9) * .10, y: ground(x, z) - .05, z, s: rnd(1.5, 3.45) * (mid ? .74 : 1), w: rnd(.8, 1.5), ry: rnd(6.28), rz: rnd(-.07, .07), c: c() }); } many(g, m, l, 3, leafDepth); };
      const m = leafMat('val', 'float rb=abs(fract(vV.x*5.)-.5)*2.; diffuseColor.rgb*=(.84+.22*sm(.5,.95,rb))*(.80+.30*vV.y); diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*1.45,sm(.10,.03,abs(vV.x-.5))*.5);', .30); put(form(.4, 1), 120); put(form(2.2, -.8), 110); put(form(4.1, 0), 110); }
    { // 赤い茎の草（ロタラ）。細長い葉が節ごとに向きを変えて付き、先は小さな葉が集まる
      const leafy = q => sprout(21, .008, q, (i, t) => { const top = t > .84 ? (1 - t) / .16 : 1, L = (.135 + .03 * Math.sin(i * 2.3 + q)) * (.42 + .58 * top) * (t < .2 ? .8 : 1), n = 3; return Array.from({ length: n }, (_, j) => aim(frond(3, 2, .085, s => [0, s, -s * s * (.30 + .12 * Math.sin(i * 1.7 + j)), Math.sin(PI * Math.min(.985, s * .86 + .10))], 0, .4), j * 2.094 + i * 1.05 + Math.sin(i * 5.1 + j * 3 + q) * .30, .30 + (1 - top) * .75 + .22 * Math.sin(i * 3.7 + j * 2.2 + q), L)); });
      const G = [leafy(.3), leafy(2.4)], c = tone('#ffffff', '#cfcfb4'), L = [[], []]; const tuft = (cx, cz, n, h, sp) => { for (let i = 0; i < N(n); i++) { const a = rnd(6.28), r = Math.sqrt(rnd()) * sp, x = cx + Math.cos(a) * r * 1.35, z = clamp(cz + Math.sin(a) * r * .6, -2.1, 1.6); L[i % 2].push({ x, y: ground(x, z) - .04, z, s: h * rnd(.66, 1.08) * (1 - r / sp * .26), w: rnd(1.5, 2.1), ry: rnd(6), rz: rnd(-.11, .11), rx: rnd(-.06, .06), c: c() }); } };
      tuft(2.9, -1.35, 46, 2.5, .85); tuft(5.2, -.9, 26, 1.9, .6); tuft(-1.7, -1.5, 34, 2.1, .7);
      const m = leafMat('rotala', 'vec3 lo=vec3(.085,.155,.028),md=vec3(.34,.17,.045),hi=vec3(.47,.052,.045); float q=vH+(vR-.5)*.22; diffuseColor.rgb*=mix(mix(lo,md,sm(.22,.58,q)),hi,sm(.55,.95,q))*(.72+.45*vV.y); diffuseColor.rgb*=1.+.35*sm(.12,.03,abs(vV.x-.5));', .30); G.forEach((g, i) => many(g, m, L[i], 3, leafDepth)); }
    { // 広い葉（アマゾンソード）と、縁の縮れたこげ茶のクリプトコリネ
      const lance = (q, up) => join([frond(12, 4, .088, t => [Math.sin(t * 2.4 + q) * .03, Math.sin(t * up) * .90 / Math.sin(Math.min(up, 1.57)), t * t * .58, t < .24 ? .11 + t * .12 : Math.sin(PI * Math.pow((t - .24) / .76, .74)) * .98 + .06], .22, .26, 2.6, q)]), G = [lance(.3, 1.72), lance(2.6, 1.35)], c = tone('#2c661d', '#659a34'), L = [[], []], cl = [], cc = tone('#4a4a1e', '#70402a');
      for (const [x, z, n, s] of [[.75, -1.25, 26, 2.1], [-5.35, .2, 18, 1.35], [4.6, .1, 17, 1.25]]) for (let i = 0; i < n; i++) L[i % 2].push({ x: x + rnd(-.09, .09), y: ground(x, z) - .03, z: z + rnd(-.09, .09), s: s * rnd(.50, 1.05), w: s * rnd(.62, .86), ry: i * 2.4 + rnd(.5), rz: rnd(-.10, .10), c: c() });
      for (const [x, z] of [[-1.0, 1.05], [-3.1, 1.25], [2.55, 1.2], [3.5, 1.45], [-4.35, 1.3], [5.35, 1.35], [-2.2, .15]]) for (let i = 0; i < 15; i++) cl.push({ x: x + rnd(-.1, .1), y: ground(x, z) - .02, z: z + rnd(-.1, .1), s: rnd(.36, .72), ry: i * 2.4 + rnd(.6), c: cc() });
      const m = leafMat('sword', netted, .30, 52); G.forEach((g, i) => many(g, m, L[i], 3, leafDepth)); many(join([frond(14, 4, .085, t => [Math.sin(t * 5) * .025, Math.sin(t * 1.9) * .66, t * .58, t < .26 ? .16 : Math.sin(PI * Math.pow((t - .26) / .74, .78)) + .05], .55, .2, 5.5)]), m, cl, 3, leafDepth); }
    { // 流木に付いた丸い葉（アヌビアス）と苔
      const leaf = join([frond(8, 4, .215, t => [Math.sin(t * 2) * .02, Math.sin(t * 1.5) * .74, t * t * .34, t < .26 ? .07 : Math.sin(PI * Math.pow((t - .26) / .74, .66)) + .03], .13, .22, 1.7)]), l = [], ms = [], c = tone('#1c4a1c', '#3d7a2a'), mc = tone('#234c19', '#557f2c'), v = new THREE.Vector3();
      const on = (b, up) => { const a = up ? Math.atan2(b[3].y, b[2].y) + rnd(-.9, .9) : rnd(6.28); return v.copy(b[0]).addScaledVector(b[2], Math.cos(a) * b[1] * .85).addScaledVector(b[3], Math.sin(a) * b[1] * .85); };
      const spots = [2, 7, 11, 17, 25, 31, 36, 43, 47].map(i => bark[i % bark.length]); for (const b of spots) for (let i = 0; i < 12; i++) { on(b, true); l.push({ x: v.x + rnd(-.12, .12), y: v.y - .02, z: v.z + rnd(-.05, .1), s: rnd(.24, .50), ry: rnd(6.28), rx: rnd(-.1, .75), rz: rnd(-.3, .3), c: c() }); }
      many(leaf, leafMat('sword', netted, .30, 52), l, 3, leafDepth);
      const tuftG = join([0, 1, 2, 3, 4, 5].map(i => turn(blade(3, .034, t => [Math.sin(t * 2 + i) * .06, t * (1 - i % 3 * .16), t * t * (.25 + i % 2 * .35), 1 - t * .85]), i * 1.05 + i % 2 * .4))), grassM = leafMat('grass', 'diffuseColor.rgb*=.50+.75*vH;', .30);
      for (let i = 0; i < N(620); i++) { on(bark[Math.floor(rnd(bark.length))], rnd() < .8); ms.push({ x: v.x, y: v.y - .02, z: v.z, s: rnd(.07, .17), ry: rnd(6.28), rx: rnd(-.8, .8), c: mc() }); }
      many(tuftG, grassM, ms, 2);
      // 手前の芝（ヘアーグラス）
      const gl = [], gc = tone('#376a1e', '#79a03c'); for (let i = 0; i < N(2400); i++) { const x = rnd(-5.92, 5.92), z = rnd(-1.5, 2.2), s = sandy(x, z); if (s > .18 || rocks.some(r => r[1] < 1.2 && Math.hypot(r[0] - x, r[2] - z) < r[3] * .8)) continue; gl.push({ x, y: ground(x, z) - .015, z, s: rnd(.15, .36) * (1 - s), w: rnd(.17, .28), ry: rnd(6.28), rx: rnd(-.2, .2), c: gc() }); }
      many(tuftG, grassM, gl, 2); }
    k.walls(); k.surface(); k.rim(); k.rays(); k.motes(); k.airstone(4.95, -1.35);
    return { light: k.sun() };
  }
  Tanks.add({ key: 'tropical', poke: true, name: '熱帯魚の水槽', sub: '水草の森に、小さな群れ', hint: '水面を押すと餌が落ちます。魚を押すと名前が出ます。', W: 12, D, SURF: 4.36, ground, build, kinds: Fish.KINDS, visit: ['cory', 'gourami'] });
})();
