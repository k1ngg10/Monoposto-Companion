// The sporting calendar is a repeating 22-round template. The displayed year
// belongs to the career, not the internal dates used by the scheduling engine.
export const year = s => 2025 + (s.season || 1);
export const resetYear = y => y >= 2030 && (y - 2030) % 4 === 0;
export const clamp = (v, lo, hi) => Math.max(lo, Math.min(v, hi));
export const round2 = v => Math.round(v * 100) / 100;

// Stateless draws let preview, save/reload and result corrections agree.
export function draw(s, ...keys) {
  let h = s.seed | 0;
  for (const c of [s.season, ...keys].join('|')) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  h = Math.imul(h ^ h >>> 16, 0x7feb352d);
  h = Math.imul(h ^ h >>> 15, 0x846ca68b);
  return ((h ^ h >>> 16) >>> 0) / 4294967296;
}

export function driverOutlook(s,d) {
  const age=(d.age||24)+1;
  const mate = s.roster.find(m => m.team === d.team && m.id !== d.id);
  let wins = 0, starts = 0;
  for (const r of Object.values(s.results)) {
    if (r.seats && r.seats[d.id]?.split('.')[0]!==r.seats[mate.id]?.split('.')[0]) continue;
    if (!(d.id in r.entries && mate.id in r.entries)) continue;
    if ([d,mate].some(m => ['electrical','mechanical'].includes(r.incidents?.[m.id]))) continue;
    starts++;
    if ((r.entries[d.id] ?? 25) < (r.entries[mate.id] ?? 25)) wins++;
  }
  const form = starts >= 5 ? wins / starts : 0.5;
  const retireChance=age<39?0:age>=46?1:clamp((age-38)*.105+(.5-form)*.28,0,1);
  return {form,retireChance,starts,wins};
}

export function evolveGrid(s, championId) {
  const changes = [];
  const firsts = 'Leo Niko Kai Oliver Elias Luca Ren Max Tom Ravi Alex Ken Theo Rafa Abel Oscar Luis Pavel Erik Remy'.split(' ');
  const lasts = 'Rios Park Liu Varga Lindberg Singh Tanaka Sato Torres Reed Meyer Marin Hart Costa Klein Laurent Vega Kim Conti Costa Silva Tan Singh Kolev Patel Adler'.split(' ');
  const used = new Set(s.roster.map(d => d.name));
  s.roster = s.roster.map((d,i) => {
    const age = (d.age || 24) + 1;
    const {form,retireChance}=driverOutlook(s,d);
    const retiring=draw(s,d.id,'retire')<retireChance;
    if (retiring) {
      let first, last;
      for (let n=0; n<100; n++) {
        first=firsts[Math.floor(draw(s,i,'academy',n)*firsts.length)];
        last=lasts[Math.floor(draw(s,i,'family',n)*lasts.length)];
        if (!used.has(first+' '+last)) break;
      }
      const name=first+' '+last;
      used.add(name);
      changes.push(d.name+' retired · '+name+' takes #'+d.no);
      return { id:'GEN'+s.season+'x'+i, first, last:last.toUpperCase(), name, team:d.team, no:d.no,
        age:18+Math.floor(draw(s,i,'age')*5),speed:6+Math.floor(draw(s,i,'pace')*2),
        risk:7+Math.floor(draw(s,i,'attack')*3),salaryM:1.5,pedigree:'rookie',titles:0,tenureYears:1 };
    }
    // Individual potential remains fixed over the career. Form changes the
    // chance of reaching it, so one prospect can plateau ahead of another.
    const talent=draw({seed:s.seed,season:0},d.id,'potential');
    const ceiling=talent>.75?9:talent>.25?8:7;
    const grow = age<=27 && d.speed<ceiling && draw(s,d.id,'progress') < (0.12+0.50*form);
    const slow = age>=34 && d.speed>5 && draw(s,d.id,'decline') < clamp((age-33)*0.072+(0.5-form)*0.38,0,0.86);
    const speed=d.speed + Number(grow) - Number(slow);
    if (speed !== d.speed) changes.push(d.name+' · speed '+d.speed+' → '+speed);
    return {...d, age, speed, titles:(d.titles||0)+Number(d.id===championId),
      tenureYears:(d.tenureYears||1)+1, pedigree:d.pedigree==='rookie'&&age>23?'established':d.pedigree};
  });
  return changes;
}
