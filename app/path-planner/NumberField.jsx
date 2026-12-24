import { useState } from "react";
import { clamp, round } from "./planner.mjs";

export default function NumberField({ label, value, onCommit, min, max, unit, placeholder, disabled, inputRef, precision = 2 }) {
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
