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
