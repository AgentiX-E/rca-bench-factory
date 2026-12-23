import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';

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
  'scripts/derive-fault-golden.mjs',
  'scripts/score-fault-extraction.mjs',
];


/**
 * The contract the two fault-extraction scripts publish.
 *
 * Neither is covered by the scorer's unit tests, and the reason is the same in
 * both cases: the unit tests import the *module*, and what these files own is
 * the part that only exists in a process -- argument handling, the key read, the
 * envelope on the prediction artefact, and above all the exit codes.
 *
 * The exit codes are the point. The fourth CI anchor failed twelve times in a
 * row without producing a single measurement, and one of the reasons nobody read
 * the failures is that "the job is red" was the only fact the status carried.
 * Here `2` means the model is not good enough yet -- a real result -- and `3`
 * means the pipeline produced no usable answer. Those call for different work,
 * so a suite that does not pin them would let the distinction rot.
 *
 * The derive script is exercised with **no key set**, which is the only state it
 * can be tested in here: it reads `RCA_BENCH_LLM_API_KEY` and this sandbox has
 * none. That is deliberate rather than a limitation -- the missing-key path is
 * the one that has to work, and asserting the message names the variable is what
 * makes a misconfigured workflow diagnosable in one line instead of one run.
 *
 * No mocking library is involved; `check-no-mock` stays green.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const DERIVE = resolve(ROOT, 'scripts', 'derive-fault-golden.mjs');
const SCORE = resolve(ROOT, 'scripts', 'score-fault-extraction.mjs');
const DATASET = resolve(ROOT, 'golden-master', 'fault-extraction', 'samples.json');

/** How many samples the shipped key holds, read rather than pinned. */
function datasetSamples(): number {
  return (JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: unknown[] }).samples.length;
}

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

function run(script: string, args: string[], env: Record<string, string> = {}): Outcome {
  try {
    const stdout = execFileSync(process.execPath, [script, ...args], {
      encoding: 'utf8',
      cwd: ROOT,
      env: { ...process.env, ...env },
    });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? -1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' };
  }
}

/**
 * Run a script with an environment that has the key *removed*.
 *
 * `execFileSync`'s `env` replaces rather than merges when it is passed without
 * spreading, and this suite wants the key gone without also losing `PATH`. The
 * copy is built explicitly so the two intents are separate.
 */
function runWithoutKey(script: string, args: string[]): Outcome {
  const env: Record<string, string> = {};
  for (const [k, v] of Object.entries(process.env)) {
    if (v !== undefined && !k.startsWith('RCA_BENCH_LLM_')) {
      env[k] = v;
    }
  }
  try {
    const stdout = execFileSync(process.execPath, [script, ...args], { encoding: 'utf8', cwd: ROOT, env });
    return { status: 0, stdout, stderr: '' };
  } catch (error) {
    const e = error as { status?: number; stdout?: string; stderr?: string };
    return { status: e.status ?? -1, stdout: e.stdout ?? '', stderr: e.stderr ?? '' };
  }
}

/** A prediction artefact with the envelope the scorer expects. */
function writePredictions(dir: string, predictions: unknown[], schema = 'rca-bench-fault-extraction-predictions/1'): string {
  const path = join(dir, 'predictions.json');
  writeFileSync(path, JSON.stringify({ schema, predictions }));
  return path;
}

/**
 * A readings file holding one entry, and only the fields the coverage line reads.
 *
 * The reading is not a prediction artefact and the command does not score it: the line states what
 * the recorded reading *answered* against the key it was taken from, so the entry needs its sample
 * rows and its status and nothing else -- a fixture that filled in the totals would be testing a
 * field this path never reads.
 */
function writeReadings(dir: string, status: string, ids: string[]): string {
  const path = join(dir, `readings-${status}.json`);
  writeFileSync(
    path,
    JSON.stringify({
      schema: 'rca-bench-fault-extraction-readings/1',
      readings: [{ status, samples: ids.map((id) => ({ id, expected: {}, answered: {} })) }],
    }),
  );
  return path;
}

let workdir = '';

beforeAll(() => {
  workdir = mkdtempSync(join(tmpdir(), 'fault-extraction-scripts-'));
});

afterAll(() => {
  if (workdir !== '') {
    rmSync(workdir, { recursive: true, force: true });
  }
});

