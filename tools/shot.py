"""水槽を決まった時刻まで進めて撮る。乱数の種は固定なので、同じコードなら同じ絵になる
使い方: python tools/shot.py 出力.png [--size 1280x720] [--sec 12] [--js "Ginga.feed();Ginga.seek(3)"] [--page 部品も写す] [--time 重さも測る] [--tank 水槽の key]"""
import argparse, base64, os, pathlib, re, shutil, subprocess, sys, tempfile
a = argparse.ArgumentParser(); a.add_argument('out'); a.add_argument('--size', default='1280x720'); a.add_argument('--sec', default='12'); a.add_argument('--js', default=''); a.add_argument('--q', default='7'); a.add_argument('--tank', default='tropical'); a.add_argument('--dpr', default='1')
a.add_argument('--width', default='1000', help='切り出したときの幅。出力が .jpg なら JPEG'); a.add_argument('--crop', default='', help='切り出して拡大: 左,上,幅,高さ（画面に対する割合）'); a.add_argument('--page', action='store_true'); a.add_argument('--time', action='store_true'); a.add_argument('--three', default=str(pathlib.Path(__file__).resolve().parent.parent / 'android/app/vendor/three.min.js')); a = a.parse_args()
# Chrome の場所は、環境変数 CHROME で指定できる
chrome = os.environ.get('CHROME') or next((p for p in [r'C:\Program Files\Google\Chrome\Application\chrome.exe', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'] if os.path.exists(p)), None) or next(filter(None, map(shutil.which, ('google-chrome', 'chromium', 'chromium-browser', 'chrome'))), None)
if not chrome: sys.exit('Chrome が見つかりません。環境変数 CHROME に場所を入れてください')
root = pathlib.Path(__file__).resolve().parent.parent; out = pathlib.Path(a.out).resolve()
with tempfile.TemporaryDirectory(ignore_cleanup_errors=True) as t:
    t = pathlib.Path(t)
    for f in root.glob('*.js'): shutil.copy(f, t)
    for d in ('tanks', 'thumbs'):
        if (root / d).exists(): shutil.copytree(root / d, t / d)
    shutil.copy(a.three, t); h = (root / 'index.html').read_text(encoding='utf-8'); h = re.sub(r'<script src="https://[^"]*three\.min\.js"[^>]*>', '<script src="three.min.js">', h)
    if not a.page: h = re.sub(r'<link [^>]*fonts\.[^>]*>\s*', '', h)
    meter = 'const g=(cv.getContext("webgl2")||cv.getContext("webgl")),b=new Uint8Array(4),fin=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,b);fin();const s=performance.now();for(let i=0;i<60;i++){Ginga.seek(1/30);fin()}O.ms=(performance.now()-s)/60;let j=0;for(let i=0;i<60;i++){const s=performance.now();Ginga.seek(1/30);j+=performance.now()-s;fin()}O.js=j/60;' if a.time else ''
    js = '<pre id="r" style="display:none"></pre><script>const snap=(c,k=[' + a.crop + '])=>{if(!k.length)return c.toDataURL("image/png");const o=document.createElement("canvas"),s='+a.width+'/(k[2]*c.width);o.width='+a.width+';o.height=k[3]*c.height*s;o.getContext("2d").drawImage(c,k[0]*c.width,k[1]*c.height,k[2]*c.width,k[3]*c.height,0,0,o.width,o.height);return o.toDataURL("' + ('image/jpeg",.82' if a.out.endswith('.jpg') else 'image/png"') + ')};try{const cv=document.getElementById("gl"),O={boot:performance.now()};Ginga.pause();Ginga.seek(%s);%s;%s const I=Ginga.info();delete I.all;delete I.sky;delete I.scene;Object.assign(O,I);r.textContent=JSON.stringify(O)+"@@"+snap(cv);document.documentElement.classList.add("on")}catch(e){r.textContent="ERR "+e.stack}</script></body>' % (a.sec, a.js, meter)
    (t / 'p.html').write_text(h.replace('</body>', js), encoding='utf-8'); w, hh = a.size.split('x')
    base = [chrome, '--headless=new', f'--user-data-dir={t / "prof"}', '--allow-file-access-from-files', '--enable-logging=stderr', '--hide-scrollbars', f'--window-size={w},{hh}', f'--force-device-scale-factor={a.dpr}']
    url = (t / 'p.html').as_uri() + f'?q={a.q}&tank={a.tank}' + ('' if a.page else '#wallpaper'); extra = [f'--screenshot={out}', '--virtual-time-budget=4000'] if a.page else ['--dump-dom']
    p = subprocess.run(base + extra + [url], capture_output=True, timeout=170); e = p.stderr.decode('utf-8', 'ignore')
    seen = set()
    for l in re.findall(r'ERROR: \d.*', e)[:6] + [l[40:500] for l in e.splitlines() if 'CONSOLE' in l][:40]:
        if l[-200:] not in seen and len(seen) < 8: seen.add(l[-200:]); print(l)
    if a.page: print('ok page', out.exists())
    else:
        m = re.search(r'<pre id="r"[^>]*>(.*?)</pre>', p.stdout.decode('utf-8', 'ignore'), re.S); d = m[1] if m else 'no result'
        if '@@' in d: i, u = d.split('@@'); out.write_bytes(base64.b64decode(u.split(',')[1])); print(i)
        else: print('NG', d[:900])
