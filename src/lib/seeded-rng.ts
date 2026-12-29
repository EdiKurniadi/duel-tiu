export type OptionKey4 = "A" | "B" | "C" | "D";
export const FOUR_OPTION_KEYS: OptionKey4[] = ["A", "B", "C", "D"];

export interface CleanOption {
  key: OptionKey4;
  label: string;
}

export interface ProceduralQuestionBase {
  templateId: string;
  topicLabel: string;
  prompt: string;
  options: CleanOption[];
  correctKey: OptionKey4;
  explanation: string;
}

/**
 * Deterministik PRNG (Mulberry32) untuk mode Lawan Teman (seeded).
 */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Menjalankan callback dengan `Math.random` yang di-patch sementara oleh seed.
 * Membuat seluruh generator lama maupun baru otomatis deterministik!
 */
export function runWithSeededRandom<T>(seed: number | undefined, fn: () => T): T {
  if (typeof seed !== "number" || !Number.isFinite(seed)) {
    return fn();
  }
  const orig = Math.random;
  const rng = mulberry32(seed);
  Math.random = rng;
  try {
    return fn();
  } finally {
    Math.random = orig;
  }
}

export function gcd(a: number, b: number): number {
  let x = Math.abs(Math.round(a));
  let y = Math.abs(Math.round(b));
  while (y !== 0) {
    const t = y;
    y = x % y;
    x = t;
  }
  return x || 1;
}

export function lcm(a: number, b: number): number {
  return Math.abs(Math.round(a) * Math.round(b)) / gcd(a, b);
}

export function simplifyFraction(num: number, den: number): [number, number] {
  const g = gcd(num, den);
  return [num / g, den / g];
}

export function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function shuffle<T>(arr: readonly T[]): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export function formatIdNumber(num: number): string {
  if (Number.isInteger(num)) {
    return new Intl.NumberFormat("id-ID").format(num);
  }
  return num.toLocaleString("id-ID", { maximumFractionDigits: 2 });
}

export function formatRupiah(amount: number): string {
  return `Rp${new Intl.NumberFormat("id-ID").format(Math.round(amount))}`;
}

export function formatClock(totalMinutes: number): string {
  const mod = ((Math.round(totalMinutes) % 1440) + 1440) % 1440;
  const h = String(Math.floor(mod / 60)).padStart(2, "0");
  const m = String(mod % 60).padStart(2, "0");
  return `${h}.${m}`;
}

export function buildFourOptions(
  correctLabel: string,
  distractorLabels: string[]
): { options: CleanOption[]; correctKey: OptionKey4 } {
  const uniqueDistractors: string[] = [];
  const seen = new Set<string>([correctLabel]);

  for (const label of distractorLabels) {
    const clean = label.trim();
    if (!clean || seen.has(clean)) continue;
    if (/NaN|Infinity|undefined|null/.test(clean)) continue;
    seen.add(clean);
    uniqueDistractors.push(clean);
  }

  let fallbackIdx = 1;
  while (uniqueDistractors.length < 3) {
    const candidate = `${correctLabel} (${fallbackIdx++})`;
    if (!seen.has(candidate)) {
      seen.add(candidate);
      uniqueDistractors.push(candidate);
    }
  }

  const picked = shuffle(uniqueDistractors).slice(0, 3);
  const combined = shuffle([correctLabel, ...picked]);
  const options: CleanOption[] = combined.map((label, idx) => ({
    key: FOUR_OPTION_KEYS[idx],
    label,
  }));
  const correctIdx = combined.indexOf(correctLabel);
  return {
    options,
    correctKey: FOUR_OPTION_KEYS[Math.max(0, correctIdx)],
  };
}

export function buildCleanNumericOptions(
  correct: number,
  deltas: number[],
  format: (n: number) => string,
  options?: { allowZero?: boolean; allowNegative?: boolean; fallbackStep?: number }
): { options: CleanOption[]; correctKey: OptionKey4 } {
  const allowZero = options?.allowZero ?? false;
  const allowNegative = options?.allowNegative ?? false;
  const fallbackStep = options?.fallbackStep ?? 2;

  const correctLabel = format(correct);
  const seen = new Set<string>([correctLabel]);
  const distractors: string[] = [];

  for (const d of shuffle(deltas)) {
    const v = Math.round((correct + d) * 100) / 100;
    if (!Number.isFinite(v)) continue;
    if (!allowNegative && v < 0) continue;
    if (!allowZero && v === 0) continue;
    const lbl = format(v);
    if (!seen.has(lbl)) {
      seen.add(lbl);
      distractors.push(lbl);
    }
    if (distractors.length >= 6) break;
  }

  let step = fallbackStep;
  while (distractors.length < 3) {
    const v = correct + step;
    const lbl = format(v);
    if (!seen.has(lbl)) {
      seen.add(lbl);
      distractors.push(lbl);
    }
    step += fallbackStep;
  }

  return buildFourOptions(correctLabel, distractors);
}

export function pickTemplate<T extends { id: string }>(
  templates: T[],
  recentIds: string[] = []
): T {
  const fresh = templates.filter((t) => !recentIds.includes(t.id));
  return pick(fresh.length > 0 ? fresh : templates);
}
