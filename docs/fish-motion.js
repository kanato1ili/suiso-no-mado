/* 魚の泳ぎの最小の見本。ほかのライブラリは要らない。説明は FISH-MOTION.md
   node docs/fish-motion.js で、横滑りやその場での回転が無いことを確かめる。
   座標は three.js と同じ（y が上）。前 = (cos yaw·cos pitch, sin pitch, -sin yaw·cos pitch)。長さと速さの単位は体長 L に合わせる */
const PI = Math.PI, clamp = (x, a, b) => Math.min(b, Math.max(a, x)), wrap = a => a - 2 * PI * Math.round(a / (2 * PI));
const near = (dt, k) => 1 - Math.exp(-dt * k);   // コマ数が変わっても同じ速さで近づく割合

/* kind: L 体長 / cruise 普段の速さ（体長/秒）/ bend 曲がりの限り（体長÷弧の半径）/ quick 舵の速さ / lim 上下の傾きの限り / hz 尾の振り（回/秒）*/
const KINDS = {
  small: { L: .4, cruise: 1.2, bend: 2.6, quick: 5, lim: .5, hz: 3 },        // 小魚。値は見た目で決めた
  whaleShark: { L: 4.3, cruise: .11, bend: 1.75, quick: 1.1, lim: .26, hz: .3 }   // ジンベエザメ。tanks/giant.js の値
};
const fish = (kind, o) => ({ K: KINDS[kind], x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, kH: 0, kT: 0, wP: 0, v: KINDS[kind].L * KINDS[kind].cruise, beat: 0, amp: .7, ...o });

/* 目当て (tx,ty,tz) へ1コマ泳ぐ。位置も向きも、ここ以外では動かさない */
function swim(f, dt, tx, ty, tz, speed = 1) {
  const K = f.K, L = K.L, dx = tx - f.x, dz = tz - f.z, d = Math.max(L * .45, Math.hypot(dx, dz)), e0 = wrap(Math.atan2(-dz, dx) - f.yaw);
  // 1. 目当てを通る円弧の曲がり。真後ろのときは、いま曲がっている側を保つ（左右に迷わない）
  const e = clamp(Math.abs(e0) > 1.8 && Math.abs(f.kH) > .1 ? Math.abs(e0) * Math.sign(f.kH) : e0, -PI / 2, PI / 2), want = clamp(2 * Math.sin(e) * L / d, -K.bend, K.bend);
  // 2. 頭側が先に曲がり、尾側は体が進んだ分だけ遅れて追う
  f.kH += (want - f.kH) * near(dt, K.quick); f.kT += (f.kH - f.kT) * near(dt, .22 + f.v / L * 2.6);
  // 3. 向きの変化 = 速さ × 曲がり ÷ 体長。止まっていれば向きは変わらない
  f.v += (L * K.cruise * speed * (1 - f.pitch * .9) - f.v) * near(dt, K.quick * .5); f.yaw = wrap(f.yaw + f.v / L * (f.kH * .7 + f.kT * .3) * dt);
  f.roll += (clamp(-f.kH * .20, -.36, .36) - f.roll) * near(dt, K.quick * .8);   // 内側へ傾く
  // 4. 上下は、頭を傾けてから、その向きへ進む
  const nod = K.lim * .42 * K.quick; f.wP += (clamp((clamp(Math.atan2(ty - f.y, L * .8), -K.lim, K.lim) - f.pitch) * .7 * K.quick, -nod, nod) - f.wP) * near(dt, K.quick); f.pitch += f.wP * dt;
  // 5. 向いているほうへだけ進む
  const c = Math.cos(f.pitch); f.x += Math.cos(f.yaw) * c * f.v * dt; f.y += Math.sin(f.pitch) * f.v * dt; f.z -= Math.sin(f.yaw) * c * f.v * dt;
  // 6. 尾の振りは力の入れ具合から決める。沈むときは止めて滑り、昇るときと曲がるときに強くこぐ
  const work = clamp(.7 + f.pitch * 3 + Math.abs(f.kH) / K.bend * .22, .16, 1.3); f.amp += (work - f.amp) * near(dt, K.quick * .5); f.beat += dt * 2 * PI * K.hz * (.32 + .68 * f.amp);
}

/* 背骨の上の点 s（.5=鼻先、-.5=尾の付け根）の、体の中での位置 [前, 横]。頭の骨（s>.22）は曲げない。
   頂点の着色器でも同じ式で巻く（stage.js の spine）。最後に足している波が、尾の振り */
function spine(f, s) {
  const k0 = s > 0 ? f.kH : f.kT, k = Math.abs(k0) < 1e-3 ? 1e-3 : k0, sc = clamp(s, -.85, .22), th = k * sc, d = s - sc, u = .5 - s;   // u: 0=鼻先 1=尾
  return [Math.sin(th) / k + Math.cos(th) * d, -(1 - Math.cos(th)) / k - Math.sin(th) * d + f.amp * (.02 + .08 * u * u) * Math.sin(f.beat - u * 4.2)];
}
/* その点の、水槽の中での位置 [x, z]（傾きは省いた真上から見た位置）*/
function world(f, s) { const [a, b] = spine(f, s), C = Math.cos(f.yaw), S = Math.sin(f.yaw), L = f.K.L; return [f.x + (a * C + b * S) * L, f.z + (-a * S + b * C) * L]; }

/* 不自然さを数で見る。slip=向きと進みのずれ(度) radius=最小の回転半径(体長) spin=進まずに回った量(度/秒) */
function check(kind, seconds = 120) {
  const f = fish(kind), L = f.K.L, dt = 1 / 30, r = { slip: 0, radius: 1e9, spin: 0, climb: 0 }; let g = [3, 0, 0];
  for (let i = 0; i < seconds * 30; i++) {
    if (Math.hypot(g[0] * L - f.x, g[2] * L - f.z) < L * .8) { const a = i * 2.4; g = [4 * Math.cos(a), Math.sin(a * 1.7), 4 * Math.sin(a)]; }
    const p = { ...f }; swim(f, dt, g[0] * L, g[1] * L, g[2] * L);
    const vx = (f.x - p.x) / dt, vz = (f.z - p.z) / dt, v = Math.hypot(vx, vz), w = Math.abs(wrap(f.yaw - p.yaw)) / dt;
    r.slip = Math.max(r.slip, Math.abs(wrap(Math.atan2(-vz, vx) - f.yaw)) * 57.3); if (w > .01) r.radius = Math.min(r.radius, v / w / L); if (v < .02 * L) r.spin = Math.max(r.spin, w * 57.3);
    r.climb = Math.max(r.climb, Math.abs(f.pitch) * 57.3);
  }
  return r;
}
if (typeof module !== 'undefined') {
  module.exports = { KINDS, fish, swim, spine, world, check };
  if (require.main === module) for (const k in KINDS) { const r = check(k), ok = r.slip < 5 && r.radius > .3 && r.spin === 0 && r.climb <= KINDS[k].lim * 57.3 + 3; console.log(k, JSON.stringify(r, (_, v) => typeof v === 'number' ? +v.toFixed(2) : v), ok ? 'OK' : 'NG'); if (!ok) process.exitCode = 1; }
}
