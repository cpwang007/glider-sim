/**
 * Coaching helpers: trim advice, launch scatter, event score, and challenge checks.
 * They read a finished flight. They do not change the integrator.
 */

import type { ControlInputs } from './aircraft';
import { DEG } from './math';
import type { SimResult } from './simulate';

export type TrimKind = 'stall' | 'dive' | 'spiral' | 'good';

export interface TrimAdvice {
  kind: TrimKind;
  /** Suggested CG, percent of chord. */
  cgPercent: number;
  /** Suggested wing-to-tail angle, degrees. */
  decDeg: number;
  /** Suggested launch bank, degrees. */
  bankDeg: number;
}

function lateSink(result: SimResult): number {
  const samples = result.samples;
  if (samples.length < 4) return 0;
  const end = samples[samples.length - 1]!.t;
  const late = samples.filter((s) => s.t > end * 0.45 && s.altitude > 0.3);
  if (!late.length) return 0;
  return late.reduce((sum, s) => sum + -s.climbRate, 0) / late.length;
}

export function trimAdvice(result: SimResult): TrimAdvice {
  const cg = result.inputs.cgFraction * 100;
  const dec = result.inputs.decalage / DEG;
  const bank = (result.inputs.bankAngle ?? 0) / DEG;
  const id = result.diagnosis.id;
  const tossed = result.launchSpeed < 7 && result.samples[0]!.altitude > 1.5 && !result.samples.some((s) => s.rubber);
  const sink = lateSink(result);

  if (id === 'spiral' || Math.abs(bank) >= 35) {
    const toward = Math.sign(bank) * Math.max(0, Math.abs(bank) - 20);
    return { kind: 'spiral', cgPercent: cg, decDeg: dec, bankDeg: toward };
  }
  if (tossed) {
    if (result.aircraft.staticMargin < 0 || result.diagnosis.stallTime > 0.35) {
      return { kind: 'stall', cgPercent: Math.max(20, cg - 4), decDeg: +(dec - 0.5).toFixed(1), bankDeg: bank };
    }
    if (sink > 0 && sink < 1.15 && result.flightTime > 2 && id !== 'dive') {
      return { kind: 'good', cgPercent: cg, decDeg: dec, bankDeg: bank };
    }
    return { kind: 'dive', cgPercent: Math.min(50, cg + 3), decDeg: +(dec + 0.6).toFixed(1), bankDeg: bank };
  }
  if (id === 'dive' || (id === 'short' && result.diagnosis.stallTime < 0.25 && result.diagnosis.heightGain < 2)) {
    return { kind: 'dive', cgPercent: Math.min(50, cg + 3), decDeg: +(dec + 0.6).toFixed(1), bankDeg: bank };
  }
  if (id === 'stall' || id === 'porpoise' || id === 'loop' || result.aircraft.staticMargin < 0) {
    return { kind: 'stall', cgPercent: Math.max(20, cg - 4), decDeg: +(dec - 0.5).toFixed(1), bankDeg: bank };
  }
  return { kind: 'good', cgPercent: +cg.toFixed(1), decDeg: +dec.toFixed(1), bankDeg: bank };
}

/** Sum of the best n flight times. n is at least 1 when there are flights. */
export function eventScore(times: number[], n: number): number {
  const take = Math.max(0, Math.floor(n));
  return [...times]
    .sort((a, b) => b - a)
    .slice(0, take)
    .reduce((sum, time) => sum + time, 0);
}

export function settingsKey(inputs: ControlInputs): string {
  const r = (value: number, places: number) => Math.round(value * places) / places;
  return [
    r(inputs.cgFraction, 1000),
    r(inputs.decalage, 1000),
    r(inputs.tailHeight ?? 0, 1000),
    r(inputs.rudder ?? 0, 1000),
    r(inputs.dihedral ?? 0, 1000),
    r(inputs.stabTilt ?? 0, 1000),
    r(inputs.wingWarp ?? 0, 1000),
    r(inputs.wingIncidence ?? inputs.decalage, 1000),
    r(inputs.ballast ?? 0, 1e6),
    r(inputs.tailArmScale ?? 1, 1000),
    r(inputs.tailAreaScale ?? 1, 1000),
    r(inputs.launchAngle, 1000),
    r(inputs.stretch, 1000),
    r(inputs.bankAngle ?? 0, 1000),
    inputs.ceilingM ?? 0,
  ].join('|');
}

/** ±1° launch angle, ±0.5 cm stretch, ±2° bank. Stretch stays inside the slider. */
export function scatterInputs(inputs: ControlInputs, rng: () => number = Math.random): ControlInputs {
  const signed = (span: number) => (rng() * 2 - 1) * span;
  const stretch = Math.min(0.26, Math.max(0.08, inputs.stretch + signed(0.005)));
  const launchAngle = Math.min(75 * DEG, Math.max(5 * DEG, inputs.launchAngle + signed(1 * DEG)));
  const bankAngle = Math.min(45 * DEG, Math.max(-45 * DEG, (inputs.bankAngle ?? 0) + signed(2 * DEG)));
  return { ...inputs, stretch, launchAngle, bankAngle };
}

export interface ChallengeFlight {
  inputs: ControlInputs;
  result: SimResult;
  nominalKey: string;
  scattered: boolean;
}

export interface ChallengeState {
  straight: boolean;
  right: boolean;
  ceiling: boolean;
  ten: boolean;
  consistent: boolean;
}

function maxAbsEast(result: SimResult): number {
  return result.samples.reduce((m, s) => Math.max(m, Math.abs(s.east)), 0);
}

export function judgeChallenges(flights: ChallengeFlight[]): ChallengeState {
  let straight = false;
  let right = false;
  let ceiling = false;
  let ten = false;
  for (const flight of flights) {
    const bank = Math.abs(flight.inputs.bankAngle ?? 0);
    const rudder = flight.inputs.rudder ?? 0;
    const id = flight.result.diagnosis.id;
    if (
      bank < 5 * DEG &&
      Math.abs(rudder) < 0.3 * DEG &&
      maxAbsEast(flight.result) < 2.5 &&
      flight.result.flightTime > 5 &&
      id !== 'spiral' &&
      id !== 'loop'
    ) {
      straight = true;
    }
    if (
      (rudder > 1 * DEG || (flight.inputs.bankAngle ?? 0) > 8 * DEG) &&
      maxAbsEast(flight.result) > 2 &&
      flight.result.flightTime > 4 &&
      id !== 'spiral'
    ) {
      right = true;
    }
    const cap = flight.inputs.ceilingM ?? 0;
    if (cap > 0 && flight.result.ceilingHits === 0 && flight.result.maxHeight > 3 && flight.result.flightTime > 5) {
      ceiling = true;
    }
    if (flight.result.flightTime >= 10) ten = true;
  }
  const groups = new Map<string, number[]>();
  for (const flight of flights) {
    if (!flight.scattered) continue;
    const list = groups.get(flight.nominalKey) ?? [];
    list.push(flight.result.flightTime);
    groups.set(flight.nominalKey, list);
  }
  let consistent = false;
  for (const times of groups.values()) {
    if (times.length < 3) continue;
    const span = Math.max(...times) - Math.min(...times);
    if (span <= 2) consistent = true;
  }
  return { straight, right, ceiling, ten, consistent };
}
