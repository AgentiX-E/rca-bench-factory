## v3.158 — a claim's price is the test that can see it

**The imbalance was never the partition.** v3.157 divided the sites battery by a committed cost table, and the
table was balanced to 0.1%; reading 53 read the two shards **306 s / 362 s** and reading 54, on the same tree,
**427 s / 303 s**. Priced by its own per-file rows, the same partition was 16.1% apart and then 30% apart. The
round's own conclusion was that a static table cannot balance a quantity that is not stable -- and the quantity
was the wrong one. It was not the partition that varied. It was **what a claim cost**.

**A claim cost a whole file.** A mutant run replaces one exit with success and asks whether anything notices; the
answer is the exit code, so the run is a run of the claimant, and its price is the claimant's runtime. A file
with thirty claims therefore cost thirty runs of itself, and a file's price was its own runtime multiplied by its
claim count. Measured in the table v3.157 shipped: 68 claimants, 2,632 s of child time, and two of them --
`ci-budget.test.ts` (30 claims, 620.8 s) and `publish.test.ts` (29 claims, 565.0 s) -- were **45%** of the whole
battery. A partition cannot make 45% smaller; it can only decide which half pays it.

**The report already knew which test it was.** A mutant run writes vitest's JSON report, and the report names the
test that failed. That name is the whole of the answer: the claim is "some test depends on this exit", and the
test that went red is the one that does. So the report is read for the failed test's title, the table records it
beside the claim, and the next run of that claim is pointed at that one test with `--testNamePattern`.

The principle is not new here: finding 658 applied it to the 83 rows of the backend-support battery and measured
**347.0 s -> 53.2 s** with 83 of 83 verdicts identical. What is new is *where the name comes from*. Those rows
carried the test's name, so the instrument could read it out of the row. A site does not carry one -- nothing in
`gate-sites.json` says which test would notice -- so the name has to be measured, recorded, and re-checked on
every run. That is the missing half, and it is the half the table is for.

**The aim can only make a run cheaper, never a claim truer.** Three verdicts, and the asymmetry between them is
the design:

- an aimed run that goes red **on the aimed test**, with the mutant recorded, is the evidence the whole run would
  have given -- one test depended on this exit;
- an aimed run that **passes** is not evidence of anything, because the file's other tests were never run, so the
  claim is measured again against the whole file;
- an aimed run that goes red **on some other test** is treated the same way: the aim matched something and the
  run failed, and neither fact says the witness noticed.

The fallback is the pre-v3.158 instrument, so a table that has gone stale -- a test renamed, a suite rewritten --
costs a whole-file run and never a wrong verdict. The summary prints the count, because a battery that got
slower and a table that went stale look identical from a green run:
`N of M claim(s) named a test that could see them, and K of those aims held; J aim(s) missed and were measured
against the whole file instead`.

**The escaping is load-bearing, and finding 658 had already said so.** `--testNamePattern` compiles its argument
as a regular expression, so a title passed through unchanged is a pattern: `a bound (v3.158) is twice the day`
opens a group and matches a family of names, and a red from one of them would be credited to this claim. The name
is escaped, and the case asserts both directions on a shipped-shaped name -- the escaped pattern matches it and
the raw one does not. The two instruments cannot share the function: the backend-support battery is Python
(`re.escape`) and this one is JavaScript, so the rule is written twice and neither copy can drift into the other.

**What the measurement says.** One tree, one box, four claimants at a time, alternating nothing but the table:

| | before the aim | with the aim |
| --- | --- | --- |
| 256 mutant runs, child time | **3,061.7 s** | **924.2 s** |
| wall clock at 8 at a time | **7.8 min** | **3.3 min** |
| dearest claimant's share | **29%** | **16%** |
| aims that held | -- | **256 of 256** |

And the table that is shipped, written by an aimed run (`--costs`): 68 claimants, 256 claims, **1,550.4 s** of
child time, the two halves dividing **775.2 s / 775.2 s** -- **0.0%** apart, which LPT only reaches when the
prices are the same size -- and the dearest claimant at **171.8 s, 11.1%** of the battery, where it was 23.6%.

A single claim, measured twice in the same process minutes apart (`measure-ci-baseline.mjs:1043`, claimed by
`ci-budget.test.ts`): **1,375 ms** aimed at its witness, **5,270 ms** against its whole file, **7,868 ms** for the
file's baseline.

**Six things this round got wrong.**

1. **A line number is an identity, so adding a function to a script moves sites.** `failedTests` went into
   `site-proofs.mjs`, which shifted every line below it; eleven claims in the two files that prove *this*
   instrument stopped being reached, and the battery refused the tree -- *"passed with the exit hollowed but
   never recorded the mutant"* -- twice, before the inventory was re-derived. The deriver carried all 152 site
   annotations and all 118 throw annotations by content, which is what it is for.
2. **The witness was first recorded as the full name, and no file contains a full name.** vitest joins the suite
   titles to the test's title with a space, so `scripts/apply-pins.mjs · pinning measured digests refuses to pin
   an id the registry does not contain` is a `describe` and an `it` on two different lines. The artifact's own
   case -- "the name is one the claimant contains" -- failed on **256 of 256** rows: a check that accuses a
   file it has just written. The reader now returns the **title**, which is the one string the source has.
3. **And then it failed on two more rows, for two different reasons.** A title with an apostrophe is written
   `it('… the repository\'s')`, so the literal differs from the report by the escape; and a title built from a
   template (`it(\`prints '${word}' …\`)`) appears nowhere in the source at all. The literal check is
   impossible for both, so it was removed rather than narrowed to the files it happens to work on, and the reason
   is written where the case would have been. Staleness is held by the run instead: a missed aim is measured
   against the whole file and counted.
4. **An assertion survived the world it described.** `loads[0] <= loads[1]` said "shard 1/2 is the cheaper half,
   because it also carries the 22 s claims battery". While the halves were 15% apart that was an instruction; at
   **775.2 / 775.2** it is LPT's tie-break, and it failed by 46 ms. The property is now stated on the two *jobs*
   -- the half holding the claims battery plus those 22 s against the other half -- which is the quantity the
   workflow actually spends.
5. **The fixture's witness name shared a line with the next flag.** The stand-in vitest reads a directive line,
   and `WITNESS a bound (v3.158) is twice the day ARGV` was read as a name ending in `ARGV`: the aim matched
   nothing, the run fell back, and the case read as a summary about a stale witness. The name now has a line of
   its own -- a name and a list of flags are different things and one line cannot hold both.
6. **A battery run refuses an untracked file before it measures anything.** Two of the four full runs died inside
   `unit-nouns.test.ts` because `check-repository-table` compares the tree with a `git` view of it, and the table
   the run was about to write was untracked. The same cascade ran through the published counts four times
   (122 064 -> 122 327 -> 122 338 -> 122 367) as cases were added, and each was fixed by arithmetic first and
   re-measurement second.

**The round's own numbers found a defect in the gate that reads them.** This ledger's suite rows were written
the way the corpus writes a five-digit count -- `7,091`, with a separator -- and the gate refused them:
`core tests fell from 7082 to 91`. The pair shapes were `(\d+)`, so `262 files, 7,091 tests passed` matched no
pair, fell through to the bare test count, and kept its last three digits; the file count went missing with the
separator, and the second sentence reads `null files / 91 tests`. Two of the guard's four readers already
accepted the separator -- the census `COUNT_PHRASE` and the `new tests` span, both `\d[\d,]*`, because that is how
this corpus writes these numbers -- and the two that decide its verdict did not. That is finding 667. The repair
is a normalisation and not a wider class, because `Number('7,091')` is `NaN`: every shape now reads its digits
through `countOf`, and the three cases state the rule rather than today's size -- a published count with
separators, a bare one (whose refusal must name the whole number, since a bare count cannot be a current-state
row), and two rows with separators where the suite grew and the old reader said it fell. The test file's own
third reader of the same rows had the same defect with the quieter failure: it matched nothing and reported
`no current-state rows found; the shape of the document changed`.

