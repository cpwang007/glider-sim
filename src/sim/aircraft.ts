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
  /** Horizontal stabilizer roll, radians. Positive lowers the right side. */
  stabTilt?: number;
  /** Right-wing incidence minus left-wing incidence, radians. Positive washes in the right wing. */
  wingWarp?: number;
  /** Wing incidence relative to the fuselage, radians. Defaults to the decalage, so the tail stays at 0. */
  wingIncidence?: number;
  /** Nose ballast, kilograms. The CG slider is the airframe CG; ballast shifts it forward. */
  ballast?: number;
  /** Tail moment arm as a fraction of the 16 cm default. */
  tailArmScale?: number;
  /** Horizontal stabilizer area as a fraction of the 35 cm² default. */
  tailAreaScale?: number;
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
  /** Resolved CG after ballast and tail-mass changes, fraction of chord. */
  cgFraction: number;
  /** CG slider value, before ballast and tail-mass shifts. */
  airframeCg: number;
  decalage: number;
  wingIncidence: number;
  stabTilt: number;
  wingWarp: number;
  ballast: number;
  tailArm: number;
  tailArea: number;
  /** Vh = S_t ℓ_t / (S c). */
  tailVolume: number;
  /** Fraction of chord. Uses the resolved CG. */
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
  stabTilt: 0,
  wingWarp: 0,
  ballast: 0,
  tailArmScale: 1,
  tailAreaScale: 1,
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
export const BASE_MASS = 0.0065;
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
  const mass = inputs.mass ?? BASE_MASS;
  const ballast = Math.max(0, inputs.ballast ?? 0);
  const armScale = inputs.tailArmScale ?? 1;
  const areaScale = inputs.tailAreaScale ?? 1;
  const tailArm = TAIL_ARM * armScale;
  const tailArea = TAIL_AREA * areaScale;
  const tailSpan = tailArea / TAIL_CHORD;
  const aspect = (span * span) / area;
  const tailAspect = (tailSpan * tailSpan) / tailArea;
  const vAspect = (VTAIL_SPAN * VTAIL_SPAN) / VTAIL_AREA;
  const clAlphaWing = finiteWingLiftSlope(4.5, aspect, 0.92);
  const clAlphaTail = finiteWingLiftSlope(4.2, tailAspect, 0.85);
  const clAlphaFin = finiteWingLiftSlope(3.6, vAspect, 0.8);
  const dihedral = inputs.dihedral ?? DEFAULT_INPUTS.dihedral!;
  const rudder = inputs.rudder ?? DEFAULT_INPUTS.rudder!;
  const tailHeight = inputs.tailHeight ?? 0;
  const wake = wakeFactor(tailHeight, span);
  const airframeCg = inputs.cgFraction;
  const wingIncidence = inputs.wingIncidence ?? inputs.decalage;
  const tailIncidence = wingIncidence - inputs.decalage;
  const stabTilt = inputs.stabTilt ?? 0;
  const wingWarp = inputs.wingWarp ?? 0;

  // Wing AC is at 25% chord, measured from the airframe CG. Body +x points at the nose.
  const wingX0 = (airframeCg - 0.25) * chord;
  const tailX0 = wingX0 - tailArm;
  const mTail0 = mass * 0.2;
  const dmTail = mTail0 * (areaScale - 1);
  const xNose = airframeCg * chord + 0.012;
  const totalMass = mass + dmTail + ballast;
  const dx = (ballast * xNose + dmTail * tailX0) / totalMass;
  const wingX = wingX0 - dx;
  const tailX = tailX0 - dx;
  const cg = airframeCg - dx / chord;
  const claRatio = clAlphaTail / clAlphaWing;
  const vh = (tailArea * tailArm) / (area * chord);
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
    incidence: wingIncidence,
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
    area: tailArea,
    chord: TAIL_CHORD,
    span: tailSpan,
    aspect: tailAspect,
    incidence: tailIncidence,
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
    mass: totalMass,
    rho: 1.225,
    nu: 1.51e-5,
    gravity: 9.80665,
    wing,
    htail,
    vtail,
    wingR: { x: wingX, y: 0, z: 0 },
    tailR: { x: tailX, y: 0, z: -tailHeight },
    vtailR: { x: tailX, y: 0, z: -tailHeight - 0.012 },
    inertia: inertiaShifted(mass, span, chord, tailArm, dmTail, tailX0, ballast, xNose, dx),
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
    airframeCg,
    decalage: inputs.decalage,
    wingIncidence,
    stabTilt,
    wingWarp,
    ballast,
    tailArm,
    tailArea,
    tailVolume: vh,
    staticMargin,
    neutralPoint,
  };
}

function inertiaShifted(
  mass: number,
  span: number,
  chord: number,
  tailArm: number,
  dmTail: number,
  tailX0: number,
  ballast: number,
  xNose: number,
  dx: number,
) {
  const base = inertiaOf(mass, span, chord, tailArm);
  if (dmTail === 0 && ballast === 0 && dx === 0) return base;
  const yy = base.yy + dmTail * tailX0 * tailX0 + (mass + dmTail) * dx * dx + ballast * (xNose - dx) ** 2;
  const xx = base.xx + dmTail * 0.02 * 0.02;
  const zz = base.zz + dmTail * tailX0 * tailX0 + (mass + dmTail) * dx * dx + ballast * (xNose - dx) ** 2;
  return { xx, yy, zz };
}

export function defaultAircraft(): Aircraft {
  return buildAircraft(DEFAULT_INPUTS);
}
