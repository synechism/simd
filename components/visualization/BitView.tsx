"use client";
import { motion } from "framer-motion";
import { Vector, formatValue } from "@/core/vector";
import clsx from "clsx";

type Props = {
  vector: Vector;
  label?: string;
  highlight?: boolean[];
};

export default function BitView({ vector, label, highlight }: Props) {
  const bits = { i8: 8, i16: 16, i32: 32, f32: 32 }[vector.type];

  return (
    <div className="flex flex-col gap-2">
      {label && <span className="text-zinc-400 text-xs font-mono">{label}</span>}
      <div className="flex flex-wrap gap-3">
        {vector.lanes.map((lane, li) => {
          const bStr = lane.bits.padStart(bits, "0");
          return (
            <div key={li} className="flex flex-col items-center gap-1">
              <span className="text-zinc-500 text-[10px]">lane {li}</span>
              <div className="flex gap-px">
                {bStr.split("").map((bit, bi) => {
                  const isOne = bit === "1";
                  const isMSB = bi === 0;
                  return (
                    <motion.div
                      key={bi}
                      initial={{ opacity: 0, scaleY: 0 }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      transition={{ delay: (li * bits + bi) * 0.002 }}
                      className={clsx(
                        "w-4 h-6 flex items-center justify-center text-[10px] font-mono rounded-sm",
                        isOne
                          ? isMSB
                            ? "bg-rose-500 text-white"
                            : "bg-violet-500 text-white"
                          : "bg-zinc-800 text-zinc-600",
                        highlight?.[li] && "ring-1 ring-yellow-400"
                      )}
                    >
                      {bit}
                    </motion.div>
                  );
                })}
              </div>
              <span className="text-zinc-500 text-[9px]">
                {formatValue(lane.value, vector.type, "hex")}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
