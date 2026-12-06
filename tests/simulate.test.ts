import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS, circleEstimate } from '../src/sim/aircraft';
import { diagnose, type Sample } from '../src/sim/diagnose';
import { DEG } from '../src/sim/math';
import { MAX_TIME, simulate } from '../src/sim/simulate';

function energy(mass: number, g: number, s: Sample): number {
  return 0.5 * mass * s.speed * s.speed + mass * g * s.altitude;
}

function lateGlide(samples: Sample[]) {
  const end = samples[samples.length - 1]!.t;
  const late = samples.filter((s) => s.t > end * 0.55 && s.altitude > 0.4);
  const v = late.reduce((sum, s) => sum + s.speed, 0) / late.length;
  const sink = late.reduce((sum, s) => sum + -s.climbRate, 0) / late.length;
  return { v, sink, n: late.length };
}

function pose(partial: Partial<Sample>): Sample {
  return {
    t: 0,
    north: 0,
    east: 0,
    altitude: 2,
    vn: 3,
    ve: 0,
    climbRate: -0.4,
    quat: [1, 0, 0, 0],
    speed: 4,
    alphaWing: 0.1,
    lift: 0.06,
    drag: 0.01,
    stall: 0,
    rubber: false,
    noseElev: 0,
    upright: 1,
    pitchRate: 0,
    bank: 0,
    ...partial,
  };
}

describe('simulated flights', () => {
  it('gives a sensible trim a real launch speed and a decent glide', () => {
    const r = simulate(DEFAULT_INPUTS);
    expect(r.sane).toBe(true);
    expect(r.launchSpeed).toBeGreaterThan(9);
    expect(r.launchSpeed).toBeLessThan(16);
    expect(r.flightTime).toBeGreaterThan(8);
    expect(r.flightTime).toBeLessThan(16);
    expect(r.maxHeight).toBeGreaterThan(5);
    expect(r.maxHeight).toBeLessThanOrEqual(9.05);
    expect(['good', 'longLoop', 'turn']).toContain(r.diagnosis.id);
    expect(r.stillAirborne).toBe(false);
    expect(r.ceilingHits).toBe(0);
    const g = lateGlide(r.samples);
    expect(g.n).toBeGreaterThan(5);
    expect(g.v).toBeGreaterThan(3);
    expect(g.v).toBeLessThan(5.5);
    expect(g.sink).toBeGreaterThan(0.2);
    expect(g.sink).toBeLessThan(0.9);
    expect(MAX_TIME).toBe(120);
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
    const mild = simulate({ ...DEFAULT_INPUTS, stretch: 0.1 });
    const hard = simulate({ ...DEFAULT_INPUTS, stretch: 0.26 });
    expect(hard.launchSpeed).toBeGreaterThan(mild.launchSpeed + 4);
    expect(mild.launchSpeed).toBeGreaterThan(6);
    expect(hard.launchSpeed).toBeLessThan(22);
  });

  it('dives with too little decalage and stalls or loops with too much', () => {
    const dive = simulate({ ...DEFAULT_INPUTS, decalage: -1 * DEG });
    const wild = simulate({ ...DEFAULT_INPUTS, decalage: 5 * DEG, launchAngle: 32 * DEG });
    expect(['dive', 'stall', 'short']).toContain(dive.diagnosis.id);
    expect(dive.flightTime).toBeLessThan(6);
    expect(['stall', 'loop', 'porpoise', 'longLoop']).toContain(wild.diagnosis.id);
  });

  it('curves the opposite way when the launch bank changes sign', () => {
    const right = simulate({ ...DEFAULT_INPUTS, bankAngle: 30 * DEG, ceilingM: null, rudder: 0 });
    const left = simulate({ ...DEFAULT_INPUTS, bankAngle: -30 * DEG, ceilingM: null, rudder: 0 });
    const level = simulate(DEFAULT_INPUTS);
    expect(right.sane && left.sane).toBe(true);
    const eastAt = (samples: { t: number; east: number }[], time: number) =>
      samples.find((s) => s.t >= time)!.east;
    expect(eastAt(right.samples, 1.6)).toBeGreaterThan(eastAt(left.samples, 1.6) + 0.6);
    expect(right.diagnosis.id).toBe('turn');
    expect(left.diagnosis.id).toBe('turn');
    expect(['good', 'longLoop']).toContain(level.diagnosis.id);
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
    expect(['stall', 'loop', 'porpoise', 'longLoop', 'dive']).toContain(aft.diagnosis.id);
    expect(['stall', 'loop', 'porpoise', 'longLoop', 'dive']).toContain(steep.diagnosis.id);
  });

  it('bounces off a gym ceiling and does not chatter along a wall', () => {
    const hot = simulate({ ...DEFAULT_INPUTS, stretch: 0.26, launchAngle: 50 * DEG, bankAngle: 0, rudder: 0 });
    expect(hot.ceilingHits).toBeGreaterThan(0);
    expect(hot.ceilingHits).toBeLessThan(6);
    expect(hot.maxHeight).toBeLessThanOrEqual(9.05);
    const outdoor = simulate({ ...DEFAULT_INPUTS, stretch: 0.26, launchAngle: 50 * DEG, bankAngle: 0, rudder: 0, ceilingM: null });
    expect(outdoor.ceilingHits).toBe(0);
    expect(outdoor.wallHits).toBe(0);
    expect(outdoor.maxHeight).toBeGreaterThan(9);
    const walled = simulate({ ...DEFAULT_INPUTS, bankAngle: 40 * DEG });
    expect(walled.wallHits).toBeLessThan(12);
  });

  it('treats a long flight that looped once as a success and a short loop as a failure', () => {
    const long = diagnose(
      [
        pose({ t: 0, altitude: 1.5, upright: 1 }),
        pose({ t: 1.2, altitude: 9, upright: -0.4, noseElev: 2.2 }),
        pose({ t: 6, altitude: 5, north: 12, upright: 1, climbRate: -0.4 }),
        pose({ t: 12, altitude: 0.05, north: 28, upright: 1, climbRate: -0.3, vn: 3.2, speed: 3.4 }),
      ],
      20 * DEG,
      0,
    );
    expect(long.id).toBe('longLoop');
    expect(long.loopCount).toBe(1);
    const short = diagnose(
      [
        pose({ t: 0, altitude: 1.5 }),
        pose({ t: 0.5, altitude: 3, upright: -0.5, noseElev: 2.4 }),
        pose({ t: 1.4, altitude: 0.02, climbRate: -3, vn: 1.5, speed: 3.4, upright: 0.2 }),
      ],
      45 * DEG,
      0,
    );
    expect(short.id).toBe('loop');
  });

  it('tumbles instead of gliding when the static margin is negative', () => {
    const aft = simulate({ ...DEFAULT_INPUTS, cgFraction: 0.62, ceilingM: null });
    expect(aft.aircraft.staticMargin).toBeLessThan(0);
    expect(aft.flightTime).toBeLessThan(6);
    expect(['good', 'longLoop', 'turn']).not.toContain(aft.diagnosis.id);
  });

  it('reads a straight path or a circle from the rudder', () => {
    expect(circleEstimate(0).direction).toBe('straight');
    const right = circleEstimate(0.45 * DEG);
    expect(right.direction).toBe('right');
    expect(right.radiusM ?? 0).toBeGreaterThan(15);
    expect(right.radiusM ?? 0).toBeLessThan(40);
    const left = circleEstimate(-3 * DEG);
    expect(left.direction).toBe('left');
    expect(left.radiusM ?? 99).toBeLessThan(8);
  });
});
