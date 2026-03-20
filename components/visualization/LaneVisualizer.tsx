"use client";
import { useRef, useLayoutEffect, useState } from "react";
import { motion } from "framer-motion";
import { Vector, formatValue } from "@/core/vector";
import { LaneMapping } from "@/core/instructions";
import clsx from "clsx";

type DisplayFmt = "dec" | "hex" | "bin";

export type Props = {
  before: Vector[];
  after: Vector;
  laneMapping?: LaneMapping;
  mask?: boolean[];
  fmt: DisplayFmt;
  labels?: string[];
  runKey: number; // increment to retrigger animations
};

// ── Palette (must match Tailwind classes AND be usable in SVG fills) ─────────
const PALETTE = [
  { tw: "bg-violet-500",  hex: "#8b5cf6" },
  { tw: "bg-sky-500",     hex: "#0ea5e9" },
  { tw: "bg-emerald-500", hex: "#10b981" },
  { tw: "bg-amber-500",   hex: "#f59e0b" },
  { tw: "bg-rose-500",    hex: "#f43f5e" },
  { tw: "bg-pink-500",    hex: "#ec4899" },
  { tw: "bg-teal-500",    hex: "#14b8a6" },
  { tw: "bg-orange-500",  hex: "#f97316" },
  { tw: "bg-indigo-500",  hex: "#6366f1" },
  { tw: "bg-lime-500",    hex: "#84cc16" },
  { tw: "bg-cyan-500",    hex: "#06b6d4" },
  { tw: "bg-red-500",     hex: "#ef4444" },
  { tw: "bg-yellow-500",  hex: "#eab308" },
  { tw: "bg-purple-500",  hex: "#a855f7" },
  { tw: "bg-fuchsia-500", hex: "#d946ef" },
  { tw: "bg-green-500",   hex: "#22c55e" },
];

function paletteTw(idx: number) { return PALETTE[idx % PALETTE.length].tw; }
function paletteHex(idx: number) { return PALETTE[idx % PALETTE.length].hex; }

// ── Single lane box ───────────────────────────────────────────────────────────
function LaneBox({
  value,
  type,
  fmt,
  colorIdx,
  mask,
  changed,
  isOutput,
  delay = 0,
  runKey,
}: {
  value: number;
  type: Vector["type"];
  fmt: DisplayFmt;
  colorIdx: number;
  mask?: boolean;
  changed?: boolean;
  isOutput?: boolean;
  delay?: number;
  runKey?: number;
}) {
  const formatted = formatValue(value, type, fmt);
  const color = paletteTw(colorIdx);

  return (
    <motion.div
      key={runKey}
      layout
      initial={isOutput ? { opacity: 0, y: -8, scale: 0.9 } : false}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={isOutput ? {
        type: "spring",
        stiffness: 400,
        damping: 22,
        delay,
      } : {}}
      className={clsx(
        "relative flex flex-col items-center justify-center rounded-lg",
        "min-w-[72px] px-2 py-1.5 text-xs font-mono text-white select-none",
        "border border-white/10",
        color,
        isOutput && changed && "lane-changed",
        mask === false && "opacity-40",
      )}
    >
      {/* Lane index */}
      <span className="text-white/50 text-[9px] leading-none mb-1">[{colorIdx}]</span>

      {/* Value */}
      <span className="font-semibold text-sm leading-none">{formatted}</span>

      {/* Mask badge */}
      {mask !== undefined && (
        <span className={clsx(
          "absolute -top-2 -right-2 w-4 h-4 rounded-full text-[9px] font-bold flex items-center justify-center",
          mask ? "bg-green-400 text-black" : "bg-zinc-700 text-zinc-400"
        )}>
          {mask ? "1" : "0"}
        </span>
      )}

      {/* Changed indicator */}
      {isOutput && changed && (
        <motion.div
          initial={{ opacity: 1 }}
          animate={{ opacity: 0 }}
          transition={{ delay: 0.8, duration: 0.3 }}
          className="absolute inset-0 rounded-lg ring-2 ring-violet-300 pointer-events-none"
        />
      )}
    </motion.div>
  );
}

