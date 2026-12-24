// 馬＋騎手の見た目。シミュレーション(sim.js)の状態を受け取って姿勢を作るだけで、ゲームの判定には関与しない。
// 馬の形状は gen/horse/export.py が作る horsedata.js（元素材: "Horse Rigged All Gaits" by fdoss001, CC0）。骨の動きはすべてここで計算する。
import * as THREE from 'three';
import {RB,RJ,SKIN,BODY,HEADS} from './riderdata.js';
import RC from '../assets/rider_c.webp';import RN from '../assets/rider_n.webp';
import H0C from '../assets/head0_c.webp';import H0N from '../assets/head0_n.webp';import H1C from '../assets/head1_c.webp';import H1N from '../assets/head1_n.webp';import H2C from '../assets/head2_c.webp';import H2N from '../assets/head2_n.webp';import H3C from '../assets/head3_c.webp';import H3N from '../assets/head3_n.webp';import H4C from '../assets/head4_c.webp';import H4N from '../assets/head4_n.webp';
import HD,{HB,MANE} from './horsedata.js';
import FUR from '../assets/fur.webp';
const {sin,cos,PI,abs,min,max,atan2,hypot}=Math,TAU=PI*2;
export const clamp=(x,a,b)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, sst=(a,b,x)=>{x=clamp((x-a)/(b-a),0,1);return x*x*(3-2*x)}, fr=x=>x-Math.floor(x);
const un=(s,T)=>{const b=atob(s),u=new Uint8Array(b.length);for(let i=0;i<b.length;i++)u[i]=b.charCodeAt(i);return new T(u.buffer)};
function geo(d){const g=new THREE.BufferGeometry(),q=un(d.pos,Int16Array),p=new Float32Array(q.length);for(let i=0;i<q.length;i++)p[i]=q[i]/10000;
 g.setAttribute('position',new THREE.BufferAttribute(p,3));g.setAttribute('normal',new THREE.BufferAttribute(un(d.nor,Int8Array),3,true));
 g.setAttribute('aux',new THREE.BufferAttribute(un(d.aux,Uint8Array),2));g.setAttribute('skinIndex',new THREE.BufferAttribute(un(d.si,Uint8Array),4));
 g.setAttribute('skinWeight',new THREE.BufferAttribute(un(d.sw,Uint8Array),4,true));g.setIndex(new THREE.BufferAttribute(un(d.idx,Uint16Array),1));
 g.boundingSphere=new THREE.Sphere(new THREE.Vector3(0,1.3,0),2.2);return g}
function geoH(d,f){const g=geo(d),u=un(d.uv,f?Float32Array:Int16Array);g.setAttribute('uv',new THREE.BufferAttribute(u,2,!f));return g}
const maneG=geoH(MANE,true),FT={value:null};
const TX={};const ld=(k,u,srgb)=>new Promise(ok=>new THREE.TextureLoader().load(u,t=>{t.anisotropy=8;if(srgb)t.colorSpace=THREE.SRGBColorSpace;TX[k]=t;ok()},undefined,()=>{const d=new THREE.DataTexture(new Uint8Array(srgb?[200,180,160,255]:[128,128,255,255]),1,1);d.needsUpdate=true;TX[k]=d;ok()}));
export async function initHorse(){await Promise.all([ld('fur',FUR,false),ld('bc',RC,true),ld('bn',RN,false),...[[H0C,H0N],[H1C,H1N],[H2C,H2N],[H3C,H3N],[H4C,H4N]].flatMap(([c,n],i)=>[ld('hc'+i,c,true),ld('hn'+i,n,false)])]);TX.fur.wrapS=TX.fur.wrapT=THREE.RepeatWrapping;FT.value=TX.fur}
function geoR(d){const g=geo(d);g.setAttribute('uv',new THREE.BufferAttribute(un(d.uv,Uint16Array),2,true));return g}
const G={horse:HD.map(d=>geoH(d)),body:BODY.map(geoR),head:HEADS.map(h=>h.map(geoR))};
export const COATS=[ // 毛色: 胴, 末端(脚・鼻先), 末端の濃さ, たてがみ, 白斑(流星), 白足袋, 連銭
 {n:'鹿毛',c:'#5b2f17',p:'#120c09',pa:1,m:'#0d0907',bl:.6,so:.0,d:0},{n:'栗毛',c:'#6a3b20',p:'#5c3119',pa:.3,m:'#7a4524',bl:1,so:1,d:0},
 {n:'青鹿毛',c:'#23150f',p:'#0c0908',pa:1,m:'#0a0807',bl:0,so:0,d:0},{n:'芦毛',c:'#a9a59e',p:'#4a4644',pa:.8,m:'#77726d',bl:0,so:0,d:1},
 {n:'黒鹿毛',c:'#3a1f12',p:'#0e0a08',pa:1,m:'#0a0706',bl:.8,so:.6,d:0},{n:'栃栗毛',c:'#5a2a14',p:'#4a2411',pa:.4,m:'#55301c',bl:.4,so:0,d:0}];
