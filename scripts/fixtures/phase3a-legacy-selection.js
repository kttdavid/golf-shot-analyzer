/* Historical V1 priority policy. Loaded only by regression tests. */
(() => {
  const ids = rows => rows.map(row => row.id);
  const compareText = (a,b) => a === b ? 0 : a < b ? -1 : 1;
  const DIRECTION = new Set(['landing', 'start', 'curve', 'shape', 'repeatability']);
  const OUTCOME_ORDER = ['carry', 'landing', 'shape', 'repeatability', 'height', 'start', 'curve'];
  const precedence = (a, b) => OUTCOME_ORDER.indexOf(a) - OUTCOME_ORDER.indexOf(b);
  const bands = { SEVERE: 2, MEANINGFUL: 1 };
  const compareCandidate = (a, b) => bands[b.band] - bands[a.band]
    || Number(b.explicitGoal) - Number(a.explicitGoal)
    || b.count * a.eligible - a.count * b.eligible
    || precedence(a.dimension, b.dimension) || compareText(a.club, b.club) || compareText(a.id, b.id);

  function choosePriorities(observations) {
    const candidates = observations.filter(item => item.eligibleForPriority).sort(compareCandidate);
    const grouped = [];
    for (const candidate of candidates) {
      const target = grouped.find(group => group.club === candidate.club && related(group, candidate));
      if (!target) {
        grouped.push({ ...candidate, supporting: [] });
        continue;
      }
      // A demonstrated landing failure is the shared outcome when directional symptoms overlap.
      if (candidate.dimension === 'landing' && target.dimension !== 'landing'
        || candidate.dimension === 'shape' && ['start', 'curve'].includes(target.dimension)) {
        grouped.splice(grouped.indexOf(target), 1, {
          ...candidate, band: target.band, explicitGoal: candidate.explicitGoal || target.explicitGoal,
          supporting: [target.id, ...target.supporting],
        });
      } else {
        target.supporting.push(candidate.id);
        target.explicitGoal ||= candidate.explicitGoal;
      }
    }
    grouped.sort(compareCandidate);
    const selected = grouped.slice(0, 2);
    if (selected.length === 2 && !selected.some(item => item.explicitGoal)) {
      const protectedGoal = grouped.find(item => item.explicitGoal);
      if (protectedGoal) selected[1] = protectedGoal;
    }
    return selected;
  }

  function related(a, b) {
    if (a.dimension === b.dimension) return true;
    if (!DIRECTION.has(a.dimension) || !DIRECTION.has(b.dimension)) return false;
    const landing = a.dimension === 'landing' ? a : b.dimension === 'landing' ? b : null;
    if (landing) {
      const symptom = landing === a ? b : a;
      if (symptom.dimension === 'repeatability') {
        const wings = symptom.details.evidence.wings.map(ids);
        const misses = new Set(landing.shotIds);
        return landing.shotIds.every(id => wings.some(wing => wing.includes(id)))
          && wings.some(wing => wing.every(id => misses.has(id)));
      }
      return symptom.shotIds.length > 0 && symptom.shotIds.every(id => {
        const miss = landing.details.misses.find(row => row.id === id);
        const side = symptom.details.misses?.find(row => row.id === id)?.side
          ?? symptom.details.directions?.[id];
        return miss && side === miss.side;
      });
    }
    if (a.dimension === 'repeatability' || b.dimension === 'repeatability') return false;
    const shape = a.dimension === 'shape' ? a : b.dimension === 'shape' ? b : null;
    if (shape?.details.target === 'Straight') {
      const symptom = shape === a ? b : a;
      return symptom.shotIds.every(id => shape.shotIds.includes(id));
    }
    return a.shotIds.length > 0 && a.shotIds.length === b.shotIds.length
      && a.shotIds.every(id => b.shotIds.includes(id));
  }

  function phase3aDecision() {
    const assessed = window.Phase3A.assess(outcomeInputs(), outcomeSettings());
    const clubs = assessed.clubs.map(club => {
      const flight = club.assessments.ballFlightConsistency;
      if (flight.status !== 'MEANINGFUL_VARIATION') return club;
      const [first, second] = flight.evidence.wings;
      const observation = { id: club.club + ':repeatability', dimension: 'repeatability', club: club.club, details: flight,
        explicitGoal: false, band: 'MEANINGFUL', shotIds: [...new Set([...first, ...second].map(row => row.id))].sort(),
        count: Math.min(first.length, second.length), eligible: flight.eligible, characteristic: null, eligibleForPriority: true };
      return { ...club, observations: [...club.observations, observation] };
    });
    const observations = clubs.flatMap(club => club.observations);
    return { ...assessed, clubs, observations, priorities: choosePriorities(observations) };
  }
  function phase3bEvidence(decision) {
    return window.Phase3B.evaluate(decision, benefitContexts(outcomeInputs()).map(context => ({ ...context, radiusReference: RADREF[radCat(context.club)] })));
  }
function drawLegacyPhase3A(model,duplicates=0){
 const paired=copy=>reportCopyHtml(copy.en,copy.zh);
 const list=items=>items.length?'<ul>'+items.map(item=>'<li>'+paired(item)+'</li>').join('')+'</ul>':'';
 const multi=model.clubs.length>1;
 const clubHeading=name=>multi?'<h4>'+esc(name)+'</h4>':'';
 drawAvail();drawDisp2(true);flightCards2(true);
 drawCons5($('measurement-cards'),$('other-measurements'));
 $('session-context').textContent=(multi?'Your clubs':model.clubs[0]?.club||'Your club')+' · '+SHOTS.length+' shots · '+reportModeLabel();
 $('sum').innerHTML=model.clubs.map(group=>clubHeading(group.club)+paired(group.summary)).join(multi?'<br>':'');
 $('strong').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list(group.strengths??[
    ...(group.landingPassed?[group.landing]:[]),
  ...group.metGoals,
 ])).join('')||paired({en:'See the landing and height charts below.',zh:'請參閱下方的落點及彈道高度圖。'});
 const playerFocus=card=>card.player.recommendations.length
  ?'<h4>'+paired({en:'Recommended impact factors',zh:'建議改善的擊球因素'})+'</h4>'
   +card.player.recommendations.map(item=>'<div class="player-focus"><b>'+paired(item.direction)
    +'</b><p>'+paired(item.reason)+'</p><p class="mut">'+paired(item.objective)+'</p></div>').join('')
   +(card.player.caveat?'<p class="mut">'+paired(card.player.caveat)+'</p>':'')
  :'<p class="mut">'+(card.player.fallbackLabel?'<b>'+paired(card.player.fallbackLabel)+'</b> ':'')
   +paired(card.player.fallback)+'</p>';
 $('weak').innerHTML=model.cards.length?model.cards.map(card=>
  '<div class="card summary-card outcome-priority" data-improvement-id="'+encodeURIComponent(card.id)+'">'
  +clubHeading(card.club)+'<h3>'+paired(card.title)+'</h3><p class="priority-problem">'+paired(card.evidence)+'</p>'
  +playerFocus(card)+'</div>').join('')
  :'<div class="card summary-card"><h3>'+paired(model.selectionMessage??{en:'No improvement priority stands out in this sample.',zh:'這組球目前沒有突出的改善重點。'})+'</h3></div>';
 const unusual=model.clubs.flatMap(group=>group.isolated);
 $('notable-section').classList.toggle('hide',!unusual.length);
 $('notable').innerHTML=list(unusual);
 $('landing-assessment').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list([
  group.landing,group.flight,group.shapeGoal,group.shapesLine,
 ].filter(Boolean))).join('');
 $('height-assessment').innerHTML=model.clubs.filter(group=>group.heightGoal)
  .map(group=>clubHeading(group.club)+list([group.heightGoal])).join('');

 $('bridge').innerHTML=model.cards.length?model.cards.map((card,index)=>
  '<div class="factor-card"><p class="factor-priority">'+paired(card.rank===null
   ?{en:'Improvement priority',zh:'改善重點'}:{en:'Priority '+(card.rank??index+1),zh:'優先重點 '+(card.rank??index+1)})+'</p>'
  +clubHeading(card.club)+'<h4>'+paired(card.title)+'</h4>'
  +list(card.supporting)+list(card.impactDetails)
  +'<details class="more-impact"><summary>'+paired({en:'Technical analysis',zh:'技術分析'})+'</summary>'
  +'<p class="notable-note">'+paired(card.impact)+'</p>'+list(card.impactNotes)+'</details></div>').join('')
  :'<p class="mut">'+paired(model.selectionMessage??{en:'The practice list is clear. See other measurements for the detailed readings.',
   zh:'這次沒有列出優先練習項目。可展開其他量測查看詳細數據。'})+'</p>';

 $('cons').innerHTML=model.clubs.map(group=>clubHeading(group.club)+list(group.checks)).join('');
 const dataNotes=[
  {en:'Based on '+SHOTS.length+' shots.',zh:'以 '+SHOTS.length+' 球為基礎。'},
  ...(duplicates?[{en:'Duplicate shot rows removed: '+duplicates+'.',zh:'已移除 '+duplicates+' 筆重複球資料。'}]:[]),
  ...readingFlags.map(flag=>({
   en:'Shot '+flag.shot+' had a suspect club-speed reading. It still counts toward official club-speed consistency.',
   zh:'第 '+flag.shot+' 球的桿頭速度讀值可疑，仍納入正式的桿頭速度穩定度計算。',
  })),
 ];
 $('report-confidence').innerHTML=list(dataNotes)+model.clubs.map(group=>clubHeading(group.club)
  +list([group.landing,group.flight,group.shapeGoal,group.heightGoal,group.shapesLine,...group.extra].filter(Boolean))).join('');
 const focusList=model.cards.some(card=>card.rank===null)?'ul':'ol';
 $('recap').innerHTML=model.cards.length
  ?'<h3>'+paired({en:'Your next-session focus',zh:'下次練習重點'})+'</h3><'+focusList+' class="focus-list">'
    +model.cards.map(card=>'<li><b class="focus-goal">'+paired(card.title)+'</b></li>').join('')+'</'+focusList+'>'
  :'<h3>'+paired({en:'Your focus',zh:'你的練習重點'})+'</h3><p class="mut">'
    +paired(model.selectionMessage??{en:'Keep this pattern as your baseline and check it again after your next practice.',
      zh:'把這次的球路當作基準，下次練習後再比較。'})+'</p>';
}
  function drawPhase3A(decision, duplicates = 0) {
    drawLegacyPhase3A(window.Phase3AReport.buildReport(decision, hand, phase3bEvidence(decision)), duplicates);
  }
  globalThis.phase3aDecision = phase3aDecision;
  globalThis.phase3bEvidence = phase3bEvidence;
  globalThis.drawPhase3A = drawPhase3A;
})();
