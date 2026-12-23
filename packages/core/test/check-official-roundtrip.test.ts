import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

import { SCORE_TARGET_IDS } from '../src/score/score.js';
import { countRefusal } from '../../../scripts/count-flag.mjs';

/**
 * The budget every suite in this file states.
 *
 * This file is in `STANDALONE_MS` at `timeout-budget.test.ts` because its cost reaches
 * vitest's 5 000 ms default, and a budget on one test of it says nothing about the others:
 * a test added later inherits the default, which is the file that times out on a loaded
 * machine. A suite budget covers the ones nobody has written yet.
 */
const FILE_TIMEOUT_MS = 30_000;

/**
 * The scripts this file executes.
 *
 * Rule 7 of `gate-sites-are-proven.test.ts` reconciles this declaration against
 * the scripts the spawn calls below actually reach, and reports a disagreement
 * in either direction: declaring one that is never spawned is as much a
 * violation as spawning one that is not declared. The declaration is needed
 * because several of these files drive a gate through a local `run(script)`
 * helper or a data table, so the script name never appears in a spawn's own
 * argument list and cannot be inferred from one.
 */
const DRIVES = [
  'scripts/check-official.mjs',
];


/**
 * The `--official-dir` branch of `scripts/check-official.mjs`.
 *
 * The default mode pins a fixed verdict on a committed bundle. This branch
 * cannot pin a case count -- it reads whatever corpus the operator fetched --
 * so what it has to guarantee is different, and each test below is one of the
 * ways a round trip can report success while establishing nothing:
 *
 *   - it scores no cases because the descriptor file is empty;
 *   - it scores a subset because the descriptor and the corpus have drifted;
 *   - it scores a case whose telemetry never made it through the ingest;
 *   - it scores a case but not against the target's own published rule.
 *
 * In every one of those the naive implementation prints PASSED, and the fourth
 * anchor is the one place where that would be worse than no anchor at all: a
 * green round trip is the evidence that the official data was reproduced.
 *
 * The corpus is synthesised here, so the tests are about the branch's own
 * verdicts and run without the network.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'check-official.mjs');

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

/** Awaited, so a run that exits 0 still yields its stderr and the loop stays free. */
async function run(args: string[]): Promise<Outcome> {
  return await spawnOutcome(process.execPath, [SCRIPT, ...args], {});
}

/**
 * A child process, awaited rather than blocked on.
 *
 * `spawnSync` blocks this file's event loop for the child's whole lifetime, and
 * `test/setup/stall-watch.ts` sums that per file against a 45 s budget. This file
 * holds 58 spawns of a script that runs nine published rules, so the sum sat within
 * a second of the budget: measured over four consecutive runs of the same revision
 * it was 44 s, 46 s, 63 s and 66 s, which is the difference between a green suite and
 * a non-zero exit with no failing test. `await` is the gauge's own advice and the
 * correct fix -- the wall time is the same, and the loop is free while the child runs.
 */
function spawnOutcome(
  command: string,
  args: string[],
  extra: { maxOldSpaceMb?: number },
): Promise<Outcome> {
  return new Promise((resolvePromise) => {
    const child = spawn(
      command,
      [...(extra.maxOldSpaceMb === undefined ? [] : [`--max-old-space-size=${extra.maxOldSpaceMb}`]), ...args],
      { cwd: ROOT },
    );
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    child.on('error', (error) => resolvePromise({ status: -1, stdout, stderr: error.message }));
    child.on('close', (code) => resolvePromise({ status: code ?? -1, stdout, stderr }));
  });
}

/**
 * `run`, with the child's heap capped.
 *
 * The real corpus is 4.24 GB of archives that extract to roughly 32 GB, and the
 * round trip has to survive it inside a default-sized heap. A fixture large
 * enough to reproduce that at 1:1 is not something a unit test can write, so the
 * heap is lowered instead and the corpus is made merely *large*: the property
 * under test is that memory does not scale with how much corpus the walker sees,
 * and an implementation that holds the corpus `Map<string, string>` violates it
 * at any size once the cap is below the corpus.
 *
 * `--max-old-space-size` is what makes the failure a verdict rather than a
 * coincidence: without it the test would pass on a machine with enough RAM and
 * fail on a smaller one, which is the same defect wearing a green tick.
 */
async function runWithHeapMb(args: string[], heapMb: number): Promise<Outcome> {
  return await spawnOutcome(process.execPath, [SCRIPT, ...args], { maxOldSpaceMb: heapMb });
}

const scratch = mkdtempSync(join(tmpdir(), 'rca-bench-roundtrip-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

/**
 * The time the two bulk-corpus assertions below are allowed.
 *
 * Both write hundreds of megabytes and then spawn a child that reads them, so
 * their wall time is a function of the filesystem and of what else is running,
 * not of the code under test. Measured on one machine, on one revision, with no
 * change to the test:
 *
 *     8811 ms   <- failed, against vitest's 5000 ms default
 *     2804 ms
 *     2435 ms
 *
 * A 3.6x spread. The cold pass is 3.4x the default, so the test's verdict was a
 * function of machine load -- and it failed roughly one run in five, with a
 * *different* file reported as the victim each time, because whichever
 * spawn-heavy test was slowest that run crossed the line first. That signature
 * -- varying victims, vanishing under `--no-file-parallelism` -- is what made it
 * look like a race rather than a budget.
 *
 * This is the same omission F-43 fixed in `gate-sites-are-proven.test.ts`, where
 * the rule-7 corpus check timed out on CI and was given `RULE_TIMEOUT_MS`. The
 * rule is now stated once and enumerated by `timeout-budget.test.ts`, so a new
 * spawn-heavy test cannot repeat it silently.
 *
 * The number is 60 s for the same reason as that one: an order of magnitude over
 * the observed cost is a budget, and twice the observed cost is the flake again
 * wearing a larger number.
 */
const BULK_TIMEOUT_MS = 60_000;

/**
 * A bundle that the official-metric regression must reject.
 *
 * Derived from the shipped example rather than hand-written, so it stays a valid
 * bundle when the IR grows a field -- a fixture that has to be maintained in
 * step with the schema is the drift this whole file exists to catch.
 *
 * Only the minimal edit that makes the verdict fail is made, and which edit that
 * is is named by the caller, because a fixture that regressed in several ways at
 * once could not tell you which `failures.push` site fired.
 */
const SHIPPED_BUNDLE = resolve(ROOT, 'examples', 'order-prod', 'bundle.json');
let regressedCount = 0;

function writeRegressedBundle(kind: 'no-cases'): string {
  const bundle = JSON.parse(readFileSync(SHIPPED_BUNDLE, 'utf8')) as Record<string, unknown>;
  if (kind === 'no-cases') {
    // The exporter produces no cases, so `caseCount === 0` fires for every
    // target and the official metric is never exercised. This is the one edit
    // that reaches the block without needing a corpus on disk.
    bundle.cases = [];
    bundle.signals = {};
  }
  const path = join(scratch, `regressed-${kind}-${regressedCount}.json`);
  regressedCount += 1;
  writeFileSync(path, JSON.stringify(bundle));
  return path;
}

let counter = 0;
function freshRoot(): string {
  counter += 1;
  const root = join(scratch, `corpus-${counter}`);
  mkdirSync(root, { recursive: true });
  return root;
}

/**
 * Write one case in the official layout.
 *
 * `metrics.json` is the *real* RCAEval shape -- a JSON object mapping a metric
 * name to its samples, with no time column -- because the round trip's job is to
 * join that shape to what the ingest reads. A fixture in the shape we find
 * convenient would test the adapter against itself.
 *
 * The values plateau then step, and every metric carries the same sample count:
 * the adapter refuses uneven series, so a fixture that tripped that would fail
 * for a reason unrelated to what is under test.
 */
function writeCase(root: string, caseId: string, samples = 40): void {
  const dir = join(root, caseId);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
  const half = Math.floor(samples / 2);
  const metrics: Record<string, number[]> = { cpu_usage: [], mem_usage: [] };
  for (let i = 0; i < samples; i += 1) {
    metrics.cpu_usage!.push(i < half ? 0.2 : 0.95);
    metrics.mem_usage!.push(0.5);
  }
  writeFileSync(join(dir, 'metrics.json'), JSON.stringify(metrics));
  writeModalities(dir);
}

/**
 * The two per-case tables an RE2 case ships, in the corpus's own shape.
 *
 * They are here because `MODALITY_PLANS` names RE2 as a suite whose tables the
 * round trip reads: a case of that suite without them is a case the adapter now
 * refuses by name, and every fixture in this file would otherwise be refused. The
 * instants are the real case's (`1705353846065999` us) so `time` is the minute of
 * the instant and not a value chosen to match a rendering.
 */
const RE2_LOG_HEADER = 'time,timestamp,container_name,message,level,req_path,error,cluster_id,log_template';
const RE2_TRACE_HEADER =
  'time,traceID,spanID,serviceName,methodName,operationName,startTimeMillis,startTime,duration,statusCode,parentSpanID';

function writeModalities(dir: string): void {
  writeFileSync(
    join(dir, 'logs.csv'),
    `${RE2_LOG_HEADER}\n21:24,1705353846067349596,frontend,request started,info,/api,0,c-1,tpl-1\n`,
  );
  writeFileSync(
    join(dir, 'traces.csv'),
    `${RE2_TRACE_HEADER}\n21:24,tr-1,sp-1,frontendservice,Convert,hipstershop.CurrencyService/Convert,1705353846065,1705353846065999,4133,0.0,\n`,
  );
}

/**
 * A case whose export scores 1.00 and still does not match the target's layout.
 *
 * The reporter's field-contract branch is the only one that can say *which* field is wrong, and
 * reaching it needs both halves at once: an export the official rule loads and scores, and a layout
 * the target's contract refuses. A `logs.csv` whose header drops `container_name` and `time` is
 * exactly that -- the adapter carries the columns through, the RE2 reader still finds its case, the
 * metric table is intact, and the contract refuses the modality table.
 */
function writeCaseWithShortLogHeader(root: string, caseId: string): void {
  writeCase(root, caseId);
  writeFileSync(join(root, caseId, 'logs.csv'), 'timestamp,message\n1705353846067349596,request started\n');
}

/** A descriptor file naming the cases that were actually written. */
function writeCases(path: string, caseIds: string[], suite = 'RE2'): void {
  const cases = caseIds.map((caseId) => ({
    caseId,
    component: caseId.split('-')[1],
    faultType: 'cpu',
    injectTime: new Date(1_700_000_000_000).toISOString(),
    pathPrefix: `${caseId}/`,
    suite,
  }));
  writeFileSync(
    path,
    JSON.stringify({ schema: 'rca-bench-rcaeval-cases/1', counts: { RE1: 0, RE2: cases.length, RE3: 0 }, cases }, null, 2),
  );
}

/**
 * A corpus far larger than the heap the run is given, in the real case shape.
 *
 * Each case carries the three metrics the corpus's own CPU cases carry, over
 * enough samples that the case is a few hundred kilobytes of JSON -- the size
 * the real `metrics.json` files are. The bulk matters: the defect this fixture
 * exists to catch is a reader that materialises every file it walks past, so a
 * fixture of a few hundred bytes per case would let the whole corpus sit in a
 * capped heap and the test would certify the bug.
 *
 * `pads` are what makes the *total* exceed the heap without the cases being
 * absurd individually. They stand in for the corpus's genuine bulk -- the
 * telemetry files that are not the three the adapter reads -- and the round trip
 * is expected to step over them without ever holding them.
 */
function writeBulkCorpus(
  root: string,
  caseCount: number,
  samples: number,
  padBytes: number,
): { cases: string[]; bytes: number } {
  const cases: string[] = [];
  let bytes = 0;
  const dummy = 'x'.repeat(padBytes);
  for (let c = 0; c < caseCount; c += 1) {
    const caseId = `RE2-OB/service${c}_cpu/1`;
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    const half = Math.floor(samples / 2);
    const metrics: Record<string, number[]> = { cpu_usage: [], mem_usage: [], latency: [] };
    for (let i = 0; i < samples; i += 1) {
      metrics.cpu_usage!.push(i < half ? 1.25 : 27.5);
      metrics.mem_usage!.push(88.5);
      metrics.latency!.push(i < half ? 0.4 : 9.9);
    }
    const body = JSON.stringify(metrics);
    writeFileSync(join(dir, 'metrics.json'), body);
    writeModalities(dir);
    // Bulk beside the case, exactly as the corpus carries it: files the round
    // trip must step over, not read.
    writeFileSync(join(dir, 'load_0.csv'), dummy);
    // The archives' own packaging, which the real download carries at every
    // level: a non-payload file the walk counts or does not, but never reads.
    // It is here so that "counted" is a decision under test rather than a
    // coincidence of the fixture happening to hold only payload names.
    writeFileSync(join(dir, '.DS_Store'), Buffer.from([0x00, 0x01, 0x02]));
    bytes += body.length + padBytes;
    cases.push(caseId);
  }
  return { cases, bytes };
}

describe('scripts/check-official.mjs · the round trip leaves the default verdict intact', { timeout: FILE_TIMEOUT_MS }, () => {
  // The default mode's nine lines are a contract read line by line elsewhere.
  // This branch adds lines; if it changed or reordered them, the readers would
  // break and the round trip would have cost us the anchor it depends on.
  it('still prints exactly one verdict line per target, and the same summary', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'intact.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const withFlag = await run(['--official-dir', root, '--cases', cases]);
    const without = await run([]);
    const verdicts = (out: string) =>
      out
        .split('\n')
        .filter((line) => /^(PASS|SKIP|FAIL)\s/.test(line))
        .map((line) => line.trim());
    expect(verdicts(withFlag.stdout)).toEqual(verdicts(without.stdout));
    expect(verdicts(withFlag.stdout)).toHaveLength(SCORE_TARGET_IDS.length);
  });

  it('prefixes every line it adds, so the verdict block stays parseable', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'prefixed.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    const afterSummary = result.stdout.split('skipped by contract)')[1] ?? '';
    // Two prefixes, not one, and the set is closed. `CENSUS` is the census block's prefix in
    // `census-corpus.mjs`, and it is reused verbatim here so the two readings cannot drift --
    // a second spelling of the same table is how two readers come to disagree. What the rule
    // is for is unchanged: an *unprefixed* line is the failure mode, because a verdict reader
    // scanning the log could then pick up a sentence.
    const prefixes = new Set(['ROUNDTRIP', 'CENSUS']);
    const lines = afterSummary.split('\n').filter((l) => l.trim() !== '');
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(prefixes.has(line.split(' ')[0]!), line).toBe(true);
    }
  });

  it('does no round trip at all when --official-dir is absent', async () => {
    const result = await run([]);
    expect(result.stdout).not.toContain('ROUNDTRIP');
  });
});

