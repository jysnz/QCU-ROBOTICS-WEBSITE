"use client";

import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from "react";
import { Download, FolderOpen, Maximize, Minimize, Plus, RotateCcw, RotateCw, Undo2 } from "lucide-react";
import { downloadText } from "../lib/downloadText";
import OverrideField from "./OverrideField";
import { GoalStack, MatchLoadIcon, pieceColors, ScoringObjects } from "./ScoringPieces";
import NumberField from "../path-planner/NumberField";
import { clamp, FIELD_HALF, FIELD_SIZE, normalize, round } from "../path-planner/planner.mjs";
import { canLoad, faceUp, fieldPieces, flipPiece, getFieldLoad, getFieldScoring, getRobotPinCredits, getShotPieces, goals, initialGame, loaders, MIDFIELD_ROBOT_POINTS, MIDFIELD_START_PIN, ROBOT_SIZE, supply, updateGame } from "./override-game.mjs";
import { editRobotMotion, getRobotMove, initialRobots, parseStrategy, repositionRobot, rotateRobot, serializeStrategy } from "./strategy-data.mjs";

const half = ROBOT_SIZE / 2;
const initialBoard = { game: initialGame, robots: initialRobots, orientations: { Red: {}, Blue: {} }, history: [] };

function strategySnapshot({ game, robots, orientations }) {
  return serializeStrategy({ game, robots, orientations });
}

const toggles = [
  { label: "Top", x: 72, y: 3, vertical: false },
  { label: "Right", x: 141, y: 72, vertical: true },
  { label: "Bottom", x: 72, y: 141, vertical: false },
  { label: "Left", x: 3, y: 72, vertical: true },
];
const manual = "https://manuals.vex.com/v5/override/v2.2/game/#scoring";
const vexUManual = "https://manuals.vex.com/v5/override/v2.2/vex-u/";

const allianceColors = {
  Red: { fill: "#ef4444", stroke: "#fca5a5" },
  Blue: { fill: "#3b82f6", stroke: "#93c5fd" },
};

const arrowOffsets = {
  ArrowUp: [0, -1],
  ArrowDown: [0, 1],
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
};

const robotLabel = ({ alliance, label }) => `${alliance} ${label}`;

function fieldPoint(event, field) {
  const matrix = field.getScreenCTM();
  return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

function onField(point) {
  return point && point.x >= 0 && point.x <= FIELD_SIZE && point.y >= 0 && point.y <= FIELD_SIZE;
}

function activateOnKey(event, action) {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    if (!event.repeat) action();
  }
}

function updateRobots(robots, { id, update }) {
  return robots.map((robot) => {
    if (robot.id !== id) return robot;
    const changes = update(robot);
    return changes ? { ...robot, ...changes } : robot;
  });
}

function updateBoard(board, action) {
  const { history, ...current } = board;
  const { game, robots, orientations } = current;
  if (action.type === "undo") {
    const previous = history.at(-1);
    if (!previous) return board;
    return {
      ...previous,
      game: { ...previous.game, shot: null, status: "Last change undone." },
      history: history.slice(0, -1),
    };
  }

  if (action.type === "replace-strategy") {
    const { game, robots, orientations } = action.strategy;
    return { game, robots, orientations, history: [...history, current] };
  }

  if (action.type === "flip-tray") {
    const { piece, piece: { alliance, type } } = action;
    return {
      ...board,
      game: game.selectedPiece?.alliance === alliance && game.selectedPiece.type === type
        ? updateGame(game, { type: "select-piece", piece: flipPiece(piece), replace: true })
        : game,
      orientations: {
        ...orientations,
        [alliance]: { ...orientations[alliance], [type]: !orientations[alliance][type] },
      },
      history: [...history, current],
    };
  }

  const nextGame = updateGame(game, action);
  const nextRobots = action.type === "move-robot" ? updateRobots(robots, action) : robots;

  const robotsChanged = nextRobots.some((robot, index) => robot !== robots[index]);
  const gameChanged = ["inventory", "loads", "stacks", "toggles", "bonus"].some((key) => game[key] !== nextGame[key]);
  if (!robotsChanged && nextGame === game) return board;

  return {
    game: nextGame,
    robots: nextRobots,
    orientations,
    history: robotsChanged || gameChanged ? [...history, current] : history,
  };
}

