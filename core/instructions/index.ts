import { Vector, Lane, makeLane, ElementType } from "../vector";

export type LaneMapping = (number | null)[]; // null = no source (zero/blend)

export type InstructionResult = {
  output: Vector;
  laneMapping?: LaneMapping; // for shuffle viz
  mask?: boolean[]; // for compare/movemask viz
  scalarResult?: number; // for movemask
  explanation: string;
  metadata: {
    latency: number;
    throughput: number; // reciprocal throughput (cycles)
    category: string;
  };
};

type InstrFn = (a: Vector, b?: Vector, extra?: unknown) => InstructionResult;

function clampLane(value: number, type: ElementType): number {
  if (type === "f32") return value;
  const bits = { i8: 8, i16: 16, i32: 32 }[type as "i8" | "i16" | "i32"];
  const mask = (1 << bits) - 1;
  return value & mask;
}

function applyBinOp(
  a: Vector,
  b: Vector,
  op: (x: number, y: number) => number,
  explanation: string,
  meta: InstructionResult["metadata"]
): InstructionResult {
  const lanes: Lane[] = a.lanes.map((lane, i) => {
    const result = clampLane(op(lane.value, b.lanes[i].value), a.type);
    return makeLane(result, a.type);
  });
  return {
    output: { ...a, lanes },
    explanation,
    metadata: meta,
  };
}

// ── Arithmetic ────────────────────────────────────────────────────────────────

export const PADD: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x + y,
    `PADD: Each lane[i] = a[i] + b[i]. Overflow wraps at element width.`,
    { latency: 1, throughput: 0.33, category: "Arithmetic" }
  );

export const PSUB: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x - y,
    `PSUB: Each lane[i] = a[i] - b[i]. Underflow wraps at element width.`,
    { latency: 1, throughput: 0.33, category: "Arithmetic" }
  );

export const PMUL: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x * y,
    `PMULL: Each lane[i] = lower_half(a[i] * b[i]). Only low bits kept.`,
    { latency: 5, throughput: 1, category: "Arithmetic" }
  );

// ── Logical ───────────────────────────────────────────────────────────────────

export const PAND: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x & y,
    `PAND: Bitwise AND across the entire register. Useful for masking bits.`,
    { latency: 1, throughput: 0.33, category: "Logical" }
  );

export const POR: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x | y,
    `POR: Bitwise OR across the entire register.`,
    { latency: 1, throughput: 0.33, category: "Logical" }
  );

export const PXOR: InstrFn = (a, b) =>
  applyBinOp(
    a,
    b!,
    (x, y) => x ^ y,
    `PXOR: Bitwise XOR. PXOR v, v zeroes a register — the canonical zero idiom.`,
    { latency: 1, throughput: 0.33, category: "Logical" }
  );

// ── Compare ───────────────────────────────────────────────────────────────────

function cmpOp(
  a: Vector,
  b: Vector,
  pred: (x: number, y: number) => boolean,
  name: string,
  desc: string
): InstructionResult {
  const allOnes = (1 << { i8: 8, i16: 16, i32: 32, f32: 32 }[a.type]) - 1;
  const lanes: Lane[] = a.lanes.map((lane, i) => {
    const result = pred(lane.value, b.lanes[i].value) ? allOnes : 0;
    return makeLane(result, a.type);
  });
  const mask = a.lanes.map((lane, i) => pred(lane.value, b.lanes[i].value));
  return {
    output: { ...a, lanes },
    mask,
    explanation: `${name}: lane[i] = all-ones if (a[i] ${desc} b[i]) else 0. Output is a boolean mask vector.`,
    metadata: { latency: 1, throughput: 0.5, category: "Compare" },
  };
}

export const PCMPEQ: InstrFn = (a, b) => cmpOp(a, b!, (x, y) => x === y, "PCMPEQ", "==");
export const PCMPLT: InstrFn = (a, b) => cmpOp(a, b!, (x, y) => x < y, "PCMPLT", "<");
export const PCMPGT: InstrFn = (a, b) => cmpOp(a, b!, (x, y) => x > y, "PCMPGT", ">");

