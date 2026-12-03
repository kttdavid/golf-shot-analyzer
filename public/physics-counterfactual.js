/* Standalone counterfactuals. The production analysis does not load this module. */
(() => {
  const RAD = Math.PI / 180;
  const EPS = 64 * Number.EPSILON;
  const lengthScales = { mm: 1 / 25.4, cm: 1 / 2.54, m: 1 / 0.0254, in: 1, ft: 12, yd: 36 };
  const lengths = ['swingRadius', 'lowPointDistance'];
  const yaw = ['clubPath', 'faceAngle', 'swingDirection'];
  const delivery = ['clubPath', 'attackAngle', 'faceAngle', 'dynamicLoft'];
  const dPlaneOutputs = ['spinLoft', 'dPlaneTilt'];
  const tangent = ['clubPath', 'attackAngle', 'phase', 'lowPointDistance'];
  const velocityOutputs = ['velocityRight', 'velocityForward', 'velocityUp'];
  const geometryInputs = ['swingDirection', 'swingPlane', 'swingRadius'];
  const anchorMethods = {
    phase: 'forward', attackAngle: 'fromAttackAngle', clubPath: 'fromClubPath', lowPointDistance: 'fromLowPointDistance',
  };
  const object = value => value != null && typeof value === 'object' && !Array.isArray(value);
  const finite = Number.isFinite;
  const unique = values => [...new Set(values)].sort();
  const unit = field => lengths.includes(field) ? 'in'
    : field === 'clubSpeed' || velocityOutputs.includes(field) ? 'mph' : 'deg';

  function wrap(value) {
    const angle = value % 360;
    return angle >= 180 ? angle - 360 : angle < -180 ? angle + 360 : angle === 0 ? 0 : angle;
  }

  const normalize = (field, value) => yaw.includes(field) ? wrap(value) : value;
  const difference = (field, before, after) => normalize(field, after - before);
  const close = (field, a, b) =>
    Math.abs(difference(field, a, b)) <= EPS * Math.max(1, Math.abs(a), Math.abs(b));

  function valid(field, value) {
    if (!finite(value)) return false;
    if (field === 'swingPlane') return value > 0 && value <= 90;
    if (['clubSpeed', 'swingRadius'].includes(field)) return value > 0;
    return !['attackAngle', 'dynamicLoft', 'phase'].includes(field) || Math.abs(value) <= 90;
  }

  function numericReading(field, reading) {
    const { value, reported } = reading ?? {};
    if (value == null) return null;
    const convention = field === 'clubPath' ? 'target_line_yaw' : field === 'attackAngle' ? 'impact_elevation' : null;
    if (convention && reported.convention != null && reported.convention !== convention) return null;
    const result = lengths.includes(field) ? value * lengthScales[reported.unit] : value;
    return valid(field, result) ? result : null;
  }

  function buildPlan(scenario) {
    const { model, anchor, change, assume = {}, hold = [], baselineRange, includeDPlane } = scenario;
    if (!object(change) || typeof change.field !== 'string' || Object.hasOwn(change, 'to') === Object.hasOwn(change, 'by')
      || !Object.keys(change).every(key => ['field', 'to', 'by'].includes(key))
      || !finite(change.to ?? change.by) || !object(assume) || !Array.isArray(hold)
      || Object.hasOwn(scenario, 'includeDPlane') && typeof includeDPlane !== 'boolean') return { error: 'INVALID_SCENARIO' };
    const changed = change.field;
    let inputs, recalculated, required;
    if (model === 'dPlane') {
      inputs = required = delivery;
      recalculated = dPlaneOutputs;
    } else if (model === 'clubheadVelocity') {
      inputs = required = ['clubPath', 'attackAngle', 'clubSpeed'];
      recalculated = velocityOutputs;
    } else if (model === 'swingGeometry' && Object.hasOwn(anchorMethods, anchor)) {
      inputs = [...geometryInputs, anchor, ...(includeDPlane ? ['faceAngle', 'dynamicLoft'] : [])];
      required = inputs.filter(field => (field !== 'swingRadius' || anchor === 'lowPointDistance' || field === changed)
        && (!includeDPlane || !['faceAngle', 'dynamicLoft'].includes(field)));
      recalculated = [...tangent.filter(field => field !== anchor), ...(includeDPlane ? dPlaneOutputs : [])];
    } else return { error: 'INVALID_MODEL_OR_ANCHOR' };
    if (model !== 'swingGeometry' && (anchor != null || includeDPlane)) return { error: 'CONFLICTING_CONSTRAINTS' };
    if (!inputs.includes(changed)) {
      return { error: recalculated.includes(changed) ? 'CONFLICTING_CONSTRAINTS' : 'UNMODELED_CHANGE' };
    }
    const fixed = inputs.filter(field => field !== changed);
    if (!hold.every(field => fixed.includes(field)) || !Object.keys(assume).every(field => inputs.includes(field))) {
      return { error: 'CONFLICTING_CONSTRAINTS' };
    }
    if (Object.entries(assume).some(([field, value]) => !valid(field, value))
      || Object.hasOwn(change, 'to') && !valid(changed, change.to)) return { error: 'INFEASIBLE_INPUT' };
    if (baselineRange != null) {
      if (!object(baselineRange) || !inputs.includes(baselineRange.field) || !Array.isArray(baselineRange.interval)
        || baselineRange.interval.length !== 2
        || !baselineRange.interval.every(value => valid(baselineRange.field, value))
        || baselineRange.interval[0] > baselineRange.interval[1]
        || yaw.includes(baselineRange.field) && baselineRange.interval[1] - baselineRange.interval[0] > 360) {
        return { error: 'INVALID_BASELINE_RANGE' };
      }
      if (Object.hasOwn(assume, baselineRange.field) || scenario.geometryConstraintId != null) {
        return { error: 'CONFLICTING_CONSTRAINTS' };
      }
    }
    return { model, anchor: anchor ?? null, changed, fixed, recalculated, inputs, required, includeDPlane: includeDPlane === true };
  }

  function evaluateDPlane(values, shot) {
    const faceReferences = [shot.faceReference, ...['faceAngle', 'dynamicLoft']
      .map(field => shot.measurements?.[field]?.faceReference)].filter(value => value === 'local' || value === 'center');
    if (new Set(faceReferences).size > 1) return {
      status: 'CONFLICTING_FACE_REFERENCE', reasonCodes: ['FACE_ANGLES_MUST_SHARE_A_REFERENCE'],
      values: { spinLoft: null, dPlaneTilt: null },
    };
    const result = window.PhysicsDPlane.calculate({ ...values, faceReference: shot.faceReference ?? 'unknown' });
    const validLoft = ['OK', 'NEAR_ZERO_SPIN_LOFT'].includes(result.status)
      || result.reasonCodes.includes('PARALLEL_INPUT_VECTORS');
    return {
      status: result.status, reasonCodes: result.reasonCodes, assumptions: result.assumptions,
      values: { spinLoft: validLoft ? result.spinLoftDegrees : null,
        dPlaneTilt: result.status === 'OK' ? result.dPlaneTiltDegrees : null },
    };
  }

  function evaluate(values, plan, shot) {
    const missing = plan.required.filter(field => values[field] == null);
    if (missing.length) return { status: 'INSUFFICIENT_DATA', reasonCodes: missing.map(field => 'MISSING:' + field), solutions: [] };
    if (plan.model === 'dPlane') {
      const result = evaluateDPlane(values, shot);
      return { status: result.status, reasonCodes: result.reasonCodes, assumptions: result.assumptions,
        solutions: Object.values(result.values).some(finite) ? [{ values: result.values }] : [] };
    }
    if (plan.model === 'clubheadVelocity') {
      const { clubSpeed, clubPath, attackAngle } = values;
      const horizontal = clubSpeed * Math.cos(attackAngle * RAD);
      return { status: 'OK', solutions: [{ values: {
        velocityRight: horizontal * Math.sin(clubPath * RAD),
        velocityForward: horizontal * Math.cos(clubPath * RAD),
        velocityUp: clubSpeed * Math.sin(attackAngle * RAD),
      } }] };
    }
    const result = window.PhysicsSwingGeometry[anchorMethods[plan.anchor]]({
      ...values, handedness: shot.handedness, lengthUnit: 'in',
    });
    return {
      status: result.status, reasonCodes: result.reasonCodes, assumptions: result.conventions,
      solutions: result.solutions.map(solution => {
        const dPlane = plan.includeDPlane ? evaluateDPlane({ ...values, ...solution }, shot) : null;
        const derived = Object.fromEntries(tangent.filter(field => field !== plan.anchor)
          .map(field => [field, solution[field]]));
        return { values: { ...derived, ...dPlane?.values }, dPlane };
      }),
    };
  }

  function responseMetrics(plan, before, after, inputChange) {
    return Object.fromEntries(plan.recalculated.flatMap(field => {
      const baseline = before.values[field], hypothetical = after.values[field];
      if (!finite(baseline) || !finite(hypothetical)) return [];
      const change = difference(field, baseline, hypothetical);
      const slope = !finite(change) || inputChange === 0 ? null : change / inputChange;
      return [[field, { baseline, hypothetical, change: finite(change) ? change : null, unit: unit(field),
        secantSensitivity: finite(slope) ? { value: slope, unit: unit(field) + '/' + unit(plan.changed) } : null }]];
    }));
  }

  function simulate(plan, change, state, shot) {
    const values = Object.fromEntries(plan.inputs.map(field => [field, state[field]?.value ?? null]));
    const prior = values[plan.changed];
    const proposed = change.to ?? (prior == null ? null : prior + change.by);
    const value = finite(proposed) ? normalize(plan.changed, proposed) : null;
    const delta = prior == null || value == null ? null : difference(plan.changed, prior, value);
    const baseline = { ...evaluate(values, plan, shot), inputs: state, provenance: 'baseline_model' };
    const intervention = { field: plan.changed, baseline: prior, hypothetical: value, unit: unit(plan.changed),
      change: finite(delta) ? delta : null };
    const target = proposed == null ? { status: 'MISSING_CHANGE_BASELINE', solutions: [] }
      : !valid(plan.changed, value) ? { status: 'INFEASIBLE_INPUT', solutions: [] }
        : evaluate({ ...values, [plan.changed]: value }, plan, shot);
    const hypothetical = { ...target, inputs: { ...state,
      [plan.changed]: { value, unit: unit(plan.changed), provenance: 'hypothetical_assumption' } },
      provenance: 'counterfactual_model' };
    const unambiguous = baseline.solutions.length === 1 && target.solutions.length === 1;
    const unchanged = intervention.change === 0 && baseline.solutions.length === target.solutions.length;
    const comparisons = intervention.change != null && (unambiguous || unchanged)
      ? baseline.solutions.map((before, index) => ({ baselineIndex: index, hypotheticalIndex: index,
        metrics: responseMetrics(plan, before, target.solutions[index], intervention.change) })) : [];
    return { baseline, hypothetical, intervention, comparisons,
      pairing: unambiguous ? 'UNIQUE_ENDPOINTS' : unchanged && comparisons.length ? 'UNCHANGED_BRANCHES' : 'UNPAIRED' };
  }

  const assumed = (field, value, provenance, details = {}) =>
    ({ value: normalize(field, value), unit: unit(field), provenance, ...details });

  function shotBranches(shot, observation, scenario, plan, supplied = {}) {
    const { readings, inverses } = observation;
    const initial = {};
    for (const field of plan.inputs) {
      const reading = readings[field];
      const value = numericReading(field, reading);
      const assumption = scenario.assume?.[field];
      const conditional = supplied[field];
      if (assumption != null && (value != null && !close(field, value, assumption)
        || conditional && !close(field, conditional.value, assumption))) return { status: 'CONFLICTING_ASSUMPTION', field, branches: [] };
      if (value != null) {
        if (reading.dependencies.cyclic
          || reading.dependencies.fields.some(key => key !== field && [plan.changed, ...plan.recalculated].includes(key))) {
          return { status: 'DEPENDENT_INPUTS', field, dependencies: reading.dependencies, branches: [] };
        }
        initial[field] = { value, unit: unit(field), provenance: reading.reported.provenance, dependencies: reading.dependencies };
      } else if (conditional) initial[field] = conditional;
      else if (assumption != null) initial[field] = assumed(field, assumption, 'baseline_assumption');
    }
    let states = [initial];
    let blockedInverse = false;
    for (const field of plan.inputs.filter(name => !Object.hasOwn(initial, name))) {
      const candidates = inverses.filter(inverse => inverse.factor === field);
      const independent = candidates.filter(inverse => !inverse.dependencies.cyclic && !inverse.dependencies.fields.includes(field));
      blockedInverse ||= candidates.length !== independent.length;
      const alternatives = independent.flatMap(inverse => inverse.alternatives.flatMap(alternative => {
        const value = numericReading(field, { value: alternative.value, reported: { unit: alternative.unit } });
        return value == null ? [] : [assumed(field, value, 'conditional_inverse', {
          method: inverse.method, dependencies: inverse.dependencies,
        })];
      }));
      if (alternatives.length) states = states.flatMap(state => alternatives.map(value => ({ ...state, [field]: value })));
    }
    const branches = states.map(state => simulate(plan, scenario.change, state, shot));
    const feasible = branches.filter(branch => branch.hypothetical.solutions.length);
    const status = feasible.length ? (branches.length > 1 || feasible.some(branch =>
      branch.hypothetical.solutions.length > 1 || branch.baseline.solutions.length > 1)
      ? 'COMPETING_SOLUTIONS' : branchStatus(feasible[0]))
      : blockedInverse ? 'DEPENDENT_INPUTS' : branches[0].hypothetical.status;
    return { status, branches };
  }

  function branchStatus({ baseline, hypothetical }) {
    if (!baseline.solutions.length) return 'HYPOTHETICAL_ONLY';
    return [baseline, hypothetical].every(state => state.status === 'OK'
      && (!state.solutions[0].dPlane || state.solutions[0].dPlane.status === 'OK')) ? 'OK' : 'PARTIAL_RESPONSE';
  }

  function samples([low, high], lowerIncluded = true, upperIncluded = true) {
    if (!finite(low) || !finite(high)) return [];
    return unique([...(lowerIncluded ? [low] : []), low / 2 + high / 2, ...(upperIncluded ? [high] : [])])
      .sort((a, b) => a - b);
  }

  function sharedVariants(shots, specification, bounds) {
    return bounds.solutions.flatMap((solution, segment) =>
      samples(solution.heldInterval, solution.lowerHeldEndpointIncluded, solution.upperHeldEndpointIncluded).map(value => {
        const { range, ...constraint } = specification;
        const pinned = window.PhysicsReverseInference.analyze({ shots, geometryConstraints: [{ ...constraint, value }] })
          .geometryConstraints[0];
        const projections = pinned.solutions.flatMap(item => item.projections);
        const supplied = Object.fromEntries(bounds.shotIds.map(id => {
          const projection = projections.find(item => item.shotId === id);
          const point = Object.fromEntries([...geometryInputs, 'lowPointDistance', 'clubPath'].flatMap(field => {
            const interval = projection?.[field];
            if (!interval?.every(finite) || !close(field, interval[0], interval[1])) return [];
            return [[field, assumed(field, interval[0], 'conditional_geometry', { dependencies: projection.dependencies })]];
          }));
          if (finite(projection?.conditionalAttackAngle)) {
            point.attackAngle = assumed('attackAngle', projection.conditionalAttackAngle, 'conditional_geometry',
              { dependencies: projection.dependencies });
          }
          return [id, point];
        }));
        return { kind: 'SAMPLED_APPROXIMATION', held: bounds.held, value, segment, status: pinned.status, supplied };
      }));
  }

  function summarize(shots) {
    const metrics = new Map();
    for (const shot of shots) {
      if (shot.branches.length !== 1 || shot.branches[0].comparisons.length !== 1) continue;
      for (const [field, metric] of Object.entries(shot.branches[0].comparisons[0].metrics)) {
        if (!finite(metric.change)) continue;
        if (!metrics.has(field)) metrics.set(field, []);
        metrics.get(field).push({ shotId: shot.shotId, ...metric });
      }
    }
    return Object.fromEntries([...metrics].map(([field, rows]) => {
      const deltas = rows.map(row => row.change);
      return [field, { shotIds: rows.map(row => row.shotId), count: rows.length, unit: unit(field),
        minChange: Math.min(...deltas), maxChange: Math.max(...deltas),
        meanChange: deltas.reduce((sum, value) => sum + value / rows.length, 0) }];
    }));
  }

  function affineBounds(plan, baselineRange, variants) {
    if (baselineRange?.field !== plan.changed) return null;
    // At fixed headings velocity is linear in speed. At fixed tangent phase
    // Low Point is linear in radius, provided Low Point is not the phase anchor.
    const fields = plan.model === 'clubheadVelocity' && plan.changed === 'clubSpeed' ? velocityOutputs
      : plan.model === 'swingGeometry' && plan.changed === 'swingRadius' && plan.anchor !== 'lowPointDistance'
        ? ['lowPointDistance'] : [];
    if (!fields.length) return null;
    const first = variants[0].shots, last = variants.at(-1).shots;
    const shots = first.flatMap((shot, index) => {
      const endpoints = [shot, last[index]].map(item => item.branches.length === 1 && item.branches[0].comparisons[0]?.metrics);
      const metrics = Object.fromEntries(fields.flatMap(field => {
        const values = endpoints.map(endpoint => endpoint?.[field]);
        if (!values.every(metric => finite(metric?.change))) return [];
        const interval = key => [Math.min(...values.map(item => item[key])), Math.max(...values.map(item => item[key]))];
        return [[field, { unit: unit(field), baseline: interval('baseline'), hypothetical: interval('hypothetical'),
          change: interval('change') }]];
      }));
      return Object.keys(metrics).length ? [{ shotId: shot.shotId, metrics }] : [];
    });
    return shots.length ? { method: 'EXACT_AFFINE_IN_BASELINE_INPUT', shots } : null;
  }

  function scenarioResult(scenario, shots, observations, shared) {
    if (!object(scenario)) return { status: 'INVALID_SCENARIO', variants: [] };
    const { id, shotIds, baselineRange, geometryConstraintId } = scenario;
    const fail = (status, details = {}) => ({ id, status, ...details, variants: [] });
    const plan = buildPlan(scenario);
    if (plan.error) return fail(plan.error);
    if (!Array.isArray(shotIds) || !shotIds.length || shotIds.some(shotId => !shots.has(shotId))) return fail('UNKNOWN_SHOTS');
    const ids = unique(shotIds);
    const selected = ids.map(shotId => shots.get(shotId));
    let variants = [{ kind: 'MODEL_SCENARIO', supplied: {} }];
    let conditionalDomain = null;
    if (baselineRange) {
      const { field, interval } = baselineRange;
      if (selected.some(shot => numericReading(field, observations.get(shot.id).readings[field]) != null)) {
        return fail('CONFLICTING_ASSUMPTION', { field });
      }
      conditionalDomain = { source: 'declared_baseline_assumption', field, interval, unit: unit(field) };
      variants = samples(interval).map(value => ({ kind: 'SAMPLED_APPROXIMATION', held: field, value,
        supplied: Object.fromEntries(ids.map(shotId => [shotId, { [field]: assumed(field, value, 'baseline_range_sample') }])) }));
    }
    if (geometryConstraintId != null) {
      const entry = shared.get(geometryConstraintId);
      if (!entry || JSON.stringify(entry.bounds.shotIds) !== JSON.stringify(ids)) return fail('INVALID_GEOMETRY_CONSTRAINT');
      conditionalDomain = entry.bounds;
      if (entry.bounds.status !== 'FEASIBLE') return fail(entry.bounds.status, { conditionalDomain });
      variants = sharedVariants(selected, entry.specification, entry.bounds);
      if (!variants.length) return fail('UNSAMPLED_CONDITIONAL_DOMAIN', { conditionalDomain });
    }
    const evaluated = variants.map(({ supplied, ...variant }) => {
      if (variant.status && variant.status !== 'FEASIBLE') return { ...variant, shots: [], summary: {} };
      const results = selected.map(shot => ({ shotId: shot.id,
        ...shotBranches(shot, observations.get(shot.id), scenario, plan, supplied[shot.id]) }));
      return { ...variant, shots: results, summary: summarize(results) };
    });
    const allShots = evaluated.flatMap(variant => variant.shots);
    const anyFeasible = allShots.some(shot => ['OK', 'HYPOTHETICAL_ONLY', 'COMPETING_SOLUTIONS', 'PARTIAL_RESPONSE'].includes(shot.status));
    const statuses = unique(evaluated.flatMap(variant => variant.shots.length
      ? variant.shots.map(shot => shot.status) : [variant.status]));
    return { id, shotIds: ids, plan, conditionalDomain, variants: evaluated,
      responseBounds: affineBounds(plan, baselineRange, evaluated),
      status: statuses.length === 1 ? statuses[0] : anyFeasible ? 'PARTIAL_RESPONSE' : 'NO_COMPLETE_RESPONSE' };
  }

  function solve({ shots = [], scenarios = [], geometryConstraints = [] } = {}) {
    const actual = window.PhysicsReverseInference.analyze({ shots, geometryConstraints });
    const observations = new Map(actual.observations.map(shot => [shot.shotId, shot]));
    const byId = new Map(shots.filter(shot => observations.has(shot.id)).map(shot => [shot.id, shot]));
    const shared = new Map(actual.geometryConstraints.map(bounds => [bounds.id, {
      bounds, specification: geometryConstraints.find(specification => specification.id === bounds.id),
    }]));
    return {
      frame: 'physical', provenance: 'deterministic_counterfactual',
      assumptions: ['The intervention changes one declared input. Fixed inputs are held at their baseline values.',
        'Geometry and velocity describe conditional model states in physical axes. Circular distance uses a constant-radius arc.',
        'Endpoint deltas and secants describe model responses. They do not estimate flight outcomes or identify causes.'],
      observations: actual.observations, duplicateShotIds: actual.duplicateShotIds,
      scenarios: scenarios.map(scenario => scenarioResult(scenario, byId, observations, shared)),
    };
  }

  window.PhysicsCounterfactual = Object.freeze({ solve });
})();
