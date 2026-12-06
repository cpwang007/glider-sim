import { describe, expect, it } from 'vitest';
import { DEFAULT_RUBBER, rubberEnergy, rubberForce } from '../src/sim/rubber';

describe('rubber band', () => {
  it('is slack at the natural length and pulls harder as it stretches', () => {
    const { naturalLength } = DEFAULT_RUBBER;
    expect(rubberForce(naturalLength)).toBe(0);
    expect(rubberForce(naturalLength * 0.5)).toBe(0);
    const mild = rubberForce(naturalLength + 0.08);
    const hard = rubberForce(naturalLength + 0.25);
    expect(mild).toBeGreaterThan(0);
    expect(hard).toBeGreaterThan(mild);
  });

  it('stored energy matches a numerical integral of force', () => {
    const stretch = 0.22;
    const steps = 400;
    const dx = stretch / steps;
    let numerical = 0;
    for (let i = 1; i <= steps; i++) {
      const length = DEFAULT_RUBBER.naturalLength + (i - 0.5) * dx;
      numerical += rubberForce(length) * dx;
    }
    expect(rubberEnergy(stretch)).toBeCloseTo(numerical, 2);
    expect(rubberEnergy(0)).toBe(0);
    expect(rubberEnergy(0.25)).toBeGreaterThan(rubberEnergy(0.1));
    expect(rubberEnergy(0.2)).toBeGreaterThan(0.8);
    expect(rubberEnergy(0.2)).toBeLessThan(3);
  });
});
