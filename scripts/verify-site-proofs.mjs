#!/usr/bin/env node
/**
 * Every proof the inventory claims is an exit that was actually reached, or this
 * says which claim is not.
 *
 * ## The claim this measures
 *
 * `golden-master/gate-sites.json` records, for each failure site, the test file that
 * proves it. Three rules in `gate-sites-are-proven.test.ts` read that record and all
 * three are satisfied by less than it says: rule 3 asks whether the file *mentions*
 * the script, rule 7 whether the file *executes* it. Neither is site level. So the
 * inventory could publish, and did publish, pointers that are wrong by one branch.
 *
 * This script asks the only form of the question that cannot be answered by reading:
 * run the named file once with a hook on `process.exit`, and check that the exit
 * arrived. The hook and the comparison live in `site-proofs.mjs`; this file is the
 * runner and the exit code, for the reason `check-ci-budget.mjs` gives -- a gate
 * is proved by being emptied, and a test that imported it would die before it could
 * name a failing test.
 *
 * ## The measurement that produced it
 *
 * Pointed at the tree it was written in: **96 claims, 43 files, 2 minutes**, two
 * violations. One was a pointer that named a file reaching line 301 only, where the
 * empty-table exit is reached in another file entirely. The other was a claim whose
 * file drove the gate exclusively through datasets the parser rejects, so the gate's
 * `FAILED: ... propert(y/ies)` arm -- the one that reports a *property* failure as
 * opposed to a crash -- had never executed. Both were fixed in the round that
 * measured them; this script is what keeps the next one from being published.
 *
 * ## Why one child per file, and not one run of everything
 *
 * Pooling the files into a single run would answer "was this exit reached by
 * somebody", which is not the claim. `check-cli-reference.mjs:51` is reached by
 * `gates-are-testable.test.ts` and the inventory named a different file; a pooled
 * run calls that honoured. The cost of the stronger question is one child per file,
 * and it was measured rather than guessed: 43 files, 119 seconds, serial.
 *
 * ## Two ways a run can fail to see, and why they are printed differently
 *
 * A file started with an environment that drops `NODE_OPTIONS` runs without the hook,
 * and a file whose own tests are red produces no exit trace either. Both used to
 * read as "this claim is false", and neither is: the first is a measurement that
 * could not see, the second is a measurement that could not run. The hook records
 * each child's environment, so the first is now a state in the trace rather than an
 * assumption; and a red file's own report is quoted back -- the failing test, the
 * error line, and the totals -- because the alternative is telling a reader to re-run
 * a file to find out why.
 *
 * ## The seams, and why they are environment variables
 *
 * `RCA_SITE_PROOFS_INVENTORY`, `RCA_SITE_PROOFS_VITEST`, `RCA_SITE_PROOFS_TESTS` and
 * `RCA_SITE_PROOFS_ROOT` exist so the gate's four verdicts can be observed at all: a
 * missing inventory, an inventory with no claims, a claim that did not fire, and a
 * file that could not be run. None of them can be produced against the shipped tree,
 * where all four are false, and the alternative is a test that edits a committed
 * file -- which this repository does not do. Same pattern as `RCA_CI_WORKFLOW` and
 * `RCA_CI_BASELINE`, and read only here.
 *
 * ## Usage
 *
 *   node scripts/verify-site-proofs.mjs            # run every claim
 *   node scripts/verify-site-proofs.mjs --list     # print the plan, run nothing
 *   node scripts/verify-site-proofs.mjs --jobs 1   # one claimant at a time
 *
 * `--jobs` exists because the pool replaced a serial loop and a paired measurement is
 * the only thing that can say the verdicts did not move with it: the same tree, run
 * once at `--jobs 1` and once at the default.
 */

import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { availableParallelism, tmpdir } from 'node:os';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  blindScripts,
  claimedSites,
  failureDetail,
  hookFile,
  parseReached,
  parseThrows,
  parseTrace,
  unprovenClaims,
  witnessArmed,
} from './site-proofs.mjs';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = resolve(process.env['RCA_SITE_PROOFS_ROOT'] ?? process.cwd());
const INVENTORY = resolve(
  ROOT,
  process.env['RCA_SITE_PROOFS_INVENTORY'] ?? join('golden-master', 'gate-sites.json'),
);
// The package whose vitest runs the claimants. A claim names a file relative to the
// repository root; `TESTS` is what that path is relative *to* when the runner is
// invoked. The two are separate so that a scratch fixture can put a claimant
// anywhere while still being run from one directory.
const TESTS = resolve(process.env['RCA_SITE_PROOFS_TESTS'] ?? join(ROOT, 'packages', 'core'));

