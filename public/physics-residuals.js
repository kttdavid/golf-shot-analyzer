/* Standalone comparison of geometry results against separately reported readings. */
(() => {
  const TARGET_PROJECTION = 'target_forward_projection_positive_after_impact';
  const metersPerUnit = { mm: 0.001, cm: 0.01, m: 1, in: 0.0254, ft: 0.3048, yd: 0.9144 };
  const sourceKinds = ['measured', 'calculated_by_device', 'derived_by_app', 'unknown'];
  const deliveryFields = ['clubPath', 'faceAngle', 'attackAngle', 'dynamicLoft'];
  const dPlaneDependencies = [...deliveryFields, 'faceToPath', 'spinLoft', 'dPlaneTilt', 'spinAxis'];
  const metrics = {
    spinLoft: { convention: 'angle_between_delivery_vectors', min: 0, max: 180 },
    dPlaneTilt: { convention: 'dplane_tilt', min: -90, max: 90, horizontalSign: true },
    spinAxis: { convention: 'dplane_tilt', min: -90, max: 90, horizontalSign: true },
    clubPath: { convention: 'target_line_yaw', horizontalSign: true, circular: true },
    attackAngle: { convention: 'impact_elevation', min: -90, max: 90 },
    lowPointDistance: { convention: TARGET_PROJECTION, length: true },
  };
  const swingAnchors = {
    attackAngle: 'fromAttackAngle',
    clubPath: 'fromClubPath',
    lowPointDistance: 'fromLowPointDistance',
  };
  const metricKeys = Object.keys(metrics);
  const zero = value => value === 0 ? 0 : value;
  const owns = (object, key) => Object.hasOwn(object, key);

  function wrapDegrees(value) {
    const wrapped = value % 360;
    return zero(wrapped >= 180 ? wrapped - 360 : wrapped < -180 ? wrapped + 360 : wrapped);
  }

  function metadata(reading, frame) {
    return {
      value: reading.value ?? null,
      unit: reading.unit ?? null,
      provenance: sourceKinds.includes(reading.provenance) ? reading.provenance : 'unknown',
      source: reading.source ?? null,
      convention: reading.convention ?? null,
      frame: reading.frame ?? frame,
      faceReference: reading.faceReference ?? null,
      quality: reading.quality ?? null,
      independentOfInputs: reading.independentOfInputs === true,
      dependsOn: Array.isArray(reading.dependsOn) ? reading.dependsOn.filter(field => typeof field === 'string') : [],
    };
  }

  function normalizeMeasurement(metric, reading, { frame, handedness, lengthUnit }) {
    const reported = reading == null ? null : metadata(reading, frame);
    const result = { reported, value: null, status: 'MEASUREMENT_MISSING' };
    if (reported?.value == null) return result;

    const rule = metrics[metric];
    const { value, unit, convention, frame: measurementFrame, quality } = reported;
    let status = 'COMPARABLE';
    let normalized = value;
    if (!Number.isFinite(value) || value < (rule.min ?? -Infinity) || value > (rule.max ?? Infinity)) {
      status = 'INVALID_MEASUREMENT';
    } else if (quality != null && quality !== 'valid') {
      status = 'MEASUREMENT_UNRELIABLE';
    } else if (convention !== rule.convention) {
      status = 'INCOMPATIBLE_CONVENTION';
    } else if (rule.length) {
      if (!owns(metersPerUnit, unit)) status = 'INCOMPATIBLE_UNIT';
      else if (!owns(metersPerUnit, lengthUnit)) status = 'MODEL_LENGTH_UNIT_UNAVAILABLE';
      else normalized *= metersPerUnit[unit] / metersPerUnit[lengthUnit];
    } else if (unit !== 'deg') {
      status = 'INCOMPATIBLE_UNIT';
    } else if (rule.horizontalSign) {
      if (measurementFrame === 'app_normalized' && handedness === 'left') normalized = -value;
      else if (measurementFrame !== 'physical' && !(measurementFrame === 'app_normalized' && handedness === 'right')) {
        status = 'INCOMPATIBLE_FRAME';
      }
      if (rule.circular) normalized = wrapDegrees(normalized);
    }
    if (!Number.isFinite(normalized)) status = 'INVALID_MEASUREMENT';
    return { reported, status, value: status === 'COMPARABLE' ? zero(normalized) : null };
  }

  function runSwing(swing, options, readings) {
    const { swingDirection, swingPlane, swingRadius, lengthUnit = null, phase = null, anchor = null } = swing;
    const { handedness, frame } = options;
    const phaseDependsOn = Array.isArray(swing.phaseDependsOn)
      ? swing.phaseDependsOn.filter(field => typeof field === 'string') : [];
    const inputs = {
      swingDirection: swingDirection ?? null, swingPlane: swingPlane ?? null, swingRadius: swingRadius ?? null,
      lengthUnit, phase, anchor, frame, handedness,
    };
    const result = (status, reason) => ({ status, reasonCodes: [reason], conventions: null, solutions: [] });
    const common = { handedness, frame, swingDirection, swingPlane, swingRadius, lengthUnit };
    const modelInputs = ['swingDirection', 'swingPlane'];
    if (swingRadius != null) modelInputs.push('swingRadius');
    if (anchor == null) {
      return {
        ...window.PhysicsSwingGeometry.forward({ ...common, phase }),
        inputs, modelInputs: [...modelInputs, 'phase', ...phaseDependsOn],
        reused: phaseDependsOn,
      };
    }
    if (!['physical', 'app_normalized'].includes(frame)) {
      return { ...result('INVALID_INPUT', 'INVALID:frame'), inputs, modelInputs, reused: [] };
    }
    if (!owns(swingAnchors, anchor) || phase != null) {
      return { ...result('INVALID_INPUT', 'SELECT_EXPLICIT_PHASE_OR_ONE_VALID_ANCHOR'), inputs, modelInputs, reused: [] };
    }
    const reading = readings[anchor];
    const reused = [anchor, ...(reading.reported?.dependsOn ?? [])];
    inputs.anchorValue = reading.value;
    inputs.anchorUnit = metrics[anchor].length ? lengthUnit : 'deg';
    const anchored = reading.status === 'COMPARABLE'
      ? window.PhysicsSwingGeometry[swingAnchors[anchor]]({
        ...common,
        // Normalize direction once as well when an already physical anchor is supplied.
        swingDirection: frame === 'app_normalized' && handedness === 'left' && Number.isFinite(swingDirection)
          ? -swingDirection : swingDirection,
        frame: 'physical',
        [anchor]: reading.value,
      })
      : result('ANCHOR_UNAVAILABLE', reading.status);
    return {
      ...anchored, inputs,
      modelInputs: [...modelInputs, ...reused], reused,
    };
  }

  function independent(reading, modelInputs) {
    return reading?.provenance === 'measured' && reading.independentOfInputs
      && !reading.dependsOn.some(field => modelInputs.includes(field));
  }

  function comparison(metric, reading, calculated, gate, modelInputs) {
    const status = reading.status === 'COMPARABLE' ? gate : reading.status;
    const difference = status === 'COMPARABLE' ? reading.value - calculated.value : null;
    const overflow = difference != null && !Number.isFinite(difference);
    const residual = difference == null || overflow ? null
      : zero(metrics[metric].circular ? wrapDegrees(difference) : difference);
    return {
      status: overflow ? 'RESIDUAL_OUT_OF_NUMERIC_RANGE' : status,
      measured: reading.reported,
      calculated,
      normalizedMeasuredValue: reading.value,
      residual,
      residualUnit: residual == null ? null : calculated.unit,
      independentEvidenceEligible: residual != null && independent(reading.reported, modelInputs),
    };
  }

  function analyze(input = {}) {
    const { handedness = null, frame = 'physical' } = input ?? {};
    const dPlane = input?.dPlane ?? {};
    const swing = input?.swing ?? {};
    const measurements = input?.measurements ?? {};
    const options = { handedness, frame, lengthUnit: swing.lengthUnit };
    const readings = Object.fromEntries(metricKeys.map(metric =>
      [metric, normalizeMeasurement(metric, measurements[metric], options)]));
    const axis = readings.spinAxis;
    const delivery = Object.fromEntries(deliveryFields.map(field => [field, dPlane[field] ?? null]));
    const faceReference = dPlane.faceReference ?? 'unknown';
    const dPlaneResult = window.PhysicsDPlane.calculate({
      ...delivery, handedness, frame, faceReference,
      spinAxis: axis.status === 'COMPARABLE' ? {
        degrees: axis.value, frame: 'physical', convention: 'dplane_tilt',
        provenance: axis.reported.provenance,
        independentOfDelivery: independent(axis.reported, dPlaneDependencies),
      } : undefined,
    });

    const dPlanePrediction = value => ({ value, unit: 'deg', provenance: 'derived_by_app', model: 'd_plane' });
    const validLoft = dPlaneResult.status === 'OK' || dPlaneResult.status === 'NEAR_ZERO_SPIN_LOFT'
      || dPlaneResult.reasonCodes.includes('PARALLEL_INPUT_VECTORS');
    function dPlaneGate(metric, valid) {
      if (!valid) return 'MODEL_UNAVAILABLE';
      return ['local', 'center'].includes(faceReference) && readings[metric].reported?.faceReference === faceReference
        ? 'COMPARABLE' : 'FACE_REFERENCE_UNCONFIRMED_OR_MISMATCHED';
    }

    const swingResult = runSwing(swing, options, readings);
    const swingComparisons = ['clubPath', 'attackAngle', 'lowPointDistance'].map(metric => {
      const solution = swingResult.status === 'OK' ? swingResult.solutions[0] : null;
      const value = solution?.[metric] ?? null;
      const calculated = {
        value, unit: metrics[metric].length ? swing.lengthUnit ?? null : 'deg',
        provenance: 'derived_by_app', model: 'swing_geometry',
      };
      const reusedInSolution = swingResult.solutions.length > 0 && swingResult.reused.includes(metric);
      const gate = reusedInSolution ? 'MEASUREMENT_USED_BY_MODEL'
        : swingResult.status === 'MULTIPLE_SOLUTIONS' ? 'AMBIGUOUS_MODEL'
        : value == null ? 'MODEL_UNAVAILABLE' : 'COMPARABLE';
      return [metric, comparison(metric, readings[metric], calculated, gate, swingResult.modelInputs)];
    });

    return {
      frame: 'physical',
      difference: 'measured_minus_calculated',
      comparisons: {
        spinLoft: comparison('spinLoft', readings.spinLoft, dPlanePrediction(dPlaneResult.spinLoftDegrees),
          dPlaneGate('spinLoft', validLoft), dPlaneDependencies),
        dPlaneTilt: comparison('dPlaneTilt', readings.dPlaneTilt, dPlanePrediction(dPlaneResult.dPlaneTiltDegrees),
          dPlaneGate('dPlaneTilt', dPlaneResult.status === 'OK'), dPlaneDependencies),
        spinAxis: comparison('spinAxis', axis, dPlanePrediction(dPlaneResult.dPlaneTiltDegrees),
          dPlaneResult.spinAxisComparison.status, dPlaneDependencies),
        ...Object.fromEntries(swingComparisons),
      },
      models: {
        dPlane: {
          status: dPlaneResult.status, reasonCodes: dPlaneResult.reasonCodes,
          provenance: dPlaneResult.provenance.geometry, assumptions: dPlaneResult.assumptions,
          inputs: { ...delivery, faceReference, frame, handedness },
        },
        swing: swingResult,
      },
    };
  }

  window.PhysicsResiduals = Object.freeze({ analyze });
})();
