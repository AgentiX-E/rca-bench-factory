# Audit · volume 16

Findings 781–806, from the rounds recorded in `progress/volume-25.md` as `v3.210`, `v3.211`, `v3.212`, `v3.213`, `v3.214`, `v3.215` and `v3.216`.

## Finding 781 — three Hugging Face trees are pinned by listing digest, and `fetch-hf-tree.mjs` verifies every byte

`golden-master/hf-trees.json` (schema `rca-bench-hf-trees/1`) pins one Hugging Face tree per target:
id, anchor, HTTPS host, repository, a 40-hex revision, file count, byte total, page count and a
64-hex `treeSha256`. The digest is defined in the registry itself and recomputed by the script:
sort the file paths, then hash one line per file of `path<TAB>size<TAB>digest<LF>`, where the digest
is `sha256:<lfs oid>` for an LFS file and `git:<git blob oid>` otherwise. The first real run failed
this check because the pin had been computed with an `lfs:` label while the script and the registry
note name `sha256:`; the pin was recomputed, which is the check doing its job on real data.

`scripts/fetch-hf-tree.mjs` walks every listing page (refusing a next link that leaves the host or a
revisited URL), validates each entry's path (no absolute path, no `..`, no control character), counts
files, bytes and the canonical digest against the pin before writing anything, and then downloads
with at most four concurrent requests. Each file is verified while it streams to a `.partial` file:
sha256 for an LFS file, the git blob sha1 for a small file, plus a size match; a mismatch removes the
partial file and names the path. A 429 or 5xx is retried up to four attempts with an exponential
wait and a numeric `Retry-After` (clamped at a minute), and `RCA_BENCH_TREE_BACKOFF` is refused when
it cannot be waited out. `--out` must be outside the working tree and empty, `--plan` prints the pin
and fetches nothing. All refusals pass through one `fail()` and one `refuse()` throw.

The real fetch of `openrca-2.0` verified **6,374 files / 2,872,924,770 bytes in 12 m 09 s** into a
temporary directory (deleted afterwards; 455 case directories and `manifest.jsonl` were present).
`fetch-hf-tree.test.ts` holds 18 tests: the registry contract, four argument refusals, the
containment and empty-directory refusals, the unreadable-backoff refusal, and a loopback server
driving pagination, both digest kinds, a pin mismatch, a one-page listing, a digest mismatch, an
over-long body, a 429 that clears, a 429 that never clears and a path traversal. The script is
registered `gate`; `gate-sites.json` moves to **162 sites / 73 scripts / 184 calls** (excluded zero
22) and throws to **122** (22 fatal, 89 unguarded, 1 guarded, 10 rethrow).

## Finding 782 — the L4 fetch axis reads tree pins; a reading is still only claimed where one was measured

`check-l4-status.mjs` now reads `golden-master/hf-trees.json` beside the asset registry: an anchor
with a tree contributes the fetch state `pinned`, and appears in neither the single-file assets nor
`notFetchable` (the guard refuses an anchor in two registries, and `official-assets.test.ts` now
unions three registries for completeness). The reading rule is one-directional: a row that claims a
reading must be pinned, but a pinned tree need not claim one, because a pinned tree is fetchable
before a round trip has read it. `docs/target-formats.md` therefore lists seven pinned targets, four
readings, three pinned trees with an empty reading cell and two unfetchable targets (RCA100,
AIOps2025); `official-assets.json` keeps its 25 assets and three unfetchable entries
(`rca100`, `aiops2025`, `causalrca-run`). `check-l4-status.test.ts` gains the tree-pinned-empty
reading case, and O-001 now states which three targets have pins and a fetch mode and which two have
neither.

## Finding 783 — five slice dispatches were accepted and did not run within the observation window

On 2026-12-25 between 10:58 and 11:07 UTC, `official-data.yml` was dispatched five times (one per
remaining OpenRCA 1.0 slice) with `anchor=openrca-1.0`; each call returned HTTP 204. A repeat of the
known-good `openrca-telecom-dates-early` input also returned 204. No workflow run appeared in the
runs list for the following 20 minutes, the action's state stayed `active`, and the repository's
push runs were unaffected. No result is claimed for the five slices: their local round trips stand
at the 335 of 335 of finding 772, and the single dispatched run remains the one of finding 778.

## Finding 784 — the 98th reading moves `lane-drift` to 49

Run `51781039764` (commit `348a658621705d555fe43627953c665c37f6d325`, 10 of 10 jobs, 96 steps,
2 of 10 machine lines; `sensitivity` load 1.42 / 16,366,604 kB, `batteries` load 1.50 /
16,366,600 kB) is recorded as the 98th entry in `golden-master/ci-readings.json` by
`measure-ci-baseline.mjs`, and `lane-drift` prices **49** eligible readings (50..98).

## Finding 785 — OpenRCA 2.0's required faults are described from the tree's own labels

`scripts/gen-openrca2-cases.mjs` reads a fetched `anon-ops/ops-lite` tree and writes one
descriptor per **required** fault (`rca-bench-openrca2-cases/1`). The real tree yields
**473 descriptors from 455 instances** (275 `ts`, 148 `hs`, 32 `otel-demo`), with 81
optional and 77 not-effective faults left out and **0 refused**. Each descriptor carries the
case's injection time and window (from `env.json`), the faulting component, fault type
(`chaos_type`), containers, service edges, `process_applicable`, and a causal chain.