describe('scripts/derive-fault-golden.mjs · the key read', () => {
  it('refuses to run without a key, and names the variable', () => {
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'unused.json')]);
    // Without this the failure would surface as a 401 from inside an adapter,
    // three steps later, and read like a provider problem.
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/RCA_BENCH_LLM_API_KEY is not set/);
  });

  it('says the key is read nowhere else, so a reader knows where to look', () => {
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'unused.json')]);
    expect(result.stderr).toMatch(/read here and nowhere else/);
  });

  it('requires --out rather than defaulting the artefact into the tree', () => {
    const result = runWithoutKey(DERIVE, []);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/--out is required/);
  });

  it('prints usage and exits 0 for --help, without a key', () => {
    const result = runWithoutKey(DERIVE, ['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/usage: node scripts\/derive-fault-golden\.mjs/);
  });

  it('rejects an unknown argument rather than ignoring it', () => {
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'x.json'), '--typo']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/unknown argument '--typo'/);
  });

  it('checks the key before it reads the dataset, so a bad key is not a data error', () => {
    // A `--dataset` pointing at nothing with no key must report the key. The
    // ordering is the assertion: the first thing an operator reads should be the
    // thing that is actually wrong.
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'x.json'), '--dataset', '/nonexistent.json']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/RCA_BENCH_LLM_API_KEY is not set/);
  });
});

/**
 * The budget the suite below runs under.
 *
 * It states none until v3.97, and `scripts/check-test-budgets.mjs` named it on a full
 * run: `the provider is configuration, not a code path` measured **1 038 ms** under
 * four workers against **202 ms** run alone. The test spawns `derive-fault-golden.mjs`
 * with a rejected provider, so its cost is a process start charged by the scheduler
 * rather than by the script -- and 202 ms is a fifth of the way to nothing.
 *
 * 30 000 ms is the estate's tightest declaration for a file that spawns, as for its
 * siblings.
 */
const SUITE_BUDGET_MS = 30_000;

describe('scripts/derive-fault-golden.mjs · the provider is configuration, not a code path', { timeout: SUITE_BUDGET_MS }, () => {
  it('names the provider variable when an unknown provider is configured', () => {
    // The point of the registry: a run against a provider nobody registered must
    // say so, rather than quietly falling back and reporting a DeepSeek number
    // as if it were the requested provider's.
    const result = run(DERIVE, ['--out', join(workdir, 'x.json')], {
      RCA_BENCH_LLM_PROVIDER: 'gemini',
      RCA_BENCH_LLM_API_KEY: 'irrelevant-because-the-provider-is-rejected',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/unknown LLM provider 'gemini'/);
  });

  it('lists the providers it does know, so the fix is readable', () => {
    const result = run(DERIVE, ['--out', join(workdir, 'x.json')], {
      RCA_BENCH_LLM_PROVIDER: 'gemini',
      RCA_BENCH_LLM_API_KEY: 'k',
    });
    expect(result.stderr).toMatch(/deepseek/);
    expect(result.stderr).toMatch(/openai/);
    expect(result.stderr).toMatch(/anthropic/);
  });

  it('reports the provider problem before the key problem', () => {
    // With both wrong, the provider is the first thing to fix, because a key for
    // the wrong provider is not a key at all. Ordering is the assertion.
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'x.json')]);
    const bothWrong = run(DERIVE, ['--out', join(workdir, 'x.json')], {
      RCA_BENCH_LLM_PROVIDER: 'gemini',
    });
    expect(result.stderr).toMatch(/RCA_BENCH_LLM_API_KEY is not set/);
    expect(bothWrong.stderr).toMatch(/unknown LLM provider/);
    expect(bothWrong.stderr).not.toMatch(/API_KEY is not set/);
  });

  it('accepts a vendor-style alias so an existing secret name keeps working', () => {
    // Configuration is written by people, who name a secret after the vendor.
    // `claude` must resolve to anthropic rather than erroring.
    const result = run(DERIVE, ['--out', join(workdir, 'x.json')], {
      RCA_BENCH_LLM_PROVIDER: 'claude',
    });
    // No key is available in this sandbox, so the run stops at the key check --
    // which is exactly the proof that the alias was accepted: an unresolvable
    // provider would have exited on the provider check instead.
    expect(result.stderr).not.toMatch(/unknown LLM provider/);
    expect(result.stderr).toMatch(/RCA_BENCH_LLM_API_KEY is not set/);
  });

  it('says nothing about a provider when none is configured', () => {
    // The default path must not require the variable to be set.
    const result = runWithoutKey(DERIVE, ['--out', join(workdir, 'x.json')]);
    expect(result.stderr).not.toMatch(/unknown LLM provider/);
  });

  it('advertises the provider variable in its own help', () => {
    const result = runWithoutKey(DERIVE, ['--help']);
    expect(result.stdout).toMatch(/RCA_BENCH_LLM_PROVIDER/);
  });

  it('refuses a patience that is not a number before the loop, and writes no artefact', () => {
    // A configuration error is "we never asked", not "the model answered badly":
    // it belongs to exit 1 with no predictions file. Paid as a transport failure
    // it would run every sample, write an artefact of timeouts and exit 2.
    const out = join(workdir, 'bad-patience-artefact.json');
    const result = run(DERIVE, ['--out', out], {
      RCA_BENCH_LLM_API_KEY: 'k',
      RCA_BENCH_LLM_TIMEOUT_MS: 'abc',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/LLM timeout must be a positive finite number of milliseconds/);
    expect(existsSync(out)).toBe(false);
  });

  it('refuses a patience larger than a timer holds before the loop, and writes no artefact', () => {
    // 3_000_000_000 ms is a timer overflow: Node would set it to 1 ms and abort
    // every request at once. It is refused by name, with the bound it crossed.
    const out = join(workdir, 'overflow-patience-artefact.json');
    const result = run(DERIVE, ['--out', out], {
      RCA_BENCH_LLM_API_KEY: 'k',
      RCA_BENCH_LLM_TIMEOUT_MS: '3000000000',
    });
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/at most 2147483647 ms/);
    expect(existsSync(out)).toBe(false);
  });
});

