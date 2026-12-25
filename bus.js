import * as THREE from 'three';
export function makeBus(scene){
  const mesh=new THREE.Group(),mat=c=>new THREE.MeshLambertMaterial({color:c});
  const body=new THREE.Mesh(new THREE.BoxGeometry(2.5,2.6,9),mat(0xf2c12e));body.position.y=1.9;mesh.add(body);
  for(const x of[-1.25,1.25])for(const z of[-3,3]){const w=new THREE.Mesh(new THREE.CylinderGeometry(.55,.55,.4,12).rotateZ(Math.PI/2),mat(0x222222));w.position.set(x,.55,z);mesh.add(w);}
  mesh.rotation.order='YXZ';scene.add(mesh);
  const b={mesh,v:0,h:0,auto:null,
    place(p,q){mesh.position.copy(p);b.h=Math.atan2(q.x-p.x,q.z-p.z);b.v=0;},
    update(dt,keys,ground){
      const p=mesh.position;
      if(b.auto){const {path}=b.auto;let q=path[b.auto.i];
        while(q&&Math.hypot(q.x-p.x,q.z-p.z)<10)q=path[++b.auto.i];
        if(!q){b.auto=null;b.v=0;}else{b.h=Math.atan2(q.x-p.x,q.z-p.z);b.v=30;}
      }else{
        b.v+=((keys.w?9:0)-(keys.s?14:0)-b.v*.25)*dt;b.v=Math.max(-6,b.v);
        b.h+=((keys.a?1:0)-(keys.d?1:0))*dt*1.3*Math.min(1,Math.abs(b.v)/8)*Math.sign(b.v);
      }
      const fx=Math.sin(b.h),fz=Math.cos(b.h);p.x+=fx*b.v*dt;p.z+=fz*b.v*dt;
      const f=ground(p.x+fx*3,p.z+fz*3),r=ground(p.x-fx*3,p.z-fz*3);
      p.y=(f+r)/2+.75;mesh.rotation.set(-Math.atan2(f-r,6),b.h,0);
    }};
  return b;
}
