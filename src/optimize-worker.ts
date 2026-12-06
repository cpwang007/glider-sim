import type { ControlInputs } from './sim/aircraft';
import { optimizeLaunch, type OptimizeProgress, type OptimizeResult } from './sim/optimize';

interface StartMessage {
  type: 'start';
  base: ControlInputs;
}

const ctx = self as unknown as {
  onmessage: ((event: MessageEvent<StartMessage>) => void) | null;
  postMessage: (message: unknown) => void;
};

ctx.onmessage = (event) => {
  if (event.data.type !== 'start') return;
  try {
    const result: OptimizeResult = optimizeLaunch(event.data.base, undefined, undefined, (progress: OptimizeProgress) => {
      ctx.postMessage({ type: 'progress', progress });
    });
    ctx.postMessage({ type: 'done', result });
  } catch (error) {
    ctx.postMessage({
      type: 'error',
      message: error instanceof Error ? error.message : String(error),
    });
  }
};