// ── Data Movement ─────────────────────────────────────────────────────────────

export const VMOV: InstrFn = (a) => ({
  output: { ...a },
  explanation: `VMOV: Copy register. Lane values and layout preserved exactly.`,
  metadata: { latency: 1, throughput: 0.33, category: "Move" },
});

// ── Shuffle ───────────────────────────────────────────────────────────────────

export const PSHUFD: InstrFn = (a, _b, extra) => {
  // extra = imm8 (0-255): pairs of 2-bit selectors for 4 dwords
  const imm = (extra as number) ?? 0b11100100; // identity by default
  const sel = [imm & 3, (imm >> 2) & 3, (imm >> 4) & 3, (imm >> 6) & 3];
  const lanes: Lane[] = sel.map((s) => ({ ...a.lanes[s] }));
  return {
    output: { ...a, lanes },
    laneMapping: sel,
    explanation: `PSHUFD imm=${imm.toString(2).padStart(8,"0")}b: Reorder 32-bit dwords within 128-bit lane using 2-bit selectors. sel=[${sel}]`,
    metadata: { latency: 1, throughput: 1, category: "Shuffle" },
  };
};

export const VPSHUFB: InstrFn = (a, b) => {
  // b encodes per-byte shuffle indices; bit 7 = zero that byte
  const laneMapping: (number | null)[] = [];
  const lanes: Lane[] = b!.lanes.map((ctrl, i) => {
    const idx = ctrl.value & 0xf;
    const zero = (ctrl.value >> 7) & 1;
    laneMapping.push(zero ? null : idx);
    if (zero) return makeLane(0, a.type);
    return { ...a.lanes[idx % a.lanes.length] };
  });
  return {
    output: { ...a, lanes },
    laneMapping,
    explanation: `VPSHUFB: Per-byte shuffle. Control vector b: low nibble = src index, bit7=1 → zero. Powerful for byte reordering / endian swaps.`,
    metadata: { latency: 1, throughput: 1, category: "Shuffle" },
  };
};

// ── Blend ─────────────────────────────────────────────────────────────────────

export const VPBLENDW: InstrFn = (a, b, extra) => {
  const imm = (extra as number) ?? 0;
  const lanes: Lane[] = a.lanes.map((lane, i) => {
    const useb = (imm >> (i % 8)) & 1;
    return useb ? { ...b!.lanes[i] } : { ...lane };
  });
  const laneMapping: LaneMapping = a.lanes.map((_, i) => {
    const useb = (imm >> (i % 8)) & 1;
    return useb ? a.lanes.length + i : i; // encode: ≥N = from b
  });
  return {
    output: { ...a, lanes },
    laneMapping,
    explanation: `VPBLENDW imm=${imm.toString(2).padStart(8,"0")}b: Select word[i] from b when imm bit[i]=1, else from a.`,
    metadata: { latency: 1, throughput: 0.33, category: "Blend" },
  };
};

// ── Movemask ──────────────────────────────────────────────────────────────────

export const PMOVMSKB: InstrFn = (a) => {
  let scalar = 0;
  const mask: boolean[] = a.lanes.map((lane, i) => {
    const msb = (lane.value >> 7) & 1;
    if (msb) scalar |= 1 << i;
    return msb === 1;
  });
  return {
    output: { ...a }, // src unchanged
    mask,
    scalarResult: scalar,
    explanation: `PMOVMSKB: Extract MSB of each byte → pack into integer. Result = 0x${scalar.toString(16).toUpperCase()} (${scalar.toString(2).padStart(a.lanes.length, "0")}b). Used after compare to branch on SIMD results.`,
    metadata: { latency: 3, throughput: 1, category: "Movemask" },
  };
};

// ── Shift ─────────────────────────────────────────────────────────────────────

export const PSLLI: InstrFn = (a, _b, extra) => {
  const imm = (extra as number) ?? 1;
  const lanes: Lane[] = a.lanes.map((lane) =>
    makeLane(clampLane(lane.value << imm, a.type), a.type)
  );
  return {
    output: { ...a, lanes },
    explanation: `PSLLI imm=${imm}: Logical left shift each element by ${imm} bits. Equivalent to multiply by ${1 << imm} (no overflow guard).`,
    metadata: { latency: 1, throughput: 0.5, category: "Shift" },
  };
};

