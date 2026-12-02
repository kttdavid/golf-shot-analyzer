const $=id=>document.getElementById(id);
let files=[];
let csvShots=[];
let csvName='';
let uploadsPending=0;
let level='mid',hand='right',mode='normal',shape=null,traj=null,club=null;
let analyzing=false;

function esc(s){const d=document.createElement('div');d.textContent=s==null?'':String(s);return d.innerHTML}
function show(id){['p1','load','p2'].forEach(x=>$(x).classList.toggle('hide',x!==id));window.scrollTo(0,0)}

function render(){
  const t=$('thumbs');t.innerHTML='';
  if(csvShots.length){
    const d=document.createElement('div');d.className='card';d.style.cssText='padding:12px 16px;margin:14px 0 0;display:flex;justify-content:space-between;align-items:center;gap:12px';
    d.innerHTML='<span><b>'+esc(csvName)+'</b><br><small class="mut">'+csvShots.length+' shots ready</small></span>';
    const b=document.createElement('button');b.type='button';b.className='btn ghost';b.style.width='auto';b.textContent='Remove';b.onclick=()=>{files=[];csvShots=[];csvName='';render()};d.appendChild(b);t.appendChild(d);
  }
  $('count').textContent=csvShots.length?csvShots.length+' shots loaded':'No CSV selected';
  $('go').disabled=analyzing||uploadsPending>0||csvShots.length===0||!level||!hand||!club||!mode;
}

let uploadQueue=Promise.resolve();
function csvLine(line){const out=[];let cur='',q=false;for(let i=0;i<line.length;i++){const ch=line[i];if(ch==='"'){if(q&&line[i+1]==='"'){cur+='"';i++}else q=!q}else if(ch===','&&!q){out.push(cur.trim());cur=''}else cur+=ch}out.push(cur.trim());return out}
function csvKey(s){return String(s||'').trim().toLowerCase().replace(/[^a-z0-9]+/g,'_').replace(/^_|_$/g,'')}
function unknownClub(v){const x=String(v||'').trim().toLowerCase();return !x||x==='unknown'}
const CSV_ALIASES={shot:'shot_no',shot_number:'shot_no',club:'club',carry:'carry',carry_yd:'carry',ball_speed:'ball_speed',ball_speed_mph:'ball_speed',club_speed:'club_speed',club_speed_mph:'club_speed',smash:'smash',smash_factor:'smash',launch_direction:'launch_dir',launch_dir:'launch_dir',spin_axis:'spin_axis',offline:'offline',offline_yd:'offline',side_yd:'offline',height:'apex',height_ft:'apex',apex:'apex',apex_ft:'apex',landing_angle:'landing_angle',landing_angle_deg:'landing_angle',face_angle:'face_angle',club_path:'path',path:'path',face_to_path:'f2p',face_to_path_deg:'f2p',swing_direction:'swing_dir',swing_dir:'swing_dir',attack_angle:'aoa',aoa:'aoa',dynamic_loft:'dyn_loft',dyn_loft:'dyn_loft',swing_plane:'swing_plane',swing_radius:'swing_radius',swing_radius_in:'swing_radius',low_point_distance:'low_point',low_point:'low_point',spin_loft:'spin_loft',impact_offset:'impact_offset',impact_offset_mm:'impact_offset',impact_height:'impact_height',impact_height_mm:'impact_height',spin_rate:'spin',spin_rpm:'spin',spin:'spin',launch_angle:'launch',launch:'launch'};
function csvField(header){
  if(header==='carry_yds')return 'carry';
  if(header==='spin_rate_rpm')return 'spin';
  if(header==='low_point_distance_in')return 'low_point';
  if(header==='side')return 'offline';
  const base=header.replace(/_deg$/,'');
  if(base==='d_plane_tilt'||base==='dplane_tilt')return 'd_plane_tilt';
  return CSV_ALIASES[header]||CSV_ALIASES[base]||header;
}
const CSV_DIRECTIONS={
  d_plane_tilt:{R:1,L:-1},
  low_point:{A:1,B:-1},
  impact_offset:{T:1,H:-1},
  impact_height:{U:1,D:-1},
};
function csvMeasurement(field,value){
  const numeric=num(value);
  if(numeric!=null)return numeric;
  if(field==='offline'){
    const side=value.replace(/[′’]/g,"'").replace(/[″”]/g,'"').replace(/ft/gi,"'").replace(/in/gi,'"')
      .match(/^(?:(\d+(?:\.\d+)?)\s*'\s*)?(?:(\d+(?:\.\d+)?)\s*"\s*)?([LR])$/i);
    if(!side||(!side[1]&&!side[2]))return null;
    return ((+(side[1]||0))*12+ +(side[2]||0))/36*(side[3].toUpperCase()==='L'?-1:1);
  }
  const suffix=value.match(/^(\d+(?:\.\d+)?)\s*([A-Z])$/i);
  const sign=suffix&&CSV_DIRECTIONS[field]?.[suffix[2].toUpperCase()];
  return sign==null?null:Number(suffix[1])*sign;
}
const CURVE_UNITS = { curve: null, curve_yd: 'yd', curve_yds: 'yd', curve_ft: 'ft', curve_m: 'm' };
const BALL_OUTCOME_FIELDS = ['carry', 'offline', 'launch_dir', 'spin_axis', 'apex', 'curve'];
function importCurve(raw) {
  const scales = { yd: 1, ft: 1 / 3, m: 1 / .9144 };
  const readings = Object.entries(CURVE_UNITS).flatMap(([field, knownUnit]) => {
    const unit = knownUnit ?? raw.curve_unit?.toLowerCase();
    const scale = scales[unit];
    const rawValue = raw[field] ?? '';
    const suffix = rawValue.match(/^(\d+(?:\.\d+)?)\s*([LR])$/i);
    const magnitude = suffix ? Number(suffix[1]) * (suffix[2].toUpperCase() === 'L' ? -1 : 1) : num(rawValue);
    return Number.isFinite(scale) && Number.isFinite(magnitude) ? [magnitude * scale] : [];
  });
  const source = String(raw.curve_source || '').toLowerCase();
  const convention = String(raw.curve_reference || '').toLowerCase();
  const tracked = ['measured', 'tracked'].includes(source) && ['initial_launch_line', 'launch_line'].includes(convention);
  const curveConflict = readings.some(value => Math.abs(value - readings[0]) > 1e-10);
  return { curve: readings[0] ?? null, curveSource: tracked ? 'tracked' : 'unverified', curveConflict };
}
function importEvidenceMetadata(raw) {
 const unusable = ['suspect','misread','invalid','unverified','estimated','modeled','modelled','derived','calculated'];
 const untrusted = String(raw.suspect_fields||'').split(/[;|]/).map(csvKey).map(csvField);
 Object.entries(raw).forEach(([key,value])=>{
  if(key.endsWith('_source')&&unusable.includes(value.toLowerCase()))untrusted.push(csvField(key.slice(0,-7)));
 });
 const source=String(raw.face_angle_reference||'').toLowerCase().replace(/[ -]+/g,'_');
 const faceReference=['impact_location','local','strike_location'].includes(source)?'local':
  ['face_center','face_centre','center','centre'].includes(source)?'center':source||null;
 const evidenceSteps=Object.fromEntries(SHOT_FIELDS.flatMap(field=>{
  const number=(raw[field]||'').match(/^[+-]?(\d+(?:\.(\d*))?|\.(\d+))(?:e([+-]?\d+))?(?:\s*[A-Z])?$/i);
  if(!number)return [];
  const step=10**(Number(number[4]||0)-(number[2]||number[3]||'').length);
  return Number.isFinite(step)&&step>0?[[field,step]]:[];
 }));
 return {evidenceUntrusted:[...new Set(untrusted)].filter(field=>SHOT_FIELDS.includes(field)).sort(),faceReference,evidenceSteps};
}
function parseCsv(text){
  const lines=String(text||'').replace(/^\uFEFF/,'').split(/\r?\n/).filter(x=>x.trim());if(lines.length<2)throw new Error('The CSV needs a header row and at least one shot.');
  const mapped=csvLine(lines[0]).map(csvKey).map(csvField),rows=[];
  for(let n=1;n<lines.length;n++){
    const cells=csvLine(lines[n]),raw={};
    mapped.forEach((header,index)=>{
      if(!raw[header])raw[header]=cells[index]??'';
    });
    const shot={club:normClub(raw.club||'')||'Unknown',shot_no:num(raw.shot_no)??n};
    Object.assign(shot, importCurve(raw), importEvidenceMetadata(raw));
    shot.offlineSource = ['modeled', 'modelled', 'estimated', 'derived', 'calculated'].includes(
      String(raw.offline_source || '').toLowerCase()) ? 'modeled' : null;
    shot.untrusted = String(raw.suspect_fields || '').split(/[;|]/).map(csvKey).map(csvField)
      .map(field => Object.hasOwn(CURVE_UNITS, field) ? 'curve' : field).filter(field => BALL_OUTCOME_FIELDS.includes(field));
    for(const field of SHOT_FIELDS)shot[field]=csvMeasurement(field,raw[field]??'');
    const sideFeet=num(raw.side_ft)??num(raw.offline_ft);
    if(shot.offline==null&&sideFeet!=null)shot.offline=sideFeet/3;
    for(const field of ['carry','apex','club_speed','ball_speed','smash']){
      if(shot[field]!=null&&shot[field]<=0)shot[field]=null;
    }
    if(SHOT_FIELDS.filter(field=>shot[field]!=null).length>=3)rows.push(shot);
  }
  if(!rows.length)throw new Error('No usable shot rows were found. Use numeric columns such as carry, club_speed and ball_speed.');return rows;
}
function add(list){
  const selected=[...list].filter(f=>/\.csv$/i.test(f.name)||f.type==='text/csv').slice(0,1);
  if(!selected.length){$('err').textContent='Please choose a CSV file.';$('err').classList.remove('hide');return}
  uploadsPending++;
  $('go').disabled=true;
  uploadQueue=uploadQueue.then(async()=>{
    $('err').classList.add('hide');
    $('count').textContent='Reading CSV…';
    try{const f=selected[0];csvShots=parseCsv(await f.text());files=[f];csvName=f.name}
    catch(e){files=[];csvShots=[];csvName='';$('err').textContent=e.message||'Could not read this CSV.';$('err').classList.remove('hide')}
    uploadsPending--;
    render();
  });
}
$('drop').onclick=()=>$('file').click();
$('file').onchange=e=>{add(e.target.files);e.target.value=''};
['dragover','dragenter'].forEach(ev=>$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.add('over')}));
['dragleave','drop'].forEach(ev=>$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.remove('over')}));
$('drop').addEventListener('drop',e=>add(e.dataTransfer.files));
$('again').onclick=()=>{files=[];csvShots=[];csvName='';render();show('p1')};



const SHOT_FIELDS=['carry','ball_speed','club_speed','smash','launch_dir','spin_axis','d_plane_tilt','offline','apex','landing_angle','face_angle','path','f2p','swing_dir','aoa','dyn_loft','swing_plane','swing_radius','low_point','spin_loft','impact_offset','impact_height','spin','launch'];
function applySelectedClub(shots){return unknownClub(club)?shots.map(s=>({...s})):shots.map(s=>({...s,club}))}
function prepareShots(rows){
 const shots=applySelectedClub(rows),seen=new Map(),kept=[];
 for(const shot of shots){
  fixHand(shot);
  const values=SHOT_FIELDS.map(field=>shot[field]);
  if(values.filter(value=>value!=null).length>=4){
   const signature=JSON.stringify([shot.club,...values,shot.curve,shot.curveSource,shot.curveConflict,shot.offlineSource,shot.untrusted]);
   if(seen.has(signature)){
    const original=seen.get(signature);
    original.evidenceUntrusted=[...new Set([...(original.evidenceUntrusted||[]),...(shot.evidenceUntrusted||[])])].sort();
    if((original.faceReference??null)!==(shot.faceReference??null))original.faceReference='conflicting';
    for(const [field,step] of Object.entries(shot.evidenceSteps||{})){
     original.evidenceSteps={...original.evidenceSteps,[field]:Math.max(original.evidenceSteps?.[field]||0,step)};
    }
    continue;
   }
   seen.set(signature,shot);
  }
  kept.push(shot);
 }
 return {shots:kept,duplicates:shots.length-kept.length};
}

const analysisErrors={
  analysis_timeout:['Gemini took too long to respond. Your CSV is ready to try again.','Gemini 回應逾時。你的 CSV 已保留，可以再試一次。'],
  ai_busy:['Gemini is busy. Wait a moment and try again.','Gemini 目前忙碌，請稍候再試。'],
  invalid_model_report:['Gemini’s response could not be verified against your shots. Please try again.','Gemini 的回覆無法與你的擊球資料核對。請再試一次。'],
  not_configured:['Gemini analysis hasn’t been configured for this site.','此網站尚未設定 Gemini 分析。'],
  gemini_key_rejected:['Google rejected the Gemini API key. Please contact the site owner.','Google 拒絕了 Gemini API 金鑰。請聯絡網站管理者。'],
  gemini_access_denied:['Google denied this site access to Gemini. Please contact the site owner.','Google 拒絕此網站使用 Gemini。請聯絡網站管理者。'],
  gemini_request_rejected:['Google rejected the report-generation request. Please contact the site owner.','Google 拒絕產生報告的請求。請聯絡網站管理者。'],
  gemini_model_check_rejected:['Google rejected the Gemini model check. Please contact the site owner.','Google 拒絕查詢 Gemini 模型。請聯絡網站管理者。'],
  model_unavailable:['The configured Gemini model is unavailable. Please contact the site owner.','目前設定的 Gemini 模型無法使用。請聯絡網站管理者。'],
  sign_in_required:['Sign in to the site again to analyze your shots.','請重新登入此網站，再分析擊球資料。'],
  invalid_session:['The session could not be analyzed. Check the CSV and selected settings.','無法分析這組資料。請確認 CSV 和所選設定。'],
  session_too_large:['Analyze up to 60 shots and four club groups at a time.','每次最多可分析 60 球和四組球桿。'],
  ai_unavailable:['Gemini is unavailable right now. Your CSV is ready to try again.','Gemini 暫時無法使用。你的 CSV 已保留，可以再試一次。'],
};
function translatedStatus(node,en,zh){
  node.innerHTML=reportCopyHtml(en,zh);
  if(window.LANG_GET?.()==='zh')window.__zhDeco(node);
}
$('go').onclick=async()=>{
  if(analyzing||$('go').disabled)return;
  analyzing=true;
  $('go').disabled=true;
  $('err').classList.add('hide');
  const controller=new AbortController();
  let timeout;
  show('load');
  try{
    translatedStatus($('analysis-status'),'Checking your shot measurements…','正在核對擊球量測…');
    const {shots,duplicates}=prepareShots(csvShots);
    if(!shots.length)throw new Error('invalid_session');
    knowledge(shots,{outcomesOnly:true});
    if(shots.length>60||CALC.length>4)throw new Error('session_too_large');
    const decision=phase3aDecision();
    const impact=phase3bEvidence(decision);
    const payload=window.GolfAnalysisPayload.makePayload({
      inputs:outcomeInputs(),decision,impact,
      hand,level,mode,shape,height:traj,sourceMode:'unknown',flags:readingFlags,category:cat,
      isWedge:club=>radCat(club)==='wedge',
      benchmarks:{
        landing_fraction:ACCURACY_LIMITS.landingFraction,landing_pass:ACCURACY_LIMITS.passRate,
        carry_fraction:CONSISTENCY_RULES.carryFraction,goal_match:GOAL_MATCH_RATE,
        start:PATTERN_LIMITS.startDegrees,spin_axis:PATTERN_LIMITS.spinAxisDegrees,
      },
    });
    translatedStatus($('analysis-status'),'Gemini is preparing your report…','Gemini 正在整理你的分析報告…');
    timeout=setTimeout(()=>controller.abort(),35000);
    const response=await fetch('/api/ai-analysis',{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload),signal:controller.signal,
    });
    if(response.redirected||response.status===401)throw new Error('sign_in_required');
    const report=await response.json();
    if(!response.ok)throw new Error(report.error);
    if(!report.main_problem?.copy||!Array.isArray(report.strengths)||!Array.isArray(report.improvement_focuses))throw new Error('invalid_model_report');
    drawPhase3A(decision,duplicates,report,impact);
    if(window.LANG_GET?.()==='zh')window.__zhDeco($('p2'));
    else decorate($('p2'));
    show('p2');
  }catch(error){
    show('p1');
    const message=controller.signal.aborted?'analysis_timeout':error.message;
    const m=$('err');
    translatedStatus(m,...(Object.hasOwn(analysisErrors,message)?analysisErrors[message]:analysisErrors.ai_unavailable));
    m.classList.remove('hide');
  }finally{
    clearTimeout(timeout);
    analyzing=false;
    render();
  }
};

