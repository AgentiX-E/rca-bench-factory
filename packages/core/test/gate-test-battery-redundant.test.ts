import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * A declared survivor that turns red is caught, not redundant.
 *
 * ## The defect this file holds down
 *
 * `gate-tests-battery.py` keeps two kinds of number in the same summary. Six are
 * verdicts counted while rows are decided (`caught`, `survived`, `inert`,
 * `timed_out`, `unparseable`, `unattributed`), and one -- `redundant` -- was written
 * as `len(EXPECTED_SURVIVORS)`, the size of a declaration, not the number of rows
 * the run actually judged redundant.
 *
 * Those agree only while every declared survivor survives. A row in
 * `EXPECTED_SURVIVORS` declares no witness (`attribute` returns CAUGHT for an empty
 * witness whenever the suite goes red), so the day the guard behind a "redundant"
 * injection starts to hold, that row is judged CAUGHT: `caught` rises by one and
 * `redundant` stays at the declaration size. The report then claims one more verdict
 * than there are injections, and the same row is counted twice under two names.
 * This is the shape finding 156 and 685 name elsewhere: a sentence whose number is
 * printed beside the verdicts it is not part of, and which nobody reads back.
 *
 * ## What is driven here
 *
 * The real `_measure` runs, over a scratch gate whose mutation the stub runner
 * answers. Only the child that would be vitest is a stand-in (vitest invoking the
 * battery invokes vitest, measured in `gate-test-battery-timeout.test.ts`); the
 * verdict loop, `attribute` and the summary are the shipped module's own.
 */
const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const BATTERY = resolve(ROOT, 'scripts', 'injection', 'gate-tests-battery.py');

const scratch = mkdtempSync(join(tmpdir(), 'rca-bench-gate-redundant-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

interface Driven {
  status: number;
  summary: Record<string, unknown>;
  printed: string;
  rows: { verdict: string }[];
}

/**
 * One row, declared redundant, whose run goes red on an unmatched title. Because an
 * expected survivor declares no witness, `attribute` must call it CAUGHT; the report
 * must then say `redundant: 0`, not `1`.
 */
const DRIVER = `
import contextlib, importlib.util, io, json, os, pathlib, tempfile

BATTERY = ${JSON.stringify(BATTERY)}
spec = importlib.util.spec_from_file_location('gb', BATTERY)
gb = importlib.util.module_from_spec(spec)
spec.loader.exec_module(gb)

work = pathlib.Path(tempfile.mkdtemp())
subject = work / 'gate.mjs'
subject.write_text('const guard = 1;\\n')
NAME = 'a survivor that turned red'

def red():
    return '\\u00d7 some failing title\\nTests  1 failed | 1 passed (2)'

CALLS = []
def fake_run_tests(test_file, aim=None):
    CALLS.append(aim)
    return 1, red(), 0.01

gb.run_tests = fake_run_tests
gb.assert_vitest_is_callable = lambda: None
gb.verify_expectations = lambda probe=False, writing=False: 0
captured = {}
def capture(results, summary):
    captured['summary'] = summary
    captured['rows'] = [{'verdict': row[1]} for row in results]
gb.write_report = capture
gb.INJECTIONS = [(NAME, str(subject), 'check-redundant.test.ts',
                  lambda text: text + '// mutated\\n', 'the survivor guard')]
# An expected survivor declares no witness -- exactly the shipped shape.
gb.EXPECTATIONS = {NAME: ()}
gb.EXPECTED_SURVIVORS = {NAME: 'redundant with the guard below it'}
gb.ORIGINALS = {str(subject): subject.read_text()}
gb.LOCK_PATH = work / 'lock'
gb.acquire_exclusive_lock = lambda: os.open(str(gb.LOCK_PATH), os.O_CREAT | os.O_WRONLY)
gb.WITNESSES_PATH = work / 'gate-witnesses.json'
gb.WITNESSES_PATH.write_text(json.dumps({'injections': {}}))

printed = io.StringIO()
with contextlib.redirect_stdout(printed):
    status = gb._measure()

print(json.dumps({
    'status': status,
    'summary': captured.get('summary', {}),
    'rows': captured.get('rows', []),
    'printed': printed.getvalue(),
    'calls': CALLS,
}))
`;

function drive(): Driven {
  const run = spawnSync('python3', ['-c', DRIVER], { cwd: ROOT, encoding: 'utf8' });
  const out = `${run.stdout}${run.stderr}`;
  expect(run.status, out).toBe(0);
  const payload = JSON.parse(out.trim().split('\n').at(-1) ?? 'null');
  return payload as Driven;
}

describe('scripts · a declared survivor that turns red is caught, not redundant', () => {
  const driven = drive();

  it('the row that turned red is judged CAUGHT', () => {
    expect(driven.rows.map((row) => row.verdict)).toEqual(['CAUGHT']);
    expect(driven.summary.caught).toBe(1);
  });

  it('redundant counts the rows judged redundant, not the declarations', () => {
    // The row was judged CAUGHT, so no row was judged REDUNDANT. The declaration
    // table still holds one entry -- printing its length here would claim one more
    // verdict than the battery ran and count the same row under two names.
    expect(driven.summary.redundant).toBe(0);
  });

  it('every verdict is counted exactly once', () => {
    const counted = ['caught', 'survived', 'inert', 'timed_out', 'unparseable', 'unattributed', 'redundant']
      .reduce((sum, key) => sum + Number(driven.summary[key] ?? 0), 0);
    expect(counted).toBe(driven.rows.length);
  });

  it('the printed line names the judged count, not the declaration size', () => {
    expect(driven.printed).toContain('0 redundant (expected)');
  });
});
