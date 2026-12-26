#!/usr/bin/env python3
"""
Injection battery for the five gate tests added in this round.

The round's claim is that five gate scripts which were previously "covered by CI
running them against the real tree" are now covered by tests that force them to
*fail*. That claim is worth exactly as much as the tests' sensitivity to the
gates they name, so it is measured rather than asserted.

Every injection here is a mutation of a **gate script**, and the requirement is
that the gate's own test file goes red. The distinction from the batteries beside
this one matters: those mutate a *probe* and read a number it reports, because
the probe is what publishes a figure. These mutate a *gate* and read the exit
status of a test run, because what is in question is whether the test would
notice the guard being removed.

Three outcomes, the same vocabulary the other batteries use:

  - CAUGHT    the mutation made the named test file fail. The test is load-bearing.
  - SURVIVED  the mutation left the file green. The test does not actually test
              that guard, whatever its name says.
  - INERT     the anchor did not match, so nothing was mutated. A mutation that
              never applied is not evidence of anything, and reporting it as
              SURVIVED would be a false reading of the kind findings 68 and 74
              both describe.

A fourth outcome is reported but is not a verdict about a guard:

  - TIMEOUT   the test run exceeded `PER_INJECTION_TIMEOUT_S`, so nothing was
              decided. It is kept separate from SURVIVED because the two call for
              opposite repairs -- one says "write a test", the other says "the
              machine is slower than the one this was written on" -- and a
              battery that prints one word for both is the defect this repository
              has now paid for three times (Pass 5 twice, finding 84 once).

## Why one mutation per guard, and not more

Each entry names the *specific* assertion the mutation is expected to break, and
the run reports which tests failed rather than only whether any did. That is a
deliberate narrowing: the earlier batteries in this repository learned that a
requirement phrased as "some test fails" is satisfied by a test that happens to
be failing for an unrelated reason, and the run below therefore prints the failing
test names so a reader can check the named assertion is among them.

## Why the mutations are written as anchored replacements

`rename()` asserts the anchor was present before replacing. A mutation expressed
as a regex over the whole file would silently become a no-op after an unrelated
refactor, and a no-op is indistinguishable from a survivor unless the battery
refuses to accept it -- which is exactly what INERT is for.

Run: python3 scripts/injection/gate-tests-battery.py
Exit: 0 all caught, 1 otherwise
"""

from __future__ import annotations

import json
import os
import pathlib
import re
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from typing import Callable

sys.path.insert(0, str(Path(__file__).resolve().parent))
import _witnesses as W  # noqa: E402  (the shared attribution table)

REPO = Path(__file__).resolve().parents[2]

# The vitest binary, resolved from the repository's own install. The battery
# drives vitest rather than a test runner of its own so that the assertions are
# exercised exactly as CI exercises them.
VITEST = ["pnpm", "exec", "vitest", "run", "--root", "packages/core"]

# How long a single injection's test run may take before the battery calls it
# rather than waiting forever.
#
# Without a bound, a run that hangs is indistinguishable from a run that is
# merely slow: both end in a killed step and a bare exit code, and the reader
# cannot tell which injection did it or whether the guard was even reached.
# That is the same failure this battery was written to stop inflicting on the
# gates -- an unreadable verdict that means opposite things depending on a cause
# nobody recorded.
#
# 120s is ~15x the slowest test file here (`check-cli-reference.test.ts` at ~7s,
# which spawns the real CLI as a subprocess five times). The margin is
# deliberate: this bound is not a performance assertion, and a runner slower
# than the author's machine must not be turned into a red battery by it. A
# timeout therefore reports itself as TIMEOUT, separately from SURVIVED, so the
# two can never be read as each other.
PER_INJECTION_TIMEOUT_S = 120

# How long the runner's own `--version` query may take.
#
# It answers in 0.3s. The bound exists because the first version of this probe
# did not have one and did not ask for a version either -- it ran the whole core
# suite (see `assert_vitest_is_callable`), so "the runner is slow to answer"
# and "the runner is misinvoked" were the same silent minute.
PREFLIGHT_TIMEOUT_S = 30


def rename(text: str, old: str, new: str) -> str:
    """One anchored replacement, asserting the anchor was actually present."""
    if old not in text:
        raise AssertionError(f"anchor not found: {old[:70]!r}")
    return text.replace(old, new, 1)


# ---------------------------------------------------------------------------
# The aim: the test that noticed, so an injection pays for one test and not a file
# ---------------------------------------------------------------------------
#
# ## The price of an injection, which is not the price of its guard
#
# Every row above runs *the whole test file* its gate is tested by, so the cost of
# proving one guard is its neighbours' runtime. Measured on this tree at v3.159, one
# process at a time, in the order the table lists them:
#
# | file | injections | whole file | charged |
# | --- | --- | --- | --- |
# | `check-cli-reference.test.ts` | 5 | 23.9 s | **119.5 s** |
# | `gen-examples.test.ts` | 10 | 4.4 s | 43.5 s |
# | `check-official-roundtrip.test.ts` | 3 | 11.3 s | 33.9 s |
# | `build-example-bundle.test.ts` | 5 | 3.5 s | 17.6 s |
# | ... 14 more | 43 | <= 2.8 s | 49.5 s |
#
# 264 s of child time for 66 injections, of which the first row alone is **45%** --
# and it is 45% because ten tests each spawn the real CLI, so five injections pay for
# eight tests each that are not theirs. The sites battery had the same shape until
# v3.158 and paid it the same way: the report names the test that failed, the table
# records it, and the next run is aimed at that one test with `--testNamePattern`.
#
# ## What the aim may and may not do
#
# It may make an injection cheaper. It may **not** make a verdict truer, and the two
# directions are not symmetric:
#
#   - an aimed run that goes red with the declared witnesses among the failures is the
#     same evidence the whole file would have given -- those tests depend on the guard;
#   - an aimed run that stays green is evidence of **nothing**, because the tests the
#     aim skipped were never run. It is measured again against the whole file, and the
#     whole run decides;
#   - an aimed run that goes red on some other test is reported the same way: the aim
#     matched something, the run failed, and neither fact says the guard is pinned.
#
# A witness that has stopped existing looks exactly like a battery that got slower, so
# the run counts the aims that held and the aims that missed and prints both. Measured
# above: aiming at one test of `check-cli-reference.test.ts` costs ~2.9 s against
# 23.9 s for the file.
WITNESSES_PATH = REPO / "golden-master" / "gate-witnesses.json"


def escape_pattern(name: str) -> str:
    """A test title as a regular expression that matches that title and nothing else.

    `--testNamePattern` is a **regular expression**. A title passed through unescaped
    is a pattern: `a bound's margin (v3.157)` would open a group and match a family of
    names, and a name holding `*` or `+` would match tests that were never its own. The
    aim is a device for measuring one injection cheaply, and a filter that quietly
    widens is the one failure mode it must not have -- the run would go red on a test
    that has nothing to do with the guard and be credited for it.
    """
    return re.sub(r"([.*+?^${}()|\[\]\\])", r"\\\1", name)


def aim_pattern(tests: "list[str]") -> str:
    """One `-t` pattern that runs exactly the tests a row's witness names.

    An alternation, because a row whose mutation breaks two tests declares two
    witnesses and both have to run: aiming at one of them would leave the other
    missing from the failures, and `attribute` would read a real catch as
    `UNATTRIBUTED` -- a false verdict manufactured by the cost device.

    ## Two spellings of one name, and the one `-t` reads

    The runner prints a failed test as `suite > suite > title` (`getTestName` joins the
    enclosing suites with ` > `, which the reporter dims), and `-t` matches
    `getTaskFullName`, which joins the same segments with a **space**. Those are two
    different strings for the same test, and only one of them can be aimed at.

    Measured on this tree (v3.160, `check-readme-sample.test.ts`):

    | pattern | result |
    | --- | --- |
    | `… · what it asserts about a good sample > executes a sample block and reports it by number` | `1 skipped`, `9 skipped` |
    | `… · what it asserts about a good sample executes a sample block and reports it by number` | `1 passed | 8 skipped` |

    So the table records what the runner **prints** -- that is the string a reader
    greps the log for, and the string the reconciliation can hold to a test file -- and
    the aim converts it here. Every aim of the first table this battery wrote was this
    miss: **0 held, 65 missed (no_red 65)**, each row paying for an aimed run that
    collected nothing and then for its whole file.

    A title that itself contains ` > ` is mangled by this conversion, in which case the
    pattern matches nothing, the aimed run goes green, and the row falls back to its
    whole file -- the direction that costs a run and never a verdict. No title in this
    tree contains one.
    """
    return "|".join(escape_pattern(test.replace(" > ", " ")) for test in tests)


def read_aim_rows(path: "Path | None" = None) -> dict[str, list[str]]:
    """The tests each injection was aimed at last time, from the committed table.

    Titles rather than patterns, so that nothing downstream has to un-escape what this
    function's caller escaped: the reconciliation compares titles against a test file,
    and a round trip through a regular expression is a second place for a title holding
    a `|` to be split in two.

    Tolerant by design. A table this run cannot read costs the aim and not the
    measurement -- every row is then decided by its whole file, which is what the
    battery did before this round -- and that is the direction that leaves the verdict
    whole. A row whose recorded titles have been renamed away is caught by the run
    itself: the aimed run goes green having run nothing, and the row falls back.

    The path is a parameter read at call time rather than a default bound at
    definition time, so that the test which drives this battery can point it at a
    table of its own. A default argument is evaluated once, at import, and a test
    that patched the module constant would silently keep reading the committed file.
    """
    target = WITNESSES_PATH if path is None else path
    try:
        table = json.loads(target.read_text())
    except (OSError, ValueError):
        return {}
    rows = table.get("injections")
    if not isinstance(rows, dict):
        return {}
    read: dict[str, list[str]] = {}
    for name, row in rows.items():
        tests = row.get("tests") if isinstance(row, dict) else None
        if not isinstance(tests, list):
            continue
        named = [test for test in tests if isinstance(test, str) and test]
        if named:
            read[name] = named
    return read


def aim_problems(
    table: dict[str, list[str]],
    declared: "list[str]",
    files: dict[str, Path],
    survivors: tuple[str, ...],
    complete: bool = True,
) -> list[str]:
    """Reconcile the aim table against the injections it claims to describe.

    Three ways the table can be wrong, and all three are silent without this:

      - a key that names no injection -- a row renamed away leaves its witness behind,
        and nothing reads it;
      - an injection with no row at all -- the aim silently does not apply, and the
        battery is back to paying for whole files with no line saying so;
      - a recorded title that is not in the test file the row runs -- the aimed run
        matches nothing, goes green, and pays for a whole-file run to find out.

    The third is the only one a cheap check can catch, and it is the one that has
    already happened in this repository twice under different names (findings 154 and
    157): a title is compared as a string, and a renamed test is invisible until the
    verdict is wrong.

    `complete=False` is the run that is **writing** the table: the second way cannot be
    true of a table that does not exist yet, and demanding it would make `--witnesses`
    impossible to run at all. The other two apply to both, because a key for no
    injection and a title for no test are wrong in a table being written as well as in
    one being read.
    """
    problems: list[str] = []
    known = set(declared)
    for name in sorted(set(table) - known):
        problems.append(f"{name!r} has a witness row but is not an injection")
    if complete:
        required = [name for name in declared if name not in survivors]
        for name in required:
            if name not in table:
                problems.append(
                    f"{name!r} has no witness row, so its run pays for a whole file; "
                    "rebuild the table with --witnesses"
                )
    for name, titles in sorted(table.items()):
        path = files.get(name)
        if path is None or not path.exists():
            continue
        source = path.read_text()
        for title in titles:
            # The runner prints a test's **full** name -- the enclosing suites joined by
            # ` > ` -- and that is the string `-t` matches, so it is the string the table
            # records. The chain is never one string in the source (`describe('a · b')`
            # and `it('c')` are two), so only the last segment is compared here. A stale
            # *chain* is caught by the run rather than by this reader: the aim would match
            # nothing, go green, and the row falls back to its whole file as a counted
            # miss.
            #
            # Measured on this tree (v3.160): the first table recorded `full` names, and
            # comparing them whole reported **65 of 65** rows as holding a title no test
            # file contains -- a reader accusing every row of the table it had just been
            # given.
            tail = title.rsplit(">", 1)[-1].strip()
            if tail not in source:
                problems.append(f"{name}: {tail!r} is not a test title in {path.name}")
    return problems


def write_aim_table(
    path: Path,
    observed: "dict[str, list[str]]",
    timings: "dict[str, float]",
    note: str,
) -> None:
    """Write the aim table from a run that measured whole files.

    Written by `--witnesses` and by nothing else. A run that is itself aimed would
    record its own aim, so the table would never grow and a witness that had been
    renamed away could never be repaired: the run would aim at the stale title, fall
    back to the whole file, and write the stale title down again.
    """
    payload = {
        "note": note,
        "injections": {
            name: {"tests": tests, "wholeFileMs": round(timings.get(name, 0.0) * 1000)}
            for name, tests in observed.items()
        },
    }
    path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n")


