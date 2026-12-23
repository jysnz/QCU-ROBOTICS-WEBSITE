"use client";

import Image from "next/image";
import { flushSync } from "react-dom";
import { useEffect, useId, useMemo, useRef, useState } from "react";
import CompetitionFieldMap from "../components/CompetitionFieldMap";
import {
  bearing, clamp, DEFAULT_SPACING, DEFAULT_START, distance, exportCode, exportMotorEncoderSetup,
  FIELD_HALF, FIELD_SIZE, movementDefaults, MOVEMENT_TYPES, normalize, planMotions, round, WAYPOINT_LIMIT,
} from "./planner.mjs";
import { DEFAULT_PLAN_SETTINGS, parsePlan, restoreDraft, serializePlan, storeDraft } from "./plan-files.mjs";
import { estimateDuration, simulate, STEP_MS } from "./simulation.mjs";

const pathIcons = {
  undo: "M8 6 4 10l4 4 M4 10h10a4 4 0 0 1 0 8h-2",
  trash: "M4 7h16 M9 7V4h6v3 M6 7l1 13h10l1-13 M10 10v7 M14 10v7",
  code: "m8 6-6 6 6 6 M16 6l6 6-6 6 M14 4l-4 16",
  play: "m8 4 13 8-13 8z",
  pause: "M9 5v14 M15 5v14",
  close: "m6 6 12 12 M6 18 18 6",
  plus: "M12 5v14 M5 12h14",
  list: "M8 6h12 M8 12h12 M8 18h12 M4 6h.01 M4 12h.01 M4 18h.01",
  info: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0 M12 11v5 M12 8h.01",
};

function Icon({ name }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none"
    stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d={pathIcons[name]} />
  </svg>;
}

function NumberField({ label, value, onCommit, min, max, unit, placeholder, disabled, inputRef, precision = 2 }) {
  const [draft, setDraft] = useState(null);
  return <label className="number-field">
    <span>{label}</span>
    <span className="input-shell">
      <input ref={inputRef} type="number" step="any" min={min} max={max} value={draft ?? value ?? ""}
        placeholder={placeholder} disabled={disabled}
        onChange={(event) => setDraft(event.target.value)}
        onKeyDown={(event) => { if (event.key === "Enter") event.currentTarget.blur(); }}
        onBlur={(event) => {
          if (draft !== null && !event.currentTarget.validity.badInput) {
            const parsed = draft === "" ? null : Number(draft);
            if (parsed === null || Number.isFinite(parsed)) {
              onCommit(parsed === null ? null : round(clamp(parsed, min, max), precision));
            }
          }
          setDraft(null);
        }} />
      <span className="unit">{unit}</span>
    </span>
  </label>;
}

function FieldWithHelp({ label, helpText, children }) {
  const helpId = useId();
  const [helpOpen, setHelpOpen] = useState(false);
  const help = useRef(null);
  const trigger = useRef(null);
  const tooltip = useRef(null);

  useEffect(() => {
    if (!helpOpen) return;
    if (window.matchMedia("(any-pointer: coarse)").matches) {
      tooltip.current.scrollIntoView({ block: "nearest" });
    }
    function dismiss(event) {
      if (event.type === "pointerdown" && help.current.contains(event.target)) return;
      if (event.type === "keydown") {
        if (event.key !== "Escape") return;
        event.stopPropagation();
      }
      setHelpOpen(false);
    }
    document.addEventListener("pointerdown", dismiss);
    document.addEventListener("keydown", dismiss, true);
    return () => {
      document.removeEventListener("pointerdown", dismiss);
      document.removeEventListener("keydown", dismiss, true);
    };
  }, [helpOpen]);

  return <div className="field-with-help">
    {children}
    <div className="field-help-trigger" ref={help}
      onPointerLeave={(event) => {
        if (event.pointerType === "mouse" && !trigger.current.matches(":focus-visible")) setHelpOpen(false);
      }}>
      <button type="button" className="field-help-info" ref={trigger}
        aria-label={"About " + label} aria-describedby={helpId}
        onPointerEnter={(event) => { if (event.pointerType === "mouse") setHelpOpen(true); }}
        onFocus={(event) => { if (event.currentTarget.matches(":focus-visible")) setHelpOpen(true); }}
        onBlur={() => setHelpOpen(false)}
        onClick={() => setHelpOpen(true)}>
        <Icon name="info" />
      </button>
      <div className="field-help-tooltip" id={helpId} ref={tooltip} role="tooltip" hidden={!helpOpen}>
        {helpText}
      </div>
    </div>
  </div>;
}

const mapX = (x) => FIELD_HALF + x;
const mapY = (y) => FIELD_HALF - y;
const pointsString = (points) => points.map(({ x, y }) => `${mapX(x)},${mapY(y)}`).join(" ");

const poseTransform = (pose) => `translate(${mapX(pose.x)} ${mapY(pose.y)}) rotate(${pose.heading})`;

function Footprint({ pose, width, length, appearance }) {
  const nose = -length / 2;
  return <g transform={poseTransform(pose)}
    className={`footprint ${appearance}`} pointerEvents="none">
    <rect x={-width / 2} y={nose} width={width} height={length} rx="1.1" />
    <path d={`M ${-width * 0.24} ${nose + 2.5} L 0 ${nose + 0.9} L ${width * 0.24} ${nose + 2.5}`} />
  </g>;
}

