"use client";
import { useState, useCallback } from "react";
import { Vector, makeVector, ElementType, VectorWidth } from "@/core/vector";
import { InstructionResult, getInstruction } from "@/core/instructions";
import { executeInstruction, ExecutionStep } from "@/core/interpreter";
import VectorEditor from "@/components/VectorEditor";
import InstructionPicker from "@/components/InstructionPicker";
import LaneVisualizer from "@/components/visualization/LaneVisualizer";
import BitView from "@/components/visualization/BitView";
import MaskView from "@/components/visualization/MaskView";
import OperationView from "@/components/visualization/OperationView";
import PipelineView from "@/components/visualization/PipelineView";
import ExplanationPanel from "@/components/ExplanationPanel";
import HistoryPanel from "@/components/HistoryPanel";
import { motion, AnimatePresence } from "framer-motion";
import clsx from "clsx";

type DisplayFmt = "dec" | "hex" | "bin";
type ActiveTab = "lanes" | "equations" | "bits" | "mask" | "pipeline";

const DEFAULT_A = makeVector([12, 4, 7, 99], "i32", 128);
const DEFAULT_B = makeVector([1, 8, 3, 5], "i32", 128);

const PRESETS: Array<{
  name: string;
  instr: string;
  a: Vector;
  b?: Vector;
  imm?: number;
}> = [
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
    imm: 0b00011011,
  },
  {
    name: "zero register",
    instr: "PXOR",
    a: makeVector([42, 99, -1, 7], "i32", 128),
    b: makeVector([42, 99, -1, 7], "i32", 128),
  },
  {
    name: "mask negatives",
    instr: "PCMPLT",
    a: makeVector([5, -1, 0, -99, 7, -3, 12, 4], "i16", 128),
    b: makeVector(new Array(8).fill(0), "i16", 128),
  },
  {
    name: "movemask",
    instr: "PMOVMSKB",
    a: makeVector([0x80,0x01,0xff,0x00,0x80,0x7f,0xaa,0x80,0x80,0x00,0x80,0x80,0x80,0x80,0x80,0x00], "i8", 128),
  },
  {
    name: "shift ×4",
    instr: "PSLLI",
    a: makeVector([1, 2, 3, 4], "i32", 128),
    imm: 2,
  },
  {
    name: "blend evens",
    instr: "VPBLENDW",
    a: makeVector([10, 20, 30, 40, 50, 60, 70, 80], "i16", 128),
    b: makeVector([11, 21, 31, 41, 51, 61, 71, 81], "i16", 128),
    imm: 0b10101010,
  },
];

