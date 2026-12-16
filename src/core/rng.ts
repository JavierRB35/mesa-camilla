/**
 * Azar con semilla (mulberry32). La semilla va dentro del estado de cada partida: una partida
 * reanudada sigue igual y los tests son reproducibles. Las reglas son puras: reciben el estado y
 * devuelven otro, también con la semilla avanzada.
 */
export function next(seed: number): [number, number] {
  let t = (seed + 0x6d2b79f5) | 0;
  const s = t;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return [((t ^ (t >>> 14)) >>> 0) / 4294967296, s];
}

/** Generador mutable sobre una semilla, para usar dentro de una función pura. */
export class Rng {
  constructor(public seed: number) {}
  float(): number {
    const [v, s] = next(this.seed);
    this.seed = s;
    return v;
  }
  int(n: number): number {
    return Math.floor(this.float() * n);
  }
  die(): number {
    return 1 + this.int(6);
  }
  pick<T>(arr: readonly T[]): T {
    return arr[this.int(arr.length)];
  }
  shuffle<T>(arr: T[]): T[] {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }
}

export function newSeed(): number {
  return (Math.random() * 2 ** 31) | 0;
}