const em=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
function reportCopy(id, values={}){
  const template=window.__reportCopy[id];
  if(!template)throw new Error('Missing Traditional Chinese report copy: '+id);
  return template(values);
}
function exampleCopy(example){return example?reportCopy(example.copyId,example):null}
function reportCopyHtml(english, chinese){
  if(chinese==null)return em(english);
  const attr=value=>esc(value).replace(/"/g,'&quot;');
  return '<span data-report-en="'+attr(english)+'" data-report-zh="'+attr(chinese)+'">'+esc(english)+'</span>';
}
function reportModeLabel(){if(mode==='specific'){const goals=[shape,traj?({low:'Low',mid:'Mid',high:'High'}[traj]+' flight'):null].filter(Boolean);return goals.length?'Goal: '+goals.join(' + '):'Specific ball flight'}return'My normal shot'}
function priorityActionTitleHtml(priority){
 return reportCopyHtml(priority.title,window.__tz(priority.title));
}
function practiceActions(plan){
 return plan.map(({id,priority,factors,directionEvidence,related,coaching})=>({
  id:encodeURIComponent(id),title:priorityActionTitleHtml(priority),
  detail:reportCopyHtml(coaching.practice.en,coaching.practice.zh),
  reasons:coaching.reasons,factors,directionEvidence,related,
 }));
}
function practiceCard({id,title,detail}){
 return `<div class="card summary-card outcome-priority" data-practice-id="${id}"><h3>${title}</h3>${detail?`<p class="priority-problem">${detail}</p>`:''}</div>`;
}
function practiceRecapItem({id,title}){return '<li data-practice-id="'+id+'"><b class="focus-goal">'+title+'</b></li>'}
function drawNotable(events){const section=$('notable-section'),el=$('notable');section.classList.toggle('hide',!events.length);if(!events.length){el.innerHTML='';return}el.innerHTML=events.map(event=>`<div class="card notable-shot"><h3>${esc(event.title)}</h3><p class="notable-meta">${esc(event.meta)}</p><p style="margin:0">${esc(event.description)}</p><p class="notable-note">${esc(event.note)}</p><details><summary>What may explain this shot</summary><p style="margin:8px 0 0">${esc(event.cause)}</p>${event.conflictText?`<p class="mut" style="margin:6px 0 0">${esc(event.conflictText)}</p>`:''}</details></div>`).join('')}
function confidenceRows(confidence){const explain={
 'Clear signal':'We have enough shots to describe your usual pattern.',
 'Mixed signal':'Most shots show a pattern, but one unusual miss changes part of this session.',
 'Early clue':'There are not enough shots yet to be confident about your usual pattern.',
 Clear:'This unusual miss is clear in the ball-flight data.',
 Mixed:'The shot was unusual, but not every measurement tells the same story.',
 Possible:'The numbers suggest a possible reason, but one shot cannot prove it.',
 Unclear:'The available numbers cannot show exactly why it happened.'
 };const rows=[['Your usual shots',explain[confidence.pattern]||explain['Early clue']],confidence.eventResult?['The unusual miss',explain[confidence.eventResult]||explain.Mixed]:null,confidence.eventCause?['What may have caused it',explain[confidence.eventCause]||explain.Unclear]:null].filter(Boolean);return'<div class="confidence-grid">'+rows.map(row=>'<div class="confidence-row"><b>'+esc(row[0])+'</b><p>'+esc(row[1])+'</p></div>').join('')+'</div>'}
function draw(d){d=(d&&typeof d==='object')?d:{};const A=x=>Array.isArray(x)?x:(x?[x]:[]);d.notable=A(d.notable).filter(Boolean).slice(0,2);d.strengths=A(d.strengths);d.limits=A(d.limits);d.kpis=A(d.kpis).filter(k=>k&&typeof k==='object');d.clubs=A(d.clubs).filter(c=>c&&typeof c==='object');
  const plan=d.practicePlan||[],actions=practiceActions(plan);
  drawFlight(actions);
  $('session-context').textContent=(d.context?.club||CALC[0]?.club||'Your club')+' · '+SHOTS.length+' shots · '+reportModeLabel();
  $('sum').innerHTML=reportCopyHtml(d.summary||'',d.summaryZh);
  $('kpis').innerHTML=d.kpis.map(k=>`<div class="stat"><span class="mut">${esc(k.label)}</span><b>${esc(k.value)}</b><small class="mut">${esc(k.note)}</small></div>`).join('');
  $('weak').innerHTML=actions.length?actions.map(practiceCard).join(''):'<div class="card summary-card"><h3>No practice priority stands out in this sample</h3><p>'+(dataGap().length?'Some checks were unavailable: '+esc(dataGap().join(' · '))+'.':d.notable.length?'See the unusual shot below for the clearest observation.':'Use these shots as a baseline for your next session.')+'</p></div>';
  drawNotable(d.notable);
  const cl=d.clubs;$('clubs').innerHTML=cl.length?`<table><tr><th>Club</th><th>Shots</th><th>Avg carry</th><th>Ball speed</th><th>Spin</th><th>Dispersion</th></tr>${cl.map(c=>`<tr><td><b>${esc(c.club)}</b></td><td>${esc(c.shots)}</td><td>${esc(c.avg_carry)}</td><td>${esc(c.avg_ball_speed)}</td><td>${esc(c.avg_spin)}</td><td>${esc(c.dispersion)}</td></tr>`).join('')}</table>`:'<p class="mut">No club-level data detected.</p>';
  $('strong').innerHTML=d.strengths.length?`<ul class="strength-list">${d.strengths.map(s=>`<li>${em(s)}</li>`).join('')}</ul><p class="enc">💪 These are real strengths. Nice work, this is a great base to build on.</p>`:'<p class="mut">No clear strength could be confirmed from the data available.</p>';
  const confidence=d.confidence||{pattern:d.certainty||'Early clue'};$('limits').innerHTML='<details class="lm"><summary>How reliable is this analysis? <span class="mut" style="font-weight:400;font-size:14px">(tap to see)</span></summary>'+confidenceRows(confidence)+'<ul><li>Based on '+SHOTS.length+' shots'+(SHOTS.length<8?', so treat this as an early clue.':'.')+'</li>'+(d.readingFlags||[]).map(flag=>'<li>'+readingFlagHtml(flag)+'</li>').join('')+d.limits.map(x=>'<li>'+esc(x)+'</li>').join('')+'</ul></details>';
  $('recap').innerHTML=actions.length?'<h3>Your next-session focus</h3><ol class="focus-list">'+actions.map(practiceRecapItem).join('')+'</ol>':'<h3>Your focus</h3><p style="margin:4px 0 0">Keep this pattern as your baseline and check it again after your next practice.</p>';
}
const GL={
'smash factor':['Smash factor','How efficiently you transfer energy from club to ball: ball speed ÷ club speed. A higher number means a purer strike.','Driver ≈ 1.45–1.50 · Irons ≈ 1.30–1.38'],
'ball speed':['Ball speed','How fast the ball leaves the clubface. It is the biggest driver of distance.','Rises with club speed and a centered strike'],
'club speed':['Club speed','How fast the clubhead is moving at impact.','Varies by player; more speed = more potential distance'],
'launch angle':['Launch angle','The angle the ball takes off, measured up from the ground. Too low = ball does not stay in the air; too high = it balloons and loses distance.','Driver ≈ 10–15° (depends on speed)'],
'spin rate':['Spin rate','How fast the ball spins backward (rpm). Too much spin makes the ball climb and lose distance; too little makes it fall out of the sky.','Driver ≈ 2,000–2,800 rpm'],
'spin axis':['Spin axis','The tilt of the ball’s spin, which decides how much it curves. Left tilt curves left, right tilt curves right (for a right-hander).','Close to 0° = a straight shot'],
'face angle':['Face angle','Where the clubface points at impact, relative to your target. It has the largest effect on where the ball starts.',''],
'club path':['Club path','The direction the clubhead is travelling at impact: in-to-out or out-to-in. The gap between path and face angle creates curve.',''],
'attack angle':['Attack angle','Whether the club is moving up or down at impact. Hitting down on irons compresses the ball; hitting up on the driver adds distance.','Driver slightly up · Irons down'],
'dispersion':['Dispersion','How spread out your shots are left to right and short to long. Tighter groups mean more consistency.','Smaller is better'],
'carry':['Carry distance','How far the ball flies in the air before it lands, not counting roll. It is the number that matters for clearing hazards.','Know your carry for every club'],
'total distance':['Total distance','Carry plus roll after landing.','Depends on conditions and turf'],
'apex':['Apex','The highest point of the ball’s flight.','Higher apex helps the ball land softly'],
'offline':['Offline','How far the ball finishes left or right of your target line.','Closer to 0 is better']
};
const RADREF={wedge:[34,36],short:[36.5,38],mid:[38,40.5],long:[41,43],hyb:[43,45.5],wood:[46,49],drv:[50,55]};
function radCat(k){const c=String(k||'').toLowerCase().trim();return(['pw','gw','aw','sw','lw'].includes(c)||c.includes('wedge')||c.includes('°')||c.includes('deg'))?'wedge':cat(k)}
Object.assign(GL,{
'dynamic loft':['Dynamic loft','The angle of the clubface at impact, measured against the horizon. It can differ from the number stamped on the club.','Too much launches the ball too high, too little too low'],
'spin loft':['Spin loft','The gap between where the club is moving and where the face points. More spin loft means more spin and a lower smash factor.','Lower spin loft = more compression and less spin'],
'face to path':['Face to path','How far the clubface points away from the way the club is swinging. This is what makes the ball curve on a centered hit.','Near 0° = little curve. Negative curves left, positive right (right-handed)'],
'launch direction':['Launch direction','Which way the ball starts, left or right of the target. It mostly follows the face angle.','Close to 0° = starts on target'],
'dynamic lie':['Dynamic lie','The angle of the shaft against the ground at impact. If it differs from the club’s built-in lie, the heel or toe digs in first and the ball can go left or right.','Mostly useful for club fitting'],
'impact height':['Impact height','Where on the face you hit the ball, above or below the center. High on a driver means less spin, low means more spin.','Closer to the center is better'],
'impact offset':['Impact offset','Where on the face you hit the ball, toward the toe or the heel. Heel hits tend to curve right and toe hits left (right-handed).','Closer to the center is better'],
'strike spot':['Strike spot','How close to the center of the clubface you hit the ball (height and toe-to-heel together). A centered hit gives the most ball speed.','Tour players stay within about 4 mm shot to shot'],
'gear effect':['Gear effect','When you miss the center, the face twists a little and adds sideways spin. Toe hits curve left and heel hits curve right (right-handed). It is stronger with woods.','Smaller misses = less gear effect'],
'low point':['Low point','The lowest spot of your swing. After the ball (A) means irons are hit down and clean. Before the ball (B) tends to hit the ground first.','Irons: low point after the ball'],
'swing direction':['Swing direction','The overall aim of your swing circle seen from above: pointed left or right of the target. It is not the same as club path, which is just the moment of impact.','Neutral is about 3-4° left for irons, 2° right for driver'],
'swing plane':['Swing plane','How steep or flat the circle your clubhead travels on is, measured from the ground.','Driver about 45-50°, 7-iron about 55-63° on Tour'],
'swing radius':['Swing radius','The size of the arc your clubhead travels on, from the center of the swing to the clubhead. Longer clubs make a wider arc.','Wedges 34-36 in, 7-iron 38-40.5 in, driver 50-55 in'],
'landing angle':['Landing angle','The angle the ball comes down at. A steeper angle means less bounce and roll.','45° or more stops approach shots best'],
'hang time':['Hang time','How many seconds the ball stays in the air before landing.','Shorter hang time helps in a headwind'],
'curve':['Curve','How far the ball bends sideways in the air before it lands.','Practice both left and right curves to reach tucked pins'],
'carry side':['Carry side','How far left or right of the target line the ball lands, in yards.','Closer to 0 = better aim'],
'total side':['Total side','How far left or right of the target line the ball finishes after rolling, in yards.','Closer to 0 = better aim'],
'smash index':['Smash index','How solid your strike was for the club you used: your smash factor compared with the best possible. 100% is perfect.','Each 1% lost costs about 1.2% of carry'],
'spin index':['Spin index','Whether you got the spin you should have for how you delivered the club. 100% means exactly as expected.','Higher than 100% = extra spin, lower = lost spin']});
Object.assign(GL,{
'low point distance':['Low point distance','How far before or after the ball your swing bottoms out. A means after the ball, B means before.','Irons: low point after the ball (A)'],
'low point height':['Low point height','How far your swing bottoms out above or below the ground line. D means below the ground line, U above.','Too low digs in, too high thins the ball'],
'low point side':['Low point side','Where the lowest point of your swing sits, left (L) or right (R) of the target line. It helps explain your club path.','Closer to the target line is better']});
const IMG={"gear effect":"/gear-effect.jpg"};
const ANIM={'attack angle':`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430"
     class="glossary-animation" role="img" aria-label="Attack Angle: the clubhead moves downward at three degrees at impact and reaches its low point after impact.">
  <rect class="animation-background" width="960" height="430"/>
  <g class="animation-labels">
    <text x="44" y="52" font-size="26" font-weight="700">Attack Angle</text>
    <path d="M75 311H875" stroke="#a0a0a0" stroke-width="1.5"/>
    <text x="875" y="300" text-anchor="end" font-size="14" fill="#616b73">Ground line</text>
    <!-- Quadratic trajectory: tangent is 3° down at impact, horizontal at the low point. -->
    <path d="M90 287.89 Q315 315.11 540 315.11 Q690 315.11 840 303.02"
          fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round"/>
    <g>
      <path d="M-4 0 L47 -183" stroke="#989898" stroke-width="11"/>
      <path d="M-4 0 L15 -70" stroke="#3a3a3a" stroke-width="12"/>
      <path d="M-24 -51 Q-25 -57 -16 -56 L12 -4 Q17 3 7 4 L-10 4 Q-17 2 -18 -6Z" fill="#303030"/>
      <animateMotion dur="8s" repeatCount="indefinite" calcMode="linear"
        keyTimes="0;0.25;0.61;0.84;1" keyPoints="0;0.50702763;0.50702763;1;1"
        path="M145 294.15 Q342.5 315.11 540 315.11"/>
    </g>
    <circle cx="368" cy="289" r="22" fill="white" stroke="#777" stroke-width="1.5">
      <animateTransform attributeName="transform" type="translate" dur="8s" repeatCount="indefinite"
        keyTimes="0;0.61;0.72;0.84;1" values="0 0;0 0;120 -64;278 -100;278 -100"/>
    </circle>
    <g opacity="0">
      <path d="M345 310H581" stroke="#8796a2" stroke-width="1.5" stroke-dasharray="5 5"/>
      <path d="M345 310L575 322.05 M575 322.05L562 315.3L561.5 327Z"
            fill="#1268a8" stroke="#1268a8" stroke-width="2"/>
      <path d="M493 310A148 148 0 0 1 492.8 317.75" fill="none" stroke="#1268a8" stroke-width="2.5"/>
      <circle cx="345" cy="310" r="3.5" fill="#1268a8"/>
      <text x="596" y="313" font-size="25" fill="#1268a8" font-weight="700">−3°</text>
      <animate attributeName="opacity" dur="8s" repeatCount="indefinite" calcMode="discrete"
        keyTimes="0;0.25;0.61;1" values="0;1;0;0"/>
    </g>
    <g opacity="0">
      <circle cx="540" cy="315.11" r="6" fill="#f36d25"/>
      <path d="M540 321V338" stroke="#f36d25" stroke-width="2"/>
      <text x="540" y="360" text-anchor="middle" font-size="16" font-weight="600">Low point</text>
      <animate attributeName="opacity" dur="8s" repeatCount="indefinite" calcMode="discrete"
        keyTimes="0;0.84;1" values="0;1;1"/>
    </g>
  </g>
</svg>`};
function viz(k){return ANIM[k]?ANIM[k]:IMG[k]?`<img src='${IMG[k]}' alt='${GL[k]?GL[k][0]:k}' style='width:100%;display:block;border-radius:10px;margin:0 0 12px'>`:''}
const FLIGHT_RISE='M95 301 C255 208 490 112 644 112';
const FLIGHT_FALL='C734 112 813 184 865 301';

function apexVisual(zh){
  const labels=zh
    ? {diagram:'球先緩緩爬升，經過最高點後較陡地下降。',apex:'最高點',launch:'起飛',landing:'落地'}
    : {diagram:'The ball climbs gradually, reaches its apex, then descends more steeply.',apex:'Apex',launch:'Launch',landing:'Landing'};
  return `<svg viewBox="0 0 960 430" class="glossary-animation" role="img" aria-label="${labels.diagram}">
    <rect class="animation-background" width="960" height="430"/>
    <g class="animation-labels">
      <text x="44" y="52" font-size="26" font-weight="700">${labels.apex}</text>
      <path d="M75 311H885" stroke="#a0a0a0" stroke-width="1.5"/>
      <g fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round">
        <path id="apex-rise" d="${FLIGHT_RISE}"/>
        <path id="apex-fall" d="M644 112 ${FLIGHT_FALL}"/>
      </g>
      <g id="apex-marker">
        <path d="M644 112V311" stroke="#1268a8" stroke-width="2" stroke-dasharray="5 5"/>
        <circle cx="644" cy="112" r="6" fill="#f36d25"/>
        <text x="644" y="90" text-anchor="middle" font-size="20" font-weight="700">${labels.apex}</text>
      </g>
      <circle id="apex-ball" cx="644" cy="112" r="10" fill="white" stroke="#777" stroke-width="1.5"/>
      <text x="95" y="344" text-anchor="middle" font-size="18" fill="#616b73">${labels.launch}</text>
      <text x="865" y="344" text-anchor="middle" font-size="18" fill="#616b73">${labels.landing}</text>
    </g>
  </svg>`;
}

function startApexPlayback(container,sheet){
  const rise=container.querySelector('#apex-rise');
  const fall=container.querySelector('#apex-fall');
  const ball=container.querySelector('#apex-ball');
  const marker=container.querySelector('#apex-marker');
  function move(segment,progress){
    const point=segment.getPointAtLength(segment.getTotalLength()*progress);
    ball.setAttribute('cx',point.x);
    ball.setAttribute('cy',point.y);
  }
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches)return;
  const start=performance.now();
  const riseEnd=2200, apexHoldEnd=3500, landing=5700, loop=8000;
  move(rise,0);
  marker.setAttribute('opacity','0');
  function step(now){
    if(!ball.isConnected||sheet.classList.contains('hide'))return;
    if(motion.matches){
      marker.setAttribute('opacity','1');
      move(rise,1);
      return;
    }
    const elapsed=(now-start)%loop;
    marker.setAttribute('opacity',elapsed>=riseEnd?'1':'0');
    if(elapsed<apexHoldEnd)move(rise,Math.min(1,elapsed/riseEnd));
    else move(fall,Math.min(1,(elapsed-apexHoldEnd)/(landing-apexHoldEnd)));
    requestAnimationFrame(step);
  }
  requestAnimationFrame(step);
}

function carryVisual(zh){
  const labels=zh
    ? {heading:'飛行距離',description:'藍色雙箭頭標示從擊球點到首次落地的水平距離。',impact:'擊球點',landing:'首次落地',distance:'飛行距離'}
    : {heading:'Carry Distance',description:'A blue double arrow marks the horizontal distance from impact to first landing.',impact:'Impact',landing:'First landing',distance:'Carry distance'};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430" role="img" aria-labelledby="carry-title carry-desc" class="glossary-animation">
    <title id="carry-title">${labels.heading}</title>
    <desc id="carry-desc">${labels.description}</desc>
    <rect class="animation-background" width="960" height="430"/>
    <g class="animation-labels">
      <text x="44" y="52" fill="#172e40" font-size="26" font-weight="700">${labels.heading}</text>
      <path d="M75 311H885" stroke="#a0a0a0" stroke-width="1.5"/>
      <path data-flight-trajectory d="${FLIGHT_RISE} ${FLIGHT_FALL}" fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round"/>
      <g data-flight-measure text-anchor="middle">
        <path d="M95 311V356 M865 311V356" stroke="#8796a2" stroke-width="1.5" stroke-dasharray="5 5"/>
        <path d="M95 348H865 M108 342L95 348L108 354 M852 342L865 348L852 354" fill="none" stroke="#1268a8" stroke-width="2.5"/>
        <circle cx="865" cy="311" r="5" fill="#f36d25"/>
        <text x="95" y="382" font-size="18" fill="#616b73">${labels.impact}</text>
        <text x="865" y="382" font-size="18" fill="#616b73">${labels.landing}</text>
        <text x="480" y="382" font-size="22" font-weight="700" fill="#1268a8">${labels.distance}</text>
      </g>
      <circle data-flight-ball cx="865" cy="301" r="10" fill="#fff" stroke="#777" stroke-width="1.5"/>
    </g>
  </svg>`;
}

function carrySideVisual(zh){
  const labels=zh
    ? {heading:'落點偏移',description:'俯視球路。藍色雙箭頭標出首次落點與目標線的垂直距離。',target:'目標線',impact:'擊球點',offset:'右偏 5 碼',landing:'首次落地'}
    : {heading:'Carry Side',description:'Top view of the shot. The blue arrow measures the perpendicular distance from the target line to first landing.',target:'Target line',impact:'Impact',offset:'5 yd right',landing:'First landing'};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430" role="img" aria-labelledby="carry-side-title carry-side-desc" class="glossary-animation">
    <title id="carry-side-title">${labels.heading}</title>
    <desc id="carry-side-desc">${labels.description}</desc>
    <rect class="animation-background" width="960" height="430"/>
    <g class="animation-labels">
    <text x="44" y="52" fill="#172e40" font-size="26" font-weight="700">${labels.heading}</text>
    <path d="M450 350V65 M444 76L450 65L456 76" fill="none" stroke="#8796a2" stroke-width="2" stroke-dasharray="6 5"/>
    <text x="430" y="87" text-anchor="end" font-size="19" fill="#616b73">${labels.target}</text>
    <path data-flight-trajectory d="M450 350 C451 258 481 167 578 113" fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round"/>
    <circle cx="450" cy="350" r="4" fill="#616b73"/>
    <text x="450" y="382" text-anchor="middle" font-size="19" fill="#616b73">${labels.impact}</text>
    <circle data-flight-ball cx="578" cy="113" r="8" fill="#fff" stroke="#777" stroke-width="1.5"/>
    <g data-flight-measure>
      <path d="M450 113H578 M462 107L450 113L462 119 M566 107L578 113L566 119" fill="none" stroke="#1268a8" stroke-width="2.5"/>
      <text x="514" y="92" text-anchor="middle" font-size="20" font-weight="700" fill="#1268a8">${labels.offset}</text>
      <circle cx="578" cy="113" r="6" fill="#f36d25"/>
      <text x="596" y="119" font-size="19" fill="#616b73">${labels.landing}</text>
    </g>
    </g>
  </svg>`;
}

function dynamicLieVisual(zh){
  const labels=zh
    ? {title:'動態桿身傾角',description:'觸球時，桿身與水平地面的夾角為 55 度。',ground:'地面線'}
    : {title:'Dynamic Lie',description:'At impact, the angle between the shaft and the ground is 55 degrees.',ground:'Ground line'};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430" role="img" aria-labelledby="dynamic-lie-title dynamic-lie-desc" class="glossary-animation">
    <title id="dynamic-lie-title">${labels.title}</title>
    <desc id="dynamic-lie-desc">${labels.description}</desc>
    <rect width="960" height="430" class="animation-background"/>
    <g class="animation-labels">
    <text x="44" y="52" fill="#172e40" font-size="26" font-weight="700">${labels.title}</text>
    <path d="M150 334H805" stroke="#a0a0a0" stroke-width="1.5"/>
    <text x="805" y="321" text-anchor="end" fill="#616b73" font-size="17">${labels.ground}</text>
    <circle cx="518" cy="294" r="21" fill="#fff" stroke="#777" stroke-width="1.5"/>
    <path d="M480 334L309.65 90.71" stroke="#989898" stroke-width="11" stroke-linecap="round"/>
    <path d="M480 334L434.11 268.47" stroke="#3a3a3a" stroke-width="13" stroke-linecap="round"/>
    <path d="M472 316 Q498 306 543 292 Q553 289 558 300 Q564 313 564 324 Q564 334 552 334H483Q473 334 472 325Z" fill="#303030"/>
    <path d="M480 334H295 M480 334L373.89 182.46" fill="none" stroke="#1268a8" stroke-width="5" stroke-linecap="round"/>
    <path d="M402 334A78 78 0 0 1 435.26 270.11" fill="none" stroke="#1268a8" stroke-width="2.5"/>
    <text x="384" y="293" text-anchor="end" fill="#1268a8" font-size="25" font-weight="700">55°</text>
    <circle cx="480" cy="334" r="4" fill="#f36d25"/>
  </g>
  </svg>`;
}

function curveVisual(zh){
  const labels=zh
    ? {heading:'球路彎曲',description:'俯視球路。藍線標示落點到起飛方向延伸線的垂直距離。',target:'目標線',launch:'起飛方向延伸線',impact:'擊球點',offset:'向左彎 10 碼'}
    : {heading:'Curve',description:'Top view. The blue line measures the perpendicular distance from first landing to the dashed orange launch line.',target:'Target line',launch:'Launch line',impact:'Impact',offset:'10 yd left'};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430" role="img" aria-labelledby="curve-title curve-desc" class="glossary-animation">
  <title id="curve-title">${labels.heading}</title>
  <desc id="curve-desc">${labels.description}</desc>
  <rect class="animation-background" width="960" height="430"/>
  <g class="animation-labels">
  <text x="44" y="52" fill="#172e40" font-size="26" font-weight="700">${labels.heading}</text>
  <path d="M450 350V67" stroke="#a0a0a0" stroke-width="1.5"/>
  <text x="439" y="78" text-anchor="end" font-size="18" fill="#616b73">${labels.target}</text>
  <path d="M450 350L548 56" stroke="#d56022" stroke-width="2" stroke-dasharray="6 5"/>
  <text x="558" y="67" font-size="18" fill="#a4491b">${labels.launch}</text>
  <path data-flight-trajectory d="M450 350 C480 260 498 194 355 83" fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round"/>
  <circle cx="450" cy="350" r="4" fill="#616b73"/>
  <text x="450" y="380" text-anchor="middle" font-size="18" fill="#616b73">${labels.impact}</text>
  <circle data-flight-ball cx="355" cy="83" r="8" fill="#fff" stroke="#777" stroke-width="1.5"/>
  <g data-flight-measure>
    <path d="M355 83L520.6 138.2 M509.2 134.4l-3.8 11.4 11.4 3.8" stroke="#1268a8" stroke-width="2.5" fill="none"/>
    <text x="330" y="90" text-anchor="end" fill="#1268a8" font-size="21" font-weight="700">${labels.offset}</text>
    <circle cx="355" cy="83" r="5" fill="#f36d25"/>
  </g>
  </g>
  </svg>`;
}

function startLandingMeasurementPlayback(container,sheet,flightDuration=2600){
  const trajectory=container.querySelector('[data-flight-trajectory]');
  const ball=container.querySelector('[data-flight-ball]');
  const measure=container.querySelector('[data-flight-measure]');
  const motion=matchMedia('(prefers-reduced-motion: reduce)');
  if(motion.matches)return;

  const length=trajectory.getTotalLength(),start=performance.now();
  function render(now){
    if(!ball.isConnected||sheet.classList.contains('hide'))return;
    const elapsed=(now-start)%(flightDuration+2900);
    const progress=motion.matches?1:Math.min(1,Math.max(0,(elapsed-400)/flightDuration));
    const point=trajectory.getPointAtLength(length*progress);
    ball.setAttribute('cx',point.x);
    ball.setAttribute('cy',point.y);
    measure.setAttribute('opacity',progress===1?'1':'0');
    if(!motion.matches)requestAnimationFrame(render);
  }
  render(start);
}

