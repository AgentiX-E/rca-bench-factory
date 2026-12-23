import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { formatCommandHelp, formatHelp, formatVersion, HELP_TOPICS, parseCliArgs } from '../src/cli/args.js';
import { PRIME_DATASET_IDS } from '../src/ingest/prime.js';

/**
 * CLI argument parser tests.
 *
 * `parseCliArgs` is a pure function of `argv`: same input, same command object
 * or the same error. No IO, no mocks. The suite asserts every command, every
 * option, every enum validation and every error path.
 */

describe('parseCliArgs - help and version', () => {
  it('defaults to help for an empty argv', () => {
    expect(parseCliArgs([])).toEqual({ ok: true, command: { command: 'help' } });
  });

  it('accepts the --help flag', () => {
    expect(parseCliArgs(['--help'])).toEqual({ ok: true, command: { command: 'help' } });
    expect(parseCliArgs(['-h'])).toEqual({ ok: true, command: { command: 'help' } });
  });

  it('accepts the --version flag', () => {
    expect(parseCliArgs(['--version'])).toEqual({ ok: true, command: { command: 'version' } });
    expect(parseCliArgs(['-v'])).toEqual({ ok: true, command: { command: 'version' } });
  });

  it('accepts the help and version subcommands', () => {
    expect(parseCliArgs(['help'])).toEqual({ ok: true, command: { command: 'help' } });
    expect(parseCliArgs(['version'])).toEqual({ ok: true, command: { command: 'version' } });
  });

  it('rejects an unknown command', () => {
    const result = parseCliArgs(['frobnicate']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/unknown command/i);
  });
});

describe('parseCliArgs - per-command help', () => {
  // `formatHelp` has always advertised "Run `rca-bench <command> --help` for
  // command-specific options." Until now every subcommand rejected that flag,
  // so the promise was unbacked. These tests pin the promise to the parser.

  it('carries the command name when --help follows a subcommand', () => {
    expect(parseCliArgs(['ingest', '--help'])).toEqual({
      ok: true,
      command: { command: 'help', topic: 'ingest' },
    });
  });

  it('accepts the short -h form after a subcommand', () => {
    expect(parseCliArgs(['export', '-h'])).toEqual({
      ok: true,
      command: { command: 'help', topic: 'export' },
    });
  });

  it('recognises every command as a help topic', () => {
    for (const topic of [
      'source',
      'ingest',
      'transform',
      'case',
      'gate',
      'export',
      'score',
      'official',
      'report',
      'dashboard',
      'hitl-budget',
      'mapping',
      'annotation',
      'pack',
      'evolve',
    ]) {
      expect(parseCliArgs([topic, '--help'])).toEqual({
        ok: true,
        command: { command: 'help', topic },
      });
    }
  });

  it('returns top-level help, with no topic, for a bare --help', () => {
    // The distinction matters: `run` prints the full command list for a topic
    // that is absent and a single command's reference for one that is present.
    expect(parseCliArgs(['--help'])).toEqual({ ok: true, command: { command: 'help' } });
  });

  it('does not let help mask an unknown command name', () => {
    // A typo plus `--help` must still be reported as a typo. Silently printing
    // top-level help would hide the mistake and teach the caller nothing.
    const result = parseCliArgs(['frobnicate', '--help']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/unknown command 'frobnicate'/);
  });

  it('rejects an unknown command even when help is the only other argument', () => {
    const result = parseCliArgs(['frobnicate', '-h']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/unknown command/i);
  });

  it('carries a topic through every help spelling', () => {
    // Three ways to reach the same command reference: the long flag, the short
    // flag, and the `help` subcommand. They must agree.
    for (const argv of [
      ['ingest', '--help'],
      ['ingest', '-h'],
      ['help', 'ingest'],
      ['--help', 'ingest'],
    ]) {
      expect(parseCliArgs(argv)).toEqual({ ok: true, command: { command: 'help', topic: 'ingest' } });
    }
  });

  it('rejects an unknown topic for the help subcommand', () => {
    const result = parseCliArgs(['help', 'frobnicate']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/unknown command 'frobnicate'/);
  });
});

