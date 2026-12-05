/* Structured V2-C.1 report and a projection onto the current report layout. */
(() => {
  const pair = (en, zh) => ({ en, zh });
  const titles = {
    carryConsistency: pair('Make carry distance more repeatable', '提高飛行距離的穩定度'),
    landingAccuracy: pair('Improve landing accuracy', '提高落點準確度'),
    startLineConsistency: pair('Start line consistency', '起飛方向穩定度'),
    curveConsistency: pair('Curve consistency', '彎曲穩定度'),
    landingDirectionConsistency: pair('Landing direction consistency', '落點方向穩定度'),
    apexConsistency: pair('Apex consistency', '最高點穩定度'),
    trajectoryHeight: pair('Match your intended flight height more often', '提高指定彈道高度的達成率'),
    shotIntentionMismatch: pair('Match your intended ball flight more often', '提高指定球路的達成率'),
    distanceEfficiency: pair('Improve distance efficiency', '提高距離效率'),
  };
  const dimensions = { carryConsistency: 'carry', landingAccuracy: 'landing', startLineConsistency: 'start',
    curveConsistency: 'curve', landingDirectionConsistency: 'landing', apexConsistency: 'height',
    trajectoryHeight: 'height', shotIntentionMismatch: 'shape', distanceEfficiency: 'carry' };
  const observationCopy = {
    CURVE_DIRECTION_INCONSISTENCY: pair('The direction of the curve varied materially.', '球路彎曲方向有明顯變化。'),
    CURVE_MAGNITUDE_INCONSISTENCY: pair('The amount of curve varied materially.', '球路彎曲幅度有明顯變化。'),
    APEX_TOO_LOW: pair('Shots flew below the applicable apex reference.', '擊球最高點低於適用的參考範圍。'),
    APEX_TOO_HIGH: pair('Shots flew above the applicable apex reference.', '擊球最高點高於適用的參考範圍。'),
    DRIVER_ENERGY_TRANSFER: pair('Driver smash factor fell below the reference.',
      '一號木的擊球效率低於參考範圍。'),
    DRIVER_BALL_FLIGHT_EFFICIENCY: pair('Driver carry fell short of measured shots at the same ball speed.',
      '與相同記錄球速的球相比，一號木飛行距離較短。'),
  };
  function outcomeEvidence(problem) {
    const { counts, evaluable, measuredSpread, allowedSpread, unit, source } = problem.materiality;
    if (Number.isFinite(measuredSpread) && Number.isFinite(allowedSpread)) {
      const labels = {
        APEX_TOTAL_RANGE: pair('Apex range', '最高點範圍'),
        DIRECT_CURVE: pair('Tracked curve separation', '實測彎曲差距'),
        BEND_PROXY: pair('Estimated bend separation', '估算彎曲差距'),
      };
      const label = labels[source];
      const actual = pairValues(unit === 'ft' ? 'apex' : 'carry', measuredSpread);
      const limit = pairValues(unit === 'ft' ? 'apex' : 'carry', allowedSpread);
      return pair(label.en + ' ' + actual.en + ' against a ' + limit.en + ' comparison limit.',
        label.zh + '為 ' + actual.zh + '，比較上限為 ' + limit.zh + '。');
    }
    if (!counts) return pair(problem.materiality.level ?? 'Materiality unresolved', problem.materiality.level ?? '偏差程度尚未確定');
    const label = {
      carryConsistency: pair('carry tolerance', '飛行距離容許值'),
      startLineConsistency: pair('start line tolerance', '起飛方向容許值'),
      landingDirectionConsistency: pair('landing direction tolerance', '落點方向容許值'),
      distanceEfficiency: problem.id.endsWith(':energyTransfer') ? pair('smash-factor shortfall threshold', '擊球效率短差門檻')
        : pair('carry shortfall tolerance against measured peers', '相對於實測對照球的飛行距離短差容許值'),
    }[problem.domain] ?? pair('landing corridor', '落點範圍');
    return pair(counts[0] + ' of ' + evaluable + ' evaluated shots exceeded the ' + label.en + '.',
      evaluable + ' 球中有 ' + counts[0] + ' 球超過' + label.zh + '。');
  }

  function presentationFor(priority, hand) {
    const members = priority.members ?? [priority];
    const representative = members.find(member => priority.impactProxy && member.impactProxy === priority.impactProxy)
      ?? members.find(member => member.materiality.level === priority.materiality.level) ?? members[0];
    const dimension = representative.observation?.dimension ?? dimensions[representative.domain];
    let title = titles[representative.domain];
    if (dimension === 'landing' && representative.impactProxy?.entries.length) {
      const misses = representative.impactProxy.entries.filter(entry => entry.ratio > 1);
      const signs = new Set(misses.map(entry => Math.sign(entry.signed) * (hand === 'left' ? -1 : 1)));
      if (signs.size === 1 && !signs.has(0)) title = signs.has(-1)
        ? pair('Reduce left-side landing misses', '減少落點偏左的失誤')
        : pair('Reduce right-side landing misses', '減少落點偏右的失誤');
    }
    return { id: priority.id, club: priority.club, dimension,
      supporting: priority.memberIds.filter(id => id !== priority.id && id !== representative.id),
      presentation: { title, evidence: outcomeEvidence(representative) } };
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
          kind: 'monitor', copy: item.observation && !item.materiality.source ? fieldEvidence(item.observation, hand) : outcomeEvidence(item),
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
        notes: noteworthy(['landing', 'carry', 'start', 'curve', 'shape']),
      },
      height: { ...trajectory(club, official.consistency.apex.minimum), notes: noteworthy(['height']), goal: display.heightGoal },
    };
  }

  function pairValues(field, value) {
    return window.Phase3AReport.measurement(value, field);
  }

  function performanceValues(problem, landingPassRate) {
    const { assessment, impactProxy } = problem;
    const meanBandField = { carryConsistency: 'carry', startLineConsistency: 'launch_dir', landingDirectionConsistency: 'offline' }[problem.domain];
    if (meanBandField && Number.isFinite(assessment?.maxDeviation)) {
      const current = pairValues(meanBandField, assessment.maxDeviation), goal = pairValues(meanBandField, assessment.tolerance);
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

  const coachingNames = {
    centeredness: pair('Strike location', '擊球點'), strikeOffset: pair('Horizontal strike spot', '水平擊球點'),
    strikeHeight: pair('Vertical strike spot', '垂直擊球點'), faceAngle: pair('Face angle', '桿面角度'),
    clubPath: pair('Club path', '桿頭路徑'), dynamicLoft: pair('Dynamic loft', '動態桿面仰角'),
    attackAngle: pair('Attack angle', '攻角'), clubSpeed: pair('Club speed', '桿頭速度'),
    swingDirection: pair('Swing direction', '揮桿方向'), swingPlane: pair('Swing plane', '揮桿平面'),
    swingRadius: pair('Swing radius', '揮桿半徑'), lowPointDistance: pair('Low point distance', '最低點距離'),
  };
  const coachingReasons = {
    START_FACE: pair('The face angle moved with the measured start line.', '桿面角度與實測起飛方向同向變動。'),
    START_PATH: pair('The measured start-line change extended beyond the face-angle change toward the club-path change.', '實測起飛方向的變化超過桿面角度的變化，並朝桿頭路徑的變化方向移動。'),
    START_CONTACT: pair('Start line and strike location varied together on shots with similar face and path readings.', '在桿面與路徑讀值相近的擊球中，起飛方向與擊球點一同變動。'),
    CURVE_DELIVERY: pair('The delivery change is consistent with the observed difference in curve.', '擊球時的桿頭條件變化與觀察到的彎曲差異相符。'),
    CURVE_GEAR: pair('The strike location and measured spin-axis difference fit a gear-effect contribution under the centered-contact comparison.', '擊球點與實測旋轉軸的差異符合齒輪效應可能有影響的情況。比較採用中心擊球模型。'),
    CURVE_CONTACT_OBSERVED: pair('Strike location moved with the recorded spin axis and curve in these comparisons.', '在這些對照球中，擊球點與記錄的旋轉軸及球路彎曲一同變動。'),
    VERTICAL_LAUNCH: pair('This reading moved with launch angle on the compared shots.', '這項讀值在對照球中與起飛仰角同向變動。'),
    VERTICAL_CONTACT: pair('Launch angle and vertical strike location varied together in these comparisons.', '在這些對照球中，起飛仰角與垂直擊球點一同變動。'),
    TRANSFER_CONTACT: pair('Contact was farther from centre where less club speed transferred to ball speed.', '桿頭速度轉換為球速的效率較低時，擊球點也更偏離桿面中心。'),
    OBLIQUE_TRANSFER: pair('The calculated spin loft and measured speed transfer changed in physically compatible directions.', '計算的旋轉仰角與實測速度轉換效率的變化在物理上相符。'),
    SPEED_CARRY: pair('Club speed and ball speed moved with measured carry in these comparisons.', '在這些對照中，桿頭速度與球速都隨實測飛行距離變動。'),
    SPIN_LOFT: pair('The calculated spin-loft change is consistent with the observed spin-rate difference.', '計算的旋轉仰角變化與實測轉速差異相符。'),
    SPIN_LOFT_OBSERVED: pair('This reading changed alongside the reported spin loft and spin rate.', '這項讀值與記錄的旋轉仰角及轉速一同變動。'),
    SPIN_CONTACT: pair('The vertical strike and spin-rate readings moved in a direction consistent with vertical gear effect.', '垂直擊球點與轉速的變化方向符合垂直齒輪效應。'),
  };
  const coachingMetrics = {
    launchDirection: ['°', pair('Start line', '起飛方向')], offline: [' yd', pair('Landing offset', '落點偏差')],
    apex: [' ft', pair('Apex', '最高點')], carry: [' yd', pair('Carry', '飛行距離')],
    smashFactor: ['', pair('Smash factor', '擊球效率')],
  };
  const displayUnit = unit => ({ deg: '°', ratio: '' }[unit] ?? ' ' + unit);
  function coachingComparison(item, label) {
    const unit = displayUnit(item.unit);
    const current = numeric(item.actual) + unit, peer = numeric(item.peer) + unit;
    return pair(label.en + ' ' + current + ' on shot ' + item.affectedShot + ' · ' + peer + ' on comparison shot ' + item.referenceShot,
      '第 ' + item.affectedShot + ' 球' + label.zh + ' ' + current + ' · 對照第 ' + item.referenceShot + ' 球 ' + peer);
  }

  function launchContext(comparison) {
    const { affected, reference } = comparison.readings;
    if (comparison.route === 'start' && affected.dynamicLie && reference.dynamicLie
      && affected.dynamicLie.value !== reference.dynamicLie.value) {
      const lie = [affected, reference].map(shot => numeric(shot.dynamicLie.value) + '°').join(' / ');
      return pair('Dynamic lie also differed (' + lie + '), so its influence cannot be separated here.',
        '動態桿底角也有變化（' + lie + '），這組對照無法單獨判定其影響。');
    }
    if (comparison.route === 'flightEfficiency') {
      const launch = [affected, reference].map(shot => numeric(shot.launchAngle.value) + '°').join(' / ');
      const spin = [affected, reference].map(shot => numeric(shot.spinRate.value) + ' rpm').join(' / ');
      const speed = numeric(affected.ballSpeed.value) + ' mph';
      return pair('At the same recorded ball speed (' + speed + '), launch was ' + launch + ' and spin was ' + spin + '.',
        '記錄球速同為 ' + speed + '，兩球起飛仰角為 ' + launch + '，轉速為 ' + spin + '。');
    }
    if (comparison.why === 'CURVE_GEAR') {
      const show = residual => numeric(residual.normalizedMeasuredValue) + '° / ' + numeric(residual.calculated.value) + '°';
      const [first, second] = comparison.details.residuals.map(show);
      return pair('Measured spin axis / calculated centered-contact tilt · ' + first + ' vs. ' + second + '.',
        '實測旋轉軸 ／ 中心擊球模型計算傾角 · ' + first + ' 與 ' + second + '。');
    }
    if (comparison.route === 'curve' && comparison.support === 'OBSERVED_RELATIONSHIP' && comparison.details.contexts) {
      const contexts = comparison.details.contexts;
      const readings = [['axis', pair('Spin axis', '旋轉軸')], ['faceToPath', pair('Face-to-path', '桿面與路徑差')],
        ['spinLoft', pair('Spin loft', '旋轉仰角')]].flatMap(([field, label]) => {
        if (!contexts.every(item => Number.isFinite(item[field]))) return [];
        const angle = contexts.map(item => numeric(item[field]) + '°').join(' / ');
        return [pair(label.en + ' ' + angle, label.zh + ' ' + angle)];
      });
      return readings.length ? pair('Shot context · ' + readings.map(item => item.en).join(' · ') + '.',
        '對照球數據 · ' + readings.map(item => item.zh).join(' · ') + '。') : null;
    }
    if (comparison.why === 'SPEED_CARRY') {
      const { clubSpeedTerm, transferTerm } = comparison.details.breakdown;
      const show = n => (n > 0 ? '+' : '') + numeric(n) + ' mph';
      return pair('Ball-speed difference by calculation · Club speed ' + show(clubSpeedTerm) + ' · Smash factor ' + show(transferTerm) + '.',
        '球速差異的計算分解 · 桿頭速度 ' + show(clubSpeedTerm) + ' · 擊球效率 ' + show(transferTerm) + '。');
    }
    return null;
  }

  function coachingFor(priorities, options) {
    const { recommendations, boundaries } = window.ReverseCoaching.selectionFor(priorities, options);
    const coaching = recommendations.map(recommendation => ({ ...recommendation,
      title: coachingNames[recommendation.factor],
      views: recommendation.evidence.map(item => {
        const comparison = item.comparison;
        const label = coachingNames[comparison.field];
        const [unit, outcomeName] = coachingMetrics[comparison.metric] ?? [' yd', comparison.method === 'DIRECT_CURVE'
          ? pair('Tracked curve', '實測彎曲量') : pair('Estimated bend', '估算側向偏移')];
        const actual = numeric(comparison.outcome.actual) + unit, peer = numeric(comparison.outcome.peer) + unit;
        const repeat = comparison.route !== 'flightEfficiency'
          && item.directions.find(({ field }) => field === comparison.field)?.direction === 'REPEAT';
        const reference = numeric(comparison.peer) + displayUnit(comparison.unit);
        const performanceGoal = comparison.approvedGoal && pair('Driver smash-factor reference ' + comparison.approvedGoal.join('–') + '.',
          '一號木擊球效率參考範圍 ' + comparison.approvedGoal.join('–') + '。');
        const goal = comparison.approvedGoal ? pair('Move ' + label.en.toLowerCase() + ' toward your higher-transfer comparison reading (' + reference + ').',
          '讓' + label.zh + '接近擊球效率較高的對照球讀值（' + reference + '）。')
          : repeat ? pair('Make ' + label.en.toLowerCase() + ' more repeatable and compare the resulting ball flight.', '提高' + label.zh + '的穩定度，再比較球路。')
            : pair('Work toward the reading from your own reference shot (' + reference + ') and compare the ball flight.',
              '試著接近你自己對照球的讀值（' + reference + '），再比較球路。');
        return { priorityId: item.priorityId, current: coachingComparison(comparison, label), goal, performanceGoal,
          evidence: pair(outcomeName.en + ' on those shots ' + actual + ' vs. ' + peer + '.',
            '這兩球的' + outcomeName.zh + '分別為 ' + actual + ' 與 ' + peer + '。'),
          reason: coachingReasons[comparison.why], context: launchContext(comparison),
          geometry: item.geometry.map(entry => ({ title: coachingNames[entry.field],
            current: coachingComparison(entry.comparison, coachingNames[entry.field]),
            reason: entry.basis === 'MODEL_COMPATIBLE'
              ? pair('The measured changes agree in direction with the conditional swing-plane model.', '實測變化方向與有條件的揮桿平面模型相符。')
              : pair('This geometry reading repeatedly changed alongside the impact reading.', '這項幾何讀值與擊球時的讀值多次一起變動。'),
            goal: pair('Compare this reading with the same reference shot in your next session.', '下次用同一個對照球比較這項讀值。') })),
        };
      }) }));
    return { coaching, coachingBoundaries: boundaries.map(boundary => {
      const labels = boundary.factors.map(factor => coachingNames[factor]);
      return { ...boundary, context: pair('Comparable evidence for ' + labels.map(label => label.en).join(', ')
        + '. The shot comparisons leave their relative importance open.',
      labels.map(label => label.zh).join('、') + '的證據相近，這些對照球無法分辨哪項更重要。') };
    }) };
  }

  function build({ assessed, decision, clubs, context, duplicates, shotCount, readingFlags, landingPassRate, measurements = {} }) {
    const hand = context.handedness;
    const selected = [...decision.priorities, ...(decision.tieOptions ?? [])];
    const views = selected.map(priority => presentationFor(priority, hand));
    const display = window.Phase3AReport.buildReport({ ...assessed, priorities: views }, hand);
    // The summary still describes only engine-selected results, even when ties exist.
    const playerClubs = selected.length === decision.priorities.length ? display.clubs
      : window.Phase3AReport.buildReport({ ...assessed, priorities: views.slice(0, decision.priorities.length) }, hand).clubs;
    const cards = display.cards.slice(0, decision.priorities.length).map((card, index) => {
      const { rank, rankStatus } = decision.priorities[index];
      return { ...card, rank, rankStatus };
    });
    const reverse = new Map(decision.measurements.map(shot => [shot.shotId, shot]));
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
      const detected = decision.detected.find(item => item.club === group.club);
      const findings = detected.problems.flatMap(item => {
        const copy = observationCopy[item.kind];
        if (!copy) return [];
        const method = item.evidence.comparison?.method;
        const basis = method === 'DIRECT_CURVE' ? pair('Based on tracked Curve.', '依據實測彎曲量。')
          : method === 'BEND_PROXY' ? pair('Based on estimated start-to-landing bend.', '依據從起飛至落點的側向偏移估計。') : null;
        return [basis ? join([copy, basis], ' ') : copy];
      });
      return { ...group, extra: [...group.extra, ...findings], strengths, strengthHighlights, charts: chartsFor(club, assessedClub, group, decision, hand),
        coverage: measurementCoverage(club, reverse),
      };
    });
    const officialClubs = new Map(clubs.map(club => [club.club, club.official]));
    const projected = selected.map((priority, index) => {
      const card = display.cards[index];
      const members = priority.members ?? [priority];
      const linkedOfflineCheck = members.some(member => member.domain === 'landingAccuracy'
        && officialClubs.get(member.club)?.consistency.offline.status === 'FAIL');
      const technicalTypes = [...new Set([...(priority.formalTypes ?? []),
        ...(linkedOfflineCheck ? ['CONSISTENCY_PROBLEM'] : [])])];
      return {
        technicalTypes,
        id: priority.id, club: priority.club, rank: priority.rank, rankStatus: priority.rankStatus,
        memberIds: priority.memberIds, shotIds: priority.shotIds,
        level: priority.materiality.level, formalTypes: priority.formalTypes, title: card.title, summary: card.evidence,
        constituentProblems: [...new Map(members.flatMap(member => (member.findings ?? [])
          .filter(finding => finding.kind).map(finding => [finding.id, finding]))).values()],
        outcomes: members.map(member => ({ name: outcomeNames[member.domain], values: performanceValues(member, landingPassRate) })).filter(item => item.values),
        supporting: card.supporting,
      };
    });
    const priorities = projected.slice(0, decision.priorities.length);
    const tieOptions = projected.slice(priorities.length);
    const coachingOptions = window.ReverseCoaching.analyze({ priorities: projected, clubs, ballFlight: decision.ballFlight,
      measurements: decision.measurements, handedness: hand, minimumGroup: window.Phase3A.V1.minimumGroup });
    const unresolved = decision.unresolvedAssessments.map(item => ({
      id: item.id, club: item.club, name: outcomeNames[item.domain],
      status: item.status,
    }));
    return { version: '2-C.1', decisionAuthority: 'V2-B', context, duplicates, shotCount, status: decision.status,
      clubs: clubViews, cards, priorities, ...coachingFor(priorities, coachingOptions),
      selectionMessage: statusCopy[decision.status] ?? null,
      monitoring: decision.monitoring, unresolved, tieOptions, rankingIssue: decision.ranking.unresolved,
      monitoringCount: decision.monitoring.length, tiedCandidates: decision.tiedCandidates.map(({ id, club, memberIds, materiality }) =>
        ({ id, club, memberIds, level: materiality.level })),
      remainingSelectionSlots: decision.remainingSelectionSlots, unresolvedAssessments: decision.unresolvedAssessments,
      performanceProblems: decision.detected.flatMap(item => item.problems),
      audit: { assessed, decision, clubs, readingFlags, ballFlight: decision.ballFlight, coachingOptions } };
  }

  window.AnalysisReport = Object.freeze({ build, coachingFor });
})();
