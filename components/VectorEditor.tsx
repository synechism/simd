"use client";
import { useState, useCallback } from "react";
import { Vector, ElementType, VectorWidth, laneCount, makeLane } from "@/core/vector";
import { parseVectorInput } from "@/core/interpreter";
import clsx from "clsx";

type Props = {
  label: string;
  value: Vector;
  onChange: (v: Vector) => void;
};

const ELEMENT_TYPES: ElementType[] = ["i8", "i16", "i32", "f32"];
const WIDTHS: VectorWidth[] = [128, 256, 512];

export default function VectorEditor({ label, value, onChange }: Props) {
  const [raw, setRaw] = useState(() => value.lanes.map((l) => l.value).join(", "));
  const [error, setError] = useState<string | null>(null);

  const commit = useCallback(
    (text: string, type: ElementType, width: VectorWidth) => {
      try {
        const v = parseVectorInput(text, type, width);
        setError(null);
        onChange(v);
      } catch (e) {
        setError(String(e));
      }
    },
    [onChange]
  );

  const handleTypeChange = (type: ElementType) => {
    const count = laneCount(value.width, type);
    const vals = value.lanes.map((l) => l.value);
    const padded = [...vals, ...new Array(Math.max(0, count - vals.length)).fill(0)].slice(0, count);
    const newRaw = padded.join(", ");
    setRaw(newRaw);
    commit(newRaw, type, value.width);
  };

  const handleWidthChange = (width: VectorWidth) => {
    const count = laneCount(width, value.type);
    const vals = value.lanes.map((l) => l.value);
    const padded = [...vals, ...new Array(Math.max(0, count - vals.length)).fill(0)].slice(0, count);
    const newRaw = padded.join(", ");
    setRaw(newRaw);
    commit(newRaw, value.type, width);
  };

  return (
    <div className="flex flex-col gap-2 bg-zinc-900 rounded-lg p-3 border border-zinc-800">
      <div className="flex items-center justify-between">
        <span className="text-zinc-300 font-mono text-sm font-semibold">{label}</span>
        <div className="flex gap-1">
          {ELEMENT_TYPES.map((t) => (
            <button
              key={t}
              onClick={() => handleTypeChange(t)}
              className={clsx(
                "px-2 py-0.5 rounded text-xs font-mono transition-colors",
                value.type === t
                  ? "bg-violet-600 text-white"
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
              )}
            >
              {t}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {WIDTHS.map((w) => (
            <button
              key={w}
              onClick={() => handleWidthChange(w)}
              className={clsx(
                "px-2 py-0.5 rounded text-xs font-mono transition-colors",
                value.width === w
                  ? "bg-sky-600 text-white"
                  : "bg-zinc-800 text-zinc-400 hover:bg-zinc-700"
              )}
            >
              {w}
            </button>
          ))}
        </div>
      </div>

      <input
        className={clsx(
          "w-full bg-zinc-950 border rounded px-3 py-2 text-sm font-mono text-white placeholder-zinc-600 outline-none transition-colors",
          error ? "border-red-500" : "border-zinc-700 focus:border-violet-500"
        )}
        value={raw}
        onChange={(e) => {
          setRaw(e.target.value);
          commit(e.target.value, value.type, value.width);
        }}
        placeholder="1, 2, 3, 4 (or 0xFF, 0x01...)"
      />
      {error && <span className="text-red-400 text-xs">{error}</span>}

      {/* Lane preview chips */}
      <div className="flex flex-wrap gap-1">
        {value.lanes.map((lane, i) => (
          <span
            key={i}
            className="bg-zinc-800 text-zinc-300 text-[11px] font-mono px-1.5 py-0.5 rounded"
          >
            [{i}]={lane.value}
          </span>
        ))}
      </div>
    </div>
  );
}
