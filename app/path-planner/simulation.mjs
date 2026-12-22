import { bearing, clamp, distance, MOVEMENT_TYPES, normalize, TRACK_WIDTH } from "./planner.mjs";

// Movement-only model from planner_core.py and the drivetrain settings in src/main.cpp.
export const STEP_MS = 10;
const MOTION_HANDOFF_MS = 50; // The QCU2 planner allows 50 ms between movement calls.
const MAX_VELOCITY = 450 * Math.PI * 3.25 / 60;
const MAX_POWER = 127;
const RADIANS = Math.PI / 180;
const angleError = (target, current) => normalize(target - current + 180) - 180;

function pid(kP, kI, kD, windup = 0) {
  let integral = 0;
  let previous = 0;
  return (error) => {
    integral += error;
    if ((error > 0) !== (previous > 0) || (windup && Math.abs(error) > windup)) integral = 0;
    const output = kP * error + kI * integral + kD * (error - previous);
    previous = error;
    return output;
  };
}

function exitConditions() {
  let smallSince = null;
  let largeSince = null;
  return (error, time) => {
    const magnitude = Math.abs(error);
    smallSince = magnitude <= 1 ? (smallSince ?? time) : null;
    largeSince = magnitude <= 3 ? (largeSince ?? time) : null;
    return (smallSince !== null && time - smallSince >= 100)
      || (largeSince !== null && time - largeSince >= 500);
  };
}