The chain is a breath-first walk of the service-level graph projected from
`causal_graph.json` through `component_to_service`, self-loops removed, steps numbered from
1. Every edge in `label.service_edges` agrees with that projection on all 455 instances
(455/455). The script refuses two names that disagree with their directory, a missing
system, a fault with missing fields, a malformed label, and `injection.engine_config` (a
list on 258 instances) whose length or `app`/`chaos_type` differ from `label.faults`; the
197 instances whose `engine_config` is a string are counted as `injectionUncheckable`
rather than guessed at. The manifest and the `cases/` directory must hold the same names,
every manifest row must parse and have a unique name. **29** instances hold a required
fault with an empty chain and **18** declare `process_applicable=false`; both are
descriptor facts, not refusals. `gen-openrca2-cases.test.ts` holds 16 tests.

## Finding 786 — the OpenRCA 2.0 round trip reads the tree's parquet and scores 5 of 473 descriptors at `oracle=1.00`

`scripts/openrca2-roundtrip.mjs` drives one instance at a time through ten parquet tables
(`normal`/`abnormal` x metrics, metrics_sum, metrics_histogram, traces, logs), read with
`hyparquet` and `hyparquet-compressors` (ZSTD; timestamps are nanosecond UTC, trace
durations arrive as `BigInt`). Gauge rows become `{time,service,metric,value}`, histogram
rows four readings (`count`/`sum`/`min`/`max`), trace rows
`{time,service,duration_ms,trace_id,span_id,parent_span_id,span_name,status}` and log rows
`{time,service,message,level}`. A null or NaN metric value is written as the IR's missing
marker `'NaN'` and counted in `missingRows`; a row with an empty service is dropped and
counted in `droppedRows`.

Two severity spellings the real data carries were admitted after the reader refused them:
`information -> INFO` (170 `otel-demo` log rows) and `severe -> ERROR` (1 `ts` row), added to
`LOG_SEVERITY_SPELLINGS` and covered by `ingest.test.ts`. `PrimeCaseSource` gained optional
`causalChain` and `evidenceCheckpoints`, carried into `groundTruth` only when present, and an
invalid assembled bundle now names the failing path in its message.

Each step's evidence checkpoint compares the downstream service's mean span duration in
normal traffic (all rows before `injectTime`) with abnormal traffic (rows at or after it),
as `>` or `<` on `span_duration_ms`; a step with no samples is skipped rather than given a
number. On four real instances (two `hs`, one `otel-demo`, one `ts`; five descriptors,
chain steps 1, 2, 3, 0 and 8) the round trip **scored 5 of 5 at `oracle=1.00`** with
**81,394 / 81,394 / 90,847 / 95,888 / 574,028 signals**, **14 of 14 steps with measured
evidence**, 31,448 dropped rows, 5,585 missing values and a 794 MB peak heap of the 2,096 MB
budget. `openrca2-roundtrip.test.ts` holds 12 tests over a committed fixture of tiny ZSTD
parquet tables (10 tables plus four variants) and `hyparquet` is a root devDependency.
The L4 table's reading cell for `openrca-2.0` is no longer empty.

## Finding 787 — the site inventory moves to 165 sites, 75 scripts and 187 calls

Registering the two scripts as `gate` and deriving their rows moves `gate-sites.json` from
**162 sites across 73 of 112 scripts / 184 calls** to **165 sites across 75 of 114 scripts /
187 calls** (excluded zero exits unchanged at 22); throws stay at **122** (22 fatal, 89
unguarded, 1 guarded, 10 rethrow). All three new sites are `fail()` calls proved by
`gen-openrca2-cases.test.ts` (one) and `openrca2-roundtrip.test.ts` (two), so every refusal
still passes through one exit per script.


## Finding 788 — the 99th reading moves `lane-drift` to 50

Run `51790763383` (commit `f1a83582bdd904265b060cd60d4a268aab04b59e`, the run of the commit that
ships the OpenRCA 2.0 descriptors and round trip, 10 of 10 jobs, 96 steps, 2 of 10 machine lines;
`sensitivity` load 0.79 / 16,366,600 kB, `batteries` load 1.57 / 16,366,596 kB) is recorded as the
99th entry in `golden-master/ci-readings.json`, and `lane-drift` prices **50** eligible readings
(50..99).

## Finding 789 — the JSONL ingest streams records instead of holding every parsed one

`ingestFile` in `packages/core/src/ingest/file.ts` split a JSONL body into lines, parsed every line
into a `records` array and only then converted them to signals. On a three-million-line body -- an
OpenRCA 2.0 `ts` instance's metric table -- the text, the line slices, the parsed records and the
signals were all live at once, and a 300,000-row probe measured here exhausted a 192 MB heap before
the first reading was converted. The scan is now a generator (`scanJsonlLines`) and the JSONL branch
of `ingestFile` builds signals as it scans; parse errors are collected and placed before rejections
in the quarantine, which is the order the array form produced. `parseJsonl` still returns the whole
parsed result for its callers and reads through the same scan.

