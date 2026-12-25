# Cloud-OpsBench — field contract

> **Agentic State-Snapshot benchmark.** The scored artefact is `metadata.json`, whose
> `result` triple is the outcome ground truth
> **⟨Stage, Component, Root Cause⟩ = ⟨fault_taxonomy, fault_object, root_cause⟩**.

<!-- target: cloud-opsbench -->
| | |
| --- | --- |
| Vendor | The Chinese University of Hong Kong |
| Venue | arXiv preprint |
| Reference | arXiv 2603.00468 |
| Contract version | `v1` (`CLOUD_OPSBENCH_CONTRACT_VERSION`) |
| Emitter | [`src/export/cloudopsbench.ts`](../../packages/core/src/export/cloudopsbench.ts) |
| CLI target id | `cloud-opsbench` |
| Modalities | metrics, logs, traces, config / state snapshot |
| Timezone | Not applicable - metadata.json carries no timestamps. |
<!-- /target -->

## Full upstream layout vs. what the factory emits

```text
benchmark/{system}/{fault_category}/{case_id}/
├── metadata.json        # ✅ emitted — fault label + namespace + query + outcome ground truth
├── tool_cache.json      # ⛔ Digital Twin: pre-rendered tool responses (live cluster)
├── code/                # ⛔ trimmed source (Online Boutique only)
└── raw_data/
    ├── alert.json       # ⛔ alert + anomaly evidence
    ├── k8s_states.json  # ⛔ Kubernetes object snapshots
    ├── logs.json        # ⛔ service/container logs
    └── metrics.csv      # ⛔ time-series metrics (absent for early-lifecycle faults)
```

`tool_cache.json`, `k8s_states.json` and `code/` require a **live Kubernetes snapshot**;
`process-label/` and `golden-trajectory/` require **expert annotation**. Neither is
derivable from a static per-case IR, and the factory does not pretend otherwise.

## Files

### `cases/{caseId}/metadata.json`

<!-- fields: cloud-opsbench/cases/{caseId}/metadata.json -->
| Field | Type | Required | Source (IR) | Notes |
| --- | --- | --- | --- | --- |
| `namespace` | string | yes | `FaultCase.system` | The k8s namespace / system under test. |
| `query` | string | yes | `FaultCase.query ?? GroundTruth.rootCauseReason` |  |
| `difficulty` | string | yes | `difficultyFor(FaultCase.difficulty)` | L1-&gt;easy, L2-&gt;medium, L3/L4-&gt;hard, unset-&gt;the higher of medium and the floor (finding 723). Declared as DIFFICULTIES, shared with itbench's scenario_complexity. The level the case *claims*: a judgement, which `fault.difficultyNote` defends when it exceeds the floor. |
| `difficulty_floor` | string | yes | `difficultyFor(difficultyFloor({ case, graph }))` | easy \| medium \| hard. The level the case's own chain and breadth support at the least, in the same vocabulary as `difficulty`; both words come from `projectDifficulty`, so the pair is one projection rather than two. This key is an extension to the upstream contract: `checkCloudOpsBenchStructure` validates it where it is present and never demands it, because a `metadata.json` the benchmark itself produced carries none. |
| `result.fault_taxonomy` | string | yes | `TAXONOMY_BY_CATEGORY[fault.category]` | Performance_Fault \| Infrastructure_Fault \| Runtime_Fault \| Service_Routing_Fault \| Application_Code_Defect \| Startup_Fault \| Admission_Fault \| Scheduling_Fault. Declared as CLOUD_OPSBENCH_TAXONOMIES, the projection table's image; the eight words are the eight the corpus writes, one per IR category (finding 797). |
| `result.fault_object` | string | yes | `GroundTruth.rootCauseComponent` | The scored component. |
| `result.root_cause` | string | yes | `normalizeFaultType(fault.type).replace(/-/g, "_")` | snake_case root-cause token, e.g. `cpu_stress`. |
<!-- /fields -->

<!-- example: cloud-opsbench/cases/case-001/metadata.json -->
```json
{
  "namespace": "order-prod",
  "query": "A failure was detected between 08:00 and 08:30 UTC+8. Identify the affected component, when it occurred within that window, and the reason.",
  "difficulty": "medium",
  "difficulty_floor": "easy",
  "result": {
    "fault_taxonomy": "Performance_Fault",
    "fault_object": "order",
    "root_cause": "cpu"
  }
}
```

## Lifecycle-stage taxonomy

