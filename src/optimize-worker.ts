import type { ControlInputs } from './sim/aircraft';
import { optimizeAircraft, optimizeLaunch, type OptimizeMode, type OptimizeProgress, type OptimizeResult } from './sim/optimize';

interface StartMessage {
  type: 'start';
  base: ControlInputs;
  mode?: OptimizeMode;
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<StartMessage>) => void) | null;
  postMessage: (message: unknown) => void;
};

ctx.onmessage = (event) => {
  if (event.data.type !== 'start') return;
  try {
    const onProgress = (progress: OptimizeProgress) => ctx.postMessage({ type: 'progress', progress });
    const result: OptimizeResult = event.data.mode === 'aircraft'
      ? optimizeAircraft(event.data.base, onProgress)
      : optimizeLaunch(event.data.base, undefined, undefined, onProgress);
    ctx.postMessage({ type: 'done', result });
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
