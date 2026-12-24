# 「Horse Rigged All Gaits」(fdoss001, BlendSwap 28627, CC0) をゲーム用の軽い形状に変換する。使い方: python3 export.py 元の.blend
import bpy,sys,base64,json,subprocess,os,numpy as np,mathutils
from mathutils.bvhtree import BVHTree
HERE=os.path.dirname(os.path.abspath(__file__));SRC=sys.argv[1]
try: bpy.ops.wm.open_mainfile(filepath=SRC,load_ui=False,use_scripts=False)
except RuntimeError: pass
D=bpy.data;S=.863;DX=-.30
L2=lambda p:np.stack([-p[:,1]*S+DX,p[:,2]*S,-p[:,0]*S],1)            # 馬体(未拡縮)→ゲーム座標 x前 y上 z右
W2=lambda p:np.stack([-(p[:,1]-2.763)+DX,p[:,2],-p[:,0]],1)          # 馬具(シーン座標)→ゲーム座標
RN=lambda n:np.stack([-n[:,1],n[:,2],-n[:,0]],1)
B=['body','pelvis','neckL','neckU','head','tail1','tail2']+[l+s for l in('FL','FR','HL','HR') for s in 'ABCD']+['earL','earR'];bi=B.index
def bonemap(n):
    n=n.replace('DEF-','');s='R' if '.R' in n else 'L'
    if n in('spine.001','spine.002') or n.startswith('pelvis'):return[(bi('pelvis'),1)]
    if n=='spine.003':return[(bi('pelvis'),.45),(0,.55)]
    if n.startswith('spine') or n=='chest' or n.startswith('breast'):return[(0,1)]
    if n=='neck.001':return[(0,.45),(2,.55)]
    if n=='neck.002':return[(2,1)]
    if n=='neck.003':return[(2,.4),(3,.6)]
    if n=='neck.004':return[(3,1)]
    if n.startswith('mane'):k=int(n[-1]);return[(4 if k in(1,6) else 3 if k in(2,3) else 2 if k==4 else 0,1)]
    if n.startswith('ear'):return[(bi('ear'+s),1)]
    if n=='tail.001':return[(1,.5),(5,.5)]
    if n in('tail.002','tail.003'):return[(5,1)]
    if n.startswith('tail'):return[(6,1)]
    if n.startswith('shoulder'):return[(0,.5),(bi('F'+s+'A'),.5)]
    for k,v in(('upper_arm','FA'),('forearm','FB'),('forefoot','FC'),('f_toe','FD'),('f_hoof','FD'),('thigh','HA'),('lower_leg','HB'),('hind_foot','HC'),('r_toe','HD'),('r_hoof','HD')):
        if n.startswith(k):return[(bi(v[0]+s+v[1]),1)]
    return[(4,1)]
NB=len(B)
def weights(o):
    m={g.index:bonemap(g.name) for g in o.vertex_groups if g.name.startswith('DEF-')};W=np.zeros((len(o.data.vertices),NB))
    for v in o.data.vertices:
        for g in v.groups:
            for b,k in m.get(g.group,[]):W[v.index,b]+=g.weight*k
    t=W.sum(1);W[t<1e-6,0]=1;return W/W.sum(1,keepdims=True)
def dump(me,mats=None):
    me.calc_loop_triangles();nl=len(me.loops);vi=np.empty(nl,int);me.loops.foreach_get('vertex_index',vi)
    uv=np.empty(nl*2);(me.uv_layers[0].data.foreach_get('uv',uv) if me.uv_layers else uv.fill(0));uv=uv.reshape(-1,2)
    cn=np.empty(nl*3);me.corner_normals.foreach_get('vector',cn);cn=cn.reshape(-1,3)
    T=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',T);T=T.reshape(-1,3);mi=np.empty(len(me.loop_triangles),int);me.loop_triangles.foreach_get('material_index',mi)
    if mats is not None:k=np.isin(mi,mats);T,mi=T[k],mi[k]
    return vi,uv,cn,T,mi
def clean(o,ratio=1,subset=None):   # シェイプキーと修飾を外した複製
    me=o.data.copy();n=D.objects.new('t',me);bpy.context.scene.collection.objects.link(n)
    if me.shape_keys:n.shape_key_clear()
    for g in o.vertex_groups:
        if g.name not in n.vertex_groups:n.vertex_groups.new(name=g.name)
    for p in me.polygons:p.use_smooth=True
    if ratio<1:
        m=n.modifiers.new('d','DECIMATE');m.ratio=ratio;dg=bpy.context.evaluated_depsgraph_get();q=D.meshes.new_from_object(n.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg);n.modifiers.clear();n.data=q
    return n
