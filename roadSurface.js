import * as THREE from 'three';
import {roadMaps,decal,seeded,TILE} from './roadTextures.js';
const BIG=['mutare','harare','bulawayo','gweru','vicfalls'],CHUNK=50;
// Per-road metadata. Any of these fields set in zimbabwe_roads.json overrides the default.
export function describeRoad(r){
  const s=[...r.id].reduce((a,c)=>(Math.imul(a,31)+c.charCodeAt(0))>>>0,7),roll=seeded(s)(),trunk=['harare','mutare','bulawayo','gweru','kwekwe','kadoma','chegutu','marondera','rusape'];
  const main=trunk.includes(r.from)&&trunk.includes(r.to),border=/forbes|beitbridge|chirundu|kazungula|kanyemba/.test(r.id);
  const condition=r.condition??(main?(roll<.6?'new':'aging'):r.class=='secondary'||border?(roll<.5?'degraded':'patched'):['aging','patched','degraded','new'][Math.floor(roll*4)]);
  return {condition,shoulder:r.shoulder??(main?'paved':r.class=='secondary'?'none':'gravel'),markingStyle:r.markingStyle??(condition=='degraded'?'faded':'highway_dashed'),
    potholeSeed:r.potholeSeed??s,patchDensity:r.patchDensity??{new:0,aging:.15,patched:.8,degraded:.4}[condition]};
}
export function buildRoadSurface(scene,roads,cities){
  const mats=new Map(),holes=new Map(),nodes=cities.filter(c=>BIG.includes(c.id));
  const material=o=>{const k=[o.lanes,o.condition,o.markingStyle,o.shoulder,o.city].join();
    if(!mats.has(k)){const m=roadMaps(o);mats.set(k,new THREE.MeshStandardMaterial({map:m.albedo,roughnessMap:m.roughness,normalMap:m.normal,side:THREE.DoubleSide}));}return mats.get(k);};
  const flat=k=>new THREE.MeshLambertMaterial({map:decal(k),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,side:THREE.DoubleSide});
  const D=Object.fromEntries(['pothole','patch','crosswalk','stop','arrow'].map(k=>[k,flat(k)]));
  const plane=new THREE.PlaneGeometry(1,1).rotateX(-Math.PI/2),o=new THREE.Object3D();
  function ribbon(pts,bank,dist,i0,i1,half,sh,mat){
    const pos=[],uv=[],idx=[];
    for(let i=i0;i<=i1;i++){const p=pts[i],u=pts[Math.max(0,i-1)],v=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l,w=half+sh;
      for(const s of[-1,1]){pos.push(p.x+nx*w*s,p.y+.15-s*bank[i]*w,p.z+nz*w*s);uv.push(s<0?0:1,dist[i]/TILE);}
      if(i>i0){const k=(i-i0)*2;idx.push(k-2,k-1,k,k-1,k+1,k);}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    const m=new THREE.Mesh(g,mat);scene.add(m);return m;
  }
  const place=(list,mat)=>{if(!list.length)return;const m=new THREE.InstancedMesh(plane,mat,list.length);
    list.forEach((d,i)=>{o.position.set(d.x,d.y,d.z);o.rotation.set(0,d.h,0);o.scale.set(d.w,1,d.l);o.updateMatrix();m.setMatrixAt(i,o.matrix);});m.computeBoundingSphere();scene.add(m);};
  for(const r of roads){
    const meta=Object.assign(r,describeRoad(r)),{pts,bank,half}=r,sh=r.shoulder=='none'?0:1.5,rnd=seeded(r.potholeSeed),dist=[0];
    for(let i=1;i<pts.length;i++)dist[i]=dist[i-1]+Math.hypot(pts[i].x-pts[i-1].x,pts[i].z-pts[i-1].z);
    for(let i0=0;i0<pts.length-1;i0+=CHUNK){
      const i1=Math.min(pts.length-1,i0+CHUNK),mid=pts[(i0+i1)>>1],city=nodes.some(c=>Math.hypot(c.x-mid.x,c.z-mid.z)<500);
      const bend=bank.slice(i0,i1).filter(b=>Math.abs(b)>.03).length>(i1-i0)*.3;
      const style=city?'urban_divider':bend&&meta.markingStyle!='faded'?'no_overtake_solid':meta.markingStyle;
      ribbon(pts,bank,dist,i0,i1,half,sh,material({lanes:r.lanes,condition:r.condition,markingStyle:style,shoulder:r.shoulder,half,city}));
      const lists={pothole:[],patch:[]},rate={new:0,aging:.04,patched:.08,degraded:.35}[r.condition];
      for(let i=i0;i<i1;i++){const p=pts[i],q=pts[i+1],h=Math.atan2(q.x-p.x,q.z-p.z);
        if(cities.some(c=>Math.abs(c.x-p.x)<30&&Math.abs(c.z-p.z)<30))continue;
        for(const [kind,chance] of[['pothole',city?rate/3:rate],['patch',r.patchDensity*.18]])if(rnd()<chance){
          const s=(rnd()-.5)*1.6*(half-1),w=kind=='patch'?1.5+rnd()*2:.8+rnd()*1.3,d={x:p.x+Math.cos(h)*s,z:p.z-Math.sin(h)*s,h,w,l:kind=='patch'?w*(1+rnd()):w,y:p.y+(kind=='patch'?.17:.19)+bank[i]*s*.9};
          lists[kind].push(d);
          if(kind=='pothole'){const k=Math.floor(d.x/20)+','+Math.floor(d.z/20);(holes.get(k)||holes.set(k,[]).get(k)).push(d);}}}
      place(lists.patch,D.patch);place(lists.pothole,D.pothole);
    }
    // urban stop bars, crosswalks and arrows on the approaches to the big cities
    for(const [end,from,dir] of[[r.from,0,1],[r.to,pts.length-1,-1]]){if(!BIG.includes(end))continue;
      for(const [n,kind,w,l,off] of[[4,'crosswalk',half*2,4,0],[5,'stop',half,1.4,-1],[8,'arrow',2,6,-1]]){
        const i=from+dir*n;if(!pts[i+dir])continue;const p=pts[i],h=Math.atan2(p.x-pts[i+dir].x,p.z-pts[i+dir].z),s=off*half/2;
        place([{x:p.x+Math.cos(h)*s,z:p.z-Math.sin(h)*s,y:p.y+.2,h:h+Math.PI,w,l}],D[kind]);}}
  }
  let last=null,preview=null;
  return {
    bump(p,speed,onRoadBump){const I=Math.floor(p.x/20),J=Math.floor(p.z/20);
      for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++)for(const d of holes.get(u+','+v)||[])
        if(Math.hypot(d.x-p.x,d.z-p.z)<d.w/2+1&&Math.abs(p.y-d.y)<2){if(d!==last&&Math.abs(speed)>2){last=d;onRoadBump(Math.min(1,d.w/2*Math.abs(speed)/20));}return;}},
    togglePreview(bus,h){
      if(preview){preview.forEach(m=>{scene.remove(m);m.geometry.dispose();});preview=null;return;}
      const f={x:Math.sin(h),z:Math.cos(h)},n={x:f.z,z:-f.x};
      preview=['new','aging','patched','degraded'].map((condition,k)=>{const s=(1.5-k)*15,pts=[...Array(9)].map((_,i)=>({x:bus.x+f.x*(12+i*8)+n.x*s,y:bus.y+.6,z:bus.z+f.z*(12+i*8)+n.z*s}));
        return ribbon(pts,Array(9).fill(0),pts.map((_,i)=>i*8),0,8,5,1.5,material({lanes:2,condition,markingStyle:condition=='degraded'?'faded':'highway_dashed',shoulder:'gravel',half:5,city:false}));});
    }
  };
}
