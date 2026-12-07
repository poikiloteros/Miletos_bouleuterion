/* Parametric Miletos architecture. Metres, X east, Y up, Z south.
 * K1908 locators and the distinction between measured, derived and restored
 * dimensions live in data/model.json. No Miletos survey mesh is implied.
 * Architectural dimensions are recorded in the element and parameter catalogues. */
import * as THREE from './vendor/three.module.min.js';
import { mergeGeometries } from './vendor/BufferGeometryUtils.js';
import { materialUV, materialPalette } from './materials.js';

const TAU = Math.PI * 2;
const norm = g => { if (g.index) { const q = g.toNonIndexed(); g.dispose(); g = q; } for (const k of Object.keys(g.attributes)) if (!['position','normal'].includes(k)) g.deleteAttribute(k); if (!g.attributes.normal) g.computeVertexNormals(); return g; };
function box(x,y,z,w,h,d) { return norm(new THREE.BoxGeometry(w,h,d).translate(x,y+h/2,z)); }
function lathe(profile,x,y,z,seg=48) { return norm(new THREE.LatheGeometry(profile.map(p=>new THREE.Vector2(...p)),seg).translate(x,y,z)); }
function bar(profile,length,x,y,z,nx,nz) {
  const shape=new THREE.Shape(profile.map(p=>new THREE.Vector2(...p)));
  const g=new THREE.ExtrudeGeometry(shape,{depth:length,bevelEnabled:false,curveSegments:4});
  g.translate(0,0,-length/2);g.rotateY(Math.atan2(-nz,nx));g.translate(x,y,z);return norm(g);
}
function beam(a,b,w=.18,d=w) {
  const v=new THREE.Vector3(...a),q=new THREE.Vector3(...b),delta=q.clone().sub(v);
  const g=new THREE.BoxGeometry(w,delta.length(),d);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),delta.normalize()));g.translate(...v.add(q).multiplyScalar(.5).toArray());return norm(g);
}
function tube(points,r=.013,segments=24,sides=5) { return norm(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p))),segments,r,sides,false)); }
function flute(x,y,z,h,r0,r1,n=20,depth=.022) {
  const radial=n*6,levels=6,pos=[],ind=[];
  for(let j=0;j<=levels;j++)for(let i=0;i<=radial;i++) {
    const t=j/levels,a=i/radial*TAU;
    const r=r0+(r1-r0)*t+.006*Math.sin(Math.PI*t)-depth*Math.pow(Math.sin(a*n/2),2);
    pos.push(x+r*Math.cos(a),y+t*h,z+r*Math.sin(a));
  }
  for(let j=0;j<levels;j++)for(let i=0;i<radial;i++) { const a=j*(radial+1)+i,b=a+radial+1;ind.push(a,b,a+1,b,b+1,a+1); }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(ind);g.computeVertexNormals();return norm(g);
}
function ringProfile(cx,cz,r,profile,a0,a1,maxArc=.25,cut=null) {
  // Profile is a solid cross-section swept along a circular seat block.
  const shape=new THREE.Shape(profile.map(p=>new THREE.Vector2(...p)));
  const depth=Math.max(2,Math.ceil((a1-a0)*r/maxArc));
  const g=new THREE.ExtrudeGeometry(shape,{depth:1,steps:depth,bevelEnabled:false,curveSegments:2});
  const p=g.attributes.position;
  const fixedStart=cut!==null&&Math.abs(a0-Math.acos(cut/r))<.01;
  const fixedEnd=cut!==null&&Math.abs(a1-(TAU-Math.acos(cut/r)))<.01;
  for(let i=0;i<p.count;i++) {const rr=r+p.getX(i),aa=fixedStart?Math.acos(cut/rr):a0,bb=fixedEnd?TAU-Math.acos(cut/rr):a1,a=aa+p.getZ(i)*(bb-aa);p.setXYZ(i,cx+rr*Math.cos(a),p.getY(i),cz+rr*Math.sin(a));}
  g.computeVertexNormals();return norm(g);
}
function leaf(h,w,bend) {
  // The scalloped lobes turn over around a raised central rib. A smooth
  // surface catches raking light without a flat silhouette or saw edges.
  const levels=24,cross=6,pos=[],indices=[];
  for(let j=0;j<=levels;j++){
    const t=j/levels,base=Math.pow(1-t,.65)*Math.pow(.34+Math.sin(Math.PI*t*.93),.75);
    const lobes=.62+.38*Math.pow(.5+.5*Math.sin(t*Math.PI*12-.83),1.5);
    const half=Math.max(.006,w*.52*base*lobes);
    for(let i=0;i<=cross;i++){
      const u=i/cross*2-1;
      const relief=bend*(t*t+.32*Math.pow(Math.abs(u),1.9)*Math.sin(Math.PI*t))
        + .018*Math.pow(1-Math.abs(u),2.3)*Math.sin(Math.PI*t);
      pos.push(u*half,h*t+Math.abs(u)*h*.041*Math.sin(Math.PI*t),relief);
    }
  }
  for(let j=0;j<levels;j++)for(let i=0;i<cross;i++){
    const a=j*(cross+1)+i,b=a+cross+1;
    indices.push(a,a+1,b,b,a+1,b+1);
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(indices);
  g.computeVertexNormals();return norm(g);
}
function abacus(d,x,y,z){
  const vertices=[],perSide=12,contour=[];
  for(let side=0;side<4;side++){
    const theta=side*Math.PI/2;
    for(let i=0;i<perSide;i++){
      const t=i/perSide,u=(t-.5)*d*1.45;
      const v=d*(.725-.155*Math.sin(Math.PI*t)**1.22);
      contour.push([u*Math.cos(theta)+v*Math.sin(theta),v*Math.cos(theta)-u*Math.sin(theta)]);
    }
  }
  const section=[[.94,0],[.974,.019],[.98,.039],[.99,.052],[1.014,.062],[1.022,.077],[1.022,.097]];
  const point=([u,v],[scale,h])=>[x+u*scale,y+h,z+v*scale];
  for(let j=0;j<section.length-1;j++)for(let i=0;i<contour.length;i++){
    const next=(i+1)%contour.length,a=point(contour[i],section[j]),b=point(contour[next],section[j]);
    const c=point(contour[next],section[j+1]),e=point(contour[i],section[j+1]);
    vertices.push(...a,...b,...c,...a,...c,...e);
  }
  const plane=new THREE.Shape(contour.map(([u,v])=>new THREE.Vector2(u,-v)));
  const cap=new THREE.ShapeGeometry(plane).rotateX(-Math.PI/2).scale(1.022,1,1.022).translate(x,y+.097,z);
  return mergeGeometries([norm(roofMesh(vertices)),norm(cap)]);
}
function column(type,x,y,z,h,d,rot=0) {
  const g=[],r=d/2,capH=type==='corinthian'? .778: type==='ionic'? .38:.26;
  const baseH=type==='doric'?.08:.4,shaftH=h-capH-baseH;
  if(type==='doric')g.push(lathe([[r*1.15,0],[r*1.15,.055],[r,.08]],x,y,z));
  else {
    g.push(box(x,y,z,d*1.32,.08,d*1.32));
    g.push(lathe([[r*1.29,.08],[r*1.3,.12],[r*1.27,.16],[r*1.12,.2],[r*1.02,.24],[r*1.1,.28],[r*1.18,.30],[r*1.13,.35],[r,.4]],x,y,z));
  }
  g.push(flute(x,y+baseH,z,shaftH,r,r*.80,type==='doric'?20:24,type==='doric'?.024:.028));
  const cy=y+baseH+shaftH,rt=r*.8;
  if(type==='doric') {
    g.push(lathe([[rt,0],[rt*1.02,.023],[rt*1.073,.036],[rt*1.079,.046],[rt*1.035,.056],[rt*1.092,.07],[rt*1.107,.082],[rt*1.16,.103],[rt*1.23,.128],[rt*1.315,.154],[rt*1.379,.179],[rt*1.39,.19]],x,cy,z));
    g.push(box(x,cy+.19,z,d*1.22,.07,d*1.22));
  } else if(type==='ionic') {
    g.push(lathe([[rt,0],[rt*1.14,.025],[rt*1.1,.05],[rt*1.36,.12],[rt*1.36,.16]],x,cy,z));
    const local=[];local.push(box(0,.13,0,d*1.1,.12,d*.6));
    for(const sign of [-1,1])for(const face of [-1,1]) {
      const pts=[];for(let i=0;i<=48;i++){const t=i/48,a=t*TAU*2.1*sign,rr=d*.19*(1-t*.83);pts.push([sign*d*.49+Math.cos(a)*rr,.21+Math.sin(a)*rr,face*d*.35]);}
      local.push(tube(pts,.011,48,5));
    }
    local.push(box(0,.31,0,d*1.45,.07,d*.95));
    for(const q of local){q.rotateY(rot);q.translate(x,cy,z);g.push(q);}
  } else {
    g.push(lathe([[rt*.99,0],[rt*1.05,.033],[rt*1.02,.072],[rt*.96,.17],[rt*.99,.33],[rt*1.07,.45],[rt*1.19,.57],[rt*1.35,.644],[rt*1.49,.681]],x,cy,z));
    for(let row=0;row<2;row++)for(let i=0;i<8;i++) {
      const a=i/8*TAU+row*Math.PI/8,lf=leaf(row?.48:.34,d*.515,d*.20);
      lf.rotateY(a);lf.translate(x+Math.sin(a)*rt,cy+row*.184,z+Math.cos(a)*rt);g.push(lf);
      const vein=[[0,.029,.013],[0,(row?.48:.34)*.55,.051],[0,(row?.48:.34)*.92,d*.171]];
      const v=tube(vein,.0045,9,4);v.rotateY(a);v.translate(x+Math.sin(a)*rt,cy+row*.184,z+Math.cos(a)*rt);g.push(v);
    }
    for(let c=0;c<4;c++){
      const a=Math.PI/4+c*Math.PI/2;
      for(const sign of [-1,1]){
        const spiral=[];
        for(let j=0;j<=24;j++){
          const t=j/24,rr=.095*(1-t*.82),angle=t*TAU*1.46;
          spiral.push([sign*(d*.286+Math.cos(angle)*rr),.583+Math.sin(angle)*rr,d*.59-.035*t]);
        }
        const helix=tube(spiral,.016,25,6);helix.rotateY(a);helix.translate(x,cy,z);g.push(helix);
        const cauliculus=[[sign*d*.125,.217,d*.37],[sign*d*.17,.352,d*.40],[sign*d*.25,.515,d*.50],spiral[0]];
        const stem=tube(cauliculus,.023,13,7);stem.rotateY(a);stem.translate(x,cy,z);g.push(stem);
        const eye=new THREE.SphereGeometry(.024,9,6).scale(1,1,.52);
        eye.translate(...spiral.at(-1)).rotateY(a).translate(x,cy,z);g.push(norm(eye));
      }
    }
    g.push(abacus(d,x,cy+.681,z));
    for(let i=0;i<4;i++){
      const a=i*Math.PI/2;
      const rosette=new THREE.SphereGeometry(.034,10,7).scale(1,1,.51).translate(0,.696,d*.598);
      rosette.rotateY(a).translate(x,cy,z);g.push(norm(rosette));
      for(let petal=0;petal<5;petal++){
        const rot=petal*TAU/5;
        const q=new THREE.SphereGeometry(.034,10,6).scale(.63,1.17,.44);
        q.translate(0,.044,0).rotateZ(rot).translate(0,.696,d*.581).rotateY(a).translate(x,cy,z);
        g.push(norm(q));
      }
    }
  }
  return mergeGeometries(g.map(norm));
}
class Builder {
  constructor(data){
    this.data=data;this.parts=new Map();this.root=new THREE.Group();
    this.root.name='Miletos bouleuterion';
    this.root.userData={version:data.version,frame:data.frame,sources:data.sources.map(x=>x.citation)};
  }
  add(id,g,kind='marble',variation=0){
    if(!g)return;
    const key=`${id}|${kind}|${variation%3}`;
    if(!this.parts.has(key))this.parts.set(key,[]);
    this.parts.get(key).push(materialUV(norm(g),kind));
  }
  mesh(id,kind,variation,geometry,matrices){
    const def=this.data.elements.find(e=>e.id===id),spec=materialPalette[kind];
    const color=new THREE.Color(spec.colour).multiplyScalar(1+(Number(variation)-1)*(kind==='tile'?.12:.048));
    const material=new THREE.MeshStandardMaterial({color,roughness:spec.roughness,metalness:0,side:THREE.DoubleSide});
    geometry.computeBoundingSphere();geometry.computeBoundingBox();
    const mesh=matrices?new THREE.InstancedMesh(geometry,material,matrices.length):new THREE.Mesh(geometry,material);
    if(matrices){matrices.forEach((matrix,i)=>mesh.setMatrixAt(i,matrix));mesh.computeBoundingSphere();mesh.computeBoundingBox();}
    mesh.name=def.title+' · '+kind;mesh.castShadow=true;mesh.receiveShadow=true;
    mesh.userData={...def,kind,baseColor:color.getHex()};this.root.add(mesh);
  }
  addInstances(id,geometry,kind,matrices){
    this.mesh(id,kind,1,materialUV(norm(geometry),kind),matrices);
  }
  finish(){
    this.parts.forEach((geos,key)=>{
      const [id,kind,v]=key.split('|');this.mesh(id,kind,v,mergeGeometries(geos));
      for(const g of geos)g.dispose();
    });
    return this.root;
  }
}
function wall(B,id,x,z,length,nx,nz,height,thick,openings=[],courses=null,ystart=0) {
  const tx=-nz,tz=nx;let yy=ystart,course=0;
  while(yy<ystart+height-.001){const ch=Math.min(courses?courses[course%courses.length]:.42,ystart+height-yy);let u=-length/2,block=0;
    while(u<length/2-.001){const len=Math.min((course%2?1.25:1.8)+(block%3)*.16,length/2-u),hi=u+len;
      // Cut each ashlar at the actual jamb, sill and lintel elevations.
      const cut=openings.filter(o=>hi>o.u-o.w/2&&u<o.u+o.w/2&&yy<o.y+o.h&&yy+ch>o.y);
      const heights=[yy,...new Set(cut.flatMap(o=>[o.y,o.y+o.h]).filter(h=>h>yy&&h<yy+ch)),yy+ch].sort((a,b)=>a-b);
      for(let j=0;j<heights.length-1;j++){
        const y0=heights[j],y1=heights[j+1],ym=(y0+y1)/2;
        let spans=[[u,hi]];
        for(const o of cut){
          if(ym<o.y||ym>=o.y+o.h)continue;
          const left=o.u-o.w/2,right=o.u+o.w/2;
          spans=spans.flatMap(([a,b])=>b<=left||a>=right?[[a,b]]:[[a,Math.min(left,b)],[Math.max(a,right),b]]);
        }
        for(const [a,b] of spans){
          if(b-a<.011||y1-y0<.008)continue;
          const c=(a+b)/2,q=box(0,y0+.002,0,thick-.004,y1-y0-.004,b-a-.006);
          q.rotateY(Math.atan2(-nz,nx));q.translate(x+tx*c,0,z+tz*c);B.add(id,q,'marble',block+course);
        }
      }
      u=hi;block++;
    }yy+=ch;course++;
  }
}
function rectangleBars(B,id,xc,zc,w,d,y,profile,kind='marble'){
  // Every profile runs through a mitred corner. Separate extrusions here leave
  // open corners or overlapping coplanar faces exactly where the light rakes.
  const corners=[[1,1],[1,-1],[-1,-1],[-1,1]],vertices=[];
  const point=([sx,sz],[r,h])=>[xc+sx*(w/2+r),y+h,zc+sz*(d/2+r)];
  for(let i=0;i<4;i++)for(let j=0;j<profile.length;j++){
    const a=point(corners[i],profile[j]),b=point(corners[(i+1)%4],profile[j]);
    const c=point(corners[(i+1)%4],profile[(j+1)%profile.length]),d=point(corners[i],profile[(j+1)%profile.length]);
    vertices.push(...a,...b,...c,...a,...c,...d);
  }
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();B.add(id,g,kind);
}
function doorFrame(B,id,x,z,u,nx,nz,w,h,y=0){const tx=-nz,tz=nx;for(const s of[-1,1])B.add(id,box(x+tx*(u+s*(w/2+.10))+nx*.06,y,z+tz*(u+s*(w/2+.10))+nz*.06,Math.abs(nx)*.18+Math.abs(tx)*.2,h+.14,Math.abs(nz)*.18+Math.abs(tz)*.2),'light');B.add(id,bar([[0,0],[.10,0],[.12,.10],[.18,.16],[.18,.23],[0,.23]],w+.5,x+tx*u,y+h,z+tz*u,nx,nz),'light');}
function reliefPath(B,id,points,r=.012){
  B.add(id,tube(points,r,Math.max(5,points.length),5),'light');
}
function facePoint(x,y,z,nx,nz,u,v,depth=0){
  return [x-nz*u+nx*depth,y+v,z+nx*u+nz*depth];
}
function oval(B,id,x,y,z,nx,nz,rx,ry,depth,offset=0){
  const g=new THREE.SphereGeometry(1,14,8);
  g.scale(rx,ry,depth);g.rotateY(Math.atan2(nx,nz));g.translate(x+nx*offset,y,z+nz*offset);B.add(id,g,'light');
}
function lion(B,x,y,z,nx,nz,scale=1){
  const point=(u,v,d=0)=>facePoint(x,y,z,nx,nz,u*scale,v*scale,d*scale);
  const mask=(u,v,d,w,h,relief)=>oval(B,'cornice',...point(u,v),nx,nz,w*scale,h*scale,relief*scale,d*scale);
  mask(0,0,.006,.124,.123,.065);
  mask(0,.023,.051,.069,.077,.063);
  mask(0,-.032,.103,.047,.034,.033);
  for(const sign of[-1,1]){
    mask(sign*.071,.081,.026,.026,.032,.019);
    mask(sign*.023,-.04,.111,.033,.019,.026);
    reliefPath(B,'cornice',[[sign*.061,.028,.082],[sign*.042,.046,.102],[sign*.021,.041,.113]].map(p=>point(...p)),.008*scale);
    for(let i=0;i<5;i++){
      const u=.057+i*.014,v=.071-i*.027;
      reliefPath(B,'cornice',[[sign*u,v,.05],[sign*(u+.021),v-.019,.043],[sign*(u+.015),v-.042,.031]].map(p=>point(...p)),.009*scale);
    }
  }
  const mouth=new THREE.TorusGeometry(.023*scale,.008*scale,6,16);
  mouth.scale(1,.77,1);mouth.rotateY(Math.atan2(nx,nz));mouth.translate(...point(0,-.064,.124));B.add('cornice',mouth,'light');
  oval(B,'cornice',...point(0,-.064,.126),nx,nz,.016*scale,.009*scale,.002*scale);
  B.add('cornice',new THREE.SphereGeometry(.016*scale,12,6).scale(1,.55,.38).rotateY(Math.atan2(nx,nz)).translate(...point(0,-.064,.131)),'shadow');
}
function runningSima(B,x,y,z,nx,nz,span){
  // The tendril starts at the spout and bifurcates around a palmette
  // between outlets (Knackfuss fig. 34 and pl. IX.3).
  const point=(u,v,d)=>facePoint(x,y,z,nx,nz,u,v,d);
  for(const s of[-1,1]){
    const stem=[];
    for(let i=0;i<=16;i++){const t=i/16;stem.push(point(s*(.11+t*(span/2-.12)),.028*Math.sin(2*Math.PI*t),.008+.052*Math.max(0,Math.sin(2*Math.PI*t))));}
    reliefPath(B,'cornice',stem,.008);
    for(let i=1;i<=3;i++){
      const u=s*(.12+i*.068);
      reliefPath(B,'cornice',[[u,.001,.017],[u+s*.043,.037,.037],[u+s*.066,.041,.047]].map(p=>point(...p)),.0067);
    }
  }
  const u=span/2-.018;
  for(let i=-2;i<=2;i++)reliefPath(B,'cornice',[[u,-.025,.008],[u+i*.015,.024,.023],[u+i*.028,.063,.044]].map(p=>point(...p)),.006);
}
function roofMesh(vertices){
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));g.computeVertexNormals();return g;
}
function clipTile(poly,evalPoint){
  const result=[];
  for(let i=0;i<poly.length;i++){
    const a=poly[i],b=poly[(i+1)%poly.length],da=evalPoint(...a),db=evalPoint(...b);
    if(da>=0)result.push(a);
    if((da>=0)!==(db>=0)){const t=da/(da-db);result.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1])]);}
  }
  return result;
}
function tiledSlope(B,id,origin,run,along,width,length,y,rise,trim=()=>[-length/2,length/2]){
  const rows=Math.ceil(width/.72),cols=Math.ceil(length/.54),uStep=width/rows,vStep=length/cols;
  const point=(u,v,d=0)=>[origin[0]+run[0]*u+along[0]*v,y+rise*u/width+d,origin[1]+run[1]*u+along[1]*v];
  const triangles=[],covers=[];
  const face=(list,a,b,c)=>{
    const upside=(b[2]-a[2])*(c[0]-a[0])-(b[0]-a[0])*(c[2]-a[2])>0;
    if(upside)list.push(...a,...b,...c);
    else list.push(...a,...c,...b);
  };
  function panel(uv,high,low,skirts=true){
    const verts=[],top=uv.map(([u,v])=>point(u,v,high)),base=uv.map(([u,v])=>point(u,v,low));
    for(let k=1;k<top.length-1;k++)face(verts,top[0],top[k],top[k+1]);
    if(skirts)for(let k=0;k<top.length;k++){const n=(k+1)%top.length;verts.push(...top[k],...base[k],...top[n],...top[n],...base[k],...base[n]);}
    return verts;
  }
  const outline=[[0,trim(0)[0]],[width,trim(width)[0]],[width,trim(width)[1]],[0,trim(0)[1]]];
  B.add(id,roofMesh(panel(outline,-.025,-.18)),'timber');
  for(let i=0;i<rows;i++)for(let j=0;j<cols;j++){
    const u0=i*uStep,u1=(i+1)*uStep,v0=-length/2+j*vStep+.008,v1=v0+vStep-.016;
    let uv=[[u0,v0],[u1-.009,v0],[u1-.009,v1],[u0,v1]];
    uv=clipTile(uv,(u,v)=>v-trim(u)[0]);
    uv=clipTile(uv,(u,v)=>trim(u)[1]-v);
    if(uv.length<3)continue;
    const verts=panel(uv,.025+((i%2)*.009),-.036);
    triangles.push([i,j,verts]);
    const v=v0-.008,inside=u=>v>trim(u)[0]+.032&&v<trim(u)[1]-.032;
    if(!inside(u0+.025)||!inside(u1-.015))continue;
    const strip=[];
    for(let k=0;k<=6;k++){
      const angle=k*Math.PI/6;
      strip.push([v+.064*Math.cos(angle),.029+.070*Math.sin(angle)]);
    }
    for(let k=0;k<strip.length-1;k++){
      const [a,h]=strip[k],[b,l]=strip[k+1],p=point(u0+.01,a,h),q=point(u1-.012,a,h),r=point(u1-.012,b,l),s=point(u0+.01,b,l);
      face(covers,p,q,r);face(covers,p,r,s);
    }
  }
  for(let variant=0;variant<3;variant++){
    const verts=triangles.filter(([i,j])=>((i*7+j*13+i*j)%9)%3===variant).flatMap(t=>t[2]);
    if(verts.length)B.add(id,roofMesh(verts),'tile',variant);
  }
  if(covers.length)B.add(id,roofMesh(covers),'tile',2);
}
function ridgeTiles(B,id,centre,along,length,y){
  const count=Math.ceil(length/.6);
  for(let i=0;i<count;i++){
    const v=(i+.5)*length/count-length/2;
    const g=new THREE.CylinderGeometry(.112,.112,length/count-.008,10,1,true,-Math.PI/2,Math.PI);
    g.rotateX(-Math.PI/2);g.rotateY(Math.atan2(along[0],along[1]));
    // The half-shell is open downwards and meets both roof slopes.
    g.translate(centre[0]+along[0]*v,y,centre[1]+along[1]*v);B.add(id,g,'tile',i);
  }
}
function rake(B,id,profile,start,end,nx,nz){
  // Vertically mitre each pair of raking members where they share the apex.
  const vert=[];
  const at=(p,[r,h])=>[p[0]+r*nx,p[1]+h,p[2]+r*nz];
  for(let i=0;i<profile.length;i++){
    const a=at(start,profile[i]),b=at(end,profile[i]);
    const c=at(end,profile[(i+1)%profile.length]),d=at(start,profile[(i+1)%profile.length]);
    vert.push(...a,...b,...c,...a,...c,...d);
  }
  B.add(id,roofMesh(vert),'light');
}
function pediment(B,id,xc,z,width,y,rise,thick){
  const sign=Math.sign(z),toward=sign*.5;
  const pitch=2*rise/width;
  for(let h=0;h<rise;h+=.33){
    const y1=Math.min(rise,h+.33),w0=(rise-h)/pitch,w1=(rise-y1)/pitch;
    const outline=[[-w0,h],[w0,h],[w1,y1],[-w1,y1]];
    const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)));
    const g=new THREE.ExtrudeGeometry(shape,{depth:thick,bevelEnabled:false});g.translate(xc,y,z-thick/2);
    B.add(id,g,'marble',Math.round(h/.33));
  }
  const ornament=[];
  const addPath=(points,r)=>ornament.push(tube(points,r,Math.max(8,points.length),5));
  for(let leaf=-3;leaf<=3;leaf++){
    addPath([[0,0,0],[leaf*.013,.041,.009],[leaf*.020,.089,.019],[leaf*.022,.117,.013]],leaf===0?.0066:.005);
  }
  for(const hand of[-1,1]){
    const scroll=[];
    for(let i=0;i<=17;i++){
      const t=i/17,a=t*TAU*1.2,r=.068*(1-t*.78);
      scroll.push([hand*(.145+r*Math.cos(a)),.038+r*Math.sin(a)*.47,.008+.006*t]);
    }
    addPath([[0,.004,0],[hand*.071,.013,.004],[hand*.109,.032,.007],scroll[0]],.006);
    addPath(scroll,.0057);
  }
  const instances=[];
  for(const s of[-1,1]){
    const length=Math.hypot(width/2,rise),count=Math.floor(length/.71);
    const raking=[[-.33,-.067],[.23,-.067],[.25,-.031],[.282,-.015],[.32,.025],[.41,.04],[.43,.112],[.414,.15],[.44,.176],[.468,.218],[-.33,.218]];
    rake(B,id,raking,[xc,y+rise,z+toward],[xc+s*width/2,y,z+toward],0,sign);
    for(let i=0;i<count;i++){
      const x=xc+s*(i+.5)*width/2/count,yy=y+rise-pitch*Math.abs(x-xc)+.061;
      const q=new THREE.Matrix4().makeRotationZ(-s*Math.atan(pitch));
      if(sign<0)q.multiply(new THREE.Matrix4().makeRotationY(Math.PI));
      instances.push(q.setPosition(x,yy,z+sign*.941));
    }
  }
  B.addInstances(id,mergeGeometries(ornament.map(norm)),'light',instances);
  ornament.forEach(g=>g.dispose());

}
function armsFrieze(B,x,y,z,nx,nz,length){
  const id='propylon-entablature',count=Math.ceil(length/.97);
  for(let i=0;i<count;i++){
    const [xx,yy,zz]=facePoint(x,y,z,nx,nz,(i-(count-1)/2)*length/count,0);
    const rel=(u,v,d)=>facePoint(xx,yy,zz,nx,nz,u,v,d);
    // Alternate the surviving repertoire of shields and armour.
    if(i%3===1){
      const outline=[[-.17,.20],[-.08,.208],[-.045,.148],[.045,.148],[.082,.21],[.16,.188],[.141,.058],
        [.117,.008],[.142,-.115],[.126,-.177],[-.13,-.177],[-.15,-.116],[-.12,.012],[-.146,.072]];
      const shape=new THREE.Shape(outline.map(p=>new THREE.Vector2(...p)));
      const g=new THREE.ExtrudeGeometry(shape,{depth:.049,bevelEnabled:true,bevelSize:.016,bevelThickness:.014,bevelSegments:2});
      g.rotateY(Math.atan2(nx,nz));g.translate(...rel(0,.012,.024));B.add(id,g,'light');
      for(let j=-2;j<=2;j++)reliefPath(B,id,[rel(j*.042,-.106,.077),rel(j*.046,-.154,.087),rel(j*.045,-.205,.049)],.013);
      reliefPath(B,id,[rel(-.12,-.076,.083),rel(0,-.101,.097),rel(.12,-.076,.083)],.012);
    }else{
      const radius=i%3===2?.185:.203,aspect=i%3===2?1.17:.68;
      oval(B,id,xx,yy,zz,nx,nz,radius,radius*aspect,.068,.044);
      const ring=new THREE.TorusGeometry(radius*.89,.014,6,26);
      ring.scale(1,aspect,1);ring.rotateY(Math.atan2(nx,nz));ring.translate(...rel(0,0,.071));B.add(id,ring,'light');
      oval(B,id,xx,yy,zz,nx,nz,.063,.063,.032,.106);
    }
    for(const k of[-1,1]){
      const a=rel(-.43,-k*.176,.039),b=rel(.43,k*.177,.039);
      B.add(id,beam(a,b,.021),'light');
    }
  }
}