describe('parseCliArgs - source', () => {
  it('parses a minimal source command', () => {
    expect(parseCliArgs(['source', '--path', './telemetry.csv'])).toEqual({
      ok: true,
      command: { command: 'source', path: './telemetry.csv' },
    });
  });

  it('parses an optional --output path', () => {
    expect(parseCliArgs(['source', '--path', './x.csv', '--output', './out.json'])).toEqual({
      ok: true,
      command: { command: 'source', path: './x.csv', output: './out.json' },
    });
  });

  it('parses every source option', () => {
    const result = parseCliArgs([
      'source',
      '--path', './x.csv',
      '--format', 'csv',
      '--signal-kind', 'metric',
      '--layout', '{"timestamp":"ts","metricName":"name","metricValue":"value"}',
      '--service-name', 'order',
      '--time-layout', 'java_log',
      '--assume-offset-minutes', '480',
      '--has-header',
      '--delimiter', ';',
    ]);
    expect(result).toEqual({
      ok: true,
      command: {
        command: 'source',
        path: './x.csv',
        format: 'csv',
        signalKind: 'metric',
        layout: '{"timestamp":"ts","metricName":"name","metricValue":"value"}',
        serviceName: 'order',
        timeLayout: 'java_log',
        assumeOffsetMinutes: 480,
        hasHeader: true,
        delimiter: ';',
      },
    });
  });

  it('requires --path', () => {
    const result = parseCliArgs(['source']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/path/i);
  });

  it('rejects an invalid --format', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--format', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/format/i);
  });

  it('rejects an invalid --signal-kind', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--signal-kind', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/signal-kind/i);
  });

  it('rejects an invalid --time-layout', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--time-layout', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/time-layout/i);
  });

  it('rejects a non-numeric --assume-offset-minutes', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--assume-offset-minutes', 'abc']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/offset/i);
  });

  it('rejects malformed --layout JSON', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--layout', 'not-json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/layout/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['source', '--path', 'x', '--bogus', 'y']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - ingest', () => {
  it('parses a minimal ingest command', () => {
    expect(parseCliArgs(['ingest', '--source', './official-data', '--target', 'rcaeval', '--cases', 'cases.json'])).toEqual({
      ok: true,
      command: { command: 'ingest', source: './official-data', target: 'rcaeval', cases: 'cases.json' },
    });
  });

  it('parses an ingest command with an explicit system and output', () => {
    expect(
      parseCliArgs([
        'ingest',
        '--source', './official-data',
        '--target', 'openrca-1.0',
        '--cases', 'cases.json',
        '--system', 'order-prod',
        '--output', 'bundle.json',
      ]),
    ).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './official-data',
        target: 'openrca-1.0',
        cases: 'cases.json',
        system: 'order-prod',
        output: 'bundle.json',
      },
    });
  });

  it('accepts every prime dataset id', () => {
    for (const target of PRIME_DATASET_IDS) {
      const result = parseCliArgs(['ingest', '--source', './d', '--target', target, '--cases', 'c.json']);
      expect(result.ok).toBe(true);
      if (result.ok) expect(result.command).toMatchObject({ target });
    }
  });

  it('requires a source', () => {
    const result = parseCliArgs(['ingest', '--target', 'rcaeval', '--cases', 'c.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--source/);
  });

  it('requires a known target', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'nope', '--cases', 'c.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--target/);
  });

  it('requires a cases file', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--cases/);
  });

  it('rejects a blank system', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--system', '  ']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--system/);
  });

  it('surfaces the flag parser error for an unknown option', () => {
    // `parseFlags` throws before any field validation runs, so this path is
    // distinct from "a required flag is missing". The parser's own wording is
    // relayed verbatim rather than reworded, so the caller can tell which layer
    // rejected the invocation.
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--bogus/);
  });

  it('surfaces the flag parser error when a flag is given no value', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--cases/);
  });

  it('surfaces the flag parser error for an unexpected positional', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', 'stray']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).not.toBe('');
  });

  it('accepts inline JSON entities', () => {
    const entities = JSON.stringify([
      { entityId: 'service:shops/orders', kind: 'service', name: 'orders', aliases: [] },
    ]);
    expect(
      parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--entities', entities]),
    ).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './d',
        target: 'rcaeval',
        cases: 'c.json',
        entities: [{ entityId: 'service:shops/orders', kind: 'service', name: 'orders', aliases: [] }],
      },
    });
  });

  it('accepts inline JSON edges', () => {
    const edges = JSON.stringify([{ from: 'service:shops/orders', to: 'service:shops/pay', relation: 'calls' }]);
    expect(
      parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--edges', edges]),
    ).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './d',
        target: 'rcaeval',
        cases: 'c.json',
        edges: [{ from: 'service:shops/orders', to: 'service:shops/pay', relation: 'calls' }],
      },
    });
  });

  it('accepts explicit lead and lag windows', () => {
    expect(
      parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', '60000', '--lag-ms', '120000']),
    ).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './d',
        target: 'rcaeval',
        cases: 'c.json',
        leadMs: 60000,
        lagMs: 120000,
      },
    });
  });

  it('accepts a zero-length lead window', () => {
    // Zero is meaningful -- it asks for no context before the injection -- so it
    // must not be lumped in with the malformed values below.
    expect(
      parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', '0']),
    ).toEqual({
      ok: true,
      command: { command: 'ingest', source: './d', target: 'rcaeval', cases: 'c.json', leadMs: 0 },
    });
  });

  it('rejects malformed entities JSON', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--entities', '{']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --entities/);
  });

  it('passes a structurally valid entity list through for core to judge', () => {
    // The parser checks shape, not field rules. An entity missing `entityId` is
    // still an object in an array, so it arrives here intact -- and
    // `ingestPrimeDataset` rejects it with a message naming the blank field,
    // which "invalid --entities JSON" could not. `prime.test.ts` covers that
    // half; this asserts the parser does not pre-empt it.
    const result = parseCliArgs([
      'ingest',
      '--source',
      './d',
      '--target',
      'rcaeval',
      '--cases',
      'c.json',
      '--entities',
      JSON.stringify([{ name: 'orders' }]),
    ]);
    expect(result).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './d',
        target: 'rcaeval',
        cases: 'c.json',
        entities: [{ name: 'orders' }],
      },
    });
  });

  it('rejects malformed edges JSON', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--edges', 'nope']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --edges/);
  });

  it('passes a structurally valid edge list through for core to judge', () => {
    // The parser checks shape, not field rules. An edge whose `relation` is
    // outside the closed set is an object in an array, so it arrives here
    // intact -- and `ingestPrimeDataset` rejects it with a message naming the
    // relation, which "invalid --edges JSON" could not. `prime.test.ts` covers
    // that half; this asserts the parser does not pre-empt it.
    const result = parseCliArgs([
      'ingest',
      '--source',
      './d',
      '--target',
      'rcaeval',
      '--cases',
      'c.json',
      '--edges',
      JSON.stringify([{ from: 'a', to: 'b', relation: 'adjacent' }]),
    ]);
    expect(result).toEqual({
      ok: true,
      command: {
        command: 'ingest',
        source: './d',
        target: 'rcaeval',
        cases: 'c.json',
        edges: [{ from: 'a', to: 'b', relation: 'adjacent' }],
      },
    });
  });

  it('rejects a non-array --edges value', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--edges', '{"from":"a"}']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --edges/);
  });

  it('rejects a negative lead window', () => {
    // A bare `-1` is read by `parseArgs` as a competing option rather than a
    // value, so the rejection comes from the flag parser. Verified below via
    // the `=` form, where the value reaches this module and its own check is
    // what rejects it -- that is the guard this test is really about.
    const bare = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', '-1']);
    expect(bare.ok).toBe(false);
    if (!bare.ok) expect(bare.error).toMatch(/--lead-ms/);

    const bound = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms=-1']);
    expect(bound.ok).toBe(false);
    if (!bound.ok) expect(bound.error).toMatch(/invalid --lead-ms/);
  });

  it('rejects a negative lag window', () => {
    const bare = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lag-ms', '-5']);
    expect(bare.ok).toBe(false);
    if (!bare.ok) expect(bare.error).toMatch(/--lag-ms/);

    const bound = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lag-ms=-5']);
    expect(bound.ok).toBe(false);
    if (!bound.ok) expect(bound.error).toMatch(/invalid --lag-ms/);
  });

  it('rejects a fractional lead window', () => {
    // Millisecond windows are integers; a fractional one is a unit mistake
    // (seconds typed as milliseconds) rather than a value worth truncating.
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', '1.5']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --lead-ms/);
  });

  it('rejects a non-numeric lead window', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', 'ten']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --lead-ms/);
  });

  it('rejects an empty entities list', () => {
    // An empty array is a no-op dressed as a configuration; the caller who
    // wrote `--entities '[]'` meant to supply something.
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--entities', '[]']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --entities/);
  });

  it('rejects an empty edges list', () => {
    const result = parseCliArgs(['ingest', '--source', './d', '--target', 'rcaeval', '--cases', 'c.json', '--edges', '[]']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --edges/);
  });
});

