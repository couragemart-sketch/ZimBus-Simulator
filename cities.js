import * as THREE from 'three';
import {sign} from '../signs/signs.js';
const box=(w,h,d,color,x,y,z,o=1)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color,transparent:o<1,opacity:o}));m.position.set(x,y,z);return m;};
export function buildCities(scene,cities){
  for(const c of cities){
    const g=new THREE.Group();g.position.set(c.x,c.y,c.z);
    g.add(box(30,.2,20,0x9a9a9a,24,-.1,20), box(5,4,4,0xc0392b,34,2,26)); // pad, fuel depot, trigger zone
    sign(g,c.name,24,0,31,0,{w:9,up:3});scene.add(g);
  }
}
