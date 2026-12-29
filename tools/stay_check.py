"""11水槽を長く動かし、水槽の外へ出たまま戻らない生きものがいないか確かめる。python tools/stay_check.py [分=40] [水槽の key ...]
1秒ごとに位置を見て、左右か手前・奥のガラスから 1.5 より外に続けて AWAY 秒を超えていたら NG。水流を入れた場合と止めた場合の両方を見る。乱数の種は固定"""
import concurrent.futures as cf, json, pathlib, re, subprocess, sys, tempfile
sys.stdout.reconfigure(encoding='utf-8'); here = pathlib.Path(__file__).resolve().parent; AWAY = 180
arg = sys.argv[1:]; mins = float(arg.pop(0)) if arg and re.fullmatch(r'[\d.]+', arg[0]) else 40
keys = arg or re.findall(r'src="tanks/(\w+)\.js"', (here.parent / 'index.html').read_text(encoding='utf-8'))
js = '''Ginga.flow(%s);const A=Ginga.info().all,W=A.map(()=>0),M=A.map(()=>0),D=Tanks.get(Ginga.info().tank),B=[D.W/2,D.D/2,-D.D/2],t0=performance.now();let s=0;
for(;s<%d&&performance.now()-t0<140000;s++){Ginga.seek(1);A.forEach((f,i)=>{if(f.live===false)return;const o=Math.max(Math.abs(f.x)-B[0],f.z-B[1],B[2]-f.z);W[i]=o>1.5||!isFinite(o)?W[i]+1:0;M[i]=Math.max(M[i],W[i])})}
O.sec=s;O.out=A.map((f,i)=>[f.S.key,i,M[i],+f.x.toFixed(1),+f.z.toFixed(1)]).filter(r=>r[2]>%d)'''


def one(job):
    key, flow = job
    with tempfile.TemporaryDirectory() as t:
        p = subprocess.run([sys.executable, str(here / 'shot.py'), f'{t}/a.png', '--tank', key, '--q', '1', '--size', '200x120', '--sec', '2', '--js', js % (flow, mins * 60, AWAY)], capture_output=True, text=True, encoding='utf-8')
    try: return job, json.loads(p.stdout.splitlines()[-1])
    except (ValueError, IndexError): return job, p.stdout[:400] + p.stderr[-400:]


ng = 0
with cf.ThreadPoolExecutor(6) as ex:
    for (key, flow), d in ex.map(one, [(k, f) for k in keys for f in ('false', 'true')]):
        ok = isinstance(d, dict) and not d['out'] and d['bad'] == 0; ng += not ok
        print('OK' if ok else 'NG', key, '水流あり' if flow == 'true' else '水流なし', f"{d['sec'] / 60:.0f}分 {d['out'] or ''}" if isinstance(d, dict) else d, flush=True)
sys.exit(1 if ng else 0)
