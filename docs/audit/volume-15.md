# Audit · volume 15

Findings 651–663, from the rounds recorded in `progress/volume-20.md` as `v3.148`, `v3.149` and `v3.150`, and
in `progress/volume-21.md` as `v3.151`, `v3.152`, `v3.153`, `v3.154` and `v3.155`.

## Finding 651 — an action is identified by the action, not by the name of the step that uses it

`commandOf` answers one question -- *what did this step run* -- and every number in
`golden-master/ci-readings.json` is filed under its answer. For a step with a `run:` block the answer was
the command's own text. For a step with a `uses:` line it was `` `step:<name>` ``, and that is not a command.
It is the label above one.

Two failures follow, and they point in opposite directions:

| what moved | what the identity saw | what `R10` then divided |
| --- | --- | --- |
| `actions/checkout@v3` → `@v4` under one step name | the same command | the new program's bound by the old program's days |
| `Check out` → `Check out the tree`, same action | two commands | the newest day alone -- the sample of one the rule exists to remove |

The first is the shape the entry (`O-132`) named. The second is the one it did not: the entry framed the
choice as "a series per version" against "say the version is not part of the identity", and both of those
keep the name, so both would have left a rename costing a series. The name was the thing doing the damage.

### The measurement, taken before the repair

Every reading records its commit, so the file at each commit can be asked what the step actually ran. One
request per tree, 39 trees, 40 readings:

| fact | value |
| --- | --- |
| step rows in the history | **3,300** |
| rows whose command is a step name | **994** |
| trees those rows were measured on | **39** |
| of the 994, rows whose own commit runs another action | **0** |

and by the action they ran:

| the action | rows |
| --- | --- |
| `actions/checkout@v4` | 318 |
| `actions/setup-node@v4` | 318 |
| `pnpm/action-setup@v4` | 318 |
| `actions/upload-artifact@v4` | 40 |

So the defect was **latent**: no reading in this repository was ever spent by a version other than the one
the tree now states, and no bound divides by any of these rows -- the first three are the prefix, which `R14`
forbids a bound of its own, and the fourth carries none. That is the same distinction `v3.146` drew about
`failure` steps: a rule that is right only because nothing has moved is a rule nobody has seen work, and the
day an action is upgraded it would be wrong with nothing to say so.

### The repair

| the question | the answer |
| --- | --- |
| what is a `uses:` step's identity | `` `uses:<owner/repo@reference>` `` -- the program, not the label |
| what happens to the rows already written | they are given the action their own commit states |
| what if a row disagrees with its commit | refused, in either direction, and nothing is written |
| what if the commit's workflow cannot be read | refused, naming the run that records that tree |

`--relabel-actions` is the mode that does the third and fourth. It is not a re-recording: the numbers stay
where they are, and only the command beside each one is replaced, from the document that has been answering
this question since `v3.147` -- the workflow at the row's own commit. Measured on the shipped file: **994 of
3,300** rows rewritten, **39** trees read. Run a second time: **0 of 3,300**, byte for byte identical, which
is the property that makes it safe to run against a file in git.

The identity reaches two places besides `R10`.

**The prefix.** `sharedPrefixOf` compares the steps every job shares, and its own docstring has said "name and
command both" since it was written -- while comparing the name and an empty string for every action step,
because it read `run:` and an action has none. The one kind of step a workflow writes most often was the one
kind whose command that rule never read. Two jobs at two versions of one action are two things, and the
prefix now stops there.

**The recorder.** A recording writes the command beside each number, and `v3.147` held the tree on disk to the
tree the run used. With the version in the identity that comparison reaches actions: a run whose step used
`@v3`, recorded against a tree at `@v4`, is drift. Nothing else in this repository could have seen it -- the
step keeps its name, its position and its inputs.

### What it does not claim

An action's `with:` block is not part of the identity, and this workflow holds the pair that leaves pooled:
`backend / Check out` clones shallow while the other seven clone the full history, and they are one series.
The choice errs in `R10`'s direction -- pooling makes the denominator the slower of the two shapes, where
splitting would let the faster shape justify a smaller bound -- and it is the same answer the file already
gave for `env:` blocks on `run:` steps. A local action (`uses: ./x`) is the residual no reading of the
workflow can close: it names a path, and the bytes behind it are not in the file. Nothing here uses one.

### What it costs

**39 requests, once.** The mode reads one document per tree rather than one per reading, because two attempts
of one run are two readings of one commit. A round that records normally pays nothing new: the identity is
computed from a file the recorder already fetches.

### The round's own defects

- **A mutation survived the test written to kill it.** "The file is written even when nothing was relabelled"
  left the suite green, because the idempotence case wrote its fixture with the same 2-space layout the mode
  writes: *left alone* and *rewritten identically* were the same bytes. The fixture is now written **compact**,
  which is a layout the mode never emits, and the mutation dies.
