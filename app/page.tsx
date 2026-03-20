"use client";
import { useState, useCallback } from "react";
import { Vector, makeVector, ElementType, VectorWidth } from "@/core/vector";
import { InstructionResult, getInstruction, INSTRUCTIONS } from "@/core/instructions";
import { executeInstruction, ExecutionStep } from "@/core/interpreter";
import VectorEditor from "@/components/VectorEditor";
import InstructionPicker from "@/components/InstructionPicker";
import LaneVisualizer from "@/components/visualization/LaneVisualizer";
import BitView from "@/components/visualization/BitView";
import MaskView from "@/components/visualization/MaskView";
import ExplanationPanel from "@/components/ExplanationPanel";
import HistoryPanel from "@/components/HistoryPanel";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";

type DisplayFmt = "dec" | "hex" | "bin";
type ActiveTab = "lanes" | "bits" | "mask";

const DEFAULT_A = makeVector([12, 4, 7, 99], "i32", 128);
const DEFAULT_B = makeVector([1, 8, 3, 5], "i32", 128);

// Canned presets for exploration
const PRESETS = [
  {
    name: "byte scan",
    instr: "PCMPEQ",
    a: makeVector([65, 66, 67, 65, 65, 88, 65, 90, 65, 65, 65, 65, 65, 65, 65, 65], "i8", 128),
    b: makeVector(new Array(16).fill(65), "i8", 128),
  },
  {
    name: "reverse lanes",
    instr: "PSHUFD",
    a: makeVector([1, 2, 3, 4], "i32", 128),
    imm: 0b00011011, // 3,2,1,0 → reverse
  },
  {
    name: "zero register",
    instr: "PXOR",
    a: makeVector([42, 99, -1, 7], "i32", 128),
    b: makeVector([42, 99, -1, 7], "i32", 128),
  },
  {
    name: "mask negative",
    instr: "PCMPLT",
    a: makeVector([5, -1, 0, -99, 7, -3, 12, 4], "i16", 128),
    b: makeVector(new Array(8).fill(0), "i16", 128),
  },
  {
    name: "movemask",
    instr: "PMOVMSKB",
    a: makeVector([0x80, 0x01, 0xff, 0x00, 0x80, 0x7f, 0xaa, 0x80, 0x80, 0x00, 0x80, 0x80, 0x80, 0x80, 0x80, 0x00], "i8", 128),
  },
  {
    name: "left shift ×4",
    instr: "PSLLI",
    a: makeVector([1, 2, 3, 4], "i32", 128),
    imm: 2,
  },
];

