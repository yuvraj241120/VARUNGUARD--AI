/* Extra features: real India map (state/district), full screen, year-wise outlook, past floods, safety. */
const norm=s=>(s||'').toLowerCase().replace(/&/g,'and').replace(/[^a-z ]/g,' ').replace(/\s+/g,' ').trim();
const ALIAS={'nct of delhi':'delhi','orissa':'odisha','uttaranchal':'uttarakhand','jammu and kashmir':'jammu and kashmir'};
const STS=['andhra pradesh','arunachal pradesh','assam','bihar','chhattisgarh','goa','gujarat','haryana','himachal pradesh','jharkhand','karnataka','kerala','madhya pradesh','maharashtra','manipur','meghalaya','mizoram','nagaland','odisha','punjab','rajasthan','sikkim','tamil nadu','telangana','tripura','uttar pradesh','uttarakhand','west bengal','delhi','jammu and kashmir','ladakh'];
const sk=f=>{for(const v of Object.values(f.properties||{})){if(typeof v!=='string')continue;const n=norm(v),a=ALIAS[n]||n;if(STS.includes(a))return a}return ''};
const catOf=s=>s<33?'Low':s<66?'Medium':'High';
const GJ=['/api/geo/states','https://raw.githubusercontent.com/geohacker/india/master/state/india_state.geojson','https://cdn.jsdelivr.net/gh/geohacker/india@master/state/india_state.geojson','https://raw.githubusercontent.com/Subhash9325/GeoJson-Data-of-Indian-States/master/Indian_States'];
let SG=null,mview='state',sfTab='Before';
const fs=el=>document.fullscreenElement?document.exitFullscreen():(el.requestFullscreen&&el.requestFullscreen());
const lab={permanent:true,direction:'center',className:'stl'};

