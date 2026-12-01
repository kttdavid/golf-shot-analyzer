// Provisional synthetic measurements, not TrackMan recordings or a ball-flight simulation.
const rad = degrees => degrees * Math.PI / 180;
const deg = radians => radians * 180 / Math.PI;
const rounded = value => Number(value.toFixed(4));

export function driverContact(slower = false) {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    shot: i + 1, club: "Driver", carry: [248, 249, 250, 251, 252, 249, 251, 250, 217, 223][i],
    offline: [0, 1, -1, 1, -1, 0, 1, -1, -5, -6][i],
    club_speed_mph: 108, ball_speed_mph: [159.6, 159.8, 160, 160.1, 160.2, 159.9, 160.3, 160, 147, 149][i],
    height_ft: [100, 101, 102, 103, 101, 102, 100, 101, 83, 86][i], launch_angle_deg: i < 8 ? 12.2 : 12.1,
    launch_direction_deg: .25, spin_axis_deg: i < 8 ? -.7 : -6.5,
    face_angle_deg: .2, face_angle_reference: "impact_location", club_path_deg: .6, attack_angle_deg: 2,
    dynamic_loft_deg: 14.2, impact_offset_mm: i < 8 ? 0 : i === 8 ? 20 : 18, impact_height_mm: 4,
  }));
  if (slower) [rows[8].club_speed_mph, rows[9].club_speed_mph] = [102.5, 103.5];

  // A synthetic 305 mm cylindrical bulge. Equal heights hold roll constant.
  // Reduce the center orientation as the strike moves toe-side to hold local Face Angle at +0.2°.
  const provenance = rows.map(row => ({
    shot: row.shot, modelRadiusMm: 305, centreFaceDeg: row.face_angle_deg - deg(Math.asin(row.impact_offset_mm / 305)),
  }));
  return { rows, provenance };
}

export function arcGeometry(attack, path, vsp = 60, radius = 51.2) {
  // An ideal inclined circular arc. Low Point is the signed horizontal displacement
  // along the target axis in this fixture, not a reverse-engineered monitor estimator.
  const plane = rad(vsp), aoa = rad(attack);
  const phase = Math.asin(Math.sin(aoa) / Math.sin(plane));
  const horizontalOffset = -Math.atan2(Math.cos(plane) * Math.sin(phase), Math.cos(phase));
  const heading = rad(path) - horizontalOffset;
  const low = -radius * (Math.sin(phase) * Math.cos(heading)
    + (1 - Math.cos(phase)) * Math.cos(plane) * Math.sin(heading));
  return { attack_angle_deg: attack, club_path_deg: path, swing_direction_deg: rounded(deg(heading)),
    low_point_distance_in: rounded(low), swing_plane_deg: vsp, swing_radius_in: radius };
}

export function ironLow(mode) {
  const rows = Array.from({ length: 10 }, (_, i) => ({
    shot: i + 1, club: "7 Iron", carry: [159, 160, 161, 158, 162, 160, 161, 159, 160, 161][i],
    height_ft: [89, 90, 88, 89, 91, 90, 89, 88, 89, 90][i], launch_angle_deg: 18.7,
    launch_direction_deg: .2, spin_axis_deg: .2, offline: [0, 1, -1, 2, -2, 1, 0, -1, 1, 0][i],
    club_speed_mph: 80, ball_speed_mph: 113 + i / 100, dynamic_loft_deg: 24.8, face_angle_deg: .2,
    impact_offset_mm: 1, impact_height_mm: 0,
    ...arcGeometry(-3.4, .1),
  }));
  const lowShot = (index, attack, loft, launch, apex, carry) => Object.assign(rows[index], {
    ...arcGeometry(attack, .1), dynamic_loft_deg: loft, launch_angle_deg: launch, height_ft: apex, carry,
  });
  if (mode === "E3") {
    lowShot(8, -6.2, 17, 12.8, 61, 141);
    lowShot(9, -7, 15.5, 11.6, 57, 137);
  } else {
    lowShot(9, -7.4, 14.5, 10.6, 53, 133);
    if (mode === "E5") {
      rows[9].swing_radius_in = 4;
      rows[9].swing_radius_source = "misread";
    }
  }
  return rows;
}
