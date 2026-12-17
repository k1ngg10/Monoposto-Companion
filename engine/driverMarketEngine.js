// DRIVER MARKET ENGINE — the 3-tier prestige algorithm (SPEC §6, Pillar 5) + Interactive Contract Negotiations.
// Evaluates veteran retirement triggers, the 35% teammate hot-seat rule, Teammate Qualifying & Race H2H,
// and Fan Rating / Car Power prestige gates for signing drivers in R12 (Spa) and R22 (Abu Dhabi).
import { teamsFor, availableReserves, activeDrivers, teamById, driversOfTeam, driverById } from '../data/teamsAndDrivers.js?v=grid1';
import { driverStandings } from './raceSimulator.js?v=grid1';
import { ensureDriverAndSyncState, teamMonopostoPower, driverLiveStats, log, save } from './store.js?v=grid1';

export function isContractWindowOpen(state) {
  const loggedCount = Object.keys(state?.results || {}).length;
  // Open at R12 (Spa, after 11-12 rounds) and R22 (Abu Dhabi, after 21-22 rounds)
  return loggedCount === 12 || loggedCount === 22;
}

export function teammateH2H(state, driverId) {
  const d = driverById(driverId, state);
  if (!d || !d.team) return { mate: null, qualiWins: 0, qualiLosses: 0, raceWins: 0, raceLosses: 0 };
  const mates = driversOfTeam(d.team, state);
  const mate = mates.find(x => x.id !== d.id) || null;
  if (!mate) return { mate: null, qualiWins: 0, qualiLosses: 0, raceWins: 0, raceLosses: 0 };

  let qualiWins = 0, qualiLosses = 0;
  for (const q of Object.values(state.qualifying || {})) {
    if (q.skipped || !Array.isArray(q.order) || !q.order.length) continue;
    const myIdx = q.order.indexOf(d.id);
    const mateIdx = q.order.indexOf(mate.id);
    if (myIdx !== -1 && mateIdx !== -1) {
      if (myIdx < mateIdx) qualiWins++;
      else if (mateIdx < myIdx) qualiLosses++;
    }
  }

  let raceWins = 0, raceLosses = 0;
  for (const r of Object.values(state.results || {})) {
    const entries = r.entries || {};
    if (!(d.id in entries) && !(mate.id in entries)) continue;
    const myPos = entries[d.id] ?? 99;
    const matePos = entries[mate.id] ?? 99;
    if (myPos < matePos) raceWins++;
    else if (matePos < myPos) raceLosses++;
  }

  return { mate, qualiWins, qualiLosses, raceWins, raceLosses };
}

export function contractEligibilityForPlayer(state, candidate) {
  const playerPwr = teamMonopostoPower(state.teamId, state);
  const fan = state.fanRating || 12;
  const live = candidate.isReserve
    ? { speed: candidate.speed, risk: candidate.risk }
    : driverLiveStats(candidate.id, state);
  const spd = live.speed || candidate.speed;

  if (candidate.team === state.teamId) {
    return { eligible: true, currentDriver: true, reason: 'Already signed to your constructor.' };
  }
  if (spd >= 9) {
    const okFan = fan >= 45;
    const okPwr = playerPwr >= 6;
    if (!okFan || !okPwr) {
      return {
        eligible: false,
        reason: `Star Driver Prestige Gate: Requires Fan Rating 45+ (have ${fan}) and Car Power 6+ (have ${playerPwr}).`
      };
    }
  } else if (spd === 8) {
    if (fan < 25) {
      return {
        eligible: false,
        reason: `Speed 8 Prestige Gate: Requires Fan Rating 25+ (currently ${fan}). Earn podiums & double points to raise Fan Rating.`
      };
    }
  }
  return {
    eligible: true,
    reason: candidate.isReserve
      ? 'FIA F2 Reserve Pool — Ready for immediate promotion.'
      : `Meets Fan Rating (${fan}) & Car Power (${playerPwr}) prestige requirements.`
  };
}

