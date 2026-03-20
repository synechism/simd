"use client";
import { INSTRUCTIONS, InstructionDef } from "@/core/instructions";
import clsx from "clsx";

const CATEGORY_COLORS: Record<string, string> = {
  Arithmetic: "text-amber-400 bg-amber-500/10",
  Logical:    "text-sky-400   bg-sky-500/10",
  Compare:    "text-green-400 bg-green-500/10",
  Move:       "text-zinc-400  bg-zinc-500/10",
  Shuffle:    "text-violet-400 bg-violet-500/10",
  Blend:      "text-pink-400  bg-pink-500/10",
  Movemask:   "text-rose-400  bg-rose-500/10",
  Shift:      "text-orange-400 bg-orange-500/10",
};

type Props = {
  selected: string;
  onSelect: (name: string) => void;
};

// Group by category
const GROUPED = INSTRUCTIONS.reduce<Record<string, InstructionDef[]>>((acc, instr) => {
  acc[instr.category] = acc[instr.category] ?? [];
  acc[instr.category].push(instr);
  return acc;
}, {});

export default function InstructionPicker({ selected, onSelect }: Props) {
  return (
    <div className="flex flex-col gap-3">
      {Object.entries(GROUPED).map(([cat, instrs]) => (
        <div key={cat} className="flex flex-col gap-1.5">
          <span className={clsx("text-[11px] font-semibold uppercase tracking-wider px-1", CATEGORY_COLORS[cat] ?? "text-zinc-400")}>
            {cat}
          </span>
          <div className="flex flex-wrap gap-1.5">
            {instrs.map((instr) => (
              <button
                key={instr.name}
                onClick={() => onSelect(instr.name)}
                title={instr.description}
                className={clsx(
                  "px-2.5 py-1 rounded text-xs font-mono transition-all border",
                  selected === instr.name
                    ? "bg-violet-600 border-violet-500 text-white shadow-lg shadow-violet-500/20"
                    : "bg-zinc-900 border-zinc-700 text-zinc-300 hover:border-zinc-500 hover:text-white"
                )}
              >
                {instr.label}
              </button>
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}
