import { readFileSync } from 'node:fs';
import { score, lateChange } from './score.mjs';
const path = process.argv[2] || new URL('./trials.json', import.meta.url);
const trials = JSON.parse(readFileSync(path, 'utf8'));
console.table(score(trials));
console.log('Exploratory replay after approval', lateChange(trials));
