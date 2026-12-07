import * as THREE from './vendor/three.module.min.js';

export const walkKeys=new Set(['KeyW','KeyA','KeyS','KeyD','ArrowLeft','ArrowRight','ArrowUp','ArrowDown']);
const floors=new Set(['platform','orchestra','stairs','rear-stairs','seats-lower','seats-upper','court-floor',
  'propylon-steps','monument-foundation','monument-restoration']);
const solids=new Set([...floors,'hall-lower','upper-walls','court-walls','court-order','propylon-order','timber']);
const down=new THREE.Vector3(0,-1,0);
const cellSize=1.5;
const eyeHeight=1.62;
const stepHeight=.40;
const key=(x,z)=>Math.floor(x/cellSize)+','+Math.floor(z/cellSize);

class CollisionGrid {
  constructor(meshes){
    this.cells=new Map();
    this.a=new THREE.Vector3();this.b=this.a.clone();this.c=this.a.clone();this.hit=this.a.clone();
    this.ray=new THREE.Ray();
    for(const mesh of meshes){
      if(!solids.has(mesh.userData.id))continue;
      const pos=mesh.geometry.attributes.position;
      const normal=mesh.geometry.attributes.normal;
      for(let i=0;i<pos.count;i+=3){
        const y=Math.abs(normal.getY(i)+normal.getY(i+1)+normal.getY(i+2))/3;
        if((y>.43&&!floors.has(mesh.userData.id)) || (y>.43&&normal.getY(i)<0)) continue;
        const a=this.a.fromBufferAttribute(pos,i), b=this.b.fromBufferAttribute(pos,i+1),c=this.c.fromBufferAttribute(pos,i+2);
        if(Math.min(a.y,b.y,c.y)>7.1)continue;
        const left=Math.floor(Math.min(a.x,b.x,c.x)/cellSize),right=Math.floor(Math.max(a.x,b.x,c.x)/cellSize);
        const near=Math.floor(Math.min(a.z,b.z,c.z)/cellSize),far=Math.floor(Math.max(a.z,b.z,c.z)/cellSize);
        const entry={mesh,pos,i,floor:y>.43};
        for(let x=left;x<=right;x++)for(let z=near;z<=far;z++){
          const coord=x+','+z;
          if(!this.cells.has(coord))this.cells.set(coord,[]);
          this.cells.get(coord).push(entry);
        }
      }
    }
  }
  intersect(list,origin,dir,maxDistance,floor){
    this.ray.set(origin,dir);
    let nearest=maxDistance;
    for(const t of list){
      if(t.floor!==floor||!t.mesh.visible)continue;
      this.a.fromBufferAttribute(t.pos,t.i);this.b.fromBufferAttribute(t.pos,t.i+1);this.c.fromBufferAttribute(t.pos,t.i+2);
      const hit=this.ray.intersectTriangle(this.a,this.b,this.c,false,this.hit);
      if(hit&&!(t.mesh.material.clippingPlanes||[]).some(p=>p.distanceToPoint(hit)<0)){
        nearest=Math.min(nearest,hit.distanceTo(origin));
      }
    }
    return nearest<maxDistance?nearest:null;
  }
  floor(x,z,ceiling,maxDrop){
    const list=this.cells.get(key(x,z))||[];
    const distance=this.intersect(list,new THREE.Vector3(x,ceiling,z),down,maxDrop,true);
    if(distance!==null)return ceiling-distance;
    const street=-.016;
    return ceiling>=street&&ceiling-maxDrop<=street?street:null;
  }
  blocked(x,z,y,dx,dz,margin){
    const len=Math.hypot(dx,dz);
    if(!len)return false;
    const vx=dx/len,vz=dz/len,dir=new THREE.Vector3(vx,0,vz);
    for(const side of[-.145,0,.145]){
      const ox=x-vz*side,oz=z+vx*side;
      const start=key(ox,oz),end=key(ox+vx*(len+margin),oz+vz*(len+margin));
      const list=this.cells.get(start)??[];
      const candidates=start===end?list:list.concat(this.cells.get(end)??[]);
      for(const height of[.45,1.25]){
        if(this.intersect(candidates,new THREE.Vector3(ox,y+height,oz),dir,len+margin,false)!==null)return true;
      }
    }
    return false;
  }
}

