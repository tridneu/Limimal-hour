// Takes the light away again. Every map is dimmer than its lamps would make it, and in some parts of it they have died altogether:
// there you have your torch and nothing else. Where that is follows from the seed, never where you arrive and never at the way out.
import {RNG} from './util.js';
//        dim: what is left of every lamp. n: how many dark parts, r: how wide they are (m). exp: the whole picture, for levels with a sky
export const GLOOM={0:{dim:.22,n:10,r:[11,18]},1:{dim:.26,n:8,r:[12,18]},2:{dim:.35,n:9,r:[8,14]},3:{dim:.27,n:8,r:[10,17]},4:{dim:.24,n:9,r:[10,17]},5:{dim:.42,n:7,r:[9,15]},6:{dim:1,n:0,r:[1,1]},7:{dim:.35,n:6,r:[13,21]},8:{dim:.32,n:7,r:[10,16]},9:{dim:.52,n:7,r:[11,18],exp:.66},10:{dim:.55,n:4,r:[10,16],exp:.36}};
// how thick the fog is, and how much of its colour is left
export const FOG=[[.05,.9],[.054,1],[.084,.9],[.07,1],[.05,.85],[.066,.9],[.12,1],[.05,1],[.06,1],[.055,.95],[.036,.3]];
export function gloom(b,n,spawn){const G=GLOOM[n];if(!G||b.air)return;const r=RNG((Math.imul(b.seed^0x6d1,1597334677)^n)>>>0),L=b.lights,Z=[];
  // somewhere that has lamps to lose
  for(let t=0;t<400&&Z.length<G.n&&L.length;t++){const l=L[r()*L.length|0],R=r.range(...G.r),d=Math.hypot(l.x-spawn[0],l.z-spawn[2]);if(d<R+6||Z.some(z=>Math.hypot(z.x-l.x,z.z-l.z)<(z.r+R)*.72&&Math.abs(z.y-l.y)<4))continue;Z.push({x:l.x,y:l.y,z:l.z,r:R})}
  // 0: dead, 1: untouched. One in eleven still fights for it
  const at=(x,y,z)=>{for(const q of Z){const d=Math.hypot(x-q.x,z-q.z);if(d<q.r&&y-q.y<4&&y-q.y>-7){const k=Math.abs(Math.sin(Math.floor(x/2.2)*127.1+Math.floor(z/2.2)*311.7+b.seed%97)*43758.5)%1;return k<.09?.3:0}}return 1};
  b.lights=L.filter(l=>{const k=at(l.x,l.y,l.z);l.i*=G.dim*(k||0);return k>0});
  b.halos=b.halos.filter(h=>{const k=at(h[0],h[1],h[2]);for(let i=4;i<7;i++)h[i]*=(.3+.7*G.dim)*k;return k>0});
  if(b.panels)b.panels=b.panels.filter(p=>{const k=at(p[0],Z[0]?.y??0,p[1]);if(k&&p[4])p[4]=p[4].map(c=>c*G.dim*k);return k>0});
  for(const [name,B] of b.buf)if(name.startsWith('$glow'))for(let i=0;i<B.p.length/3;i++){const k=at(B.p[i*3],B.p[i*3+1],B.p[i*3+2]),c=i*4,m=k?(.35+.65*G.dim)*(k<1?.45:1):.012;for(let j=0;j<3;j++)B.c[c+j]*=m;if(k>0&&k<1)B.c[c+3]=Math.min(B.c[c+3],.2);if(!k)B.c[c+3]=1}
  b.dark=Z}
