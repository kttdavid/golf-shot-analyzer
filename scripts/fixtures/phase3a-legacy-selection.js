/* Historical V1 priority policy. Loaded only by regression tests. */
(() => {
  const ids = rows => rows.map(row => row.id);
  const compareText = (a,b) => a === b ? 0 : a < b ? -1 : 1;
  const DIRECTION = new Set(['landing', 'start', 'curve', 'shape', 'repeatability']);
  const OUTCOME_ORDER = ['carry', 'landing', 'shape', 'repeatability', 'height', 'start', 'curve'];
  const precedence = (a, b) => OUTCOME_ORDER.indexOf(a) - OUTCOME_ORDER.indexOf(b);
  const bands = { SEVERE: 2, MEANINGFUL: 1 };
  const compareCandidate = (a, b) => bands[b.band] - bands[a.band]
    || Number(b.explicitGoal) - Number(a.explicitGoal)
    || b.count * a.eligible - a.count * b.eligible
    || precedence(a.dimension, b.dimension) || compareText(a.club, b.club) || compareText(a.id, b.id);

  function choosePriorities(observations) {
    const candidates = observations.filter(item => item.eligibleForPriority).sort(compareCandidate);
    const grouped = [];
    for (const candidate of candidates) {
      const target = grouped.find(group => group.club === candidate.club && related(group, candidate));
      if (!target) {
        grouped.push({ ...candidate, supporting: [] });
        continue;
      }
      // A demonstrated landing failure is the shared outcome when directional symptoms overlap.
      if (candidate.dimension === 'landing' && target.dimension !== 'landing'
        || candidate.dimension === 'shape' && ['start', 'curve'].includes(target.dimension)) {
        grouped.splice(grouped.indexOf(target), 1, {
          ...candidate, band: target.band, explicitGoal: candidate.explicitGoal || target.explicitGoal,
          supporting: [target.id, ...target.supporting],
        });
      } else {
        target.supporting.push(candidate.id);
        target.explicitGoal ||= candidate.explicitGoal;
      }
    }
    grouped.sort(compareCandidate);
    const selected = grouped.slice(0, 2);
    if (selected.length === 2 && !selected.some(item => item.explicitGoal)) {
      const protectedGoal = grouped.find(item => item.explicitGoal);
      if (protectedGoal) selected[1] = protectedGoal;
    }
    return selected;
  }

  function related(a, b) {
    if (a.dimension === b.dimension) return true;
    if (!DIRECTION.has(a.dimension) || !DIRECTION.has(b.dimension)) return false;
    const landing = a.dimension === 'landing' ? a : b.dimension === 'landing' ? b : null;
    if (landing) {
      const symptom = landing === a ? b : a;
      if (symptom.dimension === 'repeatability') {
        const wings = symptom.details.evidence.wings.map(ids);
        const misses = new Set(landing.shotIds);
        return landing.shotIds.every(id => wings.some(wing => wing.includes(id)))
          && wings.some(wing => wing.every(id => misses.has(id)));
      }
      return symptom.shotIds.length > 0 && symptom.shotIds.every(id => {
        const miss = landing.details.misses.find(row => row.id === id);
        const side = symptom.details.misses?.find(row => row.id === id)?.side
          ?? symptom.details.directions?.[id];
        return miss && side === miss.side;
      });
    }
    if (a.dimension === 'repeatability' || b.dimension === 'repeatability') return false;
    const shape = a.dimension === 'shape' ? a : b.dimension === 'shape' ? b : null;
    if (shape?.details.target === 'Straight') {
      const symptom = shape === a ? b : a;
      return symptom.shotIds.every(id => shape.shotIds.includes(id));
    }
    return a.shotIds.length > 0 && a.shotIds.length === b.shotIds.length
      && a.shotIds.every(id => b.shotIds.includes(id));
  }

  function phase3aDecision() {
    const assessed = window.Phase3A.assess(outcomeInputs(), outcomeSettings());
    return { ...assessed, priorities: choosePriorities(assessed.observations) };
  }
  function phase3bEvidence(decision) {
    return window.Phase3B.evaluate(decision, phase3bContexts(outcomeInputs()));
  }
  function drawPhase3A(decision, duplicates = 0) {
    drawAnalysis(window.Phase3AReport.buildReport(decision, hand, phase3bEvidence(decision)), duplicates);
  }
  globalThis.phase3aDecision = phase3aDecision;
  globalThis.phase3bEvidence = phase3bEvidence;
  globalThis.drawPhase3A = drawPhase3A;
})();
