/**
 * Search launch angle, rubber stretch, and bank to maximize flight time.
 * Aircraft controls stay fixed. The search is a coarse grid, then Nelder–Mead
 * in the unit cube of the slider limits.
 */

import type { ControlInputs } from './aircraft';
import { DEG } from './math';
import { simulate } from './simulate';

export interface LaunchBox {
  launchAngle: [number, number];
  stretch: [number, number];
  bankAngle: [number, number];
}

/** Same limits as the launch sliders. */
export const LAUNCH_BOX: LaunchBox = {
  launchAngle: [5 * DEG, 75 * DEG],
  stretch: [0.08, 0.4],
  bankAngle: [-45 * DEG, 45 * DEG],
};

export interface SearchPlan {
  launchSteps: number[];
  stretchSteps: number[];
  bankSteps: number[];
  nmIters: number;
}

export const FULL_PLAN: SearchPlan = {
  launchSteps: [8, 16, 26, 38, 52].map((d) => d * DEG),
  stretchSteps: [0.1, 0.16, 0.22, 0.3, 0.38],
  bankSteps: [-24, -8, 0, 8, 24].map((d) => d * DEG),
  nmIters: 22,
};

export interface OptimizeProgress {
  done: number;
  total: number;
  bestTime: number;
  best: ControlInputs;
}

export interface OptimizeResult {
  inputs: ControlInputs;
  flightTime: number;
  evaluations: number;
}

type Vec = [number, number, number];

function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

function clamp01(x: Vec): Vec {
  return [clamp(x[0], 0, 1), clamp(x[1], 0, 1), clamp(x[2], 0, 1)];
}

function lerp(lo: number, hi: number, u: number): number {
  return lo + clamp(u, 0, 1) * (hi - lo);
}

function toInputs(base: ControlInputs, box: LaunchBox, x: Vec): ControlInputs {
  return {
    ...base,
    launchAngle: lerp(box.launchAngle[0], box.launchAngle[1], x[0]),
    stretch: lerp(box.stretch[0], box.stretch[1], x[1]),
    bankAngle: lerp(box.bankAngle[0], box.bankAngle[1], x[2]),
  };
}

function unitOf(box: LaunchBox, value: number, key: keyof LaunchBox): number {
  const [lo, hi] = box[key];
  return clamp((value - lo) / (hi - lo), 0, 1);
}

function add(a: Vec, b: Vec, s = 1): Vec {
  return [a[0] + s * b[0], a[1] + s * b[1], a[2] + s * b[2]];
}

function sub(a: Vec, b: Vec): Vec {
  return [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
}

function scale(a: Vec, s: number): Vec {
  return [a[0] * s, a[1] * s, a[2] * s];
}

function centroid(points: Vec[]): Vec {
  const n = points.length;
  return points.reduce<Vec>((acc, p) => add(acc, p), [0, 0, 0]).map((v) => v / n) as Vec;
}

export function optimizeLaunch(
  base: ControlInputs,
  plan: SearchPlan = FULL_PLAN,
  box: LaunchBox = LAUNCH_BOX,
  onProgress?: (progress: OptimizeProgress) => void,
): OptimizeResult {
  const gridCount = plan.launchSteps.length * plan.stretchSteps.length * plan.bankSteps.length;
  const total = gridCount + plan.nmIters * 3;
  let done = 0;
  let bestTime = -1;
  let bestX: Vec = [0.2, 0.3, 0.5];
  const cache = new Map<string, number>();

  const consider = (x: Vec, time: number) => {
    if (time > bestTime) {
      bestTime = time;
      bestX = clamp01(x);
    }
  };

  const score = (xIn: Vec): number => {
    const x = clamp01(xIn);
    const key = x.map((v) => Math.round(v * 250) / 250).join(',');
    const cached = cache.get(key);
    if (cached !== undefined) return cached;
    const inputs = toInputs(base, box, x);
    const result = simulate(inputs);
    const time = result.sane ? result.flightTime : 0;
    cache.set(key, time);
    done += 1;
    consider(x, time);
    onProgress?.({
      done,
      total: Math.max(total, done),
      bestTime: Math.max(bestTime, 0),
      best: toInputs(base, box, bestX),
    });
    return time;
  };

  for (const launch of plan.launchSteps) {
    for (const stretch of plan.stretchSteps) {
      for (const bank of plan.bankSteps) {
        score([
          unitOf(box, launch, 'launchAngle'),
          unitOf(box, stretch, 'stretch'),
          unitOf(box, bank, 'bankAngle'),
        ]);
      }
    }
  }

  const n = 3;
  const step = 0.1;
  let simplex: Vec[] = [bestX.slice() as Vec];
  for (let i = 0; i < n; i++) {
    const p = bestX.slice() as Vec;
    p[i] = clamp(p[i] + step, 0, 1);
    simplex.push(p);
  }
  let scores = simplex.map((p) => score(p));

  for (let iter = 0; iter < plan.nmIters; iter++) {
    const order = scores
      .map((value, index) => ({ value, index }))
      .sort((a, b) => b.value - a.value)
      .map((item) => item.index);
    simplex = order.map((index) => simplex[index]!);
    scores = order.map((index) => scores[index]!);
    const worst = simplex[n]!;
    const mid = centroid(simplex.slice(0, n));
    const reflected = clamp01(add(mid, sub(mid, worst)));
    const reflectedScore = score(reflected);
    if (reflectedScore > scores[0]!) {
      const expanded = clamp01(add(mid, scale(sub(reflected, mid), 2)));
      const expandedScore = score(expanded);
      if (expandedScore > reflectedScore) {
        simplex[n] = expanded;
        scores[n] = expandedScore;
      } else {
        simplex[n] = reflected;
        scores[n] = reflectedScore;
      }
    } else if (reflectedScore > scores[n - 1]!) {
      simplex[n] = reflected;
      scores[n] = reflectedScore;
    } else {
      const contracted = clamp01(add(mid, scale(sub(worst, mid), 0.5)));
      const contractedScore = score(contracted);
      if (contractedScore > scores[n]!) {
        simplex[n] = contracted;
        scores[n] = contractedScore;
      } else {
        const best = simplex[0]!;
        for (let i = 1; i <= n; i++) {
          simplex[i] = clamp01(add(best, scale(sub(simplex[i]!, best), 0.5)));
          scores[i] = score(simplex[i]!);
        }
      }
    }
  }

  return {
    inputs: toInputs(base, box, bestX),
    flightTime: Math.max(bestTime, 0),
    evaluations: done,
  };
}