def witness_titles(name: str, output: str) -> list[str]:
    """The fewest failing titles whose failures satisfy this row's declared witnesses.

    A mutation that removes a guard often breaks a *dozen* tests, because the guard is
    what every one of them depends on. Recording all twelve would aim the next run at
    twelve tests, and the aim exists to run as few as the verdict needs -- the verdict
    needs exactly one failing title per declared witness (`attribute` asks whether each
    witness is among the failures).

    Measured on this tree (v3.160, `README 1`): the whole-file run failed **12** tests,
    and its row declares **2** witnesses, so the aim runs 2.

    The fallback is the honest one: a witness no failing title contains cannot be
    reproduced by `-t`, and the row then records every failing title rather than a
    shorter list that could never come back attributed. It costs the aim and not the
    verdict -- the row falls back to its whole file, which decides it as it always did.
    """
    titles = named_tests(output)
    chosen: list[str] = []
    for witness in EXPECTATIONS.get(name, ()):
        match = next((title for title in titles if witness in title), None)
        if match is None:
            return titles
        if match not in chosen:
            chosen.append(match)
    return chosen or titles


def run_tests(test_file: str, aim: "str | None" = None) -> tuple[int, str, float]:
    """Run one test file, or the one test `aim` names, and report status, output and duration.

    No `check=True`: a non-zero status is the measurement. The output is captured
    so the failing test names can be reported, which is what distinguishes "the
    named assertion broke" from "something in the file broke".

    `pnpm` is resolved through the environment rather than by absolute path,
    because the repository is checked out at a different path on every machine.
    That makes the *absence* of `pnpm` a possible cause of a SURVIVED verdict
    that has nothing to do with the guard under test, so the symptom is detected
    once, up front, by `assert_vitest_is_callable` rather than being inferred
    from a battery full of survivors.

    The duration is returned rather than only used for a bound, because this
    battery spawns one vitest process per injection and that startup is ~95% of
    its total cost. A 107s local run became a 162s CI run on the same commit with
    the same verdicts, and the reason is process startup, not the assertions --
    so the cost is reported per injection instead of being left for a reader to
    infer from a wall clock nobody prints.

    `aim` is the `-t` pattern of the tests that noticed this injection last time, or
    `None` for the whole file. It rides as a flag rather than as a separate command so
    that the aimed run and the whole run differ in exactly one argument -- the claim
    that the aim changes only the price is then a fact about the argv, and the test
    that holds it reads the argv.
    """
    started = time.monotonic()
    proc = subprocess.run(
        [*VITEST, test_file, *([] if aim is None else ["-t", aim])],
        cwd=REPO,
        capture_output=True,
        text=True,
        timeout=PER_INJECTION_TIMEOUT_S,
    )
    return proc.returncode, proc.stdout + proc.stderr, time.monotonic() - started


def assert_vitest_is_callable() -> None:
    """Fail loudly if the test runner cannot be invoked at all.

    The distinction this preserves: a battery where every injection reports
    SURVIVED is unreadable, because "the guard is not guarded" and "the runner
    never started" produce the same verdict and mean opposite things. The
    repository has been bitten by the second once already -- `inject-stability.mjs`
    shipped with an absolute path that passed locally and threw on the runner
    before its first injection (finding 77). Checking the runner first turns that
    into one line instead of twenty-five misleading rows.

    ## Why the probe command is written out rather than derived from VITEST

    The first version of this function ran `[*VITEST, "--version"]`, which is

        pnpm exec vitest run --root packages/core --version

    and that is not a version query at all. `run --root packages/core` puts
    vitest into run mode and the trailing `--version` is accepted and ignored, so
    the probe **executed the entire core suite** -- 92 files, measured at 54s on
    the runner -- and returned its exit status. Two consequences, both measured:

      - `pnpm exec vitest --version` alone returns in 0.3s; the derived form was
        still running at 10.1s when this was bounded for the first time.
      - The probe had no `timeout=`, so on a runner that is slower still it is
        unbounded dead time *before the first injection*, which is the exact
        shape of the failure it was written to prevent.

    So the probe is spelled out, it is bounded, and a timeout is reported as a
    distinct outcome rather than left to hang. A preflight that silently spends a
    minute is not a preflight; it is a second copy of the problem.
    """
    try:
        probe = subprocess.run(
            ["pnpm", "exec", "vitest", "--version"],
            cwd=REPO,
            capture_output=True,
            text=True,
            timeout=PREFLIGHT_TIMEOUT_S,
        )
    except subprocess.TimeoutExpired:
        print("the test runner did not answer --version, so it cannot be used below")
        print(f"  command: pnpm exec vitest --version")
        print(f"  cwd:     {REPO}")
        print(f"  waited:  {PREFLIGHT_TIMEOUT_S}s")
        raise SystemExit(2)

    if probe.returncode != 0:
        print("the test runner is not callable, so no injection below would mean anything")
        print(f"  command: pnpm exec vitest --version")
        print(f"  cwd:     {REPO}")
        print(f"  exit:    {probe.returncode}")
        print(f"  stderr:  {probe.stderr.strip()[:400]}")
        raise SystemExit(2)


def assert_source_restored() -> int:
    """Every mutated file must be back to its original bytes.

    Restoring in a `finally` is not the same as *verifying* the restore, and the
    difference matters here more than usual: this battery writes to the gate
    scripts that later CI steps then execute. A run that left one mutated would
    make the following steps fail for a reason none of them could name. The other
    batteries in this repository print this check; this one asserts it, because
    its subject is a set of files the rest of the job depends on.
    """
    dirty = []
    for _, script, _, _, _ in INJECTIONS:
        path = REPO / script
        current = path.read_text()
        if current != ORIGINALS[script]:
            dirty.append(script)
    if dirty:
        print()
        print("the battery did not restore its own mutations:")
        for script in sorted(set(dirty)):
            print(f"  {script}")
        return 2
    print()
    print("source restored: every mutated gate is identical to its backup")
    return 0


LOCK_PATH = Path(tempfile.gettempdir()) / "rca-bench-factory-gate-tests-battery.lock"

# Where the run writes its verdicts, so they survive a CI job log that cannot be
# read from a development environment.
#
# This repository's CI log is not reachable here: `GET /actions/jobs/{id}/logs`
# redirects to a storage host the project's proxy blocks, which is finding 55.
# That made the one failing step impossible to diagnose from the outside -- the
# per-injection timings and the failing test names existed only in a log nobody
# could open. `actions/upload-artifact` *is* reachable through the REST API (the
# `official-data` workflow already ships one), so the report is written to a file
# the workflow can upload and the API can list.
#
# The path is derived from `REPO` rather than hard-coded, because the checkout
# differs on every machine and `check-no-absolute-paths.mjs` refuses a literal.
REPORT_PATH = REPO / "gate-tests-battery-report.json"


def write_report(results: list[tuple[str, str, list[str], float, dict[str, object]]], summary: dict[str, object]) -> None:
    """Write the verdicts to `REPORT_PATH` as JSON, on every exit path.

    Deliberately unconditional and exception-tolerant. A report that is only
    written when the battery passes is a report about the case that needs no
    explanation, and a report whose own write can fail the battery would make the
    diagnostic channel a new source of red. So a failure to write is reported to
    the console and otherwise ignored -- the exit code still carries the verdict,
    and the artifact is the thing that is *missing*, not the thing that lies.

    ## Why each row carries `collected` and `exit_status`

    The first CI run that could actually be read back said **0 caught, 24
    survived** -- every injection a survivor -- and the rows could not say which
    of the three causes it was, because the one distinguishing quantity was
    thrown away. `_diagnose` computes the collected test count and prints it, and
    the print goes to the job log, which is the channel that cannot be read. The
    report stored `[]` for every non-CAUGHT verdict, so a battery that was reading
    a *reader*'s file and a battery whose guards genuinely do not hold produced
    byte-identical reports.

    That is finding 85's "computed and never printed" one layer out: the value was
    computed, was printed, and the printing went somewhere nobody could read it.
    So the count is now a field. `collected == 0` means the runner started and
    found nothing, which says nothing about any guard; `collected > 0` with
    `exit_status == 0` means the tests ran and passed, which is a real survivor
    and a real finding. Those are opposite claims and the report now separates
    them without needing the log.
    """
    payload = {
        "injections": [
            {
                "name": name,
                "verdict": verdict,
                "tests": tests,
                "test_file": next(
                    (tf for n, _, tf, _, _ in INJECTIONS if n == name), None
                ),
                "elapsed_s": round(elapsed, 1),
                **detail,
            }
            for name, verdict, tests, elapsed, detail in results
        ],
        **summary,
    }
    try:
        REPORT_PATH.write_text(json.dumps(payload, indent=2) + "\n")
    except OSError as exc:
        print(f"could not write the report to {REPORT_PATH}: {exc}")


