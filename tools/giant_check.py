"""大水槽のジンベエザメに、間隔を変えて餌を入れ続け、300秒ずつ確かめる。python tools/giant_check.py
突き抜け=鼻先か尾がガラスを越えた長さ、近さ=2匹の体の軸の最短距離（胴の幅は約 .8）、横滑り=300秒のうちの秒数。外れたら NG で終わる"""
import json, pathlib, subprocess, sys, tempfile
sys.stdout.reconfigure(encoding='utf-8'); shot = str(pathlib.Path(__file__).with_name('shot.py'))
js='''const A=Ginga.info().all.filter(f=>f.S.key==="whale");const P=(f,u)=>{const k0=u>0?f.kH:f.kT,k=Math.abs(k0)<1e-3?1e-3:k0,s=Math.max(-.85,Math.min(.22,u)),th=k*s,a=Math.sin(th)/k+Math.cos(th)*(u-s),b=-(1-Math.cos(th))/k-Math.sin(th)*(u-s),C=Math.cos(f.yaw),S=Math.sin(f.yaw),c=Math.cos(f.pitch);return[f.x+(a*c*C+b*S)*f.L,f.y+a*Math.sin(f.pitch)*f.L,f.z+(-a*c*S+b*C)*f.L]};
const R={out:0,outN:0,at:0,near:9,nat:0,nearN:0,slip:0,stands:0,slow:0,eatT:0};let rn=%d;const rr=()=>(rn=rn*16807%%2147483647)/2147483647;const gap=%f;let nx=5*30,n=0,ls=[0,0];
for(let i=0;i<%d*30;i++){if(i>=nx&&gap>0){Ginga.feed(gap===12?((n++*7)%%13-6):rr()*12-6);nx=i+Math.round((gap===12?12:gap*(.4+rr()))*30)}const q=A.map(f=>[f.x,f.z]);Ginga.seek(1/30);A.forEach((f,j)=>{const vx=(f.x-q[j][0])*30,vz=(f.z-q[j][1])*30,v=Math.hypot(vx,vz);if(f.stand&&!ls[j])R.stands++;ls[j]=f.stand;if(!f.stand){if(v>.12){let e=Math.atan2(-vz,vx)-f.yaw;e-=6.28318*Math.round(e/6.28318);if(Math.abs(e)>.35)R.slip++}else R.slow++}});
if(i%%5===0){let o=0;A.forEach(f=>{for(const u of[.5,-.62]){const p=P(f,u);o=Math.max(o,Math.abs(p[0])-8,Math.abs(p[2])-4.5)}});if(o>0)R.outN++;if(o>R.out){R.out=o;R.at=[i/30|0,...A.map(f=>[f.stand?1:0,+f.x.toFixed(1),+f.z.toFixed(1),+f.yaw.toFixed(1),+f.kH.toFixed(1),f.esc])]}
const a=[],b=[];for(let u=-.5;u<.51;u+=.125){a.push(P(A[0],u));b.push(P(A[1],u))}let m=9;for(const p of a)for(const s of b)m=Math.min(m,Math.hypot(p[0]-s[0],p[1]-s[1],p[2]-s[2]));if(m<.8)R.nearN++;if(m<R.near){R.near=m;R.nat=[i/30|0,...A.map(f=>[f.stand?1:0,+f.x.toFixed(1),+f.y.toFixed(1),+f.z.toFixed(1),+f.yaw.toFixed(1)])]}}}R.eaten=0;O.R=R'''
RUNS = [(1, 0, 300), (1, 12, 300), (3, 70, 300), (5, 70, 300), (7, 40, 300), (9, 40, 300), (11, 20, 300), (13, 8, 300)]   # 乱数の種・餌の間隔（秒、0=なし）・長さ（秒）
ng = 0
with tempfile.TemporaryDirectory() as t:
    P = [subprocess.Popen([sys.executable, shot, f'{t}/{i}.png', '--tank', 'giant', '--q', '1', '--size', '300x200', '--sec', '2', '--js', js % r], stdout=subprocess.PIPE, text=True, encoding='utf-8') for i, r in enumerate(RUNS)]
    for run, p in zip(RUNS, P):
        out = p.communicate()[0]
        try: d = json.loads(out.splitlines()[-1]); r = d['R']
        except (ValueError, IndexError, KeyError): print('NG', run, out[:500]); ng += 1; continue
        ok = r['out'] <= .1 and r['near'] >= .8 and r['slip'] / 30 <= 4 and d['bad'] == 0 and (r['stands'] > 0 or run[1] == 0); ng += not ok
        print('OK' if ok else 'NG', '餌の間隔', run[1], '突き抜け', round(r['out'], 2), '近さ', round(r['near'], 2), '横滑り', round(r['slip'] / 30, 1), '立ち食い', r['stands'])
sys.exit(1 if ng else 0)
