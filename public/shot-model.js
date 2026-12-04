(function(root){
  'use strict';

  /* The graph keeps physics and coaching hypotheses separate. A measured edge
     can support a diagnosis; it does not, by itself, prove a swing cause. */
  const GRAPH=Object.freeze([
    {from:['face_angle'],to:'launch_dir',kind:'physics',label:'Face angle strongly influences start direction'},
    {from:['face_angle','path'],to:'f2p',kind:'derived',label:'Face to path is face angle relative to club path'},
    {from:['f2p'],to:'spin_axis',kind:'physics',label:'Face to path strongly influences curve'},
    {from:['dyn_loft','aoa'],to:'spin_loft',kind:'derived',label:'Spin loft is dynamic loft relative to attack angle'},
    {from:['dyn_loft','aoa','spin_loft'],to:'apex',kind:'physics',label:'Delivery helps set launch, spin and peak height'},
    {from:['club_speed','impact_offset','impact_height'],to:'ball_speed',kind:'physics',label:'Speed and contact influence ball speed'},
    {from:['ball_speed','launch','spin'],to:'carry',kind:'physics',label:'Ball speed, launch and spin influence carry'},
    {from:['impact_offset','impact_height'],to:'launch_spin_modifier',kind:'physics',label:'Strike location can modify launch and spin'},
    {from:['low_point'],to:'contact_delivery',kind:'hypothesis',label:'Low point can be a delivery clue for iron contact'},
    {from:['swing_dir','swing_plane','swing_radius'],to:'impact_delivery',kind:'hypothesis',label:'Swing geometry can support a delivery diagnosis'}
  ]);

  const CONSISTENCY_RULES=Object.freeze({
   version:3,
   minimum:4,
   heightMinimum:5,
   carryFraction:.05,
   heightRangeToleranceYd:Object.freeze({beg:6,high:6,mid:6,low:4,tour:3,unk:6}),
   radiusToleranceIn:Object.freeze({wedge:.75,short:1,mid:1,other:1.3}),
   tiers:Object.freeze(Object.fromEntries(Object.entries({
    face:[8.4,6,3.75,2.25,1.2],path:[10.5,7.5,4.5,2.75,2],aoa:[5.6,4,3,1.5,.75],
    dl:[6.3,4.5,3,1.3,.6],speed:[7,5,3.5,2.5,1.5],ctr:[28,20,15,8,4],
    ctr_axis:[19.8,14.1,10.6,5.7,2.8],dir:[8,5.5,4,3,2],lp:[5.5,4,3,1.75,.75],
    plane:[7,5,3.5,2.5,1.5],f2p:[4.9,3.5,2.5,1.5,1],sl:[6.3,4.5,3,2,1.5],
    cv:[8,6,4,3,2],lat:[10,8,6,4,3],
   }).map(([key,limits])=>[key,Object.freeze(limits)]))),
  });

  function decimalParts(value){
    const [mantissa,exponent='0']=String(value).split('e');
    const [whole,fraction='']=mantissa.split('.');
    return {coefficient:BigInt(whole+fraction),places:fraction.length-Number(exponent)};
  }
  const scaledDecimal=(part,places)=>part.coefficient*10n**BigInt(places-part.places);
  const decimalNumber=(coefficient,places)=>Number(coefficient+'e'+(-places));
  const absInteger=value=>value<0n?-value:value;

  function evaluateConsistency(observations,{method='MEAN_BAND',tolerance=null,fraction=null,reference,minimum=CONSISTENCY_RULES.minimum}={}){
    const useRange=method==='TOTAL_RANGE';
    if(!useRange&&method!=='MEAN_BAND')throw new RangeError('Unknown consistency method: '+method);
    const values=observations.filter(Number.isFinite).sort((a,b)=>a-b);
    const count=values.length,min=values[0]??null,max=values[count-1]??null;
    const fixed=useRange||fraction==null;
    const fromOwnMean=!fixed&&reference===undefined;
    const configured=fixed
      ?Number.isFinite(tolerance)&&tolerance>=0
      :Number.isFinite(fraction)&&fraction>=0&&(fromOwnMean||Number.isFinite(reference));
    const result={version:CONSISTENCY_RULES.version,method,status:'INSUFFICIENT_DATA',count,minimum,mean:null,min,max,
      maxDeviation:null,tolerance:fixed&&configured?tolerance:null,lower:null,upper:null,inside:null};
    if(useRange)result.observedRange=null;
    if(!count)return result;

    // Compare decimal values without floating-point rounding at the boundary.
    const base=fixed?tolerance:fromOwnMean?null:reference;
    const baseParts=configured&&base!=null?decimalParts(base):null;
    const parts=values.map(decimalParts);
    const places=parts.reduce((scale,part)=>Math.max(scale,part.places),baseParts?.places??0);
    const integers=parts.map(part=>scaledDecimal(part,places));
    const sum=integers.reduce((total,value)=>total+value,0n);
    const denominator=BigInt(count);
    result.mean=decimalNumber(sum,places)/count;
    if(useRange){
      const range=integers[count-1]-integers[0];
      result.observedRange=decimalNumber(range,places);
      if(configured&&count>=minimum)result.status=range<=scaledDecimal(baseParts,places)?'PASS':'FAIL';
      return result;
    }

    // Multiplying by the count avoids rounding the mean before the comparison.
    const deviation=value=>absInteger(value*denominator-sum);
    const lowEdge=deviation(integers[0]),highEdge=deviation(integers[count-1]);
    if(count>=minimum)result.maxDeviation=decimalNumber(lowEdge>highEdge?lowEdge:highEdge,places)/count;
    if(!configured)return result;

    let limit=baseParts?scaledDecimal(baseParts,places)*denominator:0n;
    let multiplier=1n,bandPlaces=places;
    if(!fixed){
      const rate=decimalParts(fraction),ratePlaces=Math.max(0,rate.places);
      const referenceNumerator=fromOwnMean?sum:limit;
      multiplier=10n**BigInt(ratePlaces);
      bandPlaces+=ratePlaces;
      limit=absInteger(referenceNumerator)*scaledDecimal(rate,ratePlaces);
    }
    result.tolerance=decimalNumber(limit,bandPlaces)/count;
    result.lower=decimalNumber(sum*multiplier-limit,bandPlaces)/count;
    result.upper=decimalNumber(sum*multiplier+limit,bandPlaces)/count;
    if(count>=minimum){
      result.inside=integers.filter(value=>deviation(value)*multiplier<=limit).length;
      result.status=result.inside===count?'PASS':'FAIL';
    }
    return result;
  }

  function describeVariation(samples, unit) {
    const values = samples.map(sample => sample.value);
    const { count, minimum, mean, min, max, maxDeviation } = evaluateConsistency(values);
    const { observedRange } = evaluateConsistency(values, { method: 'TOTAL_RANGE' });
    return { status: count >= minimum ? 'DESCRIPTIVE' : 'INSUFFICIENT_DATA', unit, count, minimum,
      mean, min, max, maxDeviation, observedRange, samples };
  }

  function describeDirections(samples) {
    const counts = { negative: 0, neutral: 0, positive: 0 };
    for (const { side } of samples) counts[side < 0 ? 'negative' : side > 0 ? 'positive' : 'neutral']++;
    return { status: samples.length >= CONSISTENCY_RULES.minimum ? 'DESCRIPTIVE' : 'INSUFFICIENT_DATA',
      count: samples.length, minimum: CONSISTENCY_RULES.minimum, counts, samples };
  }

  // The existing CSV adapter resolves units, frames and suspect readings. Allow
  // legacy Spin Axis for description in the app's convention when a source
  // convention is absent; leave the stricter V2-A comparison gate in place.
  function flightReading(row, observed, field, key) {
    const reading = observed?.readings[key];
    if (!Number.isFinite(row[field]) || !reading) return null;
    if (reading.value != null) return reading;
    const source = row.v2Csv?.readings[key];
    return key === 'spinAxis' && reading.reported.quality === 'UNVERIFIED_CONVENTION'
      && source && !source.convention && (!source.quality || source.quality === 'valid')
      && (!source.sourceFrame || source.sourceFrame === 'physical')
      && reading.reported.unit === 'deg' && Math.abs(row[field]) <= 90
      && !row.untrusted?.includes(field) && !row.evidenceUntrusted?.includes(field) ? reading : null;
  }

  function describeFlightField(rows, observed, settings) {
    const { field, key, unit, references, valid = () => true } = settings;
    const samples = rows.flatMap(row => {
      const shot = observed.get(row.id);
      const reading = flightReading(row, shot, field, key);
      if (!reading || !valid(row[field])) return [];
      const context = Object.fromEntries(references.map(([name]) => [name, shot.readings[name] ?? null]));
      return [{ shotId: row.id, value: row[field], reported: reading.reported, context }];
    });
    return describeVariation(samples, unit);
  }

  function describeCurve(rows, observed, lateralEvidence) {
    const byMethod = { DIRECT_CURVE: [], BEND_PROXY: [] };
    for (const row of rows) {
      const shot = observed.get(row.id);
      // Select the existing curve reading or proxy, withholding only unfit
      // proxy inputs in this audit. The original row and official check stay intact.
      const evidence = lateralEvidence({ ...row,
        carry: flightReading(row, shot, 'carry', 'carry') ? row.carry : null,
        offline: flightReading(row, shot, 'offline', 'offline') ? row.offline : null,
        launch_dir: flightReading(row, shot, 'launch_dir', 'launchDirection') ? row.launch_dir : null,
      });
      if (evidence && Number.isFinite(evidence.value)) {
        byMethod[evidence.method].push({ shotId: row.id, value: evidence.value, landingStatus: row.officialAccuracy });
      }
    }
    return {
      direction: Object.fromEntries(Object.entries(byMethod).map(([method, samples]) => [method,
        describeDirections(samples.map(({ shotId, value }) => ({ shotId, value, side: Math.sign(value) })))])),
      magnitude: Object.fromEntries(Object.entries(byMethod).map(([method, samples]) => [method,
        describeVariation(samples.map(sample => ({ ...sample, value: Math.abs(sample.value) })), 'yd')])),
    };
  }

  function assessBallFlight(club, observed, lateralEvidence) {
    const { official, rows } = club;
    const { consistency } = official;
    const launchReferences = [['dynamicLoft', 'dyn_loft'], ['attackAngle', 'aoa'], ['strikeHeight', 'impact_height']];
    const axisReferences = [['faceToPath', 'face_to_path'], ['spinLoft', 'spin_loft'], ['strikeOffset', 'impact_offset']];
    const spinReferences = [['spinLoft', 'spin_loft'], ['clubSpeed', 'club_speed'], ['strikeHeight', 'impact_height']];
    const supportingChecks = references => Object.fromEntries(references.map(([name, check]) => [name, consistency[check]]));
    const launch = describeFlightField(rows, observed, { field: 'launch', key: 'launchAngle', unit: 'deg', references: launchReferences });
    const axis = describeFlightField(rows, observed, { field: 'spin_axis', key: 'spinAxis', unit: 'deg', references: axisReferences });
    const spin = describeFlightField(rows, observed, { field: 'spin', key: 'spinRate', unit: 'rpm', references: spinReferences,
      valid: value => value >= 0 });
    const byId = new Map(rows.map(row => [row.id, row]));
    const curve = describeCurve(rows, observed, lateralEvidence);
    return {
      club: club.club, frame: 'app_normalized',
      directional: {
        startLine: consistency.launch_dir,
        curveDirection: curve.direction,
        curveMagnitude: curve.magnitude,
        landingDirection: { consistency: consistency.offline, accuracy: official.accuracy },
        spinAxis: {
          signed: axis,
          direction: describeDirections(axis.samples.map(({ shotId }) => ({ shotId, side: byId.get(shotId).pattern.curveSide }))),
          magnitude: describeVariation(axis.samples.map(({ shotId, value }) => ({ shotId, value: Math.abs(value) })), 'deg'),
          supportingChecks: supportingChecks(axisReferences),
          // Reuse the existing V2-A result. Only a comparable calculation is
          // exposed here; modeled tilt is never a substitute for Spin Axis.
          dPlaneComparisons: axis.samples.flatMap(({ shotId }) => {
            const comparison = observed.get(shotId).residuals.spinAxis;
            return comparison.status === 'COMPARABLE' ? [{ shotId, frame: 'physical', ...comparison }] : [];
          }),
        },
      },
      heightAndDistance: {
        launchAngle: { ...launch, supportingChecks: supportingChecks(launchReferences) },
        ballSpeed: consistency.ball_speed,
        spinRate: { ...spin, supportingChecks: supportingChecks(spinReferences) },
        apex: consistency.apex,
        carryDistance: consistency.carry,
      },
    };
  }

  const n=v=>{const x=Number(v);return v==null||v===''||!Number.isFinite(x)?null:x};
  const values=(shots,key)=>shots.map(s=>n(s[key])).filter(v=>v!=null);
  const median=a=>{if(!a.length)return null;const s=[...a].sort((x,y)=>x-y),m=Math.floor(s.length/2);return s.length%2?s[m]:(s[m-1]+s[m])/2};
  const mad=a=>{const m=median(a);return m==null?null:median(a.map(v=>Math.abs(v-m)))};
  const round=(v,d=1)=>{const p=10**d;return Math.round(v*p)/p};
  const shotNumber=(s,i)=>n(s.shot_no)??i+1;
  const zoneText=(offset,height)=>{
    const parts=[];
    if(offset!=null&&Math.abs(offset)>=1)parts.push(round(Math.abs(offset))+' mm '+(offset>0?'toe':'heel'));
    if(height!=null&&Math.abs(height)>=1)parts.push(round(Math.abs(height))+' mm '+(height>0?'high':'low'));
    return parts.join(' and ');
  };

  function deriveShot(shot,index){
    const face=n(shot.face_angle),path=n(shot.path),loft=n(shot.dyn_loft),aoa=n(shot.aoa),offset=n(shot.impact_offset),height=n(shot.impact_height);
    const carry=n(shot.carry),offline=n(shot.offline);
    return Object.freeze({...shot,
      shot_no:shotNumber(shot,index),
      dplane_f2p:n(shot.f2p)??(face!=null&&path!=null?face-path:null),
      dplane_spin_loft:n(shot.spin_loft)??(loft!=null&&aoa!=null?loft-aoa:null),
      strike_distance_mm:offset==null&&height==null?null:Math.hypot(offset||0,height||0),
      finish_pct:carry>0&&offline!=null?offline/carry*100:null
    });
  }

  function heightExample(shots){
    const complete=shots.filter(s=>n(s.apex)!=null);
    if(complete.length<5)return null;
    const centre=median(values(complete,'apex'));
    const shot=[...complete].sort((a,b)=>Math.abs(n(b.apex)-centre)-Math.abs(n(a.apex)-centre))[0];
    const bits=[];
    if(n(shot.dyn_loft)!=null)bits.push('dynamic loft was '+round(n(shot.dyn_loft))+'°');
    if(n(shot.launch)!=null)bits.push('launch was '+round(n(shot.launch))+'°');
    if(n(shot.spin)!=null)bits.push('spin was '+Math.round(n(shot.spin))+' rpm');
    if(n(shot.landing_angle)!=null)bits.push('landing angle was '+round(n(shot.landing_angle))+'°');
    const direction=n(shot.apex)<=centre?'lowest':'highest';
    return Object.freeze({shot:shot.shot_no,apex:n(shot.apex),direction,
      copyId:'example.height', loft:n(shot.dyn_loft)==null?null:round(n(shot.dyn_loft)),launch:n(shot.launch)==null?null:round(n(shot.launch)),
      spin:n(shot.spin)==null?null:Math.round(n(shot.spin)),landing:n(shot.landing_angle)==null?null:round(n(shot.landing_angle)),
      text:'Shot '+shot.shot_no+' had the '+direction+' flight at '+round(n(shot.apex))+' ft.'+(bits.length?' On the same shot, '+bits.join(', ').replace(/, ([^,]*)$/, ' and $1')+'.':'')});
  }

  function contactExample(shots,zone){
    const located=shots.filter(s=>n(s.impact_offset)!=null||n(s.impact_height)!=null);
    if(located.length<5)return null;
    const med={speed:median(values(shots,'club_speed')),ball:median(values(shots,'ball_speed')),carry:median(values(shots,'carry')),smash:median(values(shots,'smash'))};
    const spread={speed:mad(values(shots,'club_speed')),ball:mad(values(shots,'ball_speed')),carry:mad(values(shots,'carry')),smash:mad(values(shots,'smash'))};
    const scored=located.map(shot=>{
      const speed=n(shot.club_speed),ball=n(shot.ball_speed),carry=n(shot.carry),smash=n(shot.smash),distance=n(shot.strike_distance_mm);
      const normalSpeed=speed!=null&&med.speed!=null&&Math.abs(speed-med.speed)<=Math.max(2.5,2*(spread.speed||0));
      const losses=[];
      if(ball!=null&&med.ball!=null&&ball<=med.ball-Math.max(3,2*(spread.ball||0)))losses.push('ball speed');
      if(carry!=null&&med.carry!=null&&carry<=med.carry-Math.max(5,2*(spread.carry||0)))losses.push('carry');
      if(smash!=null&&med.smash!=null&&smash<=med.smash-Math.max(.04,2*(spread.smash||0)))losses.push('smash');
      return{shot,normalSpeed,losses,distance:distance||0,score:(normalSpeed?4:0)+losses.length*5+Math.min((distance||0)/5,5)};
    }).filter(item=>item.normalSpeed&&item.losses.length>=2&&item.distance>=10)
      .sort((a,b)=>b.score-a.score||a.shot.shot_no-b.shot.shot_no);
    const best=scored[0];
    if(!best)return null;
    if(zone&&scored.length===1){
      const minimum=Math.max(3,Math.ceil(located.length/2));
      const repeated=[['impact_offset',zone.x],['impact_height',zone.y]].some(([key,[min,max]])=>{
        const value=n(best.shot[key]),positions=values(located,key);
        if(value==null||positions.length<5)return false;
        return value<min?positions.filter(position=>position<min).length>=minimum
          :value>max&&positions.filter(position=>position>max).length>=minimum;
      });
      if(!repeated)return null;
    }
    const s=best.shot,position=zoneText(n(s.impact_offset),n(s.impact_height)),out=[];
    if(n(s.ball_speed)!=null)out.push('ball speed '+round(n(s.ball_speed))+' mph');
    if(n(s.smash)!=null)out.push('smash '+round(n(s.smash),2));
    if(n(s.carry)!=null)out.push('carry '+round(n(s.carry))+' yd');
    return Object.freeze({shot:s.shot_no,position,losses:Object.freeze(best.losses),normalSpeed:true,
      copyId:'example.contact',offset:n(s.impact_offset)==null?null:round(n(s.impact_offset)),height:n(s.impact_height)==null?null:round(n(s.impact_height)),
      ballSpeed:n(s.ball_speed)==null?null:round(n(s.ball_speed)),smash:n(s.smash)==null?null:round(n(s.smash),2),carry:n(s.carry)==null?null:round(n(s.carry)),
      text:'Shot '+s.shot_no+' was '+position+'. With club speed near your normal range, it also produced '+out.join(', ').replace(/, ([^,]*)$/, ' and ' + '$1')+'.'});
  }

  function curveExample(shots){
    const complete=shots.filter(s=>n(s.spin_axis)!=null&&n(s.dplane_f2p)!=null);
    if(complete.length<5)return null;
    const centre=median(values(complete,'spin_axis'));
    const shot=[...complete].sort((a,b)=>Math.abs(n(b.spin_axis)-centre)-Math.abs(n(a.spin_axis)-centre))[0];
    return Object.freeze({shot:shot.shot_no,copyId:'example.curve',axis:round(n(shot.spin_axis)),faceToPath:round(n(shot.dplane_f2p)),
      text:'Shot '+shot.shot_no+' had spin axis '+round(n(shot.spin_axis))+'°; on the same shot, face to path was '+round(n(shot.dplane_f2p))+'°.'});
  }

  function startExample(shots){
    const complete=shots.filter(s=>n(s.launch_dir)!=null&&n(s.face_angle)!=null);
    if(complete.length<5)return null;
    const centre=median(values(complete,'launch_dir'));
    const shot=[...complete].sort((a,b)=>Math.abs(n(b.launch_dir)-centre)-Math.abs(n(a.launch_dir)-centre))[0];
    return Object.freeze({shot:shot.shot_no,copyId:'example.start',launch:round(n(shot.launch_dir)),face:round(n(shot.face_angle)),
      text:'Shot '+shot.shot_no+' started '+round(Math.abs(n(shot.launch_dir)))+'° '+(n(shot.launch_dir)>0?'right':'left')+'; on the same shot, face angle was '+round(n(shot.face_angle))+'°.'});
  }

  function metric(shots,key,minimum){
    const list=values(shots,key),centre=median(list),spread=mad(list);
    return{key,centre,spread,cutoff:Math.max(minimum,2.5*(spread||0)),count:list.length};
  }

  function sessionMetrics(shots){
    return{
      apex:metric(shots,'apex',6),launch:metric(shots,'launch',3),landing:metric(shots,'landing_angle',4),
      spin:metric(shots,'spin',500),carry:metric(shots,'carry',5),ball:metric(shots,'ball_speed',3),
      smash:metric(shots,'smash',.035),axis:metric(shots,'spin_axis',5),start:metric(shots,'launch_dir',2),
      finish:metric(shots,'finish_pct',5),clubSpeed:metric(shots,'club_speed',2.5),loft:metric(shots,'dyn_loft',2.5),spinLoft:metric(shots,'dplane_spin_loft',2.5)
    };
  }

  function isOutside(shot,stat,direction){
    const value=n(shot[stat.key]);
    if(value==null||stat.centre==null||stat.count<5)return false;
    return direction==='low'?value<stat.centre-stat.cutoff:value>stat.centre+stat.cutoff;
  }

  const EVENT_COPY=Object.freeze({
    low_flight:{one:'One costly low-flight miss',emerging:'Low-flight misses are emerging',repeat:'Low-flight misses keep repeating'},
    high_flight:{one:'One unusually high-flight miss',emerging:'High-flight misses are emerging',repeat:'High-flight misses keep repeating'},
    short_carry:{one:'One costly short-carry miss',emerging:'Short-carry misses are emerging',repeat:'Short-carry misses keep repeating'},
    right_curve:{one:'One big right-curve miss',emerging:'Right-curve misses are emerging',repeat:'Right-curve misses keep repeating'},
    left_curve:{one:'One big left-curve miss',emerging:'Left-curve misses are emerging',repeat:'Left-curve misses keep repeating'},
    right_finish:{one:'One big right miss',emerging:'Right misses are emerging',repeat:'Right misses keep repeating'},
    left_finish:{one:'One big left miss',emerging:'Left misses are emerging',repeat:'Left misses keep repeating'},
    start_right:{one:'One right-start miss',emerging:'Right-start misses are emerging',repeat:'Shots keep starting right'},
    start_left:{one:'One left-start miss',emerging:'Left-start misses are emerging',repeat:'Shots keep starting left'},
    speed_loss:{one:'One costly ball-speed loss',emerging:'Ball-speed losses are emerging',repeat:'Ball-speed losses keep repeating'}
  });

  function eventState(count){
    if(count===1)return'one_shot';
    if(count===2)return'emerging';
    return'repeatable';
  }

  function eventTitle(type,state){
    const copy=EVENT_COPY[type];
    return state==='one_shot'?copy.one:state==='emerging'?copy.emerging:copy.repeat;
  }

  function naturalList(items){
    if(items.length<2)return items[0]||'';
    if(items.length===2)return items[0]+' and '+items[1];
    return items.slice(0,-1).join(', ')+', and '+items.at(-1);
  }

  function flightResultDescription(type,signals){
    const phrases={
      low_flight:{'peak height':'a lower peak',launch:'a lower launch angle',spin:'less spin','landing angle':'a flatter landing angle',carry:'shorter carry'},
      high_flight:{'peak height':'a higher peak',launch:'a higher launch angle',spin:'more spin','landing angle':'a steeper landing angle'}
    };
    const details=(signals||[]).map(signal=>phrases[type][signal]).filter(Boolean);
    return details.length?'Compared with your usual shots, this one had '+naturalList(details)+'.':'';
  }

  function eventDescription(type,signals){
    if(type==='low_flight'||type==='high_flight')return flightResultDescription(type,signals);
    if(type==='short_carry')return'This shot lost meaningful carry compared with your usual result.';
    if(type==='right_curve'||type==='left_curve')return'The shot curved strongly and finished on the same side.';
    if(type==='right_finish'||type==='left_finish')return'The shot finished well outside the target zone.';
    if(type==='start_right'||type==='start_left')return'The ball started well away from the target line and finished outside the target zone.';
    return'Ball speed dropped even though club speed stayed near your normal range.';
  }

  function shotEvent(shot,stats){
    const low={apex:isOutside(shot,stats.apex,'low'),launch:isOutside(shot,stats.launch,'low'),landing:isOutside(shot,stats.landing,'low'),spin:isOutside(shot,stats.spin,'low'),carry:isOutside(shot,stats.carry,'low'),ball:isOutside(shot,stats.ball,'low'),smash:isOutside(shot,stats.smash,'low')};
    const high={apex:isOutside(shot,stats.apex,'high'),launch:isOutside(shot,stats.launch,'high'),landing:isOutside(shot,stats.landing,'high'),spin:isOutside(shot,stats.spin,'high')};
    const rightCurve=isOutside(shot,stats.axis,'high')&&n(shot.finish_pct)>5,leftCurve=isOutside(shot,stats.axis,'low')&&n(shot.finish_pct)<-5;
    const rightFinish=n(shot.finish_pct)>7,leftFinish=n(shot.finish_pct)<-7;
    const startRight=isOutside(shot,stats.start,'high')&&n(shot.finish_pct)>5,startLeft=isOutside(shot,stats.start,'low')&&n(shot.finish_pct)<-5;
    const speedNormal=n(shot.club_speed)!=null&&stats.clubSpeed.centre!=null&&Math.abs(n(shot.club_speed)-stats.clubSpeed.centre)<=Math.max(3,2*(stats.clubSpeed.spread||0));
    let type=null,signals=[];
    if(low.apex&&[low.launch,low.landing,low.spin].filter(Boolean).length>=1){type='low_flight';signals=['peak height',low.launch&&'launch',low.spin&&'spin',low.landing&&'landing angle',low.carry&&'carry'].filter(Boolean)}
    else if(high.apex&&[high.launch,high.landing,high.spin].filter(Boolean).length>=1){type='high_flight';signals=['peak height',high.launch&&'launch',high.spin&&'spin',high.landing&&'landing angle'].filter(Boolean)}
    else if(low.carry&&[low.ball,low.apex,low.launch,low.spin,low.smash].filter(Boolean).length>=1){type='short_carry';signals=['carry',low.ball&&'ball speed',low.smash&&'smash',low.apex&&'peak height'].filter(Boolean)}
    else if(rightCurve){type='right_curve';signals=['spin axis','finish direction']}
    else if(leftCurve){type='left_curve';signals=['spin axis','finish direction']}
    else if(startRight){type='start_right';signals=['start direction']}
    else if(startLeft){type='start_left';signals=['start direction']}
    else if(rightFinish){type='right_finish';signals=['finish direction']}
    else if(leftFinish){type='left_finish';signals=['finish direction']}
    else if(low.ball&&low.smash&&speedNormal){type='speed_loss';signals=['ball speed','smash']}
    if(!type)return null;

    const support=[];
    if(type==='low_flight'&&n(shot.impact_height)!=null&&n(shot.impact_height)<=-5){
      support.push('impact was '+round(Math.abs(n(shot.impact_height)))+' mm low on the face');
    }
    if((type==='low_flight'||type==='short_carry')&&isOutside(shot,stats.loft,'low'))support.push('dynamic loft was unusually low');
    if((type==='low_flight'||type==='short_carry')&&isOutside(shot,stats.spinLoft,'low'))support.push('spin loft was unusually low');
    if(type==='high_flight'&&isOutside(shot,stats.loft,'high'))support.push('dynamic loft was unusually high');
    if(type==='right_curve'&&n(shot.dplane_f2p)>0)support.push('face to path was open to the path');
    if(type==='left_curve'&&n(shot.dplane_f2p)<0)support.push('face to path was closed to the path');
    if(type==='start_right'&&n(shot.face_angle)>0)support.push('face angle pointed right');
    if(type==='start_left'&&n(shot.face_angle)<0)support.push('face angle pointed left');
    if((type==='right_finish'||type==='left_finish')&&n(shot.launch_dir)!=null)support.push('start direction and curve can both affect the finish');
    if(type==='speed_loss'&&n(shot.strike_distance_mm)>=10)support.push('the measured strike was away from face centre');

    const smash=n(shot.smash),strike=n(shot.strike_distance_mm),smashHigh=smash!=null&&stats.smash.centre!=null&&smash>=stats.smash.centre+Math.max(.03,1.5*(stats.smash.spread||0));
    const conflict=strike>=10&&smashHigh;
    const carryLoss=n(shot.carry)!=null&&stats.carry.centre!=null?Math.max(0,stats.carry.centre-n(shot.carry)):0;
    const score=signals.length*10+Math.min(carryLoss,20)+(Math.abs(n(shot.finish_pct)||0)>7?5:0);
    return{type,shot:shot.shot_no,signals,support,conflict,score,carry:n(shot.carry),carryLoss,finishPct:n(shot.finish_pct)};
  }

  // Isolated-event and practice eligibility retain their existing outcome criteria.
  // These gates do not set a metric's report consistency verdict.
  function heightPriorityProblem(heights,rangeTolerance,minimum=CONSISTENCY_RULES.heightMinimum){
    return heights.length>=minimum&&Math.max(...heights)-Math.min(...heights)>rangeTolerance;
  }

  function carryOutcomeProblem(shots){
    const carries=values(shots,'carry');
    const result=evaluateConsistency(carries,{fraction:CONSISTENCY_RULES.carryFraction});
    return result.inside!=null&&result.inside/result.count<.7;
  }

  function finishProblem(shots){
    const finishes=values(shots,'finish_pct');if(finishes.length<3)return false;
    return finishes.filter(value=>Math.abs(value)<=5).length/finishes.length<.7;
  }

  function eventProblem(type,shots,options){
    if(type==='low_flight'||type==='high_flight')return heightPriorityProblem(values(shots,'apex'),3*(options.heightRangeLimitYd??CONSISTENCY_RULES.heightRangeToleranceYd.unk));
    if(type==='short_carry'||type==='speed_loss')return carryOutcomeProblem(shots);
    if(type==='right_finish'||type==='left_finish')return finishProblem(shots);
    if(type==='right_curve'||type==='left_curve')return evaluateConsistency(values(shots,'dplane_f2p'),{tolerance:options.curveLimitDeg??CONSISTENCY_RULES.tiers.f2p[2]}).status==='FAIL';
    if(type==='start_right'||type==='start_left')return evaluateConsistency(values(shots,'launch_dir'),{tolerance:options.startLimitDeg??3}).status==='FAIL';
    return false;
  }

  function eventBaselineStable(type,items,shots,options){
    if(items.length!==1)return false;
    const excluded=new Set(items.map(item=>item.shot)),reduced=shots.filter(shot=>!excluded.has(shot.shot_no));
    if(reduced.length<5||eventProblem(type,reduced,options))return false;
    if(['start_right','start_left','right_curve','left_curve'].includes(type)&&finishProblem(reduced))return false;
    return true;
  }

  function eventDependency(type,items,shots,options){
    if(!eventBaselineStable(type,items,shots,options))return false;
    return eventProblem(type,shots,options);
  }

  function eventMeta(type,item,stats){
    if(type==='low_flight'||type==='high_flight'||type==='short_carry'){
      const carry=item.carry!=null?round(item.carry)+' yd carry':'';
      const loss=item.carryLoss>=1?Math.round(item.carryLoss)+' yd below your session median':'';
      return['Shot '+item.shot,carry,loss].filter(Boolean).join(' · ');
    }
    if(['right_curve','left_curve','right_finish','left_finish'].includes(type))return'Shot '+item.shot+' · finished '+round(Math.abs(item.finishPct))+'% '+(item.finishPct>0?'right':'left')+' of target';
    if(type==='start_right'||type==='start_left')return'Shot '+item.shot+' · unusual start direction';
    return'Shot '+item.shot+' · unusual ball-speed loss';
  }

  function eventCountMeta(type,count,total){
    const prefix=count+' of '+total+' shots';
    if(type==='low_flight')return prefix+' had unusually low flight';
    if(type==='high_flight')return prefix+' had unusually high flight';
    if(type==='short_carry')return prefix+' lost meaningful carry';
    if(type==='right_curve')return prefix+' curved right and missed right';
    if(type==='left_curve')return prefix+' curved left and missed left';
    if(type==='right_finish')return prefix+' finished right of target';
    if(type==='left_finish')return prefix+' finished left of target';
    if(type==='start_right')return prefix+' started right';
    if(type==='start_left')return prefix+' started left';
    return prefix+' lost ball speed';
  }

  function notableEvents(shots,options={}){
    if(shots.length<5)return[];
    const stats=sessionMetrics(shots),raw=shots.map(s=>shotEvent(s,stats)).filter(Boolean),groups=new Map();
    raw.forEach(event=>{if(!groups.has(event.type))groups.set(event.type,[]);groups.get(event.type).push(event)});
    return[...groups].filter(([type,items])=>eventBaselineStable(type,items,shots,options)).map(([type,items])=>{
      const state=eventState(items.length),primary=[...items].sort((a,b)=>b.score-a.score)[0],drivesPattern=eventDependency(type,items,shots,options);
      const support=[...new Set(items.flatMap(x=>x.support))],conflict=items.some(x=>x.conflict);
      const causeConfidence=support.length?(state==='repeatable'&&!conflict?'Clear':'Possible'):'Unclear';
      const cause=support.length?support.map((x,i)=>i?x:x.charAt(0).toUpperCase()+x.slice(1)).join('; ')+'.':'The exact cause is not clear from the measured club data.';
      const shotsLabel=items.length>1?eventCountMeta(type,items.length,shots.length):eventMeta(type,primary,stats);
      const title=type==='low_flight'&&state==='one_shot'&&!primary.signals.includes('carry')?'One unusually low shot':eventTitle(type,state);
      return Object.freeze({type,state,count:items.length,shots:Object.freeze(items.map(x=>x.shot)),title,meta:shotsLabel,description:eventDescription(type,primary.signals),
        note:state==='one_shot'?'Seen once in this session — watch whether it repeats.':state==='emerging'?'Seen twice in this session — this may be an emerging pattern.':'This result repeats often enough to treat as a pattern.',
        resultConfidence:primary.signals.length>=2?'Clear':'Mixed',causeConfidence,cause,conflict,conflictText:conflict?'The impact reading and smash factor do not fully agree, so the exact contact explanation is uncertain.':'',drivesPattern,score:Math.max(...items.map(x=>x.score))});
    }).filter(event=>event.state!=='repeatable').sort((a,b)=>b.score-a.score).slice(0,1);
  }

  function analyzeClub(club,source,options){
    const shots=source.map(deriveShot),located=shots.filter(s=>n(s.impact_offset)!=null||n(s.impact_height)!=null).length;
    const contact=contactExample(shots,options.strikeZone?.(club)),coverage=shots.length?located/shots.length:0,notable=notableEvents(shots,options).map(event=>Object.freeze({...event,club}));
    return Object.freeze({club,shots:Object.freeze(shots),graph:GRAPH,
      examples:Object.freeze({height:heightExample(shots),contact,curve:curveExample(shots),start:startExample(shots)}),
      notable:Object.freeze(notable),
      strike:Object.freeze({measured:located,total:shots.length,coverage,priority:!!contact&&coverage>=.5,
        confidence:contact?(coverage>=.8?'high':coverage>=.5?'medium':'low'):'low'})});
  }

  function analyzeSession(source,options={}){
    const groups=new Map();
    (source||[]).forEach(s=>{const club=String(s.club||'Unknown').trim()||'Unknown';if(!groups.has(club))groups.set(club,[]);groups.get(club).push(s)});
    return Object.freeze([...groups].map(([club,shots])=>analyzeClub(club,shots,options)));
  }

  root.ShotModel=Object.freeze({GRAPH,CONSISTENCY_RULES,evaluateConsistency,assessBallFlight,heightPriorityProblem,analyzeSession,deriveShot,median,mad,notableEvents});
})(typeof window!=='undefined'?window:globalThis);
