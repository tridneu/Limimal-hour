// Peer-side referee. There is no game server on GitHub Pages, so every player independently re-checks every other
// player's movement against the same physics limits and the same level geometry, and ignores anyone who breaks them.
import {PHYS} from './locomotion.js';
const LIM=Object.freeze({speed:(PHYS.maxRun+PHYS.rush)*1.2,rise:PHYS.maxJump*1.35,fall:PHYS.maxFall*1.15,reach:PHYS.arm+.35,tele:3.2,pose:45,burst:140,event:12,kick:10,decay:.35,pen:-.1});
const BAN='bk_bans_v1';const bans=()=>{try{return JSON.parse(localStorage.getItem(BAN)||'{}')}catch{return{}}};
export const isBanned=id=>{const b=bans()[id];return !!b&&b>Date.now()};
export const ban=(id,h=6)=>{try{const b=bans();b[id]=Date.now()+h*36e5;localStorage.setItem(BAN,JSON.stringify(b))}catch{}};
export const FIELDS=26; // seq,time,level,flags, head xyz quat, left xyz quat, right xyz quat, spare
export class Guard{
  constructor(id,name){this.id=id;this.name=name;this.score=0;this.why={};this.last=null;this.tk=LIM.burst;this.ev=LIM.event;this.tt=0;this.grace=0;this.solid=0;this.air=0;this.clock=null;this.out=false;this.votes=new Set();this.contact=0;this.lp=null;this.miss=0;this.owed=0}
  flag(k,w){if(this.out)return;this.score+=w;this.why[k]=(this.why[k]||0)+1;if(this.score>=LIM.kick){this.out=true;this.reason=Object.entries(this.why).sort((a,b)=>b[1]-a[1])[0][0]}}
  allow(s=2.5){this.grace=Math.max(this.grace,performance.now()+s*1000);this.last=null;this.lo=null;this.air=0;this.solid=0}
  tick(dt){this.score=Math.max(0,this.score-LIM.decay*dt);this.tk=Math.min(LIM.burst,this.tk+LIM.pose*dt);this.ev=Math.min(LIM.event,this.ev+4*dt)}
  event(){if(--this.ev<0){this.flag('event flood',1);return false}return true}
  // returns true when the pose may be shown
  pose(a,lv,now=performance.now()){
    if(!(a instanceof Float32Array)||a.length!==FIELDS){this.flag('malformed data',3);return false}for(let i=0;i<FIELDS;i++)if(!Number.isFinite(a[i])||Math.abs(a[i])>1e7){this.flag('malformed data',3);return false}
    if(--this.tk<0){this.flag('packet flood',.15);return false}
    if(a[2]!==lv.n)return false;const [seq,t]=a,h={x:a[4],y:a[5],z:a[6]};
    for(const o of [7,14,21]){const l=Math.hypot(a[o],a[o+1],a[o+2],a[o+3]);if(o<21&&(l<.9||l>1.1)){this.flag('malformed data',2);return false}}
    for(const o of [11,18]){const d=Math.hypot(a[o]-h.x,a[o+1]-h.y,a[o+2]-h.z);if(d>LIM.reach){this.flag('long arms',d>LIM.reach+.6?2:.7);if(d>LIM.reach+1.5)return false}}
    const L=this.last,ok=now<this.grace;if(ok&&this.lp&&this.lp.n===lv.n){const j=Math.hypot(h.x-this.lp.x,h.y-this.lp.y,h.z-this.lp.z);if(j>4.5&&Math.hypot(h.x-lv.spawn.x,h.y-lv.spawn.y,h.z-lv.spawn.z)>6.5)this.flag('teleport',4)}this.lp={n:lv.n,...h};
    // clock check: compare the best-case (least delayed) packet of each 4 s window, so lag spikes never look like a fast clock
    const lead=t-now/1000;if(this.clock===null||ok){this.clock={from:now,max:lead,prev:null,run:0}}else{const k=this.clock;k.max=Math.max(k.max,lead);if(now-k.from>4000){if(k.prev!==null&&k.max-k.prev>.4){if(++k.run>=2)this.flag('speed hack',6)}else k.run=0;k.prev=k.max;k.max=-1e9;k.from=now}}
    if(L&&seq<=L.seq)return false;
    if(L&&!ok){const dt=Math.max(.012,Math.min(1.5,t-L.t)),dx=h.x-L.x,dy=h.y-L.y,dz=h.z-L.z,f=Math.hypot(dx,dz),d=Math.hypot(dx,dy,dz),slack=.35;
      if(d>LIM.tele+LIM.speed*dt&&f>LIM.tele){this.flag('teleport',4);this.last={seq,t,...h,vy:0};return false}
      if(f>LIM.speed*dt+slack)this.flag('speed',.9);if(dy>LIM.rise*dt+slack)this.flag('super jump',.9);
      const w=lv.world,c=w.closest(h.x,h.y,h.z).d;if(c<LIM.pen){this.solid+=dt;if(this.solid>.5){this.flag('no-clip',1.2);this.solid=.3}}else this.solid=Math.max(0,this.solid-dt);
      if(c>.05){const o=this.lo;if(o&&(o.x!==h.x||o.z!==h.z)&&!w.los(o,h,0))this.flag('no-clip',Math.hypot(h.x-o.x,h.z-o.z)>.7?1.2:3.4);this.lo=h}
      // free flight must follow gravity unless something solid or wet is within arm's reach
      let near=w.waterY!=null&&h.y<w.waterY+.6;if(!near)for(const o of [4,11,18])if(w.closest(a[o],a[o+1],a[o+2]).d<.62){near=true;break}if(!near&&(w.closest(h.x,h.y-PHYS.bodyDrop,h.z).d<.6||w.closest(h.x,h.y-1.2,h.z).d<.45))near=true;
      const vy=dy/dt;if(near)this.air=0;else{if(this.air===0)this.vy0=vy;this.air+=dt;if(this.air>Math.max(.9,4.5/lv.g)){if(vy>this.vy0-lv.g*this.air*.45+1&&vy>-LIM.fall*.75)this.flag('flying',2.2);this.air=.01;this.vy0=vy}}}
    this.last={seq,t,...h};return !this.out}
  // host only: every monster hit must be answered with a wound; ignoring them is god mode
  owe(){if(++this.owed>2){this.flag('god mode',4)}}
  paid(){this.owed=0}
  missed(){this.owed=0;if(++this.miss>4){this.flag('god mode',4);this.miss=2}}
}
// monster stream from the host is checked too, so a cheating host cannot fling monsters at people
export class HostGuard{constructor(){this.bad=0;this.last=new Map()}check(i,x,y,z,t,max){const L=this.last.get(i);this.last.set(i,{x,y,z,t});if(!L)return true;const dt=Math.max(.03,t-L.t),d=Math.hypot(x-L.x,z-L.z);if(d>max*dt*2.2+1.2&&d<6){this.bad+=1}else this.bad=Math.max(0,this.bad-.05);return true}}