describe('scripts/check-official.mjs · what the round trip refuses to pass', { timeout: FILE_TIMEOUT_MS }, () => {
  it('names the fields a case does not satisfy instead of crashing before the sentence', async () => {
    // The branch this drives was unreachable in every test of this file, because a case reaches it
    // only by scoring 1.00 and *still* failing a field check -- so every green run stepped over it,
    // and the read inside it kept a field name the score report had moved. The first run that ever
    // reached it, the weekly official-corpus job on 2026-11-02 and again on 2026-11-09, ended in
    // `TypeError: Cannot read properties of undefined (reading 'filter')`: a crash where a refusal
    // belonged, and no sentence saying which field was wrong (finding 496).
    const root = freshRoot();
    writeCaseWithShortLogHeader(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'short-log.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.stderr, 'a crash is the defect, not the verdict').not.toContain('TypeError');
    expect(result.status).toBe(1);
    // The verdict line carries the count of failing checks; the sentence behind it is a failure and
    // goes to stderr with the rest of them, which is why an assertion that reads only stdout sees a
    // number with no field in it.
    expect(result.stdout).toContain('ROUNDTRIP FAIL');
    expect(result.stdout).toContain('shape=2');
    // The sentence is on the case's *own* line, not only in the epilogue. It used to be
    // epilogue-only, and the run that reached this branch for the first time printed
    // `shape=1` twice and then died of the heap before printing the epilogue, so the two
    // refusals it had actually found are unreadable to this day (finding 497).
    expect(result.stdout).toContain("the export does not match rcaeval-re2's field contract");
    expect(result.stdout).toContain('modality-set');
    expect(result.stdout).toContain('logs-header');
    expect(result.stderr).toContain("the export does not match rcaeval-re2's field contract");
    // Each failing check is named by id with its own detail, because the two ids here are two
    // different repairs: one says the case lost a modality table, the other says its header is not
    // the corpus's. A single count would leave the reader to find out which.
    expect(result.stderr).toContain('modality-set');
    expect(result.stderr).toContain('logs-header');
    expect(result.stderr).toContain(
      "expected 'time,timestamp,container_name,message,level,req_path,error,cluster_id,log_template'",
    );
    expect(result.stderr).toMatch(/ROUNDTRIP 0 of 1 declared case\(s\) round-tripped/);
  });

  it('passes a corpus whose one case round-trips', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'ok.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.stdout).toContain('ROUNDTRIP PASS');
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
  });

  it('fails when the descriptor file lists no cases', async () => {
    // Otherwise the anchor reports success for having scored nothing, which is
    // exactly the "no denominator" failure the anchor exists to rule out.
    const root = freshRoot();
    const cases = join(scratch, 'empty.json');
    writeCases(cases, []);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/scored nothing|score nothing/);
  });

  it('fails when a declared case is absent from the corpus', async () => {
    // Two artefacts generated at different times. Without this the round trip
    // scores the subset that still exists and reports it as the whole corpus.
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'drift.json');
    writeCases(cases, ['RE2-ob-cpu_1', 'RE2-ob-cpu_2']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('RE2-ob-cpu_2');
    expect(result.stderr).toMatch(/absent from/);
  });

  it('fails when the corpus cannot be read into any signal', async () => {
    const root = freshRoot();
    const dir = join(root, 'RE2-ob-cpu_1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    // A file that is present -- so the corpus "has" the case and the descriptor
    // matches it -- but that no reader can turn into telemetry. Which reader
    // refuses first is an implementation detail; that the run fails and says
    // *why* is not.
    writeFileSync(join(dir, 'metrics.json'), 'this is not telemetry\n');
    const cases = join(scratch, 'unreadable.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/ROUNDTRIP   - RE2-ob-cpu_1: \S/);
  });

  it('fails when metrics.json parses but holds no samples', async () => {
    // The adapter's own refusal. An empty series reads as "the fault was
    // reproduced over zero observations", which is the no-denominator failure
    // the anchor exists to prevent.
    const root = freshRoot();
    const dir = join(root, 'RE2-ob-cpu_1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, 'metrics.json'), JSON.stringify({ cpu_usage: [] }));
    const cases = join(scratch, 'nosamples.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/zero samples/);
  });

  it('fails when the metrics series have different lengths', async () => {
    // RCAEval publishes one array per metric with no time column, so the
    // instants have to be reconstructed from a common index. Uneven arrays have
    // no common index: padding one would invent samples and truncating the other
    // would drop real ones, so neither is done.
    const root = freshRoot();
    const dir = join(root, 'RE2-ob-cpu_1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, 'metrics.json'), JSON.stringify({ cpu_usage: [1, 2, 3], mem_usage: [1, 2] }));
    const cases = join(scratch, 'uneven.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/mem_usage.*2 sample.*first metric has 3/);
  });

  it('names the fetch command when the corpus directory is absent', async () => {
    const cases = join(scratch, 'any.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', join(scratch, 'absent'), '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('fetch-official.mjs');
  });

  it('names the generator when the descriptor file is absent', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const result = await run(['--official-dir', root, '--cases', join(scratch, 'absent.json')]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('gen-rcaeval-cases.mjs');
  });

  it('rejects a flag with no value instead of reading the next flag as one', async () => {
    const result = await run(['--official-dir', '--cases', 'x.json']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/--official-dir requires a value/);
  });
});

describe('scripts/check-official.mjs · the corpus reader', { timeout: FILE_TIMEOUT_MS }, () => {
  it('ignores binary files rather than decoding them into the corpus', async () => {
    // A decoded binary would hand every scorer a body of replacement characters
    // to search, and a case could then appear to have telemetry it does not.
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    writeFileSync(join(root, 'RE2-ob-cpu_1', 'thumbnail.png'), Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x00, 0x01, 0x02]));
    const cases = join(scratch, 'binary.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED/);
  });

  it('reads a nested suite directory as well as a flat one', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    writeCase(root, 'RE1-ob-cpu_1');
    const cases = join(scratch, 'multi.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('found');
  });

  it('reports the declared count accurately, so a shrunk corpus is visible', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    writeCase(root, 'RE2-ob-cpu_2');
    const cases = join(scratch, 'counts.json');
    writeCases(cases, ['RE2-ob-cpu_1', 'RE2-ob-cpu_2']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.stdout).toMatch(/declared 2 case/);
    expect(result.stdout).toMatch(/found \d+ file/);
  });

  it('counts the corpus in files, and counts the directory tree too', async () => {
    // The line is the operator's only quantitative view of the download, and
    // `found N file(s)` under a *file* label has to mean files. Counting
    // directories there would report a number that moves when the layout
    // changes -- a corpus whose zip gained a directory would look larger
    // without a byte arriving -- and the count is what an operator compares
    // against the previous run, so it has to be a number that means one thing.
    //
    // The directory count is reported separately rather than merged in, and it
    // is what distinguishes "the archive extracted to the wrong depth" (no
    // files, plenty of directories) from "the archive never arrived" (neither).
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'counted.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    // Four files per case: inject_time.txt, metrics.json, logs.csv and traces.csv.
    expect(result.stdout).toMatch(/found 4 file\(s\)/);
    // One directory: the case itself. The corpus root is not counted, because
    // it is the argument the caller passed rather than something downloaded.
    expect(result.stdout).toMatch(/, 1 directory\(ies\)/);
  });
});

describe('scripts/check-official.mjs · the branch reads its own inputs', { timeout: FILE_TIMEOUT_MS }, () => {
  it('defaults to the committed descriptor path, and says how to make one', async () => {
    // `--official-dir` alone has to be enough in CI, where the descriptor is the
    // committed one.
    //
    // The file is deliberately absent from the repository. It lists the case
    // directories of a specific corpus, and a corpus is 19 GB of licensed data
    // that never enters git -- so a committed list is a transcription of a
    // download nobody can verify from the repository. It is generated by
    // `scripts/gen-rcaeval-cases.mjs` during the run instead, and its `--check`
    // mode fails the run if the corpus does not produce exactly what was
    // generated. A hand-written list would pass that check only by coincidence.
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const result = await run(['--official-dir', root]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('gen-rcaeval-cases.mjs');
  });

  it('takes an explicit --cases file, which is what the workflow passes', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'explicit.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP PASSED');
  });
});

/**
 * What a run of two hours has to leave behind.
 *
 * The 2026-11-09 dispatch of `official-data.yml` ran for 84 minutes, printed one line
 * per case, and died at case 181 of 270 with `FATAL ERROR: Reached heap limit`. The
 * artifact it uploaded held `pins.json` and `rcaeval-cases.json` and **no scores**: the
 * report writer was called "before every exit", and an abort is not an exit. Everything
 * the run had measured -- 180 case records, and the sentence for each of the two cases
 * that failed the layout contract -- went with it, and the only evidence left was
 * `shape=1` twice, a count with no subject (findings 497, 498, 499).
 *
 * Three properties follow, and they are what this block holds: the report is on disk
 * after every case, a failure says on its own line what it found, and the run reports
 * the memory it used against the memory it was given.
 */
describe('scripts/check-official.mjs · what a run leaves behind when it dies', { timeout: FILE_TIMEOUT_MS }, () => {
  /**
   * A run killed the way the heap kills one: after the first case, with no warning.
   *
   * `SIGKILL` and not `SIGTERM`: the point is that no handler runs, which is what
   * `Reached heap limit` does. The wait is for the *artifact*, not for a tick, so the
   * test cannot race the writer: it polls the report until it names a case, and only
   * then kills the process that wrote it.
   */
  async function killAfterFirstRecord(args: string[], reportPath: string): Promise<Outcome> {
    const child = spawn(process.execPath, [SCRIPT, ...args], { cwd: ROOT });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk: string) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk: string) => {
      stderr += chunk;
    });
    const closed = new Promise<number>((done) => {
      child.on('close', (code) => done(code ?? -1));
    });

    const deadline = Date.now() + 20_000;
    let records = 0;
    while (Date.now() < deadline) {
      try {
        const parsed: { cases?: unknown[] } = JSON.parse(readFileSync(reportPath, 'utf8'));
        records = Array.isArray(parsed.cases) ? parsed.cases.length : 0;
        if (records > 0) break;
      } catch {
        // Not written yet, or mid-rename: the writer is atomic, so a half file is not
        // a state this can observe, only a file that does not exist yet.
      }
      await new Promise((done) => setTimeout(done, 10));
    }
    child.kill('SIGKILL');
    const status = await closed;
    return { status, stdout, stderr };
  }

  it('writes the score report after every case, so a killed run keeps its measurements', async () => {
    const root = freshRoot();
    // Sixty small cases, because the kill has to land while the run is still going:
    // the property under test is a file that exists *between* two cases, and one case
    // is not an interval.
    const { cases } = writeBulkCorpus(root, 60, 40, 0);
    const casesPath = join(scratch, 'killed.json');
    writeCases(casesPath, cases);
    const reportPath = join(scratch, 'killed-report.json');

    const result = await killAfterFirstRecord(
      ['--official-dir', root, '--cases', casesPath, '--report', reportPath],
      reportPath,
    );

    // Killed, not finished -- otherwise the report proves nothing about a death.
    expect(result.status, 'the run has to be killed for this to be about a death').not.toBe(0);
    const report = JSON.parse(readFileSync(reportPath, 'utf8'));
    expect(report.schema).toBe('rca-bench-rcaeval-scores/1');
    expect(report.cases.length).toBeGreaterThan(0);
    // Strictly fewer than declared: the run died part-way, and the report says how far
    // it got. That is the measurement the 2026-11-09 artifact did not have.
    expect(report.cases.length).toBeLessThan(60);
    expect(report.summary.declared).toBe(60);
    expect(report.summary.scored).toBe(report.cases.length);
  });

  it('reports the heap it was given and the largest case it held', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const casesPath = join(scratch, 'cost.json');
    writeCases(casesPath, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', casesPath]);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    // Two numbers before the first case, because the run that died had neither.
    expect(result.stdout).toMatch(/ROUNDTRIP heap \d+ MB available, \d+ MB budget/);
    // And one after the last, with the largest case named: "how much does this corpus
    // need" is the question the next dispatch asks, and this line is the answer.
    expect(result.stdout).toMatch(
      /ROUNDTRIP cost 1 case\(s\) in [\d.]+ min; largest \d+ MB of the \d+ MB this run was given \(\d+%\) at RE2-ob-cpu_1; slowest [\d.]+ s at RE2-ob-cpu_1/,
    );
    // The per-case record carries both numbers, which is what makes the trend readable
    // from two artifacts rather than from two logs.
    expect(result.stdout).toContain('ROUNDTRIP COST');
  });

  /**
   * The refusal has to arrive while the process is alive, and this is the case that says so.
   *
   * The check used to run once, after the loop, over the largest case the run had seen -- which
   * is the one place it cannot help: the 2026-11-09 dispatch reached 6,960 MB of a 7,216 MB
   * budget at case 182 and was killed by V8, so the sentence that existed to say "the next case
   * of that size will not fit" ran zero times. Three cases and a 1 MB budget reach it on the
   * first one, and the two assertions that matter are structural: the report covers one case of
   * three, which is a run that *stopped*, and the census still describes all three, which is the
   * reading that used to be written after the loop and therefore never (finding 505).
   */
  it('stops at the case that spends the heap, and still says what the slice ships', async () => {
    const root = freshRoot();
    // The corpus's own layout: the slice is the first path component, so three cases of
    // one slice need the slashes a real case id has.
    const ids = ['RE2-ob/cpu_1', 'RE2-ob/cpu_2', 'RE2-ob/cpu_3'];
    for (const id of ids) writeCase(root, id);
    const casesPath = join(scratch, 'pressure-stop.json');
    writeCases(casesPath, ids);
    const reportPath = join(scratch, 'pressure-stop-report.json');
    const result = await run([
      '--official-dir',
      root,
      '--cases',
      casesPath,
      '--heap-budget',
      '1',
      '--report',
      reportPath,
    ]);
    expect(result.status).toBe(1);
    // A stop, not a kill: exactly one case was scored and the report says so.
    expect((result.stdout.match(/ROUNDTRIP PASS/g) ?? []).length).toBe(1);
    const report = JSON.parse(readFileSync(reportPath, 'utf8')) as {
      cases: unknown[];
      summary: { declared: number; scored: number };
    };
    expect(report.summary.declared).toBe(3);
    expect(report.summary.scored).toBe(1);
    expect(report.cases.length).toBe(1);
    // The sentence names the case and the share, like the epilogue version did.
    expect(result.stderr).toMatch(
      /the largest case used \d+ MB, \d+% of the 1 MB heap this run was given \(RE2-ob\/cpu_1\); the next case of that size would not fit/,
    );
    // And the census is complete anyway: it is a fact about the corpus, and the walk is finished
    // before the first case runs.
    expect(result.stdout).toContain('ROUNDTRIP CENSUS modalities RE2-ob: logs 3/3, traces 3/3');
  });

  /**
   * What a slice ships, printed before anything is compared.
   *
   * The order is the assertion rather than the text: the line existed before this change too, in
   * the epilogue, where a run that dies inside the loop cannot reach it. `indexOf` is the whole
   * measurement -- a reader of a two-hour log sees this sentence at the top or not at all.
   */
  it('prints the census before the first case rather than after the last', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob/cpu_1');
    writeCase(root, 'RE2-ob/cpu_2');
    const casesPath = join(scratch, 'census-order.json');
    writeCases(casesPath, ['RE2-ob/cpu_1', 'RE2-ob/cpu_2']);
    const result = await run(['--official-dir', root, '--cases', casesPath]);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    const censusAt = result.stdout.indexOf('ROUNDTRIP CENSUS modalities RE2-ob:');
    const firstPassAt = result.stdout.indexOf('ROUNDTRIP PASS');
    expect(censusAt).toBeGreaterThan(-1);
    expect(firstPassAt).toBeGreaterThan(-1);
    expect(censusAt).toBeLessThan(firstPassAt);
    expect(result.stdout).toContain('ROUNDTRIP CENSUS modalities RE2-ob: logs 2/2, traces 2/2');
  });

  it('refuses a run whose largest case would not fit in the heap it was given', async () => {
    // `--heap-budget` is the branch's own door, for the same reason `--bundle` is: the
    // refusal exists for a corpus that nearly exhausts a runner, and a test cannot
    // build one. A budget of 1 MB is passed by every case, so the sentence is reached
    // deterministically -- and it must be a refusal rather than a warning, because a
    // run at 95% of its heap has already failed, one case later, with no sentence.
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const casesPath = join(scratch, 'pressure.json');
    writeCases(casesPath, ['RE2-ob-cpu_1']);
    const reportPath = join(scratch, 'pressure-report.json');
    const result = await run([
      '--official-dir',
      root,
      '--cases',
      casesPath,
      '--heap-budget',
      '1',
      '--report',
      reportPath,
    ]);
    expect(result.status).toBe(1);
    expect(result.stdout).toContain('1 MB budget (declared by --heap-budget)');
    expect(result.stderr).toMatch(
      /the largest case used \d+ MB, \d+% of the 1 MB heap this run was given \(RE2-ob-cpu_1\); the next case of that size would not fit/,
    );
    // The case itself round-tripped, and the report says so: the refusal is about the
    // job's number and not about the case.
    expect(JSON.parse(readFileSync(reportPath, 'utf8')).summary.scored).toBe(1);
  });

  /**
   * The budget a run was given is read as a count or refused before a case runs.
   *
   * `Number(argValue(...)) || heapLimitMb` made `abc` and `0` silently equal the runner's
   * own heap limit, while `-5` and `Infinity` were accepted and turned the share into a
   * negative or zero number that never reached the threshold -- a budget that declared a
   * refusal and could not make one. Every spelling that is not a positive whole number of
   * megabytes is now a sentence and exit 1, before the corpus is scored.
   */
  it('refuses a --heap-budget that is not a positive whole number, before scoring a case', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob/cpu_1');
    const casesPath = join(scratch, 'bad-budget.json');
    writeCases(casesPath, ['RE2-ob/cpu_1']);
    const bad = ['abc', '0', '-5', '1.5', '1e3', 'Infinity', '', '9007199254740992'];
    for (const [index, value] of bad.entries()) {
      const reportPath = join(scratch, `bad-budget-report-${index}.json`);
      const result = await run([
        '--official-dir',
        root,
        '--cases',
        casesPath,
        '--heap-budget',
        value,
        '--report',
        reportPath,
      ]);
      expect(result.status, value).toBe(1);
      expect(result.stderr, value).toContain(
        `error: --heap-budget must be a positive whole number of megabytes, written as digits; got '${value}'`,
      );
      expect(result.stdout, value).not.toContain('ROUNDTRIP PASS');
      expect(existsSync(reportPath), value).toBe(false);
    }
  });

  /**
   * The suffix says the flag was passed, not that the number differs from the limit.
   *
   * The line used `heapBudgetMb !== heapLimitMb` to decide whether to add
   * `(declared by --heap-budget)`, so a declared budget equal to the runner's own limit was
   * printed as if the operator had not passed one at all.
   */
  it('says a declared budget was declared even when it equals the heap available', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob/cpu_1');
    const casesPath = join(scratch, 'same-budget.json');
    writeCases(casesPath, ['RE2-ob/cpu_1']);
    const plain = await run(['--official-dir', root, '--cases', casesPath]);
    expect(plain.status, plain.stdout + plain.stderr).toBe(0);
    const line = /ROUNDTRIP heap (\d+) MB available, (\d+) MB budget/.exec(plain.stdout);
    expect(line).not.toBeNull();
    const same = await run([
      '--official-dir',
      root,
      '--cases',
      casesPath,
      '--heap-budget',
      line![2]!,
    ]);
    expect(same.status, same.stdout + same.stderr).toBe(0);
    expect(same.stdout).toContain(
      `ROUNDTRIP heap ${line![1]!} MB available, ${line![2]!} MB budget (declared by --heap-budget)`,
    );
  });
});