const args = process.argv.slice(2);
const listOnly = args.includes('--list');
// `--jobs N` is the instrument the default below was chosen by, and the only way to
// run this gate serially: a paired measurement of the pool is two runs of the same
// tree, one at `--jobs 1` and one at the default, and asserting that a concurrency
// change did not change a verdict needs the serial run to still be reachable. Left
// in the shipped interface rather than deleted after the measurement because the
// number it produced is a property of the runner, and the next runner will want the
// same experiment.
const jobsAt = args.indexOf('--jobs');
const jobsArg = jobsAt === -1 ? null : args[jobsAt + 1];
const consumed = jobsAt === -1 ? [] : [String(jobsAt), String(jobsAt + 1)];
const unknown = args.filter((one, index) => one !== '--list' && !consumed.includes(String(index)));
if (unknown.length > 0) {
  process.stderr.write(`verify-site-proofs: unknown argument '${unknown[0]}'\n`);
  process.stderr.write('usage: node scripts/verify-site-proofs.mjs [--list] [--jobs N]\n');
  process.exit(1);
}
if (jobsAt !== -1 && !/^[1-9][0-9]*$/.test(jobsArg ?? '')) {
  process.stderr.write(`verify-site-proofs: --jobs needs a positive integer, not '${jobsArg ?? ''}'\n`);
  process.exit(1);
}

let inventory;
try {
  inventory = JSON.parse(readFileSync(INVENTORY, 'utf8'));
} catch (error) {
  process.stderr.write(
    `verify-site-proofs: cannot read ${relative(ROOT, INVENTORY) || INVENTORY} -- ${String(error)}\n`,
  );
  process.exit(1);
}

const claimed = claimedSites(inventory);
if (claimed.length === 0) {
  // The shape that would pass forever: no claims, so nothing to violate. It is the
  // same refusal `check-cli-reference.mjs` makes for an empty command table.
  process.stderr.write(
    `verify-site-proofs: ${relative(ROOT, INVENTORY) || INVENTORY} holds no proved site, ` +
      'so this run would pass while measuring nothing\n',
  );
  process.exit(1);
}

/** The claims grouped by the file that makes them, in a stable order. */
function byFile() {
  const groups = new Map();
  for (const claim of claimed) {
    const list = groups.get(claim.file) ?? [];
    list.push(claim);
    groups.set(claim.file, list);
  }
  return [...groups.entries()].sort(([a], [b]) => a.localeCompare(b));
}

if (listOnly) {
  for (const [file, claims] of byFile()) {
    for (const claim of claims) {
      const kind = claim.kind === 'throw' ? ' (throw)' : '';
      process.stdout.write(`${claim.site} <- ${file}${kind}\n`);
    }
  }
  process.exit(0);
}

/** The interpreter entry `npx vitest` would run, resolved rather than guessed. */
function vitestEntry() {
  const override = process.env['RCA_SITE_PROOFS_VITEST'];
  if (override !== undefined && override !== '') return override;
  const require = createRequire(join(HERE, 'site-proofs.mjs'));
  // vitest 4 stopped exporting `./vitest.mjs`, so the CLI entry is read from the
  // package's own `bin` map rather than requested as a subpath.
  const manifest = require.resolve('vitest/package.json');
  const bin = JSON.parse(readFileSync(manifest, 'utf8')).bin.vitest;
  return resolve(dirname(manifest), bin);
}

const scratch = mkdtempSync(join(tmpdir(), 'rca-site-proofs-'));
let traceCount = 0;

/** How to re-run one claimant alone, which is the first step of every repair below. */
function rerun(file) {
  const entry = relative(ROOT, vitestEntry());
  const runner = entry.startsWith('..') ? vitestEntry() : entry;
  return `run it alone: node ${runner} run ${file} --reporter=dot`;
}

/**
 * Start one child and wait for it, without blocking the event loop.
 *
 * ## Why this is not `spawnSync`
 *
 * `spawnSync` blocks until the child exits, so a loop of them is a serial loop by
 * construction: the 68 claimants of this inventory are independent files, each a
 * separate `vitest run`, and 273 s of the runner's time was that loop doing them one
 * after another. There is no ordering between them -- `byFile()` sorts the list for
 * the *report*, not for the run -- and the only shared state is `traceCount`, which is
 * incremented before the spawn on this side of the process boundary.
 *
 * The error shape is kept identical to `spawnSync`'s: a child that never starts
 * (ENOENT, EACCES) comes back as `error` with a message, and a child that starts and
 * dies comes back as `status`. The two are reported differently by the caller, and
 * conflating them would turn "the runner is missing" into "the claim did not fire".
 */
