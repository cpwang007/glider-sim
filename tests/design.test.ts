import { describe, expect, it } from 'vitest';
import { BASE_MASS, DEFAULT_INPUTS, buildAircraft } from '../src/sim/aircraft';
import { DEG } from '../src/sim/math';
import { simulate } from '../src/sim/simulate';

describe('advanced design controls', () => {
  it('leaves the default airplane unchanged when the new controls are neutral', () => {
    const plain = buildAircraft(DEFAULT_INPUTS);
    const explicit = buildAircraft({
      ...DEFAULT_INPUTS,
      stabTilt: 0,
      wingWarp: 0,
      wingIncidence: DEFAULT_INPUTS.decalage,
      ballast: 0,
      tailArmScale: 1,
      tailAreaScale: 1,
    });
    expect(explicit.mass).toBeCloseTo(plain.mass, 8);
    expect(explicit.mass).toBeCloseTo(BASE_MASS, 8);
    expect(explicit.cgFraction).toBeCloseTo(0.31, 6);
    expect(explicit.wing.incidence).toBeCloseTo(plain.wing.incidence, 8);
    expect(explicit.htail.incidence).toBeCloseTo(0, 8);
    expect(explicit.tailVolume).toBeCloseTo(plain.tailVolume, 8);
    expect(explicit.neutralPoint).toBeCloseTo(plain.neutralPoint, 8);
    expect(explicit.inertia.yy).toBeCloseTo(plain.inertia.yy, 12);
    const a = simulate(DEFAULT_INPUTS);
    const b = simulate({ ...DEFAULT_INPUTS, stabTilt: 0, wingWarp: 0, ballast: 0, tailArmScale: 1, tailAreaScale: 1 });
    expect(b.flightTime).toBeCloseTo(a.flightTime, 2);
    expect(b.maxHeight).toBeCloseTo(a.maxHeight, 2);
    expect(b.launchSpeed).toBeCloseTo(a.launchSpeed, 2);
  });

  it('turns opposite ways when the stabilizer tilt changes sign', () => {
    const base = { ...DEFAULT_INPUTS, rudder: 0, bankAngle: 0, ceilingM: null as number | null };
    const rightDown = simulate({ ...base, stabTilt: 4 * DEG });
    const leftDown = simulate({ ...base, stabTilt: -4 * DEG });
    const east = (r: ReturnType<typeof simulate>) => r.samples[r.samples.length - 1]!.east;
    expect(east(rightDown)).not.toBeCloseTo(east(leftDown), 1);
    expect(east(rightDown)).toBeCloseTo(-east(leftDown), 5);
    // At release the tail has zero incidence and sees wing downwash.
    // Its downforce must point left when the right side is lowered.
    const release = rightDown.samples.find(s => !s.rubber)!;
    expect(release.ve).toBeLessThan(0);
    expect(east(rightDown)).toBeLessThan(east(leftDown));
  });

  it('rolls and yaws from a wing warp, with opposite signs', () => {
    const base = { ...DEFAULT_INPUTS, rudder: 0, bankAngle: 0, ceilingM: null as number | null, stabTilt: 0 };
    const washRight = simulate({ ...base, wingWarp: 1.5 * DEG });
    const washLeft = simulate({ ...base, wingWarp: -1.5 * DEG });
    const early = (r: ReturnType<typeof simulate>) => r.samples.find((s) => s.t >= 0.4)!;
    expect(early(washRight).bank).toBeLessThan(early(washLeft).bank);
    expect(early(washRight).east).not.toBeCloseTo(early(washLeft).east, 2);
  });

  it('changes the fuselage attitude when wing incidence moves and decalage stays fixed', () => {
    const base = { ...DEFAULT_INPUTS, rudder: 0, bankAngle: 0, ceilingM: null as number | null };
    const low = simulate({ ...base, wingIncidence: 0 });
    const high = simulate({ ...base, wingIncidence: 4 * DEG });
    const glide = (r: ReturnType<typeof simulate>) => r.samples.find((s) => s.t >= Math.min(1.2, r.flightTime * 0.5))!;
    expect(glide(high).noseElev).toBeLessThan(glide(low).noseElev);
    expect(high.aircraft.htail.incidence).toBeCloseTo(4 * DEG - DEFAULT_INPUTS.decalage, 6);
    expect(low.aircraft.wing.incidence).toBeCloseTo(0, 6);
  });

  it('moves the CG forward and raises the mass when nose ballast is added', () => {
    const bare = buildAircraft(DEFAULT_INPUTS);
    const loaded = buildAircraft({ ...DEFAULT_INPUTS, ballast: 0.002 });
    expect(loaded.mass).toBeCloseTo(bare.mass + 0.002, 6);
    expect(loaded.cgFraction).toBeLessThan(bare.airframeCg);
    expect(loaded.staticMargin).toBeGreaterThan(bare.staticMargin);
    expect(loaded.airframeCg).toBeCloseTo(0.31, 6);
  });

  it('raises tail volume and the neutral point when the tail is longer or larger', () => {
    const base = buildAircraft(DEFAULT_INPUTS);
    const longer = buildAircraft({ ...DEFAULT_INPUTS, tailArmScale: 1.3 });
    const bigger = buildAircraft({ ...DEFAULT_INPUTS, tailAreaScale: 1.3 });
    expect(longer.tailVolume).toBeCloseTo(base.tailVolume * 1.3, 4);
    expect(bigger.tailVolume).toBeCloseTo(base.tailVolume * 1.3, 4);
    expect(longer.neutralPoint).toBeGreaterThan(base.neutralPoint);
    expect(bigger.neutralPoint).toBeGreaterThan(base.neutralPoint);
    expect(bigger.mass).toBeGreaterThan(base.mass);
    expect(longer.tailArm).toBeCloseTo(base.tailArm * 1.3, 6);
  });
});
