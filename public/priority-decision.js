/* Standalone V2-B policy. Existing assessments and V2-A evidence are inputs. */
(() => {
  const domains = new Set(['landingAccuracy', 'carryConsistency', 'ballFlightRepeatability',
    'trajectoryHeight', 'distanceEfficiency', 'shotIntentionMismatch']);
  const impacts = new Set(['centeredness', 'clubPath', 'faceAngle', 'attackAngle', 'dynamicLoft', 'clubSpeed']);
  const geometry = new Set(['lowPointDistance', 'swingDirection', 'swingPlane', 'swingRadius']);
  const matrix = [[0, 0, 0], [1, 1, 1], [1, 1, 2], [1, 2, 3], [2, 3, 3]];
  const frequencies = ['NONE', 'ISOLATED', 'OCCASIONAL', 'RECURRING', 'PERSISTENT'];
  const order = (a, b) => a < b ? -1 : a > b ? 1 : 0;
  const byId = (a, b) => order(a.id, b.id);
  const unique = values => [...new Set(values)].sort(order);
  const frequency = count => count === 0 ? 0 : count === 1 ? 1 : count <= 3 ? 2 : count <= 7 ? 3 : 4;
  const level = value => ['L0', 'L1', 'L2', 'L3'].includes(value);
  const eligible = value => ['L2', 'L3'].includes(value);
  const sign = value => [-1, 0, 1].includes(value);
  const established = value => level(value?.level) && typeof value.source === 'string' && value.source.length > 0;

  function evaluateMateriality(entries) {
    const ratios = (entries ?? []).map(entry => {
      const { shotId, deviation, allowedDeviation } = entry ?? {};
      const ratio = Object.hasOwn(entry ?? {}, 'ratio') ? (deviation == null && allowedDeviation == null ? entry.ratio : null)
        : Number.isFinite(deviation) && Number.isFinite(allowedDeviation) && allowedDeviation > 0
          ? deviation / allowedDeviation : null;
      return { shotId, ratio: Number.isFinite(ratio) && ratio >= 0 ? ratio : null };
    }).sort((a, b) => order(a.shotId, b.shotId));
    const invalid = ratios.some(row => typeof row.shotId !== 'string' || !row.shotId || row.ratio == null)
      || unique(ratios.map(row => row.shotId)).length !== ratios.length;
    if (invalid || ratios.length !== 10) return {
      status: invalid ? 'INVALID_RATIO_INPUT' : 'UNSUPPORTED_COVERAGE', level: null, excess: null, ratios,
    };
    const counts = [1, 1.5, 2].map(edge => ratios.filter(row => row.ratio > edge).length);
    const bands = counts.map(frequency);
    const levels = bands.map((band, column) => matrix[band][column]);
    const excess = ratios.map(row => Math.max(0, row.ratio - 1)).sort(order)
      .reduce((sum, value) => sum + value / ratios.length, 0);
    return { status: 'EVALUATED', level: 'L' + Math.max(...levels), counts, bands: bands.map(band => frequencies[band]),
      levels: levels.map(value => 'L' + value), excess, ratios };
  }

  function detect(problem, intention) {
    const { id, domain, assessment, ratios, assessmentMateriality } = problem;
    const shotIds = unique(problem.shotIds ?? []);
    const normalShot = intention?.mode === 'normal';
    const mismatch = domain === 'shotIntentionMismatch';
    const heightOnly = domain === 'trajectoryHeight' || problem.basis === 'heightOnly';
    let status;
    if (!domains.has(domain)) status = 'NON_PERFORMANCE_METRIC';
    else if (mismatch && (normalShot || intention?.mode !== 'explicit')) status = 'NO_EXPLICIT_INTENTION';
    else if (normalShot && heightOnly && problem.efficiencyEstablished !== true) status = 'EFFICIENCY_NOT_ESTABLISHED';
    else if (problem.established !== true) status = 'PERFORMANCE_PROBLEM_NOT_ESTABLISHED';

    const materiality = ratios != null ? evaluateMateriality(ratios)
      : established(assessmentMateriality) ? { ...assessmentMateriality, status: 'EXISTING_ASSESSMENT', excess: null }
        : { status: 'UNRESOLVED_REFERENCE', level: null, excess: null };
    status ??= eligible(materiality.level) ? 'ELIGIBLE' : materiality.level === 'L1' ? 'MONITORING'
      : materiality.level === 'L0' ? 'NO_MATERIAL_PROBLEM' : 'UNRESOLVED_MATERIALITY';
    return { id, domain, type: problem.type, assessment, shotIds, description: problem.description,
      materiality, status, impactEstablished: problem.impactEstablished === true };
  }

  // Facts compare the named endpoints. A repeated contradictory fact cannot
  // silently replace another, and reversing endpoints reverses its sign.
  function factFor(facts, a, b, field) {
    const values = facts.flatMap(fact => {
      const value = fact[field];
      if (!sign(value)) return [];
      if (fact.a === a && fact.b === b) return [value];
      return fact.a === b && fact.b === a ? [-value] : [];
    });
    return new Set(values).size === 1 ? values[0] : null;
  }

  function compare(a, b, facts) {
    const impact = factFor(facts, a.id, b.id, 'impact');
    if (impact !== 0) return { order: impact, criterion: 'PERFORMANCE_IMPACT' };
    const materiality = order(a.materiality.level, b.materiality.level);
    if (materiality) return { order: materiality, criterion: 'MATERIALITY' };
    const intention = factFor(facts, a.id, b.id, 'intention');
    if (intention !== 0) return { order: intention, criterion: 'PLAYER_INTENTION' };
    const excessComparable = facts.filter(fact => fact.a === a.id && fact.b === b.id || fact.a === b.id && fact.b === a.id)
      .some(fact => fact.excessComparable === true);
    const severity = excessComparable && Number.isFinite(a.materiality.excess) && Number.isFinite(b.materiality.excess)
      ? order(a.materiality.excess, b.materiality.excess)
      : factFor(facts, a.id, b.id, 'severityFrequency');
    if (severity !== 0) return { order: severity, criterion: 'SEVERITY_FREQUENCY' };
    const types = ['PATTERN_PROBLEM', 'CONSISTENCY_PROBLEM'];
    if (!types.includes(a.type) || !types.includes(b.type)) return { order: null, criterion: 'PROBLEM_TYPE' };
    return { order: order(types.indexOf(a.type), types.indexOf(b.type)), criterion: 'PROBLEM_TYPE' };
  }

  function select(items, limit, comparePair, singleReady = () => true) {
    const comparisons = items.flatMap((a, index) => items.slice(index + 1).map(b => ({ a: a.id, b: b.id, ...comparePair(a, b) })));
    const lookup = new Map();
    for (const result of comparisons) {
      lookup.set(JSON.stringify([result.a, result.b]), result.order);
      lookup.set(JSON.stringify([result.b, result.a]), result.order == null ? null : -result.order);
    }
    const relation = (a, b) => lookup.get(JSON.stringify([a.id, b.id]));
    let remaining = [...items];
    const tiers = [];
    let unresolved = null;
    while (remaining.length && limit > 0) {
      const top = remaining.filter(a => remaining.every(b => a === b || relation(a, b) >= 0 && relation(a, b) != null));
      if (!top.length) {
        unresolved = comparisons.some(pair => pair.order == null
          && remaining.some(a => a.id === pair.a) && remaining.some(b => b.id === pair.b))
          ? 'UNRESOLVED_COMPARISON' : 'CONFLICTING_COMPARISONS';
        break;
      }
      if (top.length > limit) {
        unresolved = 'TIE_AT_SELECTION_BOUNDARY';
        break;
      }
      if (items.length === 1 && !singleReady(top[0])) {
        unresolved = 'PERFORMANCE_IMPACT_NOT_ESTABLISHED';
        break;
      }
      tiers.push(top);
      remaining = remaining.filter(item => !top.includes(item));
      limit -= top.length;
    }
    return { tiers, comparisons, unresolved, remainingIds: remaining.map(item => item.id) };
  }

  function consolidate(detections, alignments, groupAssessments) {
    const lookup = new Map(detections.map(item => [item.id, item]));
    const pairKey = (a, b) => JSON.stringify(unique([a, b]));
    const relations = new Map();
    for (const fact of alignments) {
      if (fact.a === fact.b || !lookup.has(fact.a) || !lookup.has(fact.b)) continue;
      const key = pairKey(fact.a, fact.b);
      const prior = relations.get(key) ?? { reasons: [] };
      prior.conflict ||= fact.conflict === true;
      if (['SAME_PROBLEM', 'ALIGNED_OBJECTIVE', 'COMMON_IMPROVEMENT_DIRECTION'].includes(fact.reason)) {
        prior.reasons.push(fact.reason);
      }
      relations.set(key, prior);
    }
    const aligned = (a, b) => {
      const fact = relations.get(pairKey(a, b));
      return fact && !fact.conflict && fact.reasons.length > 0;
    };
    const pending = new Set(lookup.keys());
    const groups = [], unresolved = [];
    for (const seed of lookup.keys()) {
      if (!pending.delete(seed)) continue;
      const component = [seed];
      for (const id of component) {
        for (const other of pending) {
          if (aligned(id, other)) {
            component.push(other);
            pending.delete(other);
          }
        }
      }
      const ids = component.sort(order);
      if (ids.some((a, index) => ids.slice(index + 1).some(b => !aligned(a, b)))) {
        unresolved.push({ ids, reason: 'UNRESOLVED_GROUP_ALIGNMENT' });
        groups.push(...ids.map(id => [id]));
      } else groups.push(ids);
    }
    return { unresolved, candidates: groups.map(ids => {
      const members = ids.map(id => lookup.get(id)), first = members[0];
      if (members.length === 1) return { ...first, memberIds: ids };
      const reasons = unique(ids.flatMap((a, index) => ids.slice(index + 1)
        .flatMap(b => relations.get(pairKey(a, b)).reasons)));
      const identical = reasons.length === 1 && reasons[0] === 'SAME_PROBLEM'
        && members.every(member => JSON.stringify(member.shotIds) === JSON.stringify(first.shotIds)
          && JSON.stringify(member.materiality) === JSON.stringify(first.materiality));
      const matching = groupAssessments.filter(group => JSON.stringify(unique(group.memberIds ?? [])) === JSON.stringify(ids));
      const group = matching.length === 1 ? matching[0] : null;
      const materiality = established(group?.materiality)
        ? { ...group.materiality, status: 'ESTABLISHED_GROUP_ASSESSMENT', excess: null }
        : identical ? first.materiality : { level: null, excess: null, status: 'UNRESOLVED_MERGED_MATERIALITY' };
      const status = eligible(materiality.level) ? 'ELIGIBLE' : materiality.level === 'L1' ? 'MONITORING'
        : materiality.level === 'L0' ? 'NO_MATERIAL_PROBLEM' : 'UNRESOLVED_MATERIALITY';
      return { id: 'group:' + JSON.stringify(ids), memberIds: ids, members, reasons, materiality, status,
        shotIds: unique(members.flatMap(member => member.shotIds)),
        type: members.every(member => member.type === first.type) ? first.type : null,
        impactEstablished: group?.impactEstablished === true || identical && members.some(member => member.impactEstablished) };
    }).sort(byId) };
  }

  function focus(priority, inferred, context, facts) {
    const evidence = inferred.filter(outcome => priority.memberIds.includes(outcome.id)).flatMap(outcome =>
      outcome.candidates.map(candidate => ({ ...candidate, problemId: outcome.id })));
    const factors = unique([...evidence.map(item => item.factor), ...context.map(item => item.factor)]);
    const evaluated = factors.filter(factor => impacts.has(factor) || geometry.has(factor)).map(id => {
      const records = evidence.filter(item => item.factor === id);
      const declared = context.filter(item => item.factor === id);
      const veto = declared.some(item => item.alignment === 'conflicting' || item.relevant === false);
      const positive = declared.some(item => item.relevant === true && item.alignment === 'aligned' && item.potentialImpact === 'supported');
      const supported = records.some(item => ['ISOLATED_PRIMARY_FACTOR', 'COMPARISON_SUPPORTED_ASSOCIATION'].includes(item.level));
      const isolated = records.some(item => item.level === 'ISOLATED_PRIMARY_FACTOR') && priority.memberIds.length === 1;
      const possible = records.length > 0 || declared.some(item => item.physicallyPossible === true && item.relevant === true);
      return { id, evidence: records, context: declared, veto, selectable: positive && (supported || possible) && !veto,
        label: isolated ? 'PRIMARY_FACTOR' : supported ? 'CONTRIBUTING_FACTOR' : 'POSSIBLE_FACTOR', possible };
    });
    const ranking = select(evaluated.filter(item => impacts.has(item.id) && item.selectable), 2,
      (a, b) => ({ order: factFor(facts, a.id, b.id, 'preference'), criterion: 'SUPPORTED_FACTOR_PREFERENCE' }));
    const impactFactors = ranking.tiers.flat();
    return { impactFactors, ranking, geometryFactors: evaluated.filter(item => geometry.has(item.id) && !item.veto && item.possible),
      possibleFactors: evaluated.filter(item => impacts.has(item.id) && !item.veto && item.possible
        && (!impactFactors.includes(item) || item.label === 'POSSIBLE_FACTOR'))
        .map(item => ({ ...item, label: 'POSSIBLE_FACTOR' })),
      evaluated };
  }

  function decide({ problems = [], intention, comparisons = [], alignments = [], groupAssessments = [],
    factorContexts = [], factorComparisons = [], physics } = {}) {
    const allIds = problems.map(problem => problem.id);
    if (allIds.some(id => typeof id !== 'string' || !id || id.startsWith('group:')) || unique(allIds).length !== allIds.length) {
      return { status: 'INVALID_PROBLEM_IDS', priorities: [] };
    }
    const detections = problems.map(problem => detect(problem, intention)).sort(byId);
    const combined = consolidate(detections.filter(item => item.status === 'ELIGIBLE'), alignments, groupAssessments);
    const candidates = combined.candidates.filter(item => item.status === 'ELIGIBLE');
    // An aligned but unassessed objective can change who belongs in the top two.
    const unresolvedConsolidation = combined.unresolved.length || combined.candidates.some(item => item.status === 'UNRESOLVED_MATERIALITY');
    const ranking = unresolvedConsolidation
      ? { tiers: [], comparisons: [], unresolved: 'UNRESOLVED_CONSOLIDATION', remainingIds: candidates.map(item => item.id) }
      : select(candidates, 2, (a, b) => compare(a, b, comparisons), item => item.impactEstablished);
    let evidence = null;
    if (physics) {
      const { shots = [], problems: physicsProblems = [], comparisons: pairs = [], geometryConstraints = [], scenarios = [] } = physics;
      const affected = new Map(detections.filter(item => item.status === 'ELIGIBLE').map(item => [item.id, item.shotIds]));
      const reverse = window.PhysicsReverseInference.analyze({
        shots, problems: physicsProblems.filter(problem => {
          const ids = affected.get(problem.id);
          return ids && problem.shotIds?.length && problem.shotIds.every(id => ids.includes(id));
        }), comparisons: pairs, geometryConstraints,
      });
      evidence = { reverse, counterfactual: scenarios.length
        ? window.PhysicsCounterfactual.solve({ shots, scenarios, geometryConstraints }) : null };
    }
    let rank = 1;
    const priorities = ranking.tiers.flatMap(tier => {
      const selected = tier.map(priority => ({ ...priority, rank: tier.length === 1 ? rank : null,
        focus: focus(priority, evidence?.reverse.outcomes ?? [],
          factorContexts.filter(item => item.priorityId === priority.id),
          factorComparisons.filter(item => item.priorityId === priority.id)) }));
      rank += tier.length;
      return selected;
    });
    return { status: ranking.unresolved || detections.some(item => item.status === 'UNRESOLVED_MATERIALITY') ? 'UNRESOLVED' : 'RESOLVED',
      detections, officialAssessments: detections.map(({ id, assessment }) => ({ id, assessment })),
      ...combined, ranking, priorities, evidence };
  }

  window.PriorityDecision = Object.freeze({ evaluateMateriality, decide });
})();
