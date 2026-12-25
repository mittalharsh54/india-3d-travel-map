# Reads the people and the movements out of the FBX files into plain arrays: python3 -I tools/read_people.py LIBRARY WORK
# LIBRARY holds one folder for each avatar (its .fbx and .tga files) and a folder 'movements' with the animation files
import bpy, numpy as np, sys, glob, os
LIB,D=sys.argv[1].rstrip('/')+'/',sys.argv[2].rstrip('/')+'/'
C=np.array([[1,0,0],[0,0,1],[0,-1,0]],float)   # z up, facing -y  ->  y up, facing +z
def load(f): bpy.ops.wm.read_factory_settings(use_empty=True); bpy.ops.import_scene.fbx(filepath=f); return next(o for o in bpy.data.objects if o.type=='ARMATURE')
def mats(A,rest):
    A_=np.array(A.matrix_world); return {b.name:A_@np.array((b.bone.matrix_local if rest else b.matrix)) for b in A.pose.bones}
def rot(m): r=m[:3,:3]; return r/np.linalg.norm(r,axis=0)
for f in sorted(glob.glob(LIB+'*/*.fbx')):
    n=os.path.basename(f)[:-4]; A=load(f); me=next(o for o in bpy.data.objects if o.type=='MESH'); names=[b.name for b in A.data.bones]; R=mats(A,True); P=mats(A,False)
    m=me.data; m.calc_loop_triangles(); V=np.array([v.co for v in m.vertices]); W=np.array(me.matrix_world); V=V@W[:3,:3].T+W[:3,3]
    w=np.zeros((len(V),len(names)),'f4'); gi={g.index:names.index(g.name) for g in me.vertex_groups if g.name in names}
    for v in m.vertices:
        for g in v.groups:
            if g.group in gi: w[v.index,gi[g.group]]=g.weight
    F=np.array([t.vertices for t in m.loop_triangles]); L=np.array([t.loops for t in m.loop_triangles]); mi=np.array([t.material_index for t in m.loop_triangles]); uv=np.array([u.uv for u in m.uv_layers[0].data]); 
    kind=['opacity' if 'opacity' in x.name.lower() else 'head' if 'head' in x.name.lower() else 'body' for x in m.materials]
    drift=max(np.abs(R[b]-P[b]).max() for b in names)
    np.savez(D+n+'.npz',v=V@C.T,f=F,uv=uv[L],mat=np.array([['body','head','opacity'].index(kind[i]) for i in mi]),w=w,names=names,R=np.array([C@rot(R[b]) for b in names]),J=np.array([C@R[b][:3,3] for b in names])); print(n,len(V),len(F),kind,'H %.3f'%((V@C.T)[:,1].max()),'drift %.4f'%drift,'wsum',w.sum(1).min().round(2))
for f in sorted(glob.glob(LIB+'movements/*.fbx')):
    n=os.path.basename(f)[:-4]; A=load(f); a=next(x for x in bpy.data.actions if x.name.startswith('Bip01|')); A.animation_data.action=a; f0,f1=[int(x) for x in a.frame_range]; names=[b.name for b in A.data.bones if 'Nub' not in b.name]; N=min(200,f1-f0+1); T=np.linspace(f0,f1,N); R=[];J=[]
    for t in T:
        bpy.context.scene.frame_set(int(t),subframe=float(t-int(t))); M=mats(A,False); R.append([C@rot(M[b]) for b in names]); J.append([C@M[b][:3,3] for b in names])
    R=np.array(R);J=np.array(J); np.savez(D+n+'.npz',names=names,R=R,J=J,secs=(f1-f0)/30); q=J[:,0]; print(n,f0,f1,'secs %.2f'%((f1-f0)/30),'pelvis start',q[0].round(3),'end',q[-1].round(3),'loop err %.3f'%np.abs(R[0]-R[-1]).max())