- **A refusal with an unreachable half.** The first draft refused a row when `row.command !== `step:<name>`
  **or** when the commit's command was itself a step name -- and the second clause could not be reached,
  because a commit's step name is the name the row is keyed by, so the equality test above had already
  continued. The condition it needed was `!theirs.command.startsWith('uses:')`: the case to refuse is a row
  that names a step where its commit runs a **command**, which no recorder in this tree ever wrote.

### Falsifications

| the mutation | reds |
| --- | --- |
| an action step is identified by its name again, so a version bump is invisible | 8 |
| the prefix compares a name and an empty string for every action step | 1 |
| the action a step uses is not carried out of the reader | 6 |
| the history is rewritten without asking what each row's commit states | 2 |
| a row that names a step where the commit runs a command is rewritten instead of refused | 1 |
| the file is written even when nothing was relabelled | 1 |
| a row no tree can place is carried rather than refused | 1 |
| a tree whose workflow cannot be read is walked as an empty tree | 4 |
| the mode is not a mode: the flag is parsed and never branches | 7 |
| the mode takes a measurement and ignores it | 1 |

**10 mutations, 32 reds**, measured on the green tree, no survivors. The seven new claims in the inventory --
one exit, which is the usage check that gained the mode's clause, and six throws -- are 7 of 7 credited by
`verify-sites-are-sensitive.mjs` (1 exit hollowed, 6 throws removed, 0 survivors). The mode's success path
ends on `process.exit(0)`, which is a call and not a site: **165** calls and **146** sites became **166** and
**146**, the first time in eleven rounds the pair has moved apart.

## Finding 652 — a day is refused for the steps it cannot place, and the floor that makes that sayable

`O-130` was opened by `v3.146`'s repair: a day whose `ci.yml` the reader could not walk became unseedable **in
full**, where `v3.145` would have appended it with a bound nobody could read. The entry offered two answers --
keep only the day's `success` steps, or let the reader return the bounds it recognised so a day is refused for
the steps it cannot place -- and the first was already refused for a *readable* day: a seed that keeps the
steps it likes deletes the slow steps of the day, and those are the denominator.

The second answer is right, and it is unsound without a floor. The reader walks two ways -- a job-and-step scan,
then a key-and-block scan per step -- and both left the lines they did not recognise **alone**. So "no refusal
for this job" did not mean "every line of this job was understood"; it meant "this reader did not look". A
bound written one space off was the shape that matters, and it was measurable on the shipped file:

| the file | steps declaring their own bound | what the reader said |
| --- | --- | --- |
| `.github/workflows/ci.yml` | **38** | nothing |
| the same file, one bound one space left | **37** | nothing |

One bound left the reading in silence. A seed built on that reading would take a step the runner killed at
that bound for a duration the command spent, which is `O-127` reached by a route nobody was watching.

The repair is two halves that only work together.

**The floor.** Every line a rule consumed is recorded; every line inside the jobs block that no rule consumed
is refused, at a step's indent or above. Ten spaces and deeper is block body -- `run:` bodies, `env:` entries,
the values of `with:` -- because no bound can be written there, and the block a body belongs to is a key the
floor has already judged. The same file now answers with one sentence naming the line, the job, and the
spelling the reader reads.

**The scopes.** The sentences are unchanged -- `errors` is what every caller prints -- and beside them each
refusal names what it poisons:

| scope | the shapes | what a caller may still use |
| --- | --- | --- |
| `file` | no `jobs:`, a step before any job, zero steps | nothing |
| `job` | unknown key at four spaces, refused key, job `if:` that narrows, a `- ` with no `name:` | every other job |
| `step` | neither `run:` nor `uses:`, a `run:` block with no body, an `env:` entry with no name | the step's neighbours |

A name-less step poisons its **job** rather than itself, and that is not a detail: the invisible step may hold
a bound for a step the report names, so the doubt is the job's list.

**Two callers, two answers, and the difference is the spread of the doubt.** A seed asks, per number, which
command spent it and what bound could have stopped it; both are facts about that step's own lines. So a job the
reader could not finish costs that job's steps, and the day still lands with a line naming the job, quoting the
reader's own sentence, and saying that no step of it can be placed -- which is a different sentence from "that
day has no job `x`", because the acts that follow differ. A recording asks whether **two trees are one**, so a
job this reader could not describe is refused whole.

That second refusal is also a repair, and it is the round's own find. An unreadable job is *absent* from the
day's map, and an absent job is exactly what a job the run did not report looks like -- a state `driftOf`
tolerates on purpose, because a declared job waiting for its first run is a state the gate is green in. So the
one job the reader could not describe was the one place a drift could sit unseen. It is now the first thing the
comparison returns, before any pair it would otherwise have compared.

**What the floor says about this repository: nothing.** The mode that reads every tree the history names was
run again under it -- 40 readings on 39 commits -- and found **0** lines it could not place, **0 of 3,300** rows
to rewrite, and wrote nothing. The floor refuses no day this project has ever recorded, and the scopes cost no
reading its numbers.

**What it does not claim.** That the reader reads any spelling. It reads one -- a step at six spaces, its keys
at eight, a body at ten -- and the floor converts the others from a misreading into a refusal. Whether that
boundary should be removed by an indentation-aware parser is `O-134`, and it is a rewrite of the reader every
gate but one depends on. Nor that a day with no `jobs:` block can be seeded: with no job there is no command a
number could be placed on.

**The round's own defects.** A body consumed only for the keys that were tolerated: `strategy:` -- refused --
had its `fail-fast:` body read as a step, so the job answered with two refusals where the rule is one, and the
case that pins *one* refusal found it. And a mutation harness that measured its own environment: it passed a
hand-built environment instead of inheriting one, and under it a dozen tests in a different file reported red
for every mutation of the recorder, including ones they do not touch. The same mutation with the parent's
environment gives one red. The published counts are the second measurement.

**Falsifications.** 10 mutations, **87** reds, measured on the green tree, no survivors: a job refusal reaching
the whole file (9), a step refusal reaching its job (3), the floor gone (3), the floor refusing block bodies
(26), a job key's body read as steps (31), the sentences detached from the refusals (6), a day refused whole
again (5), a refused job placed anyway (2), the comparison ignoring what it could not read (1), and the mode's
refusal without its reason (1).

**The inventory.** Nothing moved: 146 sites across 69 scripts, throws 22 fatal / 83 unguarded / 1 guarded / 10
rethrow -- 116 partitioned, 248 proved claims, 166 exit calls of which 20 are zero. One row did move:
`workflowOfThatDay`'s throw changed its sentence, the carry matches a sentence, so its proof was dropped rather
than carried, and it was re-declared against the test that reaches it and measured again.

## Finding 653 — a tree costs the faster of its attempts

`O-135` asked whether a reading can say that it measured a slow **program** or a slow **machine**, and it asked
it about one number: the sites battery's second shard, **881 s** on a shared runner at load 5.6 with a
four-CPU quota. Read by `R4` and `R10`, that number is a requirement of thirty minutes against a bound of
twenty-two, so recording the day would have raised a bound for a reason that is not the program's. The entry
offered three instruments -- the runner's own timestamps, a load average read beside the job, and *the same
step measured twice on one tree* -- and named the third as the only form of the question the file already
knows how to ask. This round took it.

**The entry's own arithmetic was wrong, and wrong in the way the campaign is against.** `v3.149` wrote "717 s
where the fastest reading of it is 519 s". The shard spent 881 s; 519 s is a reading of the *first* shard's
step, in another run. One command's slow day was compared with another command's fast one -- `R10`'s defect,
in prose rather than in arithmetic -- and it made a 47% gap look like a 38% one. The series the bound is
actually sized from held 40 readings before this round: **285 s** fastest, **481 s** middle, **881 s**
slowest.

**The measurement.** The delivery run was re-run, which GitHub numbers as attempt 2 of the same run id, and
the recorder gained `--attempt`:

| | attempt 1 | attempt 2 | the two attempts |
| --- | --- | --- | --- |
| the second shard | 881 s | **880 s** | 0.1% apart |
| the first shard | 501 s | **418 s** | 17% apart |

The same bytes cannot differ by the tree, so the pair was read as the work -- and the two trees this round
delivered took that reading back:

| the second shard | run | tree | seconds |
| --- | --- | --- | --- |
| attempt 1 | 45595594712 | `87d78d97` | 881 |
| attempt 2 | 45595594712 | `87d78d97` | 880 |
| the first delivery run | 45615317655 | `b3124638` | **621** |
| the second delivery run | 45621022185 | `8fb87bcb` | **900** |
| three earlier readings | 44516888528, 45518129185, 45531664638 | three trees | 629, 635, 636 |

The step has **two modes** -- five readings between 600 and 636 s, three between 880 and 900 -- and neither is
the tree: two trees land in each, and the two delivery trees differ only in documentation. So the pair's
agreement was the machine's **persistence** across forty minutes, not the program's cost: a re-run inside one
mode reproduces the mode. The defect is in `R14`'s premise, and the consequence is `O-139`.

**`R14`, and the three clauses it needs.** The rule is one sentence -- a bound is a multiple of what a tree
costs, not of what a day spent -- and each clause below is a way to get it wrong. The premise is weaker than it
looked when the rule was written: what a repeated attempt proves is that a bound is not sized from one
afternoon's slow reading, not that the faster attempt is the program's cost.

1. **A tree measured more than once costs the faster attempt.** The minimum is taken over the attempts of one
   commit, never over the history: two trees are two programs, and the file's other days are other trees.
2. **One attempt that ran the command in two jobs costs the slower job.** This is `R10`'s original evidence --
   the install step at 153 s in one job and 8 s in another, because its cost belongs to a package mirror -- and
   it is not the same minimum: the pair is a set of *attempts*, and one attempt's jobs are one day.
3. **A bound is also at least the worst day the command has already spent.** The clause had been doing nothing
   while the multiple divided the slowest reading, and it starts to matter the moment the multiple stops: a
   command with two modes -- a package store hit at 10 s, a miss at 109 s (`O-126`) -- has a faster attempt
   that is the cheap mode, and twice a cheap mode is not a bound on the expensive one. Twenty rounds of entries
   called this clause unexercised, because no command in the shipped file was believed to have modes; the sites
   battery does, and the 30-minute bound this round ships is exactly twice its slow mode.

The words moved with the arithmetic, because a refusal is read by somebody holding the file. `R4` said
"measured 351 s" and says "the tree spent 351 s on it"; `R10` said "took 361 s in" and says "cost 361 s on the
slowest tree that ran it, in", and both now print the other attempt of that commit in the same sentence. A
refusal that printed only the chosen number would leave a reader who has seen 881 s in the history believing
the gate had ignored it -- and `budgetSummary` had the same duty: the ratio it prints divides the number the
refusal divides, and prints the slower attempt beside it as a second fact.

**What it does to this tree.**

| | before | after |
| --- | --- | --- |
| the sites battery's bound, both shards | 22 min | **30 min** |
| `sensitivity`'s ceiling | 35 min | **43 min** |
| `sensitivity-shard`'s ceiling | 34 min | **42 min** |
| bound-minutes declared in the file | 247 | **263** |

The forty-first reading is run `45595594712` attempt 2 -- 8 of 8 jobs success -- with attempt 1 seeded beside it;
the forty-second is the first delivery tree, run `45615317655`, and the forty-third is the tree this round ships,
run `45621022185`: **44** readings over **42** commits, four of which are two pairs -- two trees measured twice
each.

**What that costs, and what it turned out to buy.** The 30-minute bound is exactly twice the slow mode's 900 s
and 2.9x the fast mode's 621, so the room the round noticed is not slack: it is clause 3 doing its work. Without
it the multiple alone would have asked for 22 minutes, and every slow-mode run -- three of the eight samples
here -- would be refused for being slow rather than for hanging. The clause had been described as unexercised in
twenty rounds of entries; this round shipped it on a command that has modes without knowing it did.

**Why the battery costs 621 s in its fast mode, which is the finding under the reading.** Both shards were
compared across runs in the same mode: the second shard went from 123 claims and 157 runs to 129 claims and 163
runs -- 4% more work -- and its wall clock from 600 s to 621 s, so the six throws `v3.148` added cost **3.5 s
each**, an average claim's price. `v3.149` read a +282 s difference between two afternoons as those six claims;
both later measurements say it was the mode. The price is still worth naming
for a different reason: a claim runs **its whole test file** -- `verify-sites-are-sensitive.mjs` spawns
`vitest run <file> --maxWorkers=1`, and no claim names a test, because `provedBy` is a file --
`ci-budget.test.ts` holds 30 of the 248 claims, and thirty-one runs of it are **372 s of the shard's 621 s**
(`O-136`, with `O-137` naming the instrument that would charge a claim to itself).

**What it does not claim.** That a repeated reading separates the program from the machine: the round claimed
it, and then the fourth measurement took it back. What survives is narrower -- a bound is not sized from one
afternoon's slow reading and left there -- and what does not survive is the sentence this round had already
written into three documents. Nor that a tree measured once is priced correctly: it is priced from one afternoon
(`O-138`). The floor clause was believed to be unexercised -- "no command here has two modes" -- and the sites
battery has two, so its fixture is now a simplification of a shipped case rather than a hypothetical.

**The round's own defects.** `budgetSummary`'s denominator was first written as a `Math.max` over three
candidate numbers with a ternary that then had to work out which of them it had taken; it named a reading
whenever the recording's own number happened to lose, so the printed ratio and the refusal could divide
different numbers on the same step. It is now one lookup of the tree's cost and a `null` when the denominator
is the recording's own -- the same defect `R14` removes from `R4`, one level up. And `v3.149`'s `717 / 519`
above: a round quoting numbers it had not read from the file it was describing.

**Falsifications.** 10 mutations, **62** reds, measured on the green tree, no survivors: a tree priced by its
**slowest** attempt, so replication buys nothing (**9** reds); the fastest tree rather than the slowest (**8**);
one attempt's two jobs taken at the faster (**4**); the cost forgetting the attempts it was measured on (**3**);
`R4` dividing the recording's number (**1**); the "worst day already spent" clause deleted (**1**); `R10` dividing
the slowest reading again (**32**); `costOfStep` answering for a tree that is not the recording's (**1**); the
summary not printing the other attempt (**1**); and a step the history does not hold answering **0** rather than
nothing (**2**).

**The inventory.** Unchanged: 146 sites across 69 scripts; throws 22 fatal / 83 unguarded / 1 guarded / 10
rethrow -- 116 partitioned, 248 proved claims; 166 exit calls of which 20 are zero. The round adds no `throw`
and no `exit`, and every line it added is in `scripts/` -- which is why the coverage figures do not move.

## Finding 654 — a bound the round called unsafe, which the gate accepted

`v3.150` shipped `R14` and, in the same round, three documents that said a **22-minute** bound on the sites
battery was unsafe: the shard's slow state is 900 s, and 22 minutes is 1320 s. The gate did not agree.
`budgetErrors` returned an empty list.

The arithmetic is short enough to check by hand, and it is the whole finding. `R4` and `R10` asked for twice the
**tree's** cost, where a tree cost its faster attempt, and `R14`'s third clause floored that at the worst day
the command had already spent:

| clause | what it asked of a 1320 s bound | verdict |
| --- | --- | --- |
| the multiple, divided by the 621 s attempt | 1242 s | passes |
| the floor, at the 900 s day | 900 s | passes |

So the bound the round's prose called unsafe was the bound the round's own rule accepted, and no line of the
tree could see the two disagree -- `docs:check` was green, the summary printed `2.0x`, and the sentence named
the tree's cost as 621 s.

**The measurement.** A workflow with one bounded step at 22 minutes, a recording of that step at 621 s, and a
history holding 621 s and 900 s. Under a reconstruction of `R14` -- `readingsOfCommand` reporting the worst
tree's **cheapest** attempt -- `budgetErrors` returns `[]`. Under the rule this finding leaves behind it returns
one refusal, naming the 900 s day and the attempt of its own tree that read 621 s. The test is the falsifier and
it runs on both shapes: `expected '' to contain 'is bounded at 22 min'`.

**Why the clause that was supposed to catch it could not.** `R14`'s floor was written as *a bound under a day
already spent is not a bound*, which is true and weaker than the multiple: it covers the day, not the command.
A 1320 s bound covers a 900 s day with 420 s to spare and is still not twice the state the command can be in.
Two clauses were doing one job, and the one doing it was the one nobody had measured.

**The fix.** `R16`: a bound divides the **worst day the command has spent**, and the attempts of that day's own
tree travel beside the number as evidence rather than as a second candidate for it. One clause, one comparison,
and the floor is its subject rather than its neighbour. `R4` says "the tree spent 900 s on it (the same tree
read 621 s on its other attempt)"; `R10` says "spent 900 s on its worst day, in `sites / ...` in run
`45595594712` attempt 2"; and the summary says "2.0x of the worst day its command has spent".

**What it does to the shipped tree: nothing.** All **38** bounded work steps were replayed under both rules
against the **44** readings, and **0** change verdict -- because the two rules agree wherever no tree has been
read in two states, which is everywhere in this history (the one tree read twice read 881 s and 880 s). The
change is therefore free, and what it buys is the day that has not happened: a tree read in both states would
have had its bound divided by the cheaper one.

**Falsifications.** 12 mutations, **54** reds, no survivor, measured on the green tree and restored byte for
byte: the worst reading reported as the tree's best attempt (**10** reds); the worst day chosen by the fastest
comparison (**27**); one attempt's two jobs read as the faster job (**1**); the worst day forgetting its
attempts (**4**); `R4` dividing the recording's number (**1**); `R10` dividing the fastest attempt again (**3**);
`costOfStep` answering with the cheapest attempt (**2**); the lookup answering for any tree (**2**); the summary
not printing the other attempt (**1**); the summary printing the pair without the distance (**1**); the summary
saying nothing about a range's share (**1**); and the share printed as seconds rather than as a percentage
(**1**).

## Finding 655 — a rule read from a pair that never straddled the states

`R14`'s whole argument was one sentence: *two attempts of one commit cannot differ by the tree, so the
difference is the machine, and a bound is a multiple of the program.* The first clause is a fact. The second is
an assumption about what the machine does, and the round's own history refutes it.

**The measurement.** The second shard of the sites battery, on 2026-11-25, six trees, read from
`golden-master/gate-sites.json` at each commit through the API:

| tree | readings | seconds | sites at that commit |
| --- | --- | --- | --- |
| `36a299c8` | 1 | 635 | 146 |
| `3d69ada9` | 1 | 636 | 146 |
| `91806080` | 1 | 600 | 146 |
| `87d78d97` | 2 | 881, 880 | 146 |
| `b3124638` | 1 | 621 | 146 |
| `8fb87bcb` | 1 | 900 | 146 |

Three facts follow, and each one is a number rather than a reading of a number:

- **the workload is identical.** A shard runs one test file per claim, so 146 sites at every commit is 146
  files' worth of work, and a 50% difference between 600 s and 900 s is not the suite's growth;
- **the tree repeats its own state.** The one tree read twice read 881 s and 880 s -- one second apart, forty
  minutes apart, which is the interval a re-run takes;
- **no tree was read in both states.** The 621 s and the 900 s are two different commits (`b3124638` and
  `8fb87bcb`), so "one tree at 880 s and at 600 s" never happened. The pair that justified the rule is the pair
  that agrees with itself.

And the runs around it say the box was not uniformly slow: the 900 s run reads **482 s** in the first shard and
**728 s** in `verify`, inside the 378--505 s and 537--769 s the same seven runs span.

**The defect.** A state a legitimate run lands in is part of what the command costs, so a bound sized from the
fast state refuses the slow one -- which is finding 654's arithmetic, arrived at from the other end. The rule's
saving grace was its own floor clause, and the floor asked for one day rather than twice it.

**What survives of the instrument.** The pair. It is the only thing in the file that can say whether a slow day
is a tree that repeats itself or a state the file has seen once, and it is now printed for that: *the same tree
was read again at 880 s (run `45595594712` attempt 1), 1 s apart*, and, for the tightest bound's command, *two
readings of one tree timed that step 141 s apart, 44% of the 319 s between its ends*. A share rather than an
adjective, because whether the rest of the range is growth or a state is not separable by arithmetic on the file
-- which is `O-141`, and the instrument it would need (the runner's own load and throttling counters) lives in
the job log that this sandbox cannot fetch.

**What is not claimed.** That the state is the machine's, rather than the tree's in some way the site count does
not see. Nor that the step has two modes: seven readings are two clusters here because they are 40% apart with
nothing between them, and a wide spread would look the same at this sample size. The rule needs neither claim --
only that a run can land in a state the bound must cover.

## Finding 656 — a refusal that only the repairing mode can reach

`check-repository-table` exists because the `## Repository` table published eight numbers and nothing read any
of them (finding 195's class). Its rows are not cut from one place: `Tracked files` is `git ls-files`, while
`Source files`, `Source lines`, `Test files` and `Test lines` are `readdirSync` over `packages/*/{src,test}`.
So an untracked path is counted by five rows and not by the sixth, and with one present the table is not
stale -- it is about two trees.

The guard has known this since `v3.83`, when a round published `Tracked files 638` before `git add` and the
next check read `639`. The refusal it wrote lives **inside `if (writing)`**: the branch only the repairing
mode takes. The mode that publishes refuses the state; the mode that judges cannot see it.

**The measurement, as a CI run.** `v3.151` added `docs/progress/volume-21.md`, ran `docs:check` while the file
was untracked, and got exit 0 with `| Tracked files | 680 |`. The index held 680, so the row was true of the
index and the five filesystem rows were true of a directory that held one more file. `git add -A` made the
same command on the same bytes report

```
  - ## Repository says '680' for Tracked files; the tree says '681'
check-repository-table: FAILED
```

and the push carried a tree where the guard is right, because a checkout has no untracked files. CI run
`45643248364` came back with **four jobs of eight red** -- the documents job, the cold-tree job, the lint job
and the second sensitivity shard -- each of them the same line, reached through a different spawner:
`docs:check` runs the guard, `lint`'s site proofs run the test file that drives it, and the battery runs whole
test files as one claim's witness.

**The falsifier.** A committed fixture tree with a correct table, then one untracked `notes.md`:

| mode | `v3.151` | `v3.152` |
| --- | --- | --- |
| `node scripts/check-repository-table.mjs` | exit 0, "8 row(s), every one derived from the tree" | exit 1, names `notes.md` and the two populations |
| the same after `git add -A` | exit 1, `says '8' ... the tree says '9'` | the same -- the message changes kind, it does not persist |
| `--write` with the file untracked | exit 1 | exit 1 (unchanged) |

**The defect.** A refusal is a property of the measurement, not of the mode that stores its result. Written
where the failure was first seen -- inside the rewrite -- it covered the write and left the read, which is the
mode the corpus runs on every round and in four CI jobs. And the guard's own prose had already claimed the
general rule: the docblock's "What is not checked" section never mentioned the index/worktree split, and the
fixture comment in the test file said *the guard now refuses to derive over an untracked file* -- true of
`--write`, false of `check`. That is finding 654's shape one round later: the sentence describing a rule
drifting from the rule in the direction that flatters it.

**The repair.** The refusal is hoisted above the mode split and both modes take it, with the sentence carrying
what the *mode* is doing: a rewrite is told the counts it would publish are counts the commit will contradict,
and a check is told which rows disagree -- `` `Tracked files` would count the index and `Source files` and
`Test files` count the worktree, which is one table describing two trees ``. The inventory moved by nothing but
a line number (146 sites, the refusal's exit at 466 now at 483), which is the reading that says the round
added no claim: the site existed and was proved; what changed is which state reaches it.

**What is not claimed.** That a green `docs:check` means the tree a commit carries is the tree that was
measured. It does not: a tracked file with uncommitted edits is measured and committed from two states, and the
corpus's own order -- `docs:check` before `git add` -- is the order that hides it. That is `O-142`, and it is
open because the refusal that would close it (any modified tracked file) costs a round its feedback loop.

## Finding 657 — a total is not a measurement, and a shard is not a claim

`verify-sites-are-sensitive` prints one summary line, and the recorder sees one step's seconds. That is enough
to know the battery is slow and not enough to know what anything costs: `v3.150` added six claims to
`ci-budget.test.ts` and the round after it charged them **282 s**, a number that is the difference between two
afternoons and is printed as if it were six runs.

**The instrument.** One row per claimant, printed before the summary, with the seconds measured around that
claimant's own children:

```
verify-sites-are-sensitive: packages/core/test/ci-budget.test.ts -- 30 claim(s) in 30 run(s), 541.8 s (slowest 21.0 s)
verify-sites-are-sensitive: 129 mutant run(s) cost 587.1 s of child time inside 3.1 min of wall clock,
  3.2x the clock with 4 at a time; the dearest claimant is packages/core/test/ci-budget.test.ts at 48% of that
```

Two facts the total could not carry: **who** paid, and **how many runs** the total is made of.

**The defect the instrument found.** With the rows in place, the same shard was run twice an hour apart on the
same tree, differing in one line of the gate. The 32 claimants both runs could measure, and their 125 claims:

| claimant | without the flag | with it |
| --- | --- | --- |
| `ci-budget.test.ts` | 541.8 s | 282.3 s |
| `fetch-official.test.ts` | 294.0 s | 89.5 s |
| `check-fault-cases.test.ts` | 250.7 s | 40.1 s |
| `gates-are-testable-is-enumerated.test.ts` | 54.1 s | 25.9 s |
| `check-official-roundtrip.test.ts` | 49.0 s | 17.1 s |
| `gen-examples.test.ts` | 45.2 s | 28.1 s |
| **all 32** | **1382.7 s** | **577.1 s** |

The shard's wall clock went from **6.4 min to 3.1 min**. The price of a claim was never "claims times file":
it was "claims times the file up to the first red", and the entry that said otherwise (`O-136`) had the right
complaint and the wrong mechanism.

**Why one flag is the whole of it.** A mutant is proved by *a* test going red; the rest of the file adds
nothing to that sentence and is charged to the claim anyway. The two ways the flag could weaken the battery
close by construction: a survivor's verdict is the whole file staying green, so a file that never goes red
never bails; and a baseline is **refused** the flag, because its verdict is the longest single test of a file
it would not have finished. The mutant's record is written when the site executes, which is before the
failure, so the "recorded its mutant" clause is unaffected -- 129 of 129 runs are still credited.

**What CI did with it, which is less than the local ratio.** Reading 47 -- the round's own run,
`45673244483` -- records the two shard steps at **231 s** and **460 s**, against **488 s** and **596 s** in
reading 46, and the workflow at **771 s** against **969 s**. The shard the 900 s reading came from kept **77%**
of its time, where the box the pair was measured on kept 48%: a runner pays more of a run before the first red
-- more startup, more contention, fewer cores -- and a flag that stops at the first red cannot shorten what it
reaches late. What it also did is move the critical path: `batteries-heavy` took **761 s** of the 771 s run, so
the workflow now waits for the two probe-rewrite batteries, which this round did not touch.

**The measurement's own defects, since a paired run has more ways to be wrong than a single one.** The first
control was run on a tree whose own test asserts the flag, and separately while the counts were mid-edit, so
three claimants failed on their own; the first flagged run was compared to it as a ratio of two shards, which
is the arithmetic this campaign exists to remove. The table above is the third attempt, taken after the counts
were retaken and the inventory re-derived -- and `prometheus` had to be installed first, because
`reader-against-backend` refuses to run without it and the first "green" shard was green over 33 of 34
claimants.

## Finding 658 — a whole-file run is a superset of the claim it is run for

`backend-support` holds 83 rows, and each row is a claim of one shape: *this mutation makes this named test
fail*. The battery measured each one by running the whole file the test lives in and looking for the name in
the output. On the runner the step cost **379 s**, and on the box this finding was measured on the 83 runs
cost **347.0 s** of child time -- for 83 sentences about a single test each.

**The claim, asked directly.** `--testNamePattern` runs the one test the row names. It is not a weaker
instrument, and the argument is the verdict rather than the seconds: the battery calls a row CAUGHT only when
the run exits non-zero **and** the expected name appears in its output, so a run that collects nothing and a
run whose named test passed stay distinguishable. What the instrument loses is one diagnosis -- "a different
test went red" -- which used to be reported MISATTRIBUTED and is now SURVIVED, because the named test really
did not catch the mutation. That is the row's claim stated truthfully, and the vocabulary entry was rewritten
rather than left to describe a branch that can no longer be reached.

**The pair.** One tree, one box, the same process, alternating the two forms row by row -- so no number here is
read across two afternoons:

| | whole file | named test |
| --- | --- | --- |
| 83 runs, child time | 347.0 s | **53.2 s** |
| verdicts that agreed | 83 | 83 |

**The escaping that is load-bearing rather than tidy.** `--testNamePattern` compiles its argument as a regular
expression, and one of the 83 names is `quarantines a line that is not a [timestamp, line] pair, naming what the
extra element would be`. Unescaped, `[timestamp, line]` is a character class, so the pattern requires a single
character from that set where the name has eleven, and matches no test at all -- the mutation would be caught
perfectly well and the row would report MISATTRIBUTED, a battery blaming its suite for an escaping defect. The
test asserts both directions on the shipped name: the escaped pattern matches it, the raw one does not.

**What was not done.** The file filter is kept (`test/clickhouse.test.ts` is still one argument), because a
suite-wide run would answer a different question; and the table still names the file as well as the test, which
is what `--verify-expectations` reconciles against. The repair removes a superset, not the subject.

## Finding 659 — the restore compiled the package, and the next injection overwrote it

`type-miss-probe` mutates `packages/core` for 57 of its 74 injections and must compile the package for each,
because the probe reads `dist` and a mutation that does not compile would run the previous build. That compile
is the measurement. The second one was not: the `finally` put the committed source back and compiled it, and the
next injection's own build then wrote its output over the same `dist`. **114 compiles of a 260-file package for
57 measurements**, and the step cost **360 s** on the runner.

**The instrument first, because the totals could not be divided** (finding 657). One row per claimant -- the
file an injection edits -- with the injections it holds, the compiles it paid for, and the seconds split:

```
type-miss-probe: derivation -- 17 injection(s), 17 build(s), 41.4 s (38.6 s compiling, 2.8 s probing)
type-miss-probe: scorer -- 6 injection(s), 6 build(s), 14.8 s (13.8 s compiling, 1.0 s probing)
type-miss-probe: 74 injection(s) cost 147.7 s of child time inside 151 s of wall clock, 60 build(s) and
  148 probe run(s); the unmutated baseline cost 0.3 s more (0 build(s), 2 probe run(s))
```

Compiling is **88%** of the child time, which is the fact the repair needed and the reason the probes are not
worth a second thought: a probe is 0.15 s and a compile is 2.3 s.

**The repair.** The source is still restored immediately -- that is what the byte-for-byte check at the bottom
of `run_probe` reads -- and the *compile* is deferred to the first reader that needs the committed rule. There
are exactly two such readers: an injection that edits only the probe or the fixture, and the end of the battery.
`_STALE_DIST` records that `dist` currently reflects a mutation; `flush_dist` is the only thing that compiles it
back, and it is also registered with `atexit`, so a run that never reaches the end still leaves a package that
reflects the tree. The restore check reads *source*, so what it asserts is unaffected by the deferral; what
changes is when the derived artefact catches up.

| | before | after |
| --- | --- | --- |
| compiles | 114 | **60** |
| wall clock, one tree, back to back | 269.1 s | **150.8 s** |
| verdicts | 74 caught, 0 survived, 0 inert, 0 blind | the same |

The 60 is arithmetic rather than a coincidence: 57 in-package injections, two probe-only injections that follow
one of them and therefore pay a restore compile, and the final flush.

**Three alternatives, and why the second-best one lost.** `--incremental` was measured at **0.77 s** against
2.27 s -- three times this round's saving -- and refused, because tsc keys a file by modification time and size
and the deferral exists to compile a file that was just written twice: a size-preserving mutation restored
inside one tick would be read as unchanged, and a `dist` that keeps a mutation is the worst state this battery
can leave, since `_witnesses` journals the source and not the build output. Mutating `dist` directly would
remove every compile and double the table into emitted JavaScript while losing the compile check. Reordering
the injections so the in-package ones are contiguous buys two compiles for a report whose order is chosen by
cost.

## Finding 660 — an audit that reports sixty-nine verdicts and no price

`verify-gates-are-testable.mjs` is the second-most expensive step in the workflow. Run `45692816682` read it
at **374 s**, and attempt 2 of `45695988542` -- the same tree, an hour later, every step of its job reading
the same number twice -- read it at **374 s** again. What it printed, for all 69 subjects, was one line each:
`CAUGHT <gate> <n> test(s) red in <k> of <m> naming file(s)`. Nothing said what any of them cost, and the
step was the only one in the workflow that stated no number about itself at all.

That matters because the number was the only thing anybody wanted. v3.154 had taken 84.7% off another battery
by finding that 83 rows paid for whole files; the same question here -- *is this step paying for what it
claims* -- could not be asked without knowing which of 69 subjects wanted the 374 s.

**The instrument.** Each subject now carries its child's wall clock, measured around the mutation rather than
around the loop, and the summary separates two quantities the total cannot separate: the sum of the children's
wall clocks, and what those children said their own tests took (`Duration`, which vitest prints). The
difference between them is process start, config load, plugin setup and worker pool -- once per subject.

**The reading, on the development box** (69 subjects, 218.8 s):

| | value |
| --- | --- |
| runs | **69**, one `npx vitest run` each |
| child time | **218.8 s** in 223.1 s of wall clock |
| what the suites said they spent | **190.9 s** of it, **87%** |
| process start | **27.9 s**, **0.40 s** a run |
| file executions | **233** over **93** distinct files |
| dearest subject | `check-official.mjs`, **26.1 s**, **12%** of the total |
| distribution | median **1.5 s**; 44 of 69 runs at or under 2 s; 7 over 8 s |

**So there was no hot spot, and that is the finding.** The step is not paying for a claim it does not make:
87% of its cost is tests it was asked to run, the dearest of 69 subjects is an eighth of the total, and
amortising every cold start would recover 28 s of 219. A round that had "optimised" this step by trimming the
dearest subject would have taken 12% and left the other 88% where it was. The cost is the *count* -- 69
mutations, each needing its own suite -- which is a property of what the audit is, and the only lever on a
count is to run it in more than one place at once.

The instrument also corrected a number in prose that had gone stale twice: the `--list` docblock said
*"104 seconds for the 37 subjects"* while the list returns **69**. That is the third time this file has
carried a stale figure about itself, and it is now printed by the run rather than written into a comment.

## Finding 661 — sixty-eight independent claimants, run one after another

`verify-site-proofs.mjs` asks one question per claim -- *did this file make this exit fire* -- and the answer
requires running the file, because it installs a hook that records `process.exit`'s caller. The files are
grouped by claim (`byFile()`), sorted for the report, and then run in a `for` loop whose body was a
`spawnSync`. Each is a separate `vitest run`; none reads another's state; the only shared thing is a counter,
incremented on this side of the process boundary before a child exists.

So the loop was serial for a reason that had nothing to do with its subjects: `spawnSync` blocks. On the
development box that is **283.0 s** for 68 files -- 4.2 s each, of which a `vitest` run of one file is about
1.5 s.

**The repair** is the shape the loop already wanted: `spawn` and await, so the event loop is free, and a fixed
set of workers pulling from a cursor so that `limit` is a number rather than a comment. The limit is
`availableParallelism()`, capped at eight -- a child is a node process plus vitest's worker pool, and past
eight the children contend for memory bandwidth while a 32-core developer box starts 32 of them at 300 MB
each.

| | serial (`--jobs 1`) | pooled (default) |
| --- | --- | --- |
| wall clock, one tree, back to back | **283.0 s** | **124.3 s** |
| claimant files | 68 | 68 |
| verdicts | one unmeasured claim, from a document gate that was red in both runs | the same |

**Why the case does not time it.** A test that asserted "the pooled run is faster" would be a test of the
machine, and it would pass on a gate whose pool was a loop. The case instead gives the fixture's stand-in
runner a busy wait and two marks, one either side of it, and reads the overlap out of the marks: **1** child
alive at a time under `--jobs 1`, **at least 2** (and at most 4, on four files) under `--jobs 4`, with the
same status and the same stderr from both runs. That is the property the pool is for, and a serial
implementation cannot satisfy it however fast the machine is.

`--jobs` stays in the interface because the paired measurement is the only thing that can say the verdicts did
not move with the repair, and the next runner will want the same experiment.


## Finding 662 — the rule that could not express the state the previous rule existed for

`R9` was written so a job could be declared before any run measured it. v3.155 is the first round since to
need that, and the round could not be published at all:

- `ci.yml` declares the new job, so `jobsOf(workflow).length` is 9.
- The newest reading in the ledger is a run of the 8-job workflow, so its tally is `8 of 8`.
- `R11` refuses any closing reading whose tally disagrees with the workflow's job count.
- The only row that would satisfy `R11` is one from a run that has not happened -- and the run cannot happen
  until the commit is pushed.

The round that added `sensitivity-shard` in v3.54 did not hit this because `R11` did not exist yet: the log's
newest row had been stale for 65 rounds, and the rule was written afterwards to stop exactly that. So the
rule set had, in the two rounds that followed, become unable to describe the state its own `R9` creates.

**The repair is one term.** `R11` now subtracts the jobs `golden-master/ci-declarations.json` is waiting to
measure, and refuses the same difference when no promise accounts for it -- so a promise cannot be used to
excuse an old reading, because `R9` already refuses a promise for a job the recording holds. The gap is not
silent: the summary prints `N job declaration(s) still awaiting their first run`, and the recorder prints the
same sentence when it writes.

**Falsified by** two cases in `ci-budget.test.ts`: a two-job workflow whose newest reading is `1 of 1` is
accepted with a promise and refused without one.

## Finding 663 — a pool of eight is eight processes only if a child is one process

CI run `45738320826` came back **8 of 9 jobs green and `Lint` red**, on the round's own change. The sentence
the step printed was not about a claim:

```
  packages/core/test/check-doc-counts.test.ts did not pass, so its claims are unmeasured
    Error: this test file held the event loop for 53800 ms, past the 45000 ms budget. Of that,
    374 ms were this process's own CPU time
    Tests  59 passed (59)
```

Fifty-nine of fifty-nine tests passed. What failed was the **budget** those tests are run under, and the two
costs that crossed it were both introduced by the pool the same round added:

- **The throw witness was armed for the whole run if any claim anywhere was a throw.** The comment beside it
  said the opposite -- "asked for only by a run that has a throw claim to settle" -- and a *run* is 68 files:
  18 of them have throw claims, so **50 paid for an instrument they never read**. The witness is a module
  loader, so every gate the file spawns pays again: measured on the one file that failed, alone on an idle
  box, **3.14 s** plain, **3.27 s** with the trace hook, **11.18 s** with the witness registered. Fifty-nine
  spawned gates at ~135 ms each is the whole of the difference.
- **Each child was started as `vitest run <file>`, and vitest brings its own pool.** The cap bounds the number
  of *children*; the number the cap was chosen by is the number of test *processes*, and on a runner with
  fewer cores than the cap a child is several of those. The pool's name was larger than what it bounded.

The repair is two lines and a derivation: `RCA_THROW_WITNESS` is set for the files whose claims include a
throw (from `claimsByFile`, the same grouping the plan uses), and each child is started with
`--maxWorkers=1`, which changes nothing about which tests run -- a child has one file -- and everything about
how many processes are alive at once. The summary line now ends `the throw witness armed for 18 of them`,
because "how much of this run was instrumented" is a question about cost that no verdict answers.

**Measured on one green tree, back to back:** **124.3 s -> 79.4 s** at the default eight on this box, and
**151.6 s -> 92.5 s** under `taskset -c 0-3`, where the gate takes four at a time. The second pair is the one
that matters: it is the shape of a runner, and the file that failed on CI is one of the 50 that no longer pays
for the witness.

**The instrument that noticed was the suite's, not the workflow's.** `Lint` has a 19-minute bound and spent
301 s, so nothing in `ci.yml` was ever going to say this; what said it was `stall-budget`, which exists for a
file whose loop is blocked, one level down from a job whose budget is not. A gate can be inside its own
budget and inside no budget at all.

## Finding 664 — a recording binds a step to a job, so a queue cannot be rebalanced

`v3.155` ended with an arithmetic rather than an opinion: `batteries` spent **738 s** and `gates-audit`
**270 s** on one tree, and a job's wall clock is the sum of its steps. Three of `batteries`' batteries are
independent of everything else in it -- fetch-official retry (**118 s**), doc-count shapes (**78 s**),
round-trip record (**57 s**) -- and moving them leaves **485 s** against **523 s**. The move is 253 s off the
run's critical path for a cost of zero: no new job, no second prefix, no new step, the same three commands.

`check-ci-budget` refuses it, and the sentence is the recording's:

```
the recording holds `Fetch-official retry battery (no survivors)` for `batteries`, which is not a step of
that job: a recording that outlives its step describes a tree that no longer exists
```

That sentence is right about the shape and wrong about the state. A recording is keyed by **job**, and the
entry a step leaves behind when it moves is both (a) evidence of a tree that no longer exists and (b) the only
measurement of that command the file holds. The rule has no word for the second half, so the only way to
rebalance two jobs was to land the move in a commit whose gate is red and re-record after the run that
measures it -- which is the one thing this repository does not do, and it is the same defect `v3.155`'s
finding 662 fixed one level up.

**`--borrow` is not the way out, and its refusal is the reason.** The recorder will record a job's steps from
another job's seconds, and it refuses when the two jobs hold different ceilings -- *"the seconds describe the
same commands, but a bound has to fit the job that will enforce it, so a borrow is only a substitute for a
measurement inside one budget"*. Two jobs that hold different ceilings is exactly the case a move creates, so
the instrument that exists for "the steps are the same commands" is unavailable for "the step is the same
command". The two facts are both true and the second one is the one that matters: a step that moves lands in a
budget it has never been spent inside.

**The repair is a promise of `R9`'s kind.** `golden-master/ci-declarations.json` gains a `moved` list: one
entry per step, naming the job that holds it now, the job whose recording measured it, the bound, and why. The
entry then does three things, and each of them is a check that already existed rather than a new one:

| what the move does | which rule it satisfies | which rule still refuses |
| --- | --- | --- |
| excuses the stale entry in the job the step left, for that one round | `R2`'s second half | every other stale entry, including the same job's (`still refuses a stale recording entry that no move explains`) |
| enters the new job's pending set | `R8`: the step must exist there, its bound must be the one `ci.yml` enforces | a move into a job that does not hold the step, a move from a job to itself, a move from a job that is not in the workflow |
| expires when the job that holds the step has measured it | `R8`: *"was measured at 118 s and the declarations file still says it has not been"* | a move that outlives its measurement, which is a bound standing on the wrong job's seconds |

**The arithmetic under the ceiling needed the same sentence, and it failed silently.** `R13` demands a ceiling
of `bounds + 2 x overhead`, where `overhead = total - the steps` is what no step accounts for. Three steps
leave, `measured` falls by 253 s, and `total` still holds them -- so the job that gave a step away reports the
step's cost as **setup**, and its ceiling is argued from 253 s no step will ever spend there again: `batteries`
was refused at 45 minutes and asked for **54**. The departed seconds are subtracted from both sides now, and
the same tree asks for **46**.

**Measured on the shipped tree, by the gate that refused it:** `batteries` **56 -> 46 min** (the bounds it
still holds, 42, plus its prefix allowance), `gates-audit` **24 -> 34 min** (30 plus the allowance), and the
sum of the two queues is unchanged at 1 008 s. The reading that follows this commit is what says whether the
move did what the arithmetic says; this round can only state the arithmetic, which is why the ceiling numbers
move with a run rather than with a preference.

**The table was measured on the wrong machine, and the row is why that is now fixable.** The first table came from
the box this round was written on: 32 cores, the same four-way pool, and a partition the table says is 0.2%
apart. Reading 53 measured the two jobs **306 s** and **362 s** -- 15.5% apart. The partition is not the cause:
priced by the runner's own per-file rows, the halves that ran are **1,201 s** against **1,432 s**, which is
**16.1%**. Per-claimant seconds are not proportional between a 32-core box and a 4-vCPU runner, because contention
scales with what a file does rather than with how long it takes. The repair is the row: as of this round the
per-file line prints the **baseline** as well as the mutants, so a table can be rebuilt from a run's own log
rather than re-measured on a developer's machine. Rebuilt from reading 53's two shards it prices **2,632.1 s** of
child time, divides **34** against **34**, **1,315.7 s** and **1,316.4 s** (0.1% apart), and moves **13** files.
The provenance rule widened to match: `source` names the command that wrote the table or the run it was read
from, and a sentence naming neither is refused.

**And the second run refused the claim the first one suggested.** The rebuilt table shipped, and reading 54 --
same tree, 9 of 9 -- read **427 s** against **303 s**, while its own per-file rows put that same partition **30%**
apart. Two consecutive runs of one tree, pricing one partition: **0.1%** and then **30%**. Per-file costs moved by
up to **2.42x** between them (`gate-sites-are-proven.test.ts` 16.8 s then 40.6 s), the total by 9%, and the sum of
the absolute changes is **653 s** -- a quarter of everything the battery spends. A static table balances the
seconds it was given; on this inventory, where one claimant is 398-829 s and four more are over 90 s, the seconds
it is given are not a stable quantity. The honest result is therefore narrower than the round's title: the split
is derived from a measurement instead of from a name, and the residual is run-to-run variance rather than the
rule. What would move it next is the price of the claimants -- `ci-budget.test.ts` is 30 claims and up to 29% of
the battery on its own -- not another partition.

**What the round did not decide.** A move is available to exactly one round and to one step at a time -- the
list is a list, but every entry is a promise nobody has measured, and three at once is already the largest
number this file has carried. It does not decide whether a step may move *twice*: the second move would leave
two stale entries behind it, and the excusal is keyed by the step's name, not by its history.

## Finding 665 — a split by position is a split by nothing

The sites battery is divided across two jobs, and reading 52 priced the division: `sensitivity` spent **247 s**
and `sensitivity-shard` **438 s** on the same command, in the same run, on the same runner image. 44% apart. One
runner worked for three minutes while the other had finished, and the workflow's wall clock is the slower shard,
so every one of those seconds was paid by the run.

The rule that produced it was `position % count` over the sorted claimant file list, and it was argued for:

> Position rather than file size, deliberately. A split by measured seconds would have to be re-derived after
> every run and would put the same file in different shards on different machines; a split by sorted position is
> a pure function of the inventory, so a plan written in `ci.yml` and a plan checked by a test are the same plan.

Both halves of that are true of a split by **live** seconds, and neither is true of a split by a **committed
table**. The objection was not to measurement; it was to a reading taken on whichever machine happened to be
running. A table in git is not a reading: every machine reads the same file and derives the same halves.

**What the table holds, and who writes it.** `golden-master/sensitivity-costs.json` carries one row per
claimant -- `claims`, `runs`, `baselineMs`, `mutantMs` -- and is written by the instrument that spends those
seconds: `verify-sites-are-sensitive.mjs --costs <path>`, after a run that measured every claimant. Two
requests are refused, and each for its own reason:

| request | what the run measured | why the table it would write is not one |
| --- | --- | --- |
| `--costs … --shard 1/2` | half the inventory | it would name half the claimants and omit the rest, and the next run would divide the inventory by it |
| `--costs … --list` | nothing | a table of zeros looks more like a measurement than an empty file does |

**Why a table has to be refused rather than trusted.** A table is a measurement *of a tree*, and the tree moves:
a claimant file is added, a claim is added to a file that already had some, a file stops making claims.
`checkShardCosts` therefore refuses a claimant with no row and a row with no claimant, refuses a row whose
`claims` disagrees with the inventory (the count is part of the cost's definition -- one baseline plus one run
per claim -- so a file that gained a claim carries seconds for a run that no longer exists), refuses a row whose
seconds are not positive integers, and reads the three provenance fields (`measured`, `machine`, `source`)
because a seconds figure with no day is a figure about another tree. The gate calls it before it divides
anything.

**The division itself is longest-processing-time first.** Dearest claimant onto the emptiest shard, ties by file
name and lower shard index. It is not optimal -- dividing indivisible files is bin packing, and LPT is a
4/3-approximation -- but it is a pure function of the table and the inventory, which is the property the old rule
was chosen for. Measured on the tree that publishes it: **68** claimants priced at **1,670.9 s** of child time
over **324** runs, divided **834.6 s** and **836.3 s** -- 0.2% apart, 33 files against 35. The same seconds
divided by position read **674.5** and **996.4**, 32% apart, which is the composition of the 247 s and 438 s
reading 52 measured.

**There is no positional fallback, and the reason is not symmetry.** A shard run without a readable table stops
with the command that regenerates it. A fallback would be a second partition under one name: the halves
`ci.yml` runs would stop being the halves a local `--shard` runs, and the difference would appear in the one
place nobody would look -- a green job that measured a set the plan did not describe.

**The instrument refused the round's first shape, and the shape was wrong.** The cases that read the table were
written inside `sensitivity-shards.test.ts`, which is a claimant: the battery runs it, and the battery is what
writes the table. The run that would have produced the table was red until the table existed --
*"`sensitivity-shards.test.ts` does not pass on its own, so its claims are unmeasured"* -- which is the
observation that decided the structure. The cases about the artifact moved to
`packages/core/test/sensitivity-costs.test.ts`, a file that spawns nothing and therefore is not a claimant; the
cases about the *plan* stayed and price every claimant the same, so a case about shape cannot be red because a
measurement it does not consult is missing. An artifact whose own acceptance cases live in the file its producer
runs is an artifact that can never first exist.

**What the round did not decide.** Whether two shards are the right number: the pair is balanced now, and a
third job would cost another 27 s prefix to save the tail of the slower half. Nor does the table carry the 22 s
`verify-claims-are-sensitive` step that shares shard 1's job -- the reading charges it to that job, and the
partition prices claimants, not jobs. And the acceptance is a prediction until the run that follows this commit
measures it: a table written on a 32-core box prices child seconds, and the runner's ratio between two claimants
is the thing the division actually depends on.

## Finding 666 — a claim was priced by the file it lives in

The sites battery asks, for each of 256 claims, whether some test notices an exit stop failing. The answer is an
exit code, so the run is a run of the claimant, and the claim was charged for the whole of it. A file with thirty
claims therefore cost thirty runs of itself: the price of a claim was its neighbours' runtime, and a file's price
was its own runtime multiplied by its claim count. Measured in the table v3.157 shipped, two claimants of
sixty-eight -- `ci-budget.test.ts` (30 claims, 620.8 s) and `publish.test.ts` (29 claims, 565.0 s) -- were **45%**
of a 2 632 s battery, and no partition can make 45% smaller.

That is why the round before this one could not balance the pair. Its table divided the claimants 0.1% apart and
the next run read 30% apart, and the conclusion recorded was that a static table cannot balance a quantity that
is not stable. The quantity was stable. It was the wrong quantity: what varied was not the partition but the
price of a claim, because a claim's price was "everything in the file up to whichever test noticed".

**The report already named the test.** A mutant run writes vitest's JSON report and the report marks the
assertion that failed. That title is the answer to the battery's question -- "some test depends on this exit" --
so the table now records it beside the claim, and the next run of that claim is aimed at one test with
`--testNamePattern`. Finding 658 measured the principle on the backend-support battery (83 rows, **347.0 s ->
53.2 s**, 83 of 83 verdicts identical), where the row already carried the name; the difference here is that a
site carries none, so the name has to be measured, stored in a committed table, and re-checked on every run.

**The aim can only make a run cheaper.** An aimed run is credited only when it exits non-zero, records the
mutant, **and** the report names the aimed test as failed. A green aimed run is not evidence -- the file's other
tests were never run -- and a red on some other test is not evidence either, so both are measured again against
the whole file. A stale table therefore costs a whole-file run and never a wrong verdict, and the summary counts
the misses rather than leaving a battery that got slower looking like a battery that is fine.

**The escaping is not tidiness.** `--testNamePattern` compiles its argument as a regular expression. A title like
`a bound (v3.158) is twice the day` unescaped opens a group and matches a family of names, and a red from one of
them would be credited to this claim. The pattern is escaped, and the case measures both directions on a
shipped-shaped name.

**Measured, one tree, one box, four claimants at a time:**

| | before | after |
| --- | --- | --- |
| 256 mutant runs, child time | 3 061.7 s | **924.2 s** |
| wall clock | 7.8 min | **3.3 min** |
| dearest claimant's share | 29% | **16%** |
| aims that held | -- | **256 of 256** |

The shipped table (68 claimants, 256 claims) was written by a third run, taken alone at the default pool of four:
**420.6 s** of mutant child time inside **3.1 min**, **724.7 s** with the 68 baselines, the two halves dividing
**362.3 s / 362.4 s** -- **0.0%** apart, 34 claimants each -- and the dearest claimant at **66.4 s**, **15.8%** of
the mutant time where v3.157's table had it at 23.6%. One claim, aimed and whole, in the same process minutes
apart: **1 375 ms** against **5 270 ms**.

**The seconds do not survive a session; the ordering does.** Three readings of one battery on one tree, on one box:
**3 061.7 s** with no witness recorded, **924.2 s** aimed in the session that wrote the first table, **417.7 s** and
then **420.6 s** aimed and alone; the four tables those runs priced total **2 632.1 s**, **1 550.4 s**, **715.8 s** and
**724.7 s**. A **2.2x**
spread between two of them is larger than the effect either was measuring, so the claim is the within-session
ratio and the ordering -- `ci-budget.test.ts` first in all three -- and not the seconds. A duration taken once on a
box whose load is not part of the record is a price with an unstated denominator; the division reads only the
ordering, and it divides **0.0%** apart in all three tables.

**What the artifact cannot check about itself, stated rather than approximated.** The obvious case for the table
is "each witness names a test the claimant contains", and it is impossible for two shapes in this tree: a title
with an apostrophe is written with an escape, so the literal differs from the report, and a title built from a
template appears nowhere in the source at all. Measured on the first version of that case: 256 of 256 rows
failed, then 2 of 256 after the reader was changed to the title. So the artifact asserts what is statically true
-- a name for every claim, and a name that belongs to the file making the claim -- and staleness is held where it
is observable: the aim misses, the claim is measured whole, and the run prints how many missed.

**What this does not decide.** Whether a claimant with one claim and two seconds of runtime is worth the two
extra arguments: the mechanism costs nothing when it misses, and a threshold would be a number nothing measures.
Nor whether the table should carry a witness for a claim it prices but never measured -- today that claim is
measured against its whole file, which is correct and slow.

## Finding 667 — a count written with a separator was read as its last three digits

`check-doc-counts.mjs` reads published counts in four places, and two of the four accepted a thousands
separator while the two that decide the verdict did not. `COUNT_PHRASE` -- the census that finds a number
nothing read -- and `SPAN_SHAPES` -- the `7,070 -> 7,082` row -- are both written `\d[\d,]*`, because this
corpus writes five-digit counts with a comma. `PAIR_SHAPES` and `BARE_TESTS` were written `(\d+)`.

So a row reading `**262 files, 7,091 tests passed**` matched no pair, fell through to the bare test count, and
was read as **91 tests with no file count**. The round shipped such a row -- it wrote its own suite counts in
the separator style the prose two rows away uses -- and the gate answered:

```
docs/progress/volume-21.md:2696: core tests fell from 7082 (…:2560) to 91. A suite that lost tests is
  a regression or a mislabelled scope; either way it should not pass unremarked.
docs/progress/volume-21.md:2696: declares the current state of 'core' as null files / 91 tests, but the
  suite has 262 / 7091.
```

Both sentences are refusals of a true row, and both name numbers the document does not contain: `91` and
`null files`. A guard that refuses an honest row with a fabricated diagnosis teaches its reader to rewrite the
row until the gate stops complaining, which is the one habit a gate exists to prevent.

**Three readers of one line, and two of them failed differently.** The guard has the two shapes above; the test
file holds a third pattern of its own, in the case that holds the shipped document to the committed
measurement. That one was `(\d+)` as well, and its failure mode was silence rather than arithmetic: with the row
written `7,091 tests passed`, the pattern matched nothing, the case found no current-state rows at all, and it
failed with `no current-state rows found; the shape of the document changed` -- a sentence about the document's
structure, produced by a number the pattern could not read. A reader that goes quiet is worse than one that is
wrong, because the sentence it prints sends the next reader to the wrong file.

**The repair is a normalisation, not a wider character class.** Widening the classes is the half that makes the
match happen; `Number('7,091')` is `NaN`, so the separator also has to be removed where the number becomes one.
`countOf(text)` -- `Number(text.replaceAll(',', ''))` -- is called by every shape and by the bare count, and the
three new cases state the rule rather than today's size: a published count written with separators, a bare
count written the same way (whose refusal must name the whole number, since a bare count cannot be a
current-state row), and two rows with separators where the suite grew -- which the digit-by-digit reader
reported as a fall.

**Falsification.** One new injection in `doc-counts-shapes` restores `Number(text)` in place of the
normalisation; the battery is **15 injections, 15 caught, 0 survived, 0 inert**, and the new one is caught by
exactly the case written for it. `md5`-identical restoration of the gate after the battery, as the battery
requires.

## Finding 668 — the run stopped before it reached the mutant, and the claim was blamed for it

`--bail=1` rides on every mutant run, and it was added for what it costs: a survivor's verdict is the whole
file staying green, so the flag cannot hide one, and a red claimant can stop at its first failure. What no rule
said is that a file's **first red need not be the claim**. A claimant whose first failing test is an unrelated
one -- a probe that timed out, a case that depends on an earlier one, a budget that fired on a different test --
ends the run before the armed exit is ever reached, and the child exits non-zero having recorded no mutant.

The reader was already strict about that state, and correctly: a red without a recorded mutant is a statement
about the file, not about the mutation, so it is refused in its own basket. It was correct about the run and
wrong about the claim, because the claim had never been measured: the file stopped first. The sentence it prints
-- *"which exited 1 with the exit hollowed but never recorded the mutant, so the failure was not the mutant's and
this claim is not proved by it"* -- is true of the run and sends the reader to the wrong repair.

**Found by CI, on the round that shipped the aim.** Run `45804184339`, `sensitivity-shard` (shard 2 of 2):
`112 of 113` claims credited, and the one refused was `scripts/fetch-official.mjs:1002`, claimed by
`fetch-official.test.ts` -- the file the same run had just recorded as holding the longest single test of any
claimant (8 483 ms of its 30 000 ms), and the file that passed on its own and again on the next run of the same
shard (`139 of 139` credited, `0 missed`). One flaky red in a file of 43 tests was enough to turn a claim into a
gate failure, because the run that was supposed to prove it never got far enough to try.

**The repair asks the question of a run that finished.** Claims whose decided run is red and recorded nothing are
measured once more against the whole file **without** `--bail`, and what decides them is that run: recorded and
red is a credit, recorded and green is a survivor, unrecorded is the same refusal in the same words. The extra run
is not a second chance at a verdict -- it is the same question asked of a run that reached the end -- and it costs
one run in the rare case and nothing otherwise.

**Falsification.** Two cases, and they are the two halves: a fixture that stops at an earlier red while bailing
is credited from the whole-file run (`1 claim(s) in 2 run(s)`, `3 run(s)` in the pass line), and a fixture that
records nothing however it is run stays refused with `never recorded the mutant`. Without the second case the
repair would be a device for turning an unproved claim into a proved one.

## Finding 669 — the cost line read the raw transcript, and a runner's transcript is coloured

The gate-test battery prints the price of its own run in two halves, and the second half is the one that decides
what to do next: `cost: 35 run(s), 97.2 s of child time inside 100.3 s of wall clock; 0.0 s of that the suites
reported as their own (0 of 35)`. The comment above that line states the purpose in the instrument's own words --
*"if the sum of those durations is most of the child time, the cost is in the files and the only lever is running
fewer of them; if it is a small part, the cost is 69 cold starts and the lever is amortising them"* -- so the two
numbers are the whole of the evidence for choosing a change.

The second number was zero, on every gate, in every reading. Two consecutive readings of one tree:

| | child time | the suites' own | reported |
| --- | --- | --- | --- |
| reading 54, shard 1 | 101.2 s | **0.0 s** | **0 of 35** |
| reading 54, shard 2 | 167.6 s | **0.0 s** | **0 of 34** |
| reading 55, shard 1 | 97.2 s | **0.0 s** | **0 of 35** |
| reading 55, shard 2 | 232.1 s | **0.0 s** | **0 of 34** |

and the same two shards run here, on the same tree, minutes later: **87.2 s of 107.6** (`35 of 35`) and
**165.3 s of 185.0** (`34 of 34`). One reader, two answers, and the answer that says "unmeasured" is the one the
runner printed.

**The cause is one escape, two dozen lines from a repair that had already been made.** On this machine vitest is
piped and prints `   Duration  1.02s`; on a runner it colourises, and the summary arrives as
`\x1b[2m   Duration \x1b[22m 1.02s\x1b[2m (transform 57ms, …)\x1b[22m`. The dim wraps the **label**, not the
value, so the sequence is `Duration` then a space then `\x1b[22m` then the digits: `Duration\s+([\d.]+)` steps over
the space, meets the escape and gives up. `classify` -- the reader of the same transcript, in the same file -- had
been repaired for exactly this class twice (findings 147 and 148: a `×` line that begins with an escape), and it
calls `stripAnsi`. The function that reads the summary did its own matching on the raw text and never did.

**The repair moves the reader and strips inside it.** `suiteOwnMs` lives in `scripts/gate-proofs.mjs` beside
`classify`, and it strips for itself rather than asking its caller to -- the defect was a caller that forgot, so the
shape that cannot be forgotten is the one to ship. The gate's own copy is deleted, which is the second half of the
fix: two readers of one transcript that keep their own patterns are two readers that can disagree, and this file
had already recorded where that ends.

**Falsification.** Four cases, and two of them are the runner's shape: the dim on the label, and the escapes the
other way round (`Duration  \x1b[1m2.5s\x1b[22m`), because a reader written against one terminal's spelling is a
reader for one machine. The other two hold the ends that must not be confused with a reading: `985ms` is read as
**985** rather than assumed seconds, and a transcript with no summary is **`null`** rather than `0`, so silence
cannot be averaged in as a fast suite. Restoring the raw read turns exactly the two colour cases red --
`expected null to be 1020` and `expected null to be 2500` -- and the file is restored byte-identical (`md5`).

**What this does not claim.** Not that the number was needed to choose the next cut: the local readings already say
**81%** and **89%** of the child time is the suites' own, so the lever is fewer tests rather than fewer process
starts, and that conclusion did not wait for the runner. What is claimed is narrower and worse: the half of the
line that exists to name the lever printed `0.0 s` in place of `unmeasured` for two readings, and a summary that
prints a zero where it means "could not read it" is the same defect as a gate that passes on a number it never
measured -- a sentence true of the file and silent about the tree.

## Finding 670 — the suite a test is written in was read as the first suite in the file

`check-test-budgets` compares a file's slowest test with the budget **in force where the test is written**, and its
reader put four numbers in order: the test's own, its suite's, the file's largest stated number, and nothing. The
second of those was `suiteBudget(source)`, whose doc comment read *"The budget a `describe` states, which is the one
the test runs under"* and whose body returned **the first `describe` in the file**, in document order, with no
knowledge of where the test is. That sentence was true of the tests in the first suite and of no others.

Two files in this tree are the shape, and neither was red:

| file | top-level suites | suites stating a clock | its slowest test | the reading before | what decides that test's verdict |
| --- | --- | --- | --- | --- | --- |
| `gate-steps.test.ts` | 21 | 1 (4 000 ms) | 212 ms | `4 000 ms, the one its suite states` | vitest's 5 000 ms default -- the suite it is written in states nothing |
| `probe-built-module-guards.test.ts` | 2 | 0 | 317 ms | `30 000 ms, the largest number the file states` | the default -- the 30 000 ms is two tests' own positional budget |

Both verdicts are unchanged by the repair, because both tests are far under the 1 000 ms floor. What was wrong is
the reading and the sentence: a number no test runs under, printed as "the one its suite states". The direction that
matters is the other one, and it is the one this gate exists for: a file whose **first** suite states 120 000 and
whose second states nothing had every test in the second measured against 120 000 -- so a 1 026 ms test read
`0.01 of 120 000` and passed, and the floor rule could not fire either, because the file "states a budget". That is
exactly the shape `ci-budget.test.ts` was in when this gate named it on run `45841748590`, and the declaration that
answered the run was then read file-wide by the same defect.

**The repair resolves the position instead of guessing it.** `testOffset` finds the `it`/`test` call a report means,
`suiteBudgetOf` returns the **innermost** enclosing `describe` that states a number -- the one vitest's inheritance
would give the test, since a nested suite without a number is not a boundary -- and `budgetInForce` asks those two
before it asks the file. Two details are load-bearing because a title is not an address: a file that writes
`it('a test')` twice has two positions the title cannot tell apart, so a candidate is confirmed only when the
`describe` titles a report prints in front of it spell the same prefix; and a suite titled with a template literal
(`describe(`` `scripts/${GATE} · …` ``)`, the shape `reader-against-backend.test.ts` uses) cannot confirm anything,
so a candidate is taken when it is the **only** one, which is the honest limit of what the reader can know.

**The sentence changed with the reading.** The last arm printed `the file states no budget`, which is false about a
file that states one on a sibling suite -- and after the repair that file answers `none`. It prints
`neither the test nor the suite it is written in states a budget`, which is true in both shapes. The summary's own
counter moved with it: `N state a budget` counted *readings* rather than files, so a file that states four numbers
would have been counted as zero. On this tree the repair changes the reading of **2 of 262** files and the verdict
of none, and the counter reads **44** files stating a budget, of which **20** hold a test at or above 1 000 ms.

**Falsification.** The `SIBLINGS` fixture in `timeout-budget.test.ts` is the smallest file that exhibits the defect
-- one suite stating 120 000, a sibling stating nothing, one test in each -- and under the old line its second
assertion reads `{ ms: 120_000, statedBy: 'suite' }` where it now reads `{ ms: 0, statedBy: 'none' }`. Two more
cases fall with it: the nested one, where a `describe` that states nothing must not become a boundary, and the
end-to-end one in `check-test-budgets.test.ts`, where a fixture with a budgeted first suite and a 1 026 ms test in
an unbudgeted second is **green** under the old reader and red under this one. Restoring the old line turns those
three red; the file is restored byte-identical (`md5`).

**What this does not claim.** That any file was mis-verdicted. No test in this tree sits in the guilty shape with a
cost near the floor -- the two files that do sit in it are 212 and 317 ms -- so this is a hole found by reading the
code against its own comment, not by a red run. What is claimed is narrower: the number the gate published as the
clock of a test was, for 2 of 262 files, a number that test never ran under, and the rule that would have caught the
next such file could not fire because the file stated a budget somewhere else.

## Finding 671 — two readers of one question, and the fifth spelling only one of them knew

`budget-readings.mjs` opens with a paragraph about spellings: a reader that knows fewer of them "fails in the
direction of a false red and this repository has paid for that three times", naming `reader-against-backend.test.ts`
(`{ timeout: SUITE_BUDGET_MS }`), `fetch-official.test.ts` (`300_000` positionally) and `check-cli-reference.test.ts`
(an inline object on each of six tests). It then lists four spellings. There are five: `vi.setConfig({ testTimeout:
15_000 })` gives every test in a file a clock without naming a suite, and `site-proofs.mjs::testBudgetDeclarations` --
the reader that prices a claimant's own budget for the gate-test battery -- has read it since v3.155.

So the tree held two readers of one question. A file whose only declaration is that one read as **15 000 ms** to the
battery and as **"states no budget"** to `check-test-budgets`, and the second reading is the loud one: the floor
rule fires on a file with a test at 1 000 ms, demands a budget, and the budget it demands is already there. No file
in this tree uses the spelling today -- the case that pins it drives a one-line fixture -- which makes this a latent
defect of exactly the kind the module's own header records three times.

**The repair is the fifth arm.** `setConfigBudget` reads `setConfig({ testTimeout: … })`, resolving a name against
the file's `const` the way the other four do, and `budgetInForce` consults it between the suite and the fallbacks.
It is its own arm rather than a value folded into `statedBudgets`, because the number a file sets this way is not a
bound on one test or one suite -- it is the file's own clock, and `STATED_BY` now has a fourth sentence for it:
*the suite-wide default the file sets through `vi.setConfig`*. The gate's `STATED_BY` set assertion is what keeps
that honest: it compares the arm set as a set, so an arm with no sentence fails a test rather than printing
`undefined ms, undefined, which is 0.94 of it`.

**Falsification.** Four cases: the spelling read as a literal, read as a name, a name the file does not declare
(which must answer `undefined`, not `0`), and a file that sets 15 000 while one test states 60 000 -- where the
answer must stay 15 000, because 60 000 was never the clock of anything but that test. Deleting the arm turns
that case red -- `expected { ms: 0, statedBy: 'none' } to deeply equal { ms: 15_000, statedBy: 'file' }` -- and deleting
its sentence from `STATED_BY` turns the arm-set case red instead (`expected [ 'largest', 'suite', 'test' ] to deeply
equal [ 'file', 'largest', 'suite', 'test' ]`). The pair is what keeps an arm and the sentence it prints together: the
gate indexes that table without a guard, so an arm with no sentence prints `undefined ms, undefined, which is 0.94 of
it`, and an arm whose test was deleted is the way that happens.

## Finding 672 — a heading's line number is not its file, so the newest round judged another volume's record

`check-open-list` decides which record is the **newest round's** by taking the highest round it can see and then
keeping the records whose owner is that round:

```js
const sameHeading = records.filter((one) => one.owner.line === newestRound.line);
```

`owner` is the round heading a `### Left open` sits under, and `line` is its index **within its own file** -- the
corpus is one document read across 261 files, so every file has a line 1,461. `v3.159`'s heading is at line 1,461 of
`volume-22.md` and `v2.50`'s is at line 1,461 of `volume-05.md`, and the filter -- which compared the line and
nothing else -- handed this arm `v2.50`'s record.

The verdict was two problems that no round had written:

```
docs/progress/volume-05.md: the v2.50 record names a residual the list does not hold -- "**A path built by one module
and passed to another is still " appears in no entry of `## Open` or `## Closed` ...
```

and the round whose record the arm was asked about was never judged at all -- its own line, `the v3.159 record's 1
row(s) were judged`, was replaced by `the v2.50 record's 0 row(s) were judged`. Both statements are about a document,
and the document they were about was the wrong one.

**The repair is the file in the key.** `records.filter((one) => one.label === newestRound.label && one.owner.line ===
newestRound.line)`, where both labels are the file the heading was read from -- the round object has carried `label`
since it was built, and the filter simply did not ask for it. The corpus went from two problems and a wrong subject to
`the v3.159 record's 1 row(s) were judged, and every one of them matches an entry on its first 20 characters`.

**Falsification, and the gap it names.** Restoring the line-only filter reproduces both messages on the shipped tree,
which is the state this round found: that is the falsification, and it is not a fixture. A case cannot hold it,
because a collision needs two files with a heading at one index and this guard reads its volumes from the shipped tree
-- a fixture would need a switch for the volume directory that no case in `check-open-list.test.ts` has. So the line is
covered by the shipped-corpus case and the *collision* is not, which is stated here rather than counted as covered.

**What this does not claim.** That a reader of the gate would have noticed from the numbers: the sentence it printed
named `v2.50` and the round it was judging was `v3.159`, and the only reason this was caught is that the round writing
itself up was the round whose heading made the collision true.

## Finding 673 — an injection paid for the whole file its witness lives in

`gate-tests-battery.py` proves each of its 66 injections by running **the whole test file** the gate is tested by.
That file's other tests are not evidence about the guard, and their runtime is charged to it all the same. Measured
on this tree at v3.159, one process at a time, in the table's own order:

| file | injections | whole file | charged | share |
| --- | --- | --- | --- | --- |
| `check-cli-reference.test.ts` | 5 | 23.9 s | **120.6 s** | **46.4%** |
| `gen-examples.test.ts` | 10 | 4.3 s | 42.7 s | 16.4% |
| `check-official-roundtrip.test.ts` | 3 | 11.3 s | 33.7 s | 13.0% |
| `build-example-bundle.test.ts` | 5 | 3.5 s | 17.1 s | 6.6% |
| the other 14 files | 42 | <= 2.8 s each | 45.9 s | 17.6% |
| **total** | **65** | | **260.0 s** | |

The first row is 46% because its ten tests each spawn the real CLI, so `CLIREF 5` spends 24.4 s proving one guard and
8 s of that belong to tests it never looks at. This is the same shape the sites battery had until v3.158, and this is
the same device on it: the report of a run already names the test that failed, the table records it, and the next run
is aimed at that test with `--testNamePattern`.

**The rule, which is the whole of the design.** An injection with a recorded witness costs at most two runs:

| the aimed run did | what it decides |
| --- | --- |
| went red, with the row's declared witnesses among the failures | the row -- one test depends on the guard |
| stayed green | nothing: the tests the aim skipped never ran, so the **whole file** decides |
| went red on another test | nothing: the aim matched something, which is not a claim about the guard |

Only `CAUGHT` can be read off an aimed run, and the two ways it can miss are counted and printed separately
(`aim: 65 held, 0 missed, 1 without a witness`). The one row without a witness is the injection declared to survive,
which has no failing test to aim at.

**Why the table records the fewest titles.** The first table recorded every failing title -- **189** across the 65
rows -- and a removed guard often breaks a dozen tests (`README 1` breaks 12). `attribute` asks whether each declared
witness appears among the failures, so one failing title per witness is enough: `witness_titles` keeps the first title
containing each, and the table drops from 189 titles to **78**, which is exactly the number of witnesses the rows
declare. Where a witness matches no failing title the row records every title instead, because a title `-t` cannot
match would make the row miss on every run.

**Measured, the same machine, the same tree, one process at a time:**

| run | child time | slowest injection |
| --- | --- | --- |
| whole files (`--witnesses`, v3.159 tree) | **260.5 s** | 24.4 s (`CLIREF 2`) |
| aimed (v3.160) | **77.4 s** | 4.5 s (`CLIREF 1`) |

**3.37x**, 65 of 65 aims held, 0 missed. The first 41 s of what is left is `CLIREF`'s five witness tests
(1.4--4.5 s each, all of them spawning the CLI); the rest is 66 process starts at ~0.9 s.

**Falsification, nine mutations, each caught by the test that names it:**

| mutation | red |
| --- | --- |
| `plans = [None]` -- never aim | 5 tests, including both fallback arms |
| `if False:` -- any aimed verdict decides | 6 tests |
| `escape_pattern` returns the name | the escaping case |
| no ` > ` -> space join | the two-spellings case |
| the whole title compared in the reconciliation | the shipped-table case |
| `named_tests` instead of `witness_titles` | the writing-mode case |
| the writing run aims too | 2 tests |
| the missing-row check removed | the reconciliation case |
| `aimed_held += 1` removed | the counter case |

**What this does not claim.** That the floor is now the tests: it is the **number of injections**, one process start
each, and the only lever under it is fewer injections or a runner that can be aimed at several files at once -- which
this battery cannot be, because every injection needs the tree to itself. Nor that the two shards of
`verify-gates-are-testable` are balanced: they are still positional and still read 97 s against 232 s, and a table of
per-gate seconds is what would divide them, exactly as this table divides nothing.

## Finding 674 — a test's printed name is not the name `-t` matches

The battery's first table recorded the failing titles **as the runner printed them**, and every aim built from it
missed: `0 held, 65 missed (no_red 65)`, each row paying for an aimed run that collected nothing and then for its
whole file -- 77 s of measurement turned into 150 s.

The cause is two joins of the same segments. The reporter prints a failure with `getTestName(task, ' > ')`, which
joins the enclosing suites with ` > `; the filter matches `getTaskFullName`, which joins them with a **space**:

```js
function getTaskFullName(task) {
  return `${task.suite ? `${getTaskFullName(task.suite)} ` : ""}${task.name}`;
}
```

Measured on this tree, `check-readme-sample.test.ts`, same commit, one after the other:

| `-t` pattern | result |
| --- | --- |
| `… · what it asserts about a good sample > executes a sample block and reports it by number` | `1 skipped`, `9 skipped` |
| `… · what it asserts about a good sample executes a sample block and reports it by number` | `1 passed | 8 skipped` |

Both exit 0. The first is the whole of the defect: a pattern that matches nothing is indistinguishable from a run
whose tests all passed, and the battery's own fallback then paid for the file twice.

**The repair is one substitution in one place.** The table keeps the printed form -- it is the string a reader greps
the log for, and the string the reconciliation can hold against a test file -- and `aim_pattern` replaces ` > ` with a
space before escaping. A title that itself contains ` > ` is mangled by that substitution; the pattern then matches
nothing, the row falls back, and the cost is one run. No title in this tree contains one.

**The same defect in the reconciliation, one layer over.** `aim_problems` compared each recorded title against the
test file's **source**, and the printed form never appears there: `describe('scripts/build-example-bundle.mjs · what it
refuses')` and `it('refuses a stale archive')` are two statements, and `… > refuses a stale archive` is one string the
file does not contain. The first run after the table was written reported **65 of 65** rows as holding a title no test
file has -- a reader accusing every row of the table it had just been handed. The check now compares the last segment,
which is the test's own title; a stale *chain* is caught by the run rather than by the reader, because the aim then
matches nothing and the row falls back as a counted miss.

**Falsification.** Deleting the join turns the two-spellings case red; restoring the whole-title comparison turns the
shipped-table case red with `'scripts/… > refuses a stale archive' is not a test title in
build-example-bundle.test.ts`.

**What this does not claim.** That `-t` is an address: two tests with one title in different suites are one pattern,
and `attribute` cannot tell them apart either -- it asks whether the declared witnesses appear among the failures, and
a duplicate title makes both appear. The aim inherits that limit rather than creating it.

## Finding 675 — a division by position is a division by nothing

`verify-gates-are-testable.mjs` runs 69 gates, each by emptying one script and running the test files that name it.
Since v3.154 the two jobs that run it have been divided **by position**: gate `i` goes to shard `i mod n`. The reason
was written down twice, in the gate and in the workflow: *a split by measured seconds would have to be re-derived
after every run and would put the same gate in different shards on different machines*, and a plan in `ci.yml` and a
plan a test checks have to be the same plan.

Both halves are true of **live** seconds and neither is true of a **committed table** -- which is the argument
v3.157 already made for the sites battery, one directory over, and the same device it used: a file in the repository,
read by every machine, re-derived only when the tree changes, with a verdict that refuses it when the tree has moved.

**What position cost, measured on the runner.** The two steps are `Every gate can be shown to fail` (inside
`batteries`) and its shard 2 (inside `gates-audit`), and the workflow's wall clock is the slower of the two:

| reading | shard 1 | shard 2 | apart | the plan's arithmetic |
| --- | --- | --- | --- | --- |
| 59 (`45847128112`) | 118 s | 198 s | **40.4%** | 0.0% |
| 60 (`45853859064`) | 149 s | 239 s | **37.7%** | 0.0% |
| 61 (`45928458435`) | 146 s | 241 s | **39.4%** | 0.0% |

Three readings, three signs of the same thing: the ordering knows nothing about price, so the two halves differ by
two to three minutes and the job that finishes first waits. The bound on each step is sized from the slower one, which
is the bound the faster job never needed.

**The repair is two halves of one device.** `--costs <path>` writes `golden-master/gate-costs.json` from a run that
measured **every** gate -- one row per gate, the milliseconds its own nested runs cost and how many test files it ran --
and `--shard i/n` divides that table by longest-processing-time first, through the `assignShards` the sites battery has
used since v3.157. No second placement rule: the price is checked in the gates' module first so a missing row names
`gate-costs.json` rather than the sites table, and the partition itself is one function.

| | |
| --- | --- |
| the table this round ships | 69 gates, **287.5 s** of child time on this box, dearest `check-official.mjs` at **28.4 s (9.9%)**, mean **4.17 s** |
| what position leaves | **106.0 s / 181.6 s**, **41.6%** apart |
| what the table leaves | **143.1 s / 144.4 s**, **0.89%** apart, 34 and 35 gates |
| the four refusals | no table; a table with no row for a gate; a table with a row for a gate the inventory does not have (and a file count that disagrees); `--costs` beside `--shard` or `--list`, or on a run that did not measure every gate |

**What it does not claim.** Not optimality: dividing indivisible subjects is bin packing, and LPT is a 4/3
approximation. Not portability of the seconds: the table is one machine's afternoon, which is why the plan is a pure
function of the file rather than of a run. And not that a stale table is caught in general -- the check holds the gate
set and each gate's file count, so a test file that grows under the same name leaves a table that is stale in the
direction the verdict calls fine, and only a re-measure finds it. That hole is stated in the module rather than
guarded, because a check that claimed to cover it would be reading something adjacent and calling it the property.

**Falsification.** `gate-costs.test.ts` divides the shipped table with both rules and asserts the plan's gap is
smaller than position's on the same numbers -- the one claim that would make the round pointless if it were false.
Deleting the table read turns the missing-table case red; making the placement positional again turns the
`--list --shard` case red against the plan; dropping a row from a fixture table turns the stale-table case red with the
gate's own name. And `verify-sites-are-sensitive` falsified the new claim once on its own: the refusal for a gate
`gateShardPlan` cannot price was asserted loosely enough to accept `assignShards`' sentence next door, so replacing
that throw with success left the test green -- `scripts/gate-proofs.mjs:498 ... the file passes with that exit replaced
by success`. The assertion now names this table's own sentence.

## Finding 676 — a fingerprint of the set is not a fingerprint of the files

**Defect.** `golden-master/gate-costs.json` pins, per gate, how many test files name it. The set is the part that
moves when a gate arrives or loses a naming file, and `checkGateCosts` refuses the table when it moves (§ Finding 675).
The part that moves *inside* the set moves every round and nothing looked at it: a test file keeps its name and grows,
a `describe` gains a case, a fixture doubles, and the table goes on balancing two halves by numbers measured on a tree
that no longer exists -- stale in the direction the file count calls fine. `O-146` was that sentence, and it had been
true of `sensitivity-costs.json` since v3.157 with the same silence.

**Reproduction, and the first number the repair printed.** The row was written as a reading before it was written as
code. Re-measuring the gates' table with the instrument the round added, against the tree that shipped it:

```
half: the table prices the gate(s) this run measured at 287.5 s; they spent 282.9 s (-1.6%)
```

The table v3.161 shipped was **1.6%** heavy on this afternoon's tree -- small, and unreadable before this round: the
ledger could say what the table claimed (287.5 s) and what the runner spent (reading 62: shard 1 133 s, shard 2
163 s), and nothing could say what the *table* would say about *this* tree, because no row carried anything about its
own inputs except a count of files.

**Fix.** Every row carries `lines` -- what its naming files held when the milliseconds were measured -- written by the
same pass that measured them: **69** gates, **282,873 ms**, **231,939** lines, **235** file executions over **95**
distinct files, dearest `check-official.mjs` at **27,857 ms (9.8%)**. The plan is **140.8 / 142.1 s** (**0.89%**)
against **102.7 / 180.1 s** (**43.0%**) for the same numbers split by position. Two sentences are printed by every run
that measured a gate: the **drift** of the tree from the table (total change, and the widest gate by name), and the
**half** -- the price the table put on the gates this run measured, against the seconds they spent.

**What was deliberately not built.** A verdict on `lines`. It would fire on the harmless case with the same force as
the harmful one -- the tree cannot tell a one-line comment from a threefold growth -- and it would make every round
that edits one gate's test file an order to re-measure all 69 on a laptop (**282.9 s** here). A gate that fires on the
harmless case is a gate that gets re-measured by habit, and a habit is what the ledger's own history warns about. What
*is* a verdict is the shape: a row with no `lines`, a `lines` that is not a count, and a `lines` of zero are refused,
because a run would otherwise print a drift total that silently left a gate out -- blank reads as zero.

**Falsification.** Two new tests and three new refusals. The drift arithmetic, which the round got wrong first: the
assertion said one gate tripling (+200 of 150) is `+100%`, and the run answered `133.33333333333331` -- the defect was
in the test, and it is recorded here because the numbers in this file are the ones a reader checks. Then the ordering
(50 lines of growth outranks 10 even when it sorts later), the unread end (`to: null` ranked by its whole size rather
than by `0 - from`, which would have ranked the largest unknown last), `null` for nothing to compare, and a spawned
shard run whose two sentences are asserted by their numbers (`40 line(s)`, `this tree holds 2 (-95.0%)`,
`40 -> 2 line(s)`, `at 10.0 s`).

**Two counting accidents, and what they say about addresses.** Inserting the reader moved **17** rows of
`gate-sites.json`, and exactly one annotation did not carry -- the "no cost table" exit, whose condition changed from
`catch` to `table === undefined` when the parse moved into `costTable()`. `sensitivity-costs.json` had **16** witness
keys keyed by `script:line`: 15 renumbered by site identity (condition and diagnostic), 1 by that same identity
change; the battery then re-measured the seconds itself. An address is not an identity, and this round had to use the
identity to move the addresses -- which is `O-146`'s own lesson one level down.

## Finding 677 — the adapters that own the token limit did not state one

**The claim.** A request's cost is its prompt plus its completion, and the completion is the only
part of that a caller can bound in advance. `packages/core/src/llm/anthropic.ts` bounds it: every
body it builds carries `max_tokens`, defaulting to `ANTHROPIC_DEFAULT_MAX_TOKENS = 4096`. The
OpenAI-compatible core that DeepSeek and OpenAI both go through did not — `buildOpenAiCompatibleRequest`
returned `{model, messages, temperature, stream}` and nothing else — so two of the three shipped
adapters were priced by whatever default the endpoint chose, and the one file that spends money had
a comment saying the opposite was true:

> There is deliberately no per-request payload cap here. `LlmProvider` is
> `generate(prompt) -> text`, and the concrete adapters own their own token limits; adding a cap
> at this layer would be a second, weaker copy of a limit the adapter already enforces.
> — `scripts/derive-fault-golden.mjs`

The sentence is the defect. A cap *was* a second copy for Anthropic, which would have made it
merely redundant; for the two adapters that mattered it was the only cap, and there was none.
This is the shape this log keeps finding: a comment asserting a property, and the property
belonging to a neighbour that does not have it.

**Reproduction.** The body, as the tree shipped it before this round:

```
$ node -e "import('./packages/core/dist/llm/openai-compat.js').then(m=>console.log(JSON.stringify(m.buildOpenAiCompatibleRequest('p','m'))))"
{"model":"m","messages":[{"role":"user","content":"p"}],"temperature":0,"stream":false}
```

Against `anthropic.ts`'s `{"model":"m","max_tokens":4096,...}`. The difference was not visible in
any run: a completion that stops on its own looks exactly like one that stopped at a ceiling, so
the only reader who could have noticed is the one holding the invoice.

**Fix.** The ceiling is part of the request, beside `temperature`, because both are the caller
stating what it will pay for: `max_tokens` is a required field of `OpenAiCompatibleRequest`,
`OPENAI_COMPATIBLE_DEFAULT_MAX_TOKENS = 4096` is the number an unstated caller gets, and
`buildOpenAiCompatibleRequest` takes it as a third argument so an adapter can pass its own. All
three adapters accept `maxTokens` in their options; `LlmProviderOptions` gains it and
`createLlmProvider` forwards it, because a registry whose purpose is one options shape for every
vendor cannot leave the one option that prices a call out of that shape.

**What this buys, as a number.** `golden-master/fault-extraction/samples.json` holds **34**
samples of **19,779** characters in total (**582** each on average), and the derive script issues
one request per sample and paces them at 250 ms. With a stated ceiling the worst case of a run is
**34 x 4096 = 139,264** completion tokens plus the prompts, which can be multiplied by a price
list *before* the run; without one it was 34 x (the endpoint's default), which cannot.

**What it does not do.** It states no timeout. An endpoint that accepts a connection and never
answers still holds the step until the job's ceiling, and a ceiling on tokens does not bound a
wait. That is a separate defect with a separate price -- a timeout short enough to fire on a
legitimate slow generation is a gate that fails on the harmless case -- and it is named here
rather than half-built: `O-149`.

**Falsification.** The two bodies this tree already pinned said `stream: false` and no
`max_tokens`, and they went red the moment the field arrived (`openai.test.ts`,
`openai-compat.test.ts`'s transport case), which is the whole value of pinning a wire format: the
specification is a failing test, not a paragraph. The repair could then satisfy a body builder
and still be lost at the factory -- options read and dropped -- so a third test reads the wire:
`createOpenAiCompatibleProvider({maxTokens: 512})` must post `max_tokens: 512`, and the two
adapters' own builders are pinned to the default. A fourth test asserts `0` is passed through
rather than read as "unset", because a builder that re-applied the default would silently overrule
an adapter that had decided otherwise.

## Finding 678 — a percentage divided two populations

**The claim.** `gateDrift` (v3.162) reads how far the tree has moved from `golden-master/gate-costs.json`.
It has three numbers to reconcile: what the table says the gates' naming files held, what those
files hold now, and how many gates each side could speak about. It had two, and the third was in
its own `moved` list.

**Reproduction.** A table of two gates and a tree that can count only the first:

```
$ node -e "import('./scripts/gate-proofs.mjs').then(m=>console.log(JSON.stringify(m.gateDrift(
    {'a.mjs':{ms:1,lines:100},'b.mjs':{ms:1,lines:300}}, new Map([['a.mjs',100]])))))"
{"gates":2,"tableLines":400,"treeLines":100,"change":-75,"moved":[{"gate":"b.mjs","from":300,"to":null}],...}
```

The tree said nothing about `b.mjs`; the reading says the tree has fallen **75%**. `moved` had
refused exactly that arithmetic since the field existed — `to: null`, with the comment *"not a
gate that did not move, which is what `0 - from` would have made it"* — and `change` was the same
defect one field over: `treeLines` summed the gates the tree answered, `tableLines` summed every
row, and the division booked the difference as a loss.

**Why nothing had noticed.** The single caller builds the tree's map from the same list it uses to
filter the table, so the two key sets are identical and the unread branch is unreachable from
`verify-gates-are-testable.mjs`. It is latent, not live — and latent in the direction that costs
the most: the sentence a run prints says *"this tree holds N line(s)"* with `N` computed the same
way, so the first caller that ever handed over a partial tree would print a percentage that was
wrong and a total that was not the tree's.

**Fix.** `readLines` is the table's side of the population both sides answered; `change` divides
by it; `read` and `unread` say how many gates each side of that split holds. `tableLines` keeps
covering every row, because "how much does this table price" is a fair question about the table
alone. The printed sentence names the population — *"over the 1 of them this run could count"* —
and adds a clause when a gate could not be counted, because a figure that silently excludes a
gate reads as a figure about all of them.

**Falsification.** The unit test now pins `read`, `unread`, `readLines` and `change` for a tree
that can count two of three gates, where it previously pinned only `moved` and `treeLines` — the
two fields that already refused the defect. The spawned shard run pins the new sentence by its
numbers (`over the 1 of them this run could count, the tree holds 2 (-95.0%)`), which is the
assertion that would have caught the old arithmetic had it been measurable from that side. The
`-95.0%` is unchanged and still honest: it is one gate, 40 lines to 2, both sides counted.

## Finding 679 — the longest job was a reading of a head that moves

**The claim.** `O-147` was written from one reading and said *"the workflow's longest job is now
the one that runs two unrelated things in series"*, naming `verify` at **429 s** with `gates-audit`
**417 s** behind it. A round that acts on that sentence adds a tenth job, moves every `R11`
denominator and every ceiling, and buys whatever the difference between those two numbers was on
one afternoon. The question the entry asked is a question about a distribution, and it was being
answered with a sample of one.

**What the readings say.** The eight readings before this round, per job:

| reading | run | first | `gates-audit` | `verify` | `batteries-heavy` | `batteries` |
| --- | --- | --- | --- | --- | --- | --- |
| 57 | `45837753166` | `gates-audit` | **458** | 336 | | |
| 58 | `45839530127` | `batteries` | 508 | 327 | | **550** |
| 59 | `45847128112` | `gates-audit` | **446** | 348 | | 439 |
| 60 | `45853859064` | `batteries` | 508 | 283 | | **543** |
| 61 | `45928458435` | `gates-audit` | **515** | 256 | | 344 |
| 62 | `45935289140` | `verify` | 412 | **427** | | |
| 63 | `45936208473` | `gates-audit` | **462** | 340 | | |
| 64 | `45940813606` | `gates-audit` | **464** | 433 | 399 | |

`gates-audit` is first in **five**, `batteries` in **two**, `verify` in **one**. The entry was
written from the one. Reading **65**, taken on the commit that shipped this finding, is a second
for `verify` (**451 s** against `gates-audit`'s **437 s**) -- nine readings, and the head has been
three different jobs.

**What the head is made of.** Subtracting the six setup steps from reading 64 leaves the bodies:
`gates-audit` **443 s** over **4** steps, `verify` **413 s** over **6**, `batteries-heavy`
**376 s** over **2**, `batteries` **371 s** over **11**, `sensitivity` **134 s** over **2**,
`sensitivity-shard` **115 s** over **1**. Five of the nine jobs are the same object -- a series of
independent mutation batteries, each paying one prefix to run subjects that never read each other's
answers -- and their bodies total **1,439 s**. A series is why the head moves: the batteries inside
these lanes vary by hundreds of seconds between runs (gate-fail's two shards read **193** and
**195** s here, **231** and **306** s in the readings of v3.160), while the lanes they sit in stay
fixed, so the heaviest lane is whichever lane happened to hold the batteries that were slow.

**The three prices.** These are arithmetic over the table above, not a claim about a future run:

| move | new head | wall clock | bought |
| --- | --- | --- | --- |
| split `verify` (lint + typecheck / coverage), nothing else | `gates-audit`, **470 s** | **470 s** | **0 s** |
| rebalance the five battery lanes, nine jobs kept | `verify`, **437 s** | **437 s** | **33 s** |
| both: lanes at **1,439 / 5 = 288 s**, `verify` at **235 s** | **309 s** | **309 s** | **161 s** |

The first row is the entry as written, and it is the reason this finding exists: the split would
ship to a tree whose head is not the job it splits. The third row is the purchase the entry was
looking for, and it is a pair -- which the entry could not say, because from one reading the two
moves look independent.

**What is not claimed.** That **309 s** is what the next run will measure. Five lanes balanced to a
committed table are balanced *by the table*, and this log has already recorded what that is worth:
a plan at **0.89%** against readings of **18.4%**, **0.5%** and **1.0%**, because the seconds are
the machine's day and the balance is the table's property. The claim is the shape of the
dependence -- **0, 33, 161** -- and that no half of it is worth a tenth job.

## Finding 680 — the lanes were placed by the order the arguments were made in

**The claim.** Finding 679 priced the reshape and left one question: where the lane-to-battery
assignment comes from. The five jobs that are series of independent batteries held **443 / 376 /
371 / 134 / 115** s of battery work after nine rounds, and every one of those nine rounds moved one
battery and argued that move on the battery's own seconds. That is a partition whose provenance is
the order its arguments happened to be made in -- the same defect as the split by
`position % count` that `assignShards` replaced in v3.157, one level up, and the same one the sites
battery and the gate-cost table were each given a rule for.

**What replaced it.** `golden-master/battery-lanes.json` prices the **20** steps from **one** reading
-- reading 65, run `45973021889`, commit `3673a82d` -- and names that reading in its header, so the
only hand-written thing is the *selection* of a run. `scripts/lane-costs.mjs` places it
longest-processing-time first: the dearest unit on the emptiest lane, ties broken by key, which makes
the placement a pure function of the table's numbers and names. Measured:

| queue | lane loads | spread |
| --- | --- | --- |
| placed by hand (reading 64) | **443 / 376 / 371 / 134 / 115** | **3.9x** |
| placed by the rule (reading 65) | **263 / 261 / 260 / 257 / 258** | **6 s, 2.3%** |

The floor is arithmetic rather than a target: no five-lane split of **1,299 s** can put less than
**259.8 s** on its heaviest lane, because the dearest unit (**211 s**, the type-miss probe) is below
the even share. The table reads **263 s**, **1.2%** off that bound.

**The unit is not always a step.** `publish-battery-report.py` writes the report
`gate-tests-battery.py` produced and `upload-artifact` attaches the same file, so a lane that placed
them apart publishes under a job that never ran the battery and uploads nothing -- and it is green
while doing it. A row may carry a `group`, placed as one unit with the table's order inside it, and
`laneErrors` refuses a group split across lanes.

**The ids are addresses.** `R11` counts job ids, the recording is keyed by them, and `moved` is
defined by a step leaving one and arriving at another, so a lane cannot get a fresh id in the commit
that empties its old one. `matchJobs` tries all **120** assignments of five lanes to five ids and
keeps the one leaving the most rows where they are. The shipped consequence is visible and is not
hidden: `batteries` now runs the sensitivity battery's second shard and `sensitivity-shard` the
gate-fail pair's first. Every lane's `name:` therefore says `battery lane N of 5` -- the description
moved into the table, and the id stayed where the recording needs it.

**What the rule refuses.** A hand-placed table. `laneErrors` re-derives the placement from the
table's own seconds and refuses a `lane` field its own rule does not produce, which is what happened
to the first version of the shipped table; it also refuses a battery the table does not price, a row
about a step no lane runs, a price of a command the workflow no longer runs, a step in a lane the
table did not put it on, an order the plan does not have, and a price the named reading did not
record.

**What is not claimed.** That **263 s** is what the next run measures. A static table balances a
quantity that is not stable: this log has a table balanced to **0.1%** whose shards read **16.1%**
apart. The claim is that the placement is now re-derivable from the repository, and that the spread
is bounded by the dearest unit rather than by the order of the arguments.

## Finding 681 — the recording refused the shape a split creates

**The claim.** `golden-master/ci-declarations.json` could describe an unmeasured job in exactly two
ways -- a **job promise** (its budget and the steps that carry bounds) or **step declarations** (one
bound per step, each with the job it left) -- and `readDeclarations` refused a file that used both
for one job: *"two promises about one job, and `R8` and `R9` cannot both own the same gap in the
recording"*. The refusal was right about the files it had seen. It was written when a job promise
was the only way to describe a job that had never run, so a step declaration for the same job could
only be a second, contradictory description of one gap.

**Why a split is neither.** A job created by splitting another is unmeasured *and* partly measured:
its own two steps (the shells install and the build) have never run in it, and four of its steps were
measured in the job they arrived from. Those are different steps and different kinds of number -- a
promise and a measurement -- and until this round the file could express one or the other and not
both. Measured: expressing the shipped split produced **46** sentences of `check-ci-budget`, and the
one the reader produced was about a pair of promises rather than about a wrong number.

**What the reader says now.** The pair is accepted and the **overlap** is refused: a step named by a
job promise and by a declaration is *"one step, two owners, and a reader cannot tell which of the two
bounds the runner will enforce"*. That is the property the old refusal was reaching for -- two
answers to one question -- stated over the population where it is true.

## Finding 682 — a promise counted the steps that arrived

**The claim.** `R9` compares the steps a job promise names with the steps the job has, so that a
promise cannot describe a job that changed shape underneath it. The set it counted was every step
that is not part of the shared prefix -- and after the split that included the **four** steps which
had just arrived from `verify`. The truthful promise for `coverage` names its own two (shells,
build); against **6** it was refused, and the only spelling the check accepted was one that named two
**measurements** as promises: a job promising to keep the bounds of steps another job measured.

**The arithmetic.** The population of a promise is the steps the job owns, not the steps the job
runs. A bound that arrived with a step from elsewhere is already owned -- by the `moved` entry that
brought it -- and a promise that repeated it would be the overlap finding 681 refuses, wearing a
second spelling. The set is now the non-prefix steps minus the ones a declaration owns, and both
sides of the relation are populations rather than line counts.

**What the pair costs.** Two promises about one job are only distinguishable because they name
different steps. That is a narrower fact than it looks: it means the recording can describe a split
only while every arrived step has a declaration, which is what a `moved` entry is.

## Finding 683 — an arm was reading a smaller workflow than the one that runs

**The claim.** Every job that starts a suite must install `zsh` and `bash`, because
`check-no-unsafe-shell.test.ts` compares the gate's rule against what those shells do with the same
string; the arm that enforces it asks which jobs start a suite and compares that set with a list of
job ids. The reader behind the question followed one shape of command -- `node scripts/x.mjs`,
`python3 scripts/y.py` -- and stopped at the command's **first token**. A suite started through a
package script was invisible: `pnpm docs:check` runs the doc guards, one of which spawns a vitest per
claimant.

**What it was seeing.** `artefacts` runs `pnpm docs:check`. It has been starting a suite since the
doc guards became gates, and it has installed the shells the whole time -- so the claim the arm makes
was true, and the arm had never seen that job ask for it. The population was **8** jobs; adding the
split's `coverage` made it **9**, and the ninth is the one that had been missing, not the one that
arrived.

**The repair.** The reader follows a command into `package.json` and splits on `&&`, three hops,
which is what `test:coverage` -> `--filter core test:coverage` -> `vitest run` costs. The depth limit
is stated because a reader should be able to see where the search stops. The equality in that arm
stayed an equality: an arm whose subject is a set must not grow a hand-written exception, because
the exception is the member nobody counts.

**What is not claimed.** That three hops reach everything. A command that starts a suite from inside
a spawned child four hops down is still invisible, and the arm's evidence is the shape of the chain
rather than the behaviour of the tool.


## Finding 684 — the price of a row had two matchers

**The claim.** `laneErrors` decides which step of a reading prices a table row with an inline
rule: prefer the step named like the row, else the only step running the command. The drift
instrument needed the same decision -- a run prices the same twenty rows under the table's
fixed shape. Two spellings of one decision are free to drift apart, which is the shape finding
558 removed one level down between a gate and its test.

**The repair.** `priceOf` is the single matcher. It returns `{found, ambiguous, seconds, count}`:
a named step wins; else the only step under the command; else `seconds: null` with `found: false`
(no step ran it) or `ambiguous: true` (several did, none named like the row). Both `laneErrors` and
the observation call it, so a table's quoted price and an observed price cannot name different
steps. The three refusal sentences are unchanged; a `seen` map written and never read in the
price loop went with the rewrite.

**Falsification.** `lane-drift.test.ts` drives `priceOf` on a reading where one command runs twice
under two names: the row naming one of them gets that one's seconds, a row naming neither is
`ambiguous` with `seconds: null`, and a command the reading never ran is `found: false`. The
twelve unit cases hold the matcher; the refusals in `battery-lanes.test.ts` hold the old verdict
word for word.

## Finding 685 — the drift lived in a sentence, in two units

**The claim.** The progress prose said reading 66 measured the five battery bodies at
**188 / 225 / 242 / 283 / 286** s. Those are job wall clocks with the prefix removed. The
readings ledger, pricing the same commands under the table's fixed shape, gives
**188 / 224 / 242 / 283 / 285** -- the sum of step seconds. Both are legitimate measurements of
different things; quoting them in one sentence as one population was not, and neither number had
a test that would fail if the ledger changed.

**The repair.** `observeLoads` holds every step's lane from the table and re-prices it from a run;
it refuses a reading that cannot price all twenty batteries and names a row whose command ran
twice under names it does not carry. `observeDrift` walks the ledger, skips the **49** readings
that predate the ten-job tree, and measures the **18** that can pay for the whole shape: head
**263 -> 285 (+22)**, spread **6 -> 97 (+91)**. `shapeSignature` re-derives the LPT shape from
readings **65 / 66 / 67** and gets **three** shapes from the same twenty commands, which answers
the open question directly: re-deriving each round is a different plan each round, not a
correction of one.

**What is not claimed.** That the wall-clock 286 was wrong. It stays in the v3.164 ledger as the
wall clock it was; 285 here is the ledger's sum of steps, and `lane-drift.test.ts` owns each in
its own assertion. A reading that runs a different tree is skipped, not reported as a short lane.

## Finding 686 — a call stated its ceiling and not its patience

**The claim.** Every LLM adapter sent `max_tokens` -- finding 677 made that ceiling required and
uniform -- and none sent an `AbortSignal`. An endpoint that accepts the connection and never
answers therefore holds the step until the workflow's own ceiling, which is a bound on the job and
not on the call. `O-149` named this twice and was left open both times, because no run in this
repository has ever measured a slow-but-valid completion: a timeout short enough to fire on a
harmless slow generation is the gate that fails the case the log has refused twice.

**The repair.** The value is the caller's, not baked into the instrument. `LlmProviderOptions`
gains one `timeoutMs`, forwarded identically by `createLlmProvider` to Anthropic, the
OpenAI-compatible core behind DeepSeek and OpenAI, and the thin adapters; `derive-fault-golden.mjs`
reads it from one neutral variable, `RCA_BENCH_LLM_TIMEOUT_MS`, and the workflow states that
variable beside the model. `requestSignal` is the single place that turns the stated number into an
`AbortSignal`, so the plan check and the wire cannot disagree about what a timeout means (the shape
of finding 684). It refuses zero, a negative number, `NaN` and infinity rather than building a
signal that aborts instantly and turns a healthy request into a false red, and returns `undefined`
for an unstated timeout so the measured behaviour is preserved until an operator states a value.
The signal is built per request, not at construction: a long-lived provider must not reuse a signal
that has already fired.

**Falsification.** `llm-timeout.test.ts` is real: a local HTTP server that accepts the connection
and never answers is cut off at the stated patience, and the call fails in well under the job's
bound. Two more cases read the `RequestInit` on the wire and confirm the signal is present when a
timeout is stated and absent otherwise, one walks every registered provider through the registry,
and three cases pin `requestSignal`'s refusals. Nine tests; no mocks and no baked-in duration for a
slow generation this repository has not measured.

**What is not claimed.** That a default timeout was chosen. It was not: stating no timeout keeps
today's behaviour exactly, and the number a generation may be given stays the operator's, sized
against a slow-but-valid completion this repository does not yet have.

## Finding 687 — a formatted title is the call that wrote it, and its clock is that call's

**The claim.** `testOffset` resolved a test's position by matching the printed title to a literal
call. `it.each([...])('rejects %s', ...)` prints an instance the source never spells, so the call
could not be found and `budgetInForce` fell back to the file's first suite and then its largest
number. On a file whose first suite states 40 000 and whose formatted test lives in a second
suite stating 10 000, the reader reported 40 000 -- four times the clock deciding the verdict,
the false-green direction this corpus refuses. `O-144` was left open twice over this: the two
named answers were pairing the nth call with the nth printed name (a guess a filtered table
breaks) and requiring a suite declaration (which a test stating its own timeout makes needless).

**The repair.** Every case an `each` expands is written at the one call holding the template, so
matching an instance back to that call is exact. `formattedTitlePattern` turns the template's verbs
(`%s`, `%d`, `%i`, `%f`, `%j`, `%o`, `%O`, `%#`, `$property`; `%%` literal; a stray `%` literal) into
a suffix matcher whose literal parts must agree byte for byte. `locateTest` returns the matched
call's position together with the span it matched, and the ancestor chain is cut by that span --
not by the template's length, which is why an instance with spaces resolves. A spelled chain that
disagrees vetoes the unique-candidate fallback. `budgetInForce` then reads the own timeout, the
innermost suite and the file default by the located call's position (`testBudgetAt`), so a
formatted test stating 120 000 on itself keeps it over its suite's 10 000.

**Falsification.** Five real cases in `timeout-budget.test.ts`: both instances of one `each` call
resolve to the second suite's 10 000 rather than the first suite's 40 000; several verbs and a
`$property` inside one template; a formatted test's own timeout over its suite; an instance with a
spelled-but-different ancestor chain refused; and a literal `100%` left exact. The largest-number
arm is not deleted: it is re-pinned against a title no call spells at all. No mock, no new fixture
file; the suite was red on the first implementation and green after the span-based repair.

**What is not claimed.** That every formatted title is located. An instance whose template's
literal words disagree, or whose spelled chain names a different suite, stays unplaced and the
gate still prints its fallback as a guess. No test in this tree states a timeout on a formatted
`it.each` call, so the own-timeout-by-position arm is proved on a fixture, not reported as a
corpus reading.

## Finding 688 — a declared survivor that turns red is caught, and the count must say so

`gate-tests-battery.py` printed `redundant` as `len(EXPECTED_SURVIVORS)`, the size of a declaration, beside six
counts that are tallied while rows are decided. The two agree only while every declared survivor survives. A row in
`EXPECTED_SURVIVORS` declares no witness, and `attribute` returns CAUGHT for an empty witness whenever the suite goes
red -- so the day the guard behind a "redundant" injection starts to hold, that row earns CAUGHT, `caught` rises by
one, and `redundant` stays at the declaration size. The report then claims one more verdict than there are
injections and counts the same row under two names. Driving the real `_measure` over one declared-survivor row whose
run goes red reproduced it: the row was CAUGHT, `caught=1`, `redundant=1`, and the seven verdict counts summed to 2
for one injection.

**Claim.** A verdict count is tallied on the verdict path, not read from a table that happens to have the same length
on an ordinary day. This is finding 685's "a number whose subject is a different population" one layer out: the
declaration is a statement about what the tree intends, the count is a statement about what the run observed, and
putting both in one summary with one unit is what let them disagree in silence.

**Repair.** `redundant` is initialised with the other six counters and incremented only on the REDUNDANT path; the
summary field and the printed line read that counter. The field now obeys the same invariant as its neighbours -- the
verdicts partition the injections -- and a declared survivor that turns red is reported once, as CAUGHT.

**Falsification.** `gate-test-battery-redundant.test.ts` drives the shipped `_measure` over a scratch gate whose
mutation the stub runner answers red (vitest invoking the battery invokes vitest, so only the child is a stand-in).
Four assertions: the row is judged CAUGHT; `redundant` is 0, not the declaration size 1; the seven verdict counts sum
to the one row; the printed line says "0 redundant (expected)". On the shipped code three of them were red
(`redundant=1`, sum=2, line said "1 redundant"); after the repair all four pass. The other seven battery test files
(81 tests) stayed green.

**What is not claimed.** That every declared survivor will be caught, nor that the count ever disagrees on today's
tree -- the shipped `EXPECTED_SURVIVORS` holds one row that does survive. The defect was found by reading the summary
against `attribute`, not by a red CI run; the test exercises the disagreement on a driven row. A cosmetic extra `)`
in `verify_expectations`'s non-writing line was observed but left unchanged here, because this round repairs only
what a failing test holds down.

## Finding 689 — a failed-publish test aimed at a network the suite does not own

**The claim.** `publish-battery-report.test.ts::a publish that was attempted and failed exits non-zero` passed a
fake token to the live `api.github.com` and asserted a fast 403. The assertion is about the script -- an attempted
and failed publish exits 1 and reports a broken channel -- but the failure it asserted was borrowed from an endpoint
outside the tree. On CI that endpoint answers 403; in this sandbox it is intercepted and answers **502 after 30 s**.
Since `retryable(status) = status >= 500`, a 502 is retryable, so the script consumed all four attempts (4 x 30 s
plus backoff), outlived the child's 60 s budget, and the test died as a stall (`expected null to be 1`) before its
assertion. `stall-watch` added a 45 s budget refusal and vitest reported an unhandled `onTaskUpdate` timeout. Two
independent runs reproduced it: a clean baseline (1 failed / 7,218) and the isolated file. This is a verdict about
an environment, not about the script, and the discipline refuses to call it flaky and move on.

**The repair.** The test drives the shipped script through the loopback stand-in already used by the other seven
publish scenarios: `serve` answers a real 403 over the real HTTP stack via `RCA_BENCH_PUBLISH_API`, and `runAsync`
lets the in-process server answer instead of blocking the event loop. No mocking library, no new fixture, and the
script is untouched -- retrying 5xx is finding 87's design, and a 502 is a genuine retryable answer. A fourth
assertion pins that a 4xx produces exactly one `/git/blobs` write, so retrying a considered answer is itself caught.
The `NETWORK_TIMEOUT_MS` docstring keeps its 60 s spawn budget and throttle measurement but no longer claims two
live-endpoint tests.

**Falsification.** On the shipped tree the test failed at 60 s twice with `status=null`; after the repair the file
passes **13/13 in 1.2 s**. The cascade was traced to its cause: editing the test grew it by 24 lines, so
`check-repository-table` refused the `Test lines` row, which made `check-unit-nouns` refuse to census a red gate.
Re-deriving the table to **125,145 core** clears both. The new assertion is sensitive: restoring a retry on 403
would push the `/git/blobs` count to 2 and turn it red.

**What is not claimed.** That the script's retry logic was wrong -- it was not, and 502 is a legitimate retryable
answer. That the endpoint was down -- it answered, with a status this tree deliberately retries. That any product
behaviour changed -- only a test's source of failure moved inside the tree. The cosmetic extra `)` in
`verify_expectations` remains recorded and unchanged.

## Finding 690 — a status line's extra `)` was hidden by a substring assertion

**The claim.** `gate-tests-battery.py::verify_expectations` printed its status as a count whose parenthesis was
already closed, then appended `")"` again in the non-writing branch: the CLI emitted
`aim OK (65 injection(s) aimed at a recorded test))`. Findings 688 and 689 recorded this cosmetic `)` and left it
unchanged because no failing test held it down. That was the defect: the test asserted the line with
`toContain('...recorded test)')`, and a prefix is satisfied by the shorter prefix of a string with one extra
character. A green assertion was reading less than the line it claimed to own, so the stray character survived
two rounds that believed the line was pinned.

**The repair.** TDD, red first: the assertion was sharpened to collect every line beginning
`gate-tests-battery: aim ` and compare the whole array to one exact string. On the shipped script it failed. The
printer's non-writing branch was changed from `")"` to `""`; the writing branch was left alone because no test
pins its tail. The assertion passed and the CLI now prints one closing parenthesis. Only the string and the
assertion moved -- no verdict, count, file or fixture.

**Falsification.** Red observed before the edit (`expected [Array(1)] to deeply equal [Array(1)]`), green after,
and the raw CLI line read with `cat -A` at both ends: `test)))$` became `test)$`. Reintroducing the `else ")"`
turns the assertion red, so it is sensitive in the direction that matters. Growing the test made
`check-repository-table` refuse `Test lines`, cascading into `check-unit-nouns`; re-deriving the table to
**125,154 core** clears both. The open-list pin moved with the new round: 264 -> 265 rounds, 21 -> 22 wrote none,
records held at 269.

**What is not claimed.** That any verdict or count changed -- the string only fixes how the status line is
spelled. That the writing-mode tail was verified -- it was not, and was deliberately left alone. The defect was
found by reading the assertion against the line it claimed to pin, and the red was manufactured by sharpening the
assertion first, then repaired.

## Finding 691 — a four-character separator trimmed as if it were two

**The claim.** `audit-citations.mjs::sentenceAt` cuts the context at the last of `'. '`, `'; '` and `' -- '` with
`line.slice(start + 1)` -- an advance of one character that fits none of them. For the two-character separators the
trailing space hid the short cut after `.trim()`; for the four-character `' -- '` it left a `-- ` prefix, so a
citation in `A lead-in -- finding 170 names the guard. A tail.` quoted `-- finding 170 names the guard`: prose the
line never had, pasted into the diagnostic a reader opens to repair the citation. The docstring promises a trimmed
sentence; the shipped code kept the mark that ended the previous one. The context test drove only `'. '`, so the
fourth-character arm was reached by neither the shipped corpus nor a fixture.

**The repair.** TDD, red first: a new test drives all three separators through `citationsIn` and asserts the same
clean context; on the shipped module it failed on `' -- '` alone. The repair records each separator with its own
length, reduces for the last position, and advances by that winner's length -- two for `'. '`/`'; '`, four for
`' -- '`. No citation rule, heading rule or verdict changed; only the trim cursor.

**Falsification.** Red before the edit, green after, and all three separators read back to an identical context
`finding 170 names the guard`. The two-character cases were green before too -- the defect lived in the untested
arm. Growing the test made `check-repository-table` refuse `Test lines`, cascading into `check-unit-nouns`;
re-deriving the table to **125,165 core** clears both. The open-list pin moved with the new round: one more round
that closed nothing, 265 -> 266 rounds and 22 -> 23 wrote none.

**What is not claimed.** That the citation or heading rules changed -- neither did. That the shipped corpus
currently emits a dirty context -- the `' -- '` form lives in source comments this module reads only when citation
prose uses it, and the defect was latent in the untested arm. This is the first round since v3.164 to add a test
rather than sharpen one: core 7,218 -> 7,219, repo 7,405 -> 7,406.

## Finding 692 — one function held two definitions of a sentence boundary

**The claim.** `audit-citations.mjs::sentenceAt` cut the *start* of a citation's context at the last of three
separators (`. `, `; `, ` -- `, each advanced by its own width since finding 691), but cut the *end* with
`/[.;]\s/` -- a rule that knows only two of the three. A citation followed by ` -- ` therefore kept the clause
after the dash in its diagnostic context: `finding 170 names the guard -- a trailing clause. A tail.` quoted
`finding 170 names the guard -- a trailing clause`, a span the module itself treats as two sentences. With two
citations on one line the first one's context absorbed the second one's claim. The defect was latent in the
shipped corpus rather than absent from it: **114** contexts across the published docs carried a trailing
` -- ` clause, and none of them failed a rule because the context field is diagnostic prose, not a verdict.

**The repair.** TDD, red first: a new test drives one citation followed by an em-dash and two citations on one
line, asserting each context ends at the dash; on the shipped module it failed
(`expected '...guard -- a trai…' to be '...guard'`). The three separators were lifted into one `SEPARATORS` table
carrying their widths, and both cursor ends now read it -> the start advances by the winner's width, the end cuts
before the earliest following separator. No citation rule, heading rule or verdict changed; only the context
cursor, and the two previously duplicated separator spellings became one.

**Falsification.** Red before the edit, green after (10/10 in the file). Re-deriving the whole corpus by the old
and new algorithms changed exactly **114** contexts, every one explained by an em-dash; zero lines carry a `.`
or `;` followed by a tab, so the two-character separators' behavior is byte-identical, and zero end-cut changes
are unexplained by an em-dash. The new test's second case pins the direction that matters -- without the fix the
first citation quotes the second's claim. Growing the test moved `Test lines` to **125,182 core**, cascading into
`check-unit-nouns`; re-deriving the table clears both. The open-list pin moved with the new round: one more round
that closed nothing, 266 -> 267 rounds and 23 -> 24 wrote none.

**What is not claimed.** That a citation's number, location or dangling verdict changed -- none did, and
`check-citations` stayed green on the shipped corpus before and after. That the em-dash is a true sentence
boundary in prose -- this module defined it as one on the start side since finding 691, and the repair makes the
end side agree with that definition rather than deciding the grammar. That any shipped diagnostic was wrong in a
way a reader acted on -- the leaked clause was prose the reader could still understand; the defect is that the
field quoted a span the module's own rule calls a different sentence.

## Finding 693 — a promised refusal had no writer, so a too-long header was truncated

**The claim.** `check-aggregate-tables.mjs::firstRecord(path, problems)` reads one 64 KiB window of a
case's `logs.csv` and parses the first row out of it. Its own docstring promises that a header longer
than the window is *"a refusal rather than a truncation, because a truncated header would report the
wrong set of columns and the sentence that followed would be about the wrong file"* (finding 533's
reason for the window in the first place). The caller passed a `headerProblems` array to receive that
refusal. Neither side was wired: `firstRecord` never inspected the window boundary and never wrote to
`problems`, and the caller read `headerProblems` nowhere. `iterateCsvRows` treats an unterminated tail
as a row, so a header whose first line exceeds 64 KiB was returned as a fabricated column set whose
last name was a truncated slice. On a probe with a 70 KiB final column name the window yielded one row
of seven cells, the last 65 474 characters long -- a fragment of the real name -- and the gate then
reported a column disagreement about a header it had only half seen, instead of refusing it.

**The repair.** TDD, red first: a new test builds a case whose `logs.csv` header puts the two required
position columns inside the window and then runs one column name past 64 KiB, and asserts the gate
says `refused --` and names the window, and never reaches the column-rule sentence. On the shipped
module it failed with the column-disagreement verdict. `firstRecord` now checks whether the window
filled with no line break and, when it did, writes a `{ reason: 'header-too-long', why }` into
`problems` and returns no row; the caller turns that into a refusal before any column check. The
second call site, which reads the published `logts.csv` header and passes no `problems`, keeps its
own refusal: the default array absorbs the reason and the empty column list still trips
`unreadable-logts-header`. No reduction rule, column rule or verdict changed -- only whether a header
the reader could not fully see is allowed to reach them.

**Falsification.** Red before the edit, green after (30/30 in the file). The defect was demonstrated
directly before the test was written: the 70 KiB header produced a 65 474-character fragment cell,
and the gate's actual output named a column rule it should never have reached. Adding a line-number
shift of +17 to the script moved two entries in `golden-master/gate-sites.json` (781 -> 798, 793 ->
810); re-deriving the inventory changed only those two coordinates. The same shift moved the two
witness keys in `golden-master/sensitivity-costs.json`, which are keyed by site line; re-keying them
to 798 and 810 left the claim text and the measured timings untouched. Growing the test moved `Test
lines` from 125,182 to 125,207 core, cascading into `check-unit-nouns`; re-deriving the table clears
both. The open-list pin moved with the new round: one more round that closed nothing, 267 -> 268
rounds and 24 -> 25 wrote none.

**What is not claimed.** That the 64 KiB window is new -- it has been there since finding 533 and is
unchanged. That any corpus case shipped a header this long: the 271 directory corpus has ordinary
headers and this is a latent guard on a hand-built case. That the reduction or column rules changed:
they did not, and `check-aggregate-tables` was green on the corpus before and after. That the second
`firstRecord` call site now reports a different reason: it still refuses with
`unreadable-logts-header`, only via the empty-list path rather than a named reason.

## Finding 694 — the gate that decides the order emits the opposite of its own sentence

**The claim.** `check-acceptance-shape.mjs`'s docstring says *"This file only decides the order: a
clause with no address is reported before one with no round, because the address is the half that makes
a judgement checkable"*, and `scripts/acceptance-shape.mjs` lists "a clause that names no address" as
rule 1 and "a clause whose heading names no round" as rule 2. But `acceptance-shape.mjs::clauseErrors`
pushed the `names no round` error first and the `names no address` error second for each clause. A clause
that owes both and has neither therefore emitted the date complaint before the checkability complaint --
the reverse of the order both files document. Driving `clauseErrors` on a clause titled "A rule with no
date and no case" and a body with no address returned `names no round` at index 0 and `names no address`
at index 1. Each error was individually correct and covered by a separate test; only the pair, in one
clause, exposed the inversion.

**The repair.** TDD, red first: a new test drives one clause naming neither an address nor a round and
asserts the address error is element 0 and the round error element 1. On the shipped module it failed with
the round error in position 0. `clauseErrors` now checks the address first and the round second, with each
error's text byte-for-byte unchanged; a comment records why the address heads the list. No rule, threshold
or error text changed -- only the sequence in which two existing errors are emitted for a clause that owes
both.

**Falsification.** Red before the edit, green after (23/23 in the file). The inversion was demonstrated
directly before the test was written. `acceptance-shape.mjs` is a data module, not a spawns-bearing gate,
so `derive-gate-sites.mjs --check` still reports the same 156 sites across 69 scripts and no coordinate in
`golden-master/gate-sites.json` moved. Growing the test moved `Test lines` from 125,207 to 125,220 core
and `Tests` from 7,221 to 7,222, cascading into `check-unit-nouns` and `check-repository-table`;
re-deriving the table and the counts clears both. The open-list pin moved with the new round: one more
round that closed nothing, 268 -> 269 rounds and 25 -> 26 wrote none.

**What is not claimed.** That either error's text changed -- neither did. That the address or round rules
changed -- they did not, and `check-acceptance-shape` was green on the shipped file before and after.
That a shipped clause owes both -- none does; this is a latent order defect on a hand-built case. That any
throw site or gate site moved -- the data module is imported, not spawned, and the inventory is unchanged.

## Finding 695 — two four-number groups are not two packages

**The claim.** `progress-volumes.mjs` says the newest round's `| coverage |` row must report four
numbers for `core` and four for `cli`, because that is the table `pnpm test:coverage` prints.
`readVolumes` counted four-number groups and accepted the row when `quads >= 2`. A row printing
`core` twice -- two groups, one package -- passed (driving it returned an empty error list), and so
did a `core` group carrying eight dimensions while `cli` was present. The labels are what make the
row a claim about two packages, and no line read them.

**The repair.** TDD, red first: three new cases in `progress-volumes.test.ts`. Two drive invalid
rows (two `core` groups with no `cli`; a `core` group holding two quads plus a `cli` quad) and
expect the refusal sentence; both were green (no error) on the shipped module. The third drives the
bare-label spelling the shipped log writes and expects acceptance. `coverageComplete(cell)` now
reads labelled claims: each of `core` and `cli` must appear once followed by a four-number group,
the cell must hold exactly two groups, and no stray group may sit outside the labels.

**Falsification.** Red before the edit (2 failed of 56), green after (56/56). The real log still
passes: `check-progress-volumes` reads its newest row as four dimensions per package, and its
`### Readings` row keeps the same meaning. `progress-volumes.mjs` is a data module, not a
spawns-bearing gate, so `derive-gate-sites --check` reports the same 156 sites. Growing the test
file moved `Test lines` from 125,220 to 125,261 core and `Tests` from 7,222 to 7,225; re-deriving
the table and the counts clears both. The open-list pin moved with the new round: 270 rounds,
27 wrote none.

**What is not claimed.** That the four numeric thresholds changed (they did not), that historical
rounds were rewritten (none were -- the rule still judges only the round that can still be written),
or that any gate site moved (the data module is imported, not spawned).

## Finding 696 — a margin in bytes is a claim about the machine's free space

**The claim.** Three cases under `fetch-official.test.ts · the destination` build their fixture
from the free space they measure at the destination plus one gigabyte: an archive whose central
directory declares an extraction one gigabyte larger than what is free, a registry that declares an
archive that large, and a pair of entries that fit one at a time. `freeBytesAt` inside the child
reads the same `statfs` fields a process start later, and between the two readings nothing holds
the number still -- it belongs to the filesystem, not to the test.

**The observation.** On a run where two copies of the suite shared the filesystem,
`refuses an extraction the destination cannot hold` returned status 4 (the room check passed and
`unzip` failed) and `refuses before the transfer when the archive alone cannot fit` returned status
1 (the check passed and the download failed), against the asserted 3; the same file alone passed
43 of 43. Both are the margin crossed in the same direction -- free space had grown past the
requirement before the child compared. A sampler reading `statfs` at `/tmp` every 50 ms for the
length of one suite run measured a swing of 9,314,144,256 bytes (8.7 GiB), because the workers
write and delete their corpora while these checks run, so the margin is crossable by a single
suite too.

**The repair.** The requirement is a multiple of the supply the fixture measured
(`SUPPLY_MULTIPLE = 2`), and the summing case declares three quarters of free per entry, so each
entry fits alone while the pair declares one and a half times what was free. A multiple cannot be
crossed by free space growing between two readings, and the fixture is the same on a 1 GiB
filesystem as on a 100 GiB one, where a fixed margin was a wide refusal in one place and a coin
toss in the other.

**Falsification.** Red in the recorded run (statuses 4 and 1 against 3; log held), green on its
own before and after the edit (43 of 43), and the multiplier holds under the 8.7 GiB swing the
sampler measured -- a swing of that size leaves a 2x requirement untouched and crossed the +1 GiB
one. The tests' other assertions are unchanged: the message still names the requirement the
archive or the registry declared and the directory, and the "sums every entry" case still asserts
the summed requirement in the child's own words.

**What is not claimed.** That the script's comparison changed (it did not -- `needBytes <= freeBytes`
is still the rule), or that free space was frozen for the test (it was not, and cannot be): the
fixture was moved away from a quantity only the machine owns.

## Finding 697 — a patience a timer cannot hold is an abort at once

**The claim.** `requestSignal` refuses a value that *"cannot be a patience -- zero, negative, NaN or
infinity -- rather than building a signal that aborts instantly and turns a healthy request into a
false red"*, and the registry forwards a caller's `timeoutMs` to every adapter unchanged.
`AbortSignal.timeout` is a timer underneath, and Node does not refuse a delay above 2^31 - 1 ms:
it prints `TimeoutOverflowWarning: ... does not fit into a 32-bit signed integer. Timeout duration
was set to 1.` and the signal fires within the millisecond. A stated 3 000 000 000 ms -- a value an
operator can write, and one the function accepted -- became a 1 ms abort: every request through
that provider failed instantly and said it was a timeout.

**The second half.** Because the registry built a provider without asking, the same defect was paid
per sample. `scripts/derive-fault-golden.mjs` with `RCA_BENCH_LLM_TIMEOUT_MS=abc` (Number -> NaN)
resolved the provider, read the dataset, built the provider with the value, ran all 34 samples,
caught the throw from `requestSignal` before any request left, recorded a `transportError` on each,
wrote a predictions artefact and exited **2** -- *the model answered badly* -- where its own
exit-code contract says **1**, *the run could not start*. Nothing was asked and the artefact said
34 answers were unusable.

**The repair.** One reader states the rule: `patienceRefusal(timeoutMs)` returns the sentence why a
value is not a patience, or `null`. `requestSignal` throws that sentence and the registry returns it
from `createLlmProvider` as `{ok: false, error}`, so a value the wire would refuse cannot be
accepted at construction. `MAX_TIMER_MS` (2^31 - 1) names the bound and its reason. The adapter
signal is unchanged for a value that fits.

**Falsification.** Red first, at both levels. `requestSignal(2 ** 31)`, `requestSignal(3e9)` and
`requestSignal(Number.MAX_SAFE_INTEGER)` returned a signal; the registry built every provider for
`NaN`, `0`, `-5`, infinity and `2 ** 31`; the script returned status **2** and wrote the artefact.
After the repair: 13 of 13 in `llm-timeout.test.ts` (two new cases there and two in a registry
section), 38 of 38 in `fault-extraction-scripts.test.ts` (two new script cases, the invalid value
exiting 1 with the sentence and writing no file), and the largest delay a timer holds is accepted
and does not fire at once. The two new names are module-level exports rather than additions to the
package's index, and `export-surface-enumerated` required both in its `TESTED` list -- which moved
`Test lines` by two more, to 125,354.

**What is not claimed.** That a default patience exists (none does -- no slow-but-valid completion
has been measured for one, `O-149`), that a request is sent for a refused value (it is not), or
that the timer's range is this repository's number (it is the platform's, and the test states it as
such rather than through an export of ours).

## Finding 698 — a backoff that is not a wait is a retry with no pause

**The claim.** Two retry loops pause by a number an operator may state:
`scripts/read-remote-index.mjs` sleeps `BACKOFF_MS * (attempt + 1)` after a 429 or 5xx, and
`scripts/fetch-official.mjs` sleeps `2 ** attempt * 1000 * BACKOFF` after a failed attempt. Both
read the setting with `Number(process.env[...])` and hand the result straight to `setTimeout`, and
neither reads it again.

**The observation.** `setTimeout` does not refuse a delay it cannot wait for. Measured on this
machine: `NaN` -> 1.5 ms, `-2000` -> 1.4 ms, `Infinity` and `2**31` -> 1.9 ms with
`TimeoutOverflowWarning: ... does not fit into a 32-bit signed integer. Timeout duration was set to
1.` The retry loop therefore retires at once while its log says it waited: `RCA_BENCH_INDEX_BACKOFF=abc`
against a host answering 429 once returned **0** (the retry succeeded immediately) where the new
test expects **3**, and `RCA_BENCH_FETCH_BACKOFF=abc` downloaded where the new test expects the
run to be refused before any request. `Number('')` is `0`, so an empty setting silently means *no
wait at all*; and a value that fits a timer alone can still overflow once the loop multiplies it
(`1073741824 * 2`), which is why the bound is on the longest wait the loop states, not on a timer
alone.

**The repair.** One reader, `scripts/retry-wait.mjs::waitRefusal(name, raw, worstFactor)`: the
setting must be a non-negative number written as digits (zero is allowed -- the suite states it to
skip a wait) and `value * worstFactor` must fit `MAX_TIMER_MS = 2 ** 31 - 1`. Both scripts call
it before their first request and refuse with the sentence, naming the setting, the value and the
bound: `read-remote-index.mjs` exits **3** with the longest wait at `2x` the setting
(`MAX_ATTEMPTS - 1`; 1073741823 is the largest accepted), `fetch-official.mjs` exits **1** with the
longest wait at `2000x` (`2 ** (MAX_ATTEMPTS - 2) * 1000`; 1073741 is the largest accepted). The
sleep sites are unchanged.

**Falsification.** Red first in both files: `refuses a backoff that is not a wait` failed for `abc`
with status **0** where **3** and **1** are asserted and the host had been asked (`hits` rose). Green
after: 13 of 13 in `read-remote-index.test.ts` (the spawn cases plus three direct cases on the
reader), 45 of 45 in `fetch-official.test.ts`, including the boundary accepting the largest value
and the overflow `1073742` refused. `scripts-are-classified` required the new data module registered,
and `derive-gate-sites` re-derived the table with line shifts only (156 sites, same conditions,
same proofs); the four `fetch-official.mjs` and one `read-remote-index.mjs` site keys in
`golden-master/sensitivity-costs.json` moved with those lines (its own test failed on the stale keys
until they did -- the table is keyed by `file:line`).

**What is not claimed.** That the defaults changed (they did not -- 2000 ms and 1 s), that a
sleep site changed (none did), or that the timer's range is this repository's number (it is the
platform's, stated as such in `MAX_TIMER_MS`).

## Finding 699 — a flag that states a count is not whatever `Number` makes of it

**The claim.** Two gate scripts read a number an operator states with `Number(...)`
and trust whatever comes out. `scripts/check-official.mjs` read `--heap-budget` as
`Number(argValue('--heap-budget') ?? '') || heapLimitMb`, and
`scripts/verify-reader-against-backend.mjs` read `--timeout` and `--gone-timeout` as
`Number(argValue(...) ?? default)`; its `argValue` also returned `process.argv[at + 1]`
without checking it.

**The observation.** `Number('abc')` is `NaN`, and `NaN || heapLimitMb` is the
runner's own heap limit, so `--heap-budget abc` and `--heap-budget 0` both silently
used the limit while the heap line printed without `(declared by --heap-budget)` --
the operator's number was dropped with no sentence. `-5` and `Infinity` are truthy and
were accepted as a budget: the share became negative or zero, so `share >= 0.9` never
fired and the run continued past the case that was supposed to stop it, while the log
said `-5 MB budget (declared by --heap-budget)`. The suffix itself was decided by
equality, so a budget that happened to equal the limit was printed as if no flag had
been passed. On the reader, `--timeout abc` became `NaN`, `Date.now() + NaN` was
`NaN`, every wait loop ended at once, and the gate reported
`nothing answered http://127.0.0.1:<port>/-/ready within NaN ms across three ports
(no answer at all)` -- a flag value reported as a server that never answered.
`Infinity` made the same wait unbounded. `--prometheus --timeout 1000` handed
`--timeout` to the path check and failed with `no prometheus binary was found`;
a trailing `--timeout` returned `undefined` and the default won silently.

**The repair.** One reader states the rule: `scripts/count-flag.mjs::countRefusal(flag,
raw, unit)` returns the sentence refusing a value that is not a positive whole number
written as digits, or `null` when it is. `0`, negatives, fractions, exponents,
hexadecimals, `Infinity`, `NaN`, the empty string and values beyond
`Number.MAX_SAFE_INTEGER` are all refused with the flag, the unit and the value.
Both scripts' `argValue` accept an optional `check` and refuse a missing value or an
unreadable one at the same exit; `--timeout` and `--gone-timeout` are read once at
the top, before the binary is looked for or a server is started, and `--heap-budget`
is refused before any case is scored. The heap line's suffix now follows whether the
flag was passed, and the two dead `heapBudgetMb === 0` branches are gone because a
zero budget can no longer exist.

**Falsification.** Red first, at both scripts: 4 failed of 87. The new cases failed
with status `0` and a `NaN ms` sentence where 1 and the refusal sentence were
asserted, and `--prometheus` with no value read as a missing binary rather than
`requires a value`. After the repair: 74 of 74 in `check-official-roundtrip.test.ts`
(two spawn cases plus two direct cases on the reader), 13 of 13 in
`reader-against-backend.test.ts` (two spawn cases). The new data module is registered
for `scripts-are-classified`; `derive-gate-sites` moved 176/156 to 177/157 (one exit
in the reader's `argValue`; the check-official `argValue` site kept its count and
widened its condition), the two changed site annotations were re-added, and the
sensitivity table gained one witness (262 to 263) with the affected site keys
re-pointed. `--heap-budget 9007199254740991` and a declared budget equal to the
limit are accepted.

**What is not claimed.** That the default budgets changed (they did not -- 30 s and
10 s), that the heap refusal threshold changed (none did -- 0.9), or that a valid
budget or timeout behaves differently (it does not).

## Finding 700 — a recorded day moves the bound and the ceiling together

**The claim.** The CI recording was taken from run `46018087375` and not re-read when a
newer green run landed. `R10` divides a step bound by the slowest day the recording
holds, and `R13` holds a ceiling to the bounds it contains plus its prefix allowance.

**The observation.** Recording run `51257098759` (the green run of `b7bfebb`, 10 of 10
jobs) added a **69th** reading and made `check-ci-budget` refuse:
`Fetch-official retry battery (no survivors)` was bounded at 4 min, and the new day
measured **135 s**, which is more than half of 240 s, so a day in the state it was read
in was refused for being slow rather than for hanging. Raising the step to 5 min then
refused the ceiling: `sensitivity` bounded at 53 min could not hold bounds summing to
50 min in 7 steps plus the 3-minute prefix allowance -- a day spending them reaches the
ceiling with every step still inside its own bound, so the verdict would name the job
rather than the step. At the same time `ci-budget.test.ts` failed 2 of 251 and
`gate-steps.test.ts` still expected `sensitivity 53m across 7 step(s)`. The added
reading also became the twentieth that prices every command the lane table divides,
so `lane-drift.test.ts` failed `expected 20 to be 19`.

**The repair.** The recording now holds run `51257098759` (history 69 readings, newest
run 51257098759). The step bound moved 4 -> 5 min, the job ceiling moved 53 -> 54 min,
and the workflow states both movements beside the step. The two `gate-steps` assertions
follow the plan's own number.

**Falsification.** With the new recording and the old workflow, `check-ci-budget`
refused the 4-minute step and 2 of 251 in `ci-budget.test.ts` failed; with the step at
5 min it refused the 53-minute ceiling; with both moved, the gate printed
`check-ci-budget: OK` and both files passed (**251** and **178** tests). `docs:check`
is green with the recording, and the ledger gained a row naming the recorded run.

**What is not claimed.** That any other bound moved (none did), that the rule changed
(no -- `R10` and `R13` are the rules that refused), or that the workflow on the recorded
commit already had the wider bound (it did not; the new bound governs the next run).

## Finding 701 — an ingest timeout is a timer before it is a wait

**The claim.** The six ingest pullers passed `options.timeoutMs` straight to
`AbortSignal.timeout` (Prometheus, Loki, Jaeger, Elasticsearch, Kubernetes) or
`setTimeout` (ClickHouse), and the CLI read `--timeout-ms` as any positive safe
integer. No layer asked whether the number could be a timer.

**The observation.** Node does not refuse a delay above `2^31 - 1`: it prints
`TimeoutOverflowWarning ... Timeout duration was set to 1` and fires within the
millisecond. `pullPrometheusMetrics({ timeoutMs: 3_000_000_000 })` therefore aborted
at once and reported a hanging server as one that did not answer within
3 000 000 000 ms -- the stated wait turned into an instant failure reported as if
honoured. `0`, a negative number, `NaN`, `Infinity` and `2 ** 31` behaved as the
same class: some were refused by the runtime with a range error, some aborted
immediately. `rca ingest pull --backend prometheus --timeout-ms 3000000000` parsed
successfully, reached the fetch, and failed with the misleading sentence. The same
shape held in every one of the six backends, including ClickHouse's `setTimeout`;
a direct caller had no CLI in front of it at all.

**The repair.** `packages/core/src/util/time.ts` now states the rule once:
`MAX_TIMER_MS = 2 ** 31 - 1` and `timerRefusal(subject, timeoutMs)`, which refuses a
non-finite or non-positive number as *a positive finite number of milliseconds* and
a number above the bound as *must fit a timer: at most 2147483647 ms*, naming the
subject in both. Every puller calls it before building a URL, request or timer;
the LLM's `patienceRefusal` delegates to it so LLM patience and ingest waits share
one rule. The CLI's `--timeout-ms` is read with the same upper bound, so the flag
is refused at parse rather than after a command has begun.

**Falsification.** Red first: 7 failed of 67 -- six backends returned the old
timeout or range error for `0`, `-5`, `NaN`, `Infinity` and `2 ** 31`, and the CLI
accepted `--timeout-ms 2147483648`. After the repair: 6 of 6 backends refuse every
value in the table with no request reaching the server, the shared helper accepts
`1` and `MAX_TIMER_MS` and names the subject in both refusals, and the CLI refuses
the boundary above the timer on all six backends. `docs:check` and `test:coverage`
are green; the new test file is the 269th core test file.

**What is not claimed.** That a valid timeout behaves differently (it does not --
`MAX_TIMER_MS` is accepted and smaller valid values still bound the fetch), that
the defaults changed (they did not), or that the CLI and core use one spelling of
the refusal sentence (they do not: the parser states its flag range, the puller
states the runtime bound).

## Finding 702 — the gate history had no reader across runs, so M4's dashboard was zero

The gate surface answered two questions and neither was "how is the dataset
doing over time". `rca-bench gate` printed one `QualityGateReport` per bundle and
`rca-bench report` rendered that one report; nothing aggregated reports across
runs, ranked the causes that held cases back, or let a reader drill from a pass
rate to the rejected field. The V3 workbench (`M4`, M28 `ui/dashboard`) had no
implementation at all, which is what the milestone table reported as 0%.

The defect is not a wrong number -- there was no number. It is the same shape
the open list already names for other instruments: the data existed, the
population existed, and no reader joined them.

**The repair.** `packages/core/src/report/dashboard.ts` adds a pure summary and
renderer. `summarizeGateReports(reports, topN)` groups records by `gateRunId`,
orders runs by `runAt` (ties by run id), counts admitted / quarantined /
rejected, computes each run's admitted share, aggregates distinct
`gateId`+`code` causes ranked by affected reports, and flattens every
non-admitted report into a drill-down with gate, code, optional field path and
message. `parseGateHistory` validates a decoded history file as an array of the
report shape `gate` already emits, refusing a malformed one with the path of the
first offending field. `renderGateDashboard` returns a self-contained HTML page
with the pass-rate table, the top-N reasons (and the number hidden beyond the
cap), and the blocked cases; every report-supplied string is escaped. The CLI
gains `rca-bench dashboard --input <history.json> [--title] [--top] [--output]`
with `--top` bounded to `1..100` through the same decimal-integer reader as the
other count flags.

**Falsification.** Red first: the new `gate-dashboard.test.ts` could not import
the module before it existed, then 1 of 16 failed on a wrong expected pass rate
(1 of 2 reports admitted is 50.0%, not 33.3%). After the repair the summary
tests hold the empty history, run ordering, tie-breaking, cause ranking with
deduplication within one report, the top-N cut and the hidden count, the blocked
row with no violation, and three refusals (`topN` 0 or fractional, one run with
two clocks, a non-ISO `runAt`). The render tests hold all three explicit empty
states, the escape of title / run / case / code / path / message, and the
truncation sentence. The CLI tests hold parsing, the `--top` refusal range, the
end-to-end stdout page, `--output` with `--title` and `--top`, and a refused
history that writes nothing. `docs:check` and coverage are green; the new test
file is the 270th core test file.

**What is not claimed.** This is V3 only, not V1 or V2; the dashboard reads
reports a caller recorded, so its trend is only as wide as that history; a
report is the unit of a pass rate, so per-case rates require per-case reports;
and the renderer is a static page, with no server or scheduled collection.

## Finding 703 — the V1 mapping workbench was three readers that did not exist

Cold-start rules reach a reviewer as a proposal under H1. Reviewing them needs
three answers: which rules differ between two versions, what those rules do to
a sample of real rows, and which proposals can be approved in one batch. None
was reachable. `transformBatch` ran rules over records but did not compare two
rule sets; `proposal.ts` decided one proposal at a time; nothing rendered either
as a page. The V1 workbench (`M26 ui/mapping`) was therefore 0% like V3 was.

**The repair.** `packages/core/src/report/mapping.ts` adds a pure diff
(`diffRuleSets`), a preview (`previewSamples`), a batch decision
(`batchApproveProposals`) and a renderer (`renderMappingWorkbench`).

- The diff matches rules by id, because id is what quarantine records and field
  provenance key on. A set with a duplicate id or an empty id is refused rather
  than letting one rule shadow another. Changed rules list each differing field
  with the JSON text of its before and after value, compared by value so object
  key order is never a change; an absent field is `null`.
- The preview calls `transformBatch` rather than a look-alike loop: a preview
  that disagreed with the engine would be a second implementation of the rules.
  Ids, misses and duplicate ids are carried through unchanged; transformed rows
  are listed first, quarantined rows after with rule id, code and message.
- Batch approval reuses the proposal state machine. A proposal failing the
  regression anchor or already decided is skipped with its reason instead of
  failing the batch or disappearing; two entries sharing an id are refused.
- Three strict readers (`parseRuleSet`, `parseSamples`, `parseProposals`) refuse
  a decoded file with the path of the first offending field, unknown keys
  included.
- The CLI gains `rca-bench mapping --before --after --samples [--id-field]
  [--proposals] [--title] [--output]`; the page is a preview, and approval
  still flows through `rca-bench evolve approve`.

**Falsification.** Red first: the new `mapping-workbench.test.ts` could not
import the module. After the first draft 2 of 17 failed on expectations the
test had wrong: the stable JSON sorts keys, and the diff cell carries its status
class. The repaired suite holds the diff for identical, added, removed, changed
and kind-changed rules, key-order insensitivity, absent fields, the two id
refusals; the preview order, counts, provenance, quarantine reasons, misses and
duplicates; the batch approve with its two skip reasons, note handling, input
immutability and duplicate refusal; the three parser refusals and accepted
shapes; and the page's three empty states, diff and preview rows, batch outcome
and escaping of every rule, sample and proposal value. The CLI holds parsing,
each missing required input, the end-to-end page, `--output` with `--title` and
proposals, and a malformed rule file that writes nothing.

**What is not claimed.** That V2 or the V3 trend exists; that the page collects
anything or talks to a model; that a preview approves; or that an approval
written by this round changes a stored proposal. The renderer is static and the
round adds no LLM call.

## Finding 704 — the V2 annotation workbench existed only as three lines in the design

M4/V2 asks for a GT annotation workbench (H3): a multimodal timeline on one aligned
axis, a causal chain editor, an evidence checkpoint editor and a two-annotator
agreement check. None had a reader. `four-layer.ts` could say whether a finished
case's four layers were filled, but nothing placed metrics, logs, spans, events and
alerts on one window, nothing validated an in-progress chain edit against the case's
entities, and no module computed Cohen's kappa over two annotators' labels.

**The repair.** `packages/core/src/report/annotation.ts` adds `alignTimeline`,
`checkAnnotationDraft`, `cohenKappa`, `parseAnnotationDocument` and
`renderAnnotationWorkbench`.

- `alignTimeline` parses every timestamp through `parseTimestamp` and places each
  reading as a ratio of the case's window. The window must satisfy
  `start < inject < end`; a point outside it is refused with its field instead of
  being clamped. Metrics carry min/max; log counts must be non-negative and finite;
  a span ending before it starts is refused.
- `checkAnnotationDraft` validates the editable layers against the case's own entity
  list: step numbering, connected consecutive steps, endpoint and checkpoint entity
  resolution, non-empty mechanism, every step citing at least one declared checkpoint,
  every checkpoint cited, and the root cause appearing somewhere on the chain. Every
  finding carries the field path it is about.
- `cohenKappa` computes observed agreement, expected agreement and kappa over paired
  categorical labels, excludes an abstention on either side from every count, and
  refuses duplicate case ids. When no item is paired or expected agreement is 1, kappa
  is reported as undefined with the reason rather than as zero.
- `parseAnnotationDocument` is a strict zod reader that refuses a malformed document
  with the path of the first offending field; case ids must be unique.
- The page renders all five modalities on one SVG axis with an inject line, the chain
  and checkpoint tables with the steps citing each checkpoint, the validation findings,
  and the agreement summary, per-label counts and disagreements. Every value is
  escaped.
- The CLI gains `rca-bench annotation --input <document.json> [--title] [--output]`.

**Falsification.** Red first: the new `annotation-workbench.test.ts` could not import
the module. After the first implementation the file was green; the only coverage gap
was the renderer's empty-evidence cell and uncited-checkpoint branch, repaired by a
test that renders a step citing no checkpoint and a checkpoint no step cites. The 32
tests hold window ratios, min/max, empty modalities, every timestamp and geometry
refusal, every draft finding, all kappa cases including both undefined reasons and
duplicate ids, parser acceptance and path-named refusals, all empty states and
escaping of every user-controlled value. The CLI holds parsing, the missing input,
the end-to-end page, `--title` with `--output` and agreement, and a malformed document
that writes nothing.

**What is not claimed.** That the page edits or persists a document, that kappa covers
ordinal labels or more than two annotators, that the timeline computes anything beyond
window ratios, or that the page calls a model. The renderer is static and the round
adds no LLM call.


## Finding 705 — seventeen CodeQL alerts: regex edges, a prototype path, two script escapes and a route name

GitHub code scanning opened 17 alerts against the tree: eleven `js/polynomial-redos`
on edge-trimming expressions and one default sensitive-data pattern, one
`js/prototype-pollution-utility` in the transform engine, two
`js/incomplete-sanitization` in build scripts, two `js/overly-large-range` on one
regular-expression character class, and one `js/unvalidated-dynamic-method-call` on
the site's route table.

**The repair.** `packages/core/src/util/trim.ts` adds `trimEdges`, `trimEndChars`
and `trimStartChars`, single passes from the edge that replace the regular
expressions in `export/tokens.ts`, `fault/injector.ts`, `pack/archive.ts` and the six
ingest pullers (`clickhouse`, `elasticsearch`, `jaeger`, `kubernetes`, `loki`,
`prometheus`). The default email pattern in `DEFAULT_SENSITIVE_PATTERNS` now carries
a negative lookbehind so a run of local-part characters can only start a match at
its first position; the pattern still finds an address after punctuation. The
transform engine refuses a target path that names `__proto__`, `constructor` or
`prototype` before any assignment and writes other segments with `Object.defineProperty`,
instead of walking the prototype chain. The site's route dispatch is an explicit
`switch` over the known route names rather than a lookup in the route table. `scripts/gen-examples.mjs` escapes backslashes before table separators,
`scripts/check-l4-status.mjs` escapes every regular-expression metacharacter when it
builds a target pattern from the registry, and `scripts/budget-readings.mjs` states
its character class without the overlapping `A-Za-z_` range. The new module moves the
`gen-examples.mjs` throw by two lines; the gate-sites inventory was re-derived with
all 120 throw annotations carried by fingerprint.

**Falsification.** Red first: `trim.test.ts` and `site-navigation.test.ts` could not
exist before the helpers and the route guard, and the site test drives the shipped
`app.js` in a `vm` context where `#/__proto__`, `#/constructor` and `#/toString` all
fall back to the overview rather than throwing or rendering nothing. The transform
test refuses all three reserved segments and checks that no property landed on
`Object.prototype`. The gates test proves the lookbehind email pattern still flags an
address after `(`. The remaining script edits are checked by the full suite, the
documented shape gates and `examples:check`.

**What is not claimed.** That the GitHub alerts are closed in this commit: they close
on the scan of the commit that ships the repair. That custom `sensitivePatterns` are
bounded — the caller owns those expressions. That the dependency major-version
alerts are addressed: zod 4, vitest 4 and minimatch 11 remain open and require a
separate migration.


## Finding 706 — zod 4 and vitest 4: twelve alerts closed and six comparators the old instrument hid

Twelve Dependabot alerts sat on the tree, all of them clearing only on a major
boundary: `zod` 3.25.76 (`GHSA` high), `vitest` 3.2.4 (two critical and three medium),
`@vitest/mocker` 3.2.4 (two medium), `tinypool` 1.1.1 (two critical) and `minimatch`
9.0.9 (two medium). Moving the two direct dependencies to `zod` 4.6.7 and `vitest` /
`@vitest/coverage-v8` 4.1.12 removes the transitive `tinypool` and `minimatch` from
the lockfile entirely: vitest 4 no longer brings `test-exclude`'s glob pair.

**The repair.** `z.record(value)` became a two-argument call in zod 4; thirteen sites
across `ir/schema.ts`, `report/mapping.ts` and `cli/args.ts` now pass the key type
`z.string()` explicitly. The enum refusal a schema emits changed from
`Invalid enum value.` to `Invalid option: expected one of "series"|"derived"|"configuration"|"log"`;
`check-fault-cases.test.ts` pins the new sentence, which names the vocabulary rather
than only saying the value is wrong. Vitest 4 hands suite hooks a fixture context as
the first argument and the suite task as the second, and requires the context to be a
destructuring pattern; `stall-watch.ts` registers `afterAll(({}, suite) => ...)`.

**What the new coverage instrument revealed.** Vitest 4 remaps V8 counters with
`ast-v8-to-istanbul` instead of the older range-based mapping, so a function counts as
covered only when it is *called*, not when its closure is created. Six comparator
callbacks inside `Array.sort` had never run: `findAmbiguousAliases` (`entity/graph.ts`)
sorted one alias or none, `assessCandidatePool` (`export/loader-read.ts`) sorted one
rewrite, `buildLogCsv` (`export/openrca.ts`) sorted one log line, `censusCorpus`
(`fault/corpus-census.ts`) sorted one unnameable type, the G4 saturation gate sorted
one over-ceiling baseline and `ingestPrimeDataset` (`ingest/prime.ts`) sorted one
unclaimed path. Six tests now feed each two items, and a seventh gives
`describeSchemaFailure` an error without a newline so `ir/schema-errors.ts` clears the
per-file branch threshold (90 -> 100).

**Falsification.** Red first: the full suite under vitest 4 reported functions
99.56 and the coverage table named the six functions at 0 calls; after the seven tests
functions return to 100 and every other dimension stays above 95 per file. The same
instrument reads `packages/cli` at 96.69% branches (from 100): the seven uncovered arms are
the clean-pull side of `searchNotes`, `clickHouseNotes` and `kubernetesNotes`, which no test
drives with an empty note list. Zod 4
failed the type checker at all thirteen `z.record` calls before the rewrite and the
one message assertion afterwards. The stall battery pins the new hook signature: the
nested run errored `FixtureParseError` with every test passing until `afterAll` took
the destructured context.

**What is not claimed.** That the Dependabot alerts close before the scan of the
shipping commit; that the dependency majors are free of behavioural change beyond
what the suite exercises; that coverage rose — the branch reading moved from 99.95
to 99.42 because the new instrument counts conditional expressions the old one folded
into their parent statement.


## Finding 707 — a dashboard trend with no producer, and a HITL ceiling with no reader

V3 could summarise a recorded gate history across runs, but nothing in the product
produced a second run in one file: `rca-bench gate` printed one report per bundle to
stdout. Acceptance 7.3 fixes the HITL budget at 22.5 person-days per 1,000 cases
(design failure above 25) and no reader turned recorded review minutes into that verdict.

**The repair.** `summarizeGateReports` now gives each ordered run `previousPassRate`,
`passRateDelta` and `direction`, rendered as a signed percentage-point Trend column with
`baseline` for the first run. `appendGateHistory` validates the existing file and the
incoming report, refuses a case already recorded in the run and one run id with two
clocks, and `gate --history <file>` writes through it, creating a missing file while
leaving a malformed one untouched. `evolution/hitl-budget.ts` weights sessions by covered
cases, normalises to person-days per 1,000 cases, checks each checkpoint against its
documented range and returns `within-budget` / `over-budget` / `design-failure` /
`unmeasured`; a missing checkpoint yields a null total. The CLI command `hitl-budget`
prints the JSON report and exits 0 only when every checkpoint is measured and the total
is at or below 22.5.

**Falsification.** Tests preceded the implementation. The first run caught a fixture
scaled ten times too high (4.8 where 600 minutes per 1,000 cases is 0.48 per 100 cases),
and the CLI same-run case showed the refusal depended on a millisecond boundary: a second
`gate` invocation in the same millisecond hit the clock conflict instead of the duplicate
case. The duplicate check now precedes the clock check, making the named refusal
deterministic. New coverage walked the trend arms (baseline / up / down / flat), every
append refusal, and each verdict boundary (22.5 passes, 23.5 over-budget, 25.5 design
failure); the seven clean-pull arms finding 706 left uncovered are driven against a clean
fixture server, bringing `packages/cli` to 100% branches; the export enumeration, help
vocabulary, CLI reference, repository table and doc-counts snapshot were re-derived.

**What is not claimed.** That any team's HITL hours were really timed -- the fixtures
prove the arithmetic and verdict, not a measured workflow -- that a trend forecasts a
future run, or that the history is collected on a schedule. No LLM call is added.

## Finding 708 — an approved proposal had no way to take effect, and a change could name one rule while carrying another

`evolve` could propose, approve, reject and compute stale cases, and `isProductionReady`
was a predicate only the mapping workbench read. Nothing took an approved proposal to a
rule set: the "takes effect" link of M5's proposal -> approval -> effect -> rollback loop
did not exist. In the same module `isValidRuleChange` never compared `change.ruleId` with
the id inside its before/after payload, so a change could name `r1` while carrying an `r2`
rule -- the reviewer would read one rule and an apply step would touch the other.

**The repair.** `applyProposal(proposal, rules)` refuses anything that is not
production-ready and names why, refuses two changes to one rule, refuses an add of an
existing rule, refuses an update or remove when the rule is missing or the current rule
is not the reviewed `before` (canonical JSON, so key order is not a change), applies
updates in place and adds at the end, and never mutates the input array. `isValidRuleChange`
now requires the payload ids to equal `change.ruleId`. `rca-bench evolve apply --input
approved.json --rules rules.json [--output next.json]` parses the rule set through
`parseRuleSet`, writes the next set or stdout, and exits 1 without writing on a refusal.

**Falsification.** The seventeen new unit cases in `evolution.test.ts` failed first
(fifteen for `applyProposal`, two for the rule-id mismatch the old predicate accepted).
The five CLI end-to-end cases failed with `unknown evolve action 'apply'` until the core
build was refreshed; the parser cases were written against the new action subset. The
export enumeration, help vocabulary, CLI reference, repository table, doc-counts snapshot
and the 76th CI reading (run `51333502691`, `lane-drift` eligible 26 -> 27) were
re-derived; volume-23 crossed 200,000 bytes and the round opened volume-24.

**What is not claimed.** That `transform` itself refuses an unapproved rule file -- it
still executes the rule set it is given, and `evolve apply` is the producer of the next
set, not a wrapper around the command -- that applying a proposal marks exported cases
stale, or that this command commits the rule set to Git. No LLM call is added.

## Finding 709 — a stale case could not reach its export, and a falling pass rate alerted nobody

`computeStaleCases` returned the affected case ids to stdout, so an exported
case directory could not tell a consumer that the case was stale; M5's exit
condition -- a failed proposal marks exported cases stale -- stopped at the
list. And the pass-rate trend built at v3.186 was only a rendered column: a run
whose admitted share fell beyond a threshold notified nothing.

**The repair.** `staleMarkerFiles(written, affectedCases, proposal)` maps each
stale case to a `STALE.json` marker under the directory the exporter reported,
with `reason` `rejected` (when rejected, even if the regression also failed) or
`regression-failed`; an unexported stale case is reported instead of placed, and
a directory outside the export root is refused. `export --target rcaeval
--written <file>` records the exporter's own `written` map (other targets refuse
the flag), and `evolve stale --written <file> --out-dir <dir>` writes the
markers and warns about unplaced stale cases. `detectPassRateDrift(runs,
thresholdPoints = 10)` reads the run rows the dashboard already computes and
returns each consecutive fall at or beyond the threshold; `gate --history`
prints one `alert:` line on stderr for the run just appended.

**Falsification.** Tests preceded the implementation: the new unit cases failed
with `staleMarkerFiles is not a function` and `detectPassRateDrift is not a
function`, the parser cases failed on `unknown option '--written'`, and the CLI
end-to-end cases failed until the core build carried the new functions. Driving
coverage afterwards covered the marker-shape, duplicate, unplaced and escaping
path arms, the exact-threshold arithmetic (90 admitted of 100 falls 10.0 points;
91 falls 9.0), the custom-threshold arm and the per-append alert filter.

**What is not claimed.** That an export harness reads or skips a marked case,
that the alert blocks a run or reaches a notification service, or that a rerun
clears the marker. No LLM call is added.

## Finding 710 — the writer that publishes test counts refused the document's own separators

`docs/progress/volume-24.md`'s newest ledger wrote `**275 files, 7,451 tests passed**
(as of this commit)`, and `check-doc-counts` read it as true. `rewritePublishedRows` in
`scripts/doc-counts-rows.mjs` -- the function `measure-doc-counts --write-doc` uses to
rewrite those rows from a run's reports -- matched the shape with `(\d+)`, so the same row
was refused with `'core' row is not in the 'N files, M tests passed' shape`. A writer that
cannot read a true row pushes every round back to editing counts by hand, which is the
half-state v3.187's write-doc flag was added to remove.

**The repair.** The shape reads a count as `\d[\d,]*`. The rewrite preserves the row's own
grouping: a cell that carried a separator is written back with separators, and a cell with
plain digits stays ungrouped. Dated rows and every existing refusal are unchanged, and a
second rewrite is a no-op in both shapes.

**Falsification.** Both new cases failed before the change -- the grouped row with the same
refusal the round hit, and its idempotence check for the same reason -- and passed after.
The edited script shifted six throw sites in `golden-master/gate-sites.json`; the inventory
was re-derived and those six witness keys in `golden-master/sensitivity-costs.json` moved
with their lines. `lane-drift` eligible moved 28 -> 29 with the 78th reading (run
`51371331498`).

**What is not claimed.** That the writer groups a count it was never given grouped, or that
it reads shapes beyond the one the checker reads. No LLM call is added.

## Finding 711 — an external condition is a claim, and six of the eighteen were this tree's work

v3.189's close-out grouped 18 of the 51 entries on the live list as waiting on something
outside this tree. Read back against the tree, six of the 18 were not waiting on anything
external: three could be closed by work this repository can do, and three name an
instrument the tree already holds.

| entry | what was called external | what the tree says | this round |
| --- | --- | --- | --- |
| O-011 | the shards are cut by file count | findings 657, 665 and 666 replaced the positional split with `golden-master/sensitivity-costs.json`; `assignShards` divides 69 claimants by measured seconds | **closed** |
| O-020 | the paper's author block has to be read | arXiv 2603.00468v3 is an HTTPS GET; its author block names the institution | **closed** (finding 712) |
| O-021 | the papers have no digest | the same paper; `itbench` was already pinned | **closed** (finding 712) |
| O-023 | a failing run has no per-test duration | `runOnce` reads `longestTest(reportText)` for every run since v3.158, mutant runs included; only the margin filters `baselines` | open, internal: a reader |
| O-141 | the job log could not be fetched | v3.155 found `GET /actions/jobs/<id>/logs` answers 200, and the entry itself says "what is missing is the step that would print the line" | open, internal: a step |
| O-004 | needs a live `kubectl apply --dry-run=server` | a CRD's OpenAPI schema is a public file (`config/crd/bases/chaos-mesh.org_*.yaml` answers 200), so the mapping can be held to the schema without a cluster | open, internal: a schema check |

The other twelve stand where they were: O-003 needs a cluster running the Chaos Mesh
controller (this box has `docker` and `kubectl`, so a kind cluster is a thing to try and
not a theorem); O-001 needs a measured bulk endpoint for six targets (the Cloud-OpsBench
repository at the pinned commit holds `agents/` and no case data); O-002 is a change in the
shard repositories' own workflow; O-010 and O-089 wait on a slow mirror day; O-022 needs at
least nine usable CPUs where this box reports five; O-012 waits on a force push the channel
refuses; O-014 and O-015 need a repository holding over a thousand refs; O-007 and O-090
are scope and policy statements rather than waits.

**What this round did.** Closed O-011 on the findings that had already replaced it, and
O-020 and O-021 by reading and pinning the paper (finding 712). The live list reads **48**
entries where it read 51, and the three closures are recorded in
`docs/progress/closed-02.md`.

**What is not claimed.** That the remaining twelve are impossible here: O-004's schema
check, O-023's failing-run margin and O-141's machine step are named above as internal work
and none is built this round. No LLM call is added and the cost of this round is zero.

## Finding 712 — Cloud-OpsBench's vendor was a paper nobody had read, and its reference had no digest

The contract table printed `| Vendor | *not established* |` and `| Reference | arXiv
2603.00468 |`. The first was the honest shape of an unanswered question; the second was the
paper's address standing where its identity belongs, with no byte count and no digest, so
nothing could tell the paper this repository cited from another with that id.

The paper is an HTTPS download. It is **28 pages**, **2,009,758 bytes**, sha256
`a2d605276babb8507d0703048ea88c5d639c9d326e839ad4d20f6079a441be5e`; a second download from
`export.arxiv.org` gave the same digest, and `pdftotext` in reading order opens with
`arXiv:2603.00468v3 [cs.SE] 6 Nov 2026`.

**The author block.** Page 1 lists seven authors: six at The Chinese University of Hong
Kong (YILUN WANG, GUANGBA YU, HAIYU HUANG, YUJIE HUANG, ZIRUI WANG and MICHAEL R. LYU) and
one, PENGFEI CHEN, at Sun Yat-sen University. The record quotes the seven lines verbatim
under `paper.affiliation`, with the seventh author's institution stated in the note, and
`vendor` is that quote's own substring -- the equation `openrca-2.0` has carried since
v3.67. `venue` is `arXiv preprint`: the PDF is in the ACM template with a placeholder DOI
and no venue. The old value had been `null` since v3.67, and before that the cell held the
paper's arXiv id.

**The record.** `golden-master/cloud-opsbench-evaluator.json` gains a `paper` block -- `id`,
`version`, `title`, `url`, `bytes`, `sha256`, `retrievedAt`, `extraction` and `affiliation`.
`scripts/format-spec.mjs` names the vendor, the venue and the same paper id for
`cloud-opsbench`, and `gen-examples` regenerates the target page and `site/assets/data.js`
from it.

**Falsification.** Four cases in `cloud-opsbench-evaluator.test.ts` failed before the block
existed (`CORPUS.paper` was undefined and the specification's vendor and venue were `null`)
and passed after; the rendering case in `gen-examples.test.ts` that used Cloud-OpsBench as
its `*not established*` fixture now blanks the two fields in its private copy of the
specification, because no shipped target is unanswered any more, and a new case asserts the
page prints the institution and keeps the citation in its own row.

**What is not claimed.** That the venue is settled beyond the arXiv stamp, or that the
seven-line author block attributes the work to one institution without remainder -- the
note records the seventh author's institution beside the quote. No LLM call is added.

## Finding 713 — a spawning test crossed the budget floor with no declaration

CI run `51386995323` ran the coverage job's `check-test-budgets` and refused one file:
`derive-openrca-archive.test.ts` read its slowest test at **1 008 ms**, eight milliseconds
over the 1 000 ms floor the gate applies to a file that states no budget. The same test read
**383 ms** alone. The file spawns the derivation script in all five cases, and what crossed
the floor was the scheduler: the reading moves with what else the coverage run is doing.

**The repair.** The suite states `SUITE_BUDGET_MS = 4_000` and passes it as the `describe`
timeout, with both readings and their date in the comment beside it. 4 000 ms is 4x the CI
reading and its half, **2 000 ms**, is 2x it -- the margin the gate asks for. Against the
local report the gate now reads `279 file(s), 7678 test(s); 46 state a budget, 11 of them on
the test that is slowest, 17 have a test at or above 1000 ms`.

**What is not claimed.** That the reading changed: the declaration states a budget the test
was already decided against by vitest's default, and makes the decision a stated one. No
LLM call is added.

## Finding 714 — the Chaos Mesh mapping was pinned to this tree's own table, not to the CRD

`injector.test.ts` kept the five-kind mapping to `StressChaos`, `NetworkChaos` and `IOChaos`
in a literal table written in this repository and asserted the module against it, so a
field renamed upstream would have left both sides agreeing with each other while the
controller refused the document. O-004 recorded the gap and said what would close it: a
live `kubectl apply --dry-run=server`. A cluster is not needed for the part that matters --
Chaos Mesh publishes the three CRDs in `config/crd/bases/` as OpenAPI v3 schemas, and the
schema is what the server validates against.

**The record.** `golden-master/chaos-mesh-crds.json` pins `StressChaos`, `NetworkChaos` and
`IOChaos` from `chaos-mesh/chaos-mesh` `v2.8.10` at commit
`d10e98adab414f9a26dbb628390a949a3f023753`, retrieved 2026-12-24: each file's path, bytes
and sha256 (**16,957** / **23,571** / **17,262** bytes), its `group`, `version` and
`scope`, and its `openAPIV3Schema` verbatim under `schemaSha256`, the digest of the
canonical JSON.

**The test.** `injector-crd.test.ts` holds the record to its digests and to the field
inventory the mapping reads, then walks every manifest `planInjection` emits -- the five
kinds with defaults and with supplied parameters -- against the schema of its kind. The
walker implements the keywords the CRDs use (type, enum, pattern, minLength, minimum,
maximum, required, items, additionalProperties) and reports an undeclared property as a
violation rather than ignoring it, because the API server prunes an unknown field silently:
that is the exact shape of a renamed field. It is falsified on a synthetic schema and on
manifests mutated in the test (a renamed key, an action outside the enum, a latency
without a unit), which the walker reports and the shipped documents do not.

**What the schema refused.** Six values the planner had emitted: a fractional `workers`,
`load` or `percent` (the CRD types all three as `integer`); `workers` above **8,192**;
`load` outside **0..100**; a `latency` or `jitter` not matching
`^[0-9]+(\.[0-9]+)?(ns|us|ms|s|m|h)$`; and an empty `volumePath` (the CRD states
`minLength: 1`).

**The repair.** `planInjection` returns a structured refusal naming the parameter and its
value for each of those, and keeps the builders' existing fallback for a non-numeric value
that never reaches the document. O-004 is closed and the live list reads **47**.

**Falsification.** The red-first order was the record's absence (the suite could not load),
then four refusal cases failing with `expected ... to be refused: expected true to be
false` until the refusal existed; the record and walker cases and the manifest cases failed
against nothing after the record landed. Reading the CRD also raised `Source lines` to
37,907, `Test lines` to 128,968 core and `Tracked files` to 714.

**What is not claimed.** That a cluster applied a document or ran `kubectl apply
--dry-run=server`: no cluster was started. The schema is the contract the controller
enforces, pinned by digest, and an upstream change is seen when the record is re-fetched.
No LLM call is added and the cost of this round is zero.

## Finding 715 — the margin was read from the runs that passed, not from the runs whose verdict is an exit code

The margin `verify-sites-are-sensitive.mjs` prints divides a per-test duration by the
budget that governs it. Its subject was the baseline runs: the duration came from a
vitest JSON report, and a mutant run's report was read only for the name of the test
that failed (since v3.158) -- so the question the sentence answers for the 61 witnesses
was unanswered for the 220 mutants, including the runs a budget stopped and the runs that
never recorded their mutant (O-023).

**The repair.** Every run has written the same report since v3.158. The decided mutant
run of every claim is now read for the same margin -- the longest single test against
the budget that governs it, computed by the same function that picks the denominator (a
file's own declaration when it makes one, the battery's 120 000 ms otherwise) -- and a
second sentence prints it beside the claimant sentence:

`verify-sites-are-sensitive: the longest single test of any mutant run is 6000 ms of the 30000 ms it is given (20%), in packages/core/test/one.test.ts: the long one -- 1 of 1 mutant run(s) wrote a per-test report`

A run that wrote no report gets the fallback that says how close a failing run came to
its ceiling is unmeasured, rather than a zero.

**Falsification.** Two cases in `verify-sites-are-sensitive.test.ts` were written first
and failed against the shipped script (no mutant sentence). The file declares 30 000 ms
and reports 2 400 ms on its baseline and 6 000 ms on its mutant, so both percentages (8%
and 20%) are read from a declared denominator rather than the battery's. The no-report
case asserts the sentence names the run count and prints no share. The witness table in
`golden-master/sensitivity-costs.json` follows the gate's failure site from line 1,199 to
1,235 with the same witness. O-023 is closed and the live list reads **46**.

**What is not claimed.** That a failing run was rerun to obtain the reading: the sentence
is printed from the reports the battery already writes.

## Finding 716 — a reading recorded seconds and nothing about the machine that spent them

O-141 said a reading records no evidence of the machine state, so the state of the box is
inferred from the series: the sites battery readings of 600 s and 900 s are 146 identical
sites apart, and the only statement the file could make about them was that one tree
repeated itself to a second. The counters that would say otherwise are on the runner; what
was missing was a step printing them beside its own output and a recorder reading them back.

**The printer and the parser.** `scripts/machine-state.mjs` prints one `RCA-MACHINE` line with
a fixed field list and order -- `cpus`, `load1`, `load5`, `load15`, `memTotalKb`,
`memAvailableKb`, `cpuQuota`, `cpuPeriod`, `nrPeriods`, `nrThrottled`, `throttledUsec` -- from
`/proc/loadavg`, `/proc/meminfo`, `/sys/fs/cgroup/cpu.max` and `cpu.stat`. A field whose file
is absent prints `unknown`, and `parseMachineLine` returns `null` for it, so an absent counter
is not measured rather than a quiet machine.

**The step and the recorder.** `verify-sites-are-sensitive.mjs` prints the line when it
measures -- not with `--list`, which names no machine any work ran on -- so the job log
carries it. `measure-ci-baseline.mjs` reads each job log through `GET /actions/jobs/<id>/logs`,
parses the line, and stores `machine` beside the seconds in both files; a job whose log carries
no line, and a borrowed job whose seconds came from another job, is stored as `null`.

**Falsification.** `machine-state.test.ts` (5 tests) holds the line to its exact fields and
order, holds an absent file to `unknown`/`null`, round-trips the printer through the parser,
reads the line out of a timestamped log line, and refuses text with no marker. The first run
was red against the missing module. `ci-readings.test.ts` seeds a job log in the fake API and
asserts the parsed state is on the recording and the history entry, and that a job without a
line stores `null`. `verify-sites-are-sensitive.test.ts` asserts the measured run prints the
line and `--list` does not. O-141 is closed and the live list reads **45**.

**What is not claimed.** That the line explains a difference between two readings: it records
what the box said at that moment, and the series inference is still an inference. Nor that every
measured step prints it: only the sites battery does, and every other job is recorded as `null`,
which reads as not measured.

## Finding 717 — the margin clause named one bound's share of a range and no bound's share of its denominator

O-140 said the margin sentence prints the share of the range for the tightest bound only (`v3.151`)
and that the bounds resting on a step whose movement is more than half the denominator their bound
divides by are a population the summary does not count. At that round two of the 38 bounds qualified.
The summary named one bound's share of a range and no bound's share of its denominator.

**The repair.** `budgetSummary` in `scripts/ci-budget.mjs` tracks, among the bounds whose step moved,
those whose movement is strictly more than half the denominator `R10` divides by, and names the widest
share of that denominator with the seconds it came from. On the shipped tree the sentence reads:

`2 of the 22 bound(s) whose step moved carry a movement of more than half the denominator their bound divides by (the widest `batteries / M1-ceiling probe battery (no survivors, no inert mutations)`: 1 s of its 1 s, 100%)`

A movement equal to half the denominator is not counted: `>=` would put it in a class named for
exceeding it. The count is printed in both states, zero included, so a green run cannot be read as a
class with no members. A bound whose step did not move or was never read twice stays in the clauses
that already name it, and the population is taken from among the bounds that moved.

**Falsification.** Three cases in `ci-budget.test.ts` were written first and failed against the
shipped script: `400 s then 100 s` is 300 s of movement against a 400 s denominator and is counted
at 75%; `400 s then 200 s` is exactly half and gets the `none of the 1` sentence; two bounds over
half -- `Slow` at 300 s of 400 s (75%) and `Other` at 100 s of 100 s (100%) -- name `Other`, so a
clause naming the widest difference would fail. O-140 is closed and the live list reads **44**. The
83rd reading (run `51464960939`) is recorded with machine lines on 2 of 10 jobs, and `lane-drift`
eligible 33 -> 34.

**What is not claimed.** That the count is a verdict on any bound: the rule `R10` holds is unchanged,
and the narrowest bound is still the one the clause before it names.

## Finding 718 — a stated suite budget was sized from one CI job and read past in the other job that spawns the same file

The v3.195 commit's CI run `51469301925` was **9 of 10 jobs success**: `build / typecheck / lint` failed
inside `verify-site-proofs`, where `derive-openrca-archive.test.ts` timed out at its 4 000 ms suite budget
(`Error: Test timed out in 4000ms`). The coverage job in the same run was green, and every local run read
the slowest test at about 400 ms. The file is spawned in two places: the coverage job runs the suite
directly, and the lint job spawns it through `verify-site-proofs`, five claimant files at a time. A budget
sized from the first job's 1 008 ms reading did not cover the second.

**The repair.** `SUITE_BUDGET_MS` is `30_000` -- the ceiling the other spawning suites declare and the
battery's per-claim budget -- and the comment now names the reading that crossed 4 000 ms beside the
earlier 383 ms standalone and 1 008 ms coverage-job readings. No test case changed.

**Falsification.** The repair is read by the same gate from the other side: `check-test-budgets` holds the
file's slowest test (397 ms here) to at most half the stated budget, and the file's own five cases run
green under the raised declaration; the red run is not recorded in `ci-readings.json`, because the
recorder refuses a conclusion other than success.

**What is not claimed.** That 30 000 ms makes the test faster or that the runner was idle.

## Finding 719 — an in-row `#` in a `run:` block was neither a comment nor content to any reader

`scanYamlComments` read the row-leading `#` of a block scalar and counted every other `#` as content.
The open entry named the gap: `echo hi  # why` and `echo "a # b"` are the same bytes to YAML, and
telling them apart needs the language the block holds. The key that opens the block names it: `run:`
is a shell while `path:` and `docs:` are data. The reader now takes a `#` at the start of a word
outside quotes in a `run:` row as a `block` comment, leaves a `#` inside quotes, after a backslash or
in `${#x}` as content, and leaves a block of unknown language as it was. The census still partitions
every `#`, and the second reading compares comment rows with `rowLeading` because an in-row comment
is a comment and not a comment row. The tree's 13 in-row marks are all shell strings, so no count
moved. Fixtures: in-row shell comment, comment after `${#items}`, in-row mark inside a string, an
unknown-language block, and one census case.

## Finding 720 — the record's home was one directory deep and a file below it was read by nothing

`recordSet()` listed the record's directory and ignored subdirectories, so `archive/closed-03.md`
was a closure log to a reader and outside every rule. The boundary is now a refusal: a directory
under the record's home is asked whether it holds a file whose name begins like the record, and one
that does is refused by name with the reason -- the record lives directly in the directory and a
record in two places is what the numbering refuses. A fixture writes the nested file beside a valid
pair and requires the refusal; the shipped tree has no such directory.

## Finding 721 — a record that reordered its columns was a record to a reader and not to the guard

`recordTableUnderUnknownHeading` identified a record table by its first cell being `priority`, so a
table under `### The leftovers of round 12` with the header `| item | priority | state | next step |`
passed. The guard now reads the whole header: a table whose first cell is `priority`, or whose
header names all four record columns (with `next step` or its `next` synonym) in any order, is
refused, and the message names which shape matched. A table that names fewer than four of the
columns still passes. Three fixtures: a reordered header, the `next` synonym reordered, and the
negative case.

## Finding 722 — a local action was priced by its path, which no reading of the workflow can resolve

`commandOf` answered `uses:./x` for a local action, and `budgetErrors` compared bounds against that
identity. The workflow carries a path and not the bytes behind it, so a change to the action's own
code moves the program without moving the identity. `budgetErrors` now refuses a bound for a step
whose `uses:` names a path (`./`, `../`, `/`), whether it states its own `timeout-minutes` or
inherits the job's. A remote action still prices by repository and version. Two fixtures cover the
two shapes and a third holds a remote action priced as before.

## Finding 723 — an unannotated case published `medium` beside a `hard` floor

`projectDifficulty` paired `difficultyFor(undefined)` (`medium`) with the structural floor, so a
case with no level and a three-step chain printed `medium` beside `difficulty_floor: hard`. The
shipped corpus holds 0 of 34 such cases, so the repair was a rule over synthetic fixtures. The
decision among the three available shapes is to raise the default to the floor: an absent level
takes the higher of the documented `medium` row and the floor, while a stated level is left
alone (a level below the floor is refused by the corpus guard before export, and a level above it
is the judgement the pair exists to keep legible). The vocabulary keeps three words and no case
is refused for an annotation it never wrote. `difficulty.test.ts` holds the three cases: a
three-step unannotated case with a `hard` floor projects `hard / hard`, a thin unannotated case
stays `medium / easy`, and a stated `L4` above an `easy` floor stays `hard / easy`. The two
target contract tables now state the row.

## Finding 724 — every bound's multiple over its own middle was printed by nothing

`budgetSummary` compressed the middles of all commands to two numbers -- the least multiple and
the greatest -- and left the other figures derivable from `ci-readings.json` and printed nowhere.
A reader of the CI log may not hold the tree, so the summary now prints every bound's multiple
over its own command's middle, nearest first, in the same precision rule as the range. A bound
whose command's middle is `0 s` still has no multiple and stays out of the list; a fixture holds
both the ordering and that exclusion. The range is unchanged and still states the two extremes.

## Finding 725 — the empty uncallable-export exemption table outlived its question

Since v3.110 the exemption table held no rows: every exported function of a data module was
callable by a test, and the only remaining machinery was `crossesProcessBoundary`, a proxy that
answered whether a body reads an environment or spawns, not whether it can be called. The
decision is the stronger rule the empty table already lived under: every export of a data module
is taken by a test that imports it, there is no exemption route, and the proxy and its tests are
retired. `FORMERLY_EXCUSED` keeps the nine names the v3.109 table excused, and a test asserts
each is still taken by a test. The resolution loop refuses an export no test takes, naming the
spawn-only readers when that is the shape.

## Finding 726 — numbered section headings used four separators across the log

v3.118 unified the Han-numeral headings into each volume's separator; the remaining volumes still
used `: `, ` — `, ` -- ` and ` · `, and volume-10 mixed two of them in one file. The separator is
punctuation rather than a record of measurement, so the frozen volumes were normalized:
**244** numbered section headings across eight volumes now read `### Word · …` and a test in
`progress-volumes.test.ts` holds all 380 such headings to the canonical form. No number, finding
or heading level moved.

## Finding 727 — the five code-level fault names were exported and read as a gap

The open entry's second clause said nothing exported a fault's name; the taxonomy introduced
later exports `RCAEVAL_CORPUS_FAULTS` and `readCorpusFault` from the package index, carrying each
paper name beside its token and category, and `census-corpus` prints the name beside the label
(`census-corpus-script.test.ts` asserts `Missing Function Call`). The RCAEval target writes the
token because upstream's loader reads the `{service}_{fault_type}` directory grammar and has no
field for prose. The names reach a reader through the taxonomy and the census, and the target
contract is token-shaped by measurement rather than omission.

## Finding 728 — the `terms` map stays a map, its two triggers measured absent (O-016)

Re-measured against the entry's own conditions: every key the aggregate reads has one producer in
`score/official.ts` (`la`, `ta` and `evidenceHits` from the per-case scorer), the one key computed
twice (`explainability`) is a rate beside a pooled ratio rather than two answers to one question,
and `official.test.ts` asserts `report.breakdown.evidenceHits` on a real export. No second target
reads a key another writes; the summed `?? 0` is kept because absent in a sum is `NaN` where absent
beside a comparison is the same `false`. The cast-free rewrites -- a total generic record or nine
per-target builders -- rewrite the module every published number passes through for a branch a
test already covers, and are rejected on that measurement.

## Finding 729 — the 203 rounds with no closing reading stay unnamed (O-088)

The entry closes on its own arithmetic: naming a run nobody wrote down would be writing a recording
from memory. The decision is that the gap is the record -- the green line states how many rounds
back it compares, `R11` is scoped to the newest round -- and the reading history now holds 87
readings. Nothing is reconstructed for the 203 rows.

## Finding 730 — five ledger rows stay one behind the count they state (O-092)

`v3.116`..`v3.120` counted the `vX.YY` numbers before their heading existed, and the rule that
refuses the shape arrived at v3.121. The decision is not to rewrite frozen rows to satisfy a later
rule; the asymmetry -- five rows before, every row after -- is the same one the coverage-row rule
lives with (30 of the first 54 ledgers carry none) and is stated in the acceptance record.

## Finding 731 — a closure written before the split lives in its round's record (O-094)

The thirty struck entries written in `### Left open` before v3.111 stay in the round that wrote
them. A closure has one home -- the one live when it was written -- and the record of closures is
scoped to post-split closures; `check-open-list` refuses a struck entry in the live list and an
unstruck one in the closure record, and the population line states the thirty where they live. No
frozen record is edited to move them.

## Finding 732 — the workflow reader keeps one spelling as its contract (O-134)

Since v3.149 a step at eight spaces, a key at seven or a bound at six is named by the floor rather
than skipped. The decision is that the indentation stays a contract with the floor as its
enforcement: an indentation-aware parser would rewrite the reader every gate but one depends on,
and the floor already turns a differently indented workflow into a named line rather than a
silence.

## Finding 733 — the attempts before the tip field stay unnamed, and the lag is stated (O-008)

The five historical attempts name no tip because no row wrote a commit; filling one in would invent
the fact the field exists to report. The attempt carrying a push cannot record itself in the push it
carries. The decision: the field is filled from the next attempt on, the five stay `rev: null`, and
`publish-readings` prints how many attempts name a tip beside the count so the predating history is
a stated distance rather than a backfill.

## Finding 734 — the currency stamp counts, and the reading is attested by closures (O-013)

The header stamp is arithmetic over the entries and the guard recomputes it; a count cannot prove a
round read any entry. The decision is that the stamp is not asked to: what a round attests is the
closures it writes, each resolved through `Closed by finding N` against the audit by
`check-open-list`, and its ledger row. The count stays checked and the reading stays attested by the
citations a rule could not forge.

## Finding 735 — entries do not carry the round that raised them (O-084)

The live list holds the current state; a round's effect exists in its ledger row and its diff; the
owner of a residual is recorded when it stops being open (`Closed by finding N`). The decision is
that no round field is added to entries: adding one would rewrite the format of the live list for
an inference the ledger already supports.

## Finding 736 — a digit-move cannot reach an assertion's subject (O-085)

v3.118 mutated all 240 digit-leading assertion literals and all 240 went red; finding 589's
assertion survived that substitution while still counting the wrong subject. The decision is that
the subject is a fact about the sentence and not the literal: the subpopulation a substitution can
measure is empty, finding 589's assertion was repaired one assertion at a time, and no mechanical
rule claims the rest.

## Finding 737 — a silence sentence is a judgement the census checks both ways it can (O-119)

One noun carries a silence sentence (`budget(s)`). The gate already refuses the state where the
sentence stops being true -- a silent noun printed again -- and every green run names the silent
nouns on its line; a noun committed with neither a sentence nor a print is refused as drift. The
decision is that the sentence stays a reason, not a deadline: counting rounds a noun has been
absent would turn it into a clock, and the two states a census can see are the two it checks.

## Finding 738 — a measured span is the record, the count that contradicts it is repaired (O-125)

Five repairs took their direction from `git log -S`, and for three the offending number was written
by a later round. The decision is one rule rather than a per-row history: the span came from a
measurement and the count that contradicts it is the side to repair; a refusal names both numbers
and states that measured side. The snapshot keeps counts and the history stays in git; no commit
field is added to ledger rows.

## Finding 739 — the clauses written at `##` were read by no rule and held by no index (O-019)

The shape gate treats a `##` heading as the end of the clause it follows, because the layers sit
between clause blocks. So a clause written at that level was neither validated nor indexed, and
thirty-five were written that way between v3.161 and v3.197: `## The halves of the gate audit are
divided by what the gates cost`, `## A local action is refused a bound, because the workflow
carries a path and not a program`, and thirty-three between them, each carrying its round in a
bullet (`(v3.197, finding 722)`) rather than in its heading. The index said **86 clauses across 55
rounds** over a file that held **121**.

The repair is two halves. Every one of the thirty-five is now `### <title> (v<round>)` (one --
"A request states what it can be charged for" -- carries its widening: `(v3.163, widened at
v3.166)`), and the index is regenerated to **121 clauses across 85 rounds** (129 with this round's eight); and
`acceptance-shape.mjs` now declares `STANDING`, the sixteen `##` sections that state a rule as it
stands (the front matter, six layers, nine standing rule sections), and refuses every other `##`
heading by name with the `### <title> (vX.YY)` repair in the sentence. A hidden clause is a
refusal instead of a silence. Four tests hold the rule -- a hidden heading refused, every standing
title accepted and none declared twice, a standing section read as no clause, the shipped file
held to exactly the declared order -- and the gate's own line reads `121 clause(s) across 85
round(s)`.

## Finding 740 — the acceptance file stays one, and a clause's case stays inside it (O-105)

The entry asked whether the file should be two -- rules and case law. It stays one, because the
two are not separable without making the case unchecked: the gate's first rule reads the address
out of the clause's own body, and a rule whose case lived in another file would be a rule the
gate cannot hold. What the two-file plan wanted -- a reader who can see what the tree requires
without reading 4,000 lines -- is the index: one row per clause, heading and round, with no links
(GitHub anchors are slugs this script would be guessing at). With finding 739 the index covers
every clause rather than the 71% written at `###`, and the sixteen standing sections carry no
round because they state the rule as it stands rather than one round's decision.

## Finding 741 — the two spawners stay in `lint`, and what they cost is measured (O-108)

Measured on this tree on 2026-12-24: the eight members of `pnpm lint` are six guards at 0.10,
0.15, 0.03, 0.02, 0.07 and 0.03 s plus `verify-scorer-stability` at 0.02 s -- **0.42 s** together
-- against `verify-site-proofs` at **101.90 s**. Reading 89 measured the step at **163 s**, and
`verify`'s prefix is **35 s** (5/1/1/2/14/5/7). The decision is that the spawners stay: a split
inside the same job cannot move the wall clock, because a job's clock is the sum of its steps,
and a separate job pays the prefix plus a second checkout and install. The aggregate answers one
question -- is the tree in a state we are willing to measure (finding 83) -- and the bound is
sized from the slowest day of the command by `R4`: **559 s**, 19 min at **2.04x**, with the six
readings since the 8-way pool at 124–164 s. The two workflow comments that counted "seven members"
are corrected to eight. What is not done: the step's name still omits `check-no-unsafe-shell`.
Renaming it was tried and refused -- the recording is keyed by step name, and
`check-ci-budget` said `has no baseline, so a bound for it would be a guess` before a run could
record the new name.

## Finding 742 — a span that names its scope is held to that scope's count (O-123)

From v3.181 the `new tests` row states the scope beside the span (`7,252 -> 7,277 core (+25)`):
**17** of the 128 suite-span rows name one and **111** do not (the other two count one file). Where a span names its scope the reader
now holds it to that scope's count (`SPAN_SCOPE` reads the word after the end, and a mismatch is
refused naming the scope claimed and the counts the round published) instead of offering every
scope; where it does not, the reader still derives the scope and prints the partition -- at
v3.201 **127** spans end at the round's own count, **126 in core and 1 in repo**. The older
spans are records and are not rewritten; two fixtures hold both directions, a `repo` span
landing in `repo` and a `core` span ending at the `repo` count refused.

## Finding 743 — a delta-only row and a file's span stay counted, not reconstructed (O-124)

The gate's green line counts **35** `new tests` rows that publish no before-count and **2** spans
about one file. Both stay as written: a delta-only row was written when the suite's size was in
the table above it, and demanding its before-count now would reconstruct thirty-five numbers the
round that wrote them had read and nobody recorded; a file's span (`18 -> 30` beside
`site-proofs.test.ts`) would have to be compared with a count of the cases in that file, which is
a measurement of the tree rather than a reading of the ledger. The gate counts both by name so
the gap is a number on the line rather than silence.

## Finding 744 — the mutation claim is single substitution, and every pair of its own was measured (O-009)

v3.57 applied and restored every **pair** of the battery's thirteen substitutions together:
**78 pairs, 78 red, 0 survived** (`progress/volume-12.md`). The claim is scoped to what was
measured: a single mutation of the code, and every pair among the battery's own substitutions.
A pair of edits neither of which is in the battery is a mutant outside the battery, and a
mutation of the assertion rather than the code is the sensitivity batteries' subject. No larger
battery is claimed or added.

## Finding 745 — the export list proves existence, the coverage gate proves execution (O-006)

Two instruments, both checked, and no third: the export enumeration holds every export to a
name, `export-surface-enumerated.test.ts` asserts the core config's function threshold is **100**,
and `pack-manifest-completeness.test.ts` holds the package's `index.ts` and `exports` surface.
"How it is exercised" is per-file coverage, which the gate prints rather than claims here. The
residual the entry named as a missing instrument is a different question, not a gap in these two.

## Finding 746 — the inventory stays derived, and `provedBy` is refused (O-136)

At v3.153 thirty claims cost **282 s** against **0.6–0.8 s** for a single-claim claimant, and
`--bail` took a paired run from 1382.7 s to **577.1 s** (58.3%). Naming the test that proves a
claim would make the inventory a recorded fact rather than a derived one: which test goes red is
what a mutation run measures, and `derive-gate-sites` reads statically and refuses what it cannot
place (157 sites across 69 scripts). The decision is `provedBy` is refused and the ~9 s a claim
pays is stated as the price of an inventory that stays derived.

## Finding 747 — a window's endpoints are data where they are claimed, and prose is not a claim (O-017)

Thirty-four fault cases carry `window.start` and `window.end`, and the gate reads both as data: the onset
lies inside the window, the samples are spaced by the window's width, and five episodes state their length
as a parameter with role `episode`. The corpus holds 138 evidence checkpoints -- 91 `series`, 11 `derived`,
26 `configuration`, 10 `log` -- and one of them cites the window as a reading:
`cp-declared-window` with `signalKind: configuration`, `signalRef: durationMinutes`, value 120 min, which
`readDurationClaim` compares with the arithmetic of the window's samples. Nothing else about a window is a
claim in data.

The prose is a different population, and it is small. Outside the window and time fields, 22 strings in
the cases name a clock time; 3 of them are checkpoint descriptions, and 17 checkpoint descriptions carry a
duration word. The two spans v3.73 repaired -- `degradation window 09:12-09:30 UTC` in a log body and "the
two hours between the deploy at 09:00 and the revert at 11:00" in a checkpoint description -- are prose,
and the gate found them by asking about a parameter rather than about the window.

The decision is that no second data form is added. A window's two endpoints have one data home,
`window.start` and `window.end`; every statement that is a claim about the window -- the onset inside it,
the episode length the samples give -- is compared with that home; a `windowRef` that copied the endpoints
into a checkpoint would be a second statement whose agreement with the first would need the very check the
copy was meant to supply, which is the `preQualified` shape `signalRef` refuses one field over. A prose
mention stays description: a wrong time in a sentence is found by a reader, not by a rule, and the gate
does not claim to parse prose.

## Finding 748 — the rehearsal's fourth step: two reds were a red tree, and no third has appeared (O-087)

Five rehearsals of `install` / `build` / `typecheck` / `lint`, with every byte of every step captured,
gave three greens (`lint` at 267 s, 262 s and 263 s) and two reds, both at `lint` on a tree deliberately
carrying a red test. Each red ended in thirteen lines naming the claimant file, the test and the assertion
and ended `verify-site-proofs: FAILED -- 13 problem(s)`. The aggregate has eight members: `check-no-mock`,
`check-no-secrets`, `check-no-vendored-data`, `check-official-registry`, `check-no-absolute-paths`,
`check-no-unsafe-shell`, `verify-scorer-stability` and `verify-site-proofs`, and only the last reaches
through to the suite.

The entry's remaining subject was a red that no red tree caused. No run of this sequence has produced one,
and this round's rehearsal did not either: the round's own `pnpm lint` was green. So the decision is to
keep the report as it is. It names the step, the directory, the command and the exit code; the step's own
words are not in it because the runner inherits `stdio`, which is why they are streaming at the terminal
above the report at all. Copying a tail into the report would buffer a stream that is not buffered and
would be a copy of the step's words rather than a verdict. A red without a red tree opens a new entry with
whatever the report and the terminal gave it.

## Finding 749 — the worker cap stays derived from the CPU allowance, and the hook budget is the default (O-129)

Measured on this box on 2026-12-24: `availableParallelism()` reports 5, the cgroup v1 pair
(`cpu.cfs_quota_us` 400000, `cpu.cfs_period_us` 100000) allows 4 CPUs, and `workerCount(5, 4)` is **3**.
The history is four runs and one later reading: three consecutive full runs at 3 workers each failed four
or five different files with `STACK_TRACE_ERROR` while collection alone took 336 s; 2 workers was
**7,183 of 7,183** green with collection at 10 s; a later full run at the same 3 workers was **7,007 of
7,007** green in 92 s; and CI's 4-vCPU runner is green at the same derived count.

The two halves of the question are answered the same way: the cap stays a property of the CPU allowance.

- **No load-average or collection-time budget enters the count.** A cap read from `loadavg` would make
  the same tree's worker count depend on the host's other tenants -- the defect finding 297 removed one
  layer up, a number about the machine deciding a verdict about the tree. The 4-vCPU runner that is green
  at 3 workers never sees this box's contention.
- **No per-file hook budget is declared.** Four files carry a `beforeAll` hook (`check-user-guide` reads
  build mtimes, `fault-extraction-scripts` makes a temp directory, `fetch-official` starts a server,
  `step-process` measures a reap), none of them a package manager or compiler spawned in a hook, and the
  failures hit four or five different files and were absent in one run in four. A number set here would
  pin one afternoon's filesystem contention as a rule.

What is not claimed: that 3 workers is never red here. It was red three times in a row and green the
next reading; the count is an allowance, and the filesystem is not in it.

## Finding 750 — a receipt names the tree a gate measured; a ledger cannot carry its own digest (O-142)

The entry offered two answers to a round that measures a worktree and commits another state: refuse a
verdict while any tracked file is modified, or put the worktree's own digest into the round's ledger. The
tree already has a third answer, built before this entry was read: `verifiedTree` returns one of three
states -- `clean`, `dirty` with the HEAD tree and the sentence `the working tree differs from <sha>, so
what ran is a tree that cannot be pushed`, or `absent` -- `receiptDecision` withholds the receipt for a
dirty start (`starting-tree`), and `verify:local` prints `receipt: none — <why>`. `gate-receipt.test.ts`
holds both sides (`refuses a dirty tree, because what ran is content that cannot be pushed`;
`withholds on a dirty tree for the reason the tree gave, not a new one`), and `check-repository-table`
has refused an untracked path in both modes since v3.152.

Neither option as framed is taken.

- **A verdict is not refused for a tracked edit.** The edit-run-edit loop is what a round works in before
  it commits; a gate that went red on every dirty worktree would cost the round its feedback, and the
  receipt exists precisely to tell a verification of a tree from a run over a draft.
- **The ledger does not carry a worktree digest.** A digest written into a tracked file cannot name the
  tree that contains it: adding the row changes the digest it would state. The identity a reader can
  compare lives outside the record -- the receipt filed under `HEAD^{tree}` in `.git/rca-bench-verified/`,
  or the commit's own tree -- and a receipt exists only for a clean start.

What is not claimed: that a green `docs:check` on a dirty tree proves the numbers equal the eventual
commit. The guards that compare a number with the tree (the document counts and the repository table)
refuse a stale row, and the rest are readings taken when they ran; the ledger names its round and the
commit names its tree.

## Finding 751 — the six shard repositories now publish the slice as a release artifact, and the fetch reads it (O-002)

The open clause was one sentence: making the shards a source means having them publish an artifact
instead of populating a cache, which is a change in those repositories. The PAT is an administrator on
all six (`AgentiX-E/openrca-{telecom,bank,market}-{dates-early,dates-late,cloudbed-1,cloudbed-2}`), so
the change was made rather than called external: each `cache-dataset.yml` now grants `contents: write`,
archives `dataset/` as `slice.tar.gz`, writes a manifest with the archive digest and size, and creates or
replaces the `dataset-v1` release with `manifest.json` and `slice.tar.gz` (committed by Lambertyan).

All six runs succeeded on 2026-12-24:

| slice | bytes | sha256 |
| --- | ---: | --- |
| telecom-early | 1,037,283,986 | `975c0d14…79a00` |
| telecom-late | 1,166,565,675 | `7df1d3c5…6692b` |
| market-cb1 | 1,410,858,813 | `bc458e91…5354b` |
| market-cb2 | 1,470,460,524 | `0a832c0b…e449a` |
| bank-early | 1,518,274,185 | `37de3d67…0feaa70` |
| bank-late | 1,233,009,394 | `34a770c3…7dc54` |

Every slice compressed under GitHub's 2 GB per-asset ceiling, so one asset per shard is enough; the
workflow refuses an archive above 2 GB instead of silently splitting it. The registry now holds **17
assets, 17 pinned, 6 declared unfetchable**: the six slices are fetchable under `openrca-1.0`, and the
former notFetchable entry is gone. `fetch-official.mjs` reads `.tar.gz` by URL suffix and extracts with
`tar -xzf`; a real fetch of telecom-early verified 1,037,283,986 bytes against the pin, extracted a
5.6 GB tree, and removed the archive. `fetch-official.test.ts` builds a real `.tar.gz` and asserts the
same path; the L4 table row for `openrca-1.0` is `pinned` with no reading yet, and the table now says
four of nine targets can carry a reading.

What is not claimed: that a round trip has been scored against the OpenRCA slices yet. The fetch and
extraction are measured; the reading is the next step.

## Finding 752 — all five Chaos Mesh kinds inject on a kind cluster on a GitHub runner (O-003)

The entry's alternative was a cluster runner, and the runner can host one: `.github/workflows/injection-cluster.yml`
provisions a one-node kind v0.33.0 cluster on `ubuntu-latest`, installs Chaos Mesh 2.8.10 with
`containerd` at `/run/containerd/containerd.sock`, creates a labeled `checkout` pod with an `emptyDir`
at `/data`, and runs `scripts/verify-injection-on-cluster.mjs`. The first run (`51518707283`) passed
`cpu`, `memory`, `delay` and `loss` (`AllInjected`) and failed on `disk`:

> `admission webhook "viochaos.kb.io" denied the request: Spec.Errno: Invalid value: 0: action fault: errno 0 is not supported`

Two real defects were found and fixed:

- **`disk` emitted no `errno`.** `IOChaos` with `action: fault` is refused unless `errno` is a supported
  non-zero error. `ioSpec` now emits `errno` (EIO 5 by default, `positiveIntegerOr`), and `injector.test.ts`
  fails first on a missing `errno` and pins default, override, zero, fractional and string cases.
- **The status reader looked for a field the CRD does not have.** Chaos Mesh v2.8.10's status has
  `conditions[]` with `type: AllInjected` and `status: True`, and `experiment.desiredPhase`; there is no
  `status.experiment.phase`. `readInjectionStatus` now reads `status.conditions[]` (a `True` applied
  condition is a verdict; `Failed` is `false`; `False`/`Unknown` are unverifiable), keeps the older
  nested shapes only as a fallback, and has three tests written before the change.

Run `51519114893` then passed **5 of 5**: `cpu`, `memory`, `disk`, `delay`, `loss`, each phase
`AllInjected`. The workflow stays out of `ci.yml` because a Helm install plus kind is minutes of
setup; `scripts-are-classified.test.ts` registers the runner as a tool with no `process.exit` site, since the
unit suite cannot provision a cluster.

What is not claimed: that an injected fault reached the official scorer end to end (the milestone's
second half). Applying and reading back are measured; case generation from a live cluster is open.

## Finding 753 — the five other score targets have public endpoints now verified; O-001 stays open

O-001 said the six remaining targets have no automated fetch. Web research on 2026-12-24 found and
verified these endpoints; none is a single archive the current `fetch-official` can fetch, which is why
the entry stays open rather than being called external:

| target | verified endpoint | size / shape |
| --- | --- | --- |
| openrca-2.0 | Hugging Face `anon-ops/ops-lite` at `581eba39…` (entry mirror `PolarBear2026/OpenRCA-2.0` is a private copy) | 455 instances, 544 files, ~0.34 GB, apache-2.0 |
| rca100 | `https://aiops-benchmark.oss-cn-hongkong.aliyuncs.com/rca/rca100/v1.1/` (README, `cases/t001/task.json`, `summary.json`, `manifest.txt` all HTTP 200; `answer_key/` is restricted) | 103 tasks, ~3.43 GB, individual objects, CC BY-NC-SA 4.0 |
| aiops2025 | GitLab `aiops-live-benchmark/agenticopseval` `AIOps2025/` (18 `2025-06-DD.tar.gz` + `checksums.md5`, HTTP 200 with gzip magic) | 400 cases, ~11.9 GB, CC BY-NC 4.0 |
| cloud-opsbench | Hugging Face `LLM4Ops/Cloud-OpsBench` at `6318b7dc…` (v1.0.1, MIT) | 27,110 files, benchmark snapshots |
| itbench | Hugging Face `ibm-research/ITBench-Lite` at `d0916b08…` (Apache-2.0) | 692 files, ~1.9 GB |

OpenRCA 1.0 is no longer in this list: finding 751 made it fetchable. What remains for O-001 is a
fetch mode for non-archive shapes (Hugging Face trees, object listings) and an L4 round trip per target.

## Finding 754 — the 92nd reading, and `lane-drift` eligible 42 -> 43

Run `51531477605` (commit `1455e3af42e13e83960018845543015d33226102`, **10 of 10 jobs success**,
96 steps, 2 of 10 jobs carrying a machine line) is the **92nd** reading in
`golden-master/ci-readings.json`. Both machine lines report 4 CPUs: `sensitivity` at load 1.64 and
`batteries` at load 1.65, with 16,366,604 kB of memory. `lane-drift` now prices 43 eligible readings
(50..92) instead of 42, and `lane-drift.test.ts` asserts 43; the reading of the commit that ships this
round is recorded next.

## Finding 755 — `answer-key-isolated` rejected upstream's own task text

The first round trip over a real OpenRCA 1.0 slice failed the structural contract with
`answer-key-isolated (query.csv leaks the answer key)`. The rule was a phrase test:
`/root cause component|root cause reason|root cause occurrence/i` over the whole `query.csv`. Upstream
writes every one of its 51 Telecom task instructions with one of those three phrases -- *"identify the
root cause reason"* -- because the task names the criterion it asks for. The rule therefore refused
**51 of 51** real tasks: it had only ever been exercised on this repository's own queries, which avoid
the phrases.

The rule is now the conjunction it always meant: a cell leaks only when it names a criterion **and**
carries the value that criterion scores in the same cell. The structured whole-cell comparison
(`task-carries-no-scored-value`) is unchanged. Two tests were written first: one accepts an upstream-style
task that names the criterion it asks for (`"Your task is to identify the root cause reason for the
failure during this period."`), and one fails a prose cell that puts the phrase beside the scored value
(`"The root cause component is order"`); the existing `"root cause component: order"` test still fails.
The `fixture-does-not-answer-itself.test.ts` note was updated to say its fixture is stricter than the
structural rule, and the target page was corrected separately (finding 757).

## Finding 756 — OpenRCA 1.0 round trip: 22 of 22 cases at `oracle=1.00` on the early Telecom slice

`scripts/fetch-official.mjs --asset <id>` now selects one asset of an anchor (the six slices total
7.8 GB compressed and ~34 GB extracted, which no single runner holds); two tests pin the selection and
the refusal naming the anchor's other assets. A real fetch of `openrca-telecom-dates-early` verified
1,037,283,986 bytes and extracted 5.6 GB.

Two scripts complete the path for a corpus whose telemetry is one table per date and whose labels are two
unkeyed CSV tables:

- **`scripts/gen-openrca-cases.mjs`** joins upstream's `query.csv` and `record.csv` by row order and
  refuses any pair the text itself contradicts: the task's two `HH:MM` readings must equal
  `openRcaTimePeriod(record.datetime)`, the task must name the record's day and year, and the case id
  must be unique. It found **22** cases of 51 label rows inside the slice's five dates
  (`2020_04_11`, `05_22`, `05_23`, `05_24`, `05_25`), **0 refused**. Fourteen tests drive the success
  path and each refusal.
- **`scripts/openrca-roundtrip.mjs`** slices each date's metric and trace tables in one pass per table,
  normalises the wide `metric_app.csv` into four long readings per row, ingests with zero quarantine,
  checks the ingest signal count against the rows kept, exports to `openrca-1.0`, runs the fourteen
  structural checks and scores with the pinned official rule. Nine tests drive a small slice, the
  two-case single-pass slicing, and each failure branch. Its own `argValue` initially ignored
  `countRefusal`'s returned sentence, so `--heap-budget abc` became `NaN`; the flag test caught it and
  the reader now matches `check-official.mjs`'s.

The measured run: **22 of 22 cases** at `oracle=1.00`, **0 failed**, **18,139,951 signals**, 131 case
files, 51,861,093 table rows read and 18,137,752 kept (the 2,199-signal difference is the 733 kept wide
`metric_app` rows expanded to four readings), peak heap 3,837 MB (`telecom-2020_05_24-0147`), slowest
case 21.3 s (`telecom-2020_05_23-0152`), 346.7 s of case work inside 8 min 4 s wall time. Both scripts
are registered `gate`; `gate-sites.json` moves 157 -> 160 sites and 177 -> 180 calls, and the
`sensitivity-costs.json` witness lines for `fetch-official.mjs` move with it.

What is not claimed: the other five slices have not been run, the workflow does not fetch the labels or
run this round trip on a runner yet, and `oracle=1.00` says the export is scorable against real
telemetry, not that a solver was right.

## Finding 757 — the OpenRCA 1.0 contract page still described the onset column and the old phrase rule

The page `docs/targets/openrca-1.0.md` listed `query-header` as
`instruction_id,query,occurrence_datetime`, said the prediction's onset "must equal
`occurrence_datetime` in query.csv", and described `answer-key-isolated` as a literal-token check. All
three were stale: the header has been `instruction_id,query,occurrence_window` since the onset column
was replaced by the half-hour window, the prediction's onset is checked against that window, and the
rule now requires the criterion beside its scored value (finding 755). The four lines were corrected.

## Finding 758 — the 93rd reading, and `lane-drift` eligible 43 -> 44

Run `51545818799` (commit `e348b741ce6e47338e002748dcedea9b5781df17`, **10 of 10 jobs success**, 96 steps,
2 of 10 jobs carrying a machine line) is the **93rd** reading in `golden-master/ci-readings.json`. Both
machine lines report 4 CPUs: `sensitivity` at load 0.62 with 16,366,600 kB of memory and `batteries` at
load 1.78 with 16,366,596 kB. `lane-drift` now prices 44 eligible readings (50..93), and
`lane-drift.test.ts` asserts 44.

## Finding 759 — a slice can keep its telemetry under a cluster directory

OpenRCA's Market system splits into two clusters, and the shard layout keeps upstream's path:
`Market/cloudbed-1/telemetry/<date>`, where Telecom and Bank are `<System>/telemetry/<date>`. Both OpenRCA
scripts assumed the one-level shape: `gen-openrca-cases.mjs` looked for a directory with a `telemetry`
child at depth one and refused the Market slice with `holds 0 system(s) with a telemetry directory`, and
`openrca-roundtrip.mjs` joined `<system>/telemetry` directly.

`gen-openrca-cases.mjs` now finds the telemetry root at depth one or two, keeps the first component as the
`system`, writes `slice.telemetryRoot` into the descriptor and builds the case id from the full root slug
(`market-cloudbed-1-2022_03_20-0909`), so two clusters that fault in the same minute cannot share one id.
`openrca-roundtrip.mjs` reads `slice.telemetryRoot` (falling back to `<system>` for older descriptors) and
refuses a root that resolves outside the slice. Three tests in `gen-openrca-cases.test.ts` (one new, two
moved from `system(s)` to `telemetry root(s)`) and two in `openrca-roundtrip.test.ts` drive the new shape
and both refusals.

## Finding 760 — a trace span with no source component quarantined the case

The first round trip over `telecom-dates-late` failed 7 of 29 cases with
`N row(s) quarantined, first at trace/trace_span.csv line ...: missing service name`. The rows are real
and have no identity: Telecom's late dates carry spans whose `callType` is `CSF` or `FlyRemote` and whose
`cmdb_id` and `dsName` are both empty. `openrca-roundtrip.mjs` wrote them with an empty `service`, and the
ingest refuses a trace signal with no service.

The slicer now drops a trace row whose `cmdb_id` is empty and counts it per table as `dropped`, so the
report states `total = kept + dropped` instead of the row vanishing. Naming it after a placeholder would
invent an entity. One test was written red first: a slice with one good span and one `CSF` row with an
empty `cmdb_id` still scores 1.00, its table reads `{ total: 2, kept: 1, dropped: 1 }`, and only the good
row is written. Across the slice **197** rows were dropped (184 on 2020_05_27, 13 on 2020_05_28) of
60,063,997 read.

## Finding 761 — the Telecom corpus round-trips completely: 51 of 51 cases at oracle=1.00

`telecom-dates-late` (six dates, 1,166,565,675 bytes verified) holds **29** of the 51 Telecom label rows,
0 refused; with `telecom-dates-early`'s 22 that is all 51. After findings 759-760 the slice round-tripped
**29 of 29 at `oracle=1.00`**, 0 failed: **22,808,039 signals**, 174 case files, 60,063,997 table rows
read / 22,805,114 kept / 197 dropped, peak heap 3,608 MB (`telecom-2020_05_27-0539`), slowest case 19.6 s
(same case), 417.2 s of case work inside 9 min 44 s wall time. The two Telecom slices together are
**51 of 51 at `oracle=1.00`**. `docs/target-formats.md`'s L4 row now says so.

## Finding 762 — the three OpenRCA 1.0 systems do not share a telemetry schema

Running the round trip on the next slice found that the script's table adapter is Telecom's alone. The
headers, read from the pinned revision `7a29a7c3600cc07b7760a6c5097d36ac8573f039`:

| system | metric tables | trace columns |
| --- | --- | --- |
| Telecom | wide `metric_app.csv` (`serviceName,startTime,avg_time,num,succee_num,succee_rate`) and long `metric_{container,middleware,node,service}.csv` (`itemid,name,bomc_id,timestamp,value,cmdb_id`) | `callType,startTime,elapsedTime,success,traceId,id,pid,cmdb_id,dsName,serviceName` |
| Market | long `metric_{container,mesh,node,runtime}.csv` (`timestamp,cmdb_id,kpi_name,value`) and wide `metric_service.csv` (`service,timestamp,rr,sr,mrt,count`); no `metric_app.csv` | `timestamp,cmdb_id,span_id,trace_id,duration,type,status_code,operation_name,parent_span` |
| Bank | wide `metric_app.csv` (`timestamp,rr,sr,cnt,mrt,tc`, where `tc` holds `ServiceTest1`-style names) and long `metric_container.csv` | `timestamp,cmdb_id,parent_id,span_id,trace_id,duration` -- no span name and no status column |

`openrca-roundtrip.mjs` failed the first Market slice with `2022_03_20/trace_span.csv: no 'startTime'
column`. The four Market and Bank slices hold 70 + 78 + 80 + 56 = **284** label rows (all inside their
dates) and have not been round-tripped; Market and Bank also ship `log/` tables (up to 3.2 GB a date for
Market's `log_proxy.csv`) that the adapter does not read. Bank's trace has no span name or status column,
so writing those two IR fields is a decision about what the corpus says, not a column rename. O-149
records the limit; O-001's bracket is unchanged.


---

## Finding 763 — the 94th reading

Run `51557676841` (commit `e77321accb2d…`, 10 of 10 jobs, 96 steps, 2 of 10 machine lines; `sensitivity`
load 1.00, `batteries` load 1.77, 16,366,600 kB) is recorded in `golden-master/ci-readings.json`, and
`lane-drift` now prices **45** eligible readings (50..94). `packages/core/test/lane-drift.test.ts` asserts
the new count and reads the 94th as the run of the commit that ships the full six-slice corpus.

## Finding 764 — the three systems' metric and trace tables are adapted to one layout

`openrca-roundtrip.mjs` recognised only Telecom's columns (finding 762), so the four Market and Bank
slices could not be sliced. It now carries a `SCHEMAS` entry per system and writes every adapted metric
table as `timestamp,service,metric,value,node` and every adapted trace as
`timestamp,trace_id,span_id,parent_span_id,service,span_name,duration_ms,status`:

| system | wide metric tables (one reading per numeric column) | long metric tables | trace differences from Telecom |
| --- | --- | --- | --- |
| Telecom | `metric_app.csv`: `startTime`, `serviceName`, readings `avg_time,num,succee_num,succee_rate` | `timestamp`, `cmdb_id`, `name`, `value`, node `bomc_id` | `success=true` → `OK`; span name `callType:dsName` |
| Market | `metric_service.csv`: `timestamp`, `service`, readings `rr,sr,mrt,count` | `timestamp`, `cmdb_id`, `kpi_name`, `value`, no node | `status_code` mapped to `OK` for `0`/`200`/`Ok`, any other integer to `ERROR`, other text left empty; span name `operation_name` |
| Bank | `metric_app.csv`: `timestamp`, `tc`, readings `rr,sr,cnt,mrt` | `timestamp`, `cmdb_id`, `kpi_name`, `value`, no node | no span name column → literal `unknown`; no status column → empty |

Three properties the tables forced, each a line that would have corrupted every later column:

- **Quoted metric names.** Market's `metric_mesh.csv` and Bank's `metric_container.csv` write
  `"istio_tcp_sent_bytes.UF,URX"`; a plain `split(',')` shifted the row by one column. `cells()` parses
  RFC 4180 quoting and `cellText()` re-quotes on write, so the adapted file carries the same name.
- **Seconds or milliseconds in one column.** Bank's `2021_03_12` trace writes epoch milliseconds (13
  digits) while its other dates and all its metric tables write seconds; `epochMs()` normalises below
  `1e11` by multiplying by 1000.
- **A missing column is refused, not guessed.** An unknown system fails with `no telemetry schema for
  system 'X'`; a trace table missing a declared column fails with `<date>/<table>: no '<column>' column`.
  Bank's missing span name is the literal `unknown` -- the vocabulary the repository already uses for an
  absent type -- rather than a name derived from an id.

Three tests were written red first (`openrca-roundtrip.test.ts`: Market tables with a quoted name and
three status encodings, Bank tables with a nameless span and a millisecond timestamp, and the two
refusals). With them Market's two slices round-tripped clean: `cloudbed-1` **70 of 70 at `oracle=1.00`**
(25,183,492 signals, 420 case files, 33,615,556 rows read / 20,384,740 kept, peak heap 3,605 MB, slowest
case 17.0 s) and `cloudbed-2` **78 of 78 at `oracle=1.00`** (28,202,606 signals, 468 files, 32,428,903
read / 22,462,237 kept, peak 3,415 MB, slowest 12.9 s), with nothing dropped.

## Finding 765 — a half-hour that crosses midnight ended before it began

`gen-openrca-cases.mjs` built the window from the record's date and the two clocks. For Market's
`23:30 to 00:00` instruction it paired `00:00` with the *start* date, so `window.end` was 2020-04-10
16:00Z against a `window.start` of 2020-04-11 15:30Z -- a window ending 23.5 hours before it opened.
The 23:30 cases of `cloudbed-1` were the two of its fifteen failures that no shared window could
explain. The period string names both wall clocks in full, so the parser now derives both ISO instants
from the split halves (`startWall`, `endWall`) at `+08:00`. The test (written first) asserts
`{ start: '2020-04-11T15:30:00.000Z', end: '2020-04-11T16:00:00.000Z' }` for a 23:30 label, and after
regenerating, all 284 Market and Bank descriptors have `end > start`.

## Finding 766 — two cases sharing a half-hour left the second with no rows

Market's `task_3` asks about *two failures* in one window, so several cases share a half-hour: 13 pairs
in `cloudbed-1`. The slicer used `windows.find(...)` and wrote each row to the first matching case only;
the second case's slice held a header and nothing else and failed with `no rows fell inside the window`
(13 of the 15 failures in the first `cloudbed-1` run). The slicer now filters every matching window and
writes the adapted row to each, while `rows.kept` still counts the source row once. The test written
first gives two cases the same window and expects both to hold the same two lines and 6 signals.

## Finding 767 — Bank round-trips both slices and the whole corpus is 335 of 335

With the adapter and the two window repairs, Bank's slices round-tripped clean with nothing dropped:
`dates-late` **56 of 56 at `oracle=1.00`** (39,848,806 signals, 168 case files, 104,594,963 rows read /
36,696,821 kept, peak heap 4,399 MB, slowest case 38.7 s) and `dates-early` **80 of 80 at `oracle=1.00`**
(39,254,829 signals, 240 files, 115,398,234 read / 36,329,369 kept, peak 3,864 MB, slowest 30.0 s).
Telecom was re-read through the same normaliser to keep its 51-case claim current: early 22 of 22
(18,139,951 signals, 51,861,093 read / 18,137,752 kept) and late 29 of 29 (22,808,039 signals, 60,063,997
read / 22,805,114 kept / 197 dropped).

Across the six shard slices that is **335 of 335 at `oracle=1.00`**, 0 failed: **397,962,746** rows read,
**156,816,033** kept, **197** dropped, **173,437,723** signals, **1,601** case files. `O-149` is closed
by this finding and `docs/target-formats.md`'s L4 row states the six-slice total. What the adapter still
does not read is Market's `log_proxy.csv` (3.2 GB a date) and Bank's `log_service.csv` -- their quoted
bodies can span lines, which the line-at-a-time reader cannot parse; that limit is entered as **O-150**.
The live list reads **11** entries open and **139** closures (150 = 11 + 139); O-001's bracket now says
all six OpenRCA 1.0 slices round-trip and the five remaining score targets still lack a fetch mode.

## Finding 768 — the 95th reading

Run `51620943595` (commit `1ab8b6ae5862…`, 10 of 10 jobs, 96 steps, 2 of 10 machine lines;
`sensitivity` load 1.09, `batteries` load 1.63, 16,366,600 kB) is recorded in
`golden-master/ci-readings.json`, and `lane-drift` now prices **46** eligible readings (50..95).

## Finding 769 — the log tables are read through a streaming RFC 4180 parser

Market's `log_proxy.csv` and `log_service.csv` and Bank's `log_service.csv` carry
`log_id,timestamp,cmdb_id,log_name,value`; the `value` column is quoted and its body can span
lines, so the line-at-a-time reader that serves metrics and traces splits one record into several.
Market's proxy log alone is 3.0 GB and 8.3 million records for a date. `csvRecordParser()` is a
character state machine fed 64 KiB at a time: it follows RFC 4180 quoting (doubled quotes, commas
and newlines inside quotes), normalises a CR or CRLF inside a quoted body to one LF (the IR reader
normalises both to `\n`), skips blank records, and refuses an unterminated quote at end of file.
`SCHEMAS[system].log` names `time`, `service` and `body`; adapted rows write
`timestamp,service,message`, a row whose `cmdb_id` is empty is counted as `dropped` rather than
written (the ingest would quarantine it), and every window matching a row receives it. Telecom
declares `log: null` and a `log/` directory under it is refused by name.

Four tests were written red first in `openrca-roundtrip.test.ts`: Market's multi-line quoted body
with doubled quotes and a CRLF, Bank's seconds epochs and a row with an empty body, a 65,500-character
body crossing a 64 KiB read boundary, and the three refusals (unterminated quote, missing `value`
column, a log table under a system with no schema). The suite now holds 20 tests. The new refusal is a proved
unguarded throw: `gate-sites.json` re-derived to **160** failure sites and **121** throws (88 unguarded),
and the sensitivity table was re-measured at **267 of 267** claims across 71 files.

## Finding 770 — one buffer per sliced file instead of one write per row

The slicer opened a write stream per case and table; Market's log pass holds 32 case directories
open at once and writes a hundred thousand rows per case. Writing each row as its own stream write
spent the pass in the thread pool: at 4 m 55 s the first run of `cloudbed-1` had written 3.75 GB
and had not finished the first date. Each writer now accumulates lines and flushes once at 1 MiB
with `writeSync`, so a pass issues one system call per MiB instead of one per row.

## Finding 771 — Market round-trips both slices with the log tables

`cloudbed-1`: **70 of 70 at `oracle=1.00`**, 0 failed -- 44,343,108 signals (+19,159,616 over
v3.207), 560 case files (+140, two log files per case), 59,388,046 rows read / 35,803,145 kept,
0 dropped; the log tables contribute 25,772,490 read / 15,418,405 kept. Peak heap 3,601 MB,
slowest case 45.0 s, wall 38 m 44 s.
`cloudbed-2`: **78 of 78 at `oracle=1.00`**, 0 failed -- 55,083,103 signals, 624 files,
62,007,223 rows read / 43,655,524 kept, 0 dropped; log tables 29,578,320 read / 21,193,287 kept.
Peak heap 3,533 MB, slowest case 57.2 s, wall 49 m 36 s. Each case's eight files are five metric
tables, one trace table and the two log tables.

## Finding 772 — Bank round-trips with logs, Telecom re-reads, and six slices hold 335 of 335

Bank `dates-early`: **80 of 80 at `oracle=1.00`** -- 42,765,595 signals, 314 files,
125,802,675 rows read / 39,596,596 kept, 0 dropped; log tables 10,404,441 read / 3,267,227 kept.
Peak heap 4,020 MB, slowest 39.5 s, wall 27 m 24 s.
Bank `dates-late`: **56 of 56 at `oracle=1.00`** -- 43,853,743 signals, 224 files,
115,097,031 read / 40,389,448 kept, 0 dropped; log tables 10,502,068 read / 3,692,627 kept.
Peak heap 4,427 MB, slowest 46.7 s, wall 28 m 48 s. Bank's log table is `log_service.csv`; a case
has four files (wide app, long container, trace, log) with no `metric_node`/`metric_mesh` equivalent.
Telecom was re-read through the same normaliser and is unchanged: early 22 of 22 (18,139,951
signals, 131 files, 51,861,093 read / 18,137,752 kept) and late 29 of 29 (22,808,039 signals,
174 files, 60,063,997 read / 22,805,114 kept / 197 dropped); its slices carry no `log/` directory.

Across the six shard slices: **335 of 335 at `oracle=1.00`**, 0 failed -- **474,220,065** rows read,
**200,387,579** kept, **197** dropped, **226,993,539** signals, **2,027** case files; the log tables
contribute **76,257,319** rows read / **43,571,546** kept / **0** dropped. `O-150` is closed; the
live list reads **10** entries open and **140** closures (150 = 10 + 140); O-001 and the L4 row
carry the new totals.

## Finding 773 — the 96th reading, and `lane-drift` eligible 46 -> 47

Run `51760863943` (commit `687dc7a117824e2f7fba2b06b36495e0110d2642`, **10 of 10 jobs
success**, 96 steps, 2 of 10 jobs carrying a machine line) is the **96th** entry in
`golden-master/ci-readings.json`. Both machine lines report 4 CPUs: `sensitivity` at
load 1.68 with 16,366,600 kB of memory and `batteries` at load 1.63 with 16,365,588 kB.
`lane-drift` now prices 47 eligible readings (50..96), and `lane-drift.test.ts` asserts 47.

## Finding 774 — the eight OpenRCA 1.0 label tables are pinned assets

The six slices shipped telemetry only. Their labels are eight CSV tables upstream keeps
beside the telemetry: `query.csv` and `record.csv` for Telecom, Bank, Market cloudbed-1
and Market cloudbed-2. They are now assets of the `openrca-1.0` anchor in
`golden-master/official-assets.json`, each pinned at the same Hugging Face mirror revision
the slices were cut from (`cdreetz/OpenRCA`, `7a29a7c3600cc07b7760a6c5097d36ac8573f039`),
with measured bytes and sha256: Telecom 20,356 / 3,030, Bank 56,803 / 8,668, Market 1
33,649 / 5,356, Market 2 36,012 / 6,027. `extractsTo` is null because a CSV is not an
archive, the licence and source match the slices, and the registry holds 25 fetchable
assets in 15,579 bytes -- still under the metadata ceiling of 20,000 bytes. The registry
check prints `25 asset(s): 25 pinned, 6 declared unfetchable`.

## Finding 775 — `fetch-openrca-labels.mjs` resolves the name the fetcher cannot know

`fetch-official.mjs` saves a verified download under its asset id; `gen-openrca-cases.mjs`
reads the labels as `query.csv` and `record.csv` in one directory. Neither should learn
the other's naming rule. `scripts/fetch-openrca-labels.mjs` owns the mapping: six slice
ids to four systems (early and late slices of one system share its labels; the two Market
clusters do not), two label asset ids per slice, and two renames after the fetcher
returns. It spawns `fetch-official.mjs` with the registry pins (forwarding `--registry`
for tests), so the digest check, retries and the 8 MiB-chunk hash stay in one script.
`--plan` prints the two ids and exits 0, which makes the mapping assertable against the
committed registry without the network.

All refusals go through one `fail()`, so `gate-sites.json` moves from 160 to **161 sites
across 72 of 111 scripts** (`excluded.zero` 20 -> 21, calls 180 -> 182, the plan exit
being the literal zero). `fetch-openrca-labels.mjs` is classified `gate` in the register;
`gate-costs.json` re-measured **72 of 72 gates caught** (was 71). Ten tests in
`fetch-openrca-labels.test.ts` cover: six slices and two registry-held ids each, the
pinned URLs and their common directory, early/late pairing, the two distinct Market
clusters, missing `--slice`, an unknown slice, a flag without a value, missing `--out`,
a loopback download renamed to the two names, and a 404 on `record.csv` failing by asset
name. A real fetch through the registry pins reported `VERIFIED` 20,356 bytes and 3,030
bytes and wrote both names.

## Finding 776 — `official-data.yml` dispatches one OpenRCA 1.0 slice

`workflow_dispatch` now offers `openrca-1.0` among the anchors and a `slice` choice whose
six options are the registry's slice ids (default `openrca-telecom-dates-early`). The
fetch step branches: the OpenRCA arm adds `--asset "$SLICE"`, and the step exports `tag`
(the slice id for OpenRCA, the anchor otherwise) so the uploaded artefact is named
`<slice>-round-trip` instead of six slices sharing `openrca-1.0`. A guarded step fetches
the labels into `$LABELS` (`$RUNNER_TEMP/labels`, outside the report directory the
artefact uploads); guarded steps derive descriptors from `$OFFICIAL_DIR` and `$LABELS`
and run `openrca-roundtrip.mjs` under `--max-old-space-size=12288` and a 240-minute
bound. The three RCAEval-only steps carry the inverse guard. The six slices share one
concurrency group because they share one anchor, and the header says so.

`official-data-openrca.test.ts` holds five rules with six mutation controls (12 tests):
dispatch coverage against the registry, the OpenRCA steps' guards/flags/bounds, the
inverse guards, the artefact tag, and the labels directory outside `REPORTS`.
`official-data-destination.test.ts` grows from 17 to 19 tests: the path rule now reads
every `fetch-official.mjs` invocation (each `--out` must be `$OFFICIAL_DIR` or `$LABELS`,
the corpus arm reports `$PINS`), a mutation moves the label fetch to a literal path, and
the executed naming step asserts `OPENRCA_CASES`, `OPENRCA_SCORES` and `LABELS` under the
runner's temp root.

## Finding 777 — the workflow header and O-001 no longer say the runner cannot run OpenRCA

The header's section titled "What this workflow does not fetch" said the six shard
releases' round trip was not run here (true when finding 751 recorded it) and pointed
only at the unfetchable five. It now says what a scheduled run fetches and what a
dispatch fetches, keeps the unfetchable five pointed at the registry, and adds the
labels-outside-the-artefact fact. `workflow-claims.test.ts` was rewritten to assert the
dispatch sentence and the round trip rather than the absence; the old "does not claim a
nonexistent workflow handles OpenRCA" assertions remain. `O-001` moves from 17 to 25
fetchable assets and names `fetch-openrca-labels.mjs`; still five remaining score
targets, so O-001 stays open.

## Finding 778 — the dispatched OpenRCA slice round-trips on the runner: 22 of 22 at `oracle=1.00`

`official-data.yml` run `51768653496` was dispatched on `master` with anchor `openrca-1.0` and
slice `openrca-telecom-dates-early`, after the commit that ships findings 773-777. The job
started 2026-12-25T10:16:51Z and finished 10:24:55Z (8 m 04 s), **success**. The three
RCAEval-only steps were skipped (both descriptor and round-trip steps, and the aggregate table
step); the label fetch, OpenRCA descriptor derivation and OpenRCA round trip all succeeded.
The uploaded artefact is named `openrca-telecom-dates-early-round-trip` (4,410 bytes) and holds
exactly `openrca-cases.json` (22 descriptors), `openrca-scores.json` and `pins.json` -- no
`query.csv` or `record.csv`, so `$LABELS` stayed outside the artefact.

The score report: **22 declared / 22 scored / 0 failed**, `oracle` min = max = mean = 1 with
distribution `{1: 22}`, **18,139,951 signals**, **131** case files -- the same totals as the
local early Telecom run (finding 756). The runner measured **6,063 MB** peak heap against the
12,336 MB budget (`NODE_OPTIONS=--max-old-space-size=12288`), the slowest case 24.8 s and
346,521 ms of case work. That peak is 58% higher than the 3,837 MB measured locally
(finding 756), which is why the heap was declared at 12288 rather than sized from one day.

This is the first observed runner execution of an OpenRCA 1.0 slice through the new dispatch
path. It does not say anything about the other five slices' wall clock on a runner, nor about
the five unfetchable targets; O-001 stays open for those.

## Finding 779 — the 97th reading, and `lane-drift` eligible 47 -> 48

Run `51770408069` (commit `ec7a55ecad03ac13b68812ad1ab74ac3d4ccdb7b`, **10 of 10 jobs success**,
96 steps, 2 of 10 jobs carrying a machine line) is the **97th** reading in
`golden-master/ci-readings.json`. Both machine lines report 4 CPUs: `sensitivity` at load 1.42 and
16,366,604 kB, `batteries` at load 1.50 and 16,366,600 kB. `lane-drift` now prices **48** eligible
readings (50..97) and `lane-drift.test.ts` asserts 48; the reading of the commit that ships this
round is recorded next.

## Finding 780 — the five-target endpoint table was a first page, not the listing

Finding 753 recorded the five remaining score targets' endpoints from the Hugging Face tree API and
reported `openrca-2.0` as 544 files / ~0.34 GB and `itbench` as 692 files / ~1.9 GB. Both were the
first page: the tree endpoint returns at most 1000 entries and hands the next page in a
`Link: rel="next"` header, and 544 files + 456 directories is 1000, as is 692 files + 308
directories. Walking every page on 2026-12-25 reads:

| target | repository at revision | files | bytes | pages |
| --- | --- | ---: | ---: | ---: |
| openrca-2.0 | `anon-ops/ops-lite@581eba39d0bf` | 6,374 | 2,872,924,770 | 7 |
| cloud-opsbench | `LLM4Ops/Cloud-OpsBench@6318b7dc5004` | 27,110 | 3,841,554,302 | 42 |
| itbench | `ibm-research/ITBench-Lite@d0916b08ba42` | 3,840 | 31,034,154,126 | 5 |

Cloud-OpsBench's file count happened to match the earlier figure; its byte total is now stated with
the page count behind it. The `openrca-2.0` entry's reason in `golden-master/official-assets.json`
also said PAVE-style annotations "are not published as a bulk archive"; the repository's README and
its 455 case directories carry `label.json` and `causal_graph.json` beside the ten telemetry files,
plus a `manifest.jsonl`, so that reason was withdrawn with the entry: the three targets moved out of
`notFetchable` into the tree registry of finding 781.
