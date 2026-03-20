"use client";
import { motion, AnimatePresence } from "framer-motion";
import { Vector, formatValue } from "@/core/vector";
import { LaneMapping } from "@/core/instructions";
import clsx from "clsx";

type DisplayFmt = "dec" | "hex" | "bin";

type Props = {
  before: Vector[];   // [a, b?]
  after: Vector;
  laneMapping?: LaneMapping;
  mask?: boolean[];
  fmt: DisplayFmt;
  labels?: string[];  // e.g. ["a", "b"]
};

const LANE_COLORS = [
  "bg-violet-500",
  "bg-sky-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-pink-500",
  "bg-teal-500",
  "bg-orange-500",
  "bg-indigo-500",
  "bg-lime-500",
  "bg-cyan-500",
  "bg-red-500",
  "bg-yellow-500",
  "bg-purple-500",
  "bg-fuchsia-500",
  "bg-green-500",
];

function LaneBox({
  value,
  type,
  fmt,
  colorIdx,
  masked,
  zero,
  dimmed,
}: {
  value: number;
  type: Vector["type"];
  fmt: DisplayFmt;
  colorIdx: number;
  masked?: boolean;
  zero?: boolean;
  dimmed?: boolean;
}) {
  const color = zero ? "bg-zinc-700" : LANE_COLORS[colorIdx % LANE_COLORS.length];
  const ring = masked === true ? "ring-2 ring-green-400" : masked === false ? "ring-2 ring-red-500/50" : "";
  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: dimmed ? 0.4 : 1, y: 0 }}
      transition={{ type: "spring", stiffness: 300, damping: 28 }}
      className={clsx(
        "relative flex flex-col items-center justify-center rounded-md px-2 py-1 min-w-[56px] text-xs font-mono text-white select-none",
        color,
        ring
      )}
    >
      <span className="text-[10px] text-white/60 mb-0.5">{colorIdx}</span>
      <span className="font-semibold truncate max-w-[80px]">
        {formatValue(value, type, fmt)}
      </span>
      {masked !== undefined && (
        <span className={clsx("absolute -top-2 -right-2 text-[10px] rounded-full w-4 h-4 flex items-center justify-center font-bold", masked ? "bg-green-400 text-black" : "bg-zinc-600 text-white/60")}>
          {masked ? "1" : "0"}
        </span>
      )}
    </motion.div>
  );
}

function VectorRow({
  vec,
  label,
  fmt,
  mask,
  colorOffset = 0,
}: {
  vec: Vector;
  label?: string;
  fmt: DisplayFmt;
  mask?: boolean[];
  colorOffset?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      {label && (
        <span className="text-zinc-400 font-mono text-xs w-8 shrink-0">{label}</span>
      )}
      <div className="flex flex-wrap gap-1">
        {vec.lanes.map((lane, i) => (
          <LaneBox
            key={i}
            value={lane.value}
            type={vec.type}
            fmt={fmt}
            colorIdx={i + colorOffset}
            masked={mask ? mask[i] : undefined}
          />
        ))}
      </div>
    </div>
  );
}

// SVG arrows for lane mapping
function ShuffleArrows({
  srcCount,
  dstCount,
  laneMapping,
}: {
  srcCount: number;
  dstCount: number;
  laneMapping: LaneMapping;
}) {
  const LANE_W = 64; // approx px per lane
  const GAP = 4;
  const totalW = Math.max(srcCount, dstCount) * (LANE_W + GAP) + 80;
  const H = 60;

  return (
    <svg width={totalW} height={H} className="overflow-visible">
      {laneMapping.map((src, dst) => {
        if (src === null) return null;
        const srcX = 40 + src * (LANE_W + GAP) + LANE_W / 2;
        const dstX = 40 + dst * (LANE_W + GAP) + LANE_W / 2;
        return (
          <motion.path
            key={dst}
            d={`M ${srcX} 8 C ${srcX} ${H / 2}, ${dstX} ${H / 2}, ${dstX} ${H - 8}`}
            fill="none"
            stroke={LANE_COLORS[src % LANE_COLORS.length].replace("bg-", "").replace("-500", "")}
            strokeWidth={src === dst ? 1.5 : 2}
            strokeDasharray={src === dst ? "0" : "4 2"}
            initial={{ pathLength: 0, opacity: 0 }}
            animate={{ pathLength: 1, opacity: 0.8 }}
            transition={{ duration: 0.5, delay: dst * 0.05 }}
            className="stroke-current"
            style={{
              stroke: [
                "#8b5cf6","#0ea5e9","#10b981","#f59e0b",
                "#f43f5e","#ec4899","#14b8a6","#f97316"
              ][src % 8]
            }}
          />
        );
      })}
    </svg>
  );
}

export default function LaneVisualizer({ before, after, laneMapping, mask, fmt, labels }: Props) {
  const hasMapping = laneMapping && laneMapping.length > 0;
  const hasMask = mask && mask.length > 0;

  return (
    <div className="flex flex-col gap-4">
      {/* Inputs */}
      <div className="flex flex-col gap-2">
        {before.map((vec, bi) => (
          <VectorRow
            key={bi}
            vec={vec}
            label={labels?.[bi] ?? `src${bi}`}
            fmt={fmt}
            colorOffset={bi === 1 ? vec.lanes.length : 0}
          />
        ))}
      </div>

      {/* Lane mapping arrows */}
      {hasMapping && (
        <div className="pl-10">
          <ShuffleArrows
            srcCount={before[0].lanes.length}
            dstCount={after.lanes.length}
            laneMapping={laneMapping!}
          />
        </div>
      )}

      {/* Output */}
      <div className="flex flex-col gap-1">
        <VectorRow
          vec={after}
          label="out"
          fmt={fmt}
          mask={hasMask ? mask : undefined}
        />
      </div>
    </div>
  );
}
