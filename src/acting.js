// Performance on top of the captured motion: weight, habits, startles, and different ways of attacking. Every creature has its own manner.
import * as THREE from '../vendor/three.module.js';import {clamp,lerp} from './util.js';
const Q=THREE.Quaternion,V=THREE.Vector3,E=new THREE.Euler(),q=new Q(),q2=new Q(),a=new V(),b=new V(),S=Math.sin,C=Math.cos;
const rot=(x,y,z)=>q.setFromEuler(E.set(x,y,z,'YXZ'));
const ARM={L:['armL','foreL','handL'],R:['armR','foreR','handR']},HEAD=['neck','head'],TOP=['spine','chest','clavL','clavR',...HEAD,...ARM.L,...ARM.R],TRUNK=['chest','clavL','clavR',...HEAD,...ARM.L,...ARM.R];
const bell=(t,d)=>t<0||t>d?0:S(t/d*Math.PI)**.8,ease=(x,a,b)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const turn=(R,n,x,y,z)=>{rot(x,y,z);for(const k of n){const w=R.world(k);if(w)w.premultiply(q)}};
// swing an arm so that its upper and lower halves point along given directions
const point=(R,s,d1,d2,k)=>{const i=R.I['arm'+s],j=R.I['fore'+s],h=R.I['hand'+s];if(i==null||h==null||k<.01)return;for(const [w,off,d] of [[R.W[i],R.off[j],d1],[R.W[j],R.off[h],d2]]){q2.copy(w);a.copy(off).normalize().applyQuaternion(q2);b.set(...d).normalize();q2.premultiply(q.setFromUnitVectors(a,b));w.slerp(q2,k)}R.W[h].slerp(q2,k*.7)};
const both=(R,f,k)=>{for(const [s,g] of [['L',1],['R',-1]]){const [x,y]=f(g,s);point(R,s,x,y,k)}};
// small things done while standing about: [how long, what]
const FID={
crack:[1.5,(R,u)=>{const k=u<.45?ease(u,.15,.3):1-ease(u,.85,1),s=u<.55?1:-1;turn(R,HEAD,0,0,s*.55*k+(Math.abs(u-.3)<.03||Math.abs(u-.62)<.03?.12*s:0));turn(R,['chest'],0,.12*s*k,0)}],
about:[2.8,(R,u)=>{const y=S(u*6.283)*1.0*bell(u,1);turn(R,HEAD,.05,y,0);turn(R,TRUNK,0,y*.35,0)}],
sniff:[2,(R,u)=>{const k=bell(u,1);turn(R,HEAD,-.38*k+.05*S(u*60)*k,.25*S(u*7)*k,.1*k);turn(R,TRUNK,-.1*k,0,0)}],
shrug:[.8,(R,u)=>{const k=bell(u,1);turn(R,ARM.L,-.5*k*S(u*30),0,.35*k);turn(R,HEAD,0,.2*k,-.25*k)}],
spasm:[.9,(R,u)=>{const k=bell(u,1),n=S(u*97)*S(u*41);turn(R,TRUNK,.22*n*k,.3*S(u*73)*k,.2*n*k);turn(R,HEAD,.3*S(u*113)*k,.5*S(u*89)*k,.4*n*k);both(R,g=>[[g*(.35+.3*n),-1,.3*S(u*60+g)],[g*(.2-.3*n),-.7,.6]],k*.6)}],
stretch:[2.6,(R,u)=>{const k=bell(u,1);turn(R,TOP,-.28*k,0,0);both(R,g=>[[g*1.1,.25,-.35],[g*.9,.5,-.2]],k*.85)}],
hands:[3,(R,u)=>{const k=bell(u,1);both(R,g=>[[g*.28,-.75,.45],[-g*.35,.15+.12*S(u*22+g),.9]],k);turn(R,HEAD,.42*k,0,.08*S(u*9)*k)}],
wave:[2.4,(R,u)=>{const k=ease(u,0,.18)*(1-ease(u,.82,1));point(R,'R',[-.75,.35,.35],[-.25+.45*S(u*26),1,.25],k);turn(R,HEAD,0,0,.25*k*S(u*13))}],
watch:[3.2,(R,u)=>{const k=ease(u,0,.2)*(1-ease(u,.8,1));point(R,'L',[.35,-.7,.55],[-.65,.35,.65],k);turn(R,HEAD,.42*k,.28*k,0)}],
bow:[2.6,(R,u)=>{const k=bell(u,1);turn(R,TOP,.75*k,0,0);point(R,'R',[-.25,-.7,.5],[.75,-.05,.45],k);point(R,'L',[.9,-.3,-.35],[.9,.05,-.4],k)}],
flip:[3.4,(R,u)=>{const k=ease(u,.1,.6)*(1-ease(u,.86,.95));turn(R,['head'],0,0,k*2.9);turn(R,['neck'],0,0,k*.6)}],
scan:[2.2,(R,u)=>{const st=Math.round(S(u*6.283)*4)/4;turn(R,HEAD,0,st*1.2,0)}],
scratch:[2.2,(R,u)=>{const k=bell(u,1);point(R,'R',[-.35,-.35,.7],[.45,.75+.1*S(u*50),.3],k);turn(R,HEAD,.12*k,0,-.3*k)}],
weep:[3.6,(R,u)=>{const k=bell(u,1);both(R,g=>[[g*.35,-.35,.75],[-g*.42,.9,.35]],k);turn(R,TRUNK,.3*k+.05*S(u*46)*k,0,0);turn(R,HEAD,.3*k,0,0)}],
pray:[4,(R,u)=>{const k=ease(u,0,.2)*(1-ease(u,.85,1));both(R,g=>[[g*.3,-.85,.35],[-g*.52,.45,.75]],k);turn(R,TOP,.12*k+.09*S(u*20)*k,0,0);turn(R,HEAD,.3*k,0,0)}],
salute:[2,(R,u)=>{const k=ease(u,0,.12)*(1-ease(u,.85,.95));point(R,'R',[-.95,.1,.2],[.6,.75,.2],k)}],
drum:[2.4,(R,u)=>{const k=bell(u,1);both(R,g=>[[g*.35,-.7,.5],[-g*.1,-.1+.5*Math.max(0,S(u*40+(g>0?3.14:0))),.9]],k)}],
};
// manner: idle habits, how the body carries itself (c: stood, w: walking, h: hunting), and preferred attacks
const none=()=>{};
export const STYLE={
skinstealer:{f:['crack','spasm','sniff','flip','shrug'],h:(R,t,k)=>turn(R,HEAD,0,0,.22*S(t*2.1)*k),a:['bite','grab','swipe']},
faceling:{f:['hands','watch','about','scratch'],c:(R,t)=>turn(R,HEAD,0,0,.32*S(t*.23)),h:(R,t,k)=>{both(R,g=>[[g*.16,-1,.02],[g*.1,-1,.06]],k*.8);turn(R,HEAD,-.05,0,.35*k)},a:['grab','slam']},
duller:{f:['spasm','stretch'],c:(R,t)=>{turn(R,TOP,.06*S(t*.7),0,.09*S(t*.45));both(R,g=>[[g*(.2+.1*S(t*.6+g)),-1,.1*S(t*.5+g)],[g*.05,-1,.25+.2*S(t*.7+g)]],.6)},h:(R,t,k)=>turn(R,HEAD,0,0,.5*S(t*1.3)*k),a:['reach','slam']},
silhouette:{f:['crack'],c:(R,t)=>turn(R,HEAD,.12,0,.28*S(t*.19)),h:(R,t,k)=>both(R,g=>[[g*.25,-1,-.15],[g*.2,-1,-.25]],k),a:['reach','bite']},
wretch:{f:['sniff','shrug','weep','crack'],c:(R,t)=>{turn(R,TRUNK,.3,0,.05*S(t*.8));turn(R,HEAD,.2,.25*S(t*.4),.12*S(t*.6))},w:(R,t,k)=>turn(R,TOP,.16*k,0,.06*S(t*4)*k),h:(R,t,k)=>turn(R,HEAD,-.25*k,0,.35*S(t*6.3)*k),a:['bite','swipe','grab']},
partygoer:{f:['wave','drum','bow','wave'],c:(R,t)=>{turn(R,HEAD,0,0,.24*S(t*2.4));turn(R,TOP,0,0,.05*S(t*2.4))},w:(R,t,k)=>turn(R,HEAD,.08*S(t*9)*k,0,.3*S(t*4.6)*k),h:(R,t,k)=>{turn(R,HEAD,.0,0,.34*S(t*7)*k);both(R,g=>[[g*.85,-.1+.25*S(t*8+g),.5],[g*.35,.35,.95]],k*.8)},a:['hug','slam','grab']},
ghoul:{f:['sniff','crack','scratch','spasm'],c:(R,t)=>turn(R,TOP,.24,0,0),w:(R,t,k)=>turn(R,TOP,.12*k,0,.07*S(t*5)*k),h:(R,t,k)=>{turn(R,TOP,.2*k,0,0);both(R,(g)=>[[g*.55,-.55,.6],[g*.12,.12+.3*S(t*6.5+(g>0?0:3.14)),1]],k*.65)},a:['swipe','bite','grab']},
undying:{f:['spasm','shrug','about','crack'],c:(R,t)=>{turn(R,TRUNK,.12,0,.14);point(R,'L',[.12,-1,.05+.04*S(t*1.1)],[.05,-1,.02],.9);turn(R,HEAD,.1,0,.2)},w:(R,t,k)=>turn(R,TOP,0,0,.1*S(t*3)*k),a:['grab','bite','slam']},
beast5:{f:['watch','bow','hands','about'],c:(R,t)=>turn(R,TOP,-.05,0,0),w:(R,t,k)=>turn(R,TOP,-.05*k,0,0),h:(R,t,k)=>turn(R,HEAD,.1*k,0,.1*S(t*3)*k),a:['swipe','slam','grab']},
skeletonqueen:{f:['about','bow','crack'],c:(R,t)=>{turn(R,TOP,-.07,0,0);point(R,'R',[-.35,-.55,.35],[-.1,.1,.95],.75)},w:(R,t,k)=>turn(R,HEAD,0,0,.05*S(t*2)*k),h:(R,t,k)=>{point(R,'L',[.3,-.05,.9],[.05,.05,1],k*.8);turn(R,HEAD,-.1*k,0,.16*S(t*2.7)*k)},a:['swipe','slam']},
king:{f:['wave','bow','stretch','drum'],c:(R,t)=>turn(R,TOP,-.08+.05*S(t*3),0,.08*S(t*1.5)),w:(R,t,k)=>turn(R,TOP,0,0,.2*S(t*6)*k),h:(R,t,k)=>both(R,g=>[[g*.7,.55*S(t*9+g*1.5),.6],[g*.4,.6,.7]],k*.75),a:['slam','hug','swipe']},
sinner:{f:['weep','pray','weep','pray'],c:(R,t)=>turn(R,TOP,.12+.05*S(t*1.3),0,.03*S(t*.9)),h:(R,t,k)=>{turn(R,HEAD,-.2*k,0,.2*S(t*5)*k)},a:['reach','grab','slam']},
ballerina:{f:['bow','stretch','about'],c:(R,t)=>both(R,g=>[[g*.8,-.45,.35],[g*.25,-.25+.06*S(t+g),.9]],.85),w:(R,t,k)=>both(R,g=>[[g*.75,.6,.12],[-g*.25,1,.1]],k*.92),h:(R,t,k)=>both(R,g=>[[g*.95,.15+.35*S(t*2+g),.1],[g*.75,.4,.25]],k*.9),a:['swipe','reach']},
nutcracker:{f:['salute','scan','salute'],a:['slam','swipe']},
poolguard:{f:['about','scratch','watch','hands'],c:(R,t)=>turn(R,HEAD,0,.55*S(t*.33),0),h:(R,t,k)=>point(R,'R',[-.25,.05,.95],[-.05,.1,1],k*.55),a:['grab','slam','hug']},
radiodemon:{f:['spasm','flip','scan','drum'],c:(R,t)=>{if(S(t*1.9)*S(t*.63)>.8)turn(R,HEAD,.2*S(t*71),.4*S(t*53),.3*S(t*67))},h:(R,t,k)=>turn(R,HEAD,0,0,(S(t*.9)>.3?.5:-.5)*k*ease(S(t*11),-.2,.2)),a:['reach','slam','swipe']},
goalbot:{f:['scan','scan','drum'],c:(R,t)=>turn(R,HEAD,0,Math.round(S(t*.8)*3)/3*.8,0),h:(R,t,k)=>turn(R,HEAD,0,.05*S(t*40)*k,0),a:['slam','grab']},
tornadohead:{f:['spasm','stretch'],c:(R,t)=>turn(R,['head'],0,t*5,0),w:(R,t,k)=>turn(R,TOP,.1*k,0,.12*S(t*3.1)*k),h:(R,t,k)=>both(R,g=>[[g*1,-.05+.3*S(t*7+g),-.2],[g*.9,.25*S(t*9+g),-.35]],k*.8),a:['slam','swipe']},
mannequin:{f:[],a:['reach','swipe']},statue:{f:[],a:['reach','hug']},
};
const DEF={f:['about','crack'],a:['swipe','grab']};
// attacks: u runs 0..1 over the swing; the blow lands at about a third of the way
const HIT={
swipe:(R,u,g)=>{const s=g>0?'L':'R',k=ease(u,0,.1)*(1-ease(u,.7,1)),z=ease(u,.18,.42);turn(R,TOP,.32*z*(1-ease(u,.6,1)),-g*(.75-1.5*z)*k,0);point(R,s,[g*(1.1-1.7*z),.55-.8*z,-.25+1*z],[g*(.9-1.9*z),.7-1.1*z,.1+.9*z],k)},
slam:(R,u)=>{const k=ease(u,0,.12)*(1-ease(u,.72,1)),z=ease(u,.24,.4);turn(R,TOP,(-.42+1.05*z)*k,0,0);both(R,g=>[[g*.35,1-1.7*z,-.1+1*z],[g*.12,1-1.75*z,-.35+1.2*z]],k)},
bite:(R,u)=>{const k=ease(u,0,.12)*(1-ease(u,.6,1)),z=ease(u,.2,.36);turn(R,TOP,(-.3+.95*z)*k,0,0);turn(R,HEAD,(-.25-.4*z)*k,.25*S(u*46)*z*k,.2*S(u*39)*z*k);both(R,g=>[[g*.9,-.35,-.55*z],[g*.7,-.5,-.35]],k*.85)},
hug:(R,u)=>{const k=ease(u,0,.12)*(1-ease(u,.75,1)),z=ease(u,.22,.42);turn(R,TOP,(-.15+.5*z)*k,0,0);both(R,g=>[[g*(1.2-.75*z),.1,.35+.6*z],[g*(1.1-1.75*z),.15,.5+.4*z]],k)},
grab:(R,u)=>{const k=ease(u,0,.1)*(1-ease(u,.7,1)),z=ease(u,.18,.36);turn(R,TOP,.5*z*k,0,0);both(R,g=>[[g*(.5-.25*z),-.25+.2*z,.3+.8*z],[g*(.3-.35*z),.1,.7+.3*z]],k)},
reach:(R,u)=>{const k=ease(u,0,.25)*(1-ease(u,.75,1));turn(R,TOP,.25*k,0,0);both(R,g=>[[g*.2,.0+.1*S(u*20+g),1],[g*.02,.05,1]],k);turn(R,HEAD,-.15*k,0,.5*k*S(u*8))},
};
export class Acting{
  constructor(name){this.s=STYLE[name]||DEF;this.name=name;this.k=[1,0,0];this.next=3+Math.random()*5;this.fid=null;this.al=9;this.lean=0;this.bank=0;this.v=0;this.hit=9;this.n=0;this.still=name==='mannequin'||name==='statue'}
  // drives jaw and startle for anything that is not a biped as well
  tick(dt,s){const v=s.speed||0,acc=(v-this.v)/Math.max(dt,.004);this.v=v;this.lean=lerp(this.lean,clamp(acc*.035,-.3,.3),1-Math.exp(-dt*6));this.bank=lerp(this.bank,clamp((s.turn||0)*(.05+.045*v),-.4,.4),1-Math.exp(-dt*7));if(s.hunt&&!this.hu&&!this.still){if((this.cd||0)<=0){this.al=0;this.cd=6}}this.hu=s.hunt;this.cd=(this.cd||0)-dt;this.al+=dt;this.alert=bell(this.al,.95);if(s.act&&!this.wa){this.hit=0;this.n++;const l=this.s.a;this.how=l[(this.n+(Math.random()<.35?1:0))%l.length]}this.wa=s.act;this.hit+=dt}
  body(R,t,dt,s){const m=this.s,v=s.speed||0,e=1-Math.exp(-dt*4),K=this.k;K[1]=lerp(K[1],v>.25&&!s.hunt?1:0,e);K[2]=lerp(K[2],s.hunt?1:0,e);K[0]=lerp(K[0],s.hunt?.25:1,e);this.tick(dt,s);if(this.still)return this.strike(R);
    m.c&&(this.name==='tornadohead'||K[0]>.05)&&m.c(R,t,K[0]);if(K[1]>.02)(m.w||none)(R,t,K[1]);if(K[2]>.02&&this.hit>1.1)(m.h||none)(R,t,K[2]);
    turn(R,TOP,this.lean,0,-this.bank);turn(R,HEAD,-this.lean*.6,0,this.bank*.6);
    if(this.alert>.01){const k=this.alert,j=S(this.al*70)*k;turn(R,TOP,-.34*k,0,0);turn(R,HEAD,-.3*k+.06*j,.09*j,.12*j);both(R,g=>[[g*.95,-.55,-.25],[g*.75,-.35,.35]],k*.8)}
    if(!this.fid&&!s.hunt&&v<.35&&this.hit>2){this.next-=dt;if(this.next<0&&m.f.length){this.fid=[m.f[Math.floor(Math.random()*m.f.length)],0];this.next=4+Math.random()*8}}
    if(this.fid){const f=FID[this.fid[0]];this.fid[1]+=dt*(s.hunt||v>.8?4:1);const u=this.fid[1]/f[0];if(u>=1)this.fid=null;else f[1](R,u,t)}
    this.strike(R)}
  strike(R){const u=this.hit/1.15;if(u<1)HIT[this.how||'swipe'](R,u,this.n%2?1:-1)}
  get jaw(){const u=this.hit/1.15;return Math.max(this.alert||0,u<1?bell(u,.8)*(this.how==='bite'?1.2:.8):0)}
}