`ingest.test.ts` holds the regression: a child process capped at `--max-old-space-size=192`
ingests 300,000 metric rows through the built entry point and exits 0 with 300,000 signals. On the
revision before this change the same probe died with `heap out of memory`; on this one it passes.
The core suite is now **284 files, 7,641 tests**.

## Finding 790 — the OpenRCA 2.0 round trip fits large instances in memory and scores both small systems whole

The 2.87 GB tree was fetched (6,374 files, 2,872,924,770 bytes, all digests verified) and its 455
instances yield the same 473 required-fault descriptors and 0 refusals. Reading the full tree
exposed three memory defects in the round-trip adapter, each fixed and measured:

- `parquetReadObjects` decoded every column of every row, a dozen `attr.*` columns beside the four
  the IR reads; each table is now decoded with only the columns the adapter uses.
- the adapter kept all trace points for the evidence pass; durations and counts are now folded into
  per-service normal/abnormal sums as the trace tables are read, and `evidenceFor` reads those sums.
- the main loop held the previous case's adapted texts and ingest bundle in its own frame; each
  case and each instance is now processed in its own function so the large values are unreachable
  before the next begins.

The sweep of both small systems -- `hs` (160 descriptors, 148 instances) and `otel-demo` (32
descriptors, 32 instances), run on the default 2,096 MB heap -- scored **192 of 192 descriptors at
`oracle=1.00`** in 117 s wall (93,364 ms summed case time) with **17,409,239 signals** (13,810,630
`hs`, 3,598,609 `otel-demo`; per case 59,105 to 174,363), **243 of 243 chain steps with measured
evidence** (171 `hs`, 72 `otel-demo`), **639,651 empty-service rows dropped**, 0 missing values,
and a **408 MB peak heap** of the 2,096 MB budget. Twenty of the 192 descriptors have an empty chain.

The `ts` system is not yet round-tripped: its 281 descriptors over 275 instances carry an estimated
**430,050,644 readings** (74 instances at one million or more, largest 7,153,740), and the largest
ones exceed what a single default-heap process holds. Two were measured individually at a 6 GB
heap: 3,051,627 readings (`batch-01KQJ23RSSQ3W1ESP1DJDHDFE2-f1`) and 4,512,799 readings
(`batch-01KQJ24CAJ4D1KH8T37QBKFD7V-f1`), each at `oracle=1.00` with all its steps evidenced. A
third, estimated at 6,078,166 readings, writes a metric body longer than V8's maximum string
length, so it cannot be ingested as one file without a change to the adapter or the ingest
contract. These limits are recorded rather than worked around.

## Finding 791 — the 100th reading moves `lane-drift` to 51

Run `51802136647` (commit `e9cc68c…`, 10 of 10 jobs, 96 steps, 2 of 10 machine lines) is the
100th entry in `golden-master/ci-readings.json`: the `anchor` run and the `CI` run of the commit
that shipped finding 790 once it reached master. `lane-drift` now prices **51** eligible readings
(50..100); the frozen observation table still quotes reading 65, so its drift stays zero. The
reading carries the `sensitivity` (load 1.32 / 16,366,600 kB) and `batteries` (load 1.80 /
16,366,596 kB) machine lines.

## Finding 792 — a file body may be delivered as chunks, and the JSONL reader scans across seams

`ingestFile` accepted one string, so a body larger than V8's string ceiling could not be handed
over at all — and the six-million-reading `ts` instances produce exactly that. `FileBody` is now
`string | readonly string[]`: `scanJsonlChunks` carries only the unfinished tail of a line across
a chunk seam, numbers lines identically to the single-string reader, and keeps the quarantine
order (parse errors before rejections); batch formats, which have no line protocol, join the
chunks first. `normalizeText` and `resolveFileOptions` in `ingest/prime.ts` accept the same union
(BOM stripped on the first chunk only), and `ingestPrimeDataset` passes the chunks straight to
`ingestFile`. Six tests hold it: chunk cuts mid-record and mid-CRLF, a blank line whose spaces
are carried across a seam, batch joining, and prime with a BOM-led CSV and a chunked JSONL file.
Coverage stays at 99.96 / 99.45 / 100 / 99.97 (core, 284 files, 7,647 tests).

## Finding 793 — the whole OpenRCA 2.0 corpus round-trips, 473 of 473 at `oracle=1.00`

`scripts/openrca2-roundtrip.mjs` now collects each instance's JSONL bodies into chunks of
100,000 whole lines (`shardWriter`) instead of joining them: the joined body of the largest `ts`
instance is ~550 MB, past the 512-million-character string ceiling that raised `RangeError:
Invalid string length` at finding 790. With the sharded body the `ts` system round-tripped
**281 of 281 descriptors (275 instances) at `oracle=1.00`** in 60 m 01 s wall under a 6,144 MB
heap budget (6,192 MB limit): **443,801,750 signals**, **1,035 of 1,035 chain steps with measured
evidence**, 5,537,048 empty-service rows dropped, 347,017 missing values, **5,230 MB peak heap**.
The previously failing instance (`batch-01KQJ6TFFXAREAMTFS4YW9C8Y3`, 6,055,037 readings) passes
at a 4,595 MB heap; the largest single case (4,512,799 readings) at 2,312 MB.

