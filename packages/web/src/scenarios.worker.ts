import '@petri/kernel-pt';
import { figuresOfRuns } from '@petri/commands';
import wasm from '@petri/jsonnet/jsonnet.wasm?url';
import { prepareJsonKernel } from '@petri/kernel-json';
import { isJsonNet, type Net } from '@petri/model';
import type { Scenario } from '@petri/scenario';

/** What the page sends: the net, the scenarios already applied (base first), and the runs of each. */
export interface Job {
  net: Net;
  scenarios: Scenario[];
  runs: number;
}

// Many runs of all scenarios, off the main thread (NF-02). After each run it says how many are done; ending
// the worker cancels the rest.
self.onmessage = async ({ data: { net, scenarios, runs } }: MessageEvent<Job>) => {
  try {
    if (isJsonNet(net))
      await fetch(wasm)
        .then((response) => response.arrayBuffer())
        .then(prepareJsonKernel);
    let done = 0;
    const figures = scenarios.map((scenario) =>
      figuresOfRuns(net, scenario, runs, () =>
        self.postMessage({ done: ++done, of: scenarios.length * runs }),
      ),
    );
    self.postMessage({ figures });
  } catch (error) {
    self.postMessage({ error: (error as Error).message });
  }
};
