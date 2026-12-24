import { sha256 } from '../util/hash.js';
import { ENTITY_KINDS, isVocabularyMember, type EntityKind } from '../ir/types.js';
import { AIOPS2025_CATEGORIES } from '../export/aiops2025.js';
import { CLOUD_OPSBENCH_TAXONOMIES } from '../export/cloudopsbench.js';
import { DIFFICULTIES } from '../export/difficulty.js';
import { ITBENCH_SCENARIO_CLASSES, ITBENCH_SRE_DOMAIN } from '../export/itbench.js';
import { UMODEL_TYPES } from '../export/rca100.js';
import { isRecord, safeJson } from '../util/json.js';
import { parseCsvObjects } from '../util/csv.js';
import { parseOpenRcaScoringPoints, readOpenRcaRoots } from './official.js';
import type { ScoreTargetId } from './targets.js';
import { OPENRCA_GROUNDTRUTH_HEADER } from '../export/openrca.js';
import {
  RCAEVAL_LOGS_COLUMNS,
  RCAEVAL_TRACES_COLUMNS,
  type RcaEvalLogsSuite,
  type RcaEvalSuite,
} from '../export/rcaeval.js';

/** Number of scoring criteria an OpenRCA `scoring_points` block declares. */
function parseOpenRcaScoringCount(text: string): number {
  const points = parseOpenRcaScoringPoints(text);
  return points.components.length + points.reasons.length + points.times.length;
}

// Re-exported so the public surface does not move: `sha256` has always been part
// of the scoring API, it just lives next to the other hashing code now.
export { sha256 };

/**
 * Score and verification module.
 *
 * Turns "the export looks right" into a quantitative, reproducible verdict:
 *   1. Structure checks verify the emitted dataset honours the target field
 *      contract (file layout, column headers, answer-key isolation, modality).
 *   2. Checksum verification proves the emitted bytes are byte-stable against
 *      committed Golden Master anchors (external grounding, never self-approved).
 *   3. `scoreExport` combines both into a 0-100 score, and reports the counts
 *      each half was computed over (`terms`) beside it, because the denominator
 *      differs per target and a percentage without one is not a quantity.
 *
 * All checks are pure functions of the exported file map - no mocks, no IO.
 */

export type { ScoreTargetId } from './targets.js';
export { SCORE_TARGET_IDS } from './targets.js';

export interface ScoreCheck {
  id: string;
  passed: boolean;
  detail: string;
}

export interface StructureReport {
  target: ScoreTargetId;
  passed: boolean;
  checks: ScoreCheck[];
}

export interface ChecksumReport {
  passed: boolean;
  matched: number;
  mismatched: string[];
  missing: string[];
  extra: string[];
}

/**
 * What one term of a score measured, and how much of it passed.
 *
 * A rate is two numbers wearing one coat, and the coat is the half a reader sees.
 * `score: 100` for `openrca-1.0` is fourteen checks; for `cloud-opsbench` it is two,
 * and the two are not the same claim about the export even though both round to the
 * same percentage. Carrying the counts beside the number is what lets every surface
 * print the denominator without recomputing it -- and a recomputation is the defect
 * this shape exists to remove, because a second count is a second thing that can
 * disagree with the first.
 */
export interface ScoreTerm {
  /** Checks (or files) under this term that passed. */
  passed: number;
  /** Checks (or files) under this term, passed or not. */
  total: number;
}

/**
 * The two terms `score` is the average of, each with its own denominator.
 *
 * They are different populations and must never be merged: `structure` counts the
 * target's contract checks, `checksum` counts the export's files. Nine targets carry
 * four different check counts, so the structure denominator is also the answer to
 * "how much evidence does this 100 rest on" -- a question the percentage alone cannot
 * be asked. `checksum` is absent exactly when no anchors were supplied, which is the
 * same condition under which `ScoreReport.checksum` is absent.
 */
export interface ScoreTerms {
  structure: ScoreTerm;
  checksum?: ScoreTerm;
}

export interface ScoreReport {
  target: ScoreTargetId;
  passed: boolean;
  score: number;
  structure: StructureReport;
  /** The denominators under `score`, so the number is never printed without them. */
  terms: ScoreTerms;
  checksum?: ChecksumReport;
}

const OPENRCA_QUERY_HEADER = 'instruction_id,query,occurrence_window';
const OPENRCA_RECORD_HEADER = 'instruction_id,prediction';
const OPENRCA_METRIC_HEADER = 'timestamp,cmdb_id,kpi_name,value';
const OPENRCA_LOG_HEADER = 'timestamp,cmdb_id,severity,message';
const OPENRCA_TRACE_HEADER = 'timestamp,trace_id,span_id,parent_span_id,cmdb_id,span_name,duration_ms,status';

/**
 * The RCAEval log and trace headers are *read from the exporter*, not restated.
 *
 * They used to be two string literals here, and the exporter had its own two --
 * four literals for two facts, both pairs matching each other and neither pair
 * matching the corpus. `checkRcaEvalStructure` therefore certified the export by
 * comparing it to a copy of itself, which is why 270 RE2 cases could pass this
 * check while carrying a `traces.csv` no corpus has (finding 266).
 *
 * Importing the tables makes that shape unrepeatable: one list, measured, used by
 * the emitter and by the check.
 */

function rcaevalTarget(suite: RcaEvalSuite): ScoreTargetId {
  return `rcaeval-${suite.toLowerCase()}` as ScoreTargetId;
}

function check(id: string, passed: boolean, detail: string): ScoreCheck {
  return { id, passed, detail };
}

function pathsEndingWith(files: Record<string, string>, suffix: string): string[] {
  return Object.keys(files).filter((p) => p.endsWith(suffix));
}

function csvHeader(csv: string): string[] {
  // `split` always returns at least `['']`, so index 0 is never undefined.
  return csv.split('\n')[0]!.split(',');
}

function first(files: Record<string, string>, paths: string[]): string | undefined {
  const path = paths[0];
  return path === undefined ? undefined : files[path];
}

/**
 * Verify an OpenRCA 1.0 export against the structural field contract.
 *
 * The answer key is required to stay physically separate: `query.csv` (tasks)
 * must never contain the root-cause component, which lives in `record.csv`.
 */
