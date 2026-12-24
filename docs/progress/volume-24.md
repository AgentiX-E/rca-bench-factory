## v3.164 — the lanes are placed by a table, and the recording refused the shape a split makes

`O-148` left exactly one question: the reshape pays **161 s**, but **where does the lane-to-battery
assignment come from**? A hand-placed split would be the second partition this repository has
refused by name -- `assignShards` exists so that the sites battery and the gate-cost table each have
one placement rule. This round answers with a committed table, one rule over it, and the queue that
rule derives. Getting there ran into a bound nobody had written down, and the bound is the more
interesting half of the round: **the recording could not describe a job created by a split** -- it
refused the truthful spelling twice, for two different reasons (findings 681 and 682) -- and an
unrelated arm turned out to have been looking at a **smaller workflow than the one that runs**
(finding 683).

**The table.** `golden-master/battery-lanes.json` prices the **20** steps the five battery jobs are
made of, from **one** reading -- reading 65, run `45973021889`, commit `3673a82d` -- and names that
reading in its own header (`reading`, `run`, `commit`, `measured`). So the only hand-written thing
is the *selection* of a run: `laneErrors` refuses a row whose seconds the named run did not record,
and it refuses a row whose `command` is not the command the workflow runs. **1,299 s** of battery
work in twenty rows.

**The rule.** `scripts/lane-costs.mjs` places them longest-processing-time first: the dearest unit
on the emptiest lane, ties broken by key, so the placement is a pure function of the table's numbers
and names rather than of the order somebody typed the rows in. LPT is a 4/3-approximation to bin
packing and is not claimed to be optimal. What it buys here is measurable against the queue that was
placed by hand, one battery at a time, each move argued on its own:

| queue | lane loads | spread |
| --- | --- | --- |
| placed by hand, one battery at a time (reading 64) | **443 / 376 / 371 / 134 / 115** | **3.9x** |
| placed by the table (reading 65) | **263 / 261 / 260 / 257 / 258** | **6 s, 2.3%** |

No five-lane split of **1,299 s** can put less than **259.8 s** on its heaviest lane (the dearest
unit is the type-miss probe at **211 s**, below the even share), and the table reads **263 s**:
**1.2%** off the bound. That is the whole of what a static table can be asked for, and the round
does not claim more -- this log has already recorded a table balanced to **0.1%** whose shards read
**16.1%** apart, because the seconds are the machine's day and the balance is the table's property.

**A unit is not always a step.** `python3 scripts/publish-battery-report.py` writes the report
`gate-tests-battery.py` produced and `actions/upload-artifact@v4` attaches that same file, so a lane
that placed them apart would publish under a job that never ran the battery and upload nothing. A
row may therefore carry a `group`, and a group is placed as one unit: its steps share a lane and
keep the table's order inside it. The shipped table has one -- `gate-tests-battery`, **96 s** across
three steps (**90 + 4 + 2**) -- and `laneErrors` refuses a group split across two lanes.

**The ids are addresses, not descriptions.** `R11` counts them, the recording is keyed by them, and
`moved` is defined by a step leaving one and arriving at another -- so a lane cannot be given a fresh
id in the same commit that empties its old one. `matchJobs` therefore tries all **120** assignments
of five lanes to the tree's five existing ids and keeps the one that leaves the most rows where they
already are, ties broken by the permutation that sorts first, so the answer does not depend on the
order the permutations were generated in. The cost is visible and is paid in the open: `batteries`
now holds the sensitivity battery's second shard and `sensitivity-shard` holds the gate-fail pair's
first, because those are the rows the matching kept in place. A reader would have read those ids as
descriptions, so every lane's `name:` now says `battery lane N of 5` and the description moved into
the table -- the id stayed put, which is what the recording needs, and the sentence saying what the
job does stopped pretending to be the id.

**A row says where it was measured, and that decides the order.** `from` is a fact about the reading
rather than about the plan, and `laneOrderOf` reads it: a lane writes the rows whose `from` is
itself first and the rest after them, in table order. The reason is `R8`: a step no recording has
measured *in its new job* is a step whose deadline would be argued from a sum with a hole, so it can
only sit at the end. The shipped queue obeys it -- `batteries` runs seven steps it measured and the
sensitivity shard last, `sensitivity-shard` runs two steps it has never run because that lane is new
work. Once a reading has measured a lane's steps inside that lane, every `from` equals the lane and
the rule collapses into the table's own order.

**The split.** `verify` is now two jobs. `coverage` runs the suite and the three steps that read the
report that suite writes; `verify` keeps the four steps that share nothing with them.

| job | ceiling | bounded steps | what it runs |
| --- | --- | --- | --- |
| `verify` | **32 min** | 4 | shells, build, type-check, lint |
| `coverage` | **31 min** | 6 | shells, build, the suite, published counts, the mutation suite, per-test budgets |

**12** steps moved: **8** batteries between lanes and **4** from `verify` to `coverage`. Every one
carries a `moved` entry naming the job it left, the bound it now has, and why that bound -- and a
rearrangement of this size is exactly what `R8`'s "a step that has not been measured in its new job
pays the floor" is for: the four batteries that went to lanes which had never run them are at
**3 / 3 / 13 / 30** minutes against measured **8 / 11 / 167 / 137** s, and the floor is what a lane
that has not measured a step can honestly be given. The settlement deletes those twelve entries and
the tenth job's promise: reading 66 measured every one of them in its new job, and a declaration of
"not yet measured" that outlives its measurement is a bound nobody checked -- so the file exists in
the commit that ships the split and not in the commit that records the run that settles it.

The prediction, from the table rather than from a hope: the head is the heaviest lane, **263 s**,
plus a **~21 s** prefix -- **~284 s** -- with `coverage` at **~242 s** and the rest of the queue
under both. Against reading 65's **451 s** that is **~167 s**. The **161 s** v3.163 priced was
against reading 64's **470 s**, and the difference between the two figures is which reading is the
baseline rather than a disagreement: the table bought **25 s** more than the even split v3.163
assumed, because the split it assumed was **288 s** a lane.

**Two runs, and the head changed lane.** The settlement commit's own run is reading 67, and it is the
sharpest evidence this round has, because it is the same ten jobs one commit later. The head moved from
`battery lane 5 of 5` (**313 s**) to `battery lane 2 of 5` (**314 s**), and the wall clock moved from
**317 s** to **318 s**. Over the nine readings before the reshape the head was three different jobs and
their wall clocks ran **429 -> 536 s**; here the head can change lane and the queue costs the same
second. That is a property of the **shape**, and the prices are visibly not: `Test with coverage` read
**217 s** in reading 66 and **133 s** in reading 67, the gate-fail shard **148** then **184 s**. A
lane's balance is the table's; its seconds are the machine's, and two runs of one tree say so.

**What the run said.** Reading 66 -- the run of the commit that ships this round -- read **317 s** of
wall clock against reading 65's **451 s**: **134 s** bought, where the table predicted **167 s**. The
head is a lane, as predicted, and it is **313 s** rather than **~284 s**. Subtracting each lane's
prefix, the five bodies read **188 / 225 / 242 / 283 / 286** against the table's **263 / 261 / 260 /
257 / 258** -- a **1.52x** spread where the table said **1.02x**. The reason is in the table's own
provenance and not in the rule: reading 65 was an afternoon in which the type-miss probe took **211 s**
and the round-trip battery **52 s**, and this run took **150 s** and **38 s** for the same two
commands, while the sensitivity pair went the other way (**114 -> 137 s** for the first shard,
**137 -> 155 s** for the second, **90 -> 99 s** for the gate-test battery). So the table over-priced
one lane by **75 s** and under-priced two by **26** and **28**, and the head followed the lanes that
grew. What survives that is the shape: the heaviest lane is **286 s** of battery work where reading
64's hand-placed queue had **443 s** in one job, and the **33 s** between prediction and measurement
is the drift a static table cannot buy. `coverage` read **247 s** against a predicted **~242 s**, its
suite step **217 s** against reading 64's **211 s** -- the split's price is stable to **6 s** across
three readings -- and the heaviest single step anywhere in the ten jobs is **155 s**, inside its bound
by a factor of **11**.

**Four defects, and three of them were in the readers rather than in the queue.**

**The lane assignment had no rule** (finding 680). The five lane bodies were **443 / 376 / 371 /
134 / 115** s after nine rounds of moving one battery at a time, and every one of those moves was
argued from the battery being moved. A partition placed that way is a partition whose provenance is
the order the arguments were made in -- the same shape as the split by `position % count` that
`assignShards` replaced in v3.157, one level up. The rule is now in the repository with the numbers
it reads, and a hand-placed table is refused by the table's own re-derivation.

**The recording refused the shape a split creates** (finding 681). `ci-declarations.json` allowed
either a **job promise** -- "this job has never run, here is its budget" -- or **step declarations**
for a job, and refused a file that had both. That refusal was written when a job promise was the
only way to describe an unmeasured job, so a step declaration for the same job could only be a
second, contradictory description of one gap. A split is the shape nobody imagined: the job is
unmeasured because it is new, and **some of its steps were measured -- in the job they left**. The
file now accepts the pair and refuses the overlap: one step, two owners, which is two answers to one
question. Measured on the round's own recording, this refusal was **46** sentences of
`check-ci-budget` before the shape could be expressed at all.

**A promise counted the steps that arrived** (finding 682). `R9` compares the steps a promise names
with the steps the job has, and the set it counted was every non-prefix step -- including the four
that had just arrived from `verify`. So the truthful promise (`coverage`'s own two: shells and
build) was refused for naming **2** where the job had **6**, and the only spelling the check would
accept was one that named two **measurements** as promises. The set now excludes the steps a
declaration already owns, which is what makes the honest file the accepted one: a promise is about
the job's own budget, and a bound that came with a step from another job is a measurement.

