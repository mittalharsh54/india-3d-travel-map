#!/usr/bin/env python3
"""The photographs of the 3D view: js/journeys.js and assets/view/<place>/, from data/view_picks.json and Wikimedia Commons.

data/view_picks.json lists, place by place and in walking order, the photographs chosen for the viewpoints (each was looked at):
  { "taj": [ { "stop": 0, "file": "Title on Commons.jpg", "kind": "photo", "fov": 65, "focus": [x, y], "next": [x, y], "map": [x, y] }, ... ] }
  stop   which stop of the guide it shows (js/guides.js); a viewpoint the guide does not have carries "extra": a key of js/view_stops.js
  kind   photo, pano (a stitched panorama) or 360 (a capture that goes all the way round). An ordinary photograph is never called more.
  fov    how wide it is from side to side, in degrees (estimated for photographs, which rarely say)
  focus  the point that stands in the middle first; next: where the way goes on; both from the left and the top, 0 to 1
  quick  true: not a viewpoint of the walk but one of the quick panoramas (panoramas and 360 only); its files are q1, q2 ... and the strip sq.webp
  low    for a 360: how many degrees below the horizon the view may reach (e.g. where the photographer's own hand begins)
  map    where the viewpoint lies on the route sketch (not to scale)
For each photograph: <n>-l.webp (up to 2560 px wide, panoramas 3840), <n>-m.webp (1280 px, shown first), <n>-d.webp (how near each part
is, estimated by MiDaS 3.1, https://github.com/isl-org/MiDaS, MIT licence; 640 px, light = near) and one strip of small pictures, s.webp.

  WIKIMEDIA_CONTACT=<web or e-mail address> python3 tools/bake_view.py <cache folder> [place ...]
Wikimedia asks automated downloads to name a contact; it is read from the environment and written nowhere. Files already in the cache
folder are not asked for again. For the depth pictures the folder needs midas/src (the MiDaS repository) and midas/beit.pt (its
dpt_beit_large_512 weights), and python3 with torch, timm 0.6 and torchvision; run  python3 tools/bake_view.py <cache folder> --depth
first with that python. A photograph without one is shown flat."""
import html,io,json,os,re,sys,time
from PIL import Image,ImageOps
ROOT=os.path.dirname(os.path.dirname(os.path.abspath(__file__)));C=os.path.abspath(sys.argv[1]);Image.MAX_IMAGE_PIXELS=None
PICKS=json.load(open(ROOT+'/data/view_picks.json'));A=[a for a in sys.argv[2:] if not a.startswith('-')];IDS=[i for i in PICKS if not A or i in A]
key=lambda t:re.sub(r'\W+','_',t)[:140]
for d in('info','big','depth'):os.makedirs(f'{C}/{d}',exist_ok=True)
_s=None
def get(u,**p):
    global _s
    if not _s:
        import requests
        c=os.environ.get('WIKIMEDIA_CONTACT') or sys.exit('set WIKIMEDIA_CONTACT to a web or e-mail address');_s=requests.Session();_s.headers['User-Agent']=f'india-3d-travel-map/1.0 (open-data build script; {c})'
    for k in range(12):
        r=_s.get(u,params=p or None,timeout=120);time.sleep(.5)
        if r.status_code==200:return r
        if r.status_code in(400,404):return None
        time.sleep(min(90,float(r.headers.get('retry-after') or 5)+2+3*k))
    sys.exit('Wikimedia keeps saying wait: run it again later')
