// Local, layout-specific recognition. Locate text bands first, then match the
// glyphs in each band and compare to the actual roster. Never auto-save results.
import { glyphs } from '../data/glyphs.js';

const samples=Object.entries(glyphs).flatMap(([char,list])=>list.map(hex=>({
  char,bits:Uint8Array.from([...hex].flatMap(d=>[3,2,1,0].map(n=>parseInt(d,16)>>n&1)))
})));
const digits=samples.filter(t=>/\d/.test(t.char));
const letters=samples.filter(t=>/[A-Z]/.test(t.char));
const clean=s=>s.toUpperCase().normalize('NFD').replace(/[^A-Z]/g,'');
function distance(a,b){
  let row=Array.from({length:b.length+1},(_,i)=>i);
  for(const ch of a){
    const next=[row[0]+1];
    for(let i=0;i<b.length;i++)next.push(Math.min(row[i+1]+1,next[i]+1,row[i]+Number(ch!==b[i])));
    row=next;
  }
  return row[b.length];
}
function matchName(name,drivers){
  const best=drivers.map(d=>{
    const last=clean(d.last),whole=clean(d.name);
    const dist=Math.min(distance(whole,name)/Math.max(whole.length,name.length),
      distance(last,name.slice(-last.length))/Math.max(4,last.length)+.02);
    return {id:d.id,dist};
  }).sort((a,b)=>a.dist-b.dist);
  if(best[0].dist>.32 || best[1].dist-best[0].dist<.09)return '';
  return best[0].id;
}

function runs(start,end,on){
  const result=[];
  for(let i=Math.round(start);i<end;){
    if(!on(i)){i++;continue;}
    const first=i;
    while(i<end&&on(i))i++;
    result.push([first,i]);
  }
  return result;
}
function classify(px,box,alphabet,threshold){
  const [l,r,t,b]=box, bits=[];
  for(let y=0;y<12;y++)for(let x=0;x<10;x++)
    bits.push(Number(px(l+Math.floor((x+.5)*(r-l)/10),t+Math.floor((y+.5)*(b-t)/12))>=threshold));
  let cost=121,char='?';
  for(const item of alphabet){
    let errors=0;
    for(let i=0;i<120&&errors<cost;i++)errors+=bits[i]^item.bits[i];
    if(errors<cost){cost=errors;char=item.char;}
  }
  return {char,cost};
}

