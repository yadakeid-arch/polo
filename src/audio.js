// 音はすべてその場で合成（音源ファイルなし）
import {RUN,WALK} from './sounds.js';
const {random,sin,exp,PI,min,max}=Math,ss=(a,b,x)=>{x=min(1,max(0,(x-a)/(b-a)));return x*x*(3-2*x)};
export class Snd{constructor(){this.vol=.8;this.on=false;this.hoof=[];this.H={}}
 start(){if(this.on){this.c.resume();return}try{const c=this.c=new(window.AudioContext||window.webkitAudioContext)();this.on=true;this.m=c.createGain();this.m.gain.value=this.vol;const k=c.createDynamicsCompressor();k.threshold.value=-14;this.m.connect(k);k.connect(c.destination);const sr=c.sampleRate;
  const mk=(d,f)=>{const b=c.createBuffer(1,d*sr|0,sr),a=b.getChannelData(0);let s={l:0,b:0,h:0};for(let i=0;i<a.length;i++)a[i]=f(i/sr,s,i);return b};const n=()=>random()*2-1;
  this.hoof=[0,1,2,3,4].map(i=>mk(.24,(t,s)=>{s.l+=(n()-s.l)*(.05+.012*i);const f=88-14*i*.4;return(sin(2*PI*(f*t-90*t*t))*exp(-t*26)*.95+s.l*exp(-t*38)*3.2+n()*exp(-t*170)*.12)*(1-exp(-t*900))}));
  this.tock=mk(.30,(t)=>(sin(2*PI*940*t)*exp(-t*52)+.7*sin(2*PI*1630*t)*exp(-t*80)+.45*sin(2*PI*410*t)*exp(-t*36)+n()*exp(-t*260)*.8)*.75);
  this.knock=mk(.35,(t,s)=>{s.l+=(n()-s.l)*.2;return(sin(2*PI*190*t)*exp(-t*22)+.6*sin(2*PI*430*t)*exp(-t*34)+s.l*exp(-t*50))*.7});
  this.thud=mk(.4,(t,s)=>{s.l+=(n()-s.l)*.04;return(sin(2*PI*(62*t-40*t*t))*exp(-t*13)+s.l*exp(-t*16)*3)*.8});
  this.swish=mk(.32,(t,s)=>{s.l+=(n()-s.l)*.35;s.b+=(s.l-s.b)*.05;return(s.l-s.b)*sin(PI*min(1,t/.32))**2*.8});
  this.snort=mk(.55,(t,s)=>{s.l+=(n()-s.l)*.22;return s.l*(.6+.4*sin(2*PI*31*t))*sin(PI*min(1,t/.55))**.7*exp(-t*3)*1.3});
  this.bellB=mk(3.2,t=>[1,2.0,2.76,5.4,8.9].reduce((a,p,i)=>a+sin(2*PI*620*p*t)*exp(-t*(1.1+i*1.3))/(i+1.3),0)*.5);
  this.wh=mk(.75,(t,s)=>{const e=min(1,t*40)*min(1,(.75-t)*16);return(sin(2*PI*2750*t+3*sin(2*PI*36*t))+.5*sin(2*PI*2960*t+2*sin(2*PI*36*t))+n()*.15)*e*.4});
  this.clap=mk(3.4,(t,s)=>{if(random()<.0105)s.h=1;s.h*=.988;s.l+=(n()-s.l)*.5;const e=min(1,t*3)*min(1,(3.4-t)*.7);return s.l*s.h*e*.9});
  const loop=(b,fr,q,ty,g)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;const f=c.createBiquadFilter();f.type=ty;f.frequency.value=fr;f.Q.value=q;const G=c.createGain();G.gain.value=g;s.connect(f);f.connect(G);G.connect(this.m);s.start(0,random()*2);return{f,G}};
  const no=mk(4,(t,s)=>{s.l+=(n()-s.l)*.3;return s.l});this.wind=loop(no,500,.4,'lowpass',0);this.cr=loop(no,620,.9,'bandpass',.05);this.cr2=loop(no,1250,1.6,'bandpass',.018);this.br=loop(no,900,1.1,'bandpass',0);this.birds=0;
  const ld=async b64=>{const u=Uint8Array.from(atob(b64),ch=>ch.charCodeAt(0));const b=await c.decodeAudioData(u.buffer);const a=b.getChannelData(0);let i0=0,i1=a.length;while(i0<i1&&Math.abs(a[i0])<2e-3)i0++;while(i1>i0&&Math.abs(a[i1-1])<1e-4)i1--;const X=Math.round(.12*b.sampleRate),L=i1-i0-X,o=c.createBuffer(1,L,b.sampleRate),d=o.getChannelData(0);for(let i=0;i<L;i++){let v=a[i0+i];if(i<X){const t=i/X;v=v*Math.sin(t*PI/2)+a[i1-X+i]*Math.cos(t*PI/2)}d[i]=v}return o};
  Promise.all([ld(RUN),ld(WALK)]).then(([r,w])=>{this.runB=r;this.walkB=w}).catch(()=>{})}catch(e){this.on=false}}
 hush(id){const h=this.H[id];if(h){const t=this.c.currentTime;for(const x of[h.r,h.w]){x.G.gain.setTargetAtTime(0,t,.05)}}}
 // 馬ごとの蹄の音。走りの録音を基本に、かなり遅いときだけ歩きの録音へ切り替える
 horse(id,v,g,pan,dist){if(!this.on||!this.runB)return;const c=this.c,t=c.currentTime;let h=this.H[id];if(!h){const mk=(b)=>{const s=c.createBufferSource();s.buffer=b;s.loop=true;const G=c.createGain();G.gain.value=0;s.connect(G);s.start(0,random()*b.duration);return{s,G}};const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=20000;const p=c.createStereoPanner();h=this.H[id]={r:mk(this.runB),w:mk(this.walkB),f,p};h.r.G.connect(f);h.w.G.connect(f);f.connect(p);p.connect(this.m)}
  const k=ss(1.7,3.2,v),mv=ss(.12,.6,v);h.r.G.gain.setTargetAtTime(g*k*(.55+.45*ss(3,14,v)),t,.08);h.w.G.gain.setTargetAtTime(g*(1-k)*mv*1.7,t,.08);
  h.r.s.playbackRate.setTargetAtTime(min(1.2,max(.78,.78+(v-4)*.036)),t,.15);h.w.s.playbackRate.setTargetAtTime(min(1.15,max(.8,.72+v*.16)),t,.15);
  h.p.pan.setTargetAtTime(max(-1,min(1,pan)),t,.05);h.f.frequency.setTargetAtTime(dist>18?Math.max(500,9000-dist*90):20000,t,.1)}
 play(b,g=1,pan=0,rate=1,lp=0){if(!this.on||!b||g<.004)return;const c=this.c,s=c.createBufferSource();s.buffer=b;s.playbackRate.value=rate;const G=c.createGain();G.gain.value=g;let o=s;if(lp){const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=lp;o.connect(f);o=f}const p=c.createStereoPanner();p.pan.value=max(-1,min(1,pan));o.connect(G);G.connect(p);p.connect(this.m);s.start()}
 setVol(v){this.vol=v;if(this.on)this.m.gain.value=v}
 cheer(k=1){if(!this.on)return;const t=this.c.currentTime;for(const[x,b,p]of[[this.cr,.05,.45],[this.cr2,.018,.26]]){const g=x.G.gain;g.cancelScheduledValues(t);g.setValueAtTime(g.value,t);g.linearRampToValueAtTime(b+p*k,t+.5);g.setTargetAtTime(b,t+1.8,1.6)}this.play(this.clap,.6*k,-.3);if(k>.7)setTimeout(()=>this.play(this.clap,.4,.3,.93),700)}
 tick(v,ph,g){if(!this.on)return;const t=this.c.currentTime,k=min(1,v/16);this.wind.G.gain.setTargetAtTime(k*k*.42,t,.15);this.wind.f.frequency.setTargetAtTime(260+k*1100,t,.2);const e=g>2.3?max(0,sin(2*PI*ph))**2*.055*min(1,g-2.3):0;this.br.G.gain.setTargetAtTime(e,t,.03)}
 mute(b){if(this.on)this.m.gain.setTargetAtTime(b?0:this.vol,this.c.currentTime,.05)}}
