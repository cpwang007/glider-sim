/**
 * Rubber-band catapult.
 *
 * Force law is the incompressible neo-Hookean strip used as a simple
 * model of a rubber loop (no viscoelastic hysteresis):
 *
 *   λ = L / L0
 *   F = μ (λ − λ⁻²)     for L > L0, else 0
 *
 * Stored energy from the natural length out to stretch s (L = L0 + s):
 *
 *   E = μ L0 (λ²/2 + 1/λ − 3/2)
 *
 * μ is the ideal neo-Hookean scale. A real launch only delivers part of that:
 * rubber hysteresis returns roughly half the stored energy, and the band plus
 * the hand/stick are accelerated along with the glider. See RUBBER_EFFICIENCY
 * and LAUNCHER_ADDED_MASS. The hook goes slack permanently once L ≤ L0.
 */

export interface RubberSpec {
  /** Unstretched length of the loop, meters. */
  naturalLength: number;
  /** Neo-Hookean scale, newtons. F = μ (λ − λ⁻²). */
  mu: number;
}

/** Fraction of the ideal tension that reaches the glider (hysteresis). */
export const RUBBER_EFFICIENCY = 0.58;
/** Band plus launcher mass that shares the launch acceleration, kg. */
export const LAUNCHER_ADDED_MASS = 0.0018;

export const DEFAULT_RUBBER: RubberSpec = {
  naturalLength: 0.11,
  mu: 5.1,
};

export function rubberForce(length: number, spec: RubberSpec = DEFAULT_RUBBER): number {
  if (!(length > spec.naturalLength)) return 0;
  const lambda = length / spec.naturalLength;
  return spec.mu * (lambda - 1 / (lambda * lambda));
}

export function rubberEnergy(stretch: number, spec: RubberSpec = DEFAULT_RUBBER): number {
  if (!(stretch > 0)) return 0;
  const lambda = (spec.naturalLength + stretch) / spec.naturalLength;
  return spec.mu * spec.naturalLength * (0.5 * lambda * lambda + 1 / lambda - 1.5);
}
