# User guide

End-to-end walkthrough: from a non-standard enterprise export to a scored, contract-compliant
RCA benchmark set. Every block tagged `bash` below is a real command with real inputs living in
[`examples/order-prod/`](../examples/order-prod/), and `pnpm docs:check` runs all of them in order
from the repository root — so if one of them stops working, the build fails. Blocks tagged `text`
are illustrations that show a shape rather than a step, and say why they are not runnable.

| File | What it is |
| --- | --- |
| `metrics.csv` | the "enterprise export": offset-less timestamps, CMDB names, ratio-valued CPU |
| `records.json` | the same rows as JSON records (input to `transform`) |
| `rules.json` | three transform rules: time normalisation, CMDB alias mapping, ratio → percent |
| `draft.json` | a loose case draft (fault category deliberately omitted, to show inference) |
| `bundle.json` | the assembled IR bundle used by every example in the format docs |
| `proposal-draft.json` | a self-evolution proposal draft (HITL demo) |

> **Take it with you.** The same inputs ship as a downloadable pack on the
> [interactive site](https://agentix-e.github.io/rca-bench-factory/#/tutorial) — one
> byte-reproducible `rca-bench-factory-examples.tar.gz` with a `run.sh` that executes all
> eight steps and a `MANIFEST.json` of per-file SHA-256 digests. Extract it and run
> `sh run.sh` (needs `rca-bench` on `PATH`); no clone required.

## 0. Where this sits in the SDLC

`rca-bench-factory` is used in the **evaluation-engineering** phase — after an observability
stack exists, before an RCA model or agent is evaluated. It never runs in the production
request path.

| SDLC stage | Who | What they do |
| --- | --- | --- |
| Observability build-out | SRE / platform engineer | Expose metrics / logs / traces (any format) |
| **Benchmark authoring** | **ML / ops engineer, RCA researcher** | **ingest → transform → gate → export → score** |
| Benchmark verification | QA / evaluation owner | Golden Master + mutation suite; sign off |
| RCA agent training / eval | RCA model developer | Consume the emitted dataset |

You do **not** need OpenTelemetry. OTel is an accelerator (T1), not a prerequisite —
flat files (T3) and LLM-assisted custom formats (T6) are first-class paths.

## 1. Ingest a flat file

```bash
node packages/cli/dist/main.js source \
  --path examples/order-prod/metrics.csv \
  --signal-kind metric \
  --assume-offset-minutes 480
```

Column names are auto-detected (`ts` → timestamp, `svc` → service, `kpi_name` → metric name,
`value` → metric value). The offset flag is mandatory here because the source timestamps
carry **no** UTC offset — without it the row is quarantined rather than guessed.

```json
{
  "irVersion": "2.0",
  "resource": { "service.name": "order-pod-1" },
  "timestamp": "2026-09-06T00:00:00.000Z",
  "rawOffsetMinutes": 480,
  "signal": "metric",
  "payload": { "kind": "metric", "name": "cpu_usage", "value": 0.2 }
}
```

`08:00:00` local (UTC+8) became `00:00:00.000Z` canonical UTC, and the assumed offset is
preserved in `rawOffsetMinutes` so the provenance is auditable.

> **Invariant:** every non-empty source record is either a signal or a quarantine entry.
> Nothing is silently dropped.

## 2. Transform (when the source needs real work)

Use `transform` when values need normalising before they can become IR — unit conversion,
CMDB aliasing, template extraction, or a restricted arithmetic expression.

```bash
node packages/cli/dist/main.js transform \
  --input examples/order-prod/records.json \
  --rules examples/order-prod/rules.json
```

```json
{
  "recordId": "row-0",
  "record": {
    "ts": "2026-09-06T08:00:00",
    "svc": "order-pod-1",
    "kpi_name": "cpu_usage",
    "value": 0.2,
    "ts_utc": "2026-09-06T00:00:00.000Z",
    "ts_offset_minutes": 480,
    "service_name": "order",
    "value_pct": 20
  },
  "provenance": {
    "ts_utc": { "source": "derived", "ruleId": "t-normalize" },
    "service_name": { "source": "derived", "ruleId": "t-cmdb-alias" },
    "value_pct": { "source": "derived", "ruleId": "t-ratio-to-percent" }
  }
}
```

Three things happened: the timestamp was normalised, the CMDB name was mapped to the APM
service name, and the ratio `0.2` became the percentage `20` through a **dimension-checked**
unit conversion (`1` → `%`). Each derived field carries the rule that produced it.

The seven strategies are `time`, `unit`, `map`, `regex`, `template`, `lookup` and `expr`
(`expr` is a restricted parser — no property access, no function calls, no I/O).
The engine guarantees `inputCount === outputCount + quarantineCount`.

## 3. Assemble a bundle

`case` turns a loose draft into a validated `IrBundle`: it normalises the fault type,
**infers the fault category when absent**, and schema-checks the result.

```bash
node packages/cli/dist/main.js case --input examples/order-prod/draft.json --output ./bundle.json
```

The draft's `fault` block is just `{"type": "cpu", "injectionMethod": "chaos-mesh", …}`;
the assembled case comes back with `"category": "resource"`. Nothing else is invented.

## 4. Run the quality gates

```bash
node packages/cli/dist/main.js gate --input examples/order-prod/bundle.json --target rca100
```

| Gate | Verdict | What it checks |
| --- | --- | --- |
| G1 structural | passed | required signal kinds for the target; a natural-language query is present |
| G2 semantic | passed | every reference resolves; causal hops exist in the topology (BFS) |
| G3 validity | passed | the anomaly is statistically real (Z ≥ 2.0 sustained for 3 samples); `check-fault-cases` prints the margin between that line and the corpus's weakest case |
| G4 solvability | **failed** | baseline locators must rank the root cause within top-K |
| G5 anti-pollution | passed | the task text does not leak the answer key, and no two cases in the set are one incident written twice |

The demo bundle is deliberately tiny (2 entities, one metric), so G4 cannot demonstrate
top-K solvability and the case is **quarantined**, not rejected:

```json
{ "code": "UNSOLVABLE_CASE", "message": "only 0 baseline(s) locate the root cause within top-K", "fieldPath": "case-001" }
```

`finalStatus` is `quarantined`: export is still possible, but the case is flagged for human
review (checkpoint **H5**). A rejected case, by contrast, is never admitted.

## 5. Export to a target contract

```bash
node packages/cli/dist/main.js export --target rca100 \
  --input examples/order-prod/bundle.json --out-dir ./out
```

Nine target ids are available — `openrca-1.0`, `openrca-2.0`, `rcaeval` (with
`--suite RE1|RE2|RE3`), `rca100`, `aiops2025`, `cloud-opsbench`, `itbench`.
Every exporter returns `{ files, skipped }`; a case that cannot satisfy the contract is
reported in `skipped` **with a reason**, never silently repaired.

See [target-formats.md](target-formats.md) for the full field reference of each contract.

## 6. Score the export

```bash
node packages/cli/dist/main.js score --target rca100 --dir ./out
```

```json
{
  "target": "rca100",
  "passed": true,
  "score": 100,
  "structure": {
    "target": "rca100",
    "passed": true,
    "checks": [
      { "id": "case-present", "passed": true, "detail": "found 1 case topology.json" },
      { "id": "case-files-complete", "passed": true, "detail": "all 1 case(s) complete" },
      { "id": "topology-shape", "passed": true, "detail": "entities (non-empty) and edges arrays with consistent stats" },
      { "id": "entity-refs-resolve", "passed": true, "detail": "every entity_id resolves into the topology" },
      { "id": "root-cause-resolves", "passed": true, "detail": "every root-cause entity name resolves into the topology" },
      { "id": "gt-structure", "passed": true, "detail": "four-layer answer key (root_cause_entities/types + raw_ground_truth)" },
      { "id": "entity-types-in-vocabulary", "passed": true, "detail": "every entities[].type is one of 7 UModel words" },
      { "id": "edge-types-in-vocabulary", "passed": true, "detail": "every edges[].src_type and dst_type is one of 7 UModel words" },
      { "id": "entity-set-in-vocabulary", "passed": true, "detail": "every modality row with an entity_id carries one of 7 UModel words in entity_set" }
    ]
  },
  "terms": { "structure": { "passed": 9, "total": 9 } }
}
```

- **`terms` is the denominator.** `score` is a percentage over the checks *that target
  declares*, and the nine targets declare five different counts (14, 9, 8, 7 and 2). A
  `100` over nine checks and a `100` over two are different amounts of evidence, so every
  surface prints the number with its count — `describeScore(report)` renders the sentence
  the CLI docs, the HTML page and the site all show.
- **Without `--anchors`** every check has to pass for the structure term to carry any
  credit, so `score` takes exactly **two** values: `0` and `100`. `0-100` is the ceiling
  both terms are scaled onto, not a scale the structure half can move along.
- **With `--anchors '{"path":"sha256"}'`** it is the mean of the structure term and the
  Golden-Master checksum match rate — external grounding, not self-certification — and
  `terms.checksum` carries the file count that rate was computed over.
- Exit code `1` on failure, so CI can gate on it.

## 7. Render a report

```bash
node packages/cli/dist/main.js report --input examples/order-prod/bundle.json \
  --target rca100 --title "order-prod demo" --output report.html
```

The self-contained HTML page has four sections — observability coverage, entity graph
(with a reference-integrity verdict), quality gates (G1–G5) and the score. All user-controlled
strings are HTML-escaped.

## 8. Self-evolution with human-in-the-loop checkpoints

The engine **proposes**; it never mutates production rules or ground truth on its own.

```bash
node packages/cli/dist/main.js evolve propose --input examples/order-prod/proposal-draft.json
```

```json
{
  "id": "prop-001",
  "layer": "L1",
  "regression": { "baselineScore": 96, "candidateScore": 93, "passed": false },
  "baseVersion": "c9d3266",
  "status": "pending"
}
```

The candidate regressed, so `regression.passed` is `false` and the proposal stays `pending`
— three red lines are enforced as predicates, not conventions:

1. every change is diff-able and revertible (it carries a `baseVersion` plus before/after rules);
2. an unapproved proposal is never production-ready;
3. a failed or rejected proposal marks its affected cases **stale** for re-run
   (`evolve stale --cases '["case-001"]'`, optionally writing a `STALE.json`
   marker into each exported case directory with `--written written.json
   --out-dir ./out`).

An approved proposal takes effect through `evolve apply --input approved.json
--rules rules.json`: the changes are applied only while each `before` still
matches the current rule set, and the result is the next rule set.

Checkpoints — the authoritative list is `ACTION_TO_GATE` in
`packages/core/src/evolution/hitl.ts`:

| Gate | Guards | Actions routed to it |
| --- | --- | --- |
| **H1** | Cold-start rule | `cold-start-rule` |
| **H2** | Entity normalisation | `entity-normalization` |
| **H3** | Ground truth | `ground-truth` |
| **H4** | Rule and ground-truth evolution | `rule-evolution`, `gt-evolution` |
| **H5** | Quarantine arbitration | `quarantine-arbitration` |
| **H6** | Score anomaly | `score-anomaly` |

## Verification, not vibes

Four mechanisms turn "looks right" into evidence:

1. **Golden Master** — `golden-master/verify.mjs` re-runs the exporters against the
   self-contained fixture and diffs the result against committed anchors
   (`expected.json`), byte for byte. `fetch-and-verify.sh` runs that check and then
   prints how to repeat it against official data you download yourself; the script
   itself never touches the network. The factory ships **verification anchors**, not
   licensed corpus data.
2. **Mutation testing** — the `MT-01 … MT-18` suite corrupts a known-good case and asserts the
   gates intercept **100%** of mutations. A mutation that slips through means the *gates* are
   broken and must be fixed before any export is trusted.
3. **Official-metric regression** — `pnpm official:check` scores the shipped example against the
   metric of **every** target and fails the build if a score moves. This is the check that
   separates *well-formed* from *scorable*: an export can satisfy every structural rule and still
   earn 0.00 from the official scorer.
4. **Round trip** — `ingest` → `export` → `official` replays official dataset data through the IR
   and scores the result with the published metric. The three anchors above all start from a
   bundle *we* authored, so a shared misunderstanding between our exporter and our scorer would go
   unnoticed; this one starts from the dataset the benchmark itself ships.

   The shape of that round trip, using the published `rca-bench` binary against data you have
   downloaded yourself. This is an illustration, not a step you can run from this checkout — the
   `rca-bench` executable is the packaged artifact, and `./official-data` is the licensed corpus
   the factory does not ship:

   ```text
   rca-bench ingest --source ./official-data --target rcaeval --cases cases.json --output bundle.json
   rca-bench export --target rcaeval --suite RE2 --input bundle.json --out-dir ./roundtrip
   rca-bench official --target rcaeval-re2 --dir ./roundtrip
   # { "passed": true, "reports": [{ "oraclePerfect": true, "mutationsDegrade": true, … }] }
   ```

   See [cli-reference.md](cli-reference.md#rca-bench-ingest) for the case-descriptor format. Labels
   are supplied, never inferred — a reproduction scored against a guessed answer would prove
   nothing.

```bash
pnpm official:check
# PASS  openrca-1.0  …  PASS  itbench  ·  SKIP  rcaeval-re3
# Official-metric regression PASSED (8 targets scored, 1 skipped by contract)
```

Run it directly with `rca-bench official`. The first form below runs against the bundle this
walkthrough builds; the other two show the shape of the `--dir` and `--allow-empty-reason` flags
against directories the walkthrough does not create, so they are illustrations rather than steps:

```text
# score a whole bundle against all nine targets at once
node packages/cli/dist/main.js official --input examples/order-prod/bundle.json

# score one exported directory against its own official metric
node packages/cli/dist/main.js official --target openrca-1.0 --dir ./out/openrca-1.0

# record a contractual skip instead of silently passing
node packages/cli/dist/main.js official --target rcaeval-re3 --dir ./out/rcaeval-re3 \
  --allow-empty-reason 'the example is a resource fault and RE3 admits code-level faults only'
```

Each report carries three properties: `oraclePerfect` (a known-good export scores 1.0 under the
official metric), `mutationsDegrade` (the score falls once the export is corrupted) and
`unscoredFacetsInert` (a facet the official metric ignores cannot change the score). An empty
export is reported as `skipped` — and a skip without `--allow-empty-reason` fails.

## Library use

The CLI is a thin wrapper; everything is available as a library:

```ts
import {
  assembleBundle,
  describeScore,
  exportRca100,
  runAllGates,
  scoreExport,
  transformBatch,
} from '@agentix-e/rca-bench-factory-core';

const assembled = assembleBundle(draft);              // { ok: true, bundle } | { ok: false, error }
if (!assembled.ok) throw new Error(assembled.error);

const { files, skipped } = exportRca100(assembled.bundle);
const report = scoreExport('rca100', files);          // score + terms (9 of 9 checks) + per-check detail
const line = describeScore(report);                   // 'score 100 of 100 over 9 structure check(s)'
```

Note that exporters take the **bundle**, not `(case, signals)` — the topology and the
case-level signals are both needed to enforce reference integrity.

## Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Every record is quarantined at ingest | offset-less timestamps without `--assume-offset-minutes` | pass the source offset |
| `root-cause entity does not resolve into topology` | `rootCauseEntityId` is not in `graph.entities` | align the id, or add the name to `Entity.aliases` |
| G4 fails with `UNSOLVABLE_CASE` | too few candidate entities / no baseline signal | enrich the case, or accept quarantine under H5 |
| `answer-key-isolated` fails | the authored `query` quotes the root cause | keep the label in `groundTruth` only |
| Score is 0 or 100 and never anything between | no `--anchors`, so only the all-or-nothing structure term was scored | supply anchors, or read the failing check in `structure.checks` |
| `score: 100` for two targets, but one ran twice the checks | the denominators differ per target — five counts across nine | read `terms.structure` (or `describeScore`) rather than the percentage |
