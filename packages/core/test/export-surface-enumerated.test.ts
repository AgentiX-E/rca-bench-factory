import { describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * A coverage threshold cannot see a module nobody imports.
 *
 * `vitest.config.ts` asks for 95% on four dimensions and the suite reports
 * 99.9x on all of them. That number describes the files v8 loaded. A source file
 * no test ever reaches is reported as 0% and drags the average down, which is the
 * one case a threshold catches. The case it does not catch is the opposite one --
 * and it is the one that actually happened in this repository's siblings: a
 * module that *is* reached, but whose exported symbols nobody calls. Statements
 * execute, branches get taken, the threshold is satisfied, and the symbol is
 * still dead.
 *
 * So this file asks a different question. Not "was this line executed" but
 * "does anything outside this module name this export". The two are not
 * extensions of each other; `check-no-mock.mjs` had 100% line coverage while
 * printing `check-no-mock: OK` on a tree full of mocks, because the *exit* was
 * unreachable, not the *lines*.
 *
 * ---
 *
 * Two design notes, because both are places where an earlier draft of this file
 * was wrong in the exact way it exists to catch.
 *
 * 1. `TESTED` below is hand-written and must stay hand-written. Generating it by
 *    scanning `test/` for `import { X }` and then asserting it equals what the
 *    tests import is a tautology: delete a test, the expectation shrinks with it,
 *    and the file stays green. It is the same defect recorded as finding 47 in
 *    `docs/audit.md`, one level down. An enumeration gate is only worth its name
 *    when its list is independent of the thing it enumerates.
 *
 * 2. The scan reads source text, not the module graph. That is deliberate:
 *    importing all 40 modules to check them would execute module top-level code
 *    for every one of them, which is a real side effect in a package that writes
 *    files. Text is the weaker mechanism, and the honest statement of what
 *    follows from it is "no non-test file names this symbol" -- not "nothing
 *    calls it". A symbol used only through a computed property would be a false
 *    positive here, so the failure message says what was actually observed.
 *
 * 3. The module list is a claim, so the list is asserted against the directory.
 *    The first draft named the 17 modules by hand and stopped there. Injecting a
 *    new export into `export/guard.ts` then left the suite at `Tests 153 passed`
 *    -- the injected symbol was invisible, because a module outside the written
 *    list is never scanned. That is finding 47's defect wearing a new hat: an
 *    expectation that cannot see the thing it is supposed to measure. The fix is
 *    `UNENUMERATED`, below, which walks `src/` and requires every module to be a
 *    deliberate member of the list or a deliberate exception.
 *
 * 4. The exception list turned out to be the same defect a third time, and the
 *    third time was the hardest to see. `UNENUMERATED` was keyed by *module*:
 *    "cli/args.ts is reached through the CLI command table". That reason is about
 *    one or two entry points. The scan it exempted covered the module's entire
 *    surface -- `namedExports` plus `bracedExports` -- so a symbol added to
 *    `cli/args.ts` next month would be exempted by a reason written about a
 *    different symbol. An exemption whose scope is wider than its argument is
 *    finding 47 again: the expectation (the reason) no longer covers the thing
 *    measured (every export of the module).
 *
 *    The repair is to key the exception by *symbol*, not by module:
 *    `ENUMERATED_MODULES` now holds every module, and `EXEMPT_EXPORTS` holds the
 *    individual names that genuinely have no consumer, each with its own reason.
 *    A module-wide exemption is now impossible to express.
 */

const HERE = dirname(fileURLToPath(import.meta.url));
const PACKAGE_ROOT = resolve(HERE, '..');
const SRC = join(PACKAGE_ROOT, 'src');

/**
 * Every module `src/` contains, each one scanned.
 *
 * The count is not written here on purpose. It was written here as a literal three
 * times and drifted three times -- 43 in this comment, 45 in the audit, 46 in the
 * progress table -- while the list itself grew past all of them. A number that
 * describes a list should be read from the list, and
 * `enumerates every module in src/, with no exception left to make` already asserts
 * the two are equal, so the list is the source of truth and this comment is not a
 * second one. At the revision that removed the literals the list held 47 modules.
 *
 * The list began as the four directories `09-推进进度追踪.md` names as needing an
 * enumeration rather than a threshold: `ir/`, `score/`, `export/` and `gates/`.
 * The other ten directories were exempted module by module in `UNENUMERATED`,
 * on arguments like "reached through the CLI command table" or "reached through
 * the provider registry".
 *
 * Those arguments were checked, and they held -- probing all 26 non-trivial
 * exempted modules found **zero** exports without a consumer outside `test/`.
 * So the exemptions were not hiding dead code. They were hiding the *question*:
 * each was a reason about one or two entry points standing in for a scan of
 * every export the module declares. Promoting the modules is therefore not a
 * repair of a hole; it converts 26 arguments into 26 assertions, and it is
 * measurable that it changed nothing else -- the export count is identical
 * before and after.
 *
 * The list is explicit rather than globbed so that adding a module is a visible
 * edit to this file. A glob would make a new module silently expected to be
 * covered -- or, worse, would make a *deleted* module silently stop being
 * expected, which is what `requiredConstructs()` in `gates-are-testable.test.ts`
 * exists to prevent for the gate scripts.
 */
const ENUMERATED_MODULES = [
  'coverage.ts',
  'index.ts',
  'ir/assembler.ts',
  'ir/guards.ts',
  'ir/parameters.ts',
  'ir/schema.ts',
  'ir/schema-errors.ts',
  'ir/types.ts',
  'score/dispatch.ts',
  'score/modalities.ts',
  'score/official.ts',
  'score/roundtrip-account.ts',
  'score/score.ts',
  'score/targets.ts',
  'export/aiops2025.ts',
  'export/cloudopsbench.ts',
  'export/difficulty.ts',
  'export/guard.ts',
  'export/itbench.ts',
  'export/loader-read.ts',
  'export/openrca.ts',
  'export/openrca2.ts',
  'export/rca100.ts',
  'export/rcaeval-logts.ts',
  'export/rcaeval.ts',
  'export/signal-ref.ts',
  'export/reference-carrier.ts',
  'export/sli.ts',
  'export/tokens.ts',
  'gates/gates.ts',
  'gates/validity.ts',
  'cli/args.ts',
  'entity/graph.ts',
  'evolution/hitl.ts',
  'evolution/hitl-budget.ts',
  'evolution/proposal.ts',
  'fault/collector.ts',
  'fault/extraction-scoring.ts',
  'fault/miss-detail.ts',
  'fault/reading-record.ts',
  'fault/four-layer.ts',
  'fault/difficulty.ts',
  'fault/background.ts',
  'fault/displacement.ts',
  'fault/log-attribution.ts',
  'fault/reading-reference.ts',
  'fault/parameter-notes.ts',
  'fault/pool-width.ts',
  'fault/answer-presence.ts',
  'fault/sample-coverage.ts',
  'fault/baseline-localiser.ts',
  'fault/robust-localiser.ts',
  'fault/expression.ts',
  'fault/derived-telemetry.ts',
  'fault/duration-claim.ts',
  'fault/parameter-role.ts',
  'fault/miss-adjudication.ts',
  'fault/miss-distractor.ts',
  'fault/denial-inventory.ts',
  'fault/category-terms.ts',
  'fault/component-agreement.ts',
  'fault/agreement-baseline.ts',
  'fault/category-derivation.ts',
  'fault/corpus-fault-taxonomy.ts',
  'fault/corpus-census.ts',
  'fault/injector.ts',
  'fault/importer.ts',
  'fault/modality-evidence.ts',
  'ingest/backends.ts',
  'ingest/clickhouse.ts',
  'ingest/elasticsearch.ts',
  'ingest/jaeger.ts',
  'ingest/file.ts',
  'ingest/kubernetes.ts',
  'ingest/loki.ts',
  'ingest/otlp.ts',
  'ingest/prime.ts',
  'ingest/prometheus.ts',
  'llm/anthropic.ts',
  'llm/deepseek.ts',
  'llm/openai-compat.ts',
  'llm/openai.ts',
  'llm/provider.ts',
  'llm/registry.ts',
  'llm/rulegen.ts',
  'llm/rulegen-agreement.ts',
  'llm/timeout.ts',
  'pack/archive.ts',
  'pack/example.ts',
  'report/annotation.ts',
  'report/dashboard.ts',
  'report/mapping.ts',
  'report/html.ts',
  'transform/engine.ts',
  'transform/strategies.ts',
  'util/csv.ts',
  'util/hash.ts',
  'util/json.ts',
  'util/prose.ts',
  'util/time.ts',
  'util/trim.ts',
  'util/unit.ts',
];

/**
 * Individual exports that are deliberately not named outside `test/`, keyed by
 * `module::symbol` rather than by module.
 *
 * `UNENUMERATED`, which this replaces, was keyed by module and therefore exempted
 * every export the module would ever declare. Its reasons were true statements,
 * but each was about one entry point while the exemption covered the whole
 * surface -- an expectation narrower than the thing it measures. The promotion
 * probe showed the reasons had in fact held for every symbol present today, which
 * is exactly what made the defect survive: a defect that has not fired yet reads
 * as a design.
 *
 * Keying by symbol makes the scope of an exemption equal to its argument. There is
 * no way to write "this module is fine"; only "this name, for this reason".
 *
 * Every entry weakens the gate, so every one has to be argued. Two arguments are
 * admissible and no others:
 *
 *   - the symbol erases at runtime, so "some file names it" asserts only that
 *     some file mentions a word; or
 *   - the symbol is installed by the package manifest rather than by a call site,
 *     so no file *can* name it.
 *
 * "Inconvenient to consume" is not an argument, and neither is "reached through
 * the CLI table" -- the promotion probe showed those all have consumers, so the
 * honest entry is no entry at all.
 */
const EXEMPT_EXPORTS: Record<string, string> = {
  // `ir/types.ts` publishes the IR contract twice over: as `export type` aliases,
  // which erase, and as six `export const` runtime vocabularies, which do not.
  // Only the runtime half can be named by a consumer, and it is (`TESTED` carries
  // all eight). So the exemption is per symbol: the type aliases are excused one
  // line at a time rather than by a wildcard, because a wildcard here was wrong --
  // the "no runtime export" precondition for `*` failed the moment I wrote it, and
  // the check below is what said so.
  'export/loader-read.ts::LoaderLabel': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::LoaderLabelFault': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::LoaderCandidate': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::BaselineWindow': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::LoaderView': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::LoaderRead': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/loader-read.ts::CandidatePool': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/rcaeval.ts::RcaEvalOutcome': 'type-only declaration; erases at runtime, so no consumer can name it',
  'score/roundtrip-account.ts::RoundTripAccount': 'type-only declaration; erases at runtime, so no consumer can name it',
  'score/roundtrip-account.ts::RoundTripTally': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::SignalKind': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::LogSeverity': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::SpanStatus': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::ProvenanceSource': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::FieldProvenance': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::MetricSemanticType': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::MetricPayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::LogPayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::TracePayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EventPayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::AlertPayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::ProfilePayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::SignalPayload': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::TelemetrySignal': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EntityKind': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::Entity': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EntityRelation': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EntityEdge': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EntityGraph': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::FaultCategory': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::Comparator': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::EvidenceCheckpoint': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::CausalStep': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::RootCauseIndicator': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::GroundTruth': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::FaultCase': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::GateId': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::GateStatus': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::GateViolation': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::GateResult': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::QualityGateReport': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::IrBundle': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::DeclaredQuantity': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::NumericComparator': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::SeriesPoint': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::ExpansionTime': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::LogDeclaration': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::SeriesDeclaration': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::SeriesNoise': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::SeriesDerivation': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/derived-telemetry.ts::TraceDeclaration': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/expression.ts::ExpressionOutcome': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/expression.ts::ExpressionProblem': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/expression.ts::ExpressionReference': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/expression.ts::ExpressionSeries': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/reading-reference.ts::ReadingCarrier': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/parameter-notes.ts::ParameterNoteFault': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/parameter-notes.ts::ParameterNotesReport': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::PoolCandidate': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::PoolCase': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::PoolNarrowing': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::PoolRun': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::PoolTally': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::RunComparison': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/pool-width.ts::UnscorableCase': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-fault-taxonomy.ts::CorpusFault': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-fault-taxonomy.ts::CorpusFaultDescription': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-census.ts::CategoryTally': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-census.ts::CensusCase': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-census.ts::CensusRow': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/corpus-census.ts::CorpusCensus': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::ChainStep': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::EvidenceModality': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::ModalityAnswer': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::ModalityFault': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::ModalityRead': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/modality-evidence.ts::ServiceCall': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/signal-ref.ts::EvidenceEntry': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/signal-ref.ts::SignalRefFault': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/signal-ref.ts::SignalRefRead': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/signal-ref.ts::SignalRefSource': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/reference-carrier.ts::ReferenceCarrier': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/reference-carrier.ts::ReferenceMatch': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/reference-carrier.ts::ReferenceJoin': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/reference-carrier.ts::ReferenceJoinTally': 'type-only declaration; erases at runtime, so no consumer can name it',
  'export/reference-carrier.ts::ExportedTables': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/reading-reference.ts::ReadingMatch': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/reading-reference.ts::ReadingRefusal': 'type-only declaration; erases at runtime, so no consumer can name it',
  'fault/expression.ts::ExpressionValue': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::ValidityCheck': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::FaultValidityVerdict': 'type-only declaration; erases at runtime, so no consumer can name it',
  'ir/types.ts::FaultValidityReport': 'type-only declaration; erases at runtime, so no consumer can name it',
  // Ten `export type` lines and one interface, no runtime value among them. This
  // is the module `vitest.config.ts` excludes from coverage by name, for the same
  // reason: there is nothing in it to execute. The wildcard is admissible here and
  // only here, which is what the precondition check enforces.
  'llm/provider.ts::*': 'provider interfaces only; no runtime value to name',
  // A bare re-export. `src/index.ts` is the package entry point, and this line is
  // what `package.json`'s `exports` field resolves to; the manifest names it, so
  // no file inside `src/` does or should.
  'index.ts::assembleBundle': 'installed by the package manifest; no in-tree consumer can name it',
};

/**
 * `export type X` and `export interface X` -- names that exist in the source but
 * erase at runtime.
 *
 * Kept separate from `namedExports` on purpose. The two are counted differently:
 * a runtime export missing a consumer is a defect, and a type export is not
 * checkable by this mechanism at all. Merging them would let a module delete a
 * function and keep a same-named type, which reads as covered here.
 */
function typeExports(source: string): string[] {
  const names: string[] = [];
  const declaration = /^export\s+(?:type|interface)\s+([A-Za-z_$][\w$]*)/gm;
  for (const match of source.matchAll(declaration)) names.push(match[1]);
  return names;
}

/** `export function f`, `export const c`, `export class C` -- by name. */
function namedExports(source: string): string[] {
  const names: string[] = [];
  const declaration = /^export\s+(?:async\s+)?(?:function|const|let|var|class)\s+([A-Za-z_$][\w$]*)/gm;
  for (const match of source.matchAll(declaration)) names.push(match[1]);
  return names;
}

/**
 * Every module under `src/`, as package-relative POSIX paths.
 *
 * This is the ground truth the hand-written `ENUMERATED_MODULES` is asserted
 * against, which is what makes that list a claim rather than a truism. Deleting a
 * directory would change this list, which is the signal.
 */
function allSourceModules(): string[] {
  return walk(SRC)
    .map((f) => relative(SRC, f).split('\\').join('/'))
    .sort();
}

/**
 * `export { a, b as c }` and `export { a } from './x.js'`.
 *
 * The local name is what a consumer writes, so for `b as c` it is `c`. Re-exports
 * count: `score/score.ts` republishes `sha256` and `SCORE_TARGET_IDS`, and a
 * consumer naming either is exercising the module even though it holds no
 * declaration.
 */
function bracedExports(source: string): string[] {
  const names: string[] = [];
  for (const match of source.matchAll(/^export\s*\{([^}]*)\}/gm)) {
    for (const piece of match[1].split(',')) {
      const alias = piece.split(/\s+as\s+/);
      const name = (alias[1] ?? alias[0]).trim();
      if (/^[A-Za-z_$][\w$]*$/.test(name)) names.push(name);
    }
  }
  return names;
}

