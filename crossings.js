import * as THREE from 'three';
import {box,sign} from '../signs/signs.js';
// Rail/road crossings. Override with "crossingType":"road_over"|"rail_over"|"level" on a road in zimbabwe_roads.json
export function planCrossings(roads,rails,cities){
  const found=[],decks=[],side=(a,b,p)=>Math.sign((b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x));
  for(const line of rails){line.lift=new Float32Array(line.pts.length);
    for(let j=1;j<line.pts.length;j++){const c=line.pts[j-1],d=line.pts[j];
      for(const r of roads)for(let i=1;i<r.pts.length;i++){const a=r.pts[i-1],b=r.pts[i];
        if(Math.abs(a.x-c.x)>24||Math.abs(a.z-c.z)>24||side(a,b,c)==side(a,b,d)||side(c,d,a)==side(c,d,b)||found.some(f=>Math.hypot(f.x-a.x,f.z-a.z)<90))continue;
        const near=cities.some(o=>Math.hypot(o.x-a.x,o.z-a.z)<110),type=r.crossingType??(near?'level':['road_over','rail_over','level'][(i+j)%3]);
        found.push({x:a.x,z:a.z,y:a.y,type,road:r,i,line,j,h:Math.atan2(b.x-a.x,b.z-a.z)});}}}
  const ease=(d,len)=>THREE.MathUtils.smoothstep(len-d,0,len-10);
  for(const f of found){
    if(f.type=='road_over'){const p=f.road.pts;
      for(let i=Math.max(1,f.i-9);i<Math.min(p.length-1,f.i+10);i++){const q=p[i];q.base??=q.y;q.y=Math.max(q.y,q.base+6.5*ease(Math.hypot(q.x-f.x,q.z-f.z),70));}
      for(let i=Math.max(1,f.i-10);i<Math.min(p.length-1,f.i+10);i++)for(let k=0;k<4;k++){const q=p[i].clone().lerp(p[i+1],k/4);decks.push(q);}}
    // raise the rails to meet the road at level crossings
    if(f.type=='level')f.line.pts.forEach((q,j)=>{const d=Math.hypot(q.x-f.x,q.z-f.z);if(d<40)f.line.lift[j]=Math.max(f.line.lift[j],.25*ease(d,40));});
    if(f.type=='rail_over')f.line.pts.forEach((q,j)=>{const d=Math.hypot(q.x-f.x,q.z-f.z);if(d<80)f.line.lift[j]=Math.max(f.line.lift[j],7*ease(d,80));});
  }
  return {found,decks};
}
export function buildCrossings(scene,{found},ground){
  const m=c=>new THREE.MeshLambertMaterial({color:c}),concrete=m(0xb9b6ae),steel=m(0x8d949b),panel=m(0x55504a),white=m(0xf0f0ea),red=m(0xd62828);
  const lampA=new THREE.MeshBasicMaterial({color:0xff2a1a}),lampB=new THREE.MeshBasicMaterial({color:0x441008}),gates=[];
  for(const f of found){
    const g=new THREE.Group(),w=f.road.half+1.5;g.position.set(f.x,ground(f.x,f.z),f.z);g.rotation.y=f.h;scene.add(g);
    if(f.type=='road_over'){for(const z of[-8,8])for(const x of[-w,w])box(g,1,6.6,1.4,x,3.3,z,concrete);
      for(const x of[-w,w])box(g,.4,1.1,30,x,f.road.pts[f.i].y-g.position.y+.7,0,concrete);}
    else if(f.type=='rail_over'){for(const x of[-w-1,w+1])box(g,1.6,7,4,x,3.5,0,concrete);box(g,2*w+4,.9,5,0,6.6,0,concrete);
      sign(g,'CLEARANCE 5.5 m',0,0,-2.8,0,{w:5,up:5,bg:'#8a3b22'});}
    else{const y=f.y-g.position.y+.23;box(g,2*f.road.half,.06,4,0,y,0,panel);
      for(const s of[-1,1]){box(g,w,.05,.5,s*-w/2,y+.05,s*-9,white);
        sign(g,'⚠ LEVEL CROSSING',s*(w+2),y-.4,s*-45,s>0?0:Math.PI,{w:5,bg:'#8a3b22'});
        const x=s*(w+.8),z=s*-6;box(g,.25,4,.25,x,y+2,z,steel);const l=[box(g,.55,.55,.3,x-.35,y+3.6,z,lampA),box(g,.55,.55,.3,x+.35,y+3.6,z,lampB)];
        const arm=new THREE.Group();arm.position.set(x,y+1.2,z);box(arm,w,.22,.22,-s*w/2,0,0,red);g.add(arm);gates.push({arm,l,s,f,a:1.4});}}
  }
  let time=0;
  return (dt,trains)=>{time+=dt;const flash=time%1<.5;
    for(const q of gates){let near=false;for(const t of trains)if(t.pts===q.f.line.pts&&Math.abs(t.s-q.f.j)<22)near=true;
      q.a+=((near?0:1.4)-q.a)*Math.min(1,dt*2);q.arm.rotation.z=-q.s*q.a;
      q.l[0].material=near&&flash?lampA:lampB;q.l[1].material=near&&!flash?lampA:lampB;}};
}
// short gravel farm and service spurs with a curved entry, off the open corridors
export function buildSpurs(scene,roads,cities,ground){
  const mat=new THREE.MeshLambertMaterial({color:0x8d7358,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1}),spurs=[];
  for(const r of roads)for(let i=60,n=0;i<r.pts.length-40;i+=110,n++){
    const p=r.pts[i],q=r.pts[i+1];if(cities.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<600))continue;
    const h=Math.atan2(q.x-p.x,q.z-p.z),s=n%2?1:-1,P=(f,o)=>new THREE.Vector3(p.x+Math.sin(h)*f+Math.cos(h)*o*s,0,p.z+Math.cos(h)*f-Math.sin(h)*o*s);
    const pts=new THREE.CatmullRomCurve3([P(0,r.half-1),P(10,r.half+5),P(14,30),P(20,75)]).getSpacedPoints(20),pos=[],idx=[];
    pts.forEach((a,k)=>{const b=pts[Math.min(20,k+1)],c=pts[Math.max(0,k-1)],l=Math.hypot(b.x-c.x,b.z-c.z),nx=-(b.z-c.z)/l,nz=(b.x-c.x)/l,w=k<4?5-k*.6:2.6;
      for(const e of[-1,1]){const x=a.x+nx*w*e,z=a.z+nz*w*e;pos.push(x,ground(x,z)+.62-Math.min(.4,k*.05),z);}
      if(k){const v=k*2;idx.push(v-2,v-1,v,v-1,v+1,v);}});
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);geo.computeVertexNormals();scene.add(new THREE.Mesh(geo,mat));
    spurs.push({pts,half:3});
  }
  return spurs;
}
