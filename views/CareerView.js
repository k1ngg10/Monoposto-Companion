import {getState,save,seasonSummary} from '../engine/store.js?v=career3';
import {garage,allowance,causes,elements} from '../engine/powerUnits.js?v=career3';
import {year,resetYear} from '../engine/career.js';
import {driversOfTeam,driverById,teamById,teamsFor} from '../data/teamsAndDrivers.js?v=grid1';
import {topbarHTML,fmt$} from './shared.js?v=career3';

const fixed=n=>Number(n).toFixed(2);
const place=n=>n>15?'Back of grid':n+'-place drop';
const dropdown=(s,id)=>`<select aria-label="Constructor" data-constructor>${teamsFor(s).map(t=>
  `<option value="${t.id}" ${id===t.id?'selected':''}>${t.name}</option>`).join('')}</select>`;
const pct=n=>n>=100?'Out':Math.floor(n)+'%';
const eventText=r=>[
  r.cause?causes[r.cause]+' · '+(r.damageNote||'No additional damage'):'',
  r.installed.length?(r.pending?'Planned':'Fitted')+' · '+r.installed.join(', '):'',
  r.penalty?(r.pending?'Projected charge ':'Charged ')+fmt$(r.fee)+' · Reference grid · '+place(r.penalty):''
].filter(Boolean).join(' / ');

