# Audit · volume 16

Findings 781–793, from the rounds recorded in `progress/volume-25.md` as `v3.210`, `v3.211`, `v3.212` and `v3.213`.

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