strip=lambda s:re.sub(r'\s+',' ',html.unescape(re.sub(r'<[^>]+>',' ',s or ''))).strip()
def info(T):
    need=[t for t in dict.fromkeys(T) if not os.path.exists(f'{C}/info/{key(t)}.json')]
    for i in range(0,len(need),40):
        j=get('https://commons.wikimedia.org/w/api.php',action='query',format='json',formatversion=2,titles='|'.join('File:'+t for t in need[i:i+40]),prop='imageinfo',iiprop='url|size|mime|extmetadata',iiurlwidth=500,iiextmetadatafilter='LicenseShortName|LicenseUrl|Artist|Credit|Attribution|ImageDescription|DateTimeOriginal').json()
        for p in j['query']['pages']:
            t=p['title'][5:];ii=(p.get('imageinfo') or [None])[0]
            if ii:json.dump(dict(title=t,w=ii['width'],h=ii['height'],mime=ii['mime'],bytes=ii['size'],url=ii['url'],thumb=ii.get('thumburl'),page=ii['descriptionurl'],**{k:strip(str(x.get('value'))) for k,x in ii.get('extmetadata',{}).items()}),open(f'{C}/info/{key(t)}.json','w'))
    return {t:json.load(open(f'{C}/info/{key(t)}.json')) for t in T}
def big(v):   # the largest standard copy Wikimedia keeps ready: 3840 or 1920 px
    f=f"{C}/big/{key(v['title'])}.jpg"
    if not os.path.exists(f):
        for w in(3840,1920,1280):
            if w<v['w'] and (r:=get(re.sub(r'/\d+px-',f'/{w}px-',v['thumb'].split('?')[0]).replace('upload.wikimedia.org','thumb.wikimedia.org'))):break
        else:sys.exit('no copy of '+v['title'])
        open(f+'.part','wb').write(r.content);os.replace(f+'.part',f)
    return f
def depth(F):
    sys.path.insert(0,C+'/midas/src');sys.path.append(C+'/midas/tv')
    import numpy as np,torch
    for n in('script','ignore','export','unused','script_method','interface'):   # newer versions of torch no longer have them
        if not hasattr(torch.jit,n):setattr(torch.jit,n,lambda f=None,*a,**k:f if callable(f) else (lambda g:g))
    if not hasattr(torch.jit,'is_scripting'):torch.jit.is_scripting=lambda:False
    from midas.dpt_depth import DPTDepthModel
    torch.set_num_threads(int(os.environ.get('NT','2')));m=DPTDepthModel(path=C+'/midas/beit.pt',backbone='beitl16_512',non_negative=True).eval()
    for f in F:
        o=f'{C}/depth/{os.path.basename(f)[:-4]}.png'
        if os.path.exists(o):continue
        im=ImageOps.exif_transpose(Image.open(f)).convert('RGB');s=512/min(im.size);w,h=[max(32,min(1024,round(x*s/32)*32)) for x in im.size];x=torch.from_numpy(np.asarray(im.resize((w,h),Image.LANCZOS)).astype('float32')/127.5-1).permute(2,0,1)[None]
        with torch.no_grad():d=m(x)[0].numpy()
        a,b=np.percentile(d,.3),np.percentile(d,99.7);Image.fromarray((np.clip((d-a)/max(b-a,1e-6),0,1)*255).astype('uint8')).save(o);print('depth',os.path.basename(f),flush=True)
def rows(i):   # the walk is numbered 1, 2 ..., the quick panoramas q1, q2 ...
    c={0:0,1:0};o=[]
    for v in PICKS[i]:q=bool(v.get('quick'));c[q]+=1;o.append(dict(v,_=key(v['file']),n=('q' if q else '')+str(c[q])))
    return o
if '--depth' in sys.argv:
    depth([p for i in IDS for v in rows(i) if v['kind']=='photo' and os.path.exists(p:=f"{C}/big/{v['_']}.jpg")]);sys.exit()
