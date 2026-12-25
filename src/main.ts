import { drawProfile } from './replay';
import { DEFAULT_INPUTS, buildAircraft, circleEstimate, type ControlInputs } from './sim/aircraft';
import type { DiagnosisId, Sample } from './sim/diagnose';
import { DEG } from './sim/math';
import { MAX_TIME, previewLaunch, simulate, type SimResult } from './sim/simulate';
import { describeOptimum, type OptimizeProgress, type OptimizeResult, type OptimumNote } from './sim/optimize';
import { eventScore, judgeChallenges, scatterInputs, settingsKey, trimAdvice } from './sim/coach';
import { t, type Key, type Lang } from './i18n';
import { cameraMode, type CamMode, type TrailPoint } from './scene';
import { INFO_IDS, infoCopy, infoPart, type InfoId } from './info';
import { configVisual, controlEnds } from './config-guide';

import { SLIDERS, type SliderSpec } from './controls';
import type { OptimizeMode } from './sim/optimize';

interface Flight {
  n: number;
  color: string;
  inputs: ControlInputs;
  result: SimResult;
  points: TrailPoint[];
  optimized?: boolean;
  optimizationMode?: OptimizeMode;
  handToss?: boolean;
  nominalKey: string;
  scattered: boolean;
}

const app = document.querySelector<HTMLDivElement>('#app');
if (!app) throw new Error('missing app root');

const state = {
  lang: (localStorage.getItem('glider-lang') === 'zh' ? 'zh' : 'en') as Lang,
  cam: 'chase' as CamMode,
  values: Object.fromEntries(SLIDERS.map((s) => [s.id, s.fromDefault(DEFAULT_INPUTS)])) as Record<
    SliderSpec['id'],
    number
  >,
  flights: [] as Flight[],
  playing: false,
  optimizing: false,
  optimizeMode: 'launch' as OptimizeMode,
  optStatus: '' as '' | 'running' | 'done' | 'cancelled' | 'error',
  playT: 0,
  active: -1,
  rate: 1,
  ceiling: 9,
  optNote: null as OptimumNote | null,
  optProgress: null as OptimizeProgress | null,
  nextId: 1,
  dropped: 0,
  tab: 'launch' as 'aircraft' | 'launch' | 'advanced' | 'scene',
  resultOpen: true,
  history: [] as Flight[],
  attemptTimes: [] as number[],
  scoreN: 2,
  scatter: false,
  repeatSummary: null as { mean: number; spread: number } | null,
  level: 'beginner' as 'beginner' | 'advanced',
  hintDismissed: false,
  sort: 'order' as 'order' | 'time' | 'dist' | 'height',
  hot: 'launch' as InfoId | null,
  pinned: false,
};

app.innerHTML = `
  <header>
    <div>
      <h1 data-k="title"></h1>
      <p class="sub" data-k="subtitle"></p>
    </div>
    <div class="header-actions">
      <button class="level" type="button" id="level"></button>
      <button class="lang" type="button" data-action="lang"></button>
    </div>
  </header>
  <div class="layout">
    <div class="view-col">
      <div class="stage" id="stage">
        <div class="hud" id="hud"></div>
        <div class="cam">
          <button type="button" data-cam="chase"></button>
          <button type="button" data-cam="side"></button>
        </div>
      </div>
        <aside id="explainer" class="explainer" aria-live="polite">
          <h2 id="guideHeading"></h2>
          <div id="explainBody"></div>
        </aside>
        <div class="result" id="result" hidden></div>
        <div class="replay" id="replay" hidden>
          <button type="button" id="playPause"></button>
          <button type="button" data-rate="0.25">0.25×</button>
          <button type="button" data-rate="0.5">0.5×</button>
          <button type="button" data-rate="1">1×</button>
          <button type="button" data-rate="2">2×</button>
          <span class="rate-readout" id="vertical"></span>
          <output id="replayTime" for="scrub"></output>
          <div class="profile-label"><strong id="profileTitle"></strong><span data-k="scrub"></span></div>
          <div class="profile">
            <span id="profileTop"></span><span>0</span>
            <div class="plot">
              <svg id="altitudeGraph" viewBox="0 0 1000 60" preserveAspectRatio="none" aria-hidden="true"></svg>
              <i id="cursor"></i>
              <input id="scrub" type="range" min="0" max="1000" step="1" value="0" />
            </div>
          </div>
          <div id="events"></div>
        </div>
    </div>
    <aside class="panel">
      <div class="try" id="tryCard">
        <p data-k="tryThis"></p>
        <button type="button" id="dismissTry" data-k="tryDismiss"></button>
      </div>
      <div class="toolbar">
        <button class="launch" type="button" id="launch"></button>
        <button class="opt-btn" type="button" id="optimize"></button>
        <button class="opt-btn" type="button" id="optimizeAircraft"></button>
        <button class="secondary" type="button" id="trimTest" data-k="trimTest"></button>
        <button class="secondary" type="button" id="resetAll"></button>
        <button class="reset-exp" type="button" id="clear" data-k="clear"></button>
      </div>
      <p class="optimization-hint" id="optimizationHint"></p>
      <div id="optProgress" class="opt-status" hidden>
        <div class="opt-bar"><i id="optFill"></i></div>
        <p id="optText" role="status"></p><p id="optWhy" class="opt-why"></p>
        <button type="button" class="secondary" id="cancelOptimize"></button>
      </div>
      <div class="tabs" role="group">
        <button type="button" data-tab="aircraft" data-k="groupAircraft"></button>
        <button type="button" data-tab="launch" data-k="groupLaunch"></button>
        <button type="button" data-tab="advanced" data-k="groupAdvanced"></button>
        <button type="button" data-tab="scene" data-k="groupScene"></button>
      </div>
      <div class="tab-body">
        <section class="tab-page aircraft-block">
          <div id="planeSketch" class="plane-sketch"></div>
          <div id="sliders-aircraft" class="slider-grid"></div>
          <div class="chord" id="chord" title="">
            <i class="ac" style="left:25%"></i>
            <i class="cg" id="cgMark" style="left:33%"></i>
          </div>
          <p class="hint" id="cgMm"></p>
          <p class="readout" id="massReadout"></p>
        </section>
        <section class="tab-page launch-block">
          <div class="ceiling" data-slider="ceiling"><span class="name"><strong data-k="ceiling"></strong><span class="term" data-k="ceilingTerm"></span></span><select id="ceiling"></select></div>
          <p class="line-hint" id="ceilingHint"></p>
          <details class="venue-diagram control-diagram"><summary id="venueDiagramLabel"></summary><div id="venueFigure"></div></details>
          <div id="sliders-launch" class="slider-grid"></div>
        </section>
        <section class="tab-page advanced-block">
          <div id="sliders-advanced" class="slider-grid"></div>
          <p class="readout" id="designReadout"></p>
        </section>
        <section class="tab-page scene-block">
          <label class="scatter"><input id="scatter" type="checkbox" /> <span data-k="scatter"></span></label>
          <button class="secondary" type="button" id="repeat5" data-k="repeat5"></button>
          <p id="repeatStats" class="hint"></p>
          <ul id="challengeList"></ul>
          <label class="score-n"><span data-k="scoreBefore"></span> <input id="scoreN" type="number" min="1" max="6" step="1" value="2" /> <span data-k="scoreAfter"></span></label>
          <p class="score-note" data-k="scoreNote"></p>
          <p id="scoreLine"></p>
          <details>
            <summary data-k="about"></summary>
            <p data-k="aboutBody"></p>
          </details>
        </section>
      </div>
    </aside>
  </div>
  <section class="compare">
    <div class="compare-head">
      <h2 data-k="tableTitle"></h2>
    </div>
    <div class="tools">
      <button type="button" data-sort="order" data-k="sortOrder"></button>
      <button type="button" data-sort="time" data-k="sortTime"></button>
      <button type="button" data-sort="dist" data-k="sortDist"></button>
      <button type="button" data-sort="height" data-k="sortHeight"></button>
      <button type="button" id="copyCsv" data-k="copyCsv"></button>
      <button type="button" id="exportCsv" data-k="exportCsv"></button>
    </div>
    <p class="table-key" data-k="tableKey"></p>
    <p class="showing" id="showing" hidden></p>
    <p class="empty" id="empty"></p>
    <div class="table-wrap" id="tableWrap" hidden>
      <table>
        <thead>
          <tr>
            <th data-k="colRun"></th>
            <th data-k="colSettings"></th>
            <th class="col-time" data-k="colTime"></th>
            <th data-k="colDist"></th>
            <th data-k="colHeight"></th>
            <th id="flightActions"></th>
          </tr>
        </thead>
        <tbody id="compareBody"></tbody>
      </table>
    </div>
    </section>
`;

