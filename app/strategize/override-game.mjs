export const supply = [
  { type: "pin", label: "Pin", count: 10 },
  { type: "cup", label: "Cup", count: 10 },
  { type: "yellow", label: "Yellow pin", count: 3 },
];

export const ROBOT_SIZE = 18;
export const FIELD_PHOTO_SIZE = 1004;
export const MIDFIELD_START_PIN = "midfield-start-pin";
export const MIDFIELD_ROBOT_POINTS = 8;
const YELLOW_HALF_POINTS = 10;
const MIDFIELD_RADIUS = 22; // Center to a corner at the inner edge of the tape in the field image.

export const diagonalClusters = [[27, 188, 72], [49, 345, -72], [95, 658, 72], [117, 815, -72]];
export const wallGroups = [[49, 342, -63], [95, 660, 63]].flatMap(([position, center, shift]) => [
  { pinX: position, pinY: 5.5, x: center + 1, y: 42, angle: 0, dx: shift, dy: 0 },
  { pinX: position, pinY: 138.5, x: center + 1, y: 962, angle: 180, dx: shift, dy: 0 },
  { pinX: 5.5, pinY: position, x: 42, y: center + 1, angle: -90, dx: 0, dy: shift },
  { pinX: 138.5, pinY: position, x: 962, y: center + 1, angle: 90, dx: 0, dy: shift },
]);
export const wallCupAxes = [-19, 23];

export function wallCupId({ pinX, pinY }, side) {
  return `field-cup-${pinX}-${pinY}-${side}`;
}

// Positions are measured from the overhead VEX U field image (Figure VEXU-1).
export const loaders = [
  { id: "red-upper", alliance: "Red", label: "Red upper loader", x: 4, y: 14 },
  { id: "red-lower", alliance: "Red", label: "Red lower loader", x: 4, y: 130 },
  { id: "blue-upper", alliance: "Blue", label: "Blue upper loader", x: 140, y: 14 },
  { id: "blue-lower", alliance: "Blue", label: "Blue lower loader", x: 140, y: 130 },
];

export const goals = [
  { id: "top-neutral", label: "Top neutral goal", x: 49.5, y: 27, quadrant: "Top" },
  { id: "top-blue", label: "Top blue goal", x: 94.5, y: 27, quadrant: "Top" },
  { id: "left-neutral", label: "Left neutral goal", x: 27, y: 49.5, quadrant: "Left" },
  { id: "right-blue", label: "Right blue goal", x: 117, y: 49.5, quadrant: "Right" },
  { id: "midfield", label: "Midfield goal", x: 72, y: 72 },
  { id: "left-red", label: "Left red goal", x: 27, y: 94.5, quadrant: "Left" },
  { id: "right-neutral", label: "Right neutral goal", x: 117, y: 94.5, quadrant: "Right" },
  { id: "bottom-red", label: "Bottom red goal", x: 49.5, y: 117, quadrant: "Bottom" },
  { id: "bottom-neutral", label: "Bottom neutral goal", x: 94.5, y: 117, quadrant: "Bottom" },
];

const loosePins = [
  ...diagonalClusters.flatMap(([point]) => [
    { x: point, y: point - 5, top: "Blue" },
    { x: point + 5, y: point, top: "Blue" },
    { x: point, y: point + 5, top: "Red" },
    { x: point - 5, y: point, top: "Red" },
    { x: point, y: 144 - point, top: "Yellow", hasCup: true, clearUp: true },
  ]),
  ...wallGroups.map(({ pinX, pinY }) => ({ x: pinX, y: pinY, top: "Yellow", hasCup: true })),
  { x: 72, y: 49, top: "Blue", bottom: "Red", hasCup: true, clearUp: true },
  { x: 95, y: 72, top: "Blue", bottom: "Red", hasCup: true, clearUp: true },
  { x: 72, y: 95, top: "Red", bottom: "Blue", hasCup: true, clearUp: true },
  { x: 49, y: 72, top: "Red", bottom: "Blue", hasCup: true, clearUp: true },
];