**Then CI found the aim's own blind spot, and it was not in the aim.** The first run of this round's tree
(run `45804184339`) came back red in `sensitivity-shard` (shard 2 of 2): `112 of 113` claims credited, and the
one refused was `scripts/fetch-official.mjs:1002`, claimed by `fetch-official.test.ts` -- the file the same run
had just recorded as holding the longest single test of any claimant at **8 483 ms** of its 30 000, and the file
that passed on its own and again on the next run of the same shard (`139 of 139`, `0 missed`). The battery's
sentence was true of that run and wrong about the claim: `--bail=1` ends a whole-file mutant run at its first
red, so a file whose first failure is an unrelated test never reaches the armed exit, records no mutant, and
lands in the basket written for a claimant that cannot be proved. The repair asks the question of a run that
finished -- a red claim that recorded nothing is measured once more against the whole file without `--bail` --
and it is not a second chance at a verdict: recorded-and-red credits, recorded-and-green is a survivor, and
unrecorded is the same refusal in the same words. That is finding 668, and the round would not have it without
the run: two fixtures prove the halves, and neither of them was written before CI went red.

**Falsification.** Seven mutation groups, seven red, no survivors, each restored to a byte-identical file
(`md5`): the aim passed unescaped; an aim trusted without asking whether *the aimed test* failed; the witness
read from `fullName`; the table written with no witnesses; the table read only by a shard; a missed aim not
counted; the aim not passed to the run at all. The first four are the ones that would have shipped a battery
that was cheap and wrong. The doc-counts gate has its own battery, and the separator earned it an entry:
restoring `Number(text)` in place of the normalisation makes the new cases red, **15 injections, 15 caught,
0 survived, 0 inert**, with the gate restored to a byte-identical file afterwards.

**The local readings.** `pnpm docs:check` 23 steps green; `typecheck` 0; `lint` 0 (`verify-site-proofs`: 256
claims across 68 files, every claim reached by the file that names it); core **262 files / 7,096 cases**, cli
**4 / 187**, repo **266 / 7,283**; 152 sites, 118 throws, 152 of 152 and 118 of 118 annotations carried.

**The seconds are a session's; the ordering is the tree's.** One battery, one tree, one box, three readings:
**3,061.7 s** before any claim carried a witness, **924.2 s** with every claim aimed in the session that wrote the
first table, and **417.7 s** and then **420.6 s** in two quiet runs at the default pool of four. The tables those runs
priced total **2,632.1 s**, **1,550.4 s**, **715.8 s** and **724.7 s**. A **2.2x** spread between two of them is larger than the effect
either was measuring, so this round claims the ratio it took *within* one session and the ordering it saw in all
three -- `ci-budget.test.ts` first, and **29% -> 16%** of the mutant time -- and refuses to claim the seconds. A
duration taken once, on a box whose load is not part of the record, is a price with an unstated denominator. The
division reads only the ordering, which is why the split survives it: the two halves are **0.0%** apart in all
three tables.

**What the round did not decide.** Whether the table should carry a witness for a claim it prices but never
measured: today a claim with no row is measured against its whole file, which is correct and slow, and the two
claims in that state after the first aimed run were fixed by the next one. Nor whether the aim is worth its
complexity at a *small* claimant: a file with one claim and a two-second runtime saves one run of two seconds,
and the two extra arguments it carries are worth more than that. The threshold is not written down, because the
mechanism costs nothing when it misses.

**Reading 55: the aim held on the shards, and the run did not get shorter.** The first run of this tree
(`45828223563` on `683bd91`) came back **9 of 9** and is the fifty-fifth reading. The two shard steps -- the same
command, in the same two jobs, with one table different -- read **131 s** and **113 s**, against **427 s** and
**303 s** in reading 54: shard 1 fell by **69%**, shard 2 by **63%**, and the pair from **730 s** to **244 s** of
the runner's own time. That is the ordering the local measurement promised, at a magnitude it did not promise and
this round does not claim.

The run's wall clock did not fall: **483 s -> 512 s**. In reading 54 the longest job was `sensitivity` at 473 s and
the run read 483 s; in reading 55 it is `gates-audit` at **502 s**, and the run reads 512 s. The 470 s the aim took
off the critical path was not the run's to keep, because the critical path moved to a job this round never touched
-- and moved in it by more than the noise floor: `gates-audit`'s audit shard read **171 s** in reading 54 and
**236 s** here, on a tree that changed nothing in it, while `verify` read 295 s and then 417 s and `backend` read
359 s and 36 s on the same two steps. That is the fact the four local readings gave at a smaller scale, and it is
why the ledger above quotes the shard pair rather than the run: a wall clock is the loudest number in the record and
the one least about the tree.

**What the reading says about the division, which is not a repair.** The shipped table divides **362.3 s / 362.4 s**
-- **0.0%** -- and the runner read its two work steps **152 s / 113 s**, **25.7%** apart, the heavier half being the
one that also pays the **21 s** exemption battery (`verify-claims-are-sensitive`) the placement charges to that job;
without it the two claim steps are **131 s** against **113 s**. The two *jobs*, which is the quantity
with a wall clock, read **179 s / 154 s**: **14.0%** apart, inside the 15% the round committed to -- and inside it
because shard 2's install step took **24 s** against **16 s**, which is a step this battery does not price. A
division made from one box's prices is exact in that box's units and approximate in the runner's; **30% -> 13.7%**
by the same arithmetic is the whole of what the aim bought on the halves, and the row that would finish it is a
table rebuilt from the runner's own per-file rows, which is the second history `checkShardCosts` already accepts.

**Reading 56: the same tree, read again, and every job moved.** The run of this round's own commit
(`45832206778` on `36610f7`, **9 of 9**, **536 s**) is the fifty-sixth reading, and the only thing the tree
changed under it is the two bounds a reading caused -- no command moved. The two shard steps read **109 s** and
**131 s**: **13.7%** apart in reading 55 with the first shard heavier, **16.8%** apart here with the second one
heavier. That is the answer to the question reading 55 left open, and readings 57 and 58 finish it: **124 / 180**
(**31.1%**) and **122 / 147** (**17.0%**), the second half heavier again. Four readings of nearly one tree, a gap
between **13.7%** and **31.1%** that changes sign, against a division the table makes **0.0%** apart -- so what is
left between the table and the runner is the runner's own price of each half, and no re-partitioning of the
table can close it. The row that would is the one `docs/acceptance.md` already names: a table rebuilt from the
runner's own per-file rows.

Every job moved with it, and by more than the aim had saved in any of them:

| job | reading 55 | reading 56 |
| --- | --- | --- |
| `batteries` | 376 s | **532 s** |
| `gates-audit` | 502 s | **400 s** |
| `verify` | 417 s | **281 s** |
| `batteries-heavy` | 285 s | 294 s |
| `sensitivity` + shard | 179 + 154 s | 173 + 154 s |
| `backend` | 36 s | 50 s |
| `artefacts`, `cold-tree` | 54 + 37 s | 47 + 39 s |

The gate-test battery inside those two jobs -- the same two shards, the same 69 gates -- read **197 + 236 s** in
reading 55 and **145 + 174 s** here. **A queue read from one run is a queue read from one session**: reading 55
said the head was `gates-audit`'s audit shard, and reading 56 says it is `batteries`' gate-test battery by
**132 s**. What survives both is the item, not its order: the gate-test battery is the largest single thing in the
workflow on either reading, and `verify`'s coverage step (**204 s** of its **281 s** here) is the second.

**Finding 669: the line that prices that battery was blind on the runner.** The battery prints its own cost in
two halves -- the child time it measures, and the suites' own time it reads out of the child's transcript -- and
the second half decides whether the next cut is fewer process starts or fewer tests. It printed **0.0 s of 97.2
(0 of 35)** and **0.0 s of 232.1 (0 of 34)** on the runner, in two readings, while the same shards run here read
**87.2 s of 107.6** (**35 of 35**) and **165.3 s of 185.0** (**34 of 34**). The cause is one escape: a runner's
vitest colourises, and the summary arrives as `\x1b[2m   Duration \x1b[22m 1.02s`, so `Duration\s+` crosses the
space, meets the escape and gives up. `classify` -- the reader of the same transcript, two dozen lines away -- had
been repaired for exactly this class twice; the reader beside it had not. The repair moves it into
`scripts/gate-proofs.mjs` as `suiteOwnMs`, strips **inside** it so no caller can forget, and deletes the gate's
own copy, because two readers of one transcript that keep their own patterns are two readers that can disagree.
Four cases hold the two spellings a runner produces, the `ms` unit, and a transcript that must read `null` rather
than `0`; restoring the raw read turns the two colour cases red (`expected null to be 1020`,
`expected null to be 2500`) and the file is restored byte-identical.