export function checkOpenRcaStructure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const queryFiles = pathsEndingWith(files, '/query.csv');
  const recordFiles = pathsEndingWith(files, '/record.csv');
  const groundTruthFiles = pathsEndingWith(files, '/groundtruth.csv');
  const metricFiles = Object.keys(files).filter((p) => p.includes('/telemetry/metric/'));
  const logFiles = Object.keys(files).filter((p) => p.includes('/telemetry/log/'));
  const traceFiles = Object.keys(files).filter((p) => p.includes('/telemetry/trace/'));

  checks.push(check('query-csv', queryFiles.length > 0, `found ${queryFiles.length} query.csv`));
  checks.push(check('record-csv', recordFiles.length > 0, `found ${recordFiles.length} record.csv`));

  const queryHeader = first(files, queryFiles);
  checks.push(
    check(
      'query-header',
      queryHeader !== undefined && csvHeader(queryHeader).join(',') === OPENRCA_QUERY_HEADER,
      `expected '${OPENRCA_QUERY_HEADER}'`,
    ),
  );

  const recordHeader = first(files, recordFiles);
  checks.push(
    check(
      'record-header',
      recordHeader !== undefined && csvHeader(recordHeader).join(',') === OPENRCA_RECORD_HEADER,
      `expected '${OPENRCA_RECORD_HEADER}'`,
    ),
  );

  // The answer key lives in record.csv as the `prediction` JSON with the
  // `root cause component` / `root cause reason` / `root cause occurrence
  // datetime` keys. A task description may legitimately say "find the root
  // cause" -- and upstream OpenRCA's own instructions say more than that: "Your
  // task is to identify the root cause reason for the failure during this
  // period." Naming the criterion is what a task does; the leak is the name
  // beside the value that criterion scores.
  //
  // The phrase rule used to read the name alone as leakage, and the real corpus
  // found it: every one of the 51 Telecom instructions carries one of the three
  // names, so the slice round trip failed this check on all of them (finding
  // 755). The rule is now what the comment always said it was -- the key *and*
  // its value -- and the value list is the one the scored-value check below
  // already reads from `record.csv`.
  //
  // A phrase check cannot see a column, which is the other half of this pair.
  // `task-carries-no-scored-value` below compares whole cells and reads the
  // answer key the export carries; `answer-key-isolated` catches the same value
  // embedded in prose beside the key name. Neither substitutes for the other,
  // and the structured leak this exporter once had -- `occurrence_datetime =
  // localTime(injectTime)` in a column with no key name anywhere -- is the
  // scored-value check's job.
  //
  // `parseCsvObjects` fills a short row with empty strings rather than leaving
  // holes, so every cell below is a string. `??` guards here would be branches no
  // input can take -- dead code that a coverage number would report as uncovered
  // and that a reader would read as a real edge case.
  const scoredByCase = new Map<string, string[]>();
  for (const path of recordFiles) {
    for (const row of parseCsvObjects(files[path]!)) {
      const id = row['instruction_id']!.trim();
      const values: string[] = [];
      for (const root of readOpenRcaRoots(row['prediction']!)) {
        for (const value of [root.component, root.reason, root.occurredAt]) {
          if (value.trim() !== '') values.push(value.trim());
        }
      }
      scoredByCase.set(id, values);
    }
  }

  const KEY_PHRASE = /root cause (?:component|reason|occurrence(?:\s+(?:datetime|time))?)/i;
  let phraseLeaks = 0;
  for (const path of queryFiles) {
    for (const row of parseCsvObjects(files[path]!)) {
      const scored = scoredByCase.get(row['instruction_id']!.trim());
      if (scored === undefined) continue;
      for (const cell of Object.values(row)) {
        if (!KEY_PHRASE.test(cell)) continue;
        const lower = cell.toLowerCase();
        if (scored.some((value) => lower.includes(value.toLowerCase()))) phraseLeaks += 1;
      }
    }
  }
  const isolated = phraseLeaks === 0;
  checks.push(
    check('answer-key-isolated', isolated, isolated ? 'query.csv carries no answer key' : 'query.csv leaks the answer key'),
  );

  // The check below is not a spelling rule. It reads the answer key this export
  // already carries, collects every value the scorer awards credit for, and
  // requires that no cell of the task file *be* one of them. Three consequences
  // are deliberate:
  //
  //  - Only whole cells are compared. Whole-word matching in the `query` prose
  //    would flag "the order service became slow" when the component is `order`,
  //    which is how every incident report a human writes is phrased; the leak this
  //    exists for is a field that holds the answer, not a sentence that mentions
  //    it.
  //  - The comparison is against the *exported* key, not against a template. If a
  //    future exporter writes the onset into a column under a new name, this check
  //    follows it without being told.
  //  - A row with no matching key row is skipped rather than failed. `row-alignment`
  //    already owns "these files describe the same cases", and a second, differently
  //    worded verdict on the same fact is how two checks start disagreeing.

  const leakedCells: string[] = [];
  for (const path of queryFiles) {
    const header = csvHeader(files[path]!).map((cell) => cell.trim());
    for (const row of parseCsvObjects(files[path]!)) {
      const scored = scoredByCase.get(row['instruction_id']!.trim());
      if (scored === undefined) continue;
      for (const column of header) {
        if (column === 'instruction_id') continue;
        const cell = row[column]!.trim();
        if (cell !== '' && scored.includes(cell)) leakedCells.push(`${column}`);
      }
    }
  }
  checks.push(
    check(
      'task-carries-no-scored-value',
      leakedCells.length === 0,
      leakedCells.length === 0
        ? 'no task cell equals a value the answer key scores'
        : `${leakedCells.length} task cell(s) repeat the answer, in column(s) ${[...new Set(leakedCells)].join(', ')}`,
    ),
  );

  const hasTelemetry = metricFiles.length > 0 || logFiles.length > 0 || traceFiles.length > 0;
  checks.push(check('telemetry-present', hasTelemetry, `metric=${metricFiles.length} log=${logFiles.length} trace=${traceFiles.length}`));

  const metricHeader = first(files, metricFiles);
  checks.push(
    check(
      'metric-header',
      metricHeader !== undefined && csvHeader(metricHeader).join(',') === OPENRCA_METRIC_HEADER,
      `expected '${OPENRCA_METRIC_HEADER}'`,
    ),
  );

  // An empty log directory is legitimate (Telecom ships no logs).
  const logHeader = first(files, logFiles);
  checks.push(
    check(
      'log-header',
      logHeader === undefined || csvHeader(logHeader).join(',') === OPENRCA_LOG_HEADER,
      `expected '${OPENRCA_LOG_HEADER}'`,
    ),
  );

  const traceHeader = first(files, traceFiles);
  checks.push(
    check(
      'trace-header',
      traceHeader === undefined || csvHeader(traceHeader).join(',') === OPENRCA_TRACE_HEADER,
      `expected '${OPENRCA_TRACE_HEADER}'`,
    ),
  );

  // The official evaluator (`python -m main.evaluate -p ... -q ...`) reads the
  // ground truth from the `-q` file, so an export without `groundtruth.csv`
  // cannot be scored by it at all.
  checks.push(
    check('groundtruth-csv', groundTruthFiles.length > 0, `found ${groundTruthFiles.length} groundtruth.csv`),
  );

  const gtHeader = first(files, groundTruthFiles);
  checks.push(
    check(
      'groundtruth-header',
      gtHeader !== undefined && csvHeader(gtHeader).join(',') === OPENRCA_GROUNDTRUTH_HEADER,
      `expected '${OPENRCA_GROUNDTRUTH_HEADER}'`,
    ),
  );

  // Every row must declare at least one scoring point, otherwise the official
  // evaluator divides by zero criterion and silently scores the case 0.
  const emptyScoring = groundTruthFiles.flatMap((path) =>
    parseCsvObjects(files[path]!).filter((row) => parseOpenRcaScoringCount(row['scoring_points'] ?? '') === 0),
  );
  checks.push(
    check(
      'scoring-points-present',
      groundTruthFiles.length > 0 && emptyScoring.length === 0,
      `${emptyScoring.length} row(s) declare no scoring point`,
    ),
  );

  // The official evaluator raises when the two files disagree in length, so a
  // misaligned export fails at evaluation time rather than at export time.
  const gtRowCount = groundTruthFiles.reduce(
    (sum, path) => sum + Math.max(0, parseCsvObjects(files[path]!).length),
    0,
  );
  const recordRowCount = recordFiles.reduce(
    (sum, path) => sum + Math.max(0, parseCsvObjects(files[path]!).length),
    0,
  );
  checks.push(
    check(
      'row-alignment',
      gtRowCount === recordRowCount,
      `groundtruth rows=${gtRowCount} record rows=${recordRowCount}`,
    ),
  );

  return { target: 'openrca-1.0', passed: checks.every((c) => c.passed), checks };
}

