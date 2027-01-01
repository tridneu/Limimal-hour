// Walking a line no wider than your foot. You begin to sway, more the faster you go; it pushes you to one side, never turns or shakes your view.
// Arms out wide, a hand on the line, or standing still for a moment, and you have your feet under you again.
import {clamp} from './util.js';
export class Balance{
  constructor(){this.w=0;this.on=0;this.t=0;this.bz=0;this.told=0}
  // which line you are on, if there is nothing on either side of it
  line(beams,world,h){for(const [x0,z0,x1,z1,y] of beams||[]){if(h.y<y+.25||h.y>y+2.3)continue;const dx=x1-x0,dz=z1-z0,l=Math.hypot(dx,dz),ux=dx/l,uz=dz/l,a=(h.x-x0)*ux+(h.z-z0)*uz,s=(h.x-x0)*uz-(h.z-z0)*ux;if(a<0||a>l||Math.abs(s)>.5)continue;const px=x0+ux*a,pz=z0+uz*a,deep=k=>{const f=world.floorY(px+uz*k,y+.3,pz-ux*k,2.5);return f==null};if(deep(.62)&&deep(-.62))return{x:uz,z:-ux,s,y}}return null}
  // o: {loco, head, hands:[{p}], beams, world, buzz(side,amount,ms), sound(k), tell()}. Returns how far you are leaning, -1 to 1
  tick(dt,o){const {loco,head,hands}=o,near=o.beams?.length&&!loco.pow.fly&&!loco.frozen?this.line(o.beams,o.world,head):null;this.t+=dt;if(!near){this.on=Math.max(0,this.on-dt*3);this.w*=Math.exp(-dt*5);return 0}
    if(this.on<=0&&!this.told){this.told=1;o.tell?.()}this.on=Math.min(1,this.on+dt*1.5);
    const v=Math.hypot(loco.vel.x,loco.vel.z)+(o.pace||0)*.5,A=hands[0].p,B=hands[1].p,wide=Math.hypot(A.x-B.x,A.z-B.z),free=Math.min(A.y,B.y)>near.y+.35,arms=clamp((wide-.95)/.45,0,1)*(free?1:0),hold=loco.hands.some(h=>h.hit)&&v<.8?.7:0,rest=v<.3?.45:0,steady=Math.max(arms,hold,rest),gust=Math.sin(this.t*1.7)*.6+Math.sin(this.t*2.9+1.3)*.4;
    this.w+=dt*(gust*(.28+.34*Math.min(v,4))+this.w*(.35+.42*Math.min(v,4))-this.w*(3.4*arms+2.2*hold+1.3*rest));this.w=clamp(this.w,-1.25,1.25);
    const a=Math.abs(this.w);let push=a>.28?Math.sign(this.w)*(a-.28)*.62*(1-steady*.7):0;if(a>=1.2){push=Math.sign(this.w)*1.6}push*=this.on;
    if(push){const X=near.x*push*dt,Z=near.z*push*dt;loco.nudge(X,Z)}
    if((this.bz-=dt)<0&&a>.18){this.bz=.13;o.buzz?.(this.w*near.x*o.right.x+this.w*near.z*o.right.z>0?1:0,clamp(a*.55,0,.6),45)}if((this.cr=(this.cr||1)-dt)<0&&a>.45){this.cr=1.1-.5*a;o.sound?.(a)}return this.w*this.on}
}
