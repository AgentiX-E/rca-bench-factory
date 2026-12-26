## v3.189 — the count writer reads thousands separators the way the checker does

The document publishes five-digit counts with separators -- `**275 files, 7,451 tests
passed**` -- and `check-doc-counts` has accepted them since it was taught to read `7,091`.
`rewritePublishedRows`, the writer that republishes those rows from a run's reports, still
matched `(\d+)`, so the shipped ledger row was refused with `'core' row is not in the 'N
files, M tests passed' shape` and the round had to edit the numbers by hand (finding 710).

**What changed.** `scripts/doc-counts-rows.mjs` reads a count as `\d[\d,]*` and preserves
the row's own grouping: a cell that carried a separator is written back with separators, a
cell without one keeps plain digits. The rewrite stays idempotent over both shapes and the
dated rows are still untouched. The 78th CI reading (run `51371331498`, 10 of 10) moved
`lane-drift` eligible 28 -> **29**. `gate-sites.json` was re-derived and the six
`doc-counts-rows.mjs` witness line numbers in `sensitivity-costs.json` moved with it, because
an edited measured script is a re-derivation and not a hand edit to the inventory.

**Falsification.** The two new writer cases failed before the change: the comma row was
refused with the same sentence the round had hit, and its idempotence check failed for the
same reason. After the change both pass; the ungrouped case still writes plain digits, and
every earlier refusal (unknown scope, duplicate row, wrong shape) is unchanged.

### Readings

> Ledger for `v3.189`.

| item | value |
| --- | --- |
| the subject | the count writer refusing the document's own thousands separators (finding 710) |
| the string | `rewritePublishedRows`' `N files, M tests passed` shape reads `\d[\d,]*`; grouping follows the row |
| the assertion | a grouped row is read, rewritten and leaves its grouping intact; an ungrouped row stays ungrouped; a second rewrite changes nothing |
| `core` test suite | **275 files, 7,453 tests passed** (at v3.189) -- 2 writer tests |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.189) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.189) |
| repo test suite | **279 files, 7,673 tests passed** (at v3.189) |
| new tests | **7,451 -> 7,453 core (+2)**, **220 cli (+0)** |
| test lines | **128,427 -> 128,455 core**, **4,089 cli** |
| `Source lines` | **37,832**; `Source files` **104**; `Tracked files` **712** (no new file) |
| CI | run `51371331498`: **10 of 10 jobs success** -- recorded as the 78th reading; `lane-drift` eligible 28 -> **29** |
| acceptance | finding 710 added under "The published-count writer reads grouped counts the way the checker does" |

### What is not claimed

That the writer reformats numbers no row asked to group, or that it becomes an indentation
reader for other shapes. No LLM call is added and the cost of this round is zero.

## v3.190 — the cited paper is pinned and its vendor named, and three entries were not waiting

The Cloud-OpsBench contract page printed `| Vendor | *not established* |` beside
`| Reference | arXiv 2603.00468 |`: the paper's address in the row that should name who
wrote it, and no digest to tell that paper from another with the same id. The paper is an
HTTPS GET. Re-reading the eighteen entries v3.189 grouped as external conditions also found
six that were not waiting on anything outside this tree, three of them answerable from work
already done here. Findings 711 and 712.

**What changed.**

- `golden-master/cloud-opsbench-evaluator.json` gains a `paper` block: `2603.00468` v3,
  **2,009,758** bytes, sha256 `a2d605276babb8507d0703048ea88c5d639c9d326e839ad4d20f6079a441be5e`,
  retrieved 2026-12-23 and confirmed by a second download from `export.arxiv.org`, with the
  seven-line author block quoted verbatim under `paper.affiliation` (six authors at The
  Chinese University of Hong Kong, one at Sun Yat-sen University).
- `scripts/format-spec.mjs` names `vendor: 'The Chinese University of Hong Kong'` and
  `venue: 'arXiv preprint'` for `cloud-opsbench`; `docs/targets/cloud-opsbench.md` and
  `site/assets/data.js` are regenerated from the specification.
- `cloud-opsbench-evaluator.test.ts` holds the record's bytes, digest and version, the
  reference to `arXiv ${paper.id}`, and the vendor to a substring of the quoted author
  block. The `*not established*` rendering case in `gen-examples.test.ts` now blanks the two
  fields in its fixture copy of the specification (no shipped target is unanswered any more),
  and a sibling asserts the page prints the institution and keeps the citation in its row.
- `O-011`, `O-020` and `O-021` leave the live list -- **48** open where it read 51 -- and
  their closures are recorded in `docs/progress/closed.md`. `O-011` is closed on finding
  657, finding 665 and finding 666, which had already replaced the positional split with
  `golden-master/sensitivity-costs.json`; `O-020` and `O-021` on finding 712. Finding 711
  records the audit: `O-023`, `O-141` and `O-004` are named there as internal work rather
  than waits, and the other twelve keep what they wait on.
- The 79th CI reading (run `51376975591`, 10 of 10) moved `lane-drift` eligible 29 -> **30**.

**Falsification.** Four cases failed before the paper block existed (`CORPUS.paper` was
undefined and the specification's vendor and venue were `null`) and passed after. The edited
`format-spec.mjs` shifted one throw site in `golden-master/gate-sites.json` (760 -> 762),
which was re-derived, and its witness key in `sensitivity-costs.json` moved with the line.

### Readings

> Ledger for `v3.190`.

| item | value |
| --- | --- |
| the subject | the cited paper pinned by digest and the author block that names the vendor (finding 712); six of eighteen external-looking entries re-read (finding 711) |
| the string | `paper` in `golden-master/cloud-opsbench-evaluator.json`; `vendor: 'The Chinese University of Hong Kong'`; `venue: 'arXiv preprint'`; `Checked at v3.190: **48** entries open` |
| the assertion | the reference is `arXiv 2603.00468`; the paper is 2,009,758 bytes at the recorded digest; the vendor is a substring of the quoted author block and the page prints both; three entries leave the live list with their closures recorded |
| `core` test suite | **275 files, 7,458 tests passed** (at v3.190) -- 4 paper cases, 1 new rendering case |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.190) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.190) |
| repo test suite | **279 files, 7,678 tests passed** (at v3.190) |
| new tests | **7,453 -> 7,458 core (+5)**, **220 cli (+0)** |
| test lines | **128,455 -> 128,530 core**, **4,089 cli** |
| `Source lines` | **37,832**; `Source files` **104**; `Tracked files` **712** (no new file) |
| CI | run `51376975591`: **10 of 10 jobs success** -- recorded as the 79th reading; `lane-drift` eligible 29 -> **30** |
| acceptance | findings 711 and 712 added under "The cited paper is pinned by digest, and its author block names the vendor" and "An external condition is a claim, and six of the eighteen were this tree's work" |

### What is not claimed

That the venue is settled beyond the arXiv stamp, or that the author block attributes the
work to one institution without remainder; or that the twelve entries still waiting are
impossible from this box (`O-004`, `O-023` and `O-141` are named as internal work in finding
711 and none is built here). No LLM call is added and the cost of this round is zero.

## v3.191 — a spawn-heavy test crosses the budget floor with no declaration

CI run `51386995323` read the slowest test of `derive-openrca-archive.test.ts` at
**1 008 ms** inside the coverage run, 8 ms over the 1 000 ms floor that demands a stated
budget from a file declaring none; the same test reads 383 ms alone. The gate was right:
the file had been decided by vitest's 5 000 ms default on every run, and the reading that
crossed the floor moved with what else was running.

**What changed.** The suite states `SUITE_BUDGET_MS = 4_000` and passes it as the
`describe` timeout, with the two readings in the comment (383 ms alone, 1 008 ms in CI).
4 000 ms is 4x the CI reading and its half, 2 000 ms, is 2x it; `check-test-budgets` now
reads 279 files, 46 with a budget, 17 with a test at or above 1 000 ms and nearest at 30%.
`Test lines` moved 128,530 -> **128,542** core.

**What is not claimed.** That the file's cost changed: the declaration states a budget, it
does not make a test faster. No LLM call is added and the cost of this round is zero.

### Readings

> Ledger for `v3.191`.

| item | value |
| --- | --- |
| the subject | a spawning test file with no stated budget, read at 1 008 ms by CI (finding 713) |
| the string | `SUITE_BUDGET_MS = 4_000` on `derive-openrca-archive.test.ts`'s suite |
| the assertion | the slowest test of the file is at most half the stated budget; 383 ms alone and 1 008 ms in the CI run are both recorded |
| `core` test suite | **275 files, 7,458 tests passed** (at v3.191) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.191) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.191) |
| repo test suite | **279 files, 7,678 tests passed** (at v3.191) |
| new tests | **7,458 core (+0)**, **220 cli (+0)** |
| test lines | **128,530 -> 128,542 core**, **4,089 cli** |
| `Source lines` | **37,832**; `Source files` **104**; `Tracked files` **712** (no new file) |
| CI | run `51376975591`: **10 of 10 jobs success** -- recorded as the 79th reading; the run of the commit that ships this round is recorded next |
| acceptance | finding 713 added under "A file that spawns the suite states the budget its slowest test is read against" |

### What is not claimed

That the declaration changes the reading. The gate's report against the shipped file is the
verification. No LLM call is added.

## v3.192 — the Chaos Mesh mapping is held to the CRDs' own schema

`injector.test.ts` pinned the five-kind mapping to a literal table written in this tree, so
a field renamed upstream would leave both sides agreeing with each other while the controller
refused the document. That is O-004, and the entry said no test could hold the mapping to the
CRD without a cluster. It can be held without one: Chaos Mesh publishes the three CRDs the
planner writes for in `config/crd/bases/`, as OpenAPI v3 schemas.

**What changed.** `golden-master/chaos-mesh-crds.json` pins `StressChaos`, `NetworkChaos` and
`IOChaos` from `chaos-mesh/chaos-mesh` `v2.8.10` (commit
`d10e98adab414f9a26dbb628390a949a3f023753`): each file's bytes and sha256 (16,957 / 23,571 /
17,262), and each `openAPIV3Schema` under a digest of its canonical JSON.
`injector-crd.test.ts` (29 tests) walks every manifest `planInjection` emits against the
schema of its kind -- with defaults and with supplied parameters -- and reports an undeclared
property rather than ignoring it, because the API server prunes an unknown field silently.
The walker is falsified on a mutated manifest and on a synthetic schema, and the record is
held to the field inventory the mapping reads. Reading the schema found six values the
planner had emitted that the CRD refuses: a fractional `workers`, `load` or `percent` (the
schema types all three as `integer`), `workers` above 8,192, `load` outside 0..100, a
`latency` or `jitter` without a duration unit (the schema's Go-duration pattern), and an
empty `volumePath` (`minLength: 1`). `planInjection` now returns a structured refusal naming
the parameter and its value; a non-numeric parameter keeps the builders' fallback, because it
never reaches the document. `O-004` leaves the live list -- **47** open where it read 48 --
and its closure is recorded in `docs/progress/closed.md`.

**What is not claimed.** That a live `kubectl apply --dry-run=server` was run: no cluster was
started. The schema is the contract the server enforces, pinned by digest; a change upstream
is seen when the record is re-fetched, not before. No LLM call is added and the cost of this
round is zero.

### Readings

> Ledger for `v3.192`.

| item | value |
| --- | --- |
| the subject | the Chaos Mesh manifest mapping held to the CRDs' OpenAPI schema, and the six parameter values the planner emitted that the schema refuses (finding 714) |
| the string | `golden-master/chaos-mesh-crds.json`; `planInjection` refusing a fractional integer, an out-of-range `workers` or `load`, a unitless `latency` or `jitter`, and an empty `volumePath` |
| the assertion | every manifest the planner emits validates against the schema of its kind, a renamed field is reported, and each refused parameter names its key and value |
| `core` test suite | **276 files, 7,487 tests passed** (at v3.192) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.192) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.192) |
| repo test suite | **280 files, 7,707 tests passed** (at v3.192) |
| new tests | **7,458 -> 7,487 core (+29)**, **220 cli (+0)** |
| test lines | **128,542 -> 128,968 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **714** (`golden-master/chaos-mesh-crds.json`, `packages/core/test/injector-crd.test.ts`) |
| CI | run `51391322545`: **10 of 10 jobs success** -- recorded as the 80th reading; `lane-drift` eligible 30 -> **31**; the run of the commit that ships this round is recorded next |
| acceptance | finding 714 added under "The Chaos Mesh manifest is held to the CRDs' OpenAPI schema, pinned by digest" |

### What is not claimed

That a cluster applied any document: no cluster was started, and the schema is the
controller's published contract rather than a live admission answer. No LLM call is added
and the cost of this round is zero.

## v3.193 — the margin is asked of the failing runs too

O-023 said the margin divides a per-test duration by the budget that governs it, and that
the duration came from a vitest report only the baseline runs were read for. Every run
has written the same report since v3.158; the mutant's was read for the name of the test
that failed and not for its durations, so the question "how close did the longest test
come to the ceiling" was answered for the 61 witnesses and not for the 220 mutants.

**What changed.** `verify-sites-are-sensitive.mjs` reads the same margin from the decided
mutant run of every claim -- the run whose exit code decided the claim, including a run
a budget stopped and a run that never recorded its mutant -- and prints the longest
single test of any mutant run against the budget that governs it, beside the claimant
sentence. The denominator comes from the same function for both sentences: a file's own
declaration when it makes one, the battery's 120 000 ms otherwise. The claimant sentence
is unchanged, and the mutant sentence names how many of the decided runs wrote a report:
`1 of 1 mutant run(s) wrote a per-test report`, or the fallback that says the number is
unmeasured rather than zero.

**The tests.** Two cases in `verify-sites-are-sensitive.test.ts`: a file that declares
30 000 ms and reports 2 400 ms on its baseline and 6 000 ms on its mutant is held to that
number in both sentences (8% and 20%), and a run that writes no report gets "none of the 1
mutant run(s) wrote a per-test report, so how close a failing run came to its ceiling is
unmeasured" rather than a zero. `O-023` leaves the live list -- **46** open where it read
47 -- and its closure is recorded in `docs/progress/closed.md`.

