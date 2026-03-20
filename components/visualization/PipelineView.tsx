"use client";
import { motion } from "framer-motion";
import clsx from "clsx";
import { InstructionResult } from "@/core/instructions";

type Props = {
  result: InstructionResult;
  instrName: string;
  laneCount: number;
  runKey: number;
};

const CYCLE_W = 40; // px per cycle column

export default function PipelineView({ result, instrName, laneCount, runKey }: Props) {
  const { latency, throughput } = result.metadata;
  const maxCycles = Math.max(latency + 2, 10);
  const scalarCycles = latency * laneCount;
  const speedup = (scalarCycles / latency).toFixed(1);

  // Throughput: how many instructions can be in-flight at once
  const inFlight = Math.ceil(latency * throughput);

  return (
    <div className="flex flex-col gap-5 font-mono text-xs">

      {/* ── Pipeline diagram ─────────────────────────────────────── */}
      <div className="flex flex-col gap-2">
        <h4 className="text-zinc-400 text-[11px] uppercase tracking-wider">Execution Pipeline</h4>

        {/* Cycle header */}
        <div className="flex items-center gap-0" style={{ marginLeft: 64 }}>
          {Array.from({ length: maxCycles }, (_, c) => (
            <div
              key={c}
              style={{ width: CYCLE_W }}
              className="text-center text-zinc-600 text-[10px] border-l border-zinc-800 py-0.5"
            >
              {c}
            </div>
          ))}
        </div>

        {/* Instruction row */}
        <div className="flex items-center gap-0">
          <div className="w-16 text-zinc-500 text-[11px] pr-2 text-right shrink-0">SIMD</div>
          <div className="relative flex" style={{ height: 28 }}>
            {Array.from({ length: maxCycles }, (_, c) => (
              <div
                key={c}
                style={{ width: CYCLE_W }}
                className="border-l border-zinc-800 h-full"
              />
            ))}
            {/* Instruction block spanning `latency` cycles */}
            <motion.div
              key={runKey}
              initial={{ scaleX: 0, opacity: 0 }}
              animate={{ scaleX: 1, opacity: 1 }}
              transition={{ duration: 0.4, ease: "easeOut" }}
              style={{
                position: "absolute",
                left: 0,
                top: 2,
                width: latency * CYCLE_W - 2,
                height: 24,
                transformOrigin: "left",
              }}
              className="rounded bg-violet-600/80 border border-violet-500 flex items-center justify-center"
            >
              <span className="text-white text-[10px] font-semibold px-1 truncate">
                {instrName} ({latency}c)
              </span>
            </motion.div>
            {/* Result available marker */}
            <motion.div
              key={`r-${runKey}`}
              initial={{ opacity: 0, y: -4 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.4 + latency * 0.05 }}
              style={{
                position: "absolute",
                left: latency * CYCLE_W,
                top: -2,
              }}
              className="flex flex-col items-center"
            >
              <div className="w-0.5 h-9 bg-green-500/60" />
              <span className="text-green-400 text-[9px] mt-0.5 whitespace-nowrap">ready</span>
            </motion.div>
          </div>
        </div>

        {/* Scalar equivalent */}
        <div className="flex items-center gap-0">
          <div className="w-16 text-zinc-500 text-[11px] pr-2 text-right shrink-0">scalar</div>
          <div className="relative flex" style={{ height: 28 }}>
            {Array.from({ length: maxCycles }, (_, c) => (
              <div
                key={c}
                style={{ width: CYCLE_W }}
                className="border-l border-zinc-800 h-full"
              />
            ))}
            {/* One block per lane, stacked horizontally */}
            {Array.from({ length: laneCount }, (_, li) => (
              <motion.div
                key={`${runKey}-${li}`}
                initial={{ scaleX: 0, opacity: 0 }}
                animate={{ scaleX: 1, opacity: 1 }}
                transition={{ duration: 0.25, delay: 0.1 + li * 0.07, ease: "easeOut" }}
                style={{
                  position: "absolute",
                  left: li * latency * CYCLE_W,
                  top: 2,
                  width: latency * CYCLE_W - 2,
                  height: 24,
                  transformOrigin: "left",
                }}
                className="rounded bg-zinc-700/60 border border-zinc-600/40 flex items-center justify-center"
              >
                <span className="text-zinc-400 text-[9px]">lane {li}</span>
              </motion.div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Stats row ─────────────────────────────────────────────── */}
      <div className="grid grid-cols-3 gap-3">
        <StatCard
          label="Latency"
          value={`${latency} cycle${latency !== 1 ? "s" : ""}`}
          sub="result available after"
          color="text-amber-400"
          bgColor="bg-amber-500/10"
          runKey={runKey}
        />
        <StatCard
          label="Throughput"
          value={`1/${throughput} /cycle`}
          sub={throughput < 1 ? `${1/throughput} per cycle` : `1 per ${throughput} cycles`}
          color="text-sky-400"
          bgColor="bg-sky-500/10"
          runKey={runKey}
        />
        <StatCard
          label="SIMD Speedup"
          value={`${speedup}×`}
          sub={`vs ${scalarCycles} scalar cycles`}
          color="text-emerald-400"
          bgColor="bg-emerald-500/10"
          runKey={runKey}
        />
      </div>

      {/* ── Throughput fill visualization ─────────────────────────── */}
      <div className="flex flex-col gap-2">
        <h4 className="text-zinc-400 text-[11px] uppercase tracking-wider">Throughput (concurrent instructions)</h4>
        <div className="flex gap-1 items-end">
          {Array.from({ length: Math.min(inFlight, 8) }, (_, i) => (
            <motion.div
              key={`${runKey}-tp-${i}`}
              initial={{ scaleY: 0 }}
              animate={{ scaleY: 1 }}
              transition={{ delay: i * 0.06, duration: 0.2, ease: "easeOut" }}
              style={{ transformOrigin: "bottom" }}
              className="flex flex-col gap-0.5"
            >
              {Array.from({ length: latency }, (_, c) => (
                <div
                  key={c}
                  style={{ width: 24, height: 14 }}
                  className={clsx(
                    "rounded-sm",
                    c === 0 ? "bg-violet-600" : "bg-violet-800/60"
                  )}
                />
              ))}
              <span className="text-zinc-600 text-[9px] text-center">{i + 1}</span>
            </motion.div>
          ))}
          {inFlight > 8 && (
            <span className="text-zinc-600 text-[10px] self-center">+ {inFlight - 8} more</span>
          )}
        </div>
        <p className="text-zinc-600 text-[10px]">
          Up to {inFlight} {instrName} can be in-flight simultaneously (out-of-order)
        </p>
      </div>

      {/* ── Port pressure note ────────────────────────────────────── */}
      <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-[11px] text-zinc-500 leading-relaxed">
        <span className="text-zinc-300 font-semibold">{instrName}</span>
        {" "}latency = <span className="text-amber-400">{latency}c</span>,{" "}
        recip. throughput = <span className="text-sky-400">{throughput}c</span>.{" "}
        Processing <span className="text-white">{laneCount} elements</span> takes{" "}
        <span className="text-violet-400">{latency} cycles SIMD</span> vs{" "}
        <span className="text-zinc-400">{scalarCycles} cycles scalar</span> — a{" "}
        <span className="text-emerald-400 font-semibold">{speedup}× throughput improvement</span>.
      </div>
    </div>
  );
}

function StatCard({
  label, value, sub, color, bgColor, runKey,
}: {
  label: string; value: string; sub: string;
  color: string; bgColor: string; runKey: number;
}) {
  return (
    <motion.div
      key={runKey}
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={clsx("rounded-lg p-3 border border-zinc-800", bgColor)}
    >
      <div className="text-zinc-500 text-[10px] uppercase tracking-wider mb-1">{label}</div>
      <div className={clsx("text-xl font-semibold font-mono", color)}>{value}</div>
      <div className="text-zinc-600 text-[10px] mt-0.5">{sub}</div>
    </motion.div>
  );
}