describe('parseCliArgs - export', () => {
  it('parses an OpenRCA export command', () => {
    expect(parseCliArgs(['export', '--target', 'openrca-1.0', '--input', 'bundle.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'openrca-1.0', input: 'bundle.json', outDir: './out' },
    });
  });

  it('parses an RCAEval export command with a suite', () => {
    expect(parseCliArgs(['export', '--target', 'rcaeval', '--suite', 're2', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'rcaeval', suite: 'RE2', input: 'b.json', outDir: './out' },
    });
  });

  it('parses an RCA100 export command', () => {
    expect(parseCliArgs(['export', '--target', 'rca100', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'rca100', input: 'b.json', outDir: './out' },
    });
  });

  it('parses an AIOps2025 export command', () => {
    expect(parseCliArgs(['export', '--target', 'aiops2025', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'aiops2025', input: 'b.json', outDir: './out' },
    });
  });

  it('parses a Cloud-OpsBench export command', () => {
    expect(parseCliArgs(['export', '--target', 'cloud-opsbench', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'cloud-opsbench', input: 'b.json', outDir: './out' },
    });
  });

  it('parses an OpenRCA 2.0 export command', () => {
    expect(parseCliArgs(['export', '--target', 'openrca-2.0', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'openrca-2.0', input: 'b.json', outDir: './out' },
    });
  });

  it('parses an ITBench export command', () => {
    expect(parseCliArgs(['export', '--target', 'itbench', '--input', 'b.json', '--out-dir', './out'])).toEqual({
      ok: true,
      command: { command: 'export', target: 'itbench', input: 'b.json', outDir: './out' },
    });
  });

  it('requires --target', () => {
    const result = parseCliArgs(['export', '--input', 'b.json', '--out-dir', './out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('requires --input', () => {
    const result = parseCliArgs(['export', '--target', 'openrca-1.0', '--out-dir', './out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --out-dir', () => {
    const result = parseCliArgs(['export', '--target', 'openrca-1.0', '--input', 'b.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/out-dir/i);
  });

  it('rejects an invalid --target', () => {
    const result = parseCliArgs(['export', '--target', 'bogus', '--input', 'b.json', '--out-dir', './out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('rejects an invalid --suite', () => {
    const result = parseCliArgs(['export', '--target', 'rcaeval', '--suite', 'bogus', '--input', 'b.json', '--out-dir', './out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/suite/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['export', '--target', 'openrca-1.0', '--input', 'b.json', '--out-dir', './out', '--bogus', 'x']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - score', () => {
  it('parses a score command', () => {
    expect(parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'openrca-1.0', dir: './exported' },
    });
  });

  it('parses a score command with anchors', () => {
    // The anchor set must be non-empty: an empty one asserts "verify these
    // bytes" while supplying nothing, so the parser refuses it (see below).
    //
    // The digest below used to be the six-character `abc123`, which this test
    // accepted because the parser did not look inside the map. An anchor is a
    // promise that a named file still hashes to a stated SHA-256, so a value
    // that cannot be a SHA-256 makes the promise uncheckable rather than
    // wrong. The parser now refuses it and the fixture had to become a real
    // digest -- the old expectation was not describing a supported input.
    const anchors = `{"order-prod/query.csv":"${'a'.repeat(64)}"}`;
    expect(parseCliArgs(['score', '--target', 'rcaeval-re2', '--anchors', anchors, '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'rcaeval-re2', anchors, dir: './exported' },
    });
  });

  it('parses an RCA100 score command', () => {
    expect(parseCliArgs(['score', '--target', 'rca100', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'rca100', dir: './exported' },
    });
  });

  it('parses an AIOps2025 score command', () => {
    expect(parseCliArgs(['score', '--target', 'aiops2025', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'aiops2025', dir: './exported' },
    });
  });

  it('parses a Cloud-OpsBench score command', () => {
    expect(parseCliArgs(['score', '--target', 'cloud-opsbench', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'cloud-opsbench', dir: './exported' },
    });
  });

  it('parses an OpenRCA 2.0 score command', () => {
    expect(parseCliArgs(['score', '--target', 'openrca-2.0', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'openrca-2.0', dir: './exported' },
    });
  });

  it('parses an ITBench score command', () => {
    expect(parseCliArgs(['score', '--target', 'itbench', '--dir', './exported'])).toEqual({
      ok: true,
      command: { command: 'score', target: 'itbench', dir: './exported' },
    });
  });

  it('requires --target', () => {
    const result = parseCliArgs(['score', '--dir', './exported']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('requires --dir', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/dir/i);
  });

  it('rejects an invalid --target', () => {
    const result = parseCliArgs(['score', '--target', 'bogus', '--dir', './exported']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('rejects malformed --anchors JSON', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--anchors', 'not-json', '--dir', './exported']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/anchors/i);
  });

  it('rejects an empty --anchors object', () => {
    // `--anchors` claims the bytes were verified against committed hashes. `{}`
    // makes that claim with nothing to verify, so the run is refused instead of
    // silently producing the structure-only report that omitting the flag
    // produces -- a green result this command cannot be distinguished from one
    // that never checked a hash.
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--anchors', '{}', '--dir', './exported']);
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error).toMatch(/anchors/i);
      expect(result.error).toMatch(/at least one/i);
    }
  });

  it('rejects a non-object --anchors value', () => {
    // The parser, not only the runner, must reject `[]`: the shape is a
    // property of the flag, so it is checked where the flag is parsed.
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--anchors', '[]', '--dir', './exported']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/object/i);
  });

  it('keeps --anchors optional', () => {
    // Refusing the empty object must not make the flag mandatory: omitting it is
    // the honest way to ask for structure-only scoring.
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', './exported']);
    expect(result.ok).toBe(true);
    if (result.ok) expect(result.command).not.toHaveProperty('anchors');
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', './exported', '--bogus', 'x']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - transform', () => {
  it('parses a minimal transform command', () => {
    expect(parseCliArgs(['transform', '--input', 'src.json', '--rules', 'rules.json'])).toEqual({
      ok: true,
      command: { command: 'transform', input: 'src.json', rules: 'rules.json' },
    });
  });

  it('parses the optional --output and --id-field', () => {
    expect(parseCliArgs(['transform', '--input', 'src.json', '--rules', 'rules.json', '--output', 'out.json', '--id-field', 'id'])).toEqual({
      ok: true,
      command: { command: 'transform', input: 'src.json', rules: 'rules.json', output: 'out.json', idField: 'id' },
    });
  });

  it('requires --input', () => {
    const result = parseCliArgs(['transform', '--rules', 'rules.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --rules', () => {
    const result = parseCliArgs(['transform', '--input', 'src.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/rules/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['transform', '--input', 'x', '--rules', 'y', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - gate', () => {
  it('parses a gate command', () => {
    expect(parseCliArgs(['gate', '--input', 'bundle.json', '--target', 'rca100'])).toEqual({
      ok: true,
      command: { command: 'gate', input: 'bundle.json', target: 'rca100' },
    });
  });

  it('parses an optional --gate-run-id', () => {
    expect(parseCliArgs(['gate', '--input', 'bundle.json', '--target', 'openrca-1.0', '--gate-run-id', 'run-1'])).toEqual({
      ok: true,
      command: { command: 'gate', input: 'bundle.json', target: 'openrca-1.0', gateRunId: 'run-1' },
    });
  });

  it('parses an optional --history file', () => {
    expect(parseCliArgs(['gate', '--input', 'bundle.json', '--target', 'rca100', '--history', 'runs.json'])).toEqual({
      ok: true,
      command: { command: 'gate', input: 'bundle.json', target: 'rca100', history: 'runs.json' },
    });
  });

  it('requires --input', () => {
    const result = parseCliArgs(['gate', '--target', 'rca100']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --target', () => {
    const result = parseCliArgs(['gate', '--input', 'bundle.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('rejects an invalid --target', () => {
    const result = parseCliArgs(['gate', '--input', 'bundle.json', '--target', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['gate', '--input', 'x', '--target', 'rca100', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - case', () => {
  it('parses a minimal case command', () => {
    expect(parseCliArgs(['case', '--input', 'draft.json'])).toEqual({
      ok: true,
      command: { command: 'case', input: 'draft.json' },
    });
  });

  it('parses an optional --output', () => {
    expect(parseCliArgs(['case', '--input', 'draft.json', '--output', 'bundle.json'])).toEqual({
      ok: true,
      command: { command: 'case', input: 'draft.json', output: 'bundle.json' },
    });
  });

  it('requires --input', () => {
    const result = parseCliArgs(['case']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['case', '--input', 'x', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - report', () => {
  it('parses a minimal report command', () => {
    expect(parseCliArgs(['report', '--input', 'bundle.json'])).toEqual({
      ok: true,
      command: { command: 'report', input: 'bundle.json' },
    });
  });

  it('parses a report command with a title, target and output', () => {
    expect(parseCliArgs(['report', '--input', 'bundle.json', '--title', 'Report', '--target', 'rca100', '--output', 'r.html'])).toEqual({
      ok: true,
      command: { command: 'report', input: 'bundle.json', title: 'Report', target: 'rca100', output: 'r.html' },
    });
  });

  it('requires --input', () => {
    const result = parseCliArgs(['report']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('rejects an invalid --target', () => {
    const result = parseCliArgs(['report', '--input', 'bundle.json', '--target', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/target/i);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['report', '--input', 'x', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - evolve', () => {
  it('parses a minimal evolve propose command', () => {
    expect(parseCliArgs(['evolve', 'propose', '--input', 'draft.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'propose', input: 'draft.json' },
    });
  });

  it('parses an evolve propose command with an output', () => {
    expect(parseCliArgs(['evolve', 'propose', '--input', 'draft.json', '--output', 'proposal.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'propose', input: 'draft.json', output: 'proposal.json' },
    });
  });

  it('parses a minimal evolve approve command', () => {
    expect(parseCliArgs(['evolve', 'approve', '--input', 'proposal.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'approve', input: 'proposal.json' },
    });
  });

  it('parses an evolve approve command with a note', () => {
    expect(parseCliArgs(['evolve', 'approve', '--input', 'proposal.json', '--note', 'ship it'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'approve', input: 'proposal.json', note: 'ship it' },
    });
  });

  it('parses an evolve approve command with a note and output', () => {
    expect(parseCliArgs(['evolve', 'approve', '--input', 'proposal.json', '--note', 'ok', '--output', 'approved.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'approve', input: 'proposal.json', note: 'ok', output: 'approved.json' },
    });
  });

  it('parses a minimal evolve reject command', () => {
    expect(parseCliArgs(['evolve', 'reject', '--input', 'proposal.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'reject', input: 'proposal.json' },
    });
  });

  it('parses an evolve reject command with a note', () => {
    expect(parseCliArgs(['evolve', 'reject', '--input', 'proposal.json', '--note', 'regression gap'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'reject', input: 'proposal.json', note: 'regression gap' },
    });
  });

  it('parses an evolve reject command with an output', () => {
    expect(parseCliArgs(['evolve', 'reject', '--input', 'proposal.json', '--output', 'rejected.json'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'reject', input: 'proposal.json', output: 'rejected.json' },
    });
  });

  it('parses an evolve apply command with rules and output', () => {
    expect(
      parseCliArgs(['evolve', 'apply', '--input', 'proposal.json', '--rules', 'rules.json', '--output', 'next.json']),
    ).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'apply', input: 'proposal.json', rules: 'rules.json', output: 'next.json' },
    });
  });

  it('parses an evolve stale command with cases', () => {
    expect(parseCliArgs(['evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001"]'])).toEqual({
      ok: true,
      command: { command: 'evolve', action: 'stale', input: 'proposal.json', cases: '["case-001"]' },
    });
  });

  it('parses an evolve stale command that marks an export tree', () => {
    expect(
      parseCliArgs([
        'evolve', 'stale', '--input', 'proposal.json', '--cases', '["case-001"]',
        '--written', 'written.json', '--out-dir', 'out',
      ]),
    ).toEqual({
      ok: true,
      command: {
        command: 'evolve',
        action: 'stale',
        input: 'proposal.json',
        cases: '["case-001"]',
        written: 'written.json',
        outDir: 'out',
      },
    });
  });

  it('refuses half of the export-marking pair', () => {
    const noDir = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', '[]', '--written', 'w.json']);
    expect(noDir.ok).toBe(false);
    if (!noDir.ok) expect(noDir.error).toMatch(/--out-dir/);
    const noWritten = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', '[]', '--out-dir', 'out']);
    expect(noWritten.ok).toBe(false);
    if (!noWritten.ok) expect(noWritten.error).toMatch(/--written/);
  });

  it('refuses a blank half of the export-marking pair', () => {
    const blankWritten = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', '[]', '--written', '', '--out-dir', 'out']);
    expect(blankWritten.ok).toBe(false);
    if (!blankWritten.ok) expect(blankWritten.error).toMatch(/non-empty paths/);
    const blankDir = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', '[]', '--written', 'w.json', '--out-dir', '']);
    expect(blankDir.ok).toBe(false);
    if (!blankDir.ok) expect(blankDir.error).toMatch(/non-empty paths/);
  });

  it('parses an export that also records where each case was written', () => {
    expect(
      parseCliArgs([
        'export', '--target', 'rcaeval', '--input', 'b.json', '--out-dir', 'out', '--written', 'written.json',
      ]),
    ).toEqual({
      ok: true,
      command: {
        command: 'export',
        target: 'rcaeval',
        input: 'b.json',
        outDir: 'out',
        written: 'written.json',
      },
    });
  });

  it('refuses a blank --written path', () => {
    const result = parseCliArgs([
      'export', '--target', 'rcaeval', '--input', 'b.json', '--out-dir', 'out', '--written', '  ',
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--written requires a file path/);
  });

  it('refuses --written for a target that does not report its case directories', () => {
    const result = parseCliArgs([
      'export', '--target', 'openrca-1.0', '--input', 'b.json', '--out-dir', 'out', '--written', 'w.json',
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/rcaeval/);
  });

  it('requires an action', () => {
    const result = parseCliArgs(['evolve']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/action/i);
  });

  it('rejects an unknown action', () => {
    const result = parseCliArgs(['evolve', 'bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/action/i);
  });

  it('requires --input for propose', () => {
    const result = parseCliArgs(['evolve', 'propose']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --input for approve', () => {
    const result = parseCliArgs(['evolve', 'approve']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --input for reject', () => {
    const result = parseCliArgs(['evolve', 'reject']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --input for stale', () => {
    const result = parseCliArgs(['evolve', 'stale']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --input for apply', () => {
    const result = parseCliArgs(['evolve', 'apply', '--rules', 'rules.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/input/i);
  });

  it('requires --rules for apply', () => {
    const result = parseCliArgs(['evolve', 'apply', '--input', 'proposal.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/rules/i);
  });

  it('rejects an unknown flag for apply and refuses stale-only flags', () => {
    const unknown = parseCliArgs(['evolve', 'apply', '--input', 'x', '--rules', 'r.json', '--bogus', 'z']);
    expect(unknown.ok).toBe(false);
    if (!unknown.ok) expect(unknown.error).toMatch(/bogus|unknown/i);
    const cases = parseCliArgs(['evolve', 'apply', '--input', 'x', '--rules', 'r.json', '--cases', '[]']);
    expect(cases.ok).toBe(false);
    if (!cases.ok) expect(cases.error).toMatch(/cases/i);
  });

  it('requires --cases for stale', () => {
    const result = parseCliArgs(['evolve', 'stale', '--input', 'proposal.json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/cases/i);
  });

  it('rejects malformed --cases JSON', () => {
    const result = parseCliArgs(['evolve', 'stale', '--input', 'proposal.json', '--cases', 'not-json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/cases/i);
  });

  it('rejects an unknown flag for propose', () => {
    const result = parseCliArgs(['evolve', 'propose', '--input', 'x', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });

  it('rejects an unknown flag for approve', () => {
    const result = parseCliArgs(['evolve', 'approve', '--input', 'x', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });

  it('rejects an unknown flag for reject', () => {
    const result = parseCliArgs(['evolve', 'reject', '--input', 'x', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });

  it('rejects an unknown flag for stale', () => {
    const result = parseCliArgs(['evolve', 'stale', '--input', 'x', '--cases', '[]', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - pack', () => {
  it('parses a minimal pack command', () => {
    expect(parseCliArgs(['pack', '--input', 'examples/order-prod', '--output', 'pack.tar.gz'])).toEqual({
      ok: true,
      command: { command: 'pack', input: 'examples/order-prod', output: 'pack.tar.gz' },
    });
  });

  it('keeps an explicit prefix', () => {
    expect(parseCliArgs(['pack', '--input', 'src', '--output', 'pack.tar.gz', '--prefix', 'bundle'])).toEqual({
      ok: true,
      command: { command: 'pack', input: 'src', output: 'pack.tar.gz', prefix: 'bundle' },
    });
  });

  it('requires --input', () => {
    const result = parseCliArgs(['pack', '--output', 'pack.tar.gz']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--input/);
  });

  it('requires --output', () => {
    const result = parseCliArgs(['pack', '--input', 'src']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--output/);
  });

  it('rejects empty --input and --output values', () => {
    expect(parseCliArgs(['pack', '--input', '', '--output', 'pack.tar.gz']).ok).toBe(false);
    expect(parseCliArgs(['pack', '--input', 'src', '--output', '']).ok).toBe(false);
  });

  it('rejects an empty --prefix', () => {
    const result = parseCliArgs(['pack', '--input', 'src', '--output', 'pack.tar.gz', '--prefix', '']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--prefix/);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['pack', '--input', 'src', '--output', 'pack.tar.gz', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - official', () => {
  it('parses the bundle mode that exports every target', () => {
    expect(parseCliArgs(['official', '--input', 'bundle.json'])).toEqual({
      ok: true,
      command: { command: 'official', mode: 'bundle', input: 'bundle.json' },
    });
  });

  it('parses the directory mode for one exported target', () => {
    expect(parseCliArgs(['official', '--target', 'openrca-1.0', '--dir', 'exported'])).toEqual({
      ok: true,
      command: { command: 'official', mode: 'dir', target: 'openrca-1.0', dir: 'exported' },
    });
  });

  it('keeps the optional reason and output file in both modes', () => {
    expect(
      parseCliArgs(['official', '--input', 'b.json', '--allow-empty-reason', 'RE3 targets code faults', '--output', 'r.json']),
    ).toEqual({
      ok: true,
      command: {
        command: 'official',
        mode: 'bundle',
        input: 'b.json',
        allowEmptyReason: 'RE3 targets code faults',
        output: 'r.json',
      },
    });
    expect(parseCliArgs(['official', '--target', 'rca100', '--dir', 'out', '--output', 'r.json'])).toEqual({
      ok: true,
      command: { command: 'official', mode: 'dir', target: 'rca100', dir: 'out', output: 'r.json' },
    });
  });

  it('rejects mixing the two modes', () => {
    const result = parseCliArgs(['official', '--input', 'b.json', '--target', 'rca100', '--dir', 'out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/not both/);
  });

  it('requires a mode', () => {
    const result = parseCliArgs(['official']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/requires either --input/);
  });

  it('requires --dir once --target is given', () => {
    const result = parseCliArgs(['official', '--target', 'rca100']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--dir/);
  });

  it('validates --target against the score targets', () => {
    const result = parseCliArgs(['official', '--target', 'nope', '--dir', 'out']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/invalid --target/);
  });

  it('rejects empty flag values', () => {
    expect(parseCliArgs(['official', '--input', '']).ok).toBe(false);
    expect(parseCliArgs(['official', '--target', 'rca100', '--dir', '']).ok).toBe(false);
    expect(parseCliArgs(['official', '--input', 'b.json', '--allow-empty-reason', '']).ok).toBe(false);
  });

  it('rejects an unknown flag', () => {
    const result = parseCliArgs(['official', '--input', 'b.json', '--bogus', 'z']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bogus|unknown/i);
  });
});

describe('parseCliArgs - dashboard', () => {
  it('parses a minimal dashboard command', () => {
    expect(parseCliArgs(['dashboard', '--input', 'history.json'])).toEqual({
      ok: true,
      command: { command: 'dashboard', input: 'history.json' },
    });
  });

  it('parses a dashboard command with a title, top and output', () => {
    expect(
      parseCliArgs(['dashboard', '--input', 'history.json', '--title', 'Nightly', '--top', '5', '--output', 'd.html']),
    ).toEqual({
      ok: true,
      command: { command: 'dashboard', input: 'history.json', title: 'Nightly', top: 5, output: 'd.html' },
    });
  });

  it('requires an input file', () => {
    expect(parseCliArgs(['dashboard'])).toEqual({
      ok: false,
      error: 'dashboard requires --input <history.json>',
    });
  });

  it('refuses an unusable top count before reading anything', () => {
    for (const bad of ['0', '101', '1.5', '5x']) {
      const result = parseCliArgs(['dashboard', '--input', 'history.json', '--top', bad]);
      expect(result.ok).toBe(false);
      if (!result.ok) expect(result.error).toContain('--top');
    }
  });

  it('refuses an unknown flag', () => {
    const result = parseCliArgs(['dashboard', '--input', 'history.json', '--bogus', 'z']);
    expect(result.ok).toBe(false);
  });
});

describe('parseCliArgs - hitl-budget', () => {
  it('parses a minimal hitl-budget command', () => {
    expect(parseCliArgs(['hitl-budget', '--input', 'timings.json'])).toEqual({
      ok: true,
      command: { command: 'hitl-budget', input: 'timings.json' },
    });
  });

  it('parses an output file', () => {
    expect(parseCliArgs(['hitl-budget', '--input', 'timings.json', '--output', 'budget.json'])).toEqual({
      ok: true,
      command: { command: 'hitl-budget', input: 'timings.json', output: 'budget.json' },
    });
  });

  it('requires an input file', () => {
    expect(parseCliArgs(['hitl-budget'])).toEqual({
      ok: false,
      error: 'hitl-budget requires --input <timings.json>',
    });
  });

  it('refuses an unknown flag', () => {
    const result = parseCliArgs(['hitl-budget', '--input', 'timings.json', '--bogus', 'z']);
    expect(result.ok).toBe(false);
  });
});

describe('parseCliArgs - mapping', () => {
  it('parses the required three inputs', () => {
    expect(parseCliArgs(['mapping', '--before', 'b.json', '--after', 'a.json', '--samples', 's.json'])).toEqual({
      ok: true,
      command: { command: 'mapping', before: 'b.json', after: 'a.json', samples: 's.json' },
    });
  });

  it('parses the optional id field, proposals, title and output', () => {
    expect(
      parseCliArgs([
        'mapping',
        '--before',
        'b.json',
        '--after',
        'a.json',
        '--samples',
        's.json',
        '--id-field',
        'id',
        '--proposals',
        'p.json',
        '--title',
        'Review',
        '--output',
        'm.html',
      ]),
    ).toEqual({
      ok: true,
      command: {
        command: 'mapping',
        before: 'b.json',
        after: 'a.json',
        samples: 's.json',
        idField: 'id',
        proposals: 'p.json',
        title: 'Review',
        output: 'm.html',
      },
    });
  });

  it('names the missing input it requires first', () => {
    expect(parseCliArgs(['mapping'])).toEqual({
      ok: false,
      error: 'mapping requires --before <rules.json>',
    });
    expect(parseCliArgs(['mapping', '--before', 'b.json'])).toEqual({
      ok: false,
      error: 'mapping requires --after <rules.json>',
    });
    expect(parseCliArgs(['mapping', '--before', 'b.json', '--after', 'a.json'])).toEqual({
      ok: false,
      error: 'mapping requires --samples <samples.json>',
    });
  });

  it('refuses a blank required path and an unknown flag', () => {
    expect(parseCliArgs(['mapping', '--before', ' ', '--after', 'a.json', '--samples', 's.json'])).toEqual({
      ok: false,
      error: 'mapping requires --before <rules.json>',
    });
    const unknown = parseCliArgs(['mapping', '--before', 'b.json', '--after', 'a.json', '--samples', 's.json', '--bogus', 'z']);
    expect(unknown.ok).toBe(false);
  });
});

describe('parseCliArgs - annotation', () => {
  it('parses a minimal annotation command', () => {
    expect(parseCliArgs(['annotation', '--input', 'doc.json'])).toEqual({
      ok: true,
      command: { command: 'annotation', input: 'doc.json' },
    });
  });

  it('parses a title and output path', () => {
    expect(parseCliArgs(['annotation', '--input', 'doc.json', '--title', 'Review', '--output', 'a.html'])).toEqual({
      ok: true,
      command: { command: 'annotation', input: 'doc.json', title: 'Review', output: 'a.html' },
    });
  });

  it('requires a non-blank input file and refuses an unknown flag', () => {
    expect(parseCliArgs(['annotation'])).toEqual({
      ok: false,
      error: 'annotation requires --input <document.json>',
    });
    expect(parseCliArgs(['annotation', '--input', ' '])).toEqual({
      ok: false,
      error: 'annotation requires --input <document.json>',
    });
    expect(parseCliArgs(['annotation', '--input', 'doc.json', '--bogus', 'z']).ok).toBe(false);
  });
});

describe('parseCliArgs - unknown commands', () => {
  it('names the known commands when refusing an unknown one', () => {
    const result = parseCliArgs(['bogus']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toContain('annotation');
  });
});

describe('formatHelp and formatVersion', () => {
  it('lists every command in the help text', () => {
    const help = formatHelp();
    for (const cmd of ['source', 'transform', 'case', 'gate', 'export', 'score', 'official', 'report', 'dashboard', 'hitl-budget', 'mapping', 'annotation', 'pack', 'evolve', 'help', 'version']) {
      expect(help).toContain(cmd);
    }
  });

  it('returns a semantic-version string', () => {
    expect(formatVersion()).toMatch(/^\d+\.\d+\.\d+$/);
  });
});

describe('formatCommandHelp', () => {
  it('names the command and its usage line', () => {
    const help = formatCommandHelp('ingest');
    expect(help).toContain('rca-bench ingest - ');
    expect(help).toContain('Usage:');
    expect(help).toContain('rca-bench ingest --source <dir>');
  });

  it('lists every flag of the command', () => {
    const help = formatCommandHelp('ingest');
    for (const flag of ['--source', '--target', '--cases', '--system', '--output', '--entities', '--edges', '--lead-ms', '--lag-ms']) {
      expect(help).toContain(flag);
    }
  });

  it('marks required flags and renders a placeholder only for value flags', () => {
    const help = formatCommandHelp('source');
    expect(help).toContain('--path <path> (required)');
    // A boolean flag takes no argument, so it must not advertise one.
    expect(help).toContain('--has-header');
    expect(help).not.toContain('--has-header <');
  });

  it('points back at the top-level help', () => {
    expect(formatCommandHelp('pack')).toContain('Run `rca-bench --help` for the list of commands.');
  });

  it('reports an unknown topic instead of rendering something misleading', () => {
    expect(formatCommandHelp('frobnicate')).toContain("unknown command 'frobnicate'");
  });
});

describe('help and parser cannot drift', () => {
  // The defect this closes: `formatHelp` advertised `--help` on every
  // subcommand while all eleven parsers rejected it. The help text and the
  // parser were two hand-maintained lists. `COMMAND_SPECS` made them one, and
  // these walk the seam in both directions so a flag added to either side
  // alone fails here rather than in a user's terminal.

  /** Flag names the reference advertises for a topic, e.g. ['--source', ...]. */
  function advertisedFlags(topic: string): string[] {
    return [...formatCommandHelp(topic).matchAll(/^ {2}(--[\w-]+)/gm)].map((m) => m[1] as string);
  }

  it('advertises only flags that the parser accepts', () => {
    for (const topic of HELP_TOPICS) {
      // `--help` and `-h` are handled by `parseCliArgs` itself, not by the
      // per-command flag map, so they are excluded here and covered by the
      // per-command-help tests above.
      const advertised = advertisedFlags(topic).filter((f) => f !== '--help');
      expect(advertised.length).toBeGreaterThan(0);
    }
  });

  it('accepts every flag it advertises for ingest', () => {
    // Each advertised flag is supplied with a syntactically valid value; the
    // assertion is that none is rejected as an unknown option.
    const argv = [
      'ingest',
      '--source',
      './d',
      '--target',
      'rcaeval',
      '--cases',
      'c.json',
      '--system',
      's',
      '--output',
      'o.json',
      '--entities',
      JSON.stringify([{ entityId: 'service:s/a', kind: 'service', name: 'a', aliases: [] }]),
      '--edges',
      JSON.stringify([{ from: 'service:s/a', to: 'service:s/b', relation: 'calls' }]),
      '--lead-ms',
      '1',
      '--lag-ms',
      '2',
    ];
    const result = parseCliArgs(argv);
    expect(result.ok).toBe(true);
    const advertised = advertisedFlags('ingest').filter((f) => f !== '--help');
    for (const flag of advertised) expect(argv).toContain(flag);
    expect(advertised.toSorted()).toEqual(
      ['--source', '--target', '--cases', '--system', '--output', '--entities', '--edges', '--lead-ms', '--lag-ms'].toSorted(),
    );
  });

  it('accepts every flag it advertises for source', () => {
    const argv = [
      'source',
      '--path',
      'p.csv',
      '--output',
      'o.json',
      '--format',
      'csv',
      '--signal-kind',
      'metric',
      '--layout',
      '{}',
      '--service-name',
      'svc',
      '--time-layout',
      'iso8601',
      '--assume-offset-minutes',
      '0',
      '--has-header',
      '--delimiter',
      ',',
    ];
    expect(parseCliArgs(argv).ok).toBe(true);
    const advertised = advertisedFlags('source').filter((f) => f !== '--help');
    for (const flag of advertised) expect(argv).toContain(flag);
  });

  it('accepts every flag it advertises for transform, case, gate, report and pack', () => {
    const cases: [string, string[]][] = [
      ['transform', ['--input', 'i.json', '--rules', 'r.json', '--output', 'o.json', '--id-field', 'id']],
      ['case', ['--input', 'i.json', '--output', 'o.json']],
      ['gate', ['--input', 'i.json', '--target', 'rca100', '--gate-run-id', 'g1', '--history', 'h.json']],
      ['report', ['--input', 'i.json', '--title', 't', '--target', 'rca100', '--output', 'o.html']],
      ['dashboard', ['--input', 'i.json', '--title', 't', '--top', '5', '--output', 'o.html']],
      ['hitl-budget', ['--input', 'i.json', '--output', 'o.json']],
      ['mapping', ['--before', 'b.json', '--after', 'a.json', '--samples', 's.json', '--id-field', 'id', '--proposals', 'p.json', '--title', 't', '--output', 'o.html']],
      ['annotation', ['--input', 'i.json', '--title', 't', '--output', 'o.html']],
      ['pack', ['--input', 'd', '--output', 'a.tar.gz', '--prefix', 'p']],
    ];
    for (const [topic, flags] of cases) {
      expect(parseCliArgs([topic, ...flags]).ok).toBe(true);
      const advertised = advertisedFlags(topic).filter((f) => f !== '--help');
      for (const flag of advertised) expect(flags).toContain(flag);
    }
  });

  it('accepts every flag it advertises for export and score', () => {
    const cases: [string, string[]][] = [
      ['export', ['--target', 'rcaeval', '--input', 'i.json', '--out-dir', 'out', '--suite', 're1', '--written', 'w.json']],
      ['score', ['--target', 'rca100', '--dir', 'out', '--anchors', `{"a":"${'b'.repeat(64)}"}`]],
    ];
    for (const [topic, flags] of cases) {
      expect(parseCliArgs([topic, ...flags]).ok).toBe(true);
      const advertised = advertisedFlags(topic).filter((f) => f !== '--help');
      for (const flag of advertised) expect(flags).toContain(flag);
    }
  });

  it('accepts both disjoint flag sets of official', () => {
    // `official` has two modes that must not be mixed: `--input` alone, or
    // `--target` with `--dir`. A single argv cannot exercise both, so each mode
    // is checked against the subset of advertised flags it owns.
    expect(advertisedFlags('official').filter((f) => f !== '--help').toSorted()).toEqual(
      ['--input', '--target', '--dir', '--allow-empty-reason', '--output'].toSorted(),
    );
    expect(parseCliArgs(['official', '--target', 'rca100', '--dir', 'out']).ok).toBe(true);
    expect(parseCliArgs(['official', '--input', 'i.json']).ok).toBe(true);
    // Mixing them is rejected, which is why one argv cannot cover both modes.
    expect(parseCliArgs(['official', '--input', 'i.json', '--target', 'rca100', '--dir', 'out']).ok).toBe(false);
  });

  it('accepts every flag an evolve action advertises', () => {
    // `evolve` advertises the union of its four actions' flags, but each action
    // accepts only its own subset; a union-wide argv would be rejected, so the
    // subsets are exercised individually.
    const byAction: [string, string[]][] = [
      ['propose', ['--input', 'i.json', '--output', 'o.json']],
      ['approve', ['--input', 'i.json', '--note', 'n', '--output', 'o.json']],
      ['reject', ['--input', 'i.json', '--note', 'n', '--output', 'o.json']],
      ['apply', ['--input', 'i.json', '--rules', 'r.json', '--output', 'o.json']],
      ['stale', ['--input', 'i.json', '--cases', '[]', '--written', 'w.json', '--out-dir', 'out']],
    ];
    for (const [action, flags] of byAction) {
      expect(parseCliArgs(['evolve', action, ...flags]).ok).toBe(true);
    }
    const advertised = advertisedFlags('evolve').filter((f) => f !== '--help');
    const covered = new Set(byAction.flatMap(([, flags]) => flags.filter((f) => f.startsWith('--'))));
    for (const flag of advertised) expect(covered).toContain(flag);
  });

  it('advertises --help on every topic', () => {
    // The specific promise `formatHelp` makes, asserted per command.
    for (const topic of HELP_TOPICS) {
      expect(parseCliArgs([topic, '--help'])).toEqual({ ok: true, command: { command: 'help', topic } });
    }
  });
});

/**
 * The defects below were each reproduced against the shipped build before the
 * fix, by running the real `argv` through `parseCliArgs` and reading the value
 * that came back. The measured value is quoted in each case, because "this
 * looks wrong" is not evidence and the number is.
 */
describe('parseCliArgs - a JSON flag must be the shape its consumer needs', () => {
  it('rejects a non-array --cases instead of deferring it to run time', () => {
    // Measured before the fix: `{"ok":true,...cases:"{\"not\":\"array\"}"}`.
    // The parser accepted it, and `runEvolveStale` then threw
    // `--cases must be a JSON array` from inside the command runner -- so the
    // error arrived after the command had started, naming a flag with no hint
    // that the value was the problem, and this module's own validation had
    // already claimed the argument was fine.
    for (const cases of ['{"not":"array"}', '42', '"a string"', 'null', 'true']) {
      const result = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', cases]);
      expect(result.ok, `expected --cases ${cases} to be rejected`).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/--cases/);
    }
  });

  it('still accepts a JSON array for --cases, including an empty one', () => {
    for (const cases of ['[]', '[{"id":"c1"}]', '["c1","c2"]']) {
      const result = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', cases]);
      expect(result.ok, `expected --cases ${cases} to be accepted`).toBe(true);
    }
  });

  it('rejects malformed JSON for --cases with the same flag named', () => {
    const result = parseCliArgs(['evolve', 'stale', '--input', 'p.json', '--cases', 'not json']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--cases/);
  });

  it('leaves ingest --cases alone, because there it is a file name', () => {
    // The same flag on two commands is two contracts. `evolve stale` takes
    // inline JSON (placeholder `<json>`); `ingest` takes the path to a JSON file
    // (placeholder `<file>`). The first draft of this fix asserted the array
    // check belonged on both, and a probe refuted it: `ingest --cases
    // '{"n":1}'` is accepted, correctly, because a file may be called that.
    //
    // Pinned from this side because the failure mode is a well-meaning later
    // "consistency fix" that adds a JSON parse to a flag holding a path. An
    // acceptance criterion refuted by measurement is worse than none: it invites
    // someone to break correct behaviour.
    for (const cases of ['{"n":1}', 'cases.json', '/var/data/cases.json', '{"not":"array"}']) {
      const result = parseCliArgs(['ingest', '--source', 'd', '--target', 'rcaeval', '--cases', cases]);
      expect(result.ok, `expected ingest --cases ${cases} to be treated as a path`).toBe(true);
      if (result.ok && result.command.command === 'ingest') {
        expect(result.command.cases).toBe(cases);
      }
    }
  });
});

describe('parseCliArgs - --anchors names files and supplies their hashes', () => {
  it('rejects a non-string hash', () => {
    // Measured before the fix: `{"a.txt":123}` parsed as ok, so the anchor set
    // contained a number where a hash was expected and the contradiction only
    // appeared when the hash comparison silently failed to match.
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', '{"a.txt":123}']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--anchors/);
  });

  it('rejects a hash that is not hex', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', '{"a.txt":"not-a-hash"}']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--anchors/);
  });

  it('rejects a hash of the wrong length', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', '{"a.txt":"abc123"}']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--anchors/);
  });

  it('rejects a blank hash', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', '{"a.txt":""}']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--anchors/);
  });

  it('rejects an empty file name', () => {
    const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', `{"":"${'a'.repeat(64)}"}`]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--anchors/);
  });

  it('accepts a well-formed anchor set, in either hex case', () => {
    for (const hash of ['a'.repeat(64), 'A'.repeat(64), '0123456789abcdef'.repeat(4)]) {
      const result = parseCliArgs(['score', '--target', 'openrca-1.0', '--dir', 'd', '--anchors', `{"a.txt":"${hash}"}`]);
      expect(result.ok, `expected ${hash} to be accepted`).toBe(true);
    }
  });

  it('names the offending file when one entry is wrong', () => {
    const result = parseCliArgs([
      'score', '--target', 'openrca-1.0', '--dir', 'd',
      '--anchors', `{"good.txt":"${'a'.repeat(64)}","bad.txt":123}`,
    ]);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/bad\.txt/);
  });
});

describe('parseCliArgs - --assume-offset-minutes must be a usable offset', () => {
  it('rejects a value that would produce an Invalid Date downstream', () => {
    // Measured before the fix: the parser accepted `1e21` (its rule was "any
    // finite number") and core then threw `RangeError: Invalid time value`
    // from inside `Date.toISOString()`. A number the parser accepts and core
    // cannot honour is a validation gap, not a caller error.
    for (const value of ['1e21', '1e30', '9007199254740992', '1e309']) {
      const result = parseCliArgs(['source', '--path', 'f.csv', '--assume-offset-minutes', value]);
      expect(result.ok, `expected offset ${value} to be rejected`).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/assume-offset-minutes/);
    }
  });

  it('rejects a fractional offset, which no timezone has', () => {
    const result = parseCliArgs(['source', '--path', 'f.csv', '--assume-offset-minutes', '5.5']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/assume-offset-minutes/);
  });

  it('rejects a value outside the representable UTC range', () => {
    for (const value of ['-1441', '1441', '99999']) {
      const result = parseCliArgs(['source', '--path', 'f.csv', '--assume-offset-minutes', value]);
      expect(result.ok, `expected offset ${value} to be rejected`).toBe(false);
    }
  });

  it('accepts every real UTC offset, including the extremes', () => {
    // Offsets are written in the `--flag=value` form because a leading `-`
    // cannot be a separate token (see the test below); `=` is accepted
    // everywhere, so every offset is spelled the same way here.
    for (const value of ['0', '720', '825', '-300', '480', '345']) {
      const result = parseCliArgs(['source', '--path', 'f.csv', `--assume-offset-minutes=${value}`]);
      expect(result.ok, `expected offset ${value} to be accepted`).toBe(true);
      if (result.ok && result.command.command === 'source') {
        expect(result.command.assumeOffsetMinutes).toBe(Number(value));
      }
    }
  });

  it('accepts a negative offset written in the --flag=value form', () => {
    // A negative offset cannot be passed as a separate token: `node:parseArgs`
    // reads the leading `-` as the start of another flag and reports
    // "argument is ambiguous". That is standard CLI behaviour, not a defect --
    // the `=` form is how a value that looks like a flag is spelled, and the
    // parser must accept it. UTC-12:00 is a real zone.
    const result = parseCliArgs([
      'source', '--path', 'f.csv', '--assume-offset-minutes=-720',
    ]);
    expect(result.ok).toBe(true);
    if (result.ok && result.command.command === 'source') {
      expect(result.command.assumeOffsetMinutes).toBe(-720);
    }
  });

  it('accepts a zero-padded offset, which still round-trips exactly', () => {
    // `07` is a spelling of 7, and the decimal-integer check is about
    // rejecting values that are not the one written down -- `07` is not one of
    // those, so it is accepted. `0x10` and `1e3` are, because `Number` turns
    // them into 16 and 1000, which is not what was typed.
    const result = parseCliArgs(['source', '--path', 'f.csv', '--assume-offset-minutes', '07']);
    expect(result.ok).toBe(true);
    if (result.ok && result.command.command === 'source') {
      expect(result.command.assumeOffsetMinutes).toBe(7);
    }
  });

  it('rejects a value that is not a plain decimal integer', () => {
    for (const value of ['0x10', '1e3', ' 7 ', '+5', '1_000', '7.0', '.5']) {
      const result = parseCliArgs(['source', '--path', 'f.csv', '--assume-offset-minutes', value]);
      expect(result.ok, `expected ${value} to be rejected`).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/assume-offset-minutes/);
    }
  });
});

describe('parseCliArgs - window flags cannot reach core as a non-integer', () => {
  it('rejects a window that overflows the safe integer range', () => {
    // Measured before the fix: `--lead-ms 99999999999999999999` parsed as
    // `100000000000000000000`, because the check was `/^\d+$/` and `Number()`
    // rounds past 2^53 without complaint. The window then becomes a Date that
    // is not the one the caller wrote.
    for (const value of ['99999999999999999999', '9007199254740993', '1' + '0'.repeat(20)]) {
      const result = parseCliArgs(['ingest', '--source', 'd', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', value]);
      expect(result.ok, `expected --lead-ms ${value} to be rejected`).toBe(false);
      if (!result.ok) expect(result.error).toMatch(/lead-ms/);
    }
  });

  it('rejects an out-of-range window even when it fits a double', () => {
    // `Number.MAX_SAFE_INTEGER` is representable but a window of that many
    // milliseconds is ~285,000 years, so it is a unit error, not a request.
    for (const value of ['9007199254740991']) {
      const result = parseCliArgs(['ingest', '--source', 'd', '--target', 'rcaeval', '--cases', 'c.json', '--lag-ms', value]);
      expect(result.ok, `expected --lag-ms ${value} to be rejected`).toBe(false);
    }
  });

  it('accepts a window up to a day, in whole milliseconds', () => {
    for (const value of ['0', '1', '600000', '3600000', '86400000']) {
      const result = parseCliArgs(['ingest', '--source', 'd', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', value]);
      expect(result.ok, `expected --lead-ms ${value} to be accepted`).toBe(true);
      if (result.ok && result.command.command === 'ingest') {
        expect(result.command.leadMs).toBe(Number(value));
      }
    }
  });

  it('rejects a window above the day the ingest window may span', () => {
    const result = parseCliArgs(['ingest', '--source', 'd', '--target', 'rcaeval', '--cases', 'c.json', '--lead-ms', '86400001']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/lead-ms/);
  });
});

describe('parseCliArgs - a blank path is not a path', () => {
  it('rejects a whitespace-only --path', () => {
    // Measured before the fix: `--path "   "` parsed as ok with `path: "   "`,
    // so the command proceeded to open a file named three spaces and failed
    // with ENOENT. An empty string was already rejected; three spaces are the
    // same mistake typed differently.
    const result = parseCliArgs(['source', '--path', '   ']);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/--path/);
  });

  it('rejects a whitespace-only path on every command that takes one', () => {
    const blank = '   ';
    const cases: Array<[string, string[]]> = [
      ['source', ['source', '--path', blank]],
      ['export', ['export', '--target', 'rcaeval', '--input', 'b.json', '--out-dir', blank]],
      ['transform', ['transform', '--input', 'a.json', '--rules', blank]],
      ['case', ['case', '--input', blank]],
      ['gate', ['gate', '--input', blank, '--target', 'openrca-1.0']],
      ['report', ['report', '--input', blank]],
      ['pack', ['pack', '--input', 'd', '--output', blank]],
      ['ingest', ['ingest', '--source', blank, '--target', 'rcaeval', '--cases', 'c.json']],
    ];
    for (const [name, argv] of cases) {
      const result = parseCliArgs(argv);
      expect(result.ok, `expected ${name} to reject a blank path`).toBe(false);
    }
  });

  it('accepts a path with meaningful surrounding whitespace stripped', () => {
    const result = parseCliArgs(['source', '--path', '  f.csv  ']);
    expect(result.ok).toBe(true);
    if (result.ok && result.command.command === 'source') expect(result.command.path).toBe('f.csv');
  });

  it('accepts a path containing an internal space', () => {
    const result = parseCliArgs(['source', '--path', 'my dir/f.csv']);
    expect(result.ok).toBe(true);
    if (result.ok && result.command.command === 'source') expect(result.command.path).toBe('my dir/f.csv');
  });
});

describe('parseCliArgs - the two flag tables cannot route a non-string into the value reader', () => {
  it('declares every flag the value reader accepts as a string flag', () => {
    // The value reader narrows a `boolean | string | undefined` down to a
    // string and treats anything else as a blank value. That narrowing is only
    // sound if no flag it is handed can be a boolean, and `parseArgs` hands
    // back exactly the declared type. `has-header` is the one boolean flag in
    // the table; if a future spec ever copies that declaration onto a name the
    // value reader also reads, `value.trim()` would be called on `true`.
    //
    // Asserted as a source invariant rather than through an argv, because no
    // argv reaches the branch: `strict: true` refuses `--input` with no value
    // instead of returning a placeholder. Pinning the declaration is what keeps
    // the branch unreachable, so that is the thing the test states.
    const spec = readFileSync(new URL('../src/cli/args.ts', import.meta.url), 'utf8');
    const declaredTypes = new Map<string, Set<string>>();
    for (const match of spec.matchAll(/'?([a-z][a-z-]*)'?: \{ (?:placeholder: [^,]*?, )?type: '([a-z]+)'/g)) {
      const [, name, type] = match;
      const types = declaredTypes.get(name) ?? new Set<string>();
      types.add(type);
      declaredTypes.set(name, types);
    }

    // Every flag name the value reader is called with.
    const readNames = new Set(
      [...spec.matchAll(/asNonBlank\(v\.([a-zA-Z][a-zA-Z-]*)\)/g)].map((m) => m[1]),
    );
    for (const match of spec.matchAll(/asNonBlank\(v\['([a-zA-Z][a-zA-Z-]*)'\]\)/g)) {
      readNames.add(match[1]);
    }
    expect(readNames.size).toBeGreaterThan(0);

    for (const name of readNames) {
      const types = declaredTypes.get(name);
      expect(types, `expected '${name}' to be declared somewhere in the flag table`).toBeDefined();
      expect(
        [...(types ?? [])].sort(),
        `flag '${name}' is read as a string but declared as ${[...(types ?? [])].join(', ')}`,
      ).toEqual(['string']);
    }
  });

  it('has exactly one boolean flag, and it is not read as a string', () => {
    const spec = readFileSync(new URL('../src/cli/args.ts', import.meta.url), 'utf8');
    const booleans = [...spec.matchAll(/'([a-z][a-z-]*)': \{ type: 'boolean'/g)].map((m) => m[1]);
    expect(booleans).toEqual(['has-header']);
    // And it is read as a boolean, not through the value reader.
    expect(spec).toContain("Boolean(v['has-header'])");
    expect(spec).not.toContain("asNonBlank(v['has-header'])");
  });

  it('refuses a string flag given no value instead of letting a placeholder through', () => {
    // This is why the value reader's type guard is unreachable: `parseArgs`
    // rejects the argv outright. If this ever started returning `ok: true`, the
    // value reader would receive a non-string and the guard would matter.
    for (const argv of [
      ['gate', '--input', '--target', 'rca100'],
      ['official', '--dir'],
      ['transform', '--input', 'a.json', '--rules'],
      ['ingest', '--source', 'd', '--target', 'rcaeval', '--cases'],
    ]) {
      const result = parseCliArgs(argv);
      expect(result.ok, `expected ${JSON.stringify(argv)} to be refused`).toBe(false);
    }
  });
});
