import type { Aircraft } from './aircraft';
import { dot, rotateNedToBody, v, type Quat, type Vec3 } from './math';

/** Physical dimensions in body axes, independent of the view's magnification.
 * Approximate the lower envelope with fuselage ends and lifting-surface edges. */
export function contactPoints(ac: Aircraft): Vec3[] {
  const points = [
    v(ac.cgFraction * ac.chord + 0.02, 0, 0.005),
    v(ac.tailR.x - 0.4 * ac.htail.chord, 0, 0.005),
    v(ac.tailR.x, 0, ac.tailR.z - ac.vtail.span),
  ];
  for (const side of [-1, 1]) {
    const halfSpan = ac.span / 2;
    const incidence = ac.wing.incidence + side * ac.wingWarp / 2;
    for (const dx of [0.25 * ac.chord, -0.75 * ac.chord]) {
      const x = ac.wingR.x + dx * Math.cos(incidence);
      const z = 0.0035 - dx * Math.sin(incidence);
      points.push(v(x, 0, z), v(x, side * halfSpan * Math.cos(ac.dihedral), z - halfSpan * Math.sin(ac.dihedral)));
    }
    const y = side * ac.htail.span / 2;
    for (const dx of [ac.htail.chord / 2, -ac.htail.chord / 2]) {
      points.push(v(
        ac.tailR.x + dx * Math.cos(ac.htail.incidence),
        y * Math.cos(ac.stabTilt),
        ac.tailR.z + y * Math.sin(ac.stabTilt) - dx * Math.sin(ac.htail.incidence) + 0.003,
      ));
    }
  }
  return points;
}

/** CG height at first floor contact for this attitude. */
export function contactHeight(points: Vec3[], attitude: Quat): number {
  const down = rotateNedToBody(attitude, v(0, 0, 1));
  let height = 0;
  for (const point of points) height = Math.max(height, dot(point, down));
  return height;
}