**The reading.** The witness table in `golden-master/sensitivity-costs.json` names a
test for every claim; the gate's own failure site moved from line 1,199 to 1,235 with
the added sentence and the table follows it (the site's witness is unchanged).

**What is not claimed.** That a failing run was rerun to obtain this reading: the
sentence is printed from the reports the battery already writes, and a run without one
says it was not measured.

### Readings

> Ledger for `v3.193`.

| item | value |
| --- | --- |
| the subject | the margin read from the runs whose verdict is an exit code, not only from the baseline runs (finding 715; O-023) |
| the string | `verify-sites-are-sensitive: the longest single test of any mutant run is ... ms of the ... ms it is given (...%)` |
| the assertion | both sentences divide by the budget that governs the file, and a run without a report prints *unmeasured* rather than zero |
| `core` test suite | **276 files, 7,489 tests passed** (at v3.193) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.193) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.193) |
| repo test suite | **280 files, 7,709 tests passed** (at v3.193) |
| new tests | **7,487 -> 7,489 core (+2)**, **220 cli (+0)** |
| test lines | **128,968 -> 129,027 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **714** |
| CI | run `51396075144`: **10 of 10 jobs success** -- recorded as the 81st reading; `lane-drift` eligible 31 -> **32**; the run of the commit that ships this round is recorded next |
| acceptance | finding 715 added under "The margin is read from the runs whose verdict is an exit code, as well as from the baselines" |

### What is not claimed

That a failing run was rerun to obtain this reading: the sentence is printed from the
reports the battery already writes, and a run without one says it was not measured. No
LLM call is added and the cost of this round is zero.

## v3.194 — the reading carries the machine's state, and an absent line reads as not measured

O-141 said a reading records how long a step took and nothing about the box it took it on, so
the sites battery's 600 s and 900 s readings could only be attributed to the tree. The counters
that would say otherwise were on the runner already; what was missing was a line printed beside
a measured step's own output and a recorder that reads it. Both now exist.

**What changed.** `scripts/machine-state.mjs` prints one `RCA-MACHINE` line with a fixed field
list -- `cpus`, `load1`, `load5`, `load15`, `memTotalKb`, `memAvailableKb`, `cpuQuota`,
`cpuPeriod`, `nrPeriods`, `nrThrottled`, `throttledUsec` -- reading `/proc/loadavg`,
`/proc/meminfo`, `/sys/fs/cgroup/cpu.max` and `cpu.stat`. A field whose file is absent prints
`unknown`, and the parser returns `null` for it: a missing counter is not measured, and a zero
would read as a quiet machine. `verify-sites-are-sensitive.mjs` prints the line when it measures
(not with `--list`, which names no machine any work ran on), so the job log carries it.
`measure-ci-baseline.mjs` reads each job's log through `GET /actions/jobs/<id>/logs`, parses the
line, and stores `machine` beside the seconds in both files. A job whose log carries no line is
stored as `null`.

**The tests.** `machine-state.test.ts` (5 tests) holds the line to its exact fields and order,
holds an absent file to `unknown`/`null`, round-trips the printer through the parser, reads
the line out of a timestamped log line, and refuses text with no marker.
`ci-readings.test.ts` seeds a job log through the fake API and asserts the parsed state lands
on the recording and on the history entry, and that a job without a line stores `null`.
`verify-sites-are-sensitive.test.ts` asserts the measured run prints the line and `--list` does
not. `scripts-are-classified.test.ts` registers the module as `data`.

**The reading.** `O-141` closes -- **45** open. `Test lines` 129,027 -> 129,205 core;
`Test files` 277 core + 4 cli; `Tracked files` 716. The 82nd reading (run 51461381351) is
recorded and `lane-drift` eligible 32 -> 33.

### Readings

> Ledger for `v3.194`.

| item | value |
| --- | --- |
| the subject | a reading records the box its steps ran on, and a missing line reads as not measured (finding 716; O-141) |
| the string | the `RCA-MACHINE` line the sites battery prints, parsed into `machine` beside the seconds |
| the assertion | printer and parser share one field list; a missing file is `unknown`/`null`, never zero; a job without a line stores `null` |
| `core` test suite | **277 files, 7,496 tests passed** (at v3.194) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.194) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.194) |
| repo test suite | **281 files, 7,716 tests passed** (at v3.194) |
| new tests | **7,489 -> 7,496 core (+7)**, **220 cli (+0)** |
| test lines | **129,027 -> 129,205 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** (`scripts/machine-state.mjs`, `packages/core/test/machine-state.test.ts`) |
| CI | run `51461381351`: **10 of 10 jobs success** -- recorded as the 82nd reading; `lane-drift` eligible 32 -> **33**; the run of the commit that ships this round is recorded next |
| acceptance | finding 716 added under "A reading carries the machine state, and an absent line reads as not measured" |

### What is not claimed

That the machine state explains a difference between two readings: the line records what the box
said when the step started, and the series inference stays an inference. Nor that every measured
step prints it: only the sites battery does today, and every other job is recorded as `null`,
which is not measured rather than a quiet machine. No LLM call is added and the cost is zero.

## v3.195 — the margin clause counts the bounds whose movement is more than half the denominator

O-140 said the margin clause names the workflow's narrowest bound -- the smallest ratio of headroom to
movement -- while the share of a range is printed for the tightest step only (`v3.151`), so a reader asking
which bounds rest on a step that moved by more than half the denominator their bound divides by had to
assemble the list from sentences that are not printed. Two of the 38 at that round qualified.

**What changed.** `budgetSummary` in `scripts/ci-budget.mjs` counts, among the bounds whose step moved,
those whose movement is strictly more than half the denominator the bound divides by, and names the widest
share of a denominator with the seconds it came from. A movement equal to half the denominator is not
counted: `more than half` is a strict comparison, and `>=` would put an equal-to-half step in a class named
for exceeding it. The count is printed in both states -- zero included -- so a reader of a green run cannot
read a missing clause as a class with no members. On the shipped tree the sentence reads
`2 of the 22 bound(s) whose step moved carry a movement of more than half the denominator their bound
divides by (the widest `batteries / M1-ceiling probe battery (no survivors, no inert mutations)`: 1 s of
its 1 s, 100%)`.

**The tests.** Three cases in `ci-budget.test.ts` were written first and failed against the shipped script:
`400 s then 100 s` is 300 s of movement against the 400 s denominator (75%) and is counted; `400 s then
200 s` is exactly half and gets the `none of the 1` sentence; two bounds over half -- `Slow` at 300 s of
400 s (75%) and `Other` at 100 s of 100 s (100%) -- name `Other`, so a sentence that printed the widest
*difference* would fail the assertion.

**The reading.** `O-140` closes -- **44** open. The 83rd reading (run `51464960939`, commit `fc0a65ab`) is
recorded with the machine line on 2 of 10 jobs (`sensitivity` and `batteries` both run the sites battery),
and `lane-drift` eligible 33 -> 34. `Tests` 7,496 -> 7,499 core; `Test lines` 129,205 -> 129,255 core.

### Readings

> Ledger for `v3.195`.

| item | value |
| --- | --- |
| the subject | the margin clause counts the bounds whose movement exceeds half their denominator, naming the widest share (finding 717; O-140) |
| the string | `2 of the 22 bound(s) whose step moved carry a movement of more than half the denominator their bound divides by (the widest ...: 1 s of its 1 s, 100%)` |
| the assertion | strictly more than half; zero printed too; the named bound is the widest share of a denominator, not the widest difference |
| `core` test suite | **277 files, 7,499 tests passed** (at v3.195) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.195) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.195) |
| repo test suite | **281 files, 7,719 tests passed** (at v3.195) |
| new tests | **7,496 -> 7,499 core (+3)**, **220 cli (+0)** |
| test lines | **129,205 -> 129,255 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51464960939`: **10 of 10 jobs success** -- recorded as the 83rd reading; `lane-drift` eligible 33 -> **34**; the run of the commit that ships this round is recorded next |
| acceptance | finding 717 added under "The margin clause counts the bounds whose movement is more than half their denominator" |

### What is not claimed

That the count is a verdict on any bound: it is a reading of the denominator the margin divides by, and the
rule `R10` holds has not changed. That the two bounds over half are the only ones whose headroom is thin:
the count is a share of the denominator, and the narrowest bound is still the one the previous clause names.
No LLM call is added and the cost of this round is zero.

## v3.196 — the suite budget was sized from one job and another job spawns the file too

The v3.195 commit's CI run `51469301925` came back **9 of 10 jobs success**: `build / typecheck / lint`
failed inside `verify-site-proofs`, where `derive-openrca-archive.test.ts` timed out at its **4 000 ms**
suite budget on the case that runs `--check` five times (`Error: Test timed out in 4000ms`). The coverage
job in the same run was green and every local run read the slowest test at about 400 ms. The file is
spawned in two places: the coverage job runs the suite directly, and the lint job spawns it through
`verify-site-proofs` **five claimant files at a time**, so a reading taken from one job did not bound the
other.

**What changed.** `SUITE_BUDGET_MS` is `30_000` -- the ceiling the other spawning suites declare and the
battery's per-claim budget -- and its comment now names the reading that crossed 4 000 ms (the lint job of
run `51469301925`) beside the earlier 383 ms standalone and 1 008 ms coverage-job readings. No test case
changed and no new test was added: the file's five cases run green under the raised budget and
`check-test-budgets` still holds the slowest test (397 ms here) to half of it.

**The reading.** The live list holds **44** entries still -- no closure this round. `Test lines` 129,255 ->
129,260 core; tests unchanged, coverage unchanged. The red run is not recorded in `ci-readings.json`: the
recorder refuses a conclusion other than success, and a red run is not a closing reading. The run of the
commit that ships this repair is recorded next.

### Readings

> Ledger for `v3.196`.

| item | value |
| --- | --- |
| the subject | a stated suite budget sized from the coverage job was exceeded in the lint job that spawns the same file (finding 718) |
| the string | `const SUITE_BUDGET_MS = 30_000;` with the reading that crossed 4 000 ms in its comment |
| the assertion | the file's cases pass under 30 000 ms; `check-test-budgets` holds the slowest test to half the stated budget |
| `core` test suite | **277 files, 7,499 tests passed** (at v3.196) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.196) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.196) |
| repo test suite | **281 files, 7,719 tests passed** (at v3.196) |
| new tests | **7,499 -> 7,499 core (+0)**, **220 cli (+0)** |
| test lines | **129,255 -> 129,260 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51464960939`: **10 of 10 jobs success** -- recorded as the 83rd reading; the run of the commit that ships this repair is recorded next |
| acceptance | finding 718 added under "A stated suite budget covers every job that spawns the file" |

### What is not claimed

That the 30 000 ms budget makes the test fast or that the machine was idle: the reading records a timeout
at 4 000 ms under the lint job's concurrent spawns, and 30 000 ms is the ceiling the other spawning suites
already declare. No LLM call is added and the cost of this round is zero.

## v3.197 — four entries that were waiting on a decision or a reader, closed in one round

Four of the live list's entries were internal questions rather than external waits, and the round
answered each with a rule and a fixture rather than a paragraph.

**O-024 (finding 719) — an in-row `#` inside a block scalar.** `scanYamlComments` now reads the key
that opened the block: `run:` names a shell, so a `#` at the start of a word outside quotes in its
rows opens a comment (`echo hi  # why`), while `#` in `"a # b"`, after `\#`, or in `${#items}` stays
content. A block opened by `path:` or `docs:` names no language this reader knows and keeps its
in-row mark as content. The tree's 13 in-row marks are all shell strings, so the census and every
published number are unchanged; the second reading now compares comment rows with `rowLeading`,
because an in-row comment is a comment and not a comment row.

**O-080 (finding 720) — the record's home is one directory deep.** The boundary became a refusal: a
directory under `docs/progress/` is asked whether it holds a file named like the record, and a
closure log one level down is refused by name instead of being walked past. The shipped tree has no
such directory.

**O-082 (finding 721) — a record is found by its four columns in any order.** `recordTableUnderUnknownHeading`
matched the first cell `priority`; it now also refuses a table whose header names all four record
columns (`priority`, `item`, `state`, and `next step` or `next`) in any other order, and names the
shape it matched. A table naming fewer than four columns still passes.

**O-133 (finding 722) — a local action is refused a bound.** `budgetErrors` refuses a step whose
`uses:` names a path (`./`, `../`, `/`), whether it states its own `timeout-minutes` or inherits the
job's: the workflow carries a path and not the bytes, so no reading of this file can say what ran.
A remote action still prices by repository and version, and no step in the workflow uses a local
action today.

**The reading.** The 84th reading (run `51471666285`, commit `2b9bfac7`, 2 of 10 jobs printed a
machine line) is recorded and `lane-drift` eligible 34 -> **35**. The live list reads **40** entries
open; 108 closures are in the record. The suite reads 7,511 core tests (+12), 7,720 cli/others
unchanged, `Test lines` 129,260 -> **129,425** core. All gates green; coverage unchanged.

### Readings

> Ledger for `v3.197`.

| item | value |
| --- | --- |
| the subject | four internal entries closed in one round: in-row shell `#`, a record one directory down, a table found by its four columns, and a local action refused a bound (findings 719-722) |
| the string | `echo hi  # why` is a shell comment; `archive/closed-03.md` refused one directory down; a reordered four-column header refused; `uses: ./tools/gate` refused a bound |
| the assertion | fixtures red before each change and green after; 12 new tests; remote action still priced; census still sums |
| `core` test suite | **277 files, 7,511 tests passed** (at v3.197) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.197) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.197) |
| repo test suite | **281 files, 7,731 tests passed** (at v3.197) |
| new tests | **7,499 -> 7,511 core (+12)**, **220 cli (+0)** |
| test lines | **129,260 -> 129,425 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51471666285`: **10 of 10 jobs success** -- recorded as the 84th reading; `lane-drift` eligible 34 -> **35**; the run of the commit that ships this round is recorded next |
| acceptance | findings 719-722 added under four clauses |

### What is not claimed

That the four entries were the only ones of their kind: the remaining 40 are either external waits
or decisions with no population in this tree, and each names its own condition. That the shell
reader parses every shell: it reads the one comment rule every POSIX shell shares, and a block of
another language still gets only the row-leading mark. No LLM call is added and the cost is zero.

## v3.198 — the reading of the round that closed four entries, and what is left

This round records the run of the commit that shipped v3.197 and writes nothing else: after the
four closures, every entry still on the live list is either an external wait or a question the
corpus has no population to decide.

**The reading.** Run `51477062869` (commit `f2cdb3b9`, **10 of 10 jobs success**) is recorded as
the **85th** reading: 10 jobs and 96 steps, **2 of 10** printed a machine line (`sensitivity` at
load 0.91 and `batteries` at load 1.4), and the rest are recorded as not measured. The longest
jobs were `sensitivity` at 357 s and `batteries` at 346 s; every job finished well inside its
bound, the narrowest margin being `gates-audit` at 283 s of a 29-minute bound. `lane-drift`
eligible 35 -> **36**.

**The live list.** It still reads **40** entries open, 108 closures in the record. Twelve name an
external dependency (O-001, O-002, O-003, O-007, O-010, O-012, O-014, O-015, O-022, O-089, O-090,
O-143); nine are frozen history a later round may not rewrite (O-008, O-013, O-085, O-086, O-088,
O-092, O-094, O-123, O-124); six wait on evidence this tree does not have (O-005, O-006, O-009,
O-017, O-018, O-087); and thirteen wait on a decision about structure or scope (O-016, O-019,
O-025, O-084, O-105, O-108, O-119, O-120, O-125, O-129, O-134, O-136, O-142). None of the forty is
a defect a round can fix against the tree and its rules, and this round does not pretend one is.

### Readings

> Ledger for `v3.198`.

| item | value |
| --- | --- |
| the subject | the reading of run `51477062869` and the standing of the remaining 40 entries |
| the string | `10 job(s) and 96 step(s) from run 51477062869; the history holds 85 reading(s)` |
| the assertion | the ledger holds 85 readings; `lane-drift` eligible 36; all gates green; coverage unchanged |
| `core` test suite | **277 files, 7,511 tests passed** (at v3.198) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.198) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.198) |
| repo test suite | **281 files, 7,731 tests passed** (at v3.198) |
| new tests | **7,511 core (+0)**, **220 cli (+0)** |
| test lines | **129,425 -> 129,426 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51477062869`: **10 of 10 jobs success** -- recorded as the 85th reading; `lane-drift` eligible 35 -> **36**; the run of the commit that ships this round is recorded next |
| acceptance | no clause added |

