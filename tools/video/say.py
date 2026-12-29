# The three English voices of the films (see voices.json), spoken by the open models Svara and Veena (both Apache 2.0) on an ordinary computer.
#   python3 tools/video/say.py MODELS svara|veena OUT 4 < jobs.json      jobs: [{"name": "line1", "speaker": "English (Female)", "text": ["One sentence.", "The next."]}]
# Speakers: Svara "English (Female)"; Veena "kavya" or "maitri". Write numbers as words. The result is OUT/<name>.wav, 24 kHz.
# MODELS is a folder outside the project with these files from huggingface.co (5 GB):
#   svara.gguf               mradermacher/svara-tts-v1-GGUF   svara-tts-v1.Q5_K_M.gguf
#   veena.gguf               Mungert/Veena-GGUF               Veena-q5_k_m.gguf
#   snac/config.json, snac/pytorch_model.bin                  hubertsiuzdak/snac_24khz
# Needs: pip install llama-cpp-python torch snac soundfile numpy
import sys,json,time,os,numpy as np,torch,soundfile as sf
from llama_cpp import Llama
if not hasattr(torch.jit,"script"): torch.jit.script=lambda f: f
from snac import SNAC
H=sys.argv[1].rstrip('/')+'/'; kind,out,th=sys.argv[2],sys.argv[3],int(sys.argv[4]); os.makedirs(out,exist_ok=True)
torch.set_num_threads(th); L=Llama(H+kind+'.gguf',n_ctx=4096,n_threads=th,n_threads_batch=th,verbose=False,seed=7)
cfg=json.load(open(H+'snac/config.json')); S=SNAC(**cfg); S.load_state_dict(torch.load(H+'snac/pytorch_model.bin',map_location='cpu',weights_only=True)); S.eval()
def codes(t,temp,top,rep):
    if kind=='svara': p=[128259]+L.tokenize(t.encode(),add_bos=True,special=True)+[128009,128260]
    else: p=[128259]+L.tokenize(t.encode(),add_bos=False,special=True)+[128260,128261,128257]
    r=[]; ch=[]
    for k in L.generate(p,temp=temp,top_p=top,top_k=0,min_p=0,repeat_penalty=rep):
        if k in(128258,128262) or len(r)>2400: break
        if k>=128266: r.append(k-128266)
    return r
def wav(c):
    a,b,d=[],[],[]
    for i in range(len(c)//7):
        f=[c[7*i+j]-j*4096 for j in range(7)]
        if min(f)<0 or max(f)>4095: continue
        a.append(f[0]); b+=[f[1],f[4]]; d+=[f[2],f[3],f[5],f[6]]
    with torch.inference_mode(): return S.decode([torch.tensor(x)[None] for x in(a,b,d)]).squeeze().numpy()
for j in json.load(sys.stdin):
    t0=time.time(); W=[]
    for s in j['text']:
        L.reset(); c=codes((j['speaker']+': '+s) if kind=='svara' else f"<spk_{j['speaker']}> {s}",j.get('temp',.6 if kind=='svara' else .4),.9,j.get('rep',1.1 if kind=='svara' else 1.05))
        if len(c)<14: print('EMPTY',j['name']); continue
        W+=[wav(c),np.zeros(int(24000*.28),'f')]
    if not W: continue
    w=np.concatenate(W); sf.write(f"{out}/{j['name']}.wav",w,24000); d=len(w)/24000; print(j['name'],'%.1fs audio, %.1fx slower than real time'%(d,(time.time()-t0)/d),flush=True)
