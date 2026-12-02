const $=id=>document.getElementById(id), API=p=>fetch('/api'+p).then(r=>r.json());
const post=(p,b)=>fetch('/api'+p,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b)}).then(r=>r.json());
const COL={Low:'#34D399',Medium:'#FBBF24',High:'#F43F5E'}, MON=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const NAMES={rainfall_mm:'Rainfall (mm)',rain_3m:'3-month rain (mm)',max_daily_mm:'Heaviest day (mm)',rainy_days:'Rainy days',elevation_m:'Elevation (m)',past_floods:'Floods, last 12 mo'};
const SEASONS=[[0,'Peak'],[6,'Jun'],[7,'Jul'],[8,'Aug'],[9,'Sep']], SECS=[['overview','Overview'],['districts','Districts'],['map','Map'],['forecast','Forecast'],['trends','Trends'],['patterns','Patterns'],['history','History'],['safety','Safety'],['science','Method']];
const cap=s=>s.replace(/\b\w/g,c=>c.toUpperCase()), th=()=>+$('th').value, charts={};
let META,DATA=[],season=0,sortK='score',sortD=-1,layer='score',lmap,lay,fmap,flay;
Chart.defaults.color='#7C8CA0';Chart.defaults.borderColor='#1B2533';Chart.defaults.font.family='DM Sans';

const mkMap=id=>{const m=L.map(id,{zoomSnap:.25,attributionControl:false,minZoom:3.5}).setView([22.5,79],4.75);return [m,L.layerGroup().addTo(m)]};
function chart(id,type,labels,data,color,opt={}){if(charts[id])charts[id].destroy();
  charts[id]=new Chart($(id),{type,data:{labels,datasets:[{data,backgroundColor:color,borderColor:Array.isArray(color)?color:color,tension:.35,pointRadius:2,borderWidth:type==='doughnut'?0:1.5}]},
    options:{maintainAspectRatio:false,plugins:{legend:{display:type==='doughnut',position:'bottom'}},...opt}})}
const kpi=(i,l,v,c,k)=>`<div class="kpi" style="--k:${k||'#22D3EE'}"><div class="ki">${i}</div><div class="kv">${v}</div><div class="kl">${l}</div><div class="kc">${c||''}</div></div>`;
const rows=(d,n)=>d.slice(0,n).map(p=>`<div class="r"><span>${p.district}</span><span class="t"><i style="width:${p.score}%;background:${COL[p.category]}"></i></span><b>${p.score}</b></div>`).join('');
const sname=()=>{const y=$('ysel').value;if(y==='live')return 'live conditions (last 30 days of rain)';return y!=='latest'?'the year '+y:season?'typical '+MON[season-1]:'peak-season conditions'};

