/* 計測の表示。設定でオンにしたときだけ、アプリが読み込む（絵や動きには関わらない）
   コマ数・コマの間の最長・JS の時間・描いている画素数・GPU の名前・GL のエラーを、1秒ごとに出す */
window.GingaMeter = (() => {
  'use strict';
  const el = document.createElement('div'), raf = window.requestAnimationFrame, SC = [1, .88, .77, .67, .58, .5];
  el.style.cssText = 'position:fixed;left:50%;top:44%;transform:translateX(-50%);z-index:99;padding:7px 11px;border-radius:9px;background:rgba(0,0,0,.6);color:#fff;font:12px/1.55 monospace;white-space:pre;pointer-events:none';
  let on = false, n = 0, gap = 0, hitch = 0, js = 0, jsMax = 0, prev = 0, since = 0, links = 0, gl = null, name = '', err = 0, errs = 0, timer = 0, par = '', slow = 0, what = '';
  // どの命令で長く止まったかを覚える。表示を入れたときだけ挟む
  const CALLS = ['linkProgram', 'compileShader', 'getProgramParameter', 'getActiveUniform', 'getUniformLocation', 'texImage2D', 'texSubImage2D', 'bufferData', 'drawElements', 'drawArrays', 'drawElementsInstanced', 'drawArraysInstanced', 'blitFramebuffer', 'checkFramebufferStatus', 'clear'];
  const watch = g => { for (const k of CALLS) { const f = g[k]; if (f) g[k] = function () { const a = performance.now(), r = f.apply(g, arguments), d = performance.now() - a; if (d > slow) { slow = d; what = k; } return r; }; } };
  // 描いたコマだけを数える（コマ数の上限に合わせて何もせずに戻る回は、ほとんど時間がかからない）
  window.requestAnimationFrame = f => raf.call(window, t => {
    const a = performance.now(); f(t); if (!on) return; const d = performance.now() - a; if (d < .25) return;
    if (prev) { gap = Math.max(gap, a - prev); if (a - prev > 100) hitch++; } prev = a; n++; js += d; jsMax = Math.max(jsMax, d);
  });
  function tick() {
    const now = performance.now(), sec = (now - since) / 1000, i = (() => { try { return window.Ginga && Ginga.info ? Ginga.info() : {}; } catch (e) { return {}; } })();
    if (!gl) { const c = document.querySelector('canvas'); gl = c && (c.getContext('webgl2') || c.getContext('webgl')); if (gl) { const lp = gl.linkProgram; gl.linkProgram = p => { links++; lp.call(gl, p); }; watch(gl); par = gl.getExtension('KHR_parallel_shader_compile') ? '並行あり' : '並行なし'; const x = gl.getExtension('WEBGL_debug_renderer_info'); name = String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)).replace(/^ANGLE \(|\)$/g, '').slice(0, 34); } }
    if (gl) { const e = gl.getError(); if (e) { err = e; errs++; } }
    const L = [(n / sec).toFixed(0) + 'コマ/秒  最長 ' + gap.toFixed(0) + 'ms' + (hitch ? '  引っかかり ' + hitch : ''),
      'JS ' + (n ? js / n : 0).toFixed(1) + 'ms  最大 ' + jsMax.toFixed(0) + 'ms'];
    if (gl) L.push('画素 ' + gl.drawingBufferWidth + '×' + gl.drawingBufferHeight + (i.LEVEL ? '  負荷' + i.LEVEL : '') + (i.si != null ? '  縮小' + SC[i.si] : ''));
    if (i.cur != null) L.push('場面 ' + (i.cur + 1) + (i.tr != null && i.tr !== false ? '  移動中' : '') + (i.hold ? '  用意待ち' : ''));
    L.push('裏の用意 ' + links + '本  ' + par); if (slow > 8) L.push('止まった所 ' + what + ' ' + slow.toFixed(0) + 'ms');
    if (name) L.push(name); if (errs) L.push('GLエラー ' + err + ' ×' + errs);
    if (window.GingaLoads) L.push(window.GingaLoads);
    el.textContent = L.join('\n'); n = gap = hitch = js = jsMax = links = slow = 0; since = now;
  }
  function show(v) {
    if (v === on) return; on = v; clearInterval(timer);
    if (on) { (document.body || document.documentElement).appendChild(el); el.textContent = '計測中…'; n = gap = hitch = js = jsMax = prev = 0; since = performance.now(); timer = setInterval(tick, 1000); } else el.remove();
  }
  show(window.GingaMeterOn !== false);
  return { show, get text() { return el.textContent; } };
})();
