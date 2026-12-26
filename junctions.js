import {decal} from '../roads/roadTextures.js';
import {asphalt} from '../roads/roadSurface.js';
import * as THREE from 'three';
import {box,sign} from '../signs/signs.js';
// Parameterised clockwise roundabout (left-hand traffic) for every 3+ way junction, aprons elsewhere.
// Override per town in zimbabwe_cities.json: "junctionType":"apron"|"roundabout", "radius":22
export const sitesFor=(roads,cities)=>cities.map(c=>{const legs=roads.filter(r=>r.from==c.id||r.to==c.id);
  return {c,legs,R:c.radius??22,round:(c.junctionType??(legs.length>2||c.id=='lupane'?'roundabout':'apron'))=='roundabout'};}).filter(s=>s.legs.length>1);
// autodrive goes round the island instead of over it
export function roundPath(path,sites){
  let out=path;
  for(const {c,R,round} of sites){if(!round)continue;const r=R*.72,next=[];
    for(let i=0;i<out.length;i++){
      if(Math.hypot(out[i].x-c.x,out[i].z-c.z)>=r){next.push(out[i]);continue;}
      const first=out[i];while(i+1<out.length&&Math.hypot(out[i+1].x-c.x,out[i+1].z-c.z)<r)i++;
      const a=Math.atan2(first.z-c.z,first.x-c.x),last=out[i];let b=Math.atan2(last.z-c.z,last.x-c.x);
      const turn=(b-a+Math.PI*4)%(Math.PI*2),n=Math.max(2,Math.ceil(turn*r/8));
      for(let k=0;k<=n;k++){const t=a+turn*k/n;next.push(first.clone().set(c.x+Math.cos(t)*r,c.y,c.z+Math.sin(t)*r));}}
    out=next;}
  return out;
}
export function buildJunctions(scene,sites){
  const flat=(color,o)=>new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:o});
  const white=flat(0xeeeade,-5),apron=flat(0x9a6b55,-4),grass=flat(0x4f7d3a,-4),kerb=flat(0xd8d8d2,-4),chevron=flat(0xf2c12e,0);
  const add=(geo,m,x,y,z,flatten=true)=>{const d=new THREE.Mesh(geo,m);if(flatten)d.rotation.x=-Math.PI/2;d.position.set(x,y,z);scene.add(d);};
  for(const {c,legs,R,round} of sites){
    const y=c.y+.32,half=Math.max(...legs.map(r=>r.half));
    const disc=rad=>{const g=new THREE.CircleGeometry(rad,48).rotateX(-Math.PI/2);add(g,asphalt(g,legs[0].condition),c.x,round?y:c.y+.12,c.z,false);};
    if(!round){disc(half+3);continue;}
    disc(R);add(new THREE.RingGeometry(R-.9,R-.5,48),white,c.x,y+.03,c.z);
    add(new THREE.RingGeometry(R*.36,R*.5,48),apron,c.x,y+.04,c.z);
    add(new THREE.CylinderGeometry(R*.36,R*.37,.6,40),kerb,c.x,y+.3,c.z,false);add(new THREE.CylinderGeometry(R*.3,R*.33,.5,32),grass,c.x,y+.8,c.z,false);
    const arrow=new THREE.MeshBasicMaterial({map:decal('arrow'),transparent:true,depthWrite:false});
    for(let k=0;k<24;k++){const t=k*Math.PI/12;box(scene,.25,.04,R*.13,c.x+Math.cos(t)*R*.56,y+.05,c.z+Math.sin(t)*R*.56,white).rotation.y=-t;}
    for(let k=0;k<6;k++){const t=k*Math.PI/3,m=new THREE.Mesh(new THREE.PlaneGeometry(1.8,4.5).rotateX(-Math.PI/2),arrow);
      m.position.set(c.x+Math.cos(t)*R*.73,y+.06,c.z+Math.sin(t)*R*.73);m.rotation.y=Math.PI-t;scene.add(m);}
    for(let k=0;k<12;k++){const a=k*Math.PI/6,g=box(scene,1.4,.7,.2,c.x+Math.cos(a)*R*.34,y+.95,c.z+Math.sin(a)*R*.34,chevron);g.rotation.y=-a+Math.PI/2;}
    for(const r of legs){const pts=r.from==c.id?r.pts:[...r.pts].reverse(),i=pts.findIndex(p=>Math.hypot(p.x-c.x,p.z-c.z)>R+1);if(i<0)continue;
      const p=pts[i],l=Math.hypot(p.x-c.x,p.z-c.z),ux=(p.x-c.x)/l,uz=(p.z-c.z)/l,at=(d,s)=>[c.x+ux*d-uz*s,c.z+uz*d+ux*s],yaw=Math.atan2(ux,uz);
      // splitter wedge (painted, so buses can never snag on it) and yield dashes on the entry half
      const tri=new THREE.Shape([new THREE.Vector2(0,0),new THREE.Vector2(-1.3,-.1),new THREE.Vector2(0,10),new THREE.Vector2(1.3,-.1)]);
      const w=new THREE.Mesh(new THREE.ShapeGeometry(tri),white);w.rotation.set(Math.PI/2,0,-yaw);const [wx,wz]=at(R-.5,0);w.position.set(wx,y+.06,wz);scene.add(w);
      for(let s=.8;s<r.half;s+=1.4){const [x,z]=at(R+.6,s);box(scene,.9,.04,.5,x,p.y+.3,z,white).rotation.y=yaw;}
      const [sx,sz]=at(R+9,r.half+3.5);sign(scene,`${c.name} Roundabout`,sx,p.y-.4,sz,yaw+Math.PI,{w:6});
    }
  }
}
