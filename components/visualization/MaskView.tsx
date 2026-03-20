"use client";
import { motion } from "framer-motion";
import clsx from "clsx";

type Props = {
  mask: boolean[];
  scalarResult?: number;
  laneCount: number;
};

export default function MaskView({ mask, scalarResult, laneCount }: Props) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center gap-1">
        {mask.map((bit, i) => (
          <div key={i} className="flex flex-col items-center gap-1">
            <span className="text-zinc-500 text-[10px] font-mono">{i}</span>
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", delay: i * 0.04 }}
              className={clsx(
                "w-8 h-8 rounded flex items-center justify-center text-sm font-bold font-mono",
                bit ? "bg-green-500 text-white" : "bg-zinc-800 text-zinc-600"
              )}
            >
              {bit ? "1" : "0"}
            </motion.div>
          </div>
        ))}
      </div>

      {scalarResult !== undefined && (
        <div className="flex items-center gap-3 text-sm font-mono">
          <span className="text-zinc-400">Integer result:</span>
          <span className="text-white font-semibold">
            {scalarResult} = 0x{scalarResult.toString(16).toUpperCase()} ={" "}
            0b{scalarResult.toString(2).padStart(laneCount, "0")}
          </span>
        </div>
      )}
    </div>
  );
}
