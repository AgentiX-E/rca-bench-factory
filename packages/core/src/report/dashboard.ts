import { z } from 'zod';
import type { GateId, QualityGateReport } from '../ir/types.js';
import { isoUtcToEpochMs, parseTimestamp } from '../util/time.js';
import { escapeHtml } from './html.js';

/**
 * Quality-gate dashboard (M4 / V3).
 *
 * The single-bundle page in `html.ts` answers "what happened to this bundle".
 * A dashboard answers the questions a dataset owner asks across many runs:
 * how many cases pass, which causes hold the rest back, and where a reader can
 * drill down to the rejected field. Like every renderer in this directory it
 * is pure: it takes recorded `QualityGateReport` objects and returns HTML.
 *
 * The history shape is deliberately the report `rca-bench gate` already emits,
 * so a reader records it by redirecting that command rather than by hand.
 */

/** How many distinct quarantine causes the dashboard shows unless told otherwise. */
export const DEFAULT_TOP_REASONS = 10;

/** One run's counts. */
export interface GateRunRow {
  gateRunId: string;
  runAt: string;
  cases: number;
  admitted: number;
  quarantined: number;
  rejected: number;
  passRate: number;
  /** Pass rate of the run immediately before this one, or null for the first. */
  previousPassRate: number | null;
  /** `passRate - previousPassRate`, or null for the first run. */
  passRateDelta: number | null;
  direction: RunTrendDirection;
}

/** Which way a run's pass rate moved against the previous run. */
export type RunTrendDirection = 'baseline' | 'up' | 'down' | 'flat';

/** One quarantine cause, aggregated across the recorded reports. */
export interface GateReasonRow {
  gateId: GateId;
  code: string;
  /** Reports carrying this cause at least once. */
  cases: number;
  /** Case ids carrying it, in the order they were recorded, without repeats. */
  caseIds: string[];
  /** Distinct field paths seen with it, in the order they were recorded. */
  fieldPaths: string[];
}

/** One non-admitted report, flattened for drill-down to its fields. */
export interface GateBlockedRow {
  caseId: string;
  gateRunId: string;
  runAt: string;
  finalStatus: QualityGateReport['finalStatus'];
  violations: {
    gateId: GateId;
    code: string;
    fieldPath?: string;
    message: string;
  }[];
}

/** Everything the dashboard renders, computed in one pass over the history. */
export interface GateDashboard {
  totalReports: number;
  totalRuns: number;
  admitted: number;
  quarantined: number;
  rejected: number;
  /** Runs in time order, ties broken by run id. */
  runs: GateRunRow[];
  /** Every distinct cause, sorted by affected cases, then gate, then code. */
  reasons: GateReasonRow[];
  /** The first `limit` causes. */
  topReasons: GateReasonRow[];
  /** Reports that were not admitted, with the violations that held them back. */
  blocked: GateBlockedRow[];
  /** True when `reasons` holds more causes than `topReasons` shows. */
  truncated: boolean;
}

/** Read the `runAt` of a report as an epoch, refusing a value that is not a timestamp. */
function epochOf(runAt: string): number {
  return isoUtcToEpochMs(parseTimestamp(runAt, 'iso8601').isoUtc);
}

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * Group recorded gate reports into run counts, ranked quarantine causes and a
 * per-case drill-down.
 *
 * @throws {RangeError} when `topN` is not a positive integer.
 * @throws {Error} when one `gateRunId` appears with two different `runAt` values,
 *         because a run has one clock and a merged row would hide which.
 * @throws {TimeParseError} when a `runAt` is not an ISO-8601 timestamp.
 */
