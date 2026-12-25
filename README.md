# 弹射滑翔机实验室 / Catapult Glider Lab

A static site for middle-school students (about 11–14) in the spirit of a Science Olympiad flight event. Sliders are split into aircraft settings and launch settings. Aircraft: center of gravity, wing-to-tail angle, tail height above the wing, rudder deflection, and dihedral. Launch: elevation, rubber stretch, and bank. **Optimize launch** searches those three launch controls, with the aircraft held fixed, and flies the longest flight time it finds. Bad trims stall, porpoise, loop, dive, or spiral. Each launch is a row in the comparison table beside the view.

The page is English for a first visit. A language chosen with the header button is saved and used next time. There is no backend. `npm run build` writes a `dist/` folder that can be hosted on GitHub Pages as-is.

Expected site: **https://cpwang007.github.io/glider-sim/**

## Run locally

You need Node.js 20 or newer.

```bash
npm install
npm test
npm run dev
```

Open the URL Vite prints (usually http://localhost:5173/). `npm run build` typechecks, bundles into `dist/`, and `npm run preview` serves that folder.

Asset URLs are relative (`base: './'` in `vite.config.ts`), so the same build works at the site root and under the project path `/glider-sim/`.

## Tests

```bash
npm test
```

Vitest covers the rubber-band force and energy, the lift curve through stall, induced drag, static stability, launch bank, tail height and wake, rudder yaw, dihedral roll stiffness, a short launch-parameter search, and full flights for a sensible trim, a dive, a stall or loop, and a spiral.

## Deploy to GitHub Pages

Pushes to `main` run [`.github/workflows/pages.yml`](.github/workflows/pages.yml). The workflow installs dependencies, runs the tests, builds `dist/`, and deploys it with the official Pages actions. It calls `actions/configure-pages@v5` with `enablement: true` so a repository that does not yet have Pages is switched on with **Source: GitHub Actions**.

GitHub’s own action says that first-time enablement cannot use the default `GITHUB_TOKEN`. It needs either:

- a personal access token with the `repo` scope (or Pages write), stored as a secret and passed to the step as `token`, or
- a GitHub App token with `administration:write` and `pages:write`.

Until one of those is available, an admin turns Pages on once:

1. Open the repository **Settings → Pages**.
2. Under **Build and deployment**, set **Source** to **GitHub Actions**.

After that, every push to `main` deploys with the workflow’s `GITHUB_TOKEN` (`pages: write` and `id-token: write`). No other setting is required. The public URL is https://cpwang007.github.io/glider-sim/ .

## What the screen is doing

Sliders are in two groups, each with a unit and its own reset.

**Aircraft**

1. **Center of gravity** — percent of wing chord from the leading edge (also shown in millimetres).
2. **Wing-to-tail angle (decalage)** — wing incidence minus horizontal-tail incidence.
3. **Tail height** — vertical gap between the horizontal stabilizer and the wing, −30 mm to +40 mm. Positive puts the tail above the wing.
4. **Rudder** — vertical-fin deflection, −12° to +12°. Positive yaws the nose right.
5. **Dihedral** — wing-tip rise, 0° to 15°. The default is 7°.

**Launch**

6. **Launch angle** — fuselage elevation above the horizon when the band is released.
7. **Rubber stretch** — extension past the band’s resting length.
8. **Launch bank** — wing tilt at release, −45° to +45°. Positive lowers the right wing.

**Optimize launch** keeps the aircraft sliders fixed and searches the three launch sliders (a coarse grid, then Nelder–Mead inside the same limits) in a web worker. A progress line shows the best flight time so far. When the search finishes, those sliders move to the result, the glider flies, and the new table row is marked optimized.

The comparison table sits directly under the 3D view, the full width of that column. The right panel is only the controls. Each row is one launch: the run number in that flight’s trajectory color, the five settings, then **flight time (滞空时间)** in large type, distance, and maximum height. The longest flight time is highlighted. **Reset** clears every row and every trajectory so a new set of experiments can start. **Reset sliders** only puts the five controls back to their defaults.

After each flight the card leads with flight time, then distance, maximum height, and the speed when the band goes slack. During flight the HUD shows speed, wing angle of attack, altitude, and lift and drag in gram-force (so they can be compared with the 6.5 g weight) and in newtons.

Drag the altitude graph or use the arrow keys to scrub a flight. The buttons below it pause at band slack, the peak, the first sampled stall (either half-wing above 0.55 separation), and landing when applicable. Vertical speed is positive on the way up. Select a run number to replay its saved aircraft and venue. Editing a paused flight returns to the launch preview and leaves the recorded run intact.

The chase camera follows the glider. **Side** looks from the east and frames every trajectory currently drawn — the launch, the top of the climb, the glide to the ground, and banked paths that curve off the straight line. The mouse wheel and a two-finger pinch zoom either view. The ground has a 1 m grid and posts every 5 m.

The hint under the numbers is chosen from the simulated motion: a recovered glide, a brief mush at the top of the zoom, a curving banked launch, a spiral dive, a loop, a stall, porpoising, a dive, or a short sinking flight.

## Physics model

The glider is a rigid body in three dimensions. The integrator is fixed-step classical Runge–Kutta (RK4) with Δt = 1 ms, for up to 120 s. Flight ends when a fuselage end, wing edge, tail edge or fin tip first reaches the floor. The model projects these points onto the vertical using the current attitude and snaps the glider to contact within one integration step. Wall and ceiling impacts still use the CG. Replay keeps samples every 20 ms plus band release, the highest point, impacts and the final pose.

### Frames

- **NED world:** x north (downrange), y east, z down. Altitude is −z. Gravity is +9.80665 m/s² on the down axis.
- **Body:** x forward out the nose, y out the right wing, z down. Quaternion attitude maps body vectors into NED. Body rates are p (roll right), q (pitch nose-up), r (yaw nose-right).
- Air is still. Density ρ = 1.225 kg/m³. Kinematic viscosity ν = 1.51×10⁻⁵ m²/s, so a 4 m/s glide on the 5.8 cm chord is about Re 15,000, and a 13 m/s launch is about Re 50,000.

Translation is integrated in NED. Rotation uses Euler’s equation with a diagonal inertia tensor, I α = M − ω × (I ω).

### The default glider

A rectangular balsa/foam catapult glider, not a contest indoor duration model (those are often nearer 3 g and are thrown more gently). Light wing loading is what lets it slow down at the top of the zoom and then glide.

| | |
| --- | --- |
| Mass | 6.5 g (55% wing, 25% fuselage, 20% tail, used only to build the inertia) |
| Wing | span 27 cm, chord 5.8 cm, area 157 cm², aspect ratio 4.66 |
| Wing aerodynamic center | 25% chord |
| Horizontal tail | area 35 cm², span 11 cm, chord 3.2 cm, 16 cm behind the wing aerodynamic center |
| Vertical tail | area 15 cm², 1.2 cm above the centerline |
| Neutral point | about 54% chord at the default geometry (see below) |
| Default CG | 31% chord, so the static margin is about 23% of the chord |
| Dihedral | 7° |
| Rudder | 0.5° of trailing-edge right, so the glide turns and the path is visible in 3D |
| Default launch | 20° elevation, 17 cm of stretch, wings level, 9 m gym ceiling |
| Hook | 25 mm ahead of the CG, on the centerline (no vertical offset, so the band itself does not pitch the nose) |
| Hand | the anchor is 1.55 m above the ground |

Pitch inertia is dominated by the tail mass at the tail arm: Iyy is a few ×10⁻⁵ kg·m². Roll inertia is the wing mass spread across the span.

The neutral-point estimate used for the static-margin readout is

h_n = 0.25 + V_h (a_t / a_w) (1 − dε/dα) η

with tail volume V_h = S_t ℓ_t / (S c), tail efficiency η = 0.9, and dε/dα taken from the downwash slope below. It ignores fuselage moments, so the flight dynamics use the component build-up, not this formula. A unit test checks the sign: nose-down moment grows with angle of attack when the CG is ahead of this neutral point, and the slope reverses when the CG is behind it.

### Lift, drag, and stall

Each surface uses a finite-wing lift slope

a = a_0 / (1 + a_0 / (π AR e))

with a two-dimensional slope a_0 = 4.5 /rad on the wing (4.2 on the tail, 3.6 on the fin), reduced further at low Reynolds number by the factor clamp(0.70 + 0.30 Re/60000, 0.70, 1.02). Below stall,

C_L = C_L0 + a(Re) α

The wing’s C_L0 is 0.20 (a cambered section, not a flat plate). Stall begins near +13° and −8°. Over the next 0.28 rad the curve blends, with a smoothstep, into a separated shape C_L ≈ 1.05 sin(2α). The blend is deliberately gradual: a thin low-Re section mushes more than it snaps.

Profile drag is C_d0 = C_d,base + C_Re / √Re (wing 0.012 + 0.9/√Re, tail 0.007 + 0.55/√Re, fin 0.008 + 0.6/√Re). Induced drag is C_L² / (π AR e) with Oswald efficiency 0.88 on the wing. Separation adds a stall bump. A fuselage term uses an equivalent flat-plate area of 0.6 cm², opposed to the full velocity. With the default trim the settled glide is about 4.1 m/s and the sink rate is about 0.5 m/s.

In body axes, with α the angle of the local airflow in the x–z plane,

X = q S (C_L sin α − C_D cos α),  Z = q S (−C_L cos α − C_D sin α)

so positive lift pushes the surface toward the pilot’s “up,” and drag opposes the in-plane wind. The same idea, turned on its side, gives the fin’s side force. Dynamic pressure uses the local speed, including the η factor (1 on the wing, 0.9 on the tail and fin).

### Moments, tail, and downwash

Wing and tail forces are applied at their aerodynamic centers, so a CG ahead of the wing’s quarter-chord gets a nose-down moment from positive wing lift. The wing also carries a small nose-down couple about its aerodynamic center, C_m,ac = −0.015, from camber.

The angle of attack of each surface is taken from the velocity at that point, v_cg + ω × r, plus the surface incidence. The tail therefore feels pitch rate: nose-up q adds a downward flow at the tail, increases tail lift, and pitches the nose back down. That is the main pitch damping. Downwash at the tail is

ε = 1.7 C_L,wing / (π AR)

which is the far-wake result (about twice the wing’s induced angle) with a 0.85 factor because the tail is not infinitely far downstream. ε is subtracted from the tail’s angle of attack.

On top of the tail’s rate damping, the wing is given a pitch-damping derivative C_m,q = −10 (moment coefficient per unit of q c / 2V). A textbook wing is closer to −1 or −2; the tail already supplies the larger share through the local-flow calculation above. The extra wing term is there so the short-period motion after the zoom settles into the glide instead of dropping the nose through the floor on the first phugoid half-cycle. It is the least standard number in the model, and it is called out here for that reason. When the center of gravity is behind the neutral point the static margin is negative, and that heavy damping is reduced so the nose runs away into a tumble instead of settling into a long stall. The page shows the static margin beside the CG slider and warns when it is near zero or negative.

Wing warp adds half the incidence difference to the right wing and subtracts half from the left. Both halves use the same quarter-chord reference flow. Their force difference acts at ±¼ span and the roll-rate derivative below supplies roll damping at all warp settings. The HUD shows mean incidence plus flow angle. For a right-side-down stabilizer, the local down axis is (0, −sin φ, cos φ). Both the incoming flow and the resulting tail force use that frame. A downward tail force then points partly left, and an upward force points partly right.

Dihedral does not come from a strip integration. A roll moment C_lβ = −Γ a_w × 0.28 multiplies sideslip, and roll damping is C_lp = −0.45 on the usual pb/2V. The fin’s own force and moment provide the weathercock stability and the yaw damping. Launch bank is the attitude at release: launch elevation, then a roll about the nose. Positive bank rotates the right wing down, so the lift vector gains a component toward the right and the path curves that way. Around 15–30° the glider still climbs and glides, but the track bends. At 45° the bank stays large while it is already descending and the turn tightens into a spiral dive.

Rudder deflection is the vertical fin’s incidence. Positive deflection (trailing edge to the right) pushes the fin left, which yaws the nose right. It adds to whatever turn the launch bank already started. The default is a small +0.5°, a slight built-in right turn. The rudder slider runs from −3° to +3° in 0.1° steps and shows whether that is a straight glide or a left or right circle, with a rough radius at a 4 m/s glide.

Dihedral enters as a sideslip roll derivative, C_lβ = −Γ a_w × 0.28. More dihedral makes a banked glider roll back toward wings-level; zero dihedral leaves a banked launch rolled for longer, so it is more willing to spiral. The wing mesh shows the same angle.

Tail height moves the horizontal stabilizer and the fin together on the body z axis (positive slider = tail above the wing = negative body z). Downwash at the tail is multiplied by a wake factor exp(−½ (h / 0.18b)²), so a tail in the wing plane feels the full downwash and a tail several centimetres above or below the wing feels less. Dynamic pressure on the tail also rises slightly as it leaves the wake. The vertical offset changes the drag moment too: drag on a high tail is nose-up, drag on a low tail is nose-down. A unit test checks that +30° and −30° bank finish on opposite sides, that 45° is a spiral, that rudder sign follows the yaw, and that dihedral reduces the leftover bank.

### Rubber launch

The band is an incompressible neo-Hookean strip:

λ = L / L_0,  F = μ (λ − λ⁻²) for L > L_0, else 0

L_0 = 11 cm and μ = 5.1 N. Stored energy from the resting length out to a stretch s is

E = μ L_0 (λ²/2 + 1/λ − 3/2)

A unit test checks that this matches a numerical integral of F. A real launch does not deliver that ideal energy. The force applied to the glider is multiplied by 0.58 (hysteresis: the band gives back less than it stored), and during the stroke that force is divided by the glider mass plus 1.8 g of band and launcher. The slider stops at 26 cm of stretch. The default 17 cm releases at about **13 m/s**. The longest pull is about 18–19 m/s, not the 30 m/s a lossless 40 cm pull used to produce.

The glider starts at rest, nose aimed at the anchor along the launch angle, pulled back by L_0 + stretch. The force is applied at the hook until the hook-to-anchor distance falls to L_0. The band does not reattach. The anchor stays fixed 1.55 m above the origin.

### What a sensible flight does

With the defaults (20°, 17 cm, level wings, 9 m ceiling) the band releases near 13 m/s. The glider climbs to about 7.4 m, settles into a glide near 4.1 m/s with a sink rate near 0.5 m/s, and stays up about **11 s**. That is a decent flight, not the best one: the launch search, keeping the same airplane and the same 9 m ceiling, finds about 15° and 19 cm with the wings level, stays under the ceiling, and flies about **17 s**. Pulling all the way to 26 cm is faster (about 18 m/s) and outdoors can reach about 12 m, but it usually loops or taps the ceiling and the glide gets worse, so the search does not sit on the longest stretch.

A flight that lasts and also loops is labeled a long flight that looped, not a failure. A short loop still is. The integrator runs until the glider lands, or until 120 s, and a flight that is still up at 120 s is marked “still airborne”. A gym ceiling (none / 7 / 9 / 12 m, default 9 m) is a plane the glider bounces off, losing speed; the walls of the gym do the same. Both are counted on the result card. Outdoors there is no ceiling and no walls.

Mechanical energy (kinetic plus gravitational, rotation omitted because it is tiny) does not increase after the band goes slack. A unit test checks that, which catches a sign error in lift or drag.

### Adding a slider later

`ControlInputs` already accepts optional `dihedral`, `rudder`, `mass`, `wingArea`, and `wingSpan`. `buildAircraft` uses them. To put one on the page, add an entry to the `SLIDERS` array in `src/main.ts` and a pair of strings in `src/i18n.ts`. The integrator does not need a new code path.

## Assumptions and limits

- No wind, no ground effect, no aeroelastic twist. Rubber losses are a constant efficiency and an added launch mass, not a full hysteresis loop.
- Rectangular wing and tail. Half-wing force differences approximate twist. There is no vortex lattice.
- The stall curve and C_m,q are shaped so a classroom launch can transition; they are low-Re-plausible, not a fit to one particular airfoil test.
- Lateral dynamics are a real fin plus two stability derivatives (dihedral and roll damping), not a full strip theory of the wing.
- The drawn glider is about 1.75× life size so a 27 cm wing is readable on the screen, and the wing thickness is exaggerated a little more so the attitude reads. The wing panels show the dihedral and the decalage. The chase camera sits close during the flight and steps back after landing so the trail does not fill the picture.
- A flight still airborne at 120 s is stopped and labeled as such, so a very light trim cannot run forever.

## 给老师和同学

第一次打开是英文。右上角可以换成中文，选过之后会记住。

旋钮分成两组。飞机参数：重心、机翼相对尾翼的角度、尾翼高度差（正值表示尾翼比机翼高）、方向舵偏角（正值向右拐）、上反角。发射参数：天花板（无 / 7 m / 9 m / 12 m，默认 9 m 体育馆）、仰角、皮筋拉伸（最长 26 cm）、发射倾斜角（正值表示右机翼较低）。自动优化发射会固定飞机参数，在这个范围内搜索滞空时间，撞到天花板或墙会扣分，所以它不会一味拉最长。搜完会用一句话说明它为什么停在这个拉伸，然后自动飞一次，并在表里标成「优化」。对比表每一行是一次发射，滞空时间放在结果的第一位并加粗，飞得最久的一行会高亮。清空记录会清掉表和轨迹；恢复默认参数只把旋钮拨回去。右上角可以在入门和进阶之间切换，入门先藏起尾翼高度、方向舵和上反角。上次的旋钮会留在这台电脑上。飞完可以暂停、变速、拖动回放，点表格一行会重放那一次。侧面镜头会把整段轨迹收进画面，滚轮或双指可以缩放。

默认大约飞 11 秒，最高大约 7 米，滑翔速度大约 4 米/秒，下沉大约 0.5 米/秒。调好发射可以到大约 17 秒，并且不撞 9 米的天花板。配平试飞是不拉皮筋、从大约 2 米、大约 4 米/秒的手掷，用来看失速、下扎、螺旋还是正常滑翔，并给出一个旋钮建议。挑战有通过/还没，计分是最好的几次相加（默认 2 次），这是简化规则，要对照本年度 Science Olympiad。发射可以加一点散布，连飞 5 次会给出平均和相差。飞得久但翻了一个跟头，不算失败。重心太后或机翼角度太大，容易失速、上下晃，甚至翻跟头。重心太前或机翼角度太小，会很快掉下去。皮筋拉得越长，出手越快，大约从每秒十米出头到不到二十米。

升力和阻力用「克力」（gf）标出来，是为了跟飞机自己的重量（6.5 克）比较：滑翔时升力大约等于重量，发射时升力比重量大好几倍，所以飞机会拐弯向上。

### Aircraft optimization and reset

**Optimize aircraft** holds launch elevation, rubber stretch, launch bank and venue fixed. It searches all aircraft sliders, including advanced controls, using bounded coarse-to-fine coordinate steps and the same collision-penalized flight-time score as Optimize launch. The starting configuration is included; the search is heuristic, not a guarantee of a global maximum. The worker can be cancelled without changing settings. On completion, the best tested setup is applied and flown without launch scatter. **Reset all defaults** restores every configuration slider and the 9 m venue without deleting flight history.
