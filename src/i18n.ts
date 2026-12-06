export type Lang = 'zh' | 'en';

const zh = {
  title: '弹射滑翔机实验室',
  subtitle: '重心和机翼角度，怎样改变一次飞行',
  intro:
    '拉动四个旋钮，再按发射。滑翔机会先被皮筋弹出去，爬升，然后机头慢慢改平，进入滑翔。颜色不同的轨迹可以留在天上比较。',
  cg: '重心位置',
  cgHint: '从机翼前缘量起，占弦长的百分比',
  decalage: '机翼相对尾翼的角度',
  decalageHint: '机翼比水平尾翼多翘起的角度（安装角差）',
  launch: '发射仰角',
  launchHint: '松手时机身指向多陡',
  stretch: '皮筋拉伸',
  stretchHint: '比皮筋自然长度多拉出的距离',
  resetOne: '恢复此项',
  resetAll: '全部恢复默认',
  launchBtn: '发射',
  flying: '飞行中…',
  clear: '清除轨迹',
  chase: '跟随',
  side: '侧面',
  speed: '速度',
  aoa: '迎角',
  alt: '高度',
  lift: '升力',
  drag: '阻力',
  weight: '飞机重 {g} gf',
  distance: '距离',
  time: '时间',
  height: '最高',
  launchSpeed: '出手速度',
  legend: '飞行记录',
  empty: '还没有飞行。调一调旋钮，按发射。',
  you: '发射点',
  chordLe: '前缘',
  chordTe: '后缘',
  cgMark: '重心',
  acMark: '气动中心约 25%',
  about: '这是真的物理吗？',
  aboutBody:
    '是一个简化但认真的模型：刚体六自由度、带失速的升力和阻力、诱导阻力、重心和气动中心的力矩、尾翼和洗流，还有一根会拉紧再松掉的皮筋。数字和假设写在项目的 README 里。默认飞机大约 6.5 克、翼展 27 厘米。',
  lang: 'English',
  hintGood:
    '这一下很漂亮。皮筋把它弹上天空，机头慢慢压平，然后它滑翔了一段。重心和机翼角度配合得不错。',
  hintGoodMush:
    '整体是一次成功的飞行：爬升、改平、再滑翔。不过在最高点它飞得太慢，机翼短暂失速了一下，然后又恢复了。发射再平一点，或者把机翼角度减小半度，最高点会更顺。',
  hintLoop:
    '它翻了个跟头。发射太陡、皮筋拉得太长，或者机头太想往上翘（重心太后，或机翼比尾翼翘得太多），速度又快，升力就把飞机拉成了一个圈。',
  hintStall:
    '机翼失速了。机头抬得太高，气流不再贴着翼面走，升力突然变小，飞机就往下掉。试试把重心往前移，或减小机翼和尾翼的角度差。',
  hintPorpoise:
    '它在空中一上一下，像海豚。通常是重心太后，或机翼角度太大，飞机会围着平衡位置来回摆，有时还会反复失速。',
  hintDive:
    '它几乎没拉起来，而是一头扎向地面。重心太靠前，或机翼相对尾翼的角度太小，机头会一直被压下去。把重心往后一点，或加大机翼角度再试。',
  hintShort:
    '它飞起来了，但很快就沉下去。可能刚过最高点就失速，或者滑翔时的迎角不合适。微调重心和机翼角度，让改平之后还能轻轻往前滑。',
  mmFromLe: '距前缘 {mm} mm',
};

const en: typeof zh = {
  title: 'Catapult Glider Lab',
  subtitle: 'How balance and wing angle change a flight',
  intro:
    'Move the four sliders and launch. The rubber band throws the glider, it climbs, the nose eases over, and then it glides. Colored paths stay up so you can compare.',
  cg: 'Center of gravity',
  cgHint: 'Percent of the wing chord, measured from the leading edge',
  decalage: 'Wing-to-tail angle',
  decalageHint: 'How much more the wing is tilted up than the horizontal tail',
  launch: 'Launch angle',
  launchHint: 'How steep the fuselage points when you let go',
  stretch: 'Rubber stretch',
  stretchHint: 'How far the band is pulled past its resting length',
  resetOne: 'Reset this',
  resetAll: 'Reset all',
  launchBtn: 'Launch',
  flying: 'Flying…',
  clear: 'Clear paths',
  chase: 'Chase',
  side: 'Side',
  speed: 'Speed',
  aoa: 'Angle of attack',
  alt: 'Altitude',
  lift: 'Lift',
  drag: 'Drag',
  weight: 'Glider weighs {g} gf',
  distance: 'Distance',
  time: 'Time',
  height: 'Max height',
  launchSpeed: 'Launch speed',
  legend: 'Flights',
  empty: 'No flights yet. Adjust the sliders and launch.',
  you: 'Launch',
  chordLe: 'Leading edge',
  chordTe: 'Trailing edge',
  cgMark: 'CG',
  acMark: 'Aerodynamic center ~25%',
  about: 'Is the physics real?',
  aboutBody:
    'It is a simplified but serious model: 6-degree-of-freedom rigid body, lift and drag with stall, induced drag, moments from the center of gravity and the aerodynamic center, tail and downwash, and a rubber band that pulls and then goes slack. Numbers and assumptions are in the README. The default glider is about 6.5 g with a 27 cm wingspan.',
  lang: '中文',
  hintGood:
    'Nice flight. The band threw it upward, the nose eased over, and it glided. The balance and wing angle are working together.',
  hintGoodMush:
    'This was a real flight: climb, pull-over, then a glide. At the very top it got so slow the wing stalled for a moment, then recovered. A slightly flatter launch, or half a degree less wing angle, makes the top smoother.',
  hintLoop:
    'It looped. A steep launch, a long stretch, or a nose that wants to pitch up (CG too far back, or too much wing angle relative to the tail) lets lift whip the glider into a circle while it is still fast.',
  hintStall:
    'The wing stalled. The nose was so high that the air stopped following the wing, lift collapsed, and the glider dropped. Try moving the center of gravity forward, or reducing the wing-to-tail angle.',
  hintPorpoise:
    'It bobbed up and down like a dolphin. The center of gravity is probably too far back, or the wing angle is too large, so the glider keeps swinging around its balance point and may stall again and again.',
  hintDive:
    'It never really pulled up, and it dove toward the ground. The center of gravity is too far forward, or the wing angle relative to the tail is too small, so the nose keeps getting pushed down. Move the CG back a little, or increase the wing angle.',
  hintShort:
    'It flew, but sank quickly. It may have stalled just after the top, or the glide angle of attack was a poor match. Nudge the CG and wing angle so that after the pull-over it can still glide forward.',
  mmFromLe: '{mm} mm from the leading edge',
};

const DICT = { zh, en };

export type Key = keyof typeof zh;

export function t(lang: Lang, key: Key, vars?: Record<string, string | number>): string {
  let s: string = DICT[lang][key];
  if (vars) {
    for (const [name, value] of Object.entries(vars)) {
      s = s.replaceAll(`{${name}}`, String(value));
    }
  }
  return s;
}
