export type ElementType = "i8" | "i16" | "i32" | "f32";
export type VectorWidth = 128 | 256 | 512;

export type Lane = {
  value: number;
  bits: string;
};

export type Vector = {
  type: ElementType;
  lanes: Lane[];
  width: VectorWidth;
  id?: string;
};

export type RegisterFile = {
  xmm: Vector[]; // 128-bit, 16 registers
  ymm: Vector[]; // 256-bit, 16 registers
  zmm: Vector[]; // 512-bit, 32 registers
};

export function laneCount(width: VectorWidth, type: ElementType): number {
  const elementBits = { i8: 8, i16: 16, i32: 32, f32: 32 }[type];
  return width / elementBits;
}

export function makeLane(value: number, type: ElementType): Lane {
  const bits = { i8: 8, i16: 16, i32: 32, f32: 32 }[type];
  // For display: clamp to bit width, show as unsigned binary
  const mask = (1 << bits) - 1;
  const unsigned = value & mask;
  return {
    value,
    bits: unsigned.toString(2).padStart(bits, "0"),
  };
}

export function makeVector(
  values: number[],
  type: ElementType,
  width: VectorWidth = 128
): Vector {
  const count = laneCount(width, type);
  const lanes: Lane[] = [];
  for (let i = 0; i < count; i++) {
    lanes.push(makeLane(values[i] ?? 0, type));
  }
  return { type, lanes, width };
}

export function zeroVector(type: ElementType, width: VectorWidth = 128): Vector {
  const count = laneCount(width, type);
  return makeVector(new Array(count).fill(0), type, width);
}

export function makeRegisterFile(): RegisterFile {
  return {
    xmm: Array.from({ length: 16 }, (_, i) => ({
      ...zeroVector("i32", 128),
      id: `xmm${i}`,
    })),
    ymm: Array.from({ length: 16 }, (_, i) => ({
      ...zeroVector("i32", 256),
      id: `ymm${i}`,
    })),
    zmm: Array.from({ length: 32 }, (_, i) => ({
      ...zeroVector("i32", 512),
      id: `zmm${i}`,
    })),
  };
}

export function formatValue(
  value: number,
  type: ElementType,
  fmt: "dec" | "hex" | "bin"
): string {
  const bits = { i8: 8, i16: 16, i32: 32, f32: 32 }[type];
  const mask = (1 << bits) - 1;
  const unsigned = value & mask;
  if (fmt === "hex") return "0x" + unsigned.toString(16).toUpperCase().padStart(bits / 4, "0");
  if (fmt === "bin") return unsigned.toString(2).padStart(bits, "0");
  // Signed decimal for i-types
  if (type !== "f32") {
    const signBit = 1 << (bits - 1);
    return (unsigned >= signBit ? unsigned - (1 << bits) : unsigned).toString();
  }
  // f32: reinterpret bits
  const buf = new ArrayBuffer(4);
  new Uint32Array(buf)[0] = unsigned;
  return new Float32Array(buf)[0].toPrecision(6);
}