const fieldPins = loosePins.map(({ x, y, top, bottom = "Yellow", hasCup = false, clearUp = false }) => ({
  id: `field-pin-${x}-${y}`, x, y, top, bottom, hasCup, clearUp, type: top === "Yellow" ? "yellow" : "pin",
}));

export const fieldCups = [
  ...diagonalClusters.map(([position, center, shift]) => ({
    id: `field-cup-${position}-${position}`, photoX: center, photoY: center, dx: shift, dy: shift,
  })),
  ...wallGroups.flatMap((group) => wallCupAxes.map((offset, side) => {
    const angle = group.angle * Math.PI / 180;
    return {
      id: wallCupId(group, side),
      photoX: group.x + offset * Math.round(Math.cos(angle)),
      photoY: group.y + offset * Math.round(Math.sin(angle)),
      dx: group.dx,
      dy: group.dy,
      wall: group,
    };
  })),
].map((cup) => ({
  ...cup, type: "cup", clearUp: !cup.wall, x: cup.photoX * 144 / FIELD_PHOTO_SIZE, y: cup.photoY * 144 / FIELD_PHOTO_SIZE,
}));

export const fieldPieces = [...fieldPins, ...fieldCups];

export function getFieldLoad(piece) {
  return piece.hasCup ? [{ type: "cup", clearUp: piece.clearUp }, piece] : [piece];
}

export const initialGame = {
  inventory: Object.fromEntries(["Red", "Blue"].map((alliance) =>
    [alliance, Object.fromEntries(supply.map(({ type, count }) => [type, count]))]
  )),
  loads: {},
  stacks: { midfield: [{ id: MIDFIELD_START_PIN, type: "yellow" }] },
  toggles: {},
  selectedPiece: null,
  selectedLoader: null,
  selectedFieldPiece: null,
  usedFieldPieces: {},
  shot: null,
  bonus: null,
  status: "",
};

export function pinTop(piece) {
  return piece.top ?? (piece.type === "yellow" ? "Yellow" : piece.alliance);
}

export function faceUp(piece) {
  if (piece.type === "cup") return piece.clearUp ? "Clear" : "Opaque";
  return pinTop(piece);
}

export function flipPiece(piece) {
  if (piece.type === "cup") return { ...piece, clearUp: !piece.clearUp };
  const top = pinTop(piece);
  const bottom = piece.bottom ?? "Yellow";
  return top === bottom ? piece : { ...piece, top: bottom, bottom: top };
}

export function canLoad(contents = [], type) {
  return !contents.some((piece) => (piece.type === "cup") === (type === "cup"));
}

export function getShotPieces(stack = [], contents = []) {
  const pin = contents.find((piece) => piece.type !== "cup");
  const cup = contents.find((piece) => piece.type === "cup");
  const hasPinOnTop = stack.length > 0 && stack.at(-1).type !== "cup";
  if (!pin) return cup && hasPinOnTop ? [cup] : [];
  if (!cup) return [pin];
  if (stack.length === 0) return [];
  return hasPinOnTop ? [cup, pin] : [pin, cup];
}

function insertPiece(game, loader, piece) {
  if (!loader || loader.alliance !== piece.alliance) return game;
  const contents = game.loads[loader.id] ?? [];
  if (!canLoad(contents, piece.type)) {
    return {
      ...game,
      selectedPiece: null,
      selectedFieldPiece: null,
      selectedLoader: loader.id,
      status: `${loader.label} already holds a ${piece.type === "cup" ? "cup" : "pin"}. Shoot its load first.`,
    };
  }
  const inventory = game.inventory[piece.alliance];
  if (inventory[piece.type] <= 0) return game;
  const loaded = [...contents, piece];
  return {
    ...game,
    inventory: { ...game.inventory, [piece.alliance]: { ...inventory, [piece.type]: inventory[piece.type] - 1 } },
    loads: { ...game.loads, [loader.id]: loaded },
    selectedPiece: null,
    selectedFieldPiece: null,
    selectedLoader: loader.id,
    status: `${loader.label} loaded. Select ${loaded.length === 2 ? "an occupied goal" : "a highlighted goal"} to shoot.`,
  };
}