/**
 * Which of the two per-case tables a case carries.
 *
 * A *case*, not a benchmark: RE2 is one suite over three systems, and SockShop
 * ships `logs.csv` and no `traces.csv` in all 90 of its cases. The suite-level rule
 * below says both, which is right for 180 of RE2's 270 cases and wrong for the
 * other 90 -- so the expectation is a parameter with the suite's rule as its
 * default, and the caller that has read the corpus can state the case's own answer.
 *
 * It is an equality, not a relaxation: a caller that says `traces: false` about a
 * case whose export *does* carry spans fails the check. The parameter can therefore
 * only move the expectation onto what the case actually is, never hide a table the
 * export wrote (finding 500).
 */
export interface ExpectedModalities {
  readonly logs: boolean;
  readonly traces: boolean;
}

/**
 * Verify an RCAEval export against the structural field contract for a suite.
 *
 * RE1 is metrics-only; RE2 and RE3 additionally require logs and traces, so the
 * modality set is itself a contract violation when it does not match the suite.
 * `expected` replaces that suite-level rule when the caller knows what *this case*
 * ships -- see `ExpectedModalities`.
 */
export function checkRcaEvalStructure(
  files: Record<string, string>,
  suite: RcaEvalSuite,
  expected?: ExpectedModalities,
): StructureReport {
  const checks: ScoreCheck[] = [];
  const dataFiles = pathsEndingWith(files, '/data.csv');
  const injectFiles = pathsEndingWith(files, '/inject_time.txt');
  const logFiles = pathsEndingWith(files, '/logs.csv');
  const traceFiles = pathsEndingWith(files, '/traces.csv');

  /**
   * The metric table, and the two properties its *reader* depends on.
   *
   * `main.py` finds a case by globbing for `data.csv`, compares `data["time"]`
   * against `inject_time.txt`, and takes the candidate services from the column
   * names. So the file's presence, its `time` first column, and that column's
   * unit are the contract -- a `{metricName: [values]}` mapping satisfies none of
   * them, and satisfied this check for as long as the check asked for one
   * (finding 267).
   */
  checks.push(check('data-csv', dataFiles.length > 0, `found ${dataFiles.length} data.csv`));
  const table = first(files, dataFiles);
  const tableHeader = table === undefined ? [] : csvHeader(table);
  checks.push(
    check(
      'data-csv-header',
      tableHeader[0] === 'time',
      `expected the first column to be 'time', found '${tableHeader[0] ?? '(no file)'}'`,
    ),
  );
  /**
   * The table's clock is the injection time's clock.
   *
   * `main.py` compares the two directly (`data["time"] < inject_time`), so a table
   * whose instants are on a different scale does not fail loudly downstream -- it
   * puts every sample on one side of the boundary and the window becomes empty.
   * Asserting "ten digits" would have been a guess about the era; asserting that
   * the two are within a year of each other is the property the comparison needs,
   * and it is what a corpus whose `time` column counts from zero fails.
   */
  const firstInstant = table === undefined ? '' : (table.split('\n')[1]?.split(',')[0] ?? '');
  const injectSeconds = Number(first(files, injectFiles)?.trim() ?? '');
  const sameClock =
    /^\d+$/.test(firstInstant) &&
    Number.isFinite(injectSeconds) &&
    Math.abs(Number(firstInstant) - injectSeconds) <= 366 * 24 * 3600;
  checks.push(
    check(
      'data-csv-time',
      sameClock,
      `the table's first instant is '${firstInstant}' and the injection time is '${injectSeconds}', ` +
        'which have to be on the same clock',
    ),
  );

  checks.push(check('inject-time-exists', injectFiles.length > 0, `found ${injectFiles.length} inject_time.txt`));

  const injectTime = first(files, injectFiles)?.trim();
  checks.push(
    check(
      'inject-time-format',
      injectTime !== undefined && /^\d{10}$/.test(injectTime),
      `inject_time '${injectTime ?? '(missing)'}' is an integer Unix timestamp`,
    ),
  );

  const suiteExpects = suite === 'RE2' || suite === 'RE3';
  const expectsLogs = expected?.logs ?? suiteExpects;
  const expectsTraces = expected?.traces ?? suiteExpects;
  const hasLogs = logFiles.length > 0;
  const hasTraces = traceFiles.length > 0;
  const modalityOk = hasLogs === expectsLogs && hasTraces === expectsTraces;
  checks.push(
    check(
      'modality-set',
      modalityOk,
      `${suite} expects logs=${expectsLogs} traces=${expectsTraces}, found logs=${hasLogs} traces=${hasTraces}`,
    ),
  );

  // The log header is per suite because the corpora disagree about it: RE3-OB
  // ships six columns, and RE2 ships nine on some cases and seven on most (24 of the
  // 88 the round trip measured), sharing only the first four. The header this check
  // reads is the *export's*, which is the format's and is nine for every RE2 case --
  // the corpus's variable header is the round trip's question, not this one's.
  const expectedLogs = expectsLogs ? RCAEVAL_LOGS_COLUMNS[suite as RcaEvalLogsSuite].join(',') : '';
  const logHeader = first(files, logFiles);
  checks.push(
    check(
      'logs-header',
      expectsLogs
        ? logHeader !== undefined && csvHeader(logHeader).join(',') === expectedLogs
        : logHeader === undefined,
      `expected '${expectedLogs}'`,
    ),
  );

  const expectedTraces = expectsTraces ? RCAEVAL_TRACES_COLUMNS.join(',') : '';
  const traceHeader = first(files, traceFiles);
  checks.push(
    check(
      'traces-header',
      expectsTraces
        ? traceHeader !== undefined && csvHeader(traceHeader).join(',') === expectedTraces
        : traceHeader === undefined,
      `expected '${expectedTraces}'`,
    ),
  );

  return { target: rcaevalTarget(suite), passed: checks.every((c) => c.passed), checks };
}

