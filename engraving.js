import * as THREE from './vendor/three.module.min.js';
import { inscriptions } from './data/inscriptions.js';

// Letter skeletons drawn from the angular forms in the folding plate to p. 96.
// Width is in cap-height units. Coordinates are x and y down from the cap line.
const alphabet = {
  Α:[.75,[[0,1,.36,0,.75,1],[.15,.63,.59,.63]]],
  Β:[.60,[[.02,1,.02,0,.36,0,.52,.11,.53,.32,.41,.46,.02,.47],[.41,.46,.57,.56,.57,.84,.44,.98,.02,1]]],
  Γ:[.53,[[.02,1,.02,0,.51,0]]],
  Δ:[.75,[[.01,1,.36,0,.74,1,.01,1]]],
  Ε:[.55,[[.54,0,.02,0,.02,1,.55,1],[.02,.5,.44,.49]]],
  Ζ:[.63,[[.02,0,.61,0,.02,1,.63,1]]],
  Η:[.71,[[.02,0,.02,1],[.69,0,.69,1],[.02,.49,.69,.49]]],
  Θ:[.78,[['o',.39,.50,.38,.49,0,360],[.25,.5,.53,.5]]],
  Ι:[.16,[[.08,0,.08,1]]],
  Κ:[.63,[[.02,0,.02,1],[.59,0,.02,.53,.63,1]]],
  Λ:[.72,[[.01,1,.34,0,.71,1]]],
  Μ:[.90,[[.02,1,.06,0,.45,.70,.84,0,.88,1]]],
  Ν:[.71,[[.02,1,.02,0,.69,1,.69,0]]],
  Ξ:[.62,[[.01,0,.61,0],[.1,.51,.52,.51],[.01,1,.61,1]]],
  Ο:[.77,[['o',.385,.52,.37,.475,0,360]]],
  Π:[.72,[[.02,1,.02,0,.70,0,.70,1]]],
  Ρ:[.60,[[.02,1,.02,.01,.36,0,.54,.11,.55,.33,.42,.47,.02,.47]]],
  Σ:[.63,[[.63,.03,.01,0,.34,.49,.02,1,.63,.98]]],
  Τ:[.65,[[.01,0,.64,0],[.325,0,.325,1]]],
  Υ:[.64,[[.01,0,.32,.49,.63,0],[.32,.49,.32,1]]],
  Φ:[.80,[['o',.4,.50,.39,.29,0,360],[.4,0,.4,1]]],
  Χ:[.71,[[.02,0,.69,1],[.69,0,.02,1]]],
  Ψ:[.72,[[.36,0,.36,1],[.02,0,.04,.34,.17,.52,.36,.57,.55,.50,.68,.32,.70,0]]],
  Ω:[.82,[['o',.41,.45,.39,.43,132,408],[.02,.97,.24,.97,.15,.766],[.67,.769,.59,.97,.81,.97]]],
};

