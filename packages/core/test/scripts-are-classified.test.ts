import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { stripCommentsAndStrings } from '../../../scripts/budget-readings.mjs';

/**
 * Every script in `scripts/` is classified, and the classification is checked.
 *
 * ## The gap this closes
 *
 * `gates-are-testable.test.ts` proves that four specific gates can fail. It does
 * so with four hand-written `describe` blocks, and that is the whole of its
 * enumeration: nothing asks whether the list is complete. Adding a new gate to
 * `scripts/` therefore adds an unproved gate, and no test notices -- which is
 * exactly the shape `docs/progress.md` names when it says a gate with no test is
 * neither a threshold nor an enumeration.
 *
 * `golden-master/gate-sites.json` closes half of it: every `process.exit(1)` in
 * the tree is enumerated and, by `gate-sites-are-proven.test.ts`, must name the
 * test that proves it. What that leaves open is the *other* half -- a script
 * with no failure exit at all is absent from the inventory, and absence is
 * reported as nothing. `serve-site.mjs` and `probe-category-inference.mjs` are
 * in the tree right now with no test naming either, and until this file existed
 * their status was indistinguishable from a gate someone forgot to write down.
 *
 * ## The register
 *
 * Every `scripts/*.mjs` falls into one of four classes, and the class is stated
 * here rather than inferred:
 *
 *   - **gate** -- exits non-zero on a defect. Named by `gate-sites.json`, and
 *     each of its sites must be proved there. The two lists must agree.
 *   - **probe** -- reports a reading and exits non-zero when it cannot take one.
 *     Listed in the inventory like a gate when it has a failure exit.
 *   - **tool** -- runs forever or produces an artefact; no verdict to assert.
 *   - **harness** -- exists only to be driven by a battery.
 *   - **data** -- a module under `scripts/` that exports a table and has no
 *     `main`. It is imported rather than run, so it has no exit and no verdict.
 *   - ~~**computed-probe** -- a probe whose exit is computed rather than literal,
 *     so the inventory cannot fingerprint it.~~ **Removed**: the class existed
 *     because the deriver read `process.exit(1)` and dropped everything else into
 *     `excluded.computed`, and its members were listed here as "a recorded
 *     decision rather than an omission". The deriver now treats **any** statement
 *     position exit whose argument is not the literal `0` as a failure site, so
 *     every member of this class is in the inventory and none of them is an
 *     exclusion. A class whose reason has gone is a class that has to go with it,
 *     and nothing but a reading of that reason would have removed it.
 *
 * The check is an equality, not a subset: a script that appears in `scripts/`
 * without an entry here fails this test, and an entry here naming a script that
 * no longer exists fails it too. That is what makes the register a gate rather
 * than a comment.
 *
 * ## Why the register is written down instead of derived
 *
 * A derived classification would be `has a process.exit(1)` -- and that is
 * precisely the predicate that cannot tell a missing test from a script with
 * nothing to test. The value of writing it down is that a human has to say which
 * it is, and a reviewer sees the claim. Every class beyond `gate` is a claim
 * this file can only check for *consistency* with the inventory, and the
 * consistency check is what stops the register from drifting into decoration.
 */

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPTS = resolve(ROOT, 'scripts');

/**
 * What each script is, and why.
 *
 * The `why` clause is required for the two classes that have no failure exit,
 * because those are the ones a reader cannot verify by looking at the inventory.
 * For a `gate` or `probe` the inventory already proves the claim, so the reason
 * is optional there and present only where it adds something the inventory does
 * not carry.
 */
type Klass = 'gate' | 'probe' | 'tool' | 'harness' | 'data';

interface Entry {
  class: Klass;
  why?: string;
}

