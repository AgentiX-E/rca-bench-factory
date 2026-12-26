# User guide

`rca-bench-factory` turns telemetry you already have — metrics, logs, traces, Kubernetes
events, alerts — into **byte-exact datasets** for seven root-cause-analysis benchmarks
(OpenRCA 1.0/2.0, RCAEval RE1–RE3, RCA100, AIOps2025, Cloud-OpsBench and ITBench), proves
the result with quality gates, and scores it against each benchmark's published metric.

This is the single entry point for using the factory. It covers installation, the mental
model and vocabulary, a complete end-to-end walkthrough with real commands, task recipes
for every command, library usage, exit codes and troubleshooting, a documentation map and
a glossary.

## How to read this guide

- **If you installed the CLI**, type `rca-bench <command>` — every command in this guide
  exists on that binary.
- **If you are working in a checkout**, the executable blocks below spell the CLI as
  `node packages/cli/dist/main.js` so they run without a global install. They assume
  `pnpm install && pnpm build` has already run from the repository root.
- **Fence tags are a contract.** Blocks tagged `bash` are real commands with real inputs in
  [`examples/order-prod/`](../examples/order-prod/), and `pnpm docs:check` executes all of
  them in order from the repository root — if one stops working, the build fails. Blocks
  tagged `text` are illustrations: they show a command shape against data you supply
  (a live backend, licensed official corpora, or a file not in the repository) and are not
  run by the documentation gate. Blocks tagged `json` / `ts` show output and code shapes.

## Contents

