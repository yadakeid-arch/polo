// 2人対戦の通信(PeerJS)。部屋を作った側(ホスト)が球・NPC・審判を受け持つ。馬はそれぞれ自分のPCで動かし、位置を30回/秒で送り合う
import {Peer} from 'peerjs';
const PRE='polo-chukka-',ERR={'peer-unavailable':'その番号の部屋が見つかりません。番号を確かめてください','browser-incompatible':'このブラウザは対戦の通信に対応していません'};
export class Net{
 constructor(cb){this.cb=cb;this.on=false;this.host=false;this.rtt=.08;this.seen=0}
 open(id){const o=window.POLO_PEER||{};return id?new Peer(id,o):new Peer(o)}
 fail(e){if(this.dead)return;const m=ERR[e]||(this.half?'相手のPCと直接つながりませんでした。会社や学校のネットワークでは通信が止められることがあります。別の回線でも試してください':'')||'通信サーバーにつながりません。ネットワークを確かめて、もう一度試してください';this.close();this.cb.lost(m)}
 create(n=0){this.reset();this.host=true;this.code=String(1000+Math.floor(Math.random()*9000));const p=this.peer=this.open(PRE+this.code);this.guard();
  p.on('open',()=>{clearTimeout(this.gt);this.cb.room(this.code)});p.on('error',e=>{if(p!==this.peer)return;if(e.type==='unavailable-id'&&n<8){p.destroy();this.create(n+1)}else if(!this.on)this.fail(e.type)});
  p.on('connection',c=>{if(this.on){c.on('open',()=>{c.send({t:'full'});setTimeout(()=>c.close(),400)});return}this.wire(c)});p.on('disconnected',()=>{if(p===this.peer&&!p.destroyed)try{p.reconnect()}catch{}})}
 join(code){this.reset();this.code=code;const p=this.peer=this.open();this.guard();p.on('open',()=>{this.half=true;this.wire(p.connect(PRE+code,{reliable:true,serialization:'json'}))});p.on('error',e=>{if(p===this.peer&&!this.on)this.fail(e.type)})}
 guard(){clearTimeout(this.gt);this.gt=setTimeout(()=>{if(!this.on)this.fail('timeout')},15000)}
 reset(){this.close();this.dead=false}
 wire(c){this.c=c;c.on('open',()=>{clearTimeout(this.gt);this.on=true;this.seen=performance.now();this.iv=setInterval(()=>{this.send({t:'ping',s:performance.now()});if(performance.now()-this.seen>8000)this.drop()},500);this.cb.joined()});c.on('data',m=>{if(c!==this.c)return;this.seen=performance.now();
   if(m.t==='ping')this.send({t:'pong',s:m.s});else if(m.t==='pong'){const r=(performance.now()-m.s)/1000;this.rtt+=(Math.min(r,.6)-this.rtt)*(r<this.rtt?.35:.12)}else if(m.t==='bye')this.drop();else if(m.t==='full'){this.close();this.cb.lost('その部屋はもう2人そろっています')}else this.cb.data(m)});
  c.on('close',()=>{if(c===this.c)this.gone()});c.on('error',()=>{if(c===this.c)this.gone()})}
 gone(){if(this.on)this.drop();else if(this.host)this.c=null;else this.fail()}
 drop(){if(this.dead)return;const w=this.on;this.close();this.cb.lost(w?'相手との接続が切れました':'部屋に入れませんでした')}
 get lag(){return Math.min(.25,this.rtt/2)}
 get busy(){return(this.c?.dataChannel?.bufferedAmount||0)>65536}
 send(m){if(!this.c||!this.c.open)return;const c=this.c,L=window.POLO_LAG;if(L)setTimeout(()=>c.open&&c.send(m),L*(.85+.3*Math.random()));else c.send(m)}
 close(){if(this.on&&this.c?.open)try{this.c.send({t:'bye'})}catch{}this.dead=true;this.on=false;clearInterval(this.iv);clearTimeout(this.gt);const p=this.peer,c=this.c;this.c=this.peer=null;if(p)setTimeout(()=>{try{c?.close();p.destroy()}catch{}},c?250:0);this.host=false}
}
