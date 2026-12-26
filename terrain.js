import * as THREE from 'three';
import {terrainMaterial} from '../scenery/scenery.js';
// inverse-distance interpolation of the JSON elevations
export function makeNatural(world){
  const pts=[...world.cities,...world.terrain_controls];
  const exact=(x,z)=>{let s=0,w=0;for(const p of pts){const k=1/(((p.x-x)**2+(p.z-z)**2)**1.5+1e6);s+=p.elevation_m*k;w+=k;}
    const e=s/w;return (e+Math.sin(x/260)*Math.cos(z/310)*Math.max(0,e-700)*.08)/world.meta.vertical_scale;};
  const cache=new Map(),at=(i,j)=>{const k=i*10000+j;let h=cache.get(k);if(h===undefined)cache.set(k,h=exact(i*100,j*100));return h;};
  return (x,z)=>{const i=Math.floor(x/100),j=Math.floor(z/100),u=x/100-i,v=z/100-j;
    return (at(i,j)*(1-u)+at(i+1,j)*u)*(1-v)+(at(i,j+1)*(1-u)+at(i+1,j+1)*u)*v;};
}
const colour=m=>new THREE.Color(m<500?0x3f8f45:m<1000?0xc9cd62:m<1500?0xc79a52:m<1900?0x8d739c:0xeeeeee);
function patch(w,h,sx,sz,mat){
  const g=new THREE.PlaneGeometry(w,h,sx,sz).rotateX(-Math.PI/2);
  g.setAttribute('color',new THREE.Float32BufferAttribute(g.attributes.position.count*3,3));
  return new THREE.Mesh(g,mat);
}
function shape(mesh,cx,cz,height,scale,drop,paint){
  const p=mesh.geometry.attributes.position,c=mesh.geometry.attributes.color;
  mesh.position.set(cx,0,cz);
  for(let i=0;i<p.count;i++){const x=p.getX(i)+cx,z=p.getZ(i)+cz,h=height(x,z),k=paint?paint(x,z):colour(h*scale);
    p.setY(i,h-drop(x,z));mesh.geometry.attributes.uv.setXY(i,x/8,-z/8);c.setXYZ(i,k.r,k.g,k.b);}
  p.needsUpdate=c.needsUpdate=mesh.geometry.attributes.uv.needsUpdate=true;mesh.geometry.computeVertexNormals();mesh.geometry.computeBoundingSphere();
}
export function makeTerrain(scene,natural,ground,scale,paint){
  const mat=terrainMaterial(),far=patch(40000,36000,200,180,mat),near=patch(1600,1600,200,200,mat);scene.add(far,near);
  let cx=1e9,cz=1e9;
  return (x,z)=>{ // rebuild the detailed patch as the bus moves
    if(Math.hypot(x-cx,z-cz)<350)return;cx=x;cz=z;
    shape(near,cx,cz,ground,scale,()=>0,paint);
    shape(far,0,0,natural,scale,(a,b)=>Math.abs(a-cx)<1000&&Math.abs(b-cz)<1000?80:8,paint);
  };
}
