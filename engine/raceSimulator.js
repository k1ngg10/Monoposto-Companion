import { isMechanical, causes, seatMap, wearFactors, settleUnits } from './powerUnits.js?v=career3';
import { teamTruePower } from './store.js?v=career3';
// RACE ENGINE — Full 24-Driver Qualifying & Grand Prix Classification, Official F1 Points,
// FIA Prize Purse & Telemetry RP, Fan Rating Progression, R7/R14 ATR Resets, and
// Deterministic 24-Driver Speed & Risk Evolution.
import { CALENDAR } from '../data/calendar2026.js?v=20261022m';
import { teamsFor, activeDrivers, driversOfTeam, teamById, driverById } from '../data/teamsAndDrivers.js?v=grid1';
import { computeSponsorEconomy, sponsorTarget } from '../data/sponsorsAndEngines.js?v=career3';
import { facilityEconomyStats, hasFacilityNode } from '../data/facilitiesCatalog.js?v=20261218a';
import { recalculateAtrMultipliers } from './aiRdEngine.js?v=career3';
import { log, ensureDriverAndSyncState, teamMonopostoPower } from './store.js?v=career3';

export const POINTS_TABLE = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export const pointsFor = (pos, isFastestLap = false) => {
  if (!pos || pos < 1 || pos > 10) return 0;
  return POINTS_TABLE[pos - 1] + (isFastestLap ? 1 : 0);
};

// Expected finishing position band for a driver based on their team's Monoposto Car Power (1-10)
export const expectedDriverBand = power =>
  power >= 7 ? [1, 3]
  : power === 6 ? [3, 8]
  : power === 5 ? [9, 16]
  : [17, 24];

// Expected constructors' band by car power
export const bandForPower = power =>
  power >= 7 ? [1, 2]
  : power === 6 ? [2, 4]
  : power === 5 ? [5, 8]
  : [9, 12];

// Logs or updates Qualifying Session for a round
export function logQualifying(state, round, { skipped = false, gridOnly = false, order = [], times = {} } = {}) {
  ensureDriverAndSyncState(state);
  if (!state.qualifying) state.qualifying = {};
  state.qualifying[round] = {
    skipped: Boolean(skipped),
    gridOnly: Boolean(gridOnly),
    order: Array.isArray(order) ? [...order] : [],
    times: { ...times },
    date: state.date
  };
  log('qualifying-logged', { round, skipped, gridOnly });
  return state.qualifying[round];
}

// Per-car FIA Classification Purse ($M) and Telemetry RP for finishes outside Top 10 (or DNF)
function nonPointsClassificationReward(pos) {
  if (!pos) {
    // DNF: halved telemetry data & minimum travel classification stipend
    return { cashM: 0.06, rp: 35 };
  }
  if (pos <= 10) return { cashM: 0, rp: 0 };
  // P11 ($350k, 100 RP) scaling linearly down to P24 ($120k, 60 RP)
  const t = Math.min(1, Math.max(0, (pos - 11) / 13));
  const cashM = +(0.35 - t * 0.23).toFixed(3);
  const rp = Math.round(100 - t * 40);
  return { cashM, rp };
}

// Depletes active temporary Spec Upgrade effects by 1 race as rival teams catch up
export function depleteSpecUpgradeEffects(state) {
  if (!state.specEffects || typeof state.specEffects !== 'object') return [];
  const [d1,d2]=driversOfTeam(state.teamId,state);
  const events = [];

  for (const [slot, drv] of [['car1', d1], ['car2', d2]]) {
    const eff = state.specEffects[slot];
    if (!eff || eff.racesLeft <= 0) continue;
    eff.racesLeft -= 1;
    if (eff.racesLeft <= 0) {
      if (eff.outcome === 'optimal') {
        events.push({
          driver: drv,
          speedDelta: 0,
          riskDelta: 0,
          reason: `${eff.partName} Spec Surge Depleted (Rivals caught up after ${eff.maxRaces} race${eff.maxRaces === 1 ? '' : 's'} — revert Speed slider)`
        });
      } else if (eff.outcome === 'problematic') {
        events.push({
          driver: drv,
          speedDelta: 0,
          riskDelta: 0,
          reason: `${eff.partName} Correlation Issue Resolved by Crew (Speed restored to baseline)`
        });
      }
      state.specEffects[slot] = null;
    }
  }
  return events;
}

