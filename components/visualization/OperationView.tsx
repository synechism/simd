"use client";
import { Vector, formatValue } from "@/core/vector";
import { LaneMapping } from "@/core/instructions";
import clsx from "clsx";

type DisplayFmt = "dec" | "hex" | "bin";

type Props = {
  instrName: string;
  imm?: number;
  before: Vector[];
  after: Vector;
  laneMapping?: LaneMapping;
  mask?: boolean[];
  fmt: DisplayFmt;
  runKey: number;
};

// Map instruction name → display symbol
const OP_SYMBOL: Record<string, string> = {
  PADD:     "+",
  PSUB:     "−",
  PMUL:     "×",
  PAND:     "AND",
  POR:      "OR",
  PXOR:     "XOR",
  PCMPEQ:   "==",
  PCMPLT:   "<",
  PCMPGT:   ">",
  VMOV:     "→",
  PSHUFD:   "shuf",
  VPSHUFB:  "shuf",
  VPBLENDW: "blend",
  PMOVMSKB: "msb",
  PSLLI:    "<<",
  PSRLI:    ">>",
};

const LANE_COLORS_TEXT = [
  "text-violet-400", "text-sky-400", "text-emerald-400", "text-amber-400",
  "text-rose-400",   "text-pink-400","text-teal-400",    "text-orange-400",
  "text-indigo-400", "text-lime-400","text-cyan-400",    "text-red-400",
  "text-yellow-400", "text-purple-400","text-fuchsia-400","text-green-400",
];
const LANE_COLORS_BG = [
  "bg-violet-500/15", "bg-sky-500/15", "bg-emerald-500/15", "bg-amber-500/15",
  "bg-rose-500/15",   "bg-pink-500/15","bg-teal-500/15",    "bg-orange-500/15",
  "bg-indigo-500/15", "bg-lime-500/15","bg-cyan-500/15",    "bg-red-500/15",
  "bg-yellow-500/15", "bg-purple-500/15","bg-fuchsia-500/15","bg-green-500/15",
];

function Val({
  value,
  type,
  fmt,
  colorIdx,
}: {
  value: number;
  type: Vector["type"];
  fmt: DisplayFmt;
  colorIdx: number;
}) {
  return (
    <span className={clsx(
      "font-mono font-semibold px-1.5 py-0.5 rounded text-sm min-w-[56px] text-center inline-block",
      LANE_COLORS_BG[colorIdx % LANE_COLORS_BG.length],
      LANE_COLORS_TEXT[colorIdx % LANE_COLORS_TEXT.length],
    )}>
      {formatValue(value, type, fmt)}
    </span>
  );
}

