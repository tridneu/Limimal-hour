// A flat screen in the world that fingers can press and controllers can point at.
import * as THREE from '../vendor/three.module.js';
export const FONT='"Segoe UI",system-ui,sans-serif';
export class Pane{
  constructor(W,H,wide,order=46){this.W=W;this.H=H;this.pw=wide;this.ph=wide*H/W;const c=this.c=document.createElement('canvas');c.width=W;c.height=H;this.x=c.getContext('2d');this.t=new THREE.CanvasTexture(c);this.t.colorSpace=THREE.SRGBColorSpace;this.t.anisotropy=8;this.m=new THREE.Mesh(new THREE.PlaneGeometry(this.pw,this.ph),new THREE.MeshBasicMaterial({map:this.t,toneMapped:false,side:THREE.DoubleSide}));this.m.renderOrder=order;this.m.visible=false;this.B=[];this.hot=null;this.in=[0,0]}
  get open(){return this.m.visible}
  place(head,fwd,d=.55,down=.08){const f=(this._d??=new THREE.Vector3()).copy(fwd).setY(0);if(f.lengthSq()<.01)f.set(0,0,-1);f.normalize();this.m.position.copy(head).addScaledVector(f,d);this.m.position.y-=down;this.m.rotation.set(0,Math.atan2(-f.x,-f.z),0);this.m.rotateX(-.1);this.m.updateMatrixWorld(true)}
  key(r){return r.id+'|'+JSON.stringify(r.v??'')}
  btn(id,X,Y,w,h,l,o={}){const x=this.x,r={id,v:o.v,X,Y,W:w,H:h,off:o.off};this.B.push(r);const hot=!o.off&&this.hot===this.key(r);x.fillStyle=o.off?'#202226':hot?'#ffe08a':o.fill||(o.on?'#b8862a':o.bad?'#6a2620':'#2b2f36');x.beginPath();x.roundRect(X,Y,w,h,o.r??12);x.fill();x.fillStyle=o.off?'#6a6a66':hot?'#1a1204':'#f4efe2';x.font=`700 ${o.z||28}px ${FONT}`;x.textAlign='center';x.textBaseline='middle';x.fillText(l,X+w/2,Y+h/2+2,w-16);x.textAlign='left'}
  txt(q,X,Y,z=28,c='#f4efe2',m=9999,w=500){const x=this.x;x.fillStyle=c;x.font=`${w} ${z}px ${FONT}`;x.textAlign='left';x.textBaseline='middle';x.fillText(q,X,Y,m)}
  lines(t,z,m,w=500){const x=this.x,o=[];x.font=`${w} ${z}px ${FONT}`;let l='';for(const q of String(t).split(' ')){if(l&&x.measureText(l+' '+q).width>m){o.push(l);l=q}else l=l?l+' '+q:q}if(l)o.push(l);return o}
  show(){this.m.visible=true;this.draw()} hide(){this.m.visible=false;this.hot=null}
  point(u,v,press,held){const X=u*this.W,Y=(1-v)*this.H,r=this.B.find(b=>!b.off&&X>=b.X&&X<=b.X+b.W&&Y>=b.Y&&Y<=b.Y+b.H)||null,k=r?this.key(r):null;if(k!==this.hot){this.hot=k;this.draw()}this.drag?.(X,Y,press,held,r);if(press&&r)this.do(r.id,r.v);return !!r}
  local(p){return this.m.worldToLocal((this._p??=new THREE.Vector3()).copy(p))}
  // fingertip; near is true while the hand is close enough that it should be pointing
  poke(i,tip){const p=this.local(tip),w=this.pw/2,h=this.ph/2,near=Math.abs(p.x)<w+.04&&Math.abs(p.y)<h+.04&&Math.abs(p.z)<.16,on=near&&p.z<.02&&p.z>-.07&&Math.abs(p.x)<w&&Math.abs(p.y)<h;let hit=false;if(on){hit=this.point(p.x/this.pw+.5,p.y/this.ph+.5,!this.in[i],true)&&!this.in[i];this.in[i]=1}else if(p.z>.032||!near){if(this.in[i])this.drag?.(0,0,false,false,null);this.in[i]=0}return{near,hit}}
  // a pointing hand, or the middle of the view; returns how far away the screen is, or 0
  ray(o,d,press,held=false){const n=(this._n??=new THREE.Vector3()).set(0,0,1).applyQuaternion(this.m.quaternion),k=(this._o??=new THREE.Vector3()).copy(this.m.position).sub(o).dot(n)/d.dot(n);if(!(k>0&&k<5))return 0;const p=this.local(this._o.copy(o).addScaledVector(d,k));if(Math.abs(p.x)>this.pw/2||Math.abs(p.y)>this.ph/2)return 0;this.point(p.x/this.pw+.5,p.y/this.ph+.5,press,held);return k}
  do(){} draw(){}
}
