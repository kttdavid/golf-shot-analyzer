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

  function repeatability(rows, bendFor = lateralEvidence) {
    const eligible = rows.filter(row => trusted(row, 'launch_dir') && trusted(row, 'spin_axis')
      && row.pattern.startSide != null && row.pattern.curveSide != null);
    const base = { eligible: eligible.length, total: rows.length, status: 'INSUFFICIENT_DATA', evidence: null, routes: {} };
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
    const routes = {};
    const prefer = (existing, candidate) => !existing
      || (existing.method === candidate.method && candidate.bendGap / candidate.reference > existing.bendGap / existing.reference)
      || candidate.method === 'DIRECT_CURVE' && existing.method !== candidate.method;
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
          const bend = bendFor(row);
          return trustedPositive(row, 'carry') && bend?.method === method ? [{ ...bend, carry: row.carry, id: row.id }] : [];
        }));
        if (wings.some(group => group.length < V1.minimumGroup)) continue;
        const reference = median(wings.flat().map(row => row.carry));
        const bendGap = Math.abs(median(wings[0].map(row => row.value)) - median(wings[1].map(row => row.value)));
        if (!atLeast(bendGap, V1.bendFraction * reference, reference)) continue;
        const evidence = { ...comparison, wings, bendGap, reference, method };
        if (prefer(corroborated, evidence)) corroborated = evidence;
        if (atLeast(launchGap, V1.launchSeparation) && prefer(routes.start, evidence)) routes.start = evidence;
        const [a, b] = wings.map(wing => median(wing.map(row => row.value)));
        if (atLeast(spinGap, V1.spinSeparation)) {
          const [firstSide, secondSide] = pair.map(group => group[0].pattern.curveSide);
          if (firstSide * secondSide < 0 && SIDE(a) === firstSide && SIDE(b) === secondSide
            && prefer(routes.curveDirection, evidence)) routes.curveDirection = evidence;
          if (atLeast(Math.abs(Math.abs(a) - Math.abs(b)), V1.bendFraction * reference, reference)
            && prefer(routes.curveMagnitude, evidence)) routes.curveMagnitude = evidence;
        }
      }
    }
    return { ...base, status: corroborated ? 'MEANINGFUL_VARIATION' : angular ? 'ANGULAR_ONLY' : 'NO_MEANINGFUL_VARIATION',
      evidence: corroborated ?? angular, routes };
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
  function heightReading(row, target, reference) {
    if (!trustedPositive(row, 'apex')) return null;
    const value = row.apex;
    if (!target) {
      if (reference == null) return { valid: true, value };
      const excess = Math.abs(value - reference);
      return { valid: true, value, side: SIDE(value - reference), edge: reference, excess,
        band: grade(Math.max(value, reference), Math.min(value, reference), V1.height, reference) };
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

    const height = heightTarget || consistency.apex.status === 'FAIL'
      ? diagnostic(rows, 'apex', (row, reference) => heightReading(row, heightTarget, reference),
        stableFor('apex', { method: 'TOTAL_RANGE' }), heightMinimum, { targeted: !!heightTarget }) : null;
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
    return { club, scope, assessments, findings: findings.map(finding => ({ ...finding, scope })),
      observations, conflictingShotIds: ids(conflicts) };
  }

  function curveEvidence(rows, phase2, measured) {
    const bends = new Map(Object.entries(phase2.directional.curveDirection).flatMap(([method, series]) =>
      series.samples.map(sample => [sample.shotId, { value: sample.value, method }])));
    const axisIds = new Set(phase2.directional.spinAxis.signed.samples.map(sample => sample.shotId));
    const usable = rows.map(row => {
      const readings = measured.get(row.id)?.readings;
      return { ...row, carry: readings?.carry?.value ?? null, launch_dir: readings?.launchDirection?.value == null ? null : row.launch_dir,
        spin_axis: axisIds.has(row.id) ? row.spin_axis : null };
    });
    const { routes } = repeatability(usable, row => bends.get(row.id));
    // Tracked displacement can show material curvature variation directly,
    // including sessions with a stable or missing reported Spin Axis.
    const tracked = usable.flatMap(row => {
      const bend = bends.get(row.id);
      return bend?.method === 'DIRECT_CURVE' && trustedPositive(row, 'carry')
        ? [{ ...bend, id: row.id, carry: row.carry }] : [];
    });
    if (tracked.length < V1.minimumPaired || !reached(tracked.length, rows.length, V1.pairedFraction)) return routes;
    const minimum = Math.max(V1.minimumGroup, Math.ceil(V1.groupFraction * tracked.length));
    const directComparison = (wings, measure, bothSides = false) => {
      if (wings.some(wing => wing.length < minimum)) return null;
      const reference = median(wings.flat().map(row => row.carry));
      const centres = wings.map(wing => median(wing.map(measure)));
      const bendGap = Math.abs(centres[0] - centres[1]);
      const limit = V1.bendFraction * reference;
      if (!atLeast(bendGap, limit, reference)
        || bothSides && centres.some(value => !atLeast(Math.abs(value), limit, reference))) return null;
      return { wings, groups: wings.map(ids), bendGap, reference, method: 'DIRECT_CURVE' };
    };
    const sides = [-1, 1].map(side => tracked.filter(row => SIDE(row.value) === side));
    const direction = directComparison(sides, row => row.value, true);
    const magnitudes = numeric(tracked.map(row => Math.abs(row.value)));
    const low = magnitudes[minimum - 1], high = magnitudes[magnitudes.length - minimum];
    const magnitude = low < high && directComparison([
      tracked.filter(row => Math.abs(row.value) <= low),
      tracked.filter(row => Math.abs(row.value) >= high),
    ], row => Math.abs(row.value));
    return { ...routes, ...(direction ? { curveDirection: direction } : {}),
      ...(magnitude ? { curveMagnitude: magnitude } : {}) };
  }

  function driverEfficiency(rows, measured, reference, minimum) {
    // Retain recorded launch conditions; declared derived values and unusable
    // readings cannot stand in for observed speeds or carry.
    const usable = (row, field) => {
      const reading = measured.get(row.id)?.readings[field];
      return reading?.value != null && !['derived_by_app', 'calculated_by_device'].includes(reading.reported.provenance)
        ? reading.value : null;
    };
    const samples = rows.map(row => ({ id: row.id, clubSpeed: usable(row, 'clubSpeed'), ballSpeed: usable(row, 'ballSpeed'),
      launch: usable(row, 'launchAngle'), spin: usable(row, 'spinRate'), carry: usable(row, 'carry') }));
    const energy = samples.filter(row => row.clubSpeed > 0 && row.ballSpeed > 0).map(row => {
      const below = !nonnegativeDecimalSum([[row.ballSpeed], [-reference[0], row.clubSpeed]]);
      const above = !nonnegativeDecimalSum([[reference[1], row.clubSpeed], [-row.ballSpeed]]);
      return { ...row, smash: row.ballSpeed / row.clubSpeed, position: below ? 'BELOW' : above ? 'ABOVE' : 'WITHIN',
        ballSpeedShortfallMph: below ? (reference[0] * row.clubSpeed - row.ballSpeed) : 0 };
    });
    const below = energy.filter(row => row.position === 'BELOW');
    const energyCovered = sufficient(energy.length, rows.length, minimum);
    const energyEstablished = energyCovered && dominant(below.length, energy.length);
    const complete = samples.filter(row => row.ballSpeed > 0 && row.carry > 0 && row.launch != null && row.spin >= 0 && row.spin != null);
    const bySpeed = new Map();
    for (const row of complete) {
      if (!bySpeed.has(row.ballSpeed)) bySpeed.set(row.ballSpeed, []);
      bySpeed.get(row.ballSpeed).push(row);
    }
    const comparisons = [], referenceComparisons = [];
    for (const group of bySpeed.values()) {
      const peers = [...group].sort((a, b) => b.carry - a.carry || compareText(a.id, b.id)).slice(0, V1.minimumGroup);
      if (peers.length < V1.minimumGroup) continue;
      for (const row of group) {
        if (!peers.every(peer => peer.id !== row.id && (peer.launch !== row.launch || peer.spin !== row.spin))) continue;
        const referenceCarryYd = peers.at(-1).carry;
        const evidence = { shotId: row.id, referenceShotIds: ids(peers), equalRecordedBallSpeed: row.ballSpeed,
          referenceCarryYd, actualCarryYd: row.carry, carryShortfallYd: Math.max(0, referenceCarryYd - row.carry) };
        referenceComparisons.push(evidence);
        if (peers.every(peer => peer.carry > row.carry && grade(peer.carry, row.carry, V1.carry, peer.carry))) comparisons.push(evidence);
      }
    }
    const flightCovered = sufficient(complete.length, rows.length, minimum);
    const flightEstablished = flightCovered && comparisons.length >= V1.minimumGroup;
    const shortfallShotIds = referenceComparisons.filter(({ referenceCarryYd, actualCarryYd }) =>
      !nonnegativeDecimalSum([[actualCarryYd], [-referenceCarryYd], [0.05, referenceCarryYd]])).map(item => item.shotId);
    return {
      energyTransfer: { reference, status: !energyCovered ? 'INSUFFICIENT_DATA'
        : energyEstablished ? 'BELOW_REFERENCE_PATTERN' : below.length ? 'BELOW_REFERENCE' : 'DESCRIPTIVE',
        eligible: energy.length, samples: energy, shotIds: ids(below) },
      ballFlight: { status: !flightCovered ? 'INSUFFICIENT_DATA' : flightEstablished ? 'REPEATED_COMPARABLE_CARRY_SHORTFALL'
        : shortfallShotIds.length ? 'COMPARABLE_CARRY_SHORTFALL' : 'DESCRIPTIVE',
        eligible: complete.length, samples, comparisons, referenceComparisons, shortfallShotIds },
    };
  }

  function detectProblems(input, assessed, phase2, measured, config) {
    const { club, rows: source, official } = input;
    const rows = [...source].sort((a, b) => compareText(a.id, b.id));
    const { goalMatch, heightGoal, consistency } = assessed.assessments;
    const route = curveEvidence(rows, phase2, measured);
    const problems = [];
    const add = (category, kind, dimension, type, shotIds, assessment, evidence = {}) => {
      problems.push({ id: club + ':' + kind, club, category, kind, dimension, type,
        shotIds: [...new Set(shotIds)].sort(compareText), assessment, evidence });
    };
    const pattern = dimension => assessed.findings.find(item => item.type === 'PATTERN_PROBLEM' && item.dimension === dimension);
    const shotIdsFor = (field, result) => ids(rows.filter(row => trusted(row, field)
      && !row.evidenceUntrusted?.includes(field) && (row[field] < result.lower || row[field] > result.upper)));
    const allApex = ids(rows.filter(row => trustedPositive(row, 'apex') && !row.evidenceUntrusted?.includes('apex')));
    const wingsIds = evidence => evidence?.wings.flatMap(ids) ?? [];
    const landingRelated = rows.map(row => ({ shotId: row.id, status: row.officialAccuracy,
      startLine: row.pattern.startSide == null ? null : row.launch_dir, spinAxis: row.pattern.curveSide == null ? null : row.spin_axis }));
    const landingEvidence = { startLine: phase2.directional.startLine,
      curveDirection: phase2.directional.curveDirection, curveMagnitude: phase2.directional.curveMagnitude, shots: landingRelated };
    for (const [dimension, kind, assessment] of [
      ['start', 'START_LINE_PATTERN', goalMatch], ['landing', 'LANDING_DIRECTION_PATTERN', official.accuracy],
    ]) {
      const finding = pattern(dimension);
      if (finding) add('directional', kind, dimension, finding.type, finding.shotIds, assessment,
        dimension === 'landing' ? landingEvidence : { intention: goalMatch.target });
    }
    if (consistency.launch_dir.status === 'FAIL' || route.start) {
      add('directional', 'START_LINE_INCONSISTENCY', 'start', 'CONSISTENCY_PROBLEM',
        [...shotIdsFor('launch_dir', consistency.launch_dir), ...wingsIds(route.start)], consistency.launch_dir,
        { comparison: route.start ?? null });
    }
    for (const [aspect, kind] of [['curveDirection', 'CURVE_DIRECTION_INCONSISTENCY'], ['curveMagnitude', 'CURVE_MAGNITUDE_INCONSISTENCY']]) {
      if (route[aspect]) add('directional', kind, 'curve', 'CONSISTENCY_PROBLEM', wingsIds(route[aspect]), phase2.directional[aspect],
        { comparison: route[aspect], spinAxis: phase2.directional.spinAxis });
    }
    if (goalMatch.status === 'mismatch') {
      const misses = rows.filter(row => row.pattern.shape && row.pattern.shape !== goalMatch.target);
      add('directional', 'SHOT_SHAPE_INTENTION_MISMATCH', 'shape', pattern('shape')?.type ?? null, ids(misses), goalMatch,
        { intention: goalMatch.target });
      const desiredSpin = { Straight: 0, Draw: -1, Fade: 1 }[goalMatch.target];
      const intendedStartMiss = { Straight: true, Draw: 'Hook', Fade: 'Slice' }[goalMatch.target];
      const curveMisses = misses.filter(row => row.pattern.curveSide !== desiredSpin);
      if (curveMisses.length) add('directional', 'CURVE_INTENTION_MISMATCH', 'curve', pattern('curve')?.type ?? null,
        ids(curveMisses), goalMatch, { intention: goalMatch.target });
      const startMisses = misses.filter(row => intendedStartMiss === true ? row.pattern.startSide !== 0
        : row.pattern.shape === intendedStartMiss);
      if (startMisses.length && !pattern('start')) {
        const repeated = pattern('shape')?.variant === intendedStartMiss;
        add('directional', repeated ? 'START_LINE_PATTERN' : 'START_LINE_INTENTION_MISMATCH',
          'start', repeated ? 'PATTERN_PROBLEM' : null, ids(startMisses), goalMatch,
          { intention: goalMatch.target });
      }
    }
    if (consistency.offline.status === 'FAIL') {
      add('directional', 'LANDING_DIRECTION_INCONSISTENCY', 'landing', 'CONSISTENCY_PROBLEM',
        shotIdsFor('offline', consistency.offline), consistency.offline, landingEvidence);
    }

    if (consistency.apex.status === 'FAIL') add('height', 'APEX_INCONSISTENCY', 'height', 'CONSISTENCY_PROBLEM', allApex,
      consistency.apex, { intention: heightGoal.target,
        rangeExcessFt: consistency.apex.observedRange - consistency.apex.tolerance,
        rangeRatio: consistency.apex.tolerance > 0 ? consistency.apex.observedRange / consistency.apex.tolerance : null });
    const target = heightGoal.target;
    const heightRows = rows.filter(row => trustedPositive(row, 'apex') && row.heightBand && !row.evidenceUntrusted?.includes('apex'));
    for (const [sign, kind] of [[-1, 'APEX_TOO_LOW'], [1, 'APEX_TOO_HIGH']]) {
      const deviations = heightRows.map(row => ({ id: row.id, ...heightReading(row, target ?? 'medium', null) }))
        .filter(row => row.side === sign);
      const shots = target ? deviations : deviations.filter(row => row.band);
      if (target ? heightGoal.status === 'mismatch' && shots.length
        : sufficient(heightRows.length, rows.length, 3) && dominant(shots.length, heightRows.length)) {
        add('height', kind, 'height', target ? pattern('height')?.type ?? null : null,
          ids(shots), target ? heightGoal : null, { deviations: shots, intention: target, referenceOnly: !target });
      }
    }
    if (consistency.carry.status === 'FAIL') add('distance', 'CARRY_INCONSISTENCY', 'carry', 'CONSISTENCY_PROBLEM',
      shotIdsFor('carry', consistency.carry), consistency.carry);
    const efficiency = input.clubCategory === 'drv' && config.driverSmashReference
      ? driverEfficiency(rows, measured, config.driverSmashReference, config.minimum) : null;
    if (['BELOW_REFERENCE_PATTERN', 'BELOW_REFERENCE'].includes(efficiency?.energyTransfer.status)) {
      add('distance', 'DRIVER_ENERGY_TRANSFER', 'distanceEfficiency',
        efficiency.energyTransfer.status === 'BELOW_REFERENCE_PATTERN' ? 'PATTERN_PROBLEM' : null,
        efficiency.energyTransfer.shotIds, efficiency.energyTransfer);
    }
    if (['REPEATED_COMPARABLE_CARRY_SHORTFALL', 'COMPARABLE_CARRY_SHORTFALL'].includes(efficiency?.ballFlight.status)) {
      add('distance', 'DRIVER_BALL_FLIGHT_EFFICIENCY', 'distanceEfficiency', null,
        efficiency.ballFlight.shortfallShotIds, efficiency.ballFlight);
    }
    return { club, problems, landingEvidence, driverEfficiency: efficiency };
  }

  function assess(inputs, config) {
    const clubs = inputs.map(input => evaluateClub(input, config)).sort((a, b) => compareText(a.club, b.club));
    const findings = clubs.flatMap(club => club.findings.map(finding => ({ ...finding, club: club.club })));
    const observations = clubs.flatMap(club => club.observations);
    const pattern = findings.some(finding => finding.type === 'PATTERN_PROBLEM');
    const consistency = findings.some(finding => finding.type === 'CONSISTENCY_PROBLEM');
    return { version: V1.version, clubs, findings, observations,
      classification: pattern && consistency ? 'BOTH' : pattern ? 'PATTERN_PROBLEM' : consistency ? 'CONSISTENCY_PROBLEM' : 'NEITHER' };
  }

  window.Phase3A = Object.freeze({ assess, detectProblems, V1, repeatability, lateralEvidence });
})();
