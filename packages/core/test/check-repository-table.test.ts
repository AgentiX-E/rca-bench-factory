import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, describe, expect, it } from 'vitest';

/**
 * The `## Repository` table has a reader, and the reader can fail.
 *
 * ## The defect
 *
 * The table publishes eight measurements of this repository -- commits, packages, source
 * files and lines, test files, lines and counts, tracked files -- and until v3.80 nothing
 * read any of them. Measured against the tree: `95` commits for 530, `45` source files for
 * 97, `2341` tests for 6,246. Every row wrong, in a document whose first principle is that
 * a claim is only accepted when something produced it, and the reason is structural: a
 * current-state table with no reader is right exactly once.
 *
 * ## What this file has to prove, and it is not "the shipped table passes"
 *
 * A gate whose only test is the shipped tree is a gate that goes green because nothing was
 * checked -- the shape `docs/acceptance.md` records for five gates before the mutation
 * battery existed. So the battery below builds a **repository of five files** in `tmpdir()`,
 * commits it, and drives the guard against that: every rule is exercised by a tree small
 * enough to state in full, and every failure is a message rather than an exit code.
 *
 * The five-file tree is also the point of `--root` and `--doc`. A guard that could only be
 * pointed at the repository it lives in can only ever be tested by editing that
 * repository, which is how a corpus ends up with gates that no test can make red.
 */
export const DRIVES = ['scripts/check-repository-table.mjs'];

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const SCRIPT = resolve(ROOT, 'scripts', 'check-repository-table.mjs');

const scratch = mkdtempSync(join(tmpdir(), 'rca-repository-table-'));
afterAll(() => rmSync(scratch, { recursive: true, force: true }));

const IDENTITY = {
  GIT_AUTHOR_NAME: 'Lambertyan',
  GIT_AUTHOR_EMAIL: 'lambertyan@users.noreply.github.com',
  GIT_COMMITTER_NAME: 'Lambertyan',
  GIT_COMMITTER_EMAIL: 'lambertyan@users.noreply.github.com',
};

interface Fixture {
  readonly root: string;
  /** The short revision the fixture was committed at: what a `Commits` row has to name. */
  readonly rev: string;
  readonly doc: string;
  readonly snapshot: string;
}

/**
 * A repository the guard can be driven against, with every row derivable from it.
 *
 * Deliberately not a copy of this tree: a copy would make every assertion here a number
 * that changes whenever the real repository does, and the battery would then be about the
 * tree's size rather than about the guard's rules.
 */
function makeTree(name: string, overrides: { table?: (rev: string) => string; counts?: unknown } = {}): Fixture {
  const root = join(scratch, name);
  mkdirSync(join(root, 'packages/core/src'), { recursive: true });
  mkdirSync(join(root, 'packages/core/test'), { recursive: true });
  mkdirSync(join(root, 'packages/cli/src'), { recursive: true });
  mkdirSync(join(root, 'packages/cli/test'), { recursive: true });
  mkdirSync(join(root, 'golden-master'), { recursive: true });
  mkdirSync(join(root, 'docs'), { recursive: true });

  writeFileSync(join(root, 'packages/core/package.json'), JSON.stringify({ name: '@agentix-e/rca-bench-factory-core' }));
  writeFileSync(join(root, 'packages/cli/package.json'), JSON.stringify({ name: '@agentix-e/rca-bench-factory-cli' }));
  // Three lines in one source file and two in the other, so `Source lines` is a sum that a
  // row can get wrong by taking one file instead of both.
  writeFileSync(join(root, 'packages/core/src/a.ts'), 'export const a = 1;\nexport const b = 2;\nexport const c = 3;\n');
  writeFileSync(join(root, 'packages/cli/src/b.ts'), 'export const d = 4;\nexport const e = 5;\n');
  // Five lines of test in one file and four in the other; the *tests* count comes from the
  // snapshot rather than from the file, which is the second account compared below.
  writeFileSync(
    join(root, 'packages/core/test/a.test.ts'),
    "it('one', () => {});\nit('two', () => {});\nit('three', () => {});\n// padding\n// padding\n",
  );
  writeFileSync(join(root, 'packages/cli/test/b.test.ts'), "it('one', () => {});\n// padding\n// padding\n// padding\n");

  // The document is written before the commit as well as after it, and that ordering is
  // the fix to this fixture rather than tidiness: it used to be created after the commit,
  // so it was an *untracked* file every time, and `| Tracked files | 7 |` counted a tree
  // the commit did not contain. The guard now refuses to derive over an untracked file, so
  // the fixture has to be the shape a real round is in -- document tracked, table rewritten
  // afterwards -- and the count below is 8 because the document is one of the eight.
  const doc = join(root, 'docs/progress.md');
  writeFileSync(doc, '# Progress\n\nPlaceholder; the table is written after the commit.\n');

  const snapshot = join(root, 'golden-master/doc-counts.json');
  writeFileSync(
    snapshot,
    `${JSON.stringify(overrides.counts ?? { core: { files: 1, tests: 7 }, cli: { files: 1, tests: 3 } }, null, 2)}\n`,
  );

  for (const args of [
    ['init', '-q', '-b', 'main'],
    ['add', '-A'],
    ['commit', '-q', '-m', 'fixture'],
  ]) {
    const done = spawnSync('git', ['-C', root, ...args], { encoding: 'utf8', env: { ...process.env, ...IDENTITY } });
    expect(done.status, `git ${args.join(' ')}: ${done.stderr}`).toBe(0);
  }
  const rev = spawnSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).stdout.trim();

  writeFileSync(doc, `# Progress\n\nIntro.\n\n${(overrides.table ?? defaultTable)(rev)}\n\n## Next section\n\nText.\n`);
  return { root, rev, doc, snapshot };
}

