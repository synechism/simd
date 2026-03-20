"use client";
import { motion, AnimatePresence } from "framer-motion";
import { InstructionResult } from "@/core/instructions";
import { InstructionDef } from "@/core/instructions";
import clsx from "clsx";

type Props = {
  result: InstructionResult | null;
  def: InstructionDef | null;
};

const META_LABELS: Record<string, string> = {
  latency:    "Latency (cycles)",
  throughput: "Throughput (recip.)",
  category:   "Category",
};

export default function ExplanationPanel({ result, def }: Props) {
  return (
    <AnimatePresence mode="wait">
      {result && def ? (
        <motion.div
          key={def.name}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
          className="flex flex-col gap-4 bg-zinc-900 border border-zinc-800 rounded-lg p-4"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4">
            <div>
              <h3 className="text-white font-mono font-semibold text-base">{def.name}</h3>
              <p className="text-zinc-400 text-sm mt-0.5">{def.description}</p>
            </div>
            <span className="text-[11px] text-violet-300 bg-violet-500/10 px-2 py-0.5 rounded font-mono shrink-0">
              {result.metadata.category}
            </span>
          </div>

          {/* Explanation */}
          <div className="bg-zinc-950 rounded p-3 text-sm text-zinc-200 font-mono leading-relaxed">
            {result.explanation}
          </div>

          {/* Metadata */}
          <div className="flex gap-4 flex-wrap">
            <div className="flex flex-col gap-0.5">
              <span className="text-zinc-500 text-[11px] uppercase tracking-wider">Latency</span>
              <span className="text-amber-400 font-mono font-semibold">{result.metadata.latency} cycle{result.metadata.latency !== 1 ? "s" : ""}</span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-zinc-500 text-[11px] uppercase tracking-wider">Throughput</span>
              <span className="text-sky-400 font-mono font-semibold">{result.metadata.throughput}/cycle</span>
            </div>
            {result.scalarResult !== undefined && (
              <div className="flex flex-col gap-0.5">
                <span className="text-zinc-500 text-[11px] uppercase tracking-wider">Scalar Result</span>
                <span className="text-rose-400 font-mono font-semibold">
                  0x{result.scalarResult.toString(16).toUpperCase()}
                </span>
              </div>
            )}
          </div>

          {/* Real ISA mapping hint */}
          <div className="text-xs text-zinc-500 border-t border-zinc-800 pt-3">
            Real ISA:{" "}
            <span className="text-zinc-300 font-mono">
              {def.name === "PADD"    && "PADDD (SSE2) / VPADDD (AVX2)"}
              {def.name === "PSUB"    && "PSUBD (SSE2) / VPSUBD (AVX2)"}
              {def.name === "PMUL"    && "PMULLD (SSE4.1) / VPMULLD (AVX2)"}
              {def.name === "PAND"    && "PAND (SSE2) / VPAND (AVX2)"}
              {def.name === "POR"     && "POR (SSE2) / VPOR (AVX2)"}
              {def.name === "PXOR"    && "PXOR (SSE2) / VPXOR (AVX2)"}
              {def.name === "PCMPEQ"  && "PCMPEQD (SSE2) / VPCMPEQD (AVX2)"}
              {def.name === "PCMPLT"  && "PCMPGTD with swapped args (SSE2)"}
              {def.name === "PCMPGT"  && "PCMPGTD (SSE2) / VPCMPGTD (AVX2)"}
              {def.name === "VMOV"    && "VMOVDQA / VMOVDQU (AVX)"}
              {def.name === "PSHUFD"  && "PSHUFD (SSE2) / VPSHUFD (AVX2) — imm8"}
              {def.name === "VPSHUFB" && "VPSHUFB (SSSE3 / AVX2)"}
              {def.name === "VPBLENDW"&& "VPBLENDW (AVX2) — imm8"}
              {def.name === "PMOVMSKB"&& "PMOVMSKB (SSE2) / VPMOVMSKB (AVX2)"}
              {def.name === "PSLLI"   && "PSLLD imm8 (SSE2) / VPSLLD (AVX2)"}
              {def.name === "PSRLI"   && "PSRLD imm8 (SSE2) / VPSRLD (AVX2)"}
            </span>
          </div>
        </motion.div>
      ) : (
        <motion.div
          key="empty"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="bg-zinc-900/50 border border-zinc-800 border-dashed rounded-lg p-6 flex items-center justify-center"
        >
          <p className="text-zinc-600 text-sm text-center">
            Select an instruction and click <span className="text-zinc-400 font-mono">Execute</span> to see results.
          </p>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