def acquire_exclusive_lock() -> int:
    """Refuse to run if another instance of this battery is already running.

    ## Why this exists

    This battery rewrites the shipped gate scripts, runs a test file against the
    mutated source, and restores the bytes it read at the top of the iteration.
    That is safe against everything except **a second copy of itself**. Two
    instances read the same `original`, and each writes it back over the other's
    mutation, so one run's restore lands on a baseline the other is still using.

    The symptom is not a crash. It is a *wrong verdict*: the run that had a gate
    mutated underneath it sees the other run's restoration and reports the guard
    as SURVIVED, and its own restore check then fails on files it did not leave
    dirty. Measured by running two copies three seconds apart:

        22 caught, 1 survived, 2 inert, 0 timed out, 1 redundant (expected)
        the battery did not restore its own mutations: ...
        RC=2

    The 1 survivor is a guard that is in fact caught. `SURVIVED` is the one
    verdict this repository must never manufacture, because it is read as "write
    a test" and sends the next reader to fix something that was never broken.

    ## Why a lock and not a per-run copy

    Copying the tree would remove the shared resource, and it would destroy the
    subject: this battery's claim is about the **shipped** gates, and a verdict
    about a copy is a verdict about the copy. The resource that genuinely must
    not be shared is the working tree while it is being rewritten, and the honest
    repair is to refuse the second run rather than let it corrupt the first.

    ## Why the OS temp directory, and why O_EXCL

    Placing the lock beside the gates would put a non-source file inside the tree
    that `check-no-absolute-paths.mjs` and the example-pack manifests both walk.
    `tempfile.gettempdir()` is portable, is where a per-machine mutual exclusion
    belongs, and is derived rather than hard-coded. `O_EXCL` makes the check and
    the creation a single atomic operation, which is the whole property: an
    `exists()` followed by a `write()` has a window between them that is exactly
    the window this function exists to close.

    A *stale* lock is possible -- a run killed with SIGKILL leaves the file
    behind, and the next run refuses forever. That is accepted deliberately and
    the refusal names the path, so the repair is one `rm`. The alternative, a
    staleness heuristic based on mtime or a PID that may have been recycled, can
    silently decide a *running* battery is dead and reintroduce the corruption;
    a loud refusal that costs one command is the safer failure for a check whose
    wrong answer is a fabricated SURVIVED.
    """
    try:
        fd = os.open(str(LOCK_PATH), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
    except FileExistsError:
        # A lock whose owner is gone is not a lock. The pid is written into the file
        # precisely so this question can be asked, and `_is_battery_process` asks it the
        # same way the journal does: a number is not an identity, because pids are reused.
        #
        # Without this, a run killed with SIGKILL blocks every later run -- and in CI that
        # is a retried job failing on a lock left by the job it is retrying. Measured in
        # this pass: a SIGKILLed run left `/tmp/rca-bench-factory-gate-tests-battery.lock`
        # holding its own pid, and the next run refused with exit 3.
        try:
            held = int(LOCK_PATH.read_text().strip() or "-1")
        except (OSError, ValueError):
            held = -1
        if not W._is_battery_process(held):
            print(f"taking over a lock left by pid {held}, which is gone")
            LOCK_PATH.unlink(missing_ok=True)
            fd = os.open(str(LOCK_PATH), os.O_CREAT | os.O_EXCL | os.O_WRONLY)
            os.write(fd, str(os.getpid()).encode())
            return fd
        print("another instance of this battery already holds")
        print(f"  lock: {LOCK_PATH}")
        print("  -- refusing rather than sharing the working tree. Two runs would")
        print("     each restore the other's mutation, which is how a caught guard")
        print("     gets reported as SURVIVED. If no run is active, remove the lock")
        print("     file and re-run.")
        raise SystemExit(3)
    os.write(fd, str(os.getpid()).encode())
    return fd


def verify_expectations(probe: bool = False, writing: bool = False) -> int:
    """Reconcile the witness table against the injections and the test files.

    Delegates to `_witnesses.verify_witness_table`, which is the same reconciliation
    the other three batteries run. The reader, the decision and the table check used
    to be four copies in four files; the last drift between them -- a verdict that
    accepted any red -- is why the shared module exists.

    A witness that has been renamed away turns a `CAUGHT` into an `UNATTRIBUTED`
    silently, so this has to fail locally rather than on the runner, and `--probe` is
    a negative control on the comparator rather than on the data.

    The aim table is reconciled here too, and `writing` is the one case that relaxes
    it: a run told to build the table cannot be required to already have one. Every
    other check applies to both, because a key that names no injection and a title
    that is not in its test file are wrong in a table being written as well as in one
    being read.
    """
    files = {name: TEST_DIR / test_file for name, _s, test_file, *_ in INJECTIONS}
    declared = [name for name, *_ in INJECTIONS]
    status = W.verify_witness_table(
        'gate-tests-battery',
        EXPECTATIONS,
        declared,
        files,
        TEST_DIR,
        'check-doc-counts.test.ts',
        survivors=tuple(EXPECTED_SURVIVORS),
        probe=probe,
        anchors=[(name, REPO / subject, edit) for name, subject, _test, edit, _witness in INJECTIONS],
    )
    aims = read_aim_rows()
    aim_faults = aim_problems(
        {} if writing else aims,
        declared,
        files,
        tuple(EXPECTED_SURVIVORS),
        complete=not writing,
    )
    for line in aim_faults:
        print(f"gate-tests-battery: aim: {line}")
    print(
        f"gate-tests-battery: aim {'FAILED' if aim_faults else 'OK'} "
        f"({len(aims)} injection(s) aimed at a recorded test)"
        + (", table being written" if writing else "")
    )
    return 1 if (status != 0 or aim_faults) else 0


def failed_count(output: str) -> int:
    """How many tests vitest reported as failed.

    Falls back to counting the runner's own failure frames when the summary line
    is not in the captured text. The summary sits below the frames, so a caller
    that keeps only a tail of the output -- as this battery's report does -- can
    hold the evidence of failure and none of the summary. Returning 0 there made
    the CAUGHT condition (`status != 0 and failed > 0`) false for a run that had
    failed, which is the defect that reported twenty-four caught injections as
    survivors on CI.
    """
    plain = strip_ansi(output)
    match = re.search(r"Tests\s+(\d+) failed", plain)
    if match:
        return int(match.group(1))
    return sum(1 for name in failing_tests(plain) if name.startswith("failure in "))


def collected_count(output: str) -> int:
    """How many tests the runner ran, from its summary or from its own failure list.
    Never a lower bound presented as a total: see `collected_basis`.

    This is the quantity that separates the three causes of a non-CAUGHT verdict,
    and getting it wrong is worse than not having it.

    ## Why the summary line alone is not enough

    The first CI run that carried this field reported `collected=0` on all
    twenty-five rows and `no_tests_collected` on all of them -- "the runner found
    nothing, so this row says nothing about the guard". **That reading was wrong,
    and the output_tail field proved it**: the very same rows carried

        ❯ test/check-readme-sample.test.ts:353:27
          353|     expect(result.status).toBe(0);
             |                           ^

    which is a real assertion failure in a test that really ran. So the tests were
    collected, failed, and were reported as never having run.

    The cause is ordering: vitest prints the per-failure frames, and the
    `Tests  N failed` summary comes further down. A tail of twelve lines stops in
    the middle of the last failure frame and never reaches it. Parsing only the
    summary therefore returns 0 for exactly the runs that failed hardest.

    ## What is counted instead

    The summary line when it is present, and otherwise the runner's own list of
    failed tests, which `failing_tests` already extracts for the CAUGHT rows. A
    non-zero count is then evidence that tests ran, which is the only claim this
    function is used to make -- it is never used as an exact total, only compared
    against zero.

    The `s` in `Tests` is matched case-sensitively on purpose: the summary and the
    per-frame output are distinguishable, and the passed count is anchored on
    `Tests` rather than on the pipe because a fully-green run prints
    `Tests  9 passed (9)` with no pipe at all. That shape was mis-parsed once
    already, returning 0 for a run that collected nine.

    ## What the number is *not*

    It counts the tests the **runner invocation** reported, not the tests in
    `test_file`. Those differ whenever an injection breaks a gate that more than
    one test file exercises, and the CI report shows it in both directions:

    | injection | `test_file` holds | reported |
    | --- | --- | --- |
    | `README 1` | 9 | 12 |
    | `RCAEVAL 4` | 21 | 30 |

    `RCAEVAL 4` mutates `gen-rcaeval-cases.mjs`, which several suites read, so its
    invocation failed fifteen tests across them and collected thirty. The field is
    therefore written as `tests_run`, not `collected`: the first name read as
    "tests in this file", and a reader checking it against the file finds a
    mismatch that looks like a defect in the count. The count is right -- the
    label was wrong.
    """
    # Escapes are removed first, and this line is the whole repair.
    #
    # `strip_ansi` was already applied by `failing_tests`, `failed_count` and
    # `collected_basis`; this function was the one call site that searched the raw
    # text. On CI -- where vitest colourises because the runner's stdout is not a
    # terminal -- the summary reads
    #
    #     '\x1b[2m      Tests \x1b[22m \x1b[1m\x1b[32m21 passed\x1b[39m...'
    #
    # and `Tests\s+(\d+) passed` finds `\x1b[22m` where it needs whitespace, so the
    # summary parse failed and the frame-counting fallback answered instead. A run
    # with no failing frames therefore reported **0**, and the published artifact
    # of CI run 38106239312 shows the contradiction it produced: the one row the
    # runner exited 0 on carries `tests_run: 0` beside `tests_run_basis: "summary"`,
    # while its own `output_tail` reads `Tests 21 passed (21)`.
    #
    # The basis was added so that a count could not be misread. It made the
    # disagreement legible and still could not be believed, because the basis
    # stripped and the count did not.
    output = strip_ansi(output)
    failed = re.search(r"Tests\s+(\d+) failed", output)
    passed = re.search(r"Tests\s+(?:\d+ failed \|\s*)?(\d+) passed", output)
    total = 0
    if failed:
        total += int(failed.group(1))
    if passed:
        total += int(passed.group(1))
    if total:
        return total
    # No summary reached us. The failure list is equal evidence that tests ran:
    # a test cannot fail in a run that collected nothing.
    return len(failing_tests(output))


def collected_basis(output: str) -> str:
    """Which evidence `collected_count` got its number from.

    `collected_count` returns one of two very different quantities, and until now
    the report printed both as a bare integer:

      "summary"   the runner's own tally, e.g. `Tests 6 failed | 3 passed (9)`.
                  An exact total.
      "failures"  the number of failure frames in the text we happen to hold.
                  **A lower bound**, because the text is a tail.

    The first CI report that carried `collected` printed `collected=1` on
    twenty-four rows whose tails each held one frame. A reader takes an integer
    captioned `collected` for a count of tests, and concludes "one test ran" --
    where the runner had actually reported six. The number was not wrong; the
    report presented a lower bound as a total, which is the same class of defect
    as a verdict without its evidence.

    So the basis travels with the number, and the report shows both.
    """
    return "summary" if re.search(r"Tests\s+\d+ (?:failed|passed)", strip_ansi(output)) else "failures"


def diagnosis(status: int, output: str, collected: int) -> str:
    """A short machine-readable cause for a non-CAUGHT verdict.

    The console path has `_diagnose`, which is written for a human reading a log.
    This is the same distinction in a form the report can carry, because the log
    is the channel this project cannot read. Four values, because they call for
    four different repairs:

      no_tests_collected  the runner found nothing -- says nothing about the guard
      tests_passed        the tests ran and stayed green -- a real survivor
      tests_failed        the runner reported a failing test. The guard *did*
                           react; the verdict is decided by the CAUGHT condition
                           above, not here.
      runner_error        the runner exited non-zero without reporting a failure

    ## The ordering is the point

    This used to be `collected == 0 -> no_tests_collected; status == 0 ->
    tests_passed; else runner_error`, and on the captured CI text it labelled
    twenty-four failing runs `runner_error`. Every one of them had
    `expect(result.status).toBe(0)` with the `^` caret under it -- an assertion
    failure, the most decisive thing the runner can say. It was read as "the
    runner died before reporting anything", which points the reader at the
    wrong repair entirely.

    The cause was that `collected` was derived from the failure list, and a tail
    of twelve lines holds one frame no matter how many tests failed, so
    `collected` was 1... which is not 0, so the first branch was skipped and
    `status == 1` made it `runner_error`. Two defects in series: a lower bound
    read as a total, and a decision made on it before looking at the evidence
    that was already in hand.

    So the failure evidence is now consulted first, and it is consulted directly
    rather than through a count.
    """
    if status != 0 and failed_count(output) > 0:
        return "tests_failed"
    if collected == 0:
        return "no_tests_collected"
    if status == 0:
        return "tests_passed"
    return "runner_error"


def output_tail(output: str, lines: int = 40) -> list[str]:
    """The runner's last lines, for the report rather than for the log.

    The first readable CI report said every injection survived and could not say
    why, because the evidence that would have answered it -- what the runner
    actually printed -- was written to the console. A verdict without its
    evidence is the same problem as a verdict without its channel: it can be read
    and still not be understood.

    ## Why forty lines and not twelve

    Twelve was chosen to keep the field small and was measured against the wrong
    thing. A vitest failure frame is nine lines -- the `❯ file:line:col` header,
    the source excerpt, the `^` caret, the blank separator -- and vitest prints
    every frame of a file before the `Tests  N failed` summary. A twelve-line
    tail therefore lands in the middle of the *last* frame and stops there:

        ❯ test/check-readme-sample.test.ts:353:27
          353|     expect(result.status).toBe(0)
             |                           ^
        ⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯⎯[6/6]⎯

    That is the real tail of a row that failed six tests. The frame is proof a
    test ran; the summary is the count; twelve lines delivered the first and never
    the second, so every parser that prefers the summary fell back to a lower
    bound. Forty lines reaches past the frames into the summary for a file with
    up to four failing tests, and still excludes the bulk of the transcript,
    which is transform timings.
    """
    return [line for line in output.splitlines()[-lines:] if line.strip()]


def _diagnose(status: int, output: str) -> str:
    """Say *why* a verdict was SURVIVED, because there are three causes.

    A single line "the test file stayed green" hides the distinction that this
    repository has already paid for twice: the guard genuinely is not guarded,
    the runner died before running anything, and the runner ran but collected no
    tests. Those call for three different repairs, and grouping them was exactly
    the defect Pass 5 found in two other batteries -- where `-1 > 0` is false, so
    a crashed runner counted as "a test failed" and a collection error reported
    `failed: 0, passed: 0`, so "nothing was detected" read as "nothing to detect".

    The distinguishing quantity is the total the runner reports, not the failure
    count: only a run that collected tests can make a claim about a guard.
    """
    collected = re.search(r"Tests\s+(\d+) (?:failed|passed)", output)
    total = 0
    if collected:
        total = int(collected.group(1))
        other = re.search(r"\|\s*(\d+) passed", output)
        if other:
            total += int(other.group(1))

    if total == 0:
        return (
            "         -- the runner collected no tests, so this says nothing about the guard.\n"
            "            The last lines it printed were:\n"
            + "".join(f"              {line}\n" for line in output.splitlines()[-6:])
        )
    if status == 0:
        return f"         -- the {total} collected test(s) all passed with the guard removed."
    return (
        f"         -- the runner exited {status} after collecting {total} test(s), but reported\n"
        "            no failing test. That is a crash or a timeout, not a guarded property."
    )


# Each entry: name, gate script, test file, mutation, description.
#
# `mutation(source)` rewrites the gate's source. The requirement is implicit and
# uniform -- the named test file must fail -- because that is the whole claim
# being tested. What varies is *which* guard is removed.
# The reader and the decision live in `_witnesses.py`; the names are aliased
# here because this file's helpers and its own tests were written against them.
TEST_DIR = REPO / 'packages' / 'core' / 'test'

strip_ansi = W.strip_ansi
failing_tests = W.failing_tests
parses = W.parses_js
attribute = W.attribute
missing_witnesses = W.missing_witnesses
transform_failure = W.transform_failure


def named_tests(output: str) -> list[str]:
    """The failed tests' *titles*, in the runner's order, deduplicated.

    `failing_tests` also returns `failure in <file>` for a failure frame whose title
    it could not read. That is the right shape for a witness check -- the file is
    evidence -- and the wrong shape for an aim: `-t` matches test titles, so a title
    that is really a path runs nothing, the aimed run goes green, and the row falls
    back to its whole file under a recorded "witness" that could never work. Dropping
    the frames here is what keeps the table a list of addresses.
    """
    titles: list[str] = []
    for name in failing_tests(output):
        if name.startswith("failure in "):
            continue
        if name not in titles:
            titles.append(name)
    return titles


INJECTIONS: list[tuple[str, str, str, Callable[[str], str], str]] = [
    # ------------------------------------------------------------------ README
    (
        "README 1. the sample marker stops matching, so nothing is collected",
        "scripts/check-readme-sample.mjs",
        "check-readme-sample.test.ts",
        lambda t: rename(
            t,
            "    if (body.includes(\"from '@agentix-e/rca-bench-factory-core'\")) blocks.push(body);",
            "    if (body.includes(\"from 'no-such-package'\")) blocks.push(body);",
        ),
        "the test that a good sample is executed and the test that the marker is what selects it",
    ),
    (
        "README 2. the rewrite pattern stops matching the collection marker",
        "scripts/check-readme-sample.mjs",
        "check-readme-sample.test.ts",
        lambda t: rename(
            t,
            "    /from '@agentix-e\\/rca-bench-factory-core'/,",
            "    /from \"@agentix-e\\/rca-bench-factory-core\"/,",
        ),
        "the dead-branch test's equivalence half: the two literals stop being the same string",
    ),
    (
        "README 3. a failed sample no longer fails the run",
        "scripts/check-readme-sample.mjs",
        "check-readme-sample.test.ts",
        lambda t: rename(t, "if (failures > 0) {", "if (failures > 999) {"),
        "every negative that asserts `status === 1`: a drift would print FAILED and exit 0",
    ),
    (
        "README 4. the block is not executed at all, only collected",
        "scripts/check-readme-sample.mjs",
        "check-readme-sample.test.ts",
        lambda t: rename(t, "    await import(form);", "    void form;"),
        "the signature-drift test -- an unexecuted sample cannot fail on a wrong call",
    ),
    # ------------------------------------------------------------------ bundle
    (
        "BUNDLE 1. the archive comparison always agrees",
        "scripts/build-example-bundle.mjs",
        "build-example-bundle.test.ts",
        lambda t: rename(t, "    if (!current.equals(expected)) {", "    if (false) {"),
        "the two staleness tests, which corrupt one artefact each",
    ),
    (
        "BUNDLE 2. only the archive is compared, not the metadata",
        "scripts/build-example-bundle.mjs",
        "build-example-bundle.test.ts",
        lambda t: rename(
            t,
            "    [META_PATH, Buffer.from(renderedMeta, 'utf8')],\n",
            "",
        ),
        "the stale-metadata test, which edits only the JSON",
    ),
    (
        "BUNDLE 3. an empty example directory is accepted",
        "scripts/build-example-bundle.mjs",
        "build-example-bundle.test.ts",
        lambda t: rename(
            t,
            "  if (Object.keys(files).length === 0) {\n"
            "    throw new Error(`no example files found under ${EXAMPLE_DIR}`);\n"
            "  }",
            "",
        ),
        "the empty-directory test",
    ),
    (
        "BUNDLE 4. the manifest's file count stops agreeing with its own listing",
        "scripts/build-example-bundle.mjs",
        "build-example-bundle.test.ts",
        lambda t: rename(t, "      fileCount: entries.length,", "      fileCount: entries.length - 1,"),
        "the count test, which is the one assertion that ties the two numbers together",
    ),
    (
        "BUNDLE 5. the tar stops being reproducible",
        "scripts/build-example-bundle.mjs",
        "build-example-bundle.test.ts",
        lambda t: rename(
            t,
            "const { archive, meta } = buildBundle();",
            "const { archive, meta } = buildBundle();\nmeta.sha256 = String(Math.random());",
        ),
        "the two-build reproducibility test",
    ),
    # --------------------------------------------------------------- examples
    (
        "EXAMPLES 1. --check stops comparing the data file",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "  if (current !== rendered) {", "  if (false) {"),
        "the stale-data test, and the doc-block-gap test that relies on --check being green",
    ),
    (
        "EXAMPLES 2. a missing data file stops being reported",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(
            t,
            "    console.error(`${DATA_PATH} is missing - run \\`pnpm examples:gen\\`.`);\n"
            "    process.exit(1);",
            "    console.error(`${DATA_PATH} is missing - run \\`pnpm examples:gen\\`.`);\n"
            "    process.exit(0);",
        ),
        "the missing-file test",
    ),
    (
        # Retargeted in v3.67: the rewrite is planned in memory now (`planDocRewrites`), so the
        # line that used to write one file per marker is the one that records a plan. The guard
        # under test is the same one -- a doc block that disagrees with the export is rewritten --
        # and so is the witness.
        "EXAMPLES 3. a generated block is left stale instead of planned for rewrite",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "    if (next !== markdown) planned.set(file, next);", "    if (false) planned.set(file, next);"),
        "the rewrite test, the idempotence test and the truncation test",
    ),
    (
        "EXAMPLES 4. a marker naming an unknown target stops throwing",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(
            t,
            "    if (target === undefined) throw new Error(`unknown example target '${targetKey}' in ${id}.md`);",
            "    if (target === undefined) return match;",
        ),
        "the unknown-target test",
    ),
    (
        "EXAMPLES 5. a marker naming an unexported path stops throwing",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(
            t,
            "    if (path === undefined) throw new Error(`example path '${relativePath}' not exported by ${targetKey}`);",
            "    if (path === undefined) return match;",
        ),
        "the unexported-path test",
    ),
    (
        "EXAMPLES 6. a field marker that matches nothing stops throwing",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(
            t,
            "      throw new Error(`fields marker '${ref}' does not match any documented file in ${spec.id}.md`);",
            "      return match;",
        ),
        "the field-marker test",
    ),
    (
        "EXAMPLES 7. the truncate modifier is ignored",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "    if (truncate !== undefined) {", "    if (false) {"),
        "the truncation test, which needs the `… N more lines` marker",
    ),
    (
        # The gap this repository pinned as P2-4 for six rounds: `--check` compared
        # `site/assets/data.js` and nothing else, so a contract page that disagreed with the
        # specification passed the gate that exists to hold the docs. The injection restores the
        # gap, and the witness is the test that used to assert the gap was there.
        "EXAMPLES 8. --check stops refusing a generated block that disagrees",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "  if (planned.size > 0) {", "  if (false) {"),
        "the doc-block refusal, the field-table refusal and every metadata-table test",
    ),
    (
        "EXAMPLES 9. the metadata table is never rewritten",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "    if (id !== spec.id) return match;", "    return match;"),
        "the table-is-a-projection test, which is the only assertion about the top of the page",
    ),
    (
        # A specification naming a constant the package does not export used to render
        # `undefined` into the Contract version cell of seven pages. The throw is the guard; the
        # injection makes the lookup answer instead of refusing.
        "EXAMPLES 10. a version that is not a string is printed instead of refused",
        "scripts/gen-examples.mjs",
        "gen-examples.test.ts",
        lambda t: rename(t, "  if (typeof value !== 'string') {", "  if (false) {"),
        "the test that names a constant the package does not export",
    ),
    # ------------------------------------------------------------ g5 pairwise
    #
    # G5's two new arms compare one case with another, and their only witness is a fixture: the
    # shipped corpus's closest pair is 0.25 against a 0.90 line and its most overlapping pair is
    # 0.17 against 0.50. That makes these injections the *whole* evidence that the arms work, not
    # a second opinion about tests that would have failed anyway -- a mutation here is the only
    # thing in the tree that can make either arm report a near duplicate at all.
    (
        "PAIRS 1. the task-text comparison never reaches its threshold",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(t, "        if (jaccard >= thresholds.taskTextJaccard) {", "        if (false) {"),
        "the refusal test, which is the only one that expects a near duplicate",
    ),
    (
        "PAIRS 2. the window comparison never reaches its threshold",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(t, "        if (iou >= thresholds.windowIou) {", "        if (false) {"),
        "the overlap test, which is the only one that expects an overlapping window",
    ),
    (
        # Cross-system pairs are not one incident written twice. Allowing the comparison to cross a
        # system boundary would make every corpus of two systems a pile of near duplicates, and the
        # only test that notices is the one built from two systems saying one sentence.
        "PAIRS 3. cases in two systems start being compared",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(t, "      if (left.system !== right.system) {", "      if (false) {"),
        "the cross-system test, which is the only one with two systems in it",
    ),
    (
        # A bound `Date.parse` cannot read is declined rather than parsed to NaN. NaN propagates
        # into the ratio, every comparison against it is false, and the pair is judged readable --
        # which is how a gate reports a clean overlap over a window it never read.
        "PAIRS 4. an unreadable window bound is judged instead of skipped",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(
            t,
            "  if (bounds.some((bound) => Number.isNaN(bound))) return null;",
            "  if (false) return null;",
        ),
        "the test that feeds it a window reading 'yesterday'",
    ),
    (
        # The stop-word list is what makes "differ only in their function words" a duplicate at
        # 1.00 rather than a near miss at 0.77. Without it the rule still works on exact copies and
        # stops working on the case it was written for.
        "PAIRS 5. the comparison keeps the words that carry no subject",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(
            t,
            "  return tokens.filter((token) => !TASK_TEXT_STOP_WORDS.has(token));",
            "  return tokens;",
        ),
        "the function-word test and the test that holds the list to the filter",
    ),
    (
        # A CJK prompt tokenised to the empty set would be reported as either a duplicate or a
        # skip, and both are wrong: the two prompts are comparable, just in another script.
        "PAIRS 6. a CJK prompt tokenises to nothing",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(
            t,
            r"  const tokens = text.toLowerCase().match(/[a-z0-9]+|[\u4e00-\u9fff]/g) ?? [];",
            "  const tokens = text.toLowerCase().match(/[a-z0-9]+/g) ?? [];",
        ),
        "the CJK test, which is the only one written in one",
    ),
    (
        # "0 near-duplicates" and "no pair to compare" are different claims. The early return is
        # the only thing that distinguishes them, and a one-case set is the only input that reaches
        # it -- so a mutation here is the only way to see the sentence that asserts it.
        "PAIRS 7. a set of one case reports zero duplicates instead of no pair",
        "packages/core/src/gates/gates.ts",
        "gate-pair-similarity.test.ts",
        lambda t: rename(t, "  if (reading.pairs === 0) {", "  if (false) {"),
        "the test that asks a one-case bundle what it compared",
    ),
    # ------------------------------------------------------------ cli-reference
    (
        "CLIREF 1. the flag lookup loses its word boundary",
        "scripts/check-cli-reference.mjs",
        "check-cli-reference.test.ts",
        lambda t: rename(
            t,
            "    if (!written.has(flag)) {",
            "    if (![...written].some((one) => one.startsWith(flag))) {",
        ),
        "the boundary test -- and only that test, which is what makes it the guard for the boundary",
    ),
    (
        "CLIREF 2. an implemented-but-undocumented command stops being reported",
        "scripts/check-cli-reference.mjs",
        "check-cli-reference.test.ts",
        lambda t: rename(
            t,
            "  if (!documented.includes(topic)) {\n"
            "    failures.push(`command '${topic}' is implemented but not listed in docs/cli-reference.md`);\n"
            "  }",
            "",
        ),
        "the omission test",
    ),
    (
        "CLIREF 3. a documented-but-unimplemented command stops being reported",
        "scripts/check-cli-reference.mjs",
        "check-cli-reference.test.ts",
        lambda t: rename(
            t,
            "  if (!topics.includes(heading)) {\n"
            "    failures.push(`docs/cli-reference.md documents '${heading}', which is not an implemented command`);\n"
            "  }",
            "",
        ),
        "the phantom-heading test",
    ),
    (
        "CLIREF 4. a flag the reference never mentions stops being reported",
        "scripts/check-cli-reference.mjs",
        "check-cli-reference.test.ts",
        lambda t: rename(
            t,
            "    if (!written.has(flag)) {\n"
            "      failures.push(`'${flag}' is accepted by '${topic}' but absent from docs/cli-reference.md's section for it`);\n"
            "    }",
            "",
        ),
        "the empty-flag-table test and the boundary test",
    ),
    (
        "CLIREF 5. only the first disagreement is reported",
        "scripts/check-cli-reference.mjs",
        "check-cli-reference.test.ts",
        lambda t: rename(t, "  for (const failure of failures) console.error(`  - ${failure}`);", "  console.error(`  - ${failures[0]}`);"),
        "the report-every-disagreement test, which counts the bulleted lines",
    ),
    # -------------------------------------------------------------- rcaeval
    (
        "RCAEVAL 1. --check stops comparing the descriptor file",
        "scripts/gen-rcaeval-cases.mjs",
        "gen-rcaeval-cases.test.ts",
        lambda t: rename(t, "  if (current !== serialised) {", "  if (false) {"),
        "the drift test, and the missing-file test that relies on the same block",
    ),
    (
        "RCAEVAL 2. a non-directory entry at the top level is treated as a suite",
        "scripts/gen-rcaeval-cases.mjs",
        "gen-rcaeval-cases.test.ts",
        lambda t: rename(t, "    if (!suiteDir.isDirectory()) continue;", "    if (false) continue;"),
        # **A SURVIVOR, kept in the battery as the record of why.**
        #
        # The guard is redundant with the `try { readdirSync(suitePath) } catch {
        # continue }` immediately below it: reading a *file* as a directory throws
        # `ENOTDIR`, and the catch skips exactly the entries `isDirectory()`
        # would have skipped. So the guard cannot change any outcome, and no test
        # can be written that fails only when it is removed.
        #
        # The two earlier attempts to write such a test both failed for reasons
        # worth recording, because each was a near miss:
        #
        #  - `if (!suiteDir.isDirectory())` with the wrong indentation, which made
        #    the anchor miss and the injection INERT;
        #  - `if (!runDir.isDirectory())` as the target, on the theory that the
        #    guard bounds the walk's depth. It does not: the walk is a fixed
        #    three-level nest, so the guard skips *file* entries at the run level
        #    and has nothing to do with depth. The depth test is guarded by the
        #    nesting itself, which `RCAEVAL 4` above targets instead.
        #
        # This is the same shape as the `Number.isSafeInteger` row in
        # `progress.md`'s pass-5 matrix: a check the battery proved redundant,
        # kept in source on purpose. Here it is kept in the *battery* on purpose,
        # because reporting it as CAUGHT would require a dishonest mutation and
        # deleting it would lose the finding.
        "the stray-file test -- UNGUARDABLE, and reported as SURVIVED rather than faked",
    ),
    (
        "RCAEVAL 3. the per-suite tally drops the suites with no cases",
        "scripts/gen-rcaeval-cases.mjs",
        "gen-rcaeval-cases.test.ts",
        lambda t: rename(
            t,
            "  return Object.entries(perSuite)\n"
            "    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))\n"
            "    .map(([suite, count]) => `${suite}=${count}`)",
            "  return Object.entries(perSuite)\n"
            "    .filter(([, count]) => count > 0)\n"
            "    .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))\n"
            "    .map(([suite, count]) => `${suite}=${count}`)",
        ),
        "the tally test, which asserts `RE1=0` is printed beside `RE2=1`",
    ),
    (
        "RCAEVAL 4. the run level is read from one directory deeper",
        "scripts/gen-rcaeval-cases.mjs",
        "gen-rcaeval-cases.test.ts",
        # The walk is a *fixed* three-level nest, so the depth test asserts the
        # nesting rather than a bound. This injection reads the run level from
        # `{service}_{fault}/{run}/{nested}` instead of `{service}_{fault}/{run}`,
        # which is the shape an unbounded `find` would produce -- and which finds
        # the extra `inject_time.txt` the depth test plants one level too deep.
        lambda t: rename(
            t,
            "        const casePath = join(faultPath, runDir.name);",
            "        const deeper = readdirSync(join(faultPath, runDir.name), { withFileTypes: true })[0];\n"
            "        const casePath = join(faultPath, runDir.name, deeper.name);",
        ),
        "the depth test, which plants a second `inject_time.txt` below a real case",
    ),
    # ------------------------------------------------------------ g3 threshold grid
    #
    # The grid's cells are the *gate's* computation, so a mutation here is not a second opinion
    # about a rule: it is the only way to make a cell disagree with the verdict it claims to
    # describe. The corpus cannot do it -- every case's flip point is at least 63x the shipped line,
    # so no threshold in the grid's range moves a verdict on real data.
    (
        "GRID 1. a case's flip point is read from the worst window instead of the best",
        "packages/core/src/gates/gates.ts",
        "gate-threshold-grid.test.ts",
        lambda t: rename(
            t,
            "      if (best === null || window > best) best = window;",
            "      if (best === null || window < best) best = window;",
        ),
        "the test that reads a flip point as the best window's smallest score",
    ),
    (
        "GRID 2. the cell boundary stops being inclusive",
        "packages/core/src/gates/gates.ts",
        "gate-threshold-grid.test.ts",
        lambda t: rename(
            t,
            "      .filter((one) => one.flipZ === null || minAbsZ > one.flipZ)",
            "      .filter((one) => one.flipZ === null || minAbsZ >= one.flipZ)",
        ),
        "the test that plants a case exactly on the |Z| line, and the cell agreement test",
    ),
    (
        # The flip points are computed per sample line and reused by every |Z| cell. Dropping the
        # default's own line when the caller's axes do not contain it reported "no case sustains 3
        # sample(s)" about a case that sustains 62.
        "GRID 3. the default's sample line is only computed when it is on the axis",
        "packages/core/src/gates/gates.ts",
        "gate-threshold-grid.test.ts",
        lambda t: rename(
            t,
            "  for (const samples of new Set([...axes.minSustainedSamples, G3_DEFAULTS.minSustainedSamples])) {",
            "  for (const samples of new Set(axes.minSustainedSamples)) {",
        ),
        "the test that asks a narrower grid and still gets a flip point",
    ),
    # ------------------------------------------------------------ rulegen layouts
    #
    # The answer set is the whole evidence for both channels: the alias table has no other
    # denominator, and the validator has no caller. So these are the only mutations that can make
    # the reading lie.
    (
        "LAYOUT 1. a misspelled field is dropped instead of refused",
        "packages/core/src/llm/rulegen.ts",
        "rulegen-agreement.test.ts",
        lambda t: rename(
            t,
            "    if (!allowed.includes(key as keyof FileLayout)) {",
            "    if (false) {",
        ),
        "the test that reads the misspelled-field refusal, and the reading over the shipped answer set",
    ),
    (
        "LAYOUT 2. a mapping to the wrong column counts as agreement",
        "packages/core/src/llm/rulegen-agreement.ts",
        "rulegen-agreement.test.ts",
        lambda t: rename(
            t,
            "    if (read[field as keyof FileLayout] !== column) fields.push(field);",
            "    if (read[field as keyof FileLayout] === undefined) fields.push(field);",
        ),
        "the test that plants an answer pointing one field at another real column",
    ),
    (
        "LAYOUT 3. two cases with one id are accepted, so a rate drops one silently",
        "packages/core/src/llm/rulegen-agreement.ts",
        "rulegen-agreement.test.ts",
        lambda t: rename(
            t,
            "    if (seen.has(id)) fail(`'${id}' appears twice, so a rate over these cases would drop one`);",
            "    if (false) fail(`'${id}' appears twice, so a rate over these cases would drop one`);",
        ),
        "the test that refuses a file with two cases sharing an id",
    ),
    (
        # The required-field table is one writer with two readers. Making the validator read a
        # table of its own is the shape the round removed, and the test that refuses one missing
        # field at a time is what notices.
        "LAYOUT 4. the validator uses a required-field table of its own again",
        "packages/core/src/llm/rulegen.ts",
        "rulegen.test.ts",
        lambda t: rename(
            t,
            "  for (const field of LAYOUT_REQUIRED_FIELDS[signalKind]) {",
            "  for (const field of (signalKind === 'trace' ? ['timestamp', 'traceId'] : LAYOUT_REQUIRED_FIELDS[signalKind])) {",
        ),
        "the test that refuses one missing required field at a time",
    ),
    # ------------------------------------------------------------ the score's denominator
    #
    # `score` is a percentage over a per-target count, and `describeScore` is the only
    # sentence any surface prints it as. The three mutations below are the three ways the
    # number can reach a reader without the thing that makes it a quantity.
    (
        # The sentence without its denominator is the defect the round exists for: nine
        # targets reach 100 over five different check counts, and a bare `100` presents the
        # weakest and the strongest as the same amount of evidence.
        "SCORE 1. the sentence prints the percentage without the count",
        "packages/core/src/score/score.ts",
        "score-denominators.test.ts",
        lambda t: rename(
            t,
            "  const structure = `over ${report.terms.structure.total} structure check(s)`;",
            "  const structure = 'over its checks';",
        ),
        "the test that refuses a percentage printed without the count it was computed over",
    ),
    (
        # With anchors the score is the mean of two terms, and the second one has its own
        # denominator (the export's files). Dropping that clause leaves a 50 reading as
        # though the whole number came from the structure checks.
        "SCORE 2. the checksum clause is dropped from the sentence",
        "packages/core/src/score/score.ts",
        "score-denominators.test.ts",
        lambda t: rename(
            t,
            "      : [structure, `with ${checksum.passed} of ${checksum.total} file(s) matching their anchors`];",
            "      : [structure];",
        ),
        "the test that names both denominators once anchors are supplied",
    ),
    (
        # `creditFor` reads the counts. Handing credit to a partial pass turns a failed
        # contract into a fractional score, and the number stops taking the two values the
        # structure term can actually produce.
        "SCORE 3. a partial pass earns credit",
        "packages/core/src/score/score.ts",
        "score-denominators.test.ts",
        lambda t: rename(
            t,
            "  return term.total > 0 && term.passed === term.total ? 1 : 0;",
            "  return term.total > 0 ? term.passed / term.total : 0;",
        ),
        "the test that reads the score as one of two values without anchors",
    ),
    # ------------------------------------------------------------ the duration of an excursion
    #
    # `hold` is the field that replaced the `spike` member, and these are the three ways it can be
    # read wrongly. Each mutation is checked against the file that owns the rule rather than against
    # the guard, because the rule lives in the package and the guard only prints what it says.
    (
        # A hold of zero is a declaration that nothing ever reaches the post value -- the one shape
        # the corpus cannot express, because it is a case with no anomaly at all. The lower bound is
        # what refuses it, and widening the bound to accept it produces a series whose post side never
        # leaves its baseline while every checkpoint on that series still claims the post value.
        "HOLD 1. a hold of zero is accepted, so an excursion lasts no samples",
        "packages/core/src/fault/derived-telemetry.ts",
        "derived-telemetry.test.ts",
        lambda t: rename(
            t,
            "  if (raw < 1 || raw > SERIES_POINTS) {",
            "  if (raw < 0 || raw > SERIES_POINTS) {",
        ),
        "the test that refuses a hold outside the samples a side has",
    ),
    (
        # A counter accumulates through its post-window; holding one at its post value turns an
        # accumulation into a level while keeping the word. The refusal is the only thing that makes
        # the two shapes distinguishable from the declaration alone.
        "HOLD 2. a counter is allowed to hold, so an accumulation becomes a level",
        "packages/core/src/fault/derived-telemetry.ts",
        "derived-telemetry.test.ts",
        lambda t: rename(
            t,
            """  if (declaration.derivation === 'counter') {
    return { hold: SERIES_POINTS, fault: { kind: 'on-a-counter', hold: raw } };
  }
""",
            "",
        ),
        "the test that refuses a hold on an accumulation",
    ),
    (
        # The spacing is the third number, and the one nobody wrote down: a hold of four beside a
        # parameter of four is one fact only when a sample is one unit long. Accepting the pair
        # whenever the numbers are equal is exactly the reading that let a four-minute burst hold
        # fourteen minutes of telemetry (v3.72).
        "DURATION 1. two equal numbers are accepted whatever a sample lasts",
        "packages/core/src/fault/derived-telemetry.ts",
        "derived-telemetry.test.ts",
        lambda t: rename(
            t,
            "  if (Math.abs(spacingMs - unitMs) < 1) return null;\n",
            "",
        ),
        "the test that accepts two equal numbers only when a sample is one unit",
    ),
    (
        # Inverting the comparison is a different defect from dropping the spacing check: it makes
        # the guard silent about the case it exists for and loud about every duration that is not
        # the hold, which is the corpus's other seven time-unit parameters.
        "DURATION 2. the guard refuses every duration that is not the hold",
        "packages/core/src/fault/derived-telemetry.ts",
        "derived-telemetry.test.ts",
        lambda t: rename(
            t,
            "  if (stated.value !== hold) return null;",
            "  if (stated.value === hold) return null;",
        ),
        "the test that says nothing when the stated duration is not the hold",
    ),
    # ------------------------------------------------------------ the length a case claims
    #
    # A parameter's own `role` says which of the case's numbers is how long the fault lasted, and
    # `hold x spacing` is how long the samples say it lasted. The five ways to read that rule wrongly
    # are all silent: each one returns a verdict where the file deserved a refusal, or a refusal
    # where the file was honest.
    (
        # A case's excursions are the series that leave their baseline and come back; a flat series
        # states no episode. Inverting the skip counts every control series as an episode and every
        # excursion as nothing, which is the corpus's own control series made into a length.
        "CLAIM 1. a case's own excursions are skipped and its flat series counted",
        "packages/core/src/fault/duration-claim.ts",
        "duration-claim.test.ts",
        lambda t: rename(
            t,
            "    if (one.baseline === one.post) continue;",
            "    if (one.baseline !== one.post) continue;",
        ),
        "the test that reads an excursion and ignores a series that never leaves its baseline",
    ),
    (
        # Two distinct lengths mean one number cannot be the length of all of them. Raising the
        # threshold reads the shorter one as *the* length and calls the case a disagreement, which
        # blames the number for the file having two episodes.
        "CLAIM 2. three lengths are needed before one number stops being the length of them all",
        "packages/core/src/fault/duration-claim.ts",
        "duration-claim.test.ts",
        lambda t: rename(
            t,
            "  if (measured.lengths.length > 1) {",
            "  if (measured.lengths.length > 2) {",
        ),
        "the test that refuses one number for a case whose series hold for two different lengths",
    ),
    (
        # `hold x spacing` is the episode; `spacing` alone is one sample of it. Reading the episode
        # as a single sample makes every stated length too long by the hold, which is the arithmetic
        # v3.72 introduced and this round had to put behind a declaration to be able to use.
        "CLAIM 3. the episode is read as one sample rather than as the samples it holds",
        "packages/core/src/fault/duration-claim.ts",
        "duration-claim.test.ts",
        lambda t: rename(
            t,
            "    lengths.set(hold * spacingMs, hold);",
            "    lengths.set(spacingMs, hold);",
        ),
        "the test that refuses a stated length the samples contradict, naming all three numbers",
    ),
    (
        # The comparison is the rule. Inverted, every case that agrees is refused and every case
        # that disagrees passes -- a verdict that is exactly wrong rather than merely absent.
        "CLAIM 4. the comparison is inverted, so agreement is refused and disagreement accepted",
        "packages/core/src/fault/duration-claim.ts",
        "duration-claim.test.ts",
        lambda t: rename(
            t,
            "  if (Math.abs(statedMs - drawnMs) <= 1) return { parameter, measured, fault: null };",
            "  if (Math.abs(statedMs - drawnMs) > 1) return { parameter, measured, fault: null };",
        ),
        "the test that accepts a stated length the samples draw",
    ),
    (
        # A unit of time is what makes a parameter a length. Inverted, a count is read as a length
        # and `min` as a count, so the word `episode` lands on a parameter nothing can measure and
        # the word `knob` on one that states the fault's own span -- the two answers exchange
        # meanings. The predicate moved to `fault/parameter-role.ts` at v3.103, which is where the
        # question "is this a length" now lives; the claim and its inversion are unchanged.
        "CLAIM 5. a time unit is refused and every other unit is compared as time",
        "packages/core/src/fault/parameter-role.ts",
        "parameter-role.test.ts",
        lambda t: rename(
            t,
            "const lengthUnit = unit !== undefined && isConvertible(unit, 's') ? unit : null;",
            "const lengthUnit = unit !== undefined && !isConvertible(unit, 's') ? unit : null;",
        ),
        "the test that refuses a role on a parameter that is not a length",
    ),
    # ------------------------------------------------------------ the level a case claims
    #
    # `fault.difficulty` has a floor and, until v3.74, no ceiling: a case could claim any level above
    # what its chain carried and nothing asked why, so one case claimed L4 -- the level four others
    # reach with three hops -- over a single causal step (finding 494). `fault.difficultyNote` is the
    # question, and these six mutations are the ways to answer it wrongly.
    (
        # The excess is the whole rule: `>` decides whether a claim needs defending. Read as `>=`,
        # every case standing exactly on its floor becomes a claim that has to explain itself, and
        # the corpus's twenty-seven at-floor cases are refused for making the weakest claim their
        # structure supports.
        "LEVEL 1. a case standing on its floor counts as claiming above it",
        "packages/core/src/fault/difficulty.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "  const above = RANK[declared] > RANK[floor];",
            "  const above = RANK[declared] >= RANK[floor];",
        ),
        "says nothing about a case at its floor with no note",
    ),
    (
        # The refusal is the round: a claim with no sentence is the state the corpus was in. Inverted,
        # the guard refuses the cases that answered and accepts the one that did not -- a verdict that
        # is exactly wrong rather than merely absent.
        "LEVEL 2. a claim above the floor is refused when it does explain itself",
        "packages/core/src/fault/difficulty.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "  if (above && note === undefined) faults.push({ kind: 'unsupported', caseId, declared, floor });",
            "  if (above && note !== undefined) faults.push({ kind: 'unsupported', caseId, declared, floor });",
        ),
        "refuses a level above the floor that does not say what the chain cannot see",
    ),
    (
        # Presence is not shape. A string of three characters is in the right field and says nothing,
        # which is the defect `util/prose.ts` exists for; inverted, a real sentence is refused as a
        # label and a label is accepted as a sentence.
        "LEVEL 3. any string counts as the sentence a claim needs",
        "packages/core/src/fault/difficulty.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "  if (above && note !== undefined && !looksLikeSentence(note)) faults.push({ kind: 'label', caseId, note });",
            "  if (above && note !== undefined && looksLikeSentence(note)) faults.push({ kind: 'label', caseId, note });",
        ),
        "refuses a note that is a label where a sentence is required",
    ),
    (
        # Placement is the second half of the rule: a note at the floor explains a gap of nothing,
        # and the field stops meaning "what the chain cannot see" the moment it is allowed to explain
        # the absence of a gap. Inverted, the refusal moves to the cases that never needed it.
        "LEVEL 4. a note at the floor explains something, and a note below it does too",
        "packages/core/src/fault/difficulty.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "  if (RANK[declared] === RANK[floor] && note !== undefined) {",
            "  if (RANK[declared] !== RANK[floor] && note !== undefined) {",
        ),
        "refuses a note at the floor, because there is no gap for it to explain",
    ),
    (
        # A note with no level is what a relabelling leaves behind, and it explains a claim nobody
        # made. Narrowed to the empty string, the branch is still reachable and never taken: the
        # refusals that matter become silent while the code looks like it is still asking.
        "LEVEL 5. a note on a case that states no level is given a pass",
        "packages/core/src/fault/difficulty.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "    if (typeof note === 'string') faults.push({ kind: 'stray', caseId, note });",
            "    if (typeof note === 'string' && note === '') faults.push({ kind: 'stray', caseId, note });",
        ),
        "refuses a note on a case that states no level at all",
    ),
    (
        # The round's central mutation, and the reason the gate changed: the hard end of the
        # distribution read the labels, so a corpus could meet its tenth by relabelling. Read as the
        # claims again, the share the corpus publishes is a statement about its annotations.
        "LEVEL 6. the hard end of the distribution reads the labels again",
        "packages/core/src/gates/gates.ts",
        "difficulty-floor.test.ts",
        lambda t: rename(
            t,
            "      (c) => difficultyFloor({ case: c, graph: bundle.graph }) === 'L4',",
            "      (c) => c.difficulty === 'L4',",
        ),
        "cannot be met by relabelling, which is the property the share exists for",
    ),
    # ------------------------------------------------------------ the sentence a failure earns
    (
        # `scoreExport` answers with a report whose checks live under `structure`; this read used the
        # field name from before that report grew its terms. Restored, the branch that says *which*
        # field a case does not satisfy throws instead of printing -- and the branch is reached only
        # by a case that scores 1.00 and still fails a check, so no green run steps on it.
        "REPORT 1. the field-contract branch reads the score report's old field name",
        "scripts/check-official.mjs",
        "check-official-roundtrip.test.ts",
        # Both reads, because the line that reports the count would otherwise still answer while
        # the line that builds the sentence threw -- and a mutation that leaves half a defect in
        # place is a mutation that measures half a rule.
        lambda t: rename(
            rename(
                t,
                "    const failing = shape.structure.checks.filter((c) => !c.passed).map((c) => `${c.id} (${c.detail})`);",
                "    const failing = shape.checks.filter((c) => !c.passed).map((c) => `${c.id} (${c.detail})`);",
            ),
            "    console.log(`ROUNDTRIP FAIL ${label} shape=${shape.structure.checks.filter((c) => !c.passed).length} ${sentence}`);",
            "    console.log(`ROUNDTRIP FAIL ${label} shape=${shape.checks.filter((c) => !c.passed).length} ${sentence}`);",
        ),
        "names the fields a case does not satisfy instead of crashing before the sentence",
    ),
    (
        # The names are the actionable half of the coverage sentence: "answers 30 of the 32" is a
        # ratio whose denominator is stated, and which two are unanswered is the part an author acts
        # on. Printing the count instead of the names is a sentence that reads the same and says less.
        "COVER 1. the coverage sentence counts the samples it does not answer",
        "packages/core/src/fault/reading-record.ts",
        "reading-record.test.ts",
        lambda t: rename(
            t,
            "`holds; unanswered: ${unanswered.join(', ')}`,",
            "`holds; unanswered: ${String(unanswered.length)}`,",
        ),
        "the test that names the samples the reading does not answer",
    ),
    (
        # The relation's right-hand side used to be **the smallest volume**, which is closed and cannot
        # grow (finding 501). Restored, the fixture whose oldest volume the index has already passed is
        # refused -- the defect exactly -- and no other fixture moves: the two that fail either way have
        # an index larger than every volume in them.
        "VOLUME 1. the index is measured against the smallest volume again",
        "scripts/progress-volumes.mjs",
        "progress-volumes.test.ts",
        lambda t: rename(
            t,
            "  const openBytes = open?.bytes ?? 0;",
            "  const openBytes = volumes.length === 0 ? 0 : Math.min(...volumes.map((one) => one.bytes));",
        ),
        "the fixture whose closed volume the index has already passed",
    ),
    (
        # The rule this round added answers in **two** directions, because the two lists it compares are
        # two claims about one set: what the prompt offers, and what the corpus labels. Emptying the
        # first direction leaves a vocabulary that can promise a type no case will ever be scored into
        # while the guard still looks like it is asking -- the shape finding 503 was raised for, one
        # half at a time.
        "VOCAB 1. a label the prompt does not offer is no longer a refusal",
        "packages/core/src/fault/sample-coverage.ts",
        "sample-coverage.test.ts",
        lambda t: rename(
            t,
            "  const unoffered = [...labels].filter((one) => !offered.has(one)).sort();",
            "  const unoffered: string[] = [];",
        ),
        "names a type the corpus labels and the prompt does not offer",
    ),
    (
        # The budget refusal is a per-case decision because the death it prevents happens inside
        # the loop (finding 504). Restored to "fires only when the run is already over", a run that
        # spends its heap scores every case, refuses nothing, and is then killed by V8 -- which is
        # the state the 2026-11-09 dispatch was found in, having printed 6,960 MB of a 7,216 MB
        # budget and one sentence that names no case.
        "HEAP 1. the budget refusal never fires, and the run dies instead",
        "scripts/check-official.mjs",
        "check-official-roundtrip.test.ts",
        # The whole guard, removed rather than narrowed. The first draft raised the threshold to
        # `1.5` -- which under a 1 MB budget is a share of 1184%, so the mutation was inert and the
        # battery reported it as a survivor: a mutation that cannot change an outcome is not
        # evidence about the test, it is a mutation chosen from the wrong end of the comparison.
        lambda t: rename(
            t,
            "    if (share >= HEAP_REFUSAL_SHARE && heapPressure === null) {",
            "    if (false && share >= HEAP_REFUSAL_SHARE && heapPressure === null) {",
        ),
        "stops at the case that spends the heap, and still says what the slice ships",
    ),
    (
        # The census is printed before the first case because every number in it is a fact about
        # the corpus that is already known (finding 505). Moved back into the epilogue, a run that
        # dies inside the loop says nothing about what the slice ships -- and the one dispatch that
        # reached TrainTicket died at its first case, so that reading was written zero times.
        "CENSUS 1. the census waits for the last case again",
        "scripts/check-official.mjs",
        "check-official-roundtrip.test.ts",
        # Two edits, because the defect is a *move*: printing it twice would leave the order test
        # green on the early call while the late one still existed.
        lambda t: rename(
            rename(
                t,
                "printCensus();\n\nfor (const [index, entry] of (descriptors.cases ?? []).entries()) {",
                "for (const [index, entry] of (descriptors.cases ?? []).entries()) {",
            ),
            "if (modalityComparisons.length > 0) {",
            "printCensus();\n\nif (modalityComparisons.length > 0) {",
        ),
        "prints the census before the first case rather than after the last",
    ),
]