function runSimulation(plan, recordFrame) {
  const robot = { ...plan.start, left: 0, right: 0 };
  let elapsed = 0;
  const record = (motion) => recordFrame?.({ x: robot.x, y: robot.y, heading: robot.heading, motion });
  const step = (left, right, motion) => {
    const speed = (power) => clamp(power, -MAX_POWER, MAX_POWER) * MAX_VELOCITY / MAX_POWER;
    const dt = STEP_MS / 1000;
    robot.left += (speed(left) - robot.left) * dt / 0.12;
    robot.right += (speed(right) - robot.right) * dt / 0.12;
    const velocity = (robot.left + robot.right) / 2;
    robot.heading = normalize(robot.heading + (robot.left - robot.right) * dt / (TRACK_WIDTH * RADIANS));
    robot.x += velocity * Math.sin(robot.heading * RADIANS) * dt;
    robot.y += velocity * Math.cos(robot.heading * RADIANS) * dt;
    elapsed += STEP_MS;
    record(motion);
  };

  function runTurn(motion, type, index) {
    const angular = pid(9.5, 0.001, 90);
    const customSwing = type.swing && motion.swingController === "qcu";
    const maxSpeed = customSwing ? Math.max(1, motion.maxSpeed) : motion.maxSpeed;
    const settled = exitConditions();
    let direction = motion.direction;
    let initialError;
    let settledFor = 0;
    let headings = Array(4).fill(robot.heading);

    for (let time = 0; time < motion.timeout; time += STEP_MS) {
      const target = type.point ? bearing(robot, motion, motion.reverse) : motion.heading;
      let error = angleError(target, robot.heading);
      if (Math.abs(error) < (customSwing ? 20 : 10)) direction = "AUTO";
      if (direction === "CW_CLOCKWISE") error = normalize(error);
      if (direction === "CCW_COUNTERCLOCKWISE") error = -normalize(-error);
      initialError ??= error;
      if (motion.minSpeed && (Math.abs(error) < motion.exitRange || error * initialError <= 0)) break;

      if (customSwing) {
        // QCU2 swingCore follows a rate profile and holds one drivetrain side.
        headings = [...headings.slice(1), robot.heading];
        const rate = angleError(headings.at(-1), headings[0]) / (3 * STEP_MS / 1000);
        settledFor = Math.abs(error) < 1 && Math.abs(rate) < 15 ? settledFor + STEP_MS : 0;
        if (!motion.minSpeed && settledFor >= 60) break;
        const sign = Math.sign(error);
        const coming = Math.max(0, sign * rate * 0.08);
        const desired = Math.sqrt(2000 * Math.max(0, Math.abs(error) - 0.25 - coming));
        const want = sign * clamp(desired, 400 * motion.minSpeed / MAX_POWER, 400 * maxSpeed / MAX_POWER);
        const power = clamp(MAX_POWER / 400 * want + 0.6 * (want - rate) + (Math.abs(error) > 0.5 ? 12 * sign : 0),
          -maxSpeed, maxSpeed);
        step(motion.side === "LEFT" ? 0 : power, motion.side === "RIGHT" ? 0 : -power, index);
      } else {
        if (settled(error, time)) break;
        const output = angular(error);
        const power = Math.sign(output) * clamp(Math.abs(output), motion.minSpeed, motion.maxSpeed);
        step(type.swing && motion.side === "LEFT" ? 0 : power,
          type.swing && motion.side === "RIGHT" ? 0 : -power, index);
      }
    }
  }

  function runDrive(motion, pose, index) {
    const angular = pid(9.5, 0.001, 90);
    const lateral = pid(40, 0, 313, 3);
    const settled = exitConditions();
    const travelHeading = normalize(motion.heading + (motion.reverse ? 180 : 0)) * RADIANS;
    let closeCap = null;
    let previous = 0;
    for (let time = 0; time < motion.timeout; time += STEP_MS) {
      const remaining = distance(robot, motion);
      if (motion.minSpeed && remaining < motion.exitRange) break;
      if (remaining < 7.5 && closeCap === null) {
        closeCap = pose ? motion.maxSpeed : Math.min(motion.maxSpeed, Math.max(Math.abs(previous), 60));
      }

      let target = motion;
      if (pose && closeCap === null) {
        target = {
          x: motion.x - remaining * motion.lead * Math.sin(travelHeading),
          y: motion.y - remaining * motion.lead * Math.cos(travelHeading),
        };
      }
      const targetDistance = distance(robot, target);
      const error = targetDistance > 0 ? angleError(bearing(robot, target, motion.reverse), robot.heading) : 0;
      const turnError = pose && closeCap !== null ? angleError(motion.heading, robot.heading) : error;
      const lateralError = targetDistance * Math.cos(error * RADIANS) * (motion.reverse ? -1 : 1);
      const cap = closeCap ?? motion.maxSpeed;
      const turning = pose || closeCap === null ? clamp(angular(turnError), -cap, cap) : 0;
      let driving = clamp(clamp(lateral(lateralError), previous - 20, previous + 20), -cap, cap);
      if (pose && targetDistance > 0.1) {
        const curvature = 2 * Math.abs(Math.sin(error * RADIANS)) / targetDistance;
        if (curvature > 1e-6) {
          const slipCap = Math.sqrt((motion.horizontalDrift || 2) * 9.8 / curvature);
          driving = clamp(driving, -slipCap, slipCap);
        }
      }
      if (closeCap === null) {
        driving = motion.reverse ? Math.min(driving, -motion.minSpeed) : Math.max(driving, motion.minSpeed);
      }
      driving = clamp(driving, -cap + Math.abs(turning), cap - Math.abs(turning));
      previous = driving;
      if (settled(lateralError, time)) break;
      step(driving + turning, driving - turning, index);
    }
  }

  function runDecelDrive(motion, remaining, index) {
    const dx = (motion.x - robot.x) / remaining;
    const dy = (motion.y - robot.y) / remaining;
    const stageSpeed = (i) => motion.decelSpeed + (motion.maxSpeed - motion.decelSpeed)
      * (motion.decelSteps - i) / motion.decelSteps;
    for (let i = 0; i <= motion.decelSteps; i++) {
      const left = motion.decelRange * (motion.decelSteps - i) / motion.decelSteps;
      const last = i === motion.decelSteps;
      const maxSpeed = stageSpeed(i);
      const minSpeed = i === 0 ? Math.max(motion.minSpeed, stageSpeed(1))
        : last ? Math.min(motion.minSpeed, maxSpeed) : stageSpeed(i + 1);
      runDrive({
        ...motion, x: motion.x - dx * left, y: motion.y - dy * left,
        maxSpeed, minSpeed, exitRange: last ? motion.exitRange : i === 0 ? 2 : 1.5,
      }, false, index);
    }
  }

  for (const [index, motion] of plan.motions.entries()) {
    const type = MOVEMENT_TYPES[motion.kind];
    const motionIndex = index + 1;
    if (type.drive) {
      const remaining = distance(robot, motion);
      if (motion.kind === "moveToPoint" && motion.decelRange > 0
        && motion.decelSpeed < motion.maxSpeed && remaining > motion.decelRange * 1.25) {
        runDecelDrive(motion, remaining, motionIndex);
      } else {
        runDrive(motion, type.pose, motionIndex);
      }
    } else {
      runTurn(motion, type, motionIndex);
    }

    elapsed += MOTION_HANDOFF_MS;
    if (recordFrame) {
      for (let time = 0; time < MOTION_HANDOFF_MS; time += STEP_MS) record(motionIndex);
    }
  }
  return elapsed;
}

export function estimateDuration(plan) {
  return runSimulation(plan);
}

export function simulate(plan) {
  const frames = [{ ...plan.start, motion: 0 }];
  runSimulation(plan, (frame) => frames.push(frame));
  return frames;
}
