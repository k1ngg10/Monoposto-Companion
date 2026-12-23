import { draw, year, round2, evolveGrid } from './career.js';
import { ATR_SCALE_BY_POS } from './aiRdEngine.js?v=career3';
import { constructorStandings, driverStandings } from './raceSimulator.js?v=career3';
// STORE — the live save state. Single source of truth for the career.
// Persists to localStorage; JSON export/import for backup (SPEC §1).
import { checkGrid } from "./grid.js?v=career3";
import { TEAMS, teamsFor, DRIVER_POOL, DRIVERS, RESERVE_DRIVERS, teamById, tierOf, ENTRY_TIERS, driversOfTeam, driverById, activeDrivers } from '../data/teamsAndDrivers.js?v=grid1';
import { computeSponsorEconomy, puContractCost, puById, sponsorPair, sponsorsOfTeam } from '../data/sponsorsAndEngines.js?v=career3';
import { initialFacilityNodes, syncLegacyFacilities, allFacilityNodes, hasFacilityNode } from '../data/facilitiesCatalog.js?v=20261218a';
import { initialPartsState, partById } from '../data/partsCatalog.js?v=20261022m';
import { ensureAiState, computeSeason2Preview } from './aiRdEngine.js?v=career3';
import { parseSave } from './saveValidation.js?v=career3';

const KEY = 'monoposto-companion-save-v1';
let unreadableSave = null;
let storageWarning = false;

export const CASH_RESERVE_PRESETS = {
  none:        { id: 'none',        label: 'None',        cashM: 0,    desc: '+$0.00M — Start strictly with your Day 1 Sponsor Signing Cash minus Power Unit cost.' },
  some:        { id: 'some',        label: 'Some',        cashM: 5.0,  desc: '+$5.00M extra cash reserve added to your Day 1 bank balance.' },
  significant: { id: 'significant', label: 'Significant', cashM: 12.0, desc: '+$12.00M extra cash reserve added to your Day 1 bank balance.' }
};

export const FACILITY_BASELINE_PRESETS = {
  basic:     { id: 'basic',     label: 'Basic (Phase 1)',     phase: 1, weeklyRp: 113, costWkK: 287, desc: 'All 3 HQ branches start at Phase 1 (0 sub-upgrades built · ~113 RP/wk · $287k/wk cost).' },
  advanced:  { id: 'advanced',  label: 'Advanced (Phase 2)',  phase: 2, weeklyRp: 216, costWkK: 459, desc: 'Phase 1 100% completed across all 3 branches → starts at Phase 2 (~216 RP/wk · $459k/wk cost).' },
  extensive: { id: 'extensive', label: 'Extensive (Phase 3)', phase: 3, weeklyRp: 305, costWkK: 602, desc: 'Phases 1 & 2 100% completed across all 3 branches → starts at Phase 3 (~305 RP/wk · $602k/wk cost).' }
};

export function ensureDriverAndSyncState(s) {
  if (!s || typeof s !== 'object') return;
  ensureAiState(s);
  if (!s.qualifying || typeof s.qualifying !== 'object') s.qualifying = {};
  if (!s.driverStats || typeof s.driverStats !== 'object') s.driverStats = {};
  if (!s.specEffects || typeof s.specEffects !== 'object') {
    s.specEffects = { car1: null, car2: null };
  }

  // Ensure live roster inherits pedigree, titles, and tenureYears from canon DRIVERS
  if (Array.isArray(s.roster)) {
    for (const r of s.roster) {
      const canon = DRIVER_POOL.find(d => d.id === r.id);
      if (canon) {
        if (!r.pedigree) r.pedigree = canon.pedigree || 'established';
        if (typeof r.titles !== 'number') r.titles = canon.titles || 0;
        if (typeof r.tenureYears !== 'number') r.tenureYears = canon.tenureYears || 1;
      }
    }
  }

  const allDrv = [...activeDrivers(s), ...RESERVE_DRIVERS];
  for (const d of allDrv) {
    if (!s.driverStats[d.id]) {
      s.driverStats[d.id] = {
        baseSpeed: d.speed,
        baseRisk: d.risk,
        speedDelta: 0,
        riskDelta: 0,
        speedReason: '',
        riskReason: '',
        cooldownRaces: 0
      };
    }
  }

  if (!s.monopostoSynced || typeof s.monopostoSynced !== 'object') {
    s.monopostoSynced = { teams: {}, drivers: {} };
    for (const t of teamsFor(s)) {
      s.monopostoSynced.teams[t.id] = teamMonopostoPower(t.id, s);
    }
    for (const d of activeDrivers(s)) {
      const live = driverLiveStats(d.id, s);
      s.monopostoSynced.drivers[d.id] = { speed: live.speed, risk: live.risk };
    }
  } else {
    if (!s.monopostoSynced.teams) s.monopostoSynced.teams = {};
    if (!s.monopostoSynced.drivers) s.monopostoSynced.drivers = {};
    for (const t of teamsFor(s)) {
      if (typeof s.monopostoSynced.teams[t.id] !== 'number') {
        s.monopostoSynced.teams[t.id] = t.carPower;
      }
    }
    for (const d of activeDrivers(s)) {
      if (!s.monopostoSynced.drivers[d.id]) {
        s.monopostoSynced.drivers[d.id] = { speed: d.speed, risk: d.risk };
      }
    }
  }
}

