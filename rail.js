import * as THREE from 'three';
import {sign as board} from '../signs/signs.js';
// National railway (freight to mines and industry) and city metro routes.
const LINES=[['Eastern Line','forbes mutare nyazura rusape marondera harare'],['Midlands Line','harare chegutu kadoma kwekwe redcliff gweru bulawayo'],
['Falls Line','bulawayo lupane dete hwange matetsi vicfalls'],['Great Dyke Mining Line','harare chinhoyi mhangura'],['Lowveld Line','gweru mvuma masvingo triangle chiredzi rutenga beitbridge'],
['Southern Line','bulawayo esigodini gwanda west_nicholson rutenga'],['Mazowe Industrial Line','harare glendale bindura shamva'],['Tin Mine Branch','dete kamativi'],['Asbestos Branch','gweru shurugwi zvishavane']];
const METRO={mutare:260,harare:400,gweru:220,vicfalls:200};
export function buildRail(scene,cities,ground,plan){
  const by=Object.fromEntries(cities.map(c=>[c.id,c])),lines=[],trains=[],stations=new Set();
  const lines0=[];const flat=(c,m=THREE.MeshLambertMaterial)=>new m({color:c,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-3});
  const strip=(pts,off,w,up,m)=>{const pos=[],idx=[],n=pts.length;
    pts.forEach((p,i)=>{const u=pts[Math.max(0,i-1)],v=pts[Math.min(n-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l;
      for(const k of[off-w,off+w]){const x=p.x+nx*k,z=p.z+nz*k;pos.push(x,ground(x,z)+up+(pts.lift?.[i]||0),z);}
      if(i){const a=i*2;idx.push(a-2,a-1,a,a-1,a+1,a);}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,m));};
  // keep every line clear of town junctions and roundabouts
  const clear=pts=>pts.forEach(p=>{for(const c of cities){const R=(c.radius??22)+16,dx=p.x-c.x,dz=p.z-c.z,d=Math.hypot(dx,dz);
    if(d<R){const x=d>.5?dx/d:-.78,z=d>.5?dz/d:-.62;p.x=c.x+x*R;p.z=c.z+z*R;}}});
  const path=list=>{const c=new THREE.CatmullRomCurve3(list,false,'centripetal');c.arcLengthDivisions=2000;const pts=c.getSpacedPoints(Math.ceil(c.getLength()/8));
    clear(pts);for(let n=0;n<25;n++){for(let i=1;i<pts.length-1;i++)pts[i].lerp(pts[i-1].clone().add(pts[i+1]).multiplyScalar(.5),.5);clear(pts);}return pts;};
  const ballast=flat(0x77726a),steel=flat(0xb8bec4),ties=[];
  for(const [name,ids] of LINES){
    const s=ids.split(' ').filter(i=>by[i]&&i!='bulawayo').map(i=>by[i]);if(s.length<2)continue;
    lines0.push({name,s,pts:path(s.map(c=>new THREE.Vector3(c.x-45,0,c.z-35))),half:3});
  }
  const crossings=plan(lines0);
  const block=(w,h,d,color,x,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),flat(color));m.position.set(x,ground(x,z)+h/2,z);scene.add(m);};
  for(const {name,s,pts,lift} of lines0){
    pts.lift=lift;strip(pts,0,3,.4,ballast);strip(pts,-1.2,.2,.65,steel);strip(pts,1.2,.2,.65,steel);
    pts.forEach((p,i)=>{if(i%2==0)ties.push([p,pts[i+1]||p,lift[i]]);if(i%3==0&&lift[i]>3&&!crossings.found.some(f=>Math.hypot(f.x-p.x,f.z-p.z)<14))block(2,lift[i],2,0xb4b1a8,p.x,p.z);});
    lines.push({name,pts,half:3});s.forEach(c=>stations.add(c));
    const cars=[0,1,2,3,4,5].map(i=>{const m=new THREE.Mesh(new THREE.BoxGeometry(2.6,i?2.2:3,7),flat(i?0x5a3d8a:0xd62828));scene.add(m);return m;});
    trains.push({pts,cars,s:Math.random()*pts.length,d:1});
  }
  const tie=new THREE.InstancedMesh(new THREE.BoxGeometry(4.4,.15,1),flat(0x3d2b1f),ties.length),o=new THREE.Object3D();tie.frustumCulled=false;
  ties.forEach(([p,q,l],i)=>{o.position.set(p.x,ground(p.x,p.z)+.52+l,p.z);o.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);o.updateMatrix();tie.setMatrixAt(i,o.matrix);});scene.add(tie);
  const sign=(text,x,z,bg)=>board(scene,text,x,ground(x,z),z,0,{w:6,bg});
  for(const c of stations){block(4,1.2,26,0xc9c2b2,c.x-52,c.z-35);sign(`${c.name} Station`,c.x-52,c.z-35,'#8a3b22');}
  for(const [id,R] of Object.entries(METRO)){const c=by[id],hub=new THREE.Vector3(c.x-45,0,c.z-35);
    for(const [a,label,col] of [[0,'East–West',0xd6249f],[Math.PI/2,'North–South',0x00a6a6]]){
      const end=k=>new THREE.Vector3(c.x+Math.cos(a)*R*k,0,c.z+Math.sin(a)*R*k),pts=path([end(-1),end(-.5),hub,end(.5),end(1)]);
      strip(pts,0,.8,.55,flat(col,THREE.MeshBasicMaterial));lines.push({name:`${c.name} Metro ${label} Line`,pts,half:1});
      for(const k of[-1,-.5,.5,1]){const p=end(k);block(4,3,4,col,p.x+9,p.z+9);sign(`Ⓜ ${c.name} ${label}`,p.x+9,p.z+9,'#333');}
    }
  }
  return {lines,trains,crossings,update(dt){for(const t of trains){const n=t.pts.length-1;t.s+=t.d*dt*4;if(t.s>n-1){t.s=n-1;t.d=-1;}if(t.s<6){t.s=6;t.d=1;}
    t.cars.forEach((m,i)=>{const j=Math.max(0,Math.min(n-1,Math.floor(t.s-t.d*i))),p=t.pts[j],q=t.pts[j+1];
      m.position.set(p.x,ground(p.x,p.z)+2+(t.pts.lift?.[j]||0),p.z);m.rotation.y=Math.atan2(q.x-p.x,q.z-p.z);});}}};
}
