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
    launch: pair('Launch angle', '起飛仰角'),
    spin: pair('Spin rate', '轉速'),
    spin_axis: pair('Spin axis', '旋轉軸'),
    route: pair('Lateral bend', '側向彎曲'),
  };
  const mirroredImpact = new Set(['face_angle', 'path', 'swing_dir', 'launch_dir', 'spin_axis', 'offline']);
  function evidenceReading(value, field, hand) {
    const oriented = mirroredImpact.has(field) ? physical(value, hand) : value;
    const [en, zh] = field === 'spin' ? ['rpm', '轉／分'] : units[field] ?? ['°', '°'];
    return pair(oriented + (en === '°' ? en : ' ' + en), oriented + (zh === '°' ? zh : ' ' + zh));
  }

  function linkedReadings(example, hand, include = () => true) {
    const reading = example.readings.filter(include).map(({ field, affected, baseline }) => {
      const label = impactLabels[field], from = evidenceReading(baseline, field, hand), to = evidenceReading(affected, field, hand);
      return pair(label.en + ' ' + from.en + ' → ' + to.en, label.zh + ' ' + from.zh + ' → ' + to.zh);
    });
    const readings = join(reading, ', ', '、');
    return pair('Comparison shot ' + example.baselineShot + ' → affected shot ' + example.affectedShot + ' · ' + readings.en + '.',
      '對照第 ' + example.baselineShot + ' 球 → 受影響的第 ' + example.affectedShot + ' 球 · ' + readings.zh + '。');
  }

  function landingRouteCopy(flight, hand) {
    const [baseline, affected] = flight ?? [];
    if (!baseline || !affected || affected.landing == null || baseline.landing == null) return null;
    const shown = value => measurement(physical(value, hand), 'offline');
    const start = [shown(baseline.start), shown(affected.start)];
    const landing = [shown(baseline.landing), shown(affected.landing)];
    const lines = [pair('Projected start ' + start[0].en + ' → ' + start[1].en,
      '起飛線推算偏移 ' + start[0].zh + ' → ' + start[1].zh)];
    let interpretation;
    if (baseline.method && baseline.method === affected.method) {
      const bend = [shown(baseline.bend), shown(affected.bend)];
      lines.push(affected.method === 'DIRECT_CURVE'
        ? pair('measured Curve ' + bend[0].en + ' → ' + bend[1].en, '實測彎曲 ' + bend[0].zh + ' → ' + bend[1].zh)
        : pair('estimated lateral bend ' + bend[0].en + ' → ' + bend[1].en, '推算側向彎曲 ' + bend[0].zh + ' → ' + bend[1].zh));
      const miss = Math.sign(affected.landing - baseline.landing);
      const fromStart = miss && Math.sign(affected.angle - baseline.angle) === miss
        && Math.sign(affected.start - baseline.start) === miss;
      const fromBend = miss && Math.sign(affected.bend - baseline.bend) === miss;
      if (fromStart && fromBend) interpretation = pair('The projected start and bend both shifted toward the miss.',
        '起飛線推算偏移與彎曲都朝失誤側變化。');
      else if (fromStart) interpretation = pair('The projected start shifted toward the miss.', '起飛線推算偏移朝失誤側變化。');
      else if (fromBend) interpretation = pair('The bend shifted toward the miss.', '彎曲朝失誤側變化。');
    }
    lines.push(pair('landing ' + landing[0].en + ' → ' + landing[1].en, '落點 ' + landing[0].zh + ' → ' + landing[1].zh));
    const combined = join(lines, ', ', '、');
    const comparison = pair(combined.en + '.', combined.zh + '。');
    return interpretation ? join([comparison, interpretation]) : comparison;
  }

  const referenceLabels = {
    COMPARISON_SUPPORTED: pair('Comparison-supported.', '有對照支持。'),
    TARGET_GUIDED: pair('Target-guided.', '依球路目標判斷。'),
    PRELIMINARY: pair('Provisional focus for comparison.', '暫定觀察重點，待下次對照。'),
  };

  function formatRange([min, max], field, hand) {
    const a = evidenceReading(min, field, hand);
    if (min === max) return a;
    const b = evidenceReading(max, field, hand);
    return pair(a.en + ' to ' + b.en, a.zh + ' 至 ' + b.zh);
  }

  function outcomeGoal(target) {
    if (!target) return null;
    if (target.source === 'STRAIGHT_GOAL' && target.field === 'launch_dir') {
      return pair('Next session, bring the start line within ±' + target.edge + '° of the target line.',
        '下次練習，讓起飛方向回到目標線 ±' + target.edge + '° 內。');
    }
    if (target.source === 'STRAIGHT_GOAL') {
      return pair('Next session, bring the measured spin axis within ±' + target.edge + '° for the straight-shot goal.',
        '下次練習，讓實測旋轉軸回到直球目標 ±' + target.edge + '° 內。');
    }
    if (target.source === 'CLUB_SPEED_APEX_BAND') {
      const edge = formatRange([target.minEdge, target.maxEdge], 'apex');
      const lower = target.side < 0;
      return pair('Next session, ' + (lower ? 'raise' : 'lower') + ' apex toward the '
        + (lower ? 'lower' : 'upper') + ' edge of the selected height band (' + edge.en + ' at the recorded club speeds).',
      '下次練習，將彈道最高點' + (lower ? '提高至接近所選高度區間的下限' : '降低至接近所選高度區間的上限')
        + '（依本次桿頭速度，' + edge.zh + '）。');
    }
    if (target.source === 'LANDING_CORRIDOR') {
      return pair('Next session, finish closer to the target line, inside the existing carry-adjusted landing corridor.',
        '下次練習，讓落點更接近目標線，進入依飛行距離調整的既有落點範圍。');
    }
    return pair('Next session, bring carry distance closer to the selected goal of ' + target.edge + ' yd.',
      '下次練習，讓飛行距離更接近所選的 ' + target.edge + ' 碼目標。');
  }

  const percent = fraction => format(fraction * 100) + '%';

  function shortFlight(item, rows) {
    if (item.dimension !== 'carry') return null;
    const short = new Set(item.details.misses.filter(miss => miss.side < 0).map(miss => miss.id));
    const paired = rows.filter(row => short.has(row.id) && Number.isFinite(row.apex)
      && Number.isFinite(row.club_speed) && row.heightBand && !row.untrusted?.includes('apex')
      && !row.evidenceUntrusted?.includes('club_speed'));
    // Describe only the same short shots. This does not set a new player height goal.
    if (!paired.length || paired.length !== short.size || paired.some(row => row.heightClass !== 'low')) return null;
    const apex = paired.map(row => row.apex);
    const edges = paired.map(row => row.heightBand[0]);
    const shownRange = values => formatRange([Math.min(...values), Math.max(...values)].map(value => Number(format(value))), 'apex');
    const range = shownRange(apex);
    const band = shownRange(edges);
    const sample = paired.length === 1 ? 'the one short miss' : 'all ' + paired.length + ' short misses';
    return {
      observation: pair('Apex was ' + range.en + ' on ' + sample + ', below the club-speed reference.',
        paired.length + ' 球明顯偏短，彈道最高點為 ' + range.zh + '，都低於桿頭速度對應的參考區間。'),
      objective: pair('Also check whether short shots reach the club-speed height reference. Its lower edge was '
        + band.en + ' on those shots.', '另記錄偏短球是否達到桿頭速度對應的高度參考。這些球的參考下限為 ' + band.zh + '。'),
    };
  }

  function nextSessionGoal(item, group, result, rules, short) {
    const { dimension, details } = item;
    const target = outcomeGoal(result?.target);
    const rates = rules?.rates;
    if (!rates) return target;
    switch (dimension) {
      case 'carry': {
        const goal = target ?? pair('Keep each measured carry within ±' + percent(rates.carry)
          + ' of your next session’s average carry.', '讓每筆實測飛行距離維持在下次練習平均飛行距離的 ±'
          + percent(rates.carry) + ' 內。');
        return short ? join([goal, short.objective]) : goal;
      }
      case 'landing': {
        const goal = pair('Land at least ' + percent(rates.landingPass) + ' of measured shots within ±'
          + percent(rates.landing) + ' of each shot’s carry, left or right of the target line.',
        '讓至少 ' + percent(rates.landingPass) + ' 的實測球落在目標線左右各該球飛行距離的 '
          + percent(rates.landing) + ' 內。');
        if (group?.assessments.landingAccuracy.verdict !== 'pass') return goal;
        return pair('Bring the remaining landing misses inside the target corridor (±' + percent(rates.landing)
          + ' of each shot’s carry).', '讓仍偏離目標的球落回目標區內（目標線左右各該球飛行距離的 '
          + percent(rates.landing) + '）。');
      }
      case 'shape': {
        const goal = pair('Match your intended ' + details.target + ' on at least ' + percent(rates.goal) + ' of classifiable shots.',
          '讓至少 ' + percent(rates.goal) + ' 可判定球形的球符合指定的' + shapeName(details.target, rules.hand) + '。');
        return details.target === 'Straight' && result?.target?.source === 'STRAIGHT_GOAL' && target ? join([goal, target]) : goal;
      }
      case 'start':
        return target ?? pair('Bring the start line within ±' + rates.start + '° of the target line.',
          '讓起飛方向回到目標線 ±' + rates.start + '° 內。');
      case 'curve':
        return target ?? pair('Bring the spin axis within ±' + rates.curve + '° for the straight-shot goal.',
          '讓旋轉軸回到直球目標的 ±' + rates.curve + '° 內。');
      case 'height': {
        if (details.goal?.target) {
          const goal = pair('Put at least ' + percent(rates.goal) + ' of measured shots in your chosen height band for the recorded club speeds.',
            '讓至少 ' + percent(rates.goal) + ' 的實測球進入各球桿頭速度對應的所選高度區間。');
          return target ? join([goal, target]) : goal;
        }
        const limit = group?.assessments.consistency.apex?.tolerance;
        return Number.isFinite(limit)
          ? pair('Keep the total apex range within ' + format(limit) + ' ft.', '將彈道最高點的全距控制在 ' + format(limit) + ' 呎內。')
          : null;
      }
      case 'repeatability': {
        const direct = details.evidence.method === 'DIRECT_CURVE';
        const gap = direct ? pair('median lateral curve', '側向彎曲量中位數') : pair('median estimated bend', '推算側向彎曲量中位數');
        return pair('Using the same measurement method, bring the gap in ' + gap.en + ' between the two flight groups below '
          + percent(rates.bend) + ' of their median carry.', '用同一種量測方法，將兩組球的' + gap.zh
          + '差距降到小於兩組飛行距離中位數的 ' + percent(rates.bend) + '。');
      }
    }
  }

  function factorFocus(idea) {
    const factor = idea.factor === 'contact' ? pair('strike location', '擊球位置') : impactLabels[idea.factor];
    const name = factor.en.toLowerCase();
    const direction = {
      INCREASE: pair('Increase ' + name, '提高' + factor.zh),
      DECREASE: pair('Decrease ' + name, '降低' + factor.zh),
      TOWARD_START_GOAL: pair('Bring face direction closer to the intended start line', '讓桿面方向更接近預定起飛線'),
      TOWARD_REFERENCE: idea.kind === 'TARGET_GUIDED'
        ? pair('Move ' + name + ' toward readings on shots closer to the goal', '參考較接近目標的球次，調整' + factor.zh)
        : pair('Move ' + name + ' toward the on-goal reference', '讓' + factor.zh + '接近達標球的參考值'),
      STABILIZE: pair('Improve ' + name + ' consistency', '提高' + factor.zh + '的一致性'),
      MONITOR: pair('Track ' + name + ' on the next comparable shots', '接下來記錄可比較球次的' + factor.zh),
    }[idea.direction];
    return idea.consistency && idea.direction !== 'STABILIZE'
      ? pair(direction.en + ' and improve its consistency', direction.zh + '，並提高一致性') : direction;
  }

  function outcomeCopy(item, group, hand) {
    const { dimension, details } = item;
    const pattern = group?.findings.find(f => f.type === 'PATTERN_PROBLEM' && f.dimension === dimension);
    if (dimension === 'landing' && pattern) {
      const side = sides(physical(pattern.variant, hand));
      return pair(pattern.shotIds.length + ' of ' + pattern.eligible + ' shots finished outside the target corridor on the '
        + side.en + '.', pattern.eligible + ' 球中有 ' + pattern.shotIds.length + ' 球落在目標區外的' + side.zh + '側。');
    }
    if (dimension === 'landing') {
      const count = details.misses.length;
      const side = details.sides.length === 1 ? sides(physical(details.sides[0], hand)) : null;
      return pair(count + ' of ' + details.eligible + ' shots had a meaningful landing miss'
        + (side ? ' to the ' + side.en : count > 1 ? ' across both sides' : '') + '.',
      details.eligible + ' 球中有 ' + count + ' 球的落點明顯偏離' + (side ? '至' + side.zh + '側' : count > 1 ? '，左右兩側都有失誤' : '') + '。');
    }
    if (dimension === 'carry') {
      if (item.characteristic === 'ISOLATED') return pair('One shot had a meaningful carry deviation.', '有一球的飛行距離明顯偏離。');
      return pair('Carry distance varied across this session.', '這次練習的飛行距離有明顯變化。');
    }
    return {
      shape: pair('Your shots did not match the selected shape often enough.', '符合指定球形的球數未達目標。'),
      height: pair('Some shots fell outside the selected height band.', '部分球次落在所選高度區間以外。'),
      start: pair('Some shots started away from the target line.', '部分球次的起飛方向偏離目標線。'),
      curve: pair('Some intended straight shots curved noticeably.', '部分預定打直的球明顯彎曲。'),
      repeatability: pair('The measurements show two distinct flight groups.', '量測顯示兩組明顯不同的球路。'),
    }[dimension];
  }

  function playerMeasurements(item, group, result, rows, short, hand, rates) {
    const { dimension, details } = item;
    if (dimension === 'repeatability') {
      const { launchGap, spinGap, bendGap, wings, method } = details.evidence;
      const useStart = rates && launchGap >= rates.startSeparation;
      const angle = useStart ? labels.launch_dir : impactLabels.spin_axis;
      const value = format(useStart ? launchGap : spinGap);
      const size = wings.map(wing => wing.length);
      const lateral = method === 'DIRECT_CURVE'
        ? pair('measured lateral curve', '實測側向彎曲量') : pair('estimated lateral bend', '推算側向彎曲量');
      return [
        pair('Groups of ' + size[0] + ' and ' + size[1] + ' shots differed by ' + value + '° in median ' + angle.en.toLowerCase() + '.',
          '兩組各有 ' + size[0] + ' 球和 ' + size[1] + ' 球，' + angle.zh + '中位數相差 ' + value + '°。'),
        pair('Median ' + lateral.en + ' differed by ' + format(bendGap) + ' yd.',
          '兩組的' + lateral.zh + '中位數相差 ' + format(bendGap) + ' 碼。'),
      ];
    }
    if (dimension === 'shape') {
      return [pair(details.matched + ' of ' + details.eligible + ' classifiable shots matched your ' + details.target + '.',
        details.eligible + ' 球可判定球形，其中 ' + details.matched + ' 球符合指定的' + shapeName(details.target, hand) + '。')];
    }
    if (dimension === 'carry') {
      const carry = group?.assessments.consistency.carry;
      const shot = details.misses.reduce((extreme, miss) => !extreme || miss.excess > extreme.excess ? miss : extreme, null);
      const shown = item.characteristic === 'ISOLATED' && shot
        ? pair('Shot ' + shotWord([shot.id], false) + ' carried ' + format(shot.value) + ' yd against a '
          + format(shot.edge) + ' yd comparison reference.', '第 ' + shotWord([shot.id], true) + ' 球飛行 ' + format(shot.value)
          + ' 碼，對照參考為 ' + format(shot.edge) + ' 碼。')
        : Number.isFinite(carry?.min) ? pair(carry.count + ' measured carries ranged from ' + format(carry.min) + ' to '
          + format(carry.max) + ' yd.', carry.count + ' 筆實測飛行距離介於 ' + format(carry.min) + ' 至 ' + format(carry.max) + ' 碼。')
          : evidence(item, hand);
      return short ? [shown, short.observation] : [shown];
    }
    if (dimension === 'height') {
      const { goal } = details;
      if (!goal?.target) return [evidence(item, hand)];
      const measured = [pair(goal.matched + ' of ' + goal.eligible + ' shots matched your chosen height band.',
        goal.eligible + ' 球中有 ' + goal.matched + ' 球符合所選高度區間。')];
      const peak = details.misses.reduce((worst, miss) => !worst || miss.excess > worst.excess ? miss : worst, null);
      if (peak) {
        const n = shotWord([peak.id], false);
        const apex = measurement(peak.value, 'apex');
        const edge = measurement(peak.edge, 'apex');
        measured.push(pair('Shot ' + n + ' peaked at ' + apex.en + ' (height band edge ' + edge.en + ').',
          '第 ' + n + ' 球的彈道最高點為 ' + apex.zh + '（高度區間邊界 ' + edge.zh + '）。'));
      }
      return measured;
    }
    const peak = details.misses.reduce((worst, miss) => !worst || miss.excess > worst.excess ? miss : worst, null);
    if (!peak) return [];
    const side = sides(physical(peak.side, hand));
    const value = measurement(Math.abs(peak.value), details.metric);
    const sample = shotWord([peak.id], false);
    if (dimension !== 'landing') {
      return [pair('Shot ' + sample + ' measured ' + value.en + ' to the ' + side.en + '.',
        '第 ' + sample + ' 球量測值向' + side.zh + '偏 ' + value.zh + '。')];
    }
    const edge = measurement(peak.edge, 'offline');
    const measured = [pair('Shot ' + sample + ' finished ' + value.en + ' ' + side.en + ' of target (corridor ±' + edge.en + ').',
      '第 ' + sample + ' 球落在目標' + side.zh + '側 ' + value.zh + '（目標區 ±' + edge.zh + '）。')];
    const row = rows.find(row => row.id === peak.id);
    const fields = ['face_angle', 'path'];
    if (!result?.recommendations.length && !result?.incompatibleLaunch.length && row
      && fields.every(field => Number.isFinite(row[field]) && !row.evidenceUntrusted?.includes(field) && !row.untrusted?.includes(field))) {
      const [face, path] = fields.map(field => evidenceReading(row[field], field, hand));
      measured.push(pair('That shot recorded face angle ' + face.en + ' and club path ' + path.en + '.',
        '該球實測桿面角為 ' + face.zh + '，桿頭路徑為 ' + path.zh + '。'));
    }
    return measured;
  }

  function playerFocus(result, item, hand, group, context) {
    const rows = context?.rows ?? [];
    const short = shortFlight(item, rows);
    const suggestions = result?.recommendations ?? [];
    const directions = suggestions.map(idea => ({
      label: referenceLabels[idea.kind],
      direction: factorFocus(idea),
    }));
    return {
      flight: outcomeCopy(item, group, hand),
      measurements: playerMeasurements(item, group, result, rows, short, hand, context?.rates),
      recommendations: directions.filter((_, index) => !suggestions[index].provisional),
      monitoring: directions.filter((_, index) => suggestions[index].provisional),
      nextGoal: nextSessionGoal(item, group, result, context, short)
        ?? pair('Repeat with the same club and compare this ball-flight outcome.', '用同一支球桿再打一組，並對照這項球路結果。'),
    };
  }

  const uncertaintyCopy = {
    INCOMPATIBLE_LAUNCH: pair('Measured start direction is incompatible with the local-face and path envelope. Check the readings before attributing the miss.',
      '實測起飛方向與觸球位置桿面角及桿路角可支持的範圍不相符。歸因前請核對讀值。'),
    TARGET_GUIDED_ONLY: pair('There were too few comparable on-goal shots to establish a primary impact factor.',
      '可比較的達標球不足，無法確定主要影響因素。'),
    NO_BASELINE: pair('A comparable affected-versus-baseline group was unavailable.', '缺少可比較的受影響球與基準球組。'),
    CONFLICTING_EVIDENCE: pair('Some comparable shots showed a conflicting response.', '部分可比較的球出現相互矛盾的反應。'),
    UNEXPLAINED_SPEED_RESPONSE: pair('At the comparison transfer ratio, the estimated effect of club speed covers only part of the measured ball-speed change.',
      '以對照球的球速轉換比例估算，桿頭速度的估計影響只涵蓋部分實測球速差異。'),
    UNMATCHED_CONTROLS: pair('The other delivery readings lacked sufficient coverage or fell outside the stable baseline.',
      '其他擊球量測資料覆蓋不足，或偏離穩定基準組的範圍。'),
    INSUFFICIENT_REPETITION: pair('The association needs a second independent comparison to establish a primary factor.',
      '目前的關聯還需要另一組獨立對照，才能確定主要影響因素。'),
    EFFECT_NOT_ESTABLISHED: pair('The recorded change could not be established as large enough to explain this flight response.',
      '目前無法確認記錄到的變化幅度足以解釋這次球路反應。'),
    NO_SUPPORTED_LINK: pair('The measured changes did not establish a compatible ball-flight response.',
      '目前的量測差異不足以支持與球路反應的關聯。'),
    INSUFFICIENT_DELIVERY: pair('There were too few paired club-delivery readings to evaluate a factor.',
      '可成對比較的擊球量測太少，無法評估主要因素。'),
  };

  function impactRelationships(result, item, hand) {
    const candidates = (result?.factors ?? []).filter(candidate => candidate.comparisons.length);
    const missSides = new Map(item.dimension === 'landing' ? item.details.misses.map(miss => [miss.id, miss.side]) : []);
    const example = comparison => {
      const side = missSides.get(comparison.affectedId);
      const direction = side ? sides(physical(side, hand)) : null;
      return direction
        ? pair('Shot ' + comparison.affectedShot + ' finished outside the corridor on the ' + direction.en + '.',
          '第 ' + comparison.affectedShot + ' 球落在目標區外的' + direction.zh + '側。') : null;
    };
    const list = candidates.flatMap(({ factor, comparisons }) => {
      const name = impactLabels[factor];
      const channelGroups = new Map();
      for (const comparison of comparisons) {
        const key = [...comparison.responses].sort().join(',');
        if (!channelGroups.has(key)) channelGroups.set(key, []);
        channelGroups.get(key).push(comparison);
      }
      return [...channelGroups].map(([key, group]) => {
        const count = group.length;
        const channels = join(key.split(',').map(field => impactLabels[field]), ', ', '、');
        const sample = group[0];
        return join([
          pair(name.en + ' was associated with ' + channels.en.toLowerCase() + ' in ' + count
            + (count === 1 ? ' independent comparison.' : ' independent comparisons, including this pair.'),
          name.zh + '與' + channels.zh + '在 ' + count + ' 組獨立對照中有量測關聯'
            + (count === 1 ? '。' : '，其中一組如下。')),
          linkedReadings(sample, hand), example(sample),
        ].filter(Boolean));
      });
    });
    const notes = [];
    for (const [index, first] of candidates.entries()) for (const second of candidates.slice(index + 1)) {
      const samePair = first.comparisons.flatMap(a => second.comparisons
        .filter(b => a.affectedId === b.affectedId && a.baselineId === b.baselineId)
        .map(b => ({ a, channels: a.responses.filter(field => b.responses.includes(field)) })));
      const shared = samePair.find(match => match.channels.length);
      const [a, b] = [first.factor, second.factor].map(factor => impactLabels[factor]);
      if (!shared) {
        notes.push(samePair.length
          ? pair(a.en + ' and ' + b.en.toLowerCase() + ' were associated with different ball-flight responses, even where the shot pairs overlap.',
            a.zh + '和' + b.zh + '各自與不同的球路反應有關，即使部分對照使用相同球次。')
          : pair(a.en + ' and ' + b.en.toLowerCase() + ' were supported by separate shot comparisons.',
            a.zh + '和' + b.zh + '的支持證據來自不同的球次對照。'));
        continue;
      }
      const { baselineShot, affectedShot } = shared.a;
      const channels = join(shared.channels.map(field => impactLabels[field]), ', ', '、');
      notes.push(join([
        pair(a.en + ' and ' + b.en.toLowerCase() + ' moved together in the same comparison (shot ' + baselineShot + ' to '
          + affectedShot + ') and were both associated with ' + channels.en.toLowerCase() + ' in that pair.',
        a.zh + '和' + b.zh + '在同一組對照（第 ' + baselineShot + ' 球至第 ' + affectedShot + ' 球）都出現變化，並同時與該組的'
          + channels.zh + '有關聯。'),
        example(shared.a),
      ].filter(Boolean)));
    }
    if (result?.uncertainty === 'COMPETING_FACTORS') {
      notes.push(pair('These comparisons leave more than one plausible contributor.', '這些對照仍留下不只一項可能的影響因素。'));
    }
    return { list, notes };
  }

  function impactCopy(result, item, hand) {
    const primary = result?.primary;
    const factor = primary ? impactLabels[primary.factor] : pair('Not Determined', '尚未確定');
    const observed = [], notes = [];
    if (result?.measured.length) {
      const measured = [...result.measured].sort((a, b) => b.material.length - a.material.length || b.changed.length - a.changed.length);
      const example = primary
        ? measured.find(item => item.affectedId === primary.isolated[0].affectedId && item.baselineId === primary.isolated[0].baselineId) ?? measured[0]
        : measured[0];
      const fields = new Set(example.material.length ? example.material : example.changed);
      for (const candidate of result.factors) {
        for (const comparison of candidate.comparisons) {
          if (comparison.affectedId === example.affectedId && comparison.baselineId === example.baselineId) {
            comparison.responses.forEach(field => fields.add(field));
          }
        }
      }
      ['ball_speed', 'launch', 'spin', 'apex', 'carry'].forEach(field => {
        if (example.readings.some(item => item.field === field && item.affected !== item.baseline)) fields.add(field);
      });
      const values = linkedReadings(example, hand, item => fields.has(item.field));
      observed.push(join([pair('Measured differences.', '量測差異。'), values]));
      const remaining = new Map(), shown = new Set(fields);
      for (const candidate of result.factors) for (const comparison of candidate.observed) {
        for (const item of comparison.readings) if (!shown.has(item.field)) {
          const key = JSON.stringify([comparison.baselineId, comparison.affectedId]);
          if (!remaining.has(key)) remaining.set(key, { ...comparison, readings: [] });
          remaining.get(key).readings.push(item);
          shown.add(item.field);
        }
      }
      for (const comparison of remaining.values()) observed.push(linkedReadings(comparison, hand));
      const route = landingRouteCopy(example.flight, hand);
      if (route) observed.push(route);
    } else if (result) {
      observed.push(pair('Measured differences. No reliable paired delivery differences were available.',
        '量測差異。沒有可靠的成對擊球差異可供比較。'));
    }
    const usesTargetGuidance = ['TARGET_GUIDED', 'MIXED'].includes(result?.method);
    const facts = usesTargetGuidance ? result.target : null;
    if (facts) {
      const measured = join(facts.measurements.map(({ field, value }) => {
        const shown = evidenceReading(value, field, hand), label = impactLabels[field];
        return pair(label.en + ' ' + shown.en, label.zh + ' ' + shown.zh);
      }), ', ', '、');
      observed.push(pair('Target-guided measurements, shot ' + facts.exampleShot + ' · ' + measured.en + '.',
        '目標引導量測，第 ' + facts.exampleShot + ' 球 · ' + measured.zh + '。'));
      if (facts.ballSpeed) {
        const speed = formatRange(facts.ballSpeed, 'ball_speed', hand);
        notes.push(pair('Measured ball speed among these misses was ' + speed.en + '.',
          '這些未達標球的實測球速為 ' + speed.zh + '。'));
      }
      if (facts.source === 'CLUB_SPEED_APEX_BAND' && facts.clubSpeed) {
        const clubSpeed = formatRange(facts.clubSpeed, 'club_speed', hand);
        notes.push(pair('The existing apex band uses club speed (' + clubSpeed.en + '). Ball speed is measurement context.',
          '既有彈道最高點區間以桿頭速度（' + clubSpeed.zh + '）查表。球速是量測背景。'));
      }
    }
    const incompatible = result?.incompatibleLaunch[0];
    if (incompatible) {
      const angles = join(['face', 'path', 'launch'].map((name, i) => {
        const key = ['face_angle', 'path', 'launch_dir'][i], label = impactLabels[key];
        const reading = evidenceReading(incompatible[name], key, hand);
        return pair(label.en + ' ' + reading.en, label.zh + ' ' + reading.zh);
      }), ', ', '、');
      observed.push(pair('Incompatible directional readings, shot ' + incompatible.shot + ' · ' + angles.en + '.',
        '方向讀值不相符，第 ' + incompatible.shot + ' 球 · ' + angles.zh + '。'));
    }
    const guidedStart = result?.recommendations.find(idea => idea.direction === 'TOWARD_START_GOAL');
    if (guidedStart) {
      const face = evidenceReading(guidedStart.face, 'face_angle', hand);
      const path = evidenceReading(guidedStart.path, 'path', hand);
      const launch = evidenceReading(guidedStart.launch, 'launch_dir', hand);
      observed.push(pair('Target-guided example, shot ' + guidedStart.exampleShot + ' · Local face angle ' + face.en
        + ', club path ' + path.en + ', start direction ' + launch.en + '.',
      '目標引導範例，第 ' + guidedStart.exampleShot + ' 球 · 觸球位置桿面角 ' + face.zh
        + '、桿頭路徑 ' + path.zh + '、起飛方向 ' + launch.zh + '。'));
    }
    const relationships = impactRelationships(result, item, hand);
    const speedPair = result?.factors.find(item => item.factor === 'club_speed')?.comparisons[0];
    if (speedPair) {
      const estimate = measurement(speedPair.speedEffect.projected, 'ball_speed');
      const measured = measurement(speedPair.readings.find(item => item.field === 'ball_speed').affected, 'ball_speed');
      notes.push(pair('Shot ' + speedPair.affectedShot + ' projects to ' + estimate.en + ' at the comparison transfer ratio. Its measured ball speed was ' + measured.en + '.',
        '以對照球的球速轉換比例估算，第 ' + speedPair.affectedShot + ' 球的球速為 ' + estimate.zh + '，實測為 ' + measured.zh + '。'));
    }
    if (usesTargetGuidance) {
      notes.push(pair('On-goal shots in this session: ' + result.coverage.successful + '.',
        '本次達標球數：' + result.coverage.successful + ' 球。'));
      for (const { factor, coverage, method } of result.factors.filter(item => item.comparisons.length)) {
        const name = impactLabels[factor];
        const label = referenceLabels[method === 'RELATIVE' ? 'COMPARISON_SUPPORTED' : coverage.betterMisses ? 'TARGET_GUIDED' : 'PRELIMINARY'];
        notes.push(pair(name.en + ' · ' + label.en + ' ' + coverage.affected + ' affected shots and ' + coverage.baseline
          + ' baseline shots (' + coverage.betterMisses + ' closer shots that still missed the goal).',
        name.zh + ' · ' + label.zh + ' ' + coverage.affected + ' 球受影響、' + coverage.baseline
          + ' 球作為基準（其中 ' + coverage.betterMisses + ' 球較接近目標但仍未達標）。'));
      }
    } else if (result) {
      notes.push(pair('Comparison groups: ' + result.coverage.affected + ' affected shots and ' + result.coverage.baseline + ' baseline shots.',
        '對照覆蓋範圍：' + result.coverage.affected + ' 球受影響，' + result.coverage.baseline + ' 球作為基準。'));
    }
    if (primary) {
      const n = primary.isolated.length;
      notes.push(pair(n + ' independent comparisons support the primary factor.',
        '有 ' + n + ' 組獨立對照支持這項主要影響因素。'));
      if (primary.factor === 'contact') {
        const speed = primary.isolated[0].controls.find(item => item.field === 'club_speed');
        const baseline = evidenceReading(speed.baseline, speed.field, hand), affected = evidenceReading(speed.affected, speed.field, hand);
        notes.push(pair('Club speed in the comparison was ' + baseline.en + ' → ' + affected.en + '.',
          '這組對照的桿頭速度為 ' + baseline.zh + ' → ' + affected.zh + '。'));
      }
    } else if (uncertaintyCopy[result?.uncertainty]) {
      notes.push(uncertaintyCopy[result.uncertainty]);
    }
    for (const item of result?.geometry ?? []) {
      const label = impactLabels[item.field];
      const level = item.level === 'A' ? pair('Level A · repeated observation', 'A 級 · 重複觀察')
        : pair('Level B · preliminary single-shot clue', 'B 級 · 單球初步線索');
      notes.push(join([pair(label.en + ' (' + level.en + ').', label.zh + '（' + level.zh + '）。'),
        linkedReadings(item.comparisons[0], hand, reading => reading.field === item.field || reading.field === 'aoa' || reading.field === 'path')]));
    }
    if (result?.withheldRadius.some(item => item.reason === 'OUTSIDE_REFERENCE')) notes.push(pair('A swing-radius reading outside the club reference lacked comparable support.',
      '有一筆揮桿半徑超出該球桿參考範圍，且缺少可比較的量測支持。'));
    if (result?.withheldRadius.some(item => item.reason === 'UNRELIABLE_READING')) notes.push(pair('An unreliable swing-radius reading was withheld from the geometry explanation.',
      '有一筆揮桿半徑讀值不可靠，因此未用於揮桿幾何解讀。'));
    return { impact: pair('Primary Impact Factor: ' + factor.en, '主要影響因素：' + factor.zh),
      impactDetails: observed, impactRelationships: relationships.list, impactNotes: [...relationships.notes, ...notes] };
  }

  function buildReport(decision, hand, impactEvidence = {}, reportContext) {
    const selected = new Set(decision.priorities.flatMap(item => [item.id, ...item.supporting]));
    const groups = new Map(decision.clubs.map(group => [group.club, group]));
    const cards = decision.priorities.map(item => {
      const evidenceResult = impactEvidence[item.id];
      const context = reportContext && { ...reportContext, hand, rows: reportContext.rows.get(item.club) ?? [] };
      return {
        id: item.id, club: item.club, title: title(item, hand), evidence: evidence(item, hand),
        supporting: decision.observations.filter(other => item.supporting.includes(other.id)).map(other => evidence(other, hand)),
        player: playerFocus(evidenceResult, item, hand, groups.get(item.club), context),
        ...impactCopy(evidenceResult, item, hand),
      };
    });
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
