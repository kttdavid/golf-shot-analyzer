/* Standalone reverse inference. Evidence is reported separately from performance priorities. */
(() => {
  const RAD = Math.PI / 180;
  const EPS = 64 * Number.EPSILON;
  const AFTER = 'target_forward_projection_positive_after_impact';
  const delivery = ['clubPath', 'faceAngle', 'attackAngle', 'dynamicLoft'];
  const geometry = ['swingDirection', 'swingPlane', 'swingRadius', 'lowPointDistance'];
  const provenanceKinds = ['measured', 'calculated_by_device', 'derived_by_app', 'unknown'];
  const horizontal = ['clubPath', 'faceAngle', 'launchDirection', 'spinAxis', 'dPlaneTilt', 'swingDirection', 'offline'];
  const units = {
    clubPath: 'deg', faceAngle: 'deg', attackAngle: 'deg', dynamicLoft: 'deg', dynamicLie: 'deg', spinLoft: 'deg',
    faceToPath: 'deg', launchDirection: 'deg', launchAngle: 'deg', spinAxis: 'deg', dPlaneTilt: 'deg',
    swingDirection: 'deg', swingPlane: 'deg', phase: 'deg', strikeOffset: 'mm', strikeHeight: 'mm',
    clubSpeed: 'mph', ballSpeed: 'mph', spinRate: 'rpm', carry: 'yd', offline: 'yd', apex: 'ft', smashFactor: 'ratio',
  };
  const lengthUnits = ['mm', 'cm', 'm', 'in', 'ft', 'yd'];
  const compareText = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const unique = values => [...new Set(values)].sort(compareText);
  const number = value => Number.isFinite(value) ? value : null;
  function wrap(value) {
    const angle = value % 360;
    return angle >= 180 ? angle - 360 : angle < -180 ? angle + 360 : angle === 0 ? 0 : angle;
  }
  const opposite = (a, b) => Math.sign(a) * Math.sign(b) < 0;
  const sameDirection = (a, b) => Math.sign(a) !== 0 && Math.sign(a) === Math.sign(b);
  const own = (object, key) => Object.hasOwn(object, key);

  // These are physical response channels. Direction and relevance are checked
  // against same-shot geometry or paired readings wherever the model permits.
  const transfers = {
    offline: ['launchDirection', 'spinAxis'],
    carry: ['ballSpeed', 'launchAngle', 'spinRate'],
    apex: ['ballSpeed', 'launchAngle', 'spinRate'],
  };
  const ballChannels = ['ballSpeed', 'launchDirection', 'launchAngle', 'spinAxis', 'spinRate'];
  const mechanisms = [
    ...Object.entries(transfers).map(([channel, factors]) => ({
      id: 'flight_transport', channel, factors,
      assumptions: ['Launch conditions constrain flight. Aerodynamics and environment remain competing explanations.'],
    })),
    { id: 'start_envelope', channel: 'launchDirection', factors: ['faceAngle', 'clubPath'],
      assumptions: ['Local face, centered contact and face-dominant horizontal launch.'] },
    { id: 'dplane_tilt', channel: 'spinAxis', factors: delivery,
      assumptions: ['Local face and centered contact. D-Plane tilt is a geometric model of spin direction.'] },
    { id: 'wood_gear_effect', channel: 'spinAxis', factors: ['centeredness'],
      assumptions: ['Wood head and verified strike coordinates. Horizontal gear effect may contribute alongside face and path.'] },
    { id: 'vertical_launch', channel: 'launchAngle', factors: ['dynamicLoft', 'attackAngle', 'centeredness'],
      assumptions: ['Face orientation and delivery influence launch. Vertical strike can also change the response.'] },
    { id: 'speed_transfer', channel: 'ballSpeed', factors: ['clubSpeed', 'centeredness', 'dynamicLoft', 'attackAngle'],
      assumptions: ['Comparable ball and impact conditions. Ball speed divided by club speed describes transfer, without independently measuring impact.'] },
    { id: 'spin_generation', channel: 'spinRate', factors: [...delivery, 'clubSpeed', 'centeredness'],
      assumptions: ['Spin loft, speed, contact and friction can affect spin rate. No fixed spin-response coefficient.'] },
    { id: 'spin_loft_geometry', channel: 'spinLoft', factors: delivery,
      assumptions: ['Spin Loft is the 3D angle between the velocity vector and local face normal.'] },
    ...['clubPath', 'attackAngle'].map(channel => ({
      id: 'swing_tangent', channel, factors: geometry,
      assumptions: ['A fixed inclined plane. Radius and Low Point Distance affect the tangent only through phase under the circular-arc model.'],
    })),
  ];
  const centeredMechanisms = ['start_envelope', 'dplane_tilt', 'vertical_launch', 'spin_generation'];
  const inputFields = factor => factor === 'centeredness' ? ['strikeOffset', 'strikeHeight'] : [factor];
  const mayUseGearEffect = shot => shot.clubFamily == null || shot.clubFamily === 'wood';

  function intrinsicDependencies(key, reading) {
    if (key === 'faceToPath') return ['faceAngle', 'clubPath'];
    if (key === 'smashFactor') return ['ballSpeed', 'clubSpeed'];
    if (key === 'spinLoft' && reading?.provenance !== 'measured') return delivery;
    if (key === 'dPlaneTilt' && reading?.provenance !== 'measured') return delivery;
    if (key === 'spinAxis' && reading?.provenance !== 'measured') return ['faceToPath', 'spinLoft'];
    return [];
  }

  function ancestry(readings, fields) {
    const dependencies = new Set();
    let cyclic = false;
    function visit(field, path) {
      if (path.includes(field)) { cyclic = true; return; }
      if (dependencies.has(field)) return;
      dependencies.add(field);
      const entry = readings[field];
      const declared = Array.isArray(entry?.dependsOn) ? entry.dependsOn.filter(key => typeof key === 'string') : [];
      for (const dependency of [...intrinsicDependencies(field, entry), ...declared]) {
        visit(dependency, [...path, field]);
      }
    }
    for (const field of fields) visit(field, []);
    return { fields: unique([...dependencies]), cyclic };
  }

  function readingFor(shot, field) {
    const raw = own(shot.measurements, field) ? shot.measurements[field] : null;
    if (raw == null) return null;
    const provenance = provenanceKinds.includes(raw.provenance) ? raw.provenance : 'unknown';
    const frame = raw.frame ?? shot.frame ?? 'physical';
    let value = number(raw.value);
    const expectedUnit = own(units, field) ? units[field] : null;
    if (value != null && (expectedUnit != null ? raw.unit !== expectedUnit : !lengthUnits.includes(raw.unit))) value = null;
    if (raw.quality != null && raw.quality !== 'valid') value = null;
    if (value != null && horizontal.includes(field)) {
      if (frame === 'app_normalized' && shot.handedness === 'left') value = -value;
      else if (frame !== 'physical' && !(frame === 'app_normalized' && shot.handedness === 'right')) value = null;
    }
    if (value != null && ['clubPath', 'faceAngle', 'launchDirection', 'swingDirection'].includes(field)) value = wrap(value);
    if (['attackAngle', 'dynamicLoft', 'launchAngle', 'spinAxis', 'dPlaneTilt', 'phase'].includes(field)
      && value != null && Math.abs(value) > 90) value = null;
    if ((field === 'spinLoft' && value != null && (value < 0 || value > 180))
      || (['clubSpeed', 'ballSpeed', 'swingRadius'].includes(field) && value != null && value <= 0)) value = null;
    if (field === 'lowPointDistance' && raw.convention !== AFTER) value = null;
    if (field === 'spinAxis' && raw.convention !== 'dplane_tilt') value = null;
    return {
      reported: { value: raw.value ?? null, unit: raw.unit ?? null, provenance, frame,
        source: raw.source ?? null, convention: raw.convention ?? null, quality: raw.quality ?? null,
        faceReference: raw.faceReference ?? null },
      value, independentOfInputs: raw.independentOfInputs === true,
      dependencies: ancestry(shot.measurements, [field]),
    };
  }

  function independent(shot, fields, excluded = []) {
    const banned = ancestry(shot.measurements, excluded).fields;
    return fields.every(field => {
      const reading = shot.readings[field];
      return reading?.value != null && reading.reported.provenance === 'measured' && reading.independentOfInputs
        && !reading.dependencies.cyclic && !reading.dependencies.fields.some(dependency => banned.includes(dependency));
    });
  }

  function comparableReading(shot, field, modelInputs) {
    const reading = shot.readings[field];
    return reading?.value == null ? null : {
      ...reading.reported, value: reading.value, frame: 'physical',
      independentOfInputs: independent(shot, [field], modelInputs),
      dependsOn: reading.dependencies.fields.filter(key => key !== field),
    };
  }

  function swingInput(shot, values = shot.values) {
    return { handedness: shot.handedness, swingDirection: values.swingDirection, swingPlane: values.swingPlane,
      phase: values.phase, swingRadius: values.swingRadius, lengthUnit: shot.readings.swingRadius?.reported.unit };
  }

  function dPlaneInput(shot, values = shot.values) {
    return { faceReference: shot.faceReference, ...Object.fromEntries(delivery.map(field => [field, values[field]])) };
  }

  function lowPointInput(shot, values = shot.values) {
    const input = swingInput(shot, values);
    return { ...input, lowPointDistance: shot.readings.lowPointDistance?.reported.unit === input.lengthUnit
      ? values.lowPointDistance : null };
  }

  function context(raw) {
    const shot = { ...raw, measurements: raw.measurements ?? {}, faceReference: raw.faceReference ?? 'unknown' };
    shot.readings = Object.fromEntries(Object.keys(shot.measurements).sort(compareText)
      .map(field => [field, readingFor(shot, field)]));
    shot.values = Object.fromEntries(Object.entries(shot.readings).map(([field, reading]) => [field, reading?.value ?? null]));
    const comparisons = Object.fromEntries(['clubPath', 'attackAngle', 'lowPointDistance', 'spinAxis', 'spinLoft', 'dPlaneTilt']
      .map(field => [field, comparableReading(shot, field, ['spinAxis', 'spinLoft', 'dPlaneTilt'].includes(field)
        ? [...delivery, 'faceToPath'] : [...geometry, 'phase'])]));
    const swing = swingInput(shot);
    const phaseDependsOn = shot.readings.phase?.dependencies.fields.filter(field => field !== 'phase');
    const result = window.PhysicsResiduals.analyze({
      handedness: shot.handedness,
      dPlane: dPlaneInput(shot), swing: { ...swing, phaseDependsOn }, measurements: comparisons,
    });
    shot.residuals = result.comparisons;
    return shot;
  }

  function difference(after, before, field) {
    const a = after.readings[field], b = before.readings[field];
    if (a?.value == null || b?.value == null || a.reported.unit !== b.reported.unit) return null;
    const delta = ['launchDirection', 'clubPath', 'faceAngle', 'swingDirection'].includes(field)
      ? wrap(a.value - b.value) : a.value - b.value;
    return number(delta);
  }

  function factorDifference(after, before, factor) {
    if (factor !== 'centeredness') return difference(after, before, factor);
    const strike = shot => [shot.values.strikeOffset, shot.values.strikeHeight];
    const a = strike(after), b = strike(before);
    return [...a, ...b].every(Number.isFinite) ? number(Math.hypot(...a) - Math.hypot(...b)) : null;
  }

  function centered(shot, excluded) {
    const required = Array.isArray(shot.centeredContactDependsOn)
      ? shot.centeredContactDependsOn.filter(field => typeof field === 'string') : [];
    const source = ancestry(shot.measurements, required);
    const banned = ancestry(shot.measurements, excluded).fields;
    return shot.centeredContact === true && !source.cyclic && !source.fields.some(field => banned.includes(field));
  }

  function fitsLaunchEnvelope(shot) {
    if (!centered(shot, ['launchDirection']) || shot.faceReference !== 'local' || shot.clubFamily == null || shot.clubFamily === 'wedge') return null;
    const { faceAngle, clubPath, launchDirection } = shot.values;
    if (![faceAngle, clubPath, launchDirection].every(Number.isFinite)) return null;
    const path = wrap(clubPath - faceAngle), launch = wrap(launchDirection - faceAngle);
    if (Math.abs(path) >= 90) return null;
    return launch >= Math.min(0, path / 2) && launch <= Math.max(0, path / 2);
  }

  function centeredTiltConflict(shot) {
    const axis = shot.residuals.spinAxis;
    return centered(shot, ['spinAxis']) && axis.status === 'COMPARABLE'
      && opposite(axis.normalizedMeasuredValue, axis.calculated.value);
  }

  function deliveryPrediction(after, before, factor, channel) {
    if (!delivery.includes(factor)) return null;
    const first = window.PhysicsDPlane.calculate(dPlaneInput(before));
    const changed = window.PhysicsDPlane.calculate(dPlaneInput(before, { ...before.values, [factor]: after.values[factor] }));
    if (first.status !== 'OK' || changed.status !== 'OK') return null;
    const field = channel === 'spinAxis' ? 'dPlaneTiltDegrees' : 'spinLoftDegrees';
    return changed[field] - first[field];
  }

  function geometryPrediction(after, before, factor, channel) {
    const circular = factor === 'swingRadius' || factor === 'lowPointDistance';
    const required = circular ? geometry : ['swingDirection', 'swingPlane', 'phase'];
    if (!required.every(key => before.values[key] != null)) return null;
    const predict = values => circular
      ? window.PhysicsSwingGeometry.fromLowPointDistance(lowPointInput(before, values))
      : window.PhysicsSwingGeometry.forward(swingInput(before, { ...values, swingRadius: null }));
    const first = predict(before.values);
    const changed = predict({ ...before.values, [factor]: after.values[factor] });
    if (first.status !== 'OK' || changed.status !== 'OK') return null;
    const from = first.solutions[0][channel], to = changed.solutions[0][channel];
    if (!Number.isFinite(from) || !Number.isFinite(to)) return null;
    return { delta: channel === 'clubPath' ? wrap(to - from) : to - from, from, to, required };
  }

  function allUnchanged(after, before, fields) {
    return fields.every(field => difference(after, before, field) === 0);
  }

  function evaluateMechanism(mechanism, factor, after, before, delta) {
    const prediction = sign => ({ sign, predictedDelta: null });
    const bothCentered = [after, before].every(shot => centered(shot, [mechanism.channel]) && shot.faceReference === 'local');
    switch (mechanism.id) {
      case 'flight_transport': {
        if (mechanism.channel === 'offline') {
          return factor === 'launchDirection' && allUnchanged(after, before, ['spinAxis', 'ballSpeed', 'launchAngle', 'spinRate'])
            && [after, before].every(shot => Math.abs(shot.values.launchDirection) < 90) ? prediction(Math.sign(delta)) : null;
        }
        const controls = ['ballSpeed', 'launchAngle', 'spinRate', 'spinAxis'].filter(field => field !== factor);
        if (!['ballSpeed', 'launchAngle'].includes(factor) || !allUnchanged(after, before, controls)) return null;
        if (mechanism.channel === 'carry') return factor === 'ballSpeed' ? prediction(Math.sign(delta)) : null;
        const upwardSpeed = shot => shot.values.ballSpeed * Math.sin(shot.values.launchAngle * RAD);
        return [after, before].every(shot => upwardSpeed(shot) > 0)
          ? { ...prediction(Math.sign(upwardSpeed(after) - upwardSpeed(before))), required: [...controls, factor] } : null;
      }
      case 'start_envelope':
        return [after, before].every(shot => fitsLaunchEnvelope(shot) === true) ? prediction(Math.sign(delta)) : null;
      case 'dplane_tilt':
        if (!bothCentered || [after, before].some(shot => shot.residuals.spinAxis.status !== 'COMPARABLE' || centeredTiltConflict(shot))) return null;
        break;
      case 'vertical_launch':
        return bothCentered && factor !== 'centeredness' && [after, before].every(shot =>
          Number.isFinite(shot.values.attackAngle) && Number.isFinite(shot.values.dynamicLoft))
          ? prediction(Math.sign(delta)) : null;
      case 'wood_gear_effect': {
        if (![before, after].every(shot => shot.clubFamily === 'wood' && shot.residuals.spinAxis.status === 'COMPARABLE')
          || !allUnchanged(after, before, [...delivery, 'strikeHeight'])) return null;
        const sign = after.handedness === 'left' ? 1 : -1;
        return prediction(sign * Math.sign(delta));
      }
      case 'speed_transfer':
        if (factor === 'clubSpeed') return prediction(Math.sign(delta));
        return factor === 'centeredness' && allUnchanged(after, before, ['clubSpeed'])
          ? prediction(-Math.sign(delta)) : null;
      case 'spin_generation':
        if (!bothCentered || !allUnchanged(after, before, ['clubSpeed'])) return null;
        break;
      case 'swing_tangent': {
        if ((factor === 'swingRadius' || factor === 'lowPointDistance') && !allUnchanged(after, before,
          geometry.filter(key => key !== factor))) return null;
        const model = geometryPrediction(after, before, factor, mechanism.channel);
        return model && { ...model, sign: Math.sign(model.delta), predictedDelta: model.delta };
      }
    }
    const change = deliveryPrediction(after, before, factor, mechanism.channel);
    return change == null ? null : { sign: Math.sign(change), predictedDelta: mechanism.channel === 'spinRate' ? null : change };
  }

  function localFields(mechanism, factor, evidence) {
    if (evidence.required) return evidence.required;
    if (mechanism.id === 'flight_transport') return mechanism.channel === 'offline'
      ? ['launchDirection', 'spinAxis', 'ballSpeed', 'launchAngle', 'spinRate']
      : ['ballSpeed', 'launchAngle', 'spinRate', 'spinAxis'];
    if (['dplane_tilt', 'spin_loft_geometry'].includes(mechanism.id)) return delivery;
    if (mechanism.id === 'start_envelope') return ['faceAngle', 'clubPath'];
    if (mechanism.id === 'vertical_launch') return ['attackAngle', 'dynamicLoft'];
    if (mechanism.id === 'wood_gear_effect') return [...delivery, 'strikeOffset', 'strikeHeight'];
    if (mechanism.id === 'spin_generation') return [...delivery, 'clubSpeed'];
    return factor === 'centeredness' ? ['strikeOffset', 'strikeHeight', 'clubSpeed'] : [factor];
  }

  function centerDependencies(mechanism, shot) {
    return centeredMechanisms.includes(mechanism.id)
      && Array.isArray(shot.centeredContactDependsOn)
      ? shot.centeredContactDependsOn.filter(field => typeof field === 'string') : [];
  }

  function modelMatches(value, expected) {
    return Number.isFinite(value) && Number.isFinite(expected)
      && Math.abs(value - expected) <= EPS * Math.max(1, Math.abs(value), Math.abs(expected));
  }

  function association(mechanism, factor, problem, pair, shots) {
    const after = shots.get(pair.shotId), before = shots.get(pair.referenceId);
    if (pair.comparable !== true || !after || !before || after === before || !problem.shotIds.includes(after.id)
      || !after.clubId || after.clubId !== before.clubId || after.handedness !== before.handedness
      || !['left', 'right'].includes(after.handedness)) return null;
    const response = mechanism.channel;
    if (centeredMechanisms.includes(mechanism.id)
      && ![after, before].every(shot => centered(shot, [response, problem.metric]))) return null;
    const outcomeDelta = difference(after, before, problem.metric);
    if (!sameDirection(outcomeDelta, problem.direction) || !Number.isFinite(outcomeDelta)) return null;
    const responseDelta = difference(after, before, response);
    const gear = mechanism.id === 'wood_gear_effect';
    const factorDelta = gear ? difference(after, before, 'strikeOffset') : factorDifference(after, before, factor);
    if (!Number.isFinite(responseDelta) || !Number.isFinite(factorDelta) || !factorDelta
      || ![before, after].every(shot => independent(shot, inputFields(factor), [response, problem.metric]))) return null;
    const evaluated = evaluateMechanism(mechanism, factor, after, before, factorDelta);
    if (!evaluated) return null;
    const supported = sameDirection(evaluated.sign, responseDelta);
    const status = supported ? 'SUPPORTED' : 'COUNTEREXAMPLE';
    const inputs = localFields(mechanism, factor, evaluated);
    if (![before, after].every(shot => independent(shot, [response, problem.metric], inputs)
      && independent(shot, inputs, [response, problem.metric]))) return null;
    const isolated = supported && pair.isolationVerified === true && mechanism.id === 'swing_tangent' && response === problem.metric
      && inputs.every(key => [before, after].every(shot => independent(shot, [key], [response])))
      && allUnchanged(after, before, inputs.filter(key => key !== factor))
      && modelMatches(before.values[response], evaluated.from) && modelMatches(after.values[response], evaluated.to);
    return {
      status, shotId: after.id, referenceId: before.id, response, outcome: problem.metric,
      factorMeasurement: factor === 'centeredness' ? (gear ? 'strikeOffset' : 'radialStrikeOffset') : factor,
      factorDelta, factorUnit: factor === 'centeredness' ? 'mm' : after.readings[factor].reported.unit,
      responseDelta, responseUnit: after.readings[response].reported.unit,
      outcomeDelta, predictedResponseDelta: evaluated.predictedDelta,
      scope: response === problem.metric ? 'OBSERVED_OUTCOME' : 'LOCAL_RESPONSE_ONLY',
      // Association is local to the modeled channel. Co-occurrence does not verify a chain to the outcome.
      isolatedWithinModel: isolated,
      dependencies: {
        affected: ancestry(after.measurements, [...inputs, response, problem.metric, ...centerDependencies(mechanism, after)]),
        reference: ancestry(before.measurements, [...inputs, response, problem.metric, ...centerDependencies(mechanism, before)]),
      },
    };
  }

  function inverseRecord(shot, factor, method, fields, result, select) {
    return {
      shotId: shot.id, factor, method, provenance: 'derived_by_app', status: result.status,
      level: 'PHYSICS_COMPATIBLE_HYPOTHESIS',
      reasonCodes: result.reasonCodes ?? [],
      dependencies: ancestry(shot.measurements, fields),
      alternatives: result.solutions.map(select),
    };
  }

  function swingInverses(shot) {
    const engine = window.PhysicsSwingGeometry;
    const input = { ...swingInput(shot), attackAngle: shot.values.attackAngle, clubPath: shot.values.clubPath };
    const out = [];
    const add = (factor, method, fields, result, select) => {
      out.push(inverseRecord(shot, factor, method, fields, result, select));
    };
    for (const [field, method, fields] of [
      ['swingDirection', 'inferSwingDirection', ['swingPlane', 'attackAngle', 'clubPath']],
      ['swingPlane', 'inferSwingPlane', ['swingDirection', 'attackAngle', 'clubPath']],
    ]) {
      if (shot.values[field] == null && fields.every(key => shot.values[key] != null)) {
        const result = engine[method]({ ...input, swingRadius: null });
        add(field, method, fields, result, solution => ({ value: solution[field], unit: 'deg', phase: solution.phase }));
      }
    }
    const arcFields = ['swingDirection', 'swingPlane', 'swingRadius', 'lowPointDistance'];
    const arcInput = lowPointInput(shot);
    if (shot.values.phase == null && arcFields.every(key => arcInput[key] != null)) {
      add('phase', 'fromLowPointDistance', arcFields, engine.fromLowPointDistance(arcInput),
        ({ phase, attackAngle, clubPath }) => ({ value: phase, unit: 'deg', attackAngle, clubPath }));
    }
    const phaseFields = ['swingDirection', 'swingPlane', 'attackAngle'];
    const derivedPhase = input.phase == null && phaseFields.every(key => shot.values[key] != null)
      ? engine.fromAttackAngle({ ...input, swingRadius: null }) : null;
    const phase = input.phase ?? derivedPhase?.solutions[0]?.phase;
    const phaseInputs = input.phase == null ? phaseFields : ['swingDirection', 'swingPlane', 'phase'];
    if (Number.isFinite(phase) && input.swingDirection != null && input.swingPlane != null) {
      if (input.swingRadius == null && shot.values.lowPointDistance != null) {
        const lengthUnit = shot.readings.lowPointDistance.reported.unit;
        const solved = engine.inferSwingRadius({ ...input, phase, lengthUnit, lowPointDistance: shot.values.lowPointDistance });
        add('swingRadius', 'inferSwingRadius', [...phaseInputs, 'lowPointDistance'], solved,
          solution => ({ value: solution.swingRadius, unit: solution.lengthUnit, phase: solution.phase }));
      } else if (input.swingRadius != null && shot.values.lowPointDistance == null) {
        const solved = engine.forward({ ...input, phase });
        add('lowPointDistance', 'forwardCircularArc', [...phaseInputs, 'swingRadius'], solved,
          solution => ({ value: solution.lowPointDistance, unit: solution.lengthUnit, phase: solution.phase }));
      }
    }
    return out;
  }

  function dPlaneInverse(shot) {
    const missing = delivery.filter(field => shot.values[field] == null);
    const reading = shot.readings.spinLoft;
    if (missing.length !== 1 || !reading || reading.reported.faceReference !== shot.faceReference
      || shot.faceReference !== 'local' || reading.reported.convention !== 'angle_between_delivery_vectors'
      || !independent(shot, ['spinLoft'], delivery)) return null;
    const [factor] = missing;
    const v = shot.values;
    const required = ['spinLoft', ...delivery.filter(field => field !== factor)];
    const angle = reading.value * RAD;
    let constant = Math.cos(angle), cosine, sine, center;
    const yaw = factor === 'clubPath' || factor === 'faceAngle';
    if (yaw) {
      constant -= Math.sin(v.attackAngle * RAD) * Math.sin(v.dynamicLoft * RAD);
      cosine = Math.cos(v.attackAngle * RAD) * Math.cos(v.dynamicLoft * RAD);
      sine = 0;
      center = v[factor === 'clubPath' ? 'faceAngle' : 'clubPath'];
    } else {
      const elevation = v[factor === 'attackAngle' ? 'dynamicLoft' : 'attackAngle'] * RAD;
      cosine = Math.cos(elevation) * Math.cos(wrap(v.faceAngle - v.clubPath) * RAD);
      sine = Math.sin(elevation);
      center = Math.atan2(sine, cosine) / RAD;
    }
    const amplitude = Math.hypot(cosine, sine);
    const result = { status: 'NO_SOLUTION', solutions: [] };
    if (amplitude <= EPS && Math.abs(constant) <= EPS) result.status = 'UNDERDETERMINED';
    else if (amplitude > EPS && Math.abs(constant / amplitude) <= 1 + EPS) {
      const offset = Math.acos(Math.max(-1, Math.min(1, constant / amplitude))) / RAD;
      const candidates = [wrap(center - offset), wrap(center + offset)].sort((a, b) => a - b);
      for (const value of candidates) {
        if ((!yaw && Math.abs(value) > 90) || result.solutions.some(solution => Math.abs(wrap(solution.value - value)) <= EPS)) continue;
        const computed = window.PhysicsDPlane.calculate(dPlaneInput(shot, { ...v, [factor]: value }));
        result.solutions.push({ value, unit: 'deg', geometryStatus: computed.status, dPlaneTilt: computed.dPlaneTiltDegrees });
      }
      if (result.solutions.length) result.status = result.solutions.length === 1 ? 'OK' : 'MULTIPLE_SOLUTIONS';
    }
    return inverseRecord(shot, factor, 'inverse3DSpinLoft', required, result, solution => solution);
  }

  function relevantMechanisms(metric) {
    const channels = new Set([metric]);
    for (const channel of channels) {
      for (const mechanism of mechanisms) {
        if (mechanism.channel === channel) for (const factor of mechanism.factors) channels.add(factor);
      }
    }
    return mechanisms.filter(item => channels.has(item.channel));
  }

  // Reference-only snapshot of the existing report's RADREF, LPREF, DIRREF,
  // AOAREF and geometryAverageAssessment. No new benchmark values are defined.
  const clubGeometry = {
    wedge: { radius: [34, 36], attack: [-10.4, -4.5] },
    short: { radius: [36.5, 38], lowPoint: [3, 6.5], direction: -4, attack: [-8.2, -3.4] },
    mid: { radius: [38, 40.5], lowPoint: [2, 5], direction: -3, attack: [-6.5, -2.5] },
    long: { radius: [41, 43], lowPoint: [1, 4], direction: -3, attack: [-4.7, -1.1] },
    hyb: { radius: [43, 45.5], lowPoint: [0, 3], attack: [-2.7, -0.3] },
    wood: { radius: [46, 49], lowPoint: [-0.5, 1], attack: [-1, 0.5] },
    drv: { radius: [50, 55], lowPoint: [-4, 0], direction: 2, attack: [0, 3.4] },
  };

  function approvedReferences(shot) {
    const sevenIron = /^7\s*iron$/i.test(shot.club?.trim() ?? '');
    const namedCategory = sevenIron ? 'mid' : /^driver$/i.test(shot.club?.trim() ?? '') ? 'drv' : null;
    const category = shot.clubCategory ?? namedCategory;
    if (namedCategory && category !== namedCategory) return null;
    if (!own(clubGeometry, category)) return null;
    const { radius, lowPoint, direction, attack } = clubGeometry[category];
    const plane = category === 'drv' ? [45, 51] : category === 'wedge' ? [65, 89] : sevenIron ? [55, 63] : null;
    const hand = shot.handedness === 'left' ? -1 : shot.handedness === 'right' ? 1 : null;
    return {
      source: 'existing_report_club_references', category, plane, radius: [...radius],
      lowPoint: lowPoint ? [...lowPoint] : null, attack: [...attack],
      neutralDirection: direction == null || hand == null ? null : hand * direction,
    };
  }

  function geometryScenarios(shot, references) {
    if (!references || geometry.some(field => shot.values[field] != null)) return null;
    const { plane, radius, lowPoint, neutralDirection } = references;
    const attack = shot.values.attackAngle ?? null, path = shot.values.clubPath ?? null;
    const engine = window.PhysicsSwingGeometry;
    const scenarios = [];
    const record = (method, input, result, assumptions, dependencies) => {
      scenarios.push({ method, inputs: input, status: result.status, assumptions, boundsMethod: 'SAMPLED_APPROXIMATION',
        dependencies: ancestry(shot.measurements, dependencies),
        solutions: result.solutions });
    };
    if (plane && ['left', 'right'].includes(shot.handedness)) {
      const sampledPlanes = [plane[0], (plane[0] + plane[1]) / 2, plane[1]];
      for (const swingPlane of sampledPlanes) {
        const base = { handedness: shot.handedness, swingPlane, lengthUnit: 'in' };
        for (const swingRadius of radius) {
          const input = { ...base, swingRadius };
          if (attack != null && path != null) {
            const deliveryInput = { ...input, attackAngle: attack, clubPath: path };
            record('inferSwingDirection', deliveryInput, engine.inferSwingDirection(deliveryInput),
              ['Reference plane and radius sampled from approved ranges.'], ['attackAngle', 'clubPath']);
          } else if (neutralDirection != null && (attack != null || path != null)) {
            const method = attack != null ? 'fromAttackAngle' : 'fromClubPath';
            const field = attack != null ? 'attackAngle' : 'clubPath';
            const oneAngle = { ...input, swingDirection: neutralDirection, [field]: attack ?? path };
            record(method, oneAngle, engine[method](oneAngle),
              ['Assumes the neutral-path Swing Direction reference for illustration.'], [field]);
          } else if (neutralDirection != null && lowPoint) {
            for (const lowPointDistance of lowPoint) {
              const arc = { ...input, swingDirection: neutralDirection, lowPointDistance };
              record('fromLowPointDistance', arc, engine.fromLowPointDistance(arc),
                ['No measured delivery anchor. Reference-only circle with a neutral-path direction and signed target projection.'], []);
            }
          }
        }
      }
    }
    return {
      status: scenarios.length ? 'CONDITIONAL_REFERENCE_SCENARIOS' : 'REFERENCE_LIMITS_ONLY',
      references, scenarios, missingGeometry: [...geometry],
      boundsMethod: scenarios.length ? 'SAMPLED_APPROXIMATION' : null,
      assumptions: ['Plane endpoints and midpoint, radius endpoints and low-point endpoints are samples. They are not extrema of the solution space or estimates of the shot.'],
    };
  }

  const lengthInches = { mm: 1 / 25.4, cm: 1 / 2.54, m: 1 / 0.0254, in: 1, ft: 12, yd: 36 };
  const radiansToDegrees = value => value / RAD;
  const orderedInterval = (a, b) => [Math.min(a, b), Math.max(a, b)];
  const validRange = range => Array.isArray(range) && range.length === 2 && range.every(Number.isFinite) && range[0] <= range[1];

  function intersect(first, second) {
    const low = Math.max(first[0], second[0]), high = Math.min(first[1], second[1]);
    if (low <= high) return [low, high];
    return modelMatches(low, high) ? [high, high] : null;
  }

  function constrainValue(shot, field, assumed) {
    const measured = shot.values[field] ?? null;
    if (measured != null && assumed != null && !modelMatches(
      field === 'swingDirection' ? wrap(measured - assumed) : measured,
      field === 'swingDirection' ? 0 : assumed)) return { conflict: true };
    const value = measured ?? assumed ?? null;
    return { value: value != null && field === 'swingDirection' ? wrap(value) : value };
  }

  // In the forward branch, sin(direction - path) = hand * tan(attack) * cot(plane).
  // The zero-attack case is the constant limit, including when a missing plane
  // is allowed to approach (but never attain) zero.
  function directionOffset(attack, plane, hand) {
    if (attack === 0 || plane === 90) return 0;
    const sine = hand * Math.tan(attack * RAD) / Math.tan(plane * RAD);
    return radiansToDegrees(Math.asin(Math.max(-1, Math.min(1, sine))));
  }

  function geometryDependencyConflict(shot, fields, solved) {
    const source = ancestry(shot.measurements, fields);
    if (source.cyclic) return true;
    // Disallow a reading that was itself calculated from the model variable
    // it is constraining, even when the dependence is indirect.
    return fields.some(field => shot.readings[field]?.dependencies.fields
      .some(dependency => dependency !== field && solved.includes(dependency)));
  }

  function planarRow(shot, fixed = {}, useReferences = true) {
    const { attackAngle, clubPath } = shot.values;
    const hand = shot.handedness === 'right' ? 1 : shot.handedness === 'left' ? -1 : null;
    const direction = constrainValue(shot, 'swingDirection', fixed.swingDirection);
    const measuredPlane = constrainValue(shot, 'swingPlane', fixed.swingPlane);
    const inputs = ['attackAngle', 'clubPath', 'swingDirection', 'swingPlane'].filter(field => shot.values[field] != null);
    const base = { shot, attackAngle, clubPath: clubPath ?? null, direction: direction.value, hand,
      dependencies: ancestry(shot.measurements, inputs) };
    if (direction.conflict || measuredPlane.conflict) return { ...base, status: 'MEASUREMENTS_CONFLICT_WITH_HELD_VALUE' };
    if (hand == null || clubPath == null && direction.value == null) {
      return { ...base, status: 'INSUFFICIENT_DATA' };
    }
    const solved = ['attackAngle', 'clubPath', 'swingDirection', 'swingPlane'].filter(field => shot.values[field] == null);
    if (geometryDependencyConflict(shot, inputs, solved)) return { ...base, status: 'DEPENDENT_INPUTS' };
    if (attackAngle == null) {
      const inverse = window.PhysicsSwingGeometry.fromClubPath({ handedness: shot.handedness,
        clubPath, swingDirection: direction.value, swingPlane: measuredPlane.value });
      if (inverse.status !== 'OK') return { ...base, status: inverse.status };
      const inferred = inverse.solutions[0];
      if (inferred.clubPath == null) return { ...base, status: 'VERTICAL_TANGENT_PATH_UNDEFINED' };
      return { ...base, attackAngle: inferred.attackAngle, conditionalAttackAngle: inferred.attackAngle,
        plane: [measuredPlane.value, measuredPlane.value], referencePlaneApplied: false, status: 'FEASIBLE' };
    }
    if (Math.abs(attackAngle) === 90) return { ...base, status: 'VERTICAL_TANGENT_PATH_UNDEFINED' };
    if (measuredPlane.value != null && (measuredPlane.value <= 0 || measuredPlane.value > 90)) {
      return { ...base, status: 'NO_FEASIBLE_SOLUTION' };
    }

    let referencePlane = useReferences && measuredPlane.value == null ? shot.approvedReferences?.plane : null;
    // Independently available direction and path can identify a plane outside
    // the reference band. Use the band to constrain missing data only.
    if (shot.values.swingDirection != null && clubPath != null && attackAngle !== 0) referencePlane = null;
    const prior = measuredPlane.value == null ? referencePlane ?? [0, 90] : [measuredPlane.value, measuredPlane.value];
    let plane = intersect(prior, [Math.abs(attackAngle), 90]);
    if (plane && direction.value != null && clubPath != null) {
      const inferred = window.PhysicsSwingGeometry.inferSwingPlane({ handedness: shot.handedness,
        attackAngle, clubPath, swingDirection: direction.value });
      if (inferred.status === 'OK') {
        const value = inferred.solutions[0].swingPlane;
        plane = intersect(plane, [value, value]);
      } else if (inferred.status !== 'UNDERDETERMINED') plane = null;
    }
    return { ...base, plane, status: !plane || plane[1] <= 0 ? 'NO_FEASIBLE_SOLUTION' : 'FEASIBLE',
      referencePlaneApplied: referencePlane != null };
  }

  function planarProjection(row, plane) {
    const deltas = plane.map(value => directionOffset(row.attackAngle, value, row.hand));
    return {
      shotId: row.shot.id, swingPlane: plane, lowerPlaneEndpointIncluded: plane[0] > 0,
      swingDirection: row.direction == null ? orderedInterval(row.clubPath + deltas[0], row.clubPath + deltas[1])
        : [row.direction, row.direction],
      clubPath: row.clubPath == null ? orderedInterval(row.direction - deltas[0], row.direction - deltas[1])
        : [row.clubPath, row.clubPath],
      conditionalAttackAngle: row.conditionalAttackAngle ?? null,
      referencePlaneApplied: row.referencePlaneApplied,
      dependencies: row.dependencies,
    };
  }

  // Preserve branch continuity for projections; only shared yaw intersections
  // are split at the physical ±180° seam.
  function yawSegments([low, high]) {
    if (high - low >= 360) return [[-180, 180]];
    const start = wrap(low);
    const end = start + (high - low);
    return end < 180 ? [[start, end]] : [[-180, end - 360], [start, 180]];
  }

  function planarGroup(rows, held, requested) {
    if (held === 'swingPlane') {
      const interval = rows.reduce((current, row) => current && intersect(current, row.plane), requested ?? [0, 90]);
      if (!interval || interval[1] <= 0) return [];
      const projections = rows.map(row => planarProjection(row, interval));
      const reference = rows[0];
      const variation = rows.slice(1).flatMap(row => {
        if (row.clubPath == null || reference.clubPath == null) return [];
        // d(β)=p+asin(h tan(a) cot(β)). The derivative in cot(β) is
        // ordered by signed tan(a); two shots on one hand have monotone difference.
        const delta = beta => row.clubPath - reference.clubPath
          + directionOffset(row.attackAngle, beta, row.hand) - directionOffset(reference.attackAngle, beta, reference.hand);
        return [{ shotId: row.shot.id, referenceId: reference.shot.id, field: 'swingDirection',
          interval: orderedInterval(delta(interval[0]), delta(interval[1])),
          convention: 'unwrapped_headings_about_measured_paths' }];
      });
      return [{ heldInterval: interval, lowerHeldEndpointIncluded: interval[0] > 0, projections, variation }];
    }

    const root = requested ? yawSegments(requested) : [[-180, 180]];
    const intervals = rows.reduce((current, row) => current.flatMap(interval =>
      yawSegments(planarProjection(row, row.plane).swingDirection)
        .map(other => intersect(interval, other)).filter(Boolean)), root);
    return intervals.map(interval => ({
      heldInterval: interval,
      projections: rows.map(row => {
        // The yaw intersection has already enforced side and the forward
        // branch. The inverse is monotone on each remaining branch segment.
        const plane = row.clubPath == null || row.attackAngle === 0 ? row.plane
          : orderedInterval(...interval.map(direction => radiansToDegrees(Math.atan2(
            Math.abs(Math.tan(row.attackAngle * RAD)), Math.abs(Math.sin(wrap(direction - row.clubPath) * RAD))))));
        return { ...planarProjection({ ...row, direction: row.direction ?? interval[0] }, plane),
          swingDirection: interval };
      }),
    }));
  }

  function inches(shot, field) {
    const value = shot.values[field], scale = lengthInches[shot.readings[field]?.reported.unit];
    return value == null || !Number.isFinite(scale) ? null : number(value * scale);
  }

  function scaledInterval(interval, scale) {
    return scale === 0 ? [0, 0] : orderedInterval(interval[0] * scale, interval[1] * scale);
  }

  function circularRow(tangent, fixed, useReferences, held) {
    const { shot, plane } = tangent;
    if (plane[0] !== plane[1]) return { ...tangent, status: 'CIRCULAR_BOUNDS_REQUIRE_FIXED_PLANE' };
    const projection = planarProjection(tangent, plane);
    const inputs = ['attackAngle', 'clubPath', 'swingDirection', 'swingPlane', 'swingRadius', 'lowPointDistance']
      .filter(field => shot.values[field] != null);
    const solved = ['swingRadius', 'lowPointDistance'].filter(field => shot.values[field] == null);
    const row = { ...tangent, dependencies: ancestry(shot.measurements, inputs) };
    if (geometryDependencyConflict(shot, inputs, solved)) return { ...row, status: 'DEPENDENT_INPUTS' };
    const arc = window.PhysicsSwingGeometry.fromAttackAngle({ handedness: shot.handedness,
      swingDirection: projection.swingDirection[0], swingPlane: row.plane[0], attackAngle: row.attackAngle,
      swingRadius: 1, lengthUnit: 'in' });
    if (arc.status !== 'OK') return { ...row, status: 'NO_FEASIBLE_SOLUTION' };

    const coefficient = arc.solutions[0].lowPointDistance;
    const measuredRadius = inches(shot, 'swingRadius'), measuredLow = inches(shot, 'lowPointDistance');
    const radius = measuredRadius ?? fixed.swingRadius ?? null, low = measuredLow ?? fixed.lowPointDistance ?? null;
    if (radius != null && radius <= 0
      || measuredRadius != null && fixed.swingRadius != null && !modelMatches(measuredRadius, fixed.swingRadius)
      || measuredLow != null && fixed.lowPointDistance != null && !modelMatches(measuredLow, fixed.lowPointDistance)) {
      return { ...row, status: 'MEASUREMENTS_CONFLICT_WITH_HELD_VALUE' };
    }
    const references = useReferences ? shot.approvedReferences : null;
    // Reference intervals bound an assumed parameter. A known or solved value
    // can sit outside a reference range without altering that range.
    let radiusDomain = radius == null ? null : [radius, radius];
    if (low != null && coefficient !== 0) {
      const required = low / coefficient;
      if (!Number.isFinite(required) || required <= 0) return { ...row, status: 'NO_FEASIBLE_SOLUTION' };
      radiusDomain = intersect(radiusDomain ?? [0, Infinity], [required, required]);
      if (!radiusDomain) return { ...row, status: 'NO_FEASIBLE_SOLUTION' };
    }
    if (coefficient === 0 && low != null && low !== 0) return { ...row, status: 'NO_FEASIBLE_SOLUTION' };
    const referenceRadiusApplied = radiusDomain == null && references?.radius != null;
    if (radiusDomain == null) radiusDomain = references?.radius ?? [0, Infinity];
    const interval = held === 'swingRadius' ? radiusDomain
      : scaledInterval(radiusDomain, coefficient);
    return { ...row, status: 'FEASIBLE', projection, interval, radiusDomain, coefficient, referenceRadiusApplied };
  }

  function circularGroup(rows, held, requested, fixed, useReferences) {
    const prepared = rows.map(row => circularRow(row, fixed, useReferences, held));
    const failure = prepared.find(row => row.status !== 'FEASIBLE');
    if (failure) return { status: failure.status, solutions: [], rows: prepared };
    const physical = held === 'swingRadius' ? [0, Infinity] : [-Infinity, Infinity];
    const bound = requested ? intersect(requested, physical) : physical;
    const interval = prepared.reduce((current, row) => current && intersect(current, row.interval), bound);
    const zeroAllowed = held === 'lowPointDistance' && prepared.every(row => row.coefficient === 0);
    if (!interval || !zeroAllowed && interval[0] === 0 && interval[1] === 0) {
      return { status: 'NO_FEASIBLE_SOLUTION', solutions: [], rows: prepared };
    }
    const serializable = values => values.map(number);
    const endpointIncluded = value => Number.isFinite(value) && (value !== 0 || zeroAllowed);
    const projections = prepared.map(row => {
      const { coefficient } = row;
      // The circular bounds use this same tangent. Keep its identified angles
      // attached so a downstream scenario cannot replace them with assumptions.
      return { ...row.projection, dependencies: row.dependencies, lowPointPerInchOfRadius: coefficient,
        referenceRadiusApplied: row.referenceRadiusApplied,
        swingRadius: serializable(held === 'swingRadius' ? interval : coefficient === 0 ? row.radiusDomain
          : scaledInterval(interval, 1 / coefficient)),
        lowPointDistance: serializable(held === 'lowPointDistance' ? interval : scaledInterval(interval, coefficient)),
      };
    });
    const reference = prepared[0];
    const varying = held === 'swingRadius' ? 'lowPointDistance' : 'swingRadius';
    const slope = row => held === 'swingRadius' ? row.coefficient : row.coefficient === 0 ? null : 1 / row.coefficient;
    const variation = prepared.slice(1).flatMap(row => {
      const before = slope(reference), after = slope(row);
      return before == null || after == null ? [] : [{ shotId: row.shot.id, referenceId: reference.shot.id,
        field: varying, interval: serializable(scaledInterval(interval, after - before)) }];
    });
    return { status: 'FEASIBLE', rows: prepared, solutions: [{ heldInterval: serializable(interval),
      lowerHeldEndpointIncluded: endpointIncluded(interval[0]), upperHeldEndpointIncluded: endpointIncluded(interval[1]),
      projections, variation }] };
  }

  function constrainedGeometry(spec, shots, minimum = 2) {
    const shotIds = unique(spec.shotIds ?? []);
    const held = spec.hold;
    const { fixed = {}, range, value, useClubReferences = true } = spec;
    const angular = held === 'swingPlane' || held === 'swingDirection';
    const requested = value == null ? range : [value, value];
    const summary = { id: spec.id, held, shotIds, fixed, scope: angular ? 'PLANAR_TANGENT_ONLY' : 'FIXED_TANGENT_CIRCULAR_ARC',
      boundsMethod: angular ? 'EXACT_MONOTONE_PLANAR_PROJECTION' : 'EXACT_LINEAR_PROJECTION_UNDER_CIRCULAR_MODEL',
      classification: 'CONDITIONAL_MODEL_ONLY', provenance: 'derived_by_app', unit: angular ? 'deg' : 'in',
      assumptions: ['Held parameters are common across the selected shots. Measurements remain unchanged.',
        angular ? 'Angles alone constrain the tangent. Swing radius and Low Point Distance are outside this calculation.'
          : 'Each shot has a fixed tangent plane and phase. Low Point Distance is the signed target-axis projection of a circular arc.'],
    };
    const finish = (status, solutions = [], rows = []) => ({ ...summary, status, solutions,
      inputs: rows.map(({ shot, status, dependencies }) => ({ shotId: shot.id, status, dependencies })) });
    const fixedFields = angular ? ['swingPlane', 'swingDirection'] : geometry;
    if (!geometry.includes(held) || !fixed || typeof fixed !== 'object' || Array.isArray(fixed)
      || value != null && range != null || requested != null && !validRange(requested)
      || held === 'swingDirection' && requested && requested[1] - requested[0] > 360
      || Object.keys(fixed).some(field => !fixedFields.includes(field) || !Number.isFinite(fixed[field]))) return finish('INVALID_CONSTRAINT');
    const group = shotIds.map(id => shots.get(id));
    if (group.length < minimum || group.some(shot => !shot)) return finish('INSUFFICIENT_DATA');
    if (unique(group.map(shot => shot.handedness)).length > 1
      || unique(group.map(shot => shot.clubId).filter(Boolean)).length > 1
      || unique(group.map(shot => shot.club?.trim().toLowerCase()).filter(Boolean)).length > 1) return finish('MIXED_SHOT_CONTEXT');

    const rows = group.map(shot => planarRow(shot, { ...fixed, ...(value != null && angular ? { [held]: value } : {}) }, useClubReferences));
    const failure = rows.find(row => row.status !== 'FEASIBLE');
    if (failure) return finish(failure.status, [], rows);
    const bound = fixed[held] != null ? intersect(requested ?? [fixed[held], fixed[held]], [fixed[held], fixed[held]]) : requested;
    if (fixed[held] != null && !bound) return finish('NO_FEASIBLE_SOLUTION', [], rows);
    if (angular) {
      const solutions = planarGroup(rows, held, bound);
      return finish(solutions.length ? 'FEASIBLE' : 'NO_FEASIBLE_SOLUTION', solutions, rows);
    }
    const circular = circularGroup(rows, held, bound, fixed, useClubReferences);
    return finish(circular.status, circular.solutions, circular.rows);
  }

  function benchmarkCheck(shot, factor) {
    const key = { attackAngle: 'attack', swingPlane: 'plane', swingRadius: 'radius', lowPointDistance: 'lowPoint' }[factor];
    const reference = key && shot.approvedReferences?.[key];
    const value = shot.values[factor];
    const unit = key === 'radius' || key === 'lowPoint' ? 'in' : 'deg';
    if (!reference || value == null || shot.readings[factor]?.reported.unit !== unit) return null;
    const [low, high] = reference;
    return {
      shotId: shot.id, model: 'approved_club_reference', reference, unit, value,
      status: value < low ? 'BELOW_REFERENCE' : value > high ? 'ABOVE_REFERENCE' : 'INSIDE_REFERENCE',
      deviationFromRange: value < low ? value - low : value > high ? value - high : 0,
      dependencies: ancestry(shot.measurements, [factor]),
      assumptions: ['A club reference describes context. It does not establish the cause or a target for this player.'],
    };
  }

  function headingConstraint(shot, factor) {
    if (!centered(shot, ['launchDirection']) || shot.faceReference !== 'local'
      || shot.clubFamily == null || shot.clubFamily === 'wedge') return null;
    const other = factor === 'faceAngle' ? 'clubPath' : 'faceAngle';
    const launch = shot.values.launchDirection, origin = shot.values[other];
    if (shot.values[factor] != null || ![launch, origin].every(Number.isFinite)) return null;
    const delta = wrap(launch - origin);
    const low = factor === 'faceAngle' ? Math.min(delta, 2 * delta) : delta < 0 ? -90 : 2 * delta;
    const high = factor === 'faceAngle' ? Math.max(delta, 2 * delta) : delta < 0 ? 2 * delta : 90;
    const min = Math.max(-90, low), max = Math.min(90, high);
    const status = Math.abs(delta) >= (factor === 'faceAngle' ? 90 : 45) ? 'NO_SOLUTION_ON_BRANCH'
      : factor === 'clubPath' && delta === 0 ? 'UNDERDETERMINED' : 'CONDITIONAL_INTERVAL';
    return {
      shotId: shot.id, status, model: 'face_dominant_launch_envelope', unit: 'deg',
      origin, relativeInterval: status === 'CONDITIONAL_INTERVAL' ? [min, max] : null,
      endpointsIncluded: status === 'CONDITIONAL_INTERVAL' ? [min !== -90, max !== 90] : null,
      dependencies: ancestry(shot.measurements, [other, 'launchDirection', ...centerDependencies({ id: 'start_envelope' }, shot)]),
      assumptions: ['Verified centered local face. Launch lies between face direction and the midpoint toward path on the forward angular branch.'],
    };
  }

  function sessionReferences(problem, cases, pairs, shots) {
    const affected = new Set(problem.shotIds);
    return cases.flatMap(shot => {
      const pairedIds = pairs.filter(pair => pair.shotId === shot.id).map(pair => pair.referenceId);
      const declared = unique([...pairedIds, ...(problem.referenceShotIds ?? [])]);
      const ids = declared.length ? declared : [...shots.keys()];
      return ids.flatMap(id => {
        const reference = shots.get(id);
        if (!reference || affected.has(id) || shot.handedness !== reference.handedness) return [];
        const clubKey = item => item.club?.trim().toLowerCase();
        const sameClub = shot.clubId || reference.clubId ? shot.clubId && shot.clubId === reference.clubId
          : clubKey(shot) && clubKey(shot) === clubKey(reference);
        if (!sameClub) return [];
        const observed = difference(shot, reference, problem.metric);
        if (observed == null || !sameDirection(observed, problem.direction)) return [];
        return [{ shot, reference, source: declared.length ? 'DECLARED_REFERENCE' : 'SESSION_OUTCOME_REFERENCE', observed }];
      });
    });
  }

  function launchComponentChange(factor, shot, reference) {
    if (!['ballSpeed', 'launchAngle'].includes(factor)) return null;
    const { ballSpeed: speed, launchAngle: angle } = reference.values;
    const value = shot.values[factor];
    if (![angle, value].every(Number.isFinite)) return null;
    if (!Number.isFinite(speed)) {
      return factor === 'launchAngle' ? {
        model: 'launch_direction_unit_vector', unit: 'ratio',
        verticalDelta: Math.sin(value * RAD) - Math.sin(angle * RAD),
        horizontalDelta: Math.cos(value * RAD) - Math.cos(angle * RAD),
        heldAtReference: {},
      } : null;
    }
    const changedSpeed = factor === 'ballSpeed' ? value : speed;
    const changedAngle = factor === 'launchAngle' ? value : angle;
    return {
      model: 'launch_velocity_components', unit: 'mph',
      verticalDelta: changedSpeed * Math.sin(changedAngle * RAD) - speed * Math.sin(angle * RAD),
      horizontalDelta: changedSpeed * Math.cos(changedAngle * RAD) - speed * Math.cos(angle * RAD),
      heldAtReference: factor === 'ballSpeed' ? { launchAngle: angle } : { ballSpeed: speed },
    };
  }

  function channelPattern(channel, problem, shot, reference, contextFields, allowBridge = true) {
    const delta = difference(shot, reference, channel);
    if (delta == null) return { status: 'CHANNEL_UNMEASURED', delta };
    if (delta === 0) return { status: 'CHANNEL_UNCHANGED', delta };
    const component = launchComponentChange(channel, shot, reference);
    const involved = component?.model === 'launch_velocity_components' ? ['ballSpeed', 'launchAngle'] : [channel];
    contextFields.push(...involved);
    let direction = null;
    if (channel === problem.metric || problem.metric === 'offline' && ['launchDirection', 'spinAxis'].includes(channel)) {
      direction = Math.sign(delta);
    } else if (problem.metric === 'apex') {
      if (component) direction = Math.sign(component.verticalDelta);
      else if (channel === 'ballSpeed') direction = Math.sign(delta);
    } else if (problem.metric === 'carry' && channel === 'ballSpeed') {
      direction = Math.sign(delta);
    } else if (problem.metric === 'carry' && channel === 'launchAngle') {
      return { status: 'LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED', delta, component, involved };
    }
    if (direction == null && allowBridge && ['clubPath', 'attackAngle'].includes(channel)) {
      const links = mechanisms.filter(mechanism => mechanism.factors.includes(channel) && ballChannels.includes(mechanism.channel));
      const bridges = links.flatMap(mechanism => {
        const downstream = channelPattern(mechanism.channel, problem, shot, reference, [], false);
        const prediction = evaluateMechanism(mechanism, channel, shot, reference, delta);
        if (downstream.status !== 'CHANNEL_CHANGE_ALIGNS' || !prediction || !sameDirection(prediction.sign, downstream.delta)) return [];
        const fields = localFields(mechanism, channel, prediction);
        const observed = [...new Set([...(downstream.involved ?? []), mechanism.channel, problem.metric])];
        if (![shot, reference].every(item => independent(item, observed, fields) && independent(item, fields, observed))) return [];
        return [{ channel: mechanism.channel, mechanism: mechanism.id, fields: [...fields, ...observed] }];
      });
      if (bridges.length) {
        const ancestryFields = bridges.flatMap(bridge => bridge.fields);
        contextFields.push(...ancestryFields);
        return { status: 'CHANNEL_CHANGE_ALIGNS', delta, involved: [channel], bridges };
      }
    }
    return {
      status: direction == null ? 'CHANNEL_CHANGE_DIRECTION_UNRESOLVED'
        : sameDirection(direction, problem.direction) ? 'CHANNEL_CHANGE_ALIGNS' : 'CHANNEL_CHANGE_OPPOSES',
      delta, component, involved,
    };
  }

  function relevanceFor(mechanism, factor, problem, refs, shotConstraints) {
    const evidence = refs.map(({ shot, reference, source, observed }) => {
      const fields = [problem.metric, mechanism.channel, ...inputFields(factor)];
      // A launch quantity is the changed channel even when the immediate
      // response of this mechanism is the downstream flight outcome.
      const channel = mechanism.id === 'flight_transport' ? factor : mechanism.channel;
      const pattern = channelPattern(channel, problem, shot, reference, fields);
      const gear = mechanism.id === 'wood_gear_effect';
      const changed = gear ? difference(shot, reference, 'strikeOffset') : factorDifference(shot, reference, factor);
      const prediction = changed == null || changed === 0 || mechanism.id === 'flight_transport'
        ? null : evaluateMechanism(mechanism, factor, shot, reference, changed);
      const modelInputs = prediction ? localFields(mechanism, factor, prediction) : [];
      fields.push(...modelInputs);
      const supportingFields = [...new Set([...(pattern.involved ?? [channel]), problem.metric])];
      const upstream = supportingFields.filter(field => field !== problem.metric);
      const channelIndependent = [shot, reference].every(item => independent(item, supportingFields)
        && independent(item, upstream, [problem.metric]) && independent(item, [problem.metric], upstream));
      const factorIndependent = mechanism.id === 'flight_transport' || modelInputs.length > 0
        && [shot, reference].every(item => independent(item, supportingFields, modelInputs)
          && independent(item, modelInputs, supportingFields));
      const localLaunch = pattern.status === 'LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED' && mechanism.id !== 'flight_transport';
      let status = pattern.status;
      if (pattern.status === 'CHANNEL_CHANGE_ALIGNS' || localLaunch) {
        if (!channelIndependent) status = 'DESCRIPTIVE_ONLY';
        else if (changed == null) status = 'RELEVANT_CHANNEL_FACTOR_UNMEASURED';
        else if (changed === 0) status = 'FACTOR_UNCHANGED';
        else if (mechanism.id === 'flight_transport') status = 'DATA_SUPPORTED_RELEVANCE';
        else if (!prediction) status = 'FACTOR_CHANGE_DIRECTION_UNRESOLVED';
        else if (!factorIndependent) status = 'DESCRIPTIVE_ONLY';
        else if (!sameDirection(prediction.sign, pattern.delta)) status = 'FACTOR_CHANGE_OPPOSES';
        else status = localLaunch ? 'LOCAL_LAUNCH_RESPONSE_RELEVANCE' : 'DATA_SUPPORTED_RELEVANCE';
      }
      return {
        shotId: shot.id, referenceId: reference.id, source, status, channel, outcomeDelta: observed,
        channelDelta: pattern.delta, factorDelta: changed, sensitivity: pattern.component ?? null, bridges: pattern.bridges ?? [],
        scope: localLaunch ? 'LOCAL_LAUNCH_RESPONSE_ONLY'
          : pattern.status === 'LAUNCH_CHANGE_CARRY_EFFECT_UNRESOLVED' ? 'LAUNCH_VECTOR_ONLY' : 'CONDITIONAL_OUTCOME_RELEVANCE',
        predictedResponseDelta: prediction?.predictedDelta ?? null,
        dependencies: {
          affected: ancestry(shot.measurements, [...fields, ...centerDependencies(mechanism, shot)]),
          reference: ancestry(reference.measurements, [...fields, ...centerDependencies(mechanism, reference)]),
        },
      };
    });
    return {
      observations: evidence,
      constraints: shotConstraints,
    };
  }

  function hypotheses(problem, cases, pairs, shots) {
    const refs = sessionReferences(problem, cases, pairs, shots);
    const candidates = new Map();
    for (const mechanism of relevantMechanisms(problem.metric)) {
      if (mechanism.id === 'wood_gear_effect' && cases.length && !cases.some(mayUseGearEffect)) continue;
      for (const factor of mechanism.factors) {
        if (!candidates.has(factor)) candidates.set(factor, {
          factor, layer: ballChannels.includes(factor) ? 'ball_launch' : geometry.includes(factor) ? 'swing_geometry' : 'impact',
          level: 'PHYSICS_COMPATIBLE_HYPOTHESIS', mechanisms: [], comparisons: [],
          missingByShot: cases.map(shot => ({
            shotId: shot.id, fields: inputFields(factor).filter(field => shot.values[field] == null),
          })).filter(item => item.fields.length),
        });
        const candidate = candidates.get(factor);
        const checks = cases.flatMap(shot => {
          if (mechanism.id === 'start_envelope' && fitsLaunchEnvelope(shot) === false) {
            return [{ shotId: shot.id, status: 'OUTSIDE_CONDITIONAL_LAUNCH_ENVELOPE' }];
          }
          if (mechanism.id === 'dplane_tilt' && centeredTiltConflict(shot)) {
            return [{ shotId: shot.id, status: 'OPPOSITE_TILT_AND_SPIN_AXIS_UNDER_CENTERED_MODEL' }];
          }
          return [];
        });
        const constraints = cases.flatMap(shot => {
          const heading = mechanism.id === 'start_envelope' ? headingConstraint(shot, factor) : null;
          return [heading, benchmarkCheck(shot, factor), ...shot.inverses.filter(inverse => inverse.factor === factor),
            geometry.includes(factor) && shot.geometryScenarios ? { shotId: shot.id, status: shot.geometryScenarios.status,
              model: 'approved_geometry_reference_scenarios', source: 'observations.geometryScenarios' } : null,
            ['swingPlane', 'swingDirection'].includes(factor) && shot.values[factor] == null && shot.geometryBounds.status === 'FEASIBLE'
              ? { shotId: shot.id, status: shot.geometryBounds.status, model: 'planar_tangent_bounds',
                source: 'observations.geometryBounds' } : null].filter(Boolean);
        });
        const relevance = relevanceFor(mechanism, factor, problem, refs, constraints);
        candidate.mechanisms.push({ id: mechanism.id, response: mechanism.channel, assumptions: mechanism.assumptions, checks, relevance });
        for (const pair of pairs) {
          const evidence = association(mechanism, factor, problem, pair, shots);
          if (evidence) candidate.comparisons.push({ mechanism: mechanism.id, ...evidence });
        }
      }
    }
    for (const candidate of candidates.values()) {
      if (candidate.comparisons.some(comparison => comparison.status === 'SUPPORTED')) candidate.level = 'COMPARISON_SUPPORTED_ASSOCIATION';
      const records = candidate.mechanisms.flatMap(mechanism => mechanism.relevance.observations);
      const counts = {}, shotIdsByStatus = {};
      for (const record of records) {
        counts[record.status] = (counts[record.status] ?? 0) + 1;
        (shotIdsByStatus[record.status] ??= new Set()).add(record.shotId);
      }
      candidate.relevance = {
        counts,
        shotIdsByStatus: Object.fromEntries(Object.entries(shotIdsByStatus)
          .map(([status, ids]) => [status, unique([...ids])])),
        status: counts.DATA_SUPPORTED_RELEVANCE ? 'DATA_SUPPORTED_RELEVANCE'
          : records.some(record => record.channelDelta != null) ? 'OBSERVED_CONTEXT' : candidate.mechanisms.some(mechanism => mechanism.relevance.constraints.length)
            ? 'CONDITIONAL_MODEL_ONLY' : 'PHYSICAL_POSSIBILITY_ONLY',
      };
    }
    return [...candidates.values()].sort((a, b) => compareText(a.factor, b.factor));
  }

  function analyze(input = {}) {
    const rawShots = input?.shots ?? [];
    const ids = new Map();
    for (const shot of rawShots) {
      if (typeof shot.id === 'string') ids.set(shot.id, (ids.get(shot.id) ?? 0) + 1);
    }
    const shots = new Map(rawShots.filter(shot => ids.get(shot.id) === 1)
      .sort((a, b) => compareText(a.id, b.id)).map(raw => [raw.id, context(raw)]));
    for (const shot of shots.values()) {
      shot.inverses = [...swingInverses(shot), dPlaneInverse(shot)].filter(Boolean);
      shot.approvedReferences = approvedReferences(shot);
      shot.geometryScenarios = geometryScenarios(shot, shot.approvedReferences);
      shot.geometryBounds = constrainedGeometry({ hold: 'swingPlane', shotIds: [shot.id] }, shots, 1);
    }
    const pairs = [...(input?.comparisons ?? [])].sort((a, b) =>
      compareText(a.shotId, b.shotId) || compareText(a.referenceId, b.referenceId)
      || Number(b.isolationVerified === true) - Number(a.isolationVerified === true));
    const outcomes = [...(input?.problems ?? [])].sort((a, b) => compareText(a.id, b.id)).map(problem => {
      const shotIds = unique(problem.shotIds ?? []);
      const cases = shotIds.map(id => shots.get(id)).filter(Boolean);
      const candidates = hypotheses({ ...problem, shotIds }, cases, pairs, shots);
      const supported = candidates.filter(candidate => candidate.level === 'COMPARISON_SUPPORTED_ASSOCIATION');
      const isolated = supported.length === 1 && supported[0].comparisons.every(pair => pair.isolatedWithinModel);
      const primaryFactor = isolated ? supported[0].factor : null;
      if (isolated) supported[0].level = 'ISOLATED_PRIMARY_FACTOR';
      return {
        id: problem.id, metric: problem.metric, direction: problem.direction, shotIds,
        missingShotIds: shotIds.filter(id => !shots.has(id)), candidates, primaryFactor,
      };
    });
    return {
      frame: 'physical',
      observations: [...shots.values()].map(shot => ({
        shotId: shot.id,
        assumptions: { faceReference: shot.faceReference, clubFamily: shot.clubFamily ?? null,
          centeredContact: shot.centeredContact ?? null,
          centeredContactDependencies: ancestry(shot.measurements, Array.isArray(shot.centeredContactDependsOn)
            ? shot.centeredContactDependsOn.filter(field => typeof field === 'string') : []) },
        readings: Object.fromEntries(Object.entries(shot.readings).map(([key, reading]) => [key, reading && {
          ...reading, level: reading.reported.provenance === 'measured' ? 'MEASURED_OBSERVATION' : 'REPORTED_OBSERVATION',
        }])),
        residuals: shot.residuals,
        inverses: shot.inverses,
        approvedReferences: shot.approvedReferences,
        geometryScenarios: shot.geometryScenarios,
        geometryBounds: shot.geometryBounds,
      })),
      outcomes,
      geometryConstraints: [...(input?.geometryConstraints ?? [])].sort((a, b) => compareText(a.id, b.id))
        .map(spec => constrainedGeometry(spec, shots)),
      duplicateShotIds: unique([...ids].filter(([, count]) => count > 1).map(([id]) => id)),
    };
  }

  window.PhysicsReverseInference = Object.freeze({ analyze });
})();
