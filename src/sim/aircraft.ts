/**
 * Default classroom catapult glider and the resolved aircraft the integrator uses.
 *
 * Geometry is a rectangular wing plus tail, in the size and mass band of a
 * small balsa or foam catapult glider (27 cm span, 6.5 g). Light enough to
 * glide slowly after a zoom, with a rubber launch around 16 m/s. See the
 * README for the assumptions, including the augmented wing pitch damping.
 *
 * Dihedral, rudder, and tail height are aircraft controls. Launch angle,
 * stretch, and bank are varied by the launch optimizer without touching these.
 */

import {
  finiteWingLiftSlope,
  type SurfaceAero,
} from './aero';
import { DEG } from './math';
import { DEFAULT_RUBBER, type RubberSpec } from './rubber';

export interface ControlInputs {
  /** Center of gravity, fraction of wing chord aft of the leading edge. */
  cgFraction: number;
  /** Wing incidence minus tail incidence, radians. */
  decalage: number;
  /** Launch elevation of the fuselage above the horizon, radians. */
  launchAngle: number;
  /** Rubber stretch beyond the unstretched length, meters. */
  stretch: number;
  /** Roll at release, radians. Positive lowers the right wing. Defaults to 0. */
  bankAngle?: number;
  /** Horizontal tail above the wing, meters. Positive is a higher tail. */
  tailHeight?: number;
  /** Vertical fin deflection, radians. Positive yaws the nose to the right. */
  rudder?: number;
  /** Wing dihedral, radians. Positive tips up. */
  dihedral?: number;
  /** Gym ceiling in meters. Null or 0 means outdoor, no ceiling. */
  ceilingM?: number | null;
  /** Optional overrides for later sliders. */
  mass?: number;
  wingArea?: number;
  wingSpan?: number;
}

export interface Aircraft {
  mass: number;
  rho: number;
  nu: number;
  gravity: number;
  wing: SurfaceAero;
  htail: SurfaceAero;
  vtail: SurfaceAero;
  /** Aerodynamic center / fin locations in body axes, meters from the CG. +x forward, +z down. */
  wingR: { x: number; y: number; z: number };
  tailR: { x: number; y: number; z: number };
  vtailR: { x: number; y: number; z: number };
  inertia: { xx: number; yy: number; zz: number };
  /** ε = downwashK · Cl_wing. */
  downwashK: number;
  dihedral: number;
  rudder: number;
  /** Meters, positive when the horizontal tail is above the wing. */
  tailHeight: number;
  /** 1 in the wing plane, smaller when the tail climbs out of the wake. */
  wake: number;
  /** Roll moment coefficient per radian of sideslip, from dihedral. */
  clBeta: number;
  clP: number;
  hook: { x: number; z: number };
  /** Fuselage equivalent flat-plate area, m². */
  fuseArea: number;
  handHeight: number;
  rubber: RubberSpec;
  chord: number;
  span: number;
  cgFraction: number;
  decalage: number;
  /** Fraction of chord, aerodynamic center ahead of the CG is negative x in the usual h coordinate. */
  staticMargin: number;
  neutralPoint: number;
}

export const DEFAULT_INPUTS: ControlInputs = {
  cgFraction: 0.31,
  decalage: 1.55 * DEG,
  launchAngle: 20 * DEG,
  stretch: 0.17,
  bankAngle: 0,
  tailHeight: 0,
  rudder: 0.5 * DEG,
  dihedral: 7 * DEG,
  ceilingM: 9,
};

/** How much of the wing's downwash still reaches a tail this far above the wing. */
/**
 * Kid-facing turn estimate at a 4 m/s glide.
 * Under about 0.15° of rudder the path is straight. More rudder tightens the circle.
 */
export function circleEstimate(rudderRad: number): {
  direction: 'straight' | 'right' | 'left';
  radiusM: number | null;
} {
  const deg = Math.abs(rudderRad) / DEG;
  if (deg < 0.15) return { direction: 'straight', radiusM: null };
  return {
    direction: rudderRad > 0 ? 'right' : 'left',
    radiusM: Math.min(80, Math.max(4, 11 / deg)),
  };
}

export function wakeFactor(tailHeight: number, span: number): number {
  const sigma = Math.max(0.02, 0.18 * span);
  const x = tailHeight / sigma;
  return Math.exp(-0.5 * x * x);
}

const WING_SPAN = 0.27;
const WING_CHORD = 0.058;
const TAIL_ARM = 0.16;
const TAIL_AREA = 0.0035;
const TAIL_SPAN = 0.11;
const TAIL_CHORD = 0.032;
const VTAIL_AREA = 0.0015;
const VTAIL_SPAN = 0.06;
const VTAIL_CHORD = 0.028;

