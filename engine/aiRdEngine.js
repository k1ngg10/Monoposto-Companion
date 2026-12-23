import { draw, clamp, round2, resetYear, year } from './career.js';
// AI R&D ENGINE — Background 11-Team R&D Simulation, FIA ATR Wind Tunnel Resets (R7 & R14),
// Round 16–22 Next-Season Technical Directive Spec Allocation, and seasonal rollover.
import { teamsFor } from '../data/teamsAndDrivers.js?v=grid1';
import { engineeringPhase } from '../data/facilitiesCatalog.js?v=20261218a';

// Starting factory resources and available research projects by constructor
export const AI_TEAM_PROFILES = {
  // Tier 1: Giants
  mercedes: { tier: 1, basePhase: 3, weeklyDp: 4.55, queue: ['Underfloor Spec 2', 'Front Wing Spec 2', 'MGU-K Stators', 'Low-Drag Active Aero', 'Venturi Channels'] },
  redbull:  { tier: 1, basePhase: 3, weeklyDp: 4.65, queue: ['Underfloor Spec 2', 'Sidepod Undercut', 'Hybrid PU Spec 2', 'Rear Downforce Beam Wing', 'Lightweight Monocoque'] },
  ferrari:  { tier: 1, basePhase: 3, weeklyDp: 4.50, queue: ['Front Wing Spec 2', 'Sidepods Spec 2', 'Forged Pistons', 'Venturi Channels', 'Fuel Injection'] },
  mclaren:  { tier: 1, basePhase: 3, weeklyDp: 4.35, queue: ['Underfloor Spec 2', 'Front Wing Endplates', 'Floor Edge Winglets', 'Lightweight Wheel Rims', 'Roll Dampers'] },

  // Tier 2: Midfield & Works Newcomers
  aston:    { tier: 2, basePhase: 2, weeklyDp: 3.85, queue: ['Front Wing Spec 1', 'Sidepods Spec 1', 'Underfloor Spec 2', 'Brake Pad Material', 'Wastegate Actuator'] },
  williams: { tier: 2, basePhase: 2, weeklyDp: 3.65, queue: ['Underfloor Spec 1', 'Rear Wing Spec 1', 'Floor Stiffening Stays', 'Engine Cover', 'Gearbox Internals'] },
  audi:     { tier: 2, basePhase: 2, weeklyDp: 3.80, queue: ['Hybrid PU Spec 1', 'Air Filter', 'Piston Rings', 'Stators', 'Underfloor Spec 2'] },
  byd:      { tier: 2, basePhase: 2, weeklyDp: 3.45, queue: ['Wing Mirrors', 'Front Wing Spec 1', 'Lightweight ES Cells', 'ES Cooling', 'Sidepods Spec 2'] },
  porsche:  { tier: 2, basePhase: 2, weeklyDp: 3.90, queue: ['Hybrid PU Spec 1', 'Underfloor Spec 1', 'Plank Construction', 'Sidepods Spec 2', 'Stators'] },

  // Tier 3: Backmarkers
  cadillac: { tier: 3, basePhase: 1, weeklyDp: 2.85, queue: ['Wing Mirrors', 'Plank Construction', 'Brake Calipers', 'Front Wing Spec 1', 'Underfloor Spec 1'] },
  haas:     { tier: 3, basePhase: 1, weeklyDp: 2.75, queue: ['Plank Construction', 'Nose Structure', 'Air Filter', 'Rear Wing Spec 1', 'Sidepods Spec 1'] },
  bmw:      { tier: 3, basePhase: 1, weeklyDp: 3.05, queue: ['Front Wing Spec 1', 'Spark Plugs', 'Control Electronics', 'Underfloor Spec 1', 'Engine Cover'] }
};

// New entrants share a development curve with an existing team in their tier.
import { EXTRA_TEAMS } from '../data/constructors.js';
for (const t of EXTRA_TEAMS) {
  AI_TEAM_PROFILES[t.id] = AI_TEAM_PROFILES[t.aiTier === 2 ? 'williams' : 'haas'];
}

// Official FIA ATR Wind Tunnel & CFD Multiplier scale by Constructors' Championship rank (P1 -> P12)
export const ATR_SCALE_BY_POS = [
  0.70, // P1: 70% (-30% R&D speed)
  0.75, // P2: 75%
  0.80, // P3: 80%
  0.85, // P4: 85%
  0.90, // P5: 90%
  0.95, // P6: 95%
  1.00, // P7: 100%
  1.04, // P8: 104%
  1.08, // P9: 108%
  1.12, // P10: 112%
  1.16, // P11: 116%
  1.20  // P12: 120% (+20% catch-up boost)
];