I=info([v['file'] for i in IDS for v in PICKS[i]])
for i in IDS:
    out=f'{ROOT}/assets/view/{i}';os.makedirs(out,exist_ok=True);strips={};keep=set()
    for v in rows(i):
        n=v['n'];f=big(I[v['file']]);im=ImageOps.exif_transpose(Image.open(f)).convert('RGB')
        if v.get('crop'):W,H=im.size;a,b,c,d=v['crop'];im=im.crop((round(a*W),round(b*H),round(c*W),round(d*H)))   # e.g. a border of the scan
        flat=v['kind']=='photo';h_=key(v['file']+str(v.get('crop') or ''));strips.setdefault('sq' if v.get('quick') else 's',[]).append(ImageOps.fit(im,(288,192),Image.LANCZOS,centering=tuple(v.get('focus',[.5,.5]))))
        for tag,w,q in(('l',2560 if flat else 3840,76),('m',1280 if flat else 1920,72)):
            keep.add(f'{n}-{tag}.webp');c=im if im.width<=w else im.resize((w,round(im.height*w/im.width)),Image.LANCZOS);c.save(f'{out}/{n}-{tag}.webp',quality=q,method=5)
        dp=f"{C}/depth/{v['_']}.png"
        if flat and os.path.exists(dp):
            d=Image.open(dp)
            if v.get('crop'):W,H=d.size;a,b,c,e=v['crop'];d=d.crop((round(a*W),round(b*H),round(c*W),round(e*H)))
            keep.add(f'{n}-d.webp');d.resize((640,round(640*d.height/d.width)),Image.LANCZOS).convert('L').save(f'{out}/{n}-d.webp',quality=88,method=5)
    for name,cells in strips.items():
        s=Image.new('RGB',(288*len(cells),192));[s.paste(c,(288*k,0)) for k,c in enumerate(cells)];s.save(f'{out}/{name}.webp',quality=74,method=5);keep.add(name+'.webp')
    for f in os.listdir(out):
        if f not in keep:os.remove(f'{out}/{f}')
    print(i,len(rows(i)),round(sum(os.path.getsize(f'{out}/{f}') for f in os.listdir(out))/1e6,1),'MB',flush=True)
J={}
for i in PICKS:
    if not os.path.exists(f'{ROOT}/assets/view/{i}/s.webp'):continue
    L=info([v['file'] for v in PICKS[i]]);V=[];Q=[]
    for v in rows(i):
        n=v['n'];m=L[v['file']];W,H=Image.open(f'{ROOT}/assets/view/{i}/{n}-m.webp').size;by=v.get('by') or re.sub(r'(?i)^(photograph(er)?( by)?|user):?\s+','',re.sub(r'\s*\(\s*talk[^)]*\)','',m.get('Artist',''))).strip()
        by=re.sub(r'(?i)^this (?:photo\w*|file|image) was taken by (.+?) and released.*',r'\1',by);by=re.sub(r'\s+\.$','',by);r=dict(s=v['stop']) if v.get('stop') is not None else dict(x=v['extra']);r.update(f=n if v.get('quick') else int(n),k=v['kind'],w=W,h=H,fov=v['fov'],at=v.get('focus',[.5,.5]),next=v.get('next') or v.get('focus',[.5,.5]),map=v.get('map'),by=by[:90],lic=m['LicenseShortName'],licUrl=m.get('LicenseUrl','').replace('http://','https://'),page=m['page'])
        if v.get('low'):r['low']=v['low']
        (Q if v.get('quick') else V).append(r)
        if not by and not m['LicenseShortName'].lower().startswith(('cc0','public')):print('NO AUTHOR',i,n,v['file'])
    J[i]=dict(views=V,**({'quick':Q} if Q else {}))
with open(ROOT+'/js/journeys.js','w') as f:
    f.write('// Generated by tools/bake_view.py from data/view_picks.json. Do not edit by hand.\n// The viewpoints of the 3D view, place by place in walking order. s: the stop of the guide it shows (js/guides.js); x: a text of js/view_stops.js; k: photo, pano or 360.\nexport const JOURNEYS = {\n'+',\n'.join(f'{k}: '+json.dumps(v,ensure_ascii=False,separators=(',',':')) for k,v in J.items())+'\n};\n')
open(ROOT+'/js/view_list.js','w').write('// Generated by tools/bake_view.py. Which places have a 3D view, and how many viewpoints each.\nexport const VIEWS = '+json.dumps({k:len(v['views']) for k,v in J.items()},separators=(',',':'))+';\n')
print(len(J),'places',sum(len(v['views']) for v in J.values()),'viewpoints')
