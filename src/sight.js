// What can be seen from where you are. Everything that stands behind a wall, or behind you, is not sent to the graphics chip at all.
// The map is looked at from above, in metre squares: rays go out from your eyes, and from a step to every side of them, until they meet rock.
// Nothing here ever decides by a hair: a square next to one that can be seen counts as seen too, so that nothing can pop in round a corner.
const RAYS=720,STEP_=1.15,SX=[0,1,-1,0,0],SZ=[0,0,0,1,-1];
export class Sight{
  constructor(lv){const d=lv.grid;this.on=false;if(d?.solid){this.N=d.N;this.S=d.S;this.o=d.o;this.solid=d.solid}else if(lv.caveAt){const s=lv.size+2,N=this.N=Math.ceil(s*2);this.S=1;this.o=-s;this.solid=new Uint8Array(N*N);for(let j=0;j<N;j++)for(let i=0;i<N;i++){let open=0;for(const a of [.02,.5,.98])for(const c of [.02,.5,.98])if(lv.caveAt(this.o+i+a,this.o+j+c)>.3)open=1;this.solid[j*N+i]=open?0:1}}else return;
    const k=this.N*this.N;this.A=new Uint8Array(k);this.B=new Uint8Array(k);this.sum=new Int32Array((this.N+1)*(this.N+1));this.i=-1;this.px=1e9;this.pz=1e9;this.cell=new Uint8Array(k)}
  k(x,z){const i=Math.floor((x-this.o)/this.S),j=Math.floor((z-this.o)/this.S);return i<0||j<0||i>=this.N||j>=this.N?-1:j*this.N+i}
  rays(x,z,M,far){const {N,S,o,solid}=this;for(let r=0;r<RAYS;r++){const a=(r+.5)/RAYS*Math.PI*2,dx=Math.cos(a),dz=Math.sin(a);let i=Math.floor((x-o)/S),j=Math.floor((z-o)/S);const si=dx>0?1:-1,sj=dz>0?1:-1,tx=S/Math.abs(dx||1e-9),tz=S/Math.abs(dz||1e-9);let u=((dx>0?(i+1)*S+o-x:x-o-i*S))/Math.abs(dx||1e-9),v=((dz>0?(j+1)*S+o-z:z-o-j*S))/Math.abs(dz||1e-9);
      for(let t=0;t<far;){const k=j*N+i;M[k]=1;if(solid[k])break;if(u<v){t=u;u+=tx;i+=si}else{t=v;v+=tz;j+=sj}if(i<0||j<0||i>=N||j>=N)break}}}
  // a little every picture: one of the five places at a time. now: all at once
  update(x,z,far,now){if(!this.solid)return false;const k=this.k(x,z);if(k<0||this.solid[k]){this.on=false;this.i=-1;this.px=1e9;return false}
    do{if(this.i<0){if(Math.hypot(x-this.px,z-this.pz)<.3)return false;this.i=0;this.B.fill(0);this.nx=x;this.nz=z}
      const i=this.i,a=this.nx+SX[i]*STEP_,c=this.nz+SZ[i]*STEP_,q=this.k(a,c),h=this.k(this.nx+SX[i]*STEP_*.5,this.nz+SZ[i]*STEP_*.5);if(q>=0&&h>=0&&!this.solid[q]&&!this.solid[h])this.rays(a,c,this.B,far);this.i++;
      if(this.i>=5){this.i=-1;this.px=this.nx;this.pz=this.nz;this.settle();this.on=true;return true}}while(now);return false}
  // squares around those that are seen as well, and a table that says at once how many there are in any rectangle
  settle(){const {N,B,cell,sum}=this,M=N+1;cell.fill(0);for(let j=0;j<N;j++)for(let i=0;i<N;i++)if(B[j*N+i])for(let b=Math.max(0,j-1);b<=Math.min(N-1,j+1);b++)for(let a=Math.max(0,i-1);a<=Math.min(N-1,i+1);a++)cell[b*N+a]=1;for(let j=0;j<N;j++){let r=0;for(let i=0;i<N;i++){r+=cell[j*N+i];sum[(j+1)*M+i+1]=sum[j*M+i+1]+r}}}
  box(x0,z0,x1,z1){if(!this.on)return true;const {N,S,o,sum}=this,M=N+1,f=v=>Math.floor((v-o)/S);let a=f(x0),b=f(z0),c=f(x1),d=f(z1);/* what reaches out of the map is left alone */if(a<0&&c<0||b<0&&d<0||a>=N||b>=N)return true;a=Math.max(0,a);b=Math.max(0,b);c=Math.min(N-1,c);d=Math.min(N-1,d);return sum[(d+1)*M+c+1]-sum[b*M+c+1]-sum[(d+1)*M+a]+sum[b*M+a]>0}
  at(x,z,r=.5){return!this.on||this.box(x-r,z-r,x+r,z+r)}
}
// is it in front of your eyes, with plenty to spare for the edges of both of them and for a quick turn of the head?
export const ahead=(p,r,head,f,wide=.17)=>{const x=p.x-head.x,y=p.y-head.y,z=p.z-head.z,l=Math.hypot(x,y,z);if(l<r+1.5)return true;const c=(x*f.x+y*f.y+z*f.z)/l,s=Math.min(1,r/l);/* cos(a-b) */const e=Math.acos(Math.max(-1,Math.min(1,c)))-Math.asin(s);return Math.cos(Math.max(0,e))>wide};