const REGISTER: Record<string, Entry> = {
  // --- Data: imported by other scripts, never run directly ---
  'machine-state.mjs': {
    class: 'data',
    why:
      'The machine line a measured step prints beside its own output and the parser the recorder reads ' +
      'it back with: `machineLine`, `parseMachineLine`, `MACHINE_PREFIX` and `MACHINE_FIELDS`. No main ' +
      'and no exit -- `verify-sites-are-sensitive.mjs` prints the line and `measure-ci-baseline.mjs` ' +
      'attaches it to the reading -- and the two share one spelling of the format so the printer and the ' +
      'parser cannot disagree (O-141).',
  },
  'retry-wait.mjs': {
    class: 'data',
    why:
      'The single reader of a stated retry backoff, imported by `read-remote-index.mjs` and ' +
      '`fetch-official.mjs`. It exports a bound and a refusal predicate and has no main and no exit, so ' +
      'there is no site to enumerate; the two scripts hold the exits and their tests drive the refusal. ' +
      'It exists because `Number(process.env...)` followed by `setTimeout` turns `NaN`, a negative ' +
      'number or a delay above a timer\'s range into a one-millisecond wait -- a backoff that does not ' +
      'wait, against a host that just answered 429 -- and two copies of the rule would drift.',
  },
  'count-flag.mjs': {
    class: 'data',
    why:
      'The single reader of a flag that states a count, imported by `check-official.mjs` (`--heap-budget`) ' +
      'and `verify-reader-against-backend.mjs` (`--timeout`, `--gone-timeout`). It exports a refusal ' +
      'predicate and has no main and no exit, so the two scripts hold the exits. It exists because ' +
      '`Number(...)` with no read turned `abc` and `0` into a silent default, and negative or infinite ' +
      'values into a share or deadline that could never refuse. Two copies of that rule would drift.',
  },

  'format-spec.mjs': {
    class: 'data',
    why:
      'The field-contract table shared by gen-examples.mjs and the docs generator. It exports a constant ' +
      'and has no main, so there is no exit to enumerate and no reading to assert; the scripts that ' +
      'consume it are what carry the verdicts.',
  },

  'budget-readings.mjs': {
    class: 'data',
    why:
      'The scanner and the four budget readers, imported by `check-test-budgets.mjs` and by ' +
      '`timeout-budget.test.ts`. It exports functions and has no main, so there is no exit to ' +
      'enumerate; the gate holds the verdict and the test holds the rule. It exists because ' +
      '`timeout-budget.test.ts` used to carry its own copy of all five, and the copies drifted: ' +
      'the gate ended a pattern at the first slash even inside a character class and reported a ' +
      'file that states 30 000 ms as stating none (finding 558).',
  },

  'lane-costs.mjs': {
    class: 'data',
    why:
      'The lane plan and its drift instrument: `placeLanes`, `matchJobs` and `laneErrors` over ' +
      '`golden-master/battery-lanes.json`, plus `priceOf`, `observeLoads`, `observeDrift` and ' +
      '`shapeSignature`. It exports functions and has no main and no exit, because the verdict is ' +
      'a test -- `battery-lanes.test.ts` refuses a workflow and a table that disagree about a step, ' +
      'a lane or an order (v3.164), and `lane-drift.test.ts` prices the fixed shape under every ' +
      'readings ledger that can afford it and shows a re-derivation moves the shape (v3.165).',
  },

  'reconcile-readings.mjs': {
    class: 'gate',
    why:
      'It exits 3 when a successful accuracy run is absent from the record and 2 when the run list or ' +
      'the record cannot be read, so it is a gate by the inventory rule. Both sites are proved by ' +
      '`readings-reconcile.test.ts`, which drives it over a saved API payload -- the only test in the ' +
      'tree that spawns it, because the live form needs a token and a network.',
  },

  'census-corpus.mjs': {
    class: 'gate',
    why:
      'It exits 1 when a fault type appears that nothing in this repository can name, 2 when its input ' +
      'cannot be read or declares no cases, so it is a gate by the inventory rule. ' +
      '`census-corpus-script.test.ts` spawns it for every exit it owns. It is the reading finding 343 ' +
      'turned on -- a category read from a suite name rather than from a case -- so its failure mode is ' +
      'the one that matters: a corpus whose faults land in a bucket labelled "we do not know" while every ' +
      'figure grouped by category silently averages over them.',
  },

  'read-remote-index.mjs': {
    class: 'gate',
    why:
      'It exits 3 on a malformed invocation, 2 on bytes that are not a readable zip or an archive that ' +
      'needs a zip64 central directory, and 1 when the host refuses after retrying, so it is a gate by ' +
      'the inventory rule -- the same class as `fetch-official.mjs`, which reads the same host. ' +
      '`read-remote-index.test.ts` spawns it over a zip built by `zip` and a range-honouring server, so ' +
      'every exit it owns is driven, including the refusal that is this script\'s supported-scope ' +
      'statement rather than a transport failure.',
  },

  'check-rulegen-agreement.mjs': {
    class: 'gate',
    why:
      'It exits 1 when a verdict disagrees with the layout answer set, when a refusal names a reason ' +
      'the answer set does not, or when the file cannot be read, so it is a gate by the inventory ' +
      'rule. `rulegen-agreement.test.ts` spawns it for every exit it owns, over a copy of the answer ' +
      'set with one verdict flipped and once with one reason changed -- a verdict-only check would ' +
      'pass a validator that refused everything for a single reason. Its reading is deliberately not ' +
      'the exit: the alias table is allowed to miss a column name outside its vocabulary, because ' +
      'that is what the model-side channel exists for, so its count is printed and not gated.',
  },

  'check-fault-cases.mjs': {
    class: 'gate',
    why:
      'It exits 2 when a four-layer case is incomplete, unindexed or below the floor, and 1 when ' +
      'the index or a case cannot be read, so it is a gate by the inventory rule. ' +
      '`check-fault-cases.test.ts` spawns it for every exit it owns. The floor it reports is the ' +
      'only number in this repository that moves as annotation proceeds, which is why it is ' +
      'printed on every run rather than being a threshold nobody reads.',
  },

  'record-reading.mjs': {
    class: 'gate',
    why:
      'It exits 3 when a run cannot be recorded as it stands, 2 when a recorded reading disagrees with ' +
      'the artefact it names, and 1 when it cannot read its inputs, so it is a gate by the inventory ' +
      'rule. `record-reading.test.ts` spawns it for every exit it owns. It is also the only script that ' +
      'writes `readings.json`, which is why its refusals matter more than its successes: a second entry ' +
      'for one run, or an entry for a run the file calls unreadable, would leave the evidence the M1 ' +
      'milestone rests on disagreeing with itself.',
  },

  'ledger-runs.mjs': {
    class: 'data',
    why:
      'The workflow runs the progress ledger reports, as functions: which rows are closing readings, ' +
      'which run ids they name, and which rows name none. It exists because the budget gate could check ' +
      'every number in the recording and still not notice that the recording described a tree nobody ' +
      'shipped -- the ledger is the only place that says which run a round ended on. No main and no ' +
      'exit: `check-ci-budget.mjs` holds the verdict, so this file is importable by the cases that ' +
      'drive it, and the gate stays a file the meta-gate can hollow out.',
  },
  'type-miss-readings.mjs': {
    class: 'data',
    why:
      'The readings `probe-type-misses.mjs` prints, as functions: one recorded run body, the two field ' +
      'filters over it, and the golden corpus reader. No main, no exit -- the probe holds the report and ' +
      'is spawned, because a probe a test imports cannot be proved by emptying it. The move also deleted ' +
      'three duplicate guards that made their own rows unprovable: two copies of "this run is not in the ' +
      'table", and three copies of "this corpus carries no samples array" -- the last three over the same ' +
      'file, which is why only the first of them could ever have fired.',
  },
  'live-figures.mjs': {
    class: 'data',
    why:
      'The sizes the live list may state: `sizesIn` reads a figure and the date that may follow it, ' +
      '`spansIn` and `subjectOf` find the file a figure is the size of, `statesSameSize` compares one ' +
      'with a measurement at half a unit in the last place the figure states, and `sizeProblems` ' +
      'writes the two refusals. It is pure -- it reads no file, so every rule in it is testable ' +
      'against a table -- and the gate that runs it is `check-open-list.mjs`, which supplies the ' +
      'measurement. The defect it answers is finding 621: `O-019` quoted 96 KB for a file of 165,067 ' +
      'bytes and nothing read the sentence for nineteen rounds.',
  },
  'unit-nouns.mjs': {
    class: 'data',
    why:
      'The vocabulary of unit nouns, the census over it, the coincidences it finds, and the partition ' +
      'that turns part of a judgement into something a run can check. It is pure: `nounsIn` reads a ' +
      'line, `censusOf` folds the gates\' summaries, `coincidencesOf` names a count two gates print ' +
      'for different populations and says whether one population holds them, and `agreementOf` reads ' +
      'the counts a group of gates has in common. The gate that runs it is `check-unit-nouns.mjs`.',
  },
  'staged-mutation.mjs': {    class: 'data',
    why:
      'The comparison a commit boundary needs: for every file a mutation battery recorded, is the ' +
      'staged blob the one whose bytes hash to the recorded digest? No main and no exit -- ' +
      'check-staged-mutation.mjs prints the verdict, and the rule lives here so ' +
      'staged-mutation.test.ts can drive it, because that gate is hollowed by the meta-gate and a ' +
      'test may not import it. The defect it answers is finding 310: `git add -A` runs while a ' +
      'battery holds a mutation, `git status` is clean because the index took it too, and the pair ' +
      'nothing compared is the index against the record.',
  },
  'git-hooks.mjs': {
    class: 'data',
    why:
      'The one decision `pnpm install` makes about this clone: point core.hooksPath at .githooks, ' +
      'set the hook executable, and read the setting back. No main and no exit -- ' +
      'install-git-hooks.mjs prints it, and git-hooks.test.ts drives it against fixture checkouts, ' +
      'including the two states a real checkout cannot be built into: git refusing to write the ' +
      'setting, and the setting reading back as something else. Finding 312 is the second of those ' +
      'two silences one level down: git ignores a hook with no execute bit, prints a hint, and ' +
      'commits anyway.',
  },
  'git-in.mjs': {
    class: 'data',
    why:
      'The runner two modules share: `git -C <root> <args>`, stdout or null. It exists because the ' +
      'same six lines were written twice -- once in gate-receipt.mjs with `cwd: root` and once in ' +
      'git-hooks.mjs with `-C root` -- and neither was taken by anything but itself, which is why the ' +
      'duplication survived: the module that had a test looked proved (finding 566). git-in.test.ts ' +
      'holds the contract (four ways to fail all end at null) and the equivalence the consolidation ' +
      'rests on. No main and no exit.',
  },
  // --- Gates: each has failure exits, all enumerated in gate-sites.json ---
  'install-git-hooks.mjs': {
    class: 'gate',
    why:
      'It exits 1 when the checkout has no .githooks/pre-commit, when git refuses to write ' +
      'core.hooksPath, and when the setting reads back as something else, so it is a gate by the ' +
      'inventory rule. `prepare` runs it on every install, so a red exit here fails the install ' +
      'rather than leaving a clone unguarded and quiet about it.',
  },
  'check-staged-mutation.mjs': {
    class: 'gate',
    why:
      'The reader at the commit boundary, and the only thing that calls the comparison: it exits 1 ' +
      'for an argument it cannot honour, a directory that is not a checkout, a journal it cannot ' +
      'read, a recorded path outside this checkout, a recorded entry whose bytes are missing, and ' +
      'an index that holds a mutation. `.githooks/pre-commit` runs it, so the failing exit is what ' +
      'refuses a commit; staged-mutation.test.ts spawns it for every exit it owns and drives a real ' +
      '`git commit` through the shipped hook for the two that matter.',
  },
  'acceptance-shape.mjs': {
    class: 'data',
    why:
      'What a clause of `docs/acceptance.md` owes a reader, as functions: an address a reader can ' +
      'open, a round in the heading, and an index that is a projection of the headings. No main and ' +
      'no exit -- check-acceptance-shape.mjs holds the verdict and is spawned, because a gate a test ' +
      'imports cannot be proved by emptying it.',
  },
  'apply-pins.mjs': { class: 'gate' },
  'build-example-bundle.mjs': { class: 'gate' },
  'check-backend-support.mjs': { class: 'gate' },
  'check-ci-budget.mjs': {
    class: 'gate',
    why:
      'The verdict for the batteries job\'s step budgets. It had no subject until v3.25: the job spent ' +
      'twenty of its thirty minutes and every minute of it belonged to the job, so a mutation that hung ' +
      'was reported as "the job timed out", naming fourteen steps and none of them guilty.',
  },
  'check-cli-reference.mjs': { class: 'gate' },
  'check-data-model-vocabularies.mjs': { class: 'gate' },
  'check-aggregate-tables.mjs': {
    class: 'gate',
    why:
      'It reduces a corpus case\'s logs.csv with its cluster_info.json and compares the result to the ' +
      'logts.csv the corpus shipped, cell by cell -- 2910 of them for RE2-OB/checkoutservice_cpu/1. ' +
      'The point is not the table: it is that the three sentences this repository used to publish about ' +
      'that table were uncheckable, and one of them ("one row a minute") is false by a factor of four.',
  },
  'check-doc-counts.mjs': { class: 'gate' },
  'check-coverage-readings.mjs': {
    class: 'gate',
    why:
      'The reader the coverage table never had. `check-doc-counts.mjs` holds the suite counts to a run and ' +
      '`derive-gate-sites.mjs` holds the site count to a derivation; the four coverage figures were held ' +
      'to nothing, which is how the page published 99.93 branches for eight rounds while every ledger read ' +
      '99.80 (finding 481) -- and why two instruments, clover and v8, could answer 99.980 and 99.97 with ' +
      'the prose naming neither (finding 539). It refuses a stale figure, a missing dimension, a duplicate ' +
      'row and a report without one of the four totals, and it prints the instrument beside the number.',
  },
  'check-test-budgets.mjs': {
    class: 'gate',
    why:
      'The reader `timeout-budget.test.ts` said it could not be. That table checks every row it holds ' +
      'and grows only when a run goes red, which it wrote about itself three times; three of its eight ' +
      'rows arrived that way. The two numbers were already in the pipeline -- `test:coverage` writes a ' +
      '`duration` for every test, each file states its budget in one of four spellings -- and nothing ' +
      'compared them. Its first run named `gates-are-testable-is-enumerated.test.ts` at 1 015 ms with ' +
      'no budget, which is the shape of all three rows a red run had to find.',
  },
  'check-l4-status.mjs': { class: 'gate' },
  'check-repository-table.mjs': {
    class: 'gate',
    why:
      'It exits 1 when a row of the `## Repository` table has drifted, names a metric it cannot derive, ' +
      'has gone missing, or dates its `Commits` count at a revision that does not resolve, so it is a ' +
      'gate by the inventory rule. `check-repository-table.test.ts` spawns it against a five-file ' +
      'repository built in `tmpdir()`, which is the only way to exercise its refusals without editing ' +
      'the document it guards -- the shipped table is the positive control, not the test.',
  },
  'check-no-absolute-paths.mjs': { class: 'gate' },
  'check-no-mock.mjs': { class: 'gate' },
  'check-no-secrets.mjs': { class: 'gate' },
  'check-no-unsafe-shell.mjs': { class: 'gate' },
  'check-no-vendored-data.mjs': { class: 'gate' },
  'check-audit-volumes.mjs': {
    class: 'gate',
    why:
      'The audit log is one index and four volumes, and this is what holds the split: one heading form, ' +
      'one numbering, one size budget per volume, and an index that names every volume. It is also the ' +
      'reason the log cannot drift back into four heading forms, which is how a census of it came to ' +
      'report 127 entries where there were 191.',
  },
  'audit-volumes.mjs': {
    class: 'data',
    why:
      'What the audit log split means, as functions: contiguous volume numbering, a byte budget per ' +
      'volume, one heading form, and an index row per volume whose range and count are read from the ' +
      'file. It has no main and no exit because the verdict is check-audit-volumes.mjs -- and the ' +
      'reading had to leave that gate, because verify-gates-are-testable.mjs proves a gate by emptying ' +
      'it, and a test that imports the emptied file dies at its first statement: the meta-gate reported ' +
      'exactly that ("exited 1 and named no failing test") until the two halves were separated.',
  },
  'progress-volumes.mjs': {
    class: 'data',
    why:
      'What the progress log split means: contiguous volume numbering, a byte budget, a volume that ' +
      'begins at a round, one order across two naming eras, and an index row whose count and labels are ' +
      'the file\'s. No main and no exit -- check-progress-volumes.mjs holds the verdict and is spawned, ' +
      'because a gate that a test imports cannot be proved by emptying it.',
  },
  'site-proofs.mjs': {
    class: 'data',
    why:
      'The hook, the trace parser and the per-file comparison, split out so the gate can be ' +
      'emptied without the reading dying with it -- the same reason `gate-proofs.mjs` is here. ' +
      'Every one of its three questions is a thing that was wrong in the safe direction once: a ' +
      'parser that kept the test frames would make every claim look honoured, and a comparison ' +
      'pooled across files would hide a pointer to the wrong file.',
  },
  'throw-witness.mjs': {
    class: 'data',
    why:
      'A module loader that rewrites each `throw` statement in `scripts/` to announce the line it ' +
      'is about to throw from, so that a throw a caller catches can be observed at all. It is a ' +
      'reading, not a verdict: it exits nothing, prints nothing, and changes no status. Registered ' +
      'as a loader by `site-proofs.mjs`\'s preload only when `RCA_THROW_WITNESS` is set, and ' +
      'imported by its own test to exercise the rewrite as a function rather than through a child.',
  },
  'gate-proofs.mjs': {
    class: 'data',
    why:
      'Reading a hollowed run: which test files went red, and what the inventory claims about them. ' +
      'It is here because the meta-gate is a gate, so a test may not import it -- and the parsing is ' +
      'the part that was wrong once in the safe direction ("0 of 4 naming file(s)" for all 42 gates), ' +
      'which is a thing only a canned transcript can catch.',
  },
  'doc-counts-rows.mjs': {
    class: 'data',
    why:
      'What a published count row is and how it is rewritten, plus how a red run is reported. It ' +
      'lives outside measure-doc-counts.mjs because two tests import it and that file is a gate -- ' +
      'a gate a test imports cannot be proved by emptying it (finding 196), and this is the second ' +
      'time the rule was learned by running the meta-gate instead of by reading a check.',
  },
  'docs-corpus.mjs': {
    class: 'data',
    why:
      'The progress log as a corpus -- the index and every volume in reading order -- for the three ' +
      'guards that read published counts and open lists out of it. It exists because the split silently ' +
      'shrank their scope to 69 KB of 521 KB; a reader that names one path cannot see a document that ' +
      'became four files.',
  },
  'check-comments-language.mjs': {
    class: 'gate',
    why:
      'The verdict for comment-language.mjs: no source file in the tree carries a run of eight Han ' +
      'characters of prose in a comment. The document reader next door covers markdown, so every ' +
      'comment in src/, scripts/ and 246 test files was reviewed by reviewers -- an instrument that ' +
      'sees the lines that changed and nothing else.',
  },
  'comment-language.mjs': {
    class: 'data',
    why:
      'The scanner the comment verdict is built on: where a string, a regex and a template literal end, ' +
      'why a shebang is not a regex, which lines a block comment puts its decoration on, and how many ' +
      'comment openers it skipped as text. No main and no exit -- check-comments-language.mjs holds the ' +
      'verdict and is spawned, because a gate a test imports cannot be proved by emptying it.',
  },
  'check-workflow-language.mjs': {
    class: 'gate',
    why:
      'The verdict for yaml-language.mjs: no workflow file carries a run of eight Han characters of ' +
      'prose in a `#` comment. The source reader next door states in its own header that it does not ' +
      'read these five files, because a `#` in YAML is four grammars rather than one -- so the one ' +
      'directory whose comments are almost all prose about why a step exists was read by nothing.',
  },
  'yaml-language.mjs': {
    class: 'data',
    why:
      'The scanner the workflow verdict rests on: where a plain scalar ends and a comment starts, how ' +
      '`\'\'` closes a single-quoted scalar, which rows a block scalar owns, and how many `#` marks it ' +
      'classified into each of four buckets. No main and no exit -- check-workflow-language.mjs holds ' +
      'the verdict and is spawned, because a gate a test imports cannot be proved by emptying it.',
  },
  'check-docs-language.mjs': {
    class: 'gate',
    why:
      'The verdict for docs-language.mjs: no markdown document in the tree carries a run of eight Han ' +
      'characters outside a quotation. Three rounds of the progress log (v3.69, v3.83, v3.84) were ' +
      'written in Chinese, and the twenty gates that read those documents ask about counts, citations, ' +
      'volume boundaries and headings -- not one of them asks what language a sentence is in.',
  },
  'docs-language.mjs': {
    class: 'data',
    why:
      'The reading the language verdict is built on: which files are documents, what a code span is when ' +
      'its delimiter is two backticks, why a fence and a block quote are quotations rather than prose, and ' +
      'where the threshold sits. No main and no exit -- check-docs-language.mjs holds the verdict and is ' +
      'spawned, because a gate a test imports cannot be proved by emptying it.',
  },
  'check-progress-volumes.mjs': {
    class: 'gate',
    why:
      'The verdict for the progress log\'s split: volume numbering, byte budget, a boundary between two ' +
      'rounds rather than inside one, the order across the Pass and v2 eras, the index row, and no round ' +
      'left behind in the index.',
  },
  'audit-citations.mjs': {
    class: 'data',
    why:
      'Reading citations of findings out of the documentation: which numbers have a heading, which ' +
      'sentences cite them, and which citations resolve to nothing. It holds no verdict, because the ' +
      'gate that does is hollowed by the meta-gate and a test may not import it (finding 196).',
  },
  'check-citations.mjs': {
    class: 'gate',
    why:
      'The verdict for the audit log\'s own cross-references: every `finding N` the documentation writes ' +
      'must name a heading that exists. Measured on the first run: 977 citations of 201 numbers, two of ' +
      'them naming nothing.',
  },
  'check-acceptance-shape.mjs': {
    class: 'gate',
    why:
      'The shape of `docs/acceptance.md`, and the index that lets one of its 39 clauses be found. ' +
      '`O-019` argued for 71 rounds that the file grows by a clause per round; v3.133 measured it and ' +
      'found the axis wrong -- 35 of 37 clauses hold both a rule and the way it was reached -- so what ' +
      'the file owes is an address a reader can open and a round in the heading, not a shorter file.',
  },
  'check-open-list.mjs': { class: 'gate' },
  'check-unit-nouns.mjs': {
    class: 'gate',
    why:
      'The reader O-091 asked for. Nine unit nouns are printed by more than one gate, and the count 8 ' +
      'is printed as `row(s)` by two of them for two unrelated tables -- a fault case\'s pre-injection ' +
      'window and the rows under `## Repository`. Both lines are right; read four lines apart in a CI ' +
      'log they are indistinguishable from one number printed twice, and nothing in the tree asked. ' +
      'The number of shared nouns is not written down here on purpose: it is in the gate\'s own ' +
      'summary every run, and a copy in a description is a second number to keep equal.',
  },
  'check-official-registry.mjs': { class: 'gate' },
  'check-official.mjs': { class: 'gate' },
  'check-readme-sample.mjs': { class: 'gate' },
  'check-roundtrip-record.mjs': { class: 'gate' },
  'check-user-guide.mjs': { class: 'gate' },
  'derive-backend-support.mjs': { class: 'gate' },
  'derive-fault-golden.mjs': { class: 'gate' },
  'derive-gate-sites.mjs': { class: 'gate' },
  'tree-repair.mjs': {
    class: 'data',
    why:
      'The gate session\'s preflight: run the injection batteries\' repair before the first step reads ' +
      'anything, so a tree a killed battery was holding is put back rather than measured. No main and ' +
      'no exit -- verify-local.mjs decides what to do with the three states, and it is a gate, so the ' +
      'decision lives here where tree-repair.test.ts can drive it against a fixture cache.',
  },
  'publish-plan.mjs': {
    class: 'data',
    why:
      'The decision a push makes, as a function: which commits the remote does not hold, what each one\'s ' +
      'tree is relative to the one before it, and the refusals that stop a plan from describing a history ' +
      'nobody wrote. No main and no exit -- `publish-cli.mjs` is the gate and this is what it asks. It moved ' +
      'here in v3.53 from a Python script outside both repositories, where the replay that repaired finding ' +
      '404 had been executed exactly once, against a live branch, in the round that wrote it.',
  },

  'publish.mjs': {
    class: 'data',
    why:
      'Executing a plan: the receipt check, the four API calls, and the assertion that the tip\'s tree ' +
      'survived the round trip before the ref moves. No main and no exit; the two transports it ships are ' +
      'what the suite drives, one against a bare repository and one against a server that speaks the API\'s ' +
      'shapes over a socket, so the end-to-end assertion is an equality of commit SHAs rather than of trees.',
  },

  'publish-cli.mjs': {
    class: 'gate',
    why:
      'It exits 2 on an argument it does not know and 1 on a refusal, so it is a gate by the inventory rule, ' +
      'and it is the only part of the publishing channel that is one: the decision and the execution are ' +
      'modules no test may hollow. Both exits are driven by `publish.test.ts`, which spawns it for a missing ' +
      'token, an unknown flag and a real push to a local remote.',
  },

  'publish-readings.mjs': {
    class: 'data',
    why:
      'It exits 1 for a file it cannot read and for a history whose rows do not describe a transport -- ' +
      'two retries of one request that are not consecutive, a status and an error at once, a timestamp ' +
      'that runs backwards -- so it is a gate by the inventory rule. Both exits are driven by ' +
      '`publish-readings.test.ts`, which spawns it over a good file, an empty one, an absent one and a ' +
      'flag with no value; and its two refusals are the reason a history cannot be half-written: an ' +
      'append over a file it could not parse would replace the only day the socket closed.',
  },

  'publish-readings-cli.mjs': {
    class: 'gate',
    why:
      'The verdict and the exit: which file to read, the summary, and the refusal when a row does not ' +
      'describe a transport. The rules live in `publish-readings.mjs` because a gate is proved by being ' +
      'emptied and a test that imported it would die in the worker before it could name a failing test; ' +
      'this file is spawn-only, the same pair `publish.mjs` and `publish-cli.mjs` make.',
  },

  'gate-receipt.mjs': {
    class: 'data',
    why:
      'What a green gate run leaves behind: a file under .git/rca-bench-verified keyed on the tree SHA-1 ' +
      'it verified, so a push can ask whether this content passed the gate instead of assuming it did. ' +
      'No main and no exit -- verify-local.mjs prints the decision and writes the file, and the decision ' +
      'is a pure function here because that file is a gate and no test may import it. Measured on the ' +
      'round that wrote it: the first of three pushed revisions was red on three of six jobs, over a ' +
      'tree the local gate rejects in under a minute, because the push speaks the Git Data API and a ' +
      'hook is a property of a command this repository does not use to publish. It also holds the two ' +
      'sentences that follow from the same decision -- `treeMoved` for the comparison and `runVerdict` ' +
      'for the word and the exit code -- because the gate prints them and may not be imported: leaving ' +
      'either in that file is a rule with no test (finding 563). Its third occupant is `rehearsal`: the ' +
      'inputs a run would have produced, one per shape the decision can take, so that the close-out a ' +
      'gate executes can be executed by a test. That table belongs here for the same reason the decision ' +
      'does -- a gate may not be imported -- and for a second one: it is the enumeration of this module\'s ' +
      'own branches, so a reader who adds a branch sees, twenty lines below, the sample that has to move ' +
      'with it (finding 564).',
  },
  'gate-steps.mjs': {
    class: 'data',
    why:
      'A reader for .github/workflows/ci.yml plus the one table that cannot be derived from it: ' +
      'which of its steps need a runner. No main, no exit code, no verdict of its own -- ' +
      'verify-local.mjs runs the result and gate-steps.test.ts holds the table against the workflow. ' +
      'The alternative was a second list of commands, and a copy of the workflow keeps saying green ' +
      'on the day a gate is added to it.',
  },
  'step-process.mjs': {
    class: 'data',
    why:
      'The runner: spawn one step under its own shell, directory, environment and budget, and kill ' +
      'the group it started when the budget is spent. Imported by verify-local.mjs and by the suite, ' +
      'never run directly, so there is no exit of its own to enumerate. It lives here rather than ' +
      'inside verify-local.mjs because that file is a gate -- hollowed out by ' +
      'verify-gates-are-testable.mjs, so no test may import it -- and the one piece of logic worth ' +
      'testing was inside it. step-process.test.ts drives this module against real processes: a ' +
      'step that hangs, a step that backgrounds a grandchild, and a step that exits non-zero.',
  },
  'doc-count-additivity.mjs': {
    class: 'data',
    why:
      'The one relation between the three published suite counts: core and cli are parts of repo, ' +
      'and nothing computed it. check-doc-counts.mjs holds documents to the declaration and never ' +
      'held the declaration to arithmetic, so a part typed rather than measured survived every ' +
      'guard that reads those numbers -- the committed file said 199 + 4 = 202 through a whole ' +
      'green docs:check. No main and no exit: the rule is a pure function so a test can hand it ' +
      'three numbers, and the guard only adds its problems to its own list. Plain JavaScript ' +
      'because the guard runs in the cold-tree job, which has no build.',
  },
  'doc-counts-vocabulary.mjs': {
    class: 'data',
    why:
      'The two vocabularies the count readers share: the marker list that decides which row claims to ' +
      'describe this commit, and the three scope words with the classifier that reads one out of a ' +
      'label. Three scripts face them from opposite sides -- check-doc-counts.mjs refuses a row that ' +
      'claims this commit, measure-doc-counts.mjs rewrites exactly those rows, and doc-counts-rows.mjs ' +
      'spawns one run per scope -- and a writer and a checker that disagree about either are wrong in ' +
      'opposite, silent directions. No main and no exit, so the inventory has nothing to enumerate; the ' +
      'classifier is proved by doc-counts-vocabulary.test.ts, the one test that imports this file, which ' +
      'is what the rule at the bottom of this file requires of a data module that exports a function ' +
      '(finding 565: it used to export one, and no test imported the module at all).',
  },
  // A gate that cannot run in CI, like `fetch-official.mjs`: its input is the
  // four CSVs upstream publishes under `rca/archive/`, which this repository
  // refuses to vendor. `--check` compares the committed corpus against a fresh
  // derivation and exits non-zero when they differ, so the verdict exists and is
  // enumerable; what does not exist is a CI job that could supply the bytes.
  'derive-openrca-archive.mjs': { class: 'gate' },
  'fetch-official.mjs': { class: 'gate' },
  'gen-examples.mjs': { class: 'gate' },
  'gen-rcaeval-cases.mjs': { class: 'gate' },
  'measure-ci-baseline.mjs': {
    class: 'probe',
    why:
      'It records how long each step of the batteries job took, from one workflow run, into ' +
      'golden-master/ci-baseline.json. It decides nothing and exits zero or with a usage error; the ' +
      'verdict on what it wrote is check-ci-budget.mjs, which is a gate and may not reach the ' +
      'network while this one must.',
  },
  'measure-doc-counts.mjs': { class: 'gate' },
  'score-fault-extraction.mjs': { class: 'gate' },
  'verify-example-pack.mjs': { class: 'gate' },
  'verify-scorer-stability.mjs': { class: 'gate' },
  // The proof inventory's own gate. Its subject is `provedBy`, and the reading it
  // makes is an experiment rather than a scan: one vitest per claimant file with a
  // hook on `process.exit`. Measured before it was written, 96 claims went in and two
  // came out false -- one a pointer naming a file that reached a different exit, one a
  // file that never reached the arm at all.
  'verify-site-proofs.mjs': { class: 'gate' },
  'verify-reader-against-backend.mjs': { class: 'gate' },
  // A gate whose subject is other gates: it empties each `check-*.mjs` and fails
  // if any of them can be emptied with no test noticing. Found by measurement
  // rather than by reading, and recorded because the tracking row for it said
  // "3 of 8 gates" while all thirteen were already caught -- the row was counting
  // the mechanism rather than the property.
  'verify-gates-are-testable.mjs': { class: 'gate' },
  // The second half of a proof, and the reason it is a gate rather than a battery
  // step: it decides whether each `provedBy` claim is a proof at all. A witness that
  // reaches an exit and passes whatever the exit does is a witness of the gate having
  // run, and `verify-site-proofs.mjs` cannot tell the two apart -- it asks about
  // reach. Measured before it was written: 100 claims, 0 survivors, which is what
  // makes it worth a job that runs on every push instead of a ledger checked by hand.
  'verify-sites-are-sensitive.mjs': { class: 'gate' },
  // The third question about a proof, and the one a title cannot answer. Rule 9 of
  // `gate-sites-are-proven.test.ts` asks an exemption to name the test that holds its
  // claim; this asks whether a change to the code makes that claim false and that test
  // go red. Six exemptions, eleven runs, and the mutant each claim rests on is
  // published beside the claim rather than kept here.
  'verify-claims-are-sensitive.mjs': { class: 'gate' },

  // --- Probes: a literal failure exit, enumerated in gate-sites.json ---
  'probe-agreement-baseline.mjs': { class: 'probe' },
  'probe-category-derivation.mjs': { class: 'probe' },
  'probe-denial-inventory.mjs': { class: 'probe' },
  'probe-modality-memory.mjs': {
    class: 'probe',
    why:
      'It measures what one modality comparison costs in bytes per row, on a table built in memory in ' +
      'the corpus\u2019s shape. That reading is the one the round trip\u2019s 12,288 MB budget died on ' +
      '(finding 511) and no gate can take it: a suite that allocated 3 GB to answer would be the ' +
      'defect it was measuring. It exits 1 only when the built module it reads is missing, which is ' +
      'the one thing it refuses rather than reports.',
  },

  // --- Probes whose verdict is computed rather than literal ---
  //
  // These were `computed-probe`, a class that existed so that "the deriver cannot
  // fingerprint this" was a recorded decision. The deriver can fingerprint them
  // now, so they are ordinary probes with ordinary sites -- and the fact that this
  // move had to be made by hand is the point: nothing in the tree tied the class's
  // *existence* to the reason it was created.
  'probe-m1-ceiling.mjs': { class: 'probe' },
  'probe-type-misses.mjs': { class: 'probe' },
  'probe-z-floor.mjs': {
    class: 'probe',
    why:
      'It ranks the corpus twice -- under the shipped z-score floor and under a relative one -- and ' +
      'exits 1 when it cannot read a case, which is the one thing it refuses rather than reports. The ' +
      'reading it prints is a *number of cases whose order depends on the floor*, and that number must ' +
      'not be a failure: both floors answer different questions, so a case that ranks differently ' +
      'between them is a fact about the case rather than a defect in the corpus.',
  },
  'probe-category-inference.mjs': {
    class: 'tool',
    why:
      'A probe in name only, and the register says so: it prints the category each sample infers and exits ' +
      'with no explicit status, so there is nothing for the inventory to list and no verdict to prove. ' +
      'Filed as `tool` rather than `probe` because this file checks that the two classes with a failure ' +
      'exit -- gate and probe -- are exactly the scripts the inventory names, and a probe with no exit ' +
      'would break that correspondence rather than describe a gap in it.',
  },
  'probe-ta-fallback.mjs': {
    class: 'tool',
    why:
      'The same shape one target over: it computes five similarities over a ten-pair table and rewrites ' +
      '`golden-master/ta-fallback.json`, and it has no exit because its verdict is data rather than a ' +
      'status -- "no surface model separates the two classes" is a measurement, and a gate that exited ' +
      'non-zero on it would report a correct answer as a defect. The reader that decides whether the ' +
      'data is still true is `ta-fallback.test.ts`, which recomputes every number from the pairs, so the ' +
      'file cannot drift from the code that produced it.',
  },

  // --- Gates that used to be filed as harnesses ---
  //
  // Each of these was `harness` on the stated ground that it "has no verdict of
  // its own". Measured, each ends in `process.exit(main())` and `main()` returns
  // non-zero when its own checks fail -- a survivor, an inert anchor, a failed
  // restore. The harness framing was a consequence of the deriver not reading a
  // computed exit: with no site to point at, "no verdict" and "no enumerable
  // verdict" were indistinguishable, and the register recorded the second as the
  // first.
  'inject-stability.mjs': { class: 'gate' },
  // The reading behind `check-ci-budget.mjs`, and the reason it is not one file: the
  // gate may not reach the network, and this one must. It records how long each step of one
  // CI job took, with the run id it came from, so that a bound is a multiple of a
  // measurement rather than a number somebody remembered (finding 202).
  'ci-budget.mjs': {
    class: 'data',
    why:
      'What a per-step budget has to satisfy, as functions: it declares its own bound, the bound is at ' +
      'least twice the measurement and at least the floor, and it can expire before the job does. No ' +
      'main and no exit -- check-ci-budget.mjs holds the verdict and is spawned, because a gate a ' +
      'test imports cannot be proved by emptying it.',
  },
  'inject-component-rule.mjs': { class: 'gate' },
  'inject-m1-ceiling-tests.mjs': { class: 'gate' },

  // --- Tools: produce an artefact or serve one, with no verdict ---
  // The aggregate gate: it decides nothing about the tree, and it fails when a
  // gate the workflow runs fails. It is filed as a gate rather than a tool
  // because that is what its three exits are -- and because a script with
  // `process.exit(1)` may not be filed as a tool, which is the rule that keeps
  // the register from being a place to hide a gate.
  'verify-local.mjs': { class: 'gate' },
  'serve-site.mjs': {
    class: 'tool',
    why:
      'An HTTP server for `site/`, run by hand and by `pnpm site:serve`. It has no exit path other than ' +
      'the signal that stops it, so there is no failure to enumerate and no reading to assert.',
  },
};