export function summarizeGateReports(
  reports: readonly QualityGateReport[],
  topN: number = DEFAULT_TOP_REASONS,
): GateDashboard {
  if (!Number.isInteger(topN) || topN < 1) {
    throw new RangeError(`topN must be a positive integer; got ${String(topN)}`);
  }

  const byRun = new Map<string, { runAt: string; epoch: number; reports: QualityGateReport[] }>();
  for (const report of reports) {
    const epoch = epochOf(report.runAt);
    const existing = byRun.get(report.gateRunId);
    if (existing !== undefined) {
      if (existing.runAt !== report.runAt) {
        throw new Error(
          `gate run '${report.gateRunId}' carries two runAt values: '${existing.runAt}' and '${report.runAt}'`,
        );
      }
      existing.reports.push(report);
    } else {
      byRun.set(report.gateRunId, { runAt: report.runAt, epoch, reports: [report] });
    }
  }

  const ordered = [...byRun.entries()].sort(
    ([leftId, left], [rightId, right]) => left.epoch - right.epoch || compareText(leftId, rightId),
  );

  const runs: GateRunRow[] = [];
  const reasonsByKey = new Map<string, GateReasonRow>();
  const blocked: GateBlockedRow[] = [];
  let admitted = 0;
  let quarantined = 0;
  let rejected = 0;

  for (const [gateRunId, run] of ordered) {
    let runAdmitted = 0;
    let runQuarantined = 0;
    let runRejected = 0;

    for (const report of run.reports) {
      if (report.finalStatus === 'admitted') {
        admitted += 1;
        runAdmitted += 1;
      } else if (report.finalStatus === 'quarantined') {
        quarantined += 1;
        runQuarantined += 1;
      } else {
        rejected += 1;
        runRejected += 1;
      }

      const violations: GateBlockedRow['violations'] = [];
      const seenInReport = new Set<string>();
      for (const result of report.results) {
        for (const violation of result.violations) {
          violations.push({
            gateId: result.gateId,
            code: violation.code,
            ...(violation.fieldPath === undefined ? {} : { fieldPath: violation.fieldPath }),
            message: violation.message,
          });

          const key = `${result.gateId}\u0000${violation.code}`;
          let row = reasonsByKey.get(key);
          if (row === undefined) {
            row = { gateId: result.gateId, code: violation.code, cases: 0, caseIds: [], fieldPaths: [] };
            reasonsByKey.set(key, row);
          }
          if (!seenInReport.has(key)) {
            seenInReport.add(key);
            row.cases += 1;
            row.caseIds.push(report.caseId);
          }
          if (violation.fieldPath !== undefined && !row.fieldPaths.includes(violation.fieldPath)) {
            row.fieldPaths.push(violation.fieldPath);
          }
        }
      }

      if (report.finalStatus !== 'admitted') {
        blocked.push({
          caseId: report.caseId,
          gateRunId,
          runAt: report.runAt,
          finalStatus: report.finalStatus,
          violations,
        });
      }
    }

    const cases = run.reports.length;
    const passRate = runAdmitted / cases;
    const previous = runs.length === 0 ? undefined : runs[runs.length - 1];
    const previousPassRate = previous === undefined ? null : previous.passRate;
    const passRateDelta = previousPassRate === null ? null : passRate - previousPassRate;
    const direction: RunTrendDirection = passRateDelta === null
      ? 'baseline'
      : passRateDelta > 0 ? 'up' : passRateDelta < 0 ? 'down' : 'flat';
    runs.push({
      gateRunId,
      runAt: run.runAt,
      cases,
      admitted: runAdmitted,
      quarantined: runQuarantined,
      rejected: runRejected,
      passRate,
      previousPassRate,
      passRateDelta,
      direction,
    });
  }

  const reasons = [...reasonsByKey.values()].sort(
    (left, right) =>
      right.cases - left.cases ||
      compareText(left.gateId, right.gateId) ||
      compareText(left.code, right.code),
  );

  return {
    totalReports: reports.length,
    totalRuns: runs.length,
    admitted,
    quarantined,
    rejected,
    runs,
    reasons,
    topReasons: reasons.slice(0, topN),
    blocked,
    truncated: reasons.length > topN,
  };
}

/**
 * The pass-rate fall, in percentage points, at which a run raises a drift alert.
 *
 * Ten points is a tenth of the scale: a run whose admitted share falls by a
 * tenth against the run before it is no longer noise in a small suite. The
 * threshold is a console-level warning, not a gate verdict -- `gate` still exits
 * on the run's own status, and its history still records every report.
 */
export const DRIFT_ALERT_THRESHOLD_PP = 10;

/** One run whose pass rate fell at least the alert threshold below its predecessor. */
export interface GateDriftAlert {
  gateRunId: string;
  previousGateRunId: string;
  previousPassRate: number;
  passRate: number;
  /** Fall in percentage points, rounded to two decimals for a stable message. */
  dropPoints: number;
}

/**
 * Find every consecutive-run fall at or beyond the threshold.
 *
 * The rows already carry `passRateDelta`, so this reads the same trend the
 * dashboard prints rather than recomputing it from reports: a second pass over
 * the history could disagree with the column beside it. A run exactly on the
 * threshold alerts -- the arithmetic is rounded to hundredths of a point first,
 * because one hundred admitted cases out of one hundred falling to ninety
 * computes as 9.999999999999998 and a strict comparison would miss it.
 */
