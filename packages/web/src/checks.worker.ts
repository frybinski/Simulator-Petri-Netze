import { checks } from '@petri/checks';
import wasm from '@petri/jsonnet/jsonnet.wasm?url';
import { prepareJsonKernel } from '@petri/kernel-json';
import { isJsonNet, type Net } from '@petri/model';

// The checks of a net, off the main thread (NF-02). Ending the worker cancels them.
self.onmessage = async ({ data: net }: MessageEvent<Net>) => {
  // The check of the inscriptions of a JSON net needs Jsonnet; without it that check says so.
  if (isJsonNet(net))
    await fetch(wasm)
      .then((response) => response.arrayBuffer())
      .then(prepareJsonKernel)
      .catch(() => undefined);
  for (const block of checks.all()) {
    try {
      self.postMessage({ id: block.id, findings: block.run(net, {} as never) });
    } catch (error) {
      self.postMessage({ id: block.id, error: (error as Error).message });
    }
  }
  self.postMessage({ done: true });
};
