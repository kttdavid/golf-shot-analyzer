import assert from "node:assert/strict";
import { testGeneratedShots } from "./test-generated-shots.mjs";
import { readFile } from "node:fs/promises";
import vm from "node:vm";

const html = await readFile(new URL("../public/index.html", import.meta.url), "utf8");
const csv = await readFile(new URL("../9-iron-11-shots.csv", import.meta.url), "utf8");
const uploadedShotCsv = await readFile(new URL("../shot-data-10-shots.csv", import.meta.url), "utf8");
const shotModel = await readFile(new URL("../public/shot-model.js", import.meta.url), "utf8");
const app = await readFile(new URL("../public/app.js", import.meta.url), "utf8");
const legacyApp = await readFile(new URL("./fixtures/legacy-app-report.js", import.meta.url), "utf8");
const legacyEntry = await readFile(new URL("./fixtures/legacy-unified-entry.js", import.meta.url), "utf8");
const i18n = await readFile(new URL("../public/i18n.js", import.meta.url), "utf8");
assert.ok(app, "app script found");

const element = () => ({
  classList: { add() {}, remove() {}, toggle() {}, contains() { return false; } },
  style: {}, dataset: {}, parentElement: null, value: "", innerHTML: "", textContent: "",
  setAttribute() {}, addEventListener() {}, appendChild() {}, closest() { return null; },
  querySelectorAll() { return []; },
});
const elements = new Map();
const document = {
  getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
  querySelectorAll() { return []; },
  createElement() { return element(); },
  addEventListener() {},
};
const context = {
  console, document, TEST_CSV: csv, UPLOADED_SHOT_CSV: uploadedShotCsv,
  window: { scrollTo() {}, addEventListener() {} },
  localStorage: { getItem() { return null; }, setItem() {} },
  setTimeout(fn) { fn(); return 1; }, clearTimeout() {}, setInterval() { return 1; }, clearInterval() {},
  Blob, File, Response, URL, Math, JSON, Object, Array, String, Number, RegExp, Promise,
};
context.window.window = context.window;
vm.createContext(context);
vm.runInContext(i18n, context);
vm.runInContext(shotModel, context);
vm.runInContext(await readFile(new URL("../public/phase3a.js", import.meta.url), "utf8"), context);
for (const filename of ["legacy-phase3b.js", "legacy-phase3a-report.js"]) {
  vm.runInContext(await readFile(new URL("./fixtures/" + filename, import.meta.url), "utf8"), context);
}
vm.runInContext(await readFile(new URL("./fixtures/phase3a-legacy-selection.js", import.meta.url), "utf8"), context);
vm.runInContext(`${app}
${legacyEntry}
${legacyApp}
mode='specific';traj='mid';shape=null;level='mid';hand='right';
const testRows=parseCsv(TEST_CSV);knowledge(testRows);globalThis.RESULT1=deterministicReport();globalThis.RESULT2=deterministicReport();globalThis.CALC1=CALC[0];globalThis.HINFO=avgInfo('Horizontal strike spot',CALC[0]);globalThis.VINFO=avgInfo('Vertical strike spot',CALC[0]);
globalThis.PER_SHOT_ANALYSIS=clubShotAnalysis('9 Iron');
mode='normal';traj=null;knowledge(testRows);globalThis.NORMAL_9_IRON_REPORT=deterministicReport();globalThis.NORMAL_9_IRON_BRIDGE=(()=>{drawBridge(practiceActions(globalThis.NORMAL_9_IRON_REPORT.practicePlan));return $('bridge').innerHTML})();
globalThis.UPLOADED_SHOTS=parseCsv(UPLOADED_SHOT_CSV);
globalThis.DRIVER_GOOD=strikePosition('Driver',8,7);globalThis.DRIVER_BAD=strikePosition('Driver',-9,-4);
globalThis.LOW_POINT_BEFORE=lowPointAssessment('7 Iron',-2.3);globalThis.LOW_POINT_AFTER=lowPointAssessment('7 Iron',2.3);
globalThis.SHORT_LOW_POINT_NOT_FAR_ENOUGH=lowPointAssessment('Short iron (8-PW)',1.7);globalThis.DRIVER_LOW_POINT=lowPointAssessment('Driver',-2);
globalThis.LOW_POINT_CONSISTENCY_ONLY=lowPointProfile('7 Iron',3.2,evaluateConsistency([-.9,3.2,3.2,7.3],{tolerance:3}));globalThis.LOW_POINT_TOO_FAR=lowPointAssessment('7 Iron',6.2);
globalThis.HEIGHT_RANGE_HIGH=heightConsistency([20,62,45,46,44],'high');globalThis.HEIGHT_RANGE_BEGINNER=heightConsistency([20,62,45,46,44],'beg');
globalThis.HEIGHT_RANGE_MID=heightConsistency([20,62,45,46,44],'mid');globalThis.HEIGHT_RANGE_LOW=heightConsistency([20,62,45,46,44],'low');
globalThis.HEIGHT_RANGE_BOUNDARY=heightConsistency([44,62,52,53,54],'high');globalThis.HEIGHT_TOO_FEW=heightConsistency([20,62,45,46],'high');
globalThis.SWING_DIRECTION_REFERENCE=geometryAverageAssessment('Swing direction','7 Iron',4.2);globalThis.PLANE_REFERENCE=geometryAverageAssessment('Swing plane','7 Iron',59.7);globalThis.RADIUS_REFERENCE=geometryAverageAssessment('Swing radius','7 Iron',51.2);
const baseShot=(club,i)=>({club,carry:150+(i%3-1),offline:0,apex:75,ball_speed:120,club_speed:88,smash:1.36,launch:17,spin:6500,landing_angle:45,launch_dir:0,spin_axis:0,face_angle:0,path:0,aoa:-4,dyn_loft:24,spin_loft:28,impact_offset:0,impact_height:0});
mode='normal';traj=null;shape=null;
const hybridRows=Array.from({length:10},(_,i)=>({shot_no:i+1,club:'5 Hybrid',club_speed:[59.8,58.4,58.9,59.1,59.2,60,59.1,58.7,58.3,59.1][i],aoa:[-3.6,-.2,-3.1,-2.1,-3.3,-3,-4.3,-2.5,-4,-1.5][i],path:[-1.2,0,.1,2.1,.1,-2,-1.7,.1,-2.2,.9][i],dyn_loft:[22.4,24.5,22.5,24.6,20.8,20.4,25.1,21.4,13.6,23.3][i],face_angle:[1.7,-.6,2.1,.4,-1.5,-.1,5.8,-1.6,-4.7,4][i],spin_loft:[26.2,24.8,25.9,26.8,24.2,23.7,30.4,24,17.8,25.1][i],f2p:[2.9,-.6,2,-1.7,-1.6,1.9,7.5,-1.7,-2.5,3.1][i],impact_offset:[-5,2,0,null,null,4,-2,null,-5,null][i],impact_height:[-4,1,-2,null,null,-4,-8,null,-9,null][i],ball_speed:[84.2,79.9,85.2,81.3,84.8,86.2,81.9,84.7,85.4,82.2][i],smash:[1.41,1.37,1.45,1.38,1.43,1.44,1.39,1.44,1.47,1.39][i],launch:[17.7,19.9,18,19.9,16.5,16.2,19.8,17.2,10.5,18.7][i],launch_dir:[1.1,-.5,1.7,.7,-1.2,-.5,4.3,-1.3,-4.3,3.3][i],spin:[3920,3570,3810,3860,3610,3570,4430,3550,2660,3810][i],spin_axis:[5.9,-1.4,3.8,-3.1,-3,4,12.5,-3.6,-5.5,5.5][i],apex:[37,38,39,40,33,34,40,35,15,37][i],carry:[104.1,98.3,107,101,103.3,106.2,100.9,104.7,84.5,101.2][i],offline:[5.1,-1.5,5.2,-.2,-3.6,1,14,-4.1,-7.7,8.6][i],landing_angle:[30.8,32.2,31.5,33.1,28.4,28.4,33.9,29.5,16,31.4][i]}));
const hybridModel=window.ShotModel.analyzeSession(hybridRows,{heightRangeLimitYd:6})[0];globalThis.HYBRID_NOTABLE=hybridModel.notable;globalThis.HYBRID_HEIGHT_EVENT=hybridModel.notable.find(x=>x.type==='low_flight');globalThis.HYBRID_CURVE_EVENT=hybridModel.notable.find(x=>x.type==='right_curve');
const eventTypeFor=change=>window.ShotModel.analyzeSession(Array.from({length:10},(_,i)=>Object.assign({shot_no:i+1,club:'Test club',club_speed:88,ball_speed:120,smash:1.36,launch:17,launch_dir:0,spin:6500,spin_axis:0,apex:75,carry:150,offline:0,landing_angle:45,dyn_loft:24,spin_loft:28,face_angle:0,path:0},i===9?change:{})),{heightRangeLimitYd:6})[0].notable.map(x=>x.type);
globalThis.HIGH_EVENT_TYPES=eventTypeFor({apex:105,launch:28,landing_angle:56,spin:7900});globalThis.SHORT_EVENT_TYPES=eventTypeFor({carry:100,ball_speed:90,smash:1.1});globalThis.LEFT_CURVE_EVENT_TYPES=eventTypeFor({spin_axis:-15,offline:-20,f2p:-7});globalThis.BIG_SLICE_EVENT_TYPES=eventTypeFor({launch_dir:8,face_angle:7,spin_axis:15,f2p:7,offline:20});globalThis.HARMFUL_START_RIGHT_EVENT_TYPES=eventTypeFor({launch_dir:8,face_angle:7,offline:15});globalThis.RECOVERED_START_EVENT_TYPES=eventTypeFor({launch_dir:8,face_angle:7,spin_axis:-12,offline:0});
globalThis.MIXED_START_RIGHT_EVENT=window.ShotModel.analyzeSession(Array.from({length:10},(_,i)=>Object.assign({shot_no:i+1,club:'Test club',club_speed:88,ball_speed:120,smash:1.36,launch:17,launch_dir:0,spin:6500,spin_axis:0,apex:75,carry:150,offline:0,landing_angle:45,dyn_loft:24,spin_loft:28,face_angle:0,path:0},i===3?{launch_dir:8,face_angle:7,spin_axis:-12,offline:0}:i===5?{launch_dir:8,face_angle:7,offline:15}:{})),{heightRangeLimitYd:6})[0].notable.find(x=>x.type==='start_right');
globalThis.MESSY_START_RIGHT_EVENT=window.ShotModel.analyzeSession(Array.from({length:10},(_,i)=>Object.assign({shot_no:i+1,club:'Test club',club_speed:88,ball_speed:120,smash:1.36,launch:17,launch_dir:0,spin:6500,spin_axis:0,apex:75,carry:150,offline:[-20,-15,-10,-8,0,0,0,8,15,20][i],landing_angle:45,dyn_loft:24,spin_loft:28,face_angle:0,path:0},i===9?{launch_dir:8,face_angle:7}:{})),{heightRangeLimitYd:6})[0].notable.find(x=>x.type==='start_right');
knowledge(hybridRows);globalThis.HYBRID_REPORT=deterministicReport();globalThis.HYBRID_HEIGHT_ROW=BR[0].rows.find(r=>r.dim==='Height');globalThis.HYBRID_HEIGHT_LABEL=rowHeadline(globalThis.HYBRID_HEIGHT_ROW);globalThis.HYBRID_NOTABLE_HTML=(()=>{drawNotable(globalThis.HYBRID_REPORT.notable);return $('notable').innerHTML})();esc=s=>String(s);globalThis.HYBRID_CONFIDENCE_HTML=confidenceRows(globalThis.HYBRID_REPORT.confidence);
const faceRows=Array.from({length:10},(_,i)=>Object.assign(baseShot('7 Iron',i),{face_angle:[-5,5,-4,4,-6,6,-3,3,-5,5][i],spin_axis:i%2?-7:7,offline:i%2?12:-12}));
knowledge(faceRows);globalThis.FACE_REPORT=deterministicReport();globalThis.FACE_CALC=CALC[0];
const driverRows=Array.from({length:10},(_,i)=>Object.assign(baseShot('Driver',i),{carry:250+(i%3-1),ball_speed:157,club_speed:105,smash:1.495,launch:12,spin:2400,landing_angle:36,apex:82,aoa:2,dyn_loft:14,spin_loft:12,impact_offset:5,impact_height:6}));
knowledge(driverRows);globalThis.DRIVER_REPORT=deterministicReport();globalThis.DRIVER_OUTCOMES=CALC[0].outcomes;
const deliveryRows=Array.from({length:10},(_,i)=>Object.assign(baseShot('7 Iron',i),{carry:[82,123,112,91,125,87,118,94,121,89][i],ball_speed:[78,94,90,82,95,80,92,84,94,81][i],smash:[1.18,1.42,1.36,1.24,1.44,1.21,1.39,1.27,1.42,1.23][i],aoa:2.2,low_point:-3.5,face_angle:[-5,2,-6,3,-4,1,-5,2,-6,1][i],path:3,spin_axis:-12,offline:0}));
knowledge(deliveryRows);mode='normal';traj=null;shape=null;globalThis.DELIVERY_REPORT=deterministicReport();globalThis.DELIVERY_CANDIDATES=diagnosticCandidates();
const measuredF2pRow=parseCsv('club,carry,ball_speed,club_speed,face_angle,club_path,face_to_path\\n7 Iron,150,120,88,5,2,1.2')[0];
analyze([measuredF2pRow]);globalThis.MEASURED_F2P=measuredF2pRow.f2p;
const carryChainRows=Array.from({length:10},(_,i)=>Object.assign(baseShot('9 Iron',i),{
 carry:[105,135,111,138,107,132,109,136,106,134][i],
 ball_speed:[84,104,87,106,85,102,86,105,84,103][i],
 apex:[45,82,48,85,43,80,46,84,44,81][i],
 low_point:[1.0,2.2,1.2,2.4,1.1,2.1,1.3,2.0,1.4,2.3][i],
 aoa:-3,
 face_angle:[-6,6,-5,5,-7,7,-4,4,-6,6][i],
 path:0,
 spin_axis:0,
 offline:0
}));
knowledge(carryChainRows);globalThis.CARRY_CHAIN_REPORT=deterministicReport();globalThis.CARRY_CHAIN_CANDIDATES=diagnosticCandidates();globalThis.CARRY_CHAIN_HEIGHT_ROW=BR[0].rows.find(r=>r.dim==='Height');
$('flight').parentElement={classList:{toggle(){}}};flightCards2();globalThis.CARRY_CHAIN_HEIGHT_HTML=$('flight').innerHTML;
const goalDriverRows=[23,9,24,33,18,15,7,10,7,14].map((apex,i)=>Object.assign(baseShot('Driver',i),{club_speed:88,dyn_loft:[9.6,4.8,9.1,10.3,7.3,8.8,4.4,6.3,5.1,6.9][i],aoa:-2.3,launch:[8.7,3.4,7.6,8.8,5.5,8.2,3.8,5.1,4.6,5.6][i],apex,carry:130+i}));
mode='specific';traj='mid';club='Driver';knowledge(goalDriverRows);globalThis.GOAL_HEIGHT_ROW=BR[0].rows.find(r=>r.dim==='Height');globalThis.GOAL_HEIGHT_ASSESSMENT=clubHeightAssessment(CALC[0]);globalThis.DYNAMIC_LOFT_GOAL_INFO=avgInfo('Dynamic loft',CALC[0]);globalThis.GOAL_HEIGHT_CANDIDATES=diagnosticCandidates();globalThis.GOAL_REPORT=deterministicReport();globalThis.GOAL_ACTION_TITLE=priorityActionTitleHtml(globalThis.GOAL_REPORT.priorities[0]);globalThis.GOAL_RECAP_ITEM=practiceRecapItem({title:globalThis.GOAL_ACTION_TITLE});const heightAction=(title,heightDirection,heightConsistencyProblem)=>priorityActionTitleHtml({key:'Height',title,heightDirection,heightConsistencyProblem,focus:{key:'dyn_loft',metric:'Dynamic loft',direction:'Make it more consistent.'}});globalThis.HEIGHT_ACTIONS={matchedUnstable:heightAction('Stabilize your flight height',null,true),lowStable:heightAction('Raise your flight','low',false),lowUnstable:heightAction('Raise and stabilize your flight','low',true),highStable:heightAction('Lower your flight','high',false),highUnstable:heightAction('Lower and stabilize your flight','high',true)};globalThis.CURVE_ACTION_TITLE=priorityActionTitleHtml({key:'Curve',title:'Stabilize your curve',focus:{key:'face_to_path',metric:'Face to path',direction:'Make it more repeatable so the curve is easier to control.'}});flightCards2();globalThis.GOAL_HEIGHT_HTML=$('flight').innerHTML;
const userDriverRows=[25,20.4,9.5,5.5,15,-.4,15.4,6.1,6.6,2,-7.5].map((spin_axis,i)=>Object.assign(baseShot('Driver',i),{club_speed:[104.6,102.7,104.5,105.8,103.4,106.4,105.9,106.3,103.4,106.4,103.5][i],path:[-.4,-2.4,-2.2,-1,-1,.5,-1.7,-.4,-.4,1.7,3.4][i],face_angle:[4.1,-.1,.4,.9,1.9,.7,6.7,1.2,-2.3,2.4,-3.8][i],f2p:[4.5,2.3,2.6,1.9,2.9,.2,8.4,1.6,-1.9,.7,-7.2][i],launch_dir:[3.5,-.5,0,.5,1.6,.7,5.4,.9,-2.1,2.3,-3.1][i],spin_axis,curve:[125,80,52,35,61,-3,89,34,24,12,-23][i],carry:[229,226.5,214.1,244.7,237.8,208.1,217.3,254.9,231.2,240.4,219.8][i],offline:[55.25,24.833,17.389,14.139,26.639,1.528,49.556,15.306,-.444,13.639,-19.333][i]}));
mode='specific';shape='Draw';traj=null;knowledge(userDriverRows);globalThis.DRAW_REPORT=deterministicReport();globalThis.DRAW_CURVE_ROW=BR[0].rows.find(r=>r.dim==='Curve');
const slicePaths=[-5.2,-7,-3.9,-6.2,-6.8,-7.2,-7,-5.2,-6.4],sliceFaces=[1.2,-2.7,-1.1,-.6,-.8,.8,-1.5,1.9,-2.7],sliceF2p=[6.4,4.3,2.8,5.6,6.1,8,5.5,6.2,3.7],sliceStarts=[-.5,-3.8,-1.8,-2,-2.3,-1.3,-3.3,-3.7,-3.7],sliceAxes=[8.8,6.6,4,7.8,8.7,10.5,7.6,8.3,5.5],sliceCarry=[130.6,140.8,135.2,133.7,135.8,127.1,130.3,130.3,133.7],sliceOffline=[2.5278,-.9167,.3611,4.5278,5.2222,8.9444,1.9167,8.3333,-2.1944];
const sliceRows=slicePaths.map((path,i)=>Object.assign(baseShot('7 Iron',i),{path,face_angle:sliceFaces[i],f2p:sliceF2p[i],launch_dir:sliceStarts[i],spin_axis:sliceAxes[i],carry:sliceCarry[i],offline:sliceOffline[i],apex:[95,91,87,88,98,95,94,94,89][i]}));
mode='specific';shape='Draw';traj=null;knowledge(sliceRows);globalThis.SLICE_DRAW_REPORT=deterministicReport();globalThis.SLICE_DRAW_ACTION=priorityActionTitleHtml(globalThis.SLICE_DRAW_REPORT.priorities[0]);
const shapeAction=(title,target)=>priorityActionTitleHtml({key:'Curve',title,shapeMismatch:true,shapeTarget:target});globalThis.SHAPE_ACTIONS={fade:shapeAction('Turn your draw into a fade','fade'),straight:shapeAction('Turn your fade into a straight shot','straight')};hand='left';globalThis.LEFT_HAND_SHAPE_ACTIONS={draw:shapeAction('Turn your fade into a draw','draw'),fade:shapeAction('Turn your draw into a fade','fade')};hand='right';
const actionWith=(key,title,resultVerdict,focus,intendedStart=false)=>priorityActionTitleHtml({key,title,resultVerdict,focus,intendedStart});globalThis.POSITION_ACTIONS={curvePattern:actionWith('Curve','Reduce your slice','pattern',{key:'face_to_path',metric:'Face to path'}),curveBoth:actionWith('Curve','Reduce your slice','both',{key:'face_to_path',metric:'Face to path'}),curveConsistency:actionWith('Curve','Stabilize your curve','consistency',{key:'face_to_path',metric:'Face to path'}),directionPattern:actionWith('Direction','Move your start line','pattern',{key:'face_angle',metric:'Face angle'},true),directionBoth:actionWith('Direction','Move and stabilize your start line','both',{key:'face_angle',metric:'Face angle'},true),directionConsistency:actionWith('Direction','Stabilize your start line','consistency',{key:'face_angle',metric:'Face angle'},true),speedConsistency:actionWith('Distance','Make your carry more repeatable','consistency',{key:'club_speed',metric:'Club speed'})};
mode='normal';shape=null;knowledge(userDriverRows);globalThis.COACH_REPORT=deterministicReport();globalThis.COACH_LANDING_ROW=BR[0].rows.find(r=>r.dim==='Landing');
mode='normal';traj=null;club=null;
globalThis.OUTCOME_CSV=parseCsv('club,carry,ball_speed,club_speed,smash_factor,launch_angle,spin_rate,height_ft,landing_angle\\nDriver,250,157,105,1.50,12,2400,82,36')[0];
club='Short iron (8-PW)';
const unknownClubRows=parseCsv('club,carry,ball_speed,club_speed,height_ft\\nUnknown,135,102,80,92');
knowledge(unknownClubRows);globalThis.UNKNOWN_CLUB_FALLBACK=CALC[0].club;
const selectedClubRows=parseCsv('club,carry,ball_speed,club_speed,height_ft,offline\\n8 Iron,135,102,80,92,2\\n8 Iron,138,103,81,94,-3');
club='Mid iron (5-7)';knowledge(selectedClubRows);globalThis.SELECTED_CLUB_NAMES=CALC.map(c=>c.club);globalThis.SELECTED_CLUB_REPORT=deterministicReport();
globalThis.STRIKE_CONSISTENCY_TEXT=candidateText({key:'centeredness_mm',meta:{name:'strike spot',unit:' mm'},limit:8,value:8.5,average:{position:{zone:{driver:false}},offset:4.5,height:1.3,distance:4.7},positionProblem:false,strikeAxes:['horizontal strike spot'],axisEvidence:'±8.5 mm',axisLimit:5.7,linked:['Curve'],relation:{value:.6,count:9},complete:1},'main');
mode='normal';globalThis.CURVE_STABILITY_FOCUS=priorityTitle({dim:'Curve',verdict:'consistency',topShape:'draw spin',topCount:5,count:10});
globalThis.HOOK_FOCUS=priorityTitle({dim:'Curve',verdict:'pattern',dominantType:'Hook',topShape:'draw spin',topCount:9,count:10});
globalThis.CARRY_FOCUS=priorityTitle({dim:'Landing',verdict:'consistency',dv:'consistency'},'distance');
globalThis.COMPACT_START_ROW={dim:'Direction',verdict:'pattern',consistency:evaluateConsistency([1.2,1.2,1.2,1.2],{tolerance:3.75}),side:'right',got:'Starts 1.2° right',want:'Start near the target line',nums:['Detailed explanation']};globalThis.COMPACT_START_LABEL=rowHeadline(globalThis.COMPACT_START_ROW);globalThis.COMPACT_START_CARD=brRow(globalThis.COMPACT_START_ROW);
`, context);

