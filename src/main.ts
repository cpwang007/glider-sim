import { DEFAULT_INPUTS, buildAircraft, type ControlInputs } from './sim/aircraft';
import type { DiagnosisId, Sample } from './sim/diagnose';
import { DEG } from './sim/math';
import { previewLaunch, simulate, type SimResult } from './sim/simulate';
import { t, type Key, type Lang } from './i18n';
import { createScene, type CamMode, type TrailPoint } from './scene';

const COLORS = ['#e23d2b', '#1d6fd6', '#0f9d78', '#c4840c', '#7c3aed', '#e06a2c', '#0e7490', '#be185d'];

interface SliderSpec {
  id: 'cg' | 'decalage' | 'launch' | 'stretch';
  min: number;
  max: number;
  step: number;
  unit: string;
  fromDefault: (inputs: ControlInputs) => number;
  toInputs: (value: number, inputs: ControlInputs) => void;
  format: (value: number) => string;
}

const SLIDERS: SliderSpec[] = [
  {
    id: 'cg',
    min: 18,
    max: 62,
    step: 0.5,
    unit: '%',
    fromDefault: (i) => i.cgFraction * 100,
    toInputs: (v, i) => {
      i.cgFraction = v / 100;
    },
    format: (v) => `${v.toFixed(1)}%`,
  },
  {
    id: 'decalage',
    min: -2,
    max: 7,
    step: 0.1,
    unit: '°',
    fromDefault: (i) => i.decalage / DEG,
    toInputs: (v, i) => {
      i.decalage = v * DEG;
    },
    format: (v) => `${v.toFixed(1)}°`,
  },
  {
    id: 'launch',
    min: 5,
    max: 75,
    step: 1,
    unit: '°',
    fromDefault: (i) => i.launchAngle / DEG,
    toInputs: (v, i) => {
      i.launchAngle = v * DEG;
    },
    format: (v) => `${v.toFixed(0)}°`,
  },
  {
    id: 'stretch',
    min: 8,
    max: 40,
    step: 0.5,
    unit: 'cm',
    fromDefault: (i) => i.stretch * 100,
    toInputs: (v, i) => {
      i.stretch = v / 100;
    },
    format: (v) => `${v.toFixed(1)} cm`,
  },
];

interface Flight {
  n: number;
  color: string;
  inputs: ControlInputs;
  result: SimResult;
  points: TrailPoint[];
}

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('missing app root');

const state = {
  lang: (localStorage.getItem('glider-lang') as Lang | null) === 'en' ? 'en' : 'zh' as Lang,
  cam: 'chase' as CamMode,
  values: Object.fromEntries(SLIDERS.map((s) => [s.id, s.fromDefault(DEFAULT_INPUTS)])) as Record<
    SliderSpec['id'],
    number
  >,
  flights: [] as Flight[],
  playing: false,
  playT: 0,
  active: -1,
  rate: 1,
};

app.innerHTML = `
  <header>
    <div>
      <h1 data-k="title"></h1>
      <p class="sub" data-k="subtitle"></p>
    </div>
    <button class="lang" type="button" data-action="lang"></button>
  </header>
  <div class="layout">
    <div class="stage" id="stage">
      <div class="hud" id="hud"></div>
      <div class="cam">
        <button type="button" data-cam="chase"></button>
        <button type="button" data-cam="side"></button>
      </div>
      <div class="result" id="result" hidden></div>
    </div>
    <aside class="panel">
      <p class="intro" data-k="intro"></p>
      <div id="sliders"></div>
      <div class="chord" id="chord" title="">
        <i class="ac" style="left:25%"></i>
        <i class="cg" id="cgMark" style="left:33%"></i>
      </div>
      <p class="hint" id="cgMm"></p>
      <button class="launch" type="button" id="launch"></button>
      <div class="row">
        <button class="text-btn" type="button" id="resetAll"></button>
        <button class="text-btn" type="button" id="clear"></button>
      </div>
      <section class="legend">
        <h2 data-k="legend"></h2>
        <p class="empty" id="empty"></p>
        <ul id="legend"></ul>
      </section>
      <details>
        <summary data-k="about"></summary>
        <p data-k="aboutBody"></p>
      </details>
    </aside>
  </div>
`;