**An arm was reading a smaller workflow than the one that runs** (finding 683). The shells install
in every job that starts a suite is checked by an arm that asks which jobs start a suite, and the
reader behind it stopped at the command's first token: `node scripts/x.mjs` was followed, `pnpm
docs:check` was not. `artefacts` runs `pnpm docs:check`, which spawns a vitest through the doc
guards, so it had been starting a suite all along and the arm had never counted it -- installing
`zsh` and `bash` for a reason nothing stated. The reader now follows a command into `package.json`
(three hops, which is what `test:coverage` -> `--filter core test:coverage` -> `vitest run` costs)
and the equality stayed an equality instead of growing an exception: **8** jobs, then **9**.

**What the edits cost in counting.** `lane-costs.mjs` is a script with no `exit`, so
`gate-sites.json`'s `scanned` moved **103 -> 104** and the inventory did not: still **156** sites,
still **69** scripts carrying them, re-derived by `derive-gate-sites.mjs` rather than trusted. The
plan's pinned numbers in `gate-steps.test.ts` moved with the 12 steps, and each of them was retaken
rather than edited: `verify` **32 min across 4 step(s)**, `coverage` **31 min across 6**,
`sensitivity` **53 min across 7**, `batteries` **60 min across 8**, `batteries-heavy` **33 min
across 4**. `batteries`'s floor in `cold-tree-job.test.ts` fell **10 -> 7** commands because four of
its batteries left, and the claim it guards -- every command there names a script under `scripts/`
-- is unchanged; the floor exists so the claim is not made about nothing.

**What this round got wrong.**

1. **The first plan named the lanes semantically.** It read `sensitivity-shard` on the lane that
   holds both gate-fail shards, which is a description the id does not support and the matching
   does not choose. The repair was not to force the ids to match the work -- that would have meant a
   fresh id in the commit that empties the old one -- it was to stop letting the ids describe
   anything: `battery lane N of 5`, and the table is the place a reader learns what a lane holds.
2. **The table's group was noticed by the rule, not by the reading.** The first draft placed
   `publish` and `upload` where the placement put them, which was a different lane from the battery
   that writes the file they carry. A lane that uploads nothing is green, so nothing would have
   failed: the constraint had to be stated as a field before it could be refused, and it is now a
   unit rather than three rows that happen to be near each other.
3. **The re-derivation caught the placement, not the prices.** `laneErrors` checks that the table's
   own rule produces the table's own lanes, and the first hand-written version of the shipped table
   did not survive that: 211 s on the emptiest lane, then the 174 s row where the rule puts it. The
   lesson is the one the sites table already taught -- a table a reader can re-derive is a table
   whose author cannot quietly prefer a lane.
4. **The doc counts had to be split from the round that took them.** The ledger that measured
   **7,143** was still marked `(at v3.182)` when this round measured **7,179**, so two
   rounds claimed to be now. `check-doc-counts` had said so for a while; what it could not say is
   which of the two to date. Both are dated now, and only the newest round is "now".

### Readings

> Ledger for `v3.164`.

| item | value |
| --- | --- |
| the queue, as the table prices it | **1,299 s** over **20** steps in five lanes -- **263 / 261 / 260 / 257 / 258** -- against **443 / 376 / 371 / 134 / 115** placed by hand on reading 64 |
| where the table was read | reading **65**, run `45973021889`, commit `3673a82d`, `measured` 2026-11-27: one run, named in the table, and the only hand-written thing is the selection of it |
| the bound the placement is measured against | **259.8 s** a lane (1,299 / 5, and the dearest unit **211 s** does not raise it); the table reads **263 s**, **1.2%** off |
| the ids, and what they cost | **120** assignments tried, the one kept leaves the most rows in place; `batteries` gained the sensitivity shard 2 of 2, `sensitivity-shard` gained the gate-fail pair's first, and every lane's `name:` now says `battery lane N of 5` |
| the split | `verify` **32 min** across **4** bounded steps, `coverage` **31 min** across **6**; **12** steps moved, **8** batteries and **4** into the new job |
| what a run can be predicted at | head **~284 s** (**263 s** lane + **~21 s** prefix), `coverage` **~242 s**, against reading 65's **451 s**: **~167 s**, and v3.163's **161 s** was against reading 64's **470 s** |
| what the run of this commit read | **317 s** of wall clock, head `battery lane 5 of 5` at **313 s**, `battery lane 4 of 5` **305 s**, `coverage` **247 s**, `verify` **149 s**: **134 s** bought of the **167** predicted, and the **33 s** between them is the lanes' own drift |
| what the next run read, one commit later | **318 s** of wall clock with the head on a **different lane** (`battery lane 2 of 5`, **314 s**): the head moved, the queue did not. `coverage` **155 s** and its suite step **133 s** where reading 66 read **217 s** -- one command, two runs, one tree, **1.63x** |
| the lanes, as the run read them | bodies **188 / 225 / 242 / 283 / 286** against the table's **263 / 261 / 260 / 257 / 258** -- a **1.52x** spread where the table said **1.02x**; the type-miss probe **211 -> 150 s** and the round-trip battery **52 -> 38 s** in one lane, the sensitivity pair **114 -> 137** and **137 -> 155 s** in two others |
| the recording, before and after | a job promise beside a step declaration for one job was refused outright -- **46** sentences of `check-ci-budget` -- and `R9` counted **6** steps where the job owns **2**; the pair is now accepted and the overlap (one step, two owners) refused |
| the arm that was reading a smaller workflow | `artefacts` runs `pnpm docs:check`, which spawns a vitest through the doc guards, and the reader stopped at the command's first token: **8** suite jobs counted, now **9** |
| the edits' own counting consequences | `gate-sites.json`'s `scanned` **103 -> 104** with the inventory unchanged (**156** sites, **69** scripts), re-derived rather than trusted; `gate-steps` re-pinned **5** jobs (`verify` 32/4, `coverage` 31/6, `sensitivity` 53/7, `batteries` 60/8, `batteries-heavy` 33/4) |
| `core` test suite | **265 files, 7,179 tests passed** (at v3.164) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` |
| `cli` test suite | **4 files, 187 tests passed** (at v3.164) |
| repo test suite | **269 files, 7,366 tests passed** (at v3.164) |
| new tests | **7,143 -> 7,179, +36**: **35** in `battery-lanes.test.ts` (the unit, the rule, the matching, the reader's refusals, the plan against the workflow, the order, the prefix, the shipped plan, and a second table the reader must also accept) and one net in `ci-budget.test.ts` -- the overlap refused, the pair a split needs accepted |
| test lines | **123,970 -> 124,474 core** |
| `Tracked files` | **689 -> 692**: `scripts/lane-costs.mjs`, `golden-master/battery-lanes.json` and `packages/core/test/battery-lanes.test.ts`. `golden-master/ci-declarations.json` was written by this round and deleted by its own settlement -- the twelve `moved` entries and the tenth job's promise are declarations of a state, and the run of the commit that ships them is the thing they were waiting for (`R9`: a promise that outlives its measurement is a bound nobody checked) |
| CI | run `46002813607` on `fc158de`: **10 of 10 jobs success**, **318 s** of wall clock (the head is `battery lane 2 of 5` at **314 s**), reading **67** -- the second run of the ten-job queue, one commit after reading 66, and the one that shows the head changing lane without the queue changing cost |

### Left open

- `O-149` · **A call states its ceiling and not its patience.**
  Unchanged from v3.163, and no part of this round touched it: every adapter sends `max_tokens` and
  none sends an `AbortSignal`, so a connection that is accepted and never answered is bounded by the
  job's ceiling rather than by the call. `[open: what timeout a generation may be given, given that nothing in this repository has measured a slow-but-valid completion to size one against, and that a timeout which fires on the harmless case is the shape this log has refused twice]`
- `O-150` · **A lane's price is one reading, and the lane the table balanced is not the lane the runner ran.**
  The table priced the five bodies at **263 / 261 / 260 / 257 / 258** s from reading 65; reading 66, the
  run of the commit that shipped it, read **188 / 225 / 242 / 283 / 286** -- a **1.52x** spread where the
  table said **1.02x**, because one lane's type-miss probe read **211 -> 150 s** and the round-trip battery
  **52 -> 38 s** while the sensitivity pair read **114 -> 137** and **137 -> 155 s**. The placement is a
  rule and the balance is a property of the table; the seconds are the machine's day -- reading 67, one
  commit later, put the head on a **different lane** (**314 s**) with the wall clock at **318 s**, and read
  `Test with coverage` at **133 s** where reading 66 read **217 s** for the same command on one tree. `[open: whether the placement should be re-derived each round from the run that ships it -- which buys a head 30 s closer and costs a table whose prices are never the same twice -- or stay one named reading with its error printed, and whether a required check named by its display name outside this repository has to be renamed now that every lane's name says `battery lane N of 5`]`

## v3.165 — a price is a matcher, and a drift is a ledger, not a sentence

The question `O-150` left open was whether to re-derive the lane placement from the run that
ships each round. Its premise was never tested. This round tested it and found it false: the
placement rule is sensitive to seconds, so re-deriving from readings **65**, **66** and **67**
gives **three different shapes** for the same twenty commands. "Re-derive each round" is not a
correction of one plan -- it is a different plan each round, with the workflow, the `moved`
entries and every `R8` order rewritten to follow it. The answer is therefore to keep the one
named reading, and to stop keeping the drift in prose: `lane-costs.mjs` now derives it from the
readings ledger, and `lane-drift.test.ts` pins the numbers a reader quotes.

**Finding 684 -- the price had two spellings.** `laneErrors` decided which step of a reading a
table row names with an inline filter: prefer the step named like the row, else the only step
running the command. The drift instrument needed the same decision. Writing it a second time
is the defect behind finding 558 one level down -- two readers of one fact, free to disagree.
`priceOf` is now the single matcher: both the plan check and the observation call it, and a
table price and an observed price cannot name different steps. The three refusal sentences are
unchanged; a dead `seen` map in the price loop went with the rewrite.

**Finding 685 -- the drift lived in a sentence, in two units.** The progress volumes said
reading 66 measured the five bodies at **188 / 225 / 242 / 283 / 286** s. Those are *job wall
clocks with the prefix removed*. The readings ledger, priced under the table's fixed shape,
gives **188 / 224 / 242 / 283 / 285** -- *the sum of the step seconds*. Both are legitimate;
quoting them in one sentence as one population was not. `observeLoads` fixes the shape and
re-prices it from a run, refuses a reading that cannot price all twenty batteries, and names a
row whose command ran twice under names it does not carry. `observeDrift` walks the ledger,
skips the **49** readings that predate the ten-job tree, and measures the **19** that can pay
for the whole shape. The head drifted **263 -> 285 (+22)** and the spread **6 -> 97 (+91)**;
those numbers now have a test that fails if the ledger or the rule changes.

**What it deliberately does not do.** It does not call the job wall clock a sum of steps, and
it does not call a partial observation a measurement. A reading that runs a different tree is
skipped, not reported as a short lane. The 286 in the v3.164 ledger stays as the wall clock it
was; the 285 here is the ledger's own sum, and `lane-drift.test.ts` is where each is owned.

### Readings

> Ledger for `v3.165`.

| item | value |
| --- | --- |
| the matcher, once | `priceOf` returns `{found, ambiguous, seconds, count}`; a named step wins, else the only step under the command, else `seconds: null`; both `laneErrors` and the observation use it (finding 684) |
| an observation, not a re-placement | `observeLoads` keeps the table's `lane` for every step and only re-prices it; a reading that cannot price all **20** rows is refused, not summed |
| the ledger, as a population | `observeDrift` walks **68** readings, skips **49** that cannot price the shape, measures **19** (readings 50..68); the table's reading **65** is the prediction and its drift is **0** |
| prediction, re-derived | the shipped shape reads **263 / 261 / 260 / 257 / 258**, head **263**, spread **6** -- the same numbers `battery-lanes.test.ts` pins, now from one matcher |
| what reading 66 paid | the run that shipped the table read **188 / 224 / 242 / 283 / 285** under the fixed shape: head **+22**, spread **+91** against the prediction. The v3.164 prose wrote **286** for the last lane from the job's wall clock; this row is the ledger's sum of steps, and the two are named apart |
| what the run that shipped this instrument paid | reading 68 (run `46018087375`, this round's CI) read **322 / 261 / 312 / 321 / 242**: head **+59**, spread **+80**, and the head moved to lane 0 -- the third head lane in three settlement runs. The shape stayed fixed; the machine did not |
| why no re-derivation | `shapeSignature` over readings **65 / 66 / 67** returns **3** distinct shapes from the same twenty commands: the placement moves with the seconds, so re-deriving is a new plan each run |
| `core` test suite | **266 files, 7,197 tests passed** (at v3.165) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.165) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.165) |
| repo test suite | **270 files, 7,384 tests passed** (at v3.165) |
| new tests | **7,179 -> 7,197, +18**: twelve unit cases in `lane-drift.test.ts` (one matcher, fixed-shape observation, ledger drift, shape sensitivity), five shipped cases that read the ledger and pin the drift and the three-shape result, and one settlement case for the run that shipped the instrument |
| test lines | **124,474 -> 124,720 core** |
| `Tracked files` | **692 -> 693**: `packages/core/test/lane-drift.test.ts`; no new script or golden file -- the table's existing test is the ledger's guard, the way `battery-lanes.test.ts` has always guarded the plan |
| CI | run `46002813607` on `fc158de`: **10 of 10 jobs success**, reading **67** -- the recording this round measures against; the run of the commit that ships the drift instrument is the one that closes `O-150`'s ledger row |

### Left open

- `O-144` · **A title is not an address: a formatted test title has no position, and the reader that needs one guesses the file.**
  Untouched this round: the drift instrument reads whole commands and step names, not suite
  titles, so it neither depends on nor repairs the title-position question. `[open: whether a
  file that uses a formatted title must state its clock on the suite, since a suite's number is
  the only clock a reader without a position can place]`

## v3.166 — a call states its patience, and the number is the caller's

`O-149` had been left open twice. Both times the reason was not a missing constant but a missing
measurement: no run in this repository has ever recorded a slow-but-valid completion, so any
timeout baked into the instrument risks firing on the harmless case this log has refused twice.
This round kept the number the caller's and built the mechanism around it. One `timeoutMs` field in
the provider-agnostic options shape travels unchanged through the registry to all three adapters
and the derive script; one `RCA_BENCH_LLM_TIMEOUT_MS` variable names it in the workflow. Stating no
timeout keeps the behaviour this repository measured before, so nothing changes for a caller that
has not sized one.

**Finding 686 -- the two meanings of a timeout had no single writer.** An adapter could attach a
signal with one reading of what a timeout is while the plan check held another. `requestSignal` is
now the single place that turns a stated number into an `AbortSignal`, the shape finding 684 used
to give a price one matcher. It refuses zero, a negative number, `NaN` and infinity -- a signal
that aborts instantly is a false red, not a bound -- and is built per request, so a long-lived
provider cannot reuse a signal that already fired. This round caught that latter bug in its own
first implementation and corrected it before the tests went green.

**What it deliberately does not do.** It does not choose a default duration. A request that states
no timeout carries no signal, which is exactly the behaviour of every run measured so far; the
number a generation may be given remains the operator's, to be sized against a slow-but-valid
completion this repository does not yet have.

### Readings

> Ledger for `v3.166`.

| item | value |
| --- | --- |
| the patience, once | `requestSignal` returns an `AbortSignal` for a positive finite `timeoutMs`, `undefined` when unstated, and refuses zero / negative / `NaN` / infinity; every adapter and the registry call it (finding 686) |
| the number, caller-stated | one `timeoutMs` in `LlmProviderOptions`, forwarded by `createLlmProvider` to all three adapters, read from `RCA_BENCH_LLM_TIMEOUT_MS` by `derive-fault-golden.mjs` and named in the workflow beside the model |
| a hung endpoint, cut off | `llm-timeout.test.ts` opens a local server that accepts the connection and never answers; the call rejects at the stated patience, far under the job's bound, with no mock and no baked-in duration |
| what stays unchanged | an unstated timeout carries no signal, so every previously measured run keeps its behaviour; no slow-but-valid completion has been measured against which to size a default |
| `core` test suite | **267 files, 7,209 tests passed** (at v3.166) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.166) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.166) |
| repo test suite | **271 files, 7,396 tests passed** (at v3.166) |
| new tests | **7,197 -> 7,209, +12**: nine in `llm-timeout.test.ts` (the three refusals, the two wire cases, Anthropic, all providers through the registry, the hung server and the neutral variable) plus three dynamic cases the new `timeout.ts` module and its exported symbol add to the export-surface and classification batteries |
| test lines | **124,720 -> 124,878 core** |
| `Tracked files` | **693 -> 695**: `packages/core/src/llm/timeout.ts` and `packages/core/test/llm-timeout.test.ts`; no golden file added -- the shipped tables are re-derived, not grown |
| what was re-derived, not grown | `gate-sites.json` carried **156 / 156** annotations at the same **156** sites (the derive script's fatal lines moved **252 -> 260**, **255 -> 263**, **77 -> 78**); `sensitivity-costs.json` renamed the three witness keys to match; the tally's continuation pin moved with them |
| CI | run `46018087375` on `9a6e5d2`: **10 of 10 jobs success** -- the recording this round measures against; the run of the commit that ships the patience is the one that closes this row |

### Left open

- `O-144` · **A title is not an address: a formatted test title has no position, and the reader that needs one guesses the file.**
  Untouched this round: the patience instrument reads request options, not suite titles, so it neither
  depends on nor repairs the title-position question. `[open: whether a file that uses a formatted
  title must state its clock on the suite, since a suite's number is the only clock a reader without
  a position can place]`

## v3.167 — a formatted title is the call that wrote it, and its clock is that call's

### The claim

`testOffset` resolves a test's position by matching the printed title to a literal call.
`it.each([...])('rejects %s', ...)` prints an instance (`rejects 1`) the source never spells, so
the call could not be found, and `budgetInForce` fell back to the file's first suite and then to
its largest number. On a file whose first suite states 40 000 and whose formatted test lives in a
second suite stating 10 000, the reader reported 40 000 -- four times the clock that decides the
verdict, the false-green direction this corpus refuses. `O-144` named this twice and was left open
both times; the second left open asked whether a file using a formatted title must declare on its
suite, because a suite's number is the only clock a reader without a position can place.

### The repair

A `each` table expands to many cases, but every case is written at the one call that holds the
template. Matching a printed instance back to that call is therefore exact, and it is the third
answer the two left-open questions did not name: neither pairing the nth call with the nth printed
name (a filtered table breaks that) nor requiring a suite declaration (a file can state its clock
on the test itself). `formattedTitlePattern` turns a template's verbs -- `%s`, `%d`, `%i`, `%f`,
`%j`, `%o`, `%O`, `%#` and `$property`, with `%%` literal -- into a suffix matcher whose literal
parts must agree byte for byte; a `%` that is not a verb stays literal, so `100% done` is not a
wildcard. `locateTest` returns the matched call's position *and* the span it matched; the ancestor
chain is cut by that span, not by the template's length, which is why an instance with spaces
(`rejects one`) resolves. A spelled chain that disagrees vetoes the unique-candidate fallback
rather than handing the title to the wrong suite. `budgetInForce` then reads the own timeout,
the innermost suite, and the file default **by the located call's position** (`testBudgetAt`), so
a formatted test stating 120 000 on itself keeps it instead of inheriting its suite's 10 000.

### Falsification

`timeout-budget.test.ts` gains real cases over source strings: two instances of one `each` call
both resolve to that call's second suite (10 000, not the first suite's 40 000); several verbs and
a `$property` in one template; a formatted test's own timeout over its suite; an instance with a
spelled-but-different ancestor chain refused; and a literal `100%` left exact. The old arm that
published "the largest number a file states" is kept and re-pinned against a title no call spells
at all, so closing this entry does not delete the fallback -- it narrows it to titles with no
position. No mock, no fixture file added; the suite is red on the first implementation (the
instance was cut by the template's length) and green after the span-based repair.

### What is not claimed

That every formatted title is located. An instance whose template's literal words disagree, or
whose spelled ancestor chain names a different suite, is left unplaced and the gate still prints
its fallback as a guess. No test in this tree states a timeout on a formatted `it.each` call, so
the "own timeout by position" arm is proved on a fixture and not reported as a corpus reading.

### Readings

> Ledger for `v3.167`.

| item | value |
| --- | --- |
| the position, once | `locateTest` returns `{ open, matched }`; `testOffset` returns the open position, and the cut for the ancestor check uses `matched` so a template and its differently-long instance agree on the chain (finding 687) |
| a formatted title | `formattedTitlePattern` matches `%s/%d/%i/%f/%j/%o/%O/%#` and `$property`, `%%` literal, a stray `%` literal; no pairing by nth call, no new declaration required |
| the clock, by position | `budgetInForce` reads `testBudgetAt(located.open)`, then `suiteBudgetOf`, then `setConfigBudget`, so a formatted test keeps its own 120 000 over its suite's 10 000 |
| a veto, not a guess | a spelled ancestor chain that disagrees vetoes the unique-candidate fallback (finding 687) |
| the fallback, kept | a title no call matches still takes the file's largest number, re-pinned on a title the source spells nowhere |
| `core` test suite | **267 files, 7,214 tests passed** (at v3.167) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.167) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.167) |
| repo test suite | **271 files, 7,401 tests passed** (at v3.167) |
| new tests | **7,209 -> 7,214, +5**: one reworked case that now locates a formatted instance, plus four cases in the new describe (both instances, verbs and `$property`, own timeout, vetoed chain, literal `%`) |
| test lines | **124,878 -> 124,982 core** |
| `Tracked files` | **695**, unchanged -- two tracked files edited, no golden file or new source added |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **124,982**, `Tests` **7,214**); `golden-master/doc-counts.json` re-measured from the coverage reports (core 7,214, cli 187, repo 7,401); the four v3.166 current-state rows dated `(at v3.166)` so only v3.167 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |

