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
 * μ is chosen so a typical classroom stretch stores about 1–2 J and the
 * simulated exit speed of the default glider lands near 15–25 m/s.
 * The band pulls at a nose hook and goes slack permanently once L ≤ L0
 * (it does not reattach).
 */

export interface RubberSpec {
  /** Unstretched length of the loop, meters. */
  naturalLength: number;
  /** Neo-Hookean scale, newtons. F = μ (λ − λ⁻²). */
  mu: number;
}

export const DEFAULT_RUBBER: RubberSpec = {
  naturalLength: 0.11,
  mu: 3.15,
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