The two small systems were re-run with the same code on the default 2,096 MB heap: **192 of 192**
at `oracle=1.00`, 17,409,239 signals, 243 of 243 steps evidenced, 639,651 dropped, 0 missing,
**366 MB peak** (down from 408 MB, because the line array is gone) in 90 s. Across both runs the
whole corpus is **473 of 473 at `oracle=1.00`**: 455 instances, 461,210,989 signals, 1,278 of
1,278 steps with measured evidence, 6,176,699 dropped rows and 347,017 missing values. The two
runs use different heap budgets and are reported as two runs, not as one default-heap sweep.

## Finding 794 — the 101st reading moves `lane-drift` to 52

Run `51816822412` (commit `a589f9c…`, 10 of 10 jobs, 96 steps, 2 of 10 machine lines) is the
101st entry in `golden-master/ci-readings.json`. It carries the `sensitivity` (load 0.98 /
16,366,600 kB) and `batteries` (load 1.68 / 16,366,600 kB) machine lines. `lane-drift` now
prices **52** eligible readings (50..100); the frozen observation table still quotes reading 65,
so its drift stays zero.

## Finding 795 — a fetch holds a stated number of files in flight

`fetch-hf-tree.mjs` ran one fixed pool of four workers, so a tree of 27,110 files downloaded at
about four files a second with no way to say otherwise. `--concurrency N` now sizes the pool
from 1 to 32 (default 4, `DEFAULT_CONCURRENCY` / `MAX_CONCURRENCY`), refuses a non-integer or
out-of-range value before a request leaves, and spawns `min(N, entries.length)` workers. The
loopback fixture gained a response delay and in-flight/max-in-flight counters: two new tests
refuse `0`, `abc`, `1.5`, `33` and `-1`, and hold the count to one for serial and three for the
default pool on a three-file tree (`fetch-hf-tree.test.ts` is 20 tests). With 16 in flight the
full Cloud-OpsBench tree -- 27,110 files, 3,841,554,302 bytes over 42 listing pages -- downloaded
and verified every per-file digest against the pin in 707 s (about 12 minutes).

## Finding 796 — the whole Cloud-OpsBench corpus round-trips, 754 of 754 at `oracle=1.00`

`scripts/cloudopsbench-roundtrip.mjs` adapts all 754 cases of `LLM4Ops/Cloud-OpsBench@6318b7dc5004`
v1.0.1 (boutique 550, trainticket 204) and runs each through the prime ingest, the exporter, the
structure check, a six-field comparison with the corpus's `metadata.json` and `runAllOfficialRegressions`.
The adapter reads `metrics.csv` (170 boutique files, naive `YYYY-MM-DD HH:MM:SS` times interpreted
at `+08:00`, BOM and empty cells handled as missing rows), per-service `logs.json` in both shapes
the corpus ships -- an array of lines in three formats (ISO-prefixed log4j, ISO-prefixed text,
bare JSON) and, for trainticket, a newline-joined string, the case that the first full sweep
refused with `logs.json['nacos'] is not an array` -- and `alert.json` for the injection time (the
earliest `time_range` start when it falls in the window, else the window start).

All **754 of 754** score `oracle=1.00` on the default 2,096 MB heap: **10,610,330 signals**
(boutique 5,998,537, trainticket 4,611,793), **502,586 dropped lines** (177,975 boutique, 324,611
trainticket -- lines without a timestamp, such as .NET continuation lines), **2,862 missing rows**
(boutique), a **233 MB peak heap** and **98,318 ms** in total (slowest single case 958 ms;
59 cases with zero dropped lines). Thirteen tests in `cloudopsbench-roundtrip.test.ts` hold the
four line shapes and the refusals; one of them is the trainticket string-log case.

## Finding 797 — the Cloud-OpsBench taxonomy is the eight words the corpus writes

The projection table published `Service_Fault` and `Code_Fault` and shared `Runtime_Fault` between
two rows. Over the 754 real `metadata.json` files the corpus writes exactly eight taxonomy values
-- `Scheduling_Fault` (164), `Runtime_Fault` (141), `Application_Code_Defect` (98),
`Service_Routing_Fault` (91), `Startup_Fault` (86), `Performance_Fault` (76), `Admission_Fault`
(58), `Infrastructure_Fault` (40) -- so **411 of the 754** files were refused by
`checkCloudOpsBenchStructure` as carrying a word outside the vocabulary. `TAXONOMY_BY_CATEGORY` is
now a bijection with the corpus words (`middleware` -> `Service_Routing_Fault`, `code` ->
`Application_Code_Defect`, `dependency` -> `Admission_Fault`, `unknown` -> `Scheduling_Fault`);
the format spec, target document, tests and vocabulary probe moved with it, and the distinct-word
count equals the row count (8/8). The type-miss injection battery's two Cloud-OpsBench mutations were
re-aimed at the grounded table -- the key-set drift now anchors on `unknown: 'Scheduling_Fault'`
and the merge remaps `config: 'Startup_Fault'` onto `'Performance_Fault'`, a word the table already
carries -- and the battery is back to 74 caught / 0 survived / 0 inert / 0 blind.