class Out:
    def __init__(s):s.v={};s.L=[[],[],[],[],[],[]];s.I=[]
    def add(s,pos,nor,uv,part,W,tri,key=None):
        b={}
        for t in tri:
            for k in t:
                k=int(k)
                if k not in b:
                    q=(tuple(np.round(pos[k],5)),tuple(np.round(uv[k],4)),tuple(np.round(nor[k],1)),part)
                    j=s.v.get(q)
                    if j is None:
                        j=s.v[q]=len(s.L[0]);s.L[0].append(pos[k]);s.L[1].append(nor[k]);s.L[2].append(uv[k]);s.L[3].append(part);s.L[4].append(W[k])
                    b[k]=j
                s.I.append(b[k])
horse=D.objects['horse']
print('body tris',sum(len(p.vertices)-2 for p in horse.data.polygons if p.material_index in(0,1,5)))
# 体の全体(基準)
hb=clean(horse);Wb=weights(hb);cob=np.array([v.co for v in hb.data.vertices]);Pb=L2(cob)
tr=[[*p.vertices] for p in hb.data.polygons if p.material_index in(0,1)]
bvh=BVHTree.FromPolygons([tuple(p) for p in Pb],tr)
SOL=[('saddle',.4,.5),('saddle.pad',1,1),('saddle.stirrup',1,1),('saddle.stirrup.strap',1,1),('bridle',1,1),('bit',1,.4),('bridle.body',1,.6)]
allp=[tuple(p) for p in Pb];allt=[list(t) for t in tr]
for n,_,_ in SOL:
    o=D.objects[n];M=np.array(o.matrix_world);c=np.array([v.co for v in o.data.vertices]);P=W2(c@M[:3,:3].T+M[:3,3]);k=len(allp);allp+=[tuple(p) for p in P];allt+=[[i+k for i in p.vertices] for p in o.data.polygons]
full=BVHTree.FromPolygons(allp,allt)
rng=np.random.default_rng(3);R=rng.normal(size=(56,3));R/=np.linalg.norm(R,axis=1,keepdims=True)
def ao(P,N):
    r=np.empty(len(P))
    for i,(p,n) in enumerate(zip(P,N)):
        o=mathutils.Vector(p+n*.006);a=w=0
        for d in R:
            c=d@n
            if c<0:d=-d;c=-c
            h=full.ray_cast(o,mathutils.Vector(d),.45);w+=c;a+=c*(1 if h[0] is None else min(1,h[3]/.45)**.7)
        r[i]=a/w
    return r
