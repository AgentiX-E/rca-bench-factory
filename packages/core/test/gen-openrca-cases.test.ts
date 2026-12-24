import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * The scripts this file executes. Rule 7 of `gate-sites-are-proven.test.ts`
 * reconciles this declaration against the spawn calls below.
 */
const DRIVES = ['scripts/gen-openrca-cases.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'gen-openrca-cases.mjs');

/** Suite budget: one test spawns the script over a fixture and passes 1 s on CI. */
const FILE_TIMEOUT_MS = 30_000;

interface Outcome {
  status: number;
  stdout: string;
  stderr: string;
}

function run(args: string[]): Outcome {
  const result = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', cwd: ROOT });
  return { status: result.status ?? -1, stdout: result.stdout ?? '', stderr: result.stderr ?? '' };
}

const QUERY_HEADER = 'task_index,instruction,scoring_points';
const RECORD_HEADER = 'level,reason,component,timestamp,datetime';

const GOOD_INSTRUCTION = 'Locate the fault from 10:00 to 10:30 on 11, 2020 in the service telemetry.';
const GOOD_SCORING = 'The only predicted root cause component is adservice';

function queryRow(taskIndex = 'task_7', instruction = GOOD_INSTRUCTION, scoring = GOOD_SCORING): string {
  return `${taskIndex},"${instruction}","${scoring}"`;
}

function recordRow(
  component = 'adservice',
  reason = 'cpu',
  datetime = '2020-04-11 10:05:00',
): string {
  return `service,${reason},${component},1586570700000,${datetime}`;
}

interface FixtureOptions {
  sliceDates?: string[];
  systems?: string[];
  queryText?: string;
  recordText?: string;
}

const temps: string[] = [];

function fixture(options: FixtureOptions = {}): { slice: string; labels: string; out: string; dir: string } {
  const dir = mkdtempSync(join(tmpdir(), 'gen-openrca-cases-'));
  temps.push(dir);
  const slice = join(dir, 'slice');
  const labels = join(dir, 'labels');
  mkdirSync(slice, { recursive: true });
  mkdirSync(labels, { recursive: true });
  for (const system of options.systems ?? ['Telecom']) {
    mkdirSync(join(slice, system, 'telemetry'), { recursive: true });
    for (const date of options.sliceDates ?? ['2020_04_11']) {
      mkdirSync(join(slice, system, 'telemetry', date), { recursive: true });
    }
  }
  writeFileSync(join(labels, 'query.csv'), options.queryText ?? `${QUERY_HEADER}\n${queryRow()}\n`);
  writeFileSync(join(labels, 'record.csv'), options.recordText ?? `${RECORD_HEADER}\n${recordRow()}\n`);
  return { slice, labels, out: join(dir, 'cases.json'), dir };
}

afterAll(() => {
  for (const dir of temps) rmSync(dir, { recursive: true, force: true });
});

describe('gen-openrca-cases', { timeout: FILE_TIMEOUT_MS }, () => {
  it('derives one descriptor per label row inside the slice, with the window the record clock names', () => {
    const { slice, labels, out } = fixture();
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.schema).toBe('rca-bench-openrca-cases/1');
    expect(document.system).toBe('Telecom');
    expect(document.labels.rows).toBe(1);
    expect(document.labels.blankRows).toBe(0);
    expect(document.slice).toEqual({ telemetryRoot: 'Telecom', dates: ['2020_04_11'], selected: 1 });
    expect(document.cases).toHaveLength(1);
    const one = document.cases[0];
    expect(one.caseId).toBe('telecom-2020_04_11-1005');
    expect(one.injectTime).toBe('2020-04-11T02:05:00.000Z');
    expect(one.window).toEqual({
      start: '2020-04-11T02:00:00.000Z',
      end: '2020-04-11T02:30:00.000Z',
    });
    expect(one.query).toBe(GOOD_INSTRUCTION);
    expect(one.scoringPoints).toBe(GOOD_SCORING);
    const queryText = readFileSync(join(labels, 'query.csv'), 'utf8');
    expect(document.labels.query.sha256).toBe(createHash('sha256').update(queryText).digest('hex'));
    expect(document.labels.query.bytes).toBe(Buffer.byteLength(queryText));
  });

  it('rolls the window end into the next day when the half-hour crosses midnight', () => {
    const instruction = 'Locate the fault from 23:30 to 00:00 on 11, 2020 in the service telemetry.';
    const { slice, labels, out } = fixture({
      queryText: `${QUERY_HEADER}\n${queryRow('task_7', instruction)}\n`,
      recordText: `${RECORD_HEADER}\n${recordRow('adservice', 'cpu', '2020-04-11 23:30:10')}\n`,
    });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    const one = document.cases[0];
    expect(one.caseId).toBe('telecom-2020_04_11-2330');
    expect(one.window).toEqual({
      start: '2020-04-11T15:30:00.000Z',
      end: '2020-04-11T16:00:00.000Z',
    });
  });

  it('keeps the labels of other dates out of the descriptor but counts them as label rows', () => {
    const queryText = `${QUERY_HEADER}\n${queryRow()}\n${queryRow('task_7', 'Fault from 10:00 to 10:30 on 12, 2020.')}\n`;
    const recordText =
      `${RECORD_HEADER}\n${recordRow()}\n${recordRow('adservice', 'cpu', '2020-04-12 10:05:00')}\n`;
    const { slice, labels, out } = fixture({ queryText, recordText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.labels.rows).toBe(2);
    expect(document.slice.selected).toBe(1);
    expect(document.cases.map((one: { date: string }) => one.date)).toEqual(['2020_04_11']);
  });

  it('ignores trailing blank lines in the label tables and records them', () => {
    const { slice, labels, out } = fixture({
      queryText: `${QUERY_HEADER}\n${queryRow()}\n\n`,
      recordText: `${RECORD_HEADER}\n${recordRow()}\n\n`,
    });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.labels.blankRows).toBe(2);
    expect(document.cases).toHaveLength(1);
  });

  it('sorts the cases by injection instant', () => {
    const queryText =
      `${QUERY_HEADER}\n${queryRow('task_7', 'Fault from 10:30 to 11:00 on 11, 2020.')}\n${queryRow()}\n`;
    const recordText =
      `${RECORD_HEADER}\n${recordRow('adservice', 'cpu', '2020-04-11 10:35:00')}\n${recordRow()}\n`;
    const { slice, labels, out } = fixture({ queryText, recordText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases.map((one: { caseId: string }) => one.caseId)).toEqual([
      'telecom-2020_04_11-1005',
      'telecom-2020_04_11-1035',
    ]);
  });

  it('refuses a row whose task text states a window the record clock does not fall in', () => {
    const { slice, labels, out } = fixture({
      queryText: `${QUERY_HEADER}\n${queryRow('task_7', 'Fault from 09:00 to 09:30 on 11, 2020.')}\n`,
    });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('the task text states 09:00 and 09:30');
    expect(result.stderr).toContain('10:00 to 10:30');
  });

  it('refuses a row whose task text does not name the record day', () => {
    const { slice, labels, out } = fixture({
      queryText: `${QUERY_HEADER}\n${queryRow('task_7', 'Fault from 10:00 to 10:30 on 12, 2020.')}\n`,
    });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('does not name the record\'s day (11, 2020)');
  });

  it('refuses an unknown task index and a record with no component', () => {
    const queryText = `${QUERY_HEADER}\n${queryRow('task_9')}\n${queryRow()}\n`;
    const recordText = `${RECORD_HEADER}\n${recordRow()}\n${recordRow('', 'cpu')}\n`;
    const { slice, labels, out } = fixture({ queryText, recordText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain("task_index 'task_9' is not one of");
    expect(result.stderr).toContain('names no component or reason');
  });

  it('refuses a label pair whose row counts differ, because the tables pair by order', () => {
    const queryText = `${QUERY_HEADER}\n${queryRow()}\n${queryRow()}\n`;
    const { slice, labels, out } = fixture({ queryText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('query.csv holds 2 row(s) and record.csv holds 1');
  });

  it('refuses a datetime that is not a UTC+8 wall clock', () => {
    const recordText = `${RECORD_HEADER}\n${recordRow('adservice', 'cpu', '2020-04-11T10:05:00Z')}\n`;
    const { slice, labels, out } = fixture({ recordText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(1);
    expect(result.stderr).toContain('is not a UTC+8 wall clock');
  });

  it('refuses two rows that would share one case id', () => {
    const queryText = `${QUERY_HEADER}\n${queryRow()}\n${queryRow()}\n`;
    const recordText = `${RECORD_HEADER}\n${recordRow()}\n${recordRow()}\n`;
    const { slice, labels, out } = fixture({ queryText, recordText });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.cases).toHaveLength(1);
    expect(result.stderr).toContain("case id 'telecom-2020_04_11-1005' is already taken");
  });

  it('reads a slice whose telemetry sits under a cluster directory and names the cluster in the case id', () => {
    const instruction = 'Locate the fault from 09:00 to 09:30 on 20, 2022 in the service telemetry.';
    const { slice, labels, out } = fixture({
      systems: ['Market/cloudbed-1'],
      sliceDates: ['2022_03_20'],
      queryText: `${QUERY_HEADER}\n${queryRow('task_7', instruction)}\n`,
      recordText: `${RECORD_HEADER}\n${recordRow('shippingservice-1', 'cpu', '2022-03-20 09:09:06')}\n`,
    });
    const result = run(['--slice', slice, '--labels', labels, '--out', out]);
    expect(result.status).toBe(0);
    const document = JSON.parse(readFileSync(out, 'utf8'));
    expect(document.system).toBe('Market');
    expect(document.slice).toEqual({
      telemetryRoot: 'Market/cloudbed-1',
      dates: ['2022_03_20'],
      selected: 1,
    });
    expect(document.cases[0].caseId).toBe('market-cloudbed-1-2022_03_20-0909');
    expect(document.cases[0].system).toBe('Market');
  });

  it('refuses a slice with no telemetry root or with two', () => {
    const empty = fixture({ systems: [] });
    const none = run(['--slice', empty.slice, '--labels', empty.labels, '--out', empty.out]);
    expect(none.status).toBe(1);
    expect(none.stderr).toContain('holds 0 telemetry root(s)');

    const two = fixture({ systems: ['Telecom', 'Bank'] });
    const both = run(['--slice', two.slice, '--labels', two.labels, '--out', two.out]);
    expect(both.status).toBe(1);
    expect(both.stderr).toContain('holds 2 telemetry root(s) (Bank, Telecom)');

    const clusters = fixture({
      systems: ['Market/cloudbed-1', 'Market/cloudbed-2'],
    });
    const ambiguous = run(['--slice', clusters.slice, '--labels', clusters.labels, '--out', clusters.out]);
    expect(ambiguous.status).toBe(1);
    expect(ambiguous.stderr).toContain('holds 2 telemetry root(s) (Market/cloudbed-1, Market/cloudbed-2)');
  });

  it('refuses a slice that holds no date directory, and labels that match none of its dates', () => {
    const noDates = fixture({ sliceDates: [] });
    const empty = run(['--slice', noDates.slice, '--labels', noDates.labels, '--out', noDates.out]);
    expect(empty.status).toBe(1);
    expect(empty.stderr).toContain('holds no date directory');

    const otherDate = fixture({ sliceDates: ['2020_05_01'] });
    const unmatched = run(['--slice', otherDate.slice, '--labels', otherDate.labels, '--out', otherDate.out]);
    expect(unmatched.status).toBe(1);
    expect(unmatched.stderr).toContain('no case in the labels falls inside the slice');
  });

  it('requires the three flags and a label directory that exists', () => {
    const { slice, labels, dir } = fixture();
    expect(run(['--labels', labels, '--out', join(dir, 'o.json')]).stderr).toContain('--slice is required');
    expect(run(['--slice', slice, '--out', join(dir, 'o.json')]).stderr).toContain('--labels is required');
    expect(run(['--slice', slice, '--labels', labels]).stderr).toContain('--out is required');
    expect(
      run(['--slice', slice, '--labels', join(dir, 'absent'), '--out', join(dir, 'o.json')]).stderr,
    ).toContain('does not exist or is not a directory');
    expect(run(['--slice', slice, '--labels', labels, '--out']).stderr).toContain(
      '--out requires a value',
    );
  });

  it('declares the script it drives', () => {
    expect(DRIVES).toEqual(['scripts/gen-openrca-cases.mjs']);
  });
});
