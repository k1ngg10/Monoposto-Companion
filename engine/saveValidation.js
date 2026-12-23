// Version 1 saves can come from disk or the browser. Validate both before
// migration, which looks up IDs and calculates derived fields.
import { causes } from './powerUnits.js?v=career3';
import { driverIdAllowed, checkGrid } from './grid.js?v=career3';
import { DRIVERS, TEAMS, teamById } from '../data/teamsAndDrivers.js?v=grid1';
import { CALENDAR } from '../data/calendar2026.js?v=20261022m';
import { partById } from '../data/partsCatalog.js?v=20261022m';

const record = value => value !== null && typeof value === 'object' && !Array.isArray(value);
const validDate = value => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value)
  && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().startsWith(value);
const roundIds = new Set(CALENDAR.map(r => String(r.round)));

function check(ok) {
  if (!ok) throw new Error('Invalid or incompatible championship save.');
}

// Only lap times and finishing notes are free text. Those fields are assigned
// via input.value and textContent. Other strings feed existing HTML templates.
function checkFields(value, path = []) {
  check(path.length <= 32);
  if (typeof value === 'number') check(Number.isFinite(value));
  if (typeof value === 'string') {
    const [section, round, key, id] = path;
    const note = path.length === 4 && roundIds.has(round) && driverIdAllowed(id)
      && ((section === 'results' && key === 'gaps') ||
          (['qualifying', 'quali'].includes(section) && key === 'times'));
    check(note || !/[<"]/.test(value));
  }
  if (!value || typeof value !== 'object') return;
  for (const [key, child] of Object.entries(value)) {
    check(!/[<"]/.test(key) && !['__proto__', 'prototype', 'constructor'].includes(key));
    checkFields(child, [...path, key]);
  }
}

export function parseSave(text) {
  const s = JSON.parse(text);
  check(record(s) && s.version === 1 && teamById(s.teamId) && validDate(s.date));
  checkFields(s);
  check([s.cash, s.rp, s.fanRating].every(Number.isFinite));
  check(record(s.results) && record(s.points) && record(s.parts) && Array.isArray(s.tasks));
  for (const key of ['staff', 'facilities', 'facilityNodes', 'qualifying', 'quali',
    'driverStats', 'aiTeams', 'teamDp', 'seasonStartPower', 'specEffects', 'monopostoSynced']) {
    if (key in s) check(record(s[key]));
  }
  for (const key of ['ledger', 'seasonHistory', 'atrHistory', 'contractMoves', 'activeSponsors']) {
    if (key in s) check(Array.isArray(s[key]));
  }
  for (const key of ['points', 'teamDp', 'seasonStartPower', 'staff']) {
    check(Object.values(s[key] ?? {}).every(Number.isFinite));
  }
  for (const key of ['dpTotal', 'puCost', 'signingCash', 'season', 'nextSeasonDpBank']) {
    if (key in s) check(Number.isFinite(s[key]));
  }
  for (const key of ['parts', 'driverStats', 'aiTeams', 'contractMoves']) {
    check(Object.values(s[key] ?? {}).every(record));
  }
  if ('sponsorBoard' in s) check(Array.isArray(s.sponsorBoard) && s.sponsorBoard.length===3
    && s.sponsorBoard.every(id=>typeof id==='string') && new Set(s.sponsorBoard).size===3);
  if ('season' in s) check(Number.isSafeInteger(s.season) && s.season>0);
  if ('seed' in s) check(Number.isSafeInteger(s.seed));
  if ('unitCharges' in s) check(record(s.unitCharges)&&Object.values(s.unitCharges).every(Number.isFinite));
  const validSeat=seat=>typeof seat==='string'&&/^[a-z0-9_-]+\.[01]$/i.test(seat)&&teamById(seat.split('.')[0]);
  if ('fitOrders' in s) {
    check(record(s.fitOrders));
    for(const [round,plans] of Object.entries(s.fitOrders)){
      check(roundIds.has(round)&&record(plans));
      for(const [seat,plan] of Object.entries(plans)){
        check(validSeat(seat)&&record(plan));
        for(const [i,v] of Object.entries(plan))check(/^[0-5]$/.test(i)&&(v==='new'||Number.isInteger(v)&&v>=0&&v<22));
      }
    }
  }
  if ('formerDrivers' in s) {
    check(record(s.formerDrivers));
    for(const [id,d] of Object.entries(s.formerDrivers))check(record(d)&&id===d.id&&driverIdAllowed(id)&&teamById(d.team)
      && typeof d.first==='string'&&typeof d.last==='string'&&typeof d.name==='string'&&[d.speed,d.risk,d.no].every(Number.isFinite));
  }
  for(const a of s.seasonHistory??[]){
    check(record(a)&&Number.isInteger(a.season));
    if(a.changes!=null)check(Array.isArray(a.changes)&&a.changes.every(x=>typeof x==='string'));
    if(a.teams!=null){
      check(Array.isArray(a.teams)&&Array.isArray(a.table)&&a.table.every(record));
      for(const t of a.teams)check(record(t)&&teamById(t.id)&&Number.isFinite(t.start)&&Number.isFinite(t.end)
        &&Array.isArray(t.history)&&t.history.length<=22&&t.history.every(n=>n===null||Number.isFinite(n)));
    }
  }
  for (const ai of Object.values(s.aiTeams ?? {})) {
    if(ai.project!=null)check(record(ai.project)&&typeof ai.project.name==='string'&&
      ['Attack','Standard','Durability'].includes(ai.project.kind)&&Number.isFinite(ai.project.size)&&ai.project.size>0&&
      Number.isFinite(ai.project.done));
    for (const key of ['week','budget','rate','reliability','builds','failures','atrMult', 'weeklyDpBase', 'upgradeProg', 'nextSeasonDpBank']) {
      if (key in ai) check(Number.isFinite(ai[key]));
    }
  }
  if ('grid' in s) checkGrid(s.grid, s.roster, s.teamId);
  else check(TEAMS.some(t => t.id === s.teamId));
  if (s.roster != null) {
    check(Array.isArray(s.roster) && s.roster.length === DRIVERS.length);
    check(s.roster.every(d => record(d) && driverIdAllowed(d.id) && typeof d.name === 'string'
      && typeof d.last === 'string' && (d.age==null || Number.isFinite(d.age)) && Number.isFinite(d.speed) && Number.isFinite(d.risk)));
    check(new Set(s.roster.map(d => d.id)).size === DRIVERS.length);
    if (!s.grid) check(TEAMS.every(t => s.roster.filter(d => d.team === t.id).length === 2));
  }
  for (const task of s.tasks) {
    check(record(task) && validDate(task.due));
    if (task.started != null) check(validDate(task.started));
    if (task.kind === 'facility') check(typeof (task.nodeId || task.facilityId) === 'string');
    else check(['research', 'manufacture'].includes(task.kind) &&
      Number.isInteger(task.spec) && partById(task.partId)?.steps[task.spec - 1]);
  }
  for (const [round, race] of Object.entries(s.results)) {
    check(roundIds.has(round) && record(race) && record(race.entries));
    check(Object.values(race.entries).every(p => p === null ||
      (Number.isInteger(p) && p >= 1 && p <= DRIVERS.length)));
    if(race.damageModel!=null)check(race.damageModel===1||race.damageModel===2);
    if(race.seats!=null){
      check(record(race.seats)&&new Set(Object.values(race.seats)).size===24&&Object.keys(race.seats).length===24);
      for(const [id,seat] of Object.entries(race.seats))check(driverIdAllowed(id)&&validSeat(seat));
    }
    if(race.incidents!=null)check(record(race.incidents)&&Object.values(race.incidents).every(c=>Object.hasOwn(causes,c)));
    for(const key of ['wear','power'])if(key in race)check(record(race[key])&&Object.values(race[key]).every(Number.isFinite));
    if (race.rewards) check(record(race.rewards) && ['totalCashM', 'totalRp', 'fanDelta', 'sponsorQuoteM', 'sponsorGoalCashM']
      .every(k => Number.isFinite(race.rewards[k] ?? 0)));
  }
  // Older builds used "quali". Never let an older result mask an edited grid.
  s.qualifying = { ...s.quali, ...s.qualifying };
  delete s.quali;
  for (const [round, q] of Object.entries(s.qualifying)) {
    check(roundIds.has(round) && record(q));
    if (q.order != null) check(Array.isArray(q.order) && q.order.every(id => driverIdAllowed(id)));
  }
  s.ledger ??= [];
  s.dpTotal ??= 0;
  s.staff ??= {};
  s.facilities ??= {};
  return s;
}
