"use client";
import { ExecutionStep } from "@/core/interpreter";
import { formatValue } from "@/core/vector";
import { motion } from "framer-motion";
import clsx from "clsx";

type Props = {
  history: ExecutionStep[];
  current: number;
  onSelect: (i: number) => void;
};

export default function HistoryPanel({ history, current, onSelect }: Props) {
  if (history.length === 0) {
    return (
      <div className="text-zinc-600 text-xs text-center py-4">No history yet</div>
    );
  }

  return (
    <div className="flex flex-col gap-1 max-h-64 overflow-y-auto pr-1">
      {history.map((step, i) => (
        <motion.button
          key={i}
          initial={{ opacity: 0, x: -8 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0 }}
          onClick={() => onSelect(i)}
          className={clsx(
            "flex items-center gap-2 px-2 py-1.5 rounded text-left text-xs font-mono transition-colors",
            i === current
              ? "bg-violet-600/30 border border-violet-600/50 text-white"
              : "bg-zinc-900 border border-transparent text-zinc-400 hover:text-white hover:bg-zinc-800"
          )}
        >
          <span className="text-zinc-600 w-5 text-right shrink-0">{i + 1}.</span>
          <span className="text-violet-300 font-semibold">{step.instruction}</span>
          {step.imm !== undefined && (
            <span className="text-zinc-500">imm={step.imm}</span>
          )}
          <span className="text-zinc-600 ml-auto shrink-0">
            → [{step.result.output.lanes.slice(0, 4).map((l) => formatValue(l.value, step.result.output.type, "dec")).join(", ")}
            {step.result.output.lanes.length > 4 ? "…" : ""}]
          </span>
        </motion.button>
      ))}
    </div>
  );
}