### What is not claimed

That the 40 remaining entries are all that a complete product would close: thirty-one of them are
questions this repository's rules leave open by design, and the twelve external waits are waits.
That this round measured anything new about the tree: it records a run whose tree is the one
v3.197 shipped. No LLM call is made and the cost is zero.

## v3.199 — two decisions in the product, two in the format, one stale claim, closed by measurement

The previous round read the 40 remaining entries as external waits, frozen history, missing
evidence or undecided structure. This round took the second half of that classification apart:
decisions are a round's to make, stale claims are a round's to measure, and frozen form is a
round's to normalize when nothing factual moves.

**O-018 (finding 723) — an absent level defaults to the higher of `medium` and the floor.**
`projectDifficulty` published `medium` beside a `difficulty_floor` of `hard` for an unannotated
case. The decision among the three shapes in the entry is the default raised to the floor: a
stated level is left alone, an absent one is `max(medium, floor)`. The corpus holds 0 of 34 such
cases, so the fixtures are synthetic: a three-step unannotated case projects `hard / hard`, a
thin one stays `medium / easy`, and a stated `L4` above an `easy` floor stays `hard / easy`.

**O-120 (finding 724) — every bound's own multiple over its command's middle is printed.** The
range printed two extremes and left the rest derivable from `ci-readings.json` and printed by
nothing; a reader of the CI log holds the log and not the tree. The clause now lists every
bound's multiple, nearest first, in the range's own precision, excluding a `0 s` middle that has
no multiple. Two fixtures hold the order and the exclusion.

**O-025 (finding 725) — the empty exemption table and its proxy are retired.** Every exported
function of a data module is taken by a test that imports it. `crossesProcessBoundary` and the
empty table are gone; `FORMERLY_EXCUSED` keeps the nine names the table once excused and the test
asserts each is still taken by a test.

**O-086 (finding 726) — the numbered section headings use one separator.** The punctuation is
not a record, so the frozen volumes were normalized: **244** headings in eight volumes now read
`### Word · …`, and a test holds all **380** numbered section headings to that form. No number,
finding or heading level moved.

**O-005 (finding 727) — the five code-level fault names were already exported.** The taxonomy
exports all five names beside their tokens and the census prints them; the RCAEval target writes
the token because upstream's loader reads the directory grammar and has no prose field. The open
sentence's second clause was false and its first asked a target for what another export holds.

**The reading.** Run `51482510653` (commit `b6e5b605`, **10 of 10 jobs success**, 2 of 10 with a
machine line) is recorded as the **86th** reading; `lane-drift` eligible 36 -> **37**. The live
list reads **35** entries open; **113** closures in the record (148 = 35 + 113). Core tests 7,512
(+1), cli 220, repo 7,732; `Test lines` 129,426 -> **129,335** core. All gates green; coverage
unchanged.

### Readings

> Ledger for `v3.199`.

| item | value |
| --- | --- |
| the subject | five closures: default raised to the floor, each bound's middle printed, exemption table retired, heading separators normalized, fault names shown already exported (findings 723-727) |
| the string | `2.4x \`batteries / Narrow\`, 86x \`batteries / Wide\``; `### One · ...` across the volumes; `readCorpusFault('f3')?.name === 'Missing Function Call'` |
| the assertion | synthetic fixtures for the absent level; two fixtures for the middle list; the stricter export rule; 380 headings in one separator; names exported and printed |
| `core` test suite | **277 files, 7,512 tests passed** (at v3.199) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.199) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.199) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.199) |
| new tests | **7,511 -> 7,512 core (+1)**, **220 cli (+0)** |
| test lines | **129,426 -> 129,335 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51482510653`: **10 of 10 jobs success** -- recorded as the 86th reading; `lane-drift` eligible 36 -> **37**; the run of the commit that ships this round is recorded next |
| acceptance | findings 723-727 added under five clauses |

### What is not claimed

That the other 35 entries are decisions: they are external waits, frozen numbers a round may
not rewrite, or instruments nobody has built. That the 244 heading changes touch content: only
the separator and the section numeral spelling moved. No LLM call is made and the cost is zero.


## v3.200 — five decisions recorded, and the reading of the round that made them

The previous round's closures had five entries with a measured answer waiting: two of them are
questions a round may decide rather than wait on, and three are histories whose decision is that
the record as written is the record. This round decides them, records the reading of the round
that shipped v3.199, and leaves the remaining thirty to the external conditions they name.

**O-016 (finding 728) — the `terms` map stays a map.** Re-measured against the entry's own two
triggers: every key the aggregate reads has one producer in `score/official.ts`, the one key
computed twice (`explainability`) is a rate beside a pooled ratio, and `official.test.ts` pins
`report.breakdown.evidenceHits` on a real export. No second target reads a key another writes; the
summed `?? 0` is kept and both cast-free rewrites are rejected on that measurement.

**O-088 (finding 729) — the 203 rows with no closing reading stay unnamed.** Naming a run nobody
wrote down would be writing a recording from memory; the gap stays a distance printed at every
run, and `R11` remains scoped to the newest round.

**O-092 (finding 730) — the five rows one behind stay as written.** The rule arrived at v3.121
and reads only the round that can still be written; the five rows (`v3.116`..`v3.120`) are not
rewritten to satisfy it, and the asymmetry is stated in the acceptance record.

**O-094 (finding 731) — a closure lives in the record live when it was written.** The thirty
struck entries in rounds' `### Left open` before the v3.111 split stay there; the record of
closures covers post-split closures and the population line says where the thirty live.

**O-134 (finding 732) — the workflow reader keeps one indentation contract.** The floor added at
v3.149 names a step, key or bound at another indent instead of skipping it; an indentation-aware
parser would rewrite the reader every gate depends on and is not taken.

**The reading.** Run `51491646272` (commit `29ec9bad`, **10 of 10 jobs success**, 2 of 10 with a
machine line) is recorded as the **87th** reading: 10 jobs and 96 steps, `sensitivity` at load
1.02 and `batteries` at load 1.28; longest jobs `batteries` at 339 s of 3 600 s and `sensitivity`
at 314 s of 3 240 s. `lane-drift` eligible 37 -> **38**. The live list reads **30** entries open;
**118** closures in the record (148 = 30 + 118). Core tests 7,512 (+0), cli 220 (+0), repo 7,732;
`Test lines` 129,335 -> **129,336** core. All gates green; coverage unchanged.

### Readings

> Ledger for `v3.200`.

| item | value |
| --- | --- |
| the subject | five closures decided and recorded: terms map kept, gap left as distance, frozen rows left as written, pre-split closures kept in their rounds, one indentation contract (findings 728-732) |
| the string | `10 job(s) and 96 step(s) from run 51491646272; the history holds 87 reading(s)` |
| the assertion | 87 readings in the ledger; `lane-drift` eligible 38; 30 entries open; all gates green; coverage unchanged |
| `core` test suite | **277 files, 7,512 tests passed** (at v3.200) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.200) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.200) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.200) |
| new tests | **7,512 core (+0)**, **220 cli (+0)** |
| test lines | **129,335 -> 129,336 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51491646272`: **10 of 10 jobs success** -- recorded as the 87th reading; `lane-drift` eligible 37 -> **38**; the run of the commit that ships this round is recorded next |
| acceptance | findings 728-732 added under five clauses |

### What is not claimed

That the thirty remaining entries are all that a complete product would close: twelve are
external waits, nine are frozen history, six wait on evidence and three wait on a structural
rewrite none of this round makes. That a decision is a code change: four of these five changed no
code, and the fifth changed one test's comment count. No LLM call is made and the cost is zero.


## v3.201 — six decisions recorded, the currency line and the span rule settled, and reading 88

The previous round's decisions left six entries whose answer is a rule rather than an external input:
two are the currency line and the span a ledger row measures against, three are a history that must be
told as a distance or a judgement rather than repaired, and one is a census that already checks both
states it can see. This round decides them, repairs the acceptance headings the earlier rounds left
unindexed, and records the reading of the round that shipped v3.200.

**O-008 (finding 733) — attempts before the tip field keep `rev: null`.** The recorder fills the tip
from the next attempt on; the attempt that carries a push cannot name it, and `publish-readings` prints
how many attempts name a tip beside the count. No backfill.

**O-013 (finding 734) — the stamp counts, closures attest the reading.** The header stamp is arithmetic
the guard recomputes; a round's act of reading is attested by the closures it writes, each resolved
through `Closed by finding N` against the audit, and by its ledger row.

**O-084 (finding 735) — entries name no raising round.** The live list holds the present; a round's
opening is visible in its ledger row and its diff, and the owner of a residual is recorded when it stops
being open. No round field is added to entries.

**O-085 (finding 736) — a digit-move cannot reach an assertion's subject.** All 240 digit-leading
assertion literals move red; the semantic half (finding 589's assertion counted the wrong list) is
repaired one assertion at a time and no mechanical rule claims the remaining population.

**O-119 (finding 737) — a silence sentence is a judgement the census checks in both visible states.**
A silent noun printed again is refused (`is printed again, and the record already says when it can be
silent`); a committed noun with neither print nor sentence is refused. Counting rounds absent would turn
a reason into a deadline and is not added.

**O-125 (finding 738) — a measured span is the record, the count that contradicts it is repaired.** No
per-row commit history is stored; a refusal names both numbers and the measured side the rule fixes.

**The acceptance index.** The clauses v3.199 through v3.200 appended were written as `##` headings, which
the shape gate reads as a section close rather than a clause; this round rewrote the sixteen as
`### <title> (vX.YY)` with their finding address, so the file now indexes **86 clauses across 55 rounds**,
`v3.62` to `v3.201`, and all sixteen are held by the same address-and-round rule as the first seventy.

**The reading.** Run `51494043600` (commit `8b4146f9`, **10 of 10 jobs success**, 2 of 10 with a machine
line) is recorded as the **88th** reading: 10 jobs and 96 steps, `sensitivity` at load 0.79 and
`batteries` at load 1.35; longest jobs `batteries` at 335 s of 3 600 s and `sensitivity` at 296 s of
3 240 s, `cold-tree` 36 s of 1 200 s the widest multiple under its bound at 33.3x. `lane-drift`
eligible 38 -> **39**. The live list reads **24** entries open; **124** closures (148 = 24 + 124). Core
tests 7,512 (+0), cli 220 (+0), repo 7,732; `Test lines` 129,336 -> **129,337** core. All gates green;
coverage unchanged.

### Readings

> Ledger for `v3.201`.

| item | value |
| --- | --- |
| the subject | six decisions closed: attempt tips from the next attempt, stamp counts and closures attest, no raising round on entries, digit-move reaches no subject, silence sentence checked both visible ways, measured span is the record (findings 733-738) |
| the string | `10 job(s) and 96 step(s) from run 51494043600; the history holds 88 reading(s)` |
| the assertion | 88 readings in the ledger; `lane-drift` eligible 39; 24 entries open; 86 acceptance clauses indexed; all gates green; coverage unchanged |
| `core` test suite | **277 files, 7,512 tests passed** (at v3.201) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.201) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.201) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.201) |
| new tests | **7,512 core (+0)**, **220 cli (+0)** |
| test lines | **129,336 -> 129,337 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51494043600`: **10 of 10 jobs success** -- recorded as the 88th reading; `lane-drift` eligible 38 -> **39**; the run of the commit that ships this round is recorded next |
| acceptance | findings 733-738 added under six clauses; sixteen earlier clauses re-headed into the indexed form (86 clauses, 55 rounds) |

### What is not claimed

That the twenty-four remaining entries are all a complete product would leave open: twelve are external
waits, four wait on evidence or a measurement, and eight wait on a structural decision or rewrite this
round does not take. That the sixteen re-headed clauses changed a rule: only the heading level, the
round and the index entry changed; their text is as the rounds wrote it. No LLM call is made and the
cost is zero.

## v3.202 — eight decisions recorded, the hidden clauses indexed, and the span's scope read

The previous round left eight entries whose answer was a decision or a small repair, plus two about the
acceptance file's shape. This round decides them, repairs the shape rule that let thirty-five clauses hide,
and records the reading of the round that shipped v3.201.

**O-019 (finding 739) — the clauses written at `##` are `###` now, and the hole is a refusal.** The shape
gate treats `##` as the end of a clause; thirty-five written there from v3.161 to v3.197 were read by no
rule and held by no index. They are `### <title> (vX.YY)` now (one names its widening), `STANDING` declares
the sixteen `##` sections that remain, any other `##` is refused by name, and the index went **86 -> 121**
clauses (**55 -> 85** rounds) before this round's eight joined it.

**O-105 (finding 740) — one file, and the case stays in the clause.** The gate's address rule reads the
address out of the clause's own body; a rule whose case lived in another file would be a rule the gate
cannot check. The index is the rules view.

**O-108 (finding 741) — the two spawners stay in `lint`, measured.** On this tree the seven other members
cost **0.42 s** together and `verify-site-proofs` **101.90 s**; reading 89 measured the step at 163 s against
`verify`'s 35 s prefix. The two comments counting seven members are corrected to eight.

**O-123 (finding 742) — a named span's scope is checked.** 17 of the 128 suite spans name a scope
(`7,252 -> 7,277 core`); the reader holds a named span to that scope's count and refuses a mismatch. The
111 unnamed spans stay derived -- 127 spans at v3.201 (126 core, 1 repo).

**O-124 (finding 743) — counted, not reconstructed.** 35 rows publish no before-count and 2 spans count one
file; both stay as written and are counted on the green line.

**O-009 (finding 744) — the mutation claim is single substitution.** 78 pairs of the battery's own
substitutions, 78 red at v3.57; a pair of edits outside the battery is a mutant outside the battery.

