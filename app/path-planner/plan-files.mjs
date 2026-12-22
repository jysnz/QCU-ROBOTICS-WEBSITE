import {
  DEFAULT_LENGTH, DEFAULT_SPACING, DEFAULT_START, DEFAULT_WIDTH, FIELD_HALF, FIELD_SIZE,
  movementDefaults, MOVEMENT_TYPES, normalize,
} from "./planner.mjs";

const FORMAT = "qcu-path-planner";
const DRAFT_KEY = "qcu-path-planner-draft";
const DRAFT_COOKIE = "qcu_path_planner_draft";
const DRAFT_SECONDS = 7 * 24 * 60 * 60;

export const DEFAULT_PLAN_SETTINGS = {
  smooth: true,
  reverse: false,
  touchWaypointKind: "curve",
  spacing: DEFAULT_SPACING,
  length: DEFAULT_LENGTH,
  width: DEFAULT_WIDTH,
  motorEncoderOdometry: false,
  motorEncoderMultiplier: 1,
};

const waypointKinds = ["curve", "straight"];
const directions = ["AUTO", "CW_CLOCKWISE", "CCW_COUNTERCLOCKWISE"];
const motionFields = {
  x: [-FIELD_HALF, FIELD_HALF],
  y: [-FIELD_HALF, FIELD_HALF],
  heading: [-360, 360],
  timeout: [0, 60000],
  maxSpeed: [0, 127],
  minSpeed: [0, 127],
  exitRange: [0, 180],
  lead: [0, 1],
  horizontalDrift: [0, 30],
  decelRange: [0, FIELD_SIZE],
  decelSpeed: [0, 127],
  decelSteps: [1, 8],
  reverse: "boolean",
  async: "boolean",
  autoSwingSide: "boolean",
  direction: directions,
  side: ["LEFT", "RIGHT"],
  swingController: ["lemlib", "qcu"],
};

const settingsFields = {
  smooth: "boolean",
  reverse: "boolean",
  touchWaypointKind: waypointKinds,
  spacing: [2, FIELD_SIZE],
  length: [1, FIELD_SIZE],
  width: [1, FIELD_SIZE],
  motorEncoderOdometry: "boolean",
  motorEncoderMultiplier: [0.01, 10],
};

function object(value, label) {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    throw new Error(label + " must be an object.");
  }
  return value;
}

function number(value, limits, label) {
  if (!Number.isFinite(value) || value < limits[0] || value > limits[1]) {
    throw new Error(label + " must be between " + limits[0] + " and " + limits[1] + ".");
  }
  return value;
}

function heading(value) {
  return value >= 0 && value < 360 ? value : normalize(value);
}

function fields(value, schema, label) {
  const result = {};
  for (const [key, rule] of Object.entries(schema)) {
    if (!Object.hasOwn(value, key)) continue;
    const item = value[key];
    if (rule === "boolean") {
      if (typeof item !== "boolean") throw new Error(label + " has an invalid " + key + ".");
    } else if (typeof rule[0] === "number") {
      number(item, rule, label + " " + key);
    } else if (!rule.includes(item)) {
      throw new Error(label + " has an invalid " + key + ".");
    }
    result[key] = key === "heading" ? heading(item) : item;
  }
  return result;
}

function readPoint(value, id, label) {
  object(value, label);
  const { kind } = value;
  if (id === 0 || waypointKinds.includes(kind)) {
    return {
      id,
      kind: id === 0 ? DEFAULT_START.kind : kind,
      x: number(value.x, motionFields.x, label + " X"),
      y: number(value.y, motionFields.y, label + " Y"),
      heading: id !== 0 && value.heading == null ? null : heading(number(value.heading, motionFields.heading, label + " heading")),
      reverse: fields(value, { reverse: "boolean" }, label).reverse ?? false,
    };
  }

  if (!Object.hasOwn(MOVEMENT_TYPES, kind)) throw new Error(label + " uses an unsupported movement.");
  const type = MOVEMENT_TYPES[kind];
  const params = { ...movementDefaults(kind), ...fields(value, motionFields, label) };
  if (type.point) {
    number(params.x, motionFields.x, label + " X");
    number(params.y, motionFields.y, label + " Y");
  }
  if (type.heading) number(params.heading, motionFields.heading, label + " heading");
  params.timeout = Math.round(params.timeout);
  params.decelSteps = Math.round(params.decelSteps);
  if (!type.swing) {
    params.maxSpeed = Math.round(params.maxSpeed);
    params.minSpeed = Math.round(params.minSpeed);
  }
  return { id, kind, ...params };
}

