const $=id=>document.getElementById(id);
let files=[];
let csvShots=[];
let csvName='',csvText='';
let uploadsPending=0;
let level='mid',hand='right',mode='normal',shape=null,traj=null,club=null;

function esc(s){const d=document.createElement('div');d.textContent=s==null?'':String(s);return d.innerHTML}
function show(id){['p1','load','p2'].forEach(x=>$(x).classList.toggle('hide',x!==id));window.scrollTo(0,0)}

function render(){
  const t=$('thumbs');t.innerHTML='';
  if(csvShots.length){
    const d=document.createElement('div');d.className='card';d.style.cssText='padding:12px 16px;margin:14px 0 0;display:flex;justify-content:space-between;align-items:center;gap:12px';
    d.innerHTML='<span><b>'+esc(csvName)+'</b><br><small class="mut">'+csvShots.length+' shots ready</small></span>';
    const b=document.createElement('button');b.type='button';b.className='btn ghost';b.style.width='auto';b.textContent='Remove';b.onclick=()=>{files=[];csvShots=[];csvName='';csvText='';render()};d.appendChild(b);t.appendChild(d);
  }
  $('count').textContent=csvShots.length?csvShots.length+' shots loaded':'No CSV selected';
  $('go').disabled=uploadsPending>0||csvShots.length===0||!level||!hand||!club||!mode;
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
function parseCsv(text,annotate){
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
    if(SHOT_FIELDS.filter(field=>shot[field]!=null).length>=3){
      annotate?.(shot,raw);
      rows.push(shot);
    }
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
    try{const f=selected[0],text=await f.text();csvShots=parseCsv(text);csvText=text;files=[f];csvName=f.name}
    catch(e){files=[];csvShots=[];csvName='';csvText='';$('err').textContent=e.message||'Could not read this CSV.';$('err').classList.remove('hide')}
    uploadsPending--;
    render();
  });
}
$('drop').onclick=()=>$('file').click();
$('file').onchange=e=>{add(e.target.files);e.target.value=''};
['dragover','dragenter'].forEach(ev=>$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.add('over')}));
['dragleave','drop'].forEach(ev=>$('drop').addEventListener(ev,e=>{e.preventDefault();$('drop').classList.remove('over')}));
$('drop').addEventListener('drop',e=>add(e.dataTransfer.files));
$('again').onclick=()=>{files=[];csvShots=[];csvName='';csvText='';render();show('p1')};



const SHOT_FIELDS=['carry','ball_speed','club_speed','smash','launch_dir','spin_axis','d_plane_tilt','offline','apex','landing_angle','face_angle','path','f2p','swing_dir','aoa','dyn_loft','swing_plane','swing_radius','low_point','spin_loft','impact_offset','impact_height','spin','launch'];
function applySelectedClub(shots){return unknownClub(club)?shots.map(s=>({...s})):shots.map(s=>({...s,club}))}
function prepareShots(rows,mergeAnnotations){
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
    mergeAnnotations?.(original,shot);
    continue;
   }
   seen.set(signature,shot);
  }
  kept.push(shot);
 }
 return {shots:kept,duplicates:shots.length-kept.length};
}

$('go').onclick=async()=>{
  $('err').classList.add('hide');
  show('load');startPlan();
  try{
    const model=window.GolfAnalysis.analyzeCsv(csvText);
    $('ltxt').textContent='Analyzing '+model.shotCount+' shots\u2026';
    await revealSteps(phase3aSteps());
    show('p2');drawAnalysis(model,model.duplicates);
  }catch(e){
    show('p1');
    const m=$('err');m.textContent='Couldn’t analyze: '+(e&&e.message?e.message:'unknown error')+' Please try again.';m.classList.remove('hide');
  }
};