export const PSRLI: InstrFn = (a, _b, extra) => {
  const imm = (extra as number) ?? 1;
  const bits = { i8: 8, i16: 16, i32: 32, f32: 32 }[a.type];
  const mask = (1 << bits) - 1;
  const lanes: Lane[] = a.lanes.map((lane) =>
    makeLane(clampLane((lane.value & mask) >>> imm, a.type), a.type)
  );
  return {
    output: { ...a, lanes },
    explanation: `PSRLI imm=${imm}: Logical right shift each element by ${imm} bits (zero-fill high bits). Equivalent to unsigned divide by ${1 << imm}.`,
    metadata: { latency: 1, throughput: 0.5, category: "Shift" },
  };
};

// ── Registry ──────────────────────────────────────────────────────────────────

export type InstructionDef = {
  name: string;
  label: string;
  fn: InstrFn;
  inputs: number; // 1 or 2
  hasImm?: boolean; // takes immediate operand
  immBits?: number; // bits for immediate
  category: string;
  description: string;
};

export const INSTRUCTIONS: InstructionDef[] = [
  { name: "PADD",    label: "PADD",    fn: PADD,    inputs: 2, category: "Arithmetic", description: "Packed integer add" },
  { name: "PSUB",    label: "PSUB",    fn: PSUB,    inputs: 2, category: "Arithmetic", description: "Packed integer subtract" },
  { name: "PMUL",    label: "PMUL",    fn: PMUL,    inputs: 2, category: "Arithmetic", description: "Packed integer multiply (low)" },
  { name: "PAND",    label: "PAND",    fn: PAND,    inputs: 2, category: "Logical",    description: "Bitwise AND" },
  { name: "POR",     label: "POR",     fn: POR,     inputs: 2, category: "Logical",    description: "Bitwise OR" },
  { name: "PXOR",    label: "PXOR",    fn: PXOR,    inputs: 2, category: "Logical",    description: "Bitwise XOR (use PXOR v,v to zero)" },
  { name: "PCMPEQ",  label: "PCMPEQ",  fn: PCMPEQ,  inputs: 2, category: "Compare",   description: "Packed compare equal → mask" },
  { name: "PCMPLT",  label: "PCMPLT",  fn: PCMPLT,  inputs: 2, category: "Compare",   description: "Packed compare less-than → mask" },
  { name: "PCMPGT",  label: "PCMPGT",  fn: PCMPGT,  inputs: 2, category: "Compare",   description: "Packed compare greater-than → mask" },
  { name: "VMOV",    label: "VMOV",    fn: VMOV,    inputs: 1, category: "Move",       description: "Move/copy register" },
  { name: "PSHUFD",  label: "PSHUFD",  fn: PSHUFD,  inputs: 1, hasImm: true, immBits: 8, category: "Shuffle", description: "Shuffle 32-bit dwords (imm8)" },
  { name: "VPSHUFB", label: "VPSHUFB", fn: VPSHUFB, inputs: 2, category: "Shuffle",    description: "Per-byte shuffle by control vector" },
  { name: "VPBLENDW",label: "VPBLENDW",fn: VPBLENDW,inputs: 2, hasImm: true, immBits: 8, category: "Blend", description: "Blend words by imm8 selector" },
  { name: "PMOVMSKB",label: "PMOVMSKB",fn: PMOVMSKB,inputs: 1, category: "Movemask",   description: "Extract MSB of each byte → integer" },
  { name: "PSLLI",   label: "PSLLI",   fn: PSLLI,   inputs: 1, hasImm: true, immBits: 8, category: "Shift", description: "Logical left shift by imm" },
  { name: "PSRLI",   label: "PSRLI",   fn: PSRLI,   inputs: 1, hasImm: true, immBits: 8, category: "Shift", description: "Logical right shift by imm" },
];

export function getInstruction(name: string): InstructionDef | undefined {
  return INSTRUCTIONS.find((i) => i.name === name);
}