def build(lod):
    O=Out();q=clean(horse,1 if lod==0 else .30);me=q.data;W=weights(q);P=L2(np.array([v.co for v in me.vertices]))
    names=[m.name for m in me.materials];id_=lambda n:names.index(n)
    # 肢巻: 管の部分だけ少し太らせる
    vn=np.empty(len(me.vertices)*3);me.vertex_normals.foreach_get('vector',vn);vn=RN(vn.reshape(-1,3));y=P[:,1];fr=P[:,0]>0;hi=np.where(fr,.485,.535);ss=lambda a,b,x:np.clip((x-a)/(b-a),0,1)
    leg=W[:,[bi(l+s) for l in('FL','FR','HL','HR') for s in 'BCD']].sum(1)>.5
    P=P+vn*(.0075*ss(.195,.215,y)*ss(hi+.015,hi-.005,y)*leg)[:,None]
    for mat,part in(('horse.body.pattern',0),('horse_hooves',3),('horse_cornea',2)):
        vi,uv,cn,T,_=dump(me,[id_(mat)]);O.add(P[vi],RN(cn),uv,part,W[vi],T)
    # 馬具
    for n,r0,r1 in SOL:
        o=D.objects[n];M=o.matrix_world.copy();x=clean(o);x.data.transform(M);x.matrix_world=mathutils.Matrix()
        for m in o.modifiers:
            if m.type=='SOLIDIFY' and (lod==0 or n!='saddle.pad'):s=x.modifiers.new('s','SOLIDIFY');s.thickness=max(m.thickness,.006 if n in('bridle','bridle.body') else m.thickness);s.offset=m.offset
        r=[r0,r1*.35][lod]
        if r<1 and n in('saddle','bit') or lod and n!='saddle.pad':s=x.modifiers.new('d','DECIMATE');s.ratio=r
        dg=bpy.context.evaluated_depsgraph_get();me=D.meshes.new_from_object(x.evaluated_get(dg),depsgraph=dg);
        for p in me.polygons:p.use_smooth=True
        P=W2(np.array([v.co for v in me.vertices]))
        if n=='saddle.stirrup':sg=np.sign(P[:,2]);zc=abs(P[:,2]).min()/2+abs(P[:,2]).max()/2;P[:,2]=sg*(.345+(abs(P[:,2])-zc)*1.45);P[:,1]=.905+(P[:,1]-P[:,1].min())*1.12
        vi,uv,cn,T,mi=dump(me);N=RN(cn);Wt=np.zeros((len(P),NB))
        if n in('bridle','bit'):Wt[:,4]=1
        elif n=='bridle.body':
            for i,p in enumerate(P):
                f=bvh.find_nearest(mathutils.Vector(p));t=tr[f[2]];Wt[i]=Wb[t].mean(0)
        else:Wt[:,0]=1
        part={'saddle':1,'saddle.pad':4,'saddle.stirrup':5,'bit':5}.get(n,6)
        if n=='saddle':
            # 腹帯は布の色に
            low=P[vi[T]][:,:,1].max(1)<1.17;O.add(P[vi],N,uv,1,Wt[vi],T[~low]);O.add(P[vi],N,uv,8,Wt[vi],T[low])
        elif n=='saddle.pad':O.add(P[vi],N,np.stack([P[vi][:,0],P[vi][:,1]],1)*.4,4,Wt[vi],T)
        else:O.add(P[vi],N,uv,part,Wt[vi],T)
    # 編んで束ねた尾
    c=np.array([[.679,1.782],[.814,1.697],[.917,1.582],[.985,1.44],[1.02,1.29],[1.03,1.12]]);c=np.stack([-c[:,0]*S+DX,c[:,1]*S],1)
    nr,ns=(34,10) if lod==0 else (9,5);P=[];N=[];U=[];Wt=[];T=[]
    for i in range(nr+1):
        t=i/nr;k=t*(len(c)-1);j=min(int(k),len(c)-2);f=k-j;p=c[j]*(1-f)+c[j+1]*f;d=c[j+1]-c[j];d/=np.linalg.norm(d);e=np.array([-d[1],d[0]]);rad=(.034+.016*np.sin(np.pi*min(1,t*1.15))-.012*t)*(1 if i<nr else .15)*(.45+.55*min(1,t*5));br=.0045*abs(np.sin(t*np.pi*11))*(lod==0)
        w=np.zeros(NB);w[5]=1-max(0,min(1,(t-.35)*3));w[6]=1-w[5]
        for a in range(ns):
            h=2*np.pi*a/ns;R_=rad+br*np.cos(h*3+t*20);n=np.array([e[0]*np.cos(h),e[1]*np.cos(h),np.sin(h)]);P.append([p[0]+n[0]*R_,p[1]+n[1]*R_,n[2]*R_]);N.append(n);U.append([a/ns,t]);Wt.append(w)
    for i in range(nr):
        for a in range(ns):
            q0,q1=i*ns+a,i*ns+(a+1)%ns;T+=[[q0,q1,q0+ns],[q1,q1+ns,q0+ns]]
    P,N,T=np.array(P),np.array(N),np.array(T);nn=np.cross(P[T[0][1]]-P[T[0][0]],P[T[0][2]]-P[T[0][0]])
    if nn@N[T[0][0]]<0:T=T[:,::-1]
    O.add(P,N,np.array(U),7,np.array(Wt),T);return O
def mane():   # 短く刈ったたてがみ: 首の稜線に沿う細い帯
    O=Out();ys=np.linspace(-1.335,-.66,52);Z=[]
    for y in ys:
        h=bvh.ray_cast(mathutils.Vector((-y*S+DX,2.6,.0005)),mathutils.Vector((0,-1,0)));Z.append(h[0][1]/S if h[0] is not None else np.nan)
    Z=np.array(Z);ok=~np.isnan(Z);Z=np.interp(ys,ys[ok],Z[ok]);Z=np.convolve(np.pad(Z,3,'edge'),np.ones(7)/7,'valid');C=L2(np.stack([ys*0,ys,Z],1));d=np.gradient(C,axis=0);d/=np.linalg.norm(d,axis=1,keepdims=True);up=np.stack([d[:,1],-d[:,0],d[:,0]*0],1);up*=np.sign(up[:,1:2])
    s=np.r_[0,np.cumsum(np.linalg.norm(np.diff(C,axis=0),axis=1))];n=len(ys)
    for j,off in enumerate(np.linspace(-.017,.017,7)):
        P=[];N=[];U=[];W=[]
        for i in range(n):
            t=i/(n-1);h=(.034+.006*np.sin(i*1.7+j))*min(1,t*9+.35)*min(1,(1-t)*7+.25);f=bvh.ray_cast(mathutils.Vector(C[i]+up[i]*.12+np.array([0,0,off])),mathutils.Vector(-up[i]));b=np.array(f[0]) if f[0] is not None else C[i]+np.array([0,0,off]);w=Wb[tr[f[2] if f[2] is not None else bvh.find_nearest(mathutils.Vector(C[i]))[2]]].mean(0);w[bi('earL')]=w[bi('earR')]=0;w/=w.sum()
            for v,hh in((0,-.006),(1,h)):
                P.append(b+up[i]*hh+np.array([-d[i][0]*0,0,off*(.55*v)]));m=up[i]*.8+np.array([0,0,off*32]);N.append(m/np.linalg.norm(m));U.append([s[i]*7+j*.37,v]);W.append(w)
        T=[]
        for i in range(n-1):T+=[[i*2,i*2+2,i*2+1],[i*2+1,i*2+2,i*2+3]]
        O.add(np.array(P),np.array(N),np.array(U),9,np.array(W),T)
    return O