export function driverDossier(state, driverId) {
  ensureDriverAndSyncState(state);
  const d = driverById(driverId, state);
  if (!d) return null;
  const team = d.team ? teamById(d.team) : null;
  const standings = driverStandings(state);
  const standingIdx = standings.findIndex(s => s.driver.id === d.id);
  const standingPos = standingIdx !== -1 ? standingIdx + 1 : null;
  const points = state.points?.[d.id] || 0;

  let wins = 0, podiums = 0, dnfs = 0, bestFinish = null, racesLogged = 0;
  for (const r of Object.values(state.results || {})) {
    if (!r.entries || !(d.id in r.entries)) continue;
    racesLogged++;
    const pos = r.entries[d.id];
    if (pos === null) dnfs++;
    else {
      if (pos === 1) wins++;
      if (pos <= 3) podiums++;
      if (bestFinish === null || pos < bestFinish) bestFinish = pos;
    }
  }

  const live = d.isReserve
    ? { speed: d.speed, risk: d.risk, baseSpeed: d.speed, baseRisk: d.risk, speedReason: '', riskReason: '' }
    : driverLiveStats(d.id, state);
  const h2h = teammateH2H(state, d.id);
  const { report } = contractWindowReport(state);
  const radarHit = report.find(r => r.driver.id === d.id) || null;
  const eligibility = contractEligibilityForPlayer(state, d);

  return {
    driver: d,
    team,
    standingPos,
    points,
    racesLogged,
    wins,
    podiums,
    dnfs,
    bestFinish,
    live,
    h2h,
    radarHit,
    eligibility
  };
}

export function signDriverContract(state, candidateId, outgoingDriverId) {
  ensureDriverAndSyncState(state);
  const candidate = driverById(candidateId, state);
  const outgoing = driverById(outgoingDriverId, state);
  if (!candidate || !outgoing) return { error: 'Driver not found.' };
  if (outgoing.team !== state.teamId) return { error: 'Can only replace one of your own active drivers.' };
  if (candidate.team === state.teamId) return { error: 'Driver is already racing for your team.' };

  const elig = contractEligibilityForPlayer(state, candidate);
  if (!elig.eligible) return { error: elig.reason };

  const buyoutCostM = +(candidate.salaryM || 1.5).toFixed(2);
  if (state.cash < buyoutCostM) {
    return { error: `Insufficient funds for contract signing fee (need $${buyoutCostM.toFixed(2)}M, have $${state.cash.toFixed(2)}M).` };
  }

  state.cash = +(state.cash - buyoutCostM).toFixed(2);
  const prevTeamId = candidate.team;

  // Update active 24-driver roster
  if (!Array.isArray(state.roster) || state.roster.length !== 24) {
    state.roster = activeDrivers(state).map(x => ({ ...x }));
  }

  const outIdx = state.roster.findIndex(x => x.id === outgoing.id);
  const candIdx = state.roster.findIndex(x => x.id === candidate.id);

  if (candIdx !== -1 && prevTeamId) {
    // Swap seats between player's outgoing driver and rival team's driver
    state.roster[candIdx].team = state.teamId;
    state.roster[outIdx].team = prevTeamId;
  } else {
    // Candidate came from the F2 Reserve Pool -> replaces outgoing driver in the 24-driver grid
    state.roster[outIdx] = {
      ...candidate,
      team: state.teamId,
      isReserve: false
    };
  }

  if (!state.contractMoves) state.contractMoves = [];
  const moveRecord = {
    date: state.date,
    season: state.season || 1,
    signedId: candidate.id,
    signedName: candidate.name,
    replacedId: outgoing.id,
    replacedName: outgoing.name,
    fromTeam: prevTeamId ? teamById(prevTeamId)?.name : 'FIA F2 Reserve Pool',
    toTeam: teamById(state.teamId).name,
    costM: buyoutCostM
  };
  state.contractMoves.unshift(moveRecord);

  // Ensure monopostoSynced tracks the newly signed driver
  const live = driverLiveStats(candidate.id, state);
  state.monopostoSynced.drivers[candidate.id] = { speed: live.speed, risk: live.risk };

  log('driver-signed', moveRecord);
  save();
  return { ok: true, move: moveRecord };
}

export function isProtectedFranchiseDriver(driver) {
  if (!driver) return false;
  return driver.pedigree === 'champion' || driver.pedigree === 'franchise' || (driver.titles || 0) >= 1;
}