function SwingAim({ motion, width, length, drawHandle = false }) {
  if (!drawHandle) {
    return <g data-swing-aim={motion.id} className="swing-aim">
      <title>Drag the robot to aim this swing</title>
      <Footprint pose={motion.finish} width={width} length={length} appearance="swing" />
      <rect className="swing-body-hit" transform={poseTransform(motion.finish)}
        x={-width / 2} y={-length / 2} width={width} height={length} rx="1.1" />
    </g>;
  }

  const { origin, pivot } = motion;
  const angle = motion.heading * Math.PI / 180;
  const reach = Math.max(12, length * 0.85);
  const target = motion.kind === "swingToPoint" ? motion : coordinate(
    origin.x + reach * Math.sin(angle),
    origin.y + reach * Math.cos(angle),
    FIELD_HALF - 3,
  );
  return <g data-swing-aim={motion.id} className="swing-aim">
    <title>Drag to aim this swing</title>
    <line className="swing-aim-line" x1={mapX(origin.x)} y1={mapY(origin.y)} x2={mapX(target.x)} y2={mapY(target.y)} />
    <circle className="swing-pivot" cx={mapX(pivot.x)} cy={mapY(pivot.y)} r="1.15" />
    <circle className="swing-aim-hit" cx={mapX(target.x)} cy={mapY(target.y)} r="2.5" />
    <circle className="swing-aim-grip" cx={mapX(target.x)} cy={mapY(target.y)} r="1.8" />
  </g>;
}

function Coordinates({ value, onChange, limit = WAYPOINT_LIMIT }) {
  return <>
    <NumberField label="X" value={value.x} unit="in" min={-limit} max={limit}
      onCommit={(x) => { if (x !== null) onChange({ x }); }} />
    <NumberField label="Y" value={value.y} unit="in" min={-limit} max={limit}
      onCommit={(y) => { if (y !== null) onChange({ y }); }} />
  </>;
}

function MovementEditor({ motion, onChange, onDelete, onAim }) {
  const type = MOVEMENT_TYPES[motion.kind];
  const customSwing = type.swing && motion.swingController === "qcu";
  const number = (field, label, max, { min = 0, unit, integer = false } = {}) =>
    <NumberField label={label} value={motion[field]} min={min} max={max} unit={unit}
      onCommit={(value) => {
        if (value === null) return;
        const next = integer ? Math.round(value) : value;
        onChange(field === "maxSpeed" ? { maxSpeed: next, minSpeed: Math.min(next, motion.minSpeed) } : { [field]: next });
      }} />;

  return <div className="waypoint-editor">
    <div className="editor-heading">
      <strong>{type.label}</strong>
      {type.swing && <button type="button" className="button swing-map-button" onClick={onAim}>Aim on map</button>}
      {onDelete && <button className="icon-button" aria-label="Delete selected movement" onClick={onDelete}><Icon name="trash" /></button>}
    </div>
    <div className="inputs">
      {number("maxSpeed", "Max speed", 127, { min: customSwing ? 1 : 0, integer: !type.swing })}
      {number("minSpeed", "Min speed", motion.maxSpeed, { integer: !type.swing })}
      {number("exitRange", "Early exit range", type.drive ? FIELD_SIZE : 180, { unit: type.drive ? "in" : "°" })}
      {type.point && <Coordinates value={motion} onChange={onChange} limit={FIELD_HALF} />}
      {type.heading && <NumberField label="Target heading" value={motion.heading} unit="°" min={-360} max={360}
        onCommit={(value) => { if (value !== null) onChange({ heading: normalize(value) }); }} />}
      {number("timeout", "Timeout", 60000, { unit: "ms", integer: true })}
      {type.swing && <label className="number-field">Swing controller
        <select value={motion.swingController} onChange={(event) => {
          const swingController = event.target.value;
          onChange({ swingController, maxSpeed: swingController === "qcu" ? Math.max(1, motion.maxSpeed) : motion.maxSpeed });
        }}>
          <option value="lemlib">LemLib</option><option value="qcu">QCU stopping swing</option>
        </select>
      </label>}
      {type.swing && <label className="number-field">Locked side
        <select value={motion.side} onChange={(event) => onChange({ side: event.target.value })}>
          <option value="LEFT">Left</option><option value="RIGHT">Right</option>
        </select>
      </label>}
      {!type.drive && <label className="number-field">Turn direction
        <select value={motion.direction} onChange={(event) => onChange({ direction: event.target.value })}>
          <option value="AUTO">Shortest</option><option value="CW_CLOCKWISE">Clockwise</option>
          <option value="CCW_COUNTERCLOCKWISE">Counterclockwise</option>
        </select>
      </label>}
      {type.point && <label className="number-field">{type.drive ? "Travel direction" : "Face point with"}
        <select value={motion.reverse ? "backward" : "forward"} onChange={(event) => onChange({ reverse: event.target.value === "backward" })}>
          <option value="forward">{type.drive ? "Forward" : "Front"}</option>
          <option value="backward">{type.drive ? "Backward" : "Back"}</option>
        </select>
      </label>}
      {type.pose && <>
        {number("horizontalDrift", "Horizontal drift", 30)}
        {number("lead", "Lead", 1)}
      </>}
      {motion.kind === "moveToPoint" && <>
        {number("decelRange", "Decel range", FIELD_SIZE, { unit: "in" })}
        {motion.decelRange > 0 && <>
          {number("decelSpeed", "Decel speed", 127)}
          {number("decelSteps", "Decel stages", 8, { min: 1, integer: true })}
        </>}
      </>}
    </div>
    {motion.kind === "swingToHeading" && <label className="check-row">
      <input type="checkbox" checked={motion.reverse} onChange={(event) => onChange({ reverse: event.target.checked })} />
      <span>Backward swing</span>
    </label>}
    <label className="check-row">
      <input type="checkbox" checked={!customSwing && motion.async} disabled={customSwing}
        onChange={(event) => onChange({ async: event.target.checked })} />
      <span>{customSwing ? "QCU swing runs synchronously" : "Run asynchronously (async)"}</span>
    </label>
  </div>;
}

function coordinate(x, y, limit = WAYPOINT_LIMIT) {
  return { x: round(clamp(x, -limit, limit), 1),
    y: round(clamp(y, -limit, limit), 1) };
}

const emptyPlan = { points: [DEFAULT_START], overrides: {}, settings: DEFAULT_PLAN_SETTINGS };