What the repair does not do is choose the next cut. The local halves already answer that: **81%** and **89%** of
the child time is the tests' own, so the lever is running **fewer tests per gate** -- the witness mechanism this
round built for the sites battery, applied to 69 gates that each run every test in the files that name them.

**Reading 57: the repair, read on the runner.** The run of the commit that ships it (`45837753166` on `ca27c0b`,
**9 of 9**, **467 s**) is the fifty-seventh reading, and the line it was for now reads
**80.1 s of 96.6** (`35 of 35`) and **177.1 s of 197.7** (`34 of 34`) where the two readings before it read
**0.0 s of 97.2** and **0.0 s of 232.1**. That is **83%** and **90%** of the child time in the tests themselves,
which is the same answer this box gave (**81%** and **89%**) and the first time the runner has given one at all:
the lever is fewer tests per gate, and the number that says so is no longer a zero.

The queue moved again, and the point is that it keeps moving: `gates-audit` **463 s**, `batteries` **351 s**,
`verify` **340 s**, `batteries-heavy` **275 s**, `sensitivity-shard` **203 s**. Three readings of one round now
put three different jobs first -- `gates-audit` (55), `batteries` (56), `gates-audit` (57) -- on trees whose
commands differ only by the repair of a reader. A queue is a reading of a session, and the only thing this
ledger will keep saying about it is which item is largest on every reading: the gate-test battery.

### Readings

> Ledger for `v3.158`.

| item | value |
| --- | --- |
| CI | run `45839530127` on `83fb818`: **9 of 9 jobs success**, 90 steps, reading **58**, **561 s** of wall clock -- the run of the commit that recorded reading 57, and the third reading of the repaired cost line. Its predecessors are the round: `45828223563` (reading **55**, the tree that shipped the witness), `45832206778` (reading **56**, that tree plus the two bound repairs), `45837753166` (reading **57**, the repair of finding 669). Each is 9 of 9 and each moved every job -- `batteries` **376 -> 532 -> 351 -> 558 s**, `gates-audit` **502 -> 400 -> 463 -> 513 s**, `verify` **417 -> 281 -> 340 -> 330 s** -- and the shard pair read **131 / 113**, **109 / 131**, **124 / 180** and **122 / 147 s**, which is **13.7%**, **16.8%**, **31.1%** and **17.0%** by the same arithmetic. The run after this row's commit is 9 of 9 and is not a reading: it measures a tree whose only difference is this recording |
| the aim, read on the runner | reading 54 -> 55, the same two jobs and the same command: `sensitivity` **427 s -> 131 s**, `sensitivity-shard` **303 s -> 113 s**; the pair **730 s -> 244 s** of the runner's time, where this box read **3,061.7 s -> 924.2 s** within one session and **420.6 s** alone |
| what the runner says about the division | the table divides **362.3 s / 362.4 s** (**0.0%**); the runner's work steps read **152 s / 113 s** (**25.7%**, the heavier one carrying the **21 s** exemption battery) and its two jobs read **179 s / 154 s** (**14.0%**, inside the 15% the round commits to, because shard 2's install took 24 s against 16 s). The same pair read **30%** in reading 54 by the same arithmetic |
| the same halves, read again | the claim step of each shard, readings 55 to 58: **131 / 113 s** (**13.7%**, first half heavier), **109 / 131 s** (**16.8%**), **124 / 180 s** (**31.1%**) and **122 / 147 s** (**17.0%**), the second half heavier in three of the four. One battery, one division the table makes **0.0%** apart, and a gap that changes sign and size between readings of nearly the same tree: what is left between the table and the runner is the runner's own price, and it is larger than any re-partitioning the table could do |
| the battery's own cost line | what the gate-test battery said its suites spent, here and on the runner: **87.2 s of 107.6** (`35 of 35`) and **165.3 s of 185.0** (`34 of 34`) measured on this box, against **0.0 s of 97.2** (`0 of 35`) and **0.0 s of 232.1** (`0 of 34`) on the runner in two readings -- finding 669, an escape between `Duration\s+` and the digits, and the half of the line that names the lever was unreadable where the lever is paid for |
| the repaired line, read on the runner | reading 57: **80.1 s of 96.6** (`35 of 35`) and **177.1 s of 197.7** (`34 of 34`) -- **83%** and **90%** of the child time inside the tests, against this box's **81%** and **89%**, and against **0.0 s** in the two readings before it. The lever the line exists to name is the tests, which is why the next cut is a witness per gate rather than a shard or a boot |
| the run's wall clock | **512 s**, 29 s more than reading 54's **483 s**: the longest job moved from `sensitivity` (**473 s -> 179 s**) to `gates-audit` (**399 s -> 502 s**). Every job in the pair moved by more than the aim saved -- `verify` 295 -> 417 s, `backend` 359 -> 36 s -- which is why the ledger quotes the shard pair and not the run |
| the queue, as two readings read it | reading 55 put `gates-audit` (**502 s**) first and reading 56 put `batteries` (**532 s**) first; what survives both is the item rather than the order -- the gate-test battery (**197 + 236 s** in reading 55, **145 + 174 s** in reading 56), then `verify`'s coverage step (**204 s** of its **281 s**), then the audit shard |
| the battery, before the aim | 256 mutant runs, **3,061.7 s** of child time inside **7.8 min** of wall clock; the dearest claimant **29%** of that |
| the battery, with the aim | 256 mutant runs, **924.2 s** inside **3.3 min** on the same session and the same pool; the dearest claimant **16%**; **256 of 256** aims held |
| the battery, alone at the default pool | 256 mutant runs, **420.6 s** inside **3.1 min** at four claimants at a time, 325 runs in all with the 68 baselines: the reading this table is written from, taken on an idle box |
| the table it wrote | 68 claimants, 256 claims, **724.7 s** of child time -- **420.6 s** of it the 256 mutant runs and **304.1 s** the 68 baselines; halves **362.3 s / 362.4 s** (**0.0%**, 34 claimants each); dearest `ci-budget.test.ts` at **66.4 s**, **15.8%** of the mutant time and **9.2%** of the whole, where the table v3.157 shipped had it at **23.6%** of the whole |
| the table this commit ships | rebuilt here because the battery's claim keys are `file:line` and this round moved ten of them: 68 claimants, 256 claims, **785.1 s** of child time (**481.4 s** of mutant runs inside **3.3 min**, the rest the 68 baselines), halves **392.5 s / 392.6 s** (**0.0%**, 34 each), dearest `gates-are-testable-is-enumerated.test.ts` at **95.9 s**, **12.2%** of the whole and **17%** of the mutant time. A table whose keys are line numbers is a measurement of a tree, not of an inventory: the same 256 claims, re-keyed, are the only way it can describe this commit |
| the same battery, four readings | before the aim **3,061.7 s**; aimed in the session that built the first table **924.2 s**; aimed and alone **417.7 s**, then **420.6 s** on the rebuild the table below ships from. The four tables those runs priced total **2,632.1 s**, **1,550.4 s**, **715.8 s** and **724.7 s** -- one tree, one instrument, a **2.2x** spread between the widest pair. What is stable is the ordering: `ci-budget.test.ts` first in all three, and **29% -> 16%** of the mutant time |
| one claim, two forms | `measure-ci-baseline.mjs:1043` claimed by `ci-budget.test.ts`: **1,375 ms** aimed at its witness, **5,270 ms** against its whole file, **7,868 ms** for the file's baseline |
| what the previous table priced | 68 claimants, **2,632.1 s** (**2,180.2 s** mutant, **451.9 s** baseline), of which `ci-budget.test.ts` (**620.8 s**, 30 claims) and `publish.test.ts` (**565.0 s**, 29 claims) were **45%** -- and readings 53/54 read the same partition 0.1% and then 30% apart |
| the declarations run 45841748590 asked for | **1 334 ms** and **1 026 ms** on the runner against **301 ms** and **133 ms** here -- **4.4x** and **7.7x**, the multiplier of a box shared with three other workers. `SUITE_BUDGET_MS = 10 000` is now stated on the **3** suites of `verify-sites-are-sensitive.test.ts` that spawn the shipped gate and on all **27** top-level suites of `ci-budget.test.ts`, because the gate holds a file to *half* its declaration and **27x** -- the largest multiplier this tree has measured for a process-spawning file -- is what turns 301 ms into 8 127 ms; Test lines **122,574 -> 122,621**, all of the difference a declaration |
| `core` test suite | **262 files, 7,100 tests passed** (at v3.158) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.158) |
| repo test suite | **266 files, 7,287 tests passed** (at v3.158) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** |
| mutation | **7 groups, 7 red, 0 survivors**: the aim passed unescaped, an aim trusted without asking whether *the aimed test* failed, the witness read from `fullName`, the table written with no witnesses, the table read only by a shard, a missed aim not counted, the aim not passed to the run -- each restored to an identical `md5` |
| new tests | **7,082 -> 7,100, +18**: the failed-test reader (the title, the pending tests after a bail, an empty name, a report it cannot parse), an aim that holds and the escaped pattern on its argv, an aim that misses and is measured against the whole file, the witness written into the table, and the two artifacts cases (a name for every claim; a name that belongs to the file that makes the claim), plus the three the round's own separator found: a published count written `7,094`, a bare count written the same way, and two rows with separators that grew where the digit-by-digit reader said they fell, and finding 668's two halves: a file that stops at an earlier red while bailing is credited from the whole-file run, and one that records nothing however it is run stays refused |

