// The forearm watch at 72 frames a second: deliberate presses work, stray touches do nothing.
import * as THREE from '../vendor/three.module.js';
const ctx=new Proxy({},{get:(t,k)=>t[k]??(()=>{}),set:(t,k,v)=>(t[k]=v,true)});
globalThis.document={createElement:()=>({getContext:()=>ctx})};
const {Wrist}=await import('../src/wrist.js');
const dt=1/72,V=THREE.Vector3;let bad=0;
const ok=(n,c)=>{console.log(c?'ok  ':'FAIL',n);if(!c)bad++};
function rig(own=false){const log=[],w=new Wrist(a=>log.push(a)),q=new THREE.Quaternion(),h=new V(),s={n:3,t:'x',room:null,players:1,lamp:true,own};
  const step=(px,py,z,busy=false,away=false)=>{const m=w.m;m.position.set(-.085,0,.13);const n=new V(-1,0,0),cam=m.position.clone().addScaledVector(n,.4),look=n.clone().multiplyScalar(away?1:-1);
    m.updateMatrixWorld();const tip=m.localToWorld(new V((px/512-.5)*.165,(.5-py/512)*.165,z));w.update(dt,h,q,tip,cam,s,busy,look)};
  step(0,0,.3);const run=(sec,f)=>{for(let t=0;t<sec;t+=dt)step(...f(t/sec))};return{log,w,run}}
const at=(x,y,z,...r)=>()=>[x,y,z,...r],poke=(x,y,...r)=>k=>[x,y,.08-.09*k,...r],B={lamp:[142,264],mic:[370,264],hub:[256,352],stuck:[142,440],leave:[370,440]};
let r=rig();r.run(1,at(...B.lamp,.1));r.run(.25,poke(...B.lamp));r.run(.15,at(...B.lamp,-.01));ok('tap on LAMP presses it once',r.log.join()==='lamp');
r.run(2,at(...B.lamp,-.01));ok('resting the finger does not press again',r.log.length===1);
r.run(.2,at(...B.lamp,.08));r.run(.25,poke(...B.lamp));r.run(.1,at(...B.lamp,-.01));ok('second tap works',r.log.length===2);
for(const [k,id] of [['hub','hub'],['stuck','respawn'],['leave','leave']]){r=rig();r.run(1,at(...B[k],.1));r.run(.25,poke(...B[k]));r.run(.4,at(...B[k],-.01));ok(k+': a short touch does nothing',!r.log.length);r.run(.2,at(...B[k],.08));r.run(.25,poke(...B[k]));r.run(1,at(...B[k],-.01));ok(k+': holding works',r.log.join()===id)}
for(const k in B){r=rig();let i=0;r.run(20,t=>[...B[k],.05+.08*Math.sin(i++*.09),true]);ok('running, hand crossing '+k+': nothing, watch hidden',!r.log.length&&!r.w.m.visible)}
r=rig();let i=0;r.run(20,t=>[...B.lamp,.05+.08*Math.sin(i++*.09),false,true]);ok('not looking at it: nothing',!r.log.length);
r=rig();r.run(2,at(...B.lamp,-.01,true));r.run(3,at(...B.lamp,-.01));ok('watch appearing under a finger: nothing',!r.log.length);
r=rig();r.run(1,at(...B.lamp,-.2));r.run(.3,k=>[...B.lamp,-.1+.09*k]);r.run(.3,at(...B.lamp,-.01));ok('from behind the arm: nothing',!r.log.length);
process.exit(bad?1:0);
