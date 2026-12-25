/**
 * 6-DOF rigid-body flight of a catapult glider.
 *
 * State
 *   position and velocity in NED (x north, y east, z down)
 *   quaternion body → NED
 *   body rates p, q, r (roll right, pitch nose-up, yaw nose-right)
 *
 * Forces
 *   gravity, rubber at the nose hook while the band is taut,
 *   wing + horizontal tail + fin + fuselage parasite.
 *   Wing and tail angles of attack use the local velocity
 *   v + ω × r, so pitch-rate damping of the tail appears on its own.
 *   Downwash at the tail is ε = k · Cl_wing.
 *   Dihedral enters as a Cl_β roll moment; a small fixed rudder
 *   (and the fin) make the glide turn so the path is visible in 3D.
 *
 * Integration is fixed-step RK4 at 1 ms. The band is a one-shot:
 * it drops out the first time the hook reaches the unstretched length.
 */

import {
  horizontalSurfaceForce,
  reynolds,
  surfaceCoefficients,
  verticalSurfaceForce,
} from './aero';
import { buildAircraft, type Aircraft, type ControlInputs } from './aircraft';
import { contactHeight, contactPoints } from './contact';
import { diagnose, type Diagnosis, type Sample } from './diagnose';
import {
  add,
  addQuat,
  cross,
  mag,
  quatDerivative,
  quatFromLaunch,
  rotateBodyToNed,
  rotateNedToBody,
  scale,
  type Quat,
  type Vec3,
  v,
} from './math';
import { LAUNCHER_ADDED_MASS, RUBBER_EFFICIENCY, rubberForce } from './rubber';

export interface SimResult {
  samples: Sample[];
  distance: number;
  flightTime: number;
  maxHeight: number;
  launchSpeed: number;
  diagnosis: Diagnosis;
  sane: boolean;
  inputs: ControlInputs;
  aircraft: Aircraft;
  ceilingHits: number;
  wallHits: number;
  stillAirborne: boolean;
}

interface State {
  pos: Vec3;
  vel: Vec3;
  q: Quat;
  om: Vec3;
}

interface Deriv {
  pos: Vec3;
  vel: Vec3;
  q: Quat;
  om: Vec3;
}

interface AeroOut {
  force: Vec3;
  moment: Vec3;
  lift: number;
  drag: number;
  alphaWing: number;
  stall: number;
  speed: number;
}

const DT = 0.001;
/** Safety stop only. Flights run until they land. */
export const MAX_TIME = 120;
const SAMPLE_DT = 0.02;
export const GYM_LENGTH = 42;
export const GYM_HALF_WIDTH = 18;

function zerosAero(): AeroOut {
  return {
    force: v(),
    moment: v(),
    lift: 0,
    drag: 0,
    alphaWing: 0,
    stall: 0,
    speed: 0,
  };
}

