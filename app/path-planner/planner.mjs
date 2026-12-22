export const FIELD_SIZE = 144;
export const FIELD_HALF = FIELD_SIZE / 2;
export const WAYPOINT_LIMIT = 66;
export const DEFAULT_LENGTH = 17.25;
export const DEFAULT_WIDTH = 13.25;
export const DEFAULT_SPACING = 12;
export const TRACK_WIDTH = 10.744;
export const DEFAULT_START = { id: 0, x: 0, y: 0, heading: 0, kind: "curve" };
export const MOVEMENT_TYPES = {
  moveToPoint: { label: "Move to point", point: true, drive: true },
  moveToPose: { label: "Move to pose", point: true, heading: true, drive: true, pose: true },
  turnToHeading: { label: "Turn to heading", heading: true },
  turnToPoint: { label: "Turn to point", point: true },
  swingToHeading: { label: "Swing to heading", heading: true, swing: true },
  swingToPoint: { label: "Swing to point", point: true, swing: true },
};

export function movementDefaults(kind) {
  return {
    timeout: MOVEMENT_TYPES[kind].drive ? 4000 : 2000,
    reverse: false, direction: "AUTO", side: "LEFT", async: false, swingController: "lemlib",
    maxSpeed: 127, minSpeed: 0, exitRange: 0,
    lead: 0.6, horizontalDrift: 0, decelRange: 0, decelSpeed: 40, decelSteps: 1,
  };
}

export const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
export const round = (value, places = 2) => Number(value.toFixed(places));
export const distance = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);
export const normalize = (angle) => ((angle % 360) + 360) % 360;

export function bearing(a, b, reverse = false) {
  return normalize(Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + (reverse ? 180 : 0));
}

function turnDelta(target, start, direction) {
  const clockwise = normalize(target - start);
  if (direction === "CW_CLOCKWISE") return clockwise;
  if (direction === "CCW_COUNTERCLOCKWISE") return -normalize(start - target);
  return normalize(clockwise + 180) - 180;
}

export function swingSide(motion, origin) {
  if (motion.kind === "swingToPoint" && distance(origin, motion) < 0.5) return motion.side;
  const target = motion.kind === "swingToHeading" ? motion.heading : bearing(origin, motion, motion.reverse);
  const delta = turnDelta(target, origin.heading, motion.direction);
  if (Math.abs(delta) <= 0.5) return motion.side;
  return (delta > 0) !== motion.reverse ? "RIGHT" : "LEFT";
}

function swingArc(origin, motion) {
  const offset = (motion.side === "RIGHT" ? 1 : -1) * TRACK_WIDTH / 2;
  const radians = (heading) => heading * Math.PI / 180;
  const pivot = {
    x: origin.x + offset * Math.cos(radians(origin.heading)),
    y: origin.y - offset * Math.sin(radians(origin.heading)),
  };
  let heading = motion.heading;
  if (motion.kind === "swingToPoint") {
    if (distance(origin, motion) < 0.5) return { pivot, samples: [] };
    const radius = distance(pivot, motion);
    // The robot faces along the tangent from its final position to the target.
    heading = radius > Math.abs(offset)
      ? normalize(bearing(pivot, motion, motion.reverse) + Math.asin(offset / radius) * 180 / Math.PI * (motion.reverse ? -1 : 1))
      : bearing(origin, motion, motion.reverse);
  }
  const nearest = turnDelta(heading, origin.heading, "AUTO");
  const nearTarget = motion.swingController === "qcu" ? 20 : 10;
  const delta = Math.abs(nearest) < nearTarget ? nearest : turnDelta(heading, origin.heading, motion.direction);
  const steps = Math.ceil(Math.abs(delta) / 6);
  const samples = Array.from({ length: steps }, (_, index) => {
    const angle = normalize(origin.heading + delta * (index + 1) / steps);
    return {
      x: pivot.x - offset * Math.cos(radians(angle)),
      y: pivot.y + offset * Math.sin(radians(angle)),
      heading: angle, reverse: delta * offset < 0,
    };
  });
  return { pivot, samples };
}

function catmullRom(points) {
  const extended = [points[0], ...points, points.at(-1)];
  const dense = [];
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b, c, d] = extended.slice(i, i + 4);
    for (let sample = 0; sample < 24; sample++) {
      const t = sample / 24;
      const coordinate = (axis) => {
        const [p0, p1, p2, p3] = [a[axis], b[axis], c[axis], d[axis]];
        return 0.5 * (2 * p1 + (-p0 + p2) * t
          + (2 * p0 - 5 * p1 + 4 * p2 - p3) * t ** 2
          + (-p0 + 3 * p1 - 3 * p2 + p3) * t ** 3);
      };
      dense.push({
        x: coordinate("x"), y: coordinate("y"),
        waypointId: points[i + (sample === 0 ? 0 : 1)].id,
      });
    }
  }
  return [...dense, { ...points.at(-1), waypointId: points.at(-1).id }];
}

