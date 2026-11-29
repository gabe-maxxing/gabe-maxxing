// js: Keep the existing consumer entry point and module imports working.
import { fileURLToPath } from 'node:url';
process.env.BRAIN_COUNCIL_BRIEF ||= fileURLToPath(new URL('./council.txt', import.meta.url));
await import('../engine/council/council.mjs');