const RCA100_MODALITY_FILES = ['metrics.json', 'logs.json', 'traces.json', 'events.json', 'alerts.json'] as const;
const RCA100_CASE_FILES = [...RCA100_MODALITY_FILES, 'task.json'] as const;

/** Extract a case id from a `cases/{id}/topology.json` path. */
function rca100CaseId(topoPath: string): string {
  return topoPath.slice('cases/'.length, topoPath.length - '/topology.json'.length);
}


/**
 * Verify an RCA100 export against its field contract.
 *
 * RCA100's hard, verifiable invariant is full reference integrity: every
 * `entity_id` in the modality tables and every root-cause entity name must
 * resolve into the task's `topology.json`. This check re-verifies that invariant
 * (not merely the file layout) so a dangling reference cannot slip through.
 *
 * It also re-verifies the UModel vocabulary, which is the second half of the
 * pattern `checkAioPs2025Structure` established for `instance_type`. RCA100 reads
 * one projection table at four sites -- `entities[].type`, `metrics.entity_set`,
 * `edges[].src_type` and `edges[].dst_type` -- so one derived vocabulary covers
 * all four. Before this, the check read `entities[].id` and `.name` and nothing
 * else: every edge field was never touched, and `entity_set` had its write site as
 * its only occurrence in the package.
 */
export function checkRca100Structure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const topoPaths = pathsEndingWith(files, '/topology.json');
  checks.push(check('case-present', topoPaths.length > 0, `found ${topoPaths.length} case topology.json`));

  const caseIds = topoPaths.map(rca100CaseId);

  const missingFiles: string[] = [];
  for (const id of caseIds) {
    for (const name of RCA100_CASE_FILES) {
      if (files[`cases/${id}/${name}`] === undefined) missingFiles.push(`cases/${id}/${name}`);
    }
    if (files[`answer_key/${id}.gt.json`] === undefined) missingFiles.push(`answer_key/${id}.gt.json`);
  }
  checks.push(
    check(
      'case-files-complete',
      missingFiles.length === 0,
      missingFiles.length === 0 ? `all ${caseIds.length} case(s) complete` : `missing ${missingFiles.length} file(s)`,
    ),
  );

  let topologyOk = true;
  let refsResolve = true;
  let rootsResolve = true;
  let gtOk = true;
  // The UModel vocabulary, one flag per site the table is read at. Three flags
  // rather than one because the four fields fail independently: a reader told only
  // "the vocabulary is wrong" cannot tell whether the topology, the edges or the
  // modality rows carried the bad word.
  let entityTypesOk = true;
  let edgeTypesOk = true;
  let entitySetsOk = true;

  for (const path of topoPaths) {
    const id = rca100CaseId(path);
    const topo = safeJson(files[path]!);
    if (!isRecord(topo)) {
      topologyOk = false;
      continue;
    }

    const entities = topo.entities;
    const edges = topo.edges;
    const stats = topo.stats;
    const entitiesOk = Array.isArray(entities) && entities.length > 0;
    const edgesOk = Array.isArray(edges);
    const statsOk = isRecord(stats) && typeof stats.entities_total === 'number' && typeof stats.edges_total === 'number';
    if (!entitiesOk || !edgesOk || !statsOk) topologyOk = false;
    else if (Array.isArray(entities) && Array.isArray(edges)) {
      const statsRec = stats as Record<string, unknown>;
      if (statsRec.entities_total !== entities.length || statsRec.edges_total !== edges.length) topologyOk = false;
    }

    const ids = new Set<string>();
    const names = new Set<string>();
    if (Array.isArray(entities)) {
      for (const e of entities) {
        if (isRecord(e)) {
          if (typeof e.id === 'string') ids.add(e.id);
          if (typeof e.name === 'string') names.add(e.name);
          // The emitted UModel type. A non-string is a failure rather than a skip,
          // because "the field is absent" and "the field is fine" are different
          // claims and only the second one is safe to treat as passing.
          if (typeof e.type !== 'string' || !isVocabularyMember(RCA100_UMODEL_TYPES, e.type)) {
            entityTypesOk = false;
          }
        }
      }
    }

    // The edge type pair, which the check previously never touched: `edges` was
    // only ever tested for being an array and for its length. Both endpoints are
    // read, and both are read on every edge, so a bad `dst_type` on the second of
    // three edges is as visible as one on the first.
    if (Array.isArray(edges)) {
      for (const edge of edges) {
        if (!isRecord(edge)) continue;
        if (typeof edge.src_type !== 'string' || !isVocabularyMember(RCA100_UMODEL_TYPES, edge.src_type)) {
          edgeTypesOk = false;
        }
        if (typeof edge.dst_type !== 'string' || !isVocabularyMember(RCA100_UMODEL_TYPES, edge.dst_type)) {
          edgeTypesOk = false;
        }
      }
    }

    for (const name of RCA100_MODALITY_FILES) {
      const raw = files[`cases/${id}/${name}`];
      if (raw === undefined) continue;
      const rows = safeJson(raw);
      if (!Array.isArray(rows)) {
        // A modality table that does not parse cannot have verifiable refs.
        refsResolve = false;
        continue;
      }
      for (const row of rows) {
        if (isRecord(row) && typeof row.entity_id === 'string' && !ids.has(row.entity_id)) {
          refsResolve = false;
        }
        // `entity_set` is a *metrics-only* field. It is `required: true` in the
        // published contract for `metrics.json`, and it is not declared at all for
        // `logs.json`/`traces.json`/`events.json`/`alerts.json` -- the emitter
        // declines to write it there, and the contract agrees. So the check is
        // scoped to the one table that declares it, rather than applied to every
        // modality.
        //
        // That scoping is the whole reason this clause is worth writing down. The
        // first version of it required the field on every row of every table, and
        // the only export the suite had ever built was rejected -- on four files
        // whose contract never asked for the field. A check that invents a
        // requirement is not a stricter check; it is a wrong one, and the four
        // failures is how it announced itself.
        //
        // Within `metrics.json` a row that carries an `entity_id` and no valid
        // `entity_set` is a defect rather than a skip, which is why this branch does
        // not test for presence first: an absent value fails the same way a wrong one
        // does. The condition is anchored on `entity_id` because a row without one is
        // not part of the entity-aligned table at all.
        if (name === 'metrics.json' && isRecord(row) && typeof row.entity_id === 'string') {
          if (typeof row.entity_set !== 'string' || !isVocabularyMember(RCA100_UMODEL_TYPES, row.entity_set)) {
            entitySetsOk = false;
          }
        }
      }
    }

    const gtRaw = files[`answer_key/${id}.gt.json`];
    if (gtRaw === undefined) {
      gtOk = false;
    } else {
      const gt = safeJson(gtRaw);
      if (!isRecord(gt)) {
        gtOk = false;
      } else {
        if (!Array.isArray(gt.root_cause_entities) || !Array.isArray(gt.root_cause_types) || typeof gt.raw_ground_truth !== 'string') {
          gtOk = false;
        }
        if (Array.isArray(gt.root_cause_entities)) {
          for (const rc of gt.root_cause_entities) {
            if (typeof rc === 'string' && !names.has(rc)) rootsResolve = false;
          }
        }
      }
    }
  }

  checks.push(check('topology-shape', topologyOk, 'entities (non-empty) and edges arrays with consistent stats'));
  checks.push(check('entity-refs-resolve', refsResolve, 'every entity_id resolves into the topology'));
  checks.push(check('root-cause-resolves', rootsResolve, 'every root-cause entity name resolves into the topology'));
  checks.push(check('gt-structure', gtOk, 'four-layer answer key (root_cause_entities/types + raw_ground_truth)'));
  // The UModel vocabulary, one check per field group. The descriptions carry the
  // vocabulary size so a failure reads as a figure: a reader seeing "one of 7 UModel
  // words" knows the domain without opening the exporter, and knows that a check
  // reporting a different number is looking at a different vocabulary.
  const umodelWords = RCA100_UMODEL_TYPES.length;
  checks.push(check('entity-types-in-vocabulary', entityTypesOk, `every entities[].type is one of ${umodelWords} UModel words`));
  checks.push(check('edge-types-in-vocabulary', edgeTypesOk, `every edges[].src_type and dst_type is one of ${umodelWords} UModel words`));
  checks.push(check('entity-set-in-vocabulary', entitySetsOk, `every modality row with an entity_id carries one of ${umodelWords} UModel words in entity_set`));

  return { target: 'rca100', passed: checks.every((c) => c.passed), checks };
}

