import { TEAM_POOL, DRIVER_POOL, teamById, logoOf, driversOfTeam } from '../data/teamsAndDrivers.js?v=grid1';
import { defaultGrid, f1Grid, swapTeam, seatDriver, teamPair, customDriver } from '../engine/grid.js?v=career2';

const f1 = new Set(f1Grid().grid.filter(id => id !== 'porsche'));
const shortName = t => ({ rb: 'Racing Bulls', mercedes: 'Mercedes', lamborghini: 'Lamborghini',
  toyota: 'Toyota', aston: 'Aston Martin', williams: 'Williams', mclaren: 'McLaren' })[t.id] || t.name;

function badge(t) {
  const bg = t.wellBg || t.logoBg || '#fff';
  return `<span class="ge-badge" style="background:${bg}"><img src="${logoOf(t)}" alt="${t.name}" decoding="async"></span>`;
}

export function gridStrip(draft, slot) {
  return `<section class="ge-strip">
    <div class="ge-head"><div><strong>Starting grid</strong><small>12 teams · 24 drivers</small></div>
      <button class="ge-edit" id="edit-grid">Edit teams &amp; drivers ↗</button>
    </div>
    <div class="ge-rail">${draft.grid.map((id,i) => {
      const t = teamById(id);
      return `<button data-grid-slot="${i}" title="View ${t.name}" aria-pressed="${i === slot}" style="--accent:${t.color}">${badge(t)}<span>${t.short}</span></button>`;
    }).join('')}</div>
  </section>`;
}

