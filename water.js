import * as THREE from 'three';
export function buildWater(scene,data,ground){
  for(const w of data.water){
    const curve=new THREE.CatmullRomCurve3(w.points.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal');
    const n=Math.ceil(curve.getLength()/20),m=Math.max(2,Math.ceil(w.width/20));
    const pts=curve.getSpacedPoints(n),pos=[],idx=[];
    pts.forEach((p,i)=>{
      const t=curve.getTangentAt(i/n);
      const half=w.width/2*(w.type=='lake'?.25+.75*Math.sin(Math.PI*i/n):1);
      for(let j=0;j<=m;j++){
        const s=(j/m*2-1)*half,x=p.x-t.z*s,z=p.z+t.x*s;
        pos.push(x,ground(x,z)+(w.type=='dam'?3:w.type=='falls'?.5:.3),z);
        if(i&&j){const a=i*(m+1)+j,b=a-m-1;idx.push(b-1,b,a-1,b,a,a-1);}
      }
    });
    const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));geo.setIndex(idx);
    scene.add(new THREE.Mesh(geo,new THREE.MeshBasicMaterial({color:w.type=='dam'?0x9a9a9a:w.type=='falls'?0xeef7ff:0x2f7fd0,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1})));
    const cv=document.createElement('canvas');cv.width=512;cv.height=96;const c=cv.getContext('2d');
    c.fillStyle='#1d5fa8';c.fillRect(0,0,512,96);c.fillStyle='#fff';c.font='italic bold 46px sans-serif';c.textAlign='center';c.fillText(w.name,256,64,500);
    for(let d=.5,k=Math.max(1,Math.round(n*20/3000)),i=0;i<k;i++){
      const q=curve.getPointAt((i+d)/k),sp=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv)}));
      sp.scale.set(40,7.5,1);sp.position.set(q.x,ground(q.x,q.z)+14,q.z);scene.add(sp);
    }
  }
}
