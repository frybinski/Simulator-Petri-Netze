import { allStreams } from '../streams.ts';

// The page calls this with the example files and returns the event streams it computed.
Object.assign(globalThis, { allStreams });