### Left open

- `O-144` · ~~**A title is not an address: a formatted test title has no position, and the reader that
  needs one guesses the file.**~~ **Closed by finding 687**: a formatted title has the position of the
  call that wrote its template, and the reader no longer guesses the first suite or the largest number
  for it. The other live entries are untouched.
## v3.168 — a declared survivor that turns red is caught, and the count must say so

`_measure` prints seven verdict counts in one summary. Six are tallied while rows are decided -- `caught`,
`survived`, `inert`, `timed_out`, `unparseable`, `unattributed` -- and one, `redundant`, was written from
`len(EXPECTED_SURVIVORS)`, the size of a declaration. The two kinds of number agree only while every declared
survivor survives. A row in `EXPECTED_SURVIVORS` declares no witness (finding 673's rule: "an injection declared to
survive declares no witness"), and `attribute` returns CAUGHT for an empty witness whenever the suite goes red -- so
the day the guard behind a "redundant" injection starts to hold, that row earns CAUGHT, `caught` rises by one, and
`redundant` stays at the declaration size. The report then claims one more verdict than there are injections and
counts the same row under two names. `O-143` named the battery's cost as the head of the workflow's queue; this is a
defect in the same instrument found by reading its summary against `attribute`, not by a red run.

### The claim

A verdict count is tallied on the verdict path, not read from a table that happens to have the same length on an
ordinary day. This is finding 685's "a number whose subject is a different population" one layer out: the
declaration is a statement about what the tree intends, the count is a statement about what the run observed, and
putting both in one summary under one unit is what let them disagree in silence. The field is also one the workflow
does not read -- the exit status (the `survived or inert or timed_out or unparseable or unattributed` branch) never
included `redundant` -- so a wrong value had no reader to catch it.

### The repair

`redundant` is initialised with the other six counters at the top of `_measure` and incremented only on the
REDUNDANT path. The summary field and the printed line both read that counter. The field now obeys the same
invariant as its neighbours: the verdicts partition the injections. A declared survivor that turns red is reported
once, as CAUGHT; `redundant` counts the rows actually judged redundant, which on today's tree is the one that does
survive.

### Falsification

`gate-test-battery-redundant.test.ts` drives the shipped `_measure` over a scratch gate whose mutation the stub
runner answers red. Only the child that would be vitest is a stand-in (vitest invoking the battery invokes vitest,
measured in `gate-test-battery-timeout.test.ts`); the verdict loop, `attribute` and the summary are the shipped
module's own. Four assertions: the row is judged CAUGHT; `redundant` is 0, not the declaration size 1; the seven
verdict counts sum to the one row; the printed line says "0 redundant (expected)". On the shipped code three were
red -- `redundant=1`, sum `2` for one injection, line said "1 redundant"; after the repair all four pass. The other
seven battery test files (81 tests) stayed green. No mock, no fixture file; the scratch gate is written by the test
and removed with it.

### What is not claimed

That every declared survivor will be caught, nor that the count ever disagrees on today's tree -- the shipped
`EXPECTED_SURVIVORS` holds one row that does survive, so the published report is unchanged by this repair. The defect
was found by reading the summary against `attribute`, not by a red CI run; the test exercises the disagreement on a
driven row. A cosmetic extra `)` in `verify_expectations`'s non-writing line (`aim OK (65 injection(s) aimed at a
recorded test))`) was observed but left unchanged, because this round repairs only what a failing test holds down.

### Readings

> Ledger for `v3.168`.

| item | value |
| --- | --- |
| the count, on its path | `redundant` initialised beside the six tallied verdicts and incremented only on the REDUNDANT branch; summary and printed line read the counter (finding 688) |
| what a red survivor earns | an empty witness makes any red CAUGHT in `attribute`, so a declared survivor that turns red is counted as CAUGHT once, never also as redundant |
| the partition | the seven verdict counts sum to the number of injections; `gate-test-battery-redundant.test.ts` pins sum = 1 for one driven row |
| `core` test suite | **268 files, 7,218 tests passed** (at v3.168) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.168) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.168) |
| repo test suite | **272 files, 7,405 tests passed** (at v3.168) |
| new tests | **7,214 -> 7,218, +4**: one file `gate-test-battery-redundant.test.ts` driving the real `_measure`, four assertions on the verdict |
| test lines | **124,982 -> 125,120 core** |
| `Tracked files` | **695 -> 697**: the new test file and the new `volume-23.md` this round opened; no golden file or new source added |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,120**, `Tests` **7,218**); `golden-master/doc-counts.json` re-measured (core 7,218, cli 187, repo 7,405); the four v3.167 current-state rows dated `(at v3.167)` so only v3.168 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 688 added under "An injection is aimed at the test that noticed it"; the stale `O-145` positional-shard sentence corrected to finding 675's division |

The live list is untouched this round: this repair fixes a verdict-count defect in the battery, not the queue cost
`O-143` names. No entry is closed, so this round writes no closure record.

## v3.169 — a failed-publish test aimed at a network this suite does not own

`publish-battery-report.test.ts::a publish that was attempted and failed exits non-zero` passed a fake token to
the **live** `api.github.com` and asserted a fast 403. That verdict belonged to a network this suite does not
own. On CI the endpoint answers 403 and the script exits 1; in this sandbox the same endpoint is intercepted and
answers **502 after 30 s**, and 502 is retryable (`retryable(status) = status >= 500`), so the script took all four
attempts -- 4 x 30 s plus backoff -- past the child's 60 s budget. The test died as a stall before reaching its
assertion (`expected null to be 1`), `stall-watch` added a 45 s budget refusal, and vitest reported an unhandled
`onTaskUpdate` timeout. A clean baseline run failed **1/7,218** on this file; the same single-file failure
reproduced twice. This is not a flaky test to excuse: it is a verdict about an environment, not about the script.

### The claim

A test that asserts a script's exit on a failed publish must make the failure itself, not borrow one from an
endpoint outside the tree. The assertion is about the script -- that an attempted-and-failed publish exits 1 and
reports a broken channel -- and only a failure produced inside the test keeps that subject. The script's behaviour
is correct and was left alone: retrying 5xx is finding 87's design, and the 502 here is a genuine retryable answer.

### The repair

The test now uses the `serve` loopback stand-in already in the file (the one behind the other seven publish
scenarios) to answer a real 403 from the real HTTP stack through `RCA_BENCH_PUBLISH_API`, and drives the shipped
script with the async `runAsync` helper so the in-process server can answer. No mocking library, no new fixture.
A fourth assertion pins that a 4xx produces exactly one `/git/blobs` write -- a retry of a considered answer is
itself a defect. The `NETWORK_TIMEOUT_MS` docstring was corrected: it still describes the 60 s spawn budget and
the throttle inflation it was measured for, but no longer claims two tests call the live endpoint.

### Falsification

On the shipped tree the test failed at 60 s twice (`status=null`); after the repair the whole file passes
**13/13 in 1.2 s**. The cascade was then chased to its cause: `check-repository-table` refused the `Test lines`
row (a test file grew by 24 lines), which made `check-unit-nouns` refuse to census a red gate. Re-deriving the
table to **125,145 core** clears both. The new assertion is sensitive: restoring a retry on 403 would push the
`/git/blobs` count to 2 and turn it red.

### Readings

> Ledger for `v3.169`.

| item | value |
| --- | --- |
| the subject | a failed publish exits 1; the failure is produced by a loopback 403, not borrowed from a live endpoint (finding 689) |
| the stand-in | `serve` answers a real 403 through the real Python HTTP stack; `runAsync` lets the in-process server answer; no mock, no new fixture |
| the retry bound | a 4xx is the endpoint's considered answer: exactly one `/git/blobs` write, asserted on the recorded calls |
| `core` test suite | **268 files, 7,218 tests passed** (at v3.169) -- the test was rewritten, not added |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.169) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.169) |
| repo test suite | **272 files, 7,405 tests passed** (at v3.169) |
| new tests | **7,218 -> 7,218, +0**: one existing test re-sourced from a live endpoint to the loopback stand-in and given one more assertion |
| test lines | **125,120 -> 125,145 core**: the rewritten test, its corrected docstring, and the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file edited, no golden file or new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,145**); `golden-master/doc-counts.json` unchanged (core 7,218, cli 187, repo 7,405); the four v3.168 current-state rows dated `(at v3.168)` so only v3.169 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 689 added under "The publishing channel" |

The live list is untouched this round: this repair removes an environmental dependency from a test, so no entry
is closed and no closure record is written. `O-143`'s queue cost and the cosmetic `)` in `verify_expectations`
remain recorded and unchanged.

## v3.170 — the aim line's extra `)` was hidden by a substring assertion

### The claim

`gate-tests-battery.py::verify_expectations` printed its reconciliation status as
`f"({len(aims)} injection(s) aimed at a recorded test)" + (", table being written" if writing else ")")`.
In the ordinary (non-writing) mode the count had already closed its own parenthesis, and the `else ")"` appended
a second one: the CLI emitted `aim OK (65 injection(s) aimed at a recorded test))`. Two earlier rounds recorded
this cosmetic `)` and left it unchanged on the stated ground that no failing test held it down. That ground was
the defect: `gate-test-battery-aim.test.ts` asserted the line with `toContain('...recorded test)')`, and a prefix
is satisfied by the shorter prefix of a string with one extra character after it. A green assertion was reading
less than the line it claimed to pin, so a printer's stray character lived in a test that was supposed to own the
line.

### The repair

TDD, red first. The assertion was changed to collect every line beginning `gate-tests-battery: aim ` and compare
the whole array to the single exact string -- a substring can no longer pass a line with an extra character. On
the shipped script that test failed (`expected [Array(1)] to deeply equal [Array(1)]`). The printer was then
changed to append `""` instead of `")"` in the non-writing branch; the writing branch is untouched because no
test pins its tail. The test passed, and the CLI now prints one closing parenthesis. Only the string and the
assertion moved: no verdict, count, file or fixture changed.

### Falsification

The red was observed before the edit (`1 failed` on the exact-line assertion), the green after (`1 passed`), and
the raw CLI output was read with `cat -A` at both ends: `test)))$` became `test)$`. The assertion is sensitive in
the direction that matters: reintroducing the `else ")"` turns it red again. Growing the test by eleven lines
made `check-repository-table` refuse the `Test lines` row, which makes `check-unit-nouns` refuse to census a red
gate, so the table was re-derived to **125,154 core**. The one open-list pin moves with the new round: a round
that closes nothing adds one round and one `wrote none`, leaving the 269 records intact.

### Readings

> Ledger for `v3.170`.

| item | value |
| --- | --- |
| the subject | a status line owns its whole text; a substring assertion that accepts an extra `)` is not pinning the line (finding 690) |
| the string | `else ")"` -> `else ""` in `verify_expectations`; the writing branch is untouched -- no test pins its tail, so it is not changed on a whim |
| the assertion | whole-line equality over the lines beginning `gate-tests-battery: aim `, not `toContain` |
| `core` test suite | **268 files, 7,218 tests passed** (at v3.170) -- an existing assertion was sharpened, not a test added |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.170) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.170) |
| repo test suite | **272 files, 7,405 tests passed** (at v3.170) |
| new tests | **7,218 -> 7,218, +0**: one assertion re-sourced from `toContain` to whole-line equality |
| test lines | **125,145 -> 125,154 core**: the sharpened assertion and its comment, plus the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file and one tracked script edited, no golden file or new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,154**); `golden-master/doc-counts.json` unchanged (core 7,218, cli 187, repo 7,405); the four v3.169 current-state rows dated `(at v3.169)` so only v3.170 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 690 added under "The publishing channel" |

### What is not claimed

That any verdict or count changed -- the string only affected how the status line is spelled. That the writing-mode
tail was verified -- it was not, and it was deliberately left alone. That the open list moved -- this round closes
nothing, and `O-143`'s queue cost remains recorded. The defect was found by reading the assertion against the
line it claimed to pin, not by a red CI run; the red was manufactured by sharpening the assertion first.

## v3.171 — a four-character separator trimmed as if it were two

### The claim

`audit-citations.mjs::sentenceAt` picks the last of three sentence separators -- `'. '`, `'; '` and `' -- '` -- and
cuts the context with `line.slice(start + 1)`. That advance assumes a one-character separator: it is right for
nothing the function actually matches. For `'. '` and `'; '` the trailing space made the over-short cut look clean
after `.trim()`; for the four-character `' -- '` it left a `-- ` prefix on the quoted sentence. A citation in
`A lead-in -- finding 170 names the guard. A tail.` produced the context `-- finding 170 names the guard` -- prose
the line never had, pasted into the very diagnostic a reader opens to repair the citation. The docstring promises
"the sentence ... trimmed"; the shipped code kept a fragment of the mark that ended the previous one. The test
`audit-citations.test.ts::keeps the sentence, not the paragraph` drove only `'. '`, so the fourth-character arm
was exercised by neither the shipped corpus nor a fixture.

### The repair

TDD, red first: a new test drives all three separators through `citationsIn` and asserts the same clean context
for each. On the shipped module it failed on `' -- '` alone (`expected '-- finding 170 names the guard' to be
'finding 170 names the guard'`). The repair records each separator with its own length, reduces for the last
position, and advances by that winner's length -- `'. '`/`'; '` by two, `' -- '` by four. No citation rule, heading
rule or verdict changed; only the cursor that trims the context.

### Falsification

Red observed before the edit, green after, and all three separators read back to the identical context
`finding 170 names the guard` via a direct `citationsIn` call. The `'. '` and `'; '` cases were green before the
repair too, which is the point: the defect lived in the arm no test reached. Growing the test made
`check-repository-table` refuse `Test lines`, cascading into `check-unit-nouns`; re-deriving the table to
**125,165 core** clears both. The open-list pin moves with the new round: one more round that closes nothing.

### Readings

> Ledger for `v3.171`.

| item | value |
| --- | --- |
| the subject | a context sentence is trimmed by the width of the separator that actually preceded it, not a fixed one character (finding 691) |
| the string | `sentenceAt` records each separator's length and advances by the winning one: 2 for `'. '`/`'; '`, 4 for `' -- '` |
| the assertion | all three separators driven through `citationsIn`, each expected to yield the same clean context |
| `core` test suite | **268 files, 7,219 tests passed** (at v3.171) -- a new test added to an existing file |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.171) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.171) |
| repo test suite | **272 files, 7,406 tests passed** (at v3.171) |
| new tests | **7,218 -> 7,219, +1**: one case covering the three separator widths of `sentenceAt` |
| test lines | **125,154 -> 125,165 core**: the new test and its comment, plus the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file and one tracked script edited, no golden file or new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,165**); `golden-master/doc-counts.json` refreshed (core 7,219, cli 187, repo 7,406); the four v3.170 current-state rows dated `(at v3.170)` so only v3.171 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 691 added under "The halves of the gate audit are divided by what the gates cost" |

### What is not claimed

That the citation or heading rules changed -- neither did. That the shipped corpus currently produces a dirty
context -- the `' -- '` form lives in source comments that this module reads only when citation prose uses it,
and the defect was latent in the untested arm. That the open list moved -- this round closes nothing, and
`O-143`'s queue cost remains recorded. The new test raises the core count by one, the first round since v3.164 to
add a test rather than sharpen one.

## v3.172 — one function held two definitions of a sentence boundary

### The claim

`audit-citations.mjs::sentenceAt` ended a citation's context at the last of three separators (`. `, `; `,
` -- `, each advanced by its own width since finding 691) but began it at the first match of `/[.;]\s/`, which
knows only two. A citation followed by ` -- ` therefore kept the clause after the dash in its diagnostic:
`finding 170 names the guard -- a trailing clause. A tail.` quoted
`finding 170 names the guard -- a trailing clause`, a span the module itself treats as two sentences. With two
citations on one line the first quoted the second's claim. **114** shipped contexts carried the leaked clause;
none failed a rule, because the context is diagnostic prose rather than a verdict.

### The repair

TDD, red first: a new test drives one citation followed by an em-dash and two citations on one line, asserting
each context ends at the dash; on the shipped module it failed
(`expected '...guard -- a trai…' to be '...guard'`). The three separators and their widths were lifted into one
`SEPARATORS` table that both cursor ends read -- the start advances by the winner's width, the end cuts before
the earliest following separator. No citation rule, heading rule or verdict changed; only the context cursor,
and the two duplicated separator spellings became one.

### Falsification

Red before the edit, green after (10/10 in the file). Re-deriving the whole corpus by the old and new algorithms
changed exactly **114** contexts, every one explained by an em-dash; no line carries a `.` or `;` followed by a
tab, so the two-character separators are byte-identical, and no end-cut change is unexplained by an em-dash. The
test's second case pins the direction that matters -- without the fix the first citation quotes the second's
claim. Growing the test made `check-repository-table` refuse `Test lines`, cascading into `check-unit-nouns`;
re-deriving the table to **125,182 core** clears both. The open-list pin moves with the new round: one more round
that closes nothing, 266 -> 267 rounds and 23 -> 24 wrote none.

### Readings

> Ledger for `v3.172`.

| item | value |
| --- | --- |
| the subject | one function held two definitions of a sentence boundary; one table is the only writer both ends read (finding 692) |
| the string | `SEPARATORS` unifies the three separators and their widths (2/2/4); the start advances by the winner's width, the end cuts at the earliest following one |
| the assertion | one citation followed by ` -- ` and two citations on one line, each expected to yield a clean context |
| `core` test suite | **268 files, 7,220 tests passed** (at v3.172) -- a new test added to an existing file |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.172) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.172) |
| repo test suite | **272 files, 7,407 tests passed** (at v3.172) |
| new tests | **7,219 -> 7,220, +1**: one case covering the end separator and two citations on one line |
| test lines | **125,165 -> 125,182 core**: the new test and its comment, plus the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file and one tracked script edited, no golden file or new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,182**); `golden-master/doc-counts.json` refreshed (core 7,220, cli 187, repo 7,407); the four v3.171 current-state rows dated `(at v3.171)` so only v3.172 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 692 added under "A boundary is defined once, and both ends of a cursor read it" |

### What is not claimed

That a citation's number, location or dangling verdict changed, or that `check-citations` was ever red on the
corpus -- neither. That the em-dash is a sentence boundary in prose: this module defined it as one on the start
side since finding 691, and the repair makes the end side agree with that definition rather than ruling on
grammar. That any reader acted wrongly on the leaked clause -- the context was still intelligible; the defect is
that the field quoted a span the module's own rule calls a different sentence.
## v3.173 — a promised refusal had no writer, so a too-long header was truncated

### The claim

`check-aggregate-tables.mjs::firstRecord(path, problems)` reads one 64 KiB window of a case's `logs.csv`
and parses the first row out of it. Its docstring promises that a header longer than the window is *"a
refusal rather than a truncation, because a truncated header would report the wrong set of columns and
the sentence that followed would be about the wrong file"*. The caller passed a `headerProblems` array
to receive that refusal. Neither side was wired: `firstRecord` never inspected the window boundary and
never wrote to `problems`, and the caller read `headerProblems` nowhere. `iterateCsvRows` treats an
unterminated tail as a row, so a header whose first line exceeds 64 KiB was returned as a fabricated
column set whose last name was a truncated slice. On a probe with a 70 KiB final column name the window
yielded one row of seven cells, the last 65 474 characters long -- a fragment -- and the gate reported
a column disagreement about a header it had only half seen, instead of refusing it.

### The repair

TDD, red first: a new test builds a case whose `logs.csv` header puts the two required position columns
inside the window and then runs one column name past 64 KiB, asserting the gate says `refused --`, names
the window, and never reaches the column-rule sentence. On the shipped module it failed with the
column-disagreement verdict. `firstRecord` now checks whether the window filled with no line break and,
when it did, writes a `{ reason: 'header-too-long', why }` into `problems` and returns no row; the caller
turns that into a refusal before any column check. The second call site, which reads the published
`logts.csv` header and passes no `problems`, keeps its own refusal: the default array absorbs the reason
and the empty column list still trips `unreadable-logts-header`. No reduction rule, column rule or
verdict changed -- only whether a header the reader could not fully see is allowed to reach them.

### Falsification

Red before the edit, green after (30/30 in the file). The defect was demonstrated directly before the
test: the 70 KiB header produced a 65 474-character fragment cell, and the gate's actual output named a
column rule it should never have reached. A line-number shift of +17 moved two entries in
`golden-master/gate-sites.json` (781 -> 798, 793 -> 810); re-deriving the inventory changed only those
two coordinates. Growing the test moved `Test lines` from 125,182 to 125,207 core, cascading into
`check-unit-nouns`; re-deriving the table clears both. The open-list pin moved with the new round: one
more round that closed nothing, 267 -> 268 rounds and 24 -> 25 wrote none.

### Readings

> Ledger for `v3.173`.

| item | value |
| --- | --- |
| the subject | a promised refusal had no writer, so a too-long header was truncated into a fabricated column set (finding 693) |
| the string | `firstRecord` writes `header-too-long` into `problems` only when a full window has no line break; the caller refuses before any column check |
| the assertion | a case with required columns inside the window and one name past it, expected to refuse and never reach the column-rule sentence |
| `core` test suite | **268 files, 7,221 tests passed** (at v3.173) -- a new test added to an existing file |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.173) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.173) |
| repo test suite | **272 files, 7,408 tests passed** (at v3.173) |
| new tests | **7,220 -> 7,221, +1**: one case covering the overlong-header refusal |
| test lines | **125,182 -> 125,207 core**: the new test and its comment, plus the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file, one tracked script and two golden inventories edited, no new source |
| what was re-derived, not grown | `golden-master/gate-sites.json` re-derived (two line coordinates, 781 -> 798 and 793 -> 810), with the matching two witnesses in `golden-master/sensitivity-costs.json` re-keyed to the same lines (claim text and measured timings untouched); `docs/progress.md` repository table re-derived (`Test lines` **125,207**); `golden-master/doc-counts.json` refreshed (core 7,221, cli 187, repo 7,408); the four v3.172 current-state rows dated `(at v3.172)` so only v3.173 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 693 added under "A refusal that is promised must have a writer, and a window must know its own edge" |

### What is not claimed

That the 64 KiB window is new (it has been there since finding 533), that any shipped corpus case carries
so long a header (the 271 directories have ordinary ones -- this is a latent guard), that the reduction or
column rules changed (they did not), or that the second call site's reason changed (it still refuses as
`unreadable-logts-header`).

## v3.174 — the gate that decides the order emits the opposite of its own sentence

### The claim

`check-acceptance-shape.mjs`'s docstring says *"This file only decides the order: a clause with no
address is reported before one with no round, because the address is the half that makes a judgement
checkable"*. Its data module `acceptance-shape.mjs::clauseErrors` is what the gate calls, and it pushed
the `names no round` error before the `names no address` error for each clause. A clause that owes both
and has neither therefore produced the date complaint first and the checkability complaint second --
the exact reverse of the order both files document. The two errors were individually correct and were
covered by individual tests; only the pair, in one clause, exposed the inversion.

### The repair

TDD, red first: a new test drives a single clause that names neither an address nor a round and asserts
the address error is element 0 and the round error element 1. On the shipped module it failed with the
round error in position 0. `clauseErrors` now checks the address first and the round second, with each
error's text byte-for-byte unchanged; the comment records why the address is the head of the list. No
rule, no threshold and no error text changed -- only the order in which the two existing errors are
emitted for a clause that owes both.

### Falsification

Red before the edit, green after (23/23 in the file). The inversion was demonstrated directly before the
test: `clauseErrors` on a clause with neither an address nor a round returned `names no round` first.
`acceptance-shape.mjs` is a data module, not a spawns-bearing gate, so no `gate-sites` coordinate moved;
`derive-gate-sites.mjs --check` reports the same 156 sites. Growing the test moved `Test lines` from
125,207 to 125,220 core and `Tests` from 7,221 to 7,222, cascading into `check-unit-nouns` and
`check-repository-table`; re-deriving the table and the counts clears both. The open-list pin moved with
the new round: one more round that closed nothing, 268 -> 269 rounds and 25 -> 26 wrote none.

### Readings

> Ledger for `v3.174`.

| item | value |
| --- | --- |
| the subject | the gate that promises an order emits its reverse when one clause owes both errors (finding 694) |
| the string | `clauseErrors` pushes `names no address` before `names no round`, matching the docstring's stated order |
| the assertion | a clause naming neither an address nor a round, with address error at index 0 and round error at index 1 |
| `core` test suite | **268 files, 7,222 tests passed** (at v3.174) -- a new test added to an existing file |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.174) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.174) |
| repo test suite | **272 files, 7,409 tests passed** (at v3.174) |
| new tests | **7,221 -> 7,222, +1**: one case pinning the order of the two errors |
| test lines | **125,207 -> 125,220 core**: the new test and its comment, plus the refreshed round counts in `check-open-list.test.ts` |
| `Tracked files` | **697**, unchanged -- one tracked test file, one tracked data module and two golden inventories edited, no new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,220**, `Tests` **7,222**); `golden-master/doc-counts.json` refreshed (core 7,222, cli 187, repo 7,409); the four v3.173 current-state rows dated `(at v3.173)` so only v3.174 is "now" |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 694 added under "A reported order must be the order the reporter emits" |

### What is not claimed

That either error's text changed (neither did), that the rules for an address or a round changed (they
did not), that a shipped clause owes both (none does -- this is a latent order defect), or that any gate
site moved (the data module is not a spawns-bearing gate).

## v3.175 — two four-number groups are not two packages

### The claim

`progress-volumes.mjs` says the newest round's `| coverage |` row must report "four numbers for
`core` and four for `cli`", because that is the table `pnpm test:coverage` prints. The code counted
four-number groups and accepted the row when `quads >= 2`. A row that printed `core` twice -- two
groups, one package -- passed; so did a `core` group carrying eight dimensions while `cli` was
present. The labels are what make the row a statement about two packages, and no line read them.

### The repair

TDD, red first: three new cases in `progress-volumes.test.ts`. Two drive invalid rows (two `core`
groups with no `cli`; `core` holding two quads plus a `cli` quad) and expect the refusal sentence;
both returned an empty error list on the shipped module. The third drives the bare-label spelling
the shipped log uses (`core **...**, cli **...**`) and expects acceptance. `coverageComplete(cell)`
now reads labelled claims: each of `core` and `cli` must appear once followed by a four-number
group, the cell must hold exactly two groups, and no stray group may sit outside the labels.

### Falsification

Red before the edit (2 failed, 56 total), green after (56/56). The real log still passes:
`check-progress-volumes` reads its newest row as four dimensions per package; `check-doc-counts`
and `check-repository-table` are re-derived after the added tests. `progress-volumes.mjs` is a data
module, not a spawns-bearing gate, so `derive-gate-sites --check` reports the same 156 sites.

### The second subject

`fetch-official.test.ts · the destination` built three refusal fixtures from the free space the
test measured at the destination plus one gigabyte (finding 696). The child measures the same
`statfs` fields a process start later, and nothing holds that number still: it belongs to the
filesystem, and the workers write and delete their corpora while the check runs. On the run with
two copies of the suite the extraction case reached `unzip` (status 4 where 3 was asserted) and the
pre-transfer case reached the network (status 1 where 3 was asserted) -- both a check that had
passed. A sampler reading `statfs` every 50 ms through one full run measured an 8.7 GiB swing
(9,314,144,256 bytes), so the same crossing is available to a single suite.

The requirement is now a multiple of the supply the fixture measured (`SUPPLY_MULTIPLE = 2`, and
three quarters of free per entry for the summing case, so each entry fits alone and the pair
declares one and a half times what was free). The script's comparison is untouched; the fixture
moved away from a quantity only the machine owns. Green 43 of 43 on its own, before and after.

### Readings

> Ledger for `v3.175`.

| item | value |
| --- | --- |
| the subject | the coverage-row rule counted four-number groups instead of reading the package labels (finding 695); the refusal fixtures measured their margin in bytes above a free space the suite moves (finding 696) |
| the string | `coverageComplete(cell)` requires one labelled `core` quad and one labelled `cli` quad in a cell with exactly two quads; `SUPPLY_MULTIPLE = 2` states the refusal fixture's requirement as a multiple of the supply it measured |
| the assertion | rows with two `core` groups, or with a `core` group holding eight numbers, are refused; the shipped bare-label row is accepted; the refusal, summing and pre-transfer fixtures refuse at twice (and three quarters per entry) the free space they measured, and still name both numbers |
| `core` test suite | **268 files, 7,225 tests passed** (at v3.175) -- three new tests |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.175) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.175) |
| repo test suite | **272 files, 7,412 tests passed** (at v3.175) |
| new tests | **7,222 -> 7,225, +3**: two refusals and the bare-label acceptance |
| test lines | **125,220 -> 125,284 core** |
| `Tracked files` | **697**, unchanged -- one tracked data module and one tracked test file edited, no new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Test lines` **125,284**, `Tests` **7,225**); `golden-master/doc-counts.json` refreshed (core 7,225, cli 187, repo 7,412); the open-list pin moved with the new round |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 695 added under "A labelled reading must be read by its label"; finding 696 under "A fixture's margin must not be counted in bytes" |

