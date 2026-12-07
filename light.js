import * as THREE from './vendor/three.module.min.js';

export const months=['January','February','March','April','May','June','July','August','September','October','November','December'];
const midMonth=[15,46,74,105,135,166,196,227,258,288,319,349];
const radians=Math.PI/180;
const latitude=37.53*radians;
// Knackfuss p. 26 and fig. 53. In the building frame north is west of -Z.
export const north=new THREE.Vector3(-Math.sin(22*radians),0,-Math.cos(22*radians));
const east=new THREE.Vector3(-north.z,0,north.x);

export function solarPosition(month,hour){
  const declination=23.44*radians*Math.sin(2*Math.PI*(284+midMonth[month])/365);
  const angle=(hour-12)*15*radians;
  const altitude=Math.asin(Math.sin(latitude)*Math.sin(declination)+Math.cos(latitude)*Math.cos(declination)*Math.cos(angle));
  const azimuth=Math.atan2(Math.sin(angle),Math.cos(angle)*Math.sin(latitude)-Math.tan(declination)*Math.cos(latitude))+Math.PI;
  return {altitude,azimuth};
}
export function timeLabel(time){
  const mins=Math.round(time*60);
  return String(Math.floor(mins/60)).padStart(2,'0')+':'+String(mins%60).padStart(2,'0');
}
export function createLighting(scene,shadowSize){
  const daylight=new THREE.HemisphereLight(0xe6eeff,0xa9957e,1.35);
  const sun=new THREE.DirectionalLight(0xfff6e6,2.4);
  sun.castShadow=true;
  const shadow=sun.shadow;
  shadow.mapSize.set(shadowSize,shadowSize);
  Object.assign(shadow.camera,{left:-44,right:44,top:34,bottom:-34,near:28,far:150});
  shadow.normalBias=.013;shadow.bias=-.00018;
  sun.target.position.set(1,4,0);
  scene.add(daylight,sun,sun.target);
  return (mode,month,hour,rake)=>{
    const pos=mode==='solar'?solarPosition(month,hour):{altitude:17*radians,azimuth:rake*radians};
    const {altitude,azimuth}=pos, k=Math.max(0,Math.sin(altitude));
    const d=north.clone().multiplyScalar(Math.cos(altitude)*Math.cos(azimuth))
      .addScaledVector(east,Math.cos(altitude)*Math.sin(azimuth));
    d.y=Math.sin(altitude);
    sun.position.copy(sun.target.position).addScaledVector(d,86);
    sun.intensity=altitude>0?(mode==='solar'?1.02+2.15*Math.min(1,k*1.75):2.4):0;
    const warm=mode==='solar'?Math.max(0,1-3*k):.17;
    sun.color.setRGB(1,.96-.15*warm,.88-.28*warm);
    daylight.intensity=altitude>0?(mode==='solar'?1.03+.49*Math.min(1,k*2):.84):.48;
    daylight.color.setHex(altitude>0?0xe3ebff:0x9caedb);
    scene.background.setHex(altitude>0?0xe6e9e6:0x36415a);
    return {altitude:altitude/radians,azimuth:(azimuth/radians+360)%360};
  };
}
