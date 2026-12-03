import { prepareJsonKernel } from '@petri/kernel-json';
import { allStreams } from '../streams.ts';

// The page loads Jsonnet from the bytes it is given, then calls `allStreams` with the example files and
// returns the event streams it computed.
Object.assign(globalThis, {
  allStreams,
  prepare: (base64: string) => prepareJsonKernel(Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))),
});
