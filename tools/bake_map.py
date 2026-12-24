"""Bakes the India base map. Usage: bake_map.py <geo source dir> <assets dir>
Sources: AWS Terrain Tiles (terrarium), Natural Earth I raster + rivers/lakes, DataMeet state boundaries."""
import sys,json,math,numpy as np
from PIL import Image,ImageDraw,ImageFilter
import shapefile
from shapely.geometry import shape,Polygon,MultiPolygon,box
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter,zoom,map_coordinates
Image.MAX_IMAGE_PIXELS=None
src,out=sys.argv[1:3]
L0,L1,B0,B1=67.0,98.4,5.9,37.9
my=lambda lat:np.arcsinh(np.tan(np.radians(lat)))
Y1,Y0=my(B1),my(B0); W=2816; H=int(round(W*(Y1-Y0)/math.radians(L1-L0)))
px=lambda lon,lat:((np.asarray(lon)-L0)/(L1-L0)*W,(Y1-my(np.asarray(lat)))/(Y1-Y0)*H)
print(W,H)
# elevation mosaic
n=128; X0,Y00=87,48; mos=np.zeros((15*256,13*256),np.float32)
for x in range(87,100):
  for y in range(48,63):
    a=np.asarray(Image.open(f'{src}/tiles7/{x}_{y}.png').convert('RGB')).astype(np.float32)
    mos[(y-48)*256:(y-47)*256,(x-87)*256:(x-86)*256]=a[...,0]*256+a[...,1]+a[...,2]/256-32768
gx,gy=np.meshgrid((np.arange(W)+.5)/W*(L1-L0)+L0,Y1-(np.arange(H)+.5)/H*(Y1-Y0))
tx=(gx+180)/360*n*256-X0*256; ty=(1-gy/math.pi)/2*n*256-Y00*256
elev=map_coordinates(mos,[ty,tx],order=1)
lat=np.degrees(np.arctan(np.sinh(gy)))
# land cover (public domain Natural Earth I)
im=Image.open(f'{src}/ne1/NE1_HR_LC_SR_W_DR.tif'); s=im.width/360
crop=(int((L0-1+180)*s),int((90-B1-1)*s),int((L1+1+180)*s),int((90-B0+1)*s))
lc=np.asarray(im.crop(crop).convert('RGB')).astype(np.float32)
cx=(gx+180)*s-crop[0]; cy=(90-lat)*s-crop[1]
col=np.stack([map_coordinates(gaussian_filter(lc[...,k],1.2),[cy,cx],order=1) for k in range(3)],-1)/255
# polygons
rd=shapefile.Reader(f'{src}/Admin2.shp'); st=[(r.record[0],shape(r.shape.__geo_interface__).buffer(0)) for r in rd.shapeRecords()]
india=unary_union([g for _,g in st]).buffer(.004).buffer(-.004)
SS=2
def mask(geom,fill=255,ss=SS):
  m=Image.new('L',(W*ss,H*ss)); d=ImageDraw.Draw(m)
  for p in (geom.geoms if hasattr(geom,'geoms') else [geom]):
    if p.is_empty or p.geom_type!='Polygon':continue
    f=lambda c:[(float(a)*ss,float(b)*ss) for a,b in zip(*px(*np.array(c)[:,:2].T))]
    d.polygon(f(p.exterior.coords),fill=fill)
    for i in p.interiors:d.polygon(f(i.coords),fill=0)
  return np.asarray(m.resize((W,H),Image.BOX)).astype(np.float32)/255
IM=mask(india)
land=unary_union([shape(r.__geo_interface__).buffer(0).intersection(box(60,0,105,45)) for r in shapefile.Reader(f'{src}/land/ne_10m_land.shp').shapes() if r.bbox[2]>60 and r.bbox[0]<105 and r.bbox[3]>0 and r.bbox[1]<45])
LM=np.maximum(mask(land,ss=1),IM)
e=np.maximum(elev,0)
# hillshade, two scales
def shade(z,k):
  dy,dx=np.gradient(z); dx*=k;dy*=k
  nz=1/np.sqrt(dx*dx+dy*dy+1); lx,ly,lz=-.55,-.55,.63
  return (-dx*lx-dy*ly+lz)*nz
