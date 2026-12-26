import * as THREE from 'three';
import {buildRoads} from './roads/roads.js';
import {makeNatural,makeTerrain} from './terrain/terrain.js';
import {buildCities} from './cities/cities.js';
import {buildWater} from './water/water.js';
import {makeClimate} from './climate/climate.js';
import {buildVegetation,makeZones,makeDebug} from './vegetation/vegetation.js';
import {buildTowns} from './mutare/mutare.js';
import {makeTowns} from './towns/towns.js';
import {buildJunctions,sitesFor,roundPath} from './junctions/junctions.js';
import {planCrossings,buildCrossings,buildSpurs} from './crossings/crossings.js';
import {buildMetro,makeSigns} from './metro/metro.js';
import {buildRail} from './rail/rail.js';
import {buildSky,buildVerges} from './scenery/scenery.js';
import {buildRoadSurface} from './roads/roadSurface.js';
import {makeBus} from './vehicle/bus.js';
import {route,drawMap,describe} from './ui/ui.js';
const $=id=>document.getElementById(id), load=f=>fetch(`./data/${f}.json`).then(r=>r.json());
const [world,net]=await Promise.all([load('zimbabwe_cities'),load('zimbabwe_roads')]);
const water=await load('zimbabwe_water');
const mutare=await load('zimbabwe_mutare'),harare=await load('zimbabwe_harare'),bulawayo=await load('zimbabwe_bulawayo'),gweru=await load('zimbabwe_gweru'),falls=await load('zimbabwe_vicfalls');
const climate=makeClimate(await load('zimbabwe_vegetation'),await load('zimbabwe_rainfall'));
const vegCfg=await load('zimbabwe_vegetation_config'),zones=makeZones(await load('zimbabwe_vegetation'),await load('zimbabwe_rainfall'),vegCfg);
const natural=makeNatural(world),{roads,ground}=buildRoads(net,world.cities,natural);
const scene=new THREE.Scene();scene.background=new THREE.Color(0xc3d6e4);scene.fog=new THREE.Fog(0xc3d6e4,180,3400);const sky=buildSky(scene);
const cam=new THREE.PerspectiveCamera(65,1,1,9000),gl=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
document.body.prepend(gl.domElement);
const resize=()=>{gl.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};addEventListener('resize',resize);resize();
const sun=new THREE.DirectionalLight(0xfff0d8,2.2);sun.position.set(1,1.6,.8);scene.add(sun,new THREE.HemisphereLight(0xd4e6ff,0x8a6a45,1.5));
// suspension hook: severity 0..1
const onRoadBump=severity=>{joltV-=2+severity*4;navigator.vibrate?.(Math.round(severity*60));};
buildCities(scene,world.cities);
const rail=buildRail(scene,world.cities,ground,lines=>planCrossings(roads,lines,world.cities)),crossingFx=buildCrossings(scene,rail.crossings,ground),sites=sitesFor(roads,world.cities);
const surfaceFx=buildRoadSurface(scene,roads,world.cities);let jolt=0,joltV=0;
buildJunctions(scene,sites);const spurs=buildSpurs(scene,roads,world.cities,ground);
buildWater(scene,water,ground);
const stream=makeTerrain(scene,natural,ground,world.meta.vertical_scale,(x,z)=>zones.colour(x,z)),metro=buildMetro(scene,{mutare,harare,bulawayo,gweru,vicfalls:falls},roads,world.cities,ground),towns=buildTowns(scene,[mutare,harare,bulawayo,gweru,falls,...makeTowns(world.cities,roads)],ground,[...roads,...metro.ways,...rail.lines,...spurs,...sites.filter(q=>q.round).map(q=>({half:q.R+6,pts:[q.c]}))]),verges=buildVerges(scene,roads,[...metro.ways,...rail.lines,...spurs,...towns.obstacles],world.cities,water,ground),plant=buildVegetation(scene,gl,vegCfg,zones,ground,[...roads,...metro.ways,...rail.lines,...spurs,...towns.obstacles,...verges.tracks],water,world.cities),debug=makeDebug(zones,gl),bus=makeBus(scene),keys={};
let sel;
// send Lupane <-> Gweru routes over the flyover
const takeFlyover=(s,path)=>{const f=metro.fly;if(!f||!f.legs.every(id=>s.legs.some(l=>(l.r.from==id&&l.r.to=='bulawayo')||(l.r.to==id&&l.r.from=='bulawayo'))))return path;
  const near=p=>Math.hypot(p.x-f.centre.x,p.z-f.centre.z)<f.reach;const i=path.findIndex(near);if(i<0)return path;let j=i;while(j+1<path.length&&near(path[j+1]))j++;
  const first=f.pts[0],last=f.pts[f.pts.length-1],p=path[i],deck=p.distanceTo(first)<p.distanceTo(last)?f.pts:[...f.pts].reverse();
  return [...path.slice(0,i),...deck,...path.slice(j+1)];};
