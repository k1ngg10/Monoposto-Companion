import test from 'node:test';
import assert from 'node:assert/strict';
import { TEAMS } from '../data/teamsAndDrivers.js?v=20261022m';
import { sponsorsOfTeam } from '../data/sponsorsAndEngines.js?v=20261022m';
import { CALENDAR } from '../data/calendar2026.js?v=20261022m';

let stored = null;
const storage = {
  getItem: () => stored,
  setItem: (_, text) => { stored = text; },
  removeItem: () => { stored = null; }
};
Object.defineProperty(globalThis, 'localStorage', { value: storage, configurable: true });
const store = await import('../engine/store.js?v=20261218a');
const { advance, canAdvanceCalendar } = await import('../engine/timeEngine.js?v=20261218a');
const { logResult, logQualifying } = await import('../engine/raceSimulator.js?v=20261218a');

function fresh(teamId = 'porsche') {
  return store.newSave({
    teamId, activeSponsors: sponsorsOfTeam(teamId).slice(0, 2).map(sp => sp.id),
    puId: 'mercedes', ownerBg: 'head-engineer'
  });
}
const order = s => Object.fromEntries(s.roster.map((d, i) => [d.id, i + 1]));

test('all teams can export and import without changes', () => {
  for (const team of TEAMS) {
    const original = fresh(team.id);
    assert.deepEqual(store.importJSON(store.exportJSON()), original);
  }
});

test('invalid imports preserve the in-memory and stored championship', () => {
  const s = fresh();
  const before = stored;
  for (const change of [
    { teamId: 'unknown' }, { date: '2026-02-31' }, { ledger: {} }, { roster: [] },
    { tasks: [null] }, { results: { 1: {} } }, { cash: null },
    { ownerBg: '<b>unexpected markup</b>' }, { driverStats: { JAN: { speedReason: '"' } } }
  ]) {
    assert.throws(() => store.importJSON(JSON.stringify({ ...s, ...change })));
    assert.equal(store.getState(), s);
    assert.equal(stored, before);
  }
  assert.throws(() => store.importJSON('{"version":1,"teamId":"porsche"}'));
  assert.equal(stored, before);
});

test('a failed storage write cannot replace the current save, even during migration', t => {
  const s = fresh();
  const before = stored;
  t.mock.method(storage, 'setItem', () => { throw new Error('Quota exceeded'); });
  assert.throws(() => store.importJSON(JSON.stringify({ ...s, cash: 200, puCost: undefined })));
  assert.equal(stored, before);
  assert.equal(store.getState(), s);
});

test('unreadable stored data remains downloadable, byte for byte', async () => {
  stored = '{"truncated":';
  const recovery = await import('../engine/store.js?recovery-test');
  assert.equal(recovery.hasSave(), false);
  assert.equal(recovery.recoveryJSON(), '{"truncated":');
  assert.equal(stored, recovery.recoveryJSON());
});

test('legacy qualifying, current grids and race notes survive migration', () => {
  const s = fresh();
  const note = 'wheel < 2" & rain';
  s.quali = { 1: { order: [], times: { JAN: note } }, 2: { skipped: true } };
  logQualifying(s, 2, { gridOnly: true, order: s.roster.map(d => d.id) });
  logResult(s, 1, order(s), 'Dry', 20, { gaps: { JAN: note } });
  const copy = store.importJSON(store.exportJSON());
  assert.equal(copy.qualifying[1].times.JAN, note);
  assert.equal(copy.qualifying[2].gridOnly, true);
  assert.equal(copy.results[1].gaps.JAN, note);
  assert.equal(copy.quali, undefined);
});

test('all 22 weekends respect qualifying and race locks through reload and rollover', () => {
  let s = fresh();
  for (const race of CALENDAR) {
    for (let days = 0; s.date < race.sat && days < 60; days++) advance(s);
    assert.equal(s.date, race.sat);
    assert.equal(canAdvanceCalendar(s).stage, 'quali');
    logQualifying(s, race.round, { skipped: true });
    advance(s);
    assert.equal(s.date, race.sun);
    assert.equal(canAdvanceCalendar(s).stage, 'race');
    logResult(s, race.round, order(s), 'Dry', race.laps);
    s = store.importJSON(store.exportJSON());
  }
  assert.deepEqual(s.atrHistory.map(h => h.round), [7, 14]);
  store.startSeason2(s);
  assert.equal(s.season, 2);
  assert.deepEqual(s.qualifying, {});
  assert.deepEqual(s.results, {});
  assert.equal(s.seasonHistory[0].resultsCount, 22);
});

test('re-saving a result cannot replenish spent RP or repeat an ATR reset', () => {
  const s = fresh();
  logResult(s, 14, order(s), 'Dry', 20);
  s.rp = 1;
  const before = structuredClone(s);
  s.date = '2026-12-01';
  logResult(s, 14, order(s), 'Dry', 20);
  for (const key of ['rp', 'cash', 'points', 'atrHistory', 'aiTeams', 'results']) {
    assert.deepEqual(s[key], before[key], key);
  }
});