const stage = document.querySelector<HTMLDivElement>('#stage')!;
const { createScene } = await import('./scene');
const scene = createScene(stage);
const chordMm = 58;

function inputsFromSliders(): ControlInputs {
  const inputs: ControlInputs = { ...DEFAULT_INPUTS, ceilingM: state.ceiling > 0 ? state.ceiling : null };
  for (const spec of SLIDERS) spec.toInputs(state.values[spec.id], inputs);
  return inputs;
}

function paintCeiling() {
  const sel = document.querySelector<HTMLSelectElement>('#ceiling')!;
  const options: Array<[number, string]> = [
    [0, t(state.lang, 'ceilingNone')],
    [7, t(state.lang, 'ceilingM', { m: 7 })],
    [9, t(state.lang, 'ceilingM', { m: 9 })],
    [12, t(state.lang, 'ceilingM', { m: 12 })],
  ];
  sel.innerHTML = options.map(([value, label]) => `<option value="${value}">${label}</option>`).join('');
  sel.value = String(state.ceiling);
  document.querySelector('#venueDiagramLabel')!.textContent = state.lang === 'zh' ? '查看场地图解' : 'View venue diagram';
  document.querySelector('#venueFigure')!.innerHTML = configVisual('ceiling', state.ceiling, state.lang);
}

function paintOptWhy() {
  const el = document.querySelector('#optWhy');
  if (!el) return;
  if (state.optimizeMode === 'aircraft') { el.textContent = ''; return; }
  const note = state.optNote;
  if (!note) {
    el.textContent = '';
    return;
  }
  const bank = `${note.bankDeg > 0 ? '+' : ''}${note.bankDeg.toFixed(0)}`;
  const bits = [
    t(state.lang, note.eased ? 'optWhyEase' : 'optWhyLong'),
    Math.abs(note.bankDeg) < 4 ? t(state.lang, 'optWhyLevel') : t(state.lang, 'optWhyBank', { bank }),
  ];
  if (note.ceilingHits > 0) bits.push(t(state.lang, 'optWhyCeil', { n: note.ceilingHits }));
  else if (note.stayedClear) bits.push(t(state.lang, 'optWhyClear'));
  el.textContent = bits.join(' ');
}

function infoValue(id: InfoId): number {
  if (id === 'ceiling') return state.ceiling;
  return state.values[id];
}

let guideKey = '';
function paintExplain() {
  const body = document.querySelector('#explainBody');
  if (!body) return;
  const key = `${state.lang}:${state.hot ?? 'none'}:${state.hot ? infoValue(state.hot) : ''}`;
  if (guideKey === key) return;
  guideKey = key;
  for (const row of document.querySelectorAll<HTMLElement>('[data-slider]')) {
    row.classList.toggle('is-hot', row.dataset.slider === state.hot);
  }
  document.querySelector<HTMLElement>('#explainer')!.classList.toggle('has-info', state.hot !== null);
  if (!state.hot) {
    body.innerHTML = `<p class="explain-idle">${t(state.lang, 'explainIdle')}</p>`;
    return;
  }
  const copy = infoCopy(state.lang, state.hot);
  const current = state.hot === 'ceiling' ? (state.ceiling ? state.ceiling + ' m' : t(state.lang, 'ceilingNone')) : SLIDERS.find(s => s.id === state.hot)!.format(infoValue(state.hot));
  body.innerHTML = `
    <div class="guide-title"><div><strong>${t(state.lang, state.hot)}</strong><small>${t(state.lang, `${state.hot}Term` as Key)}</small></div><span>${current}</span></div>
    <div class="explain-fig">${configVisual(state.hot, infoValue(state.hot), state.lang)}</div>
    <div class="guide-copy"><p class="guide-definition">${copy.what}</p><h3>${state.lang === 'zh' ? '对飞行的影响' : 'What changes in flight'}</h3><p>${copy.more}</p><h3>${state.lang === 'zh' ? '试一试' : 'Try this'}</h3><p>${copy.tip}</p></div>`;
}

function applyText() {
  document.documentElement.lang = state.lang;
  document.querySelector('#guideHeading')!.textContent = state.lang === 'zh' ? '配置图解' : 'Configuration guide';
  document.querySelector('#flightActions')!.textContent = state.lang === 'zh' ? '操作' : 'Actions';
  document.querySelector('#ceiling')!.setAttribute('aria-label', t(state.lang, 'ceiling'));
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
    const term = block.querySelector('.term');
    if (term) term.textContent = t(state.lang, `${spec.id}Term` as Key);
    const hint = t(state.lang, `${spec.id}Hint` as Key);
    block.querySelector('.hint')!.textContent = hint;
    const [low, high] = controlEnds(spec.id, state.lang);
    block.querySelector('.range-low')!.textContent = low;
    block.querySelector('.range-high')!.textContent = high;
    block.querySelector('.diagram-toggle')!.textContent = state.lang === 'zh' ? '查看图解' : 'View diagram';
    block.querySelector('.default-caption')!.textContent = (state.lang === 'zh' ? '默认 ' : 'Default ') + spec.format(spec.fromDefault(DEFAULT_INPUTS));
    block.title = hint;
    block.querySelector<HTMLButtonElement>('.icon-btn')!.setAttribute('aria-label', t(state.lang, 'resetOne'));
    block.querySelector<HTMLButtonElement>('.icon-btn')!.textContent = '↺';
  }
  const ceilingHint = document.querySelector('#ceilingHint');
  if (ceilingHint) ceilingHint.textContent = t(state.lang, 'ceilingHint');
  paintExplain();
  paintSketch();
  document.querySelector<HTMLButtonElement>('[data-cam="chase"]')!.textContent = t(state.lang, 'chase');
  document.querySelector<HTMLButtonElement>('[data-cam="side"]')!.textContent = t(state.lang, 'side');
  document.querySelector('#resetAll')!.textContent = state.lang === 'zh' ? '恢复全部默认值' : 'Reset all defaults';
  document.querySelector('#optimizationHint')!.textContent = state.lang === 'zh' ? '发射优化固定飞机参数；飞机优化固定发射与场地参数。' : 'Optimize launch keeps the aircraft fixed. Optimize aircraft keeps launch and venue fixed.';
  document.querySelector('#cancelOptimize')!.textContent = state.lang === 'zh' ? '取消搜索' : 'Cancel search';
  scene.setLanguage(state.lang);
  paintCeiling();
  paintLaunchButton();
  paintOptWhy();
  paintOptimizationStatus();
  paintTabs();
  paintCoach();
  paintLevel();
  paintReplay();
  for (const spec of SLIDERS) refreshSlider(spec.id);
  showPose(currentSample());
  paintResult();
  paintTable();
  paintChord();
}

function paintSketch() {
  const host = document.querySelector('#planeSketch');
  if (!host) return;
  const ac = buildAircraft(inputsFromSliders());
  const zh = state.lang === 'zh';
  host.innerHTML = `<div class="airframe-summary"><div><span>${zh ? '实际重心' : 'Actual CG'}</span><strong>${(ac.cgFraction*100).toFixed(1)}%</strong></div><div><span>${zh ? '静态裕度' : 'Static margin'}</span><strong>${(ac.staticMargin*100).toFixed(1)}%</strong></div></div>`;
}

function showHot(id: InfoId | null) {
  const changed = state.hot !== id;
  state.hot = id;
  paintExplain();
  if (changed) scene.highlight(id ? infoPart(id) : null);
}

function paintChord() {
  const cg = state.values.cg;
  const mark = document.querySelector<HTMLElement>('#cgMark')!;
  mark.style.left = `${cg}%`;
  const mm = ((cg / 100) * chordMm).toFixed(0);
  document.querySelector('#cgMm')!.textContent = `${t(state.lang, 'cgMark')} · ${t(state.lang, 'mmFromLe', { mm })} · ${t(state.lang, 'acMark')}`;
}

