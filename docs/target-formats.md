# Target formats

The factory converts one intermediate representation (IR) into the authoritative field
contracts of seven RCA benchmarks. This page is the index; each format has a full field
reference with verified examples.

| Format | Modalities | Doc |
| --- | --- | --- |
| [OpenRCA 1.0](targets/openrca-1.0.md) | M · L · T | outcome-labelled telemetry tree |
| [OpenRCA 2.0 (PAVE)](targets/openrca-2.0.md) | M · L · T + causal path | step-wise causal-path annotation |
| [RCAEval RE1 / RE2 / RE3](targets/rcaeval.md) | M (RE1) · +L +T (RE2/RE3) | per-case metric vectors |
| [RCA100 / AgenticOpsEval](targets/rca100.md) | M · L · T · E · A · Topo | six modalities + UModel topology |
| [AIOps2025](targets/aiops2025.md) | M · L · T · E · A | task + key-evidence ground truth |
| [Cloud-OpsBench](targets/cloud-opsbench.md) | M · L · T · Conf | outcome ground-truth triple |
| [ITBench (SRE)](targets/itbench.md) | M · L · T · E · CD | diagnosis scenario contract |

## Horizontal matrix — benchmark × data type

- **M** metrics · **L** logs · **T** traces · **E** events · **A** alerts · **Topo** topology
- **Prof** profiles · **Conf** config / state snapshot · **CD** change / deploy events

| Benchmark | M | L | T | E | A | Topo | Prof | Conf | CD |
| --- | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: | :-: |
| OpenRCA 1.0 (Microsoft) | ● | ● | ● | – | – | – | – | – | – |
| OpenRCA 2.0 (PAVE) | ● | ● | ● | – | – | – | – | – | – |
| RCAEval RE1 (metric-only) | ● | – | – | – | – | – | – | – | – |
| RCAEval RE2 (multi-source) | ● | ● | ● | – | – | – | – | – | – |
| RCAEval RE3 (code-level) | ● | ● | ● | – | – | – | – | – | – |
| RCA100 / AgenticOpsEval | ● | ● | ● | ● | ● | ● | – | – | – |
| Cloud-OpsBench | ● | ● | ● | – | – | – | – | ● | – |
| AIOps2025 | ● | ● | ● | ● | ● | – | – | – | – |
| ITBench / AIOpsLab | ● | ● | ● | ● | – | – | – | – | ● |

- **Metric marginal necessity is 92.8%** — metrics are the backbone of every target.
- Logs (56.2%) and traces (43.0%) follow.
- **19.4% of RCA100 root causes are observable only in Events** — which is why the IR
  treats `event` as a first-class signal kind rather than a log sub-type.

## Fourth anchor (L4) status per target

The fourth anchor asks whether our export is scorable against data **we did not write**.
It is the only anchor whose subject is a path rather than a fixture, and the only one
where "the path runs" and "the number reproduced" must be kept apart.

**Those are two questions, so this table has two columns.** A single cell cannot hold
both, and when one did, the gap was filled with the stage a format had reached instead
of a measurement -- which is how [OpenRCA 1.0](targets/openrca-1.0.md) came to be
described as *already replayed* while the registry lists its telemetry as unreachable
(see `docs/audit.md`, finding 112).

| Format | L4 fetchability | L4 reading | Note |
| --- | --- | --- | --- |
| `openrca-1.0` | pinned | `official-data.yml` | **335 of 335 at `oracle=1.00`** on the six shard slices -- 51 Telecom (22 early + 29 late), 148 Market (70 cloudbed-1 + 78 cloudbed-2) and 136 Bank (80 early + 56 late); 474,220,065 rows read / 200,387,579 kept / 197 dropped, 226,993,539 signals, 2,027 case files, including Market and Bank `log/` tables read through a streaming RFC 4180 parser (76,257,319 log rows read / 43,571,546 kept; findings 769-772). Dispatched on the runner: run `51768653496` (`openrca-telecom-dates-early`) **22 of 22 at `oracle=1.00`**, 18,139,951 signals, 131 files, 6,063 MB peak heap (finding 778) |
| `openrca-2.0` | pinned | local round trip | Hugging Face tree `anon-ops/ops-lite@581eba39d0bf` -- 6,374 files, 2,872,924,770 bytes over 7 listing pages (labels and `causal_graph.json` included) -- pinned in `golden-master/hf-trees.json` and fetched by `scripts/fetch-hf-tree.mjs`. Descriptors for all 473 required faults are derived by `scripts/gen-openrca2-cases.mjs`; `scripts/openrca2-roundtrip.mjs` round-tripped **473 of 473** descriptors (455 instances, 461,210,989 signals, 1,278 of 1,278 steps carrying measured evidence) at `oracle=1.00`: the 281 `ts` descriptors under a 6,144 MB heap budget (5,230 MB peak, 443,801,750 signals) and the 192 `hs` and `otel-demo` descriptors on the default 2,096 MB heap (366 MB peak, 17,409,239 signals) (finding 793) |
| `rcaeval-re1` | pinned | `official-data.yml` | 253 of 375 at `oracle=1.00`; the other 122 were one `NaN` family, fixed and measured on five cases, one per faulted component |
| `rcaeval-re2` | pinned | `official-data.yml` | **270 of 270 at `oracle=1.00`** (run `40400190945`), all three pins measured and agreeing |
| `rcaeval-re3` | pinned | `official-data.yml` | **90 of 90 at `oracle=1.00`** (run `40430588523`), all five pins measured and agreeing |
| `rca100` | unfetchable | — | no verified bulk HTTPS endpoint |
| `aiops2025` | unfetchable | — | no verified bulk HTTPS endpoint |
| `cloud-opsbench` | pinned | local round trip | Hugging Face tree `LLM4Ops/Cloud-OpsBench@6318b7dc5004` -- 27,110 files, 3,841,554,302 bytes over 42 listing pages -- pinned in `golden-master/hf-trees.json` and fetched by `scripts/fetch-hf-tree.mjs`; `scripts/cloudopsbench-roundtrip.mjs` round-tripped **754 of 754** cases at `oracle=1.00` on the default 2,096 MB heap (10,610,330 signals, 502,586 dropped lines, 2,862 missing rows, 233 MB peak, 98,318 ms; eight taxonomy words grounded in the corpus, finding 797) (finding 796) |
| `itbench` | pinned | local round trip | Hugging Face tree `ibm-research/ITBench-Lite@d0916b08ba42` -- 3,840 files, 31,034,154,126 bytes over 5 listing pages -- pinned in `golden-master/hf-trees.json` and fetched by `scripts/fetch-hf-tree.mjs`; `scripts/itbench-roundtrip.mjs` round-tripped **35 of 35** scenarios at `oracle=1.00` (22,460,756 signals, 34,909 missing rows, one repeated alert and one repeated group collapsed, 3 dangling endpoints, 4,486 MB peak on a 6,912 MB heap limit, 25 m 50 s; 31 bare documents + 4 `GroundTruth` wrappers; 13 fixture tests) (finding 800, finding 802) |