export function detectPassRateDrift(
  runs: readonly GateRunRow[],
  thresholdPoints: number = DRIFT_ALERT_THRESHOLD_PP,
): GateDriftAlert[] {
  const alerts: GateDriftAlert[] = [];
  for (let index = 1; index < runs.length; index += 1) {
    const previous = runs[index - 1]!;
    const current = runs[index]!;
    const dropPoints = Number(((previous.passRate - current.passRate) * 100).toFixed(2));
    if (dropPoints >= thresholdPoints) {
      alerts.push({
        gateRunId: current.gateRunId,
        previousGateRunId: previous.gateRunId,
        previousPassRate: previous.passRate,
        passRate: current.passRate,
        dropPoints,
      });
    }
  }
  return alerts;
}

const REPORT_SCHEMA = z.object({
  caseId: z.string(),
  irVersion: z.string(),
  gateRunId: z.string(),
  runAt: z.string(),
  results: z.array(
    z.object({
      gateId: z.enum(['G1', 'G2', 'G3', 'G4', 'G5']),
      status: z.enum(['passed', 'quarantined', 'failed']),
      violations: z.array(
        z.object({
          code: z.string(),
          message: z.string(),
          fieldPath: z.string().optional(),
        }),
      ),
    }),
  ),
  finalStatus: z.enum(['admitted', 'quarantined', 'rejected']),
  mutationTestPassed: z.boolean().optional(),
});

/**
 * Validate a decoded history file as an array of gate reports.
 *
 * A hand-edited or truncated history is refused with the path of the first
 * offending field rather than rendered as zeroes, because an empty chart and a
 * corrupt file look identical once the HTML is written.
 */
export function parseGateHistory(value: unknown): QualityGateReport[] {
  const parsed = z.array(REPORT_SCHEMA).safeParse(value);
  if (!parsed.success) {
    const issue = parsed.error.issues[0]!;
    const path = issue.path.length === 0 ? '(root)' : issue.path.join('.');
    throw new Error(`invalid gate history at ${path}: ${issue.message}`);
  }
  return parsed.data;
}

/**
 * Append one freshly emitted gate report to a recorded history.
 *
 * The gate command emits one report per bundle; V3's trend needs a second run in
 * the same history, and nothing in production produced one. This is the write
 * side of `parseGateHistory`: it validates the existing file before touching it,
 * refuses a case that the run already records (a pass rate over duplicate rows
 * is twice as confident as the data), and refuses a reused run id carrying a
 * different clock because `summarizeGateReports` would later reject the merged
 * history and the write would have already destroyed the file's usefulness.
 *
 * @throws {Error} when the existing history or the incoming report is malformed,
 *         when the run id already carries another clock, or when the case is
 *         already recorded in that run.
 */
export function appendGateHistory(existing: unknown, report: QualityGateReport): QualityGateReport[] {
  const reports = parseGateHistory(existing);
  const incoming = parseGateHistory([report])[0]!;

  const duplicate = reports.some(
    (entry) => entry.gateRunId === incoming.gateRunId && entry.caseId === incoming.caseId,
  );
  if (duplicate) {
    throw new Error(
      `gate history already holds case '${incoming.caseId}' in run '${incoming.gateRunId}'`,
    );
  }
  const sibling = reports.find((entry) => entry.gateRunId === incoming.gateRunId);
  if (sibling !== undefined && sibling.runAt !== incoming.runAt) {
    throw new Error(
      `gate run '${incoming.gateRunId}' was recorded at '${sibling.runAt}', not '${incoming.runAt}'`,
    );
  }
  return [...reports, incoming];
}

export interface GateDashboardInput {
  title: string;
  reports: readonly QualityGateReport[];
  topN?: number;
}

const STYLE =
  'body{font-family:system-ui,sans-serif;margin:2rem;color:#1a1a1a}'
  + 'table{border-collapse:collapse;margin:0.5rem 0 1.5rem;width:100%}'
  + 'th,td{border:1px solid #ddd;padding:0.4rem 0.6rem;text-align:left;vertical-align:top}'
  + 'th{background:#f4f4f4}'
  + '.ok{color:#0a7d33}.warn{color:#b36b00}.bad{color:#c0392b}'
  + '.empty{color:#999;font-style:italic}'
  + '.scope{color:#555;font-size:0.9rem}'
  + 'h1{border-bottom:2px solid #eee;padding-bottom:0.5rem}';

function statusClass(status: string): string {
  if (status === 'admitted' || status === 'passed') return 'ok';
  if (status === 'quarantined') return 'warn';
  return 'bad';
}

