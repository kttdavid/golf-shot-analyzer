/* Structured V2-C.1 report and a projection onto the current report layout. */
(() => {
  const pair = (en, zh) => ({ en, zh });
  const titles = {
    carryConsistency: pair('Make carry distance more repeatable', '提高飛行距離的穩定度'),
    landingAccuracy: pair('Improve landing accuracy', '提高落點準確度'),
    ballFlightRepeatability: pair('Improve ball-flight repeatability', '提高球路重現性'),
    trajectoryHeight: pair('Match your intended flight height more often', '提高指定彈道高度的達成率'),
    shotIntentionMismatch: pair('Match your intended ball flight more often', '提高指定球路的達成率'),
    distanceEfficiency: pair('Improve distance efficiency', '提高距離效率'),
  };
  const dimensions = { carryConsistency: 'carry', landingAccuracy: 'landing', ballFlightRepeatability: 'repeatability',
    trajectoryHeight: 'height', shotIntentionMismatch: 'shape', distanceEfficiency: 'carry' };
  const factorLabels = {
    centeredness: pair('Centeredness of contact', '擊球點接近桿面中心的程度'),
    faceAngle: pair('Face angle', '桿面角度'), clubPath: pair('Club path', '桿頭路徑'),
    attackAngle: pair('Attack angle', '入射角'), dynamicLoft: pair('Dynamic loft', '動態仰角'),
    clubSpeed: pair('Club speed', '桿頭速度'),
    lowPointDistance: pair('Low point distance', '最低點距離'), swingDirection: pair('Swing direction', '揮桿方向'),
    swingPlane: pair('Swing plane', '揮桿平面'), swingRadius: pair('Swing radius', '揮桿半徑'),
  };
  const phase3bFactors = { contact: 'centeredness', face_angle: 'faceAngle', path: 'clubPath',
    aoa: 'attackAngle', dyn_loft: 'dynamicLoft', club_speed: 'clubSpeed' };

  function factorSummary(item) {
    return item && { id: item.id, label: item.label, name: factorLabels[item.id], rank: item.rank ?? null,
      evidence: {
        dataSupported: item.physics.dataSupported, conditional: item.physics.conditional.length > 0,
        compared: item.physics.comparisons.length > 0, sources: [...new Set(item.context.map(record => record.source).filter(Boolean))],
      } };
  }

  function geometrySummary(item) {
    return { ...factorSummary(item), observations: item.context
      .filter(record => record.source === 'PHASE_3B_GEOMETRY')
      .map(({ priorityId, evidence }) => ({
        priorityId, level: evidence.level, comparisons: evidence.comparisons,
      })) };
  }

  function showFactors(items, prefix) {
    if (!items.length) return [];
    const values = items.map(item => factorLabels[item.id]);
    return [pair(prefix.en + ': ' + values.map(item => item.en).join(', ') + '.',
      prefix.zh + '：' + values.map(item => item.zh).join('、') + '。')];
  }

  function outcomeEvidence(problem) {
    const { counts, evaluable } = problem.materiality;
    if (!counts) return pair(problem.materiality.level ?? 'Materiality unresolved', problem.materiality.level ?? '偏差程度尚未確定');
    const label = problem.domain === 'carryConsistency' ? pair('carry tolerance', '飛行距離容許值') : pair('landing corridor', '落點範圍');
    return pair(counts[0] + ' of ' + evaluable + ' evaluated shots exceeded the ' + label.en + '.',
      evaluable + ' 球中有 ' + counts[0] + ' 球超過' + label.zh + '。');
  }

  function presentationFor(priority, hand, technicalAssessments) {
    const members = priority.members ?? [priority];
    const representative = members.find(member => priority.impactProxy && member.impactProxy === priority.impactProxy)
      ?? members.find(member => member.materiality.level === priority.materiality.level) ?? members[0];
    const dimension = representative.observation?.dimension ?? dimensions[representative.domain];
    const { focus } = priority;
    let title = titles[representative.domain];
    if (dimension === 'landing' && representative.impactProxy?.entries.length) {
      const misses = representative.impactProxy.entries.filter(entry => entry.ratio > 1);
      const signs = new Set(misses.map(entry => Math.sign(entry.signed) * (hand === 'left' ? -1 : 1)));
      if (signs.size === 1 && !signs.has(0)) title = signs.has(-1)
        ? pair('Reduce left-side landing misses', '減少落點偏左的失誤')
        : pair('Reduce right-side landing misses', '減少落點偏右的失誤');
    }
    const evidence = outcomeEvidence(representative);
    const existing = technicalAssessments[representative.id];
    const chosen = new Set(focus.impactFactors.filter(item => item.label !== 'POSSIBLE_FACTOR').map(item => item.id));
    // Reuse the current wording for approved Phase 3B directions. The
    // direction can appear only for a focus already selected by V2-B.
    const coaching = existing ? { ...existing, primary: focus.primaryFactor, suppressCombinedCaveat: true,
      recommendations: existing.recommendations.filter(item => chosen.has(phase3bFactors[item.factor])) } : null;
    const primary = factorLabels[focus.primaryFactor?.id] ?? pair('Not Determined', '尚未確定');
    const technical = {
      impact: pair('Primary Impact Factor: ' + primary.en, '主要影響因素：' + primary.zh),
      impactDetails: showFactors(focus.contributingFactors, pair('Comparison-supported factors', '有對照支持的因素')),
      impactNotes: [
        ...showFactors(focus.evidenceLedPossibleFactors, pair('Possible factors to investigate', '可進一步檢查的可能因素')),
        ...showFactors(focus.geometryFactors.filter(item => item.supported || item.physics.conditional.length),
          pair('Related swing geometry to review', '可查看的相關揮桿幾何')),
      ],
    };
    return { item: { id: priority.id, club: priority.club, dimension,
      supporting: priority.memberIds.filter(id => id !== priority.id && id !== representative.id),
      presentation: { title, evidence, technical } }, coaching };
  }

  const statusCopy = {
    SATISFACTORY: pair('No material performance problem was found in the assessed outcomes.', '已完成的表現評估未發現明顯問題。'),
    MONITORING: pair('Monitor the observed misses in another comparable session.', '請在下次可比較的練習中持續觀察這些偏差。'),
    INSUFFICIENT_EVIDENCE: pair('More usable measurements are needed to assess some outcomes.', '部分項目需要更多可用量測才能評估。'),
    NOT_ASSESSED: pair('There are no assessed outcomes in this sample.', '這組資料尚無已完成的表現評估。'),
    UNRESOLVED: pair('Some findings need more evidence or a choice before a priority can be confirmed.',
      '部分結果需要更多證據或選擇，才能確定改善重點。'),
  };

  function build({ assessed, decision, clubs, context, duplicates, shotCount, readingFlags }) {
    const hand = context.handedness;
    const selected = decision.priorities.map(priority => presentationFor(priority, hand, decision.technicalAssessments));
    const coaching = Object.fromEntries(selected.map(({ item, coaching }) => [item.id, coaching]));
    const display = window.Phase3AReport.buildReport({ ...assessed, priorities: selected.map(({ item }) => item) }, hand, coaching);
    const cards = display.cards.map((card, index) => ({ ...card, rank: decision.priorities[index].rank }));
    const clubViews = display.clubs.map(group => {
      const assessment = assessed.clubs.find(item => item.club === group.club).assessments;
      const consistency = assessment.consistency;
      const strengths = [...(group.landingPassed ? [group.landing] : []), ...group.metGoals];
      if (consistency.carry.status === 'PASS') strengths.push(pair('Carry distance stayed within its consistency tolerance.', '飛行距離維持在穩定度容許值內。'));
      if (consistency.apex.status === 'PASS') strengths.push(pair('Flight height stayed within its consistency range.', '彈道高度維持在穩定度容許範圍內。'));
      return { ...group, strengths };
    });
    const priorities = decision.priorities.map((priority, index) => ({
      id: priority.id, club: priority.club, rank: priority.rank, memberIds: priority.memberIds, shotIds: priority.shotIds,
      level: priority.materiality.level, formalTypes: priority.formalTypes,
      title: cards[index].title, summary: cards[index].evidence,
      primaryFactor: factorSummary(priority.focus.primaryFactor),
      contributingFactors: priority.focus.contributingFactors.map(factorSummary),
      possibleFactors: priority.focus.possibleFactors.map(factorSummary),
      selectedFactors: priority.focus.impactFactors.map(factorSummary),
      unrankedFactors: priority.focus.unrankedFactors.map(factorSummary),
      geometryFactors: priority.focus.geometryFactors.map(geometrySummary),
    }));
    return { version: '2-C.1', decisionAuthority: 'V2-B', context, duplicates, shotCount, status: decision.status,
      clubs: clubViews, cards, priorities, selectionMessage: statusCopy[decision.status] ?? null,
      monitoring: decision.monitoring, tiedCandidates: decision.tiedCandidates.map(({ id, club, memberIds, materiality }) =>
        ({ id, club, memberIds, level: materiality.level })),
      remainingSelectionSlots: decision.remainingSelectionSlots, unresolvedAssessments: decision.unresolvedAssessments,
      audit: { assessed, decision, clubs, readingFlags } };
  }

  window.AnalysisReport = Object.freeze({ build });
})();
