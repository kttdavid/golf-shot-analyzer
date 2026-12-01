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
    && (!['club_speed', 'ball_speed', 'swing_radius', 'carry', 'apex'].includes(field) || row[field] > 0)
    && (!['aoa', 'swing_plane', 'dyn_loft', 'launch'].includes(field) || Math.abs(row[field]) <= 90)
    && (field !== 'swing_plane' || row[field] > 0);
  const pairHas = (a, b, fields) => fields.every(field => valid(a, field) && valid(b, field));
  const equal = (a, b, fields) => pairHas(a, b, fields) && fields.every(field => a[field] === b[field]);
  const delta = (a, b, field) => pairHas(a, b, [field]) ? a[field] - b[field] : 0;
  const radial = row => Math.hypot(row.impact_offset, row.impact_height);
  const twoCoordinates = FACTORS.contact;
  const wood = clubClass => clubClass === 'drv' || clubClass === 'wood';

  function comparisonGroup(priority, rows) {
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
    const baseline = rows.filter(row => !selected.has(row.id) && (priority.dimension === 'shape'
      ? row.pattern?.shape === priority.details.target && valid(row, 'launch_dir') && valid(row, 'spin_axis')
      : baselineIds.has(row.id)));
    return { affected, baseline };
  }

  function outcome(a, b, priority, miss, flightLimits) {
    const { dimension } = priority;
    const field = { carry: 'carry', height: 'apex', landing: 'offline', start: 'launch_dir', curve: 'spin_axis' }[dimension];
    if (!field) {
      const channels = [];
      if (dimension === 'shape') {
        if (a.pattern?.startSide !== b.pattern?.startSide) channels.push('launch_dir');
        if (a.pattern?.curveSide !== b.pattern?.curveSide) channels.push('spin_axis');
      } else if (dimension === 'repeatability' && flightLimits) {
        const { launchGap, spinGap } = priority.details.evidence;
        if (launchGap >= flightLimits.launchSeparation) channels.push('launch_dir');
        if (spinGap >= flightLimits.spinSeparation) channels.push('spin_axis');
      }
      return channels.filter(key => delta(a, b, key));
    }
    if (field === 'offline' && [a, b].some(row => row.offlineSource === 'modeled')) return [];
    const difference = delta(a, b, field);
    if (!difference || (miss && !sameDirection(difference, miss.side))) return [];
    if (dimension === 'landing') {
      return ['launch_dir', 'spin_axis'].filter(key => sameDirection(delta(a, b, key), difference));
    }
    return [field];
  }

  function facePathCompatible(row) {
    if (row.evidenceUntrusted?.includes('f2p')) return false;
    if (!valid(row, 'f2p') || !valid(row, 'face_angle') || !valid(row, 'path')) return true;
    return !opposite(row.f2p, row.face_angle - row.path);
  }

  function directionalResponse(factor, a, b, channels, context) {
    if (factor === 'contact') {
      if (!wood(context.clubClass) || !pairHas(a, b, twoCoordinates)) return [];
      const shift = delta(a, b, 'impact_offset');
      return channels.includes('spin_axis') && opposite(shift, delta(a, b, 'spin_axis')) ? ['spin_axis'] : [];
    }
    if (factor !== 'face_angle' && factor !== 'path') return [];
    const responses = [];
    // Wedge start requires additional lie context. Use paired curvature if available.
    if (factor === 'face_angle' && context.clubClass && !context.wedge && channels.includes('launch_dir')
      && sameDirection(delta(a, b, 'face_angle'), delta(a, b, 'launch_dir'))) responses.push('launch_dir');
    if (channels.includes('spin_axis') && pairHas(a, b, ['face_angle', 'path'])
      && facePathCompatible(a) && facePathCompatible(b)) {
      const faceToPathChange = delta(a, b, 'face_angle') - delta(a, b, 'path');
      const contribution = delta(a, b, factor) * (factor === 'path' ? -1 : 1);
      if (sameDirection(contribution, faceToPathChange) && sameDirection(faceToPathChange, delta(a, b, 'spin_axis'))) {
        responses.push('spin_axis');
      }
    }
    return responses;
  }

  function responsesFor(factor, a, b, channels, context) {
    const selected = channels[0];
    if (!['carry', 'apex'].includes(selected)) return directionalResponse(factor, a, b, channels, context);
    const observed = delta(a, b, selected), speed = delta(a, b, 'ball_speed');
    if (factor === 'contact') {
      return pairHas(a, b, twoCoordinates) && opposite(radial(a) - radial(b), speed)
        && sameDirection(speed, observed) ? ['ball_speed', selected] : [];
    }
    if (factor === 'club_speed') {
      return sameDirection(delta(a, b, factor), speed) && sameDirection(speed, observed) ? ['ball_speed', selected] : [];
    }
    if (factor !== 'aoa' && factor !== 'dyn_loft') return [];
    const launch = delta(a, b, 'launch');
    return sameDirection(delta(a, b, factor), launch) && sameDirection(launch, delta(a, b, 'apex'))
      ? [...new Set(['launch', 'apex', selected])] : [];
  }

  function isolated(factor, a, b, responses, context) {
    const held = FIELD_ORDER.filter(field => !FACTORS[factor].includes(field));
    if (!equal(a, b, held) || a.faceReference !== b.faceReference) return false;
    if ([a, b].some(row => row.faceReference && row.faceReference !== 'local')) return false;
    // With different wood strikes, require face angle at the actual strike, not an unknown face-center reference.
    if (factor === 'contact' && (!context.clubClass || wood(context.clubClass)) && a.faceReference !== 'local') return false;
    // Path-to-curve requires measured contact at the same location and face/path consistency.
    return !responses.includes('spin_axis') || (facePathCompatible(a) && facePathCompatible(b));
  }

  function record(a, b, fields, responses) {
    const readings = [...new Set([...fields, ...responses])].map(field => ({ field, affected: a[field], baseline: b[field] }));
    return { affectedId: a.id, baselineId: b.id, affectedShot: a.shot_no, baselineShot: b.shot_no, readings };
  }

  function observedBridge(factor, a, b, channels, context) {
    if (['carry', 'apex'].includes(channels[0])) {
      if (factor === 'contact' || factor === 'club_speed') return pairHas(a, b, ['ball_speed']);
      return (factor === 'aoa' || factor === 'dyn_loft') && pairHas(a, b, ['launch', 'apex']);
    }
    if (factor === 'contact') return wood(context.clubClass) && channels.includes('spin_axis');
    if (factor === 'path') return channels.includes('spin_axis');
    return factor === 'face_angle' && (channels.includes('spin_axis')
      || (context.clubClass && !context.wedge && channels.includes('launch_dir')));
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

  function geometryRelationship(key, a, b) {
    const change = delta(a, b, key);
    if (!change) return false;
    if (key === 'swing_dir') {
      return coherentPath(a) && coherentPath(b) && equal(a, b, ['aoa', 'swing_plane'])
        && sameDirection(change, delta(a, b, 'path'));
    }
    if (!coherentLowPoint(a) || !coherentLowPoint(b)) return false;
    const channels = ['path', 'swing_dir', 'swing_plane'];
    if ([a, b].some(row => channels.every(field => valid(row, field)) && !coherentPath(row))) return false;
    if (key === 'low_point') {
      return opposite(change, delta(a, b, 'aoa'));
    }
    if (!equal(a, b, ['low_point'])) return false;
    const attackMagnitude = Math.abs(a.aoa) - Math.abs(b.aoa);
    return key === 'swing_plane' ? equal(a, b, ['swing_radius']) && sameDirection(change, attackMagnitude)
      : equal(a, b, ['swing_plane']) && opposite(change, attackMagnitude);
  }

  function evaluatePriority(priority, context) {
    // Ambiguous join IDs cannot establish independent evidence.
    const counts = new Map();
    for (const row of context.rows) counts.set(row.id, (counts.get(row.id) ?? 0) + 1);
    const rows = context.rows.filter(row => counts.get(row.id) === 1).sort(order);
    const group = comparisonGroup(priority, rows) ?? { affected: [], baseline: [] };
    const misses = new Map(priority.details.misses?.map(miss => [miss.id, miss]));
    const candidates = new Map(Object.keys(FACTORS).map(factor => [factor, { comparisons: [], isolated: [], opposed: false }]));
    const observations = new Map(Object.keys(GEOMETRY).map(key => [key, []]));
    for (const a of group.affected) for (const b of group.baseline) {
      const channels = outcome(a, b, priority, misses.get(a.id), context.flightLimits);
      if (!channels.length) continue;
      for (const [factor, fields] of Object.entries(FACTORS)) {
        if (!pairHas(a, b, fields) || !fields.some(field => a[field] !== b[field])) continue;
        const candidate = candidates.get(factor);
        const responses = responsesFor(factor, a, b, channels, context);
        if (!responses.length) {
          candidate.opposed ||= observedBridge(factor, a, b, channels, context) && isolated(factor, a, b, channels, context);
          continue;
        }
        const comparison = record(a, b, fields, responses);
        candidate.comparisons.push(comparison);
        if (isolated(factor, a, b, responses, context)) {
          const controls = FIELD_ORDER.filter(field => !fields.includes(field)).map(field => ({ field, value: a[field] }));
          candidate.isolated.push({ ...comparison, controls });
        }
        for (const [key, linkedFactor] of Object.entries(GEOMETRY)) {
          if (linkedFactor === factor && geometryRelationship(key, a, b)) {
            observations.get(key).push(record(a, b, [key, factor], responses));
          }
        }
      }
    }
    const factors = [...candidates].map(([factor, evidence]) => ({
      factor, comparisons: independent(evidence.comparisons), isolated: independent(evidence.isolated), opposed: evidence.opposed,
    }));
    const plausible = factors.filter(item => item.comparisons.length);
    const primary = plausible.length === 1 && !plausible[0].opposed && plausible[0].isolated.length >= 2 ? plausible[0] : null;
    const geometry = [...observations].flatMap(([field, evidence]) => {
      const comparisons = independent(evidence);
      if (!comparisons.length) return [];
      // Mixed direction changes can be genuine but do not establish one repeatable geometry clue.
      const directions = new Set(evidence.map(pair => sign(pair.readings[0].affected - pair.readings[0].baseline)));
      if (directions.size !== 1) return [];
      return [{ field, level: comparisons.length >= 2 ? 'A' : 'B', comparisons }];
    });
    return { primary, factors, potential: plausible.filter(item => item !== primary).map(item => item.factor), geometry };
  }

  function evaluate(decision, contexts) {
    const clubs = new Map(contexts.map(context => [context.club, context]));
    return Object.fromEntries(decision.priorities.map(priority => {
      const context = clubs.get(priority.club) ?? { rows: [] };
      return [priority.id, evaluatePriority(priority, context)];
    }));
  }

  window.Phase3B = Object.freeze({ evaluate });
})();