function aerodynamics(ac: Aircraft, state: State, out: AeroOut): void {
  const vb = rotateNedToBody(state.q, state.vel);
  const speed = Math.hypot(vb.x, vb.y, vb.z);
  out.speed = speed;
  out.force.x = 0;
  out.force.y = 0;
  out.force.z = 0;
  out.moment.x = 0;
  out.moment.y = 0;
  out.moment.z = 0;
  out.lift = 0;
  out.drag = 0;
  out.alphaWing = 0;
  out.stall = 0;
  if (speed < 0.35) return;

  // Use one wing reference flow at every warp setting. Roll-rate damping
  // is already in Cl_p below. Adding p × y at each half-wing as well
  // would count it twice, and only when the warp control is nonzero.
  const wingV = add(vb, cross(state.om, ac.wingR));
  const wingSpeed = Math.hypot(wingV.x, wingV.y, wingV.z);
  const flow = Math.atan2(wingV.z, wingV.x);
  const alphaW = flow + ac.wing.incidence;
  const reW = reynolds(wingSpeed, ac.wing.chord, ac.nu);
  const qW = 0.5 * ac.rho * wingSpeed * wingSpeed * ac.wing.eta;
  const right = surfaceCoefficients(alphaW + ac.wingWarp / 2, reW, ac.wing);
  const left = ac.wingWarp === 0 ? right : surfaceCoefficients(alphaW - ac.wingWarp / 2, reW, ac.wing);
  const clWing = (right.cl + left.cl) / 2;
  const cdWing = (right.cd + left.cd) / 2;
  const stallW = Math.max(right.stall, left.stall);
  const liftW = clWing * qW * ac.wing.area;
  const dragW = cdWing * qW * ac.wing.area;
  const fW = horizontalSurfaceForce(qW, ac.wing.area, flow, clWing, cdWing);
  const mW = cross(ac.wingR, fW);
  if (ac.wingWarp !== 0) {
    // Difference of the half-wing forces acting at ±b/4.
    const diff = horizontalSurfaceForce(qW, ac.wing.area / 2, flow, right.cl - left.cl, right.cd - left.cd);
    mW.x += diff.z * ac.span / 4;
    mW.z -= diff.x * ac.span / 4;
  }
  const qHat = (state.om.y * ac.wing.chord) / (2 * Math.max(wingSpeed, 0.5));
  mW.y += qW * ac.wing.area * ac.wing.chord * (ac.wing.cmAc + ac.wing.cmQ * qHat);

  const tailV = add(vb, cross(state.om, ac.tailR));
  const tailSpeed = Math.hypot(tailV.x, tailV.y, tailV.z);
  // Resolve the flow in the tilted tail frame, then rotate its force back.
  // Right side down gives a local down axis (0, -sin φ, cos φ).
  const tiltSin = Math.sin(ac.stabTilt);
  const tiltCos = Math.cos(ac.stabTilt);
  const alphaFlowT = Math.atan2(tailV.z * tiltCos - tailV.y * tiltSin, tailV.x);
  // A tail above or below the wing plane sits partly out of the rolled-up wake.
  const epsilon = ac.downwashK * clWing * ac.wake;
  const alphaT = alphaFlowT + ac.htail.incidence - epsilon;
  const reT = reynolds(tailSpeed, ac.htail.chord, ac.nu);
  const cT = surfaceCoefficients(alphaT, reT, ac.htail);
  const etaTail = ac.htail.eta + (1 - ac.htail.eta) * (1 - ac.wake) * 0.65;
  const qT = 0.5 * ac.rho * tailSpeed * tailSpeed * etaTail;
  const fT = horizontalSurfaceForce(qT, ac.htail.area, alphaFlowT, cT.cl, cT.cd);
  fT.y = -fT.z * tiltSin;
  fT.z *= tiltCos;
  const mT = cross(ac.tailR, fT);

  const finV = add(vb, cross(state.om, ac.vtailR));
  const finSpeed = Math.hypot(finV.x, finV.y, finV.z);
  const betaFlow = Math.atan2(finV.y, finV.x);
  const betaAero = betaFlow + ac.vtail.incidence;
  const reF = reynolds(finSpeed, ac.vtail.chord, ac.nu);
  const cF = surfaceCoefficients(betaAero, reF, ac.vtail);
  const qF = 0.5 * ac.rho * finSpeed * finSpeed * ac.vtail.eta;
  const fF = verticalSurfaceForce(qF, ac.vtail.area, betaFlow, cF.cl, cF.cd);
  const mF = cross(ac.vtailR, fF);

  const qFuse = 0.5 * ac.rho * speed * speed;
  const fuse = qFuse * ac.fuseArea;
  const fX = fW.x + fT.x + fF.x - fuse * (vb.x / speed);
  const fY = fW.y + fT.y + fF.y - fuse * (vb.y / speed);
  const fZ = fW.z + fT.z + fF.z - fuse * (vb.z / speed);

  const beta = Math.atan2(vb.y, Math.hypot(vb.x, vb.z));
  const pHat = (state.om.x * ac.span) / (2 * Math.max(speed, 0.5));
  const qWingRef = 0.5 * ac.rho * speed * speed;
  const roll = qWingRef * ac.wing.area * ac.span * (ac.clBeta * beta + ac.clP * pHat);

  out.force.x = fX;
  out.force.y = fY;
  out.force.z = fZ;
  out.moment.x = mW.x + mT.x + mF.x + roll;
  out.moment.y = mW.y + mT.y + mF.y;
  out.moment.z = mW.z + mT.z + mF.z;
  out.lift = liftW + cT.cl * qT * ac.htail.area;
  out.drag =
    dragW +
    cT.cd * qT * ac.htail.area +
    cF.cd * qF * ac.vtail.area +
    fuse;
  out.alphaWing = alphaW;
  out.stall = stallW;
}

