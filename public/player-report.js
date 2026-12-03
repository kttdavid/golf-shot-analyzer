/* Player-facing V2-C.2 report. Consumes the analysis projection and engine-approved tie options. */
(() => {
  const pair = (en, zh) => ({ en, zh });
  const format = value => String(Number(value.toFixed(2)));
  const insufficient = pair('Not enough readings', '讀值不足');
  const states = {
    NOT_ASSESSED: pair('This sample does not yet support an outcome assessment.', '這組資料目前不足以完成球路評估。'),
    INSUFFICIENT_EVIDENCE: pair('Some outcomes need more usable readings before a priority can be confirmed.', '部分球路需要更多可用讀值，才能確定改善重點。'),
    MONITORING: pair('Keep an eye on the misses shown below and compare them in another session.', '請留意下方的失誤球，並在下一次練習中比較。'),
    SATISFACTORY: pair('The assessed outcomes did not produce a material improvement priority.', '已評估的球路沒有達到優先改善的程度。'),
  };
  const rankingIssues = {
    TIE_AT_SELECTION_BOUNDARY: pair('Eligible objectives are equally supported for the remaining slots.', '其餘名額有同等證據支持的改善目標。'),
    UNRESOLVED_COMPARISON: pair('The available measurements do not support a ranking between the remaining outcomes.', '現有量測不足以排列其餘球路結果的優先順序。'),
    CONFLICTING_COMPARISONS: pair('The comparisons do not agree on which objective should come first.', '各項對照對於哪個目標應優先並不一致。'),
    UNRESOLVED_CONSOLIDATION: pair('The evidence does not establish which outcomes belong together.', '現有證據無法確定哪些結果應合併。'),
    PERFORMANCE_IMPACT_NOT_ESTABLISHED: pair('The measured effect on performance is still undetermined.', '目前無法確定量測結果對表現的影響。'),
  };
  const types = {
    PATTERN_PROBLEM: pair('Repeated pattern', '重複球路模式'),
    CONSISTENCY_PROBLEM: pair('Consistency problem', '穩定度問題'),
  };
  const factorLevels = {
    PRIMARY_FACTOR: pair('Primary', '主要'),
    CONTRIBUTING_FACTOR: pair('Contributing', '影響因素'),
    POSSIBLE_FACTOR: pair('Possible', '可能因素'),
  };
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

  function applyChoices(model, ids) {
    const available = new Map(model.tieOptions.map(item => [item.id, item]));
    const capacity = Math.max(0, Math.min(2 - model.priorities.length, model.remainingSelectionSlots));
    const selected = [...new Set(ids)];
    if (model.rankingIssue !== 'TIE_AT_SELECTION_BOUNDARY' || selected.length > capacity || !selected.every(id => available.has(id))) {
      return { priorities: model.priorities, userChoiceIds: [], availableSlots: capacity };
    }
    return { priorities: [...model.priorities, ...model.tieOptions.filter(item => selected.includes(item.id))
      .map(item => ({ ...item, source: 'user-choice' }))],
      userChoiceIds: selected, availableSlots: capacity - selected.length };
  }

  function render(model, ui) {
    const { get, copy, esc, decorate } = ui;
    const text = value => value ? copy(value.en, value.zh) : '';
    const attr = value => esc(value).replace(/"/g,'&quot;');
    const para = (value, cls = '') => value ? '<p class="' + cls + '">' + text(value) + '</p>' : '';
    const list = items => items.length ? '<ul>' + items.filter(Boolean).map(value => '<li>' + text(value) + '</li>').join('') + '</ul>' : '';
    const h = (tag, value, cls = '') => '<' + tag + ' class="' + cls + '">' + text(value) + '</' + tag + '>';
    const clubHeading = club => model.clubs.length > 1 && club ? '<h4 class="report-club">' + esc(club) + '</h4>' : '';
    const heading = priority => priority.source === 'user-choice' ? pair('Your choice', '你選擇的重點')
      : priority.rank ? pair('Priority ' + String(priority.rank).padStart(2, '0'), '優先重點 ' + String(priority.rank).padStart(2, '0'))
        : pair('Equal-standing priority', '同等優先重點');
    const whyOutcome = priority => priority.memberIds.some(id => id.endsWith(':landing'))
      ? pair('A tighter finish makes it easier to keep shots in your intended landing area.', '落點更集中，有助於把球留在預定區域。')
      : pair('A more predictable carry gives you a clearer distance to plan around.', '飛行距離更穩定，能讓你更有把握地選擇擊球距離。');
    const values = (current, goal, label = null) => '<dl class="report-values">'
      + (label ? '<div><dt>' + text(label) + '</dt><dd>' + text(current) + '</dd></div>'
        : '<div><dt>' + text(pair('Current performance', '目前表現')) + '</dt><dd>' + text(current) + '</dd></div>')
      + (goal ? '<div><dt>' + text(label?.reference ? pair('Club reference', '球桿參考') : pair('Your goal', '你的目標'))
        + '</dt><dd>' + text(goal) + '</dd></div>' : '') + '</dl>';
    const outcomeValues = outcome => values(outcome.values.current, outcome.values.goal)
      + para(outcome.values.note) + para(outcome.values.method);
    const issue = rankingIssues[model.rankingIssue] ?? (model.unresolved.some(item => item.status === 'UNRESOLVED_MATERIALITY')
      ? pair('A finding is present, and its performance impact has no approved quantitative assessment.',
        '已有觀察結果，但其表現影響目前沒有核准的量化評估方式。') : states[model.status] ?? model.selectionMessage);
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
    const unresolved = model.unresolved.map(item => {
      const name = item.name ?? pair('An outcome assessment','一項球路評估');
      const suffix = item.status === 'INSUFFICIENT_DATA' ? pair('needs more usable readings', '需要更多可用讀值')
        : pair('has unresolved materiality', '的表現影響程度尚未確定');
      return pair((item.club ? item.club + ' · ' : '') + name.en + ' — ' + suffix.en + '.',
        (item.club ? item.club + ' · ' : '') + name.zh + suffix.zh + '。');
    });
    const limits = [
      ...(rankingIssues[model.rankingIssue] ? [rankingIssues[model.rankingIssue]] : []),
      ...unresolved,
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

    function summary(group, priorities) {
      const strength = group.strengthHighlights[0];
      const focus = priorities.find(item => item.club === group.club);
      const parts = [];
      if (strength) parts.push(strength.evidence);
      if (focus) {
        parts.push(group.charts.landing.accuracy.eligible && group.charts.landing.accuracy.verdict === 'fail'
          ? group.landing : focus.summary);
        const action = focus.title.en.toLowerCase();
        parts.push(strength
          ? pair('Keep what worked here and use your next set to see if you can ' + action + '.',
            '保留這次做得好的部分，下次用一組球看看能否「' + focus.title.zh + '」。')
          : pair('Give yourself one clear goal next time and work to ' + action + '.',
            '下次練習先專注在一個明確的目標：「' + focus.title.zh + '」。'));
      } else if (model.status === 'SATISFACTORY' && strength) {
        parts.push(pair('Keep this session as a reference and see if you can repeat that result with the same club and target.',
          '留著這次的結果作為參考，下次用同一支球桿和目標，看看能否重現這項表現。'));
      } else if (model.status === 'MONITORING') {
        parts.push(pair('Track the misses shown below in your next session to see whether they repeat.',
          '下次練習時記錄下方所示的失誤，看看是否再次出現。'));
      } else {
        if (!strength && group.charts.landing.accuracy.status === 'assessed') parts.push(group.landing);
        if (issue) parts.push(issue);
        parts.push(model.rankingIssue === 'TIE_AT_SELECTION_BOUNDARY'
          ? pair('Choose one of the supported objectives below to give your next session a clear focus.',
            '從下方有證據支持的目標中選擇一項，讓下次練習有明確重點。')
          : pair('Keep the same club and target next time so you have a fair comparison.',
            '下次練習用同一支球桿和目標，讓兩次結果能公平比較。'));
      }
      return clubHeading(group.club) + '<p>' + parts.map(text).join(' ') + '</p>';
    }

    function project(selected) {
      const { priorities, userChoiceIds, availableSlots } = selected;
      get('p2').dataset.userPriorityChoices = JSON.stringify(userChoiceIds);
      get('report-transition').hidden = priorities.length === 0;
      get('sum').innerHTML = model.clubs.map(group => summary(group, priorities)).join('');
      get('weak').innerHTML = priorities.length ? priorities.map(priority => '<article class="card outcome-priority" data-priority-id="' + attr(priority.id) + '">'
        + para(heading(priority),'report-kicker') + clubHeading(priority.club) + h('h3',priority.title) + para(priority.summary)
        + para(whyOutcome(priority),'mut') + priority.outcomes.map(outcomeValues).join('')
        + '</article>').join('') + (model.status === 'UNRESOLVED' && !model.tieOptions.length && issue
          ? para(issue,'report-state') : '') : para(issue,'report-state');
      get('bridge').innerHTML = priorities.length ? priorities.map(technical).join('')
        : para(pair('Technical evidence is shown for selected improvement objectives.', '選定改善目標後，這裡會呈現相關技術證據。'),'report-state');
      get('recap').innerHTML = h('h2',pair('Your next-session focus','下次練習重點'))
        + (priorities.length ? priorities.map(recap).join('') : para(model.status === 'SATISFACTORY'
          ? model.clubs.flatMap(group => group.strengthHighlights)[0]?.evidence ?? issue : issue))
        + para(pair('Keep the next session comparable so you can see what holds up shot to shot.',
          '下次用相同條件練習，觀察哪些表現能一球接一球地重現。'),'recap-close');
      const container = get('tie-choices');
      container.hidden = !model.tieOptions.length;
      const remaining = get('tie-remaining');
      if (remaining) remaining.innerHTML = text(pair(availableSlots + ' slots remaining', '剩餘 ' + availableSlots + ' 個名額'));
      container.querySelectorAll('input').forEach(input => {
        input.checked = userChoiceIds.includes(input.value);
        input.disabled = !input.checked && availableSlots === 0;
      });
      decorate();
    }

    function references(factor, { full = false } = {}) {
      return factor.readings.map(reading => {
        const focusOnPosition = reading.average && reading.positionRelevant;
        const focusOnSpread = reading.consistency && reading.spreadRelevant;
        const useBoth = full || (!focusOnPosition && !focusOnSpread);
        const showMean = reading.average && (useBoth || focusOnPosition || !reading.consistency);
        const showConsistency = reading.consistency && (useBoth || focusOnSpread || !reading.average);
        return '<div class="technical-reading">' + h('h5',reading.label)
          + (showMean ? values(reading.average, reading.reference, { ...pair('Your average','你的平均值'), reference: true })
            + para(reading.averageAssessment) : '')
          + (showConsistency ? values(pair('±' + reading.consistency.en,'±' + reading.consistency.zh),
            pair('Within ±' + reading.goal.en,'在 ±' + reading.goal.zh + ' 內'),pair('Your consistency','你的穩定度')) : '')
          + '</div>';
      }).join('');
    }

    function factorCard(factor, recommendation) {
      const evidence = [...new Map([...factor.examples, ...factor.physicsReadings].map(item => [item.en, item])).values()];
      return '<div class="technical-factor">' + h('h4',factor.name) + para(factorLevels[factor.label],'factor-level')
        + references(factor)
        + h('h5',pair('Why it matters','為何重要')) + para(factor.why)
        + para(recommendation?.direction,'factor-direction') + para(recommendation?.reason ?? evidence[0],'mut')
        + para(recommendation?.objective,'mut')
        + (evidence.length > 1 ? '<details class="report-evidence"><summary>' + text(pair('Additional shot comparisons','其他球次對照')) + '</summary>'
          + list(evidence) + '</details>' : '') + '</div>';
    }

    function geometry(item) {
      const solutions = item.conditional.flatMap(record => {
        const shot = record.shotId.split('|')[0];
        const localized = (value, unit) => {
          const [en,zh] = { deg:['°','°'], in:[' in',' 吋'], cm:[' cm',' 公分'], mm:[' mm',' 毫米'] }[unit] ?? [' '+unit,' '+unit];
          return pair('Shot ' + shot + ' · ' + value + en, '第 ' + shot + ' 球 · ' + value + zh);
        };
        return [
          ...(record.alternatives ?? []).filter(solution => Number.isFinite(solution.value))
            .map(solution => localized(format(solution.value), solution.unit)),
          ...(record.intervals ?? []).map(({interval,unit}) => localized(
            interval[0] === interval[1] ? format(interval[0]) : interval.map(format).join('–'), unit)),
        ];
      });
      return '<div class="technical-factor">' + h('h4',item.name)
        + (item.readings.length ? para(pair('Recorded session values','本次記錄的讀值'),'factor-level')
          + references(item,{ full: true }) : '') + para(item.explanation)
        + item.measured.map(observation =>
        para(observation.level === 'A' ? pair('Level A · Repeated measured comparisons','A 級 · 重複的實測對照')
          : pair('Level B · Preliminary measured clue','B 級 · 初步實測線索'),'factor-level') + list(observation.comparisons)).join('')
        + (item.conditional.length ? '<details class="report-evidence"><summary>'
          + text(pair('Conditional model evidence','條件式模型證據')) + '</summary>'
          + para(pair('The model estimates plausible values from the available inputs. These values are unmeasured and remain hypotheses.',
            '模型以現有輸入估算可能的數值。這些數值未經實測，仍屬假設。'))
          + (solutions.length ? list(solutions) : para(pair('Club reference ranges constrain the solution. Several values may still fit.',
            '球桿參考範圍限制了可能解，仍可能有多個符合條件的數值。'))) + '</details>' : '') + '</div>';
    }

    const coachingFactors = priority => priority.chosen.length ? priority.chosen : priority.investigations;
    const coachingByFactor = priority => new Map((priority.card.player.recommendations ?? []).map(item => [{
      contact: 'centeredness', face_angle: 'faceAngle', path: 'clubPath', aoa: 'attackAngle',
      dyn_loft: 'dynamicLoft', club_speed: 'clubSpeed',
    }[item.factor], item]));

    function technical(priority) {
      const coaching = coachingByFactor(priority);
      const factors = coachingFactors(priority);
      const alternatives = [...new Map([...priority.otherFactors, ...priority.investigations.filter(item => priority.chosen.length)]
        .map(item => [item.id,item])).values()];
      const formal = (priority.technicalTypes).filter(type => types[type]).map(type => types[type]);
      return '<article class="card technical-card" data-priority-id="' + attr(priority.id) + '">' + para(heading(priority),'report-kicker')
        + clubHeading(priority.club) + h('h3',priority.title) + (formal.length ? para(pair(formal.map(item => item.en).join(' · '),
          formal.map(item => item.zh).join(' · ')),'mut') : '') + list(priority.card.supporting)
        + h('h4',pair('At impact','觸球時'),'technical-label') + para(priority.card.impact,'technical-primary')
        + para(priority.factorUncertainty)
        + factors.map(factor => factorCard(factor,coaching.get(factor.id))).join('')
        + (alternatives.length ? '<details class="report-evidence"><summary>' + text(pair('Other factors and alternatives','其他因素與可能解釋')) + '</summary>'
          + alternatives.map(factor => factorCard(factor)).join('') + '</details>' : '')
        + (priority.relatedGeometry.length ? h('h4',pair('Related swing geometry','相關揮桿幾何'),'technical-label')
          + priority.relatedGeometry.map(geometry).join('') : '') + '</article>';
    }

    function recap(priority) {
      const factors = coachingFactors(priority);
      const coaching = coachingByFactor(priority);
      const label = priority.chosen.length ? pair('Focus on','專注改善') : pair('Investigate','進一步檢查');
      return '<article class="recap-item" data-priority-id="' + attr(priority.id) + '">' + para(heading(priority),'report-kicker')
        + clubHeading(priority.club) + h('h3',priority.title)
        + (factors.length ? para(label,'recap-label') + factors.map(factor => '<div class="recap-factor">'
          + h('h4',factor.name) + para(coaching.get(factor.id)?.direction ?? factor.why)
          + para(coaching.get(factor.id)?.objective) + references(factor) + '</div>').join('')
          : (priority.moreInvestigations ? para(label,'recap-label') + para(pair('Compare the possible factors listed under the technical evidence.',
            '對照技術證據中列出的可能因素。')) : '') + para(priority.card.player.fallback))
        + para(priority.factorUncertainty) + priority.outcomes.map(outcomeValues).join('') + '</article>';
    }

    const tieChoices = get('tie-choices');
    tieChoices.innerHTML = model.tieOptions.length ? '<fieldset><legend>' + text(pair('Choose your focus from equally supported options',
      '從同等證據支持的項目中選擇重點')) + '</legend>' + para(rankingIssues.TIE_AT_SELECTION_BOUNDARY)
      + '<p id="tie-remaining" aria-live="polite"></p>' + model.tieOptions.map(item =>
        '<label><input type="checkbox" value="' + attr(item.id) + '"> ' + text(item.title)
        + (item.club ? ' <span class="mut">· ' + esc(item.club) + '</span>' : '') + '</label>').join('') + '</fieldset>' : '';
    tieChoices.onchange = () => project(applyChoices(model,
      [...tieChoices.querySelectorAll('input:checked')].map(input => input.value)));
    project(applyChoices(model, []));
  }

  window.PlayerReport = Object.freeze({ render, applyChoices });
})();