function paintTabs() {
  if (state.level === 'beginner' && state.tab === 'advanced') state.tab = 'aircraft';
  const panel = document.querySelector('.panel')!;
  for (const name of ['aircraft', 'launch', 'advanced', 'scene'] as const) {
    panel.classList.toggle(`show-${name}`, state.tab === name);
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-tab]')) {
    btn.hidden = state.level === 'beginner' && btn.dataset.tab === 'advanced';
    btn.setAttribute('aria-pressed', String(btn.dataset.tab === state.tab));
  }
}

function paintLaunchButton() {
  const btn = document.querySelector<HTMLButtonElement>('#launch')!;
  const opt = document.querySelector<HTMLButtonElement>('#optimize');
  btn.disabled = state.playing || state.optimizing;
  btn.textContent = state.playing ? t(state.lang, 'flying') : t(state.lang, 'launchBtn');
  for (const id of ['trimTest', 'repeat5']) {
    const extra = document.querySelector<HTMLButtonElement>(`#${id}`);
    if (extra) extra.disabled = state.playing || state.optimizing;
  }
  const aircraft = document.querySelector<HTMLButtonElement>('#optimizeAircraft')!;
  if (opt) {
    opt.disabled = state.playing || state.optimizing;
    opt.textContent = state.optimizing && state.optimizeMode === 'launch' ? t(state.lang, 'optimizing') : t(state.lang, 'optimize');
  }
  aircraft.disabled = state.playing || state.optimizing;
  aircraft.textContent = state.optimizing && state.optimizeMode === 'aircraft' ? t(state.lang, 'optimizing') : state.lang === 'zh' ? '优化飞机' : 'Optimize aircraft';
  document.querySelector<HTMLButtonElement>('#resetAll')!.disabled = state.playing || state.optimizing;
  document.querySelector<HTMLButtonElement>('#clear')!.disabled = state.optimizing;
  document.querySelector<HTMLButtonElement>('#cancelOptimize')!.hidden = !state.optimizing;
  for (const control of document.querySelectorAll<HTMLInputElement | HTMLButtonElement | HTMLSelectElement>('[data-input], [data-reset], #ceiling, #scatter, #level, [data-restore]')) control.disabled = state.optimizing;
}

function gf(newton: number): string {
  const g = (newton / 9.80665) * 1000;
  const abs = Math.abs(g);
  const digits = abs >= 20 ? 0 : 1;
  return `${g.toFixed(digits)} gf`;
}

function paintHud(sample: Sample | null) {
  const hud = document.querySelector<HTMLElement>('#hud')!;
  const ac = state.flights[state.active]?.result.aircraft ?? buildAircraft(inputsFromSliders());
  const weight = (ac.mass * 1000).toFixed(1);
  if (!sample) {
    hud.innerHTML = '';
    delete hud.dataset.renderKey;
    return;
  }
  const rows: [string, string, string?][] = [
    [t(state.lang, 'speed'), `${sample.speed.toFixed(1)} m/s`],
    [t(state.lang, 'aoa'), `${((sample.alphaWing * 180) / Math.PI).toFixed(1)}°`],
    [t(state.lang, 'alt'), `${Math.max(0, sample.altitude).toFixed(1)} m`],
    [t(state.lang, 'lift'), gf(sample.lift), `${sample.lift.toFixed(2)} N`],
    [t(state.lang, 'drag'), gf(sample.drag), `${sample.drag.toFixed(2)} N`],
  ];
  const markup = rows
    .map(
      ([name, value, extra]) =>
        `<div><span>${name}</span><b>${value}</b>${extra ? `<small>${extra}</small>` : ''}</div>`,
    )
    .join('') + `<div><span>${t(state.lang, 'weight', { g: weight })}</span></div>`;
  if (hud.dataset.renderKey !== markup) {
    hud.innerHTML = markup;
    hud.dataset.renderKey = markup;
  }
}

function tone(id: DiagnosisId): string {
  if (id === 'good' || id === 'turn' || id === 'longLoop') return 'good';
  if (id === 'stall' || id === 'porpoise' || id === 'short') return 'warn';
  return 'bad';
}

function hintKey(result: SimResult): Key {
  if (result.diagnosis.id === 'longLoop') {
    return result.diagnosis.loopCount > 1 ? 'hintLongLoops' : 'hintLongLoop';
  }
  if (result.diagnosis.id === 'good' && result.diagnosis.stallTime > 0.2) return 'hintGoodMush';
  const map: Record<DiagnosisId, Key> = {
    good: 'hintGood',
    turn: 'hintTurn',
    spiral: 'hintSpiral',
    loop: 'hintLoop',
    longLoop: 'hintLongLoop',
    stall: 'hintStall',
    porpoise: 'hintPorpoise',
    dive: 'hintDive',
    short: 'hintShort',
  };
  return map[result.diagnosis.id];
}

function hintText(result: SimResult): string {
  const end = result.samples[result.samples.length - 1];
  const side = end && end.east < 0 ? t(state.lang, 'sideLeft') : t(state.lang, 'sideRight');
  return t(state.lang, hintKey(result), { side });
}

function paintResult() {
  const box = document.querySelector<HTMLDivElement>('#result')!;
  const flight = state.flights[state.active];
  if (!flight || state.playing || !state.resultOpen) {
    box.hidden = true;
    return;
  }
  const r = flight.result;
  box.hidden = false;
  box.className = `result ${tone(r.diagnosis.id)}`;
  const timeText = r.stillAirborne
    ? t(state.lang, 'stillAirborneTime', { n: Math.round(MAX_TIME) })
    : `${r.flightTime.toFixed(1)} s`;
  const flags = [
    r.stillAirborne ? `<p class="flag">${t(state.lang, 'stillAirborne', { n: Math.round(MAX_TIME) })}</p>` : '',
    r.ceilingHits > 0 ? `<p class="flag">${t(state.lang, 'ceilingHit', { n: r.ceilingHits })}</p>` : '',
    r.wallHits > 0 ? `<p class="flag">${t(state.lang, 'wallHit', { n: r.wallHits })}</p>` : '',
  ].join('');
  box.innerHTML = `
    <button class="dismiss" type="button" data-dismiss="result">${t(state.lang, 'hideResult')}</button>
    <div class="stats">
      <div class="stat-time"><span>${t(state.lang, 'time')}</span><b>${timeText}</b></div>
      <div><span>${t(state.lang, 'distance')}</span><b>${r.distance.toFixed(1)} m</b></div>
      <div><span>${t(state.lang, 'height')}</span><b>${r.maxHeight.toFixed(1)} m</b></div>
      <div><span>${t(state.lang, 'launchSpeed')}</span><b>${r.launchSpeed.toFixed(1)} m/s</b></div>
    </div>
    ${flags}
    <p>${adviceText(r)}</p>
    <p>${whyText(r)}</p>
    ${flight.handToss ? '' : `<p>${hintText(r)}</p>`}
  `;
}

function signed(value: number, digits: number, suffix: string): string {
  const text = value.toFixed(digits);
  return `${value > 0 ? '+' : ''}${text}${suffix}`;
}

const STORE_KEY = 'glider-lab';

function saveSettings() {
  localStorage.setItem(
    STORE_KEY,
    JSON.stringify({
      values: state.values,
      ceiling: state.ceiling,
      level: state.level,
      scoreN: state.scoreN,
      scatter: state.scatter,
      hint: state.hintDismissed,
    }),
  );
}

function loadSettings() {
  let savedCam: string | null = localStorage.getItem('glider-cam');
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (raw) {
      const data = JSON.parse(raw) as {
        values?: Partial<Record<SliderSpec['id'], number>>;
        ceiling?: number;
        level?: string;
        scoreN?: number;
        scatter?: boolean;
        hint?: boolean;
        cam?: unknown;
        camera?: unknown;
      };
      if (data.values) {
        for (const spec of SLIDERS) {
          const value = data.values[spec.id];
          if (typeof value === 'number' && value >= spec.min && value <= spec.max) state.values[spec.id] = value;
        }
      }
      if (data.ceiling === 0 || data.ceiling === 7 || data.ceiling === 9 || data.ceiling === 12) state.ceiling = data.ceiling;
      if (data.level === 'beginner' || data.level === 'advanced') state.level = data.level;
      if (typeof data.scoreN === 'number') state.scoreN = Math.min(6, Math.max(1, Math.round(data.scoreN)));
      if (typeof data.scatter === 'boolean') state.scatter = data.scatter;
      if (data.hint === true) state.hintDismissed = true;
      if (typeof data.cam === 'string') savedCam = data.cam;
      else if (typeof data.camera === 'string') savedCam = data.camera;
    }
  } catch {
    /* keep defaults */
  }
  state.cam = cameraMode(savedCam);
}