export function updateGame(game, action) {
  switch (action.type) {
    case "select-piece": {
      const { piece } = action;
      const same = !action.replace && game.selectedPiece?.alliance === piece.alliance && game.selectedPiece.type === piece.type;
      return { ...game, selectedFieldPiece: null, selectedPiece: same ? null : piece, status: same ? "" : `Select a ${piece.alliance.toLowerCase()} loader.` };
    }
    case "load":
      return insertPiece(game, action.loader, action.piece);
    case "select-loader": {
      const { loader } = action;
      if (game.selectedPiece) return insertPiece(game, loader, game.selectedPiece);
      if (!game.loads[loader.id]?.length) return { ...game, status: `Drag a pin or cup into the ${loader.label.toLowerCase()}.` };
      const target = game.loads[loader.id].length === 2 ? "an occupied goal" : "a highlighted goal";
      return { ...game, selectedFieldPiece: null, selectedLoader: loader.id, status: `${loader.label} selected. Choose ${target}.` };
    }
    case "flip-loaded": {
      const loader = loaders.find((item) => item.id === game.selectedLoader);
      if (!loader || game.selectedPiece || game.selectedFieldPiece) return game;
      const contents = game.loads[loader.id] ?? [];
      const index = contents.findIndex((piece) => (piece.type === "cup") === (action.slot === "cup"));
      if (index < 0) return game;
      const flipped = flipPiece(contents[index]);
      if (flipped === contents[index]) return game;
      const load = contents.with(index, flipped);
      return {
        ...game,
        loads: { ...game.loads, [loader.id]: load },
        status: `${loader.label} ${action.slot} flipped. ${faceUp(flipped)} side up.`,
      };
    }
    case "select-field-piece": {
      if (game.usedFieldPieces[action.piece.id]) return game;
      const selectedFieldPiece = game.selectedFieldPiece?.id === action.piece.id ? null : action.piece;
      let status = "";
      if (selectedFieldPiece?.hasCup) status = "Choose an occupied goal for the pin and cup.";
      else if (selectedFieldPiece?.type === "cup") status = "Choose a goal with a pin on top for the cup.";
      else if (selectedFieldPiece) status = "Select a highlighted goal for the field pin.";
      return {
        ...game,
        selectedPiece: null,
        selectedLoader: null,
        selectedFieldPiece,
        status,
      };
    }
    case "shoot": {
      const { goal, robotId, robotLabel } = action;
      const fieldPiece = action.fieldPiece ?? game.selectedFieldPiece;
      if (fieldPiece && game.usedFieldPieces[fieldPiece.id]) return game;
      const loader = fieldPiece ? null : loaders.find((item) => item.id === game.selectedLoader);
      if ((!loader && !fieldPiece) || (!action.fieldPiece && game.selectedPiece)) return game;
      const origin = loader ?? fieldPiece;
      const stack = game.stacks[goal.id] ?? [];
      const pieces = getShotPieces(stack, fieldPiece ? getFieldLoad(fieldPiece) : game.loads[loader.id]);
      if (!pieces.length) return game;
      const creditedPieces = pieces.map((piece) => piece.type === "cup" ? piece : { ...piece, robotId });
      const description = pieces.length === 2 ? "a pin and cup" : pieces[0].type === "cup" ? "a cup" : "a pin";
      return {
        ...game,
        loads: loader ? { ...game.loads, [loader.id]: [] } : game.loads,
        usedFieldPieces: fieldPiece ? { ...game.usedFieldPieces, [fieldPiece.id]: true } : game.usedFieldPieces,
        stacks: { ...game.stacks, [goal.id]: [...stack, ...creditedPieces] },
        selectedPiece: null,
        selectedLoader: null,
        selectedFieldPiece: null,
        shot: { origin, goal, pieces, id: (game.shot?.id ?? 0) + 1 },
        status: `${robotLabel} placed ${description} in ${goal.label.toLowerCase()}.`,
      };
    }
    case "descore": {
      const { goal } = action;
      const stack = game.stacks[goal.id];
      if (!stack?.length) return game;
      const removedStartingPin = stack.some((piece) => piece.id === MIDFIELD_START_PIN);
      return {
        ...game,
        stacks: { ...game.stacks, [goal.id]: [] },
        usedFieldPieces: removedStartingPin ? { ...game.usedFieldPieces, [MIDFIELD_START_PIN]: true } : game.usedFieldPieces,
        selectedPiece: null,
        selectedLoader: null,
        selectedFieldPiece: null,
        shot: null,
        status: `Cleared the stack from ${goal.label.toLowerCase()}.`,
      };
    }
    case "toggle": {
      const colors = ["Yellow", "Red", "Blue"];
      const index = colors.indexOf(game.toggles[action.label] ?? "Yellow");
      return { ...game, toggles: { ...game.toggles, [action.label]: colors[(index + 1) % colors.length] } };
    }
    case "bonus":
      return { ...game, bonus: action.bonus };
    case "reset":
      return initialGame;
    default:
      return game;
  }
}