const stage = document.querySelector<HTMLDivElement>('#stage')!;
const scene = createScene(stage);
const chordMm = 58;

function inputsFromSliders(): ControlInputs {
  const inputs: ControlInputs = { ...DEFAULT_INPUTS };
  for (const spec of SLIDERS) spec.toInputs(state.values[spec.id], inputs);
  return inputs;
}

function applyText() {
  document.documentElement.lang = state.lang;
  document.title = t(state.lang, 'title');
  for (const el of document.querySelectorAll<HTMLElement>('[data-k]')) {
    const key = el.dataset.k as Key;
    el.textContent = t(state.lang, key);
  }
  const langBtn = document.querySelector<HTMLButtonElement>('[data-action="lang"]')!;
  langBtn.textContent = t(state.lang, 'lang');
  for (const spec of SLIDERS) {
    const block = document.querySelector<HTMLElement>(`[data-slider="${spec.id}"]`);
    if (!block) continue;
    block.querySelector('strong')!.textContent = t(state.lang, spec.id);
    block.querySelector('.hint')!.textContent = t(state.lang, `${spec.id}Hint` as Key);
    block.querySelector<HTMLButtonElement>('.icon-btn')!.setAttribute('aria-label', t(state.lang, 'resetOne'));
    block.querySelector<HTMLButtonElement>('.icon-btn')!.textContent = '↺';
  }
  document.querySelector<HTMLButtonElement>('[data-cam="chase"]')!.textContent = t(state.lang, 'chase');
  document.querySelector<HTMLButtonElement>('[data-cam="side"]')!.textContent = t(state.lang, 'side');
  document.querySelector('#resetAll')!.textContent = t(state.lang, 'resetAll');
  document.querySelector('#clear')!.textContent = t(state.lang, 'clear');
  document.querySelector('#empty')!.textContent = state.flights.length ? '' : t(state.lang, 'empty');
  scene.setLanguage(state.lang);
  paintLaunchButton();
  paintHud(currentSample());
  paintResult();
  paintLegend();
  paintChord();
}

function paintChord() {
  const cg = state.values.cg;
  const mark = document.querySelector<HTMLElement>('#cgMark')!;
  mark.style.left = `${cg}%`;
  const mm = ((cg / 100) * chordMm).toFixed(0);
  document.querySelector('#cgMm')!.textContent = `${t(state.lang, 'cgMark')} · ${t(state.lang, 'mmFromLe', { mm })} · ${t(state.lang, 'acMark')}`;
}

function paintLaunchButton() {
  const btn = document.querySelector<HTMLButtonElement>('#launch')!;
  btn.disabled = state.playing;
  btn.textContent = state.playing ? t(state.lang, 'flying') : t(state.lang, 'launchBtn');
}

function gf(newton: number): string {
  const g = (newton / 9.80665) * 1000;
  const abs = Math.abs(g);
  const digits = abs >= 20 ? 0 : 1;
  return `${g.toFixed(digits)} gf`;
}

function paintHud(sample: Sample | null) {
  const hud = document.querySelector('#hud')!;
  const ac = buildAircraft(inputsFromSliders());
  const weight = (ac.mass * 1000).toFixed(1);
  if (!sample) {
    hud.innerHTML = '';
    return;
  }
  const rows: [string, string, string?][] = [
    [t(state.lang, 'speed'), `${sample.speed.toFixed(1)} m/s`],
    [t(state.lang, 'aoa'), `${((sample.alphaWing * 180) / Math.PI).toFixed(1)}°`],
    [t(state.lang, 'alt'), `${Math.max(0, sample.altitude).toFixed(1)} m`],
    [t(state.lang, 'lift'), gf(sample.lift), `${sample.lift.toFixed(2)} N`],
    [t(state.lang, 'drag'), gf(sample.drag), `${sample.drag.toFixed(2)} N`],
  ];
  hud.innerHTML = rows
    .map(
      ([name, value, extra]) =>
        `<div><span>${name}</span><b>${value}</b>${extra ? `<small>${extra}</small>` : ''}</div>`,
    )
    .join('');
  hud.insertAdjacentHTML('beforeend', `<div><span>${t(state.lang, 'weight', { g: weight })}</span></div>`);
}

