import { teamsFor, driversOfTeam } from '../data/teamsAndDrivers.js?v=grid1';
import { CALENDAR } from '../data/calendar2026.js?v=20261022m';
import { DEPARTMENTS } from '../data/partsCatalog.js?v=20261022m';
import { draw, clamp, round2 } from './career.js';

// Base allocation, 2026 gets one additional unit. Prices in millions are
// simulated replacement costs, separate from the sporting grid drop.
export const elements = [
  ['ICE','Combustion engine',3,0.60], ['TC','Turbocharger',3,0.28],
  ['MGU-K','Motor generator',2,0.42], ['ES','Energy store',2,0.38],
  ['CE','Control electronics',2,0.20], ['EX','Exhaust set',3,0.12]
].map(([code,name,base,cost])=>({code,name,base,cost}));
export const causes = { unknown:'Unknown', crash:'Crash', heavy:'Heavy impact', mechanical:'Mechanical stop', electrical:'Electrical stop', other:'Other / no damage' };
export const seatMap = s => Object.fromEntries(teamsFor(s).flatMap(t=>driversOfTeam(t.id,s).map((d,i)=>[d.id,t.id+'.'+i])));
export const allowance = (s,e) => e.base + Number((s.season||1)===1);
export const isMechanical = c => c==='mechanical'||c==='electrical';
const durability = DEPARTMENTS.find(d=>d.id==='durability').parts;
export function wearFactors(s) {
  return Object.fromEntries(teamsFor(s).flatMap(t=>[0,1].map(i=>{
    const fitted=durability.reduce((n,p)=>n+(s.parts[p.id]?.['car'+(i+1)]||0),0);
    const protection=t.id===s.teamId?fitted*0.025:(s.aiTeams[t.id]?.reliability||0);
    return [t.id+'.'+i,1-Math.min(0.18,protection)];
  })));
}

// Game probabilities. Damage chance is independent of spread. The last two
// probabilities are conditional on damage and specify exactly two or three hits.
// The component weights use the same order as elements.
const impacts = {
  unknown:    {chance:.32, two:.12, three:.02, weights:[3,2,2,2,2,3]},
  crash:      {chance:.37, two:.21, three:.04, weights:[2,3,2,2,3,5]},
  heavy:      {chance:.88, two:.42, three:.18, weights:[4,4,3,3,3,5]},
  mechanical: {chance:1,   two:.16, three:.02, weights:[6,5,3,2,2,2]},
  electrical: {chance:1,   two:.12, three:.01, weights:[0,0,4,4,5,0]},
  other:      {chance:0,   two:0,   three:0,   weights:[]}
};

// Keep the original draw and severity for races already logged before v2.
// Otherwise loading a save would change historical installations and cash.
function originalHit(pool,cause,rand) {
  const weights=cause==='electrical'?[0,0,3,4,5,0]:isMechanical(cause)?[6,4,3,2,2,1]:[2,3,1,1,2,6];
  let victim=-1,high=-1;
  pool.forEach((u,i)=>{
    const score=weights[i]*(1+u.wear[u.active]/60)*rand('part'+i);
    if(score>high){high=score;victim=i;}
  });
  return [victim];
}

function chooseHits(pool,rule,rand,recent) {
  const spread=rand('spread');
  const count=spread<rule.three?3:spread<rule.three+rule.two?2:1;
  const picked=[];
  for(let k=0;k<count;k++){
    // Weighted sampling without replacement. Rotate the primary fault and
    // discourage repeats on the last two inspections of this particular car.
    const weights=rule.weights.map((base,i)=>{
      if(!base||picked.includes(i)||(!k&&recent[0]?.[0]===i))return 0;
      const unit=pool[i];
      const repeat=recent[0]?.includes(i) ? .22 : recent[1]?.includes(i) ? .55 : 1;
      return base*repeat*(1+unit.wear[unit.active]/75);
    });
    let ticket=rand('fault'+k)*weights.reduce((sum,w)=>sum+w,0);
    const index=weights.findIndex(w=>(ticket-=w)<0);
    if(index<0)break;
    picked.push(index);
  }
  return picked;
}

function inspect(pool,cause,rand,recent,model) {
  const rule=impacts[cause];
  if(!rule||rand('impact')>=rule.chance)return [];
  const hits=model===2?chooseHits(pool,rule,rand,recent):originalHit(pool,cause,rand);
  recent.unshift(hits);
  recent.length=Math.min(recent.length,2);
  return hits.map((index,k)=>{
    const unit=pool[index],before=unit.wear[unit.active];
    const retire=k===0 ? isMechanical(cause)||cause==='heavy'||rand('scrap')<.45
      : rand('secondary'+k)<(cause==='heavy' ? .7 : .3);
    const wear=retire?100:Math.min(100,round2(before+25+rand(k?'wear'+k:'wear')*25));
    unit.wear[unit.active]=wear;
    return {code:elements[index].code,number:unit.active+1,wear};
  });
}