export function openGridEditor(original, selected, apply) {
  let draft = original, slot = selected, tab = 'teams', editing = null;
  const dialog = document.createElement('dialog');
  dialog.className = 'ge-dialog';
  dialog.setAttribute('aria-label', 'Edit championship grid');
  document.body.append(dialog);
  dialog.onclose = () => dialog.remove();

  function teamOptions() {
    const available = TEAM_POOL.filter(t => !draft.grid.includes(t.id));
    return `<p>Choose a replacement. Both drivers stay in their seats until you change them.</p>` +
      [true, false].map(official => {
        const group = available.filter(t => f1.has(t.id) === official);
        if (!group.length) return '';
        return `<h4>${official ? '2026 F1 teams' : 'Fantasy constructors'}</h4>
          <div class="ge-options">${group.map(t => `<button data-replace="${t.id}" title="Replace with ${t.name}">
            ${badge(t)}<b>${shortName(t)}</b><small>${t.hq} · Power ${t.carPower}</small>
          </button>`).join('')}</div>`;
      }).join('');
  }

  function driverOptions(t) {
    const pair = DRIVER_POOL.filter(d => d.team === t.id);
    return `<p>Pick a free driver or swap with someone already on the grid.</p>
      ${pair.length === 2 ? `<button class="ge-action" data-pair>Use ${pair.map(d => d.last).join(' + ')}</button>` : ''}
      ${driversOfTeam(t.id, draft).map((d, i) => {
        const index = draft.roster.indexOf(d);
        const candidates = [...DRIVER_POOL.filter(p => !draft.roster.some(r => p.id === r.id || r.no === p.no)), ...draft.roster];
        return `<section class="ge-seat">
          <h4>Car 0${i + 1} · #${d.no}</h4>
          <strong>${d.name}</strong><small>Speed ${d.speed} · Risk ${d.risk} · Age ${d.age}</small>
          <select data-driver="${index}" aria-label="Choose driver for car ${i + 1}">
            <option value="">Change driver…</option>
            ${[false, true].map(active => `<optgroup label="${active ? 'Swap seats' : 'Available drivers'}">${candidates
              .filter(p => p.id !== d.id && draft.roster.includes(p) === active)
              .map(p => `<option value="${p.id}">#${p.no} ${p.name}${active ? ' · ' + teamById(p.team).short : ''} · ${p.speed}/${p.risk}</option>`).join('')}</optgroup>`).join('')}
          </select>
          <button class="ge-action" data-create="${index}">${editing === index ? 'Cancel entry' : '+ Create driver'}</button>
          ${editing === index ? `<form data-seat="${index}">
            <label>First name<input name="first" required maxlength="28"></label>
            <label>Last name<input name="last" required maxlength="28"></label>
            ${[['no','Number',1,99,''],['age','Age',16,75,22],['speed','Speed',1,10,7],['risk','Risk',1,10,6]].map(([name,label,min,max,val]) =>
              `<label>${label}<input type="number" name="${name}" required min="${min}" max="${max}" value="${val}"></label>`).join('')}
            <button class="ge-edit" type="submit">Assign to car ${i+1}</button>
          </form>` : ''}
        </section>`;
      }).join('')}`;
  }

  function draw(message = '') {
    const team = teamById(draft.grid[slot]);
    const oldTop = dialog.querySelector('.ge-list')?.scrollTop || 0;
    dialog.innerHTML = `<header class="ge-head">
        <div><small>Championship setup / 12 of 12</small><h2>Edit grid</h2></div>
        <button data-close aria-label="Discard edits and close">✕</button>
      </header>
      <div class="ge-presets"><span>Presets</span><button data-preset="original">Original grid</button>
        <button data-preset="f1">11 F1 teams + Porsche</button></div>
      <div class="ge-body">
        <nav class="ge-list" aria-label="Grid slots">${draft.grid.map((id,i) => {
          const t = teamById(id);
          return `<button data-slot="${i}" aria-pressed="${slot === i}" style="--accent:${t.color}">
            ${badge(t)}<span>${shortName(t)}<small>${driversOfTeam(id,draft).map(d => d.last).join(' / ')}</small></span>
          </button>`;
        }).join('')}</nav>
        <div class="ge-main">
          <div class="ge-current" style="--accent:${team.color}">${badge(team)}
            <div><small>Slot ${slot+1} · ${team.hq}</small><h3>${team.name}</h3>
              <span>${driversOfTeam(team.id,draft).map(d => d.name).join('  /  ')}</span></div></div>
          <div class="ge-tabs"><button data-tab="teams" aria-pressed="${tab === 'teams'}">Replace team</button>
            <button data-tab="drivers" aria-pressed="${tab === 'drivers'}">Drivers</button></div>
          ${tab === 'teams' ? teamOptions() : driverOptions(team)}
        </div>
      </div>
      <footer class="ge-head"><div role="status"></div><button data-close>Cancel</button>
        <button class="ge-edit" data-apply>Apply grid ✓</button></footer>`;
    const list = dialog.querySelector('.ge-list');
    list.scrollTop = oldTop;
    const row = list.querySelector('[aria-pressed="true"]');
    row.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    dialog.querySelector('[role=status]').textContent = message;
    if (editing !== null) {
      dialog.querySelector('form').scrollIntoView({ block: 'nearest' });
      dialog.querySelector('form input').focus();
    }
  }

  function attempt(action) {
    try { action(); }
    catch (e) { dialog.querySelector('[role=status]').textContent = e.message; }
  }
  dialog.onclick = event => {
    const button = event.target.closest('button');
    if (!button || button.closest('form')) return;
    const data = button.dataset;
    attempt(() => {
      if ('close' in data) return dialog.close();
      if ('apply' in data) {
        if (editing !== null) throw new Error('Assign your new driver or cancel the entry first.');
        dialog.close();
        apply(draft, slot);
        return;
      }
      if ('create' in data) {
        editing = editing === +data.create ? null : +data.create;
        return draw();
      }
      editing = null;
      if ('slot' in data) slot = +data.slot;
      if (data.tab) tab = data.tab;
      if (data.preset) {
        draft = data.preset === 'f1' ? f1Grid() : defaultGrid();
        slot = 0;
        tab = 'teams';
        return draw('Preset loaded. Apply to keep it.');
      }
      if (data.replace) {
        const old = teamById(draft.grid[slot]);
        draft = swapTeam(draft, slot, data.replace);
        tab = 'drivers';
        return draw(shortName(old) + ' replaced. Review the two seats.');
      }
      if ('pair' in data) draft = teamPair(draft, draft.grid[slot]);
      draw();
    });
  };
  dialog.onchange = event => {
    const input = event.target;
    if (!input.matches('[data-driver]') || !input.value) return;
    const d = draft.roster.find(d => d.id === input.value) || DRIVER_POOL.find(d => d.id === input.value);
    attempt(() => { draft = seatDriver(draft, +input.dataset.driver, d); draw('Seats updated.'); });
  };
  dialog.onsubmit = event => {
    event.preventDefault();
    attempt(() => {
      const values = Object.fromEntries(new FormData(event.target));
      const d = customDriver({ first: values.first.trim(), last: values.last.trim(),
        age: +values.age, no: +values.no, speed: +values.speed, risk: +values.risk });
      if (draft.roster.some((p,i) => i !== editing && (p.no === d.no || p.name.toLowerCase() === d.name.toLowerCase()))) {
        throw new Error('That name or number is already on the grid.');
      }
      draft = seatDriver(draft, editing, d);
      editing = null;
      draw('Driver assigned.');
    });
  };
  dialog.showModal();
  draw();
}
