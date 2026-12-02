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
    clubPath: 'deg', faceAngle: 'deg', attackAngle: 'deg', dynamicLoft: 'deg', spinLoft: 'deg',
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

  function hypotheses(problem, cases, pairs, shots) {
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
        candidate.mechanisms.push({ id: mechanism.id, response: mechanism.channel, assumptions: mechanism.assumptions, checks });
        for (const pair of pairs) {
          const evidence = association(mechanism, factor, problem, pair, shots);
          if (evidence) candidate.comparisons.push({ mechanism: mechanism.id, ...evidence });
        }
      }
    }
    for (const candidate of candidates.values()) {
      if (candidate.comparisons.some(comparison => comparison.status === 'SUPPORTED')) candidate.level = 'COMPARISON_SUPPORTED_ASSOCIATION';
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
        inverses: [...swingInverses(shot), dPlaneInverse(shot)].filter(Boolean),
      })),
      outcomes,
      duplicateShotIds: unique([...ids].filter(([, count]) => count > 1).map(([id]) => id)),
    };
  }

  window.PhysicsReverseInference = Object.freeze({ analyze });
})();