/** Every `.ts` under `packages/core`, split into the tests and everything else. */
function walk(dir: string): string[] {
  const found: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) found.push(...walk(full));
    else if (entry.endsWith('.ts')) found.push(full);
  }
  return found;
}

const ALL_TS = walk(PACKAGE_ROOT);
const TEST_FILES = ALL_TS.filter((f) => f.includes(`${join('test', '')}`) || f.includes('/test/'));

/**
 * Text of every source file outside `test/`.
 *
 * `test/` is excluded because an export named only by its own test is exactly the
 * situation this gate is about -- the symbol has no consumer in the product. The
 * tests are the thing being counted *from*, not counted *as*.
 */
function nonTestSources(): Array<{ file: string; text: string }> {
  return ALL_TS.filter((f) => !TEST_FILES.includes(f)).map((f) => ({
    file: relative(PACKAGE_ROOT, f),
    text: readFileSync(f, 'utf8'),
  }));
}

/**
 * The hand-written list, corrected in the pass that added `gates/validity.ts`.
 *
 * **What was wrong before.** The first version held 32 entries, 7 of which do not
 * exist anywhere in `src/`: `assembleIrBundle`, `AssembleOptions`,
 * `assertEntityReferencesResolve`, `isInferred`, `scoreOfficialSubmission`,
 * `guardExport` and `runQualityGates`. The real names are `assembleBundle`, the
 * six `is*Signal` predicates, `scoreOfficial`, `assertExportableBundle` and
 * `runAllGates`. Two injections established the consequence: deleting the real
 * symbol `isVocabularyMember` turned the suite red, while replacing the *ghost*
 * `assembleIrBundle` with `totallyMadeUpNameThatCannotExist` left `64 passed`.
 * The list could not tell a real name from an invented one, and the only thing
 * that noticed a deletion was the `toBe(26)` count -- which measures how long the
 * list is, not whether its entries are real.
 *
 * That is finding 47's defect one more time, and worse than before. Findings 47
 * and 48 were both about an expectation that shrinks with the thing it measures;
 * this one was an expectation I fabricated. The names I invented happened to be
 * the ones P1-1 would later need, which is exactly how the error survived review:
 * it looked right, because I was already thinking about the next iteration.
 *
 * **What replaces it.** Two rules, both asserted below:
 *   1. Every name here is a real export of an enumerated module.
 *   2. Every real export is here, unless this exact `module::name` is in
 *      `EXEMPT_EXPORTS`.
 * So deleting a real name now fails on the *name*, and inventing one fails
 * immediately rather than being absorbed by a count. Rule 2 is a per-symbol
 * exemption rather than the per-module one it started as, which is the correction
 * recorded in the header: a module-wide exemption is wider than any single reason
 * that can be written for it.
 *
 * The claim this list makes is deliberately narrower than the name `TESTED`
 * suggests: "some module outside `test/` mentions this identifier". That is what
 * the checks below verify. It is not a claim about call sites.
 */