1. [Install and verify](#1-install-and-verify)
2. [The mental model in 60 seconds](#2-the-mental-model-in-60-seconds)
3. [Quick start: choose your task](#3-quick-start-choose-your-task)
4. [Where this sits in the SDLC](#4-where-this-sits-in-the-sdlc)
5. [End-to-end walkthrough](#5-end-to-end-walkthrough)
6. [Task recipes and command map](#6-task-recipes-and-command-map)
7. [Verification, not vibes](#7-verification-not-vibes)
8. [Library use](#8-library-use)
9. [Exit codes, errors and troubleshooting](#9-exit-codes-errors-and-troubleshooting)
10. [Documentation map and getting help](#10-documentation-map-and-getting-help)
11. [Glossary](#11-glossary)

## 1. Install and verify

### Requirements

| Requirement | Notes |
| --- | --- |
| Node.js **>= 20** | Both packages are ESM-only (`"type": "module"`) and declare `engines.node >= 20` |
| npm (or another registry client) | Only to install the published packages |
| pnpm 10 | Only when working from a source checkout of this monorepo |
| OpenTelemetry | **Not required.** OTel is an accelerator, not a prerequisite; flat files and custom layouts are first-class paths |

No network access is needed for the walkthrough below. The official benchmark corpora are
licensed upstream data and are never redistributed in this repository.

### Install the CLI

```text
# Installs the `rca-bench` binary on your PATH
npm install --global @agentix-e/rca-bench-factory-cli@1.0.0

# Verify
rca-bench version
rca-bench --help
```

The first real release is `1.0.0`. The `0.0.0` versions on npm are name-reservation
placeholders that contain no code, so pin `@1.0.0` (or later) explicitly. The CLI depends
on the matching `@agentix-e/rca-bench-factory-core` version; npm installs it for you.

### Install the library

```text
npm install @agentix-e/rca-bench-factory-core@1.0.0
```

The package is ESM-only and ships its TypeScript declarations (`dist/index.d.ts`). Use it
from Node.js ESM projects or any bundler; see [Library use](#8-library-use).

### Run from a source checkout (this guide's executable blocks)

```text
pnpm install
pnpm build
node packages/cli/dist/main.js --help
```

The rest of this guide can be followed from a built checkout. The next block is executable
here and is what `pnpm docs:check` verifies first:

```bash
node packages/cli/dist/main.js version
```

It prints `1.0.0`. If you have the global CLI installed, you can replace every
`node packages/cli/dist/main.js` in this guide with `rca-bench`.

### The example inputs

Every executable step below consumes files in
[`examples/order-prod/`](../examples/order-prod/), a small fictional order-service export:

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

## 2. The mental model in 60 seconds

```text
  raw telemetry           normalized signals            validated bundle             dataset
 (CSV, JSONL, OTLP,   ->   (signals + quarantine)   ->   (graph + case + signals,    ->   (target files)
  Prometheus, Jaeger…)         ^                        schema-checked)                    |
                               |                                                            v
                        source / transform / case                                   gate -> export -> score
```

1. **Ingest** telemetry into IR signals (`source` for flat files, `pull` for live T2
   backends, `ingest` for official benchmark slices). Every non-empty record becomes either
   a signal or a quarantine entry — nothing is silently dropped.
2. **Transform** values when the source needs work (`transform`: time, unit, map, regex,
   template, lookup, expr), with `inputCount === outputCount + quarantineCount`.
3. **Assemble** a draft plus signals into a validated `IrBundle` (`case`). The bundle is
   the single input to everything downstream: gates, exporters, reports and the library.
4. **Gate** the bundle (`gate`: G1–G5) against the target contract. Each case is
   `admitted`, `quarantined` (needs human review, H5) or `rejected`.
5. **Export** an admitted or quarantined bundle to the target layout (`export`). A case
   that cannot be represented is reported in `skipped` with a reason.
6. **Score** the exported bytes (`score` for the field contract, `official` for the
   benchmark's published metric) and render evidence (`report`, `dashboard`).

The command table in [section 6](#6-task-recipes-and-command-map) maps each job to the
command that does it; the [glossary](#11-glossary) defines every term used above.

## 3. Quick start: choose your task

| I want to… | Start with | Details |
| --- | --- | --- |
| Follow one complete pipeline with real data | [Walkthrough](#5-end-to-end-walkthrough) | 8 executable steps from CSV to report |
| Export a bundle to a benchmark layout | `rca-bench export --target …` | [Export targets](#62-choose-an-export-target) |
| Check an exported dataset against the field contract | `rca-bench score --target … --dir …` | [Walkthrough step 5.6](#56-score-the-export) |
| Prove an export is *scorable* by the benchmark's own metric | `rca-bench official --input bundle.json` | [Verification](#7-verification-not-vibes) |
| Pull metrics/logs/traces from a live backend | `rca-bench pull --backend …` | [Pull from a live backend](#65-pull-from-a-live-backend-t2) |
| Round-trip official benchmark data | `rca-bench ingest` → `export` → `official` | [Official round trip](#66-round-trip-official-benchmark-data) |
| Render an HTML report from a bundle | `rca-bench report --input bundle.json` | [Review surfaces](#67-render-reports-and-review-workbenches) |
| Review rule changes, annotations or HITL timings | `mapping`, `annotation`, `hitl-budget`, `dashboard` | [Review surfaces](#67-render-reports-and-review-workbenches) |
| Use the API from TypeScript/JavaScript | `import … from '@agentix-e/rca-bench-factory-core'` | [Library use](#8-library-use) |
| Diagnose an error or unexpected result | — | [Exit codes and troubleshooting](#9-exit-codes-errors-and-troubleshooting) |

## 4. Where this sits in the SDLC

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

## 5. End-to-end walkthrough

Follow these eight steps from the repository root in order. Each step writes or reads the
path named in its command; step 5.3 writes `./bundle.json`, step 5.5 writes `./out/`, and
step 5.7 writes `./report.html`.

### 5.1 Ingest a flat file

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

### 5.2 Transform (when the source needs real work)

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

### 5.3 Assemble a bundle

`case` turns a loose draft into a validated `IrBundle`: it normalises the fault type,
**infers the fault category when absent**, and schema-checks the result.

```bash
node packages/cli/dist/main.js case --input examples/order-prod/draft.json --output ./bundle.json
```

The draft's `fault` block is just `{"type": "cpu", "injectionMethod": "chaos-mesh", …}`;
the assembled case comes back with `"category": "resource"`. Nothing else is invented.

### 5.4 Run the quality gates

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

### 5.5 Export to a target contract

```bash
node packages/cli/dist/main.js export --target rca100 \
  --input examples/order-prod/bundle.json --out-dir ./out
```

Nine target ids are available — `openrca-1.0`, `openrca-2.0`, `rcaeval` (with
`--suite RE1|RE2|RE3`), `rca100`, `aiops2025`, `cloud-opsbench`, `itbench`.
Every exporter returns `{ files, skipped }`; a case that cannot satisfy the contract is
reported in `skipped` **with a reason**, never silently repaired.

See [target-formats.md](target-formats.md) for the full field reference of each contract
and section [6.2](#62-choose-an-export-target) below for the command per target.

### 5.6 Score the export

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

### 5.7 Render a report

```bash
node packages/cli/dist/main.js report --input examples/order-prod/bundle.json \
  --target rca100 --title "order-prod demo" --output report.html
```

The self-contained HTML page has four sections — observability coverage, entity graph
(with a reference-integrity verdict), quality gates (G1–G5) and the score. All user-controlled
strings are HTML-escaped.

### 5.8 Self-evolution with human-in-the-loop checkpoints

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

## 6. Task recipes and command map

### 6.1 Command map

Every command supports `--help` (`rca-bench <command> --help` or `rca-bench help <command>`).
The complete flag reference for each command is in
[cli-reference.md](cli-reference.md); this table is the map from a task to the command.

| Command | Use it when | Example input | Full reference |
| --- | --- | --- | --- |
| `pull` | Telemetry lives in a live T2 backend (Prometheus, Jaeger, Loki, Elasticsearch, ClickHouse, Kubernetes) | backend URL plus backend-specific flags | [`rca-bench pull`](cli-reference.md#rca-bench-pull) |
| `source` | You have a flat CSV/TSV/JSONL/JSON export | `metrics.csv` | [`rca-bench source`](cli-reference.md#rca-bench-source) |
| `transform` | Values need time/unit/map/regex/template/lookup/expr rules applied | `records.json` + `rules.json` | [`rca-bench transform`](cli-reference.md#rca-bench-transform) |
| `case` | A loose draft must become a validated IR bundle | `draft.json` | [`rca-bench case`](cli-reference.md#rca-bench-case) |
| `gate` | Decide whether a bundle is admissible for a target | `bundle.json` + `--target` | [`rca-bench gate`](cli-reference.md#rca-bench-gate) |
| `export` | Write the target's files from a bundle | `bundle.json` + `--target` | [`rca-bench export`](cli-reference.md#rca-bench-export) |
| `score` | Check exported bytes against a field contract | exported directory | [`rca-bench score`](cli-reference.md#rca-bench-score) |
| `official` | Run the target's published metric (oracle + mutations) | `bundle.json` or exported directory | [`rca-bench official`](cli-reference.md#rca-bench-official) |
| `ingest` | Build a bundle from an official benchmark slice | corpus directory + `cases.json` | [`rca-bench ingest`](cli-reference.md#rca-bench-ingest) |
| `report` | Produce a self-contained HTML case report | `bundle.json` | [`rca-bench report`](cli-reference.md#rca-bench-report) |
| `dashboard` | Summarise a recorded gate history | gate history JSON array | [`rca-bench dashboard`](cli-reference.md#rca-bench-dashboard) |
| `hitl-budget` | Check human-review timings against the person-day budget | timings JSON array | [`rca-bench hitl-budget`](cli-reference.md#rca-bench-hitl-budget) |
| `mapping` | Review a cold-start rule diff with sample previews (H1) | before/after rules + samples | [`rca-bench mapping`](cli-reference.md#rca-bench-mapping) |
| `annotation` | Review a ground-truth annotation workbench (H3) | annotation document | [`rca-bench annotation`](cli-reference.md#rca-bench-annotation) |
| `pack` | Package a directory into a reproducible `tar.gz` + manifest | any directory | [`rca-bench pack`](cli-reference.md#rca-bench-pack) |
| `evolve` | Propose, approve, reject, apply or roll back a governed change | proposal draft / approved proposal | [`rca-bench evolve`](cli-reference.md#rca-bench-evolve) |
| `help`, `version` | Print usage or the semantic version | — | [Getting help](cli-reference.md#getting-help) |

### 6.2 Choose an export target

`export` takes the bundle and the target id. The RCAEval target also takes a suite; every
other target takes only the flags shown. The target's field reference describes what each
file means.

| Goal | `--target` | Extra flag | Field reference |
| --- | --- | --- | --- |
| OpenRCA 1.0 (`query.csv` / `record.csv` / telemetry tree) | `openrca-1.0` | — | [OpenRCA 1.0](targets/openrca-1.0.md) |
| OpenRCA 2.0 (PAVE `causal_path.json`) | `openrca-2.0` | — | [OpenRCA 2.0](targets/openrca-2.0.md) |
| RCAEval RE1 (metric-only) | `rcaeval` | `--suite RE1` | [RCAEval](targets/rcaeval.md) |
| RCAEval RE2 (multi-source) | `rcaeval` | `--suite RE2` | [RCAEval](targets/rcaeval.md) |
| RCAEval RE3 (code-level) | `rcaeval` | `--suite RE3` | [RCAEval](targets/rcaeval.md) |
| RCA100 / AgenticOpsEval | `rca100` | — | [RCA100](targets/rca100.md) |
| AIOps2025 | `aiops2025` | — | [AIOps2025](targets/aiops2025.md) |
| Cloud-OpsBench | `cloud-opsbench` | — | [Cloud-OpsBench](targets/cloud-opsbench.md) |
| ITBench | `itbench` | — | [ITBench](targets/itbench.md) |

For example, to export the walkthrough bundle to each layout (illustrative; the
walkthrough only creates `./out` for RCA100):

```text
rca-bench export --target openrca-1.0 --input bundle.json --out-dir ./out/openrca-1.0
rca-bench export --target openrca-2.0 --input bundle.json --out-dir ./out/openrca-2.0
rca-bench export --target rcaeval --suite RE2 --input bundle.json --out-dir ./out/rcaeval-re2
rca-bench export --target rca100 --input bundle.json --out-dir ./out/rca100
rca-bench export --target aiops2025 --input bundle.json --out-dir ./out/aiops2025
rca-bench export --target cloud-opsbench --input bundle.json --out-dir ./out/cloud-opsbench
rca-bench export --target itbench --input bundle.json --out-dir ./out/itbench
```

The export is refused with exit code 1 when the graph is internally inconsistent (for
example an edge naming an entity the bundle never declares), and per-case skips are
printed on stderr with the case id and reason. Nothing is repaired or dropped silently.

### 6.3 Score and official-metric checks

`score` checks the exported bytes against the field contract (structure, plus optional
SHA-256 anchors). `official` runs the benchmark's **published metric** against the export:
an oracle check, a mutation grid and unscored-facet checks. This is the difference between
"well-formed" and "scorable". See [section 5.6](#56-score-the-export) for the score
report and [section 7](#7-verification-not-vibes) for the official-metric mechanism.

```text
# Score one exported directory against its own contract
rca-bench score --target rca100 --dir ./out/rca100

# Run the published metric over a whole bundle (all nine score targets)
rca-bench official --input bundle.json

# Run the published metric on an exported directory
rca-bench official --target openrca-1.0 --dir ./out/openrca-1.0

# Record why an empty dataset is legitimate for a target instead of silently passing
rca-bench official --target rcaeval-re3 --dir ./out/rcaeval-re3 \
  --allow-empty-reason 'the example is a resource fault and RE3 admits code-level faults only'
```

### 6.4 Choose the extraction path: flat file vs T2 vs official slice

| Source | Command | Notes |
| --- | --- | --- |
| CSV/TSV/JSONL/JSON file with any column names | `source` | Auto-detects columns; pass `--assume-offset-minutes` when timestamps carry no zone |
| Live Prometheus/Jaeger/Loki/Elasticsearch/ClickHouse/Kubernetes | `pull` | Backend decides which flags are legal; see the backend table in [cli-reference](cli-reference.md#rca-bench-pull) |
| An official benchmark corpus slice you already downloaded | `ingest` | `--source` directory + `--target` + `--cases cases.json`; labels are supplied, never inferred |
| OTLP JSON export | `source` (JSON) or library ingest | OTLP JSON metrics/logs/traces are supported |

### 6.5 Pull from a live backend (T2)

`pull` reads live telemetry through a backend-specific query and writes signals plus
quarantine to JSON. The required flags differ per backend; the authoritative table is in
[`rca-bench pull`](cli-reference.md#rca-bench-pull). A Prometheus example:

```text
rca-bench pull --backend prometheus --base-url http://127.0.0.1:9090 \
  --query 'rate(http_requests_total[5m])' --start 1700000000 --end 1700000060 \
  --step 15s --service-label service --output signals.json
```

`--start` / `--end` accept epoch seconds or ISO-8601. Rejected records are named on stderr;
warnings (timeouts, partial pages, shards lost) are reported rather than hidden. Exit code
is `0` when the backend answered, even with quarantined records, and `1` when the request
could not be answered at all.

### 6.6 Round-trip official benchmark data

The official round trip starts from data the benchmark ships, not from a bundle we
authored, and scores the replay with the published metric. It needs the licensed corpus
downloaded outside the repository and a case-descriptor file (`cases.json`); labels are
supplied, never inferred. This is an illustration, not a step runnable from a clean
checkout:

```text
rca-bench ingest --source ./official-data --target rcaeval --cases cases.json --output bundle.json
rca-bench export --target rcaeval --suite RE2 --input bundle.json --out-dir ./roundtrip
rca-bench official --target rcaeval-re2 --dir ./roundtrip
```

The case-descriptor format and every flag are in
[`rca-bench ingest`](cli-reference.md#rca-bench-ingest). A reproduction scored against a
guessed answer would prove nothing, which is why the labels come from `cases.json`.

### 6.7 Render reports and review workbenches

All renderers write a self-contained HTML page (or JSON for `hitl-budget`) and HTML-escape
every value that came from input data.

| Command | Input | What it renders |
| --- | --- | --- |
| `report` | `bundle.json` | Coverage, entity graph, G1–G5 gates and score for one bundle |
| `dashboard` | gate history JSON array | Pass-rate drift, quarantine reasons and blocked cases |
| `mapping` | before/after rules + samples | Rule diff, sample preview and batch-approval preview (H1) |
| `annotation` | annotation document | Timeline, causal chain, checkpoints and inter-annotator kappa (H3) |
| `hitl-budget` | timing sessions JSON array | Person-days per 1,000 cases per checkpoint against the accepted range |
| `pack` | any directory | Byte-reproducible `tar.gz` with a SHA-256 `MANIFEST.json` |

```text
rca-bench dashboard --input history.json --title "Gate dashboard" --output dashboard.html
rca-bench mapping --before old-rules.json --after new-rules.json --samples samples.json --output mapping.html
rca-bench annotation --input annotation.json --output annotation.html
rca-bench hitl-budget --input timings.json --output budget.json
rca-bench pack --input ./dataset --output dataset.tar.gz --prefix dataset
```

## 7. Verification, not vibes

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

## 8. Library use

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
case-level signals are both needed to enforce reference integrity. The package ships
ESM-only builds with TypeScript declarations; the data model and module map are in
[data-model.md](data-model.md) and [architecture.md](architecture.md).

## 9. Exit codes, errors and troubleshooting

### Exit codes

| Code | Meaning |
| --- | --- |
| `0` | Success |
| `1` | Invocation or data error (bad flag, missing file, invalid bundle, failing score, malformed input) |

### Reading errors and warnings

- **Errors** are printed on stderr with the offending field, path or flag and exit `1`;
  nothing is written when the input is refused.
- **Warnings** report something that was quarantined or skipped (for example
  `warning: 1 of 2 case(s) skipped`). They do not change a successful exit code, but a
  smaller dataset is never silent.
- `export` refuses an internally inconsistent **graph** outright, while a case-level
  defect is skipped per case and named.
- `official` fails an empty export unless `--allow-empty-reason` states why that is
  legitimate for the dataset.

### Troubleshooting

| Symptom | Cause | Fix |
| --- | --- | --- |
| Every record is quarantined at ingest | offset-less timestamps without `--assume-offset-minutes` | pass the source offset |
| `root-cause entity does not resolve into topology` | `rootCauseEntityId` is not in `graph.entities` | align the id, or add the name to `Entity.aliases` |
| G4 fails with `UNSOLVABLE_CASE` | too few candidate entities / no baseline signal | enrich the case, or accept quarantine under H5 |
| `answer-key-isolated` fails | the authored `query` quotes the root cause | keep the label in `groundTruth` only |
| `error: bundle is not exportable: DANGLING_EDGE_REF …` | an edge names an entity the bundle does not declare | fix `graph.entities` or the edge; run `gate` to list every violation |
| `warning: N of M case(s) skipped` | a case cannot be represented in that target | read the printed per-case reason; enrich the case or accept the smaller export |
| An empty export was reported as `skipped` | the exporter produced no cases for the target | supply data, or pass `--allow-empty-reason` with the contractual reason |
| `score: 100` for two targets, but one ran twice the checks | the denominators differ per target — five counts across nine | read `terms.structure` (or `describeScore`) rather than the percentage |
| Score is 0 or 100 and never anything between | no `--anchors`, so only the all-or-nothing structure term was scored | supply anchors, or read the failing check in `structure.checks` |
| `proposal '…' is already approved; a HITL decision is final` | an `approve`/`reject` was attempted twice or reversed | submit a new proposal to supersede it; decisions are not rewritten |
| `unknown command '…'` | a command name typo | run `rca-bench --help` or `rca-bench help <command>` |
| `ERR_MODULE_NOT_FOUND` after installing the core package | Node.js older than 20, or the package was installed with an incomplete dependency set | use Node.js >= 20 and install `@agentix-e/rca-bench-factory-core` through npm |
| A relative input path is not found | commands resolve paths against the current directory | run from the directory that contains the file, or pass an absolute path |

## 10. Documentation map and getting help

| Document | What it answers |
| --- | --- |
| [Architecture](architecture.md) | High-level design, pipeline layers, module map, LLM rule-generation flow |
| [Data model](data-model.md) | The four-layer IR and its invariants |
| [Target formats](target-formats.md) | Index and cross-format field comparison; one field reference per contract in [`docs/targets/`](targets/) |
| [CLI reference](cli-reference.md) | Every command, every flag, error messages and exit codes |
| [Release](release.md) | npm packages, trusted publishing, version policy and release procedure |
| [Acceptance](acceptance.md) | Acceptance layers, mutation matrix, Golden Master and Definition of Done |
| [Progress](progress.md) / [Audit](audit.md) | Measured status and the per-pass findings with evidence |
| [Contributing](../CONTRIBUTING.md) | Workflow, TDD, coverage rules and commit conventions |

- **Questions and bug reports:** open an issue at
  <https://github.com/AgentiX-E/rca-bench-factory/issues>. Include the output of
  `rca-bench version`, the command you ran, a minimal input shape (not licensed corpus
  data) and the full error message.
- **Interactive tutorial:** the [project site](https://agentix-e.github.io/rca-bench-factory/)
  has a format explorer, the IR model, the gate list, an eight-step tutorial and the
  downloadable example pack.
- **Licensing and data:** code is Apache-2.0; the IR schema and field contracts are
  CC BY 4.0; upstream benchmark data is never redistributed (see
  [THIRD-PARTY-NOTICES.md](../THIRD-PARTY-NOTICES.md)).

## 11. Glossary

| Term | Meaning |
| --- | --- |
| **IR signal** | One normalized observation (`irVersion`, resource, UTC timestamp, `signal` kind and payload) emitted by ingest or `pull`. |
| **Quarantine** | A source record that could not become a signal (or a case that failed a gate), kept with a reason instead of being dropped. |
| **Transform rule** | A declarative rule using one of seven strategies (`time`, `unit`, `map`, `regex`, `template`, `lookup`, `expr`). |
| **Draft** | Loose authoring input (`graph`, `case`, `signals`) before schema validation; fault category may be omitted and is inferred. |
| **Bundle (`IrBundle`)** | The validated four-layer IR (telemetry signals, entity graph, fault cases, quality-gate report) that exporters, gates and reports take. |
| **Target** | A benchmark output contract identified by a target id (`openrca-1.0`, `rcaeval` with a suite, `rca100`, …). |
| **Suite** | The RCAEval variant (`RE1`, `RE2`, `RE3`) selected with `--suite`. |
| **Gates (G1–G5)** | The five quality gates: structural, semantic, validity, solvability and anti-pollution. |
| **Admitted / quarantined / rejected** | A bundle's `finalStatus`: all gates passed; needs human review (H5) but may be exported; or refused outright. |
| **Structure score** | The field-contract score from `score`; reported with `terms` (the denominator) because check counts differ per target. |
| **Anchors** | Optional `--anchors` map of relative path to expected SHA-256 digest, enabling Golden-Master checksum verification. |
| **Official metric** | The benchmark's own published scoring rule, run by `official` with oracle, mutation-grid and unscored-facet checks. |
| **Golden Master** | Committed verification anchors (`expected.json`) compared byte-for-byte against exporter output. |
| **HITL checkpoint (H1–H6)** | The human-in-the-loop gate that must approve a governed action (cold-start rule, entity normalization, ground truth, rule/GT evolution, quarantine arbitration, score anomaly). |
| **Evolution proposal** | A diff-able, revertible change to rules or ground truth with a score-regression verdict and a HITL status. |
| **T1 / T2 / T3 / T6** | Ingestion tiers: OTel, vendor/live backends, flat files, and LLM-assisted custom formats. |
