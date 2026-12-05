/* Metadata retained by the standalone V2-B import path. */
(() => {
  const fields = {
    carry: ['carry', 'yd'], offline: ['offline', 'yd'], launch_dir: ['launchDirection', 'deg'],
    spin_axis: ['spinAxis', 'deg'], d_plane_tilt: ['dPlaneTilt', 'deg'], apex: ['apex', 'ft'],
    launch: ['launchAngle', 'deg'], spin: ['spinRate', 'rpm'], ball_speed: ['ballSpeed', 'mph'],
    club_speed: ['clubSpeed', 'mph'], smash: ['smashFactor', 'ratio'], path: ['clubPath', 'deg', 'target_line_yaw'],
    aoa: ['attackAngle', 'deg', 'impact_elevation'], face_angle: ['faceAngle', 'deg'], dyn_loft: ['dynamicLoft', 'deg'],
    dynamic_lie: ['dynamicLie', 'deg'],
    f2p: ['faceToPath', 'deg'], spin_loft: ['spinLoft', 'deg'], impact_offset: ['strikeOffset', 'mm'],
    impact_height: ['strikeHeight', 'mm'], swing_dir: ['swingDirection', 'deg'], swing_plane: ['swingPlane', 'deg'],
    swing_radius: ['swingRadius', 'in'], low_point: ['lowPointDistance', 'in'], phase: ['phase', 'deg'],
  };
  const names = new Set(Object.values(fields).map(([key]) => key));
  const normalized = value => String(value ?? '').trim().toLowerCase().replace(/[ -]+/g, '_');
  const finite = Number.isFinite;
  const numeric = value => typeof value === 'string' && value.trim() && finite(Number(value)) ? Number(value) : null;
  const lengths = new Set(['mm', 'cm', 'm', 'in', 'ft', 'yd']);
  const suspectSources = new Set(['suspect', 'misread', 'invalid', 'unverified', 'estimated', 'modeled', 'modelled']);
  const horizontal = new Set(['clubPath', 'faceAngle', 'faceToPath', 'launchDirection', 'spinAxis', 'dPlaneTilt', 'swingDirection', 'offline']);
  const categories = new Set(['drv', 'wood', 'hyb', 'long', 'mid', 'short', 'wedge']);
  const family = { drv: 'wood', wood: 'wood', long: 'iron', mid: 'iron', short: 'iron', wedge: 'wedge' };
  const verified = { phase: 'from_low_point_negative_before_positive_after_within_90_degrees',
    lowPointDistance: 'target_forward_projection_positive_after_impact', spinAxis: 'dplane_tilt', dPlaneTilt: 'dplane_tilt',
    spinLoft: 'angle_between_delivery_vectors' };
  const faceRef = value => {
    const key = normalized(value);
    if (['impact_location', 'strike_location', 'local'].includes(key)) return 'local';
    if (['face_center', 'face_centre', 'center', 'centre'].includes(key)) return 'center';
    return key || null;
  };
  const comparableFace = value => value === 'center' || value === 'local';
  const sourceKind = value => {
    const key = normalized(value);
    if (['measured', 'tracked'].includes(key)) return 'measured';
    return ['calculated_by_device', 'derived_by_app'].includes(key) ? key : 'unknown';
  };
  const localField = (name, csvField) => {
    const key = normalized(name);
    if (['phase_deg', 'arc_phase', 'arc_phase_deg'].includes(key)) return 'phase';
    if (['side_ft', 'offline_ft'].includes(key)) return 'offline';
    const length = key.match(/^(swing_radius|low_point(?:_distance)?)_([a-z]+)$/);
    if (length && lengths.has(length[2])) return length[1] === 'swing_radius' ? 'swing_radius' : 'low_point';
    return csvField(key);
  };
  const parameter = (value, csvField) => names.has(value) ? value : fields[localField(value, csvField)]?.[0] ?? value;
  const dependencies = (value, csvField) => [...new Set(String(value ?? '').split(/[;|]/).map(item => item.trim())
    .filter(Boolean).map(item => parameter(item, csvField)))].sort();
  const affirmed = value => ['true', '1', 'yes'].includes(normalized(value));

  function readHeaderValue(field, row, raw) {
    if (field === 'dynamic_lie') {
      const key = ['dynamic_lie_deg', 'dynamic_lie'].find(key => numeric(raw[key]) != null);
      return key ? { value: numeric(raw[key]), field: key } : null;
    }
    if (field === 'phase') {
      const key = ['phase', 'phase_deg', 'arc_phase', 'arc_phase_deg'].find(key => numeric(raw[key]) != null);
      return key ? { value: numeric(raw[key]), field: key } : null;
    }
    if (finite(row[field])) {
      if (field === 'offline' && !raw.offline) {
        const key = ['side_ft', 'offline_ft'].find(key => numeric(raw[key]) != null);
        if (key) return { value: row.offline, field: key, sourceUnit: 'ft', sourceValue: numeric(raw[key]) };
      }
      return { value: row[field], field };
    }
    if (!['swing_radius', 'low_point'].includes(field)) return null;
    const aliases = field === 'low_point' ? ['low_point', 'low_point_distance'] : [field];
    for (const unit of lengths) for (const alias of aliases) {
      const key = alias + '_' + unit;
      const rawValue = raw[key];
      const suffix = typeof rawValue === 'string' && rawValue.match(/^([\d.]+)\s*([AB])$/i);
      const value = numeric(rawValue) ?? (field === 'low_point' && suffix && finite(Number(suffix[1]))
        ? Number(suffix[1]) * (suffix[2].toUpperCase() === 'A' ? 1 : -1) : null);
      if (value != null) return { value, field: key, declaredUnit: unit };
    }
    return null;
  }

  function capture(row, raw, csvField) {
    const metadata = new Map();
    for (const [column, value] of Object.entries(raw)) {
      const match = column.match(/^(.*)_(independent_of_inputs|depends_on|provenance|convention|reference|quality|source|unit|frame)$/);
      if (!match || !value) continue;
      const field = localField(match[1], csvField);
      const declarations = metadata.get(field) ?? {};
      // Conflicting aliases are evidence of ambiguity, even if one is the canonical column.
      const key = match[2];
      if (declarations[key] != null && declarations[key] !== value) declarations.conflict = true;
      else declarations[key] = value;
      metadata.set(field, declarations);
    }
    const sharedFace = faceRef(raw.face_reference);
    const suspectFields = dependencies(raw.suspect_fields, csvField);
    row.v2Csv = {
      club: row.club, clubCategory: normalized(raw.club_category), clubFamily: normalized(raw.club_family),
      handedness: normalized(raw.handedness), sharedFace, centeredContact: affirmed(raw.centered_contact),
      centeredContactDependsOn: dependencies(raw.centered_contact_depends_on, csvField),
      readings: Object.fromEntries(Object.entries(fields).flatMap(([field, [key, defaultUnit]]) => {
        const input = readHeaderValue(field, row, raw);
        if (!input) return [];
        const aliases = field === 'low_point' ? ['low_point_distance', field] : [field];
        const declarations = {};
        for (const alias of [...new Set([...aliases, input.field])]) {
          for (const [name, value] of Object.entries(metadata.get(alias) ?? {})) {
            if (declarations[name] != null && declarations[name] !== value) declarations.conflict = true;
            else declarations[name] = value;
          }
        }
        const referenceDeclaresConvention = !!verified[key] && normalized(declarations.reference) === verified[key];
        const reference = ['face_angle', 'dyn_loft', 'spin_loft', 'd_plane_tilt', 'spin_axis'].includes(field)
          ? (referenceDeclaresConvention ? sharedFace : faceRef(declarations.reference) ?? sharedFace) : null;
        const convention = normalized(declarations.convention) || (referenceDeclaresConvention ? verified[key] : null);
        const declaredUnit = normalized(declarations.unit);
        const sourceUnit = input.sourceUnit ?? input.declaredUnit;
        const conflict = declarations.conflict || sourceUnit && declaredUnit && declaredUnit !== sourceUnit;
        const suspect = suspectFields.includes(key) || suspectSources.has(normalized(declarations.source));
        return [[key, {
          value: input.value, unit: input.sourceUnit ? defaultUnit : declaredUnit || input.declaredUnit || defaultUnit,
          sourceUnit: sourceUnit ?? (declaredUnit || defaultUnit),
          sourceValue: input.sourceValue ?? input.value, source: declarations.source ?? null,
          sourceFrame: normalized(declarations.frame || raw.measurement_frame) || null,
          provenance: sourceKind(declarations.provenance || declarations.source),
          independentOfInputs: affirmed(declarations.independent_of_inputs),
          dependsOn: dependencies(declarations.depends_on, csvField), convention, faceReference: reference,
          quality: conflict ? 'CONFLICTING_CSV_METADATA' : suspect ? 'SUSPECT' : normalized(declarations.quality) || null,
        }]];
      })),
    };
  }

  function merge(original, duplicate) {
    const a = original.v2Csv, b = duplicate.v2Csv;
    if (!a || !b) return;
    const readings = {};
    for (const field of new Set([...Object.keys(a.readings), ...Object.keys(b.readings)])) {
      const first = a.readings[field], second = b.readings[field];
      readings[field] = JSON.stringify(first) === JSON.stringify(second) ? first : {
        ...(first ?? second), provenance: 'unknown', independentOfInputs: false, quality: 'CONFLICTING_DUPLICATE_METADATA',
        alternatives: [first ?? null, second ?? null].flatMap(reading => reading?.alternatives ?? [reading]),
      };
    }
    original.v2Csv = { ...a, readings, sharedFace: a.sharedFace === b.sharedFace ? a.sharedFace : 'conflicting',
      clubCategory: a.clubCategory === b.clubCategory ? a.clubCategory : '',
      clubFamily: a.clubFamily === b.clubFamily ? a.clubFamily : '',
      handedness: a.handedness === b.handedness ? a.handedness : 'conflicting',
      centeredContact: a.centeredContact && b.centeredContact,
      centeredContactDependsOn: [...new Set([...a.centeredContactDependsOn, ...b.centeredContactDependsOn])].sort() };
  }

  function prepareCsv(text, { parseCsv, prepareShots, csvField }) {
    return prepareShots(parseCsv(text, (row, raw) => capture(row, raw, csvField)), merge);
  }

  function measurement(row, field, handedness) {
    const [key, unit, defaultConvention] = fields[field];
    const metadata = row.v2Csv?.readings[key];
    const fallback = row[field];
    const reference = field === 'face_angle' && comparableFace(row.faceReference) ? row.faceReference : null;
    const reading = metadata ?? (row.v2Csv ? derived(row, field, unit, reference) : null) ?? (finite(fallback) ? {
      value: fallback, unit, faceReference: reference, provenance: 'unknown',
    } : derived(row, field, unit, reference));
    if (!reading) return null;
    const convention = reading.convention ?? defaultConvention ?? null;
    const declaredConvention = verified[key] ?? defaultConvention;
    const descriptiveLoft = key === 'spinLoft' && reading.provenance === 'derived_by_app'
      && convention === 'vertical_loft_minus_attack';
    const withheldConvention = declaredConvention && convention !== declaredConvention && !descriptiveLoft;
    const suspect = row.untrusted?.includes(field) || row.evidenceUntrusted?.includes(field)
      || field === 'offline' && row.offlineSource === 'modeled'
      || field === 'club_speed' && metadata && !finite(fallback);
    const wrongHand = ['left', 'right', 'conflicting'].includes(row.v2Csv?.handedness) && row.v2Csv.handedness !== handedness;
    const wrongFrame = horizontal.has(key) && reading.sourceFrame != null && reading.sourceFrame !== 'physical';
    // Face-to-Path is not on V2-A.4's horizontal conversion list.
    const value = key === 'faceToPath' && handedness === 'left' && !metadata ? -reading.value : reading.value;
    return { ...reading, value, convention,
      frame: key === 'faceToPath' ? 'physical' : metadata && horizontal.has(key) ? 'physical' : 'app_normalized',
      quality: wrongHand ? 'CONFLICTING_HANDEDNESS' : wrongFrame ? 'UNVERIFIED_FRAME' : withheldConvention ? 'UNVERIFIED_CONVENTION'
        : reading.quality && reading.quality !== 'valid' ? reading.quality : suspect ? 'SUSPECT' : reading.quality ?? null };
  }

  function derived(row, field, unit, faceReference) {
    const derivedFields = { spin_loft: ['sl', ['dynamicLoft', 'attackAngle'], 'vertical_loft_minus_attack'],
      smash: ['smash', ['ballSpeed', 'clubSpeed']], f2p: ['f2p', ['faceAngle', 'clubPath']] };
    const rule = derivedFields[field];
    if (!rule || !finite(row[rule[0]])) return null;
    const [value, dependsOn, convention] = rule;
    return { value: row[value], unit, faceReference, convention, dependsOn, provenance: 'derived_by_app' };
  }

  function faceConvention(row, readings) {
    const a = readings.faceAngle?.faceReference, b = readings.dynamicLoft?.faceReference;
    const shared = row.v2Csv?.sharedFace;
    const references = [a, b, shared].filter(Boolean);
    if (row.faceReference === 'conflicting' || references.includes('conflicting')
      || new Set(references).size > 1) return 'conflicting';
    return comparableFace(shared) ? shared : comparableFace(a) && a === b ? a : 'unknown';
  }

  function physicsShots(clubs, handedness, contexts, clubCategoryFor) {
    const byClub = new Map(contexts.map(context => [context.club, context]));
    return clubs.flatMap(({ club, rows }) => rows.map(row => {
      const context = byClub.get(club);
      const declared = row.v2Csv?.club === club ? row.v2Csv : null;
      const category = context?.wedge ? 'wedge' : context?.clubClass ?? clubCategoryFor?.(club)
        ?? declared?.clubCategory;
      const clubCategory = categories.has(category) ? category : null;
      const clubFamily = family[clubCategory] ?? (['wood', 'iron', 'wedge'].includes(declared?.clubFamily) ? declared.clubFamily : null);
      const measurements = Object.fromEntries(Object.entries(fields).flatMap(([field, [key]]) => {
        const item = measurement(row, field, handedness);
        return item ? [[key, item]] : [];
      }));
      return { id: row.id, club, clubId: club, clubCategory, clubFamily, handedness, frame: 'app_normalized',
        faceReference: faceConvention(row, measurements), centeredContact: row.v2Csv?.centeredContact === true || undefined,
        centeredContactDependsOn: row.v2Csv?.centeredContactDependsOn, measurements };
    }));
  }

  window.PriorityCsv = Object.freeze({ prepareCsv, physicsShots });
})();