function paintLevel() {
  document.querySelector('.panel')!.classList.toggle('beginner', state.level === 'beginner');
  const card = document.querySelector<HTMLElement>('#tryCard')!;
  card.hidden = state.hintDismissed;
  const level = document.querySelector('#level')!;
  level.textContent = t(state.lang, state.level === 'beginner' ? 'beginner' : 'advanced');
  for (const spec of SLIDERS) {
    const tick = document.querySelector<HTMLElement>(`[data-tick="${spec.id}"]`);
    if (!tick) continue;
    const pct = ((spec.fromDefault(DEFAULT_INPUTS) - spec.min) / (spec.max - spec.min)) * 100;
    tick.style.left = `${pct}%`;
  }
}

function paintReplay() {
  const bar = document.querySelector<HTMLElement>('#replay')!;
  const flight = state.flights[state.active];
  if (bar.hidden !== !flight) bar.hidden = !flight;
  if (flight) {
    const key = flight.n + state.lang;
    if (bar.dataset.profile !== key) {
      drawProfile(flight.result, flight.n, state.lang);
      bar.dataset.profile = key;
    }
    const clock = document.querySelector<HTMLOutputElement>('#replayTime')!;
    const time = `${state.playT.toFixed(2)} / ${flight.result.flightTime.toFixed(2)} s`;
    if (clock.textContent !== time) clock.textContent = time;
  }
  const button = document.querySelector('#playPause')!;
  const label = state.playing ? t(state.lang, 'pause') : t(state.lang, 'play');
  if (button.textContent !== label) button.textContent = label;
  for (const rate of document.querySelectorAll<HTMLButtonElement>('[data-rate]')) {
    const pressed = String(Number(rate.dataset.rate) === state.rate);
    if (rate.getAttribute('aria-pressed') !== pressed) rate.setAttribute('aria-pressed', pressed);
  }
  const scrub = document.querySelector<HTMLInputElement>('#scrub');
  if (flight && scrub) {
    const max = Math.max(flight.result.flightTime, 0.01);
    const value = String(Math.round((1000 * Math.min(state.playT, max)) / max));
    document.querySelector<HTMLElement>('#cursor')!.style.left = Number(value) / 10 + '%';
    if (scrub.value !== value) scrub.value = value;
    const label = t(state.lang, 'scrub');
    const valueText = `${state.playT.toFixed(2)} s`;
    if (scrub.getAttribute('aria-label') !== label) scrub.setAttribute('aria-label', label);
    if (scrub.getAttribute('aria-valuetext') !== valueText) scrub.setAttribute('aria-valuetext', valueText);
  }
  for (const btn of document.querySelectorAll<HTMLButtonElement>('[data-sort]')) {
    const pressed = String(btn.dataset.sort === state.sort);
    if (btn.getAttribute('aria-pressed') !== pressed) btn.setAttribute('aria-pressed', pressed);
  }
}

function orderedFlights(): Flight[] {
  const rows = [...state.flights];
  if (state.sort === 'time') rows.sort((a, b) => b.result.flightTime - a.result.flightTime);
  if (state.sort === 'dist') rows.sort((a, b) => b.result.distance - a.result.distance);
  if (state.sort === 'height') rows.sort((a, b) => b.result.maxHeight - a.result.maxHeight);
  return rows;
}

function settingsCell(inputs: ControlInputs): string {
  const cg = (inputs.cgFraction * 100).toFixed(0);
  const dec = (inputs.decalage / DEG).toFixed(1);
  const tail = signed((inputs.tailHeight ?? 0) * 1000, 0, '');
  const rudder = signed((inputs.rudder ?? DEFAULT_INPUTS.rudder!) / DEG, 1, '°');
  const dihedral = ((inputs.dihedral ?? DEFAULT_INPUTS.dihedral!) / DEG).toFixed(0);
  const ang = (inputs.launchAngle / DEG).toFixed(0);
  const stretch = (inputs.stretch * 100).toFixed(0);
  const bank = signed((inputs.bankAngle ?? 0) / DEG, 0, '°');
  const ceiling = inputs.ceilingM && inputs.ceilingM > 0 ? `${inputs.ceilingM} m` : t(state.lang, 'ceilingNone');
  const row = (label: string, value: string) => `<dt>${label}</dt><dd>${value}</dd>`;
  return `<details><summary>${cg}% · ${dec}° · ${ang}° · ${stretch} cm</summary><dl>
    ${row(t(state.lang, 'cg'), `${cg}%`)}
    ${row(t(state.lang, 'decalage'), `${dec}°`)}
    ${row(t(state.lang, 'tail'), `${tail} mm`)}
    ${row(t(state.lang, 'rudder'), rudder)}
    ${row(t(state.lang, 'dihedral'), `${dihedral}°`)}
    ${row(t(state.lang, 'launch'), `${ang}°`)}
    ${row(t(state.lang, 'stretch'), `${stretch} cm`)}
    ${row(t(state.lang, 'bank'), bank)}
    ${row(t(state.lang, 'ceiling'), ceiling)}
    ${row(t(state.lang, 'stab'), signed((inputs.stabTilt ?? 0) / DEG, 1, '°'))}
    ${row(t(state.lang, 'warp'), signed((inputs.wingWarp ?? 0) / DEG, 1, '°'))}
    ${row(t(state.lang, 'wingInc'), `${((inputs.wingIncidence ?? inputs.decalage) / DEG).toFixed(1)}°`)}
    ${row(t(state.lang, 'ballast'), `${((inputs.ballast ?? 0) * 1000).toFixed(1)} g`)}
    ${row(t(state.lang, 'tailArm'), `${((inputs.tailArmScale ?? 1) * 100).toFixed(0)}%`)}
    ${row(t(state.lang, 'tailArea'), `${((inputs.tailAreaScale ?? 1) * 100).toFixed(0)}%`)}
  </dl></details>`;
}

function paintTable() {
  const empty = document.querySelector<HTMLElement>('#empty')!;
  const wrap = document.querySelector<HTMLElement>('#tableWrap')!;
  const body = document.querySelector('#compareBody')!;
  empty.hidden = state.flights.length > 0;
  empty.textContent = state.flights.length ? '' : t(state.lang, 'empty');
  wrap.hidden = state.flights.length === 0;
  const showing = document.querySelector<HTMLElement>('#showing')!;
  showing.hidden = state.dropped === 0;
  showing.textContent = state.dropped ? t(state.lang, 'showingLatest', { n: state.flights.length }) : '';
  const best = state.flights.reduce((m, f) => Math.max(m, f.result.flightTime), 0);
  const active = state.flights[state.active];
  body.innerHTML = orderedFlights()
    .map((f) => {
      const r = f.result;
      const isBest = state.flights.length > 0 && Math.abs(r.flightTime - best) < 0.05;
      const timeCell = r.stillAirborne ? `&gt;${Math.round(MAX_TIME)}` : r.flightTime.toFixed(1);
      return `<tr class="${isBest ? 'best' : ''} ${active === f ? 'active' : ''}" data-n="${f.n}">
        <td class="run"><button type="button" data-replay="${f.n}" aria-label="${t(state.lang, 'play')} #${f.n}"><i class="swatch" style="background:${f.color}"></i>${f.n} ▷</button>${f.optimized ? `<em class="opt-tag">${f.optimizationMode === 'aircraft' ? (state.lang === 'zh' ? '飞机优化' : 'Aircraft optimized') : (state.lang === 'zh' ? '发射优化' : 'Launch optimized')}</em>` : ''}${f.handToss ? `<em class="opt-tag">${t(state.lang, 'trimTag')}</em>` : ''}</td>
        <td class="settings">${settingsCell(f.inputs)}</td>
        <td class="time">${timeCell}<small>s</small>${isBest ? `<em>${t(state.lang, 'bestTime')}</em>` : ''}</td>
        <td>${r.distance.toFixed(1)}</td>
        <td>${r.maxHeight.toFixed(1)}</td>
        <td class="row-actions"><button type="button" data-restore="${f.n}">${t(state.lang, 'restore')}</button><button type="button" data-delete="${f.n}">${t(state.lang, 'deleteRow')}</button></td>
      </tr>`;
    })
    .join('');
  const row = wrap.querySelector('tbody tr');
  const head = wrap.querySelector('thead');
  if (row && head) {
    const rowH = Math.max(...[...wrap.querySelectorAll('tbody tr')].map((tr) => tr.getBoundingClientRect().height));
    wrap.style.maxHeight = `${Math.ceil(head.getBoundingClientRect().height + rowH * 10 + 2)}px`;
  }
}