**O-006 (finding 745) — existence and execution are two instruments.** The enumeration names every export,
`export-surface-enumerated.test.ts` asserts the function threshold is 100, and
`pack-manifest-completeness.test.ts` covers `index.ts`; no third instrument.

**O-136 (finding 746) — `provedBy` is refused.** Naming the proving test is a mutation to run; the price
(282 s for thirty claims, `--bail` 1382.7 -> 577.1 s at v3.153) is stated and accepted.

**The reading.** Run `51498764055` (commit `f1cc7a4a`, **10 of 10 jobs success**, 2 of 10 with a machine
line) is recorded as the **89th** reading: 10 jobs and 96 steps, `sensitivity` at load 0.79 and `batteries`
at load 1.35; longest jobs `batteries` at 335 s of 3 600 s and `sensitivity` at 296 s of 3 240 s,
`cold-tree` 36 s of 1 200 s the widest multiple under its bound at 33.3x. `lane-drift` eligible 39 ->
**40**. The live list reads **16** entries open; **132** closures (148 = 16 + 132). Core tests 7,512 ->
**7,519** (+7), cli 220 (+0), repo 7,739; `Test lines` 129,337 -> **129,407** core.

### Readings

> Ledger for `v3.202`.

| item | value |
| --- | --- |
| the subject | eight closures decided and recorded: thirty-five hidden clauses headed and the index rebuilt, one file with the case in the clause, the spawners stay in `lint` at 0.42 s of 102.3 s, a named span held to its scope, delta-only rows and file spans counted, single-substitution mutation claim, existence and execution as two instruments, `provedBy` refused (findings 739-746) |
| the string | `10 job(s) and 96 step(s) from run 51498764055; the history holds 89 reading(s)` |
| the assertion | 89 readings in the ledger; `lane-drift` eligible 40; 16 entries open; 129 acceptance clauses indexed; all gates green |
| `core` test suite | **277 files, 7,519 tests passed** (at v3.202) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.202) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.202) |
| repo test suite | **281 files, 7,739 tests passed** (at v3.202) |
| new tests | **7,512 -> 7,519 core (+7)**, **220 cli (+0)** |
| test lines | **129,337 -> 129,407 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51498764055`: **10 of 10 jobs success** -- recorded as the 89th reading; `lane-drift` eligible 39 -> **40**; the run of the commit that ships this round is recorded next |
| acceptance | findings 739-746 added under eight clauses; 35 clauses re-headed `### <title> (vX.YY)` and indexed, 86 -> 129 clauses |

### What is not claimed

That the sixteen remaining entries are all a complete product would close: twelve are external waits and
four are this round's next decisions (O-017, O-087, O-129, O-142). That the step's name names all eight
members of `lint`: it omits `unsafe shell`, and a rename is refused before a run can record it. No LLM
call is made and the cost is zero.

## v3.203 — four decisions: window prose, the rehearsal's reds, the worker cap, the tree a gate measured

The sixteen entries left at v3.202 were twelve external waits and this round's four decisions. They are
decided, and the reading of the round that shipped v3.202 is recorded.

**O-017 (finding 747) — a window's endpoints are data where they are claimed.** Thirty-four cases carry
`window.start` / `window.end`; the corpus holds 138 checkpoints (91 series, 11 derived, 26 configuration,
10 log), 5 episodes state a length with role `episode`, and one configuration checkpoint cites
`durationMinutes`, which the duration rule compares with the window's samples. No `windowRef` is added: a
copy of the endpoints would need the check the copy was meant to supply. Prose is description -- 22
clock-time strings outside window and time fields, 3 in checkpoint descriptions, 17 with a duration word;
the two v3.73 spans were prose.

**O-087 (finding 748) — the two reds were a red tree.** Five rehearsals gave three greens (267 / 262 /
263 s) and two reds at `lint`, both on a tree deliberately carrying a red test, each ending
`verify-site-proofs: FAILED -- 13 problem(s)`. The aggregate has eight members; no red without a red tree
has appeared, this round's `pnpm lint` included. The report stays: step, where, command, exit code; the
step's words are inherited at the terminal.

**O-129 (finding 749) — the cap is the CPU allowance.** On this box `availableParallelism()` is 5 and the
cgroup v1 quota 4, so `workerCount(5, 4)` is 3; 2 workers was 7,183 of 7,183 green, 3 workers was 7,007
of 7,007 green in 92 s after three consecutive runs with four or five `STACK_TRACE_ERROR` files, and CI's
4-vCPU runner is green at the same count. No load-average cap (a verdict about the host's tenants) and no
per-file hook budget (the four `beforeAll` hooks spawn no package manager or compiler).

**O-142 (finding 750) — a receipt, not a digest.** A dirty start already withholds the receipt with the
sentence that what ran cannot be pushed, and `verify:local` prints `receipt: none — <why>`; an untracked
path is refused in both modes since v3.152. No verdict is refused for a tracked edit (that is the round's
feedback loop), and a tracked ledger file cannot state the digest of the tree that contains it; the
comparable identity is the receipt or the commit's tree.

**The reading.** Run `51507238771` (commit `c4970c2e`, **10 of 10 jobs success**, 2 of 10 with a machine
line) is the **90th** reading: 10 jobs and 96 steps, `sensitivity` at load 1.3 and `batteries` at 1.63;
longest jobs `sensitivity` 361 s of 3 240 s and `batteries` 331 s of 3 600 s, `backend` 41 s of 2 160 s
the widest multiple under its bound at 52.7x. `lane-drift` eligible 40 -> **41**. The live list reads
**12** entries open; **136** closures (148 = 12 + 136).

### Readings

> Ledger for `v3.203`.

| item | value |
| --- | --- |
| the subject | four closures decided and recorded: window endpoints stay one data home, the rehearsal's two reds were a red tree, the worker cap stays CPU-derived, a receipt rather than a digest names the measured tree (findings 747-750) |
| the string | `10 job(s) and 96 step(s) from run 51507238771; the history holds 90 reading(s)` |
| the assertion | 90 readings in the ledger; `lane-drift` eligible 41; 12 entries open; 133 acceptance clauses indexed; all gates green |
| `core` test suite | **277 files, 7,519 tests passed** (at v3.203) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.203) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.203) |
| repo test suite | **281 files, 7,739 tests passed** (at v3.203) |
| new tests | **7,519 core (+0)**, **220 cli (+0)** |
| test lines | **129,407 -> 129,408 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
| CI | run `51507238771`: **10 of 10 jobs success** -- recorded as the 90th reading; `lane-drift` eligible 40 -> **41**; the run of the commit that ships this round is recorded next |
| acceptance | findings 747-750 added under four clauses; 129 -> 133 clauses |

### What is not claimed

That the twelve remaining entries are decidable here: each is an external wait (O-001, O-002, O-003,
O-007, O-010, O-012, O-014, O-015, O-022, O-089, O-090, O-143) and none is worked. That prose naming a
wrong time is detected; that 3 workers is never red on this box; that a green `docs:check` on a dirty tree
proves the numbers equal the eventual commit. No LLM call is made and the cost is zero.

## v3.204 — the six shard slices are release artifacts, five Chaos Mesh kinds inject on a cluster, and the other five targets have endpoints

O-002 and O-003 were listed as external dependencies and were not: the PAT is an admin of the six
shard repositories, and a GitHub runner can provision a one-node kind cluster with Chaos Mesh. Both
were done this round, and a web search found that the five remaining score targets also have public
endpoints. O-001 stays open because no fetch mode here reads them yet.

**O-002 (finding 751) — the shard repositories publish the slice, and the fetch reads it.** Each of the six
`AgentiX-E/openrca-*` shard repositories now publishes its slice as the `dataset-v1` release asset
`slice.tar.gz` beside a `manifest.json` (schema `rca-bench-shard-artifact/1`). The six archive sizes are
telecom early 1,037,283,986, telecom late 1,166,565,675, market cloudbed-1 1,410,858,813, cloudbed-2
1,470,460,524, bank early 1,518,274,185 and bank late 1,233,009,394 bytes, each under the 2 GB ceiling
and each digest taken from the release API and pinned in `golden-master/official-assets.json` under the
`openrca-1.0` anchor -- 17 fetchable assets in all, six targets declared unfetchable. `fetch-official.mjs`
recognises `.tar.gz`, unpacks with `tar -xzf`, and a real fetch of telecom-dates-early verified
1,037,283,986 bytes and extracted a 5.6 GB tree. O-002 is closed; the round trip has not been run on
the six slices yet.

**O-003 (finding 752) — all five kinds inject on a kind cluster.** `.github/workflows/injection-cluster.yml`
runs on `workflow_dispatch`, creates a one-node kind cluster on `ubuntu-latest`, installs Chaos Mesh
2.8.10 and runs `scripts/verify-injection-on-cluster.mjs` over the five planned documents against a
running pod. The first run, `51518707283`, failed on `disk`: the admission webhook refused with
`Spec.Errno: Invalid value: 0: action fault: errno 0 is not supported`; and the status reader looked for
`status.experiment.phase` where the CRD writes `status.conditions[]`. Both were product defects: `ioSpec`
now emits `errno` (EIO, 5, by default; a positive integer override is honoured) and `readInjectionStatus`
reads `status.conditions[]` first, falling back to the legacy `phase`. Tests were written red first. Run
`51519114893` passed all five kinds (`AllInjected`, 5 of 5). The script prints one JSON report and sets
no exit status; the workflow asserts `passed == total` and the script is registered as a `tool` in
`scripts-are-classified.test.ts`. O-003 is closed.

**O-001 stays open (finding 753) — the five other targets have endpoints.** OpenRCA 2.0, RCA100,
AIOps2025, Cloud-OpsBench and ITBench each have a verified public endpoint or dataset (findings hold
the URLs, digests and HTTP checks), so the earlier premise that they have no accessible source was wrong.
What is missing is a fetch mode here for a Hugging Face tree, an OSS prefix or a GitLab set of daily
archives, and for that reason the fourth anchor still rests on the synthetic path for those five targets.
OpenRCA 1.0 is no longer in that list: its six slices are fetchable. `docs/target-formats.md` now reads
four of nine targets pinned and has an L4 status guard reading; the live list carries O-001 rewritten.

**The reading.** Run `51511467613` (commit `d60dce3c`, **10 of 10 jobs success**, 2 of 10 with a machine
line) is the **91st** reading: 10 jobs and 96 steps, `sensitivity` at load 0.68 and `batteries` at 1.75;
longest jobs `sensitivity` 302 s of 3 240 s and `sensitivity-shard` 312 s of 2 400 s, `batteries` 236 s of
3 600 s, `backend` 39 s of 2 160 s the widest multiple under its bound at 55.4x. `lane-drift` eligible
41 -> **42**. The live list reads **10** entries open; **138** closures (148 = 10 + 138).

### Readings

> Ledger for `v3.204`.

| item | value |
| --- | --- |
| the subject | two closures and one kept open: the six shard slices are release artifacts the fetch reads, all five Chaos Mesh kinds inject on a kind cluster, and the other five targets have verified endpoints (findings 751-753) |
| the string | `10 job(s) and 96 step(s) from run 51511467613; the history holds 91 reading(s)` |
| the assertion | 91 readings in the ledger; `lane-drift` eligible 42; 10 entries open; 136 acceptance clauses indexed; all gates green |
| `core` test suite | **277 files, 7,526 tests passed** (at v3.204) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.204) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.204) |
| repo test suite | **281 files, 7,746 tests passed** (at v3.204) |
| new tests | **7,519 -> 7,526 core (+7)**, **220 cli (+0)** |
| test lines | **129,408 -> 129,534 core**, **4,089 cli** |
| `Source lines` | **37,916 -> 37,963**; `Source files` **104**; `Tracked files` **716 -> 719** |
| CI | run `51511467613`: **10 of 10 jobs success** -- recorded as the 91st reading; `lane-drift` eligible 41 -> **42**; the run of the commit that ships this round is recorded next |
| acceptance | findings 751-753 added under three clauses; 133 -> 136 clauses |

### What is not claimed

That the five remaining targets are fetchable here (O-001 stays open: their endpoints were verified,
not their fetch), or that the six shard round trips have been run (only the fetch and unpack were). That
the cluster workflow runs on every push: it is `workflow_dispatch` only, and its five kinds passed on
run `51519114893`. That a green `docs:check` on a dirty tree proves the numbers equal the eventual
commit. No LLM call is made and the cost is zero.

## v3.205 — OpenRCA 1.0 round-trips 22 of 22 at oracle 1.00, and the phrase rule stops refusing upstream's own tasks

The fourth anchor now has a real-corpus reading for OpenRCA 1.0 as well as the three RCAEval anchors: the
early Telecom slice was fetched, sliced, ingested, exported and scored end to end, and the first run
exposed a product defect in the structural contract that only real upstream task text could find.

**Finding 754 — the 92nd reading.** Run `51531477605` (commit `1455e3af42e1…`, 10 of 10 jobs, 96 steps,
2 of 10 machine lines; `sensitivity` load 1.64, `batteries` load 1.65, 16,366,604 kB) is recorded in
`golden-master/ci-readings.json`, and `lane-drift` now prices **43** eligible readings (50..92).

**Finding 755 — `answer-key-isolated` refused 51 of 51 upstream tasks.** The check was a whole-cell phrase
match on `root cause component|reason|occurrence`, and upstream names the criterion it asks for in every
instruction (*"identify the root cause reason"*). It now requires the criterion **and** its scored value
in the same cell, with two tests written red first (an upstream-style task passes; `"The root cause
component is order"` still fails). `docs/targets/openrca-1.0.md` was corrected with it (finding 757: it
still named `occurrence_datetime` and the old phrase rule).

**Finding 756 — the round trip.** `fetch-official.mjs --asset <id>` selects one slice of an anchor (two
tests); a real fetch of `openrca-telecom-dates-early` verified 1,037,283,986 bytes and extracted 5.6 GB.
`gen-openrca-cases.mjs` (14 tests) pairs upstream's unkeyed `query.csv`/`record.csv` by row order and
refuses any pair whose task text contradicts the record's clock or day: **22** cases of 51 label rows in
the slice's five dates, 0 refused. `openrca-roundtrip.mjs` (9 tests) slices each date's tables in one
pass, expands the wide `metric_app.csv` into four readings, ingests with zero quarantine, checks zero
loss, runs the 14 structural checks and scores with the official rule: **22 of 22 at `oracle=1.00`**, 0
failed, **18,139,951 signals**, 131 case files, 51,861,093 rows read / 18,137,752 kept, peak heap
3,837 MB, slowest case 21.3 s, 346.7 s of case work inside 8 min 4 s. Both scripts are registered
`gate`; `gate-sites.json` moves 157 -> 160 sites and 177 -> 180 calls; the `sensitivity-costs.json`
witness lines for `fetch-official.mjs` moved with it and the two new test files were priced.

