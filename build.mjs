// Builds www/. Source files may sit in their folders or all at the top level of the repo.
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {dirname,basename} from 'node:path';
import {NodeIO} from '@gltf-transform/core';
import {ALL_EXTENSIONS} from '@gltf-transform/extensions';
import {prune,textureCompress} from '@gltf-transform/functions';
import sharp from 'sharp';
rmSync('www',{recursive:true,force:true});
const files=['src/main.js','src/roads/roads.js','src/terrain/terrain.js','src/cities/cities.js','src/vehicle/bus.js','src/ui/ui.js','src/signs/signs.js','src/crossings/crossings.js','src/roads/roadTextures.js','src/roads/roadSurface.js','src/metro/metro.js','src/rail/rail.js','src/towns/towns.js','src/junctions/junctions.js','src/mutare/mutare.js','data/zimbabwe_mutare.json','data/zimbabwe_harare.json','data/zimbabwe_bulawayo.json','data/zimbabwe_gweru.json','data/zimbabwe_vicfalls.json','src/climate/climate.js','src/scenery/scenery.js','src/vegetation/vegetation.js','data/zimbabwe_vegetation.json','data/zimbabwe_rainfall.json','data/zimbabwe_vegetation_config.json','src/water/water.js','data/zimbabwe_water.json','data/zimbabwe_cities.json','data/zimbabwe_roads.json'];
for(const f of files){
  const from=[basename(f),f].find(p=>existsSync(p));
  if(!from) throw new Error('Missing file: '+basename(f));
  mkdirSync(dirname('www/'+f),{recursive:true});
  copyFileSync(from,'www/'+f);
}
mkdirSync('www/vendor',{recursive:true});
copyFileSync('node_modules/three/build/three.module.js','www/vendor/three.module.js');
for(const f of['loaders/GLTFLoader.js','utils/BufferGeometryUtils.js']){mkdirSync(dirname('www/vendor/addons/'+f),{recursive:true});copyFileSync('node_modules/three/examples/jsm/'+f,'www/vendor/addons/'+f);}
copyFileSync('node_modules/meshoptimizer/meshopt_simplifier.module.js','www/vendor/meshopt_simplifier.module.js');
writeFileSync('www/index.html',readFileSync('index.html','utf8')
  .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js','./vendor/three.module.js')
  .replace('https://cdn.jsdelivr.net/npm/three@0.170.0/examples/jsm/','./vendor/addons/')
  .replace('https://cdn.jsdelivr.net/npm/meshoptimizer@0.22.0/meshopt_simplifier.module.js','./vendor/meshopt_simplifier.module.js'));
// vegetation models: drop normal maps and shrink textures to 512 px to fit phone memory
const io=new NodeIO().registerExtensions(ALL_EXTENSIONS);
mkdirSync('www/assets/vegetation',{recursive:true});
for(const sp of JSON.parse(readFileSync('www/data/zimbabwe_vegetation_config.json')).species.filter(s=>s!='acacia'))for(const v of['A','B']){
  const name=`${sp}_${v}.glb`,from=[name,'assets/vegetation/'+name].find(p=>existsSync(p));
  if(!from) throw new Error('Missing model: '+name);
  const doc=await io.read(from);
  for(const m of doc.getRoot().listMaterials())m.setNormalTexture(null);
  await doc.transform(prune({keepAttributes:true}),textureCompress({encoder:sharp,resize:[512,512]}));
  await io.write('www/assets/vegetation/'+name,doc);
}

await import('./validate.mjs');