function hookPoint(ac: Aircraft, state: State): Vec3 {
  return add(state.pos, rotateBodyToNed(state.q, { x: ac.hook.x, y: 0, z: ac.hook.z }));
}

function rubberAccel(
  ac: Aircraft,
  state: State,
  engaged: boolean,
  forceOut: Vec3,
  momentOut: Vec3,
): { engaged: boolean; length: number } {
  forceOut.x = 0;
  forceOut.y = 0;
  forceOut.z = 0;
  momentOut.x = 0;
  momentOut.y = 0;
  momentOut.z = 0;
  if (!engaged) return { engaged: false, length: 0 };
  const anchor = { x: 0, y: 0, z: -ac.handHeight };
  const hook = hookPoint(ac, state);
  const delta = { x: anchor.x - hook.x, y: anchor.y - hook.y, z: anchor.z - hook.z };
  const length = mag(delta);
  if (!(length > ac.rubber.naturalLength)) return { engaged: false, length };
  const fMag = rubberForce(length, ac.rubber) * RUBBER_EFFICIENCY;
  const fNed = scale(delta, fMag / length);
  const fBody = rotateNedToBody(state.q, fNed);
  const moment = cross({ x: ac.hook.x, y: 0, z: ac.hook.z }, fBody);
  forceOut.x = fNed.x;
  forceOut.y = fNed.y;
  forceOut.z = fNed.z;
  momentOut.x = moment.x;
  momentOut.y = moment.y;
  momentOut.z = moment.z;
  return { engaged: true, length };
}

function angularAccel(ac: Aircraft, om: Vec3, moment: Vec3): Vec3 {
  const { xx, yy, zz } = ac.inertia;
  const lx = xx * om.x;
  const ly = yy * om.y;
  const lz = zz * om.z;
  const cx = om.y * lz - om.z * ly;
  const cy = om.z * lx - om.x * lz;
  const cz = om.x * ly - om.y * lx;
  return {
    x: (moment.x - cx) / xx,
    y: (moment.y - cy) / yy,
    z: (moment.z - cz) / zz,
  };
}

function evaluate(ac: Aircraft, state: State, rubberOn: boolean, aero: AeroOut, rubberF: Vec3, rubberM: Vec3): Deriv {
  aerodynamics(ac, state, aero);
  // Rubber slack is decided outside RK4 so a substep cannot reattach the band.
  // Inside the step we still apply the current force law (zero when short).
  if (rubberOn) rubberAccel(ac, state, true, rubberF, rubberM);
  else {
    rubberF.x = 0;
    rubberF.y = 0;
    rubberF.z = 0;
    rubberM.x = 0;
    rubberM.y = 0;
    rubberM.z = 0;
  }
  const fBodyNed = rotateBodyToNed(state.q, aero.force);
  const launchMass = ac.mass + (rubberOn ? LAUNCHER_ADDED_MASS : 0);
  const ax = fBodyNed.x / ac.mass + rubberF.x / launchMass;
  const ay = fBodyNed.y / ac.mass + rubberF.y / launchMass;
  const az = fBodyNed.z / ac.mass + rubberF.z / launchMass + ac.gravity;
  const moment = {
    x: aero.moment.x + rubberM.x,
    y: aero.moment.y + rubberM.y,
    z: aero.moment.z + rubberM.z,
  };
  return {
    pos: { x: state.vel.x, y: state.vel.y, z: state.vel.z },
    vel: { x: ax, y: ay, z: az },
    q: quatDerivative(state.q, state.om),
    om: angularAccel(ac, state.om, moment),
  };
}

function stateAdd(s: State, d: Deriv, h: number): State {
  return {
    pos: { x: s.pos.x + d.pos.x * h, y: s.pos.y + d.pos.y * h, z: s.pos.z + d.pos.z * h },
    vel: { x: s.vel.x + d.vel.x * h, y: s.vel.y + d.vel.y * h, z: s.vel.z + d.vel.z * h },
    q: addQuat(s.q, d.q, h),
    om: { x: s.om.x + d.om.x * h, y: s.om.y + d.om.y * h, z: s.om.z + d.om.z * h },
  };
}

