/**
 * Authoritative field-contract specification for every export target.
 *
 * This module is the single source of truth shared by:
 *   - `scripts/gen-examples.mjs` -> site/assets/data.js (interactive site), and
 *     the metadata table and field tables at the top of docs/targets/*.md
 *
 * Every field listed here is emitted by a real exporter function in
 * `packages/core/src/export`; the `emitter` key names that function so a reader
 * can jump straight from the contract to the code that produces it.
 *
 * ## What this file deliberately does not hold
 *
 * `contractVersion` is not a field here. The version is a constant in
 * `packages/core/src/export/*.ts` -- the exporters stamp it into the payload, so
 * the constant is the producer and any copy here would be a second writer of the
 * same string. `contractConstant` names which constant, and the generator reads
 * its value out of the built package.
 *
 * ## What a `null` means
 *
 * `vendor`, `venue` and `reference` are `null` when this repository has not
 * established them, and the rendered table says so in words. Filling one of them
 * with whatever was nearest -- `vendor: 'arXiv 2603.00468'` was the shape this
 * file shipped until v3.67 -- makes an unanswered question indistinguishable
 * from an answered one, which is the state `official-assets.json` refuses to
 * leave an unfetchable asset in.
 */

/** @typedef {{name: string, type: string, required: boolean, source: string, notes: string}} FieldSpec */

const T = {
  str: 'string',
  num: 'number',
  bool: 'boolean',
  null: 'null',
  obj: 'object',
  arr: 'array',
};

/**
 * What one modality code means, spelled out.
 *
 * The site prints the codes (they fit a badge) and the contract table prints this
 * expansion, so the two are one array rendered twice rather than two statements
 * held in step by hand. A code with no entry here is a code nobody can read, and
 * `modalitiesProse` refuses it instead of printing the letter.
 */
export const MODALITY_LABELS = {
  M: 'metrics',
  L: 'logs',
  T: 'traces',
  E: 'events',
  A: 'alerts',
  Topo: 'topology',
  Conf: 'config / state snapshot',
  CD: 'change / deploy events',
};

/** The reader-facing expansion of a modality list, in the order the list gives. */
export function modalitiesProse(modalities) {
  return modalities
    .map((code) => {
      const label = MODALITY_LABELS[code];
      if (label === undefined) {
        throw new Error(
          `modality '${code}' has no entry in MODALITY_LABELS: the contract table would print the code ` +
            'itself, which is a badge the site understands and a word the document does not',
        );
      }
      return label;
    })
    .join(', ');
}

