import * as THREE from 'three';
import {buildRoads} from './roads/roads.js';
import {makeNatural,makeTerrain} from './terrain/terrain.js';
import {buildCities} from './cities/cities.js';
import {buildWater} from './water/water.js';
import {makeBus} from './vehicle/bus.js';
import {route,drawMap,describe} from './ui/ui.js';
const $=id=>document.getElementById(id), load=f=>fetch(`./data/${f}.json`).then(r=>r.json());
const [world,net]=await Promise.all([load('zimbabwe_cities'),load('zimbabwe_roads')]);
const water=await load('zimbabwe_water');
const natural=makeNatural(world),{roads,ground,meshes}=buildRoads(net,world.cities,natural);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x9cc3de);scene.fog=new THREE.Fog(0x9cc3de,900,6000);
const cam=new THREE.PerspectiveCamera(65,1,1,9000),gl=new THREE.WebGLRenderer({antialias:true,logarithmicDepthBuffer:true});
document.body.prepend(gl.domElement);
const resize=()=>{gl.setSize(innerWidth,innerHeight);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();};addEventListener('resize',resize);resize();
const sun=new THREE.DirectionalLight(0xffffff,2);sun.position.set(1,2,1);scene.add(sun,new THREE.AmbientLight(0xffffff,1),...meshes());
buildCities(scene,world.cities);
buildWater(scene,water,ground);
const stream=makeTerrain(scene,natural,ground,world.meta.vertical_scale),bus=makeBus(scene),keys={};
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
const clock=new THREE.Clock();
gl.setAnimationLoop(()=>{
  const dt=Math.min(clock.getDelta(),.05),p=bus.mesh.position;
  bus.update(dt,keys,ground);stream(p.x,p.z);
  cam.position.set(p.x-Math.sin(bus.h)*18,p.y+8,p.z-Math.cos(bus.h)*18);cam.lookAt(p.x,p.y+3,p.z);
  $('speed').textContent=Math.round(Math.abs(bus.v)*3.6)+' km/h';
  drawMap($('gps'),roads,world.cities,sel,p,water.water);gl.render(scene,cam);
});