export function getRobotPinCredits(stacks) {
  const credits = {};
  for (const stack of Object.values(stacks)) {
    for (const piece of stack) {
      if (piece.robotId) credits[piece.robotId] = (credits[piece.robotId] ?? 0) + 1;
    }
  }
  return credits;
}

export function robotInMidfield(robot) {
  // Check the two axes of each rotated square for a separating line.
  const angle = robot.heading * Math.PI / 180;
  const u = [Math.cos(angle), Math.sin(angle)];
  const v = [-u[1], u[0]];
  const diagonal = Math.SQRT1_2;
  const dx = robot.x - 72;
  const dy = robot.y - 72;
  return [u, v, [diagonal, diagonal], [-diagonal, diagonal]].every(([ax, ay]) => {
    const robotRadius = ROBOT_SIZE / 2 * (Math.abs(ax * u[0] + ay * u[1]) + Math.abs(ax * v[0] + ay * v[1]));
    const midfieldRadius = MIDFIELD_RADIUS * Math.max(Math.abs(ax), Math.abs(ay));
    return Math.abs(dx * ax + dy * ay) < robotRadius + midfieldRadius;
  });
}

export function getFieldScoring(game, robots) {
  const midfield = { Red: 0, Blue: 0 };
  for (const robot of robots) {
    if (robotInMidfield(robot)) midfield[robot.alliance] += 1;
  }
  const parkingPoints = { Red: midfield.Red * MIDFIELD_ROBOT_POINTS, Blue: midfield.Blue * MIDFIELD_ROBOT_POINTS };
  const scores = { ...parkingPoints };
  const midfieldOwner = midfield.Red === midfield.Blue ? null : midfield.Red > midfield.Blue ? "Red" : "Blue";
  let midfieldYellowPoints = 0;
  for (const goal of goals) {
    const yellowOwner = goal.quadrant ? game.toggles[goal.quadrant] : midfieldOwner;
    const stack = game.stacks[goal.id] ?? [];
    for (const [index, piece] of stack.entries()) {
      if (piece.type === "cup") continue;
      const above = stack[index + 1];
      const below = stack[index - 1];
      const visible = [];
      if (above?.type !== "cup" || !above.clearUp) visible.push(pinTop(piece));
      if (below?.type === "cup" && below.clearUp) visible.push(piece.bottom ?? "Yellow");
      for (const color of visible) {
        if (color !== "Yellow") scores[color] += 5;
        else if (yellowOwner && yellowOwner !== "Yellow") {
          scores[yellowOwner] += YELLOW_HALF_POINTS;
          if (goal.id === "midfield") midfieldYellowPoints += YELLOW_HALF_POINTS;
        }
      }
    }
  }
  return { scores, parkingPoints, midfieldOwner, midfieldYellowPoints };
}