/** OpenRCA 1.0 (Microsoft, ICLR 2025). */
const openrca1 = {
  id: 'openrca-1.0',
  name: 'OpenRCA 1.0',
  vendor: 'Microsoft',
  venue: "ICLR'25",
  reference: null,
  contractConstant: 'OPENRCA_CONTRACT_VERSION',
  emitter: 'src/export/openrca.ts',
  modalities: ['M', 'L', 'T'],
  cliTarget: 'openrca-1.0',
  cliSuffix: '',
  extraRows: [],
  tagline: 'Metric / log / trace telemetry plus an outcome-only answer key.',
  summary:
    'The canonical outcome-labelled benchmark: one telemetry directory tree per system-day and a ' +
    'single `prediction` JSON carrying the root-cause datetime, component and reason. All timestamps ' +
    'are recorded in UTC+8 (`OPENRCA_OFFSET_MINUTES = 480`).',
  timezone: 'UTC+8 (`OPENRCA_OFFSET_MINUTES = 480`); every emitted timestamp is shifted from canonical UTC.',
  scoringNote:
    'The official scorer matches the predicted ⟨component, reason, datetime⟩ triple against ' +
    '`record.csv`; the factory verifies the layout, the CSV headers and answer-key isolation.',
  boundaries: [
    'Telecom subsystem ships metrics and traces but no logs: an empty `log/` file is legitimate and still created.',
    'Metrics use the long form (timestamp, cmdb_id, kpi_name, value) - not a wide per-metric matrix.',
    'No topology file: `cmdb_id` is the only entity identifier available to the agent.',
  ],
  files: [
    {
      path: '{system}/query.csv',
      format: 'csv',
      purpose: 'Task input. One row per case; deliberately carries no answer key.',
      emitter: 'exportOpenRca (queryRows)',
      fields: [
        {
          name: 'instruction_id',
          type: T.str,
          required: true,
          source: 'FaultCase.caseId',
          notes: 'Join key with `record.csv` and with the telemetry file basename.',
        },
        {
          name: 'query',
          type: T.str,
          required: true,
          source: 'FaultCase.query ?? ""',
          notes: 'Natural-language task description. Must not contain the root-cause answer (G5 / `answer-key-isolated`).',
        },
        {
          name: 'occurrence_window',
          type: T.str,
          required: true,
          source: 'openRcaTimePeriod(FaultCase.injectTime)',
          notes:
            'The half-hour window the fault falls in, `YYYY-MM-DD HH:MM:SS to YYYY-MM-DD HH:MM:SS` ' +
            'in UTC+8 - the same `time_period` upstream\'s `generate.py` puts in the task text. ' +
            'Deliberately not the onset: `main/evaluate.py` scores the occurrence time to within ' +
            '60 seconds, so an exact onset in this file would hand the solver one of the three criteria.',
        },
      ],
    },
    {
      path: '{system}/record.csv',
      format: 'csv',
      purpose: 'Answer key, kept physically separate so it can be withheld from the agent.',
      emitter: 'exportOpenRca (recordRows) + buildPredictionJson',
      fields: [
        {
          name: 'instruction_id',
          type: T.str,
          required: true,
          source: 'FaultCase.caseId',
          notes: 'Same join key as `query.csv`.',
        },
        {
          name: 'prediction',
          type: 'string (JSON)',
          required: true,
          source: 'buildPredictionJson(FaultCase)',
          notes: 'Escaped JSON object keyed by `"1"`.',
        },
        {
          name: 'prediction["1"]["root cause occurrence datetime"]',
          type: T.str,
          required: true,
          source: 'localTime(FaultCase.injectTime)',
          notes: 'UTC+8 `YYYY-MM-DD HH:MM:SS`; must fall inside `occurrence_window` in query.csv.',
        },
        {
          name: 'prediction["1"]["root cause component"]',
          type: T.str,
          required: true,
          source: 'GroundTruth.rootCauseComponent',
          notes: 'The scored component token, e.g. `order`.',
        },
        {
          name: 'prediction["1"]["root cause reason"]',
          type: T.str,
          required: true,
          source: 'GroundTruth.rootCauseReason',
          notes: 'Free-text reason; the official scorer is lenient about wording.',
        },
      ],
    },
    {
      path: '{system}/groundtruth.csv',
      format: 'csv',
      purpose:
        'The official `-q` artefact: the answer key in the exact shape `main/evaluate.py` consumes, so the published scorer can be pointed straight at this export.',
      emitter: 'buildGroundTruthCsv (rows from openRcaTaskIndex + buildScoringPoints)',
      fields: [
        {
          name: 'task_index',
          type: T.str,
          required: true,
          source: 'openRcaTaskIndex({datetime, component, reason})',
          notes:
            'One of `task_1`…`task_7` from `main/task_specification.json`. Derived, not chosen: a case carrying all three elements is `task_7`, one carrying only the component is `task_3`.',
        },
        {
          name: 'instruction',
          type: T.str,
          required: true,
          source: 'FaultCase.query ?? ""',
          notes: 'The same natural-language task text as `query.csv`; the evaluator only needs it to pair rows.',
        },
        {
          name: 'scoring_points',
          type: T.str,
          required: true,
          source: 'buildScoringPoints(taskIndex, elements)',
          notes:
            'Multi-line natural-language block rendered from the official templates. Three regular expressions recover the component, reason and datetime from it, so the wording is part of the contract.',
        },
      ],
    },
    {
      path: '{system}/{YYYY_MM_DD}/telemetry/metric/{caseId}.csv',
      format: 'csv',
      purpose: 'Long-form metric series for one case, sorted by local timestamp.',
      emitter: 'buildMetricCsv',
      fields: [
        {
          name: 'timestamp',
          type: T.str,
          required: true,
          source: 'localTime(TelemetrySignal.timestamp)',
          notes: 'UTC+8 `YYYY-MM-DD HH:MM:SS`.',
        },
        {
          name: 'cmdb_id',
          type: T.str,
          required: true,
          source: "resource['k8s.pod.name'] ?? resource['host.name'] ?? resource['service.name']",
          notes: 'Most-specific-first CMDB identifier; this is the only entity handle the agent gets.',
        },
        { name: 'kpi_name', type: T.str, required: true, source: 'MetricPayload.name', notes: 'Metric name, e.g. `cpu_usage`.' },
        { name: 'value', type: T.num, required: true, source: 'MetricPayload.value', notes: 'Raw numeric value; units are not carried in this format.' },
      ],
    },
    {
      path: '{system}/{YYYY_MM_DD}/telemetry/log/{caseId}.csv',
      format: 'csv',
      purpose: 'Raw log lines for one case. Empty file is legitimate (Telecom).',
      emitter: 'buildLogCsv',
      fields: [
        { name: 'timestamp', type: T.str, required: true, source: 'localTime(TelemetrySignal.timestamp)', notes: 'UTC+8.' },
        { name: 'cmdb_id', type: T.str, required: true, source: 'cmdbId(signal)', notes: 'Same resolution rule as metrics.' },
        { name: 'severity', type: T.str, required: false, source: 'LogPayload.severityText ?? ""', notes: 'TRACE|DEBUG|INFO|WARN|ERROR|FATAL; empty when unknown.' },
        { name: 'message', type: T.str, required: true, source: 'LogPayload.body', notes: 'Raw message body; comma/newline/quote escaped per RFC 4180.' },
      ],
    },
    {
      path: '{system}/{YYYY_MM_DD}/telemetry/trace/{caseId}.csv',
      format: 'csv',
      purpose: 'Flat span list; the tree is reconstructed from parent_span_id.',
      emitter: 'buildTraceCsv',
      fields: [
        { name: 'timestamp', type: T.str, required: true, source: 'localTime(TelemetrySignal.timestamp)', notes: 'UTC+8.' },
        { name: 'trace_id', type: T.str, required: true, source: 'TracePayload.traceId', notes: '' },
        { name: 'span_id', type: T.str, required: true, source: 'TracePayload.spanId', notes: '' },
        { name: 'parent_span_id', type: T.str, required: false, source: 'TracePayload.parentSpanId ?? ""', notes: 'Empty for root spans.' },
        { name: 'cmdb_id', type: T.str, required: true, source: 'cmdbId(signal)', notes: '' },
        { name: 'span_name', type: T.str, required: true, source: 'TracePayload.spanName', notes: '' },
        { name: 'duration_ms', type: T.num, required: true, source: 'TracePayload.durationMs', notes: 'Milliseconds.' },
        { name: 'status', type: T.str, required: false, source: 'TracePayload.status ?? ""', notes: 'OK|ERROR|UNSET; empty when unknown.' },
      ],
    },
  ],
};