describe('scripts/score-fault-extraction.mjs · the exit codes', () => {
  it('exits 0 and reports MET when every graded sample is fully right', () => {
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as {
      samples: Array<{ id: string; expected: unknown }>;
    };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s) => ({
        sampleId: s.id,
        parseOk: true,
        validationValid: true,
        extracted: s.expected,
      })),
    );
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/M1 exit condition: MET/);
    // Read from the dataset rather than pinned: the corpus grew from 19 to 30 in v2.45 and a
    // literal here would have turned a corpus edit into a failed test about the scorer.
    const n = dataset.samples.length;
    expect(result.stdout).toContain(`strict all-fields: ${n}/${n} (100.0%)`);
  });

  it('exits 2, not 1, when the measurement exists and misses the threshold', () => {
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as {
      samples: Array<{ id: string; expected: unknown }>;
    };
    // Only the first four are answered correctly, so the strict rate is well
    // under the threshold while every sample still grades.
    const path = writePredictions(
      workdir,
      dataset.samples.map((s, i) => ({
        sampleId: s.id,
        parseOk: true,
        validationValid: true,
        extracted: i < 4 ? s.expected : { type: 'wrong-type' },
      })),
    );
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(2);
    expect(result.stderr).toMatch(/M1 exit condition NOT met/);
    expect(result.stderr).toMatch(/threshold 70%/);
  });

  it('exits 3, not 2, when there is no graded sample at all', () => {
    // The distinction the whole script exists for. `2` is a result about the
    // model; `3` is a defect in the wiring, and the numbers to read are the
    // parse and validation rates rather than the accuracy.
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string }> };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s) => ({ sampleId: s.id, parseOk: false })),
    );
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(3);
    expect(result.stderr).toMatch(/No graded sample/);
    expect(result.stdout).toMatch(/strict all-fields: 0\/0 \(n\/a\)/);
  });

  it('exits 1 when the prediction count does not match the dataset', () => {
    const path = writePredictions(workdir, [{ sampleId: 'only-one', parseOk: false }]);
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(1);
    // The denominator comes from the dataset, not from a literal: the message's whole job is to
    // name how many samples were expected.
    const n = datasetSamples();
    expect(result.stderr).toContain(`${n} sample(s) but 1 prediction(s)`);
  });

  it('exits 1 on a prediction artefact with the wrong schema', () => {
    const path = writePredictions(workdir, [], 'something-else/1');
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/has schema 'something-else\/1'/);
  });

  it('exits 1 on an artefact that is an array rather than an envelope', () => {
    const path = join(workdir, 'array.json');
    writeFileSync(path, JSON.stringify([]));
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/is not an object/);
  });

  it('exits 1 when the predictions file does not exist', () => {
    const result = run(SCORE, ['--predictions', join(workdir, 'absent.json')]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/fatal:/);
  });

  it('exits 1 when --predictions is omitted', () => {
    const result = run(SCORE, []);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/--predictions is required/);
  });

  it('prints usage and exits 0 for --help', () => {
    const result = run(SCORE, ['--help']);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(/usage: node scripts\/score-fault-extraction\.mjs/);
  });

  it('rejects an unknown argument rather than ignoring it', () => {
    const result = run(SCORE, ['--predictions', join(workdir, 'x.json'), '--typo']);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/unknown argument '--typo'/);
  });

  it('does not read an LLM key, so a scoring run needs no credential', () => {
    // Reproducibility rests on this: scoring recorded predictions makes no
    // network call, so the same artefact scores the same way tomorrow.
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string; expected: unknown }> };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s) => ({ sampleId: s.id, parseOk: true, validationValid: true, extracted: s.expected })),
    );
    const result = runWithoutKey(SCORE, ['--predictions', path]);
    expect(result.status).toBe(0);
  });

  it('treats an unknown sample id in the artefact as an error, not a miss', () => {
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string }> };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s, i) => ({
        sampleId: i === 0 ? 'renamed' : s.id,
        parseOk: false,
      })),
    );
    const result = run(SCORE, ['--predictions', path]);
    expect(result.status).toBe(1);
    expect(result.stderr).toMatch(/no prediction for sample 'resource-cpu-saturation-checkout'/);
  });
});

