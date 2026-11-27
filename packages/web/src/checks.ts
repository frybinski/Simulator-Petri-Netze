import type { Finding, Net } from '@petri/model';
import { useCallback, useEffect, useRef, useState } from 'react';

/** The result of one check: its findings, or why it has none. Without an entry it is running or cancelled. */
export type CheckResults = Record<string, Finding[] | { error: string }>;

/**
 * Runs all registered checks on a net in a worker (NF-02), anew for every net. `cancel` ends the worker;
 * checks without a result are then cancelled.
 */
export function useChecks(net: Net | undefined) {
  const [results, setResults] = useState<CheckResults>({});
  const [running, setRunning] = useState(false);
  const [round, setRound] = useState(0);
  const worker = useRef<Worker>(undefined);
  const cancel = useCallback(() => {
    worker.current?.terminate();
    worker.current = undefined;
    setRunning(false);
  }, []);

  // biome-ignore lint/correctness/useExhaustiveDependencies: `round` asks for the same checks again
  useEffect(() => {
    setResults({});
    if (!net) return;
    const current = new Worker(new URL('./checks.worker.ts', import.meta.url), { type: 'module' });
    worker.current = current;
    setRunning(true);
    current.onmessage = ({ data }) =>
      data.done
        ? cancel()
        : setResults((known) => ({ ...known, [data.id]: data.findings ?? { error: data.error } }));
    current.onerror = cancel;
    current.postMessage(net);
    return cancel;
  }, [net, round, cancel]);

  return { results, running, cancel, again: () => setRound((n) => n + 1) };
}
