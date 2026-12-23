import test from 'node:test';
import assert from 'node:assert/strict';
import { driversOfTeam, availableReserves, TEAM_POOL } from '../data/teamsAndDrivers.js?v=grid1';
import { sponsorsOfTeam, computeSponsorEconomy, SPONSOR_WEEKS, sponsorTarget } from '../data/sponsorsAndEngines.js?v=career3';
import { allowance, elements, garage, startingGrid, seatMap } from '../engine/powerUnits.js?v=career3';
import { resetYear, driverOutlook } from '../engine/career.js';
import { reviewRows, mergePositions, readTable } from '../engine/recognition.js';
import { glyphs } from '../data/glyphs.js';

let saved;
globalThis.localStorage={getItem:()=>null,setItem:(_,text)=>{saved=text;}};
const store=await import('../engine/store.js?v=career3');
const {logResult,constructorStandings}=await import('../engine/raceSimulator.js?v=career3');
const {computeSeason2Preview,tickAiTeamsRd}=await import('../engine/aiRdEngine.js?v=career3');
const {signDriverContract}=await import('../engine/driverMarketEngine.js?v=career3');

function career(seed=3456){
  const s=store.newSave({teamId:'porsche',ownerBg:'head-engineer',
    activeSponsors:sponsorsOfTeam('porsche').slice(0,2).map(x=>x.id)});
  s.seed=seed;
  return s;
}
const car=s=>driversOfTeam(s.teamId,s)[0];
const grid=s=>Object.fromEntries(s.roster.map((d,i)=>[d.id,i+1]));
function race(s,n,cause){
  const entries=grid(s),id=car(s).id;
  if(cause)entries[id]=null;
  return logResult(s,n,entries,'Dry',60,{incidents:{[id]:cause}});
}

