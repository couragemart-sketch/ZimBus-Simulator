// Procedural scenery: soil/grass textures, terrain material, sky, road verges, dirt tracks, rocks, tufts, shrubs, acacia.
// All textures are drawn at load time (no asset files). Seeded, so identical on every run.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const seeded=s=>()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296);
function canvas(n,draw){const c=document.createElement('canvas');c.width=c.height=n;const g=c.getContext('2d');draw(g,n);const t=new THREE.CanvasTexture(c);t.anisotropy=4;return t;}
const tiled=t=>{t.wrapS=t.wrapT=THREE.RepeatWrapping;return t;};
// draw an item and its wrapped copies so textures tile without seams
const wrap=(n,x,y,fn)=>{for(const dx of[-n,0,n])for(const dy of[-n,0,n])fn(x+dx,y+dy);};
function grain(seed,base,marks){return tiled(canvas(256,(g,n)=>{const r=seeded(seed);g.fillStyle=base;g.fillRect(0,0,n,n);
  for(const [count,colours,a,b,blade] of marks)for(let i=0;i<count;i++){const x=r()*n,y=r()*n,s=a+r()*(b-a),ang=r()*6.28;g.fillStyle=g.strokeStyle=colours[r()*colours.length|0];
    wrap(n,x,y,(u,v)=>{g.beginPath();if(blade){g.lineWidth=1.2;g.moveTo(u,v);g.lineTo(u+Math.cos(ang)*s,v+Math.sin(ang)*s);g.stroke();}else{g.ellipse(u,v,s,s*.7,ang,0,7);g.fill();}});}}));}
function normalFrom(tex,strength){const src=tex.image,n=src.width,d=src.getContext('2d').getImageData(0,0,n,n).data,h=(x,y)=>d[(((y+n)%n)*n+((x+n)%n))*4]/255;
  return tiled(canvas(n,g=>{const im=g.createImageData(n,n);for(let y=0;y<n;y++)for(let x=0;x<n;x++){const v=new THREE.Vector3((h(x-1,y)-h(x+1,y))*strength,(h(x,y+1)-h(x,y-1))*strength,1).normalize(),i=(y*n+x)*4;
    im.data[i]=v.x*127+128;im.data[i+1]=v.y*127+128;im.data[i+2]=v.z*127+128;im.data[i+3]=255;}g.putImageData(im,0,0);}));}
let T;
function textures(){return T??={
  // greyscale-ish detail, tinted in the shader
  grass:grain(3,'#b8b8a8',[[900,['#8f8f7c','#a3a38e'],2,7],[2600,['#e2e0c4','#7d7d68','#cfcdae','#96967c'],4,11,true]]),
  soil:grain(9,'#c9c2bc',[[700,['#b1a79e','#d8d1ca','#a99d94'],2,9],[500,['#8d837b','#eee8e0'],.8,2.6]]),
  noise:grain(17,'#808080',[[90,['rgba(255,255,255,.18)','rgba(0,0,0,.18)'],14,48]])};}

