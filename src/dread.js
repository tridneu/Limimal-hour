// The feeling that somebody is there. Steps that are not yours and stop when you do, a word right at your ear, something heavy falling two rooms
// away, a torch that gives up for a moment. Nothing of this can hurt you, which is the worst thing about it.
import * as THREE from '../vendor/three.module.js';
const V=THREE.Vector3,R=Math.random,a=new V();
export class Dread{
  constructor(o){Object.assign(this,o);this.torch=1;this.t=25;this.steps=[];this.fl=0;this.hb=0}
  clear(){this.t=20+R()*15;this.steps.length=0;this.fl=0;this.torch=1}
  behind(d,s=0){const f=this.fwd,l=Math.hypot(f.x,f.z)||1;return new V(this.head.x-f.x/l*d+f.z/l*s,this.head.y-1.1,this.head.z-f.z/l*d-f.x/l*s)}
  // M: [{p,hunt,hide}] everything that lives here. n: the level
  update(dt,M,n,calm){const S=this.snd,H=this.head;
    // what hunts you gets into your torch, and into your chest
    let near=99,hunt=0;for(const m of M){if(m.hide)continue;const d=m.p.distanceTo(H);if(d<near){near=d;hunt=m.hunt}}if(near<(hunt?9:6)){if((this.ft=(this.ft||0)-dt)<0){this.ft=.5+R()*2.2;this.fl=Math.max(this.fl,.12+R()*.3)}if((this.hb-=dt)<0){this.hb=.55+near*.055;S.play('heart',{vol:Math.min(.75,1.6/(1+near*.45))})}}
    if(this.fl>0){this.fl-=dt;this.k=(this.k||0)-dt;if(this.k<0){this.k=.07+R()*.1;this.torch=R()<.5?.06:.45+R()*.4}}else this.torch+=(1-this.torch)*Math.min(1,dt*9);
    for(let i=this.steps.length-1;i>=0;i--){const q=this.steps[i];if((q.t-=dt)<0){this.steps.splice(i,1);S.play(q.n,{pos:q.p,vol:q.v,rate:q.r,ref:q.ref||2.4})}}
    if(calm||(this.t-=dt)>0)return;this.t=(n===0?38:24)+R()*46;const k=R(),W=this.world();
    if(k<.34){/* somebody walks up behind you, and stops */const N=4+(R()*4|0),s=(R()-.5)*2.4,f=['hit_soft','hit_hard','hit_metal','hit_wood','hit_wet','hit_snow'][W?.closest(H.x,H.y-1.2,H.z).s]||'hit_soft';for(let i=0;i<N;i++)this.steps.push({t:i*(.52-.02*i),n:f,p:this.behind(8-6.4*i/(N-1),s),v:.28+.07*i,r:.62+.05*R()});this.steps.push({t:N*.5+.7,n:'whisper',p:this.behind(.9,s*.3),v:.3,r:.8})}
    else if(k<.52)S.play('whisper',{pos:a.copy(H).add({x:this.fwd.z*(R()<.5?.35:-.35)-this.fwd.x*.3,y:0,z:-this.fwd.x*.35-this.fwd.z*.3}).clone(),vol:.5,rate:.65+R()*.3,ref:.6});
    else if(k<.68){const g=R()*6.283;S.play(['hit_metal','hit_wood','stone'][R()*3|0],{pos:new V(H.x+Math.sin(g)*17,H.y,H.z+Math.cos(g)*17),vol:1.3,rate:.42+R()*.14,ref:7})}
    else if(k<.8){const g=R()*6.283;S.play(R()<.5?'shriek':'moan',{pos:new V(H.x+Math.sin(g)*34,H.y,H.z+Math.cos(g)*34),vol:.8,rate:.55+R()*.2,ref:7})}
    else{this.fl=.5+R()*.9;S.play('buzz',{vol:.14,rate:.6})}}
}
