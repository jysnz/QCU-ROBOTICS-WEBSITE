import { useId } from "react";
import { diagonalClusters, fieldCups, FIELD_PHOTO_SIZE, MIDFIELD_START_PIN, wallCupAxes, wallCupId, wallGroups } from "./override-game.mjs";

const photoSize = FIELD_PHOTO_SIZE;
const fieldSize = 144;
const fieldPhoto = "/path-planner/override-vex-u-field.jpg";

// Sample adjacent floor from the same photo when a pin or pair is picked up.
// Coordinates here are in photo pixels so the patches line up with the tape.
// Each row gives a pin position, a destination rectangle, and a source offset.
// The four midfield corners also specify the tape path under their pairs.
// Wall pairs use a narrower, rounded mask to preserve their two neighboring cups.
const patches = [
  ...diagonalClusters.flatMap(([position, center, shift]) => [
    [position, position - 5, center - 15, center - 59, 30, 52, shift, shift],
    [position + 5, position, center + 7, center - 15, 53, 30, shift, shift],
    [position, position + 5, center - 15, center + 7, 30, 53, shift, shift],
    [position - 5, position, center - 59, center - 15, 52, 30, shift, shift],
  ]),
  ...wallGroups.map((wall) => {
    const horizontal = wall.angle % 180 === 0;
    const width = horizontal ? 34 : 45;
    const height = horizontal ? 45 : 34;
    return [wall.pinX, wall.pinY, wall.x - width / 2, wall.y - height / 2, width, height, wall.dx, wall.dy, null, wall];
  }),
  [117, 27, 801, 166, 36, 38, -55, 55],
  [95, 49, 642, 326, 36, 37, 48, -48],
  [49, 95, 324, 642, 38, 36, -46, 46],
  [27, 117, 165, 800, 39, 37, 56, -56],
  [72, 49, 488, 330, 28, 28, 70, -13, "M488 358l14-14 14 14"],
  [95, 72, 646, 488, 28, 28, 50, 50, "M646 488l14 14-14 14"],
  [72, 95, 488, 646, 28, 28, 45, 34, "M488 646l14 14 14-14"],
  [49, 72, 329, 488, 28, 28, -44, 37, "M357 488l-14 14 14 14"],
];

const fieldPatches = [
  ...patches.map(([pinX, pinY, x, y, width, height, dx, dy, tape, wallPair]) =>
    ({ id: `field-pin-${pinX}-${pinY}`, x, y, width, height, dx, dy, tape, wallPair })
  ),
  ...fieldCups.map(({ id, photoX, photoY, dx, dy, wall }) => ({
    id, x: photoX - 22, y: photoY - 22, width: 44, height: 44, dx, dy,
    cup: { x: photoX, y: photoY, angle: wall?.angle ?? 0, radius: wall ? 12.5 : 9.5, depth: wall ? 17 : 9.5 },
  })),
  // The empty neutral goal supplies the opening behind the Midfield starting pin.
  { id: MIDFIELD_START_PIN, x: 487, y: 487, width: 30, height: 30, dx: -157, dy: -313 },
];

function WallCupEdges({ photoId, wall, usedFieldPieces }) {
  const { x, y, angle } = wall;
  // Use the outer half of each neighboring cup to restore its inner rim.
  // It was partly hidden by the pair in the starting photo.
  return (
    <g transform={`translate(${x} ${y}) rotate(${angle})`}>
      {wallCupAxes.map((axis, side) => {
        if (usedFieldPieces[wallCupId(wall, side)]) return null;
        const left = axis < 0 ? axis : axis - 14;
        return (
          <svg key={axis} x={left} y="-18" width="14" height="39" viewBox={`${left} -18 14 39`} overflow="hidden">
            <g transform={`translate(${2 * axis} 0) scale(-1 1)`}>
              <use href={`#${photoId}`} transform={`rotate(${-angle}) translate(${-x} ${-y})`} />
            </g>
          </svg>
        );
      })}
    </g>
  );
}

