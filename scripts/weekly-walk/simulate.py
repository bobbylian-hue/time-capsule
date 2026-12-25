"""Test: does a week of Today's Hunt pins contain a good walk to the Landmark? Reads the seeds, calls FOSSGIS foot routing.
A prototype for docs/design/weekly-walk.md, not app code. Run: python3 scripts/weekly-walk/simulate.py"""
import importlib.util, json, random
from pathlib import Path
sp=importlib.util.spec_from_file_location('c',str(Path(__file__).with_name('course.py')))
c=importlib.util.module_from_spec(sp); sp.loader.exec_module(c)
LM={'taipei':(25.033263,121.564887),'hongkong':(22.3374255,114.2629606),'macau':(22.193683,113.539890),'singapore':None}
EN={'taipei':'Taipei','hongkong':'Hong Kong','macau':'Macau','singapore':'Singapore'}
spots=[]
for f in sorted(c.MIG.glob('*.sql')):
  for t in ('sea_shores','public_capsule_spots','game_waypoints'):
    for r in c.seed_rows(f,t): r['f']=f.name; spots.append(r)
pool=[]
for l in (c.MIG/'20261118141225_seed_hl_q1_question_pool.sql').read_text().splitlines():
  s=l.strip().rstrip(',')
  if s.startswith('{"id"'):
    try: pool.append(json.loads(s.replace("''","'")))
    except Exception as e: print('bad',s[:60])
if LM['singapore'] is None:
  m=[r for r in spots if 'erlion' in str(r.get('name_en')) and r.get('game_enabled') is not False]; print([(r['name_en'],r['lat'],r['lng'],r.get('kind')) for r in m][:6])
  LM['singapore']=(m[0]['lat'],m[0]['lng'])
import subprocess,time
T={}
def table(pts):
  key=lambda p:(round(p[0],6),round(p[1],6)); u=list({key(p):p for p in pts}.values())
  q=';'.join(f"{p[1]},{p[0]}" for p in u)
  r=json.loads(subprocess.run(['curl','-s','-m','40','-A','course-check/0.1',f'https://routing.openstreetmap.de/routed-foot/table/v1/foot/{q}?annotations=distance'],capture_output=True,text=True).stdout)
  for i,a in enumerate(u):
    for j,b in enumerate(u): T[key(a),key(b)]=r['distances'][i][j] or 9e9
  time.sleep(1.5)
def d(a,b): return T[(round(a[0],6),round(a[1],6)),(round(b[0],6),round(b[1],6))]
def best(pins,lm,rng):
  """best 5 pins then the landmark; pins = (lat,lng,kind,name)"""
  res=None
  for _ in range(4000):
    k=[]; cur=None; pts=[p for p in pins]
    s=rng.choice(pts); k=[s]
    while len(k)<5:
      o=[p for p in pts if p not in k and 150<=d(k[-1],p)<=800 and all(c.hav(p,q)>=80 for q in k)]
      if not o: break
      k.append(rng.choice(o))
    if len(k)<5 or not 150<=d(k[-1],lm)<=800: continue
    r=k+[(*lm,'L','Landmark')]; tot=sum(d(a,b) for a,b in zip(r,r[1:]))
    if not 1500<=tot<=2800: continue
    kinds={p[2] for p in k}
    if len(kinds)<3: continue
    xy=[c.to_xy(p,lm) for p in r]
    if any(c.seg_cross(xy[i],xy[i+1],xy[j],xy[j+1]) for i in range(5) for j in range(i+2,5)): continue
    if any(c.turn(c.bearing(a,b),c.bearing(b,e))>150 for a,b,e in zip(r,r[1:],r[2:])): continue
    sc=abs(tot-2200)
    if res is None or sc<res[0]: res=(sc,tot,r)
  return res
for city,lm in LM.items():
  W=[(r['lat'],r['lng'],'W',r['name_en']) for r in spots if r.get('city_en')==EN[city] and r.get('game_enabled') is True and r.get('kind','common')!='landmark' and c.hav((r['lat'],r['lng']),lm)<=1500]
  P=[p for p in pool if p['city']==city and p['status']!='hidden' and p.get('location_lat') and c.hav((p['location_lat'],p['location_lng']),lm)<=1500]
  Q=[(p['location_lat'],p['location_lng'],'Q',p.get('place_en') or p.get('name_en') or '?') for p in P if p['type']=='question']
  R=[(p['location_lat'],p['location_lng'],'P',p.get('place_en') or p.get('name_en') or '?') for p in P if p['type']=='price']
  W=list({(round(x[0],4),round(x[1],4)):x for x in W}.values())
  places=lambda L:len({(round(x[0],3),round(x[1],3)) for x in L})
  rng=random.Random(5); ok=0; allw=[]; prev=set(); news=[]; ex=None; N=26
  def cyc(L):
    L=L[:]; rng.shuffle(L)
    while True:
      for x in L: yield x
      
  if not(W and Q and R): print(city,'W',len(W),'Q',len(Q),'P',len(R),'skip'); continue
  table(Q+R+W+[(*lm,'L','L')])
  gq,gr,gw=cyc(Q),cyc(R),cyc(W)
  for w in range(N):
    pins=[next(g) for _ in range(7) for g in (gq,gr,gw)]
    b=best(pins,lm,rng)
    if b:
      ok+=1; s={(round(p[0],3),round(p[1],3)) for p in b[2][:5]}; news.append(len(s-prev)); seen=globals().setdefault('SEEN',{}).setdefault(city,[]); seen.append(s); prev=s; ex=ex or b; allw.append(dict(total=b[1],stops=[p for p in b[2]],pins=pins))
  print(f"{city}: Wayposts {len(W)}, questions {len(Q)} ({places(Q)} places), prices {len(R)} ({places(R)} places) | weeks with a valid walk {ok}/{N}, new stops vs last walk {sum(news[1:])/max(1,len(news)-1):.1f}/5")
  se=globals()['SEEN'][city]; tots=sorted(round(x['total']) for x in allw); used=set(); fresh=[]
  for x in se: fresh.append(len(x-used)); used|=x
  print('   length',tots[0],'to',tots[-1],'m; never-used stops per walk, weeks 1..8:',fresh[:8],'different places used in 26 weeks:',len(used))
  if ex: print('   e.g.',round(ex[1]),'m:',' > '.join(f"{p[3]}[{p[2]}]" for p in ex[2]))
