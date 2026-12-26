// Graph check, printed in the GitHub Actions build log
import {readFileSync,existsSync} from 'node:fs';
const load=n=>JSON.parse(readFileSync([n,'data/'+n].find(p=>existsSync(p))));
const {cities}=load('zimbabwe_cities.json'),{roads}=load('zimbabwe_roads.json'),ids=new Set(cities.map(c=>c.id));
const orphan=roads.filter(r=>!ids.has(r.from)||!ids.has(r.to)).map(r=>r.id);
const seen=new Set(['harare']);for(const c of cities)for(const r of roads){if(seen.has(r.from))seen.add(r.to);if(seen.has(r.to))seen.add(r.from);}
const dead=cities.filter(c=>roads.filter(r=>r.from==c.id||r.to==c.id).length==1).map(c=>c.id);
const clash=[];cities.forEach((a,i)=>cities.slice(i+1).forEach(b=>{if(Math.hypot(a.x-b.x,a.z-b.z)<60&&Math.abs(a.y-b.y)>1)clash.push(a.id+'/'+b.id);}));
console.log('GRAPH CHECK',{places:cities.length,roads:roads.length,orphan,unreachable:[...ids].filter(i=>!seen.has(i)),deadEnds:dead,heightClashes:clash});