function readWebPlan(data) {
  if (data.version !== 1) throw new Error("This plan file uses an unsupported version.");
  if (!Array.isArray(data.points) || !data.points.length) throw new Error("The plan needs a starting pose.");
  const used = new Set();
  const points = data.points.map((point, index) => {
    const label = index ? "Step " + index : "Starting pose";
    const id = object(point, label).id;
    if (!Number.isSafeInteger(id) || (index ? id <= 0 : id !== 0) || id >= Number.MAX_SAFE_INTEGER - 1 || used.has(id)) {
      throw new Error(label + " has an invalid or duplicate ID.");
    }
    used.add(id);
    return readPoint(point, id, label);
  });
  const overrides = {};
  for (const [key, value] of Object.entries(object(data.overrides ?? {}, "Movement overrides"))) {
    if (!/^(drive|align|arrival):\d+(?::\d+:\d+)?$/.test(key)) throw new Error("The plan has an invalid movement override.");
    const match = object(value, "Movement override");
    overrides[key] = fields(match, motionFields, "Movement override");
  }
  return {
    points, overrides,
    settings: { ...DEFAULT_PLAN_SETTINGS, ...fields(object(data.settings ?? {}, "Settings"), settingsFields, "Settings") },
  };
}

function readQcuPlan(data) {
  const [x, y, theta] = data.start;
  const points = [readPoint({ x, y, heading: theta }, 0, "Starting pose")];
  const blocks = data.blocks ?? [];
  if (!Array.isArray(blocks) || (data.waypoints != null && !Array.isArray(data.waypoints))) {
    throw new Error("The QCU2 plan has an invalid block or waypoint list.");
  }
  if (blocks.length) {
    for (const [index, raw] of blocks.entries()) {
      const label = "QCU2 block " + (index + 1);
      const block = object(raw, label);
      if (block.kind === "waitUntilDone") continue;
      if (!Object.hasOwn(MOVEMENT_TYPES, block.kind) || block.strict) {
        throw new Error(label + ' ("' + String(block.kind) + '") is not supported by the web planner.');
      }
      const motion = { ...block, id: points.length, async: false };
      if (block.theta !== undefined) motion.heading = block.theta;
      if (block.forwards !== undefined) {
        if (typeof block.forwards !== "boolean") throw new Error(label + " has an invalid forwards setting.");
        motion.reverse = !block.forwards;
      }
      if (block.earlyExitRange !== undefined) motion.exitRange = block.earlyExitRange;
      if (block.direction === "CW") motion.direction = "CW_CLOCKWISE";
      if (block.direction === "CCW") motion.direction = "CCW_COUNTERCLOCKWISE";
      if (MOVEMENT_TYPES[block.kind].swing) motion.swingController = "qcu";
      points.push(readPoint(motion, points.length, label));
    }
  } else {
    for (const waypoint of data.waypoints ?? []) {
      const label = "QCU2 waypoint " + points.length;
      if (!Array.isArray(waypoint)) throw new Error(label + " is invalid.");
      const [x, y, kind = "curve", theta] = waypoint;
      points.push(readPoint({ x, y, kind, heading: theta }, points.length, label));
    }
  }
  return { points, overrides: {}, settings: { ...DEFAULT_PLAN_SETTINGS } };
}

export function parsePlan(text) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("The file does not contain valid JSON.");
  }
  object(data, "The plan");
  if (data.format === FORMAT) return readWebPlan(data);
  if (Array.isArray(data.start)) return readQcuPlan(data);
  throw new Error("Choose a web planner file or a QCU2 plan JSON file.");
}

export function serializePlan({ points, overrides, settings }, indent) {
  return JSON.stringify({ format: FORMAT, version: 1, points, overrides, settings }, null, indent);
}

function hasDraftCookie() {
  return document.cookie.split(";").some((part) => part.trim() === DRAFT_COOKIE + "=1");
}

export function restoreDraft() {
  try {
    if (!hasDraftCookie()) {
      localStorage.removeItem(DRAFT_KEY);
      return null;
    }
    const draft = localStorage.getItem(DRAFT_KEY);
    return draft ? parsePlan(draft) : null;
  } catch {
    return null;
  }
}

export function storeDraft(serialized) {
  try {
    localStorage.setItem(DRAFT_KEY, serialized);
    document.cookie = DRAFT_COOKIE + "=1; Max-Age=" + DRAFT_SECONDS + "; Path=/; SameSite=Lax"
      + (location.protocol === "https:" ? "; Secure" : "");
    return hasDraftCookie();
  } catch {
    return false;
  }
}
