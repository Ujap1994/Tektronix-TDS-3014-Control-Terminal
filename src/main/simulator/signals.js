// Virtual test signals connected to the simulator's four inputs.
// All signals are harmonics of 1 kHz, so every channel is stable when
// triggering on any of them.

/** Smooth square wave with finite rise/fall time. */
function square(t, freq, low, high, duty, edge) {
  const period = 1 / freq;
  let ph = (t % period) / period;
  if (ph < 0) ph += 1;
  const e = edge / period;
  const d = duty;
  let x;
  if (ph < e) x = ph / e;
  else if (ph < d) x = 1;
  else if (ph < d + e) x = 1 - (ph - d) / e;
  else x = 0;
  return low + (high - low) * x;
}

function triangle(t, freq, amp) {
  const period = 1 / freq;
  let ph = (t % period) / period;
  if (ph < 0) ph += 1;
  const x = ph < 0.5 ? ph * 4 - 1 : 3 - ph * 4;
  return amp * x;
}

/** Signal definitions (volts at the probe tip). */
export const SIGNALS = {
  1: {
    name: '1 kHz sine, 3 Vpp',
    freq: 1000,
    noise: 0.012,
    fn: (t) => 1.5 * Math.sin(2 * Math.PI * 1000 * t)
  },
  2: {
    name: '1 kHz square 0…3.3 V, 40 % duty',
    freq: 1000,
    noise: 0.01,
    fn: (t) => square(t + 0.00005, 1000, 0, 3.3, 0.4, 1.2e-6)
  },
  3: {
    name: '2 kHz triangle, 1.6 Vpp',
    freq: 2000,
    noise: 0.008,
    fn: (t) => triangle(t, 2000, 0.8)
  },
  4: {
    name: '5 kHz sine 0.8 Vpp + 0.2 V DC',
    freq: 5000,
    noise: 0.02,
    fn: (t) => 0.2 + 0.4 * Math.sin(2 * Math.PI * 5000 * t + 0.6)
  }
};

/** Deterministic pseudo random generator (mulberry32). */
export function createRng(seed = 1) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Approximately normally distributed noise. */
export function gaussian(rng) {
  return (rng() + rng() + rng() + rng() - 2) * 0.866;
}

/**
 * Finds the time offset at which `fn` crosses `level` with the given slope.
 * @returns {number|null} offset within one period, or null if the level is never crossed
 */
export function findTriggerOffset(fn, freq, level, rising) {
  const period = 1 / freq;
  const steps = 2000;
  // Start slightly before t=0 so a crossing exactly at t=0 is found as well.
  let prev = fn(-period / steps);
  for (let i = 0; i <= steps; i++) {
    const t = (i / steps) * period;
    const v = fn(t);
    const ok = rising ? prev < level && v >= level : prev > level && v <= level;
    if (ok) {
      const t0 = ((i - 1) / steps) * period;
      return t0 + ((level - prev) / (v - prev || 1)) * (period / steps);
    }
    prev = v;
  }
  return null;
}