function extraInit(){
  const y0=META.years[0],y1=META.years[1];
  $('ysel').innerHTML='<option value="latest">Peak season</option><option value="live">● Live now (API)</option>'+Array.from({length:y1-y0+7},(_,i)=>y0+i).map(y=>`<option value="${y}">${y}${y>y1?' (forecast)':''}</option>`).join('');
  $('ysel').onchange=load;
  $('ydist').innerHTML=META.districts.map(d=>`<option value="${d}">${cap(d)}</option>`).join('');$('ydist').value=$('dist').value;
  $('yto').innerHTML=[1,2,3,4,5,6,8,10].map(n=>`<option value="${y1+n}">${y1+n}</option>`).join('');$('yto').value=y1+6;
  $('ydist').onchange=$('yto').onchange=yearOutlook;
  $('yrain').oninput=()=>{$('yrv').textContent=$('yrain').value+'%'};$('yrain').onchange=()=>{yearOutlook();if($('ysel').value!=='latest')load()};
  $('fsb').onclick=()=>fs(document.documentElement);
  document.addEventListener('fullscreenchange',()=>setTimeout(()=>{lmap.invalidateSize();fmap.invalidateSize()},250));
  loadGeo();
  safeInit();kitInit();
  $('rep').onclick=report;$('cmpgo').onclick=compareYears;
  const yo=$('ysel').innerHTML.replace('<option value="latest">Peak season</option>','').replace('<option value="live">● Live now (API)</option>','');$('cmpA').innerHTML=yo;$('cmpB').innerHTML=yo;$('cmpA').value=y1-1;$('cmpB').value=y1;
}
const STC={'andhra pradesh':'AP','arunachal pradesh':'AR','assam':'AS','bihar':'BR','chhattisgarh':'CG','goa':'GA','gujarat':'GJ','haryana':'HR','himachal pradesh':'HP','jharkhand':'JH','karnataka':'KA','kerala':'KL','madhya pradesh':'MP','maharashtra':'MH','manipur':'MN','meghalaya':'ML','mizoram':'MZ','nagaland':'NL','odisha':'OD','punjab':'PB','rajasthan':'RJ','sikkim':'SK','tamil nadu':'TN','telangana':'TG','tripura':'TR','uttar pradesh':'UP','uttarakhand':'UK','west bengal':'WB','delhi':'DL','jammu and kashmir':'JK','ladakh':'LA'};
function outline(g){if(SG)L.geoJSON(SG,{color:'#5B6B80',weight:1,fillColor:'#141D29',fillOpacity:1,interactive:false}).addTo(g)}
function geoReady(){drawMap();const b=L.geoJSON(SG).getBounds();[lmap,fmap].forEach(m=>{m.invalidateSize();m.fitBounds(b,{padding:[6,6]})});run()}
function stateCard(k,agg){
  const d=agg[k];if(!d)return `<b style="font-size:1rem">${cap(k)}</b><p class="note">No tracked district for this state yet. Add districts in backend/data_loader.py or put government CSVs in data/rainfall/.</p>`;
  const top=Math.max(...d.map(p=>p.score)),c=catOf(top),av=f=>(d.reduce((s,p)=>s+(+p.f[f]||0),0)/d.length).toFixed(0);
  return `<b style="font-size:1rem">${cap(k)}</b> <span class="badge" style="background:${COL[c]}">${c}</span>
   <div class="note">${d.length} tracked district${d.length>1?'s':''} · worst score ${top}</div>
   <div class="r" style="grid-template-columns:1fr auto;font-size:.72rem"><span>Avg rainfall (mm)</span><b>${av('rainfall_mm')}</b><span>Avg elevation (m)</span><b>${av('elevation_m')}</b><span>Floods, last 12 months</span><b>${av('past_floods')}</b></div>`+
   [...d].sort((a,b)=>b.score-a.score).map(p=>`<div class="r" style="grid-template-columns:92px 1fr 28px;cursor:pointer" onclick="modal('${p.district}')"><span>${p.district}</span><span class="t"><i style="width:${p.score}%;background:${COL[p.category]}"></i></span><b>${p.score}</b></div>`).join('')+'<p class="note">Click a district for its full report.</p>';
}
function drawMap(){
  lay.clearLayers();
  const agg={};DATA.forEach(p=>(agg[norm(p.state)]=agg[norm(p.state)]||[]).push(p));
  const top=k=>agg[k]?Math.max(...agg[k].map(p=>p.score)):null,seen=new Set();
  const base=f=>{const s=top(sk(f));return{color:'#8FA3B8',weight:1,fillColor:s!=null?COL[catOf(s)]:'#141D29',fillOpacity:s!=null?.6:1}};
  if(SG){const gl=L.geoJSON(SG,{style:base,onEachFeature:(f,l)=>{const k=sk(f),s=top(k);if(s!=null)seen.add(k);
    l.bindTooltip(`<b>${cap(k||'State')}</b><br>${s!=null?'Risk '+s+' ('+catOf(s)+')':'No tracked district'}`,{sticky:true,className:'stt'});
    l.on({mouseover:ev=>{ev.target.setStyle({weight:2.5,color:'#fff'});ev.target.bringToFront();$('mi').innerHTML=stateCard(k,agg)},mouseout:ev=>gl.resetStyle(ev.target),click:()=>{$('mi').innerHTML=stateCard(k,agg)}});
    if(s!=null)L.tooltip({permanent:true,direction:'center',className:'stl'}).setContent(`${STC[k]||cap(k)}<br>${s}`).setLatLng(l.getBounds().getCenter()).addTo(lay)}}).addTo(lay)}
  {Object.keys(agg).filter(k=>!seen.has(k)).forEach(k=>{const p=agg[k][0],s=top(k);
    L.circleMarker([p.lat,p.lon],{radius:14,color:COL[catOf(s)],fillOpacity:.4}).bindTooltip(`${cap(k)}<br>${s}`,lab).on('click',()=>{$('mi').innerHTML=stateCard(k,agg)}).addTo(lay)})}
  $('leg').innerHTML=Object.entries(COL).map(([k,c])=>`<div class="lr"><i class="lq" style="background:${c}"></i>${k} risk</div>`).join('')+'<div class="lr"><i class="lq" style="background:#141D29;border:1px solid #8FA3B8"></i>No tracked district</div>'+(SG?'':'<div class="note">Loading state boundaries...</div>');
}
async function yearOutlook(){
  const d=$('ydist').value,r=await API(`/yeartrend/${d}?to=${$('yto').value}&rain_pct=${$('yrain').value}`),H=r.history,F=r.forecast,n=H.length;
  const yrs=[...H.map(x=>x.year),...F.map(x=>x.year)];
  const hist=yrs.map((_,i)=>i<n?H[i].peak:null), fc=yrs.map((_,i)=>i<n-1?null:i===n-1?H[n-1].peak:F[i-n].peak);
  if(charts.yt)charts.yt.destroy();
  charts.yt=new Chart($('yt'),{type:'line',data:{labels:yrs,datasets:[{label:'Recorded (peak score)',data:hist,borderColor:'#22D3EE',backgroundColor:'#22D3EE',tension:.3},{label:'Forecast',data:fc,borderColor:'#FBBF24',backgroundColor:'#FBBF24',borderDash:[6,5],tension:.3}]},
    options:{maintainAspectRatio:false,scales:{y:{min:0,max:100,title:{display:true,text:'Peak monthly risk score'}}},plugins:{legend:{position:'bottom'}}}});
  const row=(x,t)=>`<tr><td>${x.year}</td><td>${t}</td><td>${x.peak}</td><td><span class="badge" style="background:${COL[catOf(x.peak)]}">${catOf(x.peak)}</span></td><td>${Math.round(x.rain)}</td></tr>`;
  $('ytbl').innerHTML='<thead><tr><th>Year</th><th>Type</th><th>Peak</th><th>Risk</th><th>Rain mm</th></tr></thead><tbody>'+H.map(x=>row(x,'Recorded')).join('')+F.map(x=>row(x,'Forecast')).join('')+'</tbody>';
}