export default function StrategyBoard() {
  const [selectedId, setSelectedId] = useState(initialRobots[0].id);
  const [mapExpanded, setMapExpanded] = useState(false);
  const [{ game, robots, orientations, history }, dispatch] = useReducer(updateBoard, initialBoard);
  const [preview, setPreview] = useState(null);
  const [showScoring, setShowScoring] = useState(false);
  const [descoreMode, setDescoreMode] = useState(false);
  const [armedRobotId, setArmedRobotId] = useState(null);
  const [motionSelection, setMotionSelection] = useState(null);
  const [robotDragPreview, setRobotDragPreview] = useState(null);
  const [fileError, setFileError] = useState("");
  const [loadingStrategy, setLoadingStrategy] = useState(false);
  const [savedSnapshot, setSavedSnapshot] = useState(() => strategySnapshot(initialBoard));
  const fileInput = useRef(null);
  const field = useRef(null);
  const fieldPress = useRef(null);
  const robotDrag = useRef(null);
  const pieceDrag = useRef(null);
  const mapDialog = useRef(null);
  const fullscreenStage = useRef(null);
  const currentRobots = robotDragPreview ? robots.map((robot) => {
    if (robot.id !== robotDragPreview.id) return robot;
    return { ...robot, ...repositionRobot(robot, robotDragPreview.point) };
  }) : robots;
  const selected = currentRobots.find((robot) => robot.id === selectedId);
  const motions = selected.path?.motions ?? [];
  const motionIndex = motionSelection?.robotId === selectedId && motionSelection.index < motions.length
    ? motionSelection.index : motions.length - 1;
  const motion = motions[motionIndex];
  const activeLoader = loaders.find((loader) => loader.id === game.selectedLoader);
  const activeLoad = game.loads[activeLoader?.id] ?? [];
  const { scores: fieldScores, parkingPoints, midfieldOwner, midfieldYellowPoints } = getFieldScoring(game, currentRobots);
  const pinCredits = getRobotPinCredits(game.stacks);
  const fieldPiece = preview?.id ? preview : game.selectedFieldPiece;
  const loadChoice = preview?.id ? null : preview ?? game.selectedPiece;
  const hasStacks = Object.values(game.stacks).some((stack) => stack.length > 0);
  const canUndo = history.length > 0;
  const snapshot = useMemo(() => strategySnapshot({ game, robots, orientations }), [game, robots, orientations]);
  const hasUnsavedEdits = snapshot !== savedSnapshot;

  useEffect(() => {
    const stage = fullscreenStage.current;
    const dialog = mapDialog.current;
    const handleFullscreenChange = () => {
      if (document.fullscreenElement !== stage) dialog.close();
    };
    stage.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => stage.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  function updateRobot(id, update) {
    dispatch({ type: "move-robot", id, update });
  }

  function selectDestinationRobot(id) {
    setSelectedId(id);
    setArmedRobotId((current) => current === id ? null : id);
    setDescoreMode(false);
    setShowScoring(false);
  }

  function startFieldPress(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const robotId = event.target.closest("[data-strategy-robot]")?.dataset.strategyRobot;
    fieldPress.current = {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
      robotId,
      motionIndex: event.target.closest("[data-strategy-motion]")?.dataset.strategyMotion,
      point: null,
    };
    if (!robotId || pieceDrag.current) return;
    const point = fieldPoint(event, event.currentTarget);
    if (!point) return;
    const robot = robots.find((item) => item.id === robotId);
    robotDrag.current = {
      id: robotId, pointerId: event.pointerId, startX: event.clientX, startY: event.clientY,
      offsetX: point.x - robot.x, offsetY: point.y - robot.y, point: null,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function trackFieldPress(event) {
    const drag = robotDrag.current;
    if (drag?.pointerId === event.pointerId) {
      if (drag.point || Math.hypot(event.clientX - drag.startX, event.clientY - drag.startY) >= 5) {
        const cursor = fieldPoint(event, event.currentTarget);
        if (cursor) {
          drag.point = {
            x: round(clamp(cursor.x - drag.offsetX, 0, FIELD_SIZE)),
            y: round(clamp(cursor.y - drag.offsetY, 0, FIELD_SIZE)),
          };
          fieldPress.current = null;
          setSelectedId(drag.id);
          setMotionSelection(null);
          setArmedRobotId((current) => current === drag.id ? current : null);
          if (event.type !== "pointerup") {
            setRobotDragPreview({ id: drag.id, point: drag.point });
          }
        }
      }
      if (event.type === "pointerup") {
        robotDrag.current = null;
        if (drag.point) {
          const destination = drag.point;
          updateRobot(drag.id, (robot) => repositionRobot(robot, destination));
          setRobotDragPreview(null);
        }
      }
    }
    const press = fieldPress.current;
    if (press?.pointerId !== event.pointerId) return;
    if (Math.hypot(event.clientX - press.x, event.clientY - press.y) >= 5) {
      fieldPress.current = null;
    } else if (event.type === "pointerup") {
      press.point = fieldPoint(event, field.current);
    }
  }

  const clearRobotDrag = useCallback(() => {
    fieldPress.current = null;
    robotDrag.current = null;
    setRobotDragPreview(null);
  }, []);

  function handleFieldClick(event) {
    const press = fieldPress.current;
    fieldPress.current = null;
    if (!onField(press?.point) || event.detail === 0) return;
    if (press.robotId) {
      selectDestinationRobot(press.robotId);
      return;
    }
    if (press.motionIndex !== undefined) {
      selectMotion(Number(press.motionIndex));
      return;
    }
    if (!armedRobotId) return;
    event.stopPropagation();
    addMotion(press.point, "curve");
  }

  function handleFieldContextMenu(event) {
    event.preventDefault();
    if (event.nativeEvent.pointerType === "touch") return;
    const marker = event.target.closest("[data-strategy-motion]");
    if (marker) {
      const index = Number(marker.dataset.strategyMotion);
      selectMotion(index);
      updateRobot(selectedId, (robot) => editRobotMotion(robot, index, { kind: "straight" }));
      return;
    }
    if (!armedRobotId || event.target.closest("[data-strategy-robot]")) return;
    const point = fieldPoint(event, field.current);
    if (onField(point)) addMotion(point, "straight");
  }

  function addMotion(point, kind) {
    const { x, y } = point;
    updateRobot(armedRobotId, (robot) => getRobotMove(robot, { x, y, kind }));
    setMotionSelection(null);
  }

  function selectMotion(index) {
    setMotionSelection({ robotId: selectedId, index });
  }

  function changeMotionCoordinate(axis, value) {
    if (value === null) return;
    const fieldCoordinate = axis === "x" ? FIELD_HALF + value : FIELD_HALF - value;
    updateRobot(selectedId, (robot) => editRobotMotion(robot, motionIndex, { [axis]: fieldCoordinate }));
  }

  function startPieceDrag(event, piece) {
    if ((armedRobotId && piece.id) || pieceDrag.current || event.button !== 0) return;
    setArmedRobotId(null);
    setDescoreMode(false);
    pieceDrag.current = {
      piece,
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function movePieceDrag(event) {
    const active = pieceDrag.current;
    if (active?.pointerId !== event.pointerId) return;
    const point = fieldPoint(event, field.current);
    setPreview(onField(point) ? { ...active.piece, x: point.x, y: point.y } : null);
  }

  const clearPieceDrag = useCallback((event) => {
    if (event && pieceDrag.current?.pointerId !== event.pointerId) return;
    pieceDrag.current = null;
    setPreview(null);
  }, []);

  function finishPieceDrag(event) {
    const active = pieceDrag.current;
    if (active?.pointerId !== event.pointerId) return;
    const target = document.elementFromPoint(event.clientX, event.clientY);
    const goalId = target?.closest("[data-goal]")?.getAttribute("data-goal");
    const loaderId = target?.closest("[data-loader]")?.getAttribute("data-loader");
    const loader = loaders.find((item) => item.id === loaderId);
    const tapped = Math.hypot(event.clientX - active.startX, event.clientY - active.startY) < 5;
    clearPieceDrag(event);
    if (active.piece.id) {
      const goal = goals.find((item) => item.id === goalId);
      if (goal) shoot(goal, active.piece);
      else if (tapped) dispatch({ type: "select-field-piece", piece: active.piece });
    } else if (loader) dispatch({ type: "load", loader, piece: active.piece });
    else if (tapped && target?.closest("[data-match-load-tray]")?.dataset.matchLoadTray === active.piece.alliance) {
      dispatch({ type: "select-piece", piece: active.piece });
    }
  }

  function moveWithKeyboard(event, id) {
    if (event.key === "Escape") {
      setArmedRobotId(null);
      return;
    }
    if (event.key === "Enter" || event.key === " ") {
      activateOnKey(event, () => selectDestinationRobot(id));
      return;
    }
    const offset = arrowOffsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const [dx, dy] = offset;
    setArmedRobotId(null);
    updateRobot(id, (robot) => getRobotMove(robot, {
      x: robot.x + dx, y: robot.y + dy, kind: "straight", heading: robot.heading,
    }));
    setMotionSelection(null);
  }

  function rotate(degrees) {
    updateRobot(selectedId, (robot) => rotateRobot(robot, normalize(robot.heading + degrees)));
  }

  function shoot(goal, piece) {
    dispatch({ type: "shoot", goal, fieldPiece: piece, robotId: selectedId, robotLabel: robotLabel(selected) });
  }

  const undo = useCallback(() => {
    clearPieceDrag();
    setDescoreMode(false);
    setArmedRobotId(null);
    clearRobotDrag();
    dispatch({ type: "undo" });
  }, [clearPieceDrag, clearRobotDrag]);

  function replaceStrategy(strategy) {
    clearPieceDrag();
    setArmedRobotId(null);
    setDescoreMode(false);
    setShowScoring(false);
    setFileError("");
    setSelectedId(strategy.selectedId);
    setMotionSelection(null);
    clearRobotDrag();
    setSavedSnapshot(strategySnapshot(strategy));
    dispatch({ type: "replace-strategy", strategy });
  }

  function saveStrategy() {
    if (!hasUnsavedEdits || loadingStrategy) return;
    const content = serializeStrategy({ game, robots, selectedId, orientations });
    downloadText(content, "qcu-override-strategy.json", "application/json");
    setSavedSnapshot(snapshot);
  }

  async function loadStrategy(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;
    setLoadingStrategy(true);
    setFileError("");
    try {
      replaceStrategy(parseStrategy(await file.text()));
    } catch (error) {
      setFileError(error.message || "The strategy could not be loaded.");
    } finally {
      setLoadingStrategy(false);
    }
  }

  useEffect(() => {
    function handleUndoShortcut(event) {
      if (!canUndo || event.defaultPrevented || event.isComposing || event.altKey || event.shiftKey ||
        !(event.ctrlKey || event.metaKey) || event.key.toLowerCase() !== "z") return;

      const target = event.target;
      if (target instanceof HTMLElement && (target.isContentEditable || target.closest("input, textarea"))) return;

      event.preventDefault();
      undo();
    }

    window.addEventListener("keydown", handleUndoShortcut);
    return () => window.removeEventListener("keydown", handleUndoShortcut);
  }, [canUndo, undo]);

  async function expandMap() {
    const dialog = mapDialog.current;
    const stage = fullscreenStage.current;
    clearPieceDrag();
    clearRobotDrag();
    dialog.showModal();
    setMapExpanded(true);
    if (document.fullscreenEnabled && stage.requestFullscreen) {
      try {
        await stage.requestFullscreen();
        if (!dialog.open && document.fullscreenElement === stage) await document.exitFullscreen();
      } catch {
        // The modal still fills the viewport if native fullscreen is denied.
      }
    }
  }

  function restoreMap() {
    clearPieceDrag();
    clearRobotDrag();
    setMapExpanded(false);
    if (document.fullscreenElement === fullscreenStage.current) {
      document.exitFullscreen().catch(() => {});
    }
  }

  const controlClass = "rounded-lg border border-slate-700 px-2 py-2 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300 sm:px-3";

  function matchLoadTray(alliance) {
    const orientation = orientations[alliance];
    return (
      <div className="match-load-tray" data-match-load-tray={alliance}
        style={{ "--alliance-color": pieceColors[alliance] }} role="group" aria-label={`${alliance} match loads`}>
        <strong>{alliance}</strong>
        {supply.map(({ type, label }) => {
          const remaining = game.inventory[alliance][type];
          const piece = { alliance, type };
          if (type === "pin") {
            piece.top = orientation.pin ? "Yellow" : alliance;
            piece.bottom = orientation.pin ? alliance : "Yellow";
          }
          if (type === "cup") piece.clearUp = Boolean(orientation.cup);
          const facingUp = type === "yellow" ? null : faceUp(piece);
          return (
            <div key={type} className="match-load-item">
              <button type="button" disabled={remaining === 0}
                aria-label={`Load ${alliance} ${label.toLowerCase()}, ${remaining} remaining${facingUp ? `, ${facingUp} up` : ""}`}
                aria-pressed={game.selectedPiece?.alliance === alliance && game.selectedPiece.type === type}
                onPointerDown={(event) => startPieceDrag(event, piece)}
                onClick={(event) => {
                  if (event.detail === 0) {
                    setDescoreMode(false);
                    dispatch({ type: "select-piece", piece });
                  }
                }}>
                <svg viewBox="-4 -4 8 8" aria-hidden="true"><MatchLoadIcon {...piece} /></svg>
                <span>{label}</span>
                <b>{remaining}</b>
              </button>
              {facingUp && (
                <button type="button" className="match-load-orientation" disabled={remaining === 0}
                  aria-label={`Flip ${alliance} ${label.toLowerCase()}, ${facingUp} side up`}
                  title={`Flip ${label.toLowerCase()}`} onClick={() => dispatch({ type: "flip-tray", piece })}>
                  {facingUp} up
                </button>
              )}
            </div>
          );
        })}
      </div>
    );
  }

  const robotControls = (
    <div className="strategy-robot-controls">
      <label className="flex items-center gap-2 text-sm text-slate-300">
        <span className="sr-only">Robot</span>
        <select className={`${controlClass} bg-slate-900`} value={selectedId}
          onChange={(event) => {
            setArmedRobotId(null);
            setSelectedId(event.target.value);
          }}>
          {robots.map((robot) => <option key={robot.id} value={robot.id}>{robotLabel(robot)}</option>)}
        </select>
      </label>
      <button type="button" className={controlClass} onClick={() => rotate(-15)}
        aria-label={`Rotate ${robotLabel(selected)} counterclockwise 15 degrees`}>
        <RotateCcw size={18} aria-hidden="true" />
      </button>
      <button type="button" className={controlClass} onClick={() => rotate(15)}
        aria-label={`Rotate ${robotLabel(selected)} clockwise 15 degrees`}>
        <RotateCw size={18} aria-hidden="true" />
      </button>
    </div>
  );

  const scoreControls = (
    <div className="strategy-map-controls">
      <div className="override-score" role="status" aria-label="Strategy score">
        {["Red", "Blue"].map((alliance) => (
          <span key={alliance} style={{ "--score-color": pieceColors[alliance] }}>
            {alliance} <strong>{fieldScores[alliance] + (game.bonus?.[alliance] ?? 0)}</strong>
          </span>
        ))}
      </div>
      <button type="button" className={`${controlClass} strategy-undo`} aria-label="Undo last change"
        aria-keyshortcuts="Control+Z Meta+Z" title="Undo last change (Ctrl+Z or Cmd+Z)" disabled={!canUndo} onClick={undo}>
        <Undo2 size={18} aria-hidden="true" />
      </button>
      <button type="button" className={controlClass} aria-expanded={showScoring}
        aria-controls="override-scoring" onClick={() => {
          setArmedRobotId(null);
          setShowScoring((open) => !open);
        }}>Scoring rules</button>
      <button type="button" className={`${controlClass} strategy-descore`} aria-pressed={descoreMode}
        disabled={!hasStacks} onClick={() => {
          clearPieceDrag();
          setShowScoring(false);
          setArmedRobotId(null);
          setDescoreMode((active) => !active);
        }}>Descore</button>
      <dl className="strategy-midfield-score">
        <div>
          <dt>Midfield parking</dt>
          <dd>Red +{parkingPoints.Red} · Blue +{parkingPoints.Blue}</dd>
        </div>
        <div>
          <dt>Midfield yellows</dt>
          <dd>{midfieldOwner ? `${midfieldOwner} +${midfieldYellowPoints}` : "Unclaimed"}</dd>
        </div>
      </dl>
    </div>
  );

  const map = (
    <div className="strategy-map" onContextMenu={(event) => event.preventDefault()}
      onPointerMove={movePieceDrag} onPointerUp={finishPieceDrag}
      onPointerCancel={clearPieceDrag} onLostPointerCapture={clearPieceDrag}>
      <div id="override-scoring" className="override-scoring" hidden={!showScoring}>
        <dl>
          <div><dt>Alliance-color pin half</dt><dd>5 pts</dd></div>
          <div><dt>Owned yellow pin half</dt><dd>10 pts</dd></div>
          <div><dt>Robot in Midfield at match end</dt><dd>{MIDFIELD_ROBOT_POINTS} pts</dd></div>
          <div><dt>Autonomous bonus</dt><dd>12 pts · 6 each on a tie</dd></div>
        </dl>
        <p>Only visible halves of pins nested in a goal or a scoring stack earn points. Cups let pins stack. A goal or the opaque half of a cup hides the pin half nested inside it.</p>
        <p>A robot counts in Midfield when any part of its footprint extends past the inside edge of the white tape. At match end, the alliance with more robots there owns the visible yellow halves in the Midfield Goal. A tie leaves them unclaimed.</p>
        <p>Each quadrant’s toggle awards its yellow halves to Red or Blue. A yellow toggle leaves them unclaimed.</p>
        <p>In VEX U, teams may use their own loaders during both periods. Choose which pin color or cup side faces up in the tray, or flip the piece in the loader before shooting.</p>
        <p>For strategy planning, any robot can place a standalone pin in any goal. A pin and cup move together and require an occupied goal. The selected robot earns credit for the pin, and alliance points follow the pin’s color or yellow-half ownership.</p>
        <p>VEX U counts Midfield robots and ownership of the Midfield Goal’s yellow halves at the end of Autonomous, too.</p>
        <label className="override-autonomous">
          Autonomous result
          <select value={game.bonus?.result ?? ""} onChange={(event) => {
            const result = event.target.value;
            dispatch({ type: "bonus", bonus: result ? {
              result,
              Red: result === "Red" ? 12 : result === "Tie" ? 6 : 0,
              Blue: result === "Blue" ? 12 : result === "Tie" ? 6 : 0,
            } : null });
          }}>
            <option value="">Unrecorded</option>
            <option value="Red">Red wins</option>
            <option value="Blue">Blue wins</option>
            <option value="Tie">Tie</option>
            <option value="None">No bonus</option>
          </select>
        </label>
        <a href={vexUManual}>Official VEX U rules</a>{" · "}
        <a href={manual}>Override scoring rules</a>
      </div>
      <div className="strategy-movement-panel">
        {robotControls}
        <div className="strategy-pin-credits">
          <span id="strategy-pin-credits-label">Pins</span>
          <dl aria-labelledby="strategy-pin-credits-label">
            {robots.map((robot) => (
              <div key={robot.id}>
                <dt style={{ color: allianceColors[robot.alliance].stroke }}>{robotLabel(robot)}</dt>
                <dd>{pinCredits[robot.id] ?? 0}</dd>
              </div>
            ))}
          </dl>
        </div>
        <div className="strategy-motion-editor" role="group" aria-label="Motion coordinates">
          <select className={`${controlClass} bg-slate-900`} aria-label="Path motion" value={motionIndex}
            disabled={!motion} onChange={(event) => selectMotion(Number(event.target.value))}>
            {!motion && <option value={-1}>No motions</option>}
            {motions.map((item, index) => (
              <option key={index} value={index}>{index + 1} · {item.kind === "curve" ? "Curved" : "Straight"}</option>
            ))}
          </select>
          <NumberField key={`${selectedId}-${motionIndex}-x`} label="X" unit="in"
            value={motion && round(motion.x - FIELD_HALF)} min={-FIELD_HALF} max={FIELD_HALF} disabled={!motion}
            onCommit={(value) => changeMotionCoordinate("x", value)} />
          <NumberField key={`${selectedId}-${motionIndex}-y`} label="Y" unit="in"
            value={motion && round(FIELD_HALF - motion.y)} min={-FIELD_HALF} max={FIELD_HALF} disabled={!motion}
            onCommit={(value) => changeMotionCoordinate("y", value)} />
        </div>
        <p className="strategy-movement-help text-sm text-slate-300" role="status">
          {armedRobotId ? "Tap more points. Tap the robot to finish." : "Drag a robot or tap it to draw."}
        </p>
        {armedRobotId && <p className="strategy-mouse-help text-xs text-slate-400">Left-click for curves. Right-click for straight segments.</p>}
      </div>
      <div className="strategy-field-space">
        <div className="strategy-field-layout">
          {matchLoadTray("Red")}
          <div className="strategy-field">
            <svg ref={field} className={`block aspect-square overflow-hidden rounded-lg bg-slate-950 ring-1 ring-slate-700${armedRobotId ? " cursor-crosshair" : ""}`}
              viewBox={`0 0 ${FIELD_SIZE} ${FIELD_SIZE}`} aria-label="VEX U Override field"
              onPointerDownCapture={startFieldPress} onPointerMoveCapture={trackFieldPress} onPointerUpCapture={trackFieldPress}
              onPointerCancel={clearRobotDrag}
              onLostPointerCapture={(event) => {
                if (robotDrag.current?.pointerId === event.pointerId) clearRobotDrag();
              }}
              onClickCapture={handleFieldClick} onContextMenu={handleFieldContextMenu}>
              <rect width={FIELD_SIZE} height={FIELD_SIZE} fill="transparent" />
              <OverrideField usedFieldPieces={game.usedFieldPieces} />
              {currentRobots.map(({ id, alliance, trail }) => {
                if (trail.length < 2) return null;
                const points = trail.map((point) => point.join(",")).join(" ");
                return (
                  <g key={id} data-robot-trail={id} aria-hidden="true" pointerEvents="none">
                    <polyline className="strategy-trail" points={points} stroke={allianceColors[alliance].stroke} />
                  </g>
                );
              })}
              {motions.map(({ x, y, kind }, index) => {
                const color = allianceColors[selected.alliance].stroke;
                const fill = index === motionIndex ? color : "#0f172a";
                return (
                  <g key={index} className="strategy-motion-marker" data-strategy-motion={index}
                    transform={`translate(${x} ${y})`} role="button" tabIndex={0}
                    aria-label={`Select motion ${index + 1}`} aria-pressed={index === motionIndex}
                    onKeyDown={(event) => activateOnKey(event, () => selectMotion(index))}>
                    <circle r="4.5" fill="transparent" />
                    {kind === "straight"
                      ? <rect x="-2.9" y="-2.9" width="5.8" height="5.8" rx=".6" fill={fill} stroke={color} strokeWidth=".7" />
                      : <circle r="3.1" fill={fill} stroke={color} strokeWidth=".7" />}
                    <text textAnchor="middle" dominantBaseline="central" fontSize="3.2" fontWeight="800"
                      fill={index === motionIndex ? "#0f172a" : "#fff"} pointerEvents="none">{index + 1}</text>
                  </g>
                );
              })}
              {currentRobots.map((robot) => {
                const colors = allianceColors[robot.alliance];
                const credited = pinCredits[robot.id] ?? 0;
                return (
                  <g key={robot.id} data-strategy-robot={robot.id} role="button" tabIndex={0} aria-label={robotLabel(robot)}
                    aria-pressed={robot.id === armedRobotId}
                    aria-describedby={`strategy-field-help ${robot.id}-credit`}
                    transform={`translate(${robot.x} ${robot.y})`}
                    className="cursor-grab outline-none active:cursor-grabbing"
                    onFocus={() => {
                      if (robot.id !== armedRobotId) setArmedRobotId(null);
                      setSelectedId(robot.id);
                    }}
                    onKeyDown={(event) => moveWithKeyboard(event, robot.id)}>
                    <desc id={`${robot.id}-credit`}>{`${credited} ${credited === 1 ? "pin" : "pins"} credited`}</desc>
                    <g transform={`rotate(${robot.heading})`}>
                      {robot.id === armedRobotId && <rect x={-half - 1.5} y={-half - 1.5}
                        width={ROBOT_SIZE + 3} height={ROBOT_SIZE + 3} rx="2"
                        fill="none" stroke="#fff" strokeWidth=".6" strokeDasharray="2 1.4" pointerEvents="none" />}
                      <rect x={-half} y={-half} width={ROBOT_SIZE} height={ROBOT_SIZE} rx="1.2"
                        fill={colors.fill} fillOpacity={0.48} stroke={robot.id === selectedId ? "#fff" : colors.stroke}
                        strokeWidth={robot.id === selectedId ? 1.15 : 0.65} />
                      <path d={`M -2 ${-half + 4} L 0 ${-half + 1.8} L 2 ${-half + 4}`}
                        fill="none" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
                    </g>
                    <text textAnchor="middle" dominantBaseline="central" fontSize="4" fontWeight="700" fill="#fff"
                      pointerEvents="none">{robot.label}</text>
                  </g>
                );
              })}
              {goals.map((goal) => {
                const stack = game.stacks[goal.id] ?? [];
                const contents = fieldPiece ? getFieldLoad(fieldPiece) : activeLoad;
                const isTarget = descoreMode ? stack.length > 0 : !loadChoice && getShotPieces(stack, contents).length > 0;
                const selectGoal = () => {
                  if (descoreMode) {
                    dispatch({ type: "descore", goal });
                    setDescoreMode(false);
                  } else {
                    shoot(goal);
                  }
                };
                const pinCount = stack.filter((piece) => piece.type !== "cup").length;
                const cupCount = stack.length - pinCount;
                const showStack = stack.length > 0 && !(stack.length === 1 && stack[0].id === MIDFIELD_START_PIN);
                return (
                  <g key={goal.id} data-goal={goal.id} transform={`translate(${goal.x} ${goal.y})`}
                    className={isTarget ? "override-field-control" : undefined}
                    role={isTarget ? "button" : undefined} tabIndex={isTarget ? 0 : undefined}
                    aria-label={isTarget ? `${descoreMode ? "Descore" : "Shoot into"} ${goal.label}` : undefined}
                    pointerEvents={isTarget ? undefined : "none"}
                    onClick={isTarget ? selectGoal : undefined}
                    onKeyDown={isTarget ? (event) => activateOnKey(event, selectGoal) : undefined}>
                    {isTarget && <rect className={descoreMode ? "override-goal-target override-descore-target" : "override-goal-target"}
                      x="-7.5" y="-7.5" width="15" height="15" rx="1.5" />}
                    {showStack && (
                      <g aria-hidden="true" pointerEvents="none">
                        <title>{`${pinCount} ${pinCount === 1 ? "pin" : "pins"}, ${cupCount} ${cupCount === 1 ? "cup" : "cups"}`}</title>
                        <GoalStack pieces={stack} />
                        <text x="4.6" y="-4" fontSize="4" fontWeight="800" fill="#fff"
                          stroke="#0f172a" strokeWidth="1" paintOrder="stroke">{pinCount}</text>
                      </g>
                    )}
                  </g>
                );
              })}
              {fieldPieces.map((piece) => {
                if (game.usedFieldPieces[piece.id]) return null;
                const isCup = piece.type === "cup";
                const isSelected = fieldPiece?.id === piece.id;
                const width = isCup && piece.wall ? 3.4 : isCup ? 3.8 : 6.8;
                const height = isCup && piece.wall ? 6 : width;
                return (
                  <g key={piece.id} transform={`translate(${piece.x} ${piece.y})`}
                    className="override-field-piece" role="button" tabIndex={0}
                    aria-label={isCup ? `Field cup, ${piece.clearUp ? "clear" : "opaque"} side up` :
                      `${piece.top}/${piece.bottom} field pin${piece.hasCup ? " with cup" : ""}`} aria-pressed={isSelected}
                    onPointerDown={(event) => startPieceDrag(event, piece)}
                    onKeyDown={(event) => activateOnKey(event, () => {
                      setDescoreMode(false);
                      dispatch({ type: "select-field-piece", piece });
                    })}>
                    <rect x={-width / 2} y={-height / 2} width={width} height={height} rx=".6"
                      transform={piece.wall ? `rotate(${piece.wall.angle})` : undefined} className="override-piece-target" />
                  </g>
                );
              })}
              {loaders.map((loader) => {
                const contents = game.loads[loader.id] ?? [];
                const highlighted = !descoreMode && loadChoice?.alliance === loader.alliance && canLoad(contents, loadChoice.type);
                const isSelected = !descoreMode && !loadChoice && activeLoader?.id === loader.id;
                const select = () => {
                  setDescoreMode(false);
                  dispatch({ type: "select-loader", loader });
                };
                const pin = contents.find((piece) => piece.type !== "cup");
                const cup = contents.find((piece) => piece.type === "cup");
                const side = loader.alliance === "Red" ? 1 : -1;
                return (
                  <g key={loader.id} data-loader={loader.id} data-highlighted={highlighted || isSelected}
                    className="override-field-control" role="button" tabIndex={0}
                    aria-label={`${loader.label}, ${contents.length === 2 ? "full, pin and cup" : pin ? "pin loaded" : cup ? "cup loaded" : "empty"}`}
                    aria-pressed={isSelected}
                    transform={`translate(${loader.x} ${loader.y})`}
                    onClick={select} onKeyDown={(event) => activateOnKey(event, select)}>
                    <rect x={side === 1 ? -4 : -11} y="-8.5" width="15" height="17" fill="transparent" />
                    <path className="override-loader-indicator" d={`M${side * 11} -2 ${side * 8.5} 0 ${side * 11} 2`}
                      fill="none" stroke="#f8fafc" strokeWidth="1" pointerEvents="none" />
                    <g transform={`translate(${side * 3.5} 0)`} pointerEvents="none">
                      <ScoringObjects pieces={[cup, pin].filter(Boolean)} />
                    </g>
                  </g>
                );
              })}
              {game.shot && (
                <g key={game.shot.id} className="override-shot" aria-hidden="true" pointerEvents="none">
                  <animateMotion dur=".32s" path={`M${game.shot.origin.x},${game.shot.origin.y} L${game.shot.goal.x},${game.shot.goal.y}`} />
                  <ScoringObjects pieces={game.shot.pieces} />
                </g>
              )}
              {preview && (
                <g transform={`translate(${preview.x} ${preview.y})`} pointerEvents="none" aria-hidden="true">
                  <ScoringObjects pieces={preview.id ? getFieldLoad(preview) : [preview]} />
                </g>
              )}
              {toggles.map(({ label, x, y, vertical }) => {
                const color = game.toggles[label] ?? "Yellow";
                const advance = () => dispatch({ type: "toggle", label });
                return (
                  <g key={label} role="button" tabIndex={0} className="field-toggle"
                    aria-label={`${label} field toggle: ${color}`} transform={`translate(${x} ${y})`}
                    onClick={advance} onKeyDown={(event) => activateOnKey(event, advance)}>
                    <title>{`${label} field toggle · ${color}`}</title>
                    <g transform={vertical ? "rotate(90)" : undefined}>
                      <rect x="-13" y="-3.2" width="26" height="6.4" fill="transparent" />
                      <rect x="-12" y="-2.55" width="24" height="5.1" rx="1.4"
                        fill={pieceColors[color]} stroke="#0f172a" strokeWidth=".65" />
                    </g>
                    <text fontSize="3.15" fontWeight="800" fill="#020617" textAnchor="middle"
                      dominantBaseline="central" pointerEvents="none">{color[0]}</text>
                  </g>
                );
              })}
            </svg>
          </div>
          {matchLoadTray("Blue")}
        </div>
      </div>
      <div className="strategy-scoring-panel">
        {scoreControls}
        <div className="strategy-load-panel">
          {fileError && <p className="text-sm text-red-300" role="alert">{fileError}</p>}
          <p className="text-sm text-slate-300" role="status">
            {descoreMode ? "Select an occupied goal to clear its stack." :
              game.status || "Drag field pins and cups to goals, or tray pieces to loaders."}
          </p>
          {activeLoad.length > 0 && !descoreMode && !loadChoice && !fieldPiece && (
            <div className="loader-orientation-controls" role="group" aria-label={`${activeLoader.label} orientation`}>
              {activeLoad.map((piece) => {
                const slot = piece.type === "cup" ? "cup" : "pin";
                return (
                  <button key={slot} type="button" className="loader-orientation-control"
                    aria-label={`Flip loaded ${slot}, ${faceUp(piece)} up`}
                    disabled={piece.type === "yellow"} title={piece.type === "yellow" ? "Both pin halves are yellow" : undefined}
                    onClick={() => dispatch({ type: "flip-loaded", slot })}>
                    <RotateCw size={14} aria-hidden="true" />
                    Flip {slot} <span>({faceUp(piece)} up)</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <section className="grid min-h-0 grid-rows-[auto_minmax(0,1fr)] gap-2" aria-label="Match strategy board">
      <header className="strategy-header">
        <div className="strategy-title">
          <h1 className="font-display">Strategize</h1>
          <p>VEX U Override <span aria-hidden="true">·</span> 12 × 12 ft</p>
        </div>
        <div className="strategy-field-actions">
          <input ref={fileInput} type="file" accept=".json,application/json" hidden onChange={loadStrategy} />
          <div className="strategy-file-actions" role="group" aria-label="Strategy files">
            <button type="button" className="strategy-header-button" aria-label="New strategy" disabled={loadingStrategy}
              onClick={() => replaceStrategy({ ...initialBoard, selectedId: initialRobots[0].id })}>
              <Plus size={16} aria-hidden="true" /> New
            </button>
            <button type="button" className="strategy-header-button" aria-label="Load strategy" disabled={loadingStrategy}
              onClick={() => fileInput.current.click()}>
              <FolderOpen size={16} aria-hidden="true" /> {loadingStrategy ? "Loading…" : "Load"}
            </button>
            <button type="button" className="strategy-header-button strategy-save-button" aria-label="Save strategy"
              title={hasUnsavedEdits ? undefined : "No unsaved edits"} disabled={loadingStrategy || !hasUnsavedEdits}
              onClick={saveStrategy}>
              <Download size={16} aria-hidden="true" /> Save
            </button>
          </div>
          <button type="button" className="strategy-header-button strategy-fullscreen-button" onClick={expandMap}
            aria-label="Fullscreen map" title="Fullscreen map" aria-haspopup="dialog">
            <Maximize size={17} aria-hidden="true" />
          </button>
        </div>
      </header>
      {mapExpanded ? <div /> : map}
      <p id="strategy-field-help" className="sr-only">Drag a robot to reposition it. To draw a path, tap the robot, then tap its destinations. Tap it again to finish. You can also focus a robot and move it with the arrow keys.</p>
      <dialog ref={mapDialog} className="strategy-map-dialog" aria-label="Fullscreen strategy map" onClose={restoreMap}>
        <div ref={fullscreenStage} className="strategy-fullscreen-stage">
          <div className="strategy-fullscreen-toolbar">
            <button type="button" className={`${controlClass} touch-manipulation`}
              aria-label="Exit fullscreen" title="Exit fullscreen" onClick={() => mapDialog.current.close()}>
              <Minimize size={18} className="pointer-events-none" aria-hidden="true" />
            </button>
          </div>
          {mapExpanded && map}
        </div>
      </dialog>
    </section>
  );
}