function downloadText(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Planner() {
  const [drawing, setDrawing] = useState({ ...emptyPlan, past: [] });
  const [selectedId, setSelectedId] = useState(null);
  const [selectedMotionKey, setSelectedMotionKey] = useState(null);
  const [dragPreview, setDragPreview] = useState(null);
  const { smooth, reverse, touchWaypointKind, spacing, length, width, motorEncoderOdometry, motorEncoderMultiplier } = drawing.settings;
  const [draftReady, setDraftReady] = useState(false);
  const [draftUnavailable, setDraftUnavailable] = useState(false);
  const [fileError, setFileError] = useState("");
  const [loadingPlan, setLoadingPlan] = useState(false);
  const [frames, setFrames] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [speed, setSpeed] = useState(1);
  const [exportedPath, setExportedPath] = useState("");
  const [exportedSetup, setExportedSetup] = useState("");
  const [showChassisSetup, setShowChassisSetup] = useState(false);
  const code = showChassisSetup ? exportedSetup : exportedPath;
  const [copyStatus, setCopyStatus] = useState("");
  const [inspectorView, setInspectorView] = useState(null);
  const [waypointsOpen, setWaypointsOpen] = useState(false);
  const pointer = useRef(null);
  const nextId = useRef(1);
  const dialog = useRef(null);
  const filesDialog = useRef(null);
  const fileInput = useRef(null);
  const lastDraft = useRef("");
  const settingsToggle = useRef(null);
  const movementsToggle = useRef(null);
  const movementsPanel = useRef(null);
  const startHeadingInput = useRef(null);
  const waypointsToggle = useRef(null);
  const codeBox = useRef(null);
  const fieldRef = useRef(null);
  const elapsedRef = useRef(0);

  const points = useMemo(() => dragPreview
    ? drawing.points.map((point) => point.id === dragPreview.id ? { ...point, ...dragPreview } : point)
    : drawing.points, [drawing.points, dragPreview]);
  const [start, ...steps] = points;
  const waypoints = steps.filter((point) => !MOVEMENT_TYPES[point.kind]);
  const mapPoints = points.filter((point) => !MOVEMENT_TYPES[point.kind] || MOVEMENT_TYPES[point.kind].point);
  const savedPlan = useMemo(() => planMotions(drawing.points[0], drawing.points.slice(1), { spacing, smooth }, drawing.overrides),
    [drawing.points, spacing, smooth, drawing.overrides]);
  const plan = useMemo(() => dragPreview
    ? planMotions(points[0], points.slice(1), { spacing, smooth }, drawing.overrides)
    : savedPlan, [dragPreview, points, spacing, smooth, drawing.overrides, savedPlan]);
  const estimatedTime = useMemo(() => (estimateDuration(savedPlan) / 1000).toFixed(1), [savedPlan]);
  const hasEstimate = savedPlan.motions.length > 0;
  const { route, motions, finish } = plan;
  const selected = waypoints.find((point) => point.id === selectedId);
  const selectedMotion = motions.find((motion) => motion.key === selectedMotionKey);
  const selectedSwing = selectedMotion && MOVEMENT_TYPES[selectedMotion.kind].swing ? selectedMotion : null;
  const firstSwing = selectedSwing?.key === motions[0]?.key ? selectedSwing : null;
  const editedMotion = selectedMotion ?? motions.findLast((motion) => selected
    && motion.waypointId === selected.id && MOVEMENT_TYPES[motion.kind].drive) ?? motions[0];
  const canRun = motions.length > 0;
  const duration = frames ? (frames.length - 1) * STEP_MS : 0;
  const playbackLabel = playing ? "Pause" : frames && elapsed < duration ? "Resume" : "Simulate";
  const routeLength = route.slice(1).reduce((total, point, i) => total + distance(route[i], point), 0);
  const trace = useMemo(() => frames && pointsString(frames.filter((_, i) => i % 4 === 0 || i === frames.length - 1)), [frames]);
  const simPose = frames && frames[Math.min(frames.length - 1, Math.floor(elapsed / STEP_MS))];
  const activeMotion = simPose && motions[Math.max(0, simPose.motion - 1)];
  const activeWaypointId = activeMotion?.waypointId;
  const activeWaypoint = mapPoints.find((point) => point.id === activeWaypointId);
  const showActiveTarget = activeMotion && MOVEMENT_TYPES[activeMotion.kind].point
    && (!activeWaypoint || distance(activeMotion, activeWaypoint) > 1);
  const playbackSpeed = useRef(speed);

  useEffect(() => {
    const restored = restoreDraft();
    lastDraft.current = serializePlan(restored ?? emptyPlan);
    if (restored) {
      nextId.current = restored.points.reduce((max, point) => Math.max(max, point.id + 1), 1);
      setDrawing({ ...restored, past: [] });
    }
    setDraftReady(true);
  }, []);

  useEffect(() => {
    if (!draftReady) return;
    const serialized = serializePlan(drawing);
    if (serialized === lastDraft.current) return;
    const saved = storeDraft(serialized);
    if (saved) lastDraft.current = serialized;
    setDraftUnavailable(!saved);
  }, [drawing, draftReady]);

  useEffect(() => { playbackSpeed.current = speed; }, [speed]);

  useEffect(() => {
    if (!playing) return;
    let handle;
    let previous;
    function play(now) {
      const delta = previous === undefined ? 0 : now - previous;
      previous = now;
      elapsedRef.current = Math.min(duration, elapsedRef.current + Math.min(100, delta) * playbackSpeed.current);
      setElapsed(elapsedRef.current);
      if (elapsedRef.current < duration) handle = requestAnimationFrame(play);
      else setPlaying(false);
    }
    handle = requestAnimationFrame(play);
    return () => cancelAnimationFrame(handle);
  }, [playing, duration]);

  function resetPlayback() {
    setFrames(null);
    setPlaying(false);
    setTime(0);
  }

  function setTime(time) {
    elapsedRef.current = time;
    setElapsed(time);
  }

  function changeDrawing(update) {
    resetPlayback();
    setDrawing(({ past, ...current }) => ({
      ...current, ...update(current),
      past: [...past.slice(-99), { points: current.points, overrides: current.overrides }],
    }));
  }

  function changePoints(update) {
    changeDrawing((current) => ({ ...current, points: update(current.points) }));
  }

  function undo() {
    resetPlayback();
    setDrawing((current) => current.past.length
      ? { ...current, ...current.past.at(-1), past: current.past.slice(0, -1) }
      : current);
  }

  function clearPath() {
    changeDrawing((current) => ({ points: [current.points[0]], overrides: {} }));
    setSelectedId(null);
    setSelectedMotionKey(null);
  }

  function updatePoint(id, changes) {
    changePoints((items) => items.map((point) => point.id === id ? { ...point, ...changes } : point));
  }

  function selectPoint(point) {
    setSelectedId(point.id);
    setSelectedMotionKey(MOVEMENT_TYPES[point.kind] ? "step:" + point.id : null);
  }

  function addPoint(pos, kind = "curve") {
    const point = { id: nextId.current++, ...pos, kind, heading: null, reverse };
    changePoints((items) => [...items, point]);
    selectPoint(point);
  }

  function addMovement(kind) {
    const type = MOVEMENT_TYPES[kind];
    const pos = coordinate(finish.x + (finish.x > WAYPOINT_LIMIT - 12 ? -12 : 12), finish.y);
    const point = {
      id: nextId.current++, ...movementDefaults(kind), ...pos, kind,
      heading: normalize(finish.heading + (type.drive ? 0 : 90)),
      reverse: Boolean(type.point || type.swing) && reverse,
      autoSwingSide: Boolean(type.swing),
    };
    changePoints((items) => [...items, point]);
    selectPoint(point);
  }

  function updateMovement(motion, updates) {
    if (motion.explicit) {
      const changedSwingSide = MOVEMENT_TYPES[motion.kind].swing && (updates.reverse !== undefined || updates.side !== undefined);
      updatePoint(motion.id, changedSwingSide ? { ...updates, autoSwingSide: updates.reverse !== undefined } : updates);
    } else {
      changeDrawing((current) => ({
        ...current,
        overrides: {
          ...current.overrides,
          [motion.key]: { ...current.overrides[motion.key], ...updates },
        },
      }));
    }
  }

  function removePoint(id) {
    if (id === DEFAULT_START.id) return;
    changePoints((items) => items.filter((point) => point.id !== id));
    if (selectedId === id) setSelectedId(null);
    if (selectedMotionKey === "step:" + id) setSelectedMotionKey(null);
  }

  function fieldPosition(event) {
    const box = event.currentTarget.getBoundingClientRect();
    return {
      x: (event.clientX - box.left) / box.width * FIELD_SIZE - FIELD_HALF,
      y: FIELD_HALF - (event.clientY - box.top) / box.height * FIELD_SIZE,
    };
  }

  function fromEvent(event) {
    const { x, y } = fieldPosition(event);
    return coordinate(x, y);
  }

  function pointerDown(event) {
    if (!event.isPrimary || event.button !== 0) return;
    const target = event.target.closest("[data-waypoint]");
    const headingHandle = Boolean(event.target.closest("[data-start-heading]"));
    const aim = event.target.closest("[data-swing-aim]");
    const id = aim ? Number(aim.dataset.swingAim) : headingHandle ? DEFAULT_START.id : target ? Number(target.dataset.waypoint) : null;
    const swing = id !== DEFAULT_START.id ? motions.find((motion) => motion.id === id && MOVEMENT_TYPES[motion.kind].swing) : null;
    const swingOrigin = Boolean(aim?.hasAttribute("data-swing-origin"));
    if (id === DEFAULT_START.id || swing) event.preventDefault();
    if (id !== null) {
      selectPoint(points.find((point) => point.id === id));
      if (event.shiftKey && id !== DEFAULT_START.id && !aim) {
        removePoint(id);
        return;
      }
    }
    pointer.current = { key: event.pointerId, id, headingHandle, swing, swingOrigin, x: event.clientX, y: event.clientY };
    event.currentTarget.setPointerCapture(event.pointerId);
  }

  function pointerMove(event) {
    const active = pointer.current;
    if (!active || active.key !== event.pointerId) return;
    if (Math.hypot(event.clientX - active.x, event.clientY - active.y) > 3) active.moved = true;
    if (active.id !== null && active.moved) {
      const origin = drawing.points.find((point) => point.id === active.id);
      if (!origin) return;
      if (active.swing) {
        const { swing } = active;
        const target = fieldPosition(event);
        if (distance(swing.origin, target) < 0.5) return;
        const changes = swing.kind === "swingToHeading"
          ? { heading: normalize(round(bearing(swing.origin, target), 1)) }
          : coordinate(target.x, target.y, FIELD_HALF);
        active.preview = { id: swing.id, ...changes, side: swing.side, autoSwingSide: true };
        setDragPreview(active.preview);
        return;
      }
      if (active.headingHandle) {
        const target = fieldPosition(event);
        if (distance(origin, target) < 0.5) return;
        active.preview = { id: origin.id, heading: normalize(round(bearing(origin, target), 1)) };
        setDragPreview(active.preview);
        return;
      }
      const limit = origin.id === DEFAULT_START.id || MOVEMENT_TYPES[origin.kind] ? FIELD_HALF : WAYPOINT_LIMIT;
      const box = event.currentTarget.getBoundingClientRect();
      active.preview = { id: active.id, ...coordinate(
        origin.x + (event.clientX - active.x) / box.width * FIELD_SIZE,
        origin.y - (event.clientY - active.y) / box.height * FIELD_SIZE, limit,
      ) };
      setDragPreview(active.preview);
    }
  }

  function editStartHeading() {
    const input = startHeadingInput.current;
    if (!input.getClientRects().length) flushSync(() => setInspectorView("settings"));
    input.focus();
    input.select();
  }

  function pointerUp(event) {
    const active = pointer.current;
    if (!active || active.key !== event.pointerId) return;
    pointer.current = null;
    if (active.id === null && !active.moved) {
      const kind = event.pointerType === "mouse" ? "curve" : touchWaypointKind;
      addPoint(fromEvent(event), kind);
    } else if (active.preview) {
      if (!active.headingHandle || active.preview.heading !== drawing.points[0].heading) {
        updatePoint(active.id, active.preview);
      }
    } else if (!active.moved && (active.id === DEFAULT_START.id
      || (active.swingOrigin && distance(start, fieldPosition(event)) <= 3.5))) {
      selectPoint(start);
      editStartHeading();
    }
    setDragPreview(null);
  }

  function playSimulation() {
    if (!canRun) return;
    if (frames) {
      if (elapsed >= duration) setTime(0);
      setPlaying(!playing);
      return;
    }
    setFrames(simulate(plan));
    setTime(0);
    setPlaying(true);
  }

  function openExport() {
    const multiplier = motorEncoderOdometry ? motorEncoderMultiplier : null;
    setExportedPath(exportCode(plan, { width, length, motorEncoderMultiplier: multiplier }));
    setExportedSetup(multiplier === null ? "" : exportMotorEncoderSetup(multiplier));
    setShowChassisSetup(false);
    setCopyStatus("");
    dialog.current.showModal();
  }

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code);
      setCopyStatus("Copied");
    } catch {
      codeBox.current.focus();
      codeBox.current.select();
      setCopyStatus("Code selected. Press Ctrl+C or use your browser’s Copy command.");
    }
  }

  function downloadCode() {
    downloadText(code, showChassisSetup ? "qcu2_chassis_setup.txt" : "exported_path.cpp", "text/plain");
  }

  function updatePlanSettings(changes, resetSimulation = false) {
    if (resetSimulation) resetPlayback();
    setDrawing((current) => ({ ...current, settings: { ...current.settings, ...changes } }));
  }

  async function loadPlan(event) {
    const file = event.currentTarget.files?.[0];
    event.currentTarget.value = "";
    if (!file) return;

    setLoadingPlan(true);
    setFileError("");
    try {
      if (file.size > 1_000_000) throw new Error("Choose a plan JSON file under 1 MB.");
      const loaded = parsePlan(await file.text());
      nextId.current = loaded.points.reduce((max, point) => Math.max(max, point.id + 1), nextId.current);
      setDrawing(({ past, ...current }) => ({ ...loaded, past: [...past.slice(-99), current] }));
      resetPlayback();
      pointer.current = null;
      setDragPreview(null);
      setSelectedId(null);
      setSelectedMotionKey(null);
      setInspectorView(null);
      setWaypointsOpen(false);
      filesDialog.current.close();
    } catch (error) {
      setFileError(error instanceof Error ? error.message : "The plan could not be loaded.");
    } finally {
      setLoadingPlan(false);
    }
  }

  function addFromKeyboard() {
    addPoint(coordinate(finish.x + (finish.x > WAYPOINT_LIMIT - 12 ? -12 : 12), finish.y), touchWaypointKind);
  }

  function showMovementParameters() {
    if (settingsToggle.current.getClientRects().length) {
      flushSync(() => setInspectorView("movements"));
    }
    movementsPanel.current.focus();
  }

  function shortcuts(event) {
    if (event.key === "Escape" && inspectorView && !event.target.closest("dialog")) {
      setInspectorView(null);
      const toggle = inspectorView === "movements" && movementsToggle.current.getClientRects().length
        ? movementsToggle.current : settingsToggle.current;
      toggle.focus();
    } else if (event.key === "Escape" && waypointsOpen && !event.target.closest("dialog")) {
      setWaypointsOpen(false);
      waypointsToggle.current.focus();
    }
    if (event.target.closest("input, select, textarea, dialog")) return;
    if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "z" && drawing.past.length) {
      event.preventDefault();
      undo();
    }
    if ((event.key === "Delete" || event.key === "Backspace") && (selected || selectedMotion?.explicit)) {
      event.preventDefault();
      removePoint(selected?.id ?? selectedMotion.id);
    }
  }

  return <main className="path-planner" onKeyDown={shortcuts}>
    <header className="topbar">
      <div className="topbar-inner">
        <div className="brand">
          <Image className="brand-logo site-logo" src="/path-planner/qcu-robotics-logo.png" alt="" width={46} height={46} loading="eager" unoptimized />
          <div><h1>Path Planner</h1><p>QCU Robotics</p></div>
        </div>
        <div className="topbar-tools">
          <button type="button" className="button plan-files-button" aria-haspopup="dialog" onClick={() => {
            setFileError("");
            filesDialog.current.showModal();
          }}>Files</button>
          <button className="button settings-toggle" ref={settingsToggle} aria-expanded={Boolean(inspectorView)} aria-controls="planner-settings"
            onClick={() => setInspectorView(inspectorView ? null : "settings")}>{inspectorView ? "Back to map" : "Plan"}</button>
        </div>
      </div>
    </header>
    <div className={["workspace", inspectorView && "settings-open", inspectorView === "movements" && "movements-open", waypointsOpen && "waypoints-open"].filter(Boolean).join(" ")}>
      <section className="panel field-panel" aria-labelledby="field-title">
        <div className="map-toolbar">
          <div className="field-title"><h2 id="field-title">Competition field</h2><p>VEX Push Back · 12 × 12 ft</p></div>
          <div className="touch-map-controls">
            <select aria-label="Waypoint type" value={touchWaypointKind}
              onChange={(event) => updatePlanSettings({ touchWaypointKind: event.target.value })}>
              <option value="curve">Curve</option>
              <option value="straight">Straight</option>
            </select>
            <button type="button" className="button map-backward" aria-pressed={reverse}
              title="Drive new movements backward" onClick={() => updatePlanSettings({ reverse: !reverse })}>
              Backward
            </button>
          </div>
          <p className="map-instructions">Left-click for curve · Right-click for straight</p>
          <button className="button waypoints-toggle" ref={waypointsToggle} aria-controls="waypoint-dock"
            aria-expanded={waypointsOpen} aria-label="Waypoints" title="Waypoints"
            onClick={() => setWaypointsOpen(!waypointsOpen)}>
            <Icon name="list" /><span>Waypoints</span>
          </button>
          <div className="map-actions">
            <button className="icon-button" aria-label="Undo" title="Undo (Ctrl+Z)"
              disabled={!drawing.past.length} onClick={undo}><Icon name="undo" /></button>
            <button className="icon-button map-clear" aria-label="Clear path" title="Clear path"
              disabled={!steps.length} onClick={clearPath}>
              <Icon name="trash" />
            </button>
          </div>
        </div>

        <div className="map-stage">
          <div className="field-frame">
            <div className="ruler horizontal" aria-hidden="true"><span>−72</span><span>−36</span><span>0</span><span>+36</span><span>+72 in</span></div>
            <div className="ruler vertical" aria-hidden="true"><span>+72</span><span>+36</span><span>0</span><span>−36</span><span>−72</span></div>
            <svg ref={fieldRef} className="field" viewBox="0 0 144 144"
              aria-label={selectedSwing ? "Field map. Drag the swing robot or its aim handle." : "Field map. Tap to place a waypoint."}
              tabIndex={0} onPointerDown={pointerDown} onPointerMove={pointerMove} onPointerUp={pointerUp}
              onPointerCancel={(event) => {
                if (pointer.current?.key === event.pointerId) {
                  pointer.current = null;
                  setDragPreview(null);
                }
              }}
              onContextMenu={(event) => {
                event.preventDefault();
                if (event.nativeEvent.pointerType === "touch" || event.target.closest("[data-start-heading], [data-swing-aim]")) return;
                const target = event.target.closest("[data-waypoint]");
                if (!target) {
                  addPoint(fromEvent(event), "straight");
                  return;
                }
                const point = waypoints.find((item) => item.id === Number(target.dataset.waypoint));
                if (point && point.kind !== "straight") updatePoint(point.id, { kind: "straight" });
              }}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  addFromKeyboard();
                }
              }}>
              <CompetitionFieldMap />
              {route.length > 1 && <g pointerEvents="none">
                <polyline className="route-shadow" points={pointsString(route)} />
                {route.slice(1).map((point, index) => <line key={index}
                  className={point.reverse ? "route reverse" : "route"}
                  x1={mapX(route[index].x)} y1={mapY(route[index].y)} x2={mapX(point.x)} y2={mapY(point.y)} />)}
              </g>}
              {trace && <polyline className="sim-trace" points={trace} pointerEvents="none" />}
              {route.length > 1 && <Footprint pose={finish} width={width} length={length} appearance="end" />}
              <Footprint pose={start} width={width} length={length} appearance="start" />
              {simPose && <Footprint pose={simPose} width={width} length={length} appearance="sim" />}
              {showActiveTarget && <circle className="active-target" cx={mapX(activeMotion.x)} cy={mapY(activeMotion.y)} r="1.6" />}
              {selectedSwing && <SwingAim motion={selectedSwing} width={width} length={length} />}
              {mapPoints.map((point, index) => {
                const isStart = point.id === DEFAULT_START.id;
                return <g key={point.id} data-waypoint={point.id}
                  role={isStart ? "button" : undefined} tabIndex={isStart ? 0 : undefined}
                  aria-label={isStart ? "Edit start heading" : undefined}
                  onKeyDown={isStart ? (event) => {
                    if (event.key !== "Enter" && event.key !== " ") return;
                    event.preventDefault();
                    event.stopPropagation();
                    editStartHeading();
                  } : undefined}
                  onClick={isStart ? (event) => { if (event.detail === 0) editStartHeading(); } : undefined}
                  transform={`translate(${mapX(point.x)} ${mapY(point.y)})`}
                  className={["waypoint", (point.id === selectedId || selectedMotion?.id === point.id) && "selected",
                    point.id === activeWaypointId && "active"].filter(Boolean).join(" ")}>
                  {isStart && <title>Click to edit heading. Drag to move the start.</title>}
                  <circle className="waypoint-hit" r="3.5" />
                  {point.id === activeWaypointId && <circle className="active-waypoint-ring" r="4.6" />}
                  {point.kind === "curve"
                    ? <circle className="marker" r="3.15" />
                    : <rect className="marker" x="-3" y="-3" width="6" height="6" rx=".75" />}
                  <text y=".09" dominantBaseline="central" textAnchor="middle">{isStart ? "S" : index}</text>
                </g>;
              })}
              <g className="start-heading-handle" data-start-heading="" aria-hidden="true"
                transform={`translate(${mapX(start.x)} ${mapY(start.y)}) rotate(${start.heading})`}>
                <title>Drag to set the starting heading</title>
                <circle className="start-heading-hit" cx="0" cy={-length / 2} r="1.9" />
                <circle className="start-heading-grip" cx="0" cy={-length / 2} r="1.6" />
              </g>
              {firstSwing && <rect className="swing-aim swing-body-hit" data-swing-aim={firstSwing.id} data-swing-origin=""
                transform={poseTransform(start)} x={-width / 2} y={-length / 2} width={width} height={length} rx="1.1">
                <title>Drag the starting robot to aim the first swing</title>
              </rect>}
              {selectedSwing && <SwingAim motion={selectedSwing} width={width} length={length} drawHandle />}
            </svg>
          </div>
        </div>

        {frames && <div className="playback">
          <input type="range" aria-label="Simulation timeline" min="0" max={duration || 1} step="1"
            value={Math.round(elapsed)} onChange={(event) => { setPlaying(false); setTime(Number(event.target.value)); }} />
          <span className="measure">{(elapsed / 1000).toFixed(1)} / {(duration / 1000).toFixed(1)} s</span>
          <select aria-label="Playback speed" value={speed} onChange={(event) => setSpeed(Number(event.target.value))}>
            <option value=".5">0.5×</option><option value="1">1×</option><option value="2">2×</option><option value="4">4×</option>
          </select>
        </div>}
        <div className="map-footer">
          <span><i className="legend start-key" />Start
            {route.length > 1 && <><i className="legend end-key" />Finish</>}
            {frames && <><i className="legend sim-key" /><span className="simulation-key-label">Simulated</span></>}
          </span>
          <div className="map-summary">
            <span className="measure">{routeLength.toFixed(1)} in
              <span className="route-movement-count"> · {motions.length} {motions.length === 1 ? "movement" : "movements"}</span>
            </span>
            {hasEstimate && <span className="plan-estimate">Est. total <strong>{estimatedTime} s</strong></span>}
          </div>
        </div>
      </section>

      <aside className="waypoint-dock" id="waypoint-dock" aria-label="Waypoints">
        <section className="panel waypoints">
          <div className="panel-heading">
            <h2>Waypoints <span className="count">{waypoints.length}</span></h2>
            <button className="icon-button" aria-label="Add waypoint" title="Add waypoint" onClick={addFromKeyboard}><Icon name="plus" /></button>
          </div>
          {waypoints.length > 0
            ? <ol className="waypoint-list">
              {waypoints.map((point) => <li key={point.id}>
                <button aria-current={activeWaypointId === point.id ? "step" : undefined}
                  aria-pressed={selectedId === point.id} onClick={() => selectPoint(point)}>
                  <span className={`number-chip ${point.kind}`}>{mapPoints.indexOf(point)}</span>
                  <span>{`Waypoint ${mapPoints.indexOf(point)}`}</span>
                  <span className="measure">{point.x.toFixed(1)}, {point.y.toFixed(1)}</span>
                </button>
              </li>)}
            </ol>
            : <p className="empty">Click or tap the field to add a waypoint.</p>}
          {selected && <div className="waypoint-editor" key={selected.id}>
            <div className="editor-heading">
              <strong>Waypoint {mapPoints.indexOf(selected)}</strong>
              <button className="icon-button" aria-label="Delete selected waypoint" onClick={() => removePoint(selected.id)}><Icon name="trash" /></button>
            </div>
            <div className="inputs">
              <Coordinates value={selected} onChange={(updates) => updatePoint(selected.id, updates)} />
            </div>
            <div className="inputs">
              <label className="number-field">Type
                <select value={selected.kind} onChange={(event) => updatePoint(selected.id, { kind: event.target.value })}>
                  <option value="curve">Curve</option><option value="straight">Straight</option>
                </select>
              </label>
              <NumberField label="Heading" value={selected.heading} unit="°" min={-360} max={360}
                placeholder="Auto"
                onCommit={(value) => updatePoint(selected.id, { heading: value === null ? null : normalize(value) })} />
            </div>
            {motions.some((motion) => motion.waypointId === selected.id) &&
              <button className="button" onClick={showMovementParameters}>Movement parameters</button>}
          </div>}
        </section>
      </aside>

      <aside className="inspector" id="planner-settings" aria-label="Planner settings">
        <section className="panel settings">
          <h2>Absolute start pose</h2>
          <div className="inputs start-inputs">
            <Coordinates value={start} limit={FIELD_HALF} onChange={(updates) => updatePoint(start.id, updates)} />
            <NumberField inputRef={startHeadingInput} label="Heading" value={start.heading} min={-360} max={360} unit="°"
              onCommit={(value) => { if (value !== null) updatePoint(start.id, { heading: normalize(value) }); }} />
          </div>
        </section>

        <section className="panel settings">
          <h2>Odometry</h2>
          <label className="check-row">
            <input type="checkbox" checked={motorEncoderOdometry}
              onChange={(event) => updatePlanSettings({ motorEncoderOdometry: event.target.checked })} />
            <span>Use motor encoders + IMU</span>
          </label>
          {motorEncoderOdometry && <FieldWithHelp label="distance multiplier" helpText={(
            <>Corrects motor-encoder distance. At 1.0000, drive straight and divide the tape-measured
              distance by the distance LemLib reports. For example, 60 in ÷ 57 in = 1.0526.</>
          )}>
            <NumberField label="Distance multiplier" value={motorEncoderMultiplier.toFixed(4)} min={0.01} max={10} precision={4}
              onCommit={(value) => updatePlanSettings({ motorEncoderMultiplier: value ?? 1 })} />
          </FieldWithHelp>}
        </section>

        <section className="panel settings">
          <h2>Draw path</h2>
          <label className="check-row"><input type="checkbox" checked={reverse} onChange={(event) => updatePlanSettings({ reverse: event.target.checked })} />
            <span>Drive new movements backward</span></label>
          <button type="button" className="button settings-clear" disabled={!steps.length} onClick={clearPath}>
            <Icon name="trash" />Clear path
          </button>
        </section>

        <section className="panel waypoints movement-panel" ref={movementsPanel} tabIndex={-1} aria-labelledby="movements-title">
          <div className="panel-heading">
            <h2 id="movements-title">Movements <span className="count">{motions.length}</span></h2>
            {hasEstimate && <span className="plan-estimate">Est. total <strong>{estimatedTime} s</strong></span>}
          </div>
          <div className="movement-buttons" aria-label="Add movement">
            {Object.entries(MOVEMENT_TYPES).map(([kind, { label }]) =>
              <button key={kind} className="button" onClick={() => addMovement(kind)}>{label}</button>)}
          </div>
          <form className="movement-picker" onSubmit={(event) => {
            event.preventDefault();
            const kind = new FormData(event.currentTarget).get("kind");
            if (kind) addMovement(kind);
          }}>
            <select name="kind" aria-label="Movement type" defaultValue="" required>
              <option value="" disabled>Choose movement</option>
              {Object.entries(MOVEMENT_TYPES).map(([kind, { label }]) =>
                <option key={kind} value={kind}>{label}</option>)}
            </select>
            <button type="submit" className="button" aria-label="Add movement">Add</button>
          </form>
          {motions.length > 0 && <ol className="waypoint-list">
            {motions.map((motion, index) => <li key={motion.key}>
              <button aria-current={activeMotion?.key === motion.key ? "step" : undefined}
                aria-pressed={editedMotion?.key === motion.key} onClick={() => {
                setSelectedMotionKey(motion.key);
                setSelectedId(motion.id ?? null);
              }}>
                <span className="number-chip">{index + 1}</span>
                <span>{MOVEMENT_TYPES[motion.kind].label}</span>
                <span className="measure">{MOVEMENT_TYPES[motion.kind].point
                  ? [motion.x.toFixed(1), motion.y.toFixed(1)].join(", ")
                  : motion.heading.toFixed(1) + "°"}</span>
              </button>
            </li>)}
          </ol>}
          {editedMotion && <MovementEditor key={editedMotion.key} motion={editedMotion}
            onChange={(updates) => updateMovement(editedMotion, updates)}
            onAim={() => {
              setSelectedMotionKey(editedMotion.key);
              setWaypointsOpen(false);
              flushSync(() => setInspectorView(null));
              fieldRef.current.focus();
            }}
            onDelete={editedMotion.explicit ? () => removePoint(editedMotion.id) : undefined} />}
        </section>
        <section className="panel settings">
          <h2>Robot dimensions</h2>
          <div className="inputs">
            <NumberField label="Length" value={length} unit="in" min={1} max={FIELD_SIZE} onCommit={(value) => updatePlanSettings({ length: value ?? DEFAULT_PLAN_SETTINGS.length })} />
            <NumberField label="Width" value={width} unit="in" min={1} max={FIELD_SIZE} onCommit={(value) => updatePlanSettings({ width: value ?? DEFAULT_PLAN_SETTINGS.width })} />
          </div>
        </section>

        <section className="panel settings">
          <h2>Path settings</h2>
          <label className="check-row"><input type="checkbox" checked={smooth} onChange={(event) => updatePlanSettings({ smooth: event.target.checked }, true)} />
            <span>Smooth curves</span></label>
          <details className="advanced-settings">
            <summary>Advanced curve settings</summary>
            <FieldWithHelp label="curve spacing" helpText={(
              <>Distance between generated targets on smoothed curves. Smaller values add more targets.
                Leave it at {DEFAULT_SPACING} inches for most paths. Straight segments use their own targets.</>
            )}>
              <NumberField label="Curve spacing" unit="in" min={2} max={FIELD_SIZE} value={spacing} disabled={!smooth}
                onCommit={(value) => updatePlanSettings({ spacing: value ?? DEFAULT_SPACING }, true)} />
            </FieldWithHelp>
          </details>
        </section>

      </aside>
    </div>

    <div className="header-actions">
      <button type="button" className="button movements-toggle" ref={movementsToggle} aria-controls="planner-settings"
        aria-expanded={inspectorView === "movements"}
        onClick={() => {
          if (inspectorView === "movements") setInspectorView(null);
          else showMovementParameters();
        }}>Movements</button>
      <button className="button simulate-button" disabled={!canRun} aria-label={playbackLabel} onClick={playSimulation}>
        <Icon name={playing ? "pause" : "play"} /><span className="action-label">{playbackLabel}</span>
      </button>
      <button className="button primary export-button" aria-label="Export code" onClick={openExport}>
        <Icon name="code" /><span className="action-label">Export code</span>
      </button>
    </div>

    <dialog ref={filesDialog} className="plan-files-dialog" aria-labelledby="plan-files-title">
      <div className="panel-heading">
        <h2 id="plan-files-title">Plan files</h2>
        <button className="icon-button" aria-label="Close plan files" onClick={() => filesDialog.current.close()}><Icon name="close" /></button>
      </div>
      <div className="plan-files-content">
        <label hidden>
          Plan JSON file
          <input ref={fileInput} type="file" accept=".json,application/json" onChange={loadPlan} />
        </label>
        <p>{draftUnavailable
          ? "Temporary browser storage is unavailable. Save the plan file to keep your work."
          : "This browser keeps your draft for seven days after the last edit."}</p>
        {fileError && <p role="alert">{fileError}</p>}
        <div className="plan-file-actions">
          <button className="button" disabled={loadingPlan} onClick={() => fileInput.current.click()}>
            {loadingPlan ? "Loading plan" : "Load plan"}
          </button>
          <button className="button primary" onClick={() => downloadText(serializePlan(drawing, 2) + "\n", "qcu-path-plan.json", "application/json")}>
            Save plan
          </button>
        </div>
      </div>
    </dialog>

    <dialog ref={dialog} aria-labelledby="export-title">
      <div className="panel-heading">
        <div><h2 id="export-title">Export code</h2>
          <p>{showChassisSetup ? "Replace the drivetrain and sensors declarations in src/main.cpp." : "LemLib C++ · exported_path.cpp"}</p>
        </div>
        <button className="icon-button" aria-label="Close export" onClick={() => dialog.current.close()}><Icon name="close" /></button>
      </div>
      {exportedSetup && <div className="export-views" aria-label="Export sections">
        <button type="button" className="button" aria-pressed={!showChassisSetup}
          onClick={() => { setShowChassisSetup(false); setCopyStatus(""); }}>Autonomous path</button>
        <button type="button" className="button" aria-pressed={showChassisSetup}
          onClick={() => { setShowChassisSetup(true); setCopyStatus(""); }}>Chassis setup</button>
      </div>}
      <textarea ref={codeBox} className="code-preview" aria-label="Generated C++" value={code} readOnly spellCheck={false} wrap="off" />
      <div className="dialog-footer">
        <span role="status">{copyStatus}</span>
        <button className="button" onClick={downloadCode}>{showChassisSetup ? "Download setup" : "Download .cpp"}</button>
        <button className="button primary" onClick={copyCode}>Copy code</button>
      </div>
    </dialog>
  </main>;
}
