import { clamp, DEFAULT_START, FIELD_HALF, FIELD_SIZE, planMotions, round } from "../path-planner/planner.mjs";
import { DEFAULT_PLAN_SETTINGS } from "../path-planner/plan-files.mjs";
import { fieldPieces, goals, initialGame, loaders, MIDFIELD_START_PIN, ROBOT_SIZE, supply } from "./override-game.mjs";

const startInset = ROBOT_SIZE / 2 + 8;
export const initialRobots = [
  { id: "red-15", alliance: "Red", label: "15″", x: startInset, y: 72, heading: 90, trail: [] },
  { id: "red-24", alliance: "Red", label: "24″", x: 72, y: FIELD_SIZE - startInset, heading: 0, trail: [] },
  { id: "blue-24", alliance: "Blue", label: "24″", x: 72, y: startInset, heading: 180, trail: [] },
  { id: "blue-15", alliance: "Blue", label: "15″", x: FIELD_SIZE - startInset, y: 72, heading: 270, trail: [] },
];

export function appendTrail(trail, poses) {
  const points = poses.map(({ x, y }) => [round(x, 1), round(y, 1)]);
  const distinct = points.filter(([x, y], index) => {
    const previous = index > 0 ? points[index - 1] : trail.at(-1);
    return x !== previous?.[0] || y !== previous?.[1];
  });
  return distinct.length ? [...trail, ...distinct] : trail;
}

export function clampRobotPose({ x, y, heading }) {
  const angle = heading * Math.PI / 180;
  const extent = ROBOT_SIZE / 2 * (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)));
  return {
    x: clamp(x, extent, FIELD_SIZE - extent),
    y: clamp(y, extent, FIELD_SIZE - extent),
    heading,
  };
}

function rebuildRobotPath(path) {
  const toPlanner = ({ x, y }) => ({ x: x - FIELD_HALF, y: FIELD_HALF - y });
  const toField = ({ x, y, heading }) => clampRobotPose({ x: FIELD_HALF + x, y: FIELD_HALF - y, heading });
  const start = { ...DEFAULT_START, ...toPlanner(path.start), heading: path.start.heading };
  const points = path.motions.map((motion, index) => ({
    ...toPlanner(motion), id: index + 1, kind: motion.kind, heading: motion.heading ?? null, reverse: false,
  }));
  const plan = planMotions(start, points, DEFAULT_PLAN_SETTINGS);
  const finish = toField({ ...plan.finish, heading: points.at(-1).heading ?? plan.finish.heading });
  return { ...finish, trail: appendTrail(path.baseTrail, [...plan.route.map(toField), finish]), path };
}

export function getRobotMove(robot, { x, y, kind = "curve", heading = null }) {
  const motion = {
    x: round(clamp(x, 0, FIELD_SIZE)),
    y: round(clamp(y, 0, FIELD_SIZE)),
    kind,
    heading,
  };
  if (Math.hypot(motion.x - robot.x, motion.y - robot.y) < 0.01) return null;
  const path = robot.path ?? {
    start: { x: robot.x, y: robot.y, heading: robot.heading },
    baseTrail: robot.trail,
    motions: [],
  };
  return rebuildRobotPath({ ...path, motions: [...path.motions, motion] });
}

export function editRobotMotion(robot, index, changes) {
  const path = robot.path;
  const current = path?.motions[index];
  if (!current) return null;
  const updated = { ...current, ...changes };
  if (updated.x === current.x && updated.y === current.y && updated.kind === current.kind) return null;
  const motions = path.motions.with(index, updated);
  return rebuildRobotPath({ ...path, motions });
}

export function rotateRobot(robot, heading) {
  const path = robot.path;
  if (!path) return clampRobotPose({ ...robot, heading });
  const motions = path.motions.with(-1, { ...path.motions.at(-1), heading });
  return rebuildRobotPath({ ...path, motions });
}

export function repositionRobot(robot, point) {
  const lastIndex = (robot.path?.motions.length ?? 0) - 1;
  if (lastIndex >= 0) return editRobotMotion(robot, lastIndex, point);
  if (robot.trail.length > 0) return getRobotMove(robot, { ...point, kind: "straight" });
  const pose = clampRobotPose({ ...point, heading: robot.heading });
  return pose.x === robot.x && pose.y === robot.y ? null : pose;
}

const FORMAT = "qcu-override-strategy";
const alliances = ["Red", "Blue"];
const colors = [...alliances, "Yellow"];
const quadrants = ["Top", "Right", "Bottom", "Left"];
const robotIds = initialRobots.map(({ id }) => id);
const fieldIds = [...fieldPieces.map(({ id }) => id), MIDFIELD_START_PIN];
const pieceTypes = supply.map(({ type }) => type);
const isRecord = (value) => value !== null && typeof value === "object" && !Array.isArray(value);
const inRange = (value, min, max) => Number.isFinite(value) && value >= min && value <= max;
const optional = (value, isValid) => value === undefined || isValid(value);
const recordOf = (value, keys, isValid) => isRecord(value) &&
  Object.entries(value).every(([key, item]) => keys.includes(key) && isValid(item, key));