const TESTED = [
  'alignTimeline',
  'trimEdges',
  'trimEndChars',
  'trimStartChars',
  'batchApproveProposals',
  'CHECKPOINT_COMPARATORS',
  'checkAnnotationDraft',
  'cohenKappa',
  'diffRuleSets',
  'DEFAULT_TOP_REASONS',
  'DRIFT_ALERT_THRESHOLD_PP',
  // ingest/backends.ts -- the T2 registry. Named here because `index.ts` re-exports it,
  // which is what "some module outside test/ mentions this identifier" means.
  'T2_BACKEND_IDS',
  'T2_BACKENDS',
  'T2_IMPLEMENTED_BACKEND_IDS',
  'findBackend',
  'backendEntry',
  // ingest/clickhouse.ts -- the sixth implemented pull path, a reader for a statement's
  // JSON envelope.
  'CLICKHOUSE_DEFAULT_TIMEOUT_MS',
  'CLICKHOUSE_TIMESTAMP_UNITS',
  'pullClickHouseLogs',
  // ingest/elasticsearch.ts -- the fourth implemented pull path, a reader for the
  // search API's hits.
  'ELASTICSEARCH_SEARCH_PATH',
  'ELASTICSEARCH_DEFAULT_TIMEOUT_MS',
  'ELASTICSEARCH_TIMESTAMP_FORMATS',
  'ELASTICSEARCH_SORT_DIRECTIONS',
  'pullElasticsearchLogs',
  // ingest/kubernetes.ts -- the fifth implemented pull path, a reader for the events
  // list.
  'KUBERNETES_EVENTS_PATH',
  'KUBERNETES_DEFAULT_TIMEOUT_MS',
  'KUBERNETES_TIMESTAMP_FIELDS',
  'pullKubernetesEvents',
  // ingest/jaeger.ts -- the second implemented pull path, a reader for the query
  // API's own trace JSON.
  'JAEGER_TRACES_PATH',
  'JAEGER_DEFAULT_TIMEOUT_MS',
  'pullJaegerTraces',
  // ingest/loki.ts -- the third implemented pull path, a reader for the range
  // query's LogQL stream results.
  'LOKI_QUERY_RANGE_PATH',
  'LOKI_DEFAULT_TIMEOUT_MS',
  'LOKI_DIRECTIONS',
  'pullLokiLogs',
  // ingest/prometheus.ts -- the first implemented pull path of the six.
  'PROMETHEUS_QUERY_PATH',
  'PROMETHEUS_DEFAULT_SERVICE_LABEL',
  'PROMETHEUS_DEFAULT_TIMEOUT_MS',
  'pullPrometheusMetrics',
  // ir/assembler.ts
  'assembleBundle',
  // ir/guards.ts -- signal-narrowing predicates, one per payload kind.
  'isMetricSignal',
  'isLogSignal',
  'isTraceSignal',
  'isEventSignal',
  'isAlertSignal',
  'isProfileSignal',
  // ir/schema.ts
  'fieldProvenanceSchema',
  'metricPayloadSchema',
  'logPayloadSchema',
  'tracePayloadSchema',
  'eventPayloadSchema',
  'alertPayloadSchema',
  'profilePayloadSchema',
  'signalPayloadSchema',
  'telemetrySignalSchema',
  'entitySchema',
  'entityEdgeSchema',
  'entityGraphSchema',
  'evidenceCheckpointSchema',
  'causalStepSchema',
  'groundTruthSchema',
  'faultCaseSchema',
  'irBundleSchema',
  // ir/types.ts -- the runtime half; the type half is in EXEMPT_EXPORTS.
  'IR_VERSION',
  'SIGNAL_KINDS',
  'LOG_SEVERITIES',
  // The spellings a corpus uses for a level, and the lookup that maps one to a
  // vocabulary member. Two exports because the ingest and the modality comparison
  // both have to answer "what severity is this cell" and must answer it the same
  // way; the table is read by tests that assert a specific spelling, and the
  // function by the ones that assert an unseen spelling stays a rejection.
  'LOG_SEVERITY_SPELLINGS',
  'normaliseLogSeverity',
  'SPAN_STATUSES',
  'MISSING_VALUE_TOKENS',
  'ENTITY_KINDS',
  'FAULT_CATEGORIES',
  'PROVENANCE_SOURCES',
  // What a checkpoint's signal reference points at. Added with the schema field, because one
  // optional string was carrying four different things and nothing could resolve it (finding 243).
  'CHECKPOINT_REFERENCES',
  'EDGE_RELATIONS',
  // The comparator's two halves and the point set an expression reads, declared as tuples so the
  // schema's admission list and the evaluator's grammar have one owner each (finding 245).
  'NUMERIC_COMPARATORS',
  'COMPARATORS',
  'SERIES_POINTS',
  'METRIC_SEMANTIC_TYPES',
  'isVocabularyMember',
  // score/dispatch.ts
  'EXPORTERS',
  'exportForScoreTarget',
  'scoreTargetInvocation',
  // score/modalities.ts -- the comparison the round trip makes between a corpus's
  // log/trace table and the export of the same case (findings 315 and 316). Four
  // values and one type; the type is listed with the values because the module's
  // whole surface is a plan a caller writes by hand, and a name missing from the
  // list is a name nobody would notice was gone.
  'MODALITY_TABLES',
  'TRUNCATED_UNITS',
  'COLUMN_TRANSFORMS',
  'compareModalityTables',
  'describeModalityComparison',
  // score/roundtrip-account.ts -- the enumeration gate's arithmetic, extracted
  // because the branch it feeds cannot be taken on purpose (finding 343). One
  // runtime export and two types.
  'accountRoundTrip',
  // score/official.ts
  'OFFICIAL_FACETS',
  'OFFICIAL_METRICS',
  'officialMetric',
  'parseOpenRcaScoringPoints',
  'readOpenRcaGroundTruth',
  'parseOpenRcaPrediction',
  'readOpenRcaSubmission',
  'parseRcaEvalPath',
  'parseRcaEvalDirectory',
  'readOfficialGroundTruth',
  'oraclePrediction',
  'readOfficialSubmission',
  'openRcaTimeMatches',
  'RCA100_ADJACENT_CREDIT',
  'rca100Terms',
  'rca100Score',
  'openRcaRootCount',
  'readOpenRcaRoots',
  'scoreOpenRcaRoots',
  'scoreOfficial',
  'mutatePrediction',
  'officialCaseFailures',
  'runOfficialRegression',
  'runAllOfficialRegressions',
  // score/score.ts
  'checkOpenRcaStructure',
  'checkRcaEvalStructure',
  'checkRca100Structure',
  'AIOPS2025_INSTANCE_TYPES',
  // RCA100's own vocabulary list, published so that a caller can name the
  // seven words `checkRca100Structure` holds every type field to. It is the
  // image of the private `UMODEL_TYPE` table, so it stays derived rather than
  // restated.
  'RCA100_UMODEL_TYPES',
  // The one-word `scenario_domain` contract, derived from the exporter's
  // `ITBENCH_SRE_DOMAIN` rather than restating `'SRE'`.
  'ITBENCH_SCENARIO_DOMAINS',
  'checkAioPs2025Structure',
  'checkCloudOpsBenchStructure',
  'checkItBenchStructure',
  'checkOpenRca2Structure',
  'verifyChecksums',
  'scoreExport',
  // The sentence a score is printed as: nine targets reach 100 over five different check
  // counts, so the number is never rendered without the count it was computed over.
  'describeScore',
  'sha256',
  // score/targets.ts
  'SCORE_TARGET_IDS',
  // export/guard.ts
  'assertExportableBundle',
  'STRUCTURAL_CODES',
  'CASE_LEVEL_CODES',
  // export/aiops2025.ts
  'AIOPS2025_TARGET_ID',
  'AIOPS2025_CONTRACT_VERSION',
  // The projection table itself. Not part of the public contract vocabulary --
  // `AIOPS2025_CATEGORIES` below is -- but it is read by the battery probe
  // (`scripts/probe-type-misses.mjs`), which measures the table's image to make
  // the completeness argument in `docs/audit.md` checkable rather than asserted.
  'AIOPS2025_CATEGORY',
  // The emitted `fault_category` domain: the projection table's image unioned
  // with the IR categories it falls back to, read by the scorer and by the
  // documentation anchor in `vocabulary-single-source.test.ts`.
  'AIOPS2025_CATEGORIES',
  'buildAioPs2025GroundTruth',
  'buildAioPs2025Input',
  // export/cloudopsbench.ts
  'CLOUD_OPSBENCH_TARGET_ID',
  'CLOUD_OPSBENCH_CONTRACT_VERSION',
  // The projection table and its deduplicated image. The image is what
  // `checkCloudOpsBenchStructure` checks `result.fault_taxonomy` against; the
  // table is exported because the image is derived from it and the battery
  // measures the derivation.
  'TAXONOMY_BY_CATEGORY',
  'CLOUD_OPSBENCH_TAXONOMIES',
  'buildCloudOpsBenchMetadata',
  // export/difficulty.ts
  // The shared easy/medium/hard word set: `itbench` publishes it as
  // `scenario_complexity`, `cloud-opsbench` as `difficulty`, and one rule
  // produces both.
  'DIFFICULTIES',
  'difficultyFor',
  // The pair a contract publishes about one case's level: the claim and the floor under it. Exported
  // because it is what both exporters read, so the pairing is asserted as a function rather than
  // inferred from two artefacts having to agree (finding 553).
  'projectDifficulty',
  // export/itbench.ts
  'ITBENCH_TARGET_ID',
  'ITBENCH_CONTRACT_VERSION',
  'ITBENCH_SRE_DOMAIN',
  // The projection table and its image, read by `checkItBenchStructure` and by
  // the one-word `ITBENCH_SCENARIO_DOMAINS` vocabulary in `score/score.ts`.
  'CLASS_BY_CATEGORY',
  'ITBENCH_SCENARIO_CLASSES',
  'buildItBenchScenarioSpec',
  // export/openrca.ts
  'OPENRCA_TARGET_ID',
  'OPENRCA_CONTRACT_VERSION',
  'OPENRCA_OFFSET_MINUTES',
  'OPENRCA_GROUNDTRUTH_HEADER',
  'OPENRCA_TASK_INDEXES',
  'OPENRCA_SCORING_TEMPLATES',
  'openRcaTaskIndex',
  'openRcaTimePeriod',
  'hasRootCauseElements',
  'buildScoringPoints',
  'buildGroundTruthCsv',
  'buildMetricCsv',
  'buildLogCsv',
  'buildTraceCsv',
  'buildPredictionJson',
  'injectTimeUnixSeconds',
  // export/openrca2.ts
  'OPENRCA2_TARGET_ID',
  'OPENRCA2_CONTRACT_VERSION',
  'buildCausalPathJson',
  // export/rca100.ts
  'RCA100_TARGET_ID',
  'RCA100_CONTRACT_VERSION',
  'UMODEL_TYPES',
  'buildEntityIndex',
  'resolveSignalEntity',
  'buildTopologyJson',
  'buildRca100Metrics',
  'buildRca100Logs',
  'buildRca100Traces',
  'buildRca100Events',
  'buildRca100Alerts',
  'buildTaskJson',
  'buildGroundTruthJson',
  // export/rcaeval-logts.ts -- the reduction the corpus performs on its own logs.
  'LOGTS_BUCKET_SECONDS',
  'LOGTS_TIME_COLUMN',
  'reduceLogts',
  'logtsHeader',
  'logtsCells',
  'buildLogtsCsv',
  // export/rcaeval.ts
  'RCAEVAL_TARGET_ID',
  'RCAEVAL_CONTRACT_VERSION',
  'RCAEVAL_SUITES',
  'RCAEVAL_LOGS_COLUMNS',
  'RCAEVAL_TRACES_COLUMNS',
  'RCAEVAL_UNFILLED_COLUMNS',
  'casePath',
  'buildDataCsv',
  'RCAEVAL_INSTANT_COLUMNS',
  'buildLogsCsv',
  'buildTracesCsv',
  // export/*.ts -- one entry point each, named in score/dispatch.ts.
  'exportOpenRca',
  'exportOpenRca2',
  'exportRcaEval',
  'exportRca100',
  'exportAioPs2025',
  'exportCloudOpsBench',
  'exportItBench',
  // gates/gates.ts
  'checkG1Structural',
  'checkCaseSemantics',
  'checkDifficultyDistribution',
  'checkDiscrimination',
  'checkG2Semantic',
  'checkG3Validity',
  'checkGraphContract',
  'checkSolvability',
  'locatedRank',
  'checkG4Solvability',
  'checkG5AntiPollution',
  // finding 473 -- G4's third arm. Reached by `gates.test.ts` (`set saturation`) and by
  // `check-fault-cases.mjs` through `describeSaturation`, which is what makes the corpus's
  // separability a number on both exits rather than a clause in its success line.
  'checkSaturation',
  'readSaturation',
  'describeSaturation',
  // finding 474 -- G5's second arm, and the two functions the reading is built from.
  'readPromptLeaks',
  'describePromptLeaks',
  'promptNamePattern',
  'normaliseName',
  // finding 479 -- G5's fifth and sixth arms: two cases that are one incident written twice. The
  // tokeniser and its stop-word list are exported because they are the comparison's definition --
  // a reader checking a reported similarity has to be able to reproduce it.
  'readPairSimilarity',
  'describePairSimilarity',
  'tokeniseTaskText',
  'TASK_TEXT_STOP_WORDS',
  // finding 482 -- G3's two thresholds read as a grid. `G3_DEFAULTS` is the gate's own default
  // written once, which is why it is exported: a reader who wants to argue with the line the corpus
  // was graded by should not have to read the source to find it.
  'readG3ThresholdGrid',
  'describeG3ThresholdGrid',
  'G3_DEFAULTS',
  'G3_GRID_AXES',
  // finding 483 -- the layout answer set, read by both channels. `LAYOUT_REQUIRED_FIELDS` is here
  // because it became one writer for a table that used to exist twice (prime.ts and rulegen.ts),
  // and a one-writer table a reader cannot see is a table a reader cannot check.
  'RULEGEN_LAYOUT_SCHEMA',
  'parseRulegenLayoutGolden',
  'readRulegenAgreement',
  'describeRulegenAgreement',
  'LAYOUT_REQUIRED_FIELDS',
  'runAllGates',
  'zScore',
  'mean',
  'stddev',
  'sustainedAnomalySamples',
  'DEFAULT_SENSITIVE_PATTERNS',
  'caseFingerprint',
  // gates/validity.ts
  'FAULT_EXPECTATIONS',
  'expectedSignalsFor',
  'verifyFaultValidity',
  // fault/injector.ts -- P1-3, the active-injection planner and status reader.
  'CHAOS_MESH_FAULT_TYPES',
  'planInjection',
  'readInjectionStatus',
  // fault/extraction-scoring.ts -- P1-4, the M1 exit-condition measurement.
  'FAULT_GOLDEN_SCHEMA',
  'M1_STRICT_THRESHOLD',
  'SCORED_FIELDS',
  'buildExtractionReport',
  'formatExtractionReport',
  'meetsM1ExitCondition',
  'parseGoldenDataset',
  'scoreExtractionSample',
  // finding 215 -- a run that could not answer now says why, in the artefact and
  // in the report; `extraction-diagnostics.test.ts` is the test that drives both.
  'FAILURE_EXCERPT_LIMIT',
  'describeExtractionFailure',
  // export/signal-ref.ts -- the reference a checkpoint publishes: the pair `(entity, reading)` as one
  // qualified string, the five refusals that stop it, and the screen the three exporters share. The
  // separator is exported because it is part of the published shape, not an implementation detail:
  // a reader parsing `search-node-1|cluster_members_visible` needs the character it may split on.
  'SIGNAL_REF_SEPARATOR',
  'SignalRefRefusedError',
  'assertSignalRef',
  'describeSignalRefFault',
  'evidenceFromCheckpoint',
  'readSignalRef',
  'screenSignalRefs',
  // export/reference-carrier.ts -- the other end of the same pair: whether the file beside the answer
  // key carries what the second half names, and the four ways a reference can land (on the stated
  // entity, through the entity that contains it, on a log line's id, on a declared parameter).
  'assessCaseReferences',
  'describeDanglingReference',
  'joinPublishedReference',
  'referenceCarrier',
  // export/sli.ts -- which reading ranks a case, and the one column name upstream will look for.
  // The declaration is the corpus's answer and the resolution is the exporter's; the two refusals are
  // separate because a reading on another service is wrong whether or not the series exists
  // (finding 331).
  'SLI_SUFFIX',
  'describeSliFault',
  'readSliDeclaration',
  'resolveSli',
  'sliColumn',
  // export/loader-read.ts -- the four lines `main.py` runs before it compares a number, asked of the
  // files we write. `loaderLabel` unpacks the leaf directory, `loaderColumn` builds the name the
  // loader will look for, `baselineWindow` cuts `time < inject_time`, and `loaderCandidates` reads
  // every column head as a candidate service name -- which is where a name we wrote and a name the
  // loader reads can be two different words (finding 338).
  'LOADER_DB_SUFFIX',
  'assessCandidatePool',
  'baselineWindow',
  'describeEmptyBaseline',
  'describeLabelFault',
  'describeRenamedAnswer',
  'loaderCandidates',
  'loaderColumn',
  'loaderLabel',
  'readAsLoader',
  // export/tokens.ts -- the two name shapes the layout is built from. They were private functions in
  // `rcaeval.ts` until the ranking column needed the same token the path uses: a second sanitiser
  // would be a column and a directory spelling one service two ways.
  'caseToken',
  'faultToken',
  // util/prose.ts -- what makes a string a sentence rather than a label, asked by both guards that
  // require authored prose.
  'MIN_SENTENCE_LENGTH',
  'ABSENCE_FIELDS',
  'EVIDENCE_MODALITIES',
  'readModalityAnswer',
  'describeModalityFault',
  'callsAcrossChain',
  'looksLikeSentence',
  // fault/baseline-localiser.ts -- G4 reads outcomes, so the corpus needs a run behind it.
  'PEAK_Z_METHOD',
  'locateWithPeakZScore',
  'rankServicesByPeakZScore',
  // fault/robust-localiser.ts -- the second baseline, which fails where the first one succeeds.
  'ROBUST_SHIFT_METHOD',
  'locateWithMedianShift',
  'rankServicesByMedianShift',
  // ir/schema-errors.ts -- a zod refusal with the field in it, so a case that does not parse is not
  // reported as a case id followed by a bracket.
  'describeSchemaFailure',
  // ir/parameters.ts -- whether a value a case declares is a quantity a checkpoint can cite, which is
  // the difference between "the quota is the one the case ran under" and a reading of prose
  // (finding 247).
  'readDeclaredQuantity',
  'readDeclaredReading',
  // fault/derived-telemetry.ts -- the samples a declaration becomes. It lived in the guard's script
  // until finding 249, where nothing observed the values and a defect in them survived three rounds.
  'LOG_OFFSETS_MS',
  'SERIES_DERIVATIONS',
  'SERIES_JITTER',
  'SERIES_NOISE',
  'TRACE_OFFSET_MS',
  'describeDurationRestatement',
  'describeSeriesHoldFault',
  'expandLog',
  'expandSeries',
  'expandTraces',
  // A step's duration, read rather than inferred from the shape's name: `spike` was a step with a
  // hold of one, and removing it is what let the G3 sample axis move for the first time (v3.71).
  'readSeriesHold',
  // How long a sample is, and whether a stated duration is the hold written in another unit: the
  // arithmetic that a case stating `burstMinutes: 4` beside `hold: 4` was never asked (v3.72).
  'readDurationRestatement',
  'readPostSampleSpacing',
  // A span as a short decimal, shared by the two modules that print one (v3.73).
  'trimNumber',
  // How long the fault lasted, as the case claims it and as its samples draw it: the parameter the
  // file declares as its own length, read against `hold x spacing` (v3.73).
  'readDurationClaim',
  'readEpisodeLength',
  'describeDurationClaim',
  // Which of a case's lengths is the episode and which is a knob, asked of every parameter rather
  // than of one field a case could delete (v3.103).
  'PARAMETER_ROLES',
  'readParameterRoles',
  'describeParameterRoleFault',
  // fault/expression.ts -- the arithmetic a derived checkpoint states, evaluated rather than
  // believed (finding 245).
  'MAX_EXPRESSION_DEPTH',
  'RELATIVE_TOLERANCE',
  'compareExactly',
  'describeExpressionProblem',
  'evaluateExpression',
  'holdsWithTolerance',
  'isNumericComparator',
  // fault/four-layer.ts -- M1's four-layer condition, as a definition that can fail, and the
  // third reference defect: a checkpoint no step cites, which is a fact no per-step evidence list
  // carries and so a fact two of the three exports never receive.
  'assessFourLayer',
  'describeUncitedEvidence',
  'formatFourLayerReading',
  // fault/reading-record.ts -- finding 229, the transcription step as code. The record's
  // two derived fields (key.digest, totals) have no path from a keyboard, and
  // `reading-record.test.ts` is what pins the derivation; `record-reading.test.ts` drives
  // the command that writes the file.
  'assembleReading',
  'compareReadingToArtefact',
  'describeReadingCoverage',
  'digestExpectedColumn',
  // fault/miss-detail.ts -- finding 92, reading the published miss detail back.
  'MISS_DETAIL_TITLE',
  'isTruncated',
  'parseMissDetail',
  'readMissDetail',
  // fault/miss-adjudication.ts -- finding 94, the rule finding 91 asked for.
  'adjudicateAll',
  'adjudicateMiss',
  'countAdjudications',
  'crossProduct',
  'sampleAdjudication',
  'tokenize',
  // fault/miss-distractor.ts -- finding 96, why the category misses miss.
  'COUNTER_EVIDENCE_PHRASES',
  'assessCounterEvidence',
  'countCounterEvidence',
  'counterEvidenceReport',
  // fault/denial-inventory.ts -- finding 98, whether the text carries the answer.
  'DENIAL_MARKERS',
  'assessCategoryDenial',
  'buildDenialInventory',
  // fault/category-terms.ts -- the one vocabulary two readings now share.
  'CATEGORY_TERMS',
  // fault/component-agreement.ts -- finding 99, whether the answer carries its own category.
  'assessComponentAgreement',
  'buildAgreementInventory',
  // fault/agreement-baseline.ts -- the control for finding 99, which refutes its 7 of 7.
  'BASELINE_FLOOR',
  'readBaselineSupport',
  'buildBaselineInventory',
  'buildAgreementContrast',
  // fault/category-derivation.ts -- the category rule the dataset uses, checked, with its own
  // discriminating power measured and printed before any figure drawn from it.
  'ALT_READING_FLOOR',
  'DOWNSTREAM_FLOOR',
  'EXCESS_ALLOWANCE',
  'assessDatasetConformance',
  'assessDerivability',
  'assessDownstreamAgreement',
  'assessExcess',
  'assessMissDerivability',
  'assessMissStability',
  'assessDiscriminatingPower',
  'buildCategoryDerivationReport',
  // Finding 104: the census of `category` consumers, owned here rather than restated by each
  // probe. Two hand-written copies were both missing `export/aiops2025.ts:76`.
  'CATEGORY_CONSUMERS',
  'downstreamCaveat',
  'duplicateTypeDeclarations',
  // --- promoted in P1-2: the ten directories that were exempted by module ---
  // coverage.ts
  'MODALITY_LOSS',
  'TARGET_REQUIREMENTS',
  'computeCoverage',
  'formatCoverageReport',
  // index.ts
  'ANTHROPIC_DEFAULT_BASE_URL',
  'ANTHROPIC_DEFAULT_MAX_TOKENS',
  'ANTHROPIC_DEFAULT_MODEL',
  'ANTHROPIC_MESSAGES_PATH',
  'ANTHROPIC_VERSION',
  'CLI_VERSION',
  'DEEPSEEK_CHAT_COMPLETIONS_PATH',
  'DEEPSEEK_DEFAULT_BASE_URL',
  'DEEPSEEK_DEFAULT_MODEL',
  'DEFAULT_FILE_MODE',
  'DEFAULT_LLM_PROVIDER',
  'EVOLVE_ACTIONS',
  'EXAMPLE_PACK_PREFIX',
  'EXAMPLE_PACK_STEPS',
  'FILE_FORMATS',
  'HELP_TOPICS',
  'ISO_UTC_PATTERN',
  'LLM_PROVIDER_ENV_VARS',
  'LLM_PROVIDER_IDS',
  'MANIFEST_FILE_NAME',
  'MODALITY_LOSS',
  'OPENAI_CHAT_COMPLETIONS_PATH',
  'OPENAI_DEFAULT_BASE_URL',
  'OPENAI_DEFAULT_MODEL',
  'PRIME_DATASET_IDS',
  'TARGET_REQUIREMENTS',
  'TIME_LAYOUTS',
  'applyExpr',
  'applyProposal',
  'applyLookup',
  'applyMap',
  'applyRegex',
  'applyRule',
  'applyTemplate',
  'applyTime',
  'applyUnit',
  'approveProposal',
  'buildAnthropicRequest',
  'buildDeepSeekRequest',
  'buildEvolutionProposal',
  'buildExamplePack',
  'buildFaultExtractionPrompt',
  'buildOpenAiRequest',
  'buildPackManifest',
  'buildRulegenPrompt',
  'checkNoSilentLoss',
  'clampToUnit',
  'computeCoverage',
  'computeRegression',
  'computeStaleCases',
  'detectPassRateDrift',
  'staleMarkerFiles',
  'STALE_MARKER_FILE',
  'convertUnit',
  'createAnthropicProvider',
  'createDeepSeekProvider',
  'createLlmProvider',
  'createOpenAiProvider',
  'createTar',
  'createTarGzip',
  'csvCell',
  'csvColumn',
  'delimitedRows',
  'detectFileLayout',
  'difficultyFloor',
  'dimensionOf',
  'entityId',
  'epochMsToIsoUtc',
  'escapeHtml',
  'evalExpr',
  'exampleTargetCommands',
  'findAmbiguousAliases',
  'findDanglingEdgeRefs',
  'findInvalidRelations',
  'formatCommandHelp',
  'formatCoverageReport',
  'formatHelp',
  'formatVersion',
  'getUnitDef',
  'hitlGateFor',
  'indexGraph',
  'inferFaultCategory',
  'ingestFile',
  'ingestOtlpLogs',
  'ingestOtlpMetrics',
  'ingestOtlpTraces',
  'ingestPrimeDataset',
  'isConvertible',
  'isLlmProviderId',
  'isProductionReady',
  'isRecord',
  'isSubmittable',
  'isValidRuleChange',
  'isWithinWindow',
  'isoUtcToEpochMs',
  'isoUtcToOffsetIso',
  'knownUnits',
  'measurementBounds',
  'normalizeAliases',
  'normalizeFaultType',
  'normalizePackEntries',
  'parseAnthropicResponse',
  'parseAnnotationDocument',
  'parseGateHistory',
  'parseProposals',
  'parseRuleSet',
  'parseSamples',
  'parseCliArgs',
  'parseCsvObjects',
  'parseCsvRows',
  'parseDeepSeekResponse',
  'parseDelimited',
  'parseFaultExtractionResponse',
  'parseFaultSpec',
  'parseJsonArray',
  'parseJsonl',
  'parseOpenAiResponse',
  'parseRulegenResponse',
  'parseRulegenResponseChecked',
  'parseTimestamp',
  'readString',
  'readStringArray',
  'readTar',
  'rejectProposal',
  'renderCoverage',
  'renderCsv',
  'renderEntityGraph',
  'renderExampleReadme',
  'renderExampleRunScript',
  'renderAnnotationWorkbench',
  'renderGateDashboard',
  'renderMappingWorkbench',
  'renderGates',
  'renderJson',
  'renderPackManifest',
  'renderPage',
  'renderScore',
  'resolveEntityRef',
  'resolveLlmProviderConfig',
  'rulegenLayoutFields',
  'summarizeGateReports',
  'previewSamples',
  'safeJson',
  'sha256Bytes',
  'transformBatch',
  'transformTraceBatch',
  'triggerFromGateReport',
  'triggerFromScoreReport',
  'validateExtractedFault',
  'validateGeneratedLayout',
  'verifyPackManifest',
  // cli/args.ts
  'CLI_VERSION',
  'EVOLVE_ACTIONS',
  'EXPORT_TARGETS',
  'HELP_TOPICS',
  'PULL_BACKEND_FLAGS',
  'PULL_BACKEND_IDS',
  'formatCommandHelp',
  'formatHelp',
  'formatVersion',
  'parseCliArgs',
  // entity/graph.ts
  'RELATION_SIDES',
  'VALID_RELATIONS',
  'entityId',
  'findAmbiguousAliases',
  'findDanglingEdgeRefs',
  'findDifficultyShortfalls',
  'findImplausibleEdgeDirections',
  'findInvalidRelations',
  'indexGraph',
  'isContainedIn',
  'normalizeAliases',
  'resolveEntityRef',
  'sameComponent',
  // fault/background.ts
  'BACKGROUND_SCHEMA',
  'classifyDisplacement',
  'backgroundProblems',
  'backgroundSeries',
  'parseBackground',
  // fault/log-attribution.ts -- whose line a log checkpoint cites, joined to the entity it names.
  'checkLogAttribution',
  // fault/reading-reference.ts -- which series a checkpoint names, which is `(entity, metric)` and
  // was read as the metric alone until finding 323.
  'resolveReading',
  'describeReadingProblem',
  // fault/parameter-notes.ts -- what a case has to say about a fact no reading cites, which is the
  // question 69 of its 98 keys could not answer until finding 326.
  'MIN_NOTE_LENGTH',
  'checkParameterNotes',
  'describeParameterNoteFault',
  // fault/answer-presence.ts -- the answer component, joined to the names the series are filed under.
  'checkAnswerPresence',
  // fault/sample-coverage.ts -- the count that covers samples rather than entries.
  'checkSampleCoverage',
  // ...and the key's vocabulary against the types its own samples label, which nothing compared
  // until v3.78 added a sample with a type the prompt did not offer (finding 503).
  'checkSampleVocabulary',
  // fault/difficulty.ts -- the floor and the claim it cannot state. A level below the structure is
  // refused by the first; a level above it is allowed only with a sentence saying what the chain
  // cannot see, which is the second (finding 494).
  'difficultyFloor',
  'findDifficultyShortfalls',
  'readDifficultyClaim',
  'describeDifficultyClaimFault',
  // fault/pool-width.ts -- what trimming the candidate pool to services would buy and cost, which
  // v3.31 decided by sentence and finding 339 decided by measurement.
  'assessPoolNarrowing',
  'describePoolNarrowing',
  'narrowToServices',
  // evolution/hitl.ts
  'hitlGateFor',
  // evolution/hitl-budget.ts
  'appendGateHistory',
  'parseHitlTimings',
  'summarizeHitlBudget',
  // evolution/proposal.ts
  'applyProposal',
  'approveProposal',
  'buildEvolutionProposal',
  'computeRegression',
  'computeStaleCases',
  'isProductionReady',
  'isSubmittable',
  'isValidRuleChange',
  'rejectProposal',
  'triggerFromGateReport',
  'triggerFromScoreReport',
  // fault/corpus-fault-taxonomy.ts -- the corpus's own eleven fault types, because the classifier
  // reads six of them and calls the other 135 cases of 735 `unknown`.
  'describeCorpusFault',
  'RCAEVAL_CORPUS_FAULTS',
  'RCAEVAL_FAULT_TAXONOMY_SOURCE',
  // The table's answer as a value rather than as a description: `undefined` is the
  // contract, and it is what stops a caller from restating the direction rule.
  'readCorpusCategory',
  'readCorpusFault',
  // fault/corpus-census.ts -- the grouped reading finding 343 turned on and no document had taken.
  'censusCorpus',
  'describeCensus',
  // fault/collector.ts
  'inferFaultCategory',
  'normalizeFaultType',
  'parseFaultSpec',
  // fault/importer.ts
  'buildFaultExtractionPrompt',
  'parseFaultExtractionResponse',
  'validateExtractedFault',
  // ingest/file.ts
  'FILE_FORMATS',
  // The duration column's unit, declared rather than assumed: RE3-OB writes
  // microseconds in a column named `duration` and the reader's default is
  // milliseconds, a factor of a thousand no reader could notice (finding 315).
  'DURATION_UNITS',
  'detectFileLayout',
  // The walker behind `parseDelimited`, exported because the modality comparison
  // reads two 1.4-million-row tables and holding either costs 2.1 KB per row
  // (finding 511). One state machine, two entry points.
  'delimitedRows',
  'ingestFile',
  'parseDelimited',
  'parseJsonArray',
  'parseJsonl',
  // ingest/otlp.ts
  'ingestOtlpLogs',
  'ingestOtlpMetrics',
  'ingestOtlpTraces',
  // ingest/prime.ts
  'PRIME_DATASET_IDS',
  'ingestPrimeDataset',
  // llm/anthropic.ts
  'ANTHROPIC_DEFAULT_BASE_URL',
  'ANTHROPIC_DEFAULT_MAX_TOKENS',
  'ANTHROPIC_DEFAULT_MODEL',
  'ANTHROPIC_MESSAGES_PATH',
  'ANTHROPIC_VERSION',
  'buildAnthropicRequest',
  'createAnthropicProvider',
  'parseAnthropicResponse',
  // llm/deepseek.ts
  'DEEPSEEK_CHAT_COMPLETIONS_PATH',
  'DEEPSEEK_DEFAULT_BASE_URL',
  'DEEPSEEK_DEFAULT_MODEL',
  'buildDeepSeekRequest',
  'createDeepSeekProvider',
  'parseDeepSeekResponse',
  // llm/openai-compat.ts
  'OPENAI_COMPATIBLE_DEFAULT_MAX_TOKENS',
  'buildOpenAiCompatibleRequest',
  'createOpenAiCompatibleProvider',
  'parseOpenAiCompatibleResponse',
  // llm/openai.ts
  'OPENAI_CHAT_COMPLETIONS_PATH',
  'OPENAI_DEFAULT_BASE_URL',
  'OPENAI_DEFAULT_MODEL',
  'buildOpenAiRequest',
  'createOpenAiProvider',
  'parseOpenAiResponse',
  // llm/timeout.ts
  'requestSignal',
  'MAX_TIMER_MS',
  'patienceRefusal',
  // llm/rulegen.ts
  'buildRulegenPrompt',
  'parseRulegenResponse',
  'parseRulegenResponseChecked',
  'rulegenLayoutFields',
  'validateGeneratedLayout',
  // pack/archive.ts
  'DEFAULT_FILE_MODE',
  'MANIFEST_FILE_NAME',
  'buildPackManifest',
  'createTar',
  'createTarGzip',
  'normalizePackEntries',
  'readTar',
  'renderPackManifest',
  'verifyPackManifest',
  // pack/example.ts
  'EXAMPLE_PACK_PREFIX',
  'EXAMPLE_PACK_STEPS',
  'buildExamplePack',
  'exampleTargetCommands',
  'renderExampleReadme',
  'renderExampleRunScript',
  // report/html.ts
  'escapeHtml',
  'renderCoverage',
  'renderEntityGraph',
  'renderGates',
  'renderPage',
  'renderScore',
  // transform/engine.ts
  'checkNoSilentLoss',
  'transformBatch',
  'transformTraceBatch',
  // transform/strategies.ts
  'applyExpr',
  'applyLookup',
  'applyMap',
  'applyRegex',
  'applyRule',
  'applyTemplate',
  'applyTime',
  'applyUnit',
  'evalExpr',
  // util/csv.ts
  'csvCell',
  'csvColumn',
  'parseCsvObjects',
  'parseCsvRows',
  'renderCsv',
  // util/hash.ts
  'sha256Bytes',
  // util/json.ts
  'isRecord',
  'readString',
  'readStringArray',
  'renderJson',
  'safeJson',
  // util/time.ts
  'ISO_UTC_PATTERN',
  'TIME_LAYOUTS',
  'TimeParseError',
  'epochMsToIsoUtc',
  'isWithinWindow',
  'isoUtcToEpochMs',
  'isoUtcToOffsetIso',
  'parseTimestamp',
  'timerRefusal',
  // util/unit.ts
  'UnitError',
  'admitsFraction',
  'clampToUnit',
  'convertUnit',
  'dimensionOf',
  'getUnitDef',
  'isConvertible',
  'knownUnits',
  'measurementBounds',
  'quantizeToUnit',
  'resolutionOf',
];

