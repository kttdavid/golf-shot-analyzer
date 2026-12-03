/* Standalone adapter for the existing normalized assessment pipeline. */
(() => {
  const finite = Number.isFinite;
  const sorted = values => [...new Set(values)].sort();
  const mean = values => [...values].sort((a, b) => a - b).reduce((sum, value) => sum + value / values.length, 0);
  const trusted = (row, field) => finite(row[field]) && !row.untrusted?.includes(field) && !row.evidenceUntrusted?.includes(field);
  const factors = { contact: 'centeredness', face_angle: 'faceAngle', path: 'clubPath',
    aoa: 'attackAngle', dyn_loft: 'dynamicLoft', club_speed: 'clubSpeed' };
  const geometry = { low_point: 'lowPointDistance', swing_dir: 'swingDirection',
    swing_plane: 'swingPlane', swing_radius: 'swingRadius' };
  const dimensions = { carry: 'carryConsistency', landing: 'landingAccuracy', repeatability: 'ballFlightRepeatability',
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
    if (!landing || !['start', 'curve', 'shape', 'repeatability'].includes(other.dimension)) return false;
    const misses = new Map((landing.details.misses ?? []).map(miss => [miss.id, miss.side]));
    if (other.dimension === 'repeatability') {
      const wings = other.details.evidence?.wings?.map(wing => wing.map(row => row.id));
      return !!wings && landing.shotIds.every(id => wings.some(wing => wing.includes(id)))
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
    const problems = [], assessmentCoverage = [], directions = [];
    const observations = decision.observations ?? [];
    for (const { club, rows, official } of clubs) {
      const assessedClub = decision.clubs.find(group => group.club === club)?.assessments ?? {};
      for (const [dimension, assessment] of Object.entries({
        carry: official.consistency.carry, landing: official.accuracy, repeatability: assessedClub.ballFlightConsistency,
        shape: official.goalMatch, height: assessedClub.heightGoal,
      })) {
        const id = club + ':' + dimension;
        const observation = observations.find(item => item.id === id);
        const formal = decision.findings.filter(item => item.club === club && item.dimension === dimension);
        const formalTypes = precedence.filter(type => formal.some(item => item.type === type));
        const common = { id, domain: dimensions[dimension], type: formalTypes[0] ?? null, formalTypes,
          assessment, observation, intentionRelevant: observation?.explicitGoal === true };
        if (dimension === 'carry' || dimension === 'landing') {
          const series = distanceSeries(dimension, rows, assessment ?? {}, settings.carryFraction, settings.landingFraction);
          assessmentCoverage.push({ id, assessment, status: series.assessed ? 'ASSESSED' : 'INSUFFICIENT_DATA',
            evaluable: series.readings.length, minimum: series.minimum });
          if (!series.assessed) continue;
          const affected = series.entries.filter(entry => entry.ratio > 1);
          const shotIds = sorted(affected.map(entry => entry.shotId));
          const identities = sorted(series.entries.map(entry => entry.shotId));
          const impactProxy = { value: mean(series.entries.map(entry => entry.excessYd)), unit: 'yd',
            scope: JSON.stringify([club, identities]), metric: dimension, entries: series.entries };
          problems.push({ ...common, established: true, impactEstablished: true, minimum: series.minimum, shotIds,
            ratios: series.entries.map(({ shotId, ratio }) => ({ shotId, ratio })), impactProxy });
          for (const direction of [-1, 1]) {
            const ids = affected.filter(row => Math.sign(row.signed) === direction).map(row => row.shotId);
            if (!ids.length) continue;
            // Use existing outcome-specific peer IDs without asserting experimental control.
            const referenceShotIds = (observation?.details.baselineIds?.length ? observation.details.baselineIds
              : series.entries.filter(row => row.ratio <= 1).map(row => row.shotId)).filter(id => !shotIds.includes(id));
            directions.push({ id, metric: dimension === 'carry' ? 'carry' : 'offline', direction, shotIds: ids, referenceShotIds });
          }
          continue;
        }
        if (!assessment || assessment.status === 'not_requested') continue;
        const insufficient = ['insufficient_data', 'INSUFFICIENT_DATA', 'ANGULAR_ONLY'].includes(assessment.status);
        assessmentCoverage.push({ id, assessment, status: insufficient ? 'INSUFFICIENT_DATA' : 'ASSESSED' });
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
    return { problems, assessmentCoverage, directions, alignments: alignObservations(observations) };
  }

  const measurementFields = {
    carry: ['carry', 'yd'], offline: ['offline', 'yd'], launch_dir: ['launchDirection', 'deg'], spin_axis: ['spinAxis', 'deg'],
    apex: ['apex', 'ft'], launch: ['launchAngle', 'deg'], spin: ['spinRate', 'rpm'], ball_speed: ['ballSpeed', 'mph'],
    club_speed: ['clubSpeed', 'mph'], path: ['clubPath', 'deg', 'target_line_yaw'],
    aoa: ['attackAngle', 'deg', 'impact_elevation'], face_angle: ['faceAngle', 'deg'], dyn_loft: ['dynamicLoft', 'deg'],
    impact_offset: ['strikeOffset', 'mm'], impact_height: ['strikeHeight', 'mm'],
    swing_dir: ['swingDirection', 'deg'], swing_plane: ['swingPlane', 'deg'], swing_radius: ['swingRadius', 'in'],
  };

  function physicsShots(clubs, handedness) {
    return clubs.flatMap(({ club, rows }) => rows.map(row => ({
      id: row.id, club, clubId: club, handedness, frame: 'app_normalized', faceReference: row.faceReference ?? 'unknown',
      measurements: Object.fromEntries(Object.entries(measurementFields).flatMap(([field, [key, unit, convention]]) => {
        if (!trusted(row, field)) return [];
        // Existing normalized values do not themselves establish an independent
        // device channel. Retain the observations without fabricating provenance.
        return [[key, { value: row[field], unit, convention, provenance: 'unknown' }]];
      })),
    })));
  }

  function interpreted(technical, problems) {
    const factorContexts = [], scenarios = [], linked = [];
    for (const problem of problems) {
      const item = technical[problem.id];
      if (!item) continue;
      const selected = (item.recommendations ?? []).filter(rec => rec.kind === 'COMPARISON_SUPPORTED' && !rec.provisional);
      for (const candidate of item.factors ?? []) {
        const { factor } = candidate;
        const id = factors[factor];
        const recommendation = selected.find(rec => rec.factor === factor);
        const associated = item.supported?.includes(factor) && !candidate.opposed;
        if (!id || (!associated && !candidate.opposed)) continue;
        const relevant = associated && !item.incompatibleLaunch?.length;
        const directions = recommendation?.example?.readings?.flatMap(reading =>
          recommendation.references?.some(ref => ref.field === reading.field) && finite(reading.baseline) && finite(reading.affected)
            ? [{ field: reading.field, sign: Math.sign(reading.baseline - reading.affected) }] : []) ?? [];
        factorContexts.push({ priorityId: problem.id, factor: id, physicallyPossible: true, relevant, directions,
          alignment: candidate.opposed ? 'conflicting' : recommendation ? 'aligned' : 'unresolved',
          potentialImpact: recommendation ? 'supported' : 'unresolved',
          associationSupported: relevant, isolated: relevant && item.primary?.factor === factor,
          source: 'PHASE_3B', evidence: candidate });
        if (!relevant || !recommendation) continue;
        linked.push({ problem, recommendation });
        if (recommendation.direction === 'STABILIZE') continue;
        const { example, references } = recommendation;
        if (candidate.method !== 'RELATIVE' || !problem.shotIds.includes(example?.affectedId)
          || !example?.baselineId || problem.shotIds.includes(example.baselineId)) continue;
        const bound = references?.find(value => factors[value.field] === id);
        const reading = example.readings?.find(value => factors[value.field] === id);
        if (!bound || !finite(reading?.baseline) || reading.baseline < bound.min || reading.baseline > bound.max) continue;
        const model = id === 'clubSpeed' ? 'clubheadVelocity' : id === 'centeredness' ? null : 'dPlane';
        if (!model) continue;
        scenarios.push({ id: [problem.id, id].join(':'), model, shotIds: [example.affectedId],
          change: { field: id, to: reading.baseline }, referenceId: example.baselineId,
          source: 'PHASE_3B_MATCHED_PEER' });
      }
      for (const clue of item.geometry ?? []) {
        if (geometry[clue.field]) factorContexts.push({ priorityId: problem.id, factor: geometry[clue.field],
          relevant: true, physicallyPossible: true, associationSupported: true, source: 'PHASE_3B_GEOMETRY', evidence: clue });
      }
    }
    return { factorContexts, scenarios, linked };
  }

  function supportedBenefits(problems, links) {
    // A shared, corroborated direction and the same recorded comparison can
    // connect benefits. A shared factor name alone does not establish alignment.
    const comparisonKey = rec => JSON.stringify([rec.example?.affectedId, rec.example?.baselineId]);
    const measurable = rec => ['INCREASE', 'DECREASE'].includes(rec.direction);
    return problems.map(problem => {
      const own = links.filter(link => link.problem === problem && measurable(link.recommendation));
      const benefits = sorted(own.flatMap(({ recommendation: a }) => links.flatMap(({ problem: other, recommendation: b }) => {
        if (other.id === problem.id || other.domain === problem.domain || a.direction !== b.direction || a.factor !== b.factor
          || !a.example?.affectedId || !a.example?.baselineId || comparisonKey(a) !== comparisonKey(b)) return [];
        return [other.id];
      })));
      return { ...problem, benefits };
    });
  }

  function decideSession({ clubs, decision, settings, handedness, phase3bContexts, physics, ...options }) {
    const input = assessmentInputs(clubs, decision, settings);
    const technical = phase3bContexts?.length ? window.Phase3B.evaluate({
      ...decision, priorities: decision.observations.filter(item => item.eligibleForPriority),
    }, phase3bContexts) : {};
    const evidence = interpreted(technical, input.problems);
    const mirror = handedness === 'left' ? -1 : 1;
    const shots = physics?.shots ?? (['left', 'right'].includes(handedness) ? physicsShots(clubs, handedness) : []);
    const shotIds = new Set(shots.map(shot => shot.id));
    // Existing recommendations in app-normalized yaw are converted exactly once.
    const yaw = new Set(['faceAngle', 'clubPath']);
    const scenarios = evidence.scenarios.filter(scenario => shotIds.has(scenario.referenceId) && shotIds.has(scenario.shotIds[0]))
      .map(scenario => ({ ...scenario, change: { ...scenario.change,
        to: yaw.has(scenario.change.field) ? mirror * scenario.change.to : scenario.change.to } }));
    const result = window.PriorityDecision.decide({ ...options, ...input, problems: supportedBenefits(input.problems, evidence.linked),
      intention: settings.intent?.shape || settings.intent?.height ? { mode: 'explicit' } : { mode: 'normal' },
      alignments: [...input.alignments, ...(options.alignments ?? [])],
      factorContexts: [...evidence.factorContexts, ...(options.factorContexts ?? [])],
      physics: shots.length ? { ...physics, shots,
        problems: physics?.problems ?? input.directions.map(problem => ({ ...problem,
          direction: problem.metric === 'offline' ? mirror * problem.direction : problem.direction })),
        scenarios: [...scenarios, ...(physics?.scenarios ?? [])],
      } : undefined });
    return { ...result, formalFindings: decision.findings, technicalAssessments: technical, interventionReferences: scenarios };
  }

  window.PrioritySession = Object.freeze({ decideSession });
})();