const em=s=>esc(s).replace(/\*\*(.+?)\*\*/g,'<b>$1</b>');
function reportCopyHtml(english, chinese){
  if(chinese==null)return em(english);
  const attr=value=>esc(value).replace(/"/g,'&quot;');
  return '<span data-report-en="'+attr(english)+'" data-report-zh="'+attr(chinese)+'">'+esc(english)+'</span>';
}
function reportModeLabel(){if(mode==='specific'){const goals=[shape,traj?({low:'Low',mid:'Mid',high:'High'}[traj]+' flight'):null].filter(Boolean);return goals.length?'Goal: '+goals.join(' + '):'Specific ball flight'}return'My normal shot'}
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
let termTrigger=null;
function closeTerm(){
 $('sheet').classList.add('hide');
 termTrigger?.focus();
 termTrigger=null;
}
function openTerm(k,trigger){
  const g=(window.LANG_GET&&LANG_GET()==='zh'&&window.GLZ&&GLZ[k])||GL[k];if(!g)return;
  const zh=window.LANG_GET?.()==='zh';
  $('sh-t').textContent=g[0];$('sh-v').innerHTML=k==='apex'?apexVisual(zh):k==='carry'?carryVisual(zh):k==='carry side'?carrySideVisual(zh):k==='club path'?clubPathVisual(zh):k==='curve'?curveVisual(zh):k==='dynamic lie'?dynamicLieVisual(zh):viz(k);$('sh-d').textContent=g[1];$('sh-g').textContent=g[2]?((window.LANG_GET&&LANG_GET()==='zh'?'小提醒：':'Good to know: ')+g[2]):'';$('sh-g').style.display=g[2]?'':'none';
  termTrigger=trigger;
  $('sheet').classList.remove('hide');$('sh-x').focus?.();
  if(k==='club path')startClubPathPlayback($('sh-v'),$('sheet'));
  if(k==='apex')startApexPlayback($('sh-v'),$('sheet'));
  if(k==='carry'||k==='carry side')startLandingMeasurementPlayback($('sh-v'),$('sheet'));
  if(k==='curve')startLandingMeasurementPlayback($('sh-v'),$('sheet'),1300);
}
document.addEventListener('click',e=>{
  const t=e.target.closest('.term');if(t&&t.dataset.k){openTerm(t.dataset.k,t);return}
  if(e.target.id==='sheet'||e.target.id==='sh-x')closeTerm();
});
document.addEventListener('keydown',e=>{
  if(!$('sheet').classList.contains('hide')){
    if(e.key==='Escape')closeTerm();
    if(e.key==='Tab'){e.preventDefault();$('sh-x').focus();}
  }
  if(e.target?.matches?.('#disp circle[role="button"]')&&(e.key==='Enter'||e.key===' ')){
    e.preventDefault();window.dtip(e.target.dataset.t);
  }
});

const APEX={short:[[35,63],[40,80],[58,90],[75,100],[85,110],[95,120],[95,120]],long:[[23,51],[28,68],[46,78],[63,88],[73,98],[83,108],[83,108]],hyb:[[20,48],[25,65],[43,75],[60,85],[70,95],[80,105],[80,105]],drv:[[45,58],[45,58],[50,63],[60,73],[70,86],[87,100],[100,120]]};
APEX.mid=APEX.short;APEX.wood=APEX.long;
const {CONSISTENCY_RULES,evaluateConsistency}=window.ShotModel;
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

let SHOTS=[],rawShots=[],readingFlags=[];

const SEL=(id,fn)=>{$(id).onchange=e=>{fn(e.target.value||null);render()}};
SEL('s-level',v=>level=v);SEL('s-hand',v=>hand=v);SEL('s-club',v=>club=v);SEL('s-shape',v=>shape=v);SEL('s-traj',v=>traj=v);
SEL('s-mode',v=>{mode=v;const sp=v==='specific';$('l-shape').classList.toggle('hide',!sp);$('l-traj').classList.toggle('hide',!sp);if(!sp){shape=null;traj=null;$('s-shape').value='';$('s-traj').value=''}});

document.querySelectorAll('.lv2').forEach(g=>g.querySelectorAll('button').forEach(b=>b.onclick=()=>{const k=g.dataset.g,v=b.dataset.v,opt=k==='shape'||k==='traj',on=b.getAttribute('aria-pressed')==='true',nv=(opt&&on)?null:v;
 g.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',String(nv!==null&&x===b)));
 if(k==='hand')hand=nv;if(k==='club')club=nv;if(k==='mode')mode=nv;if(k==='shape')shape=nv;if(k==='traj')traj=nv;
 if(k==='mode'){$('adv').classList.toggle('hide',v!=='specific');if(v!=='specific'){shape=null;traj=null;document.querySelectorAll('#adv button').forEach(x=>x.setAttribute('aria-pressed','false'))}}
 render()}));
function analyzeReadings(shots,measuredShots=shots){
 SHOTS=shots.map(shot=>({
  ...shot,smash:num(shot.smash)??(num(shot.ball_speed)>0&&num(shot.club_speed)>0?shot.ball_speed/shot.club_speed:null),
 }));
 AV=availInfo();CALC=analyze(SHOTS,measuredShots===shots?SHOTS:measuredShots);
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
function knowledge(shots){
 rawShots=applySelectedClub(shots);
 const flags=assessReadings(rawShots);
 readingFlags=[];
 if(!flags.length){analyzeReadings(rawShots,rawShots);return}
 const excluded=new Set(flags.map(flag=>flag.index));
 analyzeReadings(rawShots.map((shot,index)=>excluded.has(index)
  ?{...shot,club_speed:null,smash:null}:{...shot}),rawShots);
 readingFlags=flags.map(flag=>{
  const group=CALC.find(club=>club.club===String(flag.club||'Unknown').trim());
  return {...flag,rawVariation:group.consistency.club_speed.maxDeviation,trustedVariation:r1(group.diagnosticSpeed.maxDeviation)};
 });
}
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
 if(a.ball&&a.club&&!a.geo)N.push('Swing geometry readings were not available in this file.');
 const fields=[['Carry','carry'],['Offline','offline'],['Peak height','apex'],['Club speed','club_speed'],['Attack angle','aoa'],['Club path','path'],['Face angle','face_angle'],['Dynamic loft','dyn_loft'],['Spin loft','spin_loft'],['Horizontal strike spot','impact_offset'],['Vertical strike spot','impact_height'],['Low point distance','low_point']];
 const readings=fields.map(([label,key])=>row(label,vals(rawShots,key).length)).join('');
 el.innerHTML=row('Ball flight data',a.ball)+row('Club data',a.club)+row('Swing geometry',a.geo)
  +(N.length?'<div style="margin-top:8px;padding:10px 12px;background:var(--acc2);border-radius:10px">'+N.map(t=>'<p style="margin:4px 0;font-size:14px">'+esc(t)+'</p>').join('')+'</div>':'')
  +'<div style="margin-top:12px">'+readings+'</div>'}

const AOAREF={wedge:[-10.4,-4.5],short:[-8.2,-3.4],mid:[-6.5,-2.5],long:[-4.7,-1.1],hyb:[-2.7,-0.3],wood:[-1,0.5],drv:[0,3.4]};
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
function clubShots(k){return SHOTS.filter(s=>String(s.club||'Unknown').trim()===k)}
function strikeZone(club){if(cat(club)==='drv')return{driver:true,x:[-6,12],y:[0,12]};const lim=TIER.ctr_axis[LI[level]??2];return{driver:false,x:[-lim,lim],y:[-lim,lim]}}
function axisPosition(v,range){if(v==null)return{inside:null,overflow:0};if(v<range[0])return{inside:false,overflow:range[0]-v};if(v>range[1])return{inside:false,overflow:v-range[1]};return{inside:true,overflow:0}}
function strikePosition(club,o,h){const zone=strikeZone(club),horizontal=axisPosition(o,zone.x),vertical=axisPosition(h,zone.y);return{zone,horizontal,vertical,outside:horizontal.inside===false||vertical.inside===false,overflow:Math.max(horizontal.overflow,vertical.overflow)}}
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
function quart(a,p){if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),i=(s.length-1)*p,l=Math.floor(i),f=i-l;return s[l]+(s[Math.min(l+1,s.length-1)]-s[l])*f}
function fixHand(s){if(hand!=='left')return;['launch_dir','spin_axis','offline','face_angle','path','f2p','swing_dir','d_plane_tilt','curve'].forEach(k=>{const v=num(s[k]);if(v!=null)s[k]=-v})}
function normClub(c){c=String(c||'').trim();if(!c)return c;const l=c.toLowerCase().replace(/[-_]/g,' ').replace(/\s+/g,' ').trim();if(/^(1w|1 wood|1wood)$/.test(l))return'Driver';
 let m=l.match(/^(\d)\s*(?:i|iron)$/)||l.match(/^iron\s*(\d)$/);if(m)return m[1]+' Iron';
 m=l.match(/^(\d)\s*(?:w|wood)$/)||l.match(/^wood\s*(\d)$/);if(m)return m[1]+' Wood';
 m=l.match(/^(\d)\s*(?:h|hybrid)$/)||l.match(/^hybrid\s*(\d)$/);if(m)return m[1]+' Hybrid';
 const W={pw:'PW',gw:'GW',aw:'AW',sw:'SW',lw:'LW','pitching wedge':'PW','gap wedge':'GW','sand wedge':'SW','lob wedge':'LW','approach wedge':'AW',dr:'Driver',driver:'Driver','1w':'Driver','1 wood':'Driver'};
 return W[l]||c.toLowerCase().replace(/\s+/g,' ').replace(/\b\w/g,x=>x.toUpperCase())}