function currentSample(): Sample {
  const flight = state.flights[state.active];
  if (!flight) return previewLaunch(inputsFromSliders());
  return sampleAt(flight.result.samples, state.playT);
}

function sampleIndex(samples: Sample[], time: number) {
  let lo = 0;
  let hi = samples.length;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (samples[mid]!.t <= time) lo = mid;
    else hi = mid;
  }
  return lo;
}

function sampleAt(samples: Sample[], time: number, lo = sampleIndex(samples, time)): Sample {
  if (lo === samples.length - 1 || time <= samples[lo]!.t) return samples[lo]!;
  const a = samples[lo]!;
  const b = samples[lo + 1]!;
  const u = (time - a.t) / Math.max(b.t - a.t, 1e-6);
  return {
    ...a,
    t: time,
    north: a.north + (b.north - a.north) * u,
    east: a.east + (b.east - a.east) * u,
    altitude: a.altitude + (b.altitude - a.altitude) * u,
    climbRate: a.climbRate + (b.climbRate - a.climbRate) * u,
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
  const vertical = document.querySelector('#vertical')!;
  const rate = Math.abs(sample.climbRate) < 0.05 ? 0 : sample.climbRate;
  const text = t(state.lang, 'vertical') + ' ' + signed(rate, 1, ' m/s');
  if (vertical.textContent !== text) vertical.textContent = text;
}

function syncGliderMesh(ac = buildAircraft(inputsFromSliders())) {
  scene.rebuildGlider({
    span: ac.span,
    chord: ac.chord,
    cgFraction: ac.cgFraction,
    decalage: ac.decalage,
    tailX: ac.tailR.x,
    tailSpan: ac.htail.span,
    tailChord: ac.htail.chord,
    dihedral: ac.dihedral,
    tailHeight: ac.tailHeight,
    rudder: ac.rudder,
    wingIncidence: ac.wingIncidence,
    stabTilt: ac.stabTilt,
    wingWarp: ac.wingWarp,
  });
}

function sliderHtml(spec: SliderSpec): string {
  const extra =
    spec.id === 'cg'
      ? '<p class="readout" id="marginReadout"></p>'
      : spec.id === 'rudder'
        ? '<p class="readout" id="rudderReadout"></p>'
        : '';
  return `
    <div class="slider" data-slider="${spec.id}">
      <header>
        <span class="name"><strong></strong><span class="term"></span></span>
        <span class="val" data-val="${spec.id}"></span>
        <button class="icon-btn" type="button" data-reset="${spec.id}"></button>
      </header>
      <p class="hint"></p>
      <div class="range">
        <input type="range" min="${spec.min}" max="${spec.max}" step="${spec.step}" value="${state.values[spec.id]}" data-input="${spec.id}" />
        <i class="tick" data-tick="${spec.id}"></i>
      </div>
      <div class="range-endpoints"><span class="range-low"></span><span class="range-high"></span></div>
      <div class="control-meta"><span class="default-caption"></span></div>
      ${extra}
      <details class="control-diagram"${spec.id === 'launch' ? ' open' : ''}><summary class="diagram-toggle"></summary><div class="inline-figure"></div></details>
    </div>`;
}

function buildSliders() {
  for (const group of ['aircraft', 'launch', 'advanced'] as const) {
    const host = document.querySelector(`#sliders-${group}`)!;
    host.innerHTML = SLIDERS.filter((spec) => spec.group === group).map(sliderHtml).join('');
  }
  for (const spec of SLIDERS) refreshSlider(spec.id);
}

function colorFor(id: number): string {
  const hue = Math.round((id * 137.508) % 360);
  return `hsl(${hue} 68% 36%)`;
}

function paintDesign() {
  const ac = buildAircraft(inputsFromSliders());
  const mass = document.querySelector('#massReadout');
  if (mass) {
    mass.textContent = t(state.lang, 'massLine', {
      total: (ac.mass * 1000).toFixed(1),
      airframe: '6.5',
      ballast: (ac.ballast * 1000).toFixed(1),
    });
  }
  const design = document.querySelector('#designReadout');
  if (design) {
    design.textContent = [
      t(state.lang, 'cgShift', { base: (ac.airframeCg * 100).toFixed(1), cg: (ac.cgFraction * 100).toFixed(1) }),
      t(state.lang, 'marginLabel', { n: (ac.staticMargin * 100).toFixed(1) }),
      t(state.lang, 'tailVolume', { vh: ac.tailVolume.toFixed(2) }),
    ].join(' · ');
  }
}

function paintMargin() {
  const el = document.querySelector<HTMLElement>('#marginReadout');
  if (!el) return;
  const ac = buildAircraft(inputsFromSliders());
  const margin = ac.staticMargin * 100;
  const n = margin.toFixed(1);
  paintDesign();
  const label = t(state.lang, 'marginLabel', { n });
  if (margin < 0) {
    el.className = 'readout bad';
    el.textContent = `${label} · ${t(state.lang, 'marginNeg')}`;
  } else if (margin < 5) {
    el.className = 'readout warn';
    el.textContent = `${label} · ${t(state.lang, 'marginNear')}`;
  } else {
    el.className = 'readout';
    el.textContent = label;
  }
}

function paintRudder() {
  const el = document.querySelector<HTMLElement>('#rudderReadout');
  if (!el) return;
  const turn = circleEstimate((state.values.rudder ?? 0) * DEG);
  el.className = 'readout';
  if (turn.direction === 'straight' || turn.radiusM === null) {
    el.textContent = t(state.lang, 'turnStraight');
  } else if (turn.direction === 'right') {
    el.textContent = t(state.lang, 'turnRight', { r: turn.radiusM.toFixed(0) });
  } else {
    el.textContent = t(state.lang, 'turnLeft', { r: turn.radiusM.toFixed(0) });
  }
}

function refreshSlider(id: SliderSpec['id']) {
  const spec = SLIDERS.find((s) => s.id === id)!;
  const input = document.querySelector<HTMLInputElement>(`[data-input="${id}"]`);
  if (!input) return;
  input.value = String(state.values[id]);
  const text = spec.format(state.values[id]);
  document.querySelector(`[data-val="${id}"]`)!.textContent = text;
  input.setAttribute('aria-label', t(state.lang, spec.id));
  input.setAttribute('aria-valuemin', String(spec.min));
  input.setAttribute('aria-valuemax', String(spec.max));
  input.setAttribute('aria-valuenow', String(state.values[id]));
  input.setAttribute('aria-valuetext', text);
  const inline = input.closest('.slider')?.querySelector<HTMLElement>('.inline-figure');
  if (inline && inline.closest('details')?.open) {
    const key = `${state.lang}:${state.values[id]}`;
    if (inline.dataset.renderKey !== key) {
      inline.innerHTML = configVisual(id, state.values[id], state.lang);
      inline.dataset.renderKey = key;
    }
  }
  if (id === 'dihedral') input.title = t(state.lang, 'dihedralHint');
  if (id === 'cg') paintMargin();
  if (id === 'rudder') paintRudder();
  if (state.hot === id) paintExplain();
  paintSketch();
}

function onSlider(id: SliderSpec['id'], value: number) {
  state.values[id] = value;
  refreshSlider(id);
  if (INFO_IDS.includes(id as InfoId) && state.hot !== id) showHot(id as InfoId);
  saveSettings();
  if (id === 'cg') paintChord();
  if (!state.playing) previewSettings(!['launch', 'bank', 'stretch'].includes(id));
}

// Leave a paused replay when editing. A running replay always shows its
// recorded aircraft and venue, even while setting up the next launch.
function previewSettings(rebuild = true) {
  const flight = state.flights[state.active];
  if (flight) {
    scene.setTrail(flight.n, flight.color, flight.points, flight.points.length);
    scene.emphasize(null);
    state.active = -1;
    paintReplay();
    paintResult();
    paintTable();
  }
  if (rebuild || flight) syncGliderMesh();
  scene.setVenue(state.ceiling || null);
  scene.setChaseWide(false);
  showPose(previewLaunch(inputsFromSliders()));
  scene.snapCamera();
}

let optimizeWorker: Worker | null = null;
let optimizeError = '';
function paintOptimizationStatus() {
  const box = document.querySelector<HTMLElement>('#optProgress')!;
  const fill = document.querySelector<HTMLElement>('#optFill')!;
  const status = document.querySelector('#optText')!;
  const zh = state.lang === 'zh';
  const p = state.optProgress;
  box.hidden = state.optStatus === '';
  if (box.hidden) return;
  const name = state.optimizeMode === 'aircraft' ? (zh ? '飞机优化' : 'Aircraft search') : (zh ? '发射优化' : 'Launch search');
  const pct = state.optStatus === 'done' ? 100 : p ? Math.min(99, Math.round(100*p.done/Math.max(p.total,1))) : 0;
  fill.style.width = pct + '%';
  if (state.optStatus === 'error') status.textContent = (zh ? '搜索失败：' : 'Search failed: ') + optimizeError;
  else if (state.optStatus === 'cancelled') status.textContent = zh ? '已取消，原参数不变。' : 'Cancelled. Settings unchanged.';
  else if (state.optStatus === 'done') status.textContent = zh ? name + '完成 · 最佳试飞 ' + (p?.bestTime ?? 0).toFixed(1) + ' s' : name + ' complete · selected flight ' + (p?.bestTime ?? 0).toFixed(1) + ' s';
  else status.textContent = p ? name + ' · ' + p.done + (zh ? ' 次试飞 · 当前最佳 ' : ' trials · selected time ') + p.bestTime.toFixed(1) + ' s' : name + (zh ? ' · 正在开始…' : ' · starting…');
  if (state.optStatus === 'running' && state.optimizeMode === 'aircraft') {
    document.querySelector('#optWhy')!.textContent = zh ? '固定发射仰角、拉伸、倾斜和场地。' : 'Launch angle, stretch, bank and venue remain fixed.';
  } else if (state.optStatus === 'done' && state.optimizeMode === 'aircraft' && p) {
    document.querySelector('#optWhy')!.textContent = (zh ? '重心 ' : 'CG ') + (p.best.cgFraction*100).toFixed(1) + '% · ' + (zh ? '安装角差 ' : 'Decalage ') + (p.best.decalage/DEG).toFixed(2) + '° · ' + (zh ? '含进阶参数，见进阶标签。' : 'See Advanced for all tuned settings.');
  } else if (state.optStatus !== 'done') document.querySelector('#optWhy')!.textContent = '';
  else paintOptWhy();
}
function showOptimizeProgress(progress: OptimizeProgress) {
  state.optProgress = progress;
  paintOptimizationStatus();
}
function applyOptima(inputs: ControlInputs, mode: OptimizeMode) {
  for (const spec of SLIDERS) {
    if ((mode === 'launch') === (spec.group === 'launch')) state.values[spec.id] = spec.fromDefault(inputs);
  }
  if (mode === 'aircraft') {
    state.level = 'advanced';
    paintLevel();
    paintTabs();
    showHot('cg');
  }
  for (const spec of SLIDERS) refreshSlider(spec.id);
  paintChord();
  syncGliderMesh();
  saveSettings();
  showPose(previewLaunch(inputsFromSliders()));
  scene.snapCamera();
}
function stopOptimization(status: 'cancelled' | 'error', message = '') {
  optimizeWorker?.terminate();
  optimizeWorker = null;
  state.optimizing = false;
  state.optStatus = status;
  optimizeError = message;
  paintLaunchButton();
  paintOptimizationStatus();
}
function startOptimize(mode: OptimizeMode = 'launch') {
  if (state.playing || state.optimizing) return;
  state.optimizeMode = mode;
  state.optimizing = true;
  state.optStatus = 'running';
  state.optProgress = null;
  state.optNote = null;
  state.tab = mode;
  paintTabs();
  paintLaunchButton();
  paintOptimizationStatus();
  let worker: Worker;
  try {
    worker = new Worker(new URL('./optimize-worker.ts', import.meta.url), { type: 'module' });
  } catch (error) {
    stopOptimization('error', String(error));
    return;
  }
  optimizeWorker = worker;
  worker.onerror = (event) => { if (optimizeWorker === worker) stopOptimization('error', event.message); };
  worker.onmessage = (event: MessageEvent<{ type: string; progress?: OptimizeProgress; result?: OptimizeResult; message?: string }>) => {
    if (optimizeWorker !== worker) return;
    const data = event.data;
    if (data.type === 'progress' && data.progress) showOptimizeProgress(data.progress);
    if (data.type === 'error') stopOptimization('error', data.message ?? '');
    if (data.type === 'done' && data.result) {
      worker.terminate();
      optimizeWorker = null;
      state.optimizing = false;
      state.optStatus = 'done';
      applyOptima(data.result.inputs, mode);
      showOptimizeProgress({
        done: data.result.evaluations,
        total: data.result.evaluations,
        bestTime: data.result.flightTime,
        best: data.result.inputs,
      });
      paintLaunchButton();
      launch({ optimized: true, optimizationMode: mode });
    }
  };
  worker.postMessage({ type: 'start', base: inputsFromSliders(), mode });
}

function adviceText(result: SimResult): string {
  const advice = trimAdvice(result);
  const cg = advice.cgPercent.toFixed(0);
  const dec = advice.decDeg.toFixed(1);
  const bank = advice.bankDeg.toFixed(0);
  if (advice.kind === 'stall') return t(state.lang, 'trimStall', { cg, dec });
  if (advice.kind === 'dive') return t(state.lang, 'trimDive', { cg, dec });
  if (advice.kind === 'spiral') return t(state.lang, 'trimSpiral', { bank });
  return t(state.lang, 'trimGood');
}

function whyText(result: SimResult): string {
  const cg = (result.inputs.cgFraction * 100).toFixed(0);
  const np = (result.aircraft.neutralPoint * 100).toFixed(0);
  const sm = (result.aircraft.staticMargin * 100).toFixed(0);
  const dec = (result.inputs.decalage / DEG).toFixed(1);
  if (result.aircraft.staticMargin < 0) return t(state.lang, 'whyUnstable', { cg, np });
  return t(state.lang, 'whyStable', { cg, np, sm, dec });
}

function paintCoach() {
  const flags = judgeChallenges(state.history);
  const items: Array<[keyof typeof flags, Key, Key]> = [
    ['straight', 'chStraight', 'chHintStraight'],
    ['right', 'chRight', 'chHintRight'],
    ['ceiling', 'chCeiling', 'chHintCeiling'],
    ['ten', 'chTen', 'chHintTen'],
    ['consistent', 'chConsistent', 'chHintConsistent'],
  ];
  document.querySelector('#challengeList')!.innerHTML = items
    .map(([id, label, hint]) => {
      const ok = flags[id];
      return `<li class="badge" title="${t(state.lang, hint)}"><header><span>${t(state.lang, label)}</span><b class="${ok ? 'pass' : 'fail'}">${t(state.lang, ok ? 'pass' : 'notYet')}</b></header></li>`;
    })
    .join('');
  const score = eventScore(state.attemptTimes, state.scoreN);
  document.querySelector('#scoreLine')!.textContent = t(state.lang, 'scoreLine', {
    n: state.attemptTimes.length,
    score: score.toFixed(1),
  });
  const box = document.querySelector<HTMLInputElement>('#scoreN');
  if (box && document.activeElement !== box) box.value = String(state.scoreN);
  const scatter = document.querySelector<HTMLInputElement>('#scatter');
  if (scatter) scatter.checked = state.scatter;
  const summary = state.repeatSummary;
  document.querySelector('#repeatStats')!.textContent = summary
    ? t(state.lang, 'repeatStats', { mean: summary.mean.toFixed(1), spread: summary.spread.toFixed(1) })
    : '';
}

function rememberFlight(inputs: ControlInputs, nominal: ControlInputs, options?: { optimized?: boolean; optimizationMode?: OptimizeMode; handToss?: boolean; scattered?: boolean }): Flight {
  const result = simulate(inputs, { handToss: options?.handToss });
  if (options?.optimized && options.optimizationMode !== 'aircraft') {
    state.optNote = describeOptimum(inputs, result);
    paintOptWhy();
  }
  const n = state.nextId++;
  const flight: Flight = {
    n,
    color: colorFor(n),
    inputs,
    result,
    points: result.samples.map((s) => ({ north: s.north, east: s.east, alt: s.altitude })),
    optimized: options?.optimized,
    optimizationMode: options?.optimizationMode,
    handToss: options?.handToss,
    nominalKey: settingsKey(nominal),
    scattered: options?.scattered === true,
  };
  state.history.push(flight);
  state.attemptTimes.push(result.flightTime);
  state.flights.push(flight);
  if (state.flights.length > 12) { // never keep fewer than 10; the table shows 10 before it scrolls
    state.flights.shift();
    state.dropped += 1;
    scene.clearTrails();
    for (const older of state.flights) scene.setTrail(older.n, older.color, older.points, older.points.length);
  }
  return flight;
}

function playFlight(flight: Flight) {
  state.active = state.flights.indexOf(flight);
  state.playT = 0;
  state.playing = true;
  state.resultOpen = true;
  scene.setChaseWide(false);
  for (const older of state.flights) {
    if (older !== flight) scene.setTrail(older.n, older.color, older.points, older.points.length);
  }
  scene.setTrail(flight.n, flight.color, flight.points, 1);
  scene.emphasize(flight.n);
  scene.setVenue(flight.inputs.ceilingM ?? null);
  syncGliderMesh(flight.result.aircraft);
  showPose(flight.result.samples[0]!);
  paintReplay();
  paintLaunchButton();
  paintTable();
  paintCoach();
  document.querySelector<HTMLDivElement>('#result')!.hidden = true;
}

function launch(options?: { optimized?: boolean; optimizationMode?: OptimizeMode; handToss?: boolean }) {
  if (state.playing || state.optimizing) return;
  const nominal = inputsFromSliders();
  const scattered = !options?.handToss && !options?.optimized && state.scatter;
  const inputs = scattered ? scatterInputs(nominal) : nominal;
  playFlight(rememberFlight(inputs, nominal, { ...options, scattered }));
}

function repeatFive() {
  if (state.playing || state.optimizing) return;
  const nominal = inputsFromSliders();
  const times: number[] = [];
  let last: Flight | null = null;
  for (let i = 0; i < 5; i++) {
    const inputs = scatterInputs(nominal);
    last = rememberFlight(inputs, nominal, { scattered: true });
    times.push(last.result.flightTime);
  }
  const mean = times.reduce((sum, time) => sum + time, 0) / times.length;
  const spread = Math.max(...times) - Math.min(...times);
  state.repeatSummary = { mean, spread };
  if (last) playFlight(last);
}

function finishPlayback() {
  state.playing = false;
  scene.setChaseWide(true);
  const flight = state.flights[state.active];
  if (flight) scene.setTrail(flight.n, flight.color, flight.points, flight.points.length);
  paintLaunchButton();
  paintResult();
  paintTable();
  paintCoach();
  paintReplay();
}

let last = performance.now();
let lastReplayPaint = 0;
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (state.playing) {
    const flight = state.flights[state.active];
    if (flight) {
      showFlightAt(flight, state.playT + dt * state.rate);
      if (state.playT >= flight.result.flightTime) finishPlayback();
    }
  }
  if (state.playing && now - lastReplayPaint >= 50) {
    paintReplay();
    lastReplayPaint = now;
  }
  scene.render();
  requestAnimationFrame(frame);
}

