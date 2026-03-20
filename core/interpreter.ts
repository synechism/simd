import { Vector, makeVector, ElementType, VectorWidth } from "./vector";
import { InstructionResult, getInstruction } from "./instructions";

export type ExecutionStep = {
  instruction: string;
  inputs: Vector[];
  imm?: number;
  result: InstructionResult;
  timestamp: number;
};

export type SimulatorState = {
  history: ExecutionStep[];
  currentStep: number;
};

export function executeInstruction(
  name: string,
  inputs: Vector[],
  imm?: number
): InstructionResult {
  const def = getInstruction(name);
  if (!def) throw new Error(`Unknown instruction: ${name}`);
  return def.fn(inputs[0], inputs[1], imm);
}

export function parseVectorInput(
  raw: string,
  type: ElementType,
  width: VectorWidth
): Vector {
  // Accept comma-separated numbers: "1, 2, 3, 4" or hex "0xFF, 0x01"
  const parts = raw.split(",").map((s) => s.trim());
  const values = parts.map((p) => {
    if (p.startsWith("0x") || p.startsWith("0X")) return parseInt(p, 16);
    return parseFloat(p);
  });
  return makeVector(values, type, width);
}