export function buildArchitecture(data){
  const P=data.params,B=new Builder(data),W=P.complex_width,L=P.complex_length_exact,west=-L/2,east=L/2,front=west+P.hall_depth,cx=-10.5325,cut=P.seating_front_offset,par=cx+cut,hw=W/2,lower=P.lower_storey,upper=lower+P.upper_order_height,mid=(west+front)/2;
  B.add('platform',box(0,-.48,0,L,.48,W),'limestone');

  B.add('orchestra',box((par+front-1.06)/2,0,0,front-1.06-par,.045,W-2.12),'limestone');
  const o=new THREE.CylinderGeometry(3.52,3.52,.045,96);o.translate(cx,.019,0);B.add('orchestra',o,'earth');
  // The published circle intersects a common parodos plane; outer rows do not
  // sweep the same angle as the small orchestra. This matters to the floor plan.
  const prestep=[[0,.02],[0,.34],[.56,.34],[.56,.02]];
  const end=Math.acos(cut/P.prestep_radius);B.add('orchestra',ringProfile(cx,0,P.prestep_radius,prestep,end,TAU-end,.25,cut));
  const rearColumns=[[-21.8,-6.7],[-21.8,6.7]];
  for(let row=0;row<18;row++){
    const r=4.53+row*.65,top=.725+row*.34,amin=Math.acos(cut/r),amax=TAU-amin,radial=[Math.PI*.75,Math.PI*1.25],gap=.35/r;
    const spans=[[amin,radial[0]-gap],[radial[0]+gap,radial[1]-gap],[radial[1]+gap,amax]];
    const prof=[[-.012,top-.38],[.09,top-.38],[.14,top-.32],[.10,top-.23],[.008,top-.19],[-.012,top-.09],[-.012,top],[.3,top],[.3,top-.045],[.65,top-.045],[.65,top-.38]];
    for(const[a,b]of spans){const count=Math.ceil((b-a)*r/1.10);for(let i=0;i<count;i++){const aa=a+(b-a)*i/count+.00065,bb=a+(b-a)*(i+1)/count-.00065;
      const ma=(aa+bb)/2,px=cx+(r+.3)*Math.cos(ma),pz=(r+.3)*Math.sin(ma);if(rearColumns.some(([x,z])=>Math.hypot(px-x,pz-z)<.65))continue;
      B.add(row<9?'seats-lower':'seats-upper',ringProfile(cx,0,r,prof,aa,bb,.25,cut),row%3===0?'light':'marble',i+row);
    }}
    // Solid regularised backing beneath the marble; purely explanatory.
    const core=[[0,0],[0,top-.381],[.65,top-.381],[.65,0]];
    B.add(row<9?'seats-lower':'seats-upper',ringProfile(cx,0,r,core,amin,amax,.5,cut),'limestone');
    for(const a of radial)for(let j=0;j<2;j++){
      const rr=r+j*.325,h=top-.34+(j+1)*.17;
      // Rotation about a local stair centre rather than the world origin.
      const st=new THREE.BoxGeometry(.325,h,.68);st.rotateY(-a);st.translate(cx+Math.cos(a)*(rr+.16),h/2,Math.sin(a)*(rr+.16));B.add('stairs',st,'light',row);
    }
  }
  // The straight stairs occupy the hall side of the parodos, outside the
  // vertical seat cut. Their upper landings meet the restored end passages.
  for(const sign of[-1,1])for(let i=0;i<38;i++){
    const tread=(16.32-3.75)/38, z=sign*(3.75+(i+.5)*tread);
    const h=Math.min(P.last_seat_top,.045+(i+1)*.17);
    B.add('stairs',box(par+.355,0,z,.71,h,tread-.005),'light',i);
  }
  const courses=[.3,1.2,.305,.91,.305,.75,.305,.75,.305,.75,.372,.285];
  const doors=[-13.18,-7.9,7.9,13.18].map(u=>({u,w:1.9,y:0,h:3.57}));
  wall(B,'hall-lower',front-.53,0,W,1,0,lower,1.06,doors,courses);
  for(const d of doors)doorFrame(B,'hall-lower',front+.015,0,d.u,1,0,d.w,d.h);
  const rearDoors=[-8.05,8.05].map(u=>({u,w:1.6,y:1.735,h:3.2}));
  wall(B,'hall-lower',west+.53,0,W,-1,0,lower,1.06,rearDoors,courses);
  for(const sign of[-1,1])wall(B,'hall-lower',mid,sign*(hw-.53),P.hall_depth-2.12,0,sign,lower,1.06,[],courses);
  for(const sign of[-1,1]){
    B.add('rear-stairs',box(west+1.245,0,sign*8.05,2.49,1.735,1.16),'limestone');
    for(let i=0;i<17;i++)B.add('rear-stairs',box(west+1.68,1.735,sign*(8.63+(i+.5)*.36),1.15,(i+1)*.218,.355),'limestone',i);
    B.add('rear-stairs',box(west+1.68,1.735,sign*15.30,1.15,17*.218,1.11),'limestone');
    for(let i=0;i<5;i++)B.add('rear-stairs',box(west+2.26+(i+.5)*.36,1.735+17*.218,sign*15.30,.355,(i+1)*.218,1.11),'limestone',i);
    B.add('rear-stairs',box(west+4.25,0,sign*15.30,.4,6.531,1.11),'limestone');
  }
  rectangleBars(B,'hall-lower',mid,0,P.hall_depth,W,lower-.285,[[-.07,0],[.139,0],[.158,.025],[.158,.068],[.183,.089],[.217,.105],[.24,.132],[.251,.178],[.251,.205],[.205,.213],[.184,.244],[.184,.265],[.146,.278],[.146,.285],[-.07,.285]],'light');
  // Window groups follow the bays, so the shared central shaft does not mask an opening.
  const longPositions=Array.from({length:14},(_,i)=>-hw+i*W/13);
  const shortPositions=Array.from({length:10},(_,i)=>-P.hall_depth/2+i*P.hall_depth/9);
  const bays=(axes,indices,mirror=1)=>indices.map(i=>mirror*(axes[i]+axes[i+1])/2);
  const eastWindows=bays(longPositions,[3,4,8,9]).map(u=>({u,w:1.43,y:lower+1.19,h:2.68}));
  const southWindows=bays(shortPositions,[2,3,5,6],-1).map(u=>({u,w:1.43,y:lower+1.19,h:2.68}));
  wall(B,'upper-walls',front-.25,0,W,1,0,P.upper_order_height,.5,eastWindows,null,lower);
  wall(B,'upper-walls',west+.25,0,W,-1,0,P.upper_order_height,.5,[],null,lower);
  for(const sign of[-1,1])wall(B,'upper-walls',mid,sign*(hw-.25),P.hall_depth-1,0,sign,P.upper_order_height,.5,sign===1?southWindows:[],null,lower);
  for(const [x,z,nx,nz,windows] of[[front,0,1,0,eastWindows],[mid,hw,0,1,southWindows]]){
    for(const d of windows){
      doorFrame(B,'upper-walls',x,z,d.u,nx,nz,d.w,d.h,d.y);
      B.add('upper-walls',bar([[-.08,0],[.17,0],[.19,.045],[.19,.125],[-.08,.125]],d.w+.45,x-nz*d.u,d.y-.12,z+nx*d.u,nx,nz),'light');
    }
  }
  const doric=column('doric',0,0,0,P.upper_order_height,P.engaged_diameter);
  const inset=.012,columns=[];
  for(const x of[west+inset,front-inset])for(let i=1;i<13;i++)columns.push(new THREE.Matrix4().makeTranslation(x,lower,longPositions[i]));
  for(const sign of[-1,1])for(let i=1;i<9;i++)columns.push(new THREE.Matrix4().makeTranslation(mid+shortPositions[i],lower,sign*(hw-inset)));
  B.addInstances('doric-order',doric,'marble',columns);
  for(const x of[west,front])for(const z of[-hw,hw]){
    B.add('doric-order',box(x,lower,z,.71,P.upper_order_height-.26,.71));B.add('doric-order',box(x,upper-.26,z,.87,.26,.87),'light');
  }
  const walls=[[front,0,W,1,0,40,longPositions,eastWindows],[west,0,W,-1,0,40,longPositions,[]],
    [mid,hw,P.hall_depth,0,1,28,shortPositions,southWindows],[mid,-hw,P.hall_depth,0,-1,28,shortPositions,[]]];
  for(const [x,z,len,nx,nz,,axes,windows] of walls){
    for(let i=0;i<axes.length-1;i++){
      const centre=(axes[i]+axes[i+1])/2;
      if(windows.some(w=>Math.abs(w.u- centre)<.2))continue;
      const r=nz===1&&i===0?.585:.64;
      const shield=lathe([[0,.141],[r*.27,.135],[r*.53,.11],[r*.72,.081],[r*.84,.054],[r*.86,.021],[r,.021],[r,0]],0,0,0,40);
      shield.rotateX(Math.PI/2);shield.rotateY(Math.atan2(nx,nz));
      shield.translate(x-nz*centre,lower+2.99,z+nx*centre);B.add('shields',shield,'light',i);
      const drip=[[ -.01,0],[.04,0],[.06,.018],[.065,.042],[.092,.064],[.127,.084],[.13,.114],[.107,.136],[.122,.15],[.122,.161],[-.01,.161]];
      B.add('upper-walls',bar(drip,axes[i+1]-axes[i]-.30,x-nz*centre,lower+1.87,z+nx*centre,nx,nz),'light');
    }
  }
  const arch=[[-.52,0],[.355,0],[.355,.406],[.39,.406],[.39,.49],[-.52,.49]];
  rectangleBars(B,'hall-entablature',mid,0,P.hall_depth,W,upper,arch);
  const fy=upper+P.architrave_height;
  rectangleBars(B,'hall-entablature',mid,0,P.hall_depth,W,fy,[[-.50,0],[.316,0],[.316,.446],[.369,.446],[.369,.502],[.346,.527],[-.50,.527]]);
  const triglyphs=[];
  for(const [x,z,length,nx,nz,count] of walls){
    const tx=-nz,tz=nx,pitch=.889;
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*pitch,cx=x+tx*u,cz=z+tz*u;
      const fluteSection=[[-.237,0],[-.217,.042],[-.178,.055],[-.137,.055],[-.111,.022],[-.088,.055],[-.027,.055],[0,.022],[.027,.055],[.088,.055],[.111,.022],[.137,.055],[.178,.055],[.217,.042],[.237,0]];
      const cross=[...fluteSection.map(([t,d])=>[d,t]),[0,-.237]];
      const g=bar(cross,.446,0,0,0,1,0);g.rotateX(-Math.PI/2);g.rotateY(Math.atan2(-nz,nx));g.translate(cx+nx*.316,fy+.223,cz+nz*.316);
      B.add('hall-entablature',g,'light',i);
      B.add('hall-entablature',bar([[0,0],[.065,0],[.065,.026],[0,.026]],.49,cx+nx*.35,fy-.027,cz+nz*.35,nx,nz),'light');
      for(let j=0;j<6;j++){const q=new THREE.CylinderGeometry(.014,.018,.027,7);q.translate(cx+nx*.398+tx*(j-2.5)*.073,fy-.04,cz+nz*.398+tz*(j-2.5)*.073);B.add('hall-entablature',q,'light');}
      if(nx)triglyphs.push([cx,cz,nx,nz]);
    }
  }
  const dy=fy+P.frieze_height;
  rectangleBars(B,'cornice',mid,0,P.hall_depth,W,dy,[[-.56,0],[.375,0],[.375,.052],[.401,.052],[.413,.064],[.418,.079],[.411,.091],[.407,.093],[.407,.254],[-.56,.254]],'light');
  for(const[x,z,len,nx,nz]of walls){
    const tx=-nz,tz=nx,count=Math.floor(len/(P.dentil_width+P.dentil_gap));
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*(P.dentil_width+P.dentil_gap);
      B.add('cornice',bar([[-.002,0],[.14,0],[.156,.013],[.156,.161],[-.002,.161]],P.dentil_width,x+tx*u+nx*.406,dy+.093,z+tz*u+nz*.406,nx,nz),'light',i);
    }
  }
  const gy=dy+P.dentil_course;
  const geison=[[-.53,0],[.551,0],[.551,.027],[.573,.027],[.593,.045],[.607,.066],[.633,.073],[.661,.071],[.687,.089],[.713,.118],[.748,.128],[.803,.129],[.803,.231],[.787,.243],[.781,.259],[.801,.279],[.801,.292],[-.53,.292]];
  rectangleBars(B,'cornice',mid,0,P.hall_depth,W,gy,geison,'light');
  const sy=gy+.292;
  const sima=[[-.35,0],[.763,0],[.772,.03],[.744,.068],[.738,.102],[.752,.151],[.785,.204],[.811,.242],[.814,.279],[.774,.279],[.729,.211],[.692,.178],[-.35,.178]];
  for(const sign of[-1,1]){
    const x=sign===1?front:west;
    B.add('cornice',bar(sima,W+1.54,x,sy,0,sign,0),'light');
  }
  const simaCarvings=new Map();
  const relief={add(_id,geometry,kind){
    if(!simaCarvings.has(kind))simaCarvings.set(kind,[]);
    simaCarvings.get(kind).push(norm(geometry));
  }};
  lion(relief,0,.163,.81,0,1);
  runningSima(relief,0,.121,.747,0,1,P.lion_spacing);
  const outlets=triglyphs.map(([x,z,nx,nz])=>new THREE.Matrix4().makeRotationY(Math.atan2(nx,nz)).setPosition(x,sy,z));
  for(const [kind,geometries] of simaCarvings){
    B.addInstances('cornice',mergeGeometries(geometries),kind,outlets);
    for(const geometry of geometries)geometry.dispose();
  }
  const roofY=sy+.158,roofW=P.hall_depth+1.43,rise=P.roof_rise*roofW/P.hall_depth;
  for(const sign of[-1,1]){
    pediment(B,'roof',mid,sign*(hw+.04),roofW,roofY,rise,.57);
    tiledSlope(B,'roof',[mid+sign*roofW/2,0],[-sign,0],[0,1],roofW/2,W+1.03,roofY+.017,rise);
  }
  ridgeTiles(B,'roof',[mid,0],[0,1],W+1.04,roofY+rise+.048);
  // Four Ionic supports and an explicit conjectural construction layer.
  for(const z of[-5.94,5.94]){B.add('timber',box(cx+3.15,0,z,1.1,.6,1.1));B.add('timber',column('ionic',cx+3.15,.6,z,upper-.6,.72,Math.PI/2));}
  for(const[x,z]of rearColumns){B.add('timber',box(x,4.5,z,1.15,.5,1.15));B.add('timber',column('ionic',x,5,z,upper-5,.72,Math.PI/2));}
  for(const x of[cx+3.15,-21.8])B.add('timber',beam([x,upper,-16.5],[x,upper,16.5],.32,.42),'timber');
  for(let z=-16;z<=16;z+=4){B.add('timber',beam([west,roofY-.12,z],[front,roofY-.12,z],.32,.38),'timber');B.add('timber',beam([west,roofY-.12,z],[mid,roofY+rise-.18,z],.24,.3),'timber');B.add('timber',beam([front,roofY-.12,z],[mid,roofY+rise-.18,z],.24,.3),'timber');B.add('timber',beam([mid,roofY-.12,z],[mid,roofY+rise-.18,z],.24,.28),'timber');}
  // Court, with the published exterior-to-column-centre offset of 5.53 m.
  const courtMid=(front+east)/2,colz=hw-5.53,colx=east-5.53;
  B.add('court-floor',box(courtMid,0,0,P.court_depth,.045,W),'earth');
  for(const sign of[-1,1])B.add('court-floor',box(courtMid,.045,sign*(hw-2.765),P.court_depth,.18,5.53),'limestone');
  B.add('court-floor',box(east-2.765,.045,0,5.53,.18,W-11.06),'limestone');
  for(const sign of[-1,1])wall(B,'court-walls',courtMid,sign*(hw-.318),P.court_depth,0,sign,5.95,.636);
  wall(B,'court-walls',east-.318,0,W,1,0,5.95,.636,[{u:0,w:8.2,y:0,h:5.95}]);
  const courtCol=column('doric',0,0,0,3.9,.6);
  for(const sign of[-1,1])for(let i=0;i<11;i++){const x=front+2.7+i*(colx-front-2.7)/10;B.add('court-order',courtCol.clone().translate(x,.225,sign*colz));}
  for(const z of[-9.55,-7.25,7.25,9.55])B.add('court-order',courtCol.clone().translate(colx,.225,z));
  const courtEave=4.86,courtWidth=5.69;
  for(const sign of[-1,1]){
    B.add('court-order',box((front+colx)/2,4.125,sign*colz,colx-front+.31,.36,.61));
    B.add('court-order',bar([[-.20,0],[.28,0],[.32,.06],[.36,.16],[.36,.36],[-.20,.36]],colx-front+.36,(front+colx)/2,4.485,sign*colz,0,-sign),'light');
    for(let x=front+.43;x<colx;x+=.86)B.add('court-order',box(x,4.49,sign*(colz-.28),.32,.28,.125),'light');
    const centre=(front+colx)/2,len=colx-front+courtWidth*2;
    tiledSlope(B,'stoa-roof',[centre,sign*(colz-.16)],[0,sign],[1,0],courtWidth,len,courtEave,1.10,
      u=>[front+.032-centre,colx-.16+u-centre]);
    const eEnd=4.38;
    B.add('court-order',box(colx,4.125,sign*(colz+eEnd)/2,.64,.36,colz-eEnd+.1));
    B.add('court-order',bar([[-.24,0],[.31,0],[.37,.055],[.39,.17],[.39,.36],[-.24,.36]],colz-eEnd+.12,colx,4.485,sign*(colz+eEnd)/2,-1,0),'light');
    for(let z=eEnd+.38;z<colz-.45;z+=.86)B.add('court-order',box(colx-.29,4.49,sign*z,.12,.28,.32),'light');
    tiledSlope(B,'stoa-roof',[colx-.16,0],[1,0],[0,1],courtWidth,W+1,courtEave,1.10,
      u=>sign===1?[eEnd,colz-.16+u]:[-colz+.16-u,-eEnd]);
  }
  // Propylon. Its ridge runs E-W, so its triangular street pediment faces east.
  const foundationWidth=P.propylon_width,outerColumnX=east+P.propylon_projection-2*.37-.595,pw=9.41;
  let stepY=0;
  for(let i=0;i<3;i++){const stepH=i===0?.305:.28,x0=east-.35,x1=east+P.propylon_projection-i*.37;B.add('propylon-steps',box((x0+x1)/2,stepY,0,x1-x0,stepH,foundationWidth-2*i*.37),'limestone',i);stepY+=stepH;}
  const py=stepY,ph=P.propylon_column_height;
  B.add('propylon-steps',box((colx+east-.35)/2,0,0,east-.35-colx,py,8.93),'limestone');
  // Continue the floor datum through the court-facing flight. Each tread
  // meets the preceding riser and gives the walker a continuous descent.
  for(let i=0;i<3;i++)B.add('propylon-steps',box(colx-(i+.5)*.34,0,0,.342,py-(i+1)*.26,8.93),'limestone',i);
  const cor=column('corinthian',0,0,0,ph,.754);
  for(const z of[-4.11,-1.37,1.37,4.11])B.add('propylon-order',cor.clone().translate(outerColumnX,py,z));
  for(const z of[-1.37,1.37])B.add('propylon-order',cor.clone().translate(colx,py,z));
  for(const sign of[-1,1]){wall(B,'propylon-order',east,sign*4.11,4.54,0,sign,ph,.71,[],[.90,.42,.42,.42,.42,.42,.42,.42,.42,.42,.42,.42,.42,.42],py);B.add('propylon-order',box(colx,py,sign*4.11,.8,ph,.8));}
  const gateDoors=[{u:-2.74,w:1.48,y:py,h:4.45},{u:0,w:1.93,y:py,h:4.45},{u:2.74,w:1.48,y:py,h:4.45}];
  wall(B,'propylon-order',east-.15,0,8.93,1,0,ph,.68,gateDoors,null,py);
  for(const d of gateDoors)doorFrame(B,'propylon-order',east+.2,0,d.u,1,0,d.w,d.h,py);
  const pey=py+ph,propylonArch=.596,propylonFrieze=.609;
  const propylonArchProfile=[[-.52,0],[.274,0],[.274,.209],[.302,.209],[.302,.360],[.331,.360],[.331,.497],[.35,.506],[.369,.515],[.365,.53],[.356,.541],[.368,.556],[.391,.571],[.392,.596],[-.52,.596]];
  const pMid=(colx+outerColumnX)/2, pSpan=outerColumnX-colx;
  rectangleBars(B,'propylon-entablature',pMid,0,pSpan,8.22,pey,propylonArchProfile,'light');
  const fY=pey+propylonArch;
  rectangleBars(B,'propylon-entablature',pMid,0,pSpan,8.22,fY,[[-.52,0],[.327,0],[.348,.026],[.368,.079],[.335,.085],[.335,.513],[.363,.526],[.39,.553],[.402,.575],[.422,.584],[.422,.609],[-.52,.609]],'light');
  for(const[x,z,nx,nz,length]of[[outerColumnX,0,1,0,8.13],[colx,0,-1,0,8.13],[pMid,4.11,0,1,pSpan-.12],[pMid,-4.11,0,-1,pSpan-.12]]){
    armsFrieze(B,x+nx*.336,fY+.295,z+nz*.336,nx,nz,length);
  }
  const corniceY=fY+propylonFrieze;
  rectangleBars(B,'propylon-entablature',pMid,0,pSpan,8.22,corniceY,
    [[-.62,0],[.40,0],[.431,.042],[.461,.066],[.467,.174],[.50,.183],[.551,.217],[.644,.25],[.693,.262],[.693,.338],[.669,.366],[.63,.407],[-.62,.407]],'light');
  for(const [x,z,nx,nz,l]of[[outerColumnX,0,1,0,8.22],[colx,0,-1,0,8.22],[pMid,4.11,0,1,pSpan],[pMid,-4.11,0,-1,pSpan]]){
    const count=Math.floor(l/.165);
    for(let i=0;i<count;i++){
      const [xx,yy,zz]=facePoint(x,corniceY+.072,z,nx,nz,(i-(count-1)/2)*.165,0,.463);
      B.add('propylon-entablature',bar([[0,0],[.105,0],[.105,.104],[0,.104]],.102,xx,yy,zz,nx,nz),'light',i);
    }
  }
  // The profile runs continuously along the rake of the two propylon gables.
  const prY=corniceY+.40,prRise=pw/10;
  for(const s of[-1,1]){
    const x=s===1?outerColumnX+.47:colx-.47;
    const shape=new THREE.Shape([new THREE.Vector2(-pw/2,0),new THREE.Vector2(pw/2,0),new THREE.Vector2(0,prRise)]);
    const g=new THREE.ExtrudeGeometry(shape,{depth:.30,bevelEnabled:false});g.rotateY(Math.PI/2);g.translate(x-.15,prY,0);B.add('propylon-entablature',g);
    for(const sign of[-1,1]){
      const cross=[[-.18,-.06],[.27,-.06],[.27,.038],[.315,.071],[.394,.082],[.398,.17],[.37,.188],[.39,.25],[-.18,.25]];
      rake(B,'propylon-entablature',cross,[x,prY+prRise,0],[x,prY,sign*pw/2],s,0);
    }
    tiledSlope(B,'stoa-roof',[pMid,s*pw/2],[0,-s],[1,0],pw/2,pSpan+1.10,prY+.07,prRise);
  }
  ridgeTiles(B,'stoa-roof',[pMid,0],[1,0],pSpan+1.11,prY+prRise+.12);
  // Courtyard monument. The extent is measured; individual slab restorations
  // regularise the heterogeneous courses in fig. 79 without feigning a survey.
  const mw=P.monument_width,md=P.monument_depth,mx=front+P.monument_offset+md/2;
  B.add('monument-foundation',box(mx,.045,0,md-.05,.148,mw-.04),'limestone');
  const slabRows=[.64,.76,.94,1.04,.79,.73,.84,.82,.69];
  let xx=mx-md/2;
  for(let i=0;i<slabRows.length;i++){
    const d=slabRows[i];
    for(let z=-mw/2,k=0;z<mw/2-.005;k++){
      const advance=Math.min(mw/2-z,.73+.37*(1+Math.sin(i*17.3+k*7.11))*.5);
      B.add('monument-foundation',box(xx+d/2,.171,z+advance/2,d-.012,.058+.008*Math.sin(i*4+k),advance-.012),'limestone',k+i);
      z+=advance;
    }
    xx+=d;
  }
  B.add('monument-foundation',box(mx-md/2+.71,.228,-mw/2+.75,1.29,.21,1.40),'limestone');
  const courseY=.235,base=[[-.30,0],[.265,0],[.265,.258],[.231,.258],[.217,.271],[.198,.294],[.149,.308],[.083,.337],[.051,.385],[.033,.413],[.025,.438],[-.30,.438]];
  const wallW=6.388,wallD=8.745;
  rectangleBars(B,'monument-restoration',mx,0,wallW,wallD,courseY,base,'light');
  const reliefY=courseY+.438;
  rectangleBars(B,'monument-restoration',mx,0,wallW,wallD,reliefY,[[-.39,0],[.02,0],[.02,1.13],[-.39,1.13]]);
  for(const [x,z,nx,nz,length,count]of[[mx+wallW/2,0,1,0,wallD,4],[mx-wallW/2,0,-1,0,wallD,4],[mx,wallD/2,0,1,wallW,3],[mx,-wallD/2,0,-1,wallW,3]]){
    const pitch=length/count;
    for(let i=0;i<count;i++){
      const u=(i-(count-1)/2)*pitch,points=[];
      for(let j=0;j<=21;j++){const t=j/21;points.push(facePoint(x,reliefY,z,nx,nz,u+(t-.5)*pitch,.85-.52*Math.sin(Math.PI*t),.085));}
      reliefPath(B,'monument-restoration',points,.069);
      for(let j=1;j<21;j+=2){
        const [qx,qy,qz]=points[j];oval(B,'monument-restoration',qx,qy,qz,nx,nz,.068,.086,.07,.027);
      }
      const q=facePoint(x,reliefY+.79,z,nx,nz,u,0,.083);
      oval(B,'monument-restoration',...q,nx,nz,.13,.129,.11);
      if(i){
        const r=facePoint(x,reliefY+.92,z,nx,nz,u-pitch/2,0,.087);
        oval(B,'monument-restoration',...r,nx,nz,.12,.15,.13);
        for(const sign of[-1,1])reliefPath(B,'monument-restoration',[[0,.034,.05],[sign*.15,.13,.062],[sign*.20,.173,.018]].map(p=>facePoint(...r,nx,nz,...p)),.033);
      }
    }
  }
  rectangleBars(B,'monument-restoration',mx,0,wallW,wallD,reliefY+1.13,[[-.40,0],[.058,0],[.09,.028],[.086,.064],[.132,.081],[.162,.117],[.165,.164],[.147,.178],[-.4,.178]],'light');
  const root=B.finish();
  root.userData.inscriptionSurfaces = {
    'milet-1': [{x:front+.3565,y:upper+.204,z:.08,width:24.50,height:.397,lines:[0]}],
    'milet-2': [{x:outerColumnX+.3035,y:pey+.283,z:0,width:8.68,height:.141,lines:[1]},
               {x:outerColumnX+.3325,y:pey+.428,z:0,width:8.68,height:.132,lines:[0]}],
  };
  root.userData.architecture={width:W,length:L,hallDepth:P.hall_depth,roofEave:roofY,roofRidge:roofY+rise,courtMonumentX:mx,propylonExteriorX:outerColumnX,seatingRows:18,triangleCount:root.children.reduce((n,m)=>n+(m.count??1)*m.geometry.attributes.position.count/3,0),storedTriangles:root.children.reduce((n,m)=>n+m.geometry.attributes.position.count/3,0)};
  return root;
}
