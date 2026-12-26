import * as THREE from 'three';
import {roadMaps,decal,seeded,TILE,PRESET} from './roadTextures.js';
const BIG=['mutare','harare','bulawayo','gweru','vicfalls'],CHUNK=50;
const CONDITIONS=Object.keys(PRESET),shared=new Map();
// one plain asphalt material per condition, shared by junctions, ramps and streets
export function asphalt(geo,condition='aging'){
  const p=geo.attributes.position,uv=[];for(let i=0;i<p.count;i++)uv.push(p.getX(i)/12,p.getZ(i)/32);
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  if(!shared.has(condition)){const m=roadMaps({condition,lanes:2,markingStyle:'none',shoulder:'none',half:5,city:false});
    shared.set(condition,new THREE.MeshStandardMaterial({map:m.albedo,roughnessMap:m.roughness,normalMap:m.normal,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2}));}
  return shared.get(condition);
}
// marked asphalt for streets and ramps built as left/right vertex pairs
export function lanePaint(geo,condition='aging'){
  const p=geo.attributes.position,uv=[];let d=0;
  for(let i=0;i<p.count;i+=2){if(i)d+=Math.hypot(p.getX(i)-p.getX(i-2),p.getZ(i)-p.getZ(i-2));uv.push(0,d/TILE,1,d/TILE);}
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));geo.computeVertexNormals();
  const key='lanes'+condition;
  if(!shared.has(key)){const m=roadMaps({condition,lanes:2,markingStyle:'highway_dashed',shoulder:'none',half:3,city:true});
    shared.set(key,new THREE.MeshStandardMaterial({map:m.albedo,roughnessMap:m.roughness,normalMap:m.normal,side:THREE.DoubleSide}));}
  return shared.get(key);
}
// Per-road metadata. Any of these fields set in zimbabwe_roads.json overrides the default.
export function describeRoad(r){
  const s=[...r.id].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,7),roll=seeded(s)(),trunk=['harare','mutare','bulawayo','gweru','kwekwe','kadoma','chegutu','marondera','rusape'];
  const main=trunk.includes(r.from)&&trunk.includes(r.to),border=/forbes|beitbridge|chirundu|kazungula|kanyemba/.test(r.id);
  // weighted variety: main highways lean newer, minor and border roads lean older
  const W=main?[30,30,25,10,5]:r.class=='secondary'||border?[8,12,30,30,20]:[18,20,32,20,10];
  let t=roll*100,k=0;while(k<4&&t>=W[k])t-=W[k++];
  const named={new:'pristine',degraded:'heavily_worn'}[r.condition]??r.condition;
  const condition=PRESET[named]?named:CONDITIONS[k];
  return {condition,shoulder:r.shoulder??(main?'paved':r.class=='secondary'?'none':'gravel'),markingStyle:r.markingStyle??(condition=='heavily_worn'?'faded':'highway_dashed'),
    potholeSeed:r.potholeSeed??s,patchDensity:r.patchDensity??{pristine:0,fresh_resurfaced:0,aging:.15,patched:.8,heavily_worn:.4}[condition]};
}
export function buildRoadSurface(scene,roads,cities){
  const mats=new Map(),holes=new Map(),nodes=cities.filter(c=>BIG.includes(c.id));
  const material=o=>{const k=[o.lanes,o.condition,o.markingStyle,o.shoulder,o.city].join();
    if(!mats.has(k)){const m=roadMaps(o);mats.set(k,new THREE.MeshStandardMaterial({map:m.albedo,roughnessMap:m.roughness,normalMap:m.normal,side:THREE.DoubleSide}));}return mats.get(k);};
  const flat=k=>new THREE.MeshLambertMaterial({map:decal(k),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide});
  const D=Object.fromEntries(['pothole','patch','crosswalk','stop','arrow'].map(k=>[k,flat(k)]));
  const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),o=new THREE.Object3D();
  // true where a road meeting this one (and drawn above it) overlaps sample i
  const covered=(r,i)=>{const p=r.pts[i];return roads.some(o=>o!==r&&rank.get(o)>rank.get(r)&&[o.from,o.to].some((n,e)=>{
    if(n!=r.from&&n!=r.to)return false;const m=Math.min(80,o.pts.length),reach=o.half+r.half+1;
    for(let k=0;k<m;k++){const q=o.pts[e?o.pts.length-1-k:k];if(Math.abs(q.x-p.x)<reach&&Math.abs(q.z-p.z)<reach&&Math.hypot(q.x-p.x,q.z-p.z)<reach)return true;}return false;}));};
  function ribbon(pts,bank,dist,i0,i1,half,sh,mat,lift,plain,hide){
    const pos=[],uv=[],idx=[];
    for(let i=i0;i<=i1;i++){const p=pts[i],u=pts[Math.max(0,i-1)],v=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l,w=half+sh;
      for(const s of[-1,1]){pos.push(p.x+nx*w*s,p.y+.15+lift-s*bank[i]*w,p.z+nz*w*s);uv.push(s<0?0:1,dist[i]/TILE);}
      }
    const runs=[[],[]];for(let i=i0+1;i<=i1;i++){const k=(i-i0)*2;runs[hide[i]||hide[i-1]?1:0].push(k-2,k-1,k,k-1,k+1,k);}idx.push(...runs[0],...runs[1]);
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.addGroup(0,runs[0].length,0);g.addGroup(runs[0].length,runs[1].length,1);g.computeVertexNormals();
    const m=new THREE.Mesh(g,[mat,plain]);scene.add(m);return m;
  }
  const place=(list,mat)=>{if(!list.length)return;const m=new THREE.InstancedMesh(plane,mat,list.length);
    list.forEach((d,i)=>{o.position.set(d.x,d.y,d.z);o.rotation.set(0,d.h,0);o.scale.set(d.w,1,d.l);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.computeBoundingSphere();scene.add(m);};
  const used=new Map(),rank=new Map();
  for(const r of [...roads].sort((a,b)=>a.half-b.half)){
    const A=used.get(r.from)??used.set(r.from,new Set()).get(r.from),B=used.get(r.to)??used.set(r.to,new Set()).get(r.to);
    let k=0;while(A.has(k)||B.has(k))k++;A.add(k);B.add(k);rank.set(r,k);}
  for(const r of roads){
    const lift=Math.min(rank.get(r),8)*.015;
    const meta=Object.assign(r,describeRoad(r)),{pts,bank,half}=r,sh=r.shoulder=='none'?0:1.5,rnd=seeded(r.potholeSeed),dist=[0];
    for(let i=1;i<pts.length;i++)dist[i]=dist[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);
    const hide=pts.map((_,i)=>(i<80||i>pts.length-81)&&covered(r,i));
    for(let i0=0;i0<pts.length-1;i0+=CHUNK){
      const i1=Math.min(pts.length-1,i0+CHUNK),mid=pts[(i0+i1)>>1],city=nodes.some(c=>Math.hypot(c.x-mid.x,c.z-mid.z)<500);
      const bend=bank.slice(i0,i1).filter(b=>Math.abs(b)>.03).length>(i1-i0)*.3;
      const style=city?'urban_divider':bend&&meta.markingStyle!='faded'?'no_overtake_solid':meta.markingStyle;
      ribbon(pts,bank,dist,i0,i1,half,sh,material({lanes:r.lanes,condition:r.condition,markingStyle:style,shoulder:r.shoulder,half,city}),lift,material({lanes:r.lanes,condition:r.condition,markingStyle:'none',shoulder:r.shoulder,half,city}),hide);
      const lists={pothole:[],patch:[]},rate={pristine:0,fresh_resurfaced:0,aging:.02,patched:.05,heavily_worn:.25}[r.condition];
      for(let i=i0;i<i1;i++){const p=pts[i],q=pts[i+1],h=Math.atan2(q.x-p.x,q.z-p.z);
        if(cities.some(c=>Math.abs(c.x-p.x)<30&&Math.abs(c.z-p.z)<30))continue;
        for(const [kind,chance] of[['pothole',city?rate/3:rate],['patch',r.patchDensity*.18]])if(rnd()<chance){
          const s=(rnd()-.5)*1.6*(half-1),w=kind=='patch'?1.5+rnd()*2:.8+rnd()*1.3,d={x:p.x+Math.cos(h)*s,z:p.z-Math.sin(h)*s,h,w,l:kind=='patch'?w*(1+rnd()):w,y:p.y+lift+(kind=='patch'?.17:.19)+bank[i]*s*.9};
          lists[kind].push(d);
          if(kind=='pothole'){const k=Math.floor(d.x/20)+','+Math.floor(d.z/20);(holes.get(k)||holes.set(k,[]).get(k)).push(d);}}}
      place(lists.patch,D.patch);place(lists.pothole,D.pothole);
    }
    // urban stop bars, crosswalks and arrows on the approaches to the big cities
    for(const [end,from,dir] of[[r.from,0,1],[r.to,pts.length-1,-1]]){if(!BIG.includes(end))continue;
      let clear=2;while(clear<40&&pts[from+dir*(clear+6)]&&[0,2,4].some(k=>covered(r,from+dir*(clear+k))))clear++;
      for(const [n,kind,w,l,off] of[[4,'crosswalk',half*2,4,0],[5,'stop',half,1.4,1],[8,'arrow',2,6,1]]){
        const i=from+dir*(clear+n-2);if(!pts[i+dir])continue;const p=pts[i],h=Math.atan2(p.x-pts[i+dir].x,p.z-pts[i+dir].z),s=off*half/2;
        place([{x:p.x+Math.cos(h)*s,z:p.z-Math.sin(h)*s,y:p.y+lift+.2,h:h+Math.PI,w,l}],D[kind]);}}
  }
  let last=null;
  return {
    bump(p,speed,onRoadBump){const I=Math.floor(p.x/20),J=Math.floor(p.z/20);
      for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++)for(const d of holes.get(u+','+v)||[])
        if(Math.hypot(d.x-p.x,d.z-p.z)<d.w/2+1&&Math.abs(p.y-d.y)<2){if(d!==last&&Math.abs(speed)>2){last=d;onRoadBump(Math.min(1,d.w/2*Math.abs(speed)/20));}return;}}
  };
}
