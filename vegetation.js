import * as THREE from 'three';
// forest, moist savanna, mopane woodland, mopane scrub, dry savanna, dry commercial, grassland, cultivated
const GROUND=[0x2f6b34,0x6e9440,0x8da043,0xa9aa4c,0xc7b255,0xc99a45,0xb5a250,0x9b7046];
const LEAF=[0x17491f,0x3b7a2a,0x6b8c2c,0x808a33,0x76842f,0x8a7a2e,0x8f8a3a,0x58a032];
const DENSITY=[.95,.6,.45,.3,.22,.15,.04,.8], SIZE=[1.5,1.2,1,.6,.9,.9,.5,.3];
const CELL=24, R=600, MAX=2600;
const rnd=(a,b,k)=>{const s=Math.sin(a*127.1+b*311.7+k*74.7)*43758.5453;return s-Math.floor(s);};
export const groundColour=i=>new THREE.Color(GROUND[i]);
export function buildVegetation(scene,climate,ground,roads,water){
  const busy=new Map(),mark=(x,z,r)=>{for(let i=Math.floor((x-r)/CELL);i<=Math.floor((x+r)/CELL);i++)for(let j=Math.floor((z-r)/CELL);j<=Math.floor((z+r)/CELL);j++)busy.set(i+','+j,1);};
  for(const r of roads)for(const p of r.pts)mark(p.x,p.z,r.half+6);
  for(const w of water.water)for(let i=1;i<w.points.length;i++){const[a,b]=w.points[i-1],[c,d]=w.points[i],n=Math.ceil(Math.hypot(c-a,d-b)/20);
    for(let k=0;k<=n;k++)mark(a+(c-a)*k/n,b+(d-b)*k/n,w.width/2+12);}
  const make=(geo,color)=>{const m=new THREE.InstancedMesh(geo,new THREE.MeshLambertMaterial({color}),MAX);m.frustumCulled=false;scene.add(m);return m;};
  const trunks=make(new THREE.CylinderGeometry(.3,.45,3,5).translate(0,1.5,0),0x6b4a2b);
  const crowns=make(new THREE.IcosahedronGeometry(2.6,0).translate(0,4.5,0),0xffffff);
  const o=new THREE.Object3D(),col=new THREE.Color();let cx=1e9,cz=1e9;
  return (x,z)=>{
    if(Math.hypot(x-cx,z-cz)<120)return;cx=x;cz=z;let t=0,c=0;
    const I=Math.floor(x/CELL),J=Math.floor(z/CELL),N=Math.floor(R/CELL);
    for(let i=I-N;i<=I+N;i++)for(let j=J-N;j<=J+N;j++){
      if(c>=MAX||busy.has(i+','+j))continue;
      const px=(i+rnd(i,j,1))*CELL,pz=(j+rnd(i,j,2))*CELL,v=climate.vegAt(px,pz);
      if(rnd(i,j,3)>DENSITY[v]||Math.hypot(px-x,pz-z)>R)continue;
      const s=SIZE[v]*(.7+rnd(i,j,4)*.6);
      o.position.set(px,ground(px,pz)-(v==7||v==3?2*s:0),pz);o.scale.set(s,s,s);o.updateMatrix();
      crowns.setMatrixAt(c,o.matrix);crowns.setColorAt(c,col.set(LEAF[v]));c++;
      if(v!=7&&v!=3)trunks.setMatrixAt(t++,o.matrix);
    }
    trunks.count=t;crowns.count=c;trunks.instanceMatrix.needsUpdate=crowns.instanceMatrix.needsUpdate=true;
    if(crowns.instanceColor)crowns.instanceColor.needsUpdate=true;
  };
}