/** The table a correct guard should accept, derived by hand from the fixture above. */
function defaultTable(rev: string): string {
  return [
    '## Repository',
    '',
    '| Metric | Value |',
    '| --- | --- |',
    `| Commits (at \`${rev}\`) | 1 |`,
    '| Packages | `@agentix-e/rca-bench-factory-cli`, `@agentix-e/rca-bench-factory-core` |',
    '| Source files | 2 |',
    '| Source lines | 5 |',
    '| Test files | 1 core + 1 cli |',
    '| Test lines | 5 core + 4 cli |',
    '| Tests | 7 core + 3 cli |',
    '| Tracked files | 8 |',
  ].join('\n');
}

interface Run {
  readonly status: number;
  readonly out: string;
  readonly err: string;
}

function run(fixture: Fixture, ...flags: string[]): Run {
  const done = spawnSync(process.execPath, [SCRIPT, '--root', fixture.root, '--doc', fixture.doc, ...flags], {
    encoding: 'utf8',
  });
  return { status: done.status ?? -1, out: done.stdout, err: done.stderr };
}

/** Rewrite the fixture's table and return what the guard says about it. */
function withTable(fixture: Fixture, table: string): Run {
  writeFileSync(fixture.doc, `# Progress\n\nIntro.\n\n${table}\n\n## Next section\n\nText.\n`);
  return run(fixture);
}