async function loadEvents(){
  const EV=await API('/events'); if(!EV.length){$('hk').innerHTML='<p class="note">No data/historical_floods.csv found.</p>';return}
  const num=v=>+v||0, mon=Array(12).fill(0), sc={}; let dead=0;
  EV.forEach(e=>{dead+=num(e.deaths_approx);const i=MON.indexOf(String(e.month).slice(0,3));if(i>=0)mon[i]++;String(e.states).split('/').forEach(s=>{s=s.trim();sc[s]=(sc[s]||0)+1})});
  const ms=mon.slice(5,9).reduce((a,b)=>a+b,0), ts=Object.entries(sc).sort((a,b)=>b[1]-a[1])[0], w=[...EV].sort((a,b)=>num(b.deaths_approx)-num(a.deaths_approx))[0];
  const cs=k=>EV.filter(e=>String(e.cause).toLowerCase().includes(k)).length;
  $('hk').innerHTML=kpi('📜','Events analysed',EV.length,`${EV[0].year}–${EV[EV.length-1].year}`)+kpi('☠️','Deaths in listed events (approx.)',dead.toLocaleString(),'where a figure is known',COL.High)
    +kpi('🗓️','In June–September',ms+' of '+EV.length,'monsoon season',COL.Medium)+kpi('📍','Most frequent state',ts[0],ts[1]+' events','#818CF8');
  const d=EV.filter(e=>num(e.deaths_approx)).sort((a,b)=>num(b.deaths_approx)-num(a.deaths_approx));
  chart('e1','bar',d.map(e=>`${e.event} (${e.year})`),d.map(e=>num(e.deaths_approx)),'#F43F5E',{indexAxis:'y',plugins:{legend:{display:false}}});
  chart('e2','bar',MON,mon,'#22D3EE',{plugins:{legend:{display:false}}});
  $('ins').innerHTML=`<ul class="ul"><li><b>${ms} of ${EV.length}</b> events fall in the June–September monsoon, so the warning line matters most in these months.</li>
   <li>Deadliest listed event: <b>${w.event} (${w.year})</b>, about ${num(w.deaths_approx).toLocaleString()} deaths.</li>
   <li><b>${cs('rain')}</b> events involved extreme or very heavy rain, <b>${cs('landslide')+cs('flash')}</b> involved landslides or flash floods, and <b>${cs('overflow')+cs('breach')+cs('dam')}</b> involved river overflow, embankment breaches or dam releases.</li>
   <li>Reference figure: about 40 million hectares of India (roughly 12% of its land) is considered flood-prone (Rashtriya Barh Aayog, 1980).</li></ul>`;
  $('etbl').innerHTML='<thead><tr><th>Year</th><th>Event</th><th>State</th><th>Deaths</th><th>Main cause</th></tr></thead><tbody>'+EV.map(e=>`<tr><td>${e.year}</td><td><b>${e.event}</b></td><td>${e.states}</td><td>${e.deaths_approx||'–'}</td><td style="text-transform:none">${e.cause}</td></tr>`).join('')+'</tbody>';
}

