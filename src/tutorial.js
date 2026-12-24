// チュートリアル: 手順の一覧(PARTS)と、それを順に進める Tutorial。描画や入力は main.js から渡される ctx 経由で使う
import * as THREE from 'three';
import {F} from './sim.js';
const {sin,cos,PI,abs,min,max,atan2,hypot}=Math,wrap=a=>{a=(a+PI)%(2*PI);if(a<0)a+=2*PI;return a-PI};
const EASY={v:1,err:0,miss:0,cd:1.2,pw:.8};
const RID=[4,7];
// 一定速度でまっすぐ走らせる
const go=(h,v,a)=>{const e=a==null?0:wrap(a-h.h);h.steer=max(-1,min(1,e*3));h.thr=v>0?1:h.v>.2?-1:0;h.sprint=v>9;if(v>0)h.v+=(v-h.v)*.05};
const cruise=v=>h=>go(h,v,h.a0);
const chase=T=>(h,dt)=>{T.sim.attack(h,EASY);T.sim.aiSwing(h,EASY,dt)};
// 味方の配置: 1番〜4番
const POS=[[34,-13],[13,9],[-10,-5],[-36,4]];

export const PARTS={
basic:{n:'基礎編',end:{h:'基礎編 修了',p:'馬に乗り、球を追い、自分でゴールを決めました。これだけで試合に出られます。',l:['走る: W、全速力は Shift+W','曲がる: A / D、止まる: S','打つ: 球の近くでクリック','黄色い矢印が、いま攻めるゴール'],b:'戦術編へ進む'},steps:[
 {id:'intro',t:'ポロは、馬に乗って球を打つ4対4の球技',d:'右手に持つ長い木づち「マレット」で球を打ち、相手ゴールの2本の柱の間に通せば1点です。柱の間なら、高さは問いません。',info:1,
  setup(T){T.park();const h=T.put(2,F.L-50,11,-.12,9);T.ball(F.L-36,8);h.script=chase(T);T.s.n=0},
  tick(T){const b=T.sim.ball;if(T.s.g||T.t-(T.s.t0||0)>9){T.s.w=(T.s.w||0)+T.dt;if(T.s.w>2.2){T.s.g=0;T.s.w=0;T.s.t0=T.t;const h=T.put(2,F.L-50,11,-.12,9);T.ball(F.L-36,8);h.script=chase(T)}}T.cam([F.L-31+T.t*.25,3.4,-13],[F.L-7,1.8,3],50)},
  ev(T,e){if(e.t==='goal')T.s.g=1}},
 {id:'walk',t:'まず、馬を前へ進める',d:'あなたは青チームの2番です。押している間、馬は常歩から駈歩へと速くなります。',k:'W を押し続ける',cut:1,
  setup(T){T.me(-70,0,0,0);T.noBall()},tick(T,h){T.bar(h.v/6);return h.v>6}},
 {id:'turn',t:'左右に曲がる',d:'速いほど大回りになります。曲がりきれないときは W を離して減速します。',k:'A / D で光る輪を2つ通る',
  setup(T,h){const c=cos(h.h),s=sin(h.h),g=(l,r)=>{const x=max(-F.L+15,min(F.L-15,h.x+c*l-s*r)),z=max(-F.W+12,min(F.W-12,h.z+s*l+c*r));return[x,z]};T.s.G=[g(30,-9),g(62,9)];T.s.k=0;T.gate(...T.s.G[0])},
  tick(T,h){const g=T.s.G[T.s.k];if(hypot(h.x-g[0],h.z-g[1])<4.4){T.s.k++;T.ding();if(T.s.k<2)T.gate(...T.s.G[1]);else T.gate(null)}T.bar(T.s.k/2);return T.s.k>1},hint:[14,'輪を通り過ぎたら、S で減速してから向きを変えると楽です。']},
 {id:'run',t:'全速力で走り、止まる',d:'全速力は馬の体力を使います。左下の白い棒が体力で、力を抜くと回復します。',k:'Shift と W を押して時速45km',cut:1,
  setup(T){T.me(-105,0,0,3);T.noBall()},tick(T,h){if(!T.s.f){T.bar(h.v/12.5);if(h.v>12.5){T.s.f=1;T.ding();T.task('S を押して止まる')}else if(h.x>95)T.retry('もう一度、Shift と W を同時に')}else{T.bar(1-h.v/12.5);return h.v<.4}}},
 {id:'hit',t:'球を打つ',d:'馬を球へ向けて走らせます。球のまわりに輪が出たら、打てる距離です。あとは自動でマレットを振ります。',k:'輪が出たら、左クリック',cut:1,
  setup(T){T.me(-78,0,0,0);T.ball(-46,1)},tick(T,h){if(T.s.hit){T.s.w=(T.s.w||0)+T.dt;return T.s.w>1.5}T.lost(h)},ev(T,e){if(e.t==='hit'&&e.id===1)T.s.hit=1},hint:[13,'W で球へ走り、輪が見えている間にクリックします。']},
 {id:'goal',t:'ゴールを決める',d:'黄色い矢印の下が、攻めるゴールです。クリックで打つと、ゴールの方向をねらいます。',k:'球へ走り、打って柱の間へ通す',cut:1,
  setup(T){T.me(F.L-74,10,-.12,3);T.ball(F.L-46,6)},tick(T,h){if(T.s.g){T.s.w=(T.s.w||0)+T.dt;return T.s.w>1.8}T.lost(h)},ev(T,e){if(e.t==='goal')T.s.g=1;if(e.t==='out')T.retry('惜しい。もう一度')}},
 {id:'solo',t:'自陣から、一人で運んでゴール',d:'1回では届きません。打つ、追いかける、また打つ。これがポロの基本の流れです。',k:'何回打ってもよいので、ゴールする',cut:1,
  setup(T){T.me(-82,-14,.12,3);if(T.s.near){T.me(F.L-80,-12,.1,3);T.ball(F.L-52,-9)}else T.ball(-58,-11)},
  tick(T,h){if(T.s.g){T.s.w=(T.s.w||0)+T.dt;return T.s.w>2}},ev(T,e){if(e.t==='goal')T.s.g=1;if(e.t==='out')T.retry('外れました。ゴールの手前からもう一度',{near:1})},hint:[25,'球が遠くへ行ったら、Shift と W で追いかけます。白い矢印が球の方向です。']},
 {id:'flow',t:'試合の流れ',d:'試合は「チャッカー」という7分の区切りで進み、正式には6回行います（このゲームは1回）。ゴールが決まるたびに、攻める向きが入れ替わります。迷ったら黄色い矢印を見てください。',info:1,cut:1,
  setup(T){T.park();T.noBall();for(let i=0;i<8;i++){const s=i<4?-1:1,h=T.put(i,s*(12+(i%4)*9),(i%4*2-3)*5,s<0?0:PI,1.6);h.a0=h.h;h.script=cruise(T.t<30?1.6:0)}},tick(T){for(const h of T.sim.hs)if(T.t>9)h.script=cruise(0);T.cam([-10+T.t*.4,24,50],[2,0,0],50)}},
]},
tactics:{n:'戦術編',end:{h:'戦術編 修了',p:'ラインを守り、相手を押し出し、味方へつなぐ。4対4の試合で試してみましょう。',l:['4人全員で球を追わず、番号の役割を守る','球の道筋（ライン）の前を横切らない','相手とは並走して、肩で押し出す','前に味方がいれば、任せて次の位置へ'],b:'4対4の試合をする'},steps:[
 {id:'pos',t:'番号ごとに役割がある',d:'1番は攻めの先頭。2番は攻めながら球を奪う役。3番はチームの司令塔。4番は最後の守り。4人全員が球へ集まると、抜かれたときに誰も守れません。',info:1,
  setup(T){T.park();T.noBall();POS.forEach((p,i)=>{const h=T.put(i,p[0]-8,p[1],0,1.6);h.a0=0;h.script=cruise(1.6)})},
  tick(T){if(T.t>10)for(let i=0;i<4;i++)T.sim.hs[i].script=cruise(0);T.cam([-12,34,56],[-3,0,4],50);['1番 攻めの先頭','2番 あなた','3番 司令塔','4番 守り'].forEach((s,i)=>{const h=T.sim.hs[i];T.tag(i,s,h.x,3.2,h.z)})}},
 {id:'swing',t:'自分で振って打つ',d:'クリックせずマウスを前へ振ると、その動きがそのままスイングになります。速く振るほど強く、左右に傾けるとその向きへ飛びます。',k:'球の横で、マウスを前へさっと振る',cut:1,
  setup(T){T.me(-66,0,0,0);T.ball(-36,1)},tick(T,h){if(T.s.hit){T.s.w=(T.s.w||0)+T.dt;return T.s.w>1.4}T.lost(h)},
  ev(T,e){if(e.t==='hit'&&e.id===1){if(e.auto)T.retry('いまのは自動です。クリックせずに振ってみましょう');else T.s.hit=1}},hint:[16,'輪が出てから振れば間に合います。難しければ N で先へ進めます。']},
 {id:'back',t:'バックハンドで守る',d:'球が自分のゴールへ向かっています。引き返す時間はありません。追いついて、後ろへ打ち返します。攻めるゴールが背中側なら、クリックで自動的にバックハンドになります。',k:'球に追いつき、クリックで打ち返す',cut:1,
  setup(T){T.me(-20,3,PI,6);T.ball(-42,2,-6,0)},tick(T,h){if(T.s.hit){T.s.w=(T.s.w||0)+T.dt;return T.s.w>1.6}if(h.x<-F.L+4)T.retry('抜かれました。もう一度')},
  ev(T,e){if(e.t==='hit'&&e.id===1){if(T.sim.ball.vx>0)T.s.hit=1;else T.retry('自分のゴール側へ飛びました。クリックで打ちましょう')}if(e.t==='goal'||e.t==='out')if(!T.s.hit)T.retry('抜かれました。もう一度')}},
 {id:'line',t:'球の道筋「ライン」',d:'球が進む道筋をラインと呼びます。ラインに沿って走る選手が優先です。',info:1,cut:1,
  setup(T){T.park();T.s.p=-1;T.s.c=99},
  tick(T){const s=T.s,S=T.sim,b=S.ball,A=S.hs[0],R=S.hs[RID[0]];s.c+=T.dt;
   if(s.p<0||s.c>(s.p?6.4:6)){s.p=s.p===0?1:0;if(s.p)s.seen=1;s.c=0;s.w=0;T.put(RID[0],-27,-1,0,9);T.ball(-15,0,9,0);if(s.p===0){const a=1.05;T.put(0,6.5-cos(a)*27,-sin(a)*27,a,9)}else T.put(0,-28,-11,.0,9.6);T.desc(s.p?'よい例。青は横から合流し、同じ向きに並んで走っています。これなら反則になりません。':'悪い例。赤がラインに沿って走る前を、青が横切ります。危険なので反則になり、相手にフリーヒットが与えられます。');T.line(-40,60,0)}
   if(s.p===0){if(s.c<2.95){go(R,9,0);go(A,9,1.05);b.vx=9;b.vz=0}else{if(!s.w){s.w=1;T.whistle();T.msg('反則','ラインの前を横切った',2.4)}go(R,0);go(A,0,1.05)}}
   else{go(R,s.c<5.6?9:0,0);const tz=min(-1.95,-11+s.c*3.4),dx=R.x-.6-A.x;go(A,s.c<5.6?9+max(-1,min(1.5,dx)):0,atan2((tz-A.z)*1.2+(tz<-1.95?3.4:0),9));b.vx=s.c<5.6?9:b.vx;b.vz=0}
   T.tag(0,s.p?'青 並走':'青 横切る',A.x,3.1,A.z);T.tag(1,'赤 優先',R.x,3.1,R.z);T.cam([-6+min(s.c,6)*2.6,17,30],[-2+min(s.c,6)*3,0,-4],48)}},
 {id:'ride',t:'並走して押し出す「ライドオフ」',d:'横切るのは反則でも、並んで肩を押し当てるのは正当な守りです。赤の横に並び、赤のいる側へ曲がるキーで体を寄せて、ラインから外へ押し出します。',k:'赤の馬に並び、体を寄せて押し続ける',cut:1,
  setup(T){T.me(-108,3.4,0,8);const r=T.put(RID[0],-106,0,0,8);T.ball(-96,0,8,0);T.line(-120,120,0);T.s.c=T.s.c||0;
   r.script=h=>{const m=T.sim.hs[1],[l,q]=T.sim.rel(h,m.x,m.z);h.vv=hypot(l,q)<30?max(2.5,min(14,m.v+l*.9)):4;go(h,h.vv,T.s.on?(q>0?-.10:.10):atan2(-h.z,16));h.v+=(h.vv-h.v)*.02}},
  tick(T,h){const r=T.sim.hs[RID[0]],b=T.sim.ball,[l,q]=T.sim.rel(r,h.x,h.z);T.s.on=abs(l)<2.4&&abs(q)<1.7&&abs(wrap(h.h-r.h))<.8;if(T.s.on){T.s.c+=T.dt;r.z-=(q>0?1:-1)*T.dt*.9}T.eye={x:max(r.x,h.x)+3.6,z:r.z,y:1.5,held:false};b.x=max(b.x,r.x+7);b.vx=r.v;b.vz=0;b.z=0;T.tag(0,'赤 相手',r.x,3.1,r.z);T.bar(T.s.c/1.8);
   if(T.s.c>1.8)return true;if(max(h.x,r.x)>F.L-22)T.retry('その調子。続きから',{c:T.s.c})},hint:[12,'赤はあなたの速さに合わせます。W で走りながら、赤のいる側へ軽く曲がり続けます。']},
 {id:'pass',t:'前の味方へつなぐ',d:'打った自分が全部追う必要はありません。前に味方がいれば、球を送って任せます。このチュートリアルでは、クリックで3番の方向へ打ちます。',k:'球を打って、前の3番へ送る',cut:1,
  setup(T){T.me(-36,8,0,3);T.ball(-8,7);const h=T.put(2,46,-10,0,2);h.a0=0;h.script=cruise(2);T.sim.aimAt=h},
  tick(T,h){const m=T.sim.hs[2];T.tag(0,'3番 味方',m.x,3.1,m.z);if(T.s.g){T.s.w=(T.s.w||0)+T.dt;return T.s.w>1.6}if(T.s.hit){T.s.a=(T.s.a||0)+T.dt;if(T.s.a>16)return true}else T.lost(h)},
  ev(T,e){if(e.t==='hit'&&e.id===1&&!T.s.hit){T.s.hit=1;T.sim.hs[2].script=chase(T);T.task('3番に任せて、ゴールへ走る')}if(e.t==='hit'&&e.id===2&&!T.s.r){T.s.r=1;T.msg('パス成功','3番が引き継ぎました',1.6)}if(e.t==='goal')T.s.g=1;if(e.t==='out'){if(T.s.r)T.s.g=1;else T.retry('もう一度')}}},
 {id:'restart',t:'球が外に出たら',d:'長い辺の外へ出たら、審判が両チームの間に投げ入れます。ゴール側の線から出たときは、攻める側が出せば守る側の打ち出し、守る側が出せば攻める側に60ヤードのフリーヒットです。',info:1,cut:1,
  setup(T){T.park();T.noBall();T.line(-F.L,F.L,-F.W,'#ffd76a');T.line(-F.W,F.W,F.L,'#ff8f7a',1)},tick(T){T.cam([F.L-62+T.t*.3,34,52],[F.L-22,0,-16],56);T.tag(0,'長い辺: 投げ入れ',F.L-48,2,-F.W);T.tag(1,'ゴール側の線',F.L,2,-26)}},
 {id:'game',t:'2対2の実戦',d:'味方は4番。習ったことを使って、1点取りましょう。反則や打ち出しも本番と同じです。',k:'90秒以内にゴールする',cut:1,real:1,
  setup(T){T.real(90)},tick(T){if(T.s.g){T.s.w=(T.s.w||0)+T.dt;return T.s.w>2.4}},ev(T,e){if(e.t==='goal'&&e.team===0)T.s.g=1;if(e.t==='end'){T.s.g=1;T.s.w=2}}},
]}};

