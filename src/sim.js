// 試合の中身（描画なし）。固定刻み step(dt) で進む。乱数は種つきなので、後で通信対戦のホスト側にそのまま載せられる。
export const F={L:137.16,W:73.15,GOAL:3.66,BR:.041}; // 300×160ヤードの半分、ゴール幅8ヤードの半分、球の半径
const {sin,cos,PI,abs,min,max,atan2,hypot,sign,sqrt,exp,round}=Math,TAU=2*PI;
const clamp=(x,a,b)=>x<a?a:x>b?b:x,wrap=a=>{a=(a+PI)%TAU;if(a<0)a+=TAU;return a-PI};
const CARRY=-2.97,YD=.9144;
export const SKILL={easy:{v:.80,err:.24,miss:.38,cd:2.4,pw:.74},normal:{v:.90,err:.15,miss:.20,cd:1.5,pw:.86},hard:{v:.98,err:.08,miss:.08,cd:.9,pw:.97}};
export const ASSIST={high:{lonB:-1.7,lonF:2.7,lat:2.5,aim:.75,rng:.60,min:0,car:2.6,hold:.42,click:1},mid:{lonB:-1.5,lonF:2.2,lat:2.15,aim:.45,rng:.40,min:.12,car:4.5,hold:.18},off:{lonB:-1.3,lonF:1.7,lat:1.85,aim:0,rng:0,min:.28,car:6.5,hold:0}};
export class Sim{
 constructor(o={}){this.o={mode:'match',minutes:7,skill:'easy',assist:'high',lineAssist:true,fouls:true,swap:true,seed:1,...o};let s=this.o.seed>>>0;this.rnd=()=>{s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
  this.t=0;this.ev=[];this.score=[0,0];this.dir=[1,-1];this.clock=this.o.minutes*60;this.over=0;this.hs=[];this.me=1;this.ep=0;this.vs=this.o.vs||'';this.guest=this.vs==='guest';if(this.guest)this.me=5;
  const n=this.drill?[1]:[0,1,2,3,4,5,6,7];for(let i=0;i<8;i++)this.hs.push(this.mk(i,i<4?0:1,i%4+1,n.includes(i)));this.ump=this.mk(8,2,0,!this.drill);
  this.ball={x:0,y:.041,z:0,vx:0,vy:0,vz:0,last:-1,lt:-1,held:false,ig:0,igH:-1};this.input={thr:0,steer:0,sprint:false,mx:0,my:0,back:false,click:0};this.stat={hits:0,touch:[0,0],shots:[0,0],top:0};
  if(this.drill){this.st='play';const h=this.hs[1];h.x=-40;h.z=0;h.h=0;this.ball.x=-28;this.ball.z=1}else this.setup('throwin',{x:0,z:0},true);if(this.vs==='host')this.hs[5].net=true;if(this.guest){this.ev=[];this.ep=-1;for(const h of this.hs)if(h.id!==5)h.net=true;this.ump.net=true}}
 isH(h){return!this.auto&&(h.id===this.me||!!h.net)}
 mk(id,team,pos,on){return{id,team,pos,on,x:0,z:0,h:0,v:0,w:0,a:0,lean:0,st:1,thr:0,steer:0,sprint:false,look:0,sw:{phi:CARRY,om:0,tgt:CARRY,side:1,lat:.95,lon:0,mode:1,idle:9,ax:0,ay:0,cool:0,auto:null,near:false},ai:{t:this.rnd()*.1,tx:0,tz:0,sp:0,cd:0,role:'',al:null}}}
 get drill(){return this.o.mode==='practice'||this.o.mode==='tutorial'&&!this.real}
 get tut(){return this.o.mode==='tutorial'}
 emit(t,d){this.ev.push({t,...d})}
 drain(){const e=this.ev;this.ev=[];return e}
 fwd(h){return[cos(h.h),sin(h.h)]}
 rel(h,x=this.ball.x,z=this.ball.z){const c=cos(h.h),s=sin(h.h),dx=x-h.x,dz=z-h.z;return[dx*c+dz*s,-dx*s+dz*c]}
 // ── 進行 ──
 dead(next,d,delay=2.4){if(this.st==='dead'||this.st==='end')return;this.st='dead';this.next=[next,d];this.tm=delay;if(this.clock<=0&&!this.drill)this.next=['end',{}]}
 setup(type,d,first){this.ep++;const b=this.ball;Object.assign(b,{vx:0,vy:0,vz:0,y:F.BR,held:false,ig:0});for(const h of this.hs){h.v=h.w=h.a=h.lean=0;h.sw.auto=null;h.sw.phi=h.sw.tgt=CARRY;h.sw.om=0;h.sw.mode=1;h.ai.cd=1}
  const P=(h,x,z,a)=>{h.x=x;h.z=z;h.h=a};this.kind=type;this.taker=-1;
  if(type==='throwin'){const z0=clamp(d.z,-F.W+16,F.W-16),x0=clamp(d.x,-F.L+12,F.L-12),s=d.z>5?1:d.z<-5?-1:1;for(const h of this.hs){if(!h.on)continue;const sx=h.team?1:-1;P(h,x0+sx*1.55,z0-s*((h.pos-1)*3.1-4),s*PI/2)}P(this.ump,x0,z0+s*9.5,-s*PI/2);Object.assign(b,{x:x0,z:z0+s*8.6,held:true,y:1.1});this.bowl=s;this.tm=first?4:2.8}
  else{const T=d.team,g=this.dir[T]*F.L,x=d.x,z=d.z;b.x=x;b.z=z;const a=type==='hitin'?atan2(-z*.35,this.dir[T]*60):atan2(-z,g-x),mine=(T===0||this.vs)&&type!=='hitin';const tk=this.hs[T*4+(mine||T===0&&type==='pen'?1:3)];this.taker=tk.id;const c=cos(a),s=sin(a);P(tk,x-c*9+s*1,z-s*9-c*1,a);
   let k=0;for(const h of this.hs){if(h===tk)continue;const o=h.team!==T;if(!o){const f=[[22,-16],[10,17],[-12,-9]][k++%3];P(h,clamp(x+c*f[0]-s*f[1],-F.L+3,F.L-3),clamp(z+s*f[0]+c*f[1],-F.W+3,F.W-3),a)}}
   k=0;const near=hypot(g-x,z)<60;for(const h of this.hs){if(h.team===T)continue;const f=k++;if(near){const q=[-9,-5.2,5.2,9][f];P(h,g+this.dir[T]*2,q,this.dir[T]>0?PI:0)}else{const r=29+f*6,q=[-11,11,-3,4][f];P(h,clamp(x+c*r-s*q,-F.L+4,F.L-4),clamp(z+s*r+c*q,-F.W+3,F.W-3),a+PI)}}
   P(this.ump,x-c*14,clamp(z+18*(z>0?-1:1),-F.W,F.W),a);this.tm=type==='pen'?14:9}
  this.st='ready';this.rt=0;this.emit('setup',{kind:type,taker:this.taker,...d})}
 score_(team){this.score[team]++;this.emit('goal',{team,by:this.ball.last,scorer:this.ball.lt});if(this.drill){if(!this.tut)this.prReset=2.5;return}if(this.o.swap){this.dirNext=[-this.dir[0],-this.dir[1]]}this.dead('throwin',{x:0,z:0},4.2)}
 practiceBall(){const b=this.ball,h=this.hs[1],[c,s]=this.fwd(h);let x=h.x+c*14-s*1,z=h.z+s*14+c*1;if(abs(x)>F.L-8||abs(z)>F.W-5){const a=atan2(-h.z*.6,-h.x),d=16+max(0,abs(h.x)-F.L,abs(h.z)-F.W);x=clamp(h.x+cos(a)*d,-F.L+4,F.L-4);z=clamp(h.z+sin(a)*d,-F.W+3,F.W-3)}Object.assign(b,{x,z,y:F.BR,vx:0,vy:0,vz:0,ig:0});this.prReset=0;this.emit('place',{})}
 step(dt){this.t+=dt;const b=this.ball;
  if(this.guest){if(this.st==='play')this.clock-=dt;if(this.st==='ready')this.rt+=dt;if(this.pend&&(this.pend.t-=dt)<0)this.pend=null;return this.world(dt,this.st==='dead'||this.st==='end')}
  if(this.st==='end')return this.world(dt,true);
  if(this.st==='dead'){this.tm-=dt;if(this.tm<.35&&!this.fd){this.fd=1;this.emit('fade',{})}if(this.tm<=0){this.fd=0;if(this.dirNext){this.dir=this.dirNext;this.dirNext=null;this.emit('ends',{})}const[n,d]=this.next;if(n==='end'){this.st='end';this.emit('end',{score:[...this.score],shots:this.stat.shots})}else this.setup(n,d)}return this.world(dt,true)}
  if(this.st==='ready'){this.rt+=dt;this.tm-=dt;if(this.kind==='throwin'){if(this.tm<=0){Object.assign(b,{held:false,vz:-this.bowl*10.5,vx:(this.rnd()-.5)*.5,vy:.5,y:.7,last:-1,lt:-1});this.st='play';this.emit('bowl',{})}}else if(this.tm<=0){this.st='play';this.emit('live',{})}return this.world(dt,false)}
  if(!this.drill){const c0=this.clock;this.clock-=dt;if(c0>0&&this.clock<=0)this.emit('bell',{});if(this.clock<=30&&c0>30)this.emit('last30',{});if(this.clock<-30){this.emit('time',{});this.dead('end',{},1.5)}}
  else if(this.prReset>0){this.prReset-=dt;if(this.prReset<=0)this.practiceBall()}
  this.world(dt,false)}
 world(dt,slow){const all=this.hs;if(!slow&&!this.drill&&!this.guest)this.think(dt);
  for(const h of all){if(!h.on)continue;if(h.net){this.puppet(h,dt);continue}const human=h.id===this.me&&!this.auto;if(this.tut&&this.drill&&(h.script||!human||this.freeze)){if(h.script)h.script(h,dt);else{h.thr=h.v>.2?-1:0;h.steer=0}}else if(slow){if(!human){h.thr=0;h.sprint=false;h.steer*=.95}else this.human(h)}else if(this.st==='ready'&&!this.canMove(h)){h.thr=h.v>.2?-1:0;h.steer=0;if(human)h.steer=this.kind==='throwin'?0:this.input.steer*.5}else if(human)this.human(h);
   this.ride(h,dt);this.swing(h,dt,human)}
  if(this.ump.on){const u=this.ump,b=this.ball;if(u.net)this.puppet(u,dt);else{if(this.st==='play'){const tx=b.x-b.vx*.2,tz=b.z+(b.z>0?-24:24);this.seek(u,tx,tz,hypot(tx-u.x,tz-u.z)>14?12:hypot(tx-u.x,tz-u.z)>5?5:0)}else{u.thr=-(u.v>.2);u.steer=0}this.ride(u,dt)}}
  this.collide(dt);this.ballStep(dt);this.input.mx=this.input.my=0}
 // ── 2人対戦: 相手側で動いている馬・球を、届いた値に滑らかに合わせる ──
 pack(h){const s=h.sw,q=v=>Math.round(v*1000)/1000;return[q(h.x),q(h.z),q(h.h),q(h.v),q(h.w),q(h.a),q(h.lean),q(h.st),q(s.phi),q(s.om),s.side,q(s.lat)]}
 feed(h,p,L,snap){const[x,z,a,v,w,ac,ln,st,phi,om,side,lat]=p,th=a+w*L*(v<-.1?-1:1),m=(a+th)/2,tx=x+cos(m)*v*L,tz=z+sin(m)*v*L,s=h.sw;Object.assign(h,{v,w,a:ac,st,ln});if(snap||hypot(tx-h.x,tz-h.z)>6){h.x=tx;h.z=tz;h.h=th;h.lean=ln;h.ex=h.ez=h.eh=0}else{h.ex=tx-h.x;h.ez=tz-h.z;h.eh=wrap(th-h.h)}const pt=phi+om*L*.8,e=pt-s.phi;s.om=om;s.side=side;s.lat=lat;if(snap||abs(e)>PI){s.phi=pt;s.ep=0}else s.ep=e}
 puppet(h,dt){const k=1-exp(-dt*11),s=h.sw,q=1-exp(-dt*22);h.x+=(h.ex||0)*k+cos(h.h)*h.v*dt;h.z+=(h.ez||0)*k+sin(h.h)*h.v*dt;h.h+=(h.eh||0)*k+h.w*dt*(h.v<-.1?-1:1);h.ex=(h.ex||0)*(1-k);h.ez=(h.ez||0)*(1-k);h.eh=(h.eh||0)*(1-k);h.lean+=((h.ln||0)-h.lean)*min(1,dt*10);s.phi+=(s.ep||0)*q+s.om*dt;s.ep=(s.ep||0)*(1-q);s.om*=exp(-dt*5);s.lon=this.rel(h)[0]}
 // ホスト: 相手の打球を受け取る。届くまでの遅れぶんだけ球を先へ進める
 netHit(m,L){const b=this.ball,h=this.hs[5];if(b.held||!(this.st==='play'||this.st==='ready'&&this.taker===5)||hypot(b.x-m.x,b.z-m.z)>7&&!(b.last!==5&&this.t-(b.ht??-9)<L))return false;this.st='play';Object.assign(b,{x:m.x,y:m.y,z:m.z,vx:m.vx,vy:m.vy,vz:m.vz,last:5,lt:1,ig:.5,igH:5,ox:m.x,oz:m.z});this.stat.touch[1]++;const D=this.dir[1]*F.L,t=(D-b.x)/(b.vx||1e-6);if(t>0&&t<6&&abs(b.z+b.vz*t)<9&&abs(D-b.x)<100)this.stat.shots[1]++;this.emit('hit',{id:5,p:m.p,sp:m.sp,x:m.x,y:m.y,z:m.z,a:m.a});for(let n=round(L*120);n>0&&this.st==='play';n--)this.ballStep(1/120);return true}
 snapshot(){const b=this.ball,q=v=>Math.round(v*1000)/1000;return{e:this.ep,st:this.st,kd:this.kind,tk:this.taker,rt:q(this.rt||0),ck:q(this.clock),sc:this.score,dr:this.dir,b:[q(b.x),q(b.y),q(b.z),q(b.vx),q(b.vy),q(b.vz),b.held?1:0,b.last,b.lt,q(max(0,b.ig)),b.igH],h:this.hs.map(h=>this.pack(h)),u:this.pack(this.ump)}}
 // ゲスト: ホストの状態を取り込む
 absorb(m,L){const nw=m.e!==this.ep,b=this.ball;this.ep=m.e;this.score=m.sc;this.dir=m.dr;this.clock=m.ck-(m.st==='play'?L:0);if(this.pend&&m.k>=this.pend.id||nw)this.pend=null;m.h.forEach((p,i)=>{const h=this.hs[i];if(i!==5)this.feed(h,p,L,nw);else if(nw){this.feed(h,p,0,true);h.a=h.lean=0;const s=h.sw;s.auto=null;s.q=0;s.tgt=s.phi;s.om=0;s.mode=1;s.cool=0}});this.feed(this.ump,m.u,L,nw);
  if(this.pend)return;this.st=m.st;this.kind=m.kd;this.taker=m.tk;this.rt=m.rt;const o={x:b.x,y:b.y,z:b.z},wh=b.held,B=m.b;Object.assign(b,{x:B[0],y:B[1],z:B[2],vx:B[3],vy:B[4],vz:B[5],held:!!B[6],last:B[7],lt:B[8],ig:B[9],igH:B[10],ox:B[0],oz:B[2]});const ev=this.ev;this.ev=[];for(let n=round(L*120);n>0;n--)this.ballStep(1/120);this.ev=ev;const d=hypot(o.x-b.x,o.z-b.z);if(nw||wh||b.held||d>9)b.ex=b.ey=b.ez=0;else{b.ex=b.x-o.x;b.ey=b.y-o.y;b.ez=b.z-o.z;b.x=o.x;b.y=o.y;b.z=o.z}}
 canMove(h){return this.kind!=='throwin'&&h.id===this.taker}
 human(h){const i=this.input;h.thr=i.thr;h.sprint=i.sprint;h.steer=i.steer;
  if(this.o.lineAssist&&abs(i.steer)<.05&&h.v>3){const[l,r]=this.rel(h);if(l>1.5&&l<32&&abs(atan2(r,l))<.62){const want=r>=-.2?1:-1,t=max(.35,l/max(4,h.v)),b=this.ball,bl=-b.vx*sin(h.h)+b.vz*cos(h.h),e=r+bl*min(t,.8)-want*1.0;h.steer=clamp(atan2(e,max(l,4))*2.6,-.5,.5)}}}
 ride(h,dt){const top=h.team===2?14:15.6,base=9.6;if(h.sprint&&h.thr>0&&h.v>8)h.st=max(0,h.st-dt/30);else h.st=min(1,h.st+dt/(h.v<6?14:24));const vm=(h.sprint?base+(top-base)*min(1,h.st*5):base)*(h.vk||1);let a;
  if(h.thr>0){const t=vm*h.thr;a=h.v<t?(h.sprint?6.2:4.8)*max(.12,1-(h.v/(t+2.5))**2)+.4:max(-3,(t-h.v)*1.2)}else if(h.thr<0)a=h.v>.15?-8.2*max(.35,-h.thr):h.v>-1.3?-1.6:0;else a=h.v>.05?-.7-.06*h.v:h.v<-.05?2.5:0;
  h.a+=(a-h.a)*min(1,dt*7);const v0=h.v;h.v+=h.a*dt;if(h.thr===0&&v0*h.v<=0)h.v=0,h.a=0;if(h.thr<0&&v0>0&&h.v<=0){h.v=0}
  const av=abs(h.v),wm=min(2.2,8.6/max(av,1.2))*(av<1?.75:1);h.w+=(h.steer*wm-h.w)*min(1,dt*(av>9?4.2:5.5));h.v-=h.v*abs(h.w)*.075*dt;
  h.h+=h.w*dt*(h.v<-.1?-1:1);const L=atan2(h.v*h.w,9.8);h.lean+=(L-h.lean)*min(1,dt*7);h.x+=cos(h.h)*h.v*dt;h.z+=sin(h.h)*h.v*dt;
  const X=F.L+22,Z=F.W+7;if(abs(h.x)>X||abs(h.z)>Z){h.x=clamp(h.x,-X,X);h.z=clamp(h.z,-Z,Z);h.v*=1-2.5*dt}if(h.id===this.me)this.stat.top=max(this.stat.top,h.v)}
 // ── マレット ── phi: 0=真下, −=後方, +=前方。human はマウスの動きがそのまま tgt に入る
 swing(h,dt,human){const s=h.sw,b=this.ball,A=human?ASSIST[this.o.assist]:ASSIST.mid;s.cool-=dt;const[lon,lat]=this.rel(h);s.lon=lon;const d=hypot(lon,lat);
  const free=abs(abs(wrap(s.phi))-PI)<1.25;if(d<9&&free&&!b.held){const w=lat>=(s.side>0?-.35:.35)?1:-1;s.side=w}else if(d>14&&free)s.side=1;
  s.lat+=((d<5?clamp(abs(lat),.62,2.05):.95)-s.lat)*min(1,dt*14);s.near=lon>(s.auto?.assist?-2.7:A.lonB)&&lon<A.lonF&&abs(lat)<(s.auto?.assist?2.95:A.lat)&&abs(lat)>=A.min&&b.y<1.4&&!b.held;
  const p0=s.phi;let live=false;
  if(human&&A.click){const i=this.input;if(i.click){i.click=0;if(!b.held&&b.y<1.6&&lon>-1.5&&lon<9&&abs(lat)<3.2){s.q=1.4;this.emit('arm',{})}}
   if(s.q>0){s.q-=dt;const rv=h.v-(b.vx*cos(h.h)+b.vz*sin(h.h)),T=.22,L=lon-rv*T,R=lat-(-b.vx*sin(h.h)+b.vz*cos(h.h))*T;
    if(!s.auto&&L<1.6&&L>-2.2&&abs(R)<2.9&&b.y<1.4){const D=this.dir[h.team];const G=this.aimAt;let u=G?atan2(G.z-b.z,G.x+6-b.x):atan2(-b.z,D*F.L-b.x),e=wrap(u-h.h),m=1;if(abs(e)>1.95){m=-1;e=wrap(PI-e)}s.side=R>=0?1:-1;if(abs(R)<.45){s.side=1}const late=L<.9;s.auto={m,yaw:clamp(e,-1.1,1.1),om:G?9.5:late?17.5:15.5,assist:1,late};s.pk=0;s.q=0;s.idle=0}}}
  if(human&&s.auto){live=true;const m=s.auto.m;if(!s.auto.on){s.auto.on=1;s.mode=m;s.phi=wrap(s.phi);if(m>0&&s.phi>1)s.phi-=TAU;if(m<0&&s.phi<-1)s.phi+=TAU;if(s.auto.late&&m*s.phi<-1.9){s.phi=-1.9*m;s.om=m*12}s.tgt=s.phi}s.tgt+=m*s.auto.om*dt*1.25;if(m*s.phi>1.9){s.auto=null;s.tgt=s.phi}}
  else if(human){const i=this.input,k=exp(-dt/.085);s.ax=s.ax*k+i.mx;s.ay=s.ay*k+i.my;const mv=abs(i.my)>0;s.idle=mv?0:s.idle+dt;
   const want=i.back?-1:1;if(want!==s.mode&&free){s.mode=want;const o=want<0?(s.phi<0?TAU:0):(s.phi>0?-TAU:0);s.phi+=o;s.tgt+=o}
   if(mv){const lim=s.mode>0?(s.tgt>2.5?[2.5,s.tgt]:[-3.9,2.5]):(s.tgt<-2.5?[s.tgt,-2.5]:[-2.5,3.9]);s.tgt=clamp(s.tgt+i.my,...lim);if(s.phi*s.mode>1.2&&i.my*s.mode<0)s.back=1}if(s.back){const g=(s.mode>0?CARRY+TAU:CARRY)-s.tgt;s.tgt+=clamp(g,-13*dt,13*dt);if(abs(s.phi)<1)s.back=0}live=s.idle<.26;if(!mv&&s.idle<.26&&s.om*s.mode>A.car&&s.phi*s.mode>-2.9&&s.phi*s.mode<1.5)s.tgt+=s.mode*11*dt;const f=s.phi*s.mode;if(f<-2.6||f>1.6||s.idle>.6)s.pk=0;s.pk=max(s.pk||0,s.om*s.mode);const rv=max(1,h.v-(b.vx*cos(h.h)+b.vz*sin(h.h)));s.hold=A.hold&&!b.held&&abs(lat)<A.lat&&f>-1.45&&f<.2&&s.pk>4&&lon>A.lonF*.72&&lon<A.lonF*.72+rv*A.hold;if(s.hold){s.idle=min(s.idle,.1);live=true}
   const home=s.mode>0?(s.phi>.5?CARRY+TAU:CARRY):(s.phi<-.5?CARRY:CARRY+TAU);if(s.idle>(abs(s.phi)>.5&&sign(s.phi)===s.mode?.30:.75))s.tgt+=clamp(home-s.tgt,-7*dt,7*dt);
   if(s.mode>0&&s.phi>2.95){s.phi-=TAU;s.tgt-=TAU;s.back=0}if(s.mode<0&&s.phi<-2.8){s.phi+=TAU;s.tgt+=TAU;s.back=0}}
  else if(s.auto){live=true;const m=s.auto.m;if(!s.auto.on){s.auto.on=1;s.mode=m;s.phi=wrap(s.phi);if(m>0&&s.phi>1)s.phi-=TAU;if(m<0&&s.phi<-1)s.phi+=TAU;s.tgt=s.phi}s.tgt+=m*s.auto.om*dt*1.25;if(m*s.phi>1.9)s.auto=null}
  else{const p=wrap(s.phi);s.phi=p;const home=p>.4?CARRY+TAU:CARRY;s.tgt=s.phi+clamp(home-s.phi,-.35,.35);if(s.phi>3.1){s.phi-=TAU;s.tgt-=TAU}}
  s.om+=((s.tgt-s.phi)*430-s.om*36)*dt;s.om=clamp(s.om,-17.5,17.5);if(human&&s.hold){const f=s.phi*s.mode;s.om=s.mode*max(0,min(abs(s.om),(-.75-f)*14))}s.phi+=s.om*dt;const P0=human||s.auto?p0:s.phi,c=clamp(atan2(lon-.1,1.5),-1.0,1.05),pc=s.pc??c;s.pc=c;
  if(live&&s.cool<=0&&s.near&&abs(s.om)>2.6&&this.st!=='dead'&&this.st!=='end'){if(s.auto?.assist&&lon<-.3){const c2=clamp(atan2(lon-.1,1.5),-1.3,1.05)*s.auto.m;if((P0-c2)*(s.phi-c2)<=0&&P0!==s.phi&&live&&s.cool<=0&&s.near&&this.st!=='dead'&&this.st!=='end')this.strike(h,s,c2,human,A)}else if((P0-pc)*(s.phi-c)<=0&&P0!==s.phi)this.strike(h,s,c,human,A)}}
 strike(h,s,c,human,A){const b=this.ball,sg=sign(s.om),[fx,fz]=this.fwd(h),rx=-fz,rz=fx;let y=s.auto?s.auto.yaw:human?clamp(atan2(s.ax,abs(s.ay)+.0001)*1.05,-1.15,1.15):0;if(human&&abs(y)<.10)y=0;
  let a=atan2(fz*sg*cos(y)+rz*sin(y),fx*sg*cos(y)+rx*sin(y));const D=this.dir[h.team]*F.L;
  if(human&&A.aim){let best=A.rng,ba=null;const chk=(x,z,w)=>{const e=abs(wrap(atan2(z-b.z,x-b.x)-a))*w;if(e<best){best=e;ba=atan2(z-b.z,x-b.x)}};if(hypot(D-b.x,b.z)<(A.aim>.6?95:70))chk(D,0,.8);for(const m of this.hs)if(m.on&&m.team===h.team&&m!==h){const q=hypot(m.x-b.x,m.z-b.z);if(q>15&&q<75)chk(m.x+cos(m.h)*m.v*1.2,m.z+sin(m.h)*m.v*1.2,1.25)}if(ba!==null)a+=wrap(ba-a)*A.aim}
  const O=human?max(abs(s.om),(s.pk||0)*.95):abs(s.om),pw=min(1,O/16.5),along=cos(a)*fx+sin(a)*fz,sp=clamp(O*1.9*1.12*(abs(h.sw.lat)>1.8?.88:1)+h.v*along*.9,2.5,47),lo=clamp(.035+.05*pw+.15*max(0,c*sg)*pw+(this.rnd()-.4)*.05*pw,.01,.34);
  if(this.st==='ready'){if(h.id!==this.taker)return;this.st='play'}
  b.vx=cos(a)*cos(lo)*sp;b.vz=sin(a)*cos(lo)*sp;b.vy=sin(lo)*sp;b.y=max(b.y,F.BR);b.last=h.id;b.lt=h.team;b.ig=.5;b.igH=h.id;b.ox=b.x;b.oz=b.z;b.ht=this.t;s.cool=.32;this.stat.touch[h.team]++;if(h.id===this.me)this.stat.hits++;
  const t=(D-b.x)/(b.vx||1e-6);if(t>0&&t<6&&abs(b.z+b.vz*t)<9&&abs(D-b.x)<100)this.stat.shots[h.team]++;this.emit('hit',{id:h.id,p:pw,sp,x:b.x,y:b.y,z:b.z,a,back:sg<0,auto:!!s.auto});if(this.guest){this.hid=(this.hid||0)+1;this.pend={id:this.hid,t:1.2};b.ex=b.ey=b.ez=0;this.hitOut={t:'hit',k:this.hid,e:this.ep,x:b.x,y:b.y,z:b.z,vx:b.vx,vy:b.vy,vz:b.vz,p:pw,sp,a}}}
 ballStep(dt){const b=this.ball;if(b.held){return}if(this.guest&&b.ex!=null){const k=1-exp(-dt*12);b.x+=b.ex*k;b.y=max(F.BR,b.y+b.ey*k);b.z+=b.ez*k;b.ex*=1-k;b.ey*=1-k;b.ez*=1-k}b.ig-=dt;const px=b.x,pz=b.z;const v=hypot(b.vx,b.vz);
  if(b.y>F.BR+.002||b.vy>.01){b.vy-=9.81*dt;const k=1-.0042*hypot(v,b.vy)*dt;b.vx*=k;b.vz*=k;b.vy*=k;b.y+=b.vy*dt;if(b.y<F.BR){b.y=F.BR;if(b.vy<-.9){const i=-b.vy;b.vy=i*.42;const g=1-min(.16,i*.03);b.vx*=g;b.vz*=g;b.vx+=(this.rnd()-.5)*i*.12;b.vz+=(this.rnd()-.5)*i*.12;if(i>1.8)this.emit('bounce',{p:i,x:b.x,z:b.z})}else b.vy=0}}
  else if(v>0){const n=max(0,v-(2.1+.0055*v*v)*dt)/v;b.vx*=n;b.vz*=n}
  b.x+=b.vx*dt;b.z+=b.vz*dt;
  // 馬体に当たる
  for(const h of this.hs){if(!h.on||b.y>1.25||(b.ig>0&&b.igH===h.id))continue;const[l,r]=this.rel(h);if(abs(l)<.85&&abs(r)<.24){const c=cos(h.h),s=sin(h.h);let vl=b.vx*c+b.vz*s,vr=-b.vx*s+b.vz*c;const e=r>=0?1:-1,rel=hypot(vl-h.v,vr);vl=h.v+(vl-h.v)*(abs(r)>.1?.45:-.15);vr=e*max(1.6,abs(vr)*.4);b.vx=vl*c-vr*s;b.vz=vl*s+vr*c;b.vy*=.4;const q=e*.26-r;b.x+=-s*q;b.z+=c*q;b.ig=.12;b.igH=h.id;if(rel>5)this.emit('leg',{x:b.x,z:b.z,p:rel})}}
  if(this.st!=='play')return;
  for(const gx of[-F.L,F.L])for(const gz of[-F.GOAL,F.GOAL]){const dx=b.x-gx,dz=b.z-gz,d=hypot(dx,dz);if(d<.19&&b.y<5){const nx=dx/(d||1),nz=dz/(d||1),vn=b.vx*nx+b.vz*nz;if(vn<0){b.vx-=1.5*vn*nx;b.vz-=1.5*vn*nz;this.emit('post',{x:gx,z:gz})}}}
  if(abs(b.z)>F.W){if(b.y<.30&&abs(pz)<=F.W){b.z=sign(b.z)*(F.W-.01);b.vz*=-.42;b.vx*=.8;if(abs(b.vz)>1)this.emit('board',{x:b.x,z:b.z,p:abs(b.vz)})}else if(this.guest)return;else if(this.drill){this.emit('out',{});if(this.tut){b.z=sign(b.z)*(F.W-.02);b.vx=b.vz=0}else this.practiceBall();return}else{this.emit('out',{kind:'side'});this.dead('throwin',{x:b.x,z:sign(b.z)*F.W});return}}
  if(this.guest)return;
  if(abs(b.x)>F.L&&abs(px)<=F.L){const e=sign(b.x),k=(e*F.L-px)/(b.x-px||1),z=pz+(b.z-pz)*k,T=this.dir[0]===e?0:1;
   if(abs(z)<F.GOAL)return this.score_(this.o.mode==='practice'?0:T);if(this.drill){this.emit('out',{});if(!this.tut)this.prReset=1.2;b.x=e*F.L*1.0001;return}
   if(b.lt===T||b.lt<0){this.emit('out',{kind:'hitin',team:1-T});this.dead('hitin',{x:e*(F.L-.3),z:abs(z)<8?sign(z||1)*8:clamp(z,-F.W+4,F.W-4),team:1-T})}else{this.emit('out',{kind:'safety',team:T});this.dead('pen',{x:e*(F.L-60*YD),z:clamp(z,-F.W+8,F.W-8),team:T,yd:60})}}}
 collide(dt){const H=this.hs;this.fcd=(this.fcd||0)-dt;for(let i=0;i<8;i++)for(let j=i+1;j<8;j++){const a=H[i],b=H[j];if(!a.on||!b.on||hypot(a.x-b.x,a.z-b.z)>2.6)continue;let m=0,nx=0,nz=0;for(const p of[.72,-.05,-.75])for(const q of[.72,-.05,-.75]){const dx=b.x+cos(b.h)*q-a.x-cos(a.h)*p,dz=b.z+sin(b.h)*q-a.z-sin(a.h)*p,d=hypot(dx,dz)||.01,o=.80-d;if(o>m){m=o;nx=dx/d;nz=dz/d}}if(m<=0)continue;
   const avx=cos(a.h)*a.v,avz=sin(a.h)*a.v,bvx=cos(b.h)*b.v,bvz=sin(b.h)*b.v,cl=(avx-bvx)*nx+(avz-bvz)*nz,an=abs(wrap(a.h-b.h)),k=m*.5;const pa=.5+clamp((b.v-a.v)*.03,-.2,.2);if(!a.net){a.x-=nx*m*pa;a.z-=nz*m*pa}if(!b.net){b.x+=nx*m*(1-pa);b.z+=nz*m*(1-pa)}
   if(an<.8||an>PI-.35&&cl<4){if(!a.net)a.v*=1-.25*dt;if(!b.net)b.v*=1-.25*dt;if(cl>.6)this.emit('bump',{a:a.id,b:b.id,p:cl,ride:true})}
   else if(cl>0){const f=min(.6,cl*.05);const fa=max(0,cos(a.h)*nx+sin(a.h)*nz),fb=max(0,-cos(b.h)*nx-sin(b.h)*nz);if(!a.net)a.v*=1-f*fa;if(!b.net)b.v*=1-f*fb;if(cl>2)this.emit('bump',{a:a.id,b:b.id,p:cl});
    if(cl>8.5&&!this.guest&&this.o.fouls&&this.st==='play'&&a.team!==b.team&&this.fcd<=0&&an>.95)this.foul(a,b)}}}
 foul(a,b){const B=this.ball;let lx=B.vx,lz=B.vz;if(hypot(lx,lz)<3){lx=B.x-(B.ox??B.x-1);lz=B.z-(B.oz??B.z)}const L=atan2(lz,lx),dv=h=>abs(sin(wrap(h.h-L)))+hypot(h.x-B.x,h.z-B.z)*.012;const o=dv(a)>dv(b)?a:b,v=o===a?b:a;this.fcd=6;const T=v.team,g=this.dir[T]*F.L,d=hypot(g-B.x,B.z);let x=B.x,z=clamp(B.z,-F.W+6,F.W-6),yd=0;
  if(d<50){yd=30;x=g-sign(g)*30*YD;z=0}else if(d<75){yd=40;x=g-sign(g)*40*YD;z=0}else if(d<100){yd=60;x=g-sign(g)*60*YD;z=0}else x=clamp(x,-F.L+12,F.L-12);this.emit('foul',{by:o.id,on:v.id,team:T,yd});this.dead('pen',{x,z,team:T,yd},3)}
 // ── NPC ──
 pred(t){const b=this.ball,v=hypot(b.vx,b.vz);if(v<.2)return[b.x,b.z];const k=3.6,ts=min(t,v/k),d=v*ts-.5*k*ts*ts;return[b.x+b.vx/v*d,clamp(b.z+b.vz/v*d,-F.W+.5,F.W-.5)]}
 eta(h){const b=this.ball,sp=9.5*(h.vk||1)+2;let t=hypot(b.x-h.x,b.z-h.z)/sp;for(let i=0;i<3;i++){const p=this.pred(t);t=hypot(p[0]-h.x,p[1]-h.z)/sp}const p=this.pred(t);return t+abs(wrap(atan2(p[1]-h.z,p[0]-h.x)-h.h))*.55}
 seek(h,x,z,sp,al){const d=hypot(x-h.x,z-h.z);let e=d<3&&al!=null?wrap(al-h.h):wrap(atan2(z-h.z,x-h.x)-h.h);const q=abs(e)>.9?min(sp,max(4.5,sp*.55)):sp;
  let br=0;if(h.team<2)for(const o of this.hs){if(o===h||!o.on)continue;const[l,r]=this.rel(h,o.x+cos(o.h)*o.v*.45,o.z+sin(o.h)*o.v*.45);const rng=2.5+h.v*.75;if(l>0&&l<rng&&abs(r)<1.9){const ad=abs(wrap(o.h-h.h));if(ad>.55){e+=(r>=0?-1:1)*(1-l/rng)*1.1;if(l<rng*.75)br=1}else if(o.team===h.team&&l<4)e+=(r>=0?-1:1)*.3}}
  h.steer=clamp(e*2.3,-1,1);const T=br?min(q,4):q;h.sprint=T>9.6*(h.vk||1);const vm=h.sprint?15.6*(h.vk||1):9.6*(h.vk||1);h.thr=h.v>T+2.2?-min(1,(h.v-T)*.16):T<.3?(h.v>.5?-.6:0):clamp(T/vm,0,1)}
 think(dt){const b=this.ball,S=SKILL[this.o.skill];if(this.st==='ready'){if(this.kind!=='throwin'&&!this.isH(this.hs[this.taker])){const h=this.hs[this.taker];if(this.rt>1.6){this.seek(h,b.x+sin(h.h)*1.0+cos(h.h)*4,b.z-cos(h.h)*1.0+sin(h.h)*4,6.5);this.aiSwing(h,S,dt)}}return}
  this.tt=(this.tt||0)-dt;if(this.tt<=0){this.tt=.12;for(const T of[0,1]){const M=this.hs.filter(h=>h.on&&h.team===T);M.forEach(h=>{const H=h.id===this.me||h.net;h.vk=H?1:S.v*(T===0&&!this.vs?1.04:1);h._e=this.eta(h)*(H?.72:1)*(h.ai.role==='A'?.82:1)});M.sort((p,q)=>p._e-q._e);M.forEach((h,i)=>h.ai.role=i?'':'A');let k=0;this.at=this.at||[];this.at[T]=M[0];M.slice(1).sort((p,q)=>p.pos-q.pos).forEach(h=>h.ai.role='WSB'[k++])}
   for(const h of this.hs){if(!h.on)continue;const D=this.dir[h.team],a=h.ai,op=this.at[1-h.team],def=op._e<this.at[h.team]._e-.3;a.al=b.vx*D>4||!def?(D>0?0:PI):(D>0?PI:0);
    if(a.role==='W'){if(def&&op){a.tx=op.x+cos(op.h)*op.v*.7;a.tz=op.z+sin(op.h)*op.v*.7+(h.z>op.z?1.1:-1.1);a.sp=15;a.al=op.h}else{a.tx=clamp(b.x+D*34,-F.L+8,F.L-8);a.tz=clamp(b.z*.6+(h.z>b.z?15:-15),-F.W+6,F.W-6)}}
    else if(a.role==='S'){a.tx=b.x-D*17;a.tz=b.z*.85+(h.z>b.z?6:-6)}else if(a.role==='B'){a.tx=b.x*.55-D*F.L*.45;a.tz=b.z*.5}
    if(a.role!=='A'&&!(a.role==='W'&&def)){a.tx=clamp(a.tx,-F.L+4,F.L-4);const d=hypot(a.tx-h.x,a.tz-h.z);a.sp=d>26?14:d>9?9:d>3.5?5:1.5}}}
  for(const h of this.hs){if(!h.on||this.isH(h))continue;const a=h.ai;if(a.role==='A')this.attack(h,S);else this.seek(h,a.tx,a.tz,a.sp,a.al);this.aiSwing(h,S,dt)}}
 attack(h,S){const b=this.ball,D=this.dir[h.team];let t=hypot(b.x-h.x,b.z-h.z)/max(7,h.v+1);let p=this.pred(t);t=hypot(p[0]-h.x,p[1]-h.z)/max(7,h.v+1);p=this.pred(t);const d=hypot(p[0]-h.x,p[1]-h.z),to=atan2(p[1]-h.z,p[0]-h.x),u=atan2(-p[1],D*F.L-p[0]),dl=wrap(u-to),bs=hypot(b.vx,b.vz);let ta=to;
  if(d>9&&abs(dl)<1.9){const k=min(d*.38,13);const qx=p[0]-cos(u)*k,qz=p[1]-sin(u)*k;ta=atan2(qz-h.z,qx-h.x);if(d<k*1.2)ta=to}
  const off=d<9?1.0:1.0*min(1,14/d);let tx=p[0],tz=p[1];if(ta!==to&&d>9){tx=h.x+cos(ta)*d;tz=h.z+sin(ta)*d}const r=-1;tx+=-sin(to)*r*off+cos(to)*(d<9?2.5:0);tz+=cos(to)*r*off+sin(to)*(d<9?2.5:0);
  this.seek(h,tx,tz,d>22?15:clamp(bs+4.5+d*.42,6.5,14))}
 aiSwing(h,S,dt){const s=h.sw,b=this.ball,a=h.ai;a.cd-=dt;if(s.auto||a.cd>0||b.y>1.2||b.held)return;const T=.24,vx=b.vx-cos(h.h)*h.v,vz=b.vz-sin(h.h)*h.v,[l,r]=this.rel(h,b.x+vx*T,b.z+vz*T);if(l<.0||l>1.7||abs(r)>1.95||abs(r)<.2)return;
  if(this.rnd()<S.miss&&this.st==='play'){a.cd=.7;return}const D=this.dir[h.team];let u=atan2((this.rnd()-.5)*4-b.z,D*F.L-b.x);if(hypot(D*F.L-b.x,b.z)>85){const m=this.hs.filter(q=>q.on&&q.team===h.team&&q!==h&&(q.x-b.x)*D>12)[0];if(m&&this.rnd()<.45)u=atan2(m.z+sin(m.h)*m.v-b.z,m.x+cos(m.h)*m.v+D*5-b.x)}
  let e=wrap(u-h.h)+(this.rnd()+this.rnd()-1)*S.err*1.6,m=1;if(abs(e)>1.75){m=-1;e=wrap(PI-e)}e=clamp(e,-1.1,1.1);const g=hypot(D*F.L-b.x,b.z);s.side=r>=0?1:-1;s.auto={m,yaw:e,om:(g<45?10.5:13.5)*S.pw*(.85+.3*this.rnd())};a.cd=S.cd*(.7+.6*this.rnd());h.sw.idle=0}
}