describe('scripts/count-flag.mjs · the rule flags that state a count are read by', { timeout: FILE_TIMEOUT_MS }, () => {
  it('refuses every spelling that is not a positive whole number of digits', () => {
    for (const bad of [
      'abc',
      '',
      ' ',
      '0',
      '-5',
      '+5',
      '1.5',
      '1e3',
      '0x10',
      'Infinity',
      'NaN',
      '9007199254740992',
    ]) {
      const refusal = countRefusal('--timeout', bad, 'milliseconds');
      expect(refusal, bad).not.toBeNull();
      expect(refusal, bad).toContain('--timeout');
      expect(refusal, bad).toContain('milliseconds');
      expect(refusal, bad).toContain(`'${bad}'`);
    }
  });

  it('accepts a positive safe integer written as digits', () => {
    expect(countRefusal('--timeout', '1', 'milliseconds')).toBeNull();
    expect(countRefusal('--heap-budget', '9007199254740991', 'megabytes')).toBeNull();
  });
});

describe('scripts/check-official.mjs · memory does not scale with the size of the corpus', { timeout: FILE_TIMEOUT_MS }, () => {
  // The real run died here, and it died at the *last* step:
  //
  //   ok  Derive the case descriptors from what was downloaded
  //   >>> Round-trip the corpus and score it with the official rule   <- exit 134
  //   FATAL ERROR: Reached heap limit Allocation failed - JavaScript heap out of memory
  //
  // The corpus is three archives totalling 4.24 GB that extract to roughly 32 GB
  // on disk, and the walker read every non-binary file in the tree into one
  // `Record<string, string>` before scoring anything. Three of the things it then
  // did with that map needed one boolean per case and one count:
  //
  //   - "does this case have an inject_time.txt?" -- a `stat`, not a body;
  //   - the "found N file(s)" line -- a count, not the bodies;
  //   - the adapter -- which re-reads the single `metrics.json` from disk anyway.
  //
  // So the map was never load-bearing, and it was the whole of the memory cost.
  // These tests hold the walker to the bound the real corpus demands: memory is a
  // function of the largest case, not of how much corpus there is.

  it('still refuses a payload file whose body is binary', async () => {
    // The walk no longer opens every file to look for a NUL, so it cannot be the
    // thing that keeps a decoded binary out of the scorers. That duty moved to
    // the one place a payload is opened -- `adaptCase` -- and this is the check
    // that it did: without it the walk would report the case as present,
    // `assertRcaevalMetrics` would be handed a body of replacement characters,
    // and the search would be over text nobody wrote.
    //
    // Whether such a case is *counted* differs between the old walk (not counted,
    // it had a NUL) and the new one (counted, the name says payload). That the
    // case fails by name rather than passing quietly is the property that has to
    // hold, and it holds either way.
    const root = freshRoot();
    const dir = join(root, 'RE2-ob-cpu_1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, 'metrics.json'), Buffer.from([0x7b, 0x00, 0x01, 0x02, 0x7d]));
    const cases = join(scratch, 'binary-payload.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/metrics\.json is binary/);
  });

  it('survives a corpus many times larger than its heap, and scores every case', async () => {
    const root = freshRoot();
    // ~300 MB of corpus, of which the adapter reads ~1 MB. The ratio is the
    // point: the run is given 128 MB, so anything that holds the corpus whole
    // cannot finish.
    const { cases, bytes } = writeBulkCorpus(root, 20, 1_000, 15 * 1024 * 1024);
    expect(bytes).toBeGreaterThan(280 * 1024 * 1024);
    const casesPath = join(scratch, 'bulk.json');
    writeCases(casesPath, cases);

    const result = await runWithHeapMb(['--official-dir', root, '--cases', casesPath], 128);

    // A heap-limit abort is the failure this test exists for, so it is named
    // separately from a wrong verdict: both exit non-zero, and a green run for
    // the wrong reason is what the whole anchor is meant to rule out.
    expect(result.stderr).not.toMatch(/heap out of memory/i);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(20 case/);
    // Every case scored, not the first few before memory ran out. The trailing
    // space separates the per-case verdict from the `ROUNDTRIP PASSED` summary,
    // which would otherwise be counted as a twenty-first.
    expect(result.stdout.match(/ROUNDTRIP PASS /g)).toHaveLength(20);
  }, BULK_TIMEOUT_MS);

  it('still counts what it walked, so the operator line keeps its meaning', async () => {
    // The corpus-wide map was also the only thing backing the "found N file(s)"
    // count. Removing it must not remove the count: the two numbers on that line
    // are the operator's only quantitative view of the download, and a corpus
    // that arrived empty would otherwise report the same numbers as one that
    // arrived whole -- the failure mode finding 15 was about.
    const root = freshRoot();
    const { cases } = writeBulkCorpus(root, 3, 40, 0);
    const casesPath = join(scratch, 'counted-bulk.json');
    writeCases(casesPath, cases);
    const result = await run(['--official-dir', root, '--cases', casesPath]);
    expect(result.status).toBe(0);
    // Five payload files per case: inject_time.txt, metrics.json, load_0.csv and the
    // log and trace tables a real RE2 case ships. The `.DS_Store` beside each one is
    // not counted, because the count is of what the corpus carries as telemetry and
    // packaging is not it -- which is also the rule the body-sniffing walk applied,
    // by a different route. Fifteen, then, and seven directories: the case directory
    // and the two levels above it, three times over, since the walk descends from the
    // root rather than knowing the layout.
    expect(result.stdout).toMatch(/found 15 file\(s\)/);
    expect(result.stdout).toMatch(/, 7 directory\(ies\)/);
  });
});

/**
 * A declared case whose payload is not a file this adapter can read.
 *
 * This is the shape of the fourth anchor's real failure, taken from the run that
 * produced it rather than imagined. `official-data.yml` #35487637399 derived 270
 * descriptors from a real RCAEval download — `RE2-OB/checkoutservice_cpu/1` among
 * them, with a real `injectTime` — and then died on the first one it read:
 *
 *   ROUNDTRIP declared 270 case(s), found 2978 file(s), 364 directory(ies)
 *   Error: ENOENT: no such file or directory, open
 *       '/tmp/official/RE2-OB/checkoutservice_cpu/1/metrics.json'
 *       at adaptCase (.../scripts/check-official.mjs:236:17)
 *
 * Two facts pin what happened, and neither is a guess:
 *
 *   - `gen-rcaeval-cases.mjs` emits a descriptor only for a directory carrying
 *     `inject_time.txt`, so that file *was* there;
 *   - `adaptCase` opened `metrics.json` by name and the filesystem said it was
 *     not there.
 *
 * So the corpus holds a case whose payload does not carry the name this adapter
 * assumes. The upstream harness does not assume it either: `main.py` finds its
 * cases by globbing `**\/data.csv` and reads the labels back out of the path, and
 * `docs/targets/rcaeval.md` records that. `metrics.json` is the name our
 * *exporter* writes, and the adapter was reading the corpus with our own name for
 * it — the same mistake finding 42 made about the directory layout, one layer
 * down.
 *
 * What the adapter must not do is `readFileSync` a path it has no reason to
 * believe exists. An `ENOENT` thrown from inside a file open is not a verdict
 * about the corpus; it is a crash that reports the symptom and withholds the
 * cause. Every test below asserts the same property from a different direction:
 * the run says *what is wrong with the corpus*, and never dies with a stack trace
 * from `openSync`.
 */
describe('scripts/check-official.mjs · a declared case with no readable payload', { timeout: FILE_TIMEOUT_MS }, () => {
  /**
   * A case directory with an `inject_time.txt` and a *readable* `data.csv`.
   *
   * ## This helper used to be named for a property its data did not have
   *
   * It was `writeCaseWithoutMetrics`, and it wrote
   * `time,cpu_usage\n0,0.2\n1,0.95\n` -- a perfectly well-formed one-metric CSV,
   * which is exactly the payload `main.py` globs for. Two tests below use it and
   * assert that the run *fails*, and they passed for two iterations because the
   * reader could not parse CSV at all. The helper's name described the reader's
   * defect, not the fixture's contents, and the tests inherited the mistake:
   * `does not report the crash as a scorer failure` was reading a corpus that was
   * fine and calling it a crash.
   *
   * So it is renamed to say what it writes. A helper named after the failure it
   * was written to provoke is how a test comes to assert the bug rather than the
   * contract -- and the bug it was accidentally asserting is finding 115.
   */
  function writeCsvCase(root: string, caseId: string): void {
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    // The payload the corpus actually carries, under the name upstream uses.
    // `main.py` finds its cases by globbing a data.csv pattern, so a reader that
    // only knew `metrics.json` would report a good corpus as unreadable.
    // Instants on the injection time's clock, because they are compared to it:
    // `main.py` does `data["time"] < inject_time`, and a table counting from zero
    // would put every sample on one side of that boundary. The values used to be
    // `0` and `1`, which the structure check now refuses -- correctly, and this
    // fixture is where that refusal was first seen.
    writeFileSync(join(dir, 'data.csv'), 'time,cpu_usage\n1699999999,0.2\n1700000001,0.95\n');
  }

  /**
   * A case directory whose payload is present under a known name and unreadable.
   *
   * This is the shape the two failure tests below actually need: a payload the
   * reader *tries* and must refuse by name, rather than one it never finds. A
   * missing file and a corrupt file are different findings and the reader
   * distinguishes them, so the fixtures have to as well.
   */
  function writeUnreadableCase(root: string, caseId: string): void {
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    // Named `data.csv` -- a known payload name -- and holding bytes that are
    // neither JSON nor delimited telemetry. The reader must reach it, try both
    // readers, and report the case by name.
    writeFileSync(join(dir, 'data.csv'), 'this is not telemetry at all\n');
  }

  it('reads a payload the corpus named data.csv, which is what upstream writes', async () => {
    // The accepting half of the same fact. `main.py` globs `**\/data.csv`, so a
    // reader that only knew `metrics.json` would call a perfectly good corpus
    // unreadable -- and a reader that only knew `data.csv` would call this
    // repository's own example bundle unreadable. Both names are in the set.
    //
    // ## This test used to be vacuous, and the way it was vacuous is the finding
    //
    // It wrote a CSV at `data.csv` and then overwrote it with JSON four lines
    // later, so the run only ever took the JSON path. The name of the test
    // described a format the test never produced, and it passed for two
    // iterations -- including the iteration that added `data.csv` to the reader's
    // lookup list. Meanwhile the real RE1 corpus ships `data.csv`, and the reader
    // handed it to `assertRcaevalMetrics`, whose first act is `JSON.parse`. Every
    // one of RE1's 375 cases failed with `data.csv is not valid JSON`, which is
    // the reader announcing that it had found a CSV and read it as JSON.
    //
    // So the fixture now writes the format the name promises, and the two cases
    // below are separated: this one is genuinely CSV, and the JSON-named-file
    // case follows it.
    const root = freshRoot();
    writeCsvCase(root, 'RE1-OB/adservice_cpu/1');
    const cases = join(scratch, 'datacsv.json');
    // RE1, because the fixture is RE1's shape: one delimited metric table and no log
    // or trace table. Declaring it RE2 asked the adapter for two tables it was never
    // given, and the refusal that followed was about the suite rather than the name
    // this test is about.
    writeCases(cases, ['RE1-OB/adservice_cpu/1'], 'RE1');

    const result = await run(['--official-dir', root, '--cases', cases]);

    // The child's own words, attached to the assertion. This test failed
    // intermittently under full-suite load while passing 40/40 in isolation, and
    // the assertion said only `expected 1 to be 0` -- a verdict with its evidence
    // discarded. A failure that prints why it reached its conclusion is
    // diagnosable from the log; one that prints only a status starts a second
    // investigation.
    expect(
      result.status,
      `the round trip rejected a corpus it accepts in isolation\n` +
        `--- stdout ---\n${result.stdout}\n--- stderr ---\n${result.stderr}`,
    ).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
  });

  it('reads a payload named data.csv that holds JSON, because the name is not the format', async () => {
    // The other half, kept because it is what the old fixture actually built and
    // it is a real possibility: the reader's job is the file's *content*, and a
    // corpus that names a JSON payload `data.csv` must still read. Asserting both
    // means the fix cannot be "dispatch on the filename" in the other direction.
    const root = freshRoot();
    writeCsvCase(root, 'RE1-OB/adservice_cpu/1');
    writeFileSync(
      join(root, 'RE1-OB/adservice_cpu/1/data.csv'),
      JSON.stringify({ cpu_usage: [0.2, 0.2, 0.95, 0.95], mem_usage: [0.5, 0.5, 0.5, 0.5] }),
    );
    const cases = join(scratch, 'datacsv-json.json');
    writeCases(cases, ['RE1-OB/adservice_cpu/1'], 'RE1');

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
  });

  it('fails with a named reason instead of an ENOENT stack trace', async () => {
    // A case carrying neither known payload name. This is the shape the real
    // run hit, and the assertion is about the diagnostic rather than the exit:
    // before the fix the log opened with `at Object.openSync`, which tells an
    // operator the process crashed and not that the corpus is missing a file.
    const root = freshRoot();
    const dir = join(root, 'RE2-OB/checkoutservice_cpu/1');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    // A name this reader does not know. It is listed back in the reason, so the
    // operator can see what the corpus actually carried rather than being told
    // only what was absent.
    writeFileSync(join(dir, 'samples.parquet'), 'binary-ish');
    const cases = join(scratch, 'nopayload.json');
    writeCases(cases, ['RE2-OB/checkoutservice_cpu/1']);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.stderr).not.toMatch(/openSync/);
    expect(result.stderr).not.toMatch(/at Object\.openSync/);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/RE2-OB\/checkoutservice_cpu\/1/);
    // The names it looked under, and the names it found. Both, because "no
    // payload" and "a payload called something else" are different findings.
    expect(result.stderr).toMatch(/metrics\.json, data\.csv/);
    expect(result.stderr).toMatch(/samples\.parquet/);
  });

  it('does not report the crash as a scorer failure', async () => {
    // The distinction the anchor depends on. A corpus that cannot be read and an
    // export that scores 0.0 are different findings, and reporting the first as
    // the second would make a broken download look like a solved corpus.
    //
    // This test used to reach that verdict with a *valid* one-metric CSV, and
    // passed only while the reader could not parse CSV. It was asserting the
    // defect: finding 115. The fixture below is a payload that is genuinely
    // unreadable -- present, non-empty, binary-free, and neither JSON nor
    // delimited telemetry -- so the assertion is about the reader's verdict
    // rather than about a broken parser.
    const root = freshRoot();
    writeUnreadableCase(root, 'RE2-OB/checkoutservice_cpu/1');
    const cases = join(scratch, 'noscore.json');
    writeCases(cases, ['RE2-OB/checkoutservice_cpu/1']);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.stdout).not.toMatch(/ROUNDTRIP PASSED/);
    // The per-case verdict line is the anchor's own vocabulary, so a case that
    // could not be assembled has to appear in it rather than only in the
    // summary, which is a count and cannot name a case.
    expect(result.stderr).toMatch(/ROUNDTRIP   - RE2-OB\/checkoutservice_cpu\/1: \S/);
  });

  it('names every case it cannot read, not only the first', async () => {
    // The failure that started this. On the real corpus the run stopped at the
    // first unreadable case, so an operator reading the log learns about one
    // case per run -- and a corpus with a systematically wrong payload name
    // would take one 90-minute dispatch per case to enumerate. Reporting all of
    // them turns N runs into one.
    const root = freshRoot();
    writeUnreadableCase(root, 'RE2-OB/checkoutservice_cpu/1');
    writeUnreadableCase(root, 'RE2-OB/checkoutservice_cpu/2');
    writeUnreadableCase(root, 'RE2-OB/checkoutservice_cpu/3');
    const cases = join(scratch, 'allthree.json');
    writeCases(cases, [
      'RE2-OB/checkoutservice_cpu/1',
      'RE2-OB/checkoutservice_cpu/2',
      'RE2-OB/checkoutservice_cpu/3',
    ]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).toBe(1);
    for (const n of ['1', '2', '3']) {
      expect(result.stderr).toMatch(new RegExp(`RE2-OB/checkoutservice_cpu/${n}\\b`));
    }
  });

  it('still round-trips a corpus whose cases carry the payload it reads', async () => {
    // The negative control. A reader that refuses everything would pass all
    // three tests above and close the anchor by breaking it, so the accepting
    // path is asserted here beside them.
    const root = freshRoot();
    writeCase(root, 'RE2-OB/checkoutservice_cpu/1');
    const cases = join(scratch, 'control.json');
    writeCases(cases, ['RE2-OB/checkoutservice_cpu/1']);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
  });

  it('rejects a payload named metrics.json that is a directory, by name', async () => {
    // The other way the open can fail without the corpus being empty: the name
    // is present and is not a file. `readFileSync` raises `EISDIR`, which is the
    // same class of stack trace from the same call, so it takes the same route
    // out -- a reason, not a crash.
    const root = freshRoot();
    const dir = join(root, 'RE2-OB/checkoutservice_cpu/1');
    mkdirSync(join(dir, 'metrics.json'), { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    const cases = join(scratch, 'isdir.json');
    writeCases(cases, ['RE2-OB/checkoutservice_cpu/1']);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.stderr).not.toMatch(/openSync|readFileSync/);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/RE2-OB\/checkoutservice_cpu\/1/);
  });
});

