export type Lang = 'zh' | 'en';

const zh = {
  title: '弹射滑翔机实验室',
  subtitle: '重心和机翼角度，怎样改变一次飞行',
  intro:
    '拉动旋钮再发射。对比表记下滑翔时间。机翼倾斜时，升力会把航线拉弯。',
  cg: '重心位置',
  cgHint: '从机翼前缘量起，占弦长的百分比',
  decalage: '机翼相对尾翼的角度',
  decalageHint: '机翼比水平尾翼多翘起的角度（安装角差）',
  tail: '尾翼高度差',
  tailHint: '水平尾翼比主翼高多少。抬高后少吃到机翼后面的下洗气流，俯仰会变',
  rudder: '方向舵偏角',
  rudderHint: '垂直尾翼偏转。正值让机头向右偏，会和发射倾斜一起转弯',
  dihedral: '上反角',
  dihedralHint: '两侧机翼向上翘的角度。越大，倾斜后越容易自己扳平',
  groupAircraft: '飞机参数',
  groupLaunch: '发射参数',
  launch: '发射仰角',
  launchHint: '松手时机身指向多陡',
  stretch: '皮筋拉伸',
  stretchHint: '比皮筋自然长度多拉出的距离。再长出手会太快，容易撞到天花板',
  ceiling: '天花板',
  ceilingNone: '无（室外）',
  ceilingM: '{m} m 体育馆',
  ceilingHit: '碰到了天花板（{n} 次），弹开并且变慢了。',
  wallHit: '碰到了体育馆的墙（{n} 次）。',
  stillAirborne: '计时停住时它还在飞（>{n} s）。',
  stillAirborneTime: '仍在空中（>{n} s）',
  bank: '发射倾斜角',
  bankHint: '松手时机翼和水平面的夹角。正值表示右机翼较低',
  resetOne: '恢复此项',
  resetAll: '恢复默认旋钮',
  launchBtn: '发射',
  flying: '飞行中…',
  clear: '重置',
  optimize: '自动优化发射',
  optimizing: '正在搜索…',
  optProgress: '已搜索 {pct}% · 当前最长 {time} s（仰角 {angle}° · 拉伸 {stretch} cm · 倾斜 {bank}°）',
  optWhyEase: '没有把皮筋拉到最长。再拉远会撞到天花板，或者在顶点翻圈，滑翔反而更差。',
  optWhyLong: '它用了比较长的一拉，才够到这个高度。',
  optWhyLevel: '机翼几乎是平的。',
  optWhyBank: '带了一点倾斜（{bank}°），航线会弯。',
  optWhyCeil: '这一发还是碰到了天花板 {n} 次。',
  optWhyClear: '全程都在天花板下面。',
  optimizedTag: '优化',
  chase: '跟随',
  side: '侧面',
  fit: '适合画面',
  speed: '速度',
  aoa: '迎角',
  alt: '高度',
  lift: '升力',
  drag: '阻力',
  weight: '飞机重 {g} gf',
  distance: '距离',
  time: '滞空时间',
  height: '最高',
  launchSpeed: '出手速度',
  legend: '飞行记录',
  tableTitle: '对比表',
  tableKey: '上排飞机：重心 · 机翼角 · 尾高 · 舵 · 上反　　下排发射：仰角 · 拉伸 · 倾斜',
  colRun: '#',
  colSettings: '设置',
  colTime: '滞空时间',
  colDist: '距离 m',
  colHeight: '最高 m',
  bestTime: '最长',
  empty: '还没有飞行。发射之后，每一次会出现在这张表里。',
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
  hintLongLoop:
    '飞了很久，但它翻了一个跟头。发射再平一点，或者少拉一点皮筋，最高点会更顺。',
  hintLongLoops:
    '飞了很久，但中途翻了几个跟头。把发射放平一些，圈会少一些。',
  hintStall:
    '机翼失速了。机头抬得太高，气流不再贴着翼面走，升力突然变小，飞机就往下掉。试试把重心往前移，或减小机翼和尾翼的角度差。',
  hintPorpoise:
    '它在空中一上一下，像海豚。通常是重心太后，或机翼角度太大，飞机会围着平衡位置来回摆，有时还会反复失速。',
  hintDive:
    '它几乎没拉起来，而是一头扎向地面。重心太靠前，或机翼相对尾翼的角度太小，机头会一直被压下去。把重心往后一点，或加大机翼角度再试。',
  hintShort:
    '它飞起来了，但很快就沉下去。可能刚过最高点就失速，或者滑翔时的迎角不合适。微调重心和机翼角度，让改平之后还能轻轻往前滑。',
  hintTurn:
    '机翼在松手时是斜的，升力不只向上，还把飞机拉向较低的那一侧，所以航线弯了。{side}。上反角会试着把机翼扳回水平。倾斜不大时，它仍能爬升再滑翔。',
  hintSpiral:
    '倾斜太大了。升力一直偏向一侧，转弯越来越陡，飞机盘旋着掉下来，这是螺旋下降。{side}。把发射倾斜角减小，它才有机会改平。',
  sideRight: '它拐向了右边',
  sideLeft: '它拐向了左边',
  mmFromLe: '距前缘 {mm} mm',
};

