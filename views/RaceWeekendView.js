import {computeSponsorEconomy,sponsorsOfTeam,sponsorTarget} from '../data/sponsorsAndEngines.js?v=career3';
import {year,resetYear} from '../engine/career.js';
import {garage,startingGrid,causes} from '../engine/powerUnits.js?v=career3';
import {pickResults} from './ImportView.js';
import {mergePositions} from '../engine/recognition.js';
// RACE WEEKEND — Two-Stage Full-Grid Session Control:
// Stage 1: QUALIFYING SESSION (24-driver starting grid P1–P24 + required lap times,
//          with an option to save incomplete lap times and a button to "Skip Qualifying Session").
// Stage 2: GRAND PRIX (24-driver race classification P1–P24 or DNF + optional finishing time/gap + Fastest Lap,
//          computing official F1 points for all 24 drivers & 12 teams, FIA Prize Cash, Telemetry RP,
//          Fan Rating progression, R7/R14 ATR resets, and season transition at Round 22).
import { CALENDAR, nextUnloggedRace } from '../data/calendar2026.js?v=20261022m';
import { TRACK_MAPS } from '../data/trackMaps.js?v=20261022m';
import { activeDrivers, teamById, driverById } from '../data/teamsAndDrivers.js?v=grid1';
import {
  getState,
  save,
  teamTruePower,
  driverLiveStats,
  startSeason2
} from '../engine/store.js?v=career3';
import {
  logQualifying,
  logResult,
  pointsFor,
  driverStandings,
  constructorStandings
} from '../engine/raceSimulator.js?v=career3';
import { computeSeason2Preview } from '../engine/aiRdEngine.js?v=career3';
import { prettyDate, daysBetween } from '../engine/timeEngine.js?v=career3';
import { topbarHTML, refreshHUD, fmt$ } from './shared.js?v=career3';

function rangeLabel(race) {
  const sat = prettyDate(race.sat), sun = prettyDate(race.sun);
  const sParts = sat.split(' '), uParts = sun.split(' ');
  if (sParts[1] === uParts[1]) return `${sParts[0].replace(/\D/g, '')}–${uParts[0].replace(/\D/g, '')} ${uParts[1]}`;
  return `${sat} – ${sun}`;
}

const ribbonHTML = () => {
  const grp = `<div class="rw-grp">${'<span>Race Weekend</span>'.repeat(5)}</div>`;
  return `<div class="rw-sidebar"><div class="rw-marquee">${grp}${grp}</div></div>`;
};

// Default realistic baseline order of the 24 drivers by Car Power + Driver Speed
function defaultPerformanceOrder(state) {
  return [...activeDrivers(state)].sort((a, b) => {
    const pA = teamTruePower(a.team, state);
    const pB = teamTruePower(b.team, state);
    if (pB !== pA) return pB - pA;
    const sA = driverLiveStats(a.id, state).speed;
    const sB = driverLiveStats(b.id, state).speed;
    if (sB !== sA) return sB - sA;
    return a.no - b.no;
  });
}

// Generates realistic sample qualifying lap times for a circuit if the user wants to pre-fill times
function generateBaselineLapTime(race, posIndex) {
  const baseSec = Math.max(68, Math.min(108, race.lapKm * 16.4));
  const totalSec = baseSec + posIndex * 0.14;
  const mins = Math.floor(totalSec / 60);
  const secs = (totalSec - mins * 60).toFixed(3).padStart(6, '0');
  return `${mins}:${secs}`;
}

export function openSeason2TransitionModal(onComplete) {
  const s = getState();
  const existing = document.getElementById('s2-modal-backdrop');
  if (existing) existing.remove();

  const dStand = driverStandings(s, true);
  const cStand = constructorStandings(s);
  const dChamp = dStand[0];
  const cChamp = cStand[0];
  const myRank = cStand.findIndex(c => c.team.id === s.teamId) + 1;
  const prizeBonusM = +(Math.max(8.0, 20.0 - (myRank - 1) * 1.0)).toFixed(2);
  const preview = computeSeason2Preview(s);
  const offers=sponsorsOfTeam(s.teamId,s.sponsorBoard??s.activeSponsors);
  const pairs=offers.map(passive=>offers.filter(sp=>sp.id!==passive.id));
  const current=pairs.findIndex(pair=>pair.every(sp=>s.activeSponsors.includes(sp.id)));

  const backdrop = document.createElement('div');
  backdrop.id = 's2-modal-backdrop';
  backdrop.className = 'del-modal-backdrop';
  backdrop.innerHTML = `
    <div class="del-modal-box" role="dialog" aria-modal="true" style="max-width:780px;max-height:88vh;overflow-y:auto">
      <div class="del-modal-eyebrow">SEASON ${s.season} COMPLETE · WINTER TESTING</div>
      <h2 class="del-modal-title">${year(s)} FINALE &amp; ${year(s)+1} LAUNCH</h2>
      <p class="del-modal-desc">
        ${resetYear(year(s)+1)?'Major simulated rule change. New designs and research carry more weight than last year’s performance.':'The winter update retains a share of each performance advantage and leaves room for development.'}
        Round 16–22 research improves the next car. Advancing archives this season, ages the drivers and resets parts, open projects and engine allocations. The same 22 circuits return.
      </p>

      <div class="drv-dossier-grid" style="margin-bottom:14px">
        <div class="drv-dossier-stat">
          <span>${year(s)} DRIVERS' CHAMPION</span>
          <b>${dChamp ? `${dChamp.driver.first} ${dChamp.driver.last} (${dChamp.points} pts)` : '—'}</b>
        </div>
        <div class="drv-dossier-stat">
          <span>${year(s)} CONSTRUCTORS' CHAMPION</span>
          <b>${cChamp ? `${cChamp.team.name} (${cChamp.points} pts)` : '—'}</b>
        </div>
        <div class="drv-dossier-stat">
          <span>YOUR CONSTRUCTOR FINISH</span>
          <b>P${myRank} · ${teamById(s.teamId).name}</b>
        </div>
        <div class="drv-dossier-stat">
          <span>SEASON PRIZE MONEY</span>
          <b style="color:var(--green)">+${fmt$(prizeBonusM)}</b>
        </div>
      </div>

      <div style="font-family:'F1DisplayBold',sans-serif;font-size:.74rem;letter-spacing:.12em;color:var(--dim);margin:12px 0 8px">
        ${year(s)+1} CAR PERFORMANCE FORECAST
      </div>
      <table class="tower" style="font-size:.84rem;margin-bottom:16px">
        <thead>
          <tr>
            <th>Team</th>
            <th>${year(s)} End Power</th>
            <th>Research</th>
            <th>${year(s)+1} Start Baseline</th>
            <th class="pts">Monoposto Slider</th>
          </tr>
        </thead>
        <tbody>
          ${preview.map(row => `
            <tr class="${row.team.id === s.teamId ? 'me' : ''}">
              <td><b>${row.team.name}</b></td>
              <td>${row.endingPower.toFixed(2)}</td>
              <td>${row.protPct}% (${row.focusLabel})</td>
              <td style="color:var(--green);font-family:'F1DisplayBold',sans-serif">${row.nextStartPower.toFixed(2)}</td>
              <td class="pts">${row.nextMonopostoInt}</td>
            </tr>
          `).join('')}
        </tbody>
      </table>

      <div class="cr-box cr-deal">
        <label for="winter-deal" class="cr-kicker">${year(s)+1} · Choose two sponsors</label>
        <select id="winter-deal">
          ${pairs.map((pair,i)=>`<option value="${i}" ${current===i?'selected':''}>${pair.map(sp=>sp.name).join(' + ')}${current===i?' · Renew':''}</option>`).join('')}
        </select>
        <p id="winter-terms" aria-live="polite"></p>
      </div>
      <div class="del-modal-actions">
        <button type="button" class="btn small" id="s2-modal-close">STAY IN ${year(s)} ARCHIVE</button>
        <button type="button" class="btn primary small" id="s2-modal-launch">LAUNCH SEASON ${s.season+1} (${year(s)+1}) · CLAIM +${fmt$(prizeBonusM)} →</button>
      </div>
    </div>
  `;

  document.body.appendChild(backdrop);
  const deal=backdrop.querySelector('#winter-deal');
  const chosenIds=()=>pairs[Number(deal.value)].map(sp=>sp.id);
  deal.onchange=()=>{
    const rates=computeSponsorEconomy(s.teamId,chosenIds(),offers.map(sp=>sp.id));
    backdrop.querySelector('#winter-terms').textContent=fmt$(rates.signingCashM)+' signing bonus · $'+
      rates.weeklyIncomeK+'k / week · $'+rates.goalPerRaceK+'k / goal. Includes the third partner’s 35% retainer.';
    backdrop.querySelector('#s2-modal-launch').textContent='Launch '+(year(s)+1)+' · Prize & signing +'+fmt$(prizeBonusM+rates.signingCashM)+' →';
  };
  deal.onchange();
  backdrop.querySelector('#s2-modal-close').onclick = () => backdrop.remove();
  backdrop.querySelector('#s2-modal-launch').onclick = () => {
    const oldSeason=s.season;
    startSeason2(s, {
      activeSponsors:chosenIds(),
      driverChampion: dChamp ? dChamp.driver.name : '',
      constructorChampion: cChamp ? cChamp.team.name : '',
      playerConstructorPos: myRank,
      prizeBonusM
    });
    if(s.season===oldSeason)return;
    backdrop.remove();
    refreshHUD();
    if (typeof onComplete === 'function') onComplete();
  };
}