assert.deepEqual(context.RESULT1, context.RESULT2, "same CSV produces the same report");
assert.equal(context.UPLOADED_SHOTS.length, 10, "downloaded shot CSV keeps all ten shots");
assert.ok(context.UPLOADED_SHOTS.every(shot => Number.isFinite(shot.offline)), "downloaded shot CSV supplies numeric offline data for the landing map");
assert.equal(context.RESULT1.practicePlan.length, 2);
assert.equal(context.RESULT1.factors.length, 1, "the selected flight goal can be actionable without a demonstrated cause");
assert.ok(context.RESULT1.factors.every(x=>x.metric&&x.observation&&x.hypothesis), "visible factors carry measured evidence and a possible link");
assert.ok(context.RESULT1.factors.every(x=>["high","medium","low"].includes(x.confidence)), "factor confidence remains available for How sure are we");
assert.equal(context.PER_SHOT_ANALYSIS.examples.height.shot, 4, "shot-level height evidence identifies the lowest-flight fourth shot");
assert.equal(context.PER_SHOT_ANALYSIS.examples.contact.shot, 11, "shot-level contact evidence identifies the toe-low eleventh shot");
assert.equal(context.PER_SHOT_ANALYSIS.strike.measured, 6, "impact-location coverage is counted from paired shot rows");
assert.equal(context.PER_SHOT_ANALYSIS.strike.total, 11, "impact-location coverage retains the full sample size");
assert.equal(context.PER_SHOT_ANALYSIS.strike.confidence, "medium", "partial impact-location coverage keeps strike confidence conservative");
assert.equal(context.NORMAL_9_IRON_REPORT.priorities[0].title, "Make contact closer to the centre", "repeatable strike evidence remains a work-on priority");
assert.equal(context.NORMAL_9_IRON_REPORT.notable[0].title, "One unusually low shot", "one unusual height result is separated from repeatable priorities");
assert.equal(context.NORMAL_9_IRON_REPORT.notable[0].drivesPattern, true, "leave-one-out detects when one shot creates the height-range failure");
assert.deepEqual(Array.from(context.NORMAL_9_IRON_REPORT.factors, x=>x.key), ["centeredness_mm"], "only factors linked to repeatable priorities remain in the main cause section");
assert.ok(context.NORMAL_9_IRON_REPORT.factors.every(x=>x.keyExample), "selected factors carry a shot-level example");
assert.doesNotMatch(JSON.stringify(context.NORMAL_9_IRON_REPORT.factors), /"key":"face_to_path"/, "face to path is demoted when every shot finishes on target");
assert.match(context.NORMAL_9_IRON_BRIDGE, /Key example:/, "the factor UI exposes the supporting shot example");
assert.equal(context.UPLOADED_SHOTS[0].shot_no, 1, "CSV shot identifiers are preserved for evidence wording");
assert.equal(context.HYBRID_HEIGHT_EVENT.shots[0], 9, "hybrid shot 9 is identified as the low-flight event");
assert.equal(context.HYBRID_HEIGHT_EVENT.description, "Compared with your usual shots, this one had a lower peak, a lower launch angle, less spin, a flatter landing angle, and shorter carry.", "the low-flight card names every unusual result on that shot");
assert.doesNotMatch(context.HYBRID_HEIGHT_EVENT.description, /other flight-height results/, "the low-flight card does not hide evidence behind vague wording");
assert.equal(context.HYBRID_HEIGHT_EVENT.resultConfidence, "Clear", "a coherent ball-flight chain produces a clear event result");
assert.equal(context.HYBRID_HEIGHT_EVENT.causeConfidence, "Possible", "a one-shot delivery explanation stays possible rather than proven");
assert.equal(context.HYBRID_HEIGHT_EVENT.conflict, true, "off-centre impact and unusually high smash are marked as conflicting cause evidence");
assert.equal(context.HYBRID_HEIGHT_EVENT.drivesPattern, true, "removing shot 9 resolves the height-range failure");
assert.equal(context.HYBRID_CURVE_EVENT, undefined, "a curve outlier is not separated when the remaining curve delivery is still inconsistent");
assert.ok(context.HIGH_EVENT_TYPES.includes("high_flight"), "the generic event layer detects a one-shot high-flight miss");
assert.ok(context.SHORT_EVENT_TYPES.includes("short_carry"), "the generic event layer detects a one-shot short-carry miss");
assert.ok(context.LEFT_CURVE_EVENT_TYPES.includes("left_curve"), "the generic event layer detects a one-shot left-curve miss");
assert.ok(context.HARMFUL_START_RIGHT_EVENT_TYPES.includes("start_right"), "a right-start shot that also misses right can qualify as an unusual miss");
assert.ok(!context.RECOVERED_START_EVENT_TYPES.includes("start_right"), "a right-start shot that curves back to target is not mislabeled as a miss");
assert.ok(context.BIG_SLICE_EVENT_TYPES.includes("right_curve") && !context.BIG_SLICE_EVENT_TYPES.includes("start_right"), "a big slice is classified by its damaging curve rather than grouped with a recovered start-right shot");
assert.equal(context.MIXED_START_RIGHT_EVENT, undefined, "two different right-start outcomes are not grouped into one unusual-miss story");
assert.equal(context.MESSY_START_RIGHT_EVENT, undefined, "a start-right shot is not separated as unusual when the session already has broad finish inconsistency");
assert.notEqual(context.HYBRID_HEIGHT_ROW.verdict, "consistency", "a one-shot event does not label the usual height pattern inconsistent");
assert.equal(context.HYBRID_HEIGHT_LABEL, "Height is not steady", "the one-shot event does not override the full-session result");
assert.equal(context.HYBRID_HEIGHT_ROW.consistency.status, "FAIL");
assert.equal(context.HYBRID_HEIGHT_ROW.consistency.count, 10, "the unusual hybrid shot remains in the height range calculation");
assert.equal(context.HYBRID_REPORT.confidence.pattern, "Mixed signal", "one-shot-dependent findings lower the usual-pattern confidence");
assert.equal(context.HYBRID_REPORT.confidence.eventResult, "Clear", "event-result confidence is shown separately");
assert.equal(context.HYBRID_REPORT.confidence.eventCause, "Possible", "event-cause confidence is shown separately");
assert.match(context.HYBRID_CONFIDENCE_HTML, /Most shots show a pattern, but one unusual miss changes part of this session\./, "confidence explains a mixed usual pattern in plain language");
assert.match(context.HYBRID_CONFIDENCE_HTML, /This unusual miss is clear in the ball-flight data\./, "confidence explains what clear event evidence means");
assert.match(context.HYBRID_CONFIDENCE_HTML, /The numbers suggest a possible reason, but one shot cannot prove it\./, "confidence explains the limit of one-shot cause evidence");
assert.doesNotMatch(context.HYBRID_CONFIDENCE_HTML, /Clear signal|Mixed signal|Possible/, "confidence UI does not expose internal status labels");
assert.match(context.HYBRID_NOTABLE_HTML, /class="card notable-shot"/, "notable-shot UI renders the event outside What to work on");
assert.match(context.HYBRID_NOTABLE_HTML, /What may explain this shot/, "cause details stay collapsed behind plain-language event results");
assert.doesNotMatch(JSON.stringify(context.RESULT1), /fun distance control/i);
assert.equal(Math.round(context.CALC1.consistency.impact_offset.maxDeviation * 10) / 10, 7.2, "horizontal consistency is calculated separately");
assert.equal(Math.round(context.CALC1.consistency.impact_height.maxDeviation * 10) / 10, 5.3, "vertical consistency is calculated separately");
assert.equal(context.HINFO.txt, "14.2 mm toe");
assert.equal(context.HINFO.warn, true, "toe-side average is flagged even when repeatable");
assert.equal(context.HINFO.assessment, "Too far toward the toe");
assert.equal(context.VINFO.txt, "10.7 mm low");
assert.equal(context.VINFO.warn, true, "low average is flagged even when repeatable");
assert.equal(context.VINFO.assessment, "Too low on the face");
assert.equal(context.DRIVER_GOOD.outside, false, "slightly high and toe-side is accepted for driver");
assert.equal(context.DRIVER_BAD.outside, true, "low heel-side driver contact is outside the target zone");
assert.equal(context.LOW_POINT_BEFORE.warn, true, "a repeatable iron low point before the ball is still a position problem");
assert.equal(context.LOW_POINT_AFTER.warn, false, "an iron low point in the after-ball reference range is accepted");
assert.equal(context.SHORT_LOW_POINT_NOT_FAR_ENOUGH.assessment, "Low point is not far enough after the ball", "an after-ball value below the iron range is not mislabeled as before the ball");
assert.doesNotMatch(context.DRIVER_LOW_POINT.target, /after the ball$/, "driver guidance does not assume every low point must be after the ball");
assert.equal(context.LOW_POINT_CONSISTENCY_ONLY.positionProblem, false, "low-point average can be in range while consistency needs work");
assert.equal(context.LOW_POINT_CONSISTENCY_ONLY.consistencyProblem, true, "low-point consistency is assessed independently from position");
assert.equal(context.LOW_POINT_TOO_FAR.assessment, "Low point is too far after the ball", "an iron low point can also be too far after the ball");
assert.equal(context.HEIGHT_RANGE_HIGH.method, "TOTAL_RANGE");
assert.equal(context.HEIGHT_RANGE_HIGH.observedRange, 42, "height uses the highest peak minus the lowest");
assert.equal(context.HEIGHT_RANGE_HIGH.tolerance, 18, "20+ handicap shares the 10–19 height range limit");
assert.equal(context.HEIGHT_RANGE_BEGINNER.tolerance, 18, "beginner uses the same height range limit");
assert.equal(context.HEIGHT_RANGE_MID.tolerance, 18, "six yards is an 18-foot max-to-min range");
assert.equal(context.HEIGHT_RANGE_LOW.tolerance, 12, "single-digit players use a four-yard range");
assert.equal(context.HEIGHT_RANGE_HIGH.status, "FAIL");
assert.equal(context.HEIGHT_RANGE_BOUNDARY.status, "PASS", "the six-yard range boundary is inclusive");
assert.equal(context.HEIGHT_TOO_FEW.status, "INSUFFICIENT_DATA");
assert.match(context.SWING_DIRECTION_REFERENCE.target, /-3/, "swing direction exposes a club-specific neutral-path reference");
assert.match(context.PLANE_REFERENCE.target, /55–63/, "7-iron swing plane exposes its reference range without asserting causation");
assert.match(context.RADIUS_REFERENCE.target, /38–40.5/, "swing radius exposes its club-specific reference range");
assert.equal(context.FACE_REPORT.factors.length, 0, "contradictory face, start and spin readings leave the cause uncertain");
assert.ok(context.FACE_REPORT.factors.every(x => !/strike|dynamic loft/i.test(x.title)), "club name does not hard-code strike or dynamic loft priorities");
assert.equal(context.FACE_REPORT.priorities[0].title, "Tighten your landing pattern", "a two-sided miss becomes an actionable landing focus");
assert.equal(context.DRIVER_REPORT.factors.length, 0, "a driver sample with on-track outcomes does not invent a factor");
assert.equal(context.DELIVERY_REPORT.factors.length, 1, "an unrelated face angle does not become a cause for unstable carry");
assert.match(context.DELIVERY_REPORT.factors[0].title, /low.point/i, "low point outranks face correlation for an iron with carry failure");
assert.match(context.DELIVERY_REPORT.factors[0].objective, /after the ball/, "player-facing delivery objective uses the club-specific target");
assert.doesNotMatch(JSON.stringify(context.DELIVERY_REPORT.factors[0]), /upstream|reassessed|supporting delivery/i, "player report omits internal causal-model wording");
assert.match(context.DELIVERY_REPORT.factors[0].interpretation, /average position/i, "delivery explanation uses player language");
assert.ok(context.DELIVERY_CANDIDATES.some(x => x.key === "low_point_delivery" && x.count >= 8), "delivery candidate requires enough measured low-point data");
assert.equal(context.MEASURED_F2P, 1.2, "a measured face-to-path value is preserved instead of being overwritten by face minus path");
assert.equal(context.CARRY_CHAIN_REPORT.practicePlan.length, 2, "qualified distance and height outcomes can both be practice priorities");
assert.equal(context.CARRY_CHAIN_REPORT.factors[0].title, "Move low point farther after the ball", "short-iron low point after the ball but short of range is the first factor");
assert.ok(context.CARRY_CHAIN_REPORT.factors.every(factor=>factor.key!=="aoa"), "a constant attack angle is not a second impact explanation");
assert.ok(context.CARRY_CHAIN_CANDIDATES.some(x => x.key === "low_point_delivery" && x.resultSupport), "steady club speed plus unstable ball speed or height strengthens the low-point link");
assert.equal(context.CARRY_CHAIN_HEIGHT_ROW.verdict, "consistency", "an unstable height range becomes its own outcome problem");
assert.match(context.CARRY_CHAIN_HEIGHT_ROW.got, /Range \(Max − Min\):/, "the height result reports the range");
assert.doesNotMatch(context.CARRY_CHAIN_HEIGHT_ROW.got, /Mostly|average/i, "an unstable sample suppresses average-height positioning");
assert.match(context.CARRY_CHAIN_HEIGHT_HTML, /Height is not steady/, "the height card leads with player language when the range fails");
assert.doesNotMatch(context.CARRY_CHAIN_HEIGHT_HTML, /Height consistency problem/, "a failed height range shows only one orange status message");
assert.doesNotMatch(context.CARRY_CHAIN_HEIGHT_HTML, /Flight height is just right|Your ball flight is a bit (?:low|high)|Height is secondary/, "a failed height range suppresses average-position and carry messages");
assert.equal(context.GOAL_HEIGHT_ASSESSMENT.goalProblem, true, "a selected medium-flight goal is judged before height consistency");
assert.equal(context.GOAL_HEIGHT_ASSESSMENT.direction, "low", "the goal-aware height result identifies the direction of the miss");
assert.equal(context.GOAL_HEIGHT_ROW.verdict, "both", "a low and unstable sample keeps both the goal miss and consistency problem");
assert.match(context.GOAL_HEIGHT_ROW.got, /All 10 shots were low/, "the result card makes the dominant height pattern prominent");
assert.match(context.GOAL_HEIGHT_HTML, /Too low and inconsistent for your medium-flight goal/, "one orange headline combines intention and consistency");
assert.equal(context.DYNAMIC_LOFT_GOAL_INFO.warn, undefined, "a measurement card leaves the goal diagnosis to the practice plan");
assert.match(context.DYNAMIC_LOFT_GOAL_INFO.target, /intended shot/, "dynamic loft references the selected intention");
assert.ok(context.GOAL_HEIGHT_CANDIDATES.some(x => x.key === "dyn_loft" && x.goalPosition), "goal-aware dynamic loft enters the cause analysis without a universal target");
assert.equal(context.GOAL_REPORT.priorities[0].focus.metric, "Dynamic loft", "height priority names the most relevant measured factor");
assert.equal(context.GOAL_REPORT.priorities[0].focus.direction, "Raise it.", "a stable dynamic-loft reading changes direction without a false consistency warning");
assert.equal(context.GOAL_REPORT.priorities[0].focus.key, "dyn_loft", "priority focus keeps a machine-readable link to its factor");
assert.match(context.GOAL_ACTION_TITLE, />Raise and stabilize your flight<\/span>/);
assert.match(context.CURVE_ACTION_TITLE, />Stabilize your curve<\/span>/);
assert.match(context.GOAL_RECAP_ITEM, />Raise and stabilize your flight<\/span>/);
assert.match(context.HEIGHT_ACTIONS.matchedUnstable, />Stabilize your flight height<\/span>/);
assert.match(context.HEIGHT_ACTIONS.lowStable, />Raise your flight<\/span>/);
assert.match(context.HEIGHT_ACTIONS.lowUnstable, />Raise and stabilize your flight<\/span>/);
assert.match(context.HEIGHT_ACTIONS.highStable, />Lower your flight<\/span>/);
assert.match(context.HEIGHT_ACTIONS.highUnstable, />Lower and stabilize your flight<\/span>/);
assert.match(context.DRAW_REPORT.priorities[0].title, /Turn your (?:fade|slice) into a draw/i, "a draw goal becomes an actionable shape focus");
assert.doesNotMatch(JSON.stringify(context.DRAW_REPORT.priorities), /pattern problem|consistency problem/i, "internal verdict names never reach player priority cards");
assert.ok(context.DRAW_REPORT.factors.some(x => x.key === "face_to_path"), "face to path explains a measured curve that does not match the draw goal");
assert.equal(context.SLICE_DRAW_REPORT.priorities.filter(x=>x.key==="Direction").length, 0, "a draw-shape mismatch absorbs the linked start-line issue instead of creating a conflicting second card");
assert.match(context.SLICE_DRAW_ACTION, />Turn your fade into a draw<\/span>/);
assert.match(context.SLICE_DRAW_REPORT.priorities[0].detail, /9 of 9 shots had fade spin.*club path -6\.1°.*face to path \+5\.4°.*start direction -2\.5°/i, "the draw card keeps the measured D-plane pattern in its supporting description");
assert.match(context.SHAPE_ACTIONS.fade, />Turn your draw into a fade<\/span>/);
assert.match(context.SHAPE_ACTIONS.straight, />Turn your fade into a straight shot<\/span>/);
assert.match(context.LEFT_HAND_SHAPE_ACTIONS.draw, />Turn your fade into a draw<\/span>/);
assert.match(context.LEFT_HAND_SHAPE_ACTIONS.fade, />Turn your draw into a fade<\/span>/);
assert.match(context.POSITION_ACTIONS.curvePattern, />Reduce your slice<\/span>/);
assert.match(context.POSITION_ACTIONS.curveBoth, />Reduce your slice<\/span>/);
assert.match(context.POSITION_ACTIONS.curveConsistency, />Stabilize your curve<\/span>/);
assert.match(context.POSITION_ACTIONS.directionPattern, />Move your start line<\/span>/);
assert.match(context.POSITION_ACTIONS.directionBoth, />Move and stabilize your start line<\/span>/);
assert.match(context.POSITION_ACTIONS.directionConsistency, />Stabilize your start line<\/span>/);
assert.match(context.POSITION_ACTIONS.speedConsistency, />Make your carry more repeatable<\/span>/);
assert.equal(context.COACH_REPORT.priorities[0].title, "Reduce your right misses", "coach assessment turns a one-sided miss into a plain-language coaching focus");
assert.equal(context.COACH_LANDING_ROW.twoSided, false, "the sample is described as a predictable one-sided miss rather than a two-sided miss");
assert.equal(context.DRIVER_OUTCOMES.smash_factor.status, "WITHIN_TYPICAL");
assert.equal(context.DRIVER_OUTCOMES.landing_angle.mean, 36);
assert.equal(context.OUTCOME_CSV.smash, 1.5, "CSV accepts a measured smash factor");
assert.equal(context.OUTCOME_CSV.landing_angle, 36, "CSV accepts landing angle");
const trackmanCsv = [
  "Shot,Club Speed (mph),Attack Angle (deg),Club Path (deg),Dynamic Loft (deg),Face Angle (deg),Spin Loft (deg),Launch Angle (deg),Launch Direction (deg),Spin Axis (deg),Low Point Distance,Impact Offset,Impact Height,Height (ft),Carry (yds),Side",
  '1,85.3,-3.4,0.4,23.6,-4.5,27.7,18.4,-3.5,-8.8,3.1A,8H,0,88,157.3,"64\' 9""L"',
  '9,103.8,,,,, ,17.3,0.7,,2.1B,8T,2D,86,151,"5\' 9""R"',
].join("\n");
context.TRACKMAN_CSV = trackmanCsv;
const [leftShot, rightShot] = vm.runInContext("parseCsv(TRACKMAN_CSV)", context);
assert.equal(leftShot.carry, 157.3);
assert.equal(leftShot.offline, -(64 + 9 / 12) / 3);
assert.deepEqual(
  [leftShot.aoa, leftShot.path, leftShot.dyn_loft, leftShot.face_angle, leftShot.spin_loft, leftShot.launch, leftShot.launch_dir, leftShot.spin_axis],
  [-3.4, 0.4, 23.6, -4.5, 27.7, 18.4, -3.5, -8.8],
);
assert.deepEqual([leftShot.low_point,leftShot.impact_offset,leftShot.impact_height], [3.1,-8,0]);
assert.deepEqual([rightShot.aoa,rightShot.low_point,rightShot.impact_offset,rightShot.impact_height,rightShot.offline],
  [null,-2.1,8,-2,(5 + 9 / 12) / 3]);
