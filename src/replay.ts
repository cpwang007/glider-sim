import { t, type Lang } from './i18n';
import { STALL_THRESHOLD } from './sim/diagnose';
import type { SimResult } from './sim/simulate';

export function milestones(result: SimResult) {
  const { samples } = result;
  const peak = samples.reduce((best, s) => s.altitude > best.altitude ? s : best);
  const release = samples[0]!.rubber && samples.find(s => !s.rubber);
  const stall = samples.find(s => s.stall > STALL_THRESHOLD);
  const events = [];
  if (release) events.push({ key: 'releaseEvent' as const, time: release.t });
  events.push({ key: 'peakEvent' as const, time: peak.t });
  if (stall) events.push({ key: 'stallEvent' as const, time: stall.t });
  const end = result.stillAirborne || !result.sane ? 'endEvent' : 'landEvent';
  events.push({ key: end, time: result.flightTime } as const);
  return events.sort((a, b) => a.time - b.time);
}

/** Draw once per run. The time cursor moves separately during playback. */
export function drawProfile(result: SimResult, n: number, lang: Lang) {
  const { samples, maxHeight, flightTime } = result;
  const top = Math.ceil(maxHeight) || 1;
  const x = (time: number) => (1000 * time / (flightTime || 1)).toFixed(2);
  const points = samples.map(s => x(s.t) + ',' + (60 - 56 * s.altitude / top).toFixed(2)).join(' ');
  const graph = document.querySelector('#altitudeGraph')!;
  graph.innerHTML = `
    <polygon points="0,60 ${points} 1000,60" fill="#c5eae4"/>
    <path d="M0 4H1000 M0 32H1000 M0 60H1000" stroke="#9ebfbf" stroke-dasharray="4 4" vector-effect="non-scaling-stroke"/>
    <polyline points="${points}" stroke="#0f766e" stroke-width="2" fill="none" vector-effect="non-scaling-stroke"/>`;
  document.querySelector('#profileTitle')!.textContent = t(lang, 'profile', { n });
  document.querySelector('#profileTop')!.textContent = String(top);
  document.querySelector('#events')!.innerHTML = milestones(result).map(({ key, time }) =>
    `<button type="button" data-time="${time}" class="${key}">${t(lang, key)} <b>${time.toFixed(2)} s</b></button>`
  ).join('');
}
