/* Standalone 3D D-Plane geometry. This module is not loaded by the production report. */
(() => {
  const RAD_PER_DEGREE = Math.PI / 180;
  const CROSS_EPSILON = 16 * Number.EPSILON;
  // A numerical guard for ill-conditioned plane orientation, not a golf benchmark.
  const NEAR_ZERO_SPIN_LOFT_DEGREES = 0.000001;
  const deliveryFields = ['clubPath', 'faceAngle', 'attackAngle', 'dynamicLoft'];
  const sourceKinds = ['measured', 'calculated_by_device', 'derived_by_app', 'unknown'];
  const axes = Object.freeze(['target_right', 'target_forward', 'up']);
  const faceReferences = ['local', 'center', 'unknown', 'conflicting'];

  function horizontalSign(frame, handedness) {
    if (frame === 'physical') return 1;
    if (frame !== 'app_normalized') return null;
    if (handedness === 'left') return -1;
    return handedness === 'right' ? 1 : null;
  }

  const cleanZero = number => number === 0 ? 0 : number;

  function direction(yawDegrees, elevationDegrees) {
    const yaw = (yawDegrees % 360) * RAD_PER_DEGREE;
    const elevation = elevationDegrees * RAD_PER_DEGREE;
    const horizontal = Math.cos(elevation);
    return [
      horizontal * Math.sin(yaw),
      horizontal * Math.cos(yaw),
      Math.sin(elevation),
    ].map(cleanZero);
  }

  function dot([x, y, z], [a, b, c]) {
    return x * a + y * b + z * c;
  }

  function cross([x, y, z], [a, b, c]) {
    return [y * c - z * b, z * a - x * c, x * b - y * a];
  }

  function compareSpinAxis(reading, result, deliveryFrame, handedness) {
    const reportedDegrees = Number.isFinite(reading?.degrees) ? reading.degrees : null;
    const provenance = sourceKinds.includes(reading?.provenance) ? reading.provenance : 'unknown';
    const frame = reading?.frame ?? deliveryFrame;
    const comparison = {
      status: 'NOT_PROVIDED',
      provenance,
      reportedDegrees,
      physicalDegrees: null,
      independentEvidenceEligible: false,
    };
    if (reading == null) return comparison;
    if (reportedDegrees == null || Math.abs(reportedDegrees) > 90) {
      return { ...comparison, status: 'INVALID_READING' };
    }
    if (provenance !== 'measured') return { ...comparison, status: 'NON_INDEPENDENT_PROVENANCE' };
    if (reading.independentOfDelivery !== true) return { ...comparison, status: 'INDEPENDENCE_UNCONFIRMED' };
    if (result.status !== 'OK') return { ...comparison, status: 'GEOMETRY_UNAVAILABLE' };
    if (result.assumptions.faceReference !== 'local') {
      return { ...comparison, status: 'LOCAL_FACE_REFERENCE_UNCONFIRMED' };
    }
    const sign = horizontalSign(frame, handedness);
    if (reading.convention !== 'dplane_tilt' || sign == null) {
      return { ...comparison, status: 'INCOMPATIBLE_CONVENTION' };
    }
    return {
      ...comparison,
      status: 'COMPARABLE',
      physicalDegrees: cleanZero(sign * reportedDegrees),
      independentEvidenceEligible: true,
    };
  }

  /**
   * Angles are in degrees. The output frame is always physical, even when the
   * input comes from the app's handedness-normalized shot. Face reference applies
   * to both components of the face normal (Face Angle and Dynamic Loft).
   *
   * An optional spinAxis reading is {degrees, provenance, independentOfDelivery,
   * convention, frame}. Convention 'dplane_tilt' declares the signed tilt
   * convention used by this model. A missing reading frame inherits the
   * delivery frame. Residual is measured minus calculated, in the physical frame.
   * Eligibility is about input independence, not agreement or cause.
   */
  function calculate(input) {
    const delivery = input ?? {};
    const { clubPath, attackAngle, faceAngle, dynamicLoft, handedness, spinAxis,
      frame = 'physical' } = delivery;
    const faceReference = delivery.faceReference ?? 'unknown';

    const result = {
      status: 'OK',
      reasonCodes: [],
      clubheadVelocity: null,
      clubfaceNormal: null,
      dPlaneNormal: null,
      spinLoftDegrees: null,
      dPlaneTiltDegrees: null,
      spinAxisResidualDegrees: null,
      spinAxisComparison: null,
      provenance: {
        model: 'dplane_vector_geometry_v1',
        geometry: 'derived_by_app',
        spinAxisResidual: null,
      },
      assumptions: {
        inputFrame: frame,
        outputFrame: 'physical',
        axes,
        angleUnit: 'degrees',
        faceReference,
        model: 'delivery_vectors_only',
        nearZeroSpinLoftDegrees: NEAR_ZERO_SPIN_LOFT_DEGREES,
      },
    };

    const missing = deliveryFields.filter(field => delivery[field] == null);
    const invalid = deliveryFields.filter(field => {
      const value = delivery[field];
      return value != null && (!Number.isFinite(value)
        || (field === 'attackAngle' || field === 'dynamicLoft') && Math.abs(value) > 90);
    });
    const sign = horizontalSign(frame, handedness);
    if (sign == null) invalid.push('frame_or_handedness');
    if (!faceReferences.includes(faceReference)) invalid.push('faceReference');
    if (invalid.length || missing.length) {
      result.status = invalid.length ? 'INVALID_INPUT' : 'INSUFFICIENT_DATA';
      result.reasonCodes = [...invalid.map(field => 'INVALID:' + field), ...missing.map(field => 'MISSING:' + field)];
    } else {
      result.clubheadVelocity = direction(sign * clubPath, attackAngle);
      result.clubfaceNormal = direction(sign * faceAngle, dynamicLoft);
      const normal = cross(result.clubheadVelocity, result.clubfaceNormal);
      const normalLength = Math.hypot(...normal);
      const alignment = dot(result.clubheadVelocity, result.clubfaceNormal);
      result.spinLoftDegrees = Math.atan2(normalLength, alignment) / RAD_PER_DEGREE;

      if (normalLength <= CROSS_EPSILON) {
        result.status = 'DEGENERATE_GEOMETRY';
        result.reasonCodes.push(alignment < 0 ? 'ANTIPARALLEL_INPUT_VECTORS' : 'PARALLEL_INPUT_VECTORS');
      } else if (result.spinLoftDegrees <= NEAR_ZERO_SPIN_LOFT_DEGREES) {
        result.status = 'NEAR_ZERO_SPIN_LOFT';
        result.reasonCodes.push('PLANE_ORIENTATION_ILL_CONDITIONED');
      } else {
        result.dPlaneNormal = normal.map(component => cleanZero(component / normalLength));
        result.dPlaneTiltDegrees = cleanZero(Math.atan2(-normal[2], Math.hypot(normal[0], normal[1])) / RAD_PER_DEGREE);

        if (alignment <= CROSS_EPSILON) result.reasonCodes.push('CLUBHEAD_NOT_MOVING_INTO_FACE_NORMAL');
        if (dynamicLoft <= attackAngle) result.reasonCodes.push('NON_POSITIVE_VERTICAL_DELIVERY_GAP');
        if (Math.abs(attackAngle) === 90 || Math.abs(dynamicLoft) === 90) {
          result.reasonCodes.push('VERTICAL_VECTOR_HAS_NO_HORIZONTAL_DIRECTION');
        }
        if (result.reasonCodes.length) result.status = 'NONSTANDARD_GEOMETRY';
      }
    }

    result.spinAxisComparison = compareSpinAxis(spinAxis, result, frame, handedness);
    if (result.spinAxisComparison.status === 'COMPARABLE') {
      result.spinAxisResidualDegrees = cleanZero(result.spinAxisComparison.physicalDegrees - result.dPlaneTiltDegrees);
      result.provenance.spinAxisResidual = 'derived_by_app';
    }
    return result;
  }

  window.PhysicsDPlane = Object.freeze({ calculate });
})();