/**
 * The `instance_type` layers AIOps2025 scores, as a narrowing of the IR's
 * entity kinds rather than a second literal list.
 *
 * AIOps2025 scores three of the nine kinds the IR can express, and the three it
 * scores are a subset by intent. Filtering `ENTITY_KINDS` is what makes that
 * visible: widen the IR and this list is unchanged, which is correct, but drop
 * `pod` from `ENTITY_KINDS` and this line stops compiling -- the comparison
 * `kind === 'pod'` no longer has an overlap -- instead of leaving a list that
 * quietly claims a kind the IR no longer has.
 */
export const AIOPS2025_INSTANCE_TYPES = ENTITY_KINDS.filter(
  (kind): kind is Extract<EntityKind, 'service' | 'pod' | 'node'> =>
    kind === 'service' || kind === 'pod' || kind === 'node',
);

/**
 * The UModel words an RCA100 export may carry.
 *
 * One vocabulary for four fields, because all four are reads of one projection
 * table: `entities[].type`, `metrics.entity_set`, `edges[].src_type` and
 * `edges[].dst_type`. It is the exporter's own image rather than a second literal
 * list, for the reason `AIOPS2025_INSTANCE_TYPES` states above: a copy here would
 * silently disagree the first time a row changed, and the disagreement would be
 * between two statements that both look authoritative.
 *
 * The exporter's record is private, so this is the *image* that reaches a reader --
 * seven words from nine kinds. It cannot express which kind maps to which word;
 * that claim is the exporter's, and the test suite asserts it row by row.
 */
export const RCA100_UMODEL_TYPES = UMODEL_TYPES;

/**
 * Verify an AIOps2025 export against its field contract.
 *
 * AIOps2025's hard, verifiable invariant is uuid alignment: every case must
 * appear in both `input.json` (agent-facing tasks) and `groundtruth.jsonl`
 * (per-modality key-evidence labels) with a complete metadata shape, so a case
 * can never be silently dropped from one side. The check also re-verifies the
 * `key_observations` grouping (log/metric/trace) and the `instance_type`
 * vocabulary rather than only the file layout.
 */