function migrate(s) {
  if (!s || typeof s !== 'object' || !s.teamId) return s;
  s.roster ??= DRIVERS.map(d=>({...d}));
  // Legacy careers have no random key. Their simulated past must be stable
  // even when reloading before the next save.
  s.seed??=Array.from(s.teamId).reduce((n,c)=>Math.imul(n,31)+c.charCodeAt(0)|0,2026);
  s.activeSponsors=sponsorPair(s.teamId,s.activeSponsors,s.sponsorBoard);
  if (typeof s.puCost === 'undefined') {
    const team = teamById(s.teamId);
    const pu = puById(s.puId || team?.pu);
    const spEcon = computeSponsorEconomy(s.teamId, s.activeSponsors, s.sponsorBoard);
    const cost = puContractCost(team, pu);
    s.signingCash = spEcon.signingCashM;
    s.puCost = cost;
  }
  if (!s.facilityNodes || typeof s.facilityNodes !== 'object') {
    const wt = s.facilities?.windtunnel || 1;
    const lvl = wt >= 3 ? 'extensive' : wt === 2 ? 'advanced' : 'basic';
    s.facilityNodes = initialFacilityNodes(lvl);
    syncLegacyFacilities(s);
  }
  if (s.parts && typeof s.parts === 'object') {
    for (const [, p] of Object.entries(s.parts)) {
      if (typeof p.car1 === 'undefined') {
        const res = p.researched || 0;
        const copies = p.copies || 0;
        p.car1 = copies >= 1 ? res : 0;
        p.car2 = copies >= 2 ? res : 0;
      }
    }
  }
  ensureDriverAndSyncState(s);
  return s;
}

function warnStorage() {
  if (storageWarning) return;
  storageWarning = true;
  globalThis.alert?.('Browser storage is unavailable or full. Export your save before leaving this tab.');
}

function load() {
  let raw;
  try { raw = localStorage.getItem(KEY); }
  catch { warnStorage(); return null; }
  if (raw === null) return null;
  try { return migrate(parseSave(raw)); }
  catch {
    // Preserve the original bytes and offer a recovery download.
    unreadableSave = raw;
    return null;
  }
}

function persist() {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
    storageWarning = false;
    return true;
  } catch { warnStorage(); return false; }
}

export function recoveryJSON() { return unreadableSave; }

let state = load();

export function getState() { return state; }
export function hasSave() { return !!state; }

