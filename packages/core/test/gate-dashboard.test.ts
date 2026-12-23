import { describe, expect, it } from 'vitest';
import {
  appendGateHistory,
  DEFAULT_TOP_REASONS,
  detectPassRateDrift,
  DRIFT_ALERT_THRESHOLD_PP,
  parseGateHistory,
  renderGateDashboard,
  summarizeGateReports,
} from '../src/report/dashboard.js';
import type { GateResult, QualityGateReport } from '../src/ir/types.js';

function gate(
  gateId: GateResult['gateId'],
  violations: { code: string; message: string; fieldPath?: string }[],
): GateResult {
  return {
    gateId,
    status: violations.length === 0 ? 'passed' : gateId === 'G1' || gateId === 'G2' ? 'failed' : 'quarantined',
    violations,
  };
}

function report(
  caseId: string,
  gateRunId: string,
  runAt: string,
  finalStatus: QualityGateReport['finalStatus'],
  results: GateResult[],
): QualityGateReport {
  return {
    caseId,
    irVersion: '2.0',
    gateRunId,
    runAt,
    results,
    finalStatus,
  };
}

describe('summarizeGateReports', () => {
  it('reports an empty history without inventing a run', () => {
    expect(summarizeGateReports([])).toEqual({
      totalReports: 0,
      totalRuns: 0,
      admitted: 0,
      quarantined: 0,
      rejected: 0,
      runs: [],
      reasons: [],
      topReasons: [],
      blocked: [],
      truncated: false,
    });
  });

  it('counts statuses, groups runs and computes the admitted share', () => {
    const summary = summarizeGateReports([
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', [gate('G1', []), gate('G2', [])]),
      report('b', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
        gate('G1', []),
        gate('G2', []),
        gate('G3', [{ code: 'C3', message: 'bad unit', fieldPath: 'b.unit' }]),
      ]),
      report('c', 'run-1', '2026-01-01T00:00:00.000Z', 'rejected', [
        gate('G1', [{ code: 'C1', message: 'missing root', fieldPath: 'c.root' }]),
        gate('G2', []),
      ]),
    ]);
    expect(summary.totalReports).toBe(3);
    expect(summary.totalRuns).toBe(1);
    expect(summary.admitted).toBe(1);
    expect(summary.quarantined).toBe(1);
    expect(summary.rejected).toBe(1);
    expect(summary.runs).toEqual([
      {
        gateRunId: 'run-1',
        runAt: '2026-01-01T00:00:00.000Z',
        cases: 3,
        admitted: 1,
        quarantined: 1,
        rejected: 1,
        passRate: 1 / 3,
        previousPassRate: null,
        passRateDelta: null,
        direction: 'baseline',
      },
    ]);
  });

  it('orders runs by time and breaks a tie by run id', () => {
    const summary = summarizeGateReports([
      report('late', 'run-z', '2026-01-03T00:00:00.000Z', 'admitted', []),
      report('early', 'run-y', '2026-01-01T00:00:00.000Z', 'admitted', []),
      report('same-day', 'run-x', '2026-01-03T00:00:00.000Z', 'admitted', []),
      report('middle', 'run-a', '2026-01-02T00:00:00.000Z', 'admitted', []),
    ]);
    expect(summary.runs.map((r) => r.gateRunId)).toEqual(['run-y', 'run-a', 'run-x', 'run-z']);
  });

  it('ranks causes by affected cases and breaks ties by gate then code', () => {
    const summary = summarizeGateReports([
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
        gate('G3', [
          { code: 'C3', message: 'one', fieldPath: 'a.unit' },
          { code: 'C3', message: 'again', fieldPath: 'a.other' },
        ]),
        gate('G4', [{ code: 'C9', message: 'four' }]),
      ]),
      report('b', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
        gate('G3', [{ code: 'C3', message: 'two', fieldPath: 'b.unit' }]),
      ]),
      report('c', 'run-2', '2026-01-02T00:00:00.000Z', 'rejected', [
        gate('G1', [{ code: 'C1', message: 'root', fieldPath: 'c.root' }]),
      ]),
    ]);
    expect(summary.reasons.map((r) => `${r.gateId}/${r.code}:${r.cases}`)).toEqual([
      'G3/C3:2',
      'G1/C1:1',
      'G4/C9:1',
    ]);
    expect(summary.reasons[0]).toEqual({
      gateId: 'G3',
      code: 'C3',
      cases: 2,
      caseIds: ['a', 'b'],
      fieldPaths: ['a.unit', 'a.other', 'b.unit'],
    });
    expect(summary.reasons[2]).toEqual({
      gateId: 'G4',
      code: 'C9',
      cases: 1,
      caseIds: ['a'],
      fieldPaths: [],
    });
  });

  it('shows the first N causes and says when more exist', () => {
    const reports = [
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
        gate('G3', [
          { code: 'C1', message: 'm' },
          { code: 'C2', message: 'm' },
          { code: 'C3', message: 'm' },
        ]),
      ]),
    ];
    const cut = summarizeGateReports(reports, 2);
    expect(cut.topReasons).toHaveLength(2);
    expect(cut.reasons).toHaveLength(3);
    expect(cut.truncated).toBe(true);

    const whole = summarizeGateReports(reports, 3);
    expect(whole.topReasons).toHaveLength(3);
    expect(whole.truncated).toBe(false);
  });

  it('uses ten causes by default', () => {
    const reasons = Array.from({ length: 11 }, (_, index) => ({
      code: `C${String(index).padStart(2, '0')}`,
      message: 'm',
    }));
    const summary = summarizeGateReports([
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [gate('G3', reasons)]),
    ]);
    expect(DEFAULT_TOP_REASONS).toBe(10);
    expect(summary.topReasons).toHaveLength(10);
    expect(summary.truncated).toBe(true);
  });

  it('keeps a blocked report with no violation visible instead of dropping it', () => {
    const summary = summarizeGateReports([
      report('quiet', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', []),
    ]);
    expect(summary.blocked).toEqual([
      {
        caseId: 'quiet',
        gateRunId: 'run-1',
        runAt: '2026-01-01T00:00:00.000Z',
        finalStatus: 'quarantined',
        violations: [],
      },
    ]);
  });

  it('measures each run against the previous run and calls the first one the baseline', () => {
    const summary = summarizeGateReports([
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []),
      report('b', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', []),
      report('c', 'run-2', '2026-01-02T00:00:00.000Z', 'admitted', []),
      report('d', 'run-2', '2026-01-02T00:00:00.000Z', 'admitted', []),
      report('e', 'run-3', '2026-01-03T00:00:00.000Z', 'admitted', []),
      report('f', 'run-3', '2026-01-03T00:00:00.000Z', 'rejected', []),
      report('g', 'run-3', '2026-01-03T00:00:00.000Z', 'quarantined', []),
      report('h', 'run-3', '2026-01-03T00:00:00.000Z', 'rejected', []),
    ]);
    const trends = summary.runs.map((run) => ({
      id: run.gateRunId,
      previous: run.previousPassRate,
      delta: run.passRateDelta,
      direction: run.direction,
    }));
    expect(trends[0]).toEqual({ id: 'run-1', previous: null, delta: null, direction: 'baseline' });
    expect(trends[1].id).toBe('run-2');
    expect(trends[1].previous).toBeCloseTo(0.5);
    expect(trends[1].delta).toBeCloseTo(0.5);
    expect(trends[1].direction).toBe('up');
    expect(trends[2].id).toBe('run-3');
    expect(trends[2].previous).toBeCloseTo(1);
    expect(trends[2].delta).toBeCloseTo(-0.75);
    expect(trends[2].direction).toBe('down');
  });

  it('calls an unchanged pass rate flat', () => {
    const summary = summarizeGateReports([
      report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []),
      report('b', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', []),
      report('c', 'run-2', '2026-01-02T00:00:00.000Z', 'admitted', []),
      report('d', 'run-2', '2026-01-02T00:00:00.000Z', 'quarantined', []),
    ]);
    expect(summary.runs[1].direction).toBe('flat');
    expect(summary.runs[1].passRateDelta).toBe(0);
  });

  it('refuses an unusable limit, a mixed clock on one run and a non-ISO run time', () => {
    expect(() => summarizeGateReports([], 0)).toThrow(/positive integer/);
    expect(() => summarizeGateReports([], 1.5)).toThrow(/positive integer/);
    expect(() =>
      summarizeGateReports([
        report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []),
        report('b', 'run-1', '2026-01-01T00:00:01.000Z', 'admitted', []),
      ]),
    ).toThrow(/carries two runAt values/);
    expect(() => summarizeGateReports([report('a', 'run-1', 'not-a-date', 'admitted', [])])).toThrow(/iso8601/);
  });
});