## v3.159 — a budget is read where the test is written

The round before this one ended with two declarations and the sentence `check-test-budgets` printed for a file that
states no budget. Reading that gate's reader against its own comment found two defects, both latent, both in the
question "what clock is this test given". `suiteBudget` was documented as *"the budget a `describe` states, which is
the one the test runs under"* and returned the **first** `describe` in the file -- so a test written in an unbudgeted
suite of a file whose first suite states 120 000 was measured against 120 000, and the floor rule could not fire on
it either, because the file "stated a budget". Two files in this tree are that shape: `gate-steps.test.ts` (21
top-level suites, one stating 4 000 ms, and its slowest test 212 ms in another) read `4 000 ms, the one its suite
states`, and `probe-built-module-guards.test.ts` (30 000 ms on two tests positionally, on no suite, slowest 317 ms)
read `30 000 ms, the largest number the file states`. Neither verdict was wrong; both sentences were.

The second defect is the module's own recurring one. Its header lists four spellings and says a reader that knows
fewer of them "fails in the direction of a false red and this repository has paid for that three times". There are
five: `vi.setConfig({ testTimeout: 15_000 })`, which `site-proofs.mjs::testBudgetDeclarations` has read since v3.155
because the gate-test battery has to price a claimant's budget. A file whose only declaration was that one priced at
15 000 ms to the battery and as *states no budget* to this gate -- a false red manufactured by two readers of one
question. No file uses the spelling today, which is what makes it a finding rather than a red run.

The repair resolves the position instead of guessing it -- `testOffset` by title and, where a title appears twice, by
the chain of `describe` titles a report prints in front of it; `suiteBudgetOf` innermost; `setConfigBudget` as an arm
of its own with its own sentence -- and the two sentences that were false are rewritten: the last arm now says
`neither the test nor the suite it is written in states a budget`, and the summary's counter counts files rather than
readings. **2 of 262** readings change on this tree and **0** verdicts. The cost table was rebuilt a fourth time
because its keys are `file:line` and this round moved three of them.

| | |
| --- | --- |
### Readings

> Ledger for `v3.159`.

| item | value |
| --- | --- |
| the reading before the repair | `4 000 ms, the one its suite states` for a **212 ms** test in `gate-steps.test.ts` -- 21 top-level suites, **1** stating a timeout -- and `30 000 ms, the largest number the file states` for a **317 ms** test in `probe-built-module-guards.test.ts`, whose two suites state neither |
| the reading after it | both `{ ms: 0, statedBy: 'none' }`: **2 of 262** readings change and **0** verdicts, because both tests are far under the 1 000 ms floor -- and the arm they now take is the one that asks for a declaration the next time one of them reaches it |
| the sentence and the counter that had to move with it | `the file states no budget` became `neither the test nor the suite it is written in states a budget`, because after the repair a file can state one on a sibling; `N state a budget` counted readings rather than files and now counts the source -- **44**, of which **20** hold a test at or above 1 000 ms |
| the fifth spelling | `vi.setConfig({ testTimeout })` was read by `site-proofs.mjs` and by nothing else, so a file declaring only that priced at **15 000 ms** to the gate-test battery and as *states no budget* here, which is the loud direction: the floor rule demanded the budget the file already stated. Latent -- no file in the tree uses it -- and now the `file` arm with its own sentence |
| the cost table, rebuilt | `--costs` twice, because a table keyed `file:line` moves when a line moves and this round moved ten: 68 claimants, 256 claims, **746.2 s** of child time (**439.7 s** of mutant runs inside **3.2 min**), dearest `ci-budget.test.ts` at **16%** |
| the tree, per file | `check-test-budgets` reads 262 files and 7,109 tests: **44** state a budget, **11** of them on the test that is slowest, **20** hold a test at or above 1 000 ms, and the closest to its budget is `step-process.test.ts` at **43%** of 8 000 ms |
| CI | run `45853859064` on `67ab0a5`: **9 of 9 jobs success**, **551 s** of wall clock -- the run of the commit that shipped this round's reader, and reading **60**. Longest job `batteries` **547 s**, then `gates-audit` **515 s**; inside `batteries` the gate-test battery alone cost **306 s** (**56%** of the job), and the divided pair read **111 / 129 s** (**16.2%**, the second half heavier) against a table that makes it 0.0% -- the sixth reading of that division, and the widest remains reading 59's **99 / 182 s** (**45.6%**) |
| the arm that judged another volume's record (672) | `check-open-list` found the newest round's record by line alone, and `v3.159`'s heading sits at the same index in `volume-22.md` as `v2.50`'s in `volume-05.md`: it printed two of `v2.50`'s residuals as this round's and never judged this round's record. The key is the pair (file, line); the shipped corpus is the falsification, and no fixture can build a collision because the volumes are read from the tree |
| `core` test suite | **262 files, 7,109 tests passed** (at v3.159) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.159) |
| repo test suite | **266 files, 7,296 tests passed** (at v3.159) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** |
| new tests | **7,100 -> 7,109, +9**: the sibling fixture and the nested inheritance with two tests of one title, the refusal to read a `timeout:` out of a suite's body, the `vi.setConfig` arm four ways, the unplaceable-title fallback, `suiteBudgetOf` on its own, and three in `check-test-budgets`: the unbudgeted sibling end to end, the child-timeout fixture, and the `describe.each` title no source spells |
| CI | run `45847128112` on `0394301`: **9 of 9 jobs success**, **455 s** of wall clock -- the round's first commit, the one that declared the two budgets run `45841748590` named, **8 of 9 -> 9 of 9**. Longest job `gates-audit` at **451 s**, then `batteries` **439 s**; the divided pair read **99 / 182 s** (**45.6%** apart, the first half lighter for the first time in five readings) against a table that makes it 0.0%, and the gate-test battery inside `batteries` cost **231 s** |

### Left open

- `O-144` · **A title is not an address: a formatted test title has no position, and the reader that needs one guesses
  the file.** v3.159 resolves the suite a test is written in by finding the call that holds it, and the only handle a
  report gives a reader is the printed title -- so `it.each([...])('rejects %s', ...)`, which prints `rejects 1`, is a
  position the reader cannot resolve, and `budgetInForce` falls back to the file's first suite budget and then to its
  largest stated number. The two guesses finding 670 removed for every other test are kept for the shape a formatted
  title makes, and no file in this tree both states a budget and holds one at or above the 1 000 ms floor, so the
  fallback is unused today.
  `[open: whether the reader should pair the nth `it.each` call with the nth printed name, or whether a file that uses
  a formatted title must state its clock on the suite -- the two answers a reader without a position can be given]`