/** OpenRCA 2.0 PAVE (process supervision). */
const openrca2 = {
  id: 'openrca-2.0',
  name: 'OpenRCA 2.0 (PAVE)',
  // The paper's own author block, verbatim: "Affiliation: The Chinese University of Hong Kong,
  // Shenzhen". The value was `Microsoft` here and in the contract table from 2026-09-10 -- the day
  // the page was written -- until v3.67: carried
  // over from 1.0 -- which *is* Microsoft's. Nothing compared the two, so nothing noticed that
  // 2.0's provenance had been invented by adjacency. The quote lives in
  // `golden-master/openrca2-evaluator.json` under `upstream.affiliation`.
  vendor: 'The Chinese University of Hong Kong, Shenzhen',
  venue: 'arXiv preprint',
  reference: 'arXiv 2606.27154',
  contractConstant: 'OPENRCA2_CONTRACT_VERSION',
  emitter: 'src/export/openrca2.ts',
  modalities: ['M', 'L', 'T'],
  cliTarget: 'openrca-2.0',
  cliSuffix: '',
  extraRows: [],
  tagline: 'Step-wise causal-path annotation with three conjunctive verification gates.',
  summary:
    'OpenRCA 2.0 replaces outcome-only labels with process supervision: the PAVE protocol annotates the ' +
    'verified propagation path from intervention to symptom, and every causal edge must satisfy three ' +
    'conjunctive gates - structural, statistical and temporal.',
  timezone: 'inherits the UTC+8 telemetry layout of 1.0; causal_path.json itself uses canonical UTC ISO-8601.',
  scoringNote:
    '`checkOpenRca2Structure` re-verifies the root-cause shape and the three-gate verdict of every step.',
  boundaries: [
    'The official OpenRCA 2.0 evaluation framework and scorer are not open-sourced - this is a PAVE-semantic annotation contract, not a byte-compatible official file.',
    'A case whose root-cause entity does not resolve into the topology is skipped, never silently repaired.',
  ],
  files: [
    {
      path: 'cases/{caseId}/causal_path.json',
      format: 'json',
      purpose: 'The verifiable causal-path contract for one case.',
      emitter: 'buildCausalPathJson',
      fields: [
        { name: 'case_id', type: T.str, required: true, source: 'FaultCase.caseId', notes: '' },
        { name: 'system', type: T.str, required: true, source: 'FaultCase.system', notes: 'System / namespace the case belongs to.' },
        { name: 'root_cause.entity_id', type: T.str, required: true, source: 'GroundTruth.rootCauseEntityId', notes: 'Must resolve into the topology.' },
        { name: 'root_cause.component', type: T.str, required: true, source: 'GroundTruth.rootCauseComponent', notes: '' },
        { name: 'root_cause.fault_type', type: T.str, required: true, source: 'FaultCase.fault.type', notes: 'Raw (non-normalised) fault type.' },
        { name: 'causal_path[]', type: T.arr, required: true, source: 'GroundTruth.causalChain', notes: 'Ordered propagation edges; empty array when the case has no chain.' },
        { name: 'causal_path[].step', type: T.num, required: true, source: 'CausalStep.step', notes: 'Strictly increasing; drives the temporal gate.' },
        { name: 'causal_path[].from_entity.entity_id', type: T.str, required: true, source: 'CausalStep.fromEntityId', notes: '' },
        { name: 'causal_path[].from_entity.name', type: 'string | null', required: true, source: 'index.byId(fromEntityId).name', notes: 'null when the endpoint is dangling (which fails the structural gate).' },
        { name: 'causal_path[].to_entity.entity_id', type: T.str, required: true, source: 'CausalStep.toEntityId', notes: '' },
        { name: 'causal_path[].to_entity.name', type: 'string | null', required: true, source: 'index.byId(toEntityId).name', notes: '' },
        { name: 'parameters', type: T.obj, required: true, source: 'FaultCase.fault.parameters ?? {}', notes: 'The injection declaration a `configuration` checkpoint\'s reference names: `signal_ref` is `<entity>|<key>` and this object is where the key lives. Empty for a case that declares none.' },
        { name: 'causal_path[].mechanism', type: T.str, required: true, source: 'CausalStep.mechanism', notes: 'Human-readable propagation mechanism.' },
        { name: 'causal_path[].verification.structural', type: T.bool, required: true, source: 'both endpoints resolve into topology', notes: 'Gate 1: the edge conforms to the dependency topology.' },
        { name: 'causal_path[].verification.statistical', type: T.bool, required: true, source: 'evidence.length > 0', notes: 'Gate 2: at least one evidence checkpoint supports the edge.' },
        { name: 'causal_path[].verification.temporal', type: T.bool, required: true, source: 'step > previous.step', notes: 'Gate 3: the effect onsets after its cause.' },
        { name: 'causal_path[].evidence[]', type: T.arr, required: true, source: 'CausalStep.evidenceRefs -> EvidenceCheckpoint', notes: 'Unresolvable refs are dropped from the array (and then fail gate 2).' },
        { name: 'causal_path[].evidence[].signal_ref', type: 'string | null', required: true, source: 'evidenceFromCheckpoint -- <entity name>|<signalRef>', notes: 'The pair, not the metric alone: the entity is half of what a reading identifies. null for a derived checkpoint, which names no single reading. A reference that cannot be qualified skips the case.' },
        { name: 'causal_path[].evidence[].comparator', type: T.str, required: true, source: 'EvidenceCheckpoint.comparator', notes: 'One of > >= < <= == != contains matches.' },
        { name: 'causal_path[].evidence[].value', type: 'number | string', required: true, source: 'EvidenceCheckpoint.value', notes: '' },
        { name: 'causal_path[].evidence[].unit', type: 'string | null', required: true, source: 'EvidenceCheckpoint.unit ?? null', notes: 'UCUM-style unit.' },
        { name: 'causal_path[].evidence[].description', type: T.str, required: true, source: 'EvidenceCheckpoint.description', notes: '' },
      ],
    },
  ],
};

