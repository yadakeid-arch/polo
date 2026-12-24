# Microsoft Rocketbox の人物(MIT)を、ポロ騎手のゲーム用形状に変換する。使い方: python3 export.py Microsoft-Rocketboxのフォルダ
import bpy,sys,os,glob,json,base64,numpy as np,mathutils
from mathutils.bvhtree import BVHTree
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__));SRC=sys.argv[1]
BODY='Police_Male_05';HEADS=['Sports_Male_04','Male_Adult_08','Male_Adult_12','Male_Adult_16','Business_Male_02']
SC=.97;HIP=np.array([-.085,1.615,0.]);V=lambda *a:np.array(a,float);nz=lambda v:v/np.linalg.norm(v)
G=lambda p:np.stack([-p[...,1],p[...,2],-p[...,0]],-1)
ddir=lambda n:glob.glob(f'{SRC}/Assets/Avatars/*/{n}')[0]
RB=['pelvis','torso','head','uaL','faL','fwL','haL','uaR','faR','fwR','haR','thL','shL','thR','shR'];bi=RB.index;NB=len(RB)
def load(n,ratio=1):
    bpy.ops.wm.read_factory_settings(use_empty=True);bpy.ops.import_scene.fbx(filepath=f'{ddir(n)}/Export/{n}.fbx')
    o=[x for x in bpy.data.objects if x.type=='MESH'][0];arm=[x for x in bpy.data.objects if x.type=='ARMATURE'][0]
    J={b.name.replace('Bip01 ',''):G(np.array(arm.matrix_world@b.head_local)) for b in arm.data.bones}
    gn=[g.name.replace('Bip01 ','') for g in o.vertex_groups]
    for m in list(o.modifiers):o.modifiers.remove(m)
    M=np.array(o.matrix_world)
    if ratio<1:
        d=o.modifiers.new('d','DECIMATE');d.ratio=ratio;dg=bpy.context.evaluated_depsgraph_get();me=bpy.data.meshes.new_from_object(o.evaluated_get(dg),preserve_all_data_layers=True,depsgraph=dg)
    else:me=o.data
    me.calc_loop_triangles();nl=len(me.loops);vi=np.empty(nl,int);me.loops.foreach_get('vertex_index',vi);uv=np.empty(nl*2);me.uv_layers[0].data.foreach_get('uv',uv);cn=np.empty(nl*3);me.corner_normals.foreach_get('vector',cn)
    T=np.empty(len(me.loop_triangles)*3,int);me.loop_triangles.foreach_get('loops',T);mi=np.empty(len(me.loop_triangles),int);me.loop_triangles.foreach_get('material_index',mi)
    P=np.array([v.co for v in me.vertices]);P=G(P@M[:3,:3].T+M[:3,3]);R=M[:3,:3]/np.linalg.norm(M[:3,0]);N=G(cn.reshape(-1,3)@R.T)
    W=[{gn[g.group]:g.weight for g in v.groups if g.weight>1e-3} for v in me.vertices]
    k=SC;off=HIP-V(0,J['Pelvis'][1]*k,0)
    if n!=BODY:off=off+(J0['Neck']-J['Neck'])*k
    if n==BODY and ratio==1:globals()['J0']=dict(J)
    return dict(P=P*k+off,N=N,uv=uv.reshape(-1,2),vi=vi,T=T.reshape(-1,3),mi=mi,W=W,J={a:b*k+off for a,b in J.items()},mats=[m.name for m in me.materials])