function stepRow(t,d,done){
 const label=value=>esc(window.LANG_GET?.()==='zh'&&window.__tz?window.__tz(value):value);
 return '<div style="display:flex;gap:10px;margin:14px 0;align-items:flex-start"><span style="flex:none;width:18px;text-align:center;color:var(--acc);font-weight:700;padding-top:2px">'
  +(done?'\u2713':'<span class="mini"></span>')+'</span><div><b>'+label(t)+'</b><div class="mut" style="font-size:14px">'+label(d)+'</div></div></div>';
}
async function revealSteps(rows){
 clearInterval(planT);
 for(const [index,[title,detail]] of rows.entries()){
  $('steps').innerHTML=rows.slice(0,index).map(([t,d])=>stepRow(t,d,true)).join('')+stepRow(title,detail,false);
  await new Promise(resolve=>setTimeout(resolve,90));
 }
}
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
function flightCards2(){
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
    return '<div class="height-chart">'+(CALC.length>1?'<h4>'+esc(c.club)+'</h4>':'')+heightChart(points)+'</div>';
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
function measurementFacts(official){
 const facts=LAWS.map(([name,key,unit])=>[key,{name,unit,average:avgInfo(name,official),consistency:official.consistency[key]}]);
 for(const [name,key,unit] of GEOMETRY){
  const consistency=official.consistency[key],value=consistency.mean;
  const txt=value==null?null:name==='Low point distance'
   ?Math.abs(r1(value))+unit+(value>=0?' after the ball':' before the ball'):r1(value)+unit;
  facts.push([key,{name,unit,average:txt==null?null:{...geometryAverageAssessment(name,official.club,value),txt},consistency}]);
 }
 return Object.fromEntries(facts);
}
function coachingMeasurements({official,rows},observed){
 const fields={impact_offset:'strikeOffset',impact_height:'strikeHeight',club_speed:'clubSpeed',face_angle:'faceAngle',
  path:'clubPath',dyn_loft:'dynamicLoft',aoa:'attackAngle',swing_direction:'swingDirection',
  low_point:'lowPointDistance',swing_plane:'swingPlane',swing_radius:'swingRadius'};
 const means={}, consistency={}, samples={};
 for(const [key,field] of Object.entries(fields)){
  const column=CONSISTENCY_FIELDS[key]?.[0]??key;
  samples[key]=rows.flatMap(row=>{
   const reading=observed.get(row.id)?.readings[field], raw=row.v2Csv?.readings[field];
   // Keep the existing app's before/after low-point reference for ordinary CSVs.
   // An undeclared convention still cannot enter the V2-A geometry model.
   const legacyLowPoint=key==='low_point'&&reading?.reported.quality==='UNVERIFIED_CONVENTION'
    &&raw?.unit==='in'&&!raw.convention&&(!raw.quality||raw.quality==='valid')&&!row.evidenceUntrusted?.includes(column);
   const unit=key==='low_point'||key==='swing_radius'?'in':null;
   if((!Number.isFinite(reading?.value)&&!legacyLowPoint)||!Number.isFinite(row[column])
      ||unit&&reading.reported.unit!==unit||reading.dependencies.cyclic
      ||['derived_by_app','calculated_by_device'].includes(reading.reported.provenance))return [];
   return [{shot:row.shot_no,id:row.id,value:row[column],referenceConventionUnverified:legacyLowPoint===true}];
  });
  const check=official.consistency[key];
  consistency[key]=evaluateConsistency(samples[key].map(reading=>reading.value),{tolerance:check.tolerance,minimum:check.minimum});
  means[column]=consistency[key].mean;
 }
 const group={...official,means:{...official.means,...means,dynamic_loft:means.dyn_loft},consistency:{...official.consistency,...consistency}};
 const facts=measurementFacts(group);
 return Object.fromEntries(Object.keys(fields).map(key=>{
  const fact=facts[key], result=consistency[key];
  const applicable=['low_point','impact_offset','impact_height','aoa'].includes(key)&&fact.average?.assessment;
  const pattern=result.status==='INSUFFICIENT_DATA'?'INSUFFICIENT_DATA'
   : applicable?(fact.average.warn?'OUTSIDE_REFERENCE':'WITHIN_REFERENCE'):'NO_APPLICABLE_TARGET';
  return [key,{...fact,pattern,samples:samples[key]}];
 }));
}
function reportTile(x){
 const rating=x.lv??4,overall=x.av?.warn?3:rating;
 const r=26,c=2*Math.PI*r,p=[.97,.78,.65,.3,0][rating];
 const next=x.v!=null&&x.nx<x.lim&&rating<2
  ?x.result.maxDeviation<=x.nx?'✓ already '+TNAME[(LI[level]??2)+1]+' steady':'Next level: ±'+x.nx+x.u:'';
 return '<article class="measure-tile" data-overall="'+['good','good','fair','attention','neutral'][overall]+'">'
  +'<svg aria-hidden="true" viewBox="0 0 64 64"><circle cx="32" cy="32" r="'+r+'" fill="none" stroke="var(--line)" stroke-width="7"/>'
  +'<circle cx="32" cy="32" r="'+r+'" fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-dasharray="'+(c*p)+' '+c+'" transform="rotate(-90 32 32)"/>'
  +'<text x="32" y="39" text-anchor="middle" font-size="19" font-weight="700" fill="currentColor">'+['✓','✓','!','!','–'][overall]+'</text></svg>'
  +'<h5>'+x.n+'</h5><div class="measure-average">'
  +(x.av?'<p>'+(x.av.position?'Average position:':'Average:')+' <b>'+x.av.txt+'</b></p>'
   +(x.av.assessment?'<p class="'+(x.av.warn?'measure-warn':'measure-good')+'">'+(x.av.warn?'⚠ ':'')+x.av.assessment+'</p>':'')
   +(x.av.target?'<p class="mut">'+x.av.target+'</p>':''):'<p class="mut">Average unavailable.</p>')
  +'</div><div class="measure-consistency">'
  +(x.v!=null?'<p>Consistency: <b>±'+consistencyDeviation(x.result)+x.u+'</b></p>':'')
  +'<p class="'+['measure-good','measure-good','measure-fair','measure-warn','mut'][rating]+'">'
  +(x.v==null?'More readings needed to rate consistency':'Consistency rating: '+LT[rating])+'</p>'
  +(x.v!=null?'<p class="mut">Consistency goal: within ±'+x.lim+x.u+'</p>':'')
  +(next?'<p class="measure-good">'+next+'</p>':'')+'</div></article>';
}
function drawCons5(el,box){const ti=LI[level]??2;
 const L=LAWS.map(([n,key,u])=>{
  const match=worstConsistency(key),result=match?.result,lv=consistencyRating(result);
  return {n,u,result,v:lv==null?null:result.maxDeviation,av:avgInfo(n,match?.group),lim:result?.tolerance,nx:TIER[CONSISTENCY_FIELDS[key][1]][ti+1],lv};
 });
 box.classList.remove('hide');
 const geo=GEOMETRY.flatMap(([n,key,u])=>{
  const match=worstConsistency(key);
  if(!match)return [];
  const {group,result}=match,lv=consistencyRating(result),av=result.mean;
  return [{n,result,lv:lv??4,v:lv==null?null:result.maxDeviation,av,position:geometryAverageAssessment(n,group.club,av),lim:result.tolerance,u}];
 });
 const GR=[['Horizontal strike spot','Vertical strike spot','Club speed'],['Face angle','Club path','Face to path'],['Dynamic loft','Attack angle','Spin loft']];

 el.innerHTML=GR.map((g,i)=>{const t=g.map(n=>L.find(x=>x.n===n)).filter(Boolean);return '<section class="measure-group"><h4>'+['Contact & speed','Horizontal delivery','Vertical delivery'][i]+'</h4><div class="measure-row">'+t.map(reportTile).join('')+'</div></section>'}).join('')+'<p class="mut" style="font-size:13px;margin:12px 0 0"><b>Mean ± Tolerance</b><br>The ± number is your biggest miss from your own average, so smaller is steadier. Average shows where you are on average: steady is only good if the average is in the right place.'+(CALC.length>1?' With several clubs, it shows your least steady club.':'')+'</p><details style="margin-top:6px"><summary class="mut" style="font-size:13px;cursor:pointer">What do these mean?</summary><p class="mut" style="font-size:13px;margin:6px 0 0">± is how far your worst shot sits from your average. Limit is what players at your level stay within. Next level is the number to reach to move up. Face to path = face angle minus club path, and spin loft = dynamic loft minus attack angle. They can wobble even when face and path look steady, which moves your landing spot side to side.</p></details>'+(geo.length?'<p style="margin:18px 0 4px;font-weight:600">Swing geometry measurements</p><div>'+geo.map(pill).join('')+'</div><p class="mut" style="font-size:13px;margin:6px 0 0">Position references guide the next check; only a measured low-point position is marked as a direct problem.</p>':'')}
let planT=null;
function startPlan(){const P=phase3aSteps();let i=0;
 const tick=()=>{if($('load').classList.contains('hide')){clearInterval(planT);return}$('steps').innerHTML=P.slice(0,i+1).map((r,j)=>stepRow(r[0],r[1],j<i)).join('');if(i<P.length-1)i++};
 tick();clearInterval(planT);planT=setInterval(tick,2500)}

window.dtip=t=>{const e=$('dtip');if(e)e.textContent=window.LANG_GET?.()==='zh'&&window.__tz?window.__tz(t):t};
function drawDisp2(){const el=$('disp'),box=el.parentElement;
 const P=SHOTS.flatMap(shot=>{
  const {status,carry:c,offset:o}=evaluateShotAccuracy(shot);
  if(status==='insufficient_data')return [];
  return [{c,o,onTarget:status==='on_target',shotNo:shot.shot_no,shape:classifyShotPattern(shot).shape,k:String(shot.club||'').trim()}];
 });
 if(P.length<2){box.classList.add('hide');return}
 box.classList.remove('hide');
 const R=hand==='left'?'left':'right',Lf=hand==='left'?'right':'left';
 const fraction=ACCURACY_LIMITS.landingFraction;
 const W=320,H=300,pad=28,avgC=avg(P.map(p=>p.c)),w=fraction*avgC,maxC=Math.max(...P.map(p=>p.c)),minC=Math.min(...P.map(p=>p.c));
 const y0=Math.max(0,minC*0.85),y1=maxC*1.08,mx=Math.max(Math.max(...P.map(p=>Math.abs(p.o)))*1.15,fraction*y1*1.4);
 const X=o=>W/2+o/mx*(W/2-pad),Y=c=>H-pad-(c-y0)/(y1-y0)*(H-2*pad);
 let s='<svg viewBox="0 0 '+W+' '+H+'" style="width:100%;max-width:420px;display:block;margin:auto;overflow:visible" role="group" aria-label="Shot landing positions"><polygon points="'+X(-fraction*y0)+','+Y(y0)+' '+X(-fraction*y1)+','+Y(y1)+' '+X(fraction*y1)+','+Y(y1)+' '+X(fraction*y0)+','+Y(y0)+'" fill="var(--acc)" fill-opacity=".16"/><line x1="'+X(0)+'" y1="18" x2="'+X(0)+'" y2="'+(H-pad/2)+'" stroke="var(--mut)" stroke-dasharray="4 4"/><text x="'+X(0)+'" y="12" text-anchor="middle" font-size="11" fill="var(--mut)">Target line</text>';
 let ellipse=false;if(P.length>=4&&new Set(P.map(p=>p.k)).size===1){const px=P.map(p=>X(hand==='left'?-p.o:p.o)),py=P.map(p=>Y(p.c)),n=P.length,mxp=avg(px),myp=avg(py);let sxx=0,syy=0,sxy=0;for(let i=0;i<n;i++){const dx=px[i]-mxp,dy=py[i]-myp;sxx+=dx*dx;syy+=dy*dy;sxy+=dx*dy}sxx/=n-1;syy/=n-1;sxy/=n-1;const tr=sxx+syy,dt=sxx*syy-sxy*sxy,disc=Math.sqrt(Math.max(0,tr*tr/4-dt)),l1=tr/2+disc,l2=tr/2-disc;if(l2>1e-6){const K=1.04*Math.sqrt(Math.max(...px.map((x,i)=>{const dx=x-mxp,dy=py[i]-myp;return(syy*dx*dx-2*sxy*dx*dy+sxx*dy*dy)/dt}))),ang=0.5*Math.atan2(2*sxy,sxx-syy)*180/Math.PI;ellipse=true;s+='<ellipse cx="'+mxp.toFixed(1)+'" cy="'+myp.toFixed(1)+'" rx="'+(K*Math.sqrt(l1)).toFixed(1)+'" ry="'+(K*Math.sqrt(l2)).toFixed(1)+'" transform="rotate('+ang.toFixed(1)+' '+mxp.toFixed(1)+' '+myp.toFixed(1)+')" fill="var(--acc)" fill-opacity=".07" stroke="var(--acc)" stroke-width="2"/>'}}
 let good=0;
 for(const p of P){
  if(p.onTarget)good++;
  const offset=p.o===0?'on the target line':Math.round(Math.abs(p.o))+' yd '+(p.o>0?R:Lf)+' of target';
  const tip='Shot '+p.shotNo+' · '+(p.shape||'Shape unavailable')+'. '+(p.onTarget?'On target':'Outside target')+'. Carry '+Math.round(p.c)+' yd, '+offset+'.';
  s+='<circle cx="'+X(hand==='left'?-p.o:p.o)+'" cy="'+Y(p.c)+'" r="6" fill="var('+(p.onTarget?'--acc':'--warn')+')" fill-opacity=".85" style="cursor:pointer" data-t="'+esc(tip)+'" role="button" tabindex="0" aria-label="'+esc(tip)+'" onclick="dtip(this.dataset.t)" onfocus="dtip(this.dataset.t)" onmouseenter="dtip(this.dataset.t)"><title>'+tip+'</title></circle>';
 }
 s+='</svg>';
 el.innerHTML='<p style="text-align:center;font-size:18px;font-weight:700;margin:0 0 8px;color:var(--acc)">'+good+' of '+P.length+' shots landed on target</p>'+s+'<p class="mut" style="text-align:center;margin:8px 0 0"><span style="color:var(--acc)">\u25cf</span> on target '+good+' &nbsp; <span style="color:var(--warn)">\u25cf</span> missed '+(P.length-good)+'</p><p class="mut" style="text-align:center;font-size:13px;margin:4px 0 0"><span style="display:inline-block;width:14px;height:10px;background:var(--acc);opacity:.3;vertical-align:middle;border-radius:2px"></span> Shaded zone = plus or minus 5% of the carry distance of each shot, so it gets wider the farther the ball flies (about \u00b1'+(w).toFixed(1)+' yd at your average carry of '+Math.round(avgC)+' yd)</p>'+(ellipse?'<p class="mut" style="text-align:center;font-size:13px;margin:4px 0 0"><span style="display:inline-block;width:16px;height:10px;border:2px solid var(--acc);border-radius:50%;vertical-align:middle"></span> Oval = the area that holds all of your shots. The smaller the oval, the tighter your group.</p>':'')+'<p id="dtip" aria-live="polite" style="text-align:center;font-size:14px;min-height:42px;margin:8px 0 0">Tap any shot to view its measurements.</p>'}
function outcomeSettings(){
 return {
  minimum:CONSISTENCY_RULES.minimum,heightMinimum:CONSISTENCY_RULES.heightMinimum,
  carryFraction:CONSISTENCY_RULES.carryFraction,landingFraction:ACCURACY_LIMITS.landingFraction,
  startBoundary:PATTERN_LIMITS.startDegrees,curveBoundary:PATTERN_LIMITS.spinAxisDegrees,
  goalMatchRate:GOAL_MATCH_RATE,evaluateConsistency,driverSmashReference:SMASHREF.drv,
  intent:{shape:mode==='specific'?shape:null,height:mode==='specific'?({low:'low',mid:'medium',high:'high'}[traj]??null):null},
 };
}
function outcomeInputs(){
 return CALC.map(official=>{
  const shots=clubShots(official.club);
  const speed=official.diagnosticSpeed.mean;
  const rows=shots.map((shot,index)=>{
   const id=shot.analysisId??(String(shot.shot_no??index+1)+'|'+BALL_OUTCOME_FIELDS.map(field=>shot[field]??'').join(','));
   const heightBand=apexRange(cat(official.club),num(shot.club_speed)??speed);
   return {...shot,id,heightBand,heightClass:apexClass(num(shot.apex),heightBand),
    pattern:official.pattern.readings[index],officialAccuracy:evaluateShotAccuracy(shot).status};
  });
  return {club:official.club,clubCategory:cat(official.club),official,rows};
 });
}
function analyzeCsvReport(text){
 const {shots,duplicates}=window.PriorityCsv.prepareCsv(text,{parseCsv,prepareShots,csvField});
 if(!shots.length)throw new Error('No shot data was found in the CSV.');
 const identities=new Map();
 for(const shot of shots){
  const sourceId=String(shot.shot_no)+'|'+JSON.stringify([shot.club,SHOT_FIELDS.map(field=>shot[field]??null),
   shot.curve,shot.curveSource,shot.offlineSource,shot.untrusted,shot.curveConflict]);
  const occurrence=(identities.get(sourceId)??0)+1;
  identities.set(sourceId,occurrence);
  shot.analysisId=sourceId+'|'+occurrence;
 }
 knowledge(shots);
 const clubs=outcomeInputs(),settings=outcomeSettings();
 const assessed=window.Phase3A.assess(clubs,settings);
 const physicsInputs=window.PriorityCsv.physicsShots(clubs,hand,clubs.map(({club,clubCategory})=>({
  club,clubClass:clubCategory,wedge:radCat(club)==='wedge',
 })),radCat);
 const observed=window.PhysicsReverseInference.analyze({shots:physicsInputs}).observations;
 const byId=new Map(observed.map(shot=>[shot.shotId,shot]));
 const ballFlight=clubs.map(club=>window.ShotModel.assessBallFlight(club,byId,window.Phase3A.lateralEvidence));
 const detected=clubs.map((club,index)=>window.Phase3A.detectProblems(club,
  assessed.clubs.find(group=>group.club===club.club),ballFlight[index],byId,settings));
 return window.AnalysisReport.build({
  assessed,clubs,duplicates,shotCount:shots.length,readingFlags,landingPassRate:ACCURACY_LIMITS.passRate,
  goalMatchRate:settings.goalMatchRate,physicsInputs,observed,ballFlight,detected,
  measurements:Object.fromEntries(clubs.map(({official})=>[official.club,measurementFacts(official)])),
  technical:Object.fromEntries(clubs.map(group=>[group.club,coachingMeasurements(group,byId)])),
  context:{handedness:hand,level,selectedClub:club,intent:settings.intent},
 });
}
window.GolfAnalysis=Object.freeze({analyzeCsv:analyzeCsvReport});

function phase3aSteps(){
 return [['Assessing ball flight','Direction, height and distance'],
  ['Checking your measurements','Average positions and shot-to-shot consistency'],
  ['Choosing your next-session focus','A practical goal based on your readings']];
}
function drawAnalysis(model,duplicates=0){
 drawAvail();drawDisp2();flightCards2();
 drawCons5($('measurement-cards'),$('other-measurements'));
 $('other-measurements').open=true;
 $('more-impact').open=false;
 $('limits').querySelectorAll('details').forEach(detail=>detail.open=false);
 $('glossary').open=false;
 $('session-context').textContent=(model.clubs.length>1?'Your clubs':model.clubs[0]?.club||'Your club')
  +' · '+model.shotCount+' shots · '+reportModeLabel();
 window.PlayerReport.render(model,{get:$,copy:reportCopyHtml,esc,duplicates,
  decorate:()=>window.LANG_GET?.()==='zh'?window.__zhDeco($('p2')):decorate($('p2'))});
}
document.querySelectorAll('.lv button').forEach(b=>b.onclick=()=>{level=b.dataset.l;document.querySelectorAll('.lv button').forEach(x=>x.setAttribute('aria-pressed',String(x===b)));render()});
const glossaryGroups=[
 ['Ball flight', /^(carry|carry side|apex|height|launch|spin axis|spin rate|curve|landing|offline|total|push|pull|draw|fade|hook|slice)/],
 ['Impact factors', /^(club path|club speed|face|attack angle|dynamic loft|dynamic lie|strike|smash|spin loft|impact|ball speed|centered)/],
 ['Swing geometry', /^(swing|low point)/],
 ['Understanding results', /./],
];
const glossaryKeys=new Set(Object.keys(GL).sort((a,b)=>GL[a][0].localeCompare(GL[b][0])));
$('gl-list').innerHTML=glossaryGroups.map(([title,match])=>{
 const keys=[...glossaryKeys].filter(key=>match.test(key));
 keys.forEach(key=>glossaryKeys.delete(key));
 return keys.length?'<section><h4>'+title+'</h4>'+keys.map(k=>'<button class="term" type="button" data-k="'+k+'">'+esc(GL[k][0])+'</button>').join('')+'</section>':'';
}).join('');
render();