export function newSave({
  teamId,
  grid = TEAMS.map(t => t.id),
  roster = DRIVERS,
  ownerBg,
  activeSponsors,
  puId,
  facilityBaseline = 'basic',
  carDevBaseline = 'none',
  cashBaseline = 'none'
}) {
  checkGrid(grid, roster, teamId);
  const team = teamById(teamId);
  const tier = ENTRY_TIERS[tierOf(team)];
  const resolvedPuId = team.works ? team.pu : (puId || team.pu);
  const pu = puById(resolvedPuId);
  activeSponsors=sponsorPair(teamId,activeSponsors);
  const spEcon = computeSponsorEconomy(teamId, activeSponsors);
  const signingCash = spEcon.signingCashM;
  const puCost = puContractCost(team, pu);
  const reserveCash = CASH_RESERVE_PRESETS[cashBaseline]?.cashM || 0;
  const startingCash = +(signingCash - puCost + reserveCash).toFixed(2);

  const facilityNodes = initialFacilityNodes(facilityBaseline);
  const { parts, dpTotal } = initialPartsState(carDevBaseline);

  // Sum any initial Fan Rating boosts from pre-completed corporate sub-upgrades.
  let fanBonus = 0;
  for (const n of allFacilityNodes()) {
    if (facilityNodes[n.id] && n.fanBonus) fanBonus += n.fanBonus;
  }

  const seasonStartPower = {};
  for (const t of teamsFor({ grid })) seasonStartPower[t.id] = t.carPower;

  state = {
    version: 1,
    season: 1,
    seasonHistory: [],
    seasonStartPower,
    teamId,
    ownerBg,
    puId: resolvedPuId,
    signingCash,
    puCost,
    reserveCash,
    facilityBaseline,
    carDevBaseline,
    cashBaseline,
    activeSponsors,                       // exactly 2 sponsor ids (objective cards)
    date: '2026-02-20',                   // pre-season start
    cash: startingCash,                   // 30% signing bucket minus customer PU cost + cash reserve
    rp: tier.rp,
    fanRating: Math.min(100, tier.fan + fanBonus),
    facilityNodes,                        // nodeId -> true
    facilities: { ...tier.facilities },   // synced legacy facility phase map
    staff: {},                            // staffId -> tier owned
    parts,                                // partId -> { researched, car1, car2, copies, dpAppliedFor, dpCredited, breakthrough }
    specEffects: { car1: null, car2: null }, // active temporary spec upgrade correlation effects & race depletion counters
    tasks: [],                            // background queue (research | manufacture | facility)
    qualifying: {},                       // round -> { skipped, gridOnly, order, times }
    results: {},                          // round -> { entries, gaps, fastestLap, conditions, laps, rewards }
    points: {},                           // driverId -> championship points
    dpTotal,                              // accumulated Development Progress (player team)
    teamDp: {},                           // teamId -> accumulated DP (AI teams)
    regFocus: 'current',                  // 'current' | 'balanced' | 'next' (R16-R22 regulation split)
    nextSeasonDpBank: 0,                  // banked next-season spec protection DP
    grid: [...grid],
    roster: roster.map(d => ({ ...d })), // live 24-driver roster (supports contract window signings)
    contractMoves: [],                    // log of contract window transfers/signings
    lastPriorityDriverId: null,           // tracks #1 priority driver for revert notice when cars equalize
    equalizedRevertDriverId: null,        // set when cars equalize after a priority split
    activeFeedEvents: [],                 // current day/week ephemeral HQ notifications
    puUsed: 1,
    ledger: []                            // append-only audit trail
  };
  syncLegacyFacilities(state);
  ensureDriverAndSyncState(state);

  // Sync initial starting baseline to monopostoSynced
  state.monopostoSynced = { teams: {}, drivers: {} };
  for (const t of teamsFor(state)) {
    state.monopostoSynced.teams[t.id] = t.carPower;
  }
  for (const d of activeDrivers(state)) {
    state.monopostoSynced.drivers[d.id] = { speed: d.speed, risk: d.risk };
  }

  log('save-created', {
    team: team.name,
    signingCash,
    pu: pu ? pu.name : resolvedPuId,
    puCost,
    reserveCash,
    startingCash,
    facilityBaseline,
    carDevBaseline,
    dpTotal
  });
  persist();
  return state;
}

export function save() { return persist(); }
export function wipe() {
  try { localStorage.removeItem(KEY); }
  catch {
    globalThis.alert?.('Could not delete the stored championship.');
    return false;
  }
  state = null;
  unreadableSave = null;
  return true;
}
export function log(type, detail = {}) {
  if (!state) return;
  state.ledger.push({ date: state.date, type, ...detail });
}

// Derived values -------------------------------------------------------------
export function playerTeam(s = state) { return teamById(s.teamId); }

export function teamSeasonStartPower(teamId, s = state) {
  const t = teamById(teamId);
  if (!t) return 4.0;
  return (s?.seasonStartPower && typeof s.seasonStartPower[teamId] === 'number')
    ? s.seasonStartPower[teamId]
    : t.carPower;
}