## Finding 798 — the 102nd reading moves `lane-drift` to 53

Run `51829472896` (commit `ed76a82…`, 10 of 10 jobs, 96 steps, 2 of 10 machine lines: `sensitivity`
load 0.96 / 16,366,600 kB, `batteries` load 1.57 / 16,366,596 kB) is the 102nd entry in
`golden-master/ci-readings.json`; the history spans readings 1..102. `lane-drift` now prices **53**
eligible readings (50..102). The frozen observation table still quotes reading 65, so its drift
stays zero.

## Finding 799 — a declared service id and a non-service root cause both survive prime ingest

`ingestPrimeDataset` registered a canonical `service:<system>/<name>` entity for every name that
telemetry or a root-cause component vouched for. A caller that declares its own service entity
under a different id -- ITBench-Lite names a service with the answer key's group id, not a
canonical `service:<system>/<name>` -- then held two service entities sharing one name, and
`findAmbiguousAliases` refused the root cause as `ambiguous; it names ad-service-1,
service:otel-demo/ad-service-1`. The lookup now runs `hasServiceNamed` before registering the
canonical form, so a declared service keeps its id and telemetry naming the same service adds
nothing beside it.

The vouched set had a second gap: it collected only `kind === 'service'` declarations, so a root
cause that is a ConfigMap, a Deployment or a chaos object -- the shape **all 35** ITBench-Lite keys
take: `ConfigMap` 12, `NetworkChaos` 6, `Deployment` 5, `Pod` 3, `StressChaos` 2, `JVMChaos` 2,
`HorizontalPodAutoscaler` 1, `Namespace` 1, `PodChaos` 1, `Schedule` 1, `NetworkPolicy` 1, and no
`Service` at all -- could not resolve. Every declared `extraEntities` name is now vouched for; a
separate `serviceNames` set keeps only the service declarations that may need the canonical entity,
so a non-service entity is never contested by one. Three tests in `prime.test.ts` hold the three
behaviours: a declared service id that is the root cause, a declared service id that telemetry also
names, and a non-service root cause with no invented service (the suite is 108 tests).

## Finding 800 — ITBench-Lite's answer keys are read by a subset YAML reader, one scenario at a time

`ibm-research/ITBench-Lite@d0916b08ba421ce5e672e9ad68aa947d938dfef0` (3,840 files, 31,034,154,126
bytes over 5 listing pages) holds 35 SRE scenarios under
`snapshots/sre/v0.2-B96DF826-…/Scenario-N`; each carries a `ground_truth.yaml` answer key and a
observability snapshot whose metrics tables run 317–820 MB per scenario. The keys are written in
two spellings -- 31 bare documents and 4 wrapped in `apiVersion` / `kind: GroundTruth` with the body
under `spec` -- and both carry the same body once the wrapper is opened. The repository has no YAML
dependency and none is added: `scripts/itbench-roundtrip.mjs` reads the subset grammar the 35 keys
use (block mappings, block sequences including an indentless sequence under a key and a sequence
whose item is itself a sequence, double- and single-quoted scalars with escapes, `true` / `false` /
`null`, and a plain scalar folded across lines when it is indented under its key), refuses block
scalars, flow collections, anchors and comments with the line number, and never guesses at a
construct it does not read.

The corpus shaped the adapter as much as the contract did. Each key has exactly one group whose
`root_cause` is true; Scenario-17 states a propagation condition as a plain scalar continued on a
second line (folded with a space); Scenario-18 declares the same `Schedule` group twice with
identical fields, collapsed to one declaration and counted as `duplicateGroups` while a differing
redeclaration stays refused; Scenario-19 repeats one alert (collapsed and counted); Scenario-1
states one propagation edge twice under two conditions; Scenario-23 carries `effect: ''`;
Scenario-38 spells an alert with `text` rather than `metadata.description`; Scenario-31, 33 and 91
name three propagation endpoints the key never declares (added as `external` entities and counted
as `danglingEndpoints` rather than hidden). All 35 root groups project through a table of the
eleven fault-category words the keys actually use (`Change` -> `code`, `Infrastructure` ->
`network`, `Other` and `custom` -> `unknown`); a word outside the table is refused. `Service` and
`Pod` groups read as `service` and `pod`; every other kind is carried as `external` with its kind
in `attributes.sourceKind`. Alerts become checkpoints with comparator `==`, value `'firing'`, and a
`signal_ref` of `<group id>|<alert id>`.

The metrics tables are read as the telemetry ingest reads them: long format with `metric_name`,
`timestamp`, `value` and either `pod_name` or `service_name`, naive timestamps interpreted as UTC
(`assumeOffsetMinutes: 0`, since the alert snapshots stamp the same second with `Z`), and a blank
or `NaN` / `nan` value cell counted as a missing row and sent as `NaN`. A table with a header and
no data row, a row with the wrong column count, a non-numeric value or a timestamp that does not
parse is refused with the file and line. A defect in one scenario's key or tables throws
`ScenarioRefusal` instead of exiting, so the scenario is recorded as failed in the report and the
remaining scenarios still round-trip; the report is written atomically through a `.partial` file
and the process exits non-zero if any scenario failed. Each scenario is compared field by field
after export -- name, description, class, diagnosis entities, every propagation step, every
checkpoint -- and then scored by `runAllOfficialRegressions`. Thirteen fixture tests in
`itbench-roundtrip.test.ts` hold both spellings, the folding, the duplicate group and alert
collapses, the dangling endpoint, the malformed key and metrics refusals and per-scenario failure
isolation.