test('all constructors offer three distinct funding choices with comparable returns at 11 goals',()=>{
  for(const {id} of TEAM_POOL){
    const board=sponsorsOfTeam(id);
    assert.deepEqual(board.map(sp=>sp.strategyTag),['UPFRONT','BALANCED','WEEKLY']);
    assert.equal(new Set(board.map(sp=>sp.id)).size,3);
    const totals=board.map(inactive=>{
      const pair=board.filter(sp=>sp!==inactive).map(sp=>sp.id);
      const deal=computeSponsorEconomy(id,pair);
      return deal.signingCashM+SPONSOR_WEEKS*deal.weeklyIncomeM+11*deal.goalPerRaceM;
    });
    assert.ok(Math.max(...totals)-Math.min(...totals)<.05,id);
  }
  assert.deepEqual([4,5,6].map(sponsorTarget),[14,10,5]);
});
test('legacy partners stay signed and a winter change pays exactly one signing bonus',()=>{
  const old=career();
  old.activeSponsors=['boss','tagheuer'];
  const s=store.importJSON(store.exportJSON());
  assert.deepEqual(s.activeSponsors,['boss','tagheuer']);
  for(let n=1;n<=22;n++)race(s,n);
  const before=s.cash,activeSponsors=['applemusic','boss'];
  const board=sponsorsOfTeam(s.teamId,s.activeSponsors).map(sp=>sp.id);
  const contracts=board.map(id=>computeSponsorEconomy(s.teamId,board.filter(x=>x!==id),board));
  assert.equal(new Set(contracts.map(c=>c.signingCashM)).size,3);
  store.startNextSeason(s,{activeSponsors,prizeBonusM:10});
  store.startNextSeason(s,{activeSponsors,prizeBonusM:10});
  assert.equal(s.season,2);
  assert.deepEqual(s.activeSponsors,activeSponsors);
  assert.equal(s.cash,Number((before+10+9.3).toFixed(2)));
  const next=store.importJSON(store.exportJSON());
  assert.deepEqual(next.sponsorBoard,board);
  assert.deepEqual(next.activeSponsors,activeSponsors);
  assert.equal(computeSponsorEconomy(next.teamId,next.activeSponsors,next.sponsorBoard).signingCashM,9.3);
});
test('heavy impacts vary from zero to three unique parts and legacy rounds keep one-hit inspections',()=>{
  const s=career(),seat=seatMap(s)[car(s).id];
  race(s,1,'heavy');
  const hits=()=>garage(s,1,false).reports.find(r=>r.seat===seat).damage;
  const counts=new Set(),codes=new Set();
  for(let seed=1;seed<=100;seed++){
    s.seed=seed;
    const damage=hits();
    counts.add(damage.length);
    assert.equal(new Set(damage.map(d=>d.code)).size,damage.length);
    if(damage.length)codes.add(damage[0].code);
  }
  assert.deepEqual(counts,new Set([0,1,2,3]));
  assert.deepEqual(codes,new Set(elements.map(e=>e.code)));
  delete s.results[1].damageModel;
  for(let seed=1;seed<=30;seed++){s.seed=seed;assert.ok(hits().length<=1);}
});
test('consecutive primary faults rotate and electrical damage stays in the electrical system',()=>{
  const s=career(),seat=seatMap(s)[car(s).id];
  for(let n=1;n<=22;n++)race(s,n,n<=11?'mechanical':'electrical');
  const reports=garage(s).reports.filter(r=>r.seat===seat&&r.cause);
  assert.equal(reports.length,22);
  for(const [i,r] of reports.entries()){
    assert.ok(r.damage.length>=1&&r.damage.length<=3);
    if(i)assert.notEqual(reports[i-1].damage[0].code,r.damage[0].code);
    if(r.cause==='electrical')assert.ok(r.damage.every(d=>['CE','MGU-K','ES'].includes(d.code)));
  }
});
test('an eight-row GP import and two manual position changes survive a save and correction',()=>{
  const s=career(),order=grid(s);
  const rows=Object.keys(order).slice(2,10).map((id,i)=>({id,position:i+1}));
  const draft=mergePositions(order,rows);
  const [a,b]=Object.keys(order).slice(-2);
  [draft[a],draft[b]]=[draft[b],draft[a]];
  assert.equal(new Set(Object.values(draft)).size,24);
  logResult(s,1,draft,'Dry',60);
  const cash=s.cash;
  logResult(s,1,draft,'Dry',60);
  assert.equal(s.cash,cash);
  assert.deepEqual(store.importJSON(store.exportJSON()).results[1].entries,draft);
});
test('electrical failures inspect an electrical component and never punish driver form',()=>{
  const s=career(),id=car(s).id,seat=seatMap(s)[id];
  for(let n=1;n<=3;n++)race(s,n,'electrical');
  const a=garage(s);
  const log=a.reports.filter(r=>r.seat===seat&&r.cause);
  assert.equal(log.length,3);
  assert.ok(log.every(r=>/^(CE|MGU-K|ES) #\d+ unusable/.test(r.damageNote)));
  assert.equal(s.driverStats[id].speedDelta,0);
  assert.equal(driverOutlook(s,car(s)).starts,0);
  const cash=s.cash;
  race(s,3,'electrical');
  assert.deepEqual(garage(s),a);
  assert.equal(s.cash,cash);
  assert.deepEqual(garage(store.importJSON(store.exportJSON())),a);
});

test('crashes need not destroy an engine and correcting the incident replays subsequent wear',()=>{
  const s=career(),id=car(s).id,seat=seatMap(s)[id];
  race(s,1,'mechanical');race(s,2);
  assert.equal(garage(s,22,false).seats[seat].filter(u=>u.wear.length===2).length,1);
  race(s,1,'other');
  assert.ok(garage(s,22,false).seats[seat].every(u=>u.wear.length===1));
  const outcomes=new Set();
  for(let i=10;i<30;i++){
    const trial=career(i);
    outcomes.add(!!race(trial,1,'crash').units.reports.find(r=>r.seat===seat).damageNote);
  }
  assert.equal(outcomes.size,2);
});
test('each component has its own grid penalties, paid once on use and never on a spare',()=>{
  const s=career(),id=car(s).id,seat=seatMap(s)[id];
  assert.deepEqual(elements.map(e=>allowance(s,e)),[4,4,3,3,3,4]);
  s.fitOrders={};
  for(let i=1;i<=6;i++){
    if(i>1)s.fitOrders[i]={[seat]:{0:'new',1:'new'}};
    const pending=garage(s);
    assert.equal(pending.drops[i]?.[id]||0,i<=4?0:i===5?20:10);
    const before=s.cash;
    const out=race(s,i);
    assert.equal(s.cash,Number((before+out.rewards.totalCashM-(i<=4?0:.88)).toFixed(2)));
  }
  assert.equal(s.unitCharges.porsche,1.76);
  const cash=s.cash;
  race(s,6);
  assert.equal(s.cash,cash);
  s.fitOrders[7]={[seat]:{0:0}};
  assert.equal(garage(s).seats[seat][0].active,0);
  race(s,7);
  assert.equal(s.unitCharges.porsche,1.76);
  assert.equal(garage(s).seats['porsche.1'][0].wear.length,2);
  const original=Object.keys(grid(s));
  const classified=startingGrid(original,{[original[0]]:10,[original[1]]:20});
  assert.equal(classified[10],original[0]);
  assert.equal(classified.at(-1),original[1]);
  assert.equal(new Set(classified).size,24);
});
test('replacement driver inherits the seat but never the old driver’s points',()=>{
  const s=career(),old=car(s);
  for(let n=1;n<=12;n++)race(s,n,n===12?'electrical':null);
  const original=grid(s),before=constructorStandings(s),snapshot=garage(s).seats['porsche.0'];
  s.cash=100;s.fanRating=100;
  const reserve=availableReserves(s)[0];
  assert.ok(signDriverContract(s,reserve.id,old.id).ok);
  assert.equal(car(s).id,reserve.id);
  assert.deepEqual(garage(s).seats['porsche.0'],snapshot);
  assert.deepEqual(constructorStandings(s),before);
  assert.equal(s.points[reserve.id]||0,0);
  logResult(s,1,original,'Dry',60);
  assert.deepEqual(constructorStandings(s),before);
  assert.ok(store.seasonSummary(s).table.some(d=>d.id===old.id));
  assert.deepEqual(store.importJSON(store.exportJSON()),s);
});
test('constructors fund separate projects, with stable reloads and different career seeds',()=>{
  const a=career(), b=structuredClone(a), c=career(77);
  for(const s of [a,b,c]){
    tickAiTeamsRd(s);
    assert.equal(s.teamDp.mercedes,0);
    assert.ok(s.aiTeams.mercedes.project);
    for(let n=0;n<36;n++)tickAiTeamsRd(s);
    assert.ok(Object.values(s.aiTeams).some(x=>x.failures));
    assert.ok(Object.values(s.aiTeams).some(x=>x.builds>2));
  }
  assert.deepEqual(a.teamDp,b.teamDp);
  assert.notDeepEqual(a.teamDp,c.teamDp);
});
test('repeated winters archive every round, honour research and avoid slider saturation',()=>{
  let s=career();
  assert.equal(resetYear(2029),false);
  assert.equal(resetYear(2030),true);
  assert.equal(resetYear(2034),true);
  const leaders=new Set();
  for(let year=2026;year<=2034;year++){
    for(let n=1;n<=22;n++){
      tickAiTeamsRd(s);tickAiTeamsRd(s);
      race(s,n);
    }
    const preview=computeSeason2Preview(s);
    assert.deepEqual(computeSeason2Preview(s),preview);
    if(year===2029){
      const research=structuredClone(s);research.nextSeasonDpBank=90;
      const launch=grid=>grid.find(r=>r.team.id===s.teamId).nextStartPower;
      assert.ok(launch(computeSeason2Preview(research))>launch(preview));
    }
    leaders.add(preview[0].team.id);
    store.startNextSeason(s);
    assert.equal(s.seasonHistory.at(-1).year,year);
    assert.ok(s.seasonHistory.at(-1).teams.every(t=>t.history.length===22));
    assert.equal(s.season,year-2024);
    assert.deepEqual(elements.map(e=>allowance(s,e)),[3,3,2,2,2,3]);
    assert.ok(preview.every(t=>s.seasonStartPower[t.team.id]===t.nextStartPower && t.nextStartPower<=7.95));
    assert.ok(s.roster.every(d=>store.driverLiveStats(d.id,s).risk>=6));
    assert.equal(garage(s).reports.length,0);
    s=store.importJSON(store.exportJSON());
  }
  assert.ok(leaders.size>=2);
  assert.ok(s.roster.some(d=>d.id.startsWith('GEN')));
  assert.ok(s.seasonHistory.some(a=>a.changes.some(c=>c.includes('speed'))));
});
test('failed winter persistence leaves the completed championship recoverable',t=>{
  const s=career();
  for(let n=1;n<=22;n++)race(s,n);
  store.save();
  const original=structuredClone(s),previous=saved;
  t.mock.method(localStorage,'setItem',()=>{throw new Error('full');});
  store.startNextSeason(s);
  assert.equal(saved,previous);
  assert.deepEqual(s,original);
});
test('malformed new save fields are rejected without overwriting the current save',()=>{
  const s=career();
  race(s,1);
  store.save();
  const original=saved;
  for(const change of [{sponsorBoard:'invalid'},{results:{1:{entries:{},rewards:{sponsorGoalCashM:'oops'}}}},
    {fitOrders:{2:{'porsche.0':{0:-1}}}},
    {seasonHistory:[{season:1,teams:[null]}]},{unitCharges:{porsche:'9'}},
    {aiTeams:{porsche:{project:{size:0}}}},{results:{1:{entries:{},seats:{BAD:7}}}}]){
    assert.throws(()=>store.importJSON(JSON.stringify({...s,...change})));
    assert.equal(saved,original);
  }
});
test('overlap, conflicting rows and partial grids remain reviewable',()=>{
  const a={position:2,id:'ANT',time:'1:19.302'},b={position:1,id:'VER',time:'1:19.100'};
  assert.equal(reviewRows([a,b,{...a}]).length,2);
  const rows=reviewRows([a,{...a,id:'NOR'}]);
  assert.ok(rows.every(r=>r.conflict));
  const input={NOR:1,ANT:3,VER:2,ALO:4};
  assert.throws(()=>mergePositions(input,rows));
  assert.deepEqual(mergePositions(input,[a,b]),{VER:1,ANT:2,NOR:3,ALO:4});
  assert.equal(input.NOR,1);
  assert.deepEqual(readTable({width:320,height:150,data:new Uint8Array(320*150*4)},career().roster,true),[]);
});

// Synthetic lower-table capture using normalized alphabet samples, no player image.
test('scan a lower standings row and identify a DNF in the GP column',()=>{
  const width=1536,height=691,data=new Uint8Array(width*height*4);
  function write(x,word){
    for(const c of word){
      const bits=Array.from(glyphs[c][0],v=>parseInt(v,16).toString(2).padStart(4,'0')).join('');
      for(let i=0;i<120;i++)if(bits[i]==='1'){
        const p=4*((300+Math.floor(i/10))*width+x+i%10);
        data.fill(255,p,p+4);
      }
      x+=12;
    }
  }
  write(140,'14');write(180,'LANDONORRIS');write(1340,'DNF');
  const [r]=readTable({data,width,height},career().roster,false);
  assert.equal(r.id,'NOR');
  assert.equal(r.position,14);
  assert.equal(r.time,'DNF');
});