loadSettings();
scene.setCamera(state.cam);
buildSliders();
applyText();
scene.setVenue(state.ceiling > 0 ? state.ceiling : null);
syncGliderMesh();
showPose(previewLaunch(inputsFromSliders()));
scene.snapCamera();

document.querySelector('.panel')!.addEventListener('toggle', (event) => {
  const details = event.target as HTMLDetailsElement;
  if (!details.matches('details.control-diagram') || !details.open) return;
  const id = controlId(details);
  if (id && id !== 'ceiling') refreshSlider(id);
}, true);

document.querySelector('.panel')!.addEventListener('input', (event) => {
  const target = event.target as HTMLInputElement;
  const id = target.dataset.input as SliderSpec['id'] | undefined;
  if (!id) return;
  onSlider(id, Number(target.value));
});

function controlId(target: EventTarget | null): InfoId | null {
  const el = target as HTMLElement | null;
  if (!el?.closest) return null;
  const slider = el.closest<HTMLElement>('[data-slider]');
  const id = slider?.dataset.slider as InfoId | undefined;
  if (id && INFO_IDS.includes(id)) return id;
  if (el.closest('.ceiling')) return 'ceiling';
  return null;
}

document.querySelector('.panel')!.addEventListener('focusin', (event) => {
  const id = controlId(event.target);
  if (!id) return;
  // Keyboard navigation selects a control; ordinary mouse hover does not.
  if ((event.target as HTMLElement).matches(':focus-visible')) showHot(id);
});
document.addEventListener('pointerdown', (event) => {
  const target = event.target as HTMLElement;
  if (target.closest('[data-slider]') || target.closest('#explainer')) return;
  state.pinned = false;
});
document.querySelector('.panel')!.addEventListener('click', (event) => {
  const row = (event.target as HTMLElement).closest<HTMLElement>('[data-slider]');
  if (row?.dataset.slider && INFO_IDS.includes(row.dataset.slider as InfoId)) {
    showHot(row.dataset.slider as InfoId);
  }
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-reset]');
  if (!btn?.dataset.reset) return;
  const id = btn.dataset.reset as SliderSpec['id'];
  const spec = SLIDERS.find((s) => s.id === id)!;
  onSlider(id, spec.fromDefault(DEFAULT_INPUTS));
  paintChord();
});

