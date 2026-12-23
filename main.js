import {renderGarage,renderHistory} from './views/CareerView.js?v=career3';
// Entry point + hash router. No save → championship creation; save → Matrix.
import { hasSave, getState, wipe, recoveryJSON, exportJSON, importJSON } from './engine/store.js?v=career3';
import { applyTheme } from './engine/themeEngine.js?v=grid1';
import { openDeleteConfirmModal } from './views/shared.js?v=career3';
import { render as StartWizard } from './views/StartWizardView.js?v=career3';
import { render as ChampionshipMatrix } from './views/ChampionshipMatrixView.js?v=career3';
import { render as HQ, stop as stopClock } from './views/HqDashboardView.js?v=career3';
import { render as RaceWeekend } from './views/RaceWeekendView.js?v=career3';
import { render as ResearchDev } from './views/ResearchDevView.js?v=career3';
import { render as Facilities } from './views/FacilitiesView.js?v=career3';
import { render as Standings } from './views/StandingsView.js?v=career3';
import { render as DevGraph } from './views/DevGraphView.js?v=career3';
import { render as SponsorsStaff } from './views/SponsorsStaffView.js?v=career3';
import { render as DriverMarket } from './views/DriverMarketView.js?v=career3';

// A blocked image host should not leave either team without a badge.
document.addEventListener('error', event => {
  const image = event.target;
  if (image.tagName !== 'IMG') return;
  if (image.classList.contains('wz-sp-logo')) {
    const label=document.createElement('span');
    label.className='wz-sp-word';
    label.textContent=image.alt;
    image.parentElement?.classList.add('cr-brand-fallback');
    image.replaceWith(label);
    return;
  }
  if (image.src.startsWith('https://media.formula1.com/')) image.src = 'assets/logos/grid-rb.avif';
  if (image.src === 'https://upload.wikimedia.org/wikipedia/commons/3/32/Alpine_logo.png') image.src = 'assets/logos/grid-alpine.png';
}, true);

const ROUTES = {
  garage: renderGarage, history: renderHistory,
  start: StartWizard, matrix: ChampionshipMatrix, hq: HQ, race: RaceWeekend, rd: ResearchDev,
  facilities: Facilities, standings: Standings, devgraph: DevGraph,
  sponsors: SponsorsStaff, market: DriverMarket
};

function route() {
  stopClock();
  const app = document.getElementById('app');
  if (recoveryJSON() !== null) {
    document.getElementById('siteheader').style.display = 'none';
    app.innerHTML = `<section class="hero">
      <h1>Championship could not be loaded</h1>
      <p>Your original save is still stored. Download a copy before restoring a backup.</p>
      <button class="btn" id="recover">Download original JSON</button>
      <button class="btn" id="restore">Import backup</button>
      <button class="btn" id="reset">Delete unreadable save…</button>
    </section>`;
    app.querySelector('#recover').onclick = () => document.getElementById('set-export').click();
    app.querySelector('#restore').onclick = () => document.getElementById('set-import').click();
    app.querySelector('#reset').onclick = () => document.getElementById('set-delete').click();
    return;
  }
  let h = (location.hash || '#/matrix').replace('#/', '');
  if (!hasSave()) h = 'start';
  else if (h === 'start' || !Object.hasOwn(ROUTES, h)) h = 'matrix';
  if (hasSave()) applyTheme(getState().teamId);
  document.getElementById('siteheader').style.display = hasSave() ? 'flex' : 'none';
  document.getElementById('mainnav').style.display = hasSave() ? 'flex' : 'none';
  document.querySelectorAll('#mainnav a').forEach(a => a.classList.toggle('on', a.dataset.route === h));
  app.style.paddingLeft = '';   // Race Weekend sets this for its side ribbon
  if (h === 'start') StartWizard(app, () => {
    if (location.hash === '#/matrix') route();
    else location.hash = '#/matrix';
  });
  else ROUTES[h](app);
  window.scrollTo(0, 0);
}
window.addEventListener('hashchange', route);
route();

// Settings menu (header) — save management: export/import backup, and
// deleting the championship (with confirmation modal) to start over with a new team.
(function setupSettings() {
  const btn = document.getElementById('settings-btn');
  const menu = document.getElementById('settings-menu');
  if (!btn || !menu) return;
  const close = () => { menu.hidden = true; };
  btn.addEventListener('click', e => { e.stopPropagation(); menu.hidden = !menu.hidden; });
  document.addEventListener('click', e => { if (!menu.hidden && !menu.contains(e.target)) close(); });
  document.getElementById('set-export').addEventListener('click', () => {
    close();
    const blob = new Blob([recoveryJSON() ?? exportJSON()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'monoposto-save.json';
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  });
  document.getElementById('set-import').addEventListener('change', async e => {
    const file = e.target.files[0];
    e.target.value = '';
    if (!file) return;
    try {
      if (file.size > 32 * 1024 * 1024) throw new Error('File too large');
      const text = await file.text();
      if ((hasSave() || recoveryJSON() !== null) &&
          !confirm('Replace this championship with the selected backup? Export your current save first if you want to keep it.')) return;
      importJSON(text);
    } catch {
      alert('Import failed. Check the save format and browser storage space. Your current save was not replaced.');
      return;
    }
    close();
    if (location.hash === '#/matrix') route();
    else location.hash = '#/matrix';
  });
  document.getElementById('set-delete').addEventListener('click', e => {
    e.preventDefault();
    e.stopPropagation();
    close();
    openDeleteConfirmModal(() => {
      if (!wipe()) return;
      document.documentElement.style.setProperty('--team', '#e10600');
      if (location.hash === '#/start') route();
      else location.hash = '#/start';
    });
  });
})();