function inertiaOf(mass: number, span: number, chord: number, tailArm: number) {
  const mWing = mass * 0.55;
  const mTail = mass * 0.2;
  const mFuse = mass * 0.25;
  const yy = mTail * tailArm * tailArm + mFuse * 0.04 * 0.04 + (mWing * chord * chord) / 12;
  const xx = (mWing * span * span) / 12 + mTail * 0.045 * 0.045;
  const zz = xx + yy * 0.92;
  return { xx, yy, zz };
}

export function buildAircraft(inputs: ControlInputs = DEFAULT_INPUTS): Aircraft {
  const span = inputs.wingSpan ?? WING_SPAN;
  const area = inputs.wingArea ?? span * WING_CHORD;
  const chord = area / span;
  const mass = inputs.mass ?? 0.0065;
  const aspect = (span * span) / area;
  const tailAspect = (TAIL_SPAN * TAIL_SPAN) / TAIL_AREA;
  const vAspect = (VTAIL_SPAN * VTAIL_SPAN) / VTAIL_AREA;
  const clAlphaWing = finiteWingLiftSlope(4.5, aspect, 0.92);
  const clAlphaTail = finiteWingLiftSlope(4.2, tailAspect, 0.85);
  const clAlphaFin = finiteWingLiftSlope(3.6, vAspect, 0.8);
  const dihedral = inputs.dihedral ?? DEFAULT_INPUTS.dihedral!;
  const rudder = inputs.rudder ?? DEFAULT_INPUTS.rudder!;
  const tailHeight = inputs.tailHeight ?? 0;
  const wake = wakeFactor(tailHeight, span);
  const cg = inputs.cgFraction;

  // Wing AC is at 25% chord. Body +x points at the nose.
  const wingX = (cg - 0.25) * chord;
  const tailX = wingX - TAIL_ARM;
  const claRatio = clAlphaTail / clAlphaWing;
  const vh = (TAIL_AREA * TAIL_ARM) / (area * chord);
  // Far-wake downwash ε ≈ 1.7 Cl / (π AR); dε/dα ≈ 1.7 Clα / (π AR).
  const downwashK = 1.7 / (Math.PI * aspect);
  const deps = downwashK * clAlphaWing;
  const neutralPoint = 0.25 + vh * claRatio * (1 - deps) * 0.9;
  const staticMargin = neutralPoint - cg;

  const wing: SurfaceAero = {
    area,
    chord,
    span,
    aspect,
    incidence: inputs.decalage,
    cl0: 0.2,
    clAlpha: clAlphaWing,
    alphaStall: 13 * DEG,
    alphaStallNeg: 8 * DEG,
    cd0Base: 0.012,
    cd0Re: 0.9,
    oswald: 0.88,
    cmAc: -0.015,
    // A negative static margin is already unstable. The heavy pitch damping
    // used on a stable trim would otherwise let that airplane stall and keep flying.
    cmQ: staticMargin < 0 ? -1.2 : -10,
    clSep: 1.05,
    eta: 1,
  };

  const htail: SurfaceAero = {
    area: TAIL_AREA,
    chord: TAIL_CHORD,
    span: TAIL_SPAN,
    aspect: tailAspect,
    incidence: 0,
    cl0: 0,
    clAlpha: clAlphaTail,
    alphaStall: 9 * DEG,
    alphaStallNeg: 9 * DEG,
    cd0Base: 0.007,
    cd0Re: 0.55,
    oswald: 0.75,
    cmAc: 0,
    cmQ: 0,
    clSep: 0.8,
    eta: 0.9,
  };

  const vtail: SurfaceAero = {
    area: VTAIL_AREA,
    chord: VTAIL_CHORD,
    span: VTAIL_SPAN,
    aspect: vAspect,
    incidence: rudder,
    cl0: 0,
    clAlpha: clAlphaFin,
    alphaStall: 10 * DEG,
    alphaStallNeg: 10 * DEG,
    cd0Base: 0.008,
    cd0Re: 0.6,
    oswald: 0.7,
    cmAc: 0,
    cmQ: 0,
    clSep: 0.75,
    eta: 0.9,
  };

  return {
    mass,
    rho: 1.225,
    nu: 1.51e-5,
    gravity: 9.80665,
    wing,
    htail,
    vtail,
    wingR: { x: wingX, y: 0, z: 0 },
    tailR: { x: tailX, y: 0, z: -tailHeight },
    vtailR: { x: tailX, y: 0, z: -tailHeight - 0.012 },
    inertia: inertiaOf(mass, span, chord, TAIL_ARM),
    downwashK,
    dihedral,
    rudder,
    tailHeight,
    wake,
    clBeta: -dihedral * clAlphaWing * 0.28,
    clP: -0.45,
    hook: { x: 0.025, z: 0 },
    fuseArea: 0.00006,
    handHeight: 1.55,
    rubber: DEFAULT_RUBBER,
    chord,
    span,
    cgFraction: cg,
    decalage: inputs.decalage,
    staticMargin,
    neutralPoint,
  };
}

export function defaultAircraft(): Aircraft {
  return buildAircraft(DEFAULT_INPUTS);
}
