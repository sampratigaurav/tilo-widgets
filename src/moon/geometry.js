const {clamp} = require('../calendar/engine');

const gridCache = new Map();
const ringCache = new Map();
function diskGrid(size) {
  if (gridCache.has(size)) return gridCache.get(size);
  const radius = (size-0.18)/2;
  const cells = [];
  const half = (size-1)/2;
  for (let row=0;row<size;row++) for (let col=0;col<size;col++) {
    const x = col-half, y = row-half;
    const reach = 0.81*Math.SQRT2/2;
    const distance = Math.hypot(x,y);
    if (distance>radius+reach) continue;
    cells.push({x,y,interior:distance<=radius-reach});
  }
  const grid = {radius,cells};
  gridCache.set(size,grid);
  return grid;
}
function lightAt(x,y,r,f,waxing) {
  if (f<=0) return false;
  if (f>=1) return true;
  const edge = (1-2*f)*Math.sqrt(Math.max(0,r*r-y*y));
  return (waxing?x:-x)>=edge;
}
function sampleCell(x,y,r,f,waxing,rotation,samples,interior) {
  let valid=0,lit=0;
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  for (let i=0;i<samples;i++) for(let j=0;j<samples;j++){
    const px=x+((j+0.5)/samples-0.5)*0.81,py=y+((i+0.5)/samples-0.5)*0.81;
    if (!interior && px*px+py*py>r*r) continue;
    valid++;
    if (lightAt(px*cos+py*sin,py*cos-px*sin,r,f,waxing)) lit++;
  }
  return {coverage:valid/samples**2,lightFraction:valid?lit/valid:0};
}
function diskCells(size,illumination,waxing,degrees,fractional) {
  const {radius,cells}=diskGrid(size);
  const rotation=degrees*Math.PI/180;
  const cos=Math.cos(rotation),sin=Math.sin(rotation);
  return cells.map(({x,y,interior})=>{
    const rx=x*cos+y*sin,ry=y*cos-x*sin;
    const edge=(1-2*illumination)*Math.sqrt(Math.max(0,radius*radius-ry*ry));
    const nearEdge=Math.abs((waxing?rx:-rx)-edge)<=1.8+Math.abs(ry)/radius;
    const samples=fractional&&(!interior||nearEdge)&&illumination>0&&illumination<1 ? 4 : fractional&&!interior ? 4 : 1;
    return {x,y,...sampleCell(x,y,radius,illumination,waxing,rotation,samples,interior)};
  }).filter(cell=>cell.coverage>0);
}
function ringPoint(position,direction) {
  const angle=-Math.PI/2+(direction==='counterclockwise'?-1:1)*2*Math.PI*position;
  return {x:Math.cos(angle),y:Math.sin(angle)};
}
function ringCells(count,direction) {
  const key=count+'-'+direction;
  if(!ringCache.has(key)) ringCache.set(key,Array.from({length:count},(_,i)=>ringPoint(i/count,direction)));
  return ringCache.get(key);
}
const rankFill = (fraction,count,index) => clamp(fraction*count-index);
module.exports = {diskCells,ringPoint,ringCells,rankFill};