export function checkAioPs2025Structure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const inputRaw = files['input.json'];
  const gtRaw = files['groundtruth.jsonl'];

  checks.push(check('input-present', inputRaw !== undefined, 'input.json present'));
  checks.push(check('groundtruth-present', gtRaw !== undefined, 'groundtruth.jsonl present'));

  const input = inputRaw === undefined ? undefined : safeJson(inputRaw);
  const inputEntries = Array.isArray(input) ? input : undefined;
  const entriesPresent = inputEntries !== undefined && inputEntries.length > 0;
  checks.push(check('entries-present', entriesPresent, 'at least one case'));

  const inputUuids = new Set<string>();
  let inputShapeOk = true;
  if (inputEntries === undefined) {
    inputShapeOk = false;
  } else {
    for (const entry of inputEntries) {
      if (
        !isRecord(entry) ||
        typeof entry.uuid !== 'string' ||
        typeof entry.description !== 'string' ||
        typeof entry.start_time !== 'string' ||
        typeof entry.end_time !== 'string'
      ) {
        inputShapeOk = false;
        continue;
      }
      inputUuids.add(entry.uuid);
    }
  }
  checks.push(check('input-shape', inputShapeOk, 'uuid/description/start_time/end_time strings'));

  const gtUuids = new Set<string>();
  let gtShapeOk = true;
  let observationsOk = true;
  if (gtRaw === undefined) {
    gtShapeOk = false;
    observationsOk = false;
  } else {
    for (const line of gtRaw.split('\n')) {
      const trimmed = line.trim();
      if (trimmed === '') continue;
      const obj = safeJson(trimmed);
      if (!isRecord(obj)) {
        gtShapeOk = false;
        continue;
      }
      if (
        typeof obj.uuid !== 'string' ||
        typeof obj.fault_category !== 'string' ||
        typeof obj.fault_type !== 'string' ||
        typeof obj.instance_type !== 'string' ||
        typeof obj.service !== 'string' ||
        typeof obj.instance !== 'string' ||
        typeof obj.start_time !== 'string' ||
        typeof obj.end_time !== 'string' ||
        typeof obj.fault_description !== 'string'
      ) {
        gtShapeOk = false;
        continue;
      }
      if (!isVocabularyMember(AIOPS2025_INSTANCE_TYPES, obj.instance_type)) {
        gtShapeOk = false;
      }
      // `fault_category` is checked against a vocabulary rather than against
      // `typeof` alone, the same treatment `instance_type` receives immediately
      // above. Its vocabulary is the exporter's own: the projection table's image
      // unioned with the IR categories the table falls back to, so a word the
      // emitter can produce is never rejected and a word outside the contract
      // never passes.
      if (!isVocabularyMember(AIOPS2025_CATEGORIES, obj.fault_category)) {
        gtShapeOk = false;
      }
      if (!Array.isArray(obj.key_metrics)) {
        gtShapeOk = false;
      }
      const observations = obj.key_observations;
      if (
        !isRecord(observations) ||
        !Array.isArray(observations.log) ||
        !Array.isArray(observations.metric) ||
        !Array.isArray(observations.trace)
      ) {
        observationsOk = false;
      }
      gtUuids.add(obj.uuid);
    }
  }
  checks.push(check('groundtruth-shape', gtShapeOk, 'required string fields + instance_type + fault_category + key_metrics'));
  checks.push(check('key-observations-shape', observationsOk, 'key_observations.log/metric/trace arrays'));

  const aligned = inputUuids.size === gtUuids.size && [...inputUuids].every((u) => gtUuids.has(u));
  checks.push(check('uuid-alignment', aligned, 'input and groundtruth uuid sets match'));

  return { target: 'aiops2025', passed: checks.every((c) => c.passed), checks };
}

/**
 * The only `scenario_domain` an ITBench scenario may carry.
 *
 * A one-member vocabulary rather than an equality test, so the field is checked
 * the same way its siblings are and the check reads the exporter's own constant
 * instead of restating `'SRE'` here. If a second persona were ever targeted,
 * widening the exporter's constant would widen this with it -- and the docs
 * anchor in `vocabulary-single-source.test.ts` would fail until the
 * documentation followed.
 */
export const ITBENCH_SCENARIO_DOMAINS: readonly string[] = [ITBENCH_SRE_DOMAIN];

/**
 * Verify a Cloud-OpsBench export against its `metadata.json` contract.
 *
 * The verifiable invariant is the outcome ground truth shape: every case must
 * carry a namespace, a natural-language query, an easy/medium/hard difficulty and
 * the ⟨fault_taxonomy, fault_object, root_cause⟩ result triple, all as strings.
 * `difficulty` and `fault_taxonomy` are additionally checked against their
 * published vocabularies rather than against `typeof` alone, so a word the
 * exporter cannot produce is refused here rather than at scoring time. The State
 * Snapshot body (`tool_cache`, `k8s_states`, `code`) is intentionally out of
 * scope and is not asserted here.
 *
 * `difficulty_floor` is this repository's extension to the contract (finding 553), so it is validated
 * **where it is present** and never demanded. A `metadata.json` the upstream benchmark produced
 * carries no such key, and a check that refused one would score the reference corpus as malformed;
 * a present key that is not one of the three words is refused here for the same reason
 * `difficulty` is.
 */
export function checkCloudOpsBenchStructure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const metadataPaths = pathsEndingWith(files, '/metadata.json');
  checks.push(check('case-present', metadataPaths.length > 0, `found ${metadataPaths.length} metadata.json`));

  let metadataOk = true;
  for (const path of metadataPaths) {
    const meta = safeJson(files[path]!);
    if (!isRecord(meta)) {
      metadataOk = false;
      continue;
    }
    const result = meta.result;
    if (
      typeof meta.namespace !== 'string' ||
      typeof meta.query !== 'string' ||
      typeof meta.difficulty !== 'string' ||
      !isRecord(result) ||
      typeof result.fault_taxonomy !== 'string' ||
      typeof result.fault_object !== 'string' ||
      typeof result.root_cause !== 'string'
    ) {
      metadataOk = false;
      continue;
    }
    // `difficulty` and `fault_taxonomy` are checked against their vocabularies
    // rather than against `typeof` alone, the same treatment AIOps2025's
    // `instance_type` and `fault_category` receive. Both vocabularies are the
    // exporter's own -- derived from its projection tables -- so a word the
    // emitter can produce is never rejected, and a word the contract does not
    // admit never passes. Without this an export carrying `difficulty: "trivial"`
    // verified clean and failed only at scoring time.
    if (!isVocabularyMember(DIFFICULTIES, meta.difficulty)) {
      metadataOk = false;
    }
    if (
      meta.difficulty_floor !== undefined &&
      (typeof meta.difficulty_floor !== 'string' || !isVocabularyMember(DIFFICULTIES, meta.difficulty_floor))
    ) {
      metadataOk = false;
    }
    if (!isVocabularyMember(CLOUD_OPSBENCH_TAXONOMIES, result.fault_taxonomy)) {
      metadataOk = false;
    }
  }
  checks.push(
    check(
      'metadata-shape',
      metadataOk,
      'namespace/query/difficulty + result triple strings, difficulty and fault_taxonomy in their vocabularies, and difficulty_floor in the same vocabulary where present',
    ),
  );

  return { target: 'cloud-opsbench', passed: checks.every((c) => c.passed), checks };
}

/**
 * Verify an ITBench export against its SRE scenario specification contract.
 *
 * Every scenario must carry the five metadata strings plus a diagnosis ground
 * truth whose three facets (chain entities, fault-propagation chain, fault
 * conditions) are arrays. This re-verifies the shape, not merely the file
 * layout, so a malformed scenario cannot slip through.
 */
