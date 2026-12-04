/* Standalone adapter for the existing normalized assessment pipeline. */
(() => {
  const finite = Number.isFinite;
  const sorted = values => [...new Set(values)].sort();
  const mean = values => [...values].sort((a, b) => a - b).reduce((sum, value) => sum + value / values.length, 0);
  const trusted = (row, field) => finite(row[field]) && !row.untrusted?.includes(field) && !row.evidenceUntrusted?.includes(field);
  const dimensions = { carry: 'carryConsistency', landing: 'landingAccuracy',
    start: 'shotIntentionMismatch', curve: 'shotIntentionMismatch', shape: 'shotIntentionMismatch', height: 'trajectoryHeight' };
  const precedence = ['CONSISTENCY_PROBLEM', 'PATTERN_PROBLEM'];

  function decimalIntegers(values) {
    const decimals = values.map(value => {
      const [mantissa, exponent = '0'] = String(value).split('e');
      const [whole, fraction = ''] = mantissa.split('.');
      return { coefficient: BigInt(whole + fraction), places: fraction.length - Number(exponent) };
    });
    const places = Math.max(...decimals.map(decimal => decimal.places));
    return decimals.map(decimal => decimal.coefficient * 10n ** BigInt(places - decimal.places));
  }

  function distanceSeries(dimension, rows, assessment, carryFraction, landingFraction) {
    const carry = dimension === 'carry';
    const minimum = Math.max(carry ? assessment.minimum ?? 4 : 3, Math.ceil(rows.length / 2));
    const readings = rows.filter(row => trusted(row, 'carry') && row.carry > 0
      && (carry || trusted(row, 'offline') && row.offlineSource !== 'modeled'));
    const assessed = carry ? assessment.method === 'MEAN_BAND' && ['PASS', 'FAIL'].includes(assessment.status)
      && finite(assessment.mean) && assessment.tolerance > 0 : assessment.status === 'assessed' && landingFraction > 0;
    if (!assessed || readings.length < minimum) return { minimum, readings, assessed: false };

    // Phase 2 uses an exact decimal mean band. Work from the same official
    // population to keep inclusive ratio boundaries stable after conversion.
    const officialCarries = carry ? rows.map(row => row.carry).filter(value => finite(value) && value > 0) : [];
    const exactCarry = carry && officialCarries.length === assessment.count && carryFraction > 0
      && Math.abs(assessment.tolerance - carryFraction * assessment.mean) <= Number.EPSILON * assessment.tolerance;
    const [rate, one] = decimalIntegers([carry ? carryFraction ?? 0 : landingFraction, 1]);
    const integers = exactCarry ? decimalIntegers(officialCarries) : [];
    const sum = integers.reduce((total, value) => total + value, 0n);
    const carryRatios = exactCarry ? new Map(officialCarries.map((value, index) => {
      const delta = integers[index] * BigInt(integers.length) - sum;
      return [value, Number(one * (delta < 0n ? -delta : delta)) / Number(sum * rate)];
    })) : null;
    const entries = readings.map(row => {
      const signed = carry ? row.carry - assessment.mean : row.offline;
      const deviation = Math.abs(signed);
      const tolerance = carry ? assessment.tolerance : landingFraction * row.carry;
      const [distance, length] = carry ? [0n, 1n] : decimalIntegers([deviation, row.carry]);
      const ratio = carryRatios?.get(row.carry) ?? (carry ? deviation / tolerance : Number(one * distance) / Number(length * rate));
      return { shotId: row.id, ratio, deviation, tolerance, signed, excessYd: (ratio > 1 ? ratio - 1 : 0) * tolerance };
    });
    return { minimum, readings, assessed: true, entries };
  }

  function meanBandSeries(rows, measured, field, assessment) {
    if (assessment.method !== 'MEAN_BAND' || assessment.status !== 'FAIL' || !(assessment.tolerance > 0)) return null;
    const population = rows.filter(row => finite(row[field]));
    if (population.length !== assessment.count) return null;
    const values = decimalIntegers([...population.map(row => row[field]), assessment.tolerance]);
    const count = BigInt(population.length);
    const limit = values.pop() * count;
    const sum = values.reduce((total, value) => total + value, 0n);
    return population.flatMap((row, i) => {
      const reading = measured.get(row.id)?.readings[field === 'launch_dir' ? 'launchDirection' : 'offline'];
      if (!trusted(row, field) || reading?.value == null || field === 'offline' && row.offlineSource === 'modeled') return [];
      const delta = values[i] * count - sum;
      return [{ shotId: row.id, ratio: Number(delta < 0n ? -delta : delta) / Number(limit) }];
    });
  }

  const startDomain = 'startLineConsistency';
  const curveDomain = 'curveConsistency';
  const landingSpreadDomain = 'landingDirectionConsistency';

  function sessionMateriality(source, ratio, measuredSpread, allowedSpread, unit) {
    if (!finite(ratio) || ratio < 0) return null;
    const level = ratio <= 1 ? 'L0' : ratio <= 1.5 ? 'L1' : ratio <= 2 ? 'L2' : 'L3';
    return { source, level, ratio, measuredSpread, allowedSpread, unit };
  }

  function curveMateriality(record) {
    const { wings, reference, method } = record.evidence.comparison;
    const magnitude = record.kind === 'CURVE_MAGNITUDE_INCONSISTENCY';
    // Keep each median as the sum of its two middle values divided by two.
    // Work in decimal integers so a boundary such as 1.5 is inclusive.
    const centers = wings.flatMap(wing => {
      const values = wing.map(row => magnitude ? Math.abs(row.value) : row.value).sort((a, b) => a - b);
      return [values[Math.floor((values.length - 1) / 2)], values[Math.floor(values.length / 2)]];
    });
    const [a, b, c, d, carry] = decimalIntegers([...centers, reference]);
    const difference = a + b - c - d;
    const separation = difference < 0n ? -difference : difference;
    const [fraction, one] = decimalIntegers([window.Phase3A.V1.bendFraction, 1]);
    const ratio = Number(one * separation) / Number(2n * fraction * carry);
    const allowed = window.Phase3A.V1.bendFraction * reference;
    return sessionMateriality(method, ratio, ratio * allowed, allowed, 'yd');
  }

  function energyRatios(assessment) {
    const [floor, allowance, one] = decimalIntegers([assessment.reference[0], 0.05, 1]);
    return assessment.samples.map(({ id, clubSpeed, ballSpeed }) => {
      const [club, ball] = decimalIntegers([clubSpeed, ballSpeed]);
      const shortfall = floor * club - one * ball;
      const band = allowance * club;
      return { shotId: id, ratio: Number(band + (shortfall > 0n ? shortfall : 0n)) / Number(band) };
    });
  }

  function flightRatios(assessment) {
    const [fraction, one] = decimalIntegers([0.05, 1]);
    return assessment.referenceComparisons.map(({ shotId, referenceCarryYd, actualCarryYd }) => {
      const [reference, actual] = decimalIntegers([referenceCarryYd, actualCarryYd]);
      const shortfall = reference > actual ? reference - actual : 0n;
      return { shotId, ratio: Number(one * shortfall) / Number(fraction * reference) };
    });
  }

  function routeComparisons(problem) {
    return (problem.findings ?? []).map(item => item.evidence?.comparison).filter(item => item?.wings?.length === 2);
  }

  const routeKey = ({ wings }) => JSON.stringify(wings.map(wing => sorted(wing.map(row => row.id))).sort());
  const sharesRoute = (a, b) => routeComparisons(a).some(first =>
    routeComparisons(b).some(second => routeKey(first) === routeKey(second)));

  function landingWitness(landing, problem, rows) {
    const misses = new Map(landing.impactProxy.entries.filter(entry => entry.ratio > 1)
      .map(entry => [entry.shotId, Math.sign(entry.signed)]));
    if (problem.domain === landingSpreadDomain) return problem.shotIds.filter(id => misses.has(id));
    for (const { wings } of routeComparisons(problem)) {
      const groups = wings.map(wing => wing.map(row => row.id));
      if ([...misses.keys()].every(id => groups.some(group => group.includes(id)))) {
        const affectedGroups = groups.filter(group => group.every(id => misses.has(id)));
        if (affectedGroups.length) return affectedGroups.flat();
      }
    }
    if (!problem.shotIds.length) return [];
    const shapeDirections = problem.observation?.details.directions;
    const sameOutcome = problem.shotIds.every(id => {
      if (!misses.has(id)) return false;
      const side = problem.domain === startDomain ? Math.sign(rows.get(id)?.launch_dir) : shapeDirections?.[id];
      return !!side && side === misses.get(id);
    });
    return sameOutcome ? problem.shotIds : [];
  }

  function addAlignmentGroup(alignments, group) {
    for (const [index, a] of group.entries()) {
      for (const b of group.slice(index + 1)) alignments.push({ a: a.id, b: b.id, reason: 'ALIGNED_OBJECTIVE' });
    }
  }

  function intentionWitness(shape, problem, rows) {
    const directions = shape.observation?.details.directions;
    if (!directions) return [];
    for (const { wings } of routeComparisons(problem)) {
      const matching = wings.filter(wing => wing.every(row => {
        const side = Math.sign(problem.domain === startDomain ? rows.get(row.id)?.launch_dir : row.value);
        return !!side && side === directions[row.id];
      }));
      if (matching.length) return matching.flatMap(wing => wing.map(row => row.id));
    }
    return problem.domain === startDomain && problem.shotIds.every(id => directions[id]
      && directions[id] === Math.sign(rows.get(id)?.launch_dir)) ? problem.shotIds : [];
  }

  function alignProblems(problems, rows, alignments) {
    const landing = problems.find(item => item.domain === 'landingAccuracy' && item.shotIds.length);
    const directional = problems.filter(item => [startDomain, curveDomain, landingSpreadDomain, 'shotIntentionMismatch'].includes(item.domain));
    const grouped = new Set();
    if (landing) {
      const members = [landing];
      let witness = new Set(landing.shotIds);
      // These findings describe the same observed landing outcome when they
      // retain a common set of affected shots. Complete that group for V2-B.
      for (const problem of directional) {
        const shared = landingWitness(landing, problem, rows).filter(id => witness.has(id));
        if (!shared.length) continue;
        witness = new Set(shared);
        members.push(problem);
        grouped.add(problem.id);
      }
      addAlignmentGroup(alignments, members);
    }
    const start = directional.find(item => item.domain === startDomain && !grouped.has(item.id));
    const curve = directional.find(item => item.domain === curveDomain && !grouped.has(item.id));
    const shape = directional.find(item => item.domain === 'shotIntentionMismatch' && !grouped.has(item.id));
    if (start && curve && sharesRoute(start, curve)) {
      const group = [start, curve];
      if (shape) {
        const curveWitness = new Set(intentionWitness(shape, curve, rows));
        if (intentionWitness(shape, start, rows).some(id => curveWitness.has(id))) group.push(shape);
      }
      addAlignmentGroup(alignments, group);
    } else if (shape) {
      // A categorical mismatch can share an objective with one evidenced
      // route. Independent routes remain separate.
      const related = [start, curve].find(item => item && intentionWitness(shape, item, rows).length);
      if (related) addAlignmentGroup(alignments, [shape, related]);
    }

    const carry = problems.find(item => item.domain === 'carryConsistency');
    const flight = problems.find(item => item.findings?.some(finding => finding.kind === 'DRIVER_BALL_FLIGHT_EFFICIENCY'));
    if (carry && flight) {
      const short = sorted(carry.impactProxy.entries.filter(entry => entry.ratio > 1 && entry.signed < 0).map(entry => entry.shotId));
      if (short.length && JSON.stringify(short) === JSON.stringify(flight.shotIds)) {
        addAlignmentGroup(alignments, [carry, flight]);
      }
    }
  }

  function assessmentInputs(clubs, decision, settings, detected) {
    const problems = [], assessmentCoverage = [];
    const observations = decision.observations ?? [];
    for (const { club, rows, official } of clubs) {
      const detection = detected.find(item => item.club === club);
      const assessedClub = decision.clubs.find(group => group.club === club)?.assessments ?? {};
      for (const [dimension, assessment] of Object.entries({
        carry: official.consistency.carry, landing: official.accuracy,
        shape: official.goalMatch, height: assessedClub.heightGoal,
      })) {
        const id = club + ':' + dimension;
        const observation = observations.find(item => item.id === id);
        const formal = decision.findings.filter(item => item.club === club && item.dimension === dimension);
        const formalTypes = precedence.filter(type => formal.some(item => item.type === type));
        const common = { id, club, domain: dimensions[dimension], type: formalTypes[0] ?? null, formalTypes,
          assessment, observation, intentionRelevant: observation?.explicitGoal === true };
        if (dimension === 'carry' || dimension === 'landing') {
          const series = distanceSeries(dimension, rows, assessment ?? {}, settings.carryFraction, settings.landingFraction);
          assessmentCoverage.push({ id, club, domain: common.domain, assessment, status: series.assessed ? 'ASSESSED' : 'INSUFFICIENT_DATA',
            evaluable: series.readings.length, minimum: series.minimum });
          if (!series.assessed) continue;
          const affected = series.entries.filter(entry => entry.ratio > 1);
          const shotIds = sorted(affected.map(entry => entry.shotId));
          const identities = sorted(series.entries.map(entry => entry.shotId));
          const impactProxy = { value: mean(series.entries.map(entry => entry.excessYd)), unit: 'yd',
            scope: JSON.stringify([club, identities]), metric: dimension, entries: series.entries };
          if (dimension === 'landing' && shotIds.length) {
            detection.problems.push({ id: club + ':LANDING_ACCURACY', club, category: 'directional', kind: 'LANDING_ACCURACY',
              dimension, type: common.type, shotIds, assessment, evidence: { ...detection.landingEvidence, deviations: affected } });
          }
          problems.push({ ...common, established: true, impactEstablished: true, minimum: series.minimum, shotIds,
            findings: detection.problems.filter(item => item.dimension === dimension && item.kind !== 'LANDING_DIRECTION_INCONSISTENCY'),
            ratios: series.entries.map(({ shotId, ratio }) => ({ shotId, ratio })), impactProxy });
          continue;
        }
        if (!assessment || assessment.status === 'not_requested') continue;
        const insufficient = ['insufficient_data', 'INSUFFICIENT_DATA', 'ANGULAR_ONLY'].includes(assessment.status);
        assessmentCoverage.push({ id, club, domain: common.domain, assessment, status: insufficient ? 'INSUFFICIENT_DATA' : 'ASSESSED' });
        if (assessment.status === 'mismatch' || dimension === 'height' && observation?.eligibleForPriority) {
          const shotIds = observation?.shotIds ?? (assessment.missIndices ?? []).map(index => rows[index]?.id).filter(Boolean);
          const affected = new Set(shotIds);
          const deviations = rows.filter(row => affected.has(row.id)).map(row => {
            if (dimension === 'height' && row.heightBand && trusted(row, 'apex')) {
              const [low, high] = row.heightBand;
              const below = assessment.target !== 'low' && row.apex < (assessment.target === 'high' ? high : low);
              const above = assessment.target !== 'high' && row.apex > (assessment.target === 'low' ? low : high);
              const edge = below ? (assessment.target === 'high' ? high : low) : (assessment.target === 'low' ? low : high);
              return { shotId: row.id, apex: row.apex, heightBand: row.heightBand, unit: 'ft',
                adverseDeviation: below || above ? Math.abs(row.apex - edge) : 0 };
            }
            return { shotId: row.id, shape: row.pattern?.shape, launchDirection: row.launch_dir, spinAxis: row.spin_axis, unit: 'deg' };
          });
          problems.push({ ...common, established: true, shotIds: sorted(shotIds), findings: [...formal, ...detection.problems.filter(item => dimension === 'height'
            ? item.dimension === 'height' && item.kind !== 'APEX_INCONSISTENCY'
            : ['SHOT_SHAPE_INTENTION_MISMATCH', 'CURVE_INTENTION_MISMATCH', 'START_LINE_INTENTION_MISMATCH', 'START_LINE_PATTERN'].includes(item.kind))],
          deviations });
        }
      }
    }
    return { problems, assessmentCoverage, alignments: [] };
  }

  function appendDetectedProblems(input, clubs, detected, measured, settings) {
    const comparableRoutes = [];
    for (const { club, problems } of detected) {
      const { rows } = clubs.find(item => item.club === club);
      for (const [dimension, domain, field, kinds, key = domain] of [
        ['start', startDomain, 'launch_dir', ['START_LINE_INCONSISTENCY']],
        ['curve', curveDomain, null, ['CURVE_DIRECTION_INCONSISTENCY', 'CURVE_MAGNITUDE_INCONSISTENCY']],
        ['landing', landingSpreadDomain, 'offline', ['LANDING_DIRECTION_INCONSISTENCY']],
        ['height', 'apexConsistency', null, ['APEX_INCONSISTENCY']],
        ['distanceEfficiency', 'distanceEfficiency', null, ['DRIVER_BALL_FLIGHT_EFFICIENCY']],
        ['distanceEfficiency', 'distanceEfficiency', null, ['DRIVER_ENERGY_TRANSFER'], 'energyTransfer'],
      ]) {
        const records = problems.filter(item => kinds.includes(item.kind));
        if (!records.length) continue;
        const id = club + ':' + key;
        const { type, assessment } = records[0];
        const ratios = field ? meanBandSeries(rows, measured, field, assessment)
          : key === 'energyTransfer' ? energyRatios(assessment) : key === 'distanceEfficiency' ? flightRatios(assessment) : null;
        const deviations = ratios?.filter(entry => entry.ratio > 1) ?? [];
        const shotIds = sorted([...records.flatMap(item => item.shotIds), ...deviations.map(entry => entry.shotId)]);
        let assessmentMateriality;
        let impactEstablished = deviations.length > 0;
        if (key === 'distanceEfficiency') impactEstablished = assessment.status === 'REPEATED_COMPARABLE_CARRY_SHORTFALL';
        if (domain === curveDomain) {
          for (const record of records) {
            const result = curveMateriality(record);
            record.evidence.materiality = result;
            if (result && (!assessmentMateriality || result.ratio > assessmentMateriality.ratio
              || result.ratio === assessmentMateriality.ratio && result.source === 'DIRECT_CURVE')) {
              assessmentMateriality = result;
            }
          }
          // Tracked movement measures curve directly. A proxy-only problem
          // can be selected with its aligned, measured landing consequence.
          impactEstablished = assessmentMateriality?.source === 'DIRECT_CURVE';
        } else if (domain === 'apexConsistency') {
          assessmentMateriality = sessionMateriality('APEX_TOTAL_RANGE', records[0].evidence.rangeRatio,
            assessment.observedRange, assessment.tolerance, 'ft');
          const confirmed = window.ShotModel.evaluateConsistency(rows.map(row =>
            measured.get(row.id)?.readings.apex?.value), {
            method: 'TOTAL_RANGE', minimum: assessment.minimum, tolerance: assessment.tolerance,
          });
          impactEstablished = confirmed.status === 'FAIL' && confirmed.observedRange === assessment.observedRange;
        }
        const comparison = records.map(item => item.evidence.comparison).find(item => finite(item?.launchGap) && finite(item.spinGap));
        const observation = comparison ? { id, club, dimension, shotIds,
          details: { evidence: comparison, eligible: shotIds.length } } : undefined;
        input.problems.push({ id, club, domain, type, formalTypes: sorted(records.map(item => item.type).filter(Boolean)),
          established: true, shotIds, assessment, observation, findings: records, intentionRelevant: false,
          ratios, assessmentMateriality, minimum: key === 'energyTransfer' ? settings.minimum ?? window.ShotModel.CONSISTENCY_RULES.minimum
            : assessment.minimum, impactEstablished });
        if (observation) comparableRoutes.push(observation);
      }
      alignProblems(input.problems.filter(item => item.club === club), new Map(rows.map(row => [row.id, row])), input.alignments);
    }
    return comparableRoutes;
  }

  function supportedBenefits(problems, links) {
    const comparisonKey = link => JSON.stringify([link.affectedId, link.baselineId]);
    return problems.map(problem => {
      const benefits = sorted((links[problem.id] ?? []).flatMap(a => problems.flatMap(other => {
        if (other.id === problem.id || other.domain === problem.domain || !a.affectedId || !a.baselineId) return [];
        return (links[other.id] ?? []).some(b => a.direction === b.direction && a.factor === b.factor
          && comparisonKey(a) === comparisonKey(b)) ? [other.id] : [];
      })));
      return { ...problem, benefits };
    });
  }

  function decideSession({ clubs, decision, settings, handedness, benefitContexts = [], clubCategoryFor, ...options }) {
    const shots = ['left', 'right'].includes(handedness)
      ? window.PriorityCsv.physicsShots(clubs, handedness, benefitContexts, clubCategoryFor) : [];
    const measurements = shots.length ? window.PhysicsReverseInference.analyze({ shots }).observations : [];
    const observed = new Map(measurements.map(shot => [shot.shotId, shot]));
    const ballFlight = clubs.map(club => window.ShotModel.assessBallFlight(club, observed, window.Phase3A.lateralEvidence));
    const detected = clubs.map((club, i) => window.Phase3A.detectProblems(club,
      decision.clubs.find(item => item.club === club.club), ballFlight[i], observed, settings));
    const input = assessmentInputs(clubs, decision, settings, detected);
    const comparableRoutes = appendDetectedProblems(input, clubs, detected, observed, settings);
    const links = benefitContexts.length && new Set(input.problems.map(problem => problem.domain)).size > 1
      ? window.PriorityBenefits.evaluate({ ...decision,
        priorities: [...decision.observations.filter(item => item.eligibleForPriority && input.problems.some(problem => problem.id === item.id)),
          ...comparableRoutes],
      }, benefitContexts) : {};
    const result = window.PriorityDecision.decide({ ...options, ...input, problems: supportedBenefits(input.problems, links),
      intention: settings.intent?.shape || settings.intent?.height ? { mode: 'explicit' } : { mode: 'normal' },
      alignments: [...input.alignments, ...(options.alignments ?? [])],
    });
    return { ...result, physicsInputs: shots, formalFindings: decision.findings, measurements, ballFlight, detected };
  }

  window.PrioritySession = Object.freeze({ decideSession });
})();
