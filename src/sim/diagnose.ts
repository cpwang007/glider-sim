/**
 * Turn a finished flight into one kid-facing hint.
 * Thresholds are deliberately coarse: they label the story of the flight
 * (loop, stall, porpoise, dive, smooth glide), not a certification category.
 */

import { DEG } from './math';

export type DiagnosisId =
  | 'good'
  | 'loop'
  | 'longLoop'
  | 'stall'
  | 'porpoise'
  | 'dive'
  | 'short'
  | 'turn'
  | 'spiral';

export interface Sample {
  t: number;
  north: number;
  east: number;
  altitude: number;
  vn: number;
  ve: number;
  climbRate: number;
  quat: [number, number, number, number];
  speed: number;
  alphaWing: number;
  lift: number;
  drag: number;
  stall: number;
  rubber: boolean;
  noseElev: number;
  upright: number;
  pitchRate: number;
  /** Positive when the right wing is below the horizontal. */
  bank: number;
}

export const STALL_THRESHOLD = 0.55;

export interface Diagnosis {
  id: DiagnosisId;
  stallTime: number;
  peakCount: number;
  heightGain: number;
  impactAngle: number;
  /** How many times the glider went inverted. A long flight can still succeed. */
  loopCount: number;
}

function smoothstepPeaks(alts: number[]): number {
  if (alts.length < 5) return 0;
  const idxs: number[] = [];
  for (let i = 2; i < alts.length - 2; i++) {
    if (
      alts[i] >= alts[i - 1] &&
      alts[i] >= alts[i - 2] &&
      alts[i] > alts[i + 1] &&
      alts[i] > alts[i + 2]
    ) {
      idxs.push(i);
    }
  }
  let count = 0;
  for (let k = 0; k < idxs.length; k++) {
    const i = idxs[k]!;
    const i0 = k === 0 ? 0 : idxs[k - 1]!;
    const i1 = k === idxs.length - 1 ? alts.length - 1 : idxs[k + 1]!;
    let left = Infinity;
    let right = Infinity;
    for (let j = i0; j <= i; j++) left = Math.min(left, alts[j]!);
    for (let j = i; j <= i1; j++) right = Math.min(right, alts[j]!);
    const prominence = alts[i]! - Math.max(left, right);
    if (prominence >= 0.45 && alts[i]! > 0.4) count++;
  }
  return count;
}

export function diagnose(
  samples: Sample[],
  launchAngle: number,
  launchBank = 0,
): Diagnosis {
  if (samples.length === 0) {
    return { id: 'short', stallTime: 0, peakCount: 0, heightGain: 0, impactAngle: 0, loopCount: 0 };
  }
  const startAlt = samples[0]!.altitude;
  let stallTime = 0;
  let maxAlt = startAlt;
  let maxNose = -Infinity;
  let minUpright = Infinity;
  for (let i = 0; i < samples.length; i++) {
    const s = samples[i]!;
    maxAlt = Math.max(maxAlt, s.altitude);
    maxNose = Math.max(maxNose, s.noseElev);
    minUpright = Math.min(minUpright, s.upright);
    if (i > 0 && s.stall > STALL_THRESHOLD) {
      stallTime += s.t - samples[i - 1]!.t;
    }
  }
  const end = samples[samples.length - 1]!;
  const horiz = Math.hypot(end.vn, end.ve);
  const impactAngle = Math.atan2(end.climbRate, Math.max(horiz, 0.05));
  const heightGain = maxAlt - startAlt;

  // Peak finding on ~0.1 s samples so 1 ms jitter cannot invent porpoises.
  const coarse: number[] = [];
  let nextT = 0;
  for (const s of samples) {
    if (s.t + 1e-9 >= nextT) {
      coarse.push(s.altitude);
      nextT = s.t + 0.1;
    }
  }
  const peakCount = smoothstepPeaks(coarse);

  const distance = Math.hypot(end.north, end.east);
  let loopCount = 0;
  let inverted = false;
  for (const s of samples) {
    const now = s.upright < -0.02 || s.noseElev > 100 * DEG;
    if (now && !inverted) loopCount += 1;
    inverted = now;
  }
  const looped = loopCount > 0;
  const porpoise = peakCount >= 3 && stallTime > 0.2;
  const recovered =
    impactAngle > -22 * DEG &&
    end.t >= 3.8 &&
    distance >= 14 &&
    minUpright > 0.2 &&
    maxNose < 80 * DEG &&
    heightGain >= 2;
  const failedClimb =
    launchAngle > 15 * DEG && heightGain < 1.2 && end.t < 2.4;
  const steepDive = impactAngle < -32 * DEG && end.t < 3.2 && heightGain < 4;
  let maxAbsBank = 0;
  let descentBankTime = 0;
  for (let i = 1; i < samples.length; i++) {
    const s = samples[i]!;
    maxAbsBank = Math.max(maxAbsBank, Math.abs(s.bank));
    if (Math.abs(s.bank) > 25 * DEG && s.climbRate < -0.6) {
      descentBankTime += s.t - samples[i - 1]!.t;
    }
  }
  // A large launch bank tilts lift sideways. If the wings stay steep while
  // the glider is already descending, the turn tightens into a spiral dive.
  const spiral =
    Math.abs(launchBank) >= 35 * DEG &&
    (end.t < 3.5 || impactAngle < -20 * DEG || descentBankTime > 0.8) &&
    maxAbsBank > 35 * DEG;
  const turned = Math.abs(launchBank) >= 8 * DEG && maxAbsBank > 12 * DEG;

  // A long flight is a success even if the zoom looped or mushed once.
  // Only a short flight, or one that arrives in a steep dive, stays a failure.
  const longFlight = end.t >= 8 && impactAngle > -28 * DEG;
  let id: DiagnosisId = 'short';
  if (looped && longFlight) id = 'longLoop';
  else if (looped) id = 'loop';
  else if (spiral && !longFlight) id = 'spiral';
  else if (longFlight) id = turned ? 'turn' : 'good';
  else if (porpoise) id = 'porpoise';
  else if (failedClimb || steepDive) id = 'dive';
  else if (stallTime > 0.9 && !recovered) id = 'stall';
  else if (turned) id = 'turn';
  else if (recovered) id = 'good';
  else if (stallTime > 0.35) id = 'stall';

  return { id, stallTime, peakCount, heightGain, impactAngle, loopCount };
}