export class Tutorial{
 constructor(c,part){this.c=c;this.sim=c.sim;this.part=part;this.P=PARTS[part];this.i=-1;this.ph='run';this.t=0;this.s={};this.done=false;this.camO=null;this.log=[];
  const g=this.g=new THREE.Group;c.scene.add(g);
  this.gm=new THREE.Mesh(new THREE.CylinderGeometry(3.6,3.6,2.6,48,1,true),new THREE.MeshBasicMaterial({color:'#ffd76a',transparent:true,opacity:.28,side:2,depthWrite:false}));this.gm.position.y=1.3;
  this.gr=new THREE.Mesh(new THREE.RingGeometry(3.35,3.7,56).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:'#ffe39a',transparent:true,opacity:.95,depthWrite:false}));this.gr.position.y=.06;this.ln=[];g.add(this.gm,this.gr);this.gm.visible=this.gr.visible=false;
  this.next()}
 get step(){return this.P.steps[this.i]}
 dispose(){this.c.scene.remove(this.g);this.sim.aimAt=null}
 // ── 手順から使う道具 ──
 clearHorses(){for(const h of this.sim.hs){h.on=h.id===1;h.script=null;h.steer=h.thr=0}}
 put(i,x,z,a,v=0){const h=this.sim.hs[i];Object.assign(h,{on:true,x,z,h:a,v,w:0,a:0,lean:0,st:1,script:null});h.sw.auto=null;h.sw.q=0;h.sw.phi=h.sw.tgt=-2.97;h.sw.om=0;h.sw.mode=1;h.ai.cd=0;return h}
 me(x,z,a,v){this.put(1,x,z,a,v);this.sim.freeze=false;this.c.recam()}
 park(){this.put(1,-F.L-14,F.W+4,0,0);this.sim.freeze=true}
 ball(x,z,vx=0,vz=0){this.c.ball(true);Object.assign(this.sim.ball,{x,z,y:F.BR,vx,vy:0,vz,held:false,ig:0,last:-1,lt:-1,ox:x,oz:z})}
 noBall(){this.ball(0,0);this.sim.ball.held=true;this.c.ball(false)}
 gate(x,z){this.gt=x==null?null:[x,z];for(const m of[this.gm,this.gr]){m.visible=x!=null;if(x!=null){m.position.x=x;m.position.z=z}}}
 line(a,b,c,col='#ffffff',v){const m=new THREE.Mesh(new THREE.PlaneGeometry(b-a,.42).rotateX(-PI/2),new THREE.MeshBasicMaterial({color:col,transparent:true,opacity:.7,depthWrite:false}));if(v){m.rotation.y=PI/2;m.position.set(c,.07,(a+b)/2)}else m.position.set((a+b)/2,.07,c);for(const l of this.ln)if(l.position.distanceTo(m.position)<.1){this.g.remove(l)}this.ln.push(m);this.g.add(m)}
 cam(p,t,f){this.camO={p,t,f}}
 tag(i,s,x,y,z){this.tags[i]={s,x,y,z}}
 bar(x){this.pr=max(0,min(1,x))}
 task(s){this.k=s;this.c.panel(this)}desc(s){this.dd=s;this.c.panel(this)}
 ding(){this.c.ding()}whistle(){this.c.whistle()}msg(...a){this.c.msg(...a)}
 lost(h){const b=this.sim.ball,[l]=this.sim.rel(h);if(!h.sw.auto&&!(h.sw.q>0)&&hypot(b.x-h.x,b.z-h.z)>9&&l<-5)this.retry('通り過ぎました。もう一度')}
 real(sec){const S=this.sim;for(const h of S.hs){h.on=[1,3,5,7].includes(h.id);h.script=null}S.ump.on=true;S.real=true;S.freeze=false;S.score[0]=S.score[1]=0;S.clock=sec;S.st='play';S.dir=[1,-1];S.fd=0;this.c.ball(true);S.setup('throwin',{x:0,z:0},true)}
 // ── 進行 ──
 retry(s,keep){if(this.ph!=='run')return;this.ph='re';this.w=0;this.keep=keep||{};this.msg(s,'',1.6)}
 next(){if(this.ph==='cut')return;const n=this.P.steps[this.i+1];if(!n){this.done=true;return}this.ph='cut';this.w=n.cut?0:9;if(n.cut)this.c.fade(1)}
 skip(){if(this.ph==='run'||this.ph==='ok'){this.next()}}
 advance(){if(this.step?.id==='line'&&this.ph==='run'&&!this.s.seen){if(this.t>.7&&this.s.p===0)this.s.c=99;return}if(this.step?.info&&this.ph==='run'&&this.t>(this.step.hold||.7)){this.next();return}}
 enter(keep){const s=this.step,S=this.sim;for(const l of this.ln)this.g.remove(l);this.ln=[];this.gate(null);this.camO=null;this.tags=[];this.s={...keep};this.pr=null;S.aimAt=null;S.score[0]=S.score[1]=0;this.eye=null;S.real=false;S.ump.on=false;S.st='play';S.fd=0;S.dirNext=null;S.dir=[1,-1];S.input.click=0;if(s.cut||!this.t0){this.clearHorses()}S.freeze=!!s.info;this.k=s.k;this.dd=s.d;this.ph='run';s.setup(this,S.hs[1]);if(!keep){this.t=0;this.hs=false}this.t0=1;this.c.panel(this);this.c.fade(0)}
 onEvent(e){if(this.ph==='run'||this.ph==='re'&&0)this.step?.ev?.(this,e)}
 update(dt){this.dt=dt;const h=this.sim.hs[1];
  if(this.ph==='cut'){this.w+=dt;if(this.w>.38){if(this.i>=0)this.log.push([this.step.id,+this.t.toFixed(1)]);this.i++;this.enter()}return}
  if(this.ph==='re'){this.t+=dt;this.w+=dt;if(this.w>1)this.c.fade(1);if(this.w>1.4)this.enter(this.keep);return}
  this.t+=dt;this.tags=[];const s=this.step;
  if(this.ph==='ok'){this.w+=dt;if(s.info||this.camO)s.tick(this,h);if(this.w>1.1)this.next();return}
  if(s.tick(this,h)&&this.ph==='run'){this.ph='ok';this.w=0;this.pr=this.pr==null?null:1;this.ding();if(!s.real)this.msg('できました','',1.1);return}
  if(this.gt)this.tag(3,'ここへ',this.gt[0],3.2,this.gt[1]);
  if(s.hint&&!this.hs&&this.t>s.hint[0]&&this.ph==='run'){this.hs=true;this.desc(s.hint[1])}}
}
