import * as THREE from 'three';
// Asphalt aprons where highways meet or cross, with a painted mini-roundabout at 3+ way junctions.
export function buildJunctions(scene,roads,cities){
  const mat=(c,o)=>new THREE.MeshBasicMaterial({color:c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:o});
  const tar=mat(0x33353a,-3),white=mat(0xf2f2f2,-4),green=mat(0x4f7d3a,-5),sites=[];
  const disc=(x,y,z,r,m,inner=0)=>{const g=inner?new THREE.RingGeometry(inner,r,40):new THREE.CircleGeometry(r,40);
    const d=new THREE.Mesh(g,m);d.rotation.x=-Math.PI/2;d.position.set(x,y,z);scene.add(d);};
  for(const c of cities){
    const at=roads.filter(r=>r.from==c.id||r.to==c.id);if(at.length<2)continue;
    const half=Math.max(...at.map(r=>r.half)),R=half+(at.length>2?9:3);
    disc(c.x,c.y+.22,c.z,R,tar);sites.push([c.x,c.z]);
    if(at.length>2){disc(c.x,c.y+.24,c.z,R-1,white,R-1.6);disc(c.x,c.y+.24,c.z,4.6,white,4);disc(c.x,c.y+.25,c.z,4,green);}
  }
  const cell=new Map(),side=(a,b,p)=>Math.sign((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x));
  roads.forEach((r,id)=>r.pts.forEach((p,i)=>{if(!i)return;const a=r.pts[i-1],k=Math.floor(p.x/30)+','+Math.floor(p.z/30);
    const I=Math.floor(p.x/30),J=Math.floor(p.z/30);
    for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++)for(const s of cell.get(u+','+v)||[])
      if(s.id!=id&&side(a,p,s.a)!=side(a,p,s.b)&&side(s.a,s.b,a)!=side(s.a,s.b,p)&&sites.every(q=>Math.hypot(q[0]-p.x,q[1]-p.z)>60)){
        sites.push([p.x,p.z]);disc(p.x,Math.max(p.y,s.b.y)+.22,p.z,Math.max(r.half,s.half)+4,tar);}
    (cell.get(k)||cell.set(k,[]).get(k)).push({id,a,b:p,half:r.half});
  }));
  return sites.length;
}
