"use client";
import { motion } from "framer-motion";
import { Vector, formatValue } from "@/core/vector";
import clsx from "clsx";

type Props = {
  vector: Vector;
  label?: string;
  compareWith?: Vector; // highlight bits that differ
  runKey?: number;
};

export default function BitView({ vector, label, compareWith, runKey }: Props) {
  const bits = { i8: 8, i16: 16, i32: 32, f32: 32 }[vector.type];

  return (
    <div className="flex flex-col gap-3 overflow-x-auto">
      {label && (
        <div className="flex items-center gap-2">
          <span className="text-zinc-400 text-xs font-mono font-semibold">{label}</span>
          <span className="text-zinc-600 text-[10px]">
            {vector.type} × {vector.lanes.length} lanes = {vector.width}bit
          </span>
        </div>
      )}

      {compareWith && (
        <div className="flex gap-3 text-[10px] text-zinc-500">
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 bg-rose-500 rounded-sm inline-block" /> MSB (sign)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 bg-violet-500 rounded-sm inline-block" /> set (1)
          </span>
          <span className="flex items-center gap-1">
            <span className="w-3 h-3 bg-yellow-400 rounded-sm ring-1 ring-yellow-300 inline-block" /> changed from input
          </span>
        </div>
      )}

      <div className="flex flex-wrap gap-4">
        {vector.lanes.map((lane, li) => {
          const bStr = lane.bits.padStart(bits, "0");
          const cmpStr = compareWith
            ? compareWith.lanes[li]?.bits.padStart(bits, "0") ?? bStr
            : bStr;

          return (
            <div key={li} className="flex flex-col items-center gap-1.5">
              <span className="text-zinc-500 text-[10px] font-mono">[{li}]</span>

              <div className="flex gap-px">
                {bStr.split("").map((bit, bi) => {
                  const isOne  = bit === "1";
                  const isMSB  = bi === 0;
                  const isDiff = bit !== cmpStr[bi];

                  return (
                    <motion.div
                      key={`${runKey}-${li}-${bi}`}
                      initial={{ opacity: 0, scaleY: 0 }}
                      animate={{ opacity: 1, scaleY: 1 }}
                      transition={{
                        delay: (li * bits + bi) * 0.0015,
                        duration: 0.15,
                      }}
                      title={`bit ${bits - 1 - bi}: ${bit}`}
                      className={clsx(
                        "w-[18px] h-6 flex items-center justify-center",
                        "text-[9px] font-mono rounded-[2px] cursor-default",
                        "transition-colors",
                        isDiff
                          ? "bg-yellow-400 text-black ring-1 ring-yellow-300"
                          : isOne
                            ? isMSB
                              ? "bg-rose-500 text-white"
                              : "bg-violet-500 text-white"
                            : "bg-zinc-800 text-zinc-600",
                      )}
                    >
                      {bit}
                    </motion.div>
                  );
                })}
              </div>

              {/* Byte separator annotations for i8 / i16 / i32 */}
              {bits > 8 && (
                <div className="flex gap-px">
                  {Array.from({ length: bits / 8 }, (_, byteIdx) => (
                    <div
                      key={byteIdx}
                      style={{ width: 8 * 18 + 8 * 1 - 1 }}
                      className="text-center text-[8px] text-zinc-700 border-t border-zinc-800 pt-0.5"
                    >
                      byte {byteIdx}
                    </div>
                  ))}
                </div>
              )}

              <div className="flex gap-2 text-[9px] text-zinc-600">
                <span>{formatValue(lane.value, vector.type, "hex")}</span>
                <span className="text-zinc-700">|</span>
                <span>{formatValue(lane.value, vector.type, "dec")}</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
