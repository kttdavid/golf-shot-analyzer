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

  const strengthMetrics = ['carry', 'apex', 'launch_dir', 'ball_speed', 'club_speed', 'offline'];

  function describeStrengths(assessment, metGoals, hand) {
    const { landingAccuracy: landing, consistency } = assessment;
    const strengths = [...metGoals];
    if (landing.onTarget > 0) {
      strengths.push(pair(landing.onTarget + ' of ' + landing.eligible + ' shots with landing data finished in the target zone.',
        '有落點資料的 ' + landing.eligible + ' 球中，' + landing.onTarget + ' 球落在目標區。'));
    }

    for (const key of strengthMetrics) {
      const result = consistency[key];
      if (result.status !== 'PASS') continue;
      const label = labels[key];
      const tolerance = measurement(result.tolerance, key);
      if (result.method === 'TOTAL_RANGE') {
        const range = measurement(result.observedRange, key);
        strengths.push(pair(label.en + ' was steady: the range across ' + result.count + ' shots was ' + range.en + ', within the ' + tolerance.en + ' limit.',
          label.zh + '表現穩定：' + result.count + ' 球的範圍為 ' + range.zh + '，在 ' + tolerance.zh + ' 的上限內。'));
      } else {
        strengths.push(pair(label.en + ' was steady: all ' + result.count + ' readings stayed within ±' + tolerance.en + ' of your average.',
          label.zh + '表現穩定：' + result.count + ' 筆讀值均落在平均值 ±' + tolerance.zh + ' 以內。'));
      }
    }
    if (strengths.length) return strengths.slice(0, 2);

    const closest = landing.misses.reduce((best, shot) => !best
      || Math.abs(shot.offline) < Math.abs(best.offline)
      || (Math.abs(shot.offline) === Math.abs(best.offline) && shot.shot_no < best.shot_no)
      ? shot : best, null);
    if (closest) {
      const offset = measurement(Math.abs(closest.offline), 'offline');
      const side = sides(physical(closest.offline, hand));
      return [pair('Shot ' + closest.shot_no + ' finished closest to the target line, ' + offset.en + ' ' + side.en
        + ' and still outside the target zone. Use that shot as a starting point.',
      '第 ' + closest.shot_no + ' 球最接近目標線，偏' + side.zh + ' ' + offset.zh
        + '，仍在目標區外。可以用這球作為比較起點。')];
    }

    const baselineKey = strengthMetrics.find(key => Number.isFinite(consistency[key].mean))
      ?? Object.keys(consistency).find(key => Number.isFinite(consistency[key].mean));
    if (baselineKey) {
      const result = consistency[baselineKey];
      const value = measurement(result.mean, baselineKey);
      const label = labels[baselineKey];
      return [pair('You established a baseline: ' + label.en.toLowerCase() + ' averaged ' + value.en + ' across '
        + result.count + (result.count === 1 ? ' reading.' : ' readings.') + ' Compare it with your next session.',
      '你已建立比較基準：' + result.count + ' 筆' + label.zh + '的平均值為 ' + value.zh + '，下次練習可以對照。')];
    }
    return [pair('You have a starting session to compare with. Record carry and landing position next time to see what you can repeat.',
      '這次已留下練習紀錄可供比較。下次記錄飛行距離和落點，就能看出哪些表現可以重現。')];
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

  const practiceOutcomes = {
    carry: pair('carry distance', '飛行距離'), height: pair('apex height', '彈道最高點'),
    landing: pair('landing position', '落點'), start: pair('start direction', '起飛方向'),
    curve: pair('curvature', '彎曲程度'), shape: pair('shot shape', '球形'),
    repeatability: pair('ball-flight repeatability', '球路重現性'),
  };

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

  function playerFocus(result, item, hand) {
    const outcome = practiceOutcomes[item.dimension];
    const outcomeField = { carry: 'carry', height: 'apex', landing: 'offline', start: 'launch_dir', curve: 'spin_axis' }[item.dimension];
    const goal = outcomeGoal(result?.target);
    const fallback = goal ?? pair('Next session, use the same club and target to compare ' + outcome.en + ' with this session.',
      '下次練習用同一支球桿和目標，比較' + outcome.zh + '是否改善。');
    const recommendations = (result?.recommendations ?? []).map(idea => {
      if (idea.direction === 'TOWARD_START_GOAL') {
        const face = evidenceReading(idea.face, 'face_angle', hand);
        const launch = evidenceReading(idea.launch, 'launch_dir', hand);
        const path = evidenceReading(idea.path, 'path', hand);
        return {
          direction: pair('Bring face direction closer to the intended start line', '讓桿面方向更接近預定起飛線'),
          reason: join([referenceLabels.TARGET_GUIDED, pair(
            'Shot ' + idea.exampleShot + ' recorded a local face angle of ' + face.en + ', club path ' + path.en
              + ', and start direction ' + launch.en + '. The face and start point toward the miss.',
            '第 ' + idea.exampleShot + ' 球的觸球位置桿面角為 ' + face.zh + '、桿路角為 ' + path.zh
              + '、起飛方向為 ' + launch.zh + '。桿面與起飛方向都朝失誤側。')]),
          objective: outcomeGoal(idea.goal) ?? fallback,
        };
      }
      const factor = idea.factor === 'contact' ? pair('strike location', '擊球位置') : impactLabels[idea.factor];
      const name = pair(factor.en.toLowerCase(), factor.zh);
      const direction = {
        INCREASE: pair('Increase ' + name.en, '提高' + name.zh),
        DECREASE: pair('Decrease ' + name.en, '降低' + name.zh),
        TOWARD_REFERENCE: idea.kind === 'TARGET_GUIDED'
          ? pair('Move ' + name.en + ' toward measured readings on shots closer to the goal', '參考較接近目標的球次，調整' + name.zh)
          : pair('Move ' + name.en + ' toward the on-goal reference', '讓' + name.zh + '接近達標球的參考值'),
        STABILIZE: pair('Improve ' + name.en + ' consistency', '提高' + name.zh + '的一致性'),
        MONITOR: pair('Track ' + name.en + ' on the next comparable shots', '接下來記錄可比較球次的' + name.zh),
      }[idea.direction];
      if (idea.consistency && idea.direction !== 'STABILIZE') {
        direction.en += ' and improve its consistency';
        direction.zh += '，並提高一致性';
      }
      const reference = join(idea.references.map(({ field, min, max }) => {
        const [a, b] = mirroredImpact.has(field) && hand === 'left' ? [max, min] : [min, max];
        const low = evidenceReading(a, field, hand), high = evidenceReading(b, field, hand);
        const label = impactLabels[field];
        return pair(label.en + ' ' + low.en + (a === b ? '' : ' to ' + high.en),
          label.zh + ' ' + low.zh + (a === b ? '' : ' 至 ' + high.zh));
      }), ', ', '、');
      const response = idea.example.readings.find(reading => reading.field === outcomeField)
        ?? idea.example.readings.find(reading => idea.responsiveFields.includes(reading.field));
      const changed = new Set(idea.references.map(item => item.field));
      const example = linkedReadings(idea.example, hand, reading => changed.has(reading.field) || reading === response);
      const coverage = result.factors.find(item => item.factor === idea.factor)?.coverage;
      const closer = idea.kind === 'TARGET_GUIDED' && coverage?.betterMisses
        ? pair('The comparison includes closer shots that still missed the goal.', '對照組包含較接近目標但仍未達標的球。') : null;
      const reason = join([referenceLabels[idea.kind], closer, example].filter(Boolean));
      const objective = idea.provisional
        ? pair('Next session, check whether the same relationship repeats for ' + outcome.en + '.',
          '下次練習再確認' + outcome.zh + '是否重現相同的量測關聯。')
        : (idea.kind === 'TARGET_GUIDED' ? goal : null) ?? pair('Next session, compare ' + outcome.en + ' alongside this observed reference (' + reference.en + ').',
          '下次練習對照' + outcome.zh + '及本次實測參考（' + reference.zh + '）。');
      return { direction, reason, objective };
    });
    const caveat = recommendations.length && result?.supported.length > 1 && !result.primary
      ? pair('Several factors moved together. Use these comparisons to narrow the focus next session.',
        '多項因素同時變動，下次練習可用這些對照縮小改善範圍。') : null;
    const fallbackLabel = result && !recommendations.length
      ? pair('Ball-flight objective.', '球路改善目標。') : null;
    return { recommendations, fallback, fallbackLabel, caveat };
  }

  const uncertaintyCopy = {
    INCOMPATIBLE_LAUNCH: pair('Measured start direction is incompatible with the local-face and path envelope. Check the readings before attributing the miss.',
      '實測起飛方向與觸球位置桿面角及桿路角可支持的範圍不相符。歸因前請核對讀值。'),
    TARGET_GUIDED_ONLY: pair('There were too few comparable on-goal shots to establish a primary impact factor.',
      '可比較的達標球不足，無法確定主要影響因素。'),
    NO_BASELINE: pair('A comparable affected-versus-baseline group was unavailable.', '缺少可比較的受影響球與基準球組。'),
    COMPETING_FACTORS: pair('Several factors changed together. These comparisons cannot isolate their contributions.',
      '多項因素同時改變，這些對照無法分辨各自的影響。'),
    CONFLICTING_EVIDENCE: pair('Some comparable shots showed a conflicting response.', '部分可比較的球出現相互矛盾的反應。'),
    UNEXPLAINED_SPEED_RESPONSE: pair('The club-speed change explains part of the ball-speed change under the comparison transfer ratio. The remaining change could not be isolated.',
      '以對照球的球速轉換比例估算，桿頭速度變化只能解釋部分球速差異。其餘差異的因素仍無法分辨。'),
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

  function impactCopy(result, hand) {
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
    if (result?.supported.length) {
      const grouped = new Map();
      for (const candidate of result.factors.filter(item => item.comparisons.length)) {
        const channels = [...new Set(candidate.comparisons.flatMap(item => item.responses))].sort();
        const key = channels.join(',');
        if (!grouped.has(key)) grouped.set(key, []);
        grouped.get(key).push(impactLabels[candidate.factor]);
      }
      const groups = join([...grouped].map(([key, names]) => {
        const factors = join(names, ', ', '、');
        const response = join(key.split(',').map(channel => impactLabels[channel]), ', ', '、');
        return pair(factors.en + ' (' + response.en + ')', factors.zh + '（' + response.zh + '）');
      }), ' · ', ' · ');
      observed.push(pair('Supported associations: ' + groups.en + '.', '有量測支持的關聯：' + groups.zh + '。'));
    } else if (result) {
      observed.push(pair('No impact association was established.', '目前無法建立擊球因素與球路的關聯。'));
    }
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
    } else if (result?.uncertainty) {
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
      impactDetails: observed, impactNotes: notes };
  }

  function buildReport(decision, hand, impactEvidence = {}) {
    const selected = new Set(decision.priorities.flatMap(item => [item.id, ...item.supporting]));
    const cards = decision.priorities.map(item => ({
      id: item.id, club: item.club, title: title(item, hand), evidence: evidence(item, hand),
      supporting: decision.observations.filter(other => item.supporting.includes(other.id)).map(other => evidence(other, hand)),
      player: playerFocus(impactEvidence[item.id], item, hand),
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
      const metGoals = requested.filter(goal => goal.status === 'match').map(goalCopy);
      const strengths = describeStrengths(group.assessments, metGoals, hand);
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
      return { club: group.club, landing, strengths, flight: flightCopy[ballFlightConsistency.status], goals, shapesLine,
        shapeGoal: goalMatch.target ? goalCopy(goalMatch) : null,
        heightGoal: heightGoal.target ? goalCopy(heightGoal) : null,
        failed, summary: join([landing, failLine, lead ? pair(lead.en + (lead.en.endsWith('.') ? '' : '.'), lead.zh + (lead.zh.endsWith('。') ? '' : '。')) : null]
          .filter(Boolean)),
        checks: Object.entries(consistency).map(([dimension, result]) => consistencyLine(dimension, result)),
        extra: [...patterns, ...remarks, ...(caveat ? [caveat] : [])], isolated: isolated.map(item => evidence(item, hand)) };
    });
    return { cards, clubs };
  }
  window.Phase3AReport = Object.freeze({ buildReport });
})();
