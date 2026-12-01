/* Phase 3B compares linked measurements after Phase 3A has selected its priorities. */
(() => {
  const FACTORS = Object.freeze({
    contact: ['impact_offset', 'impact_height'],
    face_angle: ['face_angle'],
    path: ['path'],
    aoa: ['aoa'],
    dyn_loft: ['dyn_loft'],
    club_speed: ['club_speed'],
  });
  const GEOMETRY = {
    low_point: 'aoa', swing_dir: 'path', swing_plane: 'aoa', swing_radius: 'aoa',
  };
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

  function acceptedPeer(priority, row, pattern) {
    switch (priority.dimension) {
      case 'height': return row.heightClass != null && row.heightClass === priority.details.goal?.target;
      case 'landing': return row.officialAccuracy === 'on_target';
      case 'start': return row.pattern?.startSide === 0;
      case 'curve': return row.pattern?.curveSide === 0;
      case 'carry': return valid(row, 'carry') && pattern.scope?.carryTarget > 0 && row.carry >= pattern.scope.carryTarget;
      default: return false;
    }
  }

  function comparisonGroup(priority, rows, patterns) {
    const selected = new Set(priority.shotIds);
    if (priority.dimension === 'repeatability') {
      const wings = priority.details.evidence?.wings;
      if (wings?.length !== 2) return null;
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
      : baselineIds.has(row.id) || (!baselineIds.size && pattern && acceptedPeer(priority, row, pattern))));
    return { affected, baseline };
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
    const field = OUTCOME[dimension];
    if (!field) {
      const channels = [];
      if (dimension === 'shape') {
        if (a.pattern?.startSide !== b.pattern?.startSide) channels.push('launch_dir');
        if (a.pattern?.curveSide !== b.pattern?.curveSide) channels.push('spin_axis');
      } else if (dimension === 'repeatability' && context.flightLimits) {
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

  function directionalResponse(factor, a, b, channels, context, changed) {
    const first = flightRoute(a, context), second = flightRoute(b, context);
    const routeDelta = first?.method && first.method === second?.method ? first.bend - second.bend : null;
    const spin = channels.includes('spin_axis') ? delta(a, b, 'spin_axis') : 0;
    // Route evidence can supply direction when Spin Axis is unavailable. A measured
    // Spin Axis that is steady or points elsewhere retains priority over the estimate.
    const bend = channels.includes('route') && !pairHas(a, b, ['spin_axis']) ? routeDelta : null;
    const launch = channels.includes('launch_dir') ? delta(a, b, 'launch_dir') : 0;
    if (factor === 'contact') {
      if (!wood(context.clubClass) || !changed.includes('impact_offset') || !pairHas(a, b, twoCoordinates)) return [];
      const shift = delta(a, b, 'impact_offset');
      if (opposite(shift, spin) || (!spin && bend != null && opposite(shift, bend))) {
        return spin ? ['spin_axis'] : ['route'];
      }
      // Bulge can affect the start compared with a documented face-center reference.
      if (a.faceReference === 'center' && b.faceReference === 'center' && sameDirection(shift, launch)) return ['launch_dir'];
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
      && sameDirection(launch, delta(a, b, 'path'))
      && [a, b].every(row => row.launch_dir >= Math.min(row.face_angle, row.path)
        && row.launch_dir <= Math.max(row.face_angle, row.path))) responses.push('launch_dir');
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
    return { affectedId: a.id, baselineId: b.id, affectedShot: a.shot_no, baselineShot: b.shot_no, readings, responses };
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

  function coherentLowPoint(row) {
    return pairHas(row, row, ['low_point', 'aoa']) && opposite(row.low_point, row.aoa);
  }

  function coherentPath(row) {
    const fields = ['swing_dir', 'path', 'aoa', 'swing_plane'];
    if (!pairHas(row, row, fields) || row.swing_plane === 90) return false;
    const offset = row.path - row.swing_dir;
    // A documented inclined-plane sign check only. The fixture's circular arc is not imposed on tracked shots.
    return !sameDirection(offset, row.aoa);
  }

  function geometryRelationship(key, a, b, profile) {
    const change = delta(a, b, key);
    if (!change) return false;
    const held = field => comparableControl(a, b, field, profile[field]);
    if (key === 'swing_dir') {
      return coherentPath(a) && coherentPath(b) && held('aoa') && held('swing_plane')
        && sameDirection(change, delta(a, b, 'path'));
    }
    if (!coherentLowPoint(a) || !coherentLowPoint(b)) return false;
    const channels = ['path', 'swing_dir', 'swing_plane'];
    if ([a, b].some(row => channels.every(field => valid(row, field)) && !coherentPath(row))) return false;
    if (key === 'low_point') {
      return opposite(change, delta(a, b, 'aoa'));
    }
    if (!held('low_point')) return false;
    const attackMagnitude = Math.abs(a.aoa) - Math.abs(b.aoa);
    return key === 'swing_plane' ? held('swing_radius') && sameDirection(change, attackMagnitude)
      : held('swing_plane') && opposite(change, attackMagnitude);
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

  function recommendation(candidate, priority, patterns, findings, group, profile, context) {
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
    // second recommendation about spread. Check the affected pattern group itself.
    const affectedPattern = group.affected.filter(row => patternIds.has(row.id));
    const consistency = repeatable && (outcomeFailure || deliveryFailure)
      && (!patterns.length || (groupVaries(affectedPattern, fields, context)
        && groupVaries(affectedPattern, outcomeFields, context)));
    const targetFields = directional ? patternDirection.filter(item => item.sign).map(item => item.field) : fields;
    const numericDirection = directional && !['contact', 'face_angle', 'path'].includes(candidate.factor)
      ? patternDirection.find(item => item.sign).sign : null;
    const direction = directional ? (numericDirection == null ? 'TOWARD_REFERENCE' : numericDirection > 0 ? 'INCREASE' : 'DECREASE')
      : consistency ? 'STABILIZE' : 'MONITOR';
    return {
      factor: candidate.factor, direction, consistency, provisional: direction === 'MONITOR',
      references: targetFields.map(field => ({ field, min: profile[field].min, max: profile[field].max })),
      comparisonCount: comparisons.length, controlledCount: candidate.isolated.length,
      responsiveFields: responses, example: comparisons[0],
    };
  }

  function selectRecommendations(factors, priority, patterns, findings, group, profile, context) {
    const compare = (a, b) => Number(a.provisional) - Number(b.provisional)
      || b.comparisonCount - a.comparisonCount || b.controlledCount - a.controlledCount
      || b.responsiveFields.length - a.responsiveFields.length;
    const ranked = factors.map(item => recommendation(item, priority, patterns, findings, group, profile, context))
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

  function uncertainty(primary, supported, group, measured, uncertainMagnitude) {
    if (primary) return null;
    if (!group.affected.length || !group.baseline.length) return 'NO_BASELINE';
    if (supported.length > 1) return 'COMPETING_FACTORS';
    if (supported.some(item => item.opposed)) return 'CONFLICTING_EVIDENCE';
    if (supported.some(item => item.factor === 'club_speed' && item.comparisons.length >= 2
      && item.comparisons.filter(pair => pair.speedEffect.includesMeasured).length < 2)) return 'UNEXPLAINED_SPEED_RESPONSE';
    if (supported.some(item => item.comparisons.length >= 2 && item.isolated.length < 2)) return 'UNMATCHED_CONTROLS';
    if (supported.length) return 'INSUFFICIENT_REPETITION';
    if (uncertainMagnitude) return 'EFFECT_NOT_ESTABLISHED';
    return measured.length ? 'NO_SUPPORTED_LINK' : 'INSUFFICIENT_DELIVERY';
  }

  function evaluatePriority(priority, context, findings, observationsForClub) {
    const counts = new Map();
    for (const row of context.rows) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
    const rows = context.rows.filter(row => counts.get(row.id) === 1).sort(order);
    const patterns = relevantPatterns(priority, findings, observationsForClub);
    const group = comparisonGroup(priority, rows, patterns) ?? { affected: [], baseline: [] };
    const profile = baselineProfile(group.baseline, context);
    const misses = new Map(priority.details.misses?.map(miss => [miss.id, miss]));
    const candidates = new Map(Object.keys(FACTORS).map(factor => [factor, { measured: [], comparisons: [], isolated: [], opposed: false }]));
    const observations = new Map(Object.keys(GEOMETRY).map(key => [key, []]));
    const radiusInContext = row => !context.radiusReference
      || (row.swing_radius >= context.radiusReference[0] && row.swing_radius <= context.radiusReference[1]);
    const withheldRadius = new Map(group.affected.filter(row => Number.isFinite(row.swing_radius) && !valid(row, 'swing_radius'))
      .map(row => [row.id, { id: row.id, reason: 'UNRELIABLE_READING' }]));
    const pairs = [];
    let uncertainMagnitude = false;
    for (const a of group.affected) for (const b of group.baseline) {
      const channels = outcome(a, b, priority, misses.get(a.id), context);
      const fieldsSeen = [], materialFields = [];
      for (const [factor, fields] of Object.entries(FACTORS)) {
        const changes = fields.filter(field => delta(a, b, field)
          && (field !== 'face_angle' || a.faceReference === b.faceReference));
        if (!changes.length) continue;
        fieldsSeen.push(...changes);
        const candidate = candidates.get(factor);
        candidate.measured.push(record(a, b, changes));
        const material = changes.filter(field => contextualDeparture(a, field, profile[field], context));
        materialFields.push(...material);
        if (!channels.length || !pairHas(a, b, fields)) continue;
        const compatible = responsesFor(factor, a, b, channels, context, material.length ? material : changes);
        const distance = channels[0] === 'carry' || channels[0] === 'apex';
        const corroborated = supportedResponses(compatible, a, b, profile, context);
        const resolved = distance && !(corroborated.includes('ball_speed')
          || (corroborated.includes('launch') && corroborated.includes('apex'))) ? [] : corroborated;
        // A geometry clue remains separate from a factor recommendation. It needs
        // its own joint measurements and a resolved same-shot flight response.
        if (resolved.length && changes.some(field => outsideBaseline(a, field, profile[field]))) {
          for (const [key, linkedFactor] of Object.entries(GEOMETRY)) {
            if (linkedFactor !== factor || !geometryRelationship(key, a, b, profile)) continue;
            if (key === 'swing_radius' && (!radiusInContext(a) || !radiusInContext(b))) {
              withheldRadius.set(a.id, { id: a.id, reason: 'OUTSIDE_REFERENCE' });
              continue;
            }
            observations.get(key).push(record(a, b, [key, factor], resolved));
          }
        }
        const speedEffect = factor === 'club_speed' && resolved.length ? measuredSpeedEffect(a, b, profile) : null;
        if (compatible.length && (!material.length || !resolved.length || (factor === 'club_speed' && !speedEffect))) {
          uncertainMagnitude = true;
          continue;
        }
        if (!material.length) continue;
        const responses = resolved;
        if (!responses.length) {
          candidate.opposed ||= observedBridge(factor, a, b, channels, context) && isolated(factor, a, b, channels, context, profile);
          continue;
        }
        const comparison = { ...record(a, b, fields, responses), material, ...(speedEffect ? { speedEffect } : {}) };
        candidate.comparisons.push(comparison);
        if ((!speedEffect || speedEffect.includesMeasured) && isolated(factor, a, b, responses, context, profile)) {
          const controls = FIELD_ORDER.filter(field => !fields.includes(field)).map(field => ({
            field, affected: a[field], baseline: b[field], min: profile[field].min, max: profile[field].max,
          }));
          candidate.isolated.push({ ...comparison, controls });
        }

      }
      if (fieldsSeen.length) {
        const flight = priority.dimension === 'landing' ? [flightRoute(b, context), flightRoute(a, context)] : null;
        pairs.push({
          ...record(a, b, fieldsSeen, ['club_speed', 'ball_speed', 'launch', 'spin', 'launch_dir', 'spin_axis', 'apex', 'carry', 'offline']),
          flight, changed: fieldsSeen, material: materialFields,
        });
      }
    }
    const factors = [...candidates].map(([factor, evidence]) => ({
      factor, observed: independent(evidence.measured), comparisons: independent(evidence.comparisons),
      isolated: independent(evidence.isolated), opposed: evidence.opposed,
    }));
    const measured = independent(pairs);
    const supported = factors.filter(item => item.comparisons.length);
    const primary = supported.length === 1 && !supported[0].opposed && supported[0].isolated.length >= 2 ? supported[0] : null;
    const geometry = [...observations].flatMap(([field, evidence]) => {
      const comparisons = independent(evidence);
      if (!comparisons.length) return [];
      const directions = new Set(evidence.map(pair => sign(pair.readings[0].affected - pair.readings[0].baseline)));
      if (directions.size !== 1) return [];
      return [{ field, level: comparisons.length >= 2 ? 'A' : 'B', comparisons }];
    });
    const recommendations = selectRecommendations(supported, priority, patterns, findings, group, profile, context);
    return { primary, factors, measured, supported: supported.map(item => item.factor), geometry, recommendations,
      coverage: { affected: group.affected.length, baseline: group.baseline.length },
      uncertainty: uncertainty(primary, supported, group, measured, uncertainMagnitude), withheldRadius: [...withheldRadius.values()].sort(order) };
  }

  function evaluate(decision, contexts) {
    const clubs = new Map(contexts.map(context => [context.club, context]));
    return Object.fromEntries(decision.priorities.map(priority => {
      const context = clubs.get(priority.club) ?? { rows: [] };
      return [priority.id, evaluatePriority(priority, context, decision.findings ?? [], decision.observations ?? [])];
    }));
  }

  window.Phase3B = Object.freeze({ evaluate });
})();
