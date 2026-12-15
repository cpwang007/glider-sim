import { describe, expect, it } from 'vitest';
import { DEFAULT_INPUTS, buildAircraft, wakeFactor } from '../src/sim/aircraft';
import { DEG } from '../src/sim/math';
import { LAUNCH_BOX, describeOptimum, optimizeAircraft, optimizeLaunch, scoreFlight, type SearchPlan } from '../src/sim/optimize';
import { pitchMomentAtAlpha, simulate } from '../src/sim/simulate';

const SMALL_PLAN: SearchPlan = {
  launchSteps: [12, 24, 40].map((d) => d * DEG),
  stretchSteps: [0.14, 0.26],
  bankSteps: [-15, 0, 15].map((d) => d * DEG),
  nmIters: 6,
};

describe('new aircraft controls', () => {
  it('puts a higher tail above the wing and out of more of the wake', () => {
    expect(wakeFactor(0, 0.27)).toBeCloseTo(1, 5);
    expect(wakeFactor(0.06, 0.27)).toBeLessThan(0.6);
    const high = buildAircraft({ ...DEFAULT_INPUTS, tailHeight: 0.04 });
    const low = buildAircraft({ ...DEFAULT_INPUTS, tailHeight: -0.02 });
    expect(high.tailR.z).toBeLessThan(0);
    expect(low.tailR.z).toBeGreaterThan(0);
    expect(high.wake).toBeLessThan(low.wake);
    const momentHigh = pitchMomentAtAlpha(high, 0.06, 8);
    const momentLow = pitchMomentAtAlpha(low, 0.06, 8);
    expect(Math.abs(momentHigh - momentLow)).toBeGreaterThan(1e-5);
  });

  it('yaws right with positive rudder and left with negative rudder', () => {
    const right = simulate({ ...DEFAULT_INPUTS, rudder: 8 * DEG, bankAngle: 0 });
    const left = simulate({ ...DEFAULT_INPUTS, rudder: -8 * DEG, bankAngle: 0 });
    expect(right.samples.at(-1)!.east).toBeGreaterThan(left.samples.at(-1)!.east + 4);
  });

  it('makes dihedral a restoring roll stiffness', () => {
    const flat = buildAircraft({ ...DEFAULT_INPUTS, dihedral: 0 });
    const steep = buildAircraft({ ...DEFAULT_INPUTS, dihedral: 12 * DEG });
    expect(flat.clBeta).toBeCloseTo(0, 6);
    expect(steep.clBeta).toBeLessThan(flat.clBeta);
    const bankedFlat = simulate({ ...DEFAULT_INPUTS, dihedral: 0, bankAngle: 35 * DEG });
    const bankedDihedral = simulate({ ...DEFAULT_INPUTS, dihedral: 12 * DEG, bankAngle: 35 * DEG });
    const meanAbs = (samples: { bank: number; t: number }[]) => {
      const late = samples.filter((s) => s.t > 0.8);
      return late.reduce((sum, s) => sum + Math.abs(s.bank), 0) / late.length;
    };
    expect(meanAbs(bankedDihedral.samples)).toBeLessThan(meanAbs(bankedFlat.samples));
  });
});

describe('launch optimizer', () => {
  it('stays inside the launch limits and beats a poor launch', () => {
    const poor = simulate({ ...DEFAULT_INPUTS, launchAngle: 5 * DEG, stretch: 0.08, bankAngle: 40 * DEG });
    const found = optimizeLaunch(DEFAULT_INPUTS, SMALL_PLAN);
    expect(found.flightTime).toBeGreaterThan(poor.flightTime);
    expect(found.inputs.launchAngle).toBeGreaterThanOrEqual(LAUNCH_BOX.launchAngle[0] - 1e-9);
    expect(found.inputs.launchAngle).toBeLessThanOrEqual(LAUNCH_BOX.launchAngle[1] + 1e-9);
    expect(found.inputs.stretch).toBeGreaterThanOrEqual(LAUNCH_BOX.stretch[0] - 1e-9);
    expect(found.inputs.stretch).toBeLessThanOrEqual(0.26 + 1e-9);
    expect(LAUNCH_BOX.stretch[1]).toBeCloseTo(0.26);
    expect(found.inputs.cgFraction).toBe(DEFAULT_INPUTS.cgFraction);
    expect(found.inputs.decalage).toBe(DEFAULT_INPUTS.decalage);
    expect(found.inputs.dihedral).toBe(DEFAULT_INPUTS.dihedral);
    const again = simulate(found.inputs);
    expect(again.flightTime).toBeCloseTo(found.flightTime, 1);
    const note = describeOptimum(found.inputs, again);
    expect(note.eased).toBe(found.inputs.stretch < 0.26 * 0.9);
    const struck = simulate({ ...DEFAULT_INPUTS, stretch: 0.26, launchAngle: 55 * DEG });
    if (struck.ceilingHits > 0) expect(scoreFlight(struck)).toBeLessThan(struck.flightTime);
  });
});

import { SLIDERS } from '../src/controls';

describe('aircraft optimizer', () => {
  it('holds launch and venue fixed, includes the baseline and returns tested slider values', () => {
    const base = { ...DEFAULT_INPUTS, wingIncidence: DEFAULT_INPUTS.decalage, launchAngle: 16*DEG, stretch: .15, bankAngle: 3*DEG, ceilingM: 7 };
    const specs = SLIDERS.filter(s => s.group === 'aircraft');
    const found = optimizeAircraft(base, undefined, specs, [.15]);
    expect(found.inputs.launchAngle).toBe(base.launchAngle);
    expect(found.inputs.stretch).toBe(base.stretch);
    expect(found.inputs.bankAngle).toBe(base.bankAngle);
    expect(found.inputs.ceilingM).toBe(base.ceilingM);
    expect(found.inputs.dihedral).toBe(base.dihedral);
    for (const spec of specs) {
      expect(spec.fromDefault(found.inputs)).toBeGreaterThanOrEqual(spec.min-1e-8);
      expect(spec.fromDefault(found.inputs)).toBeLessThanOrEqual(spec.max+1e-8);
    }
    expect(found.evaluations).toBeGreaterThan(0);
    const actual = simulate(found.inputs);
    expect(actual.flightTime).toBeCloseTo(found.flightTime, 5);
    expect(scoreFlight(actual)).toBeGreaterThanOrEqual(scoreFlight(simulate(base))-1e-8);
  });
});