## v3.160 — an injection is aimed at the test that noticed it

v3.159 closed with the queue read afresh and one item surviving every reading of it: the gate-test battery, 306 s of
the `batteries` job's 547 s on reading 60, and 197 + 236 s of runner time in reading 55. The ledger's own sentence
named the lever and priced it -- *81% and 89% of its child time is the tests' own, not the 69 process starts, so the
lever is running fewer tests per gate* -- and this round is that sentence, applied.

The battery proves each of its 66 injections by running **the whole test file** its gate is tested by, so an injection
is charged for its neighbours' runtime. Measured here, one process at a time and in the table's own order: **260.0 s**
across 65 injections, of which `check-cli-reference.test.ts` -- five injections, ten tests that each spawn the real
CLI -- is **120.6 s, 46.4%**, `gen-examples.test.ts` 42.7 s (16.4%), `check-official-roundtrip.test.ts` 33.7 s
(13.0%). `CLIREF 5` spends 24.4 s proving one guard, and 16 s of that belong to tests it never looks at.

The repair is the device v3.158 built for the sites battery, moved to this one: the report of a run already names the
test that failed, `--witnesses` writes those titles to `golden-master/gate-witnesses.json`, and every later run appends
`-t <pattern>`. The rule that makes it safe is the asymmetry the sites battery paid for: an aimed run decides a row
**only** when it goes red with the row's declared witnesses among the failures; a green aimed run and a red one on
another test both send the row to its whole file, which decides it exactly as before. So the aim can make a run
cheaper and can never make a claim truer, and the ways it can miss are counted and printed apart.

One failing title per declared witness is enough -- `attribute` asks whether each witness is among the failures -- so
the table keeps the first title containing each and drops the rest: **189 titles to 78**, which is exactly the number
of witnesses the 65 rows declare.

Then the run itself found the defect the first table had. The reporter prints a failed test as
`suite · name > title` (`getTestName` joins with ` > `) and `-t` matches `getTaskFullName`, which joins the same
segments with a **space** -- so every aim of the first table missed: **0 held, 65 missed (no_red 65)**, 77 s of
measurement turned into 150 s. Measured on `check-readme-sample.test.ts`: the printed form gives `1 skipped,
9 skipped`, the space-joined form gives `1 passed | 8 skipped`, and both exit 0. The same form, one layer over, made
the reconciliation accuse **65 of 65** rows of holding a title no test file contains -- the printed chain is never one
string in a source that writes `describe('a · b')` and `it('c')` separately.

The round's own run is where a claim of this size has to be read, and the first one closed nothing: **run `45927182692` on
`14d62769`** ran all nine jobs and returned **5 of 9**, because the record above was committed without the closing row
`R11` asks every round to end on. One missing line cost four jobs -- the guard refused the round, the three test files that
quote the guard's own summary went unmeasured behind it (**39** claims, in `ci-budget.test.ts`, `ci-readings.test.ts` and
`unit-nouns.test.ts`), and the site proofs will not call a claim proved by a file that did not pass, so both sensitivity
shards and the documents job went red with the guard.

That run did measure the claim, and it is the first of **two readings of one tree**: the gate-test battery's step spent
**87 s** there and **111 s** on the run that closes the round, twelve minutes later, with no line of a test or a script
differing between the two commits -- a **24 s** spread that is the machine's day rather than the tree's, and the reason
this row quotes both. Against reading 60's **306 s** the step is **2.76x** to **3.52x** cheaper, and **32%** of its job
where it was **56%**; the `batteries` job fell **547 s -> 344 s**, and the step's neighbours moved with the day too
(`Every gate can be shown to fail` read 149 s at reading 60, 116 s in the red run and 146 s in the green one). The gates
division read **146 / 241 s** in the green run against reading 60's **149 / 239 s**: the same pair, 39.4% and 37.7% apart
where the table makes it 0.0%, which is `O-145`'s number and not this round's to close.

### Readings

> Ledger for `v3.160`.

| item | value |
| --- | --- |
| the price of an injection before this round | **260.0 s** of child time for 65 injections, one process at a time: `check-cli-reference.test.ts` **120.6 s (46.4%)**, `gen-examples.test.ts` 42.7 s (16.4%), `check-official-roundtrip.test.ts` 33.7 s (13.0%), `build-example-bundle.test.ts` 17.1 s (6.6%), the other 14 files 45.9 s (17.6%) -- and the slowest single injection `CLIREF 5` at **24.4 s** |
| what the table holds now | **65 rows** (66 injections less the one declared to survive), **78 titles** -- one per declared witness, down from the **189** failing titles the first table recorded -- plus the whole-file milliseconds each row cost |
| the run after it | **260.5 s -> 77.4 s** on the same tree and machine, **3.37x**; **65 held, 0 missed**, 1 row without a witness; slowest injection **24.4 s -> 4.5 s** |
| the aim's four outcomes | red with the declared witnesses present -> the row, one run; green -> nothing, the whole file decides; red on another test -> nothing, the whole file decides; timeout -> `TIMEOUT`, unchanged. Only `CAUGHT` is ever read off an aimed run |
| the two spellings (674) | `getTestName(task, ' > ')` prints, `getTaskFullName` joins with a space and `-t` matches that: measured `1 skipped, 9 skipped` against `1 passed | 8 skipped`, both exit 0. The first table's aims were all misses (**0 held, 65 missed**), and its whole-title reconciliation reported **65 of 65** rows as holding a title no file has. The table keeps the printed form; `aim_pattern` substitutes; the check compares the last segment |
| falsification, nine mutations | `plans = [None]` **5** red; `if False:` for the aim rule **6**; `escape_pattern` returning the name **1**; no ` > ` -> space join **1**; the whole title compared **1** (the shipped-table case); `named_tests` at the write site **1**; the writing run aiming too **2**; the missing-row check removed **1**; `aimed_held += 1` removed **1**. Source restored byte-identical after each |
| what is left inside the battery | **77.4 s**, of which ~41 s is `CLIREF`'s five witness tests (1.4--4.5 s each) and the rest is 66 process starts at ~0.9 s: the floor is the **number of injections**, not the tests they run |
| `core` test suite | **263 files, 7,126 tests passed** (at v3.160) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.160) |
| repo test suite | **267 files, 7,313 tests passed** (at v3.160) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** |
| new tests | **7,109 -> 7,126, +17** in one new file (`gate-test-battery-aim.test.ts`): the three arms of the aim driven through the shipped `_measure` with a stub runner, the counters read from that run's own summary, the writing mode's table, the escaping pair, the two spellings, the minimal cover and its unmatchable fallback, the three reconciliation faults with their positive control, and the shipped table's own reconciliation |
| the tree, per file | `check-test-budgets` reads 263 files and 7,126 tests: the file this round adds declares its own clock (`SUITE_BUDGET_MS`), and the twenty files at or above the 1 000 ms floor are read on the box that measured them |
| `Tracked files` | **685 -> 687**: the witness table and the new test file -- both counted by `check-repository-table` only once staged, which is the check that refuses a table describing the index and the worktree at once |
| CI | run `45928458435` on `b0683508`: **9 of 9 jobs success**, **519 s** of wall clock, reading **61** -- the run of the commit that closes this round, and the one the numbers above are read from: the gate-test battery's step at **111 s** against reading 60's **306 s**, the `batteries` job **547 s -> 344 s**, the gates pair **146 / 241 s**, and the run that preceded it from the same tree at **87 s** and **5 of 9**, which is the row this one replaces |

### Left open

- `O-145` · **The two shards of `verify-gates-are-testable` are divided by position, and read 97 s against 232 s.** This round paid the first half (the battery), and the artifact it built is not the one that half
  needs: the battery's table prices **injections** in a test file, and the shard divides **gates** in the inventory.
  A table of per-gate seconds could be written by the same instrument -- it already prints each subject's own
  duration, and finding 669's `suiteOwnMs` made that line readable on the runner -- and divided by the LPT rule the
  sites battery uses for its 68 claimants. The pair reads **146 / 241 s** in this round's own run and **149 / 239 s**
  in reading 60: 39.4% and 37.7% apart, where the table makes the division 0.0%.
  `[open: whether the per-gate table should be a new file or an arm of `gate-sites.json`, and whether a gate's price is
  its whole run or the arithmetic above its own suite time -- the two numbers the run already prints]`