describe('scripts/check-repository-table.mjs · the table is derived, not typed', () => {
  it('accepts a tree whose table says what the tree says', () => {
    const fixture = makeTree('accepts');
    const accepted = run(fixture);

    expect(accepted.err).toBe('');
    expect(accepted.status).toBe(0);
    // The verdict names every row it derived. A guard that printed only "OK" would leave a
    // reader unable to tell eight derivations from eight skips.
    expect(accepted.out).toContain('8 row(s)');
    expect(accepted.out).toContain('Source lines = 5');
    expect(accepted.out).toContain('Tests = 7 core + 3 cli');
  });

  it('refuses a value that drifted, and says both numbers', () => {
    // The defect in one assertion: `2341` tests against 6,246 is this failure with the
    // right-hand side never read. The message has to carry both, because a reader who is
    // told only "stale" cannot tell a changed tree from a typo.
    const fixture = makeTree('drifted');
    const rejected = withTable(fixture, defaultTable(fixture.rev).replace('| Source lines | 5 |', '| Source lines | 4 |'));

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain("says '4' for Source lines; the tree says '5'");
    expect(rejected.err).toContain('check-repository-table: FAILED');
  });

  it('refuses a label it cannot derive, instead of skipping it', () => {
    // A skipped row is the original defect wearing a new name: a number in the document
    // that nothing computes. The vocabulary is closed for that reason.
    const fixture = makeTree('unknown-label');
    const rejected = withTable(fixture, `${defaultTable(fixture.rev)}\n| Stars | 12 |`);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain("publishes 'Stars', which names no derivation this guard performs");
  });

  it('refuses a table that lost a row', () => {
    const fixture = makeTree('missing-row');
    const table = defaultTable(fixture.rev)
      .split('\n')
      .filter((line) => !line.startsWith('| Test lines |'))
      .join('\n');
    const rejected = withTable(fixture, table);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain("publishes no 'Test lines' row");
  });

  it('refuses a Commits row that names no revision', () => {
    // The row that cannot be current. Without a revision it is the silent number this
    // guard exists to remove, and `95` for 530 is what that looks like after a hundred
    // rounds of nobody reading it.
    const fixture = makeTree('undated-commits');
    const rejected = withTable(
      fixture,
      defaultTable(fixture.rev).replace(`| Commits (at \`${fixture.rev}\`) | 1 |`, '| Commits | 1 |'),
    );

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain("publishes 'Commits', which names no derivation");
  });

  it('refuses a revision that does not resolve, as a refusal and not a count of zero', () => {
    const fixture = makeTree('bad-revision');
    const rejected = withTable(
      fixture,
      defaultTable(fixture.rev).replace(`Commits (at \`${fixture.rev}\`)`, 'Commits (at `deadbeef`)'),
    );

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('the revision `deadbeef` does not resolve to a commit');
  });

  it('refuses a test-file count the runner and the glob disagree about', () => {
    // Two accounts of one set. The snapshot says the suite ran two core test files and the
    // tree holds one; taking either side silently would publish a repository that is not
    // the repository, which is what a glob that stopped matching looks like.
    const fixture = makeTree('glob-disagrees', { counts: { core: { files: 2, tests: 7 }, cli: { files: 1, tests: 3 } } });
    const rejected = run(fixture);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('packages/core/test holds 1 test file(s) and the suite reported 2');
  });

  it('refuses a document it cannot read rather than reporting every row as wrong', () => {
    const fixture = makeTree('no-document');
    const missing = { ...fixture, doc: join(fixture.root, 'docs', 'absent.md') };
    const rejected = run(missing);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('there is no document at');
    expect(rejected.err).not.toContain('says');
  });

  it('rewrites only the value cells, and only when they are wrong', () => {
    // `--write` is the repair, and the two things that can go wrong with a repair tool are
    // both asserted: it must not touch anything but the cells (a rewriter that reformats the
    // document makes every later diff unreadable), and it must be idempotent (a second run
    // that writes again is a run whose output depends on the first).
    const fixture = makeTree('write');
    const stale = defaultTable(fixture.rev)
      .replace('| Source lines | 5 |', '| Source lines | 999 |')
      .replace('| Tracked files | 8 |', '| Tracked files | 6 |');
    withTable(fixture, stale);

    const repaired = run(fixture, '--write');
    expect(repaired.status).toBe(0);
    const written = readFileSync(fixture.doc, 'utf8');
    // Everything outside the two cells is byte-identical, including the prose around it.
    expect(written).toContain('# Progress\n\nIntro.\n\n## Repository');
    expect(written).toContain('\n\n## Next section\n\nText.\n');
    expect(written).toContain('| Source lines | 5 |');
    expect(written).toContain('| Tracked files | 8 |');

    const again = run(fixture, '--write');
    expect(again.status).toBe(0);
    expect(readFileSync(fixture.doc, 'utf8')).toBe(written);
  });
});

