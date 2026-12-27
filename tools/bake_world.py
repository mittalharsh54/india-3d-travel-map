"""Bakes what stands round and on the map of India at every distance:
  assets/height.webp      heights of the whole map, 705 x 789: sea floor, India and its neighbours (js/map.js, load)
  assets/ht/<c>-<r>.webp  finer heights, 385 x 321 for each square of the finest ground level (12 x 16) that holds hills of India (loaded when the map is close)
  assets/world.webp       the land and sea round the map, painted as in tools/bake_ground.py, 22 to 140 E, 35 S to 65 N
  assets/lights.webp      how much of the ground is built on, 1 km to a pixel: the towns and cities that shine at night
Usage: bake_world.py <source dir> <assets dir> [height] [ht] [world] [lights]
Sources: Terrain Tiles on AWS (t5: zoom 6, t8: zoom 8), Natural Earth land (ne_10m_land.geojson), DataMeet states (Admin2.shp), ESA WorldCover 2021 map
(lights/<lon>_<lat>.npy: share of class 50, built-up, in 1/120 degree squares).
Heights are kept as (metres + 6000) x 4 in red and green; blue is the share of India."""
import sys,math,os,json,numpy as np
from PIL import Image,ImageDraw
import shapefile
from shapely.geometry import shape,box
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter,map_coordinates
src,out=sys.argv[1:3]; DO=set(sys.argv[3:]) or {'height','ht','world','lights'}
L0,L1,B0,B1=67.0,98.4,5.9,37.9; my=lambda b:np.arcsinh(np.tan(np.radians(b))); Y1,Y0=my(B1),my(B0); RAD=math.radians(L1-L0); ASP=(Y1-Y0)/RAD; NX,NY=12,16
sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
def mosaic(d,z):
  f=[tuple(map(int,n[:-4].split('_'))) for n in os.listdir(f'{src}/{d}')]; x0,y0=min(a for a,_ in f),min(b for _,b in f); x1,y1=max(a for a,_ in f),max(b for _,b in f); m=np.zeros(((y1-y0+1)*256,(x1-x0+1)*256),np.float32)
  for x,y in f:
    t=np.asarray(Image.open(f'{src}/{d}/{x}_{y}.png').convert('RGB')).astype(np.float32); m[(y-y0)*256:(y-y0+1)*256,(x-x0)*256:(x-x0+1)*256]=t[...,0]*256+t[...,1]+t[...,2]/256-32768
  return m,x0*256,y0*256,2**z*256
def at(M,lon,y):   # lon in degrees, y the mercator value; one row and one column of numbers
  m,ox,oy,n=M; return map_coordinates(m,np.meshgrid((1-y/math.pi)/2*n-.5-oy,(lon+180)/360*n-.5-ox,indexing='ij'),order=1,mode='nearest').astype(np.float32)
land=unary_union([shape(g['geometry']).buffer(0) for f in('ne_10m_land','ne_10m_minor_islands') for g in json.load(open(f'{src}/{f}.geojson'))['features']])
ind=unary_union([shape(q.shape.__geo_interface__).buffer(0) for q in shapefile.Reader(f'{src}/Admin2.shp').shapeRecords()]).buffer(.004).buffer(-.004)
def mask(g,lon,y,ss=3):
  w,h=len(lon),len(y); dx=(lon[-1]-lon[0])/(w-1); dy=(y[0]-y[-1])/(h-1); la=lambda v:math.degrees(math.atan(math.sinh(v))); g=g.intersection(box(lon[0]-2*dx,la(y[-1]-2*dy),lon[-1]+2*dx,la(y[0]+2*dy))); m=Image.new('L',(w*ss,h*ss)); d=ImageDraw.Draw(m)
  f=lambda c:np.stack([((c[:,0]-lon[0])/dx+.5)*ss,((y[0]-my(c[:,1]))/dy+.5)*ss],-1).ravel().tolist()
  for p in (g.geoms if hasattr(g,'geoms') else [g]):
    if p.geom_type!='Polygon' or p.is_empty: continue
    d.polygon(f(np.asarray(p.exterior.coords)[:,:2]),fill=255)
    for q in p.interiors: d.polygon(f(np.asarray(q.coords)[:,:2]),fill=0)
  return np.asarray(m.resize((w,h),Image.BOX)).astype(np.float32)/255
def store(f,e,LM,IM,step):   # sea stays under -20 m and land over 2 m, so that the shore is where the land ends, whatever the heights say
  L=LM>.5; v=np.where(L,np.maximum(e,2),np.minimum(e,-20)); v=np.where(L,np.round(v/step(v))*step(v),np.round(v/60)*60); q=((v+6000)*4+.5).astype(np.uint16); Image.fromarray(np.stack([q>>8,q&255,np.round(IM*15)*17],-1).astype(np.uint8)).save(f,lossless=True,quality=100,method=6); return os.path.getsize(f)
# rows and columns of numbers on the lines of a grid with nx x ny steps
lines=lambda nx,ny,i0=0,i1=None,j0=0,j1=None:(np.linspace(L0,L1,nx+1)[i0:i1],np.linspace(Y1,Y0,ny+1)[j0:j1])
if DO&{'height','ht'}:
  T8=mosaic('t8',8)