## v3.161 — the halves of the gate audit are divided by what the gates cost

v3.160 closed with `O-145` open and one sentence in it: the two shards of `verify-gates-are-testable` are divided by
position, and read **146 s against 241 s**. The reason for position was written down twice -- in the gate and in the
workflow -- and it is a good reason about the wrong thing: *a split by measured seconds would have to be re-derived
after every run and would put the same gate in different shards on different machines*, and a plan `ci.yml` runs and a
plan a test checks have to be the same plan. Both halves are true of **live** seconds. Neither is true of a committed
table, which is the argument v3.157 already made for the sites battery one directory over.

The cost is arithmetic about two runners. The workflow's wall clock is the **slower** of the two jobs, so every second
between them is a second one runner spends waiting -- and the three readings of this pair are 40%, 38% and 39% apart
against a plan whose own arithmetic says 0.0%:

| reading | shard 1 | shard 2 | apart |
| --- | --- | --- | --- |
| 59 (`45847128112`) | 118 s | 198 s | **40.4%** |
| 60 (`45853859064`) | 149 s | 239 s | **37.7%** |
| 61 (`45928458435`) | 146 s | 241 s | **39.4%** |

The repair is the sites battery's device, moved to the gates: `--costs <path>` writes
`golden-master/gate-costs.json` from a run that measured **every** gate -- one row per gate, the milliseconds its own
nested runs cost and how many test files it ran -- and `--shard i/n` divides that table by longest-processing-time
first through the same `assignShards`/`shardLoad` pair, which is why the placement rule has one spelling rather than
two. Position's own soundness argument survives: a gate is an independent experiment, so any partition is sound, and
the union of the slices is still checkable against `--list --shard`. What changed is which partition, and that it is
now derived from a number the tree carries.

Four refusals came with it, and none of them is a fallback: a shard with no table, a table with a gate the inventory
does not have (or a row whose file count disagrees, which is a table measured on a tree that moved), `--costs` beside
`--shard` or `--list`, and `--costs` on a run that did not measure every gate. A fallback to position would be a
second partition under one name, and the halves `ci.yml` runs would stop being the halves a local `--shard` runs.

The round's own instrument also found a defect in its tests, which is the part worth keeping: `verify-sites-are-sensitive`
ran the new file's six claims and reported that the refusal for a gate `gateShardPlan` cannot price **reaches** its
exit without **depending** on it -- the assertion matched `--costs`, and `assignShards` next door refuses the same gate
with a sentence that also ends in `--costs`. Replacing the throw with success left the test green. The assertion now
names this table's own file.

The run of the commit that ships the table is reading **62**, and it returns **9 of 9** in **429 s** of wall clock with
the pair at **133 s / 163 s** -- **18.4%** apart where the plan says 0.89%. That is the honest shape of this round, and
the record keeps both numbers. The ten positional readings of this pair run 16.7% to 60.7% with a mean of 42.4%, so one
reading at 18.4% is **inside** the old spread and does not by itself prove the partition better; a table read on one
machine balances a plan and not a day, which v3.157 measured twice on one tree (0.1%, then 30%). What did change is
where the numbers come from -- two machines now divide the same way, because the partition is a pure function of a file
in the tree -- and what the round cost: **296 s** of gates time against reading 61's **387 s** on the same 69 gates.
The reading also moved the queue: the longest job is now `verify` at **429 s**, with `gates-audit` at **417 s** behind
it and no longer the head.

### Readings

> Ledger for `v3.161`.

| item | value |
| --- | --- |
| the division before this round | by position: **106.0 s / 181.6 s** of the shipped table's **287.5 s** -- **41.6%** apart -- and **118 / 198**, **149 / 239**, **146 / 241 s** on the three readings above |
| what divides it now | `golden-master/gate-costs.json`: **69** gates, **287.5 s** of child time on this box, dearest `check-official.mjs` at **28.4 s (9.9%)**, mean **4.17 s**; the plan is **143.1 s / 144.4 s**, **0.89%** apart, 34 and 35 gates |
| the pair on the runner | reading **62** (`45935289140`, the run of the commit that ships this table): **133 s / 163 s**, **18.4%** apart, against the plan's 0.89% -- the table balanced a plan and the runner spent its own day. The ten positional readings of this pair (52 to 61) run **16.7%** to **60.7%**, mean **42.4%** and median **39.9%**, so one reading inside that spread proves nothing on its own; what it does show is the shape: **296 s** of gates time here against reading 61's **387 s**, on the same 69 gates |
| the four refusals | a shard with no table; a gate with no row; a row with no gate, or one whose file count disagrees with the tree; and `--costs` beside a shard or a list, or on a run that did not measure every gate |
| what `--costs` refuses to write | a table from a run that skipped a gate, because a table is a measurement of every subject or it is not a table -- and the sentence names the gates that were not measured |
| the partition | `--list --shard i/2` prints the slice this run would measure; the union of the slices is the inventory, no gate is in two, and neither is empty |
| falsification | eleven new tests: seven table verdicts one refusal at a time with a positive control, the LPT placement against a split that can be worked out on paper, purity and inventory order, the shipped partition and the claim that the plan is closer than position's split of the same numbers, and three spawned refusals; plus the one the sensitivity battery found in the test itself |
| `core` test suite | **264 files, 7,137 tests passed** (at v3.161) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- unchanged by the round, which added a test file and no source line |
| `cli` test suite | **4 files, 187 tests passed** (at v3.161) |
| repo test suite | **268 files, 7,324 tests passed** (at v3.161) |
| new tests | **7,126 -> 7,137, +11** in one new file (`gate-costs.test.ts`) |
| the three counts that had to move with it | `calls / sites` in the inventory **172/152 -> 176/156** (four exits, two throws), the throw baskets **118 -> 120**, and the sites cost table rebuilt because the new file proves six sites and a claimant with no row cannot be divided |
| `Tracked files` | **687 -> 689**: the cost table and the new test file |
| CI | run `45935289140` on `ebedaba7`: **9 of 9 jobs success**, **429 s** of wall clock, reading **62** -- the run of the commit that ships this table, and the first run whose halves were placed by it. The pair read **133 s / 163 s**, and the longest job is now `verify` at **429 s** with `gates-audit` **417 s** behind it |

### Left open

- `O-146` · **The gates' table is one machine's afternoon, and nothing notices when it stops describing the tree.**
  `checkGateCosts` holds the gate set and each gate's file count, so a gate that arrives or loses a naming file is
  refused -- but a test file that grows under the same name leaves a table that is stale in the direction the verdict
  calls fine, and the plan then balances two halves by numbers from an older tree. The sites table has had the same
  hole since v3.157 and the same silence.
  `[open: whether the age of a table should be a verdict (`measured` older than N rounds is refused) or a printed
  reading the reviewer reads, and whether a re-measure can be asked of CI rather than of a person]`

---

## v3.162 — the table says which tree it priced, and every run reads its own half against it

v3.161 closed with `O-146` and one sentence: the table pins the **set** of test files that name each gate, and
every round moves the tree *inside* that set -- a file grows, a case is added, a fixture doubles -- so a gate whose
tests got twice as heavy under the same filename leaves a table that is stale in the direction the file count calls
fine. The round's own instrument then said how much that costs before this round touched anything: the `--costs` run
below printed **`half: the table prices the gate(s) this run measured at 287.5 s; they spent 282.9 s (-1.6%)`** --
the table v3.161 shipped, weighed against this afternoon's tree, in one line.