function tone(id: DiagnosisId): string {
  if (id === 'good') return 'good';
  if (id === 'stall' || id === 'porpoise' || id === 'short') return 'warn';
  return 'bad';
}

function hintKey(result: SimResult): Key {
  if (result.diagnosis.id === 'good' && result.diagnosis.stallTime > 0.2) return 'hintGoodMush';
  const map: Record<DiagnosisId, Key> = {
    good: 'hintGood',
    loop: 'hintLoop',
    stall: 'hintStall',
    porpoise: 'hintPorpoise',
    dive: 'hintDive',
    short: 'hintShort',
  };
  return map[result.diagnosis.id];
}

function paintResult() {
  const box = document.querySelector<HTMLDivElement>('#result')!;
  const flight = state.flights[state.active];
  if (!flight || state.playing) {
    box.hidden = true;
    return;
  }
  const r = flight.result;
  box.hidden = false;
  box.className = `result ${tone(r.diagnosis.id)}`;
  box.innerHTML = `
    <div class="stats">
      <div><span>${t(state.lang, 'distance')}</span><b>${r.distance.toFixed(1)} m</b></div>
      <div><span>${t(state.lang, 'time')}</span><b>${r.flightTime.toFixed(1)} s</b></div>
      <div><span>${t(state.lang, 'height')}</span><b>${r.maxHeight.toFixed(1)} m</b></div>
      <div><span>${t(state.lang, 'launchSpeed')}</span><b>${r.launchSpeed.toFixed(1)} m/s</b></div>
    </div>
    <p>${t(state.lang, hintKey(r))}</p>
  `;
}

function describe(inputs: ControlInputs): string {
  const cg = (inputs.cgFraction * 100).toFixed(0);
  const dec = (inputs.decalage / DEG).toFixed(1);
  const ang = (inputs.launchAngle / DEG).toFixed(0);
  const stretch = (inputs.stretch * 100).toFixed(0);
  return `CG ${cg}% · ${dec}° · ${ang}° · ${stretch} cm`;
}

function paintLegend() {
  const ul = document.querySelector('#legend')!;
  const empty = document.querySelector<HTMLElement>('#empty')!;
  empty.hidden = state.flights.length > 0;
  empty.textContent = state.flights.length ? '' : t(state.lang, 'empty');
  ul.innerHTML = state.flights
    .slice()
    .reverse()
    .map((f) => {
      const r = f.result;
      return `<li><i class="swatch" style="background:${f.color}"></i><div><b>${f.n}</b> ${describe(f.inputs)}<br>${r.distance.toFixed(1)} m · ${r.flightTime.toFixed(1)} s · ${r.maxHeight.toFixed(1)} m</div></li>`;
    })
    .join('');
}

function currentSample(): Sample | null {
  const flight = state.flights[state.active];
  if (!flight) return previewLaunch(inputsFromSliders());
  return sampleAt(flight.result.samples, state.playing ? state.playT : flight.result.flightTime);
}

