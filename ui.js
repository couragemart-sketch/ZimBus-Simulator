export function route(roads,from,to){ // Dijkstra
  const dist={[from]:0},prev={},done=new Set();
  for(;;){
    const u=Object.keys(dist).filter(k=>!done.has(k)).sort((a,b)=>dist[a]-dist[b])[0];
    if(!u||u==to)break;done.add(u);
    for(const r of roads){const v=r.from==u?r.to:r.to==u?r.from:null;if(!v)continue;
      const d=dist[u]+r.length;if(dist[v]==null||d<dist[v]){dist[v]=d;prev[v]={u,r};}}
  }
  const legs=[];for(let c=to;prev[c];c=prev[c].u)legs.unshift({r:prev[c].r,rev:prev[c].r.to==prev[c].u});
  return {legs,length:dist[to]||0,path:legs.flatMap(l=>l.rev?[...l.r.pts].reverse():l.r.pts)};
}
export function drawMap(cv,roads,cities,sel,bus,water=[]){
  const g=cv.getContext('2d'),xs=cities.map(c=>c.x),zs=cities.map(c=>c.z);
  const x0=Math.min(...xs),z0=Math.min(...zs),k=Math.min((cv.width-12)/(Math.max(...xs)-x0),(cv.height-12)/(Math.max(...zs)-z0));
  const P=p=>[6+(p.x-x0)*k,6+(p.z-z0)*k];
  const line=(pts,c,w)=>{g.strokeStyle=c;g.lineWidth=w;g.beginPath();pts.forEach(p=>g.lineTo(...P(p)));g.stroke();};
  g.clearRect(0,0,cv.width,cv.height);
  water.forEach(w=>line(w.points.map(([x,z])=>({x,z})),w.color||'#4aa3ff',w.type=='lake'?4:1));
  roads.forEach(r=>line(r.pts,'#9fc5b0',1.5));
  if(sel.path.length)line(sel.path,'#f2c12e',4);
  g.fillStyle='#fff';cities.forEach(c=>{const[a,b]=P(c);g.fillRect(a-2,b-2,4,4);});
  if(bus){const[a,b]=P(bus);g.fillStyle='#ff4d3d';g.beginPath();g.arc(a,b,5,0,7);g.fill();}
}
export function describe(sel,meta){
  const p=sel.path,cv=document.getElementById('profile'),g=cv.getContext('2d');
  g.clearRect(0,0,cv.width,cv.height);
  if(!p.length){document.getElementById('info').textContent='Choose two different places.';return;}
  const ys=p.map(q=>q.y*meta.vertical_scale),lo=Math.min(...ys),hi=Math.max(...ys);
  let climb=0,steep=0;p.forEach((q,i)=>{if(i){climb+=Math.max(0,ys[i]-ys[i-1]);}if(i>=20)steep=Math.max(steep,(q.y-p[i-20].y)/160);});
  g.strokeStyle='#f2c12e';g.lineWidth=2;g.beginPath();ys.forEach((y,i)=>g.lineTo(i/(ys.length-1)*cv.width,65-(y-lo)/(hi-lo||1)*60));g.stroke();
  document.getElementById('info').textContent=`Game ${(sel.length/1000).toFixed(1)} km, real about ${Math.round(sel.length*meta.horizontal_scale/1000)} km. Altitude ${Math.round(lo)} to ${Math.round(hi)} m, total climb ${Math.round(climb)} m.${steep>.04?' Warning: steep climb.':''}`;
}
