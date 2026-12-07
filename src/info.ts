import type { Lang } from './i18n';

export const INFO_IDS = [
  'cg',
  'decalage',
  'tail',
  'rudder',
  'dihedral',
  'stab',
  'warp',
  'wingInc',
  'ballast',
  'tailArm',
  'tailArea',
  'launch',
  'stretch',
  'bank',
  'ceiling',
] as const;

export type InfoId = (typeof INFO_IDS)[number];

export interface InfoCopy {
  what: string;
  more: string;
  tip: string;
}

const en: Record<InfoId, InfoCopy> = {
  cg: {
    what: 'The center of gravity is the balance point, measured from the front of the wing as a percent of the chord.',
    more: 'Moving it back makes the nose easier to lift, so the glider climbs harder and can stall. Moving it forward makes the nose heavier and the glide steeper.',
    tip: 'Coaches start near 30% and move it a few percent at a time. If it stalls at the top, come forward.',
  },
  decalage: {
    what: 'Decalage is the angle between the wing chord and the tail chord. The tail sits flatter than the wing.',
    more: 'More decalage lifts the nose. Too much and it stalls or loops. Too little and it dives.',
    tip: 'Change it by about half a degree. It is the main pitch trim, together with the CG.',
  },
  tail: {
    what: 'Tail height is how far the horizontal tail sits above or below the wing.',
    more: 'A higher tail flies in cleaner air, out of the wing’s downwash, so the pitch trim changes a little.',
    tip: 'Use a small change, a few millimeters. It is a fine trim, not the first knob to grab.',
  },
  rudder: {
    what: 'Rudder is the angle of the vertical fin. Positive points the trailing edge to the right.',
    more: 'More right rudder yaws the nose right and tightens a right circle. Zero is straighter.',
    tip: 'Indoor turns are usually a small rudder plus stabilizer tilt, not a big kick.',
  },
  dihedral: {
    what: 'Dihedral is the upward V of the wings, seen from the front.',
    more: 'More dihedral rolls the glider back toward level after a wing drops. It does little in a perfectly smooth, level glide.',
    tip: 'Raise it if a bank or a gust turns into a spiral. It will not fix a bad CG.',
  },
  stab: {
    what: 'Stabilizer tilt rolls the horizontal tail. Positive lowers the right side.',
    more: 'The tail’s lift leans sideways, so the glider yaws and rolls into a circle. More tilt means a tighter circle.',
    tip: 'This is the usual indoor circle trim. Add a little wing warp if the low wing keeps dropping.',
  },
  warp: {
    what: 'Wing warp is the incidence of the right wing minus the left wing.',
    more: 'Positive wash-in on the right wing gives that wing more lift and more drag, so the glider rolls left and yaws a little the other way.',
    tip: 'Use a fraction of a degree to cancel the roll from stabilizer tilt, so the circle stays steady.',
  },
  wingInc: {
    what: 'Wing incidence is the wing’s angle to the fuselage. Tail incidence is this angle minus the decalage.',
    more: 'Raising it, with decalage held still, tips the fuselage nose-down in the glide. The wing and tail keep the same angle to each other.',
    tip: 'Leave it near the decalage until the glide is already good. Then use it to tidy how the fuselage meets the air.',
  },
  ballast: {
    what: 'Nose ballast is clay or weight at the nose, in grams. The CG slider is the bare airframe.',
    more: 'Adding weight moves the real CG forward, and the glider gets heavier, so it flies a bit faster and is less twitchy.',
    tip: 'Add a tenth of a gram at a time. Check the actual CG and the static margin, not only the slider.',
  },
  tailArm: {
    what: 'Tail arm is the distance from the wing to the tail, as a percent of the 16 cm default.',
    more: 'A longer arm increases tail volume, so the tail has more leverage and the glider is more stable in pitch.',
    tip: 'Lengthen the arm if it weaves in pitch and you do not want to add tail area.',
  },
  tailArea: {
    what: 'Stabilizer area is the horizontal tail’s area, as a percent of the default.',
    more: 'More area raises tail volume and stability. The tail also gets heavier, so the CG shifts a little aft.',
    tip: 'Grow the tail if a longer arm is not enough. Then recheck the CG.',
  },
  launch: {
    what: 'Launch angle is how steep the fuselage points above the ground when you let go.',
    more: 'Steeper sends it higher, until it stalls or loops at the top. Flatter keeps more speed and a lower arc.',
    tip: 'If it loops, flatten it a few degrees before you pull the band harder.',
  },
  stretch: {
    what: 'Stretch is how far the rubber is pulled past its resting length.',
    more: 'More stretch stores more energy, so the glider leaves your hand faster and climbs higher. Too much hits the ceiling or loops.',
    tip: 'In a gym, stop short of the longest pull. The extra height is often wasted on the ceiling.',
  },
  bank: {
    what: 'Bank is the wing angle to the horizon at release. Positive lowers the right wing.',
    more: 'Lift pulls toward the low wing, so the path curves that way. A large bank becomes a spiral dive.',
    tip: 'Keep the launch nearly level. Make the circle with stabilizer tilt and rudder instead.',
  },
  ceiling: {
    what: 'The ceiling is the gym roof. None means outdoors, with no roof and no walls.',
    more: 'A lower ceiling stops the climb sooner. Hitting it bounces the glider and bleeds off speed.',
    tip: 'Set the real gym height, then trim the launch so the top stays a little under it.',
  },
};