// Deterministic 24-Driver Speed (1-10) & Risk (1-10) Evolution Engine
export function evaluateDriverEvolution(state, upToRound) {
  ensureDriverAndSyncState(state);
  const loggedRounds = Object.keys(state.results || {})
    .map(Number)
    .filter(r => r <= upToRound)
    .sort((a, b) => a - b);

  if (!loggedRounds.length) return [];

  const standings = driverStandings(state);
  const leaderPts = standings[0]?.points || 0;
  const leaderId = standings[0]?.driver?.id || null;
  const rankOf = id => standings.findIndex(x => x.driver.id === id) + 1;
  const last3Rounds = loggedRounds.slice(-3);
  const has3Races = last3Rounds.length >= 3;

  const shifts = [];

  for (const drv of activeDrivers(state)) {
    const ds = state.driverStats[drv.id] || (state.driverStats[drv.id] = {
      baseSpeed: drv.speed,
      baseRisk: drv.risk,
      speedDelta: 0,
      riskDelta: 0,
      speedReason: '',
      riskReason: '',
      cooldownRaces: 0
    });

    const prevSpeedDelta = ds.speedDelta || 0;
    const prevRiskDelta = ds.riskDelta || 0;
    const teamPwr = teamMonopostoPower(drv.team, state);
    const [expTop, expBottom] = expectedDriverBand(teamPwr);
    const isProtected = drv.pedigree === 'champion' || drv.pedigree === 'franchise' || (drv.titles || 0) >= 1;

    // --- 1. DRIVER SPEED (Momentum Form: Hot Streak +1 / Cold Slump -1) ---
    let newSpeedDelta = 0;
    let newSpeedReason = '';
    const performanceRounds = loggedRounds.filter(r=>drv.id in state.results[r].entries &&
      !isMechanical(state.results[r].incidents?.[drv.id])).slice(-3);
    if (performanceRounds.length===3) {
      const finishes = performanceRounds.map(r => state.results[r]?.entries?.[drv.id] ?? null);
      const allHot = finishes.every(pos => pos !== null && pos <= Math.max(1, expTop - 3));
      const allCold = !isProtected && finishes.every(pos => pos === null || pos >= Math.min(24, expBottom + 4));

      if (allHot && (ds.baseSpeed || drv.speed) < 9) {
        newSpeedDelta = 1;
        newSpeedReason = `Hot Streak: 3 races ≥3 pos above Power ${teamPwr} expectation`;
      } else if (allCold) {
        newSpeedDelta = -1;
        newSpeedReason = `Cold Slump: 3 races ≥4 pos below target / DNF`;
      }
    }
    ds.speedDelta = newSpeedDelta;
    ds.speedReason = newSpeedReason;

    // --- 2. DRIVER RISK (Title Attack, Monoposto Low-Risk Overtaking Calibration, Rookie Hot-Seat, Crash Cooldown) ---
    let newRiskDelta = 0;
    let newRiskReason = '';

    // Check High-Risk Crash Cooldown first: if Risk >= 7 and 2+ DNFs in last 3 races
    const recentDnfs = last3Rounds.filter(r => {
      const entries = state.results[r]?.entries;
      return !isMechanical(state.results[r].incidents?.[drv.id]) && entries && (drv.id in entries) && entries[drv.id] === null;
    }).length;

    const currentEffectiveRisk = (ds.baseRisk || drv.risk) + prevRiskDelta;
    if ((ds.baseRisk >= 7 || currentEffectiveRisk >= 7) && recentDnfs >= 2) {
      newRiskDelta = -1;
      newRiskReason = `Telemetry Discipline Directive: ${recentDnfs} DNFs in last ${last3Rounds.length} races (−1 Risk)`;
    } else if (drv.id === leaderId && leaderPts >= 40 && (leaderPts - (standings[1]?.points || 0)) >= 40) {
      // Comfortable 40+ point Championship Lead -> safe management mode (-1 Risk)
      newRiskDelta = -1;
      newRiskReason = `Championship Control: 40+ pt lead safe mode (−1 Risk)`;
    } else {
      const myPts = state.points[drv.id] || 0;
      const myRank = rankOf(drv.id);
      const gapToLeader = leaderPts - myPts;
      const isSecondHalf = upToRound >= 11 || loggedRounds.length >= 5;

      // Teammate comparison
      const mates = driversOfTeam(drv.team, state);
      const mate = mates.find(m => m.id !== drv.id);
      const matePts = mate ? (state.points[mate.id] || 0) : 0;
      const isRookie = drv.pedigree === 'rookie' || (drv.age || 25) <= 23;
      const under35Pct = !isProtected && isRookie && loggedRounds.length >= 4 && matePts >= 10 && myPts < 0.45 * matePts;

      let lostLast3H2H = false;
      if (has3Races && mate) {
        lostLast3H2H = last3Rounds.every(r => {
          const seats=state.results[r].seats;
          if(seats&&seats[drv.id]?.split('.')[0]!==seats[mate.id]?.split('.')[0])return false;
          if([drv,mate].some(d=>isMechanical(state.results[r].incidents?.[d.id])))return false;
          const myPos = state.results[r]?.entries?.[drv.id] ?? 99;
          const matePos = state.results[r]?.entries?.[mate.id] ?? 99;
          return myPos > matePos;
        });
      }

      if (isSecondHalf && (myRank <= 4 || teamPwr >= 7) && drv.id !== leaderId && gapToLeader >= 10 && gapToLeader <= 45) {
        newRiskDelta = 1;
        newRiskReason = `Title Attack Mode: P${myRank} trailing leader by ${gapToLeader} pts (+1 Risk)`;
      } else if (lostLast3H2H && (drv.risk || 6) <= 6 && mate && (mate.risk || 6) >= (drv.risk || 6)) {
        // Low-Risk Veteran / Champion in Monoposto trailing a higher-risk teammate -> calibrate Risk +1 for overtaking
        newRiskDelta = 1;
        newRiskReason = `Monoposto Racecraft Calibration: +1 Risk to counter traffic handicap vs ${mate.last}`;
      } else if (under35Pct) {
        newRiskDelta = 1;
        newRiskReason = `Rookie Seat Urgency: Trailing veteran teammate ${mate.last} (+1 Risk)`;
      } else if (lostLast3H2H) {
        newRiskDelta = 1;
        newRiskReason = `Teammate H2H Push: Lost 3 straight races to ${mate.last} (+1 Risk)`;
      }
    }

    ds.riskDelta = newRiskDelta;
    ds.riskReason = newRiskReason;

    if (newSpeedDelta !== prevSpeedDelta || newRiskDelta !== prevRiskDelta) {
      shifts.push({
        driver: drv,
        speedDelta: newSpeedDelta,
        riskDelta: newRiskDelta,
        reason: newSpeedReason || newRiskReason || 'Form returned to baseline'
      });
    }
  }

  return shifts;
}