**The reading.** Run `51531477605` is the **92nd** reading (10 of 10 jobs, 96 steps); `lane-drift`
eligible 42 -> **43**. The live list still reads **10** entries open and **138** closures (148 = 10 + 138).

### Readings

> Ledger for `v3.205`.

| item | value |
| --- | --- |
| the subject | one real-corpus reading for OpenRCA 1.0 and the defect it exposed: 22 of 22 cases at `oracle=1.00`, and `answer-key-isolated` now requires the criterion beside its scored value (findings 754-757) |
| the string | `10 job(s) and 96 step(s) from run 51531477605; the history holds 92 reading(s)` |
| the assertion | 92 readings in the ledger; `lane-drift` eligible 43; 10 entries open; 140 acceptance clauses indexed; all gates green |
| `core` test suite | **279 files, 7,553 tests passed** (at v3.205) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.205) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.205) |
| repo test suite | **283 files, 7,773 tests passed** (at v3.205) |
| new tests | **7,526 -> 7,553 core (+27)**, **220 cli (+0)** |
| test lines | **129,534 -> 130,147 core**, **4,089 cli** |
| `Source lines` | **37,963 -> 37,984**; `Source files` **104**; `Tracked files` **719 -> 723** |
| CI | run `51531477605`: **10 of 10 jobs success** -- recorded as the 92nd reading; `lane-drift` eligible 42 -> **43**; the run of the commit that ships this round is recorded next |
| acceptance | findings 754-757 added under four clauses; 136 -> 140 clauses |

### What is not claimed

That the other five OpenRCA 1.0 slices have been round-tripped (only `telecom-dates-early` was), that the
five remaining score targets are fetchable here (O-001 stays open), or that the workflow fetches the
labels or runs this round trip on a runner yet. That `oracle=1.00` says a solver was right: the answer key
is derived from the descriptor, so 1.00 says the export is scorable against real telemetry. That a green
`docs:check` on a dirty tree proves the numbers equal the eventual commit. No LLM call is made and the
cost is zero.

## v3.206 — OpenRCA 1.0's Telecom system round-trips all 51 cases, and the next slice shows the three systems do not share a schema

The fourth anchor now covers every Telecom case OpenRCA 1.0 publishes, and the attempt to move on found
two more product-level gaps: a slice can put its telemetry under a cluster directory, and the corpus has
trace spans with no source component.

**Finding 758 — the 93rd reading.** Run `51545818799` (commit `e348b741ce6e…`, 10 of 10 jobs, 96 steps,
2 of 10 machine lines; `sensitivity` load 0.62, `batteries` load 1.78, 16,366,600 kB) is recorded in
`golden-master/ci-readings.json`, and `lane-drift` now prices **44** eligible readings (50..93).

**Finding 759 — a slice can keep its telemetry under a cluster directory.** Market splits into
`Market/cloudbed-1` and `Market/cloudbed-2`, and the shard archive keeps upstream's path. Both scripts
assumed `<System>/telemetry`: `gen-openrca-cases.mjs` now finds the telemetry root at depth one or two,
writes `slice.telemetryRoot` and builds the case id from the full root slug; `openrca-roundtrip.mjs`
reads the field (falling back to `<system>`) and refuses a root outside the slice. Three gen tests and
two roundtrip tests drive the shape and both refusals.

**Finding 760 — a trace span with no source component quarantined the case.** The first round trip over
`telecom-dates-late` failed 7 of 29 cases with `missing service name`: Telecom's late dates carry `CSF`
and `FlyRemote` spans whose `cmdb_id` and `dsName` are both empty. The slicer now drops a trace row with
an empty `cmdb_id` and counts it per table as `dropped`, so `total = kept + dropped` (197 dropped across
the slice, 184 on 2020_05_27 and 13 on 2020_05_28); the test written red first still scores 1.00 and
reads `{ total: 2, kept: 1, dropped: 1 }`.

**Finding 761 — Telecom is complete.** `telecom-dates-late` holds 29 of the 51 Telecom label rows, 0
refused; it round-tripped **29 of 29 at `oracle=1.00`** with **22,808,039 signals**, 174 case files,
60,063,997 rows read / 22,805,114 kept, peak heap 3,608 MB (`telecom-2020_05_27-0539`), slowest case
19.6 s, 417.2 s of case work inside 9 min 44 s wall time. With `telecom-dates-early`'s 22 that is **51 of
51 cases at `oracle=1.00`**; `docs/target-formats.md`'s L4 row says so.

**Finding 762 — the three systems do not share a telemetry schema.** The next slice failed with
`2022_03_20/trace_span.csv: no 'startTime' column`. Market's metrics are `timestamp,cmdb_id,kpi_name,value`
plus a wide `service,timestamp,rr,sr,mrt,count` and its trace is
`timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span`; Bank's
`metric_app.csv` is `timestamp,rr,sr,cnt,mrt,tc` and its trace is
`timestamp,cmdb_id,parent_id,span_id,trace_id,duration` with no span name and no status column. The four
Market and Bank slices hold 284 label rows and have not been run; **O-149** records the limit, and
O-001's bracket (the five remaining score targets) is unchanged. The live list reads **11** entries open
and **138** closures (149 = 11 + 138).

### Readings

> Ledger for `v3.206`.

| item | value |
| --- | --- |
| the subject | OpenRCA 1.0's Telecom system complete at 51 of 51 cases, the cluster-root and empty-service defects the next slices exposed, and the schema divergence behind the four remaining slices (findings 758-762) |
| the string | `10 job(s) and 96 step(s) from run 51545818799; the history holds 93 reading(s)` |
| the assertion | 93 readings in the ledger; `lane-drift` eligible 44; 11 entries open; 145 acceptance clauses indexed; all gates green |
| `core` test suite | **279 files, 7,557 tests passed** (at v3.206) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.206) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.206) |
| repo test suite | **283 files, 7,777 tests passed** (at v3.206) |
| new tests | **7,553 -> 7,557 core (+4)**, **220 cli (+0)** |
| test lines | **130,147 -> 130,223 core**, **4,089 cli** |
| `Source lines` | **37,984**; `Source files` **104**; `Tracked files` **723** |
| CI | run `51545818799`: **10 of 10 jobs success** -- recorded as the 93rd reading; `lane-drift` eligible 43 -> **44**; the run of the commit that ships this round is recorded next |
| acceptance | findings 758-762 added under five clauses; 140 -> 145 clauses |

### What is not claimed

That the four Market and Bank slices have been round-tripped (O-149: their telemetry uses different table
schemas, and Bank's trace has no span name or status column), that Market and Bank's `log/` tables are
read by the adapter (they are not), that the five remaining score targets are fetchable here (O-001 stays
open), or that the workflow fetches the labels or runs this round trip on a runner yet. That
`oracle=1.00` says a solver was right: the answer key is derived from the descriptor. That a green
`docs:check` on a dirty tree proves the numbers equal the eventual commit. No LLM call is made and the
cost is zero.


## v3.207 — OpenRCA 1.0's six shard slices round-trip at 335 of 335, and three telemetry schemas meet one adapter

The OpenRCA 1.0 bracket was 51 of 51 on Telecom and 284 unrun Market and Bank label rows. This round
gives the round trip a per-system table schema, repairs two window defects the Market slices exposed, and
reads all six slices to the end.

**Finding 763 — the 94th reading.** Run `51557676841` (commit `e77321accb2d…`, 10 of 10 jobs, 96 steps,
2 of 10 machine lines; `sensitivity` load 1.00, `batteries` load 1.77, 16,366,600 kB) is recorded in
`golden-master/ci-readings.json`, and `lane-drift` now prices **45** eligible readings (50..94).

**Finding 764 — the three systems' metric and trace tables are adapted to one layout.** Market's wide
`service,timestamp,rr,sr,mrt,count` and Bank's wide `timestamp,rr,sr,cnt,mrt,tc` plus their long
`timestamp,cmdb_id,kpi_name,value` tables all write the one long layout; trace tables write the one trace
layout. Quoted metric names (`"istio_tcp_sent_bytes.UF,URX"`), Bank's mixed second and millisecond epochs,
Market's `0`/`200`/`Ok`/integer status codes, and Bank's absent span name (`unknown`) and status are
handled; an unknown system or a missing declared column is refused by name. Both Market slices
round-tripped clean: **70 of 70** and **78 of 78 at `oracle=1.00`** (53,386,098 signals, 888 case files,
66,044,459 rows read / 42,846,977 kept, peak heap 3,605 MB).

**Finding 765 — a half-hour that crosses midnight ended before it began.** `gen-openrca-cases.mjs` paired
Market's `00:00` end with the record's date, so a `23:30 to 00:00` window ended 23.5 hours before it
started and its case got no rows. Both wall clocks are now parsed from the period string; the red-first
test asserts the next-day end, and all 284 Market and Bank descriptors have `end > start`.

**Finding 766 — two cases sharing a half-hour left the second with no rows.** Market's `task_3` names two
failures in one window; 13 pairs in `cloudbed-1` share a half-hour. The slicer used `windows.find(...)`
and wrote each row to the first case only, so 13 cases read an empty slice. It now filters every matching
window and writes the row to each; the test written first expects two cases, two lines each, 6 signals.

**Finding 767 — Bank completes the corpus at 335 of 335.** Bank's `dates-late` **56 of 56** and
`dates-early` **80 of 80 at `oracle=1.00`** (79,103,635 signals, 408 case files, 219,993,197 rows read /
72,826,190 kept), and Telecom's re-read through the normaliser still holds **51 of 51**. Six slices:
**335 of 335 at `oracle=1.00`**, 0 failed, 397,962,746 rows read / 156,816,033 kept / 197 dropped,
173,437,723 signals, 1,601 case files. `O-149` is closed; the unread `log/` tables are entered as
**O-150**; O-001 and the L4 row say 335 of 335 with the five remaining score targets still unfetched.

### Readings

> Ledger for `v3.207`.

| item | value |
| --- | --- |
| the subject | OpenRCA 1.0's six shard slices complete at 335 of 335, the three-system table adapter and the two window defects the Market slices exposed (findings 763-767) |
| the string | `10 job(s) and 96 step(s) from run 51557676841; the history holds 94 reading(s)` |
| the assertion | 94 readings in the ledger; `lane-drift` eligible 45; 11 entries open; 150 acceptance clauses indexed; all gates green |
| `core` test suite | **279 files, 7,562 tests passed** (at v3.207) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.207) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.207) |
| repo test suite | **283 files, 7,782 tests passed** (at v3.207) |
| new tests | **7,557 -> 7,562 core (+5)** |
| test lines | **130,223 -> 130,468 core** |
| `Source lines` | **37,984**; `Tracked files` **723** |
| CI | run `51557676841`: **10 of 10 jobs success** -- recorded as the 94th reading; `lane-drift` eligible 44 -> **45**; the run of the commit that ships this round is recorded next |
| acceptance | findings 763-767 added under five clauses; 145 -> 150 clauses |

### What is not claimed

That Market's `log_proxy.csv` or Bank's `log_service.csv` is read by the adapter (O-150: they are not,
and their quoted bodies can span lines), that the five remaining score targets are fetchable here
(O-001 stays open), or that the workflow fetches the labels or runs this round trip on a runner yet.
That `oracle=1.00` says a solver was right: the answer key is derived from the descriptor. That a green
`docs:check` on a dirty tree proves the numbers equal the eventual commit. No LLM call is made and the
cost is zero.

## v3.208 — OpenRCA 1.0's log tables read through a streaming RFC 4180 parser, and six slices hold 335 of 335

`O-150` held Market's `log_proxy.csv`/`log_service.csv` and Bank's `log_service.csv` unread because their
quoted bodies span lines. This round adds a streaming RFC 4180 parser and a per-system log schema,
buffers the slicer's writes, and re-runs all six shard slices with the log tables.

**Finding 768 — the 95th reading.** Run `51620943595` (commit `1ab8b6ae5862…`, 10 of 10 jobs, 96 steps,
2 of 10 machine lines; `sensitivity` load 1.09, `batteries` load 1.63, 16,366,600 kB) is recorded in
`golden-master/ci-readings.json`, and `lane-drift` now prices **46** eligible readings (50..95).

**Finding 769 — the log tables are read through a streaming RFC 4180 parser.** `csvRecordParser()` is a
character state machine fed 64 KiB at a time: quoted multi-line bodies, doubled quotes, commas and CRLF
inside quotes, blank records, and an unterminated quote refused at end of file. `SCHEMAS[system].log`
names `time`, `service` and `body`; rows write `timestamp,service,message`, an empty `cmdb_id` is counted
as `dropped`, every matching window receives the row, and Telecom's `log: null` refuses a `log/` table by
name. Four red-first tests in `openrca-roundtrip.test.ts` cover Market's multi-line quoted body, Bank's
seconds epochs and empty body, a 65,500-character body crossing the read chunk, and the three refusals;
the file holds 20 tests. The refusal is a proved unguarded throw: `gate-sites.json` re-derived to 160 sites and 121
throws (88 unguarded), sensitivity re-measured 267 of 267 claims across 71 files.

**Finding 770 — a MiB buffer replaces one write per row.** The slicer opened a write stream per case and
table (32 open case directories in Market's log pass); the first log run had written 3.75 GB in 4 m 55 s
and had not finished the first date. Each writer now accumulates lines and flushes at 1 MiB with
`writeSync`.

**Finding 771 — Market round-trips both slices with logs.** `cloudbed-1` **70 of 70 at `oracle=1.00`**
(44,343,108 signals, 560 files, 59,388,046 rows read / 35,803,145 kept, log tables 25,772,490 read /
15,418,405 kept, peak heap 3,601 MB, slowest 45.0 s) and `cloudbed-2` **78 of 78 at `oracle=1.00`**
(55,083,103 signals, 624 files, 62,007,223 read / 43,655,524 kept, log tables 29,578,320 read /
21,193,287 kept, peak 3,533 MB, slowest 57.2 s).

**Finding 772 — Bank round-trips with logs, Telecom re-reads, six slices hold 335 of 335.** Bank
`dates-early` **80 of 80** (42,765,595 signals, 314 files, 125,802,675 read / 39,596,596 kept, log tables
10,404,441 read / 3,267,227 kept, peak 4,020 MB, slowest 39.5 s), `dates-late` **56 of 56** (43,853,743
signals, 224 files, 115,097,031 read / 40,389,448 kept, log tables 10,502,068 read / 3,692,627 kept, peak
4,427 MB, slowest 46.7 s). Telecom re-read unchanged: early 22 of 22 (18,139,951 signals, 131 files),
late 29 of 29 (22,808,039 signals, 174 files, 197 dropped). Six slices: **335 of 335 at `oracle=1.00`**,
0 failed, **474,220,065** rows read / **200,387,579** kept / **197** dropped, **226,993,539** signals,
**2,027** case files; log tables **76,257,319** read / **43,571,546** kept. `O-150` is closed; O-001 and
the L4 row carry the new totals.

### Readings

> Ledger for `v3.208`.

| item | value |
| --- | --- |
| the subject | OpenRCA 1.0's log tables through a streaming RFC 4180 parser, buffered slicer writes, and six slices at 335 of 335 (findings 768-772) |
| the string | `10 job(s) and 96 step(s) from run 51620943595; the history holds 95 reading(s)` |
| the assertion | 95 readings in the ledger; `lane-drift` eligible 46; 10 entries open; 155 acceptance clauses indexed; all gates green |
| `core` test suite | **279 files, 7,566 tests passed** (at v3.208) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.208) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.208) |
| repo test suite | **283 files, 7,786 tests passed** (at v3.208) |
| new tests | **7,562 -> 7,566 core (+4)** |
| test lines | **130,468 -> 130,722 core** |
| `Source lines` | **37,984**; `Tracked files` **723** |
| CI | run `51620943595`: **10 of 10 jobs success** -- recorded as the 95th reading; `lane-drift` eligible 45 -> **46**; the run of the commit that ships this round is recorded next |
| acceptance | findings 768-772 added under five clauses; 150 -> 155 clauses |