function combine(s: State, k1: Deriv, k2: Deriv, k3: Deriv, k4: Deriv, dt: number): State {
  const h = dt / 6;
  return {
    pos: {
      x: s.pos.x + (k1.pos.x + 2 * k2.pos.x + 2 * k3.pos.x + k4.pos.x) * h,
      y: s.pos.y + (k1.pos.y + 2 * k2.pos.y + 2 * k3.pos.y + k4.pos.y) * h,
      z: s.pos.z + (k1.pos.z + 2 * k2.pos.z + 2 * k3.pos.z + k4.pos.z) * h,
    },
    vel: {
      x: s.vel.x + (k1.vel.x + 2 * k2.vel.x + 2 * k3.vel.x + k4.vel.x) * h,
      y: s.vel.y + (k1.vel.y + 2 * k2.vel.y + 2 * k3.vel.y + k4.vel.y) * h,
      z: s.vel.z + (k1.vel.z + 2 * k2.vel.z + 2 * k3.vel.z + k4.vel.z) * h,
    },
    q: addQuat(
      s.q,
      [
        k1.q[0] + 2 * k2.q[0] + 2 * k3.q[0] + k4.q[0],
        k1.q[1] + 2 * k2.q[1] + 2 * k3.q[1] + k4.q[1],
        k1.q[2] + 2 * k2.q[2] + 2 * k3.q[2] + k4.q[2],
        k1.q[3] + 2 * k2.q[3] + 2 * k3.q[3] + k4.q[3],
      ],
      h,
    ),
    om: {
      x: s.om.x + (k1.om.x + 2 * k2.om.x + 2 * k3.om.x + k4.om.x) * h,
      y: s.om.y + (k1.om.y + 2 * k2.om.y + 2 * k3.om.y + k4.om.y) * h,
      z: s.om.z + (k1.om.z + 2 * k2.om.z + 2 * k3.om.z + k4.om.z) * h,
    },
  };
}

function tossState(ac: Aircraft, bankAngle: number): State {
  const q = quatFromLaunch(0, bankAngle);
  const dir = rotateBodyToNed(q, { x: 1, y: 0, z: 0 });
  const speed = 4;
  return {
    pos: { x: 0, y: 0, z: -2 },
    vel: { x: dir.x * speed, y: dir.y * speed, z: dir.z * speed },
    q,
    om: v(),
  };
}

function initialState(ac: Aircraft, launchAngle: number, stretch: number, bankAngle: number): State {
  const q = quatFromLaunch(launchAngle, bankAngle);
  const dir = rotateBodyToNed(q, { x: 1, y: 0, z: 0 });
  const rubberLen = ac.rubber.naturalLength + Math.max(0, stretch);
  const anchor = { x: 0, y: 0, z: -ac.handHeight };
  const hook = {
    x: anchor.x - dir.x * rubberLen,
    y: anchor.y - dir.y * rubberLen,
    z: anchor.z - dir.z * rubberLen,
  };
  const rHook = rotateBodyToNed(q, { x: ac.hook.x, y: 0, z: ac.hook.z });
  let pos = { x: hook.x - rHook.x, y: hook.y - rHook.y, z: hook.z - rHook.z };
  const alt = -pos.z;
  if (alt < 0.3) {
    const lift = 0.3 - alt;
    pos = { x: pos.x, y: pos.y, z: pos.z - lift };
  }
  return { pos, vel: v(), q, om: v() };
}

function makeSample(ac: Aircraft, state: State, t: number, aero: AeroOut, rubber: boolean): Sample {
  const bx = rotateBodyToNed(state.q, { x: 1, y: 0, z: 0 });
  const by = rotateBodyToNed(state.q, { x: 0, y: 1, z: 0 });
  const bz = rotateBodyToNed(state.q, { x: 0, y: 0, z: 1 });
  return {
    t,
    north: state.pos.x,
    east: state.pos.y,
    altitude: -state.pos.z,
    vn: state.vel.x,
    ve: state.vel.y,
    climbRate: -state.vel.z,
    quat: [state.q[0], state.q[1], state.q[2], state.q[3]],
    speed: mag(state.vel),
    alphaWing: aero.alphaWing,
    lift: aero.lift,
    drag: aero.drag,
    stall: aero.stall,
    rubber,
    noseElev: Math.atan2(-bx.z, Math.hypot(bx.x, bx.y)),
    upright: bz.z,
    pitchRate: state.om.y,
    bank: Math.atan2(by.z, Math.hypot(by.x, by.y)),
  };
}