The IR fault categories are a **mechanism** taxonomy while the benchmark's taxonomy is a
**lifecycle-stage** taxonomy. The mapping below is a documented best-effort projection,
not a claimed equivalence.

The eight words are the eight the corpus writes: over the 754 `metadata.json` files of
`LLM4Ops/Cloud-OpsBench` v1.0.1, `result.fault_taxonomy` takes exactly these values and
no others (finding 797). The table previously published `Service_Fault`, `Code_Fault` and
a shared `Runtime_Fault`, none of which occurs upstream, and refused 411 of the 754 real
files at the structure check. The last two rows are the projection's leftover cells, not
a claim about the corpus: a missing prerequisite is refused at admission, and an
unclassified mechanism is placed at the earliest stage that can refuse a workload.

| IR `fault.category` | `result.fault_taxonomy` |
| --- | --- |
| `resource` | `Performance_Fault` |
| `network` | `Infrastructure_Fault` |
| `runtime` | `Runtime_Fault` |
| `middleware` | `Service_Routing_Fault` |
| `code` | `Application_Code_Defect` |
| `config` | `Startup_Fault` |
| `dependency` | `Admission_Fault` |
| `unknown` | `Scheduling_Fault` |

## Difficulty mapping

| IR `difficulty` | `difficulty` |
| --- | --- |
| `L1` | `easy` |
| `L2` | `medium` |
| `L3`, `L4` | `hard` |
| unset | `medium`, or the floor where that is higher (finding 723) |

## Exporting

```bash
rca-bench export --target cloud-opsbench --input examples/order-prod/bundle.json --out-dir ./out
```

A case without `groundTruth.rootCauseComponent` is skipped with
`missing root-cause component` — the outcome ground truth would be unanswerable without it.

## Scoring

```bash
rca-bench score --target cloud-opsbench --dir ./out
```

| Check | What it proves |
| --- | --- |
| `case-present` | at least one `metadata.json` was emitted |
| `metadata-shape` | `namespace`, `query`, `difficulty` and the `result` triple are present and typed, and both `difficulty` and `result.fault_taxonomy` are in their vocabularies |

The structural check answers *is this well-formed*. Whether it is **scorable** is a
different question, and a different command:

```bash
rca-bench official --target cloud-opsbench --dir ./out
```

It runs the published Cloud-OpsBench outcome metric: Joint RCA Accuracy, the share
of episodes where the faulty component **and** the fault type both match. The
exported answer key must score 1.0, and perturbing either half of the pair drops
the episode.

The comparison is the evaluator's, not an equality of strings. Both sides are put
through `normalize_text` before they are compared:

```python
re.sub(r"\s+", " ", str(value or "").strip().lower())
```

so `CheckoutService` matches `checkoutservice`, and a trailing space, a tab, a
newline or a no-break space inside either field does not lose the episode. The
rule is pinned by commit and by per-file digest in
`golden-master/cloud-opsbench-evaluator.json` and replayed case by case by
`packages/core/test/cloud-opsbench-evaluator.test.ts`; two differences from the
upstream evaluator are declared there rather than reproduced -- an empty key
awarding a point for an empty answer, and a non-string value being stringified
upstream while this contract types both fields as strings.

## Corpus round trip

`scripts/cloudopsbench-roundtrip.mjs` round-trips the whole corpus
(`LLM4Ops/Cloud-OpsBench@6318b7dc5004`, v1.0.1): it adapts each case's `metrics.csv`,
`logs.json` and `alert.json` into the IR, ingests, exports, re-checks the structure,
compares the six metadata fields and scores the export with the official outcome metric.

All **754 of 754** cases (boutique 550, trainticket 204) score `oracle=1.00` on the
default 2,096 MB heap: 10,610,330 signals, 502,586 dropped lines (lines without a
timestamp), 2,862 missing rows and a 233 MB peak heap, in 98,318 ms. The eight taxonomy
words above are the eight the corpus writes (finding 797).

## Failure modes

| Symptom | Cause | Fix |
| --- | --- | --- |
| `missing root-cause component` | `groundTruth.rootCauseComponent` is `''` | author the component |
| `root_cause` has dashes | normalisation did not fire | the exporter snake-cases the *normalised* type; check `normalizeFaultType` coverage |

## Boundaries

- Only the static, verifiable part of the contract is produced.
- No timestamps: `metadata.json` is an outcome label, not a time-series container.
- The round trip covers `metadata.json` and the three `raw_data` telemetry files; `k8s_states.json`, `code/` and `tool_cache.json` are not emitted.