export function terrainMaterial(){
  const t=textures(),mat=new THREE.MeshLambertMaterial({vertexColors:true,normalMap:normalFrom(t.grass,2)});
  mat.normalScale.set(.7,.7);
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,{tGrass:{value:t.grass},tSoil:{value:t.soil},tNoise:{value:t.noise}});
    s.vertexShader='varying vec2 vW;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvW=(modelMatrix*vec4(transformed,1.0)).xz;');
    s.fragmentShader='varying vec2 vW;uniform sampler2D tGrass,tSoil,tNoise;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      float nA=texture2D(tNoise,vW/610.0).r, nB=texture2D(tNoise,vW.yx/97.0).r, nC=texture2D(tNoise,vW/23.0).r;
      float fade=smoothstep(60.0,420.0,distance(vW,cameraPosition.xz));
      vec3 gd=mix(texture2D(tGrass,vW/7.0).rgb*texture2D(tGrass,vW/31.0).rgb*1.9, vec3(0.5), fade);
      vec3 sd=mix(texture2D(tSoil,vW/9.0).rgb, vec3(0.55), fade);
      vec3 cover=vColor*gd*1.75;
      cover=mix(cover,cover*vec3(1.28,1.08,0.72),smoothstep(0.45,0.62,nA));
      cover=mix(cover,cover*vec3(0.72,0.86,0.72),smoothstep(0.55,0.4,nB));
      vec3 laterite=mix(vec3(0.33,0.105,0.045),vec3(0.42,0.21,0.085),nA)*sd*1.7;
      float bare=smoothstep(0.545,0.64,nB*0.6+nC*0.4);
      diffuseColor.rgb=mix(cover,laterite,bare*0.9)*(0.82+0.36*nA);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1))),0.14);`);};
  return mat;
}

export function buildSky(scene){
  const tex=canvas(1024,(g,n)=>{const grd=g.createLinearGradient(0,0,0,n);for(const [a,c] of[[0,'#4f86c6'],[.3,'#7fb0dd'],[.47,'#c3d6e4'],[1,'#c3d6e4']])grd.addColorStop(a,c);g.fillStyle=grd;g.fillRect(0,0,n,n);
    const r=seeded(31);for(let i=0;i<46;i++){const x=r()*n,y=n*(.2+r()*.24),w=20+r()*60*(y/n);
      for(let j=0;j<22;j++){const u=x+(r()-.5)*w*3,v=y+(r()-.6)*w*.35,R=w*(.2+r()*.4);
        for(const dx of[-n,0,n]){const c=g.createRadialGradient(u+dx,v,0,u+dx,v,R);c.addColorStop(0,'rgba(255,255,255,.34)');c.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=c;g.fillRect(u+dx-R,v-R,R*2,R*2);}}}});
  tex.colorSpace=THREE.SRGBColorSpace;
  const sky=new THREE.Mesh(new THREE.SphereGeometry(7000,24,16),new THREE.MeshBasicMaterial({map:tex,side:THREE.BackSide,fog:false,depthWrite:false}));
  sky.renderOrder=-1;sky.frustumCulled=false;scene.add(sky);return cam=>sky.position.copy(cam.position);
}

// red-earth verges and dirt side tracks, draped as ribbons with soft edges
export function buildVerges(scene,roads,others,cities,water,ground){
  const t=textures(),mat=new THREE.MeshLambertMaterial({map:t.soil,vertexColors:true,transparent:true,depthWrite:false,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1});
  const C=40,grid=new Map(),add=(p,half,id)=>{const k=Math.floor(p.x/C)+','+Math.floor(p.z/C);(grid.get(k)||grid.set(k,[]).get(k)).push({x:p.x,z:p.z,half,id});};
  for(const r of [...roads,...others])for(const p of r.pts)add(p,r.half,r);
  for(const w of water.water)for(let i=1;i<w.points.length;i++){const[a,b]=w.points[i-1],[c,d]=w.points[i],n=Math.ceil(Math.hypot(c-a,d-b)/15);for(let k=0;k<=n;k++)add({x:a+(c-a)*k/n,z:b+(d-b)*k/n},w.width/2+4,w);}
  const hit=(x,z,self,m)=>{const I=Math.floor(x/C),J=Math.floor(z/C);for(let i=I-1;i<=I+1;i++)for(let j=J-1;j<=J+1;j++)for(const q of grid.get(i+','+j)||[])if(q.id!==self&&Math.hypot(q.x-x,q.z-z)<q.half+m)return true;return false;};
  const meshes=[],red=new THREE.Color(0xa8583a),r=seeded(77);
  // rows of [x,y,z,alpha] across the ribbon
  function ribbon(rows){
    const pos=[],col=[],uv=[],idx=[],n=rows[0]?.length;if(rows.length<2)return;
    rows.forEach((row,i)=>row.forEach((v,j)=>{pos.push(v[0],v[1],v[2]);const k=.85+r()*.3;col.push(red.r*k,red.g*k,red.b*k,v[3]);uv.push(v[0]/6,v[2]/6);
      if(i&&j){const a=i*n+j,b=a-n;idx.push(b-1,b,a-1,b,a,a-1);}}));
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('color',new THREE.Float32BufferAttribute(col,4));g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));g.setIndex(idx);g.computeVertexNormals();
    g.computeBoundingSphere();const m=new THREE.Mesh(g,mat);scene.add(m);meshes.push(m);
  }
  const tracks=[];let since=0;
  for(const road of roads){const {pts,half}=road,sh=road.class=='secondary'?0:1.5;
    for(const s of[-1,1]){let rows=[];
      for(let i=0;i<pts.length;i++){const p=pts[i],u=pts[Math.max(0,i-1)],v=pts[Math.min(pts.length-1,i+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,nx=-(v.z-u.z)/l*s,nz=(v.x-u.x)/l*s;
        const inner=half+sh-.1,wide=4+Math.sin(i*.37+s)*1.2+r(),bad=hit(p.x+nx*(inner+1.5),p.z+nz*(inner+1.5),road,0);
        if(!bad)rows.push([[inner,p.y+.13,1],[inner+1.6,p.y-.25,.95],[inner+wide,p.y-.52,0]].map(([d,y,a])=>[p.x+nx*d,y,p.z+nz*d,a]));
        if(bad||rows.length>50){ribbon(rows);rows=bad?[]:rows.slice(-1);}
      }ribbon(rows);}
    for(let i=20;i<pts.length-20;i+=4){since+=32;if(since<520)continue;const p=pts[i],q=pts[i+1];if(cities.some(c=>Math.hypot(c.x-p.x,c.z-p.z)<700))continue;since=0;
      const side=r()<.5?-1:1;let a=Math.atan2(q.z-p.z,q.x-p.x)+side*(.5+r()*.6),x=p.x-Math.sin(Math.atan2(q.z-p.z,q.x-p.x))*side*(half+2),z=p.z+Math.cos(Math.atan2(q.z-p.z,q.x-p.x))*side*(half+2);
      const line=[],rows=[],len=20+r()*20|0;
      for(let k=0;k<len;k++){a+=(r()-.5)*.25;x+=Math.cos(a)*5;z+=Math.sin(a)*5;if(k>2&&hit(x,z,null,4))break;line.push({x,z});}
      line.forEach((o,k)=>{const nx=-Math.sin(a),nz=Math.cos(a),u=line[Math.max(0,k-1)],v=line[Math.min(line.length-1,k+1)],l=Math.hypot(v.x-u.x,v.z-u.z)||1,X=-(v.z-u.z)/l||nx,Z=(v.x-u.x)/l||nz;
        rows.push([-2.4,-1,1,2.4].map((d,j)=>{const px=o.x+X*d,pz=o.z+Z*d;return[px,ground(px,pz)+.18,pz,(j==0||j==3||k==line.length-1)?0:.9];}));});
      ribbon(rows);if(line.length>1)tracks.push({half:2,pts:line});
    }
  }
  return {tracks,update(x,z){for(const m of meshes){const c=m.geometry.boundingSphere.center;m.visible=Math.hypot(c.x-x,c.z-z)<900;}}};
}

// ---- instanced dressing geometry ----
const card=(w,h,y=0)=>new THREE.PlaneGeometry(w,h).translate(0,y+h/2,0);
function bend(g,amount,H){const p=g.attributes.position,uv=[];for(let i=0;i<p.count;i++)uv.push(Math.max(0,p.getY(i)/H)*amount,0);g.setAttribute('uv1',new THREE.Float32BufferAttribute(uv,2));
  const n=g.attributes.normal;for(let i=0;i<n.count;i++)n.setXYZ(i,0,1,0);return g;}
const leafTex=(seed,colours)=>canvas(128,(g,n)=>{const r=seeded(seed);for(let i=0;i<150;i++){const a=r()*6.28,d=Math.sqrt(r())*n*.43;g.fillStyle=colours[r()*colours.length|0];g.beginPath();g.ellipse(n/2+Math.cos(a)*d,n/2+Math.sin(a)*d,7,3.5,r()*6.28,0,7);g.fill();}});
const cutout=map=>{map.colorSpace=THREE.SRGBColorSpace;return new THREE.MeshLambertMaterial({map,alphaTest:.45,side:THREE.DoubleSide});};
export function dressing(){
  const blades=canvas(128,(g,n)=>{const r=seeded(5);for(let i=0;i<46;i++){const x=n/2+(r()-.5)*n*.3,tip=x+(r()-.5)*n*.85,y=r()*n*.55;g.strokeStyle=['#c9b469','#a89a4e','#dcc98a','#7f8a3f'][r()*4|0];g.lineWidth=2.4;g.beginPath();g.moveTo(x,n);g.quadraticCurveTo(x,(n+y)/2,tip,y);g.stroke();}});
  const tuft=bend(mergeGeometries([0,1,2].map(i=>card(1.5,.9).rotateY(i*1.047))),.5,.9);
  const r=seeded(12),shrub=bend(mergeGeometries(Array.from({length:11},()=>card(1.1,1.1,-.55).rotateX((r()-.5)*1.2).rotateY(r()*6.28).translate((r()-.5)*1.3,.35+r()*.8,(r()-.5)*1.3))),.15,1.7);
  const rock=new THREE.IcosahedronGeometry(1,1),p=rock.attributes.position;
  for(let i=0;i<p.count;i++){const x=p.getX(i),y=p.getY(i),z=p.getZ(i),k=.7+.55*Math.abs(Math.sin(x*5.1+y*11.3+z*7.7)*43758.5%1);p.setXYZ(i,x*k,y*k*.65,z*k);}
  rock.computeVertexNormals();
  return {tuft:{geo:tuft,mat:cutout(blades)},shrub:{geo:shrub,mat:cutout(leafTex(8,['#4f6b2c','#6d8438','#3d5524','#8a8a42']))},
    rock:{geo:rock,mat:new THREE.MeshLambertMaterial({map:textures().soil,color:0x968a7c,flatShading:true})},
    shadow:{geo:new THREE.PlaneGeometry(2,2).rotateX(-Math.PI/2),mat:new THREE.MeshBasicMaterial({map:canvas(64,g=>{const c=g.createRadialGradient(32,32,4,32,32,32);c.addColorStop(0,'rgba(20,14,6,.55)');c.addColorStop(.65,'rgba(20,14,6,.32)');c.addColorStop(1,'rgba(20,14,6,0)');g.fillStyle=c;g.fillRect(0,0,64,64);}),transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2})}};
}

// flat-topped acacia, returned in the same shape as a loaded GLB
export function makeAcacia(variant){
  const r=seeded(101+variant),wood=[],leaves=[],top=variant?7.4:6.2,up=new THREE.Vector3(0,1,0);
  const limb=(a,b,r0,r1)=>{const d=b.clone().sub(a),g=new THREE.CylinderGeometry(r1,r0,d.length(),5,1,true).translate(0,d.length()/2,0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up,d.normalize())).translate(a.x,a.y,a.z);wood.push(g);};
  const fork=new THREE.Vector3((r()-.5)*.8,top*.42,(r()-.5)*.8);limb(new THREE.Vector3(),fork,.34,.24);
  for(let i=0;i<5;i++){const a=i*1.257+r(),d=1.8+r()*2.2,end=new THREE.Vector3(Math.cos(a)*d,top-.5+r()*.7,Math.sin(a)*d);limb(fork,end,.18,.07);
    for(let k=0;k<70;k++){const q=Math.sqrt(r())*2.4,b=r()*6.28;leaves.push(card(.95,.55,-.27).rotateX(-1.57+(r()-.5)*.8).rotateY(r()*6.28).translate(end.x+Math.cos(b)*q,end.y+(r()-.3)*.6,end.z+Math.sin(b)*q));}}
  const scene=new THREE.Group();
  for(const [list,mat,flex] of[[wood,new THREE.MeshLambertMaterial({color:0x5c4330}),.15],[leaves,cutout(leafTex(4,['#56702a','#6f8a34','#44601f','#8b9440'])),.5]]){
    const g=mergeGeometries(list);const uv=[];for(let i=0;i<g.attributes.position.count;i++)uv.push(g.attributes.position.getY(i)/top*flex,0);g.setAttribute('uv1',new THREE.Float32BufferAttribute(uv,2));
    scene.add(new THREE.Mesh(g,mat));}
  return {scene,animations:[]};
}