export const REG_FOCUS_MODES = {
  current: {
    id: 'current',
    label: '100% Current Car Focus',
    short: '100% Current / 0% Next Spec',
    currentShare: 1.0,
    nextShare: 0.0,
    desc: 'Maximise current development. No preparation for the next rules cycle.'
  },
  balanced: {
    id: 'balanced',
    label: '50/50 Balanced Spec Split',
    short: '50% Current / 50% Next Spec',
    currentShare: 0.5,
    nextShare: 0.5,
    desc: 'Split weekly research between this car and next season.'
  },
  next: {
    id: 'next',
    label: '100% Next-Season Spec Focus',
    short: '0% Current / 100% Next Spec',
    currentShare: 0.0,
    nextShare: 1.0,
    desc: 'Prioritise next season, keeping a quarter of current research income.'
  }
};

export function ensureAiState(state) {
  if (!state) return;
  if (!state.season) state.season = 1;
  state.seed ??= Math.floor(Math.random()*2147483647);
  if (!state.seasonHistory) state.seasonHistory = [];
  if (!state.teamDp || typeof state.teamDp !== 'object') state.teamDp = {};
  if (!state.seasonStartPower || typeof state.seasonStartPower !== 'object') {
    state.seasonStartPower = {};
    for (const t of teamsFor(state)) state.seasonStartPower[t.id] = t.carPower;
  }
  for(const t of teamsFor(state))state.seasonStartPower[t.id]??=t.carPower;
  if (!state.regFocus) state.regFocus = 'current';
  if (typeof state.nextSeasonDpBank !== 'number') state.nextSeasonDpBank = 0;
  if (!state.atrHistory) state.atrHistory = [];

  if (!state.aiTeams || typeof state.aiTeams !== 'object') {
    state.aiTeams = {};
  }

  for (const t of teamsFor(state)) {
    const prof = AI_TEAM_PROFILES[t.id] || { tier: 2, basePhase: 2, weeklyDp: 3.5, queue: ['Aero Package'] };
    if (typeof state.teamDp[t.id] !== 'number') state.teamDp[t.id] = 0;
    if (!state.aiTeams[t.id]) {
      // Initial pre-Round-7 ATR multiplier by baseline Car Power tier
      const initAtr = t.carPower >= 7 ? 0.85 : t.carPower === 6 ? 0.92 : t.carPower === 5 ? 1.02 : 1.12;
      state.aiTeams[t.id] = {
        teamId: t.id,
        tier: prof.tier,
        facilityPhase: prof.basePhase,
        weeklyDpBase: prof.weeklyDp,
        atrMult: initAtr,
        regFocus: 'current',
        nextSeasonDpBank: 0,
        upgradeIdx: 0,
        upgradeProg: 0,
        activeUpgrade: prof.queue[0]
      };
    }
  }
  // Keep player team's facility phase in sync with their actual Engineering facility branch
  if (state.aiTeams[state.teamId]) {
    state.aiTeams[state.teamId].facilityPhase = engineeringPhase(state);
    state.aiTeams[state.teamId].regFocus = state.regFocus || 'current';
  }
}

export function loggedRoundsCount(state) {
  return Object.keys(state?.results || {}).length;
}

export function isRegAdaptationUnlocked(state) {
  return loggedRoundsCount(state) >= 15 || (state?.date && state.date >= '2026-10-05');
}

// Next-year development readiness reaches 100% at 90 banked DP.
export function regulationProtectionPct(state, teamId) {
  ensureAiState(state);
  const bank = teamId === state.teamId
    ? (state.nextSeasonDpBank || 0)
    : (state.aiTeams[teamId]?.nextSeasonDpBank || 0);
  return Math.min(100, Math.round((bank / 90) * 100));
}