function resample(points, spacing) {
  const samples = [points[0]];
  let carry = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1];
    const b = points[i];
    const length = distance(a, b);
    if (length < 1e-9) continue;
    for (let offset = spacing - carry; offset <= length; offset += spacing) {
      const t = offset / length;
      samples.push({
        x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, waypointId: b.waypointId,
      });
    }
    carry = (carry + length) % spacing;
  }
  const end = points.at(-1);
  if (samples.length === 1 || distance(samples.at(-1), end) > 0.25) samples.push(end);
  else samples[samples.length - 1] = end;
  return samples;
}

// Port of path_points in the Driver Menu planner. The map and export share these samples.
export function sampleRoute(waypoints, spacing, smooth) {
  if (!waypoints.length) return [];
  const route = [{ ...waypoints[0], stop: true, straight: true }];
  for (let i = 0; i < waypoints.length - 1;) {
    let end = i + 1;
    const incoming = waypoints[end];
    if (smooth && incoming.kind === "curve") {
      while (waypoints[end + 1]?.kind === "curve" && waypoints[end + 1].reverse === incoming.reverse) end++;
    }
    if (end > i + 1) {
      const samples = resample(catmullRom(waypoints.slice(i, end + 1)), spacing);
      for (let j = 1; j < samples.length; j++) {
        const finish = j === samples.length - 1;
        const key = finish ? waypoints[end].id : [waypoints[i].id, waypoints[end].id, j].join(":");
        route.push({ ...samples[j], key, reverse: incoming.reverse, stop: finish, straight: false });
      }
    } else {
      route.push({ ...waypoints[end], key: waypoints[end].id, waypointId: waypoints[end].id, stop: true, straight: true });
    }
    i = end;
  }
  // Consecutive points can overlap after dragging or editing coordinates.
  return route.reduce((distinct, point) => {
    const previous = distinct.at(-1);
    if (!previous || distance(previous, point) >= 0.005) distinct.push(point);
    else if (point.stop) previous.stop = true;
    return distinct;
  }, []);
}

function appendWaypoints(waypoints, pose, settings, addMotion) {
  const { spacing, smooth, overrides, originId } = settings;
  const origin = { ...pose, id: originId };
  const route = sampleRoute([origin, ...waypoints], spacing, smooth);
  const chosen = new Map();
  for (const point of waypoints) {
    if (point.heading === null) continue;
    if (route.length < 2) {
      addMotion("turnToHeading", "arrival:" + point.id, { heading: point.heading, waypointId: point.id }, true);
      continue;
    }
    let closest = 1;
    for (let i = 2; i < route.length; i++) {
      if (distance(point, route[i]) < distance(point, route[closest])) closest = i;
    }
    if (!chosen.has(closest)) chosen.set(closest, []);
    chosen.get(closest).push(point);
  }

  for (let i = 1; i < route.length; i++) {
    const point = route[i];
    const moveKey = "drive:" + point.key;
    if (point.straight) {
      const travelHeading = bearing(pose, point, overrides[moveKey]?.reverse ?? point.reverse);
      addMotion("turnToHeading", "align:" + point.key, { heading: travelHeading, waypointId: point.waypointId }, true);
    }
    const flow = !point.stop && i < route.length - 1 && !chosen.has(i);
    addMotion("moveToPoint", moveKey, {
      x: point.x, y: point.y, waypointId: point.waypointId,
      reverse: point.reverse ?? false, minSpeed: flow ? 40 : 0, exitRange: flow ? round(spacing / 2) : 0,
    });
    for (const arrival of chosen.get(i) ?? []) {
      addMotion("turnToHeading", "arrival:" + arrival.id, { heading: arrival.heading, waypointId: arrival.id }, true);
    }
  }
}

export function planMotions(start, points, settings, overrides = {}) {
  const pose = { x: start.x, y: start.y, heading: start.heading };
  const motions = [];
  const route = [{ ...pose }];
  let waypoints = [];
  let originId = start.id;

  function addMotion(kind, key, values, skipAligned = false) {
    const type = MOVEMENT_TYPES[kind];
    const motion = { ...movementDefaults(kind), ...values, ...overrides[key], kind, key };
    if (type.point) {
      motion.x = round(motion.x);
      motion.y = round(motion.y);
    }
    if (type.heading) motion.heading = round(motion.heading);
    motion.minSpeed = Math.min(motion.minSpeed, motion.maxSpeed);
    if (skipAligned && !overrides[key] && Math.abs(normalize(motion.heading - pose.heading + 180) - 180) <= 3) return;
    motions.push(motion);
    if (type.swing) {
      motion.origin = { ...pose };
      if (motion.autoSwingSide) motion.side = swingSide(motion, pose);
      const { pivot, samples } = swingArc(pose, motion);
      motion.pivot = pivot;
      motion.finish = samples.at(-1) ?? motion.origin;
      route.push(...samples);
      pose.x = motion.finish.x;
      pose.y = motion.finish.y;
      pose.heading = motion.finish.heading;
      return;
    }
    if (type.heading) pose.heading = motion.heading;
    else if (distance(pose, motion) > 0) pose.heading = bearing(pose, motion, motion.reverse);
    if (type.drive) {
      pose.x = motion.x;
      pose.y = motion.y;
      route.push({ ...pose, reverse: motion.reverse });
    }
  }

  for (const point of points) {
    if (!MOVEMENT_TYPES[point.kind]) {
      waypoints.push(point);
      continue;
    }
    if (waypoints.length) appendWaypoints(waypoints, pose, { ...settings, overrides, originId }, addMotion);
    waypoints = [];
    originId = point.id;
    addMotion(point.kind, "step:" + point.id, { ...point, explicit: true, waypointId: MOVEMENT_TYPES[point.kind].point ? point.id : undefined });
  }
  if (waypoints.length) appendWaypoints(waypoints, pose, { ...settings, overrides, originId }, addMotion);
  return { start, motions, route, finish: pose };
}