const SAFE={
 Before:['Know your area: check if your home or route is flood-prone and learn the nearest shelter and high ground.','Save emergency numbers and keep your phone charged.','Pack an emergency kit: drinking water, dry food, torch, power bank, medicines, first-aid, and documents in a waterproof bag.','Move valuables, electricals and documents to upper floors; keep a family meeting point.','Clear drains and gutters near your home; do not dump waste in drains.','Follow IMD and CWC forecasts and NDMA Sachet alerts during the monsoon.'],
 During:['Move to higher ground or the designated shelter as soon as an evacuation order or warning arrives.','Switch off mains electricity and gas if water is entering the house.','Never walk, swim or drive through flood water: 15 cm can knock a person down and 60 cm can float a car.','Stay away from rivers, drains, bridges and fallen power lines.','Boil or purify drinking water; avoid food touched by flood water.','Keep children and elderly people with you and help neighbours if safe.'],
 After:['Return only when authorities say it is safe.','Check for structural damage and do not use wet electrical appliances until inspected.','Disinfect the house, throw away spoiled food, and avoid contact with flood water.','Photograph damage for insurance and relief claims.','Watch for snakes, mosquitoes and waterborne illness such as cholera, typhoid and dengue; seek medical help early.','Report damaged roads, power lines and water sources to the local authority.']};
const LVL={Low:'Stay informed. Check forecasts, know your nearest shelter, keep drains clear and save emergency numbers.',
 Medium:'Prepare now. Pack the emergency kit, plan your evacuation route, move valuables higher, avoid river banks and watch official alerts daily.',
 High:'Act now. Follow evacuation orders, move to higher ground or a shelter, switch off electricity, keep your phone charged and call the district control room (1077) if you need help.'};
function safeInit(){
  $('sfTabs').innerHTML=Object.keys(SAFE).map(k=>`<button class="sbt ${k===sfTab?'on':''}" onclick="sfTab='${k}';safeInit()">${k} a flood</button>`).join('');
  $('sfCol').innerHTML=`<ul class="ul" style="font-size:.88rem">${SAFE[sfTab].map(x=>`<li>${x}</li>`).join('')}</ul>`;
  const L2=a=>a.map(x=>`<li>${x}</li>`).join('');
  $('sfStr').innerHTML=L2(['<b>Embankments and levees</b> along rivers','<b>Dams and reservoirs</b> with flood cushions and safe release rules','<b>Better drainage</b> and storm-water systems in cities','<b>Flood-proof housing</b> with raised plinths in prone areas','<b>Wetland and floodplain restoration</b> to hold water']);
  $('sfNon').innerHTML=L2(['<b>Flood forecasting and early warning</b> with river-level telemetry','<b>Floodplain zoning</b> to stop building in high-risk areas','<b>Community drills</b> and awareness in schools and villages','<b>Flood insurance</b> and quick relief funds','<b>Clear evacuation plans</b> and shelters with a named owner']);
  $('sfHelp').innerHTML=L2(['<span class="help">112</span> National emergency number','<span class="help">1078</span> NDMA disaster helpline','<span class="help">1070</span> State control room · <span class="help">1077</span> District control room','NDMA <b>Sachet</b> app: official alerts','IMD <b>Mausam</b> app and CWC flood forecasts']);
  safetyFor();
}
function safetyFor(){
  const d=$('dist')?.value,p=DATA.find(x=>x.district===d); if(!p){return}
  $('sfT').textContent=`${cap(d)}: ${p.category} risk (${p.score}) for ${sname()}`;
  $('sfLvl').innerHTML=`<div class="lvl" style="--c:${COL[p.category]}">${LVL[p.category]}</div>`;
}