// Executed every Monday tick in timeEngine.js
export function tickAiTeamsRd(state) {
  ensureAiState(state);
  const regOpen = isRegAdaptationUnlocked(state);
  const ids=teamsFor(state).map(t=>t.id);
  const scores=Object.fromEntries(ids.map(id=>[id,0]));
  for(const race of Object.values(state.results)){
    for(const [driver,pos] of Object.entries(race.entries)){
      const team=race.seats?.[driver]?.split('.')[0]||state.roster.find(d=>d.id===driver)?.team;
      if(team in scores && pos<=10 && pos>0) scores[team]+=[0,25,18,15,12,10,8,6,4,2,1][pos]+Number(race.fastestLap===driver);
    }
  }
  const rating=id=>state.seasonStartPower[id]+(id===state.teamId?state.dpTotal:state.teamDp[id])/100;
  const powerRank=[...ids].sort((a,b)=>rating(b)-rating(a)),leader=rating(powerRank[0]);
  const ranking=[...powerRank].sort((a,b)=>scores[b]-scores[a]);

  for (const t of teamsFor(state)) {
    const ai = state.aiTeams[t.id];
    const prof = AI_TEAM_PROFILES[t.id];
    if (!ai || !prof) continue;

    if (t.id === state.teamId) {
      ai.facilityPhase = engineeringPhase(state);
      ai.regFocus = state.regFocus || 'current';
      // If player selected Balanced or 100% Next-Season Focus after Round 16, bank next-season protection DP each Monday
      if (regOpen && state.regFocus !== 'current') {
        const mode = REG_FOCUS_MODES[state.regFocus] || REG_FOCUS_MODES.current;
        const playerPhase = engineeringPhase(state);
        const baseGen = playerPhase === 3 ? 14 : playerPhase === 2 ? 11.5 : 9.5;
        state.nextSeasonDpBank = +(state.nextSeasonDpBank + baseGen * mode.nextShare * (ai.atrMult || 1)).toFixed(1);
        ai.nextSeasonDpBank = state.nextSeasonDpBank;
      }
      continue;
    }

    // A finite budget buys a project. Only completed parts deliver performance.
    const roll = key => draw(state,t.id,ai.week,key);
    ai.week=(ai.week||0)+1;
    const power=state.seasonStartPower[t.id]+state.teamDp[t.id]/100;
    const deficit=Math.max(0,leader-power);
    const position=ranking.indexOf(t.id)+1;
    const behind=position>powerRank.indexOf(t.id)+2;
    const overhaul=resetYear(year(state)+1);
    ai.budget=round2((ai.budget??3)+.29+.045*ai.facilityPhase+.012*(12-position));
    if(regOpen && (!ai.decided || ai.decisionPos-position>=3 || position-ai.decisionPos>=3)) {
      const fight=position<=3 || (position>1 && scores[ranking[position-2]]-scores[t.id]<=12);
      const priority=(overhaul?.38:.1)+(fight?-.33:.16)+deficit*.09+roll('plan')*.57;
      ai.regFocus=priority>.85?'next':priority>.43?'balanced':'current';
      ai.decided=true;
      ai.decisionPos=position;
    }
    const mode=REG_FOCUS_MODES[ai.regFocus]||REG_FOCUS_MODES.current;
    const investment=regOpen?mode.nextShare:0;
    const pace=(ai.weeklyDpBase*.5+2)*ai.atrMult*(.82+.085*ai.facilityPhase);
    ai.nextSeasonDpBank=round2(ai.nextSeasonDpBank+investment*pace*2.9);
    ai.rate=round2(pace*(1-investment));
    if(!ai.rate){ai.activeUpgrade='Next car programme';continue;}
    if(!ai.project){
      if(ai.facilityPhase<3 && ai.budget>5 && !regOpen && roll('factory')<.3){
        ai.facilityPhase++;ai.budget=round2(ai.budget-3.2);
      }
      const dnfs=Object.values(state.results).slice(-4).reduce((n,r)=>
        n+Object.entries(r.incidents||{}).filter(([id,c])=>
          r.seats?.[id]?.startsWith(t.id+'.')&&['mechanical','electrical'].includes(c)).length,0);
      const reliability=dnfs>0 && roll('wear')<.72;
      const bold=!reliability && (behind||deficit>1.25||roll('attack')<.2) && !regOpen;
      const size=reliability?13:bold?25:15;
      const cost=reliability?1.08:bold?2.75:1.48;
      if(ai.budget<cost){ai.rate=0;ai.activeUpgrade='Saving for tooling';continue;}
      const name=reliability?'Thermal protection':prof.queue[Math.floor(roll('part')*prof.queue.length)];
      ai.budget=round2(ai.budget-cost);
      ai.project={name,kind:reliability?'Durability':bold?'Attack':'Standard',size,done:0,cost};
    }
    const p=ai.project;
    p.done=round2(p.done+ai.rate*(.87+roll('pace')*.26));
    ai.activeUpgrade=p.name+' · '+Math.min(100,Math.floor(100*p.done/p.size))+'%';
    if(p.done<p.size)continue;
    const risk=(p.kind==='Attack'?.27:.14)-.026*ai.facilityPhase;
    const result=roll('test');
    const failed=result<risk, breakthrough=result>.86;
    const yieldFactor=failed?0:breakthrough?1.52:1;
    // Diminishing returns depend on current power, never on the badge.
    const gain=round2(Math.min(Math.max(0,(9.8-power)*100),p.size*yieldFactor*
      (p.kind==='Durability'?.55:p.kind==='Attack'?1.29:1)*clamp(1.18-(power-5)*.13,.34,1.25)));
    if(!failed && p.kind==='Durability')ai.reliability=Math.min(.18,(ai.reliability||0)+.06);
    ai.lastBuild=p.name+' · '+(failed?'Failed':breakthrough?'Breakthrough':'Fitted')+' +'+gain+' DP';
    state.teamDp[t.id]=round2(state.teamDp[t.id]+gain);
    ai.builds=(ai.builds||0)+1;
    ai.failures=(ai.failures||0)+Number(failed);
    ai.project=null;
    ai.activeUpgrade='Evaluating next package';
  }
}

