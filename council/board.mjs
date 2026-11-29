// js: Keep the existing consumer entry point and module imports working.
import { pathToFileURL } from 'node:url';
import { main } from '../engine/council/board.mjs';
export * from '../engine/council/board.mjs';
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) await main();
