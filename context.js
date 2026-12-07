import * as THREE from './vendor/three.module.min.js';
import {mergeGeometries} from './vendor/BufferGeometryUtils.js';
import {HAMBURG} from './data/context-hamburg.js';

const mapY=-.011;

export function makeHamburgPlan(){
  const triangles=[],lines=[];
  for(const feature of HAMBURG.features){
    for(const polygon of feature.rings){
      const ring=points=>points.slice(0,-1).map(([x,z])=>new THREE.Vector2(x,-z));
      const outline=ring(polygon[0]);
      if(outline.length<3)continue;
      const shape=new THREE.Shape(outline);
      shape.holes=polygon.slice(1).filter(p=>p.length>3).map(p=>new THREE.Path(ring(p)));
      const geometry=new THREE.ShapeGeometry(shape).rotateX(-Math.PI/2).translate(0,mapY,0);
      triangles.push(geometry);
      for(const sequence of polygon){
        for(let i=1;i<sequence.length;i++){
          const [x0,z0]=sequence[i-1],[x1,z1]=sequence[i];
          lines.push(x0,mapY+.001,z0,x1,mapY+.001,z1);
        }
      }
    }
  }
  const group=new THREE.Group();
  group.name=HAMBURG.credits.title;group.userData=HAMBURG.credits;
  const fill=new THREE.Mesh(mergeGeometries(triangles),new THREE.MeshBasicMaterial({
    color:0x879b8c,opacity:.27,transparent:true,depthWrite:false,side:THREE.DoubleSide,
  }));
  triangles.forEach(g=>g.dispose());
  const outline=new THREE.BufferGeometry();
  outline.setAttribute('position',new THREE.Float32BufferAttribute(lines,3));
  group.add(fill,new THREE.LineSegments(outline,new THREE.LineBasicMaterial({
    color:0x51665a,opacity:.76,transparent:true,depthWrite:false,
  })));
  return group;
}

export const hamburgLabels=HAMBURG.features.filter(f=>f.label)
  .map(({label,point:[x,z]})=>({label,anchor:[x,mapY+.002,z]}));
export const mapCredits=HAMBURG.credits;
