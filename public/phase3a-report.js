/* Bilingual presentation. Decisions and measured evidence are supplied by Phase3A. */
(() => {
  const pair = (en, zh) => ({ en, zh });
  const format = value => String(Number(value.toFixed(2)));
  const join = (parts, en = ' ', zh = '') =>
    pair(parts.map(part => part.en).join(en), parts.map(part => part.zh).join(zh));
  const shapes = {
    Straight: '直球', Draw: '小左曲球', Fade: '小右曲球', Push: '直接右推球', Pull: '直接左拉球',
    Hook: '大左曲球', Slice: '大右曲球',
  };
  const heights = { low: pair('low', '低彈道'), medium: pair('medium', '中彈道'), high: pair('high', '高彈道') };
  const labels = {
    carry: pair('Carry distance', '飛行距離'), offline: pair('Landing dispersion', '落點左右分布'),
    launch_dir: pair('Start direction', '起飛方向'), apex: pair('Flight height', '彈道高度'),
    ball_speed: pair('Ball speed', '球速'), club_speed: pair('Club speed', '桿頭速度'),
    face_angle: pair('Face angle', '桿面角度'), path: pair('Club path', '桿頭路徑'),
    aoa: pair('Attack angle', '入射角'), dyn_loft: pair('Dynamic loft', '動態仰角'),
    face_to_path: pair('Face to path', '桿面與路徑差'), spin_loft: pair('Spin loft', '旋轉仰角'),
    swing_direction: pair('Swing direction', '揮桿方向'), low_point: pair('Low point', '最低點'),
    swing_plane: pair('Swing plane', '揮桿平面'), swing_radius: pair('Swing radius', '揮桿半徑'),
    impact_offset: pair('Horizontal strike spot', '水平擊球點'),
    impact_height: pair('Vertical strike spot', '垂直擊球點'),
    centeredness_mm: pair('Distance from face centre', '離桿面中心距離'),
    landing: pair('Landing direction', '落點方向'), shape: pair('Intended shape', '指定球形'),
    height: pair('Flight height', '彈道高度'), start: pair('Start direction', '起飛方向'),
    curve: pair('Curvature', '彎曲'), repeatability: pair('Ball-flight repeatability', '球路重現性'),
  };
  const officialBall = new Set(['carry', 'offline', 'launch_dir', 'apex', 'ball_speed']);
  const units = {
    carry: ['yd', '碼'], offline: ['yd', '碼'], apex: ['ft', '呎'], ball_speed: ['mph', '英里／小時'],
    club_speed: ['mph', '英里／小時'], low_point: ['in', '吋'], swing_radius: ['in', '吋'],
    centeredness_mm: ['mm', '毫米'], impact_offset: ['mm', '毫米'], impact_height: ['mm', '毫米'],
  };
  const measurement = (value, key) => {
    const [en, zh] = units[key] ?? ['°', '°'];
    return pair(format(value) + (en === '°' ? en : ' ' + en), format(value) + ' ' + zh);
  };
  const physical = (sign, hand) => sign * (hand === 'left' ? -1 : 1);
  const sides = sign => sign < 0 ? pair('left', '左') : pair('right', '右');
  const shotWord = (ids, zh) => ids.map(id => id.split('|')[0]).join(zh ? '、' : ', ');
  const shapeName = (shape, hand) => {
    if (hand !== 'left' || shape === 'Straight') return shapes[shape];
    return shapes[shape].replace(/[左右]/g, value => value === '左' ? '右' : '左');
  };

  function title(item, hand) {
    const { dimension, characteristic, details } = item;
    if (dimension === 'carry') {
      if (characteristic === 'REPEATED_PATTERN') return pair('Meet your carry target more often', '提高飛行距離目標的達成率');
      const onlyShort = details.sides.length === 1 && details.sides[0] < 0;
      if (onlyShort && characteristic === 'ISOLATED' && item.band === 'SEVERE') {
        return pair('Reduce occasional severe short carries', '減少偶爾出現的飛行距離嚴重不足');
      }
      if (onlyShort && characteristic === 'INTERMITTENT') {
        return pair('Reduce intermittent short carries', '減少間歇性的飛行距離不足');
      }
      return pair('Make carry distance more repeatable', '提高飛行距離的穩定度');
    }
    if (dimension === 'repeatability') return pair('Improve ball-flight repeatability', '提高球路重現性');
    if (dimension === 'shape') {
      return pair('Match your intended ' + details.target + ' more often', '提高' + shapeName(details.target, hand) + '的達成率');
    }
    if (dimension === 'start') return pair('Start closer to the target line', '讓球起飛時更接近目標線');
    if (dimension === 'curve') return pair('Reduce curve on your intended straight shots', '減少預定直球的彎曲');
    if (dimension === 'height') {
      const goal = heights[details.goal?.target];
      return goal ? pair('Match your ' + goal.en + '-flight goal more often', '提高' + goal.zh + '的達成率')
        : pair('Make flight height more repeatable', '提高彈道高度的穩定度');
    }
    const side = details.sides.length === 1 ? sides(physical(details.sides[0], hand)) : null;
    if (characteristic === 'ISOLATED') {
      return side ? pair('Reduce the ' + side.en + '-side miss', '減少落點偏' + side.zh + '的失誤')
        : pair('Reduce the isolated landing miss', '減少單球落點偏差');
    }
    if (characteristic === 'INTERMITTENT') {
      return side ? pair('Reduce intermittent ' + side.en + '-side misses', '減少間歇性的' + side.zh + '側失誤')
        : pair('Reduce intermittent misses on both sides', '減少間歇性的雙側失誤');
    }
    return side && characteristic === 'REPEATED_PATTERN'
      ? pair('Reduce repeated ' + side.en + '-side misses', '減少反覆出現的' + side.zh + '側失誤')
      : pair('Make landing direction more repeatable', '提高落點方向的穩定度');
  }

  function evidence(item, hand) {
    const { dimension, details, characteristic } = item;
    if (dimension === 'repeatability') {
      const { bendGap, reference, launchGap, spinGap, method, wings } = details.evidence;
      const groups = wings.map(group => group.length).join(' and ');
      const explanation = method === 'DIRECT_CURVE'
        ? pair('Measured lateral curve differed by ' + format(bendGap) + ' yd.', '兩組實測側向彎曲量相差 ' + format(bendGap) + ' 碼。')
        : pair('Start-to-landing bend estimates differed by ' + format(bendGap) + ' yd at a reference carry of '
          + format(reference) + ' yd.', '以 ' + format(reference) + ' 碼的飛行距離為參考，兩組從起飛至落點的側向偏移估計相差 ' + format(bendGap) + ' 碼。');
      return join([pair('Groups of ' + groups + ' shots differed by ' + format(launchGap) + '° in median start direction and '
        + format(spinGap) + '° in median spin axis.', '兩組各有 ' + wings[0].length + ' 球與 ' + wings[1].length
        + ' 球，起飛方向中位數相差 ' + format(launchGap) + '°，旋轉軸中位數相差 ' + format(spinGap) + '°。'), explanation]);
    }
    if (dimension === 'shape') {
      return pair(details.matched + ' of ' + details.eligible + ' classifiable shots matched your ' + details.target
        + '. Off-goal shots: ' + shotWord(item.shotIds, false) + '.',
      details.eligible + ' 球可判定球形，其中 ' + details.matched + ' 球符合指定的' + shapeName(details.target, hand)
        + '。未符合的是第 ' + shotWord(item.shotIds, true) + ' 球。');
    }
    const misses = details.misses ?? [];
    const key = details.metric;
    const peak = misses.reduce((worst, row) => !worst || row.excess > worst.excess ? row : worst, null);
    const parts = [];
    if (dimension === 'height' && details.goal?.status === 'mismatch') {
      const goal = details.goal;
      parts.push(pair(goal.matched + ' of ' + goal.eligible + ' shots matched your ' + heights[goal.target].en + '-flight goal.',
        goal.eligible + ' 球中有 ' + goal.matched + ' 球符合' + heights[goal.target].zh + '目標。'));
    }
    if (peak) {
      const value = measurement(Math.abs(peak.value), key), edge = measurement(peak.edge, key);
      const direction = ['landing', 'start', 'curve'].includes(dimension) ? sides(physical(peak.side, hand)) : null;
      const description = dimension === 'landing'
        ? pair('finished ' + value.en + ' ' + direction.en + ' of target (corridor ±' + edge.en + ')',
          '落在目標' + direction.zh + '側 ' + value.zh + '（目標區 ±' + edge.zh + '）')
        : direction ? pair('measured ' + value.en + ' ' + direction.en, '量測值偏' + direction.zh + ' ' + value.zh)
          : pair('measured ' + value.en + ' against a ' + edge.en + ' reference', '量測值為 ' + value.zh + '，參考值為 ' + edge.zh);
      parts.push(pair(misses.length + ' of ' + details.eligible + ' shots showed a meaningful deviation. Shot '
        + peak.id.split('|')[0] + ' ' + description.en + '.',
      details.eligible + ' 球中有 ' + misses.length + ' 球明顯偏離。第 ' + peak.id.split('|')[0] + ' 球' + description.zh + '。'));
      if (dimension === 'landing' && details.sides.length > 1) {
        const countLeft = misses.filter(row => physical(row.side, hand) < 0).length;
        parts.push(pair(countLeft + ' missed left and ' + (misses.length - countLeft) + ' missed right.',
          countLeft + ' 球偏左，' + (misses.length - countLeft) + ' 球偏右。'));
      }
    }
    if (details.baselineIds?.length && characteristic !== 'REPEATED_PATTERN') {
      parts.push(pair(details.baselineIds.length + ' shots formed a stable comparison group.',
        '有 ' + details.baselineIds.length + ' 球形成穩定對照組。'));
    } else if (characteristic === 'BROAD_INCONSISTENCY') {
      parts.push(pair('The session did not yield a stable comparison group.', '這組球的數據不足以建立穩定對照組。'));
    }
    return join(parts);
  }

  function consistencyLine(dimension, result) {
    const label = labels[dimension];
    const status = result.status === 'PASS' ? pair('Pass', '通過') : result.status === 'FAIL'
      ? pair('Fail', '未通過') : pair('Insufficient data', '資料不足');
    const prefix = pair(label.en + ' — ' + status.en, label.zh + '｜' + status.zh);
    if (result.status === 'INSUFFICIENT_DATA') {
      return pair(prefix.en + ' (' + result.count + ' readings).', prefix.zh + '（' + result.count + ' 筆）。');
    }
    const range = result.method === 'TOTAL_RANGE';
    const value = measurement(range ? result.observedRange : result.maxDeviation, dimension);
    const tolerance = measurement(result.tolerance, dimension);
    return pair(prefix.en + ' · ' + (range ? 'Range (Max − Min) ' : 'Mean ± Tolerance · max deviation ±')
      + value.en + ', limit ' + (range ? '' : '±') + tolerance.en + '.',
    prefix.zh + '｜' + (range ? '範圍（最大值 − 最小值）' : '平均值 ± 容許值｜最大偏差 ±')
      + value.zh + '，上限 ' + (range ? '' : '±') + tolerance.zh + '。');
  }

  const impactLabels = {
    ...labels,
    contact: pair('Centeredness of contact', '擊球點接近桿面中心的程度'),
    low_point: pair('Low point distance', '最低點距離'),
    swing_dir: labels.swing_direction,
    aoa: labels.aoa,
    dyn_loft: labels.dyn_loft,
    launch: pair('Launch angle', '起飛仰角'),
    spin_axis: pair('Spin axis', '旋轉軸'),
    launch_dir: labels.launch_dir,
  };
  const mirroredImpact = new Set(['face_angle', 'path', 'swing_dir', 'launch_dir', 'spin_axis', 'offline']);
  function linkedReadings(comparisons, hand) {
    const example = comparisons[0];
    const reading = example.readings.map(({ field, affected, baseline }) => {
      const shown = value => measurement(mirroredImpact.has(field) ? physical(value, hand) : value, field);
      const label = impactLabels[field], from = shown(baseline), to = shown(affected);
      return pair(label.en + ' ' + from.en + ' → ' + to.en, label.zh + ' ' + from.zh + ' → ' + to.zh);
    });
    const readings = join(reading, ', ', '、');
    return pair('Comparison shot ' + example.baselineShot + ' → affected shot ' + example.affectedShot + ' · ' + readings.en + '.',
      '對照第 ' + example.baselineShot + ' 球 → 受影響的第 ' + example.affectedShot + ' 球 · ' + readings.zh + '。');
  }

  function impactCopy(result, hand) {
    const primary = result?.primary;
    const factor = primary ? impactLabels[primary.factor] : pair('Not Determined', '尚未確定');
    const lines = [];
    if (primary) {
      const n = primary.isolated.length;
      lines.push(join([pair(n + ' independent measured comparisons support this factor.',
        '有 ' + n + ' 組獨立量測對照支持這項因素。'), linkedReadings(primary.isolated, hand)]));
      if (primary.factor === 'contact') {
        const speed = primary.isolated[0].controls.find(item => item.field === 'club_speed');
        const reading = measurement(speed.value, speed.field);
        lines.push(pair('Club speed was ' + reading.en + ' on both shots in this comparison.',
          '這組對照的兩球桿頭速度均為 ' + reading.zh + '。'));
      }
    }
    if (result?.potential.length) {
      const alternatives = join(result.potential.map(key => impactLabels[key]), ', ', '、');
      lines.push(pair('Potential factors, unverified: ' + alternatives.en + '.', '尚未驗證的可能因素：' + alternatives.zh + '。'));
    }
    for (const item of result?.geometry ?? []) {
      const label = impactLabels[item.field];
      const level = item.level === 'A' ? pair('Level A · repeated observation', 'A 級 · 重複觀察')
        : pair('Level B · preliminary single-shot clue', 'B 級 · 單球初步線索');
      lines.push(join([pair(label.en + ' (' + level.en + ').', label.zh + '（' + level.zh + '）。'),
        linkedReadings(item.comparisons, hand)]));
    }
    return { impact: pair('Primary Impact Factor: ' + factor.en, '主要影響因素：' + factor.zh), impactDetails: lines };
  }

  function buildReport(decision, hand, impactEvidence = {}) {
    const selected = new Set(decision.priorities.flatMap(item => [item.id, ...item.supporting]));
    const cards = decision.priorities.map(item => ({
      id: item.id, club: item.club, title: title(item, hand), evidence: evidence(item, hand),
      supporting: decision.observations.filter(other => item.supporting.includes(other.id)).map(other => evidence(other, hand)),
      ...impactCopy(impactEvidence[item.id], hand),
    }));
    const clubs = decision.clubs.map(group => {
      const { landingAccuracy, goalMatch, heightGoal, pattern, ballFlightConsistency, consistency } = group.assessments;
      const landing = landingAccuracy.status === 'assessed'
        ? pair(landingAccuracy.onTarget + ' of ' + landingAccuracy.eligible + ' measured shots landed on target.',
          landingAccuracy.eligible + ' 球有落點資料，其中 ' + landingAccuracy.onTarget + ' 球落在目標區。')
        : pair('There were too few paired carry and landing readings to assess landing accuracy.',
          '同時記錄飛行距離和落點的球數不足，無法評估落點準確度。');
      const flightCopy = {
        INSUFFICIENT_DATA: pair('Too few shots have both start direction and spin axis to assess flight-path repeatability.',
          '同時記錄起飛方向與旋轉軸的球數不足，無法評估球路重現性。'),
        NO_MEANINGFUL_VARIATION: pair('The available readings show no meaningful separation between flight paths.',
          '現有量測未顯示球路有明顯分成不同組別。'),
        ANGULAR_ONLY: pair('Start direction or spin axis differed, with too little comparable Curve or landing evidence to confirm distinct flight paths.',
          '起飛方向或旋轉軸有差異，可對照的彎曲量或落點資料不足，無法確認球路分成不同組別。'),
        MEANINGFUL_VARIATION: pair('The measurements show meaningfully different flight paths.', '量測顯示球路有明顯差異。'),
      };
      const goalCopy = goal => {
        const target = goal === goalMatch ? pair(goal.target, shapeName(goal.target, hand))
          : pair(heights[goal.target].en + ' height', heights[goal.target].zh);
        const result = goal.status === 'match' ? pair('met', '達成') : goal.status === 'mismatch'
          ? pair('not met', '未達成') : pair('insufficient data', '資料不足');
        return pair(target.en + ' goal ' + result.en + ' (' + goal.matched + '/' + goal.eligible + ').',
          target.zh + '目標' + result.zh + '（' + goal.matched + '/' + goal.eligible + '）。');
      };
      const requested = [goalMatch, heightGoal].filter(goal => goal.target);
      const goals = requested.map(goalCopy);
      const shapeCounts = Object.entries(pattern.counts).sort(([a], [b]) => a < b ? -1 : 1)
        .map(([shape, count]) => pair(shape + ' ' + count, shapeName(shape, hand) + ' ' + count));
      const shapesLine = shapeCounts.length ? join(shapeCounts, ' · ', ' · ') : null;
      const failed = Object.entries(consistency).filter(([key, result]) => officialBall.has(key) && result.status === 'FAIL');
      const failLine = failed.length ? pair('Official consistency failed for ' + failed.map(([key]) => labels[key].en.toLowerCase()).join(', ') + '.',
        '以下項目未通過正式穩定度門檻：' + failed.map(([key]) => labels[key].zh).join('、') + '。') : null;
      const remarks = group.observations.filter(item => !selected.has(item.id)).map(item => evidence(item, hand));
      const patterns = group.findings.filter(item => item.type === 'PATTERN_PROBLEM').map(item => {
        const { dimension, variant, shotIds, eligible } = item;
        const direction = dimension === 'landing' || dimension === 'start' || dimension === 'curve'
          ? sides(physical(variant, hand)) : null;
        const detail = direction || (dimension === 'shape' ? pair(variant, shapeName(variant, hand))
          : dimension === 'height' ? heights[variant] : null);
        return pair('Repeated ' + labels[dimension].en.toLowerCase() + ' outcome' + (detail ? ' (' + detail.en + ')' : '')
          + ' on ' + shotIds.length + ' of ' + eligible + ' shots.',
        eligible + ' 球中有 ' + shotIds.length + ' 球出現相同的' + labels[dimension].zh + '偏差'
          + (detail ? '（' + detail.zh + '）' : '') + '。');
      });
      const caveat = group.conflictingShotIds.length ? pair('Suspect or conflicting flight readings were withheld from priority evidence on shots '
        + shotWord(group.conflictingShotIds, false) + '.', '第 ' + shotWord(group.conflictingShotIds, true) + ' 球有可疑或矛盾的量測，未用作優先重點的證據。') : null;
      const clubCards = cards.filter(card => card.club === group.club);
      const isolated = group.observations.filter(item => item.characteristic === 'ISOLATED' && !selected.has(item.id));
      const lead = clubCards[0]?.title ?? (remarks.length ? remarks[0] : null);
      return { club: group.club, landing, landingPassed: landingAccuracy.verdict === 'pass',
        metGoals: requested.filter(goal => goal.status === 'match').map(goalCopy), flight: flightCopy[ballFlightConsistency.status], goals, shapesLine,
        failed, summary: join([landing, failLine, lead ? pair(lead.en + (lead.en.endsWith('.') ? '' : '.'), lead.zh + (lead.zh.endsWith('。') ? '' : '。')) : null]
          .filter(Boolean)),
        checks: Object.entries(consistency).map(([dimension, result]) => consistencyLine(dimension, result)),
        extra: [...patterns, ...remarks, ...(caveat ? [caveat] : [])], isolated: isolated.map(item => evidence(item, hand)) };
    });
    return { cards, clubs };
  }
  window.Phase3AReport = Object.freeze({ buildReport });
})();
