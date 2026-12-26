import {lanePaint} from '../roads/roadSurface.js';
import * as THREE from 'three';
import {sign} from '../signs/signs.js';
// Ring roads, interchanges, bus stops, extra suburbs and on-screen road/river names.
const CITY={mutare:{R:300,outer:580,clover:true,names:['Capital District','Diplomatic Hills','Sakura Gardens','Bvumba View','Dangamvura','Yeovil','Greenside','Palmerston']},
harare:{R:520,clover:true,names:['Borrowdale','Mbare','Highfield','Budiriro','Greendale','Mabelreign']},
bulawayo:{R:500,names:['Nkulumane','Luveve','Burnside','Pumula','Cowdray Park','Matsheumhlope']},
gweru:{R:380,names:['Mambo','Ascot','Nashville','Kopje','Ivene']},
vicfalls:{R:350,names:['Aerodrome Estate','Mkhosana','Falls View']}};
const dist=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z),V=(x,z)=>new THREE.Vector3(x,0,z);
const sample=(pts,closed=false)=>{const c=new THREE.CatmullRomCurve3(pts,closed,'centripetal');return c.getSpacedPoints(Math.ceil(c.getLength()/4));};
export function buildMetro(scene,data,roads,cities,ground){
  const ways=[],stops=[];
  const way=(name,flat,lift)=>{const pts=flat.map((p,i)=>{const l=lift(p,i/(flat.length-1));return V(p.x,p.z).setY(ground(p.x,p.z)+.35+l);});
    ways.push({name,pts,half:4.5,lift:flat.map((p,i)=>pts[i].y-ground(p.x,p.z))});return pts;};
  for(const [id,cfg] of Object.entries(CITY)){
    const c=cities.find(o=>o.id==id),town=data[id],title=c.name;
    for(const [R,label,clover] of [[cfg.R,'Ring Road',cfg.clover],...(cfg.outer?[[cfg.outer,'Orbital Expressway',false]]:[])]){
      const X=[];
      for(const r of roads){if(r.from!=id&&r.to!=id)continue;
        const pts=r.from==id?r.pts:[...r.pts].reverse(),i=pts.findIndex(p=>dist(p,c)>R);if(i<2)continue;
        const p=pts[i];if(X.some(q=>dist(q.p,p)<170))continue;
        const t=V(pts[i+1]?.x??p.x,pts[i+1]?.z??p.z).sub(V(pts[i-2].x,pts[i-2].z)).normalize(),n=V(-t.z,t.x);
        if(n.dot(V(-(p.z-c.z),p.x-c.x))<0)n.negate();
        X.push({p,t,n,a:Math.atan2(p.z-c.z,p.x-c.x),half:r.half});}
      if(!X.length)continue;X.sort((a,b)=>a.a-b.a);
      const gap=i=>(X[(i+1)%X.length].a-X[i].a+Math.PI*2)%(Math.PI*2)||Math.PI*2;
      let start=0;X.forEach((_,i)=>{if(gap(i)>gap(start))start=i;});
      const closed=gap(start)<Math.PI,order=X.map((_,i)=>X[(start+1+i)%X.length]),ctl=[];
      order.forEach((x,i)=>{for(const s of[-55,0,55])ctl.push(V(x.p.x+x.n.x*s,x.p.z+x.n.z*s));
        const next=order[(i+1)%order.length];if(!closed&&i==order.length-1)return;
        const g=(next.a-x.a+Math.PI*2)%(Math.PI*2)||Math.PI*2,m=Math.floor(g/.8);
        for(let k=1;k<=m;k++){const a=x.a+g*k/(m+1);ctl.push(V(c.x+Math.cos(a)*R,c.z+Math.sin(a)*R));}});
      const lift=p=>7*THREE.MathUtils.smoothstep(85-Math.min(...X.map(x=>dist(x.p,p))),0,65);
      way(`${title} ${label}`,sample(ctl,closed),lift);
      X.forEach((x,i)=>{
        const at=(u,v)=>V(x.p.x+x.t.x*u+x.n.x*v,x.p.z+x.t.z*u+x.n.z*v),name=`${title} ${label==='Ring Road'?'':'Outer '}Interchange ${i+1}`;
        for(const su of[-1,1])for(const sv of[-1,1]){
          way(name,sample([at(su*95,sv*(x.half-1.5)),at(su*65,sv*14),at(su*22,sv*30),at(su*6,sv*52)]),(p,f)=>7*f*f*(3-2*f));
          if(clover&&su==sv){const loop=[];for(let k=0;k<=18;k++){const q=-Math.PI/2+k/18*Math.PI*1.5;loop.push(at(su*(26+26*Math.cos(q)),sv*(26+26*Math.sin(q))));}
            way(name+' Loop',sample(loop),(p,f)=>7*f);}
        }
        const h=Math.atan2(x.t.x,x.t.z);
        for(const d of[-135,135]){const g=at(d,0);sign(scene,name,g.x,ground(g.x,g.z)+.6,g.z,d<0?h:h+Math.PI,{w:x.half*2,up:6.2,span:x.half+2});}
      });
      // bus stops along the ring
      const w=ways.find(w=>w.name==`${title} ${label}`);
      for(let i=10;i<w.pts.length-2;i+=40)if(w.lift[i]<1)stops.push({a:w.pts[i],b:w.pts[i+1],half:4.5});
    }
    for(const r of roads){if(r.from!=id&&r.to!=id)continue;const pts=r.from==id?r.pts:[...r.pts].reverse();
      for(let i=12;i<pts.length-1&&dist(pts[i],c)<cfg.R+200;i+=22)if(!stops.some(s=>dist(s.a,pts[i])<60))stops.push({a:pts[i],b:pts[i+1],half:r.half});}
    cfg.names.forEach((name,i)=>{
      const a=i/cfg.names.length*Math.PI*2+.4,far=cfg.R*(name=='Capital District'?.55:1.3),u=Math.round(c.x+Math.cos(a)*far),v=Math.round(c.z+Math.sin(a)*far);
      const ring=[];for(let k=0;k<=8;k++)ring.push([Math.round(u+Math.cos(k*Math.PI/4)*60),Math.round(v+Math.sin(k*Math.PI/4)*60)]);
      town.streets.push({name:`${name} Crescent`,points:ring},{name:`${name} Drive`,points:[[Math.round(c.x+Math.cos(a)*cfg.R),Math.round(c.z+Math.sin(a)*cfg.R)],[u,v]]},{name:`${name} Way`,points:[[u-55,v],[u,v],[u+55,v]]});
      town.places.push({name,pos:[u,v-20]});
      town.districts.push({pos:[u,v],r:80,type:name=='Capital District'?'tower':i%3?'house':'shop'});
    });
  }
  // Bulawayo flyover: Lupane <-> Gweru passes over the roundabout, which stays at ground level
  let fly=null;{const c=cities.find(o=>o.id=='bulawayo'),leg=id=>{const r=roads.find(r=>(r.from==c.id&&r.to==id)||(r.to==c.id&&r.from==id));
      return r&&(r.from==c.id?r.pts:[...r.pts].reverse());};
    const A=leg('lupane'),B=leg('gweru');
    if(A&&B){const at=(pts,d)=>pts.find(p=>dist(p,c)>d)||pts[pts.length-1],flat=p=>V(p.x,p.z);
      const a=flat(at(A,240)),b=flat(at(B,240)),a2=flat(at(A,160)),b2=flat(at(B,160)),mid=V(c.x,c.z);
      const inward=(p,q)=>p.clone().add(q.clone().sub(p).setLength(14));
      const line=sample([a,inward(a2,b2),mid.clone().add(a2.clone().add(b2).multiplyScalar(.5).sub(mid).setLength(18)),inward(b2,a2),b]),L=(line.length-1)*4;
      const pts=way(`${c.name} Flyover`,line,(p,f)=>.5+8*THREE.MathUtils.smoothstep(Math.min(f,1-f)*L,30,160));
      fly={centre:c,legs:['lupane','gweru'],pts,reach:dist(a,c)};}}
  // meshes
  const mat=c=>new THREE.MeshLambertMaterial({color:c,side:THREE.DoubleSide});
  const concrete=mat(0xb4b1a8),earth=mat(0x9a7a55),rails=mat(0xd5d8da),pillars=[];
  const wall=(edge,top,bottom,m)=>{const pos=[],idx=[];edge.forEach((e,i)=>{pos.push(e.x,e.y+top,e.z,e.x,bottom(e),e.z);
      if(i&&e.on&&edge[i-1].on){const a=i*2;idx.push(a-2,a-1,a,a-1,a+1,a);}});
    if(!idx.length)return;const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,m));};
  for(const w of ways){const pos=[],idx=[],n=w.pts.length;
    w.pts.forEach((p,i)=>{const u=w.pts[Math.max(0,i-1)],v=w.pts[Math.min(n-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l,nz=(v.x-u.x)/l;
      for(const k of[-1,1])pos.push(p.x+nx*w.half*k,p.y,p.z+nz*w.half*k);
      if(i){const a=i*2;idx.push(a-2,a-1,a,a-1,a+1,a);}
      if(i%6==0&&w.lift[i]>3&&roads.every(r=>r.pts.every(q=>Math.abs(q.x-p.x)>r.half+3||Math.abs(q.z-p.z)>r.half+3)))pillars.push([p,w.lift[i]]);});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();scene.add(new THREE.Mesh(g,lanePaint(g)));
    for(const k of[0,1]){const edge=w.pts.map((p,i)=>{const j=(i*2+k)*3,lift=w.lift[i];return {x:pos[j],y:pos[j+1],z:pos[j+2],lift,on:true};});
      const pick=f=>edge.map(e=>({...e,on:f(e.lift)}));
      wall(pick(l=>l>.5&&l<=3.5),0,e=>ground(e.x,e.z),earth);wall(pick(l=>l>3.5),0,e=>e.y-1,concrete);wall(pick(l=>l>1.2),1,e=>e.y+.55,rails);}}
  const many=(geo,color,list,put)=>{const m=new THREE.InstancedMesh(geo,mat(color),list.length),o=new THREE.Object3D();m.frustumCulled=false;
    list.forEach((e,i)=>{o.scale.set(1,1,1);o.rotation.set(0,0,0);put(o,e);o.updateMatrix();m.setMatrixAt(i,o.matrix);});scene.add(m);};
  many(new THREE.BoxGeometry(1.4,1,1.4),0xb8b8b8,pillars,(o,[p,h])=>{o.position.set(p.x,p.y-h/2,p.z);o.scale.y=h;});
  const shelter=(o,s,up)=>{const l=Math.hypot(s.b.x-s.a.x,s.b.z-s.a.z)||1,d=s.half+3;
    o.position.set(s.a.x-(s.b.z-s.a.z)/l*d,ground(s.a.x,s.a.z)+up,s.a.z+(s.b.x-s.a.x)/l*d);o.rotation.y=Math.atan2(s.b.x-s.a.x,s.b.z-s.a.z);};
  many(new THREE.BoxGeometry(2,.3,6),0x1f8a70,stops,(o,s)=>shelter(o,s,3));
  many(new THREE.BoxGeometry(.3,3,5),0xdfe8ea,stops,(o,s)=>shelter(o,s,1.5));
  // drivable surface: take a deck only if the bus is already near its height
  const cell=new Map();
  for(const w of ways)for(const p of w.pts){const k=Math.floor(p.x/20)+','+Math.floor(p.z/20);(cell.get(k)||cell.set(k,[]).get(k)).push(p);}
  const surface=(x,z,y)=>{let h=ground(x,z),best=25;const I=Math.floor(x/20),J=Math.floor(z/20);
    for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++)for(const p of cell.get(u+','+v)||[]){const d=(p.x-x)**2+(p.z-z)**2;if(d<best&&p.y<y+1.6&&p.y>h-.5){best=d;h=Math.max(ground(x,z),p.y);}}
    return h;};
  return {ways,surface,fly};
}
export function makeSigns(lines,cities){
  const nice=id=>cities.find(c=>c.id==id)?.name||id,cell=new Map();
  for(const l of lines)for(const p of l.pts){const k=Math.floor(p.x/60)+','+Math.floor(p.z/60);(cell.get(k)||cell.set(k,[]).get(k)).push({p,half:l.half,water:l.water,
    name:l.name||(l.from?`${nice(l.from)}–${nice(l.to)} Road`:null)});}
  const el=document.createElement('div');el.style.cssText='position:fixed;top:8px;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;gap:4px;align-items:center;pointer-events:none;z-index:5;font:bold 15px sans-serif;color:#fff';
  document.body.append(el);let last='';
  return (x,z)=>{const best={};const I=Math.floor(x/60),J=Math.floor(z/60);
    for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++)for(const s of cell.get(u+','+v)||[]){if(!s.name)continue;
      const d=Math.hypot(s.p.x-x,s.p.z-z)-s.half,k=s.water?'river':'road';if(d<(s.water?40:5)&&(!best[k]||d<best[k].d))best[k]={d,name:s.name};}
    const html=['road','river'].filter(k=>best[k]).map(k=>`<div style="background:${k=='road'?'#10543a':'#1d5fa8'};padding:5px 14px;border-radius:6px;border:2px solid #fff;white-space:nowrap">${best[k].name}</div>`).join('');
    if(html!=last)el.innerHTML=last=html;};
}
