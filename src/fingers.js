// How a hand closes. Every finger bends at three joints, each to the angle a real one has at that point of the grip, the thumb swings in front of
// the palm and lies down over the fingers, and a finger stops where it meets something.
// A hand's shape is five numbers, thumb first: 0 stretched, about .3 at rest, 1 closed. Slightly under 0 is bent back, as on a wall.
import * as THREE from '../vendor/three.module.js';import {clamp} from './util.js';
const V=THREE.Vector3,Q=THREE.Quaternion,D=Math.PI/180,a=new V(),b=new V(),q=new Q(),q2=new Q(),q3=new Q();
// knuckle, middle joint, last joint, in degrees
const bend=[c=>c<0?c*110:3+77*c**1.15,c=>c<0?6+c*40:6+94*c**.85,c=>c<0?4:4+54*c];
// where the three bones of the thumb point: [forward, out of the palm, towards the little finger]
const OPEN=[[.62,.42,-.66],[.8,.25,-.55],[.84,.15,-.52]],SHUT=[[.66,.72,-.2],[.62,.62,.48],[.12,.22,.97]];
// the little finger is quickest, the thumb comes last
const SPEED=[26,31,33,36,39];
export class Fingers{
  constructor(R,S,f,tips){this.R=R;const p=n=>R.p0[R.I[n+S]],F=f.f,N=f.n,K=f.k,pk=p('f5a').clone().sub(p('f2a'));pk.addScaledVector(F,-pk.dot(F)).addScaledVector(N,-pk.dot(N)).normalize();this.p0=p('hand').clone();
    const dir=(u,v)=>v.clone().sub(u).normalize(),mix=w=>new V().addScaledVector(F,w[0]).addScaledVector(N,w[1]).addScaledVector(pk,w[2]).normalize(),ang=v=>Math.atan2(v.dot(N),v.dot(F));
    this.f=[1,2,3,4,5].map(i=>{const n=['a','b','c'].map(x=>R.I['f'+i+x+S]),P=n.map(k=>R.p0[k]),T=new V(...(tips?.['f'+i+'c'+S]||P[2].toArray())),u=[dir(P[0],P[1]),dir(P[1],P[2]),dir(P[2],T)],o={n,i,off:[P[0].clone().sub(this.p0),P[1].clone().sub(P[0]),P[2].clone().sub(P[1]),T.clone().sub(P[2])]};
      if(i===1){o.u=u;o.open=OPEN.map(mix);o.shut=SHUT.map(mix)}else{const A=u.map(ang);o.rest=[A[0],A[1]-A[0],A[2]-A[1]]}return o});
    this.K=K;this.x=[.3,.3,.3,.3,.3];this.c=this.f.map(()=>[.3,.3,.3]);this.v=this.f.map(()=>[0,0,0]);this.L=this.f.map(()=>[new Q(),new Q(),new Q()]);this.t=Math.random()*50}
  // the turns of one finger's joints, each at its own amount of curl
  turn(j,C,L){const o=this.f[j];if(j){for(let k=0;k<3;k++)L[k].setFromAxisAngle(this.K,bend[k](C[k])*D-o.rest[k]);return L}
    q3.identity();for(let k=0;k<3;k++){const c=Math.max(0,C[k]);if(c<.3)a.copy(o.open[k]).lerp(o.u[k],c/.3);else a.copy(o.u[k]).lerp(o.shut[k],(c-.3)/.7);q.setFromUnitVectors(o.u[k],a.normalize());L[k].copy(q3).conjugate().multiply(q);q3.copy(q)}return L}
  // its middle joint, last joint and tip, seen from the wrist
  points(j,L,out){const o=this.f[j];q.copy(L[0]);out[0].copy(o.off[1]).applyQuaternion(q).add(o.off[0]);q.multiply(L[1]);out[1].copy(o.off[2]).applyQuaternion(q).add(out[0]);q.multiply(L[2]);out[2].copy(o.off[3]).applyQuaternion(q).add(out[1]);return out}
  // want: five numbers. near(x,y,z): distance from a point, seen from the wrist, to the nearest solid thing, or null when nothing is close
  // A joint that meets something stops there, and the ones after it go on closing: that is how a hand wraps around a thing.
  step(dt,want,near=null){this.t+=dt;const P=this.P??=[new V(),new V(),new V()],T=this.T??=[new Q(),new Q(),new Q()],C=this.C??=[0,0,0];for(let j=0;j<5;j++){let w=clamp(want[j],-.14,1);const o=this.f[j];
      // nobody holds their fingers perfectly still
      if(!near)w+=.016*Math.sin(this.t*.9+j*1.7)*Math.sin(this.t*.37+j);C[0]=C[1]=C[2]=w;
      if(near){const lo=j?-.14:0,free=k=>{this.points(j,this.turn(j,C,T),P);const e=P[k],s=k?P[k-1]:o.off[0];return near(e)>(k>1?.004:.007)&&near(a.copy(s).add(e).multiplyScalar(.5))>.007};
        for(let k=0;k<3;k++){for(let m=k+1;m<3;m++)C[m]=lo;C[k]=lo;if(!free(k)){C[k]=k?Math.min(w,.05):lo;continue}let g=lo,v=w;const n=5;for(let i=1;i<=n;i++){const c=lo+(w-lo)*i/n;C[k]=c;if(!free(k)){v=c;for(let e=0;e<4;e++){const m=(g+v)/2;C[k]=m;if(free(k))g=m;else v=m}break}g=c}C[k]=g}}
      // a damped spring: a soft start, a quick middle, no jerk at the end
      const r=SPEED[j],h=Math.min(dt,.05),s=Math.exp(-r*h),x=this.c[j],u=this.v[j];for(let k=0;k<3;k++){const e=x[k]-C[k],z=(u[k]+r*e)*h;u[k]=(u[k]-r*z)*s;x[k]=C[k]+(e+z)*s}this.x[j]=(x[0]+x[1]+x[2])/3;this.turn(j,x,this.L[j]);for(let i=0;i<3;i++)this.R.L[o.n[i]].copy(this.L[j][i])}}
}
// five numbers in one: how the hand travels over the network and into a mimic's memory
const B=[32,32,32,16,16];
export const pack=x=>{let v=0;for(let i=4;i>=0;i--)v=v*B[i]+Math.round(clamp((x[i]+.14)/1.14,0,1)*(B[i]-1));return v};
export const unpack=(v,o=[])=>{v=Math.max(0,Math.floor(v));for(let i=0;i<5;i++){o[i]=v%B[i]/(B[i]-1)*1.14-.14;v=Math.floor(v/B[i])}return o};
// the simple way to say it: how closed, and whether the index finger points
export const shape=(c,pt=0,o=[])=>{o[0]=pt?.8:.18+.82*c;o[1]=pt?.02:c;o[2]=pt?Math.max(c,.92):c*.97+.03;o[3]=pt?Math.max(c,.95):c*.95+.05;o[4]=pt?.97:c*.93+.07;return o};