export default function OperationView({
  instrName,
  imm,
  before,
  after,
  laneMapping,
  mask,
  fmt,
  runKey,
}: Props) {
  const symbol = OP_SYMBOL[instrName] ?? instrName;
  const nLanes = after.lanes.length;
  const hasB = before.length > 1;
  const isShuffle = !!laneMapping;

  // Diff detection
  const changed = after.lanes.map((l, i) => l.value !== (before[0]?.lanes[i]?.value ?? NaN));

  // For shifts, get the imm display
  const immLabel = (instrName === "PSLLI" || instrName === "PSRLI") && imm !== undefined
    ? ` ${imm}`
    : "";

  return (
    <div className="flex flex-col gap-0 font-mono text-sm overflow-x-auto">
      {/* Header row */}
      <div className="flex items-center gap-2 pb-2 border-b border-zinc-800 text-[10px] text-zinc-500 uppercase tracking-wider">
        <span className="w-8 text-right shrink-0">lane</span>
        <span className="min-w-[56px] text-center">a</span>
        {hasB && (
          <>
            <span className="w-12 text-center text-zinc-600">{symbol}{immLabel}</span>
            <span className="min-w-[56px] text-center">b</span>
          </>
        )}
        {isShuffle && !hasB && (
          <span className="w-12 text-center text-zinc-600">{symbol}{immLabel}</span>
        )}
        {!isShuffle && !hasB && (
          <span className="w-12 text-center text-zinc-600">{symbol}{immLabel}</span>
        )}
        <span className="w-4 text-center">=</span>
        <span className="min-w-[56px] text-center">out</span>
        <span className="w-16 text-center">diff</span>
        {mask && <span className="w-10 text-center">mask</span>}
      </div>

      {/* Lane rows */}
      {after.lanes.map((outLane, i) => {
        const srcIdx = laneMapping ? laneMapping[i] : i;
        const fromB = srcIdx !== null && typeof srcIdx === "number" && srcIdx >= nLanes;
        const actualSrcIdx = fromB && srcIdx !== null ? (srcIdx as number) - nLanes : srcIdx;
        const srcVec = fromB ? before[1] : before[0];
        const srcLane = actualSrcIdx !== null ? srcVec?.lanes[actualSrcIdx as number] : null;

        const aLane = before[0]?.lanes[i];
        const bLane = before[1]?.lanes[i];

        const didChange = changed[i];

        return (
          <div
            key={i}
            className="eq-row flex items-center gap-2 py-1 hover:bg-zinc-800/40 rounded transition-colors"
            style={{ animationDelay: `${i * 40}ms` }}
          >
            {/* Lane index */}
            <span className={clsx(
              "w-8 text-right shrink-0 text-[11px]",
              LANE_COLORS_TEXT[i % LANE_COLORS_TEXT.length]
            )}>
              [{i}]
            </span>

            {/* Source A */}
            {isShuffle ? (
              srcLane !== null && srcLane ? (
                <Val value={srcLane.value} type={after.type} fmt={fmt} colorIdx={actualSrcIdx as number} />
              ) : (
                <span className="min-w-[56px] text-center text-zinc-700 text-xs">zero</span>
              )
            ) : (
              aLane ? (
                <Val value={aLane.value} type={after.type} fmt={fmt} colorIdx={i} />
              ) : null
            )}

            {/* Operator */}
            <span className="w-12 text-center text-zinc-500 text-xs">{symbol}{immLabel}</span>

            {/* Source B */}
            {hasB && bLane && (
              <Val value={bLane.value} type={after.type} fmt={fmt} colorIdx={i + nLanes} />
            )}

            {/* Equals */}
            <span className="w-4 text-center text-zinc-600">=</span>

            {/* Output */}
            <Val value={outLane.value} type={after.type} fmt={fmt} colorIdx={i} />

            {/* Delta / diff indicator */}
            <div className="w-16 text-center">
              {instrName === "PADD" && aLane && bLane && (
                <DeltaBadge delta={outLane.value - aLane.value} />
              )}
              {instrName === "PSUB" && aLane && bLane && (
                <DeltaBadge delta={outLane.value - aLane.value} />
              )}
              {(instrName === "PCMPEQ" || instrName === "PCMPLT" || instrName === "PCMPGT") && (
                <span className={clsx(
                  "text-[10px] px-1 rounded",
                  outLane.value !== 0 ? "text-green-400 bg-green-500/10" : "text-zinc-600"
                )}>
                  {outLane.value !== 0 ? "true" : "false"}
                </span>
              )}
              {didChange && instrName !== "PADD" && instrName !== "PSUB" &&
               instrName !== "PCMPEQ" && instrName !== "PCMPLT" && instrName !== "PCMPGT" && (
                <span className="text-violet-400 text-[10px]">changed</span>
              )}
              {!didChange && <span className="text-zinc-700 text-[10px]">same</span>}
            </div>

            {/* Mask */}
            {mask && (
              <span className={clsx(
                "w-10 text-center text-[11px] font-bold",
                mask[i] ? "text-green-400" : "text-zinc-700"
              )}>
                {mask[i] ? "1" : "0"}
              </span>
            )}
          </div>
        );
      })}

      {/* Summary footer */}
      <div className="mt-2 pt-2 border-t border-zinc-800 text-[10px] text-zinc-600 flex gap-4">
        <span>
          <span className="text-violet-400 font-semibold">
            {changed.filter(Boolean).length}
          </span>
          /{nLanes} lanes changed
        </span>
        <span>
          <span className="text-zinc-400 font-semibold">{nLanes}×</span> parallel operations
        </span>
        {instrName === "PMOVMSKB" && (
          <span className="text-rose-400">→ MSBs packed into integer</span>
        )}
      </div>
    </div>
  );
}

function DeltaBadge({ delta }: { delta: number }) {
  if (delta === 0) return <span className="text-zinc-700 text-[10px]">±0</span>;
  return (
    <span className={clsx(
      "text-[10px] px-1 rounded font-semibold",
      delta > 0 ? "text-emerald-400 bg-emerald-500/10" : "text-rose-400 bg-rose-500/10"
    )}>
      {delta > 0 ? "+" : ""}{delta}
    </span>
  );
}
