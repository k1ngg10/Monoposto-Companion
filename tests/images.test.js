import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CALENDAR } from '../data/calendar2026.js';
import { TRACK_MAPS } from '../data/trackMaps.js';
import { TEAM_POOL, logoOf } from '../data/teamsAndDrivers.js';
import { sponsorsOfTeam, PU_SUPPLIERS } from '../data/sponsorsAndEngines.js';
import { FACILITY_BACKDROPS } from '../data/facilitiesCatalog.js';

test('track maps and logos retain their local, embedded or permitted remote sources', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const policy = html.match(/img-src ([^;]+)/)[1].split(' ');
  const images = new Set(['assets/logos/f1.svg', ...TEAM_POOL.map(logoOf)]);
  for (const race of CALENDAR) {
    if (race.map) assert.equal(race.map, TRACK_MAPS[race.round]);
    images.add(race.map || TRACK_MAPS[race.round]);
  }
  for (const item of [...PU_SUPPLIERS, ...TEAM_POOL.flatMap(t => sponsorsOfTeam(t.id))]) {
    if (item.logo) images.add(item.logo);
  }
  for (const src of images) {
    assert.ok(src);
    if (src.startsWith('data:')) {
      assert.ok(policy.includes('data:'));
      assert.ok(Buffer.from(src.split(',')[1], 'base64').length > 100);
    } else if (src.startsWith('assets/')) {
      assert.ok(policy.includes("'self'"));
      const data = readFileSync(new URL('../' + src, import.meta.url));
      if (src.endsWith('.svg')) assert.match(data.toString(), /<svg\b/);
      else assert.equal(data.subarray(1, 4).toString(), 'PNG');
    } else {
      assert.ok(policy.includes(new URL(src).origin), src);
    }
  }
  assert.equal([...images].filter(src => src.startsWith('https://i.postimg.cc/')).length, 18);
  for (const src of Object.values(FACILITY_BACKDROPS)) {
    assert.doesNotMatch(decodeURIComponent(src), /& /);
  }
});