describe('renderGateDashboard', () => {
  it('renders explicit empty states for a history with no reports', () => {
    const html = renderGateDashboard({ title: 'Empty dashboard', reports: [] });
    expect(html).toContain('<h1>Empty dashboard</h1>');
    expect(html).toContain('0 report(s) across 0 run(s)');
    expect(html).toContain('No quarantine reasons recorded.');
    expect(html).toContain('No case was blocked.');
  });

  it('renders the pass rate, the ranked causes and the drill-down', () => {
    const html = renderGateDashboard({
      title: 'Nightly dashboard',
      reports: [
        report('case-1', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []),
        report('case-2', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
          gate('G3', [{ code: 'UNIT', message: 'unit missing', fieldPath: 'case-2.unit' }]),
        ]),
        report('case-3', 'run-2', '2026-01-02T00:00:00.000Z', 'rejected', [
          gate('G1', [{ code: 'ROOT', message: 'root missing' }]),
        ]),
      ],
    });
    expect(html).toContain('3 report(s) across 2 run(s): 1 admitted, 1 quarantined, 1 rejected.');
    expect(html).toContain('<td>run-1</td>');
    expect(html).toContain('<td>50.0%</td>');
    expect(html).toContain('<td>UNIT</td>');
    expect(html).toContain('case-2.unit');
    expect(html).toContain('<li><b>G3</b> · UNIT @ case-2.unit — unit missing</li>');
    // A violation without a field path does not invent an "@".
    expect(html).toContain('<li><b>G1</b> · ROOT — root missing</li>');
  });

  it('escapes every value that came from a report', () => {
    const html = renderGateDashboard({
      title: '<script>alert("title")</script>',
      reports: [
        report('<case&1>', '<run>', '2026-01-01T00:00:00.000Z', 'quarantined', [
          gate('G3', [{ code: '<code>', message: '<img src=x>', fieldPath: '<path>' }]),
        ]),
      ],
    });
    expect(html).toContain('&lt;script&gt;alert(&quot;title&quot;)&lt;/script&gt;');
    expect(html).toContain('&lt;case&amp;1&gt;');
    expect(html).toContain('&lt;run&gt;');
    expect(html).toContain('&lt;code&gt;');
    expect(html).toContain('&lt;img src=x&gt;');
    expect(html).toContain('&lt;path&gt;');
    expect(html).not.toContain('<script>alert');
    expect(html).not.toContain('<img src=x>');
  });

  it('states how many causes are hidden beyond the top N', () => {
    const html = renderGateDashboard({
      title: 'Cut',
      topN: 1,
      reports: [
        report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [
          gate('G3', [
            { code: 'A', message: 'm' },
            { code: 'B', message: 'm' },
          ]),
        ]),
      ],
    });
    expect(html).toContain('Showing 1 of 2 distinct reason(s)');
    expect(html).toContain('1 further reason(s) are recorded beyond the top 1.');
  });

  it('shows a blocked row with no violations as an explicit note', () => {
    const html = renderGateDashboard({
      title: 'Quiet',
      reports: [report('quiet', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', [])],
    });
    expect(html).toContain('no violation recorded');
  });
});