The shape of the repair is the one the open item asked for and the answer is the one it doubted: **a reading, not a
verdict**. A verdict on the line count would make every round that edits one gate's test file an order to re-measure
all 69 on a laptop (**282.9 s** here), and the tree cannot tell a one-line comment from a threefold growth -- so the
verdict would fire on the harmless case with the same force as the harmful one, and a gate that fires on the harmless
case is a gate that gets re-measured by habit. What is a verdict is the **shape**: a row without `lines` is refused,
because a run would otherwise print a total that silently left a gate out, and blank reads as zero. What the count
buys is two sentences printed by every run that measured anything -- the drift of the tree from the table, and the
seconds this half spent against the price the table put on it. The second one is the one that matters: v3.157 measured
a table balancing one tree at 0.1% and the next reading of it at 30%, and reading 62 measured a plan at 0.89% while
the runner read 18.4%. A plan is of a table; the seconds are of a machine. Now both are on screen.

The table was re-measured rather than patched, because the fingerprint has to describe the same tree as the
milliseconds: **69** gates, **282,873 ms** of child time, **231,939** lines across them (summed per gate, so a file
that names three gates counts three times), **235** file executions over 95 distinct files, dearest
`check-official.mjs` at **27,857 ms (9.8%)**. The plan is **140.8 s / 142.1 s**, **0.89%** apart; the same numbers
split by position are **102.7 / 180.1**, **43.0%** apart.

Two counting accidents came with the insertion, and both are the kind this log exists to notice. `gate-sites.json`
renumbered: 17 rows moved by the lines added above them, and **one annotation did not carry** -- the "no cost table"
exit, whose condition changed from `catch` to `table === undefined` when the parse moved into `costTable()`. It was
re-carried by identity and re-proved by the same test, which is why the spawn case for it is named in the record.
`sensitivity-costs.json` had **16** witness keys keyed by `script:line`: 15 renumbered by site identity (the
condition and the diagnostic are the identity; the line is an address) and 1 by the same identity change. The battery
then rebuilt the measured seconds itself, so the keys are derived rather than typed.

### Readings

> Ledger for `v3.162`.

