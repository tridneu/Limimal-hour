// What you see when it has you. The whole world goes out, all the way round. For a breath there is nothing but your own heart. Then something
// stands there, far off. Then closer. Then it runs. Nothing here ever moves your head, and the light never flashes faster than twice a second.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const V=THREE.Vector3,a=new V(),b=new V(),c=new V();
// when things happen, in seconds: first seen, gone, closer, gone, comes, has you, black
export const T={see:.95,out:1.3,near:1.75,out2:2.02,run:2.5,face:3.05,end:4.35};
export const LAST=T.end+.25; // the moment the world comes back
const UPSIDE=new Set(['clump','aranea']),BELOW=new Set(['worm','thing7']),SIZE={sentinel:.9,treant:2,stag:1.5,clump:1.25,aranea:1.7,hound:1.3,worm:1.7,thing7:6.5,beast5:1.1,duller:1,wretch:.9,smiler:.85,nightwalker:.85,stalker:.85};
export class Terror{
  constructor(o){Object.assign(this,o);this.p=null;this.dir=new V(0,0,1);this.did=new Set();this.keep=new Set()}
  get on(){return!!this.p}
  // from: where in the script it begins (a prank begins with the running)
  start(p,from=0){this.stop();this.p=p;this.t=from;this.from=from;this.did.clear();this.dir.copy(this.fwd).setY(0).normalize();if(this.dir.lengthSq()<.5)this.dir.set(0,0,1);this.snd.doom(p.e[0],T,from);this.step=0}
  stop(){if(!this.p)return;const q=this.p;this.p=null;q.root.visible=q.inner.visible=true;q.root.scale.setScalar(1);this.lit=0}
  once(k,at,f){if(this.t>=at&&this.from<=at&&!this.did.has(k)){this.did.add(k);f()}}
  // the script. True as long as it lasts
  update(dt){const p=this.p;if(!p)return false;this.t+=dt;const t=this.t,n=p.e[0],H=this.head,r=p.root,k=SIZE[n]||1,big=Math.max(1,(p.height||2)/2.2);if(t>=LAST){this.stop();return false}
    /* it always stands where you happen to be looking. It only moves there while it is dark */const dark=t<T.see||t>T.out&&t<T.near||t>T.out2&&t<T.run;a.copy(this.fwd).setY(this.fwd.y*.25);if(a.lengthSq()<.05)a.set(0,0,1);a.normalize();if(dark)this.dir.copy(a).setY(0).normalize();else if(t>T.run)this.dir.lerp(a,1-Math.exp(-dt*(t>T.face?14:5))).normalize();
    let show=!dark&&t<T.end,d=0,s={speed:0,hunt:0,act:0,near:9},y=H.y-1.35,lay=0;
    this.once('b1',.2,()=>this.buzz(.5,70));this.once('b2',.8,()=>this.buzz(.6,70));this.once('b3',1.45,()=>this.buzz(.8,90));this.once('b4',2.1,()=>this.buzz(1,90));this.once('hit',T.face,()=>this.buzz(1,1300));
    if(t<T.out){d=12*Math.sqrt(big);this.lit=1.9}else if(t<T.out2){d=5.5*big;s.hunt=1;this.lit=2.4}else if(t<T.face){const u=clamp((t-T.run)/(T.face-T.run),0,1);d=lerp(9*big,k*1.15,u**1.35);s={speed:11,hunt:1,act:0,near:3};this.lit=lerp(.8,1,u)}
    else{const u=t-T.face;d=k*(.85+.3*Math.exp(-u*9)-.13*clamp(u/1.1,0,1));s={speed:0,hunt:1,act:p.rig==='beast'||u<.5,hold:1,out:1,near:.8};this.lit=1+.25*Math.sin(u*12)}
    if(!show)this.lit=0;const run=t>=T.run;r.position.copy(H).addScaledVector(this.dir,d);r.rotation.set(0,Math.atan2(-this.dir.x,-this.dir.z),0);const u=clamp((t-T.run)/(T.face-T.run),0,1);
    if(UPSIDE.has(n)&&run){/* from above */y=H.y-.6+2.6*(1-u)}else if(BELOW.has(n)&&run)y-=3.2*(1-u)*(n==='thing7'?1.4:.7);
    if(t>=T.face){const q=clamp(1.4-(t-T.face),.3,1);r.rotation.y+=.06*q*Math.sin(t*37);r.rotation.z=.1*q*Math.sin(t*29)}else if(t<T.out2&&t>T.out){/* the second time something is wrong with the way it stands */r.rotation.z=.16}
    r.position.y=y;r.scale.setScalar(1);p.inner.visible=true;r.visible=show;if(p.mesh)p.mesh.userData.away=false;p.update(dt,s);p.mat.uniforms.uFade.value=1;
    if(run&&p.B.head){r.updateMatrixWorld(true);b.setFromMatrixPosition(p.B.head.matrixWorld);/* the face itself is what comes at you, straight on */const w=UPSIDE.has(n)||BELOW.has(n)?u*u:u**.6;c.copy(H).addScaledVector(this.dir,Math.max(d*.62,k*.5)).setY(H.y-.06+(this.dir.y)*d*.4);if(t>=T.face||u>.6){r.position.x+=(c.x-b.x)*.95;r.position.z+=(c.z-b.z)*.95}r.position.y+=(c.y-b.y)*w}
    else if(run&&!p.B.head)r.position.y=H.y-(p.h.lo[1]+p.h.hi[1])/2;
    if(run&&t<T.face&&(this.step-=dt)<0){this.step=.085;this.snd.play(['hit_soft','hit_hard'][Math.random()*2|0],{pos:r.position.clone(),vol:1.4,rate:.55+Math.random()*.1,ref:6,loud:1})}
    return true}
  // around the drawing of one picture: everything else is gone, and the only light is the one on its face
  draw(f){if(!this.p&&!this.hole)return f();const G=this.G,S=this.scene,o=[],r=this.p?.root,bg=S.background,F=[G.uPower.value,G.uFogD.value,G.uExp.value,G.uAmbient.value.clone(),G.uFogC.value.clone(),G.uFC.value.map(v=>v.clone()),G.uFP.value.map(v=>v.clone()),G.uFD.value.map(v=>v.clone())];
    for(const x of S.children)if(x!==r&&!this.keep.has(x)){o.push([x,x.visible]);x.visible=false}S.background=BLACK;G.uPower.value=0;G.uAmbient.value.setRGB(0,0,0);G.uFogC.value.setRGB(0,0,0);G.uFogD.value=.03;G.uExp.value=1;const L=this.p?this.lit||0:0,t=this.t;for(const v of G.uFC.value)v.set(0,0,0);if(r)b.copy(r.position);
    if(!r&&this.hook)this.hook(G);else if(!r){/* nobody there yet: only your own hands, in a little cold light from above */G.uFP.value[0].copy(this.head).setY(this.head.y+2.6);G.uFD.value[0].set(0,-1,0);G.uFC.value[0].set(1.1,1.2,1.4).multiplyScalar(this.own??1)}else if(t<T.out2){/* a lamp somewhere above it: only the shoulders, and no face */G.uFP.value[0].copy(b).addScaledVector(this.dir,1).setY(b.y+5.5);G.uFD.value[0].copy(this.dir).multiplyScalar(-.2).setY(-1).normalize();G.uFC.value[0].set(5,5.4,6).multiplyScalar(L*2)}
    else{/* from below, and red from behind */G.uFP.value[0].copy(this.head).addScaledVector(this.dir,.1).setY(this.head.y-.45);G.uFD.value[0].copy(this.dir).setY(this.dir.y+.42).normalize();const j=8.5*L;G.uFC.value[0].set(j,j*.74,j*.55);G.uFP.value[1].copy(b).addScaledVector(this.dir,1.6).setY(b.y+3.4);G.uFD.value[1].copy(this.dir).multiplyScalar(-1).setY(-.9).normalize();G.uFC.value[1].set(14*L,.5*L,.3*L)}
    try{f()}finally{for(const [x,v] of o)x.visible=v;S.background=bg;G.uPower.value=F[0];G.uFogD.value=F[1];G.uExp.value=F[2];G.uAmbient.value.copy(F[3]);G.uFogC.value.copy(F[4]);F[5].forEach((v,i)=>G.uFC.value[i].copy(v));F[6].forEach((v,i)=>G.uFP.value[i].copy(v));F[7].forEach((v,i)=>G.uFD.value[i].copy(v))}}
}
const BLACK=new THREE.Color(0);