function clubPathVisual(zh){
  const labels=zh
    ? {title:'桿頭路徑',description:'俯視觸球瞬間，桿頭移動方向與目標線相差正七度。',target:'目標線'}
    : {title:'Club Path',description:'Overhead view of impact. The clubhead travels seven degrees right of the target line.',target:'Target line'};
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 960 430" role="img" aria-labelledby="club-path-title club-path-description" class="glossary-animation">
  <title id="club-path-title">${labels.title}</title>
  <desc id="club-path-description">${labels.description}</desc>
  <defs>
    <linearGradient id="club-path-crown" x2="1" y2="1"><stop stop-color="#414141"/><stop offset="1" stop-color="#303030"/></linearGradient>
  </defs>
  <rect class="animation-background" width="960" height="430"/>
  <g class="animation-labels">
  <text x="44" y="52" fill="#172e40" font-size="26" font-weight="700">${labels.title}</text>
  <path d="M735 166H180 M190 161L180 166L190 171" fill="none" stroke="#8796a2" stroke-width="1.5" stroke-dasharray="6 5"/>
  <text x="182" y="198" fill="#616b73" font-size="17">${labels.target}</text>
  <g fill="none" stroke="#252525" stroke-width="2.5" stroke-linecap="round">
    <path id="club-path-approach" d="M765 202.37900 A2400 2400 0 0 0 550 166"/>
    <path id="club-path-release" d="M550 166 A2400 2400 0 0 0 249 148.12586"/>
  </g>
  <g id="club-path-head">
    <path d="M516 244V255" stroke="#4d4d4d" stroke-width="12"/>
    <path d="M510 121 C534 98 573 111 598 144 C621 174 600 202 567 220 C546 232 525 236 522 247 L509 247 C507 232 499 225 497 208 C491 174 499 140 510 121 Z" fill="url(#club-path-crown)"/>
    <path d="M509 248Q516 243 522 248" stroke="#f36d25" stroke-width="2" fill="none"/>
  </g>
  <circle id="club-path-ball" cx="475" cy="166" r="22" fill="#fff" stroke="#555" stroke-width="1.5"/>
  <g id="club-path-measurement" fill="#1268a8">
    <path d="M550 166 L356.45 142.24 A195 195 0 0 0 355 166 Z" fill-opacity=".18"/>
    <path d="M550 166 L279.03 132.73 m14 -4 l-14 4 l11 9" stroke="#1268a8" stroke-width="3" fill="none"/>
    <path d="M355 166 A195 195 0 0 1 356.45 142.24" stroke="#1268a8" stroke-width="2" fill="none"/>
    <text x="369" y="132" font-size="24" font-weight="700">+7°</text>
    <circle cx="550" cy="166" r="5" fill="#f36d25"/>
  </g>
  </g>
  </svg>`;
}

function startClubPathPlayback(container,sheet){
  const approach = container.querySelector('#club-path-approach');
  const release = container.querySelector('#club-path-release');
  const head = container.querySelector('#club-path-head');
  const ball = container.querySelector('#club-path-ball');
  const measure = container.querySelector('#club-path-measurement');
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const start = performance.now();
  function render(now) {
    if (!head.isConnected || sheet.classList.contains('hide')) return;
    const t = motion.matches ? 1900 : (now - start) % 5700;
    const after = t >= 3700;
    const path = after ? release : approach;
    const progress = after ? Math.min(0.42, (t - 3700) / 1900) : Math.min(1, t / 1600);
    const point = path.getPointAtLength(path.getTotalLength() * progress);
    const turn = after ? -7 * progress / 0.42 : 8 * (1 - progress);
    head.setAttribute('transform', `translate(${point.x - 550} ${point.y - 166}) rotate(${turn} 550 166)`);
    const launch = Math.min(1, Math.max(0, (t - 3700) / 550));
    ball.setAttribute('cx', 475 - 420 * launch);
    ball.setAttribute('cy', 166 - 10 * launch);
    ball.setAttribute('opacity', launch === 1 ? '0' : '1');
    measure.setAttribute('opacity', t >= 1600 && !after ? '1' : '0');
    if (!motion.matches) requestAnimationFrame(render);
  }
  render(start);
}

const KEYS=Object.keys(GL).sort((a,b)=>b.length-a.length);
const RX=new RegExp('\\b('+KEYS.join('|')+')\\b','gi');
function decorate(root){
  const w=document.createTreeWalker(root,NodeFilter.SHOW_TEXT);const nodes=[];
  while(w.nextNode())nodes.push(w.currentNode);
  nodes.forEach(n=>{
    if(n.parentElement.closest('.term,button,dt,summary,h1,svg,#sheet,.gl'))return;
    const t=n.nodeValue;RX.lastIndex=0;if(!RX.test(t))return;RX.lastIndex=0;
    const f=document.createDocumentFragment();let last=0,m;
    while((m=RX.exec(t))){
      f.append(t.slice(last,m.index));
      const b=document.createElement('button');b.className='term';b.type='button';b.dataset.k=m[1].toLowerCase();b.textContent=m[1];f.append(b);
      last=m.index+m[1].length;
    }
    f.append(t.slice(last));n.replaceWith(f);
  });
}
function openTerm(k){
  const g=(window.LANG_GET&&LANG_GET()==='zh'&&window.GLZ&&GLZ[k])||GL[k];if(!g)return;
  const zh=window.LANG_GET?.()==='zh';
  $('sh-t').textContent=g[0];$('sh-v').innerHTML=k==='apex'?apexVisual(zh):k==='carry'?carryVisual(zh):k==='carry side'?carrySideVisual(zh):k==='club path'?clubPathVisual(zh):k==='curve'?curveVisual(zh):k==='dynamic lie'?dynamicLieVisual(zh):viz(k);$('sh-d').textContent=g[1];$('sh-g').textContent=g[2]?((window.LANG_GET&&LANG_GET()==='zh'?'小提醒：':'Good to know: ')+g[2]):'';$('sh-g').style.display=g[2]?'':'none';
  $('sheet').classList.remove('hide');
  if(k==='club path')startClubPathPlayback($('sh-v'),$('sheet'));
  if(k==='apex')startApexPlayback($('sh-v'),$('sheet'));
  if(k==='carry'||k==='carry side')startLandingMeasurementPlayback($('sh-v'),$('sheet'));
  if(k==='curve')startLandingMeasurementPlayback($('sh-v'),$('sheet'),1300);
}
document.addEventListener('click',e=>{
  const t=e.target.closest('.term');if(t&&t.dataset.k){openTerm(t.dataset.k);return}
  if(e.target.id==='sheet'||e.target.id==='sh-x')$('sheet').classList.add('hide');
});
document.addEventListener('keydown',e=>{if(e.key==='Escape')$('sheet').classList.add('hide')});

const APEX={short:[[35,63],[40,80],[58,90],[75,100],[85,110],[95,120],[95,120]],long:[[23,51],[28,68],[46,78],[63,88],[73,98],[83,108],[83,108]],hyb:[[20,48],[25,65],[43,75],[60,85],[70,95],[80,105],[80,105]],drv:[[45,58],[45,58],[50,63],[60,73],[70,86],[87,100],[100,120]]};
APEX.mid=APEX.short;APEX.wood=APEX.long;
const {CONSISTENCY_RULES,evaluateConsistency,heightPriorityProblem}=window.ShotModel;
const TIER=CONSISTENCY_RULES.tiers;
const LI=Object.freeze({beg:0,high:1,mid:2,low:3,tour:4,unk:2});
const THR=Object.freeze(Object.fromEntries(Object.entries(LI).map(([key,i])=>[key,
 Object.freeze(Object.fromEntries(Object.entries(TIER).map(([metric,limits])=>[metric,limits[i]]))),
])));
const CONSISTENCY_FIELDS=Object.freeze({
 face_angle:['face_angle','face'],path:['path','path'],aoa:['aoa','aoa'],dyn_loft:['dyn_loft','dl'],
 face_to_path:['f2p','f2p'],spin_loft:['sl','sl'],club_speed:['club_speed','speed'],
 swing_direction:['swing_dir','dir'],low_point:['low_point','lp'],swing_plane:['swing_plane','plane'],
 impact_offset:['impact_offset','ctr_axis'],impact_height:['impact_height','ctr_axis'],
 launch_dir:['launch_dir','face'],
});
const LPREF={short:[3,6.5],mid:[2,5],long:[1,4],hyb:[0,3],wood:[-0.5,1],drv:[-4,0]};
const DIRREF={short:-4,mid:-3,long:-3,drv:2};
let CALC=[];
const num=x=>(x===null||x===undefined||x===''||!isFinite(+x))?null:+x;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length;
function carryConsistency(shots){
 return evaluateConsistency(vals(shots,'carry').filter(value=>value>0),{
  fraction:CONSISTENCY_RULES.carryFraction,minimum:Math.max(CONSISTENCY_RULES.minimum,Math.ceil(shots.length/2)),
 });
}
function heightConsistency(heights,playerLevel=level){
 const limits=CONSISTENCY_RULES.heightRangeToleranceYd;
 return evaluateConsistency(heights.filter(value=>value>0),{
  method:'TOTAL_RANGE',tolerance:3*(limits[playerLevel]??limits.unk),minimum:CONSISTENCY_RULES.heightMinimum,
 });
}
function clubConsistency(shots,measuredShots,club,limits){
 const results=Object.fromEntries(Object.entries(CONSISTENCY_FIELDS).map(([key,[field,tier]])=>{
  const source=key==='club_speed'?measuredShots:shots;
  return [key,evaluateConsistency(vals(source,field),{tolerance:limits[tier]})];
 }));
 const carries=carryConsistency(shots),radius=CONSISTENCY_RULES.radiusToleranceIn;
 const impact=shots.flatMap(shot=>{
  const offset=num(shot.impact_offset),height=num(shot.impact_height);
  return offset!=null&&height!=null?[Math.hypot(offset,height)]:[];
 });
 return {...results,carry:carries,apex:heightConsistency(vals(shots,'apex')),
  offline:evaluateConsistency(vals(shots,'offline'),{fraction:limits.lat/100,reference:carries.mean}),
  ball_speed:evaluateConsistency(vals(shots,'ball_speed').filter(value=>value>0),{fraction:limits.cv/100}),
  centeredness_mm:evaluateConsistency(impact,{tolerance:limits.ctr}),
  swing_radius:evaluateConsistency(vals(shots,'swing_radius'),{tolerance:radius[radCat(club)]??radius.other}),
 };
}
const r1=x=>x==null?null:Math.round(x*10)/10;
const vals=(a,k)=>a.map(s=>num(s[k])).filter(v=>v!=null);
function metricSummary(shots,key,read){
 const rows=shots.map((s,i)=>({shot:i+1,value:num(read?read(s):s[key])})).filter(x=>x.value!=null);
 if(!rows.length)return null;
 const {count,mean,min,max,maxDeviation}=evaluateConsistency(rows.map(x=>x.value));
 return{validCount:count,mean:r1(mean),min:r1(min),max:r1(max),range:r1(max-min),maxDeviation:r1(maxDeviation),shotIds:rows.map(x=>x.shot)}
}
const SMASHREF={short:[1.30,1.38],mid:[1.30,1.38],long:[1.30,1.38],drv:[1.45,1.50]};
function outcomeSummary(shots,club,consistency){
 const smash=s=>{const shown=num(s.smash),ball=num(s.ball_speed),speed=num(s.club_speed);return shown!=null?shown:(ball>0&&speed>0?ball/speed:null)};
 const out={carry:metricSummary(shots,'carry'),ball_speed:metricSummary(shots,'ball_speed'),smash_factor:metricSummary(shots,'smash',smash),launch_angle:metricSummary(shots,'launch'),spin_rate:metricSummary(shots,'spin'),apex:metricSummary(shots,'apex'),landing_angle:metricSummary(shots,'landing_angle')};
 const ref=SMASHREF[cat(club)]||null;
 if(out.smash_factor){out.smash_factor.reference=ref;out.smash_factor.status=ref?(out.smash_factor.mean<ref[0]?'BELOW_TYPICAL':out.smash_factor.mean>ref[1]?'ABOVE_TYPICAL':'WITHIN_TYPICAL'):'BENCHMARK_UNAVAILABLE'}
 if(out.carry)Object.assign(out.carry,{withinGoal:consistency.carry.inside,status:consistency.carry.status});
 return out
}
function cat(c){c=String(c||'').toLowerCase().trim();
 if(c.includes('long iron'))return'long';if(c.includes('mid iron'))return'mid';if(c.includes('short iron'))return'short';
 if(c.includes('driver')||c==='dr'||c==='1w'||c==='1 wood'||c==='1wood'||c==='d')return'drv';
 if(c.includes('hybrid')||c.includes('rescue')||/^[2-7]h$/.test(c))return'hyb';
 if(c.includes('wood')||/^[2-9]w$/.test(c)||c.includes('fairway'))return'wood';
 if(['pw','gw','aw','sw','lw'].includes(c)||c.includes('wedge')||c.includes('°')||c.includes('deg'))return'short';
 const m=c.match(/(\d)/);const n=m?+m[1]:0;
 if(n>=8)return'short';if(n>=5)return'mid';if(n>=3)return'long';return null}
function apexRange(c,sp){const t=APEX[c];if(!t||sp==null)return null;const s=Math.min(110,Math.max(50,sp)),i=Math.min(5,Math.floor((s-50)/10)),f=(s-50-10*i)/10;return[t[i][0]+f*(t[i+1][0]-t[i][0]),t[i][1]+f*(t[i+1][1]-t[i][1])]}
function apexClass(height,range){
  if(!(height>0)||!range)return null;
  if(height<range[0])return 'low';
  return height>range[1]?'high':'medium';
}
// Side signs use the same handedness-normalized coordinates as the shot import.
const PATTERN_LIMITS=Object.freeze({startDegrees:.5,spinAxisDegrees:1});
const GOAL_MATCH_RATE=.7;
const ACCURACY_LIMITS=Object.freeze({landingFraction:.05,passRate:.7});
const SHAPE_SPIN=Object.freeze({Draw:'draw spin',Fade:'fade spin',Straight:'straight spin'});
function flightSide(angle,tolerance){
 return angle==null?null:angle>tolerance?1:angle< -tolerance?-1:0;
}
function classifyShotPattern(shot){
 const startSide=flightSide(num(shot.launch_dir),PATTERN_LIMITS.startDegrees);
 const curveSide=flightSide(num(shot.spin_axis),PATTERN_LIMITS.spinAxisDegrees);
 const spin=curveSide==null?null:curveSide<0?'draw spin':curveSide>0?'fade spin':'straight spin';
 let shape=null;
 if(startSide!=null&&curveSide!=null){
  if(!curveSide)shape=startSide>0?'Push':startSide<0?'Pull':'Straight';
  else if(curveSide<0)shape=startSide<0?'Hook':'Draw';
  else shape=startSide>0?'Slice':'Fade';
 }
 return {shotNo:shot.shot_no,startSide,curveSide,shape,spin};
}
function countReadings(values){
 const counts={};
 for(const value of values)if(value!=null)counts[value]=(counts[value]||0)+1;
 return counts;
}
function evaluateFlightPattern(shots){
 const readings=shots.map(classifyShotPattern);
 const counts=countReadings(readings.map(reading=>reading.shape));
 const spinCounts=countReadings(readings.map(reading=>reading.spin));
 const eligible=readings.filter(reading=>reading.shape!=null).length;
 return {readings,counts,spinCounts,eligible,total:shots.length,status:eligible?'assessed':'insufficient_data'};
}
function evaluateShapeGoal(pattern,target){
 const {readings,eligible,total}=pattern;
 const meets=target!=null?readings.filter(reading=>reading.shape===target):[];
 const checked=target!=null&&eligible>=3&&eligible>=total/2;
 const rate=eligible&&target!=null?meets.length/eligible:null;
 return {target,eligible,total,matched:meets.length,rate,
  status:target==null?'not_requested':!checked?'insufficient_data':rate>=GOAL_MATCH_RATE?'match':'mismatch',
  missIndices:checked?readings.flatMap((reading,index)=>reading.shape!=null&&reading.shape!==target?[index]:[]):[]};
}
function evaluateShotAccuracy(shot){
 const carry=num(shot.carry),offset=num(shot.offline);
 if(!(carry>0)||offset==null)return {status:'insufficient_data'};
 const tolerance=ACCURACY_LIMITS.landingFraction*carry,excess=Math.abs(offset)-tolerance;
 return {status:excess<=0?'on_target':'miss',carry,offset,tolerance,excess,side:Math.sign(offset)};
}
function analyze(shots,measuredShots=shots){
 shots.forEach(s=>{const measuredF2p=num(s.f2p),f=num(s.face_angle),p=num(s.path),d=num(s.dyn_loft),o=num(s.aoa),q=num(s.spin_loft);s.f2p=measuredF2p!=null?measuredF2p:(f!=null&&p!=null?f-p:null);s.sl=q!=null?q:(d!=null&&o!=null?d-o:null)});
 const groupByClub=list=>{
  const groups=new Map();
  for(const shot of list){
   const key=String(shot.club||'Unknown').trim();
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(shot);
  }
  return groups;
 };
 const groups=groupByClub(shots),measured=measuredShots===shots?groups:groupByClub(measuredShots);
 const T=THR[level]||THR.mid;
 return Array.from(groups,([k,a])=>{
  const c=cat(k),consistency=clubConsistency(a,measured.get(k),k,T);
  const pattern=evaluateFlightPattern(a);
  const goalMatch=evaluateShapeGoal(pattern,mode==='specific'?shape:null);
  const accuracy=landingProfile(a);
  const sp=vals(a,'club_speed'),msp=sp.length?avg(sp):null;
  const diagnosticSpeed=measured.get(k)===a?consistency.club_speed:evaluateConsistency(sp,{tolerance:T.speed});
   const ap={low:0,medium:0,high:0},rng=apexRange(c,msp);
   for(const s of a){
     const rating=apexClass(num(s.apex),apexRange(c,num(s.club_speed)??msp));
     if(rating)ap[rating]++;
   }
  const m=key=>{const v=vals(a,key);return v.length?r1(avg(v)):null};
  return{club:k,shots:a.length,pattern,goalMatch,accuracy,consistency,diagnosticSpeed,
   apex_vs_range:ap,apex_range_ft:rng?[Math.round(rng[0]),Math.round(rng[1])]:null,
   outcomes:outcomeSummary(a,k,consistency),
   means:{carry:m('carry'),offline:m('offline'),ball_speed:m('ball_speed'),club_speed:r1(msp),face_angle:m('face_angle'),path:m('path'),swing_direction:m('swing_dir'),aoa:m('aoa'),dynamic_loft:m('dyn_loft'),low_point:m('low_point'),swing_plane:m('swing_plane'),face_to_path:m('f2p'),spin_loft:m('sl'),impact_offset:m('impact_offset'),impact_height:m('impact_height')},
  };
 });
}

let SHOTS=[],SHOT_ANALYSIS=[],rawShots=[],readingFlags=[];

const SEL=(id,fn)=>{$(id).onchange=e=>{fn(e.target.value||null);render()}};
SEL('s-level',v=>level=v);SEL('s-hand',v=>hand=v);SEL('s-club',v=>club=v);SEL('s-shape',v=>shape=v);SEL('s-traj',v=>traj=v);
SEL('s-mode',v=>{mode=v;const sp=v==='specific';$('l-shape').classList.toggle('hide',!sp);$('l-traj').classList.toggle('hide',!sp);if(!sp){shape=null;traj=null;$('s-shape').value='';$('s-traj').value=''}});

document.querySelectorAll('.lv2').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=g.dataset.g,v=b.dataset.v,opt=k==='shape'||k==='traj',on=b.getAttribute('aria-pressed')==='true',nv=(opt&&on)?null:v;
 g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(nv!==null&&x===b)));
 if(k==='hand')hand=nv;if(k==='club')club=nv;if(k==='mode')mode=nv;if(k==='shape')shape=nv;if(k==='traj')traj=nv;
 if(k==='mode'){$('adv').classList.toggle('hide',v!=='specific');if(v!=='specific'){shape=null;traj=null;document.querySelectorAll('#adv button').forEach(x=>x.setAttribute('aria-pressed','false'))}}
 render()}));
function analyzeReadings(shots,measuredShots=shots,{outcomesOnly=false}={}){
 SHOTS=shots.map(shot=>({
  ...shot,smash:num(shot.smash)??(num(shot.ball_speed)>0&&num(shot.club_speed)>0?shot.ball_speed/shot.club_speed:null),
 }));
 AV=availInfo();CALC=analyze(SHOTS,measuredShots===shots?SHOTS:measuredShots);const eventLimits=THR[level]||THR.mid;SHOT_ANALYSIS=!outcomesOnly&&window.ShotModel?window.ShotModel.analyzeSession(SHOTS,{heightRangeLimitYd:CONSISTENCY_RULES.heightRangeToleranceYd[level]??CONSISTENCY_RULES.heightRangeToleranceYd.unk,startLimitDeg:eventLimits.face,curveLimitDeg:eventLimits.f2p,strikeZone}):[];BR=outcomesOnly?[]:bridge();
 CALC.forEach(c=>{const ap=c.apex_vs_range,n=ap.low+ap.medium+ap.high;if(mode==='specific'&&traj&&n)c.intended_trajectory_match_pct=Math.round(100*ap[{low:'low',mid:'medium',high:'high'}[traj]]/n)});
}
function assessReadings(shots){
 const groups=new Map();
 shots.forEach((shot,index)=>{
  if(!groups.has(shot.club))groups.set(shot.club,[]);
  groups.get(shot.club).push({shot,index});
 });
 const flags=[];
 const mad=(values,centre)=>quart(values.map(value=>Math.abs(value-centre)),.5);
 // First supported rule: suspect speed with typical ball speed and missing club delivery.
 const deliveryFields=['face_angle','path','aoa','dyn_loft','impact_offset','impact_height'];
 for(const group of groups.values()){
  const hasDelivery=shot=>deliveryFields.some(key=>num(shot[key])!=null);
  if(group.length<8||group.filter(({shot})=>hasDelivery(shot)).length<5)continue;
  for(const entry of group){
   const {shot,index}=entry,speed=num(shot.club_speed),ball=num(shot.ball_speed);
   if(!(speed>0&&ball>0)||hasDelivery(shot))continue;
   const peers=group.filter(peer=>peer!==entry).map(peer=>peer.shot);
   const speeds=vals(peers,'club_speed').filter(value=>value>0);
   const balls=vals(peers,'ball_speed').filter(value=>value>0);
   if(speeds.length<7||balls.length<7)continue;
   const centre=quart(speeds,.5),ballCentre=quart(balls,.5);
   if(Math.abs(speed-centre)<Math.max(10,.12*centre,6*mad(speeds,centre)))continue;
   if(Math.abs(ball-ballCentre)>Math.max(4,3*mad(balls,ballCentre)))continue;
   flags.push({index,shot:shot.shot_no??index+1,club:shot.club,field:'club_speed',value:speed});
  }
 }
 // Keep enough usable peers even if more than one shot is flagged.
 return flags.filter(flag=>vals(groups.get(flag.club).map(({shot})=>shot),'club_speed').length
  -flags.filter(candidate=>candidate.club===flag.club).length>=7);
}
function knowledge(shots,options){
 rawShots=applySelectedClub(shots);
 const flags=assessReadings(rawShots);
 readingFlags=[];
 if(!flags.length){analyzeReadings(rawShots,rawShots,options);return}
 const excluded=new Set(flags.map(flag=>flag.index));
 analyzeReadings(rawShots.map((shot,index)=>excluded.has(index)
  ?{...shot,club_speed:null,smash:null}:{...shot}),rawShots,options);
 readingFlags=flags.map(flag=>{
  const group=CALC.find(club=>club.club===String(flag.club||'Unknown').trim());
  return {...flag,rawVariation:group.consistency.club_speed.maxDeviation,trustedVariation:r1(group.diagnosticSpeed.maxDeviation)};
 });
}
function clubShotAnalysis(clubName){return SHOT_ANALYSIS.find(x=>x.club===clubName)||null}
function notableFor(clubName,types){const wanted=Array.isArray(types)?types:[types];return clubShotAnalysis(clubName)?.notable?.find(event=>wanted.includes(event.type))||null}
function patternShots(clubName,types){const model=clubShotAnalysis(clubName),events=(model?.notable||[]).filter(event=>event.drivesPattern&&types.includes(event.type)),excluded=new Set(events.flatMap(event=>event.shots));return clubShots(clubName).filter(shot=>!excluded.has(num(shot.shot_no)))}

function consistencyRatio(result){return result.tolerance===0?(result.maxDeviation===0?0:Infinity):result.maxDeviation/result.tolerance}
function consistencyDeviation(result){
 const deviation=result.method==='TOTAL_RANGE'?result.observedRange:result.maxDeviation,limit=result.tolerance;
 for(let digits=1;digits<=8;digits++){
  const display=Number(deviation.toFixed(digits));
  if((display>limit)===(result.status==='FAIL'))return String(display);
 }
 return String(deviation);
}
function consistencyRating(result){
 if(!result||result.status==='INSUFFICIENT_DATA')return null;
 const ratio=consistencyRatio(result);
 return result.status==='PASS'?(ratio<=.6?0:1):(ratio<=1.5?2:3);
}
function worstConsistency(key){
 let worst=null;
 for(const group of CALC){
  const result=group.consistency[key];
  if(!result.count)continue;
  const assessed=result.status!=='INSUFFICIENT_DATA';
  if(!worst||(assessed&&(worst.result.status==='INSUFFICIENT_DATA'||consistencyRatio(result)>consistencyRatio(worst.result))))worst={group,result};
 }
 return worst;
}
let AV={n:0,ball:0,club:0,geo:0,both:0,carry:0,side:0};
function availInfo(){const BK=['carry','offline','apex','ball_speed','launch','spin','launch_dir','spin_axis'],CK=['club_speed','aoa','path','face_angle','dyn_loft','spin_loft','impact_offset','impact_height'],GK=['low_point','swing_dir','swing_plane','swing_radius'],has=(s,K)=>K.some(k=>num(s[k])!=null),a={n:SHOTS.length,ball:0,club:0,geo:0,both:0,carry:0,side:0};
 SHOTS.forEach(s=>{const b=has(s,BK),c=has(s,CK);if(b)a.ball++;if(c)a.club++;if(has(s,GK))a.geo++;if(b&&c)a.both++;if(num(s.carry)>0)a.carry++;if(num(s.offline)!=null)a.side++});return a}
function availMixed(a){return a.ball>0&&a.club>0&&a.both<0.5*Math.min(a.ball,a.club)}
function drawAvail(){const el=$('avail'),box=el.parentElement,a=AV;box.open=false;if(!a.n){box.classList.add('hide');return}box.classList.remove('hide');
 const row=(t,n)=>'<div style="display:flex;justify-content:space-between;gap:8px;align-items:center;padding:7px 0;border-top:1px solid var(--line)"><span>'+t+'</span><span style="font-weight:700;color:'+(n?'#22a06b':'#8a9a90')+'"><span aria-hidden="true">'+(n?'✓ ':'– ')+'</span><span>'+(n?'Found on '+n+(n===1?' shot':' shots'):'Not in this CSV')+'</span></span></div>';
 const N=[];
 if(!a.ball)N.push('There is no ball-flight data in this CSV, so we cannot tell whether your shots matched what you wanted. This report only shows how steady your club numbers are.');
 else if(!a.club)N.push('There is no club data in this CSV, so we can show what the ball did but cannot trace it back to a cause.');
 if(a.ball&&a.carry>=4&&a.side<3)N.push('Left-right distance was not found, so we can judge how steady your distance is but not your direction.');
 if(availMixed(a))N.push('The ball data comes from '+a.ball+' shots and the club data from '+a.club+' shots, and they are mostly not the same shots. We compare averages and steadiness only, and cannot say which club number caused which shot.');
 if(a.n<4)N.push('Only '+a.n+(a.n===1?' shot was':' shots were')+' read. We need at least 4 shots to judge how steady you are.');
 if(a.ball&&a.club&&!a.geo)N.push('No swing geometry was found, so causes are traced only as far as the club data.');
 const fields=[['Carry','carry'],['Offline','offline'],['Peak height','apex'],['Club speed','club_speed'],['Attack angle','aoa'],['Club path','path'],['Face angle','face_angle'],['Dynamic loft','dyn_loft'],['Spin loft','spin_loft'],['Horizontal strike spot','impact_offset'],['Vertical strike spot','impact_height'],['Low point distance','low_point']];
 const readings=fields.map(([label,key])=>row(label,vals(rawShots,key).length)).join('');
 el.innerHTML=row('Ball flight data',a.ball)+row('Club data',a.club)+row('Swing geometry',a.geo)
  +(N.length?'<div style="margin-top:8px;padding:10px 12px;background:var(--acc2);border-radius:10px">'+N.map(t=>'<p style="margin:4px 0;font-size:14px">'+esc(t)+'</p>').join('')+'</div>':'')
  +'<div style="margin-top:12px">'+readings+'</div>'}

let BR=[];
const AOAREF={wedge:[-10.4,-4.5],short:[-8.2,-3.4],mid:[-6.5,-2.5],long:[-4.7,-1.1],hyb:[-2.7,-0.3],wood:[-1,0.5],drv:[0,3.4]};
const VL={neither:['On track','#22a06b'],info:['Profile only','#8a9a90'],pattern:['Needs attention','#f97316'],consistency:['Needs attention','#d99a00'],both:['Needs attention','#f97316']};


const HEIGHT_ORDER=['low','medium','high'];
function heightAssessment(counts,consistency,target=null){
 const n=counts.low+counts.medium+counts.high,consistencyProblem=consistency.status==='FAIL';
 const ranked=HEIGHT_ORDER.slice().sort((a,b)=>counts[b]-counts[a]),top=ranked[0],targetCount=target?counts[target]:null,goalProblem=!!target&&n>=3&&targetCount/n<0.7;
 const wrong=target?ranked.find(x=>x!==target):null,wrongCount=wrong?counts[wrong]:0,dominantWrong=goalProblem&&wrongCount/n>=0.7?wrong:null;
 const direction=dominantWrong?(HEIGHT_ORDER.indexOf(dominantWrong)<HEIGHT_ORDER.indexOf(target)?'low':'high'):null;
 let headline,goalSummary='';
 if(goalProblem){
  headline=direction?'Too '+direction+(consistencyProblem?' and inconsistent':'')+' for your '+target+'-flight goal':'Does not consistently match your '+target+'-flight goal';
  goalSummary=dominantWrong?(wrongCount===n?'All '+n+' shots were '+dominantWrong:wrongCount+' of '+n+' shots were '+dominantWrong):'Only '+targetCount+' of '+n+' shots matched your '+target+'-flight goal';
 }else if(target){
  headline=consistencyProblem?'Matches your '+target+'-flight goal, but height is not steady':'Matches your '+target+'-flight goal';
  goalSummary=targetCount+' of '+n+' shots matched your '+target+'-flight goal';
 }else headline=consistencyProblem?'Height is not steady':consistency.status==='PASS'?'Mostly '+top+' and steady':'Mostly '+top;
 return{n,top,target,targetCount,goalProblem,dominantWrong,direction,consistency,consistencyProblem,headline,goalSummary};
}
function clubHeightAssessment(c){
 return BR.find(group=>group.club===c.club)?.rows.find(row=>row.dim==='Height')?.heightAssessment||null;
}
function landingProfile(shots){
 const measured=[],inside=[],misses=[],material=[];
 for(const shot of shots){
  const accuracy=evaluateShotAccuracy(shot);
  if(accuracy.status==='insufficient_data')continue;
  measured.push(shot);
  if(accuracy.status==='on_target')inside.push(shot);
  else{
   misses.push(shot);
   if(accuracy.excess>=Math.max(1,.01*shot.carry))material.push(shot);
  }
 }
 const left=material.filter(shot=>shot.offline<0),right=material.filter(shot=>shot.offline>0);
 const minimum=Math.max(2,Math.ceil(.15*measured.length));
 const enough=measured.length>=3&&measured.length>=shots.length/2;
 const rate=measured.length?inside.length/measured.length:null;
 const verdict=enough?(rate>=ACCURACY_LIMITS.passRate?'pass':'fail'):null;
 const poorFinish=verdict==='fail'&&material.length>=minimum;
 const repeatedSide=enough&&measured.length>=5&&Math.max(left.length,right.length)>=minimum;
 return {targetFraction:ACCURACY_LIMITS.landingFraction,eligible:measured.length,total:shots.length,
  onTarget:inside.length,rate,verdict,
  status:enough?'assessed':'insufficient_data',measured,inside,misses,material,issue:poorFinish||repeatedSide,poorFinish,
  side:left.length===right.length?0:left.length>right.length?-1:1,
  twoSided:left.length>=2&&right.length>=2};
}
// These gates determine eligibility for the existing practice plan, independently of the report ratings.
function carryPriorityProfile(shots,total=shots.length){
 const carries=vals(shots,'carry').filter(value=>value>0);
 const {carryFraction:fraction,minimum}=CONSISTENCY_RULES;
 const {mean,tolerance:limit,inside}=evaluateConsistency(carries,{fraction,minimum});
 const enough=inside!=null&&carries.length>=total/2;
 const median=quart(carries,.5);
 const repeats=carries.filter(value=>Math.abs(value-median)>fraction*median).length>=2;
 const eligible=enough&&inside/carries.length<.7&&repeats;
 return {mean,limit,inside,count:carries.length,eligible,assessed:enough};
}
function bridge(){const T=THR[level]||THR.mid,G={};
 SHOTS.forEach(s=>{const k=String(s.club||'Unknown').trim();(G[k]=G[k]||[]).push(s)});
 const spec=mode==='specific',tol=Math.max(1,T.face/2),R=hand==='left'?'left':'right',Lf=hand==='left'?'right':'left';
 const TJ={low:'low',mid:'medium',high:'high'}[traj];
 const vd=(p,c)=>p&&c?'both':p?'pattern':c?'consistency':'neither';
 const half=(p,f,measuredF2p)=>{const fp=measuredF2p!=null?measuredF2p:(p!=null&&f!=null?f-p:null);return['Your club path averages '+r1(p)+'\u00b0 and your face angle averages '+r1(f)+'\u00b0'+(fp!=null?' (face to path '+(fp>0?'+':'')+r1(fp)+'\u00b0)':'')+'. What would fit depends on the shot you want:','If you want a fade: the club path should be out-to-in (negative), with the face angle about half of the path (for example path \u22124\u00b0, face \u22122\u00b0).','If you want a draw: the club path should be in-to-out (positive), with the face angle about half of the path (for example path +4\u00b0, face +2\u00b0).','If you want it straight: face to path should be close to 0\u00b0.']};
 const side=x=>Math.abs(x)<0.5?'on the target line':r1(Math.abs(x))+'\u00b0 '+(x>0?R:Lf);
 return Object.keys(G).map(k=>{const a=G[k],rows=[],mn=v=>v.length?avg(v):null;
  const c=CALC.find(group=>group.club===k);
  const {accuracy:finish,pattern,goalMatch,consistency}=c;
  const distance=carryPriorityProfile(patternShots(k,['short_carry','speed_loss']),a.length);
  const directionSet=patternShots(k,['start_right','start_left']),ld=vals(directionSet,'launch_dir'),fm=mn(vals(directionSet,'face_angle')),pm=mn(vals(directionSet,'path'));
  if(ld.length>=3){const m=avg(ld),d=consistency.launch_dir.maxDeviation,pat=spec&&shape==='Draw'?m<-tol:spec&&shape==='Fade'?m>tol:Math.abs(m)>tol;
   const con=evaluateConsistency(ld,{tolerance:T.face}).status==='FAIL';
   rows.push({dim:'Direction',want:spec&&shape==='Draw'?'Start on the target line or a little '+R+' of it':spec&&shape==='Fade'?'Start on the target line or a little '+Lf+' of it':'Start near the target line',got:'Starts '+side(m)+(d!=null?', varies up to \u00b1'+r1(d)+'\u00b0':''),verdict:finish.issue?vd(pat,con):pat||con?'info':'neither',notableEvent:notableFor(k,['start_right','start_left']),
    average:m,variation:d,consistency:consistency.launch_dir,side:m>0?R:m<0?Lf:null,nums:pat?['Launch direction averages '+r1(m)+'\u00b0'+(fm!=null?' and face angle '+r1(fm)+'\u00b0':'')+'. The start line follows the face angle.'+(mode==='normal'?'':' It is the number to move toward the target line.')]:[]})}
  const curveSet=patternShots(k,['right_curve','left_curve']);
  const dc=pattern.spinCounts,spinCount=Object.values(dc).reduce((count,value)=>count+value,0);
  if(spinCount>=3){const n=spinCount,ks=Object.keys(dc).sort((x,y)=>dc[y]-dc[x]||x.localeCompare(y)),top=ks[0];
   const judged=goalMatch.status==='match'||goalMatch.status==='mismatch';
   const IN=judged?SHAPE_SPIN[goalMatch.target]:null;
   const goalMisses=goalMatch.missIndices.map(index=>a[index]);
   const legacySpin=countReadings(curveSet.map(s=>classifyShotPattern(s).spin));
   const legacyCount=Object.values(legacySpin).reduce((count,value)=>count+value,0);
   const legacyTop=Object.keys(legacySpin).sort((x,y)=>legacySpin[y]-legacySpin[x]||x.localeCompare(y))[0];
   const curveAccuracy=curveSet.map(evaluateShotAccuracy);
   const missSide=legacyTop==='fade spin'?1:legacyTop==='draw spin'?-1:0;
   const sameSideMisses=curveAccuracy.filter(result=>result.status==='miss'&&result.side===missSide).length;
   const nrm=!spec&&legacyCount>=3&&legacySpin[legacyTop]/legacyCount>=.7&&sameSideMisses/legacyCount>=.5;
   const okS=curveAccuracy.filter(result=>result.status==='on_target').length;
   const pat=judged?goalMatch.status==='mismatch':nrm;
   const fp=vals(curveSet,'f2p'),fpm=fp.length?avg(fp):null,nums=[];
   const {maxDeviation:fpd}=consistency.face_to_path;
   const fpOver=evaluateConsistency(fp,{tolerance:T.f2p}).status==='FAIL';
   const con=finish.issue&&(!pat&&fpOver||!judged&&legacyCount>=3&&legacySpin[legacyTop]/legacyCount<.7&&okS/legacyCount<.7);
   if(consistency.face_to_path.status==='FAIL')nums.push('Face to path varies up to \u00b1'+r1(fpd)+'\u00b0 against a limit of \u00b1'+T.f2p+'\u00b0.');
   if(pat&&nrm&&pm!=null&&fm!=null)half(pm,fm,fpm).forEach(t=>nums.push(t));
   else if(pat&&fpm!=null){nums.push('Face to path averages '+(fpm>0?'+':'')+r1(fpm)+'\u00b0. This number sets the curve, so it needs to move toward '+(shape==='Draw'?'a small negative value':shape==='Fade'?'a small positive value':'0\u00b0')+'.');
    nums.push(ld.length&&Math.abs(avg(ld))<=tol?'The ball starts on line, so the face angle is fine and the club path'+(pm!=null?' (averaging '+r1(pm)+'\u00b0)':'')+' is the number to move.':'Face angle'+(fm!=null?' averages '+r1(fm)+'\u00b0':'')+' and club path'+(pm!=null?' averages '+r1(pm)+'\u00b0':'')+', so both need a look.')}
   const typeCounts=pattern.counts;
   const dominantType=Object.keys(typeCounts).sort((x,y)=>typeCounts[y]-typeCounts[x]||x.localeCompare(y))[0]||null;
   rows.push({dim:'Curve',want:judged?(shape==='Straight'?'A straight shot':'A '+shape.toLowerCase()):'A repeatable curve that still finishes on target',got:'Mostly '+top+' ('+dc[top]+' of '+n+' shots)'+(fpd!=null?', curve amount varies up to \u00b1'+r1(fpd)+'\u00b0':''),verdict:judged||finish.issue?vd(pat,con):'info',topShape:top,topCount:dc[top],count:n,targetShape:judged?IN:null,goalMatch,goalMisses,dominantType,dominantCount:dominantType?typeCounts[dominantType]:0,variation:fpd,consistency:consistency.face_to_path,pathAverage:pm,faceAverage:fm,faceToPathAverage:fpm,startAverage:ld.length?avg(ld):null,notableEvent:notableFor(k,['right_curve','left_curve']),nums})}
   const heightPatternShots=patternShots(k,['low_flight','high_flight']),patternHv=vals(heightPatternShots,'apex').filter(h=>h>0),heightEvent=notableFor(k,['low_flight','high_flight']);
   const cl=c.apex_vs_range,n=cl.low+cl.medium+cl.high,rng=c.apex_range_ft;
   if(n>=3&&n>=a.length/2){const judged=spec&&!!TJ,ha=heightAssessment(cl,consistency.apex,judged?TJ:null),heightResult=ha.consistency,pat=ha.goalProblem,con=heightPriorityProblem(patternHv,heightResult.tolerance,Math.max(heightResult.minimum,Math.ceil(a.length/2))),nums=[];
    if(pat){const dl=mn(vals(a,'dyn_loft')),aoa=mn(vals(a,'aoa')),ref=AOAREF[radCat(k)];
      nums.push(ha.goalSummary+'. Your goal is '+TJ+' (usual range at your average club speed: '+rng[0]+'\u2013'+rng[1]+' ft).');
      nums.push('Dynamic loft averages '+(dl!=null?r1(dl)+'\u00b0':'not shown')+' and attack angle averages '+(aoa!=null?r1(aoa)+'\u00b0'+(ref?' (typical for '+k+': '+ref[0]+'\u00b0 to '+ref[1]+'\u00b0)':''):'not shown')+'. These readings can contribute to the flight being too '+(ha.direction||ha.dominantWrong||'far from your goal')+'.')}
     const rangeGoal='Height range within '+heightResult.tolerance/3+' yards';
     const heightGoal=judged?'A '+TJ+' flight; '+rangeGoal.toLowerCase():rangeGoal;
     const parts=[];if(judged)parts.push(ha.goalSummary);else if(!ha.consistencyProblem)parts.push('Mostly '+ha.top+' ('+cl[ha.top]+' of '+n+' shots)');parts.push('peaks '+Math.round(heightResult.min)+'\u2013'+Math.round(heightResult.max)+' ft');if(heightResult.status!=='INSUFFICIENT_DATA')parts.push('Range (Max − Min): '+consistencyDeviation(heightResult)+' ft');
     rows.push({dim:'Height',want:heightGoal,got:parts.join('; '),verdict:judged?vd(pat,con):(con?'consistency':'info'),notableEvent:heightEvent,nums,heightAssessment:ha,consistency:consistency.apex})}
  const landCount=finish.measured.length,ok=finish.inside.length,R5=finish.misses.filter(shot=>shot.offline>0).length,L5=finish.misses.length-R5;
  const distanceEvent=notableFor(k,['short_carry','speed_loss']),dv=distance.eligible?'consistency':distance.assessed?'info':null;
  if(landCount>=3){
   const dirv=finish.issue?(finish.twoSided||!finish.side?'consistency':'pattern'):finish.verdict==='pass'?'neither':'info';
   const got=ok+' of '+landCount+' on target'+(R5?', '+R5+' missed '+R:'')+(L5?', '+L5+' missed '+Lf:'');
   rows.push({dim:'Landing',want:'Finish within 5% of the distance from the target line',got,
    verdict:badVerdict(dirv)?dirv:dv==='consistency'?dv:dirv,dirv,dv,finish,distance,consistency:consistency.carry,
    notableEvent:notableFor(k,['right_finish','left_finish']),distanceEvent,
    rightMisses:R5,leftMisses:L5,onTarget:ok,count:landCount,missSide:finish.side>0?R:Lf,twoSided:finish.twoSided||finish.side===0,nums:[]});
  }else if(dv||consistency.carry.status!=='INSUFFICIENT_DATA')rows.push({dim:'Landing',distOnly:true,want:'',got:'',verdict:dv||'info',dirv:'info',dv,distance,distanceEvent,consistency:consistency.carry,nums:[]});
  return{club:k,shots:a.length,pattern,goalMatch,accuracy:finish,rows,missing:['Direction','Curve','Height','Landing'].filter(d=>!rows.some(r=>r.dim===d)&&!(d==='Height'&&vals(a,'apex').length>=3))}})}

function drawBridge(actions){
 const el=$('bridge');
 el.classList.remove('hide');
 if(!actions.length){
  el.innerHTML='<p class="mut">'+reportCopyHtml('The practice list is clear. See other measurements for the detailed readings.','這次沒有列出優先練習項目。可展開其他量測查看詳細數據。')+'</p>';
  return;
 }
 el.innerHTML=actions.map(({id,title,reasons,factors,directionEvidence,related},index)=>{
  const heading='<p class="factor-priority">Priority '+(index+1)+'</p><h4>'+title+'</h4>';
  const details=factors.map(f=>{
   const measurement=f.observation?'<p>'+reportCopyHtml(f.observation,f.observationZh)+'</p>':'';
   const comparison=f.comparison?'<p>'+reportCopyHtml(f.comparison,f.comparisonZh)+'</p>':'';
   const explanation=f.hypothesis?'<p class="factor-why"><b>Why it matters here:</b> '+reportCopyHtml(f.hypothesis,f.hypothesisZh)+'</p>':'';
   const example=f.keyExample?'<p class="factor-example"><b>Key example:</b> '+reportCopyHtml(f.keyExample,exampleCopy(f.shotExample))+'</p>':'';
   return '<div><b>'+esc(f.metric)+'</b>'+measurement+comparison+explanation+example+'</div>';
  }).join('');
  const shared=related.length?'<p class="mut">'+reportCopyHtml(
   'This practice focus also addresses '+related.map(resultLabel).join(' and ')+'.',
   '這項練習也有助於改善'+related.map(key=>({Height:'彈道高度',Distance:'飛行距離',StrikeQuality:'擊球品質',LandingDirection:'落點方向',Curve:'球路彎曲'}[key])).join('、')+'。',
  )+'</p>':'';
  const evidence=reasons.map(reason=>'<p>'+reportCopyHtml(reason.en,reason.zh)+'</p>').join('');
  return '<div class="factor-card" data-practice-id="'+id+'">'+heading+evidence+details+shared+directionEvidenceHtml(directionEvidence)+'</div>';
 }).join('');
}
const DT={Direction:'\u{1F9ED} Where it starts',Curve:'\u21AA\uFE0F How it curves',Landing:'\u{1F3AF} Where it finishes',Height:'\u{1F4C8} How high it flies'};
function curveName(x){return x==='draw spin'?'draw':x==='fade spin'?'fade':'straight'}
function curveHeadlineName(r){return r.dominantType?.toLowerCase()||curveName(r.topShape)}
function shapeGoalCount(goal){
 return goal.matched+' of '+goal.eligible+' shots matched your '+goal.target.toLowerCase()+' goal';
}
function rowHeadline(r,part){const verdict=part==='direction'?(r.dirv||r.verdict):part==='distance'?(r.dv||r.verdict):r.verdict;
 const notable=part==='distance'?r.distanceEvent:r.notableEvent;
 const result=r.dim==='Landing'&&part==='direction'?null:r.consistency;
 if(part!=='distance'&&notable&&!badVerdict(verdict)&&result?.status!=='FAIL')return notable.title;
 if(r.dim==='Direction'){
  if(verdict==='pattern'||verdict==='both')return'Mostly starts '+r.side+(r.consistency.status==='FAIL'?' and is not steady':'');
  if(r.consistency.status==='FAIL')return 'Start direction is not steady';
  if(verdict==='info'&&Math.abs(r.average)>=.5)return'Mostly starts '+r.side;
  return'Starts near the target line';
 }
 if(r.dim==='Curve'){
  if(r.goalMatch.status==='mismatch')return 'Only '+shapeGoalCount(r.goalMatch);
  if(!r.dominantType)return 'Shape unavailable from the launch and spin readings';
  const top=curveHeadlineName(r);
  if(r.consistency.status==='FAIL')return 'Face to path is not steady';
  if(verdict==='pattern'||verdict==='both')return'Mostly '+top;
  return r.dominantCount/r.goalMatch.eligible>=.7?'Repeatable '+top:'Mixed curve pattern';
 }
 if(r.dim==='Height')return r.heightAssessment?.headline||'Height profile';
 if(r.dim==='Landing'&&part==='distance'){
  if(r.consistency.status==='INSUFFICIENT_DATA')return 'Limited carry data';
  return r.consistency.status==='FAIL'?'Carry distance is not steady':'Carry distance is steady';
 }
 if(r.dim==='Landing'){
  if(verdict==='pattern'||verdict==='both')return r.finish?.poorFinish===false?'Repeated '+r.missSide+' misses':'Mostly finishes '+r.missSide;
  if(verdict==='consistency')return 'Misses on both sides';
  if(verdict==='info')return r.finish?.misses.length?'Some shots finish outside the target zone':'Limited landing data';
  return'Mostly finishes near the target';
 }
 return'Ball-flight result';
}
function curveFocus(r){const verdict=r.verdict,current=curveHeadlineName(r),target=curveName(r.targetShape),pattern=verdict==='pattern'||verdict==='both';
 if(mode==='specific'&&r.targetShape&&pattern){
  if(target==='straight'){
   if(current==='push'||current==='pull')return 'Start closer to the target line';
   return current==='straight'?'Stabilize your curve':'Reduce your '+current;
  }
  return current===target?'Stabilize your '+target:'Turn your '+current+' into a '+target;
 }
 if(pattern){
  if(current==='slice')return'Reduce your slice';
  return'Limit your curve';
 }
 return'Stabilize your curve';
}
function heightFocus(r){const a=r.heightAssessment||{};
 if(a.goalProblem&&a.direction){const move=a.direction==='low'?'Raise':'Lower';return r.verdict==='both'?move+' and stabilize your flight':move+' your flight'}
 if(a.goalProblem)return'Match your '+a.target+'-flight goal more often';
 return'Stabilize your flight height';
}
function priorityTitle(r,part){const verdict=part==='direction'?(r.dirv||r.verdict):part==='distance'?(r.dv||r.verdict):r.verdict;
 if(r.dim==='Curve')return curveFocus(r);
 if(r.dim==='Height')return heightFocus(r);
 if(r.dim==='Direction')return verdict==='consistency'?'Stabilize your start line':'Bring your start line back to target';
 if(r.dim==='Landing'&&part==='distance')return'Make your carry more repeatable';
 if(r.dim==='Landing')return r.twoSided?'Tighten your landing pattern':'Reduce your '+r.missSide+' misses';
 return'Improve this result';
}
function brRow(r){
 const style=part=>{
  const result=part==='direction'&&r.dim==='Landing'?null:r.consistency;
  const event=part==='distance'?r.distanceEvent:r.notableEvent;
  const verdict=part==='direction'&&r.dim==='Landing'?r.dirv:r.verdict;
  if(part==='distance')return result.status==='FAIL'?VL.consistency:result.status==='PASS'?VL.neither:VL.info;
  if(result?.status==='FAIL'||event&&!badVerdict(verdict))return VL.consistency;
  if(result&&verdict==='consistency')return VL.info;
  return VL[verdict]||VL.info;
 };
 const bd=(label,view,headline)=>'<div style="display:flex;justify-content:space-between;gap:8px;align-items:baseline"><b>'+label+'</b><span style="font-size:16px;font-weight:700;color:'+view[1]+'">'+esc(headline)+'</span></div>';
 const box=(content,view)=>'<div style="margin:10px 0;padding:14px 16px;border-left:4px solid '+view[1]+';background:var(--acc2);border-radius:0 10px 10px 0">'+content+'</div>';
 if(r.dim==='Landing'){
  const distance=style('distance'),distanceLabel=rowHeadline(r,'distance');
  const method='<div class="mut" style="font-size:12px;margin-top:3px">Mean ± Tolerance</div>';
  if(r.distOnly)return box(bd(DT.Landing,distance,distanceLabel)+method,distance);
  const direction=style('direction');
  return box('<b style="display:block;margin-bottom:10px">'+DT.Landing+'</b>'+bd('Direction',direction,rowHeadline(r,'direction'))+
   '<div style="margin-top:10px;padding-top:10px;border-top:1px solid var(--line)">'+bd('Distance',distance,distanceLabel)+method+'</div>',direction);
 }
 const view=style();
 const goal=r.dim==='Curve'&&r.goalMatch.status==='match'
  ?'<div class="mut" style="margin-top:6px">'+esc(shapeGoalCount(r.goalMatch)+'.')+'</div>':'';
 const faceToPath=r.dim==='Curve'&&r.goalMatch.status==='mismatch'&&r.consistency.status==='FAIL'
  ?'<div class="mut" style="margin-top:6px">Face to path is not steady</div>':'';
 return box(bd(DT[r.dim],view,rowHeadline(r))+goal+faceToPath,view);
}
function rowsFor(dims,title){const out=BR.map(b=>{const rs=b.rows.filter(r=>dims.includes(r.dim)).sort((x,y)=>dims.indexOf(x.dim)-dims.indexOf(y.dim));if(!rs.length)return'';return(BR.length>1?'<b style="display:block;margin:10px 0 2px">'+esc(b.club)+'</b>':'')+rs.map(r=>brRow(r,b.club)).join('')}).join('');return out?'<div style="margin-top:16px"><div style="font-weight:700;margin-bottom:4px">'+title+'</div>'+out+'</div>':''}

/* Deterministic diagnosis. Ball results select the question; measured impact
   factors select the work. */
const DELIVERY_FACTORS={
 centeredness_mm:{name:'strike spot',title:'Improve strike-spot consistency',unit:' mm',outcomes:['Height','Distance','StrikeQuality']},
 dyn_loft:{name:'dynamic loft',title:'Reduce dynamic loft variation',unit:'°',outcomes:['Height','Distance']},
 spin_loft:{name:'spin loft',title:'Reduce spin loft variation',unit:'°',outcomes:['Height','Distance']},
 aoa:{name:'attack angle',title:'Reduce attack angle variation',unit:'°',outcomes:['Height','Distance']},
 club_speed:{name:'club speed',title:'Reduce club speed variation',unit:' mph',outcomes:['Height','Distance']},
};
const badVerdict=v=>v==='pattern'||v==='consistency'||v==='both';
function resultProblems(outcomes=outcomePriorities()){
 const problems=Object.fromEntries(BR.map(group=>[group.club,[]]));
 for(const outcome of outcomes)problems[outcome.club].push(outcome.key);
 return problems;
}
function clubShots(k){return SHOTS.filter(s=>String(s.club||'Unknown').trim()===k)}
function factorValue(s,key){if(key==='centeredness_mm'){const o=num(s.impact_offset),h=num(s.impact_height);return o==null&&h==null?null:Math.hypot(o||0,h||0)}if(key==='face_to_path')return num(s.f2p);if(key==='spin_loft')return num(s.sl);return num(s[key])}
function strikeZone(club){if(cat(club)==='drv')return{driver:true,x:[-6,12],y:[0,12]};const lim=TIER.ctr_axis[LI[level]??2];return{driver:false,x:[-lim,lim],y:[-lim,lim]}}
function axisPosition(v,range){if(v==null)return{inside:null,overflow:0};if(v<range[0])return{inside:false,overflow:range[0]-v};if(v>range[1])return{inside:false,overflow:v-range[1]};return{inside:true,overflow:0}}
function strikePosition(club,o,h){const zone=strikeZone(club),horizontal=axisPosition(o,zone.x),vertical=axisPosition(h,zone.y);return{zone,horizontal,vertical,outside:horizontal.inside===false||vertical.inside===false,overflow:Math.max(horizontal.overflow,vertical.overflow)}}
function strikeAverage(c){const o=c.means&&c.means.impact_offset,h=c.means&&c.means.impact_height;if(o==null&&h==null)return null;return{offset:o,height:h,distance:Math.hypot(o||0,h||0),position:strikePosition(c.club,o,h)}}
const resultLabel=x=>({Height:'flight height',Distance:'carry distance',Curve:'curve',LandingDirection:'landing direction',Direction:'start direction',Efficiency:'strike efficiency',StrikeQuality:'strike quality'}[x]||x);
function lowPointTarget(profile){
 const [low,high]=profile.reference;
 if(low>=0)return low+'–'+high+' in after the ball';
 if(high<=0)return Math.abs(high)+'–'+Math.abs(low)+' in before the ball';
 return Math.abs(low)+' in before to '+high+' in after the ball';
}
function lowPointProfile(clubName,mean,consistency){
 const category=cat(clubName),reference=LPREF[category];
 if(mean==null||!reference)return null;
 const iron=['short','mid','long'].includes(category);
 const positionProblem=mean<reference[0]||mean>reference[1];
 const consistencyProblem=consistency?.status==='FAIL';
 const variation=consistency?.maxDeviation??null,limit=consistency?.tolerance??null;
 let direction='inside';
 if(mean<reference[0])direction=iron?(mean<0?'before':'not_far_enough'):'below';
 if(mean>reference[1])direction=iron?'too_far_after':'above';
 return{club:clubName,category,reference,mean,variation,limit,iron,positionProblem,consistencyProblem,direction};
}
function candidateText(x,kind){
 if(x.key==='height_impact')return launchComparisonCopy(x.pair,x.impact);
 const next=kind==='next',label=next?'Next-level improvement':'measured priority',lim=x.limit,v=x.consistency?.maxDeviation!=null?consistencyDeviation(x.consistency):null,goal='\u00b1'+lim+x.meta.unit;
 if(x.key==='low_point_delivery'){
  const p=x.profile,target=lowPointTarget(p),position=p.positionProblem,consistency=p.consistencyProblem;
  let title='Improve low-point position';
  if(position&&consistency)title='Improve low-point position and consistency';
  else if(consistency)title='Improve low-point consistency';
  else if(p.direction==='before'||p.direction==='not_far_enough')title='Move low point farther after the ball';
  else if(p.direction==='too_far_after')title='Move low point closer to the ball';
  let plain='Your average low point is outside the usual range for this club.';
  if(p.direction==='before')plain='Your low point averages before the ball. For an iron, it should be after the ball.';
  if(p.direction==='not_far_enough')plain='Your low point is after the ball, but not far enough after for this iron.';
  if(p.direction==='too_far_after')plain='Your low point is farther after the ball than the usual range for this iron.';
  if(!position&&consistency)plain='Your average low point is in range, but it moves too much from shot to shot.';
  const details=[];
  details.push('Average low point is '+Math.abs(r1(p.mean))+' in '+(p.mean<0?'before':'after')+' the ball; target is '+target+'.');
  if(p.variation!=null)details.push('Consistency is \u00b1'+consistencyDeviation(x.consistency)+' in against a \u00b1'+p.limit+' in limit.');
  const linked=x.linked.map(resultLabel),resultText=linked.join(' and ');
  const objective=position&&consistency?'Move the average into '+target+' and reduce variation to \u00b1'+p.limit+' in or less.':position?'Move the average into '+target+'.':'Reduce low-point variation to \u00b1'+p.limit+' in or less.';
  return{kind,title,plain,evidence:details.join(' '),factor:'',observation:details.join(' '),interpretation:position&&consistency?'Both the average position and repeatability need work.':position?'The average position needs work.':'The average position is good; repeatability needs work.',hypothesis:resultText?'Low-point delivery may be contributing to '+resultText+'.':'',objective,expectedOutcome:resultText?'More repeatable contact should make '+resultText+' easier to repeat.':'More repeatable contact.',confidence:x.count>=8&&x.complete>=.8?'high':'medium',evidenceType:'HYPOTHESIS',label};
 }
 const confidence='low',linked=x.linked.map(resultLabel),linkedText=linked.join(', '),relationship=linked.length?'The measured '+x.meta.name+' problem appears alongside the '+linkedText+' problem'+(linked.length>1?'s':'')+'.':'This is an optional next-level measurement, not a demonstrated cause of a ball-flight problem.';
 if(x.key==='centeredness_mm'){const a=x.average,parts=[];if(a.offset!=null)parts.push(Math.abs(r1(a.offset))+' mm toward the '+(a.offset>=0?'toe':'heel'));if(a.height!=null)parts.push(Math.abs(r1(a.height))+' mm '+(a.height>=0?'high':'low'));const drv=a.position&&a.position.zone.driver;
  if(!x.positionProblem&&x.strikeAxes?.length===0)return{title:'Check strike location',observation:'Average strike is '+parts.join(' and ')+'.',hypothesis:'Strike location may have contributed to the observed difference.'};
  if(!x.positionProblem){const axes=x.strikeAxes||['strike spot'],axisText=axes.join(' and '),title=axes.length===1?'Improve '+axes[0]+' consistency':'Improve strike-spot consistency',strikeGoal='±'+r1(x.axisLimit??x.limit)+' mm',observation=axisText.charAt(0).toUpperCase()+axisText.slice(1)+' consistency is '+x.axisEvidence+', above the '+strikeGoal+' limit.';return{kind,title,plain:'Your average strike is centred, but the contact point moves around from shot to shot.',evidence:observation,factor:relationship,observation,interpretation:'The average position is on target; the strike location just needs to repeat more closely.',hypothesis:linked.length?'Strike-location variation may be contributing to '+linkedText+'.':'No ball-flight cause is claimed from this sample.',objective:'Reduce '+axisText+' consistency to '+strikeGoal+' or less.',expectedOutcome:linked.length?'More repeatable contact should make '+linkedText+' easier to repeat.':'This is a next-level consistency target.',confidence,evidenceType:linked.length?'HYPOTHESIS':'INTERPRETATION',label}}
  const observation='Average strike is '+parts.join(' and ')+(drv?', outside the driver target zone':', '+r1(a.distance)+' mm from face centre')+'.';return{kind,title:drv?'Move into driver strike zone':'Center your strike',plain:'Your strike averages '+parts.join(' and ')+'. Off-centre contact can change launch, ball speed, spin and distance.',evidence:observation,factor:relationship,observation,interpretation:drv?'The average strike is outside the target area for a driver.':'The average strike is outside the target area for this club and player level.',hypothesis:linked.length?'Off-centre contact may be contributing to '+linkedText+'.':'No ball-flight cause is claimed from this sample.',objective:drv?'Move average strike into the driver target zone: centre to slightly high and toe-side.':'Bring average strike within '+lim+' mm of face centre.',expectedOutcome:linked.length?'A more centred strike should make '+linkedText+' easier to repeat.':'A more centred strike provides a stronger base for the next sample.',confidence,evidenceType:linked.length?'HYPOTHESIS':'INTERPRETATION',label}}
 if(x.key==='dyn_loft'&&x.goalPosition){const direction=x.goalDirection,unstable=x.consistency.status==='FAIL',title=(direction==='low'?'Increase':'Reduce')+' average dynamic loft'+(unstable?' and improve consistency':''),average=r1(x.averageValue),consistency=unstable?' Consistency is ±'+consistencyDeviation(x.consistency)+'° against a ±'+x.limit+'° limit.':'',observation='Dynamic loft averages '+average+'°. Your measured flight is too '+direction+' for your '+x.goalTarget+'-flight goal.'+consistency;return{kind,title,plain:'Your average dynamic loft is not supporting the flight height you selected.'+(unstable?' It also changes too much from shot to shot.':''),evidence:observation,factor:relationship,observation,interpretation:'The average is compared with your selected flight, not a universal dynamic-loft target.'+(unstable?' Repeatability also needs work.':''),hypothesis:'Dynamic loft may be contributing to the flight being too '+direction+'.',objective:(direction==='low'?'Raise':'Lower')+' the average dynamic loft'+(unstable?' and reduce variation to ±'+r1(x.limit)+'° or less':' while keeping it repeatable')+'.',expectedOutcome:'A better-matched average should help move launch and peak height toward your selected flight.',confidence:'medium',evidenceType:'HYPOTHESIS',label}}
 const pretty=x.meta.name.charAt(0).toUpperCase()+x.meta.name.slice(1),observation=pretty+' consistency is \u00b1'+v+x.meta.unit+', above the '+goal+' limit.';return{kind,title:x.meta.title,plain:pretty+' affects '+(x.key==='face_to_path'?'curve and landing direction':x.key==='face_angle'?'start direction':x.key==='path'?'curve and landing direction':x.key==='club_speed'?'ball speed and carry':'launch, spin, peak height and carry')+'.',evidence:observation,factor:relationship,observation,interpretation:'The measured variation exceeds the configured consistency limit.',hypothesis:linked.length?pretty+' variation may be contributing to '+linkedText+'.':'No ball-flight cause is claimed from this sample.',objective:'Reduce '+x.meta.name+' consistency to '+goal+' or less.',expectedOutcome:linked.length?'Reducing this variation should make '+linkedText+' easier to repeat.':'This is a next-level consistency target.',confidence,evidenceType:linked.length?'HYPOTHESIS':'INTERPRETATION',label}}
function diagnosticCandidates(outcomes=outcomePriorities()){
 const limits=THR[level]||THR.mid,problems=resultProblems(outcomes),candidates=[];
 for(const group of CALC){
  const club=group.club,shots=clubShots(club),issues=problems[club]||[];
  const deliveryIssues=issues.filter(key=>key==='Distance'||key==='Height');
  const lowPoints=vals(shots,'low_point');
  const profile=lowPointProfile(club,group.means.low_point,group.consistency.low_point);
  if(deliveryIssues.length&&profile&&(profile.positionProblem||profile.consistencyProblem)
    &&lowPoints.length>=4&&lowPoints.length>=shots.length/2){
   const resultSupport=group.diagnosticSpeed.status==='PASS'
    &&(issues.includes('Height')||group.consistency.ball_speed.status==='FAIL'
     ||group.outcomes.smash_factor?.status==='BELOW_TYPICAL');
   candidates.push({club,key:'low_point_delivery',meta:{name:'low point delivery',unit:' in'},
    limit:limits.lp,value:profile.variation,consistency:group.consistency.low_point,linked:deliveryIssues,complete:lowPoints.length/shots.length,count:lowPoints.length,profile,resultSupport});
  }
  const heightGoal=clubHeightAssessment(group);
  for(const [key,meta] of Object.entries(DELIVERY_FACTORS)){
   const linked=issues.filter(issue=>meta.outcomes.includes(issue));
   if(!linked.length||key==='club_speed'&&speedPrioritySensitive(club,limits.speed))continue;
   const consistency=group.consistency[key],{maxDeviation:value,tolerance:limit}=consistency;
   const candidate={club,key,meta,limit,value,linked,consistency};
   if(key==='centeredness_mm'){
    const average=strikeAverage(group);
    if(!average)continue;
    const h=group.consistency.impact_offset,v=group.consistency.impact_height;
    const axisLimit=h.tolerance;
    const axes=[['horizontal strike spot',h],['vertical strike spot',v]].filter(([,result])=>result.status==='FAIL');
    const contact=clubShotAnalysis(club)?.examples.contact;
    if(!contact&&!axes.length&&!average.position.outside)continue;
    Object.assign(candidate,{average,axisLimit,positionProblem:average.position.outside,
     strikeAxes:axes.map(([axis])=>axis),axisEvidence:axes.map(([,result])=>'±'+consistencyDeviation(result)+' mm').join(' and ')||'within the reference',
     shotEvidence:contact});
   }else{
    const goalPosition=key==='dyn_loft'&&!!heightGoal?.goalProblem&&!!heightGoal.direction&&group.means.dynamic_loft!=null;
    if(!goalPosition&&(key==='club_speed'?group.diagnosticSpeed:consistency).status!=='FAIL')continue;
    if(goalPosition)Object.assign(candidate,{goalPosition,goalDirection:heightGoal.direction,goalTarget:heightGoal.target,
     averageValue:group.means.dynamic_loft});
   }
   candidates.push(candidate);
  }
 }
 return candidates;
}
function quart(a,p){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,l=Math.floor(i),f=i-l;return s[l]+(s[Math.min(l+1,s.length-1)]-s[l])*f}
function outlierNotes(){const notes=[],keys=[['club speed','club_speed'],['dynamic loft','dyn_loft'],['carry','carry'],['peak height','apex']];keys.forEach(([name,key])=>{const v=vals(SHOTS,key);if(v.length<8)return;const q1=quart(v,.25),q3=quart(v,.75),iq=q3-q1,n=v.filter(x=>x<q1-1.5*iq||x>q3+1.5*iq).length;if(n)notes.push(n+' unusual '+name+' reading'+(n>1?'s were':' was')+' flagged and kept in the analysis.')});return notes}
function deterministicStrengths(){
 const strengths=[];
 for(const {club,rows} of BR){
  const shots=clubShots(club),finish=rows.find(row=>row.dim==='Landing')?.finish;
  if(finish&&finish.measured.length>=shots.length/2&&finish.inside.length/finish.measured.length>=.7){
   strengths.push(finish.inside.length+' of '+finish.measured.length+' shots finished inside the target zone.');
  }
  const carry=CALC.find(group=>group.club===club).consistency.carry;
  if(carry.status==='PASS')strengths.push(carry.inside+' of '+carry.count+' carries stayed within ±'+CONSISTENCY_RULES.carryFraction*100+'% of average.');
 }
 const limit=(THR[level]||THR.mid).speed;
 const speeds=CALC.map(group=>group.consistency.club_speed);
 if(speeds.length&&speeds.every(result=>result.status==='PASS'))strengths.push('Club speed consistency is within the '+limit+' mph limit.');
 return [...new Set(strengths)].slice(0,3);
}
const FACTOR_FIT={Height:{dyn_loft:140,low_point_delivery:110,centeredness_mm:80,spin_loft:60,aoa:50,club_speed:45},
 Distance:{low_point_delivery:150,centeredness_mm:100,club_speed:80,dyn_loft:50,spin_loft:45,aoa:40}};
function factorFocusDirection(factor){
 if(factor.key==='dyn_loft'&&factor.goalDirection)return factor.goalDirection==='low'?'Raise it.':'Lower it.';
 if(factor.key==='low_point_delivery'&&factor.profile?.positionProblem)return'Improve its position and repeatability.';
 return'Make it more consistent.';
}
function withFocus(priority,factor){
 if(!factor)return priority;
 return {...priority,focus:{key:factor.key,metric:factor.metric,metricZh:factor.impact?.nameZh,
  direction:factorFocusDirection(factor),resultPosition:factor.resultPosition===true,
  unstable:factor.consistency?.status==='FAIL'}};
}
function distancePriority(r){
 if(!badVerdict(r.dv))return null;
 const {inside,count,limit}=r.distance;
 return {key:'Distance',copyId:'summary.distance',score:100,title:priorityTitle(r,'distance'),
  detail:inside+' of '+count+' shots carried within ±'+r1(limit)+' yd of the average.',
  sentence:'Your carry distance varied across this session.',resultVerdict:r.dv};
}
function signedDegree(value){return(value>0?'+':'')+r1(value)+'\u00b0'}
function shapePriorityDetail(r){const parts=[r.topCount+' of '+r.count+' shots had '+r.topShape+'.'],measured=[];if(r.pathAverage!=null)measured.push('club path '+signedDegree(r.pathAverage));if(r.faceToPathAverage!=null)measured.push('face to path '+signedDegree(r.faceToPathAverage));if(r.startAverage!=null)measured.push('start direction '+signedDegree(r.startAverage));if(measured.length)parts.push('Averages: '+measured.join(', ')+'.');if(r.verdict==='both'&&r.variation!=null)parts.push('Face to path varies up to \u00b1'+r1(r.variation)+'\u00b0.');return parts.join(' ')}
function rowPriority(b,r){
 if(r.dim==='Landing'){
  if(!badVerdict(r.dirv))return distancePriority(r);
  return {key:'LandingDirection',copyId:r.twoSided?'summary.landingBoth':'summary.landingRepeated',
   copyVars:{direction:r.missSide},score:r.finish.poorFinish?112:92,title:priorityTitle(r,'direction'),
   detail:r.got+'.',sentence:r.twoSided?'Your shots missed on both sides of the target.':'Several shots missed '+r.missSide+' of the target.',
   resultVerdict:r.dirv,finish:r.finish,missShots:r.finish.material};
 }
 if(!badVerdict(r.verdict))return null;
 if(r.dim==='Curve'&&r.targetShape){
  const shapeMismatch=r.verdict==='pattern'||r.verdict==='both';
  if(!shapeMismatch&&b.rows.some(row=>row.dim==='Landing'&&badVerdict(row.dirv)))return null;
  const observation=rowHeadline(r),title=priorityTitle(r);
  return {key:'Curve',copyId:shapeMismatch?'summary.shapeGoal':'summary.curveUnsteady',
   copyVars:{target:curveName(r.targetShape)},score:shapeMismatch?120:90,title,
   detail:shapeMismatch?shapePriorityDetail(r):r.got+'.',
   sentence:shapeMismatch?'Your shots often missed the selected '+curveName(r.targetShape)+' shape.':observation+'.',
   resultVerdict:r.verdict,shapeMismatch,missShots:shapeMismatch?r.goalMisses:null};
 }
 if(r.dim==='Height'){
  const observation=rowHeadline(r),specific=!!r.heightAssessment.target;
  return {key:'Height',copyId:r.heightAssessment.goalProblem?'summary.heightMismatch':specific?'summary.heightMatched':'summary.heightUnsteady',
   copyVars:{target:r.heightAssessment.target,direction:r.heightAssessment.direction,unstable:r.heightAssessment.consistencyProblem},
   score:specific?115:95,title:priorityTitle(r),detail:r.got+'.',sentence:observation+'.',
   heightDirection:r.heightAssessment.direction||null,heightConsistencyProblem:r.verdict==='both'||r.verdict==='consistency'};
 }
 return null;
}
function outcomePriorities(){
 const outcomes=[];
 for(const {club,rows} of BR){
  const group={club,rows};
  const shapeMismatch=rows.some(row=>row.dim==='Curve'&&row.targetShape&&['pattern','both'].includes(row.verdict));
  for(const row of rows){
   const priority=rowPriority(group,row);
   if(!priority)continue;
   if(priority.key!=='LandingDirection'||!shapeMismatch)outcomes.push({...priority,club});
   if(priority.key==='LandingDirection'){
    const distance=distancePriority(row);
    if(distance)outcomes.push({...distance,club});
   }
  }
  const strike=clubShotAnalysis(club);
  const example=strike?.examples.contact;
  if(strike?.strike.priority&&example)outcomes.push({
   key:'StrikeQuality',club,score:94,title:cat(club)==='drv'?'Move toward the driver strike zone':'Make contact closer to the centre',
   detail:example.text,detailExample:example,copyId:'summary.contact',
   sentence:'Off-centre contact is a useful focus for more reliable carry.',
  });
 }
 return outcomes.sort((a,b)=>b.score-a.score||a.club.localeCompare(b.club)||a.key.localeCompare(b.key));
}
const SUMMARY_CONSISTENCY_METRICS={
 carry:'carry distance',apex:'flight height',offline:'landing offset',launch_dir:'start direction',ball_speed:'ball speed',
};
function reportSummary(priorities,clubName){
 const failed=Object.keys(SUMMARY_CONSISTENCY_METRICS).filter(key=>CALC.some(
  ({consistency})=>consistency[key].status==='FAIL'));
 const en=priorities.map(priority=>priority.sentence);
 const zh=priorities.map(priority=>reportCopy(priority.copyId,priority.copyVars));
 if(!en.length){
  const limited=dataGap().length>0;
  en.push(failed.length?'No practice priority stands out in this sample.':
   limited?'The available readings give a partial picture of this session.':
   'Your '+clubName+' shots show no clear performance problem from this sample.');
  zh.push(reportCopy(failed.length?'summary.consistencyOnly':limited?'summary.limited':'summary.clear'));
 }
 if(failed.length){
  en.push('Outside the consistency limits: '+failed.map(key=>SUMMARY_CONSISTENCY_METRICS[key]).join(', ')+'.');
  zh.push(reportCopy('summary.consistencyMetrics',{metrics:failed}));
 }
 return {en,zh};
}
function reportSummaryWithEvents(priorities,events,clubName){
 const {en,zh}=reportSummary(priorities,clubName);
 const event=events[0];
 const alreadyDescribed=event?.type==='short_carry'&&event.count===1
  &&priorities.some(priority=>priority.club===event.club&&priority.detailExample?.shot===event.shots[0]);
 if(event&&!alreadyDescribed){
  en.push(event.title+'.');
  zh.push(reportCopy('summary.event',event));
 }
 return {en:en.join(' '),zh:zh.join('')};
}
function eventPriorityKey(type){if(['low_flight','high_flight'].includes(type))return'Height';if(['right_curve','left_curve'].includes(type))return'Curve';if(['start_right','start_left'].includes(type))return'Direction';if(['right_finish','left_finish'].includes(type))return'LandingDirection';if(['short_carry','speed_loss'].includes(type))return'Distance';return null}
function factorMetric(x){return{low_point_delivery:'Low point',centeredness_mm:'Strike spot',dyn_loft:'Dynamic loft',spin_loft:'Spin loft',aoa:'Attack angle',club_speed:'Club speed',face_to_path:'Face to path',face_angle:'Face angle',path:'Club path'}[x.key]||x.meta.name}
function coverageNotes(){const notes=[],n=SHOTS.length,impact=SHOTS.filter(s=>num(s.impact_offset)!=null||num(s.impact_height)!=null).length;if(impact>0&&impact<n)notes.push('Impact location data was available on '+impact+' of '+n+' shots, so strike findings are an early clue.');return notes}
function reportConfidence(events){const pattern=SHOTS.length<8||dataGap().length?'Early clue':events.some(event=>event.drivesPattern)?'Mixed signal':'Clear signal';if(!events.length)return{pattern};const result=events.every(event=>event.resultConfidence==='Clear')?'Clear':'Mixed',causes=events.map(event=>event.causeConfidence),eventCause=causes.includes('Unclear')&&!causes.includes('Possible')?'Unclear':causes.includes('Possible')?'Possible':'Clear';return{pattern,eventResult:result,eventCause}}
function speedPrioritySensitive(club,limit){
 // A small remaining deviation may still be measurable without driving the practice plan.
 return readingFlags.some(flag=>flag.club===club&&flag.trustedVariation!=null
  &&flag.trustedVariation<=1.5*limit&&flag.rawVariation>=2*Math.max(limit,flag.trustedVariation));
}
function matchedLaunchPair(shots){
 const paired=shots.filter(shot=>num(shot.apex)>0&&num(shot.ball_speed)>0&&num(shot.launch)!=null)
  .sort((a,b)=>a.ball_speed-b.ball_speed);
 if(paired.length<5)return null;
 let best=null;
 for(let i=0;i<paired.length;i++){
  for(let j=i+1;j<paired.length;j++){
   const first=paired[i],second=paired[j],speedGap=r1(second.ball_speed-first.ball_speed);
   if(speedGap>2)break;
   const [high,low]=first.apex>=second.apex?[first,second]:[second,first];
   const heightGap=high.apex-low.apex;
   if(heightGap<12||high.launch-low.launch<2)continue;
   const impact=heightImpactClues({high,low});
   if(!impact)continue;
   const hasLoft=Number(num(high.dyn_loft)!=null&&num(low.dyn_loft)!=null);
   // Prefer an example that can also show what happened at impact.
   if(!best||hasLoft>best.hasLoft||(hasLoft===best.hasLoft&&
     (speedGap<best.speedGap||(speedGap===best.speedGap&&heightGap>best.heightGap)))){
    best={high,low,speedGap,heightGap,hasLoft,count:paired.length,impact};
   }
  }
 }
 return best;
}
function heightImpactClues({high,low}){
 const loft=num(high.dyn_loft)!=null&&num(low.dyn_loft)!=null&&high.dyn_loft-low.dyn_loft>=2;
 const strike=num(high.impact_height)!=null&&num(low.impact_height)!=null&&Math.abs(high.impact_height-low.impact_height)>=4;
 if(!loft&&!strike)return null;
 return {loft,strike,
  name:loft&&strike?'Dynamic loft and strike height':loft?'Dynamic loft':'Strike height',
  nameZh:loft&&strike?'動態仰角和擊球點高低':loft?'動態仰角':'擊球點高低'};
}
function launchComparisonCopy({high,low},impact){
 const observation='At almost the same ball speed, shot '+high.shot_no+' launched at '+high.launch+'° and peaked at '+high.apex+' ft. Shot '+low.shot_no+' launched at '+low.launch+'° and peaked at '+low.apex+' ft.';
 const observationZh='在球速相近的情況下，第 '+high.shot_no+' 球以 '+high.launch+'° 起飛，最高 '+high.apex+' 呎。第 '+low.shot_no+' 球以 '+low.launch+'° 起飛，最高 '+low.apex+' 呎。';
 const changes=[],changesZh=[];
 if(impact.loft){
  changes.push('dynamic loft ('+high.dyn_loft+'° vs '+low.dyn_loft+'°)');
  changesZh.push('動態仰角（'+high.dyn_loft+'° 對 '+low.dyn_loft+'°）');
 }
 if(impact.strike){
  const difference=r1(high.impact_height-low.impact_height);
  changes.push('strike height ('+Math.abs(difference)+' mm '+(difference>0?'higher':'lower')+' on the face)');
  changesZh.push('擊球位置（在桿面上'+(difference>0?'高':'低')+' '+Math.abs(difference)+' mm）');
 }
 return {
  observation,observationZh,
  hypothesis:'The higher shot differed in '+changes.join(' and ')+'. '+(impact.loft&&impact.strike
   ?'Both could affect launch. This comparison can’t separate their effects.'
   :'This may have contributed to the change in launch.'),
  hypothesisZh:'飛得較高的那一球，'+changesZh.join('和')+'都有差異。'+(impact.loft&&impact.strike
   ?'兩者都可能影響起飛角度，光看這兩球還分不出各自的影響。'
   :'這可能是起飛角度改變的原因之一。'),
 };
}
function readingFlagHtml(flag){
 const {shot,value,rawVariation,trustedVariation}=flag;
 const en='Shot '+shot+': club speed ('+value+' mph) is questionable. Ball speed was typical and key club readings were missing. This speed still counts toward consistency. Club speed and smash factor were set aside for diagnosis.';
 const zh='第 '+shot+' 球的桿頭速度（'+value+' mph）讀數可疑。球速接近平常，部分關鍵桿頭數據也未讀到。這筆桿速仍計入穩定度。診斷時暫不使用這球的桿速和擊球效率。';
 const comparison=trustedVariation!=null;
 return reportCopyHtml(
  en+(comparison?' Club speed variation: ±'+r1(rawVariation)+' mph with all readings, ±'+r1(trustedVariation)+' mph for diagnosis.':''),
  zh+(comparison?' 納入所有讀數時，桿速變動為 ±'+r1(rawVariation)+' mph，暫不採用可疑讀數後為 ±'+r1(trustedVariation)+' mph。':''),
 );
}
function isDirectionPriority(priority){return ['Direction','Curve','LandingDirection'].includes(priority.key)}
function flightDirectionEvidence(priority,shots){
 const landing=priority.key==='LandingDirection';
 const profile=priority.finish||landingProfile(shots);
 const misses=priority.missShots||(landing?profile.material:shots.filter(shot=>Math.abs(num(shot.spin_axis)||0)>=3));
 const reference=profile.inside;
 const startReadings=vals(reference,'launch_dir');
 const normalStart=startReadings.length>=3?quart(startReadings,.5):0;
 const repeated=group=>{
  if(group.length>=2&&group.length>=Math.ceil(.6*misses.length))return true;
  if(!landing||!profile.twoSided)return false;
  return [-1,1].some(side=>{
   const count=group.filter(shot=>Math.sign(shot.offline)===side).length;
   const total=misses.filter(shot=>Math.sign(shot.offline)===side).length;
   return count>=2&&count>=Math.ceil(.6*total);
  });
 };
 const startEvidence=[],curveEvidence=[],flightReadings=[];
 for(const shot of misses){
  const start=num(shot.launch_dir),axis=num(shot.spin_axis),face=num(shot.face_angle),f2p=num(shot.f2p),tilt=num(shot.d_plane_tilt);
  const side=landing?Math.sign(shot.offline):Math.sign(axis||start||0);
  // Where the initial line would reach at the measured carry, before any curve.
  const launchOff=start!=null&&Math.abs(start)<45&&num(shot.carry)>0?shot.carry*Math.tan(start*Math.PI/180):null;
  const startMatters=landing?launchOff!=null&&side*launchOff>=.45*Math.abs(shot.offline):true;
  const curveMatters=landing?launchOff==null||side*(shot.offline-launchOff)>=Math.max(1,.25*Math.abs(shot.offline)):true;
  if(landing&&launchOff!=null){
   flightReadings.push({side,startMatters,curveMatters,axis});
  }
  if(startMatters&&start!=null&&side*start>=1.5&&side*(start-normalStart)>=1.25&&face!=null&&side*face>=1)startEvidence.push(shot);
  const axisMinimum=priority.shapeMismatch?1:3;
  const tiltSupportsDirection=tilt==null||Math.sign(tilt)===side;
  if(curveMatters&&axis!=null&&side*axis>=axisMinimum&&f2p!=null&&side*f2p>=1&&tiltSupportsDirection)curveEvidence.push(shot);
 }
 const startSupported=repeated(startEvidence),curveSupported=repeated(curveEvidence);
 const measuredStartFace=vals(startEvidence,'face_angle');
 const group=startSupported&&(!curveSupported||startEvidence.length>curveEvidence.length)?startEvidence:curveSupported?curveEvidence:[];
 const shifts=(key,minimum)=>{
  const baseline=vals(reference,key),values=vals(group,key);
  if(baseline.length<3||values.length<2)return null;
  const centre=quart(baseline,.5),change=quart(values,.5)-centre;
  if(Math.abs(change)<minimum||values.filter(value=>Math.sign(change)*(value-centre)>=minimum).length<Math.ceil(values.length*.7))return null;
  return r1(change);
 };
 const geometry=[
  ['Swing direction','揮桿方向','swing_dir',1.5,'°'],
  ['Swing plane','揮桿平面','swing_plane',2,'°'],
  ['Attack angle','入射角','aoa',1,'°'],
  ['Low point','揮桿最低點','low_point',1,' in'],
 ].flatMap(([en,zh,key,minimum,unit])=>{
  const change=shifts(key,minimum);
  return change==null?[]:[{en,zh,change,unit}];
 });
 const tiltPairs=misses.filter(shot=>num(shot.d_plane_tilt)!=null&&Math.abs(num(shot.spin_axis)||0)>=1);
 const tiltAgreement=tiltPairs.filter(shot=>Math.sign(shot.d_plane_tilt)===Math.sign(shot.spin_axis)
  &&Math.abs(shot.d_plane_tilt-shot.spin_axis)<=5).length;
 const curvePairs=misses.filter(shot=>Math.abs(num(shot.spin_axis)||0)>=(priority.shapeMismatch?1:3)&&num(shot.f2p)!=null);
 const curveAgreement=curvePairs.filter(shot=>Math.sign(shot.f2p)===Math.sign(shot.spin_axis)).length;
 // Comparable delivery and a substantially different strike and spin axis offer a contact clue.
 const availableReferences=new Set(reference);
 const contactExamples=[];
 for(const shot of misses){
  const fields=['face_angle','path','impact_offset','spin_axis'];
  if(fields.some(key=>num(shot[key])==null))continue;
  const match=[...availableReferences].find(peer=>fields.every(key=>num(peer[key])!=null)
   &&Math.abs(shot.face_angle-peer.face_angle)<=1&&Math.abs(shot.path-peer.path)<=1
   &&Math.abs(shot.impact_offset-peer.impact_offset)>=6&&Math.abs(shot.spin_axis-peer.spin_axis)>=5);
  if(match){availableReferences.delete(match);contactExamples.push(shot)}
 }
 const contactConflicts=shots.filter(shot=>num(shot.impact_offset)!=null
  &&!axisPosition(shot.impact_offset,strikeZone(priority.club).x).inside
  &&Math.abs(num(shot.spin_axis)||0)>=3&&Math.abs(num(shot.f2p)||0)>=1
  &&Math.sign(shot.spin_axis)!==Math.sign(shot.f2p));
 const hasConflictingMiss=contactConflicts.some(shot=>misses.includes(shot));
 const dominant=landing&&profile.side&&!profile.twoSided?profile.side:0;
 const focusFlights=flightReadings.filter(reading=>!dominant||reading.side===dominant);
 const dominantCurveCount=focusFlights.filter(reading=>reading.axis!=null&&reading.side*reading.axis>=3&&reading.curveMatters).length;
 const dominantStartCount=focusFlights.filter(reading=>reading.startMatters).length;
 return {
  startFaceAdjustment:startSupported&&(!shape||mode!=='specific'||shape==='Straight')&&!priority.shapeMismatch,
  faceAverage:measuredStartFace.length?r1(avg(measuredStartFace)):null,
  startCount:startEvidence.length,curveCount:curveEvidence.length,missCount:misses.length,geometry,
  tiltPairsCount:tiltPairs.length,tiltAgreement,curveAgreement,curvePairCount:curvePairs.length,
  startSupported,curveSupported,contactSupported:contactExamples.length>=2,
  contactPairs:contactExamples.length,contactExamples:contactExamples.map(shot=>shot.shot_no),
  contactConflicts:hasConflictingMiss?contactConflicts.map(shot=>shot.shot_no):[],
  startShots:startEvidence.map(shot=>shot.shot_no),curveShots:curveEvidence.map(shot=>shot.shot_no),
  finishSide:dominant,flightCount:focusFlights.length,dominantCurveCount,dominantStartCount,
 };
}
function directionEvidenceHtml(evidence){
 if(!evidence)return '';
 const notes=[];
 if(evidence.geometry.length){
  const en=evidence.geometry.map(item=>item.en.toLowerCase()+' ('+Math.abs(item.change)+item.unit+')');
  const zh=evidence.geometry.map(item=>item.zh+'（'+Math.abs(item.change)+(item.unit===' in'?' 吋':item.unit)+'）');
  notes.push(reportCopyHtml('These readings also shifted repeatedly: '+en.join(', ')+'. They may help explain the change in delivery.',
   '這些讀數也反覆出現變化：'+zh.join('、')+'，可能有助於解釋擊球時桿頭的變化。'));
 }
 if(evidence.tiltPairsCount){
  const {tiltAgreement:agree,tiltPairsCount:total}=evidence;
  notes.push(reportCopyHtml(
   'D-plane tilt was close to measured spin axis on '+agree+' of '+total+' shots with both readings.'+
    (agree/total<.7?' Recheck strike location and compare the two readings on the same shots before relying on the predicted curve amount.':''),
   '在有這兩項讀數的 '+total+' 球中，'+agree+' 球的 D-plane 傾角與實測旋轉軸接近。'+
    (agree/total<.7?' 可複核同一球的擊球點與兩項讀數，再判斷彎曲幅度。':''),
  ));
 }
 if(evidence.contactConflicts.length){
  const shots=evidence.contactConflicts.join(', ');
  notes.push(reportCopyHtml(
   'Face to path and spin axis pointed in opposite directions on '+(evidence.contactConflicts.length===1?'shot ':'shots ')+shots+'. The strike readings were also outside the usual area. Contact is worth checking.',
   '第 '+shots+' 球的桿面與路徑關係和實測旋轉軸方向相反，擊球點也偏離參考區。可以複核這幾球的接觸位置。',
  ));
 }
 return notes.map(note=>'<p class="factor-example">'+note+'</p>').join('');
}
function directionFactors(priority,evidence){
 const {startSupported,curveSupported,startCount,curveCount,missCount,faceAverage}=evidence;
 const onGoal=priority.key==='Curve';
 const factors=[];
 if(startSupported){
  const face=signedDegree(faceAverage*(hand==='left'?-1:1));
  factors.push({
   key:'face_angle',metric:'Face angle',support:startCount,
   observation:'The face pointed along the off-line start on '+startCount+' of '+missCount+' shots under review (average '+face+').',
   observationZh:'在這 '+missCount+' 球中，有 '+startCount+' 球的桿面朝向與偏離的起飛方向一致，平均為 '+face+'。',
   hypothesis:'The face readings support working on a more repeatable start line.',
   hypothesisZh:'這些桿面讀數支持先把起飛方向練得更穩定。',
  });
 }
 if(curveSupported){
  const observation='Face to path agreed with the measured curve on '+curveCount+' of '+missCount+(onGoal?' shots under review.':' clear misses.');
  factors.push({
   key:'face_to_path',metric:'Face to path',support:curveCount,observation,
   observationZh:'在這 '+missCount+' 球中，有 '+curveCount+' 球的桿面與路徑關係和實測彎曲方向一致。',
   hypothesis:onGoal?'This relationship helps explain how those shots curved.':'The same relationship showed up on repeated misses. Work on making it more repeatable.',
   hypothesisZh:onGoal?'這項關係有助於解釋這幾球的彎曲。':'多顆失誤球都出現這個特徵，可以練習讓桿面與路徑的關係更穩定。',
  });
 }
 factors.sort((a,b)=>b.support-a.support||(onGoal?Number(b.key==='face_to_path')-Number(a.key==='face_to_path'):0));
 if(evidence.contactSupported){
  factors.push({
   key:'centeredness_mm',metric:'Strike spot',
   observation:'On '+evidence.contactPairs+' pairs of shots with similar face angles and paths, both strike location and spin axis differed.',
   observationZh:'有 '+evidence.contactPairs+' 組對照的桿面與路徑相近，但擊球位置和旋轉軸都有差異。',
   hypothesis:'Strike location may be contributing to the direction differences.',
   hypothesisZh:'擊球位置可能也影響了球的方向。',
  });
 }
 const mixedTilt=evidence.tiltPairsCount>0&&evidence.tiltAgreement/evidence.tiltPairsCount<.7;
 return factors.map(factor=>({...factor,confidence:factor.support>=3&&!(factor.key==='face_to_path'&&mixedTilt)?'medium':'low'}));
}
const DELIVERY_CHANGE={dyn_loft:1.5,spin_loft:2.5,aoa:1.5,club_speed:2,centeredness_mm:6,low_point_delivery:1};
function deliveryValue(shot,key){
 return key==='low_point_delivery'?num(shot.low_point):factorValue(shot,key);
}
function pairedDeliveryEvidence(candidate,priority,shots){
 const height=priority.key==='Height',key=candidate.key;
 const field=height?'apex':'carry',values=vals(shots,field);
 if(values.length<5||!DELIVERY_CHANGE[key])return [];
 const bottom=quart(values,.33),top=quart(values,.67);
 const paired=shots.filter(shot=>num(shot[field])!=null&&deliveryValue(shot,key)!=null);
 if(paired.length<4||paired.length<shots.length/2)return [];
 const speedField=height?'ball_speed':'club_speed';
 const lows=paired.filter(shot=>shot[field]<=bottom).sort((a,b)=>a[field]-b[field]||a.shot_no-b.shot_no);
 const peers=new Set(paired.filter(shot=>shot[field]>=top).sort((a,b)=>a.shot_no-b.shot_no));
 const pairs=[];
 for(const low of lows){
  const compatible=[...peers].filter(high=>{
   const gap=high[field]-low[field];
   if(gap<(height?12:5))return false;
   const a=num(low[speedField]),b=num(high[speedField]);
   if(key!=='club_speed'&&(a==null||b==null||Math.abs(a-b)>2.5))return false;
   const lowValue=deliveryValue(low,key),highValue=deliveryValue(high,key),change=highValue-lowValue;
   if(Math.abs(change)<DELIVERY_CHANGE[key])return false;
   if(key==='club_speed')return change>=2&&num(high.ball_speed)!=null&&num(low.ball_speed)!=null&&high.ball_speed-low.ball_speed>=2;
   if(key==='dyn_loft')return change>0&&num(high.launch)!=null&&num(low.launch)!=null&&high.launch-low.launch>=1.5;
   if(key==='spin_loft')return change>0&&num(high.spin)!=null&&num(low.spin)!=null&&high.spin-low.spin>=400;
   if(key==='centeredness_mm')return ['impact_offset','impact_height'].every(field=>num(high[field])!=null&&num(low[field])!=null)&&change<0&&(height
    ?num(high.impact_height)!=null&&num(low.impact_height)!=null&&high.impact_height-low.impact_height>=4
    :num(high.smash)!=null&&num(low.smash)!=null&&high.smash-low.smash>=.03);
   if(key==='low_point_delivery'){
    const range=candidate.profile.reference;
    return !axisPosition(lowValue,range).inside&&(axisPosition(highValue,range).inside
     ||num(low.smash)!=null&&num(high.smash)!=null&&high.smash-low.smash>=.03);
   }
   return Math.abs(change)>=1.5&&num(high.launch)!=null&&num(low.launch)!=null&&high.launch-low.launch>=1.5;
  });
  const high=compatible.sort((a,b)=>Math.abs(a[speedField]-low[speedField])-Math.abs(b[speedField]-low[speedField])||a.shot_no-b.shot_no)[0];
  if(high){peers.delete(high);pairs.push([low.shot_no,high.shot_no])}
 }
 return pairs;
}
function renderFactor(candidate,kind){
 return {...candidateText(candidate,kind),key:candidate.key,metric:factorMetric(candidate),
  value:candidate.value,limit:candidate.limit,consistency:candidate.consistency,impact:candidate.impact,profile:candidate.profile,goalDirection:candidate.goalDirection,
  shotExample:candidate.shotEvidence,keyExample:candidate.shotEvidence?.text||''};
}
function deliveryFactors(priority,shots,candidates,kind){
 const eligible=candidates.filter(candidate=>candidate.club===priority.club&&candidate.linked.includes(priority.key));
 const fit=FACTOR_FIT[priority.key]||{};
 const supported=eligible.flatMap(candidate=>{
  if(priority.key==='StrikeQuality'&&candidate.key==='centeredness_mm'){
   const factor=renderFactor(candidate,kind);
   const example=priority.detailExample;
   return [{...factor,confidence:'medium',rank:200,shotExample:example,keyExample:example.text,
    hypothesis:'Off-centre contact and lower efficiency showed up together at a usual club speed.',
    hypothesisZh:'在桿速接近平常的情況下，偏離中心的擊球點和擊球效率下降同時出現。'}];
  }
  const pairs=pairedDeliveryEvidence(candidate,priority,shots);
  if(pairs.length<2){
   if(candidate.key!=='low_point_delivery'||!candidate.profile.positionProblem
    ||priority.key!=='Distance'||!candidate.resultSupport||candidate.complete<.7)return [];
   const readings=vals(shots,'low_point');
   const outside=readings.filter(value=>!axisPosition(value,candidate.profile.reference).inside).length;
   if(outside/readings.length<.7)return [];
   return [{...renderFactor(candidate,kind),confidence:'low',rank:60,
    hypothesis:'Low point was repeatedly outside the club reference. More comparable strikes would help show how much it affected carry.',
    hypothesisZh:'最低點多次超出這支球桿的參考區。還需要更多可對照的擊球，才能判斷影響了多少飛行距離。'}];
  }
  const factor=renderFactor(candidate,kind);
  const comparison='On '+pairs.length+' comparisons, this reading changed alongside '+resultLabel(priority.key)+'.';
  const comparisonZh='有 '+pairs.length+' 組球的'+(priority.key==='Height'?'彈道高度':'飛行距離')+'不同，這項讀數也一起改變。';
  return [{...factor,pairs,confidence:'medium',rank:(fit[candidate.key]||0)+Math.min(pairs.length,5)*8,
   comparison,comparisonZh}];
 });
 if(priority.key==='Height'&&!supported.length&&!priority.heightDirection){
  const pair=matchedLaunchPair(shots);
  if(pair)supported.push({...launchComparisonCopy(pair,pair.impact),key:'height_impact',metric:pair.impact.name,
   impact:pair.impact,confidence:'low',rank:0});
 }
 return supported.sort((a,b)=>b.rank-a.rank||a.key.localeCompare(b.key));
}
function checkStrikePattern(shots,club){
 const offsets=vals(shots,'impact_offset');
 if(offsets.length<4||offsets.length<shots.length/2)return null;
 const [low,high]=strikeZone(club).x;
 const median=quart(offsets,.5),side=median<low?-1:median>high?1:0;
 if(!side)return null;
 const outside=offsets.filter(value=>side<0?value<low:value>high).length;
 if(outside<3||outside/offsets.length<.5)return null;
 const edge=side<0?'heel':'toe',edgeZh=side<0?'跟端':'趾端';
 return {en:outside+' of '+offsets.length+' strikes with a horizontal reading were too far toward the '+edge+
  '. Comparing those with more centred strikes can help isolate the effect of contact.',
  zh:'有左右擊球點讀數的 '+offsets.length+' 球中，有 '+outside+' 球過度偏向'+edgeZh+'。可和偏移較少的球對照，判斷擊球位置的影響。'};
}
function directionCoaching(item,shots){
 const {priority,factors,directionEvidence:e}=item,result=[];
 const key=factors[0]?.key,settleCurve=e.dominantCurveCount>=2&&e.dominantCurveCount>e.dominantStartCount;
 if(settleCurve){
  const side=e.finishSide?priority.copyVars.direction:null;
  result.push({
   en:e.dominantCurveCount+' of '+e.flightCount+' clear '+(side?side+' ':'')+'misses with start readings curved farther off line after launch.',
   zh:'有起飛方向讀數的 '+e.flightCount+' 顆明顯'+(side?(side==='right'?'右':'左')+'偏':'失誤')+'球中，有 '+e.dominantCurveCount+' 球在起飛後越彎越偏。彎曲幅度是這幾球的重要線索。',
  });
 }
 const strike=checkStrikePattern(shots,priority.club);
 const mixedTilt=e.tiltPairsCount>0&&e.tiltAgreement/e.tiltPairsCount<.7;
 if(strike&&(mixedTilt||!key||e.contactConflicts.length))result.push(strike);
 if(priority.shapeMismatch)return {
  practice:{en:'Set a start marker for your chosen shape. Hit six balls and count how many start through that window, curve as intended and finish in the target zone.',
   zh:'為你選的球形設定起飛標記。打六球，記下有多少球從那個窗口起飛、按預期彎曲，並回到目標區。'},
  reasons:result.length||factors.length?result:[{en:'The measured start and curve often fell outside your selected shape. Capture face angle and club path on the same shots to find the adjustment.',
   zh:'實測起飛方向與彎曲多次偏離你選的球形。同步記錄每球的桿面角與桿頭路徑，再找需要微調的地方。'}],
 };
 if(key==='face_to_path'||!key&&settleCurve)return {
  practice:{en:'Mark impact with face spray for six shots. Keep the same start window and compare face to path and strike location on the shots that curve farther.',
   zh:'用桿面噴劑記錄六球，瞄同一個起飛窗口。比較彎幅較大和回到目標區的球，看看桿面與路徑的差異，以及擊球點是否也偏了。'},
  reasons:result,
 };
 if(key==='face_angle')return {
  practice:{en:'Set a start marker based on your on-target shots. Hit six balls through that same window and record the start direction and face angle each time.',
   zh:'用進區球的起飛方向設一個標記。打六球，瞄同一個起飛窗口，逐球記錄起飛方向與桿面角。'},
  reasons:result,
 };
 const practice=key==='centeredness_mm'||strike||e.contactConflicts.length
  ?{en:'Mark your strike with face spray for six shots. At similar start directions, compare the curve from centred and off-centre strikes.',
    zh:'用桿面噴劑記錄六球。挑起飛方向相近的球，比較擊在中心與偏心時的彎幅。'}
  :{en:'Hit six shots at one target. Note where each ball starts and whether it curves farther off line, then compare those two patterns separately.',
    zh:'對同一目標打六球。每球記下往哪裡起飛、有沒有越彎越偏，再分開比較這兩種情況。'};
 return {practice,
  reasons:result.length||factors.length?result:[{en:priority.detail+' Recording start and curve together will show which change to practice first.',
   zh:'落點讀數顯示多球偏離目標。現有量測還不足以確定應該調整哪個桿頭因素。'}]};
}
function carryImpactComparison(short,typical){
 const available=new Set(typical.filter(shot=>num(shot.club_speed)>0&&num(shot.ball_speed)>0));
 const pairs=[];
 for(const shot of short.filter(shot=>num(shot.club_speed)>0&&num(shot.ball_speed)>0)){
  const peers=[...available].filter(peer=>Math.abs(peer.club_speed-shot.club_speed)<=2.5);
  const peer=peers.sort((a,b)=>Math.abs(a.club_speed-shot.club_speed)-Math.abs(b.club_speed-shot.club_speed)||a.shot_no-b.shot_no)[0];
  if(peer){available.delete(peer);pairs.push([shot,peer]);}
 }
 const efficiency=shot=>num(shot.smash)??shot.ball_speed/shot.club_speed;
 const loss=pairs.filter(([shot,peer])=>peer.ball_speed-shot.ball_speed>=2&&efficiency(peer)-efficiency(shot)>=.02);
 if(loss.length>=2&&loss.length>=pairs.length/2)return {
  kind:'contact',en:'In '+loss.length+' of '+pairs.length+' comparisons, the short shot lost at least 2 mph of ball speed and had lower impact efficiency at similar club speed. Check strike location first.',
  zh:'桿速相近的 '+pairs.length+' 組對照中，有 '+loss.length+' 組的短球球速低了至少 2 mph，觸球效率也下降。先查擊球點。',
 };
 const similarBall=pairs.filter(([shot,peer])=>Math.abs(shot.ball_speed-peer.ball_speed)<=2.5);
 const launchDrop=similarBall.filter(([shot,peer])=>num(shot.launch)!=null&&num(peer.launch)!=null&&peer.launch-shot.launch>=1.5);
 if(launchDrop.length>=2&&launchDrop.length>=similarBall.length/2)return {
  kind:'launch',en:'At similar ball speed, '+launchDrop.length+' of '+similarBall.length+' shorter shots launched at least 1.5° lower than their comparison shot. Compare strike height and dynamic loft.',
  zh:'球速相近的 '+similarBall.length+' 組對照中，有 '+launchDrop.length+' 組的短球起飛角至少低 1.5°。接著檢查擊球點高低和動態仰角。',
 };
 const spinPairs=similarBall.filter(([shot,peer])=>num(shot.spin)>0&&num(peer.spin)>0);
 const spinChanges=spinPairs.map(([shot,peer])=>shot.spin-peer.spin);
 const higher=spinChanges.filter(change=>change>=500).length,lower=spinChanges.filter(change=>change<=-500).length;
 const count=Math.max(higher,lower);
 if(count>=2&&count>spinPairs.length/2)return {
  kind:'spin',en:'At similar ball speed, '+count+' of '+spinPairs.length+' shorter shots spun at least 500 rpm '+(higher>lower?'more':'less')+' than their comparison shot. Check strike height and spin loft on those shots.',
  zh:'球速相近的 '+spinPairs.length+' 組對照中，有 '+count+' 組的短球轉速至少'+(higher>lower?'高':'低')+' 500 rpm。複核這幾球的擊球點高低與 Spin Loft。',
 };
 return null;
}
const DELIVERY_PRACTICE={
 low_point_delivery:{en:'Hit six balls with one swing effort. Compare low point and strike location on shots that miss your window with the ones inside it.',
  zh:'用同一揮桿力道打六球。把沒有進入窗口的球和成功的球對照，記下最低點和擊球位置。'},
 centeredness_mm:{en:'Mark six strikes with face spray. Compare centred and off-centre hits at similar club speed, and check which strikes reach your window.',
  zh:'用桿面噴劑標記六球。挑桿速相近的球，比較擊在中心和偏心時的表現，看看哪些球進入目標窗口。'},
 club_speed:{en:'Hit six balls with your usual tempo and log club speed on every shot. Check how tight the flight gets when the speed stays consistent.',
  zh:'以平常節奏打六球，逐球記錄桿速。比較桿速穩定的球，看球路結果是否也更集中。'},
 dyn_loft:{en:'Hit six balls at similar ball speed. Mark strike height and record dynamic loft and launch angle, then compare the shots inside and outside your window.',
  zh:'以相近球速打六球，標記擊球點高低，並記錄動態仰角和起飛角。把落在目標窗口內外的球對照。'},
 aoa:{en:'Hit six balls at similar speed. Record attack angle, strike height and launch, then compare the balls inside and outside your window.',
  zh:'以相近速度打六球，記錄入射角、擊球點高低和起飛角。把落在目標窗口內外的球對照。'},
 spin_loft:{en:'Hit six balls at similar ball speed. Record spin loft and measured spin, then compare shots inside and outside your window.',
  zh:'以相近球速打六球，記錄 Spin Loft 和實測轉速。把落在目標窗口內外的球對照。'},
};
function carryCoaching(item,shots){
 const carries=carryPriorityProfile(shots),{mean,limit}=carries;
 const short=shots.filter(shot=>num(shot.carry)>0&&shot.carry<mean-limit);
 const typical=shots.filter(shot=>num(shot.carry)>0&&Math.abs(shot.carry-mean)<=limit);
 const shortSpeeds=vals(short,'club_speed'),typicalSpeeds=vals(typical,'club_speed');
 const comparableSpeed=shortSpeeds.length>=2&&typicalSpeeds.length>=2&&quart(shortSpeeds,.5)>=quart(typicalSpeeds,.5)-2;
 const result=[],key=item.factors[0]?.key;
 const comparison=short.length>=2?carryImpactComparison(short,typical):null;
 if(short.length){
  const range=group=>{
   const values=vals(group,'carry').map(r1),low=Math.min(...values),high=Math.max(...values);
   return low===high?String(low):low+'–'+high;
  };
  const speedText=comparableSpeed?' Median club speed was '+r1(quart(shortSpeeds,.5))+' mph on the short shots and '+r1(quart(typicalSpeeds,.5))+' mph on the in-range shots.':'';
  const speedZh=comparableSpeed?' 短球的桿速中位數為 '+r1(quart(shortSpeeds,.5))+' mph，落在距離窗口內的球為 '+r1(quart(typicalSpeeds,.5))+' mph。':'';
  result.push({en:short.length+' shots carried '+range(short)+' yd, below the '+r1(mean-limit)+' yd lower edge of your '+r1(mean)+' yd carry window.'+speedText,
   zh:'有 '+short.length+' 球飛了 '+range(short)+' 碼，低於平均 '+r1(mean)+' 碼所對應的 '+r1(mean-limit)+' 碼下限。'+speedZh});
 }else{
  result.push({en:item.priority.detail,zh:carries.count+' 球中有 '+carries.inside+' 球落在平均飛行距離 ±'+r1(limit)+' 碼內。'});
 }
 if(comparison)result.push(comparison);
 if(!key&&!comparison&&short.length){
  const strike=checkStrikePattern(shots,item.priority.club);
  if(strike)result.push(strike);
  result.push(comparableSpeed
   ?{en:'Compare ball speed first on shots with similar club speed. Lower ball speed points to a loss at impact. If ball speed holds, compare launch and spin to see why the same speed carried different distances.',
    zh:'先比較桿速相近的球：球速若較低，就查觸球時的效率和擊球點；球速接近時，再用起飛角與轉速找飛行距離的差異。'}
   :{en:'Pair shorter and in-range shots at similar club speed. Ball speed and strike location can identify efficiency loss; launch and spin can explain the remaining carry difference.',
    zh:'先配對桿速相近的短球和進入距離窗口的球。球速和擊球點可以幫你查效率，起飛角和轉速可以補充距離差異的線索。'});
 }
 const practice=DELIVERY_PRACTICE[key]||(comparison?.kind==='launch'?DELIVERY_PRACTICE.dyn_loft
  :comparison?.kind==='spin'?DELIVERY_PRACTICE.spin_loft
  :{en:'Hit six balls at your normal speed and mark each strike. Log ball speed, launch and carry, then compare shots outside your carry window with the ones inside it.',
    zh:'用平常桿速打六球並標記擊球點。記下球速、起飛角與 carry，把飛進距離窗口的球和飛出窗口的球對照。'});
 return {practice,reasons:result};
}
function coachingFor(item,shots){
 if(item.directionEvidence)return directionCoaching(item,shots);
 if(item.priority.key==='Distance')return carryCoaching(item,shots);
 if(item.priority.key==='StrikeQuality')return {
  practice:{en:'Mark six strikes with face spray. Work toward the strike area for this club and compare carry on centred and off-centre hits at similar club speed.',
   zh:'用桿面噴劑標記六球。練習把擊球點移近這支球桿的參考區，再比較桿速相近時，擊中參考區和偏心的球各飛多遠。'},
  reasons:[],
 };
 return {
  practice:DELIVERY_PRACTICE[item.factors[0]?.key]||{en:'Hit six balls at a similar speed and mark each strike. Compare strike height, dynamic loft and attack angle on the balls that fly highest and lowest.',
   zh:'以相近速度打六球並標記擊球點。對照飛得最高和最低的球，比較擊球點高低、動態仰角和入射角。'},
  reasons:item.factors.length?[]:[{en:item.priority.detail+' Comparing high and low shots at similar ball speed will help isolate the contribution from strike and loft.',
   zh:'這組球的彈道高度值得練習。把球速相近的高球和低球配對，可以進一步確認接觸位置和動態仰角各有多少影響。'}],
 };
}
function buildPracticePlan(outcomes,candidates,kind){
 const plan=[];
 for(const outcome of outcomes){
  const shots=outcome.key==='Height'?patternShots(outcome.club,['low_flight','high_flight'])
   :outcome.key==='Distance'?patternShots(outcome.club,['short_carry','speed_loss']):clubShots(outcome.club);
  const directionEvidence=isDirectionPriority(outcome)?flightDirectionEvidence(outcome,shots):null;
  const factors=directionEvidence?directionFactors(outcome,directionEvidence):deliveryFactors(outcome,shots,candidates,kind);
  const {finish,missShots,...priority}=outcome;
  const shared=factors[0]&&plan.find(item=>item.priority.club===priority.club&&item.factors[0]?.key===factors[0].key);
  if(shared){
   shared.related.push(priority.key);
   continue;
  }
  if(plan.length>=2)continue;
  plan.push({
   id:priority.club+':'+priority.key,priority:withFocus(priority,factors[0]),factors,related:[],
   directionEvidence,shots:missShots?.map(shot=>shot.shot_no)||priority.detailExample&&[priority.detailExample.shot]||[],
   coaching:null,
  });
 }
 // A supporting measurement can be expanded once per club and cannot repeat a primary focus.
 const used=new Set(plan.flatMap(item=>item.factors[0]?[item.priority.club+':'+item.factors[0].key]:[]));
 for(const item of plan){
  item.factors=item.factors.filter((factor,index)=>{
   const id=item.priority.club+':'+factor.key;
   if(index&&used.has(id))return false;
   used.add(id);
   return true;
  }).slice(0,2);
  const shots=item.priority.key==='Distance'?patternShots(item.priority.club,['short_carry','speed_loss']):clubShots(item.priority.club);
  item.coaching=coachingFor(item,shots);
 }
 return plan;
}
function deterministicReport(){
 const outcomes=outcomePriorities();
 const practicePlan=buildPracticePlan(outcomes,diagnosticCandidates(outcomes),'main');
 const priorities=practicePlan.map(item=>item.priority);
 const factors=practicePlan.flatMap(item=>item.factors);
 const clubName=CALC.length===1?CALC[0].club:'your clubs';
 const notable=SHOT_ANALYSIS.flatMap(model=>model.notable||[])
  .filter(event=>!outcomes.some(priority=>priority.club===event.club&&priority.key===eventPriorityKey(event.type)))
  .sort((a,b)=>b.score-a.score).slice(0,2);
 const limits=(notable.length?[]:outlierNotes()).concat(coverageNotes());
 const confidence=reportConfidence(notable);
 const summary=reportSummaryWithEvents(priorities,notable,clubName);
 return {summary:summary.en,summaryZh:summary.zh,context:{club:clubName,shots:SHOTS.length,mode},
  certainty:confidence.pattern,confidence,kpis:[],strengths:deterministicStrengths(),practicePlan,priorities,factors,
  notable,limits,readingFlags,clubs:[],consistency:CALC.map(group=>({club:group.club,metrics:group.consistency}))};
}
window.__deterministicReport=deterministicReport;
function fixHand(s){if(hand!=='left')return;['launch_dir','spin_axis','offline','face_angle','path','f2p','swing_dir','d_plane_tilt','curve'].forEach(k=>{const v=num(s[k]);if(v!=null)s[k]=-v})}
function dataGap(){if(!BR.length)return['no usable shot data'];const g=[];BR.forEach(b=>{const p=BR.length>1?b.club+': ':'';if(b.shots<5)g.push(p+'only '+b.shots+' shots');if(b.missing&&b.missing.length)g.push(p+'could not check '+b.missing.join(', ').toLowerCase());if(mode==='specific'&&shape&&!b.rows.some(row=>row.targetShape))g.push(p+'could not confirm the selected shot shape');if(mode==='specific'&&traj&&!b.rows.some(row=>row.heightAssessment?.target))g.push(p+'could not check the selected height goal')});return g}
function normClub(c){c=String(c||'').trim();if(!c)return c;const l=c.toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();if(/^(1w|1 wood|1wood)$/.test(l))return'Driver';
 let m=l.match(/^(\d)\s*(?:i|iron)$/)||l.match(/^iron\s*(\d)$/);if(m)return m[1]+' Iron';
 m=l.match(/^(\d)\s*(?:w|wood)$/)||l.match(/^wood\s*(\d)$/);if(m)return m[1]+' Wood';
 m=l.match(/^(\d)\s*(?:h|hybrid)$/)||l.match(/^hybrid\s*(\d)$/);if(m)return m[1]+' Hybrid';
 const W={pw:'PW',gw:'GW',aw:'AW',sw:'SW',lw:'LW','pitching wedge':'PW','gap wedge':'GW','sand wedge':'SW','lob wedge':'LW','approach wedge':'AW',dr:'Driver',driver:'Driver','1w':'Driver','1 wood':'Driver'};
 return W[l]||c.toLowerCase().replace(/\s+/g,' ').replace(/\b\w/g,x=>x.toUpperCase())}
function thinkSteps(){
 const ft={};
 for(const {pattern} of CALC)for(const [shape,count] of Object.entries(pattern.counts))ft[shape]=(ft[shape]||0)+count;
 const tot=CALC.reduce((count,group)=>count+group.accuracy.eligible,0);
 const good=CALC.reduce((count,group)=>count+group.accuracy.onTarget,0);
 const top=Object.entries(ft).sort((a,b)=>b[1]-a[1]||a[0].localeCompare(b[0]))[0];
 const ap=CALC.reduce((o,c)=>({low:o.low+c.apex_vs_range.low,medium:o.medium+c.apex_vs_range.medium,high:o.high+c.apex_vs_range.high}),{low:0,medium:0,high:0}),an=ap.low+ap.medium+ap.high;
 const laws=LAWS.map(([name,key])=>({name,result:worstConsistency(key)?.result}))
  .filter(item=>item.result&&item.result.status!=='INSUFFICIENT_DATA');
 const shaky=laws.filter(item=>item.result.status==='FAIL').map(item=>item.name.toLowerCase());
 const geo=GEOMETRY.filter(([,key])=>worstConsistency(key)?.result.status==='FAIL')
  .map(([name])=>name.toLowerCase());
 return[

 ['Evaluating your ball flight',tot?good+' of '+tot+' shots landed on target'+(top?'. Most common shot: '+top[0].toLowerCase()+'.':'.'):'Not enough landing data to judge direction'],
 ['Checking flight height',an?'Right height on '+ap.medium+' of '+an+' shots, compared with your club speed':'No height data in these numbers'],
 ['Checking what repeats',(()=>{
  const findings=BR.flatMap(group=>group.rows.flatMap(row=>{
   const messages=[];
   if(row.dim==='Landing'){
    if(badVerdict(row.dirv)&&!row.distOnly)messages.push(rowHeadline(row,'direction'));
    if(row.consistency.status==='FAIL')messages.push(rowHeadline(row,'distance'));
   }else if(badVerdict(row.verdict)||row.consistency.status==='FAIL')messages.push(rowHeadline(row));
   return messages;
  }));
  return findings.length?findings.join(', '):'No repeated ball-flight problem was identified';
 })()],
 ['Connecting results to measured factors',laws.length?(shaky.length?'Measurements to review: '+shaky.join(', '):'Measured club data is steady for your level'):'Not enough club data shown'],
 ['Searching swing geometry for clues',shaky.length?(geo.length?'Possible links: '+geo.join(', '):'Nothing stands out in the swing geometry'):'Not needed, nothing is shaky']]}
const LC=['#22a06b','#22a06b','#d99a00','#f97316','#8a9a90'],LT=['Excellent','Good','Fair','Needs work','Not shown'];
function lowPointAssessment(club,v){
 const profile=lowPointProfile(club,v);
 if(!profile)return null;
 let assessment='Average position is in the club range';
 if(profile.direction==='before')assessment='Low point is before the ball';
 if(profile.direction==='not_far_enough')assessment='Low point is not far enough after the ball';
 if(profile.direction==='too_far_after')assessment='Low point is too far after the ball';
 if(profile.direction==='below')assessment='Low point is below the club range';
 if(profile.direction==='above')assessment='Low point is above the club range';
 return{warn:profile.positionProblem,reference:profile.reference,assessment,target:'Target: '+lowPointTarget(profile)};
}
function geometryAverageAssessment(name,club,v){if(v==null)return null;if(name==='Low point distance')return lowPointAssessment(club,v);if(name==='Swing direction'){const ref=DIRREF[cat(club)];if(ref==null)return null;const shaped=mode==='specific'&&shape;return{warn:false,assessment:shaped?'Average depends on the intended '+shape.toLowerCase():'Neutral-path reference',target:(ref>0?'+':'')+ref+'° for a neutral path'+(shaped?' — not used as a target for this shot':'')}}if(name==='Swing plane'){const k=radCat(club),ref=k==='wedge'?[65,89]:k==='drv'?[45,51]:/^7\s*iron$/i.test(String(club))?[55,63]:null;if(!ref)return null;return{warn:false,assessment:'Reference only — not a universal target',target:'Reference: '+ref[0]+'–'+ref[1]+'°'}}if(name==='Swing radius'){const ref=RADREF[radCat(club)];if(!ref)return null;return{warn:false,assessment:'Reference only — size is not inherently better',target:'Reference: '+ref[0]+'–'+ref[1]+' in'}}return null}
const pill=g=>{const pos=g.position,lv=pos&&pos.warn?3:g.lv,bits=[];if(g.av!=null)bits.push('Average '+(g.n==='Low point distance'?Math.abs(r1(g.av))+g.u+(g.av>=0?' after the ball':' before the ball'):(g.av>0&&g.n==='Swing direction'?'+':'')+r1(g.av)+g.u));if(g.v!=null)bits.push('Consistency \u00b1'+consistencyDeviation(g.result)+g.u);if(g.v!=null)bits.push('Consistency goal within \u00b1'+g.lim+g.u);return'<div style="border:1px solid '+(pos&&pos.warn?LC[3]:'var(--line)')+';border-radius:12px;padding:10px 14px;margin:8px 0"><div style="display:flex;align-items:center;gap:8px"><span style="flex:none;width:10px;height:10px;border-radius:50%;background:'+LC[lv]+'"></span><b>'+g.n+'</b><span style="margin-left:auto;font-size:13px;font-weight:600;color:'+LC[lv]+'">'+(pos&&pos.warn?'Position needs work':LT[lv])+'</span></div>'+(bits.length?'<div class="mut" style="font-size:13px;margin-top:4px">'+bits.join(' \u00b7 ')+'</div>':'')+(pos?'<div style="font-size:13px;margin-top:4px;color:'+(pos.warn?LC[3]:'var(--acc)')+';font-weight:600">'+(pos.warn?'⚠ ':'')+pos.assessment+'</div><div class="mut" style="font-size:12px;margin-top:2px">'+pos.target+'</div>':'')+'</div>'};

function heightChart(shots){
  const points=shots.filter(p=>p.carry>0);
  if(!points.length)return '';
  const width=340,left=44,right=326,top=12;
  const maxCarry=Math.ceil(Math.max(...points.map(p=>p.carry))/10)*10;
  const ranges=points.map(p=>p.range).filter(r=>r&&r.length===2&&r[0]>0&&r[1]>r[0]);
  const mediumLow=ranges.length?avg(ranges.map(r=>r[0])):null;
  const mediumHigh=ranges.length?avg(ranges.map(r=>r[1])):null;
  const maxHeight=Math.ceil(Math.max(...points.map(p=>p.apex),mediumHigh||0)/10)*10;
  // Keep both axes at the same real-world scale: three feet equal one yard.
  const plotHeight=(right-left)*(maxHeight/3)/maxCarry;
  const base=top+plotHeight,height=Math.ceil(base+34);
  const x=value=>left+(right-left)*value/maxCarry;
  const y=value=>base-(base-top)*value/maxHeight;
  const text=(a,b,t,attrs='')=>'<text x="'+a+'" y="'+b+'" '+attrs+' font-size="10" fill="var(--mut)">'+t+'</text>';
  const axes='<path d="M'+left+' '+top+' V'+base+' H'+right+'" fill="none" stroke="var(--line)"/>'+
    text(left-5,top+4,maxHeight+' ft','text-anchor="end"')+text(left-5,base+4,0,'text-anchor="end"')+
    text(right,base+14,maxCarry+' yd','text-anchor="end"')+text((left+right)/2,height-2,'Carry (yd)','text-anchor="middle"')+
    text(12,(top+base)/2,'Peak height (ft)','text-anchor="middle" transform="rotate(-90 12 '+(top+base)/2+')"');
  const band=mediumLow!=null?'<g><rect x="'+left+'" y="'+y(mediumHigh).toFixed(1)+'" width="'+(right-left)+'" height="'+(y(mediumLow)-y(mediumHigh)).toFixed(1)+'" rx="3" fill="#22a06b" fill-opacity=".14"/>'+
    '<text x="'+(right-4)+'" y="'+(y(mediumHigh)+11).toFixed(1)+'" text-anchor="end" font-size="9" font-weight="600" fill="#187a4b">Medium flight '+Math.round(mediumLow)+'–'+Math.round(mediumHigh)+' ft</text></g>':'';
  const curves=points.map(p=>{
    const color=p.rating==='medium'?'#22a06b':p.rating?'#d99a00':'var(--mut)';
    const path=[];
    for(let i=0;i<=20;i++){
      const t=i/20;
      path.push((i?'L':'M')+x(p.carry*(1.4*t-0.4*t*t)).toFixed(1)+' '+y(4*p.apex*t*(1-t)).toFixed(1));
    }
    const tip='Peak '+r1(p.apex)+' ft · Carry '+r1(p.carry)+' yd'+(p.range?' · Usual range '+r1(p.range[0])+'–'+r1(p.range[1])+' ft':'');
    return '<g><title>'+tip+'</title><path d="'+path.join(' ')+'" fill="none" stroke="'+color+'" stroke-width="2.2" stroke-linecap="round"/>'+
      '<circle cx="'+x(p.carry*0.6).toFixed(1)+'" cy="'+y(p.apex).toFixed(1)+'" r="3" fill="'+color+'"/></g>';
  }).join('');
  return '<svg viewBox="0 0 '+width+' '+height+'" style="width:100%;max-width:420px;display:block;margin:8px auto 0" role="img" aria-label="Side view of ball flight">'+band+axes+curves+'</svg>'+
    '<p class="mut" style="text-align:center;font-size:13px;margin:6px 0">Solid lines illustrate each shot using its peak height and carry. The green shade marks the medium-flight range at your average club speed.</p>';
}
function flightCards2(outcomesOnly=false){
  const el=$('flight'),box=el.parentElement,G={};
  SHOTS.forEach(s=>{const key=String(s.club||'Unknown').trim();(G[key]=G[key]||[]).push(s)});
  const out=CALC.map(c=>{
    const shots=G[c.club];
    const speeds=vals(shots,'club_speed');
    const speed=speeds.length?avg(speeds):null;
    const category=cat(c.club);
    const points=shots.map(s=>{
      const apex=num(s.apex),carry=num(s.carry);
      const range=apexRange(category,num(s.club_speed)??speed);
      return {apex,carry,range,rating:apexClass(apex,range)};
    }).filter(p=>p.apex>0);
    if(!points.length)return '';
    const hs=points.map(p=>p.apex),m=avg(hs);
    const hr=outcomesOnly?null:BR.find(group=>group.club===c.club)?.rows.find(row=>row.dim==='Height');
    const ha=hr?.heightAssessment;
    const intended=ha?.target,heightResult=c.consistency.apex,heightEvent=notableFor(c.club,['low_flight','high_flight']);
    const assessed=heightResult.status!=='INSUFFICIENT_DATA';
    const headline=ha?.headline||(heightResult.status==='FAIL'?'Height is not steady':assessed?'Steady height':'More comparable height readings are needed.');
    const verdictColor=ha?.goalProblem||heightResult.status==='FAIL'?'#f97316':!assessed?'var(--mut)':!ha||intended||ha.top==='medium'?'#22a06b':'#d99a00';
    const summary=hs.length===1?'Peak '+Math.round(m)+' ft.':'Peaks '+Math.round(heightResult.min)+'–'+Math.round(heightResult.max)+' ft (average '+Math.round(heightResult.mean)+' ft).';
    const range=assessed?'Range (Max − Min): '+consistencyDeviation(heightResult)+' ft.':'';
    return '<div style="padding:14px 0;border-top:1px solid var(--line)"><b style="font-size:17px">'+esc(c.club)+'</b>'+
      '<div style="margin-top:4px;font-weight:600;color:'+verdictColor+'">'+headline+'</div>'+
      (!category?'<div class="mut" style="margin-top:3px">Confirm the club to compare these heights with its usual range.</div>':'')+
      (ha?.goalSummary?'<div style="font-size:14px;margin-top:3px">'+ha.goalSummary+'.</div>':'')+
      (heightEvent?'<div class="mut" style="margin-top:3px">'+esc(heightEvent.title)+'</div>':'')+
      '<div class="mut" style="font-size:13px;margin-top:2px">'+summary+(range?' <span>'+range+'</span>':'')+'</div>'+
      (intended||assessed?'<div class="mut" style="font-size:13px;margin-top:2px">Goal: '+(intended?intended+' flight'+(assessed?'; ':''):'')+(assessed?'height range within '+heightResult.tolerance/3+' yards':'')+'.</div>':'')+
      heightChart(points)+(hr?brRow(hr):'')+'</div>';
  }).join('');
  box.classList.toggle('hide',!out);
  el.innerHTML=out;
}
const LAWS=[['Horizontal strike spot','impact_offset',' mm'],['Vertical strike spot','impact_height',' mm'],['Club speed','club_speed',' mph'],['Face angle','face_angle','°'],['Club path','path','°'],['Face to path','face_to_path','°'],['Dynamic loft','dyn_loft','°'],['Attack angle','aoa','°'],['Spin loft','spin_loft','°']];
const GEOMETRY=[['Swing direction','swing_direction','°'],['Low point distance','low_point',' in'],['Swing plane','swing_plane','°'],['Swing radius','swing_radius',' in']];
const TNAME=['Beginner','20+ handicap','10–19 handicap','Single digit','Tour level'];
function avgInfo(n,c){if(!c||!c.means)return null;const M=c.means,f=x=>x==null?null:(x>0?'+':'')+r1(x);
 const axisLimit=TIER.ctr_axis[LI[level]??2];
 const pos=strikePosition(c.club,M.impact_offset,M.impact_height);
 if(n==='Horizontal strike spot'){const v=M.impact_offset;if(v==null)return null;const warn=pos.horizontal.inside===false,drv=pos.zone.driver;return{position:true,txt:Math.abs(r1(v))+' mm '+(v>=0?'toe':'heel'),warn,assessment:warn?(v>=0?'Too far toward the toe':'Too far toward the heel'):(drv?'Inside the driver strike zone':'Centered horizontally'),target:drv?'Driver target: 6 mm heel to 12 mm toe':'Target: within ±'+axisLimit+' mm of face centre'}}
 if(n==='Vertical strike spot'){const v=M.impact_height;if(v==null)return null;const warn=pos.vertical.inside===false,drv=pos.zone.driver;return{position:true,txt:Math.abs(r1(v))+' mm '+(v>=0?'high':'low'),warn,assessment:warn?(v>=0?'Too high on the face':'Too low on the face'):(drv?'Inside the driver strike zone':'Centered vertically'),target:drv?'Driver target: face centre to 12 mm high':'Target: within ±'+axisLimit+' mm of face centre'}}
 const K={'Club speed':['club_speed',' mph'],'Face angle':['face_angle','\u00b0'],'Club path':['path','\u00b0'],'Face to path':['face_to_path','\u00b0'],'Dynamic loft':['dynamic_loft','\u00b0'],'Attack angle':['aoa','\u00b0'],'Spin loft':['spin_loft','\u00b0']}[n];if(!K)return null;const v=n==='Club speed'?c.consistency.club_speed.mean:M[K[0]];if(v==null)return null;
 const o={txt:(n==='Club speed'||n==='Dynamic loft'||n==='Spin loft'?r1(v):f(v))+K[1]};
 if(n==='Attack angle'){const ref=AOAREF[radCat(c.club)];if(ref){o.ref=ref;o.club=c.club;o.target='Typical for '+c.club+': '+ref[0]+'° to '+ref[1]+'°';if(v<ref[0]){o.pat='below';o.warn=true;o.assessment='Too low for this club'}else if(v>ref[1]){o.pat='above';o.warn=true;o.assessment='Too high for this club'}else o.assessment='Inside the typical range'}}

 else o.target=n==='Club speed'?'Average target depends on the player and club.':'Average target depends on the intended shot.';
 return o}
function tile2(x){const i=x.lv==null?4:x.lv,p=[.97,.78,.65,.3,0][i],r=26,c=2*Math.PI*r,ti=LI[level]??2;
 const off=!!(x.av&&x.av.warn),jj=off&&i<2?3:i;let nx='';if(x.v!=null&&x.nx<x.lim&&i<2)nx=x.result.maxDeviation<=x.nx?'✓ already '+TNAME[ti+1]+' steady':'Next level: ±'+x.nx+x.u;
 const al=x.av&&x.av.position?'Average position:':'Average:';
 return'<div style="border:1.5px solid '+(off?LC[3]:i===2||i===3?LC[i]:'var(--line)')+';border-radius:14px;padding:12px 6px;text-align:center"><svg viewBox="0 0 64 64" width="64" height="64"><circle cx="32" cy="32" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="7"/><circle cx="32" cy="32" r="'+r+'" fill="none" stroke="'+LC[jj]+'" stroke-width="7" stroke-linecap="round" stroke-dasharray="'+(c*p)+' '+c+'" transform="rotate(-90 32 32)"/><text x="32" y="38" text-anchor="middle" font-size="18" font-weight="700" fill="'+LC[jj]+'">'+['✓','✓','!','!','–'][jj]+'</text></svg><div style="font-weight:600;font-size:14px;margin-top:4px">'+x.n+'</div>'+(x.av?'<div style="font-size:12px;margin-top:6px">'+al+' <b>'+x.av.txt+'</b></div>':'')+(x.av&&x.av.assessment?'<div style="font-size:12px;margin-top:3px;color:'+(off?LC[3]:'var(--acc)')+';font-weight:700">'+(off?'⚠ ':'')+x.av.assessment+'</div>':'')+(x.av&&x.av.target?'<div class="mut" style="font-size:11px;margin-top:3px">'+x.av.target+'</div>':'')+(x.v!=null?'<div style="font-size:12px;margin-top:7px">Consistency: <b>±'+consistencyDeviation(x.result)+x.u+'</b></div>':'')+'<div style="font-size:12px;font-weight:600;color:'+LC[i]+'">'+(x.av&&x.v==null?'More readings needed to rate consistency':'Consistency rating: '+LT[i])+'</div>'+(x.v!=null?'<div class="mut" style="font-size:12px;margin-top:3px">Consistency goal: within ±'+x.lim+x.u+'</div>':'')+(nx?'<div style="font-size:12px;margin-top:4px;color:var(--acc);font-weight:600">'+nx+'</div>':'')+'</div>'}
function drawCons5(){const el=$('cons'),box=el.parentElement,ti=LI[level]??2;
 const L=LAWS.map(([n,key,u])=>{
  const match=worstConsistency(key),result=match?.result,lv=consistencyRating(result);
  return {n,u,result,v:lv==null?null:result.maxDeviation,av:avgInfo(n,match?.group),lim:result?.tolerance,nx:TIER[CONSISTENCY_FIELDS[key][1]][ti+1],lv};
 });
 if(L.every(x=>x.v==null&&!x.av)&&!GEOMETRY.some(([,key])=>worstConsistency(key))){box.classList.add('hide');return}
 box.classList.remove('hide');
 const geo=GEOMETRY.flatMap(([n,key,u])=>{
  const match=worstConsistency(key);
  if(!match)return [];
  const {group,result}=match,lv=consistencyRating(result),av=result.mean;
  return [{n,result,lv:lv??4,v:lv==null?null:result.maxDeviation,av,position:geometryAverageAssessment(n,group.club,av),lim:result.tolerance,u}];
 });
 const GR=[['Horizontal strike spot','Vertical strike spot','Club speed'],['Face angle','Club path','Face to path'],['Dynamic loft','Attack angle','Spin loft']];
 const showGeo=L.every(tile=>!tile.av)||geo.some(g=>g.position?.warn||g.lv===2||g.lv===3)||L.some(x=>x.lv>=2)||BR.some(b=>b.rows.some(r=>r.consistency.status==='FAIL'));
 el.innerHTML=GR.map(g=>{const t=g.map(n=>L.find(x=>x.n===n)).filter(Boolean);return t.length?'<div style="display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:10px;margin-bottom:10px">'+t.map(tile2).join('')+'</div>':''}).join('')+'<p class="mut" style="font-size:13px;margin:12px 0 0"><b>Mean ± Tolerance</b><br>The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place.'+(CALC.length>1?' With several clubs, it shows your least steady club.':'')+'</p><details style="margin-top:6px"><summary class="mut" style="font-size:13px;cursor:pointer">What do these mean?</summary><p class="mut" style="font-size:13px;margin:6px 0 0">± is how far your worst shot sits from your average. Limit is what players at your level stay within. Next level is the number to reach to move up. Face to path = face angle minus club path, and spin loft = dynamic loft minus attack angle. They can wobble even when face and path look steady, which moves your landing spot side to side.</p></details>'+(showGeo&&geo.length?'<p style="margin:18px 0 4px;font-weight:600">Swing geometry: possible causes</p><div>'+geo.map(pill).join('')+'</div><p class="mut" style="font-size:13px;margin:6px 0 0">Position references guide the next check; only a measured low-point position is marked as a direct problem.</p>':'')}
window.dtip=t=>{const e=$('dtip');if(e)e.textContent=window.LANG_GET?.()==='zh'&&window.__tz?window.__tz(t):t};
function drawDisp2(outcomesOnly=false){const el=$('disp'),box=el.parentElement;
 const P=SHOTS.flatMap(shot=>{
  const {status,carry:c,offset:o}=evaluateShotAccuracy(shot);
  if(status==='insufficient_data')return [];
  return [{c,o,onTarget:status==='on_target',shape:classifyShotPattern(shot).shape,k:String(shot.club||'').trim()}];
 });
 if(P.length<2){const d0=BR.some(b=>b.rows.some(r=>r.dim==='Landing'&&r.distOnly))?rowsFor(['Landing'],'What your shots are telling us'):'';if(d0){box.classList.remove('hide');el.innerHTML=d0}else box.classList.add('hide');return}
 box.classList.remove('hide');
 const R=hand==='left'?'left':'right',Lf=hand==='left'?'right':'left';
 const fraction=ACCURACY_LIMITS.landingFraction;
 const W=320,H=300,pad=28,avgC=avg(P.map(p=>p.c)),w=fraction*avgC,maxC=Math.max(...P.map(p=>p.c)),minC=Math.min(...P.map(p=>p.c));
 const y0=Math.max(0,minC*0.85),y1=maxC*1.08,mx=Math.max(Math.max(...P.map(p=>Math.abs(p.o)))*1.15,fraction*y1*1.4);
 const X=o=>W/2+o/mx*(W/2-pad),Y=c=>H-pad-(c-y0)/(y1-y0)*(H-2*pad);
 let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;max-width:420px;display:block;margin:auto;overflow:visible" role="img" aria-label="Shot landing positions"><polygon points="'+X(-fraction*y0)+','+Y(y0)+' '+X(-fraction*y1)+','+Y(y1)+' '+X(fraction*y1)+','+Y(y1)+' '+X(fraction*y0)+','+Y(y0)+'" fill="var(--acc)" fill-opacity=".16"/><line x1="'+X(0)+'" y1="18" x2="'+X(0)+'" y2="'+(H-pad/2)+'" stroke="var(--mut)" stroke-dasharray="4 4"/><text x="'+X(0)+'" y="12" text-anchor="middle" font-size="11" fill="var(--mut)">Target line</text>';
 let ellipse=false;if(P.length>=4&&new Set(P.map(p=>p.k)).size===1){const px=P.map(p=>X(hand==='left'?-p.o:p.o)),py=P.map(p=>Y(p.c)),n=P.length,mxp=avg(px),myp=avg(py);let sxx=0,syy=0,sxy=0;for(let i=0;i<n;i++){const dx=px[i]-mxp,dy=py[i]-myp;sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy}sxx/=n-1;syy/=n-1;sxy/=n-1;const tr=sxx+syy,dt=sxx*syy-sxy*sxy,disc=Math.sqrt(Math.max(0,tr*tr/4-dt)),l1=tr/2+disc,l2=tr/2-disc;if(l2>1e-6){const K=1.04*Math.sqrt(Math.max(...px.map((x,i)=>{const dx=x-mxp,dy=py[i]-myp;return(syy*dx*dx-2*sxy*dx*dy+sxx*dy*dy)/dt}))),ang=0.5*Math.atan2(2*sxy,sxx-syy)*180/Math.PI;ellipse=true;s+='<ellipse cx="'+mxp.toFixed(1)+'" cy="'+myp.toFixed(1)+'" rx="'+(K*Math.sqrt(l1)).toFixed(1)+'" ry="'+(K*Math.sqrt(l2)).toFixed(1)+'" transform="rotate('+ang.toFixed(1)+' '+mxp.toFixed(1)+' '+myp.toFixed(1)+')" fill="var(--acc)" fill-opacity=".07" stroke="var(--acc)" stroke-width="2"/>'}}
 let good=0;
 for(const p of P){
  if(p.onTarget)good++;
  const offset=p.o===0?'on the target line':Math.round(Math.abs(p.o))+' yd '+(p.o>0?R:Lf)+' of target';
  const tip=(p.shape||'Shape unavailable')+'. '+(p.onTarget?'On target':'Outside target')+'. Carry '+Math.round(p.c)+' yd, '+offset+'.';
  s+='<circle cx="'+X(hand==='left'?-p.o:p.o)+'" cy="'+Y(p.c)+'" r="6" fill="var('+(p.onTarget?'--acc':'--warn')+')" fill-opacity=".85" style="cursor:pointer" data-t="'+tip+'" onclick="dtip(this.dataset.t)" onmouseenter="dtip(this.dataset.t)"><title>'+tip+'</title></circle>';
 }
 s+='</svg>';
 el.innerHTML='<p style="text-align:center;font-size:18px;font-weight:700;margin:0 0 8px;color:var(--acc)">'+good+' of '+P.length+' shots landed on target</p>'+s+'<p class="mut" style="text-align:center;margin:8px 0 0"><span style="color:var(--acc)">\u25cf</span> on target '+good+' &nbsp; <span style="color:var(--warn)">\u25cf</span> missed '+(P.length-good)+'</p><p class="mut" style="text-align:center;font-size:13px;margin:4px 0 0"><span style="display:inline-block;width:14px;height:10px;background:var(--acc);opacity:.3;vertical-align:middle;border-radius:2px"></span> Shaded zone = plus or minus 5% of the carry distance of each shot, so it gets wider the farther the ball flies (about \u00b1'+(w).toFixed(1)+' yd at your average carry of '+Math.round(avgC)+' yd)</p>'+(ellipse?'<p class="mut" style="text-align:center;font-size:13px;margin:4px 0 0"><span style="display:inline-block;width:16px;height:10px;border:2px solid var(--acc);border-radius:50%;vertical-align:middle"></span> Oval = the area that holds all of your shots. The smaller the oval, the tighter your group.</p>':'')+'<p id="dtip" style="text-align:center;font-size:14px;min-height:42px;margin:8px 0 0">Hover over or tap a dot to see what kind of shot it was.</p>'+(outcomesOnly?'':rowsFor(['Direction','Curve','Landing'],'What your shots are telling us'))}
function phase3aDecision(){
 const settings = {
  minimum:CONSISTENCY_RULES.minimum,heightMinimum:CONSISTENCY_RULES.heightMinimum,
  carryFraction:CONSISTENCY_RULES.carryFraction,landingFraction:ACCURACY_LIMITS.landingFraction,
  startBoundary:PATTERN_LIMITS.startDegrees,curveBoundary:PATTERN_LIMITS.spinAxisDegrees,
  goalMatchRate:GOAL_MATCH_RATE,evaluateConsistency,
  intent:{shape:mode==='specific'?shape:null,height:mode==='specific'?({low:'low',mid:'medium',high:'high'}[traj]??null):null},
 };
 return window.Phase3A.evaluate(outcomeInputs(),settings);
}
function outcomeInputs(){
 return CALC.map(official=>{
  const shots=clubShots(official.club);
  const speed=official.diagnosticSpeed.mean;
  const rows=shots.map((shot,index)=>{
   // The same id remains stable across sorting and handing mirrored data.
   const fingerprint=BALL_OUTCOME_FIELDS.map(field=>shot[field]??'').join(',');
   const id=String(shot.shot_no??index+1)+'|'+fingerprint;
   const heightBand=apexRange(cat(official.club),num(shot.club_speed)??speed);
   return {...shot,id,heightBand,heightClass:apexClass(num(shot.apex),heightBand),
    pattern:official.pattern.readings[index],officialAccuracy:evaluateShotAccuracy(shot).status};
  });
  return {club:official.club,official,rows};
 });
}
function phase3bEvidence(decision){
 return window.Phase3B.evaluate(decision,outcomeInputs().map(({official,rows})=>({
  club:official.club,clubClass:cat(official.club),wedge:radCat(official.club)==='wedge',
  flightLimits:window.Phase3A.V1,lateralEvidence:window.Phase3A.lateralEvidence,
  startBoundary:PATTERN_LIMITS.startDegrees,curveBoundary:PATTERN_LIMITS.spinAxisDegrees,
  landingFraction:ACCURACY_LIMITS.landingFraction,strikeZone:strikeZone(official.club),
  evaluateConsistency,consistency:official.consistency,radiusReference:RADREF[radCat(official.club)],rows,
 })));
}
function drawPhase3A(decision,duplicates,report,impact){
 const model=window.Phase3AReport.buildReport(decision,hand,impact);
 const paired=copy=>reportCopyHtml(copy.en,copy.zh);
 const list=items=>items.length?'<ul>'+items.map(item=>'<li>'+paired(item)+'</li>').join('')+'</ul>':'';
 const citations=items=>items.length?'<ul class="analysis-citations">'+items.map(item=>'<li>'+paired(item)+'</li>').join('')+'</ul>':'';
 const statement=item=>'<p>'+paired(item.copy)+'</p>'+citations(item.citations);
 // The supplied data has carry readings and no distance measured after landing.
 const absentDistance=/\b(?:total (?:shot |travel )?distance|distance including roll(?:out)?)\b|總距離|總飛行距離|滾動距離|总距离|总飞行距离|滚动距离/iu;
 const supportedCopy=item=>Boolean(item&&!absentDistance.test(item.copy.en)&&!absentDistance.test(item.copy.zh));
 const aiLabel=paired({en:'Gemini interpretation',zh:'Gemini 解讀'});
 const aiComment=card=>{
  const group='g'+(CALC.findIndex(club=>club.club===card.club)+1);
  const outcome=decision.priorities.find(priority=>priority.id===card.id)?.dimension;
  return [...report.improvement_focuses,report.next_session_goal].filter(item=>
   supportedCopy(item)&&item.outcome===outcome&&item.groups?.includes(group));
 };
 const multi=model.clubs.length>1;
 const clubHeading=name=>multi?'<h4>'+esc(name)+'</h4>':'';
 drawAvail();drawDisp2(true);flightCards2(true);
 $('session-context').textContent=(multi?'Your clubs':model.clubs[0]?.club||'Your club')+' · '+SHOTS.length+' shots · '+reportModeLabel();
 $('sum').innerHTML=model.clubs.map(group=>clubHeading(group.club)+paired(group.summary)).join(multi?'<br>':'');
 const insights=[report.main_problem,...report.evidence,...report.strengths].filter(supportedCopy).map(statement);
 const relationships=report.physics_interpretation.filter(supportedCopy).map(item=>{
  const label=item.level==='supported_association'
   ?paired({en:'Evidence-supported association',zh:'有證據支持的關聯'})
   :paired({en:'Plausible physical relationship',zh:'可能的物理關聯'});
  return '<div class="analysis-interpretation"><b>'+label+'</b>'+statement(item)+'</div>';
 });
 $('analysis-evidence').innerHTML=insights.length||relationships.length
  ?'<details class="more-impact"><summary>'+aiLabel+'</summary>'+insights.join('')+relationships.join('')+'</details>':'';

 $('strong').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list([
    ...(group.landingPassed?[group.landing]:[]),
  ...group.metGoals,
 ])).join('')||paired({en:'See the independent assessments below.',zh:'請參閱下方各項評估。'});
 const playerFocus=card=>card.player.recommendations.length
  ?'<h4>'+paired({en:'Recommended impact factors',zh:'建議改善的擊球因素'})+'</h4>'
   +card.player.recommendations.map(item=>'<div class="player-focus"><b>'+paired(item.direction)
    +'</b><p>'+paired(item.reason)+'</p><p class="mut">'+paired(item.objective)+'</p></div>').join('')
   +(card.player.caveat?'<p class="mut">'+paired(card.player.caveat)+'</p>':'')
  :'<p class="mut">'+(card.player.fallbackLabel?'<b>'+paired(card.player.fallbackLabel)+'</b> ':'')
   +paired(card.player.fallback)+'</p>';
 $('weak').innerHTML=model.cards.length?model.cards.map(card=>{
  const interpretation=aiComment(card);
  return '<div class="card summary-card outcome-priority" data-improvement-id="'+encodeURIComponent(card.id)+'">'
  +clubHeading(card.club)+'<h3>'+paired(card.title)+'</h3><p class="priority-problem">'+paired(card.evidence)+'</p>'
  +playerFocus(card)+'<details class="more-impact"><summary>'+paired({en:'Technical analysis',zh:'技術分析'})+'</summary>'
  +list(card.supporting)+list(card.impactDetails)+'<p class="notable-note">'+paired(card.impact)+'</p>'
  +list(card.impactNotes)+'</details>'
  +(interpretation.length?'<details class="more-impact"><summary>'+aiLabel+'</summary>'+interpretation.map(statement).join('')+'</details>':'')
  +'</div>';
 }).join('')
  :'<div class="card summary-card"><h3>'+paired({en:'No improvement priority stands out in this sample.',zh:'這組球目前沒有突出的改善重點。'})+'</h3></div>';
 const unusual=model.clubs.flatMap(group=>group.isolated);
 $('notable-section').classList.toggle('hide',!unusual.length);
 $('notable').innerHTML=list(unusual);
 $('bridge').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list([
  group.landing,group.flight,...group.goals,...(group.shapesLine?[group.shapesLine]:[]),
 ])+list(group.extra)).join('');
 $('cons').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list(group.checks)).join('');
 $('more-impact').classList.remove('hide');
 $('recap').classList.add('hide');
 const uncertainties=report.uncertainties.filter(supportedCopy);
 $('limits').classList.toggle('hide',!duplicates&&!readingFlags.length&&!uncertainties.length);
 $('limits').innerHTML=(duplicates?paired({en:'Duplicate shot rows removed: '+duplicates+'.',zh:'已移除 '+duplicates+' 筆重複球資料。'}):'')
  +list(readingFlags.map(flag=>({
   en:'Shot '+flag.shot+' had a suspect club-speed reading. It still counts toward official club-speed consistency.',
   zh:'第 '+flag.shot+' 球的桿頭速度讀值可疑，仍納入正式的桿頭速度穩定度計算。',
  })))+(uncertainties.length?'<h3>'+paired({en:'What the data can’t tell us',zh:'資料的限制'})+'</h3>'
  +uncertainties.map(statement).join(''):'');
}
function drawFlight(actions){drawAvail();drawDisp2();flightCards2();drawBridge(actions);drawCons5()}

document.querySelectorAll('.lv button').forEach(b=>b.onclick=()=>{level=b.dataset.l;document.querySelectorAll('.lv button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render()});
$('gl-list').innerHTML=Object.keys(GL).sort((a,b)=>GL[a][0].localeCompare(GL[b][0])).map(k=>`<button class="term" data-k="${k}" style="margin:6px 16px 6px 0;font-size:15px">${esc(GL[k][0])}</button>`).join('');
render();