if 'height' in DO:
  lon,y=lines(704,788); X,Y=np.meshgrid(np.linspace(L0,L1,2113),np.linspace(Y1,Y0,2365)); e=gaussian_filter(at(T8,X[0],Y[:,0]),2.2)[::3,::3]; I=mask(ind,lon,y); print('height',store(f'{out}/height.webp',e,np.maximum(mask(land,lon,y),I),I,lambda v:np.where(v<400,4,np.where(v<1500,8,20)))//1024,'KB',e.max())
if 'ht' in DO:
  os.makedirs(f'{out}/ht',exist_ok=True); tot=0; got=[]; q=lambda p,nx,ny:lines(nx*p,ny*p)
  for j in range(NY):
    for i in range(NX):
      lon,y=lines(NX*384,NY*320,i*384,(i+1)*384+1,j*320,(j+1)*320+1); g=box(lon[0],math.degrees(math.atan(math.sinh(y[-1]))),lon[-1],math.degrees(math.atan(math.sinh(y[0]))))
      if ind.intersection(g).area<.02: continue
      dl=(lon[1]-lon[0]); dy=(y[0]-y[1]); pad=4; e=gaussian_filter(at(T8,np.linspace(lon[0]-pad*dl,lon[-1]+pad*dl,385+2*pad),np.linspace(y[0]+pad*dy,y[-1]-pad*dy,321+2*pad)),.55)[pad:-pad,pad:-pad]; I=mask(ind,lon,y); E=e[I>.5]
      if len(E)<50 or np.percentile(E,99)-np.percentile(E,1)<260: continue
      n=store(f'{out}/ht/{i}-{j}.webp',e,np.maximum(mask(land,lon,y),I),I,lambda v:np.where(v<400,5,np.where(v<1500,10,20))); tot+=n; got.append((i,j,n//1024))
  print('ht',len(got),'squares',tot//1024,'KB',max(got,key=lambda a:a[2]))
if 'world' in DO:
  W=2048; lo0,lo1=22,140; y1,y0=my(65),my(-35); H=round(W*(y1-y0)/math.radians(lo1-lo0)); K=(2816/(L1-L0))*(lo1-lo0)/W; lon=lo0+(np.arange(W)+.5)/W*(lo1-lo0); y=y1-(np.arange(H)+.5)/H*(y1-y0); e=at(mosaic('t5',6),lon,y); LM=mask(land,lon,y); e0=np.maximum(e,0)
  G=lambda a,s:gaussian_filter(a,s/K)
  def shade(z,k): dy,dx=np.gradient(z); dx=dx*k/K; dy=dy*k/K; return (dx*.55+dy*.55+.63)/np.sqrt(dx*dx+dy*dy+1)
  hs=.36*shade(gaussian_filter(e0,.5),1/330)+.34*shade(gaussian_filter(e0,.6),1/260)+.30*shade(gaussian_filter(e0,1),1/90); hs=np.clip(hs/.63,.25,1.55)[...,None]; nb=np.array([.80,.80,.72])*(.70+.32*np.clip(hs,.5,1.3)); dep=np.clip(-gaussian_filter(e,.8)/3200,0,1)[...,None]**.6; sea=np.array([.20,.62,.68])*(1-dep)+np.array([.035,.33,.42])*dep; shelf=np.clip(G(LM,14)*2.2,0,1)[...,None]*.35; sea=sea*(1-shelf)+np.array([.47,.80,.80])*shelf
  f=f'{out}/world.webp'; Image.fromarray((np.clip(sea*(1-LM[...,None])+nb*LM[...,None],0,1)*255+.5).astype(np.uint8)).save(f,quality=62,method=6); print('world',W,H,os.path.getsize(f)//1024,'KB','x',[(v-L0)/(L1-L0)*100-50 for v in(lo0,lo1)],'z',[((Y1-v)/(Y1-Y0)-.5)*100*ASP for v in(y1,y0)])
if 'lights' in DO:
  S=360; f=[tuple(map(int,n[:-4].split('_'))) for n in os.listdir(f'{src}/lights')]; x0,b0=min(a for a,_ in f),min(b for _,b in f); x1,b1=max(a for a,_ in f)+3,max(b for _,b in f)+3; m=np.zeros(((b1-b0)*120,(x1-x0)*120),np.float32)
  for a,b in f: m[(b1-b-3)*120:(b1-b)*120,(a-x0)*120:(a-x0+3)*120]=np.load(f'{src}/lights/{a}_{b}.npy')
  W=2816; H=round(W*ASP); lon=L0+(np.arange(W)+.5)/W*(L1-L0); y=Y1-(np.arange(H)+.5)/H*(Y1-Y0); la=np.degrees(np.arctan(np.sinh(y))); v=map_coordinates(gaussian_filter(m,.6),np.meshgrid((b1-la)*120-.5,(lon-x0)*120-.5,indexing='ij'),order=1)
  # a village is a faint point, a city a blaze: the share of built ground counts for more where the country round it is built on too
  c=gaussian_filter(v,5); b=np.clip(v*1.15,0,1)**1.25*(.32+1.5*np.clip(c*2.2,0,1)); I=mask(ind,lon,y,2); b=np.clip(b*(.35+.65*I),0,1)**.55; b[b<.10]=0; f=f'{out}/lights.webp'; Image.fromarray((b*255+.5).astype(np.uint8)).save(f,quality=55,method=6); print('lights',os.path.getsize(f)//1024,'KB')
