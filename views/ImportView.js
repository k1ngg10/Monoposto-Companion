import {readTable,reviewRows} from '../engine/recognition.js';

// The original screenshot stays in memory only. Keep a small strip for each
// row so players can compare it directly to editable matches.
async function extract(file, roster, qualifying) {
  if(file.size>16*1024*1024 || !['image/jpeg','image/webp','image/png'].includes(file.type))
    throw new Error('Unsupported image');
  const bitmap=await createImageBitmap(file);
  try {
    const image=document.createElement('canvas');
    image.width=Math.min(2304,bitmap.width);
    image.height=Math.round(bitmap.height*image.width/bitmap.width);
    if(image.height>image.width||image.height<220)throw new Error('Use a landscape screenshot');
    const ctx=image.getContext('2d',{willReadFrequently:true});
    ctx.drawImage(bitmap,0,0,image.width,image.height);
    return readTable(ctx.getImageData(0,0,image.width,image.height),roster,qualifying).slice(0,24).map(row=>{
      const strip=document.createElement('canvas');
      strip.width=850;
      strip.height=Math.ceil(row.height*850/image.width);
      strip.setAttribute('aria-label','Original standings row');
      strip.getContext('2d').drawImage(image,0,row.top,image.width,row.height,0,0,strip.width,strip.height);
      return {...row,strip};
    });
  } finally { bitmap.close(); }
}

export async function pickResults(files,roster,qualifying,apply) {
  const dlg=document.createElement('dialog');
  dlg.className='cr-review';
  dlg.innerHTML=`<div class="cr-tools"><h2>Review ${qualifying?'qualifying':'race'} results</h2>
    <button class="btn small" type="button" data-close>Cancel</button></div>
    <p role="status">Reading screenshots on this device…</p><div data-rows></div>
    <div class="cr-tools"><strong role="alert"></strong><button type="button" class="btn primary" disabled data-apply>Apply to draft</button></div>`;
  document.body.append(dlg);
  const close=()=>dlg.close();
  window.addEventListener('hashchange',close,{once:true});
  dlg.onclose=()=>{window.removeEventListener('hashchange',close);dlg.remove();};
  dlg.querySelector('[data-close]').onclick=close;
  dlg.showModal();
  const found=[];
  let missed=0;
  for(const file of files.slice(0,8)){
    if(!dlg.open)return;
    try{
      const rows=await extract(file,roster,qualifying);
      if(!rows.length)missed++;
      found.push(...rows);
    }catch{missed++;}
  }
  const rows=reviewRows(found);
  const info=dlg.querySelector('p');
  info.textContent=(files.length>8?'Only the first 8 files were scanned. ':'')+
    (missed?missed+' unreadable image(s). ':'')+
    (rows.length?`${rows.length} rows found. Compare each strip with the fields below. Select one row per driver. Amber rows need review. `+
      (qualifying?'Missing times can be entered manually.':'Only positions and detected DNFs are imported. Set DNF causes in Race Control.')
      :'Try full-width, landscape PNG, WebP or JPEG standings screenshots (up to 16 MB each), or enter results manually.');
  if(!rows.length)return;
  const controls=rows.map(row=>{
    const div=document.createElement('div');
    const dnf=!qualifying&&row.time==='DNF';
    const good=row.id&&(row.position||dnf)&&!row.conflict;
    div.className='cr-read'+(!good||(qualifying&&!row.time)?' check':'');
    div.innerHTML=`<div><input type="checkbox" aria-label="Include row" ${good?'checked':''}>
      <select aria-label="Position"><option value="">Place</option>${roster.map((d,i)=>`<option value="${i+1}">P${i+1}</option>`).join('')}${qualifying?'':'<option value="DNF">DNF</option>'}</select>
      <select aria-label="Driver"><option value="">Choose driver</option></select>
      ${qualifying?'<input type="text" aria-label="Time" placeholder="1:10.000" maxlength="15">':''}</div>`;
    div.prepend(row.strip);
    const [place,driver]=div.querySelectorAll('select');
    for(const d of roster)driver.add(new Option(d.name,d.id));
    driver.value=row.id;
    place.value=dnf?'DNF':row.position||'';
    const time=div.querySelector('[type=text]');
    if(time)time.value=row.time;
    const use=div.querySelector('[type=checkbox]');
    div.onchange=e=>{if(e.target!==use)use.checked=true;};
    dlg.querySelector('[data-rows]').append(div);
    return {use,driver,place,time};
  });
  const button=dlg.querySelector('[data-apply]');
  button.disabled=false;
  button.onclick=()=>{
    try {
      const picks=controls.filter(x=>x.use.checked).map(x=>({id:x.driver.value,
        position:x.place.value==='DNF'?null:Number(x.place.value),time:x.time?.value.trim()}));
      if(!picks.length)throw new Error('Select at least one row.');
      apply(picks);
      close();
    } catch(err){dlg.querySelector('[role=alert]').textContent=err.message;}
  };
}
