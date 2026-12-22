import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { cases as original } from './cases.mjs';
import { extra } from './repair/cases.mjs';
import { holdout } from './feedback/holdout.mjs';
import { variants } from './variants.mjs';

const root = fileURLToPath(new URL('../', import.meta.url));
const app = join(root, 'implementations/rattle');
const home = resolve(process.env.VIGIL_HOME || join(homedir(), '.local/share/vigil-verified'));
const rt = join(home, 'upstream/rattle');
const bazel = join(home, 'bin/bazel');
const out = resolve(process.env.BENCH_OUT || join(root, 'build/benchmark'));
const read = (path) => readFileSync(join(root, path), 'utf8');
const tsOnly = process.argv.includes('--ts-only');
const libs = ['core', 'os', 'access', 'heap', 'global', 'alloc', 'std'];
const rustc = process.env.RUSTC || 'rustc';
const repair = process.argv.includes('--repair');
const feedback = process.argv.includes('--feedback');
if (feedback && tsOnly) throw Error('Feedback grading requires Rattle');
const cases = feedback ? [...original, ...extra, ...holdout] : repair ? [...original, ...extra] : original;
const rows = cases.flatMap(([name, , events]) =>
  events.map((e, i) => ({
    name,
    event: i + 1,
    expected: e.slice(3).join(' '),
  })),
);

function edit(source, change) {
  if (!change) return source;
  const [before, after] = change;
  assert.equal(source.split(before).length, 2, 'Expected exactly one match for ' + before);
  return source.replace(before, after);
}

// Compile one shared decision + ledger body. The timeout adapter makes an
// accidental write observable to the prover without changing the read-only API.
const shared =
  read('implementations/rattle/src/lib.rt') +
  '\n' +
  read('implementations/rattle/ledger/src/lib.rt')
    .split('// These cases')[0]
    .replace('budget::can_reserve', 'can_reserve') +
  `
#[total]
pub fn timeout(state: &mut Ledger, second: bool) -> u64
    ensures unchanged { state.new ≡ state.old }
    ensures first { second ≡ false → result ≡ state.old.a }
    ensures retry { second ≡ true → result ≡ state.old.b }
{
    let pending = state.on_timeout(second);
    pending
}
`;
const ts =
  read('examples/budget.ts').split('// Two distinct')[0] +
  read('benchmarks/ledger.ts').replace(/^import .*$/m, '');