const validTrail = (trail) => Array.isArray(trail) && trail.every((point) =>
  Array.isArray(point) && point.length === 2 && point.every((coordinate) => inRange(coordinate, 0, FIELD_SIZE)));
const validPosition = (point) => isRecord(point) && inRange(point.x, 0, FIELD_SIZE) && inRange(point.y, 0, FIELD_SIZE);
const validHeading = (heading) => inRange(heading, 0, 360);
const validPath = (path) => isRecord(path) && validPosition(path.start) && validHeading(path.start.heading)
  && validTrail(path.baseTrail) && Array.isArray(path.motions) && path.motions.length > 0
  && path.motions.every((motion) => validPosition(motion) && ["curve", "straight"].includes(motion.kind)
    && (motion.heading === null || validHeading(motion.heading)));

function validPiece(piece) {
  return isRecord(piece) && pieceTypes.includes(piece.type)
    && optional(piece.id, (id) => fieldIds.includes(id))
    && optional(piece.alliance, (alliance) => alliances.includes(alliance))
    && optional(piece.top, (color) => colors.includes(color))
    && optional(piece.bottom, (color) => colors.includes(color))
    && optional(piece.clearUp, (value) => typeof value === "boolean")
    && optional(piece.robotId, (id) => robotIds.includes(id))
    && (piece.type !== "pin" || piece.top !== undefined || piece.alliance !== undefined);
}

function validGame(game) {
  return isRecord(game)
    && alliances.every((alliance) => supply.every(({ type, count }) =>
      Number.isInteger(game.inventory?.[alliance]?.[type]) && inRange(game.inventory[alliance][type], 0, count)))
    && recordOf(game.loads, loaders.map(({ id }) => id), (items, id) => Array.isArray(items)
      && items.length <= 2 && items.every((piece) => validPiece(piece) && piece.alliance === loaders.find((loader) => loader.id === id).alliance)
      && (items.length < 2 || (items[0].type === "cup") !== (items[1].type === "cup")))
    && recordOf(game.stacks, goals.map(({ id }) => id), (items) => Array.isArray(items) && items.every(validPiece))
    && recordOf(game.toggles, quadrants, (color) => colors.includes(color))
    && recordOf(game.usedFieldPieces, fieldIds, (used) => used === true)
    && (game.bonus === null || (isRecord(game.bonus) && ["Red", "Blue", "Tie", "None"].includes(game.bonus.result)
      && alliances.every((alliance) => game.bonus[alliance] === (game.bonus.result === "Tie" ? 6 : game.bonus.result === alliance ? 12 : 0))));
}

export function serializeStrategy({ game, robots, selectedId, orientations }) {
  const { inventory, loads, stacks, toggles, usedFieldPieces, bonus } = game;
  return JSON.stringify({
    format: FORMAT,
    version: 1,
    game: { inventory, loads, stacks, toggles, usedFieldPieces, bonus },
    robots: robots.map(({ id, x, y, heading, trail, path }) => ({ id, x, y, heading, trail, path })),
    selectedId,
    orientations,
  }, null, 2) + "\n";
}

export function parseStrategy(text) {
  let file;
  try {
    file = JSON.parse(text);
  } catch {
    throw new Error("Choose a valid strategy JSON file.");
  }
  if (file?.format !== FORMAT || file.version !== 1) throw new Error("This file is not a supported Override strategy.");

  const { game, robots, selectedId, orientations } = file;
  if (!validGame(game) || !Array.isArray(robots) || robots.length !== initialRobots.length
    || !robotIds.includes(selectedId) || !alliances.every((alliance) =>
      recordOf(orientations?.[alliance], ["pin", "cup"], (value) => typeof value === "boolean"))) {
    throw new Error("The strategy file contains invalid field data.");
  }
  const restoredRobots = initialRobots.map((robot) => {
    const saved = robots.find((item) => item?.id === robot.id);
    if (!validPosition(saved) || !validHeading(saved.heading)
      || !optional(saved.trail, validTrail) || !optional(saved.path, validPath)) {
      throw new Error("The strategy file contains an invalid robot position or path.");
    }
    const { x, y, heading, trail = [], path } = saved;
    return { ...robot, x, y, heading, trail, path };
  });
  const { inventory, loads, stacks, toggles, usedFieldPieces, bonus } = game;
  return {
    game: { ...initialGame, inventory, loads, stacks, toggles, usedFieldPieces, bonus },
    robots: restoredRobots,
    selectedId,
    orientations,
  };
}
