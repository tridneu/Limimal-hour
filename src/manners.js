// What you hear and see of a creature besides its body, on every player's own machine: dripping, scraping, beams, webs, scent.
// Everything here only follows what the host says a creature is doing (its code), so that everybody gets the same.
import * as THREE from '../vendor/three.module.js';import {clamp} from './util.js';
const V=THREE.Vector3,a=new V(),b=new V();
export class Manners{
  // o: {scene, snd, world(), head, buzz(i,ms), nav()}
  constructor(o){Object.assign(this,o);this.t=0}
  level(){}
  clear(){}
  // p: the body, code: what it is doing, ct: for how long, d: how far from your head
  tick(p,code,dt,d,hide){const q=p.mn??={code:-1,ct:0,t:0,k:0};q.ct+=dt;const was=q.code,now=code!==was;if(now){q.code=code;q.ct=0}this['m_'+p.h.name]?.(p,q,code,now,was,dt,d,hide)}
  floor(p){const r=p.root.position;return this.world().floorY(r.x,r.y-.3,r.z,8)??r.y-2.5}
  m_clump(p,q,c,now,was,dt,d){const r=p.root.position,S=this.snd;
    if(c===1&&d<16){/* you hear it before you see it */if((q.t-=dt)<0){q.t=.9+Math.random()*1.5;a.set(r.x+(Math.random()-.5)*.5,this.floor(p)+.03,r.z+.2);S.drip(a,d<6?1:.8)}if((q.k-=dt)<0){q.k=5+Math.random()*9;S.chain(r,.35)}}
    if(c===2){if(now){S.chain(r,1);if(d<6)this.buzz(.5,200)}if(q.ct>.1*q.k&&(q.k===undefined||q.k<6)){}}
    if(c===3&&now)S.play('shriek',{pos:r.clone(),vol:1.5,rate:1.15,ref:6,loud:1});
    if(c===4&&now){const f=r.clone();S.play('hit_wet',{pos:f,vol:1.8,rate:.55,ref:6,loud:1});S.play('hit_wood',{pos:f,vol:1.2,rate:.5,ref:5,loud:1});S.chain(f,1.2);if(d<5)this.buzz(clamp(1.1-d/6,.2,1),260)}
    if(c===5&&now)S.chain(r,.9)}
  m_duller(p,q,c,now,was,dt,d){const r=p.root.position,S=this.snd;if(d>30)return;a.copy(r).setY(r.y+1.9);if(c===1){if(now){q.t=.25;q.n=0}/* nails on the frame, one finger after the other */if(q.n<4&&(q.t-=dt)<0){q.n++;q.t=.1+.05*Math.random();S.hiss(a,{f:[3600,2600],d:.05,v:.5,q:3,ref:2.5})}}if(c===3&&now){S.play('shriek',{pos:a.clone(),vol:1.7,rate:.8,ref:7,loud:1});this.buzz(.8,250)}if(c===3&&d<20&&(q.t-=dt)<0){q.t=.13;S.play('hit_wood',{pos:r.clone(),vol:.8,rate:.9+.3*Math.random(),ref:4,loud:1})}}
  m_wretch(p,q,c,now,was,dt,d){const r=p.root.position,S=this.snd;if(d>26)return;a.copy(r).setY(r.y+1.7);if(c===1&&now)S.hiss(a,{f:[700,3200],d:.3,v:1.1,ref:5});if(c===2&&(q.t-=dt)<0){q.t=.24+Math.random()*.3;S.hiss(a,{f:[1400,2900],d:.13,v:.75,ref:3.5})}if(c===3&&(now||q.ct>.34&&!q.k2)){q.k2=!now;S.hiss(a,{f:[500,1700],d:.34,v:1,ref:4})}}
}