/** RCAEval (RMIT). */
const rcaeval = {
  id: 'rcaeval',
  name: 'RCAEval (RE1 / RE2 / RE3)',
  vendor: 'RMIT',
  venue: "ASE'24 / WWW'25",
  reference: null,
  contractConstant: 'RCAEVAL_CONTRACT_VERSION',
  emitter: 'src/export/rcaeval.ts',
  modalities: ['M', 'L', 'T'],
  cliTarget: 'rcaeval',
  cliSuffix: ' with `--suite RE1|RE2|RE3`',
  extraRows: [['Score target ids', '`rcaeval-re1`, `rcaeval-re2`, `rcaeval-re3`']],
  tagline: 'Per-case directory with metric vectors, injection timestamp and optional log/trace tables.',
  summary:
    'Three suites with an identical layout and different modality sets: RE1 is metrics-only (375 cases ' +
    'upstream), RE2 adds logs and traces (270), RE3 targets code-level faults (90).',
  timezone: 'Canonical UTC ISO-8601 in the CSVs; `inject_time.txt` is Unix seconds.',
  scoringNote: '`checkRcaEvalStructure` validates the data.csv table (a `time` column on the injection time\'s clock), inject_time.txt presence and the suite modality set.',
  boundaries: [
    'The path is three levels - `{suite}-{system}/{service}_{fault}/{instance}` - because upstream recovers the answer key from it (`basename(dirname(dirname(data_path))).split("_")`) and finds a case by globbing for data.csv.',
    'RE3 skips non-code faults - a case whose `fault.category` is not `code` is reported as skipped.',
    'data.csv is wide: a `time` column in Unix seconds, then one column per series named `<service>_<metric>`.',
    'A case that declares a ranking reading publishes that series under `{service}_latency` — the one name `main.py` looks for, built from the path — and the column is renamed rather than duplicated, so the table still holds one column per series.',
  ],
  files: [
    {
      path: '{suite}-{system}/{service}_{fault}/{n}/data.csv',
      format: 'csv',
      purpose: 'The metric table: `time` in Unix seconds, then one column per series.',
      emitter: 'buildDataCsv',
      fields: [
        { name: 'time', type: T.num, required: true, source: 'floor(Date.parse(TelemetrySignal.timestamp) / 1000)', notes: 'Rows are the union of the series\' instants, ascending. Compared directly against inject_time.txt upstream.' },
        { name: '<service>_<metric>', type: T.num, required: true, source: 'resource[\'service.name\'] + MetricPayload.name -> MetricPayload.value', notes: 'Empty where the series has no sample at that instant: a gap the loader fills forward, not a zero this exporter invented.' },
        { name: '<service>_latency', type: T.num, required: false, source: 'the column above, renamed when the case declares that series as its sli', notes: 'Present only where the case declared a duration its own component carries (`sli`); upstream ranks by this name and by no other, so the declared series is published under it rather than beside it.' },
      ],
    },
    {
      path: '{suite}-{system}/{service}_{fault}/{n}/inject_time.txt',
      format: 'text',
      purpose: 'Fault injection timestamp used by the baselines to split normal / anomalous windows.',
      emitter: 'exportRcaEval',
      fields: [
        { name: '(body)', type: T.num, required: true, source: 'floor(Date.parse(FaultCase.injectTime) / 1000)', notes: 'Unix seconds, no trailing newline.' },
      ],
    },
    {
      path: '{suite}-{system}/{service}_{fault}/{n}/logs.csv',
      format: 'csv',
      purpose: 'Log table (RE2 / RE3 only). Nine columns in RE2, six in RE3 — the corpora disagree, so there is one row per suite.',
      emitter: 'buildLogsCsv',
      fields: [
        { name: 'time', type: T.str, required: true, source: 'HH:MM of TelemetrySignal.timestamp, UTC', notes: 'Both suites.' },
        { name: 'timestamp', type: T.str, required: true, source: 'Date.parse(TelemetrySignal.timestamp) * 1000', notes: 'Unix microseconds, as the corpus writes it.' },
        { name: 'container_name', type: T.str, required: true, source: "resource['service.name']", notes: 'Both suites.' },
        { name: 'message', type: T.str, required: true, source: 'LogPayload.body', notes: 'Both suites.' },
        { name: 'level', type: T.str, required: false, source: 'LogPayload.severityText ?? ""', notes: 'RE2 only.' },
        { name: 'req_path', type: T.str, required: false, source: '(not carried)', notes: 'RE2 only. Empty; see RCAEVAL_UNFILLED_COLUMNS.' },
        { name: 'error', type: T.str, required: false, source: '(not carried)', notes: 'RE2 only. Empty.' },
        { name: 'cluster_id', type: T.str, required: false, source: '(not carried)', notes: "RE2 only. The column the corpus's own `logts.csv` groups by; empty on the rows it does not count." },
        { name: 'log_template', type: T.str, required: false, source: '(not carried)', notes: 'RE2 only. The corpus writes the rendered template text, and in the `_loss` cases occasionally a Drain-masked one (`... <:*:> ...`) that names no cluster -- which is why the reduction reads `cluster_id` first (finding 536).' },
        { name: 'pod_name', type: T.str, required: false, source: "resource['k8s.pod.name'] ?? ''", notes: 'RE3 only.' },
        { name: 'node_name', type: T.str, required: false, source: "resource['k8s.node.name'] ?? ''", notes: 'RE3 only.' },
      ],
    },
    {
      path: '{suite}-{system}/{service}_{fault}/{n}/traces.csv',
      format: 'csv',
      purpose: 'Span table (RE2 / RE3 only). Eleven columns, identical in both corpora.',
      emitter: 'buildTracesCsv',
      fields: [
        { name: 'time', type: T.str, required: true, source: 'HH:MM of TelemetrySignal.timestamp, UTC', notes: '' },
        { name: 'traceID', type: T.str, required: true, source: 'TracePayload.traceId', notes: '' },
        { name: 'spanID', type: T.str, required: true, source: 'TracePayload.spanId', notes: '' },
        { name: 'serviceName', type: T.str, required: true, source: "resource['service.name']", notes: '' },
        { name: 'methodName', type: T.str, required: false, source: '(not carried)', notes: 'The two corpora disagree about what it means; empty.' },
        { name: 'operationName', type: T.str, required: true, source: 'TracePayload.spanName', notes: '' },
        { name: 'startTimeMillis', type: T.str, required: true, source: 'Date.parse(TelemetrySignal.timestamp)', notes: 'Unix milliseconds.' },
        { name: 'startTime', type: T.str, required: true, source: 'Date.parse(TelemetrySignal.timestamp) * 1000', notes: 'Unix microseconds.' },
        { name: 'duration', type: T.str, required: true, source: 'round(TracePayload.durationMs * 1000)', notes: 'Microseconds; the IR carries milliseconds.' },
        { name: 'statusCode', type: T.str, required: false, source: '(not carried)', notes: 'The corpus writes a gRPC status here (14 = UNAVAILABLE, 138 spans of one RE3-OB case); the IR holds an OTel status, and its OK would be written as 1 = CANCELLED. Empty, and named in RCAEVAL_UNFILLED_COLUMNS.' },
        { name: 'parentSpanID', type: T.str, required: false, source: 'TracePayload.parentSpanId ?? ""', notes: '' },
      ],
    },
  ],
};