function table(headers: string[], rows: string[]): string {
  const head = headers.map((h) => `<th>${h}</th>`).join('');
  const body = rows.length > 0 ? rows.join('') : `<tr class="empty"><td colspan="${headers.length}">—</td></tr>`;
  return `<table><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function trendCell(run: GateRunRow): string {
  if (run.passRateDelta === null) return '<td class="scope">baseline</td>';
  const points = run.passRateDelta * 100;
  const signed = points > 0 ? `+${points.toFixed(1)}` : points.toFixed(1);
  const cls = run.direction === 'up' ? 'ok' : run.direction === 'down' ? 'bad' : 'scope';
  return `<td class="${cls}">${signed} pp</td>`;
}

function runRow(run: GateRunRow): string {
  const rate = `${(run.passRate * 100).toFixed(1)}%`;
  return `<tr><td>${escapeHtml(run.gateRunId)}</td><td>${escapeHtml(run.runAt)}</td><td>${run.cases}</td>`
    + `<td class="${statusClass('admitted')}">${run.admitted}</td>`
    + `<td class="${statusClass('quarantined')}">${run.quarantined}</td>`
    + `<td class="${statusClass('rejected')}">${run.rejected}</td><td>${rate}</td>`
    + `${trendCell(run)}</tr>`;
}

function reasonRow(reason: GateReasonRow): string {
  const caseIds = reason.caseIds.map((id) => escapeHtml(id)).join(', ');
  const fieldPaths = reason.fieldPaths.length === 0 ? '—' : reason.fieldPaths.map((p) => escapeHtml(p)).join(', ');
  return `<tr><td>${escapeHtml(reason.gateId)}</td><td>${escapeHtml(reason.code)}</td><td>${reason.cases}</td>`
    + `<td>${caseIds}</td><td>${fieldPaths}</td></tr>`;
}

function blockedRow(row: GateBlockedRow): string {
  const details = row.violations.length === 0
    ? '<span class="empty">no violation recorded</span>'
    : `<ul>${row.violations.map((v) => {
        const at = v.fieldPath === undefined ? '' : ` @ ${escapeHtml(v.fieldPath)}`;
        return `<li><b>${escapeHtml(v.gateId)}</b> · ${escapeHtml(v.code)}${at} — ${escapeHtml(v.message)}</li>`;
      }).join('')}</ul>`;
  return `<tr class="${statusClass(row.finalStatus)}"><td>${escapeHtml(row.caseId)}</td>`
    + `<td>${escapeHtml(row.gateRunId)}</td><td>${escapeHtml(row.runAt)}</td>`
    + `<td>${escapeHtml(row.finalStatus)}</td><td>${details}</td></tr>`;
}

/**
 * Render the quality-gate dashboard as a self-contained HTML page.
 *
 * Every user-controlled string -- title, run ids, case ids, violation codes,
 * field paths and messages -- is escaped before interpolation.
 */
export function renderGateDashboard(input: GateDashboardInput): string {
  const summary = summarizeGateReports(input.reports, input.topN ?? DEFAULT_TOP_REASONS);
  const sections: string[] = [];

  sections.push(
    `<p class="scope">${summary.totalReports} report(s) across ${summary.totalRuns} run(s): `
    + `${summary.admitted} admitted, ${summary.quarantined} quarantined, ${summary.rejected} rejected.</p>`,
  );

  sections.push('<section><h2>Pass rate by run</h2>');
  sections.push(table(['Run', 'At', 'Cases', 'Admitted', 'Quarantined', 'Rejected', 'Pass rate', 'Trend'], summary.runs.map(runRow)));
  sections.push('</section>');

  sections.push('<section><h2>Quarantine reasons</h2>');
  if (summary.reasons.length === 0) {
    sections.push('<p class="empty">No quarantine reasons recorded.</p>');
  } else {
    sections.push('<p class="scope">Showing '
      + `${summary.topReasons.length} of ${summary.reasons.length} distinct reason(s), ranked by affected cases.</p>`);
    sections.push(table(
      ['Gate', 'Code', 'Cases', 'Case ids', 'Field paths'],
      summary.topReasons.map(reasonRow),
    ));
    if (summary.truncated) {
      sections.push(`<p class="scope">${summary.reasons.length - summary.topReasons.length} further reason(s) are recorded beyond the top ${summary.topReasons.length}.</p>`);
    }
  }
  sections.push('</section>');

  sections.push('<section><h2>Blocked cases</h2>');
  if (summary.blocked.length === 0) {
    sections.push('<p class="empty">No case was blocked.</p>');
  } else {
    sections.push(table(['Case', 'Run', 'At', 'Status', 'Violations'], summary.blocked.map(blockedRow)));
  }
  sections.push('</section>');

  return [
    '<!DOCTYPE html>',
    '<html lang="en">',
    '<head>',
    '<meta charset="utf-8">',
    `<title>${escapeHtml(input.title)}</title>`,
    `<style>${STYLE}</style>`,
    '</head>',
    '<body>',
    `<h1>${escapeHtml(input.title)}</h1>`,
    sections.join('\n'),
    '</body>',
    '</html>',
  ].join('\n');
}