export function contractWindowReport(state) {
  ensureDriverAndSyncState(state);
  const roster = activeDrivers(state);
  const standings = driverStandings(state);
  const loggedRounds = Object.keys(state.results || {}).length;
  const positionOf = id => standings.findIndex(s => s.driver.id === id) + 1;
  const hasResult = id => Object.values(state.results || {}).some(r => r.entries && id in r.entries);
  const report = [];

  // Rule 1 — Veteran Retirement Watch (Age 36+):
  // Only arms in the second half of the campaign (8+ rounds logged) so veterans are not flagged at Round 1.
  if (loggedRounds >= 8) {
    for (const d of roster.filter(x => (x.age || 0) >= 36)) {
      const team = teamById(d.team);
      const livePwr = teamMonopostoPower(team.id, state);
      const pos = positionOf(d.id);
      const powerTrigger = livePwr < 5;
      const posTrigger = hasResult(d.id) && pos > 12;
      if (powerTrigger || posTrigger) {
        const baseRetireRisk = d.pedigree === 'champion' ? 25 : 40;
        report.push({
          rule: 1,
          driver: d,
          team,
          risk: baseRetireRisk,
          triggers: [
            ...(powerTrigger ? [`car Power ${livePwr} < 5`] : []),
            ...(posTrigger ? [`P${pos} in standings after ${loggedRounds} rounds`] : [])
          ],
          reason: `Age ${d.age} · ${team.name} (Power ${livePwr}) · P${pos} in standings after ${loggedRounds} rounds`
        });
      }
    }
  }

  // Rule 2 — Realistic Seat Security & Teammate Hot-Seat Evaluation:
  // - Requires at least 4 completed Grand Prix weekends.
  // - World Champions & Franchise Pillars (Verstappen, Hamilton, Leclerc, Norris, Russell, Alonso, Stroll) are protected (0% sack risk).
  // - Accounts for Monoposto's Low-Risk AI handicap: an established driver with lower Risk than a high-risk rookie teammate is protected from arbitrary sacking.
  // - Rookies & young drivers (pedigree === 'rookie' or age <= 23) face seat pressure much more readily if trailing their veteran teammate or crashing.
  if (loggedRounds >= 4) {
    const recentRounds = Object.keys(state.results || {}).map(Number).sort((a, b) => a - b).slice(-4);

    for (const t of teamsFor(state)) {
      const [a, b] = driversOfTeam(t.id, state);
      if (!a || !b) continue;
      const pa = state.points?.[a.id] || 0;
      const pb = state.points?.[b.id] || 0;

      for (const [drv, mate, myPts, matePts] of [[a, b, pa, pb], [b, a, pb, pa]]) {
        // World Champions & Franchise leaders are never sacked mid-season
        if (isProtectedFranchiseDriver(drv)) continue;

        const isRookie = drv.pedigree === 'rookie' || (drv.age || 25) <= 23;
        const hasLowRiskHandicap = (drv.risk || 6) < (mate.risk || 6) && drv.pedigree !== 'rookie';

        // Count recent DNFs in last 4 races
        const recentDnfs = recentRounds.filter(r => {
          const entries = state.results[r]?.entries;
          return entries && (drv.id in entries) && entries[drv.id] === null;
        }).length;

        if (isRookie) {
          // Rookie seat pressure: trailing teammate (<45% when mate has 10+ pts) OR 2+ recent DNFs with fewer points
          const ratio = matePts > 0 ? Math.round((myPts / matePts) * 100) : 100;
          if ((matePts >= 10 && myPts < 0.45 * matePts) || (recentDnfs >= 2 && myPts <= matePts)) {
            const calcRisk = Math.min(85, Math.max(45, 75 - Math.round(ratio * 0.6) + recentDnfs * 12));
            report.push({
              rule: 2,
              driver: drv,
              team: t,
              risk: calcRisk,
              ratio,
              reason: matePts >= 10 && myPts < 0.45 * matePts
                ? `Rookie Seat Pressure: ${myPts} pts vs veteran ${mate.last}'s ${matePts} pts (${ratio}%)`
                : `Rookie Consistency Alert: ${recentDnfs} DNFs in last ${recentRounds.length} races (${myPts} pts)`
            });
          }
        } else if (loggedRounds >= 6 && !hasLowRiskHandicap) {
          // Established non-franchise driver: only at risk after 6+ rounds if below 30% of a similar/lower-risk teammate
          if (matePts >= 16 && myPts < 0.30 * matePts) {
            const ratio = Math.round((myPts / matePts) * 100);
            const calcRisk = Math.min(65, Math.max(35, 60 - Math.round(ratio * 0.8)));
            report.push({
              rule: 2,
              driver: drv,
              team: t,
              risk: calcRisk,
              ratio,
              reason: `${myPts} pts vs teammate ${mate.last}'s ${matePts} pts (${ratio}%) after ${loggedRounds} rounds`
            });
          }
        }
      }
    }
  }

  // Rule 3 — Prestige Ladder: who qualifies for top seats (Speed 8+ or 20+ pt win over teammate).
  const eligible = roster.filter(d => {
    const live = driverLiveStats(d.id, state);
    if (live.speed >= 8) return true;
    const mates = driversOfTeam(d.team, state);
    const mate = mates.find(m => m.id !== d.id);
    if (mate && ((state.points?.[d.id] || 0) - (state.points?.[mate.id] || 0)) >= 20) return true;
    return false;
  }).map(d => d.id);

  return { report, topSeatEligible: eligible, reservePool: availableReserves(state) };
}
