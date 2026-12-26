"""Bakes the sharp ground pictures of the map: assets/relief.jpg (2816 wide, all of India) and assets/hd/<column>-<row>.webp
(3 x 4 pictures of the same ground, 8192 px across all of them, loaded where the map is zoomed in).
Usage: bake_relief.py <geo source dir> <assets dir> [--one column,row]     (about two minutes with 3 processes)
Same colours, sources and boundaries as tools/bake_map.py (terrain tiles, Natural Earth, DataMeet states), but the land is shaded from
terrain tiles of zoom 9 (<geo source dir>/tiles9/<x>_<y>.png, about 300 m to a pixel) and drawn window by window to keep the memory small.
Each picture reaches GUT pixels over its edges, so that neighbours meet without a seam; js/map.js (HD) knows the same numbers."""
import sys,math,os,numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw
import shapefile
from shapely.geometry import shape,box
from shapely.ops import unary_union
from shapely import STRtree
from scipy.ndimage import gaussian_filter,map_coordinates
Image.MAX_IMAGE_PIXELS=None
src,out=sys.argv[1:3]
L0,L1,B0,B1=67.0,98.4,5.9,37.9
my=lambda lat:np.arcsinh(np.tan(np.radians(lat)))
Y1,Y0=my(B1),my(B0); W=8192; H=int(round(W*(Y1-Y0)/math.radians(L1-L0))); K=W/2816
NX,NY,GUT,MAR=3,4,24,200     # MAR: what is drawn round a window and thrown away, so that the blurs are right up to its edge
px=lambda lon,lat:((np.asarray(lon)-L0)/(L1-L0)*W,(Y1-my(np.asarray(lat)))/(Y1-Y0)*H)
sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
H3=lambda h:np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],np.float32)
G=lambda a,s:gaussian_filter(a,s*K)
def polys(p,**f): return [shape(r.__geo_interface__).buffer(0) for r in shapefile.Reader(p).shapes() if r.bbox[2]>62 and r.bbox[0]<103 and r.bbox[3]>1 and r.bbox[1]<43]
def window(a):
  i,j=a; r=lambda v:int(v+.5); x0=r(i*W/NX)-GUT; x1=r((i+1)*W/NX)+GUT; y0=r(j*H/NY)-GUT; y1=r((j+1)*H/NY)+GUT; X0,X1,Y_0,Y_1=x0-MAR,x1+MAR,y0-MAR,y1+MAR; w,h=X1-X0,Y_1-Y_0
  lonv=(np.arange(X0,X1)+.5)/W*(L1-L0)+L0; yv=Y1-(np.arange(Y_0,Y_1)+.5)/H*(Y1-Y0); latv=np.degrees(np.arctan(np.sinh(yv)))
  gx,lat=np.meshgrid(lonv.astype(np.float32),latv.astype(np.float32)); view=box(lonv[0]-.3,latv[-1]-.3,lonv[-1]+.3,latv[0]+.3)
  # height
  n=512; tx=(lonv+180)/360*n*256-.5; ty=(1-yv/math.pi)/2*n*256-.5; a0,a1=int(tx[0]//256),int(tx[-1]//256)+1; b0,b1=int(ty[0]//256),int(ty[-1]//256)+1; mos=np.zeros(((b1-b0+1)*256,(a1-a0+1)*256),np.float32)
  for x in range(a0,a1+1):
    for y in range(b0,b1+1):
      f=f'{src}/tiles9/{x}_{y}.png'
      if os.path.exists(f): t=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); mos[(y-b0)*256:(y-b0+1)*256,(x-a0)*256:(x-a0+1)*256]=t[...,0]*256+t[...,1]+t[...,2]/256-32768
  elev=map_coordinates(mos,np.meshgrid(ty-b0*256,tx-a0*256,indexing='ij'),order=1,mode='nearest').astype(np.float32); e=np.maximum(elev,0)
  def draw(geoms,line=0,ss=2):
    m=Image.new('L',(w*ss,h*ss)); d=ImageDraw.Draw(m); f=lambda c:(lambda p:np.stack([(p[0]-X0)*ss,(p[1]-Y_0)*ss],-1).ravel().tolist())(px(*np.asarray(c)[:,:2].T))
    for g in geoms:
      for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.is_empty: continue
        if line: d.line(f(p.coords),fill=255,width=line,joint='curve')
        elif p.geom_type=='Polygon':
          d.polygon(f(p.exterior.coords),fill=255)
          for q in p.interiors: d.polygon(f(q.coords),fill=0)
    return np.asarray(m.resize((w,h),Image.BOX)).astype(np.float32)/255
  st=[shape(r.shape.__geo_interface__).buffer(0) for r in shapefile.Reader(f'{src}/Admin2.shp').shapeRecords()]
  IM=draw([unary_union(st).buffer(.004).buffer(-.004).intersection(view)])
  LM=np.maximum(draw([g.intersection(view) for g in polys(f'{src}/land/ne_10m_land.shp')]),IM)
  def shade(z,k):
    dy,dx=np.gradient(z); dx=dx*k*K; dy=dy*k*K; return ((dx*.55+dy*.55+.63)/np.sqrt(dx*dx+dy*dy+1)).astype(np.float32)
  hs=.34*shade(gaussian_filter(e,.6),1/330)+.34*shade(G(e,.8),1/260)+.32*shade(G(e,5),1/90); hs=np.clip(hs/.63,.25,1.55)[...,None]
  # land cover
  im=Image.open(f'{src}/ne1/NE1_HR_LC_SR_W_DR.tif'); s=im.width/360; crop=(int((lonv[0]-1+180)*s),int((90-latv[0]-1)*s),int((lonv[-1]+1+180)*s),int((90-latv[-1]+1)*s)); lc=np.asarray(im.crop(crop).convert('L')).astype(np.float32)/255
  C=np.meshgrid((90-latv)*s-crop[1]-.5,(lonv+180)*s-crop[0]-.5,indexing='ij'); g=gaussian_filter(map_coordinates(gaussian_filter(lc,1.2),C,order=1,mode='nearest').astype(np.float32),K*.8); t=np.clip((g-.42)/.44,0,1)[...,None]
  # a little of the land's own grain: ridges lighter, valleys darker and greener, from the terrain alone
  loc=np.clip((e-G(e,4))/(30+.09*G(e,4)),-1,1)[...,None]; t=np.clip(t+loc*.10,0,1)
  lon=gx; thar=1-sm(np.hypot((lon-71.2)*.95,(lat-26.6)*1.15),2.2,6.8); cold=sm(lat,32.4,33.6)*sm(lon,75.8,77.2); dec=(1-sm(np.hypot((lon-76.4)*1.3,(lat-17.2)*.72),1.6,4.6))*.55
  wet=np.clip(sm(lon,87.5,90)+(1-sm(np.abs(lon-(77.4-.33*(lat-8.2)-.35)),.5,1.6))*(lat<21),0,1); arid=np.clip(np.maximum(np.maximum(thar,dec),cold)-wet*.8,0,1)[...,None]; wet=wet[...,None]
  dark=H3('2c5a34')*(1-arid)+H3('7d6238')*arid; mid=H3('6d9348')*(1-arid)+H3('c79a55')*arid; hi=H3('a9bd66')*(1-arid)+H3('e8c98c')*arid; hi=hi*(1-wet*.35)+H3('5d9446')*wet*.35
  c=np.where(t<.5,dark+(mid-dark)*t*2,mid+(hi-mid)*(t*2-1)); snow=np.clip((e-4900)/900,0,1)[...,None]; c=c*(1-snow)+np.array([.95,.965,.98],np.float32)*snow; c=np.clip(c*(.34+.68*hs),0,1)
  # rivers, lakes, state borders
  R=shapefile.Reader(f'{src}/riv/ne_10m_rivers_lake_centerlines.shp',encoding='utf-8'); rm=np.zeros((h,w),np.float32); by={}
  for q in R.iterShapeRecords():
    if not q.shape.points: continue
    v=shape(q.shape.__geo_interface__)
    if v.intersects(view): rk=q.record.as_dict().get('scalerank',9); by.setdefault(13 if rk<=4 else 8 if rk<=6 else 6,[]).append(v)
  for wd,L in by.items(): rm=np.maximum(rm,draw(L,line=wd))
  rm=np.maximum(rm*.85,draw([v.intersection(view) for v in polys(f'{src}/lakes/ne_10m_lakes.shp')]))[...,None]; c=c*(1-rm)+np.array([.14,.47,.60],np.float32)*rm
  bm=draw([p.simplify(.001).exterior for v in st for p in (v.geoms if hasattr(v,'geoms') else [v]) if p.area>.002 and p.intersects(view)],line=6)[...,None]*.75; c=c*(1-bm)+np.array([1,.985,.94],np.float32)*bm
  # neighbours: faded paper; sea: teal with depth
  nb=np.array([.80,.80,.72],np.float32)*(.70+.32*np.clip(hs,.5,1.3)); dep=np.clip(-G(elev,3)/3200,0,1)[...,None]**.6
  sea=np.array([.20,.62,.68],np.float32)*(1-dep)+np.array([.035,.33,.42],np.float32)*dep; shelf=np.clip(G(LM,14)*2.2,0,1)[...,None]*.35; sea=sea*(1-shelf)+np.array([.47,.80,.80],np.float32)*shelf
  base=sea*(1-LM[...,None])+nb*LM[...,None]; I=IM[...,None]; base=base*(1-np.clip(G(IM,9)*1.6,0,1)[...,None]*.252); fin=(np.clip(base*(1-I)+c*I,0,1)*255+.5).astype(np.uint8)[MAR:-MAR,MAR:-MAR]
  return i,j,x0,y0,fin
if __name__=='__main__':
  os.makedirs(f'{out}/hd',exist_ok=True); one=[tuple(map(int,sys.argv[4].split(',')))] if '--one' in sys.argv else None
  J=one or [(i,j) for j in range(NY) for i in range(NX)]; full=None if one else np.zeros((H,W,3),np.uint8)
  with ProcessPoolExecutor(3,max_tasks_per_child=1) as ex:
    for i,j,x0,y0,a in ex.map(window,J):
      f=f'{out}/hd/{i}-{j}.webp'; Image.fromarray(a).save(f,quality=74,method=6); print(i,j,a.shape,os.path.getsize(f)//1024,'KB',flush=True)
      if full is not None: X,Y=max(0,x0),max(0,y0); full[Y:y0+a.shape[0],X:x0+a.shape[1]]=a[Y-y0:Y-y0+H-Y,X-x0:X-x0+W-X]
  if full is not None: Image.fromarray(full).resize((2816,round(2816*H/W)),Image.LANCZOS).save(f'{out}/relief.jpg',quality=88,optimize=True,progressive=True); print(H,os.path.getsize(f'{out}/relief.jpg')//1024,'KB')
