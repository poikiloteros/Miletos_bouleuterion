import * as THREE from './vendor/three.module.min.js';

// Approximate repeat lengths in metres. The photographs supply surface
// character, while the architectural joints and relief belong to the mesh.
export const materialPalette = {
  marble: {colour:0xe8e7e0, roughness:.73, repeat:1.05, sample:'marble', relief:.33},
  light: {colour:0xf0eee6, roughness:.68, repeat:.82, sample:'marble', relief:.24},
  limestone: {colour:0xe5dfd0, roughness:.92, repeat:.86, sample:'limestone', relief:.66},
  earth: {colour:0xd2c4aa, roughness:.97, repeat:1.9, sample:'limestone', relief:.48},
  tile: {colour:0xe7c1ab, roughness:.9, repeat:.52, sample:'clay', relief:.5},
  timber: {colour:0x8c7258, roughness:.85, repeat:.76, sample:'timber', relief:.34},
  shadow: {colour:0x5b5349, roughness:.94, repeat:1, sample:null, relief:0},
};

export function materialUV(geometry, kind) {
  const {repeat} = materialPalette[kind];
  const point = geometry.attributes.position;
  const normal = geometry.attributes.normal;
  const uv = new Float32Array(point.count * 2);
  const shifts = Math.sin(point.getX(0)*79.4 + point.getY(0)*113.7 + point.getZ(0)*38.2);
  for (let i=0; i<point.count; i+=3) {
    const nx = normal.getX(i)+normal.getX(i+1)+normal.getX(i+2);
    const ny = normal.getY(i)+normal.getY(i+1)+normal.getY(i+2);
    const nz = normal.getZ(i)+normal.getZ(i+1)+normal.getZ(i+2);
    for (let j=i; j<i+3; j++) {
      const x=point.getX(j), y=point.getY(j), z=point.getZ(j);
      let u=x, v=y;
      if (Math.abs(ny)>=Math.max(Math.abs(nx),Math.abs(nz))) {
        v=-z*Math.sign(ny||1);
      } else if (Math.abs(nx)>Math.abs(nz)) {
        u=-z*Math.sign(nx);
      } else {
        u=x*Math.sign(nz||1);
      }
      uv[2*j]=u/repeat+shifts;
      uv[2*j+1]=v/repeat+shifts*.39;
    }
  }
  geometry.setAttribute('uv',new THREE.BufferAttribute(uv,2));
  return geometry;
}

export async function loadMaterials(renderer) {
  const files = ['marble','limestone','clay','timber'];
  const load = async (file, colour) => {
    const path = 'assets/materials/'+file+'.jpg';
    const inline = typeof __INLINE_TEXTURES__ === 'undefined' ? {} : __INLINE_TEXTURES__;
    const texture = await new THREE.TextureLoader().loadAsync(location.protocol==='file:' ? inline[path] : path);
    texture.name = file;
    texture.userData.mimeType='image/jpeg';
    texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
    texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());
    if (colour) texture.colorSpace=THREE.SRGBColorSpace;
    return texture;
  };
  const records = await Promise.all(files.map(async name => {
    const [map,normalMap] = await Promise.all([load(name+'-colour',true),load(name+'-normal',false)]);
    return [name,{map,normalMap}];
  }));
  return Object.fromEntries(records);
}

export function styleMaterial(mesh, maps, textured) {
  const spec = materialPalette[mesh.userData.kind];
  if (!spec) return;
  const surfaces= textured ? maps?.[spec.sample] : null;
  const material=mesh.material;
  if (material.map === (surfaces?.map??null)) return;
  material.map=surfaces?.map??null;
  material.normalMap=surfaces?.normalMap??null;
  material.normalScale.setScalar(spec.relief);
  material.needsUpdate=true;
}