const en: typeof zh = {
  title: 'Catapult Glider Lab',
  subtitle: 'How balance and wing angle change a flight',
  intro:
    'Move the sliders and launch. The table keeps each flight, with time in the air first. A tilted wing curves the path.',
  cg: 'Center of gravity',
  cgHint: 'Percent of the wing chord, measured from the leading edge',
  decalage: 'Wing-to-tail angle',
  decalageHint: 'How much more the wing is tilted up than the horizontal tail',
  tail: 'Tail height',
  tailHint: 'How far the horizontal tail sits above the wing. A higher tail meets less downwash, so the pitch changes',
  rudder: 'Rudder angle',
  rudderHint: 'Vertical fin deflection. Positive yaws the nose right, and it combines with launch bank',
  dihedral: 'Dihedral',
  dihedralHint: 'How much the wings tilt up at the tips. More dihedral rolls a banked glider back toward level',
  groupAircraft: 'Aircraft',
  groupLaunch: 'Launch',
  launch: 'Launch angle',
  launchHint: 'How steep the fuselage points when you let go',
  stretch: 'Rubber stretch',
  stretchHint: 'How far the band is pulled past its resting length. Longer pulls leave the hand too fast and hit the ceiling',
  ceiling: 'Ceiling',
  ceilingNone: 'None (outdoors)',
  ceilingM: '{m} m gym',
  ceilingHit: 'It hit the ceiling ({n} time(s)), bounced, and lost speed.',
  wallHit: 'It hit a gym wall ({n} time(s)).',
  stillAirborne: 'It was still airborne when the timer stopped (>{n} s).',
  stillAirborneTime: 'still airborne (>{n} s)',
  bank: 'Launch bank',
  bankHint: 'Angle between the wings and the horizontal at release. Positive lowers the right wing',
  resetOne: 'Reset this',
  resetAll: 'Reset sliders',
  launchBtn: 'Launch',
  flying: 'Flying…',
  clear: 'Reset',
  optimize: 'Optimize launch',
  optimizing: 'Searching…',
  optProgress: 'Searched {pct}% · best {time} s (angle {angle}° · stretch {stretch} cm · bank {bank}°)',
  optWhyEase: 'It did not pull the band all the way. A longer pull climbs into the ceiling or loops at the top, and the glide gets worse.',
  optWhyLong: 'It needed a longer pull to reach this height.',
  optWhyLevel: 'The wings stay nearly level.',
  optWhyBank: 'A small bank ({bank}°) bends the path.',
  optWhyCeil: 'This launch still strikes the ceiling {n} time(s).',
  optWhyClear: 'It stays under the ceiling the whole way.',
  optimizedTag: 'optimized',
  chase: 'Chase',
  side: 'Side',
  fit: 'Fit view',
  speed: 'Speed',
  aoa: 'Angle of attack',
  alt: 'Altitude',
  lift: 'Lift',
  drag: 'Drag',
  weight: 'Glider weighs {g} gf',
  distance: 'Distance',
  time: 'Flight time',
  height: 'Max height',
  launchSpeed: 'Launch speed',
  legend: 'Flights',
  tableTitle: 'Comparison',
  tableKey: 'Top, aircraft: CG · wing · tail height · rudder · dihedral. Bottom, launch: angle · stretch · bank',
  colRun: '#',
  colSettings: 'Settings',
  colTime: 'Flight time',
  colDist: 'Distance m',
  colHeight: 'Height m',
  bestTime: 'longest',
  empty: 'No flights yet. Each launch shows up in this table.',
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
  hintLongLoop: 'A long flight, but it looped once. A flatter launch, or a little less stretch, makes the top smoother.',
  hintLongLoops: 'A long flight, but it looped more than once. Flatten the launch and the circles get fewer.',
  hintStall:
    'The wing stalled. The nose was so high that the air stopped following the wing, lift collapsed, and the glider dropped. Try moving the center of gravity forward, or reducing the wing-to-tail angle.',
  hintPorpoise:
    'It bobbed up and down like a dolphin. The center of gravity is probably too far back, or the wing angle is too large, so the glider keeps swinging around its balance point and may stall again and again.',
  hintDive:
    'It never really pulled up, and it dove toward the ground. The center of gravity is too far forward, or the wing angle relative to the tail is too small, so the nose keeps getting pushed down. Move the CG back a little, or increase the wing angle.',
  hintShort:
    'It flew, but sank quickly. It may have stalled just after the top, or the glide angle of attack was a poor match. Nudge the CG and wing angle so that after the pull-over it can still glide forward.',
  hintTurn:
    'The wings were tilted at release, so lift pulled partly sideways, toward the lower wing, and the path curved. {side}. Dihedral tries to roll the wings back level. A modest bank can still climb and glide.',
  hintSpiral:
    'The bank was too large. Lift kept pulling to one side, the turn tightened, and the glider spiraled down. {side}. Use a smaller launch bank so it has a chance to level out.',
  sideRight: 'It turned right',
  sideLeft: 'It turned left',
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