export function teamTruePower(teamId, s = state) {
  if (!s) return teamById(teamId)?.carPower || 4.0;
  const startBase = teamSeasonStartPower(teamId, s);
  const dp = teamId === s.teamId
    ? (s.dpTotal || 0)
    : ((s.teamDp && s.teamDp[teamId]) || 0);
  return +Math.min(10.0, startBase + dp / 100).toFixed(2);
}

export function teamMonopostoPower(teamId, s = state) {
  return Math.min(10, Math.max(1, Math.floor(teamTruePower(teamId, s))));
}

export function truePower(s = state) {           // fractional truth; Monoposto gets the floor
  return teamTruePower(s.teamId, s);
}
export function monopostoPower(s = state) { return teamMonopostoPower(s.teamId, s); }

// Counts fitted upgrades on Car #1 vs Car #2 and evaluates active temporary Spec Upgrade
// Correlation effects (optimal temporary surge for 1-2 races on lower teams / 2-3 on higher teams,
// steady chassis DP, or 1-race problematic track correlation issue).
export function driverPriorityStatus(s = state) {
  if (!s) return null;
  ensureDriverAndSyncState(s);
  const [d1, d2] = driversOfTeam(s.teamId, s);
  let car1Upgrades = 0, car2Upgrades = 0;
  for (const p of Object.values(s.parts || {})) {
    car1Upgrades += (p.car1 || 0);
    car2Upgrades += (p.car2 || 0);
  }
  const diff = car1Upgrades - car2Upgrades;
  const eff1 = s.specEffects?.car1 && s.specEffects.car1.racesLeft > 0 ? s.specEffects.car1 : null;
  const eff2 = s.specEffects?.car2 && s.specEffects.car2.racesLeft > 0 ? s.specEffects.car2 : null;

  let priorityDriver = null;
  let priorityCar = null;
  if (eff1 && eff1.speedMod > 0 && (!eff2 || eff2.speedMod <= 0)) {
    priorityDriver = d1;
    priorityCar = 1;
  } else if (eff2 && eff2.speedMod > 0 && (!eff1 || eff1.speedMod <= 0)) {
    priorityDriver = d2;
    priorityCar = 2;
  } else if (diff > 0 && eff1 && eff1.speedMod > 0) {
    priorityDriver = d1;
    priorityCar = 1;
  } else if (diff < 0 && eff2 && eff2.speedMod > 0) {
    priorityDriver = d2;
    priorityCar = 2;
  }

  const d1Mod = Math.max(-1, Math.min(1, (s.driverStats?.[d1?.id]?.speedDelta || 0) + (eff1?.speedMod || 0)));
  const d2Mod = Math.max(-1, Math.min(1, (s.driverStats?.[d2?.id]?.speedDelta || 0) + (eff2?.speedMod || 0)));
  const d1EffectiveSpeed = Math.min(9, Math.max(1, (d1?.speed || 7) + d1Mod));
  const d2EffectiveSpeed = Math.min(9, Math.max(1, (d2?.speed || 7) + d2Mod));
  const revertDriver = (!priorityDriver && s.equalizedRevertDriverId)
    ? driverById(s.equalizedRevertDriverId, s)
    : null;

  return {
    d1, d2,
    car1Upgrades,
    car2Upgrades,
    diff: Math.abs(diff),
    eff1,
    eff2,
    priorityDriver,
    priorityCar,
    d1EffectiveSpeed,
    d2EffectiveSpeed,
    revertDriver
  };
}