// ── A single register row ─────────────────────────────────────────────────────
function RegisterRow({
  vec,
  label,
  fmt,
  mask,
  isOutput,
  diffMask,
  colorOffset = 0,
  runKey,
}: {
  vec: Vector;
  label: string;
  fmt: DisplayFmt;
  mask?: boolean[];
  isOutput?: boolean;
  diffMask?: boolean[];
  colorOffset?: number;
  runKey?: number;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-zinc-500 font-mono text-xs w-8 text-right shrink-0">{label}</span>
      <div className="flex flex-wrap gap-1.5 overflow-x-auto pb-1">
        {vec.lanes.map((lane, i) => (
          <LaneBox
            key={i}
            value={lane.value}
            type={vec.type}
            fmt={fmt}
            colorIdx={i + colorOffset}
            mask={mask?.[i]}
            changed={diffMask?.[i]}
            isOutput={isOutput}
            delay={i * 0.03}
            runKey={runKey}
          />
        ))}
      </div>
    </div>
  );
}

// ── Arrow SVG between rows ────────────────────────────────────────────────────
function ShuffleArrows({
  laneMapping,
  nSrc,          // lanes in source
  nDst,          // lanes in dest
  srcRows,       // how many source rows (1 or 2)
  runKey,
}: {
  laneMapping: LaneMapping;
  nSrc: number;
  nDst: number;
  srcRows: number;
  runKey: number;
}) {
  const LANE_W = 72;
  const GAP = 6;
  const LABEL_W = 40;
  const ROW_H = 60; // height per arrow zone

  const totalW = LABEL_W + 8 + Math.max(nSrc, nDst) * (LANE_W + GAP);
  const totalH = srcRows * ROW_H;

  function laneX(i: number) {
    return LABEL_W + 8 + i * (LANE_W + GAP) + LANE_W / 2;
  }

  return (
    <svg
      width={totalW}
      height={totalH}
      className="overflow-visible"
      style={{ display: "block" }}
    >
      <defs>
        {PALETTE.map((p, i) => (
          <filter key={i} id={`glow-${i}`}>
            <feGaussianBlur stdDeviation="2" result="blur" />
            <feMerge>
              <feMergeNode in="blur" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        ))}
      </defs>

      {laneMapping.map((srcRaw, dst) => {
        if (srcRaw === null) {
          // Zero — draw a downward stub
          const dstX = laneX(dst);
          return (
            <g key={dst}>
              <line
                x1={dstX} y1={0}
                x2={dstX} y2={totalH}
                stroke="#3f3f46"
                strokeWidth={1.5}
                strokeDasharray="3 3"
              />
              <circle cx={dstX} cy={totalH} r={3} fill="#3f3f46" />
              <text x={dstX} y={totalH / 2} textAnchor="middle" fontSize="9" fill="#71717a" dy="4">
                0
              </text>
            </g>
          );
        }

        // Determine which row the src comes from (for blend with 2 inputs)
        const fromB = srcRaw >= nSrc;
        const srcLane = fromB ? srcRaw - nSrc : srcRaw;
        const rowOffset = fromB ? ROW_H : 0;

        const srcX = laneX(srcLane);
        const dstX = laneX(dst);
        const srcY = rowOffset + 6;
        const dstY = totalH - 6;
        const cpY = (srcY + dstY) / 2;
        const isStraight = srcLane === dst && !fromB;
        const colorIdx = srcRaw % PALETTE.length;
        const color = paletteHex(colorIdx);

        const pathD = isStraight
          ? `M ${srcX} ${srcY} L ${dstX} ${dstY}`
          : `M ${srcX} ${srcY} C ${srcX} ${cpY}, ${dstX} ${cpY}, ${dstX} ${dstY}`;

        return (
          <g key={dst}>
            {/* Glow backing */}
            <path
              d={pathD}
              fill="none"
              stroke={color}
              strokeWidth={4}
              strokeOpacity={0.15}
              strokeLinecap="round"
            />
            {/* Animated flowing dashes */}
            <path
              key={runKey}
              d={pathD}
              fill="none"
              stroke={color}
              strokeWidth={2}
              strokeOpacity={0.85}
              strokeLinecap="round"
              strokeDasharray={isStraight ? "0" : "8 5"}
              className={isStraight ? "" : "arrow-flow"}
              filter={`url(#glow-${colorIdx % PALETTE.length})`}
            />
            {/* Source dot */}
            <motion.circle
              key={`src-${runKey}`}
              cx={srcX} cy={srcY} r={4}
              fill={color}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: dst * 0.04 }}
            />
            {/* Destination dot */}
            <motion.circle
              key={`dst-${runKey}`}
              cx={dstX} cy={dstY} r={4}
              fill={color}
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: dst * 0.04 + 0.15 }}
            />
            {/* Source label pill (only for non-identity) */}
            {!isStraight && (
              <g transform={`translate(${(srcX + dstX) / 2}, ${cpY})`}>
                <rect
                  x={-10} y={-8} width={20} height={14}
                  rx={4} fill="#18181b" stroke={color}
                  strokeWidth={1} strokeOpacity={0.6}
                />
                <text
                  textAnchor="middle" dominantBaseline="middle"
                  fontSize={9} fill={color} fontFamily="monospace" fontWeight="bold"
                >
                  {srcLane}→{dst}
                </text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function LaneVisualizer({
  before,
  after,
  laneMapping,
  mask,
  fmt,
  labels,
  runKey,
}: Props) {
  const hasMapping = laneMapping && laneMapping.length > 0;
  const nLanes = after.lanes.length;
  const nSrc = before[0]?.lanes.length ?? nLanes;

  // Diff: which output lanes changed vs input[0]?
  const diffMask = after.lanes.map(
    (lane, i) => lane.value !== (before[0]?.lanes[i]?.value ?? NaN)
  );

  return (
    <div className="flex flex-col gap-0 overflow-x-auto">
      {/* Input rows */}
      <div className="flex flex-col gap-1.5 pb-2">
        {before.map((vec, bi) => (
          <RegisterRow
            key={bi}
            vec={vec}
            label={labels?.[bi] ?? `src${bi}`}
            fmt={fmt}
            colorOffset={bi === 1 ? nLanes : 0}
          />
        ))}
      </div>

      {/* Shuffle arrows */}
      {hasMapping && (
        <div className="pl-10 py-1">
          <ShuffleArrows
            laneMapping={laneMapping!}
            nSrc={nSrc}
            nDst={nLanes}
            srcRows={before.length}
            runKey={runKey}
          />
        </div>
      )}

      {/* Divider with instruction label (no mapping = simple op) */}
      {!hasMapping && (
        <div className="flex items-center gap-2 py-2">
          <div className="flex-1 border-t border-zinc-800 border-dashed" />
          <span className="text-zinc-600 text-[10px] font-mono">↓ applied to each lane</span>
          <div className="flex-1 border-t border-zinc-800 border-dashed" />
        </div>
      )}

      {/* Output row */}
      <div className="pt-1">
        <RegisterRow
          key={runKey}
          vec={after}
          label="out"
          fmt={fmt}
          mask={mask}
          isOutput
          diffMask={diffMask}
          runKey={runKey}
        />
      </div>

      {/* Legend */}
      <div className="flex gap-4 mt-3 pl-10 text-[10px] text-zinc-600">
        <span className="flex items-center gap-1">
          <span className="w-3 h-3 rounded-full bg-violet-400/60 ring-1 ring-violet-300 inline-block" />
          lane changed
        </span>
        {mask && (
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 rounded-full bg-green-400 inline-block" />
            mask = 1
          </span>
        )}
      </div>
    </div>
  );
}