export function checkItBenchStructure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const paths = pathsEndingWith(files, '/scenario.json');
  checks.push(check('case-present', paths.length > 0, `found ${paths.length} scenario.json`));

  let shapeOk = true;
  for (const path of paths) {
    const obj = safeJson(files[path]!);
    if (!isRecord(obj)) {
      shapeOk = false;
      continue;
    }
    if (
      typeof obj.scenario_name !== 'string' ||
      typeof obj.scenario_description !== 'string' ||
      typeof obj.scenario_domain !== 'string' ||
      typeof obj.scenario_class !== 'string' ||
      typeof obj.scenario_complexity !== 'string' ||
      !isRecord(obj.scenario_groundtruth)
    ) {
      shapeOk = false;
      continue;
    }
    // The three enumerated metadata fields are checked against their
    // vocabularies rather than against `typeof` alone, the same treatment
    // AIOps2025's `instance_type` and `fault_category` receive. `scenario_domain`
    // is a one-word contract (`SRE`) -- CISO and FinOps are real ITBench personas
    // this converter does not target, so refusing them is the point. The other
    // two are projection-table images derived in the exporter, so neither a word
    // the emitter cannot produce nor a table edit that orphans a word passes
    // unnoticed.
    if (!isVocabularyMember(ITBENCH_SCENARIO_DOMAINS, obj.scenario_domain)) {
      shapeOk = false;
    }
    if (!isVocabularyMember(ITBENCH_SCENARIO_CLASSES, obj.scenario_class)) {
      shapeOk = false;
    }
    if (!isVocabularyMember(DIFFICULTIES, obj.scenario_complexity)) {
      shapeOk = false;
    }
    // Present-or-absent is a statement about provenance, not about validity: see `checkCloudOpsBenchStructure`.
    if (
      obj.scenario_complexity_floor !== undefined &&
      (typeof obj.scenario_complexity_floor !== 'string' ||
        !isVocabularyMember(DIFFICULTIES, obj.scenario_complexity_floor))
    ) {
      shapeOk = false;
    }
    const diagnosis = (obj.scenario_groundtruth as Record<string, unknown>).diagnosis;
    if (
      !isRecord(diagnosis) ||
      !Array.isArray(diagnosis.entities) ||
      !Array.isArray(diagnosis.fault_propagation_chain) ||
      !Array.isArray(diagnosis.fault_conditions)
    ) {
      shapeOk = false;
    }
  }
  checks.push(
    check(
      'scenario-shape',
      shapeOk,
      'scenario metadata + diagnosis ground truth shape, with domain/class/complexity in their vocabularies and scenario_complexity_floor in the same vocabulary where present',
    ),
  );

  return { target: 'itbench', passed: checks.every((c) => c.passed), checks };
}

/**
 * Verify an OpenRCA 2.0 export against its PAVE causal-path contract.
 *
 * Every case must carry a `root_cause` and an ordered `causal_path` array, and
 * each step must carry a three-gate verification verdict (structural /
 * statistical / temporal) plus an evidence array. This re-verifies the shape, not
 * merely the file layout, so a malformed step cannot slip through.
 */
export function checkOpenRca2Structure(files: Record<string, string>): StructureReport {
  const checks: ScoreCheck[] = [];
  const paths = pathsEndingWith(files, '/causal_path.json');
  checks.push(check('case-present', paths.length > 0, `found ${paths.length} causal_path.json`));

  let shapeOk = true;
  for (const path of paths) {
    const obj = safeJson(files[path]!);
    if (!isRecord(obj)) {
      shapeOk = false;
      continue;
    }

    const rootCause = obj.root_cause;
    if (
      !isRecord(rootCause) ||
      typeof rootCause.entity_id !== 'string' ||
      typeof rootCause.component !== 'string' ||
      typeof rootCause.fault_type !== 'string'
    ) {
      shapeOk = false;
    }

    const chain = obj.causal_path;
    if (!Array.isArray(chain)) {
      shapeOk = false;
      continue;
    }
    for (const step of chain) {
      if (!isRecord(step)) {
        shapeOk = false;
        continue;
      }
      const verification = step.verification;
      if (
        typeof step.step !== 'number' ||
        !isRecord(step.from_entity) ||
        !isRecord(step.to_entity) ||
        typeof step.mechanism !== 'string' ||
        !isRecord(verification) ||
        typeof verification.structural !== 'boolean' ||
        typeof verification.statistical !== 'boolean' ||
        typeof verification.temporal !== 'boolean' ||
        !Array.isArray(step.evidence)
      ) {
        shapeOk = false;
      }
    }
  }
  checks.push(check('causal-path-shape', shapeOk, 'root_cause + ordered causal path with three-gate verification'));

  return { target: 'openrca-2.0', passed: checks.every((c) => c.passed), checks };
}

/**
 * Verify exported files against committed SHA-256 anchors.
 *
 * `passed` requires the file sets to agree exactly: nothing mismatched, nothing
 * missing, nothing extra. Extra files are still reported so a contract drift is
 * visible even when the anchors themselves are unchanged.
 */
export function verifyChecksums(files: Record<string, string>, anchors: Record<string, string>): ChecksumReport {
  const mismatched: string[] = [];
  const missing: string[] = [];
  let matched = 0;

  for (const [path, expected] of Object.entries(anchors)) {
    const actual = files[path];
    if (actual === undefined) {
      missing.push(path);
    } else if (sha256(actual) === expected) {
      matched += 1;
    } else {
      mismatched.push(path);
    }
  }

  const anchorPaths = new Set(Object.keys(anchors));
  const extra = Object.keys(files).filter((p) => !anchorPaths.has(p));

  return {
    passed: mismatched.length === 0 && missing.length === 0 && extra.length === 0,
    matched,
    mismatched,
    missing,
    extra,
  };
}

/** The counts a structure report's own checks add up to. */
function structureTerm(structure: StructureReport): ScoreTerm {
  return {
    passed: structure.checks.filter((c) => c.passed).length,
    total: structure.checks.length,
  };
}

/** The counts the checksum report's four buckets add up to. */
function checksumTerm(report: ChecksumReport): ScoreTerm {
  // The denominator is the export, not the anchor set. Counting only the
  // anchors the caller supplied let a file the anchors never mention be neither
  // verified nor held against the rate: one anchor out of twenty-two produced
  // `score: 100` next to `passed: false`, and the number is the half people
  // read. A comparison set is a claim about the whole export, so a file it does
  // not cover is an unverified file, which is exactly what `extra` names.
  return {
    passed: report.matched,
    total: report.matched + report.mismatched.length + report.missing.length + report.extra.length,
  };
}