describe('scripts/score-fault-extraction.mjs · the report it prints', () => {
  it('prints both denominators for every scored field', () => {
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string; expected: unknown }> };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s, i) => ({
        sampleId: s.id,
        parseOk: true,
        validationValid: true,
        extracted: i === 0 ? { type: 'wrong' } : s.expected,
      })),
    );
    const result = run(SCORE, ['--predictions', path]);
    for (const field of ['type', 'category', 'component', 'description']) {
      expect(result.stdout).toMatch(new RegExp(`${field}\\s*: graded \\d+/\\d+ \\(.*\\)  overall \\d+/\\d+`));
    }
  });

  it('reports the four state counts separately, so a parse failure is visible', () => {
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string; expected: unknown }> };
    const path = writePredictions(
      workdir,
      dataset.samples.map((s, i) => ({
        sampleId: s.id,
        parseOk: i !== 0,
        validationValid: true,
        ...(i === 0 ? {} : { extracted: s.expected }),
      })),
    );
    const result = run(SCORE, ['--predictions', path]);
    expect(result.stdout).toMatch(/unparseable\s*: 1/);
    // One sample withheld from the denominator, whatever the corpus size is.
    expect(result.stdout).toMatch(
      new RegExp(`graded\\s*: ${dataset.samples.length - 1}/${dataset.samples.length} \\(`),
    );
  });

  it('states what the recorded reading answered against the key it was taken from', () => {
    // The defect this line closes: `readings.json` is self-consistent and its coverage was
    // invisible, so "the reading answers 30 of the 30 it was taken from" and "30 of the 32 the
    // key holds now" were the same file read two ways and nothing said which reading was running.
    // Two samples are withheld here so the sentence has to name them, which is the half a count
    // alone cannot state.
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string; expected: unknown }> };
    const answered = dataset.samples.slice(0, dataset.samples.length - 2).map((s) => s.id);
    const withheld = dataset.samples.slice(-2).map((s) => s.id);
    const predictions = writePredictions(
      workdir,
      dataset.samples.map((s) => ({ sampleId: s.id, parseOk: true, validationValid: true, extracted: s.expected })),
    );
    const result = run(SCORE, ['--predictions', predictions, '--record', writeReadings(workdir, 'current', answered)]);
    const expected =
      `the reading answers ${answered.length} of the ${dataset.samples.length} sample(s) the key holds; ` +
      `unanswered: ${withheld.join(', ')}`;
    expect(result.stdout).toContain(`record         : ${expected}`);
    // The reading is scored by the same arithmetic the report uses, and the two denominators are
    // deliberately not the same number: the report grades every sample this run answered, and the
    // record states how many of the key's samples its own answers cover.
    expect(result.stdout).toContain(`graded: ${dataset.samples.length}/${dataset.samples.length} (`);
  });

  it('says a record has no current reading rather than printing a reading of zero', () => {
    // A file whose entries are all historical is not a reading of the rule in the tree. Reporting
    // "answers none of the 32" would be a number about a file rather than about a run, and the
    // reader would have no way to tell the two apart.
    const dataset = JSON.parse(readFileSync(DATASET, 'utf8')) as { samples: Array<{ id: string; expected: unknown }> };
    const predictions = writePredictions(
      workdir,
      dataset.samples.map((s) => ({ sampleId: s.id, parseOk: true, validationValid: true, extracted: s.expected })),
    );
    const readings = writeReadings(workdir, 'reverted', [dataset.samples[0]!.id]);
    const result = run(SCORE, ['--predictions', predictions, '--record', readings]);
    expect(result.stdout).toMatch(
      /record\s*: no reading recorded at .* is marked current \(0 of 1 are\), so there is no coverage to state/,
    );
  });
});