const NOISE=`float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
float vn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+vec3(1,1,1)),f.x),f.y),f.z);}
`;
function patch(m,uni,color,nmap,key){m.onBeforeCompile=s=>{Object.assign(s.uniforms,uni);
 s.vertexShader='attribute vec2 aux;varying vec3 vB;varying vec2 vX,vU;varying float vDst;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvB=position;vX=vec2(aux.x/255.,aux.y);vU=uv;').replace('#include <project_vertex>','#include <project_vertex>\nvDst=-mvPosition.z;');
 s.fragmentShader='varying vec3 vB;varying vec2 vX,vU;varying float vDst;\n'+Object.keys(uni).map(k=>`uniform ${uni[k].value.isTexture?'sampler2D':uni[k].value.isColor?'vec3':'float'} ${k};`).join('')+NOISE+s.fragmentShader
  .replace('#include <color_fragment>','float RG=.6;float BP=0.;float NS=1.;vec3 col;'+color+'\ndiffuseColor.rgb=col*mix(.32,1.,vX.x);')
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=RG;')
  .replace('#include <normal_fragment_maps>',(nmap?THREE.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;','mapN.xy*=normalScale*NS;')+'\n':'')+`float bf=1.-smoothstep(5.,16.,vDst);if(bf>0.){vec3 dp=vec3(dFdx(BP),dFdy(BP),0.)*bf;vec3 r1=cross(dFdy(-vViewPosition),normal),r2=cross(normal,dFdx(-vViewPosition));float dt=dot(dFdx(-vViewPosition),r1);normal=normalize(abs(dt)*normal-sign(dt)*(dp.x*r1+dp.y*r2));}`)
  .replace('#include <aomap_fragment>','reflectedLight.indirectDiffuse*=mix(.45,1.,vX.x);reflectedLight.indirectSpecular*=vX.x*vX.x;')};
 m.customProgramCacheKey=()=>key;return m}
const HCOL=`
 float P=floor(vX.y+.5);float n1=vn(vB*13.),n3=vn(vB*4.5),n2=vn(vB*vec3(240.));
 if(P<.5){
  float f=texture2D(uF,vU).r-.5;float fn=1.-smoothstep(4.,18.,vDst);
  col=uC*(.86+.22*n1+.14*(n3-.5));
  col=mix(col,uC*1.4+vec3(.02,.012,.004),smoothstep(1.12,.93,vB.y)*step(-.95,vB.x)*step(vB.x,.2)*.45);
  col=mix(col,col*.72,smoothstep(1.42,1.60,vB.y)*step(vB.x,.2)*.5);
  float dp=smoothstep(.42,.64,vn(vB*15.))*smoothstep(.75,1.05,vB.y)*step(vB.x,.6);col=mix(col,col*1.38,dp*uD);
  float ft=step(-.2,vB.x),leg=smoothstep(mix(.92,.84,ft),mix(.56,.50,ft),vB.y+.06*(n3-.5));
  vec2 hp=vB.xy-vec2(.882,1.968);float u=dot(hp,vec2(.771,-.637)),v=dot(hp,vec2(.637,.771));float hd=step(0.,u)*step(.80,vB.x)*step(1.5,vB.y);
  float muz=hd*smoothstep(.33,.47,u),ear=step(1.985,vB.y);
  col=mix(col,uP,max(max(leg,muz),ear*.55)*uA);
  col=mix(col,vec3(.085,.065,.062),muz*.75*smoothstep(.40,.50,u));
  float bz=.030*uB+.016*(n1-.5)+.012*uB*smoothstep(.12,.05,abs(u-.13));
  col=mix(col,vec3(.70,.66,.60),hd*smoothstep(-.005,.012,v)*smoothstep(bz+.005,bz-.005,abs(vB.z))*smoothstep(.055,.085,u)*(1.-smoothstep(.40,.47,u))*step(.01,uB));
  float cr=1.606+(vB.x-.18)*.51;col=mix(col,uM*(.8+.5*n2),smoothstep(.030,.016,abs(vB.z)+.006*(n1-.5))*step(.17,vB.x)*step(vB.x,.95)*step(cr-.02,vB.y));
  if(vB.x<-1.02&&vB.y>1.1)col=mix(col,uM,.8);
  if(uS>.01&&vB.x<-.2)col=mix(col,vec3(.62,.58,.52),uS*smoothstep(.235,.215,vB.y+.02*(n1-.5)));
  col*=1.+f*mix(.15,.62,fn);col+=max(f,0.)*vec3(.020,.015,.010)*fn;
  RG=.43+.14*n1-f*.18*fn;BP=f*.0006;
  float hi=mix(.535,.485,ft);float wr=smoothstep(.205,.211,vB.y)*smoothstep(hi+.002,hi-.004,vB.y);
  if(wr>.5){col=uT*(.88+.24*n2);RG=.92;float w=vB.y*24.+atan(vB.z-sign(vB.z)*mix(.187,.162,ft),vB.x-mix(-1.08,.33,ft))*.159;BP=abs(fract(w)-.5)*.004+n2*.0004;col*=.82+.3*smoothstep(.0,.12,abs(fract(w)-.5));if(vB.y>hi-.03)col=vec3(.62,.60,.56);}
 }
 else if(P<1.5){col=vec3(.125,.050,.021)*(.75+.5*n1);RG=.36+.12*n2;BP=n1*.0012+n2*.0002;}
 else if(P<2.5){col=vec3(.022,.011,.006);RG=.06;}
 else if(P<3.5){col=mix(vec3(.10,.082,.07),vec3(.21,.18,.15),vn(vec3(vB.y*90.,vB.xz*8.)));RG=.55;BP=vn(vec3(vB.y*160.,vB.xz*6.))*.0006;}
 else if(P<4.5){float ed=min(min(vB.x+.397,.266-vB.x),vB.y-1.167);col=ed<.030?uT:vec3(.66,.64,.60);RG=.95;BP=(sin(vB.x*230.)*sin(vB.y*230.))*.0012;col*=.86+.14*n1;}
 else if(P<5.5){col=vec3(.42,.42,.43);RG=.24;}
 else if(P<6.5){col=vec3(.075,.030,.014)*(.8+.5*n1);RG=.38;BP=n2*.0003;}
 else if(P<7.5){float s=vn(vec3(vU.x*60.,vU.y*22.,3.));col=uM*(.55+.9*s);RG=.5;BP=s*.0015;if(abs(vU.y-.20)<.06||abs(vU.y-.80)<.035){col=uT*(.85+.2*n2);RG=.8;BP=0.;}}
 else {col=vec3(.36,.33,.28)*(.85+.3*n2);RG=.92;BP=sin(vB.y*500.)*.0004;}
`;
const MCOL=`
 float fw=smoothstep(3.,14.,vDst);float a=vU.x*85.,id=floor(a),q=abs(fract(a)-.5);float h=h31(vec3(id,3.,7.));
 if(vU.y>mix(.55+.45*h,.8,fw)||q>mix(.42-.22*vU.y,.5,fw))discard;col=uM*(.45+.75*h+.5*vU.y)+vec3(.012,.008,.005)*vU.y;RG=.55;
`;
const g3=a=>`vec3(${a.map(x=>x.toFixed(4)).join(',')})`;
const RCOL=`
 float P=floor(vX.y+.5);vec4 tx=texture2D(map,vMapUv);float n1=vn(vB*26.),n2=vn(vB*380.);vec3 q=vec3(vB.xy,abs(vB.z));float lum=dot(tx.rgb,vec3(.3,.6,.1));
 vec3 E=${g3(RJ.elR)},WR=${g3(RJ.wrR)},S=${g3(RJ.shR)},K=${g3(RJ.kneeR)},A=${g3(RJ.ankleR)};
 if(P<2.5){float f=clamp(lum*1.32,.18,1.12);vec3 c=uT;
  if(P<1.5){c=mix(c,uT2,smoothstep(.0,.003,.034-abs(vB.y-1.965)));if(vB.y>2.165)c=uT2;
   if(vB.x<-.13){vec2 nu=vec2(vB.z/.22+.5,(vB.y-1.965)/.22+.5);if(nu.x>0.&&nu.x<1.&&nu.y>0.&&nu.y<1.){float nm=texture2D(uN,nu).a;c=mix(c,uT,smoothstep(1.,.96,max(abs(nu.x-.5),abs(nu.y-.5))*2.));c=mix(c,uT2,nm);}}}
  else {float t=dot(q-S,normalize(E-S));c=mix(c,uT2,smoothstep(.152,.155,t));}
  col=c*f;RG=.86;BP=n2*.0004;NS=1.25;}
 else if(P<3.5){float t=dot(q-E,normalize(WR-E))/length(WR-E);
  if(t>.90){col=vec3(.60,.57,.50)*(.82+.25*n1);float seam=smoothstep(.004,.0,abs(t-.965));col*=1.-.45*seam;if(t<.935)col*=.72;RG=.70;BP=n2*.0005+vn(vB*90.)*.0006;NS=.9;}
  else {col=tx.rgb*uK;RG=.56;BP=n2*.00012;}}
 else if(P<4.5||(P>6.5&&P<7.5)){vec3 c=normalize(A-K);float t=dot(q-K,c);
  if(P>5.||t>.030&&vB.y<1.47){col=vec3(.105,.040,.017)*(.75+.5*n1);if(t<.046&&P<5.)col*=.55;if(q.y<A.y-.082)col=vec3(.02,.014,.01);RG=.27+.10*n1;BP=n1*.0016+vn(vB*vec3(40.,14.,40.))*.0022*smoothstep(.22,.36,t);NS=.25;}
  else {col=tx.rgb*vec3(.98,.97,.93);RG=.90;BP=n2*.0005;}}
 else if(P<5.5){col=vec3(.085,.036,.016);RG=.4;}
 else {col=vec3(.075,.030,.013)*(.8+.4*n1);RG=.30;NS=0.;vec2 k=abs(vU-.5)*2.;float e=length(k*sqrt(1.-k.yx*k.yx*.5));if(e>.86)col*=.6;BP=smoothstep(.09,.0,abs(fract(vU.y*3.+.5)-.5))*-.003*step(e,.86);}
`;
const DCOL=`
 float P=floor(vX.y+.5);float n2=vn(vB*380.);
 if(P<.5){col=texture2D(map,vMapUv).rgb;RG=.52;BP=n2*.00010;}
 else if(P<8.5){vec3 h=vB-${g3(RJ.helmet)};col=uT;if(abs(h.z)<.021&&h.y>.02)col=uT2;RG=.20;NS=0.;if(vU.y>.90&&h.y<.09&&abs(vU.y-.93)<.025)col=vec3(.03);}
 else if(P<9.5){col=vec3(.045,.024,.014);RG=.5;NS=0.;}
 else {col=vec3(.03,.032,.035);RG=.8;NS=0.;}
`;
const M4=THREE.Matrix4,V3=THREE.Vector3,Q4=THREE.Quaternion;
const JF=[[.321,1.338],[.375,.955],[.337,.532],[.321,.190],[.40,0]],JH=[[-.748,1.408],[-.818,.970],[-1.062,.584],[-1.102,.187],[-.97,0]];
const mT=new M4,mR=new M4,mS=new M4,q1=new Q4,q2=new Q4,v1=new V3,v2=new V3,v3=new V3,v4=new V3,UP=new V3(0,1,0),ZA=new V3(0,0,1),XA=new V3(1,0,0);
// 束縛位置(px,py,pz)を(tx,ty,tz)へ移し、z軸まわりa・y軸まわりyawで回す
function seg(m,px,py,pz,tx,ty,tz,a,yaw=0,roll=0){m.makeRotationZ(a);if(roll)m.premultiply(mR.makeRotationX(roll));if(yaw)m.premultiply(mR.makeRotationY(yaw));mT.makeTranslation(-px,-py,-pz);m.multiply(mT);mT.makeTranslation(tx,ty,tz);m.premultiply(mT)}
const mix4=(t,g)=>{const i=min(t.length-2,Math.floor(g)),f=g-i;return lerp(t[i],t[i+1],f)};
const TD={HL:[0,0,0,0,0],FL:[.25,.25,.5,.36,.42],HR:[.5,.5,.5,.33,.12],FR:[.75,.75,1,.62,.56]};
const MIR={HL:'HR',HR:'HL',FL:'FR',FR:'FL'};
// 歩様: 速度から完歩の長さ・接地率・脚の順序を連続的に決める
export class Gait{constructor(){this.ph=Math.random();this.g=0;this.lead=1;this.fx={}}
 step(dt,v,w){const av=max(abs(v),abs(w)*.55),tg=av<.25?0:av<2.6?1:av<5.6?2:av<10.5?3:4;this.g+=clamp(tg-this.g,-3.2*dt,3.2*dt);
  const SL=.95+.365*av;this.SL=SL;this.v=av;const f=av/SL*(v<-.1?-1:1),old=this.ph;this.ph=fr(this.ph+f*dt);this.adv=f*dt;this.f=f;
  if(abs(w)>.25)this.lt=w>0?1:-1;this.lead+=clamp((this.lt??1)-this.lead,-2.5*dt,2.5*dt);
  this.beta=clamp(.86/SL,.135,.62);this.hits=[];
  for(const l in TD){const a=mix4(TD[l],this.g),b=mix4(TD[MIR[l]],this.g),m=this.g<2?a:lerp(b,a,this.lead*.5+.5),off=this.g<2?a:lerp(a,m,min(1,this.g-2));const p=fr(this.ph-off);
   if(av>.3&&p<this.beta&&(this.fx[l]??0)>this.beta)this.hits.push(l);this.fx[l]=p}
  const P=TAU*this.ph,s=sst(0,1.2,av);
  const amp=mix4([0,.010,.030,.055,.062],this.g),two=this.g<2.5?1-sst(2,2.5,this.g):0;
  this.heave=s*amp*(two*cos(2*P-1.2)+(1-two)*cos(P-TAU*.86));this.pitch=s*mix4([0,.008,.010,.070,.052],this.g)*(two*cos(2*P)+(1-two)*cos(P-TAU*.13));
  this.sway=s*mix4([0,.014,.008,.012,.008],this.g)*sin(P);
  this.nod=s*mix4([0,.05,.02,.085,.10],this.g)*(two*cos(2*P-.6)+(1-two)*cos(P-TAU*.10))}}
const CT=[];
export function makeMallet(){const g=new THREE.Group(),b=new THREE.MeshStandardMaterial({color:'#b08a4e',roughness:.45}),w=new THREE.MeshStandardMaterial({color:'#c9a876',roughness:.55}),k=new THREE.MeshStandardMaterial({color:'#14110f',roughness:.8}),r=new THREE.MeshStandardMaterial({color:'#8f1f1a',roughness:.5});
 const cy=(a,c,l,m,y)=>{const x=new THREE.Mesh(new THREE.CylinderGeometry(a,c,l,10),m);x.position.y=y;x.castShadow=true;g.add(x);return x};
 cy(.0085,.011,1.24,b,-.725);cy(.0125,.0125,.21,k,-.015);cy(.0125,.0125,.03,r,-1.12);
 const h=cy(.024,.024,.235,w,-1.35);h.rotation.x=PI/2;for(const s of[-1,1]){const c=cy(.0246,.0246,.018,r,-1.35);c.rotation.x=PI/2;c.position.z=s*.075}return g}
function numTex(n,c){const cv=document.createElement('canvas');cv.width=cv.height=128;const x=cv.getContext('2d');x.fillStyle=c;x.font='900 116px Arial,sans-serif';x.textAlign='center';x.textBaseline='middle';x.fillText(n,64,70);const t=new THREE.CanvasTexture(cv);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;return t}
export class HorseRider{
 constructor(o){this.o=o;this.root=new THREE.Group();this.root.rotation.order='YXZ';this.gait=new Gait;const c=COATS[o.coat%COATS.length],C=x=>({value:new THREE.Color(x)}),F=x=>({value:x});
  this.hm=patch(new THREE.MeshStandardMaterial,{uC:C(c.c),uP:C(c.p),uA:F(c.pa),uM:C(c.m),uB:F(c.bl),uS:F(c.so),uD:F(c.d),uT:C(o.c1),uF:FT},HCOL,0,'horse2');
  this.mm=patch(new THREE.MeshStandardMaterial({side:THREE.DoubleSide}),{uM:C(c.m)},MCOL,0,'mane');
  const fi=(o.face??0)%HEADS.length,sk=SKIN[fi],nt=numTex(o.num??'','#fff');nt.generateMipmaps=true;
  this.rm=patch(new THREE.MeshStandardMaterial({map:TX.bc,normalMap:TX.bn}),{uK:{value:new THREE.Color(sk[0],sk[1],sk[2])},uT:C(o.c1),uT2:C(o.c2),uN:{value:nt}},RCOL,1,'rider2');
  this.dm=patch(new THREE.MeshStandardMaterial({map:TX['hc'+fi],normalMap:TX['hn'+fi]}),{uT:C(o.c1),uT2:C(o.c2)},DCOL,1,'rhead');
  const mk=(g,names,m)=>{const bones=names.map(()=>{const b=new THREE.Bone;b.matrixAutoUpdate=false;this.root.add(b);return b}),sk=new THREE.Skeleton(bones,names.map(()=>new M4)),ms=g.map((x,i)=>{const s=new THREE.SkinnedMesh(x,m);s.bind(sk,new M4);s.castShadow=true;s.receiveShadow=true;s.frustumCulled=false;this.root.add(s);return s});return[bones,ms]};
  [this.hb,this.hms]=mk(G.horse,HB,this.hm);[this.rb,this.rms]=mk(G.body,RB,this.rm);this.dms=G.head[fi].map(x=>{const m=new THREE.SkinnedMesh(x,this.dm);m.bind(this.rms[0].skeleton,new M4);m.castShadow=m.receiveShadow=true;m.frustumCulled=false;this.root.add(m);return m});this.B=Object.fromEntries(HB.map((n,i)=>[n,this.hb[i].matrix]));this.R=Object.fromEntries(RB.map((n,i)=>[n,this.rb[i].matrix]));
  this.mane=new THREE.SkinnedMesh(maneG,this.mm);this.mane.bind(this.hms[0].skeleton,new M4);this.mane.frustumCulled=false;this.mane.receiveShadow=true;this.root.add(this.mane);this.ear=[0,0,0];
  this.mallet=makeMallet();this.mallet.matrixAutoUpdate=false;this.root.add(this.mallet);if(o.noMallet)this.mallet.visible=false;
  // 手綱
  this.rg=new THREE.BufferGeometry;this.rn=8;this.rp=new Float32Array(this.rn*2*3*2);this.rg.setAttribute('position',new THREE.BufferAttribute(this.rp,3));const ix=[];for(let s=0;s<2;s++)for(let i=0;i<this.rn-1;i++){const a=(s*this.rn+i)*2;ix.push(a,a+1,a+2,a+1,a+3,a+2)}this.rg.setIndex(ix);this.rg.setAttribute('normal',new THREE.BufferAttribute(new Float32Array(this.rp.length).fill(.577),3));
  this.reins=new THREE.Mesh(this.rg,new THREE.MeshStandardMaterial({color:'#24110a',roughness:.5,side:THREE.DoubleSide}));this.reins.frustumCulled=false;this.root.add(this.reins);
  this.sh=new THREE.Mesh(new THREE.SphereGeometry(.135,14,10),new THREE.MeshBasicMaterial({colorWrite:false,depthWrite:false}));this.sh.castShadow=true;this.sh.visible=false;this.root.add(this.sh);
  this.look=0;this.eyeL=new V3(.1,2.42,0);this.sideS=1;this.fp=false;this.B0=new M4;this.lod(0)}
 lod(i){if(this.L===i)return;this.L=i;this.hms.forEach((m,k)=>m.visible=k===i);this.mane.visible=true;this.rms.forEach((m,k)=>m.visible=k===i);this.dms.forEach((m,k)=>m.visible=k===i&&!this.fp)}
 setFP(b){if(this.fp===b)return;this.fp=b;this.sh.visible=b;this.dms.forEach((m,k)=>m.visible=k===this.L&&!b)}
 update(dt,s){const G_=this.gait,B=this.B,R=this.R;G_.step(dt,s.v,s.w);const g=G_.g,av=G_.v,th=G_.pitch,hv=G_.heave,sw=G_.sway;
  this.root.position.set(s.x,0,s.z);this.root.rotation.set(s.lean*.62,-s.h,0);
  const acc=this.acc=lerp(this.acc??0,clamp(s.a||0,-8,6),min(1,dt*5)),pit=th+acc*.010,low=-.02*sst(1,8,av)+min(0,acc)*.008;
  const cx=-.05,cy=1.22,c=cos(pit),si=sin(pit),bp=(x,y)=>[cx+(x-cx)*c-(y-cy)*si,cy+(x-cx)*si+(y-cy)*c+hv+low];
  const J0=bp(cx,cy);seg(B.body,cx,cy,0,J0[0],J0[1],sw,pit);const pv=bp(-.50,1.36),flex=g>2.5?sin(TAU*(G_.ph-.02))*.075*min(1,g-2.5):0;seg(B.pelvis,-.50,1.36,0,pv[0],pv[1],sw,pit+flex);
  this.B0.copy(B.body);
  // 首・頭
  const ext=sst(6,14,av),ny=clamp(s.w*.16,-.32,.32),nl=-.10*sst(.5,3,av)-.26*ext-G_.nod-pit*.6+(s.a<-3?.12:0),n0=bp(.427,1.439);seg(B.neckL,.427,1.439,0,n0[0],n0[1],sw,nl,-ny);
  v1.set(.634,1.677,0).applyMatrix4(B.neckL);seg(B.neckU,.634,1.677,0,v1.x,v1.y,v1.z,nl*.9+.02,-ny*1.7);v1.set(.863,1.846,0).applyMatrix4(B.neckU);seg(B.head,.863,1.846,0,v1.x,v1.y,v1.z,nl*.25+.30*ext-.12*(1-ext)+G_.nod*.5+(acc<-2?-.12:0),-ny*2.1);
  // 耳: 走ると後ろへ寝かせ、ときどきぴくりと動かす
  this.ear[0]-=dt;if(this.ear[0]<0){this.ear=[1+Math.random()*4,(Math.random()-.5)*.7,(Math.random()-.5)*.7]}for(const[k,z,i]of[['earL',-.051,1],['earR',.051,2]]){const q=this['_'+k]=lerp(this['_'+k]||0,this.ear[i]*(1-ext*.6)+.42*ext,min(1,dt*7));v1.set(.886,1.942,z).applyMatrix4(B.head);mS.makeRotationY(-ny*2.1+q*Math.sign(z)*.5);mT.makeTranslation(-.886,-1.942,-z);B[k].makeRotationZ(q*.55+nl*.25+.30*ext-.12*(1-ext)+G_.nod*.5).premultiply(mS).multiply(mT);mT.makeTranslation(v1.x,v1.y,v1.z);B[k].premultiply(mT)}
  const t0=bp(-.769,1.549),ta=-.45*sst(2,12,av)+.08*sin(TAU*G_.ph);seg(B.tail1,-.769,1.549,0,t0[0],t0[1],sw,pit+ta,.12*sin(TAU*G_.ph*1+1));v1.set(-1.091,1.365,0).applyMatrix4(B.tail1);seg(B.tail2,-1.091,1.365,0,v1.x,v1.y,v1.z,ta*1.7+.12*sin(TAU*G_.ph-.8),.2*sin(TAU*G_.ph));
  // 脚
  const A=.43*sst(0,1.4,av),be=G_.beta;for(const l in TD){const F=l[0]==='F',J=F?JF:JH,z=(l[1]==='R'?1:-1)*(F?.165:.155),p=G_.fx[l]??0;let x,y,ps,fold;
   if(p<be){const q=p/be;x=A*(1-2*q);y=0;fold=0;ps=lerp(.28,-.42,q)*sst(0,1.4,av)}
   else{const q=(p-be)/(1-be),e=q<.5?2*q*q:1-2*(1-q)*(1-q);const ov=.10*sst(5,12,av);x=-A+(2*A)*e+ov*sin(PI*sst(.55,1,q))-ov*sin(PI*sst(0,.4,q));fold=sin(PI*Math.pow(q,F?.80:.85));y=fold*mix4(F?[0,.10,.22,.34,.42]:[0,.08,.17,.26,.34],g)*sst(.0,1.2,av);ps=lerp(-.42,.28,q)-(F?1.75:1.35)*fold*mix4([0,.5,.8,1,1],g)}
   x+=F?.02+.05*ext:.06*ext+.03*sst(5,10,av)+(acc<-1?-acc*.035:0);
   const top=bp(J[0][0],J[0][1]),a0=(F?.34:.52)*x*(F?1:1.0)+pit*.5+(F?.32:.42)*fold*mix4([0,.3,.6,.9,1],g);
   seg(B[l+'A'],J[0][0],J[0][1],0,top[0],top[1],sw*.5,a0);const ex=J[1][0]-J[0][0],ey=J[1][1]-J[0][1],E=[top[0]+ex*cos(a0)-ey*sin(a0),top[1]+ex*sin(a0)+ey*cos(a0)];
   const gx=J[4][0]-J[3][0],gy=J[4][1]-J[3][1];let fx=J[4][0]+x-(gx*cos(ps)-gy*sin(ps)),fy=y-(gx*sin(ps)+gy*cos(ps));
   const l1=hypot(J[2][0]-J[1][0],J[2][1]-J[1][1]),l2=hypot(J[3][0]-J[2][0],J[3][1]-J[2][1]);let dx=fx-E[0],dy=fy-E[1],d=hypot(dx,dy);const dm=(l1+l2)*.998;if(d>dm){dx*=dm/d;dy*=dm/d;d=dm;fx=E[0]+dx;fy=E[1]+dy}d=max(d,.16);
   const ca=clamp((l1*l1+d*d-l2*l2)/(2*l1*d),-1,1),an=atan2(dy,dx)+(F?1:-1)*Math.acos(ca),K=[E[0]+l1*cos(an),E[1]+l1*sin(an)];
   seg(B[l+'B'],J[1][0],J[1][1],0,E[0],E[1],0,an-atan2(J[2][1]-J[1][1],J[2][0]-J[1][0]));
   seg(B[l+'C'],J[2][0],J[2][1],0,K[0],K[1],0,atan2(fy-K[1],fx-K[0])-atan2(J[3][1]-J[2][1],J[3][0]-J[2][0]));seg(B[l+'D'],J[3][0],J[3][1],0,fx,fy,0,ps)}
  this.rider(dt,s);
  const mm=(b,i)=>b.forEach(x=>x.matrixWorldNeedsUpdate=true);mm(this.hb);mm(this.rb)}
 rider(dt,s){const R=this.R,B=this.B,Gt=this.gait,av=Gt.v,sg=s.swing,ext=sst(6,14,av);
  const wr=a=>{a=fr((a+PI)/TAU)*TAU-PI;return a},off=abs(wr(sg.phi+2.97)),en=this.en=sst(.25,1.1,off),bot=en*max(0,cos(sg.phi));
  this.sideS=lerp(this.sideS,sg.side,min(1,dt*10));const sd=this.sideS;
  const seat=Gt.g>1.5&&Gt.g<2.6?.045*max(0,cos(TAU*Gt.ph))*1:0,abso=-Gt.heave*.35;
  const pp=RJ.pelvis,tp=RJ.torso,np=RJ.neck,sp=RJ.shR;v1.set(pp[0]+.05*ext,pp[1]+.05*ext+seat+abso,0).applyMatrix4(this.B0);seg(R.pelvis,pp[0],pp[1],0,v1.x,v1.y,v1.z,Gt.pitch*.4-.2*ext);
  const ln=.10+.30*ext+(this.acc>0?this.acc*.02:this.acc*.035)+bot*(.30+clamp((sg.lon??0)*.18,-.15,.3)),rl=bot*sd*.62,tw=en*(sd<0?.75:-.15*cos(sg.phi)+.1)+sin(sg.phi)*en*.15;
  v2.set(tp[0],tp[1],0).applyMatrix4(R.pelvis);seg(R.torso,tp[0],tp[1],0,v2.x,v2.y,v2.z,-ln,tw,rl);
  this.look=lerp(this.look,clamp(s.look??0,-1.35,1.35),min(1,dt*9));v2.set(np[0],np[1],0).applyMatrix4(R.torso);seg(R.head,np[0],np[1],0,v2.x,v2.y,v2.z,(ln-.10)*.55-.04-bot*.45+(s.lookP??0)*.4,-this.look,rl*.45);
  this.eyeW=(this.eyeW||new V3).set(RJ.eye[0],RJ.eye[1],0).applyMatrix4(R.head);
  if(this.fp){this.sh.position.set(...RJ.helmet).applyMatrix4(R.head);const nk=new V3(np[0],np[1],0).applyMatrix4(R.torso),he=R.head.elements;he[12]=nk.x;he[13]=nk.y;he[14]=nk.z;R.head.elements[0]=R.head.elements[5]=R.head.elements[10]=R.head.elements[1]=R.head.elements[2]=R.head.elements[4]=R.head.elements[6]=R.head.elements[8]=R.head.elements[9]=0}
  for(const[l,z]of[['L',-1],['R',1]]){R['th'+l].copy(this.B0);R['sh'+l].copy(this.B0);v1.set(0,seat*.3,0);R['th'+l].elements[13]+=v1.y}
  // 左手＝手綱、右手＝マレット
  v3.set(.36+.10*ext-Gt.nod*.25+(this.acc<-1?this.acc*.02:0),1.735,-.055).applyMatrix4(this.B0);this.arm('L',v3,-1,v4.set(.42,.9,.12).normalize(),v2.set(1,-.1,.35));this.handL=(this.handL||new V3).copy(this.hand);
  v1.set(sp[0],sp[1],sp[2]).applyMatrix4(R.torso);const ph=sg.phi,lat=lerp(.75,sg.lat,en);
  const p2=ph*.82,hx=v1.x+.50*sin(p2),hz=lerp(.30,.42,bot)*sd+(sd<0?.02:0),ty=-(lat*sd-hz)/1.35,hyw=v1.y-.50*cos(p2),cm=cos(Math.asin(clamp(abs(ty),0,.9)));
  const hyB=.045+1.35*cm,hy=lerp(hyw,hyB,max(0,1-abs(ph)/.9)*.9);
  v4.set(.31,1.80,.25).applyMatrix4(this.B0);v3.set(hx,hy,hz).lerp(v4,1-en);
  // 頭の向き
  v2.set(sin(ph),-cos(ph)*cm,-ty*abs(cos(ph))).normalize();v4.set(.06,.95,.28);v2.lerp(v4,1-en).normalize();const hd=this.headDir=(this.headDir||new V3).copy(v2);
  const wt=lerp(1,sst(-.1,-.95,cos(ph)),en);this.arm('R',v3,1,hd,v4.set(wt,0,-(1-wt)*sd));v3.copy(this.hand);
  q1.setFromUnitVectors(v1.set(0,-1,0),hd);this.mallet.matrix.compose(v3,q1,v2.set(1,1,1));this.mallet.matrixWorldNeedsUpdate=true;this.headPos=(this.headPos||new V3).copy(hd).multiplyScalar(1.35).add(v3);
  const p=this.rp;let o=0;for(const z of[-1,1]){v1.set(1.16,1.60,.078*z).applyMatrix4(B.head);v2.copy(this.handL);v2.z+=.02*z;for(let i=0;i<this.rn;i++){const t=i/(this.rn-1),sag=-.07*4*t*(1-t)*(1-.6*ext),out=.045*z*4*t*(1-t);const x=lerp(v1.x,v2.x,t),y=lerp(v1.y,v2.y,t)+sag,zz=lerp(v1.z,v2.z,t)+out;p[o++]=x;p[o++]=y+.009;p[o++]=zz;p[o++]=x;p[o++]=y-.009;p[o++]=zz}}this.rg.attributes.position.needsUpdate=true}
 // 腕: 肩→肘→手首を解き、手は握りの軸(ax)に合わせて回す。ひねりは前腕の先側に分ける
 arm(l,T,z,ax,ref){const R=this.R,J=RJ,vv=a=>new V3(...a),s0=vv(J['sh'+l]),e0=vv(J['el'+l]),w0=vv(J['wr'+l]),g0=vv(J['grip'+l]),a0=vv(J['axis'+l]).normalize(),l1=s0.distanceTo(e0),l2=w0.distanceTo(e0),S=s0.clone().applyMatrix4(R.torso);ax=ax.clone();ref=ref.clone();T=T.clone();
  const solve=(P,b)=>{const D=P.clone().sub(S);let d=D.length();const mx=(l1+b)*.992;if(d>mx)d=mx;D.normalize();const a=clamp((l1*l1+d*d-b*b)/(2*l1*d),-1,1),h=l1*Math.sqrt(max(0,1-a*a)),hint=new V3(-.55,-.7,.55*z);hint.addScaledVector(D,-hint.dot(D)).normalize();return{E:S.clone().addScaledVector(D,l1*a).addScaledVector(hint,h),W:S.clone().addScaledVector(D,d),n:new V3().crossVectors(D,hint)}};
  const bas=(a,b)=>{const x=a.clone().normalize(),y=b.clone().addScaledVector(x,-b.dot(x)).normalize(),w=new V3().crossVectors(x,y);return new M4().makeBasis(x,y,w)};
  const f0=w0.clone().sub(e0).normalize();let r=solve(T,l2+.07);const f=r.W.clone().sub(r.E).normalize(),fo=f.clone().addScaledVector(ax,-f.dot(ax));ref.addScaledVector(ax,-ref.dot(ax));fo.addScaledVector(ref,.8);
  const Rh=bas(ax,fo).multiply(bas(a0,f0).transpose()),off=w0.clone().sub(g0).applyMatrix4(Rh);r=solve(T.clone().add(off),l2);const H=r.W.clone().sub(off);
  const put=(m,Q,p0,p1)=>{m.copy(Q);mT.makeTranslation(-p0.x,-p0.y,-p0.z);m.multiply(mT);mT.makeTranslation(p1.x,p1.y,p1.z);m.premultiply(mT)};
  const b=this['b'+l]||(this['b'+l]=(()=>{const D=w0.clone().sub(s0).normalize(),h=e0.clone().sub(s0);h.addScaledVector(D,-h.dot(D));const n=new V3().crossVectors(D,h);return{u:bas(e0.clone().sub(s0),n).transpose(),f:bas(f0,n).transpose(),n:new V3().crossVectors(f0,a0).normalize()}})());
  put(R['ua'+l],bas(r.E.clone().sub(S),r.n).multiply(b.u),s0,S);const f1=r.W.clone().sub(r.E).normalize(),Qf=bas(f1,r.n).multiply(b.f);put(R['fa'+l],Qf,e0,r.E);
  const p1=b.n.clone().applyMatrix4(Qf),p2=b.n.clone().applyMatrix4(Rh);p2.addScaledVector(f1,-p2.dot(f1)).normalize();const tw=atan2(new V3().crossVectors(p1,p2).dot(f1),p1.dot(p2));put(R['fw'+l],new M4().makeRotationAxis(f1,tw*.85).multiply(Qf),e0,r.E);put(R['ha'+l],Rh,w0,r.W);this.hand=H}
}
