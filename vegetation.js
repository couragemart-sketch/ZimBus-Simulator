import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptSimplifier} from 'meshoptimizer';
import {dressing,makeAcacia} from '../scenery/scenery.js';

const hash=(a,b,k)=>{let h=Math.imul(a|0,374761393)^Math.imul(b|0,668265263)^Math.imul(k|0,1274126177);h=Math.imul(h^h>>>13,1103515245);return ((h^h>>>16)>>>0)/4294967296;};
const noise=(x,z,k)=>{const i=Math.floor(x),j=Math.floor(z),u=x-i,v=z-j,s=u*u*(3-2*u),t=v*v*(3-2*v);
  return (hash(i,j,k)*(1-s)+hash(i+1,j,k)*s)*(1-t)+(hash(i,j+1,k)*(1-s)+hash(i+1,j+1,k)*s)*t;};
const pick=(o,r)=>{let t=0;for(const k in o)t+=o[k];r*=t;for(const k in o){r-=o[k];if(r<=0)return k;}return Object.keys(o)[0];};

// Zone weights: a smooth band of blendKm across each map boundary, with noise-warped edges.
export function makeZones(veg,rain,cfg){
  const names=veg.classes,Z=names.map(n=>cfg.zones[n]),cols=Z.map(z=>new THREE.Color(z.colour));
  const amp=cfg.noiseKm*cfg.unitsPerKm,S=cfg.noiseScale,band=cfg.blendKm*cfg.unitsPerKm,w=new Float64Array(names.length);
  const cell=(g,i,j)=>{const r=g.rows[Math.max(0,Math.min(g.rows.length-1,j))];return +r[Math.max(0,Math.min(r.length-1,i))];};
  const ramp=(t,b)=>THREE.MathUtils.smoothstep(t,.5-b/2,.5+b/2);
  function weights(x,z){
    const wx=x+(noise(x/S,z/S,11)-.5)*2*amp+(noise(x/S*4,z/S*4,12)-.5)*amp*.6,
          wz=z+(noise(x/S,z/S,13)-.5)*2*amp+(noise(x/S*4,z/S*4,14)-.5)*amp*.6;
    const fx=(wx-veg.x0)/veg.dx,fz=(wz-veg.z0)/veg.dz,i=Math.floor(fx),j=Math.floor(fz),
          s=ramp(fx-i,Math.min(1,band/veg.dx)),t=ramp(fz-j,Math.min(1,band/veg.dz));
    w.fill(0);w[cell(veg,i,j)]+=(1-s)*(1-t);w[cell(veg,i+1,j)]+=s*(1-t);w[cell(veg,i,j+1)]+=(1-s)*t;w[cell(veg,i+1,j+1)]+=s*t;
    return w;
  }
  const mm=(i,j)=>rain.annual_mm_by_class[cell(rain,i,j)];
  function rainAt(x,z){const fx=(x-rain.x0)/rain.dx,fz=(z-rain.z0)/rain.dz,i=Math.floor(fx),j=Math.floor(fz),s=fx-i,t=fz-j;
    return (mm(i,j)*(1-s)+mm(i+1,j)*s)*(1-t)+(mm(i,j+1)*(1-s)+mm(i+1,j+1)*s)*t;}
  function density(mmv){const c=cfg.rainDensity;if(mmv<=c[0][0])return c[0][1];
    for(let i=1;i<c.length;i++)if(mmv<=c[i][0])return c[i-1][1]+(mmv-c[i-1][0])/(c[i][0]-c[i-1][0])*(c[i][1]-c[i-1][1]);return c[c.length-1][1];}
  const out=new THREE.Color();
  function colour(x,z){const a=weights(x,z);out.setRGB(0,0,0);for(let k=0;k<a.length;k++)if(a[k]){out.r+=cols[k].r*a[k];out.g+=cols[k].g*a[k];out.b+=cols[k].b*a[k];}
    return out.multiplyScalar(.92+noise(x/45,z/45,15)*.16);}
  return {names,Z,cols,weights,rainAt,density,colour};
}

