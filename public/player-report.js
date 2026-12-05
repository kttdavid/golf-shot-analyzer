/* Player-facing ball flight, measurements and practice focus. */
(() => {
  const pair = (en, zh) => ({ en, zh });
  const format = value => String(Number(value.toFixed(2)));
  const insufficient = pair('Not enough readings', '讀值不足');
  const categoryTitles = [pair('Ball flight', '球路'), pair('Impact factors', '擊球因素'), pair('Swing geometry', '揮桿幾何')];
  const coverageFields = {
    carry: ['Carry distance','飛行距離'], offline: ['Landing position','落點'], apex: ['Peak height','最高點'],
    launch: ['Launch angle','起飛仰角'], launch_dir: ['Start direction','起飛方向'], spin: ['Spin rate','轉速'],
    spin_axis: ['Spin axis','旋轉軸'], ball_speed: ['Ball speed','球速'], landing_angle: ['Landing angle','落地角'], curve: ['Curve','彎曲量'],
    impact_offset: ['Horizontal strike spot','水平擊球點'], impact_height: ['Vertical strike spot','垂直擊球點'],
    club_speed: ['Club speed','桿頭速度'], smash: ['Smash factor','擊球效率'], face_angle: ['Face angle','桿面角度'], path: ['Club path','桿頭路徑'],
    f2p: ['Face to path','桿面與路徑差'], aoa: ['Attack angle','入射角'], dyn_loft: ['Dynamic loft','動態仰角'], sl: ['Spin loft','旋轉仰角'],
    swing_dir: ['Swing direction','揮桿方向'], swing_plane: ['Swing plane','揮桿平面'],
    swing_radius: ['Swing radius','揮桿半徑'], low_point: ['Low point distance','最低點距離'],
  };

  function render(model, ui) {
    const { get, copy, esc, decorate } = ui;
    const text = value => value ? copy(value.en, value.zh) : '';
    const attr = value => esc(value).replace(/"/g,'&quot;');
    const para = (value, cls = '') => value ? '<p class="' + cls + '">' + text(value) + '</p>' : '';
    const list = items => items.length ? '<ul>' + items.filter(Boolean).map(value => '<li>' + text(value) + '</li>').join('') + '</ul>' : '';
    const h = (tag, value, cls = '') => '<' + tag + ' class="' + cls + '">' + text(value) + '</' + tag + '>';
    const clubHeading = club => model.clubs.length > 1 && club ? '<h4 class="report-club">' + esc(club) + '</h4>' : '';
    const values = (current, goal) => '<dl class="report-values">'
      + '<div><dt>' + text(pair('Current performance', '目前表現')) + '</dt><dd>' + text(current) + '</dd></div>'
      + (goal ? '<div><dt>' + text(pair('Your goal', '你的目標'))
        + '</dt><dd>' + text(goal) + '</dd></div>' : '') + '</dl>';
    const copyStrengths = group => group.strengthHighlights.map(item =>
      '<li><span class="strength-check" aria-hidden="true">✓</span><div>' + h('h3',item.title) + para(item.evidence) + '</div></li>').join('');
    const note = item => '<div class="outcome-note">' + para(item.kind === 'unusual'
      ? pair('Unusual miss', '異常失誤') : pair('Keep an eye on', '持續觀察'),'report-kicker') + para(item.copy) + '</div>';
    const insight = (title, headline, detail) => '<div class="chart-insight">' + h('h4',title)
      + para(headline,'chart-value') + para(detail,'mut') + '</div>';

    get('strong').innerHTML = model.clubs.map(group => clubHeading(group.club)
      + (group.strengthHighlights.length ? '<ul class="report-strengths">' + copyStrengths(group) + '</ul>'
        : para(pair('There are too few comparable readings to highlight a strength with confidence.',
          '可比較的讀值不足，目前無法確定值得肯定的表現。'),'mut'))).join('');
    get('landing-assessment').innerHTML = model.clubs.map(group => {
      const { accuracy, direction, directionNote, curve, notes } = group.charts.landing;
      const counted = accuracy.eligible > 0;
      const landingValue = counted ? pair(accuracy.onTarget + ' / ' + accuracy.eligible + ' · ' + Math.round(100 * accuracy.rate) + '%',
        accuracy.onTarget + ' / ' + accuracy.eligible + ' · ' + Math.round(100 * accuracy.rate) + '%') : insufficient;
      const grade = accuracy.status !== 'assessed' ? pair('More paired carry and landing readings are needed for an assessment.',
        '需要更多成對的飛行距離與落點讀值才能完成評估。') : accuracy.verdict === 'pass'
        ? pair('Meets the landing accuracy standard for this assessment.', '符合本次落點準確度標準。')
        : pair('Fewer shots landed within the target corridor than the assessment requires.', '落在目標範圍內的球數低於本次評估標準。');
      const curveTitle = curve.confirmed ? pair('Measured curve differs between groups', '各組實測彎曲量有差異')
        : curve.classified ? pair(curve.classified + ' shots with classified shapes', curve.classified + ' 球可判定球形')
          : pair('Shape coverage is incomplete', '球形資料不完整');
      const shapeExplanation = curve.distribution ? pair(curve.distribution.en + '. Push/Pull describe start direction.',
        curve.distribution.zh + '。推球與拉球描述起飛方向。') : null;
      return clubHeading(group.club) + '<div class="chart-insights">'
        + insight(pair('Landing accuracy','落點準確度'), landingValue, grade)
        + insight(pair('Landing direction','落點方向'), direction, counted ? directionNote : null)
        + insight(pair('Curve','彎曲'), curveTitle, shapeExplanation) + '</div>'
        + para(curve.copy,'chart-method') + para(group.shapeGoal,'chart-method') + notes.map(note).join('');
    }).join('');
    get('height-assessment').innerHTML = model.clubs.map(group => {
      const { label, result, notes, goal } = group.charts.height;
      const units = value => pair(format(value) + ' ft', format(value) + ' 呎');
      const peak = result.count ? pair('Peak ' + units(result.min).en + '–' + units(result.max).en + ' · Average ' + units(result.mean).en,
        '最高點 ' + units(result.min).zh + '–' + units(result.max).zh + ' · 平均 ' + units(result.mean).zh) : null;
      const status = result.status === 'PASS' ? pair('Steady height','彈道高度穩定')
        : result.status === 'FAIL' ? pair('Height is not steady','彈道高度不穩定') : insufficient;
      const spread = result.count ? pair('Total range ' + units(result.observedRange).en + ' · Goal within ' + units(result.tolerance).en,
        '全距 ' + units(result.observedRange).zh + ' · 目標在 ' + units(result.tolerance).zh + ' 內') : null;
      return clubHeading(group.club) + '<div class="chart-insights height-insights">'
        + (label ? insight(pair('Flight height','彈道高度'), label, peak) : peak ? insight(pair('Measured peaks','實測最高點'), peak, null) : '')
        + insight(pair('Height consistency','高度穩定度'), status, spread) + '</div>'
        + para(goal,'chart-method') + notes.map(note).join('');
    }).join('');
    get('cons').innerHTML = model.clubs.map(group => clubHeading(group.club) + list(group.checks)).join('');

    const coverageDetails = field => {
      const qualifiers = [
        field.derived && pair(field.derived + ' derived', field.derived + ' 筆推算'),
        field.suspect && pair(field.suspect + ' suspect', field.suspect + ' 筆可疑'),
        field.conventionUnverified && pair(field.conventionUnverified + ' with convention unverified', field.conventionUnverified + ' 筆量測慣例未確認'),
      ].filter(Boolean);
      return '<span>' + text(pair(field.available + '/' + field.total + ' available · ' + field.usable + ' usable',
        field.available + '/' + field.total + ' 筆可取得 · ' + field.usable + ' 筆可用'))
        + (qualifiers.length ? '<br>' + qualifiers.map(text).join(' · ') : '') + '</span>';
    };
    const coverage = group => group.coverage.map((fields, index) => '<div class="coverage-group">'
      + h('h4',categoryTitles[index])
      + '<ul>' + fields.map(field => '<li>' + text(pair(...coverageFields[field.field])) + coverageDetails(field) + '</li>')
        .join('') + '</ul></div>').join('');
    const limits = [
      ...model.audit.readingFlags.map(flag => pair('Shot ' + flag.shot + ' had a suspect club-speed reading. It remains in the official consistency check.',
        '第 ' + flag.shot + ' 球的桿頭速度讀值可疑，仍納入正式穩定度檢查。')),
    ];
    get('report-confidence').innerHTML = para(pair(model.shotCount + ' shots evaluated' + (model.duplicates ? ' · ' + model.duplicates + ' duplicate rows removed' : ''),
      '已評估 ' + model.shotCount + ' 球' + (model.duplicates ? ' · 已移除 ' + model.duplicates + ' 筆重複資料' : '')),'coverage-total')
      + para(pair('Available counts show which readings you have. Usable counts show which readings can enter analysis. Derived readings come from other measurements.',
        '可取得的筆數表示有哪些讀值，可用的筆數表示哪些讀值可進入分析。推算讀值來自其他量測。'))
      + para(pair('Coverage does not establish what caused the result. The official checks may still include readings held out of physics comparisons.',
        '量測涵蓋範圍無法說明結果的成因。部分不納入物理對照的讀值，仍可能保留在正式檢查中。'))
      + model.clubs.map(group => clubHeading(group.club) + '<div class="coverage-grid">' + coverage(group) + '</div>'
        + list([group.shapeGoal, group.heightGoal, ...group.extra].filter(Boolean))).join('')
      + (limits.length ? h('h4',pair('What remains uncertain','尚未確定的地方')) + list(limits) : '');

    get('sum').innerHTML = model.clubs.map(group => clubHeading(group.club)
      + para(group.strengthHighlights[0]?.evidence ?? group.landing)).join('');
    get('weak').innerHTML = model.focus.length ? model.focus.map(item =>
      '<article class="card outcome-priority" data-focus="' + attr(item.key) + '">'
      + clubHeading(item.club) + h('h3',item.title) + para(item.why)
      + values(item.current,item.goal) + '</article>').join('') : para(model.notReady,'report-state');
    get('bridge').innerHTML = model.clubs.map(group => clubHeading(group.club)
      + list([group.distance, group.shapeGoal, group.heightGoal, ...group.extra].filter(Boolean))).join('');
    get('recap').innerHTML = h('h2',pair('Compare your next session','比較下次練習'))
      + para(pair('Use the same club and target so you can compare these readings shot to shot.',
        '下次用相同球桿和目標，逐球比較這些讀值。'),'recap-close');
    decorate();
  }

  window.PlayerReport = Object.freeze({ render });
})();