function texture(canvas, colour=false) {
  const out=new THREE.CanvasTexture(canvas);
  out.anisotropy=8;
  if(colour)out.colorSpace=THREE.SRGBColorSpace;
  return out;
}
function canvas(w,h) {
  const c=document.createElement('canvas');c.width=w;c.height=h;return c;
}
function makeGrooves(inscription,face) {
  const width=face.width>10?4096:2048, height=Math.max(54,Math.round(width*face.height/face.width));
  const field=canvas(width,height);
  const g=field.getContext('2d',{willReadFrequently:true});
  g.fillStyle='#000';g.fillRect(0,0,width,height);
  const cap=inscription.number==='1'?height*.59:height*.67;
  const line=inscription.engraved[face.lines[0]];
  const gods=line.indexOf('ΑΠΟΛΛΩΝΙ');
  const advance=[...line].map((ch,i)=>{
    const high=inscription.number==='1'&&i<gods?.79:1;
    const unit=ch===' '?(inscription.number==='1'?.23:.30):(alphabet[ch][0]+.15);
    return {ch,high,width:unit*high*cap};
  });
  const lineWidth=advance.reduce((n,v)=>n+v.width,0);
  // Use the published length for the hall. Both gate lines are spaced
  // independently across their fasciae, following the reconstructed blocks.
  const scale=(width-42)/lineWidth, baseline=height*.79;
  let x=20;
  const strokes=[];
  for(const [i,{ch,high,width:w}] of advance.entries()) {
    if(ch!==' '){
      const h=high*cap,base=baseline+(Math.sin(i*17.82)*.021*h);
      for(const path of alphabet[ch][1]){
        const p=new Path2D();
        if(path[0]==='o'){
          const [,cx,cy,rx,ry,a,b]=path;
          p.ellipse(x+cx*h*scale,base-h+cy*h,rx*h*scale,ry*h,0,a*Math.PI/180,b*Math.PI/180);
        }else for(let k=0;k<path.length;k+=2){
          const u=x+path[k]*h*scale,v=base-h+path[k+1]*h;
          if(k===0)p.moveTo(u,v);else p.lineTo(u,v);
        }
        strokes.push([p,Math.max(1.5,h*.111*(.87+.22*Math.sin(i*71.2)**2))]);
      }
    }
    x+=w*scale;
  }
  g.lineJoin='round';g.lineCap='square';
  for(const [factor,luminance] of [[1,59],[.70,113],[.43,170],[.20,225]]){
    g.strokeStyle='rgb('+[luminance,luminance,luminance].join(',')+')';
    for(const [p,w] of strokes){g.lineWidth=w*factor;g.stroke(p);}
  }
  const pixels=g.getImageData(0,0,width,height).data;
  const colour=canvas(width,height), normal=canvas(width,height);
  const cc=colour.getContext('2d'), nc=normal.getContext('2d');
  const albedo=cc.createImageData(width,height), tangent=nc.createImageData(width,height);
  const value=(x,y)=>pixels[(Math.max(0,Math.min(height-1,y))*width+Math.max(0,Math.min(width-1,x)))*4]/255;
  for(let y=0;y<height;y++)for(let x=0;x<width;x++){
    const i=(y*width+x)*4,v=value(x,y);
    // The groove height is negative. An OpenGL normal responds to the
    // live directional light, while the colour only supplies soft occlusion.
    const dx=(value(x+1,y)-value(x-1,y))*1.72,dy=(value(x,y-1)-value(x,y+1))*1.72;
    const d=Math.hypot(dx,dy,1);
    tangent.data.set([128+127*dx/d,128+127*dy/d,128+127/d,255],i);
    const shade=167-87*v;
    albedo.data.set([shade,shade-2,shade-7,Math.min(221,281*v+74*Math.min(1,Math.hypot(dx,dy)))],i);
  }
  cc.putImageData(albedo,0,0);nc.putImageData(tangent,0,0);
  return {map:texture(colour,true),normalMap:texture(normal)};
}

export function makeEngravings(architecture) {
  const group=new THREE.Group(); group.name='Restored inscriptions';
  for(const record of inscriptions.filter(r=>r.engraved)){
    for(const face of architecture.userData.inscriptionSurfaces[record.id]){
      const maps=makeGrooves(record,face);
      const material=new THREE.MeshStandardMaterial({
        ...maps, transparent:true, depthWrite:false, roughness:.76,
        polygonOffset:true, polygonOffsetFactor:-1, polygonOffsetUnits:-1,
      });
      const mesh=new THREE.Mesh(new THREE.PlaneGeometry(face.width,face.height),material);
      mesh.rotation.y=Math.PI/2;mesh.position.set(face.x,face.y,face.z);mesh.renderOrder=2;
      mesh.name=record.title+(record.number==='2'?(face.lines[0]===0?' · upper fascia':' · middle fascia'):'');
      mesh.userData={inscription:record.id,element:record.element,source:'Milet I.2 '+record.number,locator:record.locator,
        description:'Restored lettering, modelled as incised strokes. See the inscription entry for the surviving evidence.'};
      group.add(mesh);
    }
  }
  return group;
}
