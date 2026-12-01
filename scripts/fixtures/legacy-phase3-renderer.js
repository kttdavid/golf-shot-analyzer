// Regression-only renderer from PR #11 to retain the old presentation checks.
// The production Worker never serves this fixture or uses it as a fallback.
function drawLegacyPhase3A(decision,duplicates=0){
 const model=window.Phase3AReport.buildReport(decision,hand,phase3bEvidence(decision));
 const paired=copy=>reportCopyHtml(copy.en,copy.zh);
 const list=items=>items.length?'<ul>'+items.map(item=>'<li>'+paired(item)+'</li>').join('')+'</ul>':'';
 const multi=model.clubs.length>1;
 const clubHeading=name=>multi?'<h4>'+esc(name)+'</h4>':'';
 drawAvail();drawDisp2(true);flightCards2(true);
 $('session-context').textContent=(multi?'Your clubs':model.clubs[0]?.club||'Your club')+' · '+SHOTS.length+' shots · '+reportModeLabel();
 $('sum').innerHTML=model.clubs.map(group=>clubHeading(group.club)+paired(group.summary)).join(multi?'<br>':'');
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
 $('weak').innerHTML=model.cards.length?model.cards.map(card=>
  '<div class="card summary-card outcome-priority" data-improvement-id="'+encodeURIComponent(card.id)+'">'
  +clubHeading(card.club)+'<h3>'+paired(card.title)+'</h3><p class="priority-problem">'+paired(card.evidence)+'</p>'
  +playerFocus(card)+'<details class="more-impact"><summary>'+paired({en:'Technical analysis',zh:'技術分析'})+'</summary>'
  +list(card.supporting)+list(card.impactDetails)+'<p class="notable-note">'+paired(card.impact)+'</p>'
  +list(card.impactNotes)+'</details></div>').join('')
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
 $('limits').classList.toggle('hide',!duplicates&&!readingFlags.length);
 $('limits').innerHTML=(duplicates?paired({en:'Duplicate shot rows removed: '+duplicates+'.',zh:'已移除 '+duplicates+' 筆重複球資料。'}):'')
  +list(readingFlags.map(flag=>({
   en:'Shot '+flag.shot+' had a suspect club-speed reading. It still counts toward official club-speed consistency.',
   zh:'第 '+flag.shot+' 球的桿頭速度讀值可疑，仍納入正式的桿頭速度穩定度計算。',
  })));
}
