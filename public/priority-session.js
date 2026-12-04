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

  function observationLinks(a, b) {
    if (a.club !== b.club) return false;
    const landing = a.dimension === 'landing' ? a : b.dimension === 'landing' ? b : null;
    const other = landing === a ? b : a;
    if (!landing || !['start', 'curve', 'shape'].includes(other.dimension)) return false;
    const misses = new Map((landing.details.misses ?? []).map(miss => [miss.id, miss.side]));
    const wings = other.details.evidence?.wings?.map(wing => wing.map(row => row.id));
    if (wings) {
      return landing.shotIds.every(id => wings.some(wing => wing.includes(id)))
        && wings.some(wing => wing.every(id => misses.has(id)));
    }
    return other.shotIds.length > 0 && other.shotIds.every(id => {
      const side = other.details.misses?.find(miss => miss.id === id)?.side ?? other.details.directions?.[id];
      return !!side && misses.get(id) === side;
    });
  }

  function alignObservations(observations) {
    return observations.flatMap((a, index) => observations.slice(index + 1).flatMap(b => {
      const shape = a.dimension === 'shape' ? a : b.dimension === 'shape' ? b : null;
      const other = shape === a ? b : a;
      const straightAlias = a.club === b.club && shape?.details.target === 'Straight' && ['start', 'curve'].includes(other.dimension)
        && other.shotIds.length && other.shotIds.every(id => shape.details.directions?.[id] != null
          && shape.details.directions[id] === other.details.misses?.find(row => row.id === id)?.side);
      return observationLinks(a, b) || straightAlias ? [{ a: a.id, b: b.id, reason: 'ALIGNED_OBJECTIVE' }] : [];
    }));
  }

  function assessmentInputs(clubs, decision, settings) {
    const problems = [], assessmentCoverage = [];
    const observations = decision.observations ?? [];
    for (const { club, rows, official } of clubs) {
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
          problems.push({ ...common, established: true, impactEstablished: true, minimum: series.minimum, shotIds,
            ratios: series.entries.map(({ shotId, ratio }) => ({ shotId, ratio })), impactProxy });
          continue;
        }
        if (!assessment || assessment.status === 'not_requested') continue;
        const insufficient = ['insufficient_data', 'INSUFFICIENT_DATA', 'ANGULAR_ONLY'].includes(assessment.status);
        assessmentCoverage.push({ id, club, domain: common.domain, assessment, status: insufficient ? 'INSUFFICIENT_DATA' : 'ASSESSED' });
        if (assessment.status === 'mismatch' || assessment.status === 'MEANINGFUL_VARIATION'
          || dimension === 'height' && observation?.eligibleForPriority) {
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
          problems.push({ ...common, established: true, shotIds: sorted(shotIds), findings: formal, deviations });
        }
      }
    }
    return { problems, assessmentCoverage, alignments: alignObservations(observations) };
  }

  function appendDetectedProblems(input, observations, detected) {
    const extra = [];
    for (const { club, problems } of detected) {
      const curve = problems.filter(item => ['CURVE_DIRECTION_INCONSISTENCY', 'CURVE_MAGNITUDE_INCONSISTENCY'].includes(item.kind));
      const start = problems.find(item => item.kind === 'START_LINE_INCONSISTENCY');
      const wingsKey = comparison => comparison && JSON.stringify(comparison.wings.map(wing => sorted(wing.map(row => row.id))).sort());
      const sameRoute = start?.evidence.comparison && curve.some(item =>
        wingsKey(item.evidence.comparison) === wingsKey(start.evidence.comparison));
      const landingHasAccuracyProblem = input.problems.find(item => item.id === club + ':landing')?.shotIds.length > 0;
      for (const [dimension, domain, records] of [
        ['start', 'startLineConsistency', start && !sameRoute ? [start] : []],
        ['curve', 'curveConsistency', curve],
        ['landing', 'landingDirectionConsistency', landingHasAccuracyProblem ? [] : problems.filter(item => item.kind === 'LANDING_DIRECTION_INCONSISTENCY')],
        ['height', 'apexConsistency', problems.filter(item => item.kind === 'APEX_INCONSISTENCY'
          && !input.problems.some(candidate => candidate.id === club + ':height'))],
        ['distanceEfficiency', 'distanceEfficiency', problems.filter(item => item.dimension === 'distanceEfficiency')],
      ]) {
        if (!records.length) continue;
        const id = club + ':' + domain;
        const shotIds = sorted(records.flatMap(item => item.shotIds));
        const { type, assessment } = records[0];
        const comparison = records.find(item => item.evidence.comparison)?.evidence.comparison;
        const observation = comparison ? { id, club, dimension, shotIds,
          details: { evidence: comparison, eligible: shotIds.length } } : undefined;
        input.problems.push({ id, club, domain, type, formalTypes: sorted(records.map(item => item.type).filter(Boolean)),
          established: true, shotIds, assessment, observation, findings: records, intentionRelevant: false });
        if (observation) extra.push(observation);
      }
    }
    // One route may support the same landing problem. Multiple independently
    // sampled routes stay visible as evidence rather than claiming one cause.
    const related = new Set();
    for (const observation of extra) {
      const landing = observations.find(item => observationLinks(observation, item));
      if (!landing || related.has(landing.id)) continue;
      related.add(landing.id);
      input.alignments.push({ a: observation.id, b: landing.id, reason: 'ALIGNED_OBJECTIVE' });
    }
    return extra.filter(item => finite(item.details.evidence.launchGap) && finite(item.details.evidence.spinGap));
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
    const input = assessmentInputs(clubs, decision, settings);
    const comparableRoutes = appendDetectedProblems(input, decision.observations, detected);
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