const select=()=>{sel=route(roads,$('from').value,$('to').value);sel.path=takeFlyover(sel,roundPath(sel.path,sites));bus.auto=null;describe(sel,world.meta);drawMap($('map'),roads,world.cities,sel,null,water.water);};
for(const id of['from','to']){for(const c of [...world.cities].sort((a,b)=>a.name.localeCompare(b.name)))$(id).add(new Option(c.name,c.id));$(id).onchange=select;}
$('from').value='harare';$('to').value='mutare';select();
const start=()=>{if(!sel.path.length)return;bus.place(sel.path[0],sel.path[3]);$('menu').className='panel off';};
bus.place(sel.path[0],sel.path[3]);
$('go').onclick=start;$('routes').onclick=()=>$('menu').classList.toggle('off');
$('auto').onclick=()=>{if(bus.auto)bus.auto=null;else if(sel.path.length){start();bus.auto={path:sel.path,i:1};}};
const key=(e,v)=>keys[e.key.replace('Arrow','').toLowerCase().replace(/^up$/,'w').replace(/^down$/,'s').replace(/^left$/,'a').replace(/^right$/,'d')]=v;
addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));
for(const b of document.querySelectorAll('#pad button')){b.onpointerdown=()=>keys[b.dataset.k]=true;b.onpointerup=b.onpointerleave=b.onpointercancel=()=>keys[b.dataset.k]=false;}
const deckCells=new Map();for(const q of rail.crossings.decks){const k=Math.floor(q.x/10)+','+Math.floor(q.z/10);(deckCells.get(k)||deckCells.set(k,[]).get(k)).push(q);}
const deck=(x,z,y,h)=>{const I=Math.floor(x/10),J=Math.floor(z/10);let best=16;for(let u=I-1;u<=I+1;u++)for(let v=J-1;v<=J+1;v++){const c=deckCells.get(u+','+v);if(c)for(const q of c){const d=(q.x-x)**2+(q.z-z)**2;if(d<best&&q.y<y+1.6){best=d;h=Math.max(h,q.y-.6);}}}return h;};
const clock=new THREE.Clock(),railMap=rail.lines.map(l=>({points:l.pts.map(p=>[p.x,p.z]),color:'#ff8c42'})),
signs=makeSigns([...roads,...metro.ways,...towns.obstacles.filter(o=>o.name),...rail.lines,...water.water.filter(w=>w.type!='falls').map(w=>({water:true,half:w.width/2,
  name:w.type=='river'&&!/Gorge/.test(w.name)?w.name+' River':w.name,pts:new THREE.CatmullRomCurve3(w.points.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal').getSpacedPoints(Math.ceil(w.points.length*60))}))],world.cities);
const setQuality=n=>{$('quality').value=n;plant.setQuality(n);gl.setPixelRatio(Math.min(devicePixelRatio,vegCfg.quality[n].pixelRatio));resize();};
setQuality(vegCfg.defaultQuality);$('quality').onchange=()=>setQuality($('quality').value);
$('zones').onclick=()=>debug.toggle();addEventListener('keydown',e=>e.key=='v'&&debug.toggle());
const q=new URLSearchParams(location.search);
if(q.has('quality'))setQuality(q.get('quality'));
if(q.has('at')){const[x,z]=q.get('at').split(',').map(Number);let best,d=1e9,n;for(const r of roads)r.pts.forEach((p,i)=>{const e=Math.hypot(p.x-x,p.z-z);if(e<d){d=e;best=p;n=r.pts[i+3]||r.pts[i-3];}});bus.place(best,n);$('menu').className='panel off';window.__veg={plant,gl};}
if(q.has('zones'))debug.toggle();
gl.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.05),p=bus.mesh.position;
  bus.update(dt,keys,(x,z)=>deck(x,z,p.y-.75,metro.surface(x,z,p.y-.75)));rail.update(dt);crossingFx(dt,rail.trains);surfaceFx.bump(p,bus.v,onRoadBump);joltV+=(-jolt*180-joltV*14)*dt;jolt+=joltV*dt;p.y+=jolt;if(plant.collide(p))bus.v*=.5;signs(p.x,p.z);stream(p.x,p.z);plant.update(p.x,p.z,dt);verges.update(p.x,p.z);debug.update(p.x,p.z);towns.update(p.x,p.z);
  cam.position.set(p.x-Math.sin(bus.h)*18,p.y+8,p.z-Math.cos(bus.h)*18);cam.lookAt(p.x,p.y+3,p.z);
  $('speed').textContent=Math.round(Math.abs(bus.v)*3.6)+' km/h';
  drawMap($('gps'),roads,world.cities,sel,p,water.water.concat(railMap));sky(cam);gl.render(scene,cam);
});