export const walkStops={
  street:{x:39.4,z:0,ceiling:.3,yaw:Math.PI/2},
  court:{x:20.3,z:0,ceiling:.65,yaw:Math.PI/2},
  stoa:{x:18.8,z:-13.18,ceiling:.45,yaw:Math.PI/2},
  hall:{x:-5.94,z:0,ceiling:.60,yaw:Math.PI/2},
  seating:{x:-20,z:.04,ceiling:4.1,yaw:-Math.PI/2},
};

export class WalkControls {
  constructor(camera,controls,meshList){
    this.camera=camera;this.controls=controls;this.meshList=meshList;
    this.keys=new Set();this.active=false;this.yaw=0;this.pitch=0;
    this.last=0;this.floor=0;
    this.look=new THREE.Vector3();
  }
  start(where='street'){
    this.grid ||=new CollisionGrid(this.meshList);
    this.active=true;this.controls.enabled=false;this.keys.clear();this.last=0;
    const s=walkStops[where]??walkStops.street;
    this.yaw=s.yaw;this.pitch=0;
    this.floor=this.grid.floor(s.x,s.z,s.ceiling,8)??-.50;
    this.camera.position.set(s.x,this.floor+eyeHeight,s.z);
    this.orient();
  }
  stop(){
    if(!this.active)return;
    this.active=false;this.keys.clear();this.last=0;this.controls.enabled=true;
  }
  turn(dx,dy){
    this.yaw-=dx*.0042;
    this.pitch=THREE.MathUtils.clamp(this.pitch-dy*.0042,-1.20,1.22);
    this.orient();
  }
  orient(){
    this.look.set(-Math.sin(this.yaw)*Math.cos(this.pitch),Math.sin(this.pitch),-Math.cos(this.yaw)*Math.cos(this.pitch));
    this.controls.target.copy(this.camera.position).addScaledVector(this.look,5);
    this.camera.lookAt(this.controls.target);
  }
  update(now){
    if(!this.active)return false;
    const elapsed=this.last?Math.min(.27,(now-this.last)/1000):1/60;
    this.last=now;
    const keys=this.keys, k=(a,b)=>Number(keys.has(a))-Number(keys.has(b));
    const turn=k('ArrowLeft','ArrowRight'),look=k('ArrowUp','ArrowDown');
    if(turn||look)this.turn(turn*-elapsed*230,look*elapsed*-200);
    const f=k('KeyW','KeyS'),s=k('KeyD','KeyA'),p=this.camera.position;
    if(f||s){
      const distance=2.48*elapsed/Math.hypot(f,s);
      const dx=(-Math.sin(this.yaw)*f+Math.cos(this.yaw)*s)*distance;
      const dz=(-Math.cos(this.yaw)*f-Math.sin(this.yaw)*s)*distance;
      const attempt=(x,z)=>{
        if(Math.abs(p.x+x)>82||Math.abs(p.z+z)>62)return false;
        if(this.grid.blocked(p.x,p.z,this.floor,x,z,.16))return false;
        const floor=this.grid.floor(p.x+x,p.z+z,this.floor+stepHeight,stepHeight+.57);
        if(floor===null)return false;
        this.floor=floor;p.x+=x;p.z+=z;return true;
      };
      const intervals=Math.max(1,Math.ceil(Math.hypot(dx,dz)/.09)),u=dx/intervals,v=dz/intervals;
      for(let i=0;i<intervals;i++)if(!attempt(u,v)){attempt(u,0);attempt(0,v);}
    }
    const moveY=this.floor+eyeHeight-p.y;
    if(Math.abs(moveY)>.003)p.y+=moveY*Math.min(1,elapsed*17);
    if(f||s||turn||look||Math.abs(moveY)>.003)this.orient();
    if(keys.size||Math.abs(moveY)>.003)return true;
    this.last=0;
    return false;
  }
}