## Finding 801 — a token a key repeats does not halve the rate of an answer that reproduces it

`rateOf` in `score/official.ts` divided `intersectCount(predicted, expected)` -- a distinct-token
count -- by `expected.length`, which counts duplicates. ITBench's Scenario-1 states one propagation
edge twice under two conditions, so the key's own chain carried a repeated token and the oracle's
copy of the key scored `2/3` (`chainMatch` 0.5) instead of `1.00`. Both sides are sets now: the
denominator is `new Set(expected).size`, and an empty expected set still reports `undefined`. A
test in `official.test.ts` failed with `chainMatch` 0.5 before the change and joins the suite at
130 tests.

## Finding 802 — the whole ITBench-Lite corpus round-trips, 35 of 35 at `oracle=1.00`

`scripts/itbench-roundtrip.mjs` ran over all 35 scenarios of the fetched
`ibm-research/ITBench-Lite@d0916b08ba42` tree -- 29 GB on disk, with metrics tables up to 820 MB in
Scenario-91 -- and **35 of 35** scored `oracle=1.00` with **0 failed**: **22,460,756 signals**,
**34,909 missing rows** (Scenario-38 alone 31,886), **1** repeated alert collapsed, **1** repeated
group collapsed and **3** dangling endpoints (Scenario-31, 33, 91). The run used a 6,912 MB heap
limit (`--max-old-space-size=6144 --max-semi-space-size=256`): **4,486 MB peak** (Scenario-31) and
**1,549,749 ms** in total (25 m 50 s; slowest single scenario Scenario-91 at 75 s, then Scenario-1
at 61 s). The semi-space was sized from a measurement: a CPU profile of Scenario-102 spent **70.6%**
of its 30.3 s in GC, and raising the semi-space to 256 MB took that isolated run to 15.4 s with the
heap down from 3,504 to 2,805 MB. The report is written to the `--report` path as schema
`rca-bench-itbench-scores/1` after every scenario, carrying the summary, the oracle distribution and
one case row per scenario.

What is not claimed: that the 35 scenarios round-trip inside the default 2,096 MB heap -- the run
needed a 6,912 MB limit; that `oracle=1.00` is a solver's accuracy, which it is not; or that the
scenario window is the injected fault window -- the SRE answer key stamps no onset and only the
metrics extent is observed. No LLM call is made and the cost is zero.

## Finding 803 — the 103rd CI reading moves `lane-drift` to 54

Run `51845295161` (the `CI` run of the commit that shipped findings 798-802) reported 10 of 10 jobs
and 96 steps; two of the ten jobs carried a machine line (`sensitivity` load 1.31 / 16,366,600 kB,
`batteries` load 1.59 / 16,366,596 kB). `node scripts/measure-ci-baseline.mjs 51845295161` wrote the
103rd entry to `golden-master/ci-readings.json`, `lane-drift.test.ts` prices 54 eligible readings
(50..103), and the slowest job was `sensitivity` at 373 s.

## Finding 804 — twenty-five tests reach branch arms that no earlier case had driven

Each uncovered arm in `packages/core/coverage/coverage-final.json` was read and matched with a real
input, written as a test before the arm was touched: the duplicate `same_as` edge merges once; the
unknown fault category is not counted as loosely reachable; a case with no level and no note says
nothing; a third repeat of a case id is listed once; a rank outside the top three is not tallied;
a non-canonical inject time skips the window check; the longest sustained burst is counted across a
reset; a later anomalous sample does not reopen a finished burst; a trailing blank line ends a
delimited file; a log without a message or severity and a trace without trace or span ids keep
their fields undefined; non-string Jaeger warnings and tags and non-string Loki label values are
dropped instead of stringified; an OTLP resource without an attributes array, with a
`service.name` after another attribute, and with an empty `stringValue` falls back to the service
name; an empty endpoint in a chain token is not counted; a transform that names no template field
omits the template id; and a third repeated id is reported once. The core suite is 7,706 tests.

## Finding 805 — five arms that no input could reach are narrowed instead of tested

`score/modalities.ts` carried one signature function whose export-side `undefined` arm was dead;
it is now `corpusSignature` (which may report a refusal) and `exportSignature` (which always
returns a string). `score/score.ts` checks the RCA100 topology shape in one guard instead of a
second `else if` over `Array.isArray(entities) && Array.isArray(edges)` that the first branch had
already excluded. `transform/strategies.ts` reads a template capture group without an `undefined`
check because `templateToRegExp` emits one named group per placeholder, `score/official.ts` does
the same for `matchAll`'s single required capture group, and the last target's
`if (target === 'itbench')` -- whose false arm no input could reach once every other union member
had returned -- becomes a `switch` case, which narrows `target` to `never` after it without
inventing an arm. Each narrowing preserves the behaviour on every input while removing an arm no
input could reach.

