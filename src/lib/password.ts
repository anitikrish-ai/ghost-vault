export interface PasswordOptions {
  length: number;
  lower: boolean;
  upper: boolean;
  digits: boolean;
  symbols: boolean;
}

export const DEFAULT_PASSWORD_OPTIONS: PasswordOptions = {
  length: 20,
  lower: true,
  upper: true,
  digits: true,
  symbols: true,
};

const SETS = {
  lower: "abcdefghijkmnopqrstuvwxyz", // no l
  upper: "ABCDEFGHJKLMNPQRSTUVWXYZ", // no I or O
  digits: "23456789", // no 0 or 1
  symbols: "!@#$%^&*-_=+?",
} as const;

/** Uniform random integer in [0, max) using rejection sampling, so there is no modulo bias. */
export function randomInt(max: number, rng: (a: Uint32Array) => Uint32Array = (a) => crypto.getRandomValues(a)): number {
  if (!Number.isInteger(max) || max <= 0 || max > 2 ** 32) throw new RangeError("max out of range");
  const limit = Math.floor(2 ** 32 / max) * max;
  const buf = new Uint32Array(1);
  for (;;) {
    const v = rng(buf)[0];
    if (v < limit) return v % max;
  }
}

export function generatePassword(opts: PasswordOptions, rng?: (a: Uint32Array) => Uint32Array): string {
  const pools = (Object.keys(SETS) as (keyof typeof SETS)[]).filter((k) => opts[k]).map((k) => SETS[k]);
  if (pools.length === 0) return "";
  const length = Math.min(128, Math.max(pools.length, Math.floor(opts.length)));
  const all = pools.join("");
  // Guarantee at least one character from every selected set, then fill and shuffle.
  const chars = pools.map((p) => p[randomInt(p.length, rng)]);
  while (chars.length < length) chars.push(all[randomInt(all.length, rng)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1, rng);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

/** Rough entropy in bits for the current options. */
export function entropyBits(opts: PasswordOptions): number {
  const size = (Object.keys(SETS) as (keyof typeof SETS)[]).filter((k) => opts[k]).reduce((n, k) => n + SETS[k].length, 0);
  return size === 0 ? 0 : Math.round(opts.length * Math.log2(size));
}
