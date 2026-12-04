/* Compatibility input for V2-B's BROADER_SUPPORTED_BENEFIT tie-break.
   Retains the approved matched-comparison gates and previous two-slot evidence
   cutoff. Returns only link keys for ranking; no diagnosis or coaching output. */
(() => {
  const FACTORS = Object.freeze({
    contact: ['impact_offset', 'impact_height'],
    face_angle: ['face_angle'],
    path: ['path'],
    aoa: ['aoa'],
    dyn_loft: ['dyn_loft'],
    club_speed: ['club_speed'],
  });
  const FIELD_ORDER = Object.values(FACTORS).flat();
  const order = (a, b) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const sign = Math.sign;
  const sameDirection = (a, b) => a !== 0 && sign(a) === sign(b);
  const opposite = (a, b) => sameDirection(a, -b);
  const trusted = (row, field) => Number.isFinite(row[field]) && !row.untrusted?.includes(field)
    && !row.evidenceUntrusted?.includes(field);
  const valid = (row, field) => trusted(row, field)
    && (!['club_speed', 'ball_speed', 'swing_radius', 'carry', 'apex', 'spin'].includes(field) || row[field] > 0)
    && (!['aoa', 'swing_plane', 'dyn_loft', 'launch'].includes(field) || Math.abs(row[field]) <= 90)
    && (field !== 'swing_plane' || row[field] > 0);
  const pairHas = (a, b, fields) => fields.every(field => valid(a, field) && valid(b, field));
  const delta = (a, b, field) => pairHas(a, b, [field]) ? a[field] - b[field] : 0;
  const radial = row => Math.hypot(row.impact_offset, row.impact_height);
  const twoCoordinates = FACTORS.contact;
  const wood = clubClass => clubClass === 'drv' || clubClass === 'wood';

  const OUTCOME = { carry: 'carry', height: 'apex', landing: 'offline', start: 'launch_dir', curve: 'spin_axis' };

  function relevantPatterns(priority, findings, observations) {
    const dimensions = new Set([priority.dimension, ...observations
      .filter(item => priority.supporting?.includes(item.id)).map(item => item.dimension)]);
    const ids = new Set(priority.shotIds);
    return findings.filter(item => item.type === 'PATTERN_PROBLEM' && item.club === priority.club
      && dimensions.has(item.dimension) && item.shotIds.some(id => ids.has(id)));
  }

  function acceptedPeer(dimension, row, pattern) {
    switch (dimension) {
      case 'height': return row.heightClass != null && row.heightClass === pattern.scope?.heightTarget;
      case 'landing': return row.officialAccuracy === 'on_target';
      case 'start': return row.pattern?.startSide === 0;
      case 'curve': return row.pattern?.curveSide === 0;
      case 'carry': return valid(row, 'carry') && pattern.scope?.carryTarget > 0 && row.carry >= pattern.scope.carryTarget;
      case 'shape': return row.pattern?.shape === pattern.scope?.shapeTarget;
      default: return false;
    }
  }

  function comparisonGroup(priority, rows, patterns) {
    const selected = new Set(priority.shotIds);
    const wings = priority.details.evidence?.wings;
    if (wings?.length === 2) {
      // Flight routes are peers. The first group is a reproducible reference for deltas.
      const first = new Set(wings[0].map(row => row.id));
      const second = new Set(wings[1].map(row => row.id));
      return { affected: rows.filter(row => second.has(row.id)), baseline: rows.filter(row => first.has(row.id)) };
    }
    const affected = rows.filter(row => selected.has(row.id));
    const baselineIds = new Set(priority.details.baselineIds);
    const pattern = patterns.find(item => item.dimension === priority.dimension);
    const baseline = rows.filter(row => !selected.has(row.id) && (priority.dimension === 'shape'
      ? row.pattern?.shape === priority.details.target && valid(row, 'launch_dir') && valid(row, 'spin_axis')
      : baselineIds.has(row.id) || (!baselineIds.size && pattern && acceptedPeer(priority.dimension, row, pattern))));
    return { affected, baseline };
  }

  function patternTarget(priority, patterns, context) {
    const straightStart = patterns.find(item => item.dimension === 'start' && item.scope?.shapeTarget === 'Straight');
    const pattern = (priority.dimension === 'shape' ? straightStart : null)
      ?? patterns.find(item => item.dimension === priority.dimension)
      ?? (['shape', 'start', 'curve', 'landing'].includes(priority.dimension)
        ? patterns.find(item => item.dimension === 'start' || item.dimension === 'curve') : null);
    if (!pattern) return null;
    const { dimension, variant, scope } = pattern;
    const field = OUTCOME[dimension];
    if (!field) {
      if (dimension !== 'shape' || scope?.shapeTarget !== 'Straight' || !['Pull', 'Push'].includes(variant)) return null;
      return { field: 'launch_dir', side: variant === 'Push' ? 1 : -1, pattern, ids: pattern.shotIds,
        edge: () => context.startBoundary, source: 'STRAIGHT_GOAL' };
    }
    if (dimension === 'height') {
      const order = ['low', 'medium', 'high'];
      if (!order.includes(variant) || !order.includes(scope?.heightTarget) || variant === scope.heightTarget) return null;
      const side = order.indexOf(variant) < order.indexOf(scope.heightTarget) ? -1 : 1;
      const index = scope.heightTarget === 'high' || (scope.heightTarget === 'medium' && side > 0) ? 1 : 0;
      return { field, side, pattern, ids: pattern.shotIds, edge: row => row.heightBand?.[index], source: 'CLUB_SPEED_APEX_BAND' };
    }
    if (dimension === 'start' && scope?.shapeTarget === 'Straight') {
      return { field, side: variant, pattern, ids: pattern.shotIds, edge: () => context.startBoundary, source: 'STRAIGHT_GOAL' };
    }
    if (dimension === 'curve' && scope?.shapeTarget === 'Straight') {
      return { field, side: variant, pattern, ids: pattern.shotIds, edge: () => context.curveBoundary, source: 'STRAIGHT_GOAL' };
    }
    if (dimension === 'landing') {
      return { field, side: variant, pattern, ids: pattern.shotIds,
        edge: row => valid(row, 'carry') ? row.carry * context.landingFraction : null, source: 'LANDING_CORRIDOR' };
    }
    if (dimension === 'carry' && Number.isFinite(scope?.carryTarget)) {
      return { field, side: -1, pattern, ids: pattern.shotIds, edge: () => scope.carryTarget, source: 'CARRY_GOAL' };
    }
    return null;
  }

  function targetReadings(target, rows) {
    if (!target) return [];
    const ids = new Set(target.ids);
    return rows.flatMap(row => {
      if (!ids.has(row.id) || !valid(row, target.field)) return [];
      if (target.field === 'offline' && row.offlineSource === 'modeled') return [];
      const edge = target.edge(row);
      if (!Number.isFinite(edge)) return [];
      const value = row[target.field];
      const gap = target.field === 'apex' || target.field === 'carry' ? target.side * (value - edge) : target.side * value - edge;
      return gap > 0 ? [{ row, edge, gap }] : [];
    }).sort((a, b) => a.gap - b.gap || order(a.row, b.row));
  }

  function minimumSeparation(target, edge, context) {
    const limits = context.flightLimits;
    const [floor, fraction] = { apex: limits.height[0], carry: limits.carry[0], offline: limits.landing[0] }[target.field] ?? [];
    if (target.field === 'launch_dir') return limits.start[0];
    if (target.field === 'spin_axis') return limits.curve[0];
    return Math.max(floor, Math.abs(edge) * (target.field === 'offline' ? fraction / context.landingFraction : fraction));
  }

  function targetSplits(readings, target, context) {
    if (!target) return [];
    const splits = [];
    for (let i = 1; i < readings.length; i++) {
      const a = readings[i - 1], b = readings[i];
      const separation = b.gap - a.gap - halfStep(a.row, target.field) - halfStep(b.row, target.field);
      if (separation > 0 && separation >= minimumSeparation(target, b.edge, context) && readings.length - i >= 2) {
        splits.push({ i, separation });
      }
    }
    return splits.sort((a, b) => b.separation - a.separation || a.i - b.i).map(item => item.i);
  }

  function comparisonReadings(factor, a, b, priority, context) {
    if (!pairHas(a, b, FACTORS[factor])) return false;
    const dimension = priority.dimension, routeComparison = !!priority.details.evidence?.wings;
    const field = routeComparison ? null : OUTCOME[dimension];
    if (field && !pairHas(a, b, [field])) return false;
    if (dimension === 'landing' && [a, b].some(row => row.offlineSource === 'modeled')) return false;
    // Availability only. Direction, materiality and physical compatibility are
    // checked later so measured contradictions do not become "missing" data.
    if (dimension === 'carry' || dimension === 'height') {
      const trajectory = pairHas(a, b, ['launch', 'apex']);
      if (factor === 'aoa' || factor === 'dyn_loft') return trajectory;
      if (factor === 'club_speed') return pairHas(a, b, ['ball_speed']);
      return factor === 'contact' && (pairHas(a, b, ['ball_speed']) || (wood(context.clubClass) && trajectory));
    }
    const spin = (routeComparison || dimension !== 'start') && pairHas(a, b, ['spin_axis']);
    const first = dimension === 'landing' ? flightRoute(a, context) : null;
    const route = first?.method && first.method === flightRoute(b, context)?.method;
    if (factor === 'contact') return wood(context.clubClass) && (spin || route);
    if (factor !== 'face_angle' && factor !== 'path') return false;
    const start = (routeComparison || dimension !== 'curve') && context.clubClass && !context.wedge
      && pairHas(a, b, ['launch_dir', 'face_angle', 'path'])
      && [a, b].every(row => row.faceReference === 'local' || (row.faceReference == null && referenceStrike(row, context)));
    return a.faceReference === b.faceReference && a.faceReference !== 'center'
      && (start || ((spin || route) && pairHas(a, b, ['face_angle', 'path'])));
  }

  function repeatedCoverage(affected, baseline, available) {
    const affectedIds = new Set(), baselineIds = new Set();
    for (const a of affected) for (const b of baseline) {
      if (!available(a, b)) continue;
      affectedIds.add(a.id);
      baselineIds.add(b.id);
      // In a bipartite group, coverage on two vertices of each side guarantees
      // two disjoint pairs. Evidence itself still uses the full matching below.
      if (affectedIds.size >= 2 && baselineIds.size >= 2) return true;
    }
    return false;
  }

  function factorGroup(factor, relative, target, readings, splits, priority, context) {
    const available = (a, b) => comparisonReadings(factor, a, b, priority, context);
    if (!target || repeatedCoverage(relative.affected, relative.baseline, available)) return relative;
    const targetAvailable = (a, b) => available(a, b) && (target.field !== 'apex' || pairHas(a, b, ['ball_speed']));
    for (const split of splits) {
      const worse = readings.slice(split).map(item => item.row);
      const closer = readings.slice(0, split).map(item => item.row);
      const affectedSet = new Set(worse);
      const refs = [...new Set([...relative.baseline, ...closer])].filter(row => !affectedSet.has(row));
      if (!repeatedCoverage(worse, refs, targetAvailable)) continue;
      const affected = worse.filter(a => refs.some(b => targetAvailable(a, b)));
      const baseline = refs.filter(b => affected.some(a => targetAvailable(a, b)));
      const betterMisses = baseline.filter(b => closer.includes(b)).length;
      if (betterMisses) return { ...relative, affected, baseline, method: 'TARGET_GUIDED' };
    }
    return { ...relative, method: 'TARGET_GUIDED' };
  }

  function flightRoute(row, context) {
    if (!valid(row, 'carry') || !valid(row, 'launch_dir') || Math.abs(row.launch_dir) >= 90) return null;
    const start = row.carry * Math.tan(row.launch_dir * Math.PI / 180);
    if (!Number.isFinite(start)) return null;
    const route = context.lateralEvidence?.(row);
    const useProxy = route?.method === 'BEND_PROXY' && valid(row, 'offline');
    const useTracked = route?.method === 'DIRECT_CURVE' && !row.evidenceUntrusted?.includes('curve');
    return { start, angle: row.launch_dir, bend: useProxy || useTracked ? route.value : null,
      method: useProxy || useTracked ? route.method : null, landing: valid(row, 'offline') ? row.offline : null };
  }

  function outcome(a, b, priority, miss, context) {
    const { dimension } = priority;
    const routeComparison = priority.details.evidence?.wings;
    const field = routeComparison ? null : OUTCOME[dimension];
    if (!field) {
      const channels = [];
      if (dimension === 'shape') {
        if (a.pattern?.startSide !== b.pattern?.startSide) channels.push('launch_dir');
        if (a.pattern?.curveSide !== b.pattern?.curveSide) channels.push('spin_axis');
      } else if (routeComparison && context.flightLimits) {
        const { launchGap, spinGap } = priority.details.evidence;
        if (launchGap >= context.flightLimits.launchSeparation) channels.push('launch_dir');
        if (spinGap >= context.flightLimits.spinSeparation) channels.push('spin_axis');
      }
      return channels.filter(key => delta(a, b, key));
    }
    if (field === 'offline' && [a, b].some(row => row.offlineSource === 'modeled')) return [];
    const difference = delta(a, b, field);
    if (!difference || (miss && !sameDirection(difference, miss.side))) return [];
    if (dimension !== 'landing') return [field];
    const launch = sameDirection(delta(a, b, 'launch_dir'), difference);
    const first = flightRoute(a, context), second = flightRoute(b, context);
    const routeDifference = first?.method && first.method === second?.method ? first.bend - second.bend : null;
    const spin = sameDirection(delta(a, b, 'spin_axis'), difference);
    return [
      ...(launch ? ['launch_dir'] : []),
      ...(spin && (routeDifference == null || sameDirection(difference, routeDifference)) ? ['spin_axis'] : []),
      ...(routeDifference != null && sameDirection(difference, routeDifference) ? ['route'] : []),
    ];
  }

  const halfStep = (row, field) => (row.evidenceSteps?.[field] ?? 0) / 2;
  function exceeds(value, bound) {
    return value - bound > Number.EPSILON * Math.max(Math.abs(value), Math.abs(bound), 1);
  }

  function facePathCompatible(row) {
    if (row.evidenceUntrusted?.includes('f2p')) return false;
    if (!valid(row, 'f2p') || !valid(row, 'face_angle') || !valid(row, 'path')) return true;
    const expected = row.face_angle - row.path;
    const fields = ['f2p', 'face_angle', 'path'];
    if (!fields.every(field => row.evidenceSteps?.[field])) return !opposite(row.f2p, expected);
    return !exceeds(Math.abs(row.f2p - expected), fields.reduce((sum, field) => sum + halfStep(row, field), 0));
  }

  function referenceStrike(row, context) {
    return context.strikeZone && pairHas(row, row, twoCoordinates) && twoCoordinates.every((field, index) => {
      const range = context.strikeZone[index ? 'y' : 'x'];
      return row[field] >= range[0] && row[field] <= range[1];
    });
  }

  function launchCompatibility(row, context) {
    if (!context.clubClass || context.wedge || !pairHas(row, row, ['face_angle', 'path', 'launch_dir'])
      || ![null, undefined, 'local'].includes(row.faceReference)
      || (row.faceReference !== 'local' && !referenceStrike(row, context))) return 'UNKNOWN';
    const bounds = (field, side) => row[field] + side * halfStep(row, field);
    // Source-backed "closer to the local face than path" envelope. Its midpoint
    // is the equal-distance boundary, not a fitted impact-response coefficient.
    const [faceLow, faceHigh] = [-1, 1].map(side => bounds('face_angle', side));
    const lower = Math.min(faceLow, (faceLow + bounds('path', -1)) / 2);
    const upper = Math.max(faceHigh, (faceHigh + bounds('path', 1)) / 2);
    return exceeds(lower, bounds('launch_dir', 1)) || exceeds(bounds('launch_dir', -1), upper)
      ? 'CONTRADICTORY' : 'COMPATIBLE';
  }

  function directionalResponse(factor, a, b, channels, context, changed) {
    const first = flightRoute(a, context), second = flightRoute(b, context);
    const routeDelta = first?.method && first.method === second?.method ? first.bend - second.bend : null;
    const spin = channels.includes('spin_axis') ? delta(a, b, 'spin_axis') : 0;
    // Route evidence can supply direction when Spin Axis is unavailable. A measured
    // Spin Axis that is steady or points elsewhere retains priority over the estimate.
    const bend = channels.includes('route') && !pairHas(a, b, ['spin_axis']) ? routeDelta : null;
    const statuses = [a, b].map(row => launchCompatibility(row, context));
    if (statuses.includes('CONTRADICTORY')) return [];
    const launch = channels.includes('launch_dir') && statuses.every(status => status === 'COMPATIBLE')
      ? delta(a, b, 'launch_dir') : 0;
    if (factor === 'contact') {
      if (!wood(context.clubClass) || !changed.includes('impact_offset') || !pairHas(a, b, twoCoordinates)) return [];
      const shift = delta(a, b, 'impact_offset');
      if (opposite(shift, spin) || (!spin && bend != null && opposite(shift, bend))) {
        return spin ? ['spin_axis'] : ['route'];
      }
      // Center-face readings on woods do not establish local face angle or bulge magnitude.
      return [];
    }
    if ((factor !== 'face_angle' && factor !== 'path') || a.faceReference !== b.faceReference) return [];
    const responses = [];
    if (factor === 'face_angle' && context.clubClass && !context.wedge
      && a.faceReference !== 'center' && b.faceReference !== 'center'
      && sameDirection(delta(a, b, factor), launch)) responses.push('launch_dir');
    if ((spin || bend) && pairHas(a, b, ['face_angle', 'path'])
      && a.faceReference !== 'center' && b.faceReference !== 'center'
      && facePathCompatible(a) && facePathCompatible(b)) {
      const faceToPathChange = delta(a, b, 'face_angle') - delta(a, b, 'path');
      const contribution = delta(a, b, factor) * (factor === 'path' ? -1 : 1);
      if (sameDirection(contribution, faceToPathChange) && sameDirection(faceToPathChange, spin || bend)) {
        responses.push(spin ? 'spin_axis' : 'route');
      }
    }
    // Path can influence the start when it lies between measured face and path. A
    // competing Face Angle association still prevents primary attribution.
    if (factor === 'path' && context.clubClass && !context.wedge && launch
      && pairHas(a, b, ['face_angle', 'path', 'launch_dir']) && a.faceReference !== 'center' && b.faceReference !== 'center'
      && sameDirection(launch, delta(a, b, 'path'))) responses.push('launch_dir');
    return responses;
  }

  function responsesFor(factor, a, b, channels, context, changed) {
    const selected = channels[0];
    if (!['carry', 'apex'].includes(selected)) return directionalResponse(factor, a, b, channels, context, changed);
    const observed = delta(a, b, selected), speed = delta(a, b, 'ball_speed');
    const launch = delta(a, b, 'launch'), spin = delta(a, b, 'spin');
    if (factor === 'contact' && pairHas(a, b, twoCoordinates)) {
      const results = [];
      if (opposite(radial(a) - radial(b), speed) && sameDirection(speed, observed)) results.push('ball_speed');
      const vertical = delta(a, b, 'impact_height');
      if (changed.includes('impact_height') && sameDirection(launch, delta(a, b, 'apex'))) {
        if (wood(context.clubClass) && sameDirection(vertical, launch) && (!spin || opposite(vertical, spin))) {
          results.push('launch', 'apex');
        }
      }
      return results.length ? [...new Set([...results, selected])] : [];
    }
    if (factor === 'club_speed') {
      return sameDirection(delta(a, b, factor), speed) && sameDirection(speed, observed) ? ['ball_speed', selected] : [];
    }
    if (factor !== 'aoa' && factor !== 'dyn_loft') return [];
    return sameDirection(delta(a, b, factor), launch) && sameDirection(launch, delta(a, b, 'apex'))
      ? [...new Set(['launch', 'apex', selected])] : [];
  }

  function baselineProfile(rows, context) {
    return Object.fromEntries([...FIELD_ORDER, 'low_point', 'swing_plane', 'swing_radius',
      'ball_speed', 'launch', 'apex', 'carry', 'launch_dir', 'spin_axis', 'offline'].map(field => {
      const measured = rows.filter(row => valid(row, field));
      if (!measured.length) return [field, null];
      const ordered = [...measured].sort((a, b) => a[field] - b[field] || order(a, b));
      const min = ordered[0][field], max = ordered.at(-1)[field];
      const limits = context.consistency?.[field];
      const commonReference = field !== 'face_angle' || new Set(measured.map(row => row.faceReference ?? null)).size === 1;
      const stable = commonReference && measured.length === rows.length && limits && context.evaluateConsistency?.(
        ordered.map(row => row[field]), { tolerance: limits.tolerance, minimum: limits.minimum },
      ).status === 'PASS';
      return [field, { min, max, stable, covered: measured.length * 2 >= rows.length,
        lower: Math.min(...measured.map(row => row[field] - halfStep(row, field))),
        upper: Math.max(...measured.map(row => row[field] + halfStep(row, field))) }];
    }));
  }

  function outsideBaseline(row, field, bound) {
    return bound?.covered && (exceeds(row[field] - halfStep(row, field), bound.upper)
      || exceeds(bound.lower, row[field] + halfStep(row, field)));
  }

  function contextualDeparture(row, field, bound, context) {
    if (!outsideBaseline(row, field, bound)) return false;
    // Existing configured coaching bands screen departures, without treating a band
    // as a measurement-uncertainty estimate or an effect-size coefficient.
    const tolerance = context.consistency?.[field]?.tolerance;
    if (!Number.isFinite(tolerance)) return false;
    return exceeds(row[field] - halfStep(row, field), bound.max + tolerance)
      || exceeds(bound.min - tolerance, row[field] + halfStep(row, field));
  }

  function supportedResponses(responses, a, b, profile, context) {
    return responses.filter(field => {
      if (field !== 'route') return outsideBaseline(a, field, profile[field]);
      // An estimated route is used only with a measured landing departure.
      const first = flightRoute(a, context), second = flightRoute(b, context);
      return first?.method && first.method === second?.method && first.bend !== second.bend
        && outsideBaseline(a, 'offline', profile.offline);
    });
  }

  function measuredSpeedEffect(a, b, profile) {
    if (!pairHas(a, b, ['ball_speed', 'club_speed']) || !profile.ball_speed?.covered) return null;
    const efficiency = b.ball_speed / b.club_speed;
    const projected = efficiency * a.club_speed;
    const measuredChange = delta(a, b, 'ball_speed');
    if (!sameDirection(projected - b.ball_speed, measuredChange)) return null;
    const speedMin = b.club_speed - halfStep(b, 'club_speed');
    if (speedMin <= 0) return null;
    const low = (b.ball_speed - halfStep(b, 'ball_speed')) / (b.club_speed + halfStep(b, 'club_speed'))
      * (a.club_speed - halfStep(a, 'club_speed'));
    const high = (b.ball_speed + halfStep(b, 'ball_speed')) / speedMin * (a.club_speed + halfStep(a, 'club_speed'));
    const resolved = measuredChange < 0 ? exceeds(profile.ball_speed.lower, high) : exceeds(low, profile.ball_speed.upper);
    if (!resolved) return null;
    return { projected, includesMeasured: !exceeds(low, a.ball_speed + halfStep(a, 'ball_speed'))
      && !exceeds(a.ball_speed - halfStep(a, 'ball_speed'), high) };
  }

  function comparableControl(a, b, field, bound) {
    if (!pairHas(a, b, [field])) return false;
    return !!bound?.stable && a[field] >= bound.min && a[field] <= bound.max;
  }

  function isolated(factor, a, b, responses, context, profile) {
    const held = FIELD_ORDER.filter(field => !FACTORS[factor].includes(field));
    if (!held.every(field => comparableControl(a, b, field, profile[field])) || a.faceReference !== b.faceReference) return false;
    if ([a, b].some(row => row.faceReference && !['local', 'center'].includes(row.faceReference))) return false;
    if (factor !== 'contact' && a.faceReference === 'center' && responses.some(key => key === 'launch_dir' || key === 'spin_axis' || key === 'route')) return false;
    if (factor === 'contact' && (!context.clubClass || wood(context.clubClass)) && !a.faceReference) return false;
    return !responses.some(key => key === 'spin_axis' || key === 'route') || (facePathCompatible(a) && facePathCompatible(b));
  }

  function record(a, b, fields, responses = []) {
    const readings = [...new Set([...fields, ...responses])].filter(field => pairHas(a, b, [field]))
      .map(field => ({ field, affected: a[field], baseline: b[field] }));
    return { affectedId: a.id, baselineId: b.id, readings, responses };
  }

  function observedBridge(factor, a, b, channels, context) {
    if (['carry', 'apex'].includes(channels[0])) {
      if (factor === 'contact') return pairHas(a, b, ['ball_speed']) || pairHas(a, b, ['launch', 'apex']);
      if (factor === 'club_speed') return pairHas(a, b, ['ball_speed']);
      return (factor === 'aoa' || factor === 'dyn_loft') && pairHas(a, b, ['launch', 'apex']);
    }
    if (factor === 'contact') return wood(context.clubClass) && channels.some(key => ['spin_axis', 'route', 'launch_dir'].includes(key));
    return ['path', 'face_angle'].includes(factor);
  }

  // Maximum matching prevents one baseline reading from being counted as repeated evidence.
  function independent(edges) {
    const byAffected = new Map(), used = new Map();
    for (const edge of edges) {
      if (!byAffected.has(edge.affectedId)) byAffected.set(edge.affectedId, []);
      byAffected.get(edge.affectedId).push(edge);
    }
    function assign(id, visited) {
      for (const edge of byAffected.get(id)) {
        const peer = edge.baselineId;
        if (visited.has(peer)) continue;
        visited.add(peer);
        if (!used.has(peer) || assign(used.get(peer).affectedId, visited)) {
          used.set(peer, edge);
          return true;
        }
      }
      return false;
    }
    for (const id of byAffected.keys()) assign(id, new Set());
    return [...used.values()].sort((a, b) => a.affectedId < b.affectedId ? -1 : a.affectedId > b.affectedId ? 1 : 0);
  }

  function findingFailed(findings, club, fields) {
    return findings.some(item => item.club === club && item.type === 'CONSISTENCY_PROBLEM' && fields.includes(item.dimension));
  }

  function groupVaries(rows, fields, context) {
    return fields.some(field => {
      const limit = context.consistency?.[field];
      if (!limit || !rows.every(row => valid(row, field))) return false;
      return context.evaluateConsistency?.(rows.map(row => row[field]), {
        tolerance: limit.tolerance, method: limit.method, minimum: limit.minimum,
      }).status === 'FAIL';
    });
  }

  function evidenceEntry(candidate, priority, patterns, findings, group, context) {
    const comparisons = candidate.comparisons;
    if (!comparisons.length || candidate.opposed) return null;
    const fields = [...new Set(comparisons.flatMap(item => item.material))];
    const delivery = FACTORS[candidate.factor];
    const responses = [...new Set(comparisons.flatMap(item => item.responses))];
    const outcomeFields = [OUTCOME[priority.dimension], ...responses].filter(Boolean);
    const outcomeFailure = findingFailed(findings, priority.club, outcomeFields);
    const deliveryFailure = findingFailed(findings, priority.club, delivery);
    const patternIds = new Set(patterns.flatMap(item => item.shotIds));
    const patternComparisons = comparisons.filter(item => patternIds.has(item.affectedId));
    const repeatable = comparisons.length >= 2;
    const comparablePattern = patternComparisons.length >= 2;
    const patternDirection = fields.map(field => {
      const shifts = patternComparisons.flatMap(item => {
        const reading = item.readings.find(entry => entry.field === field);
        return reading && item.material.includes(field) ? [sign(reading.baseline - reading.affected)] : [];
      });
      return { field, sign: shifts.length >= 2 && shifts.every(value => value === shifts[0]) ? shifts[0] : 0 };
    });
    const directional = comparablePattern && patternDirection.some(item => item.sign);
    // If a pattern is present, between-group differences alone do not warrant a
    // supported spread finding. Check the affected pattern group itself.
    const affectedPattern = group.affected.filter(row => patternIds.has(row.id));
    const consistency = repeatable && (outcomeFailure || deliveryFailure)
      && (!patterns.length || (groupVaries(affectedPattern, fields, context)
        && groupVaries(affectedPattern, outcomeFields, context)));
    const numericDirection = directional && !['contact', 'face_angle', 'path'].includes(candidate.factor)
      ? patternDirection.find(item => item.sign).sign : null;
    const direction = numericDirection == null ? null : numericDirection > 0 ? 'INCREASE' : 'DECREASE';
    return {
      factor: candidate.factor, direction, provisional: !directional && !consistency,
      comparable: group.method !== 'TARGET_GUIDED',
      comparisonCount: comparisons.length, controlledCount: candidate.isolated.length,
      responsiveFields: responses, example: comparisons[0],
    };
  }

  function selectEvidence(factors, priority, patterns, findings, context) {
    const compare = (a, b) => Number(a.provisional) - Number(b.provisional)
      || b.comparisonCount - a.comparisonCount || b.controlledCount - a.controlledCount
      || b.responsiveFields.length - a.responsiveFields.length;
    const ranked = factors.map(({ candidate, group }) => evidenceEntry(candidate, priority, patterns, findings, group, context))
      .filter(Boolean).sort(compare);
    const selected = [];
    // Keep equal evidence together. If a tie cannot fit, leave those slots to the outcome goal.
    for (let i = 0; i < ranked.length;) {
      let end = i + 1;
      while (end < ranked.length && compare(ranked[i], ranked[end]) === 0) end++;
      if (selected.length + end - i > 2) break;
      selected.push(...ranked.slice(i, end));
      i = end;
    }
    return selected;
  }

  function evaluatePriority(priority, context, findings, observationsForClub) {
    const counts = new Map();
    for (const row of context.rows) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
    const rows = context.rows.filter(row => counts.get(row.id) === 1).sort(order);
    const patterns = relevantPatterns(priority, findings, observationsForClub);
    const comparison = comparisonGroup(priority, rows, patterns) ?? { affected: [], baseline: [] };
    const target = patternTarget(priority, patterns, context);
    const selected = new Set(comparison.affected.map(row => row.id));
    const baseline = target ? rows.filter(row => !selected.has(row.id) && valid(row, target.field)
      && Number.isFinite(target.edge(row)) && acceptedPeer(target.pattern.dimension, row, target.pattern)
      && (target.field !== 'offline' || row.offlineSource !== 'modeled')) : comparison.baseline;
    const relative = { ...comparison, baseline, method: 'RELATIVE' };
    const onGoal = new Set(baseline);
    const readings = targetReadings(target, rows).filter(item => !onGoal.has(item.row));
    const splits = targetSplits(readings, target, context);
    const factorGroups = Object.entries(FACTORS).map(([factor, fields]) => ({
      factor, fields, group: factorGroup(factor, relative, target, readings, splits, priority, context),
    }));
    const directional = ['landing', 'start', 'curve', 'shape'].includes(priority.dimension);
    const directionalIds = new Set([...relative.affected, ...relative.baseline,
      ...factorGroups.flatMap(({ group }) => [...group.affected, ...group.baseline])].map(row => row.id));
    const incompatible = directional ? rows.filter(row => directionalIds.has(row.id)
      && launchCompatibility(row, context) === 'CONTRADICTORY') : [];
    const inconsistentLaunch = incompatible.length > 0;
    const misses = new Map(priority.details.misses?.map(miss => [miss.id, miss]));
    if (inconsistentLaunch) return [];
    const profiles = new Map();
    const evaluated = factorGroups.map(({ factor, fields, group }) => {
      if (!profiles.has(group.baseline)) profiles.set(group.baseline, baselineProfile(group.baseline, context));
      const profile = profiles.get(group.baseline);
      const comparisons = [], controlsMatched = [];
      let opposed = false;
      for (const a of group.affected) for (const b of group.baseline) {
        const changes = fields.filter(field => delta(a, b, field)
          && (field !== 'face_angle' || a.faceReference === b.faceReference));
        if (!changes.length) continue;
        const material = changes.filter(field => contextualDeparture(a, field, profile[field], context));
        const channels = outcome(a, b, priority, misses.get(a.id), context);
        if (!channels.length || !pairHas(a, b, fields)) continue;
        // Without on-goal comparisons, compare trajectory at measured Ball Speed.
        // Flight targets remain outcome references and do not prescribe ideal delivery numbers.
        if (group.method === 'TARGET_GUIDED' && target?.field === 'apex'
          && (!pairHas(a, b, ['ball_speed']) || (factor !== 'club_speed'
            && contextualDeparture(a, 'ball_speed', profile.ball_speed, context)))) continue;
        const compatible = responsesFor(factor, a, b, channels, context, material.length ? material : changes);
        const distance = channels[0] === 'carry' || channels[0] === 'apex';
        const corroborated = supportedResponses(compatible, a, b, profile, context);
        const responses = distance && !(corroborated.includes('ball_speed')
          || (corroborated.includes('launch') && corroborated.includes('apex'))) ? [] : corroborated;
        const speedEffect = factor === 'club_speed' && responses.length ? measuredSpeedEffect(a, b, profile) : null;
        if (compatible.length && (!material.length || !responses.length || (factor === 'club_speed' && !speedEffect))) {
          continue;
        }
        if (!material.length) continue;
        if (!responses.length) {
          opposed ||= observedBridge(factor, a, b, channels, context) && isolated(factor, a, b, channels, context, profile);
          continue;
        }
        const pair = { ...record(a, b, fields, responses), material };
        comparisons.push(pair);
        if (group.method === 'RELATIVE' && (!speedEffect || speedEffect.includesMeasured)
          && isolated(factor, a, b, responses, context, profile)) {
          controlsMatched.push(pair);
        }
      }
      return { candidate: { factor, comparisons: independent(comparisons), isolated: independent(controlsMatched), opposed }, group };
    });
    return selectEvidence(evaluated, priority, patterns, findings, context)
      .filter(link => link.comparable && ['INCREASE', 'DECREASE'].includes(link.direction))
      .map(({ factor, direction, example }) => ({ factor, direction, affectedId: example.affectedId, baselineId: example.baselineId }));
  }

  function evaluate(decision, contexts) {
    const clubs = new Map(contexts.map(context => [context.club, context]));
    return Object.fromEntries(decision.priorities.map(priority => {
      const context = clubs.get(priority.club) ?? { rows: [] };
      return [priority.id, evaluatePriority(priority, context, decision.findings ?? [], decision.observations ?? [])];
    }));
  }

  window.PriorityBenefits = Object.freeze({ evaluate });
})();
