/* Standalone geometry; the report does not load this module. */
(() => {
  const RAD = Math.PI / 180;
  const HALF_PI = Math.PI / 2;
  const EPS = 64 * Number.EPSILON;
  const lengths = ['mm', 'cm', 'm', 'in', 'ft', 'yd'];
  const fieldRanges = {
    swingPlane: angle => angle > 0 && angle <= 90,
    phase: angle => Math.abs(angle) <= 90,
    attackAngle: angle => Math.abs(angle) <= 90,
    swingRadius: radius => radius > 0,
  };

  const zero = value => value === 0 ? 0 : value;
  const trig = value => Math.abs(value) <= EPS ? 0 : value;
  const isNonZero = value => Math.abs(value) > EPS;
  function wrapped(degrees) {
    const angle = degrees % 360;
    return zero(angle >= 180 ? angle - 360 : angle < -180 ? angle + 360 : angle);
  }
  const yawOf = (x, y) => wrapped(Math.atan2(x, y) / RAD);
  const normalAzimuth = value => wrapped(value) * RAD;

  function response(status, reason, solutions = []) {
    return {
      status,
      reasonCodes: reason == null ? [] : Array.isArray(reason) ? reason : [reason],
      solutions,
      provenance: 'derived_by_app',
      conventions: {
        frame: 'physical_xyz',
        axes: ['target_right', 'target_forward', 'up'],
        angles: 'degrees',
        phase: 'from_low_point_negative_before_positive_after_within_90_degrees',
        lowPointDistance: 'target_forward_projection_positive_after_impact',
        tangentModel: 'exact_inclined_plane',
        distanceModel: 'constant_radius_circle_approximation',
      },
    };
  }

  function inputContext(input, fields) {
    input ??= {};
    const { handedness, frame = 'physical', lengthUnit, swingRadius } = input;
    const withLengths = fields.includes('lowPointDistance') || fields.includes('swingRadius') || swingRadius != null;
    const required = [...fields, 'handedness', ...(withLengths ? ['lengthUnit'] : [])];
    const missing = required.filter(field => input[field] == null);
    if (missing.length) return response('INSUFFICIENT_DATA', missing.map(field => 'MISSING:' + field));
    const numeric = [...new Set([...fields, ...(swingRadius != null ? ['swingRadius'] : [])])];
    const invalid = numeric.filter(field =>
      !Number.isFinite(input[field]) || (fieldRanges[field] && !fieldRanges[field](input[field])));
    if (!['left', 'right'].includes(handedness)) invalid.push('handedness');
    if (!['physical', 'app_normalized'].includes(frame)) invalid.push('frame');
    if (withLengths && !lengths.includes(lengthUnit)) invalid.push('lengthUnit');
    if (invalid.length) {
      const horizontal = invalid.length === 1 && invalid[0] === 'swingPlane' && input.swingPlane === 0;
      return response(horizontal ? 'DEGENERATE_GEOMETRY' : 'INVALID_INPUT',
        horizontal ? 'HORIZONTAL_PLANE_HAS_NO_UNIQUE_LOW_POINT' : invalid.map(field => 'INVALID:' + field));
    }

    const hand = handedness === 'left' ? -1 : 1;
    const sign = frame === 'app_normalized' ? hand : 1;
    return {
      hand, lengthUnit, swingRadius,
      direction: normalAzimuth(sign * input.swingDirection),
      plane: input.swingPlane * RAD,
      phase: input.phase * RAD,
      attack: input.attackAngle * RAD,
      path: normalAzimuth(sign * input.clubPath),
      distance: input.lowPointDistance,
    };
  }

  function yCoefficients({ direction, plane, hand }) {
    return [trig(Math.cos(direction)), hand * trig(Math.cos(plane)) * trig(Math.sin(direction))];
  }

  function lowPointVector({ direction, plane, phase, hand, swingRadius }) {
    const along = trig(Math.sin(phase));
    const rise = 2 * Math.sin(phase / 2) ** 2;
    const sinDirection = trig(Math.sin(direction));
    const cosDirection = trig(Math.cos(direction));
    const across = -hand * trig(Math.cos(plane)) * rise;
    const up = Math.sin(plane) * rise;
    return [
      -swingRadius * (along * sinDirection + across * cosDirection),
      -swingRadius * (along * cosDirection - across * sinDirection),
      -swingRadius * up,
    ].map(zero);
  }

  function tangentComponents(plane, phase, hand) {
    const sine = trig(Math.sin(phase));
    return [trig(Math.cos(phase)), -hand * trig(Math.cos(plane)) * sine, Math.sin(plane) * sine];
  }

  function state({ direction, plane, phase, hand, swingRadius, lengthUnit }) {
    const [forward, lateral, up] = tangentComponents(plane, phase, hand);
    const sinDirection = trig(Math.sin(direction));
    const cosDirection = trig(Math.cos(direction));
    const tangent = [
      forward * sinDirection + lateral * cosDirection,
      forward * cosDirection - lateral * sinDirection,
      up,
    ].map(zero);
    const horizontal = Math.hypot(tangent[0], tangent[1]);
    const lowPointOffset = swingRadius == null ? null : lowPointVector({ direction, plane, phase, hand, swingRadius });
    if (lowPointOffset?.some(value => !Number.isFinite(value))) {
      return null;
    }
    return {
      swingDirection: wrapped(direction / RAD),
      swingPlane: plane / RAD,
      phase: zero(phase / RAD),
      attackAngle: zero(Math.atan2(tangent[2], horizontal) / RAD),
      clubPath: horizontal <= EPS ? null : yawOf(tangent[0], tangent[1]),
      clubPathStatus: horizontal <= EPS ? 'UNDEFINED_VERTICAL_TANGENT' : 'DEFINED',
      tangent,
      swingRadius: swingRadius ?? null,
      lengthUnit: swingRadius == null ? null : lengthUnit,
      lowPointDistance: lowPointOffset?.[1] ?? null,
      lowPointOffset,
    };
  }

  function resultFor(contexts) {
    const solutions = contexts.map(state);
    if (solutions.includes(null)) return response('INVALID_INPUT', 'LENGTH_OUT_OF_NUMERIC_RANGE');
    return response(solutions.length === 1 ? 'OK' : 'MULTIPLE_SOLUTIONS', null, solutions);
  }

  function forward(input = {}) {
    const context = inputContext(input, ['swingDirection', 'swingPlane', 'phase']);
    return context.status ? context : resultFor([context]);
  }

  function phaseFromAttack(attack, plane) {
    const sine = Math.sin(attack) / Math.sin(plane);
    if (!Number.isFinite(sine) || Math.abs(sine) > 1 + EPS) return null;
    return Math.asin(Math.max(-1, Math.min(1, sine)));
  }

  function fromAttackAngle(input = {}) {
    const context = inputContext(input, ['swingDirection', 'swingPlane', 'attackAngle']);
    if (context.status) return context;
    const phase = phaseFromAttack(context.attack, context.plane);
    return phase == null ? response('NO_SOLUTION', 'ATTACK_OUTSIDE_PLANE')
      : resultFor([{ ...context, phase }]);
  }

  function fromClubPath(input = {}) {
    const context = inputContext(input, ['swingDirection', 'swingPlane', 'clubPath']);
    if (context.status) return context;
    const delta = normalAzimuth((context.path - context.direction) / RAD);
    if (Math.abs(delta) > HALF_PI + EPS) return response('NO_SOLUTION', 'PATH_OUTSIDE_FORWARD_ARC');
    const cosPlane = trig(Math.cos(context.plane));
    if (cosPlane === 0) {
      return !isNonZero(delta) ? response('UNDERDETERMINED', 'VERTICAL_PLANE_PATH_DOES_NOT_IDENTIFY_PHASE')
        : response('NO_SOLUTION', 'PATH_INCOMPATIBLE_WITH_VERTICAL_PLANE');
    }
    const phase = Math.atan2(-context.hand * Math.sin(delta), cosPlane * Math.max(0, trig(Math.cos(delta))));
    return resultFor([{ ...context, phase }]);
  }

  function inferSwingDirection(input = {}) {
    const context = inputContext(input, ['swingPlane', 'attackAngle', 'clubPath']);
    if (context.status) return context;
    const phase = phaseFromAttack(context.attack, context.plane);
    if (phase == null) return response('NO_SOLUTION', 'ATTACK_OUTSIDE_PLANE');
    const [forward, lateral] = tangentComponents(context.plane, phase, context.hand);
    if (Math.hypot(forward, lateral) <= EPS) return response('UNDERDETERMINED', 'VERTICAL_TANGENT_HAS_NO_AZIMUTH');
    const direction = normalAzimuth(context.path / RAD - yawOf(lateral, forward));
    return resultFor([{ ...context, direction, phase }]);
  }

  function inferSwingPlane(input = {}) {
    const vertical = input?.attackAngle === 90 || input?.attackAngle === -90;
    const fields = vertical ? ['swingDirection', 'attackAngle'] : ['swingDirection', 'attackAngle', 'clubPath'];
    const context = inputContext(input, fields);
    if (context.status) return context;
    if (vertical) return resultFor([{ ...context, plane: HALF_PI, phase: context.attack }]);
    const delta = context.path - context.direction;
    const forward = trig(Math.cos(context.attack)) * trig(Math.cos(delta));
    const across = -context.hand * trig(Math.cos(context.attack)) * trig(Math.sin(delta));
    const up = trig(Math.sin(context.attack));
    if (forward < 0) return response('NO_SOLUTION', 'PATH_OUTSIDE_FORWARD_ARC');
    if (across === 0 && up === 0) return response('UNDERDETERMINED', 'LOW_POINT_TANGENT_DOES_NOT_IDENTIFY_PLANE');
    if (up === 0) return response('NO_SOLUTION', 'REQUIRES_HORIZONTAL_PLANE');
    if (across * up < 0) return response('NO_SOLUTION', 'TANGENT_INCOMPATIBLE_WITH_PLANE_SIDE');
    const plane = Math.atan2(Math.abs(up), Math.abs(across));
    const phase = Math.atan2(Math.sign(up) * Math.hypot(across, up), forward);
    return resultFor([{ ...context, plane, phase }]);
  }

  // With t = tan(phase/2), D/R = -(2 A t + 2 B t^2) / (1 + t^2).
  // Keep all roots on the declared forward branch. The q-form avoids cancellation.
  function phasesFromDistance(ratio, a, b) {
    const quadratic = ratio + 2 * b;
    const linear = 2 * a;
    let roots;
    if (quadratic === 0) {
      roots = linear === 0 ? [] : [-ratio / linear];
    } else {
      const product = 4 * quadratic * ratio;
      const discriminant = linear * linear - product;
      const discriminantError = EPS * (linear * linear + Math.abs(product));
      if (discriminant < -discriminantError) return [];
      const root = discriminant <= discriminantError ? 0 : Math.sqrt(discriminant);
      const q = -0.5 * (linear + (linear >= 0 ? root : -root));
      roots = root === 0 ? [-linear / (2 * quadratic)] : [q / quadratic, ratio / q];
    }
    return roots
      .filter(root => Math.abs(root) <= 1 + EPS)
      .map(root => 2 * Math.atan(Math.max(-1, Math.min(1, root))))
      .sort((left, right) => left - right)
      .filter((phase, index, all) => index === 0 || Math.abs(phase - all[index - 1]) > EPS);
  }

  function fromLowPointDistance(input = {}) {
    const context = inputContext(input, ['swingDirection', 'swingPlane', 'swingRadius', 'lowPointDistance']);
    if (context.status) return context;
    const [a, b] = yCoefficients(context);
    if (a === 0 && b === 0) {
      return context.distance === 0 ? response('UNDERDETERMINED', 'TARGET_AXIS_PROJECTION_IS_ALWAYS_ZERO')
        : response('NO_SOLUTION', 'TARGET_AXIS_PROJECTION_IS_ALWAYS_ZERO');
    }
    const ratio = context.distance / context.swingRadius;
    if (Math.abs(ratio) > 2) return response('NO_SOLUTION', 'LOW_POINT_OUTSIDE_FORWARD_ARC');
    if (ratio === 0 && context.distance !== 0) return response('INVALID_INPUT', 'LENGTH_OUT_OF_NUMERIC_RANGE');
    const phases = phasesFromDistance(ratio, a, b);
    return phases.length ? resultFor(phases.map(phase => ({ ...context, phase })))
      : response('NO_SOLUTION', 'LOW_POINT_OUTSIDE_FORWARD_ARC');
  }

  function inferSwingRadius(input = {}) {
    const context = inputContext(input, ['swingDirection', 'swingPlane', 'phase', 'lowPointDistance']);
    if (context.status) return context;
    const projection = lowPointVector({ ...context, swingRadius: 1 })[1];
    if (!isNonZero(projection)) {
      return context.distance === 0 ? response('UNDERDETERMINED', 'ZERO_PROJECTED_DISPLACEMENT_DOES_NOT_IDENTIFY_RADIUS')
        : response('NO_SOLUTION', 'NONZERO_DISTANCE_WITH_ZERO_PROJECTION');
    }
    const swingRadius = context.distance / projection;
    if (!Number.isFinite(swingRadius) || swingRadius <= 0) return response('NO_SOLUTION', 'NO_FINITE_POSITIVE_RADIUS');
    return resultFor([{ ...context, swingRadius }]);
  }

  window.PhysicsSwingGeometry = Object.freeze({
    forward, fromAttackAngle, fromClubPath, fromLowPointDistance, inferSwingRadius, inferSwingDirection, inferSwingPlane,
  });
})();