## Finding 806 — the branch residual falls from 34 positions to two, and the suite is green

`pnpm test:coverage` passed: **286 core files / 7,706 tests** and **4 cli files / 220 tests**, with
coverage at **99.96 / 99.96 / 100 / 99.97** (statements, branches, functions, lines) for core and
**100 / 100 / 100 / 100** for cli. Branches rose from 99.46% to 99.96%, leaving 2 uncovered
positions out of 6,367: the `?? 0` fallback on `evidenceHits` in the pooled AIOps2025 aggregate
(`src/score/official.ts:1980`) and the non-string guard in `asNonBlank`
(`src/cli/args.ts:245`), both documented in `docs/progress.md`. The three uncovered statements are
the `never` backstop at `src/score/official.ts:2070` (two) and that guard (one). The 103rd CI
reading (run `51845295161`, 10 of 10 jobs) is recorded, `lane-drift` prices 54 eligible readings,
and the corpus index, audit index, acceptance clauses and progress ledger carry the round. No LLM
call is made and the cost is zero.

## Finding 807 — the core package imported `zod` without declaring it

`packages/core/src` imports `zod` in seven modules (`cli/args.ts`, `report/annotation.ts`,
`report/mapping.ts`, `report/dashboard.ts`, `ir/schema.ts`, `ir/schema-errors.ts`,
`evolution/hitl-budget.ts`), while only the root `package.json` declared `zod`. The
workspace resolved it through hoisting, so `pnpm test`, `pnpm typecheck` and `pnpm build`
were green while the published artifact was not: a consumer installing the packed tarball
outside the monorepo fails with `ERR_MODULE_NOT_FOUND: Cannot find package 'zod'`. Found
while exercising the packed artifacts in a scratch consumer directory. `zod` 4.6.7 moved
from the root manifest to `packages/core/package.json` dependencies, and `pnpm-lock.yaml`
records the core importer. `packages/core/test/publish-readiness.test.ts` scans every bare
`import` / `from` specifier in both packages' sources (comments stripped) and requires the
set to equal the declared runtime dependencies, with the CLI's core dependency held to the
workspace protocol; a source import added without a manifest entry fails the test.

## Finding 808 — the publishable manifests lacked npm's metadata and `npm pack` left the workspace protocol

Before this round neither package manifest carried `homepage`, `bugs`, `repository`,
`keywords`, `engines` or `publishConfig.access`, and neither shipped a package README or a
copy of the LICENSE, with `files` listing only `dist`. npm provenance compares the
package's `repository` URL with the OIDC claim and rejects a mismatch with HTTP 422 after
authentication; a scoped package without public access would publish restricted; and `npm
pack` does not rewrite the CLI's `"@agentix-e/rca-bench-factory-core": "workspace:*"` dependency while
`pnpm pack` does. Both packages now declare the metadata, `files: ["dist", "README.md",
"LICENSE"]`, `publishConfig: {"access":"public"}`, their own English README and Apache-2.0
LICENSE copy, and a `prepack` script (`pnpm -w run build`) so packing a cold tree produces a
complete tarball. `publish-readiness.test.ts` checks the required fields, that packaged
files exist and that both LICENSE copies match the root, that `main`/`types`/`exports`/`bin`
map to real sources, and that each bare import is declared. `pnpm --filter ... pack` from a
cold tree emits `agentix-e-rca-bench-factory-core-1.0.0.tgz` declaring `zod` 4.6.7 and
`agentix-e-rca-bench-factory-cli-1.0.0.tgz` with its workspace dependency rewritten to `1.0.0`; the
extracted CLI prints `version` as `1.0.0`.

## Finding 809 — a two-job OIDC publishing workflow and a version held in four places

`.github/workflows/release.yml` runs on `release: published` and `workflow_dispatch` with a
`verify` job and a `publish` job. `verify` has read-only contents permission and no OIDC
token: on a tag it requires `github.ref_name` to equal `v<version>` from core's manifest,
installs with `--frozen-lockfile`, runs build, typecheck, lint and test, packs both
tarballs with `pnpm pack`, records `SHA256SUMS.txt` and uploads the artifact. `publish`
needs `verify`, grants `id-token: write`, runs on Node 24 (npm >= 11.5.1, the first with
trusted publishing), downloads the artifact, verifies the checksums and runs `npm publish
<core tarball> --access public` then the CLI. No `NPM_TOKEN`, `NODE_AUTH_TOKEN` or
`secrets.` reference exists in the workflow. `docs/release.md` records the npm trusted
publisher fields (organization `AgentiX-E`, repository `rca-bench-factory`, workflow
`release.yml`, empty environment, `npm publish` allowed), the `0.0.0` placeholder step that
reserves both names, and the four places a version must agree (`package.json`,
`packages/core/package.json`, `packages/cli/package.json`, `CLI_VERSION`). The new test
file holds the workflow split, the absence of stored tokens, the checksum/artifact order and
the four-way version equality; `check-workflow-language.test.ts` counts eight workflows.

## Finding 810 — reading 104 moves `lane-drift` to 55

