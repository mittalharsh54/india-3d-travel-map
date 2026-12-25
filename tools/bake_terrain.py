"""Real terrain around every place: 9.6 km square, 100 m grid, from AWS Terrain Tiles z12.
Usage: bake_terrain.py places.json <tile cache> <assets dir>. PNG: R*256+G = (metres - min) * 8.
The tiles go to data/terrain/<id>.png beside the assets folder; run tools/pack_terrain.py afterwards, which packs them into
assets/terrain/<k>.png, eight to a file (the hosted page may hold at most 512 files), and completes assets/terrain.json."""
import sys,json,math,os,subprocess,numpy as np
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
from scipy.ndimage import map_coordinates,gaussian_filter
P=json.load(open(sys.argv[1]));C,out=sys.argv[2:4];Z=12;n=2**Z;G=97;R=4800
T=os.path.join(os.path.dirname(os.path.abspath(out)),'data','terrain')
os.makedirs(C,exist_ok=True);os.makedirs(T,exist_ok=True)
def grid(p):
  o=np.linspace(-R,R,G);e,s=np.meshgrid(o,o)
  lat=p['lat']-s/111320;lon=p['lon']+e/(111320*math.cos(math.radians(p['lat'])))
  return (lon+180)/360*n,(1-np.arcsinh(np.tan(np.radians(lat)))/math.pi)/2*n
need=set()
for p in P:
  x,y=grid(p);need|={(i,j) for i in range(int(x.min()),int(x.max())+1) for j in range(int(y.min()),int(y.max())+1)}
def get(t):
  f=f'{C}/{t[0]}_{t[1]}.png'
  if not os.path.exists(f):subprocess.run(['curl','-sf','--retry','4','-o',f,f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{t[0]}/{t[1]}.png'])
  return os.path.exists(f)
with ThreadPoolExecutor(16) as e:print(len(need),'tiles, ok',sum(e.map(get,need)))
meta={}
for p in P:
  x,y=grid(p);x0,x1,y0,y1=int(x.min()),int(x.max()),int(y.min()),int(y.max())
  m=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
  for i in range(x0,x1+1):
    for j in range(y0,y1+1):
      a=np.asarray(Image.open(f'{C}/{i}_{j}.png').convert('RGB')).astype(np.float32)
      m[(j-y0)*256:(j-y0+1)*256,(i-x0)*256:(i-x0+1)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
  h=map_coordinates(gaussian_filter(m,1),[(y-y0)*256-.5,(x-x0)*256-.5],order=1)
  h=np.maximum(h,-5);lo=float(h.min());q=np.clip((h-lo)*8,0,65535).astype(np.uint16)
  Image.fromarray(np.stack([q>>8,q&255,q*0],-1).astype(np.uint8)).save(f"{T}/{p['id']}.png",optimize=True)
  meta[p['id']]=[round(lo,1),round(float(h[G//2,G//2])),round(float(h.max()))]
json.dump(meta,open(out+'/terrain.json','w'),separators=(',',':'))
print({k:v for k,v in list(meta.items())})
