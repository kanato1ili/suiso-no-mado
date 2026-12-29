"""泳ぎの不自然さを数で見る。python tools/motion.py [--tank giant] [--sec 60] [--feed 12] [--tap 30]
種ごとに次を出す（読み方は docs/FISH-MOTION.md）
  滑り95  体の向きと実際の進みのずれ（度）。大きいと横滑りに見える
  その場  ほとんど進まずに（毎秒 0.05 体長未満）毎秒15度より速く向きを変えていた時間の割合（%）
  旋回95  向きの変わる速さ（度/秒）
  速さ    体長/秒の 5%・50%・95%。3つが近いと等速に見える
  個体差  1匹ずつの平均の速さのばらつき（%）
  傾き    体の上下の傾きの 2%・98%（度）"""
import argparse, json, pathlib, subprocess, sys, tempfile
a = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter); a.add_argument('--tank', default='tropical'); a.add_argument('--sec', type=int, default=60); a.add_argument('--feed', type=float, default=-1); a.add_argument('--tap', type=float, default=-1); a = a.parse_args()
js = '''const dt=1/30,A=Ginga.info().all.filter(f=>!f.K.glass&&!f.quat),H=A.map(()=>[]),turn=a=>a-6.283185*Math.round(a/6.283185),pc=(v,p)=>{v=v.slice().sort((x,y)=>x-y);return v.length?+v[Math.floor((v.length-1)*p)].toFixed(2):null};
for(let i=0;i<%d;i++){if(i===%d)Ginga.feed(0);if(i===%d)Ginga.tap(0,0);const P=A.map(f=>[f.x,f.y,f.z,f.yaw]);Ginga.seek(dt);A.forEach((f,j)=>{const p=P[j],L=f.L||f.size,vx=(f.x-p[0])/dt,vy=(f.y-p[1])/dt,vz=(f.z-p[2])/dt,v=Math.hypot(vx,vz);H[j].push([Math.hypot(v,vy)/L,Math.abs(turn(f.yaw-p[3]))/dt*57.3,v/L>.15||f.L&&v/L>.03?Math.abs(turn(Math.atan2(-vz,vx)-f.yaw))*57.3:-1,f.pitch*57.3,v/L])})}
const G={};A.forEach((f,j)=>(G[f.K.name]=G[f.K.name]||[]).push(H[j]));O.kinds={};for(const n in G){const all=G[n].flat(),m=G[n].map(h=>h.reduce((s,q)=>s+q[0],0)/h.length),avg=m.reduce((s,x)=>s+x,0)/m.length;O.kinds[n]={"匹":m.length,"滑り95":pc(all.filter(q=>q[2]>=0).map(q=>q[2]),.95),"その場":+(all.filter(q=>q[4]<.05&&q[1]>15).length/all.length*100).toFixed(1),"旋回95":pc(all.map(q=>q[1]),.95),"速さ":[.05,.5,.95].map(p=>pc(all.map(q=>q[0]),p)),"個体差":+(Math.sqrt(m.reduce((s,x)=>s+(x-avg)**2,0)/m.length)/(avg||1)*100).toFixed(0),"傾き":[.02,.98].map(p=>pc(all.map(q=>q[3]),p))}}''' % (a.sec * 30, round(a.feed * 30), round(a.tap * 30))
with tempfile.TemporaryDirectory() as t:
    p = subprocess.run([sys.executable, str(pathlib.Path(__file__).with_name('shot.py')), str(pathlib.Path(t) / 'x.png'), '--tank', a.tank, '--q', '1', '--size', '300x200', '--sec', '3', '--js', js], capture_output=True, text=True, encoding='utf-8')
sys.stdout.reconfigure(encoding='utf-8'); got = [json.loads(l) for l in p.stdout.splitlines() if l.startswith('{')]
if not got: sys.exit(p.stdout[-900:] + p.stderr[-900:])
print(a.tank, 'bad', got[0]['bad'])
for n, d in got[0]['kinds'].items(): print(' ', n, json.dumps(d, ensure_ascii=False))