function finiteState(state: State): boolean {
  const nums = [
    state.pos.x,
    state.pos.y,
    state.pos.z,
    state.vel.x,
    state.vel.y,
    state.vel.z,
    state.om.x,
    state.om.y,
    state.om.z,
    ...state.q,
  ];
  return nums.every((n) => Number.isFinite(n)) && mag(state.vel) < 80 && mag(state.om) < 120;
}

export interface SimOptions {
  /** Hand toss: no rubber, about 2 m up, about 4 m/s, wings at the current bank. */
  handToss?: boolean;
}

export function simulate(inputs: ControlInputs, options: SimOptions = {}): SimResult {
  const ac = buildAircraft(inputs);
  const toss = options.handToss === true;
  let state = toss
    ? tossState(ac, inputs.bankAngle ?? 0)
    : initialState(ac, inputs.launchAngle, inputs.stretch, inputs.bankAngle ?? 0);
  let rubberOn = !toss && inputs.stretch > 0.005;
  const samples: Sample[] = [];
  const points = contactPoints(ac);
  const contactRadius = Math.max(...points.map(mag));
  const aero = zerosAero();
  const rubberF = v();
  const rubberM = v();
  const scratchA = zerosAero();
  const scratchRF = v();
  const scratchRM = v();

  let launchSpeed = toss ? mag(state.vel) : 0;
  let sawRelease = !rubberOn;
  let peakState = state;
  let peakTime = 0;
  let peakRubber = rubberOn;
  let peakIndex = 0;
  let sane = true;
  let t = 0;
  let nextSample = 0;
  let ceilingHits = 0;
  let wallHits = 0;
  let ceilingContact = false;
  let wallContact = false;
  const ceiling = inputs.ceilingM && inputs.ceilingM > 0 ? inputs.ceilingM : 0;

  const record = (rubber: boolean) => {
    // Refresh HUD quantities at the sample instant.
    aerodynamics(ac, state, aero);
    const sample = makeSample(ac, state, t, aero, rubber);
    samples.push(sample);
  };

  record(rubberOn);

  while (t < MAX_TIME) {
    const k1 = evaluate(ac, state, rubberOn, scratchA, scratchRF, scratchRM);
    const s2 = stateAdd(state, k1, DT / 2);
    const k2 = evaluate(ac, s2, rubberOn, scratchA, scratchRF, scratchRM);
    const s3 = stateAdd(state, k2, DT / 2);
    const k3 = evaluate(ac, s3, rubberOn, scratchA, scratchRF, scratchRM);
    const s4 = stateAdd(state, k3, DT);
    const k4 = evaluate(ac, s4, rubberOn, scratchA, scratchRF, scratchRM);
    state = combine(state, k1, k2, k3, k4, DT);
    t += DT;

    if (!finiteState(state)) {
      sane = false;
      break;
    }

    let event = false;
    if (rubberOn) {
      const check = rubberAccel(ac, state, true, rubberF, rubberM);
      if (!check.engaged) {
        rubberOn = false;
        event = true;
        if (!sawRelease) {
          launchSpeed = mag(state.vel);
          sawRelease = true;
        }
      }
    }

    let alt = -state.pos.z;
    if (ceiling && alt > ceiling) {
      state.pos.z = -ceiling;
      if (state.vel.z < 0) {
        state.vel.z = Math.abs(state.vel.z) * 0.35;
        state.vel.x *= 0.62;
        state.vel.y *= 0.62;
      }
      if (!ceilingContact) {
        ceilingHits += 1;
        event = true;
      }
      ceilingContact = true;
      alt = ceiling;
    } else if (!ceiling || alt < ceiling - 0.2) {
      ceilingContact = false;
    }
    if (ceiling) {
      let struck = false;
      if (state.pos.y > GYM_HALF_WIDTH) {
        state.pos.y = GYM_HALF_WIDTH;
        if (state.vel.y > 0) state.vel.y = -state.vel.y * 0.25;
        struck = true;
      } else if (state.pos.y < -GYM_HALF_WIDTH) {
        state.pos.y = -GYM_HALF_WIDTH;
        if (state.vel.y < 0) state.vel.y = -state.vel.y * 0.25;
        struck = true;
      }
      if (state.pos.x > GYM_LENGTH) {
        state.pos.x = GYM_LENGTH;
        if (state.vel.x > 0) state.vel.x = -state.vel.x * 0.25;
        struck = true;
      } else if (state.pos.x < -2) {
        state.pos.x = -2;
        if (state.vel.x < 0) state.vel.x = -state.vel.x * 0.25;
        struck = true;
      }
      if (struck) {
        if (!wallContact) {
          wallHits += 1;
          event = true;
          state.vel.x *= 0.7;
          state.vel.y *= 0.7;
        }
        wallContact = true;
      } else if (
        Math.abs(state.pos.y) < GYM_HALF_WIDTH - 0.15 &&
        state.pos.x < GYM_LENGTH - 0.15 &&
        state.pos.x > -1.85
      ) {
        wallContact = false;
      }
    }
    if (alt > -peakState.pos.z) {
      peakState = state;
      peakTime = t;
      peakRubber = rubberOn;
      peakIndex = samples.length;
    }
    if (alt <= contactRadius) {
      const height = contactHeight(points, state.q);
      if (alt <= height) {
        state.pos.z = -height;
        record(rubberOn);
        break;
      }
    }

    const due = t + 1e-9 >= nextSample + SAMPLE_DT;
    if (due) nextSample += SAMPLE_DT;
    if (due || event) record(rubberOn);
  }

  if (samples.length === 0 || samples[samples.length - 1]!.t < t - 0.005) {
    record(rubberOn);
  }

  // The 1 ms peak can lie between 20 ms frames. Keep its exact pose for
  // replay, without introducing a duplicate timestamp at ceiling impacts.
  const maxHeight = -peakState.pos.z;
  if (samples[peakIndex]?.t !== peakTime) {
    aerodynamics(ac, peakState, aero);
    samples.splice(peakIndex, 0, makeSample(ac, peakState, peakTime, aero, peakRubber));
  }
  const end = samples[samples.length - 1]!;
  const diagnosis = diagnose(samples, inputs.launchAngle, inputs.bankAngle ?? 0);
  return {
    samples,
    distance: Math.hypot(end.north, end.east),
    flightTime: end.t,
    maxHeight,
    launchSpeed: sawRelease ? launchSpeed : end.speed,
    diagnosis,
    sane,
    inputs,
    aircraft: ac,
    ceilingHits,
    wallHits,
    stillAirborne: t >= MAX_TIME - 1e-6 && end.altitude > 0.2,
};
}