function run(command, args, options) {
  return new Promise((resolve) => {
    const child = spawn(command, args, { cwd: options.cwd, env: options.env, stdio: ['ignore', 'pipe', 'pipe'] });
    let stdout = '';
    let stderr = '';
    let settled = false;
    const settle = (value) => {
      if (settled) return;
      settled = true;
      resolve(value);
    };
    child.stdout?.on('data', (chunk) => {
      stdout += String(chunk);
    });
    child.stderr?.on('data', (chunk) => {
      stderr += String(chunk);
    });
    child.on('error', (error) => settle({ status: -1, stdout, stderr, error }));
    child.on('close', (code) => settle({ status: code ?? -1, stdout, stderr }));
  });
}

/**
 * The trace of one file, and whether the run itself can be trusted.
 *
 * A file the runner could not start produces no trace, and an empty trace is exactly
 * what a claim that did not fire looks like. The two are kept apart so that a broken
 * runner is not reported as a set of wrong claims -- the same distinction
 * `verify-gates-are-testable.mjs` makes between SURVIVED and UNATTRIBUTED.
 *
 * A file whose own tests fail is now reported with *why*, quoted from the run: the
 * test that failed, the error line, the totals. "Unmeasured" alone sent a reader back
 * to the file to work out what the gate had already read.
 *
 * ## Why the witness is armed per file rather than per run
 *
 * Measured on `check-doc-counts.test.ts`, alone on an idle 32-core box: 3.14 s plain,
 * 3.27 s with the trace hook, and **11.18 s** with the throw witness registered. The
 * witness is a module loader, so every gate the file spawns pays for it -- 59 spawns
 * here -- and 50 of the 68 claimant files have no throw claim for it to settle. That
 * cost is paid inside the file's own stall budget, and on a four-core runner it is what
 * pushed that budget over (finding 663). So `RCA_THROW_WITNESS` is set for the files
 * whose claims include a throw, and for no others.
 *
 * ## Why each child is asked for one worker
 *
 * `JOB_CAP` bounds the children, and a child is `node` plus vitest's own pool: a pool of
 * eight on a four-core runner is eight vitest instances each starting its own workers
 * and each running one file. The number the pool promises is the number of *test*
 * processes, so the child is told to use one: `--maxWorkers=1` changes nothing about
 * which tests run -- a child has one file -- and everything about how many processes are
 * alive at once.
 */
async function traceOf(file, hook, needsWitness) {
  const absolute = resolve(ROOT, file);
  if (!existsSync(absolute)) {
    return { problem: `${file} does not exist, so its claims are unmeasured`, detail: [] };
  }
  const trace = join(scratch, `${String(traceCount)}.log`);
  traceCount += 1;
  const result = await run(
    process.execPath,
    [vitestEntry(), 'run', relative(TESTS, absolute), '--reporter=dot', '--maxWorkers=1'],
    {
      cwd: TESTS,
      env: {
        ...process.env,
        NODE_OPTIONS: `${process.env['NODE_OPTIONS'] ?? ''} --require=${hook}`.trim(),
        RCA_SITE_TRACE: trace,
        ...(witness === '' || !needsWitness ? {} : { RCA_THROW_WITNESS: witness }),
      },
    },
  );
  if (result.error !== undefined) {
    return {
      problem: `${file} could not be run -- ${result.error.message}`,
      detail: [rerun(file)],
    };
  }
  if (result.status !== 0) {
    // A file whose own tests fail is not evidence about anybody's proof, and
    // crediting it would make a red suite look like a measurement.
    // A run that printed no report at all -- a crash, a kill, a runner that died on an RPC
    // deadline -- used to leave the reader with a file, an exit code and nothing else, and
    // three CI runs were diagnosed by guesswork because of it (finding 613). `outputTail` was
    // written for exactly this and called by nobody: a repair that is in the tree and not in
    // the path is the shape this campaign files most often, and `failureDetail` is the path.
    return {
      problem: `${file} did not pass, so its claims are unmeasured`,
      detail: [...failureDetail(`${result.stdout ?? ''}\n${result.stderr ?? ''}`), rerun(file)],
    };
  }
  const text = existsSync(trace) ? readFileSync(trace, 'utf8') : '';
  return {
    fired: new Set(parseTrace(text)),
    blind: blindScripts(text),
    thrown: new Set(parseThrows(text)),
    reached: new Set(parseReached(text)),
    armed: witnessArmed(text),
  };
}

const hook = hookFile(scratch);
// The witness costs a parser load per child that reads a script, so it is asked for
// only by the files that have a throw claim to settle. It used to be asked for by the
// whole run if *any* claim anywhere was a throw, which armed it for the 50 files that
// have none -- a measurement of the instrument rather than of the tree (finding 663).
const witness = claimed.some((claim) => claim.kind === 'throw') ? join(HERE, 'throw-witness.mjs') : '';
const claimsByFile = new Map(byFile());
const witnessFor = (file) => (claimsByFile.get(file) ?? []).some((claim) => claim.kind === 'throw');