/** RCA100 / AgenticOpsEval. */
const rca100 = {
  id: 'rca100',
  name: 'RCA100 / AgenticOpsEval',
  vendor: 'Alibaba Cloud Tianchi',
  venue: '2025',
  reference: null,
  contractConstant: 'RCA100_CONTRACT_VERSION',
  emitter: 'src/export/rca100.ts',
  modalities: ['M', 'L', 'T', 'E', 'A', 'Topo'],
  cliTarget: 'rca100',
  cliSuffix: '',
  extraRows: [],
  tagline: 'Six modalities plus a UModel topology and a four-layer answer key.',
  summary:
    'The richest contract the factory targets: five modality tables (metrics, logs, traces, events, ' +
    'alerts) plus an explicit UModel entity-relation topology, with every reference required to resolve. ' +
    '19.4% of upstream root causes are observable only in the Event modality.',
  timezone: 'Canonical UTC ISO-8601 everywhere.',
  scoringNote:
    '`checkRca100Structure` verifies every case directory, the topology shape, entity-reference ' +
    'resolution, root-cause resolution and the four-layer answer key.',
  boundaries: [
    'Reference integrity is enforced, never repaired: a case with a dangling signal reference is skipped with a reason.',
    'The official distribution serialises the modality tables as Parquet; the factory emits the identical field contract as JSON so it stays diffable and byte-stable.',
    '`first_observed` / `last_observed` in topology.json are emitted as null: the IR does not track entity observation windows.',
  ],
  files: [
    {
      path: 'cases/{caseId}/metrics.json',
      format: 'json',
      purpose: 'Entity-aligned long-format metric rows.',
      emitter: 'buildRca100Metrics',
      fields: [
        { name: 'entity_id', type: T.str, required: true, source: 'resolveSignalEntity(...)', notes: 'Resolved through k8s.pod.name, k8s.node.name, host.name, service.name.' },
        { name: 'entity_set', type: T.str, required: true, source: 'UMODEL_TYPE[Entity.kind]', notes: 'apm.service | k8s.pod | k8s.node | apm.external.database | ... The same seven-word image as `entities[].type`, read from the same table, and checked against it by `checkRca100Structure`. This is the only modality table that declares the field.' },
        { name: 'timestamp', type: T.str, required: true, source: 'TelemetrySignal.timestamp', notes: 'Canonical UTC ISO-8601.' },
        { name: 'metric', type: T.str, required: true, source: 'MetricPayload.name', notes: '' },
        { name: 'value', type: T.num, required: true, source: 'MetricPayload.value', notes: '' },
        { name: 'unit', type: T.str, required: true, source: 'MetricPayload.unit ?? ""', notes: 'Empty string when the source carries no unit.' },
      ],
    },
    {
      path: 'cases/{caseId}/logs.json',
      format: 'json',
      purpose: 'SLS application-log schema.',
      emitter: 'buildRca100Logs',
      fields: [
        { name: 'entity_id', type: T.str, required: true, source: 'resolveSignalEntity(...)', notes: '' },
        { name: 'timestamp', type: T.str, required: true, source: 'TelemetrySignal.timestamp', notes: '' },
        { name: 'level', type: T.str, required: true, source: 'LogPayload.severityText ?? ""', notes: '' },
        { name: 'message', type: T.str, required: true, source: 'LogPayload.body', notes: '' },
        { name: 'pod_name', type: T.str, required: false, source: "resource['k8s.pod.name']", notes: 'Present only when the source signal carries it.' },
        { name: 'id', type: T.str, required: false, source: 'LogPayload.templateId', notes: 'The line id a log checkpoint cites: `signal_ref` is `<entity>|<id>`, so the id has to be a column or the reference names nothing a reader can find. Absent on a line no signals file declared one for.' },
      ],
    },
    {
      path: 'cases/{caseId}/traces.json',
      format: 'json',
      purpose: 'OpenTelemetry span schema.',
      emitter: 'buildRca100Traces',
      fields: [
        { name: 'entity_id', type: T.str, required: true, source: 'resolveSignalEntity(...)', notes: '' },
        { name: 'service_name', type: T.str, required: true, source: "resource['service.name']", notes: '' },
        { name: 'trace_id', type: T.str, required: true, source: 'TracePayload.traceId', notes: '' },
        { name: 'span_id', type: T.str, required: true, source: 'TracePayload.spanId', notes: '' },
        { name: 'parent_span_id', type: T.str, required: true, source: 'TracePayload.parentSpanId ?? ""', notes: 'Empty string for root spans (not null).' },
        { name: 'operation', type: T.str, required: true, source: 'TracePayload.spanName', notes: '' },
        { name: 'duration_ms', type: T.num, required: true, source: 'TracePayload.durationMs', notes: '' },
        { name: 'status', type: T.str, required: true, source: 'TracePayload.status ?? "UNSET"', notes: 'Defaults to UNSET rather than empty.' },
      ],
    },
    {
      path: 'cases/{caseId}/events.json',
      format: 'json',
      purpose: 'Kubernetes lifecycle signals - the modality that makes 19.4% of root causes observable.',
      emitter: 'buildRca100Events',
      fields: [
        { name: 'entity_id', type: T.str, required: true, source: 'resolveSignalEntity(...)', notes: '' },
        { name: 'timestamp', type: T.str, required: true, source: 'TelemetrySignal.timestamp', notes: '' },
        { name: 'reason', type: T.str, required: true, source: 'EventPayload.reason', notes: 'e.g. OOMKilled, BackOff.' },
        { name: 'message', type: T.str, required: true, source: 'EventPayload.message ?? ""', notes: '' },
        { name: 'type', type: T.str, required: true, source: 'EventPayload.type ?? ""', notes: 'Normal | Warning.' },
        { name: 'pod_name', type: T.str, required: false, source: "resource['k8s.pod.name']", notes: 'Present only when carried by the source.' },
      ],
    },
    {
      path: 'cases/{caseId}/alerts.json',
      format: 'json',
      purpose: 'Entry-alert lifecycle (the trigger that starts the investigation).',
      emitter: 'buildRca100Alerts',
      fields: [
        { name: 'entity_id', type: T.str, required: true, source: 'resolveSignalEntity(...)', notes: '' },
        { name: 'alert_name', type: T.str, required: true, source: 'AlertPayload.alertName', notes: '' },
        { name: 'timestamp', type: T.str, required: true, source: 'TelemetrySignal.timestamp', notes: '' },
        { name: 'severity', type: T.str, required: true, source: 'AlertPayload.severity ?? ""', notes: 'critical | warning | info.' },
        { name: 'state', type: T.str, required: true, source: 'AlertPayload.state ?? ""', notes: 'firing | resolved.' },
      ],
    },
    {
      path: 'cases/{caseId}/task.json',
      format: 'json',
      purpose: 'The agent-facing task contract.',
      emitter: 'buildTaskJson',
      fields: [
        { name: 'task_id', type: T.str, required: true, source: 'FaultCase.caseId', notes: '' },
        { name: 'alert_title', type: T.str, required: true, source: 'FaultCase.query ?? `fault: ${fault.type}`', notes: 'Falls back to a generated title when no query is authored.' },
        { name: 'alert_window.start', type: T.str, required: true, source: 'FaultCase.window.start', notes: 'Canonical UTC ISO-8601.' },
        { name: 'alert_window.end', type: T.str, required: true, source: 'FaultCase.window.end', notes: '' },
        { name: 'alert_entity.entity_id', type: T.str, required: true, source: 'GroundTruth.rootCauseEntityId', notes: '' },
        { name: 'alert_entity.entity_name', type: T.str, required: true, source: 'Entity.name', notes: '' },
        { name: 'alert_entity', type: 'object | null', required: true, source: 'index.byId(rootCauseEntityId)', notes: 'null only when unresolvable - which skips the case.' },
      ],
    },
    {
      path: 'cases/{caseId}/topology.json',
      format: 'json',
      purpose: 'UModel entity-relation snapshot; the closure every other reference must resolve against.',
      emitter: 'buildTopologyJson',
      fields: [
        { name: 'entities[].id', type: T.str, required: true, source: 'Entity.entityId', notes: '`${kind}:${namespace}/${name}`.' },
        { name: 'entities[].type', type: T.str, required: true, source: 'UMODEL_TYPE[Entity.kind]', notes: 'service->apm.service, pod/container->k8s.pod, node/host->k8s.node, db->apm.external.database, mq->apm.external.message, cluster->k8s.cluster, external->apm.external. Nine IR kinds project onto these seven words, so `host` and `container` collapse onto `k8s.node` and `k8s.pod` respectively; the source kind survives in `props.original_kind`, which is what makes the projection lossless. The table is total over `ENTITY_KINDS` and both directions are asserted. Every emitted word is checked against the same seven-word vocabulary as `edges[].src_type`, `edges[].dst_type` and `metrics.entity_set`.' },
        { name: 'entities[].name', type: T.str, required: true, source: 'Entity.name', notes: '' },
        { name: 'entities[].first_observed', type: T.null, required: true, source: '(constant null)', notes: 'Not tracked by the IR; the official corpus derives it from signal timestamps.' },
        { name: 'entities[].last_observed', type: T.null, required: true, source: '(constant null)', notes: '' },
        { name: 'entities[].props.namespace', type: 'string | null', required: true, source: 'Entity.namespace', notes: '' },
        { name: 'entities[].props.aliases', type: 'string[]', required: true, source: 'Entity.aliases', notes: 'APM / Kubernetes / CMDB names for the same entity.' },
        { name: 'entities[].props.original_kind', type: T.str, required: true, source: 'Entity.kind', notes: 'Preserved because several IR kinds collapse onto one UModel type.' },
        { name: 'entities[].props.<attr>', type: T.str, required: false, source: 'Entity.attributes', notes: 'Spread verbatim.' },
        { name: 'edges[].src', type: T.str, required: true, source: 'EntityEdge.from', notes: '' },
        { name: 'edges[].src_type', type: T.str, required: true, source: 'UMODEL_TYPE[from.kind]', notes: 'One of the same seven UModel words as `entities[].type`, checked against them by `checkRca100Structure`.' },
        { name: 'edges[].dst', type: T.str, required: true, source: 'EntityEdge.to', notes: '' },
        { name: 'edges[].dst_type', type: T.str, required: true, source: 'UMODEL_TYPE[to.kind]', notes: 'The other endpoint of the same pair, checked by the same clause. A dangling endpoint falls back to `external`, so the fallback is inside the vocabulary rather than an escape from it.' },
        { name: 'edges[].relation', type: T.str, required: true, source: 'EntityEdge.relation', notes: 'contains | hosts | calls | same_as.' },
        { name: 'stats.entities_total', type: T.num, required: true, source: 'entities.length', notes: '' },
        { name: 'stats.edges_total', type: T.num, required: true, source: 'edges.length', notes: '' },
      ],
    },
    {
      path: 'answer_key/{caseId}.gt.json',
      format: 'json',
      purpose: 'Four-layer ground truth, stored outside the task directory.',
      emitter: 'buildGroundTruthJson',
      fields: [
        { name: 'task_id', type: T.str, required: true, source: 'FaultCase.caseId', notes: '' },
        { name: 'case_id', type: T.str, required: true, source: 'FaultCase.caseId', notes: 'Duplicated for downstream convenience.' },
        { name: 'root_cause_entities[]', type: 'string[]', required: true, source: 'Entity.name of rootCauseEntityId', notes: 'Empty when the root cause does not resolve (case skipped).' },
        { name: 'root_cause_types[]', type: 'string[]', required: true, source: '[FaultCase.fault.type]', notes: '' },
        { name: 'raw_ground_truth', type: 'string (JSON)', required: true, source: 'JSON.stringify({outcome, reasoning})', notes: 'Nested JSON string, deliberately not parsed by the exporter.' },
        { name: 'raw_ground_truth.outcome.target_entities[]', type: 'string[]', required: true, source: 'root_cause_entities', notes: 'Layer 1: outcome.' },
        { name: 'raw_ground_truth.reasoning.steps[]', type: T.arr, required: true, source: 'GroundTruth.causalChain', notes: 'Layer 2: reasoning chain.' },
        { name: '...steps[].role', type: T.str, required: true, source: 'deriveRole(i, total)', notes: 'cause (first) | propagation (middle) | impact (last).' },
        { name: '...steps[].from_entity', type: 'string | null', required: true, source: 'index.byId(fromEntityId).name', notes: '' },
        { name: '...steps[].to_entity', type: 'string | null', required: true, source: 'index.byId(toEntityId).name', notes: '' },
        { name: '...steps[].mechanism', type: T.str, required: true, source: 'CausalStep.mechanism', notes: '' },
        { name: '...steps[].checkpoints[]', type: T.arr, required: true, source: 'CausalStep.evidenceRefs', notes: 'Layer 3: observability checkpoints.' },
        { name: '...checkpoints[].signal_ref', type: 'string | null', required: true, source: 'evidenceFromCheckpoint -- <entity name>|<signalRef>', notes: 'The same pair openrca-2.0 publishes; the scored token is `signal|comparator|value|unit`, so the qualifier is what keeps two entities\' readings apart.' },
        { name: '...checkpoints[].comparator', type: T.str, required: true, source: 'EvidenceCheckpoint.comparator', notes: 'Layer 4: the ⟨comparator, value, unit⟩ verdict.' },
        { name: '...checkpoints[].value', type: 'number | string', required: true, source: 'EvidenceCheckpoint.value', notes: '' },
        { name: '...checkpoints[].unit', type: 'string | null', required: true, source: 'EvidenceCheckpoint.unit', notes: '' },
        { name: '...checkpoints[].description', type: T.str, required: true, source: 'EvidenceCheckpoint.description', notes: '' },
      ],
    },
  ],
};