function alerts(){
  const t=th(), lv=p=>p.score>=85?['Severe','#F43F5E']:p.score>=t?['Warning','#FB923C']:p.score>=t-15?['Watch','#FBBF24']:null;
  const a=DATA.map(p=>[p,lv(p)]).filter(x=>x[1]);
  $('alerts').innerHTML=a.length?a.slice(0,12).map(([p,l])=>`<div class="r" style="grid-template-columns:130px 90px 1fr 36px"><span>${p.district}</span><span class="badge" style="background:${l[1]};text-align:center">${l[0]}</span><span class="t"><i style="width:${p.score}%;background:${l[1]}"></i></span><b>${p.score}</b></div>`).join(''):'<p class="note">No Watch, Warning or Severe alerts for this view.</p>';
}
async function compareYears(){
  const A=$('cmpA').value,B=$('cmpB').value,[a,b]=await Promise.all([API('/year/'+A),API('/year/'+B)]),m={};a.forEach(p=>m[p.district]=p.score);
  const rows=b.filter(p=>p.district in m).map(p=>({d:p.district,s:p.state,a:m[p.district],b:p.score,c:+(p.score-m[p.district]).toFixed(1)})).sort((x,y)=>y.c-x.c);
  const up=rows.filter(r=>r.c>5).length,dn=rows.filter(r=>r.c<-5).length,avg=rows.reduce((s,r)=>s+r.c,0)/(rows.length||1);
  $('cmpk').innerHTML=kpi('🔺','Districts with higher risk',up,`${B} vs ${A}`,COL.High)+kpi('🔻','Districts with lower risk',dn,`${B} vs ${A}`,COL.Low)+kpi('📊','Average change',(avg>=0?'+':'')+avg.toFixed(1),'score points');
  $('cmpt').innerHTML=`<thead><tr><th>District</th><th>State</th><th>${A}</th><th>${B}</th><th>Change</th></tr></thead><tbody>`+rows.map(r=>`<tr><td><b>${r.d}</b></td><td>${r.s}</td><td>${r.a}</td><td>${r.b}</td><td style="color:${r.c>5?COL.High:r.c<-5?COL.Low:'inherit'}">${r.c>0?'+':''}${r.c}</td></tr>`).join('')+'</tbody>';
}
async function loadPatterns(){
  const r=await API('/patterns'),f=Object.entries(r.corr).sort((a,b)=>b[1]-a[1]);
  chart('p1','bar',f.map(x=>NAMES[x[0]]),f.map(x=>x[1]),'#22D3EE',{indexAxis:'y',plugins:{legend:{display:false}}});
  chart('p2','bar',MON,r.monthly,'#FBBF24',{plugins:{legend:{display:false}}});
  const s=Object.entries(r.states).slice(0,10);chart('p3','bar',s.map(x=>x[0]),s.map(x=>x[1]),'#F43F5E',{indexAxis:'y',plugins:{legend:{display:false}}});
  $('patsub').textContent=`Based on every recorded district-month, ${r.years[0]}–${r.years[1]}.`;
  $('pins').innerHTML=`<ul class="ul"><li>Strongest link with floods: <b>${NAMES[f[0][0]]}</b> (correlation ${f[0][1]}).</li><li>Month with the most floods: <b>${MON[r.peak_month-1]}</b>.</li><li>Flood count is ${r.slope>0.05?'rising':r.slope<-0.05?'falling':'roughly flat'} across the years (${r.slope>0?'+':''}${r.slope} floods per year).</li><li>States with the most recorded floods: <b>${s.slice(0,3).map(x=>cap(x[0])).join(', ')}</b>.</li></ul>`;
}
const KIT=['Drinking water (3 litres per person per day)','Dry food for 3 days','Torch, spare batteries, power bank','First-aid box and regular medicines','ID, insurance and land papers in a waterproof bag','Whistle, radio and emergency contact list'];
function kitInit(){$('kit').innerHTML=KIT.map((k,i)=>`<label style="display:block;margin-bottom:5px"><input type="checkbox" id="k${i}" ${localStorage.getItem('k'+i)?'checked':''} onchange="this.checked?localStorage.setItem('k${i}',1):localStorage.removeItem('k${i}')"> ${k}</label>`).join('')}
function why(p){
  const avg=f=>DATA.reduce((s,x)=>s+(+x.f[f]||0),0)/DATA.length;
  return META.features.filter(f=>p.f[f]!=null&&f!=='elevation_m').map(f=>{const a=avg(f),v=+p.f[f];return a?`<li>${NAMES[f]}: <b>${v}</b> (${(v/a).toFixed(1)}× the average of ${a.toFixed(1)})</li>`:''}).join('')+(p.f.elevation_m!=null?`<li>Elevation ${p.f.elevation_m} m: ${p.f.elevation_m<100?'low-lying land holds water longer':'higher ground drains faster'}</li>`:'');
}
async function report(){
  const d=$('dist').value,[p,s,t]=await Promise.all([post('/predict',{district:d}),API('/seasonal/'+d),API('/yeartrend/'+d+'?to='+(META.years[1]+3))]);
  const row=x=>`<tr><td>${x.year}</td><td>${x.peak}</td><td>${catOf(x.peak)}</td></tr>`;
  const html=`<!doctype html><meta charset=utf-8><title>Flood risk report: ${cap(d)}</title><style>body{font:15px/1.6 system-ui;max-width:780px;margin:30px auto;padding:0 16px;color:#10222B}h1{margin:0}table{border-collapse:collapse;width:100%}td,th{border:1px solid #ccd;padding:6px 10px;text-align:left}.s{font-size:44px;font-weight:700;color:${COL[p.category]}}</style>
  <h1>VARUNGUARD AI: Flood Risk Report</h1><p>${cap(d)} · generated ${new Date().toLocaleDateString()}</p>
  <p class=s>${p.score} / 100 <small style="font-size:18px">${p.category} risk</small></p>
  <h3>Current conditions</h3><ul>${META.features.map(f=>`<li>${NAMES[f]}: ${(+p.inputs[f]).toFixed(1)}</li>`).join('')}</ul>
  <h3>Typical risk by month</h3><p>${s.map(x=>MON[x.month-1]+' '+Math.round(x.score)).join(' · ')}</p>
  <h3>Year-wise peak risk (recorded and forecast)</h3><table><tr><th>Year</th><th>Peak score</th><th>Level</th></tr>${t.history.slice(-5).map(row).join('')}${t.forecast.map(row).join('')}</table>
  <h3>Recommended action</h3><p>${LVL[p.category]}</p>
  <p style="color:#667;font-size:12px">Data: ${META.source}. Decision-support prototype, not an official warning. Follow IMD, CWC and NDMA advisories.</p>`;
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([html],{type:'text/html'}));a.download=`flood_report_${d.replace(/ /g,'_')}.html`;a.click();
}

