import * as THREE from 'three';
// Post-mounted signs and gantries. Textures, materials and geometry are cached.
const mats=new Map(),post=new THREE.MeshLambertMaterial({color:0x8d949b}),unit=new THREE.BoxGeometry(1,1,1);
function face(text,bg){const k=text+bg;
  if(!mats.has(k)){const c=document.createElement('canvas');c.width=512;c.height=112;const t=c.getContext('2d');
    t.fillStyle=bg;t.fillRect(0,0,512,112);t.strokeStyle=t.fillStyle='#fff';t.lineWidth=6;t.strokeRect(6,6,500,100);t.font='bold 46px sans-serif';t.textAlign='center';t.fillText(text,256,72,480);
    mats.set(k,new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(c)}));}
  return mats.get(k);}
export function box(g,w,h,d,x,y,z,m=post){const b=new THREE.Mesh(unit,m);b.scale.set(w,h,d);b.position.set(x,y,z);g.add(b);return b;}
// heading = travel direction; the board faces the approaching driver (and the reverse side reads correctly too)
const placed=new WeakMap();
export function sign(parent,text,x,y,z,heading,{w=6,up=2.6,bg='#10543a',span=0}={}){
  const g=new THREE.Group(),h=w*.22;
  // skip a board that repeats the same text within 120 m
  const list=placed.get(parent)??placed.set(parent,[]).get(parent);
  if(list.some(s=>s.text==text&&Math.hypot(s.x-x,s.z-z)<120))return g;list.push({text,x,z});g.position.set(x,y,z);g.rotation.y=heading;
  const geo=new THREE.PlaneGeometry(w,h);
  for(const s of[1,-1]){const p=new THREE.Mesh(geo,face(text,bg));p.position.set(0,up+h/2,-.12*s);p.rotation.y=s>0?Math.PI:0;g.add(p);}
  if(span){for(const sx of[-span,span])box(g,.5,up+h+.6,.5,sx,(up+h+.6)/2,0);for(const dy of[up-.15,up+h+.3])box(g,span*2,.25,.25,0,dy,0);}
  else for(const sx of[-w*.35,w*.35])box(g,.18,up,.18,sx,up/2,0);
  parent.add(g);return g;
}