async function load(){
  let y=$('ysel').value, d=null;
  if(y==='live'){d=await API('/live');if(!Array.isArray(d)){alert('Live data unavailable: '+(d.detail||'check the internet connection'));$('ysel').value='latest';y='latest';d=null}}
  DATA=d||(y==='latest'?await post('/scenario',{month:season}):await API('/year/'+y+'?rain_pct='+(+$('yrain').value||0)));
  overview(); table(); drawMap(); safetyFor(); alerts(); liveChip();
}
function overview(){
  const hi=DATA.filter(p=>p.score>=th()), avg=(DATA.reduce((a,p)=>a+p.score,0)/DATA.length).toFixed(1), top=DATA[0], m=META.metrics;
  $('ovsub').textContent=`Showing ${sname()} for ${DATA.length} districts. Risk scores run from 0 (safe) to 100 (flood likely).`;
  $('kpis').innerHTML=kpi('🌍','Districts tracked',DATA.length,'across India')+kpi('⚠️','Above warning line',hi.length,'score ≥ '+th(),hi.length?COL.High:COL.Low)
    +kpi('📊','Average risk score',avg,'out of 100')+kpi('📍','Highest risk',top.district,'score '+top.score,COL[top.category])
    +kpi('🌊','Floods on record',META.floods,`${META.years[0]}–${META.years[1]}`,COL.Medium)+kpi('🤖','Model accuracy',m.accuracy+'%','Random Forest','#818CF8');
  $('banner').className='banner'+(hi.length?' w':'');
  $('banner').textContent=hi.length?`Early warning: ${hi.map(p=>cap(p.district)).join(', ')} ${hi.length>1?'are':'is'} above the warning line of ${th()} for ${sname()}. Check official IMD, CWC and NDMA advisories.`:`No district is above the warning line of ${th()} for ${sname()}.`;
  const t=DATA.slice(0,10); chart('c1','bar',t.map(p=>cap(p.district)),t.map(p=>p.score),t.map(p=>COL[p.category]),{indexAxis:'y',plugins:{legend:{display:false}}});
  const n=c=>DATA.filter(p=>p.category===c).length; chart('c2','doughnut',['Low','Medium','High'],[n('Low'),n('Medium'),n('High')],Object.values(COL));
}
function table(){
  const q=$('q').value.toLowerCase(), keys=['score',...META.features];
  $('sbts').innerHTML=keys.map(k=>`<button class="sbt ${k===sortK?'on':''}" onclick="sortK='${k}';sortD=-1;table()">${k==='score'?'Risk score':NAMES[k]}</button>`).join('');
  const v=(p,k)=>k==='score'?p.score:(p.f[k]??-1);
  const d=DATA.filter(p=>(p.district+p.state).toLowerCase().includes(q)).sort((a,b)=>(v(a,sortK)-v(b,sortK))*sortD);
  $('tbl').innerHTML='<thead><tr><th>#</th><th>District</th><th>State</th><th>Score</th><th>Risk</th>'+META.features.map(f=>`<th>${NAMES[f]}</th>`).join('')+'</tr></thead><tbody>'+
   d.map((p,i)=>`<tr onclick="modal('${p.district}')"><td>${i+1}</td><td><b>${p.district}</b></td><td>${p.state}</td><td>${p.score}</td><td><span class="badge" style="background:${COL[p.category]}">${p.category}</span></td>${META.features.map(f=>`<td>${p.f[f]??'–'}</td>`).join('')}</tr>`).join('')+'</tbody>';
}
function info(p){$('mi').innerHTML=`<b style="font-size:.95rem">${cap(p.district)}</b><div class="note">${p.state}</div><p>Risk <b style="color:${COL[p.category]}">${p.score} (${p.category})</b></p><button class="sbt" style="margin-top:6px" onclick="modal('${p.district}')">Full report</button>`}
async function modal(d){
  const p=DATA.find(x=>x.district===d), s=await API('/seasonal/'+d);
  $('mb').innerHTML=`<div class="mn">${d}</div><div class="note">${p.state} · ${sname()}</div>
   <div class="mg"><div class="mv"><div class="mvv" style="color:${COL[p.category]}">${p.score}</div><div class="mvl">Risk score (${p.category})</div></div>
   ${META.features.map(f=>`<div class="mv"><div class="mvv">${p.f[f]??'–'}</div><div class="mvl">${NAMES[f]}</div></div>`).join('')}${p.rain7!=null?`<div class="mv"><div class="mvv">${p.rain7}</div><div class="mvl">Forecast rain, next 7 days (mm)</div></div><div class="mv"><div class="mvv" style="color:${COL[catOf(p.score_outlook)]}">${p.score_outlook}</div><div class="mvl">Score including the 7-day forecast</div></div>`:''}</div>
   <div class="ct" style="margin-bottom:6px">Why this score</div><ul class="ul">${why(p)}</ul><div class="ct" style="margin:10px 0 6px">Monsoon risk calendar</div><div class="cal">${s.map(x=>`<div style="background:${COL[x.category]}">${MON[x.month-1]}<b>${Math.round(x.score)}</b></div>`).join('')}</div>`;
  $('mo').classList.add('open');
}
async function trends(){
  const d=$('dist').value,[h,s]=await Promise.all([API('/history/'+d),API('/seasonal/'+d)]);
  chart('h1','bar',h.years,h.floods,'#F43F5E');chart('h2','bar',MON,h.monthly_rain,'#22D3EE');chart('h3','line',h.years,h.yearly_rain,'#818CF8');
  $('cal').innerHTML=s.map(x=>`<div style="background:${COL[x.category]}">${MON[x.month-1]}<b>${Math.round(x.score)}</b></div>`).join('');
}
async function run(){
  const r=await post('/scenario',{rain_pct:+$('rain').value,days_pct:+$('days').value,month:+$('fmon').value});
  const hi=r.filter(p=>p.score>=th()), avg=r.reduce((a,p)=>a+p.score,0)/r.length, base=DATA.reduce((a,p)=>a+p.score,0)/DATA.length;
  $('fk').innerHTML=kpi('⚠️','Above warning line',hi.length,'of '+r.length+' districts',hi.length?COL.High:COL.Low)+kpi('📈','Average scenario risk',avg.toFixed(1),(avg-base>=0?'+':'')+(avg-base).toFixed(1)+' vs dashboard view')
    +kpi('🔺','Highest risk',r[0].district,'score '+r[0].score,COL[r[0].category])+kpi('🔻','Lowest risk',r[r.length-1].district,'score '+r[r.length-1].score,COL.Low);
  $('frank').innerHTML=rows(r,12); flay.clearLayers();outline(flay);
  r.forEach(p=>L.circleMarker([p.lat,p.lon],{radius:7+p.score/6,color:COL[p.category],weight:2,fillColor:COL[p.category],fillOpacity:.3}).bindTooltip(`${cap(p.district)}: ${p.score}`).addTo(flay));
}
async function init(){
  META=await API('/meta'); const m=META.metrics;
  $('meta').textContent=`Data: ${META.source}. Labels: ${META.labels}. Random Forest: accuracy ${m.accuracy}%, precision ${m.precision}%, recall ${m.recall}% on ${m.records} district-months.`;
  $('nav').innerHTML=SECS.map(([i,n])=>`<a class="nl" href="#${i}">${n}</a>`).join('');
  $('sp').innerHTML=SEASONS.map(([v,n])=>`<button class="pill ${v===0?'on':''}" data-v="${v}">${n}</button>`).join('');
  $('sp').onclick=e=>{const b=e.target.closest('.pill');if(!b)return;season=+b.dataset.v;document.querySelectorAll('.pill').forEach(x=>x.classList.toggle('on',x===b));load()};
  $('dist').innerHTML=META.districts.map(d=>`<option value="${d}">${cap(d)}</option>`).join('');$('dist').value=META.districts.includes('satna')?'satna':META.districts[0];
  $('fmon').innerHTML='<option value="0">Peak season</option>'+MON.map((x,i)=>`<option value="${i+1}">Typical ${x}</option>`).join('');
  $('factors').innerHTML=Object.entries(META.importance).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="r" style="grid-template-columns:130px 1fr 40px"><span style="text-transform:none">${NAMES[k]}</span><span class="t"><i style="width:${Math.min(100,v*2.5)}%;background:#22D3EE"></i></span><b>${v}%</b></div>`).join('');
  [lmap,lay]=mkMap('lmap');[fmap,flay]=mkMap('fmap');
  extraInit();$('q').oninput=table;$('run').onclick=run;$('dist').onchange=()=>{trends();safetyFor()};$('mx').onclick=()=>$('mo').classList.remove('open');$('mo').onclick=e=>{if(e.target.id==='mo')$('mo').classList.remove('open')};
  [['rain','rv','%'],['days','dv','%']].forEach(([a,b,u])=>$(a).oninput=()=>$(b).textContent=$(a).value+u);
  $('th').oninput=()=>{$('thv').textContent=$('th').value;overview();alerts();safetyFor()};
  setInterval(()=>{if($('ysel').value==='live')load()},600000);
  await load(); trends(); run(); yearOutlook(); loadEvents(); loadPatterns(); loadCWC();
  setTimeout(()=>{lmap.invalidateSize();fmap.invalidateSize()},300);
}
function fail(e){
  console.error(e);
  const m=String(e&&e.message||e);
  const why=/extraInit|liveChip|safetyFor|loadCWC|loadEvents|loadPatterns|yearOutlook|alerts is not defined|geoReady|outline|stateCard/.test(m)
    ?'The file <b>frontend/extra.js</b> is missing or is an old copy. Copy the latest extra.js into the frontend folder.'
    :/Unexpected token|JSON|districts|undefined/.test(m)?'The server answered with an error. Look at the terminal where <b>py run.py</b> is running, and copy the latest <b>backend/main.py</b>, <b>data_loader.py</b> and <b>live.py</b>.'
    :'Make sure all four files (index.html, style.css, app.js, extra.js) are the latest versions.';
  document.body.insertAdjacentHTML('afterbegin',`<div style="position:relative;z-index:5000;margin:70px 20px 0;padding:14px 18px;border:1px solid #F43F5E;background:#2a0f19;color:#fff;border-radius:10px;font:14px/1.5 system-ui">
    <b>Dashboard could not start.</b> ${why}<br><small>Technical detail: ${m}. After copying files press Ctrl + F5.</small></div>`);
}
window.addEventListener('error',ev=>{if(!document.querySelector('#kpis')?.innerHTML)fail(ev.error||ev.message)});
init().catch(fail);