/**
 * Modules whose entire export surface is deliberately outside `TESTED`.
 *
 * `ir/types.ts` publishes the IR contract as type aliases and interfaces, which
 * erase at runtime; `ir/schema.ts` is the runtime half of that same contract and
 * is enumerated in full. Requiring the type aliases to be "named by a consumer"
 * would assert only that some file mentions the word.
 */
const DELIBERATELY_UNENUMERATED: Record<string, string> = {
  'ir/types.ts': 'the runtime vocabularies are enumerated; the type aliases erase at runtime',
};

/**
 * Whether a `module::name` exemption applies, including the module-wide `*` form.
 *
 * The `*` form exists only for the two modules that declare no runtime values at
 * all, and it is checked below: a `*` entry whose module declares a single
 * function or const is red. Without that check the wildcard would be a
 * module-wide exemption by the back door -- the exact shape this file exists to
 * remove.
 */
function isExempt(module: string, name: string): boolean {
  return EXEMPT_EXPORTS[`${module}::${name}`] !== undefined ||
    EXEMPT_EXPORTS[`${module}::*`] !== undefined;
}

describe('the enumerated list is a real list', () => {
  it('names at least one symbol per enumerated module', () => {
    // Guards against the degenerate fix: emptying TESTED would make every
    // assertion below vacuously true, which is how an enumeration gate is
    // hollowed out while still reporting a pass. A module whose whole surface is
    // exempt is the one legitimate way to declare nothing, and `EXEMPT_EXPORTS`
    // is where that is argued.
    const declaring = new Map<string, string[]>();
    for (const module of ENUMERATED_MODULES) {
      const text = readFileSync(join(SRC, module), 'utf8');
      const names = [...namedExports(text), ...bracedExports(text)];
      declaring.set(module, names);
      if (EXEMPT_EXPORTS[`${module}::*`] !== undefined) continue;
      expect(names.length, `${module} declares no exports at all`).toBeGreaterThan(0);
    }
    const declared = [...declaring.values()].flat();
    // A floor, and deliberately a loose one. It used to be `toBe(26)`, an exact
    // count, and that turned out to be the *only* thing in this file that noticed
    // a deletion -- which meant the count was load-bearing for a property it does
    // not describe. It measured how long `TESTED` was, not whether `TESTED` was
    // right, and it stayed perfectly happy while seven of its entries named exports
    // that do not exist. The two assertions below check the property directly, so
    // this one is free to be a floor against the degenerate case of an empty list.
    expect(declared.filter((n) => TESTED.includes(n)).length).toBeGreaterThan(50);
  });

  it('lists only names that exist as exports of an enumerated module', () => {
    // The assertion whose absence let seven invented names through. Injecting
    // `totallyMadeUpNameThatCannotExist` in place of a real entry used to leave
    // the suite at 64 passed, because nothing compared this list against the
    // source it claims to describe.
    const realExports = new Set(
      ENUMERATED_MODULES.flatMap((module) => {
        const text = readFileSync(join(SRC, module), 'utf8');
        return [...namedExports(text), ...bracedExports(text)];
      }),
    );
    const invented = TESTED.filter((name) => !realExports.has(name));
    expect(
      invented,
      `TESTED names ${invented.join(', ')}, which no enumerated module exports. ` +
        `A name here is a claim that the export exists; check the module.`,
    ).toEqual([]);
  });

  it('lists every real export, so a name cannot be dropped silently', () => {
    // The other direction, and the one the count was standing in for. Deleting a
    // real name from TESTED now fails and says which name, rather than failing on
    // an arithmetic mismatch that a reader has to reverse-engineer.
    //
    // Note what this does NOT exempt: a module-level exemption, which is what the
    // previous version used. `EXEMPT_EXPORTS` is keyed by symbol, so a symbol the
    // exemption does not name is red even when a sibling symbol in the same module
    // is excused. The failure message says `module::name`, which is the key the
    // contributor has to supply.
    const realExports = ENUMERATED_MODULES.flatMap((module) => {
      const text = readFileSync(join(SRC, module), 'utf8');
      return [...namedExports(text), ...bracedExports(text)].map((name) => ({ module, name }));
    });
    const unlisted = realExports.filter(
      ({ module, name }) => !TESTED.includes(name) && !isExempt(module, name),
    );
    expect(
      unlisted.map(({ module, name }) => `${module}::${name}`),
      `these exports exist but are not in TESTED. Add each one, or add ` +
        `'module::name' to EXEMPT_EXPORTS with a reason.`,
    ).toEqual([]);
  });

  it('names a real export it can compare against, so the check is not vacuous', () => {
    // Positive control for the two assertions above: if `namedExports` stopped
    // matching due to a formatting change, `realExports` would be empty and both
    // directions would pass while checking nothing.
    const realExports = ENUMERATED_MODULES.flatMap((module) =>
      namedExports(readFileSync(join(SRC, module), 'utf8')),
    );
    expect(realExports.length).toBeGreaterThan(50);
    expect(realExports).toContain('verifyFaultValidity');
  });

  it.each(ENUMERATED_MODULES)('%s still exists', (module) => {
    // A deleted module makes every assertion about it vacuous. The explicit list
    // is what turns "we no longer test it" into a failure.
    expect(() => readFileSync(join(SRC, module), 'utf8')).not.toThrow();
  });

  it('enumerates every module in src/, with no exception left to make', () => {
    // This is the assertion that the injection found. `ENUMERATED_MODULES` is
    // authored by hand, so without a cross-check a new module is silently outside
    // the gate -- it can export anything with no consumer and stay green forever.
    //
    // There is no longer an `UNENUMERATED` escape here, and the difference is
    // deliberate: a module added tomorrow is red until someone puts it in the
    // list. Exempting a module from *scanning* is no longer expressible, because
    // the probe showed every one of them had consumers, so the exemptions were
    // buying nothing except a smaller number in this file's own evidence.
    const enumerated = new Set(ENUMERATED_MODULES);
    const missing = allSourceModules().filter((module) => !enumerated.has(module));
    expect(
      missing,
      `these modules are not enumerated: ${missing.join(', ')}. ` +
        `Add each to ENUMERATED_MODULES. If one of its exports has no consumer, ` +
        `exempt that export in EXEMPT_EXPORTS -- not the module.`,
    ).toEqual([]);
  });

  it('has no stale entry in ENUMERATED_MODULES', () => {
    // The mirror image: a typo'd or deleted path would leave a permanent
    // exemption that reads like coverage. Both directions are needed, since
    // either one alone admits a list that has drifted from the tree.
    const present = new Set(allSourceModules());
    expect(ENUMERATED_MODULES.filter((m) => !present.has(m))).toEqual([]);
  });
});