export default function Home() {
  const [vecA, setVecA] = useState<Vector>(DEFAULT_A);
  const [vecB, setVecB] = useState<Vector>(DEFAULT_B);
  const [instrName, setInstrName] = useState<string>("PADD");
  const [imm, setImm] = useState<number>(0b11100100);
  const [fmt, setFmt] = useState<DisplayFmt>("dec");
  const [tab, setTab] = useState<ActiveTab>("lanes");

  const [result, setResult] = useState<InstructionResult | null>(null);
  const [history, setHistory] = useState<ExecutionStep[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);

  const def = getInstruction(instrName);
  const needsB = def ? def.inputs === 2 : false;
  const hasImm = def?.hasImm ?? false;

  const run = useCallback(() => {
    if (!def) return;
    try {
      const inputs = needsB ? [vecA, vecB] : [vecA];
      const res = executeInstruction(instrName, inputs, hasImm ? imm : undefined);
      setResult(res);
      setError(null);
      const step: ExecutionStep = {
        instruction: instrName,
        inputs,
        imm: hasImm ? imm : undefined,
        result: res,
        timestamp: Date.now(),
      };
      setHistory((h) => [...h, step]);
      setHistoryIdx((prev) => prev + 1);
    } catch (e) {
      setError(String(e));
    }
  }, [vecA, vecB, instrName, imm, def, needsB, hasImm]);

  const loadHistoryStep = (i: number) => {
    const step = history[i];
    if (!step) return;
    setHistoryIdx(i);
    setInstrName(step.instruction);
    setVecA(step.inputs[0]);
    if (step.inputs[1]) setVecB(step.inputs[1]);
    if (step.imm !== undefined) setImm(step.imm);
    setResult(step.result);
  };

  const currentBefore = result
    ? history[historyIdx]?.inputs ?? [vecA, vecB]
    : [vecA, vecB];

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* Header */}
      <header className="border-b border-zinc-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded bg-violet-600 flex items-center justify-center text-white font-bold text-sm">V</div>
          <span className="font-semibold text-lg tracking-tight">VectorLab</span>
          <span className="text-zinc-600 text-sm">SIMD Playground</span>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-zinc-600 text-xs mr-1">display:</span>
          {(["dec", "hex", "bin"] as DisplayFmt[]).map((f) => (
            <button
              key={f}
              onClick={() => setFmt(f)}
              className={clsx(
                "px-2.5 py-1 rounded text-xs font-mono transition-colors",
                fmt === f ? "bg-zinc-700 text-white" : "text-zinc-500 hover:text-zinc-300"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </header>

      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[280px_1fr_260px] gap-6">

        {/* LEFT: instruction picker + history */}
        <aside className="flex flex-col gap-6">
          <section>
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-3">Instructions</h2>
            <InstructionPicker selected={instrName} onSelect={setInstrName} />
          </section>

          <section>
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-3">History</h2>
            <HistoryPanel history={history} current={historyIdx} onSelect={loadHistoryStep} />
          </section>
        </aside>

        {/* CENTER: editors + viz */}
        <main className="flex flex-col gap-5">

          {/* Vector inputs */}
          <section className="flex flex-col gap-3">
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Operands</h2>
            <VectorEditor label="a" value={vecA} onChange={setVecA} />
            {needsB && (
              <VectorEditor label="b" value={vecB} onChange={(v) => {
                setVecB({ ...v, type: vecA.type, width: vecA.width });
              }} />
            )}
          </section>

          {/* Immediate */}
          {hasImm && (
            <section className="flex items-center gap-3">
              <label className="text-zinc-400 text-sm font-mono">imm8 =</label>
              <input
                type="number"
                min={0}
                max={255}
                value={imm}
                onChange={(e) => setImm(parseInt(e.target.value) || 0)}
                className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-sm font-mono w-24 text-white outline-none focus:border-violet-500"
              />
              <span className="text-zinc-500 font-mono text-xs">
                = 0b{imm.toString(2).padStart(8, "0")} = 0x{imm.toString(16).toUpperCase()}
              </span>
            </section>
          )}

          {/* Execute */}
          <button
            onClick={run}
            className="w-full bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white font-semibold py-2.5 rounded-lg transition-colors text-sm font-mono"
          >
            Execute {instrName}
          </button>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded p-3 text-red-300 text-sm font-mono">
              {error}
            </div>
          )}

          {/* Visualization tabs */}
          <AnimatePresence mode="wait">
            {result && (
              <motion.section
                key="viz"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="flex flex-col gap-3"
              >
                <div className="flex items-center justify-between">
                  <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Visualization</h2>
                  <div className="flex gap-1">
                    {(["lanes", "bits", ...(result.mask ? ["mask"] : [])] as ActiveTab[]).map((t) => (
                      <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={clsx(
                          "px-2.5 py-0.5 rounded text-xs font-mono transition-colors",
                          tab === t ? "bg-zinc-700 text-white" : "text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
                  {tab === "lanes" && (
                    <LaneVisualizer
                      before={currentBefore.slice(0, needsB ? 2 : 1)}
                      after={result.output}
                      laneMapping={result.laneMapping}
                      mask={result.mask}
                      fmt={fmt}
                      labels={needsB ? ["a", "b"] : ["a"]}
                    />
                  )}
                  {tab === "bits" && (
                    <div className="flex flex-col gap-4">
                      {currentBefore.slice(0, needsB ? 2 : 1).map((v, i) => (
                        <BitView key={i} vector={v} label={needsB ? ["a", "b"][i] : "a"} />
                      ))}
                      <div className="border-t border-zinc-800 pt-4">
                        <BitView vector={result.output} label="out" />
                      </div>
                    </div>
                  )}
                  {tab === "mask" && result.mask && (
                    <MaskView
                      mask={result.mask}
                      scalarResult={result.scalarResult}
                      laneCount={result.output.lanes.length}
                    />
                  )}
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Explanation */}
          <section>
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider mb-3">Explanation</h2>
            <ExplanationPanel result={result} def={def ?? null} />
          </section>
        </main>

        {/* RIGHT: output register + quick ref + presets */}
        <aside className="flex flex-col gap-5">
          {result && (
            <section className="flex flex-col gap-2">
              <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Output Register</h2>
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 font-mono text-sm">
                <div className="flex items-center gap-2 mb-2 flex-wrap">
                  <span className="text-zinc-500 text-[11px] uppercase">type</span>
                  <span className="text-violet-300">{result.output.type}</span>
                  <span className="text-zinc-500 text-[11px] uppercase ml-2">width</span>
                  <span className="text-sky-300">{result.output.width}b</span>
                  <span className="text-zinc-500 text-[11px] uppercase ml-2">lanes</span>
                  <span className="text-amber-300">{result.output.lanes.length}</span>
                </div>
                <div className="flex flex-col gap-1 max-h-48 overflow-y-auto">
                  {result.output.lanes.map((lane, i) => (
                    <div key={i} className="flex items-center gap-2 text-xs">
                      <span className="text-zinc-600 w-6">[{i}]</span>
                      <span className="text-white">{lane.value}</span>
                      <span className="text-zinc-600 ml-auto font-mono text-[10px]">
                        {lane.bits.length <= 16 ? lane.bits : lane.bits.slice(0, 8) + "…"}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </section>
          )}

          <section className="flex flex-col gap-2">
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Quick Reference</h2>
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-400 space-y-1.5">
              <p><span className="text-zinc-300">128-bit XMM:</span> SSE/SSE2/SSE4</p>
              <p><span className="text-zinc-300">256-bit YMM:</span> AVX/AVX2</p>
              <p><span className="text-zinc-300">512-bit ZMM:</span> AVX-512</p>
              <div className="border-t border-zinc-800 pt-2 mt-2">
                <p className="text-zinc-500 mb-1">Lane counts (128-bit):</p>
                <p>i8  → 16 lanes</p>
                <p>i16 →  8 lanes</p>
                <p>i32 →  4 lanes</p>
                <p>f32 →  4 lanes</p>
              </div>
              <div className="border-t border-zinc-800 pt-2 mt-2 space-y-1">
                <p className="text-zinc-500">Tip: PXOR a, a zeroes a register</p>
                <p className="text-zinc-500">Tip: PCMPEQ + PMOVMSKB → branch</p>
                <p className="text-zinc-500">Tip: PSHUFD imm=0x1B reverses lanes</p>
              </div>
            </div>
          </section>

          <section className="flex flex-col gap-2">
            <h2 className="text-zinc-400 text-xs font-semibold uppercase tracking-wider">Presets</h2>
            <div className="flex flex-col gap-1.5">
              {PRESETS.map((p) => (
                <button
                  key={p.name}
                  onClick={() => {
                    setVecA(p.a);
                    if (p.b) setVecB(p.b);
                    setInstrName(p.instr);
                    if (p.imm !== undefined) setImm(p.imm);
                    setResult(null);
                  }}
                  className="text-left px-2 py-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-600 rounded text-xs font-mono text-zinc-300 hover:text-white transition-colors"
                >
                  <span className="text-violet-400">{p.instr}</span>
                  <span className="text-zinc-500 ml-2">{p.name}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
