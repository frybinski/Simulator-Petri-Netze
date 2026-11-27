import { checks } from '@petri/checks';
import type { Net } from '@petri/model';

// The checks of a net, off the main thread (NF-02). Ending the worker cancels them.
self.onmessage = ({ data: net }: MessageEvent<Net>) => {
  for (const block of checks.all()) {
    try {
      self.postMessage({ id: block.id, findings: block.run(net, {} as never) });
    } catch (error) {
      self.postMessage({ id: block.id, error: (error as Error).message });
    }
  }
  self.postMessage({ done: true });
};
