import test from 'node:test';
import assert from 'node:assert/strict';
import { defaultGrid, f1Grid, checkGrid, teamPair, swapTeam, seatDriver, customDriver } from '../engine/grid.js?v=career3';
import { TEAM_POOL, teamById, teamsFor, driversOfTeam, DRIVER_POOL, availableReserves } from '../data/teamsAndDrivers.js?v=grid1';
import { sponsorsOfTeam, PU_SUPPLIERS } from '../data/sponsorsAndEngines.js?v=career3';
import { CALENDAR } from '../data/calendar2026.js';
import { gridStrip } from '../views/GridEditor.js?v=career3';

let data;
Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: {
  getItem: () => data, setItem: (_, s) => { data = s; }, removeItem: () => { data = null; }
}});
const store = await import('../engine/store.js?v=career3');
const { logResult, constructorStandings, driverStandings } = await import('../engine/raceSimulator.js?v=career3');
const { weeklyTick } = await import('../engine/timeEngine.js?v=career3');
const { computeSeason2Preview } = await import('../engine/aiRdEngine.js?v=career3');
const { contractWindowReport } = await import('../engine/driverMarketEngine.js?v=career3');
const start = (draft, teamId, puId) => store.newSave({ ...draft, teamId, puId,
  activeSponsors: sponsorsOfTeam(teamId).slice(0, 2).map(x => x.id), ownerBg: 'cfo' });

test('default carousel starts on slot one, including after deletion', () => {
  const draft = defaultGrid();
  assert.equal(draft.grid[0], 'mercedes');
  assert.match(gridStrip(draft, 0), /data-grid-slot="0" title="View Mercedes[^"]*" aria-pressed="true"/);
  start(draft, 'porsche');
  store.wipe();
  assert.equal(defaultGrid().grid[0], 'mercedes');
  assert.equal(store.hasSave(), false);
});

test('all extra constructors have functional sponsor, engine and career choices', () => {
  const base = defaultGrid();
  for (const t of TEAM_POOL) {
    const draft = base.grid.includes(t.id) ? base : swapTeam(base, 0, t.id);
    const s = start(draft, t.id, t.pu === 'tbd' ? 'mercedes' : t.pu);
    assert.equal(sponsorsOfTeam(t.id).length, 3);
    assert.equal(teamsFor(s).length, 12);
    assert.equal(driversOfTeam(t.id, s).length, 2);
    assert.ok(PU_SUPPLIERS.some(p => p.id === s.puId));
    weeklyTick(s);
    assert.ok(Number.isFinite(s.cash));
    assert.deepEqual(store.importJSON(store.exportJSON()), s);
  }
  assert.equal(PU_SUPPLIERS.length, 14);
});

test('one-for-one substitutions preserve both seats and reject duplicate or malformed grids', () => {
  const s = defaultGrid();
  assert.throws(() => swapTeam(s, 0, s.grid[1]));
  assert.throws(() => checkGrid(s.grid.slice(1), s.roster));
  assert.throws(() => checkGrid([...s.grid, 'alpine'], s.roster));
  const swapped = swapTeam(s, 0, 'koenigsegg');
  assert.deepEqual(driversOfTeam('koenigsegg', swapped).map(d => d.id), ['RUS','ANT']);
  assert.equal(s.grid[0], 'mercedes');
  start(swapped, 'koenigsegg', 'koenigsegg');
  const before = data;
  assert.throws(() => store.importJSON(JSON.stringify({ ...store.getState(), grid: s.grid })));
  assert.equal(data, before);
});

test('F1 preset restores Alpine and Racing Bulls and permits a different 12th team', () => {
  const s = f1Grid();
  assert.deepEqual(driversOfTeam('alpine', s).map(d => d.id), ['GAS','COL']);
  assert.deepEqual(driversOfTeam('rb', s).map(d => d.id), ['LAW','LIN']);
  const swapped = seatDriver(s, 0, s.roster[1]);
  assert.equal(swapped.roster[1].id, s.roster[0].id);
  const restored = teamPair(swapped, 'porsche');
  assert.deepEqual(restored.roster.slice(0, 2).map(d => d.id), ['JAN', 'JUN']);
  const promoted = seatDriver(s, 0, DRIVER_POOL.find(d => d.id === 'POU'));
  assert.equal(availableReserves(promoted).length, 2);
  assert.equal(promoted.roster[0].isReserve, false);
});

test('custom drivers and constructors survive a full season, AI, market and JSON reload', () => {
  const d = { first: 'María', last: 'O’Neil', no: 71, age: 25, speed: 8, risk: 6 };
  assert.throws(() => customDriver({ ...d, first: '<b>' }));
  assert.throws(() => customDriver({ ...d, speed: 11 }));
  let draft = f1Grid();
  draft = swapTeam(draft, draft.grid.indexOf('porsche'), 'lamborghini');
  draft = seatDriver(draft, 0, customDriver(d));
  const s = start(draft, 'lamborghini', 'lamborghini');
  for (const race of CALENDAR) {
    s.date = race.sat;
    weeklyTick(s);
    logResult(s, race.round, Object.fromEntries(s.roster.map((d,i) => [d.id, i+1])),
      'Dry', race.laps, { gaps: { USR71: 'gap < 1"' } });
    contractWindowReport(s);
  }
  assert.equal(driverStandings(s).length, 24);
  assert.equal(constructorStandings(s).length, 12);
  assert.ok(s.teamDp.rb > 0 && s.teamDp.alpine > 0);
  assert.ok(!('porsche' in s.aiTeams));
  assert.equal(computeSeason2Preview(s).length, 12);
  const copy = store.importJSON(store.exportJSON());
  store.startSeason2(copy);
  assert.deepEqual(copy.grid, draft.grid);
  assert.equal(copy.roster[0].name, 'María O’Neil');
});

test('saves from before the grid editor keep the original 12 constructors', () => {
  const s = start(defaultGrid(), 'porsche');
  delete s.grid;
  const imported = store.importJSON(JSON.stringify(s));
  assert.equal(teamsFor(imported).length, 12);
  assert.equal(teamById(imported.teamId).name, 'Apple Porsche');
});
