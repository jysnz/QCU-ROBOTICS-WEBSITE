"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize, RotateCcw, RotateCw } from "lucide-react";
import CompetitionFieldMap from "../components/CompetitionFieldMap";
import { clamp, FIELD_HALF, FIELD_SIZE, normalize } from "../path-planner/planner.mjs";

const START_INSET = 18;
const initialRobots = [
  { id: "red-15", alliance: "Red", size: 15, x: START_INSET, y: FIELD_HALF, heading: 90 },
  { id: "red-24", alliance: "Red", size: 24, x: FIELD_HALF, y: FIELD_SIZE - START_INSET, heading: 0 },
  { id: "blue-24", alliance: "Blue", size: 24, x: FIELD_HALF, y: START_INSET, heading: 180 },
  { id: "blue-15", alliance: "Blue", size: 15, x: FIELD_SIZE - START_INSET, y: FIELD_HALF, heading: 270 },
];

const MARKER_SIZE = 18;
const MARKER_HALF = MARKER_SIZE / 2;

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

const robotLabel = ({ alliance, size }) => `${alliance} ${size}″`;

function fieldPoint(event, field) {
  const matrix = field.getScreenCTM();
  return matrix && new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
}

export default function StrategyBoard() {
  const [robots, setRobots] = useState(initialRobots);
  const [selectedId, setSelectedId] = useState(initialRobots[0].id);
  const [mapExpanded, setMapExpanded] = useState(false);
  const field = useRef(null);
  const drag = useRef(null);
  const mapDialog = useRef(null);
  const fullscreenStage = useRef(null);
  const selected = robots.find((robot) => robot.id === selectedId);

  useEffect(() => {
    const stage = fullscreenStage.current;
    const dialog = mapDialog.current;
    const handleFullscreenChange = () => {
      if (document.fullscreenElement !== stage) dialog.close();
    };
    stage.addEventListener("fullscreenchange", handleFullscreenChange);
    return () => stage.removeEventListener("fullscreenchange", handleFullscreenChange);
  }, []);

  function updateRobot(id, update, movement) {
    setRobots((current) => current.map((robot) => {
      if (robot.id !== id) return robot;
      const next = { ...robot, ...update(robot) };
      const angle = next.heading * Math.PI / 180;
      const extent = MARKER_HALF * (Math.abs(Math.cos(angle)) + Math.abs(Math.sin(angle)));
      next.x = clamp(next.x, extent, FIELD_SIZE - extent);
      next.y = clamp(next.y, extent, FIELD_SIZE - extent);
      if (movement && (next.x !== robot.x || next.y !== robot.y)) {
        const points = robot.trail?.movement === movement ? robot.trail.points : [`${robot.x},${robot.y}`];
        next.trail = { movement, points: [...points, `${next.x},${next.y}`] };
      }
      return next;
    }));
  }

  function startDrag(event, robot) {
    if (drag.current || (event.pointerType !== "touch" && event.button !== 0)) return;
    const point = fieldPoint(event, field.current);
    if (!point) return;
    setSelectedId(robot.id);
    drag.current = {
      id: robot.id,
      pointerId: event.pointerId,
      movement: Symbol(),
      offsetX: point.x - robot.x,
      offsetY: point.y - robot.y,
    };
    field.current.setPointerCapture(event.pointerId);
  }

  function moveDrag(event) {
    const active = drag.current;
    if (active?.pointerId !== event.pointerId) return;
    const point = fieldPoint(event, field.current);
    if (!point) return;
    updateRobot(active.id, () => ({ x: point.x - active.offsetX, y: point.y - active.offsetY }), active.movement);
  }

  function stopDrag(event) {
    if (drag.current?.pointerId === event.pointerId) drag.current = null;
  }

  function moveWithKeyboard(event, id) {
    const offset = arrowOffsets[event.key];
    if (!offset) return;
    event.preventDefault();
    const [dx, dy] = offset;
    updateRobot(id, (robot) => ({ x: robot.x + dx, y: robot.y + dy }), Symbol());
  }

  function rotate(degrees) {
    updateRobot(selectedId, (robot) => ({ heading: normalize(robot.heading + degrees) }));
  }

  async function expandMap() {
    const dialog = mapDialog.current;
    const stage = fullscreenStage.current;
    drag.current = null;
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
    drag.current = null;
    setMapExpanded(false);
    if (document.fullscreenElement === fullscreenStage.current) {
      document.exitFullscreen().catch(() => {});
    }
  }

  const controlClass = "rounded-lg border border-slate-700 px-2 py-2 text-sm text-slate-200 hover:bg-slate-800 focus-visible:outline-2 focus-visible:outline-cyan-300 sm:px-3";

  const map = (
    <div className="strategy-map" onContextMenu={(event) => event.preventDefault()}>
      <svg ref={field} className="block aspect-square overflow-hidden rounded-lg bg-slate-950 ring-1 ring-slate-700"
        viewBox={`0 0 ${FIELD_SIZE} ${FIELD_SIZE}`} aria-label="VEX Push Back field"
        onPointerMove={moveDrag} onPointerUp={stopDrag}
        onPointerCancel={stopDrag} onLostPointerCapture={stopDrag}>
        <CompetitionFieldMap />
        {robots.map(({ id, alliance, trail }) => trail && (
          <polyline key={id} points={trail.points.join(" ")} fill="none"
            stroke={allianceColors[alliance].stroke} strokeWidth="1.25" strokeOpacity="0.9"
            strokeDasharray="2.5 2.5"
            strokeLinecap="round" strokeLinejoin="round" pointerEvents="none" aria-hidden="true" />
        ))}
        {robots.map((robot) => {
          const colors = allianceColors[robot.alliance];
          return (
            <g key={robot.id} role="group" tabIndex={0} aria-label={robotLabel(robot)}
              aria-describedby="strategy-field-help"
              transform={`translate(${robot.x} ${robot.y})`}
              className="cursor-grab outline-none active:cursor-grabbing"
              onFocus={() => setSelectedId(robot.id)}
              onKeyDown={(event) => moveWithKeyboard(event, robot.id)}
              onPointerDown={(event) => startDrag(event, robot)}>
              <g transform={`rotate(${robot.heading})`}>
                <rect x={-MARKER_HALF} y={-MARKER_HALF} width={MARKER_SIZE} height={MARKER_SIZE} rx="1.2"
                  fill={colors.fill} fillOpacity={0.48} stroke={robot.id === selectedId ? "#fff" : colors.stroke}
                  strokeWidth={robot.id === selectedId ? 1.15 : 0.65} />
                <path d={`M -2 ${-MARKER_HALF + 4} L 0 ${-MARKER_HALF + 1.8} L 2 ${-MARKER_HALF + 4}`}
                  fill="none" stroke="#fff" strokeWidth="0.8" strokeLinecap="round" strokeLinejoin="round" />
              </g>
              <text textAnchor="middle" dominantBaseline="central" fontSize="4" fontWeight="700" fill="#fff"
                pointerEvents="none">{robot.size}″</text>
            </g>
          );
        })}
      </svg>
    </div>
  );

  return (
    <section className="grid grid-rows-[auto_minmax(0,1fr)_auto] gap-2" aria-label="Match strategy board">
      <div className="flex flex-wrap items-center gap-2">
        <label className="flex items-center gap-2 text-sm text-slate-300">
          <span className="sr-only sm:not-sr-only">Robot</span>
          <select className={`${controlClass} bg-slate-900`} value={selectedId}
            onChange={(event) => setSelectedId(event.target.value)}>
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
        <button type="button" className={`${controlClass} ml-auto`} onClick={() => {
          drag.current = null;
          setRobots(initialRobots);
          setSelectedId(initialRobots[0].id);
        }}>Reset field</button>
        <button type="button" className={`${controlClass} touch-manipulation`} onClick={expandMap}
          aria-label="Fullscreen map" title="Fullscreen map" aria-haspopup="dialog">
          <Maximize size={18} className="pointer-events-none" aria-hidden="true" />
        </button>
      </div>
      {mapExpanded ? <div /> : map}
      <p id="strategy-field-help" className="text-sm text-slate-400">Drag a robot or focus it and use the arrow keys to move it.</p>
      <dialog ref={mapDialog} className="strategy-map-dialog" aria-label="Fullscreen strategy map" onClose={restoreMap}>
        <div ref={fullscreenStage} className="strategy-fullscreen-stage">
          <button type="button" className={`${controlClass} touch-manipulation justify-self-end`}
            aria-label="Exit fullscreen" title="Exit fullscreen" onClick={() => mapDialog.current.close()}>
            <Minimize size={18} className="pointer-events-none" aria-hidden="true" />
          </button>
          {mapExpanded && map}
        </div>
      </dialog>
    </section>
  );
}