Run `51875824816` (the CI run of the commit that shipped findings 803-806, 10 of 10 jobs,
96 steps, 2 of 10 jobs with machine lines, `sensitivity` load 0.74 / 16,366,604 kB and
`batteries` load 1.26 / 16,077,504 kB) was measured with `measure-ci-baseline.mjs`: it is
the 104th reading in `golden-master/ci-readings.json`, `lane-drift.test.ts` prices 55
eligible readings (50..104), and the slowest job was `gates-audit` at 332 s (the slowest
step was `pnpm lint` at 244 s inside `verify`). The core suite is 287 files / 7,718 tests
after `publish-readiness.test.ts` joins it; `docs/progress.md` records the counts and the
release surface. No LLM call is made and the cost is zero.

## Finding 811 — the npm scope did not exist, and the packages move to the `@agentix-e` organization

The `0.0.0` placeholder publish for `@rca-bench-factory/core` failed with HTTP 404
`Scope not found` on `PUT /@rca-bench-factory%2fcore`: the account `lambertyan` owns the npm
organization `agentix-e` but no `rca-bench-factory` organization, and npm requires a user or
organization scope to exist before the first scoped package can be published. The package
names moved to the existing organization: `@agentix-e/rca-bench-factory-core` and
`@agentix-e/rca-bench-factory-cli` across both manifests, the CLI's workspace dependency,
imports, scripts, workflows, tests, package READMEs, release guide and current docs. The two
`0.0.0` placeholders were accepted by the registry under the new names. `pnpm pack` derives
the tarball names from the scoped name (`agentix-e-rca-bench-factory-core-1.0.0.tgz` and
`agentix-e-rca-bench-factory-cli-1.0.0.tgz`), and the publish workflow names those paths. No
code logic changed.

## Finding 812 — the trusted-publishing workflow is `release.yml` and the first release is `1.0.0`

The npm trusted-publisher settings name the workflow file, so `.github/workflows/publish.yml`
was moved to `.github/workflows/release.yml` (display name `Release`; the trusted-publisher
fields remain organization `AgentiX-E`, repository `rca-bench-factory`, workflow
`release.yml`, empty environment, `npm publish` allowed). The release version is `1.0.0` in
all four places (`package.json`, `packages/core/package.json`, `packages/cli/package.json`
and `CLI_VERSION` in `packages/core/src/cli/args.ts`), so a release tag is `v1.0.0` and
`pnpm pack` emits `agentix-e-rca-bench-factory-core-1.0.0.tgz` and
`agentix-e-rca-bench-factory-cli-1.0.0.tgz`. `docs/release.md`, `README.md`,
`CONTRIBUTING.md`, both package READMEs and `publish-readiness.test.ts` follow the new
path, name and version; the `0.0.0` placeholders stay on npm, the four-way version
equality and the CLI's `workspace:*` rewrite remain asserted. No runtime logic changed,
the workflow count stays eight, and every test count, line count and coverage figure is
unchanged.

## Finding 813 — the user guide covers installation through troubleshooting

`docs/user-guide.md` was a walkthrough with no installation path, no concept or command
map, no task recipes and no glossary, so a reader arriving from the package page had to
infer how to obtain `rca-bench` or the core library and which of the eighteen commands to
use. The guide now opens with install commands for the CLI and the core library, a
60-second mental model of the pipeline, a task-based quick start, a command map linking
every command to `docs/cli-reference.md` and an export-target table, recipes for live
`pull`, official-data round trips, and the report/dashboard/mapping/annotation/hitl-budget/pack
workbenches, expanded exit-code and error semantics, troubleshooting, a documentation map
and a glossary. One executable `rca-bench version` block joins the nine `bash` blocks the
user-guide gate runs; `README.md`, `packages/core/README.md` and `packages/cli/README.md`
link the guide and state the `1.0.0` install version. No test count, line count or
coverage figure changes.

## Finding 814 — the publish step hands npm an explicit relative tarball path

The first `Release` run (run `51902625578`, event `release`, tag `v1.0.0`) passed the whole
`verify and pack` job — build, type-check, lint, test, pack and artifact upload — and failed
at `Publish @agentix-e/rca-bench-factory-core`: `npm publish "tarballs/agentix-e-rca-bench-
factory-core-1.0.0.tgz"` was read by npm as a GitHub `owner/repo` shorthand, so npm ran
`git ls-remote ssh://git@github.com/tarballs/agentix-e-rca-bench-factory-core-1.0.0.tgz.git`
and exited 128 (`Permission denied (publickey)`). A slash-separated spec is only a file path
to npm when it starts with a path prefix, so both publish steps now pass `./tarballs/...`,
and `publish-readiness.test.ts` and `docs/release.md` carry the same path and the reason.
The `v1.0.0` tag was moved to the fix commit `f284ea8` and `Release` dispatched on `master`
(run `51903769363`, verify and publish jobs success): core and CLI `1.0.0` published with
SLSA provenance statements (log indices 4591749512 and 4591749610), `latest` moved to
`1.0.0` on both packages, the CLI tarball declares `@agentix-e/rca-bench-factory-core`
`1.0.0`, and `npm install @agentix-e/rca-bench-factory-cli@1.0.0` followed by `rca-bench
version` prints `1.0.0`. No test count, test line, source line or coverage figure changes.
