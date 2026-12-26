// Builds www/. Source files may sit in their folders or all at the top level of the repo.
import {copyFileSync,mkdirSync,readFileSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {dirname,basename} from 'node:path';
rmSync('www',{recursive:true,force:true});
const files=['src/main.js','src/roads/roads.js','src/terrain/terrain.js','src/cities/cities.js','src/vehicle/bus.js','src/ui/ui.js','src/signs/signs.js','src/crossings/crossings.js','src/roads/roadTextures.js','src/roads/roadSurface.js','src/metro/metro.js','src/rail/rail.js','src/towns/towns.js','src/junctions/junctions.js','src/mutare/mutare.js','data/zimbabwe_mutare.json','data/zimbabwe_harare.json','data/zimbabwe_bulawayo.json','data/zimbabwe_gweru.json','data/zimbabwe_vicfalls.json','src/climate/climate.js','src/vegetation/vegetation.js','data/zimbabwe_vegetation.json','data/zimbabwe_rainfall.json','src/water/water.js','data/zimbabwe_water.json','data/zimbabwe_cities.json','data/zimbabwe_roads.json'];
for(const f of files){
  const from=[basename(f),f].find(p=>existsSync(p));
  if(!from) throw new Error('Missing file: '+basename(f));
  mkdirSync(dirname('www/'+f),{recursive:true});
  copyFileSync(from,'www/'+f);
}
mkdirSync('www/vendor',{recursive:true});
copyFileSync('node_modules/three/build/three.module.js','www/vendor/three.module.js');
writeFileSync('www/index.html',readFileSync('index.html','utf8').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js','./vendor/three.module.js'));

await import('./validate.mjs');
