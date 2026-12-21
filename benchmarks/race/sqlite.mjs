import { mkdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { checkSimulation, runSQLite } from './replay.mjs';

const dir = resolve(process.env.BENCH_OUT || 'build/benchmark', 'race');
mkdirSync(dir, { recursive: true });
const { rows } = checkSimulation(readFileSync(new URL('./observations.txt', import.meta.url), 'utf8'));
const report = runSQLite(rows, dir);
console.log('SQLite', report.sqlite, 'pairs per condition', report.rounds);
console.table(report.results);