hs=.65*shade(gaussian_filter(e,.8),1/260)+.35*shade(gaussian_filter(e,5),1/90)
hs=np.clip(hs/.63,.25,1.55)[...,None]
# land colours: Natural Earth supplies the light/dark pattern, tinted dry in the Thar and Deccan, green where it is wet
g=gaussian_filter(col.mean(-1),.8); t=np.clip((g-.42)/(.86-.42),0,1)[...,None]
lon=gx
sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
thar=1-sm(np.hypot((lon-71.2)*.95,(lat-26.6)*1.15),2.2,6.8); cold=sm(lat,32.4,33.6)*sm(lon,75.8,77.2)
dec=(1-sm(np.hypot((lon-76.4)*1.3,(lat-17.2)*.72),1.6,4.6))*.55
wet=np.clip(sm(lon,87.5,90)+(1-sm(np.abs(lon-(77.4-.33*(lat-8.2)-.35)),.5,1.6))*(lat<21),0,1)
arid=np.clip(np.maximum(np.maximum(thar,dec),cold)-wet*.8,0,1)[...,None]
H3=lambda h:np.array([int(h[i:i+2],16)/255 for i in (0,2,4)])
dark=H3('2c5a34')*(1-arid)+H3('7d6238')*arid; mid=H3('6d9348')*(1-arid)+H3('c79a55')*arid; hi=H3('a9bd66')*(1-arid)+H3('e8c98c')*arid
hi=hi*(1-wet[...,None]*.35)+H3('5d9446')*wet[...,None]*.35
c=np.where(t<.5,dark+(mid-dark)*t*2,mid+(hi-mid)*(t*2-1))
snow=np.clip((e-4900)/900,0,1)[...,None]; c=c*(1-snow)+np.array([.95,.965,.98])*snow
c=np.clip(c*(.34+.68*hs),0,1)
d=ImageDraw
# rivers and lakes
def lines(paths,ss=2):
  m=Image.new('L',(W*ss,H*ss));dr=ImageDraw.Draw(m)
  for co,w in paths: dr.line([(float(a)*ss,float(b)*ss) for a,b in zip(*px(*np.array(co).T))],fill=255,width=w,joint='curve')
  return np.asarray(m.resize((W,H),Image.BOX)).astype(np.float32)[...,None]/255
rv=[]
R=shapefile.Reader(f'{src}/riv/ne_10m_rivers_lake_centerlines.shp',encoding='utf-8')
for sr in R.iterShapeRecords():
  b=sr.shape.bbox if sr.shape.points else None
  if not b or b[2]<66 or b[0]>99 or b[3]<5 or b[1]>39:continue
  geo=sr.shape.__geo_interface__; ps=geo['coordinates'] if geo['type']=='MultiLineString' else [geo['coordinates']]
  rk=sr.record.as_dict().get('scalerank',9)
  for p in ps: rv.append((p,6 if rk<=4 else 4 if rk<=6 else 3))
rm=lines(rv)*.85
lk=unary_union([shape(r.__geo_interface__).buffer(0) for r in shapefile.Reader(f'{src}/lakes/ne_10m_lakes.shp').shapes() if r.bbox[2]>66 and r.bbox[0]<99 and r.bbox[3]>5 and r.bbox[1]<39])
rm=np.maximum(rm,mask(lk,ss=1)[...,None]); water=np.array([.14,.47,.60]); c=c*(1-rm)+water*rm
# state borders
bl=[]
for _,g in st:
  for p in (g.geoms if hasattr(g,'geoms') else [g]):
    if p.area>.002: bl.append((np.array(p.simplify(.004).exterior.coords)[:,:2],3))
bm=lines(bl)*.75; c=c*(1-bm)+np.array([1,.985,.94])*bm
# neighbours: faded paper; sea: teal with depth
paper=np.array([.80,.80,.72]); nb=paper*(.70+.32*np.clip(hs,.5,1.3))
dep=np.clip(-gaussian_filter(elev,3)/3200,0,1)[...,None]**.6
sea=np.array([.20,.62,.68])*(1-dep)+np.array([.035,.33,.42])*dep
shelf=np.clip(gaussian_filter(LM,14)*2.2,0,1)[...,None]*.35; sea=sea*(1-shelf)+np.array([.47,.80,.80])*shelf
base=sea*(1-LM[...,None])+nb*LM[...,None]
I=IM[...,None]; glow=np.clip(gaussian_filter(IM,9)*1.6,0,1)[...,None]*.28; base=base*(1-glow*.9)
fin=base*(1-I)+c*I
Image.fromarray((np.clip(fin,0,1)*255).astype(np.uint8)).save(f'{out}/relief.jpg',quality=88,optimize=True,progressive=True)
# height mesh: RG 16 bit metres, B = India mask
MW,MH=704,int(round(704*H/W))
ez=zoom(gaussian_filter(e*np.clip(IM*1.0,0,1),1.6),(MH/H,MW/W),order=1); mz=zoom(gaussian_filter(IM,1.2),(MH/H,MW/W),order=1)
q=np.clip(ez*4,0,65535).astype(np.uint16)
Image.fromarray(np.stack([q>>8,q&255,np.clip(mz*255,0,255)],-1).astype(np.uint8)).save(f'{out}/height.png',optimize=True)
# vector states
S=[]
for nm,g in sorted(st,key=lambda t:t[0]):
  ps=[p for p in (g.simplify(.02).geoms if hasattr(g.simplify(.02),'geoms') else [g.simplify(.02)]) if p.area>(.0004 if nm in('Lakshadweep','Andaman & Nicobar','Puducherry','Chandigarh') else .004)]
  rp=max(ps or [g if g.geom_type=='Polygon' else max(g.geoms,key=lambda q:q.area)],key=lambda q:q.area).representative_point()
  S.append({'n':nm,'c':[round(rp.x,3),round(rp.y,3)],'p':[[[round(a,3),round(b,3)] for a,b,*_ in p.exterior.coords] for p in ps]})
json.dump({'bounds':[L0,B0,L1,B1],'px':[W,H],'mesh':[MW,MH],'states':S},open(f'{out}/india.json','w'),separators=(',',':'))
