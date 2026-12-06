import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS } from '../src/sim/aircraft';
import type { Sample } from '../src/sim/diagnose';
import { DEG } from '../src/sim/math';
import { simulate } from '../src/sim/simulate';

function energy(mass: number, g: number, s: Sample): number {
  return 0.5 * mass * s.speed * s.speed + mass * g * s.altitude;
}

describe('simulated flights', () => {
  it('gives a sensible trim a real launch speed and a long recovered glide', () => {
    const r = simulate(DEFAULT_INPUTS);
    expect(r.sane).toBe(true);
    expect(r.launchSpeed).toBeGreaterThan(14);
    expect(r.launchSpeed).toBeLessThan(22);
    expect(r.distance).toBeGreaterThan(15);
    expect(r.flightTime).toBeGreaterThan(4);
    expect(r.maxHeight).toBeGreaterThan(4);
    expect(r.diagnosis.id).toBe('good');
    expect(r.diagnosis.impactAngle).toBeGreaterThan((-22 * Math.PI) / 180);
  });

  it('loses mechanical energy after the rubber band goes slack', () => {
    const r = simulate(DEFAULT_INPUTS);
    const release = r.samples.find((s) => !s.rubber);
    expect(release).toBeTruthy();
    const e0 = energy(r.aircraft.mass, r.aircraft.gravity, release!);
    for (const s of r.samples) {
      if (s.t + 1e-9 >= release!.t) {
        expect(energy(r.aircraft.mass, r.aircraft.gravity, s)).toBeLessThan(e0 + 0.08);
      }
    }
  });

  it('stores more speed when the band is stretched farther', () => {
    const mild = simulate({ ...DEFAULT_INPUTS, stretch: 0.12 });
    const hard = simulate({ ...DEFAULT_INPUTS, stretch: 0.32 });
    expect(hard.launchSpeed).toBeGreaterThan(mild.launchSpeed + 4);
    expect(mild.launchSpeed).toBeGreaterThan(8);
    expect(hard.launchSpeed).toBeLessThan(32);
  });

  it('dives with too little decalage and stalls or loops with too much', () => {
    const dive = simulate({ ...DEFAULT_INPUTS, decalage: -1 * DEG });
    const wild = simulate({ ...DEFAULT_INPUTS, decalage: 5 * DEG, launchAngle: 32 * DEG });
    expect(dive.diagnosis.id).toBe('dive');
    expect(dive.flightTime).toBeLessThan(3);
    expect(['stall', 'loop', 'porpoise']).toContain(wild.diagnosis.id);
  });

  it('curves the opposite way when the launch bank changes sign', () => {
    const right = simulate({ ...DEFAULT_INPUTS, bankAngle: 30 * DEG });
    const left = simulate({ ...DEFAULT_INPUTS, bankAngle: -30 * DEG });
    const level = simulate(DEFAULT_INPUTS);
    expect(right.sane && left.sane).toBe(true);
    expect(right.samples[right.samples.length - 1]!.east).toBeGreaterThan(
      left.samples[left.samples.length - 1]!.east + 20,
    );
    expect(right.diagnosis.id).toBe('turn');
    expect(left.diagnosis.id).toBe('turn');
    expect(level.diagnosis.id).toBe('good');
    expect(right.samples[0]!.bank).toBeGreaterThan(25 * DEG);
    expect(right.samples[0]!.bank).toBeLessThan(30 * DEG);
  });

  it('treats a steep launch bank as a spiral dive', () => {
    const steep = simulate({ ...DEFAULT_INPUTS, bankAngle: 45 * DEG });
    expect(steep.diagnosis.id).toBe('spiral');
    expect(steep.flightTime).toBeLessThan(simulate(DEFAULT_INPUTS).flightTime);
  });

  it('penalizes an aft center of gravity and a very steep launch', () => {
    const aft = simulate({ ...DEFAULT_INPUTS, cgFraction: 0.55 });
    const steep = simulate({ ...DEFAULT_INPUTS, launchAngle: 55 * DEG });
    expect(['stall', 'loop', 'porpoise']).toContain(aft.diagnosis.id);
    expect(['stall', 'loop', 'porpoise']).toContain(steep.diagnosis.id);
  });
});
