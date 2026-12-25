import { describe, expect, it } from 'vitest';
import { milestones } from '../src/replay';
import { DEFAULT_INPUTS, buildAircraft } from '../src/sim/aircraft';
import { contactHeight, contactPoints } from '../src/sim/contact';
import { STALL_THRESHOLD } from '../src/sim/diagnose';
import { DEG, quatFromLaunch } from '../src/sim/math';
import { simulate } from '../src/sim/simulate';

describe('airframe and replay consistency', () => {
  it('keeps roll damping continuous through zero wing warp', () => {
    const base = { ...DEFAULT_INPUTS, bankAngle: 25 * DEG, rudder: 0, ceilingM: null };
    const neutral = simulate(base);
    for (const wingWarp of [-1e-7, 1e-7]) {
      const near = simulate({ ...base, wingWarp });
      expect(near.flightTime).toBeCloseTo(neutral.flightTime, 2);
      expect(near.samples.at(-1)!.east).toBeCloseTo(neutral.samples.at(-1)!.east, 2);
    }
  });

  it('touches down on the lowest point for level, banked and nose-up attitudes', () => {
    const ac = buildAircraft({ ...DEFAULT_INPUTS, dihedral: 0 });
    const points = contactPoints(ac);
    const height = (pitch: number, roll: number) => contactHeight(points, quatFromLaunch(pitch, roll));
    expect(height(0, 0)).toBeLessThan(0.01);
    expect(height(0, 90 * DEG)).toBeCloseTo(ac.span / 2);
    expect(height(0, -90 * DEG)).toBeCloseTo(ac.span / 2);
    expect(height(90 * DEG, 0)).toBeGreaterThan(ac.tailArm);
    const flight = simulate({ ...DEFAULT_INPUTS, bankAngle: 45 * DEG });
    const last = flight.samples.at(-1)!;
    expect(last.altitude).toBeCloseTo(contactHeight(contactPoints(flight.aircraft), last.quat), 8);
  });

  it('records release, peak and first stall in time order with no duplicate frames', () => {
    const flight = simulate(DEFAULT_INPUTS);
    const { samples } = flight;
    const events = milestones(flight);
    expect(samples.every((s, i) => !i || s.t > samples[i - 1]!.t)).toBe(true);
    expect(events.every((e, i) => !i || e.time >= events[i - 1]!.time)).toBe(true);
    const at = (key: string) => samples.find(s => s.t === events.find(e => e.key === key)?.time)!;
    expect(at('releaseEvent').speed).toBeCloseTo(flight.launchSpeed, 8);
    expect(at('peakEvent').altitude).toBe(flight.maxHeight);
    expect(at('stallEvent')).toBe(samples.find(s => s.stall > STALL_THRESHOLD));
    expect(at('landEvent')).toBe(samples.at(-1));
  });

  it('omits band slack for a hand toss and records the exact gym ceiling on impact', () => {
    const toss = simulate(DEFAULT_INPUTS, { handToss: true });
    expect(milestones(toss).some(e => e.key === 'releaseEvent')).toBe(false);
    const hot = simulate({ ...DEFAULT_INPUTS, stretch: 0.26, launchAngle: 50 * DEG, rudder: 0 });
    expect(hot.samples.some(s => s.altitude === hot.inputs.ceilingM)).toBe(true);
    expect(hot.samples.every((s, i) => !i || s.t > hot.samples[i - 1]!.t)).toBe(true);
  });
});