export function exportMotorEncoderSetup(multiplier) {
  return [
    "// QCU2 motor-encoder odometry setup",
    "// Replace the drivetrain and sensors declarations in src/main.cpp with this block.",
    "// Keep chassis.calibrate() in initialize() to initialize the encoders and IMU.",
    `constexpr float MOTOR_ENCODER_DISTANCE_MULTIPLIER = ${multiplier.toFixed(4)}f;`,
    "lemlib::Drivetrain drivetrain(",
    "    &chassisLeft, &chassisRight, TRACK_WIDTH,",
    "    lemlib::Omniwheel::NEW_325 * MOTOR_ENCODER_DISTANCE_MULTIPLIER, DRIVE_RPM, 2);",
    "lemlib::OdomSensors sensors(nullptr, nullptr, nullptr, nullptr, &imu);",
  ].join("\n") + "\n";
}

export function exportCode(plan, { width, length, motorEncoderMultiplier = null }) {
  const fmt = (value) => value.toFixed(2);
  const { start, motions } = plan;
  const lines = [
    "// QCU Path Planner | Paste inside your LemLib autonomous routine.",
    "// Inches from field center. Heading 0 = +Y, clockwise positive.",
    `// Robot footprint: ${fmt(length)} in long x ${fmt(width)} in wide.`,
  ];
  if (motions.some((motion) => motion.swingController === "qcu" || motion.decelRange > 0)) {
    lines.push("// Custom swing and deceleration calls use QCU2 functions.hpp.");
  }
  if (motorEncoderMultiplier !== null) {
    lines.push("// Apply this chassis setup before running the path.", "/*",
      exportMotorEncoderSetup(motorEncoderMultiplier).trimEnd(), "*/");
  }
  lines.push("", `chassis.setPose(${fmt(start.x)}, ${fmt(start.y)}, ${fmt(start.heading)});`);

  let previousAsync = false;
  for (const motion of motions) {
    const type = MOVEMENT_TYPES[motion.kind];
    const customSwing = type.swing && motion.swingController === "qcu";
    const async = !customSwing && (motion.async ?? false);
    const args = [];
    if (type.point) args.push(fmt(motion.x), fmt(motion.y));
    if (type.heading) args.push(fmt(motion.heading));
    if (type.swing) args.push(`lemlib::DriveSide::${motion.side}`);
    args.push(motion.timeout);

    const options = [];
    if (type.point && motion.reverse) options.push(".forwards = false");
    if (!type.drive && motion.direction !== "AUTO") {
      options.push(`.direction = lemlib::AngularDirection::${motion.direction}`);
    }
    if (type.pose) options.push(`.horizontalDrift = ${fmt(motion.horizontalDrift)}`, `.lead = ${fmt(motion.lead)}`);
    if (motion.maxSpeed !== 127) options.push(`.maxSpeed = ${motion.maxSpeed}`);
    if (motion.minSpeed) options.push(`.minSpeed = ${motion.minSpeed}`);
    if (motion.exitRange) options.push(`.earlyExitRange = ${fmt(motion.exitRange)}`);
    args.push(`{${options.join(", ")}}`);

    let fn = customSwing ? motion.kind : `chassis.${motion.kind}`;
    if (motion.kind === "moveToPoint" && motion.decelRange > 0) {
      fn = motion.decelSteps > 1 ? "moveToPointSmooth" : "moveToPointDecel";
      // This helper reads odometry before it submits any LemLib moves.
      if (previousAsync) lines.push("chassis.waitUntilDone();");
      args.push(fmt(motion.decelRange), motion.decelSpeed, async);
      if (motion.decelSteps > 1) args.push(motion.decelSteps);
    } else if (!customSwing) args.push(async);
    const swingMode = motion.kind === "swingToHeading" && motion.reverse ? " // BWD" : "";
    lines.push(`${fn}(${args.join(", ")});${swingMode}`);
    previousAsync = async;
  }
  return lines.join("\n") + "\n";
}