// ---- LOD generation: thin out leaf cards / blades, simplify wood ----
function decimate(geo,budget){
  const idx=geo.index.array,pos=geo.attributes.position,n=pos.count,tris=idx.length/3;
  if(tris<=budget)return geo;
  const root=Int32Array.from({length:n},(_,i)=>i),find=i=>{while(root[i]!==i)i=root[i]=root[root[i]];return i;};
  for(let i=0;i<idx.length;i+=3){root[find(idx[i+1])]=find(idx[i]);root[find(idx[i+2])]=find(idx[i]);}
  const parts=new Map();for(let i=0;i<idx.length;i+=3){const r=find(idx[i]);(parts.get(r)||parts.set(r,[]).get(r)).push(idx[i],idx[i+1],idx[i+2]);}
  const ratio=budget/tris,out=[],P=new Float32Array(n*3),grow=Math.min(2.8,Math.sqrt(1/ratio));let k=0;
  for(let i=0;i<n;i++)P.set([pos.getX(i),pos.getY(i),pos.getZ(i)],i*3);const orig=P.slice();
  for(const p of parts.values()){
    if(p.length>600){const t=Math.max(36,Math.floor(p.length*ratio/3)*3);
      out.push(...MeshoptSimplifier.simplify(Uint32Array.from(p),orig,3,Math.min(t,p.length),.3)[0]);}
    else if(hash(k++,p.length,5)<ratio){out.push(...p);
      let x=0,y=0,z=0;for(const v of p){x+=pos.getX(v);y+=pos.getY(v);z+=pos.getZ(v);}x/=p.length;y/=p.length;z/=p.length;
      for(const v of new Set(p)){P[v*3]=x+(pos.getX(v)-x)*grow;P[v*3+1]=y+(pos.getY(v)-y)*grow;P[v*3+2]=z+(pos.getZ(v)-z)*grow;}}
  }
  const used=new Map(),ni=out.map(v=>{if(!used.has(v))used.set(v,used.size);return used.get(v);}),g=new THREE.BufferGeometry();
  for(const [name,a] of Object.entries(geo.attributes)){const s=a.itemSize,arr=new Float32Array(used.size*s),get=['getX','getY','getZ','getW'];
    for(const [v,i] of used)for(let c=0;c<s;c++)arr[i*s+c]=name=='position'?P[v*3+c]:a[get[c]](v);g.setAttribute(name,new THREE.BufferAttribute(arr,s));}
  g.setIndex(ni);return g;
}

// ---- wind shader (UV2: x = bend weight, y = flutter weight) ----
const wind={uTime:{value:0},uDir:{value:new THREE.Vector2(1,0)},uStrength:{value:1}};
function windy(mat){
  mat.onBeforeCompile=s=>{Object.assign(s.uniforms,wind);
    s.vertexShader='attribute vec2 uv1;uniform float uTime;uniform vec2 uDir;uniform float uStrength;\n'+s.vertexShader.replace('#include <project_vertex>',`
      vec4 wp=instanceMatrix*vec4(transformed,1.0);
      float ph=dot(instanceMatrix[3].xz,vec2(0.071,0.113));
      float a=uTime*1.5708+ph;
      wp.xz+=uDir*uStrength*uv1.x*(0.22+0.18*sin(a)+0.07*sin(2.0*a+1.3));
      wp.xyz+=uStrength*uv1.y*0.045*vec3(sin(uTime*7.85+wp.x*3.1+wp.y*2.0),sin(uTime*9.42+wp.z*2.7)*0.6,cos(uTime*7.85+wp.z*3.3));
      vec4 mvPosition=modelViewMatrix*wp;gl_Position=projectionMatrix*mvPosition;`);};
  mat.customProgramCacheKey=()=>'veg-wind';return mat;
}
const lambert=m=>windy(new THREE.MeshLambertMaterial({map:m.map,color:m.color,alphaTest:m.alphaTest,side:THREE.DoubleSide}));