const unannotated = (source) => source.replace(/^ *#\[total\]$|^    +(ensures|requires) .*$/gm, '');

function driver(isTS) {
  let s = isTS ? '\n' : '\nfn main() {\n';
  for (const [, limit, events] of cases) {
    s += isTS ? `{ const x = new Ledger(${limit}n);\n` : `{ let mut x = Ledger::new(${limit});\n`;
    for (const [op, id, n] of events) {
      const second = id === 'B';
      const expr = isTS
        ? `x.${op}('${id.toLowerCase()}'${op === 'timeout' ? '' : ', ' + n + 'n'})`
        : op === 'timeout'
          ? `timeout(&mut x, ${second})`
          : `x.${op}(${second}, ${n})`;
      s += isTS
        ? `console.log([${expr},x.spent,x.a,x.b].join(' '));\n`
        : `{ let answer = ${expr}; println!("{} {} {} {}", answer, x.spent, x.a, x.b); }\n`;
    }
    s += '}\n';
  }
  return isTS ? s : s + '}\n';
}

function run(cmd, args, cwd, log) {
  const result = spawnSync(cmd, args, {
    cwd,
    encoding: 'utf8',
    timeout: 600000,
    maxBuffer: 16 * 1024 * 1024,
  });
  writeFileSync(log, [result.stdout, result.stderr, result.error?.message].filter(Boolean).join('\n'));
  if (result.error || result.signal) throw Error('Infrastructure failure. See ' + log);
  return result;
}
function requireSuccess(result, log) {
  if (result.status !== 0) throw Error('Command failed. See ' + log);
  return result.stdout;
}

function score(stdout) {
  const lines = stdout.trimEnd().split('\n');
  assert.equal(lines.length, rows.length);
  const failures = [];
  for (const [i, { name, event, expected }] of rows.entries()) {
    const actual = lines[i];
    assert.match(actual, /^(true|false|\d+) \d+ \d+ \d+$/);
    if (actual !== expected && !failures.some((f) => f.name === name)) {
      failures.push({ name, event, expected, actual });
    }
  }
  return failures;
}

function execute(dir, lang, source, main = driver(lang === 'ts'), timing = {}) {
  const isTS = lang === 'ts';
  const file = join(dir, 'replay.' + lang);
  writeFileSync(file, source + main);
  const exe = join(dir, lang + '-replay');
  const log = file + '.build.log';
  const compileStart = performance.now();
  if (lang === 'rs') {
    requireSuccess(
      run(rustc, ['--edition=2021', '-C', 'overflow-checks=yes', file, '-o', exe], dir, log),
      log,
    );
  } else if (lang === 'rt') {
    requireSuccess(
      run(
        join(rt, 'build/rattle'),
        [
          'build',
          '--unproved',
          '--crate-name',
          'replay',
          '--output',
          exe,
          '--library-crates',
          libs.join(','),
          ...libs.map((c) => `${c}=bazel-bin/library/${c}/${c}.rti`),
          `replay=${file},core,std`,
        ],
        rt,
        log,
      ),
      log,
    );
  }
  timing.compileMs = Math.round(performance.now() - compileStart);
  const output = file + '.out';
  return requireSuccess(run(isTS ? process.execPath : exe, isTS ? [file] : [], dir, output), output);
}

function prove(dir, source, pkg) {
  writeFileSync(join(pkg, 'src/lib.rt'), source);
  writeFileSync(join(dir, 'checked.rt'), source);
  const log = join(dir, 'proof.log');
  const target = '//' + pkg.slice(app.length + 1) + ':experiment';
  const res = run(
    bazel,
    [
      'build',
      '--jobs=1',
      '--define',
      'checked=off',
      '--color=no',
      '--override_module=rattle=' + rt,
      target,
    ],
    app,
    log,
  );
  if (res.status === 0) return { verdict: 'accepted' };
  const diagnostics = res.stderr + res.stdout;
  const goals = [...diagnostics.matchAll(/^\s+goal ([^, ]+), line \d+/gm)].map((m) => m[1]);
  const witnesses = diagnostics.match(/the goal does not follow\./g) || [];
  if (
    res.status !== 1 ||
    !goals.length ||
    witnesses.length !== goals.length ||
    /^error: (?!.*has goals that its tactic doesn't prove)/m.test(diagnostics) ||
    !diagnostics.includes("has goals that its tactic doesn't prove")
  )
    throw Error('Inconclusive check. See ' + log);
  return { verdict: 'rejected', goals: [...new Set(goals)] };
}

mkdirSync(out, { recursive: true });
if (!tsOnly) {
  const log = join(out, 'runtime.log');
  requireSuccess(run(join(root, 'infrastructure/rattle'), ['runtime'], root, log), log);
}
const pkg = tsOnly ? null : mkdtempSync(join(app, 'vvbench_'));
const results = [];
try {
  if (pkg) {
    mkdirSync(join(pkg, 'src'));
    mkdirSync(join(pkg, 'proofs'));
    writeFileSync(join(pkg, 'proofs/Lib.antt'), read('implementations/rattle/proofs/Lib.antt'));
    writeFileSync(
      join(pkg, 'BUILD.bazel'),
      'load("@rattle//bazel:rules.bzl", "rattle_library")\nrattle_library(name="experiment")\n',
    );
  }
  if (process.argv.includes('--recovery')) {
    assert.ok(pkg, 'Recovery proof requires Rattle');
    const { replayRecovery } = await import('./recovery/replay.mjs');
    replayRecovery({ out, pkg, prove });
  } else if (process.argv.includes('--independent')) {
    assert.ok(pkg, 'Independent verification requires Rattle');
    const { replayIndependent } = await import('./independent/replay.mjs');
    replayIndependent({ out, pkg, execute, prove });
  } else if (process.argv.includes('--spec')) {
    assert.ok(pkg, 'Specification checks require Rattle');
    const { replaySpec } = await import('./spec/replay.mjs');
    replaySpec({out, pkg, execute, prove});
  } else if (process.argv.includes('--race')) {
    assert.ok(pkg, 'Race requires Rattle');
    const { replayRace } = await import('./race/replay.mjs');
    replayRace({out, pkg, unannotated, execute, prove, budget:read('implementations/rattle/src/lib.rt')});
  } else if (process.argv.includes('--engine')) {
    assert.ok(pkg, 'Engine requires Rattle');
    const { replayEngine } = await import('./engine/replay.mjs');
    replayEngine({out, pkg, unannotated, execute, prove, budget:read('implementations/rattle/src/lib.rt')});
  } else if (feedback) {
    const { replayFeedback } = await import('./feedback/replay.mjs');
    replayFeedback({ out, pkg, shared, unannotated, execute, score, prove });
  } else if (repair || process.argv.includes('--pilot')) {
    const { replayPilot } = await import('./pilot/replay.mjs');
    replayPilot({out, pkg, shared, unannotated, execute, score, prove, repair});
  } else runMutations();
} finally {
  if (pkg) rmSync(pkg, { recursive: true, force: true });
}

function runMutations() {
  for (const [name, tsChange, sharedChange] of variants) {
    const dir = join(out, name);
    mkdirSync(dir, { recursive: true });
    const code = edit(shared, sharedChange);
    const output = execute(dir, 'ts', edit(ts, tsChange));
    const failures = score(output);
    if (pkg) {
      const body = unannotated(code);
      const rust = body.replace('#[derive(Drop)]', '');
      assert.equal(execute(dir, 'rs', rust), output, name + ' Rust replay diverged');
      assert.equal(execute(dir, 'rt', body), output, name + ' Rattle replay diverged');
    }
    const proof = pkg ? prove(dir, code, pkg) : null;
    const demo = failures.some((f) => f.name === 'timeout-retry');
    results.push({ name, demo, failures, proof });
    console.log(name, 'demo=' + demo, 'failed scenarios=' + failures.length, proof?.verdict || '');
    if (name === 'baseline') {
      assert.deepEqual(failures, []);
      if (pkg) assert.equal(proof.verdict, 'accepted');
    }
  }
  const report = { cases: cases.length, events: rows.length, results };
  writeFileSync(
    join(out, tsOnly ? 'typescript.json' : 'results.json'),
    JSON.stringify(report, null, 2) + '\n',
  );
  const expected = JSON.parse(read('benchmarks/results.json'));
  if (tsOnly) for (const row of expected.results) row.proof = null;
  assert.deepEqual(report, expected, 'Results changed. Inspect the generated report in ' + out);
  const mutants = results.filter((r) => r.name !== 'baseline');
  console.log('Detected out of', mutants.length, 'mutations');
  console.log('Demo', mutants.filter((r) => r.demo).length);
  console.log('Full suite', mutants.filter((r) => r.failures.length).length);
  if (pkg) console.log('Proof check', mutants.filter((r) => r.proof.verdict === 'rejected').length);
}