/** AIOps2025 (CCF AIOps Challenge). */
const aiops2025 = {
  id: 'aiops2025',
  name: 'AIOps2025',
  vendor: 'CCF',
  venue: 'AIOps Challenge 2025',
  reference: null,
  contractConstant: 'AIOPS2025_CONTRACT_VERSION',
  emitter: 'src/export/aiops2025.ts',
  modalities: ['M', 'L', 'T', 'E', 'A'],
  cliTarget: 'aiops2025',
  cliSuffix: '',
  extraRows: [],
  tagline: 'Two metadata artefacts: task inputs plus a per-modality key-evidence ground truth.',
  summary:
    'The benchmark ships 18 daily Parquet telemetry archives shared across cases; the per-case contract ' +
    'is `input.json` (task) and `groundtruth.jsonl` (fault label + key observations split by modality).',
  timezone: 'Canonical UTC ISO-8601 in `start_time` / `end_time`.',
  scoringNote:
    '`checkAioPs2025Structure` verifies both artefacts exist, the entry shapes, the key-observations ' +
    'modality split and uuid alignment between input and ground truth.',
  boundaries: [
    'The bulk telemetry is day-based Parquet shared across cases and is not produced from a per-case IR.',
    '`source` / `destination` are emitted only when the fault carries those parameters (network faults).',
    'The fault-category map is a best-effort projection; an unmapped type falls back to `FaultCase.fault.category`.',
    'The emitted `fault_category` domain is therefore the table image unioned with the IR vocabulary, declared once as `AIOPS2025_CATEGORIES` and checked by `checkAioPs2025Structure`.',
  ],
  files: [
    {
      path: 'input.json',
      format: 'json',
      purpose: 'One entry per case: the agent-facing task description and window.',
      emitter: 'buildAioPs2025Input',
      fields: [
        { name: 'uuid', type: T.str, required: true, source: 'FaultCase.caseId', notes: 'Join key with groundtruth.jsonl.' },
        { name: 'description', type: T.str, required: true, source: 'FaultCase.query ?? GroundTruth.rootCauseReason', notes: 'Falls back to the reason when no query is authored.' },
        { name: 'start_time', type: T.str, required: true, source: 'FaultCase.window.start', notes: '' },
        { name: 'end_time', type: T.str, required: true, source: 'FaultCase.window.end', notes: '' },
      ],
    },
    {
      path: 'groundtruth.jsonl',
      format: 'jsonl',
      purpose: 'One compact JSON object per line; the scored label plus the reasoning label.',
      emitter: 'buildAioPs2025GroundTruth',
      fields: [
        { name: 'uuid', type: T.str, required: true, source: 'FaultCase.caseId', notes: '' },
        { name: 'fault_category', type: T.str, required: true, source: 'AIOPS2025_CATEGORY[normalizeFaultType(type)] ?? fault.category', notes: 'The challenge vocabulary unioned with the IR FaultCategory, because an unmapped type carries the IR value through. Declared as AIOPS2025_CATEGORIES: network | stress | node | pod | jvm | dns | misconfiguration | erroneous-change | io | resource | runtime | middleware | code | config | dependency | unknown.' },
        { name: 'fault_type', type: T.str, required: true, source: 'FaultCase.fault.type', notes: 'Raw fault type.' },
        { name: 'instance_type', type: T.str, required: true, source: 'instanceTypeOf(Entity.kind)', notes: 'service | pod | node. Declared as AIOPS2025_INSTANCE_TYPES. The projection collapses nine IR entity kinds onto the three: pod and container emit pod, node and host emit node, and service, db, mq, cluster and external all emit service (the default arm of instanceTypeOf). A db therefore reaches the artefact as a service -- a lossy projection, stated here because the field alone does not show it.' },
        { name: 'service', type: T.str, required: true, source: 'GroundTruth.rootCauseComponent', notes: '' },
        { name: 'instance', type: T.str, required: true, source: 'Entity.name ?? rootCauseComponent', notes: '' },
        { name: 'source', type: T.str, required: false, source: "fault.parameters['source']", notes: 'Emitted only when present and a string.' },
        { name: 'destination', type: T.str, required: false, source: "fault.parameters['destination']", notes: '' },
        { name: 'start_time', type: T.str, required: true, source: 'FaultCase.window.start', notes: '' },
        { name: 'end_time', type: T.str, required: true, source: 'FaultCase.window.end', notes: '' },
        { name: 'key_observations.log[]', type: T.arr, required: true, source: "rootCauseIndicators where type='log'", notes: 'Each element is { ref, description }.' },
        { name: 'key_observations.metric[]', type: T.arr, required: true, source: "rootCauseIndicators where type='metric'", notes: '' },
        { name: 'key_observations.trace[]', type: T.arr, required: true, source: "rootCauseIndicators where type='trace'", notes: '' },
        { name: 'key_metrics[]', type: 'string[]', required: true, source: "metric indicators -> ref", notes: 'Flat list of metric refs; duplicates key_observations.metric.' },
        { name: 'fault_description', type: T.str, required: true, source: 'GroundTruth.rootCauseReason', notes: '' },
      ],
    },
  ],
};

