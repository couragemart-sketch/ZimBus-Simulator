import * as THREE from 'three';
import {buildRoads} from './roads/roads.js';
import {makeNatural,makeTerrain} from './terrain/terrain.js';
import {buildCities} from './cities/cities.js';
import {buildWater} from './water/water.js';
import {makeClimate} from './climate/climate.js';
import {buildVegetation,groundColour} from './vegetation/vegetation.js';
import {buildTowns} from './mutare/mutare.js';
import {makeTowns} from './towns/towns.js';
import {buildJunctions} from './junctions/junctions.js';
import {buildMetro,makeSigns} from './metro/metro.js';
import {buildRail} from './rail/rail.js';
import {buildRoadSurface} from './roads/roadSurface.js';
import {makeBus} from './vehicle/bus.js';
import {route,drawMap,describe} from './ui/ui.js';
const $=id=>document.getElementById(id), load=f=>fetch(`./data/${f}.json`).then(r=>r.json());
const [world,net]=await Promise.all([load('zimbabwe_cities'),load('zimbabwe_roads')]);
const water=await load('zimbabwe_water');
const mutare=await load('zimbabwe_mutare'),harare=await load('zimbabwe_harare'),bulawayo=await load('zimbabwe_bulawayo'),gweru=await load('zimbabwe_gweru'),falls=await load('zimbabwe_vicfalls');
const climate=makeClimate(await load('zimbabwe_vegetation'),await load('zimbabwe_rainfall'));
const natural=makeNatural(world),{roads,ground}=buildRoads(net,world.cities,natural);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9cc3de);scene.fog=new THREE.Fog(0x9cc3de,900,6000);
const cam=new THREE.PerspectiveCamera(65,1,1,9000),gl=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
document.body.prepend(gl.domElement);
const resize=()=>{gl.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};addEventListener('resize',resize);resize();
const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(1,2,1);scene.add(sun,new THREE.AmbientLight(0xffffff,1));
const surfaceFx=buildRoadSurface(scene,roads,world.cities);let jolt=0,joltV=0;
// suspension hook: severity 0..1
const onRoadBump=severity=>{joltV-=2+severity*4;navigator.vibrate?.(Math.round(severity*60));};
const preview=document.createElement('button');preview.textContent='Road preview';preview.onclick=()=>surfaceFx.togglePreview(bus.mesh.position,bus.h);$('hud').append(preview);
buildCities(scene,world.cities);
buildJunctions(scene,roads,world.cities);
buildWater(scene,water,ground);
const stream=makeTerrain(scene,natural,ground,world.meta.vertical_scale,(x,z)=>groundColour(climate.vegAt(x,z))),metro=buildMetro(scene,{mutare,harare,bulawayo,gweru,vicfalls:falls},roads,world.cities,ground),rail=buildRail(scene,world.cities,ground),towns=buildTowns(scene,[mutare,harare,bulawayo,gweru,falls,...makeTowns(world.cities,roads)],ground,[...roads,...metro.ways,...rail.lines]),plant=buildVegetation(scene,climate,ground,[...roads,...metro.ways,...rail.lines,...towns.obstacles],water),bus=makeBus(scene),keys={};
let sel;
const select=()=>{sel=route(roads,$('from').value,$('to').value);bus.auto=null;describe(sel,world.meta);drawMap($('map'),roads,world.cities,sel,null,water.water);};
for(const id of['from','to']){for(const c of [...world.cities].sort((a,b)=>a.name.localeCompare(b.name)))$(id).add(new Option(c.name,c.id));$(id).onchange=select;}
$('from').value='harare';$('to').value='mutare';select();
const start=()=>{if(!sel.path.length)return;bus.place(sel.path[0],sel.path[3]);$('menu').className='panel off';};
bus.place(sel.path[0],sel.path[3]);
$('go').onclick=start;$('routes').onclick=()=>$('menu').classList.toggle('off');
$('auto').onclick=()=>{if(bus.auto)bus.auto=null;else if(sel.path.length){start();bus.auto={path:sel.path,i:1};}};
const key=(e,v)=>keys[e.key.replace('Arrow','').toLowerCase().replace(/^up$/,'w').replace(/^down$/,'s').replace(/^left$/,'a').replace(/^right$/,'d')]=v;
addEventListener('keydown',e=>key(e,true));addEventListener('keyup',e=>key(e,false));
for(const b of document.querySelectorAll('#pad button')){b.onpointerdown=()=>keys[b.dataset.k]=true;b.onpointerup=b.onpointerleave=b.onpointercancel=()=>keys[b.dataset.k]=false;}
const clock=new THREE.Clock(),railMap=rail.lines.map(l=>({points:l.pts.map(p=>[p.x,p.z]),color:'#ff8c42'})),
signs=makeSigns([...roads,...metro.ways,...towns.obstacles.filter(o=>o.name),...rail.lines,...water.water.filter(w=>w.type!='falls').map(w=>({water:true,half:w.width/2,
  name:w.type=='river'&&!/Gorge/.test(w.name)?w.name+' River':w.name,pts:new THREE.CatmullRomCurve3(w.points.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal').getSpacedPoints(Math.ceil(w.points.length*60))}))],world.cities);
gl.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.05),p=bus.mesh.position;
  bus.update(dt,keys,(x,z)=>metro.surface(x,z,p.y-.75));rail.update(dt);surfaceFx.bump(p,bus.v,onRoadBump);joltV+=(-jolt*180-joltV*14)*dt;jolt+=joltV*dt;p.y+=jolt;signs(p.x,p.z);stream(p.x,p.z);plant(p.x,p.z);towns.update(p.x,p.z);
  cam.position.set(p.x-Math.sin(bus.h)*18,p.y+8,p.z-Math.cos(bus.h)*18);cam.lookAt(p.x,p.y+3,p.z);
  $('speed').textContent=Math.round(Math.abs(bus.v)*3.6)+' km/h';
  drawMap($('gps'),roads,world.cities,sel,p,water.water.concat(railMap));gl.render(scene,cam);
});