### What is not claimed

That the row's numeric thresholds changed (none do: the four dimensions are compared the same way),
that historical rounds were rewritten (none were -- the rule still judges only the round that can
still be written), or that any gate site moved (the data module is imported, not spawned).

## v3.176 — a patience a timer cannot hold is an abort at once

### The claim

`requestSignal` promised to refuse a value that *cannot be a patience* -- "rather than building a signal
that aborts instantly and turns a healthy request into a false red" -- and checked it with
`Number.isFinite` and `> 0`. `AbortSignal.timeout` is a timer, and Node does not refuse a delay
above 2^31 - 1 ms: measured here, `AbortSignal.timeout(3_000_000_000)` printed
`TimeoutOverflowWarning: 3000000000 does not fit into a 32-bit signed integer. Timeout duration
was set to 1.` and the signal was aborted on the next check. A stated patience of 3e9 was
therefore an abort on every request, recorded as a timeout -- the false red the docstring names.

The registry forwarded `timeoutMs` without reading it, so the malformed value was not refused
where the run could stop. `scripts/derive-fault-golden.mjs` with `RCA_BENCH_LLM_TIMEOUT_MS=abc`
(`Number -> NaN`) resolved the provider, read the dataset, built the provider, ran all 34 samples,
caught the throw before any request left, recorded a `transportError` on each, wrote a
predictions artefact and exited **2** -- *the model answered badly* -- where its contract puts
*the run could not start* at **1**.