### What is not claimed

That the log tables change a solver's answer: `oracle=1.00` is a descriptor-derived key, and the log rows
only count as signals. That a streaming parser handles every RFC 4180 extension (only quoting, doubled
quotes and CR/LF inside quotes are exercised). That the five remaining score targets are fetchable here
(O-001 stays open), or that the workflow fetches the labels or runs this round trip on a runner yet.
That a green `docs:check` on a dirty tree proves the numbers equal the eventual commit. No LLM call is
made and the cost is zero.

## v3.209 — OpenRCA 1.0's label tables become pinned assets, and a dispatched slice round-trips on the runner

The six shard slices round-tripped locally at 335 of 335, but the workflow that runs the
fourth anchor could not run them: it had no label fetch and no OpenRCA branch. This round
pins the eight label tables as registry assets, adds the slice-to-label fetch script, and
teaches `official-data.yml` to round-trip one slice per dispatch.

**Finding 773 — the 96th reading.** Run `51760863943` (commit `687dc7a11782…`, 10 of 10
jobs, 96 steps, 2 of 10 machine lines; `sensitivity` load 1.68, `batteries` load 1.63,
16,366,600 kB) is recorded in `golden-master/ci-readings.json`, and `lane-drift` now
prices **47** eligible readings (50..96).

**Finding 774 — the eight label tables are registry assets at the pinned upstream
revision.** `golden-master/official-assets.json` carries 25 fetchable assets now: the six
`openrca-1.0` slices plus `openrca-labels-{telecom,bank,market-cloudbed-1,market-cloudbed-2}-{query,record}`,
all eight pointing at `huggingface.co/datasets/cdreetz/OpenRCA/resolve/7a29a7c3600c…`
with measured bytes and sha256 (Telecom 20,356/3,030; Bank 56,803/8,668; Market 1
33,649/5,356; Market 2 36,012/6,027), `extractsTo: null`, the same upstream licence as
the slices. The file is 15,579 bytes, still metadata-only.

**Finding 775 — a slice names its label tables through one mapping and the existing
pins.** `scripts/fetch-openrca-labels.mjs` maps the six slice ids onto four systems,
asks `scripts/fetch-official.mjs` for each of the two label assets (forwarding
`--registry` when given, so the digest check is the fetcher's own), and renames the saved
file to `query.csv`/`record.csv` for the join. `--plan` prints the two asset ids without
fetching. Every refusal goes through one `fail()`, so the inventory moves to **161 sites
across 72 of 111 scripts** (`excluded.zero` 20 → 21, calls 180 → 182). Ten tests cover
the plan against the committed registry, both early/late pairings, both Market clusters,
four refusals and two loopback fetches; a real fetch through the registry pins verified
20,356 bytes (`query.csv`) and 3,030 bytes (`record.csv`) for the early Telecom slice.
`fetch-openrca-labels.mjs` is registered `gate`; `gate-costs.json` re-measured **72 of 72
gates caught**.

**Finding 776 — `official-data.yml` dispatches one OpenRCA slice.** `workflow_dispatch`
offers `openrca-1.0` beside the three RCAEval anchors and a `slice` choice listing all
six registry slices (default `openrca-telecom-dates-early`). The fetch step adds
`--asset "$SLICE"`, exports a `tag` (the slice id for OpenRCA, the anchor otherwise), and
the artefact is named by that tag. A guarded label step runs
`fetch-openrca-labels.mjs --slice "$SLICE" --out "$LABELS"`, with `LABELS=$RUNNER_TEMP/labels`
outside both the working tree and the report directory, so the answer key is never
uploaded. Guarded steps derive descriptors (`gen-openrca-cases.mjs --slice "$OFFICIAL_DIR"
--labels "$LABELS"`) and round-trip (`openrca-roundtrip.mjs`, 12288 MB heap, 240-minute
step bound); the three RCAEval-only steps carry the inverse guard. `official-data-openrca.test.ts`
holds five text rules with six mutation controls (12 tests), and
`official-data-destination.test.ts` grows from 17 to 19 tests: its path rule now checks
every `fetch-official.mjs` invocation writes to a declared destination, and its executed
naming step asserts the three new variables.

**Finding 778 — a dispatched run round-trips the slice on the runner.** Run `51768653496`
(anchor `openrca-1.0`, slice `openrca-telecom-dates-early`, 8 m 04 s) succeeded: the three
RCAEval-only steps skipped, the label fetch, descriptor derivation and OpenRCA round trip all
passed; **22 declared / 22 scored / 0 failed**, `oracle` 1.00 (`22` at 1), **18,139,951
signals**, **131** files, peak heap 6,063 MB of the 12,336 MB budget, slowest case 24.8 s.
The artefact `openrca-telecom-dates-early-round-trip` (4,410 bytes) holds `openrca-cases.json`,
`openrca-scores.json` and `pins.json` and no label CSV.

**Finding 777 — the header and O-001 stop saying the runner does not run OpenRCA.**
The workflow header's "What this workflow does not fetch" said the shard releases' round
trip was not run here (finding 751's statement, true then); it now says what a dispatch
fetches, keeps the five unfetchable targets pointed at the registry, and the
`workflow-claims.test.ts` assertion was rewritten to require the dispatch sentence and
the round trip. `O-001` moves from 17 to 25 fetchable assets and names the label fetch;
the five remaining targets stay open.

### Readings

> Ledger for `v3.209`.

| item | value |
| --- | --- |
| the subject | OpenRCA 1.0 label tables as pinned assets, `fetch-openrca-labels.mjs`, and the dispatched slice round trip in `official-data.yml` (findings 773-777) |
| the string | `node scripts/measure-ci-baseline.mjs 51760863943` recorded `10 job(s) and 96 step(s) from run 51760863943; the history holds 96 reading(s)` |
| the assertion | 96 readings in the ledger; `lane-drift` eligible 47; 10 entries open; 161 acceptance clauses indexed; all gates green |
| runner dispatch | run `51768653496`: `openrca-1.0` / `openrca-telecom-dates-early`, **success** in 8 m 04 s; 22 of 22 at `oracle=1.00`, 18,139,951 signals, 131 files, 6,063 MB peak heap; artefact `openrca-telecom-dates-early-round-trip` 4,410 bytes |
| `core` test suite | **281 files, 7,589 tests passed** (at v3.209) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.209) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.209) |
| repo test suite | **285 files, 7,809 tests passed** (at v3.209) |
| new tests | **7,566 -> 7,589 core (+23)** |
| test lines | **130,722 -> 131,335 core** |
| `Source lines` | **37,984**; `Tracked files` **726** |
| CI | run `51760863943`: **10 of 10 jobs success** -- recorded as the 96th reading; `lane-drift` eligible 46 -> **47**; the run of the commit that ships this round is recorded next |
| acceptance | findings 773-778 added under six clauses; 155 -> 161 clauses |

### What is not claimed

That the other five slices have been run on a runner (only `openrca-telecom-dates-early`
was), or that a slower runner day fits inside the 240-minute bound. That the five remaining
score targets are fetchable here (O-001 stays open). That the labels are re-published: the
registry pins the upstream files and the workflow downloads them to the runner. No LLM call
is made and the cost is zero.

## v3.210 — three Hugging Face trees get a pin and a fetch mode, and the five-target endpoint table is corrected

Three of the five remaining score targets are Hugging Face repository trees, not single
archives. Finding 753 had recorded their sizes from the first page of the tree API, and
two of those counts were a 1000-entry page rather than the tree. This round walks every
page, pins each tree by a canonical listing digest, adds a fetch mode that verifies every
downloaded file, and moves the three targets from `notFetchable` to the new registry.

**Finding 779 — the 97th reading.** Run `51770408069` (commit
`ec7a55ecad03ac13b68812ad1ab74ac3d4ccdb7b`, 10 of 10 jobs, 96 steps, 2 of 10 machine
lines; `sensitivity` load 1.42 / 16,366,604 kB, `batteries` load 1.50 / 16,366,600 kB) is
recorded in `golden-master/ci-readings.json`, and `lane-drift` now prices **48** eligible
readings (50..97).

**Finding 780 — the endpoint table was a first page.** Paginated listings read
`openrca-2.0` as **6,374 files / 2,872,924,770 bytes over 7 pages** (not 544 files /
~0.34 GB), `cloud-opsbench` as **27,110 files / 3,841,554,302 bytes over 42 pages**, and
`itbench` as **3,840 files / 31,034,154,126 bytes over 5 pages** (not 692 files / ~1.9 GB).
The `openrca-2.0` reason "PAVE annotations are not published as a bulk archive" was false:
`anon-ops/ops-lite` carries `label.json`, `causal_graph.json` and `manifest.jsonl` beside
each case's telemetry, and the three targets leave `notFetchable`.

**Finding 781 — `golden-master/hf-trees.json` and `scripts/fetch-hf-tree.mjs`.** Each tree
is pinned by file count, total bytes and a sha256 over the sorted
`path<TAB>size<TAB>digest<LF>` listing (`sha256:` for LFS files, `git:` for git blobs).
The script walks every listing page, refuses a next link leaving the host, a path escape,
a pin mismatch, a file whose digest differs and a destination inside the working tree or
non-empty; it downloads four files at once and retries 429/5xx with exponential backoff
and `Retry-After` (`RCA_BENCH_TREE_BACKOFF`, refused when unreadable). Eighteen tests
cover the contract, the refusals and a loopback tree. A real fetch verified **6,374 files
/ 2,872,924,770 bytes in 12 m 09 s**; the first real run failed the pin check because the
pin had been computed with an `lfs:` label, which is the check catching its own
transcription. `gate-sites.json` moves to **162 sites across 73 of 112 scripts**, 184
calls, throws 122 (22 fatal, 89 unguarded, 1 guarded, 10 rethrow).

**Finding 782 — the L4 table reads tree pins.** `check-l4-status.mjs` reads the second
registry: a tree anchor contributes `pinned`, and only a pinned row may claim a reading --
a pinned tree need not claim one until a round trip runs. The table now shows 7 pinned
targets (4 readings), 3 pinned trees with an empty reading cell and 2 unfetchable
targets; `official-assets.json` keeps 25 assets and 3 unfetchable entries. O-001 states
which targets have pins and a fetch mode and which two have neither.

**Finding 783 — five slice dispatches accepted, none run while observed.** Five dispatches
(and a repeat of the known-good slice) returned HTTP 204 and produced no workflow run
within the observation window; no result is claimed for them.

### Readings

> Ledger for `v3.210`.

| item | value |
| --- | --- |
| the subject | paginated Hugging Face tree pins, `scripts/fetch-hf-tree.mjs`, the L4 tree-pin state and the corrected endpoint counts (findings 779-783) |
| the string | `node scripts/measure-ci-baseline.mjs 51770408069` recorded `10 job(s) and 96 step(s) from run 51770408069; the history holds 97 reading(s)` |
| the assertion | 97 readings in the ledger; `lane-drift` eligible 48; 10 entries open; 166 acceptance clauses indexed; all gates green |
| real tree fetch | `openrca-2.0`: **6,374 files / 2,872,924,770 bytes** verified in 12 m 09 s; 455 case directories and `manifest.jsonl` |
| `core` test suite | **282 files, 7,609 tests passed** (at v3.210) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.210) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.210) |
| repo test suite | **286 files, 7,829 tests passed** (at v3.210) |
| new tests | **7,589 -> 7,609 core (+20)** |
| test lines | **131,335 -> 131,814 core** |
| `Source lines` | **37,984**; `Tracked files` **730** |
| CI | run `51770408069`: **10 of 10 jobs success** -- recorded as the 97th reading; `lane-drift` eligible 47 -> **48**; the run of the commit that ships this round is recorded next |
| acceptance | findings 779-783 added under five clauses; 161 -> 166 clauses |

### What is not claimed

That a round trip reads any of the three trees, or that `official-data.yml` fetches them.
That the `cloud-opsbench` or `itbench` pins were verified by a downloaded tree: both are
listing-derived, and only `openrca-2.0` was downloaded end to end. That the five other
OpenRCA slices ran on the runner: their five dispatches were accepted and produced no
run while observed. That `oracle=1.00` says anything about a solver. No LLM call is made
and the cost is zero.

## v3.211 — OpenRCA 2.0's required faults get descriptors, and a parquet round trip reads the tree

OpenRCA 2.0's tree carries labels, a causal graph and ten parquet tables per instance. This
round derives one descriptor per **required** fault from the labels, and drives a slice
through the real tables into the exporter and the official scorer.

**Finding 784 — the 98th reading.** Run `51781039764` (commit
`348a658621705d555fe43627953c665c37f6d325`, 10 of 10 jobs, 96 steps, 2 of 10 machine
lines; `sensitivity` load 1.42 / 16,366,604 kB, `batteries` load 1.50 / 16,366,600 kB) is
recorded in `golden-master/ci-readings.json`, and `lane-drift` now prices **49** eligible
readings (50..98).

**Finding 785 — 455 instances, 473 required faults, 0 refused.**
`scripts/gen-openrca2-cases.mjs` projects `causal_graph.json` through `component_to_service`
to service edges, walks a breadth-first chain from the faulting component and writes one
`rca-bench-openrca2-cases/1` descriptor per required fault. `label.service_edges` agrees
with the projection on all 455 instances; list-shaped `injection.engine_config` records
(258) are cross-checked against `label.faults` and string-shaped ones (197) are counted as
unverifiable; 81 optional and 77 not-effective faults are left out. Twenty-nine chains are
empty and 18 instances declare `process_applicable=false`. Sixteen tests cover the script.

