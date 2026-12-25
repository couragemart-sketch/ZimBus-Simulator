// copy the game into www/ with three.js bundled, so the app works offline
import {cpSync,mkdirSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
rmSync('www',{recursive:true,force:true});
mkdirSync('www/vendor',{recursive:true});
cpSync('src','www/src',{recursive:true});
cpSync('data','www/data',{recursive:true});
cpSync('node_modules/three/build/three.module.js','www/vendor/three.module.js');
writeFileSync('www/index.html',readFileSync('index.html','utf8').replace('https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.js','./vendor/three.module.js'));
