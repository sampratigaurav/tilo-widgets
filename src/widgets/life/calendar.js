const {anniversary,monthBoundary,weekRow}=require('./model');

const cache=new Map();
function calendarGeometry(state,horizon){
  const key=[state.birthDay,state.policy,horizon.years,state.profile.visualization.weekMode].join('/');
  if(cache.has(key))return cache.get(key);
  const {birth,policy}=state,count=horizon.years;
  const annual=Array.from({length:count+1},(_,i)=>anniversary(birth,birth.year+i,policy));
  const months=Array.from({length:count*12+1},(_,i)=>monthBoundary(birth,i,policy));
  const intervals=edges=>edges.slice(0,-1).map((start,i)=>({start,end:edges[i+1]}));
  const years=intervals(annual),monthly=intervals(months);
  const continuous=state.profile.visualization.weekMode==='continuous';
  let weeks=[];
  if(continuous){
    const total=Math.ceil((horizon.end-state.birthDay)/7);
    for(let i=0;i<total;i+=52){
      weeks.push(Array.from({length:Math.min(52,total-i)},(_,j)=>{
        const start=state.birthDay+(i+j)*7;
        return {start,end:Math.min(horizon.end,start+7)};
      }));
    }
  }else{
    weeks=Array.from({length:count},(_,year)=>weekRow(birth,year,policy));
  }
  const result={years,months:monthly,weeks,continuous};
  if(cache.size>=8)cache.delete(cache.keys().next().value);
  cache.set(key,result);
  return result;
}
function useGrouped({cols,rows,w,h,scale,density,forced}){
  return forced||Math.min(w/cols,h/rows)*scale*density<3;
}
module.exports={calendarGeometry,useGrouped};
