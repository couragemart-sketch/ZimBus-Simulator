import * as THREE from 'three';
const rnd=(a,b)=>{const s=Math.sin(a*127.1+b*311.7)*43758.5453;return s-Math.floor(s);};
const TYPE={house:[5,3,4,0xd8c3a0,0xa8452f],factory:[11,5,8,0xb9bec4,0x6f767d],shop:[7,7,6,0xe4ded2,0x8a8f99],tower:[9,20,9,0x8fa6b8,0x4d5a66]};
// City (Mutare, Harare) streets, suburbs and place names. Returns obstacles so vegetation stays off them.
export function buildMutare(scene,data,ground,roads){
  const streets=data.streets.map(s=>{
    const c=new THREE.CatmullRomCurve3(s.points.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal');
    return {name:s.name,half:3,pts:c.getSpacedPoints(Math.ceil(c.getLength()/6))};
  });
  const label=(text,x,z,h,bg)=>{const cv=document.createElement('canvas');cv.width=512;cv.height=96;const t=cv.getContext('2d');
    t.fillStyle=bg;t.fillRect(0,0,512,96);t.fillStyle='#fff';t.font='bold 44px sans-serif';t.textAlign='center';t.fillText(text,256,64,500);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv)}));s.scale.set(24,4.5,1);s.position.set(x,ground(x,z)+h,z);scene.add(s);};
  const tar=new THREE.MeshBasicMaterial({color:0x4a4c52,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-2});
  for(const s of streets){
    const pos=[],idx=[],n=s.pts.length;
    s.pts.forEach((p,i)=>{const u=s.pts[Math.max(0,i-1)],v=s.pts[Math.min(n-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l;
      for(const k of[-1,1]){const x=p.x+nx*s.half*k,z=p.z+nz*s.half*k;pos.push(x,ground(x,z)+.3,z);}
      if(i){const a=i*2;idx.push(a-2,a-1,a,a-1,a+1,a);}});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);scene.add(new THREE.Mesh(g,tar));
    const m=s.pts[n>>1];label(s.name,m.x,m.z,7,'#333');
  }
  for(const p of data.places)label(p.name,p.pos[0],p.pos[1],16,'#7a3b10');
  const all=[...roads,...streets],free=(x,z,m)=>all.every(r=>r.pts.every(p=>Math.abs(p.x-x)>r.half+m||Math.abs(p.z-z)>r.half+m));
  const near=(x,z)=>Math.hypot(x-data.centre[0]-24,z-data.centre[1]-20)<30; // keep the depot pad clear
  const blocks=[],o=new THREE.Object3D();
  for(const [type,[w,h,d,wall,roof]] of Object.entries(TYPE)){
    const spots=[];
    for(const q of data.districts.filter(q=>q.type==type))for(let x=q.pos[0]-q.r;x<=q.pos[0]+q.r;x+=w+6)for(let z=q.pos[1]-q.r;z<=q.pos[1]+q.r;z+=d+7)
      if(Math.hypot(x-q.pos[0],z-q.pos[1])<=q.r&&rnd(x,z)<.75&&!near(x,z)&&free(x,z,w/2+2)&&!spots.some(s=>Math.abs(s[0]-x)<w&&Math.abs(s[1]-z)<d))spots.push([x,z]);
    for(const [geo,color] of [[new THREE.BoxGeometry(w,h,d).translate(0,h/2,0),wall],[new THREE.BoxGeometry(w+.6,.8,d+.6).translate(0,h+.4,0),roof]]){
      const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color}),spots.length);m.frustumCulled=false;
      spots.forEach(([x,z],i)=>{o.position.set(x,ground(x,z),z);o.scale.set(1,type=='tower'?.6+rnd(z,x):1,1);o.updateMatrix();m.setMatrixAt(i,o.matrix);});scene.add(m);
    }
    for(const [x,z] of spots)blocks.push({half:w/2,pts:[{x,z}]});
  }
  if(data.bridge){
    const [ax,az]=data.bridge.from,[bx,bz]=data.bridge.to,len=Math.hypot(bx-ax,bz-az)+14,y=Math.max(ground(ax,az),ground(bx,bz))+.6;
    const g=new THREE.Group(),box=(w,h,d,x,py,c)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color:c}));m.position.set(x,py,0);g.add(m);return m;};
    box(len,.4,9,0,0,0x55585e);for(const z of[-4.6,4.6]){box(len,.3,.3,0,2,0xc0392b).position.z=z;for(let x=-len/2;x<=len/2;x+=4)box(.3,2,.3,x,1,0xc0392b).position.z=z;}
    g.position.set((ax+bx)/2,y,(az+bz)/2);g.rotation.y=-Math.atan2(bz-az,bx-ax);scene.add(g);
  }
  return [...streets,...blocks];
}