// Computes live Monoposto Speed (1-10) and Risk (1-10) for any of the 24 drivers.
// Enforces non-stacking cap so no team/driver can suddenly jump +2/+3 to Speed 8-10 from 1-2 upgrades,
// and applies temporary Spec Upgrade Track Correlation effects (which deplete after 1-2 races for lower teams, 2-3 for top teams).
export function driverLiveStats(driverId, s = state) {
  const drv = driverById(driverId, s);
  if (!drv) return { speed: 7, risk: 6, baseSpeed: 7, baseRisk: 6, isPriority: false, specEffect: null, speedReason: '', riskReason: '' };
  ensureDriverAndSyncState(s);
  const st = s.driverStats[driverId] || { baseSpeed: drv.speed, baseRisk: drv.risk, speedDelta: 0, riskDelta: 0, speedReason: '', riskReason: '' };
  const baseSpeed = st.baseSpeed || drv.speed;
  const baseRisk = st.baseRisk || drv.risk;

  let formDelta = st.speedDelta || 0;
  let specMod = 0;
  let specEffect = null;
  let reasons = [];
  if (st.speedReason) reasons.push(st.speedReason);

  if (drv.team === s.teamId) {
    const [d1, d2] = driversOfTeam(s.teamId, s);
    const carSlot = d1 && d1.id === drv.id ? 'car1' : (d2 && d2.id === drv.id ? 'car2' : null);
    const eff = carSlot && s.specEffects?.[carSlot];
    if (eff && eff.racesLeft > 0) {
      specEffect = eff;
      specMod = eff.speedMod || 0;
      if (specMod > 0) {
        reasons.push(`${eff.partName} Spec Surge (+1 SPD · ${eff.racesLeft} race${eff.racesLeft === 1 ? '' : 's'} left before rivals catch up)`);
      } else if (specMod < 0) {
        reasons.push(`${eff.partName} Track Correlation Issue (−1 SPD for ${eff.racesLeft} race while engineers recalibrate)`);
      }
    }
  }

  // Strictly clamp combined Speed modifier to [-1, +1] so upgrades + streaks never stack to runaway +2/+3 jumps
  const combinedDelta = Math.max(-1, Math.min(1, formDelta + specMod));
  let speed = Math.min(9, Math.max(1, baseSpeed + combinedDelta));
  if (baseSpeed >= 9 && combinedDelta >= 0) speed = baseSpeed; // Only base-9 champions hold 9

  const floor = driverId.startsWith('USR') ? Math.min(6,baseRisk) : 6;
  let risk = Math.max(floor,baseRisk) + (st.riskDelta || 0);
  let riskReason = st.riskReason || (baseRisk<floor?'AI overtaking minimum':'');
  if (drv.team === s.teamId && hasFacilityNode(s, 'per_p3_sim3')) {
    risk -= 1;
    riskReason = riskReason ? `${riskReason} · Digital Twin Sim (−1)` : 'Digital Twin Simulator (−1 RSK)';
  }
  // Low custom ratings remain available to drivers created by the player.
  if(risk<floor)riskReason='AI overtaking minimum';
  risk = Math.min(10, Math.max(floor, risk));

  return {
    driver: drv,
    speed,
    risk,
    baseSpeed,
    baseRisk,
    speedDelta: speed - baseSpeed,
    riskDelta: risk - baseRisk,
    isPriority: specMod > 0,
    specEffect,
    speedReason: reasons.join(' · '),
    riskReason
  };
}

// Compares live calculated integer sliders against state.monopostoSynced across all 12 teams & 24 drivers
export function getMonopostoDiffs(s = state) {
  if (!s) return [];
  ensureDriverAndSyncState(s);
  const diffs = [];

  for (const t of teamsFor(s)) {
    const livePwr = teamMonopostoPower(t.id, s);
    const syncedPwr = s.monopostoSynced.teams[t.id] ?? t.carPower;
    if (livePwr !== syncedPwr) {
      const frac = teamTruePower(t.id, s).toFixed(2);
      diffs.push({
        key: `team:${t.id}`,
        kind: 'team',
        team: t,
        driver: null,
        label: `Car Power (${frac} True)`,
        reason: s.season>1&&!Object.keys(s.results).length?'Winter development':t.id===s.teamId?'Player R&D parts fitted':s.aiTeams?.[t.id]?.lastBuild||'Constructor development',
        from: syncedPwr,
        to: livePwr
      });
    }
  }

  for (const d of activeDrivers(s)) {
    const t = teamById(d.team);
    const live = driverLiveStats(d.id, s);
    const synced = s.monopostoSynced.drivers[d.id] || { speed: d.speed, risk: d.risk };

    if (live.speed !== synced.speed) {
      diffs.push({
        key: `drv-spd:${d.id}`,
        kind: 'driver-speed',
        team: t,
        driver: d,
        label: `${d.first[0]}. ${d.last} — Driver Speed`,
        reason: live.speedReason || (s.season>1&&!Object.keys(s.results).length?'Off-season driver development':live.speed < synced.speed ? 'Cars Equalized / Form Revert' : 'Momentum Form Shift'),
        from: synced.speed,
        to: live.speed
      });
    }
    if (live.risk !== synced.risk) {
      diffs.push({
        key: `drv-rsk:${d.id}`,
        kind: 'driver-risk',
        team: t,
        driver: d,
        label: `${d.first[0]}. ${d.last} — Driver Risk`,
        reason: live.riskReason || 'Track Aggression Shift',
        from: synced.risk,
        to: live.risk
      });
    }
  }

  return diffs;
}