// Rebuild from saved events rather than mutating 144 counters on every visit.
// A seat retains its pool after a transfer. No cost is backdated to legacy races.
export function garage(s, until = 22, preview = true) {
  const seats={}, costs={}, reports=[], drops={};
  const current=seatMap(s);
  const past=Object.keys(s.results).map(Number).filter(n=>n<=until).sort((a,b)=>a-b);
  const next=(past.at(-1)||0)<22 ? (past.at(-1)||0)+1 : null;
  for (const seat of Object.values(current)) {
    const team=seat.split('.')[0];
    const recent=[];
    const pool=seats[seat]=elements.map(()=>({wear:[0],active:0}));
    for(const n of [...past,...(preview&&next?[next]:[])]) {
      const race=n===next?null:s.results[n];
      const drivers=race?.seats||current;
      const driver=Object.keys(drivers).find(id=>drivers[id]===seat);
      if(!driver) continue;
      const dnf=race?.entries[driver]===null;
      const cause=dnf ? (race.incidents?.[driver] || 'unknown') : null;
      const rand=key=>draw(s,seat,n,key);
      let penalty=0,fee=0;
      const installed=[],excessParts=[];
      for (const [i,e] of elements.entries()) {
        const unit=pool[i], worn=unit.wear[unit.active]>=100;
        const option=s.fitOrders?.[n]?.[seat]?.[i];
        const spare=unit.wear.findIndex(w=>w<100);
        if(Number.isInteger(option)&&unit.wear[option]<100) unit.active=option;
        else if((n>1&&option==='new')||(worn&&spare<0)) {
          unit.active=unit.wear.push(0)-1;
          const excess=unit.wear.length-allowance(s,e);
          if(excess>0 && (!race||race.seats)){
            const places=excess===1?10:5;
            penalty+=places;
            fee+=e.cost;
            excessParts.push({code:e.code,number:unit.wear.length,places,cost:e.cost});
          }
          installed.push(e.code+' #'+unit.wear.length);
        } else if(worn) unit.active=spare;
        if(!race) continue;
        // One simulated weekend includes practice/qualifying. Short races
        // contribute less mileage, and retired cars run only part distance.
        const distance=clamp((race.laps||CALENDAR[n-1].laps)/CALENDAR[n-1].laps,0,1);
        const load=(.52+.48*distance)*(dnf?.67:1)*(race.wear?.[seat]||1);
        const rate=100*allowance(s,e)/22*(.79+.21*rand('rate'+i));
        unit.wear[unit.active]=Math.min(100,round2(unit.wear[unit.active]+load*rate));
      }
      if(fee && race) costs[team]=round2((costs[team]||0)+fee);
      if(penalty) (drops[n]??={})[driver]=penalty;
      const damage=dnf?inspect(pool,cause,rand,recent,race.damageModel):[];
      const damageNote=damage.map(d=>d.code+' #'+d.number+
        (d.wear>=100?' unusable · replace':' inspected · '+Math.floor(d.wear)+'% wear')).join(' / ');
      if(installed.length||dnf) reports.push({seat,driver,n,cause,damage,damageNote,
        installed,excessParts,penalty,fee:round2(fee),pending:!race});
    }
  }
  return {seats,costs,reports:reports.sort((a,b)=>b.n-a.n),next,drops};
}

export function settleUnits(s) {
  const report=garage(s);
  report.playerCharge=0;
  for (const t of teamsFor(s)) {
    const delta=round2((report.costs[t.id]||0)-(s.unitCharges?.[t.id]||0));
    if(t.id===s.teamId) {
      report.playerCharge=delta;
      s.cash=round2(s.cash-delta);
    }
    else if(delta) {
      const ai=s.aiTeams[t.id];
      ai.budget=round2((ai.budget??3)-delta);
    }
  }
  s.unitCharges=report.costs;
  return report;
}

// Advisory only. Never alter the player's qualifying times or race results.
export function startingGrid(order,drops={}) {
  const slots=[], normal=[], back=[];
  for (let i=order.length-1;i>=0;i--) {
    const id=order[i],p=drops[id]||0;
    if(p>15) back.unshift(id);
    else if(!p) normal.unshift(id);
    else {let j=i+p;while(slots[j])j--;slots[j]=id;}
  }
  for(const id of normal) {let j=0;while(slots[j])j++;slots[j]=id;}
  return slots.filter(Boolean).concat(back);
}
