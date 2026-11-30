const { clamp } = require('../core/units');

const traversal=['horizontal','vertical','serpentine','reverse','center-out','spiral'];

function order(cols,rows,pattern){
  const all=Array.from({length:cols*rows},(_,i)=>({x:i%cols,y:Math.floor(i/cols)}));
  if(pattern==='vertical')return all.sort((a,b)=>a.x-b.x||a.y-b.y);
  if(pattern==='reverse')return all.reverse();
  if(pattern==='serpentine')return all.sort((a,b)=>a.y-b.y||(a.y%2?b.x-a.x:a.x-b.x));
  if(pattern==='center-out'){
    const centerX=(cols-1)/2,centerY=(rows-1)/2;
    const distance=cell=>(cell.x-centerX)**2+(cell.y-centerY)**2;
    return all.sort((a,b)=>distance(a)-distance(b)||a.y-b.y||a.x-b.x);
  }
  if(pattern!=='spiral')return all;
  const result=[];
  let left=0,right=cols-1,top=0,bottom=rows-1;
  while(left<=right&&top<=bottom){
    for(let x=left;x<=right;x++)result.push({x,y:top});
    top++;
    for(let y=top;y<=bottom;y++)result.push({x:right,y});
    right--;
    if(top<=bottom){for(let x=right;x>=left;x--)result.push({x,y:bottom});bottom--;}
    if(left<=right){for(let y=bottom;y>=top;y--)result.push({x:left,y});left++;}
  }
  return result;
}
function sand(fraction){
  const make=(rows,amount)=>{
    const values=[];
    for(let row=rows.length-1;row>=0;row--){
      const count=rows[row],mid=(count-1)/2;
      const cols=Array.from({length:count},(_,i)=>i).sort((a,b)=>Math.abs(a-mid)-Math.abs(b-mid)||a-b);
      for(const col of cols)values.push({row,col,count,fill:clamp(amount-values.length)});
    }
    return values;
  };
  const p=clamp(fraction);
  return {upper:make([11,9,7,5,3],35*(1-p)),lower:make([3,5,7,9,11],35*p),neck:p>0&&p<1};
}

module.exports = { order, sand, traversal };
