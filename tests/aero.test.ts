import { describe, expect, it } from 'vitest';
import { buildAircraft } from '../src/sim/aircraft';
import { surfaceCoefficients } from '../src/sim/aero';
import { pitchMomentAtAlpha } from '../src/sim/simulate';

describe('aerodynamic coefficients', () => {
  const wing = buildAircraft().wing;

  it('lift rises with angle of attack, then stalls', () => {
    const attached = surfaceCoefficients(0.05, 40000, wing);
    const steeper = surfaceCoefficients(0.12, 40000, wing);
    const stalled = surfaceCoefficients(0.55, 40000, wing);
    expect(steeper.cl).toBeGreaterThan(attached.cl);
    expect(attached.stall).toBeLessThan(0.2);
    expect(stalled.stall).toBeGreaterThan(0.5);
    const linearAtHighAlpha = wing.cl0 + wing.clAlpha * 0.55;
    expect(stalled.cl).toBeLessThan(linearAtHighAlpha);
  });

  it('drag rises with lift and with stall', () => {
    const low = surfaceCoefficients(0.02, 30000, wing);
    const high = surfaceCoefficients(0.12, 30000, wing);
    const stalled = surfaceCoefficients(0.5, 30000, wing);
    expect(high.cd).toBeGreaterThan(low.cd);
    expect(stalled.cd).toBeGreaterThan(high.cd);
    const cl = 0.6;
    const induced = (cl * cl) / (Math.PI * wing.aspect * wing.oswald);
    expect(induced).toBeGreaterThan(0.01);
    expect(induced).toBeLessThan(0.08);
  });

  it('is statically stable with the CG ahead of the neutral point and unstable behind it', () => {
    const ahead = buildAircraft({ cgFraction: 0.28, decalage: 0.04, launchAngle: 0.6, stretch: 0.2 });
    const behind = buildAircraft({ cgFraction: 0.72, decalage: 0.04, launchAngle: 0.6, stretch: 0.2 });
    const slope = (ac: ReturnType<typeof buildAircraft>) => {
      const hi = pitchMomentAtAlpha(ac, 0.08, 8);
      const lo = pitchMomentAtAlpha(ac, 0.02, 8);
      return (hi - lo) / 0.06;
    };
    expect(ahead.neutralPoint).toBeGreaterThan(ahead.cgFraction);
    expect(behind.cgFraction).toBeGreaterThan(behind.neutralPoint);
    expect(slope(ahead)).toBeLessThan(0);
    expect(slope(behind)).toBeGreaterThan(0);
  });
});