// Logs full 24-driver Grand Prix results, points, FIA Prize Cash, Telemetry RP, and Fan Rating
export function logResult(state, round, entries, conditions, laps, extras = {}) {
  ensureDriverAndSyncState(state);
  const previous = state.results[round];
  const lineup=previous?.seats||seatMap(state);
  const isFirstLogForRound = !previous;

  // Reverse previous points, cash and Fan Rating. RP is adjusted by the net difference below.
  if (previous) {
    const prevFl = previous.fastestLap || null;
    for (const [driverId, pos] of Object.entries(previous.entries || {})) {
      if (pos && state.points[driverId]) {
        state.points[driverId] = Math.max(0, (state.points[driverId] || 0) - pointsFor(pos, prevFl === driverId));
      }
    }
    if (previous.rewards) {
      state.cash = +(state.cash - (previous.rewards.totalCashM || 0)).toFixed(2);
      state.fanRating = Math.min(100, Math.max(1, (state.fanRating || 12) - (previous.rewards.fanDelta || 0)));
    }
  }

  const fastestLap = extras.fastestLap || null;
  const gaps = extras.gaps || {};

  // 1. Apply official F1 points across all 24 drivers
  let playerPointsScored = 0;
  for (const [driverId, pos] of Object.entries(entries)) {
    const pts = pointsFor(pos, fastestLap === driverId);
    if (pts > 0) {
      state.points[driverId] = (state.points[driverId] || 0) + pts;
    }
    if (lineup[driverId]?.split('.')[0] === state.teamId) {
      playerPointsScored += pts;
    }
  }

  // 2. Compute Player Team FIA Prize Cash & Telemetry RP
  const [d1,d2]=Object.keys(lineup).filter(id=>lineup[id].startsWith(state.teamId+'.'))
    .map(id=>state.formerDrivers?.[id]||driverById(id,state));
  const pos1 = d1 ? (entries[d1.id] ?? null) : null;
  const pos2 = d2 ? (entries[d2.id] ?? null) : null;

  // Constructor Points Bonus: +$45,000 ($0.045M) and +8 RP per championship point scored
  const pointsCashM = +(playerPointsScored * 0.045).toFixed(3);
  const pointsRp = playerPointsScored * 8;

  // Classification Purse & Telemetry RP for finishes outside Top 10 (or DNF)
  const c1Reward = nonPointsClassificationReward(pos1);
  const c2Reward = nonPointsClassificationReward(pos2);
  let classCashM = +(c1Reward.cashM + c2Reward.cashM).toFixed(3);
  let baseTelemetryRp = c1Reward.rp + c2Reward.rp;

  // Pit Crew Hydraulic Gantry (+10% race RP bonus on double-classified finishes)
  if (pos1 !== null && pos2 !== null && hasFacilityNode(state, 'per_p1_pit')) {
    baseTelemetryRp = Math.round(baseTelemetryRp * 1.10);
  }

  // Evaluate Active Sponsor Weekend Goal
  const spEcon = computeSponsorEconomy(state.teamId, state.activeSponsors, state.sponsorBoard);
  const facStats = facilityEconomyStats(state);
  const teamPwr = Math.floor(previous?.power?.[state.teamId]??teamMonopostoPower(state.teamId, state));
  const [expTop] = expectedDriverBand(teamPwr);
  const bestPos = Math.min(pos1 || 99, pos2 || 99);
  const targetPos = sponsorTarget(teamPwr);
  const sponsorGoalPassed = bestPos <= targetPos;
  // Editing a round after a sponsor rebalance or facility upgrade keeps the
  // offered bonus from that weekend, even if the goal changes from hit to miss.
  const sponsorQuoteM=previous?.rewards?.sponsorQuoteM ??
    (previous?.rewards?.sponsorGoalCashM || +(spEcon.goalPerRaceM*(1+(facStats.goalBonusBoost||0))).toFixed(3));
  const sponsorGoalCashM=sponsorGoalPassed?sponsorQuoteM:0;

  const totalCashM = +(pointsCashM + classCashM + sponsorGoalCashM).toFixed(2);
  const totalRp = Math.round(pointsRp + baseTelemetryRp);

  // 3. Compute Fan Rating (1 to 100) Delta & Reasons
  let fanDelta = 0;
  const fanReasons = [];

  for (const [drv, p] of [[d1, pos1], [d2, pos2]]) {
    if (!drv || !p) continue;
    if (p === 1) { fanDelta += 4; fanReasons.push(`${drv.last} P1 Win (+4)`); }
    else if (p === 2) { fanDelta += 3; fanReasons.push(`${drv.last} P2 Podium (+3)`); }
    else if (p === 3) { fanDelta += 2; fanReasons.push(`${drv.last} P3 Podium (+2)`); }
  }
  if ((pos1 && pos1 <= 3) || (pos2 && pos2 <= 3)) {
    if (hasFacilityNode(state, 'per_p3_pit_elite')) {
      fanDelta += 2;
      fanReasons.push('Sub-2.0s Pit Bay Podium Bonus (+2)');
    }
  }
  if (pos1 && pos1 <= 10 && pos2 && pos2 <= 10) {
    fanDelta += 2;
    fanReasons.push('Double Points Finish (+2)');
  }
  if (bestPos < expTop) {
    fanDelta += 1;
    fanReasons.push(`Beat Power ${teamPwr} Tier Expectation (+1)`);
  }
  if (fastestLap && (fastestLap === d1?.id || fastestLap === d2?.id)) {
    fanDelta += 1;
    fanReasons.push('Fastest Lap (+1)');
  }
  if (sponsorGoalPassed) {
    fanDelta += 1;
    fanReasons.push('Sponsor Weekend Goal Passed (+1)');
  }
  const bothDnf = pos1 === null && pos2 === null;
  const finishedLast = pos1 === 24 || pos2 === 24;
  if (bothDnf || finishedLast) {
    if (hasFacilityNode(state, 'cor_p2_pr')) {
      fanReasons.push('Crisis PR Shield blocked −2 DNF/P24 Fan penalty');
    } else {
      fanDelta -= 2;
      fanReasons.push(bothDnf ? 'Double DNF (−2)' : 'Finished Last on Grid (−2)');
    }
  }

  const prevFan = state.fanRating || 12;
  const nextFan = Math.min(100, Math.max(1, prevFan + fanDelta));
  const appliedFanDelta = nextFan - prevFan;

  state.cash = +(state.cash + totalCashM).toFixed(2);
  // Apply the net correction before clamping. Spent RP must not be
  // re-issued just because an unchanged classification is submitted again.
  state.rp = Math.max(0, state.rp + totalRp - (previous?.rewards?.totalRp || 0));
  state.fanRating = nextFan;

  const rewards = {
    playerPointsScored,
    pointsCashM,
    classCashM,
    sponsorGoalPassed,
    sponsorQuoteM,
    sponsorGoalCashM,
    totalCashM,
    pointsRp,
    baseTelemetryRp,
    totalRp,
    fanDelta: appliedFanDelta,
    fanReasons
  };

  // Sync calendar date to Sunday of the completed Grand Prix if currently on Qualifying Saturday
  const calRace = CALENDAR.find(r => r.round === round);
  if (calRace && state.date === calRace.sat) {
    state.date = calRace.sun;
  }

  const incidents={};
  for(const [id,pos] of Object.entries(entries)) if(pos===null){
    const cause=extras.incidents?.[id]??previous?.incidents?.[id];
    incidents[id]=Object.hasOwn(causes,cause)?cause:'unknown';
  }
  state.results[round] = {
    damageModel:previous ? (previous.damageModel??1) : 2,
    incidents, seats:lineup,
    power:previous?.power||Object.fromEntries(teamsFor(state).map(t=>[t.id,teamTruePower(t.id,state)])),
    wear:previous?.wear||wearFactors(state),
    entries,
    gaps,
    fastestLap,
    conditions,
    laps,
    date: previous?.date ?? state.date,
    rewards
  };

  const units=settleUnits(state);
  // 4. Deplete temporary Spec Upgrade boosts (1-2 races for lower teams, 2-3 for top teams) & evaluate 24-Driver Evolution
  const specEvents = isFirstLogForRound ? depleteSpecUpgradeEffects(state) : [];
  const evoShifts = evaluateDriverEvolution(state, Math.max(...Object.keys(state.results).map(Number)));
  const driverShifts = [...specEvents, ...evoShifts];

  // 5. Trigger FIA ATR Wind Tunnel Reset at Round 7 (Canada) & Round 14 (Netherlands)
  let atrResetTable = null;
  if (isFirstLogForRound && (round === 7 || round === 14)) {
    atrResetTable = recalculateAtrMultipliers(state, round, constructorStandings(state));
  }

  log('race-logged', {
    round,
    conditions,
    playerPointsScored,
    totalCashM,
    totalRp,
    fanDelta: appliedFanDelta
  });

  return {
    units,
    rpGained: totalRp,
    cashGainedM: totalCashM,
    fanDelta: appliedFanDelta,
    rewards,
    driverShifts,
    atrResetTable
  };
}

