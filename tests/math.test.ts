import { describe, expect, it } from 'vitest';
import {
  cross,
  quatFromBasis,
  quatFromLaunch,
  rotateBodyToNed,
} from '../src/sim/math';

describe('math', () => {
  it('identity basis rotates body axes onto NED axes', () => {
    const q = quatFromBasis({ x: 1, y: 0, z: 0 }, { x: 0, y: 1, z: 0 }, { x: 0, y: 0, z: 1 });
    const x = rotateBodyToNed(q, { x: 1, y: 0, z: 0 });
    const y = rotateBodyToNed(q, { x: 0, y: 1, z: 0 });
    const z = rotateBodyToNed(q, { x: 0, y: 0, z: 1 });
    expect(x.x).toBeCloseTo(1, 6);
    expect(y.y).toBeCloseTo(1, 6);
    expect(z.z).toBeCloseTo(1, 6);
  });

  it('a nose-up launch points the nose above the horizon', () => {
    const angle = (50 * Math.PI) / 180;
    const q = quatFromLaunch(angle);
    const nose = rotateBodyToNed(q, { x: 1, y: 0, z: 0 });
    const elev = Math.atan2(-nose.z, Math.hypot(nose.x, nose.y));
    expect(elev).toBeCloseTo(angle, 6);
    expect(nose.x).toBeGreaterThan(0);
    const right = rotateBodyToNed(q, { x: 0, y: 1, z: 0 });
    expect(right.y).toBeCloseTo(1, 6);
    const belly = rotateBodyToNed(q, { x: 0, y: 0, z: 1 });
    expect(cross(nose, right).z).toBeCloseTo(belly.z, 5);
  });

  it('rolls about the nose so the right wing drops', () => {
    const elev = (20 * Math.PI) / 180;
    const bank = (35 * Math.PI) / 180;
    const q = quatFromLaunch(elev, bank);
    const nose = rotateBodyToNed(q, { x: 1, y: 0, z: 0 });
    const right = rotateBodyToNed(q, { x: 0, y: 1, z: 0 });
    const belly = rotateBodyToNed(q, { x: 0, y: 0, z: 1 });
    expect(Math.atan2(-nose.z, Math.hypot(nose.x, nose.y))).toBeCloseTo(elev, 5);
    const levelRight = { x: 0, y: 1, z: 0 };
    const levelBelly = cross(nose, levelRight);
    const dot = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }) =>
      a.x * b.x + a.y * b.y + a.z * b.z;
    expect(dot(right, levelRight)).toBeCloseTo(Math.cos(bank), 5);
    expect(dot(right, levelBelly)).toBeCloseTo(Math.sin(bank), 5);
    expect(belly.z).toBeGreaterThan(0);
    expect(right.z).toBeGreaterThan(0);
  });
});