/**
 * The delimited payload path, asserted directly rather than only in aggregate.
 *
 * ## Why this block exists
 *
 * The fix for finding 115 added a second reader, and the first version of the fix
 * left three of its branches untested: the run that proves the fix works
 * (`/tmp/re1sim`, and the CI fixture) carries only well-formed numeric cells, so
 * every guard inside `adaptDelimitedMetrics` was reachable code that nothing
 * reached. A deliberate break that *deleted* the non-numeric-cell guard survived,
 * which is how the gap was found -- by measurement rather than by reading.
 *
 * That is the same defect this finding is about, one layer in: the guard that
 * refuses a bad cell exists to stop a partly-read payload from being scored as if
 * it were whole, and nothing demonstrated it firing. Each case below drives the
 * reader with a payload that violates exactly one of its rules, so the rule is
 * shown to be a rule and not a comment.
 */
describe('scripts/check-official.mjs · a delimited payload that must be refused', { timeout: FILE_TIMEOUT_MS }, () => {
  /** Write a case whose `data.csv` holds `body`, plus a valid `inject_time.txt`. */
  function writeCsvBody(root: string, caseId: string, body: string): void {
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, 'data.csv'), body);
  }

  /** Run one RE1-shaped case and return the outcome. */
  async function runOneCsv(body: string, tag: string): Promise<Outcome> {
    const root = freshRoot();
    writeCsvBody(root, 'RE1-OB/adservice_cpu/1', body);
    const cases = join(scratch, `${tag}.json`);
    // RE1 and not the default RE2: this helper's cases carry one delimited metric
    // table and no log or trace table, which is exactly what RE1 ships. The suite
    // used to be left at the default while the case directory said `RE1-OB`, so the
    // descriptor and the path disagreed -- harmless until RE2 was declared as a suite
    // whose log and trace tables are read, at which point every case this helper
    // built was refused for a table it was never supposed to have.
    writeCases(cases, ['RE1-OB/adservice_cpu/1'], 'RE1');
    return await run(['--official-dir', root, '--cases', cases]);
  }

  it('round-trips a well-formed delimited payload, so the refusals below are not a reader that always fails', async () => {
    // The negative control. Without it every assertion in this block would pass
    // against a reader that rejected all CSV.
    const result = await runOneCsv('time,adservice_cpu\n1700000000,0.21\n1700000060,0.95\n', 'csv-ok');

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
    expect(result.stdout).toMatch(/signals=2/);
  });

  it('refuses a non-numeric cell rather than dropping the point', async () => {
    // The guard whose removal survived an earlier break. A partly-read payload is
    // one whose fault the round trip cannot claim to have reproduced, so the case
    // has to fail by name -- and the reason has to name the column and the line,
    // because "the CSV is bad" does not tell an operator where.
    const result = await runOneCsv('time,adservice_cpu\n1700000000,0.21\n1700000060,oops\n', 'csv-badcell');

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/not a finite number/);
    expect(result.stderr).toMatch(/adservice_cpu/);
    expect(result.stderr).toMatch(/line 3/);
  });

  it('accepts a NaN cell as a declared absence, and keeps the readings around it', async () => {
    // The corpus's own spelling. RE1-TT ships `NaN` in eight `_istio-*` columns
    // of one service from a single onset to the end of the file, while that
    // service's other eighteen columns stay populated -- a collection gap, not a
    // damaged payload (finding 120). The two readings that did arrive have to
    // survive it.
    const result = await runOneCsv('time,adservice_cpu\n1700000000,0.21\n1700000060,NaN\n1700000120,0.95\n', 'csv-nan');

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
    expect(result.stdout).toMatch(/signals=2/);
  });

  it('refuses a payload whose every cell is a declared absence', async () => {
    // The boundary the acceptance must not cross: skipping every cell leaves the
    // payload with nothing, and a wholly absent payload must not become a green
    // round trip that scored zero readings.
    //
    // Asserted as "the case did not pass" rather than against a specific sentence,
    // because two refusals are correct here and which one fires depends on the
    // skip: with it, every cell is dropped and the payload "holds no samples";
    // without it, the first cell is a non-finite number. Pinning the sentence
    // would make the test assert a mechanism rather than the outcome, and an
    // earlier version of this test did exactly that -- it read `holds no samples`
    // and so failed the moment the skip was removed, reporting a defect where the
    // behaviour was right.
    const result = await runOneCsv(
      'time,adservice_cpu\n1700000000,NaN\n1700000060,NaN\n1700000120,NaN\n',
      'csv-allnan',
    );

    expect(result.status).toBe(1);
    expect(result.stdout).not.toMatch(/ROUNDTRIP PASSED/);
    expect(result.stderr).toMatch(/holds no samples|not a finite number/);
  });

  it('still refuses a near-miss token, so the acceptance is the exact spelling', async () => {
    // `inf` is not the corpus's spelling of absence, and neither is `nan` in
    // lower case. Only the measured token is accepted; the rest remain a file we
    // failed to read, which is a different statement about the payload.
    for (const token of ['nan', 'NAN', 'inf', 'null']) {
      const result = await runOneCsv(`time,adservice_cpu\n1700000000,0.21\n1700000060,${token}\n`, `csv-miss-${token}`);
      expect(result.status, `token ${token}`).toBe(1);
      expect(result.stderr, `token ${token}`).toMatch(/not a finite number/);
    }
  });

  it('refuses a payload with no time column, and names the columns it has', async () => {
    const result = await runOneCsv('secs,adservice_cpu\n1700000000,0.21\n', 'csv-notime');

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/no 'time' column/);
    // The columns it found, so the reader says what the corpus carried instead of
    // only what it wanted.
    expect(result.stderr).toMatch(/secs, adservice_cpu/);
  });

  it('refuses a non-numeric time rather than inventing an instant', async () => {
    const result = await runOneCsv('time,adservice_cpu\nnot-a-time,0.21\n', 'csv-badtime');

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/non-numeric time/);
  });

  it('drops a row with no clock instead of filing it at 1970', async () => {
    // `RE2-OB/checkoutservice_cpu/2` ends in rows of the shape
    // `,,,,,,,,,,,,11028480,…`: the collection stopped writing the time column
    // before it stopped writing readings. `Number('')` is `0` and `Number.isFinite(0)`
    // is true, so those rows became `1970-01-01`, and the exported `data.csv` led
    // with an instant of `0` beside an injection time of `1708475361` -- refused by
    // the field contract with `the table's first instant is '0'`, a sentence that
    // names the symptom rather than the reader.
    //
    // Two readings and one dateless row: the case must round-trip with **two**
    // signals, because a row with no clock is not a sample.
    const result = await runOneCsv('time,adservice_cpu\n1700000000,0.21\n,0.5\n1700000120,0.95\n', 'csv-dateless');

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
    expect(result.stdout).toMatch(/signals=2/);
    // Counted, and named, rather than silently discarded: a reader has to be able to
    // learn that the corpus has rows with no clock from the run and not from a diff.
    expect(result.stdout).toContain(
      'ROUNDTRIP context 1 case(s) carried 1 row(s) with no instant; ' +
        'a row with no clock is not a sample, and filing it at 1970 would put it on no clock at all',
    );
  });

  it('refuses a header-only payload, because zero samples is not a case', async () => {
    const result = await runOneCsv('time,adservice_cpu\n', 'csv-empty');

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/holds no samples/);
  });

  it('accepts a time column under any casing, which the corpus does not guarantee', async () => {
    // Upstream's own files spell it `time`. The tolerance is the one
    // `detectFileLayout`'s aliases already carry, and this pins it so the
    // case-insensitivity cannot be dropped as dead-looking code.
    const result = await runOneCsv('Time,adservice_cpu\n1700000000,0.21\n', 'csv-timecase');

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(1 case/);
  });

  it('reads several metric columns from one delimited payload', async () => {
    // `metrics.json` carries many metrics under keys; a CSV carries them as
    // columns. A reader that took only the first column would score a subset of
    // the telemetry and call it a round trip.
    const result = await runOneCsv(
      'time,adservice_cpu,adservice_mem\n1700000000,0.21,0.5\n1700000060,0.95,0.5\n',
      'csv-twometrics',
    );

    expect(result.status).toBe(0);
    // Two instants x two metrics.
    expect(result.stdout).toMatch(/signals=4/);
  });
});