export function readTable({data,width:w,height:h},roster,qualifying){
  const gray=new Uint8Array(w*h);
  for(let i=0;i<gray.length;i++) gray[i]=Math.min(data[i*4],data[i*4+1],data[i*4+2]);
  const px=(x,y)=>gray[y*w+x];
  // Normalised across phone aspect ratios, scroll offsets and screen sizes.
  const bands=runs(.21*h,.91*h,y=>{
    let white=0;
    for(let x=Math.floor(.12*w);x<.38*w;x++) if(px(x,y)>174 && ++white>w*.011)return true;
    return false;
  });
  const rows=[];
  for(const [top,end] of bands){
    const height=end-top;
    if(height<h*.013||height>h*.034)continue;
    function boxes(start,stop,threshold){
      const y0=top-Math.round(height*.25),y1=end+Math.round(height*.18);
      const cols=runs(start,stop,x=>{
        for(let y=y0;y<y1;y++)if(px(x,y)>=threshold)return true;
      });
      return cols.map(([l,r])=>{
        const ys=runs(y0,y1,y=>{
          for(let x=l;x<r;x++)if(px(x,y)>=threshold)return true;
        });
        return [l,r,ys[0][0],ys.at(-1)[1]];
      });
    }
    const tall=b=>b[3]-b[2]>=height*.65;
    const nameBoxes=boxes(.105*w,.397*w,220).filter(tall);
    if(nameBoxes.length<3)continue;
    let start=nameBoxes[0][0];
    // Narrower phones put the position further right than the reference.
    for(let i=1;i<Math.min(4,nameBoxes.length);i++){
      if(nameBoxes[i][0]-nameBoxes[i-1][1]>height*.9)start=nameBoxes[i][0];
    }
    const pos=boxes(Math.max(0,start-height*4.25),start-height*.62,170).filter(tall).slice(-2);
    if(!pos.length||pos.some(b=>b[1]-b[0]>height*1.15)) continue;
    const rank=pos.map(b=>classify(px,b,digits,170));
    const position=Number(rank.map(x=>x.char).join(''));
    const guesses=[220,197,181].map(level=>{
      const chars=boxes(start-2,.4*w,level).filter(tall).map(b=>classify(px,b,letters,level));
      const name=chars.map(x=>x.char).join('');
      const id=matchName(name,roster);
      return {name,id,error:chars.reduce((a,x)=>a+x.cost,0)/chars.length};
    }).sort((a,b)=>Number(!!b.id)-Number(!!a.id)||a.error-b.error);
    const best=guesses[0];
    if(best.error>36||!best.name)continue;
    const right=boxes(w*.83,w*.97,165).filter(b=>tall(b)&&b[1]-b[0]>=height*.235);
    let tail=right.slice(-7);
    const clusters=right.filter((b,i)=>i===0||b[0]-right[i-1][1]>height*1.44);
    if(clusters.length)tail=right.slice(right.indexOf(clusters.at(-1)));
    const read=tail.map(b=>classify(px,b,digits,165));
    const number=read.map(x=>x.char).join('');
    let time='';
    if(read.every(x=>x.cost<=32)&&/^\d{6,7}$/.test(number)&&Number(number.slice(-5,-3))<60)
      time=number.slice(0,-5)+':'+number.slice(-5,-3)+'.'+number.slice(-3);
    if(!qualifying&&tail.length===3&&tail.every((box,i)=>
      classify(px,box,letters.filter(g=>g.char==='DNF'[i]),165).cost<27))time='DNF';
    rows.push({id:best.error>29?'':best.id,name:best.name,
      position:position>=1&&position<=24&&rank.every(x=>x.cost<34)?position:0,
      time,top:Math.max(0,top-height*.6),height:height*2.2});
  }
  return rows;
}

// Collapse overlapping captures. Conflicting reads require an explicit choice.
export function reviewRows(rows) {
  const unique=rows.filter((r,i)=>!r.id || !r.position ||
    rows.findIndex(x=>x.id===r.id&&x.position===r.position&&x.time===r.time)===i);
  for(const row of unique) {
    row.conflict=unique.some(other=>row!==other&&
      ((row.id&&row.id===other.id)||(row.position&&row.position===other.position&&row.time!=='DNF')));
  }
  return unique.sort((a,b)=>(a.position||99)-(b.position||99));
}

// Keep unscanned cars in relative order while reserving all explicit positions.
export function mergePositions(previous,rows) {
  const next={},taken=new Set();
  for(const {id,position} of rows) {
    if(!Object.hasOwn(previous,id)||Object.hasOwn(next,id)||
        (position!==null && (taken.has(position)||!Number.isInteger(position)||position<1||position>Object.keys(previous).length)))
      throw new Error('Check the selected rows for duplicate drivers, missing positions or duplicate places.');
    next[id]=position;
    if(position!==null)taken.add(position);
  }
  const remaining=Object.keys(previous).filter(id=>!Object.hasOwn(next,id)&&previous[id]!==null)
    .sort((a,b)=>previous[a]-previous[b]);
  for(const id of Object.keys(previous))if(!Object.hasOwn(next,id)&&previous[id]===null)next[id]=null;
  for(const id of remaining)if(!taken.has(previous[id])){next[id]=previous[id];taken.add(next[id]);}
  let n=1;
  for(const id of remaining)if(!Object.hasOwn(next,id)){
    while(taken.has(n))n++;
    next[id]=n++;
  }
  return next;
}