describe('renderGateDashboard trend column', () => {
  it('renders the baseline and the signed movement between runs', () => {
    const html = renderGateDashboard({
      title: 'Trend',
      reports: [
        report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []),
        report('b', 'run-1', '2026-01-01T00:00:00.000Z', 'quarantined', []),
        report('c', 'run-2', '2026-01-02T00:00:00.000Z', 'admitted', []),
        report('d', 'run-2', '2026-01-02T00:00:00.000Z', 'admitted', []),
        report('e', 'run-3', '2026-01-03T00:00:00.000Z', 'admitted', []),
        report('f', 'run-3', '2026-01-03T00:00:00.000Z', 'quarantined', []),
        report('g', 'run-4', '2026-01-04T00:00:00.000Z', 'admitted', []),
        report('h', 'run-4', '2026-01-04T00:00:00.000Z', 'quarantined', []),
      ],
    });
    expect(html).toContain('<th>Trend</th>');
    expect(html).toContain('<td class="scope">baseline</td>');
    expect(html).toContain('<td class="ok">+50.0 pp</td>');
    expect(html).toContain('<td class="bad">-50.0 pp</td>');
    expect(html).toContain('<td class="scope">0.0 pp</td>');
  });
});

describe('parseGateHistory', () => {
  const valid = report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', [
    gate('G1', []),
    gate('G3', [{ code: 'C', message: 'm', fieldPath: 'a.unit' }]),
  ]);

  it('accepts the report shape the gate command emits', () => {
    expect(parseGateHistory([valid, { ...valid, mutationTestPassed: true }])).toEqual([valid, { ...valid, mutationTestPassed: true }]);
    expect(parseGateHistory([])).toEqual([]);
  });

  it('refuses a value that is not an array at the root', () => {
    expect(() => parseGateHistory({ reports: [valid] })).toThrow(/invalid gate history at \(root\)/);
  });

  it('names the offending field when a report is malformed', () => {
    expect(() => parseGateHistory([{ ...valid, finalStatus: 'bogus' }])).toThrow(/at 0\.finalStatus/);
    expect(() =>
      parseGateHistory([{ ...valid, results: [{ gateId: 'G9', status: 'passed', violations: [] }] }]),
    ).toThrow(/at 0\.results\.0\.gateId/);
    expect(() =>
      parseGateHistory([
        { ...valid, results: [{ gateId: 'G1', status: 'passed', violations: [{ code: 'C' }] }] },
      ]),
    ).toThrow(/at 0\.results\.0\.violations\.0\.message/);
  });
});