# ── 騎乗姿勢 ──
def frame(a,b):a=nz(a);b=nz(b-a*(a@b));return np.stack([a,b,np.cross(a,b)],1)
def rot(ax,t):return np.array(mathutils.Matrix.Rotation(t,3,mathutils.Vector(ax)))
def posebones(J):
    X={};I=np.eye(3);C={}   # 骨 -> (R, 旧支点, 新支点)
    for s,z in(('L',-1),('R',1)):
        h,k,a=J[s+' Thigh'],J[s+' Calf'],J[s+' Foot'];l1,l2=np.linalg.norm(k-h),np.linalg.norm(a-k)
        t=nz(V(.62,-.50,.61*z));c=nz(V(-.17,-.98,.05*z));lat=nz(np.cross(t,c));lat*=np.sign(lat[2]);k1=h+t*l1;a1=k1+c*l2
        X[s+' Thigh']=(frame(t,np.cross(lat,t))@frame(k-h,V(1,0,0)).T,h,h);X[s+' Calf']=(frame(c,V(1,0,.40*z))@frame(a-k,V(1,0,0)).T,k,k1)
        X[s+' Foot']=X[s+' Toe0']=(rot([0,1,0],-.36*z)@rot([0,0,1],.10),a,a1);C['knee'+s],C['ankle'+s],C['hip'+s]=k1,a1,h
        S,E,Wr=J[s+' UpperArm'],J[s+' Forearm'],J[s+' Hand'];l1,l2=np.linalg.norm(E-S),np.linalg.norm(Wr-E)
        u=nz(V(.05,-.96,.25*z));f=nz(V(.92,-.33,-.12*z));E1=S+u*l1;W1=E1+f*l2;n0=np.cross(E-S,Wr-E);n1=np.cross(u,f)
        X[s+' UpperArm']=(frame(u,n1)@frame(E-S,n0).T,S,S)
        # 手: 指の向きd, 親指側a, 手のひら側p
        F=lambda i,j='':J[f'{s} Finger{i}{j}'];d=nz(F(2)-Wr);a=F(1)-F(4);a=nz(a-d*(a@d));p=np.cross(d,a);p*=np.sign(p@(F(0,2)-Wr-0));
        X[s+' _']=None;X.pop(s+' _')
        # 握ったときの手の向き: 指は前、親指は上、手のひらは内側
        d1=nz(V(.95,-.20,-.10*z));a1_=nz(V(.18,1,0)-d1*(V(.18,1,0)@d1));p1=np.cross(d1,a1_)*np.sign(np.cross(d,a)@p);RH=np.stack([d1,a1_,p1],1)@np.stack([d,a,p],1).T
        thumb0=np.cross(E-S,Wr-E);X[s+' Forearm']=(frame(f,a1_)@frame(Wr-E,a).T,E,E1);X[s+' Hand']=(RH,Wr,W1)
        if (np.cross(d1,p1)@a1_)*(np.cross(d,p)@a)<0:print('手の向き 注意',s)
        hinge=np.cross(d,p)                              # 指を手のひら側へ曲げる軸
        for i,ang in((1,(58,84,56)),(2,(64,88,58)),(3,(68,88,58)),(4,(72,84,56))):
            R=RH;q=RH@(F(i)-Wr)+W1
            for j,(nm,nx) in enumerate((('','1'),('1','2'),('2',None))):
                R=R@rot(hinge,np.radians(ang[j]));X[f'{s} Finger{i}{nm}']=(R,F(i,nm),q)
                if nx:q=R@(F(i,nx)-F(i,nm))+q
        td=nz(F(0,'1')-F(0));opp=np.cross(td,p);R=RH@rot(d,(np.radians(26)*np.sign(np.cross(d,a)@p)))@rot(nz(opp),np.radians(16));q=RH@(F(0)-Wr)+W1
        X[f'{s} Finger0']=(R,F(0),q);q=R@(F(0,'1')-F(0))+q;ax2=nz(np.cross(td,nz(p*.8-a*.6)));R=R@rot(ax2,np.radians(30));X[f'{s} Finger01']=(R,F(0,'1'),q);q=R@(F(0,'2')-F(0,'1'))+q;R=R@rot(ax2,np.radians(34));X[f'{s} Finger02']=(R,F(0,'2'),q)
        # 握りの中心と軸
        kn=np.mean([X[f'{s} Finger{i}'][2] for i in(1,2,3,4)],0);C['grip'+s]=np.mean([X[f'{s} Finger{i}{j}'][2] for i in(1,2,3,4) for j in('','1','2')],0)*.78+(kn-d1*.022+p1*.010)*.22;C['axis'+s]=nz(a1_*np.cos(.20)+d1*np.sin(.20));C['sh'+s],C['el'+s],C['wr'+s]=S,E1,W1
    return X,C