/**
 * How many claimant files this run has in the air at once.
 *
 * ## Why the loop was serial, and why that was not a decision
 *
 * Each claim names a file, and each file is a separate `vitest run`. The loop that ran
 * them was `for (const [file] of byFile())`, with a `spawnSync` inside: serial because
 * the call blocks, not because the files depend on each other. Nothing orders them --
 * the sort in `byFile()` exists so the *report* is stable -- and the only state shared
 * across iterations is `traceCount`, which is incremented on this side before a child
 * exists. On this inventory that was **273 s** of one process waiting, in the job whose
 * own step is 453 s on the runner: the cost of the run was its seriality, and no
 * claimant was expensive.
 *
 * ## Why the number is the machine's, capped
 *
 * A child is a node process plus vitest's worker pool, so the useful count is bounded
 * by cores rather than by files. `availableParallelism()` is what the container
 * reports, which is the number the runner actually gives us rather than the number its
 * marketing page says. The cap is what keeps a 32-core developer machine from starting
 * 32 vitest instances at 300 MB each: past eight the children are contending for
 * memory bandwidth and the win flattens, and a gate that OOMs a runner is a gate that
 * reports UNMEASURED for every claim at once.
 */
const JOB_CAP = 8;

function jobs() {
  if (jobsArg !== null) return Number(jobsArg);
  const cores = availableParallelism();
  return Math.max(1, Math.min(JOB_CAP, cores));
}

const limit = jobs();
const plan = byFile().map(([file]) => file);
const outcomes = new Map();
let cursor = 0;

/**
 * One worker: take the next file in the plan, wait for it, repeat.
 *
 * A fixed set of workers pulling from a cursor, rather than a promise per file: a
 * promise per file starts all 68 children at once and then relies on the scheduler to
 * keep only `limit` of them running, which it does not -- `limit` would be a comment.
 */
async function claimant() {
  while (cursor < plan.length) {
    const file = plan[cursor];
    cursor += 1;
    outcomes.set(file, await traceOf(file, hook, witnessFor(file)));
  }
}

await Promise.all(Array.from({ length: Math.min(limit, plan.length) }, claimant));

const firedByFile = new Map();
const blindByFile = new Map();
const thrownByFile = new Map();
const reachedByFile = new Map();
const armedByFile = new Set();
const problems = [];
// In the plan's order, so a report of several problems reads the same way twice: the
// pool finishes in whatever order the children do, and the map it fills is not that.
for (const file of plan) {
  const outcome = outcomes.get(file);
  if (outcome.problem !== undefined) {
    problems.push({ head: outcome.problem, detail: outcome.detail });
    continue;
  }
  firedByFile.set(file, outcome.fired);
  blindByFile.set(file, outcome.blind);
  thrownByFile.set(file, outcome.thrown);
  reachedByFile.set(file, outcome.reached);
  if (outcome.armed) armedByFile.add(file);
}
rmSync(scratch, { recursive: true, force: true });

const violations = unprovenClaims(claimed, firedByFile, blindByFile, thrownByFile, reachedByFile, armedByFile);
const failures = problems.length + violations.length;

if (failures > 0) {
  process.stderr.write('');
  if (violations.length > 0) {
    process.stderr.write('verify-site-proofs: the inventory names proofs this run did not see:\n');
    for (const violation of violations) process.stderr.write(`  ${violation}\n`);
    process.stderr.write('  Either the pointer names the wrong file, or that file does not reach the exit,\n');
    process.stderr.write('  or the child that ran it was started out of sight -- three repairs, and the\n');
    process.stderr.write('  sentence above says which one is called for.\n');
  }
  if (problems.length > 0) {
    process.stderr.write('verify-site-proofs: some claims could not be measured at all:\n');
    for (const problem of problems) {
      process.stderr.write(`  ${problem.head}\n`);
      for (const line of problem.detail) process.stderr.write(`    ${line}\n`);
    }
  }
  process.stderr.write('');
  process.stderr.write(`verify-site-proofs: FAILED -- ${String(failures)} problem(s)\n`);
  process.exit(1);
}

const sites = claimed.length;
const armed = plan.filter((file) => witnessFor(file)).length;
process.stdout.write(
  `verify-site-proofs: ${String(plan.length)} claimant file(s), ${String(Math.min(limit, plan.length))} at a time, ` +
    `the throw witness armed for ${String(armed)} of them\n`,
);
process.stdout.write(
  `verify-site-proofs: PASSED (${String(sites)} claim(s) across ${String(firedByFile.size)} file(s), ` +
    'every claim reached by the file that names it -- an exit it took, or a throw it ended on)\n',
);