const zh: Record<InfoId, InfoCopy> = {
  cg: {
    what: '重心是平衡点，从前缘量起，占翼弦的百分之几。',
    more: '往后移，机头更容易抬起来，爬升更猛，也更容易失速。往前移，机头更重，滑翔更陡。',
    tip: '教练通常从大约 30% 开始，一次只挪几个百分点。如果到顶点就失速，就把重心往前一点。',
  },
  decalage: {
    what: '安装角差是机翼弦线和尾翼弦线之间的夹角。尾翼通常比机翼更平。',
    more: '角度差越大，机头越爱抬。太大就会失速或翻圈，太小就会往下扎。',
    tip: '一次改大约半度。它和重心一起，是最主要的俯仰配平。',
  },
  tail: {
    what: '尾翼高度是水平尾翼比机翼高或低多少。',
    more: '尾翼高一点，就少吃到机翼后面的下洗气流，俯仰配平会变一点点。',
    tip: '只动几毫米。这是细调，不是第一个要拧的旋钮。',
  },
  rudder: {
    what: '方向舵是垂直尾翼的偏角。正值表示后缘偏向右边。',
    more: '向右偏得多，机头就向右偏，右圈更紧。接近 0 则更直。',
    tip: '室内转弯通常是小方向舵加上平尾倾斜，而不是猛打舵。',
  },
  dihedral: {
    what: '上反角是从正面看，两侧机翼向上翘起的 V 形角度。',
    more: '上反越大，一边机翼掉下去之后越容易自己扳平。平飞、没有侧滑时，它几乎不起作用。',
    tip: '如果一倾斜或一阵风就变成螺旋，可以加大上反。它治不好重心不对。',
  },
  stab: {
    what: '平尾倾斜是水平尾翼左右滚转的角度。正值表示右侧降低。',
    more: '尾翼的升力歪向一边，飞机就又偏航又滚转，画出一个圈。倾斜越大，圈越小。',
    tip: '室内绕圈主要靠这个。如果低的那侧机翼一直往下掉，再加一点机翼扭转。',
  },
  warp: {
    what: '机翼扭转是右翼安装角减去左翼安装角。',
    more: '正值让右翼升力更大、阻力也更大，所以飞机向左滚，同时带一点反方向的偏航。',
    tip: '用零点几度来抵消平尾倾斜带来的滚转，圈才会飞得稳。',
  },
  wingInc: {
    what: '机翼安装角是机翼相对机身的角度。尾翼安装角等于它减去安装角差。',
    more: '安装角差不变时，把机翼安装角加大，滑翔时机头会更低。机翼和尾翼之间的夹角不变。',
    tip: '等滑翔已经差不多了再动它，用来整理机身是怎么迎风的。',
  },
  ballast: {
    what: '机头配重是加在机头的重量，单位是克。重心旋钮表示的是空机重心。',
    more: '加重会把实际重心往前推，飞机也更重，飞得稍快一点，没那么神经质。',
    tip: '一次加 0.1 克。看实际重心和静态裕度，不要只看旋钮上的空机数字。',
  },
  tailArm: {
    what: '尾力臂是机翼到尾翼的距离，按默认 16 厘米的百分比。',
    more: '力臂越长，尾容量越大，尾翼的杠杆越有力，俯仰越稳。',
    tip: '如果它上下晃，又不想加大尾翼面积，可以先把力臂加长。',
  },
  tailArea: {
    what: '平尾面积是水平尾翼的面积，按默认值的百分比。',
    more: '面积大，尾容量和稳定度都提高。尾翼也更重，重心会稍稍向后移。',
    tip: '力臂加长还不够稳时，再加大尾翼，然后重新看重心。',
  },
  launch: {
    what: '发射仰角是松手时机身比地面高多少。',
    more: '更陡就爬得更高，直到顶点失速或翻圈。更平则速度留得更多，弧线更低。',
    tip: '如果翻圈了，先把仰角放平几度，再考虑把皮筋拉得更长。',
  },
  stretch: {
    what: '拉伸是皮筋比自然长度多拉出的距离。',
    more: '拉得越长，存的能量越多，出手越快，爬得越高。太长就会撞天花板或翻圈。',
    tip: '在体育馆里不要拉到最长。多出来的高度常常浪费在天花板上。',
  },
  bank: {
    what: '发射倾斜是松手时机翼和水平面的夹角。正值表示右机翼较低。',
    more: '升力会偏向低的那一侧，航线就往那边弯。倾斜太大就会变成螺旋下降。',
    tip: '松手时尽量放平。绕圈用平尾倾斜和方向舵，不要靠发射时歪着翅膀。',
  },
  ceiling: {
    what: '天花板是体育馆的屋顶。选“无”就是室外，没有屋顶，也没有墙。',
    more: '屋顶越低，爬升越早被挡住。撞上去会弹开，并且丢掉速度。',
    tip: '先设成真实的馆高，再把发射调到最高点留在屋顶下面一点。',
  },
};

