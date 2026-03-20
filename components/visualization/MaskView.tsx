"use client";
import { motion } from "framer-motion";
import clsx from "clsx";

type Props = {
  mask: boolean[];
  scalarResult?: number;
  laneCount: number;
  runKey?: number;
};

export default function MaskView({ mask, scalarResult, laneCount, runKey }: Props) {
  const nSet = mask.filter(Boolean).length;
  const binStr = mask.map((b) => (b ? "1" : "0")).join("");

  return (
    <div className="flex flex-col gap-5">

      {/* ── Bit strip ─────────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <span className="text-zinc-400 text-[11px] uppercase tracking-wider">Mask Bits</span>
        <div className="flex gap-1 flex-wrap">
          {mask.map((bit, i) => (
            <div key={i} className="flex flex-col items-center gap-1">
              <span className="text-zinc-600 text-[9px] font-mono">{i}</span>
              <motion.div
                key={`${runKey}-${i}`}
                initial={{ scale: 0, rotate: -90 }}
                animate={{ scale: 1, rotate: 0 }}
                transition={{
                  type: "spring",
                  stiffness: 400,
                  damping: 18,
                  delay: i * 0.04,
                }}
                className={clsx(
                  "w-9 h-9 rounded-lg flex items-center justify-center",
                  "text-sm font-bold font-mono border",
                  bit
                    ? "bg-green-500 border-green-400 text-white shadow-lg shadow-green-500/30"
                    : "bg-zinc-800/80 border-zinc-700 text-zinc-600"
                )}
              >
                {bit ? "1" : "0"}
              </motion.div>
            </div>
          ))}
        </div>
      </div>

      {/* ── Binary / Hex representation ───────────────────────── */}
      {scalarResult !== undefined && (
        <motion.div
          key={runKey}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.3 }}
          className="flex flex-col gap-2"
        >
          <span className="text-zinc-400 text-[11px] uppercase tracking-wider">Packed Integer Result</span>
          <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4 flex flex-col gap-2">
            <div className="flex items-center gap-3">
              <span className="text-zinc-500 w-8 text-right text-xs">bin</span>
              <div className="flex gap-px font-mono">
                {binStr.split("").reverse().map((b, i) => (
                  <span
                    key={i}
                    className={clsx(
                      "w-5 h-6 flex items-center justify-center text-xs rounded-sm",
                      b === "1"
                        ? "bg-green-500/80 text-white font-bold"
                        : "bg-zinc-800 text-zinc-600"
                    )}
                  >
                    {b}
                  </span>
                ))}
              </div>
            </div>
            <div className="flex items-center gap-3 text-sm font-mono">
              <span className="text-zinc-500 w-8 text-right text-xs">hex</span>
              <span className="text-emerald-400 font-semibold">
                0x{scalarResult.toString(16).toUpperCase().padStart(Math.ceil(laneCount / 4), "0")}
              </span>
            </div>
            <div className="flex items-center gap-3 text-sm font-mono">
              <span className="text-zinc-500 w-8 text-right text-xs">dec</span>
              <span className="text-white font-semibold">{scalarResult}</span>
            </div>
          </div>
        </motion.div>
      )}

      {/* ── Set count ─────────────────────────────────────────── */}
      <div className="flex gap-4 text-sm font-mono">
        <div className="flex flex-col gap-0.5">
          <span className="text-zinc-500 text-[10px] uppercase tracking-wider">Set bits</span>
          <span className="text-green-400 font-semibold text-lg">{nSet}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-zinc-500 text-[10px] uppercase tracking-wider">Clear bits</span>
          <span className="text-zinc-400 font-semibold text-lg">{laneCount - nSet}</span>
        </div>
        <div className="flex flex-col gap-0.5">
          <span className="text-zinc-500 text-[10px] uppercase tracking-wider">Coverage</span>
          <span className="text-violet-400 font-semibold text-lg">
            {Math.round(nSet / laneCount * 100)}%
          </span>
        </div>
      </div>

      {/* ── Coverage bar ──────────────────────────────────────── */}
      <div className="flex flex-col gap-1">
        <div className="h-2 bg-zinc-800 rounded-full overflow-hidden">
          <motion.div
            key={runKey}
            initial={{ width: 0 }}
            animate={{ width: `${nSet / laneCount * 100}%` }}
            transition={{ duration: 0.5, ease: "easeOut", delay: 0.2 }}
            className="h-full bg-green-500 rounded-full"
          />
        </div>
        <span className="text-zinc-600 text-[10px]">
          {nSet} of {laneCount} lanes matched the condition
        </span>
      </div>

      {/* ── Usage note ────────────────────────────────────────── */}
      <div className="bg-zinc-900/60 border border-zinc-800 rounded-lg p-3 text-[11px] text-zinc-500">
        After PMOVMSKB: <code className="text-rose-400">if (mask == 0xFF…) {"{"} all matched {"}"}</code>
        <br />
        Or: <code className="text-amber-400">int first = __builtin_ctz(mask)</code> → first matching lane
      </div>
    </div>
  );
}
