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

  const join = (parts, separator = ' · ') => pair(parts.map(item => item.en).join(separator), parts.map(item => item.zh).join(separator));
  const numeric = n => String(Number(n.toFixed(2)));
  const metricFields = {
    centeredness: ['impact_offset', 'impact_height'], faceAngle: ['face_angle'], clubPath: ['path'],
    attackAngle: ['aoa'], dynamicLoft: ['dyn_loft'], clubSpeed: ['club_speed'],
    lowPointDistance: ['low_point'], swingDirection: ['swing_direction'], swingPlane: ['swing_plane'], swingRadius: ['swing_radius'],
  };
  const ballMetrics = {
    carry: pair('Carry distance', '飛行距離'), offline: pair('Landing position', '落點'),
    ballSpeed: pair('Ball speed', '球速'), launchAngle: pair('Launch angle', '起飛仰角'),
    launchDirection: pair('Start direction', '起飛方向'), spinAxis: pair('Spin axis', '旋轉軸'),
    spinRate: pair('Spin rate', '轉速'), apex: pair('Peak height', '最高點'),
  };
  const outcomeNames = titles;
  const flightFields = ['carry', 'offline', 'apex', 'launch', 'launch_dir', 'spin', 'spin_axis', 'ball_speed', 'landing_angle', 'curve'];
  const impactFields = ['impact_offset', 'impact_height', 'club_speed', 'face_angle', 'path', 'f2p', 'aoa', 'dyn_loft', 'sl', 'smash'];
  const geometryFields = ['swing_dir', 'swing_plane', 'swing_radius', 'low_point'];

  const physicsField = {
    carry: 'carry', offline: 'offline', apex: 'apex', launch: 'launchAngle', launch_dir: 'launchDirection',
    spin: 'spinRate', spin_axis: 'spinAxis', ball_speed: 'ballSpeed', smash: 'smashFactor',
    impact_offset: 'strikeOffset', impact_height: 'strikeHeight', club_speed: 'clubSpeed',
    face_angle: 'faceAngle', path: 'clubPath', f2p: 'faceToPath', aoa: 'attackAngle',
    dyn_loft: 'dynamicLoft', sl: 'spinLoft', swing_dir: 'swingDirection', swing_plane: 'swingPlane',
    swing_radius: 'swingRadius', low_point: 'lowPointDistance',
  };
  function measurementCoverage(club, physicsRows) {
    return [flightFields, impactFields, geometryFields].map(fields => fields.map(field => {
      const counts = { field, total: club.rows.length, available: 0, usable: 0, derived: 0, suspect: 0, conventionUnverified: 0 };
      for (const row of club.rows) {
        const reading = physicsRows.get(row.id)?.readings[physicsField[field]];
        const reported = reading?.reported;
        if (!Number.isFinite(reported?.value) && !Number.isFinite(row[field])) continue;
        counts.available++;
        const sourceField = field === 'sl' ? 'spin_loft' : field;
        const suspect = reported?.quality === 'SUSPECT' || row.evidenceUntrusted?.includes(sourceField)
          || row.untrusted?.includes(sourceField) || (field === 'curve' && row.curveConflict);
        const conventionUnverified = ['UNVERIFIED_CONVENTION', 'UNVERIFIED_FRAME'].includes(reported?.quality)
          || (field === 'curve' && row.curveSource !== 'tracked' && !row.curveConflict);
        if (reported?.provenance === 'derived_by_app' || reported?.provenance === 'calculated_by_device') counts.derived++;
        if (suspect) counts.suspect++;
        if (conventionUnverified) counts.conventionUnverified++;
        const usable = physicsField[field] ? Number.isFinite(reading?.value)
          : Number.isFinite(row[field]) && !suspect && !conventionUnverified;
        if (usable) counts.usable++;
      }
      return counts;
    }));
  }

  function trajectory(club, minimum) {
    const classified = club.rows.filter(row => row.heightClass && !row.untrusted?.includes('apex'));
    const classes = new Set(classified.map(row => row.heightClass));
    // No approved rule assigns a representative label to a mixed distribution.
    const label = classified.length >= minimum && classes.size === 1
      ? { low: pair('Low', '低'), medium: pair('Mid', '中'), high: pair('High', '高') }[classified[0].heightClass] : null;
    return { label, classified: classified.length, result: club.official.consistency.apex };
  }

  function strengthsFor(club, display, facts, measured, readingFlags) {
    const { official } = club, { consistency, accuracy, goalMatch, outcomes } = official;
    const metric = window.Phase3AReport.measurement;
    const items = [];
    const add = (title, evidence) => items.push({ title, evidence });
    if (accuracy.verdict === 'pass') add(pair('You found the target area', '落點掌握得不錯'), display.landing);
    if (goalMatch.status === 'match') add(pair('You produced your intended shape', '打出了指定球形'), display.shapeGoal);
    if (display.metGoals.includes(display.heightGoal)) add(pair('You matched your flight-height goal', '打出了指定高度'), display.heightGoal);
    for (const key of ['carry', 'apex']) {
      const result = consistency[key];
      if (result.status !== 'PASS') continue;
      const range = key === 'apex';
      const value = metric(range ? result.observedRange : result.maxDeviation, key), limit = metric(result.tolerance, key);
      add(range ? pair('Repeatable flight height', '彈道高度穩定') : pair('Repeatable carry', '飛行距離穩定'),
        range ? pair('The peak-height range was ' + value.en + ' across ' + result.count + ' shots, within the ' + limit.en + ' limit.',
          result.count + ' 球的最高點全距為 ' + value.zh + '，在 ' + limit.zh + ' 容許範圍內。')
          : pair(result.count + ' shots stayed within the ±' + limit.en + ' carry window around your average.',
            result.count + ' 球的飛行距離都在平均值 ±' + limit.zh + ' 內。'));
    }
    const flaggedSpeed = readingFlags.some(flag => flag.club === official.club);
    const smash = outcomes.smash_factor;
    if (!flaggedSpeed && smash?.status === 'WITHIN_TYPICAL' && smash.validCount >= consistency.ball_speed.minimum
        && !measured.some(shot => shot.measurements.smashFactor?.quality === 'SUSPECT')) {
      add(pair('Solid energy transfer', '擊球能量傳遞良好'), pair(
        'Average smash factor was ' + smash.mean + ' over ' + smash.validCount + ' usable shots, within this club’s typical range.',
        smash.validCount + ' 球的平均擊球效率為 ' + smash.mean + '，在這支球桿的常見範圍內。'));
    }
    const tech = [];
    const seen = new Set();
    for (const [key, fact] of Object.entries(facts)) {
      const result = fact.consistency;
      const related = key.startsWith('impact_') ? 'contact' : key;
      if (seen.has(related) || result.status === 'INSUFFICIENT_DATA') continue;
      const label = window.Phase3AReport.labels[key];
      const referenceFit = fact.average?.assessment && !fact.average.warn
        && (key.startsWith('impact_') || key === 'aoa' || key === 'low_point');
      if (referenceFit) {
        tech.push({ title: pair(label.en + ' within reference', label.zh + '在參考範圍內'),
          evidence: pair(fact.average.txt + ' average. ' + fact.average.target,
            '平均 ' + (window.__tz?.(fact.average.txt) ?? fact.average.txt) + '。' + (window.__tz?.(fact.average.target) ?? fact.average.target)) });
      } else if (result.status === 'PASS' && (key !== 'club_speed' || !flaggedSpeed && !measured.some(shot => shot.measurements.clubSpeed?.quality === 'SUSPECT'))) {
        const observed = metric(result.maxDeviation, key), limit = metric(result.tolerance, key);
        tech.push({ title: pair(label.en + ' was repeatable', label.zh + '穩定'),
          evidence: pair(result.count + ' readings stayed within ±' + limit.en + ' of their average (largest deviation ' + observed.en + ').',
            result.count + ' 筆讀值都在平均值 ±' + limit.zh + ' 內（最大偏差 ' + observed.zh + '）。') });
      } else continue;
      seen.add(related);
    }
    if (items.length < 3 && tech.length) items.push(...tech.slice(0, 3 - items.length));
    const inTarget = accuracy.inside.find(shot => !shot.untrusted?.includes('offline') && !shot.untrusted?.includes('carry'));
    if (items.length < 3 && inTarget && accuracy.verdict !== 'pass') {
      const number = inTarget.shot_no;
      const carry = metric(inTarget.carry, 'carry');
      const offset = metric(Math.abs(inTarget.offline), 'offline');
      add(pair('Shot ' + number + ' found the target area', '第 ' + number + ' 球落在目標區'),
        pair('It carried ' + carry.en + ' and finished ' + offset.en + ' from the target line, inside its carry-adjusted corridor.',
          '飛行距離 ' + carry.zh + '，落點離目標線 ' + offset.zh + '，在按該球飛行距離計算的目標範圍內。'));
    }
    return items.slice(0, 3);
  }

  function chartsFor(club, group, display, decision, hand) {
    const { official } = club, { accuracy, pattern } = official;
    const sign = hand === 'left' ? -1 : 1;
    const left = accuracy.misses.filter(shot => shot.offline * sign < 0).length;
    const right = accuracy.misses.length - left;
    const formal = group.findings.find(item => item.type === 'PATTERN_PROBLEM' && item.dimension === 'landing');
    const direction = formal ? (Number(formal.variant) * sign < 0
      ? pair('Repeated left misses', '反覆偏左') : pair('Repeated right misses', '反覆偏右'))
      : left && right ? pair('Misses on both sides', '左右兩側都有失誤')
        : left ? pair('Misses finished left', '失誤球落在左側')
          : right ? pair('Misses finished right', '失誤球落在右側')
            : accuracy.eligible ? pair('No measured misses', '有落點量測的球皆未偏出')
              : pair('Direction unavailable', '無法評估落點方向');
    const flight = group.assessments.ballFlightConsistency;
    const curved = (pattern.spinCounts['draw spin'] ?? 0) + (pattern.spinCounts['fade spin'] ?? 0);
    const directionNote = pair(left + ' left · ' + right + ' right outside the corridor',
      '目標區外：左側 ' + left + ' 球 · 右側 ' + right + ' 球');
    const fieldEvidence = window.Phase3AReport.evidence;
    const noteworthy = dimension => {
      const observations = group.observations.filter(item => item.characteristic === 'ISOLATED' && dimension.includes(item.dimension));
      const shown = new Set(observations.map(item => item.id));
      return [
        ...observations.map(item => ({ kind: 'unusual', copy: fieldEvidence(item, hand) })),
        ...decision.monitoring.filter(item => item.club === club.club && !shown.has(item.id)
          && dimension.includes(item.observation?.dimension ?? dimensions[item.domain])).map(item => ({
          kind: 'monitor', copy: item.observation ? fieldEvidence(item.observation, hand) : outcomeEvidence(item),
        })),
      ];
    };
    return {
      landing: {
        accuracy: { onTarget: accuracy.onTarget, eligible: accuracy.eligible, rate: accuracy.rate,
          verdict: accuracy.verdict, status: accuracy.status },
        direction, directionNote,
        curve: { distribution: display.shapesLine, classified: pattern.eligible, curved,
          confirmed: flight.status === 'MEANINGFUL_VARIATION' && flight.evidence?.method === 'DIRECT_CURVE', copy: display.flight },
        notes: noteworthy(['landing', 'carry', 'start', 'curve', 'repeatability', 'shape']),
      },
      height: { ...trajectory(club, official.consistency.apex.minimum), notes: noteworthy(['height']), goal: display.heightGoal },
    };
  }

  function compareCopy(example, hand) {
    return example?.readings?.length ? window.Phase3AReport.linkedReadings(example, hand, () => true) : null;
  }

  function pairValues(field, value) {
    return window.Phase3AReport.measurement(value, field);
  }

  function performanceValues(problem, landingPassRate) {
    const { assessment, impactProxy } = problem;
    if (problem.domain === 'carryConsistency' && Number.isFinite(assessment?.maxDeviation)) {
      const current = pairValues('carry', assessment.maxDeviation), goal = pairValues('carry', assessment.tolerance);
      return { current: pair('Up to ±' + current.en + ' from your mean', '與平均值最多相差 ±' + current.zh),
        goal: pair('Within ±' + goal.en + ' of your mean', '在平均值 ±' + goal.zh + ' 內') };
    }
    if (problem.domain === 'landingAccuracy' && assessment?.status === 'assessed' && impactProxy) {
      const percent = assessment.rate * 100;
      const rounded = Number(numeric(percent));
      // Preserve which side of the official boundary the displayed percentage lands on.
      const shown = rounded === landingPassRate * 100 && assessment.verdict === 'fail' ? '<' + rounded : rounded;
      const actual = shown + '%';
      const standard = numeric(landingPassRate * 100) + '%';
      const corridor = numeric(assessment.targetFraction * 100) + '%';
      return {
        current: pair(actual + ' (' + assessment.onTarget + ' of ' + assessment.eligible + ' shots on target)',
          actual + '（' + assessment.eligible + ' 球中 ' + assessment.onTarget + ' 球落在目標區）'),
        goal: pair('≥' + standard, '≥' + standard),
        note: assessment.verdict === 'pass'
          ? pair('Meets the landing accuracy standard.', '達到落點準確度標準。')
          : pair('Below the landing accuracy standard.', '低於落點準確度標準。'),
        method: pair('A shot counts as on target when it finishes within ±' + corridor + ' of its own carry distance from the target line.',
          '以每球飛行距離的 ±' + corridor + ' 為目標線兩側的範圍，落在範圍內即算達標。'),
      };
    }
    return null;
  }

  function technology(item, facts, hand, recommendations) {
    const summary = factorSummary(item);
    const technical = item.context.filter(record => record.source === 'PHASE_3B' && record.associationSupported);
    const examples = technical.flatMap(record => record.evidence.comparisons ?? []);
    const supportedDirections = recommendations.filter(rec => phase3bFactors[rec.factor] === item.id
      && rec.kind === 'COMPARISON_SUPPORTED' && !rec.provisional);
    const readings = (metricFields[item.id] ?? []).flatMap(key => {
      const fact = facts[key];
      if (!fact) return [];
      const { consistency, average } = fact;
      const assessed = consistency.status !== 'INSUFFICIENT_DATA';
      const label = window.Phase3AReport.labels[key];
      const translate = text => pair(text, window.__tz?.(text) ?? text);
      const relevantDirections = supportedDirections.filter(rec => rec.references.some(ref =>
        ref.field === (key === 'swing_direction' ? 'swing_dir' : key)));
      return assessed || average ? [{
        label, average: average ? translate(average.txt) : null,
        reference: average?.assessment && average.target
          ? pair(average.target.replace(/^Target: /, ''), (window.__tz?.(average.target) ?? average.target).replace(/^(?:目標：|Target: )/, ''))
          : null,
        averageAssessment: average?.assessment ? translate(average.assessment) : null,
        consistency: assessed ? pairValues(key, consistency.maxDeviation) : null,
        goal: assessed ? pairValues(key, consistency.tolerance) : null,
        consistencyStatus: consistency.status,
        positionRelevant: average?.warn === true || relevantDirections.some(rec => rec.direction !== 'STABILIZE'),
        spreadRelevant: consistency.status === 'FAIL' || relevantDirections.some(rec => rec.consistency || rec.direction === 'STABILIZE'),
      }] : [];
    });
    const observations = item.physics.observations.filter(record => ['DATA_SUPPORTED_RELEVANCE', 'LOCAL_LAUNCH_RESPONSE_RELEVANCE',
      'RELEVANT_CHANNEL_FACTOR_UNMEASURED', 'FACTOR_CHANGE_DIRECTION_UNRESOLVED'].includes(record.status))
      .filter(record => ballMetrics[record.channel]).map(record => {
        const channel = ballMetrics[record.channel];
        const shot = record.shotId.split('|')[0], peer = record.referenceId.split('|')[0];
        const unit = { ballSpeed:'ball_speed', launchDirection:'launch_dir', launchAngle:'launch', spinAxis:'spin_axis',
          spinRate:'spin', carry:'carry', offline:'offline', apex:'apex' }[record.channel];
        const delta = Number.isFinite(record.channelDelta) ? (unit === 'spin' ? pair(numeric(record.channelDelta) + ' rpm', numeric(record.channelDelta) + ' rpm')
          : pairValues(unit, record.channelDelta)) : null;
        return { scope: record.scope, text: pair(
          'Shot ' + shot + ' vs. shot ' + peer + ': ' + channel.en + (delta ? ' changed by ' + delta.en : ' differed') + '.',
          '第 ' + shot + ' 球與第 ' + peer + ' 球相比，' + channel.zh + (delta ? '相差 ' + delta.zh : '有差異') + '。') };
      });
    const compatible = item.physics.comparisons.filter(record => record.status === 'SUPPORTED' && ballMetrics[record.response]);
    const association = compatible.map(record => {
      const shot = record.shotId.split('|')[0], peer = record.referenceId.split('|')[0];
      const channel = ballMetrics[record.response];
      const delta = numeric(record.responseDelta) + ' ' + (record.responseUnit === 'deg' ? '°' : record.responseUnit);
      return pair('Shot ' + shot + ' vs. shot ' + peer + ' · ' + channel.en + ' changed by ' + delta + '.',
        '第 ' + shot + ' 球與第 ' + peer + ' 球相比 · ' + channel.zh + '相差 ' + delta + '。');
    });
    const why = examples.length || compatible.some(item => item.scope === 'OBSERVED_OUTCOME')
      ? pair('Comparable shots show this measurement changing alongside the ball-flight result.',
        '可比較的球次顯示，這項量測與球路結果同時改變。')
      : compatible.length || observations.some(record => record.scope === 'LOCAL_LAUNCH_RESPONSE_ONLY')
        ? pair('The comparison supports a launch relationship. Its effect on carry remains undetermined.',
          '對照支持與起飛條件的關聯，對飛行距離的影響仍未確定。')
        : observations.length
          ? pair('The shot comparison makes this a useful factor to investigate in another session.',
            '球次對照顯示這個因素值得在下次練習中進一步檢查。')
          : pair('The available readings leave this as a possible explanation to check.',
            '現有量測只顯示這是值得查證的可能解釋。');
    return { ...summary, readings, why, examples: examples.map(example => compareCopy(example, hand)).filter(Boolean),
      physicsReadings: [...association, ...observations.map(item => item.text)] };
  }

  function jointFactorNote(focus) {
    if (focus.primaryFactor || focus.contributingFactors.length < 2) return null;
    const pairs = new Map();
    for (const factor of focus.contributingFactors) {
      for (const record of factor.context.filter(record => record.source === 'PHASE_3B' && record.associationSupported)) {
        for (const comparison of record.evidence.comparisons ?? []) {
          const key = JSON.stringify([record.priorityId, comparison.affectedId, comparison.baselineId]);
          const factors = pairs.get(key) ?? new Set();
          factors.add(factor.id);
          pairs.set(key, factors);
        }
      }
    }
    return [...pairs.values()].some(factors => factors.size > 1)
      ? pair('More than one factor changed in the same shot comparisons. The evidence cannot tell how much each contributed.',
        '同一組球次對照中有多項因素同時變動，現有證據無法分辨各自的影響程度。')
      : pair('The evidence points to more than one possible contribution. Their relative effects are still unclear.',
        '證據支持多項可能的關聯，目前仍無法分辨各自的影響程度。');
  }

  const geometryLinks = {
    lowPointDistance: pair('Low point distance and attack angle differed in the paired shots.',
      '成對球次的最低點距離和入射角都有差異。'),
    swingDirection: pair('Swing direction and club path differed in the paired shots.',
      '成對球次的揮桿方向和桿頭路徑都有差異。'),
    swingPlane: pair('Swing plane and attack angle differed in the paired shots.',
      '成對球次的揮桿平面和入射角都有差異。'),
    swingRadius: pair('Swing radius and attack angle differed in the paired shots.',
      '成對球次的揮桿半徑和入射角都有差異。'),
  };

  function geometryCard(item, readings, hand, reverse) {
    const observation = geometrySummary(item);
    return {
      ...observation,
      readings,
      explanation: observation.observations.length ? geometryLinks[item.id] : null,
      measured: observation.observations.map(entry => ({
        level: entry.level, comparisons: entry.comparisons.map(example => compareCopy(example, hand)).filter(Boolean),
      })),
      conditional: item.physics.conditional.flatMap(record => {
        if (record.alternatives?.length) return [record];
        if (record.source !== 'observations.geometryBounds') return [];
        const bounds = reverse.get(record.shotId)?.geometryBounds;
        const intervals = (bounds?.solutions ?? []).flatMap(solution => solution.projections
          .filter(projection => projection.shotId === record.shotId && Array.isArray(projection[item.id]))
          .map(projection => ({ interval: projection[item.id], unit: 'deg', referenceApplied: projection.referencePlaneApplied })));
        return intervals.length ? [{ ...record, intervals, scope: bounds.scope }] : [];
      }),
    };
  }

  function build({ assessed, decision, clubs, context, duplicates, shotCount, readingFlags, landingPassRate, measurements = {} }) {
    const hand = context.handedness;
    const selected = [...decision.priorities, ...(decision.tieOptions ?? [])];
    const views = selected.map(priority => presentationFor(priority, hand, decision.technicalAssessments));
    const coaching = Object.fromEntries(views.map(({ item, coaching }) => [item.id, coaching]));
    const display = window.Phase3AReport.buildReport({ ...assessed, priorities: views.map(({ item }) => item) }, hand, coaching);
    // The summary still describes only engine-selected results, even when ties exist.
    const playerClubs = selected.length === decision.priorities.length ? display.clubs
      : window.Phase3AReport.buildReport({ ...assessed, priorities: views.slice(0, decision.priorities.length).map(({ item }) => item) }, hand, coaching).clubs;
    const cards = display.cards.slice(0, decision.priorities.length).map((card, index) => ({ ...card, rank: decision.priorities[index].rank }));
    const reverse = new Map((decision.evidence?.reverse.observations ?? []).map(shot => [shot.shotId, shot]));
    const clubViews = playerClubs.map(group => {
      const assessedClub = assessed.clubs.find(item => item.club === group.club);
      const club = clubs.find(item => item.club === group.club);
      const assessment = assessedClub.assessments;
      const consistency = assessment.consistency;
      const strengths = [...(group.landingPassed ? [group.landing] : []), ...group.metGoals];
      if (consistency.carry.status === 'PASS') strengths.push(pair('Carry distance stayed within its consistency tolerance.', '飛行距離維持在穩定度容許值內。'));
      if (consistency.apex.status === 'PASS') strengths.push(pair('Flight height stayed within its consistency range.', '彈道高度維持在穩定度容許範圍內。'));
      const strengthHighlights = strengthsFor(club, group, measurements[group.club] ?? {},
        (decision.physicsInputs ?? []).filter(shot => club.rows.some(row => row.id === shot.id)), readingFlags);
      return { ...group, strengths, strengthHighlights, charts: chartsFor(club, assessedClub, group, decision, hand),
        coverage: measurementCoverage(club, reverse),
      };
    });
    const officialClubs = new Map(clubs.map(club => [club.club, club.official]));
    const projected = selected.map((priority, index) => {
      const card = display.cards[index];
      const members = priority.members ?? [priority];
      const facts = measurements[priority.club] ?? {};
      const { focus } = priority;
      const recommendations = members.flatMap(member => decision.technicalAssessments[member.id]?.recommendations ?? []);
      const projectFactor = item => technology(item, facts, hand, recommendations);
      const chosen = focus.impactFactors.filter(item => item.label !== 'POSSIBLE_FACTOR');
      const investigationCandidates = focus.impactFactors.filter(item => item.label === 'POSSIBLE_FACTOR');
      const evidenceLed = focus.evidenceLedPossibleFactors;
      const investigations = investigationCandidates.length ? investigationCandidates : evidenceLed.length <= 2 ? evidenceLed : [];
      const visible = new Set([...chosen, ...investigations].map(item => item.id));
      const otherFactors = [...new Map([focus.primaryFactor, ...focus.contributingFactors, ...focus.possibleFactors, ...focus.unrankedFactors]
        .filter(item => item && !visible.has(item.id)).map(item => [item.id, item])).values()];
      const linkedOfflineCheck = members.some(member => member.domain === 'landingAccuracy'
        && officialClubs.get(member.club)?.consistency.offline.status === 'FAIL');
      const technicalTypes = [...new Set([...(priority.formalTypes ?? []),
        ...(linkedOfflineCheck ? ['CONSISTENCY_PROBLEM'] : [])])];
      return {
        technicalTypes, factorUncertainty: jointFactorNote(focus),
        moreInvestigations: !investigations.length && evidenceLed.length > 2,
        id: priority.id, club: priority.club, rank: priority.rank, memberIds: priority.memberIds, shotIds: priority.shotIds,
        level: priority.materiality.level, formalTypes: priority.formalTypes, title: card.title, summary: card.evidence,
        outcomes: members.map(member => ({ name: outcomeNames[member.domain], values: performanceValues(member, landingPassRate) })).filter(item => item.values),
        primaryFactor: factorSummary(focus.primaryFactor), contributingFactors: focus.contributingFactors.map(factorSummary),
        possibleFactors: focus.possibleFactors.map(factorSummary), selectedFactors: focus.impactFactors.map(factorSummary),
        unrankedFactors: focus.unrankedFactors.map(factorSummary), chosen: chosen.map(projectFactor),
        investigations: investigations.map(projectFactor), otherFactors: otherFactors.map(projectFactor),
        geometryFactors: focus.geometryFactors.map(geometrySummary),
        relatedGeometry: focus.geometryFactors.filter(item => item.supported || item.physics.conditional.length)
          .map(item => geometryCard(item, projectFactor(item).readings, hand, reverse))
          .filter(item => item.measured.length || item.conditional.length), card,
      };
    });
    const priorities = projected.slice(0, decision.priorities.length);
    const tieOptions = projected.slice(priorities.length);
    const unresolved = decision.unresolvedAssessments.map(item => ({
      id: item.id, club: item.club, name: outcomeNames[item.domain],
      status: item.status,
    }));
    return { version: '2-C.1', decisionAuthority: 'V2-B', context, duplicates, shotCount, status: decision.status,
      clubs: clubViews, cards, priorities, selectionMessage: statusCopy[decision.status] ?? null,
      monitoring: decision.monitoring, unresolved, tieOptions, rankingIssue: decision.ranking.unresolved,
      monitoringCount: decision.monitoring.length, tiedCandidates: decision.tiedCandidates.map(({ id, club, memberIds, materiality }) =>
        ({ id, club, memberIds, level: materiality.level })),
      remainingSelectionSlots: decision.remainingSelectionSlots, unresolvedAssessments: decision.unresolvedAssessments,
      audit: { assessed, decision, clubs, readingFlags } };
  }

  window.AnalysisReport = Object.freeze({ build });
})();