describe('appendGateHistory', () => {
  const first = report('a', 'run-1', '2026-01-01T00:00:00.000Z', 'admitted', []);
  const second = report('b', 'run-2', '2026-01-02T00:00:00.000Z', 'quarantined', []);

  it('appends to an empty history and returns a new array', () => {
    const grown = appendGateHistory([], first);
    expect(grown).toEqual([first]);
    expect(grown).not.toBe(first);
  });

  it('keeps reports from one run together and a second case in the same run is allowed', () => {
    const sibling = report('c', 'run-1', '2026-01-01T00:00:00.000Z', 'rejected', []);
    expect(appendGateHistory([first], sibling)).toEqual([first, sibling]);
  });

  it('appends a later run after earlier reports', () => {
    expect(appendGateHistory([first], second)).toEqual([first, second]);
  });

  it('refuses a malformed existing history with the offending path', () => {
    expect(() => appendGateHistory({ reports: [] }, first)).toThrow(/invalid gate history at \(root\)/);
    expect(() => appendGateHistory([{ ...first, finalStatus: 'bogus' }], second)).toThrow(/at 0\.finalStatus/);
  });

  it('refuses a malformed incoming report before appending it', () => {
    expect(() => appendGateHistory([], { ...first, gateRunId: 7 } as unknown as QualityGateReport)).toThrow(
      /invalid gate history at 0\.gateRunId/,
    );
  });

  it('refuses a case that is already recorded in the run', () => {
    expect(() => appendGateHistory([first], { ...first })).toThrow(
      /already holds case 'a' in run 'run-1'/,
    );
  });

  it('refuses one run id carrying two clocks', () => {
    expect(() =>
      appendGateHistory([first], report('z', 'run-1', '2026-01-02T00:00:00.000Z', 'admitted', [])),
    ).toThrow(/gate run 'run-1' was recorded at '2026-01-01T00:00:00.000Z', not '2026-01-02T00:00:00.000Z'/);
  });
});