// Confirms either a single diff key ('team:porsche', 'drv-spd:BOT', etc.) or 'all'
export function confirmMonopostoSync(s = state, keyOrAll = 'all') {
  if (!s) return;
  ensureDriverAndSyncState(s);
  if (keyOrAll === 'all') {
    for (const t of teamsFor(s)) {
      s.monopostoSynced.teams[t.id] = teamMonopostoPower(t.id, s);
    }
    for (const d of activeDrivers(s)) {
      const live = driverLiveStats(d.id, s);
      s.monopostoSynced.drivers[d.id] = { speed: live.speed, risk: live.risk };
    }
    s.equalizedRevertDriverId = null;
  } else if (keyOrAll.startsWith('team:')) {
    const teamId = keyOrAll.slice(5);
    s.monopostoSynced.teams[teamId] = teamMonopostoPower(teamId, s);
  } else if (keyOrAll.startsWith('drv-spd:')) {
    const drvId = keyOrAll.slice(8);
    const live = driverLiveStats(drvId, s);
    if (!s.monopostoSynced.drivers[drvId]) s.monopostoSynced.drivers[drvId] = { speed: live.speed, risk: live.risk };
    else s.monopostoSynced.drivers[drvId].speed = live.speed;
    if (s.equalizedRevertDriverId === drvId) s.equalizedRevertDriverId = null;
  } else if (keyOrAll.startsWith('drv-rsk:')) {
    const drvId = keyOrAll.slice(8);
    const live = driverLiveStats(drvId, s);
    if (!s.monopostoSynced.drivers[drvId]) s.monopostoSynced.drivers[drvId] = { speed: live.speed, risk: live.risk };
    else s.monopostoSynced.drivers[drvId].risk = live.risk;
  }
  persist();
}

// Historical points follow the seat that earned them, even after transfers.
export function seasonSummary(s) {
  const ranks = constructorStandings(s);
  const drivers = driverStandings(s, true);
  const races = Object.values(s.results);
  const teams = ranks.map(({team:t,points})=>({
    id:t.id, points, start:teamSeasonStartPower(t.id,s), end:teamTruePower(t.id,s),
    fees:s.unitCharges?.[t.id]||0, wins:ranks.find(r=>r.team.id===t.id).counts[0],
    dnfs:races.reduce((c,r)=>c+Object.keys(r.entries).filter(id=>r.entries[id]===null &&
      (r.seats?.[id]?.split('.')[0]||driverById(id,s)?.team)===t.id).length,0),
    history:Array.from({length:Math.max(0,...Object.keys(s.results).map(Number))},(_,i)=>s.results[i+1]?.power?.[t.id]??null)
  }));
  const table=drivers.map(({driver:d,points,counts})=>({
    name:d.name, id:d.id, points, wins:counts[0], podiums:counts[0]+counts[1]+counts[2], speed:d.speed,
    age:d.age, risk:d.risk, dnfs:races.filter(r=>r.entries[d.id]===null).length
  }));
  return {season:s.season,year:year(s),resultsCount:races.length,teams,table,
    driverChampion:table[0]?.name,constructorChampion:ranks[0]?.team.name,
    playerConstructorPos:teams.findIndex(t=>t.id===s.teamId)+1};
}