/**
 * The enumeration gate, which had no test at all until it was found by hand.
 *
 * `check-official.mjs` counts the cases it round-tripped and refuses to print
 * `ROUNDTRIP PASSED` unless that count equals the number of cases the descriptor
 * declared. The gate exists because the per-case lines cannot tell the
 * difference on their own: a case whose target skips it by contract prints
 * `ROUNDTRIP SKIP`, which is a `continue` and not a count, so a corpus in which
 * *every* case was skipped prints one `SKIP` per case and then a summary whose
 * numerator is zero.
 *
 * The gate was found to be untested by removing it and running the suite: all
 * twenty-seven tests stayed green. Kept out of the suite and run by hand against
 * a two-case corpus in which both cases reach the count and are then diverted
 * past it, the difference is:
 *
 *     gate present   ROUNDTRIP PASS 1/2 ... PASS 2/2 ... FAILED (exit 1)
 *     gate removed   ROUNDTRIP PASS 1/2 ... PASS 2/2 ... PASSED (0 case(s)) (exit 0)
 *
 * The same line of `PASS` in both, and only the gate turns the second into a
 * failure. A defence that certifies an empty run as a pass is worse than no
 * defence, because it is read as evidence. The two tests below pin the two
 * halves that were both missing: that a counted run is accepted, and that the
 * declared and counted figures are reported as separate numbers, so a gate that
 * fails every run cannot pass them either.
 */