def deform(m,X):
    P,W=m['P'],m['W'];Q=np.zeros_like(P);RR=np.zeros((len(P),3,3));I=np.eye(3)
    for i,w in enumerate(W):
        t=sum(w.values()) or 1
        for b,k in w.items():
            x=X.get(b);R,a,c=x if x is not None else(I,P[i]*0,P[i]*0);Q[i]+=k/t*(R@(P[i]-a)+c);RR[i]+=k/t*R
    N=np.einsum('nij,nj->ni',RR[m['vi']],m['N']);return Q,N/np.maximum(np.linalg.norm(N,axis=1,keepdims=True),1e-9)
def small(m,Q,C):     # ゲーム側の15本の骨へ割り当て
    O=np.zeros((len(Q),NB));ss=lambda a,b,x:(lambda t:t*t*(3-2*t))(np.clip((x-a)/(b-a),0,1))
    for i,w in enumerate(m['W']):
        for b,k in w.items():
            s=b[0]
            if b=='Pelvis':O[i,0]+=k
            elif b=='Spine':O[i,0]+=k*.45;O[i,1]+=k*.55
            elif b in('Spine1','Spine2'):O[i,1]+=k
            elif b=='Neck':O[i,1]+=k*.5;O[i,2]+=k*.5
            elif b[1:]==' Clavicle':O[i,1]+=k*.85;O[i,bi('ua'+s)]+=k*.15
            elif b[1:]==' UpperArm':O[i,bi('ua'+s)]+=k
            elif b[1:]==' Forearm':
                e,r=C['el'+s],C['wr'+s];t=ss(.05,.95,((Q[i]-e)@(r-e))/((r-e)@(r-e)));O[i,bi('fw'+s)]+=k*t;O[i,bi('fa'+s)]+=k*(1-t)
            elif b[1:]==' Hand' or 'Finger' in b:O[i,bi('ha'+s)]+=k
            elif b[1:]==' Thigh':O[i,bi('th'+s)]+=k
            elif b[1:] in(' Calf',' Foot',' Toe0'):O[i,bi('sh'+s)]+=k
            else:O[i,2]+=k
    return O/O.sum(1,keepdims=True)