export function render(root, forcedRound = null) {
  root.style.paddingLeft = 'clamp(42px, 7vw, 64px)';
  const s = getState();
  const pendingUnlogged = nextUnloggedRace(s);
  const completedRounds = CALENDAR.filter(r => Boolean(s.results?.[r.round]));
  const race = (forcedRound && CALENDAR.find(r => r.round === +forcedRound))
    || pendingUnlogged
    || CALENDAR[CALENDAR.length - 1];


  const existingQuali = s.quali?.[race.round] || s.qualifying?.[race.round] || null;
  const existingRace = s.results?.[race.round] || null;

  // Race edits use the entrants and constructors on that weekend, even after a transfer.
  const archived=Object.entries(existingRace?.seats||{}).map(([id,seat])=>{
    const driver=s.formerDrivers?.[id]||driverById(id,s);
    return driver&&{...driver,team:seat.split('.')[0]};
  });
  const field=archived.length===24 && archived.every(Boolean)?archived:activeDrivers(s);
  const performanceOrder=()=>defaultPerformanceOrder({...s,roster:field});

  // Lock upcoming race weekend if the calendar has NOT reached Qualifying Saturday yet
  const isFutureLocked = !existingRace && s.date < race.sat;
  const daysToQuali = isFutureLocked ? daysBetween(s.date, race.sat) : 0;

  // Determine initial active stage:
  // If Qualifying has NOT been logged/skipped yet (and race isn't logged), start on 'qualifying'.
  // Once Qualifying is logged or skipped, automatically open 'gp' (Grand Prix).
  let sessionStage = (existingQuali || existingRace) ? 'gp' : 'qualifying';
  let laps = existingRace?.laps || race.laps;
  let conditions = existingRace?.conditions || 'Dry';
  let fastestLapId = existingRace?.fastestLap || null;
  let feedbackBanner = null;
  const incidents={...existingRace?.incidents};
  const scanned={qualifying:new Set(),gp:new Set()};
  let validationErr = '';

  // Working Qualifying state for all 24 drivers
  const perfDrivers = performanceOrder();
  let qualiGridOnly = existingQuali ? Boolean(existingQuali.gridOnly) : false;
  let qualiPosMap = {}; // driverId -> 1..24
  let qualiTimeMap = {}; // driverId -> string

  if (existingQuali && Array.isArray(existingQuali.order) && existingQuali.order.length === 24) {
    existingQuali.order.forEach((id, idx) => { qualiPosMap[id] = idx + 1; });
    qualiTimeMap = { ...(existingQuali.times || {}) };
  } else {
    perfDrivers.forEach((d, idx) => {
      qualiPosMap[d.id] = idx + 1;
      qualiTimeMap[d.id] = '';
    });
  }

  // Working Grand Prix state for all 24 drivers
  let gpPosMap = {}; // driverId -> 1..24 or null (DNF)
  let gpGapMap = {}; // driverId -> string

  const syncGpDefaultFromQuali = () => {
    const qObj = s.quali?.[race.round] || s.qualifying?.[race.round];
    const baseOrder = (qObj?.order?.length === 24)
      ? qObj.order.map(id => driverById(id, s)).filter(Boolean)
      : performanceOrder();
    baseOrder.forEach((d, idx) => {
      gpPosMap[d.id] = idx + 1;
      gpGapMap[d.id] = '';
    });
  };

  if (existingRace && existingRace.entries) {
    for (const d of field) {
      gpPosMap[d.id] = (d.id in existingRace.entries) ? existingRace.entries[d.id] : null;
      gpGapMap[d.id] = existingRace.gaps?.[d.id] || '';
    }
  } else {
    syncGpDefaultFromQuali();
  }

  const posSelectOptions = (selectedVal, allowDnf = false) => {
    let html = '';
    for (let p = 1; p <= 24; p++) {
      html += `<option value="${p}" ${selectedVal === p ? 'selected' : ''}>P${p}</option>`;
    }
    if (allowDnf) {
      html += `<option value="DNF" ${selectedVal === null ? 'selected' : ''}>DNF</option>`;
    }
    return html;
  };

  function showOutcome(out,persisted) {
    const next=nextUnloggedRace(s);
    const myCars=field.filter(d=>d.team===s.teamId);
    const mine=r=>r.seat.startsWith(s.teamId+'.');
    const reports=out.units.reports;
    const inspected=reports.filter(r=>r.n===race.round&&r.cause);
    const fines=reports.filter(r=>r.n===race.round&&mine(r)&&r.fee>0);
    const planned=reports.filter(r=>r.pending&&mine(r));
    const driver=r=>field.find(d=>d.id===r.driver)?.last||driverById(r.driver,s)?.last||r.driver;
    const classification=d=>gpPosMap[d.id]===null?'DNF':'P'+gpPosMap[d.id];
    const net=out.units.playerCharge;
    const rewards=out.rewards;
    const recap=(label,value)=>`<div><small>${label}</small><h2>${value}</h2></div>`;
    root.innerHTML=`${topbarHTML(true)}
      <main class="cr-wrap cr-outcome">
        <section class="cr-lead">
          <div class="cr-kicker">${year(s)} / Round ${race.round} · ${race.gp}</div>
          <h1 class="page" id="rw-feedback-title" tabindex="-1">${persisted?'Results saved':'Storage full'}</h1>
          <p role="status">${persisted?
            'All 24 results recorded. Your championship standings are up to date.':
            'Results are in this tab only. Export a backup in Settings before you leave.'}</p>
          <div class="cr-tools">
            ${next?`<a class="btn primary" id="gp-continue" href="#/hq">Team HQ · Round ${next.round} →</a>`:
              '<button class="btn primary" id="gp-continue">Review season →</button>'}
            <button class="btn small" id="gp-edit">Edit results</button>
            <a class="btn small" href="#/standings">Standings</a>
          </div>
          <div class="cr-parts">${myCars.map(d=>recap(d.last,classification(d))).join('')}
            ${recap('Team points','+'+rewards.playerPointsScored)}
          </div>
        </section>
        <section class="cr-box">
          <div class="cr-tools"><h2>Weekend accounts</h2><b>Balance ${fmt$(s.cash)}</b></div>
          <p>Gross rewards ${fmt$(rewards.totalCashM)} · ${rewards.totalRp} RP · Fan rating ${out.fanDelta>=0?'+':''}${out.fanDelta}</p>
          <p>Sponsor goal ${rewards.sponsorGoalPassed?'met · '+fmt$(rewards.sponsorGoalCashM)+' included in rewards':'missed'}</p>
          ${fines.flatMap(r=>r.excessParts.map(e=>`<div class="cr-event"><b>${driver(r)} · ${e.code} #${e.number}</b>
            <span>Excess part · −${fmt$(e.cost)} · Reference grid drop of ${e.places} places</span></div>`)).join('')}
          <p class="cr-gold">${net>0?'Budget charge −'+fmt$(net):net<0?'Parts refund +'+fmt$(-net):'No additional parts charge'}${existingRace?' after recalculation':''}.</p>
        </section>
        <section class="cr-box">
          <div class="cr-tools"><h2>Simulated inspection</h2><a class="btn small" href="#/garage">Power units →</a></div>
          ${inspected.map(r=>`<div class="cr-event"><b>${driver(r)} · ${causes[r.cause]}</b><span>${r.damageNote||'No additional damage'}</span></div>`).join('')||'<p>No retirements. Mileage wear recorded.</p>'}
          ${planned.map(r=>`<div class="cr-event"><b>R${r.n} · ${driver(r)}</b><span>Planned · ${r.installed.join(', ')} · ${r.fee?'Projected charge '+fmt$(r.fee):'Within allocation'}</span></div>`).join('')}
        </section>
        ${out.driverShifts.length||out.atrResetTable?`<details class="cr-box"><summary>Driver form &amp; development</summary>
          ${out.atrResetTable?'<p>Wind tunnel allowances updated from constructor standings.</p>':''}
          ${out.driverShifts.map(sh=>`<div class="cr-event"><b>${sh.driver.last}</b>${sh.reason}</div>`).join('')}
        </details>`:''}
      </main>`;
    root.querySelector('#gp-edit').onclick=()=>{render(root,race.round);window.scrollTo(0,0);};
    if(!next)root.querySelector('#gp-continue').onclick=()=>openSeason2TransitionModal(()=>{location.hash='#/history';});
    root.querySelector('#rw-feedback-title').focus({preventScroll:true});
    window.scrollTo(0,0);
  }

  function focusMessage(){
    const banner=root.querySelector('#rw-error,#rw-feedback-title');
    if(banner)banner.scrollIntoView({block:'center'});
  }

  const draw = () => {
    const mapSrc = race.map || TRACK_MAPS[race.round] || null;
    const dist = (laps * race.lapKm).toFixed(1);
    const qSaved = s.quali?.[race.round] || s.qualifying?.[race.round] || null;

    // If the calendar hasn't reached Qualifying Saturday of this unlogged round yet, render the Paddock Lock / Countdown screen
    if (isFutureLocked) {
      root.innerHTML = `
        ${ribbonHTML()}
        ${topbarHTML(true)}
        <div class="hero">
          <div class="eyebrow">Season ${s.season || 1} (${2025 + (s.season || 1)}) · Round ${race.round} of 22 · Paddock Standby</div>
          <h1 class="page" style="font-size:clamp(2rem,5.5vw,3.2rem)">PADDOCK NOT OPEN YET</h1>
          <div class="circuit"><span style="font-size:1.25rem;vertical-align:-2px;margin-right:8px">${race.flag}</span>${race.circuit.toUpperCase()} — ${race.gp.toUpperCase()}</div>
          ${mapSrc ? `<div class="trackframe"><img id="rw-track-map" src="${mapSrc}" alt="${race.circuit} — official F1 track map" loading="eager" decoding="async"></div>` : ''}
          <div class="chips">
            <span class="mchip">Current HQ Date: <b>${prettyDate(s.date)}</b></span>
            <span class="mchip">Qualifying Opens: <b>${prettyDate(race.sat)}</b></span>
            <span class="mchip">Grand Prix: <b>${prettyDate(race.sun)}</b></span>
            <span class="mchip" style="border-color:var(--gold);color:var(--gold)"><b>${daysToQuali} Day${daysToQuali === 1 ? '' : 's'} Until Qualifying</b></span>
          </div>
        </div>

        <div class="panel" style="max-width:960px">
          <div class="banner" style="margin-bottom:18px;border-left:4px solid var(--gold)">
            <div class="bt" style="font-size:1.05rem">⏱ RACE CONTROL LOCKED UNTIL ${prettyDate(race.sat).toUpperCase()} (${daysToQuali} DAY${daysToQuali === 1 ? '' : 'S'} AWAY)</div>
            <div class="bs" style="line-height:1.55;margin-top:6px">
              Your team is currently at HQ on <b>${prettyDate(s.date)}</b>. Qualifying and Grand Prix result logging for <b>Round ${race.round} — ${race.gp}</b> will unlock automatically as soon as the calendar reaches <b>${prettyDate(race.sat)}</b>.
              Advance the calendar day-by-day at Team HQ first so your R&amp;D, manufacturing, and weekly sponsor ticks stay synchronized with the race calendar.
            </div>
          </div>

          <div class="btnrow" style="justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap">
            <a class="btn primary" href="#/hq">GO TO TEAM HQ &amp; ADVANCE CALENDAR →</a>
            <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
              ${completedRounds.length ? `
                <label style="font-size:.82rem;color:var(--dim);display:inline-flex;align-items:center;gap:8px">
                  <span>Inspect Completed Round:</span>
                  <select id="rw-archive-select" style="padding:6px 10px">
                    <option value="">Select Logged Round...</option>
                    ${completedRounds.map(cr => `<option value="${cr.round}">R${cr.round} · ${cr.gp}</option>`).join('')}
                  </select>
                </label>
              ` : ''}
              <a class="btn small" href="#/matrix">12-TEAM MATRIX</a>
              <a class="btn small" href="#/standings">STANDINGS</a>
            </div>
          </div>
        </div>
      `;

      const archSel = document.getElementById('rw-archive-select');
      if (archSel) {
        archSel.onchange = () => {
          if (archSel.value) render(root, +archSel.value);
        };
      }
      return;
    }

    const allocation=garage(s,existingRace?race.round:race.round-1);
    const drops=allocation.drops[race.round]||{};
    const order=startingGrid(qSaved?.order||[],drops);
    const notices=allocation.reports.filter(r=>r.n===race.round&&r.fee).map(r=>{
      const id=r.driver, i=order.indexOf(id);
      const ref=r.penalty>15?'back of grid':r.penalty+' places';
      const place=i<0?ref:'P'+(qSaved.order.indexOf(id)+1)+' → P'+(i+1)+' ('+ref+')';
      return `<div class="cr-event"><b>${driverById(id,s)?.last||id} · ${place}</b>
        <span>${r.excessParts.map(e=>e.code+' #'+e.number).join(', ')} · ${r.pending?'Projected':'Charged'} ${fmt$(r.fee)}</span></div>`;
    });
    const reviewed=scanned[sessionStage];
    const importReminder=reviewed.size&&reviewed.size<field.length?
      `<p class="cr-partial">${reviewed.size} imported · ${field.length-reviewed.size} from the form. Check the order above. Saving uses all 24 positions. No further screenshots needed.</p>`:'';
    // Order rows for display
    const qualiRows = [...field].sort((a, b) => (qualiPosMap[a.id] || 99) - (qualiPosMap[b.id] || 99));
    const gpRows = [...field].sort((a, b) => {
      const pA = gpPosMap[a.id] === null ? 99 : (gpPosMap[a.id] || 99);
      const pB = gpPosMap[b.id] === null ? 99 : (gpPosMap[b.id] || 99);
      if (pA !== pB) return pA - pB;
      const qA = qSaved?.order?.indexOf(a.id) ?? 99;
      const qB = qSaved?.order?.indexOf(b.id) ?? 99;
      return qA - qB;
    });

    root.innerHTML = `
      ${ribbonHTML()}
      ${topbarHTML(true)}
      <div class="hero">
        <div class="eyebrow">Season ${s.season || 1} (${2025 + (s.season || 1)}) · Round ${race.round} of 22</div>
        <h1 class="page" style="font-size:clamp(2rem,6vw,3.4rem)">${sessionStage === 'qualifying' ? 'QUALIFYING SESSION' : 'GRAND PRIX'}</h1>
        <div class="circuit"><span style="font-size:1.25rem;vertical-align:-2px;margin-right:8px">${race.flag}</span>${race.circuit.toUpperCase()} — ${race.gp.toUpperCase()}</div>
        ${mapSrc ? `<div class="trackframe"><img id="rw-track-map" src="${mapSrc}" alt="${race.circuit} — official F1 track map" loading="eager" decoding="async"></div>` : ''}
        <div class="chips">
          <span class="mchip"><b>${rangeLabel(race)}</b></span>
          <span class="mchip">Lap <b>${race.lapKm.toFixed(3)}</b> km</span>
          <span class="mchip"><b id="chip-laps">${laps}</b> laps · <b id="chip-dist">${dist}</b> km</span>
          <span class="mchip">Qualifying: <b>${qSaved ? (qSaved.skipped ? 'Skipped' : qSaved.gridOnly ? 'Grid saved · '+Object.values(qSaved.times||{}).filter(Boolean).length+' lap times' : '24-Car Grid & Lap Times Logged') : 'Pending'}</b></span>
        </div>
      </div>

      <div class="panel" style="max-width:1080px">
        <div class="rw-stage-tabs" style="display:flex;justify-content:space-between;align-items:center;gap:12px;flex-wrap:wrap;margin-bottom:18px;padding-bottom:14px;border-bottom:1px solid var(--line)">
          <div style="display:flex;gap:10px;flex-wrap:wrap">
            <button type="button" class="btn small ${sessionStage === 'qualifying' ? 'primary' : ''}" id="tab-quali-btn">
              1. QUALIFYING SESSION ${qSaved ? (qSaved.skipped ? '(SKIPPED)' : '✓') : ''}
            </button>
            <button type="button" class="btn small ${sessionStage === 'gp' ? 'primary' : ''}" id="tab-gp-btn">
              2. GRAND PRIX ${s.results?.[race.round] ? '✓' : '→'}
            </button>
          </div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;align-items:center">
            ${completedRounds.length ? `
              <select id="rw-round-switcher" style="padding:6px 10px;font-size:.78rem">
                ${ pendingUnlogged && s.date >= pendingUnlogged.sat ? `<option value="${pendingUnlogged.round}" ${race.round === pendingUnlogged.round ? 'selected' : ''}>Active: R${pendingUnlogged.round} ${pendingUnlogged.gp}</option>` : '' }
                ${completedRounds.map(cr => `<option value="${cr.round}" ${race.round === cr.round ? 'selected' : ''}>Logged: R${cr.round} ${cr.gp}</option>`).join('')}
              </select>
            ` : ''}
            <a class="btn small" href="#/hq">TEAM HQ</a>
            <a class="btn small" href="#/standings">STANDINGS</a>
            <a class="btn small" href="#/matrix">12-TEAM MATRIX</a>
          </div>
        </div>

        ${Object.keys(s.results).length===22 ? `
          <div class="banner" style="margin-bottom:16px;display:flex;justify-content:space-between;align-items:center;gap:14px;flex-wrap:wrap">
            <div>
              <div class="bt">★ ${year(s)} CHAMPIONSHIP COMPLETE (ALL 22 ROUNDS LOGGED)</div>
              <div class="bs">Review champions, prize money and the next starting grid.</div>
            </div>
            <button type="button" class="btn primary small" id="rw-open-s2-btn">REVIEW &amp; START SEASON ${s.season+1} (${year(s)+1}) →</button>
          </div>
        ` : ''}

        ${feedbackBanner ? `
          <div class="banner blue" style="margin-bottom:16px">
            <div class="bt" id="rw-feedback-title"></div>
            <div class="bs">${feedbackBanner.body}</div>
            ${feedbackBanner.nextCta ? `<div style="margin-top:10px"><a class="btn primary small" href="#/hq">${feedbackBanner.nextCta}</a></div>` : ''}
          </div>
        ` : ''}

        ${validationErr ? `
          <div class="banner red" role="alert" id="rw-error" style="margin-bottom:16px">
            <div class="bt">Classification Check</div>
            <div class="bs">${validationErr}</div>
          </div>
        ` : ''}

        <section class="cr-box cr-tools">
          <div><b>Import standings</b><p>One screenshot is enough. Add up to eight landscape shots or fill in the rest by hand. Images stay on this device.</p>
          ${reviewed.size?`<p class="cr-gold">${reviewed.size} of 24 imported. ${reviewed.size<24?'Review amber positions before saving.':'Check the draft before saving.'}</p>`:''}</div>
          <label class="btn small">Choose screenshots<input class="cr-file" type="file" multiple accept="image/jpeg,image/png,image/webp" id="cr-import"></label>
          <a href="#/garage" class="btn small">Power units</a>
          ${notices.length?`<div class="cr-reference"><b class="cr-gold">Grid reference only · excess parts</b>
            ${notices.join('')}
            <p>Keep the real Monoposto qualifying and finishing positions, even P1. Only the budget charge applies when the race is logged.</p></div>`:''}
        </section>
        ${sessionStage === 'qualifying' ? `
          <div class="rw-quali-wrap">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:14px">
              <div>
                <h2 style="margin:0 0 4px">SATURDAY QUALIFYING SESSION — 24-DRIVER STARTING GRID</h2>
                <div style="color:var(--dim);font-size:.88rem;line-height:1.5">
                  Check the real qualifying order. Importing a partial screenshot lets you save the grid with just the lap times you have.
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                <button type="button" class="btn small" id="quali-fill-times-btn" title="Pre-fills sample circuit lap times based on current grid order">PRE-FILL SAMPLE LAP TIMES</button>
                <button type="button" class="btn small" id="quali-reset-perf-btn" title="Orders all 24 drivers by Car Power &amp; Speed">ORDER BY CAR POWER &amp; SPEED</button>
              </div>
            </div>

            <div class="lapsrow" style="margin-bottom:16px;justify-content:space-between">
              <label style="display:flex;align-items:center;gap:10px;cursor:pointer;font-size:.92rem;color:#fff">
                <input type="checkbox" id="quali-gridonly-chk" ${qualiGridOnly ? 'checked' : ''} style="width:18px;height:18px;accent-color:var(--red)">
                <span><b>Allow missing lap times</b> — Keep the times you have and save all 24 positions</span>
              </label>
              <button type="button" class="btn small" id="quali-skip-top-btn" style="border-color:var(--gold);color:var(--gold)">SKIP QUALIFYING SESSION → GO TO GRAND PRIX</button>
            </div>

            <div style="overflow-x:auto">
              <table class="tower rw-grid-table">
                <thead>
                  <tr>
                    <th style="width:90px">GRID POS</th>
                    <th style="width:76px">MOVE</th>
                    <th>DRIVER</th>
                    <th>CONSTRUCTOR</th>
                    <th style="width:210px">${qualiGridOnly ? 'QUALIFYING LAP TIME (OPTIONAL)' : 'QUALIFYING LAP TIME (REQUIRED)'}</th>
                  </tr>
                </thead>
                <tbody>
                  ${qualiRows.map((d, idx) => {
                    const t = teamById(d.team);
                    const isMine = d.team === s.teamId;
                    const curPos = qualiPosMap[d.id] || (idx + 1);
                    return `
                      <tr class="${isMine ? 'me' : ''}" data-q-row="${d.id}">
                        <td>
                          <select class="rw-q-pos" data-q-pos="${d.id}" style="width:78px;padding:6px 8px;font-family:'F1DisplayBold',sans-serif">
                            ${posSelectOptions(curPos, false)}
                          </select>
                        </td>
                        <td>
                          <div style="display:inline-flex;gap:4px">
                            <button type="button" class="btn small" data-q-move="${d.id}:-1" style="padding:4px 8px" ${idx === 0 ? 'disabled' : ''}>▲</button>
                            <button type="button" class="btn small" data-q-move="${d.id}:1" style="padding:4px 8px" ${idx === qualiRows.length - 1 ? 'disabled' : ''}>▼</button>
                          </div>
                        </td>
                        <td>
                          <div class="tname">
                            <span class="mx-num sm" style="background:${t.color}">${d.no}</span>
                            <span><span class="fn">${d.first}</span> <span class="ln">${d.last}</span></span>
                          </div>
                        </td>
                        <td style="color:var(--dim);font-size:.88rem">${t.name}</td>
                        <td>
                          <input type="text" class="rw-q-time" data-q-time="${d.id}" placeholder="${qualiGridOnly ? 'Optional (e.g. 1:27.412)' : 'e.g. 1:27.412'}" style="width:185px;padding:7px 10px;font-variant-numeric:tabular-nums">
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            ${importReminder}
            <div class="btnrow" style="justify-content:space-between;margin-top:18px">
              <button type="button" class="btn" id="quali-skip-btn" style="border-color:var(--gold);color:var(--gold)">
                SKIP QUALIFYING SESSION → GO TO GRAND PRIX
              </button>
              <button type="button" class="btn primary" id="quali-save-btn">
                SAVE GRID &amp; CONTINUE TO RACE →
              </button>
            </div>
          </div>
        ` : `
          <div class="rw-gp-wrap">
            <div style="display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:14px">
              <div>
                <h2 style="margin:0 0 4px">SUNDAY GRAND PRIX — FULL 24-DRIVER RACE CLASSIFICATION</h2>
                <div style="color:var(--dim);font-size:.88rem;line-height:1.5">
                  Use the finishing order from Monoposto. For a retirement, choose DNF and the closest cause. Choose Unknown if unsure. Times and gaps are optional.
                  <br><b>Weekend sponsor goal</b> · One car in the top ${sponsorTarget(Math.floor(existingRace?.power?.[s.teamId]??teamTruePower(s.teamId,s)))}.
                </div>
              </div>
              <div style="display:flex;gap:8px;flex-wrap:wrap">
                ${qSaved && !qSaved.skipped && qSaved.order?.length === 24 ? `<button type="button" class="btn small" id="gp-copy-quali-btn">COPY QUALIFYING GRID ORDER</button>` : ''}
                <button type="button" class="btn small" id="gp-order-perf-btn">ORDER BY CAR POWER &amp; SPEED</button>
              </div>
            </div>

            <div class="lapsrow" style="margin-bottom:16px;justify-content:space-between">
              <div style="display:flex;align-items:center;gap:14px;flex-wrap:wrap">
                <span class="lk">Race length</span>
                <div class="stepper">
                  <button type="button" id="lap-minus" aria-label="Fewer laps">−</button>
                  <span class="lv" id="lap-val">${laps} laps</span>
                  <button type="button" id="lap-plus" aria-label="More laps">+</button>
                </div>
                <span class="ld">Distance <b id="lap-dist">${dist} km</b></span>
              </div>
              <div style="display:flex;align-items:center;gap:12px;flex-wrap:wrap">
                <span class="lk">Conditions</span>
                <select id="log-cond" style="padding:7px 12px">
                  <option ${conditions === 'Dry' ? 'selected' : ''}>Dry</option>
                  <option ${conditions === 'Less wet — inters' ? 'selected' : ''}>Less wet — inters</option>
                  <option ${conditions === 'Full wet' ? 'selected' : ''}>Full wet</option>
                </select>
              </div>
            </div>

            <div style="overflow-x:auto">
              <table class="tower rw-grid-table">
                <thead>
                  <tr>
                    <th style="width:94px">FINISH</th>
                    <th style="width:76px">MOVE</th>
                    <th style="width:72px">GRID</th>
                    <th>DRIVER</th>
                    <th>CONSTRUCTOR</th>
                    <th style="width:78px;text-align:center">PTS</th>
                    <th style="width:72px;text-align:center">FL (+1)</th>
                    <th style="width:190px">TIME / GAP (OPTIONAL)</th>
                  </tr>
                </thead>
                <tbody>
                  ${gpRows.map((d, idx) => {
                    const t = teamById(d.team);
                    const isMine = d.team === s.teamId;
                    const curPos = gpPosMap[d.id];
                    const qIdx = (qSaved && !qSaved.skipped && Array.isArray(qSaved.order)) ? qSaved.order.indexOf(d.id) : -1;
                    const gridBadge = qIdx !== -1 ? `P${qIdx + 1}` : '—';
                    const isFl = fastestLapId === d.id;
                    const pts = pointsFor(curPos, isFl);
                    return `
                      <tr class="${isMine ? 'me' : ''}" data-gp-row="${d.id}">
                        <td>
                          <select class="rw-gp-pos" data-gp-pos="${d.id}" style="width:82px;padding:6px 8px;font-family:'F1DisplayBold',sans-serif;${curPos === null ? 'color:#ff7a6e;border-color:#ff7a6e' : ''}">
                            ${posSelectOptions(curPos, true)}
                          </select>
                          ${curPos===null?`<select aria-label="Cause for ${d.name}" class="cr-cause" data-cause="${d.id}">${Object.entries(causes).map(([key,label])=>`<option value="${key}" ${incidents[d.id]===key?'selected':''}>${label}</option>`).join('')}</select>`:''}
                        </td>
                        <td>
                          <div style="display:inline-flex;gap:4px">
                            <button type="button" class="btn small" data-gp-move="${d.id}:-1" style="padding:4px 8px" ${idx === 0 ? 'disabled' : ''}>▲</button>
                            <button type="button" class="btn small" data-gp-move="${d.id}:1" style="padding:4px 8px" ${idx === gpRows.length - 1 ? 'disabled' : ''}>▼</button>
                          </div>
                        </td>
                        <td style="color:var(--dim);font-family:'F1DisplayBold',sans-serif;font-variant-numeric:tabular-nums">${gridBadge}</td>
                        <td>
                          <div class="tname">
                            <span class="mx-num sm" style="background:${t.color}">${d.no}</span>
                            <span><span class="fn">${d.first}</span> <span class="ln">${d.last}</span></span>
                          </div>
                        </td>
                        <td style="color:var(--dim);font-size:.88rem">${t.name}</td>
                        <td style="text-align:center;font-family:'F1DisplayBold',sans-serif;color:${pts > 0 ? 'var(--green)' : 'var(--dim)'}">${pts > 0 ? `+${pts}` : '0'}</td>
                        <td style="text-align:center">
                          <button type="button" class="btn small ${isFl ? 'primary' : ''}" data-gp-fl="${d.id}" style="padding:4px 8px;font-size:.68rem">${isFl ? '★ FL' : 'FL'}</button>
                        </td>
                        <td>
                          <input type="text" class="rw-gp-gap"  data-gp-gap="${d.id}" placeholder="${curPos === 1 ? 'Winner time (opt)' : curPos === null ? 'DNF reason (opt)' : '+Gap (optional)'}" style="width:170px;padding:7px 10px;font-variant-numeric:tabular-nums">
                        </td>
                      </tr>
                    `;
                  }).join('')}
                </tbody>
              </table>
            </div>

            ${importReminder}
            <div class="btnrow" style="justify-content:space-between;align-items:center;margin-top:18px">
              <button type="button" class="btn small" id="gp-back-quali-btn">← BACK TO QUALIFYING SESSION</button>
              <button type="button" class="btn primary" id="gp-save-btn">${existingRace?'SAVE CORRECTIONS':'SAVE ALL 24 RESULTS'} →</button>
            </div>
          </div>
        `}
      </div>
    `;

    // User-entered text stays out of the HTML parser, including after a redraw.
    root.querySelectorAll('[data-q-time]').forEach(input => {
      input.value = qualiTimeMap[input.dataset.qTime] ?? '';
    });
    root.querySelectorAll('[data-gp-gap]').forEach(input => {
      input.value = gpGapMap[input.dataset.gpGap] ?? '';
    });
    if(reviewed.size)root.querySelectorAll('[data-q-pos],[data-gp-pos]').forEach(sel=>{
      const ok=reviewed.has(sel.dataset.qPos||sel.dataset.gpPos);
      sel.closest('td').classList.add(ok?'cr-read-ok':'cr-read-missing');
      sel.title=ok?'Imported driver':'Check this position manually';
    });
    root.querySelectorAll('[data-cause]').forEach(node=>node.onchange=()=>{incidents[node.dataset.cause]=node.value;});
    root.querySelector('#cr-import').onchange=e=>{
      const files=Array.from(e.target.files);
      e.target.value='';
      if(!files.length)return;
      const q=sessionStage==='qualifying';
      if(q)captureQualiInputs();else captureGpInputs();
      pickResults(files,field,q,rows=>{
        const merged=mergePositions(q?qualiPosMap:gpPosMap,rows);
        if(q)qualiPosMap=merged;else gpPosMap=merged;
        for(const row of rows){
          reviewed.add(row.id);
          if(q && row.time)qualiTimeMap[row.id]=row.time;
        }
        validationErr='';
        if(q&&field.some(d=>!qualiTimeMap[d.id]))qualiGridOnly=true;
        feedbackBanner=null;
        draw();
      });
    };
    if (feedbackBanner) root.querySelector('#rw-feedback-title').textContent = feedbackBanner.title;
    if(validationErr)focusMessage();

    // Track map retry fallback
    const mapImg = document.getElementById('rw-track-map');
    if (mapImg && mapSrc && mapSrc.startsWith('http')) {
      let retries = 0;
      mapImg.onerror = () => {
        if (retries < 2) {
          retries += 1;
          setTimeout(() => {
            mapImg.src = `${mapSrc}${mapSrc.includes('?') ? '&' : '?'}r=${retries}`;
          }, 250 * retries);
        }
      };
    }

    // Bind stage switchers
    const tabQ = document.getElementById('tab-quali-btn');
    const tabG = document.getElementById('tab-gp-btn');
    function switchSession(stage) {
      if (stage === sessionStage) return;
      if (sessionStage === 'gp') captureGpInputs();
      else captureQualiInputs();
      validationErr = '';
      sessionStage = stage;
      draw();
    }
    if (tabQ) tabQ.onclick = () => switchSession('qualifying');
    if (tabG) tabG.onclick = () => switchSession('gp');

    const rndSwitch = document.getElementById('rw-round-switcher');
    if (rndSwitch) {
      rndSwitch.onchange = () => {
        if (rndSwitch.value) render(root, +rndSwitch.value);
      };
    }

    const s2Btn = document.getElementById('rw-open-s2-btn');
    if (s2Btn) {
      s2Btn.onclick = () => openSeason2TransitionModal(() => {location.hash='#/history';});
    }

    if (sessionStage === 'qualifying') {
      bindQualifyingEvents();
    } else {
      bindGrandPrixEvents();
    }
  };

  function captureQualiInputs() {
    root.querySelectorAll('[data-q-time]').forEach(inp => {
      qualiTimeMap[inp.dataset.qTime] = inp.value.trim();
    });
  }

  function bindQualifyingEvents() {
    const gridOnlyChk = document.getElementById('quali-gridonly-chk');
    if (gridOnlyChk) {
      gridOnlyChk.onchange = () => {
        captureQualiInputs();
        qualiGridOnly = gridOnlyChk.checked;
        draw();
      };
    }

    const fillTimesBtn = document.getElementById('quali-fill-times-btn');
    if (fillTimesBtn) {
      fillTimesBtn.onclick = () => {
        captureQualiInputs();
        const ordered = [...field].sort((a, b) => (qualiPosMap[a.id] || 99) - (qualiPosMap[b.id] || 99));
        ordered.forEach((d, idx) => {
          qualiTimeMap[d.id] = generateBaselineLapTime(race, idx);
        });
        draw();
      };
    }

    const resetPerfBtn = document.getElementById('quali-reset-perf-btn');
    if (resetPerfBtn) {
      resetPerfBtn.onclick = () => {
        captureQualiInputs();
        scanned.qualifying.clear();
        performanceOrder().forEach((d, idx) => {
          qualiPosMap[d.id] = idx + 1;
        });
        draw();
      };
    }

    // Position dropdown change -> automatically swap with the driver currently holding that slot
    root.querySelectorAll('[data-q-pos]').forEach(sel => {
      sel.onchange = () => {
        captureQualiInputs();
        const drvId = sel.dataset.qPos;
        const newPos = +sel.value;
        const oldPos = qualiPosMap[drvId];
        const otherDrv = field.find(d => d.id !== drvId && qualiPosMap[d.id] === newPos);
        if (otherDrv && oldPos) {
          qualiPosMap[otherDrv.id] = oldPos;
        }
        qualiPosMap[drvId] = newPos;
        draw();
      };
    });

    // Up / Down row move buttons
    root.querySelectorAll('[data-q-move]').forEach(btn => {
      btn.onclick = () => {
        captureQualiInputs();
        const [drvId, dirStr] = btn.dataset.qMove.split(':');
        const dir = +dirStr;
        const ordered = [...field].sort((a, b) => (qualiPosMap[a.id] || 99) - (qualiPosMap[b.id] || 99));
        const idx = ordered.findIndex(d => d.id === drvId);
        const swapIdx = idx + dir;
        if (swapIdx >= 0 && swapIdx < ordered.length) {
          const temp = ordered[idx];
          ordered[idx] = ordered[swapIdx];
          ordered[swapIdx] = temp;
          ordered.forEach((d, i) => { qualiPosMap[d.id] = i + 1; });
          draw();
        }
      };
    });

    const handleSkipQuali = () => {
      logQualifying(s, race.round, { skipped: true, gridOnly: false, order: [], times: {} });
      save();
      validationErr = '';
      feedbackBanner = {
        title: `Round ${race.round} Qualifying Session Skipped`,
        body: `Proceeded directly to the ${race.gp} Grand Prix classification screen.`
      };
      sessionStage = 'gp';
      draw();
      focusMessage();
    };

    const skipBtn1 = document.getElementById('quali-skip-top-btn');
    const skipBtn2 = document.getElementById('quali-skip-btn');
    if (skipBtn1) skipBtn1.onclick = handleSkipQuali;
    if (skipBtn2) skipBtn2.onclick = handleSkipQuali;

    const saveQualiBtn = document.getElementById('quali-save-btn');
    if (saveQualiBtn) {
      saveQualiBtn.onclick = () => {
        captureQualiInputs();
        const seenPos = new Set();
        for (const d of field) {
          const p = qualiPosMap[d.id];
          if (!p || p < 1 || p > 24 || seenPos.has(p)) {
            validationErr = `Every driver must have a unique Qualifying Grid Position from P1 to P24.`;
            draw();
            return;
          }
          seenPos.add(p);
          if (!qualiGridOnly && !qualiTimeMap[d.id]) {
            validationErr = `Missing Qualifying lap time for #${d.no} ${d.name}. Enter a lap time, click "Pre-Fill Sample Lap Times", or check "Allow missing lap times".`;
            draw();
            return;
          }
        }

        const orderedIds = [...field]
          .sort((a, b) => qualiPosMap[a.id] - qualiPosMap[b.id])
          .map(d => d.id);

        logQualifying(s, race.round, {
          skipped: false,
          gridOnly: qualiGridOnly&&field.some(d=>!qualiTimeMap[d.id]),
          order: orderedIds,
          times: qualiTimeMap
        });
        // Pre-populate Grand Prix order from the newly logged Qualifying grid if GP isn't logged yet
        if (!s.results?.[race.round]) {
          orderedIds.forEach((id, idx) => { gpPosMap[id] = idx + 1; });
        }
        save();
        validationErr = '';
        const poleDrv = driverById(orderedIds[0], s);
        feedbackBanner = {
          title: `Qualifying Session Logged — Pole Position: ${poleDrv ? poleDrv.name : 'P1'}${qualiTimeMap[orderedIds[0]] ? ` (${qualiTimeMap[orderedIds[0]]})` : ''}`,
          body: `24-driver starting grid saved. You are now on the Grand Prix screen — log the race results below whenever you finish the race in Monoposto.`
        };
        sessionStage = 'gp';
        draw();
        focusMessage();
      };
    }
  }

  function captureGpInputs() {
    const condEl = document.getElementById('log-cond');
    if (condEl) conditions = condEl.value;
    root.querySelectorAll('[data-gp-gap]').forEach(inp => {
      gpGapMap[inp.dataset.gpGap] = inp.value.trim();
    });
  }

  function bindGrandPrixEvents() {
    const syncLapsUI = () => {
      const d = (laps * race.lapKm).toFixed(1);
      document.getElementById('lap-val').textContent = laps + ' laps';
      document.getElementById('lap-dist').textContent = d + ' km';
      document.getElementById('chip-laps').textContent = laps;
      document.getElementById('chip-dist').textContent = d;
    };
    const lMinus = document.getElementById('lap-minus');
    const lPlus = document.getElementById('lap-plus');
    if (lMinus) lMinus.onclick = () => { laps = Math.max(5, laps - 1); syncLapsUI(); };
    if (lPlus) lPlus.onclick = () => { laps = Math.min(race.laps, laps + 1); syncLapsUI(); };

    const backQuali = document.getElementById('gp-back-quali-btn');
    if (backQuali) {
      backQuali.onclick = () => {
        captureGpInputs();
        validationErr = '';
        sessionStage = 'qualifying';
        draw();
      };
    }

    const copyQualiBtn = document.getElementById('gp-copy-quali-btn');
    if (copyQualiBtn) {
      copyQualiBtn.onclick = () => {
        captureGpInputs();
        const qOrder = (s.quali?.[race.round] || s.qualifying?.[race.round])?.order || [];
        if (qOrder.length === 24) {
          scanned.gp.clear();
          qOrder.forEach((id, idx) => { gpPosMap[id] = idx + 1; });
          draw();
        }
      };
    }

    const orderPerfBtn = document.getElementById('gp-order-perf-btn');
    if (orderPerfBtn) {
      orderPerfBtn.onclick = () => {
        captureGpInputs();
        scanned.gp.clear();
        performanceOrder().forEach((d, idx) => { gpPosMap[d.id] = idx + 1; });
        draw();
      };
    }

    // Finishing position dropdown change -> swap cleanly if another driver holds that numeric position
    root.querySelectorAll('[data-gp-pos]').forEach(sel => {
      sel.onchange = () => {
        captureGpInputs();
        const drvId = sel.dataset.gpPos;
        const val = sel.value;
        const newPos = val === 'DNF' ? null : +val;
        const oldPos = gpPosMap[drvId];
        if (newPos !== null) {
          const otherDrv = field.find(d => d.id !== drvId && gpPosMap[d.id] === newPos);
          if (otherDrv) {
            gpPosMap[otherDrv.id] = oldPos;
          }
        }
        gpPosMap[drvId] = newPos;
        draw();
        if(newPos===null)root.querySelector(`[data-cause="${drvId}"]`)?.scrollIntoView({block:'center',inline:'nearest'});
      };
    });

    // Up / Down row move buttons in GP table
    root.querySelectorAll('[data-gp-move]').forEach(btn => {
      btn.onclick = () => {
        captureGpInputs();
        const [drvId, dirStr] = btn.dataset.gpMove.split(':');
        const dir = +dirStr;
        const rows = [...field].sort((a, b) => {
          const pA = gpPosMap[a.id] === null ? 99 : (gpPosMap[a.id] || 99);
          const pB = gpPosMap[b.id] === null ? 99 : (gpPosMap[b.id] || 99);
          return pA - pB;
        });
        const idx = rows.findIndex(d => d.id === drvId);
        const swapIdx = idx + dir;
        if (swapIdx >= 0 && swapIdx < rows.length) {
          const dA = rows[idx], dB = rows[swapIdx];
          const posA = gpPosMap[dA.id], posB = gpPosMap[dB.id];
          gpPosMap[dA.id] = posB;
          gpPosMap[dB.id] = posA;
          draw();
        }
      };
    });

    // Fastest Lap toggle
    root.querySelectorAll('[data-gp-fl]').forEach(btn => {
      btn.onclick = () => {
        captureGpInputs();
        const id = btn.dataset.gpFl;
        fastestLapId = fastestLapId === id ? null : id;
        draw();
      };
    });

    // Save full 24-driver Grand Prix classification
    const saveGpBtn = document.getElementById('gp-save-btn');
    if (saveGpBtn) {
      saveGpBtn.onclick = () => {
        captureGpInputs();

        const usedPositions = new Set();
        for (const d of field) {
          const p = gpPosMap[d.id];
          if (p !== null) {
            if (!Number.isInteger(p) || p < 1 || p > 24 || usedPositions.has(p)) {
              validationErr = `Duplicate finishing position P${p} detected. Each classified finisher must have a unique position (or DNF).`;
              draw();
              return;
            }
            usedPositions.add(p);
          }
        }

        if(saveGpBtn.disabled)return;
        saveGpBtn.disabled=true;
        const out = logResult(s, race.round, { ...gpPosMap }, conditions, laps, {
          incidents, gaps: { ...gpGapMap },
          fastestLap: fastestLapId
        });
        showOutcome(out,save());
      };
    }
  }

  draw();
}