describe('every enumerated export is named outside the tests', () => {
  /**
   * Read the exports at run time, not at collection time.
   *
   * This began as a `const cases = …` above `it.each`, which materialises the
   * list once. That made a newly added export invisible to the very test meant to
   * catch it: injecting `injectedDeadSymbol` into `export/guard.ts` left the
   * suite at `Tests 184 passed`. The module list had already been fixed to be
   * closed under additions; the *symbol* list had the same hole, one level down.
   *
   * Every reader of this file enumerates, so every reader of this file can grow a
   * blind spot where the enumeration is computed too early. Resolving the pairs
   * inside the assertion body is what makes the test read the current tree.
   */
  /**
   * Every (module, export) pair, read through `read`.
   *
   * The reader is a parameter so the run-time test below can vary what a module
   * *says* without varying what is on disk. The first version of that test
   * appended a probe line to `src/export/guard.ts` and restored it in a
   * `finally`, which is a write to a source file while forty other workers are
   * importing it: CI run `39954894209` failed with 191 tests reporting
   * `assertExportableBundle is not a function`, because a worker imported
   * `guard.js` in the window between the truncation and the restore. A test that
   * edits the tree it is testing is not isolated from the tests that read it.
   */
  function exportPairs(
    read: (module: string) => string = (module) => readFileSync(join(SRC, module), 'utf8'),
  ): Array<readonly [string, string]> {
    return ENUMERATED_MODULES.flatMap((module) => {
      const text = read(module);
      const names = [...new Set([...namedExports(text), ...bracedExports(text)])];
      return names.map((name) => [module, name] as const);
    });
  }

  it('found exports to check', () => {
    // If the regexes silently stop matching -- a formatting change, a switch to
    // `export default` -- every case below stops existing and the suite stays
    // green. This is the one assertion that notices.
    expect(exportPairs().length).toBeGreaterThanOrEqual(40);
  });

  it('every enumeration here is read at run time, not frozen at collection time', () => {
    // The structural check for the defect described in `exportPairs`. If the
    // pairs were a module-level constant, adding an export to what a scanned
    // module *says* would not change the count; here it must.
    //
    // What a module says is varied through the reader, not through the disk. The
    // first version wrote a probe line into `src/export/guard.ts` and restored it
    // in a `finally`; CI run `39954894209` then failed with 191 tests reporting
    // `assertExportableBundle is not a function`, because another worker imported
    // that module between the truncation and the restore. The property under test
    // is "the enumeration is computed when it runs", and a reader that answers
    // differently on the second call tests exactly that -- a module-level constant
    // would return the first answer twice.
    const before = exportPairs().length;
    const probe = '\nexport const runTimeProbe = 1;\n';
    let mutated = false;
    const read = (module: string): string => {
      const text = readFileSync(join(SRC, module), 'utf8');
      return mutated && module === 'export/guard.ts' ? text + probe : text;
    };
    expect(exportPairs(read).length).toBe(before);
    mutated = true;
    expect(exportPairs(read).length).toBe(before + 1);
    mutated = false;
    expect(exportPairs(read).length).toBe(before);
  });

  it.each(ENUMERATED_MODULES)('%s names every export it declares from outside test/', (module) => {
    // One case per module, and it re-reads the file when it runs. A symbol added
    // tomorrow is checked tomorrow without anyone editing this list -- which is
    // the whole point, since editing this list is the failure mode.
    //
    // This is no longer limited to nine modules. It runs against all 43, which is
    // what promoting the exempted directories buys: the same question, asked of
    // five times as much surface, with no reason to ask it selectively. A module
    // that genuinely cannot satisfy it has to name the symbol in `EXEMPT_EXPORTS`
    // and argue for it -- and the whole-module form of that argument is checked
    // separately below.
    const text = readFileSync(join(SRC, module), 'utf8');
    const names = [...new Set([...namedExports(text), ...bracedExports(text)])];
    const sources = nonTestSources();
    const unnamed = names.filter((name) => {
      const naming = sources.filter(({ file, text: body }) => {
        if (file.endsWith(module)) return false;
        return new RegExp(`\\b${name}\\b`).test(body);
      });
      if (naming.length > 0) return false;
      // Only a per-symbol exemption excuses a symbol here. A `*` entry covers the
      // module, and the module-wide entries are separately restricted below.
      return EXEMPT_EXPORTS[`${module}::${name}`] === undefined;
    });
    expect(
      unnamed,
      `${module} exports ${unnamed.join(', ')}, which no file outside test/ names. ` +
        `Either give each a consumer, delete it, or add '${module}::<name>' to ` +
        `EXEMPT_EXPORTS with a reason.`,
    ).toEqual([]);
  });
});

