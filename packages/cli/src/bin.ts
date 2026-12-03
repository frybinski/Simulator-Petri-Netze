import { main, prepare } from './main.ts';

await prepare();
process.exitCode = main(process.argv.slice(2));