describe('scripts/check-repository-table.mjs · the refusals inside the derivation', () => {
  it('refuses a suite measurement that carries no scope for a row it must derive', () => {
    // The snapshot is an input, and a missing scope is not a zero: a `Tests` row computed
    // from a scope the file does not carry would publish `7 core + 0 cli` for a package
    // whose tests were never counted -- the same defect as a count read from a stale table,
    // one layer in.
    const fixture = makeTree('no-scope', { counts: { core: { files: 1, tests: 7 } } });
    const rejected = run(fixture);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain("carries no 'cli' scope");
  });

  it('refuses to rewrite a document with no table to rewrite', () => {
    // `--write` on a document whose heading is gone must not create the table: the guard
    // knows eight rows and not what they were for, and a tool that invented them would make
    // a deleted section look like a section somebody re-derived.
    const fixture = makeTree('write-no-table');
    writeFileSync(fixture.doc, '# Progress\n\nNo table here.\n');
    const rejected = run(fixture, '--write');

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain(`has no '## Repository' heading`);
    expect(readFileSync(fixture.doc, 'utf8')).toBe('# Progress\n\nNo table here.\n');
  });

  it('stops before writing when a row it must rewrite cannot be derived', () => {
    // The rewrite derives every cell, so it meets the same unresolvable revision the check
    // does -- and it has to stop **before** it writes, rather than write the other seven and
    // leave the eighth as it was, which is a half-repaired table that reads as a repaired one.
    //
    // This test used to assert that the label was still there, and that assertion holds for a
    // rewrite that wrote `[object Object]` into the cell: deleting the `throw` below this
    // script's `rewrite` left all twelve tests green, because the guard still exited 1 (its
    // re-read then finds the same unresolvable revision) and still named it. What it did not
    // notice was the damage. The property is byte equality with what was there before, which
    // is the only form of "it did not write" a reader can act on.
    const fixture = makeTree('write-bad-revision');
    const table = defaultTable(fixture.rev).replace(`Commits (at \`${fixture.rev}\`)`, 'Commits (at `deadbeef`)');
    withTable(fixture, table);
    const before = readFileSync(fixture.doc, 'utf8');
    const rejected = run(fixture, '--write');

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('the revision `deadbeef` does not resolve to a commit');
    expect(readFileSync(fixture.doc, 'utf8')).toBe(before);
  });

  it('refuses to publish counts for a tree with a file the index does not hold', () => {
    // The fifth way a rewrite goes wrong, and the only one that is not about the document or
    // a cell: the **measurement** is taken from `git ls-files`, so a file that exists and is
    // not staged is a file the rows do not count. Measured at v3.83: a round added one test
    // file, ran `--write` before `git add`, published `Tracked files 638`, committed, and the
    // next check read `639`. The number was wrong the moment it was written and nothing could
    // have caught it, because the contradiction arrived one mode later.
    //
    // The assertion is deliberately both-sided: the refusal names the file, and the document
    // is byte-identical afterwards -- a refusal that wrote the other seven cells first would
    // be the same half-repair the test above exists for.
    const fixture = makeTree('write-untracked');
    withTable(fixture, defaultTable(fixture.rev).replace('| Tracked files | 8 |', '| Tracked files | 6 |'));
    const before = readFileSync(fixture.doc, 'utf8');
    // A file that is not a test and not a source file: it moves exactly one row, so the
    // second half of this test measures the refusal's exit rather than four derivations at
    // once -- and staging a *test* file would also make the guard's glob disagree with the
    // suite's own count, which is a different refusal.
    writeFileSync(join(fixture.root, 'notes.md'), 'A file the round has not staged yet.\n');

    const rejected = run(fixture, '--write');
    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('1 file(s) exist and are not tracked (first: notes.md)');
    expect(rejected.err).toContain('stage them first');
    expect(readFileSync(fixture.doc, 'utf8')).toBe(before);

    // And the way out of the refusal is the one the sentence names: stage it, and the same
    // command publishes a count that includes the file.
    const staged = spawnSync('git', ['-C', fixture.root, 'add', '-A'], { encoding: 'utf8' });
    expect(staged.status, staged.stderr).toBe(0);
    const accepted = run(fixture, '--write');
    expect(accepted.status).toBe(0);
    expect(readFileSync(fixture.doc, 'utf8')).toContain('| Tracked files | 9 |');
  });

  it('refuses to judge a tree whose index and filesystem describe different trees', () => {
    // The refusal above lived inside `--write`, and the mode that *judges* could not see the
    // same discrepancy. Measured at v3.151: a round added `docs/progress/volume-21.md`,
    // published `Tracked files 680` while the file was untracked, and `docs:check` exited 0
    // -- because `Tracked files` is cut from the index (680) and the file was not in it.
    // `git add -A` then made the same command say `the tree says '681'`, and CI, which checks
    // out a tree where nothing can be untracked, failed on the line the local gate had just
    // blessed. The two modes read one table; they have to refuse one tree.
    const fixture = makeTree('check-untracked');
    withTable(fixture, defaultTable(fixture.rev));
    expect(run(fixture).status).toBe(0);

    writeFileSync(join(fixture.root, 'notes.md'), 'A file the round has not staged yet.\n');
    const before = readFileSync(fixture.doc, 'utf8');
    const rejected = run(fixture);

    expect(rejected.status).toBe(1);
    expect(rejected.err).toContain('1 file(s) exist and are not tracked (first: notes.md)');
    // The sentence has to say *which* rows disagree. "Two trees" is the claim; the row names
    // are what a reader can go and check, and without them the refusal reads as a scratch-file
    // complaint rather than as "this table would be about two different populations".
    expect(rejected.err).toContain('`Tracked files` would count the index');
    expect(rejected.err).toContain('`Test files` count the worktree');
    expect(rejected.err).toContain('stage them first');
    expect(readFileSync(fixture.doc, 'utf8')).toBe(before);
  });

  it('names the number once the file is staged, instead of refusing', () => {
    // The other side of the same boundary: staging the file does not silence the guard, it
    // moves it onto the number. A refusal that persisted would be a guard that cannot be
    // satisfied, and a guard that went quietly green would be the defect above with an extra
    // step. So the assertion is that the message *changes kind* -- refusal, then drift.
    const fixture = makeTree('check-untracked-staged');
    withTable(fixture, defaultTable(fixture.rev));
    writeFileSync(join(fixture.root, 'notes.md'), 'A file the round has not staged yet.\n');
    expect(run(fixture).err).toContain('exist and are not tracked');

    const staged = spawnSync('git', ['-C', fixture.root, 'add', '-A'], { encoding: 'utf8' });
    expect(staged.status, staged.stderr).toBe(0);
    const judged = run(fixture);

    expect(judged.err).not.toContain('exist and are not tracked');
    expect(judged.err).toContain("says '8' for Tracked files; the tree says '9'");

    const repaired = run(fixture, '--write');
    expect(repaired.status).toBe(0);
    expect(readFileSync(fixture.doc, 'utf8')).toContain('| Tracked files | 9 |');
  });
});