// F1 countback: on equal points, most wins wins, then most 2nds, and so on
function finishCounts(state, driverId) {
  const counts = new Array(24).fill(0);
  for (const r of Object.values(state.results || {})) {
    const pos = r.entries?.[driverId];
    if (pos && pos >= 1 && pos <= 24) counts[pos - 1]++;
  }
  return counts;
}

export function driverStandings(state, includeDeparted=false) {
  const list = [...activeDrivers(state)];
  if(includeDeparted)for(const d of Object.values(state.formerDrivers||{})){
    if(!list.some(m=>m.id===d.id)&&Object.values(state.results).some(r=>d.id in r.entries))list.push(d);
  }
  return list.map(d => ({
    driver: d,
    points: state.points?.[d.id] || 0,
    counts: finishCounts(state, d.id)
  })).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    for (let i = 0; i < 24; i++) if (b.counts[i] !== a.counts[i]) return b.counts[i] - a.counts[i];
    return a.driver.no - b.driver.no;
  });
}

export function constructorStandings(state) {
  const totals = {}, counts = {};
  for (const t of teamsFor(state)) {
    totals[t.id] = 0;
    counts[t.id] = new Array(24).fill(0);
  }
  for(const race of Object.values(state.results)){
    for(const [id,pos] of Object.entries(race.entries)){
      const team=race.seats?.[id]?.split('.')[0]||driverById(id,state)?.team;
      if(!Object.hasOwn(totals,team))continue;
      totals[team]+=pointsFor(pos,race.fastestLap===id);
      if(pos)counts[team][pos-1]++;
    }
  }
  return Object.entries(totals).map(([teamId, points]) => ({
    team: teamById(teamId),
    points,
    counts: counts[teamId]
  })).sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    for (let i = 0; i < 24; i++) if (b.counts[i] !== a.counts[i]) return b.counts[i] - a.counts[i];
    return b.team.carPower - a.team.carPower;
  });
}

export const teamDrivers = state => driversOfTeam(state.teamId, state);