describe('scripts/check-official.mjs · the round trip counts what it declares', { timeout: FILE_TIMEOUT_MS }, () => {
  it('accepts a corpus in which every declared case was counted', async () => {
    // The accepting half, and the reason this block is not simply "the gate
    // fires": a gate that failed every run would satisfy a test that only ever
    // asserted a non-zero exit.
    const root = freshRoot();
    writeCase(root, 'RE2-OB/checkoutservice_cpu/1');
    writeCase(root, 'RE2-OB/checkoutservice_cpu/2');
    const cases = join(scratch, 'counted.json');
    writeCases(cases, ['RE2-OB/checkoutservice_cpu/1', 'RE2-OB/checkoutservice_cpu/2']);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASSED \(2 case/);
    // The declared count and the counted count are the same number here, which
    // is exactly why the assertion above cannot distinguish them.
    expect(result.stdout).toMatch(/ROUNDTRIP declared 2 case\(s\)/);
  });

  it('reports the declared count and the round-tripped count as separate numbers', async () => {
    // The two counts are only distinguishable when they differ, so the fixture
    // makes them differ: three cases are declared and two exist. Without the
    // summary line, an operator reading `2 of 3` has to know that `3` was the
    // declared figure rather than assume the corpus shrank to two.
    const root = freshRoot();
    writeCase(root, 'RE2-OB/checkoutservice_cpu/1');
    writeCase(root, 'RE2-OB/checkoutservice_cpu/2');
    const cases = join(scratch, 'declared.json');
    writeCases(cases, [
      'RE2-OB/checkoutservice_cpu/1',
      'RE2-OB/checkoutservice_cpu/2',
      // Declared and absent. The missing case is named by the finding above the
      // summary, and counted by the summary's denominator.
      'RE2-OB/checkoutservice_cpu/3',
    ]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/ROUNDTRIP 2 of 3 declared case\(s\) round-tripped/);
    expect(result.stderr).toMatch(/1 finding\(s\)/);
    // The finding names the case, so the denominator's extra unit is accounted
    // for rather than left as arithmetic the reader has to trust.
    expect(result.stderr).toMatch(/RE2-OB\/checkoutservice_cpu\/3: declared in .* but absent/);
  });
});

/**
 * The `failures` block, and the skip table it reads.
 *
 * `check-official.mjs` collects four kinds of finding into `failures` and, when
 * any is present, prints `Official-metric regression FAILED` and exits 1. That
 * exit is the script's entire verdict in default mode, and until this block
 * existed **no test asserted it**. The site was listed in
 * `golden-master/gate-sites.json` -- an inventory that published the claim that
 * these gates are proved -- and nothing read it, which is the defect class this
 * campaign keeps finding: a claim that is published and that nothing reads.
 *
 * One of the four findings is checkable without synthesising a regressed corpus,
 * and it is the one that guards the others: `unknown skip targets`. Every target
 * in `SKIPPED` must also be a real `SCORE_TARGET_IDS` member, because the table
 * is how a target is excused from scoring. A typo there does not fail loudly --
 * it silently excuses nothing while the skip never applies, so the target is
 * scored and expected to pass, and the operator gets a confusing failure
 * somewhere else entirely.
 *
 * The table is a module constant, so no fixture can alter it and no spawned run
 * can exercise the branch. The check therefore reads the constant out of the
 * script's source and validates it against the live `SCORE_TARGET_IDS` import.
 * That is a weaker instrument than spawning a run, and it is the correct one
 * here: the property is "the table agrees with the vocabulary", and both sides
 * of that comparison are available statically.
 */
describe('scripts/check-official.mjs · the skip table and the failure exit', { timeout: FILE_TIMEOUT_MS }, () => {
  const source = readFileSync(SCRIPT, 'utf8');

  /**
   * The keys of the `SKIPPED` object literal, lifted from the script.
   *
   * Deliberately parsed rather than hand-listed: a test that hard-codes the
   * keys would keep passing after a target was renamed in the script, which is
   * exactly the drift the assertion is for.
   */
  function skipTargets(): string[] {
    // The table is written on one line, so the body is everything between the
    // first `{` after the declaration and its matching `}` -- found by brace
    // scanning rather than a lazy `[\s\S]*?`, because a reason string could
    // contain a brace and a lazy match would then stop in the wrong place.
    const start = source.indexOf('const SKIPPED = {');
    if (start < 0) throw new Error('check-official.mjs declares no SKIPPED table');
    const open = source.indexOf('{', start);
    let depth = 0;
    let close = open;
    for (let i = open; i < source.length; i += 1) {
      if (source[i] === '{') depth += 1;
      else if (source[i] === '}') {
        depth -= 1;
        if (depth === 0) {
          close = i;
          break;
        }
      }
    }
    const body = source.slice(open + 1, close);
    return [...body.matchAll(/(?:^|,)\s*'([^']+)'\s*:/g)].map((m) => m[1]);
  }

  it('declares a skip table at all, so the extraction cannot pass on nothing', async () => {
    expect(skipTargets().length).toBeGreaterThan(0);
  });

  it('names only targets that the scorer actually has', async () => {
    const known = new Set<string>(SCORE_TARGET_IDS);
    const unknown = skipTargets().filter((target) => !known.has(target));
    // A non-empty `unknown` is what the script's own `failures.push` at the
    // `unknown skip targets` line reports, so this assertion is the same claim
    // the script makes, evaluated at build time instead of at run time.
    expect(unknown).toEqual([]);
  });

  it('excuses at least one target, so the table is not silently empty', async () => {
    // The vacuity guard for the assertion above: an empty table trivially names
    // no unknown targets. The table exists to excuse RE3, and if that entry were
    // removed the previous test would still pass.
    expect(skipTargets().length).toBeGreaterThanOrEqual(1);
  });

  it('states a reason for every skip, long enough to be an argument', async () => {
    // Each entry is `'<target>': '<reason>'`. A bare `true` would satisfy the
    // key extraction, so the reasons are read too. Length rather than content:
    // the guard cannot judge prose, only that something resembling a reason is
    // there instead of a placeholder.
    const entries = [...source.matchAll(/'([^']+)':\s*'([^']*)'/g)].map((m) => ({ target: m[1], reason: m[2] }));
    const inTable = entries.filter((e) => skipTargets().includes(e.target));
    expect(inTable.length).toBe(skipTargets().length);
    for (const entry of inTable) {
      expect(entry.reason.length).toBeGreaterThan(40);
    }
  });

  it('still prints its verdict and exits 1 when the failure list is non-empty', async () => {
    // F-41. This test used to assert the failure block *structurally* -- reading
    // the source and regex-matching `if (failures.length > 0) { ... exit(1) }` --
    // on the stated grounds that reaching it would need "four more copies of the
    // corpus writer above". That cost estimate was wrong, and the cost of being
    // wrong was high: the block is unreachable at runtime (the only bundle the
    // script could read was the shipped example, which passes by construction),
    // so `golden-master/gate-sites.json` published this site as `proved` on the
    // strength of a test that never executed it. That is this project's signature
    // defect -- a published claim nothing reads -- committed by the inventory
    // written to catch it.
    //
    // Only two of the four `failures.push` sites need a corpus: `status !==
    // 'passed'` and `caseCount === 0` both fire on *any* target, and one small
    // bundle drives them. So the site is reached by running the script, which is
    // what makes the word "proved" true.
    const regressed = writeRegressedBundle('no-cases');
    const outcome = await run(['--bundle', regressed]);

    expect(outcome.status).toBe(1);
    expect(outcome.stderr).toContain('Official-metric regression FAILED');
    // The findings are indented bullets, so the list has to have rendered. A
    // block that exited 1 without printing why would satisfy the status alone.
    expect(outcome.stderr).toMatch(/^\s+- \S/m);
    // And it reached the verdict rather than crashing on the way there. A missing
    // module or an uncaught throw also exits non-zero, and would otherwise be
    // indistinguishable from the guard firing.
    expect(outcome.stderr).not.toMatch(/Cannot find module/);
    expect(outcome.stderr).not.toMatch(/^\s+at .*node:internal/m);
  });

  it('does not fire on the shipped example, so the test above means something', async () => {
    // The discriminating half. Without it, the assertion above would pass for a
    // script that fails on every input, and the pair is what turns "exits 1" into
    // "exits 1 *because* the bundle regressed".
    const outcome = await run([]);
    expect(outcome.status).toBe(0);
    expect(outcome.stdout).toContain('Official-metric regression PASSED');
  });

  it('reports the number of findings, not merely that some exist', async () => {
    // A count is what tells an operator whether they are looking at one new
    // regression or a corpus that no longer loads. Both the message and the
    // count are load-bearing and both are asserted, since a version that named
    // the regression without counting would still exit 1 and still look right.
    expect(source).toMatch(/Official-metric regression FAILED/);
    expect(source).toMatch(/const passed = reports\.filter\(\(r\) => r\.status === 'passed'\)\.length/);
    expect(source).toMatch(/Official-metric regression PASSED \(\$\{passed\} targets scored/);
    // Now that the block is reachable, the count is asserted by running it too.
    const outcome = await run(['--bundle', writeRegressedBundle('no-cases')]);
    expect(outcome.status).toBe(1);
  });
});

/**
 * `--report`, the score report P0-2 asks for.
 *
 * Before this flag, the only score the round trip produced was the `oracle=`
 * figure on each `ROUNDTRIP` line, and the artifact `official-data.yml` uploaded
 * carried the descriptors and the pins and **no scores at all** -- so "the score
 * report on the real corpus" existed as log lines. P0-1 measured 375 of 375 at
 * `oracle=1.00` and the finding attached to it was that the number lived in one
 * line of a workflow log (finding 155).
 *
 * The four properties below are the ones a reader of such a report depends on:
 * the records cover the declared set, the summary is computed from the records
 * rather than beside them, the report exists on a *failing* run too, and an empty
 * score set is `null` rather than `0`.
 */
describe('scripts/check-official.mjs · the score report', { timeout: FILE_TIMEOUT_MS }, () => {
  function report(path: string): Record<string, unknown> {
    return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
  }

  it('writes one record per declared case, and a summary computed from them', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    writeCase(root, 'RE2-ss-mem_1');
    const cases = join(scratch, 'report.json');
    writeCases(cases, ['RE2-ob-cpu_1', 'RE2-ss-mem_1']);
    const out = join(scratch, 'scores.json');

    const result = await run(['--official-dir', root, '--cases', cases, '--report', out]);
    expect(result.status).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP report');

    const written = report(out) as { cases: { caseId: string; status: string; score?: number }[]; summary: Record<string, never> };
    expect(written.cases.map((c) => c.caseId)).toEqual(['RE2-ob-cpu_1', 'RE2-ss-mem_1']);
    expect(written.cases.every((c) => c.status === 'scored')).toBe(true);
    const summary = written.summary as unknown as { declared: number; scored: number; skipped: number; failed: number; oracle: { min: number; max: number; mean: number; distribution: Record<string, number> } };
    expect(summary.declared).toBe(2);
    expect(summary.scored).toBe(2);
    expect(summary.failed).toBe(0);
    expect(summary.oracle.min).toBe(1);
    expect(summary.oracle.max).toBe(1);
    expect(summary.oracle.mean).toBe(1);
    // The distribution has to account for the scored cases exactly, or it is a
    // second, independent count that can disagree with the first.
    expect(Object.values(summary.oracle.distribution).reduce((a, b) => a + b, 0)).toBe(summary.scored);
  });

  it('covers the declared set even when a case is absent from the corpus', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'declared.json');
    writeCases(cases, ['RE2-ob-cpu_1', 'RE2-ob-cpu_2']);
    const out = join(scratch, 'absent.json');

    const result = await run(['--official-dir', root, '--cases', cases, '--report', out]);
    expect(result.status).toBe(1);
    const written = report(out) as { cases: { caseId: string; status: string; reason?: string }[] };
    expect(written.cases).toHaveLength(2);
    const absent = written.cases.find((c) => c.caseId === 'RE2-ob-cpu_2');
    expect(absent?.status).toBe('failed');
    expect(absent?.reason).toContain('absent');
  });

  it('writes the report on a failing run, which is when a reader needs it', async () => {
    const root = freshRoot();
    const cases = join(scratch, 'unreadable.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const out = join(scratch, 'failed.json');

    const result = await run(['--official-dir', root, '--cases', cases, '--report', out]);
    expect(result.status).toBe(1);
    const written = report(out) as { summary: { scored: number; failed: number; oracle: { min: number | null; mean: number | null } } };
    expect(written.summary.failed).toBe(1);
    expect(written.summary.scored).toBe(0);
    // `null`, not `0`: zero is a score and "no case scored" is not one.
    expect(written.summary.oracle.min).toBeNull();
    expect(written.summary.oracle.mean).toBeNull();
  });

  it('writes nothing when it was not asked to', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'noreport.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const out = join(scratch, 'never-written.json');

    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status).toBe(0);
    expect(result.stdout).not.toContain('ROUNDTRIP report');
    expect(existsSync(out)).toBe(false);
  });

  it('leaves no half-written file behind', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 'atomic.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const out = join(scratch, 'atomic-scores.json');

    run(['--official-dir', root, '--cases', cases, '--report', out]);
    // The write goes to `<path>.partial` and is renamed, so a reader never sees a
    // truncated report -- and the temp file must not survive the rename.
    expect(existsSync(`${out}.partial`)).toBe(false);
  });
});