### The repair

One reader states the rule. `patienceRefusal(timeoutMs)` returns the sentence or `null`;
`requestSignal` throws it and `createLlmProvider` returns it as `{ok: false, error}` before
building an adapter. `MAX_TIMER_MS` (2^31 - 1) names the bound and the platform fact behind it.
The signal for a value that fits is unchanged, and no default patience is introduced.

### Falsification

Red first at both levels: `requestSignal(2 ** 31)`, `(3e9)` and `(Number.MAX_SAFE_INTEGER)`
returned a signal (2 failed of 13); the registry built every provider for NaN, 0, -5, infinity
and `2 ** 31`; the script returned **2** and wrote the file where the new tests assert 1 and
no file. Green after: 13 of 13 in `llm-timeout.test.ts`, 38 of 38 in
`fault-extraction-scripts.test.ts`; the largest delay a timer holds is accepted and does not
fire at once. `derive-gate-sites --check` moves nothing: no new gate site, no new export on the
package's index (the new names are module-level).

### Readings

> Ledger for `v3.176`.

| item | value |
| --- | --- |
| the subject | a patience above a timer's range became an instant abort, and a malformed one was paid for per sample as a transport failure (finding 697) |
| the string | `patienceRefusal(timeoutMs)` is the one reader: `requestSignal` throws its sentence, `createLlmProvider` returns it; the bound is `MAX_TIMER_MS = 2 ** 31 - 1` |
| the assertion | `requestSignal` refuses `2 ** 31`, `3e9` and `MAX_SAFE_INTEGER`; the registry refuses NaN, 0, -5, infinity and `2 ** 31` for every provider; the script exits 1 with the sentence and writes no artefact |
| `core` test suite | **268 files, 7,231 tests passed** (at v3.176) -- six new tests |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.176) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.176) |
| repo test suite | **272 files, 7,418 tests passed** (at v3.176) |
| new tests | **7,225 -> 7,231, +6**: four in `llm-timeout.test.ts` (two signal, two registry) and two script cases in `fault-extraction-scripts.test.ts` |
| test lines | **125,284 -> 125,354 core** |
| `Tracked files` | **697**, unchanged -- two tracked source modules and three tracked test files edited, no new source |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source lines` **34,762**, `Test lines` **125,354**, `Tests` **7,231**); `golden-master/doc-counts.json` refreshed (core 7,231, cli 187, repo 7,418); the open-list pin moved with the new round (271 rounds, 28 wrote none) |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 697 added under "A patience a timer cannot hold is an abort at once" |

### What is not claimed

That a default patience exists (none does -- no slow-but-valid completion has been measured for
one, `O-149`), that a request is sent for a refused value (it is not -- the throw is before the
fetch), or that the timer's range is this repository's number (it is the platform's, and the test
states it as the platform's).

## v3.177 — a backoff that is not a wait is a retry with no pause

### The claim

Both retry loops pause by a number an operator may state: `read-remote-index.mjs` sleeps
`BACKOFF_MS * (attempt + 1)` after a 429 or 5xx, `fetch-official.mjs` sleeps
`2 ** attempt * 1000 * BACKOFF` after a failed attempt. Each read the setting with `Number(...)`
and passed the product straight to `setTimeout`, and neither read it again.

### The observation

`setTimeout` does not refuse a delay it cannot wait for. Measured: `NaN` -> 1.5 ms, `-2000` ->
1.4 ms, `Infinity` and `2 ** 31` -> 1.9 ms with `TimeoutOverflowWarning: ... does not fit into a
32-bit signed integer. Timeout duration was set to 1.` So the loop retried at once while its log
said it waited: `RCA_BENCH_INDEX_BACKOFF=abc` against a host answering 429 once returned **0**
(the retry succeeded immediately) where the new test expects refusal; `RCA_BENCH_FETCH_BACKOFF=abc`
downloaded where the run must be refused before any request. `Number('')` is `0`, so an empty
setting meant *no wait*; and a value that fits a timer alone (`1073741824`) overflows once the
loop doubles it.

### The repair

One reader, `scripts/retry-wait.mjs::waitRefusal(name, raw, worstFactor)`: the setting must be a
non-negative number written as digits (zero allowed -- the suite states it to skip a wait) and
`value * worstFactor` must fit `MAX_TIMER_MS = 2 ** 31 - 1`. `read-remote-index.mjs` exits **3**
with `worstFactor = MAX_ATTEMPTS - 1` (largest accepted 1073741823); `fetch-official.mjs` exits
**1** with `worstFactor = 2 ** (MAX_ATTEMPTS - 2) * 1000` (largest accepted 1073741). Sleep sites
and defaults unchanged.

### Falsification

Red first at both scripts: the refusal cases failed with status **0** where 3 and 1 were asserted
and the server had been asked. Green after: 13 of 13 in `read-remote-index.test.ts` (two spawn
cases plus three direct cases on the reader) and 45 of 45 in `fetch-official.test.ts`, including
the largest accepted value and `1073742` refused. `scripts-are-classified` required the new data
module registered; `derive-gate-sites` re-derived **156** sites with line shifts only, same
conditions and same proofs.

### Readings

> Ledger for `v3.177`.

| item | value |
| --- | --- |
| the subject | both retry loops passed an unread `Number(env)` to `setTimeout`, so a backoff that was not a wait retried a rate-limited host at once (finding 698) |
| the string | `waitRefusal(name, raw, worstFactor)` in `scripts/retry-wait.mjs` is the one reader; bound `MAX_TIMER_MS = 2 ** 31 - 1` |
| the assertion | `RCA_BENCH_INDEX_BACKOFF` `abc`, `-2000`, empty, `1073741824` and 400 digits exit 3 before any request, `1073741823` accepted; `RCA_BENCH_FETCH_BACKOFF` `abc`, `-1`, empty, `1073742` and 400 digits exit 1 before any request, `1073741` accepted |
| `core` test suite | **268 files, 7,238 tests passed** (at v3.177) -- seven new tests |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.177) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.177) |
| repo test suite | **272 files, 7,425 tests passed** (at v3.177) |
| new tests | **7,231 -> 7,238, +7**: five in `read-remote-index.test.ts` (two spawn, three on the reader) and two in `fetch-official.test.ts` |
| test lines | **125,354 -> 125,455 core** |
| `Tracked files` | **697 -> 698** -- one new tracked source module (`scripts/retry-wait.mjs`), two tracked scripts and three tracked test files edited |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Tracked files` **698**, `Test lines` **125,455**, `Tests` **7,238**); `golden-master/doc-counts.json` refreshed (core 7,238, cli 187, repo 7,425); `golden-master/gate-sites.json` re-derived (line shifts only) and the five affected site keys in `golden-master/sensitivity-costs.json` re-pointed; the open-list pin moved with the new round (272 rounds, 29 wrote none) |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 698 added under "A backoff that is not a wait is a retry with no pause" |

### What is not claimed

That the default delays changed (they did not -- 2000 ms and 1 s), that a sleep site changed (none
did), or that the timer's range is this repository's number (it is the platform's, stated as such
in `MAX_TIMER_MS`).

## v3.178 — a flag that states a count is not whatever `Number` makes of it

### The claim

Two gates read a number an operator states with `Number(...)` and trust whatever
comes out. `scripts/check-official.mjs` read `--heap-budget` as
`Number(argValue('--heap-budget') ?? '') || heapLimitMb`;
`scripts/verify-reader-against-backend.mjs` read `--timeout` and `--gone-timeout` as
`Number(argValue(...) ?? default)`, and its `argValue` returned whatever followed the
flag.

### The observation

`Number('abc')` is `NaN`, and `NaN || heapLimitMb` is the runner's own limit, so
`--heap-budget abc` and `0` silently became the limit; the heap line then printed
without `(declared by --heap-budget)`, so nothing said the operator's number had been
dropped. `-5` and `Infinity` are truthy and were accepted: the share became negative
or zero, `share >= 0.9` never fired, and the run went past the case that should have
stopped it while the log said `-5 MB budget (declared by --heap-budget)`. The suffix
was decided by equality with the limit, so a declared budget equal to the limit was
printed as undeclared. On the reader, `--timeout abc` was `NaN`, so `Date.now() + NaN`
was `NaN`, every wait loop ended at once, and the gate reported
`nothing answered http://127.0.0.1:<port>/-/ready within NaN ms across three ports
(no answer at all)`; `--prometheus --timeout 1000` passed `--timeout` to the path
check and reported no binary found; a trailing `--timeout` returned `undefined` and
the default won.

### The repair

One reader states the rule: `scripts/count-flag.mjs::countRefusal(flag, raw, unit)`
accepts digits forming a positive safe integer and otherwise names the flag, the unit
and the value. Both scripts' `argValue` accept an optional `check` and refuse a
missing or unreadable value at one exit; `--timeout` and `--gone-timeout` are read
once at the top, before the binary is sought or a server started, and `--heap-budget`
is refused before any case is scored. The heap suffix follows whether the flag was
passed, and the two dead `heapBudgetMb === 0` branches are gone.

### Falsification

Red first at both scripts: 4 failed of 87 -- the refusal cases returned status `0`
and a `NaN ms` sentence, and `--prometheus` with no value reported a missing binary.
Green after: 74 of 74 in `check-official-roundtrip.test.ts` (two spawn cases plus two
direct cases on the reader) and 13 of 13 in `reader-against-backend.test.ts` (two
spawn cases), with a declared budget equal to the limit and `9007199254740991`
accepted. `scripts-are-classified` required the new data module; `derive-gate-sites`
moved 176/156 to 177/157 (one exit in the reader's `argValue`; the check-official
site kept its count and widened its condition); the sensitivity table gained one
witness (262 to 263) and the affected keys were re-pointed.

### Readings

> Ledger for `v3.178`.

