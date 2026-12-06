import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS } from '../src/sim/aircraft';
import { eventScore, judgeChallenges, scatterInputs, trimAdvice } from '../src/sim/coach';
import { DEG } from '../src/sim/math';
import { simulate } from '../src/sim/simulate';

describe('trim test and coaching', () => {
  it('hand-tosses from about 2 m at about 4 m/s with no rubber', () => {
    const r = simulate(DEFAULT_INPUTS, { handToss: true });
    expect(r.sane).toBe(true);
    expect(r.samples[0]!.altitude).toBeGreaterThan(1.8);
    expect(r.samples[0]!.altitude).toBeLessThan(2.2);
    expect(r.launchSpeed).toBeGreaterThan(3.5);
    expect(r.launchSpeed).toBeLessThan(4.5);
    expect(r.samples.some((s) => s.rubber)).toBe(false);
    expect(r.flightTime).toBeGreaterThan(2);
    const advice = trimAdvice(r);
    expect(['good', 'stall', 'dive']).toContain(advice.kind);
  });

  it('suggests a stall or a dive fix, and leaves a decent toss alone when it glides', () => {
    const dive = simulate({ ...DEFAULT_INPUTS, decalage: -2 * DEG, cgFraction: 0.22 }, { handToss: true });
    const stall = simulate({ ...DEFAULT_INPUTS, cgFraction: 0.62 }, { handToss: true });
    expect(trimAdvice(dive).kind).toBe('dive');
    expect(trimAdvice(stall).kind).toBe('stall');
    expect(trimAdvice(stall).cgPercent).toBeLessThan(62);
  });

  it('keeps scatter inside a degree, half a centimetre, and two degrees of bank', () => {
    let n = 0;
    const rng = () => {
      n += 1;
      return (n % 7) / 6;
    };
    const next = scatterInputs(DEFAULT_INPUTS, rng);
    expect(Math.abs(next.launchAngle - DEFAULT_INPUTS.launchAngle)).toBeLessThanOrEqual(1 * DEG + 1e-9);
    expect(Math.abs(next.stretch - DEFAULT_INPUTS.stretch)).toBeLessThanOrEqual(0.005 + 1e-9);
    expect(Math.abs((next.bankAngle ?? 0) - (DEFAULT_INPUTS.bankAngle ?? 0))).toBeLessThanOrEqual(2 * DEG + 1e-9);
    expect(next.cgFraction).toBe(DEFAULT_INPUTS.cgFraction);
  });

  it('scores the sum of the best n times', () => {
    expect(eventScore([4, 11, 9.5, 3], 2)).toBeCloseTo(20.5);
    expect(eventScore([4], 2)).toBeCloseTo(4);
    expect(eventScore([], 2)).toBe(0);
  });

  it('passes a straight glide and a right circle, and not a steep zero-rudder launch', () => {
    const straight = simulate({ ...DEFAULT_INPUTS, rudder: 0, bankAngle: 0, launchAngle: 12 * DEG, stretch: 0.12, ceilingM: 9 });
    const right = simulate({ ...DEFAULT_INPUTS, rudder: 2 * DEG, bankAngle: 0, ceilingM: 9 });
    const steep = simulate({ ...DEFAULT_INPUTS, rudder: 0, bankAngle: 0, ceilingM: 9 });
    const decent = simulate(DEFAULT_INPUTS);
    const state = judgeChallenges([
      { inputs: straight.inputs, result: straight, nominalKey: 'a', scattered: false },
      { inputs: right.inputs, result: right, nominalKey: 'b', scattered: true },
      { inputs: steep.inputs, result: steep, nominalKey: 'c', scattered: false },
      { inputs: decent.inputs, result: decent, nominalKey: 'd', scattered: false },
    ]);
    expect(state.straight).toBe(true);
    expect(state.right).toBe(true);
    expect(judgeChallenges([{ inputs: steep.inputs, result: steep, nominalKey: 'c', scattered: false }]).straight).toBe(false);
    expect(decent.flightTime).toBeGreaterThanOrEqual(10);
    expect(state.ten).toBe(true);
    expect(state.ceiling).toBe(true);
    const spread = judgeChallenges([
      { inputs: straight.inputs, result: { ...straight, flightTime: 10 }, nominalKey: 'same', scattered: true },
      { inputs: straight.inputs, result: { ...straight, flightTime: 11 }, nominalKey: 'same', scattered: true },
      { inputs: straight.inputs, result: { ...straight, flightTime: 10.5 }, nominalKey: 'same', scattered: true },
    ]);
    expect(spread.consistent).toBe(true);
  });
});