**Finding 786 — the round trip reads the tree's parquet and scores 5 of 473 at `oracle=1.00`.**
`scripts/openrca2-roundtrip.mjs` reads the ten tables per instance with `hyparquet` and
`hyparquet-compressors` (ZSTD, nanosecond UTC timestamps, `BigInt` durations), adapts them
to the IR, and derives each step's evidence from normal-versus-abnormal span durations
(`span_duration_ms`). Null or NaN metric values are written as the `'NaN'` marker (5,585);
empty-service rows are dropped (31,448). Two `java.util.logging` severity spellings were
admitted after the real data refused them: `information` to `INFO` (170 rows, `otel-demo`)
and `severe` to `ERROR` (1 row, `ts`). `PrimeCaseSource` gains optional `causalChain` and
`evidenceCheckpoints`, carried into `groundTruth` only when present. On four instances
(five descriptors, 14 chain steps) the round trip scored **5 of 5 at `oracle=1.00`**, with
81,394 / 81,394 / 90,847 / 95,888 / 574,028 signals, **14 of 14 steps with measured
evidence**, and a 794 MB peak heap of the 2,096 MB budget.

**Finding 787 — the inventory moves to 165 sites.** Registering the two scripts as `gate`
moves `gate-sites.json` to **165 sites across 75 of 114 scripts / 187 calls** (excluded
zero exits 22); throws stay at 122 (22 fatal, 89 unguarded, 1 guarded, 10 rethrow). Three
`fail()` sites, each proved by its new test file.

### Readings

> Ledger for `v3.211`.

| item | value |
| --- | --- |
| the subject | OpenRCA 2.0's required-fault descriptors and a parquet round trip through the real tree (findings 784-787) |
| the string | `node scripts/measure-ci-baseline.mjs 51781039764` recorded `10 job(s) and 96 step(s) from run 51781039764; the history holds 98 reading(s)` |
| the assertion | 98 readings in the ledger; `lane-drift` eligible 49; 10 entries open; 170 acceptance clauses indexed; all gates green |
| real descriptor corpus | `anon-ops/ops-lite`: 455 instances, **473 required-fault descriptors**, 0 refused; 258 injection lists cross-checked, 197 uncheckable; 29 empty chains, 18 `process_applicable=false` |
| real round trip | four instances / five descriptors: **5 of 5 at `oracle=1.00`**, 81,394 / 81,394 / 90,847 / 95,888 / 574,028 signals, 14 of 14 steps with measured evidence, 31,448 dropped rows, 5,585 missing values, 794 MB peak heap |
| `core` test suite | **284 files, 7,639 tests passed** (at v3.211) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.211) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.211) |
| repo test suite | **288 files, 7,859 tests passed** (at v3.211) |
| new tests | **7,609 -> 7,639 core (+30)** |
| test lines | **131,814 -> 132,787 core** |
| `Source lines` | **38,017**; `Tracked files` **735** |
| CI | run `51781039764`: **10 of 10 jobs success** -- recorded as the 98th reading; `lane-drift` eligible 48 -> **49**; the run of the commit that ships this round is recorded next |
| acceptance | findings 784-787 added under four clauses; 166 -> 170 clauses |

### What is not claimed

That all 473 descriptors round-trip: five across four instances did, and the other 468 have
not been read. That the 197 string-shaped `engine_config` records are cross-checked, or that
an empty chain is a verified absence of propagation. That Cloud-OpsBench or ITBench is read
by any round trip. That `oracle=1.00` says anything about a solver. No LLM call is made and
the cost is zero.

## v3.212 — the JSONL ingest streams, the round trip fits its memory, and both small systems score whole (findings 788-790)

The full OpenRCA 2.0 tree was fetched and verified, and driving it through the
round trip exposed three memory defects that had stayed below the five-descriptor
sample: a JSONL reader that held every parsed record, a parquet reader that decoded
every column, and a loop frame that kept the previous instance alive. All three are
fixed, and the two small systems now score whole on the default heap.

**Finding 788 — the 99th reading.** Run `51790763383` (commit
`f1a83582bdd904265b060cd60d4a268aab04b59e`, 10 of 10 jobs, 96 steps, 2 of 10 machine
lines; `sensitivity` load 0.79 / 16,366,600 kB, `batteries` load 1.57 / 16,366,596 kB)
is recorded in `golden-master/ci-readings.json`, and `lane-drift` now prices **50**
eligible readings (50..99).

**Finding 789 — the JSONL ingest streams.** `ingestFile` split a JSONL body into lines,
parsed all of them into a `records` array, and only then built signals. A 300,000-row
probe exhausted a 192 MB heap on that form. The scan is a generator now and the JSONL
branch builds signals as it scans, keeping the quarantine order (parse errors before
rejections); `parseJsonl` still returns the whole result for its callers. The regression
test spawns a child capped at `--max-old-space-size=192` over 300,000 metric rows and
asserts 300,000 signals and exit 0; the array form fails the same probe with `heap out
of memory`.

**Finding 790 — the round trip fits its memory and both small systems score whole.**
The 2.87 GB tree fetched cleanly (6,374 files, 2,872,924,770 bytes, every digest
verified) and still yields 473 descriptors with 0 refusals. Each table is now decoded
with only the columns the adapter reads (the `attr.*` columns are dropped at read
time), trace durations are folded into per-service sums instead of a points array, and
each case and each instance runs in its own function so the previous large values are
unreachable before the next begins. The sweep of the two small systems -- `hs` (160
descriptors, 148 instances) and `otel-demo` (32 descriptors, 32 instances) on the
default 2,096 MB heap -- scored **192 of 192 at `oracle=1.00`** in 117 s wall with
**17,409,239 signals** (13,810,630 `hs`, 3,598,609 `otel-demo`), **243 of 243 chain
steps with measured evidence** (171 `hs`, 72 `otel-demo`), **639,651 empty-service
rows dropped**, 0 missing values, and a **408 MB peak heap** of the 2,096 MB budget.
Twenty descriptors have an empty chain. The `ts` system's 281 descriptors (275
instances) carry an estimated **430,050,644 readings** (74 instances at one million or
more, largest 7,153,740) and are not yet round-tripped as a whole; two large cases
(3,051,627 and 4,512,799 readings) were measured individually at `oracle=1.00` under a
6 GB heap, and one instance of about 6.1 million readings exceeds V8's maximum string
length for a single metric body.

### Readings

> Ledger for `v3.212`.

| item | value |
| --- | --- |
| the subject | a streaming JSONL ingest, the round trip's memory fixes, and the whole `hs` and `otel-demo` sweep (findings 788-790) |
| the string | `node scripts/measure-ci-baseline.mjs 51790763383` recorded `10 job(s) and 96 step(s) from run 51790763383; the history holds 99 reading(s)` |
| the assertion | 99 readings in the ledger; `lane-drift` eligible 50; 10 entries open; 173 acceptance clauses indexed; all gates green |
| real descriptor corpus | `anon-ops/ops-lite`: 455 instances, **473 required-fault descriptors**, 0 refused; 258 injection lists cross-checked, 197 uncheckable; 29 empty chains, 18 `process_applicable=false` |
| real round trip | **192 of 192** at `oracle=1.00`: 180 instances (`hs` 160 + `otel-demo` 32), 17,409,239 signals, 243 of 243 steps with measured evidence, 639,651 dropped rows, 0 missing values, **408 MB peak heap** of 2,096 MB; `ts` 281 descriptors (430,050,644 estimated readings) unread as a whole |
| `core` test suite | **284 files, 7,641 tests passed** (at v3.212) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.212) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.212) |
| repo test suite | **288 files, 7,861 tests passed** (at v3.212) |
| new tests | **7,639 -> 7,641 core (+2)** |
| test lines | **132,787 -> 132,847 core** |
| `Source lines` | **38,082**; `Tracked files` **735** |
| CI | run `51790763383`: **10 of 10 jobs success** -- recorded as the 99th reading; `lane-drift` eligible 49 -> **50**; the run of the commit that ships this round is recorded next |
| acceptance | findings 788-790 added under three clauses; 170 -> 173 clauses |

### What is not claimed

That the 281 `ts` descriptors were round-tripped as a whole: they were not, and the
six-GB individual scores of two large cases are not a sweep. That a 6.1-million-reading
instance is ingestible as one file: it is not, under V8's maximum string length. That
the 197 string-shaped `engine_config` records are cross-checked. That an empty chain is
a verified absence of propagation. No LLM call is made and the cost is zero.

## v3.213 — the file body arrives in chunks, the whole OpenRCA 2.0 corpus round-trips, and reading 100 lands (findings 791-793)

Run `51802136647` (the `CI` run of the commit that shipped finding 790 on master) is recorded as
the 100th reading; `lane-drift` moves from 50 to 51 eligible readings (finding 791). A JSONL body
that does not fit in one string can now be handed to the ingest as consecutive chunks: `FileBody`
is `string | readonly string[]`, `scanJsonlChunks` carries the unfinished tail of a line across a
seam, and `normalizeText`/`resolveFileOptions` in `ingest/prime.ts` take the same union. Six tests
cover seams mid-record and mid-CRLF, a whitespace-only carried line and tail, batch joining, and
prime's BOM-led CSV and chunked JSONL paths (finding 792).

With that contract in place `openrca2-roundtrip.mjs` collects each instance's JSONL bodies into
100,000-line chunks instead of joining them, and the `ts` system -- 281 descriptors over 275
instances, whose largest joined body is ~550 MB, past V8's string ceiling -- scored **281 of 281 at
`oracle=1.00`** in 60 m 01 s wall under a 6,144 MB heap budget: 443,801,750 signals, 1,035 of
1,035 chain steps with measured evidence, 5,537,048 dropped rows, 347,017 missing values, 5,230 MB
peak heap; the 6,055,037-reading instance that raised `RangeError` in the previous round passes at
4,595 MB. `hs` and `otel-demo` re-ran on the default 2,096 MB heap at 192 of 192 with a 366 MB peak
(down from 408 MB) in 90 s (finding 793). The whole corpus is 473 of 473 at `oracle=1.00`:
455 instances, 461,210,989 signals, 1,278 of 1,278 steps evidenced, 6,176,699 dropped rows, 347,017
missing values -- as two runs under different heap budgets, not one default-heap sweep.

### Readings

> Ledger for `v3.213`.

| item | value |
| --- | --- |
| the subject | chunked JSONL file bodies, the whole OpenRCA 2.0 round trip, and reading 100 (findings 791-793) |
| the string | `node scripts/measure-ci-baseline.mjs 51802136647` recorded `10 job(s) and 96 step(s) from run 51802136647; the history holds 100 reading(s)` |
| the assertion | 100 readings in the ledger; `lane-drift` eligible 51; 10 entries open; 176 acceptance clauses indexed; all gates green |
| real descriptor corpus | `anon-ops/ops-lite`: 455 instances, **473 required-fault descriptors**, 0 refused; 258 injection lists cross-checked, 197 uncheckable; 29 empty chains, 18 `process_applicable=false` |
| real round trip | **473 of 473** at `oracle=1.00` in two runs: `ts` 281 of 281 under a 6,144 MB budget (275 instances, 443,801,750 signals, 1,035 of 1,035 steps evidenced, 5,537,048 dropped, 347,017 missing, 5,230 MB peak, 60 m 01 s) and `hs` + `otel-demo` 192 of 192 on the default 2,096 MB heap (17,409,239 signals, 243 of 243 steps, 639,651 dropped, 0 missing, 366 MB peak, 90 s) |
| `core` test suite | **284 files, 7,647 tests passed** (at v3.213) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.213) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.213) |
| repo test suite | **288 files, 7,867 tests passed** (at v3.213) |
| new tests | **7,641 -> 7,647 core (+6)** |
| test lines | **132,847 -> 132,975 core** |
| `Source lines` | **38,137**; `Tracked files` **735** |
| CI | run `51802136647`: **10 of 10 jobs success** -- recorded as the 100th reading; `lane-drift` eligible 50 -> **51**; the run of the commit that ships this round is recorded next |
| acceptance | findings 791-793 added under three clauses; 173 -> 176 clauses |

### What is not claimed

That the 473 descriptors round-trip in one process: they ran as two sweeps, 192 on the default
2,096 MB heap and 281 under a 6,144 MB budget, and the largest single instance needed 5,230 MB. That
`oracle=1.00` is a solver's accuracy: it is the published metric's ceiling. That the 29 empty-chain
descriptors carry propagation evidence: an empty chain is a descriptor fact. No LLM call is made and
the cost is zero.

## v3.214 — the Cloud-OpsBench taxonomy and corpus round-trip, a fetch that holds a stated number of files in flight, and reading 101 lands (findings 794-797)

Run `51816822412` (the `CI` run of the commit that shipped finding 793 on master) is recorded as the
101st reading; `lane-drift` moves from 51 to 52 eligible readings (finding 794).

`fetch-hf-tree.mjs` kept a fixed four requests in flight with no way to state another number, so
the full Cloud-OpsBench tree -- 27,110 files, 3,841,554,302 bytes over 42 listing pages -- downloaded
at about four files a second. `--concurrency N` now sizes the pool from 1 to 32 (default 4), five
out-of-range values are refused before any request leaves, and a timing fixture holds the in-flight
count to one for a serial run and three for the default pool on a three-file tree (finding 795).
With 16 in flight the full tree downloaded and verified each file's digest in 707 s (about 12
minutes).

The projection table then met the corpus. Over the 754 `metadata.json` files of
`LLM4Ops/Cloud-OpsBench@6318b7dc5004` v1.0.1, `result.fault_taxonomy` takes eight values and no
others -- `Scheduling_Fault` (164), `Runtime_Fault` (141), `Application_Code_Defect` (98),
`Service_Routing_Fault` (91), `Startup_Fault` (86), `Performance_Fault` (76), `Admission_Fault` (58),
`Infrastructure_Fault` (40) -- while the table published `Service_Fault`, `Code_Fault` and a shared
`Runtime_Fault`, which refused 411 of the 754 real files at `checkCloudOpsBenchStructure`. The eight
rows now map one-to-one onto the eight words (finding 797).

`scripts/cloudopsbench-roundtrip.mjs` adapts, ingests, exports, checks, compares and scores every
case: `metrics.csv` with its naive `+08:00` times and empty cells, per-service `logs.json` as an
array or a newline string in three line shapes, `alert.json` for the injection time, and the six
metadata fields compared after export. All **754 of 754** score `oracle=1.00` on the default
2,096 MB heap: **10,610,330 signals**, **502,586 dropped lines**, **2,862 missing rows**, **233 MB
peak heap** and **98,318 ms** in total (single case at most 958 ms). Thirteen fixture tests hold the
four line shapes and the refusals (finding 796).

### Readings

> Ledger for `v3.214`.

