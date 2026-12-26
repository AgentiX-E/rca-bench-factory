# Acceptance plan and criteria

"Usable and 100% compliant" is a **provable** claim, not a marketing claim. The
acceptance model is a pyramid of six layers; each layer is a gate that must pass
before the layer above it is meaningful.

## What this file requires, and the round that asked for it

<!-- acceptance-index: begin -->
| Section | Round |
| --- | --- |
| The open list | v3.62 |
| The base of a created branch | v3.62 |
| The two sentences in one entry | v3.63 |
| A record's spelling | v3.63 |
| The rows of a table-form record | v3.64 |
| A round is a number | v3.116 |
| The authority a closure names, and the line that publishes it | v3.117 |
| A closure's sentence, and the period a version number carries | v3.117 |
| The unit a heading is judged in | v3.118 |
| A census prints the numbers, and a claimant gets the history it reads | v3.125 |
| The nouns the gates count in, and the reader that compares them | v3.124 |
| A subset is not a second population, and a ceiling is a bound | v3.123 |
| One line, one partition: an entry of the live list is not an entry of a record | v3.122 |
| A word that counts a population says which population | v3.121 |
| A closing reading is a row the newest round carries | v3.120 |
| A bound has three sources, and a count has one noun | v3.119 |
| A record may not be the only place a residual lives | v3.65 |
| A new rule is justified against the rules that exist | v3.65 |
| The index is smaller than the smallest volume it indexes | v3.65 |
| A number that speaks in the present is derived, not remembered | v3.66 |
| A table about a suite is a projection of it | v3.66 |
| A set declares what it is for, and a prompt does not name its answer | v3.66 |
| A table is a projection of a field, or it is a claim with one reader | v3.67 |
| The round that can still be written owes the coverage row | v3.67 |
| Pollution is a case compared with another case | v3.68 |
| A default is a claim about a distribution | v3.69 |
| A bound that cannot move is a constant | v3.77 |
| A set that grows is how a rule about a set gets tested | v3.78 |
| A reading that is computed after the loop does not exist on the path the failure takes | v3.79 |
| Every job fetches the history its claimants read, and a coloured run is still read | v3.126 |
| A judgement is a sentence and a partition, and the partition is what a run holds | v3.127 |
| A judgement belongs to a noun, and the vocabulary belongs to the tree | v3.128 |
| A ceiling holds the bounds inside it, and the seconds no step spends | v3.129 |
| A sentence may state a count only if a gate printed it | v3.130 |
| A size in the live list carries the round that took it | v3.131 |
| The floor belongs to the job, and a prefix is what every job shares | v3.132 |
| A count that can be zero prints zero | v3.133 |
| The allowance is argued, and what it owes the history is a floor | v3.134 |
| A clause owes an address, and the file owes an index | v3.134 |
| A number that is not a count of the noun is declared separate | v3.135 |
| A coincidence says which of three things it is | v3.136 |
| A bound's comment names the reading that last moved it | v3.136 |
| A marker names the count it is about | v3.137 |
| A snapshot is a claim about one tree, and the reader that can refuse it re-derives it | v3.137 |
| A multiple is printed with the spread of the series it was sized from | v3.138 |
| A claim about now sits under one round | v3.138 |
| A bound is printed at both ends of the series it was sized from | v3.139 |
| A green line names the two sides it joined | v3.139 |
| A date is not in the future of the round it is quoted in | v3.139 |
| A bound is printed with the day its command usually has | v3.140 |
| A noun may leave the vocabulary with a sentence saying when it can be silent | v3.140 |
| A population of middles is printed as its ends, and the class that has none is counted | v3.141 |
| The history's range carries the floor a second reading of one tree measures | v3.141 |
| A round's span ends where that round's own count ends | v3.142 |
| A mark has one reader, whichever way it is spelled | v3.142 |
| A bound's headroom is measured in the movement one tree has already shown | v3.143 |
| A reading is named by its run and its attempt | v3.143 |
| A measurement is written where it is the newest one | v3.144 |
| Only a number the run measured is a reading | v3.145 |
| A red day's number is read against the bound it enforced | v3.146 |
| A reading is a number beside the command that spent it | v3.147 |
| An action is identified by the action, not by the name of the step that uses it | v3.148 |
| A day is refused for the steps it cannot place | v3.149 |
| A tree costs the faster of its attempts | v3.150 |
| A bound covers the state the command was read in | v3.151 |
| A table has one population, or the guard refuses the tree | v3.152 |
| A battery charges each run to its claimant, and stops at the first red | v3.153 |
| A run pays for the claim it makes, and the compile nobody read | v3.154 |
| An audit reports what each subject cost, and a job is split on the number | v3.155 |
| The halves of the gate audit are divided by what the gates cost | v3.161 |
| A cost table says which tree it priced, and every run reads its own half against it | v3.162 |
| A request states what it can be charged for | v3.163 |
| A partition is derived from a table, and the table names its reading | v3.164 |
| A drift is a ledger value, and a price has one matcher | v3.165 |
| A boundary is defined once, and both ends of a cursor read it | v3.172 |
| A refusal that is promised must have a writer, and a window must know its own edge | v3.173 |
| A reported order must be the order the reporter emits | v3.174 |
| A labelled reading must be read by its label | v3.175 |
| A fixture's margin must not be counted in bytes | v3.175 |
| A patience a timer cannot hold is an abort at once | v3.176 |
| A backoff that is not a wait is a retry with no pause | v3.177 |
| A flag that states a count is read as a count or refused | v3.178 |
| A new recorded day moves the bound and the ceiling with it | v3.179 |
| An ingest timeout is refused before it can become a one-millisecond abort | v3.180 |
| A gate history is read as a dashboard, and every blocked case names its field | v3.181 |
| A rule change is read before a human approves it | v3.182 |
| A timeline, a causal chain and two annotators are checked before GT is accepted | v3.183 |
| A rule target, a route name and an edge scan stay inside the string they own | v3.184 |
| A dependency major boundary, a comparator and a schema message are read where they run | v3.185 |
| A multi-run history and a HITL budget are read from recorded numbers | v3.186 |
| An approved evolution takes effect only against the rule set it was reviewed on | v3.187 |
| Rollback staleness reaches the exported tree, and a fall in pass rate raises an alert | v3.188 |
| The published-count writer reads grouped counts the way the checker does | v3.189 |
| The cited paper is pinned by digest, and its author block names the vendor | v3.190 |
| An external condition is a claim, and six of the eighteen were this tree's work | v3.190 |
| A file that spawns the suite states the budget its slowest test is read against | v3.191 |
| The Chaos Mesh manifest is held to the CRDs' OpenAPI schema, pinned by digest | v3.192 |
| The margin is read from the runs whose verdict is an exit code, as well as from the baselines | v3.193 |
| A reading carries the machine state, and an absent line reads as not measured | v3.194 |
| The margin clause counts the bounds whose movement is more than half their denominator | v3.195 |
| A stated suite budget covers every job that spawns the file | v3.196 |
| An in-row `#` in a shell block is read, and the block's key names the language | v3.197 |
| The record's home is one directory deep, and a log below it is refused | v3.197 |
| A record table is found by its four columns in any order | v3.197 |
| A local action is refused a bound, because the workflow carries a path and not a program | v3.197 |
| An absent difficulty level defaults to the higher of `medium` and the floor | v3.199 |
| Every bound prints its multiple over its own command's middle | v3.199 |
| An exported function of a data module is taken by a test that imports it | v3.199 |
| Numbered section headings in the progress log use one separator | v3.199 |
| The five code-level fault names reach the taxonomy and the census | v3.199 |
| A case record's `terms` stays a string-keyed map | v3.200 |
| A reading history gap is stated as a distance, not reconstructed | v3.200 |
| A ledger count stays as written when the rule arrived later | v3.116 |
| A closure lives in the record that was live when it was written | v3.200 |
| The workflow reader holds one indentation contract | v3.200 |
| An attempt's tip is recorded from the next attempt on | v3.201 |
| The open-list stamp counts and closures attest the reading | v3.201 |
| An entry names no raising round | v3.201 |
| A digit substitution cannot test which subject a count names | v3.201 |
| A silence sentence is a judgement the census checks in both visible states | v3.201 |
| A measured span is the record against a contradicting count | v3.201 |
| The clauses written at `##` were held by no index and read by no rule | v3.202 |
| The acceptance file stays one, and a clause's case stays inside it | v3.202 |
| The two spawners stay in `lint`, and what they cost is measured | v3.202 |
| A span that names its scope is held to that scope's count | v3.202 |
| A delta-only row and a file's span stay counted, not reconstructed | v3.202 |
| The mutation claim is single substitution | v3.202 |
| The export list proves existence, the coverage gate execution | v3.202 |
| The inventory stays derived, and `provedBy` is refused | v3.202 |
| A window's endpoints are data where they are claimed | v3.203 |
| The rehearsal's fourth step: two reds were a red tree | v3.203 |
| The worker cap stays derived from the CPU allowance | v3.203 |
| A receipt names the tree a gate measured | v3.203 |
| The shard repositories publish the slice as a release artifact | v3.204 |
| All five Chaos Mesh kinds inject on a kind cluster | v3.204 |
| The other five targets have verified public endpoints, and O-001 stays open | v3.204 |
| The 92nd reading moves `lane-drift` to 43 | v3.205 |
| `answer-key-isolated` requires the criterion beside its scored value | v3.205 |
| OpenRCA 1.0 round-trips 22 of 22 cases at `oracle=1.00` on the early Telecom slice | v3.205 |
| The OpenRCA 1.0 contract page names the window header and the current rule | v3.205 |
| The 93rd reading moves `lane-drift` to 44 | v3.206 |
| A slice may keep its telemetry under a cluster directory | v3.206 |
| A trace span with no source component is dropped and counted | v3.206 |
| OpenRCA 1.0 Telecom round-trips all 51 cases at `oracle=1.00` | v3.206 |
| The three OpenRCA 1.0 systems do not share a telemetry schema | v3.206 |
| The 94th reading moves `lane-drift` to 45 | v3.207 |
| The three OpenRCA 1.0 systems are adapted to one table layout | v3.207 |
| A window that crosses midnight ends on the next day | v3.207 |
| Two cases sharing a half-hour both receive the rows | v3.207 |
| All six OpenRCA 1.0 slices round-trip at 335 of 335, and the log tables stay O-150 | v3.207 |
| The 95th reading moves `lane-drift` to 46 | v3.208 |
| OpenRCA 1.0's log tables are read through a streaming RFC 4180 parser | v3.208 |
| The slicer writes a MiB at a time instead of a row at a time | v3.208 |
| Market round-trips both slices with the log tables | v3.208 |
| All six OpenRCA 1.0 slices round-trip at 335 of 335 with the log tables | v3.208 |
| The 96th reading moves `lane-drift` to 47 | v3.209 |
| OpenRCA 1.0's eight label tables are pinned registry assets | v3.209 |
| A slice's label tables are fetched through the existing pins | v3.209 |
| `official-data.yml` dispatches one OpenRCA 1.0 slice | v3.209 |
| The workflow header and O-001 describe the runner's OpenRCA round trip | v3.209 |
| A dispatched run round-trips the OpenRCA slice on the runner | v3.209 |
| The 97th reading moves `lane-drift` to 48 | v3.210 |
| The five-target endpoint table is a paginated listing, not a first page | v3.210 |
| Three Hugging Face trees are pinned by listing digest and fetched with per-file verification | v3.210 |
| The L4 fetch axis reads tree pins and leaves a pinned tree's reading empty until measured | v3.210 |
| Five slice dispatches produced no run, and no result is claimed for them | v3.210 |
| The 98th reading moves `lane-drift` to 49 | v3.211 |
| OpenRCA 2.0's required faults are described from the tree's own labels | v3.211 |
| The OpenRCA 2.0 round trip reads the tree's parquet and scores 5 of 473 descriptors | v3.211 |
| The site inventory moves to 165 sites, 75 scripts and 187 calls | v3.211 |
| The 99th reading moves `lane-drift` to 50 | v3.212 |
| The JSONL ingest streams records instead of holding every parsed one | v3.212 |
| The OpenRCA 2.0 round trip scores both small systems whole | v3.212 |
| The 100th reading moves `lane-drift` to 51 | v3.213 |
| A file body can be delivered as chunks, and the JSONL reader scans across seams | v3.213 |
| The whole OpenRCA 2.0 corpus round-trips, 473 of 473 | v3.213 |
| The 101st reading moves `lane-drift` to 52 | v3.214 |
| A fetch holds a stated number of files in flight | v3.214 |
| The Cloud-OpsBench taxonomy is the eight words the corpus writes | v3.214 |
| The whole Cloud-OpsBench corpus round-trips, 754 of 754 | v3.214 |
| The 102nd reading moves `lane-drift` to 53 | v3.215 |
| Prime ingest keeps a declared service id and accepts a non-service root cause | v3.215 |
| The ITBench-Lite answer keys meet a subset YAML reader | v3.215 |
| A repeated token in a key does not halve the oracle | v3.215 |
| The ITBench-Lite corpus round-trips, 35 of 35 | v3.215 |
| The 103rd reading moves `lane-drift` to 54 | v3.216 |
| Twenty-five tests reach branch arms the suite had never driven | v3.216 |
| Five arms no input could reach are narrowed instead of tested | v3.216 |
| The branch residual falls from 34 positions to two | v3.216 |
| The 104th reading moves `lane-drift` to 55 | v3.217 |
| Every runtime import in a published package is a declared dependency | v3.217 |
| Both packages carry the metadata and contents npm provenance requires | v3.217 |
| Releases publish through OIDC with verified checksummed tarballs | v3.217 |
| The packages publish under the existing `@agentix-e` npm organization | v3.217 |
| The trusted-publishing workflow is `release.yml` and the first release is `1.0.0` | v3.217 |
| The user guide covers installation, concepts, walkthrough, task recipes and troubleshooting | v3.217 |
| The publish step hands npm an explicit relative tarball path | v3.217 |
<!-- acceptance-index: end -->

## L0 — Deterministic core correctness

- `pnpm typecheck` clean under strict TypeScript, **from a cold check-out**.
  `packages/cli` reads `@agentix-e/rca-bench-factory-core` through core's published entry
  points, so the root script carries a `pretypecheck` hook that builds core
  first. Without it the script passed only on a tree where a build had already
  run, and failed on a fresh clone with errors in a file the operator had not
  touched. `test/typecheck-entrypoint.test.ts` runs the real script in a
  detached worktree with every `dist` removed.
- `pnpm lint` clean (no mocks, no secrets, no vendored corpus data, registry consistent).
- Unit tests pass with **≥ 95%** statements/lines/branches and **100%** functions.
  Measured at 99.95 / 99.93 / 100 / 99.95 on this revision; the residual is the
  documented backstops enumerated in [progress.md](progress.md), not gaps.

## L1 — Transform invariants

- **Idempotency** — applying a transform twice yields the same output.
- **Zero silent loss** — `inputCount === outputCount + quarantineCount` for every batch.
- **7-strategy matrix** — each of `time`/`unit`/`map`/`regex`/`template`/`lookup`/`expr`
  has a dedicated test, including error paths (a data problem becomes a result, never a throw).

## L2 — IR contract integrity

- **Structural** — `signal === payload.kind`; required fields present (G1).
- **Reference integrity** — every entity reference resolves; no dangling edges (G2).
- **Time consistency** — `injectTime` and `window` are canonical UTC ISO-8601 and
  ordered (`start ≤ injectTime ≤ end`).

## L3 — Gate and export soundness (mutation testing)

A 20-mutation suite of two halves: **MT-01…MT-15** and **MT-19…MT-20** corrupt a
known-good case or set and assert the gates intercept **100%** of them, and
**MT-16…MT-18** corrupt the *exported artefacts* and assert the official-metric
regression intercepts them.

> **20 is the count of mutations, not of assertions.** The file reports more passing
> tests than there are mutations, because each one is asserted from both directions --
> the mutated input must be intercepted, and the unmutated input must still pass, so
> that a suite that is red on everything is distinguishable from one that is
> sensitive. The two numbers describe the same suite at different resolutions and
> neither is a drift; a status line that quotes one while the other is expected is
> reading the runner's line count as the matrix's size.

The two columns below are **projections of the code, not prose about it**: the
mutation cell is `Mutation.description` and the verdict cell is `expected` (or, for
an export mutation, the target the official regression runs against). A test reads
this table out of this file and compares both columns with the arrays in
`test/mutation.test.ts`, so a row that stops describing what it names fails the
suite. Before v3.66 only the **ids** were compared, and measured at that revision
**thirteen of the eighteen rows named a mutation other than the one their id now
runs** -- the five that survived are MT-03, MT-12, MT-16, MT-17 and MT-18, and the
other thirteen had been paraphrased from an earlier set and never re-read, which is
what a document with no reader does.

| Id | Mutation | Caught by |
| --- | --- | --- |
| MT-01 | shift every timestamp by one hour | `SIGNAL_OUT_OF_WINDOW`, `WEAK_ANOMALY_SIGNAL` |
| MT-02 | declare a bogus unit on a numeric checkpoint | `UNKNOWN_UNIT` |
| MT-03 | rename service.name to serviceName | `SIGNAL_OUT_OF_WINDOW`, `WEAK_ANOMALY_SIGNAL`, `MISSING_SERVICE_NAME` |
| MT-04 | point the root cause at a non-existent entity | `UNRESOLVED_ROOT_CAUSE` |
| MT-05 | fail to isolate the answer key | `ANSWER_KEY_NOT_ISOLATED` |
| MT-06 | leave a raw IP and an email in the payload | `SENSITIVE_DATA_PRESENT` |
| MT-07 | delete the middle step of the causal chain | `CAUSAL_CHAIN_BREAK` |
| MT-08 | move the injection time outside the observation window | `INJECT_TIME_OUT_OF_WINDOW` |
| MT-09 | drop the metric series so the anomaly disappears | `MISSING_SIGNAL` |
| MT-10 | label every case as the easiest difficulty | `DIFFICULTY_SKEWED_EASY` |
| MT-11 | attach a numeric checkpoint with no unit at all | `NUMERIC_CHECKPOINT_WITHOUT_UNIT` |
| MT-12 | remove the topology edge that reaches the root cause | `CAUSAL_CHAIN_BREAK`, `UNRESOLVED_ROOT_CAUSE`, `CAUSAL_HOP_NOT_IN_TOPOLOGY` |
| MT-13 | duplicate a case inside the set | `DUPLICATE_CASE` |
| MT-14 | import a public benchmark case verbatim | `PUBLIC_SET_CONTAMINATION` |
| MT-15 | blank out the root cause entity | `EMPTY_ROOT_CAUSE`, `UNRESOLVED_ROOT_CAUSE` |
| MT-16 | reword the OpenRCA scoring_points so the official regexes recover nothing | official regression on `openrca-1.0` |
| MT-17 | drop the instance level from the RCAEval case path | official regression on `rcaeval-re2` |
| MT-18 | corrupt every AIOps2025 ground truth record so none of them parse | official regression on `aiops2025` |
| MT-19 | spell the root cause component into the task text | `LEAK_IN_QUERY` |
| MT-20 | publish a benchmark set both baselines already solve | `SATURATED_SET` |

If **any** mutation slips through, the gates are broken and must be fixed before any
export is trusted. `test/mutation.test.ts` asserts the suite results directly; the
`mutationTestPassed` field on `QualityGateReport` is carried through from `meta`
when the caller supplies it, and is **absent** from CLI output otherwise.

- **Every proved failure site is proved twice** (v3.41). `golden-master/gate-sites.json`
  carries a `provedBy` for each exit, and the claim has two halves. `pnpm lint` runs
  `verify-site-proofs.mjs`, which asks whether the named file **reaches** the exit;
  the `sensitivity` job runs `verify-sites-are-sensitive.mjs`, which asks whether that
  file **notices** the exit's absence -- one run per claim with that site's code
  replaced by success, and a baseline run per file so a red claimant cannot be
  credited with catching anything. Measured at **287 of 287** claim(s) across 77 file(s) -- two more
  than v3.140's 232, because an attempt that does not exist and an attempt with no job in it are two
  refusals `measure-ci-baseline.mjs` did not have before, and each carries a proof; two more again
  at v3.144, because a recording that cannot say which measurement is the newest and a measurement
  older than the one it would replace are two refusals the recorder did not have either; three
  more at v3.145, because a run that did not succeed, a step that never started, and a step whose
  number is its own bound are three shapes in which a number is not a duration; and two more at
  v3.146, because a red seed's day can fail to answer in two ways -- a workflow its reader cannot
  walk, and one the API will not return; one more at v3.147, because a recording whose tree on
  disk is not the tree that ran is a refusal the recorder did not have, and it is the fetch above it
  that answers which tree that is; and six more at v3.148, because a history written before an action
  had a name of its own needs six refusals to rewrite it safely -- and the usage check that gained the
  mode's clause is the same one site, so the exits did not move. At v3.149 the count moved neither way,
  and one row moved: `workflowOfThatDay`'s throw changed its sentence, the carry matches a sentence, so its
  proof was dropped rather than carried and was re-declared against the test that reaches it. A proof carried
  by a sentence the round had rewritten would be a pointer nobody had checked.
  Three more at v3.155, because a shard is a plan and a plan can be wrong in two ways: `--shard i/n`
  is an argument and a count that is not `i/n` is a refusal the gate did not have, and a slice that
  selects no gate would print a tidy zero-gate summary and exit 0 -- the vacuity shape one level
  down. The third is the same refusal the audit already made about an empty inventory, re-derived
  against the pre-shard list, so that a shard nobody selected and an inventory nobody filled do not
  share one sentence.
  Six more at v3.161, because the audit's two halves are divided by a committed table: four exits --
  `--costs` given a shard, a list, or no path at all; a shard with no table; a table that does not
  describe this tree; and a `--costs` run that did not measure every gate, which is the writer
  refusing to price the half of an inventory it skipped -- and two throws inside `gateShardPlan`, a
  table with no `gates` map and a gate it has not priced, which hand control to the caller the way
  `assignShards`' two do.
  One more at v3.208, because the streaming RFC 4180 log parser refuses an unterminated quoted
  field.
  One more at v3.209, because the label fetch for an OpenRCA slice refuses a slice id it does not
  know rather than guessing which system's label tables it means.
  Two more at v3.210, because the tree fetch refuses an unreadable backoff setting before any
  request is made and routes every listing or download refusal through one throw; both are proved
  by the new script's test file.
  Three more at v3.211, because the OpenRCA 2.0 descriptor generator and its parquet round trip
  add two gate scripts with three `fail()` sites between them, each proved by the new test file
  that drives the script.
  Two more at v3.214, because `cloudopsbench-roundtrip.mjs`'s two exits -- an argument set it
  refuses and a case that did not round-trip -- are each proved by the new test file that drives
  it.
  Twelve more at v3.215, because `itbench-roundtrip.mjs` adds two exits (a refused argument set and
  the computed verdict) and ten proved throws (the scenario refusal, eight YAML-reader refusals and
  the rethrow of an unreadable metrics table), all witnessed and bent by `itbench-roundtrip.test.ts`.
  The figure was 105 of 105 in both halves at v3.41, and it drifted for twenty-four rounds
  because nothing read the sentence -- an external reviewer quoted the 105 as the current
  state, which is what a number with no reader costs. `check-doc-counts` reads it now:
  it takes the counts from `golden-master/gate-sites.json` and refuses a present-tense
  claim that disagrees, so the only way to write an old figure is to date it. Both halves
  are mutation rather than reading, which is the only form this claim can take.
- **Every failure site publishes the guard that actually holds at it** (v3.42). Each
  entry carries a `condition`, and until v3.42 that column was read by scanning
  backwards for an `if` line -- which names the nearest `if` above the exit rather
  than the block the exit is in. Measured against a TypeScript parse of the same
  tree, 15 of 112 entries were wrong, three of them naming the opposite branch (a
  `catch` published as the argument check above it). The column now comes from the
  syntax tree, and `packages/core/test/derive-gate-sites-conditions.test.ts` holds
  one case per shape: a sibling `if` that already closed, a `catch`, an `else`, an
  `else if` chain, an `if` with no braces, a declaration, an inline closure, a loop,
  a `switch`, a brace inside a string, a regex literal holding quotes, and a
  template literal holding a substitution.
- **The site list and the exclusion tally partition every exit** (v3.43). Until
  v3.43 the two halves were computed by two different line-shaped readings, and
  they disagreed: the committed file said `{15 zero, 3 indirect}` where the tree
  holds `{16 zero, 2 indirect}`. The totals matched anyway, because one count had
  been lost (`if (officialDirArg === undefined) process.exit(0);`, an exit that
  does not begin its line) and one invented (a docstring in the deriver, counted
  because the comment stripper desyncs there). One pass over the syntax tree now
  puts every `process.exit(...)` call in exactly one of `sites`, `zero`,
  `indirect`, and `derive-gate-sites-tally.test.ts` holds that against an
  independent traversal of every script in `scripts/`. `multiline` is gone: a
  basket a tree reader cannot reach, which read 0 in every round it existed. (The
  `indirect` basket named in that sentence is gone too, in v3.44 -- see the next
  entry -- so the partition it describes now has two halves.)
- **A failure exit is counted by what the process exits with, not by the shape of
  the sentence** (v3.44). Three readings, one subject. (1) `process.exit()` with no
  argument exits 0 and was published as a failure site, because the rule asked
  whether the argument is *the literal zero* and absence is not the literal zero; a
  site with nothing to hollow would have been reported by the sensitivity pass as a
  witness that does not depend on it, which is an accusation against a test for a
  defect in the rule. (2) The `indirect` basket held exactly two calls, and both
  were `main().then((code) => process.exit(code))` -- `code` is `main()`'s return
  value, so that one sentence decides the script's status; the inventory published
  each script's `.catch` arm, which only fires on a crash, as its failure exit, and
  filed the verdict-carrying call as "not a site". A call that runs ends the process
  wherever it stands, which is what `condition` is for, so the basket is deleted:
  **112 sites -> 114**, `{16 zero}` beside them, 130 calls partitioned by
  `derive-gate-sites-tally.test.ts` against an independent traversal. Both new sites
  are proved by measurement: `fault-extraction-scripts.test.ts` drives `main()` to
  1, 2 and 3, and `verify-site-proofs.mjs` observes the exits at those two lines.
  (3) A reference the reading cannot resolve is **refused**, not skipped:
  `process.exitCode = 1` (a status no hook here can see), an alias, a destructured
  binding (the reference exits nothing, the call does, and the trace would report a
  line the inventory never published). Measured: 0 in `scripts/`. Clearance:
  `derive-gate-sites-refusals.test.ts` drives every refused spelling and every
  accepted one, so the published set is a subset of what the sensitivity pass can
  hollow by construction rather than by hope.
- **The diagnostic column stops at the function, not at a distance** (v3.44). The
  scan for a site's message had a floor of 60 lines, which crossed the boundary that
  matters: for `score-fault-extraction.mjs:153` it reached `M1 exit condition met.`,
  the sentence printed on the *success* path, five lines above the exit that fires
  when the condition is not met. Measured over all 130 calls, moving the floor to the
  enclosing function changes **4** rows and **no published site's diagnostic**. Where
  no message exists in scope the site publishes `verdict` -- the expression whose
  value becomes the status -- so no row is a bare coordinate.
- **A refusal is a throw as well as an exit, and both are inventoried** (v3.45). A
  gate that throws and lets the exception escape ends the process with status 1 --
  to a shell, the same refusal as `process.exit(1)`. The tree holds **41 throw
  statements across 15 scripts** and the inventory published none of them, so the
  campaign's three questions (is it reached, is it depended on, can the gate be
  hollowed) were never asked of any. The shape that made this a defect:
  `measure-ci-baseline.mjs` refuses a run whose jobs carry no `batteries` with a
  **top-level throw**, while the `process.exit(2)` for a usage error beside it was
  published and proved -- and the only test drove the usage arm, so the refusal that
  runs when the network answered had never executed. The inventory now publishes a
  second partition, `throws`, with four dispositions that add up to the number of
  statements: `fatal` (ends the process, proved like a site), `unguarded` (hands
  control to its caller), `guarded` (caught in this frame), `rethrow` (forwards a
  decision made above). Clearance, each a distinct check: the partition is recounted
  by an independent traversal of all 75 scripts; `gate-sites-are-proven.test.ts` rule
  8 refuses a `fatal` with no proof, a row that says neither proved nor exempt, a
  partition whose counts disagree with its rows, and an empty partition (the clause
  "a proof on any other disposition" was this round's and is corrected in v3.46
  below); `site-proofs.mjs`
  observes a fatal throw from the gate's own `uncaughtException` listener, kept in a
  separate trace from the exit hook so a crash cannot satisfy a claim about a refusal
  the gate chose. `verify-sites-are-sensitive.mjs` names the claims it does **not**
  mutate -- a throw has no seam a value-mutant can replace -- rather than leaving them
  out of a total that reads as complete. (v3.46 emptied that list: a throw's seam is
  its source, and all 32 are removed by the loader that records them.)
- **A throw row says whether a test reaches it, and the instrument can prove it** (v3.46).
  v3.45 published 41 dispositions and proved one, which left forty rows saying *what a
  throw is* and nothing about whether any test had ever executed the line. The census
  that answered it needed an instrument that did not exist: V8 coverage cannot answer,
  because a block ending in `throw` never increments its counter (measured on a
  three-function probe: caught throw, escaping throw, no throw -- all `count: 0`), so
  `scripts/throw-witness.mjs` rewrites `throw X;` into
  `{ record(line, file); throw X; }` at load time, in both roads into a process (the
  ESM loader for a spawned gate, a Vite plugin plus a worker setup file for an imported
  module). Measured: **21 of the 41 rows reached, 20 not**. Of the twenty, eleven are
  now driven -- ten by `published-refusals.test.ts`, one by
  `derive-gate-sites-refusals.test.ts`, and two by tests that named the file rather
  than the line -- and nine carry a sentence about the line they guard instead of the
  word "unreachable". Clearance, each a distinct check: `gate-sites-are-proven.test.ts`
  refuses a row that is neither proved nor exempt, a `proved` row with a reason, an
  `exempt` row with a `provedBy`, a short or repeated reason, and a `fatal` row with no
  proof; `verify-site-proofs.mjs` claims **all 32 proved throws** and honours each by
  the line having been **reached**, which is what the witness records and what a test
  that catches the throw still satisfies; `verify-sites-are-sensitive.mjs` removes each
  of the 32 statements and requires some test to go red -- **0 survivors in 190 runs**;
  and `throw-witness.test.ts` holds the rewrite over fourteen positions a `throw` can
  occupy, asserts the interpreter still accepts the result, asserts the line numbers
  are unchanged, and drives the two roads (a child that carries the preload, and an
  import through the plugin) so that "found zero" cannot mean "instrumented nothing".
- **A reader follows the binding nearest the write, not the first one in the file** (v3.46).
  `tests-do-not-write-inside-the-package.test.ts` follows a write's target through its `const`
  bindings and kept the first binding per name. `published-refusals.test.ts` binds `path` twice
  -- to a repository path and to one under a scratch directory -- so a test writing into `/tmp`
  was reported as racing every other worker. A false positive is the direction that gets a
  guard switched off, so the resolver is name-scoped: the nearest binding at or before the
  write, and a binding's expression resolved at its own line. Clearance: two controls, one per
  order (a scratch binding declared after a root binding is not flagged; a root binding
  declared after a scratch one is).
- **A comment is found by the token boundaries, not by a lexer** (v3.43). Both
  hand-written strippers desynced on a quote or a backtick inside a regex literal
  -- 12 of 75 scripts, 28 of 219 test files -- and the second one credited two
  gates to a file that mentions them in prose. Clearance: the token sequence of all
  295 files in `scripts/` and `packages/core/test/` is identical before and after
  the strip, so a comment that survived (a token gained) or code that was blanked
  (a token lost) both fail `gate-proofs.test.ts`.
- **A job either bounds its steps or it does not, and every job is asked** (v3.48). The
  step budgets were written for the one job that had timed out and the recording named that
  job, so no other job could be asked whether it bounded anything: `verify` spent **532 s
  across 11 steps** -- 341 of them in `lint` -- and named none of them, in the job next door
  to the one the rule came from. The recording now holds every job keyed by the workflow's
  own id, `readWorkflow` returns the jobs themselves (id, label, budget), and a job that
  costs more than the 3-minute floor across more than one step must bound every step. A job
  with exactly one step is excused -- the job's budget already names it -- and the exception
  is printed rather than assumed. Clearance: a fixture per road (a job with no bounds, a job
  with half its bounds, a job under the floor, a one-step job, a job the recording has never
  measured, a recording that outlives its job).
- **A bound is arithmetic, so the job budget has to hold the bounds it declares** (v3.48).
  Re-recording a green run three days newer than the baseline refused the shipped numbers
  five ways -- 12 min against 479 s, 5 against 221, 5 against 185, 13 against 416, and one
  bound expiring at **31 min inside a 30-minute job**. The arithmetic then said the job
  could not hold its own bounds at all (16 + 14 minutes for two steps that measure 479 s and
  416 s), so the batteries split into two jobs, 674 s beside 914 s; and `sensitivity`'s
  18-minute bound could not live in a 15-minute budget, so that job declares 20. Clearance:
  `check-ci-budget.mjs` is part of `pnpm docs:check`, and the deadline rule refuses a bound
  that the job would outlive.
- **A rule about jobs is an equality over jobs, not a list of the jobs that existed** (v3.48).
  The new battery job runs vitest through `backend-support.py`, so
  `cold-tree-job.test.ts` -- every job that runs the suite installs the shells its fixtures
  spawn -- asked it for `zsh` and got nothing back. The step is there now; the equality is
  what found it, one round after the job was written.
- **A recording is only as good as the tree it describes, and the ledger is the second
  opinion** (v3.49). Every rule in `ci-budget.mjs` read the recording's *contents*, and all
  five passed on a recording of a tree that had since run again: `41670923224` at
  `61dff700c` sizing the bounds of `91e320884`, whose run is `41677264353`. A recording does
  not age in any way its own numbers show, so `R7` compares it with the newest run the
  progress ledger reports -- a `| CI |` row is written after a green run, so the newest id in
  one is a run this repository has already read. Clearance: the gate's first red was the tree
  the rule was written in, and its repair is a command it prints (`measure-ci-baseline.mjs
  <run>`); a fixture per road (older than the ledger, newer than it, no ledger, a ledger that
  could not be read).
- **The bounds follow the measurement only if a new one is taken** (v3.49). Citing the round's
  own run and re-recording it left every bound valid; the run *after* it measured the same
  steps again and two had grown (494 -> 530 s, 418 -> 427 s), which put 17 minutes under twice
  530 and 14 under twice 427 by 40 s and 14 s. Both move to 18 and 15, and the deadlines still
  fit (18.4 and 24.2 of 25). Clearance: `R7` is what makes the re-record unavoidable, and the
  arithmetic is what turns a drifted measurement into a refused bound rather than a slow
  failure.
- **A closing reading that does not name its run is a row, not a measurement** (v3.49). The
  half of `R7` that makes the other half mean anything: the ledger's **newest** `| CI |` row
  must name a run id, because otherwise the recording is unopposed and the gate's silence
  reads as agreement with a round nobody compared it to. Three older rows in the shipped log
  name none; they are **counted and printed** rather than corrected, because deriving an id
  from a commit now would be inventing provenance -- two runs exist per push. Clearance: the
  summary line carries the count, and `ledger-runs.test.ts` holds a case per rejected shape
  (a nine-character commit, a thirteen-digit token, a named row followed by an unnamed one).

- **An exemption names the test that holds its statement** (v3.50). Six throw rows were exempt,
  and each exemption was a paragraph explaining why no test could reach the line. That is a rule
  about prose, and prose cannot fail: four of the six had a test measuring their claim and never
  said so, and two had none. Each row now carries a `statement` (the claim, falsifiable) and a
  `heldBy` (`{file, test}`, exact title), and rule 9 of `gate-sites-are-proven.test.ts` refuses a
  row without either, a file that does not exist, a file that is not a test, a title the file does
  not carry, two exemptions held by one test, two exemptions stating one claim, and a proved row
  that also carries an exemption's claim. Measured: renaming one title in the inventory turns the
  rule red with the row and the title in the message. The rule's limit is stated where it is
  implemented -- it checks that the title exists, not that the assertion inside it is the claim.
- **A statement test must be able to fail against the defect it describes** (v3.50). The two pack
  claims are measured on the shipped tree and on the committed index, not on a fixture: the pack
  must list each path once, and must carry every file in `examples/order-prod` plus
  `MANIFEST.json`. Writing them found `readExampleFiles()` walking one directory and skipping
  every non-file silently, so an example in a subdirectory would have vanished from the download
  with the index agreeing. Reproduced (`examples/order-prod/nested/extra.json`: 9 rows before, 10
  after), fixed by a recursive walk, and the committed artefacts did not move a byte.
- **A partition is closed by the classifier, not by two tallies agreeing** (v3.50). The type-miss
  counts were compared with three counts computed in the test, which agrees with itself for any
  number of kinds; a fourth kind would have incremented a key that does not exist and only the
  exempt guard would have noticed. `classify`'s return set is now measured against the **shipped**
  function over an adversarial table -- an empty pair, one that normalizes to nothing, one that
  differs by case, one sharing a single token, and every recorded miss of both runs.

- **An exemption carries the edit that makes its claim false** (v3.51). Rule 9 required a claim
  and the test that holds it; a title is an index, and nothing checked the body behind it. Every
  exempt throw now carries `mutant: {file, find, replace, defect}`, and
  `verify-claims-are-sensitive.mjs` applies it and requires the named test to go red: **7 claims,
  12 runs, 0 survivors**. Rule 10 refuses a `find` that no longer occurs exactly once, a
  replacement that is the edit's own text, a target that does not exist, a target that is a test,
  a `defect` nobody can review, two exemptions naming one edit, and a proved row that also names
  one.
- **A red run is not a caught claim** (v3.51). A mutation that does not parse fails every suite
  for a reason about the mutation, which is how a battery reports a red as proof of everything. The
  verdict scans the failure text first: `SyntaxError`, `Transform failed`, a module that will not
  load, and a TypeScript plugin error are reported as **unmeasured** with the failure quoted, and
  the summary separates a red on an assertion from a red on the code's own guard -- 6 and 1 on this
  tree, because the m1 partition's claim is enforced by the probe refusing to publish.
- **A check may not take both sides from the same reader** (v3.51). `--check` compared the example
  archive with an index written by the reader that produced it, so a reader that dropped a file
  produced three artefacts that agreed with each other (finding 398, one layer up). The build now
  compares the archive with a walk it does not share -- `opendirSync` handles descended by hand --
  and refuses in both directions: a tree file the pack does not carry, and an archive that is not
  exactly `README.md`, `run.sh` and `MANIFEST.json` larger than the tree. Both counts are
  published, so the page shows **9 rows against 6 files**.
- **A step may be bounded before it has been measured, for exactly one recording** (v3.52).
  `R2` refused every step the recording had never measured, and a recording cannot describe a step
  that has not run -- so no battery could arrive with a bound, and the previous round folded a
  second command into an existing step's line and left the name describing half of it (finding
  405). `golden-master/ci-declarations.json` now holds the sentences that break the ring, and `R8`
  refuses one unless: the step exists in that job, the bound is the workflow's own, the recording
  still does not measure it, the bound clears the floor, its expiry fits the job's budget, no
  measured step follows it, and it argues for itself in at least forty characters. The lifetime is
  one recording and it is structural -- the recorder will not write a reading that omits a step,
  `R7` forces a refresh on every round that cites a run, and the gate refuses the tree until the
  sentence is deleted. `R4`'s multiple is settled by that refresh rather than by the round that
  added the step, which is where the bet is placed and where it is paid.
- **A check may not compare a thing with itself, named per side** (v3.52). `--borrow` recorded a
  new job's steps from the job it was split out of, including that job's *budget* -- so `R6`
  compared the workflow with itself for a borrowed job and could never fire, while the deadline
  arithmetic used a ceiling the borrowed seconds had never been spent inside. The recorder now
  refuses a borrow across a budget and prints both numbers (finding 406): a step's cost is a
  property of the command, and a budget is not.

- **A published table is a derivation, or it is a table nobody reads** (v3.80). `## Repository`
  published eight measurements of this repository and `grep -rn` found no reader for any of them:
  commits `95` for 530, tests `2341` for 6,246, tracked files `208` for 633, every row wrong by a
  factor of two to six, in the document whose first principle is that a claim is only accepted
  when something produced it (finding 508). The repair is a rule rather than a retyping:
  `scripts/check-repository-table.mjs` performs each derivation and refuses a drifted value, a
  label it cannot derive, a row that has gone missing, and a `Commits` cell whose dated revision
  does not resolve. **The one row that cannot be current is dated** -- the commit that writes it
  is the commit it would have to count -- and the date is checked, so the number is verifiable
  against a checkout forever instead of true once.
- **A measurement carries the name of what it measured** (v3.80). The stall gauge failed a file
  at 47,727 ms against a 45,000 ms budget with **6,246 of 6,246 tests passing**; the same file on
  the same tree measured 11,905 ms alone, 11,547 ms alone under coverage, and 14,448 ms with two
  workers (finding 507). The number was wall clock and the sentence was about the file, and the
  difference is what a loaded box does. The reading now carries both quantities -- wall and CPU
  -- and the verdict names both without asserting which cause it was, because a low CPU figure is
  also what a descheduled process looks like. The budget itself does not move: the deadline it
  guards is a wall clock. What moves is the file's cost, and the split is what located it: 9,630
  ms of wall against 820 ms of CPU was twenty-nine copies of a fixture, not arithmetic.
- **A gate's diagnostic is the line it prints when it fails** (v3.80). The inventory fingerprints
  a failure site by the nearest printed string above it, so a gate that prints its verdict before
  branching on its problems has its *success* line published as what it says when it fails -- and
  nothing could see it, because the annotation was carried, the proof resolved and the site was
  counted (finding 509). `violationsOf` rule 11 refuses a diagnostic matching `:\s*OK\b` on both
  populations; zero of 133 sites and zero of 99 throw rows carry one, and it fails on the corrupted
  inventory the battery builds. It reads a token and not control flow, which is stated as the
  rule's limit rather than papered over.

## L4 — Official reproduction (Golden Master, official metrics and round trip)

- `golden-master/verify.mjs` re-runs every exporter against the self-contained
  fixture in `fixture.json` and checks the output against the committed anchors in
  `expected.json`, byte for byte (6 OpenRCA + 4 RCAEval files).
- `golden-master/fetch-and-verify.sh` runs that self-contained check, then prints
  the per-dataset instructions for repeating it against official data you have
  downloaded yourself. It performs **no network access**: fetching is left to the
  operator, who is responsible for the license terms in `THIRD-PARTY-NOTICES.md`.
  Treating the self-anchored check as if it validated external data would be a
  category error — it can only prove our output is stable, not that it is right.
- Reproduced outputs must match within stated tolerances (byte-exact for CSV layout,
  value-tolerant for floating-point metrics).
- **Official-metric regression** (`pnpm official:check`, and
  `rca-bench official` for any dataset): the answer key a target exports is
  submitted to that target's *published* metric and must score **1.0** under its
  own rule, on real exporter output. This is a strictly stronger claim than the
  field contract `score` makes: a dataset can be perfectly well-formed and still
  unscorable.
  - Every declared facet must be **sensitive** to perturbation (the metric is not
    vacuously returning 1) and every undeclared facet **inert** (the facet list is
    exactly right).
  - The regression must grade **the submission it publishes**, read back from the
    export through `readOfficialSubmission`. It may not build a prediction from
    the answer key: doing so makes the check self-referential, and a `record.csv`
    that has been corrupted or deleted then still reports `passed` because the
    only thing compared was the key against itself. Four corrupted-submission
    injections were silent before this was required.
  - A target that exports zero cases fails unless the caller states why
    (`--allow-empty-reason`), so no exporter can hide behind a skip.
  - **A term with no denominator has no credit to give.** Every rate in the
    scoring path answers `undefined` when the answer key declares nothing to
    match against, rather than `1`; the aggregate then averages only the terms
    that do have a denominator. An empty denominator is not a full score, and it
    is not a missing measurement either — it is the absence of the quantity
    being measured.
  - **A verdict of zero must produce a score of zero.** The structure rate is
    credited only when the structure report passes, because four of its checks
    are vacuously true on an export that does not exist ("query.csv carries no
    answer key" holds when there is no query.csv; both telemetry header checks
    explicitly accept an absent directory; zero rows align with zero rows). An
    empty export reported `score: 15` before this was required.
  - **The checksum rate divides by the export, not by the anchor set.** A file
    the anchors never mention is an unverified file, and the rate has to say so;
    otherwise one anchor out of twenty-two reads as `score: 100`.
  - **Every named target has an explicit aggregation branch, and an unnamed one
    stops the build.** The chain and the ground-truth reader both end in a
    `never` guard. A target that no branch names used to inherit the generic
    strict formula in silence, which is how `openrca-2.0` came to report strict
    accuracy while its own spec advertises `matched facets / scored facets`.
  - **Every metric is labelled by how far it is from somebody else's code, and the
    label is derived rather than declared.** Three values: `replayed` (a corpus in
    `golden-master/` runs the released artefact's rule case by case), `transcribed`
    (a published prose rule with no released code) and `derived` (upstream publishes
    neither the rule nor its constants). The two-value version this replaced could
    not separate the first two — which is the distinction every disagreement found in
    this repository turns on. `provenance-matches-the-census.test.ts` maps each census
    class to one label, so the registry cannot claim more than the census supports,
    and `rca-bench official` reports the split (`5 / 3 / 1`) beside the counts.
- **OTLP ingest reads the encodings exporters actually write**, not only the one
  form the spec documents first. Five defects were reproduced here; the
  requirements below each exist because a legal document produced a wrong number
  with no error.
  - **A field is accepted in every form its encoding admits.** `asInt` arrives as
    a quoted string and as a JSON number; the OTLP JSON mapping documents the
    first and protojson emits the second. A numeric `asInt` used to be quarantined
    as "no numeric value" while its own quarantine record plainly contained one.
  - **Time conversions are exact before they are narrowed.** Nanoseconds become
    milliseconds by integer division in `BigInt`; `n * 1e-6` reported a 1 ms span
    as `0.999755859375` and disagreed with exact division on 2500 of 4000
    consecutive millisecond pairs. A duration wrong by a fraction of a
    millisecond is undetectable downstream: it is finite, positive and plausible.
  - **A value that is present is never silently dropped, and never silently
    defaulted.** Span status arrives as an enum name (`"STATUS_CODE_ERROR"`) and
    as a number. The reader matched numbers only, so an error span ingested with
    no `status` at all and **no quarantine entry** — the defect could only ever
    make a corpus look better than it was. Both encodings are read, and a code
    that is present but unreadable is quarantined.
  - **"Absent" and "unreadable" are different claims.** `severityText: ''` is an
    exporter with nothing to say, not an exporter saying something
    unrecognisable; it was quarantined as `invalid severity ''`, adding an entry
    that blames a record which was never at fault.
  - **Negativity is judged on exact instants, not on truncated units.** A span
    whose end precedes its start by one nanosecond truncated to `durationMs: 0`
    and passed as a legal zero-length span. An inverted timestamp is the broken
    clock signature this corpus must never contain, and truncation hid every
    inversion smaller than a unit.
- **LLM transport reads every completion the server sent**, and a credential never
  appears in code or git. This module had no test file at all while being the
  shared transport under both the DeepSeek and OpenAI adapters.
  - **A leading unusable choice does not discard the answer behind it.** An
    OpenAI-compatible server returns a first choice with no text for a refusal or
    a content-filtered turn; reading only `choices[0]` threw while a usable
    completion sat at index 1. Choices are inspected in order.
  - **Every malformed shape produces this module's own named diagnostic.** A
    `null` choice leaked `TypeError: Cannot read properties of null (reading
    'message')`, which names a JavaScript operation rather than a response shape.
    A `TypeError` is not an acceptable error for a bad response.
  - **An empty completion is not a completion.** The declared return type is
    `string`, so accepting `''` made an empty answer indistinguishable from a real
    one. Whitespace is still accepted, because that is a real answer.
- **A prompt and the parser fed by it must agree on the contract.** This is the
  first requirement in this document that spans two functions, because the defect
  did: reading either file alone showed nothing wrong.
  - The prompt must state a vocabulary as a vocabulary — `one of: …`, with the
    match rule — not as a bare field placeholder that a model has to infer from.
  - A value whose only deviation is casing or surrounding whitespace must survive
    the pipeline. Measured before this requirement: a reply of `NETWORK` parsed as
    `ok: true` and then failed validation with `invalid fault category 'NETWORK'`,
    so a correctly-extracted fault was rejected and the H3 reviewer was told the
    **category** was wrong when it was the **casing**.
  - An out-of-vocabulary value is rejected where it is read, naming the offending
    string, rather than deferred to a validator that reports it as a category
    error.
  - A synonym (`net` for `network`) is still rejected: that is a judgement, not a
    normalisation, and H3 is where it belongs.
- **A generated layout is a claim about a contract, and the contract is closed.**
  The rule generator's whole output is a mapping whose keys name IR fields, so the
  field set is a closed vocabulary and a name outside it is an error, not a stray
  key.
  - **An unknown field name is rejected, not dropped.** Measured before this
    requirement: a layout keyed `timstamp` parsed as `ok: true`, producing a layout
    that declared nothing while the parser reported success, and the *next* stage
    then reported the field as missing. A name is either accepted or rejected; it
    is never silently discarded.
  - **The check is per signal kind.** `spanName` is a real IR field and is still
    not a metric field. A membership test against the union of all kinds would
    accept every name a model can borrow across kinds, which is exactly the class
    of name a model shown the whole contract family is most likely to produce.
  - **An enum-valued field is checked against its enum, where it is read.** The
    declared type is erased at runtime, so for input that arrives as JSON from a
    model a cast is not a check. Measured before this requirement:
    `"semanticType": "not-a-real-semantic-type"` reached the IR and the schema then
    rejected the whole signal, discarding an otherwise valid record and naming the
    payload rather than the field.
  - **The prompt names every vocabulary the parser enforces**, not just the field
    that carries it — and only for the signal kinds that have the field.
- **A validation that replays nothing reports nothing.** Where a check consists of
  replaying a claim against evidence, an empty evidence set is a **failure**, never
  a pass. Measured before this requirement: `validateGeneratedLayout(layout,
  'metric', [])` returned `{"valid": true}`. Reachable in practice, because a
  source whose sample window contains only blank rows yields no samples, and the
  signature then reads as a verified layout. The missing-evidence reason is
  reported after the structural reasons, so a caller iterating on the layout is
  told about the layout first.
- **A completion is every text the server sent, and a transport error names the
  response.** The Anthropic adapter reads an array of typed blocks, so both halves
  of this need stating.
  - **A leading block of another type does not discard the answer.** Measured
    before this requirement: a leading `tool_use` block threw while a usable text
    block sat behind it. A non-text block is skipped, because it is a legitimate
    part of a response that carries no completion.
  - **A completion split across blocks is joined, not truncated.** Measured before
    this requirement: two text blocks returned only the first, and because every
    prompt this module serves asks for JSON, the consequence surfaced downstream as
    "malformed JSON" — a diagnosis naming the model's formatting for a parser that
    dropped half its output.
  - **A blank completion is not a completion**, and surrounding whitespace on a
    non-blank one is preserved rather than trimmed.
  - **Every malformed shape produces this module's own named diagnostic**, and
    never a `TypeError`, which names a JavaScript operation rather than a response
    shape. The offending block's **position** is named, and a non-array `content`
    field is distinguished from an empty one.
- **Round trip** (`rca-bench ingest` → `rca-bench export` → `rca-bench official`):
  official dataset data is read into the IR, written back out in the target's own
  layout, and graded by the published metric. The three anchors above all begin
  from a bundle *we* authored, so they cannot detect a misunderstanding shared by
  our exporter and our scorer; the round trip begins from the dataset itself and
  therefore can.
  - Case labels (root-cause component, fault type, injection time) are supplied in
    the descriptor and **never inferred**; a reproduction scored against a guessed
    answer proves nothing.
  - A component that is neither observed in the telemetry nor declared as an entity
    fails the ingest, so the emitted bundle is reference-complete by construction.
  - Zero silent loss: every source record is a signal or a quarantine entry, and a
    file claimed by no case is reported, not dropped.
  - A case that was never actually read is reported in `hardErrors`; a reproduction
    with non-empty `hardErrors` does not count as complete for that case.
  - Licensed corpora are never vendored: they stay out of the repository, and
    `golden-master/` holds case descriptors and a fetch registry rather than checksum
    anchors for data we do not have. Two workflows run this anchor:
    `anchor-roundtrip.yml` on every push against a synthetic corpus in the official
    layout (no network, no upstream data), and `official-data.yml` on a runner against
    the real corpora, fetched to the runner's temp directory outside the working tree.
    §2.40 states what each one does and does not establish.

### 2.39 CLI argument contract (audit pass 5)

The parser is the boundary at which a malformed invocation becomes an internal
one. Every criterion below is a statement about *where* a failure is reported:
the caller must learn that a flag value is wrong from a message naming the flag
and the reason, not from a downstream exception.

- **`--cases` is an array.** A JSON value that parses but is not an array is
  refused by the parser. `{"not":"array"}` must not reach `readCases`, which
  would fail on `.map`.
- **`--anchors` entries are SHA-256.** Each entry is a non-blank file name paired
  with a 64-character hex string. `{"a.txt":123}`, `{"a.txt":"abc123"}` (wrong
  length) and `{"":""}` are each refused, and the message names the offending
  entry. An empty anchor object is refused too: it asserts "verify these bytes"
  while supplying nothing, and a green result from it is indistinguishable from a
  run that checked no hash. Omitting the flag is the honest way to score
  structure only.
- **An offset is a whole minute within the zones that exist.** `-720..840`
  minutes (UTC-12:00 to UTC+14:00), an integer, and the value must survive an
  exact round trip through `Number()` — `0x10` and `1e3` are rejected because
  they are not the offset that was typed. A negative offset is spelled
  `--assume-offset-minutes=-300`; a bare `-300` cannot be a separate token, and
  `node:parseArgs` reports it as ambiguous. That is standard CLI behaviour, and
  the `=` form is the spelling the parser must accept.
- **A window is a whole millisecond within a day.** `--lead-ms` and `--lag-ms`
  are `0..86400000`, integer, exact round trip. The upper bound is not
  cosmetic: a 21-digit literal used to become `1e20` ms — about three billion
  years — which parses, is used, and includes every signal in the slice without
  ever throwing.
- **A blank path is not a path.** Every path flag on every command rejects a
  whitespace-only value, and the message names the flag. Surrounding whitespace
  around a *meaningful* path is stripped rather than rejected, and an internal
  space is preserved.
- **Two exemption rules apply here, and both are measured rather than assumed.**

  1. `asNonBlank`'s `typeof value !== 'string'` branch is **not covered and not
     coverable** by any argv, because every flag read through it is declared
     `type: 'string'` and `parseArgs` refuses such a flag when no value follows.
     The branch is defence in depth for a future spec, and it does not count
     against the per-module branch floor — but the *invariant that keeps it
     unreachable* is guarded by a test that reads the flag table and fails if a
     flag read as a string is declared as anything else.
  2. `parseInteger`'s `Number.isSafeInteger` test is **redundant within every
     range the CLI declares**, for one of two reasons, and pass 47 had to say
     both. Where the bound is small — `0..86400000` for the windows,
     `-720..840` for the offsets — an unsafe integer is at least nine orders of
     magnitude outside it and the range test rejects it. Where the bound **is**
     `Number.MAX_SAFE_INTEGER` — `--limit`, `--size` and `--timeout-ms` — the two
     tests are the same test, because `n > 2^53 - 1` is exactly what
     `!Number.isSafeInteger(n)` means for an integer. The injection matrix
     records this as a **green** result on purpose; the check is kept because the
     redundancy is a property of today's bounds, not of the function.
     `pullInstant` is the case that shows the distinction is real: it has no
     range beside it, so `Number.isSafeInteger` is the whole of its bound and is
     load-bearing there.

Both exemptions are recorded in [`audit.md`](./audit.md) with the measurement
that established them. A module touched by an audit pass is normally required to
reach 100% on all four dimensions; `args.ts` carries exactly these two
documented exemptions against its branch dimension, and nothing else.

### 2.40 Official-data round trip (audit pass 6)

The fourth L4 anchor is the only check in this document whose subject is a path this
repository does not author. Everything below is therefore stated as a criterion about
**what a green result means**, because the failure mode of this anchor is not a wrong
number — it is a green run that established nothing.

- **The corpus is fetched, not stored.** `scripts/fetch-official.mjs` writes to a path
  outside the working tree and refuses a destination under the repository root. Only
  the anchor-4 workflow may call it, and it fetches to `${{ runner.temp }}/official`
  -- not `/tmp`, which is a 7.9 GiB tmpfs on the ubuntu-26.04 runner image and cannot
  hold the corpus (finding 261). `check-no-vendored-data.mjs`
  fails the build if telemetry-shaped data (`.json`, `.csv`, `.tsv`, `.jsonl`,
  `.ndjson`, `.parquet`, `.zip`, `.gz`, `.tar` over 1 MiB, inside a corpus directory
  segment) appears in the tracked tree. Both directions are tested: a committed corpus
  file is rejected, and `docs/RE2-OB-notes.md` is allowed because the match is on
  path *segments*, not substrings.
- **No label is transcribed, by a human or by a script.** The case descriptors the
  round trip consumes are derived from the extracted corpus itself —
  `component`, `faultType` and `injectTime` come from the directory name and
  `inject_time.txt`. `scripts/gen-rcaeval-cases.mjs` is the only producer, and its
  default output path does not exist until it has run, so a hand-written descriptor
  file cannot be substituted for a derivation. A test asserts that the default path
  being absent is an error which names the generator.
- **The oracle is upstream's rule, not ours.** `check-official.mjs --official-dir`
  ingests the corpus, exports it, and scores the export with RCAEval's published
  metric. The ingest path must resolve the root-cause component to a graph entity, and
  the entity id must be the graph-qualified form
  (`service:rcaeval/ts-order-service`): the bare id is ambiguous, and an ambiguous id
  that happens to resolve is not a pass. **As of finding 176 the claim has an oracle
  behind it**: the scorer is held to upstream's own `Evaluator`, run at
  `259ea4167160256a74ad30004aa3d96a998c846e` over 86 case sets, pinned in
  `golden-master/rcaeval-evaluator.json` and asserted by
  `packages/core/test/rcaeval-evaluator.test.ts`. Before that it was a transcription,
  and the transcription was wrong -- `avg5` averaged per-k rates that had already been
  rounded, by 0.01 in 29 of 317 generated sets, which no input this project had ever
  scored could have shown.
- **OpenRCA 1.0 is held to its evaluator the same way, and the rule changed when it
  was.** `golden-master/openrca-evaluator.json` pins `microsoft/OpenRCA`'s
  `main/evaluate.py` at `c121a483a5a91dbae50708e5942c42a6609098b2` (10,536 bytes,
  sha256 `9a1c2351…d53f1`), records 28 `(prediction, scoring_points)` pairs and the
  `(passing, failing, score)` triple the evaluator returns for each, and
  `packages/core/test/openrca-evaluator.test.ts` replays them through this
  repository's scorer. **25 agree; 2 are declared differences, each with its
  direction and its reason** — upstream truncates a reason at an embedded quote, and
  upstream finds a JSON block inside prose. Both are parser differences, and
  reproducing either would score a correct answer lower for being correct.
  Before this the rule was a transcription of "matched criteria / criteria" over
  **one** root cause: measured on the first 25 cases, **10 disagreed**, inflating a
  two-root key to 1.0 where upstream says 0.83 and scoring a correctly permuted
  two-root answer 0 where upstream says 1.0.
- **No metric may cite this repository as the source of its own rule.** OpenRCA 2.0's
  `source` was `docs/targets/openrca-2.0.md` and its `quote` was a sentence written there,
  so the claim's evidence was the document making the claim. `golden-master/openrca2-evaluator.json`
  pins the paper that actually defines the metrics (arXiv 2606.27154v2, 962,086 bytes,
  sha256 `2c8388aa…`), records five clauses verbatim, and notes the negative result that
  makes the old quote wrong: `open-sourced` occurs zero times in the paper and neither
  `2.0` nor `PAVE` occurs in `microsoft/OpenRCA`'s README. The rule is now four of the
  paper's nine quantities — EM (the headline), AnySvc, Node F1 and Edge F1 — with the other
  five declared absent and argued, and `evidence` no longer scored by a metric no published
  metric scores it. `openrca2-evaluator.test.ts` asserts the source is not a `docs/` path.
  **PR is implemented too, and the field it seemed to need was already there**: PAVE admits
  a path only if every node on it deviated beyond its baseline screen, so the annotated
  path's nodes *are* alarm nodes. The set used is a subset of the paper's, which makes the
  reported `pr` a **lower bound** — stated in the corpus under `alarmNodeBasis`, because a
  claim of parity would be the defect this whole campaign is about.
- **ITBench's pass@1 is the cause alone, and the metric that used to carry that name did
  not say so.** `golden-master/itbench-evaluator.json` pins arXiv 2502.05352v1 by digest
  (4,068,098 bytes, sha256 `da47aa02…`) and records six clauses; the rule is now two numbers
  — the published `passAt1` and this repository's own strict conjunction, reported as
  `itbench-diagnosis-strict`. Measured over nine cases: **three disagreed with the old
  pass@1, all in one direction** (right cause, missing chain, reported as a failure). The
  two NTAM metrics are declared unimplemented rather than transcribed, because their
  components "have corresponding hyper-parameters that can be tuned" and the weights are not
  published — replaying them would mean choosing them.
- **AIOps2025 is held to §4.4 the same way, and one of its clauses is a relaxation the
  rule had dropped.** `golden-master/aiops2025-evaluator.json` pins the same PDF (and the
  suite asserts the two corpora's digests are equal) plus the dataset README, which is
  where `source` and `destination` are described. "for network attacks, LA accepts a hit
  on either source or destination" — the reader discarded both fields, so an answer naming
  the far endpoint of an injected network fault scored zero where the protocol pays full
  credit. The relaxation is one field (`OfficialGroundTruth.alternatives`) and one
  disjunction, scoped by the key's own fields rather than by a fault-type list. The second
  step of TA — "embedding-similarity fallback for unhit cases" — is **not** implemented, and
  the boundary is now a measurement rather than an argument: five surface models
  (character 2–5-gram cosine and token Dice) were scored over ten paraphrases and the
  ninety distractors derived from them, and every one overlaps the two classes (gaps
  −0.359 to −0.127), so any threshold either refuses a true paraphrase or credits a
  description of a different fault. The probe that decided it is
  `scripts/probe-ta-fallback.mjs`, its numbers are `golden-master/ta-fallback.json`, and
  the bar a future candidate must beat — every paraphrase above every distractor, margin at
  least 0.05 — is published with them (finding 391).
- **RCA100 is held to the sentences of its protocol, quoted verbatim.**
  `golden-master/rca100-evaluator.json` pins `arXiv 2606.29193v1` by digest (2,958,887
  bytes, sha256 `b8b8de83…`) and records four clauses from §5.4 with the argument for
  each, and `packages/core/test/rca100-evaluator.test.ts` holds the rule to them. Three
  clauses had been dropped: the adjacent credit was **0.5** where the section says
  **0.40**; the checkpoint comparison kept the signal name and discarded the
  `⟨comparator, value, unit⟩` condition it is about; and the formula was implemented
  **twice**, so `accuracy` and `final` reported different numbers for one quantity. The
  dataset's own fault-type rubric (1.0 / 0.5 / 0.2 for an exact L3, a shared L2 and a
  shared L1) is recorded and **not** applied, with the reason: it is 25 KB of CC BY-NC
  data this project does not redistribute, so the gap is pinned rather than half-closed.
- **A hyphen is a word boundary in a fault description.** A slug-written key
  (`replica-apply-thread-saturation on the order service`) is one token under a pattern that
  keeps `-` inside words, so a reason that spelled the compound out in prose scored **0**
  Type Accuracy while `the order service is slow` scored **1**. Both spellings now score 1, a
  single part of the compound scores 1, and a reason naming a different fault still scores 0
  (finding 390).
- **A refusal is enumerated once.** Three throw rows were published as `exempt` because "the
  same check above them fires first" — a description of duplicated guards rather than of an
  unreachable line. The two unknown-run copies became `runBody(run)` and the three
  corpus-without-`samples` copies became `readSamplesCorpus(path)`, both in the `data` module
  `scripts/type-miss-readings.mjs`, which a test may import where a probe may not. The
  inventory went from 41 throw statements to 38, and no row now rests on a sentence
  (finding 392).
- **The case directory name preserves the hyphen.** Upstream publishes
  `dataset/ts-order-service-cpu_1/`; a component slugified to `tsorderservice` names a
  directory that does not exist. One case per system pins the exact name, and a
  further case pins that a genuinely illegal character is still removed — so the fix
  cannot be satisfied by deleting the check.
- **The registry decides how an asset is unpacked.** An entry with `extractsTo: null`
  is a file and is not passed to `unzip`; an entry with a value is an archive. A case
  drives both shapes against a real local server, and a registry-wide case asserts the
  rule holds for every entry. `sha256: null` means *not yet computed* and is never
  treated as "verified"; a recorded digest that does not match fails the fetch.
- **A check with nothing to check does not report success.** An empty corpus is an
  error naming the path, and the generator's per-case warnings are printed before the
  empty-result decision, so a corpus in which every case was skipped cannot produce a
  silent zero exit. Both are asserted, and both were audit finding 31.
- **The default verdict contract is unchanged.** Adding `--official-dir` does not
  alter the nine verdict lines `check-official` prints without it. A test compares the
  two runs line for line, so the new mode cannot be shipped by loosening the old one.
- **What a green `anchor-roundtrip.yml` proves, and what it does not.** It runs on
  every push against a synthetic corpus in the official layout — enough to prove the
  wiring works, that the label never enters the computation, and that the score is
  1.00 when it should be. It does **not** prove agreement with upstream on real
  telemetry; that requires `official-data.yml`, which downloads the corpora on a
  runner. The two claims are kept apart in [`progress.md`](./progress.md) and this
  anchor is recorded as *executable, not reproduced* until the second has run.
- **A real corpus can also be read directly, and the result is a different claim
  again.** Audit finding 121 fetched five members of `RE1-TT.zip` — one per faulted
  component — read each one's local header before its payload and verified the
  decompressed member's crc32, and round-tripped all five at `oracle=1.00`. That is
  stronger than the synthetic corpus and weaker than the anchor: it shows the path
  handles real upstream telemetry, and it says nothing about whether our score agrees
  with upstream's. Three distinct claims live here and none substitutes for another —
  *the wiring runs*, *the path consumes real telemetry*, and *the number matches
  upstream* — and only the last is the anchor's.
- **A fix is credited to the layer that carries it, and that is measured.** The
  adapter's skip of a declared absence and the reader's three-state outcome are two
  changes on two paths. Removing the reader's branch leaves the five real cases
  passing, because the adapter strips the token before the reader sees the row;
  removing the adapter's skip refuses all five. A battery that ran only the corpus
  would call the reader's change unnecessary, and one that ran only the unit tests
  would credit it for the round trip, so the battery runs both and names each layer's
  caller (audit finding 121).

## L5 — End-to-end scenarios and HITL budget

Ten scenarios E1–E10 exercise the full pipeline (T1–T6 ingest, each target format,
degradation, quarantine, evolution). HITL is budgeted at **12–22.5 person-days per
1,000 cases** (vs 55–110 manual) — roughly a 78% reduction.

## The publishing channel

The channel that carries every revision to the remote is a decision, an execution and an entry
point, and the boundary between the first two is the whole of what makes the third checkable.

- **A plan is data, and it is written before any object exists.** It names every commit to publish,
  the entries of each tree, and where each one hangs; the two names it cannot know -- the commit
  SHAs the API will assign -- are symbols, `remote` or the local commit whose rebuilt form precedes
  this one, and the executor resolves each exactly once and refuses a symbol it cannot resolve. A
  plan that carried `parent: null` for the executor to fill in would have a hole in the one field
  that decides the history.
- **A remote that holds neither the revision nor any tree of its ancestry is refused.** Publishing
  the tip alone is how finding 404 lost two of three commits: the tree arrives, the sentences do
  not, and every check about content is satisfied. A branch that does not exist is a different
  state -- there is nothing to locate, so the whole ancestry is the window -- and it is published.
- **A `404` on the branch read is two states, and the channel asks which** (v3.58). The same status
  answers for a branch that has never been created and for one whose name is wrong, and the plan
  is identical for both. So the read is followed by one question -- what does the repository hold
  -- and the answer decides the meaning: nothing listed means the branch is unborn; anything
  listed means the name is wrong, and the push is refused unless the caller says `--new-branch`,
  naming what it found. A `409` **on the first page** is read as the empty list rather than
  forwarded, because there the status carries the fact the decision turns on; on any later page it
  is forwarded (v3.61), since the first page of an empty repository is `[]` and a second page
  exists only because the first one was full. A `403`, or a body that is not a list, is
  forwarded: a listing this channel was not allowed to read is not a repository with no refs, and
  the difference is a push onto a branch that may already exist. The listing is asked for **only**
  on that path, and the case asserts it by the shape of an ordinary push's requests rather than by
  the count.
- **A branch is created, not moved into existence** (v3.58). The ref update is a `PATCH` on a
  reference that has to exist, so an absent branch is created with `POST /git/refs`; before this,
  every real push onto an unborn branch ended in a `422` described as *"the branch moved ... it
  was null and is undefined"*. A name taken while the commits were being made is the creation's
  own refusal, and it is built **without** re-reading the branch, unlike the moved-ref one: a SHA
  can be compared and both halves printed, an absence cannot, and a second read would be a second
  branch read inside one push -- which the readings gate refuses without an exemption it would
  then have to grow. The refusal names **both** states its `422` can carry (v3.60): the name was
  taken while this push was being made, **or** the commit the ref was to name is not there after
  all -- the pointer path makes the second reachable, and neither can be told from the other
  without the second read the channel refuses to make.
- **`--new-branch` is a claim about the remote, and a false claim is refused** (v3.60). The flag
  exempts a `404` from the name-is-wrong refusal, and the same word also asserts *this branch does
  not exist*. A push that passes it onto a branch that **is** there would otherwise publish onto it
  and move a branch its author believes they are creating, so the existing branch is refused, with
  the commit it was found at. The recovery is named in the sentence: drop the flag, or name the
  branch that is meant to be new.
- **A creation path asks whether the remote already holds the commit** (v3.60). A branch that does
  not exist has nothing to locate a base against, so the window used to be the whole ancestry --
  every commit rebuilt and every blob uploaded -- even when the remote held all of it. One question
  settles it: a commit is closed, so `200` on `GET /git/commits/<tip>` means the history is there
  and the push is one `POST /git/refs`. `holds(sha)` is that question on both transports, and on
  the local one it asks for `^{commit}`, so a blob the remote holds is not an answer. It is asked
  **only** where the branch read answered `404`, so the ordinary push pays nothing, and only after
  the name-is-wrong refusal, so a typo is still refused first.
- **A push that builds nothing says so, in three places** (v3.60). The plan is empty -- an empty
  plan is a complete instruction when the ref does not exist yet, which is why `planPublish`'s
  refusal of an empty window does not apply -- and the result carries `identity: { state: 'held',
  commits: 0 }` with no base, because there was no window to locate. The command line prints
  *"the remote already holds <sha>: naming it is the whole push, and no commit is created"*, and a
  dry run prints *"nothing would be built; one request would create the branch"* rather than
  *"0 commit(s) would be published"*, which is true of the plan and says the opposite of what would
  happen. `--no-gate` announces itself, because a guard that is bypassed is a fact the transcript
  owes the reader.
- **A ref listing is pages, and the count in a refusal is a count** (v3.61). `/git/refs` answers a
  hundred refs at a time; one page was read as *every ref in the repository*, so a repository with a
  hundred and forty branches was refused with *"100 branch(es)"* -- a number the reader is entitled
  to act on. The channel walks pages until one comes back short, and it asks **once more than the
  obvious implementation**: a full page is not the last page, because a hundred is both the page
  size and the size of a repository that has a hundred refs. The walk is bounded at ten pages
  because it runs inside a refusal, and when the bound is reached the sentence says **"at least"**:
  a count of the pages read, printed as the count of refs that exist, is the defect the walk fixes.
  `refs()` answers `{ names, complete }` so the sentence can tell a finished count from a stopped
  one; the local transport answers `complete: true` unconditionally, which is the honest form of the
  same interface. Cost: a repository whose first page is short -- every repository this channel
  pushes to -- is one request, asserted by the exact request list rather than by a count.
- **An empty listing answers the tip question as well** (v3.61). The creation path asks whether the
  remote holds the tip before deciding to replay; when the listing has just said the repository has
  no refs, that question has a known answer and asking it spent a request on every first push. It
  is not asked then, and the channel says which answer it is acting on rather than printing the
  sentence reserved for a push that looked:
  *"the remote holds no refs, so there is no name a shortcut could carry: this push replays the
  history and the question about the tip is not asked"*. The replay is correct whatever the object
  store holds, which is why this is the conservative direction: the shortcut would have named a
  commit the listing never mentioned, in a repository whose objects are unreachable.
- **A created branch hangs on a tip the remote has, not on the whole history** (v3.61). A branch
  that does not exist has no tip to locate against, and the window used to be the whole ancestry --
  which on this repository made the branch **impossible** to create, because the history contains a
  merge and a replayed merge is refused. The base is chosen from the refs the repository *does*
  have: a tip whose SHA the ancestry already carries costs **no request** (and its tree is the local
  commit's tree), a renamed tip costs one commit read and matches by tree, and the **nearest**
  match wins because the window is everything above it. Only an empty listing still means the whole
  ancestry, which is what a first push is. The branch is still created rather than moved, and the
  choice is a bound rather than a rule: a base further back replays more and produces the same tip
  tree, which the executor asserts.
- **A branch is created at a twin, because a branch that does not exist has no first commit**
  (v3.61). Every push leaves the remote's tip carrying the tree of the local tip without being that
  commit, and the channel refuses to replay in that state -- correctly, for a branch that exists,
  since it would put a second commit with the same message on top of a tree that is already there.
  A branch being created is the other case: there is no second commit because there is no first one
  under that name. The condition names the ref as well as the index, and the window is the tip
  itself -- one commit, its parent the remote's name for the twin, no blob at all.
- **The receipt rule runs before the first request, on the pointer path too** (v3.61). v3.60
  described `--no-gate` on its real creation push as honest for *"a state in which the receipt rule
  has nothing to say"*. The rule had something to say and had already said it: `requireReceipt` runs
  on the tip's tree **before** the remote is read, so a push that publishes no content is still
  gated, because what the reference makes reachable is a tree. The bypass was real and remains in
  the record; the explanation was wrong. The case asserts the refusal, that the branch was not
  created, and that the executor made **zero** transport calls -- the ordering is the claim.
- **A tree listing that reports itself truncated cannot decide what is deleted.** A path missing
  from a partial listing and a path that was never there are the same absence; the refusal arrives
  before the first upload rather than after it.
- **A replayed commit has exactly one parent.** A merge's second parent is a history the remote
  would not receive, so the SHA it receives would not be the SHA that was written -- refused at the
  plan, not discovered at the log. The root of a plan onto an unborn branch has none, and that
  exception is stated in the same condition rather than assumed by a caller.
- **The remote log equals the local log after a replay, compared line for line, and the remote's
  tip SHA equals the local one.** Trees were equal on the day finding 404 happened; comparing
  commits compares the thing the round wrote. This is proved against a bare repository and against
  a server that speaks the API's shapes over a socket and writes real git objects, with no token
  and no network.
- **A rebuild is measured against the bytes that were sent** (v3.59). `predictRebuild` takes the
  local commit's own bytes, replaces the `parent` lines with the names the remote will use, and
  hashes the result. A rebuilt commit then has exactly three possible relations to its original:
  the same commit, the same commit with its parents renamed, or neither -- and only the third is
  refused, before the ref moves. The prediction is its own proof (given a commit's own parents it
  returns that commit's name, over a history that includes the one shape with two parent lines),
  and it is held against `git commit-tree`, an oracle it shares no line with.
- **A push that will rename its commits says so before it asks anything** (v3.59). `locateBase`
  falls back from a commit match to a tree match, which is the only comparison a rebuilt commit
  allows, and the fallback means the base is a **twin**: a commit carrying the tree of a local
  ancestor and not that commit. Every commit above it is then renamed by construction, because a
  name is a hash over bytes that include the parent's name. The plan says so before the first
  write, in a dry run as well, and the result says so as `identity: { state: 'parents' }` rather
  than as a lost history.
- **The verdict is one fact with one source** (v3.59). `identical`, the identity state and the
  sentence the command line prints are all read from the tip's own verdict. There is no count of
  exact against renamed: a push above a twin renames all of its commits and a push onto the same
  commit renames none, so such a pair could only ever be `(n, 0)` or `(0, n)`, and a column that
  cannot hold a third value restates the state beside it. `identity.commits` is the number.
- **The refusal of a lost byte is reachable** (v3.59). The `differs` verdict cannot be produced by
  an API that keeps what it is sent, so the suite's server is made *less* kind than the API for one
  case -- it drops the message's final newline -- and the channel must refuse rather than describe.
  The counterfactual is labelled: the API was measured, four message shapes, and it stored the
  bytes it was given in every one.
- **The receipt is checked where the push can see it.** A repository with a `verify:local` is asked
  for a receipt keyed on the tip's tree and the push refuses without one; a repository without a
  gate is not asked, because a rule that refused every push there would be turned off rather than
  satisfied.
- **The receipt is taken on the committed tree, because two of its checks read the index** (v3.115).
  `## Repository`'s `Tracked files` row is `git ls-files` and its `Commits` row names a revision;
  both describe the commit rather than the working tree, so a round that adds a file has one tree
  that passes and one that fails on byte-identical content. Measured: v3.115 ran the gate over its
  working tree (35 commands, `OK`), committed, and the same content then failed at 8 of 35 -- the
  tracked count one short of the commit that held it, and a budget threshold nothing had moved
  under. The second failure was the run that told the truth: a green gate is a reading of the box
  as well as of the tree, so the tree a receipt is filed for has to be the tree that gets published.
- **What is not claimed.** In v3.53's close-out the channel was pointed at the real
  `api.github.com`: the read path answered 640 entries for this repository (598 files after 42
  tree entries are skipped, `truncated: false`), and the write path published two commits to the
  docs repository and four to this one, every tree equal and every commit present in order. A
  third push met `UND_ERR_SOCKET (other side closed)` on `POST /git/blobs` -- no answer at all,
  which no in-process server had produced -- and the retry now covers a broken connection as well
  as a 5xx, with a test that destroys a socket to prove it. What remains unmodelled is any **other**
  error shape the live API may return, and the retry budget: a connection that never answers is
  refused after three attempts with the ref unmoved. Also not claimed, and measured in v3.59: a
  real push's commit SHAs equal the local ones. Re-measured in v3.60 by asking the API about each
  commit -- a subject is a string two commits can share, so the pairing counted sentences -- the
  remote holds **237 of 509** local commits by name and not the other **272**; the newest shared
  commit is `041ca04d1`, **272 commits back**, and the shared set is exactly the oldest 237: a
  suffix, so the rename above the boundary is total and every commit below it arrived byte for
  byte. `identical` has been false across that whole span and the CLI has said so every time. The
  cause this paragraph used to name (UTC author dates written by the old channel) was tested and is
  wrong: the API stores the `+0800` offset these commits carry and it stores a message's trailing
  newline, both confirmed by hashing the candidate byte strings locally and comparing them with the
  SHA the API returned. What differs is the parent line, and it differs because a plan grounded on
  a twin must rename. The line-for-line log equality is a claim about the test, where both sides
  are local git objects; the real push claims that every commit arrived, that its tree, message
  and both identities are the local ones, and that the parent *lines* are the only difference.
  The **creation** path met its first real push in v3.60 -- attempt 12, three requests, no object
  created -- and what it therefore does not claim is a creation that had to upload anything: the
  branch it made names a commit the remote already held, which on this repository is any commit
  older than the boundary. A creation of a branch at the *current* tip would replay the window
  above the twin, because the remote's name for the tip is not the local one; that path is proved
  by the stand-ins and has not been paid for on the real channel.
- **A failed-publish test must make the failure, not borrow it from a network it does not own.**
  `publish-battery-report.test.ts::a publish that was attempted and failed exits non-zero` aimed a fake token at
  the live `api.github.com`, asserting a fast 403. On CI it got one; here the endpoint is intercepted and answers
  **502 after 30 s**, which is retryable, so the script spent all four attempts past its 60 s budget and the test
  died as a stall (`expected null to be 1`) twice -- a verdict about the environment, not the script. It now drives
  the shipped script through the file's loopback stand-in answering a real 403 over the real HTTP stack, with a
  fourth check that a 4xx means exactly one `/git/blobs` write; the file passes **13/13 in 1.2 s**. The script's
  retry is untouched -- a 502 is a genuine retryable answer. (v3.169, finding 689)

- **A status line owns its whole text; a prefix of it is not a pin.** The aim-reconciliation line in
  `gate-tests-battery.py` had already closed its count's parenthesis and then appended another `)`, printing
  `aim OK (65 injection(s) aimed at a recorded test))`. Two rounds recorded the stray character and left it,
  because the test asserted it with `toContain('...recorded test)')` -- and a prefix is satisfied by a string
  with one extra character after it. The assertion was sharpened to whole-line equality (red on the shipped
  script), the non-writing branch changed from `")"` to `""`, and the raw line read back from `test)))$` to
  `test)$`. The writing-mode tail is deliberately untouched: no test pins it. (v3.170, finding 690)

## Definition of Done (per change and per release)

- [ ] All layers L0–L3 green locally and in CI.
- [ ] Golden Master verification and the official-metric regression pass, and the
      round trip passes on the synthetic corpus (L4). A real-corpus pass requires a
      run of `official-data.yml`, and its result is recorded rather than assumed.
- [ ] No `continue-on-error`, no `|| true`, no skipped/`.only` tests, no mocks.
- [ ] Coverage ≥ 95% per dimension, 100% functions.
- [ ] Every LLM-produced field carries `FieldProvenance`.
- [ ] No upstream corpus data in the tracked tree (`pnpm lint`).
- [ ] Every published table names its derivation and is checked by one
      (`pnpm docs:check`; `check-repository-table.mjs` for `## Repository`).

## Honesty boundary

The factory **does not** claim a dataset is compliant if it fabricated a missing
modality. A target that requires an absent modality is reported as infeasible (or
exported as its largest valid subset with an explicit gap) — never silently "filled".

## The job declaration and the split

A round that adds a job has to publish a tree in which the recording does not yet mention it,
and the gate has to be green on that tree before CI can run it. `R9` is the contract for that
one round.

- **A promise names only what its writer can know.** A `jobs` entry in
  `golden-master/ci-declarations.json` carries four keys and no others: the job id, the ceiling
  `ci.yml` declares, the bound on every step of that job in order, and an argument of at least
  forty characters. `seconds`, `run`, `commit`, `measured`, `ratio` and `derived` are refused by
  name at both the job and the step level. `budgetErrors` checks the ceiling, the complete ordered
  step relation, a bound of each step's own and the floor; `R2`'s gap is excused for this job
  only; and the promise is refused the moment the recording holds the job, because its first run
  is what it was waiting for.
- **No deadline is claimed.** `R5` argues one from the seconds measured in front of a bound, and
  a job that has never run has none. `R9` computes no deadline, says so, and leaves the numbers
  to the first green run, where `R4`/`R5` settle them in the commit that deletes the promise.
  A rule that printed an arithmetic expression over bounds would be claiming knowledge of a
  runner it has never watched.
- **A borrow is not a run.** `measure-ci-baseline.mjs` skips a declared job that a run does not
  report and keeps the gap in the recording; it refuses `--borrow` for a declared job; and the
  first run that reports it records it normally and says the promise can be deleted without
  erasing the sentence itself.
- **A split proves its union, and is divided by what each claimant cost.** Two shards of the
  sites battery run in two different jobs. `checkShardPlan` reads the real workflow, the real
  inventory and the cost table, and refuses a missing shard, a duplicated one, two shards in one
  job, disagreeing counts, an empty shard, and any claim measured zero or two times. The shipped
  script refuses an empty shard before spawning a child, and a shard's `--list` is byte-for-byte
  its part of the unsharded list. In v3.54 the two shards measured **87 and 96 claims across 28
  files each**. (v3.157) The division is by `golden-master/sensitivity-costs.json` -- one row per
  claimant, a baseline plus one run per claim, written by the gate itself with `--costs` and
  refused by `checkShardCosts` when it stops describing the tree (a claimant with no row, a row
  with no claimant, a claim count that disagrees, a row that is not a positive integer, a missing
  day, machine or command). `shardClaims` requires the table: a shard without one stops with the
  command that regenerates it rather than falling back to position, because a fallback is a second
  partition under one name. The placement is longest-processing-time first, so the halves are a
  pure function of the table and the inventory. The table is best taken where it is enforced: the
  per-file line prints the baseline as well as the mutants, so a round can rebuild it from a run's
  own log, and `source` names either the command that wrote it or the run it was read from. Readings
  53 and 54 are the case for that and for the limit of it: a table taken on a 32-core box divided the
  claimants 0.2% apart and the runner read 15.5%; rebuilt from that run's rows it divided 0.1% apart
  and 13 files changed sides, and the next run of the same tree read **30%** by its own rows, with
  per-file costs moving by up to 2.42x between two runs. A static table balances the seconds it was
  given, and on this inventory those seconds are not stable -- so what is claimed is the rule, not a
  balanced pair, and the next cut is the price of the dearest claimants rather than another split.
- **The promise's lifetime, measured.** The tree was published with the promise in it and
  `check-ci-budget` green, run `42160224254` measured `sensitivity-shard` at **387 s**, the
  recorder said the declaration could be deleted, and the deletion is in the round's last
  commit. The recording now reads **8 jobs / 82 steps / 54 bounded**, and `R4` accepted 25
  minutes at **3.9x** -- a number only that run could supply.
- **What is not claimed.** The promise did **not** establish that its budget was enough: it
  named no seconds, and the bound was settled by the run rather than by the file. The 25-minute
  bound was deliberately not tightened in the round that split the command, because `R4` has to
  size a bound from a run of the command it will enforce: at 3.9x it was the loosest bound in the
  workflow, and tightening it is a change that needs its own run.
- **The split did not balance wall-clock time for three rounds, and the number is on record.**
  Position-based sharding measured **1.6 and 3.4** minutes locally, **248 and 387** seconds on the
  runner, and **247 s** and **438 s** in reading 52 -- 44% apart, with the slower shard bounding the
  workflow. The paragraph above said *"if that shard approaches twice its own bound the shards
  should be re-partitioned from a measurement rather than by position"*; v3.157 is that sentence,
  and it pays for the round that wrote it rather than for the one that needed it. What is still not
  claimed: that two shards are the right number. A third job would buy the tail of the slower half
  for another 27 s prefix, and the table prices claimants rather than jobs -- the 22 s
  `verify-claims-are-sensitive` step shares shard 1's job and is charged to that job's reading.
  (v3.158) Reading 55 (`45828223563`, **9 of 9**) is the first reading in which a claim was priced
  by its own witness: the two shard steps read **131 s** and **113 s** where reading 54 read
  **427 s** and **303 s**, so the pair fell **730 s -> 244 s** and the gap **30% -> 13.7%** by the
  same arithmetic, and the run's wall clock still rose **483 s -> 512 s** because the longest job
  is now `gates-audit` at **502 s**. The budget is asserted on one box's prices and spent on
  another's: the table divides **0.0%**, the runner's two work steps read **152 s / 113 s**
  (**25.7%**, the heavier carrying the 21 s exemption battery) and its two *jobs* read
  **179 s / 154 s** -- **14.0%**, inside the 15%, on an install step that took 24 s against 16 s.
  What is claimed is therefore the rule and the budget on the quantity the workflow spends, not a
  division that stays balanced on a machine it was not measured on.
- **A price has to be readable before it can be a reading, and the second half of one was not.**
  (finding 669) The gate-test battery prints its own cost as the child time it measures and the
  suites' own time it reads out of the child's transcript, and the second half decides whether the
  next cut is fewer process starts or fewer tests. On a runner it printed **0.0 s of 97.2**
  (`0 of 35`) and **0.0 s of 232.1** (`0 of 34`) in two readings, while the same two shards read
  **87.2 s of 107.6** (`35 of 35`) and **165.3 s of 185.0** (`34 of 34`) on this box. The cause is
  one escape: a runner's vitest colourises, and `\x1b[2m   Duration \x1b[22m 1.02s` puts the
  escape between `Duration\s+` and the digits. The reader is now `suiteOwnMs`, in `scripts/gate-proofs.mjs`, strips for itself so no caller can
  forget it, and the gate's own copy is deleted so two readers of one transcript cannot disagree.
  The claim is that a summary which cannot read its own line says `null` rather than `0`, and that
  the runner's spelling and this machine's produce the same number -- four cases, two of them the
  runner's shapes, falsified by restoring the raw read.
- **The price that moved was a claim's, so the price of a claim is now the test that can see it**
  (v3.158). A mutant run's verdict is an exit code, so it was a run of the claimant: a file with
  thirty claims cost thirty runs of itself, and the table's rows were therefore the product of a
  file's runtime and its claim count. That is what two claimants of 68 being **45%** of a
  **2 632 s** battery means, and it is why the pair moved by 30% between two runs of one tree --
  no partition can make 45% smaller. The report every mutant run writes names the assertion that
  failed, so the table now carries `witnesses` -- the **title** of the test that noticed, per
  claim -- and the next run of that claim is aimed at it with `--testNamePattern`, escaped because
  the flag is a regular expression. An aimed run is credited only when it exits non-zero, records
  the mutant, **and the report names the aimed test as failed**: a green aimed run and a red one
  on another test are both re-measured against the whole file, so a stale table costs a whole-file
  run and never a wrong verdict, and the summary prints how many aims missed. Measured on one
  tree with only the table changed: **3 061.7 s -> 924.2 s** of child time and **7.8 -> 3.3 min** of
  wall clock for 256 claims, **256 of 256** aims held; the shipped table was then written by a
  run taken alone at the default pool of four -- **420.6 s** of mutant time inside **3.1 min**,
  **724.7 s** with its 68 baselines -- and divides **362.3 s / 362.4 s** with the dearest claimant at
  **15.8%** of the mutant time where v3.157's table had it at 23.6%. The seconds are a session's and
  the ordering is the tree's: four tables of one tree total **2,632.1**, **1,550.4**, **715.8** and
  **724.7 s**, a **2.2x** spread, while `ci-budget.test.ts` is the dearest claimant in all four.
  The principle is finding 658's, measured there on 83 rows that already carried their test's
  name; what is added is where the name comes from, since a site carries none.
- **What that does not claim.** That a witness is stable: it is a title, and a renamed test makes
  the aim miss rather than the claim wrong, which is measured by the count in the summary and by
  the case that drives a stale table end to end. Nor that the aim is worth its two arguments at a
  claimant with one claim and two seconds of runtime -- it costs nothing when it misses, and a
  threshold would be a number nothing measures.

## A budget is read where the test is written

`check-test-budgets` compares a file's slowest test with the budget that decides its verdict, and until v3.159 the
second number of that pair was read by a function documented as *"the budget a `describe` states, which is the one
the test runs under"* and implemented as the **first** `describe` in the file. The claim this section makes is
narrower than "the numbers were right": they were right for every file whose first suite is the one that matters,
which is all but two in this tree.

- **The number published is the one in force where the test is written.** The test's own timeout, then the
  **innermost** enclosing `describe` that states one -- a nested suite that states none is not a boundary, because
  vitest's inheritance is not a boundary either -- then the file's own default from `vi.setConfig({ testTimeout })`,
  then nothing. (v3.159)
- **Two files read a number their test never ran under.** `gate-steps.test.ts` has 21 top-level suites, one of which
  states 4 000 ms; its slowest test (212 ms) is in another and was reported as `4 000 ms, the one its suite states`.
  `probe-built-module-guards.test.ts` states 30 000 ms on two tests positionally and on no suite; its slowest test
  (317 ms) was reported as `30 000 ms, the largest number the file states`. Neither verdict was wrong -- both are far
  under the 1 000 ms floor -- and the shape that hides is the one the gate exists for: a first suite stating 120 000
  with a 1 026 ms test in a second suite that states nothing, which is `ci-budget.test.ts` on run `45841748590`.
- **The repair changes 2 of 262 readings and no verdict.** Both files now answer `none`, which is the arm that asks
  for a declaration the next time one of their tests reaches the floor.
- **A title is not an address, so a candidate is confirmed by its chain.** A file that writes `it('a test')` twice
  has two positions one title cannot tell apart; a position is taken only when the `describe` titles a report prints
  in front of the test spell the same prefix. A chain that cannot be spelled -- a suite titled with a template
  literal, the shape `reader-against-backend.test.ts` uses -- confirms nothing, and there the candidate is taken only
  when it is the single one that matches, which is the limit of what a reader with no parser can know.
- **Two sentences had to move with the number.** The last arm printed `the file states no budget`, which is false
  about a file that states one on a sibling suite; it now prints `neither the test nor the suite it is written in
  states a budget`, true in both shapes. And the summary's `N state a budget` counted readings rather than files, so
  a file stating four numbers could be counted as zero; it counts the source now -- **44** files, **20** of them with
  a test at or above 1 000 ms.
- **The fifth spelling.** `vi.setConfig({ testTimeout: 15_000 })` is a clock no suite and no test states.
  `site-proofs.mjs::testBudgetDeclarations` has read it since v3.155 because the gate-test battery has to price a
  claimant's budget; `budget-readings.mjs` did not, so a file whose only declaration was that one priced at 15 000 ms
  to the battery and as *states no budget* to this gate -- the loud direction, where the floor rule demands the
  budget the file already stated. It is now an arm of its own, `file`, with its own sentence in `STATED_BY`, because
  the number is neither a test's nor a suite's. No file in this tree uses the spelling today: the defect is latent
  and the case that pins it drives a one-line fixture. (v3.159, finding 671)
- **Falsified by** restoring `suiteBudget(source)` in `budgetInForce`, which turns three cases red: the sibling
  fixture (`{ ms: 120_000, statedBy: 'suite' }` where the test's suite states nothing), the nested one, and the
  end-to-end fixture in `check-test-budgets.test.ts` where a 1 026 ms test in an unbudgeted second suite is **green**
  under the old reader. Deleting the `setConfig` arm turns that case red (`expected { ms: 0, statedBy: 'none' } to
  deeply equal { ms: 15_000, statedBy: 'file' }`), and deleting its sentence from `STATED_BY` turns the arm-set case red
  (`expected [ 'largest', 'suite', 'test' ] to deeply equal [ 'file', 'largest', 'suite', 'test' ]`) -- the two
  assertions that keep an arm and the sentence it prints together.
- **A guard's key is a file *and* a line.** `check-open-list` found the newest round's record with
  `records.filter((one) => one.owner.line === newestRound.line)`, and the corpus is one document read across 261 files --
  so `v3.159`'s heading at line 1,461 of `volume-22.md` matched `v2.50`'s at 1,461 of `volume-05.md`, and the guard judged
  two of `v2.50`'s residuals as this round's while never judging this round's own record. It is the same defect as
  finding 670's, one kind over: a position without its document is not a position. The key now carries the file, and the
  falsification is the shipped corpus -- restoring the line-only filter reproduces both messages. (v3.159, finding 672)
- **What this does not claim.** That a file was mis-verdicted: no test in the guilty shape sits near the floor, so
  this is a hole found by reading a function against its own comment rather than by a red run. Resolution by title is
  complete as of v3.167: a formatted title (`it.each`) is located by the call that wrote its template (finding 687),
  and only a title no call matches at all lands on a fallback, named as one in the sentence the gate prints.
- **A formatted title is the call that wrote it.** `it.each([...])('rejects %s', ...)` prints `rejects 1`, a title the
  source never spells. Every case an `each` expands is written at the one call holding the template, so a printed
  instance is matched back to that call by its literal words and confirmed ancestor chain -- not by pairing the nth
  call with the nth printed name (a filtered table breaks that) and not by demanding a suite declaration (a test
  stating its own timeout makes that needless). `formattedTitlePattern` matches `%s/%d/%i/%f/%j/%o/%O/%#` and
  `$property`, keeps `%%` and a stray `%` literal, and requires the literal parts to agree byte for byte. On a file
  whose first suite states 40 000 and whose formatted test lives in a second suite stating 10 000, the reader reports
  **10 000, not 40 000** -- the clock that decides the verdict, in the strict direction. (v3.167, finding 687)
- **The clock is read by the located call, not by a title lookup.** `budgetInForce` reads the own timeout, the innermost
  suite and the file default from the call `locateTest` located (`testBudgetAt(open, ...)`), so a formatted test stating
  120 000 on itself keeps it over its suite's 10 000. `locateTest` carries the matched span, and the ancestor chain is
  cut by that span rather than the template's length, which is why an instance with spaces (`rejects one`) resolves;
  a spelled chain that disagrees vetoes the unique-candidate fallback instead of borrowing a wrong suite's clock.
  (v3.167, finding 687)
- **The fallback is narrowed, not deleted.** The largest-number arm stays for a title no call matches at all, re-pinned
  on such a title. An instance whose template's literal words disagree, or whose spelled chain names another suite,
  stays unplaced and the gate still prints its fallback as a guess. No test in this tree states a timeout on a
  formatted `it.each` call, so the own-timeout-by-position arm is proved on a fixture, not reported as a corpus reading.
  (v3.167, finding 687)

## An injection is aimed at the test that noticed it

`scripts/injection/gate-tests-battery.py` proves each of its 66 injections by running the **whole test file** the gate
is tested by, so an injection is charged for its neighbours' runtime. This section states what replaced that, and the
two numbers it is judged by.

- **The price is the file, not the guard.** Measured at v3.159 on one machine, one process at a time: **260.0 s** of
  child time for 65 injections, of which `check-cli-reference.test.ts` (five injections, ten tests that each spawn the
  CLI) is **120.6 s = 46.4%**, `gen-examples.test.ts` 42.7 s and `check-official-roundtrip.test.ts` 33.7 s.
  `CLIREF 5` alone spends 24.4 s proving one guard. (v3.160, finding 673)
- **The witness is the test that failed, and the run is aimed at it.** `--witnesses` writes
  `golden-master/gate-witnesses.json`: one row per injection, holding the titles its whole-file run failed on and what
  that run cost. The next run appends `-t <pattern>` and the aimed run decides the row **only** when it goes red with
  the row's declared witnesses among the failures. A green aimed run and a red one on another test both send the row
  to its whole file, which decides it exactly as before. (v3.160)
- **The two numbers.** **260.5 s -> 77.4 s** on the same tree and machine, **65 of 65** aims held, **0** missed, one
  row without a witness (the injection declared to survive). The slowest injection falls **24.4 s -> 4.5 s**.
- **One failing title per declared witness is enough.** The first table held all 189 failing titles; `attribute` asks
  whether each declared witness is among the failures, so `witness_titles` keeps the first title containing each and
  the table holds **78** -- exactly the number of witnesses the rows declare. A witness no failing title contains
  makes the row record every title instead, because a title `-t` cannot match would make the row miss forever.
- **A test's printed name is not the name `-t` matches.** The reporter joins suites with ` > ` (`getTestName`) and the
  filter joins them with a space (`getTaskFullName`), so the table's first aims **all** missed: `0 held, 65 missed
  (no_red 65)`, every row paying for an aimed run that collected nothing and then for its whole file. Measured on
  `check-readme-sample.test.ts`: the printed form gives `1 skipped, 9 skipped`, the space-joined form gives
  `1 passed | 8 skipped`, and both exit 0. The table keeps the printed form -- it is what a reader greps the log for --
  and `aim_pattern` substitutes. (v3.160, finding 674)
- **The same form, one layer over, in the reconciliation.** `aim_problems` compared recorded titles against the test
  file's source; `… > refuses a stale archive` is not a string any file contains, and the first run reported **65 of
  65** rows as holding a title no test has. It compares the last segment now, and a stale *chain* is caught by the run
  rather than by the reader.
- **The table is reconciled three ways and cannot be written by an aimed run.** A key for no injection, an injection
  with no row, and a title that is not in its file are all failures; `--witnesses` turns the aim off, because a table
  built from aimed runs would record its own aim and could never repair a witness a rename took away.
- **Falsified by nine mutations, each caught by the test that names the behaviour:** `plans = [None]` (5 red),
  `if False:` for the aim rule (6), `escape_pattern` returning the name, no ` > ` -> space join, the whole title
  compared, `named_tests` at the write site, the writing run aiming too (2), the missing-row check removed, and
  `aimed_held += 1` removed. Source restored byte-identical after each (`md5sum -c`).
- **What this does not claim.** That the floor is now the tests: it is the **number of injections**, one process start
  each. The two shards of `verify-gates-are-testable` are no longer positional: finding 675 divides them by the
  per-gate cost table and they read **143.1 s / 144.4 s** against that plan (v3.158's **97 s against 232 s** was the
  positional reading that closed `O-145`).
- **A verdict is counted on its path, not read from a declaration.** `redundant` was printed as
  `len(EXPECTED_SURVIVORS)` beside six tallied verdicts. The two agree only while every declared survivor survives; a
  row in `EXPECTED_SURVIVORS` declares no witness, so `attribute` calls any red CAUGHT, and a survivor whose guard
  starts to hold was counted under both `caught` and `redundant` -- one more verdict than injections. It is now
  initialised with the other six and incremented only on the REDUNDANT path, so the verdicts partition the rows.
  Driven on a declared-survivor row that goes red (`gate-test-battery-redundant.test.ts`): caught 1, redundant 0,
  sum 1. (v3.168, finding 688)

## The two directions of a budget change

`R6` compares the ceiling a recording was taken under with the ceiling `ci.yml` declares,
and only one direction invalidates the reading.

- **A narrower budget is refused.** A step bound that fitted inside the wider ceiling may
  expire after the job has already died at the tighter one, which is the defect the bound
  exists to remove. The sentence says the bounds and the budget have to be re-measured
  together, and the repair is a run under the new ceiling.
- **A wider budget is accepted, and named.** No step bound moves and `R5`'s deadline only
  gains room, so a reading taken inside 20 minutes still describes every command that will
  run inside 34. The summary prints `budget(s) widened since the reading: backend 20 -> 34`
  so the exception is visible rather than mistaken for the recording's own number. A job with
  no ceiling is the widest state of all, so removing one is accepted and adding one is
  refused.
- **`backend` is bounded now, at 34 minutes.** It measured 296 s in run `42165763231` against
  37 s in the run before it, both spent mostly in `apt-get install prometheus`. Over the
  three-minute floor every step needs its own bound, and seven steps at three minutes are 21,
  one more than the 20-minute ceiling it had. The install's step is bounded at **16** -- 1.5x
  the 648 s a cold runner measured and 3.5x this run's 273 s.
- **What is not claimed.** The install bound has never met a slow day since it was written.
  It is sized from a range rather than from one reading, and if a run does install from a
  mirror slower than 648 s the bound will fire and be re-sized from that run -- which is the
  only honest way to size a step whose cost belongs to somebody else's server.

- **A bound is a floor plus a reading, not a reading doubled.** `R4` asks for at least twice the
  measurement, and a bound placed exactly there is refused by the next run that is 5% slower:
  `Lint` measured 347 s when its 12-minute bound was chosen and 361 s three runs later, where
  twice is 722 against 720. The bound is 14 minutes now. The claim this repository makes is
  therefore only that every bound is at least twice its reading -- never that it is *enough*
  for a slower day, which is a number no reading can supply.

## A bound is twice the slowest recorded day of its command

`R4` used to ask for twice **the** measurement, and "the" was the single run
`ci-baseline.json` happened to hold. That is a maximum taken over a sample of one, and the
round that noticed spent three runs proving it: a 13-minute plan refused by a 440-second
reading, `backend` unbounded because it had never been slow in front of the recorder, `Lint`
refused by 361 s against 720 after being sized from 347.

- **What is claimed.** Every step bound is at least twice the slowest reading of the command
  it bounds, across every run in `golden-master/ci-readings.json` and every job that ran it.
  The summary names the reading: `tightest sensitivity / Every proved exit can disappear
  without a word at 2.1x of the slowest reading of its command (633 s in ..., run
  42142175689)`. A bound whose ratio cannot be traced to a run is the defect, not the claim.
- **A bound is keyed by the command, not by the step's name.** Two jobs that run the same
  script share one series, and an action step is keyed by its name because an action has no
  `run:` of its own and the download is what costs. A renamed step keeps its entry, because
  each reading stores the command its seconds were spent on rather than resolving one through
  today's tree.
- **The history outlives the workflow.** `--seed` appends a past run and never touches the
  recording, and a job or step that did not exist then is named rather than refused. Adding a
  job would otherwise reset every bound's evidence to the sample of one the rule exists to
  remove; the round that added `sensitivity-shard` refused two earlier runs for exactly that
  reason before the flag existed.
- **A deadline counts the prefix at its slowest day.** `R5` compares `bound + the steps in
  front of it` with the job's ceiling, and the prefix is each step's slowest recorded day, not
  the recording's. Two ceilings moved because of it -- `verify` 15 to **18**, `batteries-heavy`
  25 to **27** -- and neither had been touched by the round that found them. A ceiling
  validated against a fast prefix is a ceiling a slow morning overruns, and the job then dies
  naming no step.
- **A bound can be too wide to fit inside its own ceiling, and narrowing beats raising.**
  `sensitivity`'s 25-minute bound plus a 180-second prefix is 1680 s against a 1560 s ceiling.
  The bound is **22** minutes (2.09x the slowest day) and the ceiling stayed at 26, because a
  ceiling is a tolerance for imprecision and a bound is a claim about a command.
- **What is not claimed.** The history holds only the days this repository recorded. A day
  slower than every entry is still refused for being slow rather than accepted, which is the
  correct verdict and also the boundary: the rule guarantees a margin over the worst day
  **already measured**, never over the worst day that exists. The spread that matters is
  runner variance, and the only way to learn it is to keep recording; six runs is six runs.
  Nor does the rule say anything about a bound's *absolute* size -- 2.1x of a 633-second
  command is 22 minutes, and a workflow whose commands grow will keep growing its bounds
  until somebody measures the commands rather than the bounds.

## A push leaves a reading of what the API answered

Every repair to the publishing channel before v3.56 was argued from one afternoon: a socket
that closed, a `500` with an empty body that cleared on retry, a base64 body refused with `400`
and accepted as `utf-8`. Each was true and none was a measurement, so the next round started
from an anecdote again.

- **What is claimed.** `golden-master/publish-readings.json` holds one entry per **push** --
  `{ rev, branch, rows }` -- and `rows` holds one entry per **attempt** made by the GitHub
  transport: `at`, `method`, `path`, `attempt`, `status`, `ms`, `sent`, `received`, `remaining`
  when the API reported a rate limit, and `error` when the connection broke. `--record FILE`
  appends this push, and the summary names the number of pushes, how many of them have a named
  tip, the request and retry counts, the unanswered attempts, the slowest request and the
  status histogram -- followed by one line per push, because a channel's variance is a
  question about pushes and an average over the file answers it with a number no single push
  produced.
- **The boundary between two pushes is structural, not a threshold.** `publish()` asks the
  remote for the branch before it decides anything, so every push begins with
  `GET /git/ref/heads/<branch>` and that row *is* where one push ends. A file is refused when
  a push begins with any other request, when its first row reads a different branch, when it
  begins with attempt 2 of that read (its first attempt would be in a push the file does not
  hold), and when a later row reads the branch again with no `PATCH` above it refused as
  `422` -- that last shape is two pushes stored as one.
- **The two reasons the channel reads a branch twice are exempt.** A `422` on
  `PATCH /git/refs/heads/<branch>` makes `updateRef` re-read the branch to say what the remote
  moved to, and a `500` on the read is retried. The exemption is safe because a retry is
  `attempt > 1` and a folded push always begins at attempt 1 -- which is not a hole in the
  rule but the reason the file can be split at all.
- **`rev` is the commit the push carried, or `null`.** The five pushes recorded before v3.57
  are `null`: their rows never named a tip, and a reader that filled one in would be inventing
  the fact it exists to report. The summary prints how many pushes have a named tip, so the
  gap stays a number rather than a footnote.
- **A retry is visible as two rows.** `publish-readings-cli.mjs` refuses a row that says
  `attempt: 3` without attempt 2 of the same request above it, because a missing row makes the
  retry count a number the file cannot defend. It also refuses a row with both a status and an
  error, one with neither, a timestamp that runs backwards, a push that starts before the push
  above it ended, a push with no rows, and a file that holds no pushes at all -- a reading of
  nothing is not a reading.
- **The error's code is the field the retry reads.** One function, `failureCode`, answers both
  `isNetworkFailure` and the recorder, so a row cannot name a code the retry did not consider.
- **The file is required rather than optional.** A gate that skipped the comparison when the
  history was absent would print `OK` about a question it had not asked.
- **A plan that is printed is flushed before the process ends.** `--list` writes its whole
  plan with one `writeFileSync(1, ...)`, because `process.stdout.write` on a pipe is
  asynchronous and `process.exit(0)` discards what is still buffered. Measured twice: 193 lines
  from the sharded calls against 183 from the unsharded one in CI, and a 2 000-claim plan that
  answered 171. A local run of the same case returned all 2 000, which is a statement about
  local timing rather than a refutation -- the machine that can produce the shape is the one
  the workflow runs on.
- **What is not claimed.** The rows are not verified: a row that says `201` on an attempt that
  got `500` passes every check, and only the process that made the request knows otherwise.
  The boundary rule says where a push begins, not that the rows inside one are the rows the
  transport made. The history's depth is whatever this repository has pushed since v3.56 --
  six attempts at v3.57, the last of them (`e23e9e352`) the first to name its tip -- and the
  file in the tree is always one attempt behind, because an attempt appends its rows after it
  has moved the ref. That is the same limit the CI readings have: a
  worst day is only as good as the worst day recorded.

### The open list (v3.62)

- **The live list states when it was read, in a number the guard recomputes.** Its first line is
  `Checked at <round>: **N** entries open`. `check-open-list.mjs` requires exactly one such line in
  the `## Open` section, requires its `N` to equal the entries below it, and requires its round to be
  the **newest round in the corpus** -- so a round that writes itself up without opening this file is
  red. A corpus with no round heading (every fixture) enforces none of that, and the guard prints
  which rule it did not enforce instead of passing quietly.
- **An entry is closed when its headline is struck, not when it quotes a struck sentence.** Two
  entries of the shipped list carry a sub-item's `~~[open: ...]~~ Closed by finding N` inside their
  bodies; both are open, and both were counted as history until the stamp's arithmetic disagreed with
  them by two (finding 458).
- **An open entry's reason is its last marker.** In a quoting entry the first marker belongs to the
  quote; the entry's own reason comes after it, because the quote is history and the reason is the
  claim.
- **What is not claimed.** The stamp proves a round stood in front of the entries and counted. It does
  not prove the entries were read, and it cannot: whether an entry is still true needs the measurement
  the entry is about. Every repair to this list before v3.62 was a sentence about reading it, and all
  three of the entries this round struck were closed by rounds that had written themselves up.

### The base of a created branch (v3.62)

- **A creation cannot replay fewer than one commit, and the search stops there.** Zero would be a
  pointer push, and `holds(tip)` has already answered `no` -- it is what puts a push on this path.
  Index 0 (the remote's twin of this tip) and index 1 (its parent) both replay exactly one commit, so
  a base found at either distance is final: no tip beyond it can improve on it and none is read.
- **What the search cost is printed, because it is the only number here that grows with the
  repository.** `the base is <sha>: k of the n remote tip(s) that are not local commits were read`,
  and when the search ended because it could not be improved on, the sentence says that; when no tip
  matched, `none of the n ... carries a tree in this ancestry, and all n were read: this push replays
  the whole history`. Three cases in `publish.test.ts` hold the three shapes: **zero** reads when a
  local tip already sits at the optimum, **one** when a twin supplies it, **all** when none can.
- **What is not claimed.** Requests are still linear in the number of twin tips in the worst case. The
  round removed the wasted reads and reported the rest; it did not remove the worst case, and a
  repository with a hundred renamed branches is still a hundred reads when none of them is the parent.

### The two sentences in one entry (v3.63)

- **A bullet's headline and its own reason have to agree about whether it is closed.** A closed
  entry may not carry an unstruck `[open: ...]` -- history in the headline, work in the body -- and an
  open entry's reason may not be struck through. Both directions are refused by `check-open-list.mjs`
  and driven by `check-open-list.test.ts`, and the two use **one** reading of the reason (the last
  marker), so they cannot drift apart on which sentence is the entry's own.
- **The shape is not new.** Round v2.44 writes it: a struck headline, a struck reason, the closure
  after them. The two entries this round found used half of it, and half is what a rule keyed on one
  sentence cannot read -- the guard counted them as work while the entry's own last sentence named the
  finding that closed it.
- **What is not claimed.** The count and the rule share a source: `N open` is computed from the
  verdicts the guard takes, so a guard that is wrong about an entry produces a count that is wrong
  about the same entry, and the two agree. v3.63 is the demonstration -- the stamp said 13, the guard
  said 13, the file said 11 -- and the only thing that could disagree with both was a reader.

### A record's spelling (v3.63, widened at v3.115 and v3.116)

- **Every record name the corpus uses is read, and a `priority` table under any other heading is
  refused.** `## Open` is the live list read as entries; `### Left open` is a record read as
  entries; `### Left open, <suffix>`, `### Leftovers, <suffix>` and `### What is left, <suffix>` are
  records read as **rows**. Anything else beginning `## Open` or `### Left open` is a red build,
  because a document that renames a list must not be able to move it out of its reader's reach in
  silence -- which is what happened at v3.45, when the record's heading gained a comma and nineteen
  records stopped being read (finding 463).
- **The prefix refusal caught only a prefix, and the corpus renamed the record twice without one.**
  `NEARLY = /^#{2,3} (?:Open|Left open|Closed)\b/` fires on a third spelling that shares a prefix
  with one of the two names, which is the shape its own test drives. The corpus's next two renames
  shared none: `### Leftovers, in the order that reaches the goal` (17 rounds) and `### What is left,
  in the order it has to happen` (5). Twenty-two records of 217 were read by nothing for between
  twelve and thirty-four rounds, and the summary said `25 record(s) in table form (188 row(s))` over
  a corpus that held 47 and 318 (finding 579). The refusal is keyed on the body now: a table whose
  first column is `priority` is a record whatever its heading says, and 47 of this corpus's 555
  tables begin with that column while no other table does.
- **The fourth column has two names.** Five of the 47 records name it `next` and 42 name it
  `next step`; a vocabulary with one word for it refused five frozen records for a rename no round
  may repair, so both are published (finding 580).
- **A table-form record is counted and declared unjudged.** Every summary line states how many such
  records were read and how many rows they hold, and says the rows were not judged. A table-form
  record that holds no table, or that carries an entry, is refused: zero rows would let an empty
  record pass as a record, and an entry under a heading the guard reads as rows would have no judge.
- **The fifth name is a list, and the body rule reads both halves.** The rule added in v3.115 asks
  whether a table's first column is `priority` and therefore only ever sees tables. `### Not fixed
  here` -- `v2.15`'s addendum, two entries with reasons -- is a record in **entries** form, and a
  section whose body is nothing but top-level bullets and their continuation lines, at least one of
  them an open entry with an unstruck headline, is a record whatever its heading says (finding 586).
  Measured over the progress corpus: 1,311 level-2 and level-3 sections are named none of the
  five, 202 of them hold an entry with a reason, and **one** holds no prose at column zero --
  which is the one. A heading that begins with a list name and is none of them
  (`### Open`) is still **refused rather than read**, because the rename exists so that a reader who
  greps for what is open finds one list, and a body rule that adopted the old name would leave that
  enforced by nothing.
- **What is not claimed.** The rows are not judged. Their `state` column is the round's own account,
  and there is no vocabulary it must come from; that is the entry v3.63 raised and did not close.

### The rows of a table-form record (v3.64)

- **A row is a row, not a pipe line.** A record's number of rows is what remains after the header --
  which names the columns -- and the rule under it. The nineteen shipped records hold **147** rows;
  v3.63 printed **185**, which is 147 plus two per record, and the sentence that printed it was the
  one claiming those rows were not judged (finding 464).
- **The refusal for an empty record is reachable.** `holds no table` was a `=== 0` against a count
  that could not be `1`: a header and a rule are two pipe lines, so a record that named its columns
  and stopped passed. It is now refused by name, and a record whose header draws no rule is refused
  too, because without the rule the first row is indistinguishable from a second header.
- **The shape is what the comment said it was.** Four arms: a rule under the header, the four column
  names `priority` / `item` / `state` / `next step`, one cell count per row, and a non-empty `state`
  cell. Nineteen headers and 147 rows violate none of them; the arms exist for the twentieth record.
- **The number is derived twice.** `147` is computed here from the content (a record's first cell is a
  bold priority) and the guard computes it from the structure, and the test holds the two together --
  which is the check that would have caught 185 on the day it was printed. That derivation is 130 rows
  short of the corpus as it stands: the 22 records v3.115 found name a **plain** priority, which is the
  convention v3.81's prose explains, so a census keyed on the bold cell agreed with a population that
  was 22 records short (finding 582). The derivation in the test is the structure now.
- **What is not claimed.** The `state` column is not judged: 78 distinct values over 147 rows, a median
  of 75 characters. That is a reading, not a state, and a vocabulary for it would mean rewriting
  nineteen frozen records. Capturing a column is not judging a value.

### A round is a number (v3.116)

- **One number names one round, and an addendum is a section of one.** A `## vX.Y, addendum` heading
  repeats its round's number by design -- the corpus has one, `v2.15`'s, written when the gate that
  round had just installed failed on it -- and it is not a round. A second `## vX.Y` heading is
  refused: two sections under one number make "which record did this round write" a question about
  position.
- **The numbers are dense, and that is a second derivation of the count.** Inside an era every
  increment is a round: 94 numbers in `v2` (`v2.06`..`v2.99`) and 116 in `v3` (`v3.00`..`v3.115`),
  which is 210 with none empty. A gap is refused, because in this log a number nothing uses is a round
  that was lost or renumbered. An era begins at `.00` and is the next one, so `v9.99 -> v10.00` is
  consecutive and `v9.99 -> v10.01` is not; the minors are not a two-digit field, because `v3.99` is
  followed by `v3.100`.
- **The population line counts rounds and says which units it counted.** It reads `220 record(s): 195
  under a round and 25 under none; 211 round(s) + 1 addendum(s), 17 of them wrote none`. The last
  number was `rounds.length - recordRounds.size` -- a count of headings minus a count of distinct
  names -- and the corpus's one repeated number was therefore published as a round that wrote nothing
  (finding 585). It is counted from the rounds now, and the addendum is printed beside them so a
  reader who was told "211 rounds" by every earlier round can see where that number came from.
- **What is not claimed.** That the seventeen rounds which wrote no record chose to. Eleven of them
  opened at least one entry by their own ledger, one says it closed a hole "rather than filed", and
  five say nothing (finding 587); the arm reads none of that, because it sees the list as it stands and
  not what a round did to it.

### The authority a closure names, and the line that publishes it (v3.117)

- **A closure names one of three authorities, and the summary counts which.** A closure may cite a
  **finding** (`Closed by finding 573`), a **round** (`Closed by v3.78`, `Closed by Pass 15`, because
  this log names rounds in two eras), or say it was **not a finding** (`Closed without a finding: …`,
  `Closed in this pass …`). The line publishes the three and their total: `56 closed (44 by a finding,
  9 by a round, 3 without one)`. It used to publish one number under one authority's name, and
  thirteen of the record's fifty-six closures do not name a finding -- three of them say so in their
  own words (finding 588).
- **A finding outranks a round, and a denial outranks a round.** `Closed at v3.97 by finding 540` is
  one closure with two names in it: the round is where the finding was filed and the finding is what a
  reader can check against a heading, so it counts as a finding. `Closed without a finding: …` is the
  writer's explicit sentence, and a version number in the sentence that follows it is not a closure.
- **The total is the sum of the three.** Not a fourth counter beside them: a total accumulated
  separately can disagree with its parts, and a total summed from them cannot.
- **What is not claimed.** That the third authority is true. An entry that says no finding closed it
  is reporting on work outside this tree -- a workflow, a scratch helper, a run -- and nothing here can
  check that. What is claimed is that each number names the authority it counted.

### A closure's sentence, and the period a version number carries (v3.117)

- **The citation has to be in the closure's own sentence, and a sentence ends at a period followed by
  whitespace.** `O-057` closes `Closed at v3.81 by measuring it and replacing the shape (finding 511)`
  -- 58 characters, inside any window, and unreadable to the rule that excluded the character `v3.81`
  contains. The window stops at `\.\s` now, which is what "one sentence" was always meant to be, and it
  is measured over 797 bullets with exactly one reading differently (finding 590).
- **A count in a sentence is read with a boundary, in a gate and in a test.** `0 closed by a finding`
  is a substring of `30 closed by a finding`, and an assertion of the first passed for every round
  while the line said the second (finding 589). A number in prose is the digits between a delimiter and
  their label: `countIn(line, 'closed (')` reads the number that stands there, or fails.
- **What is not claimed.** That every test which reads a count out of a sentence has a boundary. v3.117
  fixed the two the arm had; v3.118 censused the shape and found the population is **240** `toContain`
  literals that begin with a digit, and that **all 240** fail when the digit is prefixed -- so no
  assertion in the suite is reading nothing, and the residue is the other half of the question: an
  assertion whose *subject* is wrong can still be satisfied, which no substitution can see (finding 593).

### The unit a heading is judged in (v3.118)

- **The documents are English, and a quotation is not prose.** A fenced block, a code span and a block
  quote carry another document's bytes verbatim, and the reader skips all three. Everything else is
  this repository's prose, and prose has to be English.
- **The unit is a property of the position, not of the document.** A paragraph is judged in runs of
  **eight** Han characters, because the things this log legitimately quotes are two to seven
  characters long (`金标`, `未测量`, a cited file name inside a code span). A heading is judged in
  **one** Han character, or one ideographic comma, because it is a skeleton row and there is no
  citation that could stand at the front of it. Twenty-eight headings -- `### 一、`, `### Five、` and
  twenty-six like them -- stood in three volumes of this log under a reader that was green about
  every one (finding 591, finding 592).
- **A chapter mark with a Han numeral is a pointer, not a term.** `§六` names a section of a document
  whose skeleton is supposed to be English, so it is read as prose in its own right; `§6.2` is the
  spelling and is left alone. The unit there is two characters and the number reported is one
  (finding 592).
- **The number the line prints is a character count, and the line says so.** The heading unit admits a
  mark, so a line that said `N Han character(s) of prose` would have been false for the one heading in
  the log that carries no Han character at all. The report says `character(s)`, and the summary says
  `run(s) of non-English prose` (finding 592).
- **What is not claimed.** That a paragraph of seven Han characters is caught. It is not, and that is
  the price of the eight-character unit rather than an oversight: the unit cannot tell a quoted term
  from a short sentence, and the corpus is what put the threshold where it is. The heading unit is
  the part of the rule that does not pay that price.

### A census prints the numbers, and a claimant gets the history it reads (v3.125)

- **`volume(s) by 2` named the gates and never their numbers.** One gate prints `14 volume(s)` and another
  `18`, forty lines apart in the same log, and the reader built to hold two populations of one word together
  held the names (finding 609).
- **The line is one per shared noun**, with every gate's number, the qualifier that number carried, the mark
  that two gates print an equal count, and the relation a person wrote.
- **The relation is required of all nine shared nouns**, not of the three whose counts happen to be equal:
  the coincidences were a special case and `coincidences` left the inventory. `--write` refreshes the
  vocabulary and preserves every relation; a shared noun without one is a refusal.
- **A qualifier is read and carried.** `219 `vX.YY` round(s)` carries no number under a pattern that allows
  only a parenthetical, so `round(s)` was shared by two gates with no count under it and `219` against `219`
  was invisible; the census's coincidences went **3 -> 4** when it was read (finding 610).
- **What the census could not size, it now names.** `budget(s)`, `scope(s)` and `enum call(s)` state no number
  this reader can read, and they are printed as such -- a headline that is a measurement rather than a floor
  (finding 611).
- **A job that runs a claimant fetches the history the claimant reads.** `check-repository-table` derives
  `Commits (at `e22e2de`) = 536` from `git rev-list`, and `actions/checkout` fetches one commit unless told
  otherwise: a `--depth 1` clone refuses the gate, the census goes red, and the claimant is reported as a file
  that did not pass. `verify` takes `fetch-depth: 0`, and a test holds the relationship in both directions
  (finding 612).
- **A failure that prints no report is quoted, not diagnosed.** `failureDetail` returns the report when there
  is one and the run's tail under a label when there is not; `outputTail` had been written for exactly that
  case and imported by nobody (finding 613).
- **What is not promised.** The relation is a sentence, and the census holds no sets to contradict it --
  `volume(s)` is disjoint by directory only because a person said so (`O-097`).

### The nouns the gates count in, and the reader that compares them (v3.124)

- **`67 file(s)` was one of the `474` and no line said so.** The 67 are the tests that prove a gate site, the
  474 are the files the comment guard reads, and the inclusion is `67 of 67` by construction; `37 file(s)` and
  `6 file(s)` are outside both. Four summaries, one noun, three relations, none stated (finding 606).
- **The `of` is derived, not written.** `67 of the 474 file(s) the source walk reads`, with the denominator
  from `sourcesIn(ROOT)` -- the same walk that produces the other number -- so a test file added tomorrow moves
  both; and rule 6 refuses the sentence while any gate site is proved by a file the walk does not read.
- **Nine unit nouns are printed by more than one gate**, and the count `8` is printed as `row(s)` by two of
  them for two unrelated tables -- a case's pre-injection window and the rows under `## Repository`
  (finding 607). Nothing in the tree asked, so `O-091`'s premise that the nouns were private was measured
  false: `finding(s)` and `citation(s)` are private, `row(s)` is printed by four gates.
- **`check-unit-nouns` is the reader.** It derives the census from the eighteen gates, prints the shared nouns
  and the coincidences, and holds the vocabulary in `golden-master/unit-nouns.json`: which gate prints which
  noun, which two print one number, and **no counts**, because they move every round.
- **A coincidence carries a sentence a person wrote.** One population read twice (`1 addendum(s)`, both from
  `populationsOf`) and two populations under one noun (`8 row(s)`) are not the same claim, and the output
  cannot tell them apart; `--write` will not invent a reading and an unread coincidence is a refusal
  (finding 608). The judgement is keyed by the noun and the gate pair, never by the count.
- **What is not promised.** The census names the populations but computes almost none of the relations
  between them: `volume(s)` -- 14 audit volumes and 18 progress volumes, two lines apart -- is disjoint by
  directory and nothing says so (`O-096`).

### A subset is not a second population, and a ceiling is a bound (v3.123)

- **`226 record(s)` on one line and `47 record(s) in table form` on the next** -- one noun over two
  populations, with no word on the page saying the 47 is inside the 226. Both numbers were right, which is
  why two assertions that each held one number to the corpus could not see it (finding 603).
- **The line says how many it is a part of.** `47 of 227 record(s) are in table form (318 row(s))`, with the
  denominator taken from the same variable the population line prints, so the two lines cannot disagree while
  both are arithmetic; the shipped-corpus case reads both out of one run and holds them equal.
- **`bounds total 327 min` beside `51 min measured` was a division across eight ceilings**, and the
  comparison that decides whether a bound can fire -- a job's bounds against the ceiling above them -- was
  printed by no line. The sum now says how many denominators it has (`in 8 ceiling(s)`) and the ceiling gets a
  superlative with the day it was measured against (finding 604).
- **The sum is not the rule, and it was measured before it was refused.** Six of eight jobs hold more bounds
  than their ceiling, and no ceiling could fix it: the six shared preparation steps carry a three-minute floor
  each, so every job holds at least 21 minutes of bounds -- 21 minutes in a job whose whole day is 46 seconds.
  A ceiling that cannot fire is the same defect as a bound that cannot (finding 604).
- **`R12`: a ceiling holds twice its job's slowest recorded day**, the multiple `R4` and `R10` already demand
  of a step bound. The day is one reading summed, not a composite of each command's slowest day; a reading
  with a step missing is skipped rather than summed, and ties go to the newer run (finding 605).
- **Three ceilings were under it and moved**: `verify` **18 -> 21** (1.80x), `batteries` **25 -> 34**
  (1.48x), `batteries-heavy` **27 -> 31** (1.76x). `batteries` moves against v3.121's own reduction, and the
  comment at the job says why: that reduction's argument is the one finding 604 refuses.
- **What is not promised.** A day between twice the slowest and the sum still reaches the ceiling with every
  step inside its own bound, and neither of the two failures it could produce names a step (`O-095`). The
  workflow-wide sum is still printed and still unjudged: it is arithmetically right about a population no rule
  is about.

### One line, one partition: an entry of the live list is not an entry of a record (v3.122)

- **`597 open with a reason` was printed over a live list that held 37**, forty lines above the stamp that
  printed the 37. 597 was every bullet in every list section; 37 was the live list; the difference is **560**
  restatements of the same residuals in rounds' records (finding 602). Both numbers were true and neither
  sentence said what its subject was.
- **The population is a partition of tallies, summed from its parts.** `630 entry(ies) across 180 of 227
  section(s) ...: 38 open in the live list; 562 open restated in the log's records, 30 closed in the log's
  records (29 by a finding, 0 by a round, 1 without one)`. The total is the sum of the clauses, so it cannot
  disagree with them.
- **Every clause names the population it counts** -- the live list, the log's records, the record of closures
  -- and a clause appears only for a kind the document holds: the record of closures printed
  `0 open in the live list` for eight rounds over a section it does not have.
- **The section count is split for the same reason.** `179 of 226`: **47** of those sections are records in
  table form, holding **318** rows and no entries, and they are counted on their own line.
- **The id line names its two lists.** `94 entr(ies) with ids 1..94 (38 in the live list, 56 in the record of
  closures)`; 94 is those two added, and both numbers are now on the page to be added.
- **The stamp and the summary are asserted to agree**, by a shipped-corpus case that reads both out of the
  output rather than from a literal -- the pair that could drift for eight rounds cannot drift silently.
- **What is not promised.** The other nine gates' nouns (`finding(s)`, `citation(s)`, `entry(ies)`, `row(s)`)
  still have no reader that asks what they cover (`O-091`). Thirty closures live in rounds' records and nothing
  decides which home a closure has when the round that closes it restates it (`O-094`). And a fourth kind added
  to `spellingOf` without a row in `WHERE` would throw rather than refuse, because no fixture has a fourth kind.

### A word that counts a population says which population (v3.121)

- **`268 round(s)` and `215 round(s)` were printed forty lines apart over one corpus.** `check-progress-volumes`
  printed `order.length` -- every `## ` heading its volumes hold -- and `check-open-list` printed the distinct
  `vX.YY` numbers. Both were true of their own subject and neither line said what that subject was
  (finding 600). The gap is **215** rounds, **1** addendum, **50** `Pass` rounds of the older era and **2**
  headings with no number.
- **The summary prints the partition, so the total can be added up on the page.** `268 heading(s): 215 vX.YY
  round(s), 1 addendum(s), 50 Pass round(s), 2 unnumbered`. The buckets are a partition of `labelOf`'s four
  outputs, so nothing can be dropped between the total and its parts; a heading of no known kind is counted as
  `unnumbered` rather than vanishing.
- **`check-open-list` names its era**, because 215 is one era and the word it used was the whole corpus's.
- **A heading one reader can name and the other cannot is refused.** `check-open-list` identifies a round by
  `\b` after the number; `progress-volumes`' `VERSION` needs a space and then a title. `## v3.62` followed by
  anything was a round to one and "unnumbered" to the other.
- **The agreement is asserted rather than printed.** The shipped-corpus case derives 215 through `readVolumes`
  and requires the other gate to print it; a second literal would let one reader move while the other stayed
  green, which is the shape the defect had.
- **The row that counts rounds by hand was one behind, five times.** `v3.116`..`v3.120` each stated the count
  of the log *before* their own heading: **210**, **211**, **212**, **212 -> 213**, **213 -> 214** against
  **211**..**215**, and `v3.120`'s row prints its own contradiction -- `94 in v2, 120 in v3 (v3.00..v3.120)`,
  a range of **121** numbers (finding 601).
- **A stated count must be the count the corpus has.** The number is derived through `populationsOf`, the
  matcher strips the separators a ledger writes and matches on both sides of the digits (so `3` is not found
  inside `3,150`), and the rule is judged only on the round that can still be written -- the five frozen rows
  stay what they said, recorded as `O-092`.
- **What is not claimed.** That every summary noun now names its population: nine other gates print
  `finding(s)`, `citation(s)`, `entry(ies)` and `row(s)`, and nothing compares them (`O-091`). And that the
  number-line row is read for meaning rather than for presence: a row that states the right number beside a
  wrong sentence is not seen, and no parser over free prose would see it.

### A closing reading is a row the newest round carries (v3.120)

- **The newest round ends on a closing reading.** Its `## ` section contains a `| CI |` row that names a run.
  Before this rule the log's newest row sat under `v3.54` for **65 rounds**, and `R7` -- the rule that compares
  the recording with that row -- went on agreeing with it: a recording from any run newer than
  `42160224254` passed, including one three CI runs behind the tree (finding 597).
- **A ledger read with no row at all is refused, not skipped.** `ledgerErrors` used to return early when the
  newest row was `null`, which made an empty ledger indistinguishable from an agreeing one. The round's
  reading is asked about before the tail now.
- **The row states `**<n> of <m> jobs success**`.** `m` is `ci.yml`'s job count and `n` is `m`. A run id says
  a run happened, not which workflow ran: this repository draws ids from one sequence for `CI` and for
  `Anchor round trip`, and the round that wrote this rule reported a one-job `Anchor round trip` run as a CI
  run with eight (finding 598).
- **The gap behind the rule is printed rather than backfilled.** **203** rounds carry no closing reading.
  Naming runs for them now would be inventing provenance, so the green line prints how many rounds back the
  row it compares against sits, and the log states the number.
- **A recording is refreshed from the newest CI run, and the refresh is where stale bounds are found.** Three
  bounds were under the multiple of their newest measured day -- **1.08x**, **1.83x**, **1.92x** -- and no
  rule had asked, because the recording was three runs old (finding 599). The refresh refused all three, and
  the repairs are the arithmetic: **16 -> 30**, **9 -> 10**, **8 -> 9** minutes and the `backend` ceiling
  **34 -> 48**.
- **What is not claimed.** That every bound is 2x the worst day it will ever see: the install step is a mirror
  whose spread is 17 s to 888 s, and no `timeout-minutes` can tell a slow mirror from a hang. The bound covers
  the worst day recorded, and the day that beats it will raise it again.

### A bound has three sources, and a count has one noun (v3.119)

- **A step's budget comes from the step, from its job, or from nowhere.** Three answers, so the field
  that says where it came from has three values: `'step'`, `'job'`, `null`. It had two for as long as
  the gate has existed, and `null` meant both of the last two -- so a step the job bounds and a step
  nothing bounds were the same value, and every reader downstream saw one population (finding 595).
- **A count's noun may not be wider than the count.** The summary said `62 of 83 step(s) bounded`, where
  62 counts declared bounds and the workflow has 83 steps of which **none** is unbounded: 21 are bounded
  by their job. The arithmetic the sentence invites -- 83 minus 62 -- answered a question with the wrong
  answer, which is worse than not asking it. The clause publishes all three numbers (finding 595).
- **The population a rule argues about is stated by the rule's own predicate.** `R4` refuses a job that
  bounds some of its steps and not the others, and its condition was `=== null` -- the field's old
  two-valued reading. Repairing the field alone would have silenced the rule with nothing in the source
  looking wrong; the condition is `!== 'step'`, which is the question the rule actually asks, and the
  mixed-job test is what holds the two apart (finding 595).
- **A superlative with no subject is not printed.** A workflow whose every step inherits its job's
  budget has no ratio to report, so the shipped line printed `tightest  at unmeasuredx`. The state is
  reachable and is not an error, so the branch that says `no step carries a bound of its own, so nothing
  here is tight` is written out rather than left to a reader to interpret (finding 596).
- **What is not claimed.** That the three numbers sum to the step count by construction: they are
  counted independently, and one case recomputes the partition from `ci.yml` and holds the sentence
  against its own arithmetic. A step added to the workflow moves both sides; a summary that stopped
  counting a population would disagree with the file rather than with a number written in a test.

### A record may not be the only place a residual lives (v3.65)

- **The newest round's record is read against the live list.** Every row's `item` cell must quote an
  entry: after emphasis, quote and dash normalisation, twenty characters of the row have to appear
  inside an entry that the live list holds. A row that names nothing is refused -- it is a residual a
  reader of the list is not told about -- and so is a row that names an entry in other words, because
  then the row's words and the entry's words are each reachable only in their own document (finding 468).
- **Why the count did not find it.** The currency stamp is arithmetic over the entries below it, so a
  residual that is not an entry is not a residual to the number. Four residuals, one of them the log's
  only **P1**, lived in six rounds' records and in no entry (finding 467). The list grew from 11 to 15
  rather than shrinking, which is the direction an under-reporting list should move.
- **Only the newest record is judged.** A record is frozen: nothing appends to it, and a round that has
  been written up cannot be repaired. The rule therefore reads the one record that can still be edited,
  which is the same scope, and the same argument, as the stamp's comparison with the newest round.
- **A row too short to name anything is refused as such.** `see above` would fail the quotation arm by
  coincidence; refusing it by name keeps the diagnostic about the rule rather than about the odds.
- **What is not claimed.** The record's rows are still not judged for content, and the older twenty are
  not read for their company at all. What is claimed is that no residual can live only in a record.

### A new rule is justified against the rules that exist (v3.65)

- **`Closed by finding N` was already resolved, by `check-citations.mjs`.** That gate covers both
  documents, their indices and every volume of each, and refuses a citation of a number with no heading
  -- 1835 citations of 466 numbers, all resolving. The arm v3.65 added for the same property was a
  second ruler and was deleted in the round that added it, with its three tests and three mutations
  (finding 469).
- **What refuted it was the corpus, not a review.** The round's own write-up cited a number with no
  heading as the illustration of the defect, and the existing gate refused the paragraph. A claim about
  what this repository does or does not check is checkable by reading what it does.
- **What is still not claimed.** A citation of the right number for the wrong claim passes: both numbers
  have headings and the sentence is prose. That is the limit `audit-citations.mjs` states for itself.
- **What the round kept.** The four mutations that test the record arm, and the reading the deleted arm
  produced on its way past: 39 closure citations in the open list, 39 resolving.

### The index is smaller than the smallest volume it indexes (v3.65, superseded at v3.77)

> The comparison set this section established was **every** volume. It is now the volume that is still
> open, for the reason in the section below it, and the reason is finding 501. The measurements here are
> that round's and are unchanged.

- **The relation is printed every run, and it fired.** `check-progress-volumes.mjs` prints
  `index N of smallest volume M`. At v3.65 the index reached **93,828** against a smallest volume of
  **92,355** -- the first time in eighty-nine rounds -- and the gate refused with the sentence it was
  built to say: *either the section that grew is a record and belongs in a volume, or the index is no
  longer an index* (finding 470).
- **The answer is a classification, not a trim.** `## Audit passes` is a record with no lookup in it,
  and it is the only copy: v2.35 measured that of 79 prose sentences longer than 60 characters in it,
  none appear in `docs/audit/`. It moved to `docs/audit/passes.md` with its heading promoted one level.
  Nothing in it was rewritten, and the reading after the move is **74,295** -- 18,060 bytes of headroom.
- **A record is not judged by its size but by its reader.** The rule does not say what to delete; it
  says how much room is left. Cutting the index by trimming three paragraphs would have satisfied the
  number and left the next round in the same place, which is why the section that moved is the one
  nothing in the index looks up.
- **What is not claimed.** The next section to grow will hit the same relation. It is a gate that fires
  and an answer that has to be given again, not a defect repaired once.

### A number that speaks in the present is derived, not remembered (v3.66)

- **A gate-site count in a present-tense document must equal the inventory.** `check-doc-counts` reads
  three shapes -- `N of N claim(s)`, `N claim(s) across M file(s)`, `N failure site(s)` -- from
  `docs/acceptance.md` and `README.md`, and compares each with `golden-master/gate-sites.json` through
  the same `claimedSites` the two proof gates run. The sentence this rule replaced said 105 of 105 and
  had said so for twenty-four rounds (finding 471); the count above this list is the one derived now,
  and this paragraph does not restate it -- restating it is the drift the rule exists to stop.
- **The number is read from the artefact, not copied into a second one.** `derive-gate-sites.mjs
  --check` already holds the inventory to the tree, and `claimedSites` already decides what the proof
  gates run. A copy in `doc-counts.json` would have been a second account of one fact, and the copy is
  always the one that goes stale -- which is the shape of every defect in this list.
- **A dated sentence is a record and is not judged.** The corpus's volumes carry these numbers a dozen
  times, each true when it was measured; a rule that read them would fail every round and be deleted
  within one. The vocabulary already exists: a line that says `at v3.41` is a record. This is why the
  sentence in `docs/acceptance.md` dates its own history rather than hiding it.
- **Why the existing rules could not see it.** Rules 1 to 4 read table rows carrying `N files, M
  tests`: they are about the *suite*'s size. This was a sentence about *failure sites*, in a document
  that is not in the progress corpus at all. A number with no reader is not a number the guard is
  failing to check -- it is a number the guard's subject never contained.
- **What is not claimed.** The rule does not check that a present-tense document *carries* such a
  count; a specification may stop publishing one. What it refuses is publishing one that is wrong.

### A table about a suite is a projection of it (v3.66)

- **The mutation matrix's two columns now come from the code.** The mutation cell is
  `Mutation.description` and the verdict cell is `expected` (or, for an export mutation, the official
  target). `test/mutation.test.ts` parses the table out of `docs/acceptance.md` and compares both
  columns, so a row that stops describing what it names fails the suite (finding 472).
- **The measurement that motivated it.** Until v3.66 only the *ids* were compared, with a paragraph
  explaining that prose could not be validated mechanically. The paragraph was true of a table written
  by hand and false of the one that existed: **thirteen of eighteen rows named a mutation other than
  the one their id ran.** `MT-02` read *"signal ≠ payload.kind"* against a code row that declares a
  bogus unit; `MT-05` read *"unit mismatch on metric"* against the answer-key isolation mutation.
- **The rule is about the column, not about the prose.** A reader who wants *why* a mutation is
  caught still reads the gate. What the table may not do is paraphrase the one field it claims to
  reproduce -- and the way to make that impossible is to make it a projection, which is how
  `<!-- fields: -->` blocks in `docs/target-formats.md` already work.
- **What is not claimed.** The matrix is not complete on its own: `test/mutation.test.ts` is the
  evidence, and the table is the index into it.

### A set declares what it is for, and a prompt does not name its answer (v3.66)

- **G4 has a third arm: saturation.** `checkSaturation` reads the `BaselineOutcome[]` G4 already
  receives, takes the share of the *asked* cases the strongest baseline locates within top-K, and
  refuses a set above `saturationCeiling` (0.95) once at least `saturationMinCases` (10) carry an
  outcome. Measured on the shipped corpus: **30 of 30 at rate 1.000**, for both baselines, which is
  the number its success line had been printing as evidence of health (finding 473).
- **The corpus declares `purpose`.** `golden-master/fault-cases/index.json` carries
  `"purpose": "conformance"` at schema `/3`, and `check-fault-cases` refuses an index that declares
  neither word. A `conformance` set prints the reading and passes -- exercising a converter and being
  separable are different jobs -- and a `benchmark` set is held to the ceiling. Without the
  declaration the rule would be red on every run of a corpus doing its job, and a rule that is always
  red is a rule everyone learns to skip.
- **G5 has a second arm: the prompt.** `LEAK_IN_QUERY` fires when `groundTruth.rootCauseComponent`
  appears in `query`, compared after folding case and the separators `-`, `_`, `.`, `/` to spaces.
  Measured at the revision that added it: **19 of 30** cases named their own answer, not the 3 a
  substring comparison had reported -- the gap is entirely `checkout-api` against `checkout api`
  (finding 474). All nineteen task texts were rewritten; the reading is **0 of 30**.
- **Why the declaration could not stand in for the measurement.** `answerKeyIsolated` is a boolean a
  case asserts about itself, and it was `true` on all nineteen. A claim is not a measurement, and the
  case that says so most clearly is one whose prompt opens with its own answer.
- **Why this is not the same rule as `score.ts`'s `answer-key-isolated`.** That check compares
  **whole cells** of the exported `query.csv` against the answer key, which catches a field holding
  the answer and deliberately does not flag a sentence that mentions the component. This arm judges
  the IR case's prompt, where a named component makes localisation a reading exercise. Different
  artefacts, different claims; the export rule is unchanged.
- **What is not claimed.** Saturation is a reading against the baselines that were run, not against
  SOTA; a set can be unsaturated here and still be easy. And a name shorter than six characters is
  not judged, because a two-letter service name is also an English word -- the count that is skipped
  is printed rather than hidden.

### A table is a projection of a field, or it is a claim with one reader (v3.67)

- **Every row of a contract page's metadata table is generated.** The seven tables at the top of
  `docs/targets/*.md` are rendered by `gen-examples.mjs` from `scripts/format-spec.mjs` and from the
  `*_CONTRACT_VERSION` constant the exporters stamp, between `<!-- target: id -->` and `<!-- /target -->`.
  `pnpm examples:check` refuses a page that disagrees with either. Measured at the revision that added
  it: **41 rows across seven pages, and not one had ever been compared** with the field it restated; the
  table is **54 rows** now, thirteen of them rows the specification carried and the page had dropped or
  folded into a neighbour (finding 477).
- **The version has one writer.** `contractVersion` left `format-spec.mjs`; the cell prints the constant's
  value and the constant's name, both read out of the built package through `contractConstant`. A
  specification naming a constant the package does not export stops the generator instead of rendering
  `undefined` into seven cells.
- **A field this repository has not established is `null`, and it prints as `*not established*`.**
  `cloud-opsbench`'s vendor was `arXiv 2603.00468` -- a citation where a publisher goes -- and its page
  answered the mismatch by renaming the row to `Reference`. `vendor`, `venue` and `reference` are three
  rows now, and `reference` is omitted when there is none rather than printed empty.
- **A claim about an external paper is a quotation with a URL and a date.** `openrca-2.0`'s vendor read
  `Microsoft` from 2026-09-10 to v3.67 -- 1.0's vendor, the line above it in the same table -- and the
  same string was rendered as a badge on the site. The value is
  `The Chinese University of Hong Kong, Shenzhen`, quoted from the paper's author block in
  `golden-master/openrca2-evaluator.json` under `upstream.affiliation`, and a test asserts the published
  vendor is a substring of that line. This is the one statement in the tree no gate can derive.
- **The generator's check covers everything the generator writes.** `planDocRewrites` computes the three
  rewrites in memory and both modes consume it, so `--check` is the same computation as the write rather
  than a second opinion about it. Until v3.67 it compared `site/assets/data.js` and nothing else, which
  meant a hand-edited field table passed the step CI runs in the docs job (finding 478).
- **A block that has been deleted is not a block that agrees.** `--check` compares the blocks that are
  present, so the enumeration is separate: for every specification the page carries exactly one target
  block and one field marker per documented file -- thirty markers, checked against the specification's
  own list rather than against the page.

### The round that can still be written owes the coverage row (v3.67)

- **The newest round's `### Readings` carries a `| coverage |` row, four dimensions for `core` and four
  for `cli`.** `readVolumes` refuses the newest round when the row is absent or reports fewer numbers
  than that, and quotes the cell it found; `progress-volumes.test.ts` drives the refusal, the silence
  for an older round, and the shape of the cell. The row is what a later reader looks for when asking
  what a round cost; v3.66 answered it only after measuring its own two new arms at six uncovered
  branches.
- **The rule is judged on the round being written, and only there.** Thirty of the log's first fifty-four
  ledgers carry no coverage row, spread in runs across volumes 05 to 07; a rule over history would have
  been red from the day it existed, and a rule that is always red is one every reader skips. The
  asymmetry is asserted: a test builds a two-round volume where the older round has no row and the newest
  does, and requires silence. Same shape as the volume budget, which is judged only on the volume that
  can still grow.
- **What this rule can see is that the row is there and well formed.** It cannot see that the numbers are
  true: the coverage report is a build artefact and `docs:check` runs without one. What makes the number
  true is that it is written by the round that measured it, in the commit that measured it -- which is
  the difference between this row and the gate-site count above, where an artefact exists to derive from.

### Pollution is a case compared with another case (v3.68)

- **G5 compares a case with its neighbours, and a set may not hold one incident twice.** Two arms, both
  restricted to pairs inside one system: `NEAR_DUPLICATE_QUERY` when two task texts share at least 0.90 of
  their vocabulary as a set Jaccard, `OVERLAPPING_WINDOW` when two `[start, end)` windows share at least
  0.50 of their union. The fingerprint stays what it was -- an identity rule for
  `PUBLIC_SET_CONTAMINATION` -- and is not asked to answer a question about degrees (finding 479).
- **The comparison drops function words from both sides and reads CJK one character at a time.** Dropping
  `The`/`A` is what makes two spellings of one prompt score 1.00 rather than 0.77, and it leaves a topical
  coincidence lower than it would otherwise be. `[a-z0-9]+` alone would tokenise `订单服务变慢了` to the
  empty set, and an empty set would have to be reported as either a duplicate or a skip; a CJK character
  is a token of its own. The published stop-word list and the filter that uses it are one definition: a
  test asks each listed word to tokenise to nothing.
- **A window bound that cannot be read is declined, not parsed.** `Date.parse` answers NaN for a bound
  that is not a timestamp, NaN propagates into the ratio, and every comparison against NaN is false --
  which is how a gate reports a clean overlap over a window it never read. Such a pair is counted under
  `skippedMalformedWindow` and G5 does not throw on it: `runAllGates` calls every gate on every set.
- **A rule with no witness in the corpus reports the maximum it measured.** The shipped corpus's closest
  pair scores 0.25 and its most overlapping pair 1/6, against 0.90 and 0.50 -- so silence is not evidence
  and `readPairSimilarity` returns both maxima beside both thresholds. `check-fault-cases.mjs` prints
  `describePairSimilarity` on both exits, a test asserts the two figures and refuses a default under twice
  the measured maximum, and the injections that withdraw each guard are the only place a near duplicate
  exists at all.
- **A gate a corpus guard feeds one case at a time cannot have a pairwise arm.** `check-fault-cases.mjs`
  built `{ cases: [parsedCase] }` for every case, which is right for the four arms that read one case and
  blind to `DUPLICATE_CASE` and both new arms: ten copies of one incident passed that loop. The corpus is
  now asked as one set as well, filtered to the three codes whose subject is a pair, because the four
  per-case arms have already been asked with a better subject line.
- **A figure that was a reading and is written in the present tense will go false.** `readPromptLeaks`
  argued for its normalisation with `3 of 30` against `19 of 30`; v3.66 rewrote the corpus's prompts in
  the same round and both forms now report `0 of 30` (finding 480). A number in a document is either a
  reading -- cite the command that prints it -- or history, dated and in the past tense. The third thing,
  history written as though it were a reading, is the one that goes false without anyone editing it.

### A default is a claim about a distribution (v3.69)

- **A threshold with a default is read as a grid, and the grid is the gate's own computation.** G3's
  `minAbsZ` (2.0) and `minSustainedSamples` (3) sit in `G3_DEFAULTS`, and `readG3ThresholdGrid` evaluates
  sixteen cells by the same `metricGroups` / `absZScores` / `flipPoint` the verdict uses. A test compares
  every cell's refused set against `checkG3Validity`'s violations for that pair of lines, because a grid
  computed by a second implementation would be a second rule (finding 482).
- **A grid whose cells all agree is a finding about the corpus, not a pass.** On the shipped corpus 30 of
  30 cases are admitted at every reachable cell, and the reading says why: the weakest case stops
  sustaining three samples only at `|Z| >= 126.85`, which is 63.42x the shipped line. The margin is
  printed on both exits of `check-fault-cases.mjs` and asserted by a test; a rule that reports `passed`
  without printing what it measured is indistinguishable from a rule that never ran.
- **What a flat grid defends is the ordering, not the value.** The refused count never falls as either
  axis rises, over all sixteen cells. The value is undefended wherever the corpus cannot see the line,
  and the open list says so rather than the grid implying otherwise.
- **One fact, one writer -- third time in three rounds.** `REQUIRED_FIELDS` existed byte for byte in
  `ingest/prime.ts` and `llm/rulegen.ts`, one deciding whether a file is readable and one whether a
  model's mapping is complete. It is now `LAYOUT_REQUIRED_FIELDS` in `ingest/file.ts`, imported by both,
  and a test refuses a layout missing exactly one required field for every field of every kind.
- **An agreement figure names what it is agreement with.** The layout answer set has one author, so
  Cohen's kappa does not exist and every sentence that prints the figure says it is agreement with a
  *specified* answer -- a weaker claim than agreement between annotators, stated rather than implied
  (finding 483).
- **A validator's reach is stated, not assumed.** `validateGeneratedLayout` replays a layout against the
  samples, so it refuses a column that is absent or empty and cannot refuse a mapping to a real column
  that means the wrong thing. The reading counts that class separately (`misreads`) instead of folding it
  into the rate: the validator being right about its contract and the channel being right about the data
  are two claims.

### A bound that cannot move is a constant (v3.77)

- **The relation fired, and this time the repair it named did not exist.** `check-progress-volumes.mjs`
  required the index to be smaller than **every** volume, so the bound was the smallest one --
  `volume-02.md` at 92,355 bytes, closed eleven volumes ago, with nothing permitted to append to it. v3.76
  began with 955 bytes of room and ended with 15, and what it did to get green was shave three paragraphs
  of its own new entries until the arithmetic fitted: a number that is checked, and a repair that is not
  available (finding 501).
- **The set was the defect, not the statistic.** "Not bigger than the things it indexes" is a claim about
  what a reader needs, and the only volume a comparison can *act on* is the one still being written. The
  rule names that volume, prints it -- `index 92,340 of open volume 104,534` -- and its refusal names two
  repairs that both exist.
- **Headroom that grows is the property that was missing.** 11,607 bytes now against 15 before, and the
  volume that is still open gains bytes every round, so the gap widens instead of standing still while
  the index walks toward it.
- **What survives is the split instruction.** A new volume must be **born** larger than the index, or the
  relation is false the moment the boundary is drawn -- the reason v2.47's split moved twenty-one rounds.
  The index's own ceiling follows by transitivity: it can never exceed `MAX_BYTES`, because the open
  volume it must stay under cannot, so an index that reaches the volume budget has become a document.
- **What is given up is stated rather than hidden.** The index may now be bigger than a closed volume,
  and it is. That is accepted for the reason the volume budget is judged only on the last volume (finding
  208): a closed volume records a size it had, and comparing against it constrains the future with a fact
  about the past. The three fixtures that carry the relation assert both halves -- the closed volume it
  has passed is not a failure, and the open one it has passed is.
- **The relation has an injection now.** `VOLUME 1` restores the smallest-volume set, and what catches it
  is the fixture whose closed volume the index has already passed. Until v3.77 the rule had three fixtures
  and no injection, which is a rule that has been *covered* and not *proved*: nothing showed that a
  mutation of it is seen by a test.
- **What is not claimed.** `## Open` still grows: a struck entry stays where it is struck, so the live
  list gains bytes every round whatever the bound. The rule bounds the index against the volume, not
  against history, and the round that reaches the ceiling will have to move the closed part of the list
  into a volume -- named here so it is not discovered under a red build.

### A set that grows is how a rule about a set gets tested (v3.78)

- **The corpus's ratchet had a knife edge, and the round closed it with a case rather than an argument.**
  Four of thirty-three earned `L4` is 0.121 against a published floor of 0.1, so one edit shortening one
  chain put the corpus under its own claim. `history-queue-duplicate-publish-ingest-writer` is the fifth
  earned case -- three hops, `container -> pod -> service -> mq` -- and the first chain in the corpus that
  ends at a queue, which is to say at a component whose *contents* are wrong rather than whose latency is.
- **The denominator is now derived instead of quoted.** The tenth came from a corpus of nine. The gate
  prints the size at which the same numerator stops satisfying it (`floor(5 / 0.1) + 1 = 51`) and asserts
  the knife edge from both sides: any **one** earned case may be lost (4 of 33, 0.121), no **two** may be
  (3 of 32, 0.094). A ratchet that tolerates one and a ratchet that tolerates none differ by a single case,
  and no single fixture can tell them apart.
- **The case demanded a reading the corpus had never asked for.** Records on the topic against documents in
  the bucket, `records_per_document = 4`: the first reading that is a comparison **between two systems**
  rather than an excursion inside one series. That distinction is the case's reason to exist -- an
  excursion is the one shape a duplicate does not have, and every method the corpus ships ranks by
  excursion.
- **Its loudest series is a control, by construction.** Append p99 flat at 8ms, disk watermark 35 -> 39
  percent, container CPU at 0.4 of quota. A magnitude rank returns the topic, which is healthy and holds
  four copies of every document; the cause is the container that is *waiting*, and waiting is what its CPU
  reading says and what a rank never asks.
- **The prompt's vocabulary and the corpus's labels were two lists of the same names, and nothing compared
  them (finding 503).** `types` is the closed set the prompt offers; `expected.type` is the label a case
  carries. Shape was checked, coverage was checked, and the *content* of the vocabulary was not: it could
  name a type no case carries, or omit a type a case carries.
- **The hole was proved rather than suspected.** Dropping `queue-duplicate-amplification` -- this round's
  own type -- from `types` left `fault-prompt-grammar` and `check-fault-cases` both **green**. The corpus
  would have shipped a case whose answer the prompt declared illegal, and its own gate would have called
  that a pass. `checkSampleVocabulary` refuses in one sentence per direction, because a reader repairing a
  mismatch needs to know which side moved: `asks for a type the prompt does not offer`, `no sample labels
  it`.
- **Six fixtures would have been the previous round's shape, so the rule has an injection.** `VOCAB 1`
  empties the direction that refuses an unoffered label; the witness is the fixture that names one. The
  battery reads 64 injections and 76 witnesses, one of each being this rule.
- **What is not claimed.** The rule cannot say which side wins: adding a fault type means editing both
  lists, and whether a type with no case behind it should be deleted or a case added stays a decision with
  a reason in a round -- which is what the `provenance.categoryRule` count is for. And the corpus still has
  a claim it cannot earn: **six** cases state `L4` and **five** earn it, because the level is read from the
  graph rather than from the label, and that gap is the gate's whole point rather than a defect to close.

### A reading that is computed after the loop does not exist on the path the failure takes (v3.79)

- **The heap refusal existed, was tested, and ran zero times on the run it was written for.** It was
  computed once, over the whole run, from the largest heap any case had been observed at; its purpose is
  to say *"the next case of that size will not fit"* **before** V8 ends the process, and it ran at the one
  moment when that can no longer be true. Dispatch `42674673341` reached **6,960 MB of a 7,216 MB budget
  (96%) at case 182 of 270** and was killed; the only sentence in the log names no case (finding 504).
- **The refusal is a per-case decision now, and it stops the run rather than warning it.** At 90% of the
  declared heap the sentence names the case and the share, the case is still recorded, and the loop ends
  deliberately: `declared 3, scored 1` is a subset that is stated, which is the difference between a
  partial run and a partial run standing in for the whole.
- **The declared heap was wrong in the optimistic direction.** 7168 was 3.4x the largest case measured
  locally, on a synthetic case. The corpus's own largest is not that shape: the peak was **4,100 MB at
  case 54**, flat for the next 128 cases, and then a step past 6,960 MB at the first TrainTicket case
  (1,433,140 spans against SockShop's 95,000). A flat line followed by a cliff is the one shape a
  "largest observed so far" statistic cannot warn about, which is why the check is per case and why the
  job now declares **12288**.
- **The census was printed after a loop the interesting run did not finish.** `ROUNDTRIP CENSUS modalities
  <slice>` is the line that says what a slice ships; it was written in the epilogue from a map filled
  inside the loop, so the only dispatch that ever reached TrainTicket printed nothing about it. Every
  number in it is a fact about the corpus that is known when the walk ends, so it now prints **before the
  first case** -- and a run stopped by its own budget refusal still says what the whole slice ships
  (finding 505).
- **The check id that three rounds waited for arrived, and it is `data-csv-time`.** Two cases of 270
  (`checkoutservice_cpu/2`, `checkoutservice_mem/2`) fail with *"the table's first instant is '0' and the
  injection time is '1708475361', which have to be on the same clock"*: a corpus shape, not an export
  defect, and no repair. The other 168 failures carry the id `modalities` and no sentence, because their
  reason is the `MODALITY` line above -- the same complaint one order smaller, and left stated.
- **The audit had printed a projection as if it were a reading.** Finding 499 published
  `largest 3712 MB … (52%)`, `201.4 min`, `slowest 51.3 s` in a fenced block, in the position an output
  goes. No run produced it, and the first run that reached the case it named died at 96% of the same
  budget -- wrong by a factor of two in the direction that hides the problem (finding 506). The block is
  labelled as a projection now, with the two readings that replaced it beside it.
- **Both repairs have a mutation, and both are placement mutations.** `HEAP 1` deletes the guard and
  `CENSUS 1` moves the print back into the epilogue; the fixtures that catch them fail on the placement
  and not on the arithmetic. `HEAP 1`'s first draft raised the threshold to `1.5`, which under a 1 MB
  budget is a share of 1,184% -- inert, reported as a survivor, and repaired by deleting the guard rather
  than narrowing it.
- **What is not claimed.** The modality comparison still holds two `Map<string, number>` of every row's
  signature, which is two maps of 1.4 million long strings on a TrainTicket case, and the heap samples
  are taken at five stage boundaries so a spike inside that function is invisible until V8 prints one.
  It is entry 27 in the live list, with the number that makes it a candidate for the next round: 168 of
  the run's failures were `modalities`, so the function that decides them is the busiest in the round trip
  and the only one whose memory has never been measured.

### Every job fetches the history its claimants read, and a coloured run is still read (v3.126)

- **The rule was a list of commands, and the list was the defect.** v3.125 repaired `verify` and wrote the rule
  as `docs:check|verify-site-proofs|pnpm test|test:coverage`. `sensitivity` runs
  `verify-sites-are-sensitive.mjs`, which spawns one vitest per claimant, and it was not on the list -- so the
  next run moved the same red one job over with nothing changed in between (finding 614). Measured in a
  `git clone --depth 1`: `check-repository-table` refuses `e22e2de`, the census goes red, and `unit-nouns.test.ts`
  fails 1 of its 26 cases.
- **The default is the safe answer now.** Every job fetches the full history; a job that does not is named in
  the test together with the commands that make it safe, and each of that job's `run:` lines is read against the
  list one at a time. A fifth command fails the test, which is the only way an exemption can be kept from growing
  quietly.
- **The cost is measured rather than argued.** On run `44741826563` the jobs with full history spent **3.0** s
  checking out and the ones without **1.0-2.0** s, and the history is 34 MB against 5.1 MB for one commit.
- **A reader of a failed run reads the run, not the pipe.** `failureSummary`, `outputTail` and `hungTests` anchor
  their patterns at the start of a line, and vitest writes `FAIL` through a terminal: the line begins with an
  escape, so all three matched nothing and the battery printed "the run printed no report" while the report sat
  three lines above it, in colour (finding 615).
- **The escapes are stripped at the boundary** -- `decoloured` -- rather than the patterns widened: a widened
  pattern is a pattern about terminals, and the next terminal writes a different sequence.
- **The one reader that did not need it is left alone.** `exhaustedTestBudget` is not anchored, so removing the
  strip from it reds no test; it keeps `String(text)` and says why at the call.
- **What is not promised.** A claimant's own JSON report is on disk -- the battery asks for it for the margin and
  never reads its `failureMessages` -- so a second route to the same evidence exists and is not taken here.

### A judgement is a sentence and a partition, and the partition is what a run holds (v3.127)

- **A sentence is not something a run can hold.** Nine nouns are printed by more than one gate and each carried a
  `relation` a person wrote; the gate refused one without a sentence and never asked whether the sentence was
  still true (finding 616). The part of a sentence a run **can** decide is whether a group of gates reads one set,
  and that has a consequence in numbers.
- **A noun's gates are partitioned into populations**, stored beside the sentence. A group of two is the claim
  that those two read one set, and the gate checks it: their counts must have something in common, or the run is
  refused. `disjoint` is therefore derived rather than asserted -- a noun whose gates fall into more than one group
  is not one population -- which is what `O-097` asked for, and it costs a list of gate names rather than the sets
  themselves.
- **The unit is the group, not the noun**, because `file(s)` has two gates on the source walk and two elsewhere:
  one flag per noun cannot say that, and one sentence had no way to.
- **The check refused the first partition written under it.** `volume(s)` was written as one group of two; the gate
  answered `14 and 18 volume(s)` in one population -- two directories are not two readings of one set.
- **A population the record declares one that disagrees is refused on both doors.** It is the only refusal that is
  a fact about the corpus rather than about the record being unfinished, so `--write` refuses it too: a document
  cannot be brought up to date while the tree it describes holds two counts for one set.
- **Two of the nine sentences were already false, in opposite directions** (finding 617): `addendum(s)` claimed a
  shared reader (`populationsOf` in `progress-volumes.mjs`) that `check-open-list` does not import, and `round(s)`
  denied the forcing it had just described. Both conclusions were right; the census could not tell which half of a
  sentence was which, and now the half it can check is not in the sentence.
- **What is still promised only by a person.** The `relation` says *why* two gates read one set and what the sets
  that are not shared are. That is prose, and the next sentence to go wrong will be found by reading.
- **What is not claimed.** A partition holds gate names, not members: nothing here holds thirty-odd thousand row breaks, so a
  relation about *which* files are in a set is still prose.


### A judgement belongs to a noun, and the vocabulary belongs to the tree (v3.128)

- **A rule about the partition was applied to the sentence.** A judgement was keyed by the noun **and its gates**,
  and the argument for the key -- a partition drawn around four gates says nothing about a fifth -- is about the
  partition. A sentence says why two gates share a word, and a fifth gate joining does not make that false.
  `check-ci-budget` prints `N round(s)` only while the ledger is behind, so the noun's gate set moved **69 -> 70 ->
  69** inside one round and the sentence was retyped at each move (finding 618).
- **The key is the noun**, and a judgement still refuses to carry over between nouns: `row(s)` and `file(s)` are
  different populations and their sentences are not interchangeable.
- **The judgements are a list of their own.** `nouns` and `shared` both derive from the census, so a judgement on
  either is deleted by the first `--write` in which its noun is silent. `budget(s)` is the case: printed only while
  a ceiling is widened, absent from most rounds. The list is copied rather than recomputed, and a judgement for a
  noun this run did not print is kept and named.
- **The gates come from the census, not from the record.** `partitionProblems(judgement, gates)` takes the set this
  run found, and `stateOf(census, judgements, noun)` returns the gates, the record and `declared` together. Six
  readers had each been asking the partition for the gates and being answered out of `judgement.gates`, so every one
  of them compared the record with itself -- a half that was invisible from finding 616 to here.
- **The refusal names the gate rather than the key**: `round(s) (check-ci-budget is in no population)`. That is the
  answer to the risk `O-099` recorded -- a sentence about four gates cannot silently cover a fifth, because the
  fifth is refused.
- **A mutation has to land on an assertion.** The four this round: the unplaced-gate rule removed (1 red -- the
  sentence survives but the run does not say what it could not place, which is not a repair), the record read from
  the derived vocabulary (8), the record read from `shared` (1), and `--write` dropping a judgement whose noun the
  run did not print (1).
- **What is still promised only by a person.** A sentence already written, and whether its wording still describes
  the partition the noun has grown. A new gate is refused; a stale sentence is not.

### A ceiling holds the bounds inside it, and the seconds no step spends (v3.129)

- **A ceiling sized from a day cannot hold bounds sized from a composite of days.** Each step's bound is twice the
  slowest reading of *that step*, taken from whichever day had it, so the largest day the bounds allow is their sum.
  `batteries` held **83** minutes of bounds in a **34**-minute ceiling, and the day its own bounds describe is
  **41.5** minutes -- 1.22x the number meant to hold it (finding 619).
- **The two cannot-fire shapes are not symmetric.** A bound that cannot fire leaves nothing behind it and the
  verdict names the job. A ceiling that cannot fire has every step's bound behind it, and each names its step -- so
  the ceiling is the one number in a job whose job is not to name anything: a backstop for a bound that did not
  fire. The price of the wider number is wall clock, not a verdict.
- **One comparison, two terms, a stated winner**: `max(2 x the slowest day, the bounds inside the job + 2 x the
  seconds no step spends)`. The day term survives for the jobs whose steps carry no bound at all.
- **The overhead is measured, not stated.** `measure-ci-baseline.mjs` writes each job's own wall clock (`total`)
  beside its steps; what no step accounts for is the difference, doubled like every bound because a runner twice as
  slow sets up twice as slowly. A recording without it is refused rather than defaulted -- a margin nobody measured
  is a margin nobody checked. Measured: **3-8** s per job.
- **`R5` is deleted, not kept beside it.** `bound + prefix` is at most the sum of the bounds, so a ceiling that holds
  the sum holds every deadline; two sentences for one defect is how a reader learns to trust neither. What `R5`
  printed was a weaker diagnosis of the same tree.
- **A job with no ceiling is held to GitHub's six hours**, because that is the number it will die at, and a silent
  rule is how a ceiling that cannot hold its bounds goes unnoticed.
- **A mutation has to land on an assertion.** The four this round: the overhead dropped (4 reds), the day term alone
  -- `R12` restored (11), a recording with no `total` accepted (1), the inherited bounds counted (8).

### A sentence may state a count only if a gate printed it (v3.130)

- **A count in prose is a count in the record.** `scripts/unit-nouns.mjs` keeps the counts out of the inventory
  because they move every round; a relation that states one had none of that argument's protection, because nothing
  compared it with anything. `comment(s)`'s sentence said the smaller corpus was **4.7 per cent** of the larger
  while the two gates printed **1,252** and **25,855**, whose ratio is **4.842** -- for 4.7 to hold, the numerator
  would have to be 1,215 or the denominator 26,638 (finding 620).
- **Five of the nine relations state a figure, eight figures in all, and one of them was wrong.** The other four
  quoted counts the gates print; they are claims the run now checks.
- **The refusal names the figure and the counts**: `comment(s) states 4.7 and the counts under it are 25,855 and
  1,252`. A message that said "a relation states a number" would send a person looking for which.
- **Both doors refuse it.** `--write` copies the sentences forward verbatim, so the one door meant to leave the
  record truthful would otherwise rewrite a false sentence into it.
- **A numeral glued to a letter, a hyphen, a dot or an underscore is a name, not a count**: `L4`,
  `check-l4-status`, `v3.129`. The rule is lexical rather than a list of exemptions, because a list of names is a
  list to keep equal to the corpus. Removing the glue test reddens the shipped tree on `row(s) states 4`.
- **A label lifted out of a gate's line is not a label.** Behind the nineteen single-gate populations sit **20**
  uses; the words after the noun are empty in **8** and are half a parenthesis in **2** (`(21676 line`), against
  **6,047** characters of the gates' own lines. The label stays in the relation, which already names every
  population of eight nouns out of nine and in the order the census prints them.
- **A mutation has to land on an assertion.** The five this round: `figuresOf` blinded (4 reds), the glue test
  removed (2), the run's refusal dropped (1), `--write`'s refusal dropped (1), only the first unprinted figure
  reported (1).
- **What is not refused**: a ceiling far *above* its need, when the job has no bounds inside it -- narrowing it
  would refuse a slow day and widening it only costs minutes, so there is no number to prefer.

### A size in the live list carries the round that took it (v3.131)

- **A figure whose unit a commit can take again -- `bytes`, `KB`, `MB`, `lines` -- says when it was
  taken, or is this tree's figure at this commit.** `O-019` argued that `docs/acceptance.md` has grown
  too large to keep growing and quoted **96 KB**; the file was **165,067 bytes at v3.130**, so the
  entry that argues a document is too big was the entry quoting a size too small (finding 621).
  Nothing read the sentence for nineteen rounds, because the guard that owns the list reads an
  entry's state -- open, closed, by which authority -- and never its numbers.
- **The escape is a date, not the current size.** The file grows in most rounds, so a rule demanding
  this commit's size would be red on the round after every round that wrote one, and a rule that is
  always red is one every reader learns to skip. `at v3.131` makes a measurement a record, and a
  record does not age.
- **The units are the ones a commit can take again.** `439 s` and `84 minutes` measure a run that is
  over; no gate can take them, and a rule about them could be satisfied only by guessing. What a
  guard may demand is bounded by what it can measure.
- **Two refusals, because there are two repairs.** A sentence that names a file of this tree is told
  the size the file has; a sentence that names nothing is told to name the round that took it.
- **A quotation is not the list's claim.** `O-101` could not report `O-019`'s 96 KB without quoting
  it, and a rule that refused the quotation would refuse the report.
- **The lead-in is read with the entries.** The paragraph above the bullets held `65,544 of 98,927
  bytes`, which is the same count-in-prose the entries are refused for.
- **Only the live list.** A record is frozen and a closure is history: their numbers were measured at
  the round that wrote them, and demanding dates of them would be demanding edits of the record.
- **The rounding is what the figure promises.** A stated size matches within half a unit in its last
  place: `161.2 KB` is 165,067 bytes, and `96 KB` is not.
- **A mutation has to land on an assertion.** The eleven this round: dated-always (8 reds),
  dated-never (4), quotations read (1), a sentence end without mark-up (1), exact match only (2), no
  sentence guard (1), the lead-in unread (1), every kind read (1), an empty text one line long (1), a
  wrapped figure kept wrapped (1), a length compared in bytes (1) -- **22 reds**.

### The floor belongs to the job, and a prefix is what every job shares (v3.132)

- **A step's bound is for that step; the cold runner is not.** The floor was asked of every
  bounded step on the argument that a measurement cannot see a cold package index or a missed
  cache. A runner is cold once. Four setup steps bounded at three minutes each do not describe
  four cold runners -- they describe one, and three guesses -- and `batteries` paid for sixteen of
  them (**48** of its **84** minutes) against **165 s** of work (finding 622).
- **The prefix is derived, not declared.** It is the leading run of steps every job of the
  workflow shares, **name and command both**. A step only one job runs is that job's work whatever
  its name says; a step all eight run identically is what a runner costs. A workflow of one job has
  no prefix, because there is nothing for its steps to be common with.
- **One allowance per job.** `PREFIX_MINUTES` is the floor spent once: a prefix step declares no
  `timeout-minutes` of its own, and one number answers for the whole prefix. A prefix step that
  declares one is refused, because it is the same three minutes stated again, once per step.
- **A work step is bounded by twice its own day.** The floor is no longer asked of a work step; the
  multiple is. A two-minute bound on a 46-second step is accepted, and a one-minute bound on the
  same step is refused for being under the multiple.
- **The ceiling holds the allowance.** `R13`'s `bounds` term is the step bounds **plus** the
  prefix's one allowance: a ceiling that holds every bound and not the allowance fires before the
  number it granted.
- **A narrowing is `R13`'s question, not a demand for a re-measurement.** The refusal of every
  narrower ceiling was deleted, because twice the slowest day this repository has met plus twice the
  seconds no step spends is the number it was standing in for, and `R12` asks it with its own
  sentence. Every narrowing is printed beside every widening.
- **A job promise names the steps that carry a bound.** A never-run job's promise is about the
  bounds the first run will enforce; the prefix has none to promise.
- **What refuses a cold day.** The allowance (once per job), `R12`'s twice-the-day term and `R13`'s
  sum. A work step that is genuinely cache-sensitive argues a larger bound, which the gate permits
  and `R10` checks against the slowest reading of the same command anywhere.
- **A mutation has to land on an assertion.** The nine this round: the prefix always empty (4
  reds), matched by name and not by command (7), a prefix in a workflow of one job (33), the
  allowance growing with the prefix (3), a prefix step allowed its own bound (2), the ceiling not
  holding the allowance (1), a job promise naming the prefix steps (4), the summary hiding the
  allowance (1), and the narrower-ceiling refusal restored (3) -- **58 reds**.

### A count that can be zero prints zero (v3.133)

- **A sentence a census reads is a number and a noun, in that order.** `check-ci-budget` states how
  far the ledger's newest row sits from the newest round. That is a distance, and a distance can be
  zero; `0 round(s) before \`v3.132\`` and `, in the newest round` say the same thing, and only the
  first is a sentence the census can read (finding 623).
- **Prose that is better is still not a measurement.** The phrase that was removed read better than
  the one that replaced it. It survived a round for exactly that reason, and it cost a tree the next
  time the ledger caught up -- which is the trade every count in this campaign has taken the other
  way: a fact a reader can use *and* a gate can count beats a fact a reader can use.
- **A population's member must print the noun in every state a green run reaches.** The census holds
  a gate to what it prints under `round(s)`; a gate that prints the noun only while the ledger is
  behind is a member in one round and a stranger in the next, and the census is right to refuse both
  times. The repair is in the sentence, not in the census.
- **The states that print nothing are states with no row to place.** No sections, no round headings,
  and a row whose home is not a round: `R7` refuses a log whose newest round carries no closing
  reading before this sentence is written, so a green run never reaches them, and `0 round(s)` is not
  printed about a row that does not exist.
- **This is finding 618 one level down.** Finding 618 keyed a judgement by the *set* of gates
  printing a noun, and that set moved; the repair keyed by noun. Here the set is stable and what moved
  was whether one member printed the noun at all -- the same question at a smaller scale, and the same
  answer: the number is the thing that has to be there.
- **A mutation has to land on an assertion.** The four this round: the prose branch restored (3
  reds), the distance always zero (1), the noun printed without its number (2), the round named as the
  one the row sits in rather than the newest (1) -- **7 reds**. The first reddens the census case as
  well as the two that read the sentence, which is the chain that made this a rule rather than a
  preference.

### The allowance is argued, and what it owes the history is a floor (v3.134)

- **The allowance is the one number in the budget no reading can derive.** `R4` sizes a step bound
  from the seconds that step spent; the allowance is a number for a state that has never been
  recorded -- a runner whose package index, cache and first compile are all cold. v3.132 moved it
  from each step to each job and left it at three minutes, and **`O-102` has said since then that
  nobody measured it**: every ceiling holds exactly one, and all 21 readings this repository holds
  are warm days (finding 624).
- **What the history owes an argued number is a floor it can refuse.** `R15` refuses an allowance
  under twice the slowest prefix any recording has timed whole -- the same multiple `R4` asks of a
  work step, for the same reason: a setup twice as slow as the slowest ever seen is refused for
  being slow rather than for hanging. Measured at v3.134: the slowest whole prefix is **14 s**
  (`backend`, run `45033355331`), so the three minutes are **12.9x** that, and the rule binds the
  day a prefix costs 90 seconds or more.
- **A row counts only when it measured every step of the prefix.** A history missing one setup step
  sums to less than the prefix cost, and a sum with a hole in it is the shape `jobDays` refuses one
  level up -- the number would be small, defensible and wrong (finding 624).
- **The summary prints the multiple beside the allowance**, because a reader of a green run should
  see how much of the three minutes is argument: `which is 12.9x the slowest prefix any recording
  holds (14 s in `backend` of run `45033355331`)`. A summary that printed only the number would
  make an argued value indistinguishable from a measured one.
- **What is not claimed.** That a cold prefix has been measured -- it has not, and `R15` is a lower
  bound rather than a derivation. The rule raises its own requirement the first time a slow prefix
  is recorded, which is exactly the day the argument would otherwise be wrong about, and until then
  the number is a claim whose size is visible.

### A clause owes an address, and the file owes an index (v3.134)

- **Every clause names something a reader can open**: a finding in the audit volumes, a table of
  falsifications, a workflow run, or a test file. The four are not decoration -- each one is the case
  the judgement was decided on -- and the rule exists because `O-019`'s own measurement said the
  opposite. v3.133 read the file with a heuristic that called a bullet carrying a finding number
  "provenance" and reported 125 rules against 92 recollections; the first clause it misread is
  `The two sentences in one entry (v3.63)`, whose **three bullets are all rules and all cite a
  finding** (finding 625). A judgement with no case is a preference, which is what finding 121
  refused in prose.
- **Every clause's heading names its round.** `(v3.62)` in a heading is what lets a reader ask what
  changed there and get an answer from the log; three clauses written before the log carried finding
  numbers were the ones with neither, and each now names the test file that drives it -- `publish.test.ts`
  for the base of a created branch, `check-open-list.test.ts` for the two sentences in one entry,
  `progress-volumes.test.ts` for the coverage row (finding 625).
- **The index is a projection of the headings, compared line by line.** One row per clause, the
  heading and its round, regenerated by `--write` and refused when a row is missing, extra, out of
  order, or says a heading the file no longer says. Line by line rather than by set, because an index
  holding every row in the wrong order is a different defect from one holding a row the file dropped.
- **The index carries no links.** A GitHub anchor is a slug this script would compute by guessing --
  punctuation deleted, Chinese kept, a space turned into a hyphen -- and a slug off by one character
  is a link that fails **silently**: the reader lands nowhere and concludes the file has no such
  section. That is the shape finding 621 refused when it refused to print a ratio nothing compared;
  a heading's own text cannot be wrong, because it is a copy checked by the gate that copies it.
- **The two `2.39`/`2.40` audit checklists are exempt**: they are a list of checks this file asks of
  an audit, not clauses of the log, and they carry a pass number where the log carries a round.
- **What is not claimed.** That the file is shorter. `O-019`'s complaint was **navigation**, not
  length: 2,100 lines is a legitimate size for 37 decisions, and a reader who wants to know what this
  file requires should not have to read it. The index is the repair, and the length is what it costs.

### A number that is not a count of the noun is declared separate (v3.135)

- **The census's unit is the population, and a distance is not a member of one.** `round(s)` is
  printed by four gates: two count `vX.YY` headings, `check-acceptance-shape` counts the distinct
  rounds its clause headings name, and `check-ci-budget` states **how far** the ledger's newest row
  sits from the newest round. The fourth is a measurement in rounds rather than a count of them, and
  the record had one word for both -- so the distance was written as `[["check-ci-budget"]]`, a
  population of one reader, which is the same shape as `check-workflow-language`'s six workflows and
  is a corpus (finding 626).
- **A declaration is a gate and the sentence that says what it measures.** `separate` is the third
  placement, beside a population of one and a population of two. It is refused unless the gate prints
  the noun, sits in no population, and carries a sentence -- because the two questions, *which number
  is not a count* and *what it measures instead*, are one question, and a schema that answered only
  the first would leave a reader holding a zero with no unit.
- **A declaration's figure must be one that gate printed.** The noun's relation is checked against
  every count the noun is printed with; a declaration is checked against its own gate's counts alone,
  because the number beside it is that gate's number. `check-ci-budget`'s sentence may state the `0`
  it prints and may not borrow the `50` that `check-progress-volumes` prints.
- **The summary accounts for every placement, not only for the populations.** A run prints
  `27 placement(s) of those nouns: 6 in populations two or more gates read, 20 in populations of one
  gate, 1 declared separate`, where the old clause stopped at `3 population(s)` -- a number that could
  not be told apart from a record of six placements or of twenty-seven (finding 626). The cases that
  hold it are `unit-nouns.test.ts`'s census case and the four that drive a declaration through the
  gate.
- **What is not claimed.** That a declaration is checked by a number. The sentence is a judgement and
  stays one; what a run holds is that the gate prints the noun, that no other gate's number is filed
  under it, and that the sentence states no figure its gate did not print.

### A coincidence says which of three things it is (v3.136)

- **An equal number under one noun is one of three facts, and the line printed two.** Two gates print
  `8 row(s)`; the record either holds them in one population (the equality is a rule), places them in
  populations of their own (the equality is a **size**), or has not placed one of them (the equality
  is the only evidence that they might be one set). The census's marker said `inside a population` and
  `across two`, so `8 row(s)` -- two tables the record has already declared apart, on a line whose own
  sentence says the two tables are four tables and one word -- was printed in the same words as an
  equality nobody had examined (finding 627).
- **A gate declared separate is a gate that has been placed.** Its number is not a count of the noun,
  so an equality it takes part in cannot be a shared set; the third placement counts as an answer, not
  as silence.
- **The three counts print whenever any coincidence exists, zeros included.** `1 where declared
  populations keep them apart, 0 where no population places them` is what keeps a coincidence from
  leaving the line by deleting a clause: `22 reading(s)` in two gates at v3.134 was `23` and `22` at
  v3.135, and the sentence that said the two agreed was simply absent rather than counted as lost.
- **The marker speaks only for what the numbers line has not already said.** A coincidence a declared
  population holds needs no marker -- the numbers line has printed `one population at 8, and the count
  agrees` -- and the two markers that remain are distinct sentences, because a warning repeated after
  its own proof is a warning a reader learns to skip.
- **What is not claimed.** That the census can refuse a coincidence that goes out. A size is not a
  claim, so there is nothing to violate; what a run owes the reader is that the class is always named,
  so the reader comparing two logs sees a number move rather than a sentence vanish.

### A bound's comment names the reading that last moved it (v3.136)

- **A bound is sized from a reading, and the number and its account live in the same place.** The
  `lint` step carried `timeout-minutes: 17` and a comment whose last paragraph said `16 from v3.124`:
  the 17 went in at v3.126, the arithmetic was in an audit volume, and the place a maintainer reads
  before changing the number named a smaller one. A reader checking the comment would have checked a
  different round (finding 628).
- **Six seconds of margin is not a margin.** The same 17 was set against a 507 s reading, where twice
  is 1,014 s and the bound was 1,020 s. Two rounds later a 521 s run put it under the multiple by
  22 s, and `R12` refused. The paragraph four lines above the number is the finding that says not to
  do this -- *a bound at exactly twice a reading is a bound that fires on a 5% slower day* -- so the
  repair states its own arithmetic: 1,080 s, 2.07x the slowest reading, 38 s above the multiple, and
  names the trend and the trigger at which a minute stops being the answer (`O-108`).
- **A ceiling pays for the bounds it holds, so a bound that moves takes its ceiling with it.** The
  verify ceiling moves 39 -> 40 because the bounds add up to 2,160 s, plus the 180 s prefix
  allowance, plus 8 s of doubled overhead, is 2,348 s. The step's own bound and the job's ceiling are
  one piece of arithmetic written in two places, and `R13` is what holds them together.
- **What is not claimed.** That the readings are a distribution. They are two populations -- 307 and
  334 s against 501, 503, 507 and 521 -- and a bound sized at 2.07x of the slower one is sized
  against the wrong half of a bimodal step whose cheaper half is a build cache (`O-109`).

### A marker names the count it is about (v3.137)

- **One sentence per coincidence, and the sentence opens with its count.** A noun can carry two
  equalities at once -- `8 row(s)` inside one population and `9 row(s)` from two populations of their
  own -- and the marker spoke for the noun: `(a count two gates print agrees, and the record places
  them in different sets)` was true of the `9` and false of the `8` beside it, which the numbers line
  had already marked as `one population at 8, and the count agrees` (finding 629).
- **A sentence is built from the coincidence it is printed for, not chosen for the noun.** The old
  form picked one sentence by precedence, and the argument that two classes could not co-occur -- an
  undeclared noun has no partition to place its gates, a declared one cannot leave a gate unplaced --
  was doing the work of a construction. A noun with three coincidences prints three sentences, in the
  order of the counts they name.
- **The class that needs no marker still gets none.** A coincidence a declared population holds is
  marked in the numbers line, and repeating it in the parenthesis would print a proof as a warning;
  what a reader has to act on is the sentence about a number nobody has placed.
- **What is not claimed.** That a sentence can be read without the numbers. The parenthesis names a
  count and does not restate what that count's line says: `at 9` is a pointer, not a summary.

### A snapshot is a claim about one tree, and the reader that can refuse it re-derives it (v3.137)

- **A write cannot know that it is the round's last act.** `measure-doc-counts --write-doc` measures
  the suite as it stands and writes what it found; whether the tree changes afterwards is a fact about
  the future. v3.132 took its snapshot with eight of nine new cases written and published **6,843**
  tests against a tree that ended at **6,844**; v3.131 wrote the row before `git add` and published
  **672** tracked files against the checkout's **675** (finding 630).
- **What can be checked is not the writer's timing but the reader's tree.** `measure-doc-counts
  --check` re-derives the same three scopes -- by spawning the suite, or from the coverage run's
  reports with `--from` -- and compares them with the golden. That reader is step **6** of
  `verify:local` and the step after `test:coverage` in the workflow, so the pipeline reads the tree
  after every edit a round makes.
- **`docs:check` is not that reader.** It compares the document with the golden and never spawns the
  suite, so its green says the two files agree and says nothing about the tree. A snapshot taken early
  is green locally and red at the counts step, and that ordering -- write whenever, read after the
  last edit -- is the discipline, not the writer's clock.
- **What is not claimed.** That a violation is refused at the moment of writing. The refusal is at the
  step that re-derives, and the evidence it needs -- a suite that runs -- is what a writer cannot take
  twice without measuring the tree it is still changing.

### A multiple is printed with the spread of the series it was sized from (v3.138)

- **A bound is twice the slowest reading of its command, so the multiple is a claim about one
  day.** `2.0x` on its own reads as the tightest bound the rule allows; the same `2.0x` against a command
  whose readings run from **16 s** to **888 s** is a bound sized from a tail, and the tail is what
  the `backend` job's ceiling pays for. The gate prints the slowest reading it divided by, and now
  prints the range beside it (`O-109`, finding 631).
- **The window of the spread is the command, not the job and not the workflow.** `R10` keys its
  series by the command, and the sentence's range is read from the same function that produces
  the denominator: a second account of "which readings belong to this command" is how the multiple
  and its explanation would come to be about different sets.
- **Two bounds for two cache states is not an available repair.** A step carries one
  `timeout-minutes`, and a bound that fit only the warm state would refuse the cold day for being
  slow -- the failure the multiple exists to prevent. The dispersion is therefore evidence printed
  rather than structure added, and the second half of `O-109`'s question is answered by the
  workflow's own shape rather than by a preference.
- **One reading is printed as `read once`, and equal readings as `every reading ... is the same`.**
  A range from a number to itself is a sentence that looks like evidence and carries none, and a
  bound argued from a single measurement is a different claim from one argued from a series.
- **What is not claimed.** That a range makes a multiple interpretable. It says the multiple is
  against an extreme of a series that wide; whether the next reading lands inside it is what the
  next recording answers, and `R12`'s rule is unchanged.

### A claim about now sits under one round (v3.138)

- **`current` is a claim about *this* tree, and a corpus has one newest round.** So there is one
  place in the documents where the claim can be true: the guard refuses a row marked
  `(as of this commit)` that sits under an older round, names both rounds, and prints the repair
  -- date the row, never renumber it (`O-111`, finding 632).
- **A round is compared as a number.** `v3.9` is older than `v3.10`, and the corpus spans two
  major series (`v2.12` and `v3.137`); a string comparison would make the older of two rounds the
  newer and refuse the row that is actually current.
- **A row under no round heading is left to the rule that holds it to the measurement.** The index
  file's tables describe the tree rather than a round, rule 3 already holds them to the snapshot,
  and the claim this rule is about is two **rounds** each saying "now". A heading that names no
  round (`## Repository`, `## Open`) therefore leaves its rows unattributed rather than giving
  them a round called `Repository`.
- **The repair is available in every state, and it is never a new number.** Dating the row is what
  stops rule 3 applying to it, because a dated record is supposed to differ from today; renumbering
  it to the live count would contradict the round's own `new tests` row.
- **What is not claimed.** That this makes the snapshot current. It refuses a contradiction inside
  the documents -- two rounds both saying "now" -- and says nothing about whether the snapshot
  matches the tree, which is `O-110` and is the counts step's question.

### A bound is printed at both ends of the series it was sized from (v3.139)

- **A bound is sized from the worst day a command has had, so on the best day it is pure
  headroom.** The gate prints both ends: the tightest bound against the slowest reading it divides
  by, and the bound that stands furthest above the fastest reading of its own command. One end tells
  a reader whether the bound can fire; the other tells them where the `246 min` of bounds went
  (`O-113`, finding 633).
- **The headroom is seconds, not a multiple.** `bound / fastest` does not exist for the four bounds
  whose command has been read at **0 s**, and a summary that divided would print `Infinity` there.
  Seconds subtract, so the number exists for every pair and it is in the same unit as the total it
  explains.
- **The two instruments are combined in the direction the question asks.** `R10`'s denominator is
  the worse of the recording and the slowest reading; the headroom is the better of the recording
  and the fastest reading, and the history wins a tie because it names a run a reader can open.
- **One bound may hold both ends, and the sentence says so.** Printing one step's name twice would
  read as two steps being compared; the shipped tree is that case, because the install command's
  28 readings span **16 s** to **888 s** and its 30-minute bound is tight at one end and `1,784 s`
  generous at the other.
- **What is not claimed.** That either clause describes a normal day. Both are extremes, and the
  install command's median of **21 s** -- `86x` under its bound -- is printed by nothing (`O-116`).

### A green line names the two sides it joined (v3.139)

- **A comparison between two files cannot see that both are wrong.** `check-doc-counts` joins the
  published counts to a snapshot and never spawns the suite, so a snapshot and the rows that quote it
  can be stale together: measured at v3.137, one test off, its exit **0** against exit **1** from the
  reader that re-derives (`O-110`, finding 634).
- **The repair is the sentence, not a second verdict.** Reading a report when one happens to be
  present would make the gate's meaning depend on whether another command was run -- green because
  the counts agree, or green because nobody measured -- so the green line instead names the file it
  read, says it is a snapshot rather than a run, says what the gate does not do, and names the
  command that re-derives it.
- **Handed-in counts are a different comparison and get a different sentence.** `--measured` is how
  the suite drives the guard; no file is opened, and a clause that called it a snapshot would
  describe a read that did not happen. Two constants rather than one string with a hole in it.
- **What is not claimed.** That the snapshot is current. This clause stops a green being misread;
  the step that can refuse a stale snapshot is `measure-doc-counts --check`, which spawns the suite
  and is therefore step 6 of `verify:local` rather than part of `docs:check`.

### A date is not in the future of the round it is quoted in (v3.139)

- **A round cannot record a measurement from a round that has not been written.** `(at v3.200)`
  under `## v3.138` is impossible, and the guard refuses it, naming both tokens (finding 635,
  `O-115`). The corpus's **230** dated rows are the population the rule is written over: **227**
  sit under a round and **3** outside every heading.
- **A dated row outside every heading is compared with the newest round in the corpus.** The index
  file's tables describe the tree rather than a round, and there is no heading to be out of order
  with -- so the newest round that publishes a count is the only token the date can be measured
  against.
- **The pair is compared as two numbers.** `v3.9` is older than `v3.10`, and a string comparison
  would pass the impossible row and refuse the correct record; the predicate that decides it is
  named once, because rule 3c asks it twice.
- **A date is read in one shape, and a row that dates itself any other way is not read.** The marker
  is `(at vX.YY)`; `at v3.54 it was 248 s` inside a claim is prose about a comparison rather than a
  marker on a record, and 27 table rows say it that way.
- **What is not claimed.** That the date is *true*. The corpus holds no independent account of what
  the named round measured -- 227 of the 228 dated rows that carry a count are that round's own
  publication -- so provenance in the snapshot is what would close it (`O-117`).

### A bound is printed with the day its command usually has (v3.140)

- **Two ends of a series do not say what the middle is.** The tightest bound is `2.0x` the slowest
  reading of its command and `1,784 s` above the fastest, and its 31 readings have a median of
  **21 s**: the bound is `86x` the day that command usually has. A reader given the ends alone can
  compute neither, so the middle is printed with the multiple it implies (`O-116`, finding 636).
- **The middle and the ends come from one reader.** `readingsOfCommand` returns the fastest, the
  slowest and the middle of the same set of readings, so the denominator `R10` refuses against and
  the number printed beside it cannot disagree about which readings belong to the command. A probe
  recomputes the median from the same rows and finds **0** of 44 commands inconsistent.
- **An even series prints the interval, and the multiple divides by its midpoint.** `between 20 s and
  21 s` rather than `20.5 s`, because 20.5 is a number no run spent; equal middle readings print as
  one number, because a range from a number to itself is the shape the every-reading-is-the-same
  branch refuses. The clause has three shapes and the shipped tree printed all three inside one
  round: 29 readings (`at 21 s`, `86x`), 30 (`between 20 s and 21 s`, `88x`) and 31 (`at 21 s`,
  `86x`). A branch whose condition is the length of a series is only known to be reachable by taking
  a recording on each side of the boundary, which is what the round did.
- **A middle of 0 s prints no multiple, and says so.** Six of the 44 commands are read at 0 s, and
  `bound / 0` is the `Infinity` the record refuses elsewhere. A clause that stopped at the middle
  would read as a division that came back blank.
- **What is not claimed.** That the middle describes a typical *state* rather than a typical day.
  The series mixes the tree's growth with the runner's variance, and which of the two a median
  measures is `O-114`'s question. Nor that every bound has one: only the tightest bound's command is
  printed, which is `O-118`.

### A noun may leave the vocabulary with a sentence saying when it can be silent (v3.140)

- **A noun a conditional sentence prints enters and leaves with the tree.** `check-ci-budget` prints
  `budget(s)` only in a round that widened a bound, so a round where nothing moved derives a smaller
  vocabulary -- and a writer that deleted the line left the next round to put it back, with nothing
  said in between (`O-112`, finding 637).
- **The repair is a sentence, not a list of permitted nouns.** Nothing derives a list of nouns a gate
  *may* print, and a hand-kept one would need its own reader to stay true. The judgement list carries
  a `silence` sentence per noun instead, saying why a round can print none.
- **Both doors refuse the same state.** A green run refuses a noun that vanished with no sentence;
  `--write` refuses it before writing anything; and a noun coming back with a sentence is reported as
  `printed again` rather than `new`, so the round that answers a question is not asked to answer it
  again.
- **The green line counts what the record keeps.** A noun with a sentence and no line this run is
  named on the summary, because a reader would otherwise see a vocabulary smaller than the document
  with no account of the difference.
- **A silence sentence is held to the figures a relation is held to.** A figure in one must be a
  count a gate printed under that noun, and the refusal names the field, because a noun can carry two
  sentences (finding 638).
- **What is not claimed.** That the sentence is still true. Nothing asks whether the branch has been
  deleted or the gate still exists, which is `O-119`.

### A population of middles is printed as its ends, and the class that has none is counted (v3.141)

- **A figure that follows a superlative moves when an unrelated member moves.** v3.140 printed the
  middle of the tightest bound's command, so which bound had a typical day was decided by which bound
  happened to be tight. The shipped tree separates the two questions: the bound nearest a bad day is
  `backend / Install a backend this repository did not write` at `2.0x` (1800 s over 888 s) and the
  bound nearest a usual day is `batteries-heavy / Backend-support battery` at `2.4x` (900 s over
  382 s) (`O-118`, finding 639).
- **Thirty-six middles in a line of twenty clauses is a table, so the population is printed as its two
  extremes.** The least multiple any bound makes over its own command's middle is printed with the
  bound that makes it, the greatest is printed beside it, and both are an extreme of one set rather
  than a choice. The ends carry different precisions because at `86x` a decimal is noise and at `2.4x`
  it is the difference between two bounds.
- **A bound with no multiple is counted rather than dropped.** Two of the thirty-eight bounds divide by
  a middle of `0 s`, where `bound / 0` is the `Infinity` this record refuses; a range over thirty-six
  bounds that said nothing about the other two would describe a population the line above had already
  counted.
- **A range of one end prints one number.** `from 2.4x to 2.4x` is a range from a number to itself,
  which is the shape the every-reading-is-the-same branch refuses one level down, so the single-end
  branch is written out and the case pins it.
- **What is not claimed.** That a reader who wants one bound's middle is served. The individual
  figures are derivable from `golden-master/ci-readings.json` and printed by nothing, which is `O-120`.

### The history's range carries the floor a second reading of one tree measures (v3.141)

- **A range over thirty-one trees answers two questions at once and separates neither.** `pnpm lint`
  runs a build, so its `221 s` reading measured a smaller suite than today's; the same step also moved
  `141 s` between two runs of one tree (`O-114`, finding 640).
- **The floor is taken, not argued.** Run `45351350110` was re-run and both attempts were recorded: the
  widest difference on any step is **151 s** (`batteries-heavy / Type-miss probe battery`, 356 s ->
  507 s), **28 of the 83 steps came back identical**, the median difference is **1 s**, and the sum of
  the absolute differences is **1,136 s**. The gate prints the widest one, names both attempts, and
  says what it is for.
- **Every pair of one tree is compared, not the neighbouring ones.** With one tree read three times the
  widest difference is between the first and the third, so a rule that compared neighbours would
  answer a question about append order. A step only one of the two readings timed has no difference to
  take.
- **An unmeasured floor is not a floor of zero.** `noiseFloorOf` returns `null` when no two readings
  share a tree, and the sentence then says in words that no tree has been read twice.
- **A duplicated reading is a second measurement of one tree.** It stays in the series `R10` divides by
  and in the middle, because a bound has to survive every measurement of it, and it is printed as the
  floor rather than counted as another tree.
- **A run id is not a measurement.** A re-run is attempt 2 of one run id, so a reading's identity is
  `(run, attempt)`: the reader refuses one attempt twice and refuses an attempt that is not a positive
  integer, the merge replaces one attempt and keeps the other, `R10`'s two directions compare the pair,
  and the recorder takes `--attempt <n>` and asks the API for `filter=all` only for that call. An
  absent `attempt` is `1`, which is what every recording written before the field was, so the thirty-one
  readings already in the file are unchanged (finding 641).
- **What is not claimed.** That one pair says what the machine does. `151 s` is one afternoon, and
  every bound in the workflow is still sized without it, which is `O-121`. Nor that the recorder
  prevents an attempt older than the recording from being written, which is `O-122`.

### A round's span ends where that round's own count ends (v3.142)

- **A round states its own size twice, and both statements are read.** The three suite rows say what
  the suite holds; the `new tests` row's span (`6,921 -> 6,946, +25`) says what it held before and
  after. The second was outside every rule, because it matches none of the count shapes and its label
  names no scope. It is the only place a round's own count appears twice, which is what makes a date
  checkable (finding 642).
- **The population is measured, and so is the disagreement.** **105** `new tests` rows, **74** spans,
  **67** of them stating a delta -- and all 67 hold, which is the expected result and still worth a
  reader, since a delta typed by hand is a subtraction somebody did in their head. **71** spans end
  where the round's own count ends (**70** in `core`, **1** in `repo`), **2** count one file, **31**
  publish no before-count, and **1** sits under no round.
- **The word "own" is the rule.** A round's section quotes other rounds' rows as records, so only two
  spellings count as this round's: `(as of this commit)` under it, and `(at vN)` where N is the round
  it sits under. A row that says neither is a number quoted from somewhere, and taking it as the
  round's own would let a copied record decide whether the round's span is true.
- **A span with a test file named before it is that file's, and it is counted not read.** `(18 -> 30)`
  beside `site-proofs.test.ts` counts that file; the position is what separates it, because a row
  describing its delta names test files all the time and those come after the span.
- **A shape the reader does not know is refused, not passed.** An arrow it cannot read as a span is
  rule 4's defect one unit over: a row written in an unknown shape is indistinguishable from a row
  with no count, and the arrow is the evidence that a span was meant.
- **What is not claimed.** That a span says which suite it is about: 70 of 72 are `core` and one is
  `repo`, and the corpus states it nowhere, which is `O-123`. Nor that a delta with no before-count
  can be checked, which is `O-124`; nor that the rule can say which of two contradicting numbers is
  the record, which is `O-125`.

### A mark has one reader, whichever way it is spelled (v3.142)

- **A date written as code is the same statement rendered.** volume-17 writes ``(at `v3.102`)``
  fifteen times across five rounds, and a pattern demanding the plain spelling read those rows as
  undated: rule 3c could not refuse a future date among them, and the round's own count could not be
  recognised, so five spans had nothing to compare with (finding 644).
- **One pattern with optional backticks, not a second pattern.** A second pattern is a second reader
  of one mark, and two readers of one mark is how this round's first defect -- a shape nobody had
  thought of as a count -- came about.
- **The measurement says the widening worked.** Spans with no count to compare against fell from
  **6** to **1**, and the one that remains sits under no round at all; the five that arrived end where
  their rounds say.

### A bound's headroom is measured in the movement one tree has already shown (v3.143)

- **A multiple of two is a claim about the tree, and the machine is a second term.** `R10` demands
  twice the slowest day. Two readings of one tree differ by up to **151 s** and by **42%** on `lint`,
  so the multiple is partly a statement about the runner -- and the quantity that separates the two is
  the headroom expressed in the movement the step itself has shown, not in seconds.
- **The refusal is impossible, and the code says so.** Both readings of the pair are readings of one
  command, so `movement = |a - b| <= max(a, b) <= slowest`; `bound >= 2 x slowest` therefore makes
  `headroom >= slowest >= movement`. A rule refusing a headroom narrower than the movement could
  never fire on a tree whose bounds `R10` holds, so none was added -- a rule that refuses nothing is
  the shape every reader learns to skip (finding 645).
- **The population is measured, and so is what it cannot divide.** **38** bounds carry their own
  timeout, **38** have a second reading of their own tree, **8** did not move at all, **0** have no
  movement to measure. The narrowest margin is `sensitivity / Install the shells the suite
  cross-checks against`, **222 s** above its slowest day against **99 s** of movement -- `2.2x`; the
  widest is the same command in `backend`, **912 s** against **4 s**.
- **The sentence no longer calls the difference variance.** The two steps that move most are the two
  installs, **9.9x** (109 s then 10 s) and **1.6x** (23 s then 9 s), which is a package store hit
  against a miss -- the tree's state and not the runner's speed -- and six steps came back identical.
  It says "the runner's variance and the cache's state together", which is what the pair measures.
- **One pair is a floor, not an estimate.** The second half of `O-121` is answered no: the figure is
  printed as the widest difference one pair has shown, with the pair named, and it rises the first
  time a second tree is read twice.
- **Not claimed.** That a bound sized in one mode of a bimodal step covers the other, which is
  `O-126`; and that any of the 38 bounds is near its own noise -- the narrowest has two movements to
  spare.

### A reading is named by its run and its attempt (v3.143)

- **A run id stopped naming one measurement at `v3.141`.** A re-run keeps the run id and increments
  `run_attempt`, so `run 100` is two measurements and a reader who opens it sees the latest. Six
  sentences printed the run: `R10`'s refusal, the tightest multiple, the widest headroom, the
  ceiling's slowest day, and the prefix allowance in both directions (finding 646).
- **The defect has four shapes.** A run printed where a reading belongs; a reader that builds the
  coordinate and drops the field (`readingsOfCommand`); a caller that rebuilds the object from two of
  its fields (the headroom's `fast`); and a tie rule that orders by half the coordinate (`jobDays`,
  `worstPrefixReading`), which leaves two equal days of one run with no order at all.
- **One function prints it.** `run N` for attempt 1, because that is what every reading written
  before the field existed was, and `run N attempt M` otherwise; the readers carry `attempt` in what
  they return, and every tie is decided by the whole pair.
- **The guard against noise is a case of its own.** 31 of the 35 rows in the history have no attempt
  at all, so a coordinate that always printed `attempt 1` would make the reader learn a word that
  means nothing; the case asserts `run 100:` and no `attempt 1`.
- **Not claimed.** That the defect is visible in today's output: the slowest reading of the only
  pair is attempt 2 of run `45351350110` (507 s) under a bound of 1080 s, so no sentence prints it.
  A latent defect is repaired where it is latent, not where a reading happens to fall.

### A measurement is written where it is the newest one (v3.144)

- **"Older" is a pair, because a re-run keeps the run id.** `--attempt 1` after `--attempt 2` was
  accepted, and it wrote a recording the history's tail is newer than: `R10` then refused the tree
  the recorder had just written, in a sentence naming the act the recorder had just been asked to take
  (finding 647).
- **A recording may only move forward, and that is arithmetic rather than policy.** `R10` compares the
  recording with the history's **tail**, which is a maximum over the file, so no write of
  `ci-baseline.json` alone can move it; the only way to remove a row is the hand edit both files
  refuse in the same words. An older attempt therefore cannot be the recording while the newer one is
  in the history.
- **The seconds are kept as a seed instead.** `--seed --attempt 1` of the recorded run appends the
  measurement to the history, where `R10`'s denominator reads it, and leaves the recording on the
  newest measurement of the tree. That pair is the one every bound's margin is measured against, and
  the history already held one: run `45351350110`, attempts 1 and 2, **356 s** then **507 s** on
  `batteries-heavy / Type-miss probe battery`.
- **A file that cannot say which day is the newest is not replaced.** Two shapes are refused -- a
  recording that does not parse, and one that parses into something naming no run -- each with the act
  that fixes it. The history beside it was already left alone and reported; the two files now behave
  alike.
- **One ordering, one name.** `orderOf` answers the two sorts, `R10` and the recorder's three
  refusals; `coordinateOf` prints the recorder's two report lines as well, so a recording of attempt 2
  says `from run … attempt 2` rather than `from run …`.
- **Not claimed.** That the recorder can withdraw a measurement: a red attempt recorded by mistake is
  replaced only by a newer one, and a step that expired spends exactly its bound, which makes `R4`
  demand the bound be doubled by the run that failed inside it -- `O-127`.

### Only a number the run measured is a reading (v3.145)

- **`R4`'s multiple needs a duration, and three shapes in the report are not one.** A step killed at
  its own `timeout-minutes` reports exactly that bound, so `R4` compared the bound with itself and
  advised doubling it -- which turns a hang into slack. A step stopped early reports a lower bound, and
  a step after a failure never ran at all (finding 648).
- **The recording is taken only from a run that succeeded.** A green run is one in which every step
  that ran succeeded, because GitHub computes the conclusion from the steps, so the recorder does not
  ask each step -- that branch could not fire. A red run's numbers may include a kill the report calls
  `failure`, indistinguishable from a genuine failure, and its later steps never started.
- **A seed is a day, not a description, so a red day is appended with the numbers that finished.**
  `failure` is kept -- a command that ran and returned non-zero spent that long -- and `cancelled`,
  `skipped` and a step whose report names no conclusion are dropped and named in the report, because
  "cannot say it finished" may not be read as "did". `R10`'s denominator is the worst day rather than
  the greenest one, which is the whole reason the two relations differ.
- **A number equal to its own bound is the bound read back.** A step that ends on its own ends *before*
  its bound, because the bound is when the runner kills it; the two shapes that produce the equality --
  a kill whose failure was allowed to pass, and a step finishing inside the last second of its
  allowance -- are one number apart in the report, so the recorder refuses with the act that fixes it
  (raise the bound by a minute so the number has room to move, or fix what hung).
- **The rule is not `>=`, and a borrowed number is not held to the target's bound.** A number above
  today's bound is a run measured before the bound was tightened, and the act that follows is `R4`'s;
  a borrow copies seconds from another job, whose kill -- or not -- happened under its own bound.
- **Not claimed.** That a red seed's kill can be told from a genuine failure: the report calls both
  `failure`, so a seed may append the bound that was in force that day -- `O-128`, whose route is
  reading `ci.yml` at the seed's commit.
- **Falsified by** 12 mutations, 17 reds, no survivor, measured on the green tree.

### A red day's number is read against the bound it enforced (v3.146)

- **`failure` is two shapes, and `R10` may divide by only one.** A command that ran to its end and returned
  non-zero spent a duration; a step the runner stopped at its own `timeout-minutes` spent that bound, and
  `R10`'s multiple would then ask for a bound twice the number the run was killed by. The report carries the
  same conclusion for both and no field separates them (finding 649).
- **The arithmetic of `O-127` needs the bound the runner was enforcing.** *A step that ends on its own ends
  before its bound, so a number at it is that bound* is an argument about **that day's** number. A seed's day
  is not today: `ci.yml` states today's bound, and widening or tightening a bound between the two days is the
  ordinary history of every bound in this file.
- **So a red seed costs one request, and the recorder reads that day's file.** `GET
  /contents/.github/workflows/ci.yml?ref=<head_sha>`, walked by the same line reader the gate uses on
  today's, and each `failure` step held to the bound the file states for it.
- **Three answers, and the third is a refusal rather than a guess.** At or above that day's bound: the
  number is the bound, and the step is dropped with a line naming `N` and *that day*. No bound of its own
  that day: the step is kept, because a job timeout **cancels** the running step and a cancelled step is
  already dropped -- no step bound can have stopped this one. A file that cannot be read, or a job that day
  does not have: the question is open, so the **seed is refused** rather than appended with a day whose slow
  steps are missing.
- **Keeping only `success` steps was refused, and it is the same argument.** A seed exists to keep a red
  day's numbers, because `R10`'s denominator is the worst day rather than the greenest one; dropping red
  days would delete the evidence the rule was written for, and would do it silently.
- **The request is made only where the question exists.** A green run holds no `failure` step, because
  GitHub computes a run's conclusion from its steps, so a seed of a green day costs what it always did. The
  price lands on the red days -- which are the days the rule is for.
- **The mirror image was reachable and is repaired.** `O-127`'s equality check held **seeds** to **today's**
  bound, and refused 720 s of a step today's workflow bounds at 12 minutes even when that day allowed 30.
  The check is the recording's alone now; a seed's version is the comparison above. Two relations, two
  bounds, one arithmetic.
- **Not claimed.** That a day whose `ci.yml` this reader cannot walk can be appended at all: it is refused as
  a whole, and the alternative -- a permissive second reader for that day -- would be a bound decided by a
  rule no gate enforces (`O-130`).
- **Falsified by** 10 mutations, 30 reds, no survivor, measured on the green tree.

### A reading is a number beside the command that spent it (v3.147)

- **`R10` divides a bound by the slowest reading of the command it bounds, so a reading is a pair.** The
  history stores the command with every number for exactly this reason, and the gate never reads it -- it only
  divides. The pair's correctness therefore rests on the recorder alone (finding 650).
- **Both paths took the two halves from different trees.** A seed took the number from that day's report and
  the command from **today's** `ci.yml`, by step **name**; a recording took the numbers from a run and the
  commands from **whatever was on disk**, never compared with the run's commit. A name is a label, and a label
  survives a change of the line under it.
- **The shipped history proves it rather than a hypothetical day.** Of **3,134** step rows, **3,132** carried
  the command their own commit's file states and **2** did not: runs `42131836805` and `42142175689` recorded
  the **unsharded** battery's 626 s and 633 s under `--shard 1/2`, giving shard 1 a slowest day of 633 s where
  the slowest day a shard 1 spent is 519 s. Both are corrected, and the file now reads **3,217 of 3,217** --
  the thirty-ninth reading brought its own 83 rows, all of them from the tree that ran.
- **One document, read at the run's commit, answers both questions.** `workflowOfThatDay` replaces a fetch that
  returned only bounds and was made only for a seed holding a stopped step; it is made for **every** seed and
  **every** recording.
- **A seed's step is asked three questions in order.** Placement (does that day's workflow have this job and
  this step name), command (does that name run the same command), bound (did that day's own bound stop a
  `failure`). The order is the rule: a number and a bound belonging to another command are not a pair to
  compare at all. A step that fails placement or the command is dropped with a line naming which fact it is.
- **A recording's disk is held to the tree that ran, in both directions.** A step the two trees have under two
  commands, a step only one of them has, and a job only the run has are all the same mistake -- the tree is
  not *at* the commit -- and all three refuse the recording before either file is written.
- **A `--borrow` is not drift.** The borrowed job exists only on disk by construction, and its seconds are
  another job's measurement of the same commands, which the entry states in `derived`.
- **The cost is two requests a round.** `v3.146` priced the request at the days holding a stopped step, which
  was the price of the bound question; the attribution question is asked of every step, so every seed pays it.
  A recording pays it once a round, against a run that costs ten minutes.
- **Not claimed at v3.147, and claimed from v3.148.** That a step with no `run:` can be told from the
  same step after its action's version changed: at v3.147 its identity in this file was its name
  (`step:<name>`), so a version bump was invisible to the comparison (`O-132`, closed at v3.148).
- **Falsified by** 10 mutations, 29 reds, no survivor, measured on the green tree.

### An action is identified by the action, not by the name of the step that uses it (v3.148)

- **`commandOf` decides which series `R10` divides by, and for a `uses:` step it named the step.** A step
  with a `run:` was keyed by its command from the beginning; a step with a `uses:` was keyed by
  `step:<name>`, so `actions/checkout@v3` and `actions/checkout@v4` -- two programs, one of which has
  replaced the other on every runner in the world at some point -- were one command. Two consequences, and
  the second is the one nobody would have noticed: an upgrade moved the program without moving the identity,
  and a **rename** lost the series, which is losing the slow day a bound is sized from.
- **The identity is `uses:<action@reference>`.** The version is which program ran; the name is a label, and a
  label survives a change of the line under it. The prefix rule now compares this identity too: its own
  docstring has said "name and command both" since it was written, while comparing the name and an empty
  string for every action step -- the one kind of step a workflow writes most often.
- **The shipped history is the evidence, and it says the defect was latent.** 994 of the history's 3,300
  rows named a step, across 40 readings on 39 trees, and the workflow at each row's own commit says every
  one of them ran the action today's tree states: **994 of 994**, so no reading in this repository was ever
  spent by another version. It is the shape `v3.146` met with `failure` steps and it is repaired for the
  same reason -- a rule that is right only because nothing has moved is a rule nobody has seen work.
- **The repair is a derivation, not a rewrite from memory.** `--relabel-actions` reads each row's own commit,
  rewrites only the rows whose stored command is a step name over a step the commit runs as an action, and
  refuses a row that contradicts its commit in either direction (another action, or a name where the commit
  runs a command). Measured on the shipped file: **994 of 3,300 rows rewritten, 39 trees read**; run again,
  **0 of 3,300**, byte for byte identical, which is what makes it safe to run against a file in git.
- **No bound moved, and that is the claim rather than a coincidence.** The action steps in this workflow are
  the prefix, `R14` forbids a prefix step a bound of its own, and no other `uses:` step carries one -- so
  `R10` divides by no action's series today, and the gate's whole summary is unchanged to the second: the
  same 36 bounds, the same multiples, the same middles. The identity is now true, which is the difference
  between a rule that works and a rule that is followed.
- **The recorder holds the tree on disk to the action version as well.** A run at a commit whose step used
  `actions/checkout@v3`, recorded against a tree at `@v4`, is drift: the step kept its name, its position and
  its inputs, so nothing else in this repository could have seen the difference.
- **Not claimed.** That an action's `with:` block is part of the identity: it is not, and the shipped
  workflow holds the pair this leaves pooled -- `backend / Check out` clones shallow and the other seven
  clone the full history, one series. The choice errs in `R10`'s direction, since pooling makes the
  denominator the slower of the two shapes. Nor is a local action (`uses: ./x`) separable from a change to
  its code: the workflow names a path and does not say what is behind it. Nothing here uses one.
- **Falsified by** 10 mutations, 32 reds, no survivor, measured on the green tree; and, for the seven new
  claims in the inventory (one exit, six throws; the exit is where the mode's clause lives), 7 mutant runs
  of which every one is credited -- 1 exit hollowed, 6 throws removed, 0 survivors.

### A day is refused for the steps it cannot place (v3.149)

- **A refusal is a fact about a place, not about a file.** `workflowOfThatDay` threw on the first sentence the
  reader produced, so a day whose *fourth* job held one unreadable line was unseedable in full -- and a seed's
  numbers are facts about one step each. The reader now returns the same sentences with the scope each one
  poisons: `file` (no `jobs:`, a step before any job, zero steps), `job` (an unknown or refused key at four
  spaces, a job `if:` that narrows, a `- ` with no `name:`), `step` (neither `run:` nor `uses:`, a `run:` block
  with no body, an `env:` entry with no name).
- **The floor is what makes a scope mean anything.** The reader walks two ways and both used to leave the lines
  they did not recognise alone, so "no refusal for this job" meant "the reader did not look". Measured on the
  shipped `ci.yml`: **38** steps declare a bound of their own, and moving one of those lines one space left made
  the reader report **37** and say **nothing**. A line inside the jobs block that no rule consumed is now
  refused, at a step's indent or above -- ten spaces and deeper is block body, and no bound can be written there.
- **A seed loses the steps, a recording loses the day.** A seed asks one question per number, and both halves of
  it are facts about that step's own lines, so a job this reader could not finish costs that job's steps and the
  day still lands, with a line naming the job and quoting the reader's sentence. A recording asks whether two
  trees are one -- a question about both -- so it is refused whole.
- **That refusal is also a repair.** An unreadable job is *absent* from the day's map, and an absent job is what
  a job the run did not report looks like, which `driftOf` tolerates on purpose. So before this round the one job
  the reader could not describe was the one place a drift could sit unseen; it is now the first thing the
  comparison returns.
- **The floor refuses nothing this project has recorded.** `--relabel-actions` re-read **39** trees across 40
  readings under it: **0** lines it could not place, **0 of 3,300** rows rewritten, and the file not written.
- **Not claimed.** That the reader reads any spelling. It reads one -- a step at six spaces, its keys at eight,
  a body at ten -- and the floor makes the others a refusal rather than a misreading; whether that boundary
  should be removed by an indentation-aware parser is `O-134`. Nor that a day with no `jobs:` block can be
  seeded: with no job there is no command a number could be placed on.
- **Falsified by** 10 mutations, 87 reds, no survivor, measured on the green tree.

### A tree costs the faster of its attempts (v3.150, superseded at v3.151)

> The rule this section states was **retired** at v3.151: a bound divides the worst day the command has
> spent, not a tree's faster attempt, and the reason is finding 654 -- the two clauses here between them
> accepted a 22-minute bound on the sites battery while the same round's prose called it unsafe. The
> measurements below are that round's and are unchanged; the rule that replaced it is the section after
> this one.

- **A bound divides what a tree costs, not what a day spent.** `R4` and `R10` ask for a bound of twice the
  cost of the program, and a history entry is one afternoon on one box. When one commit has been measured more
  than once, its cost is the **faster** attempt: the bytes did not change between the two, so the difference
  cannot be the tree. The case is measured -- the sites battery's second shard read **881 s** and **880 s** on
  two attempts of one commit -- and so is the limit of the instrument: a third measurement, on the tree this
  round ships, read **621 s** and the other **900 s**, with three earlier readings at 629, 635 and 636. The step
  has **two modes** -- five readings between 600 and 636, three between 880 and 900, two trees in each -- so a
  re-run proves that a bound is not left sized from one afternoon's slow reading; it does **not** prove the
  faster attempt is the program's cost, and nothing in the file records which mode a reading landed in
  (`O-139`).
- **The minimum is taken over one tree's attempts, never over the history and never over one attempt's jobs.**
  Two commits are two programs, so the file's other days cannot lower this one; and one attempt that ran the
  command in two jobs is one day, whose cost is the slower job -- otherwise a package-mirror hit sizes the
  bound (`R10`'s original 153 s against 8 s).
- **A bound is also at least the worst day the command has already spent.** Twice the tree's cost is a
  statement about the program; a day the command has already run is a fact about the machine, and neither
  implies the other once the multiple stops dividing the slowest day. A command with two modes needs both
  clauses, and the fixture that stood for it -- 1300 s and 600 s on two attempts of one tree, with a bound the
  multiple clears and the day does not -- is now a simplification of a **shipped** case rather than a
  hypothetical: the sites battery has modes, and the 30-minute bound is exactly twice its slow one.
- **Every refusal prints the other attempt.** `R4` says "the tree spent 400 s on it (the other attempt of the
  same commit read 881 s)", `R10` says "cost 400 s on the slowest tree that ran it ... (the other attempt of
  that commit read 881 s)", and `budgetSummary` prints the slower attempt beside the ratio it divides, so a
  reader comparing a sentence with the file is comparing the same numbers.
- **What it changes here.** Both sites bounds **22 -> 30 min**, `sensitivity`'s ceiling **35 -> 43**, its
  shard's **34 -> 42**, the file's declared bound-minutes **247 -> 263**; the forty-first reading is run
  `45595594712` attempt 2, with attempt 1 seeded beside it, and the forty-second is run `45615317655` -- the tree
  this round ships -- for **43** readings over **41** commits.
- **What that costs, and what it buys.** 30 minutes is 2.9x the fast mode's 621 s and exactly twice the slow
  mode's 900 s, so the room is not slack -- it is clause 3 keeping a slow-mode run from being refused for being
  slow. Without it the multiple alone would have asked for 22 minutes, which three of the eight samples here
  would have met.
- **Not claimed.** That a repeated reading separates the program from the machine -- the round claimed it and
  the fourth measurement took it back. Nor that a tree measured once is priced correctly: it is priced from one
  afternoon (`O-138`). Nor that a bound's absolute size is right -- only that it is not left sized from one
  afternoon's slow reading, and that a bound under a day already spent is refused.
- **Falsified by** 10 mutations, 62 reds, no survivor, measured on the green tree.

### A bound covers the state the command was read in (v3.151)

- **A bound divides the worst day a command has spent.** `R4` and `R10` ask for twice the number a command
  costs, and that number is a **state**, not a tree's best case: the sites battery's second shard has read
  600--636 s on four trees and 880--900 s on two, with **146 sites at every one of them**, and the one tree read
  twice read 881 s and then 880 s. A tree repeats its own state; a run that lands in the slow one is legitimate;
  so the bound is twice the slow one. The rule that preceded this one divided the tree's faster attempt and
  floored the result at the worst day already spent, and those two clauses between them accepted a 22-minute
  bound (1320 s) on a command whose slow state is 900 s -- above twice the 621 s attempt and above the day
  itself. That is finding 654, and its falsifier is a test that returns `[]` under a reconstruction of the old
  rule and one refusal under this one.
- **The attempts of that day's own tree travel beside the number, as evidence.** `R4` prints "the same tree read
  621 s on its other attempt", `R10` prints the coordinate of the worst day and the other attempt's number, and
  the summary prints "the same tree was read again at 880 s (run `45595594712` attempt 1), 1 s apart". A pair is
  the only thing in the file that can say whether a slow day is a tree that repeats itself or a state no second
  reading has met, and it is not a second candidate for the denominator.
- **The floor is the multiple's subject, not its neighbour.** One clause replaces two: a rule that needs a
  second clause to cover a day the first was sized past is one rule reading the wrong number. The gate's refusal
  names the day, the job, the step and the run; the reader no longer has to work out which of two clauses fired.
- **What it changes here: nothing.** All **38** bounded work steps were replayed under both rules against the
  **44** readings and **0** change verdict -- the two agree wherever no tree has been read in two states, which
  is everywhere in this history. The change is free, and what it buys is the day a tree is read in both states,
  which is the day the old rule would have halved a denominator.
- **A range carries the share a pair explains.** The summary prints, for the tightest bound's command, the
  widest difference two readings of one tree have shown and the share of the range it is: `two readings of one
  tree timed that step 141 s apart, 44% of the 319 s between its ends`. A share and not an adjective, because
  whether the rest is the suite's growth or a state nobody read twice is not separable by arithmetic on the
  file; a step no tree has been read twice on says *that* rather than printing a difference of zero.
- **Not claimed.** That the state is the machine's: the evidence is identical content and a tree repeating
  itself, and the instrument that would read the box lives in the job log, which is `O-141`. Nor that the step
  has exactly two modes -- seven readings cannot tell two clusters from a wide spread, and the rule needs only
  that a run can land in a state a bound must cover.
- **Falsified by** 12 mutations, **54** reds, no survivor, measured on the green tree and restored byte for
  byte.

### A table has one population, or the guard refuses the tree (v3.152)

- **A refusal belongs to the measurement, not to the mode that stores it.** `## Repository` cuts `Tracked
  files` from `git ls-files` and the four source and test rows from `readdirSync`, so one untracked path makes
  the table describe two trees. `check-repository-table` refuses that state in **both** of its modes. The
  refusal was written inside `if (writing)` at v3.83 and stayed there until v3.152, and the cost of that is
  measured: a green local `docs:check` with `| Tracked files | 680 |` and an untracked `volume-21.md`, the
  same command reporting `the tree says '681'` after `git add -A`, and **four of eight** CI jobs red on a tree
  where nothing can be untracked.
- **The sentence names the rows that disagree.** A check-mode refusal says *`Tracked files` would count the
  index and `Source files` and `Test files` count the worktree, which is one table describing two trees*; a
  rewrite is told the counts it would publish are counts the commit will contradict. Two modes, two sentences,
  because "the numbers are stale" is not what happened.
- **Staging the file moves the guard onto the number rather than past it.** The same fixture, after
  `git add -A`, is refused for drift -- `says '8' for Tracked files; the tree says '9'` -- and `--write`
  publishes 9. A refusal that persisted would be a guard nobody can satisfy; a silence would be the defect
  with an extra step.
- **The repair adds no claim.** `golden-master/gate-sites.json` was re-derived, not edited: **146** sites
  across 69 of 103 scripts before and after, one coordinate moved (466 -> 483). The site was proved already;
  what changed is which state reaches it.
- **Not claimed.** That a green gate means the tree the commit carries is the tree that was measured. A tracked
  file with uncommitted edits is still measured and committed from two states, which is `O-142`.
- **Falsified by** 3 mutations -- the refusal deleted, the two modes sharing one sentence, and the refusal
  narrowed back to `--write` -- **6** reds, no survivor, each measured on the green tree and restored byte for
  byte.

### A battery charges each run to its claimant, and stops at the first red (v3.153)

- **A total that cannot be divided is not a measurement.** The battery printed one summary and the recorder saw
  one step, so `v3.150`'s six new claims were charged 282 s that were the difference between two afternoons.
  The gate now prints one row per claimant -- `packages/core/test/ci-budget.test.ts -- 30 claim(s) in 30 run(s),
  541.8 s (slowest 21.0 s)` -- with the seconds measured around that claimant's own children.
- **The comparison is paired, because two afternoons are not a control.** Same tree, same box, same shard, one
  hour apart, the only difference one line: the 32 claimants both runs measured, **125 claims and 125 runs either
  side**, cost **1382.7 s -> 577.1 s (-58.3%)**; the shard's wall clock **6.4 -> 3.1 min**. No number here is
  read across two different days.
- **The flag's soundness is a table, not a comment.** A mutant's verdict is "some test goes red" and the first
  red is that test; a survivor never reaches a red, so it still runs the whole file; the baseline is **refused**
  the flag, because its verdict is the longest single test of a file it would not have finished.
- **The boundary is asserted on the argv, in both directions.** The mutant's argv carries `--bail`, the
  baseline's does not, and the baseline case is taken from a run that never reaches a mutant.
- **On a runner it is less, and the difference is the reading.** Reading 47 (this round's own run) records the two
  shard steps at **231 s** and **460 s** against **488 s** and **596 s**: the shard the 900 s reading came from
  kept **77%** of its time, where the 32-vCPU box kept 48%. The workflow went **969 -> 771 s**, and its critical
  path moved to `batteries-heavy` at **761 s**, which this round did not touch.
- **Falsified by** 4 mutations -- the flag removed, the flag given to the baseline, the per-claimant rows
  deleted, and every row charged the whole inventory's claim count -- **4** reds, no survivor, each measured on
  the green tree and restored byte for byte.

### A run pays for the claim it makes, and the compile nobody read (v3.154)

- **The instrument comes before the repair.** `batteries-heavy` was 761 s of a 771 s run and reported two
  totals. Both batteries now print one row per claimant -- injections or runs, compiles paid, and the seconds
  split between compiling and probing -- and a total that names its run count. The first reading says
  compiling is **88%** of the `type-miss` battery's child time, which is the number the repair is about.
- **A claim about one test is measured by running that test.** 83 rows, each claiming that a named test goes
  red, were measured by running the whole file: **347.0 s** of child time. `--testNamePattern` measures the
  same claim directly, and the paired run -- one tree, alternating, **83 of 83** verdicts identical -- costs
  **53.2 s**.
- **The escaping is load-bearing, and the test says why.** One of the 83 names contains `[timestamp, line]`,
  which is a character class to the pattern compiler. The case asserts that the escaped pattern matches the
  real name and the unescaped one does not, both measured on the name the table ships.
- **A compile that the next injection overwrites is not a measurement.** 57 in-package injections compiled
  the package twice; the restore compile is now deferred to the first reader that needs the committed rule,
  and to `atexit` if no reader comes. **114 -> 60** compiles, **269.1 s -> 150.8 s** on one tree back to back.
- **The deferral's three alternatives are refused on measurement or on a stated risk.** `--incremental`
  (2.27 s -> 0.77 s) keys a file by mtime and size, and a size-preserving mutation restored inside one tick
  would leave a `dist` that keeps it; mutating `dist` directly loses the compile check and doubles the table;
  reordering the injections buys two compiles for a report ordered by cost.
- **The backstop is a test, not a promise.** A child imports the battery, marks the package stale and exits
  without flushing; the marker its patched compiler writes is what proves `atexit` is registered.
- **Falsified by** 5 mutations -- the whole file asked for again, the name passed unescaped, the restore
  compiled again, a reader left without the committed rule, and the backstop unregistered -- **5** reds, no
  survivor, each measured on the green tree and restored byte for byte.

### An audit reports what each subject cost, and a job is split on the number (v3.155)

- **A step that reports 69 verdicts and no price cannot be reduced without guessing.** `Every gate can be
  shown to fail` was the second-most expensive step in the workflow (**374 s**, twice, on two runs of one
  tree) and the only one that stated no cost at all. It now prints one row per subject -- the child's wall
  clock -- and a summary that separates the suites' own `Duration` from the process start around them:
  **69 runs, 218.8 s of child time, of which 190.9 s is what the suites said they spent** (87%) and
  **233 file executions over 93 distinct files**. The dearest subject is **12%** of the total, so the cost is
  the run count rather than any one gate -- which is why the answer was a shard and not a repair.
- **An audit whose subjects are independent can be split by position.** `--shard i/n` partitions the
  inventory's subject list, `--list --shard i/n` prints a slice, and the case asserts the partition as a set:
  the union of three shards is the list, and no gate is in two. Two refusals come with it -- a spec that is
  not `i/n`, and a slice that selects no gate, which would otherwise print a tidy zero-gate summary and
  exit 0.
- **The split keeps the name the recording knows.** The step stays in `batteries` as shard 1 of 2 with its
  bound and its name untouched, because `R2` pins the recording to the name; the second shard runs in
  `gates-audit`, a job no run has measured, which `golden-master/ci-declarations.json` promises for exactly
  one round (`R9`).
- **A rule that cannot express the state it exists for is a rule that cannot be used.** Adding a job makes the
  newest reading's tally one short of `ci.yml`'s job count, and no commit could be published until a run
  measured the job the commit adds -- which is the state `R9`'s promise is written in. `R11` now subtracts the
  jobs a declaration is waiting for, and refuses the same difference when no promise accounts for it; the
  summary prints the gap as `N job declaration(s) still awaiting their first run`.
- **A serial loop of blocking spawns is serial for a reason that is not a dependency.** `verify-site-proofs`
  ran 68 claimant files one after another because `spawnSync` blocks, not because they interact: each writes
  its own trace file and the only shared state is a counter incremented before the child exists. The loop is
  now a bounded pool of `availableParallelism()` workers, and the case that keeps it honest does not time it:
  a fixture runner marks its own start and end, and **1** child is alive at a time with `--jobs 1` where **at
  least 2** are with `--jobs 4`, with the same verdict from both runs.
- **Falsified by** 5 mutations -- the cost line printing a constant, the pool never overlapping, a shard
  dropping a subject, a shard selecting nothing, and `R11` accepting a gap no promise explains -- **5** reds,
  no survivor.

### The halves of the gate audit are divided by what the gates cost (v3.161)

`scripts/verify-gates-are-testable.mjs` runs 69 gates from two jobs, and until v3.160 the two jobs were divided **by
position**. This section states what divides them now, what the division is measured against, and what it does not
claim.

- **The price is the gate, and position knows nothing about it.** The two steps read **118 / 198 s** (reading 59),
  **149 / 239 s** (reading 60) and **146 / 241 s** (reading 61) -- 40.4%, 37.7% and 39.4% apart, against a plan whose
  arithmetic says 0.0% -- and the workflow's wall clock is the slower of the two. (v3.161, finding 675)
- **A committed table, not a live measurement.** `--costs <path>` writes `golden-master/gate-costs.json` from a run
  that measured **every** gate: one row per gate, the milliseconds its nested runs cost, and how many test files it
  ran. The file is in the repository, so every machine reads the same numbers and derives the same halves; a split by
  live seconds would not, which is the reason position was chosen in v3.154 and the reason it does not apply here.
- **One placement rule, borrowed rather than re-spelled.** `--shard i/n` divides the table by longest-processing-time
  first, through the `assignShards`/`shardLoad` the sites battery has used since v3.157: the dearest gate on the
  emptiest shard, ties broken by name and by the lower index, inventory order inside each shard so `--list --shard`
  and the unsharded list compare line by line.
- **The two numbers.** The shipped table is **69** gates and **287.5 s** of child time, dearest `check-official.mjs`
  at **28.4 s (9.9%)**. Divided by position it is **106.0 s / 181.6 s** (**41.6%** apart); divided by the table it is
  **143.1 s / 144.4 s** (**0.89%**), 34 and 35 gates.
- **Four refusals, none of them a fallback.** A shard with no table is refused, because a fallback would be a second
  partition under one name and the halves `ci.yml` runs would stop being the halves a local `--shard` runs. A table
  that does not describe this inventory is refused in both directions -- a gate with no row, a row with no gate -- and
  a row's file count is compared where the caller knows it, which is a measuring run and not `--list`. `--costs` is
  refused beside `--shard` or `--list`, and refused on a run that did not measure every gate: a table is a measurement
  of every subject or it is not a table.
- **What it does not claim.** Not optimality (dividing indivisible subjects is bin packing, and LPT is a 4/3
  approximation), not portability of the seconds (the table is one machine's afternoon), and not that a stale table is
  caught in general: a test file that grows under the same name leaves a table stale in the direction the verdict
  calls fine. That hole is stated in `gate-proofs.mjs` rather than guarded.
- **The falsification.** `gate-costs.test.ts` divides the shipped table with both rules and asserts the plan's gap is
  smaller than position's on the same numbers; the partition case asserts the union of the slices is the inventory
  and no gate is in two; the refusal cases drive a stale table, a table with a row for a gate that is gone, a missing
  table, and `--costs` on a run that skipped a gate. And the sensitivity battery falsified the new claim once on its
  own: the sentence for a gate `gateShardPlan` cannot price was asserted loosely enough to accept `assignShards`'
  message next door, so replacing the throw with success left the test green. The assertion names this table now.

### A cost table says which tree it priced, and every run reads its own half against it (v3.162)

- **The hole is inside the set, not beside it.** `checkGateCosts` pins the *set* of test files that name a gate, and
  every round moves the tree inside that set: a test file grows, a case is added, a fixture doubles. A gate whose
  tests got twice as heavy under the same filename leaves a table that is stale in the direction the file count calls
  fine, and the plan then balances two halves by numbers from an older tree. (`v3.162`, `O-146`)
- **The fingerprint is the cheapest unit that moves.** Each row carries `lines`, the count its naming files held when
  the milliseconds were measured, written by the same pass. It is one `readFileSync` per naming file, on files the run
  is about to execute anyway.
- **A shape is a verdict; a value is a reading.** A row with no `lines`, a `lines` that is not a count, and a `lines`
  of zero are refused, because a run would otherwise print a drift total that silently left a gate out. The **value**
  is not refused: a verdict there would make every round that edits one gate's test file an order to re-measure all 69
  on a laptop (**282.9 s**), and the tree cannot tell a one-line comment from a threefold growth -- a gate that fires
  on the harmless case is a gate that gets re-measured by habit.
- **Two sentences every run prints.** The drift -- the table's lines against this tree's, as a total and as the widest
  gate -- and the half -- the price the table put on the gates this run measured against the seconds they spent. The
  first reading of the second instrument weighed the table v3.161 shipped against the tree: **287.5 s** priced,
  **282.9 s** spent, **-1.6%**.
- **The table is re-measured, not patched.** The fingerprint has to describe the same tree as the milliseconds, so this
  round re-ran `--costs` rather than editing rows: **69** gates, **282,873 ms**, **231,939** lines, **235** file
  executions over **95** distinct files, dearest `check-official.mjs` **27,857 ms (9.8%)**; the plan **140.8 / 142.1 s**
  (**0.89%**) against position's **102.7 / 180.1 s** (**43.0%**) on the same numbers.
- **An address is not an identity.** Inserting the reader moved 17 rows of `gate-sites.json`, and the one annotation
  that did not carry was the exit whose condition changed with the refactor (`catch` to `table === undefined`); it was
  re-carried by its condition and diagnostic and re-proved by the same test. `sensitivity-costs.json` had 16 witness
  keys keyed by `script:line`; 15 were renumbered by site identity and 1 by that same identity change, and the battery
  then re-measured the seconds itself.
- **The falsification.** `gate-costs.test.ts` asserts the drift arithmetic (150 lines to 350 is **+133%** -- the first
  version of that assertion said +100%, so the run corrected the test rather than the code), the ordering by size, the
  unread end ranked by its whole size, `null` for nothing to compare, the three refusals one at a time with a positive
  control, and a spawned shard run printing both sentences. `derive-gate-sites --check` and `derive-gate-sites`' own
  counts hold the renumbering.
- **What it does not claim.** Not that the drift bounds the seconds: lines are a proxy for weight, and a slow test is
  often a test that spawns processes rather than a long one. Not that a re-measure is cheap: it is **282.9 s** of this
  box's afternoon, which is why the reading, and not a verdict, is what the round bought.

- **A quoted sentence is trimmed by the separator that actually ended the last one.** `audit-citations.mjs::sentenceAt`
  cut the context at the last of `'. '`, `'; '` and `' -- '` with a fixed `start + 1` advance. The two-character
  separators hid the short cut after `.trim()`; the four-character `' -- '` left a `-- ` prefix, so a citation in
  `A lead-in -- finding 170 names the guard.` quoted `-- finding 170 names the guard` -- prose the line never had,
  in the diagnostic a reader opens to repair the citation. A new test drove all three widths and went red on `' -- '`
  alone; the trim now advances by the winning separator's own length (2 or 4). No citation or heading rule changed.
  First round since v3.164 to add a test: core **7,218 -> 7,219**, repo **7,405 -> 7,406**, `Test lines`
  **125,165 core**. (v3.171, finding 691)

### A request states what it can be charged for (v3.163, widened at v3.166)

- **The ceiling is part of the request, not of the endpoint's manners.** Every body carries `max_tokens`, defaulting
  to **4096**, beside `temperature`: both are the caller saying what it will pay for. Until `v3.163` the
  OpenAI-compatible core -- and therefore two of the three shipped adapters -- sent none, while the Anthropic adapter
  sent 4096 and `scripts/derive-fault-golden.mjs` justified having no cap of its own by saying the adapters owned
  their token limits. (`v3.163`, finding 677)
- **One options shape, including the option that prices a call.** `LlmProviderOptions` carries `maxTokens` and
  `createLlmProvider` forwards it. A registry whose stated purpose is one shape for every vendor cannot leave the
  one field that bounds a bill out of that shape. (`v3.163`, finding 677)
- **A cost that can be computed before the run.** `golden-master/fault-extraction/samples.json` is **34** samples of
  **19,779** characters, one request each, paced at **250 ms**: the worst case is **139,264** completion tokens plus
  the prompts, which is a number a price list can be applied to in advance rather than an invoice read afterwards.
  (`v3.163`, finding 677)
- **A ceiling on tokens is not a ceiling on waiting, and the patience is the caller's.** No timeout is baked in:
  an endpoint that accepts the connection and never answers would otherwise hold the step until the job's bound.
  One `timeoutMs` in the provider-agnostic options shape is forwarded to every adapter; `requestSignal` is its
  single writer, refuses a non-positive or non-finite value, and builds the signal per request. Stating none keeps
  the measured behaviour, because no slow-but-valid completion has been sized to justify a default.
  (`v3.166`, finding 686; the ceiling itself is `v3.163`, finding 677)
- **A percentage is over one population.** `gateDrift`'s `change` divides by `readLines`, the table's side of the
  gates **both** sides counted, and reports `read` and `unread` beside it. Dividing by every row booked a gate the
  tree never counted as a fall of its whole size -- **-6.7%** for one unread gate of three -- which is the arithmetic
  its own `moved` list refuses with `to: null`. (`v3.163`, finding 678)
- **A figure that excludes something says what it excludes.** The printed sentence names the population (*"over the
  1 of them this run could count"*) and adds a clause when a gate could not be counted, because a number that
  silently leaves a gate out reads as a number about all of them. (`v3.163`, finding 678)
- **A wire format is pinned by a failing test, not by a paragraph.** Two bodies this tree already pinned went red the
  moment `max_tokens` arrived, and the factory is proved separately on the wire (`maxTokens: 512` must post **512**),
  because a repair that satisfies a body builder can still be read and dropped one layer up. (`v3.163`, finding 677)
- **A decision about a distribution is not answered by one sample.** `O-147` was written from the one reading of
  eight in which `verify` was the longest job; five of the other seven put `gates-audit` first. A round that reshapes
  a queue on one reading buys a queue shaped for that afternoon. (`v3.163`, finding 679)
- **A purchase with two halves is priced as a pair.** Splitting `verify` alone buys **0 s** (the head stays
  `gates-audit` at **470 s**), rebalancing the five battery lanes alone buys **33 s**, and both buy **161 s**. Each
  half is cheap to state and the wrong one to buy alone; the receipt is the shape of the dependence, not a promise
  about the next run. (`v3.163`, finding 679)

### A partition is derived from a table, and the table names its reading (v3.164)

- **A split is only as good as its provenance.** The five battery lanes held **443 / 376 / 371 / 134 / 115** s
  after nine rounds of moving one battery at a time, each move argued on the battery it moved: a **3.9x** spread
  whose cause was the order the arguments were made in. `golden-master/battery-lanes.json` prices the **20** steps
  from one named reading and `scripts/lane-costs.mjs` places them longest-processing-time first, which reads
  **263 / 261 / 260 / 257 / 258** -- **2.3%**, and **1.2%** off the **259.8 s** floor any five-lane split of
  **1,299 s** has. (`v3.164`, finding 680)
- **A table re-derives its own placement.** `laneErrors` runs the rule over the table's own seconds and refuses a
  `lane` field the rule does not produce, so a hand-placed table cannot pass by being written down. The first draft
  of the shipped table failed exactly there. (`v3.164`, finding 680)
- **A unit is not always a step.** `publish-battery-report.py` writes the report the battery produced and
  `upload-artifact` attaches that file, so three rows are one unit: a lane that split them would publish under a job
  that never ran the battery and upload nothing, greenly. A `group` is placed as one unit with the table's order
  inside it, and a group split across lanes is refused. (`v3.164`, finding 680)
- **An id is an address, not a description.** `R11` counts job ids and `moved` is defined by a step leaving one and
  arriving at another, so a lane keeps the id it had and the description moves into the table -- every lane's `name:`
  now says `battery lane N of 5`. What the matching costs is stated: `batteries` runs the sensitivity battery's
  second shard, `sensitivity-shard` the gate-fail pair's first. (`v3.164`, finding 680)
- **A step that has not been measured where it now runs goes last.** `from` records the job the reading measured a
  step in, and `laneOrderOf` writes a lane's measured rows first because a bound behind an unmeasured step would be
  argued from a sum with a hole (`R8`). A lane that has never run its steps says so: `sensitivity-shard` runs two
  steps it has no reading for. (`v3.164`, finding 680)
- **A promise is about the steps a job owns, not the steps it runs.** `R9` counted every non-prefix step, so a job
  created by a split was required to promise the **4** bounds that arrived with its steps -- and the truthful
  two-step promise was refused in favour of one that named measurements. A bound a `moved` entry brought is owned by
  that entry. (`v3.164`, finding 682)
- **A shape the recording cannot express is a shape it cannot ship.** `ci-declarations.json` refused a job promise
  beside a step declaration for one job, which is the only way to describe a job that is new **and** partly
  measured: **46** sentences of `check-ci-budget` before the pair could be written. The overlap -- one step, two
  owners -- is what stays refused, because that is two answers to one question. (`v3.164`, finding 681)
- **An arm's population is the workflow, not the command shapes it happens to read.** The shells install is
  required of every job that starts a suite, and the reader behind the question followed `node scripts/x.mjs` and
  stopped at a package script: `artefacts` runs `pnpm docs:check`, which spawns a vitest, and had been invisible to
  the arm for as long as it has been doing so. The reader follows `package.json` now (**8** suite jobs, then **9**),
  and the equality did not grow an exception. (`v3.164`, finding 683)
- **What it does not claim.** Not that **~284 s** is what the next run measures: that is **263 s** of table plus a
  **~21 s** prefix, against reading 65's **451 s**. A static table balances a quantity that is not stable -- this log
  holds a table balanced to **0.1%** whose shards read **16.1%** apart -- so the receipt is the shape, and the
  reading is `O-150`.

### A drift is a ledger value, and a price has one matcher (v3.165)

- **The question's premise was false.** `O-150` asked whether to re-derive the lane placement from the run that
  ships each round, on the assumption that only the prices move. `shapeSignature` re-derives the LPT shape from
  readings **65**, **66** and **67** and gets **three different shapes** from the same twenty commands, because the
  rule is sensitive to seconds. Re-deriving is a new plan each round -- workflow, `moved` entries and every `R8`
  order rewritten -- not a correction of one plan. The table keeps one named reading. (`v3.165`, finding 685)
- **One matcher for one price.** `laneErrors` decided which step of a reading prices a row with an inline rule; the
  drift instrument needed the same decision. `priceOf` is now the only place that decides it: a named step wins, else
  the only step under the command, else no price. Both the plan check and the observation call it, so a quoted price
  and an observed price cannot name different steps -- the defect behind finding 558 one level down. (`v3.165`,
  finding 684)
- **An observation keeps the shape and refuses a hole.** `observeLoads` holds every step's lane from the table and
  re-prices it from a run. A reading that cannot price all **20** batteries is skipped, not summed into a short lane;
  a row whose command ran twice under names it does not carry is named as ambiguous. `observeDrift` walks all **67**
  readings, skips the **49** that predate the ten-job tree, and measures the **18** (50..67) that can pay for the
  shape. (`v3.165`, finding 685)
- **The drift a reader quotes now has an owner.** Reading 66, the run that shipped the table, paid head **263 -> 285
  (+22)** and spread **6 -> 97 (+91)** under the fixed shape; `lane-drift.test.ts` fails if the ledger or the rule
  changes. The prose that said **286** named the job's wall clock with the prefix removed, a different population
  from the ledger's sum of steps (**285**); both are legitimate and the test owns each in its own assertion.
  (`v3.165`, finding 685)
- **What it does not claim.** That a static table's prices stay put. They do not -- that is the finding. What it
  claims is that the shape is a rule, so it can be held, and the drift is a number, so it can be printed and checked
  rather than remembered in a sentence.

### A boundary is defined once, and both ends of a cursor read it (v3.172)

- **One function held two definitions of one fact.** `audit-citations.mjs::sentenceAt` ended a citation's context
  after the last of three separators (`. `, `; `, ` -- `, each advanced by its own width) but began it at the
  first match of `/[.;]\s/`, which knows only two. A citation followed by an em-dash kept the clause after it,
  quoting a span the module's own rule treats as a different sentence; with two citations on one line the first
  quoted the second's claim. **114** shipped contexts carried the leaked clause. (`v3.172`, finding 692)
- **The repair makes one table the only writer.** The three separators and their widths now live in one
  `SEPARATORS` constant; both cursor ends read it, so adding a separator cannot reach one end and miss the other.
  No citation rule, heading rule or verdict changed -- only the context cursor. (`v3.172`, finding 692)
- **The test pins the direction that fails.** Driven red first on a single citation followed by ` -- ` and on two
  citations on one line (`expected '...guard -- a trai…' to be '...guard'`), green after the table was shared;
  re-deriving the whole corpus by old and new algorithms changed exactly **114** contexts, all explained by an
  em-dash, with zero lines carrying `.` or `;` followed by a tab and zero unexplained end-cut changes. This is
  the falsification: the two-character separators are byte-identical. (`v3.172`, finding 692)
- **What it does not claim.** That a citation's number, location or dangling verdict changed, or that
  `check-citations` was ever red on the corpus -- neither. That the em-dash is a sentence boundary in prose:
  this module defined it as one on the start side since finding 691, and the repair makes the end side agree with
  that definition rather than ruling on grammar. (`v3.172`, finding 692)

### A refusal that is promised must have a writer, and a window must know its own edge (v3.173)

- **The promise and the receiver both existed; the connection did not.** `check-aggregate-tables.mjs::firstRecord`
  documented that a header longer than its 64 KiB read window is *"a refusal rather than a truncation"*,
  and its caller passed a `headerProblems` array to receive that refusal. The function never checked the
  window boundary and never wrote to the array. `iterateCsvRows` treats an unterminated tail as a row, so a
  70 KiB final column name was returned as a fabricated header whose last cell was a 65 474-character
  fragment, and the gate reported a column disagreement about a header it had only half seen. (`v3.173`,
  finding 693)
- **The repair wires the two ends without touching a rule.** `firstRecord` now checks whether the window
  filled with no line break and, when it did, writes a `header-too-long` reason into `problems` and returns
  no row; the caller turns that into a refusal before any column check. The second call site, which passes
  no `problems`, still refuses via `unreadable-logts-header`. No reduction, column or verdict rule changed.
  (`v3.173`, finding 693)
- **The test pins the direction that was wrong.** Driven red first on a case whose required columns sit
  inside the window and whose third column name runs past it, asserting `refused --` and the window name and
  forbidding the column-rule sentence; on the shipped module it failed with the column-disagreement verdict,
  green after the writer was connected (30/30 in the file). The defect was also demonstrated directly before
  the test: the 70 KiB header yielded a 65 474-character fragment cell. (`v3.173`, finding 693)
- **What it does not claim.** That the window is new (it has been there since finding 533), that any
  shipped corpus case carries so long a header (the 271 directories have ordinary ones -- this is a latent
  guard), that the reduction or column rules changed (they did not), or that the second call site's reason
  changed (it still refuses as `unreadable-logts-header`). (`v3.173`, finding 693)

### A reported order must be the order the reporter emits (v3.174)

- **The gate promised an order its reporter inverted.** `check-acceptance-shape.mjs`'s docstring says a
  clause with no address is reported before one with no round, because the address is the half that makes
  a judgement checkable. Its data module `acceptance-shape.mjs::clauseErrors` pushed the `names no round`
  error first. A clause owing both and having neither produced the date complaint before the
  checkability complaint -- the reverse of what both files document. Each error was individually tested;
  only the pair, in one clause, exposed the inversion. (`v3.174`, finding 694)
- **The repair swaps the order without touching a rule or a word of either error.** `clauseErrors` now
  checks the address first and the round second, with each error's text byte-for-byte unchanged; a comment
  records why the address heads the list. No rule, threshold or error text changed -- only the sequence in
  which two existing errors are emitted for a clause that owes both. (`v3.174`, finding 694)
- **The test pins the pair, driven red first.** A new test drives one clause naming neither an address nor
  a round and asserts the address error is element 0 and the round error element 1; on the shipped module
  it failed with the round error in position 0, green after the swap (23/23 in the file). The inversion was
  also demonstrated directly before the test. (`v3.174`, finding 694)
- **What it does not claim.** That either error's text changed (neither did), that the address or round
  rules changed (they did not), that a shipped clause owes both (none does -- this is a latent order
  defect), or that any gate site moved (the data module is not a spawns-bearing gate). (`v3.174`, finding 694)

### A labelled reading must be read by its label (v3.175)

- **The gate promised four numbers for each of two packages and counted groups instead.** `progress-volumes.mjs`
  says the newest round's `| coverage |` row must report four dimensions for `core` and four for `cli`; the code
  accepted a cell whose four-number groups numbered two. A row printing `core` twice -- two groups, one package --
  passed, and so did a `core` group holding eight numbers while `cli` was present. The labels are what make the
  row a claim about two packages, and no line read them. (`v3.175`, finding 695)
- **The repair reads labelled claims.** `coverageComplete(cell)` requires each of `core` and `cli` to appear once
  followed by a four-number group, the cell to hold exactly two four-number groups, and no stray group outside
  the labels. The threshold comparison and the round-scoped rule are unchanged. (`v3.175`, finding 695)
- **The tests pin invalid and valid spellings, driven red first.** Three new cases: two `core` groups with no
  `cli`; a `core` group with two quads plus a `cli` quad; and the bare-label row the shipped log writes. The first
  two returned an empty error list before the edit (2 failed of 56), green after (56/56). (`v3.175`, finding 695)
- **What it does not claim.** That the four numeric thresholds changed (they did not), that historical rounds were
  rewritten (none were), or that any gate site moved (the data module is imported, not spawned). (`v3.175`, finding 695)

### A fixture's margin must not be counted in bytes (v3.175)

- **Three refusal fixtures built their requirement on a number the suite moves.** `fetch-official.test.ts` built
  archives declaring one gigabyte above the free space it measured at the destination, while the child measures the
  same `statfs` fields a process start later. The run with two copies of the suite returned status 4 and status 1
  where 3 was asserted -- the room check passing because free space had grown past the requirement -- and a 50 ms
  sampler over one run measured an 8.7 GiB swing. (`v3.175`, finding 696)
- **The repair states the requirement as a multiple of the measured supply.** `SUPPLY_MULTIPLE = 2` for the
  extraction and pre-transfer cases; three quarters of free per entry for the summing case, so each entry fits alone
  and the pair declares one and a half times what was free. The script's comparison is untouched. (`v3.175`, finding 696)
- **The fixtures still assert what they asserted.** The refusal message still names the declared requirement and the
  destination, nothing is unpacked, nothing is downloaded, and the summed requirement is still read out of the
  child's own sentence; the file passes 43 of 43 on its own. (`v3.175`, finding 696)
- **What it does not claim.** That free space was frozen for the test (it was not), or that the script's comparison
  changed (it did not): the fixture was moved away from a quantity only the machine owns. (`v3.175`, finding 696)

### A patience a timer cannot hold is an abort at once (v3.176)

- **A stated patience above 2^31 - 1 ms became an instant abort.** `requestSignal` refused zero, negative,
  NaN and infinity, and accepted 3 000 000 000: Node prints `TimeoutOverflowWarning: ... Timeout duration was
  set to 1` and the signal fires within the millisecond, so every request through that provider failed and
  said it was a timeout -- the false red the function promised to refuse. (`v3.176`, finding 697)
- **A configuration error was paid per sample.** The registry built a provider without reading the timeout, so
  `RCA_BENCH_LLM_TIMEOUT_MS=abc` ran all 34 golden samples, recorded a transport failure on each, wrote a
  predictions file and exited **2** -- *the model answered badly* -- where the script's contract says **1**,
  *the run could not start*, and no request had left. (`v3.176`, finding 697)
- **One reader states the rule and both callers use it.** `patienceRefusal(timeoutMs)` returns the sentence or
  `null`; `requestSignal` throws it and `createLlmProvider` returns it as `{ok: false, error}` before building
  any adapter. `MAX_TIMER_MS` names the bound and the platform fact behind it. (`v3.176`, finding 697)
- **The tests pin the refusal at both levels, driven red first.** `requestSignal` for `2 ** 31`, `3e9` and
  `Number.MAX_SAFE_INTEGER` returned a signal; the registry built every provider for NaN, 0, -5, infinity and
  `2 ** 31`; the script returned 2 and wrote the artefact. Green after: 13 of 13 and 38 of 38, with the
  largest delay a timer holds accepted and not aborted. (`v3.176`, finding 697)
- **What it does not claim.** That a default patience exists (none does), that a request is sent for a refused
  value (it is not), or that the timer's range is this repository's number (it is the platform's). (`v3.176`, finding 697)

### A backoff that is not a wait is a retry with no pause (v3.177)

- **Both retry loops read a backoff with `Number(env)` and passed it to `setTimeout` unchecked.** Measured: `NaN`
  -> 1.5 ms, `-2000` -> 1.4 ms, `Infinity` and `2 ** 31` -> 1.9 ms with `TimeoutOverflowWarning ... Timeout duration
  was set to 1`; `Number('')` is `0`. `RCA_BENCH_INDEX_BACKOFF=abc` against a host answering 429 once returned 0 (the
  retry succeeded at once) where refusal is now asserted, and `RCA_BENCH_FETCH_BACKOFF=abc` downloaded where the run
  must be refused before any request. (`v3.177`, finding 698)
- **One reader states the rule and both scripts call it before their first request.** `waitRefusal(name, raw,
  worstFactor)` (`scripts/retry-wait.mjs`) accepts a non-negative number written as digits (zero allowed, the suite
  states it to skip a wait) and refuses a value whose longest stated wait exceeds `MAX_TIMER_MS = 2 ** 31 - 1`;
  `read-remote-index.mjs` exits 3 at `2x` (largest 1073741823), `fetch-official.mjs` exits 1 at `2000x` (largest
  1073741). The sleep sites and the defaults are unchanged. (`v3.177`, finding 698)
- **Red first at the scripts and green after, with the boundary both ways.** The refusal cases failed with status 0
  where 3 and 1 are asserted; after the repair 13 of 13 and 45 of 45 pass, including the largest accepted value and
  the overflow refused; the new data module is registered for `scripts-are-classified`, and `derive-gate-sites`
  re-derived line shifts only. (`v3.177`, finding 698)
- **What it does not claim.** That the default delays changed (they did not), that a sleep site changed (none did),
  or that the timer's range is this repository's number (it is the platform's). (`v3.177`, finding 698)

### A flag that states a count is read as a count or refused (v3.178)

- **A numeric flag was read by `Number(...)` and trusted.** `check-official.mjs` read `--heap-budget` as
  `Number(argValue(...) ?? '') || heapLimitMb`: `abc` and `0` silently fell back to the runner's limit and the heap
  line printed without the declared suffix, `-5` and `Infinity` were accepted and made the refusal share negative or
  zero so it never fired, and a declared budget equal to the limit was printed as undeclared. The reader's
  `--timeout` and `--gone-timeout` became `NaN`, so every wait ended at once and the gate said nothing answered
  within `NaN` ms; `--prometheus` with no value fell through to a path search instead of refusing. (`v3.178`, finding 699)
- **One reader states the rule and both scripts call it before any work.** `countRefusal(flag, raw, unit)`
  (`scripts/count-flag.mjs`) accepts only digits forming a positive safe integer and names the flag, unit and value
  otherwise; `argValue` in both scripts refuses a missing value or an unreadable one; `--timeout` and
  `--gone-timeout` are read once at the top, before the binary is looked for or a server started. The heap line's
  suffix follows whether the flag was passed, and the dead `heapBudgetMb === 0` branches are gone. (`v3.178`, finding 699)
- **Red first at both scripts and green after, with the boundary stated.** The refusal cases failed with status 0 and
  `NaN ms`, and `--prometheus` with no value reported a missing binary; after the repair 74 of 74 and 13 of 13 pass,
  including a declared budget equal to the limit and `9007199254740991` accepted. `scripts-are-classified` registered
  the new data module; `derive-gate-sites` moved to 157 sites, and the sensitivity table to 263 witnesses. (`v3.178`, finding 699)
- **What it does not claim.** That the default budgets changed (they did not -- 30 s and 10 s), that the heap
  refusal threshold changed (0.9), or that a valid budget or timeout behaves differently. (`v3.178`, finding 699)

### A new recorded day moves the bound and the ceiling with it (v3.179)

- **A newer green run was recorded without re-reading the bounds it prices.** Recording run
  `51257098759` added a 69th reading; `R10` refused `Fetch-official retry battery (no survivors)` at 4 min
  against a **135 s** day (half of 240 s), and raising it to 5 min made `R13` refuse the 53-minute
  `sensitivity` ceiling (50 min of bounds plus the 3-minute allowance). (`v3.179`, finding 700)
- **The repair moves all three numbers together.** The recording holds run `51257098759`; the step bound is
  5 min and the ceiling is 54 min, with the reason stated in the workflow; the two `gate-steps` assertions
  follow the plan's own number (`sensitivity 54m across 7 step(s)`). (`v3.179`, finding 700)
- **Red first and green after.** With the new recording and the old workflow `check-ci-budget` refused the
  step and 2 of 251 in `ci-budget.test.ts` failed; with 5 min alone it refused the ceiling; with both moved
  the gate printed `check-ci-budget: OK` and the two files passed 251 and 178 tests. (`v3.179`, finding 700)
- **What it does not claim.** That any other bound moved, that `R10` or `R13` changed, or that the recorded
  commit's workflow already carried the wider bound. (`v3.179`, finding 700)

### An ingest timeout is refused before it can become a one-millisecond abort (v3.180)

- **A timeout the runtime cannot hold reached the wire.** The six pullers passed `timeoutMs` to
  `AbortSignal.timeout` or `setTimeout` without checking it; `3_000_000_000` became a one-millisecond
  abort reported as `did not answer within 3000000000ms`, and `0`, negatives, `NaN`, `Infinity` and
  `2 ** 31` were refused by the runtime or aborted at once. The CLI accepted `--timeout-ms 2147483648`.
  (`v3.180`, finding 701)
- **One shared rule is called before any request or timer exists.** `timerRefusal(subject, timeoutMs)`
  and `MAX_TIMER_MS` in `packages/core/src/util/time.ts`; all six pullers refuse before building a
  URL or request, `patienceRefusal` delegates to the same rule, and the CLI bounds `--timeout-ms` at
  `MAX_TIMER_MS`. (`v3.180`, finding 701)
- **Red first and green after.** 7 failed of 67 before the repair (six backends plus the CLI boundary);
  after it, all six backends refuse five invalid values with zero requests reaching the server, the
  shared helper accepts `1` and `MAX_TIMER_MS`, and the CLI refuses `2147483648` on every backend.
  (`v3.180`, finding 701)
- **What it does not claim.** That a valid timeout changed, that defaults moved, or that the CLI and
  core use the same refusal sentence. (`v3.180`, finding 701)

### A gate history is read as a dashboard, and every blocked case names its field (v3.181)

- **The gate's own report is the unit, and nothing joined reports across runs.** `rca-bench gate`
  emitted one `QualityGateReport` per bundle and `report` rendered that one bundle; V3's pass rate,
  ranked quarantine causes and drill-down to the rejected field had no reader at all. (`v3.181`, finding 702)
- **One pure summary and one escaped page.** `summarizeGateReports` groups by `gateRunId`, orders
  runs by `runAt` (ties by run id), counts admitted / quarantined / rejected, ranks distinct
  gate+code causes by affected reports, and flattens every non-admitted report with its gate, code,
  optional field path and message; `renderGateDashboard` renders pass rate, top-N causes with the
  number hidden beyond the cap, and blocked cases; `parseGateHistory` refuses a malformed history
  with the path of the first offending field. (`v3.181`, finding 702)
- **The CLI exposes it without a second reader for the count.** `rca-bench dashboard --input
  <history.json> [--title] [--top] [--output]`; `--top` is read through the decimal-integer parser
  and held to 1..100, and a refused history writes nothing. (`v3.181`, finding 702)
- **Red first and green after.** The new tests start from a missing module and a failing expected
  pass rate, then hold the empty history, run ordering and tie-breaking, cause deduplication within
  one report, top-N truncation, each empty state, HTML escaping of every report-supplied string,
  parsing, the `--top` range and the end-to-end page. (`v3.181`, finding 702)
- **What it does not claim.** That V1 or V2 exist, that a trend is wider than the history a caller
  recorded, that a pass rate is per case unless per-case reports are supplied, or that anything
  collects reports on a schedule. (`v3.181`, finding 702)

### A rule change is read before a human approves it (v3.182)

- **Cold-start review had no reader.** `transformBatch` ran rules over records, `proposal.ts`
  decided one proposal at a time and nothing compared two rule sets or rendered the pair, so
  the V1 mapping workbench (`M26`) existed only on paper. (`v3.182`, finding 703)
- **Rule diff matches by id and compares by value.** `diffRuleSets` reports added, removed,
  changed and unchanged rules in id order; a changed rule lists each differing field with the
  JSON text of its before and after value, object key order is never a change, and an absent
  field is `null`. A duplicate or empty rule id is refused. (`v3.182`, finding 703)
- **Sample preview runs the production engine.** `previewSamples` calls `transformBatch`, lists
  transformed rows first and quarantined rows after with rule id, code and message, and carries
  id misses and duplicate ids through unchanged. (`v3.182`, finding 703)
- **Batch approval reuses the one state machine.** `batchApproveProposals` approves pending
  submittable proposals, skips a regression-failing proposal as `not-submittable` and a decided
  one as `already-decided`, never mutates its input, and refuses two proposals sharing an id.
  (`v3.182`, finding 703)
- **Decoded files are validated, not trusted.** `parseRuleSet`, `parseSamples` and
  `parseProposals` refuse a malformed input with the path of the first offending field, unknown
  keys included, before anything is rendered or written. (`v3.182`, finding 703)
- **The CLI exposes it as a preview.** `rca-bench mapping --before --after --samples
  [--id-field] [--proposals] [--title] [--output]` renders an escaped static page; it approves
  nothing, and approval still flows through `rca-bench evolve approve`. (`v3.182`, finding 703)
- **Red first and green after.** The new suite started from a missing module and then two wrong
  expectations (sorted-key JSON and the diff cell's status class); it now holds the diff cases, the unchanged/added/removed rows,
  the preview order and numbers, the batch skips, the parser refusals, the page's empty states,
  the batch outcomes and the escaping of every rule, sample and proposal value. (`v3.182`, finding 703)
- **What it does not claim.** That V2 or the V3 trend exists, that the page collects anything
  or calls a model, that a preview approves, or that a stored proposal is changed. (`v3.182`, finding 703)

### A timeline, a causal chain and two annotators are checked before GT is accepted (v3.183)

- **The V2 annotation workbench had no reader.** The design puts the H3 gate on a
  multimodal timeline, a causal chain editor, an evidence checkpoint editor and an
  agreement check; only the first had a definition in `four-layer.ts`, and none had a
  reader. (`v3.183`, finding 704)
- **One aligned window, with refusals instead of clamping.** `alignTimeline` places
  metrics, log density, spans, events and alerts as ratios of the case window, requires
  `start < inject < end`, carries metric min/max, and refuses a point outside the
  window, a non-finite metric value, a negative or non-finite log count and a span that
  ends before it starts, each naming its field. (`v3.183`, finding 704)
- **Chain and checkpoint findings name their field.** `checkAnnotationDraft` checks
  step numbering, connectivity, endpoint and checkpoint entity resolution, non-empty
  mechanism, a step without evidence, an evidence ref naming no checkpoint, an uncited
  checkpoint, and a root cause off the chain. (`v3.183`, finding 704)
- **Kappa says when it has no value.** `cohenKappa` computes observed agreement,
  expected agreement and kappa over paired labels, excludes abstentions from every
  count, refuses duplicate case ids, and returns `null` with either `no-paired-items` or
  `expected-agreement-one` rather than a numeric zero. (`v3.183`, finding 704)
- **The document is parsed, then rendered pure.** `parseAnnotationDocument` refuses a
  malformed document with the path of the first offending field and duplicate case ids;
  `renderAnnotationWorkbench` renders all five modalities on one SVG axis with an inject
  line, the chain and checkpoint tables with cited-by steps, the findings, and the
  agreement summary, label counts and disagreements, escaping every value. (`v3.183`,
  finding 704)
- **The CLI exposes it.** `rca-bench annotation --input <document.json> [--title]
  [--output]` writes the escaped static page or stdout; a malformed document writes
  nothing. (`v3.183`, finding 704)
- **Red first and green after.** The new suite started from a missing module and the
  remaining coverage gap was closed by a test with a step citing no checkpoint and a
  checkpoint nobody cites; it now holds every geometry refusal, every draft finding,
  all kappa cases, parser refusals, empty states and escaping. (`v3.183`, finding 704)
- **What it does not claim.** That the page edits or persists a document, that kappa
  covers ordinal labels or more than two annotators, or that the page calls a model.
  (`v3.183`, finding 704)


### A rule target, a route name and an edge scan stay inside the string they own (v3.184)

- **Edge trimming without a regular expression.** `trimEdges`, `trimEndChars` and
  `trimStartChars` in `packages/core/src/util/trim.ts` replace the trailing-slash,
  hyphen and NUL edge expressions in the exporters, injector, archive reader and six
  ingest pullers, each a single pass from the edge. (`v3.184`, finding 705)
- **The email pattern cannot try every position.** The default email pattern in
  `DEFAULT_SENSITIVE_PATTERNS` carries a negative lookbehind so a run of characters
  can start a match only at its first position, while still finding an address that
  follows punctuation. (`v3.184`, finding 705)
- **A reserved path segment is refused.** `transformBatch` refuses a rule target path
  naming `__proto__`, `constructor` or `prototype` before assigning, and defines every
  other segment with `Object.defineProperty`, so no rule can write through the
  prototype chain. (`v3.184`, finding 705)
- **A route name is a switch arm or nothing.** The site dispatches a route through an
  explicit `switch` over the known names, so `#/__proto__`, `#/constructor` and
  `#/toString` fall back to the overview. (`v3.184`, finding 705)
- **Scripts escape what they interpolate.** `gen-examples.mjs` escapes backslashes
  before a Markdown cell separator, `check-l4-status.mjs` escapes every regular
  expression metacharacter when building a target pattern, and `budget-readings.mjs`
  states its character class without an overlapping range. (`v3.184`, finding 705)
- **Red first and green after.** The trim and site-navigation tests start from a
  missing helper and a route table that calls inherited members; the site test drives
  the shipped `app.js` in a `vm` context, and the transform test checks that no
  property lands on `Object.prototype`. (`v3.184`, finding 705)
- **What it does not claim.** That the GitHub alerts are closed before the scan of
  the shipping commit, that caller-supplied `sensitivePatterns` are bounded, or that
  the zod 4 and vitest 4 dependency alerts are addressed. (`v3.184`, finding 705)


### A dependency major boundary, a comparator and a schema message are read where they run (v3.185)

- **Twelve dependency alerts close on the major boundary.** `zod` 4.6.7, `vitest` 4.1.12 and
  `@vitest/coverage-v8` 4.1.12 replace their 3.x lines, and `tinypool` and `minimatch` leave the
  lockfile with `test-exclude`. (`v3.185`, finding 706)
- **Every record schema states its key type.** The thirteen `z.record(value)` sites in
  `ir/schema.ts`, `report/mapping.ts` and `cli/args.ts` pass `z.string()` as the key type, and an
  enum refusal names the accepted vocabulary in the guard's output. (`v3.185`, finding 706)
- **Every sort comparator is called.** `findAmbiguousAliases`, `assessCandidatePool`,
  `buildLogCsv`, `censusCorpus`, the G4 over-ceiling sort and `ingestPrimeDataset`'s unclaimed
  sort each receive two items, so the six callbacks the old coverage mapping counted on creation
  are executed. (`v3.185`, finding 706)
- **A one-line error keeps its text.** `describeSchemaFailure` reports an error without a newline
  unchanged, closing the per-file branch reading of `ir/schema-errors.ts`. (`v3.185`, finding 706)
- **A suite hook survives the runner's new argument order.** `stall-watch.ts` registers its
  `afterAll` with the destructured context and reads the suite task from the second argument.
  (`v3.185`, finding 706)
- **What it does not claim.** That the alerts close before the scan of the shipping commit, or that
  the coverage reading rose: the new instrument counts more conditional expressions, so the branch
  total is lower and truer. (`v3.185`, finding 706)

### A multi-run history and a HITL budget are read from recorded numbers (v3.186)

- **A run states its movement against the run before it.** `summarizeGateReports` carries
  `previousPassRate`, `passRateDelta` and `direction` (`baseline` / `up` / `down` / `flat`)
  on each ordered run, and the dashboard's Trend column renders `baseline`, a signed
  percentage-point change and an `ok` / `bad` / `scope` class. (`v3.186`, finding 707)
- **The gate writes the history the dashboard reads.** `appendGateHistory` validates the
  existing history and the incoming report, appends one report per invocation and returns
  a new array; `rca-bench gate --history <file>` creates a missing file and leaves an
  unreadable or malformed one untouched. (`v3.186`, finding 707)
- **A duplicate case and a second clock are refused before anything is written.**
  Appending a case already recorded in the same run is refused with the case and run
  named, and one run id carrying a different `runAt` is refused with both clocks, so the
  written history is always one the dashboard can summarise. (`v3.186`, finding 707)
- **The HITL budget is a verdict, not a sentence.** `summarizeHitlBudget` weights recorded
  sessions by covered cases, normalises minutes to person-days per 1,000 cases, flags a
  checkpoint over its documented range and returns `within-budget` at or below 22.5,
  `over-budget` above it and `design-failure` above 25. (`v3.186`, finding 707)
- **An unmeasured checkpoint has no total.** A missing checkpoint makes the total `null`
  and the verdict `unmeasured`; `rca-bench hitl-budget --input timings.json` prints the
  report and exits 0 only for `within-budget`. (`v3.186`, finding 707)
- **Red first and green after.** Tests were written before the code: the HITL fixture's
  minute scale was wrong by ten times on the first run, and the CLI duplicate-case case
  exposed that a second gate call in the same millisecond hit the clock refusal before
  the duplicate refusal -- the duplicate check now runs first and names the case. The
  export enumeration, help-topic vocabulary, repository table and doc-counts snapshot
  were re-derived with the new module and command. (`v3.186`, finding 707)
- **What it does not claim.** That a real team's HITL hours were timed (the fixtures prove
  arithmetic and verdict only), that a trend predicts a later run, that the history is
  collected on a schedule, or that a trend reaches wider than the recorded reports.
  (`v3.186`, finding 707)

### An approved evolution takes effect only against the rule set it was reviewed on (v3.187)

- **An approved proposal has an effect step.** `applyProposal` applies an approved,
  passing proposal's rule changes to a rule set (update in place, remove, append add) and
  returns the next rule set; `rca-bench evolve apply --input approved.json --rules
  rules.json [--output next.json]` writes it to a file or stdout. (`v3.187`, finding 708)
- **Anything not production-ready is refused with a reason.** Pending, rejected, a failed
  regression, an empty base version, no changes or a malformed change each refuse with a
  message naming which condition failed, exit 1 and write nothing. (`v3.187`, finding 708)
- **A rule that moved since the review is a conflict, not an overwrite.** Every `before`
  is compared with the current rule by canonical JSON; a missing rule, a pre-existing
  added rule, or two changes to one rule each refuse the whole application. The input
  array is never mutated. (`v3.187`, finding 708)
- **A change cannot name one rule and carry another.** `isValidRuleChange` now requires
  `change.ruleId` to equal the id inside its before/after payload. (`v3.187`, finding 708)
- **Red first and green after.** Seventeen unit cases failed before the implementation
  (two of them the rule-id mismatch the old predicate accepted); the CLI end-to-end cases
  failed with `unknown evolve action 'apply'` until the core build was refreshed. The
  export enumeration, help vocabulary, CLI reference, repository table, doc-counts
  snapshot and 76th CI reading were re-derived. (`v3.187`, finding 708)
- **What it does not claim.** That `transform` refuses an unapproved rule file by itself,
  that applying a proposal marks exported cases stale, or that `evolve apply` commits
  anything to Git. (`v3.187`, finding 708)

### Rollback staleness reaches the exported tree, and a fall in pass rate raises an alert (v3.188)

- **A stale exported case gets a marker.** `staleMarkerFiles` turns a failed or
  rejected proposal's affected cases into one `STALE.json` per exported case
  directory; the marker names the case, proposal and reason (`rejected` or
  `regression-failed`), and an approved, passing proposal produces no marker.
  (`v3.188`, finding 709)
- **The map comes from the exporter, not a reconstruction.** `export --target
  rcaeval --written written.json` records the exporter's own case-to-directory
  map; a target without case directories refuses the flag. `evolve stale
  --written --out-dir` writes the markers, reports a stale case the map does not
  place on stderr, and refuses both flags apart or a directory that escapes the
  export root. (`v3.188`, finding 709)
- **A drift alert is a warning with a threshold.** `detectPassRateDrift` alerts
  when a run's admitted share falls at least 10 percentage points below the
  previous run, with the boundary included after rounding to hundredths; `gate
  --history` prints an `alert:` line on stderr for the run it just appended only,
  and keeps exit 0 for a produced report. (`v3.188`, finding 709)
- **Red first and green after.** The new core and CLI cases failed before the
  implementation: `staleMarkerFiles` and `detectPassRateDrift` were absent, the
  parser rejected the new flags, and the CLI wrote no marker, map or alert. The
  export enumeration, help vocabulary, CLI reference, repository table and
  doc-counts snapshot were re-derived; `lane-drift` eligible moved 27 -> 28 with
  the 77th reading. (`v3.188`, finding 709)
- **What it does not claim.** That the export harness skips a marked case, that
  the alert fails a build or reaches a notification service, or that a stale
  marker is removed when the case is re-run. (`v3.188`, finding 709)

### The published-count writer reads grouped counts the way the checker does (v3.189)

- **A true row is not refused.** `rewritePublishedRows` reads
  `**275 files, 7,451 tests passed**`, rewrites it from the run's counts, and keeps the
  row's own grouping; a row written without separators stays ungrouped. (`v3.189`,
  finding 710)
- **Red first and green after.** The grouped-row case and its idempotence check failed
  before the shape was widened and passed after; `gate-sites.json` was re-derived with the
  six witness lines in `sensitivity-costs.json`, and `lane-drift` eligible moved 28 -> 29
  with the 78th reading. (`v3.189`, finding 710)
- **What it does not claim.** That the writer reformats a count no row grouped, or that it
  reads any shape the checker does not read. (`v3.189`, finding 710)

### The cited paper is pinned by digest, and its author block names the vendor (v3.190)

- **A cited paper carries a digest and a size.** `golden-master/cloud-opsbench-evaluator.json`
  records under `paper` the arXiv id `2603.00468` at version `v3`, the URL, **2,009,758**
  bytes and sha256 `a2d605276babb8507d0703048ea88c5d639c9d326e839ad4d20f6079a441be5e`,
  retrieved 2026-12-23, with the extraction recorded; `itbench`'s pin already existed in
  `golden-master/itbench-evaluator.json`. (`v3.190`, finding 712)
- **The vendor is a substring of the quoted author block.** Six of the paper's seven authors
  state The Chinese University of Hong Kong and the seventh states Sun Yat-sen University;
  `paper.affiliation` quotes the seven lines verbatim, `format-spec` names that institution
  as `cloud-opsbench`'s vendor and `arXiv preprint` as its venue, and
  `cloud-opsbench-evaluator.test.ts` holds the vendor to the quote and the reference row to
  `arXiv <paper.id>`. (`v3.190`, finding 712)
- **Red first and green after.** Four new cases failed before the block existed (`CORPUS.paper`
  was undefined and the specification's vendor and venue were `null`) and passed after; the
  `*not established*` rendering fixture now blanks the two fields in its own copy of the
  specification because no shipped target is unanswered, and a new case asserts the page
  prints the institution and keeps the citation in its own row. The target page and
  `site/assets/data.js` were regenerated. (`v3.190`, finding 712)
- **What it does not claim.** That the venue is settled beyond the arXiv stamp, or that the
  author block attributes the work to one institution without remainder. (`v3.190`, finding 712)

### An external condition is a claim, and six of the eighteen were this tree's work (v3.190)

- **Three entries closed, not deferred.** `O-011` was already superseded by findings 657,
  665 and 666 (`golden-master/sensitivity-costs.json` holds 69 claimants, 263 claims and
  333 runs at 734.4 s, and `assignShards` divides by that table with no positional
  fallback); `O-020` and `O-021` were closed by reading and pinning the paper (finding 712).
  The live list reads **48** entries where it read 51, and the closures are recorded in
  `docs/progress/closed-02.md`. (`v3.190`, finding 711)
- **Three more reclassified as internal.** `O-023` has had a per-test report on every run
  since v3.158 (only the margin reads baselines), `O-141`'s job-log access exists since
  v3.155 (only the workflow step is missing), and `O-004` can be held to Chaos Mesh's CRD
  schema without a cluster. None is closed by this classification and each is named as work
  rather than as a wait. (`v3.190`, finding 711)
- **What it does not claim.** That the other twelve wait on nothing: the table in finding 711
  states what each waits on. No cluster is started and no bulk endpoint is measured.
  (`v3.190`, finding 711)

### A file that spawns the suite states the budget its slowest test is read against (v3.191)

- **The floor is answered by a declaration, not by lowering it.** `derive-openrca-archive.test.ts`
  states `SUITE_BUDGET_MS = 4_000` as its `describe` timeout after its slowest test read
  **1 008 ms** in CI run `51386995323` against **383 ms** alone; 4 000 ms is 4x the CI reading
  and its half is 2x it. (`v3.191`, finding 713)
- **The gate reads it.** `check-test-budgets` against the coverage reports passes with 279
  files, 46 stating a budget and 17 with a test at or above 1 000 ms; `Test lines` moves
  128,530 -> 128,542 core. (`v3.191`, finding 713)
- **What it does not claim.** That the file got faster, or that the declaration changes a
  verdict: it makes the default the decision took explicit. (`v3.191`, finding 713)

### The Chaos Mesh manifest is held to the CRDs' OpenAPI schema, pinned by digest (v3.192)

- **The contract is the controller's schema, not this tree's table.** `golden-master/chaos-mesh-crds.json`
  pins `StressChaos`, `NetworkChaos` and `IOChaos` from `chaos-mesh/chaos-mesh` `v2.8.10`
  (commit `d10e98adab414f9a26dbb628390a949a3f023753`) by file bytes, sha256 and a digest of
  canonical schema JSON; each schema is the `openAPIV3Schema` verbatim. (`v3.192`, finding 714)
- **Every document the planner emits validates against it.** `injector-crd.test.ts` walks the
  five kinds with defaults and with supplied parameters; an undeclared property is a violation
  (the server would prune it), and the walker is falsified on a synthetic schema and on mutated
  manifests -- a renamed key, an action outside the enum, a unitless latency. (`v3.192`, finding 714)
- **The planner refuses the six values the schema refuses.** A fractional `workers`, `load` or
  `percent`, `workers` above 8,192, `load` outside 0..100, a `latency` or `jitter` that does not
  match the CRD's duration pattern, and an empty `volumePath` each return a structured refusal
  naming the parameter and its value; `O-004` leaves the live list, which reads **47**. (`v3.192`,
  finding 714)
- **What it does not claim.** That a cluster was started or a document applied: the schema is the
  CRD's published contract, pinned by digest, and an upstream rename is seen when the record is
  re-fetched. (`v3.192`, finding 714)

### The margin is read from the runs whose verdict is an exit code, as well as from the baselines (v3.193)

- **A failing run's longest test is measured against the same ceiling.** `verify-sites-are-sensitive.mjs`
  reads the decided mutant run of every claim -- including a run a budget stopped and a run that never
  recorded its mutant -- for its longest single test and divides by the budget that governs it (a file's
  own declaration when it makes one, the battery's 120 000 ms otherwise); a second sentence prints the
  longest such share beside the claimant sentence. (`v3.193`, finding 715)
- **A run that wrote no report is unmeasured, not zero.** The sentence names how many of the decided
  runs wrote a per-test report, and the fallback says how close a failing run came to its ceiling is
  unmeasured rather than printing 0%. (`v3.193`, finding 715)
- **The tests hold both sentences to a declared budget.** One fixture declares 30 000 ms and reports
  2 400 ms on its baseline and 6 000 ms on its mutant, expecting 8% and 20% -- so a denominator taken
  from the battery would fail the assertion. `O-023` leaves the live list, which reads **46**.
  (`v3.193`, finding 715)

### A reading carries the machine state, and an absent line reads as not measured (v3.194)

- **One line, fixed fields, `unknown` where a file is absent.** `scripts/machine-state.mjs` prints
  `RCA-MACHINE cpus=... load1=...` and the rest of `MACHINE_FIELDS` from `/proc/loadavg`,
  `/proc/meminfo`, the cgroup's `cpu.max` and `cpu.stat`; a field whose file does not exist prints
  `unknown`, and the parser returns `null` for it. (`v3.194`, finding 716)
- **A measured step prints it.** `verify-sites-are-sensitive.mjs` prints the line when it measures
  and not with `--list`; the job log carries it. (`v3.194`, finding 716)
- **The recorder attaches it to the reading.** `measure-ci-baseline.mjs` reads each job log through
  `GET /actions/jobs/<id>/logs` and stores `machine` beside the seconds in both files; a job whose
  log carries no line is stored as `null`, which reads as not measured rather than as a quiet
  machine. (`v3.194`, finding 716)
- **What it does not claim.** That the line explains a difference between two readings, or that
  every measured step prints it: only the sites battery does, and every other job is `null`.
  `O-141` leaves the live list, which reads **45**. (`v3.194`, finding 716)

### The margin clause counts the bounds whose movement is more than half their denominator (v3.195)

- **The population is printed, not left to be assembled.** `budgetSummary` counts the bounds whose step
  moved by strictly more than half the denominator their bound divides by, and prints the count in both
  states -- on the shipped tree `2 of the 22 bound(s) whose step moved` -- with the widest share named as
  the seconds it moved of the seconds it divides by. (`v3.195`, finding 717)
- **Strictly more than half.** A movement equal to half the denominator is not counted: `>=` would put it
  in a class named for exceeding it. (`v3.195`, finding 717)
- **A share of the denominator, not of the range.** Two bounds both over half -- 300 s of 400 s and 100 s
  of 100 s -- name the second, so a clause naming the widest difference fails the assertion. (`v3.195`,
  finding 717)
- **What it does not claim.** That the count is a verdict on any bound: `R10` is unchanged, and the
  narrowest bound is still the one the clause before it names. `O-140` leaves the live list, which reads
  **44**. (`v3.195`, finding 717)

### A stated suite budget covers every job that spawns the file (v3.196)

- **A budget read from one job does not bound the other.** `derive-openrca-archive.test.ts` declares
  `SUITE_BUDGET_MS = 30_000`; its comment records the 383 ms standalone, 1 008 ms coverage-job and the
  timeout at 4 000 ms in the lint job of run `51469301925`, where `verify-site-proofs` spawns five claimant
  files at a time. (`v3.196`, finding 718)
- **The gate reads the other side.** `check-test-budgets` holds the file's slowest test to at most half the
  stated budget, and the file's five cases run green under the raised declaration with no test case
  changed. (`v3.196`, finding 718)
- **What it does not claim.** That the budget makes the test faster or that the runner was idle; the red
  run is not recorded in `ci-readings.json` because the recorder refuses a conclusion other than success.
  (`v3.196`, finding 718)

### An in-row `#` in a shell block is read, and the block's key names the language (v3.197)

- **The key names the language.** `run:` opens a shell, so a `#` at the start of a word outside quotes
  in one of its rows is a comment (`echo hi  # why`, `${#items}` ends a word before one); a block opened
  by `path:` or `docs:` names no language this reader knows and its in-row mark stays content.
  (`v3.197`, finding 719)
- **Quoted, escaped and expansion marks are content.** `"a # b"`, `'a # b'`, `\#` and `${#x}` are not
  comments; the census still partitions every `#`, and the second reading counts `rowLeading` separately
  from in-row comments. (`v3.197`, finding 719)
- **What it does not claim.** That the reader parses every shell: it reads the one comment rule POSIX
  shells share. (`v3.197`, finding 719)

### The record's home is one directory deep, and a log below it is refused (v3.197)

- **A refusal, not a silence.** A directory under `docs/progress/` holding a file named like the record
  is refused by name; the record lives directly in the directory and a record in two places is what the
  numbering refuses. (`v3.197`, finding 720)

### A record table is found by its four columns in any order (v3.197)

- **The whole header is read.** A table whose first cell is `priority`, or whose header names all four
  record columns (`priority`, `item`, `state`, and `next step` or `next`) in any order, is refused under
  a heading the guard does not read; a table naming fewer than four columns passes. (`v3.197`, finding 721)

### A local action is refused a bound, because the workflow carries a path and not a program (v3.197)

- **No reading of the workflow can say what ran.** `budgetErrors` refuses a step whose `uses:` names a
  path (`./`, `../`, `/`) whether it states its own `timeout-minutes` or inherits the job's; a remote
  action still prices by repository and version. (`v3.197`, finding 722)

### An absent difficulty level defaults to the higher of `medium` and the floor (v3.199)

- **The default never disagrees with the floor.** `projectDifficulty` leaves a stated level alone and raises an
  absent one to the floor when the floor is higher; the published pair therefore satisfies
  `floor <= difficulty` for every case. (`v3.199`, finding 723)
- **What it does not claim.** That a stated level below the floor is repaired here: the corpus guard refuses it
  before any export exists. (`v3.199`, finding 723)

### Every bound prints its multiple over its own command's middle (v3.199)

- **The log is self-contained.** The middle clause lists every bound's multiple, nearest first, in the range's
  own precision; a bound whose command's middle is `0 s` has no multiple and stays out. (`v3.199`, finding 724)

### An exported function of a data module is taken by a test that imports it (v3.199)

- **No exemption route.** The exemption table and its proxy predicate are retired; `FORMERLY_EXCUSED` records the
  nine names the table once excused, and every one is still taken by a test. (`v3.199`, finding 725)

### Numbered section headings in the progress log use one separator (v3.199)

- **Punctuation is not a record.** The frozen volumes were normalized to `### Word · …` and the test holds all
  380 numbered section headings to that form; no number, finding or heading level moved. (`v3.199`, finding 726)

### The five code-level fault names reach the taxonomy and the census (v3.199)

- **The target writes the token.** `RCAEVAL_CORPUS_FAULTS` and `readCorpusFault` export all five names, the
  census prints them, and the RCAEval target keeps the upstream directory grammar. (`v3.199`, finding 727)

### A case record's `terms` stays a string-keyed map (v3.200)

- **One producer per key.** Every key the official aggregate reads is written by the per-case scorer
  and no second target reads another target's key; the summed `?? 0` is a guard for a sum, not a
  comparison. (`v3.200`, finding 728)

### A reading history gap is stated as a distance, not reconstructed (v3.200)

- **No recording from memory.** Rounds before the rule that require a closing reading keep no row;
  the green line states how many rounds back it compares. (`v3.200`, finding 729)

### A ledger count stays as written when the rule arrived later (v3.116)

- **Rules apply forward.** The five rows (`v3.116`..`v3.120`) that counted the log one behind stay
  as written; later rows are held by the rule. (`v3.200`, finding 730)

### A closure lives in the record that was live when it was written (v3.200)

- **One home per closure.** Closures written in a round's `### Left open` before v3.111 stay there;
  the record of closures covers post-split closures. (`v3.200`, finding 731)

### The workflow reader holds one indentation contract (v3.200)

- **The floor names what it cannot place.** A step, key or bound at another indent is refused by a
  sentence naming the line, not skipped. (`v3.200`, finding 732)

### An attempt's tip is recorded from the next attempt on (v3.201)

- **No invented commits.** The five attempts before the field keep `rev: null`; `publish-readings`
  states how many attempts name a tip, and an attempt never records the push that carries it. (`v3.201`, finding 733)

### The open-list stamp counts and closures attest the reading (v3.201)

- **Two different claims.** The stamp is recomputed arithmetic; the evidence a round read the list is
  the closure it writes, resolved through `Closed by finding N`. (`v3.201`, finding 734)

### An entry names no raising round (v3.201)

- **The ledger and the diff carry the change.** The residual's owner is recorded when it stops being
  open; entries keep their id and reason only. (`v3.201`, finding 735)

### A digit substitution cannot test which subject a count names (v3.201)

- **The subject is the sentence.** All 240 digit-leading assertions move red; the semantic half is
  repaired one assertion at a time and no mechanical rule claims it. (`v3.201`, finding 736)

### A silence sentence is a judgement the census checks in both visible states (v3.201)

- **A reason is not a deadline.** A silent noun printed again is refused; a noun with neither print
  nor sentence is refused; rounds absent are not counted. (`v3.201`, finding 737)

### A measured span is the record against a contradicting count (v3.201)

- **Repair the count, not the span.** A refusal names both numbers and the measured side; history
  stays in git, not in a per-row commit field. (`v3.201`, finding 738)

### The clauses written at `##` were held by no index and read by no rule (v3.202)

- **A `##` heading is standing or it is refused.** `acceptance-shape.mjs` declares the sixteen standing `##`
  sections (`STANDING`) and refuses any other `##` heading by name, with the `### <title> (vX.YY)` repair in
  the sentence; `##` used to end a clause silently, so the thirty-five clauses written there from v3.161 to
  v3.197 were read by no rule and held by no index. (`v3.202`, finding 739)
- **The index is a projection of every clause.** The thirty-five are `### <title> (vX.YY)` now (one records
  its widening: `(v3.163, widened at v3.166)`), and the index holds **121 clauses across 85 rounds** before this
  round's eight join them. (`v3.202`, finding 739)

### The acceptance file stays one, and a clause's case stays inside it (v3.202)

- **The address is in the clause's own body.** A clause whose case lived in another file would be a clause the
  gate's address rule cannot check; the index -- heading and round, no links -- is the rule list a reader
  scans, and sixteen standing sections carry no round because they state the rule as it stands. (`v3.202`, finding 740)

### The two spawners stay in `lint`, and what they cost is measured (v3.202)

- **One command is the step.** On this tree the seven other members cost 0.42 s together and
  `verify-site-proofs` 101.90 s; reading 89 measured the step at 163 s against `verify`'s 35 s prefix. A
  split in the same job cannot move the wall clock, and a separate job pays the prefix again. (`v3.202`, finding 741)
- **The comments count eight members now.** Two workflow comments that said "seven" are corrected; the bound
  is 19 min, 2.04x its slowest day (559 s), and the step's name still omits `unsafe shell` because a rename is
  refused before a run can record it. (`v3.202`, finding 741)

### A span that names its scope is held to that scope's count (v3.202)

- **17 spans name a scope, 111 do not.** From v3.181 a `new tests` row states the scope beside the span
  (`7,252 -> 7,277 core`); the reader holds a named span to that scope's count and refuses a mismatch naming
  the scope and both counts. (`v3.202`, finding 742)
- **The older spans stay records.** The 111 unnamed spans are not rewritten and are still derived from the
  round's own counts; at v3.201 127 spans end at the round's own count (126 core, 1 repo). (`v3.202`, finding 742)

### A delta-only row and a file's span stay counted, not reconstructed (v3.202)

- **What the gate counts, it prints.** 35 rows publish no before-count and 2 spans count one file; neither is
  read, and both are counted on the green line. (`v3.202`, finding 743)

### The mutation claim is single substitution (v3.202)

- **Every pair of its own was measured.** 78 pairs of the battery's thirteen substitutions, 78 red, 0
  survived at v3.57; a double edit neither of which is in the battery is a mutant outside the battery, and an
  assertion mutation is the sensitivity batteries' subject. (`v3.202`, finding 744)

### The export list proves existence, the coverage gate execution (v3.202)

- **No third instrument.** The enumeration holds every export to a name, `export-surface-enumerated.test.ts`
  asserts the core config's function threshold is 100, and `pack-manifest-completeness.test.ts` covers
  `index.ts`; how an export is exercised is per-file coverage. (`v3.202`, finding 745)

### The inventory stays derived, and `provedBy` is refused (v3.202)

- **Naming a test is a mutation to run.** At v3.153 thirty claims cost 282 s against 0.6-0.8 s for a single
  claim, and `--bail` took a paired run from 1382.7 s to 577.1 s; `derive-gate-sites` stays static (157
  sites across 69 scripts). (`v3.202`, finding 746)

### A window's endpoints are data where they are claimed (v3.203)

- **One data home.** 34 cases carry `window.start` and `window.end`; the corpus holds 138 checkpoints (91
  series, 11 derived, 26 configuration, 10 log), 5 episodes state their length as a parameter with role
  `episode`, and one configuration checkpoint cites `durationMinutes`, which the duration rule compares
  with the arithmetic of the window. No `windowRef` is added. (`v3.203`, finding 747)
- **Prose is description.** 22 strings outside the window and time fields name a clock time, 3 of them
  checkpoint descriptions, 17 checkpoint descriptions carry a duration word; the two spans v3.73 repaired
  were prose, and the gate does not claim to parse them. (`v3.203`, finding 747)

### The rehearsal's fourth step: two reds were a red tree (v3.203)

- **Five rehearsals, no third red.** Three greens at 267 / 262 / 263 s and two reds, both on a tree
  deliberately carrying a red test, ending `verify-site-proofs: FAILED -- 13 problem(s)`; the aggregate has
  eight members and this round's `pnpm lint` was green. (`v3.203`, finding 748)
- **The report stays as it is.** It names the step, directory, command and exit code; the step's words are
  inherited at the terminal, and no tail is buffered into the report. (`v3.203`, finding 748)

### The worker cap stays derived from the CPU allowance (v3.203)

- **3 workers here, by the allowance.** `availableParallelism()` 5 and cgroup v1 quota 4 give
  `workerCount(5, 4)` = 3; 2 workers was 7,183 of 7,183 green, 3 workers was 7,007 of 7,007 green in 92 s
  after three consecutive runs with four or five `STACK_TRACE_ERROR` files, and CI's 4-vCPU runner is green
  at the same count. (`v3.203`, finding 749)
- **No load-average cap, no per-file hook budget.** A count read from the host's load makes the verdict
  depend on another tenant; the four `beforeAll` hooks spawn no package manager or compiler and the
  failures moved across files. (`v3.203`, finding 749)

### A receipt names the tree a gate measured (v3.203)

- **A dirty start withholds the receipt.** `verifiedTree` returns `dirty` with HEAD's tree and the
  sentence that what ran cannot be pushed; `receiptDecision` withholds it for `starting-tree` and
  `verify:local` prints `receipt: none — <why>`. An untracked path is refused in both modes since v3.152.
  (`v3.203`, finding 750)
- **A ledger cannot carry its own tree's digest.** Adding the row changes the tree whose digest it would
  state; a verdict is not refused for a tracked edit, and the comparable identity is the receipt or the
  commit's tree. (`v3.203`, finding 750)

### The shard repositories publish the slice as a release artifact (v3.204)

- **Six releases, six pinned assets.** `openrca-telecom-dates-early` 1,037,283,986 bytes, `late`
  1,166,565,675, `market-cloudbed-1` 1,410,858,813, `cloudbed-2` 1,470,460,524, `bank-dates-early`
  1,518,274,185 and `late` 1,233,009,394, each a `dataset-v1/slice.tar.gz` under 2 GB; the registry reads
  17 assets, 17 pinned, 6 declared unfetchable, with `openrca-1.0` now fetchable. (`v3.204`, finding 751)
- **The fetch reads `.tar.gz`.** A real fetch of telecom-early verified its pin and extracted 5.6 GB;
  `fetch-official.test.ts` serves a real `.tar.gz` and asserts extraction and archive removal.
  (`v3.204`, finding 751)

### All five Chaos Mesh kinds inject on a kind cluster (v3.204)

- **Five of five `AllInjected`.** Run `51519114893` on `ubuntu-latest` with kind and Chaos Mesh 2.8.10
  passed `cpu`, `memory`, `disk`, `delay` and `loss`; the first run found the webhook refusing `errno 0`
  for `disk` and the status reader missing `status.conditions[]`. (`v3.204`, finding 752)
- **The defects are pinned.** `IOChaos` emits `errno` (EIO 5 default), `readInjectionStatus` reads
  conditions (`AllInjected`, `Failed`, `False`), and the new workflow runs the five documents without
  joining `ci.yml`. (`v3.204`, finding 752)

### The other five targets have verified public endpoints, and O-001 stays open (v3.204)

- **Endpoints, not yet fetch modes.** OpenRCA 2.0 on Hugging Face `anon-ops/ops-lite`, RCA100 on public
  OSS v1.1, AIOps2025 on GitLab (18 daily `.tar.gz`), Cloud-OpsBench on Hugging Face `LLM4Ops`, and
  ITBench-Lite on Hugging Face are verified; none is one archive the current fetch accepts.
  (`v3.204`, finding 753)

### The 92nd reading moves `lane-drift` to 43 (v3.205)

- **Reading 92 is recorded.** Run `51531477605` (commit `1455e3af42e1…`, 10 of 10 jobs, 96 steps, 2 of
  10 machine lines) is the 92nd entry in `golden-master/ci-readings.json`, and `lane-drift` prices 43
  eligible readings. (`v3.205`, finding 754)

### `answer-key-isolated` requires the criterion beside its scored value (v3.205)

- **Upstream's own task text passes; a leaked value still fails.** A query cell naming `root cause
  component`, `root cause reason` or `root cause occurrence` trips the check only when it also carries
  the value that criterion scores; all 51 upstream Telecom instructions passed the first real-slice
  round trip after the change, and the leaked-value tests stay red-first. (`v3.205`, finding 755)

### OpenRCA 1.0 round-trips 22 of 22 cases at `oracle=1.00` on the early Telecom slice (v3.205)

- **22 of 22 scored, 0 failed, 18,139,951 signals.** `gen-openrca-cases.mjs` derived 22 cases from the
  51 label rows inside `telecom-dates-early`'s five dates and `openrca-roundtrip.mjs` sliced, ingested,
  exported and scored them at `oracle=1.00` (51,861,093 rows read, 18,137,752 kept, peak heap
  3,837 MB); `fetch-official.mjs --asset` selects one slice of an anchor. (`v3.205`, finding 756)

### The OpenRCA 1.0 contract page names the window header and the current rule (v3.205)

- **`occurrence_window`, not `occurrence_datetime`.** The `query-header` check, the prediction onset
  note and the `answer-key-isolated` description in `docs/targets/openrca-1.0.md` match the exporter
  and scorer. (`v3.205`, finding 757)

### The 93rd reading moves `lane-drift` to 44 (v3.206)

- **Reading 93 is recorded.** Run `51545818799` (commit `e348b741ce6e…`, 10 of 10 jobs, 96 steps, 2 of 10
  machine lines) is the 93rd entry in `golden-master/ci-readings.json`, and `lane-drift` prices 44 eligible
  readings. (`v3.206`, finding 758)

### A slice may keep its telemetry under a cluster directory (v3.206)

- **Market's `Market/cloudbed-1/telemetry` is found, named and bounded.** `gen-openrca-cases.mjs` finds the
  telemetry root at depth one or two, writes `slice.telemetryRoot` and builds the case id from the full root
  slug; `openrca-roundtrip.mjs` reads it and refuses a root outside the slice. (`v3.206`, finding 759)

### A trace span with no source component is dropped and counted (v3.206)

- **Zero quarantine, `total = kept + dropped`.** A trace row whose `cmdb_id` is empty is not written; the
  table counts it as `dropped` (197 across `telecom-dates-late`), and a slice with one good span and one
  `CSF` row still scores 1.00. (`v3.206`, finding 760)

### OpenRCA 1.0 Telecom round-trips all 51 cases at `oracle=1.00` (v3.206)

- **22 early + 29 late = 51 of 51.** `telecom-dates-late` scored 29 of 29 (22,808,039 signals, 60,063,997
  rows read, peak heap 3,608 MB); the two Telecom slices together cover every Telecom label row.
  (`v3.206`, finding 761)

### The three OpenRCA 1.0 systems do not share a telemetry schema (v3.206)

- **Market and Bank are O-149.** Their metric and trace columns differ from Telecom's (Bank's trace has no
  span name or status column); the four slices hold 284 label rows and have not been round-tripped.
  (`v3.206`, finding 762)


### The 94th reading moves `lane-drift` to 45 (v3.207)

- **Reading 94 is recorded.** Run `51557676841` (commit `e77321accb2d…`, 10 of 10 jobs, 96 steps, 2 of 10
  machine lines) is the 94th entry in `golden-master/ci-readings.json`, and `lane-drift` prices 45 eligible
  readings. (`v3.207`, finding 763)

### The three OpenRCA 1.0 systems are adapted to one table layout (v3.207)

- **Market 70 + 78 of 70 + 78 at `oracle=1.00`.** `openrca-roundtrip.mjs` carries a `SCHEMAS` table per
  system, parses quoted metric names, normalises seconds and milliseconds, maps Market's mixed status
  codes, writes Bank's absent span name as `unknown`, and refuses an unknown system or missing column.
  (`v3.207`, finding 764)

### A window that crosses midnight ends on the next day (v3.207)

- **`23:30 to 00:00` is 15:30Z to 16:00Z.** `gen-openrca-cases.mjs` parses both wall clocks from the period
  string; every Market and Bank descriptor has `end > start`. (`v3.207`, finding 765)

### Two cases sharing a half-hour both receive the rows (v3.207)

- **13 shared pairs in `cloudbed-1` no longer leave the second case empty.** The slicer writes each row to
  every matching window instead of only the first; the red-first test expects two cases, two lines each.
  (`v3.207`, finding 766)

### All six OpenRCA 1.0 slices round-trip at 335 of 335, and the log tables stay O-150 (v3.207)

- **Bank 56 + 80 of 56 + 80; Telecom still 51 of 51.** Six slices: 335 of 335 at `oracle=1.00`, 0 failed,
  397,962,746 rows read / 156,816,033 kept / 197 dropped, 173,437,723 signals, 1,601 case files. O-149 is
  closed; Market and Bank's unread `log/` tables are O-150. (`v3.207`, finding 767)

### The 95th reading moves `lane-drift` to 46 (v3.208)

- **Reading 95 is recorded.** Run `51620943595` (commit `1ab8b6ae5862…`, 10 of 10 jobs, 96 steps,
  2 of 10 machine lines) is the 95th entry in `golden-master/ci-readings.json`, and `lane-drift` prices
  46 eligible readings. (`v3.208`, finding 768)

### OpenRCA 1.0's log tables are read through a streaming RFC 4180 parser (v3.208)

- **Market and Bank logs map to `timestamp,service,message`.** A character state machine read 64 KiB at a
  time handles quoted multi-line bodies, doubled quotes, CRLF inside quotes, blank records, a body across
  a chunk boundary, empty `cmdb_id` rows (counted as dropped) and an unterminated quote (refused by name);
  Telecom declares no log schema. (`v3.208`, finding 769)

### The slicer writes a MiB at a time instead of a row at a time (v3.208)

- **32 open writers flush per 1 MiB.** Replacing a stream write per row with a buffered `writeSync` keeps
  the log pass out of the thread pool. (`v3.208`, finding 770)

### Market round-trips both slices with the log tables (v3.208)

- **70 of 70 and 78 of 78 at `oracle=1.00`.** `cloudbed-1` 44,343,108 signals, 560 files, 59,388,046 rows
  read / 35,803,145 kept; `cloudbed-2` 55,083,103 signals, 624 files, 62,007,223 read / 43,655,524 kept;
  the log tables contribute 25,772,490 + 29,578,320 rows read, peak heap 3,601 MB. (`v3.208`, finding 771)

### All six OpenRCA 1.0 slices round-trip at 335 of 335 with the log tables (v3.208)

- **Bank 80 + 56 with logs and Telecom re-read.** Six slices: **335 of 335 at `oracle=1.00`**, 0 failed,
  474,220,065 rows read / 200,387,579 kept / 197 dropped, 226,993,539 signals, 2,027 case files; the log
  tables contribute 76,257,319 read / 43,571,546 kept. O-150 is closed; 10 entries stay open.
  (`v3.208`, finding 772)

### The 96th reading moves `lane-drift` to 47 (v3.209)

- **Reading 96 is recorded.** Run `51760863943` (commit `687dc7a11782…`, 10 of 10 jobs, 96 steps,
  2 of 10 machine lines) is the 96th entry in `golden-master/ci-readings.json`, and `lane-drift`
  prices 47 eligible readings. (`v3.209`, finding 773)

### OpenRCA 1.0's eight label tables are pinned registry assets (v3.209)

- **25 fetchable assets, all pinned.** `query.csv` and `record.csv` for Telecom, Bank and the two
  Market clusters are assets of `openrca-1.0` at the pinned Hugging Face revision, with measured
  bytes and sha256; the registry is 15,579 bytes and the metadata check stays under its ceiling.
  (`v3.209`, finding 774)

### A slice's label tables are fetched through the existing pins (v3.209)

- **`fetch-openrca-labels.mjs` maps six slices to four systems and renames the verified files.**
  Both label assets go through `fetch-official.mjs` (digest, retry and chunked hash stay in one
  script); `--plan` prints the two ids; ten tests drive the plan, the refusals and two loopback
  fetches; a real fetch verified 20,356 and 3,030 bytes. (`v3.209`, finding 775)

### `official-data.yml` dispatches one OpenRCA 1.0 slice (v3.209)

- **`openrca-1.0` anchor plus one of six slices; labels outside the artefact.** Guarded steps
  fetch labels into `$RUNNER_TEMP/labels`, derive descriptors and round-trip the slice with a
  12288 MB heap and a 240-minute bound; RCAEval-only steps carry the inverse guard; the artefact
  is named by the slice tag. Twelve tests hold five rules with six mutation controls, and the
  destination test grew to 19 tests. (`v3.209`, finding 776)

### The workflow header and O-001 describe the runner's OpenRCA round trip (v3.209)

- **"Does not run" is gone; the dispatch is stated.** The header names the dispatch, the
  labels-outside-the-artefact rule and the unfetchable five; `workflow-claims.test.ts` asserts
  the new wording; O-001 moves to 25 fetchable assets and stays open for the five remaining
  targets. (`v3.209`, finding 777)

### A dispatched run round-trips the OpenRCA slice on the runner (v3.209)

- **Run `51768653496` succeeded in 8 m 04 s.** Dispatched on `master` with `openrca-1.0` and
  `openrca-telecom-dates-early`: the three RCAEval-only steps skipped, the label fetch,
  descriptor derivation and OpenRCA round trip passed; **22 of 22 at `oracle=1.00`**, 18,139,951
  signals, 131 files, 6,063 MB peak heap, slowest case 24.8 s. The artefact
  `openrca-telecom-dates-early-round-trip` holds no label CSV. (`v3.209`, finding 778)

### The 97th reading moves `lane-drift` to 48 (v3.210)

- **Reading 97 is recorded.** Run `51770408069` (commit `ec7a55e…`, 10 of 10 jobs, 96 steps,
  2 of 10 machine lines) is the 97th entry in `golden-master/ci-readings.json`, and `lane-drift`
  prices 48 eligible readings. (`v3.210`, finding 779)

### The five-target endpoint table is a paginated listing, not a first page (v3.210)

- **`openrca-2.0` is 6,374 files / 2,872,924,770 bytes over 7 pages; `itbench` is 3,840 files /
  31,034,154,126 bytes over 5 pages; `cloud-opsbench` is 27,110 files / 3,841,554,302 bytes over
  42 pages.** Finding 753's 544-file and 692-file counts were 1000-entry API pages; the
  `openrca-2.0` "PAVE not published" reason is withdrawn because the tree carries `label.json` and
  `causal_graph.json`. (`v3.210`, finding 780)

### Three Hugging Face trees are pinned by listing digest and fetched with per-file verification (v3.210)

- **`golden-master/hf-trees.json` and `scripts/fetch-hf-tree.mjs`.** Each pin is a file count, byte
  total, page count and sha256 over the sorted `path<TAB>size<TAB>digest<LF>` listing; the script
  walks every page, refuses an unsafe path, a pin mismatch or a digest mismatch, fetches four files
  at once and retries 429/5xx with backoff and `Retry-After`. Eighteen tests cover it; a real
  fetch verified 6,374 files / 2,872,924,770 bytes in 12 m 09 s. (`v3.210`, finding 781)

### The L4 fetch axis reads tree pins and leaves a pinned tree's reading empty until measured (v3.210)

- **Seven pinned targets, four readings, three pinned trees, two unfetchable.** `check-l4-status.mjs`
  reads both registries and enforces only that a reading requires a pin; `official-assets.json`
  keeps 25 assets and 3 unfetchable entries. (`v3.210`, finding 782)

### Five slice dispatches produced no run, and no result is claimed for them (v3.210)

- **HTTP 204 is not a run.** Five `openrca-1.0` slice dispatches and a repeat of the known-good
  slice returned HTTP 204 with no workflow run appearing while observed; the six slices' local
  335 of 335 and the one dispatched run of finding 778 are unchanged. (`v3.210`, finding 783)

### The 98th reading moves `lane-drift` to 49 (v3.211)

- **Reading 98 is recorded.** Run `51781039764` (commit `348a658…`, 10 of 10 jobs, 96 steps, 2 of
  10 machine lines; `sensitivity` load 1.42 / 16,366,604 kB, `batteries` load 1.50 / 16,366,600 kB)
  is the 98th entry in `golden-master/ci-readings.json`, and `lane-drift` prices 49 eligible
  readings. (`v3.211`, finding 784)

### OpenRCA 2.0's required faults are described from the tree's own labels (v3.211)

- **473 descriptors from 455 instances, 0 refused.** `scripts/gen-openrca2-cases.mjs` projects
  `causal_graph.json` to service edges, walks a BFS chain from the faulting component and writes
  one `rca-bench-openrca2-cases/1` descriptor per required fault; `label.service_edges` agrees
  with the projection on 455 of 455 instances, 258 list-shaped `engine_config` records are
  cross-checked against `label.faults` and 197 string-shaped ones are counted as uncheckable, 29
  chains are empty and 18 instances are `process_applicable=false`. Sixteen tests drive the
  script's refusals and its ordering. (`v3.211`, finding 785)

### The OpenRCA 2.0 round trip reads the tree's parquet and scores 5 of 473 descriptors (v3.211)

- **5 of 5 at `oracle=1.00`, 14 of 14 steps with measured evidence.** `scripts/openrca2-roundtrip.mjs`
  reads ten parquet tables per instance through `hyparquet`, drops and counts empty-service rows
  (31,448), writes null/NaN metrics as the `'NaN'` marker and counts them (5,585), and admits
  `information`/`severe` as severity spellings; `PrimeCaseSource` carries a descriptor's causal
  chain and evidence checkpoints into `groundTruth`. Twelve tests cover the fixture and its
  variants; the real four-instance run scored five descriptors at `oracle=1.00` with
  81,394 / 81,394 / 90,847 / 95,888 / 574,028 signals and a 794 MB peak heap. (`v3.211`,
  finding 786)

### The site inventory moves to 165 sites, 75 scripts and 187 calls (v3.211)

- **Three `fail()` sites in two new gate scripts.** `gate-sites.json` moves from 162 sites across
  73 of 112 scripts / 184 calls to 165 sites across 75 of 114 scripts / 187 calls, throws stay at
  122, and the tally and proof gates hold the new counts. (`v3.211`, finding 787)

### The 99th reading moves `lane-drift` to 50 (v3.212)

- **Reading 99 is recorded.** Run `51790763383` (commit `f1a8358…`, 10 of 10 jobs, 96 steps, 2 of
  10 machine lines; `sensitivity` load 0.79 / 16,366,600 kB, `batteries` load 1.57 / 16,366,596 kB)
  is the 99th entry in `golden-master/ci-readings.json`, and `lane-drift` prices 50 eligible
  readings. (`v3.212`, finding 788)

### The JSONL ingest streams records instead of holding every parsed one (v3.212)

- **300,000 rows under a 192 MB heap.** `ingestFile`'s JSONL branch scans lines through a generator
  and builds signals as it scans, keeping the quarantine order (parse errors before rejections);
  the child-process regression test in `ingest.test.ts` fails with `heap out of memory` on the
  array form and passes with 300,000 signals on the streaming form. (`v3.212`, finding 789)

### The OpenRCA 2.0 round trip scores both small systems whole (v3.212)

- **192 of 192 at `oracle=1.00` on the default 2,096 MB heap.** The full 2.87 GB tree was fetched
  and verified, all 473 descriptors re-derived with 0 refusals, and the `hs` (160) and `otel-demo`
  (32) descriptors scored 192 of 192 with 17,409,239 signals, 243 of 243 steps with measured
  evidence, 639,651 empty-service rows dropped, 0 missing values and a 408 MB peak heap, after
  column projection, folded trace sums and per-case function scoping were added to the adapter.
  The 281 `ts` descriptors (430,050,644 estimated readings; largest 7,153,740) remain unread as a
  whole, with two large cases individually at `oracle=1.00` under a 6 GB heap. (`v3.212`,
  finding 790)

### The 100th reading moves `lane-drift` to 51 (v3.213)

- **Reading 100 is recorded.** Run `51802136647` (commit `e9cc68c…`, 10 of 10 jobs, 96 steps, 2 of
  10 machine lines; `sensitivity` load 1.32 / 16,366,600 kB, `batteries` load 1.80 / 16,366,596 kB)
  is the 100th entry in `golden-master/ci-readings.json`, and `lane-drift` prices 51 eligible
  readings. (`v3.213`, finding 791)

### A file body can be delivered as chunks, and the JSONL reader scans across seams (v3.213)

- **`FileBody = string | readonly string[]`.** `scanJsonlChunks` carries the unfinished tail of a
  line across a chunk boundary, numbers lines as the single-string reader does and keeps the
  quarantine order; batch formats join their chunks first. Six tests cover a seam mid-record, a
  seam mid-CRLF, a whitespace-only carried line and tail, batch joining, and prime with a BOM-led
  CSV and a chunked JSONL file; the core suite is 284 files / 7,647 tests. (`v3.213`, finding 792)

### The whole OpenRCA 2.0 corpus round-trips, 473 of 473 (v3.213)

- **281 `ts` descriptors at `oracle=1.00` under a 6,144 MB budget.** With JSONL bodies collected
  as 100,000-line chunks instead of one joined string, `openrca2-roundtrip.mjs` scored 281 of 281
  `ts` descriptors (275 instances) with 443,801,750 signals, 1,035 of 1,035 chain steps
  evidenced, 5,537,048 dropped rows, 347,017 missing values and a 5,230 MB peak heap; the
  6,055,037-reading instance that raised `RangeError` at finding 790 now passes at 4,595 MB. The
  192 `hs` and `otel-demo` descriptors re-ran on the default 2,096 MB heap at 192 of 192 with a
  366 MB peak. Together: 473 of 473, 461,210,989 signals, 1,278 of 1,278 steps evidenced.
  (`v3.213`, finding 793)

### The 101st reading moves `lane-drift` to 52 (v3.214)

- **Reading 101 is recorded.** Run `51816822412` (commit `a589f9c…`, 10 of 10 jobs, 96 steps, 2 of 10
  machine lines; `sensitivity` load 0.98 / 16,366,600 kB, `batteries` load 1.68 / 16,366,600 kB) is
  the 101st entry in `golden-master/ci-readings.json`, and `lane-drift` prices 52 eligible readings.
  (`v3.214`, finding 794)

### A fetch holds a stated number of files in flight (v3.214)

- **`--concurrency` sizes the pool from 1 to 32.** `fetch-hf-tree.mjs` runs at most N requests in
  flight (default 4), refuses five out-of-range values before a request leaves, and a timing fixture
  holds one in flight for a serial run and three for the default pool on a three-file tree. With 16
  in flight the full Cloud-OpsBench tree -- 27,110 files, 3,841,554,302 bytes over 42 listing pages
  -- downloaded with every digest verified in 707 s. (`v3.214`, finding 795)

### The Cloud-OpsBench taxonomy is the eight words the corpus writes (v3.214)

- **One word per IR category.** Over the 754 `metadata.json` files of
  `LLM4Ops/Cloud-OpsBench@6318b7dc5004` v1.0.1, `result.fault_taxonomy` takes eight values and no
  others -- `Scheduling_Fault` (164), `Runtime_Fault` (141), `Application_Code_Defect` (98),
  `Service_Routing_Fault` (91), `Startup_Fault` (86), `Performance_Fault` (76), `Admission_Fault`
  (58), `Infrastructure_Fault` (40). The table's `Service_Fault`, `Code_Fault` and shared
  `Runtime_Fault` refused 411 of the 754 real files at the structure check; the eight rows are now a
  bijection onto the eight words. (`v3.214`, finding 797)

### The whole Cloud-OpsBench corpus round-trips, 754 of 754 (v3.214)

- **754 of 754 at `oracle=1.00` on the default 2,096 MB heap.** `scripts/cloudopsbench-roundtrip.mjs`
  adapts all 754 cases (boutique 550, trainticket 204) -- `metrics.csv` with naive `+08:00` times,
  per-service `logs.json` as an array or a newline string in three line shapes, `alert.json` for the
  injection time -- then ingests, exports, checks the structure, compares the six metadata fields and
  runs the official regressions. 10,610,330 signals, 502,586 dropped lines, 2,862 missing rows,
  233 MB peak and 98,318 ms in total; 13 fixture tests hold the line shapes and the refusals.
  (`v3.214`, finding 796)

### The 102nd reading moves `lane-drift` to 53 (v3.215)

- **Reading 102 is recorded.** Run `51829472896` (commit `ed76a82…`, 10 of 10 jobs, 96 steps, 2 of
  10 machine lines; `sensitivity` load 0.96 / 16,366,600 kB, `batteries` load 1.57 / 16,366,596 kB)
  is the 102nd entry in `golden-master/ci-readings.json`, and `lane-drift` prices 53 eligible
  readings. (`v3.215`, finding 798)

### Prime ingest keeps a declared service id and accepts a non-service root cause (v3.215)

- **A declared service id is not duplicated, and a non-service root resolves.** `ingestPrimeDataset`
  registers the canonical `service:<system>/<name>` only when no declared service already owns that
  name, and vouches for every `extraEntities` name rather than services alone, so a root cause
  declared as a ConfigMap, Deployment or chaos object resolves without an invented service beside
  it. Three tests in `prime.test.ts` cover a declared service id as root cause, telemetry naming
  the same service, and a non-service root (108 tests). (`v3.215`, finding 799)

### The ITBench-Lite answer keys meet a subset YAML reader (v3.215)

- **31 bare documents and 4 `GroundTruth` wrappers, read by one grammar.** `itbench-roundtrip.mjs`
  reads block mappings and sequences, quoted scalars with escapes and multiline plain-scalar
  folding, refusing anything outside that subset with a line number; it opens the `spec` wrapper,
  collapses an exactly repeated group (Scenario-18) and an exactly repeated alert (Scenario-19),
  adds the three unlisted propagation endpoints as `external` entities, projects the eleven fault
  category words, and reads both metrics layouts (`pod_name` / `service_name`) at UTC with blanks
  and `NaN` counted as missing. A scenario defect throws `ScenarioRefusal` so the rest still
  round-trip. Thirteen tests in `itbench-roundtrip.test.ts` hold it.
  (`v3.215`, finding 800)

### A repeated token in a key does not halve the oracle (v3.215)

- **`rateOf` divides by the distinct expected tokens.** Scenario-1 states one propagation edge
  twice; the key's own answer scored `2/3` (`chainMatch` 0.5). The denominator is now
  `new Set(expected).size`; the new `official.test.ts` case failed at 0.5 before the change, and
  the suite is 130 tests. (`v3.215`, finding 801)

### The ITBench-Lite corpus round-trips, 35 of 35 (v3.215)

- **35 of 35 at `oracle=1.00`, 0 failed.** Over the fetched 29 GB tree, `scripts/itbench-roundtrip.mjs`
  scored every scenario with 22,460,756 signals, 34,909 missing rows, one repeated alert and one
  repeated group collapsed, and three dangling endpoints, on a 6,912 MB heap limit
  (`--max-old-space-size=6144 --max-semi-space-size=256`): 4,486 MB peak, 1,549,749 ms total
  (25 m 50 s; slowest Scenario-91 at 75 s). Thirteen tests hold the reader, the adapter and the
  per-scenario refusal. (`v3.215`, finding 802)



### The 103rd reading moves `lane-drift` to 54 (v3.216)

- **Reading 103 is recorded.** Run `51845295161` (10 of 10 jobs, 96 steps, 2 of 10 machine lines;
  `sensitivity` load 1.31 / 16,366,600 kB, `batteries` load 1.59 / 16,366,596 kB) is the 103rd
  entry in `golden-master/ci-readings.json`, and `lane-drift` prices 54 eligible readings
  (50..103). The slowest job was `sensitivity` at 373 s. (`v3.216`, finding 803)

### Twenty-five tests reach branch arms the suite had never driven (v3.216)

- **Every arm left in the report got a real input first.** Twenty-five new core tests cover the
  duplicate `same_as` edge, the unknown fault category that is not loosely reachable, the case
  with no level and no note, the third repeated case id, the rank outside the top three, the
  non-canonical inject time, the longest burst across a reset, the later anomalous sample that
  does not reopen a finished burst, the trailing blank line of a delimited file, the log without
  a message or severity and the trace without trace or span ids, the non-string Jaeger warnings
  and tags and non-string Loki label values, the OTLP resource without an attributes array or
  with a later `service.name` or an empty `stringValue`, the empty endpoint in a chain token,
  the transform without a template id and the third repeated transform id.
  (`v3.216`, finding 804)

### Five arms no input could reach are narrowed instead of tested (v3.216)

- **Five dead arms become unreachable by construction.** `score/modalities.ts` splits the
  corpus and export signatures so only the corpus side may report a refusal;
  `score/score.ts` checks the RCA100 topology shape in one guard; `transform/strategies.ts`
  and `score/official.ts` read a required capture group without an `undefined` check; and the
  last score target's `if (target === 'itbench')` false arm becomes a `switch` case that narrows
  `target` to `never` without inventing an arm. Behaviour is unchanged on every input.
  (`v3.216`, finding 805)

### The branch residual falls from 34 positions to two (v3.216)

- **Core coverage is 99.96 / 99.96 / 100 / 99.97.** `pnpm test:coverage` passed with 286 core
  files / 7,706 tests and 4 cli files / 220 tests. Two uncovered branch positions remain out of
  6,367 -- the `?? 0` fallback on `evidenceHits` and the `asNonBlank` non-string guard, both
  documented in `docs/progress.md` -- and three uncovered statements (the same guard and the
  `never` backstop at `src/score/official.ts:2070`). (`v3.216`, finding 806)

### The 104th reading moves `lane-drift` to 55 (v3.217)

- **Reading 104 is recorded.** Run `51875824816` (10 of 10 jobs, 96 steps, 2 of 10 machine
  lines; `sensitivity` load 0.74 / 16,366,604 kB, `batteries` load 1.26 / 16,077,504 kB)
  is the 104th entry in `golden-master/ci-readings.json`, and `lane-drift` prices 55
  eligible readings (50..104). The slowest job was `gates-audit` at 332 s. (`v3.217`,
  finding 810)

### Every runtime import in a published package is a declared dependency (v3.217)

- **The core manifest declares `zod`.** Seven core modules imported `zod` while only the
  root workspace manifest declared it, so the packed tarball failed outside hoisting with
  `ERR_MODULE_NOT_FOUND`. `zod` 4.6.7 moved into `packages/core/package.json` dependencies,
  and `publish-readiness.test.ts` holds every bare import in both packages to the declared
  runtime dependencies. (`v3.217`, finding 807)

### Both packages carry the metadata and contents npm provenance requires (v3.217)

- **Manifests, README, LICENSE and `prepack` are complete.** Both packages declare
  `repository`, `homepage`, `bugs`, `keywords`, `engines` and
  `publishConfig.access: "public"`, ship their own README and Apache-2.0 LICENSE, and pack
  through `pnpm pack` with `prepack` building the tree, which rewrites the CLI's
  `workspace:*` core dependency to the exact version. (`v3.217`, finding 808)

### Releases publish through OIDC with verified checksummed tarballs (v3.217)

- **`release.yml` splits verification from publishing.** The `verify` job runs without an
  OIDC token and uploads checksummed tarballs; the `publish` job alone requests
  `id-token: write`, verifies `SHA256SUMS.txt`, and publishes core then CLI on Node 24
  (npm >= 11.5.1). No npm token exists in the repository, and `docs/release.md` records
  the trusted-publisher fields and the four-place version rule. (`v3.217`, finding 809)

### The packages publish under the existing `@agentix-e` npm organization (v3.217)

- **The npm scope exists and the names follow it.** The first placeholder attempt returned 404
  `Scope not found` because `lambertyan` owns `agentix-e` and not `rca-bench-factory`. Both
  packages were renamed to `@agentix-e/rca-bench-factory-core` and
  `@agentix-e/rca-bench-factory-cli` with manifests, imports, workflow tarball names, release
  guide and tests updated, and the `0.0.0` placeholders were published under those names.
  (`v3.217`, finding 811)

### The trusted-publishing workflow is `release.yml` and the first release is `1.0.0` (v3.217)

- **Workflow filename and version match what npm and the tag require.** `.github/workflows/release.yml`
  (display name `Release`) is the trusted-publishing workflow, with trusted-publisher fields
  organization `AgentiX-E`, repository `rca-bench-factory`, workflow `release.yml`, empty
  environment and `npm publish` allowed. All four version places hold `1.0.0` (three
  manifests and `CLI_VERSION`), the tag is `v1.0.0`, `pnpm pack` names the tarballs
  `...-1.0.0.tgz`, and `docs/release.md`, `README.md`, `CONTRIBUTING.md`, both package
  READMEs and `publish-readiness.test.ts` agree. (`v3.217`, finding 812)

### The user guide covers installation, concepts, walkthrough, task recipes and troubleshooting (v3.217)

- **`docs/user-guide.md` is a complete entry point.** It documents installing the CLI and
  core library at `1.0.0`, a 60-second mental model, a task-based quick start, the
  end-to-end walkthrough, a command map for every `rca-bench` command, an export-target
  table, live-pull and official-data round-trip recipes, review workbenches, exit codes
  and troubleshooting, a documentation map and a glossary; its ten `bash` blocks are
  executed by `check-user-guide.mjs`. (`v3.217`, finding 813)

### The publish step hands npm an explicit relative tarball path (v3.217)

- **The `Release` workflow publishes both tarballs by path.** The first `Release` run
  (`51902625578`) passed `verify and pack` and failed at `npm publish "tarballs/...tgz"`
  because npm read the slash-separated spec as a GitHub `owner/repo` shorthand and ran
  `git ls-remote` (exit 128). Both publish steps now pass `./tarballs/...`;
  `publish-readiness.test.ts` and `docs/release.md` agree. Tag `v1.0.0` moved to the fix
  commit `f284ea8`, whose dispatched `Release` run (`51903769363`) published core then CLI
  `1.0.0` with SLSA provenance and `latest` moved to `1.0.0`. (`v3.217`, finding 814)