async function loadCWC(){
  const r=await API('/cwc'); if(!r.rows){$('cwcsrc').textContent='Add data/cwc_flood_damage_1953_2016.csv to see government flood statistics.';return}
  const R=r.rows,Y=R.map(x=>x.year),T=r.trend,fmt=n=>Math.round(n).toLocaleString('en-IN');
  $('cwcsrc').textContent='Real government data. Source: '+r.source+'.';
  $('ck').innerHTML=kpi('🧾','Years covered',`${Y[0]}–${Y[Y.length-1]}`,'CWC national record')+kpi('☠️','Lives lost in total',fmt(r.total_lives),'about '+fmt(r.avg_lives)+' per year',COL.High)
    +kpi('📅','Deadliest year',r.worst.lives.year,fmt(r.worst.lives.human_lives_lost)+' lives lost',COL.High)+kpi('💰','Costliest year',r.worst.damage.year,'Rs '+fmt(r.worst.damage.total_damage_cr)+' crore',COL.Medium)
    +kpi('🌾','Largest area affected',r.worst.area.year,r.worst.area.area_affected_mha+' million hectares','#818CF8');
  chart('g1','bar',Y,R.map(x=>x.human_lives_lost),'#F43F5E',{plugins:{legend:{display:false}}});
  chart('g2','bar',Y,R.map(x=>x.total_damage_cr),'#FBBF24',{plugins:{legend:{display:false}}});
  chart('g3','line',Y,R.map(x=>x.area_affected_mha),'#22D3EE',{plugins:{legend:{display:false}}});
  chart('g4','bar',r.decades.map(d=>d.decade+'s'),r.decades.map(d=>d.lives),'#818CF8',{plugins:{legend:{display:false}}});
  const fy=T.human_lives_lost.future.map(x=>x.year),labels=[...Y,...fy],n=Y.length;
  if(charts.g5)charts.g5.destroy();
  charts.g5=new Chart($('g5'),{type:'line',data:{labels,datasets:[{label:'Recorded',data:[...R.map(x=>x.human_lives_lost),...fy.map(()=>null)],borderColor:'#F43F5E',pointRadius:1,tension:.2},
    {label:'Linear trend',data:[...T.human_lives_lost.fit,...T.human_lives_lost.future.map(x=>x.value)],borderColor:'#FBBF24',borderDash:[6,5],pointRadius:0}]},options:{maintainAspectRatio:false,plugins:{legend:{position:'bottom'}}}});
  const dc=r.decades,first=dc[0],last=dc[dc.length-1],peak=[...dc].sort((a,b)=>b.lives-a.lives)[0];
  $('cins').innerHTML=`<ul class="ul"><li>Between ${Y[0]} and ${Y[n-1]}, floods killed about <b>${fmt(r.total_lives)}</b> people in India, roughly <b>${fmt(r.avg_lives)}</b> a year. The worst year was <b>${r.worst.lives.year}</b> with ${fmt(r.worst.lives.human_lives_lost)} deaths.</li>
   <li>The deadliest decade on average was the <b>${peak.decade}s</b> (${fmt(peak.lives)} deaths a year). The ${last.decade}s average is ${fmt(last.lives)} a year, ${last.lives<peak.lives?'lower':'higher'} than that peak, which fits better warning and protection work.</li>
   <li>Money damage keeps rising: the yearly average was Rs ${fmt(first.damage)} crore in the ${first.decade}s and Rs ${fmt(last.damage)} crore in the ${last.decade}s. These are not adjusted for inflation or for more buildings in flood plains.</li>
   <li>A straight-line trend gives ${T.human_lives_lost.slope>0?'+':''}${T.human_lives_lost.slope} deaths per year each year and ${T.total_damage_cr.slope>0?'+':''}${fmt(T.total_damage_cr.slope)} crore more damage each year. The dashed line shows the next 10 years, a trend projection and not a prediction of any specific flood.</li></ul>`;
}

function liveChip(){
  const c=$('livechip'),p=DATA[0];
  if($('ysel').value==='live'&&p&&p.updated){c.textContent='● LIVE · updated '+p.updated.slice(11,16);c.style.color='#34D399'}else{c.textContent='';}
}

const geoNote=(t,ok)=>{const n=$('geonote');if(n){n.innerHTML=t;n.style.color=ok?'#34D399':'#FBBF24'}};
async function loadGeo(){
  for(const u of GJ){
    try{const r=await fetch(u);if(!r.ok)continue;const j=await r.json();
      if(j&&Array.isArray(j.features)&&j.features.length>5){SG=j;geoReady();geoNote('State boundaries loaded ('+j.features.length+' regions).',true);return}}catch(x){}
  }
  // Boundary file could not be loaded: show a real street map under the markers so the map is never empty
  [lmap,fmap].forEach(m=>L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:9,attribution:'© OpenStreetMap'}).addTo(m));
  geoNote('State boundary file could not be loaded, so a street map with state markers is shown. To fix: download an India states GeoJSON, save it as <b>data/india_states.geojson</b>, restart, and press Ctrl + F5.',false);
  drawMap();
}