export function infoCopy(lang: Lang, id: InfoId): InfoCopy {
  return (lang === 'zh' ? zh : en)[id];
}

/** Which 3D part to tint while this popover is open. */
export function infoPart(id: InfoId): 'wing' | 'tail' | 'fin' | 'nose' | 'wingtail' | null {
  if (id === 'rudder') return 'fin';
  if (id === 'tail' || id === 'stab' || id === 'tailArm' || id === 'tailArea') return 'tail';
  if (id === 'decalage') return 'wingtail';
  if (id === 'ballast') return 'nose';
  if (id === 'launch' || id === 'stretch' || id === 'bank' || id === 'ceiling') return null;
  return 'wing';
}

function svg(body: string): string {
  return `<svg viewBox="0 0 240 128" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">${body}</svg>`;
}

function line(x1: number, y1: number, x2: number, y2: number, color = '#1c332c', width = 3): string {
  return `<line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${color}" stroke-width="${width}" stroke-linecap="round"/>`;
}

function label(x: number, y: number, text: string): string {
  return `<text x="${x}" y="${y}" fill="#0f766e" font-size="13" font-family="sans-serif" font-weight="700">${text}</text>`;
}

function ray(cx: number, cy: number, deg: number, length: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [cx + Math.cos(a) * length, cy - Math.sin(a) * length];
}

/** Small trim angles are drawn wider so the two lines separate. The label keeps the real number. */
function drawn(deg: number): number {
  const size = Math.abs(deg);
  if (size === 0) return 0;
  if (size < 12) return Math.sign(deg) * 18;
  return Math.sign(deg) * Math.min(58, size);
}

