/* Post-selection coaching from observed shot comparisons. All yaw values are physical. */
(() => {
  const finite = Number.isFinite;
  const sign = Math.sign;
  const aligned = (a, b) => finite(a) && finite(b) && a !== 0 && sign(a) === sign(b);
  const textOrder = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const ordered = ids => [...new Set(ids)].sort(textOrder);
  const delivery = ['faceAngle', 'clubPath', 'dynamicLoft', 'attackAngle'];
  const scope = {
    directional: ['centeredness', 'faceAngle', 'clubPath'],
    height: ['centeredness', 'dynamicLoft', 'attackAngle'],
    distance: ['centeredness', 'faceAngle', 'clubPath', 'dynamicLoft', 'attackAngle', 'clubSpeed'],
  };
  const geometryFields = {
    faceAngle: ['lowPointDistance', 'swingPlane'],
    clubPath: ['swingDirection', 'swingPlane', 'lowPointDistance'],
    dynamicLoft: ['lowPointDistance'],
    attackAngle: ['lowPointDistance', 'swingPlane', 'swingRadius'],
    strikeOffset: ['swingPlane', 'swingRadius'],
    strikeHeight: ['lowPointDistance', 'swingRadius'],
  };
  const RAD = Math.PI / 180;
  const median = values => {
    const xs = values.filter(finite).sort((a, b) => a - b), mid = Math.floor(xs.length / 2);
    return xs.length % 2 ? xs[mid] : xs.length ? (xs[mid - 1] + xs[mid]) / 2 : null;
  };
  const reading = (shot, field) => shot.obs?.readings[field];
  const value = (shot, field) => {
    const r = reading(shot, field);
    if (!r || r.dependencies.cyclic || ['calculated_by_device', 'derived_by_app'].includes(r.reported.provenance)) return null;
    if (['faceAngle', 'dynamicLoft'].includes(field) && shot.obs.assumptions.faceReference === 'conflicting') return null;
    return field === 'spinAxis' && r.reported.provenance !== 'measured' && r.dependencies.fields.includes('faceToPath')
      ? null : r.value;
  };
  function cleanPair(a, b, cause, effects) {
    return [a, b].every(shot => value(shot, cause) != null && !effects.some(effect => {
      const r = reading(shot, effect), c = reading(shot, cause);
      return r?.dependencies.cyclic || r?.dependencies.fields.includes(cause) || c.dependencies.fields.includes(effect);
    })) && reading(a, cause).reported.unit === reading(b, cause).reported.unit
      && (!['faceAngle', 'dynamicLoft'].includes(cause) || a.obs.assumptions.faceReference === b.obs.assumptions.faceReference);
  }
  const delta = (a, b, field) => {
    const x = value(a, field), y = value(b, field);
    return x == null || y == null || reading(a, field).reported.unit !== reading(b, field).reported.unit ? null : x - y;
  };
  const rawAngle = (shot, field) => {
    const r = reading(shot, field);
    const raw = shot.row.v2Csv?.readings[field];
    // Ordinary exports can inform an observation in their recorded convention.
    // A declared but incompatible convention still disqualifies the reading.
    if (r?.reported.quality !== 'UNVERIFIED_CONVENTION' || r.dependencies.cyclic || !raw || raw.convention
      || (raw.quality && raw.quality !== 'valid') || (raw.sourceFrame && raw.sourceFrame !== 'physical')
      || ['calculated_by_device', 'derived_by_app'].includes(raw.provenance) || r.reported.unit !== 'deg') return null;
    return raw.value;
  };
  function curveContext(shot) {
    const face = value(shot, 'faceAngle'), path = value(shot, 'clubPath');
    const recordedPath = value(shot, 'faceToPath');
    const calculatedPath = finite(face) && finite(path) ? face - path : null;
    const faceToPath = recordedPath ?? calculatedPath;
    const loft = reading(shot, 'spinLoft');
    const spinLoft = loft?.dependencies.fields.some(field => ['spinRate', 'spinAxis', 'carry', 'apex'].includes(field))
      ? null : value(shot, 'spinLoft') ?? rawAngle(shot, 'spinLoft');
    const axis = value(shot, 'spinAxis') ?? shot.descriptiveAxis;
    return { faceToPath, faceToPathSource: finite(recordedPath) ? 'REPORTED' : finite(faceToPath) ? 'FACE_MINUS_PATH' : null,
      spinLoft: finite(spinLoft) && spinLoft >= 0 && spinLoft <= 180 ? spinLoft : null,
      faceToPathConflict: finite(recordedPath) && finite(calculatedPath) && aligned(recordedPath, -calculatedPath),
      spinLoftSource: spinLoft == null ? null : value(shot, 'spinLoft') != null ? 'VERIFIED_CONVENTION' : 'REPORTED_CONTEXT_ONLY',
      axis, axisSource: value(shot, 'spinAxis') != null ? 'VERIFIED_CONVENTION' : 'REPORTED_CONTEXT_ONLY',
      strikeOffset: value(shot, 'strikeOffset'), strikeHeight: value(shot, 'strikeHeight') };
  }
  const fieldDifference = (a, b, field) => finite(a[field]) && finite(b[field]) ? a[field] - b[field] : null;
  const clubFamily = shot => shot.obs?.assumptions.clubFamily;
  const centredPair = (a, b, field) => {
    const x = value(a, field), y = value(b, field);
    if (!finite(x) || !finite(y)) return false;
    const radius = shot => {
      const offset = value(shot, 'strikeOffset'), height = value(shot, 'strikeHeight');
      return finite(offset) && finite(height) ? Math.hypot(offset, height) : null;
    };
    const ra = radius(a), rb = radius(b);
    const direction = sign(Math.abs(x) - Math.abs(y));
    return direction !== 0 && (!finite(ra) || !finite(rb) || aligned(ra - rb, direction));
  };
  const noLargerThanTolerance = (change, check) => finite(change)
    && (change === 0 || finite(check?.tolerance) && Math.abs(change) <= check.tolerance);

  function ballSpeedBreakdown(a, b) {
    if (!cleanPair(a, b, 'clubSpeed', ['ballSpeed'])) return null;
    const clubs = [a, b].map(shot => value(shot, 'clubSpeed'));
    const balls = [a, b].map(shot => value(shot, 'ballSpeed'));
    if (!clubs.every(v => v > 0) || !balls.every(v => v > 0)) return null;
    const smash = balls.map((ball, index) => ball / clubs[index]);
    return { clubs, balls, smash, clubSpeedTerm: (clubs[0] - clubs[1]) * (smash[0] + smash[1]) / 2,
      transferTerm: (smash[0] - smash[1]) * (clubs[0] + clubs[1]) / 2 };
  }
  const turn = (heading, carry) => carry * Math.tan(heading * RAD);
  const bend = (shot, method) => {
    const found = shot.bends[method];
    return found && (method === 'DIRECT_CURVE' || [value(shot, 'launchDirection'), value(shot, 'carry'), value(shot, 'offline')].every(finite))
      ? found.value : null;
  };
  function lateral(a, b, method) {
    if (method) return [bend(a, method), bend(b, method), method];
    for (const key of ['DIRECT_CURVE', 'BEND_PROXY']) {
      const x = bend(a, key), y = bend(b, key);
      if (finite(x) && finite(y)) return [x, y, key];
    }
    return [null, null, null];
  }
  function comparisonPairs(finding, shots) {
    const { kind, dimension, assessment, evidence } = finding;
    const groups = evidence.comparison?.groups;
    const selected = new Set(finding.shotIds);
    const cases = shots.filter(shot => selected.has(shot.id));
    const pairs = [];
    const add = (a, b, route, metric, current, reference, details = {}) => {
      if (a !== b && finite(current) && finite(reference) && current !== reference) {
        pairs.push({ a, b, route, metric, current, reference, ...details });
      }
    };
    if (dimension === 'curve' && groups?.length === 2) {
      const method = evidence.comparison.method;
      const [first, second] = groups.map(ids => shots.filter(shot => ids.includes(shot.id)));
      for (const x of first) for (const y of second) {
        const [u, v] = lateral(x, y, method);
        if (!finite(u) || !finite(v)) continue;
        if (kind === 'CURVE_MAGNITUDE_INCONSISTENCY' && Math.abs(u) === Math.abs(v)) continue;
        const [a, b, current, reference] = kind === 'CURVE_DIRECTION_INCONSISTENCY' || Math.abs(u) > Math.abs(v)
          ? [x, y, u, v] : [y, x, v, u];
        add(a, b, 'curve', 'curve', current, reference, { method, repeatability: true, magnitude: kind === 'CURVE_MAGNITUDE_INCONSISTENCY' });
      }
      return pairs;
    }
    if (kind === 'DRIVER_BALL_FLIGHT_EFFICIENCY') {
      const byId = new Map(shots.map(shot => [shot.id, shot]));
      for (const item of assessment.referenceComparisons) {
        const a = byId.get(item.shotId);
        if (!a || !selected.has(a.id)) continue;
        for (const id of item.referenceShotIds) {
          const b = byId.get(id);
          if (b) add(a, b, 'flightEfficiency', 'carry', value(a, 'carry'), value(b, 'carry'));
        }
      }
      return pairs;
    }
    if (kind === 'DRIVER_ENERGY_TRANSFER') {
      const byId = new Map(assessment.samples.map(item => [item.id, item]));
      for (const a of cases) for (const b of shots) {
        const actual = byId.get(a.id), peer = byId.get(b.id);
        if (actual && peer && actual.smash < peer.smash) {
          add(a, b, 'energy', 'smashFactor', actual.smash, peer.smash, { approvedGoal: assessment.reference });
        }
      }
      return pairs;
    }
    if (dimension === 'landing') {
      const missedCorridor = kind !== 'LANDING_DIRECTION_INCONSISTENCY';
      for (const a of cases) for (const b of shots) {
        const off = value(a, 'offline'), peerOff = value(b, 'offline');
        if (!finite(off) || !finite(peerOff)) continue;
        const center = missedCorridor ? 0 : assessment.mean;
        if (!finite(center) || Math.abs(off - center) <= Math.abs(peerOff - center)) continue;
        if (missedCorridor ? b.row.officialAccuracy !== 'on_target' : selected.has(b.id)) continue;
        const x = value(a, 'launchDirection'), y = value(b, 'launchDirection');
        if (finite(x) && finite(y) && Math.max(Math.abs(x), Math.abs(y)) < 90
          && aligned(off - peerOff, turn(x, 1) - turn(y, 1))) {
          add(a, b, 'start', 'offline', off, peerOff, { response: [x, y] });
        }
        const [u, v, method] = lateral(a, b);
        if (finite(u) && finite(v) && aligned(off - peerOff, u - v)) {
          add(a, b, 'curve', 'offline', off, peerOff, { method, response: [u, v] });
        }
      }
      return pairs;
    }
    if (dimension === 'curve' || dimension === 'shape' || dimension === 'start') {
      for (const a of cases) for (const b of shots) {
        const target = evidence.intention;
        const groupPeer = groups?.some((group, i) => group.includes(a.id) && !group.includes(b.id) && groups[1 - i]?.includes(b.id));
        const isPeer = target ? b.row.pattern?.shape === target : groupPeer || !selected.has(b.id);
        if (!isPeer) continue;
        if (dimension !== 'curve' && finite(value(a, 'launchDirection')) && finite(value(b, 'launchDirection'))) {
          add(a, b, 'start', 'launchDirection', value(a, 'launchDirection'), value(b, 'launchDirection'));
        }
        if (dimension !== 'start') {
          const [u, v, method] = lateral(a, b);
          if (method) add(a, b, 'curve', 'curve', u, v, { method });
        }
      }
      if (!pairs.length && dimension === 'start' && kind === 'START_LINE_INCONSISTENCY' && finite(assessment.mean)) {
        for (const a of cases) for (const b of cases) {
          const center = assessment.mean * a.handSign;
          const x = value(a, 'launchDirection'), y = value(b, 'launchDirection');
          if (finite(x) && finite(y) && x > center && y < center) {
            add(a, b, 'start', 'launchDirection', x, y, { repeatability: true });
          }
        }
      }
      return pairs;
    }
    if (dimension === 'height' || dimension === 'carry') {
      const metric = dimension === 'height' ? 'apex' : 'carry';
      const center = dimension === 'height' ? median(shots.map(shot => value(shot, metric))) : assessment?.mean;
      const repeatability = kind === 'APEX_INCONSISTENCY' || kind === 'CARRY_INCONSISTENCY';
      for (const a of cases) for (const b of shots) {
        const current = value(a, metric), reference = value(b, metric);
        if (!finite(current) || !finite(reference)) continue;
        const inBand = kind === 'APEX_TOO_LOW' || kind === 'APEX_TOO_HIGH';
        const direction = kind === 'APEX_TOO_LOW' ? -1 : 1;
        if (inBand ? !b.row.heightBand || !b.row.heightClass
          || (evidence.intention ? b.row.heightClass !== evidence.intention : b.row.heightClass !== 'medium')
          || !aligned(current - reference, direction)
          : !finite(center) || (dimension === 'carry' ? selected.has(b.id)
            : (current - center) * (reference - center) < 0)
            || Math.abs(current - center) <= Math.abs(reference - center)) continue;
        // Use the actual reference shot. The median only locates the
        // interior of the distribution and is not an Apex tolerance.
        add(a, b, dimension, metric, current, reference, { repeatability });
      }
      if (repeatability && !pairs.length && finite(center)) {
        for (const a of cases) for (const b of shots) {
          const x = value(a, metric), y = value(b, metric);
          if (finite(x) && finite(y) && x < center && y > center) {
            add(a, b, dimension, metric, x, y, { repeatability: true });
          }
        }
      }
    }
    return pairs;
  }

  function dplane(shot, replacements = {}) {
    if (shot.obs?.assumptions.faceReference !== 'local') return null;
    const input = Object.fromEntries(delivery.map(field => [field, value(shot, field)]));
    if (!Object.values(input).every(finite)) return null;
    const outcomes = ['spinAxis', 'launchDirection', 'launchAngle', 'spinRate', 'ballSpeed', 'carry', 'apex', 'offline'];
    if (delivery.some(field => reading(shot, field).dependencies.fields.some(dependency => outcomes.includes(dependency)
      || dependency !== field && Object.hasOwn(replacements, dependency)))) return null;
    const result = window.PhysicsDPlane.calculate({ ...input, ...replacements, frame: 'physical', faceReference: 'local' });
    return result.status === 'OK' ? result : null;
  }

  function checks(pair, finding) {
    const { a, b, route, metric, current, reference, response, method } = pair;
    const found = [];
    const observe = (field, channel, why, details = {}) => {
      const effects = [channel, ...(metric !== 'smashFactor' && metric !== 'curve' ? [metric] : [])];
      if (method === 'BEND_PROXY') effects.push('offline', 'carry', 'launchDirection');
      if (!cleanPair(a, b, field, effects) || delta(a, b, field) === 0 || delta(a, b, field) == null) return;
      found.push({ field, channel, why, details });
    };
    const change = current - reference;
    if (route === 'start') {
      const start = response ? response[0] - response[1] : change;
      const face = delta(a, b, 'faceAngle'), path = delta(a, b, 'clubPath');
      const strike = delta(a, b, 'strikeOffset');
      const contradictsCenteredEnvelope = [a, b].some(shot => {
        const assumptions = shot.obs?.assumptions;
        if (!assumptions?.centeredContact || assumptions.faceReference !== 'local'
          || !['iron', 'wood'].includes(assumptions.clubFamily) || assumptions.centeredContactDependencies.cyclic
          || assumptions.centeredContactDependencies.fields.includes('launchDirection')) return false;
        const angle = value(shot, 'faceAngle'), heading = value(shot, 'launchDirection'), clubPath = value(shot, 'clubPath');
        if (![angle, heading, clubPath].every(finite)) return false;
        const half = (clubPath - angle) / 2;
        return Math.abs(half) < 45 && (heading - angle < Math.min(0, half) || heading - angle > Math.max(0, half));
      });
      if (!contradictsCenteredEnvelope && aligned(face, start)) observe('faceAngle', 'launchDirection', 'START_FACE');
      // With co-moving delivery, look for launch movement beyond the face
      // change and toward the larger path change. No fixed weighting is applied.
      const fromFace = finite(face) ? start - face : null;
      const pathSupports = finite(face) && aligned(path, start) && aligned(path - face, fromFace) && aligned(start, fromFace)
        && Math.abs(start) < Math.abs(path) && (!aligned(face, start) || Math.abs(path) > Math.abs(face));
      if (!contradictsCenteredEnvelope && pathSupports) {
        observe('clubPath', 'launchDirection', 'START_PATH', { faceChange: face, pathChange: path, startChange: start });
      }
      const family = clubFamily(a);
      const comparableDelivery = noLargerThanTolerance(face, a.consistency?.face_angle)
        && noLargerThanTolerance(path, a.consistency?.path)
        && Math.abs(start) > Math.max(Math.abs(face), Math.abs(path));
      if (comparableDelivery && centredPair(a, b, 'strikeOffset') && (family === 'iron'
        || family === 'wood' && aligned(strike, start * a.handSign))) {
        observe('strikeOffset', 'launchDirection', 'START_CONTACT', { basis: 'OBSERVED_RELATIONSHIP' });
      }
    }
    if (route === 'curve') {
      const curve = response ? response[0] - response[1] : change;
      const contexts = [a, b].map(curveContext);
      const axis = fieldDifference(...contexts, 'axis');
      const faceToPath = contexts.some(item => item.faceToPathConflict) ? null : fieldDifference(...contexts, 'faceToPath');
      const strike = delta(a, b, 'strikeOffset');
      const measured = [a, b].map(shot => shot.obs?.residuals.spinAxis);
      const independent = measured.every(item => item?.status === 'COMPARABLE' && item.independentEvidenceEligible);
      const wood = clubFamily(a) === 'wood' && clubFamily(b) === 'wood';
      const centeredConflict = independent && [a, b].some((shot, i) => shot.obs.assumptions.centeredContact
        && !shot.obs.assumptions.centeredContactDependencies.cyclic
        && !shot.obs.assumptions.centeredContactDependencies.fields.includes('spinAxis')
        && aligned(measured[i].normalizedMeasuredValue, -measured[i].calculated.value));
      if (wood && aligned(curve, axis) && aligned(-a.handSign * strike, axis)) {
        if (independent) {
          const residualChange = measured[0].residual - measured[1].residual;
          if (aligned(axis, residualChange) && [a, b].some((shot, i) => aligned(measured[i].residual,
            -shot.handSign * value(shot, 'strikeOffset')))) {
            observe('strikeOffset', 'spinAxis', 'CURVE_GEAR', { residuals: measured, contexts });
          }
        } else {
          observe('strikeOffset', 'spinAxis', 'CURVE_CONTACT_OBSERVED', { basis: 'OBSERVED_RELATIONSHIP', contexts });
        }
      }
      // Irons lack a transferable wood bulge/gear-effect prediction. Treat
      // a measured centredness/curve comparison as an association only.
      const [curveA, curveB] = response ?? [current, reference];
      if (clubFamily(a) === 'iron' && aligned(curve, axis) && finite(faceToPath) && !aligned(faceToPath, axis)
        && centredPair(a, b, 'strikeOffset')
        && aligned(Math.abs(contexts[0].strikeOffset) - Math.abs(contexts[1].strikeOffset), Math.abs(curveA) - Math.abs(curveB))) {
        observe('strikeOffset', 'spinAxis', 'CURVE_CONTACT_OBSERVED', { basis: 'OBSERVED_RELATIONSHIP', contexts });
      }
      if (!centeredConflict && (!finite(axis) || aligned(curve, axis))) for (const field of ['faceAngle', 'clubPath']) {
        const x = dplane(a), y = dplane(b);
        const moved = delta(a, b, field);
        const changed = y && dplane(b, { [field]: value(a, field) });
        const expected = x && changed ? x.dPlaneTiltDegrees - y.dPlaneTiltDegrees : faceToPath;
        const prediction = x && changed ? changed.dPlaneTiltDegrees - y.dPlaneTiltDegrees
          : contexts.every(item => finite(item.faceToPath) && Math.abs(item.faceToPath) < 90)
            ? moved * (field === 'faceAngle' ? 1 : -1) : null;
        if (aligned(curve, prediction) && aligned(curve, expected)) {
          observe(field, independent ? 'spinAxis' : 'curve', 'CURVE_DELIVERY', {
            predictedTiltChange: x && changed ? prediction : null,
            basis: independent && x && changed ? 'D_PLANE' : 'OBSERVED_RELATIONSHIP', contexts,
          });
        }
      }
    }
    if (['height', 'carry', 'flightEfficiency', 'energy'].includes(route)) {
      const launch = delta(a, b, 'launchAngle'), speed = delta(a, b, 'ballSpeed'), spin = delta(a, b, 'spinRate');
      const upward = shot => {
        const angle = value(shot, 'launchAngle'), ball = value(shot, 'ballSpeed');
        return finite(angle) && angle > 0 && ball > 0 ? ball * Math.sin(angle * RAD) : null;
      };
      const velocities = [upward(a), upward(b)];
      const distanceFlight = route === 'flightEfficiency' || route === 'carry';
      const upwardCompatible = !velocities.every(finite) || aligned(velocities[0] - velocities[1], change);
      const launchRelevant = route === 'height' && aligned(launch, change) && upwardCompatible
        || distanceFlight && finite(launch) && launch !== 0;
      const flightBasis = distanceFlight ? 'OBSERVED_RELATIONSHIP' : 'MEASURED_RESPONSE';
      const flightChanges = { launch, speed, spin, verticalBallSpeed: velocities };
      if (launchRelevant) {
        for (const field of ['dynamicLoft', 'attackAngle']) {
          if (aligned(delta(a, b, field), launch)) {
            observe(field, 'launchAngle', 'VERTICAL_LAUNCH', { basis: flightBasis, flightChanges });
          }
        }
        const height = delta(a, b, 'strikeHeight');
        const measuredLoft = delta(a, b, 'dynamicLoft'), attack = delta(a, b, 'attackAngle');
        const noAlignedDelivery = finite(measuredLoft) && finite(attack) && !aligned(measuredLoft, launch) && !aligned(attack, launch);
        const family = clubFamily(a);
        if (centredPair(a, b, 'strikeHeight') && (family === 'wood' && aligned(height, launch)
          || family === 'iron' && noAlignedDelivery)) {
          observe('strikeHeight', 'launchAngle', 'VERTICAL_CONTACT', { basis: 'OBSERVED_RELATIONSHIP', flightChanges });
        }
      }
      const speedRelevant = route === 'height' && aligned(speed, change) && upwardCompatible
        || route === 'carry' && aligned(speed, change) || route === 'energy';
      const breakdown = speedRelevant ? ballSpeedBreakdown(a, b) : null;
      if (breakdown && (route === 'energy' || aligned(breakdown.transferTerm, speed))) {
        const transfer = breakdown.smash[0] - breakdown.smash[1];
        for (const field of ['strikeOffset', 'strikeHeight']) {
          const x = value(a, field), y = value(b, field);
          if (centredPair(a, b, field) && aligned(Math.abs(x) - Math.abs(y), -transfer)) {
            observe(field, 'ballSpeed', 'TRANSFER_CONTACT', { breakdown });
          }
        }
        const before = dplane(b), actual = dplane(a);
        if (before && actual) for (const field of scope[finding.category]) {
          if (!delivery.includes(field)) continue;
          const after = dplane(b, { [field]: value(a, field) });
          if (after && aligned(before.spinLoftDegrees - after.spinLoftDegrees, transfer)
            && aligned(before.spinLoftDegrees - actual.spinLoftDegrees, transfer)) {
            observe(field, 'ballSpeed', 'OBLIQUE_TRANSFER', { spinLoft: [actual.spinLoftDegrees, before.spinLoftDegrees], breakdown });
          }
        }
      }
      if (route === 'carry' && breakdown && aligned(speed, change) && aligned(breakdown.clubSpeedTerm, speed)) {
        observe('clubSpeed', 'ballSpeed', 'SPEED_CARRY', { breakdown, flightChanges });
      }
      const spinRelevant = route === 'height' && aligned(spin, change) || distanceFlight && finite(spin) && spin !== 0;
      if (spinRelevant) {
        const before = dplane(b), actual = dplane(a);
        const loftChange = before && actual ? actual.spinLoftDegrees - before.spinLoftDegrees
          : fieldDifference(curveContext(a), curveContext(b), 'spinLoft');
        if (before && actual && aligned(loftChange, spin)) {
          for (const field of scope[finding.category]) {
            if (!delivery.includes(field)) continue;
            const after = dplane(b, { [field]: value(a, field) });
            if (after && aligned(after.spinLoftDegrees - before.spinLoftDegrees, spin)) {
              observe(field, 'spinRate', 'SPIN_LOFT', { spinLoft: [actual.spinLoftDegrees, before.spinLoftDegrees],
                flightChanges });
            }
          }
        }
        if (!(before && actual) && aligned(loftChange, spin)) {
          for (const field of ['dynamicLoft', 'attackAngle']) {
            const motion = delta(a, b, field);
            const signedChange = field === 'dynamicLoft' ? motion : finite(motion) ? -motion : null;
            const other = field === 'dynamicLoft' ? 'attackAngle' : 'dynamicLoft';
            if (aligned(signedChange, loftChange) && [a, b].every(shot =>
              !reading(shot, field)?.dependencies.fields.some(key => key === 'spinLoft' || key === other))) {
              observe(field, 'spinRate', 'SPIN_LOFT_OBSERVED',
                { basis: 'OBSERVED_RELATIONSHIP', flightChanges, loftChange });
            }
          }
        }
        if (clubFamily(a) === 'wood' && aligned(-delta(a, b, 'strikeHeight'), spin)
          && centredPair(a, b, 'strikeHeight')) {
          observe('strikeHeight', 'spinRate', 'SPIN_CONTACT', { basis: 'OBSERVED_RELATIONSHIP', flightChanges, loftChange });
        }
      }
    }
    return found.filter(item => scope[finding.category].includes(item.field.startsWith('strike') ? 'centeredness' : item.field));
  }

  const factorFor = field => field.startsWith('strike') ? 'centeredness' : field;
  function evidenceFor(pair, finding, check) {
    const { a, b, route, metric, current, reference, method } = pair;
    const { field, channel, why, details } = check;
    const fields = new Set([field, channel, metric, ...(route === 'start' ? ['faceAngle', 'clubPath', 'strikeOffset', 'dynamicLie']
      : route === 'curve' ? ['spinAxis', 'faceToPath', 'spinLoft', 'spinRate', 'strikeHeight', 'strikeOffset', ...delivery]
        : ['launchAngle', 'ballSpeed', 'spinRate', 'clubSpeed', 'strikeOffset', 'strikeHeight', ...delivery])]);
    const readings = shot => Object.fromEntries([...fields].flatMap(key => {
      const item = reading(shot, key);
      return item?.value != null && !item.dependencies.cyclic ? [[key, item]] : [];
    }));
    return {
      findingId: finding.id, route, metric, channel, why, method: method ?? null, field,
      support: details.basis === 'OBSERVED_RELATIONSHIP' ? 'OBSERVED_RELATIONSHIP' : 'MEASURED_RESPONSE',
      affectedId: a.id, referenceId: b.id, affectedShot: a.row.shot_no, referenceShot: b.row.shot_no,
      actual: value(a, field), peer: value(b, field), unit: reading(a, field).reported.unit,
      outcome: { actual: current, peer: reference }, readings: { affected: readings(a), reference: readings(b) },
      ...(pair.approvedGoal ? { approvedGoal: pair.approvedGoal } : {}), details,
    };
  }

  function repeated(witnesses, minimum) {
    return new Set(witnesses.map(item => item.affectedId)).size >= minimum
      && new Set(witnesses.map(item => item.referenceId)).size >= minimum;
  }

  const geometryModel = (shot, field, next, factor) => {
    if (!['attackAngle', 'clubPath'].includes(factor)) return null;
    const circular = ['swingRadius', 'lowPointDistance'].includes(field);
    const fields = circular ? ['swingDirection', 'swingPlane', 'swingRadius', 'lowPointDistance']
      : ['swingDirection', 'swingPlane', 'phase'];
    if (!fields.every(key => value(shot, key) != null && !reading(shot, key).dependencies.fields.includes(factor))) return null;
    const unit = circular ? reading(shot, 'swingRadius').reported.unit : null;
    if (circular && reading(shot, 'lowPointDistance').reported.unit !== unit) return null;
    const engine = window.PhysicsSwingGeometry;
    const solve = replacements => {
      const inputs = { frame: 'physical', handedness: shot.handSign === -1 ? 'left' : 'right', lengthUnit: unit,
        ...Object.fromEntries(fields.map(key => [key, value(shot, key)])), ...replacements };
      const result = circular ? engine.fromLowPointDistance(inputs) : engine.forward(inputs);
      return result.status === 'OK' && result.solutions.length === 1 ? result.solutions[0][factor] : null;
    };
    const base = solve({}), changed = solve({ [field]: next });
    return finite(base) && finite(changed) ? changed - base : null;
  };

  const geometryOfficial = {
    swingDirection: 'swing_direction', swingPlane: 'swing_plane', swingRadius: 'swing_radius', lowPointDistance: 'low_point',
  };
  function relatedGeometry(witnesses, shots, minimum, official) {
    const byField = new Map();
    for (const witness of witnesses) {
      const a = shots.get(witness.affectedId), b = shots.get(witness.referenceId);
      for (const field of geometryFields[witness.field] ?? []) {
        const difference = delta(a, b, field);
        if (!difference || !cleanPair(a, b, field, [witness.field, witness.channel, witness.metric])) continue;
        const modeled = geometryModel(b, field, value(a, field), witness.field);
        const consistency = official?.[geometryOfficial[field]];
        if (modeled != null ? !aligned(modeled, witness.actual - witness.peer)
          : consistency?.status !== 'FAIL' || reading(a, field).reported.unit !== (field.endsWith('Distance') || field === 'swingRadius' ? 'in' : 'deg')
            || Math.abs(value(a, field) - consistency.mean * (field === 'swingDirection' ? a.handSign : 1)) <= consistency.tolerance) continue;
        const relationship = sign(difference) * sign(witness.actual - witness.peer);
        const key = JSON.stringify([field, witness.field, modeled == null ? 'OBSERVED_TOGETHER' : 'MODEL_COMPATIBLE']);
        if (!byField.has(key)) byField.set(key, { field, impactField: witness.field,
          basis: modeled == null ? 'OBSERVED_TOGETHER' : 'MODEL_COMPATIBLE', items: [] });
        byField.get(key).items.push({ ...witness, relationship, actual: value(a, field), peer: value(b, field), modeled,
          unit: reading(a, field).reported.unit, geometryReadings: [reading(a, field), reading(b, field)] });
      }
    }
    return [...byField.values()].flatMap(({ items, ...entry }) => {
      if (new Set(items.map(item => item.relationship)).size !== 1 || !repeated(items, minimum)) return [];
      return [{ ...entry, comparison: items[0], shotIds: ordered(items.map(item => item.affectedId)),
        goal: { kind: 'OBSERVED_REFERENCE', value: items[0].peer, unit: items[0].unit } }];
    });
  }

  function optionsFor(priority, shots, minimum, official) {
    const buckets = new Map();
    for (const finding of priority.constituentProblems) {
      for (const pair of comparisonPairs(finding, shots)) for (const check of checks(pair, finding)) {
        const direction = pair.repeatability ? 'REPEAT'
          : sign(value(pair.b, check.field) - value(pair.a, check.field));
        const key = JSON.stringify([check.field, direction, finding.id, pair.route, check.why, check.details.basis, pair.method ?? null]);
        if (!buckets.has(key)) buckets.set(key, { field: check.field, direction, witnesses: [] });
        buckets.get(key).witnesses.push(evidenceFor(pair, finding, check));
      }
    }
    const factors = new Map();
    for (const bucket of buckets.values()) {
      if (!repeated(bucket.witnesses, minimum)) continue;
      const factor = factorFor(bucket.field);
      if (!factors.has(factor)) factors.set(factor, []);
      factors.get(factor).push(bucket);
    }
    return [...factors].map(([factor, supported]) => {
      const witnesses = supported.flatMap(item => item.witnesses);
      const fields = ordered(supported.map(item => item.field));
      // Prefer the official measured efficiency comparison when both that
      // and a general Carry comparison support the same recommendation.
      const comparison = witnesses.find(item => ['energy', 'flightEfficiency'].includes(item.route))
        ?? witnesses.find(item => item.support === 'MEASURED_RESPONSE') ?? witnesses[0];
      const geometry = relatedGeometry(witnesses, new Map(shots.map(shot => [shot.id, shot])), minimum, official);
      const directions = fields.map(field => {
        const signs = ordered(supported.filter(item => item.field === field).map(item => item.direction));
        return { field, direction: signs.length === 1 ? signs[0] : 'REPEAT' };
      });
      return { factor, club: priority.club, priorityId: priority.id,
        directions, foundingRoutes: ordered(witnesses.map(item => item.route)),
        findingIds: ordered(witnesses.map(item => item.findingId)), comparisons: witnesses, comparison,
        geometry: [...new Map(geometry.map(item => [item.field, item])).values()] };
    });
  }

  function sharedOpportunity(a, b) {
    const direction = (item, field) => {
      const signs = new Set(item.comparisons.filter(pair => pair.field === field).map(pair => sign(pair.peer - pair.actual)));
      return signs.size === 1 ? [...signs][0] : 'REPEAT';
    };
    return a.club === b.club && a.factor === b.factor && a.directions.some(x => b.directions.some(y =>
      x.field === y.field && direction(a, x.field) === direction(b, y.field)));
  }

  function select(options, peers) {
    const common = option => peers.some(peer => peer.priorityId !== option.priorityId && sharedOpportunity(option, peer));
    const direct = option => option.comparisons.some(pair => pair.support === 'MEASURED_RESPONSE');
    const dominates = (a, b) => {
      if (common(a) !== common(b)) return common(a);
      if (direct(a) !== direct(b)) return direct(a);
      return a.findingIds.length > b.findingIds.length && b.findingIds.every(id => a.findingIds.includes(id));
    };
    const remaining = [...options], selected = [];
    while (remaining.length && selected.length < 2) {
      const supported = remaining.filter(a => !remaining.some(b => dominates(b, a)));
      if (supported.length > 2 - selected.length) return { selected, tied: supported };
      selected.push(...supported);
      for (const item of supported) remaining.splice(remaining.indexOf(item), 1);
    }
    return { selected, tied: [] };
  }

  function analyze({ priorities, clubs, ballFlight, measurements, handedness, minimumGroup }) {
    const observations = new Map(measurements.map(shot => [shot.shotId, shot]));
    const handSign = handedness === 'left' ? -1 : 1;
    const available = new Map(clubs.map(club => {
      const flight = ballFlight.find(item => item.club === club.club);
      const bendsByMethod = Object.entries(flight?.directional.curveDirection ?? {}).map(([method, series]) =>
        [method, new Map(series.samples.map(item => [item.shotId, { value: item.value * handSign }]))]);
      const axes = new Map(flight?.directional.spinAxis.signed.samples.map(item => [item.shotId, item.value * handSign]) ?? []);
      const consistency = club.official?.consistency;
      const shots = club.rows.map(row => ({ id: row.id, row, handSign, obs: observations.get(row.id),
        consistency,
        descriptiveAxis: axes.has(row.id) && rawAngle({ row, obs: observations.get(row.id) }, 'spinAxis') != null
          && !row.v2Csv.readings.spinAxis.dependsOn?.length ? axes.get(row.id) : null,
        bends: Object.fromEntries(bendsByMethod.map(([method, samples]) => [method, samples.get(row.id)])) }))
        .sort((a, b) => textOrder(a.id, b.id));
      return [club.club, { shots, consistency: club.official?.consistency }];
    }));
    return priorities.flatMap(priority => {
      const club = available.get(priority.club);
      return club ? optionsFor(priority, club.shots, minimumGroup, club.consistency) : [];
    });
  }

  function selectionFor(priorities, evidence) {
    const ids = new Set(priorities.map(priority => priority.id));
    const options = evidence.filter(item => ids.has(item.priorityId));
    const groups = priorities.map(priority => ({ priorityId: priority.id,
      ...select(options.filter(item => item.priorityId === priority.id), options) }));
    const selected = groups.flatMap(group => group.selected);
    const recommendations = [];
    for (const item of selected) {
      const common = recommendations.find(candidate => candidate.evidence.every(entry => sharedOpportunity(item, entry)));
      if (common) {
        common.priorityIds.push(item.priorityId);
        common.evidence.push(item);
      } else {
        recommendations.push({ id: JSON.stringify([item.club, item.factor, item.directions]), club: item.club, factor: item.factor,
          directions: item.directions, priorityIds: [item.priorityId], evidence: [item] });
      }
    }
    return { recommendations, boundaries: groups.filter(group => group.tied.length)
      .map(({ priorityId, selected, tied }) => ({ priorityId, availableSlots: 2 - selected.length, factors: ordered(tied.map(item => item.factor)) })) };
  }
  const selectFor = (priorities, evidence) => selectionFor(priorities, evidence).recommendations;
  window.ReverseCoaching = Object.freeze({ analyze, selectFor, selectionFor });
})();
