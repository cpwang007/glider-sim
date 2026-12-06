/**
 * Low-Reynolds-number lift and drag for a thin balsa/foam surface.
 *
 * Section model
 *   - Linear Cl = Cl0 + Clα(Re) · α up to stall
 *   - Smooth blend into a separated flat-plate curve Cl ≈ k sin(2α)
 *   - Profile drag Cd0(Re) = Cd0_base + C / sqrt(Re), plus a separation bump
 *   - Induced drag Cl² / (π AR e) on each surface
 *
 * Clα is the finite-wing slope. It is reduced further at low Re, where a
 * thin plate does not hold the inviscid slope (Re ~ 2e4 in the glide,
 * ~7e4 on a fast launch).
 */

import { clamp } from './math';

export interface SurfaceAero {
  area: number;
  chord: number;
  span: number;
  aspect: number;
  /** Incidence relative to the body x-axis, radians. Positive LE up. */
  incidence: number;
  cl0: number;
  /** Finite-wing lift slope per radian, before the low-Re factor. */
  clAlpha: number;
  alphaStall: number;
  alphaStallNeg: number;
  cd0Base: number;
  /** Added as cd0Re / sqrt(Re). */
  cd0Re: number;
  oswald: number;
  /** Pitching moment about the aerodynamic center (wing). */
  cmAc: number;
  /** Nondimensional pitch damping Cm_q, wing only. Tail damping comes from local flow. */
  cmQ: number;
  /** Coefficient on sin(2α) in the separated lift curve. */
  clSep: number;
  /** Dynamic-pressure factor (tail sits in a slightly slower wake). */
  eta: number;
}

export interface Coeffs {
  cl: number;
  cd: number;
  /** 0 attached, 1 fully separated. */
  stall: number;
}

export function finiteWingLiftSlope(clAlpha2d: number, aspect: number, e: number): number {
  const denom = 1 + clAlpha2d / (Math.PI * aspect * e);
  return clAlpha2d / denom;
}

/** Thin-airfoil lift slope fades below Re ≈ 60,000. */
export function reLiftFactor(re: number): number {
  return clamp(0.7 + 0.3 * (re / 60000), 0.7, 1.02);
}

export function reynolds(speed: number, chord: number, nu: number): number {
  return (Math.max(speed, 0) * chord) / nu;
}

function smoothstep(t: number): number {
  const x = clamp(t, 0, 1);
  return x * x * (3 - 2 * x);
}

export function surfaceCoefficients(alpha: number, re: number, spec: SurfaceAero): Coeffs {
  const clAlpha = spec.clAlpha * reLiftFactor(re);
  const clLin = spec.cl0 + clAlpha * alpha;
  const clSeparated = spec.clSep * Math.sin(2 * alpha);
  let stallRaw = 0;
  if (alpha >= spec.alphaStall) {
    stallRaw = (alpha - spec.alphaStall) / 0.28;
  } else if (alpha <= -spec.alphaStallNeg) {
    stallRaw = (-spec.alphaStallNeg - alpha) / 0.28;
  }
  const stall = smoothstep(stallRaw);
  const cl = (1 - stall) * clLin + stall * clSeparated;
  const cdProfile = spec.cd0Base + spec.cd0Re / Math.sqrt(Math.max(re, 2500));
  const cdInduced = (cl * cl) / (Math.PI * Math.max(spec.aspect, 0.4) * spec.oswald);
  const cdSep = stall * (0.55 * Math.sin(alpha) ** 2 + 0.08);
  return { cl, cd: cdProfile + cdInduced + cdSep, stall };
}

/**
 * Body-axis force from a horizontal surface (wing or tail).
 * α_flow is the angle of the local velocity in the body x-z plane
 * (atan2(w, u)); Cl/Cd are evaluated at the aerodynamic angle.
 * Positive Fz is downward. Positive lift (Cl>0) pushes the surface "up".
 *
 *   X = q S (Cl sin α − Cd cos α)
 *   Z = q S (−Cl cos α − Cd sin α)
 */
export function horizontalSurfaceForce(
  qDyn: number,
  area: number,
  alphaFlow: number,
  cl: number,
  cd: number,
): { x: number; y: number; z: number } {
  const lift = qDyn * area * cl;
  const drag = qDyn * area * cd;
  const s = Math.sin(alphaFlow);
  const c = Math.cos(alphaFlow);
  return { x: lift * s - drag * c, y: 0, z: -lift * c - drag * s };
}

/**
 * Vertical fin. β is atan2(v, u). Positive Cl (from positive β) pushes
 * the fin to the left (−y), which weathercocks a fin mounted behind the CG.
 */
export function verticalSurfaceForce(
  qDyn: number,
  area: number,
  betaFlow: number,
  cl: number,
  cd: number,
): { x: number; y: number; z: number } {
  const lift = qDyn * area * cl;
  const drag = qDyn * area * cd;
  const s = Math.sin(betaFlow);
  const c = Math.cos(betaFlow);
  return { x: lift * s - drag * c, y: -lift * c - drag * s, z: 0 };
}