describe('an exemption is narrower than the argument for it', () => {
  it('carries a reason for every entry', () => {
    for (const [key, reason] of Object.entries(EXEMPT_EXPORTS)) {
      expect(reason.length, `${key} is exempted without a reason`).toBeGreaterThan(30);
      expect(key, `${key} is not a module::symbol key`).toMatch(/^[\w/.+-]+::(\*|[\w$]+)$/);
    }
  });

  it('names a module that is in the enumerated list', () => {
    for (const key of Object.keys(EXEMPT_EXPORTS)) {
      expect(ENUMERATED_MODULES).toContain(key.split('::')[0]);
    }
  });

  it('names an export that exists, or is the deliberate wildcard', () => {
    // A stale exemption is worse than no exemption: it reads as an argued
    // position while covering nothing, and the symbol it was written about may
    // have been renamed away some time ago. The one wildcard form is allowed
    // here and constrained by the next test.
    //
    // **This assertion was wrong on its first run and the gate caught it.**
    // Checking `names` -- the runtime declarations -- against a type-only
    // exemption made `ir/types.ts::SignalKind` red for an export that *does*
    // exist, just not as a value. Two exemptions are admissible in this file and
    // they are checked against different declarations, so the check has to know
    // which kind it is looking at. A symbol that is neither is still red.
    for (const key of Object.keys(EXEMPT_EXPORTS)) {
      const [module, symbol] = key.split('::');
      if (symbol === '*') continue;
      const text = readFileSync(join(SRC, module), 'utf8');
      const declarations = new Set([
        ...namedExports(text),
        ...bracedExports(text),
        ...typeExports(text),
      ]);
      expect(
        declarations,
        `${key} exempts an export ${module} does not declare, at runtime or as a type`,
      ).toContain(symbol);
    }
  });

  it('grants the module-wide wildcard only to a module with no runtime export', () => {
    // The check that keeps `*` from becoming the module-wide exemption again. A
    // wildcard is admissible for a module of pure types, where "no file names it"
    // is not evidence of anything. If such a module ever gains a real export, this
    // goes red and forces the exemption back down to individual symbols.
    //
    // **This check was blind on its first version, and the injection matrix is what
    // found it.** It read `namedExports(text)` -- `export function`/`const`/`class`
    // only -- and `index.ts` is 41 `export { … } from` statements with zero named
    // declarations, so the array was empty and the assertion passed no matter what
    // was declared. Row 3 of the matrix (grant `index.ts` a wildcard) stayed green
    // when it should have been red. That is finding 47 for the fourth time in this
    // file: an expectation that cannot see the thing it is supposed to measure.
    //
    // The repair is to ask the runtime question rather than the syntactic one. A
    // re-export is a runtime export, so the check now compares the module's whole
    // *declared surface* -- named declarations, inline `export { a, b }`, and
    // `export { x } from './y.js'` -- against its type-only declarations. A module
    // qualifies for `*` only when every symbol it publishes erases.
    for (const key of Object.keys(EXEMPT_EXPORTS)) {
      const [module, symbol] = key.split('::');
      if (symbol !== '*') continue;
      const text = readFileSync(join(SRC, module), 'utf8');
      const runtime = new Set([...namedExports(text), ...bracedExports(text)]);
      const types = new Set(typeExports(text));
      const survived = [...runtime].filter((n) => !types.has(n));
      expect(
        survived,
        `${module} publishes ${survived.join(', ')} at runtime, so a module-wide ` +
          `exemption is too broad. Exempt those symbols individually, or give them ` +
          `a consumer.`,
      ).toEqual([]);
    }
  });

  it('exempts only modules that exist', () => {
    const present = new Set(allSourceModules());
    expect(Object.keys(EXEMPT_EXPORTS).filter((k) => !present.has(k.split('::')[0]))).toEqual([]);
  });
});