assert.equal(context.UNKNOWN_CLUB_FALLBACK, "Short iron (8-PW)", "an Unknown CSV club falls back to the selected club category so club-specific ranges remain available");
assert.deepEqual(Array.from(context.SELECTED_CLUB_NAMES), ["Mid iron (5-7)"], "the selected club overrides a conflicting CSV club value");
assert.equal(context.SELECTED_CLUB_REPORT.context.club, "Mid iron (5-7)", "the report context names the selected club");
assert.doesNotMatch(context.SELECTED_CLUB_REPORT.summary, /8 Iron/, "the report does not name the CSV club when a club was selected");
assert.equal(context.STRIKE_CONSISTENCY_TEXT.title, "Improve horizontal strike spot consistency", "a centred average with a wide horizontal spread is a consistency, not centring, priority");
assert.equal(context.CURVE_STABILITY_FOCUS, "Stabilize your curve", "an inconsistent curve becomes a coaching action");
assert.equal(context.HOOK_FOCUS, "Limit your curve", "a repeatable hook becomes a curve-limiting action");
assert.equal(context.CARRY_FOCUS, "Make your carry more repeatable", "unstable carry becomes a repeatability action");
assert.match(context.COMPACT_START_CARD, /Where it starts/, "the quick result card keeps its name");
assert.equal(context.COMPACT_START_LABEL, "Mostly starts right", "the quick result card keeps its colored verdict");
assert.doesNotMatch(context.COMPACT_START_CARD, /Starts 1.2° right|Goal:|Detailed explanation/, "the quick result card hides descriptions and explanations");
assert.match(context.STRIKE_CONSISTENCY_TEXT.objective, /horizontal strike spot consistency/, "the strike goal names the unstable axis");
assert.match(context.STRIKE_CONSISTENCY_TEXT.objective, /±5.7 mm/, "the consistency goal uses the axis limit shown on the impact card");
assert.match(app, /\['Horizontal strike spot','Vertical strike spot','Club speed'\]/);
assert.doesNotMatch(app, /const LAWS=\[\['Strike spot','centeredness_mm'/);
assert.doesNotMatch(app, /Height is secondary; carry is not steady/);
assert.doesNotMatch(app, /function hSteady\(/);
assert.doesNotMatch(app, /club=csvShots\[/, "uploading a CSV must not change the selected club");

vm.runInContext(`
club='Mid iron (5-7)'; mode='normal'; level='mid';
const qualitySpeeds=[85.3,84.9,80.7,85.1,87.7,86.7,82.1,85.9,103.8,86.8];
const qualityShots=qualitySpeeds.map((club_speed,index)=>({
 club, shot_no:index+1, club_speed, ball_speed:113.2,
 carry:index===8?151:160, offline:index===8?1.917:0,
 apex:[88,87,68,84,105,85,59,85,86,85][index],
 launch:[18.4,18.2,14.8,16.7,19.5,17.9,15.7,16.6,17.3,16.1][index],
 face_angle:index===8?null:0, smash:index===8?1.09:1.34,
}));
analyzeReadings(qualityShots.map(shot=>({...shot})));
const beforeReview=diagnosticCandidates();
knowledge(qualityShots);
const qualityReport=deterministicReport();
globalThis.READING_REVIEW_TEST={
 flag:qualityReport.readingFlags[0],
 objectiveSpeed:qualityReport.consistency[0].metrics.club_speed,
 rawCandidates:beforeReview.map(candidate=>candidate.key),
 after:qualityReport.priorities.find(priority=>priority.key==='Height'),
 sourceSpeed:qualityShots[8].club_speed,
 shot:SHOTS[8],
 count:SHOTS.length,
 confirmed:assessReadings(qualityShots.map((shot,i)=>i===8?{...shot,face_angle:0}:shot)).length,
 fasterBall:assessReadings(qualityShots.map((shot,i)=>i===8?{...shot,ball_speed:136}:shot)).length,
 smallSample:assessReadings(qualityShots.slice(3)).length,
 sparseExport:assessReadings(qualityShots.map(shot=>({...shot,face_angle:null}))).length,
 noLaunchContrast:matchedLaunchPair(qualityShots.map(shot=>({...shot,launch:17}))),
};
knowledge(qualityShots.map((shot,index)=>index===8?shot:{
 ...shot, ball_speed:index===4?118.9:index===9?118.8:113.2,
 dyn_loft:index===4?24.8:index===9?20.8:22.8, impact_height:index===4?6:0,
}));
globalThis.HEIGHT_IMPACT_REPORT=deterministicReport();
knowledge(qualityShots.map(shot=>({...shot,club_speed:85})));
globalThis.READING_REVIEW_RESET=deterministicReport().readingFlags.length;
`, context);
const readingReview = context.READING_REVIEW_TEST;
assert.equal(readingReview.flag.shot, 9);
assert.equal(Math.round(readingReview.flag.rawVariation * 10) / 10, 16.9);
assert.equal(readingReview.flag.trustedVariation, 4.3);
assert.equal(readingReview.objectiveSpeed.count, 10, "a questioned numeric speed is retained for consistency");
assert.equal(readingReview.objectiveSpeed.status, "FAIL");
assert.equal(Math.round(readingReview.objectiveSpeed.maxDeviation * 10) / 10, 16.9);
assert.ok(readingReview.rawCandidates.includes("club_speed"));
assert.equal(readingReview.after.focus, undefined, "launch alone cannot become an impact recommendation");
const heightImpact = context.HEIGHT_IMPACT_REPORT;
assert.equal(heightImpact.priorities.find(priority=>priority.key==="Height").focus.key,"height_impact");
assert.match(heightImpact.factors.find(factor=>factor.key==="height_impact").hypothesis,/dynamic loft.*strike height.*can’t separate/);
assert.equal(readingReview.noLaunchContrast, null);
assert.doesNotMatch(app, /A questionable club-speed reading changed this recommendation/);
assert.match(readingReview.after.detail, /59–105 ft/);
assert.equal(readingReview.sourceSpeed, 103.8);
assert.deepEqual(
  [readingReview.count, readingReview.shot.club_speed, readingReview.shot.smash, readingReview.shot.apex, readingReview.shot.carry, readingReview.shot.offline],
  [10, null, null, 86, 151, 1.917],
);
assert.deepEqual([readingReview.confirmed, readingReview.fasterBall, readingReview.smallSample, readingReview.sparseExport, context.READING_REVIEW_RESET], [0, 0, 0, 0, 0]);

vm.runInContext(`
const directionShots=parseCsv('Shot,Carry (yds),Side (yd),Launch Direction (deg),Face Angle (deg),Club Path (deg),Spin Axis (deg),D Plane Tilt\\n1,150,-20,-5,-4,1,-9,10L\\n2,150,-18,-5,-4,1,-8,9L\\n3,150,-21,-5,-5,1,-10,9L\\n4,150,0,0,0,0,0,0\\n5,150,0,0,0,0,0,0');
mode='normal';shape=null;hand='right';
const landingDirection={key:'LandingDirection'};
const directionWithTilt=flightDirectionEvidence(landingDirection,directionShots);
const directionWithoutTilt=flightDirectionEvidence(landingDirection,directionShots.map(shot=>({...shot,d_plane_tilt:null})));
const curveOnly=flightDirectionEvidence(landingDirection,directionShots.map(shot=>({...shot,launch_dir:0})));
mode='specific';shape='Draw';
const intendedDraw=flightDirectionEvidence(landingDirection,directionShots);
globalThis.DIRECTION_EVIDENCE_TEST={
 tilt:directionShots[0].d_plane_tilt,directionWithTilt,directionWithoutTilt,curveOnly,intendedDraw,
};
`, context);
const directionEvidence = context.DIRECTION_EVIDENCE_TEST;
assert.equal(directionEvidence.tilt, -10);
assert.equal(directionEvidence.directionWithTilt.startFaceAdjustment, true);
assert.equal(directionEvidence.directionWithTilt.tiltAgreement, 3);
assert.equal(directionEvidence.directionWithoutTilt.tiltPairsCount, 0);
assert.equal(directionEvidence.curveOnly.startFaceAdjustment, false);
assert.equal(directionEvidence.intendedDraw.startFaceAdjustment, false);

const fixtureFiles = {
  seven: "7-iron-11-shots-6106-6116.csv",
  eight: "8-iron-10-shots.csv",
  driver: "golf_driver_10_shots.csv",
  unknown: "unknown-club-11-shots.csv",
  otherEight: "golf_8_iron_10_shots.csv",
  hybrid: "golf_5_hybrid_10_shots.csv",
};
context.REPORT_FIXTURES = Object.fromEntries(await Promise.all(
  Object.entries(fixtureFiles).map(async ([name, file]) =>
    [name, await readFile(new URL("./fixtures/" + file, import.meta.url), "utf8")]),
));
context.REPORT_FIXTURES.nine = csv;

const acceptance = vm.runInContext(`(() => {
 const clubs={seven:'Mid iron (5-7)',nine:'Short iron (8-PW)',eight:'Short iron (8-PW)',
  otherEight:'Short iron (8-PW)',driver:'Driver',unknown:'Unknown',hybrid:'Hybrid'};
 for(const id of ['avail','disp','flight','cons'])$(id).parentElement=elementForTest();
 const mirrorFields=['launch_dir','spin_axis','offline','face_angle','path','f2p','swing_dir','d_plane_tilt'];
 function run(name,{goal=null,handed='right',change=shots=>shots}={}){
  level='mid';club=clubs[name];mode=goal?'specific':'normal';shape=goal;traj=null;hand=handed;
  const parsed=change(parseCsv(REPORT_FIXTURES[name]));
  const {shots,duplicates}=prepareShots(parsed);
  knowledge(shots);
  const report=deterministicReport();
  draw(report);
  const ids=html=>[...html.matchAll(/data-practice-id="([^"]+)"/g)].map(match=>match[1]);
  const work=$('weak').innerHTML,causes=$('bridge').innerHTML,recap=$('recap').innerHTML;
  return {
   count:report.context.shots,duplicates,keys:report.priorities.map(priority=>priority.key),
   focus:report.priorities.map(priority=>priority.focus?.key||null),
   options:report.practicePlan.map(item=>item.factors.map(factor=>factor.key)),
   related:report.practicePlan.flatMap(item=>item.related),
   factorPairs:report.factors.flatMap(factor=>factor.pairs||[]),
   conflict:report.practicePlan.flatMap(item=>item.directionEvidence?.contactConflicts||[]),
   tilt:report.practicePlan.flatMap(item=>item.directionEvidence?[item.directionEvidence.tiltPairsCount]:[]),
   evidenceShots:report.practicePlan.flatMap(item=>item.shots),
   notice:report.notable.map(event=>[event.shots[0],event.title,event.cause]),
   landing:BR[0].rows.find(row=>row.dim==='Landing')?.onTarget,
   ids:[ids(work),ids(causes),ids(recap)],work,causes,gaps:dataGap(),
   hasHeightBand:CALC[0].apex_range_ft!=null,
  };
 }
 const originals=Object.fromEntries(Object.keys(clubs).map(name=>[name,run(name)]));
 const mirrored=Object.fromEntries(Object.keys(clubs).map(name=>[name,run(name,{handed:'left',
  change:shots=>shots.map(shot=>({...shot,...Object.fromEntries(mirrorFields.filter(field=>shot[field]!=null).map(field=>[field,-shot[field]]))})),
 })]));
 const reordered=Object.fromEntries(Object.keys(clubs).map(name=>[name,run(name,{change:shots=>shots.reverse()})]));
 const sparse=Object.fromEntries(Object.keys(clubs).map(name=>[name,run(name,{
  change:shots=>shots.map(shot=>({...shot,face_angle:null,path:null,f2p:null,spin_axis:null,d_plane_tilt:null,
   impact_offset:null,impact_height:null,low_point:null,aoa:null,dyn_loft:null,spin_loft:null,club_speed:null,ball_speed:null,smash:null})),
 })]));
 const edge=run('seven',{change:shots=>shots.map(shot=>shot.shot_no===10?{...shot,offline:shot.offline-.2}:shot)});
 const loneMiss=run('seven',{change:shots=>shots.map(shot=>[5,10].includes(shot.shot_no)?{...shot,offline:1}:shot)});
 const noLanding=run('nine',{change:shots=>shots.map(shot=>({...shot,offline:null}))});
 const duplicate=run('seven',{change:shots=>[...shots,{...shots[3],shot_no:90}]});
 const contradiction=run('seven',{change:shots=>shots.map(shot=>[4,5].includes(shot.shot_no)
  ?{...shot,d_plane_tilt:-Math.abs(shot.d_plane_tilt)}:shot)});
 const goalStraight=run('nine',{goal:'Straight'}),goalDraw=run('nine',{goal:'Draw'});
 const missingShape=run('nine',{goal:'Straight',change:shots=>shots.map(shot=>({...shot,spin_axis:null}))});
 const isolatedContact=run('nine',{change:shots=>shots.map(shot=>shot.shot_no===11?shot:{...shot,impact_offset:0,impact_height:0})});
 const equivalentUnits=parseCsv('carry_yd,club_speed_mph,side_ft,low_point_distance_in\\n140,82,-21,3.5A\\n140,82,0,1.5B');
 const shared=run('nine',{change:()=>Array.from({length:10},(_,i)=>{
  const high=i>=5,shift=(i%5)*.2;
  return {club:'9 Iron',shot_no:i+1,carry:(high?145:118)+shift,offline:0,apex:(high?85:44)+shift,
   dyn_loft:(high?28:19)+shift,launch:(high?20:13)+shift,ball_speed:103+shift,club_speed:75+shift,
   spin:5500,spin_axis:0,launch_dir:0,low_point:4,impact_offset:0,impact_height:0};
 })});
 return {originals,mirrored,reordered,sparse,edge,loneMiss,noLanding,duplicate,contradiction,goalStraight,goalDraw,
  missingShape,isolatedContact,equivalentUnits,shared};
})()`, vm.createContext(Object.assign(context, {elementForTest: element})));

const plain = value => JSON.parse(JSON.stringify(value));
const {originals, mirrored, reordered, sparse} = acceptance;
const expectedCounts = {seven:[11,8],nine:[11,11],eight:[10,6],otherEight:[10,4],driver:[10,5],unknown:[11,5],hybrid:[10,7]};
const expectedPriorities = {
  seven:["LandingDirection"],nine:["StrikeQuality"],eight:["LandingDirection"],
  otherEight:["LandingDirection","Distance"],driver:["LandingDirection","Distance"],
  unknown:["LandingDirection","Distance"],hybrid:["LandingDirection"],
};
const directionKeys = ["Direction", "LandingDirection", "Curve"];
for (const [name, [shots, onTarget]] of Object.entries(expectedCounts)) {
  const first = originals[name];
  assert.deepEqual([first.count, first.landing], [shots, onTarget], name + " import and landing");
  assert.deepEqual(plain(first.keys), expectedPriorities[name], name + " accepted Phase 1 practice priorities");
  assert.deepEqual(plain(mirrored[name].keys), plain(first.keys), name + " mirrored outcome priorities");
  assert.deepEqual(plain(mirrored[name].options), plain(first.options), name + " mirrored impact evidence");
  assert.deepEqual(plain(reordered[name].keys), plain(first.keys), name + " reordered shot outcomes");
  assert.deepEqual(plain(reordered[name].focus), plain(first.focus), name + " reordered practice focus");
  assert.ok(sparse[name].options.every(group=>group.length===0), name + " missing delivery readings cannot become causes");
}
for (const [name, item] of Object.entries(acceptance).flatMap(([key, value]) =>
  ["originals", "mirrored", "reordered", "sparse"].includes(key) ? Object.entries(value).map(([name, report])=>[key+"."+name,report]) : [[key,value]]
)) {
  if (!item.ids) continue;
  assert.deepEqual(plain(item.ids[0]), plain(item.ids[1]), name + " cause cards and practice cards agree");
  assert.deepEqual(plain(item.ids[0]), plain(item.ids[2]), name + " recap agrees with practice cards");
  assert.equal(item.ids[0].length, item.keys.length, name + " one group per priority");
  assert.equal([...item.work.matchAll(/class="priority-problem"/g)].length, item.keys.length, name + " every card gives a practice action");
  for (const card of item.causes.split('data-practice-id=').slice(1)) {
    assert.match(card, /<\/h4><(?:p|div)/, name + " every cause card explains the available evidence");
  }
  assert.ok(item.keys.length <= 2, name + " maximum two practice priorities");
  assert.ok(item.keys.filter(key=>directionKeys.includes(key)).length <= 1, name + " no duplicate direction priorities");
  const factors = item.options.flatMap(group=>plain(group));
  assert.equal(new Set(factors).size, factors.length, name + " unique club factors");
  assert.deepEqual([...item.work.matchAll(/<h3>(.*?)<\/h3>/g)].slice(0,item.keys.length).map(match=>match[1]),
    [...item.causes.matchAll(/<h4>(.*?)<\/h4>/g)].map(match=>match[1]), name + " same headings in both sections");
}
assert.deepEqual(plain(originals.seven.focus), ["face_to_path"]);
assert.deepEqual(plain(originals.seven.evidenceShots), [4,5]);
assert.match(originals.seven.work,/>Reduce your right misses<\/span>/);
assert.match(mirrored.seven.work,/>Reduce your left misses<\/span>/);
assert.deepEqual(plain(acceptance.edge.focus), ["face_to_path"], "a 0.2 yd boundary move leaves the repeated curve evidence intact");
assert.equal(acceptance.edge.landing, 9);
assert.ok(acceptance.loneMiss.keys.every(key=>!directionKeys.includes(key)), "one direction miss cannot set a practice priority");
assert.equal(acceptance.duplicate.duplicates, 1);
assert.deepEqual(plain(acceptance.duplicate.focus), ["face_to_path"]);
assert.deepEqual(plain(acceptance.contradiction.focus), [null], "disagreeing tilt prevents an unsupported face-to-path prescription");
assert.match(acceptance.contradiction.causes,/2 of 2 clear right misses.*curved farther off line/);
assert.match(acceptance.contradiction.causes,/0 of 2 shots.*Recheck strike location/);
assert.match(acceptance.contradiction.work,/face spray.*start window/);
assert.deepEqual(plain(originals.nine.focus), ["centeredness_mm"]);
assert.equal(originals.nine.notice[0][0], 4);
assert.match(originals.nine.notice[0][2], /^Impact was 13 mm low/);
assert.deepEqual(plain(acceptance.noLanding.focus), ["centeredness_mm"], "a missing finish cannot create a direction diagnosis");
assert.ok(!acceptance.isolatedContact.keys.includes("StrikeQuality"), "an isolated contact issue does not set the session strike priority");
assert.deepEqual(plain(acceptance.goalStraight.keys), ["Curve", "StrikeQuality"]);
assert.deepEqual(plain(acceptance.goalDraw.keys), ["StrikeQuality"], "a playable draw already meets a selected draw goal");
assert.ok(!acceptance.missingShape.keys.includes("Curve"));
assert.match(acceptance.missingShape.gaps.join(" "),/could not confirm the selected shot shape/);
assert.deepEqual(plain(originals.eight.focus), ["face_to_path"]);
assert.deepEqual(plain(originals.otherEight.keys), ["LandingDirection", "Distance"]);
assert.deepEqual(new Set(originals.otherEight.options[0]), new Set(["face_to_path","face_angle"]));
assert.equal(originals.otherEight.notice[0][0], 1);
assert.doesNotMatch(originals.otherEight.notice[0][2], /impact was/);
assert.deepEqual(plain(originals.driver.keys), ["LandingDirection","Distance"]);
assert.ok(originals.driver.conflict.includes(8));
assert.deepEqual(plain(originals.driver.tilt), [0]);
assert.doesNotMatch(originals.driver.causes, /D-plane tilt was close/);
assert.equal(originals.unknown.hasHeightBand, false);
assert.ok(!originals.unknown.options.flat().includes("low_point_delivery"));
assert.equal(originals.hybrid.notice[0][0], 9);
assert.ok(!originals.hybrid.keys.includes("Height"));
assert.deepEqual(plain(acceptance.equivalentUnits.map(shot=>[shot.offline,shot.low_point])), [[-7,3.5],[0,-1.5]]);
assert.deepEqual(plain(acceptance.shared.focus), ["dyn_loft"]);
assert.deepEqual(plain(acceptance.shared.related), ["Height"], "one evidenced delivery factor can support two outcome goals without duplicating its card");
console.log("Report acceptance passed for all seven CSVs and mirrors, reordered, sparse and boundary variants.");

const phaseOne = vm.runInContext(`(() => {
 const shots=(count,make)=>Array.from({length:count},(_,i)=>({
  shot_no:i+1,carry:100,offline:0,launch_dir:0,spin_axis:0,...make(i),
 }));
 const run=(rows,goal,settings={})=>{
  club=settings.club||'Short iron (8-PW)';
  level=settings.level||'mid';hand=settings.hand||'right';
  mode=goal?'specific':'normal';shape=goal;traj=null;
  knowledge(prepareShots(rows).shots);
  const {pattern,goalMatch,accuracy,rows:reportRows}=BR[0];
  const curve=reportRows.find(row=>row.dim==='Curve');
  if(settings.chart)drawDisp2();
  return {
   counts:pattern.counts,shapeCoverage:pattern.eligible,patternStatus:pattern.status,
   goal:[goalMatch.status,goalMatch.matched,goalMatch.eligible,goalMatch.total],
   accuracy:[accuracy.verdict,accuracy.onTarget,accuracy.eligible,accuracy.total],
   material:accuracy.material.length,issue:accuracy.issue,twoSided:accuracy.twoSided,
   misses:outcomePriorities().map(priority=>priority.key),
   curve:curve?rowHeadline(curve):null,chart:settings.chart?$('disp').innerHTML:null,
  };
 };
 const clubs=['Driver','Fairway wood','Hybrid','Long iron (3-4)','Mid iron (5-7)','Short iron (8-PW)','Wedge','Unknown'];
 const levels=['beg','high','mid','low'];
 const targets={Straight:[.25,1],Draw:[1,-4],Fade:[-1,4]};
 const matrix=[];
 for(const name of clubs)for(const playerLevel of levels)for(const [goal,[launch,spin]] of Object.entries(targets)){
  for(const handed of ['right','left']){
   const sign=handed==='left'?-1:1;
   const rows=shots(10,i=>({club:name,carry:100+i,offline:sign*(i%2?3:-3),launch_dir:sign*launch,spin_axis:sign*spin}));
   matrix.push({club:name,level:playerLevel,intended:goal,handed,
    ...run(rows,goal,{club:name,level:playerLevel,hand:handed})});
  }
 }
 const accurate=shots(10,i=>({offline:i%2?5:-5,launch_dir:.25,spin_axis:1,club_speed:75+i/10}));
 const draw=(i,offset)=>({carry:100+i,offline:offset,launch_dir:.25,spin_axis:-4});
 const checks={
  straight:run(accurate,'Straight',{chart:true}),
  tightMisses:run(shots(10,i=>({carry:100+i,offline:9})),'Straight',{chart:true}),
  centeredSpread:run(shots(10,i=>({carry:100+i,offline:i%2?9:-9})),null),
  extreme:run(shots(10,i=>({carry:100+i,offline:i===9?40:0})), 'Straight'),
  accurateDraw:run(shots(10,i=>draw(i,0)),'Straight',{chart:true}),
  missedDraw:run(shots(10,i=>draw(i,-10)),'Draw'),
  combined:run(shots(10,i=>draw(i,-10)),'Fade'),
  missingShape:run(shots(10,i=>({carry:100+i,launch_dir:null})),'Straight',{chart:true}),
  missingLanding:run(shots(10,i=>({carry:100+i,offline:null})),'Straight'),
  belowHalf:run(shots(10,i=>({carry:100+i,spin_axis:i<4?0:null,offline:i<4?1:null})),'Straight'),
  exactHalf:run(shots(10,i=>({carry:100+i,spin_axis:i<5?0:null,offline:i<5?1:null})),'Straight'),
  seventy:run(shots(10,i=>i<7?{carry:100+i}:draw(i,0)),'Straight'),
  sixty:run(shots(10,i=>i<6?{carry:100+i}:draw(i,0)),'Straight'),
 };
 const shapes=[[.5,1],[-.5,-1],[.5001,1],[-.5001,-1],[0,-1.0001],[0,1.0001],
  [-.5001,-2],[.5001,2],[null,2],[0,null]].map(([launch_dir,spin_axis])=>classifyShotPattern({launch_dir,spin_axis}).shape);
 const landings=[-5,5,-5.01,5.01,null].map(offline=>evaluateShotAccuracy({carry:100,offline}).status);
 const zeroCarry=evaluateShotAccuracy({carry:0,offline:0}).status;
 return {matrix,checks,shapes,landings,zeroCarry,
  localized:window.__tz('Straight. On target. Carry 100 yd, on the target line.')};
})()`,context);

assert.equal(phaseOne.matrix.length,192);
for(const item of phaseOne.matrix){
  const label=[item.club,item.level,item.intended,item.handed].join(" / ");
  assert.deepEqual(plain(item.counts),{[item.intended]:10},label);
  assert.deepEqual(plain(item.goal),["match",10,10,10],label);
  assert.deepEqual(plain(item.accuracy),["pass",10,10,10],label);
}
const expectedPhaseOne={
  straight:[["match",10,10,10],["pass",10,10,10],{Straight:10}],
  tightMisses:[["match",10,10,10],["fail",0,10,10],{Straight:10}],
  centeredSpread:[["not_requested",0,10,10],["fail",0,10,10],{Straight:10}],
  extreme:[["match",10,10,10],["pass",9,10,10],{Straight:10}],
  accurateDraw:[["mismatch",0,10,10],["pass",10,10,10],{Draw:10}],
  missedDraw:[["match",10,10,10],["fail",0,10,10],{Draw:10}],
  combined:[["mismatch",0,10,10],["fail",0,10,10],{Draw:10}],
  missingShape:[["insufficient_data",0,0,10],["pass",10,10,10],{}],
  missingLanding:[["match",10,10,10],[null,0,0,10],{Straight:10}],
  belowHalf:[["insufficient_data",4,4,10],[null,4,4,10],{Straight:4}],
  exactHalf:[["match",5,5,10],["pass",5,5,10],{Straight:5}],
  seventy:[["match",7,10,10],["pass",10,10,10],{Straight:7,Draw:3}],
  sixty:[["mismatch",6,10,10],["pass",10,10,10],{Straight:6,Draw:4}],
};
const checks=phaseOne.checks;
for(const [name,expected] of Object.entries(expectedPhaseOne)){
  const {goal,accuracy,counts}=checks[name];
  assert.deepEqual(plain([goal,accuracy,counts]),expected,name);
}
assert.deepEqual(plain(phaseOne.shapes),["Straight","Straight","Push","Pull","Draw","Fade","Hook","Slice",null,null]);
assert.deepEqual(plain(phaseOne.landings),["on_target","on_target","miss","miss","insufficient_data"]);
assert.equal(phaseOne.zeroCarry,"insufficient_data");
assert.equal(checks.missingShape.patternStatus,"insufficient_data");
assert.equal(checks.missingShape.shapeCoverage,0);
assert.equal(checks.centeredSpread.twoSided,true);
assert.equal(checks.tightMisses.twoSided,false);
assert.equal(checks.extreme.material,1);
assert.equal(checks.extreme.issue,false);
assert.equal(checks.straight.curve,"Repeatable straight");
assert.ok(!checks.straight.misses.includes("Curve"));
assert.match(checks.straight.chart,/10 of 10 shots matched your straight goal/);
assert.match(checks.straight.chart,/<title>Straight. On target./);
assert.match(checks.tightMisses.chart,/<title>Straight. Outside target./);
assert.match(checks.accurateDraw.chart,/<title>Draw. On target./);
assert.match(checks.missingShape.chart,/<title>Shape unavailable. On target./);
assert.equal(checks.sixty.curve,"Only 6 of 10 shots matched your straight goal");
assert.equal(phaseOne.localized,"直球。落在目標範圍內。飛行 100 碼，落在目標線上。");
console.log("Phase 1 regression passed: 192 club/handicap/goal/handedness combinations, 13 outcome scenarios, and shape and accuracy boundary checks.");

const evaluateConsistency = context.window.ShotModel.evaluateConsistency;
const consistencyCases = [
  {name:"all inside",values:[2.8,2.9,3.1,3.2],tolerance:.5,expected:["PASS",4,4]},
  {name:"one outside",values:[0,0,0,1],tolerance:.5,expected:["FAIL",4,3]},
  {name:"both boundaries",values:[2.5,2.9,3.1,3.5],tolerance:.5,expected:["PASS",4,4]},
  {name:"marginally beyond",values:[2.5,2.9,3.1,3.5000000000000004],tolerance:.5,expected:["FAIL",4,2]},
  {name:"signed decimal boundary",values:[-2.47,-2,-2,-1.53],tolerance:.47,expected:["PASS",4,4]},
  {name:"mean at zero",values:[-1,0,0,1],tolerance:1,expected:["PASS",4,4]},
  {name:"identical",values:[0,0,0,0],tolerance:0,expected:["PASS",4,4]},
  {name:"zero tolerance",values:[0,0,0,1],tolerance:0,expected:["FAIL",4,0]},
  {name:"nine identical and one extreme",values:[...Array(9).fill(100),150],tolerance:5,expected:["FAIL",10,9]},
  {name:"too many missing",values:[0,0,0,null,undefined,"",NaN,Infinity],tolerance:1,expected:["INSUFFICIENT_DATA",3,null]},
  {name:"enough valid including zero",values:[-1,0,0,1,null,Infinity],tolerance:1,expected:["PASS",4,4]},
  {name:"all missing",values:[null,undefined,"",NaN],tolerance:1,expected:["INSUFFICIENT_DATA",0,null]},
];
for(const {name,values,tolerance,expected} of consistencyCases){
  const result=evaluateConsistency(values,{method:"MEAN_BAND",tolerance});
  assert.equal(result.method,"MEAN_BAND");
  assert.deepEqual([result.status,result.count,result.inside],expected,name);
  assert.deepEqual(result,evaluateConsistency([...values].reverse(),{tolerance}),name+" reversed");
}
const faceBoundary=evaluateConsistency([2.5,2.9,3.1,3.5],{tolerance:.5});
assert.deepEqual([faceBoundary.mean,faceBoundary.lower,faceBoundary.upper,faceBoundary.maxDeviation],[3,2.5,3.5,.5]);
const carryBoundary=evaluateConsistency([95,100,100,105],{fraction:.05});
assert.deepEqual([carryBoundary.status,carryBoundary.tolerance,carryBoundary.lower,carryBoundary.upper],["PASS",5,95,105]);
const offlineBoundary=evaluateConsistency([-12,-6,-6,0],{fraction:.06,reference:100});
assert.deepEqual([offlineBoundary.status,offlineBoundary.mean,offlineBoundary.tolerance],["PASS",-6,6]);
assert.equal(evaluateConsistency([0,0,0,0],{fraction:.06,reference:null}).status,"INSUFFICIENT_DATA");
assert.equal(evaluateConsistency([1,1,1,1],{tolerance:0,minimum:5}).status,"INSUFFICIENT_DATA");
const rangeCases=[
  {name:"exact decimal boundary",values:[10.4,10.4,10.5,10.7,10.7],tolerance:.3,expected:["PASS",5,.3]},
  {name:"just above boundary",values:[10.4,10.4,10.5,10.7,10.700000000000001],tolerance:.3,expected:["FAIL",5,.300000000000001]},
  {name:"one high outlier",values:[...Array(9).fill(60),90],tolerance:18,expected:["FAIL",10,30]},
  {name:"enough valid samples",values:[44,44,44,44,62,null,NaN,undefined],tolerance:18,expected:["PASS",5,18]},
  {name:"sparse heights",values:[44,44,62,null,NaN,undefined],tolerance:18,expected:["INSUFFICIENT_DATA",3,18]},
  {name:"no heights",values:[null,NaN,Infinity,undefined],tolerance:18,expected:["INSUFFICIENT_DATA",0,null]},
];
for(const {name,values,tolerance,expected} of rangeCases){
  const options={method:"TOTAL_RANGE",tolerance,minimum:5};
  const result=evaluateConsistency(values,options);
  assert.equal(result.method,"TOTAL_RANGE");
  assert.deepEqual([result.status,result.count,result.observedRange],expected,name);
  assert.equal(result.maxDeviation,null);
  assert.deepEqual(result,evaluateConsistency([...values].reverse(),options),name+" reversed");
}
const skewedHeights=[44,44,44,44,62];
assert.equal(evaluateConsistency(skewedHeights,{method:"TOTAL_RANGE",tolerance:18}).status,"PASS");
assert.equal(evaluateConsistency(skewedHeights,{method:"MEAN_BAND",tolerance:9}).status,"FAIL");

const phaseTwo = vm.runInContext(`(() => {
 const input=(count,build)=>Array.from({length:count},(_,i)=>({
  shot_no:i+1,carry:100,offline:0,apex:60,launch_dir:0,spin_axis:0,
  club_speed:75,ball_speed:102,face_angle:0,...build(i),
 }));
 const results=(name,playerLevel,shots)=>{
  club=name;level=playerLevel;mode='normal';shape=null;traj=null;hand='right';
  knowledge(shots);
  return deterministicReport();
 };
 const hierarchy=[];
 for(const name of ['PW','9 Iron','7 Iron','4 Iron','5 Hybrid','3 Wood','Driver','Unknown']){
  for(const handicap of ['beg','high','mid','low','tour','unk']){
   const readings=input(10,i=>({
    face_angle:i%2?2:-2,apex:i%2?67:53,swing_radius:i%2?40.9:39.1,
    impact_offset:i%2?10.6:-10.6,club:name,
   }));
   const {metrics}=results(name,handicap,readings).consistency[0];
   hierarchy.push({club:name,handicap,metrics});
  }
 }
 const report=results('7 Iron','mid',input(10,i=>({
  carry:i===9?150:100,face_angle:i===9?20:0,
  path:i<3?0:null,swing_plane:i<3?58:null,impact_offset:i<7?0:null,impact_height:i>=7?0:null,
 })));
 draw(report);
 const mixed={report,disp:$('disp').innerHTML,tiles:$('cons').innerHTML,practice:$('weak').innerHTML};
 const edgeReport=results('7 Iron','mid',input(4,i=>({face_angle:[-3.75,0,0,3.75][i]})));
 drawCons5();
 const displayAtBoundary=$('cons').innerHTML;
 const sparse=results('7 Iron','mid',input(12,i=>({carry:i<5?100:null,apex:i<5?60:null}))).consistency[0].metrics;
 const unknown=results('Unknown','mid',input(5,i=>({
  club:'Unknown',club_speed:null,apex:[60,60,60,60,72][i],
 }))).consistency[0].metrics;
 flightCards2();
 const unknownCard=$('flight').innerHTML;
 const heightBoundaries={};
 for(const [handicap,limitFt] of Object.entries({beg:18,high:18,mid:18,low:12,tour:9,unk:18})){
  const heights=[60,60,60,60,60+limitFt];
  heightBoundaries[handicap]=[
   heightConsistency(heights,handicap),heightConsistency([...heights.slice(0,4),60+limitFt+.01],handicap),
  ];
 }
 return {hierarchy,mixed,edge:edgeReport.consistency[0].metrics.face_angle,displayAtBoundary,sparse,unknown,
  unknownCard,heightBoundaries,zh:window.__tz('Range (Max − Min): 12 ft.')};
})()`,context);
assert.equal(phaseTwo.hierarchy.length,48);
const faceLimits={beg:8.4,high:6,mid:3.75,low:2.25,tour:1.2,unk:3.75};
const strikeLimits={beg:19.8,high:14.1,mid:10.6,low:5.7,tour:2.8,unk:10.6};
const heightLimits={beg:18,high:18,mid:18,low:12,tour:9,unk:18};
const radiusLimits={PW:.75,"9 Iron":1,"7 Iron":1};
for(const {club,handicap,metrics} of phaseTwo.hierarchy){
  const label=club+" / "+handicap;
  assert.deepEqual([metrics.face_angle.tolerance,metrics.face_angle.status],
    [faceLimits[handicap],handicap==="tour"?"FAIL":"PASS"],label+" face");
  assert.deepEqual([metrics.apex.method,metrics.apex.tolerance,metrics.apex.status],
    ["TOTAL_RANGE",heightLimits[handicap],["low","tour"].includes(handicap)?"FAIL":"PASS"],label+" height");
  assert.deepEqual([metrics.impact_offset.tolerance,metrics.impact_offset.status],
    [strikeLimits[handicap],["low","tour"].includes(handicap)?"FAIL":"PASS"],label+" strike");
  assert.deepEqual([metrics.swing_radius.tolerance,metrics.swing_radius.status],
    [radiusLimits[club]??1.3,club==="PW"?"FAIL":"PASS"],label+" radius");
}
for(const [handicap,[atLimit,aboveLimit]] of Object.entries(phaseTwo.heightBoundaries)){
  assert.deepEqual([atLimit.observedRange,atLimit.tolerance,atLimit.status,aboveLimit.status],
    [heightLimits[handicap],heightLimits[handicap],"PASS","FAIL"],handicap+" inclusive height limit");
}
const mixedMetrics=phaseTwo.mixed.report.consistency[0].metrics;
assert.deepEqual([mixedMetrics.carry.status,mixedMetrics.carry.count,mixedMetrics.carry.inside,mixedMetrics.carry.mean,
  mixedMetrics.carry.tolerance,mixedMetrics.carry.maxDeviation],["FAIL",10,9,105,5.25,45]);
assert.equal(mixedMetrics.face_angle.status,"FAIL");
assert.equal(mixedMetrics.club_speed.status,"PASS");
assert.equal(mixedMetrics.ball_speed.status,"PASS");
assert.equal(mixedMetrics.path.status,"INSUFFICIENT_DATA");
assert.equal(mixedMetrics.swing_plane.status,"INSUFFICIENT_DATA");
assert.equal(mixedMetrics.centeredness_mm.count,0,"horizontal and vertical readings must be paired for strike distance");
assert.equal(mixedMetrics.impact_offset.status,"PASS");
assert.equal(mixedMetrics.impact_height.status,"INSUFFICIENT_DATA");
assert.equal(phaseTwo.mixed.report.priorities.length,0,"isolated consistency failures do not create practice priorities");
assert.doesNotMatch(phaseTwo.mixed.report.strengths.join(" "),/carries stayed within/);
assert.match(phaseTwo.mixed.disp,/Carry distance is not steady/);
assert.match(phaseTwo.mixed.disp,/Mean ± Tolerance/);
assert.doesNotMatch(phaseTwo.mixed.disp,/Carry distance is steady/);
assert.match(phaseTwo.mixed.practice,/No practice priority stands out/);
assert.match(phaseTwo.mixed.tiles,/Face angle.*?Consistency: <b>±18°<\/b>.*?Consistency rating: Needs work/);
assert.equal(phaseTwo.edge.status,"PASS");
assert.equal(phaseTwo.edge.method,"MEAN_BAND");
assert.match(phaseTwo.displayAtBoundary,/Mean ± Tolerance/);
assert.match(phaseTwo.displayAtBoundary,/Face angle.*?Consistency: <b>±3\.75°<\/b>.*?Consistency rating: Good/);
assert.deepEqual([phaseTwo.sparse.carry.status,phaseTwo.sparse.carry.minimum,phaseTwo.sparse.apex.status],
  ["INSUFFICIENT_DATA",6,"PASS"],"each metric keeps its own coverage rule");
assert.equal(phaseTwo.unknown.apex.status,"PASS","unknown club and missing speed still allow a height consistency assessment");
assert.match(phaseTwo.unknownCard,/Steady height.*Confirm the club.*Range \(Max − Min\): 12 ft\..*Goal: height range within 6 yards\./);
assert.equal(phaseTwo.zh,"範圍（最大值 − 最小值）：12 呎。");
assert.equal(context.RESULT1.priorities[0].title,"Raise your flight","an isolated height failure does not change the existing practice recommendation");
console.log("Phase 2 regression passed: 12 mean-band and 6 total-range cases and their reversals, 48 club/handicap combinations, every height limit, and report and priority checks.");

const mixedDriver = vm.runInContext(`(() => {
 club='Driver';mode='normal';shape=null;traj=null;hand='right';level='low';
 const input=userDriverRows.map((shot,index)=>{
  // Reproduce the 11-shot performance fixture with a 3-of-7 tilt-quality scenario.
  // The individual tilt and impact readings are unavailable in the screenshot.
  const close=[0,2,6].includes(index);
  const tilt=Math.abs(shot.spin_axis)>=3?shot.spin_axis+Math.sign(shot.spin_axis)*(close?0.5:8):null;
  return {...shot,shot_no:index+1,d_plane_tilt:tilt,ball_speed:null,smash:null,
   impact_offset:null,impact_height:null,launch:null,dyn_loft:null,aoa:null,low_point:null,spin_loft:null,apex:null};
 });
 knowledge(input);
 const report=deterministicReport();
 draw(report);
 return {report,work:$('weak').innerHTML,causes:$('bridge').innerHTML};
})()`,context);
assert.deepEqual(plain(mixedDriver.report.priorities.map(priority=>priority.key)),["LandingDirection","Distance"]);
assert.equal(mixedDriver.report.practicePlan[0].factors[0].key,"face_to_path");
assert.equal(mixedDriver.report.practicePlan[0].factors[0].confidence,"low");
assert.match(mixedDriver.work,/>Reduce your right misses<\/span>/);
assert.match(mixedDriver.work,/face spray.*start window/);
assert.match(mixedDriver.work,/>Make your carry more repeatable<\/span>/);
assert.match(mixedDriver.work,/Log ball speed, launch and carry/);
assert.match(mixedDriver.causes,/6 of 6 clear right misses.*curved farther off line/);
assert.match(mixedDriver.causes,/3 of 7 shots with both readings.*Recheck strike location/);
assert.match(mixedDriver.causes,/3 shots carried 208\.1–217\.3 yd/);
assert.match(mixedDriver.causes,/Median club speed was 105\.9 mph.*103\.5 mph/);
assert.match(mixedDriver.causes,/Compare ball speed first on shots with similar club speed/);
assert.doesNotMatch(mixedDriver.causes,/Comparable club readings are still needed/);

const carryClues=vm.runInContext(`(() => {
 const compare=[
  {shot_no:1,club_speed:104,ball_speed:150.8,launch:15,spin:2300},
  {shot_no:2,club_speed:105,ball_speed:152.25,launch:16,spin:2500},
 ];
 const short=compare.map(shot=>({...shot,ball_speed:shot.ball_speed-4,launch:shot.launch-2}));
 const launch=compare.map(shot=>({...shot,launch:shot.launch-2}));
 const spin=compare.map(shot=>({...shot,spin:shot.spin+700}));
 const slower=compare.map(shot=>({...shot,club_speed:shot.club_speed-2,ball_speed:shot.ball_speed-2*1.45}));
 return [carryImpactComparison(short,compare)?.kind,carryImpactComparison(launch,compare)?.kind,
  carryImpactComparison(spin,compare)?.kind,carryImpactComparison(slower,compare),carryImpactComparison(short.slice(0,1),compare)];
})()`,context);
assert.deepEqual(plain(carryClues),["contact","launch","spin",null,null]);

console.log(JSON.stringify({
  specificHeight: context.RESULT1.summary,
  drawGoal: context.DRAW_REPORT.summary,
  coachAssessment: context.COACH_REPORT.summary,
  hybrid: {
    summary: context.HYBRID_REPORT.summary,
    priorities: Array.from(context.HYBRID_REPORT.priorities, item => item.title),
    notable: Array.from(context.HYBRID_REPORT.notable, item => item.title),
    confidence: context.HYBRID_REPORT.confidence,
  },
}, null, 2));

const analyzeGeneratedCsv = vm.runInContext(`(csv, settings) => {
  club = settings.club;
  level = settings.level;
  hand = settings.hand;
  mode = 'specific';
  shape = settings.goal;
  traj = null;
  knowledge(prepareShots(parseCsv(csv)).shots);

  const { pattern, goalMatch, accuracy, consistency: { carry, apex } } = CALC[0];
  const report = deterministicReport();
  draw(report);
  const ids = id => [...$(id).innerHTML.matchAll(/data-practice-id="([^"]+)"/g)].map(match => decodeURIComponent(match[1]));
  return {
    numeric: {
      carry: [carry.method, carry.count, carry.mean, carry.tolerance, carry.maxDeviation],
      apex: [apex.method, apex.count, apex.tolerance, apex.observedRange],
    },
    classification: {
      counts: pattern.counts,
      goal: [goalMatch.status, goalMatch.matched, goalMatch.eligible, goalMatch.total],
      accuracy: [accuracy.verdict, accuracy.onTarget, accuracy.eligible, accuracy.total],
      twoSided: accuracy.twoSided,
      carry: carry.status,
      apex: apex.status,
    },
    priorities: report.practicePlan.map(item => item.id),
    sections: ['weak', 'bridge', 'recap'].map(ids),
    unusual: report.notable.flatMap(event => event.shots),
  };
}`, context);
const generatedPhase3a = vm.runInContext(`(input,settings)=>{
 level=settings.level;hand=settings.hand;mode='specific';shape=settings.goal;traj=null;club=settings.club;
 const {shots}=prepareShots(parseCsv(input));
 knowledge(shots,{outcomesOnly:true});
 const decision=phase3aDecision();
 const {goalMatch:g,landingAccuracy:a,consistency:c}=decision.clubs[0].assessments;
 return JSON.parse(JSON.stringify({verdict:decision.classification,selected:decision.priorities.map(p=>p.id),
   findings:decision.findings.map(f=>f.type),official:{
    goal:[g.status,g.matched,g.eligible,g.total],accuracy:[a.verdict,a.onTarget,a.eligible,a.total],
    carry:c.carry.status,apex:c.apex.status,
   }}));
}`,context);
testGeneratedShots((csv, settings) => plain(analyzeGeneratedCsv(csv, settings)), undefined, generatedPhase3a);

const { testPhase3a } = await import("./test-phase3a.mjs");
await testPhase3a(vm, context);

const boundedReports = vm.runInContext(`(() => {
 const base = (i, name) => ({
  shot_no:i+1,club:name,carry:250+i/10,ball_speed:150+i/10,club_speed:104,
  apex:80,launch_dir:0,spin_axis:0,offline:0,
 });
 const run = (name, goal, shots) => {
  club=name; level='low'; hand='right'; mode='specific'; shape=goal; traj=null;
  knowledge(prepareShots(shots).shots);
  const report=deterministicReport();
  draw(report);
  return {
   keys:report.priorities.map(p=>p.key), factors:report.factors.map(f=>f.key),
   offline:report.consistency[0].metrics.offline.status,
   unusual:report.notable.map(event=>event.shots),
   en:report.summary,zh:report.summaryZh,summary:$('sum').innerHTML,
   work:$('weak').innerHTML,recap:$('recap').innerHTML,causes:$('bridge').innerHTML,
  };
 };
 const cases=[];
 for(const [name,goal] of [['Driver','Straight'],['7 Iron','Draw'],['9 Iron','Fade']]){
  const axis=goal==='Draw'?5:-5;
  for(const evidence of ['missing','partial','conflicting','supported']){
   const shots=Array.from({length:10},(_,i)=>({
    ...base(i,name),spin_axis:axis,
    ...(evidence==='missing'?{}:evidence==='partial'?{face_angle:0}:
      {face_angle:0,path:evidence==='supported'?-axis:axis}),
   }));
   cases.push({goal,evidence,...run(name,goal,shots)});
  }
 }
 const offlineMiss = showEvent => run('Driver','Straight',Array.from({length:10},(_,i)=>({
  ...base(i,'Driver'),offline:i===9?(showEvent?-48:12.4):0,
  launch_dir:i===9&&showEvent?-3:0,spin_axis:i===9&&showEvent?-15:0,
 })));
 return {cases,isolated:offlineMiss(true),noCard:offlineMiss(false)};
})()`,context);

for(const {goal,evidence,keys,factors,work,recap,causes} of boundedReports.cases){
 const label=goal+'/'+evidence;
 assert.deepEqual(plain(keys),["Curve"],label);
 assert.equal(factors.includes("face_to_path"),evidence==="supported",label);
 const [title]=work.match(/<span data-report-en="[^"]+" data-report-zh="[^"]+">[^<]+<\/span>/)||[];
 assert.ok(title,label);
 assert.match(title,/data-report-zh="[^"]*[\u3400-\u9fff]/,label);
 assert.doesNotMatch(title,/face|path|桿面|路徑/i,label);
 assert.ok(recap.includes(title)&&causes.includes(title),label+" same bilingual title across report sections");
 if(evidence==="supported")assert.match(causes,/Face to path agreed with the measured curve/,label);
}
for(const [name,item] of Object.entries({isolated:boundedReports.isolated,noCard:boundedReports.noCard})){
 assert.deepEqual(plain(item.keys),[],name);
 assert.equal(item.offline,"FAIL",name);
 assert.match(item.en,/No practice priority stands out.*Outside the consistency limits: landing offset/);
 assert.match(item.zh,/沒有需要優先練習的項目.*超出穩定度標準的項目：落點偏離/);
 assert.ok(item.summary.includes(item.en)&&item.summary.includes(item.zh),name);
 assert.doesNotMatch(item.en,/no clear performance problem|repeated|recurring/i);
}
assert.deepEqual(plain(boundedReports.isolated.unusual),[[10]]);
assert.deepEqual(plain(boundedReports.noCard.unusual),[]);
assert.equal(boundedReports.isolated.en.match(/big left-curve miss/g)?.length,1);
assert.equal(boundedReports.isolated.zh.match(/一球明顯往左彎/g)?.length,1);
assert.doesNotMatch(boundedReports.noCard.en,/miss/i);
assert.doesNotMatch(boundedReports.noCard.zh,/一球/);
console.log("Bilingual coaching and consistency-summary regressions passed.");

const examinerFollowUp = vm.runInContext(`(() => {
 const run = (readings, handedness) => {
  club=readings[0].club;level='low';hand=handedness;mode='specific';shape='Straight';traj=null;
  knowledge(prepareShots(readings).shots);
  const report=deterministicReport();
  draw(report);
  const titles=practiceActions(report.practicePlan).map(action=>action.title);
  return {keys:report.priorities.map(priority=>priority.key),titles,
   carry:report.consistency[0].metrics.carry.status,shapes:CALC[0].pattern.counts,
   causes:$('bridge').innerHTML,recap:$('recap').innerHTML,work:$('weak').innerHTML};
 };
 const base = i => ({shot_no:i+1,club:'7 Iron',carry:155+i/10,ball_speed:110+i/10,
  club_speed:85,apex:81,launch_dir:0,spin_axis:0,offline:0});
 const strike = (varying, name='7 Iron') => run(Array.from({length:10},(_,i)=>({
  ...base(i),club:name,impact_offset:i<6&&i%2?20:0,impact_height:0,ball_speed:i<6&&i%2?101+i/10:110+i/10,
  carry:varying?(i%2?170:135)+i/10:155+i/10,
 })),'right');
 const starts=[];
 for(const hand of ['right','left'])for(const type of ['Push','Pull']){
  const side=(hand==='left'?-1:1)*(type==='Push'?1:-1);
  starts.push({hand,type,...run(Array.from({length:10},(_,i)=>({
   ...base(i),launch_dir:side*3,offline:side*9,spin_axis:0,
  })),hand)});
 }
 return {stable:strike(false),variable:strike(true),driver:strike(false,'Driver'),starts};
})()`,context);
const ironTitle = /data-report-en="Make contact closer to the centre" data-report-zh="把擊球點移近桿面中心"/;
const driverTitle = /data-report-en="Move toward the driver strike zone" data-report-zh="把擊球點移近一號木目標區"/;
assert.equal(examinerFollowUp.stable.carry,"PASS");
assert.deepEqual(plain(examinerFollowUp.stable.keys),["StrikeQuality"]);
assert.match(examinerFollowUp.stable.titles[0],ironTitle);
assert.equal(examinerFollowUp.variable.carry,"FAIL");
assert.deepEqual(plain(examinerFollowUp.variable.keys),["Distance","StrikeQuality"]);
assert.match(examinerFollowUp.variable.titles[0],/data-report-en="Make your carry more repeatable"/);
assert.match(examinerFollowUp.variable.titles[1],ironTitle);
assert.equal(examinerFollowUp.driver.carry,"PASS");
assert.deepEqual(plain(examinerFollowUp.driver.keys),["StrikeQuality"]);
assert.match(examinerFollowUp.driver.titles[0],driverTitle);
for(const sample of [examinerFollowUp.driver,examinerFollowUp.stable,examinerFollowUp.variable,...examinerFollowUp.starts]){
 for(const title of sample.titles){
  assert.ok([sample.work,sample.causes,sample.recap].every(html=>html.includes(title)));
 }
}
for(const {hand,type,keys,shapes,titles} of examinerFollowUp.starts){
 const label=hand+" "+type;
 assert.deepEqual(plain(shapes),{[type]:10},label);
 assert.deepEqual(plain(keys),["Curve"],label);
 assert.match(titles[0],/data-report-en="Start closer to the target line" data-report-zh="讓球更接近目標線起飛"/,label);
}
console.log("Examiner follow-up regressions passed for strike efficiency and mirrored Push/Pull.");

const { testPhase3b } = await import("./test-phase3b.mjs");
testPhase3b(vm, context);