// Official VEX U overhead image from Figure VEXU-1, cropped to the field perimeter.
export default function OverrideField({ usedFieldPieces }) {
  const photoId = useId();
  const fadeWidth = `${photoId}-width`;
  const fadeHeight = `${photoId}-height`;
  const soften = `${photoId}-soften`;
  return (
    <g transform={`scale(${fieldSize / photoSize})`} aria-hidden="true" pointerEvents="none">
      <defs>
        <image id={photoId} href={fieldPhoto} width={photoSize} height={photoSize} />
        <linearGradient id={fadeWidth}>
          <stop offset="0" stopColor="black" />
          <stop offset=".065" stopColor="white" />
          <stop offset=".935" stopColor="white" />
          <stop offset="1" stopColor="black" />
        </linearGradient>
        <linearGradient id={fadeHeight} href={`#${fadeWidth}`} x2="0" y2="1" />
        <filter id={soften}><feGaussianBlur stdDeviation="0.85" /></filter>
      </defs>
      <use href={`#${photoId}`} />
      {fieldPatches.map(({ id, x, y, width, height, dx, dy, tape, wallPair, cup }) => {
        if (!usedFieldPieces[id]) return null;
        const maskX = `${photoId}-${id}-x`;
        const maskY = `${photoId}-${id}-y`;
        const shapeMask = `${photoId}-${id}-shape`;
        return (
          <g key={id} data-vacated-piece={id}>
            <defs>
              <mask id={maskX} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
                <rect x={x} y={y} width={width} height={height} fill={`url(#${fadeWidth})`} />
              </mask>
              <mask id={maskY} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
                <rect x={x} y={y} width={width} height={height} fill={`url(#${fadeHeight})`} />
              </mask>
              {wallPair && (
                <mask id={shapeMask} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
                  <path d="M0-17C8-17 13.5-10 13.5-4C13.5 1 12 4 12.5 8C13 13 8 19 0 19C-8 19-13 13-12.5 8C-12 4-13.5 1-13.5-4C-13.5-10-8-17 0-17Z"
                    transform={`translate(${wallPair.x} ${wallPair.y}) rotate(${wallPair.angle})`}
                    fill="white" filter={`url(#${soften})`} />
                </mask>
              )}
              {cup && (
                <mask id={shapeMask} maskUnits="userSpaceOnUse" x={x} y={y} width={width} height={height}>
                  <ellipse cx={cup.x} cy={cup.y} rx={cup.radius} ry={cup.depth}
                    transform={`rotate(${cup.angle} ${cup.x} ${cup.y})`} fill="white" filter={`url(#${soften})`} />
                </mask>
              )}
            </defs>
            <g mask={`url(#${maskX})`}>
              <g mask={`url(#${maskY})`}>
                <g mask={wallPair || cup ? `url(#${shapeMask})` : undefined}>
                  <svg x={x} y={y} width={width} height={height} viewBox={`${x + dx} ${y + dy} ${width} ${height}`} overflow="hidden">
                    <use href={`#${photoId}`} />
                  </svg>
                  {wallPair && <WallCupEdges photoId={photoId} wall={wallPair} usedFieldPieces={usedFieldPieces} />}
                </g>
              </g>
            </g>
            {tape && <path d={tape} fill="none" stroke="#f7f7f7" strokeWidth="4.8" />}
          </g>
        );
      })}
      {wallGroups.map((wall) => {
        const pairId = `field-pin-${wall.pinX}-${wall.pinY}`;
        if (usedFieldPieces[pairId] || !wallCupAxes.some((_, side) => usedFieldPieces[wallCupId(wall, side)])) return null;
        const preservePair = `${photoId}-${pairId}-preserve`;
        return (
          <g key={preservePair}>
            <defs>
              <mask id={preservePair} maskUnits="userSpaceOnUse" x={wall.x - 22} y={wall.y - 22} width="44" height="44">
                <path d="M0-16C8-16 13-10 13-3C13 4 10 5 10 8C11 13 7 17 0 17C-7 17-11 13-10 8C-10 5-13 4-13-3C-13-10-8-16 0-16Z"
                  transform={`translate(${wall.x} ${wall.y}) rotate(${wall.angle})`} fill="white" filter={`url(#${soften})`} />
              </mask>
            </defs>
            <use href={`#${photoId}`} mask={`url(#${preservePair})`} />
          </g>
        );
      })}
    </g>
  );
}