/** Cloud-OpsBench. */
const cloudOpsBench = {
  id: 'cloud-opsbench',
  name: 'Cloud-OpsBench',
  // The paper's own author block: six of its seven authors state this institution, the seventh
  // states Sun Yat-sen University, and the quote lives in
  // `golden-master/cloud-opsbench-evaluator.json` under `paper.affiliation`. The field held
  // `arXiv 2603.00468` until v3.67 -- the paper's address, standing in for its author -- and was
  // `null` from then until v3.190, when the author block was read.
  vendor: 'The Chinese University of Hong Kong',
  venue: 'arXiv preprint',
  reference: 'arXiv 2603.00468',
  contractConstant: 'CLOUD_OPSBENCH_CONTRACT_VERSION',
  emitter: 'src/export/cloudopsbench.ts',
  modalities: ['M', 'L', 'T', 'Conf'],
  cliTarget: 'cloud-opsbench',
  cliSuffix: '',
  extraRows: [],
  tagline: 'Agentic State-Snapshot benchmark with an outcome ground-truth triple.',
  summary:
    'Each case is an agent-facing State Snapshot (tool cache, k8s states, logs, metrics, trimmed source). ' +
    'The scored artefact is `metadata.json`, whose `result` triple is ' +
    '⟨Stage, Component, Root Cause⟩ = ⟨fault_taxonomy, fault_object, root_cause⟩.',
  timezone: 'Not applicable - metadata.json carries no timestamps.',
  scoringNote: '`checkCloudOpsBenchStructure` verifies at least one case exists and the metadata shape (namespace, query, difficulty, result triple). `difficulty` and `fault_taxonomy` are also checked against their vocabularies rather than against `typeof` alone, and `difficulty_floor` against the same vocabulary where it is present -- present-or-absent is a statement about provenance, not about validity.',
  boundaries: [
    '`tool_cache.json`, `k8s_states.json` and `code/` require a live Kubernetes snapshot and are not produced from a static IR.',
    '`process-label/` and `golden-trajectory/` require expert annotation and are out of scope.',
    'The lifecycle-stage taxonomy is a documented best-effort projection of the IR mechanism categories.',
  ],
  files: [
    {
      path: 'cases/{caseId}/metadata.json',
      format: 'json',
      purpose: 'Fault label, namespace, query and the outcome ground truth.',
      emitter: 'buildCloudOpsBenchMetadata',
      fields: [
        { name: 'namespace', type: T.str, required: true, source: 'FaultCase.system', notes: 'The k8s namespace / system under test.' },
        { name: 'query', type: T.str, required: true, source: 'FaultCase.query ?? GroundTruth.rootCauseReason', notes: '' },
        { name: 'difficulty', type: T.str, required: true, source: 'difficultyFor(FaultCase.difficulty)', notes: 'L1->easy, L2->medium, L3/L4->hard, unset->the higher of medium and the floor (finding 723). Declared as DIFFICULTIES, shared with itbench\'s scenario_complexity. The level the case *claims*: a judgement, which `fault.difficultyNote` defends when it exceeds the floor.' },
        { name: 'difficulty_floor', type: T.str, required: true, source: 'difficultyFor(difficultyFloor({ case, graph }))', notes: 'easy | medium | hard. The level the case\'s own chain and breadth support at the least, in the same vocabulary as `difficulty`; both words come from `projectDifficulty`, so the pair is one projection rather than two. This key is an extension to the upstream contract: `checkCloudOpsBenchStructure` validates it where it is present and never demands it, because a `metadata.json` the benchmark itself produced carries none.' },
        { name: 'result.fault_taxonomy', type: T.str, required: true, source: 'TAXONOMY_BY_CATEGORY[fault.category]', notes: 'Performance_Fault | Infrastructure_Fault | Runtime_Fault | Service_Routing_Fault | Application_Code_Defect | Startup_Fault | Admission_Fault | Scheduling_Fault. Declared as CLOUD_OPSBENCH_TAXONOMIES, the projection table\'s image; the eight words are the eight the corpus writes, one per IR category (finding 797).' },
        { name: 'result.fault_object', type: T.str, required: true, source: 'GroundTruth.rootCauseComponent', notes: 'The scored component.' },
        { name: 'result.root_cause', type: T.str, required: true, source: 'normalizeFaultType(fault.type).replace(/-/g, "_")', notes: 'snake_case root-cause token, e.g. `cpu_stress`.' },
      ],
    },
  ],
};

