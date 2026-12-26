"""Bakes the ground pictures of the map from satellite imagery and terrain:
  assets/relief.jpg            all of India, 2816 px wide
  assets/hd/<col>-<row>.webp   3 x 4 pictures,    8192 px across all of them (loaded when the map is zoomed in a little)
  assets/hd2/<col>-<row>.webp  6 x 8 pictures,   16384 px, only those that touch India
  assets/hd3/<col>-<row>.avif  12 x 16 pictures, 32768 px (about 100 m to a pixel), only those that touch India
Usage: bake_ground.py <geo source dir> <satellite dir> <assets dir> <level 1|2|3> [--one column,row] [--out folder]
Sources: ESA WorldCover Sentinel-2 yearly composite 2021 (s_<lon>_<lat>.npy: red, green, blue, near infrared, 1500 px to a degree, stored as
square roots), Copernicus DEM GLO-90 (d_<lon>_<lat>.npy), Terrain Tiles on AWS at zoom 9 outside India (tiles9), Natural Earth, DataMeet states;
tools/fetch_ground.py brings the first two. The colours of the plains, forests, towns and rivers inside India are the satellite's own, moved a little
towards the map's palette; the hills are shaded from the terrain. Each picture reaches GUT pixels over its edges, so that neighbours
meet without a seam; js/map.js (HD) knows the same numbers."""
import sys,math,os,glob,json,numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image,ImageDraw
import shapefile
from shapely.geometry import shape,box
from shapely.ops import unary_union
from scipy.ndimage import gaussian_filter,map_coordinates,binary_opening
Image.MAX_IMAGE_PIXELS=None
src,sat,out=sys.argv[1:4]; LV=int(sys.argv[4])
L0,L1,B0,B1=67.0,98.4,5.9,37.9
my=lambda lat:np.arcsinh(np.tan(np.radians(lat)))
Y1,Y0=my(B1),my(B0); W=4096<<LV; H1=int(round(8192*(Y1-Y0)/math.radians(L1-L0))); H=H1<<(LV-1); K=W/2816
NX,NY=3<<(LV-1),4<<(LV-1); GUT=24; MAR={1:200,2:320,3:520}[LV]     # MAR: what is drawn round a window and thrown away, so that the blurs are right up to its edge
px=lambda lon,lat:((np.asarray(lon)-L0)/(L1-L0)*W,(Y1-my(np.asarray(lat)))/(Y1-Y0)*H)
sm=lambda x,a,b:(lambda u:u*u*(3-2*u))(np.clip((x-a)/(b-a),0,1))
H3=lambda h:np.array([int(h[i:i+2],16)/255 for i in (0,2,4)],np.float32)
def G(a,s):   # a blur of s pixels of the 2816-wide map; wide ones are made on a smaller copy
  s=s*K; f=int(min(8,max(1,s//3)))
  if f<2: return gaussian_filter(a,s)
  h,w=a.shape; p=np.pad(a,((0,-h%f),(0,-w%f)),mode='edge'); b=gaussian_filter(p.reshape(p.shape[0]//f,f,p.shape[1]//f,f).mean((1,3)),s/f)
  return map_coordinates(b,np.meshgrid((np.arange(h)+.5)/f-.5,(np.arange(w)+.5)/f-.5,indexing='ij'),order=1,mode='nearest').astype(np.float32)
def polys(p,**f): return [shape(r.__geo_interface__).buffer(0) for r in shapefile.Reader(p).shapes() if r.bbox[2]>62 and r.bbox[0]<103 and r.bbox[3]>1 and r.bbox[1]<43]
def grid(kind,lonv,latv,n,f,bands=0):   # one-degree squares put together and read at the window's pixels; f: how many of their pixels are averaged first
  a0,a1,b0,b1=int(lonv[0]-.02),int(lonv[-1]+.02),int(latv[-1]-.02),int(latv[0]+.02); m=n//f; mos=np.full(((b1-b0+1)*m,(a1-a0+1)*m)+((bands,) if bands else ()),np.nan,np.float32)
  for x in range(a0,a1+1):
    for y in range(b0,b1+1):
      p=f'{sat}/{kind}_{x}_{y}.npy'
      if not os.path.exists(p): continue
      t=np.load(p).astype(np.float32)
      if bands: z=t.max(0)==0; t=(t/255*.9)**2; t[:,z]=np.nan; t=t.transpose(1,2,0)
      if f>1: t=t.reshape(m,f,m,f,*t.shape[2:]).mean((1,3))
      j=(b1-y)*m; i=(x-a0)*m; mos[j:j+m,i:i+m]=t
  C=np.meshgrid((b1+1-latv)*m-.5,(lonv-a0)*m-.5,indexing='ij')
  if not bands: return map_coordinates(mos,C,order=1,mode='nearest')
  return np.stack([map_coordinates(mos[...,q],C,order=1,mode='nearest') for q in range(bands)],-1)
def window(a):
  i,j=a; r=lambda v:int(v+.5); x0=r(i*W/NX)-GUT; x1=r((i+1)*W/NX)+GUT; y0=r(j*H/NY)-GUT; y1=r((j+1)*H/NY)+GUT; X0,X1,Y_0,Y_1=x0-MAR,x1+MAR,y0-MAR,y1+MAR; w,h=X1-X0,Y_1-Y_0
  lonv=(np.arange(X0,X1)+.5)/W*(L1-L0)+L0; yv=Y1-(np.arange(Y_0,Y_1)+.5)/H*(Y1-Y0); latv=np.degrees(np.arctan(np.sinh(yv)))
  view=box(lonv[0]-.3,latv[-1]-.3,lonv[-1]+.3,latv[0]+.3)
  st=[shape(q.shape.__geo_interface__).buffer(0) for q in shapefile.Reader(f'{src}/Admin2.shp').shapeRecords()]; ind=unary_union(st).buffer(.004).buffer(-.004)
  if LV>1 and not ind.intersects(box(lonv[MAR],latv[-MAR],lonv[-MAR],latv[MAR])): return None
  gx,lat=np.meshgrid(lonv.astype(np.float32),latv.astype(np.float32))
  # height
  n=512; tx=(lonv+180)/360*n*256-.5; ty=(1-yv/math.pi)/2*n*256-.5; a0,a1=int(tx[0]//256),int(tx[-1]//256)+1; b0,b1=int(ty[0]//256),int(ty[-1]//256)+1; mos=np.zeros(((b1-b0+1)*256,(a1-a0+1)*256),np.float32)
  for x in range(a0,a1+1):
    for y in range(b0,b1+1):
      f=f'{src}/tiles9/{x}_{y}.png'
      if os.path.exists(f): t=np.asarray(Image.open(f).convert('RGB')).astype(np.float32); mos[(y-b0)*256:(y-b0+1)*256,(x-a0)*256:(x-a0+1)*256]=t[...,0]*256+t[...,1]+t[...,2]/256-32768
  elev=map_coordinates(mos,np.meshgrid(ty-b0*256,tx-a0*256,indexing='ij'),order=1,mode='nearest').astype(np.float32); del mos
  d=grid('d',lonv,latv,1200,{1:4,2:2,3:1}[LV]); ok=np.isfinite(d)&(elev>0); elev[ok]=d[ok]; del d,ok; e=np.maximum(elev,0)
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
  IM=draw([ind.intersection(view)]); LM=np.maximum(draw([g.intersection(view) for g in polys(f'{src}/land/ne_10m_land.shp')]),IM)
  # The two coastlines (Natural Earth, the states) differ by a kilometre or two. Narrow strips of land that belong to neither a neighbour nor a state are looked up in the satellite picture.
  f=4<<(LV-1); a=np.pad((LM>.5)&(IM<.5),((0,-h%f),(0,-w%f))); a=a.reshape(a.shape[0]//f,f,a.shape[1]//f,f).mean((1,3))>.5; b=np.pad(a,4,mode='edge'); b=binary_opening(b,iterations=3)[4:-4,4:-4]; b=gaussian_filter(np.kron(b,np.ones((f,f),np.float32))[:h,:w],f*.8)>.12
  strip=((LM>.5)&(IM<.5)&~b).astype(np.float32); strip=gaussian_filter(strip,.7)*(1-IM)
  def shade(z,k):
    dy,dx=np.gradient(z); dx=dx*k*K; dy=dy*k*K; return ((dx*.55+dy*.55+.63)/np.sqrt(dx*dx+dy*dy+1)).astype(np.float32)
  hs=.36*shade(gaussian_filter(e,.55),1/(330+110*(LV-1)))+.34*shade(G(e,.8),1/260)+.30*shade(G(e,5),1/90); hs=np.clip(hs/.63,.25,1.55)[...,None]
  # the map's own palette, from the land cover of Natural Earth
  im=Image.open(f'{src}/ne1/NE1_HR_LC_SR_W_DR.tif'); s=im.width/360; crop=(int((lonv[0]-1+180)*s),int((90-latv[0]-1)*s),int((lonv[-1]+1+180)*s),int((90-latv[-1]+1)*s)); lc=np.asarray(im.crop(crop).convert('L')).astype(np.float32)/255
  C=np.meshgrid((90-latv)*s-crop[1]-.5,(lonv+180)*s-crop[0]-.5,indexing='ij'); t=np.clip((G(map_coordinates(gaussian_filter(lc,1.2),C,order=1,mode='nearest').astype(np.float32),.8)-.42)/.44,0,1)[...,None]
  lon=gx; thar=1-sm(np.hypot((lon-71.2)*.95,(lat-26.6)*1.15),2.2,6.8); cold=np.maximum(sm(lat,32.4,33.6)*sm(lon,75.8,77.2),sm(G(e,1.5),3300,4300)); dec=(1-sm(np.hypot((lon-76.4)*1.3,(lat-17.2)*.72),1.6,4.6))*.55
  wet=np.clip(sm(lon,87.5,90)+(1-sm(np.abs(lon-(77.4-.33*(lat-8.2)-.35)),.5,1.6))*(lat<21),0,1); arid=np.clip(np.maximum(np.maximum(thar,dec),cold)-wet*.8,0,1)[...,None]; wet=wet[...,None]
  dark=H3('2c5a34')*(1-arid)+H3('7d6238')*arid; mid=H3('6d9348')*(1-arid)+H3('c79a55')*arid; hi=H3('a9bd66')*(1-arid)+H3('e8c98c')*arid; hi=hi*(1-wet*.35)+H3('5d9446')*wet*.35
  pal=np.where(t<.5,dark+(mid-dark)*t*2,mid+(hi-mid)*(t*2-1)).astype(np.float32); del dark,mid,hi,t,arid,wet,thar,cold,dec
  # the satellite: haze taken off, a gentle curve, livelier colours
  R=grid('s',lonv,latv,1500,{1:4,2:2,3:1}[LV],4); no=~np.isfinite(R).all(-1); R[no]=0; nir=R[...,3]; v=np.clip((R[...,:3]-np.array([.036,.050,.044],np.float32))/np.array([.215,.190,.185],np.float32),0,None); v=v/(1+.28*v)*1.22; v=np.clip(v,0,1)**.72
  L=(v*np.array([.3,.59,.11],np.float32)).sum(-1,keepdims=True); v=np.clip(L+(v-L)*1.75,0,1); ndv=(nir-R[...,0])/(nir+R[...,0]+1e-3); v=np.clip(v+np.clip(ndv-.25,0,.5)[...,None]*np.array([-.24,.07,-.12],np.float32),0,1)
  flat=np.clip(1-np.abs(shade(G(e,.8),1/90)/.63-1)*1.1,0,1)[...,None]   # on steep land the satellite's own shadows step back: the terrain's shading takes over
  SL=G(L[...,0],2.2)[...,None]; v=np.clip(v*(1-(1-flat)*.75*(1-np.clip(SL/(L+.04),.5,2.2))),0,1); snow=sm(R[...,:3].min(-1),.30,.52)[...,None]
  c=v*.70+pal*.30; c[no]=pal[no]; c=c*(1-snow)+np.array([.95,.965,.98],np.float32)*snow; c=np.clip(c*(.36+.70*hs),0,1)
  # water the satellite sees, blue as on a map; borders of the states as fine lines
  g=R[...,1]; wat=sm((g-nir)/(g+nir+1e-3),-.13,.08)*(R[...,0]<.2)*(1-sm(nir,.12,.17))*(1-snow[...,0]); dy,dx=np.gradient(G(e,.35)); wat*=1-sm(np.hypot(dx,dy)*K/1240,.07,.16); wat[no]=0;   # no water on slopes: what looks like it there is shadow
  wat=np.clip(wat*(1.35 if LV==1 else 1.15),0,1)
  if LV==1:   # from far away the great rivers need the map's own line
    by={}
    for q in shapefile.Reader(f'{src}/riv/ne_10m_rivers_lake_centerlines.shp',encoding='utf-8').iterShapeRecords():
      if not q.shape.points: continue
      z=shape(q.shape.__geo_interface__)
      if z.intersects(view): rk=q.record.as_dict().get('scalerank',9); by.setdefault(9 if rk<=4 else 6 if rk<=6 else 4,[]).append(z)
    for wd,q in by.items(): wat=np.maximum(wat,draw(q,line=wd)*.62)
  rm=wat[...,None]*.9; tide=(1-sm(e,2,7))[...,None]; c=c*(1-rm)+(np.array([.11,.42,.56],np.float32)*(1-tide)+np.array([.24,.62,.68],np.float32)*tide)*rm
  bm=draw([p.simplify(.0006).exterior for z in st for p in (z.geoms if hasattr(z,'geoms') else [z]) if p.area>.002 and p.intersects(view)],line={1:5,2:6,3:7}[LV]); bm=(bm*(1-sm(G(1-LM,.9)+G(strip,.9),.01,.12)))[...,None]*.8;   # not along the sea: there the shore itself is the line
  c=c*(1-bm)+np.array([1,.985,.94],np.float32)*bm
  # neighbours: faded paper; sea: teal with depth
  nb=np.array([.80,.80,.72],np.float32)*(.70+.32*np.clip(hs,.5,1.3)); dep=np.clip(-G(elev,3)/3200,0,1)[...,None]**.6
  sea=np.array([.20,.62,.68],np.float32)*(1-dep)+np.array([.035,.33,.42],np.float32)*dep; shelf=np.clip(G(LM,14)*2.2,0,1)[...,None]*.35; sea=sea*(1-shelf)+np.array([.47,.80,.80],np.float32)*shelf
  base=sea*(1-LM[...,None])+nb*LM[...,None]; I=np.maximum(IM,strip*(1-np.clip(wat*1.6,0,1))*~no)[...,None]; base=np.where((strip>.5)[...,None],sea,base); base=base*(1-np.clip(G(IM,9)*1.6,0,1)[...,None]*.252); fin=(np.clip(base*(1-I)+c*I,0,1)*255+.5).astype(np.uint8)[MAR:-MAR,MAR:-MAR]
  return x0,y0,fin
def job(a):
  r=window(a)
  if r is None: return a,None
  f=f'{out}/{FD}/{a[0]}-{a[1]}.{EX}'; Image.fromarray(r[2]).save(f,**({'quality':46,'speed':5} if LV==3 else {'quality':{1:70,2:60}[LV],'method':6})); return a,(os.path.getsize(f),r[0],r[1],r[2] if LV==1 else None)
EX='avif' if LV==3 else 'webp'   # half the size; a browser that cannot read it keeps the level below
FD=sys.argv[sys.argv.index('--out')+1] if '--out' in sys.argv else {1:'hd',2:'hd2',3:'hd3'}[LV]
if __name__=='__main__':
  os.makedirs(f'{out}/{FD}',exist_ok=True); one=[tuple(map(int,sys.argv[sys.argv.index('--one')+1].split(',')))] if '--one' in sys.argv else None
  J=one or [(i,j) for j in range(NY) for i in range(NX) if not ('--more' in sys.argv and os.path.exists(f'{out}/{FD}/{i}-{j}.{EX}'))]; full=np.zeros((H,W,3),np.uint8) if LV==1 and not one else None; tot=0
  with ProcessPoolExecutor(1 if one else 3,max_tasks_per_child=4) as ex:
    for a,q in ex.map(job,J):
      if not q: continue
      tot+=q[0]; print(*a,q[0]//1024,'KB',flush=True)
      if full is not None: x0,y0,p=q[1:]; X,Y=max(0,x0),max(0,y0); full[Y:y0+p.shape[0],X:x0+p.shape[1]]=p[Y-y0:Y-y0+H-Y,X-x0:X-x0+W-X]
  if full is not None: Image.fromarray(full).resize((2816,round(2816*H/W)),Image.LANCZOS).save(f'{out}/relief.jpg',quality=88,optimize=True,progressive=True); print(H,os.path.getsize(f'{out}/relief.jpg')//1024,'KB relief')
  print('done %.1f MB'%(tot/1e6))