/**
 * Whether a verdict is worth crediting at all.
 *
 * A score has to fail when the thing it scores is not there. `scoreExport`
 * averages the structure term and the checksum term, so a report whose checks
 * are vacuously true still buys half the number: an empty export passed
 * `answer-key-isolated` ("query.csv carries no answer key" -- there is no
 * query.csv), `log-header` and `trace-header` (both explicitly accept an absent
 * telemetry directory) and `row-alignment` (0 rows equals 0 rows), which is 4 of
 * 13 checks, a structure rate of 0.31, and a reported `score` of 15 for an export
 * that does not exist.
 *
 * The rule is the same one every other denominator in this file already follows:
 * a term with nothing under it has no credit to give. `structure.passed` is
 * `checks.every(c => c.passed)`, so a structure term is all-or-nothing and the
 * rate it would produce is either zero or one -- which is why this reads the
 * counts rather than dividing them, and why `score` without anchors takes exactly
 * two values. The percentage was never a scale there; it was a verdict written as
 * one, and `describeScore` is where that stops being invisible.
 */
function creditFor(term: ScoreTerm): number {
  return term.total > 0 && term.passed === term.total ? 1 : 0;
}

function rateOf(term: ScoreTerm): number {
  return term.total === 0 ? 0 : term.passed / term.total;
}

/**
 * The structural check a score target is judged by.
 *
 * Three RCAEval targets share one checker parameterised by a suite. Which suite
 * a target means is *not* re-derived here - it is read from
 * `scoreTargetInvocation`, the same ledger `dispatch.ts` uses to pick the
 * exporter, because there is one answer to "which suite is this target" and a
 * second copy of it is a second thing that can be wrong.
 *
 * The ledger's suite is passed through as a *suite*, never as a target name.
 * `checkRcaEvalStructure` turns the suite back into a target id for its report,
 * so handing a target's wrong-but-plausible suite to it produces a report whose
 * `target` disagrees with the report it is nested in. That is what the first
 * attempt at this change did, and `pnpm examples:check` - not a unit test -
 * caught it: the shared fixture's RE1 export happens to satisfy RE2's modality
 * rule, so every test passed while the real example did not.
 *
 * The `never` below makes a missing arm a compile error. That guarantee is about
 * *answers existing*; it says nothing about whether an answer is right, which is
 * why the suite is read rather than written.
 */
function structureFor(
  target: ScoreTargetId,
  files: Record<string, string>,
  expected?: ExpectedModalities,
): StructureReport {
  switch (target) {
    case 'openrca-1.0':
      return checkOpenRcaStructure(files);
    case 'openrca-2.0':
      return checkOpenRca2Structure(files);
    case 'rcaeval-re1':
      return checkRcaEvalStructure(files, 'RE1', expected);
    case 'rcaeval-re2':
      return checkRcaEvalStructure(files, 'RE2', expected);
    case 'rcaeval-re3':
      return checkRcaEvalStructure(files, 'RE3', expected);
    case 'rca100':
      return checkRca100Structure(files);
    case 'aiops2025':
      return checkAioPs2025Structure(files);
    case 'cloud-opsbench':
      return checkCloudOpsBenchStructure(files);
    case 'itbench':
      return checkItBenchStructure(files);
    default: {
      const never: never = target;
      throw new Error(`unknown score target '${String(never)}'`);
    }
  }
}

/**
 * Score an exported dataset against a target contract.
 *
 * Two distinct callers, and the difference is a claim about the bytes:
 *
 *  - **No anchors** (`undefined`): score the structural pass rate. The report
 *    carries no `checksum` section and therefore makes no statement about byte
 *    stability. This is the honest "I did not check" case.
 *  - **Anchors supplied**: average the structural pass rate with the checksum
 *    match rate and record the checksum verdict, so the reader can see which
 *    part of the score came from the external ground truth.
 *
 * An empty object is a *supplied* anchor set, not a missing one. It reaches
 * `verifyChecksums`, which reports every file as `extra` and fails the report:
 * claiming "these bytes were verified against committed hashes" and supplying
 * no hashes is a contradiction, and a contradiction must not be scored as a
 * pass. Merging the two callers here would make an empty set produce a report
 * byte-identical to omitting the flag, so a reader could not tell a verified
 * pass from an unverified one.
 */
export function scoreExport(
  target: ScoreTargetId,
  files: Record<string, string>,
  anchors?: Record<string, string>,
  expected?: ExpectedModalities,
): ScoreReport {
  // A modality expectation is a statement about an RCAEval case's tables. The other
  // six targets have no such pair, and silently ignoring the argument here would be
  // the defect shape this file is full of warnings about: a caller would believe it
  // had tightened a contract that never read it.
  if (expected !== undefined && !target.startsWith('rcaeval-')) {
    throw new Error(`target '${target}' has no log/trace pair to expect`);
  }
  const structure = structureFor(target, files, expected);
  const structureCounts = structureTerm(structure);
  if (anchors === undefined) {
    return {
      target,
      passed: structure.passed,
      score: Math.round(creditFor(structureCounts) * 100),
      structure,
      terms: { structure: structureCounts },
    };
  }
  const checksum = verifyChecksums(files, anchors);
  const checksumCounts = checksumTerm(checksum);
  const score = Math.round(((creditFor(structureCounts) + rateOf(checksumCounts)) / 2) * 100);
  return {
    target,
    passed: structure.passed && checksum.passed,
    score,
    structure,
    terms: { structure: structureCounts, checksum: checksumCounts },
    checksum,
  };
}

/**
 * The score with the population it rests on, in one sentence.
 *
 * Every surface that prints a score prints this instead of the bare number, because
 * `100` on its own is not a quantity: it is fourteen passed checks for
 * `openrca-1.0`, nine for `rca100`, seven for `aiops2025` and two for
 * `cloud-opsbench` / `itbench` / `openrca-2.0`. Those are four different amounts of
 * evidence, and the percentage is blind to the difference by construction -- the same
 * blindness that let "a score of 100" and "the checksum matched every file" read as
 * one claim in a round that had only checked one file (finding 479's neighbour).
 *
 * The wording is deliberately not "of 100": the `100` in `score` is a ceiling that
 * both terms are scaled onto, not a denominator, and the denominators are the counts.
 */
export function describeScore(report: ScoreReport): string {
  const structure = `over ${report.terms.structure.total} structure check(s)`;
  const checksum = report.terms.checksum;
  const parts =
    checksum === undefined
      ? [structure]
      : [structure, `with ${checksum.passed} of ${checksum.total} file(s) matching their anchors`];
  return `score ${report.score} of 100 ${parts.join(', ')}`;
}