| item | value |
| --- | --- |
| the subject | `--heap-budget`, `--timeout` and `--gone-timeout` were read by `Number(...)` and trusted, so a count that was not a count silently became a default, a negative share or a `NaN` deadline (finding 699) |
| the string | `countRefusal(flag, raw, unit)` in `scripts/count-flag.mjs` is the one reader; digits only, a positive safe integer; `argValue` refuses a missing or unreadable value in both scripts |
| the assertion | `--heap-budget` `abc`, `0`, `-5`, `1.5`, `1e3`, `Infinity`, empty and `9007199254740992` exit 1 before a case is scored and leave no report; a declared budget equal to the limit prints `(declared by --heap-budget)`; `--timeout`/`--gone-timeout` refuse the same spellings before a server starts; `--prometheus` with no value exits 1 with `requires a value`; `9007199254740991` accepted |
| `core` test suite | **268 files, 7,244 tests passed** (at v3.178) -- six new tests |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.178) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.178) |
| repo test suite | **272 files, 7,431 tests passed** (at v3.178) |
| new tests | **7,238 -> 7,244, +6**: four in `check-official-roundtrip.test.ts` (two spawn cases, two on the reader) and two in `reader-against-backend.test.ts` |
| test lines | **125,455 -> 125,604 core** |
| `Tracked files` | **698 -> 699** -- one new tracked source module (`scripts/count-flag.mjs`), two tracked scripts and five tracked test files edited |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Tracked files` **699**, `Test lines` **125,604**, `Tests` **7,244**); `golden-master/doc-counts.json` refreshed (core 7,244, cli 187, repo 7,431); `golden-master/gate-sites.json` re-derived (157 sites) and two site annotations re-added; `golden-master/sensitivity-costs.json` re-pointed (seven keys, one new witness, reader claims 2 -> 3); the open-list pin moved with the new round (273 rounds, 30 wrote none) |
| CI | run `46018087375` on `491b19e`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 699 added under "A flag that states a count is read as a count or refused" |

### What is not claimed

That the default budgets changed (they did not -- 30 s and 10 s), that the heap refusal
threshold changed (0.9), or that a valid budget or timeout behaves differently.

## v3.179 — a recorded day moves the bound and the ceiling together

### The claim

The CI recording was taken from run `46018087375`; a newer green run had landed, and
the bounds it prices had not been re-read against it.

### The observation

Recording run `51257098759` (the green run of `b7bfebb`, 10 of 10 jobs) added a
**69th** reading and made `check-ci-budget` refuse: `Fetch-official retry battery (no
survivors)` was bounded at 4 min, and the new day measured **135 s** -- more than half
of 240 s, so a day in the state it was read in was refused for being slow rather than
for hanging. Raising the step to 5 min then refused the ceiling: `sensitivity` bounded
at 53 min could not hold bounds summing to 50 min in 7 steps plus the 3-minute prefix
allowance. `ci-budget.test.ts` failed 2 of 251 and `gate-steps.test.ts` still expected
`sensitivity 53m across 7 step(s)`. The added reading was also the twentieth eligible
for the lane drift, so `lane-drift.test.ts` failed `expected 20 to be 19`.

### The repair

The recording now holds run `51257098759` (history 69 readings, newest run
51257098759). The step bound moved 4 -> 5 min and the job ceiling 53 -> 54 min, with
the reason stated beside the step; the two `gate-steps` assertions follow the plan's
own number. The recorded day's workflow is the old one, so the wider bound governs
the next run rather than being read back into the day that exposed it.

### Falsification

With the new recording and the old workflow, `check-ci-budget` refused the 4-minute
step and 2 of 251 in `ci-budget.test.ts` failed; with the step at 5 min it refused the
53-minute ceiling; with both moved, the gate printed `check-ci-budget: OK` and
`ci-budget.test.ts` (251), `gate-steps.test.ts` (178) and `lane-drift.test.ts` (with
its eligible count moved 19 -> 20) passed. `docs:check` is green with the recording,
and the ledger gained a row naming the recorded run.

### Readings

> Ledger for `v3.179`.

| item | value |
| --- | --- |
| the subject | a newer green run recorded without re-reading the bounds it prices made `R10` and `R13` refuse the shipped workflow (finding 700) |
| the string | the recording holds run `51257098759`; the step bound is 5 min and the `sensitivity` ceiling 54 min; `gate-steps.test.ts` reads `sensitivity 54m across 7 step(s)` |
| the assertion | with the new recording and the old workflow the 4-minute step is refused by `R10`; at 5 min the 53-minute ceiling is refused by `R13`; with both moved `check-ci-budget` prints `OK` and the two files pass 251 and 178 tests |
| `core` test suite | **268 files, 7,244 tests passed** (at v3.179) -- no new tests; the budget rule was already under test |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.179) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.179) |
| repo test suite | **272 files, 7,431 tests passed** (at v3.179) |
| new tests | **7,244 -> 7,244, +0** -- the existing `R10`/`R13` rules are the falsifiers |
| test lines | **125,604 core** -- unchanged |
| `Tracked files` | **699** -- unchanged |
| what was re-derived, not grown | `golden-master/ci-baseline.json` recorded from run `51257098759`; `golden-master/ci-readings.json` gained its 69th reading; `docs/progress.md` `Checked at v3.179` and volume index 21 -> 22; open-list pin moved with the new round (274 rounds, 31 wrote none) |
| CI | run `51257098759` on `b7bfebb`: **10 of 10 jobs success** -- the run this round records, and the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 700 added under "A new recorded day moves the bound and the ceiling with it" |

### What is not claimed

That any other bound moved (none did), that `R10` or `R13` changed, or that the
recorded commit's workflow already had the wider bound (it did not).

## v3.180 — an ingest timeout is a timer before it is a wait

### The claim

The six ingest pullers passed `options.timeoutMs` straight to
`AbortSignal.timeout` (Prometheus, Loki, Jaeger, Elasticsearch, Kubernetes) or
`setTimeout` (ClickHouse), and the CLI read `--timeout-ms` as any positive safe
integer. No layer asked whether the number could be a timer.

### The observation

Node does not refuse a timer above `2^31 - 1`: it prints
`TimeoutOverflowWarning ... Timeout duration was set to 1` and fires within the
millisecond. `pullPrometheusMetrics({ timeoutMs: 3_000_000_000 })` aborted at once
and reported a hanging server as one that did not answer within 3 000 000 000 ms;
`0`, `-5`, `NaN`, `Infinity` and `2 ** 31` behaved as the same class of lie.
`rca ingest pull --backend prometheus --timeout-ms 3000000000` parsed, reached the
fetch, and failed with that sentence. All six backends held the shape, ClickHouse
through `setTimeout`, and a direct caller had no CLI in front of it at all.

### The repair

`packages/core/src/util/time.ts` states the rule once: `MAX_TIMER_MS = 2 ** 31 - 1`
and `timerRefusal(subject, timeoutMs)`, refusing non-finite/non-positive values as
a positive finite number and values above the bound as *must fit a timer*. Every
puller calls it before building a URL, request or timer; `patienceRefusal`
delegates to it so LLM patience and ingest waits share one rule; the CLI reads
`--timeout-ms` through `optionalTimeout`, bounded at `MAX_TIMER_MS`.

### Falsification

Red first: 7 failed of 67 -- six backends returned the old timeout or range error
for the five invalid values, and the CLI accepted `--timeout-ms 2147483648`. After
the repair: all six backends refuse every value with zero requests reaching the
server, the shared helper accepts `1` and `MAX_TIMER_MS` and names the subject in
both refusals, and the CLI refuses the boundary on every backend. `docs:check` and
`test:coverage` are green; the new test file is the 269th core test file.

### Readings

> Ledger for `v3.180`.

| item | value |
| --- | --- |
| the subject | six ingest pullers passed a stated timeout to a timer without checking it fits, and the CLI accepted `--timeout-ms` above a timer's range (finding 701) |
| the string | `timerRefusal(subject, timeoutMs)` and `MAX_TIMER_MS` in `packages/core/src/util/time.ts`; all six pullers call it before any request; `patienceRefusal` delegates; CLI `optionalTimeout` bounds the flag |
| the assertion | `0`, `-5`, `NaN`, `Infinity`, `2 ** 31` refused by every backend with the subject named and no request sent; shared rule accepts `1`/`MAX_TIMER_MS`; CLI refuses `--timeout-ms 2147483648` on all six |
| `core` test suite | **269 files, 7,252 tests passed** (at v3.180) -- eight new tests |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.180) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.180) |
| repo test suite | **273 files, 7,439 tests passed** (at v3.180) |
| new tests | **7,244 -> 7,252, +8**: seven in the new `ingest-timeout.test.ts` (six backends plus the shared rule) and one in `pull-cli.test.ts` |
| test lines | **125,604 -> 125,762 core** |
| `Tracked files` | **699 -> 700** -- one new test file; ten source/test files edited |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source lines` **34,796**, `Test files` **269**, `Test lines` **125,762**, `Tests` **7,252**, `Tracked files` **700**); `golden-master/doc-counts.json` refreshed (core 269/7,252, cli 4/187, repo 273/7,439); the open-list pin moved with the new round (275 rounds, 32 wrote none); `golden-master/ci-baseline.json` recorded from run `51261315555` and the history gained its 70th reading, moving `lane-drift.test.ts` eligible 20 -> 21 |
| CI | run `51261315555` on `3c9c991`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 701 added under "An ingest timeout is refused before it can become a one-millisecond abort" |

### What is not claimed

That a valid timeout behaves differently (`MAX_TIMER_MS` is accepted and smaller
valid values still bound the fetch), that the defaults changed, or that the CLI
and core use one spelling of the refusal sentence (the parser states its flag
range, the puller states the runtime bound).

## v3.181 — the gate history had no reader across runs

### The claim

The quality gates answered one bundle at a time. `rca-bench gate` emitted a
`QualityGateReport` and `rca-bench report` rendered that one report; nothing read
the history those reports form. M4's V3 (a gate dashboard with a pass rate,
ranked quarantine causes and a drill-down to the rejected field) therefore had no
implementation, which the milestone table recorded as zero.

### The observation

The data already carried every field a dashboard needs -- `caseId`, `gateRunId`,
`runAt`, `finalStatus`, and per-gate `violations` with an optional `fieldPath` --
but no reader joined two reports. A caller with a directory of gate outputs could
count admitted bundles by hand and still could not say which cause held the most
back or which field refused a case, because that information lived only inside
separate JSON files.

### The repair

`packages/core/src/report/dashboard.ts` adds a pure summary and renderer.
`summarizeGateReports(reports, topN)` groups by `gateRunId`, orders runs by
`runAt` with ties broken by run id, counts admitted / quarantined / rejected,
computes each run's admitted share, ranks distinct `gateId`+`code` causes by the
number of reports they affected, and flattens every non-admitted report into a
drill-down carrying the gate, code, optional field path and message.
`parseGateHistory` validates a decoded history file as an array of the report
shape `gate` already emits. `renderGateDashboard` renders pass rate by run, the
top-N cause table with the count hidden beyond the cap, and the blocked cases;
every report-supplied string is escaped.

The CLI gains `rca-bench dashboard --input <history.json> [--title] [--top]
[--output]`. `--top` is read through the decimal-integer parser and bounded to
`1..100`; `--output` writes the page and a refused history writes nothing.

### Falsification

Red first: `gate-dashboard.test.ts` could not import the module before it
existed; after the first draft one of 16 assertions failed on a wrong expected
pass rate (1 of 2 reports admitted is 50.0%, not 33.3%). The repaired suite holds
the empty history, run ordering and tie-breaking, cause deduplication within one
report, top-N truncation and its hidden-count sentence, each explicit empty
state, HTML escaping of title / run / case / code / path / message, three
refusals (`topN` 0 or fractional, one run with two clocks, a non-ISO `runAt`) and
the parser's refusal path. The CLI tests hold parsing, the `--top` range, the
end-to-end page, `--title` and `--output`, and a refused history that leaves no
file behind. `docs:check` and coverage are green; the new test file is the 270th
core test file.

### Readings

> Ledger for `v3.181`.

| item | value |
| --- | --- |
| the subject | the gate history had no reader across runs: M4/V3 had no pass rate, ranked cause list or drill-down (finding 702) |
| the string | `summarizeGateReports`, `renderGateDashboard`, `parseGateHistory` and `DEFAULT_TOP_REASONS` in `packages/core/src/report/dashboard.ts`; CLI `dashboard` with `--top` bounded 1..100 |
| the assertion | run ordering by `runAt` then run id; causes ranked by affected reports with one count per report; top-N cut and hidden count; blocked rows carry gate, code, field path and message; every report-supplied string escaped; malformed history refused with its field path; refused history writes nothing |
| `core` test suite | **270 files, 7,277 tests passed** (at v3.181) -- 16 in the new `gate-dashboard.test.ts` and 5 in `cli.test.ts` plus 4 from parameterised topic lists |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.181) |
| `cli` test suite | **4 files, 190 tests passed** (at v3.181) |
| repo test suite | **274 files, 7,467 tests passed** (at v3.181) |
| new tests | **7,252 -> 7,277 core (+25)**, **187 -> 190 cli (+3)** |
| test lines | **125,762 -> 126,104 core**, **3,242 -> 3,321 cli** |
| `Tracked files` | **700 -> 702** -- one new source file and one new test file |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **100**, `Source lines` **35,241**, `Test files` **270 core + 4 cli**, `Test lines` **126,104 core + 3,321 cli**, `Tests` **7,277 core + 190 cli**, `Tracked files` **702**); `golden-master/doc-counts.json` refreshed (core 270/7,277, cli 4/190, repo 274/7,467); the open-list pin moved to v3.181 with the count unchanged at 51 |
| CI | run `51266862047` on `dce0036`: **10 of 10 jobs success** -- the newest green run the recording holds and the one this round reads against; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 702 added under "A gate history is read as a dashboard, and every blocked case names its field" |

### What is not claimed

That V1 or V2 exist, that the trend is wider than the history a caller recorded,
that a pass rate is per case unless per-case reports are supplied, or that
anything collects reports on a schedule. The dashboard is a static page; no
server, no polling and no new dependency.

## v3.182 — the V1 mapping workbench reads a rule change before a human approves it

### The claim

The mapping workbench (M26) is the H1 review surface for cold-start rules. A
reviewer needs three answers: which rules changed between two versions, what the
rules do to a sample of real rows, and which proposals can be approved in one
batch. None of the three had a reader.

### The observation

The pieces existed separately. `transformBatch` runs a rule set over records,
`proposal.ts` decides one proposal at a time, and `isValidRuleChange` checks a
change's shape. Nothing compared two rule sets, nothing showed a sample before
and after, and nothing grouped a set of proposals into one decision.

### The repair

`packages/core/src/report/mapping.ts` adds `diffRuleSets`, `previewSamples`,
`batchApproveProposals`, `renderMappingWorkbench` and three strict readers
(`parseRuleSet`, `parseSamples`, `parseProposals`). The diff matches by rule id
and refuses duplicate or empty ids; changed rules list each differing field as
JSON text compared by value. The preview calls the production engine, and the
batch decision reuses the proposal state machine, skipping a failing or decided
proposal with its reason. The CLI gains `rca-bench mapping` with `--before`,
`--after`, `--samples`, `--id-field`, `--proposals`, `--title` and `--output`;
the page is a preview and approval still goes through `rca-bench evolve approve`.

### Falsification

Red first: the new suite could not import the module. After the first draft 2 of
17 failed on expectations the test had wrong -- the stable JSON sorts keys and
the diff cell carries its status class. The repaired 21 tests hold the diff
statuses, key-order insensitivity, the two id refusals, the preview order and
counts, quarantine reasons, misses and duplicates, the two batch skip reasons,
input immutability, the duplicate refusal, the three parser refusals and
accepted shapes, the page's empty states, batch outcomes and escaping of every
rule, sample and proposal value. The CLI tests hold parsing, each missing input,
the end-to-end page, `--title` with `--output` and proposals, and a malformed
rule file that writes nothing.

