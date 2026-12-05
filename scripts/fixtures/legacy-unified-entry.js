/* Frozen pre-simplification entry for regression coverage only. */
function benefitContexts(clubs){
 return clubs.map(({official,rows})=>({
  club:official.club,clubClass:cat(official.club),wedge:radCat(official.club)==='wedge',
  flightLimits:window.Phase3A.V1,lateralEvidence:window.Phase3A.lateralEvidence,
  startBoundary:PATTERN_LIMITS.startDegrees,curveBoundary:PATTERN_LIMITS.spinAxisDegrees,
  landingFraction:ACCURACY_LIMITS.landingFraction,strikeZone:strikeZone(official.club),
  evaluateConsistency,consistency:official.consistency,rows,
 }));
}

function analyzeLegacyCsvReport(text){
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
 const decision=window.PrioritySession.decideSession({
  clubs,decision:assessed,settings,handedness:hand,clubCategoryFor:radCat,benefitContexts:benefitContexts(clubs),
 });
 return window.AnalysisReport.build({
  assessed,decision,clubs,duplicates,shotCount:shots.length,readingFlags,landingPassRate:ACCURACY_LIMITS.passRate,
  measurements:Object.fromEntries(clubs.map(({official})=>[official.club,measurementFacts(official)])),
  context:{handedness:hand,level,selectedClub:club,intent:settings.intent},
 });
}
window.GolfAnalysis=Object.freeze({analyzeCsv:analyzeLegacyCsvReport});
