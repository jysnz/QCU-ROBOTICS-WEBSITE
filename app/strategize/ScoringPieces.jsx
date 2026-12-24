import { useId } from "react";
import { pinTop } from "./override-game.mjs";

export const pieceColors = { Red: "#f05262", Blue: "#42adf5", Yellow: "#facc15" };

const pinFinishes = {
  Red: ["#ffa0a8", "#8d2437"],
  Blue: ["#9ddcff", "#1d5e9d"],
  Yellow: ["#fff09a", "#966710"],
};

function PinHalf({ color }) {
  const id = useId();
  const base = pieceColors[color];
  const [light, dark] = pinFinishes[color];

  return (
    <g strokeLinejoin="round">
      <defs>
        <linearGradient id={id}>
          <stop stopColor={dark} />
          <stop offset=".28" stopColor={light} />
          <stop offset=".57" stopColor={base} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
      </defs>
      <path d="M-.84-2.88C-.83-3.39.84-3.39.84-2.88L1.43-.58
        Q1.78-.5 1.78-.17V.03C1.78.55-1.78.55-1.78.03V-.17Q-1.78-.5-1.43-.58Z"
        fill={`url(#${id})`} stroke={dark} strokeWidth=".23" />
      <ellipse cy="-2.91" rx=".79" ry=".35" fill={light} stroke={dark} strokeWidth=".15" />
      <path d="M-.46-2.43l-.29 1.45" fill="none" stroke="#fff" strokeOpacity=".6" strokeWidth=".18" strokeLinecap="round" />
      <path d="M-1.53-.32Q0 .16 1.53-.32" fill="none" stroke={light} strokeOpacity=".72" strokeWidth=".18" />
    </g>
  );
}

function Pin({ top, bottom }) {
  return (
    <>
      <g transform="scale(1 -1)"><PinHalf color={bottom} /></g>
      <PinHalf color={top} />
    </>
  );
}

const upperShell = "M-2.7-2.42Q0-3.1 2.7-2.42L1.82 0Q0 .64-1.82 0Z";
const lowerShell = "M-1.82 0Q0 .62 1.82 0L2.7 2.42C2.7 3.42-2.7 3.42-2.7 2.42Z";

function Cup({ clearUp = false, pinAbove, pinBelow }) {
  const id = useId();
  const metal = `url(#${id}-opaque)`;
  const acrylic = `url(#${id}-clear)`;
  const clearSide = clearUp ? "upper" : "lower";
  const insertedPin = clearUp ? pinAbove : pinBelow;
  const visibleColor = insertedPin && (clearUp ? insertedPin.bottom ?? "Yellow" : pinTop(insertedPin));

  return (
    <g>
      {visibleColor && <title>{`Clear ${clearSide} half shows the ${visibleColor.toLowerCase()} pin half`}</title>}
      <defs>
        <linearGradient id={`${id}-opaque`}>
          <stop stopColor="#1c2836" />
          <stop offset=".34" stopColor="#66778b" />
          <stop offset=".58" stopColor="#354557" />
          <stop offset="1" stopColor="#0b1521" />
        </linearGradient>
        <linearGradient id={`${id}-clear`}>
          <stop stopColor="#b9e5ef" stopOpacity=".68" />
          <stop offset=".3" stopColor="#f2fbff" stopOpacity=".36" />
          <stop offset=".55" stopColor="#dcecf3" stopOpacity=".15" />
          <stop offset="1" stopColor="#98c4d5" stopOpacity=".66" />
        </linearGradient>
        <clipPath id={`${id}-chamber`}>
          <path d={clearUp ? upperShell : lowerShell} />
        </clipPath>
      </defs>
      <path d={clearUp ? lowerShell : upperShell} fill={metal} stroke="#172231" strokeWidth=".21" />
      {visibleColor && (
        <g clipPath={`url(#${id}-chamber)`}>
          <g transform={clearUp ? "translate(0 -2.35) scale(1 -.72)" : "translate(0 2.45) scale(1 .72)"}>
            <PinHalf color={visibleColor} />
          </g>
        </g>
      )}
      <path d={clearUp ? upperShell : lowerShell} fill={acrylic} stroke="#9cb8c5" strokeWidth=".25" />
      <path d={clearUp ? "M-2.02-1.98l.56 1.51" : "M-1.45.62l-.55 1.46"} fill="none"
        stroke="#f0fbff" strokeOpacity=".87" strokeWidth=".28" strokeLinecap="round" />
      <ellipse cy="-2.43" rx="2.67" ry=".67" fill={clearUp ? "#e4f7fb" : "#233142"} fillOpacity={clearUp ? ".28" : ".72"}
        stroke={clearUp ? "#c7e7f1" : "#a2afbb"} strokeWidth=".23" />
      <path d="M-1.82 0Q0 .64 1.82 0M-2.7 2.42C-2.7 3.42 2.7 3.42 2.7 2.42" fill="none"
        stroke={clearUp ? "#687a8c" : "#c3dee8"} strokeWidth=".24" />
    </g>
  );
}