export default function Home() {
  const [vecA, setVecA] = useState<Vector>(DEFAULT_A);
  const [vecB, setVecB] = useState<Vector>(DEFAULT_B);
  const [instrName, setInstrName] = useState<string>("PADD");
  const [imm, setImm] = useState<number>(0b11100100);
  const [fmt, setFmt] = useState<DisplayFmt>("dec");
  const [tab, setTab] = useState<ActiveTab>("lanes");
  const [runKey, setRunKey] = useState(0);

  const [result, setResult] = useState<InstructionResult | null>(null);
  const [history, setHistory] = useState<ExecutionStep[]>([]);
  const [historyIdx, setHistoryIdx] = useState<number>(-1);
  const [error, setError] = useState<string | null>(null);
  const [isRunning, setIsRunning] = useState(false);

  const def = getInstruction(instrName);
  const needsB = def ? def.inputs === 2 : false;
  const hasImm = def?.hasImm ?? false;

  const run = useCallback(async () => {
    if (!def || isRunning) return;
    setIsRunning(true);

    // Brief "computing" flash
    await new Promise((r) => setTimeout(r, 80));

    try {
      const inputs = needsB ? [vecA, vecB] : [vecA];
      const res = executeInstruction(instrName, inputs, hasImm ? imm : undefined);
      const newKey = runKey + 1;
      setResult(res);
      setRunKey(newKey);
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
    } finally {
      setIsRunning(false);
    }
  }, [vecA, vecB, instrName, imm, def, needsB, hasImm, runKey, isRunning]);

  const loadHistoryStep = (i: number) => {
    const step = history[i];
    if (!step) return;
    setHistoryIdx(i);
    setInstrName(step.instruction);
    setVecA(step.inputs[0]);
    if (step.inputs[1]) setVecB(step.inputs[1]);
    if (step.imm !== undefined) setImm(step.imm);
    setResult(step.result);
    setRunKey((k) => k + 1);
  };

  const currentBefore = history[historyIdx]?.inputs ?? [vecA, vecB];
  const availableTabs: ActiveTab[] = [
    "lanes",
    "equations",
    "bits",
    ...(result?.mask ? ["mask" as ActiveTab] : []),
    "pipeline",
  ];

  return (
    <div className="min-h-screen bg-zinc-950 text-white">
      {/* ── Header ──────────────────────────────────────────────── */}
      <header className="border-b border-zinc-800 px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-7 h-7 rounded bg-violet-600 flex items-center justify-center text-white font-bold text-sm select-none">
            V
          </div>
          <span className="font-semibold text-lg tracking-tight">VectorLab</span>
          <span className="text-zinc-700 text-sm hidden sm:block">SIMD Playground</span>
        </div>
        <div className="flex items-center gap-1">
          <span className="text-zinc-600 text-xs mr-2">display:</span>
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

      <div className="max-w-7xl mx-auto px-4 py-6 grid grid-cols-1 lg:grid-cols-[260px_1fr_260px] gap-6">

        {/* ── LEFT ────────────────────────────────────────────────── */}
        <aside className="flex flex-col gap-6">
          <section>
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider mb-3">
              Instructions
            </h2>
            <InstructionPicker selected={instrName} onSelect={setInstrName} />
          </section>

          <section>
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider mb-2">
              History
            </h2>
            <HistoryPanel
              history={history}
              current={historyIdx}
              onSelect={loadHistoryStep}
            />
          </section>
        </aside>

        {/* ── CENTER ──────────────────────────────────────────────── */}
        <main className="flex flex-col gap-5 min-w-0">

          {/* Operands */}
          <section className="flex flex-col gap-3">
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
              Operands
            </h2>
            <VectorEditor label="a" value={vecA} onChange={setVecA} />
            {needsB && (
              <VectorEditor
                label="b"
                value={vecB}
                onChange={(v) => setVecB({ ...v, type: vecA.type, width: vecA.width })}
              />
            )}
          </section>

          {/* Immediate */}
          {hasImm && (
            <section className="flex items-center gap-3 flex-wrap">
              <label className="text-zinc-400 text-sm font-mono">imm8 =</label>
              <input
                type="number"
                min={0}
                max={255}
                value={imm}
                onChange={(e) => setImm(Math.max(0, Math.min(255, parseInt(e.target.value) || 0)))}
                className="bg-zinc-900 border border-zinc-700 rounded px-2 py-1 text-sm font-mono w-24 text-white outline-none focus:border-violet-500"
              />
              <span className="text-zinc-500 font-mono text-xs">
                0b{imm.toString(2).padStart(8, "0")}  ·  0x{imm.toString(16).toUpperCase()}
              </span>
            </section>
          )}

          {/* Execute button */}
          <motion.button
            onClick={run}
            disabled={isRunning}
            whileTap={{ scale: 0.97 }}
            className={clsx(
              "w-full font-semibold py-2.5 rounded-lg transition-all text-sm font-mono",
              "relative overflow-hidden",
              isRunning
                ? "bg-violet-700 text-violet-300 cursor-wait"
                : "bg-violet-600 hover:bg-violet-500 active:bg-violet-700 text-white"
            )}
          >
            {isRunning ? (
              <span className="flex items-center justify-center gap-2">
                <motion.span
                  animate={{ rotate: 360 }}
                  transition={{ repeat: Infinity, duration: 0.6, ease: "linear" }}
                  className="inline-block"
                >
                  ⟳
                </motion.span>
                Computing…
              </span>
            ) : (
              `Execute  ${instrName}`
            )}
          </motion.button>

          {error && (
            <div className="bg-red-900/30 border border-red-700 rounded p-3 text-red-300 text-sm font-mono">
              {error}
            </div>
          )}

          {/* ── Visualization ──────────────────────────────────── */}
          <AnimatePresence mode="wait">
            {result && (
              <motion.section
                key="viz"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col gap-3"
              >
                {/* Tab bar */}
                <div className="flex items-center justify-between">
                  <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
                    Visualization
                  </h2>
                  <div className="flex gap-0.5 bg-zinc-900 border border-zinc-800 rounded-lg p-0.5">
                    {availableTabs.map((t) => (
                      <button
                        key={t}
                        onClick={() => setTab(t)}
                        className={clsx(
                          "px-2.5 py-1 rounded-md text-xs font-mono transition-all",
                          tab === t
                            ? "bg-zinc-700 text-white shadow-sm"
                            : "text-zinc-500 hover:text-zinc-300"
                        )}
                      >
                        {t}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Tab content */}
                <div className="bg-zinc-900 border border-zinc-800 rounded-xl p-4 min-h-[160px]">
                  <AnimatePresence mode="wait">
                    <motion.div
                      key={tab}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -6 }}
                      transition={{ duration: 0.15 }}
                    >
                      {tab === "lanes" && (
                        <LaneVisualizer
                          before={currentBefore.slice(0, needsB ? 2 : 1)}
                          after={result.output}
                          laneMapping={result.laneMapping}
                          mask={result.mask}
                          fmt={fmt}
                          labels={needsB ? ["a", "b"] : ["a"]}
                          runKey={runKey}
                        />
                      )}
                      {tab === "equations" && (
                        <OperationView
                          instrName={instrName}
                          imm={hasImm ? imm : undefined}
                          before={currentBefore.slice(0, needsB ? 2 : 1)}
                          after={result.output}
                          laneMapping={result.laneMapping}
                          mask={result.mask}
                          fmt={fmt}
                          runKey={runKey}
                        />
                      )}
                      {tab === "bits" && (
                        <div className="flex flex-col gap-5">
                          {currentBefore.slice(0, needsB ? 2 : 1).map((v, i) => (
                            <BitView
                              key={i}
                              vector={v}
                              label={needsB ? ["a", "b"][i] : "a"}
                              runKey={runKey}
                            />
                          ))}
                          <div className="border-t border-zinc-800 pt-4">
                            <BitView
                              vector={result.output}
                              label="out"
                              compareWith={currentBefore[0]}
                              runKey={runKey}
                            />
                          </div>
                        </div>
                      )}
                      {tab === "mask" && result.mask && (
                        <MaskView
                          mask={result.mask}
                          scalarResult={result.scalarResult}
                          laneCount={result.output.lanes.length}
                          runKey={runKey}
                        />
                      )}
                      {tab === "pipeline" && (
                        <PipelineView
                          result={result}
                          instrName={instrName}
                          laneCount={result.output.lanes.length}
                          runKey={runKey}
                        />
                      )}
                    </motion.div>
                  </AnimatePresence>
                </div>
              </motion.section>
            )}
          </AnimatePresence>

          {/* Explanation */}
          <section>
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider mb-3">
              Explanation
            </h2>
            <ExplanationPanel result={result} def={def ?? null} />
          </section>
        </main>

        {/* ── RIGHT ───────────────────────────────────────────────── */}
        <aside className="flex flex-col gap-5">

          {/* Output register dump */}
          {result && (
            <section className="flex flex-col gap-2">
              <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
                Output Register
              </h2>
              <motion.div
                key={runKey}
                initial={{ opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 font-mono text-sm"
              >
                <div className="flex items-center gap-2 mb-2 flex-wrap text-[11px]">
                  <span className="text-zinc-600 uppercase">type</span>
                  <span className="text-violet-300">{result.output.type}</span>
                  <span className="text-zinc-600 uppercase ml-1">width</span>
                  <span className="text-sky-300">{result.output.width}b</span>
                  <span className="text-zinc-600 uppercase ml-1">lanes</span>
                  <span className="text-amber-300">{result.output.lanes.length}</span>
                </div>
                <div className="flex flex-col gap-0.5 max-h-52 overflow-y-auto">
                  {result.output.lanes.map((lane, i) => {
                    const prev = currentBefore[0]?.lanes[i]?.value;
                    const changed = prev !== undefined && prev !== lane.value;
                    return (
                      <div key={i} className="flex items-center gap-2 text-xs">
                        <span className="text-zinc-600 w-6">[{i}]</span>
                        <span className={changed ? "text-violet-300 font-semibold" : "text-white"}>
                          {lane.value}
                        </span>
                        {changed && (
                          <span className="text-zinc-600 text-[10px] ml-auto">
                            was {prev}
                          </span>
                        )}
                      </div>
                    );
                  })}
                </div>
                {result.scalarResult !== undefined && (
                  <div className="mt-2 pt-2 border-t border-zinc-800 text-xs">
                    <span className="text-zinc-500">scalar: </span>
                    <span className="text-rose-400 font-semibold">
                      0x{result.scalarResult.toString(16).toUpperCase()}
                    </span>
                  </div>
                )}
              </motion.div>
            </section>
          )}

          {/* Quick reference */}
          <section className="flex flex-col gap-2">
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
              Quick Reference
            </h2>
            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-3 text-xs font-mono text-zinc-400 space-y-1.5">
              <p><span className="text-zinc-300">XMM (128b):</span> SSE → SSE4.2</p>
              <p><span className="text-zinc-300">YMM (256b):</span> AVX / AVX2</p>
              <p><span className="text-zinc-300">ZMM (512b):</span> AVX-512</p>
              <div className="border-t border-zinc-800 pt-2 mt-2 space-y-0.5">
                <p className="text-zinc-600 text-[10px] uppercase tracking-wider mb-1">lane counts</p>
                <p>i8/128  →  16 lanes</p>
                <p>i16/128 →   8 lanes</p>
                <p>i32/128 →   4 lanes</p>
                <p>i32/256 →   8 lanes</p>
                <p>i32/512 →  16 lanes</p>
              </div>
              <div className="border-t border-zinc-800 pt-2 mt-2 space-y-1 text-[10px]">
                <p className="text-zinc-500">PXOR a, a → zero reg</p>
                <p className="text-zinc-500">PCMPEQ + PMOVMSKB → branch</p>
                <p className="text-zinc-500">PSHUFD 0x1B → reverse 4 dwords</p>
              </div>
            </div>
          </section>

          {/* Presets */}
          <section className="flex flex-col gap-2">
            <h2 className="text-zinc-500 text-[11px] font-semibold uppercase tracking-wider">
              Presets
            </h2>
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
                  className="text-left px-2.5 py-1.5 bg-zinc-900 border border-zinc-800 hover:border-zinc-600 rounded-lg text-xs font-mono text-zinc-300 hover:text-white transition-all hover:bg-zinc-800/60"
                >
                  <span className="text-violet-400">{p.instr}</span>
                  <span className="text-zinc-600 ml-2">{p.name}</span>
                </button>
              ))}
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}
