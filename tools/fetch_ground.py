"""Brings the satellite pictures and heights that tools/bake_ground.py draws from, one file per degree square that touches India:
  s_<lon>_<lat>.npy  ESA WorldCover Sentinel-2 yearly composite 2021 (CC BY 4.0), red, green, blue and near infrared, 1500 px to a degree
  d_<lon>_<lat>.npy  Copernicus DEM GLO-90, heights in metres
Usage: fetch_ground.py <geo source dir> <output dir>     (needs rasterio; about 6 GB and a few minutes; squares that are there already are kept)"""
import os,sys,time,math
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='4',GDAL_HTTP_RETRY_DELAY='2',GDAL_CACHEMAX='256')
import rasterio,numpy as np,shapefile
from concurrent.futures import ThreadPoolExecutor
from shapely.geometry import shape,box
from shapely.ops import unary_union
GEO,O=sys.argv[1],sys.argv[2]+'/'
I=unary_union([shape(r.shape.__geo_interface__).buffer(0) for r in shapefile.Reader(GEO+'/Admin2.shp').shapeRecords()])
B=I.buffer(.12);D=I.buffer(.5)
C=[(x,y) for y in range(5,39) for x in range(66,99)]
J=[('s',x,y) for x,y in C if B.intersects(box(x,y,x+1,y+1))]+[('d',x,y) for x,y in C if D.intersects(box(x,y,x+1,y+1))]
print(sum(j[0]=='s' for j in J),'satellite',sum(j[0]=='d' for j in J),'height',flush=True);t0=time.time();miss=[]
def get(j):
    k,x,y=j;f=f'{O}{k}_{x}_{y}.npy'
    if os.path.exists(f): return 0
    u=(f'https://esa-worldcover-s2.s3.eu-central-1.amazonaws.com/rgbnir/2021/N{y:02d}/ESA_WorldCover_10m_2021_v200_N{y:02d}E{x:03d}_S2RGBNIR.tif' if k=='s' else f'https://copernicus-dem-90m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_30_N{y:02d}_00_E{x:03d}_00_DEM/Copernicus_DSM_COG_30_N{y:02d}_00_E{x:03d}_00_DEM.tif')
    for n in range(3):
        try:
            with rasterio.open(u) as d: a=d.read([1,2,3,4],out_shape=(4,1500,1500)) if k=='s' else d.read(1)
            a=np.clip(np.sqrt(a/10000.)*255/.9,0,255).round().astype('u1') if k=='s' else a.astype('f4')
            np.save(f+'.tmp.npy',a);os.rename(f+'.tmp.npy',f);return 1
        except Exception as e:
            er=str(e)
            if '404' in str(e) or 'not exist' in str(e) or 'No such' in str(e): break
            time.sleep(3)
    miss.append((j,er[:80]));return -1
with ThreadPoolExecutor(8) as ex:
    for n,r in enumerate(ex.map(get,J)):
        if n%40==0: print(n,len(J),'%d s'%(time.time()-t0),flush=True)
print('done %d s'%(time.time()-t0),'missing',len(miss),miss[:40])
