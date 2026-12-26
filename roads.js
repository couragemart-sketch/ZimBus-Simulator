import * as THREE from 'three';
const CELL=60, STEP=8;
export function buildRoads(data, cities, natural){
  const byId=Object.fromEntries(cities.map(c=>[c.id,c])), grid=new Map();
  const roads=data.roads.map(r=>{
    const a=byId[r.from], b=byId[r.to];
    const curve=new THREE.CatmullRomCurve3([[a.x,a.z],...r.waypoints,[b.x,b.z]].map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal');
    curve.arcLengthDivisions=1000;
    const length=curve.getLength(), pts=curve.getSpacedPoints(Math.ceil(length/STEP)), n=pts.length-1;
    // smoothed height profile, pinned to both city elevations
    const raw=pts.map(p=>natural(p.x,p.z));
    const sm=raw.map((_,i)=>{const s=raw.slice(Math.max(0,i-20),i+21);return s.reduce((x,y)=>x+y)/s.length;});
    const d0=a.y-sm[0], d1=b.y-sm[n];
    pts.forEach((p,i)=>p.y=sm[i]+d0*(1-i/n)+d1*(i/n));
    const half=r.lanes*2.5;
    const bank=pts.map((p,i)=>{
      const u=pts[Math.max(0,i-3)], v=pts[Math.min(n,i+3)];
      const t=Math.atan2(p.z-u.z,p.x-u.x), s=Math.atan2(v.z-p.z,v.x-p.x);
      return i<3||i>n-3?0:THREE.MathUtils.clamp(Math.atan2(Math.sin(s-t),Math.cos(s-t))*.15,-.06,.06);
    });
    for(const p of pts){const k=Math.floor(p.x/CELL)+','+Math.floor(p.z/CELL);(grid.get(k)||grid.set(k,[]).get(k)).push({p,half});}
    return {...r,pts,half,bank,length};
  });
  // terrain flattened to the nearest road, blended back over 35 m
  function ground(x,z){
    let best=null,d=1e9;const i=Math.floor(x/CELL),j=Math.floor(z/CELL);
    for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(const s of grid.get(u+','+v)||[]){
      const e=Math.hypot(s.p.x-x,s.p.z-z)-s.half;if(e<d){d=e;best=s.p;}}
    const h=natural(x,z);if(!best||d>50)return h;
    const t=THREE.MathUtils.smoothstep(d,15,50);
    return ((best.base??best.y)-.6)*(1-t)+h*t;
  }
  function meshes(){
    return roads.map(r=>{
      const pos=[],idx=[];
      r.pts.forEach((p,i)=>{
        const u=r.pts[Math.max(0,i-1)],v=r.pts[Math.min(r.pts.length-1,i+1)];
        const l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l;
        for(const s of[-1,1])pos.push(p.x+nx*r.half*s,p.y+.15-s*r.bank[i]*r.half,p.z+nz*r.half*s);
        if(i){const k=i*2;idx.push(k-2,k-1,k,k-1,k+1,k);}
      });
      const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);
      return new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:r.class=='secondary'?0x66625c:0x33353a,side:THREE.DoubleSide}));
    });
  }
  return {roads,ground,meshes};
}