/**
 * Pitching moment (N·m, nose-up positive) at a prescribed body angle of
 * attack and speed, rates zero, no rubber. Used to test static stability.
 */
export function pitchMomentAtAlpha(ac: Aircraft, alphaBody: number, speed: number): number {
  const u = speed * Math.cos(alphaBody);
  const w = speed * Math.sin(alphaBody);
  const state: State = {
    pos: v(),
    vel: rotateBodyToNed([1, 0, 0, 0], { x: u, y: 0, z: w }),
    q: [1, 0, 0, 0],
    om: v(),
  };
  // Velocity was built in body axes already; with identity quaternion, NED = body.
  state.vel = { x: u, y: 0, z: w };
  const aero = zerosAero();
  aerodynamics(ac, state, aero);
  return aero.moment.y;
}

/** Pose on the stretched band, before release. Used to show the glider while the sliders move. */
export function previewLaunch(inputs: ControlInputs): Sample {
  const ac = buildAircraft(inputs);
  const state = initialState(ac, inputs.launchAngle, inputs.stretch, inputs.bankAngle ?? 0);
  const aero = zerosAero();
  return makeSample(ac, state, 0, aero, true);
}

/** Lift, drag, and nose-up moment at a fixed body angle of attack. Rates and rubber are zero. */
export function longitudinalProbe(
  ac: Aircraft,
  alphaBody: number,
  speed: number,
): { moment: number; lift: number; drag: number; alphaWing: number } {
  const u = speed * Math.cos(alphaBody);
  const w = speed * Math.sin(alphaBody);
  const state: State = {
    pos: v(),
    vel: { x: u, y: 0, z: w },
    q: [1, 0, 0, 0],
    om: v(),
  };
  const aero = zerosAero();
  aerodynamics(ac, state, aero);
  return { moment: aero.moment.y, lift: aero.lift, drag: aero.drag, alphaWing: aero.alphaWing };
}