function scriptNames(): string[] {
  // Dotfiles are not scripts.
  //
  // `derive-gate-sites.mjs` learned this first, for the same reason: a test writes
  // `scripts/.probe-figures-harness-type-miss.mjs` for the duration of one probe,
  // and any reader of `scripts/` that does not skip it sees a file that was never
  // committed, never named by `pnpm lint`, and never resolved by an operator.
  // This reader did not skip it, so a full-suite run failed with one file too many
  // -- and a run whose worker was killed before its `finally` left the harness on
  // disk, which made the next run fail too. **The second reader of a directory is
  // the one that does not know what the first one learned.**
  return readdirSync(SCRIPTS)
    .filter((name) => name.endsWith('.mjs') && !name.startsWith('.'))
    .sort();
}

/** The scripts the inventory records a failure exit for. */
function inventoriedScripts(): Set<string> {
  const inventory = JSON.parse(readFileSync(resolve(ROOT, 'golden-master', 'gate-sites.json'), 'utf8'));
  return new Set<string>(inventory.sites.map((site: { script: string }) => site.script.replace(/^scripts\//, '')));
}

/** The scripts that contain a literal `process.exit(1)`, counted rather than assumed. */
function scriptsWithFailureExit(): Set<string> {
  // Read from the inventory, not guessed from the source. This function used to
  // scan each script with a regex of its own -- **a second account of the
  // predicate `derive-gate-sites.mjs` already applies**, which is the defect this
  // file exists to catch elsewhere. It cost nothing until the deriver learned to
  // read a computed status: the inventory grew by seven sites, this regex did not
  // move, and five scripts were reported as "declared a gate or probe without a
  // failure exit" when each of them has one.
  //
  // The inventory is the deriver's own output, and `gate-sites-are-proven.test.ts`
  // holds it to a fresh derivation -- so reading it here is reading the
  // measurement rather than a restatement of it.
  const inventory = JSON.parse(readFileSync(resolve(ROOT, 'golden-master', 'gate-sites.json'), 'utf8'));
  return new Set(
    (inventory.sites as { script: string }[]).map((site) => site.script.replace(/^scripts\//, '')),
  );
}

describe('scripts/ · every script is classified, and the class is checked', () => {
  describe('the register covers the tree exactly', () => {
    it('names every script and no script that is absent', () => {
      // An equality in both directions. A subset check would let a new script
      // in without a class, which is the hole this file exists to close.
      expect(Object.keys(REGISTER).sort()).toEqual(scriptNames());
    });

    it('finds a non-empty tree, so the equality above cannot pass on nothing', () => {
      expect(scriptNames().length).toBeGreaterThan(20);
    });

    it('uses only the four declared classes', () => {
      const allowed = new Set(['gate', 'probe', 'tool', 'harness', 'data']);
      for (const [name, entry] of Object.entries(REGISTER)) {
        expect(allowed.has(entry.class), `${name} has class '${entry.class}'`).toBe(true);
      }
    });
  });

  describe('the register agrees with the site inventory', () => {
    it('classifies as gate or probe exactly the scripts that have a failure exit', () => {
      // The consistency rule that keeps the register honest. A script with a
      // `process.exit(1)` must be a gate or a probe, and a script classified as
      // one of those two must have such an exit. Without this, a script could be
      // filed under `tool` to escape the requirement to prove its sites.
      const withExit = scriptsWithFailureExit();
      const declared = new Set(
        Object.entries(REGISTER)
          .filter(([, entry]) => entry.class === 'gate' || entry.class === 'probe')
          .map(([name]) => name),
      );
      const misclassified = [...withExit].filter((name) => !declared.has(name));
      const overstated = [...declared].filter((name) => !withExit.has(name));
      expect(misclassified).toEqual([]);
      expect(overstated).toEqual([]);
    });

    it('records every gate and probe in gate-sites.json', () => {
      const inventoried = inventoriedScripts();
      const declared = Object.entries(REGISTER)
        .filter(([, entry]) => entry.class === 'gate' || entry.class === 'probe')
        .map(([name]) => name);
      const missing = declared.filter((name) => !inventoried.has(name));
      // A `probe` with a failure exit is inventoried like a gate, so this is an
      // equality over the two classes combined rather than over gates alone.
      expect(missing).toEqual([]);
    });

    it('does not file a script as tool or harness while the inventory lists it', () => {
      // The other direction, and the one that would otherwise be silent: moving
      // a script from `gate` to `tool` in this file would drop it from the
      // inventory's obligations without any other test noticing.
      const inventoried = inventoriedScripts();
      const claimed = Object.entries(REGISTER)
        .filter(([, entry]) => entry.class === 'tool' || entry.class === 'harness')
        .map(([name]) => name);
      expect(claimed.filter((name) => inventoried.has(name))).toEqual([]);
    });
  });

  describe('the scripts the inventory cannot corroborate are stated, not merely absent', () => {
    it('gives a reason for every class that the inventory cannot corroborate', () => {
      // `tool` and `harness` are the classes with no failure exit to point at,
      // so the register's word is the only evidence. Each must therefore carry a
      // reason, and it must be long enough to be an argument.
      for (const [name, entry] of Object.entries(REGISTER)) {
        if (!['tool', 'harness', 'data'].includes(entry.class)) continue;
        expect(typeof entry.why, `${name} is ${entry.class} without a reason`).toBe('string');
        expect((entry.why ?? '').length, `${name}'s reason is too short to be one`).toBeGreaterThan(80);
      }
    });

    it('gives reasons that are distinct, so one sentence is not doing all the work', () => {
      const reasons = Object.values(REGISTER)
        .map((entry) => entry.why)
        .filter((why): why is string => why !== undefined);
      expect(new Set(reasons).size).toBe(reasons.length);
    });

    it('names the scripts that no test file mentions, and none of them is a gate or a probe', () => {
      // The claim is deliberately about **mentions**, because a test file's text is
      // what this can read, and a mention is not a drive. The exact set moved once
      // already and the cause is worth recording: a *negative* assertion in another
      // test -- `expect(listed).not.toContain('serve-site.mjs')` -- put that name
      // into the corpus, so an assertion that a script must not be a subject deleted
      // it from this list. Pinning the exact set would therefore report a coverage
      // change where only prose had changed.
      //
      // What the set is evidence for is stated instead: a script no test file even
      // mentions cannot have a verdict proved by one, so it must be a class with no
      // verdict to prove. `serve-site.mjs` is named explicitly because it is the one
      // that must stay unnamed -- it is an HTTP server whose only exit is the signal
      // that stops it, and nothing should ever be driving it.
      //
      // Read the test directory directly. An earlier version shelled out to
      // `grep -l '' --include '*.ts'`, and an empty pattern matches every file
      // including the register itself -- so the corpus contained all 32 script
      // names and `undriven` came back empty. The test then asserted that the
      // two known-undriven scripts *were* undriven and failed, which is the
      // right outcome from a wrong instrument.
      const testFiles = readdirSync(resolve(ROOT, 'packages/core/test'))
        .filter((name) => name.endsWith('.ts'))
        // This file is excluded, and that exclusion is load-bearing. The REGISTER
        // above names all 32 scripts, so leaving it in the corpus would make
        // `corpus.includes(name)` true for every one of them and `undriven` would
        // come back empty -- the test would have been asserting its own list
        // rather than the tree's coverage. It is the self-reference trap
        // `export-surface-enumerated.test.ts` names: an enumeration gate is only
        // worth its name when its list is independent of the thing it enumerates.
        .filter((name) => name !== 'scripts-are-classified.test.ts')
        .map((name) => resolve(ROOT, 'packages/core/test', name));
      expect(testFiles.length).toBeGreaterThan(50);
      const corpus = testFiles.map((file) => readFileSync(file, 'utf8')).join('\n');

      const undriven = scriptNames().filter((name) => !corpus.includes(name));

      /**
       * No name is pinned here, and the reason is the second incident of the same kind.
       *
       * This assertion used to read `expect(undriven).toContain('serve-site.mjs')`, and
       * the two rounds that broke it were both prose: a negative assertion in another
       * file put that name into the corpus once, and `gate-proofs.test.ts` put it there
       * again by using it as a sample (`namesakeOf('serve-site.mjs')`). A pinned name is
       * a property of the **whole corpus**, so any new sentence about the script retires
       * it -- and when it retires, `undriven` shrinks and every gate in the meta-gate
       * loses its register pair at once, which is how this was noticed: the run printed
       * `42 the script register` one round and nothing the next.
       *
       * What replaces it is the rule the comment above already argued for: the set is
       * whatever it is, and every member of it must name a class with no verdict to
       * prove. That is checkable without a sample. Vacuity is guarded from the other
       * side instead -- the corpus is the whole test directory, and its size is asserted
       * above -- and `serve-site.mjs` keeps one stable claim below: it is a `tool`, and
       * a tool has no exit for a test to prove.
       */
      expect(scriptNames().length).toBeGreaterThan(0);
      expect(REGISTER['serve-site.mjs']?.class).toBe('tool');
      expect(REGISTER['serve-site.mjs']?.why).toBeTypeOf('string');
      for (const name of undriven) {
        // A `gate` or a `probe` here would be the P1-6 defect stated in the register's
        // own vocabulary: a script with a failure exit that no test names, so nothing
        // could notice it being emptied.
        expect(['tool', 'data'], `${name} is a ${REGISTER[name]?.class} that no test names`).toContain(
          REGISTER[name]?.class,
        );
        expect(REGISTER[name]?.why, `${name} is unnamed and unexplained`).toBeTypeOf('string');
      }
      expect(undriven.length).toBeLessThan(scriptNames().length / 4);
    });

    it('does not claim a driven script is undriven, nor the reverse', () => {
      // The negative control for the assertion above: a script the corpus does
      // name must not appear in `undriven`. Stated separately because a mistake
      // in the string search -- say, an empty pattern matching everything --
      // would make the previous test pass while the register said nothing true.
      const corpus = readFileSync(resolve(ROOT, 'packages/core/test/gates-are-testable.test.ts'), 'utf8');
      expect(corpus).toContain('check-no-mock.mjs');
      expect(REGISTER['serve-site.mjs']?.why).not.toContain('check-no-mock');
    });
  });
});

/**
 * `from '../../../scripts/x.mjs'` and dynamic `import('…/scripts/x.mjs')`.
 *
 * Two groups: the whole specifier, and the file name the register is keyed by. Both are needed
 * and neither is derivable from the other without a second walk over the tree -- the register
 * names files, and the depth checks are about specifiers.
 *
 * Hoisted out of the describe below because two rules read it now: one refuses a test that
 * imports a gate, and one requires a test to import the data modules that carry functions.
 */
const IMPORT = /(?:from\s+|import\s*\(\s*)'([^']*?\/([\w.-]+\.mjs))'/g;

/**
 * The source with its comments removed.
 *
 * The first run of the depth check below reported two offenders in this very file, and both were
 * prose: the doc comment above spells the pattern, and the control test quotes it. A specifier
 * inside a comment is not an import, and a guard that fails on its own documentation is a guard
 * somebody deletes. `//` is required to follow whitespace so that a URL inside a string
 * (`http://…`) is not read as the start of a comment.
 */
const withoutComments = (source: string): string =>
  source.replace(/\/\*\*[\s\S]*?\*\//g, '').replace(/(^|\s)\/\/[^\n]*/g, '$1');

/** Every `scripts/<name>.mjs` a test file imports, read at the depth the file spells it. */
function scriptsImportedByTests(): Set<string> {
  const testDir = resolve(ROOT, 'packages/core', 'test');
  const imported = new Set<string>();
  for (const name of readdirSync(testDir).filter((entry) => entry.endsWith('.test.ts'))) {
    const source = withoutComments(readFileSync(resolve(testDir, name), 'utf8'));
    for (const match of source.matchAll(IMPORT)) imported.add(match[2]!);
  }
  return imported;
}


/**
 * A gate may be spawned by a test, never imported by one.
 *
 * ## The defect this closes, stated as a rule
 *
 * `verify-gates-are-testable.mjs` proves a gate by **emptying it** and requiring
 * the suite to go red *and to name a failing test*. Those are one requirement: a
 * worker that dies at its first statement reports `UNATTRIBUTED`, which is
 * indistinguishable from a broken test file, and the meta-gate refuses it.
 *
 * That means a gate which a test imports **cannot be proved at all** -- the proof
 * is self-defeating. It was found twice by running the meta-gate and reading its
 * output (`check-audit-volumes.mjs` in finding 196, `measure-doc-counts.mjs` in
 * finding 198), and both times the repair was the same: move the reading into a
 * `data` module and leave the verdict in the gate.
 *
 * Twice is a pattern, and the rule was only in prose. This is the same rule with a
 * reader: any import of `scripts/<name>.mjs` in any test file whose register class
 * is `gate` or `probe` fails here, in under a second, instead of two minutes later
 * in the meta-gate's `UNATTRIBUTED` line.
 */
describe('a gate is proved by being emptied, so no test may import one', () => {

  it('no test file imports a file the register calls a gate or a probe', () => {
    const offenders: string[] = [];
    const testDir = resolve(ROOT, 'packages/core', 'test');
    for (const name of readdirSync(testDir).filter((entry) => entry.endsWith('.test.ts'))) {
      const source = withoutComments(readFileSync(resolve(testDir, name), 'utf8'));
      for (const match of source.matchAll(IMPORT)) {
        const script = match[2]!;
        const klass = REGISTER[script]?.class;
        if (klass === 'gate' || klass === 'probe') {
          offenders.push(`${name} imports ${script}, which is a ${klass}`);
        }
      }
    }
    expect(
      offenders,
      'a gate that a test imports cannot be proved by emptying it: the emptied file kills ' +
        'the worker before it names a failing test, and the meta-gate reports UNATTRIBUTED. ' +
        'Move the reading into a data module and leave the verdict in the gate',
    ).toEqual([]);
  });

  it('spells every specifier at the depth of the file that writes it', () => {
    // The register is a list of *names*, so no reader in this file knows where a script lives.
    // `published-refusals.test.ts` sits three directories below the root and spelled
    // `../../scripts/format-spec.mjs`: a path under `packages/`, which does not exist. Vite-node
    // resolved it anyway, through a fallback this test never depended on -- until a run on a loaded
    // box went `ERR_MODULE_NOT_FOUND` about a path nobody had written, and the same revision was
    // green on the next attempt. A specifier that only resolves inside one loader is a specifier
    // that is wrong; the depth is a fact about the importer, so it is checked against the
    // importer's own location rather than against a second copy of the tree.
    const offenders: string[] = [];
    let checked = 0;
    const testDir = resolve(ROOT, 'packages/core', 'test');
    for (const name of readdirSync(testDir).filter((entry) => entry.endsWith('.test.ts'))) {
      const source = withoutComments(readFileSync(resolve(testDir, name), 'utf8'));
      for (const match of source.matchAll(IMPORT)) {
        const specifier = match[1]!;
        checked += 1;
        if (!existsSync(resolve(testDir, specifier))) {
          offenders.push(`${name} spells '${specifier}', which resolves to no file`);
        }
      }
    }
    expect(
      offenders,
      'a relative specifier is resolved against the file that writes it, so one that points at a ' +
        'directory the repository does not have works only while a loader chooses to fall back: ' +
        'fix the path rather than the loader',
    ).toEqual([]);
    // The floor, not a claim: a walk that read nothing would make the assertion above pass over
    // every file, which is the failure mode a guard over a tree has to state.
    expect(checked).toBeGreaterThan(30);
  });

  it('reads imports at all, which is the half that a broken pattern would skip', () => {
    // The negative control. An `IMPORT` regex that matched nothing would make the
    // assertion above pass over every file, and the failure would only appear the
    // next time somebody imported a gate -- which is the day it was written for.
    const sample = "import { check } from '../../../scripts/audit-volumes.mjs';";
    const names = [...sample.matchAll(IMPORT)].map((match) => match[2]);
    expect(names).toEqual(['audit-volumes.mjs']);
    // Both groups, because the depth check reads the first and the register check the second.
    expect([...sample.matchAll(IMPORT)].map((match) => match[1])).toEqual([
      '../../../scripts/audit-volumes.mjs',
    ]);
    // And the stripper: prose about an import is not an import, while the code under a trailing
    // `//` is. Both halves matter -- one guard would be deleted for being wrong, and the other
    // would blind the walk. The samples name a script that exists, so that this control is not
    // itself the offender the walk reports.
    expect(
      withoutComments("// import x from '../../../scripts/audit-volumes.mjs'\nconst a = 1; // trailing"),
    ).toBe('\nconst a = 1; ');
    expect(withoutComments("/**`from '../../../scripts/audit-volumes.mjs'`*/\nconst b = 2;")).toBe(
      '\nconst b = 2;',
    );
    expect(withoutComments("const url = 'http://example.test/a';")).toBe(
      "const url = 'http://example.test/a';",
    );
    // And the register must actually distinguish the two classes, or the filter
    // above is a filter over one value.
    expect(REGISTER['audit-volumes.mjs']?.class).toBe('data');
    expect(REGISTER['check-audit-volumes.mjs']?.class).toBe('gate');
  });
});

/**
 * A `data` module exports a name only when something outside it takes that name.
 *
 * ## Why the key is the symbol and not the module
 *
 * Finding 565 gave this class a rule: a `data` module may export functions only if some test file
 * imports **the module**. That is a module-wide key, and the instrument for `src/` had already
 * recorded why a module-wide key is the defect it is meant to catch --
 * `export-surface-enumerated.test.ts`, design note 4:
 *
 * > `UNENHANCED` was keyed by *module* ... a symbol added to `cli/args.ts` next month would be
 * > exempted by a reason written about a different symbol. An exemption whose scope is wider than
 * > its argument is finding 47 again.
 *
 * The same sentence is true one directory over. A module that ten tests import satisfies the rule
 * for every symbol it will ever grow, so a new export arrives unread and green -- which is exactly
 * how `scopeOf` arrived (finding 565) and how `check-no-mock.mjs` printed OK on a tree full of
 * mocks while its lines were 100% covered.
 *
 * Measured at v3.109, over the 27 `data` modules and the **162** functions they export: **145**
 * are taken by a test, **7** are taken by nothing outside their own module (the `export` keyword
 * was a claim with no consumer, and one of the seven -- `gitIn` -- existed twice, once in a module
 * whose copy a test took and once in a module whose copy nothing took), and **10** are taken only
 * by a script the suite spawns. This rule is what separates those three populations, and the table
 * below is where the second and third are decided rather than left to a reader's eye.
 *
 * ## What the reader counts as taking a name
 *
 * Four import forms appear in this tree, and a reader that knows only the first calls two functions
 * in `doc-counts-rows.mjs` unread that a test in fact pins branch by branch:
 *
 *   1. `import { a, b as c } from '…/x.mjs'` -- the imported name, not the local alias.
 *   2. `import * as ns from '…/x.mjs'` -- `ns.a` anywhere in the file.
 *   3. `const { a, b } = await import('…/x.mjs')`.
 *   4. `const { a, b } = (await import(pathToFileURL(resolve(ROOT, 'scripts', 'x.mjs')).href))` --
 *      a computed specifier whose argument still names the module literally. This is the form
 *      `measure-doc-counts-readings.test.ts` uses, and the reason it uses it is that the two
 *      readers live in a module while the gate they were lifted out of must stay unimportable.
 *
 * The limit is stated rather than hidden: a module named by a string computed at run time is
 * invisible here, and the failure direction is the safe one -- this rule then asks for a reason
 * rather than granting one.
 */
describe('a data module exports a name only when something outside it takes that name', () => {
  /** The declaration form the tree uses throughout; `export const f = () => …` is not a function here. */
  const EXPORTED = /^export function ([A-Za-z0-9_]+)/gm;
  const STATIC_IMPORT = /import\s*(?:type\s*)?\{([^}]*)\}\s*from\s*'([^']+)'/g;
  const NAMESPACE_IMPORT = /import\s*\*\s*as\s+([A-Za-z0-9_$]+)\s*from\s*'([^']+)'/g;
  const DYNAMIC_IMPORT = /(?:const|let|var)\s*\{([^}]*)\}\s*=\s*\(?\s*await\s+import\s*\(([\s\S]*?)\)/g;

  const KNOWN = new Set(scriptNames());

  const moduleOf = (specifier: string): string => specifier.slice(specifier.lastIndexOf('/') + 1);

  /** `a, b as c, type D` -> the three names the module actually publishes. */
  const namesIn = (raw: string): string[] =>
    raw
      .split(',')
      .map((one) => one.trim().replace(/^type\s+/, '').split(/\s+as\s+/)[0]!.trim())
      .filter((one) => one.length > 0);

  /** Every script name a piece of source takes, by the module it takes it from. */
  function namesTaken(text: string): Map<string, Set<string>> {
    const out = new Map<string, Set<string>>();
    const add = (module: string, names: string[]): void => {
      if (!KNOWN.has(module)) return;
      const set = out.get(module) ?? new Set<string>();
      for (const name of names) set.add(name);
      out.set(module, set);
    };
    for (const match of text.matchAll(STATIC_IMPORT)) add(moduleOf(match[2]!), namesIn(match[1]!));
    for (const match of text.matchAll(NAMESPACE_IMPORT)) {
      const used = [...text.matchAll(new RegExp(`\\b${match[1]}\\s*\\.\\s*([A-Za-z0-9_$]+)`, 'g'))];
      add(moduleOf(match[2]!), used.map((one) => one[1]!));
    }
    for (const match of text.matchAll(DYNAMIC_IMPORT)) {
      for (const named of match[2]!.matchAll(/'([^']*\.mjs)'/g)) add(moduleOf(named[1]!), namesIn(match[1]!));
    }
    return out;
  }

  function testTakers(): Set<string> {
    const taken = new Set<string>();
    const roots = ['core', 'cli'].map((workspace) => resolve(ROOT, 'packages', workspace, 'test'));
    for (const dir of roots.filter((each) => existsSync(each))) {
      for (const name of readdirSync(dir).filter((entry) => entry.endsWith('.test.ts'))) {
        for (const [module, names] of namesTaken(withoutComments(readFileSync(resolve(dir, name), 'utf8')))) {
          for (const one of names) taken.add(`${module}#${one}`);
        }
      }
    }
    return taken;
  }

  /** Which scripts take each name, for the message and for the second half of the rule. */
  function scriptTakers(): Map<string, string[]> {
    const fans = new Map<string, string[]>();
    for (const script of scriptNames()) {
      for (const [module, names] of namesTaken(readFileSync(resolve(SCRIPTS, script), 'utf8'))) {
        if (module === script) continue;
        for (const one of names) {
          const key = `${module}#${one}`;
          fans.set(key, [...(fans.get(key) ?? []), script]);
        }
      }
    }
    return fans;
  }

  function exportedFunctions(name: string): string[] {
    return [...readFileSync(resolve(SCRIPTS, name), 'utf8').matchAll(EXPORTED)].map((match) => match[1]!);
  }

  const dataModules = (): string[] =>
    scriptNames().filter((name) => REGISTER[name]?.class === 'data' && exportedFunctions(name).length > 0);

  /**
   * The exports whose only reader is a script the suite spawns, with the reason that is all there is.
   *
   * ## The table is empty at v3.110, and how it emptied is the finding
   *
   * v3.109 wrote nine rows here, each with a paragraph saying why a spawn was the only route.
   * A paragraph cannot be checked, and the stale direction was the table's only falsifier, so
   * nothing in the tree could tell a real exemption from a sentence. Read one at a time, eight
   * of the nine bodies never leave the process: `budgetInForce` takes a source string and a
   * title, `modalitiesProse` takes a list of codes, `rehearsal` takes a name and a plan,
   * `pointerPlan` takes a tree name, `parseArgs` takes an argv array, `inspect` takes a path,
   * and `readBlob`/`readRev` reach git through `runGit` -- a helper call, not a boundary of
   * their own. Only `workflowPath` reads `process.env`. All nine are taken by a test that
   * imports them now, and the refusals that had no branch-level proof are asserted where they
   * are decided.
   *
   * The nine reasons were not lies. Each said something true about the *gate* -- that spawning
   * it covers the arm, that a fixture proves the denominator -- and each was attached to a
   * *symbol* a test can call. That is what a prose key buys: the sentence is about a route, the
   * row is about a name, and nothing compares the two.
   *
   * ## What a row must carry now
   *
   * The four checks v3.109 had -- stale, unconsumed, too short, repeated -- and one more: the
   * body must cross the process boundary, or a test can call it and the row is an excuse
   * rather than a fact. The predicate is `crossesProcessBoundary` below, and it is calibrated
   * against real bodies in the test beside this table, because a rule that only ever runs over
   * an empty table is a rule nobody has seen work.
   */
  const MIN_EXEMPTION = 120;

  /** One row: a symbol, and the sentence saying why nothing inside the suite can call it. */
  type Exemption = { module: string; fn: string; reason: string };

  /**
   * The table, empty on purpose.
   *
   * A row is admissible only for a symbol whose body cannot run inside the test process, and
   * the nine rows that stood here did not meet that bar. `FORMERLY_EXCUSED` below is the
   * record of what they were, so the drop to zero is a fact with a date rather than an
   * absence -- the shape this repository keeps insisting on for a list that shrinks.
   */
  const SPAWN_ONLY: Exemption[] = [];

  /** The nine symbols this table excused at v3.109, each now taken by a test that imports it. */
  const FORMERLY_EXCUSED = [
    'budget-readings.mjs#budgetInForce',
    'format-spec.mjs#modalitiesProse',
    'gate-receipt.mjs#rehearsal',
    'gate-steps.mjs#workflowPath',
    'publish-plan.mjs#readBlob',
    'publish-plan.mjs#readRev',
    'publish-plan.mjs#pointerPlan',
    'publish-readings.mjs#parseArgs',
    'publish-readings.mjs#inspect',
  ];

  /**
   * What a body leaves behind when it can only run in a process of its own.
   *
   * `process.env` and `process.argv` are inputs a test cannot supply without reaching into the
   * worker's own environment; `process.exit` ends the worker; a direct `spawn`/`exec` needs a
   * program the test would have to own. `console` is deliberately absent: vitest can spy on it,
   * so printing is not a boundary -- and a row excused by "it prints" would be excused by the
   * one thing a test can capture.
   */
  const PROCESS_BOUNDARY =
    /\bprocess\.(?:argv|env|stdin|stdout|stderr|exit|exitCode)\b|\b(?:spawnSync|spawn|execFileSync|execFile|execSync|exec)\s*\(/;

  /**
   * The text of one exported function.
   *
   * The braces are matched in the *blanked* source, so a `}` inside a string or a regex does
   * not end the body early -- and the slice is taken from the original, because the body is
   * then searched for markers that a blank would have removed along with the comments.
   */
  function functionBody(module: string, fn: string): string {
    const path = resolve(SCRIPTS, module);
    if (!existsSync(path)) return '';
    const source = readFileSync(path, 'utf8');
    const start = source.indexOf(`export function ${fn}(`);
    if (start < 0) return '';
    const masked = stripCommentsAndStrings(source);
    let depth = 0;
    for (let index = masked.indexOf('{', start); index >= 0; index += 1) {
      if (masked[index] === '{') depth += 1;
      else if (masked[index] === '}') {
        depth -= 1;
        if (depth === 0) return source.slice(start, index + 1);
      }
    }
    return source.slice(start);
  }

  /** Whether a body can run only where it can start a process or read the one it is in. */
  function crossesProcessBoundary(body: string): boolean {
    // Blanked first: the comments in this tree quote `process.env` constantly, and a mention
    // is not a read -- the distinction the import reader in this file already had to learn.
    return PROCESS_BOUNDARY.test(stripCommentsAndStrings(body));
  }

  /** Why one row is not a decision. Empty when it is. */
  function exemptionFaults(
    entry: Exemption,
    context: { taken: Set<string>; spawned: Map<string, string[]> },
  ): string[] {
    const key = `${entry.module}#${entry.fn}`;
    const faults: string[] = [];
    if (context.taken.has(key)) {
      faults.push(`${key}: a test takes this name now, so the exemption is stale -- delete the entry`);
    }
    if ((context.spawned.get(key) ?? []).length === 0) {
      faults.push(`${key}: nothing spawns this name either, so the export has no consumer at all -- make it private`);
    }
    if (entry.reason.trim().length < MIN_EXEMPTION) {
      faults.push(`${key}: a reason under ${MIN_EXEMPTION} characters is a placeholder`);
    }
    const body = functionBody(entry.module, entry.fn);
    if (body === '') faults.push(`${key}: ${entry.module} defines no such exported function, so the row names nothing`);
    else if (!crossesProcessBoundary(body)) {
      faults.push(`${key}: the body never leaves the process, so a test can call it -- a spawn is not the only route`);
    }
    return faults;
  }

  /** Every fault the table has, including the one that needs two rows to exist. */
  function tableFaults(
    entries: Exemption[],
    context: { taken: Set<string>; spawned: Map<string, string[]> } = {
      taken: testTakers(),
      spawned: scriptTakers(),
    },
  ): string[] {
    const faults = entries.flatMap((entry) => exemptionFaults(entry, context));
    const firstOf = new Map<string, string>();
    for (const entry of entries) {
      const key = `${entry.module}#${entry.fn}`;
      const first = firstOf.get(entry.reason);
      if (first !== undefined) faults.push(`${key}: repeats ${first}'s reason, and two rows with one reason are one decision written twice`);
      firstOf.set(entry.reason, key);
    }
    return faults;
  }


  it('resolves every exported function of a data module: taken by a test, or excused in writing', () => {
    const takenByTest = testTakers();
    const takenByScript = scriptTakers();
    const excused = new Set(SPAWN_ONLY.map((entry) => `${entry.module}#${entry.fn}`));
    const offenders: string[] = [];
    for (const module of dataModules()) {
      for (const fn of exportedFunctions(module)) {
        const key = `${module}#${fn}`;
        if (takenByTest.has(key) || excused.has(key)) continue;
        const fans = takenByScript.get(key) ?? [];
        offenders.push(
          fans.length === 0
            ? `${key}: nothing outside ${module} names it, so the export is a claim with no consumer -- ` +
                'drop the keyword, or give it a test that takes it'
            : `${key}: only ${fans.join(', ')} takes it, through a spawn, which cannot name the branch it ` +
                'took -- add a test that imports it, or record in SPAWN_ONLY why a spawn is the only route',
        );
      }
    }
    expect(
      offenders,
      'an export is a promise that something outside the module consumes it: `src/` learned this as ' +
        '`export-surface-enumerated.test.ts` and keyed it by symbol for the reason quoted above',
    ).toEqual([]);
  });

  it('holds no row, and every symbol it used to excuse is taken by a test now', () => {
    // The table's subject is a statement no test can check -- "a spawn is the only route" -- so
    // its only honest population is the empty one, and the record below is what makes the
    // emptiness a change rather than a thing that was never there.
    expect(tableFaults(SPAWN_ONLY)).toEqual([]);
    const taken = testTakers();
    const stillExcused = FORMERLY_EXCUSED.filter((key) => !taken.has(key));
    expect(
      stillExcused,
      'a symbol that left the table has to be taken by a test, or it left for no reason and the ' +
        'export is now an unread claim',
    ).toEqual([]);
    // And the two lists cannot overlap: a row for a symbol on the record would mean the record
    // is being used as an excuse, which is the direction this whole file exists to refuse.
    expect(SPAWN_ONLY.filter((entry) => FORMERLY_EXCUSED.includes(`${entry.module}#${entry.fn}`))).toEqual([]);
  });

  it('refuses one row for each fault it can have, so the rule is not a loop over nothing', () => {
    // A rule that only ever runs across an empty table is a rule nobody has seen work. These
    // five rows are the calibration: each has exactly one fault, and each fault is asserted by
    // its own sentence rather than by "the call returned something".
    const REASON = 'a sentence long enough to be a decision rather than a placeholder'.padEnd(MIN_EXEMPTION, '.');
    const elsewhere = new Set<string>();
    const spawnedBy = (keys: string[]) => new Map(keys.map((key) => [key, ['publish.mjs']]));

    // 1. A body that a test can call. `pointerPlan` is the real one that stood here at v3.109:
    //    it takes a tree name and returns an object, and no spawn can make that uncallable.
    expect(
      exemptionFaults({ module: 'publish-plan.mjs', fn: 'pointerPlan', reason: REASON }, {
        taken: elsewhere,
        spawned: spawnedBy(['publish-plan.mjs#pointerPlan']),
      }),
      'a pure body is callable, so the row is an excuse and the spawn is not the only route',
    ).toEqual([
      'publish-plan.mjs#pointerPlan: the body never leaves the process, so a test can call it -- a spawn is not the only route',
    ]);

    // 2. A test takes the name. The body crosses the boundary (it reads `process.env`), so the
    //    only fault left is that the exemption is no longer true.
    const workflow = { module: 'gate-steps.mjs', fn: 'workflowPath', reason: REASON };
    expect(
      exemptionFaults(workflow, { taken: new Set(['gate-steps.mjs#workflowPath']), spawned: spawnedBy(['gate-steps.mjs#workflowPath']) }),
    ).toEqual(['gate-steps.mjs#workflowPath: a test takes this name now, so the exemption is stale -- delete the entry']);

    // 3. Nothing spawns it either, which is an export with no consumer at all.
    expect(exemptionFaults(workflow, { taken: elsewhere, spawned: new Map() })).toEqual([
      'gate-steps.mjs#workflowPath: nothing spawns this name either, so the export has no consumer at all -- make it private',
    ]);

    // 4. A reason that is a placeholder.
    expect(
      exemptionFaults({ ...workflow, reason: 'because' }, { taken: elsewhere, spawned: spawnedBy(['gate-steps.mjs#workflowPath']) }),
    ).toEqual([`gate-steps.mjs#workflowPath: a reason under ${MIN_EXEMPTION} characters is a placeholder`]);

    // 5. A row naming a symbol the module does not export -- the table drifting away from the
    //    tree it describes, which is the one fault no reading of the reason could catch.
    expect(
      exemptionFaults({ module: 'gate-steps.mjs', fn: 'noSuchFunction', reason: REASON }, {
        taken: elsewhere,
        spawned: spawnedBy(['gate-steps.mjs#noSuchFunction']),
      }),
    ).toEqual(['gate-steps.mjs#noSuchFunction: gate-steps.mjs defines no such exported function, so the row names nothing']);

    // And the fault that needs two rows: one reason written twice.
    expect(
      tableFaults([workflow, { ...workflow }], { taken: elsewhere, spawned: spawnedBy(['gate-steps.mjs#workflowPath']) }),
      'two rows with one reason are one decision written twice, which is the duplication a table invites',
    ).toEqual(['gate-steps.mjs#workflowPath: repeats gate-steps.mjs#workflowPath\'s reason, and two rows with one reason are one decision written twice']);
  });

  it('reads a process boundary in a body, and not a mention of one in a comment', () => {
    // The calibration of the predicate itself, against real bodies. `workflowPath` is the one
    // row of the nine whose body reads the environment; `readBlob` is the one that reaches a
    // spawn through `runGit` and was excused anyway, which is the defect this predicate names.
    expect(crossesProcessBoundary(functionBody('gate-steps.mjs', 'workflowPath'))).toBe(true);
    expect(crossesProcessBoundary(functionBody('publish-plan.mjs', 'readBlob'))).toBe(false);
    // A direct child process is a boundary; a printer is not, because a test can spy on it.
    expect(crossesProcessBoundary('export function f() {\n  return spawnSync(\'git\', [\'status\']);\n}')).toBe(true);
    expect(crossesProcessBoundary("export function f() {\n  console.log('hi');\n}")).toBe(false);
    // A comment that says `process.env` is not a read, which is the distinction that made the
    // import reader in this file refuse to match prose.
    expect(crossesProcessBoundary('export function f() {\n  // reads process.env.X\n  return 1;\n}')).toBe(false);
  });

  it('reads the populations it claims, which is the half a broken filter would skip', () => {
    const modules = dataModules();
    const total = modules.reduce((sum, module) => sum + exportedFunctions(module).length, 0);
    const taken = testTakers();
    const tested = modules.reduce(
      (sum, module) => sum + exportedFunctions(module).filter((fn) => taken.has(`${module}#${fn}`)).length,
      0,
    );
    // Floors rather than equalities: a new module or a new export moves these, and a count written
    // here would have to be re-signed on every one of them. What cannot move silently is the shape --
    // many modules, many exports, most of them taken by a test.
    expect(modules.length, 'no data module exports a function').toBeGreaterThan(20);
    expect(total, 'the exports of those modules').toBeGreaterThan(140);
    expect(tested, 'the exports a test takes').toBeGreaterThan(130);
    expect(taken.size, 'no test takes any script name').toBeGreaterThan(100);
  });

  it('sees a name taken through a computed dynamic import, which is the form a specifier reader misses', () => {
    // `measure-doc-counts-readings.test.ts` imports these two with
    // `(await import(pathToFileURL(resolve(ROOT, 'scripts', 'doc-counts-rows.mjs')).href))`, so the
    // specifier is not a literal and a reader keyed on `from '…/x.mjs'` reports both as unread.
    // They are the only two names in the tree reached that way, which is why they are the control.
    const taken = testTakers();
    expect(taken.has('doc-counts-rows.mjs#parseSummary')).toBe(true);
    expect(taken.has('doc-counts-rows.mjs#countsFromReports')).toBe(true);
  });

  it('tells a name taken from a module from the same name mentioned in prose', () => {
    // `check-no-mock.mjs` is written about in most test files and imported by none; `gate-receipt.mjs`
    // is imported by one. A reader that matched text rather than imports would call both proved --
    // and it would have accepted `check-no-mock.mjs`'s OK verdict over a tree full of mocks.
    const taken = testTakers();
    expect([...taken].some((key) => key.startsWith('gate-receipt.mjs#'))).toBe(true);
    expect([...taken].some((key) => key.startsWith('serve-site.mjs#'))).toBe(false);
    expect(REGISTER['serve-site.mjs']?.class).toBe('tool');
  });
});
