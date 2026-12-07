import type { RunFigures } from '@petri/domainview';
import { useCallback, useRef, useState } from 'react';
import type { Job } from './scenarios.worker.ts';

/** How far the runs are: the ones done of all. */
export interface Progress {
  done: number;
  of: number;
}

/**
 * Runs many runs of scenarios in a worker (NF-02) and reports how far it is. `cancel` ends the worker and
 * nothing is reported. A new `start` ends the one before.
 */
export function useScenarioRuns() {
  const [progress, setProgress] = useState<Progress>();
  const worker = useRef<Worker>(undefined);
  const cancel = useCallback(() => {
    worker.current?.terminate();
    worker.current = undefined;
    setProgress(undefined);
  }, []);
  const start = useCallback(
    (job: Job, done: (figures: RunFigures[][]) => void, fail: (message: string) => void) => {
      cancel();
      const current = new Worker(new URL('./scenarios.worker.ts', import.meta.url), { type: 'module' });
      worker.current = current;
      setProgress({ done: 0, of: job.scenarios.length * job.runs });
      current.onmessage = ({ data }) => {
        if (data.figures || data.error) {
          cancel();
          if (data.figures) done(data.figures);
          else fail(data.error);
        } else setProgress(data);
      };
      current.onerror = (event) => {
        cancel();
        fail(event.message);
      };
      current.postMessage(job);
    },
    [cancel],
  );
  return { progress, start, cancel };
}