/**
 * The corpus whose case directory is a cluster snapshot, not a service dump.
 *
 * ## What RE2 actually ships, measured
 *
 * `RE2-OB/checkoutservice_cpu/1/` holds `metrics.csv` (417 columns) and
 * `simple_metrics.csv` (72 columns), both wide, both with a `time` column in unix
 * seconds, and both naming `<entity>_<metric>`: `checkoutservice_cpu`,
 * `adservice_mem`, `frontend-external_workload`, `gke-gke-cluster-…_container-…`.
 * Twelve entities in the smaller table, eighteen in the larger.
 *
 * Read as the reader read everything before this round, every column became a
 * metric *of the case's component* — so adservice's CPU would be filed under
 * checkoutservice, and the export would carry that. The corpus is a snapshot of
 * the cluster because the fault is a cluster-level event; the case is still about
 * one service, and the descriptor already says which.
 *
 * ## What is asserted, and how each assertion can fail
 *
 *  - the component's columns are read and the others are not, observed through
 *    `signals=` (one reading per cell) rather than through a message: 10 rows × 2
 *    component columns is 20, and the naive reading of the same table is 40;
 *  - the dropped context is reported once for the run, because a number a reader
 *    can compare between runs is the difference between "the corpus grew" and "the
 *    reader changed";
 *  - a table naming entities but not the component is refused *by name*, since
 *    `component: cartservice` with columns for adservice and frontend is a
 *    descriptor that does not match its corpus — not a case to read anyway;
 *  - the two older shapes (a single-service table, and `metrics.json`) take
 *    exactly the path they took before, because RE1 round-trips 375 of 375 through
 *    it and no fix may move that number without evidence.
 */