### Readings

> Ledger for `v3.182`.

| item | value |
| --- | --- |
| the subject | the V1 mapping workbench had no reader for a rule diff, a sample preview or a batch approval (finding 703) |
| the string | `diffRuleSets`, `previewSamples`, `batchApproveProposals`, `renderMappingWorkbench`, `parseRuleSet`, `parseSamples`, `parseProposals` in `packages/core/src/report/mapping.ts`; CLI `mapping` |
| the assertion | diff statuses and field-level JSON values; key order is not a change; absent field is `null`; duplicate/empty rule id refused; preview uses the production engine and reports misses/duplicates; batch skips failing/decided with reason and refuses duplicate ids; malformed files refused with field path and write nothing; every value escaped |
| `core` test suite | **271 files, 7,310 tests passed** (at v3.182) -- 25 in the new `mapping-workbench.test.ts` and 8 in `cli.test.ts` |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.182) |
| `cli` test suite | **4 files, 193 tests passed** (at v3.182) |
| repo test suite | **275 files, 7,503 tests passed** (at v3.182) |
| new tests | **7,277 -> 7,310 core (+33)**, **190 -> 193 cli (+3)** |
| test lines | **126,104 -> 126,531 core**, **3,321 -> 3,417 cli** |
| `Tracked files` | **702 -> 704** -- one new source file and one new test file |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **101**, `Source lines` **35,903**, `Test files` **271 core + 4 cli**, `Test lines` **126,531 core + 3,417 cli**, `Tests` **7,310 core + 193 cli**, `Tracked files` **704**); `golden-master/doc-counts.json` refreshed (core 271/7,310, cli 4/193, repo 275/7,503); the open-list pin moved to v3.182 with the count unchanged at 51 |
| CI | run `51273700483` on `27051ed`: **10 of 10 jobs success** -- recorded as the 72nd reading; the run of this commit closes the row |
| acceptance | finding 703 added under "A rule change is read before a human approves it" |

### What is not claimed

That V2 or the V3 trend exists; that the page collects anything or calls a model;
that a preview approves; or that an approval written by this round changes a
stored proposal. The renderer is static and the round adds no LLM call.

## v3.183 — the V2 annotation workbench reads a timeline, a chain and two annotators

M4/V2 (`M27 ui/annotation`) had no reader. The H3 gate asks for a multimodal
timeline, a causal chain editor, an evidence checkpoint editor and a two-annotator
agreement check; `four-layer.ts` could say whether a finished case's layers were
filled, but nothing aligned modalities on one window, validated an in-progress draft
against the case's entities, or measured agreement. Finding 704.

**What changed.** `packages/core/src/report/annotation.ts` adds a pure timeline
normalizer, a draft validator, Cohen's kappa, a strict document reader and an escaped
page; the CLI gains `annotation`.

- `alignTimeline` places metrics, log density, spans, events and alerts as ratios of
  the case window, requires `start < inject < end`, keeps metric min/max, and refuses
  an out-of-window point, a non-finite metric value, a negative or non-finite log
  count and a span ending before it starts, naming the field each came from.
- `checkAnnotationDraft` reports step numbering, connectivity, unresolved endpoints or
  checkpoint entities, an empty mechanism, a step with no evidence, an evidence ref
  naming no checkpoint, an uncited checkpoint and a root cause off the chain.
- `cohenKappa` computes observed agreement, expected agreement and kappa over paired
  labels, excludes abstentions on either side, refuses duplicate case ids, and returns
  `null` with `no-paired-items` or `expected-agreement-one` when kappa has no value.
- `parseAnnotationDocument` refuses a malformed document with the path of the first
  offending field and duplicate case ids; `renderAnnotationWorkbench` draws all five
  modalities on one SVG axis with an inject line, the chain and checkpoint tables with
  cited-by steps, the findings, and the agreement summary, label counts and
  disagreements; every value is escaped.
- `rca-bench annotation --input <document.json> [--title] [--output]` renders or writes
  the page; a malformed document writes nothing.

**Falsification.** Red first: the new test file could not import the module. After the
first implementation it was green, and the only coverage gap was two renderer branches
(no-evidence step cell and uncited checkpoint cell), repaired by one test that renders
both. Demonstrations held include the three out-of-window timestamps, negative and
non-finite log counts, a span ending before it starts, every draft finding, a kappa of
0.6 on the 10-item table, kappa 0 on perfect one-label agreement reported as undefined
rather than zero, abstention exclusion, both parser path refusals and escaping of every
heading, label, mark and table cell.

### Readings

> Ledger for `v3.183`.

| item | value |
| --- | --- |
| the subject | the V2 annotation workbench had no reader for a timeline, a chain or checkpoint draft, or two annotators' agreement (finding 704) |
| the string | `alignTimeline`, `checkAnnotationDraft`, `cohenKappa`, `parseAnnotationDocument`, `renderAnnotationWorkbench` in `packages/core/src/report/annotation.ts`; CLI `annotation` |
| the assertion | window ratios and min/max; out-of-window and malformed readings refused by field; each draft finding carries its field path; kappa excludes abstentions and both undefined reasons return null; duplicate case ids refused; malformed documents refused by path and write nothing; every value escaped |
| `core` test suite | **272 files, 7,350 tests passed** (at v3.183) -- 32 in the new `annotation-workbench.test.ts`, 4 in `cli.test.ts`, the rest in parametrized module gates |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.183) |
| `cli` test suite | **4 files, 196 tests passed** (at v3.183) |
| repo test suite | **276 files, 7,546 tests passed** (at v3.183) |
| new tests | **7,310 -> 7,350 core (+40)**, **193 -> 196 cli (+3)** |
| test lines | **126,531 -> 127,374 core**, **3,417 -> 3,540 cli** |
| `Tracked files` | **704 -> 706** -- one new source file and one new test file |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **102**, `Source lines` **37,079**, `Test files` **272 core + 4 cli**, `Test lines` **127,374 core + 3,540 cli**, `Tests` **7,350 core + 196 cli**, `Tracked files` **706**); `golden-master/doc-counts.json` refreshed (core 272/7,350, cli 4/196, repo 276/7,546); the open-list pin moved to v3.183 |
| CI | run `51280584266` on `a0eaef0`: **10 of 10 jobs success** -- recorded as the 73rd reading; the run of this commit closes the row |
| acceptance | finding 704 added under "A timeline, a causal chain and two annotators are checked before GT is accepted" |

### What is not claimed

That the page edits or persists a document; that kappa covers ordinal labels or more
than two annotators; that the timeline computes anything beyond window ratios; or that
the page calls a model. The renderer is static and the round adds no LLM call.

## v3.184 — seventeen CodeQL alerts, each repaired where the data crosses the boundary

The scanner held 17 open alerts against the tree: eleven `js/polynomial-redos`
(edge trimming in the token, injector and archive code, six ingest base URLs, and
the default email pattern in `gates.ts`), one `js/prototype-pollution-utility` in
the transform engine, two `js/incomplete-sanitization` (`scripts/check-l4-status.mjs`
and `scripts/gen-examples.mjs`), two `js/overly-large-range` on one character class
in `scripts/budget-readings.mjs`, and one `js/unvalidated-dynamic-method-call` in
`site/assets/app.js`. Finding 705.

**What changed.**

- `packages/core/src/util/trim.ts` adds `trimEdges`, `trimEndChars` and
  `trimStartChars`. The exported and pack code (`export/tokens.ts`,
  `fault/injector.ts`, `pack/archive.ts`) and all six ingest pullers
  (`clickhouse`, `elasticsearch`, `jaeger`, `kubernetes`, `loki`, `prometheus`)
  call them instead of `replace` with a leading or trailing `+` quantifier.
- The default email pattern in `DEFAULT_SENSITIVE_PATTERNS` gains a negative
  lookbehind, so a run of local-part characters has one possible match start.
- `transformBatch`'s `setPath` refuses a path segment named `__proto__`,
  `constructor` or `prototype` before any property is assigned, with a message naming
  the path and the key, and writes every other segment through `Object.defineProperty`.
- `site/assets/app.js` dispatches routes through an explicit `switch`
  (`rendererFor`) instead of indexing the route table with the hash name.
- `scripts/gen-examples.mjs` escapes `\` in `mdCell` first; `scripts/check-l4-status.mjs`
  escapes all regular-expression metacharacters before building a target pattern;
  `scripts/budget-readings.mjs` writes `[\w$.]` instead of the overlapping range.
- The two-line shift in `gen-examples.mjs` moved a throw from line 251 to 253; the
  gate-sites inventory was re-derived and carried all 120 throw annotations.

**Falsification.** Red first: `trim.test.ts` and `site-navigation.test.ts` were
written before the helpers and the route guard; the site test runs the shipped
`app.js` in a `vm` with a minimal DOM and proves `#/__proto__`, `#/constructor` and
`#/toString` all fall back to the overview. `transform.test.ts` refuses all three
reserved path segments and asserts no property arrives on `Object.prototype`.
`gates.test.ts` proves the lookbehind email pattern still matches after `(`.
`export-surface-enumerated.test.ts` registers the new module and its three exports;
the module-enumeration gates each add a case.

### Readings

> Ledger for `v3.184`.

| item | value |
| --- | --- |
| the subject | 17 open CodeQL alerts across regex edges, a transform target path, two script escapes, a character class and the site's route table (finding 705) |
| the string | `trimEdges`, `trimEndChars`, `trimStartChars` in `packages/core/src/util/trim.ts`; `setPath` in `transform/engine.ts`; `applyRoute` in `site/assets/app.js`; `mdCell`, regex escaping and character class in three scripts |
| the assertion | edge trims are single-pass; the email pattern matches after punctuation; a reserved path segment throws and leaves `Object.prototype` clean; inherited route names render the overview; the inventory carries all 120 throw annotations |
| `core` test suite | **274 files, 7,373 tests passed** (at v3.184) -- 9 in `trim.test.ts`, 5 in `site-navigation.test.ts`, 5 in `transform.test.ts`, 1 in `gates.test.ts`, 3 added by the module enumeration |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.184) |
| `cli` test suite | **4 files, 196 tests passed** (at v3.184) |
| repo test suite | **278 files, 7,569 tests passed** (at v3.184) |
| new tests | **7,350 -> 7,373 core (+23)**, **196 -> 196 cli** |
| test lines | **127,374 -> 127,581 core**, **3,540 -> 3,540 cli** |
| `Tracked files` | **706 -> 709** -- one new source module, two new test files |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **103**, `Source lines` **37,136**, `Test files` **274 core + 4 cli**, `Test lines` **127,581 core + 3,540 cli**, `Tests` **7,373 core + 196 cli**, `Tracked files` **709**); `golden-master/doc-counts.json` refreshed (core 274/7,373, cli 4/196, repo 278/7,569); `golden-master/gate-sites.json` re-derived for the shifted throw; the open-list pin moved to v3.184 (279 rounds, 36 wrote none) |
| CI | run `51280584266` on `a0eaef0`: **10 of 10 jobs success** -- recorded as the 73rd reading; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 705 added under "A rule target, a route name and an edge scan stay inside the string they own" |

### What is not claimed

That the 17 alerts close before the scan of the shipping commit; that caller-supplied
`sensitivePatterns` are bounded; or that the zod 4, vitest 4, minimatch 11 and
companion dependency alerts are addressed. No LLM call is added.

## v3.185 — zod 4 and vitest 4: twelve dependency alerts closed and six comparators a new instrument exposed

Twelve open Dependabot alerts all required a major move: `zod` 3.25.76, `vitest` 3.2.4,
`@vitest/mocker` 3.2.4, `tinypool` 1.1.1 and `minimatch` 9.0.9. Finding 706.

**What changed.**

- `zod` 4.6.7 replaces 3.25.76; the thirteen `z.record(value)` calls in `ir/schema.ts`,
  `report/mapping.ts` and `cli/args.ts` become `z.record(z.string(), value)`. The enum refusal
  now reads `Invalid option: expected one of ...`, and the guard's assertion names the four
  checkpoint reference kinds.
- `vitest` and `@vitest/coverage-v8` move to 4.1.12. `stall-watch.ts` registers its suite hook as
  `afterAll(({}, suite) => ...)` because vitest 4 passes a fixture context first and requires it to
  be destructured.
- The lockfile drops `tinypool` and `minimatch` with `test-exclude`.
- Vitest 4's AST-based coverage remapping counts a function only when it is invoked. Six `sort`
  comparators had never run; six tests now feed two items to each, and a seventh covers the
  newline-less error branch of `describeSchemaFailure`.

**Falsification.** Red first: before the rewrite the type checker named all thirteen
`z.record` sites; under vitest 4 the suite read functions 99.56 and named the six uncovered
callbacks; the nested stall run failed `FixtureParseError` with every test passing until the
hook took the new argument shape. After the seven tests functions are 100 and every per-file
threshold clears.

### Readings

> Ledger for `v3.185`.

| item | value |
| --- | --- |
| the subject | twelve Dependabot alerts on `zod`, `vitest`, `@vitest/mocker`, `tinypool` and `minimatch`, and the six uncovered comparators the vitest 4 coverage instrument exposed (finding 706) |
| the string | `zod` 4.6.7; `vitest` and `@vitest/coverage-v8` 4.1.12; thirteen `z.record(z.string(), ...)` calls; `afterAll(({}, suite) => ...)`; seven comparator and branch tests |
| the assertion | the suite passes under zod 4 and vitest 4; functions return to 100 per file; the enum refusal names the accepted vocabulary; the stall hook keeps its signature |
| `core` test suite | **274 files, 7,380 tests passed** (at v3.185) -- six sort-comparator tests and one `describeSchemaFailure` branch test |
| coverage | core **99.96 / 99.43 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.185) |
| `cli` test suite | **4 files, 196 tests passed** (at v3.185) |
| repo test suite | **278 files, 7,576 tests passed** (at v3.185) |
| new tests | **7,373 -> 7,380 core (+7)**, **196 -> 196 cli** |
| test lines | **127,583 -> 127,666 core**, **3,540 -> 3,540 cli** |
| `Tracked files` | **709 -> 709** -- no file added or removed |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **103**, `Source lines` **37,136**, `Test files` **274 core + 4 cli**, `Test lines` **127,666 core + 3,540 cli**, `Tests` **7,380 core + 196 cli**, `Tracked files` **709**); `golden-master/doc-counts.json` refreshed (core 274/7,380, cli 4/196, repo 278/7,576); `golden-master/ci-readings.json` now holds **74** recordings (run `51296843099`); the open-list pin moved to v3.185 (280 rounds, 37 wrote none) |
| CI | run `51296843099` on `b23698e`: **10 of 10 jobs success** -- recorded as the 74th reading; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 706 added under "A dependency major boundary, a comparator and a schema message are read where they run" |