describe('a module with no importer would be dead code the table certified', () => {
  it.each(allSourceModules().filter((m) => m !== 'index.ts' && m !== 'coverage.ts'))(
    '%s is imported by at least one other module',
    (module) => {
      // Every exemption in the previous version of this file said "reached through
      // X". This checks the part that is still checkable after the exemptions are
      // gone: a module that nothing imports at all is dead, regardless of whether
      // its exports happen to be named. That is a different failure from the one
      // `namedExports` finds, and the two do not imply each other -- a dead module
      // can have its symbols mentioned in a comment, and a live module can export
      // an unused helper.
      //
      // `index.ts` is excluded because it is the package entry point: nothing
      // inside `src/` imports it, and `package.json` names it instead.
      // `coverage.ts` is excluded because it is the tsup entry point for the
      // coverage subpath export, and the same argument applies.
      //
      // The match is by bare specifier rather than by resolved path. My first
      // version compared `'./llm/openai-compat.js'` against the importer's text
      // and went red on a module that is imported twice -- because `file` is
      // package-relative (`src/llm/deepseek.ts`), so the specifier a sibling
      // actually writes is `'./openai-compat.js'`. Resolving paths would need a
      // second implementation of Node's resolution rules to be correct, and a
      // wrong one would fail open. A bare specifier cannot be wrong about the
      // thing being asked, which is whether the name appears in an import.
      const base = module.replace(/\.ts$/, '').split('/').pop() as string;
      const importers = nonTestSources().filter(({ file, text }) => {
        if (file.endsWith(module)) return false;
        return new RegExp(`from\\s+['"][^'"]*\\b${base}\\.js['"]`).test(text);
      });
      expect(
        importers.length,
        `${module} is enumerated but nothing imports it. Either it is dead code, ` +
          `or the comparison is wrong about the specifier a sibling writes.`,
      ).toBeGreaterThan(0);
    },
  );
});