**Reading the table.** `unfetchable` means there is nothing to do: the channel does not
exist, and three of those targets carry a documented alternative in
`golden-master/official-assets.json`. `pending` means a download that has not been taken
-- closing it requires running the fetch, **not** editing a file. Only a `pinned` target
can carry a reading, because a measured `sha256` is the only thing that records one.

> **Seven of nine targets are pinned, and each carries a reading.** Six carried one before
> v3.215; the last Hugging Face tree (`itbench`) now round-trips too, so no pinned target is
> left with an empty reading cell. The two unfetchable targets are all "no reading yet" for a
> third reason, which is exactly the distinction a single column erased.

A reading here is a *path* measurement, not an anchor reproduction. RE2's row names the
workflow that ran; RE1's adds the count that run produced, and that count is not all of
RE1 -- 122 of its 375 cases were refused over a `NaN` the corpus ships deliberately, a
family since fixed in the reader and measured on one case out of the archive. Whether
either target's score matches upstream is the anchor's own claim and is separately
stated; a pin says the bytes are the bytes, and nothing more.

The fetch axis is not a claim maintained by hand: `scripts/check-l4-status.mjs` derives
it from the registry and fails the build if this table disagrees, so a stale cell is a
red build rather than a published error.

## Choosing a target

| If you need… | Use | Why |
| --- | --- | --- |
| The widest baseline coverage | `openrca-1.0` | M/L/T only, simplest contract, most published baselines |
| Process supervision / step-level credit | `openrca-2.0` | three-gate causal path |
| A metric-only localisation study | `rcaeval --suite RE1` | matches the 375-case RE1 suite |
| Code-level fault evaluation | `rcaeval --suite RE3` | RE3 requires `fault.category === 'code'` |
| Events, alerts and topology | `rca100` | the only contract with all six modalities |
| Per-modality key-evidence labels | `aiops2025` | `key_observations` split by log/metric/trace |
| An agentic State-Snapshot run | `cloud-opsbench` | outcome triple ⟨Stage, Component, Root Cause⟩ |
| Agentic SRE task evaluation | `itbench` | diagnosis = entities + propagation chain + conditions |

## The same ground truth, seven ways

One IR `GroundTruth` is projected onto each contract. This table is the fastest way to
understand what a downstream benchmark can actually see:

| IR concept | OpenRCA 1.0 | OpenRCA 2.0 | RCAEval | RCA100 | AIOps2025 | Cloud-OpsBench | ITBench |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Root-cause component | `prediction["1"]["root cause component"]` | `root_cause.component` | directory name | `root_cause_entities[]` | `service` | `result.fault_object` | `diagnosis.entities[0]` |
| Root-cause reason | `prediction["1"]["root cause reason"]` | – | – | `raw_ground_truth.reasoning` | `fault_description` | – | `scenario_description` |
| Fault type | – | `root_cause.fault_type` | directory name | `root_cause_types[]` | `fault_type` | `result.root_cause` | `scenario_class` |
| Onset time | `occurrence_datetime` (UTC+8) | – | `inject_time.txt` (unix s) | `alert_window` | `start_time` | – | – |
| Causal chain | – | `causal_path[]` | – | `raw_ground_truth.reasoning.steps[]` | `key_observations` | – | `fault_propagation_chain[]` |
| Evidence ⟨comparator, value, unit⟩ | – | `causal_path[].evidence[]` | – | `...steps[].checkpoints[]` | `key_observations.metric[]` | – | `fault_conditions[]` |
| Topology | – | (resolution only) | – | `topology.json` | – | – | – |
| Answer key isolated | ✅ `record.csv` | ⚠️ same file | ⚠️ same dir | ✅ `answer_key/` | ✅ separate file | ⚠️ same file | ⚠️ same file |

## Verified examples

Every example in the per-format docs is **generated, not hand-written**.
`scripts/gen-examples.mjs` runs the real exporters over
[`examples/order-prod/bundle.json`](../examples/order-prod/bundle.json) and rewrites:

- the field tables (`<!-- fields: … -->` markers), from
  [`scripts/format-spec.mjs`](../scripts/format-spec.mjs);
- the example blocks (`<!-- example: … -->` markers), from the actual exported bytes.

```bash
pnpm examples:gen     # regenerate site/assets/data.js and sync the doc examples
pnpm examples:check   # fail in CI when the committed artefacts are stale
```

So a documented field can never silently drift from the code that emits it.