/**
 * `detectPassRateDrift` turns the trend column into an alert.
 *
 * The alert is about movement between consecutive runs, so it is computed from
 * the same `runs` rows the dashboard renders rather than from a second pass over
 * the history. The threshold is in percentage points and a drop exactly on it
 * alerts: a threshold a run can land on and miss by floating-point noise is a
 * threshold that fires on one machine and not another.
 */
describe('detectPassRateDrift', () => {
  const batch = (
    gateRunId: string,
    runAt: string,
    admitted: number,
    total: number,
  ): QualityGateReport[] =>
    Array.from({ length: total }, (_, index) =>
      report(
        `${gateRunId}-${index}`,
        gateRunId,
        runAt,
        index < admitted ? 'admitted' : 'quarantined',
        [],
      ),
    );

  it('uses ten percentage points by default', () => {
    expect(DRIFT_ALERT_THRESHOLD_PP).toBe(10);
  });

  it('alerts on a drop of exactly the threshold and not one point short', () => {
    const atThreshold = summarizeGateReports([
      ...batch('run-1', '2026-01-01T00:00:00.000Z', 100, 100),
      ...batch('run-2', '2026-01-02T00:00:00.000Z', 90, 100),
    ]).runs;
    expect(detectPassRateDrift(atThreshold)).toEqual([
      {
        gateRunId: 'run-2',
        previousGateRunId: 'run-1',
        previousPassRate: 1,
        passRate: 0.9,
        dropPoints: 10,
      },
    ]);

    const below = summarizeGateReports([
      ...batch('run-1', '2026-01-01T00:00:00.000Z', 100, 100),
      ...batch('run-2', '2026-01-02T00:00:00.000Z', 91, 100),
    ]).runs;
    expect(detectPassRateDrift(below)).toEqual([]);
  });

  it('takes a custom threshold and ignores runs that did not fall', () => {
    const runs = summarizeGateReports([
      ...batch('run-1', '2026-01-01T00:00:00.000Z', 50, 100),
      ...batch('run-2', '2026-01-02T00:00:00.000Z', 44, 100),
      ...batch('run-3', '2026-01-03T00:00:00.000Z', 44, 100),
      ...batch('run-4', '2026-01-04T00:00:00.000Z', 50, 100),
    ]).runs;
    expect(detectPassRateDrift(runs, 5)).toHaveLength(1);
    expect(detectPassRateDrift(runs, 5)[0]!.gateRunId).toBe('run-2');
    expect(detectPassRateDrift(runs, 5)[0]!.dropPoints).toBe(6);
    expect(detectPassRateDrift(runs, 7)).toEqual([]);
  });

  it('keeps a single run quiet because there is nothing to drift from', () => {
    const runs = summarizeGateReports(batch('run-1', '2026-01-01T00:00:00.000Z', 0, 1)).runs;
    expect(detectPassRateDrift(runs)).toEqual([]);
  });
});