export function infoDiagram(id: InfoId, value: number, lang: 'en' | 'zh' = 'en'): string {
  if (id === 'cg') {
    const x = 28 + (Math.min(70, Math.max(10, value)) / 100) * 184;
    return svg(
      `${line(28, 78, 212, 78)}${line(x, 58, x, 98, '#0f766e', 4)}${label(28, 28, `${value.toFixed(0)}%`)}<text x="28" y="114" fill="#5c6f66" font-size="11" font-family="sans-serif">${lang === 'zh' ? '前' : 'front'}</text><text x="186" y="114" fill="#5c6f66" font-size="11" font-family="sans-serif">${lang === 'zh' ? '后' : 'back'}</text>`,
    );
  }
  if (id === 'decalage' || id === 'wingInc') {
    const deg = value;
    const [x, y] = ray(36, 96, drawn(deg), 150);
    return svg(
      `${line(36, 96, 200, 96, '#5c6f66', 3)}${line(36, 96, x, y, '#1c332c', 4)}${label(120, 28, `${deg.toFixed(1)}°`)}<text x="150" y="114" fill="#5c6f66" font-size="11" font-family="sans-serif">${id === 'decalage' ? (lang === 'zh' ? '尾翼' : 'tail') : lang === 'zh' ? '棍子' : 'stick'}</text>`,
    );
  }
  if (id === 'tail') {
    const dy = Math.max(-28, Math.min(36, value / 1.4));
    return svg(
      `${line(30, 80, 110, 80)}${line(140, 80 - dy, 210, 80 - dy, '#0f766e', 4)}${line(125, 80, 125, 80 - dy, '#b45309', 2)}${label(30, 28, `${value > 0 ? '+' : ''}${value.toFixed(0)} mm`)}`,
    );
  }
  if (id === 'rudder') {
    const [x, y] = ray(70, 70, -drawn(value), 90);
    return svg(
      `${line(40, 70, 150, 70, '#5c6f66', 2)}${line(70, 70, x, y, '#d4533c', 4)}${label(140, 36, `${value > 0 ? '+' : ''}${value.toFixed(1)}°`)}`,
    );
  }
  if (id === 'dihedral') {
    const shown = drawn(value);
    const rise = Math.sin((shown * Math.PI) / 180) * 90;
    const run = Math.cos((shown * Math.PI) / 180) * 90;
    return svg(
      `${line(120, 96, 120 - run, 96 - rise)}${line(120, 96, 120 + run, 96 - rise)}${line(30, 100, 210, 100, '#5c6f66', 2)}${label(30, 28, `${value.toFixed(1)}°`)}`,
    );
  }
  if (id === 'stab') {
    const tilt = drawn(value);
    const [x1, y1] = ray(120, 70, 180 + tilt, 70);
    const [x2, y2] = ray(120, 70, tilt, 70);
    return svg(
      `${line(30, 78, 210, 78, '#5c6f66', 2)}${line(x1, y1, x2, y2, '#1c332c', 5)}${label(30, 28, `${value > 0 ? '+' : ''}${value.toFixed(1)}°`)}`,
    );
  }
  if (id === 'warp') {
    const twist = drawn(value);
    const [rx, ry] = ray(120, 78, twist, 80);
    const [lx, ly] = ray(120, 78, 180 - twist, 80);
    return svg(
      `${line(120, 78, rx, ry, '#1c332c', 4)}${line(120, 78, lx, ly, '#0f766e', 4)}${label(30, 28, `${value > 0 ? '+' : ''}${value.toFixed(1)}°`)}`,
    );
  }
  if (id === 'ballast') {
    const r = 6 + value * 4;
    return svg(
      `${line(70, 70, 200, 70)}${`<circle cx="58" cy="70" r="${r.toFixed(1)}" fill="#b45309"/>`}${label(90, 36, `${value.toFixed(1)} g`)}`,
    );
  }
  if (id === 'tailArm') {
    const len = 40 + (value / 100) * 110;
    return svg(
      `${line(36, 70, 36 + len, 70, '#0f766e', 4)}${line(36, 58, 36, 82)}${line(36 + len, 58, 36 + len, 82)}${label(36, 36, `${value.toFixed(0)}%`)}`,
    );
  }
  if (id === 'tailArea') {
    const w = 30 + (value / 100) * 50;
    const h = 10 + (value / 100) * 16;
    return svg(
      `<rect x="${(120 - w / 2).toFixed(1)}" y="${(70 - h / 2).toFixed(1)}" width="${w.toFixed(1)}" height="${h.toFixed(1)}" fill="#e3c48a" stroke="#1c332c" stroke-width="2"/>${label(30, 28, `${value.toFixed(0)}%`)}`,
    );
  }
  if (id === 'launch') {
    const [x, y] = ray(40, 100, drawn(value), 140);
    return svg(
      `${line(24, 100, 220, 100, '#5c6f66', 3)}${line(40, 100, x, y, '#1c332c', 4)}${label(120, 28, `${value.toFixed(0)}°`)}`,
    );
  }
  if (id === 'stretch') {
    const len = 50 + value * 5;
    return svg(
      `${line(30, 78, 30 + len, 40, '#b45309', 3)}${`<circle cx="30" cy="78" r="7" fill="#0f766e"/>`}${label(30, 110, `${value.toFixed(1)} cm`)}`,
    );
  }
  if (id === 'bank') {
    const [x1, y1] = ray(120, 72, 180 + value, 80);
    const [x2, y2] = ray(120, 72, value, 80);
    return svg(
      `${line(24, 78, 216, 78, '#5c6f66', 2)}${line(x1, y1, x2, y2, '#1c332c', 5)}${label(30, 28, `${value > 0 ? '+' : ''}${value.toFixed(0)}°`)}`,
    );
  }
  const y = value <= 0 ? 36 : 100 - Math.min(70, value * 4);
  return svg(
    `${line(24, 108, 216, 108, '#5c6f66', 3)}${value > 0 ? line(24, y, 216, y, '#2f6284', 3) : ''}${label(30, 24, value > 0 ? `${value.toFixed(0)} m` : '—')}`,
  );
}