describe('scripts · the derive step is never reached without a key', () => {
  it('does not write an artefact when the key is missing', () => {
    const out = join(workdir, 'must-not-exist.json');
    const result = runWithoutKey(DERIVE, ['--out', out]);
    expect(result.status).toBe(1);
    // A zero-length or partial artefact would be scored on the next step and
    // reported as a model failure, which is the exact confusion this prevents.
    expect(() => readFileSync(out, 'utf8')).toThrow();
  });

  it('the scorer refuses an artefact the derive step never wrote', () => {
    const result = run(SCORE, ['--predictions', join(workdir, 'must-not-exist.json')]);
    expect(result.status).toBe(1);
  });
});

describe('scripts · the key never appears in either script', () => {
  it('reads the key by name only, with no literal in the source', () => {
    // A guard on the red line from the other side: `check-no-secrets` looks for
    // a credential-shaped *literal*, and this asserts the script does not carry
    // a default value either -- a placeholder that ships is worse than none.
    //
    // Only the derive script is checked here. The scorer is a separate
    // assertion below, and the first draft of this test looped over both and
    // failed on the scorer -- which is the correct behaviour of the scorer, not
    // a defect, and a good example of why an expectation written about "the
    // scripts" has to name which one it means.
    const source = readFileSync(DERIVE, 'utf8');
    expect(source).toMatch(/RCA_BENCH_LLM_API_KEY/);
    expect(source).not.toMatch(/RCA_BENCH_LLM_API_KEY\s*(\?\?|\|\|)\s*['"][^'"]+['"]/);
  });

  it('the scorer does not mention the key at all', () => {
    // Not an oversight: scoring makes no network call, so carrying the variable
    // name in that file would only invite someone to set it there.
    const source = readFileSync(SCORE, 'utf8');
    expect(source).not.toMatch(/RCA_BENCH_LLM_API_KEY/);
  });
});

