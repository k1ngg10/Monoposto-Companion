// SPONSORS & STAFF — the money pillar and the people pillar (SPEC §6).
// Only the 2 active sponsors show objective cards; the third pays 35% passive board retainer.
import { sponsorsOfTeam, sponsorTarget, sponsorBreakdown, computeSponsorEconomy } from '../data/sponsorsAndEngines.js?v=career3';
import { teamById } from '../data/teamsAndDrivers.js?v=grid1';
import { STAFF } from '../data/facilitiesCatalog.js?v=20261218a';
import { getState, save, log, teamMonopostoPower } from '../engine/store.js?v=career3';
import { topbarHTML, fmt$ } from './shared.js?v=career3';

let msg = '', msgErr = false;

export function render(root) {
  const s = getState();
  const team = teamById(s.teamId);
  const board = sponsorsOfTeam(s.teamId,s.sponsorBoard??s.activeSponsors);
  const target=sponsorTarget(teamMonopostoPower(s.teamId,s));
  const spEcon = computeSponsorEconomy(s.teamId, s.activeSponsors, s.sponsorBoard);
  root.innerHTML = `${topbarHTML(true)}
    <h1 class="page">SPONSORS &amp; STAFF</h1>
    <div class="cr-box cr-deal">
      <div class="cr-kicker">${team.name} · Season ${s.season}</div>
      <div class="cr-tools"><b>${fmt$(s.signingCash??spEcon.signingCashM)} at signing</b><b>$${spEcon.weeklyIncomeK}k / week</b><b>$${spEcon.goalPerRaceK}k / goal</b></div>
      <p>Get at least one car to P${target} or better to earn both race bonuses. Car power 6–10 requires P5, power 5 requires P10 and power 1–4 requires P14. You can change sponsors each winter.</p>
    </div>
    ${msg ? `<div class="${msgErr ? 'err' : 'sub'}" style="${msgErr ? '' : 'color:var(--green)'}">${msg}</div>` : ''}
    <div class="dept">Sponsors · 2 active / 1 retainer</div>
    <div class="pickgrid wz-spgrid">
      ${board.map(sp => {
        const active = s.activeSponsors.includes(sp.id);
        const bk = sponsorBreakdown(sp,active);
        return `<div class="pick wz-sp-card ${active ? 'on' : ''}">
          <div class="wz-sp-well" style="background:${sp.logoBg || '#ffffff'}">
            ${sp.logo ? `<img class="wz-sp-logo" src="${sp.logo}" alt="${sp.name}" referrerpolicy="no-referrer">` : `<span class="wz-sp-word">${sp.name}</span>`}
          </div>
          <div class="wz-sp-headrow">
            <div class="pt">${sp.name}</div>
            <span class="wz-sp-strat">${sp.strategyTag || sp.role}</span>
          </div>
          <div class="ps">${active?'✓ Active partner':'35% retainer'} · ${sp.role}</div>
          <div class="wz-sp-breakdown">
            <div><span>Signing terms</span><b>+${bk.signingText}</b></div>
            <div><span>Weekly income</span><b class="weekly">${bk.weeklyText}</b></div>
            <div><span>Race Goal Bonus</span><b class="gold">${active?bk.goalText:'—'}</b></div>
          </div>
          <div class="ps wz-sp-goal">${active?sp.pitch:'Retainer amounts shown. No race goal.'}</div>
        </div>`;
      }).join('')}
    </div>
    <div class="dept">Staff</div>
    ${STAFF.map(role => {
      const owned = s.staff[role.id] || 0;
      return `<div class="trow"><div style="min-width:230px;flex:1">
          <div class="tt">${role.name} ${owned ? `<span class="tag good">TIER ${owned}</span>` : ''}</div>
          <div class="ts">${role.tiers.filter(t => t.tier > owned).map(t => `Tier ${t.tier}: ${t.effect}`).join(' · ') || 'Top tier hired'}</div>
        </div>
        ${role.tiers.filter(t => t.tier > owned).map(t => `<button class="btn small" data-hire="${role.id}:${t.tier}:${t.cost}">HIRE T${t.tier} · ${fmt$(t.cost)}</button>`).join('')}
      </div>`;
    }).join('')}
    <div class="foot">Staff are hired instantly (people, not construction) — their effects apply in the engines automatically.</div>`;
  root.querySelectorAll('[data-hire]').forEach(b => b.onclick = () => {
    const [id, tier, cost] = b.dataset.hire.split(':');
    if (s.cash < +cost) { msg = `Not enough cash (need ${fmt$(+cost)})`; msgErr = true; render(root); return; }
    s.cash = +(s.cash - +cost).toFixed(2);
    s.staff[id] = +tier;
    log('staff-hired', { staff: id, tier: +tier, cost: +cost });
    save();
    msg = `${STAFF.find(r => r.id === id).name} Tier ${tier} hired.`; msgErr = false;
    render(root);
  });
}
