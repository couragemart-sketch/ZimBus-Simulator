// Vegetation and rainfall lookups. rainAt() is stored for the future auto weather system.
const at=(g,x,z)=>{const j=Math.max(0,Math.min(g.rows.length-1,Math.round((z-g.z0)/g.dz))),r=g.rows[j];return +r[Math.max(0,Math.min(r.length-1,Math.round((x-g.x0)/g.dx)))];};
export function makeClimate(veg,rain){
  return {vegAt:(x,z)=>at(veg,x,z),rainAt:(x,z)=>rain.annual_mm_by_class[at(rain,x,z)],seasonal:rain.seasonal_mm_approx,months:rain.month_order};
}