describe('scripts/derive-fault-golden.mjs · it is a real process, not a shell fragment', () => {
  /**
   * `node --check` on each script -- and on a control that must fail.
   *
   * ## The defect this replaces
   *
   * The first version of this test was one statement:
   *
   *     const result = spawn(process.execPath, ['--check', script], { cwd: ROOT });
   *     expect(result.pid).toBeGreaterThan(0);
   *
   * and it carried two faults in that line.
   *
   * The first is that `spawn` is asynchronous and nothing ever joined the child:
   * the test finished while node was still starting, so no property of the run
   * was observed at all. The second, and the serious one, is that `pid > 0` is
   * true of a process that **exits with a syntax error** -- so the assertion the
   * title claims ("is valid JavaScript that Node accepts") was never made. A
   * script with an unbalanced quote would have passed this test, and the comment
   * above it says the test exists precisely to catch that.
   *
   * That is this campaign's recurring shape -- something that reports success
   * while doing nothing -- found here by the guard in
   * `coverage-writes-are-drained.test.ts`, which flagged the unjoined child
   * because a child that outlives its file can push coverage into the reporter
   * after the write array has been drained. The assertion defect is the more
   * serious half of what it turned up, and it is repaired below.
   *
   * ## The control
   *
   * `--check` exits non-zero on invalid input, and the second test demonstrates
   * that on a fixture rather than assuming it. Without the control, a misspelled
   * flag -- or a node that silently ignored `--check` -- would leave the first
   * loop passing over files it never examined, which is the same false-green one
   * level up.
   */
  const TMP = mkdtempSync(join(tmpdir(), 'rca-bench-syntax-'));
  afterAll(() => rmSync(TMP, { recursive: true, force: true }));

  it('is valid JavaScript that Node accepts', () => {
    for (const script of [DERIVE, SCORE]) {
      const result = spawnSync(process.execPath, ['--check', script], {
        encoding: 'utf8',
        cwd: ROOT,
      });
      expect(
        result.status,
        `${script} is not valid JavaScript:\n${result.stderr ?? ''}`,
      ).toBe(0);
    }
  });

  it('and the check above can fail, so a green run means the files were read', () => {
    const broken = join(TMP, 'broken.mjs');
    // `export const x = ;` is a syntax error node rejects at parse time; it
    // cannot be valid in any future version, which a runtime check could be.
    writeFileSync(broken, 'export const x = ;\n');
    const result = spawnSync(process.execPath, ['--check', broken], {
      encoding: 'utf8',
      cwd: ROOT,
    });
    expect(result.status, 'node --check accepted a file with a syntax error').not.toBe(0);
    expect(result.status, 'a missing file and a syntax error must be distinguishable').not.toBe(
      null,
    );
  });
});

/**
 * A sample that produced no answer, and whether the shipped report says why.
 *
 * Run `39901474902` scored `unparseable 19/19` in forty seconds. The reason was
 * printed to stdout, which this environment cannot read (finding 55), so the
 * artefact was the only channel and it carried `{ sampleId, parseOk: false }`
 * nineteen times. Recording the reason in the artefact is half the repair; this
 * test is the other half, because the scorer *re-declares* the fields it reads
 * and would have dropped them -- the artefact would have known why and the
 * report would have printed "(no reason recorded)" about a file that recorded
 * one. That is the same shape as the defect it fixes, one layer down.
 */
describe('scripts/score-fault-extraction.mjs · a sample that produced no answer carries its reason', () => {
  /** A one-sample dataset, so the artefact and the key agree and the report is short. */
  function oneSampleDataset(id: string): string {
    const path = join(workdir, `dataset-${id}.json`);
    writeFileSync(
      path,
      JSON.stringify({
        schema: 'rca-bench-fault-golden/2',
        types: ['cpu-saturation'],
        samples: [
          {
            id,
            incidentText: 'the pod sat pinned at its 500m limit',
            expected: { type: 'cpu-saturation', category: 'resource', component: 'checkout-api' },
          },
        ],
      }),
    );
    return path;
  }

  it('prints the artefact’s reason and the beginning of the response', () => {
    const id = 'carries-reason';
    const path = join(workdir, 'carries-reason.json');
    writeFileSync(
      path,
      JSON.stringify({
        schema: 'rca-bench-fault-extraction-predictions/1',
        predictions: [
          {
            sampleId: id,
            parseOk: false,
            parseError: 'response contains no JSON object',
            responseExcerpt: '{"error":{"message":"insufficient balance"}}',
          },
        ],
      }),
    );
    const out = run(SCORE, ['--predictions', path, '--dataset', oneSampleDataset(id)]);
    expect(out.stdout).toContain('response contains no JSON object');
    expect(out.stdout).toContain('insufficient balance');
  });

  it('prints a transport failure as a transport failure', () => {
    // A thrown request and a malformed answer both count as "not parseable" and
    // have different repairs: one is the network or the credential, the other is
    // the model's answer. The report keeps the distinction the artefact drew.
    const id = 'carries-transport';
    const path = join(workdir, 'carries-transport.json');
    writeFileSync(
      path,
      JSON.stringify({
        schema: 'rca-bench-fault-extraction-predictions/1',
        predictions: [
          { sampleId: id, parseOk: false, transportError: 'getaddrinfo ENOTFOUND api.deepseek.com' },
        ],
      }),
    );
    const out = run(SCORE, ['--predictions', path, '--dataset', oneSampleDataset(id)]);
    expect(out.stdout).toContain('ENOTFOUND');
  });
});