export function renderGarage(root) {
  const s=getState();
  let team=s.teamId,index=0;
  function paint() {
    const drivers=driversOfTeam(team,s), seat=team+'.'+index;
    const plan=garage(s), before=garage(s,22,false);
    const n=plan.next, mine=team===s.teamId;
    const history=plan.reports.filter(r=>r.seat===seat);
    const pending=history.find(r=>r.pending);
    const work=history.find(r=>!r.pending && r.cause);
    const selected=s.fitOrders?.[n]?.[seat]||{};
    const garageAuto=garage({...s,fitOrders:{...s.fitOrders,[n]:{}}}).seats[seat];
    const cards=elements.map((e,i)=>{
      const pool=before.seats[seat][i], unit=plan.seats[seat][i];
      const limit=allowance(s,e), count=unit.wear.length;
      const wear=unit.wear[unit.active], fresh=count>pool.wear.length;
      const active=selected[i];
      const options=pool.wear.map((v,j)=>`<option value="${j}" ${v>=100?'disabled':''}
        ${active===j?'selected':''}>#${j+1} · ${pct(v)} ${v<100?'wear':''}</option>`).join('');
      return `<article class="cr-part">
        <div class="cr-photo" style="background-position:${i%3*50}% ${Math.floor(i/3)*100}%"></div>
        <div class="cr-spec">
          <header><b>${e.code}</b><strong class="${count>limit?'cr-gold':''}">${count} / ${limit}</strong></header>
          <div>${e.name}</div>
          <div class="cr-meter"><i style="width:${wear}%;background:var(--${wear>=80?'gold':'green'})"></i></div>
          <small>${fresh?'New':'Unit'} #${unit.active+1} · ${pct(wear)} ${wear<100?'wear':''}</small>
        </div>
        <footer>${mine&&n>1?`<select aria-label="R${n} ${e.code} installation" data-fit="${i}">
          <option value="auto">Auto · #${garageAuto[i].active+1}</option>${options}
          <option value="new" ${active==='new'?'selected':''}>New #${pool.wear.length+1}${pool.wear.length>=limit?' · '+fmt$(e.cost)+' excess fee':' · allocated'}</option>
        </select>`:`<small>${!n?'Final inventory':mine?'Factory fit':'Rival allocation'} · ${Math.max(0,limit-count)} unused</small>`}</footer>
      </article>`;
    }).join('');
    root.innerHTML=`${topbarHTML(true)}<main class="cr-wrap">
      <section class="cr-lead cr-engine">
        <div class="cr-kicker">${year(s)} / ENGINEERING · ${n?'ROUND '+n:'SEASON END'}</div>
        <h1 class="page">Power units</h1>
        <p>Each seat keeps its own parts through driver changes. Each card includes planned installations. Only excess parts cost money. Your actual qualifying position stays unchanged.</p>
        <div class="cr-tools">${dropdown(s,team)}
          ${drivers.map((d,j)=>`<button class="btn small ${j===index?'primary':''}" data-seat="${j}">#${d.no} · ${d.last}</button>`).join('')}
        </div>
      </section>
      <section class="cr-box cr-tools">
        <div><div class="cr-kicker">${n?'R'+n+' / INSTALLATION PLAN':'FINAL INSPECTION'}</div>
          <b class="${pending?.penalty?'cr-gold':''}">${pending?eventText(pending):n?'Retain current set · no penalty':'No further installations'}</b>
          ${pending?.fee?`<p>${pending.excessParts.map(e=>e.code+' #'+e.number+' · '+fmt$(e.cost)).join(' / ')}</p>`:''}
          ${work?`<p>Last DNF · R${work.n} · ${causes[work.cause]} · ${work.damageNote||'No additional damage'}</p>`:''}
        </div>
        <div><small>Team costs to date</small><br><b>${fmt$(plan.costs[team]||0)}</b></div>
        <a class="btn small" href="#/race">Race Control →</a>
      </section>
      <div class="cr-parts">${cards}</div>
      <section class="cr-box"><h2>Inspection log</h2>
        ${history.map(r=>`<div class="cr-event"><b>R${r.n} · ${driverById(r.driver,s)?.last||r.driver}</b><span>${eventText(r)}</span></div>`).join('')||'<p>Log a race to start tracking wear. Changes and DNF inspections will appear here.</p>'}
      </section>
      <details class="cr-box"><summary>Wear, costs &amp; grid rules</summary>
        <p>Report what you saw in Race Control. The simulator draws up to three distinct components using the cause, wear and recent faults. The primary component rotates between damaged incidents. The outcome stays the same on reload.</p>
        <p>Chance of any damage · Unknown 32% · Crash 37% · Heavy impact 88% · Other 0%. A mechanical or electrical stop always retires the primary part. An electrical stop only involves the MGU-K, energy store or control electronics.</p>
        <p>At 100% wear Auto reuses a usable spare before opening a new unit. Fitting a new unit beyond the allowance costs the amount shown in the selector, paid when you save the GP. Race Control shows grid drops for reference. Enter your actual position even if you qualify first.</p>
        <p>Photo · <a href="https://www.astonmartinf1.com/en-GB/news/announcement/aston-martin-aramco-and-honda-celebrate-new-era-at-tokyo-partnership-launch">Honda RA626H / Aston Martin Aramco</a> · Cards are illustrations based on <a href="https://serakota.seesaa.net/article/519787522.html">2026 component references</a>. <a href="https://www.formula1.com/en/latest/article/the-beginners-guide-to-f1-power-unit-penalties.2TSy7BFgEvdNLojGLWS3F1">Power unit rules</a></p>
      </details>
    </main>`;
    root.querySelector('[data-constructor]').onchange=e=>{team=e.target.value;index=0;paint();};
    root.querySelectorAll('[data-seat]').forEach(el=>el.onclick=()=>{index=Number(el.dataset.seat);paint();});
    root.querySelectorAll('[data-fit]').forEach(el=>el.onchange=()=>{
      s.fitOrders??={};
      const orders=s.fitOrders[n]??={};
      const list=orders[seat]??={};
      if(el.value==='auto')delete list[el.dataset.fit];
      else list[el.dataset.fit]=el.value==='new'?'new':Number(el.value);
      save();
      paint();
    });
  }
  paint();
}

function chart(team,comparison){
  const points=[team.start,...team.history];
  const x=i=>20+720*i/22, y=v=>131-(v-1)*12;
  const lines=[2,4,6,8,10].map(v=>`<path d="M20 ${y(v)}H740" stroke="#ffffff1e"/><text x="0" y="${y(v)+4}">${v}</text>`).join('');
  const other=[comparison.start,...comparison.history];
  const rival=other.map((v,i)=>i&&v!=null&&other[i-1]!=null?
    `<path d="M${x(i-1)} ${y(other[i-1])}L${x(i)} ${y(v)}" stroke="#b2b5c5" stroke-width="1.6" stroke-dasharray="4 3"/>`:'').join('');
  const plot=points.map((v,i)=>v==null?'':`
    ${i&&points[i-1]!=null?`<path d="M${x(i-1)} ${y(points[i-1])}L${x(i)} ${y(v)}" stroke="currentColor" stroke-width="2.6"/>`:''}
    <circle r="4" cx="${x(i)}" cy="${y(v)}" fill="currentColor"><title>${i?'Round '+i:'Launch'} · ${fixed(v)}</title></circle>`).join('');
  return `<div class="cr-scroll"><svg class="cr-chart" viewBox="0 0 760 160" role="img" aria-label="Car power by round" style="color:${teamById(team.id)?.color||'#fff'}">
    ${lines}${rival}${plot}${[0,4,8,12,16,20,22].map(i=>`<text x="${x(i)}" y="151" text-anchor="middle">${i?'R'+i:'Start'}</text>`).join('')}
  </svg></div>
  <p><b>${teamById(team.id).name}</b> · Solid line &nbsp; / &nbsp; ${teamById(comparison.id).name} · Dashed line</p>`;
}

export function renderHistory(root) {
  const s=getState();
  const live=seasonSummary(s);
  const seasons=[live,...s.seasonHistory.slice().reverse()];
  let selected=!live.resultsCount&&seasons.length>1?1:0,team=s.teamId;
  function paint(){
    const data=seasons[selected],done=selected>0||data.resultsCount===22;
    const row=data.teams?.find(r=>r.id===team);
    const transfers=(s.contractMoves||[]).filter(m=>m.season===data.season);
    const opponent=data.teams?.find(t=>t.id!==team&&(team===s.teamId||t.id===s.teamId));
    const show=done||data.resultsCount>0;
    const y=data.year||2025+data.season;
    root.innerHTML=`${topbarHTML(true)}<main class="cr-wrap">
      <section class="cr-lead"><div class="cr-kicker">CAREER / SEASON ${data.season} · ${done?'FINAL':data.resultsCount+' OF 22 ROUNDS'}${resetYear(y)?' · NEW REGULATIONS':''}</div>
        <div class="cr-tools"><h1 class="page">History</h1>
        <select aria-label="Season" data-season>${seasons.map((v,i)=>`<option value="${i}" ${i===selected?'selected':''}>${v.year||2025+v.season} · ${i?'Archive':'Current'}</option>`).join('')}</select></div>
        <div class="cr-parts">${[[done?'Champion':'Driver leader',data.driverChampion],[done?'Constructors’ champion':'Leading team',data.constructorChampion],['Your team',data.playerConstructorPos?'P'+data.playerConstructorPos:'—']].map(([title,value])=>`<div><small>${title}</small><h2>${show&&value?value:'—'}</h2></div>`).join('')}</div>
      </section>
      ${row?`<section class="cr-box">
        <div class="cr-tools"><h2>Car development</h2>${dropdown(s,team)}
          <b>${fixed(row.start)} → ${fixed(row.end)} · ${row.end>=row.start?'+':''}${fixed(row.end-row.start)}</b></div>
        ${opponent?chart(row,opponent):''}
        <p>Dots show car power on race day, before rounding to the Monoposto slider. Missing rounds have no recorded snapshot. Compare gains with points and DNFs below to see what reached the track.</p>
      </section>
      <section class="cr-box"><h2>Constructors</h2><div class="cr-scroll"><table class="tower">
        <thead><tr><th>Pos</th><th>Team</th><th>Start</th><th>${done?'Final':'Now'}</th><th>Wins</th><th>DNFs</th><th>Excess parts</th><th>Points</th></tr></thead>
        <tbody>${data.teams.map((t,i)=>`<tr class="${t.id===team?'me':''}"><td>${i+1}</td><td><button class="cr-link" data-team="${t.id}">${teamById(t.id).name}</button></td><td>${fixed(t.start)}</td><td>${fixed(t.end)}</td><td>${t.wins}</td><td>${t.dnfs}</td><td>${fmt$(t.fees)}</td><td><b>${t.points}</b></td></tr>`).join('')}</tbody>
      </table></div></section>
      <section class="cr-box"><h2>Drivers</h2><div class="cr-scroll"><table class="tower">
        <thead><tr><th>Pos</th><th>Driver</th><th>Age</th><th>Base speed</th><th>Risk</th><th>Wins</th><th>Podiums</th><th>DNFs</th><th>Points</th></tr></thead>
        <tbody>${data.table.map((d,i)=>`<tr><td>${i+1}</td><td>${d.name}</td><td>${d.age??'—'}</td><td>${d.speed}</td><td>${d.risk}</td><td>${d.wins}</td><td>${d.podiums}</td><td>${d.dnfs}</td><td><b>${d.points}</b></td></tr>`).join('')}</tbody>
      </table></div></section>`:'<section class="cr-box">This older save only kept a season summary. Detailed charts begin with results logged in this version.</section>'}
      ${transfers.length?`<section class="cr-box"><h2>Driver transfers</h2>${transfers.map(m=>`<div class="cr-event">${m.signedName} joined ${m.toTeam} in place of ${m.replacedName} · ${fmt$(m.costM)}</div>`).join('')}</section>`:''}
      ${data.changes?.length?`<section class="cr-box"><h2>Driver changes for ${y+1}</h2>${data.changes.map(line=>`<div class="cr-event">${line}</div>`).join('')}</section>`:''}
      <a class="btn small" href="#/matrix">Current championship →</a>
    </main>`;
    root.querySelector('[data-season]').onchange=e=>{selected=Number(e.target.value);paint();};
    const select=root.querySelector('[data-constructor]');
    if(select)select.onchange=e=>{team=e.target.value;paint();};
    root.querySelectorAll('[data-team]').forEach(el=>el.onclick=()=>{team=el.dataset.team;paint();root.querySelector('.cr-chart').scrollIntoView({block:'center'});});
  }
  paint();
}