document.querySelector('.tabs')!.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-tab]');
  if (!btn?.dataset.tab) return;
  const name = btn.dataset.tab;
  if (name !== 'aircraft' && name !== 'launch' && name !== 'advanced' && name !== 'scene') return;
  state.tab = name;
  state.pinned = false;
  paintTabs();
  const first = SLIDERS.find(s => s.group === name);
  if (first) showHot(first.id);
});
document.querySelector('#result')!.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest('[data-dismiss]');
  if (!btn) return;
  state.resultOpen = false;
  paintResult();
});
document.querySelector('#ceiling')!.addEventListener('change', (event) => {
  state.ceiling = Number((event.target as HTMLSelectElement).value);
  paintCeiling();
  showHot('ceiling');
  saveSettings();
  if (!state.playing) previewSettings(false);
});
function showFlightAt(flight: Flight, time: number) {
  state.playT = Math.max(0, Math.min(time, flight.result.flightTime));
  const index = sampleIndex(flight.result.samples, state.playT);
  showPose(sampleAt(flight.result.samples, state.playT, index));
  scene.setTrail(flight.n, flight.color, flight.points, index + 1);
}

function replayFlight(n: number) {
  const index = state.flights.findIndex((flight) => flight.n === n);
  if (index < 0 || state.optimizing) return;
  playFlight(state.flights[index]!);
  stage.scrollIntoView({ block: 'nearest' });
}

function restoreFlight(n: number) {
  if (state.optimizing) return;
  const flight = state.history.find((item) => item.n === n) ?? state.flights.find((item) => item.n === n);
  if (!flight) return;
  for (const spec of SLIDERS) {
    state.values[spec.id] = spec.fromDefault(flight.inputs);
  }
  state.ceiling = flight.inputs.ceilingM && flight.inputs.ceilingM > 0 ? flight.inputs.ceilingM : 0;
  for (const spec of SLIDERS) refreshSlider(spec.id);
  paintCeiling();
  paintChord();
  saveSettings();
  state.playing = false;
  previewSettings();
  paintLaunchButton();
}

function deleteFlight(n: number) {
  const activeId = state.flights[state.active]?.n;
  state.flights = state.flights.filter((flight) => flight.n !== n);
  state.active = state.flights.findIndex((flight) => flight.n === activeId);
  state.history = state.history.filter((flight) => flight.n !== n);
  state.attemptTimes = state.history.map((flight) => flight.result.flightTime);
  if (state.active < 0) {
    state.playing = false;
    previewSettings();
  }
  scene.clearTrails();
  for (const older of state.flights) scene.setTrail(older.n, older.color, older.points, older.points.length);
  const active = state.flights[state.active];
  scene.emphasize(active ? active.n : null);
  if (active) showFlightAt(active, state.playT);
  paintReplay();
  paintLaunchButton();
  paintTable();
  paintResult();
  paintCoach();
}