describe('the gate can actually fail', () => {
  it('reports an export that nothing names', () => {
    // Positive control: the detector, pointed at a name that is deliberately
    // absent from the tree, must say so. Without this, a scan that matched
    // everything would look identical to a scan that found nothing wrong.
    const ghost = 'assembleIrBundleButTypoed';
    const naming = nonTestSources().filter(({ text }) =>
      new RegExp(`\\b${ghost}\\b`).test(text),
    );
    expect(naming).toHaveLength(0);
  });

  it('finds a name that is present, so an empty result is not the detector failing', () => {
    // Negative control, paired with the one above: the same mechanism, pointed
    // at a name known to be there, must find it. Together the two say the
    // detector discriminates rather than always answering the same way.
    const naming = nonTestSources().filter(({ text }) =>
      new RegExp(`\\bIR_VERSION\\b`).test(text),
    );
    expect(naming.length).toBeGreaterThan(0);
  });
});

/**
 * What this list does *not* claim, measured rather than assumed.
 *
 * `docs/progress.md`'s Open list carried this entry: *"the enumeration asserts
 * that a name is mentioned rather than called"* — read as "the list says 506
 * exports are tested, and it only checks that the names appear". The first half
 * of that is a claim the list never made; the second half is a measurement
 * nobody had taken. This block takes it.
 *
 * Measured on the day it was written: **61 of 506** names in `TESTED` are not
 * named by any test file. The obvious repair — require each name to be imported
 * by a test — is **wrong**, and the reason is worth recording because it is this
 * repository's oldest mistake in a new place. Of those 61, several are perfectly
 * well tested through a caller: `readOpenRcaGroundTruth` is called by
 * `score/official.ts`, `getUnitDef` by `convertUnit`, the four CSV builders by
 * `scripts/format-spec.mjs`, and `isVocabularyMember` by a gate. A name-level
 * rule would have produced 61 findings, most of them false, and the predictable
 * repair would have been an exemption table with 61 rows.
 *
 * The question "is this export executed" is already answered, by an instrument
 * that measures execution rather than names: the coverage gate runs the real
 * suite and requires **100% function coverage**. So the two claims divide the
 * work — this list says the export *exists and is listed*, the coverage gate
 * says it *runs* — and the division is only sound while that threshold is what
 * it says. Which is what the first test below pins.
 */
/**
 * The budget this suite's own tests run under.
 *
 * Measured: the slowest case here takes **1 049 ms**, past the floor at which
 * `check-test-budgets` stops letting vitest's 5 000 ms default decide a verdict -- the file
 * grew a case this round and crossed the line with it. 4 000 ms is 3.8 times the reading.
 */
const SUITE_BUDGET_MS = 4_000;

describe('the claim this list makes, and the instrument that makes the other one', { timeout: SUITE_BUDGET_MS }, () => {
  it('leaves execution to a gate that requires every function to run', () => {
    // The precondition. If `functions` is ever lowered, "every export is
    // executed" stops being true for the whole surface at once, and this list
    // would go on reading as if it were -- so the coupling is asserted here
    // instead of being described in a comment somewhere else.
    const config = readFileSync(join(PACKAGE_ROOT, 'vitest.config.ts'), 'utf8');
    const functions = /functions:\s*(\d+)/.exec(config);
    expect(functions, 'the core vitest config must state a function threshold').not.toBeNull();
    expect(Number(functions?.[1])).toBe(100);
  });

  it('does not claim that every name it lists is named by a test', () => {
    // The measurement, taken live rather than quoted, and it must stay
    // non-zero: if it ever reaches zero the two criteria collapse into one, the
    // paragraph above becomes false, and this test says so instead of leaving a
    // sentence to rot.
    const self = join(HERE, 'export-surface-enumerated.test.ts');
    const corpus = ALL_TS.filter((f) => f.includes('/test/') && f !== self)
      .map((f) => readFileSync(f, 'utf8'))
      .join('\n');
    const notNamed = TESTED.filter((name) => !new RegExp(`\\b${name}\\b`).test(corpus));
    expect(notNamed.length, 'the two criteria have become the same criterion').toBeGreaterThan(0);
  });
});