function sampleAt(samples: Sample[], time: number): Sample {
  if (time <= samples[0]!.t) return samples[0]!;
  const last = samples[samples.length - 1]!;
  if (time >= last.t) return last;
  let lo = 0;
  let hi = samples.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid]!.t <= time) lo = mid;
    else hi = mid;
  }
  const a = samples[lo]!;
  const b = samples[hi]!;
  const u = (time - a.t) / Math.max(b.t - a.t, 1e-6);
  return {
    ...a,
    t: time,
    north: a.north + (b.north - a.north) * u,
    east: a.east + (b.east - a.east) * u,
    altitude: a.altitude + (b.altitude - a.altitude) * u,
    speed: a.speed + (b.speed - a.speed) * u,
    alphaWing: a.alphaWing + (b.alphaWing - a.alphaWing) * u,
    lift: a.lift + (b.lift - a.lift) * u,
    drag: a.drag + (b.drag - a.drag) * u,
    quat: slerp(a.quat, b.quat, u),
  };
}

function slerp(a: Sample['quat'], b: Sample['quat'], u: number): Sample['quat'] {
  let cos = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3];
  const bb: Sample['quat'] = cos < 0 ? [-b[0], -b[1], -b[2], -b[3]] : [b[0], b[1], b[2], b[3]];
  if (cos < 0) cos = -cos;
  if (cos > 0.9995) {
    const q: Sample['quat'] = [
      a[0] + (bb[0] - a[0]) * u,
      a[1] + (bb[1] - a[1]) * u,
      a[2] + (bb[2] - a[2]) * u,
      a[3] + (bb[3] - a[3]) * u,
    ];
    const n = Math.hypot(...q) || 1;
    return [q[0] / n, q[1] / n, q[2] / n, q[3] / n];
  }
  const theta = Math.acos(Math.min(1, cos));
  const s = Math.sin(theta);
  const w1 = Math.sin((1 - u) * theta) / s;
  const w2 = Math.sin(u * theta) / s;
  return [a[0] * w1 + bb[0] * w2, a[1] * w1 + bb[1] * w2, a[2] * w1 + bb[2] * w2, a[3] * w1 + bb[3] * w2];
}

function showPose(sample: Sample) {
  scene.setPose(sample.north, sample.east, sample.altitude, sample.quat);
  paintHud(sample);
}

function syncGliderMesh() {
  const ac = buildAircraft(inputsFromSliders());
  scene.rebuildGlider({
    span: ac.span,
    chord: ac.chord,
    cgFraction: ac.cgFraction,
    decalage: ac.decalage,
    tailX: ac.tailR.x,
    tailSpan: ac.htail.span,
    tailChord: ac.htail.chord,
  });
}

function buildSliders() {
  const root = document.querySelector('#sliders')!;
  root.innerHTML = SLIDERS.map(
    (spec) => `
      <label class="slider" data-slider="${spec.id}">
        <header>
          <strong></strong>
          <span class="val" data-val="${spec.id}"></span>
          <button class="icon-btn" type="button" data-reset="${spec.id}"></button>
        </header>
        <p class="hint"></p>
        <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${state.values[spec.id]}" data-input="${spec.id}" />
      </label>`,
  ).join('');
  for (const spec of SLIDERS) refreshSlider(spec.id);
}

function refreshSlider(id: SliderSpec['id']) {
  const spec = SLIDERS.find((s) => s.id === id)!;
  const input = document.querySelector<HTMLInputElement>(`[data-input="${id}"]`)!;
  input.value = String(state.values[id]);
  document.querySelector(`[data-val="${id}"]`)!.textContent = spec.format(state.values[id]);
}

function onSlider(id: SliderSpec['id'], value: number) {
  state.values[id] = value;
  refreshSlider(id);
  if (id === 'cg' || id === 'decalage') {
    paintChord();
    syncGliderMesh();
  }
  if (!state.playing) {
    const sample = previewLaunch(inputsFromSliders());
    showPose(sample);
    scene.snapCamera();
  }
}