// ---- billboard impostor baked from the real model ----
function bake(gl,model){
  const box=new THREE.Box3().setFromObject(model),h=box.max.y,r=Math.max(-box.min.x,box.max.x,-box.min.z,box.max.z);
  const rt=new THREE.WebGLRenderTarget(256,256);rt.texture.colorSpace=THREE.SRGBColorSpace;
  const sc=new THREE.Scene(),cam=new THREE.OrthographicCamera(-r,r,h,0,.1,4*r+10);cam.position.set(0,0,2*r+5);
  const sun=new THREE.DirectionalLight(0xfff0d8,2.2);sun.position.set(1,1.6,.8);sc.add(sun,new THREE.HemisphereLight(0xd4e6ff,0x8a6a45,1.5),model);
  const old=gl.getClearColor(new THREE.Color()),oa=gl.getClearAlpha();gl.setClearColor(0x33441f,0);gl.setRenderTarget(rt);gl.clear();gl.render(sc,cam);gl.setRenderTarget(null);gl.setClearColor(old,oa);sc.remove(model);
  const mat=new THREE.MeshBasicMaterial({map:rt.texture,alphaTest:.35});
  mat.onBeforeCompile=s=>{s.vertexShader=s.vertexShader.replace('#include <project_vertex>',`
    vec3 c=instanceMatrix[3].xyz;float k=length(instanceMatrix[0].xyz);
    vec3 right=normalize(cross(vec3(0.0,1.0,0.0),cameraPosition-c));float ky=length(instanceMatrix[1].xyz);
    vec4 mvPosition=viewMatrix*vec4(c+right*transformed.x*k+vec3(0.0,transformed.y*ky,0.0),1.0);gl_Position=projectionMatrix*mvPosition;`);};
  return {geo:new THREE.PlaneGeometry(2*r,h).translate(0,h/2,0),mat};
}