| item | value |
| --- | --- |
| the subject | the Cloud-OpsBench taxonomy and whole-corpus round trip, a bounded fetch concurrency, and reading 101 (findings 794-797) |
| the string | `node scripts/measure-ci-baseline.mjs 51816822412` recorded `10 job(s) and 96 step(s) from run 51816822412; the history holds 101 reading(s)` |
| the assertion | 101 readings in the ledger; `lane-drift` eligible 52; 10 entries open; 180 acceptance clauses indexed; all gates green |
| real descriptor corpus | `LLM4Ops/Cloud-OpsBench@6318b7dc5004` v1.0.1: 754 cases (boutique 550, trainticket 204), **8 taxonomy words**, 0 refused |
| real round trip | **754 of 754** at `oracle=1.00` on the default 2,096 MB heap: 10,610,330 signals, 502,586 dropped lines, 2,862 missing rows, **233 MB peak heap**, 98,318 ms; fetch 27,110 files / 3,841,554,302 bytes in 707 s at 16 in flight |
| `core` test suite | **285 files, 7,664 tests passed** (at v3.214) |
| coverage | core **99.96 / 99.45 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.214) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.214) |
| repo test suite | **289 files, 7,884 tests passed** (at v3.214) |
| new tests | **7,647 -> 7,664 core (+17)** |
| test lines | **132,975 -> 133,401 core** |
| `Source lines` | **38,160**; `Tracked files` **737** |
| CI | run `51816822412`: **10 of 10 jobs success** -- recorded as the 101st reading; `lane-drift` eligible 51 -> **52**; the run of the commit that ships this round is recorded next |
| acceptance | findings 794-797 added under four clauses; 176 -> 180 clauses |

### What is not claimed

That `k8s_states.json`, `code/` or `tool_cache.json` are emitted: they require a live cluster
snapshot or expert annotation, and the exporter does not pretend otherwise. That a dropped line is
absent from the corpus: the adapter counts the lines it cannot timestamp (continuation lines) rather
than dropping them silently, and reports the count. That `oracle=1.00` is a solver's accuracy: it is
the published metric's ceiling. No LLM call is made and the cost is zero.

## v3.215 — the ITBench-Lite corpus round-trips at 35 of 35, a declared id survives prime ingest, and reading 102 lands (findings 798-802)

Run `51829472896` (the `CI` run of the commit that shipped finding 797 on master) is recorded as the
102nd reading; `lane-drift` moves from 52 to 53 eligible readings (finding 798).

`ibm-research/ITBench-Lite@d0916b08ba421ce5e672e9ad68aa947d938dfef0` is 3,840 files, 31,034,154,126
bytes over five listing pages and 29 GB on disk. Its 35 SRE scenarios under
`snapshots/sre/v0.2-B96DF826-.../Scenario-N` carry a `ground_truth.yaml` answer key (31 bare
documents, 4 wrapped in `apiVersion` / `kind: GroundTruth` with the body under `spec`) and metrics
tables that run up to 820 MB per scenario. The key's `root_cause` group is a ConfigMap 12 times, a
NetworkChaos 6, a Deployment 5, a Pod 3, a StressChaos 2, a JVMChaos 2, an HPA, Namespace, PodChaos,
Schedule and NetworkPolicy once each -- never a Service -- so `ingestPrimeDataset` had to learn that
a declared non-service entity vouches for a root cause and that a caller's own service id must not
be duplicated by the canonical `service:<system>/<name>` (finding 799). The keys also state a plain
scalar condition across two lines (Scenario-17), declare an identical Schedule group twice
(Scenario-18), repeat one alert (Scenario-19), state one propagation edge twice (Scenario-1), name
three propagation endpoints they never declare (Scenario-31, 33, 91) and spell one alert with
`text` (Scenario-38); the subset YAML reader, the adapter and the per-scenario `ScenarioRefusal`
handle each and count what they collapse (finding 800). `rateOf` now divides by the distinct
expected tokens, so the repeated edge no longer halves the oracle of the key's own answer
(finding 801).

`scripts/itbench-roundtrip.mjs` round-tripped all **35 of 35** scenarios at `oracle=1.00` with 0
failed on a 6,912 MB heap limit (`--max-old-space-size=6144 --max-semi-space-size=256`):
**22,460,756 signals**, **34,909 missing rows** (Scenario-38 alone 31,886), one repeated alert and
one repeated group collapsed, three dangling endpoints, **4,486 MB peak** and **1,549,749 ms** in
total (25 m 50 s; slowest Scenario-91 at 75 s). The semi-space was sized from a CPU profile of
Scenario-102, which spent 70.6% of its isolated 30.3 s in GC and fell to 15.4 s at 256 MB
(finding 802). Thirteen fixture tests in `itbench-roundtrip.test.ts`, three in `prime.test.ts` and
one in `official.test.ts` hold the new behaviour.

### Readings

> Ledger for `v3.215`.

| item | value |
| --- | --- |
| the subject | the ITBench-Lite corpus round trip, a declared service id in prime ingest, and reading 102 (findings 798-802) |
| the string | `node scripts/measure-ci-baseline.mjs 51829472896` recorded `10 job(s) and 96 step(s) from run 51829472896; the history holds 102 reading(s)` |
| the assertion | 102 readings in the ledger; `lane-drift` eligible 53; 10 entries open; 185 acceptance clauses indexed; all gates green |
| real answer keys | `ibm-research/ITBench-Lite@d0916b08ba42`: 35 SRE scenarios, 31 bare + 4 wrapped documents, 11 fault-category words, 0 refused |
| real round trip | **35 of 35** at `oracle=1.00` on a 6,912 MB heap limit: 22,460,756 signals, 34,909 missing rows, 1 duplicate alert, 1 duplicate group, 3 dangling endpoints, **4,486 MB peak**, 1,549,749 ms |
| `core` test suite | **286 files, 7,681 tests passed** (at v3.215) |
| coverage | core **99.96 / 99.46 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.215) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.215) |
| repo test suite | **290 files, 7,901 tests passed** (at v3.215) |
| new tests | **7,664 -> 7,681 core (+17)** |
| test lines | **133,401 -> 133,893 core** |
| `Source lines` | **38,177**; `Tracked files` **739** |
| CI | run `51829472896`: **10 of 10 jobs success** -- recorded as the 102nd reading; `lane-drift` eligible 52 -> **53**; the run of the commit that ships this round is recorded next |
| acceptance | findings 798-802 added under five clauses; 180 -> 185 clauses |

### What is not claimed

That the 35 scenarios round-trip inside the default 2,096 MB heap: the run needed a 6,912 MB limit
and peaked at 4,486 MB. That `oracle=1.00` is a solver's accuracy: it is the published metric's
ceiling. That the scenario window is the injected fault window: the SRE answer key stamps no onset
and only the metrics extent is observed. That the tree's logs, traces and Kubernetes tables are
ingested: the round trip reads the 35 answer keys and metrics tables. No LLM call is made and the
cost is zero.

## v3.216 — reading 103 lands, and the branch residual is worked down one measurement at a time (findings 803-806)

Run `51845295161` (the `CI` run of the commit that shipped findings 798-802 on master) is recorded
as the 103rd reading; `lane-drift` moves from 53 to 54 eligible readings (finding 803).

The coverage residual was walked position by position: each uncovered branch arm in
`coverage-final.json` was read, a real input that reaches it was written as a test first, and every
arm that was dead by construction was narrowed rather than left for a later round. Twenty-five new
core tests cover the duplicate edge/entity/alert collapses, the missing-attribute fallbacks in OTLP
and Jaeger ingest, the non-string labels and warnings dropped instead of stringified, the
non-canonical boundary that skips the window check, the longest burst counted across a reset, the
declared-id fallback that reads no level, the unknown category that is not loosely reachable and
the empty endpoint that is not counted in a chain (finding 804). Five arms that no input could
reach were narrowed in four modules: `score/modalities.ts` splits the corpus and export
signatures so only the corpus side can report a refusal, `score/score.ts` narrows the RCA100
topology check, `transform/strategies.ts` drops the undefined check on a template capture group the
pattern always emits, `score/official.ts` does the same for `matchAll`'s capture group, and the
last target's `if (target === 'itbench')` -- whose false arm no input could reach after every other
member returned -- is a `switch` case that narrows `target` to `never` without an arm (finding
805). Four-dimension coverage moves from 99.96 / 99.46 / 100 / 99.97 to **99.96 / 99.96 / 100 /
99.97** (`:2070`, findings 804, 805 and 806).

### Readings

> Ledger for `v3.216`.

| item | value |
| --- | --- |
| the subject | reading 103, the branch residual walked position by position, and five dead arms narrowed (findings 803-806) |
| the string | `node scripts/measure-ci-baseline.mjs 51845295161` recorded `10 job(s) and 96 step(s) from run 51845295161; the history holds 103 reading(s)` |
| the assertion | 103 readings in the ledger; `lane-drift` eligible 54; 10 entries open; 189 acceptance clauses indexed; all gates green |
| `core` test suite | **286 files, 7,706 tests passed** (at v3.216) |
| coverage | core **99.96 / 99.96 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.216) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.216) |
| repo test suite | **290 files, 7,926 tests passed** (at v3.216) |
| new tests | **7,681 -> 7,706 core (+25)** |
| test lines | **133,893 -> 134,235 core** |
| `Source lines` | **38,191**; `Tracked files` **739** |
| CI | run `51845295161`: **10 of 10 jobs success** -- recorded as the 103rd reading; `lane-drift` eligible 53 -> **54**; the run of the commit that ships this round is recorded next |
| acceptance | findings 803-806 added under the round's clauses |

### What is not claimed

That every branch arm left in the suite is reachable: the residual is enumerated in `docs/progress.md`, and the
`never` backstop and the CLI's documented `isSafeInteger` exemption stay. No LLM call is made and
the cost is zero.

## v3.217 — the npm publish surface, release workflow and version 1.0.0, reading 104 and the `@agentix-e` scope (findings 807-814)

The publishable packages were packed and installed outside the workspace for the first
time. `@agentix-e/rca-bench-factory-core` imported `zod` in seven modules while only the root
manifest declared it, so a tarball installed where hoisting does not reach failed with
`ERR_MODULE_NOT_FOUND`; `zod` 4.6.7 moved into the core manifest and
`publish-readiness.test.ts` holds every bare import in both packages to their declared
runtime dependencies (finding 807). Both manifests gained the metadata npm and provenance
check (`repository`, `homepage`, `bugs`, `keywords`, `engines`, `publishConfig.access`),
package READMEs, Apache-2.0 LICENSE copies, `files` entries and a `prepack` build hook;
`pnpm pack` rewrites the CLI's `workspace:*` core dependency to the exact version while
`npm pack` leaves it, and the packed CLI runs `version` as `1.0.0` from a scratch consumer
(finding 808). `.github/workflows/release.yml` runs `verify` without an OIDC token and
`publish` with `id-token: write`, checksummed tarballs and Node 24 (`npm publish --access
public`, core then CLI), with no stored token; `docs/release.md`, `README.md` and
`CONTRIBUTING.md` record the trusted-publisher fields and the four-place version rule
(finding 809). The workflow count rises from 7 to 8 and eleven tests hold the release
surface.

Reading 104 (run `51875824816`, the CI run of the commit that shipped findings 803-806) is
recorded: 10 of 10 jobs, 96 steps, 2 of 10 machine lines (`sensitivity` load 0.74 /
16,366,604 kB, `batteries` load 1.26 / 16,077,504 kB), slowest job `gates-audit` at 332 s;
`lane-drift` moves from 54 to 55 eligible readings (finding 810). The first placeholder
publish for `@rca-bench-factory/core` returned 404 `Scope not found`: `lambertyan` owns the
npm organization `agentix-e` and not `rca-bench-factory`. Both packages moved to
`@agentix-e/rca-bench-factory-core` and `@agentix-e/rca-bench-factory-cli` (manifests,
imports, workflow tarball names, release guide, tests and current docs), and the `0.0.0`
placeholders were accepted under the new names with a bootstrap token that is never
stored in the repository (finding 811). The trusted-publishing workflow was then moved to
`.github/workflows/release.yml` (display name `Release`) and the release version bumped to
`1.0.0` in all four places, so the tag is `v1.0.0` and the tarballs carry `1.0.0`, with the
release guide, READMEs, CONTRIBUTING and tests following (finding 812). The user guide was
completed with CLI and library installation, a mental model, a task-based quick start,
command map, export-target table, live-pull and official round-trip recipes, review
workbenches, exit codes, expanded troubleshooting, documentation map and a glossary (finding
813). The first `Release` run (run `51902625578`, tag `v1.0.0`) passed the `verify and pack`
job and failed at `npm publish "tarballs/agentix-e-rca-bench-factory-core-1.0.0.tgz"`: npm
read the slash-separated spec as a GitHub `owner/repo` shorthand and ran `git ls-remote`
(exit 128), so both publish steps now pass `./tarballs/...` and the test and release guide
carry that path. Tag `v1.0.0` moved to the fix commit `f284ea8`; the dispatched `Release`
run `51903769363` published core and CLI `1.0.0` with SLSA provenance, `latest` moved to
`1.0.0` on both packages, and `npm install @agentix-e/rca-bench-factory-cli@1.0.0` runs
`rca-bench version` as `1.0.0` (finding 814).

### Readings

> Ledger for `v3.217`.

| item | value |
| --- | --- |
| the subject | the npm publish surface, the undeclared `zod` dependency, the `release.yml` OIDC workflow, version 1.0.0, the user guide, the explicit relative tarball path, reading 104 and the `@agentix-e` scope (findings 807-814) |
| the string | `node scripts/measure-ci-baseline.mjs 51875824816` recorded `10 job(s) and 96 step(s) from run 51875824816; the history holds 104 reading(s)` |
| the assertion | 104 readings in the ledger; `lane-drift` eligible 55; 10 entries open; 197 acceptance clauses indexed; all gates green |
| `core` test suite | **287 files, 7,718 tests passed** (as of this commit) |
| coverage | core **99.96 / 99.96 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (as of this commit) |
| `cli` test suite | **4 files, 220 tests passed** (as of this commit) |
| repo test suite | **291 files, 7,938 tests passed** (as of this commit) |
| new tests | **7,706 -> 7,718 core (+12)** |
| test lines | **134,235 -> 134,523 core** |
| `Source lines` | **38,191**; `Tracked files` **746** |
| CI | run `51875824816`: **10 of 10 jobs success** -- recorded as the 104th reading; `lane-drift` eligible 54 -> **55**; the run of the commit that ships this round is recorded next |
| acceptance | findings 807-814 added under eight clauses; 189 -> 197 clauses |

### What is not claimed

That `release.yml` published a version before the trusted publisher was configured: the
`0.0.0` placeholders use a bootstrap token out of band, and the first OIDC publish happens
only after the trusted publisher is configured on npmjs.com -- `Release` run `51903769363`
published `1.0.0` after that configuration. No LLM call is made and the cost is zero.