### What is not claimed

That the twelve Dependabot alerts are closed before the scan of the shipping commit;
that the two majors change nothing the suite does not exercise; or that the branch
reading rose -- it moved from 99.95 to 99.42 because the new instrument counts
conditional expressions the old mapping folded into their parent statement. No LLM
call is added and the cost of this round is zero.


## v3.186 — a gate history grows across runs, its trend is read, and HITL review has a budget verdict

The V3 dashboard could read a recorded history across runs, and nothing produced a second
entry: `rca-bench gate` printed one report per bundle to stdout, so a trend was a table a
caller built by hand. The HITL ceiling in acceptance 7.3 -- 22.5 person-days per 1,000
cases, design failure above 25 -- had no reader at all. Finding 707.

**What changed.**

- `summarizeGateReports` adds `previousPassRate`, `passRateDelta` and `direction`
  (`baseline` / `up` / `down` / `flat`) to each ordered run, and the page renders a Trend
  column with `baseline`, a signed percentage-point delta and an `ok` / `bad` / `scope`
  class.
- `appendGateHistory` validates the existing history and the incoming report, refuses a
  case already recorded in the run and refuses one run id carrying two clocks;
  `rca-bench gate --history <file>` writes through it, creating a missing file and
  leaving an unreadable one untouched. Each gate invocation is one run.
- `evolution/hitl-budget.ts` weights recorded sessions by covered cases, normalises them
  to person-days per 1,000 cases, compares each checkpoint with the documented range and
  returns `within-budget`, `over-budget`, `design-failure` or `unmeasured`; a missing
  checkpoint makes the total null and the verdict `unmeasured`. `rca-bench hitl-budget
  --input timings.json` prints the JSON report and exits 0 only on a within-budget
  verdict.
- The new module and its two runtime exports are listed in the export enumeration, the
  command in the help-topic vocabulary and the CLI reference documents `--history` and
  `hitl-budget`.

**Falsification.** Tests were written before the implementation. Two fixture defects
surfaced on the first run: the HITL helper scaled minutes by 4.8 instead of 0.48 (ten
times the budget), and the CLI duplicate-case test depended on a millisecond boundary
because the second `gate` call reused the first `runAt` -- the code now checks a
duplicate case before the clock conflict, which is the deterministic refusal the test
names. Coverage then confirmed every new arm executed; the repository table and
doc-counts snapshot moved to 275 / 7,411 core, 4 / 205 cli, 279 / 7,616 repo, 711 tracked
files.

### Readings

> Ledger for `v3.186`.

| item | value |
| --- | --- |
| the subject | the V3 gate-history trend and its multi-run production entry, and the acceptance 7.3 HITL budget verdict (finding 707) |
| the string | `previousPassRate` / `passRateDelta` / `direction` on `GateRunRow`; `appendGateHistory`; `gate --history`; `summarizeHitlBudget` / `parseHitlTimings`; `hitl-budget` |
| the assertion | run deltas follow the ordered runs and the first is baseline; duplicate case and mixed-clock entries are refused before writing; a missing checkpoint makes the total null; 22.5 passes, 23.5 is over-budget, 25.5 is a design failure |
| `core` test suite | **275 files, 7,411 tests passed** (at v3.186) -- 12 HITL budget tests, 10 dashboard trend/append tests, 5 CLI parse tests and the help-topic enumeration |
| coverage | core **99.96 / 99.43 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.186) |
| `cli` test suite | **4 files, 205 tests passed** (at v3.186) |
| repo test suite | **279 files, 7,616 tests passed** (at v3.186) |
| new tests | **7,380 -> 7,411 core (+31)**, **196 -> 205 cli (+9)** |
| test lines | **127,666 -> 128,001 core**, **3,540 -> 3,781 cli** |
| what was re-derived, not grown | `docs/progress.md` repository table re-derived (`Source files` **104**, `Source lines` **37,450**, `Tracked files` **711**) |
| CI | run `51309877687` on `55c2e28`: **10 of 10 jobs success** -- recorded as the 75th reading; `lane-drift` eligible 25 -> **26**; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 707 added under "A multi-run history and a HITL budget are read from recorded numbers" |

### What is not claimed

That a real team's HITL hours were timed: the suite proves the arithmetic and the verdict
over fixtures, while the milestone's real measurement still needs recorded review
sessions. That a trend predicts the next run, that the history is collected on a
schedule, or that the trend table is wider than the reports a caller recorded. No LLM
call is added and the cost of this round is zero.
## v3.187 — an approved proposal takes effect, and the rule set it lands on is checked

M5's loop is proposal -> approval -> effect -> rollback. The middle link was missing:
`evolve` could propose, approve, reject and compute stale cases, and `isProductionReady`
was a predicate only the mapping workbench read, but no command applied an approved
proposal's changes to a rule set. `evolve apply` is that link. Finding 708.

**What changed.**

- `applyProposal(proposal, rules)` refuses anything that is not production-ready and
  names why (`status is pending`, `its regression did not pass`, `it names no base
  version`, `it carries no changes`, `it carries a malformed rule change`), refuses two
  changes to one rule, refuses an add of a rule the set already has, refuses an update
  or remove when the rule is missing or when the current rule does not equal the
  reviewed `before` (compared as canonical JSON, so key order is not a change), applies
  updates in place and adds at the end, and never mutates the input array.
- `isValidRuleChange` now compares `change.ruleId` with the id inside its before/after
  payload. It used to accept a change naming `r1` while carrying an `r2` rule, so a
  reviewer could read one rule and an apply step would touch another.
- `rca-bench evolve apply --input approved.json --rules rules.json [--output next.json]`
  reads the rule set through `parseRuleSet`, writes the next set to `--output` or
  stdout, and exits 1 without writing when the proposal or the rule set is refused.
- `applyProposal` is exported, listed in the export enumeration; `EVOLVE_ACTIONS` now
  has five actions in lifecycle order (`propose`, `approve`, `reject`, `apply`, `stale`)
  and the CLI reference, architecture and user guide document the step.

**Falsification.** Tests were written before the implementation: the seventeen new
cases in `evolution.test.ts` failed on the first run (fifteen for `applyProposal`, two
for the `ruleId`/payload mismatch `isValidRuleChange` had accepted); an eighteenth
covers rules carrying arrays and nulls in the canonical comparison. The CLI end-to-end
cases failed with `unknown evolve action 'apply'` until the core build was refreshed;
the parser cases were added against the new action subset. Coverage then confirmed
every new arm executed; the counts moved to 275 / 7,434 core, 4 / 210 cli, 279 / 7,644
repo; volume-23 crossed its 200,000-byte budget and the round opened volume-24 (712 tracked
files).

### Readings

> Ledger for `v3.187`.

| item | value |
| --- | --- |
| the subject | the missing "takes effect" link of the evolution loop and the rule-id check a change never carried (finding 708) |
| the string | `applyProposal`; `evolve apply --input --rules --output`; `isValidRuleChange` comparing `ruleId` with its payloads |
| the assertion | only an approved, passing proposal applies; a moved rule is a conflict not an overwrite; updates keep position and adds append; one rule changed twice is refused; the input rule array is untouched |
| `core` test suite | **275 files, 7,434 tests passed** (at v3.187) -- 18 apply/validity tests, 4 parser tests and the vocabulary action case |
| coverage | core **99.96 / 99.43 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.187) |
| `cli` test suite | **4 files, 210 tests passed** (at v3.187) |
| repo test suite | **279 files, 7,644 tests passed** (at v3.187) |
| new tests | **7,411 -> 7,434 core (+23)**, **205 -> 210 cli (+5)** |
| test lines | **128,001 -> 128,200 core**, **3,781 -> 3,898 cli** |
| `Source lines` | **37,450 -> 37,611**; `Source files` **104**; `Tracked files` **711 -> 712** (volume-24 opened at the 200,000-byte budget) |
| CI | run `51333502691`: **10 of 10 jobs success** -- recorded as the 76th reading; `lane-drift` eligible 26 -> **27**; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 708 added under "An approved evolution takes effect only against the rule set it was reviewed on" |

### What is not claimed

That an applied rule set is enforced by `transform` itself: `transform` still executes
whatever rule file it is given, and `evolve apply` is the producer of the next set, not
a gate around the transform command. That applying a proposal marks already-exported
cases stale (rollback staleness stays `evolve stale`, on failure or rejection only), or
that the rule set is committed to Git by this command. No LLM call is added and the cost
of this round is zero.

## v3.188 — a stale case reaches its export, and a pass-rate fall raises an alert

M5's rollback line said a failed or rejected proposal marks its affected cases stale; the
list went to stdout, so an exported case directory could not tell a consumer that it was
stale. And the pass-rate trend built at v3.186 was a rendered column only: a run whose
admitted share fell beyond a threshold notified nothing. Finding 709.

**What changed.**

- `staleMarkerFiles(written, affectedCases, proposal)` maps each stale case to a
  `STALE.json` marker under the directory the exporter reported, with `reason` `rejected`
  (when rejected, even if the regression also failed) or `regression-failed`; a stale case
  the map does not place is reported in `unexported` instead of receiving an invented
  path, and a directory that is empty, absolute, carries a `..` segment or a backslash is
  refused. An approved, passing proposal returns no markers.
- `rca-bench export --target rcaeval --written <file>` records the exporter's own
  case-to-directory map (`RcaEvalOutcome.written`) as JSON; the parser admits the flag
  only for `rcaeval`, because the other exporters report no case directories.
- `rca-bench evolve stale --written <file> --out-dir <dir>` (both required together)
  writes the markers, keeps the stale-id list on stdout, warns on stderr about stale cases
  with no exported directory, and refuses a map that is not a JSON object of strings.
- `detectPassRateDrift(runs, thresholdPoints = 10)` reads the run rows `summarizeGateReports`
  already computes and returns each consecutive fall at or beyond the threshold, with
  `dropPoints` rounded to hundredths so 90 of 100 admitted cases (9.999999999999998
  points) alerts exactly at ten. `gate --history` prints one `alert:` line on stderr for
  the run it just appended and keeps exit 0 for a produced report.
- Both new exports are enumerated; `docs/cli-reference.md`, `docs/architecture.md` and
  `docs/user-guide.md` document the map, the markers and the alert.

**Falsification.** Tests were written before the implementation: the new unit cases failed
with `staleMarkerFiles is not a function` and `detectPassRateDrift is not a function`, the
parser cases failed on the unknown `--written`, and the CLI end-to-end cases failed until
the core build carried the new functions. Coverage afterwards walked the marker reason
arms, the unexported and escaping-directory refusals, the exact-threshold arithmetic and
the per-append alert filter.

### Readings

> Ledger for `v3.188`.

| item | value |
| --- | --- |
| the subject | rollback staleness written onto the exported case tree, and a threshold alert on the gate pass-rate trend (finding 709) |
| the string | `staleMarkerFiles` / `STALE_MARKER_FILE`; `export --written <file>`; `evolve stale --written <file> --out-dir <dir>`; `detectPassRateDrift` / `DRIFT_ALERT_THRESHOLD_PP = 10`; `alert:` on `gate --history` stderr |
| the assertion | a rejected or failed proposal marks each exported stale case with `STALE.json`; unexported cases are reported and escaping directories refused; a fall of exactly ten points alerts and custom thresholds are honoured; `gate` warns only about the run it just appended and still exits 0 |
| `core` test suite | **275 files, 7,451 tests passed** (at v3.188) -- 7 marker tests, 4 drift tests, 6 parser tests |
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.188) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.188) |
| repo test suite | **279 files, 7,671 tests passed** (at v3.188) |
| new tests | **7,434 -> 7,451 core (+17)**, **210 -> 220 cli (+10)** |
| test lines | **128,200 -> 128,427 core**, **3,898 -> 4,089 cli** |
| `Source lines` | **37,611 -> 37,832**; `Source files` **104**; `Tracked files` **712** (no new file: both features live in existing modules) |
| CI | run `51349983177`: **10 of 10 jobs success** -- recorded as the 77th reading; `lane-drift` eligible 27 -> **28**; the run of the commit that ships this round is the one that closes this row |
| acceptance | finding 709 added under "Rollback staleness reaches the exported tree, and a fall in pass rate raises an alert" |

### What is not claimed

That an export harness reads or skips a marked case, that the alert fails a build or
reaches a notification service, or that a rerun clears a marker. No LLM call is added and
the cost of this round is zero.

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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.189) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.190) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.191) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.192) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.193) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.194) |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.195) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.195) |
| repo test suite | **281 files, 7,719 tests passed** (at v3.195) |
| new tests | **7,496 -> 7,499 core (+3)**, **220 cli (+0)** |
| test lines | **129,205 -> 129,255 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.196) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.196) |
| repo test suite | **281 files, 7,719 tests passed** (at v3.196) |
| new tests | **7,499 -> 7,499 core (+0)**, **220 cli (+0)** |
| test lines | **129,255 -> 129,260 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.197) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.197) |
| repo test suite | **281 files, 7,731 tests passed** (at v3.197) |
| new tests | **7,499 -> 7,511 core (+12)**, **220 cli (+0)** |
| test lines | **129,260 -> 129,425 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.198) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.198) |
| repo test suite | **281 files, 7,731 tests passed** (at v3.198) |
| new tests | **7,511 core (+0)**, **220 cli (+0)** |
| test lines | **129,425 -> 129,426 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.199) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.199) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.199) |
| new tests | **7,511 -> 7,512 core (+1)**, **220 cli (+0)** |
| test lines | **129,426 -> 129,335 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.200) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.200) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.200) |
| new tests | **7,512 core (+0)**, **220 cli (+0)** |
| test lines | **129,335 -> 129,336 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.201) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.201) |
| repo test suite | **281 files, 7,732 tests passed** (at v3.201) |
| new tests | **7,512 core (+0)**, **220 cli (+0)** |
| test lines | **129,336 -> 129,337 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.202) |
| `cli` test suite | **4 files, 220 tests passed** (at v3.202) |
| repo test suite | **281 files, 7,739 tests passed** (at v3.202) |
| new tests | **7,512 -> 7,519 core (+7)**, **220 cli (+0)** |
| test lines | **129,337 -> 129,407 core**, **4,089 cli** |
| `Source lines` | **37,916**; `Source files` **104**; `Tracked files` **716** |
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
| `core` test suite | **277 files, 7,519 tests passed** (as of this commit) |
| coverage | core **99.96 / 99.44 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (as of this commit) |
| `cli` test suite | **4 files, 220 tests passed** (as of this commit) |
| repo test suite | **281 files, 7,739 tests passed** (as of this commit) |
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