const GRASS=['thatching_grass','spear_grass'],CROPS=['maize','wheat'];
export function buildVegetation(scene,gl,cfg,zones,ground,roads,water,cities){
  wind.uDir.value.set(...cfg.wind.dir).normalize();wind.uStrength.value=cfg.wind.strength;
  // exclusion hash: roads, rail, streets, buildings, water
  const C=24,busy=new Map();
  const mark=(x,z,r,road)=>{const q={x,z,r,road},m=r+10;for(let i=Math.floor((x-m)/C);i<=Math.floor((x+m)/C);i++)for(let j=Math.floor((z-m)/C);j<=Math.floor((z+m)/C);j++){const k=i+','+j;(busy.get(k)||busy.set(k,[]).get(k)).push(q);}};
  for(const r of roads)for(const p of r.pts)mark(p.x,p.z,r.half,true);
  for(const w of water.water)for(let i=1;i<w.points.length;i++){const[a,b]=w.points[i-1],[c,d]=w.points[i],n=Math.ceil(Math.hypot(c-a,d-b)/10);
    for(let k=0;k<=n;k++)mark(a+(c-a)*k/n,b+(d-b)*k/n,w.width/2+4,false);}
  const free=(x,z,m)=>{for(const q of busy.get(Math.floor(x/C)+','+Math.floor(z/C))||[])if((q.x-x)**2+(q.z-z)**2<(q.r+m)**2)return false;return true;};
  const roadNear=(x,z,m)=>(busy.get(Math.floor(x/C)+','+Math.floor(z/C))||[]).some(q=>q.road&&(q.x-x)**2+(q.z-z)**2<(q.r+m)**2);
  const slopeOk=(x,z)=>Math.hypot(ground(x+4,z)-ground(x-4,z),ground(x,z+4)-ground(x,z-4))/8<cfg.clear.maxSlope;
  const townDist=(x,z)=>{let d=1e9;for(const c of cities){const e=Math.hypot(c.x-x,c.z-z);if(e<d)d=e;}return d;};
  const item=(sp,i,j,x,z,s)=>({sp,v:hash(i,j,21)<.5?0:1,x,z,y:ground(x,z),s:s*(.85+.3*hash(i,j,22)),a:hash(i,j,23)*6.283,h:.82+.4*hash(i,j,24),w:.85+.32*hash(i,j,25),lean:(hash(i,j,26)-.5)*.14,tint:hash(i,j,27)});

  function treeAt(i,j,out){
    const S=cfg.spacing.tree,x=(i+.25+.5*hash(i,j,cfg.seed))*S,z=(j+.25+.5*hash(i,j,cfg.seed+1))*S,r=hash(i,j,cfg.seed+2);
    if(!free(x,z,cfg.clear.road))return;
    const w=zones.weights(x,z),k=+pick({...w},hash(i,j,cfg.seed+3)),Z=zones.Z[k],T=cfg.town,d=townDist(x,z);
    if(d<T.radius||(d<T.roadsideRadius&&roadNear(x,z,cfg.clear.road+7))){
      if(r<T.density&&slopeOk(x,z))out.push(item(hash(i,j,32)<T.native?pick(Z.species,hash(i,j,33)):T.species[hash(Math.floor(x/90),Math.floor(z/90),31)<.6?0:1],i,j,x,z,1));return;}
    // scattered roadside specimens, with a few flowering accents
    if(roadNear(x,z,cfg.roadside.band)&&hash(i,j,34)<cfg.roadside.density){if(slopeOk(x,z))out.push(item(hash(i,j,35)<cfg.roadside.accent?T.species[hash(i,j,36)<.5?0:1]:pick(Z.species,hash(i,j,37)),i,j,x,z,1.1*Z.height));return;}
    const mm=zones.rainAt(x,z),P=cfg.plantation,bx=Math.floor(x/P.block),bz=Math.floor(z/P.block);
    if(P.zones.includes(zones.names[k])&&mm>=P.minRain&&hash(bx,bz,41)<P.share){
      if(x-bx*P.block>6&&z-bz*P.block>6&&slopeOk(x,z)){const px=(i+.5)*S,pz=(j+.5)*S;if(free(px,pz,cfg.clear.road))out.push(item(P.species[hash(bx,bz,42)<.6?0:1],i,j,px,pz,1));}return;}
    const clump=noise(x/55,z/55,51),dens=Z.trees*zones.density(mm)*(k==0?(clump<.15?.3:1.1):THREE.MathUtils.smoothstep(clump,.2,.75)*1.7*(.35+1.3*noise(x/240,z/240,53)));
    if(r>dens||!slopeOk(x,z))return;
    const sp=pick(Z.species,hash(i,j,cfg.seed+4));out.push(item(sp,i,j,x,z,sp=='baobab'?1:Z.height));
    // forest undergrowth: a small second-layer tree
    if(k==0&&hash(i,j,52)<.6){const ux=x+S*.45,uz=z+S*.35;if(free(ux,uz,cfg.clear.road))out.push(item(sp,i+7919,j,ux,uz,.4));}
  }
  function grassAt(i,j,out){
    const S=cfg.spacing.grass,x=(i+.2+.6*hash(i,j,61))*S,z=(j+.2+.6*hash(i,j,62))*S;
    if(!free(x,z,cfg.clear.grassRoad))return;
    const w=zones.weights(x,z),k=+pick({...w},hash(i,j,63)),Z=zones.Z[k];
    if(Z.crops&&townDist(x,z)>cfg.town.radius)return;
    if(hash(i,j,64)>Z.grass*zones.density(zones.rainAt(x,z))*noise(x/18,z/18,65)*1.6)return;
    out.push(item(pick(Z.grasses,hash(i,j,66)),i,j,x,z,Z.height));
  }
  function cropAt(i,j,out){
    const x=i*cfg.spacing.cropRow,z=j*cfg.spacing.cropPlant,bx=Math.floor(x/96),bz=Math.floor(z/96);
    if(x-bx*96<4||z-bz*96<4)return;
    const w=zones.weights(bx*96+48,bz*96+48),Z=zones.Z[+pick({...w},hash(bx,bz,71))];
    if(!Z.crops||hash(bx,bz,72)<.2||townDist(x,z)<cfg.town.radius||!free(x,z,cfg.clear.road)||!slopeOk(x,z))return;
    const o=item(pick(Z.crops,hash(bx,bz,73)),i,j,x,z,1);o.a=(hash(i,j,23)-.5)*.5;out.push(o);
  }
  const layer=(size,dx,dz,fn)=>({size,cache:new Map(),
    near(x,z,R,budget){const list=[],I=Math.floor(x/size),J=Math.floor(z/size),N=Math.ceil(R/size);let made=0,missing=false;
      for(let a=I-N;a<=I+N;a++)for(let b=J-N;b<=J+N;b++){
        if(Math.hypot((a+.5)*size-x,(b+.5)*size-z)>R+size*.7)continue;const k=a+','+b;let c=this.cache.get(k);
        if(!c){if(made>=budget){missing=true;continue;}made++;c=[];
          for(let i=Math.ceil(a*size/dx);i*dx<(a+1)*size;i++)for(let j=Math.ceil(b*size/dz);j*dz<(b+1)*size;j++)fn(i,j,c);this.cache.set(k,c);}
        list.push(c);}
      for(const k of this.cache.keys()){const[a,b]=k.split(',');if(Math.abs(a-I)>N+2||Math.abs(b-J)>N+2)this.cache.delete(k);}
      return {list,missing};}});
  function tuftAt(i,j,out){
    const S=cfg.spacing.tuft,x=(i+hash(i,j,91))*S,z=(j+hash(i,j,92))*S;if(!free(x,z,3))return;
    const w=zones.weights(x,z),Z=zones.Z[+pick({...w},hash(i,j,93))];if(hash(i,j,94)>Z.grass*1.5*noise(x/13,z/13,95)*(Z.crops?0:1.4))return;
    const o=item('tuft',i,j,x,z,.8+.6*noise(x/29,z/29,96));o.lean=0;out.push(o);}
  function rockAt(i,j,out){
    const S=cfg.spacing.rock,x=(i+hash(i,j,101))*S,z=(j+hash(i,j,102))*S,outcrop=noise(x/70,z/70,103)>.74,verge=roadNear(x,z,13);
    if(hash(i,j,104)>(outcrop?.5:verge?.16:.025)||!free(x,z,4))return;
    const big=hash(i,j,105)**3,s=outcrop?.4+big*2.4:.25+big*.8,o=item('rock',i,j,x,z,s);o.y-=s*.2;o.lean*=3;out.push(o);
    if(outcrop)for(let k=1;k<4;k++){const px=x+(hash(i,j,105+k)-.5)*s*4,pz=z+(hash(i,j,110+k)-.5)*s*4,q=s*.4;if(free(px,pz,3)){const n=item('rock',i+k*977,j,px,pz,q);n.y-=q*.2;out.push(n);}}}
  function shrubAt(i,j,out){
    const S=cfg.spacing.shrub,x=(i+hash(i,j,121))*S,z=(j+hash(i,j,122))*S;if(!free(x,z,4.5))return;
    const w=zones.weights(x,z),Z=zones.Z[+pick({...w},hash(i,j,123))];if(Z.crops||hash(i,j,124)>Z.shrubs*noise(x/34,z/34,125)*1.8)return;
    out.push(item('shrub',i,j,x,z,.7+.6*hash(i,j,126)));}
  const dress=[[layer(32,cfg.spacing.tuft,cfg.spacing.tuft,tuftAt),'tuft','maxTuft',1],[layer(48,cfg.spacing.rock,cfg.spacing.rock,rockAt),'rock','maxRock',2.6],[layer(48,cfg.spacing.shrub,cfg.spacing.shrub,shrubAt),'shrub','maxShrub',2]];
  const trees=layer(96,cfg.spacing.tree,cfg.spacing.tree,treeAt),grass=layer(32,cfg.spacing.grass,cfg.spacing.grass,grassAt),
        crops=layer(32,cfg.spacing.cropRow,cfg.spacing.cropPlant,cropAt);

  // ---- models ----
  const models={},group=new THREE.Group();scene.add(group);
  let Q=cfg.quality[cfg.defaultQuality],ready=false,dirty=true,cx=1e9,cz=1e9,solid=new Map(),heroes=[],mixers=[],missing=false;
  const inst=(geo,mat,max)=>{const m=new THREE.InstancedMesh(geo,mat,max);m.frustumCulled=false;m.count=0;m.visible=false;group.add(m);return m;};
  const extra={};
  async function init(){
    const D=dressing();
    for(const [k,max] of[['tuft','maxTuft'],['rock','maxRock'],['shrub','maxShrub'],['shadow','maxShadow']]){
      let mat=D[k].mat;
      if(k=='tuft'||k=='shrub'){windy(mat);const wind_=mat.onBeforeCompile;mat.onBeforeCompile=s=>{wind_(s);s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_begin>','#include <normal_fragment_begin>\nnormal=normalize(vNormal);');};mat.customProgramCacheKey=()=>'veg-tuft';}extra[k]=inst(D[k].geo,mat,cfg.quality.high[max]);}
    await MeshoptSimplifier.ready;
    const loader=new GLTFLoader();
    for(const sp of cfg.species){models[sp]=[];for(const v of['A','B']){
      const g=sp=='acacia'?makeAcacia(v=='A'?0:1):await loader.loadAsync(`./assets/vegetation/${sp}_${v}.glb`),low=GRASS.includes(sp)||CROPS.includes(sp),parts=[];
      g.scene.updateMatrixWorld(true);
      g.scene.traverse(o=>{if(o.isMesh){const geo=o.geometry.clone();geo.morphAttributes={};geo.applyMatrix4(o.matrixWorld);parts.push({geo,mat:o.material});}});
      const total=parts.reduce((s,p)=>s+p.geo.index.count/3,0),at=t=>parts.map(p=>({geo:decimate(p.geo,Math.max(12,t*p.geo.index.count/3/total)),mat:lambert(p.mat)}));
      const box=new THREE.Box3().setFromObject(g.scene),m={g,sp,height:box.max.y,crown:Math.max(box.max.x-box.min.x,box.max.z-box.min.z)/2};
      if(low)m.near=at(CROPS.includes(sp)?260:420).map(p=>inst(p.geo,p.mat,Math.ceil(cfg.quality.high[CROPS.includes(sp)?'maxCrop':'maxGrass']*.75)));
      else{m.lod0=at(total).map(p=>inst(p.geo,p.mat,cfg.quality.high.max0));
        m.lod1=at(3200).map(p=>inst(p.geo,p.mat,cfg.quality.high.max1));
        const imp=bake(gl,g.scene);m.far=[inst(imp.geo,imp.mat,cfg.quality.high.maxFar)];}
      models[sp].push(m);
    }}
    ready=true;
  }
  const o=new THREE.Object3D(),col=new THREE.Color();o.rotation.order='YXZ';
  const put=(meshes,t,max)=>{if(meshes[0].count>=Math.min(max,meshes[0].instanceMatrix.count))return false;
    o.position.set(t.x,t.y,t.z);o.rotation.set(t.lean,t.a,t.lean*.6);o.scale.set(t.s*t.w,t.s*t.h,t.s*t.w);o.updateMatrix();
    const k=.82+.3*t.tint;col.setRGB(k*(1.08-.16*((t.tint*7)%1)),k,k*.92);
    for(const m of meshes){m.setColorAt(m.count,col);m.setMatrixAt(m.count++,o.matrix);}return true;};
  const shade=(t,r)=>{const m=extra.shadow;if(m.count>=Q.maxShadow)return;o.position.set(t.x,t.y+.12,t.z);o.rotation.set(0,0,0);o.scale.set(r,1,r);o.updateMatrix();m.setMatrixAt(m.count++,o.matrix);};
  function fill(x,z){
    for(const m of group.children)m.count=0;
    for(const h of heroes)group.parent.remove(h);heroes=[];mixers=[];solid=new Map();
    const T=trees.near(x,z,Q.far,ready?8:0),G=grass.near(x,z,Q.ground,10),P=crops.near(x,z,Q.ground,10);missing=T.missing||G.missing||P.missing;
    const all=T.list.flat().map(t=>[t,Math.hypot(t.x-x,t.z-z)]).filter(q=>q[1]<Q.far).sort((a,b)=>a[1]-b[1]);
    let n0=0,n1=0,nf=0,nh=0;
    for(const [t,d] of all){
      const m=models[t.sp][t.v];if(d<Q.lod1*1.4)shade(t,m.crown*t.s*t.w*.9);
      if(roadNear(t.x,t.z,12)){const k=Math.floor(t.x/8)+','+Math.floor(t.z/8);(solid.get(k)||solid.set(k,[]).get(k)).push({x:t.x,z:t.z,r:(cfg.trunkRadius[t.sp]??cfg.trunkRadius.default)*t.s});}
      if(d<Q.lod0&&nh<Q.hero){ // nearby heroes play the authored "Wind" clip
        const h=m.g.scene.clone(true);h.position.set(t.x,t.y,t.z);h.rotation.y=t.a;h.scale.setScalar(t.s);scene.add(h);heroes.push(h);
        const clip=THREE.AnimationClip.findByName(m.g.animations,'Wind');if(clip){const mx=new THREE.AnimationMixer(h),a=mx.clipAction(clip);a.setEffectiveWeight(cfg.wind.strength).play();a.time=hash(t.x|0,t.z|0,81)*4;mixers.push(mx);}nh++;continue;}
      if(d<Q.lod0&&n0<Q.max0&&put(m.lod0,t,Q.max0)){n0++;continue;}
      if(d<Q.lod1&&n1<Q.max1&&put(m.lod1,t,Q.max1)){n1++;continue;}
      if(nf<Q.maxFar&&put(m.far,t,Q.maxFar))nf++;
    }
    for(const [L,max] of[[G,Q.maxGrass],[P,Q.maxCrop]]){let n=0;
      for(const t of L.list.flat().map(t=>[t,Math.hypot(t.x-x,t.z-z)]).filter(q=>q[1]<Q.ground).sort((a,b)=>a[1]-b[1])){if(n>=max)break;if(put(models[t[0].sp][t[0].v].near,t[0],max))n++;}}
    for(const [L,k,max,reach] of dress){const R=Q.ground*reach,D=L.near(x,z,R,12);missing||=D.missing;
      for(const q of D.list.flat().map(t=>[t,Math.hypot(t.x-x,t.z-z)]).filter(q=>q[1]<R).sort((a,b)=>a[1]-b[1]))if(!put([extra[k]],q[0],Q[max]))break;}
    for(const m of group.children){m.visible=m.count>0;m.instanceMatrix.needsUpdate=true;if(m.instanceColor)m.instanceColor.needsUpdate=true;}
  }
  init().catch(e=>console.error('Vegetation failed to load',e));
  return {
    get ready(){return ready&&!missing;},
    show(v){group.visible=v;for(const h of heroes)h.visible=v;},
    setQuality(name){Q=cfg.quality[name]||Q;dirty=true;},
    update(x,z,dt){wind.uTime.value+=dt;for(const m of mixers)m.update(dt);
      if(!ready)return;if(!dirty&&!missing&&Math.hypot(x-cx,z-cz)<10)return;cx=x;cz=z;dirty=false;fill(x,z);},
    // simple trunk colliders, only for trees near roads
    collide(p){const I=Math.floor(p.x/8),J=Math.floor(p.z/8);let hit=false;
      for(let i=I-1;i<=I+1;i++)for(let j=J-1;j<=J+1;j++)for(const t of solid.get(i+','+j)||[]){const dx=p.x-t.x,dz=p.z-t.z,d=Math.hypot(dx,dz),m=t.r+1.4;
        if(d<m&&d>0){p.x=t.x+dx/d*m;p.z=t.z+dz/d*m;hit=true;}}
      return hit;}
  };
}

// ---- debug overlay: zone map around the bus + renderer stats ----
export function makeDebug(zones,gl){
  const el=document.createElement('canvas');el.width=320;el.height=470;el.style.cssText='position:fixed;left:8px;top:8px;width:240px;background:#000b;display:none;z-index:9';document.body.append(el);
  const g=el.getContext('2d'),map=document.createElement('canvas');map.width=map.height=80;let last=0,frames=0,fps=0,mx=1e9,mz=1e9;
  return {toggle(){el.style.display=el.style.display=='none'?'block':'none';},
    update(x,z){frames++;const t=performance.now();if(t-last<500)return;fps=frames*1000/(t-last);frames=0;last=t;if(el.style.display=='none')return;
      if(Math.hypot(x-mx,z-mz)>60){mx=x;mz=z;const m=map.getContext('2d');for(let i=0;i<80;i++)for(let j=0;j<80;j++){m.fillStyle='#'+zones.colour(x+(i-40)*20,z+(j-40)*20).getHexString();m.fillRect(i,j,1,1);}}
      g.clearRect(0,0,320,470);g.imageSmoothingEnabled=false;g.drawImage(map,0,0,320,320);g.fillStyle='#f33';g.fillRect(156,156,8,8);g.font='13px monospace';
      zones.names.forEach((n,i)=>{g.fillStyle='#'+zones.cols[i].getHexString();g.fillRect(6+(i%2)*160,326+(i>>1)*16,10,10);g.fillStyle='#fff';g.fillText(n.replace('_commercial','_comm'),20+(i%2)*160,336+(i>>1)*16);});
      const I=gl.info,h=performance.memory;
      [`FPS ${fps.toFixed(0)}  calls ${I.render.calls}`,`triangles ${(I.render.triangles/1e6).toFixed(2)} M`,`geometries ${I.memory.geometries} textures ${I.memory.textures}`,`JS heap ${h?(h.usedJSHeapSize/1e6).toFixed(0)+' MB':'n/a'}`,`rain ${zones.rainAt(x,z).toFixed(0)} mm  x ${x.toFixed(0)} z ${z.toFixed(0)}`].forEach((s,i)=>g.fillText(s,6,398+i*16));}};
}