b64=lambda a:base64.b64encode(a.tobytes()).decode()
def pack(O,doao=True):
    P,N,U,pt,W=[np.array(x) for x in O.L[:5]];N=N/np.linalg.norm(N,axis=1,keepdims=True)
    A=ao(P,N) if doao else np.ones(len(P));o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True);q=np.round(w*255).astype(int);q[:,0]+=255-q.sum(1)
    print('verts',len(P),'tris',len(O.I)//3,'AO',A.min().round(2),A.mean().round(2));assert len(P)<65536
    return dict(nv=len(P),pos=b64(np.round(P*10000).astype('<i2')),nor=b64(np.round(N*127).astype('i1')),uv=b64(U.astype('<f4')) if not doao else b64(np.round(np.clip(U,-1,1)*32767).astype('<i2')),aux=b64(np.stack([np.round(A*255),pt],1).astype('u1')),si=b64(o.astype('u1')),sw=b64(q.astype('u1')),idx=b64(np.array(O.I).astype('<u2')))
out=[pack(build(0)),pack(build(1))];mn=pack(mane(),False)
open(HERE+'/../../src/horsedata.js','w').write('export const HB='+json.dumps(B)+';\nexport const MANE='+json.dumps(mn)+';\nexport default '+json.dumps(out)+';\n')
# ── 毛並み: 毛の流れをUV上に写して線積分畳み込み ──
me=hb.data;vi,uv,cn,T,mi=dump(me,[0]);N=RN(cn)
F=np.zeros((len(Pb),3));F+=Wb[:,[0,1]].sum(1)[:,None]*[-1,-.42,0];F+=Wb[:,[2]]*[-.8,-.62,0];F+=Wb[:,[3]]*[-.7,-.7,0];F+=Wb[:,[4]]*[.66,-.75,0];F+=(Wb[:,bi('earL')]+Wb[:,bi('earR')])[:,None]*[.1,1,0];F+=Wb[:,[5,6]].sum(1)[:,None]*[-.6,-.8,0]
for l in('FL','FR','HL','HR'):F+=Wb[:,[bi(l+'A')]]*[-.35,-1,0];F+=Wb[:,[bi(l+s) for s in 'BCD']].sum(1)[:,None]*[-.12,-1,0]
A3=np.linalg.norm(np.cross(Pb[vi[T[:,1]]]-Pb[vi[T[:,0]]],Pb[vi[T[:,2]]]-Pb[vi[T[:,0]]]),axis=1).sum()/2
u=uv[T];e1=u[:,1]-u[:,0];e2=u[:,2]-u[:,0];A2=abs(e1[:,0]*e2[:,1]-e1[:,1]*e2[:,0]).sum()/2;print('面積m2',A3,'uv',A2,'mm/texel@2048',1000*np.sqrt(A3/A2)/2048)
p=Pb[vi[T]];d1=p[:,1]-p[:,0];d2=p[:,2]-p[:,0]
rec=[]
for k in range(3):   # 各頂点の流れを、その三角形の (u,v) 方向へ直す
    f=F[vi[T[:,k]]];n=N[T[:,k]];f=f-n*(f*n).sum(1,keepdims=True);a,b,c=(d1*d1).sum(1),(d1*d2).sum(1),(d2*d2).sum(1);x,y=(f*d1).sum(1),(f*d2).sum(1);dt=a*c-b*b+1e-15;s=(c*x-b*y)/dt;t=(a*y-b*x)/dt;g=e1*s[:,None]+e2*t[:,None];g/=np.linalg.norm(g,axis=1,keepdims=True)+1e-9;rec.append(np.concatenate([u[:,k],g],1))
np.stack(rec,1).astype('<f4').tofile('/tmp/fur.bin')
subprocess.check_call(['gcc','-O3','-march=native','-ffast-math','-o','/tmp/lic',HERE+'/lic.c','-lm']);subprocess.check_call(['/tmp/lic','/tmp/fur.bin','/tmp/fur.pgm','2048'])