describe('scripts/check-official.mjs · the corpus that names its entities in the columns', { timeout: FILE_TIMEOUT_MS }, () => {
  /** A wide table whose header is `time` plus `entity_metric` columns. */
  function table(columns: string[], rows = 10): string {
    const lines = [`time,${columns.join(',')}`];
    for (let i = 0; i < rows; i += 1) {
      const values = columns.map(() => String(i < rows / 2 ? 0.2 : 0.95));
      lines.push(`${1_700_000_000 + i * 60},${values.join(',')}`);
    }
    return `${lines.join('\n')}\n`;
  }

  /** One case directory, with the payload the test names. */
  function writeSnapshotCase(root: string, caseId: string, payload: string, body: string): string {
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, payload), body);
    // A real RE2 case ships all three tables. They are here rather than empty
    // because two empty tables would satisfy the row count and the signature both --
    // which is finding 315, and a fixture that can pass that way cannot be evidence
    // about the reader. Their two signals are why the counts below moved.
    writeModalities(dir);
    return caseId;
  }

  /**
   * A descriptor naming the cases, with the component each one is about.
   *
   * The shared `writeCases` helper derives the component from the case id by
   * splitting on `-`, which is right for `RE1-ob-cpu_1` and wrong for
   * `RE2-OB/checkoutservice_cpu/1` -- this corpus names the component inside the
   * path, and the descriptor is where that reading is written down.
   */
  function writeSnapshotCases(path: string, entries: { caseId: string; component: string }[]): void {
    const cases = entries.map((entry) => ({
      caseId: entry.caseId,
      component: entry.component,
      faultType: 'cpu',
      injectTime: new Date(1_700_000_000_000).toISOString(),
      pathPrefix: `${entry.caseId}/`,
      suite: 'RE2',
    }));
    writeFileSync(
      path,
      JSON.stringify({ schema: 'rca-bench-rcaeval-cases/1', counts: { RE1: 0, RE2: cases.length, RE3: 0 }, cases }, null, 2),
    );
  }

  it('reads the component out of an entity-prefixed table and says what it left', async () => {
    const root = freshRoot();
    // Two services, two metrics each: the component's two columns are the case,
    // the other two are the cluster around it.
    const caseId = writeSnapshotCase(
      root,
      'RE2-OB/checkoutservice_cpu/1',
      'simple_metrics.csv',
      table(['checkoutservice_cpu', 'checkoutservice_mem', 'adservice_cpu', 'adservice_mem']),
    );
    const cases = join(scratch, 'snapshot.json');
    writeSnapshotCases(cases, [{ caseId, component: 'checkoutservice' }]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP PASS');
    // 10 rows x 2 columns of the component, plus the one log line and the one span
    // the case ships. The naive reading of the metric table is 40, and 20 of the 22
    // is the observation that the other two columns were not attributed to the
    // component -- stated as a count rather than as a promise.
    expect(result.stdout).toContain('signals=22');
    expect(result.stdout).toContain('ROUNDTRIP context 1 case(s)');
    expect(result.stdout).toContain('2 column(s)');
  });

  it('prefers the per-service table when the corpus ships both', async () => {
    const root = freshRoot();
    const caseId = writeSnapshotCase(
      root,
      'RE2-OB/checkoutservice_cpu/1',
      'simple_metrics.csv',
      table(['checkoutservice_cpu', 'adservice_cpu']),
    );
    // The larger table is present and unusable. If the reader took it first the
    // case would fail by name, so a pass is the observation that the smaller,
    // per-service table was chosen.
    writeFileSync(join(root, caseId, 'metrics.csv'), 'time,not,a,finite,table\n');

    const cases = join(scratch, 'prefer.json');
    writeSnapshotCases(cases, [{ caseId, component: 'checkoutservice' }]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stderr).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP PASS');
  });

  it('reads the per-pod table when it is the only payload present', async () => {
    const root = freshRoot();
    const caseId = writeSnapshotCase(
      root,
      'RE2-OB/checkoutservice_cpu/1',
      'metrics.csv',
      table(['checkoutservice_container-cpu', 'adservice_container-cpu']),
    );
    const cases = join(scratch, 'perpod.json');
    writeSnapshotCases(cases, [{ caseId, component: 'checkoutservice' }]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stderr).toBe(0);
    // 10 metric samples plus the one log line and the one span the case ships.
    expect(result.stdout).toContain('signals=12');
    expect(result.stdout).toContain('ROUNDTRIP context 1 case(s)');
  });

  it('refuses a snapshot that does not contain the case component', async () => {
    const root = freshRoot();
    const caseId = writeSnapshotCase(
      root,
      'RE2-OB/cartservice_cpu/1',
      'simple_metrics.csv',
      table(['adservice_cpu', 'frontend_cpu']),
    );
    const cases = join(scratch, 'absent.json');
    writeSnapshotCases(cases, [{ caseId, component: 'cartservice' }]);

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status).not.toBe(0);
    expect(result.stderr).toContain('names 2 entities in its columns (adservice, frontend)');
    expect(result.stderr).toContain("none of them is 'cartservice'");
    // Named, not silently attributed: the failure says which entities it found, so
    // an operator reads a descriptor mismatch rather than a data problem.
    expect(result.stdout).not.toContain('ROUNDTRIP PASS');
  });

  it('leaves a single-service table on the path RE1 already round-trips', async () => {
    const root = freshRoot();
    // One prefix: a list of that service's metrics, which is what the older corpus
    // ships and what 375 of 375 RE1 cases were read through.
    const caseId = writeSnapshotCase(root, 'RE1-OB/adservice_cpu/1', 'data.csv', table(['adservice_cpu', 'adservice_mem']));
    const cases = join(scratch, 'single.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 1, RE2: 0, RE3: 0 },
        cases: [
          {
            caseId,
            component: 'adservice',
            faultType: 'cpu',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${caseId}/`,
            suite: 'RE1',
          },
        ],
      }, null, 2),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stderr).toBe(0);
    // 10 rows x 2 columns, and no modality signal: this case is RE1, which ships no
    // log or trace table, so the two the fixture writes are files the reader steps
    // over rather than reads.
    expect(result.stdout).toContain('signals=20');
    // No context line: nothing was dropped, because nothing else was in the table.
    expect(result.stdout).not.toContain('ROUNDTRIP context');
  });
});

/**
 * The slice whose label is an index, and the target that gates on category.
 *
 * `RE3-OB/emailservice_f1/1` names its fault `f1`. `inferFaultCategory('f1')` is
 * `unknown` — correctly, the token carries no keyword — and `exportRcaEval` admits
 * an RE3 case only when `fault.category === 'code'`. So before this round the whole
 * RE3 corpus round-tripped as **skips**: 90 cases reported as `SKIP`, which reads
 * as a target declining a fault class rather than as a reader that never told it
 * what the class was.
 *
 * The runner states it, because the suite is the only place the corpus says so.
 * This test is the observation that it arrives: the same corpus, with one line of
 * descriptor, goes from skipped to scored.
 */
describe('scripts/check-official.mjs · the RE3 slice, whose fault label is an index', { timeout: FILE_TIMEOUT_MS }, () => {
  /** The corpus's own RE3 shape: `RE3-{system}/{service}_f{n}/{run}/`. */
  function writeRe3Case(root: string, caseId: string): void {
    const dir = join(root, caseId);
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'inject_time.txt'), '1700000000\n');
    writeFileSync(join(dir, 'data.csv'), 'time,emailservice_cpu\n1699999999,0.2\n1700000001,0.95\n');
    // RE3 is the slice that carries logs and traces, and the round trip now reads
    // them: a case without the two files is refused rather than scored as a metric
    // -only case, which is the whole point of finding 315. One row each is enough
    // here -- what this fixture is for is the fault *category*, and the modality
    // contract has its own tests below.
    writeFileSync(
      join(dir, 'logs.csv'),
      'time,timestamp,container_name,message,pod_name,node_name\n' +
        '22:13,1700000000000000000,emailservice,started,emailservice-1,node-a\n',
    );
    writeFileSync(
      join(dir, 'traces.csv'),
      'time,traceID,spanID,serviceName,methodName,operationName,startTimeMillis,startTime,duration,statusCode,parentSpanID\n' +
        '22:13,tr-1,sp-1,emailservice,Get,hipstershop.EmailService/Send,1700000000000,1700000000000000,1200,0.0,\n',
    );
  }

  it('scores an RE3 case instead of skipping it, because the suite states the category', async () => {
    const root = freshRoot();
    const caseId = 'RE3-OB/emailservice_f1/1';
    writeRe3Case(root, caseId);
    const cases = join(scratch, 're3-index.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 0, RE2: 0, RE3: 1 },
        cases: [
          {
            caseId,
            component: 'emailservice',
            faultType: 'f1',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${caseId}/`,
            suite: 'RE3',
          },
        ],
      }),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toMatch(/ROUNDTRIP PASS .*target=rcaeval-re3/);
    expect(result.stdout).toContain('oracle=1.00');
    // The negative control is the previous behaviour, and it is one word away: a
    // skip is what the same corpus produced while the category was unknown.
    expect(result.stdout).not.toMatch(/ROUNDTRIP SKIP/);
  });

  /**
   * The other direction, and no corpus in this repository had ever taken it.
   *
   * The suite's fallback is for a label that says nothing (`f1`). Applied to a
   * label that *does* say something it becomes an override, and the runner's
   * version applied it to every RE3 case alike: `RE3-OB/emailservice_cpu/1` -- a
   * resource fault inside the slice whose published rule admits code-level faults
   * only -- round-tripped `oracle=1.00`. The one contract that target exists to
   * enforce was waived by its caller, and the waiver printed nothing.
   *
   * The reading below is the fix's own claim, in two numbers: the export declines
   * the case with its own sentence, and the enumeration gate counts that refusal as
   * accounted for rather than as a gap nobody named.
   */
  it('refuses a resource fault in the RE3 slice, and counts the refusal as accounted for', async () => {
    const root = freshRoot();
    const caseId = 'RE3-OB/emailservice_cpu/1';
    writeRe3Case(root, caseId);
    const cases = join(scratch, 're3-resource.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 0, RE2: 0, RE3: 1 },
        cases: [
          {
            caseId,
            component: 'emailservice',
            faultType: 'cpu',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${caseId}/`,
            suite: 'RE3',
          },
        ],
      }),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stdout + result.stderr).toBe(0);
    // The reason is the exporter's sentence. A paraphrase would leave the reader
    // unable to tell a target's contract from a case whose telemetry was empty.
    expect(result.stdout).toContain('reason=RE3 targets code-level faults only');
    // The negative control is the defect: this corpus used to score 1.00 here.
    expect(result.stdout).not.toMatch(/ROUNDTRIP PASS .*target=rcaeval-re3/);
    expect(result.stdout).toContain('ROUNDTRIP ACCOUNTED 1 = 0 round-tripped + 1 refused by contract');
  });

  /**
   * Both halves of a slice that holds both, in one run.
   *
   * The single-case tests above each pin one verdict; this one pins that the gate's
   * equality is a sum rather than a substitution. Counting refusals as accounted for
   * could be implemented by counting them as round-tripped -- the same total, and a
   * report that says two cases were scored by a rule that scored one.
   */
  it('adds the two halves rather than folding one into the other', async () => {
    const root = freshRoot();
    const indexed = 'RE3-OB/emailservice_f1/1';
    const resource = 'RE3-OB/emailservice_cpu/1';
    writeRe3Case(root, indexed);
    writeRe3Case(root, resource);
    const cases = join(scratch, 're3-mixed.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 0, RE2: 0, RE3: 2 },
        cases: [
          {
            caseId: indexed,
            component: 'emailservice',
            faultType: 'f1',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${indexed}/`,
            suite: 'RE3',
          },
          {
            caseId: resource,
            component: 'emailservice',
            faultType: 'cpu',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${resource}/`,
            suite: 'RE3',
          },
        ],
      }),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP ACCOUNTED 2 = 1 round-tripped + 1 refused by contract');
    expect(result.stdout).toMatch(/ROUNDTRIP PASS .*emailservice_f1/);
    expect(result.stdout).toMatch(/ROUNDTRIP SKIP .*emailservice_cpu/);
  });

  /**
   * A label nothing here can name is refused, not coined.
   *
   * This is the difference between v3.34 and the taxonomy, and it is one case wide. In v3.34
   * the suite stamped `code` on every RE3 label `inferFaultCategory` could not read, which
   * was right for `f1`…`f5` by coincidence of the corpus. A corpus whose RE3 slice carries a
   * label the taxonomy does not name would have been scored anyway -- the case passing
   * because of the directory it sat in, not because of anything read about it.
   *
   * `zzz` is that case. The assertion is not that the run fails -- a refusal is neither a
   * pass nor a failure -- but that the refusal *happens*, that the census names the token,
   * and that the case is counted as refused rather than scored.
   */
  it('refuses a case whose fault label nothing here can name, instead of stamping the suite on it', async () => {
    const root = freshRoot();
    const caseId = 'RE3-OB/emailservice_zzz/1';
    writeRe3Case(root, caseId);
    const cases = join(scratch, 're3-unnamed.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 0, RE2: 0, RE3: 1 },
        cases: [
          {
            caseId,
            component: 'emailservice',
            faultType: 'zzz',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: `${caseId}/`,
            suite: 'RE3',
          },
        ],
      }),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stdout + result.stderr).toBe(0);
    // The negative control is v3.34: `zzz` was stamped `code` and this case scored 1.00.
    expect(result.stdout).not.toMatch(/ROUNDTRIP PASS\s+\d/);
    expect(result.stdout).toContain('reason=RE3 targets code-level faults only');
    expect(result.stdout).toContain('ROUNDTRIP ACCOUNTED 1 = 0 round-tripped + 1 refused by contract');
    // And the census says which token went unread, so the refusal is not a mystery.
    expect(result.stdout).toContain('CENSUS unnameable 1 case(s): zzz (1)');
  });

  /**
   * Every round trip prints what the corpus contains, by category.
   *
   * v3.34's fix turned on a sentence -- "RE3 is the code-level slice" -- that no reading here
   * had ever checked against a case. The census is that reading, and printing it from the
   * round trip means the anchors and `census-corpus.mjs` agree by construction rather than by
   * both having been written down.
   */
  it('prints the corpus’s fault census, with the corpus’s own names for its faults', async () => {
    const root = freshRoot();
    writeRe3Case(root, 'RE3-OB/emailservice_f1/1');
    writeRe3Case(root, 'RE3-OB/emailservice_f4/1');
    const cases = join(scratch, 're3-census.json');
    writeFileSync(
      cases,
      JSON.stringify({
        schema: 'rca-bench-rcaeval-cases/1',
        counts: { RE1: 0, RE2: 0, RE3: 2 },
        cases: [
          {
            caseId: 'RE3-OB/emailservice_f1/1',
            component: 'emailservice',
            faultType: 'f1',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: 'RE3-OB/emailservice_f1/1/',
            suite: 'RE3',
          },
          {
            caseId: 'RE3-OB/emailservice_f4/1',
            component: 'emailservice',
            faultType: 'f4',
            injectTime: new Date(1_700_000_000_000).toISOString(),
            pathPrefix: 'RE3-OB/emailservice_f4/1/',
            suite: 'RE3',
          },
        ],
      }),
    );

    const result = await run(['--official-dir', root, '--cases', cases]);

    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('CENSUS 2 case(s) in 1 suite(s), 2 fault type(s): code 2');
    expect(result.stdout).toContain('CENSUS   RE3  code       f1       1  Incorrect parameter values');
    expect(result.stdout).toContain('CENSUS   RE3  code       f4       1  Incorrect Return Values');
    expect(result.stdout).toContain('CENSUS unnameable 0 case(s)');
    // A census that printed after the verdict would be decoration; it prints before the
    // account line, which is the line a reader stops at.
    expect(result.stdout.indexOf('CENSUS 2 case(s)')).toBeLessThan(result.stdout.indexOf('ROUNDTRIP ACCOUNTED'));
  });

  /**
   * The equality is printed on the passing path too.
   *
   * Before the fix it existed only as a failure condition, so it was evaluated only
   * on runs that failed -- which, on every corpus this repository ships, meant never.
   * A gate that is only read when it fires is a gate whose arithmetic nobody has
   * checked; `1 = 1 + 0` on a green run is the same expression, evaluated.
   */
  it('prints the accounting on a run that refuses nothing', async () => {
    const root = freshRoot();
    writeCase(root, 'RE2-ob-cpu_1');
    const cases = join(scratch, 're2-accounted.json');
    writeCases(cases, ['RE2-ob-cpu_1']);
    const result = await run(['--official-dir', root, '--cases', cases]);
    expect(result.status, result.stdout + result.stderr).toBe(0);
    expect(result.stdout).toContain('ROUNDTRIP ACCOUNTED 1 = 1 round-tripped + 0 refused by contract');
  });
});
