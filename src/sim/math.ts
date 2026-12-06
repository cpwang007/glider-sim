/** Small vector / quaternion helpers. NED vectors: x north, y east, z down. */

export const DEG = Math.PI / 180;
export const G = 9.80665;

export interface Vec3 {
  x: number;
  y: number;
  z: number;
}

/** Hamilton quaternion, body → NED. [w, x, y, z]. */
export type Quat = [number, number, number, number];

export function v(x = 0, y = 0, z = 0): Vec3 {
  return { x, y, z };
}

export function add(a: Vec3, b: Vec3): Vec3 {
  return { x: a.x + b.x, y: a.y + b.y, z: a.z + b.z };
}

export function scale(a: Vec3, s: number): Vec3 {
  return { x: a.x * s, y: a.y * s, z: a.z * s };
}

export function dot(a: Vec3, b: Vec3): number {
  return a.x * b.x + a.y * b.y + a.z * b.z;
}

export function cross(a: Vec3, b: Vec3): Vec3 {
  return {
    x: a.y * b.z - a.z * b.y,
    y: a.z * b.x - a.x * b.z,
    z: a.x * b.y - a.y * b.x,
  };
}

export function mag(a: Vec3): number {
  return Math.hypot(a.x, a.y, a.z);
}

export function clamp(x: number, lo: number, hi: number): number {
  return Math.min(hi, Math.max(lo, x));
}

export function quatMul(a: Quat, b: Quat): Quat {
  const [aw, ax, ay, az] = a;
  const [bw, bx, by, bz] = b;
  return [
    aw * bw - ax * bx - ay * by - az * bz,
    aw * bx + ax * bw + ay * bz - az * by,
    aw * by - ax * bz + ay * bw + az * bx,
    aw * bz + ax * by - ay * bx + az * bw,
  ];
}

export function quatConj(q: Quat): Quat {
  return [q[0], -q[1], -q[2], -q[3]];
}

export function quatNorm(q: Quat): Quat {
  const n = Math.hypot(q[0], q[1], q[2], q[3]) || 1;
  return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
}

/** Active rotation of a body-frame vector into NED. */
export function rotateBodyToNed(q: Quat, body: Vec3): Vec3 {
  const p = quatMul(quatMul(q, [0, body.x, body.y, body.z]), quatConj(q));
  return { x: p[1], y: p[2], z: p[3] };
}

export function rotateNedToBody(q: Quat, ned: Vec3): Vec3 {
  const qc = quatConj(q);
  const p = quatMul(quatMul(qc, [0, ned.x, ned.y, ned.z]), q);
  return { x: p[1], y: p[2], z: p[3] };
}

/** dq/dt = 0.5 * q ⊗ (0, p, q, r). */
export function quatDerivative(q: Quat, omega: Vec3): Quat {
  const half = quatMul(q, [0, omega.x, omega.y, omega.z]);
  return [0.5 * half[0], 0.5 * half[1], 0.5 * half[2], 0.5 * half[3]];
}

/**
 * Rotation matrix columns are the body axes expressed in NED
 * (v_ned = R * v_body).
 */
export function quatFromBasis(bx: Vec3, by: Vec3, bz: Vec3): Quat {
  const m00 = bx.x;
  const m01 = by.x;
  const m02 = bz.x;
  const m10 = bx.y;
  const m11 = by.y;
  const m12 = bz.y;
  const m20 = bx.z;
  const m21 = by.z;
  const m22 = bz.z;
  const tr = m00 + m11 + m22;
  let w: number;
  let x: number;
  let y: number;
  let z: number;
  if (tr > 0) {
    const s = Math.sqrt(tr + 1) * 2;
    w = 0.25 * s;
    x = (m21 - m12) / s;
    y = (m02 - m20) / s;
    z = (m10 - m01) / s;
  } else if (m00 > m11 && m00 > m22) {
    const s = Math.sqrt(1 + m00 - m11 - m22) * 2;
    w = (m21 - m12) / s;
    x = 0.25 * s;
    y = (m01 + m10) / s;
    z = (m02 + m20) / s;
  } else if (m11 > m22) {
    const s = Math.sqrt(1 + m11 - m00 - m22) * 2;
    w = (m02 - m20) / s;
    x = (m01 + m10) / s;
    y = 0.25 * s;
    z = (m12 + m21) / s;
  } else {
    const s = Math.sqrt(1 + m22 - m00 - m11) * 2;
    w = (m10 - m01) / s;
    x = (m02 + m20) / s;
    y = (m12 + m21) / s;
    z = 0.25 * s;
  }
  return quatNorm([w, x, y, z]);
}

/**
 * Fuselage aimed along a launch elevation, heading north, then rolled about the nose.
 * Positive bank lowers the right wing (the angle between the wings and the horizontal).
 */
export function quatFromLaunch(elevRad: number, bankRad = 0): Quat {
  const c = Math.cos(elevRad);
  const s = Math.sin(elevRad);
  const bx = { x: c, y: 0, z: -s };
  const by0 = { x: 0, y: 1, z: 0 };
  const bz0 = cross(bx, by0);
  const cb = Math.cos(bankRad);
  const sb = Math.sin(bankRad);
  const by = {
    x: by0.x * cb + bz0.x * sb,
    y: by0.y * cb + bz0.y * sb,
    z: by0.z * cb + bz0.z * sb,
  };
  const bz = {
    x: bz0.x * cb - by0.x * sb,
    y: bz0.y * cb - by0.y * sb,
    z: bz0.z * cb - by0.z * sb,
  };
  return quatFromBasis(bx, by, bz);
}

export function addQuat(q: Quat, dq: Quat, scaleBy: number): Quat {
  return quatNorm([
    q[0] + dq[0] * scaleBy,
    q[1] + dq[1] * scaleBy,
    q[2] + dq[2] * scaleBy,
    q[3] + dq[3] * scaleBy,
  ]);
}
