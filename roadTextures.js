import * as THREE from 'three';
// Runtime PBR road tiles (albedo, roughness, normal, wear). Width = road + shoulders, length = TILE metres.
export const TILE=32;
export const PRESET={pristine:{base:48,wear:.02,cracks:0},fresh_resurfaced:{base:38,wear:0,cracks:0},aging:{base:72,wear:.3,cracks:4},patched:{base:68,wear:.45,cracks:8},heavily_worn:{base:84,wear:.85,cracks:22}};
export const seeded=s=>()=>(s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296;
const W=256,H=512;
const canvas=(w=W,h=H)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return [c,c.getContext('2d')];};
const tex=(c,srgb)=>{const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;if(srgb)t.colorSpace=THREE.SRGBColorSpace;return t;};
export function roadMaps({condition,lanes,markingStyle,shoulder,half,city}){
  const cfg=PRESET[condition],r=seeded(101+lanes+condition.length*7+markingStyle.length*13),sh=shoulder=='none'?0:1.5,plain=markingStyle=='none',full=2*(half+sh);
  const [a,g]=canvas(),[rc,rg]=canvas(),[hc,hg]=canvas(),[wc,wg]=canvas(),sx=m=>m/full*W,edge=sx(sh);
  const all=(c,col)=>{c.fillStyle=col;c.fillRect(0,0,W,H);};
  all(g,`rgb(${cfg.base},${cfg.base},${cfg.base+3})`);const q=190+cfg.wear*50;all(rg,`rgb(${q},${q},${q})`);all(hg,'#808080');all(wg,'#000');
  for(let i=0;i<9000;i++){const x=r()*W,y=r()*H,v=cfg.base+(r()-.5)*55;g.fillStyle=`rgb(${v},${v},${v})`;g.fillRect(x,y,2,2);hg.fillStyle=r()<.5?'#6a6a6a':'#999';hg.fillRect(x,y,2,2);}
  const lane=(W-2*edge)/lanes;
  for(let l=0;l<lanes;l++)for(const o of plain?[]:[.27,.73]){const x=edge+lane*(l+o)-lane*.09;g.fillStyle=`rgba(12,12,15,${.08+cfg.wear*.2})`;g.fillRect(x,0,lane*.18,H);rg.fillStyle='rgba(60,60,60,.25)';rg.fillRect(x,0,lane*.18,H);}
  const line=(c,pts,col,w)=>{for(const dy of[-H,0]){c.strokeStyle=col;c.lineWidth=w;c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y+dy));c.stroke();}};
  for(let i=0;i<cfg.cracks;i++){let x=edge+r()*(W-2*edge),y=r()*H;const p=[[x,y]];for(let k=0;k<7;k++)p.push([x+=(r()-.5)*22,y+=8+r()*18]);
    const w=1+r()*2;line(g,p,'#141212',w);line(hg,p,'#303030',w);}
  // paint, then flake it with the wear mask
  const faded=markingStyle=='faded',paint=(x,y,w,h,col)=>{if(plain)return;g.globalAlpha=faded?.45:1-cfg.wear*.45;g.fillStyle=col;g.fillRect(x,y,w,h);g.globalAlpha=1;rg.fillStyle='#999';rg.fillRect(x,y,w,h);};
  const white='#ece8da',yellow='#e8b92c';
  paint(edge+4,0,4,H,white);paint(W-edge-8,0,4,H,white);
  if(markingStyle=='no_overtake_solid'){paint(W/2-7,0,4,H,yellow);paint(W/2+3,0,4,H,yellow);}
  else if(markingStyle=='urban_divider'){paint(W/2-5,0,10,H,yellow);}
  else for(let y=0;y<H;y+=H/4)paint(W/2-2,y,4,H/8,white);
  if(lanes==4)for(const x of[edge+lane,edge+lane*3])for(let y=0;y<H;y+=H/4)paint(x-2,y,4,H/8,white);
  if(cfg.wear>.3)for(let i=0;i<cfg.wear*900;i++){const x=r()*W,y=r()*H,s=2+r()*5;wg.fillStyle='#fff';wg.fillRect(x,y,s,s);
    g.fillStyle=`rgba(${cfg.base},${cfg.base},${cfg.base},${cfg.wear>.5?.9:.5})`;g.fillRect(x,y,s,s);}
  if(sh){const col=shoulder=='paved'?[70,68,66]:city?[120,108,92]:[140,82,52];
    for(const s of[0,1]){g.fillStyle=`rgb(${col})`;g.fillRect(s?W-edge:0,0,edge,H);
      for(let y=0;y<H;y+=3){const b=r()*edge*cfg.wear*.9;g.fillRect(s?W-edge-b:edge,y,b,3);wg.fillRect(s?W-edge-b:edge,y,b,3);}
      for(let i=0;i<500;i++){const v=r()*50-25;g.fillStyle=`rgb(${col.map(c=>c+v)})`;g.fillRect((s?W-edge:0)+r()*edge,r()*H,2,2);}
      rg.fillStyle='#fff';rg.fillRect(s?W-edge:0,0,edge,H);}}
  const src=hg.getImageData(0,0,W,H).data,[nc,ng]=canvas(),n=ng.createImageData(W,H),at=(x,y)=>src[(((y+H)%H)*W+((x+W)%W))*4]/255;
  for(let y=0;y<H;y++)for(let x=0;x<W;x++){const i=(y*W+x)*4;n.data[i]=128+(at(x-1,y)-at(x+1,y))*120;n.data[i+1]=128+(at(x,y+1)-at(x,y-1))*120;n.data[i+2]=255;n.data[i+3]=255;}
  ng.putImageData(n,0,0);
  return {albedo:tex(a,true),roughness:tex(rc),normal:tex(nc),wear:tex(wc)};
}
export function decal(kind){
  const [c,g]=canvas(128,128),r=seeded(kind.length*97);
  const blob=(R,col,j)=>{g.fillStyle=col;g.beginPath();for(let i=0;i<14;i++){const a=i/14*6.283,m=R*(1-j+r()*2*j);g.lineTo(64+Math.cos(a)*m,64+Math.sin(a)*m);}g.fill();};
  g.fillStyle=g.strokeStyle='#eee';
  if(kind=='pothole'){blob(52,'#8d8272',.2);blob(44,'#2a2320',.22);blob(30,'#0e0c0b',.25);}
  if(kind=='patch'){g.fillStyle='#2b2b2f';g.fillRect(6,6,116,116);g.strokeStyle='#111';g.lineWidth=5;g.strokeRect(6,6,116,116);}
  if(kind=='crosswalk')for(let x=6;x<128;x+=24)g.fillRect(x,8,13,112);
  if(kind=='stop')g.fillRect(0,40,128,48);
  if(kind=='arrow'){g.globalAlpha=.6;g.fillRect(54,48,20,76);g.beginPath();g.moveTo(64,4);g.lineTo(100,54);g.lineTo(28,54);g.fill();}
  return tex(c,true);
}