export interface SketchValues {
  cg: number;
  dec: number;
  tail: number;
  rudder: number;
  dihedral: number;
  stab: number;
  warp: number;
  wing: number;
  ballast: number;
  arm: number;
  area: number;
}

function on(part: string, hot: string | null): string {
  return hot === part ? ' data-on="1"' : '';
}

/** Side view plus a small front view. Angles are exaggerated so a few degrees are visible. */
export function planeSketch(v: SketchValues, hot: string | null, lang: 'en' | 'zh' = 'en'): string {
  const wing = drawn(v.wing);
  const tailAngle = drawn(v.wing - v.dec);
  const arm = 78 + (v.arm / 100) * 42;
  const tailDrop = Math.max(-16, Math.min(18, -v.tail / 3));
  const noseR = 3 + Math.min(8, v.ballast * 1.6);
  const area = 8 + (v.area / 100) * 10;
  const di = drawn(v.dihedral);
  const rise = Math.sin((di * Math.PI) / 180) * 28;
  const run = Math.cos((di * Math.PI) / 180) * 28;
  const stab = drawn(v.stab);
  const [sx1, sy1] = ray(250, 62, 180 + stab, 16);
  const [sx2, sy2] = ray(250, 62, stab, 16);
  const rud = drawn(v.rudder);
  const [rx, ry] = ray(250, 28, -rud, 18);
  const wingEnd = ray(70, 58, wing, 36);
  const tailEnd = ray(70 + arm, 58 + tailDrop, tailAngle, area);
  const mark = 70 + (v.cg / 100) * 28;
  const hotWing = hot === 'wing' || hot === 'wingtail' ? ' data-on="1"' : '';
  const hotTail = hot === 'tail' || hot === 'wingtail' ? ' data-on="1"' : '';
  return `<svg viewBox="0 0 300 96" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
    <text x="4" y="12" fill="#5c6f66" font-size="10" font-family="sans-serif">${lang === 'zh' ? '侧面' : 'side'}</text>
    <text x="214" y="12" fill="#5c6f66" font-size="10" font-family="sans-serif">${lang === 'zh' ? '正面' : 'front'}</text>
    ${line(18, 64, 200, 64, '#c4a574', 3)}
    <circle cx="22" cy="64" r="${noseR.toFixed(1)}" fill="#b45309"${on('nose', hot)}/>
    <g${hotWing}>${line(70, 58, wingEnd[0], wingEnd[1], '#1c332c', 4)}</g>
    <g${hotTail}>${line(70 + arm, 58 + tailDrop, tailEnd[0], tailEnd[1], '#0f766e', 4)}</g>
    ${line(mark, 50, mark, 72, '#b45309', 2)}
    ${line(214, 78, 292, 78, '#5c6f66', 1.5)}
    <g${hotWing}>${line(250, 70, 250 - run, 70 - rise)}${line(250, 70, 250 + run, 70 - rise)}</g>
    <g${hotTail}>${line(sx1, sy1 - 16, sx2, sy2 - 16, '#0f766e', 3)}</g>
    <g${on('fin', hot)}>${line(250, 28, rx, ry, '#d4533c', 3)}</g>
  </svg>`;
}