// Recalculates FIA ATR Wind Tunnel Multipliers at Round 7 (Canada) and Round 14 (Netherlands)
// based on live Constructors' Championship Standings
export function recalculateAtrMultipliers(state, round, orderedConstructors) {
  ensureAiState(state);
  if (!Array.isArray(orderedConstructors) || !orderedConstructors.length) return null;

  const summary = [];
  orderedConstructors.forEach((entry, idx) => {
    const teamId = entry.team.id;
    const mult = ATR_SCALE_BY_POS[Math.min(idx, ATR_SCALE_BY_POS.length - 1)];
    if (state.aiTeams[teamId]) {
      state.aiTeams[teamId].atrMult = mult;
    }
    summary.push({ pos: idx + 1, teamId, teamName: entry.team.name, mult });
  });

  // Mid-season (Round 14) AI Facility Phase upgrade check for top-scoring Tier 2 / Tier 3 teams
  if (round === 14) {
    orderedConstructors.forEach((entry, idx) => {
      const teamId = entry.team.id;
      if (teamId === state.teamId) return;
      const ai = state.aiTeams[teamId];
      if (!ai) return;
      // If a Tier 3 team is inside the Top 8 by Round 14, or a Tier 2 team is inside the Top 4, they reinvest prize purse into +1 Facility Phase
      if (ai.facilityPhase === 1 && idx < 8) ai.facilityPhase = 2;
      else if (ai.facilityPhase === 2 && idx < 4) ai.facilityPhase = 3;
    });
  }

  state.atrHistory.push({ round, date: state.date, table: summary });
  return summary;
}

// Stable launch predictions. Ordinary winters retain the ranking advantage,
// major rule changes give adaptation and engineering variance more weight.
export function computeSeason2Preview(state) {
  ensureAiState(state);
  const major=resetYear(year(state)+1);
  const rows=teamsFor(state).map(team=>{
    const mine=team.id===state.teamId, ai=state.aiTeams[team.id];
    const startPower=state.seasonStartPower[team.id]??team.carPower;
    const endingPower=Math.min(10,round2(startPower+(mine?state.dpTotal:state.teamDp[team.id])/100));
    const protPct=regulationProtectionPct(state,team.id);
    const focusLabel=REG_FOCUS_MODES[mine?state.regFocus:ai.regFocus]?.short || 'Current';
    const variance=(draw(state,team.id,'aero')+draw(state,team.id,'engine')-1)*(major?2.6:.78);
    const score=(endingPower-6)*(major?.24:.81)+protPct/100*(major?1.7:.74)+variance;
    return {team,startPower,endingPower,protPct,focusLabel,score};
  });
  const mean=rows.reduce((v,row)=>v+row.score,0)/rows.length;
  rows.sort((a,b)=>b.score-a.score);
  return rows.map((row,i)=>{
    // Rebase the whole grid each winter, preserving an attainable midfield.
    const nextStartPower=round2(clamp(5.4+(row.score-mean)*.79+(5.5-i)*.115,3.65,7.95));
    return {...row,nextStartPower,mitigatedDrop:round2(row.endingPower-nextStartPower),
      launchBonus:0,nextMonopostoInt:Math.floor(nextStartPower)};
  });
}