/** ITBench (IBM Research). */
const itbench = {
  id: 'itbench',
  name: 'ITBench (SRE Diagnosis)',
  vendor: 'IBM Research',
  venue: 'arXiv preprint',
  reference: 'arXiv 2502.05352',
  contractConstant: 'ITBENCH_CONTRACT_VERSION',
  emitter: 'src/export/itbench.ts',
  modalities: ['M', 'L', 'T', 'E', 'CD'],
  cliTarget: 'itbench',
  cliSuffix: '',
  extraRows: [['Persona', '`SRE` only (CISO and FinOps are out of scope)']],
  tagline: 'Scenario specification with a diagnosis ground truth: entities, propagation chain, fault conditions.',
  summary:
    'ITBench evaluates agents on live IT automation tasks. For the SRE Diagnosis task the ground truth ' +
    'records the entities in the propagation chain, the chain itself and the fault conditions - a ' +
    'one-to-one match with the IR GroundTruth triple.',
  timezone: 'Not applicable - scenario.json carries no timestamps.',
  scoringNote: '`checkItBenchStructure` verifies at least one scenario exists and the scenario shape (name, description, domain, class, complexity, groundtruth). `scenario_domain`, `scenario_class` and `scenario_complexity` are also checked against their vocabularies rather than against `typeof` alone, and `scenario_complexity_floor` against the same vocabulary where it is present.',
  boundaries: [
    'Only the SRE persona is targeted (`scenario_domain = "SRE"`); CISO and FinOps are out of scope.',
    'The ITBench-Lite snapshot body (alerts/, metrics/, k8s_events_raw.tsv, otel_logs_raw.tsv, ...) is a frozen cluster snapshot and is not produced from a static IR.',
    'Scenario classes are a best-effort projection of IR fault categories; the precise fault type is preserved inside the ground truth.',
  ],
  files: [
    {
      path: 'scenarios/{caseId}/scenario.json',
      format: 'json',
      purpose: 'Scenario specification plus the diagnosis ground truth.',
      emitter: 'buildItBenchScenarioSpec',
      fields: [
        { name: 'scenario_name', type: T.str, required: true, source: 'FaultCase.caseId', notes: '' },
        { name: 'scenario_description', type: T.str, required: true, source: 'FaultCase.query ?? GroundTruth.rootCauseReason', notes: '' },
        { name: 'scenario_domain', type: T.str, required: true, source: 'constant "SRE"', notes: 'Only the SRE persona is targeted; CISO and FinOps are real ITBench personas this converter does not emit. Declared as ITBENCH_SCENARIO_DOMAINS.' },
        { name: 'scenario_class', type: T.str, required: true, source: 'CLASS_BY_CATEGORY[fault.category]', notes: 'HighCPU | NetworkPartition | CrashLoopBackOff | ServiceDegradation | CorruptImage | Misconfiguration | DependencyFailure | Unknown. Declared as ITBENCH_SCENARIO_CLASSES, the projection table\'s deduplicated image.' },
        { name: 'scenario_complexity', type: T.str, required: true, source: 'difficultyFor(FaultCase.difficulty)', notes: 'easy | medium | hard. Declared as DIFFICULTIES, shared with cloud-opsbench\'s difficulty -- one rule, two field names. The level the case *claims*.' },
        { name: 'scenario_complexity_floor', type: T.str, required: true, source: 'difficultyFor(difficultyFloor({ case, graph }))', notes: 'easy | medium | hard. The level the case\'s own chain and breadth support at the least, projected from `projectDifficulty` beside the claim -- the same pair cloud-opsbench publishes as `difficulty`/`difficulty_floor`. An extension to the upstream contract, validated where present and never demanded.' },
        { name: 'scenario_groundtruth.parameters', type: T.obj, required: true, source: 'FaultCase.fault.parameters ?? {}', notes: 'The injection declaration a `configuration` condition\'s reference names. Beside `diagnosis` rather than inside it: the diagnosis block is the three facets the SRE evaluator reads.' },
        { name: 'scenario_groundtruth.diagnosis.entities[]', type: 'string[]', required: true, source: 'rootCauseEntityId + chain endpoints', notes: 'Deduplicated, root cause first.' },
        { name: 'scenario_groundtruth.diagnosis.fault_propagation_chain[]', type: T.arr, required: true, source: 'GroundTruth.causalChain', notes: '' },
        { name: '...chain[].step', type: T.num, required: true, source: 'CausalStep.step', notes: '' },
        { name: '...chain[].from_entity', type: T.str, required: true, source: 'CausalStep.fromEntityId', notes: '' },
        { name: '...chain[].to_entity', type: T.str, required: true, source: 'CausalStep.toEntityId', notes: '' },
        { name: '...chain[].mechanism', type: T.str, required: true, source: 'CausalStep.mechanism', notes: '' },
        { name: 'scenario_groundtruth.diagnosis.fault_conditions[]', type: T.arr, required: true, source: 'GroundTruth.evidenceCheckpoints', notes: '' },
        { name: '...fault_conditions[].checkpoint_id', type: T.str, required: true, source: 'EvidenceCheckpoint.checkpointId', notes: '' },
        { name: '...fault_conditions[].entity', type: T.str, required: true, source: 'EvidenceCheckpoint.entityRef', notes: '' },
        { name: '...fault_conditions[].signal_ref', type: T.str, required: false, source: 'assertSignalRef -- <entity name>|<signalRef>', notes: 'Omitted when the checkpoint is derived and names no single reading. `entity` beside it is the id, which is a different question and is why both are published.' },
        { name: '...fault_conditions[].comparator', type: T.str, required: true, source: 'EvidenceCheckpoint.comparator', notes: '' },
        { name: '...fault_conditions[].value', type: 'number | string', required: true, source: 'EvidenceCheckpoint.value', notes: '' },
        { name: '...fault_conditions[].unit', type: T.str, required: false, source: 'EvidenceCheckpoint.unit', notes: 'Omitted when absent.' },
        { name: '...fault_conditions[].description', type: T.str, required: true, source: 'EvidenceCheckpoint.description', notes: '' },
      ],
    },
  ],
};

export const FORMAT_SPECS = [openrca1, openrca2, rcaeval, rca100, aiops2025, cloudOpsBench, itbench];

export function specById(id) {
  const spec = FORMAT_SPECS.find((s) => s.id === id);
  if (spec === undefined) throw new Error(`unknown format id '${id}'`);
  return spec;
}
