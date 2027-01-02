// Solid things for a land without an end: the same shapes as everywhere else in the game, but they can be taken away again, and it does not matter how far out they are. Under them lie the hills.
import {World} from '../world.js';import {Land} from './land.js';
const C=2,N=64,wrap=v=>((v%N)+N)%N;
export class Town extends World{
  constructor(seed){super(C*N/2,-20,60);this.n=N;this.cells=new Array(N*N);this.base=null;this.floor=null;this.k=0;this.land=new Land(seed)}
  _cell(x){return wrap(Math.floor(x/C))}
  closest(x,y,z){const h=super.closest(x,y,z),L=this.land,d=y-L.g(x,z);if(d<h.d*2.2){const m=1/Math.sqrt(1+L.sx*L.sx+L.sz*L.sz),e=d*m;if(e<h.d){h.d=e;h.s=0;h.nx=-L.sx*m;h.ny=m;h.nz=-L.sz*m;h.o=null}}return h}
  _put(o){const M=.7;o.id=this.k++;o.cl=[];const i0=Math.floor((o.x-o.ex-M)/C),i1=Math.floor((o.x+o.ex+M)/C),j0=Math.floor((o.z-o.ez-M)/C),j1=Math.floor((o.z+o.ez+M)/C);for(let i=i0;i<=i1;i++)for(let j=j0;j<=j1;j++){const k=wrap(i)*N+wrap(j),L=this.cells[k]??=[];L.push(o);o.cl.push(k)}return o}
  remove(o){if(!o?.cl)return;for(const k of o.cl){const L=this.cells[k],i=L.indexOf(o);if(i>=0){L.splice(i,1);L.n_=0}}o.cl=null}
}