# ---------------------------------------------------------------------------
# Mutations that are expected NOT to be caught, with the reason.
#
# A battery that silently tolerated survivors would be reporting a floor it does
# not have, so each entry here is a *claim* rather than an exemption: the run
# still prints the row, still counts it, and still fails if the verdict is
# SURVIVED rather than REDUNDANT. The distinction is that a REDUNDANT row has a
# named, checkable reason why no test can exist for it, and the reason is in this
# file for a reader to disagree with.
#
# There is exactly one entry. Pass 5 of this repository's audit found the same
# shape -- a `Number.isSafeInteger` check whose removal changed no verdict on any
# argv -- and kept the check on purpose. This is the same outcome, recorded the
# same way, with the difference that the check here is a guard on a walk rather
# than on a value.
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# What each injection must break, named.
#
# Every entry above declares, in prose, the test that its mutation has to break.
# Prose is not checkable, and the CAUGHT condition was `status != 0 and
# failed > 0` -- so an injection that broke the script in some *other* way was
# credited as proof that the named test is load-bearing. That is not
# hypothetical: prefixing `scripts/check-readme-sample.mjs` with a line that is
# not JavaScript gives exit 1 and seven failing tests, and the condition accepts
# it while exercising nothing that README 1's description names.
#
# `EXPECTATIONS` is the same claim in a checkable form: the substrings of the
# runner's failing-test lines that must be present for the verdict to be
# `CAUGHT`. Anything else that goes red is `UNATTRIBUTED`, which is a failure,
# because "the suite went red" and "this test is what disagrees" are different
# measurements and the battery exists to make the second one.
#
# Two reconciliations keep it honest, in the shape findings 156 and 157 use:
# every name here must be a key of `INJECTIONS` (both directions), and every
# witness must appear in the test file the row runs, so a renamed test fails
# locally instead of turning a CAUGHT into an UNATTRIBUTED on the runner.
#
# An injection declared to *survive* (`EXPECTED_SURVIVORS`) declares no witness,
# and a row that declares one cannot also be excused as a survivor.
EXPECTATIONS: dict[str, tuple[str, ...]] = {
    'README 1. the sample marker stops matching, so nothing is collected': (
        'executes a sample block and reports it by number',
        'picks the sample out by its import rather than by fence position',
    ),
    'README 2. the rewrite pattern stops matching the collection marker': (
        'picks the sample out by its import rather than by fence position',
    ),
    'README 3. a failed sample no longer fails the run': (
        'fails the sample when the call does not match the real signature',
        'reports a partial pass as partial, so one broken sample is not read as all-broken',
    ),
    'README 4. the block is not executed at all, only collected': (
        'fails the sample when the call does not match the real signature',
    ),
    'BUNDLE 1. the archive comparison always agrees': (
        'refuses a stale archive',
        'refuses a stale metadata file',
    ),
    'BUNDLE 2. only the archive is compared, not the metadata': (
        'refuses a stale metadata file',
    ),
    'BUNDLE 3. an empty example directory is accepted': (
        'refuses an example directory holding no files at all',
    ),
    "BUNDLE 4. the manifest's file count stops agreeing with its own listing": (
        'counts the manifest in the file count it advertises',
    ),
    'BUNDLE 5. the tar stops being reproducible': (
        'pins every tar field that could vary between machines',
    ),
    'EXAMPLES 1. --check stops comparing the data file': (
        'refuses a stale data file and names the command that fixes it',
    ),
    'EXAMPLES 2. a missing data file stops being reported': (
        'refuses --check when the data file does not exist at all',
    ),
    'EXAMPLES 4. a marker naming an unknown target stops throwing': (
        'refuses an example that names a target the exporters do not produce',
    ),
    'EXAMPLES 5. a marker naming an unexported path stops throwing': (
        'refuses an example naming a path the target does not export',
    ),
    'EXAMPLES 6. a field marker that matches nothing stops throwing': (
        'refuses a field marker that matches no documented file',
    ),
    'EXAMPLES 7. the truncate modifier is ignored': (
        'honours the truncate modifier rather than writing the whole export',
    ),
    'EXAMPLES 3. a generated block is left stale instead of planned for rewrite': (
        'replaces a stale example block with the real export',
        'regenerates a field table from the specification',
        'replaces every row with a field of the specification',
    ),
    'EXAMPLES 8. --check stops refusing a generated block that disagrees': (
        'refuses --check when a doc block disagrees with the export behind it',
        'refuses --check when a field table disagrees with the specification',
    ),
    'EXAMPLES 9. the metadata table is never rewritten': (
        'replaces every row with a field of the specification',
    ),
    'EXAMPLES 10. a version that is not a string is printed instead of refused': (
        'refuses a specification naming a constant the package does not export',
    ),
    # The seven pairwise injections. Every one of them is declarative rather than defensive: the
    # shipped corpus has no witness for either arm, so the file's own fixtures are the only place a
    # near duplicate or an overlapping window exists at all.
    "GRID 1. a case's flip point is read from the worst window instead of the best": (
        'reads a case’s flip point from the best window of consecutive samples',
    ),
    'GRID 2. the cell boundary stops being inclusive': (
        'admits a case whose best window sits exactly on a |Z| line',
        'agrees with the gate in every one of its sixteen cells',
    ),
    'GRID 3. the default\'s sample line is only computed when it is on the axis': (
        'says when the default is not a cell of the grid it is printing',
    ),
    'LAYOUT 1. a misspelled field is dropped instead of refused': (
        'refuses the four shapes a model gets wrong, each for its own stated reason',
        'prints the two channels, the refusal reasons and the absence of kappa',
    ),
    'SCORE 1. the sentence prints the percentage without the count': (
        'never prints the percentage without the count it was computed over',
    ),
    'SCORE 2. the checksum clause is dropped from the sentence': (
        'names both denominators once anchors are supplied',
    ),
    # The witness is the empty export, not the two-value claim: the corpus's nine targets are
    # all-pass or all-fail, so partial credit leaves every one of their scores where it was. What
    # the mutation moves is a report whose checks are *vacuously* true -- an export that does not
    # exist passes four of rca100's nine checks, and a rate would pay it for the four.
    'SCORE 3. a partial pass earns credit': (
        'gives an empty check list no credit rather than a NaN',
    ),
    'HOLD 1. a hold of zero is accepted, so an excursion lasts no samples': (
        'refuses a hold outside the samples a side has',
    ),
    'HOLD 2. a counter is allowed to hold, so an accumulation becomes a level': (
        'refuses a hold on an accumulation',
    ),
    'DURATION 1. two equal numbers are accepted whatever a sample lasts': (
        'accepts the same two numbers when the window makes a sample one minute',
    ),
    # The witness is the refusal, not the silence: with the comparison inverted, a case whose
    # parameter *is* the hold falls out of the rule before the spacing is ever computed, and the
    # corpus case that states four minutes must stop being refused. The silence test does not move,
    # because it hands the guard a sample that is one minute long -- the inversion returns null there
    # too, for the opposite reason, which is why a mutation needs a witness that can tell them apart.
    'DURATION 2. the guard refuses every duration that is not the hold': (
        'refuses a duration that reuses the sample count as a length of time',
    ),
    'CLAIM 1. a case\'s own excursions are skipped and its flat series counted': (
        'ignores a series that never leaves its baseline',
    ),
    'CLAIM 2. three lengths are needed before one number stops being the length of them all': (
        'refuses one number for a case whose series hold for two different lengths',
    ),
    'CLAIM 3. the episode is read as one sample rather than as the samples it holds': (
        'refuses a stated length the samples contradict, naming all three numbers',
    ),
    'CLAIM 4. the comparison is inverted, so agreement is refused and disagreement accepted': (
        'accepts a stated length the samples draw',
    ),
    # Two witnesses because the inversion breaks both ends: a count is read as a length and a length
    # as a count, so the sentence that refuses a role on a count stops appearing and the reading that
    # expects no fault starts finding one.
    'CLAIM 5. a time unit is refused and every other unit is compared as time': (
        'refuses a role on a parameter that is not a length',
        'reads the parameter that says it is the episode and the ones that say they are knobs',
    ),
    'LEVEL 1. a case standing on its floor counts as claiming above it': (
        'says nothing about a case at its floor with no note',
    ),
    'LEVEL 2. a claim above the floor is refused when it does explain itself': (
        'refuses a level above the floor that does not say what the chain cannot see',
    ),
    # Two witnesses because the inversion breaks both ends: a label is accepted where a sentence is
    # required, and a sentence is refused where it is exactly what the field asks for.
    'LEVEL 3. any string counts as the sentence a claim needs': (
        'refuses a note that is a label where a sentence is required',
        'accepts a level above the floor whose note is a sentence',
    ),
    'LEVEL 4. a note at the floor explains something, and a note below it does too': (
        'refuses a note at the floor, because there is no gap for it to explain',
        'says nothing about a level below the floor, which the shortfall rule already refuses',
    ),
    'LEVEL 5. a note on a case that states no level is given a pass': (
        'refuses a note on a case that states no level at all',
    ),
    'LEVEL 6. the hard end of the distribution reads the labels again': (
        'cannot be met by relabelling, which is the property the share exists for',
    ),
    'REPORT 1. the field-contract branch reads the score report\'s old field name': (
        'names the fields a case does not satisfy instead of crashing before the sentence',
    ),
    'COVER 1. the coverage sentence counts the samples it does not answer': (
        'names the samples it does not answer',
    ),
    'VOLUME 1. the index is measured against the smallest volume again': (
        'does not refuse an index that a closed volume can no longer match',
    ),
    'VOCAB 1. a label the prompt does not offer is no longer a refusal': (
        'names a type the corpus labels and the prompt does not offer',
    ),
    'HEAP 1. the budget refusal never fires, and the run dies instead': (
        'stops at the case that spends the heap, and still says what the slice ships',
    ),
    'CENSUS 1. the census waits for the last case again': (
        'prints the census before the first case rather than after the last',
    ),
    'LAYOUT 2. a mapping to the wrong column counts as agreement': (
        'counts an answer that points a field at a real but different column as a contradiction',
        'reads both channels, and states which one has a caller',
    ),
    'LAYOUT 3. two cases with one id are accepted, so a rate drops one silently': (
        'refuses two cases with one id',
    ),
    'LAYOUT 4. the validator uses a required-field table of its own again': (
        'refuses one missing required field at a time, and names it',
    ),
    'PAIRS 1. the task-text comparison never reaches its threshold': (
        'refuses two prompts that differ only in their function words',
    ),
    'PAIRS 2. the window comparison never reaches its threshold': (
        'refuses two cases whose windows overlap by nine tenths',
    ),
    'PAIRS 3. cases in two systems start being compared': (
        'does not compare cases from two systems with each other',
    ),
    'PAIRS 4. an unreadable window bound is judged instead of skipped': (
        'declines a window it cannot parse rather than throwing',
    ),
    'PAIRS 5. the comparison keeps the words that carry no subject': (
        'refuses two prompts that differ only in their function words',
        'drops every word the published list names, so the list and the code are one definition',
    ),
    'PAIRS 6. a CJK prompt tokenises to nothing': (
        'reads a CJK prompt as tokens rather than as nothing',
    ),
    'PAIRS 7. a set of one case reports zero duplicates instead of no pair': (
        'says that a set of one case offered no pair at all',
    ),
    'CLIREF 1. the flag lookup loses its word boundary': (
        'does not accept a longer flag as documentation of a shorter one',
    ),
    'CLIREF 2. an implemented-but-undocumented command stops being reported': (
        'refuses a command the binary implements but the reference omits',
    ),
    'CLIREF 3. a documented-but-unimplemented command stops being reported': (
        'refuses a section heading for a command the binary does not implement',
    ),
    'CLIREF 4. a flag the reference never mentions stops being reported': (
        'refuses a reference that documents no flag at all',
    ),
    'CLIREF 5. only the first disagreement is reported': (
        'reports every disagreement rather than stopping at the first',
    ),
    'RCAEVAL 1. --check stops comparing the descriptor file': (
        'refuses a file that has drifted from the corpus',
    ),
    'RCAEVAL 2. a non-directory entry at the top level is treated as a suite': (),
    'RCAEVAL 3. the per-suite tally drops the suites with no cases': (
        'skips a fourth suite, and its on-demand tally branch is therefore dead',
    ),
    'RCAEVAL 4. the run level is read from one directory deeper': (
        'recovers a service whose name contains hyphens',
    ),
}


