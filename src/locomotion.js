// Arm-only locomotion. An independent implementation of the hand-anchoring method popularised by Gorilla Tag's
// open-sourced (MIT) locomotion: hands stick to surfaces, pushing moves the body, and release keeps momentum.
import * as THREE from '../vendor/three.module.js';
import {clamp} from './util.js';
const V=()=>new THREE.Vector3();
export const PHYS=Object.freeze({hand:.05,head:.14,body:.13,chest:.155,bodyDrop:.54,bodyLow:.28,arm:1.4,unstick:1,slip:.03,velLimit:.4,maxJump:6.6,maxRun:7,rush:.7,jumpMul:1.14,drive:.1,history:.11,maxFall:30,walk:3.9});
const a=V(),b=V(),c=V(),d=V(),e=V(),mv=V(),end=V(),first=V(),up=V();
export class Locomotion{
  constructor(rig,cam){this.rig=rig;this.cam=cam;this.vel=V();this.hands=[0,1].map(()=>({raw:V(),last:V(),touch:false,was:false,off:V(),vis:V(),n:V(),surf:0,hv:V(),prevRaw:V(),cool:0}));this.lastHead=V();this.head=V();this.hist=[];this.ht=0;this.g=9.81;this.world=null;this.lastPos=V();this.grounded=false;this.onTouch=null;this.swim=false;this.frozen=false;this.drop=PHYS.bodyDrop;this.still=0;this.pow={fly:0,ghost:0,speed:1,arms:1,jump:1};this.slick=false;this.flow=0;this.fs=this.newStride()}
  get run(){return(PHYS.maxRun+PHYS.rush*this.flow)*this.pow.speed}
  newStride(){return{t:0,i:-1,at:-9,good:-9,x:0,z:0,dx:0,dz:0,sum:0,pair:0,pull:0,pt:0}}
  // proper running builds up a tenth more speed, no more than that: one hand after the other, pulling hard, each one landing further along than the last. Hopping with both hands, strolling
  // or rocking on the spot costs nothing, it just does not build anything up. Stop running and the extra fades within a second or two
  stride(i){const f=this.fs;if((i===f.i||f.pair)&&f.t-f.at<.3)return;/* the same hand brushing along something */const gap=f.t-f.at,x=this.head.x-f.x,z=this.head.z-f.z,l=Math.hypot(x,z);if(gap<.1&&i!==f.i){f.pair=1;f.i=-1;return}
    f.dx=f.dx*.6+x;f.dz=f.dz*.6+z;f.sum=f.sum*.6+l;if(f.i>=0&&i!==f.i&&!f.pair&&gap<1&&l>.3&&Math.hypot(f.dx,f.dz)>f.sum*.6){const effort=clamp((f.pull/Math.max(.03,f.pt)-1.7)/1.9,0,1);this.flow+=clamp(effort-this.flow,-.1,.25);f.good=f.t}f.i=i;f.at=f.t;f.x=this.head.x;f.z=this.head.z;f.pair=0;f.pull=f.pt=0} get armLen(){return PHYS.arm*this.pow.arms}
  // home(x,y,z): is this inside the map? Whatever a headset may come up with, nobody stays outside it
  setWorld(w,g=9.81,home=null){this.world=w;this.g=g;this.home=home;this.out=0;this.safeT=0;this.safe=null}
  guard(dt){if(!this.home||this.pow.fly||this.pow.ghost)return;const h=this.head;if(this.home(h.x,h.y,h.z)){this.out=0;if((this.safeT-=dt)<0&&this.world.closest(h.x,h.y,h.z).d>PHYS.head*.9){this.safeT=.25;(this.safe??=V()).copy(h)}return}
    if((this.out+=dt)<.1||!this.safe)return;this.out=0;this.rescued=(this.rescued||0)+1;this.rig.position.add(a.copy(this.safe).sub(h));this.vel.set(0,0,0);this.reset()}
  teleport(p,yaw=0){this.rig.position.set(0,0,0);this.rig.rotation.set(0,yaw,0);this.rig.updateMatrixWorld(true);this.headPos(a);this.rig.position.set(p.x-a.x,p.y-a.y,p.z-a.z);this.vel.set(0,0,0);this.reset()}
  reset(){this.rig.updateMatrixWorld(true);this.headPos(this.head);this.lastHead.copy(this.head);for(const h of this.hands){this.clampHand(h,h.last);h.prevRaw.copy(h.raw);h.touch=h.was=h.mute=false;h.vis.copy(h.last)}this.hist.length=0;this.lastPos.copy(this.rig.position);this.flow=0;this.fs=this.newStride()}
  headPos(o){return o.setFromMatrixPosition(this.cam.matrixWorld)}
  clampHand(h,o){o.copy(h.raw).sub(this.head);const l=o.length();if(l>this.armLen)o.multiplyScalar(this.armLen/l);return o.add(this.head)}
  // turning only turns you, around your own head: where you are and where you are flying stay exactly as they were. A hand that would
  // be swung into a wall stops in front of it, so that turning can never push or throw you either
  turn(ang){this.rig.updateMatrixWorld(true);this.headPos(this.head);up.set(0,1,0);const r=v=>v.sub(this.head).applyAxisAngle(up,ang).add(this.head);r(this.rig.position);this.rig.rotation.y+=ang;for(const h of this.hands){r(h.raw);r(h.prevRaw);r(h.last);d.subVectors(h.last,this.head);const l=d.length(),t=l>.05&&this.world?this.world.cast(this.head.x,this.head.y,this.head.z,d.x/l,d.y/l,d.z/l,l,PHYS.hand*.9):-1;if(t>=0&&t<l-.03&&Math.abs(this.world.hit.ny)<.6){h.last.copy(this.head).addScaledVector(d,Math.max(0,t-.005)/l);h.was=h.touch=false;h.mute=true}h.vis.copy(h.last)}this.rig.updateMatrixWorld(true);this.headPos(a);this.rig.position.add(a.subVectors(this.head,a));this.rig.updateMatrixWorld(true);this.lastPos.copy(this.rig.position);this.lastHead.copy(this.head)}
  // a gentle push to one side, hands and all, as far as there is room
  nudge(x,z){const l=Math.hypot(x,z);if(l<1e-6||!this.world)return;const h=this.head,t=this.world.cast(h.x,h.y,h.z,x/l,0,z/l,l,PHYS.chest);if(t>=0&&t<l){x*=t/l;z*=t/l}for(const v of [this.rig.position,this.lastPos,this.lastHead]){v.x+=x;v.z+=z}for(const q of this.hands){q.last.x+=x;q.last.z+=z}this.rig.updateMatrixWorld(true)}
  // sphere cast with slide; mirrors what a palm on a surface should do
  sweep(from,r,move,out,single){const w=this.world,l=move.length();if(l<1e-6){const h=w.closest(from.x,from.y,from.z);if(h.d<r*1.01){out.copy(from);return true}return false}
    const t=w.cast(from.x,from.y,from.z,move.x/l,move.y/l,move.z/l,l,r*.995);
    if(t>=0){const h=w.hit,nx=h.nx,ny=h.ny,nz=h.nz,pen=Math.max(0,r*.995-h.d);this._n=[nx,ny,nz];this._s=h.s;first.copy(from).addScaledVector(move,Math.max(0,t-.001)/l).addScaledVector(c.set(nx,ny,nz),pen);
      d.copy(from).add(move).sub(first);const k=d.dot(c.set(nx,ny,nz));d.addScaledVector(c,-k).multiplyScalar(single?.001:PHYS.slip);const m=d.length();
      if(m>1e-5){const u=w.cast(first.x,first.y,first.z,d.x/m,d.y/m,d.z/m,m,r*.99);out.copy(first).addScaledVector(d,u<0?1:u/m)}else out.copy(first);return true}
    return false}
  // creatures are solid for you, but only while you move: line of sight, the anti-cheat and other players' checks see the still world
  step(dt,opt={}){const w=this.world;if(!w)return;w.dyn=this.near||w.dyn;try{return this.move(dt,opt)}finally{w.dyn=[]}}
  // where your solid parts are: head, chest, hips, hands
  parts(){const h=this.head,D=this.drop;return[[h.x,h.y,h.z,PHYS.head],[h.x,h.y-D*.52,h.z,PHYS.chest],[h.x,h.y-D,h.z,PHYS.body],...this.hands.map(q=>[q.vis.x,q.vis.y,q.vis.z,PHYS.hand])]}
  move(dt,opt){const w=this.world;dt=Math.min(dt,.05);const n=Math.max(1,Math.ceil(dt/.0125),Math.ceil(this.vel.length()*dt/.08));this.rig.updateMatrixWorld(true);
    const moving=!this.frozen;{const f=this.fs;f.t+=dt;if(f.t-f.good>.9||!moving)this.flow=Math.max(0,this.flow-dt*.7)}if(this.pow.fly&&moving)return this.fly(dt,opt);
    // the body tucks up out of the way whenever the arms are down or pushing, so it hangs from the hands and never
    // scrapes along the floor. With both hands raised for a moment it stands tall again, slowly, for reading and typing
    if(opt.hands!==false){const y=this.headPos(this.head).y,arms=this.hands.some(h=>!h.gh&&y-h.raw.y>.42*Math.min(1,this.rig.scale.x));this.still=this.ht>0||arms||Math.hypot(this.vel.x,this.vel.z)>.5?0:this.still+dt;if(this.tall?.(this.head)&&!(Math.hypot(this.vel.x,this.vel.z)>1))this.still=9;const low=Math.max(PHYS.bodyLow,w.waterY>0?w.waterY+.05:0),to=this.still>.7?PHYS.bodyDrop:low;this.drop+=Math.max(-5*dt,Math.min(.4*dt,to-this.drop));opt.drop??=this.drop}
    // body: gravity, drag, water
    const H0=this.headPos(this.head);const under=w.waterY!=null&&H0.y<w.waterY+.12;this.swim=under;
    for(let i=0;i<n;i++){const s=dt/n;if(moving){this.vel.y-=this.g*(under?.12:1)*s;if(under){this.vel.multiplyScalar(Math.exp(-1.6*s));if(H0.y<w.waterY-.1)this.vel.y+=1.6*s}else this.vel.multiplyScalar(Math.exp(-.06*s));if(this.vel.y<-PHYS.maxFall)this.vel.y=-PHYS.maxFall;this.capRun(1-Math.exp(-9*s));this.rig.position.addScaledVector(this.vel,s)}this.collide(s,opt)}
    if(opt.walk&&moving)this.walk(dt,opt.walk);
    this.rig.updateMatrixWorld(true);this.headPos(this.head);
    const mvs=[e.set(0,0,0).clone(),V()];let cnt=0;
    if(opt.hands!==false)for(let i=0;i<2;i++){const h=this.hands[i];this.clampHand(h,a);h.cur=(h.cur||V()).copy(a);/* how hard this arm pulls, whatever the body makes of it */{const x=h.raw.x-this.head.x,z=h.raw.z-this.head.z,l=Math.hypot(x-h.rx,z-h.rz);if(h.was&&l<.3){this.fs.pull+=l;this.fs.pt+=dt}h.rx=x;h.rz=z}mv.copy(a).sub(h.last);mv.y-=2*9.8*dt*dt;h.hit=false;h.gh=this.ghost?.(a);if(h.gh){h.last.copy(a);h.was=false;continue}
      /* turned into a wall: this hand rests against it, and pushes again once it has been out in the open */if(h.mute){d.subVectors(a,this.head);const l=d.length(),t=l>.05?w.cast(this.head.x,this.head.y,this.head.z,d.x/l,d.y/l,d.z/l,l,PHYS.hand*.9):-1;h.was=false;if(t>=0&&t<l-.01&&Math.abs(w.hit.ny)<.6){h.last.copy(this.head).addScaledVector(d,Math.max(0,t-.005)/l);h.hit=false;continue}h.mute=false;h.last.copy(a);mv.set(0,-2*9.8*dt*dt,0)}
      if(this.sweep(h.last,PHYS.hand,mv,end,true)){if(h.was)mvs[i].copy(h.last).sub(a);else mvs[i].copy(end).sub(a);h.hit=true;h.n.fromArray(this._n);h.surf=this._s;cnt++;this.vel.set(0,0,0)}}
    const both=this.hands.every(h=>h.hit||h.was);mv.copy(mvs[0]).add(mvs[1]);if(both)mv.multiplyScalar(.5);
    if(!moving)mv.set(0,0,0);
    // at a run the body carries on further than the arms pull it, and the planted hand slides along with it
    let gx=0,gz=0;if(cnt&&this.flow>0&&this.hands.every(h=>!h.hit||h.n.y>.6)){const k=PHYS.drive*this.flow;gx=(mv.x+this.rig.position.x-this.lastPos.x)*k;gz=(mv.z+this.rig.position.z-this.lastPos.z)*k;mv.x+=gx;mv.z+=gz}
    // arms can only drag the body so fast, however hard they are swung
    {const l=Math.hypot(mv.x,mv.z),cap=this.run*1.12*dt;if(l>cap){mv.x*=cap/l;mv.z*=cap/l}const up=PHYS.maxJump*(1+.3*(this.pow.speed-1))*this.pow.jump*1.15*dt;if(mv.y>up)mv.y=up;if(this.slick){mv.x*=.28;mv.z*=.28}/* the corridor that gets longer: however far you walk, you hardly get anywhere */if(this.long){mv.x*=.1;mv.z*=.1;this.vel.x*=.9;this.vel.z*=.9}}
    this.ht=cnt?.4:Math.max(0,this.ht-dt);
    // the head may never pass through geometry
    a.copy(this.head).add(mv).sub(this.lastHead);
    if(this.sweep(this.lastHead,PHYS.head,a,end,false))mv.copy(end).sub(this.head);
    if(mv.lengthSq()>0)this.rig.position.add(mv);
    if(gx||gz)for(const h of this.hands)if(h.hit){const q=Math.hypot(gx,gz);if(q>1e-5){const u=w.cast(h.last.x,h.last.y+.01,h.last.z,gx/q,0,gz/q,q,PHYS.hand*.9),m=u<0?1:Math.max(0,u-.005)/q;h.last.x+=gx*m;h.last.z+=gz*m}}
    this.collide(dt,opt);this.rig.updateMatrixWorld(true);this.headPos(this.head);this.lastHead.copy(this.head);
    if(opt.hands!==false)for(let i=0;i<2;i++){const h=this.hands[i];h.raw.add(mv);this.clampHand(h,h.cur);if(h.gh){h.last.copy(h.cur);h.raw.sub(mv);continue}if(h.mute){h.last.add(mv);h.raw.sub(mv);continue}a.copy(h.cur).sub(h.last);
      if(this.sweep(h.last,PHYS.hand,a,end,!both)){h.last.copy(end);h.hit=true;h.n.fromArray(this._n);h.surf=this._s}else h.last.copy(h.cur);h.raw.sub(mv)}
    // momentum on release
    const vNow=b.copy(this.rig.position).sub(this.lastPos).divideScalar(dt);this.lastPos.copy(this.rig.position);if(vNow.length()<14*this.pow.speed){const v=vNow.clone();v.dt=dt;this.hist.push(v);let T=0;for(const o of this.hist)T+=o.dt;while(T>PHYS.history&&this.hist.length>3)T-=this.hist.shift().dt}
    if(opt.hands!==false){const any=this.hands[0].hit||this.hands[1].hit;if(any&&moving){c.set(0,0,0);let T=0;for(const v of this.hist){c.addScaledVector(v,v.dt);T+=v.dt}c.divideScalar(T||1);const l=c.length();if(l>PHYS.velLimit)this.vel.copy(c).multiplyScalar(Math.min(PHYS.jumpMul*(1+.35*(this.pow.speed-1))*this.pow.jump,PHYS.maxJump*(1+.3*(this.pow.speed-1))*this.pow.jump*(1+PHYS.drive*this.flow)/l));this.vel.y=Math.min(this.vel.y,PHYS.maxJump*(1+.3*(this.pow.speed-1))*this.pow.jump);this.capRun(1)}
      for(const h of this.hands){if(h.hit){a.copy(h.cur).sub(h.last);if(a.length()>PHYS.unstick&&w.los(this.head,h.cur,.04)){h.last.copy(h.cur);h.hit=false}}
        h.hv.copy(h.raw).sub(h.prevRaw).divideScalar(dt);h.prevRaw.copy(h.raw);h.cool-=dt;
        if(h.hit&&!h.was&&h.cool<0){h.cool=.09;this.stride(h===this.hands[0]?0:1);this.onTouch?.(h,Math.min(1,h.hv.length()/4))}h.was=h.hit;h.touch=h.hit;h.vis.copy(h.last);
        if(under&&moving&&!h.hit){a.copy(h.hv).sub(this.vel);const l=a.length();if(l>.5&&l<9)this.vel.addScaledVector(a,-dt*.42*Math.min(1,l/2))}}
      if(this.swim)this.vel.clampLength(0,5)}
    this.guard(dt);if(this.head.y<w.yMin||!Number.isFinite(this.head.y))this.onFall?.()}
  // the owner's flight: opt.fly is where to go, as a direction in the world
  fly(dt,opt){a.copy(opt.fly||c.set(0,0,0)).multiplyScalar(6*this.pow.speed);this.vel.lerp(a,1-Math.exp(-dt*8));const n=Math.max(1,Math.ceil(this.vel.length()*dt/.09));for(let i=0;i<n;i++){this.rig.position.addScaledVector(this.vel,dt/n);if(!this.pow.ghost)this.collide(dt/n,opt)}this.grounded=false;this.swim=false;this.rig.updateMatrixWorld(true);this.headPos(this.head);const y=Math.max(this.world.yMin+2,Math.min(120,this.head.y));if(y!==this.head.y){this.rig.position.y+=y-this.head.y;this.rig.updateMatrixWorld(true);this.headPos(this.head)}this.lastHead.copy(this.head);this.lastPos.copy(this.rig.position);this.hist.length=0;if(opt.hands!==false){this.rig.updateMatrixWorld(true);for(const h of this.hands){this.clampHand(h,a);h.last.copy(a).addScaledVector(this.vel,dt);h.vis.copy(h.last);h.prevRaw.copy(h.raw);h.hit=h.was=h.touch=false}}}
  capRun(k){const l=Math.hypot(this.vel.x,this.vel.z);if(l>this.run){const q=1-k+k*this.run/l;this.vel.x*=q;this.vel.z*=q}}
  collide(dt,opt){const w=this.world;this.rig.updateMatrixWorld(true);this.headPos(this.head);this.grounded=false;for(let it=0;it<3;it++){let any=false;for(let k=0;k<3;k++){const D=(opt.drop??PHYS.bodyDrop)*Math.min(1,this.rig.scale.x),r=k===2?PHYS.chest:k?PHYS.body:PHYS.head,h=w.closest(this.head.x,this.head.y-(k===1?D:k?D*.52:0),this.head.z),p=r-h.d;if(p>0){any=true;const q=Math.min(p,.3);this.rig.position.x+=h.nx*q;this.rig.position.y+=h.ny*q;this.rig.position.z+=h.nz*q;this.head.x+=h.nx*q;this.head.y+=h.ny*q;this.head.z+=h.nz*q;const v=this.vel.x*h.nx+this.vel.y*h.ny+this.vel.z*h.nz;if(v<-15)this.onSplat?.(v);if(v<0){this.vel.x-=v*h.nx;this.vel.y-=v*h.ny;this.vel.z-=v*h.nz}
          if(k===0&&h.ny>.3){/* nobody stands on their chin: a head that lands on a pipe or a shelf slides off it */const l=Math.hypot(h.nx,h.nz),ux=l>.02?h.nx/l:-Math.sin(this.slid??=Math.random()*6.28),uz=l>.02?h.nz/l:-Math.cos(this.slid);this.rig.position.x+=ux*.012;this.rig.position.z+=uz*.012;this.head.x+=ux*.012;this.head.z+=uz*.012;this.vel.x=ux*.9;this.vel.z=uz*.9}
          else if(h.ny>.55){this.grounded=true;const f=Math.exp(-(h.s===5&&this.world.icy||this.slick?.6:opt.hands===false?7:this.ht>0?.2:6)*dt/3);this.vel.x*=f;this.vel.z*=f}}}if(!any)break}}
  walk(dt,o){const s=PHYS.walk*(o.run?1.5:1)*(o.slow??1)*this.pow.speed;a.set(o.x,0,o.z);if(a.lengthSq()>1)a.normalize();a.multiplyScalar(s);const k=1-Math.exp(-(this.slick?.7:this.grounded||this.swim?9:2.2)*dt);this.vel.x+=(a.x-this.vel.x)*k;this.vel.z+=(a.z-this.vel.z)*k;if(o.jump&&this.grounded)this.vel.y=Math.min(5.2,Math.sqrt(2*Math.max(0,this.g)*1.15))*this.pow.jump;if(this.swim&&(o.jump||o.up))this.vel.y+=9*dt}
}
