// Generated plans for every town without a hand-traced map. Edit NAMES to rename suburbs.
const DONE=['harare','mutare','bulawayo','gweru','vicfalls'];
const NAMES={chitungwiza:['Seke','Zengeza','St Mary’s'],masvingo:['Mucheke','Rujeko','Rhodene'],kwekwe:['Mbizo','Amaveni','Newtown'],kadoma:['Rimuka','Eastview','Westview'],
chinhoyi:['Hunyani','Chikonohono','Orange Grove'],marondera:['Dombotombo','Cherutombo','Paradise Park'],bindura:['Chipadze','Chiwaridzo','Aerodrome'],chegutu:['Pfupajena','Hintonville','Chestgate'],
rusape:['Vengere','Tsanzaguru','Crocodile Park'],zvishavane:['Mandava','Maglas','Kandodo'],beitbridge:['Dulibadzimu','Medium Density','New Stands'],hwange:['Lwendulu','Empumalanga','Baobab'],
kariba:['Nyamhunga','Mahombekombe','Heights'],karoi:['Chikangwe','Flamboyant','New Stands'],chiredzi:['Tshovani','Eastwell','Westwell'],gwanda:['Jahunda','Spitzkop','Phakama'],
plumtree:['Dingumuzi','Hebron','Mathendele'],shurugwi:['Makusha','Ironsides','Peak View'],chipinge:['Gaza','Usanga','Low Density'],gokwe:['Mapfungautsi','Njelele','Cheziya'],
redcliff:['Torwood','Rutendo','Simbi Park']};
const BIG=['chitungwiza','masvingo','kwekwe','kadoma','chinhoyi','marondera','bindura','chegutu','beitbridge','hwange','kariba','zvishavane','rusape','chiredzi'];
const SPECIAL={border:['Customs Yard','Truck Park','Border Village'],antelope_mine:['Mine Shafts','Processing Plant','Mine Village'],kamativi:['Tin Mine','Processing Plant','Mine Village'],
mhangura:['Copper Mine','Smelter Yard','Mine Village'],mount_nyangani:['Base Camp','Ranger Station','Lodges'],triangle:['Sugar Mill','Cane Depot','Estate Village'],nandi_mill:['Sugar Mill','Cane Depot','Estate Village']};
const STREETS=['Chimurenga','Simon Muzenda','Joshua Nkomo','Herbert Chitepo','Josiah Tongogara','Robert Mugabe','Leopold Takawira','Nehanda','Kaguvi','Lobengula','Mbuya','Independence','Msasa','Jacaranda','Mopani','Baobab'];
export function makeTowns(cities,roads){
  return cities.filter(c=>!DONE.includes(c.id)).map(c=>{
    let h=[...c.id].reduce((a,ch)=>(a*31+ch.charCodeAt(0))>>>0,7);const rand=()=>((h=(h*1664525+1013904223)>>>0)/4294967296);
    const near=Math.min(...cities.filter(o=>o!==c).map(o=>Math.hypot(o.x-c.x,o.z-c.z)));
    const special=SPECIAL[c.id]||(c.tier=='border'?SPECIAL.border:null),big=BIG.includes(c.id)||c.tier=='provincial';
    const k=Math.max(.45,Math.min(1,near*.45/(big?420:300)));
    // main axis follows the busiest highway out of town
    const mine=roads.filter(r=>r.from==c.id||r.to==c.id).sort((a,b)=>b.half-a.half)[0];
    const q=mine?mine.pts[mine.from==c.id?Math.min(12,mine.pts.length-1):Math.max(0,mine.pts.length-13)]:{x:c.x+1,z:c.z};
    const a=Math.atan2(q.z-c.z,q.x-c.x),P=(u,v)=>[Math.round(c.x+(u*Math.cos(a)-v*Math.sin(a))*k),Math.round(c.z+(u*Math.sin(a)+v*Math.cos(a))*k)];
    const streets=[],places=[],districts=[],side=rand()<.5?1:-1,used=Math.floor(rand()*STREETS.length);let n=0;
    const street=(pts,name,suffix='St')=>streets.push({name:name===undefined?`${STREETS[(used+n++)%STREETS.length]} ${suffix}`:name,points:pts.map(p=>P(...p))});
    const district=(u,v,r,type)=>districts.push({pos:P(u,v),r:Math.round(r*k),type});
    // CBD sits beside the highway so the junction stays open for future interchanges
    const nx=big?4:3,ny=big?3:2,gap=38,base=75*side,half=nx*gap/2,far=base+side*ny*gap;
    street([[0,0],[0,base]],'Station Rd');
    for(let j=0;j<=ny;j++){const v=base+side*j*gap;street([[-half,v],[0,v],[half,v]]);}
    for(let i=0;i<=nx;i++){const u=-half+i*gap;street([[u,base],[u,far]],undefined,'Ave');}
    for(let i=0;i<nx;i++)for(let j=0;j<ny;j++)district(-half+(i+.5)*gap,base+side*(j+.5)*gap,17,big&&j==0&&(i==1||i==2)?'tower':'shop');
    places.push({name:`${c.name} ${special?'Centre':'CBD'}`,pos:P(0,base+side*ny*gap/2)});
    const own=NAMES[c.id]||[`${c.name} Heights`,'Garikai','New Stands'];
    const plan=Math.floor(rand()*3);
    // suburb 1 and 2: grid, crescent or loop, each linked back to the centre
    [[-240,-side*140],[250,-side*(110+rand()*80)]].forEach(([u,v],s)=>{
      const kind=(plan+s)%3,name=special?special[s*2]:own[s],r=big?95:70;
      street([[0,0],[u*.45,v*.3],[u,v]],`${name} Rd`);
      if(kind==0)for(let t=-1;t<=1;t++){street([[u-r,v+t*45],[u+r,v+t*45]],null);street([[u+t*55,v-r*.7],[u+t*55,v+r*.7]],null);}
      else for(const R of kind==1?[r*.45,r*.9]:[r*.8]){const ring=[];for(let t=0;t<=8;t++)ring.push([u+Math.cos(t*Math.PI/4)*R,v+Math.sin(t*Math.PI/4)*R*(kind==1?1:.6)]);street(ring,null);
        street([[u-R,v],[u,v],[u+R,v]],null);}
      district(u,v,r*1.1,special&&s==0?'factory':'house');places.push({name,pos:P(u,v-30)});
    });
    const ind=special?special[1]:`${c.name} Industrial Area`,iu=(rand()<.5?-1:1)*230,iv=side*(150+rand()*60);
    street([[0,base],[iu*.6,base],[iu,iv]],'Industrial Rd');
    street([[iu-60,iv],[iu+60,iv],[iu+60,iv+side*60],[iu-60,iv+side*60],[iu-60,iv]],'Factory Loop');
    district(iu,iv+side*30,55,'factory');places.push({name:ind,pos:P(iu,iv+side*20)});
    if(big){const u=60,v=-side*260;street([[0,0],[u*.3,v*.5],[u,v]],`${own[2]} Rd`);for(let t=-1;t<=1;t++)street([[u-90,v+t*40],[u,v+t*40+14],[u+90,v+t*40]],null);
      street([[u,v-55],[u,v+55]],null);district(u,v,90,'house');places.push({name:own[2],pos:P(u,v)});}
    return {centre:[c.x,c.z],streets,places,districts};
  });
}
