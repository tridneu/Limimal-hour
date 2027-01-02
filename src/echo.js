// Everybody in front of a mirror, a second time behind the glass. Nothing is posed twice: the reflection borrows the bones,
// the clothes and the skin of the real body, and only stands on the other side.
import * as THREE from '../vendor/three.module.js';
const M4=THREE.Matrix4,V=THREE.Vector3,f=new V(),d=new V();
export class Echo{
  // R: how the mirror turns the room over. X: where the glass is. Z: its middle
  constructor(parent,X,Z){this.g=new THREE.Group();parent.add(this.g);this.X=X;this.Z=Z;this.R=new M4().set(-1,0,0,2*X,0,1,0,0,0,0,1,0,0,0,0,1);this.m=new Map();this.n=0;this.DEEP=6.7}
  copy(o){const e=o.isSkinnedMesh?new THREE.SkinnedMesh(o.geometry,o.material):o.isInstancedMesh?new THREE.InstancedMesh(o.geometry,o.material,o.count):new THREE.Mesh(o.geometry,o.material);
    if(o.isSkinnedMesh){e.bindMode='detached';e.bind(o.skeleton,o.bindMatrix)}e.matrixAutoUpdate=false;e.frustumCulled=false;e.raycast=()=>{};this.g.add(e);return e}
  // does somebody with their eyes here, looking there, see this glass at all?
  seen(eye,hq){const x=this.X-eye.x;if(x<-.1||x>7||Math.abs(eye.z-this.Z)>1.4+x*1.6)return false;f.set(0,0,-1).applyQuaternion(hq);d.set(x+.3,0,this.Z-eye.z).normalize();return f.x*d.x+f.z*d.z>-.25}
  // L: [{root, at: where they stand, av: the body when it is a player}]
  update(L,eye,hq){const n=++this.n;if(L.length&&this.seen(eye,hq))for(const w of L){const q=this.X-w.at.x;if(!w.root.visible||q<-.1||q>this.DEEP)continue;
      // would the glass show this spot? The line from the eye to the reflection has to cross it
      const p=this.X-eye.x,z=eye.z+(w.at.z-eye.z)*p/Math.max(.05,p+q);if(Math.abs(z-this.Z)>1.9)continue;
      const av=w.av,far=av?.far&&p+q>4.2;w.root.updateMatrixWorld();w.root.traverseVisible(o=>{if(!o.isMesh||av?.far&&(o===av.far||o===av.body.mesh))return;this.put(o,n)});
      if(av&&av.body.root.visible)this.put(far?av.far:av.body.mesh,n)}
    for(const [o,e] of this.m)if(e.n!==n){e.visible=false;if(n-e.n>300){this.drop(o,e)}}}
  put(o,n){let e=this.m.get(o);if(!e)this.m.set(o,e=this.copy(o));e.n=n;e.visible=true;e.geometry=o.geometry;e.material=o.material;e.renderOrder=o.renderOrder;if(o.isInstancedMesh){e.instanceMatrix=o.instanceMatrix;e.instanceColor=o.instanceColor;e.count=o.count}e.matrix.multiplyMatrices(this.R,o.isSkinnedMesh?o.bindMatrix:o.matrixWorld);e.matrixWorldNeedsUpdate=true}
  drop(o,e){e.removeFromParent();this.m.delete(o)}
  // the shapes and skins belong to the real bodies: here they are only let go of
  clear(){for(const [o,e] of this.m)this.drop(o,e);this.g.removeFromParent()}
}
