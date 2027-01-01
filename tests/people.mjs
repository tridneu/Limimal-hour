// Pretend players for the tests: each pushes off the floor with their own hands in their own way, with human unevenness.
// Palms that are down stay exactly where they are; the body is carried over them.
import * as THREE from '../vendor/three.module.js';
const V=THREE.Vector3,Q=THREE.Quaternion,E=new THREE.Euler(),mod1=x=>((x%1)+1)%1;
export const WAYS={
  // quick short alternating slaps, head low and always looking about
  ann:{cad:v=>.75+.42*v,off:.5,on:.36,w:.24,lift:.17,h:.6,bob:.02,glance:.55,rate:.7,roll:.03,out:.03,pitch:-.05,tilt:.25},
  // gallops: both hands nearly together, long leaps, head high, looks at the floor
  bob:{cad:v=>.45+.2*v,off:.08,on:.3,w:.36,lift:.36,h:.8,bob:.07,glance:.12,rate:.3,roll:.02,out:.1,pitch:-.28,tilt:-.1},
  // limps: the right hand comes late and low, body rolls from side to side
  cat:{cad:v=>.6+.3*v,off:.66,on:.46,w:.3,lift:.24,h:.7,bob:.04,glance:.25,rate:.45,roll:.14,out:.16,pitch:.06,tilt:.5,low:.45}};
export class Person{
  constructor(way,x=0,z=0,yaw=0,rnd=Math.random){this.W=typeof way==='string'?WAYS[way]:way;this.r=rnd;this.p=new V(x,0,z);this.yaw=yaw;this.f=0;this.t=0;this.head=new V();this.hq=new Q();this.L=new V();this.R=new V();this.lq=new Q();this.rq=new Q();this.curl=[.2,.2];this.po=[0,0];this.H=[0,1].map(i=>({s:i?1:-1,p:new V(),from:new V(),down:false,j:0,l:1}));this.sp=0;this.hits=[0,0];this.n=[rnd()*9,rnd()*9,rnd()*9];this.wave=0;this.first=1}
  at(h,f,o){const W=this.W,S=Math.sin(this.yaw),C=Math.cos(this.yaw),l=h.s*W.w;return o.set(this.p.x+S*f-C*l,.045,this.p.z+C*f+S*l)}
  step(dt,v,yaw=this.yaw){const W=this.W,N=this.n;this.t+=dt;this.yaw=yaw;this.sp+=(v-this.sp)*Math.min(1,dt*6);const sp=this.sp,go=sp>.3,cad=W.cad(sp);this.f+=go?dt*cad:0;
    let push=0;this.H.forEach((h,i)=>{const u=mod1(this.f-(i?W.off:0));if(u<W.on)push+=Math.sin(Math.PI*u/W.on)});const k=go?1+.6*(push-W.on*1.273):1;this.p.x+=Math.sin(yaw)*sp*k*dt;this.p.z+=Math.cos(yaw)*sp*k*dt;
    const arm=Math.sqrt(Math.max(.05,.44-(W.h-.28)**2)),reach=Math.min(arm,sp/cad*W.on*.52+.1);this.H.forEach((h,i)=>{const o=i?this.R:this.L,u=mod1(this.f-(i?W.off:0)),lo=i&&W.low?W.low:1;
      if(go){if(u<W.on){if(!h.down){h.down=true;if(h.l<.5)this.at(h,reach,h.p);h.l=1;this.hits[i]++}o.copy(h.p)}else{if(h.down||this.first){h.down=false;h.from.copy(this.first?this.at(h,-reach,o):h.p);h.j=(this.r()-.5)*.1;h.jy=.85+.3*this.r();h.l=0}const e=(u-W.on)/(1-W.on),z=e*e*(3-2*e),b=this.at(h,reach+h.j+sp*(1-e)*(1-W.on)/cad,new V());o.lerpVectors(h.from,b,z);const S=Math.sin(yaw),C=Math.cos(yaw),q=Math.sin(Math.PI*e)*W.out*h.s;o.x-=C*q;o.z+=S*q;o.y+=Math.sin(Math.PI*Math.pow(e,.85))*W.lift*lo*h.jy;if(e>.97)h.p.copy(b).setY(.045)}}
      else{this.at(h,.2,o);o.y=.045;h.p.copy(o);h.down=true;h.l=1;if(this.wave&&i){o.y=W.h+.25+.05*Math.sin(this.t*3);const C=Math.cos(yaw),S=Math.sin(yaw),q=.12*Math.sin(this.t*9);o.x-=C*q;o.z+=S*q}}
      const t=h.down?-.15:-.85*Math.sin(Math.PI*Math.min(1,(u-W.on)/(1-W.on)))+.1;(i?this.rq:this.lq).setFromEuler(E.set(t+W.tilt*.3,yaw+Math.PI-h.s*W.tilt,h.s*1.45,'YXZ'))});this.first=0;
    const ph=this.f*2*Math.PI,S=Math.sin(yaw),C=Math.cos(yaw),t=this.t,side=go?Math.sin(ph)*W.roll*.5:0;this.head.set(this.p.x-C*side,W.h+(go?-Math.cos(ph*(W.off>.3&&W.off<.6?2:1)-.5)*W.bob:0)+.006*Math.sin(t*1.7+N[0]),this.p.z+S*side);
    this.hq.setFromEuler(E.set(W.pitch+.05*Math.sin(t*.8+N[1]),yaw+Math.PI+W.glance*Math.sin(t*W.rate*2*Math.PI+N[2])*(.6+.4*Math.sin(t*.9)),W.roll*(go?Math.sin(ph):.2),'YXZ'));this.clear=this.head.y;return this}
}