| item | value |
| --- | --- |
| what a row carries now | `ms`, `files`, and `lines` -- the last being the fingerprint, the lines its naming files held when the table was written |
| the table this round ships | **69** gates, **282,873 ms** of child time on this box, **231,939** lines, **235** file executions over **95** distinct files; dearest `check-official.mjs` **27,857 ms (9.8%)** |
| the plan | **140.8 s / 142.1 s**, **0.89%** apart, 34 and 35 gates; the same numbers by position **102.7 / 180.1 s**, **43.0%** apart |
| the instrument's first reading | before this round changed anything, the `--costs` run weighed the shipped table against the tree: **287.5 s** priced, **282.9 s** spent, **-1.6%** |
| the drift reading | printed by every run that measured a gate: the table's lines against this tree's, as a total and as the widest gate, so a price that has stopped describing its files is visible without a re-measure |
| the half reading | printed beside it: the price the table put on the gates this run measured, against the seconds they spent. It is the number reading 62 could only be read by hand |
| the pair, second reading and third | readings **63** and **64** measure the partition v3.161 made on one tree: **196 / 195 s** (**0.5%**) and **193 / 195 s** (**1.0%**) against a plan that says **0.89%**, where reading **62** read **133 / 163 s** (**18.4%**). Three readings, one partition: the balance is a property of the plan, and the totals -- **296 s**, **391 s**, **388 s** of gates time -- are the machine's day |
| the three refusals | a row with no `lines`, a `lines` that is not a count, and a `lines` of zero -- the shape, not the value |
| what is deliberately not a verdict | the value of `lines`. A verdict there costs a 282.9 s re-measure per round that edits a test file and cannot tell a comment from a growth |
| falsification | two new tests and three new refusals: the drift arithmetic (150 lines to 350 is **+133%**, and the first version of the assertion said +100% -- the run caught the test, not the code), the ordering by size, the unread end (`to: null`) ranked by its whole size, `null` for nothing to compare, and a spawned shard run printing both sentences |
| `core` test suite | **264 files, 7,139 tests passed** (at v3.162) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json`; the round added tests and no source line, so the four figures are the ones v3.161 closed on |
| `cli` test suite | **4 files, 187 tests passed** (at v3.162) |
| repo test suite | **268 files, 7,326 tests passed** (at v3.162) |
| new tests | **7,137 -> 7,139, +2** in `gate-costs.test.ts` |
| test lines | **123,751 -> 123,859 core** |
| `Tracked files` | **689**, unchanged: the round added no file, and the two tables it rewrote were already tracked |
| CI | run `45940813606` on `7275eb38`: **9 of 9 jobs success**, **470 s** of wall clock (the longest job is `gates-audit` at **470 s**, `verify` **437 s** and `batteries-heavy` **399 s** behind it), reading **64** -- the run of the commit that ships this round, and the third reading of the partition v3.161 made |

### Left open

- `O-147` · **The workflow's longest job is now the one that runs two unrelated things in series.**
  Reading 62 put `verify` at **429 s** -- `typecheck` 10 s, `lint` **186 s**, `coverage` **206 s** in one job -- with
  `gates-audit` **417 s** behind it. The two halves are independent; run as two jobs they would cost one install and
  one build more (**~20 s**) and cut the workflow's wall clock by about **200 s**. What stops it being free is the
  ledger: the job count is what every `R11` row's denominator is written against, what the nine ceilings are counted
  in, and what `check-ci-budget` reconciles the bounds of. `[open: whether the wall clock should be bought by
  changing the shape of the queue -- and if so, which of the two jobs the shared prefix belongs to]`

## v3.163 — the head of the queue is a shape, and a request that did not state its ceiling

`O-147` asked whether the wall clock should be bought by changing the shape of the queue, and it
described the purchase from one reading: *"`verify` **429 s** -- `typecheck` 10 s, `lint` **186 s**,
`coverage` **206 s** in one job -- with `gates-audit` **417 s** behind it"*. The answer this round
gives is not yes and not no. It is that the entry priced one job and the thing to price is the
**shape six jobs share**, and that no single half of the purchase is worth making.

The ledger first. Every job's body, from reading 64 (`45940813606` on `7275eb38`), with the six
setup steps (checkout, Node, pnpm, install, shells, build) subtracted:

| job | total | prefix | body | steps in the body | heaviest step |
| --- | --- | --- | --- | --- | --- |
| `gates-audit` | **470 s** | 21 s | **443 s** | 4 | gate-fail shard 2 of 2, **195 s** |
| `verify` | 437 s | 20 s | 413 s | 6 | coverage, **211 s** |
| `batteries-heavy` | 399 s | 19 s | 376 s | 2 | type-miss probe, **261 s** |
| `batteries` | 394 s | 20 s | 371 s | 11 | gate-fail shard 1 of 2, **193 s** |
| `sensitivity` | 178 s | 37 s | 134 s | 2 | proved exits, **117 s** |
| `sensitivity-shard` | 150 s | 30 s | 115 s | 1 | proved exits shard 2 of 2, **115 s** |
| `artefacts` | 61 s | 21 s | 35 s | 7 | doc guards, 17 s |
| `backend` | 41 s | 11 s | 26 s | 2 | a foreign backend, 20 s |
| `cold-tree` | 22 s | 15 s | 3 s | 3 | doc guards, 2 s |

Five of those jobs are the same object: a **series of independent mutation batteries**, each
paying one prefix to run subjects that never read each other's results. Their bodies total
**1,439 s** across five lanes -- **443, 376, 371, 134, 115** -- and the workflow's wall clock is
the heaviest lane plus its prefix. So the entry's premise was a reading of a head that moves: of
the last eight readings, **five** put `gates-audit` first and **one** put `verify` first, and the
v3.162 record already said so in its own words (*"the queue's head moved twice across three
runs"*).

Three prices, each measurable from that table:

| move | new head | wall clock | bought |
| --- | --- | --- | --- |
| split `verify` into lint+typecheck and coverage, change nothing else | still `gates-audit` at **470 s** | **470 s** | **0 s** |
| rebalance the five battery lanes only, keep nine jobs | `verify` at **437 s** | **437 s** | **33 s** |
| both: lanes balanced to **1,439 / 5 = 288 s** + prefix, and `verify` cut to **235 s** | **309 s** | **309 s** | **161 s** |

The middle row is why the entry as written is refused: `verify` split alone buys nothing, because
the head was never `verify` on the tree the split would ship to. The bottom row is why it is not
closed as "no": the purchase exists, it costs one more install and build (**~20 s**, which is
already inside the 309 s) plus the ledger work of a tenth job, and it is worth **161 s** -- but
only as a pair, and only with the lanes rebalanced by a committed table rather than by hand,
because a hand-placed assignment is the second partition this repository keeps refusing
(`assignShards` exists so that there is one). `O-148` is that sentence with its numbers.

Two defects arrived in the same pass, both from auditing the calls this repository makes rather
than the files it ships.

**The adapters that own the token limit did not state one** (finding 677). `anthropic.ts` sends
`max_tokens` on every body; `buildOpenAiCompatibleRequest` -- the core behind DeepSeek and OpenAI,
so two of the three shipped adapters -- sent none, and `scripts/derive-fault-golden.mjs` justified
having no cap of its own by saying *"the concrete adapters own their own token limits"*. The
ceiling is now a required field of the request with `OPENAI_COMPATIBLE_DEFAULT_MAX_TOKENS = 4096`,
all three adapters and the registry accept and forward `maxTokens`, and the arc of a run is
computable in advance: **34** samples, **19,779** characters of prompt, **34 x 4096 = 139,264**
completion tokens at the ceiling.

**A percentage divided two populations** (finding 678). `gateDrift`'s `change` summed the tree's
lines over the gates it could count and divided by the table's lines over every row, so one unread
gate of three made the reading say the tree had fallen **6.7%** -- the exact arithmetic its own
`moved` list refuses with `to: null`. `readLines` is now the denominator, `read` and `unread` name
the split, and the printed sentence says which population the percentage is over. It was latent
from the day it was written: the one caller hands over a tree keyed exactly as the table, so the
branch could not be reached -- which is why it is written down here rather than left to the next
caller to discover.

The edits had their own counting consequences, and they were re-derived rather than trusted. Inserting the ceiling and
the population moved **17** rows of `golden-master/gate-sites.json`; re-running the deriver carried **156 of 156**
failure-site annotations and **120 of 120** throw annotations by identity, and the inventory did not move (**156** sites
across **69** of **103** scripts). `golden-master/sensitivity-costs.json` keys its witnesses by `script:line`, so every
key moved: **143** rows were renumbered by re-running the battery that writes the table (`--costs`, **69** claimants,
**262** claims, **734.4 s** of child time, **332** runs in **3.1 min**), which re-proved all **262** claims on its way
-- **149** exits hollowed and **113** throws removed, and a test goes red for every one of them.

The head moved once more while this round was being settled: reading **65**, the run of the commit that ships it,
put `verify` first at **451 s** with `gates-audit` at **437 s** -- the second time in nine readings that `verify` led,
and the ninth time the head is whatever the afternoon made heaviest. That is not a contradiction of the three prices
above; it is the reason they are three, and the reason the middle one (rebalance alone, **33 s**) is worth stating:
the day a rebalanced queue is measured, the head is whichever lane the runner was slow in.

### Readings

> Ledger for `v3.163`.

| item | value |
| --- | --- |
| the queue, by body | **1,439 s** of battery work across five lanes: `gates-audit` **443** (4 batteries), `batteries-heavy` **376** (2), `batteries` **371** (11), `sensitivity` **134** (2), `sensitivity-shard` **115** (1); `verify`'s body is **413 s** in 6 steps and is not a battery lane |
| the head, over eight readings | `gates-audit` first in **five** (`45837753166`, `45847128112`, `45928458435`, `45936208473`, `45940813606`), `batteries` first in **two**, `verify` first in **one** (`45935289140`, the reading `O-147` was written from) |
| the three prices | split alone **0 s** (head stays `gates-audit`); rebalance alone **33 s** (head becomes `verify`); both **161 s** (head **309 s**) |
| what the LLM body states now | `max_tokens`, defaulting to **4096**, on all three adapters; `LlmProviderOptions` carries it and `createLlmProvider` forwards it |
| what a run can be priced at | **34** requests x **4096** tokens = **139,264** completion tokens at the ceiling, over **19,779** characters of prompt in `golden-master/fault-extraction/samples.json`, paced at **250 ms** |
| what the LLM body still does not state | a timeout -- `O-149`, because a ceiling on tokens does not bound a wait |
| the drift reading, before and after | a tree that could count two of three gates read **-6.7%**; it now reads **0.0%** over the **2** gates both sides counted, with **1** named as uncounted |
| falsification | the two request bodies this tree already pinned went red the moment `max_tokens` arrived, and a third test reads the wire (`maxTokens: 512` must post **512**); the drift test now pins `read`, `unread`, `readLines` and `change` where it pinned only `moved` and `treeLines`, and the spawned shard run pins the sentence by its numbers |
| the edits' own counting consequences | `gate-sites.json` moved **17** rows and carried **156 / 156** site annotations and **120 / 120** throw annotations by identity (inventory unchanged: **156** sites, **69** scripts); `sensitivity-costs.json` renumbered **143** witness keys, re-derived by `--costs` (**69** claimants, **262** claims, **734.4 s**, **332** runs in **3.1 min**) and re-proved all **262** claims (**149** exits hollowed, **113** throws removed) |
| `core` test suite | **264 files, 7,143 tests passed** (at v3.163) |
| coverage | core **99.98 / 99.95 / 100 / 99.98**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (at v3.163) |
| `cli` test suite | **4 files, 187 tests passed** (at v3.163) |
| repo test suite | **268 files, 7,330 tests passed** (at v3.163) |
| new tests | **7,139 -> 7,143, +4**: one for the ceiling on the wire, one for each adapter passing it down, and one for the exported constant |
| test lines | **123,859 -> 123,970 core** |
| `Tracked files` | **689**, unchanged: the round added no file |
| CI | run `45973021889` on `3673a82d`: **9 of 9 jobs success**, **451 s** of wall clock (the longest job is `verify` at **451 s**, `gates-audit` **437 s**, `batteries` **344 s**), reading **65** -- the run of the commit that ships this round, and a ninth reading in which the head is a different job from the one before it |

### Left open

- `O-148` · **The queue's wall clock is bounded by a series of batteries, and the shape only pays as a pair.**
  Five jobs are series of independent mutation batteries -- `gates-audit` **443 s** in four,
  `batteries-heavy` **376 s** in two, `batteries` **371 s** in eleven, `sensitivity` **134 s** in two,
  `sensitivity-shard` **115 s** in one -- and the wall clock is the heaviest lane. Splitting `verify`
  alone buys **0 s**, rebalancing the lanes alone buys **33 s**, and both buy **161 s** by bringing the
  head to **309 s**. What is left to decide is the assignment's provenance: a committed table divided
  by `assignShards` (one placement rule, the sites and gates tables already do this) or a hand-placed
  split. `[open: whether the lane-to-battery assignment is derived from a committed cost table or placed by hand -- and whether the tenth job's ledger cost is paid before or with the split of verify]`
- `O-149` · **A call states its ceiling and not its patience.**
  Every adapter now sends `max_tokens`, and none sends a timeout: an endpoint that accepts the
  connection and never answers holds the step until the job's ceiling. `anthropic.ts`,
  `openai-compat.ts` and the derive script all await `fetch` with no `AbortSignal`, so the only
  bound on a hung request is the workflow. What makes this a decision rather than a patch is the
  number: a timeout short enough to fire on a legitimate slow generation is a gate that fails on
  the harmless case, and this repository has refused that shape twice. `[open: what timeout a generation may be given, and whether it is one number for every provider or one per adapter, given that no run in this repository has ever measured a slow-but-valid completion]`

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
| `core` test suite | **275 files, 7,411 tests passed** (as of this commit) -- 12 HITL budget tests, 10 dashboard trend/append tests, 5 CLI parse tests and the help-topic enumeration |
| coverage | core **99.96 / 99.43 / 100 / 99.97**, cli **100 / 100 / 100 / 100** -- statements, branches, functions and lines, read from `coverage/coverage-summary.json` (as of this commit) |
| `cli` test suite | **4 files, 205 tests passed** (as of this commit) |
| repo test suite | **279 files, 7,616 tests passed** (as of this commit) |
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
