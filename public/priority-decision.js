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
  const frequency = (count, total) => count === 0 ? 0 : count === 1 ? 1
    : count * 10 <= 3 * total ? 2 : count * 10 <= 7 * total ? 3 : 4;
  const level = value => ['L0', 'L1', 'L2', 'L3'].includes(value);
  const eligible = value => ['L2', 'L3'].includes(value);
  const sign = value => [-1, 0, 1].includes(value);
  const established = value => level(value?.level) && typeof value.source === 'string' && value.source.length > 0;

  function evaluateMateriality(entries, { minimum = 1 } = {}) {
    const ratios = (entries ?? []).map(entry => {
      const { shotId, deviation, allowedDeviation } = entry ?? {};
      const ratio = Object.hasOwn(entry ?? {}, 'ratio') ? (deviation == null && allowedDeviation == null ? entry.ratio : null)
        : Number.isFinite(deviation) && Number.isFinite(allowedDeviation) && allowedDeviation > 0
          ? deviation / allowedDeviation : null;
      return { shotId, ratio: Number.isFinite(ratio) && ratio >= 0 ? ratio : null };
    }).sort((a, b) => order(a.shotId, b.shotId));
    const invalid = ratios.some(row => typeof row.shotId !== 'string' || !row.shotId || row.ratio == null)
      || unique(ratios.map(row => row.shotId)).length !== ratios.length;
    if (invalid || ratios.length < minimum || ratios.length === 0) return {
      status: invalid ? 'INVALID_RATIO_INPUT' : 'INSUFFICIENT_COVERAGE', level: null, excess: null,
      evaluable: ratios.filter(row => row.ratio != null).length, minimum, ratios,
    };
    const counts = [1, 1.5, 2].map(edge => ratios.filter(row => row.ratio > edge).length);
    const bands = counts.map(count => frequency(count, ratios.length));
    const levels = bands.map((band, column) => matrix[band][column]);
    const excess = ratios.map(row => Math.max(0, row.ratio - 1)).sort(order)
      .reduce((sum, value) => sum + value / ratios.length, 0);
    return { status: 'EVALUATED', level: 'L' + Math.max(...levels), counts, bands: bands.map(band => frequencies[band]),
      levels: levels.map(value => 'L' + value), excess, evaluable: ratios.length, minimum, ratios };
  }

  function detect(problem, intention) {
    const { id, club, domain, assessment, ratios, assessmentMateriality, minimum, impactProxy, intentionRelevant,
      formalTypes, observation, benefits, findings, deviations } = problem;
    const shotIds = unique(problem.shotIds ?? []);
    const normalShot = intention?.mode === 'normal';
    const mismatch = domain === 'shotIntentionMismatch';
    const heightOnly = domain === 'trajectoryHeight' || problem.basis === 'heightOnly';
    let status;
    if (!domains.has(domain)) status = 'NON_PERFORMANCE_METRIC';
    else if (mismatch && (normalShot || intention?.mode !== 'explicit')) status = 'NO_EXPLICIT_INTENTION';
    else if (normalShot && heightOnly && problem.efficiencyEstablished !== true) status = 'EFFICIENCY_NOT_ESTABLISHED';
    else if (problem.established !== true) status = 'PERFORMANCE_PROBLEM_NOT_ESTABLISHED';

    const materiality = ratios != null ? evaluateMateriality(ratios, { minimum })
      : established(assessmentMateriality) ? { ...assessmentMateriality, status: 'EXISTING_ASSESSMENT', excess: null }
        : { status: 'UNRESOLVED_REFERENCE', level: null, excess: null };
    status ??= eligible(materiality.level) ? 'ELIGIBLE' : materiality.level === 'L1' ? 'MONITORING'
      : materiality.level === 'L0' ? 'NO_MATERIAL_PROBLEM' : 'UNRESOLVED_MATERIALITY';
    return { id, club, domain, type: problem.type, formalTypes, assessment, shotIds, description: problem.description,
      materiality, status, impactProxy, intentionRelevant, observation, benefits: unique(benefits ?? []), findings, deviations,
      impactEstablished: problem.impactEstablished === true };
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
    return !values.length ? undefined : new Set(values).size === 1 ? values[0] : null;
  }

  function compare(a, b, facts) {
    const comparable = a.impactProxy && a.impactProxy.scope === b.impactProxy?.scope;
    const suppliedImpact = factFor(facts, a.id, b.id, 'impact');
    const impact = suppliedImpact === undefined && comparable ? order(a.impactProxy.value, b.impactProxy.value) : suppliedImpact ?? null;
    if (impact !== 0) return { order: impact, criterion: 'PERFORMANCE_IMPACT',
      source: suppliedImpact === undefined && comparable ? 'YARD_EXCESS_PROXY' : 'CONTEXT_FACT' };
    const materiality = order(a.materiality.level, b.materiality.level);
    if (materiality) return { order: materiality, criterion: 'MATERIALITY' };
    const suppliedIntention = factFor(facts, a.id, b.id, 'intention');
    const intention = suppliedIntention === undefined && typeof a.intentionRelevant === 'boolean'
      && typeof b.intentionRelevant === 'boolean' ? order(a.intentionRelevant, b.intentionRelevant) : suppliedIntention ?? null;
    if (intention !== 0) return { order: intention, criterion: 'PLAYER_INTENTION' };
    const excessComparable = facts.filter(fact => fact.a === a.id && fact.b === b.id || fact.a === b.id && fact.b === a.id)
      .some(fact => fact.excessComparable === true);
    const severity = (excessComparable || comparable) && Number.isFinite(a.materiality.excess) && Number.isFinite(b.materiality.excess)
      ? order(a.materiality.excess, b.materiality.excess)
      : factFor(facts, a.id, b.id, 'severityFrequency');
    if (severity !== 0) return { order: severity ?? null, criterion: 'SEVERITY_FREQUENCY' };
    const types = ['PATTERN_PROBLEM', 'CONSISTENCY_PROBLEM'];
    const type = types.includes(a.type) && types.includes(b.type) ? order(types.indexOf(a.type), types.indexOf(b.type))
      : a.type === b.type ? 0 : null;
    if (type !== 0) return { order: type, criterion: 'PROBLEM_TYPE' };
    const aBenefits = a.benefits ?? [], bBenefits = b.benefits ?? [];
    const superset = (left, right) => right.length > 0 && left.length > right.length && right.every(id => left.includes(id));
    if (superset(aBenefits, bBenefits)) return { order: 1, criterion: 'BROADER_SUPPORTED_BENEFIT' };
    if (superset(bBenefits, aBenefits)) return { order: -1, criterion: 'BROADER_SUPPORTED_BENEFIT' };
    return { order: 0, criterion: 'APPROVED_CRITERIA_TIED' };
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
    let unresolved = null, tiedCandidates = [];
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
        tiedCandidates = top;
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
    return { tiers, comparisons, unresolved, tiedCandidates, remainingSelectionSlots: limit, remainingIds: remaining.map(item => item.id) };
  }

  function consolidate(detections, alignments) {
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
      const highest = members.map(member => member.materiality.level).filter(level).sort(order).at(-1);
      const materiality = identical ? first.materiality : { level: highest ?? null, excess: null,
        status: highest ? 'HIGHEST_CONSTITUENT_LEVEL' : 'UNRESOLVED_REFERENCE' };
      const proxies = members.filter(member => member.impactProxy);
      const proxy = proxies[0]?.impactProxy;
      const impactProxy = proxies.every(member => member.impactProxy.scope === proxy.scope && member.impactProxy.value === proxy.value)
        ? proxy : null;
      const status = eligible(materiality.level) ? 'ELIGIBLE' : materiality.level === 'L1' ? 'MONITORING'
        : materiality.level === 'L0' ? 'NO_MATERIAL_PROBLEM' : 'UNRESOLVED_MATERIALITY';
      return { id: 'group:' + JSON.stringify(ids), club: members.every(member => member.club === first.club) ? first.club : null,
        memberIds: ids, members, reasons, materiality, status,
        shotIds: unique(members.flatMap(member => member.shotIds)),
        formalTypes: unique(members.flatMap(member => member.formalTypes ?? (member.type ? [member.type] : []))),
        type: members.some(member => member.type === 'CONSISTENCY_PROBLEM') ? 'CONSISTENCY_PROBLEM'
          : members.some(member => member.type === 'PATTERN_PROBLEM') ? 'PATTERN_PROBLEM' : null,
        intentionRelevant: members.some(member => member.intentionRelevant === true) ? true
          : members.every(member => member.intentionRelevant === false) ? false : undefined,
        benefits: unique(members.flatMap(member => member.benefits ?? [])), impactProxy,
        impactEstablished: members.some(member => member.impactEstablished) };
    }).sort(byId) };
  }

  function physicsSupport(records) {
    const distinct = rows => [...new Map(rows.map(row => [JSON.stringify(row), row])).values()];
    const mechanisms = records.flatMap(record => record.mechanisms.map(mechanism => ({ ...mechanism, problemId: record.problemId })));
    const observations = distinct(mechanisms.flatMap(mechanism => mechanism.relevance.observations.map(row => ({
      ...row, mechanism: mechanism.id, problemId: mechanism.problemId,
    }))));
    const conditional = distinct(mechanisms.flatMap(mechanism => mechanism.relevance.constraints.filter(constraint =>
      ['FEASIBLE', 'CONDITIONAL_INTERVAL', 'CONDITIONAL_REFERENCE_SCENARIOS'].includes(constraint.status)
      || ['OK', 'MULTIPLE_SOLUTIONS'].includes(constraint.status) && constraint.alternatives?.length)));
    const comparisons = distinct(records.flatMap(record => record.comparisons));
    const outcomePairs = comparisons.filter(pair => pair.scope === 'OBSERVED_OUTCOME');
    const direct = outcomePairs.filter(pair => pair.status === 'SUPPORTED');
    const directions = unique(direct.map(pair => -Math.sign(pair.factorDelta)).filter(Boolean));
    const opposed = outcomePairs.some(pair => pair.status === 'COUNTEREXAMPLE') || directions.length > 1;
    return { observations, conditional, comparisons, checks: distinct(mechanisms.flatMap(mechanism => mechanism.checks)),
      dataSupported: observations.some(row => row.status === 'DATA_SUPPORTED_RELEVANCE'),
      contextual: observations.some(row => ['LOCAL_LAUNCH_RESPONSE_RELEVANCE', 'RELEVANT_CHANNEL_FACTOR_UNMEASURED',
        'FACTOR_CHANGE_DIRECTION_UNRESOLVED'].includes(row.status)),
      aligned: directions.length === 1 && !opposed, opposed };
  }

  function focus(priority, inferred, context, facts) {
    const evidence = inferred.filter(outcome => priority.memberIds.includes(outcome.id)).flatMap(outcome =>
      outcome.candidates.map(candidate => ({ ...candidate, problemId: outcome.id })));
    const factors = unique([...evidence.map(item => item.factor), ...context.map(item => item.factor)]);
    const evaluated = factors.filter(factor => impacts.has(factor) || geometry.has(factor)).map(id => {
      const records = evidence.filter(item => item.factor === id);
      const physics = physicsSupport(records);
      const declared = context.filter(item => item.factor === id);
      const directions = declared.flatMap(item => item.directions ?? []);
      const opposed = directions.some(value => directions.some(other => value.field === other.field && value.sign * other.sign < 0));
      const veto = opposed || declared.some(item => item.alignment === 'conflicting' || item.relevant === false);
      const positive = physics.aligned || declared.some(item => item.relevant === true && item.alignment === 'aligned' && item.potentialImpact === 'supported');
      const supported = records.some(item => ['ISOLATED_PRIMARY_FACTOR', 'COMPARISON_SUPPORTED_ASSOCIATION'].includes(item.level))
        || declared.some(item => item.associationSupported === true);
      const isolated = (records.some(item => item.level === 'ISOLATED_PRIMARY_FACTOR')
        || declared.some(item => item.isolated === true)) && priority.memberIds.length === 1 && !physics.opposed;
      const possible = records.length > 0 || declared.some(item => item.physicallyPossible === true && item.relevant === true);
      return { id, evidence: records, physics, context: declared, veto,
        selectable: positive && (supported || possible) && !veto && !physics.opposed, supported, isolated, possible };
    });
    const associated = evaluated.filter(item => impacts.has(item.id) && item.supported && !item.veto);
    const primaryId = associated.length === 1 && associated[0].isolated ? associated[0].id : null;
    for (const item of evaluated) {
      item.label = item.id === primaryId ? 'PRIMARY_FACTOR' : item.supported ? 'CONTRIBUTING_FACTOR' : 'POSSIBLE_FACTOR';
    }
    const selectable = evaluated.filter(item => impacts.has(item.id) && item.selectable);
    const ranking = select(selectable, 2, (a, b) => ({ order: factFor(facts, a.id, b.id, 'preference') ?? null,
      criterion: 'SUPPORTED_FACTOR_PREFERENCE' }));
    if (ranking.unresolved === 'UNRESOLVED_COMPARISON' && ranking.remainingIds.length <= ranking.remainingSelectionSlots
      && ranking.comparisons.filter(pair => ranking.remainingIds.includes(pair.a) && ranking.remainingIds.includes(pair.b))
        .every(pair => !pair.order)) {
      const tier = selectable.filter(item => ranking.remainingIds.includes(item.id));
      ranking.tiers.push(tier);
      ranking.remainingSelectionSlots -= tier.length;
      ranking.remainingIds = [];
      ranking.unresolved = null;
    }
    let rank = 1;
    const impactFactors = ranking.tiers.flatMap(tier => {
      const result = tier.map(item => ({ ...item, rank: tier.length === 1 ? rank : null }));
      rank += tier.length;
      return result;
    });
    const possibleFactors = evaluated.filter(item => impacts.has(item.id) && !item.veto && item.possible && !item.supported);
    const launchIds = unique(evidence.filter(item => item.layer === 'ball_launch').map(item => item.factor));
    return { impactFactors, ranking, primaryFactor: associated.find(item => item.id === primaryId) ?? null,
      contributingFactors: associated.filter(item => item.id !== primaryId),
      unrankedFactors: selectable.filter(item => !impactFactors.some(factor => factor.id === item.id && factor.rank != null)),
      geometryFactors: evaluated.filter(item => geometry.has(item.id) && !item.veto && item.possible),
      possibleFactors, evidenceLedPossibleFactors: possibleFactors.filter(item =>
        item.physics.dataSupported || item.physics.contextual || item.physics.conditional.length),
      launchEvidence: launchIds.map(id => ({ id, ...physicsSupport(evidence.filter(item => item.factor === id)) })),
      evaluated };
  }

  function decide({ problems = [], intention, comparisons = [], alignments = [],
    factorContexts = [], factorComparisons = [], physics, assessmentCoverage = [] } = {}) {
    const allIds = problems.map(problem => problem.id);
    if (allIds.some(id => typeof id !== 'string' || !id || id.startsWith('group:')) || unique(allIds).length !== allIds.length) {
      return { status: 'INVALID_PROBLEM_IDS', priorities: [] };
    }
    const detections = problems.map(problem => detect(problem, intention)).sort(byId);
    const combined = consolidate(detections.filter(item => ['ELIGIBLE', 'MONITORING', 'UNRESOLVED_MATERIALITY'].includes(item.status)), alignments);
    const candidates = combined.candidates.filter(item => item.status === 'ELIGIBLE');
    const ranking = combined.unresolved.length
      ? { tiers: [], comparisons: [], unresolved: 'UNRESOLVED_CONSOLIDATION', remainingIds: candidates.map(item => item.id),
        tiedCandidates: [], remainingSelectionSlots: 2 }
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
    const withFocus = (priority, rank) => ({ ...priority, rank,
      focus: focus(priority, evidence?.reverse.outcomes ?? [],
        factorContexts.filter(item => item.priorityId === priority.id || priority.memberIds.includes(item.priorityId)),
        factorComparisons.filter(item => item.priorityId === priority.id)) });
    let rank = 1;
    const priorities = ranking.tiers.flatMap(tier => {
      const selected = tier.map(priority => withFocus(priority, tier.length === 1 ? rank : null));
      rank += tier.length;
      return selected;
    });
    const tieOptions = ranking.tiedCandidates.map(priority => withFocus(priority, null));
    const monitoring = detections.filter(item => item.status === 'MONITORING');
    const unresolvedAssessments = [...detections.filter(item => item.status === 'UNRESOLVED_MATERIALITY'),
      ...assessmentCoverage.filter(item => item.status === 'INSUFFICIENT_DATA')];
    const status = ranking.unresolved || unresolvedAssessments.some(item => item.materiality?.status !== 'INSUFFICIENT_COVERAGE'
      && item.status !== 'INSUFFICIENT_DATA') ? 'UNRESOLVED'
      : unresolvedAssessments.length ? 'INSUFFICIENT_EVIDENCE' : priorities.length ? 'RESOLVED'
        : monitoring.length ? 'MONITORING' : assessmentCoverage.some(item => item.status === 'ASSESSED') ? 'SATISFACTORY' : 'NOT_ASSESSED';
    return { status, monitoring, unresolvedAssessments, assessmentCoverage,
      tiedCandidates: ranking.tiedCandidates, tieOptions, remainingSelectionSlots: ranking.remainingSelectionSlots,
      detections, officialAssessments: detections.map(({ id, assessment }) => ({ id, assessment })),
      ...combined, ranking, priorities, evidence };
  }

  window.PriorityDecision = Object.freeze({ evaluateMateriality, decide });
})();
