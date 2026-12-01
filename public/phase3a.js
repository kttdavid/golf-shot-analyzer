/* Phase 3A outcome evaluation. All directions entering this module are handedness-normalized. */
(() => {
  const V1 = Object.freeze({
    version: 1, baselineFraction: .7, minimumPaired: 7, pairedFraction: .7,
    minimumGroup: 2, groupFraction: .2, launchSeparation: 2, spinSeparation: 6,
    bendFraction: .05,
    carry: Object.freeze([[5, .05], [12, .10]].map(Object.freeze)),
    landing: Object.freeze([[1, .01], [5, .05]].map(Object.freeze)),
    start: Object.freeze([1, 3]), curve: Object.freeze([3, 8]),
    height: Object.freeze([[6, .10], [12, .20]].map(Object.freeze)),
  });
  const compareText = (a, b) => a === b ? 0 : a < b ? -1 : 1;
  const ids = rows => rows.map(row => row.id);
  const numeric = values => values.filter(Number.isFinite).sort((a, b) => a - b);
  const median = values => {
    const list = numeric(values), middle = Math.floor(list.length / 2);
    return !list.length ? null : list.length % 2 ? list[middle] : (list[middle - 1] + list[middle]) / 2;
  };
  // Use canonical decimal readings for inclusive V1 limits. Keep the separate
  // Phase 1 accuracy comparison and Phase 2 consistency evaluator as supplied.
  function decimalParts(value) {
    const [mantissa, exponent = '0'] = String(value).split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    return [BigInt(whole + fraction), fraction.length - Number(exponent)];
  }
  function nonnegativeDecimalSum(terms) {
    const products = terms.map(factors => factors.reduce(([product, places], factor) => {
      const [integer, scale] = decimalParts(factor);
      return [product * integer, places + scale];
    }, [1n, 0]));
    const places = Math.max(...products.map(([, scale]) => scale));
    return products.reduce((sum, [integer, scale]) => sum + integer * 10n ** BigInt(places - scale), 0n) >= 0n;
  }
  const atLeast = (value, limit, scale = 0) =>
    value >= limit || limit - value <= 4 * Number.EPSILON * Math.max(1, Math.abs(scale), Math.abs(limit));
  const reached = (count, total, fraction) => nonnegativeDecimalSum([[count], [-total, fraction]]);
  const dominant = (count, total) => count * 10 > total * 7;
  const sufficient = (count, total, minimum) => count >= minimum && count * 2 >= total;
  function grade(value, edge, limits, reference = 0) {
    const meets = ([floor, fraction = 0]) => nonnegativeDecimalSum([[value], [-edge], [-floor]])
      && nonnegativeDecimalSum([[value], [-edge], [-fraction, reference]]);
    return meets(limits[1]) ? 'SEVERE' : meets(limits[0]) ? 'MEANINGFUL' : null;
  }
  const angularBands = key => V1[key].map(floor => [floor]);
  const trusted = (row, field) => Number.isFinite(row[field]) && !row.untrusted?.includes(field);
  const trustedPositive = (row, field) => trusted(row, field) && row[field] > 0;

  function lateralEvidence(row) {
    if (trusted(row, 'curve') && row.curveSource === 'tracked' && !row.curveConflict) {
      return { value: row.curve, method: 'DIRECT_CURVE' };
    }
    if (trustedPositive(row, 'carry') && trusted(row, 'offline') && trusted(row, 'launch_dir')
      && Math.abs(row.launch_dir) < 90 && row.offlineSource !== 'modeled') {
      return { value: row.offline - row.carry * Math.tan(row.launch_dir * Math.PI / 180), method: 'BEND_PROXY' };
    }
    return null;
  }

  function repeatability(rows) {
    const eligible = rows.filter(row => trusted(row, 'launch_dir') && trusted(row, 'spin_axis')
      && row.pattern.startSide != null && row.pattern.curveSide != null);
    const base = { eligible: eligible.length, total: rows.length, status: 'INSUFFICIENT_DATA', evidence: null };
    if (eligible.length < V1.minimumPaired || !reached(eligible.length, rows.length, V1.pairedFraction)) return base;
    const groupSize = Math.max(V1.minimumGroup, Math.ceil(V1.groupFraction * eligible.length));
    const bins = new Map();
    for (const row of eligible) {
      const key = row.pattern.startSide + ':' + row.pattern.curveSide;
      if (!bins.has(key)) bins.set(key, []);
      bins.get(key).push(row);
    }
    const groups = [...bins].sort(([a], [b]) => compareText(a, b))
      .map(([, group]) => group).filter(group => group.length >= groupSize);
    const pairs = groups.flatMap((group, i) => groups.slice(i + 1).map(other => [group, other]));
    // Angular tails within the same bin can expose magnitude differences without a sign change.
    for (const group of groups) {
      if (group.length < 2 * groupSize) continue;
      for (const key of ['launch_dir', 'spin_axis']) {
        const sorted = [...group].sort((a, b) => a[key] - b[key] || compareText(a.id, b.id));
        // Tied boundary values do not create a new group by shot ID.
        const low = sorted.filter(row => row[key] <= sorted[groupSize - 1][key]);
        const high = sorted.filter(row => row[key] >= sorted[sorted.length - groupSize][key]);
        if (low.at(-1)[key] < high[0][key]) pairs.push([low, high]);
      }
    }
    let angular = null, corroborated = null;
    for (const pair of pairs) {
      const centres = pair.map(group => ({
        launch: median(group.map(row => row.launch_dir)), spin: median(group.map(row => row.spin_axis)),
      }));
      const launchGap = Math.abs(centres[0].launch - centres[1].launch);
      const spinGap = Math.abs(centres[0].spin - centres[1].spin);
      if (!nonnegativeDecimalSum([[Math.max(...centres.map(centre => centre.launch))],
        [-Math.min(...centres.map(centre => centre.launch))], [-V1.launchSeparation]])
        && !nonnegativeDecimalSum([[Math.max(...centres.map(centre => centre.spin))],
          [-Math.min(...centres.map(centre => centre.spin))], [-V1.spinSeparation]])) continue;
      const comparison = { groups: pair.map(ids), centres, launchGap, spinGap };
      angular ??= comparison;
      for (const method of ['DIRECT_CURVE', 'BEND_PROXY']) {
        const wings = pair.map(group => group.flatMap(row => {
          const bend = lateralEvidence(row);
          return trustedPositive(row, 'carry') && bend?.method === method ? [{ ...bend, carry: row.carry, id: row.id }] : [];
        }));
        if (wings.some(group => group.length < V1.minimumGroup)) continue;
        const reference = median(wings.flat().map(row => row.carry));
        const bendGap = Math.abs(median(wings[0].map(row => row.value)) - median(wings[1].map(row => row.value)));
        if (!atLeast(bendGap, V1.bendFraction * reference, reference)) continue;
        const evidence = { ...comparison, wings, bendGap, reference, method };
        if (!corroborated || (corroborated.method === method && bendGap / reference > corroborated.bendGap / corroborated.reference)
          || method === 'DIRECT_CURVE' && corroborated.method !== method) corroborated = evidence;
      }
    }
    return { ...base, status: corroborated ? 'MEANINGFUL_VARIATION' : angular ? 'ANGULAR_ONLY' : 'NO_MEANINGFUL_VARIATION',
      evidence: corroborated ?? angular };
  }

  function diagnostic(rows, metric, assess, stable, minimum, { targeted = false } = {}) {
    const eligible = rows.filter(row => assess(row, null)?.valid);
    if (!sufficient(eligible.length, rows.length, minimum)) return null;
    const initial = median(eligible.map(row => assess(row, null).value));
    const split = reference => {
      const entries = eligible.map(row => ({ id: row.id, ...assess(row, reference) }));
      return { misses: entries.filter(entry => entry.band), baseline: entries.filter(entry => !entry.band && entry.acceptable !== false) };
    };
    const first = split(initial);
    let { misses, baseline } = first;
    const subgroupMinimum = Math.max(minimum, Math.ceil(.6 * rows.length));
    let stableGroup = baseline.length >= subgroupMinimum && stable(baseline);
    let reference = initial;
    if (stableGroup) {
      reference = median(baseline.map(entry => entry.value));
      const second = split(reference);
      stableGroup = second.baseline.length === baseline.length
        && second.baseline.every((entry, i) => entry.id === baseline[i].id);
      if (stableGroup) ({ misses, baseline } = second);
      else reference = initial;
    }
    const sides = [...new Set(misses.map(entry => entry.side))];
    const baselineIds = stableGroup ? ids(baseline) : [];
    const sufficientBaseline = reached(baselineIds.length, rows.length, V1.baselineFraction);
    const characteristic = !misses.length ? null
      : sufficientBaseline && misses.length === 1 ? 'ISOLATED'
      : sufficientBaseline && misses.length <= Math.floor(.3 * rows.length) ? 'INTERMITTENT'
      : stableGroup ? 'GENERAL_CONSISTENCY' : 'BROAD_INCONSISTENCY';
    return { metric, eligible: eligible.length, total: rows.length, baselineIds, reference, misses, sides, characteristic, targeted };
  }

  const SIDE = value => Math.sign(value);
  function distanceReading(row, reference, target) {
    if (!trustedPositive(row, 'carry')) return null;
    const value = row.carry, edge = target ?? reference;
    if (edge == null) return { valid: true, value };
    const side = SIDE(value - edge), excess = Math.abs(value - edge);
    return { valid: true, value, edge, side, excess, band: grade(Math.max(value, edge), Math.min(value, edge), V1.carry, edge) };
  }
  function landingGrade(offset, carry, corridor) {
    const meets = ([floor, fraction]) => nonnegativeDecimalSum([[offset], [-corridor, carry], [-floor]])
      && nonnegativeDecimalSum([[offset], [-corridor, carry], [-fraction, carry]]);
    return meets(V1.landing[1]) ? 'SEVERE' : meets(V1.landing[0]) ? 'MEANINGFUL' : null;
  }
  function landingReading(row, fraction) {
    if (!trustedPositive(row, 'carry') || !trusted(row, 'offline')) return null;
    const value = row.offline, edge = fraction * row.carry;
    const excess = Math.abs(value) - edge;
    return { valid: true, value, edge, side: SIDE(value), excess, carry: row.carry,
      acceptable: nonnegativeDecimalSum([[fraction, row.carry], [-Math.abs(value)]]),
      band: landingGrade(Math.abs(value), row.carry, fraction) };
  }
  function angularReading(row, metric, boundary, corroborate) {
    if (!trusted(row, metric)) return null;
    const value = row[metric], side = SIDE(value), excess = Math.abs(value) - boundary;
    return { valid: true, value, side, excess, edge: boundary, acceptable: Math.abs(value) <= boundary,
      band: !corroborate || corroborate(row) ? grade(Math.abs(value), boundary, angularBands(metric === 'launch_dir' ? 'start' : 'curve')) : null };
  }
  function heightReading(row, target, reference, materialCarry) {
    if (!trustedPositive(row, 'apex')) return null;
    const value = row.apex;
    if (!target) {
      if (reference == null) return { valid: true, value };
      const excess = Math.abs(value - reference);
      return { valid: true, value, side: SIDE(value - reference), edge: reference, excess,
        band: materialCarry.has(row.id) ? grade(Math.max(value, reference), Math.min(value, reference), V1.height, reference) : null };
    }
    if (!row.heightBand) return null;
    const [low, high] = row.heightBand;
    const lowerEdge = target === 'high' ? high : low;
    const upperEdge = target === 'low' ? low : high;
    const side = target !== 'low' && value < lowerEdge ? -1 : target !== 'high' && value > upperEdge ? 1 : 0;
    const edge = side < 0 ? lowerEdge : upperEdge;
    const excess = side * (value - edge);
    return { valid: true, value, side, edge, excess,
      acceptable: row.heightClass === target,
      band: side ? grade(Math.max(value, edge), Math.min(value, edge), V1.height, edge) : null };
  }

  function formalPattern(rows, minimum, readings, dimension, findings) {
    const eligible = readings.filter(reading => reading != null);
    if (!sufficient(eligible.length, rows.length, minimum)) return;
    const groups = new Map();
    for (const { id, undesirable } of eligible) {
      if (undesirable == null) continue;
      if (!groups.has(undesirable)) groups.set(undesirable, []);
      groups.get(undesirable).push(id);
    }
    for (const [variant, shotIds] of groups) {
      if (dominant(shotIds.length, eligible.length)) {
        findings.push({ type: 'PATTERN_PROBLEM', dimension, variant, shotIds, eligible: eligible.length });
      }
    }
  }

  const DIRECTION = new Set(['landing', 'start', 'curve', 'shape', 'repeatability']);
  const OUTCOME_ORDER = ['carry', 'landing', 'shape', 'repeatability', 'height', 'start', 'curve'];
  const precedence = (a, b) => OUTCOME_ORDER.indexOf(a) - OUTCOME_ORDER.indexOf(b);
  const bands = { SEVERE: 2, MEANINGFUL: 1 };
  const compareCandidate = (a, b) => bands[b.band] - bands[a.band]
    || Number(b.explicitGoal) - Number(a.explicitGoal)
    || b.count * a.eligible - a.count * b.eligible
    || precedence(a.dimension, b.dimension) || compareText(a.club, b.club) || compareText(a.id, b.id);

  function choosePriorities(observations) {
    const candidates = observations.filter(item => item.eligibleForPriority).sort(compareCandidate);
    const grouped = [];
    for (const candidate of candidates) {
      const target = grouped.find(group => group.club === candidate.club && related(group, candidate));
      if (!target) {
        grouped.push({ ...candidate, supporting: [] });
        continue;
      }
      // A demonstrated landing failure is the shared outcome when directional symptoms overlap.
      if (candidate.dimension === 'landing' && target.dimension !== 'landing'
        || candidate.dimension === 'shape' && ['start', 'curve'].includes(target.dimension)) {
        grouped.splice(grouped.indexOf(target), 1, {
          ...candidate, band: target.band, explicitGoal: candidate.explicitGoal || target.explicitGoal,
          supporting: [target.id, ...target.supporting],
        });
      } else {
        target.supporting.push(candidate.id);
        target.explicitGoal ||= candidate.explicitGoal;
      }
    }
    grouped.sort(compareCandidate);
    const selected = grouped.slice(0, 2);
    if (selected.length === 2 && !selected.some(item => item.explicitGoal)) {
      const protectedGoal = grouped.find(item => item.explicitGoal);
      if (protectedGoal) selected[1] = protectedGoal;
    }
    return selected;
  }

  function related(a, b) {
    if (a.dimension === b.dimension) return true;
    if (!DIRECTION.has(a.dimension) || !DIRECTION.has(b.dimension)) return false;
    const landing = a.dimension === 'landing' ? a : b.dimension === 'landing' ? b : null;
    if (landing) {
      const symptom = landing === a ? b : a;
      if (symptom.dimension === 'repeatability') {
        const wings = symptom.details.evidence.wings.map(ids);
        const misses = new Set(landing.shotIds);
        return landing.shotIds.every(id => wings.some(wing => wing.includes(id)))
          && wings.some(wing => wing.every(id => misses.has(id)));
      }
      return symptom.shotIds.length > 0 && symptom.shotIds.every(id => {
        const miss = landing.details.misses.find(row => row.id === id);
        const side = symptom.details.misses?.find(row => row.id === id)?.side
          ?? symptom.details.directions?.[id];
        return miss && side === miss.side;
      });
    }
    if (a.dimension === 'repeatability' || b.dimension === 'repeatability') return false;
    const shape = a.dimension === 'shape' ? a : b.dimension === 'shape' ? b : null;
    if (shape?.details.target === 'Straight') {
      const symptom = shape === a ? b : a;
      return symptom.shotIds.every(id => shape.shotIds.includes(id));
    }
    return a.shotIds.length > 0 && a.shotIds.length === b.shotIds.length
      && a.shotIds.every(id => b.shotIds.includes(id));
  }

  function evaluateClub(input, config) {
    const { club, official, rows: source } = input;
    const { consistency, goalMatch, accuracy, pattern } = official;
    const rows = [...source].sort((a, b) => compareText(a.id, b.id));
    const observations = [], findings = [];
    const { minimum, heightMinimum, evaluateConsistency, landingFraction, intent } = config;
    const heightTarget = intent.height ?? null;
    const shapeTarget = intent.shape ?? null;
    const scope = { club, shapeTarget, heightTarget, carryTarget: intent.carryTarget ?? null };
    const heightRows = rows.filter(row => trustedPositive(row, 'apex') && row.heightClass != null);
    const heightMatched = heightRows.filter(row => row.heightClass === heightTarget).length;
    const heightGoal = { target: heightTarget, matched: heightMatched, eligible: heightRows.length, total: rows.length,
      status: !heightTarget ? 'not_requested' : !sufficient(heightRows.length, rows.length, 3) ? 'insufficient_data'
        : heightMatched / heightRows.length >= config.goalMatchRate ? 'match' : 'mismatch' };
    const flight = repeatability(rows);
    const assessments = { pattern, landingAccuracy: accuracy, ballFlightConsistency: flight, goalMatch, heightGoal, consistency };
    for (const [dimension, result] of Object.entries(consistency)) {
      if (result.status === 'FAIL') findings.push({ type: 'CONSISTENCY_PROBLEM', dimension, result });
    }
    const stableFor = (key, options = {}) => entries => evaluateConsistency(entries.map(entry => entry.value), {
      tolerance: consistency[key].tolerance, minimum: consistency[key].minimum, ...options,
    }).status === 'PASS';
    const carryOptions = { fraction: config.carryFraction, minimum };
    const shortCarry = new Set();
    const directFor = (row, side) => {
      const bend = lateralEvidence(row);
      return bend && trustedPositive(row, 'carry') && SIDE(bend.value) === side
        && atLeast(Math.abs(bend.value), V1.bendFraction * row.carry, row.carry);
    };

    const add = (dimension, details, { band, explicitGoal = false, shotIds, count, allowPriority = true } = {}) => {
      const misses = details.misses ?? [];
      const evidenceIds = shotIds ?? ids(misses);
      const observedBand = band ?? (misses.some(entry => entry.band === 'SEVERE') ? 'SEVERE'
        : misses.length ? 'MEANINGFUL' : null);
      observations.push({ id: club + ':' + dimension, club, dimension, details, explicitGoal,
        band: observedBand,
        shotIds: evidenceIds, count: count ?? evidenceIds.length, eligible: details.eligible,
        characteristic: details.characteristic ?? null, eligibleForPriority: allowPriority && observedBand !== null });
    };
    const assessCarry = (row, reference) => distanceReading(row, reference, intent.carryTarget);
    const carry = diagnostic(rows, 'carry', assessCarry, stableFor('carry', carryOptions), minimum);
    if (carry?.misses.length) {
      carry.misses.filter(entry => entry.side < 0).forEach(entry => shortCarry.add(entry.id));
      if (intent.carryTarget > 0 && carry.misses.every(entry => entry.side < 0)
        && dominant(carry.misses.length, carry.eligible)) carry.characteristic = 'REPEATED_PATTERN';
      add('carry', carry);
    }
    if (intent.carryTarget > 0) formalPattern(rows, minimum, rows.map(row => {
      const result = assessCarry(row, intent.carryTarget);
      return result ? { id: row.id, undesirable: result.side < 0 && result.band ? result.side : null } : null;
    }), 'carry', findings);

    const assessLanding = row => landingReading(row, landingFraction);
    formalPattern(rows, 3, rows.map(row => {
      const result = assessLanding(row);
      return result ? { id: row.id, undesirable: row.officialAccuracy === 'miss' ? result.side : null } : null;
    }), 'landing', findings);
    const landing = diagnostic(rows, 'offline', assessLanding, entries => entries.every(entry => entry.acceptable)
      && stableFor('offline')(entries), 3);
    if (landing?.misses.length) {
      const patternFinding = findings.find(finding => finding.dimension === 'landing' && finding.type === 'PATTERN_PROBLEM');
      if (patternFinding) landing.characteristic = 'REPEATED_PATTERN';
      const misses = new Map(landing.misses.map(entry => [entry.id, entry.side]));
      const straightStart = shapeTarget === 'Straight' && rows.some(row => misses.get(row.id) === SIDE(row.launch_dir)
        && trusted(row, 'launch_dir') && grade(Math.abs(row.launch_dir), config.startBoundary, angularBands('start')));
      add('landing', landing, { explicitGoal: straightStart });
    }

    if (shapeTarget === 'Straight') {
      const startReader = row => angularReading(row, 'launch_dir', config.startBoundary);
      const start = diagnostic(rows, 'launch_dir', startReader, stableFor('launch_dir'), minimum);
      const curveReader = row => angularReading(row, 'spin_axis', config.curveBoundary, shot => directFor(shot, SIDE(shot.spin_axis)));
      // The intended Straight window supplies the diagnostic reference for curve.
      const curve = diagnostic(rows, 'spin_axis', curveReader, () => true, minimum);
      for (const [dimension, result, reader] of [['start', start, startReader], ['curve', curve, curveReader]]) {
        formalPattern(rows, minimum, rows.map(row => {
          const reading = reader(row);
          return reading ? { id: row.id, undesirable: reading.band ? reading.side : null } : null;
        }), dimension, findings);
        if (!result?.misses.length) continue;
        // Straight explicitly supplies the neutral window. Avoid a second title for the same shape evidence.
        if (findings.some(finding => finding.dimension === dimension && finding.type === 'PATTERN_PROBLEM')) result.characteristic = 'REPEATED_PATTERN';
        add(dimension, result, { explicitGoal: true });
      }
    }

    const shapeRows = rows.filter(row => trusted(row, 'launch_dir') && trusted(row, 'spin_axis') && row.pattern.shape);
    if (shapeTarget) {
      formalPattern(rows, 3, shapeRows.map(row => ({ id: row.id,
        undesirable: row.pattern.shape === shapeTarget ? null : row.pattern.shape })), 'shape', findings);
      const matches = shapeRows.filter(row => row.pattern.shape === shapeTarget);
      if (sufficient(shapeRows.length, rows.length, 3) && matches.length / shapeRows.length < config.goalMatchRate) {
        const misses = shapeRows.filter(row => row.pattern.shape !== shapeTarget);
        const directions = Object.fromEntries(misses.map(row => [row.id,
          row.pattern.startSide === row.pattern.curveSide || row.pattern.curveSide === 0 ? row.pattern.startSide : row.pattern.curveSide]));
        add('shape', { ...goalMatch, eligible: shapeRows.length, matched: matches.length, directions,
          characteristic: findings.some(finding => finding.dimension === 'shape' && finding.type === 'PATTERN_PROBLEM') ? 'REPEATED_PATTERN' : null },
        { explicitGoal: true, band: 'MEANINGFUL', shotIds: ids(misses) });
      }
    }

    const height = diagnostic(rows, 'apex', (row, reference) => heightReading(row, heightTarget, reference, shortCarry),
      stableFor('apex', { method: 'TOTAL_RANGE' }), heightMinimum, { targeted: !!heightTarget });
    if (heightTarget) formalPattern(rows, 3, heightRows.map(row => ({ id: row.id,
      undesirable: row.heightClass === heightTarget ? null : row.heightClass })), 'height', findings);
    if (height?.misses.length || heightGoal.status === 'mismatch') {
      const details = height ?? { eligible: heightRows.length, misses: [], baselineIds: [], reference: null };
      if (findings.some(finding => finding.dimension === 'height' && finding.type === 'PATTERN_PROBLEM')) details.characteristic = 'REPEATED_PATTERN';
      const categoricalOnly = !details.misses.length;
      add('height', { ...details, goal: heightGoal }, {
        explicitGoal: !!heightTarget,
        allowPriority: !!heightTarget,
        shotIds: categoricalOnly ? ids(heightRows.filter(row => row.heightClass !== heightTarget)) : undefined,
      });
    }

    const conflicts = rows.filter(row => row.curveConflict || row.untrusted?.some(
      field => ['carry', 'offline', 'launch_dir', 'spin_axis', 'apex', 'curve'].includes(field)));
    if (flight.status === 'MEANINGFUL_VARIATION') {
      const [first, second] = flight.evidence.wings;
      add('repeatability', flight, { band: 'MEANINGFUL', shotIds: [...new Set([...ids(first), ...ids(second)])].sort(compareText),
        count: Math.min(first.length, second.length) });
    }
    return { club, scope, assessments, findings: findings.map(finding => ({ ...finding, scope })),
      observations, conflictingShotIds: ids(conflicts) };
  }

  function evaluate(inputs, config) {
    const clubs = inputs.map(input => evaluateClub(input, config)).sort((a, b) => compareText(a.club, b.club));
    const findings = clubs.flatMap(club => club.findings.map(finding => ({ ...finding, club: club.club })));
    const observations = clubs.flatMap(club => club.observations);
    const pattern = findings.some(finding => finding.type === 'PATTERN_PROBLEM');
    const consistency = findings.some(finding => finding.type === 'CONSISTENCY_PROBLEM');
    return { version: V1.version, clubs, findings, observations, priorities: choosePriorities(observations),
      classification: pattern && consistency ? 'BOTH' : pattern ? 'PATTERN_PROBLEM' : consistency ? 'CONSISTENCY_PROBLEM' : 'NEITHER' };
  }

  window.Phase3A = Object.freeze({ evaluate, V1, repeatability, lateralEvidence });
})();
