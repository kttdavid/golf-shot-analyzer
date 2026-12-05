/* Measured assessments and next-session coaching copy. */
(() => {
  const pair = (en, zh) => ({ en, zh });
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
  const join = (parts, separator = ' · ') => pair(parts.map(item => item.en).join(separator), parts.map(item => item.zh).join(separator));
  const numeric = n => String(Number(n.toFixed(2)));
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

  function chartsFor(club, group, display, hand) {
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
    const noteworthy = dimensions => group.observations
      .filter(item => item.characteristic === 'ISOLATED' && dimensions.includes(item.dimension))
      .map(item => ({ kind: 'unusual', copy: fieldEvidence(item, hand) }));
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

  const metric = (value, field) => window.Phase3AReport.measurement(value, field);
  const labels = () => window.Phase3AReport.labels;
  const notReady = pair('Record another set with enough usable readings for a coaching focus.',
    '請再記錄一組有足夠可用讀值的擊球，以便找出練習重點。');

  function technicalFocus(club, fields, facts, shotCount) {
    const parts = fields.map(key => ({ key, ...facts[key] })).filter(fact => fact.pattern === 'OUTSIDE_REFERENCE'
      || fact.consistency.status === 'FAIL');
    if (!parts.length) return null;
    const contact = fields.length === 2;
    const name = contact ? pair('Strike location','擊球點') : parts[0].key==='low_point'
      ? pair('Low point distance','最低點距離') : labels()[parts[0].key];
    const hasPattern = parts.some(fact => fact.pattern === 'OUTSIDE_REFERENCE');
    const hasSpread = parts.some(fact => fact.consistency.status === 'FAIL');
    const patternWhy = pair('The average is outside the reference for this club.', '平均值超出這支球桿的參考範圍。');
    const consistencyWhy = pair('The readings varied beyond the consistency tolerance.', '讀值變動超過穩定度容許範圍。');
    const reasons = [hasPattern && patternWhy, hasSpread && consistencyWhy].filter(Boolean);
    if (parts[0].key === 'low_point') reasons.push(pair('Low point shows where the club bottoms out relative to the ball.',
      '最低點顯示桿頭在球前或球後到達揮桿弧線的最低位置。'));
    if (contact) reasons.push(pair('Where you strike the face can affect energy transfer.', '桿面上的擊球位置會影響能量傳遞。'));
    const current = [], goals = [];
    const coverage = new Map();
    for (const fact of parts) {
      const field = labels()[fact.key];
      if (fact.pattern === 'OUTSIDE_REFERENCE') {
        const translate = value => window.__tz?.(value) ?? value;
        current.push(pair(field.en + ' average ' + fact.average.txt, field.zh + '平均 ' + translate(fact.average.txt)));
        goals.push(pair(fact.average.target, translate(fact.average.target)));
      }
      if (fact.consistency.status === 'FAIL') {
        const seen = metric(contact ? Number(fact.consistency.maxDeviation.toFixed(1)) : fact.consistency.maxDeviation, fact.key);
        const limit = metric(fact.consistency.tolerance,fact.key);
        current.push(pair(field.en + ' ±' + seen.en, field.zh + ' ±' + seen.zh));
        goals.push(pair(field.en + ' within ±' + limit.en, field.zh + '維持在 ±' + limit.zh + ' 內'));
      }
      if (fact.samples.length < shotCount) {
        if (!coverage.has(fact.samples.length)) coverage.set(fact.samples.length, []);
        coverage.get(fact.samples.length).push(field);
      }
    }
    for (const [count, topics] of coverage) {
      const readings = join(topics,' / ');
      reasons.push(pair(readings.en + ' coverage ' + count + '/' + shotCount + ' shots.',
        readings.zh + '有 ' + count + '/' + shotCount + ' 球的讀值。'));
    }
    const title = hasPattern ? pair('Bring ' + name.en.toLowerCase() + ' toward the club reference', '讓' + name.zh + '接近球桿參考範圍')
      : pair('Make ' + name.en.toLowerCase() + ' more repeatable', '提高' + name.zh + '的穩定度');
    const comparisons = parts.flatMap(fact => {
      const distance = reading => Math.abs(reading.value - fact.consistency.mean);
      const sorted = [...fact.samples].sort((a,b) => distance(a)-distance(b) || a.shot-b.shot || a.id.localeCompare(b.id));
      const peer = sorted[0], away = sorted.at(-1);
      return fact.consistency.status==='FAIL' && peer && away && distance(away)>distance(peer) ? [{field:fact.key,
        shot:away.shot, deviation:distance(away), referenceShot:peer.shot, referenceDeviation:distance(peer)}] : [];
    });
    if (comparisons.length) {
      const {field,shot,deviation,referenceShot,referenceDeviation} = comparisons[0];
      const away=metric(deviation,field), near=metric(referenceDeviation,field), label=labels()[field];
      reasons.push(pair('For '+label.en.toLowerCase()+', shot '+shot+' was '+away.en+' from your average and shot '
        +referenceShot+' was '+near.en+' away.',label.zh+'方面，第 '+shot+' 球偏離平均 '+away.zh+'，第 '
        +referenceShot+' 球偏離 '+near.zh+'。'));
    }
    return { club, key:contact?'contact':parts[0].key, title, why:join(reasons,' '),
      current:join(current), goal:join(goals), comparisons };
  }

  function flightFocus(group, club, landingPassRate, goalMatchRate) {
    const { consistency, accuracy, goalMatch } = club.official;
    const heightGoal = group.assessments.heightGoal;
    const percent = rate => numeric(rate * 100) + '%';
    const goalPercent = percent(landingPassRate);
    const rate = Number.isFinite(accuracy.rate) ? percent(accuracy.rate) : null;
    const onTarget = accuracy.verdict === 'fail' && rate === goalPercent ? '<' + goalPercent : rate;
    const landing = accuracy.status === 'assessed' ? {
      club:club.club,key:'landing', passed:accuracy.verdict==='pass',
      title:pair('Land more shots in the target area','讓更多球落在目標區'),
      why:pair('A tighter finishing area makes your shot more predictable. The corridor is ±'
        + percent(accuracy.targetFraction) + ' of each shot’s carry.',
        '落點更集中，球路更容易預測。每球的目標範圍為其飛行距離的 ±' + percent(accuracy.targetFraction) + '。'),
      current:pair(onTarget + ' ('+accuracy.onTarget+'/'+accuracy.eligible+' shots on target)',
        onTarget + '（'+accuracy.onTarget+'/'+accuracy.eligible+' 球落在目標區）'),
      goal:pair('At least '+goalPercent,'至少 '+goalPercent),
    } : null;
    const checks = ['carry','apex','launch_dir','offline'].flatMap(key => {
      const check = consistency[key];
      if (check.status === 'INSUFFICIENT_DATA') return [];
      const height = key === 'apex';
      const seen = metric(height?check.observedRange:check.maxDeviation,key), limit=metric(check.tolerance,key);
      const label = labels()[key];
      return [{club:club.club,key,passed:check.status==='PASS',
        title:pair('Make '+label.en.toLowerCase()+' more repeatable','提高'+label.zh+'的穩定度'),
        why:pair(height?'The highest and lowest shots define the height range.':'The check compares each reading with your own average.',
          height?'彈道高度全距取最高球與最低球的差。':'以每筆讀值與你的平均值比較。'),
        current:pair(label.en+' '+(height?'total range ':'maximum deviation ±')+seen.en,label.zh+(height?'全距 ':'最大偏差 ±')+seen.zh),
        goal:pair('Within '+(height?'':'±')+limit.en,'在 '+(height?'':'±')+limit.zh+' 內')}];
    });
    const intention = [[goalMatch,group.shapeGoal,'shape'],[heightGoal,group.heightGoal,'height']].flatMap(([goal,current,key]) =>
      goal.status!=='mismatch'?[]:[{club:club.club,key,title: key==='shape'
        ?pair('Match your intended shot shape more often','提高指定球形的達成率')
        :pair('Match your intended flight height more often','提高指定彈道高度的達成率'),
        why:pair('You selected this goal for the session.','這是你為本次練習選擇的目標。'),
        current,goal:pair('Match on at least '+percent(goalMatchRate)+' of measured shots',
          '至少 '+percent(goalMatchRate)+' 的實測擊球符合指定目標')}]);
    return { intention, flight:[landing,...checks].filter(Boolean) };
  }

  function chooseFocus(groups) {
    // A stated intention comes first. Direct contact and low-point references
    // provide actionable practice even when flight outcomes pass their checks.
    const areas = {landing:'direction', launch_dir:'direction', offline:'direction', shape:'direction',
      face_angle:'direction', path:'direction', swing_direction:'direction',
      apex:'height', height:'height', dyn_loft:'height', aoa:'low_point'};
    const choices = [];
    const used = new Set();
    const ordered = [groups.flatMap(group=>group.intention),groups.flatMap(group=>group.direct),
      groups.flatMap(group=>group.flight.filter(item=>!item.passed)),groups.flatMap(group=>group.other)].flat();
    for (const item of ordered) {
      const area = item.club + ':' + (areas[item.key] ?? item.key);
      if (used.has(area)) continue;
      used.add(area);
      choices.push(item);
      if (choices.length === 2) return choices;
    }
    if (choices.length) return choices;
    const steady = groups.flatMap(group=>group.flight).find(item=>item.passed) ?? groups.map(group=>group.steady).find(Boolean);
    const measure = steady?.key==='landing'?pair('landing accuracy','落點準確度'):steady&&labels()[steady.key];
    return steady ? [{...steady,title:pair('Maintain '+measure.en.toLowerCase(),'維持'+measure.zh),
      why:pair('This result met its standard. Use the same club and target next time to check that it holds.',
        '這項表現已達標。下次使用相同球桿與目標，確認是否能重現。')}] : [];
  }

  function build({ assessed, clubs, context, duplicates, shotCount, readingFlags, landingPassRate, goalMatchRate,
    measurements, technical, physicsInputs, observed, ballFlight, detected }) {
    const hand = context.handedness;
    const display = window.Phase3AReport.buildReport({ ...assessed, priorities: [] },hand);
    const reverse = new Map(observed.map(shot=>[shot.shotId,shot]));
    const groups = [];
    const clubViews = display.clubs.map(group=>{
      const club = clubs.find(item=>item.club===group.club);
      const assessedClub = assessed.clubs.find(item=>item.club===group.club);
      const facts = technical[group.club];
      const make = (...keys) => technicalFocus(group.club,keys,facts,club.rows.length);
      const lowPoint = make('low_point');
      const direct = [facts.low_point.pattern==='OUTSIDE_REFERENCE'&&lowPoint,make('impact_offset','impact_height')].filter(Boolean);
      const other = [facts.low_point.pattern!=='OUTSIDE_REFERENCE'&&lowPoint,
        ...['face_angle','path','aoa','dyn_loft','club_speed','swing_direction','swing_plane','swing_radius'].map(key=>make(key))].filter(Boolean);
      const steadyFact = Object.entries(facts).find(([,fact])=>fact.consistency.status==='PASS'&&fact.pattern!=='OUTSIDE_REFERENCE');
      const steady = steadyFact && (() => {
        const [key,fact] = steadyFact, seen=metric(fact.consistency.maxDeviation,key), limit=metric(fact.consistency.tolerance,key);
        return {club:group.club,key,current:pair(labels()[key].en+' ±'+seen.en,labels()[key].zh+' ±'+seen.zh),
          goal:pair(labels()[key].en+' within ±'+limit.en,labels()[key].zh+'維持在 ±'+limit.zh+' 內')};
      })();
      groups.push({...flightFocus({...group,assessments:assessedClub.assessments},club,landingPassRate,goalMatchRate),direct,other,steady});
      const clubProblems=detected.find(item=>item.club===group.club).problems;
      const extra=clubProblems.flatMap(item=>{
        const copy=observationCopy[item.kind],method=item.evidence.comparison?.method;
        const basis=method==='DIRECT_CURVE'?pair('Based on tracked Curve.','依據實測彎曲量。')
          :method==='BEND_PROXY'?pair('Based on estimated start-to-landing bend.','依據從起飛至落點的側向偏移估計。'):null;
        return copy?[basis?join([copy,basis],' '):copy]:[];
      });
      const carry=club.official.consistency.carry;
      const distance=carry.count?pair('Carry averaged '+metric(carry.mean,'carry').en+' over '+carry.count+' shots.',
        carry.count+' 球的平均飛行距離為 '+metric(carry.mean,'carry').zh+'。'):null;
      return {...group,distance,extra:[...group.extra,...extra],
        strengthHighlights:strengthsFor(club,group,measurements[group.club],physicsInputs.filter(shot=>shot.club===club.club),readingFlags),
        charts:chartsFor(club,assessedClub,group,hand),coverage:measurementCoverage(club,reverse),technical:facts};
    });
    return {context,duplicates,shotCount,clubs:clubViews,focus:chooseFocus(groups),notReady,
      performanceProblems:detected.flatMap(item=>item.problems),audit:{assessed,clubs,readingFlags,physicsInputs,measurements:observed,ballFlight,detected}};
  }
  window.AnalysisReport = Object.freeze({build});
})();