function csvText(): string {
  const header = ['n', 'time_s', 'distance_m', 'height_m', 'cg_pct', 'decalage_deg', 'tail_mm', 'rudder_deg', 'dihedral_deg', 'stab_tilt_deg', 'wing_warp_deg', 'wing_incidence_deg', 'ballast_g', 'tail_arm_pct', 'tail_area_pct', 'angle_deg', 'stretch_cm', 'bank_deg', 'ceiling_m'];
  const lines = state.flights.map((flight) => {
    const i = flight.inputs;
    const r = flight.result;
    return [
      flight.n,
      r.flightTime.toFixed(2),
      r.distance.toFixed(2),
      r.maxHeight.toFixed(2),
      (i.cgFraction * 100).toFixed(1),
      (i.decalage / DEG).toFixed(1),
      ((i.tailHeight ?? 0) * 1000).toFixed(0),
      ((i.rudder ?? 0) / DEG).toFixed(1),
      ((i.dihedral ?? 0) / DEG).toFixed(1),
      ((i.stabTilt ?? 0) / DEG).toFixed(1),
      ((i.wingWarp ?? 0) / DEG).toFixed(1),
      ((i.wingIncidence ?? i.decalage) / DEG).toFixed(1),
      ((i.ballast ?? 0) * 1000).toFixed(1),
      ((i.tailArmScale ?? 1) * 100).toFixed(0),
      ((i.tailAreaScale ?? 1) * 100).toFixed(0),
      (i.launchAngle / DEG).toFixed(1),
      (i.stretch * 100).toFixed(1),
      ((i.bankAngle ?? 0) / DEG).toFixed(1),
      i.ceilingM ?? 0,
    ].join(',');
  });
  return [header.join(','), ...lines].join('\n');
}

async function shareCsv(copy: boolean) {
  const text = csvText();
  if (copy && navigator.clipboard) {
    try {
      await navigator.clipboard.writeText(text);
      document.querySelector('#copyCsv')!.textContent = t(state.lang, 'copied');
      return;
    } catch {
      /* fall through to a download */
    }
  }
  const url = URL.createObjectURL(new Blob([text], { type: 'text/csv' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'glider-flights.csv';
  link.click();
  URL.revokeObjectURL(url);
}

document.querySelector('#launch')!.addEventListener('click', () => launch());
document.querySelector('#trimTest')!.addEventListener('click', () => launch({ handToss: true }));
document.querySelector('#repeat5')!.addEventListener('click', () => repeatFive());
document.querySelector('#scatter')!.addEventListener('change', (event) => {
  state.scatter = (event.target as HTMLInputElement).checked;
  saveSettings();
});
document.querySelector('#scoreN')!.addEventListener('change', (event) => {
  const n = Math.round(Number((event.target as HTMLInputElement).value));
  state.scoreN = Math.min(6, Math.max(1, Number.isFinite(n) ? n : 2));
  saveSettings();
  paintCoach();
});
document.querySelector('#level')!.addEventListener('click', () => {
  state.level = state.level === 'beginner' ? 'advanced' : 'beginner';
  saveSettings();
  paintLevel();
  paintTabs();
});
document.querySelector('#dismissTry')!.addEventListener('click', () => {
  state.hintDismissed = true;
  saveSettings();
  paintLevel();
});
document.querySelector('#playPause')!.addEventListener('click', () => {
  if (state.optimizing) return;
  const flight = state.flights[state.active];
  if (!flight) return;
  if (!state.playing && state.playT >= flight.result.flightTime) state.playT = 0;
  state.playing = !state.playing;
  if (state.playing) {
    scene.setChaseWide(false);
    paintResult();
  }
  paintReplay();
  paintLaunchButton();
});
document.querySelector('.replay')!.addEventListener('click', (event) => {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-rate]');
  if (!btn?.dataset.rate) return;
  state.rate = Number(btn.dataset.rate);
  paintReplay();
});
function seek(time: number) {
  const flight = state.flights[state.active];
  if (!flight || state.optimizing) return;
  state.playing = false;
  scene.setChaseWide(false);
  showFlightAt(flight, time);
  if (state.playT === flight.result.flightTime) paintResult();
  paintLaunchButton();
  paintReplay();
}
document.querySelector('#events')!.addEventListener('click', event => {
  const btn = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-time]');
  if (btn) seek(Number(btn.dataset.time));
});
document.querySelector('#scrub')!.addEventListener('input', (event) => {
  const flight = state.flights[state.active];
  if (flight) seek(Number((event.target as HTMLInputElement).value) / 1000 * flight.result.flightTime);
});
document.querySelector('.tools')!.addEventListener('click', (event) => {
  const sort = (event.target as HTMLElement).closest<HTMLButtonElement>('[data-sort]');
  if (!sort?.dataset.sort) return;
  state.sort = sort.dataset.sort as typeof state.sort;
  paintTable();
  paintReplay();
});
document.querySelector('#copyCsv')!.addEventListener('click', () => shareCsv(true));
document.querySelector('#exportCsv')!.addEventListener('click', () => shareCsv(false));
document.querySelector('#compareBody')!.addEventListener('click', (event) => {
  const target = event.target as HTMLElement;
  const replay = target.closest<HTMLElement>('[data-replay]');
  if (replay?.dataset.replay) {
    replayFlight(Number(replay.dataset.replay));
    return;
  }
  const restore = target.closest<HTMLElement>('[data-restore]');
  const remove = target.closest<HTMLElement>('[data-delete]');
  if (restore?.dataset.restore) {
    restoreFlight(Number(restore.dataset.restore));
    return;
  }
  if (remove?.dataset.delete) {
    deleteFlight(Number(remove.dataset.delete));
    return;
  }
  if (target.closest('details, button, a')) return;
  const row = target.closest<HTMLElement>('tr[data-n]');
  if (row?.dataset.n) replayFlight(Number(row.dataset.n));
});
document.querySelector('#optimize')!.addEventListener('click', () => startOptimize('launch'));
document.querySelector('#optimizeAircraft')!.addEventListener('click', () => startOptimize('aircraft'));
document.querySelector('#cancelOptimize')!.addEventListener('click', () => stopOptimization('cancelled'));
document.querySelector('#resetAll')!.addEventListener('click', () => {
  if (state.playing || state.optimizing) return;
  state.optStatus = '';
  state.optProgress = null;
  state.optNote = null;
  paintOptimizationStatus();
  state.ceiling = DEFAULT_INPUTS.ceilingM ?? 9;
  for (const spec of SLIDERS) state.values[spec.id] = spec.fromDefault(DEFAULT_INPUTS);
  for (const spec of SLIDERS) refreshSlider(spec.id);
  saveSettings();
  paintCeiling();
  paintExplain();
  paintChord();
  previewSettings();
});
document.querySelector('#clear')!.addEventListener('click', () => {
  if (state.flights.length && !window.confirm(state.lang === 'zh' ? '清空所有飞行记录？' : 'Clear all flight records?')) return;
  state.flights = [];
  state.history = [];
  state.attemptTimes = [];
  state.repeatSummary = null;
  state.dropped = 0;
  state.active = -1;
  state.playing = false;
  scene.clearTrails();
  scene.setChaseWide(false);
  paintLaunchButton();
  paintTable();
  paintResult();
  paintCoach();
  previewSettings();
  paintReplay();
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
  if (event.code === 'Escape') {
    state.pinned = false;
    showHot(null);
    return;
  }
  if (event.code !== 'Space' || event.repeat) return;
  const target = event.target as HTMLElement | null;
  const tag = target?.tagName;
  if (tag === 'BUTTON' || tag === 'SELECT' || tag === 'TEXTAREA') return;
  if (tag === 'INPUT' || target?.isContentEditable) return;
  event.preventDefault();
  launch();
});

new ResizeObserver(() => scene.resize()).observe(stage);
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-cam]')) {
  b.setAttribute('aria-pressed', String(b.dataset.cam === state.cam));
}

requestAnimationFrame(frame);
