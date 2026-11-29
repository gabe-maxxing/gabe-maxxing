// js: Run shared tests with the synthetic engine configuration.
import { fileURLToPath } from 'node:url';
process.env.BRAIN_CONFIG = fileURLToPath(new URL('../engine/brain.toml', import.meta.url));
await import('../engine/council/dispatch.test.mjs');
