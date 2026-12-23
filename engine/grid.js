import { TEAMS, DRIVERS, DRIVER_POOL, teamById } from '../data/teamsAndDrivers.js?v=grid1';

export const driverIdAllowed = id => DRIVER_POOL.some(d => d.id === id)
  || (typeof id === 'string' && /^(?:USR[1-9]\d?|GEN[1-9]\d*x\d{1,2})$/.test(id));

export function checkGrid(grid, roster, player) {
  if (!Array.isArray(grid) || grid.length !== TEAMS.length || new Set(grid).size !== TEAMS.length ||
      !grid.every(teamById) || (player !== undefined && !grid.includes(player))) {
    throw new Error('Choose 12 different teams including your own.');
  }
  if (!Array.isArray(roster) || roster.length !== DRIVERS.length ||
      !grid.every(id => roster.filter(d => d.team === id).length === 2) ||
      !roster.every(d => driverIdAllowed(d.id) && Number.isInteger(d.no) && d.no >= 1 && d.no <= 99) ||
      new Set(roster.map(d => d.id)).size !== DRIVERS.length ||
      new Set(roster.map(d => d.no)).size !== DRIVERS.length) {
    throw new Error('Every team needs two unique drivers with different race numbers.');
  }
}

export function defaultGrid() {
  const speed = t => DRIVERS.filter(d => d.team === t.id).reduce((sum, d) => sum + d.speed, 0);
  const sorted = [...TEAMS].sort((a, b) => b.carPower - a.carPower || speed(b) - speed(a));
  return { grid: sorted.map(t => t.id), roster: DRIVERS.map(d => ({ ...d })) };
}

// Keep the two seats when swapping brands. Factory lineups are optional.
export function swapTeam(draft, slot, id) {
  const old = draft.grid[slot];
  if (!old || !teamById(id) || draft.grid.includes(id)) throw new Error('Choose a team outside the grid.');
  const grid = draft.grid.slice();
  grid[slot] = id;
  const roster = draft.roster.map(d => d.team === old ? { ...d, team: id } : d);
  checkGrid(grid, roster);
  return { grid, roster };
}

export function seatDriver(draft, index, driver) {
  const roster = draft.roster.slice();
  const current = roster[index];
  const other = roster.findIndex(d => d.id === driver.id);
  if (other >= 0 && other !== index) roster[other] = { ...current, team: roster[other].team };
  roster[index] = { ...driver, team: current.team, isReserve: false };
  checkGrid(draft.grid, roster);
  return { ...draft, roster };
}

export function customDriver({ first, last, no, speed, risk, age }) {
  const validName = name => /^[\p{L}][\p{L}\p{M} .’'-]{0,27}$/u.test(name);
  if (!validName(first) || !validName(last)) throw new Error('Enter a first and last name using letters, spaces, hyphens or apostrophes.');
  const inRange = (n, min, max) => Number.isInteger(n) && n >= min && n <= max;
  if (!inRange(no, 1, 99) || !inRange(speed, 1, 10) || !inRange(risk, 1, 10) || !inRange(age, 16, 75)) {
    throw new Error('Check the race number, age and driver ratings.');
  }
  return { id: 'USR' + no, name: first + ' ' + last, first, last: last.toUpperCase(),
    no, speed, risk, age, salaryM: 1.5, pedigree: 'rookie', titles: 0, tenureYears: 1 };
}

export function teamPair(draft, id) {
  const pair = DRIVER_POOL.filter(d => d.team === id);
  const seats = draft.roster.flatMap((d, i) => d.team === id ? [i] : []);
  if (pair.length !== 2 || seats.length !== 2) throw new Error('No preset pairing for this team.');
  return pair.reduce((grid, d, i) => seatDriver(grid, seats[i], d), draft);
}

export function f1Grid() {
  let draft = defaultGrid();
  for (const [old, id] of [['byd', 'alpine'], ['bmw', 'rb']]) {
    draft = teamPair(swapTeam(draft, draft.grid.indexOf(old), id), id);
  }
  return draft;
}