EXPECTED_SURVIVORS: dict[str, str] = {
    "RCAEVAL 2. a non-directory entry at the top level is treated as a suite": (
        "redundant with the `try { readdirSync(suitePath) } catch { continue }` "
        "below it: reading a file as a directory throws ENOTDIR and the catch "
        "skips the same entries, so no input can separate the two"
    ),
}

# The bytes each gate is restored to. Captured once, before any mutation, so the
# restore check compares against a copy taken from a tree nothing has touched --
# reading the file again at the end would compare a mutation against itself.
ORIGINALS: dict[str, str] = {
    script: (REPO / script).read_text()
    for _, script, _, _, _ in INJECTIONS
}


def _measure(write_witnesses: bool = False) -> int:
    """Measure every injection, aiming each at the test that noticed it last time.

    `write_witnesses` turns the aim off and writes the table from this run's own
    failures. Both halves are the same measurement -- a run that decides each row
    against its whole file -- because that is the only run that can say which test
    noticed: an aimed run reports the failures of a test that was chosen for it.
    """
    results: list[tuple[str, str, list[str], float]] = []
    caught = survived = inert = timed_out = unparseable = unattributed = 0
    # A verdict, not the size of EXPECTED_SURVIVORS. A declared survivor whose guard
    # starts to hold is judged CAUGHT (an empty witness makes any red a catch), so the
    # declaration and the verdict part company; printing the declaration beside the
    # other six counts would claim one more verdict than the battery ran and count that
    # row twice. Incremented only on the REDUNDANT path below, like every other count.
    redundant = 0
    aimed_held = aimed_missed = 0
    missed_as: dict[str, int] = {}
    observed: dict[str, list[str]] = {}
    timings: dict[str, float] = {}
    slowest: tuple[float, str] = (0.0, "")
    total_seconds = 0.0

    def attempt(path: Path, original: str, mutated: str, test_file: str, aim: "str | None"):
        """Write the mutation, run the test file (aimed at `aim` when given), restore.

        The restore is in a `finally` around the run rather than after it, so a run the
        bound kills still puts the gate back: this battery rewrites the scripts the rest
        of the job executes, and finding 84 is what happens when it does not.
        """
        try:
            path.write_text(mutated)
            try:
                status, output, elapsed = run_tests(test_file, aim)
            finally:
                path.write_text(original)
            return status, output, elapsed
        except subprocess.TimeoutExpired:
            return None

    assert_vitest_is_callable()
    # The table is reconciled before a single file is written: an injection with
    # no witness would silently accept any red, which is the state this round
    # measured its way out of.
    aims = {name: aim_pattern(titles) for name, titles in read_aim_rows().items()}
    reconcile = verify_expectations(writing=write_witnesses)
    if reconcile != 0:
        return reconcile
    lock_fd = acquire_exclusive_lock()

    try:
        for name, script, test_file, mutation, description in INJECTIONS:
            path = REPO / script
            original = path.read_text()
            try:
                mutated = mutation(original)
            except AssertionError as exc:
                print(f"INERT    {name}")
                print(f"         -- the anchor no longer matches: {exc}")
                inert += 1
                results.append((name, "INERT", [], 0.0, {"diagnosis": "anchor_missing"}))
                continue

            if mutated == original:
                print(f"INERT    {name}")
                print("         -- the mutation changed nothing")
                inert += 1
                results.append((name, "INERT", [], 0.0, {"diagnosis": "mutation_was_a_noop"}))
                continue

            # Asked before the tests run, because the answer decides whether the
            # test run can decide anything. A script that does not parse fails
            # every test in the file that imports it, which is the same exit
            # status and the same shape of failure as a real catch.
            #
            # A TypeScript subject is not asked here. `node --check` reads the file as
            # JavaScript, so every type annotation in it is a syntax error and the answer
            # would be "no" for every mutation -- a verdict about the tool rather than about
            # the edit. For those rows the runner's own transform failure decides, which
            # `attribute` reads before it looks at a single witness. The suffix decides which
            # question is answerable, so it is read rather than assumed.
            if pathlib.Path(script).suffix in {".ts", ".tsx"}:
                loads, parse_error = True, ""
            else:
                loads, parse_error = parses(script, mutated)
            if not loads:
                print(f"UNPARSEABLE {name}")
                print(f"         expecting: {description}")
                print(f"         -- the mutated script no longer parses: {parse_error}")
                print("            Every test in the file fails on that alone, so the red is")
                print("            not evidence about this guard. The mutation is wrong, not")
                print("            the test.")
                unparseable += 1
                results.append((name, "UNPARSEABLE", [], 0.0, {"diagnosis": "the mutated script does not parse", "parse_error": parse_error}))
                continue

            # The aim, and the loop that is the whole of its honesty.
            #
            # `plans` is one entry per run this injection may cost. An injection with a
            # witness is tried aimed first; a row whose aim does not decide it is then
            # measured exactly as it was before this round -- the whole file -- because a
            # green aimed run is evidence of nothing (the tests the aim skipped never ran)
            # and a red one on another test says the aim matched something, not that the
            # guard is pinned. When the writing mode is on, nothing is aimed: a table
            # built from aimed runs would record its own aims and could never repair a
            # witness that had been renamed away.
            aim = None if write_witnesses else aims.get(name)
            plans: list["str | None"] = [aim, None] if aim is not None else [None]
            decided: "tuple[int, str, float, str, list[str]] | None" = None
            for plan in plans:
                outcome = attempt(path, original, mutated, test_file, plan)
                if outcome is None:
                    print(f"TIMEOUT  {name}")
                    print(f"         expecting: {description}")
                    print(f"         -- the test run exceeded {PER_INJECTION_TIMEOUT_S}s. This is not a")
                    print("            verdict about the guard: nothing was decided about whether")
                    print("            the test fails without it. Reported separately from")
                    print("            SURVIVED because the two call for opposite repairs.")
                    timed_out += 1
                    results.append((name, "TIMEOUT", [], 0.0, {"diagnosis": "timeout"}))
                    break
                status, output, elapsed = outcome
                total_seconds += elapsed
                if elapsed > slowest[0]:
                    slowest = (elapsed, name)
                verdict, unresolved = attribute(
                    name, EXPECTATIONS, status, failed_count(output), failing_tests(output), transform_failure(output)
                )
                if plan is not None and verdict != W.CAUGHT:
                    aimed_missed += 1
                    missed_as[verdict] = missed_as.get(verdict, 0) + 1
                    print(f"         aim missed ({verdict.lower()}): the whole file decides  [{elapsed:.1f}s]")
                    continue
                if plan is not None:
                    aimed_held += 1
                decided = (status, output, elapsed, verdict, unresolved)
                break
            if decided is None:
                continue
            status, output, elapsed, verdict, unresolved = decided

            # Computed once, used by every verdict below. It is the quantity that
            # separates "the guard is not guarded" from "the runner decided
            # nothing", and it goes into the report as well as the console --
            # printing it to the log was not enough, because the log is the
            # channel this project cannot read.
            collected = collected_count(output)
            basis = collected_basis(output)
            why = diagnosis(status, output, collected)

            names = failing_tests(output)
            if verdict != 'NO_RED':
                if verdict == W.UNPARSEABLE:
                    print(f"UNPARSEABLE {name}")
                    print(f"         expecting: {description}")
                    print(f"         -- the mutated script no longer loads: {unresolved[0][:110]}")
                    print("            Every test in the file fails on that alone, so the red")
                    print("            is not evidence about this guard.")
                    unparseable += 1
                    results.append((name, "UNPARSEABLE", names, elapsed, {"tests_run": collected, "tests_run_basis": basis, "exit_status": status, "diagnosis": "the mutated script does not load", "parse_error": unresolved[0], "output_tail": output_tail(output)}))
                    continue
                if unresolved:
                    print(f"UNATTRIBUTED {name}")
                    print(f"         expecting: {description}")
                    print("         -- the suite went red, but the failure does not name the")
                    print("            test(s) this injection is declared to break, so the red")
                    print("            is not evidence about this guard:")
                    for witness in unresolved:
                        print(f"              missing: {witness}")
                    print(f"         failing:   {len(names)} test(s), first: {names[0] if names else '(unnamed)'}  [{elapsed:.1f}s]")
                    unattributed += 1
                    results.append((name, "UNATTRIBUTED", names, elapsed, {"tests_run": collected, "tests_run_basis": basis, "exit_status": status, "diagnosis": why, "missing_witnesses": unresolved, "output_tail": output_tail(output)}))
                else:
                    print(f"CAUGHT   {name}")
                    print(f"         expecting: {description}")
                    print(f"         failing:   {len(names)} test(s), first: {names[0] if names else '(unnamed)'}  [{elapsed:.1f}s]")
                    caught += 1
                    # What the next run aims at, recorded from a run that decided this
                    # row against its whole file. It is written only by `--witnesses`;
                    # recording it always costs nothing and makes the report readable
                    # without a second run.
                    observed[name] = witness_titles(name, output)
                    timings[name] = elapsed
                    results.append((name, "CAUGHT", names, elapsed, {"tests_run": collected, "tests_run_basis": basis, "exit_status": status, "diagnosis": why, "output_tail": output_tail(output)}))
            elif name in EXPECTED_SURVIVORS:
                print(f"REDUNDANT {name}")
                print(f"         expecting: {description}")
                print(f"         -- {EXPECTED_SURVIVORS[name]}  [{elapsed:.1f}s]")
                redundant += 1
                results.append((name, "REDUNDANT", [], elapsed, {"tests_run": collected, "tests_run_basis": basis, "exit_status": status, "diagnosis": why, "output_tail": output_tail(output)}))
            else:
                print(f"SURVIVED {name}")
                print(f"         expecting: {description}")
                print("         -- the test file stayed green, so it does not guard this")
                print(_diagnose(status, output))
                print(f"         [{elapsed:.1f}s]")
                survived += 1
                results.append((name, "SURVIVED", [], elapsed, {"tests_run": collected, "tests_run_basis": basis, "exit_status": status, "diagnosis": why, "output_tail": output_tail(output)}))

    finally:
        # Releasing must not be able to change the verdict. `unlink` on a file
        # that is already gone raises `FileNotFoundError`, and an exception
        # raised inside `finally` replaces the in-flight result -- so a battery
        # that had just caught every injection would exit with a traceback
        # instead of its summary. `missing_ok` states that the goal is "the lock
        # is not there afterwards", not "this call removed it".
        os.close(lock_fd)
        LOCK_PATH.unlink(missing_ok=True)

    summary = {
        "caught": caught,
        "survived": survived,
        "inert": inert,
        "timed_out": timed_out,
        "unparseable": unparseable,
        "unattributed": unattributed,
        "redundant": redundant,
        "total_seconds": round(total_seconds, 1),
        "slowest": {"seconds": round(slowest[0], 1), "injection": slowest[1]},
        "aimed": {"held": aimed_held, "missed": aimed_missed, "missed_as": missed_as},
    }

    print()
    print(
        f"{caught} caught, {survived} survived, {inert} inert, "
        f"{timed_out} timed out, {unparseable} unparseable, {unattributed} unattributed, "
        f"{redundant} redundant (expected)"
    )
    # The aim's own line, because a witness that has stopped existing looks exactly like
    # a battery that got slower -- and the repair for one is a table rebuild while the
    # repair for the other is nothing at all. `missed_as` names *how* each miss missed,
    # because "the aim ran nothing" (a renamed title) and "the aim ran and the file
    # stayed green" (a guard no longer pinned) are opposite findings.
    print(
        f"aim: {aimed_held} held, {aimed_missed} missed"
        + (f" ({', '.join(f'{k.lower()} {v}' for k, v in sorted(missed_as.items()))})" if missed_as else "")
        + f", {len(INJECTIONS) - inert - aimed_held - aimed_missed} without a witness"
    )
    # The cost is printed because it is the one number that differs between the
    # machine this was written on and the machine it runs on, and the difference
    # is large enough to be mistaken for a verdict problem when it is not.
    print(
        f"time: {total_seconds:.1f}s across {len(INJECTIONS) - inert} injection(s); "
        f"slowest {slowest[0]:.1f}s ({slowest[1] or 'none'})"
    )
    if write_witnesses:
        # Written after the restore check would be too late: a run whose restore failed
        # is a run whose timings came from a tree it left mutated, and the table would
        # outlive the failure. So the table is written here, before anything can return,
        # and the restore verdict still decides the exit status.
        write_aim_table(
            WITNESSES_PATH,
            {name: tests for name, tests in observed.items() if tests},
            timings,
            note=(
                "one row per injection: the tests that failed when the injection was measured "
                "against its whole file, and what that run cost. Written by "
                "`python3 scripts/injection/gate-tests-battery.py --witnesses`; the run aims "
                "each injection at these titles and falls back to the whole file when the aim "
                "does not decide it."
            ),
        )
        # The path is printed relative to the tree when it is inside one, and as it is
        # when it is not. `relative_to` raises for a path outside the repository, and a
        # print that can raise is a print that can fail a run whose verdicts are already
        # in -- which is the one thing nothing after the measurement is allowed to do.
        try:
            shown = WITNESSES_PATH.relative_to(REPO)
        except ValueError:
            shown = WITNESSES_PATH
        print(f"aim table: written to {shown} ({len(observed)} injection(s))")
    restore_status = assert_source_restored()
    summary["restore_status"] = restore_status
    if restore_status != 0:
        write_report(results, summary)
        return restore_status
    if survived or inert or timed_out or unparseable or unattributed:
        print()
        print("Failures:")
        for name, verdict, *_ in results:
            if verdict in {"SURVIVED", "INERT", "TIMEOUT", "UNPARSEABLE", "UNATTRIBUTED"}:
                print(f"  {verdict}  {name}")
        write_report(results, summary)
        return 1
    write_report(results, summary)
    return 0



def main():
    """Measure inside the shared journal, so a killed run leaves nothing behind.

    The journal records every file this battery could mutate before it mutates one,
    and the next battery puts back whatever a dead run left. See `guard` in
    `_witnesses.py` for why the record is taken by subtree rather than by name.

    `--witnesses` rebuilds the aim table from this run. It is a flag on the same
    command rather than a second command so that the table is written by the run that
    decides every row against its whole file -- the only run that can say which test
    noticed -- and so that the reconcile-then-measure order is the same in both modes.
    """
    write_witnesses = "--witnesses" in sys.argv
    with W.guard("gate-tests-battery"):
        return _measure(write_witnesses=write_witnesses)


if __name__ == "__main__":
    if "--verify-expectations" in sys.argv:
        sys.exit(verify_expectations(probe="--probe" in sys.argv))
    sys.exit(main())
