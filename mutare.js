import {lanePaint,asphalt} from '../roads/roadSurface.js';
import * as THREE from 'three';
import {sign} from '../signs/signs.js';
// Draws every town. Layout is computed once; meshes exist only while the bus is nearby.
const rnd=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
const TYPE={house:[5,3,4,0xd8c3a0,0xa8452f],factory:[11,5,8,0xb9bec4,0x6f767d],shop:[7,7,6,0xe4ded2,0x8a8f99],tower:[9,20,9,0x8fa6b8,0x4d5a66]};
const CELL=40;
function hash(){
  const m=new Map();
  return {
    add(p,half){const k=Math.floor(p.x/CELL)+','+Math.floor(p.z/CELL);(m.get(k)||m.set(k,[]).get(k)).push({x:p.x,z:p.z,half});},
    free(x,z,r){const i=Math.floor(x/CELL),j=Math.floor(z/CELL);
      for(let u=i-1;u<=i+1;u++)for(let v=j-1;v<=j+1;v++)for(const q of m.get(u+','+v)||[])if(Math.abs(q.x-x)<q.half+r&&Math.abs(q.z-z)<q.half+r)return false;
      return true;}
  };
}
export function buildTowns(scene,towns,ground,roads){
  const taken=hash(),obstacles=[];
  for(const r of roads)for(const p of r.pts)taken.add(p,r.half);
  for(const t of towns){
    t.lines=t.streets.map(s=>{const c=new THREE.CatmullRomCurve3(s.points.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal');
      return {name:s.name,half:3,pts:c.getSpacedPoints(Math.max(2,Math.ceil(c.getLength()/6)))};});
    for(const s of t.lines){for(const p of s.pts)taken.add(p,3);obstacles.push(s);}
  }
  for(const t of towns){
    t.spots={};
    for(const [type,[w,h,d]] of Object.entries(TYPE)){
      const list=t.spots[type]=[];
      for(const q of t.districts.filter(q=>q.type==type))for(let x=q.pos[0]-q.r;x<=q.pos[0]+q.r;x+=w+6)for(let z=q.pos[1]-q.r;z<=q.pos[1]+q.r;z+=d+7){
        const depot=Math.hypot(x-t.centre[0]-24,z-t.centre[1]-20)<30;
        if(Math.hypot(x-q.pos[0],z-q.pos[1])<=q.r&&rnd(x,z)<.75&&!depot&&taken.free(x,z,w/2+2)){
          list.push([x,z]);taken.add({x,z},w/2);obstacles.push({half:w/2,pts:[{x,z}]});}
      }
    }
  }
  const tar=new THREE.MeshBasicMaterial({color:0x4a4c52,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
  const walls={};for(const [k,[w,h,d,wall,roof]] of Object.entries(TYPE))walls[k]=[
    [new THREE.BoxGeometry(w,h,d).translate(0,h/2,0),new THREE.MeshLambertMaterial({color:wall})],
    [new THREE.BoxGeometry(w+.6,.8,d+.6).translate(0,h+.4,0),new THREE.MeshLambertMaterial({color:roof})]];
  function show(t){
    const g=new THREE.Group(),o=new THREE.Object3D();
    const roadside=(text,s,i,bg)=>{const a=s.pts[i],b=s.pts[i+1]||a,h=Math.atan2(b.x-a.x,b.z-a.z),x=a.x-Math.cos(h)*5.5,z=a.z+Math.sin(h)*5.5;
      if(roads.every(r=>r.pts.every(p=>Math.hypot(p.x-x,p.z-z)>r.half+3)))sign(g,text,x,ground(x,z),z,h,{w:4.5,up:2.2,bg});};
    for(const s of t.lines){
      const pos=[],idx=[],n=s.pts.length,me=t.lines.indexOf(s),top=j=>j%7*100+j;
      // no lane lines where a street drawn above this one crosses it
      const hide=s.pts.map(p=>t.lines.some((o,j)=>top(j)>top(me)&&o.pts.some(q=>Math.abs(q.x-p.x)<7&&Math.abs(q.z-p.z)<7)));
      const runs=[[],[]];
      s.pts.forEach((p,i)=>{const u=s.pts[Math.max(0,i-1)],v=s.pts[Math.min(n-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l;
        for(const k of[-1,1]){const x=p.x+nx*3*k,z=p.z+nz*3*k;pos.push(x,ground(x,z)+.3+t.lines.indexOf(s)%7*.012,z);}
        if(i){const a=i*2;runs[hide[i]||hide[i-1]?1:0].push(a-2,a-1,a,a-1,a+1,a);}});
      idx.push(...runs[0],...runs[1]);
      const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);const plain=asphalt(geo,s.name?'aging':'patched'),marked=lanePaint(geo,s.name?'aging':'patched');
      geo.addGroup(0,runs[0].length,0);geo.addGroup(runs[0].length,runs[1].length,1);g.add(new THREE.Mesh(geo,[marked,plain]));
      if(s.name)roadside(s.name,s,Math.min(2,n-2),'#10543a');
    }
    for(const p of t.places){let best,k=0,d=1e9;for(const s of t.lines)s.pts.forEach((q,i)=>{const e=Math.hypot(q.x-p.pos[0],q.z-p.pos[1]);if(e<d){d=e;best=s;k=i;}});
      if(best)roadside(p.name,best,Math.min(k,best.pts.length-2),'#7a3b10');}
    for(const [type,list] of Object.entries(t.spots))if(list.length)for(const [geo,mat] of walls[type]){
      const m=new THREE.InstancedMesh(geo,mat,list.length);m.frustumCulled=false;
      list.forEach(([x,z],i)=>{o.position.set(x,ground(x,z),z);o.scale.set(1,type=='tower'?.6+rnd(z,x):1,1);o.updateMatrix();m.setMatrixAt(i,o.matrix);});g.add(m);
    }
    if(t.bridge){
      const [ax,az]=t.bridge.from,[bx,bz]=t.bridge.to,len=Math.hypot(bx-ax,bz-az)+14,b=new THREE.Group();
      const box=(w,h,d,x,y,z,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:c}));m.position.set(x,y,z);b.add(m);};
      box(len,.4,9,0,0,0,0x55585e);for(const z of[-4.6,4.6]){box(len,.3,.3,0,2,z,0xc0392b);for(let x=-len/2;x<=len/2;x+=4)box(.3,2,.3,x,1,z,0xc0392b);}
      b.position.set((ax+bx)/2,Math.max(ground(ax,az),ground(bx,bz))+.6,(az+bz)/2);b.rotation.y=-Math.atan2(bz-az,bx-ax);g.add(b);
    }
    scene.add(g);return g;
  }
  function hide(g){
    scene.remove(g);
    g.traverse(m=>{if(m.isInstancedMesh)m.dispose();else if(m.isMesh&&m.geometry.type=='BufferGeometry')m.geometry.dispose();});
  }
  return {obstacles,update(x,z){
    for(const t of towns){const d=Math.hypot(x-t.centre[0],z-t.centre[1]);
      if(d<1800&&!t.group)t.group=show(t);else if(d>2300&&t.group){hide(t.group);t.group=null;}}
  }};
}