export function MatchLoadIcon(piece) {
  if (piece.type === "cup") return <Cup clearUp={piece.clearUp} />;
  return <Pin top={pinTop(piece)} bottom={piece.bottom ?? "Yellow"} />;
}

function NestedCup({ cup, pinAbove, pinBelow }) {
  return (
    <g className="override-nested-piece">
      {pinBelow && (
        <g transform="translate(0 2.45) scale(1 -1)">
          <PinHalf color={pinBelow.bottom ?? "Yellow"} />
        </g>
      )}
      <Cup clearUp={cup.clearUp} pinAbove={pinAbove} pinBelow={pinBelow} />
      {pinAbove && <g transform="translate(0 -2.35)"><PinHalf color={pinTop(pinAbove)} /></g>}
    </g>
  );
}

export function ScoringObjects({ pieces }) {
  const top = pieces.at(-1);
  const below = pieces.at(-2);
  if (!top) return null;
  if (!below || (top.type === "cup") === (below.type === "cup")) return <MatchLoadIcon {...top} />;
  if (top.type === "cup") return <NestedCup cup={top} pinBelow={below} />;

  const lowerPin = pieces.at(-3);
  return <NestedCup cup={below} pinAbove={top} pinBelow={lowerPin?.type !== "cup" ? lowerPin : undefined} />;
}

export function GoalStack({ pieces }) {
  // Anchor the bottom pin at the goal opening. Only the exposed top halves
  // are drawn here. A clear cup draws any nested pin half inside its chamber.
  const levels = [0];
  for (let index = 1; index < pieces.length; index += 1) {
    const currentCup = pieces[index].type === "cup";
    const previousCup = pieces[index - 1].type === "cup";
    let spacing = 2.4;
    if (currentCup && previousCup) spacing = 6.4;
    else if (!currentCup && !previousCup) spacing = 3.3;
    levels.push(levels[index - 1] - spacing);
  }
  const height = -levels.at(-1);
  const scale = Math.min(1, 19 / (height + 3.4));

  return (
    <g className="override-goal-stack" transform={`scale(${Math.max(.72, scale)} ${scale})`}>
      {pieces.map((piece, index) => {
        const above = pieces[index + 1];
        const below = pieces[index - 1];
        const cupAbove = above?.type === "cup";
        const cupBelow = below?.type === "cup";
        return (
          <g key={index} data-stack-piece={piece.type} transform={`translate(0 ${levels[index]})`}>
            {piece.type === "cup" ? (
              <Cup clearUp={piece.clearUp}
                pinAbove={cupAbove ? undefined : above}
                pinBelow={cupBelow ? undefined : below} />
            ) : !cupAbove && <PinHalf color={pinTop(piece)} />}
          </g>
        );
      })}
    </g>
  );
}
