import * as THREE from 'three';
const box=(w,h,d,color,x,y,z,o=1)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),new THREE.MeshLambertMaterial({color,transparent:o<1,opacity:o}));m.position.set(x,y,z);return m;};
export function buildCities(scene,cities){
  for(const c of cities){
    const g=new THREE.Group();g.position.set(c.x,c.y,c.z);
    g.add(box(30,.2,20,0x9a9a9a,24,-.1,20), box(5,4,4,0xc0392b,34,2,26), box(14,3,14,0xf2c12e,0,1.6,0,.2)); // pad, fuel depot, trigger zone
    const cv=document.createElement('canvas');cv.width=512;cv.height=96;const t=cv.getContext('2d');
    t.fillStyle='#10543a';t.fillRect(0,0,512,96);t.fillStyle='#fff';t.font='bold 46px sans-serif';t.textAlign='center';t.fillText(c.name,256,64,500);
    const s=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv)}));s.scale.set(32,6,1);s.position.set(24,14,20);g.add(s);scene.add(g);
  }
}