export function startNextSeason(s = state, championSummary = {}) {
  if(!s || Object.keys(s.results).length!==22) return s;
  // Commit a complete snapshot before replacing the playable championship.
  const original=s;
  s=JSON.parse(JSON.stringify(s));
  const grid=computeSeason2Preview(s);
  const summary=seasonSummary(s);
  const previous=s.aiTeams;
  const changes=evolveGrid(s,summary.table[0]?.id);
  const prize=championSummary.prizeBonusM??Math.max(8,21-summary.playerConstructorPos);
  s.seasonHistory.push({...summary,changes,prizeBonusM:prize,points:{...s.points}});
  const oldSync=s.monopostoSynced;
  const synced=Object.fromEntries(s.roster.map((d,i)=>{
    const outgoing=original.roster[i];
    return [d.id,oldSync.drivers[outgoing.id]||{speed:outgoing.speed,risk:outgoing.risk}];
  }));
  // Pay the new contract once, in the same atomic save as the season reset.
  // Retain the three offered brands when changing pairs. A legacy fourth
  // brand may occupy either the balanced or weekly slot in a migrated save.
  s.sponsorBoard=sponsorsOfTeam(s.teamId,s.sponsorBoard??s.activeSponsors).map(sp=>sp.id);
  const activeSponsors=sponsorPair(s.teamId,championSummary.activeSponsors??s.activeSponsors,s.sponsorBoard);
  const {signingCashM}=computeSponsorEconomy(s.teamId,activeSponsors,s.sponsorBoard);
  // The calendar template keeps its weekday alignment across simulated years.
  Object.assign(s,{season:s.season+1,date:'2026-02-20',cash:round2(s.cash+prize+signingCashM),
    activeSponsors,signingCash:signingCashM,
    seasonStartPower:Object.fromEntries(grid.map(row=>[row.team.id,row.nextStartPower])),
    aiTeams:{},teamDp:{},dpTotal:0,regFocus:'current',nextSeasonDpBank:0,atrHistory:[],
    parts:initialPartsState('none').parts,specEffects:{car1:null,car2:null},tasks:[],
    lastPriorityDriverId:null,equalizedRevertDriverId:null,driverStats:{},
    qualifying:{},results:{},points:{},formerDrivers:{},puUsed:1,fitOrders:{},unitCharges:{},
    activeFeedEvents:[],ledger:[],monopostoSynced:{teams:oldSync.teams,drivers:synced}});
  ensureDriverAndSyncState(s);
  for(const t of teamsFor(s)){
    const ai=s.aiTeams[t.id];
    const rank=summary.teams.findIndex(v=>v.id===t.id);
    ai.atrMult=ATR_SCALE_BY_POS[rank];
    if(t.id!==s.teamId){
      ai.facilityPhase=previous[t.id]?.facilityPhase||ai.facilityPhase;
      ai.budget=round2(2.3+(12-rank)*.15+Math.min(2,Math.max(0,previous[t.id]?.budget||0)*.25));
      ai.weeklyDpBase=round2(3.2+draw(s,t.id,'staff')*1.65);
    }
  }
  s.ledger.push({date:s.date,type:'season-started',season:s.season,bonusCash:prize,signingCashM,activeSponsors});
  if(original===state) {
    try {localStorage.setItem(KEY,JSON.stringify(s));}
    catch { warnStorage(); return original; }
    storageWarning=false;
  }
  Object.assign(original,s);
  return original;
}
export const startSeason2=startNextSeason;

// Returns researched part blueprints that have NOT been manufactured for either car yet
// and are not currently in the manufacturing queue (triggers Head of Engineering radio banner).
export function unmanufacturedBlueprints(s = state) {
  if (!s || !s.parts) return [];
  const list = [];
  for (const [partId, p] of Object.entries(s.parts)) {
    const res = p.researched || 0;
    if (res <= 0) continue;
    const c1 = p.car1 || 0, c2 = p.car2 || 0;
    const inManuf = (s.tasks || []).some(t => t.kind === 'manufacture' && t.partId === partId);
    if (c1 < res && c2 < res && !inManuf) {
      const meta = partById(partId);
      if (meta) list.push({ part: meta, spec: res, state: p });
    }
  }
  return list;
}

export function exportJSON() { return JSON.stringify(state, null, 2); }
export function importJSON(text) {
  const candidate = migrate(parseSave(text));
  // A failed write must leave both the previous save and the open career intact.
  localStorage.setItem(KEY, JSON.stringify(candidate));
  state = candidate;
  unreadableSave = null;
  storageWarning = false;
  return state;
}