function launch() {
  if (state.playing) return;
  const inputs = inputsFromSliders();
  const result = simulate(inputs);
  const color = COLORS[state.flights.length % COLORS.length]!;
  const flight: Flight = {
    n: state.flights.length + 1,
    color,
    inputs,
    result,
    points: result.samples.map((s) => ({ north: s.north, east: s.east, alt: s.altitude })),
  };
  state.flights.push(flight);
  if (state.flights.length > 12) {
    const dropped = state.flights.shift()!;
    scene.clearTrails();
    for (const older of state.flights) {
      if (older !== flight) scene.setTrail(older.n, older.color, older.points, older.points.length);
    }
    void dropped;
  }
  state.active = state.flights.length - 1;
  state.playT = 0;
  state.playing = true;
  for (const older of state.flights) {
    if (older !== flight) scene.setTrail(older.n, older.color, older.points, older.points.length);
  }
  scene.setTrail(flight.n, flight.color, flight.points, 1);
  syncGliderMesh();
  paintLaunchButton();
  paintLegend();
  document.querySelector<HTMLDivElement>('#result')!.hidden = true;
}

function finishPlayback() {
  state.playing = false;
  const flight = state.flights[state.active];
  if (flight) scene.setTrail(flight.n, flight.color, flight.points, flight.points.length);
  paintLaunchButton();
  paintResult();
  paintLegend();
}

let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.playing) {
    const flight = state.flights[state.active];
    if (flight) {
      state.playT += dt * state.rate;
      const sample = sampleAt(flight.result.samples, state.playT);
      showPose(sample);
      const count = flight.result.samples.filter((s) => s.t <= state.playT).length;
      scene.setTrail(flight.n, flight.color, flight.points, Math.max(1, count));
      if (state.playT >= flight.result.flightTime) finishPlayback();
    }
  }
  scene.render();
  requestAnimationFrame(frame);
}

buildSliders();
applyText();
syncGliderMesh();
showPose(previewLaunch(inputsFromSliders()));
scene.snapCamera();

document.querySelector('#sliders')!.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement;
  const id = target.dataset.input as SliderSpec['id'] | undefined;
  if (!id) return;
  onSlider(id, Number(target.value));
});

document.querySelector('#sliders')!.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-reset]');
  if (!btn?.dataset.reset) return;
  const id = btn.dataset.reset as SliderSpec['id'];
  const spec = SLIDERS.find((s) => s.id === id)!;
  onSlider(id, spec.fromDefault(DEFAULT_INPUTS));
  paintChord();
});

document.querySelector('#launch')!.addEventListener('click', launch);
document.querySelector('#resetAll')!.addEventListener('click', () => {
  for (const spec of SLIDERS) state.values[spec.id] = spec.fromDefault(DEFAULT_INPUTS);
  for (const spec of SLIDERS) refreshSlider(spec.id);
  paintChord();
  syncGliderMesh();
  if (!state.playing) {
    showPose(previewLaunch(inputsFromSliders()));
    scene.snapCamera();
  }
});
document.querySelector('#clear')!.addEventListener('click', () => {
  state.flights = [];
  state.active = -1;
  state.playing = false;
  scene.clearTrails();
  paintLaunchButton();
  paintLegend();
  paintResult();
  syncGliderMesh();
  showPose(previewLaunch(inputsFromSliders()));
  scene.snapCamera();
});
document.querySelector('.cam')!.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-cam]');
  if (!btn?.dataset.cam) return;
  state.cam = btn.dataset.cam as CamMode;
  scene.setCamera(state.cam);
  for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) {
    b.setAttribute('aria-pressed', String(b.dataset.cam === state.cam));
  }
});
document.querySelector('[data-action="lang"]')!.addEventListener('click', () => {
  state.lang = state.lang === 'zh' ? 'en' : 'zh';
  localStorage.setItem('glider-lang', state.lang);
  applyText();
});

window.addEventListener('keydown', (event) => {
  if (event.code === 'Space' && event.target === document.body) {
    event.preventDefault();
    launch();
  }
});

new ResizeObserver(() => scene.resize()).observe(stage);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) {
  b.setAttribute('aria-pressed', String(b.dataset.cam === state.cam));
}

requestAnimationFrame(frame);