b64=lambda a:base64.b64encode(a.tobytes()).decode()
class Out:
    def __init__(s):s.v={};s.L=[[],[],[],[],[],[]];s.I=[]
    def add(s,P,N,uv,part,W,T,ao=None):
        for t in T:
            for k in t:
                q=(tuple(np.round(P[k],5)),tuple(np.round(uv[k],4)),tuple(np.round(N[k],1)),part);j=s.v.get(q)
                if j is None:
                    j=s.v[q]=len(s.L[0])
                    for l,x in zip(s.L,(P[k],N[k],uv[k],part,W[k],1 if ao is None else ao[k])):l.append(x)
                s.I.append(j)
    def pack(s):
        P,N,U,pt,W,A=[np.array(x) for x in s.L];l=np.linalg.norm(N,axis=1,keepdims=True);N=np.where(l>1e-6,N/np.maximum(l,1e-6),[0,1,0]);o=np.argsort(-W,1)[:,:4];w=np.take_along_axis(W,o,1);w/=w.sum(1,keepdims=True);q=np.round(w*255).astype(int);q[:,0]+=255-q.sum(1);print('  verts',len(P),'tris',len(s.I)//3)
        return dict(nv=len(P),pos=b64(np.round(P*10000).astype('<i2')),nor=b64(np.round(N*127).astype('i1')),uv=b64(np.round(np.clip(U,0,1)*65535).astype('<u2')),aux=b64(np.stack([np.round(A*255),pt],1).astype('u1')),si=b64(o.astype('u1')),sw=b64(q.astype('u1')),idx=b64(np.array(s.I).astype('<u2')))
rng=np.random.default_rng(3);RAY=rng.normal(size=(40,3));RAY/=np.linalg.norm(RAY,axis=1,keepdims=True)
def aoOf(P,N,vi,bvh):
    n=np.zeros_like(P);np.add.at(n,vi,N);n/=np.linalg.norm(n,axis=1,keepdims=True)+1e-9;r=np.empty(len(P))
    for i in range(len(P)):
        o=mathutils.Vector(P[i]+n[i]*.004);a=w=0
        for d in RAY:
            c=d@n[i]
            if c<0:d,c=-d,-c
            h=bvh.ray_cast(o,mathutils.Vector(d),.22);w+=c;a+=c*(1 if h[0] is None else min(1,h[3]/.22)**.6)
        r[i]=a/w if w>0 else 1
    return np.nan_to_num(r,nan=1)[vi]
def body(ratio):
    m=load(BODY,ratio);X,C=posebones(m['J']);P0=m['P'].copy()
    # 脚を細身のズボンと長靴の太さに（立ち姿のまま）
    for s in'LR':
        h,k,a=m['J'][s+' Thigh'],m['J'][s+' Calf'],m['J'][s+' Foot']
        for i,w in enumerate(m['W']):
            c=w.get(s+' Calf',0)+w.get(s+' Foot',0)+w.get(s+' Toe0',0);th=w.get(s+' Thigh',0);p=m['P'][i];y=p[1]
            if c+th<.4:continue
            if y<k[1]+.02:
                t=np.clip((k[1]-y)/(k[1]-a[1]),0,1);q=k+(a-k)*t
                if y<a[1]+.02:continue
                prof=np.interp(t,[0,.12,.32,.62,.86,1],[.066,.062,.064,.052,.044,.043])*SC;d=p-q;d[1]=0;r=np.linalg.norm(d)
                if r>1e-4:d2=d/r*(prof*(1+.10*(d[0]/r<-.2)*(t<.6))*.85+min(r,prof*1.35)*.15);m['P'][i]=np.array([q[0]+d2[0],y,q[2]+d2[2]])
            else:
                t=np.clip((h[1]-y)/(h[1]-k[1]),0,1);q=h+(k-h)*t;f=1-.13*np.clip((t-.25)/.5,0,1);m['P'][i]=np.array([q[0]+(p[0]-q[0])*f,y,q[2]+(p[2]-q[2])*f])
    Q,N=deform(m,X);W=small(m,Q,C);vi,uv,T=m['vi'],m['uv'],m['T'][m['mi']==0]
    cc=uv[T].mean(1);ep0=(cc[:,1]>.42)&(cc[:,1]<.55)&(((cc[:,0]<.352)&(cc[:,0]>.32))|((cc[:,0]>.648)&(cc[:,0]<.68)))
    bv=BVHTree.FromPolygons([tuple(p) for p in Q],[list(map(int,vi[t])) for t in T[~ep0]]);A=aoOf(Q,N,vi,bv)
    hw=W[:,[bi(x) for x in('uaL','faL','fwL','haL','uaR','faR','fwR','haR')]].sum(1)[vi];A=A+(1-A)*np.clip(hw,0,1)*.6
    c=uv[T].mean(1);u,v=c[:,0],c[:,1];w3=W[vi[T]].mean(1);arm=w3[:,[bi(x) for x in('uaL','faL','fwL','haL','uaR','faR','fwR','haR')]].sum(1);leg=w3[:,[11,12,13,14]].sum(1);feet=np.array([sum(sum(m['W'][q].get(s+b,0) for s in'LR' for b in(' Foot',' Toe0')) for q in vi[t])/3 for t in T])
    img=np.asarray(Image.open(glob.glob(ddir(BODY)+'/Textures/*body_color.tga')[0]).convert('RGB').resize((1024,1024),Image.BOX)).astype(float);px=img[np.clip(((1-v)*1024).astype(int),0,1023),np.clip((u*1024).astype(int),0,1023)];sat=px.max(1)-px.min(1);lum=px.mean(1)
    P=Q[vi];part=np.full(len(T),1)
    side=(u<.32)|(u>.68);sk=side&(v<.385);part[sk]=3;part[side&(v>=.385)&(v<.60)]=2;part[(side|(v>.975))&(v>=.60)]=4
    ep=(~side)&(v>.42)&(v<.55)&((u<.352)|(u>.648))
    low=P[T].mean(1)[:,1];shoe=(~side)&(v<.20)&(low<1.3);part[shoe]=7;part[(v>.972)]=5;part[(leg>.5)&(part==3)]=7;part[feet>.6]=7
    print('  肩章',ep.sum(),{int(k):int((part==k).sum()) for k in np.unique(part)})
    O=Out()
    for k in np.unique(part):
        if k!=99:O.add(P,N,uv,int(k),W[vi],T[part==k],A)
    # 膝当て: 膝の前に丸い革の板をかぶせる
    for s in'LR':
        z=-1 if s=='L' else 1;kn,an,hp=C['knee'+s],C['ankle'+s],C['hip'+s];c1=nz(an-kn);t1=nz(kn-hp);fr0=nz(t1-c1);lat=nz(np.cross(c1,fr0));n=18 if ratio==1 else 8;gp=np.zeros((n+1,n+1,3));legb=BVHTree.FromPolygons([tuple(p) for p in Q],[list(map(int,vi[t])) for t in T[np.isin(part,(4,7))]])
        for i in range(n+1):
            for j in range(n+1):
                a_,b_=i/n*2-1,j/n*2-1;x=a_*np.sqrt(1-b_*b_/2);y=b_*np.sqrt(1-a_*a_/2);rr=min(1,np.hypot(x,y));L=(.115 if y>0 else .080)*y;k=np.clip(L/.10+.5,0,1);ax=nz(t1*(1-k)+c1*k);o=kn+(c1*L if L>0 else t1*L);f=nz(fr0-ax*(fr0@ax));l=nz(np.cross(ax,f));th=x*1.35;d=f*np.cos(th)+l*np.sin(th);h=legb.ray_cast(mathutils.Vector(o+d*.2),mathutils.Vector(-d),.2);R=.2-h[3] if h[0] is not None else .06;gp[i,j]=o+d*(max(R,.045)+.004+.012*(1-rr**4))
        for _ in range(2):gp[1:-1,1:-1]=(gp[1:-1,1:-1]*2+gp[:-2,1:-1]+gp[2:,1:-1]+gp[1:-1,:-2]+gp[1:-1,2:])/6
        nn=np.cross(np.gradient(gp,axis=0),np.gradient(gp,axis=1));nn/=np.linalg.norm(nn,axis=2,keepdims=True)+1e-9;sg=np.sign((nn[n//2,n//2])@fr0);nn*=sg;id_=lambda i,j:i*(n+1)+j;t=[]
        for i in range(n):
            for j in range(n):q=[id_(i,j),id_(i+1,j),id_(i+1,j+1),id_(i,j+1)];q=q if sg>0 else q[::-1];t+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]]
        w=np.zeros(((n+1)**2,NB));w[:,bi('sh'+s)]=1;O.add(gp.reshape(-1,3),nn.reshape(-1,3),np.array([[i/n,j/n] for i in range(n+1) for j in range(n+1)]),6,w,np.array(t))
    return O.pack(),C,m,bv
EL=None
def head(n,ratio):
    global EL
    m=load(n,ratio);hi=[i for i,x in enumerate(m['mats']) if x.split('.')[0].endswith('_head')][0];T=m['T'][m['mi']==hi];vi=m['vi'];P=m['P'].copy();N=m['N']
    used=np.unique(vi[T]);e=(m['J']['REye']+m['J']['LEye'])/2;Z=P[used]
    if EL is None:
        up=Z[Z[:,1]>e[1]+.045];cx=(up[:,0].max()+up[:,0].min())/2;EL=dict(c=V(cx,e[1]+.022,0),r=V((up[:,0].max()-up[:,0].min())/2+.017,up[:,1].max()-e[1]-.022+.016,abs(up[:,2]).max()+.017),e=e.copy());print('  兜',EL)
    c,r=EL['c'],EL['r'];rim=lambda x:EL['e'][1]+.052+np.clip((x-c[0])/r[0],-1,1)*.018-np.clip(-(x-c[0])/r[0]-.15,0,1)*.045
    for i in used:
        if P[i,1]>rim(P[i,0])-.004:
            q=(P[i]-c)/r;d=np.linalg.norm(q)
            if d>.93:P[i]=c+q/d*.93*r
    W=small(m,P,dict(elL=V(0,0,0),wrL=V(1,0,0),elR=V(0,0,0),wrR=V(1,0,0)));O=Out();bv=BVHTree.FromPolygons([tuple(p) for p in P],[list(map(int,vi[t])) for t in T])
    A=aoOf(P,N,vi,bv);A=1-(1-A)*.75;O.add(P[vi],N,m['uv'],0,W[vi],T,A)
    wh=np.zeros(NB);wh[2]=1
    def grid(F,nu,nv,part,wrap,flip=False):
        U=np.array([[F(i/nu,j/nv) for j in range(nv+1)] for i in range(nu+1)]);du=np.gradient(U,axis=0)
        if wrap:du[0]=du[-1]=(U[1]-U[-2])
        n_=np.cross(du,np.gradient(U,axis=1));n_*=-1 if flip else 1;n_/=np.linalg.norm(n_,axis=2,keepdims=True)+1e-12;i=lambda a,b:a*(nv+1)+b;t=[]
        for a in range(nu):
            for b in range(nv):q=[i(a,b),i(a+1,b),i(a+1,b+1),i(a,b+1)];t+=[[q[0],q[1],q[2]],[q[0],q[2],q[3]]] if not flip else [[q[0],q[2],q[1]],[q[0],q[3],q[2]]]
        p=U.reshape(-1,3);nn=n_.reshape(-1,3);bad=np.linalg.norm(nn,axis=1)<.5;nn[bad]=[0,1,0];uv=np.array([[a/nu,b/nv] for a in range(nu+1) for b in range(nv+1)]);O.add(p,nn,uv,part,np.tile(wh,(len(p),1)),np.array(t))
    hq=ratio==1;nu,nv=(48,18) if hq else (20,7)
    def shell(u,v):
        th=u*2*np.pi;lo,hi_=0,2.2
        for _ in range(24):
            md=(lo+hi_)/2;p=c+r*V(np.sin(md)*np.cos(th),np.cos(md),np.sin(md)*np.sin(th));lo,hi_=(md,hi_) if p[1]>rim(p[0]) else(lo,md)
        ph=lo*max(1e-3,min(1,v/.93));p=c+r*V(np.sin(ph)*np.cos(th),np.cos(ph),np.sin(ph)*np.sin(th))
        if v>.93:p=c+(p-c)*V(1-.075*(v-.93)/.07,1,1-.075*(v-.93)/.07)+V(0,-.004,0)
        return p
    grid(shell,nu,nv,8,True,False)
    def peak(side):
        def f(u,v):
            th=(u-.5)*2*1.15;p=shell(((th/(2*np.pi))%1),.90);L=.066*np.cos(th*1.30)**.8 if abs(th*1.3)<np.pi/2 else 0;d=nz(V(1,0,.25*np.sin(th)));q=p+d*L*v+V(0,-.016*v*v*(L/.066)-.002*side,0);return q
        return f
    grid(peak(0),24 if hq else 8,5 if hq else 2,8,False,False);grid(peak(1),24 if hq else 8,5 if hq else 2,10,False,True)
    # あごひも
    ch=Z[(Z[:,0]>e[0]-.045)&(Z[:,0]<e[0]-.005)&(abs(Z[:,2])<.02)&(Z[:,1]>e[1]-.16)&(Z[:,1]<e[1]-.06)][:,1];cy=ch.min() if len(ch) else e[1]-.11;xc=e[0]-.030;xt=e[0]-.068;yt=rim(xt)-.012
    for z in(-1,1):
        pts=[]
        for t in np.linspace(0,1,14):
            y=yt+(cy+.012-yt)*t;x=xt+(xc-xt)*t**1.5;h=bv.ray_cast(mathutils.Vector((x,y,z*.3)),mathutils.Vector((0,0,-z)));w=abs(h[0][2]) if h[0] is not None else .05;pts.append([x,y,w+.0025])
        pts=np.array(pts);pts[:,2]=np.maximum(pts[:,2],np.convolve(np.pad(pts[:,2],1,'edge'),[.3,.4,.3],'valid'));pts=np.vstack([pts,[xc,cy-.001,pts[-1,2]*.55],[xc,cy-.004,0]]);n_=len(pts)-1
        grid(lambda u,v:pts[int(round(u*n_))]*V(1,1,z)+V((v-.5)*.013,0,0),n_,1,9,False,z<0)
    return O.pack(),m,T
print('body');b0,C,m0,_=body(1);b1,_,_,_=body(.36);hs=[];h1=[];skins=[]
def tex(p,size,q,mode='RGB',f=None):
    i=Image.open(p).convert('RGB').resize((size,size),Image.LANCZOS);
    if f:i=f(i)
    return i
OUT=HERE+'/../../assets/';lin=lambda a:np.where(a<.04045,a/12.92,((a+.055)/1.055)**2.4)
bd=glob.glob(ddir(BODY)+'/Textures/*body_color.tga')[0]
def bodytex(i):   # 黒いズボンを白く、飾りを消す
    a=np.asarray(i).astype(float)/255;H,WW=a.shape[:2];y,x=np.mgrid[0:H,0:WW]/H;l=a.mean(2);side=(x<.32)|(x>.68);tr=side&(y<.40)&(y>.025);from_=np.median(l[tr&(l>.02)])
    d=np.clip(1+(l-from_)/from_*.42,.55,1.25);n=np.clip(.80*d,0,1);a=np.where(tr[...,None],np.stack([n,n*.985,n*.95],-1),a);shirt=(y>.40)&(y<.80)&~(side&(y>.612));mx=a.max(2)-a.min(2);bad=shirt&((l<.42)|(mx>.16));a=np.where(bad[...,None],.80,a);return Image.fromarray((np.clip(a,0,1)*255).astype('u1'))
tex(bd,1024,0,f=bodytex).save(OUT+'rider_c.webp',quality=80,method=6);tex(bd.replace('color','normal'),1024,0).save(OUT+'rider_n.webp',quality=78,method=6)
arm=lin(np.asarray(tex(bd,1024,0)).astype(float)/255);armm=np.median(arm[700:900,60:240].reshape(-1,3),0)
for k,n in enumerate(HEADS):
    print(n);o,m,T=head(n,1);hs.append(o);h1.append(head(n,.36)[0]);p=glob.glob(ddir(n)+'/Textures/*head_color.tga')[0];tex(p,512,0).save(OUT+f'head{k}_c.webp',quality=82,method=6);tex(p.replace('color','normal'),512,0).save(OUT+f'head{k}_n.webp',quality=76,method=6)
    im=lin(np.asarray(tex(p,1024,0)).astype(float)/255);nk=[i for i in np.unique(T) if m['W'][m['vi'][i]].get('Neck',0)>.4];u=m['uv'][nk];q=im[np.clip(((1-u[:,1])*1024).astype(int),0,1023),np.clip((u[:,0]*1024).astype(int),0,1023)];skins.append([round(float(x),3) for x in np.median(q,0)/armm]);print('  肌',skins[-1])
C={k:[round(float(x),4) for x in v] for k,v in C.items()};J=m0['J'];C.update(torso=[round(float(x),4) for x in J['Spine']],neck=[round(float(x),4) for x in(J['Neck']*.5+J['Head']*.5)],eye=[round(float(x),4) for x in(J['REye']+J['LEye'])/2+V(.02,0,0)],pelvis=[round(float(x),4) for x in J['Pelvis']],helmet=[round(float(x),4) for x in EL['c']]);print(json.dumps(C))
open(HERE+'/../../src/riderdata.js','w').write('export const RB='+json.dumps(RB)+',RJ='+json.dumps(C)+',SKIN='+json.dumps(skins)+';\nexport const BODY='+json.dumps([b0,b1])+';\nexport const HEADS='+json.dumps([list(x) for x in zip(hs,h1)])+';\n')
