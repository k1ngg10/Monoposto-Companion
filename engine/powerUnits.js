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

// Rebuild from saved events rather than mutating 144 counters on every visit.
// A seat retains its pool after a transfer. No cost is backdated to legacy races.
export function garage(s, until = 22, preview = true) {
  const seats={}, costs={}, reports=[], drops={};
  const current=seatMap(s);
  const past=Object.keys(s.results).map(Number).filter(n=>n<=until).sort((a,b)=>a-b);
  const next=(past.at(-1)||0)<22 ? (past.at(-1)||0)+1 : null;
  for (const seat of Object.values(current)) {
    const team=seat.split('.')[0];
    const pool=seats[seat]=elements.map(()=>({wear:[0],active:0}));
    for(const n of [...past,...(preview&&next?[next]:[])]) {
      const race=n===next?null:s.results[n];
      const drivers=race?.seats||current;
      const driver=Object.keys(drivers).find(id=>drivers[id]===seat);
      if(!driver) continue;
      const dnf=race?.entries[driver]===null;
      const cause=dnf ? (race.incidents?.[driver] || 'unknown') : null;
      const rand=key=>draw(s,seat,n,key);
      const chance={unknown:.32,crash:.37,heavy:.88,mechanical:1,electrical:1,other:0}[cause]||0;
      const damage=dnf && rand('impact')<chance;
      const weights= cause==='electrical'?[0,0,3,4,5,0]:isMechanical(cause)?[6,4,3,2,2,1]:[2,3,1,1,2,6];
      let victim=-1, high=-1;
      let penalty=0,fee=0;
      const installed=[];
      for (const [i,e] of elements.entries()) {
        const unit=pool[i], worn=unit.wear[unit.active]>=100;
        const option=s.fitOrders?.[n]?.[seat]?.[i];
        const spare=unit.wear.findIndex(w=>w<100);
        if(Number.isInteger(option)&&unit.wear[option]<100) unit.active=option;
        else if((n>1&&option==='new')||(worn&&spare<0)) {
          unit.active=unit.wear.push(0)-1;
          const excess=unit.wear.length-allowance(s,e);
          if(excess>0) {penalty+=excess===1?10:5;fee+=e.cost;}
          installed.push(e.code+' #'+unit.wear.length);
        } else if(worn) unit.active=spare;
        if(!race) continue;
        // One simulated weekend includes practice/qualifying. Short races
        // contribute less mileage, and retired cars run only part distance.
        const distance=clamp((race.laps||CALENDAR[n-1].laps)/CALENDAR[n-1].laps,0,1);
        const load=(.52+.48*distance)*(dnf?.67:1)*(race.wear?.[seat]||1);
        const rate=100*allowance(s,e)/22*(.79+.21*rand('rate'+i));
        unit.wear[unit.active]=Math.min(100,round2(unit.wear[unit.active]+load*rate));
        const score=weights[i]*(1+unit.wear[unit.active]/60)*rand('part'+i);
        if(score>high){high=score;victim=i;}
      }
      if(race && !race.seats) {fee=0;penalty=0;}
      if(fee && race) costs[team]=round2((costs[team]||0)+fee);
      if(penalty) (drops[n]??={})[driver]=penalty;
      let damageNote='';
      if(damage) {
        const u=pool[victim],before=u.wear[u.active];
        const writeOff=isMechanical(cause)||cause==='heavy'||rand('scrap')<.45;
        u.wear[u.active]=writeOff?100:Math.min(100,round2(before+25+rand('wear')*25));
        damageNote=elements[victim].code+' #'+(u.active+1)+(u.wear[u.active]>=100?' unusable · replace': ' inspected · '+Math.round(u.wear[u.active])+'% wear');
      }
      if(installed.length||dnf) reports.push({seat,driver,n,cause,damageNote,installed,penalty,fee:round2(fee),pending:!race});
    }
  }
  return {seats,costs,reports:reports.sort((a,b)=>b.n-a.n),next,drops};
}

export function settleUnits(s) {
  const report=garage(s);
  for (const t of teamsFor(s)) {
    const delta=round2((report.costs[t.id]||0)-(s.unitCharges?.[t.id]||0));
    if(t.id===s.teamId) s.cash=round2(s.cash-delta);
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
