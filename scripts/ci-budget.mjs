// What a CI job's step budgets have to satisfy, as functions and no verdict.
//
// ## The complaint, in one reading
//
// The batteries job spends 20 of its 30 minutes, and until this module existed every
// one of those minutes belonged to the **job**. A step-level bound is the thing that
// turns "the job timed out" -- a verdict naming fourteen steps -- into "this battery
// hung". GitHub has the key (`timeout-minutes` on a step) and this repository's plan
// reader already reads it; what it did not have was a number.
//
// ## Why the number is not written here
//
// A bound is a claim about how long a legitimate run takes, so it has to come from a
// run. `golden-master/ci-baseline.json` holds one recording, with the run id and the
// commit it came from, and `measure-ci-baseline.mjs` is the only thing that writes it.
// A baseline with no run in it is a number somebody remembered.
//
// The multiple is two, and the floor is three minutes. Two because the cost of a
// battery is a deterministic function of its mutation count and the suite -- the
// variance is the machine, not the work, and twice a measured run covers a runner
// twice as slow. Three because the floor covers what the baseline cannot see: a cold
// `apt-get update`, a first-time build, a runner whose cache missed. Both are stated
// rather than tuned: a bound that has to be raised after it fires was wrong, and the
// honest response is to measure again rather than to add slack.
//
// ## The rule that makes the number mean something
//
// A bound that cannot expire before the job's own budget is a number with no effect:
// the job dies first and the message still names nothing. So the last rule is
// arithmetic over the recording, and it is a rule about the **sum**: every step dies at
// its own bound, so a job whose bounds add up to more than its ceiling can reach the
// ceiling with every step still inside its own, and the verdict names the job. That is
// what decides whether a `timeout-minutes` here is a bound or a decoration. Until
// v3.129 the rule asked it one bound at a time, which is finding 619.
//
// ## What the fix looked like once it was read as a property (v3.48)
//
// Every rule above was written for the job that had actually timed out, and the
// recording named that job: `batteries`. Two blind spots followed, and neither was
// visible while one job happened to have bounds.
//
// The first is that **a job with no bounds was never asked whether it should have
// them**. The `verify` job spends nine minutes across eleven steps and names none of
// them, so a hang in coverage is reported as "the job timed out" -- the exact sentence
// this module exists to replace, in the job next door. That is now `R3`, and it asks
// the question of every job in the workflow rather than of the one that failed once.
//
// The second is that a recording of one job cannot describe a workflow with two. The
// file now holds every job, keyed by the workflow's own job id, and `R2` compares the
// two sets in both directions -- so a job added tomorrow is a red gate until somebody
// measures it, which is the only way the numbers stay numbers.
//
// ## The fifth question, which no number in the recording can answer (v3.49)
//
// Every rule above compares the recording against the workflow and against itself, and
// all of them can pass on a recording of a tree that is no longer the one shipping. That
// is not hypothetical: the round that gave the recording its job coverage shipped at
// `91e320884`, the ledger gained a row citing run `41677264353`, and the recording stayed
// at `41670923224`. Nothing refused it, and nothing could -- a stale recording is made of
// real measurements of a real tree, and the only thing wrong with it is *when*.
//
// The ledger is the second opinion, because it is where a round writes down which run it
// ended on. So the last rule is not about a bound at all: the recording may not be older
// than the newest run the ledger reports, and the ledger's newest row has to name a run,
// because otherwise there is nothing to compare against and the silence looks like
// agreement. `ledger-runs.mjs` does the reading; the rule is `R7`.
//
// ## The fourth thing the arithmetic says
//
// Adding `R3` to a shipped tree immediately refuses more than a missing bound: it
// refuses bounds that cannot fit. A step measured at 536 s wants a bound of 18
// minutes, and a job budget of 15 cannot hold it; a job whose heavy steps measure
// 479 s and 416 s wants 30 minutes of bounds in a job that has 25. Neither is a
// reason to add slack -- it is the arithmetic saying that one job is doing too much
// for one budget, and the repair is another job. That is why this round splits the
// batteries in two instead of raising their ceiling.
//
// ## The step that has not run yet (v3.52, finding 405)
//
// Every rule above compares a bound with a measurement, and a workflow that adds a
// step has none -- by construction, because the measurement is of a run of the
// workflow. So the gate refused every new step, and the round that needed one folded a
// second battery into an existing step's command and left the step's name describing
// half of what it ran (finding 403). A name narrower than its command is the same
// defect the step bound exists to remove, one level down: the verdict names a battery
// that is not the one that hung, and a reader who trusts the name reads a green line
// about a command it never ran.
//
// The repair is not to let a step be unbounded. It is to let the tree say **which step
// it added and what it will be bounded at**, in a file of its own, so that the first
// run that measures the step is the run that deletes the sentence.
// `golden-master/ci-declarations.json` holds those sentences, and `R8` is what each has
// to satisfy:
//
// - the step exists in the job it names, and the recording does not measure it -- a
//   declaration that outlives its measurement is a bound nobody ever checked against a
//   run, which is the thing `R2` refuses;
// - the bound is the one the workflow declares, not one the declaration invents, and it
//   satisfies the floor -- the rules that do not need a measurement still apply;
// - its bound would still expire before the job does, computed from the measurements of
//   the steps in front of it, because that arithmetic is about the position rather than
//   about this step's cost;
// - it is the **last** step of its job that is not measured. Anywhere else and every
//   bound after it would be argued from a sum with a hole in it, and the deadline would
//   be short by an unknown number of seconds;
// - it carries an argument. A declaration is a claim about work the repository has
//   decided to do, and a claim with no words is a shrug with a filename.
//
// `R4`'s multiple is the one rule with nothing to stand on, and it is the one rule that
// is answered last: the recording this file exists to make possible is a measurement of
// that step, so the round after this one is refused if the bound was too small. That is
// a refusal a person can act on, unlike the standing refusal of every new step.
//
// The lifetime is one recording, and it is structural rather than promised. The only
// writer of the recording is `measure-ci-baseline.mjs`, which refuses to write a
// reading that does not include every step of the workflow. So the first refresh after
// a declaration measures it, and `R7` forces a refresh on every round that cites a run.
//
// ## The day the bound was not sized from (v3.55, finding 423)
//
// Every rule above divides by one number: the seconds the current recording has for the
// step. v3.54 spent three quarters of a round discovering what that costs. A bound of
// twelve minutes was placed on `Lint` from a reading of **347 s** -- twice 347 is 694,
// comfortably inside 720 -- and three runs later the same step, doing the same work on
// a slightly slower machine, measured **361 s**, where twice is 722 against a bound of
// 720. Nothing had changed but the day.
//
// The recording cannot answer that complaint, because it holds one day by construction:
// it is the reading of the run a round cites, and taking every reading is not what a
// baseline is for. So the tree keeps a **history** -- `golden-master/ci-readings.json`,
// appended by the same recorder that writes the recording -- and `R10` divides by the
// worst day in it rather than by the last one:
//
// - the history's newest reading is the recording's run, in both directions, because a
//   reading that was taken and not written down is a day no bound can see, and a
//   reading newer than the recording describes a tree the recording has moved past;
// - the two files are compared step by step for that run -- one measurement, two files,
//   and a history that has been edited by hand is refused for disagreeing;
// - a bound is at least twice the **slowest reading of the command it bounds**, taken
//   from any run in the history and from any job that ran it.
//
// That last clause is the one the evidence forced. The steps that install the shells the
// suite cross-checks against are bounded at three minutes in five jobs, and in run
// `42172498744` the same command took **153 s** in one job and **8 s** in another --
// because its cost belongs to a package mirror, not to the job that asked for it. Sizing
// each job's bound from its own fast day is a bound that fires on a slow one, which is
// the defect `R4` exists to remove, one level down. So the series is keyed by the
// command: a step with no `run` of its own -- an action -- is keyed by its name, because
// the action is what costs and its name is the only handle the workflow offers.
//
// `R4` survives all of it. It is the answer when there is no history to consult, and it
// is the reason a reading of the tree under test is still taken: `R10` compares a bound
// with the days already recorded, and the day just recorded is one of them.

import { timeoutOf } from './gate-steps.mjs';

/**
 * How long a declaration's argument has to be.
 *
 * The same threshold `gate-sites.json` puts on the description of a mutant, for the
 * same reason: the point is not the number, it is that a sentence of forty characters
 * says what a step is for and a sentence of five says "battery".
 */
export const WHY_LENGTH = 40;

/** The multiples and the floor. Stated here, quoted by the gate and by the tests. */
export const MULTIPLE = 2;
export const FLOOR_MINUTES = 3;

/**
 * What one job's prefix is allowed: the floor, spent once per job rather than once per step.
 *
 * The floor's own argument is unchanged -- a cold package index, a missed cache, a first
 * build are what a measurement cannot see -- and what this round changed is **how many of
 * them a job can have**. A runner is cold once. Four bounded setup steps at three minutes
 * each do not describe four cold runners; they describe one, and three guesses.
 *
 * It is the same number as the floor and a different quantity, which is why it is named
 * separately: the floor is a property of the cold runner, this is the **unit** a job buys
 * it in, and a rule that kept one name for both would make the next reader think the
 * allowance is a per-step number that happens to be shared (finding 622).
 */
export const PREFIX_MINUTES = FLOOR_MINUTES;

/**
 * The ceiling a job has when it declares none.
 *
 * GitHub's own limit is six hours, and it is a ceiling like any other: the number a job's
 * death is charged to when no step bound fires first. `R13` compares against it rather than
 * falling silent, because a job whose bounds do not fit six hours is a job that can only die
 * without a name -- the one verdict every rule here exists to replace. Every job of the
 * shipped workflow declares its own, so this branch is about a workflow that has not been
 * written yet.
 */
export const GITHUB_CEILING = 360;

/**
 * The only keys a promise about a whole job may carry (v3.54, P17).
 *
 * `R8` let a tree declare a *step* the recording had not measured, and the shape was
 * honest because every field it wrote was already in `ci.yml`. A whole job is the same
 * shape one level up, with one difference that is not a detail: the job's budget is part
 * of `R6`'s comparison, so there is nothing for a new job to be compared with, and the
 * only thing a round can say about it is what it has decided -- its id, the ceiling it
 * wrote into `ci.yml`, the bound on every step, and why. A second, a run id, a commit, a
 * date or a ratio is a measurement, and the round writing this file has watched none of
 * them happen. That is why this is a whitelist rather than a documented convention: an
 * extra key is refused by name, and the refusal is the one failure shape a local
 * apparatus can produce about a budget that only CI can spend.
 *
 * `R9` deliberately computes no deadline. `R5` needs the seconds of the steps in front
 * of a bound, and every step of a job that has never run is unmeasured -- the sum has no
 * terms. The first green run supplies them, and `R4`/`R5` settle the numbers then. A
 * rule that argued a deadline from the *bounds* would be claiming to know how long a
 * runner spends in steps it has never seen, which is the forgery the whitelist refuses.
 */
export const JOB_PROMISE_KEYS = ['job', 'timeoutMinutes', 'steps', 'why'];
export const STEP_PROMISE_KEYS = ['name', 'minutes'];

/**
 * The steps of one job, in order, with the budget each declares.
 *
 * `inheritedFrom` says **where a step's bound comes from**, and it has four values
 * because there are four answers: `'step'` when the step writes its own
 * `timeout-minutes`, `'prefix'` when the step is one of the leading steps every job of
 * the workflow shares (the checkout, the two setups, the install -- finding 622) and the
 * job's single allowance answers for it, `'job'` when the only number above it is the
 * job's, and `null` when nothing bounds it at all.
 *
 * It had three, and the two this round separated were `'prefix'` and `'job'`: a step the
 * job bounds with a per-step number and a step the job bounds with one allowance for the
 * whole prefix were the same value, so a reader could not tell a job that had argued
 * twelve separate bounds from one that had argued none (finding 622).
 *
 * It used to have two, and `null` meant both of the last two. A step the job bounds and
 * a step nothing bounds were the same value, so every reader downstream -- the summary's
 * count, the rule that refuses a job bounding some of its steps and not others -- saw one
 * population where the workflow has two. The summary said `62 of 83 step(s) bounded` for
 * a workflow whose unbounded steps were zero, and a reader who subtracted was told 21
 * steps run unbounded. Finding 595.
 */
export function stepsOf(workflow, job) {
  const prefix = prefixOf(workflow, job);
  return workflow.steps
    .filter((step) => step.job === job)
    .map((step, index) => {
      const own = step.values?.['timeout-minutes'] ?? '';
      const resolved = timeoutOf(own, step.jobTimeout ?? '');
      const jobBound = (step.jobTimeout ?? '') !== '';
      const inPrefix = index < prefix.length && prefix[index] === step.name;
      return {
        name: step.name,
        run: step.run,
        // The action a step with no `run:` of its own uses (`O-132`). Carried through because the
        // identity `commandOf` builds is the action **and its version**, and a reader that kept only
        // the name could not tell `actions/checkout@v3` from `@v4`.
        uses: step.uses ?? null,
        minutes: resolved.minutes,
        inheritedFrom: own !== '' ? 'step' : inPrefix ? 'prefix' : jobBound ? 'job' : null,
        inPrefix,
        error: resolved.error,
      };
    });
}

/**
 * The leading steps every job of the workflow shares, name and command both.
 *
 * This is the **prefix**: everything a run spends before the job's first real step, and
 * the reason finding 622 exists. It is derived rather than declared, and derived from the
 * one property that makes a step setup rather than work -- the other jobs do the same
 * thing in the same position. A step that only this job runs is that job's work, whatever
 * its name says; a step all eight run identically is what it costs to have a runner at all.
 *
 * The command is compared with the name because a name is not a claim: two jobs can both
 * call a step `Build` and run different commands, and a rule that read the name alone would
 * hand them both an allowance for work they do not share.
 *
 * A workflow of one job has no prefix. There is nothing for its steps to be common *with*,
 * and a prefix of "every step" would excuse a single-job workflow from bounding anything --
 * the degenerate case that would make this rule a hole rather than a rule.
 */
const SHARED_PREFIX = new WeakMap();

/** Private: `prefixOf` is what the module offers, and a caller that wanted the workflow-wide
 * answer instead would be asking a question about other jobs than the one it is judging. */
function sharedPrefixOf(workflow) {
  const cached = SHARED_PREFIX.get(workflow);
  if (cached !== undefined) return cached;
  const jobs = jobsOf(workflow);
  const shared = [];
  if (jobs.length >= 2) {
    const perJob = jobs.map((one) => workflow.steps.filter((step) => step.job === one.id));
    for (let index = 0; ; index += 1) {
      const at = perJob.map((steps) => steps[index]);
      if (at.some((step) => step === undefined)) break;
      // `commandOf` rather than the raw `run:`, so that a `uses:` step is compared by the action it
      // runs instead of by its name alone (`O-132`). The docstring above says "name and command both"
      // and, until v3.148, compared the name and an empty string for every action step: the one kind
      // of step the workflow writes most often was the one kind whose command this rule never read.
      const signatures = at.map((step) => `${step.name}\u0000${commandOf(step)}`);
      if (new Set(signatures).size !== 1) break;
      shared.push(at[0].name);
    }
  }
  SHARED_PREFIX.set(workflow, shared);
  return shared;
}

/**
 * One job's prefix: the leading run of its steps that the whole workflow shares.
 *
 * A job can be shorter than the shared prefix, or diverge part-way -- `backend` has no
 * `Install the shells the suite cross-checks against`, so its prefix stops one step
 * earlier than the other seven. The function returns names rather than steps because the
 * caller already has the steps and needs only to know which of them are in it.
 */
export function prefixOf(workflow, job) {
  const shared = sharedPrefixOf(workflow);
  const own = workflow.steps.filter((step) => step.job === job);
  const names = [];
  for (let index = 0; index < shared.length; index += 1) {
    if (own[index]?.name !== shared[index]) break;
    names.push(shared[index]);
  }
  return names;
}

/**
 * The seconds one job's prefix is allowed, which is the floor, spent once.
 *
 * A job's prefix may be four steps long or six; the allowance does not grow with it,
 * because the thing the allowance is for does not either: a runner is cold once. That is
 * the whole finding -- three minutes per step bought fourteen separate cold runners in a
 * job that can have one, and the ceiling paid for thirteen of them that cannot happen.
 */
export function allowanceSecondsOf(workflow, job) {
  return prefixOf(workflow, job).length === 0 ? 0 : PREFIX_MINUTES * 60;
}


/**
 * The jobs of the workflow, in the order they are written.
 *
 * A fallback covers a workflow read before `gate-steps.mjs` collected job names:
 * the ids are derived from the steps, in first-appearance order, with no name and no
 * budget. It exists so this module answers about a workflow object it was handed by
 * an older reader rather than throwing on it.
 */
export function jobsOf(workflow) {
  if (Array.isArray(workflow.jobs) && workflow.jobs.length > 0) return workflow.jobs;
  const ids = [];
  for (const step of workflow.steps ?? []) {
    if (step.job !== undefined && step.job !== null && !ids.includes(step.job)) ids.push(step.job);
  }
  return ids.map((id) => ({ id, name: '', timeoutMinutes: timeoutOf(undefined, '').minutes }));
}

/** The measured seconds of one recorded step, or null when the recording is silent. */
function secondsOf(record, name) {
  const value = (record?.steps ?? {})[name];
  return typeof value === 'number' ? value : null;
}

/**
 * The seconds the bounds inside one job allow, added up -- the number a ceiling has to hold.
 *
 * This is the quantity finding 619 is about, and it went uncomputed for the life of `R12`.
 * A step cannot spend more than its own bound, because the bound is what ends it, so a job
 * whose every step is bounded **cannot outlive this sum** plus the seconds that belong to no
 * step. `R5` asked the same question one step at a time -- "does this bound expire before the
 * job does" -- and answered it from the seconds measured in front of the bound. That is a
 * weaker test than it looks: it passes on a job whose bounds add up to twice its ceiling,
 * because no single bound is late, and the job still dies at the ceiling with every step
 * inside its own bound. `batteries` was exactly that shape: **83** minutes of bounds under a
 * **34**-minute ceiling, the last bound expiring at 24.
 */
export function boundsSecondsOf(workflow, job) {
  let seconds = 0;
  for (const step of stepsOf(workflow, job)) {
    if (step.inheritedFrom === 'step') seconds += step.minutes * 60;
  }
  return seconds;
}

/**
 * The least ceiling a job can hold and still die at a step rather than at the job.
 *
 * Two terms, and the larger one wins, so the answer says **which term won** -- a reader of a
 * refusal has to know whether they are being told the job is doing too much for one budget or
 * that its ceiling refuses a slow runner.
 *
 * **Twice the slowest day** is the rule finding 605 wrote: a runner twice as slow must finish
 * rather than be refused for being slow. **The bounds plus the seconds no step spends** is the
 * rule finding 619 wrote: every step dies at its own bound, so the sum of them -- plus what the
 * runner spends outside any step -- is the longest the job can legitimately live. The overhead
 * is doubled for the same reason the bounds are: a runner twice as slow also sets up twice as
 * slowly, and each bound already holds its own multiple.
 *
 * The second term is not the first one's refinement -- it is the one that closes the gap
 * between them. Whenever every step is bounded the sum is at least twice the day, because each
 * bound is at least twice its step's slowest reading; so the day term survives for exactly the
 * jobs that lean on their ceiling: the one-step jobs `R3` excuses, and the jobs whose steps
 * carry no bound at all.
 */
export function ceilingNeedOf(daySeconds, boundsSeconds, overheadSeconds) {
  const byBounds = boundsSeconds + MULTIPLE * overheadSeconds;
  return byBounds >= MULTIPLE * daySeconds
    ? { seconds: byBounds, term: 'bounds' }
    : { seconds: MULTIPLE * daySeconds, term: 'day' };
}

/**
 * The declarations file, read into the shape the rules work in.
 *
 * Returns a map of job id to a map of step name to the promise made about it, plus the
 * sentences for everything that cannot be read at all. Two things are deliberately not
 * errors here: a missing file, because having no declaration is the normal state and
 * the state the round after this one is in; and an entry whose *step* the workflow does
 * not have, because that check needs the job's steps and belongs with the job.
 *
 * The shape checks are here rather than at the call site for the reason `stepsOf` is:
 * one reader, one verdict, and a test that can call it with nothing but a workflow.
 */
export function readDeclarations(workflow, declarations) {
  const declared = new Map();
  const jobs = new Map();
  /**
   * The steps that changed jobs, keyed `job/step`, each holding the job whose recording
   * measured its seconds.
   *
   * A recording is keyed by job, so the entry a step leaves behind when it moves is, by
   * `R2`, an entry that job no longer has -- "a recording that outlives its step describes
   * a tree that no longer exists". The sentence is right and the state it refuses is real:
   * a job's wall clock is the sum of its steps, so rebalancing two queues means moving a
   * step between them. Without a way to say that, the only repair was to land the move in
   * a commit whose gate is red and re-record after the run -- which is the one thing this
   * repository does not do. A move is therefore a promise of the same kind as `R9`'s job
   * promise: it names where the seconds came from, it stands for exactly the round that
   * makes the move, and the run that measures the step in its new job deletes it.
   */
  const moves = new Map();
  const errors = [];
  if (declarations === null || declarations === undefined) return { declared, jobs, moves, errors };
  const ids = new Set(jobsOf(workflow).map((job) => job.id));

  /**
   * A file may carry either kind of promise, or both. `declared` used to be mandatory
   * because it was the only kind; a file with only job promises is now a normal shape,
   * and a file with neither kind is a file that says nothing -- the state of not having
   * the file, wearing a filename.
   */
  const hasSteps = Array.isArray(declarations.declared);
  const hasJobs = Array.isArray(declarations.jobs);
  const hasMoves = Array.isArray(declarations.moved);
  if (declarations.jobs !== undefined && !hasJobs) {
    errors.push(
      'the declarations file has no `jobs` list: a job promise has to be a list, one entry per ' +
        'job that no run has measured, or the key should not be there at all',
    );
  }
  if (declarations.moved !== undefined && !hasMoves) {
    errors.push(
      'the declarations file has no `moved` list: a step that changed jobs has to be a list, one ' +
        'entry per step, or the key should not be there at all',
    );
  }
  if (!hasSteps && declarations.jobs === undefined && declarations.moved === undefined) {
    errors.push(
      'the declarations file has no `declared` list, so no step in it can be read: write the ' +
        'list, or delete the file and let the recording speak for the tree',
    );
    return { declared, jobs, moves, errors };
  }
  const list = hasSteps ? declarations.declared : [];
  const jobList = hasJobs ? declarations.jobs : [];
  const moveList = hasMoves ? declarations.moved : [];
  if (list.length === 0 && jobList.length === 0 && moveList.length === 0 && errors.length === 0) {
    errors.push(
      hasJobs && !hasSteps && !hasMoves
        ? 'the declarations file declares no job: an empty `jobs` list describes the state of ' +
          'having no job promise, which is the state of not having the key -- delete it'
        : 'the declarations file declares nothing: an empty list describes the state of having no ' +
          'declarations, which is the state of not having the file -- delete it',
    );
    return { declared, jobs, moves, errors };
  }

  for (const entry of list) {
    const job = String(entry?.job ?? '');
    const step = String(entry?.step ?? '');
    const minutes = entry?.minutes;
    const why = String(entry?.why ?? '');
    const where = `\`${job} / ${step}\``;
    if (!ids.has(job)) {
      errors.push(
        `the declarations file names \`${job}\`, which is not a job of ci.yml: a promise about a ` +
          'job that does not exist is a promise about nothing',
      );
      continue;
    }
    if (!Number.isInteger(minutes) || minutes < FLOOR_MINUTES) {
      errors.push(
        `${where} is declared at ${String(minutes)} min: the floor is ${String(FLOOR_MINUTES)}, because ` +
          'a measurement cannot see a cold package index or a missed cache, and a declaration sees ' +
          'less than a measurement does',
      );
    }
    if (why.trim().length < WHY_LENGTH) {
      errors.push(
        `${where} is declared without an argument: say what the step is for in at least ` +
          `${String(WHY_LENGTH)} characters, because the round that reads this file is deciding ` +
          'whether to believe a number about work it has never seen run',
      );
    }
    const pending = declared.get(job) ?? new Map();
    if (pending.has(step)) {
      errors.push(`${where} is declared twice, so a reader cannot tell which bound is meant`);
      continue;
    }
    pending.set(step, { minutes, why });
    declared.set(job, pending);
  }

  for (const entry of moveList) {
    const job = String(entry?.job ?? '');
    const step = String(entry?.step ?? '');
    const from = String(entry?.from ?? '');
    const minutes = entry?.minutes;
    const why = String(entry?.why ?? '');
    const where = `\`${job} / ${step}\``;
    if (!ids.has(job) || !ids.has(from)) {
      const named = ids.has(job) ? from : job;
      errors.push(
        `the declarations file names \`${named}\`, which is not a job of ci.yml: a promise about a ` +
          'job that does not exist is a promise about nothing',
      );
      continue;
    }
    if (from === job) {
      errors.push(
        `${where} is declared as moved from \`${from}\`: a move from a job to itself is a second ` +
          'name for the entry the recording already holds, and the round that writes it has not ' +
          'decided where the step goes',
      );
      continue;
    }
    if (!Number.isInteger(minutes) || minutes < FLOOR_MINUTES) {
      errors.push(
        `${where} is declared at ${String(minutes)} min: the floor is ${String(FLOOR_MINUTES)}, because ` +
          'a measurement cannot see a cold package index or a missed cache, and a declaration sees ' +
          'less than a measurement does',
      );
    }
    if (why.trim().length < WHY_LENGTH) {
      errors.push(
        `${where} is declared without an argument: say what the step is for in at least ` +
          `${String(WHY_LENGTH)} characters, because the round that reads this file is deciding ` +
          'whether to believe a number about work it has never seen run',
      );
    }
    const pending = declared.get(job) ?? new Map();
    if (pending.has(step)) {
      errors.push(`${where} is declared twice, so a reader cannot tell which bound is meant`);
      continue;
    }
    // The move enters `declared` as well, because everything a promise owes once its step
    // is known -- the step exists, the bound matches the workflow's, and the entry expires
    // when the measurement arrives -- is the same work for both kinds.
    pending.set(step, { minutes, why, movedFrom: from });
    declared.set(job, pending);
    moves.set(`${job}/${step}`, { from, minutes, why });
  }

  /**
   * The job promises. The whitelist is the rule that makes this readable as a promise
   * rather than as a recording: an extra key is necessarily a measurement (a second, a
   * run id, a commit, a date, a ratio), and the round writing this file has watched none
   * of those happen. `R9` can therefore refuse the one forgery a local apparatus *can*
   * produce, while saying plainly that it cannot spend the budget itself.
   */
  for (const entry of jobList) {
    const job = String(entry?.job ?? '');
    const where = `\`${job}\``;
    if (!ids.has(job)) {
      errors.push(
        `the declarations file names \`${job}\`, which is not a job of ci.yml: a promise about a ` +
          'job that does not exist is a promise about nothing',
      );
      continue;
    }
    if (jobs.has(job)) {
      errors.push(`${where} is declared as a job twice, so a reader cannot tell which promise is meant`);
      continue;
    }
    const extra = Object.keys(entry ?? {}).filter((key) => !JOB_PROMISE_KEYS.includes(key));
    if (extra.length > 0) {
      for (const key of extra) {
        errors.push(
          `${where} carries \`${key}\`, which is a measurement: a job promise may only name what ` +
            "its writer can know -- its id, its budget, its steps' bounds, and why",
        );
      }
      continue;
    }
    const budget = entry.timeoutMinutes;
    if (!Number.isInteger(budget) || budget <= 0) {
      errors.push(
        `${where} promises a budget of ${String(budget)} min, which is not a positive integer: ` +
          'the number is the one ci.yml will enforce, not an estimate of a run',
      );
      continue;
    }
    const why = String(entry.why ?? '');
    if (why.trim().length < WHY_LENGTH) {
      errors.push(
        `${where} is declared without an argument: say what the job is for in at least ` +
          `${String(WHY_LENGTH)} characters, because the round that reads this file is deciding ` +
          'whether to believe a budget about work it has never seen run',
      );
      continue;
    }
    const promised = entry.steps;
    if (!Array.isArray(promised) || promised.length === 0) {
      errors.push(`${where} promises no steps, so its bounds are not written down`);
      continue;
    }
    const seen = new Set();
    const parsedSteps = [];
    let bad = false;
    for (const one of promised) {
      const name = String(one?.name ?? '');
      const stepExtra = Object.keys(one ?? {}).filter((key) => !STEP_PROMISE_KEYS.includes(key));
      if (stepExtra.length > 0) {
        for (const key of stepExtra) {
          errors.push(
            `\`${job} / ${name}\` carries \`${key}\`, which is a measurement: a step promise may ` +
              'only name the step and the bound ci.yml gives it',
          );
        }
        bad = true;
        continue;
      }
      if (name === '' || seen.has(name)) {
        errors.push(
          `\`${job}\` names the same step twice, so a reader cannot tell which bound is meant`,
        );
        bad = true;
        continue;
      }
      seen.add(name);
      const minutes = one.minutes;
      if (!Number.isInteger(minutes) || minutes < FLOOR_MINUTES) {
        errors.push(
          `\`${job} / ${name}\` is promised at ${String(minutes)} min: the floor is ` +
            `${String(FLOOR_MINUTES)}, and a step that has not run yet is the case the floor is for`,
        );
        bad = true;
        continue;
      }
      parsedSteps.push({ name, minutes });
    }
    if (bad) continue;

    // A job promise and the steps that arrived in the job are two promises about *different*
    // steps, and until `O-148` the file refused the pair outright. The refusal was written
    // when a job promise was the only way to describe an unmeasured job, so a step
    // declaration for the same job could only be a second, contradictory description of the
    // same gap. A **split** is the shape that was not imagined: the job is unmeasured because
    // it is new, and some of its steps were measured -- in the job they left. The job's own
    // budget is `R9`'s; the bounds of the steps that arrived are `R8`'s, and they are
    // measurements rather than promises. What remains refused is the overlap: one step owned
    // by both, which is two answers to one question.
    const arrived = declared.get(job) ?? new Map();
    const owned = parsedSteps.filter((one) => arrived.has(one.name));
    for (const one of owned) {
      errors.push(
        `${where} promises \`${one.name}\` and the step declarations also name it: one step, two owners, ` +
          'and a reader cannot tell which of the two bounds the runner will enforce',
      );
    }
    if (owned.length > 0) continue;
    jobs.set(job, { timeoutMinutes: budget, steps: parsedSteps, why });
  }

  return { declared, jobs, moves, errors };
}

/**
 * The command a step runs, which is what a bound is really about (v3.55, `R10`).
 *
 * A step with no `run` of its own uses an action, and the action is what costs. `Set up Node.js`
 * in two jobs is the same download and the same extraction, and it should not be timed twice as
 * if it were two different things -- so the handle is the action, not the job it sits in.
 *
 * ## The handle is the action **and its version** (`O-132`)
 *
 * Until v3.148 the handle was the step's **name**, which made `actions/checkout@v3` and
 * `actions/checkout@v4` one command: an upgrade of an action moved the program without moving the
 * identity, and the readings of the old program went on sizing the new one's bounds. The version
 * is not decoration -- it is which program ran -- and the file's own rule since v3.147 is that a
 * reading is a number beside the command that spent it.
 *
 * The name is not part of it, and dropping it is the other half of the same argument: a name is a
 * label, and a label survives a change of the line under it. A step renamed from `Check out` to
 * `Check out the tree` still runs the same action, and `R10` must go on seeing its history --
 * which is exactly what a name-keyed identity could not do.
 *
 * ## What the identity leaves out, and why that is not the same mistake
 *
 * An action's `with:` block and a step's `env:` are not in it. They are the parameters a command is
 * given, not the command, and the workflow already answers this way for `run:` steps: the same
 * `pnpm build` under two `env:` blocks is one series. The choice also errs in `R10`'s direction --
 * pooling two shapes of one action makes the denominator the slower of the two, while splitting
 * them would let the faster shape justify a smaller bound. This tree really does hold the pair:
 * `backend / Check out` clones shallow and the other seven jobs clone the full history, and they
 * are one series by that rule.
 *
 * The one limit worth stating: `uses: ./some-action` names a **path**, and the workflow does not
 * say what bytes are behind it. A local action whose code changed is two programs under one
 * identity, which no reading of the workflow can separate -- and no reading of it can say what
 * ran at all, so `budgetErrors` refuses a bound over such a step rather than pricing an identity
 * that moves with no file this reader sees (`O-133`). Nothing in this tree uses one.
 *
 * The whitespace of a `run:` block is collapsed because YAML folds it and a bound is not.
 */
export function commandOf(step) {
  const run = typeof step?.run === 'string' ? step.run.replace(/\s+/g, ' ').trim() : '';
  if (run !== '') return run;
  const uses = typeof step?.uses === 'string' ? step.uses.trim() : '';
  if (uses !== '') return `uses:${uses}`;
  return `step:${String(step?.name ?? '')}`;
}

/**
 * The history of readings, read into the shape the rules work in.
 *
 * Each entry is one run's measurement, and each step in it carries the seconds **and
 * the command those seconds were spent on**. The command is stored rather than resolved
 * through today's tree for one reason: a renamed step would otherwise lose its series,
 * and losing a series is losing the slow day that justified a bound. Storing it makes
 * each reading self-describing, which is what a log has to be to be a log.
 *
 * The errors are per entry and they are refusals rather than warnings: a reading with
 * no run, no commit, no date, no step, or a step with no seconds is a row a reader
 * cannot place, and `R10` compares bounds with rows.
 */
export function readReadings(file) {
  const rows = [];
  const errors = [];
  if (file === null || file === undefined) return { rows, errors };
  const list = file.readings;
  if (!Array.isArray(list)) {
    errors.push(
      'the readings file has no `readings` list: the history is one entry per run that measured the ' +
        'workflow, and a file that is not a list of them is a file no bound can be compared with',
    );
    return { rows, errors };
  }
  if (list.length === 0) {
    errors.push(
      'the readings file holds no reading: an empty history describes the state of having no history, ' +
        'which is the state of not having the file -- delete it, or fill it from a run that measured ' +
        'the tree',
    );
    return { rows, errors };
  }
  const seen = new Set();
  for (let index = 0; index < list.length; index += 1) {
    const entry = list[index] ?? {};
    const where = `the reading at position ${String(index + 1)}`;
    const run = entry.run;
    if (!Number.isInteger(run) || run <= 0) {
      errors.push(
        `${where} names no workflow run, so its seconds are numbers somebody typed: every reading is a ` +
          'run, and the run id is what makes it one',
      );
      continue;
    }
    // A run id is not a measurement (`O-114`). GitHub's re-run gives one run a second attempt, and
    // the second attempt's steps are different numbers about the same tree: keying the history by
    // run alone meant the pair could not be held, and `mergeReading` silently replaced the first
    // attempt's seconds with the second's -- a measurement overwritten by a measurement, with
    // nothing in either file saying which one it was. An absent `attempt` is 1, because every
    // reading taken before this field existed was of the only attempt there was.
    const attempt = entry.attempt === undefined ? 1 : entry.attempt;
    if (!Number.isInteger(attempt) || attempt < 1) {
      errors.push(
        `${where} names attempt ${String(attempt)} of run ${String(run)}: a run has attempts numbered ` +
          'from 1, and a reading that cannot say which attempt it measured describes two days at once',
      );
      continue;
    }
    if (seen.has(`${String(run)}#${String(attempt)}`)) {
      errors.push(
        `${where} is run ${String(run)}${attempt === 1 ? '' : ` attempt ${String(attempt)}`} a second ` +
          'time: one attempt is one measurement, and a reading held twice would be counted twice when ' +
          'the slowest day is looked up, so a bound would be argued from one day twice',
      );
      continue;
    }
    seen.add(`${String(run)}#${String(attempt)}`);
    if (!/^[0-9a-f]{40}$/.test(String(entry.commit ?? ''))) {
      errors.push(
        `run ${String(run)} names no commit, so a reader cannot tell which tree its seconds describe`,
      );
      continue;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(entry.measured ?? ''))) {
      errors.push(
        `run ${String(run)} has no measurement date: a reading that cannot be dated cannot be told from ` +
          'one taken before the machine pool changed',
      );
      continue;
    }
    const jobs = entry.jobs;
    if (jobs === null || typeof jobs !== 'object' || Array.isArray(jobs) || Object.keys(jobs).length === 0) {
      errors.push(
        `run ${String(run)} holds no job, so it measured nothing that a bound could be sized from`,
      );
      continue;
    }
    const steps = new Map();
    let bad = false;
    for (const [jobId, byStep] of Object.entries(jobs)) {
      if (
        byStep === null ||
        typeof byStep !== 'object' ||
        Array.isArray(byStep) ||
        Object.keys(byStep).length === 0
      ) {
        errors.push(
          `run ${String(run)} holds \`${jobId}\` with no step in it: a job entry with nothing measured ` +
            'reads as a job that took no time, which is not a thing a runner does',
        );
        bad = true;
        continue;
      }
      for (const [name, one] of Object.entries(byStep)) {
        const seconds = one?.seconds;
        const command = one?.command;
        if (!Number.isInteger(seconds) || seconds < 0) {
          errors.push(
            `\`${jobId} / ${name}\` in run ${String(run)} holds ${String(seconds)} seconds: a reading is ` +
              'a whole number of seconds, and zero is allowed because a step that ran and did nothing ' +
              'measurable took none',
          );
          bad = true;
          continue;
        }
        if (typeof command !== 'string' || command.trim() === '') {
          errors.push(
            `\`${jobId} / ${name}\` in run ${String(run)} does not say which command it timed, so its ` +
              'seconds cannot be compared with the bound of a step that runs the same command',
          );
          bad = true;
          continue;
        }
        steps.set(`${jobId}\u0000${name}`, { seconds, command, job: jobId, step: name });
      }
    }
    if (bad) continue;
    rows.push({ run, attempt, commit: entry.commit, measured: entry.measured, steps });
  }
  // Run, then attempt: one run's second attempt is a later measurement of the same tree, so it sorts
  // after the first rather than beside it, and the tail `R10` reads is the newest measurement.
  rows.sort(orderOf);
  return { rows, errors };
}

/**
 * Which of two readings is the older measurement: negative when `a` is older, zero when they are one
 * measurement, positive when `a` is newer.
 *
 * One run is not one measurement (`O-114`). A re-run keeps the run id and increments `run_attempt`,
 * so `run 100` names two days the machine spent, and subtracting the ids says they are the same day
 * -- which is what the recorder did when it decided whether a `--seed` was older than the recording
 * (`O-122`). It told a person that attempt 1 of the recorded run *is* the recording, so the one
 * measurement that is a same-tree pair could not be appended at all, and the pair is the whole of
 * what a bound's margin is measured against (finding 645).
 *
 * The two fields are not symmetric: a run id counts runs and an attempt counts re-runs of one, so
 * the comparison is lexicographic and the run is the high half. Every caller that orders readings
 * goes through here -- the sorts in `readReadings` and `mergeReading`, `R10`'s two directions, and
 * the recorder's two refusals -- so a rule about which day is newer can only answer one way. A
 * reading with no attempt is attempt 1, because that is what every row written before the field
 * existed measured, and a reading with no run at all is older than every reading that has one: a
 * comparator that answered `NaN` there would make `sort` order two rows by nothing, and the row
 * would then be named by whichever refusal happened to be reading it.
 */
export function orderOf(a, b) {
  return Number(a?.run ?? 0) - Number(b?.run ?? 0) || Number(a?.attempt ?? 1) - Number(b?.attempt ?? 1);
}

/**
 * How a sentence names one reading: its run, and its attempt when the run has more than one.
 *
 * `(run, attempt)` has been the identity of a reading since `O-114`, and the sentences that *name*
 * one kept naming the run (`O-121`, finding 646). A re-run keeps the run id and increments
 * `run_attempt`, so `run 100` is two measurements and a reader who opens it sees the latest: a
 * refusal that says `900 s in run 100` about attempt 2 sends them to a page where the step spent
 * 500 s. Every number in this file is one a reader can go and look at, and since a re-run the
 * coordinate that lets them look has two fields.
 *
 * Attempt 1 prints nothing, because that is what every reading written before the field existed
 * was, and `run 45393534319` still reads right for the 31 rows that have no attempt at all.
 *
 * Exported since `v3.144`: the recorder writes the recording's coordinate into its report and
 * prints both sides of its refusals, and a tool that named the day in its own words would be the
 * eighth sentence to name half a reading -- which is what finding 646 was.
 */
export function coordinateOf(one) {
  const attempt = one?.attempt ?? 1;
  return `run ${String(one?.run)}${attempt === 1 ? '' : ` attempt ${String(attempt)}`}`;
}

/**
 * One reading written into a history, newest last, one entry per attempt.
 *
 * Rewriting the same attempt replaces its entry rather than adding a second one: the recorder may
 * legitimately be run twice against one attempt -- after a failure, or to re-seed -- and a history
 * with two rows for one measurement would weight that measurement twice.
 *
 * The attempt is part of the identity (`O-114`). A re-run of a run is a **second attempt** of the
 * same run id, not a second run: keying by the id alone made the pair unwritable and let the second
 * attempt's seconds silently replace the first's, which is a measurement overwritten by a
 * measurement in the one file that is supposed to hold both.
 */
export function mergeReading(file, entry) {
  const existing = Array.isArray(file?.readings) ? file.readings : [];
  const kept = existing.filter(
    (one) => one?.run !== entry.run || (one?.attempt ?? 1) !== (entry.attempt ?? 1),
  );
  return {
    readings: [...kept, entry].sort(orderOf),
  };
}

/**
 * The middle of a series, as the two readings it lies between -- and the same reading twice when the
 * series has an odd length.
 *
 * `O-116` is why this exists: the axis a bound is measured against was printed at its two ends only,
 * so the number a capacity question is actually about -- what the command costs on the day it is
 * usually having -- was nowhere in the summary. For the step that carries this workflow's tightest
 * bound the ends are **16 s** and **888 s** and the middle is **21 s**, so the bound is `2.0x` the
 * worst day and `86x` the middle one; a reader given only the ends can compute neither.
 *
 * Two readings rather than a mean, because an even-length series has no reading in the middle and
 * averaging is a number no run ever spent. The caller prints the interval, and the multiple beside it
 * divides by the midpoint -- which is the median, stated as the interval it was read from rather than
 * as a figure the recorder invented. `null` for nothing, so a caller cannot print `NaN` for an empty
 * series: the four commands this workflow reads at 0 s are the same shape one level down, and
 * finding 121 is about printing a number that is not one.
 */
export function middleOf(values) {
  if (!Array.isArray(values) || values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const half = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1
    ? { low: sorted[half], high: sorted[half] }
    : { low: sorted[half - 1], high: sorted[half] };
}

/**
 * Every reading of one command, with the two that bound them and the one in the middle.
 *
 * `R10` needs the slowest -- a bound is at least twice it -- and a reader of a green run needs
 * both ends, because a multiple is only interpretable against the distribution it was taken from
 * (`O-109`). A command whose readings run from **16 s** to **888 s** has been read in two
 * states, and `2.0x of 888 s` is then a statement about the slow state rather than about the
 * command's cost: without the fastest beside it, the same sentence reads as "7% of margin" on a
 * step that spends 20 s on a normal day. The history is the only place that spread exists.
 *
 * The middle is the third reading and not a third superlative (`O-116`). The two ends answer "how
 * far can this go"; the middle answers "what does it usually cost", and no arithmetic on the ends
 * recovers it -- a series of 28 readings at 21 s and one at 888 s has the same ends as one that
 * climbs steadily from 16 s to 888 s. It travels with the ends rather than in a second walk because a
 * second account of which readings belong to a command is how two numbers about one set come to
 * disagree, which is the defect this function exists to prevent.
 *
 * One function rather than two loops, because a second account of "which readings belong to
 * this command" is how `R10` and its summary would come to disagree about the denominator --
 * the defect `measure-doc-counts` once had three readers of.
 *
 * Ties go to the newer run, so the answer is a function of the file rather than of the order
 * somebody happened to append in -- the sentence `R10` prints names a run, and two answers for
 * one file would make the sentence unwritable. The fastest keeps the *oldest* run for the same
 * reason: it is printed only as a number, and one rule for one file is what a reader can check.
 *
 * The slowest reading travels with **the attempts of its own tree** (`R16`). A bound divides the
 * worst day the command has spent, and a reader has to be able to ask whether that day is the
 * program or the box; the only instrument the file holds for that question is the same commit
 * measured twice. So the walk keeps the readings twice -- once as the series it is, once by
 * commit and attempt -- and the second account is attached to the reading it explains rather
 * than printed as a number beside it.
 *
 * `R14` read that pair the other way round: the tree cost the *faster* of its attempts, and the
 * multiple divided that. The evidence it was read from is in the history and does not carry it.
 * The one tree measured twice in the second shard of the sites battery read **881 s** and
 * **880 s** -- one second apart, forty minutes apart -- so a tree repeats its own state; and the
 * 621 s and the 900 s the round took for the two states of one tree are two different commits
 * (`b3124638` and `8fb87bcb`), six trees of that afternoon holding **146** sites each, so the
 * 50% between them is not the suite's growth either. A tree's cost is therefore a *set* of
 * states, a tree has never been read in two of them, and "the faster attempt" was the state the
 * tree happened to be measured in, twice.
 */
export function readingsOfCommand(rows, command) {
  let fastest = null;
  let slowest = null;
  let count = 0;
  const spent = [];
  // The readings held by the tree they were taken on, one entry per attempt.
  //
  // One walk and not two, for the reason the doc comment above gives: two walks are two answers
  // to "which readings belong to this command", and a bound argued from one while the refusal
  // prints the other is the shape finding 588 is about.
  const byCommit = new Map();
  for (const row of rows) {
    for (const one of row.steps.values()) {
      if (one.command !== command) continue;
      count += 1;
      spent.push(one.seconds);
      const reading = {
        seconds: one.seconds,
        run: row.run,
        attempt: row.attempt,
        commit: row.commit,
        job: one.job,
        step: one.step,
      };
      const held = byCommit.get(row.commit) ?? new Map();
      const key = `${String(row.run)}#${String(row.attempt)}`;
      // One attempt can run the same command in two jobs -- the five that install the shells
      // do -- and the cost of *that attempt* is the slower of them: a bound on either job has
      // to cover the day, and picking the fast job's number would size it from a mirror hit.
      const day = held.get(key);
      if (day === undefined || reading.seconds > day.seconds) held.set(key, reading);
      byCommit.set(row.commit, held);
      if (
        fastest === null ||
        reading.seconds < fastest.seconds ||
        (reading.seconds === fastest.seconds &&
          (reading.run < fastest.run ||
            (reading.run === fastest.run && reading.attempt < fastest.attempt)))
      ) {
        fastest = reading;
      }
      if (
        slowest === null ||
        reading.seconds > slowest.seconds ||
        (reading.seconds === slowest.seconds &&
          (reading.run > slowest.run ||
            (reading.run === slowest.run && reading.attempt > slowest.attempt)))
      ) {
        slowest = reading;
      }
    }
  }
  if (count === 0) return null;
  // `R16` -- the worst day travels with the attempts of its own tree, and it is the worst day that
  // a bound divides. The pair is attached rather than left in the file because it is the *evidence*
  // for the number and not a second candidate for it: a reader told `900 s` and nothing else cannot
  // ask whether the other reading of those bytes was 880 s (a tree repeating itself) or 621 s (a
  // state the tree has been seen in twice), and those two answers justify different bounds. It is a
  // list and not a number because the list is what a refusal prints, and one attempt per job means
  // the list is usually one long.
  const tree = byCommit.get(slowest.commit) ?? new Map();
  const attempts = [...tree.values()].sort((a, b) => a.run - b.run || a.attempt - b.attempt);
  return { fastest, slowest: { ...slowest, attempts }, count, middle: middleOf(spent) };
}

/**
 * How far two readings of **one** tree disagree -- the noise floor a range over the history needs
 * and cannot give (`O-114`).
 *
 * A range over the history mixes two causes: the tree grew, and the runner varies. `pnpm lint`
 * runs a build, so the **221 s** at the bottom of its range was measured on a smaller suite than
 * today's, and no arithmetic on the series separates that from a slow machine. One tree measured
 * twice does: the tree cannot have changed between two runs of the same commit, so whatever
 * differs is the runner. The history held no such pair for thirty-one readings, because every
 * reading was of a different commit -- and every row had carried its commit all along, so the pair
 * was always derivable and nothing was asking.
 *
 * Every **pair** of readings of one commit is compared rather than neighbouring ones: with one
 * tree read three times, the widest difference is between the first and the third, and a rule that
 * compared neighbours would answer a question about append order. The answer is the widest
 * difference over the steps both readings timed -- a step only one of them timed has no difference
 * to take, and subtracting a reading from nothing is the hole `jobDays` refuses one level up.
 *
 * `null` when no two readings share a commit, because a floor nobody measured is not a floor of
 * zero and the two must not read alike.
 */
export function noiseOfSteps(rows) {
  if (!Array.isArray(rows) || rows.length < 2) return null;
  const byCommit = new Map();
  for (const row of rows) {
    const held = byCommit.get(row.commit) ?? [];
    held.push(row);
    byCommit.set(row.commit, held);
  }
  const steps = new Map();
  let pairs = 0;
  for (const held of byCommit.values()) {
    if (held.length < 2) continue;
    for (let later = 1; later < held.length; later += 1) {
      for (let earlier = 0; earlier < later; earlier += 1) {
        pairs += 1;
        const [first, second] = [held[earlier], held[later]];
        for (const [key, one] of first.steps) {
          const other = second.steps.get(key);
          if (other === undefined) continue;
          const seconds = Math.abs(one.seconds - other.seconds);
          const heldStep = steps.get(key);
          if (heldStep === undefined || seconds > heldStep.seconds) {
            steps.set(key, {
              seconds,
              job: one.job,
              step: one.step,
              before: one.seconds,
              after: other.seconds,
              earlier: { run: first.run, attempt: first.attempt },
              later: { run: second.run, attempt: second.attempt },
              commit: first.commit,
            });
          }
        }
      }
    }
  }
  // No pair at all is the state of the question not having been asked, and it is `null` rather
  // than an empty map: a map with nothing in it reads as a history in which nothing moved, and
  // the two states must not read alike (`noiseFloorOf` refuses the same equivalence one line up).
  return pairs === 0 ? null : { pairs, steps };
}

/**
 * The floor under a range: the widest difference two readings of one tree have shown (`O-114`).
 *
 * A view over `noiseOfSteps` rather than a second walk of the same pairs. The question "what is
 * the floor under this history" and the question "what has *this step* moved by" (`O-121`) are one
 * population read at two ends, and a second walk would be a second reader of one mark -- the shape
 * finding 588 is about, one unit over. The pair coordinates travel with the number because a
 * reader has to be able to open it.
 *
 * `null` when no two readings share a commit, because a floor nobody measured is not a floor of
 * zero and the two must not read alike.
 */
export function noiseFloorOf(rows) {
  const found = noiseOfSteps(rows);
  if (found === null) return null;
  let worst = null;
  for (const one of found.steps.values()) {
    if (worst === null || one.seconds > worst.seconds) worst = one;
  }
  return worst === null ? null : { pairs: found.pairs, worst };
}

/**
 * The worst **day** one command has spent, with the attempts of its own tree beside it (`R16`).
 *
 * A view of `readingsOfCommand` rather than a second walk: the denominator `R10` refuses
 * against and the spread printed beside the multiple have to be the same set of readings.
 *
 * `R14` answered with the slowest *tree's faster attempt*, on the argument that the tree cannot
 * have changed between two attempts of one commit, so the difference is the machine and a bound
 * is a multiple of the program. The first half is true and the second does not follow: the
 * machine's slow state is a state a legitimate run lands in, so a multiple of the fast state is
 * a bound that fires on the slow one. The history says how that argument fails and how it was
 * read -- the tree measured twice read 881 s and 880 s, one second apart, and the 621 s and the
 * 900 s are two different commits with the same 146 sites -- and `R16` is the rule the pair
 * actually supports: a bound divides the worst day, and the pair says whether that day is a tree
 * that repeats itself or a state the file has only seen once.
 */
export function worstStateFor(rows, command) {
  const found = readingsOfCommand(rows, command);
  return found === null ? null : found.slowest;
}

/**
 * What one **step** cost on one tree, as the worst of the attempts that measured it (`R16`).
 *
 * `R4` asks the question of the recording's own day, and `R10` asks it of every other day and
 * every other job; both divide a bound by what the command costs on that tree, so both read it
 * here. The lookup is by commit, job and step rather than by command, because this is the
 * question "what did *this* step spend", which is the one `R4` asks -- and the answer is `null`
 * when the recording names a commit the history has no second attempt for, so the caller falls
 * back to the number the recording holds.
 *
 * `attempts` is every reading of that step on that tree, oldest first. Two is the only length
 * that matters, and one is the normal case: one attempt rates a tree's state, and two are the
 * only thing that can say whether the state repeats -- which is why the pair is printed beside
 * the number rather than folded into it.
 */
export function costOfStep(rows, at) {
  if (rows === null || at === null || at === undefined) return null;
  const attempts = [];
  for (const row of rows) {
    if (String(row.commit) !== String(at.commit)) continue;
    const one = row.steps.get(`${String(at.job)}\u0000${String(at.step)}`);
    if (one === undefined || one.command !== at.command) continue;
    attempts.push({ seconds: one.seconds, run: row.run, attempt: row.attempt, job: one.job, step: one.step });
  }
  if (attempts.length === 0) return null;
  attempts.sort((a, b) => a.run - b.run || a.attempt - b.attempt);
  let cost = attempts[0];
  for (const one of attempts) if (one.seconds > cost.seconds) cost = one;
  return { ...cost, attempts };
}

/**
 * The slowest a job's **prefix** has ever been, and the run that spent it.
 *
 * The allowance is one number for every job, and the thing it buys is a cold runner: a
 * package index nobody has fetched, a cache nobody has filled, a first compile. No run in
 * this repository has recorded that state -- every reading it holds is warm -- so the
 * allowance cannot be *derived* from the history the way a step bound is (finding 624).
 * What the history can do is refuse a number that is already contradicted by it: a prefix
 * that took a hundred seconds is a day the allowance must cover twice, and a rule stated
 * as a multiple is the same rule `R4` states for a work step.
 *
 * A row counts only when it measured **every** step of the prefix. A row holding three of
 * four setup steps sums to less than the prefix cost, and a sum with a hole in it is the
 * shape `jobDays` refuses one level up: the number would be small, defensible and wrong.
 * Ties go to the newer run, for the reason `worstReadingFor` does.
 */
function worstPrefixReading(rows, workflow, job) {
  const names = prefixOf(workflow, job);
  if (names.length === 0) return null;
  let worst = null;
  for (const row of rows) {
    let seconds = 0;
    let seen = 0;
    for (const name of names) {
      const one = row.steps.get(`${job}\u0000${name}`);
      if (one === undefined) continue;
      seconds += one.seconds;
      seen += 1;
    }
    if (seen !== names.length) continue;
    if (
      worst === null ||
      seconds > worst.seconds ||
      (seconds === worst.seconds &&
        (row.run > worst.run || (row.run === worst.run && row.attempt > worst.attempt)))
    ) {
      worst = { seconds, run: row.run, attempt: row.attempt, job };
    }
  }
  return worst;
}

/**
 * The slowest **day** each job has had, and the run it was.
 *
 * A bound is sized from one step's seconds; a *ceiling* is sized from the whole job's, and
 * the whole job's only exists for a run that measured every step of it. So a day is a
 * reading whose job entry holds every step the workflow declares **now**, summed, and the
 * slowest such reading wins with ties going to the newer run -- the same tie rule
 * `worstReadingFor` follows, and for the same reason: the answer has to be a function of the
 * file rather than of the order somebody appended in.
 *
 * The sum of the slowest reading *per command* is deliberately not used here, though `R4`'s
 * prefix uses exactly that number. `R4` asks where a bound sits in a job, and there a mixture
 * of slow days is the worst case. A ceiling is about a day, and a composite of ten days is a
 * day no run has ever produced: it would be a number a reader cannot go and look at, which is
 * the one thing every other number in this file can be.
 *
 * A reading that measured only some of the job's steps is skipped rather than summed: a total
 * with a hole in it is smaller than the day, and a ceiling argued from it would be argued from
 * a fast day -- the mistake `R10` exists to prevent at the step level.
 */
export function jobDays(workflow, baseline, readings = null) {
  const days = new Map();
  const recorded = baseline?.jobs ?? {};
  for (const job of jobsOf(workflow)) {
    const names = stepsOf(workflow, job.id).map((one) => one.name);
    if (names.length === 0) continue;
    let best = null;
    const day = (seconds, run, attempt) => {
      if (
        best === null ||
        seconds > best.seconds ||
        (seconds === best.seconds && (run > best.run || (run === best.run && attempt > best.attempt)))
      ) {
        best = { seconds, run, attempt };
      }
    };
    const record = recorded[job.id];
    if (record !== undefined && names.every((name) => typeof record.steps?.[name] === 'number')) {
      day(
        names.reduce((all, name) => all + record.steps[name], 0),
        baseline.run,
        baseline.attempt ?? 1,
      );
    }
    for (const row of readings?.rows ?? []) {
      const measured = names.map((name) => row.steps.get(`${job.id}\u0000${name}`));
      if (measured.some((one) => one === undefined)) continue;
      day(
        measured.reduce((all, one) => all + one.seconds, 0),
        row.run,
        row.attempt,
      );
    }
    if (best !== null) days.set(job.id, best);
  }
  return days;
}

/**
 * `R10` -- the history is the recording's, and the recording is the history's last day.
 *
 * Two directions, and both are about the same defect: a reading that exists in one file
 * and not the other. A reading behind the recording is a day that was measured and not
 * written down, so no bound can be argued from it; a reading ahead of the recording is a
 * tree the recording no longer describes, which is `R7`'s complaint one level finer. And
 * when the tail *is* the recording's run, the two files have to agree second by second,
 * because they are one measurement written twice and a disagreement means one of them
 * was edited by hand.
 */
function historyErrors(baseline, parsed) {
  const errors = [...parsed.errors];
  if (parsed.errors.length > 0) return errors;
  const rows = parsed.rows;
  const tail = rows[rows.length - 1];
  // One run can be measured more than once (`O-114`): a re-run is attempt 2 of the same run id, and
  // the two attempts are two measurements of one tree. So the ordering is a pair and not a number,
  // and a recording taken from attempt 2 has to be newer than a tail that is attempt 1 of the same
  // run. `where` names the attempt only when there is more than one, because every reading written
  // before the field existed was of the only attempt there was and `run 41637098008` still reads
  // right for them.
  const where = (one) => coordinateOf(one);
  const baselineAttempt = baseline.attempt === undefined ? 1 : baseline.attempt;
  const order = orderOf(tail, { run: baseline.run, attempt: baselineAttempt });
  if (order < 0) {
    errors.push(
      `the newest reading in the history is ${where(tail)} and the recording is ` +
        `${where({ run: baseline.run, attempt: baselineAttempt })}: a reading that was taken and not ` +
        'written down is a day no bound can see, and the recorder writes both files from one ' +
        'measurement -- record the run again, or say in the history why that day was dropped',
    );
    return errors;
  }
  if (order > 0) {
    errors.push(
      `the history holds a reading of ${where(tail)}, which is newer than the recording (` +
        `${where({ run: baseline.run, attempt: baselineAttempt })}): the bounds would be argued from ` +
        'days the recording does not describe -- record that run as the recording rather than beside it',
    );
    return errors;
  }
  const recorded = baseline.jobs ?? {};
  for (const [jobId, job] of Object.entries(recorded)) {
    for (const [name, seconds] of Object.entries(job?.steps ?? {})) {
      const held = tail.steps.get(`${jobId}\u0000${name}`);
      if (held === undefined) {
        errors.push(
          `run ${String(tail.run)} measured \`${jobId} / ${name}\` and its reading in the history does ` +
            'not hold it: the recording and the history are one measurement written twice, so a step in ' +
            'one and not the other means one of them was edited',
        );
        continue;
      }
      if (held.seconds !== seconds) {
        errors.push(
          `\`${jobId} / ${name}\` took ${String(seconds)} s in the recording and ` +
            `${String(held.seconds)} s in the history, both for run ${String(tail.run)}: one measurement ` +
            'cannot have two answers, so one of the two files was edited by hand',
        );
      }
    }
  }
  const measured = new Set();
  for (const [jobId, job] of Object.entries(recorded)) {
    for (const name of Object.keys(job?.steps ?? {})) measured.add(`${jobId}\u0000${name}`);
  }
  for (const [key, one] of tail.steps) {
    if (measured.has(key)) continue;
    errors.push(
      `the history holds \`${one.job} / ${one.step}\` for run ${String(tail.run)} and the recording does ` +
        'not: the two files are one measurement, so a step in the history alone means one of them was ' +
        'edited',
    );
  }
  return errors;
}

/** A round heading: a volume's `## ` sections are rounds or the round's own parts. */
const ROUND_HEAD = /^v\d+\.\d+\b/;

/** A closing reading's tally of jobs, in the form `R11` asks for it. */
const TALLY = /\*\*(\d+) of (\d+) jobs? success\*\*/;

/** The label of a round heading: `v3.119 · ...` is `v3.119`. */
function roundLabel(head) {
  return head.split(' ')[0];
}

/**
 * R11 -- the newest round ends on a closing reading of *this* workflow.
 *
 * ## Why the rule exists at all
 *
 * `R7` refuses a recording older than the run the ledger's newest row reports, and it
 * was silent for **65 rounds**: the newest `| CI |` row in the shipped log sat under
 * `v3.54` while the log's newest round was `v3.119`, so a recording from any run newer
 * than a 65-round-old one passed. Nothing was wrong with `R7`'s arithmetic; the thing it
 * compares against had stopped being written, and a rule whose reference decays is a rule
 * that passes for a reason it cannot see. This one is the rule about the reference.
 *
 * ## Why the newest round rather than every round
 *
 * The log holds 215 rounds and 12 closing readings, because the convention was followed
 * for a while and then not. Backfilling the other 203 from memory would be inventing
 * provenance -- the one thing a recording may never do -- so the rule is about the
 * present: the round that is being written has to end on a run. The gap behind it is
 * stated in the summary, where a reader can see how far back the last row is.
 *
 * ## Why the tally, and not only the run id
 *
 * A run id says a run happened; it does not say which workflow ran. This repository
 * draws run ids from one sequence for two workflows (`CI` and `Anchor round trip`), and
 * the round that wrote this rule reported an `Anchor round trip` run -- one job -- as a
 * CI run with eight, which is the defect the sentence about the sequence in
 * `ledger-runs.mjs` predicted and did not prevent. `**<n> of <m> jobs success**` is
 * checkable: `m` against `ci.yml`'s job count, `n` against `m`.
 */
function closingErrors(ledger, workflow, promisedJobs = null) {
  const sections = Array.isArray(ledger.sections) ? ledger.sections : null;
  // A caller that passed no section index has not asked the question, for the reason
  // `ledger` itself is optional: silence would otherwise be indistinguishable from
  // agreement.
  if (sections === null) return [];
  const rounds = sections.filter((one) => ROUND_HEAD.test(one.head));
  if (rounds.length === 0) return [];
  const newest = rounds[rounds.length - 1];
  const named = newest.rows.filter((one) => one.runs.length > 0);
  if (named.length === 0) {
    // The distance is counted in rounds rather than in run ids: run ids are sparse, so the
    // difference between two of them reads as a count of runs and is not one.
    let lastSection = null;
    let lastRow = null;
    for (const one of rounds) {
      for (const row of one.rows) {
        if (row.runs.length === 0) continue;
        lastSection = one;
        lastRow = row;
      }
    }
    return [
      `the newest round (\`${roundLabel(newest.head)}\` at \`${newest.file}:${String(newest.line)}\`) has no ` +
        'closing reading that names a run' +
        (lastRow === null
          ? ', and no round before it has one either'
          : `: the last one is \`${lastRow.file}:${String(lastRow.line)}\`, ` +
            `${String(rounds.length - 1 - rounds.indexOf(lastSection))} round(s) back`) +
        '. `R7` compares the recording with that row, so a recording from any run newer than it passes ' +
        'however many runs have happened since -- end the round with a row: ' +
        '`| CI | run \`<id>\` on \`<commit>\`: **<n> of <m> jobs success** -- ... |`',
    ];
  }
  const errors = [];
  const row = named[named.length - 1];
  const at = `\`${row.file}:${String(row.line)}\``;
  const tally = TALLY.exec(row.text ?? '');
  if (tally === null) {
    return [
      `the newest round's closing reading (${at}) states no tally of jobs: write ` +
        '`**<n> of <m> jobs success**` into the row, because a run id alone says a run happened and ' +
        'not which workflow it was -- this repository has two, and their run ids share one sequence',
    ];
  }
  const [reported, counted] = [Number(tally[1]), Number(tally[2])];
  const declared = workflow === null || workflow === undefined ? null : jobsOf(workflow).length;
  /**
   * The jobs a run could not have had, because the round that writes the row is the round
   * that adds them.
   *
   * ## The state this rule could not express
   *
   * `R9` exists so a job can be declared before any run has measured it, and v3.54 used it
   * to add `sensitivity-shard`. What no rule said is what the *reading* looks like in that
   * commit: `ci.yml` has the job, the newest run does not, and the tally is therefore one
   * short of the workflow's count -- refused, so the commit that adds a job could never be
   * published, and the promise could never be spent. v3.155 found it by trying to spend one:
   * nine jobs in `ci.yml`, eight in the run that was the newest green one, and no honest row
   * that satisfied both.
   *
   * ## Why a promise is the only thing allowed to explain the gap
   *
   * The count is not compared with a number the round chose; it is compared with the jobs
   * that `golden-master/ci-declarations.json` says no run has measured. `R9` refuses a
   * promise for a job the recording *has*, so a promise cannot be used to excuse an old
   * reading -- it can only name a job whose first run is still ahead. And the gap is a
   * number the summary prints (`N job declaration(s) still awaiting their first run`), so an
   * accepted row is not a silent one.
   */
  const promised = promisedJobs === null || promisedJobs === undefined ? 0 : promisedJobs.size;
  if (declared !== null && counted !== declared && counted !== declared - promised) {
    errors.push(
      `the newest round's closing reading (${at}) reports **${String(counted)} job(s)** and \`ci.yml\` ` +
        `declares **${String(declared)}**: a run id is not a CI run id -- \`CI\` and \`Anchor round trip\` ` +
        'draw from one sequence, so a row can cite a run whose jobs are not these' +
        (promised > 0
          ? `, and the ${String(promised)} job(s) a declaration is still waiting to measure do not ` +
            'account for the difference either'
          : ''),
    );
  }
  if (reported !== counted) {
    errors.push(
      `the newest round's closing reading (${at}) reports **${String(reported)} of ${String(counted)}**: ` +
        'a row that states fewer successes than jobs closes a round on a red run, and a closing reading ' +
        'is a green one -- the round has to end after the repair, not beside it',
    );
  }
  return errors;
}

/**
 * R7 -- the recording is not older than the round that reports it.
 *
 * Two failures, and the second is the one that makes the first meaningful. A newest row
 * that names no run leaves the recording unopposed: every other rule passes, and the
 * gate's silence reads as agreement with a round it never compared itself to. So the
 * refusal is about the *ledger's* completeness as much as about the recording's age, and
 * the sentence says which of the two the reader has to repair.
 *
 * `ledger` is null when the caller has no ledger to offer, and the rules are then absent
 * rather than passing: a caller that does not pass one has not asked the question, and a
 * module that answers questions nobody asked is the defect this file is about.
 *
 * One convention follows from the rule and is worth stating because it looks like an
 * omission: **a refresh commit's run is not a closing reading.** The recording is taken
 * *from* the run a round cites, so the commit that carries the new recording cannot cite
 * the run that verifies it -- that run would then be newer than the recording and `R7`
 * would refuse, and so would its repair, for ever. A round cites one run; the refresh run
 * goes uncited, which is why the summary can read `the recording is newer` and be right.
 */
export function ledgerErrors(baseline, ledger, workflow = null, promisedJobs = null) {
  if (ledger === null || ledger === undefined || ledger.read !== true) return [];
  // The round's reading is asked about before the tail is, because an empty ledger is the
  // case `R11` exists for: a log with no `| CI |` row at all used to end the function here,
  // and the silence that followed was indistinguishable from agreement.
  const errors = [...closingErrors(ledger, workflow, promisedJobs)];
  if (ledger.tail === null) return errors;
  if (ledger.tail.runs.length === 0) {
    errors.push(
      `the ledger's newest closing reading (\`${ledger.tail.file}:${String(ledger.tail.line)}\`) ` +
        'names no run, so nothing can say whether the recording describes the tree that reading ' +
        'describes: end the row with the run id, as `| CI | run \`<id>\` on \`<commit>\`: ...` does',
    );
  }
  if (
    ledger.newest !== null &&
    Number.isInteger(baseline.run) &&
    baseline.run < ledger.newest.run
  ) {
    errors.push(
      `the recording is from run ${String(baseline.run)} and \`${ledger.newest.file}:` +
        `${String(ledger.newest.line)}\` reports run ${String(ledger.newest.run)}: a recording older ` +
        'than the round that reports it describes a tree nobody shipped, so its seconds size the ' +
        `bounds of a workflow that has since run -- take a new reading with \`node ` +
        `scripts/measure-ci-baseline.mjs ${String(ledger.newest.run)}\``,
    );
  }
  return errors;
}

/**
 * Whether `ci.yml` now promises the job *less* time than the run that measured it had.
 *
 * The asymmetry is the whole of `R6`. A ceiling is a container, and the bounds inside it
 * are arithmetic against that container: shrink it and the sum they add up to may no longer
 * fit, so the seconds have to be re-spent under the new ceiling before anybody can say the
 * bounds fit. Widen it and no step bound moves -- the sum `R13` compares is unchanged -- which
 * is why a reading taken inside the smaller ceiling is still a reading of the same commands.
 *
 * Three shapes, and `null` is not the same as zero. A job with no ceiling holds GitHub's six
 * hours (`GITHUB_CEILING`), so removing one is the widest change there is and adding one is
 * the narrowest: the seconds were never spent against a ceiling this repository could see,
 * and now they have to be.
 */
function narrowed(record, job) {
  if (job.timeoutMinutes === null) return false;
  if (record.timeoutMinutes === null) return true;
  return record.timeoutMinutes > job.timeoutMinutes;
}

/**
 * Every way the budget can be wrong, given the workflow and the recording.
 *
 * Returns sentences rather than a boolean, because there are six different repairs
 * behind the rules and a reader who is told "budgets: FAILED" has to guess which.
 */
export function budgetErrors(workflow, baseline, ledger = null, declarations = null, readings = null) {
  const parsed = readDeclarations(workflow, declarations);
  const errors = [...ledgerErrors(baseline, ledger, workflow, parsed.jobs), ...parsed.errors];
  const declared = parsed.declared;
  const declaredJobs = parsed.jobs;
  // The recording entries a move explains: `source\u0000step`, one per move. The excuse is
  // narrow on purpose -- it covers the entry the step left behind, not the job it left, so
  // a source job's other stale entries are still refused.
  const excused = new Set();
  for (const [key, move] of parsed.moves) {
    excused.add(`${move.from}\u0000${key.slice(key.indexOf('/') + 1)}`);
  }

  // R10 -- the history of readings, and the two shapes of a reading that exists in one
  // file and not the other. `readings` is null when the caller has no history to offer,
  // and the rules are then absent rather than passing, for the reason `ledger` is: a
  // caller that did not pass one has not asked the question.
  const parsedReadings = readings === null || readings === undefined ? null : readReadings(readings);
  // Appended one at a time rather than spread: the list is bounded by the workflow's step
  // count, but a spread into `push` is the shape `spread-append-guard.test.ts` refuses,
  // and the exemption list is for the cases where a loop cannot say it better.
  if (parsedReadings !== null) {
    for (const one of historyErrors(baseline, parsedReadings)) errors.push(one);
  }
  const historyKnown = parsedReadings !== null && parsedReadings.errors.length === 0;

  // R1 -- the recording is a reading, and it says where it was taken.
  if (!Number.isInteger(baseline.run) || baseline.run <= 0) {
    errors.push('the baseline names no workflow run, so its seconds are numbers somebody typed');
  }
  if (!/^[0-9a-f]{40}$/.test(String(baseline.commit ?? ''))) {
    errors.push(
      'the baseline names no commit, so a reader cannot tell which tree the seconds describe',
    );
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(String(baseline.measured ?? ''))) {
    errors.push('the baseline has no measurement date: a recording that cannot be dated cannot be refreshed');
  }
  // A recording is one measurement, and since `O-114` a run can be measured more than once: the
  // attempt is the half of that identity the run id cannot carry. Absent means 1, which is what
  // every recording written before the field existed was.
  if (baseline.attempt !== undefined && (!Number.isInteger(baseline.attempt) || baseline.attempt < 1)) {
    errors.push(
      `the baseline names attempt ${String(baseline.attempt)}, which is not an attempt of a run: a run ` +
        'has attempts numbered from 1, and a recording that cannot say which one it is describes two ' +
        'days at once',
    );
  }

  const jobs = jobsOf(workflow);
  if (jobs.length === 0) {
    return [...errors, 'ci.yml has no job, so the recording describes nothing that runs'];
  }
  // The slowest day of each job, computed once: `R12` refuses against it and `budgetSummary`
  // prints the tightest one, and two computations of one number is the shape finding 588
  // repaired -- a reader would have no way to tell which of the two was the gate's.
  const days = jobDays(workflow, baseline, historyKnown ? parsedReadings : null);

  // R2 -- the recording and the workflow describe the same jobs. Both directions,
  // because the two mistakes are different: a job nobody measured has no bound
  // anybody can size, and a recording of a job that is gone describes a tree that
  // no longer exists.
  const recorded = baseline.jobs ?? {};
  for (const job of jobs) {
    if (!(job.id in recorded)) {
      // R9 owns this gap when a job promise names it. The promise is not a measurement:
      // it says what the tree decided about the budget and every bound, and the first run
      // that measures the job is the run that deletes it. Without the promise the gap is
      // the one R2 refuses, because a job nobody measured has no bound anybody can size.
      if (declaredJobs.has(job.id)) continue;
      errors.push(
        `\`${job.id}\` is a job of ci.yml that the recording has never measured, so nobody can say ` +
          'whether its steps are bounded at all: run `node scripts/measure-ci-baseline.mjs <run-id>` ' +
          'against a green run',
      );
    }
  }
  const ids = new Set(jobs.map((job) => job.id));
  for (const id of Object.keys(recorded)) {
    if (!ids.has(id)) {
      errors.push(
        `the recording holds \`${id}\`, which is not a job of ci.yml: a recording that outlives its ` +
          'job describes a tree that no longer exists',
      );
    }
  }

  for (const job of jobs) {
    const record = recorded[job.id];
    if (record === undefined) continue;

    // `R13`'s second input. A recording holds the seconds of every step and, since finding
    // 619, the job's own wall clock beside them; the difference is what no bound can cover.
    // A recording without it is refused rather than defaulted, for the reason the history is:
    // a margin nobody measured is a margin nobody checked, and the default would be the one
    // number in this file that no run produced.
    if (!Number.isInteger(record.total)) {
      errors.push(
        `\`${job.id}\` has seconds for its steps and none for the job, so the seconds no step spends -- ` +
          "the runner's own setup, its teardown, the `Post` half of every action -- are unknown: record " +
          'the run again, which writes the job total beside its steps',
      );
      continue;
    }

    // R6 -- the job's own budget is the recording's, or the arithmetic below is about a
    // different job than the one that will enforce it. Only a *narrower* budget breaks
    // that: a step bound that fit inside the ceiling the run was spent under may expire
    // after the job has already died at the tighter one, which is the defect the bound
    // exists to remove. A *wider* ceiling changes no step bound and only gives `R5`'s
    // deadline more room, so a reading taken inside 20 minutes still describes every
    // command that will run inside 34.
    //
    // Refusing the wider direction was this rule's first form, and it closed the circle
    // `R9` exists to open: a ceiling could then only be widened by a run, and a run
    // happens after the push this gate has to pass. `narrowed` is the whole difference,
    // and `budgetSummary` names every widening so a reader sees the exception taken.
    //
    // A *narrowing* was refused outright until v3.132 (finding 622), and the refusal was
    // the weaker form of `R13`. Its argument was a step bound that fits inside the wider
    // ceiling and might expire after the job has died at the tighter one -- which is the
    // question `R13` answers by arithmetic: the ceiling holds every bound plus the prefix's
    // allowance plus twice the seconds no step spends, or the gate refuses it and names the
    // number. What was left over was a demand for a re-measurement, and the recording already
    // holds the number that demand was standing in for: if twice the slowest day this
    // repository has met fits under the tighter ceiling, no day it has ever seen is refused.
    // That is `R12`'s term, so the narrowing is refused there, once, with its own sentence.
    //
    // Deleting it leaves no case uncovered and one rule less: `narrowed` survives for the
    // summary, which prints every narrowing beside every widening, because a ceiling that
    // moves is a claim a reader has to see (`budgetSummary`).
    const steps = stepsOf(workflow, job.id);
    if (steps.length === 0) {
      errors.push(`ci.yml has no step in \`${job.id}\`, so the recording describes nothing that runs`);
      continue;
    }

    const pending = declared.get(job.id) ?? new Map();

    // R2, second half -- the steps of this job, in both directions. A step a round has
    // declared is not excused from being measured; it is excused from being measured
    // *yet*, and `R8` below is what it owes instead.
    for (const step of steps) {
      if (secondsOf(record, step.name) !== null) continue;
      if (pending.has(step.name)) continue;
      errors.push(
        `\`${job.id} / ${step.name}\` has no baseline, so a bound for it would be a guess: run ` +
          '`node scripts/measure-ci-baseline.mjs <run-id>` against a green run',
      );
    }
    const names = new Set(steps.map((step) => step.name));
    for (const name of Object.keys(record.steps ?? {})) {
      if (names.has(name)) continue;
      // A step that changed jobs leaves its seconds behind on purpose: they are the only
      // measurement of that command this file holds, and the promise that moved it says
      // which job they came from. `R8` below is what makes the promise expire.
      if (excused.has(`${job.id}\u0000${name}`)) continue;
      errors.push(
        `the recording holds \`${name}\` for \`${job.id}\`, which is not a step of that job: a ` +
          'recording that outlives its step describes a tree that no longer exists',
      );
    }

    // R8 -- what a declaration owes once its step is known. Two of the three are about
    // the step existing and the promise expiring; the per-step rules below take the rest.
    for (const [name, promise] of pending) {
      const step = steps.find((one) => one.name === name);
      if (step === undefined) {
        errors.push(
          `the declarations file names \`${job.id} / ${name}\`, which is not a step of that job: the ` +
            'step it was written for has been renamed or removed, so the promise describes nothing',
        );
        continue;
      }
      const seconds = secondsOf(record, name);
      if (seconds !== null) {
        errors.push(
          `\`${job.id} / ${name}\` was measured at ${String(seconds)} s and the declarations file still ` +
            'says it has not been: delete the entry, because the measurement is the thing the ' +
            'declaration was waiting for and a promise that outlives it is a bound nobody checked',
        );
        continue;
      }
      if (step.inheritedFrom !== 'step') {
        errors.push(
          `\`${job.id} / ${name}\` is declared but declares no \`timeout-minutes\` of its own, so the ` +
            'declaration has no bound to stand behind and the job budget would answer for it instead',
        );
        continue;
      }
      if (promise.minutes !== step.minutes) {
        errors.push(
          `\`${job.id} / ${name}\` is declared at ${String(promise.minutes)} min and ci.yml bounds it ` +
            `at ${String(step.minutes)}: the declaration is about the number the workflow will ` +
            'enforce, so the two have to be the same number',
        );
      }
    }

    const measured = steps.reduce((sum, step) => sum + (secondsOf(record, step.name) ?? 0), 0);
    const bounded = steps.filter((step) => step.inheritedFrom === 'step').length;

    // R3 -- a job either bounds its steps or it does not. Two ways to be wrong, and the
    // first one is the rule this round added: a job that costs more than the floor
    // across more than one step and bounds none of them names no step when it hangs.
    //
    // The exceptions are stated rather than assumed. One step is excused because the
    // job's budget already names exactly that step -- which is the whole thing a step
    // bound buys -- and a job under the floor is excused because there is nothing to
    // spend. Both are reported by `budgetSummary` so that a reader sees the exception
    // being taken rather than an omission.
    const expensive = measured > FLOOR_MINUTES * 60;
    if (expensive && steps.length > 1 && bounded === 0) {
      errors.push(
        `\`${job.id}\` measured ${String(Math.round(measured / 60))} min across ${String(steps.length)} ` +
          'steps and declares no `timeout-minutes` on any of them: a hang there spends every other ' +
          `step's time and the verdict names the job rather than the step`,
      );
    }

    // R4 -- per step: a job that bounds some of its steps bounds all of them, and each
    // bound is at least the multiple and the floor.
    //
    // A bound's **position** used to be a rule of its own, `R5`: does it expire before the
    // job does, computed from the slowest recorded day of every step in front of it. It is
    // gone as of v3.129 (finding 619), and not because it was wrong -- it was the weaker
    // form of `R13`. A bound that expires inside the ceiling is not enough when the bounds
    // *together* do not fit, and `batteries` was that job: every bound inside the 34-minute
    // ceiling, the ceiling reached with all twenty still inside their own. `R5` could not
    // see it, because it asked one bound at a time, and one at a time they were all fine.

    for (const step of steps) {
      // A local action names a path, and the workflow does not carry the bytes behind it: a change
      // to the action's own code moves the program without moving the identity, so no reading of
      // this file can say what ran. Such a step is refused a bound rather than priced as an
      // identity that moves with no file this reader sees (`O-133`).
      if (typeof step.uses === 'string' && /^\.{0,2}\//.test(step.uses)) {
        errors.push(
          `\`${job.id} / ${step.name}\` names a local action \`uses: ${step.uses}\`: the workflow gives ` +
            'a path and not the bytes behind it, so no reading of this file can say what ran, and a ' +
            'bound over an identity that moves with no file this reader sees is refused',
        );
        continue;
      }
      const seconds = secondsOf(record, step.name);
      if (step.error !== null) {
        errors.push(`\`${job.id} / ${step.name}\`: ${step.error}`);
      } else if (step.inPrefix && step.inheritedFrom === 'step') {
        // R14 -- the prefix is the job's, so a number on one of its steps is a second answer
        // to a question the allowance already answers. The refusal exists because the shape
        // it replaces was invisible: sixteen steps at three minutes each look like sixteen
        // arguments and are one number typed sixteen times (finding 622).
        errors.push(
          `\`${job.id} / ${step.name}\` is a prefix step -- one of the ${String(prefixOf(workflow, job.id).length)} ` +
            'this job shares with every other -- and declares a bound of its own: what a cold ' +
            `runner costs is one allowance of ${String(PREFIX_MINUTES)} min per job, and a bound here is ` +
            'the same three minutes stated again, once per step, until the ceiling is paying for ' +
            'cold runners that cannot happen',
        );
      } else if (step.inheritedFrom === 'prefix') {
        // The allowance answers for it. Nothing is owed here, and saying so is not the same as
        // falling through: the branch below refuses a step bounded by its *job*, which is an
        // unbounded step wearing the job's ceiling, and this one is bounded by a number.
      } else if (step.inheritedFrom !== 'step' && bounded > 0) {
        errors.push(
          `\`${job.id} / ${step.name}\` declares no \`timeout-minutes\` of its own while ` +
            `${String(bounded)} other step(s) of the same job do, so a hang here is charged to the ` +
            'budget every other step is sharing',
        );
      } else if (step.inheritedFrom === 'step' && typeof seconds === 'number') {
        const bound = step.minutes * 60;
        // R16 -- the multiple divides the **worst** day the tree has spent, not its best attempt.
        //
        // `R14` divided the faster of a tree's attempts, on the argument that the tree cannot have
        // changed between two attempts of one commit and the difference is therefore the machine.
        // The first half holds and the conclusion does not: a state a legitimate run lands in is
        // part of what the command costs, and twice the fast state is a bound that fires on the
        // slow one. `v3.150`'s own history is where that shows: 22 minutes (1320 s) is above twice
        // the 621 s attempt (1242 s) and above the 900 s day (900 s), so both of its clauses passed
        // while the round's prose called 22 unsafe -- which is the defect this rule removes.
        //
        // The fallback is the recording's own number, and it is the normal case: a tree read once
        // has no pair, and this rule refuses to invent one from the history's other days, which are
        // other trees.
        const cost = historyKnown
          ? costOfStep(parsedReadings.rows, {
              commit: baseline.commit,
              job: job.id,
              step: step.name,
              command: commandOf(step),
            })
          : null;
        const spent = cost ?? { seconds, attempts: [] };
        const other = spent.attempts.filter((one) => one.seconds !== spent.seconds);
        if (bound < MULTIPLE * spent.seconds) {
          errors.push(
            `\`${step.name}\` is bounded at ${String(step.minutes)} min and the tree spent ` +
              `${String(spent.seconds)} s on it` +
              `${other.length === 0 ? '' : ` (the same tree read ${String(other[0]?.seconds)} s on its other attempt)`}` +
              `: the bound is under ${String(MULTIPLE)} times what the command costs on that tree, so a day in ` +
              'the state it was read in is refused for being slow rather than for hanging',
          );
        }
        // The floor is not asked of a work step any more (finding 622). It is asked of the
        // prefix, once, because that is where the cold state is spent: a step that measures
        // fifty-four seconds and is bounded at two minutes dies at its own bound if a cold
        // runner really does make it slower, and the verdict names it -- which is the whole
        // thing a bound buys. The three minutes were buying slack, not attribution.
        // R10 -- the same arithmetic as `R4`, divided by the worst day **the command** has spent
        // rather than by this step's reading of the recording. The two are disjoint by
        // construction: `R4` speaks for the day being recorded, this speaks for every other day
        // and every other job that ran the same command, so a step that is under twice its own
        // measurement is refused once rather than twice.
        if (historyKnown) {
          const found = readingsOfCommand(parsedReadings.rows, commandOf(step));
          const worst = found === null ? null : found.slowest;
          const ownDay =
            worst !== null &&
            worst.run === baseline.run &&
            worst.attempt === (baseline.attempt ?? 1) &&
            worst.job === job.id &&
            worst.seconds === seconds;
          // `R16` -- twice the worst day, in one clause rather than two.
          //
          // `R14` needed a floor beside its multiple because the multiple divided a state the
          // command had been seen *past*: twice a 621 s attempt is 1242 s, and a 900 s day would
          // have been refused by a bound of 1250 s that the multiple alone accepted. Once the
          // multiple divides the worst day, the floor is the multiple's own subject and the two
          // clauses are one -- which is the test of whether a rule was doing one job or two.
          const other = worst === null ? [] : worst.attempts.filter((one) => one.seconds !== worst.seconds);
          if (worst !== null && !ownDay && bound < MULTIPLE * worst.seconds) {
            errors.push(
              `\`${job.id} / ${step.name}\` is bounded at ${String(step.minutes)} min and the same command ` +
                `spent ${String(worst.seconds)} s on its worst day, in \`${worst.job} / ${worst.step}\` in ` +
                `${coordinateOf(worst)}` +
                `${other.length === 0 ? '' : ` (the same tree read ${String(other[0]?.seconds)} s on its other attempt)`}` +
                ': the bound is under twice the worst day this command has already spent, so a run that meets a ' +
                'state the repository has met before is refused for being slow rather than for hanging -- the ' +
                'multiple is an argument about the command, and the state a run lands in is not the command\'s ' +
                'choice',
            );
          }
        }
      } else if (step.inheritedFrom === 'step' && pending.has(step.name)) {
        // R8 -- the half of `R4`/`R5` that survives having no measurement. The deadline is
        // about the bound's position in the job, so everything it needs is the steps in
        // front of it, all of which are measured; and the floor is about the cold runner,
        // which is the same argument whether or not this step has ever run.
        if (step.minutes < FLOOR_MINUTES) {
          errors.push(
            `\`${step.name}\` is declared at ${String(step.minutes)} min: the floor is ` +
              `${String(FLOOR_MINUTES)}, and a step that has not run yet is the case the floor is for`,
          );
        }
        const after = steps.slice(steps.indexOf(step) + 1);
        const measuredAfter = after.filter((one) => secondsOf(record, one.name) !== null);
        if (measuredAfter.length > 0) {
          errors.push(
            `\`${job.id} / ${step.name}\` is declared and \`${String(measuredAfter[0]?.name)}\` after it ` +
              'has been measured: a step no run has measured has to be the last of its job, because ' +
              'every bound after it would be argued from a sum with a hole in it',
          );
        }
      }
    }

    // R13 -- the ceiling holds the bounds, and the seconds no step spends (finding 619).
    //
    // `R12` asked a ceiling for twice the job's slowest day and stopped there. Twice a day is
    // a real floor -- a runner twice as slow must finish rather than be refused for being slow
    // -- and it is not the number that decides whether the ceiling can fire first. The bounds
    // decide that: every step dies at its own bound, so the longest a job can legitimately live
    // is the sum of them plus the seconds that belong to no step (the runner's own setup, its
    // teardown, and the `Post` half of every action, none of which is in a bound).
    //
    // `batteries` was the job that showed the difference: **83** minutes of bounds inside a
    // **34**-minute ceiling, with the last bound expiring at 24. Every bound was inside its own
    // arithmetic and the job still could not finish a slow day -- the day that spends a third
    // of each bound reaches the ceiling with nothing to name. Raising the ceiling to the sum is
    // what makes the sentence impossible, and splitting the job is the other repair, which is
    // why both are in the message.
    //
    // The day comes from `jobDays`, which is a real run and not a composite of slow days: a
    // ceiling is a claim about a day, and a claim about a day has to be checkable against one.
    // The overhead is the other measurement: `total` is the job's own wall clock, so what no
    // step accounts for is `total - the steps`, and a recording that does not hold it is
    // refused above rather than defaulted -- a margin nobody measured is a margin nobody checked.
    const total = record.total;
    // The seconds of a step that changed jobs are in this record and not in this job. They
    // are a step's time, not the job's overhead, so the subtraction that answers "what does
    // no step account for" has to leave them out on both sides -- otherwise a job that gave
    // a step away would report the step's cost as setup, and its ceiling would be argued
    // from seconds no step will ever spend there again.
    const departed = Object.keys(record.steps ?? {}).filter(
      (name) => !names.has(name) && excused.has(`${job.id}\u0000${name}`),
    );
    const departedSeconds = departed.reduce((all, name) => all + (secondsOf(record, name) ?? 0), 0);
    const overhead = Math.max(0, total - measured - departedSeconds);
    // The ceiling holds the bounds **and the prefix's one allowance**, because the prefix is
    // a number a step can spend: the four setup steps share three minutes between them, and a
    // ceiling that did not hold that number would be a ceiling that fires before the allowance
    // it granted (finding 622).
    const bounds = boundsSecondsOf(workflow, job.id) + allowanceSecondsOf(workflow, job.id);
    const day = days.get(job.id);
    const need = ceilingNeedOf(day?.seconds ?? 0, bounds, overhead);
    const ceiling = (job.timeoutMinutes ?? GITHUB_CEILING) * 60;
    if (ceiling < need.seconds) {
      const needed = Math.ceil(need.seconds / 60);
      const prefix = prefixOf(workflow, job.id);
      const allowance =
        prefix.length === 0
          ? ''
          : ` plus the ${String(PREFIX_MINUTES)}-minute allowance for its ${String(prefix.length)}-step prefix`;
      // Which of the two terms is the binding one decides the sentence, because they are two
      // different complaints: a ceiling under the sum is a job doing more than one budget can
      // hold, and a ceiling under twice the day is a budget that refuses a slow runner.
      errors.push(
        need.term === 'bounds'
          ? `\`${job.id}\` is bounded at ${String(job.timeoutMinutes ?? GITHUB_CEILING)} min and the bounds ` +
            `inside it add up to ${String(Math.round(boundsSecondsOf(workflow, job.id) / 60))} min in ` +
            `${String(bounded)} step(s)${allowance}: a day ` +
            'that spends them reaches the ceiling with every step still inside its own bound, so the ' +
            'verdict names the job rather than the step -- raise the ceiling to ' +
            `${String(needed)} min, or split the job`
          : `\`${job.id}\` is bounded at ${String(job.timeoutMinutes ?? GITHUB_CEILING)} min and its slowest ` +
            `recorded day is ${String(day?.seconds ?? 0)} s ` +
            `(${day === undefined ? 'no recorded run' : coordinateOf(day)}), which is ` +
            `${((day?.seconds ?? 0) === 0 ? Infinity : ceiling / (day?.seconds ?? 0)).toFixed(2)}x: the ` +
            `ceiling is under ${String(MULTIPLE)} times that day, so a day twice as slow reaches it with ` +
            'every step still inside its own bound and the verdict names the job rather than the step -- ' +
            `raise the ceiling to ${String(needed)} min, or split the job`,
      );
    }

    // R15 -- the allowance is argued, and the one thing the argument owes the history is a
    // floor. `O-102` is the entry that says three minutes is the only number in this file
    // nobody measured: every ceiling holds exactly one, and the cold runner it exists for has
    // never been recorded, because every run this repository has is warm. So the rule cannot
    // be "size the allowance from a reading" -- there is no reading to size it from, and a
    // rule that demanded one would be red until a cold day happened to be caught, which is
    // the shape of a rule every reader learns to skip.
    //
    // What the history *can* do is refuse a number it already contradicts: a prefix that took
    // a hundred seconds is a day the allowance has to cover twice, and twice is the same
    // multiple `R4` asks of a work step. That is a lower bound with a reader, and it rises on
    // its own the first time a slow prefix is recorded -- which is exactly the day the
    // argument would otherwise be wrong about.
    if (historyKnown) {
      const prefix = prefixOf(workflow, job.id);
      const slowest = prefix.length === 0 ? null : worstPrefixReading(parsedReadings.rows, workflow, job.id);
      const allowance = PREFIX_MINUTES * 60;
      if (slowest !== null && allowance < MULTIPLE * slowest.seconds) {
        errors.push(
          `\`${job.id}\` spent ${String(slowest.seconds)} s before its first real step in ` +
            `${coordinateOf(slowest)}, and the allowance is ${String(PREFIX_MINUTES)} min: the prefix is ` +
            `under ${String(MULTIPLE)} times the slowest one recorded, so a setup twice that slow is ` +
            'refused for being slow rather than for hanging -- raise `PREFIX_MINUTES` to ' +
            `${String(Math.ceil((MULTIPLE * slowest.seconds) / 60))}, or say in the history why those ` +
            'seconds are not comparable',
        );
      }
    }
  }

  // R9 -- what a promise about a whole job owes, once the workflow and the recording
  // are both known. It is a relation, not a number: every field below is something the
  // tree already says, so a promise that disagrees with the tree is a promise about a
  // different workflow. The one thing it does not do is spend the budget. See the
  // whitelist above for why no deadline is computed here.
  for (const [id, promise] of declaredJobs) {
    const job = jobs.find((one) => one.id === id);
    // `readDeclarations` has already refused a promise naming no job of the workflow.
    if (job === undefined) continue;

    if (recorded[id] !== undefined) {
      errors.push(
        `\`${id}\` has been measured by run ${String(baseline.run)} and the declarations file ` +
          'still says it has not: delete the job promise, because its first run is the thing it ' +
          'was waiting for and a promise that outlives it is a budget nobody checked',
      );
      continue;
    }
    if (promise.timeoutMinutes !== job.timeoutMinutes) {
      errors.push(
        `\`${id}\` promises a budget of ${String(promise.timeoutMinutes)} min and ci.yml declares ` +
          `${job.timeoutMinutes === null ? 'none' : String(job.timeoutMinutes)}: a promise is about ` +
          'the number the job will enforce, not a second workflow with its own ceiling',
      );
      continue;
    }

    // The promise names the steps that carry a bound, and not the prefix: the prefix has no
    // bound of its own to promise, and asking a never-run job to promise the three minutes the
    // job's allowance already answers for would be a promise about a number nobody measures
    // (finding 622). Neither does it name a step that arrived in this job from another one: that
    // step's bound is a measurement, its entry in the declarations file is `R8`'s, and the
    // promise is about the job's own budget rather than about the steps the round moved in.
    const arrived = declared.get(id) ?? new Map();
    const steps = stepsOf(workflow, id).filter((step) => !step.inPrefix && !arrived.has(step.name));
    if (promise.steps.length !== steps.length) {
      errors.push(
        `\`${id}\` promises ${String(promise.steps.length)} step(s) and ci.yml has ` +
          `${String(steps.length)}: a job promise has to name every step of the job it waits for ` +
          'that carries a bound, because the bound it owes is a bound on each one',
      );
      continue;
    }
    let bad = false;
    for (let index = 0; index < steps.length; index += 1) {
      const promised = promise.steps[index];
      const actual = steps[index];
      if (promised.name !== actual.name) {
        errors.push(
          `\`${id}\` promises \`${promised.name}\` in position ${String(index + 1)} and ci.yml has ` +
            `\`${actual.name}\`: a promise names the order a run will spend, so a renamed or ` +
            'reordered step is a different promise',
        );
        bad = true;
        continue;
      }
      if (actual.error !== null) {
        errors.push(`\`${id} / ${actual.name}\`: ${actual.error}`);
        bad = true;
        continue;
      }
      if (actual.inheritedFrom !== 'step') {
        errors.push(
          `\`${id} / ${actual.name}\` promises a bound but ci.yml gives it none of its own: a ` +
            "declared job has to bound every step, because the job's own budget is the only " +
            'number a run has never spent',
        );
        bad = true;
        continue;
      }
      if (promised.minutes !== actual.minutes) {
        errors.push(
          `\`${id} / ${actual.name}\` promises ${String(promised.minutes)} min and ci.yml bounds it ` +
            `at ${String(actual.minutes)}: the declaration is about the number the workflow will ` +
            'enforce, so the two have to be the same number',
        );
        bad = true;
        continue;
      }
      if (actual.minutes < FLOOR_MINUTES) {
        errors.push(
          `\`${id} / ${actual.name}\` is bounded at ${String(actual.minutes)} min: the floor is ` +
            `${String(FLOOR_MINUTES)}, and a step that has not run yet is the case the floor is for`,
        );
        bad = true;
      }
    }
    if (bad) continue;

    // No deadline is computed. `R5` argues one from the seconds measured in front of a
    // bound, and a job that has never run has none -- the sum has no terms. The first
    // green run supplies them and `R4`/`R5` settle the numbers in the same commit that
    // deletes the promise. A rule that argued a deadline from the bounds instead would
    // be claiming to know how long a runner spends in steps it has never watched.
  }

  return errors;
}

/**
 * How far behind the newest round the row `R7` compares against sits, in rounds.
 *
 * Printed on the green line because `R11` is a rule about a number a reader cannot see:
 * the row that exists prints an id, and nothing in that id says whether it was written
 * this week or 65 rounds ago. The distance is counted in rounds rather than in run ids,
 * for the reason `ledgerErrors` counts it that way -- ids are sparse, so a difference
 * between two of them reads as a count of runs and is not one.
 */
function ledgerWhere(ledger) {
  const sections = Array.isArray(ledger.sections) ? ledger.sections : null;
  if (sections === null || ledger.newest === null) return '';
  const rounds = sections.filter((one) => ROUND_HEAD.test(one.head));
  if (rounds.length === 0) return '';
  const home = sections.find(
    (one) => one.file === ledger.newest.file && one.rows.some((row) => row.line === ledger.newest.line),
  );
  const index = home === undefined ? -1 : rounds.indexOf(home);
  if (index < 0) return '';
  const behind = rounds.length - 1 - index;
  const newest = roundLabel(rounds[rounds.length - 1].head);
  // The noun is printed in **both** states, `0` included (finding 623). The first version said
  // `, in the newest round` when the row sat in it and `, N round(s) before \`vX.YY\`` when it
  // did not, which reads better and makes the population of `round(s)` depend on where the
  // ledger's newest run happens to sit: the census recorded this gate as a printer of the noun
  // in the round that caught the ledger up, and refused the same tree one round later when the
  // phrasing changed and the noun went with it. A sentence whose shape depends on the state it
  // describes is finding 618 one level down -- the key moved, so a judgement of it is not a
  // judgement of anything. `0 round(s) before the newest round` says the same thing and says it
  // with the number the census reads.
  return `, ${String(behind)} round(s) before \`${newest}\``;
}

/**
 * How the recording compares with the newest run the ledger reports.
 *
 * Printed rather than implied, because the comparison is the whole content of `R7`: a
 * reader who sees "as of run N; the ledger's newest run is N" knows the two were checked,
 * and a reader who sees a count of rows that name no run knows what the check could not see.
 */
function ledgerText(ledger, baseline) {
  if (ledger === null || ledger === undefined || ledger.read !== true) {
    return 'no ledger to compare against';
  }
  const unnamed =
    ledger.unnamed.length === 0
      ? ''
      : `, ${String(ledger.unnamed.length)} earlier row(s) name no run`;
  if (ledger.newest === null) return `the ledger reports no run${unnamed}`;
  // Equality is "(the recording)" and the other legal case is a recording from a refresh,
  // which is newer than the round that prompted it. The distance between the two ids is
  // deliberately not printed: run ids are sparse, so their difference reads as a count of
  // runs and is not one.
  const relation =
    ledger.newest.run === baseline.run
      ? ' (the recording)'
      : `; the recording (${String(baseline.run)}) is newer`;
  return `the ledger's newest run is ${String(ledger.newest.run)}${relation}${ledgerWhere(ledger)}${unnamed}`;
}

/**
 * The reading a green run prints: what the bounds cost against what the jobs measured.
 *
 * The jobs excused from step bounds are named here rather than in an error, because
 * the exception is legitimate and the reader should see it being taken.
 */
export function budgetSummary(workflow, baseline, ledger = null, declarations = null, readings = null) {
  const recorded = baseline.jobs ?? {};
  const parsedReadings = readings === null || readings === undefined ? null : readReadings(readings);
  const historyKnown = parsedReadings !== null && parsedReadings.errors.length === 0;
  let measured = 0;
  let steps = 0;
  let bounded = 0;
  let carried = 0;
  let reached = 0;
  let allowed = 0;
  let bounds = 0;
  let jobCount = 0;
  let ceilings = 0;
  const excused = [];
  let tightest = { name: '', ratio: Infinity, worst: null, command: null, boundSeconds: 0, key: '' };
  // The other end of the same axis (`O-113`). `tightest` is the bound closest to the worst day its
  // command has had; this is the bound furthest above the best day, which is where the room `R13`
  // adds up actually goes. The measure is **seconds of headroom** and not a multiple, because a
  // command read at 0 s -- four of this workflow's are -- makes `bound / fastest` infinite, and a
  // summary that printed `Infinity` is finding 121 in a new place. Seconds subtract, so the
  // number exists for every pair.
  let loosest = { name: '', headroom: -1, bound: 0, best: null, run: null };
  // The middle of the *same* command, for every bound rather than for the tightest one (`O-118`).
  //
  // v3.140 printed one middle -- the tightest bound's -- because that is the multiple the sentence
  // asks a reader to interpret. The other thirty-seven bounds were still two ends, and which bound
  // got a middle was decided by which one happened to be tightest, so the figures moved when an
  // unrelated bound moved. The middle belongs to every bound; a summary that printed thirty-eight
  // of them would be a table, so it prints the two numbers that describe the population: the least
  // multiple any bound makes over its own command's middle, with the bound that makes it, and the
  // greatest, which is the bound that is almost all margin. Both are an extreme of one set rather
  // than a choice, so neither is an accident of the round that printed it.
  let nearestMiddle = { name: '', ratio: Infinity, bound: 0, middle: null, count: 0 };
  let farthestMiddle = { name: '', ratio: -1 };
  // A bound whose command's middle is 0 s has no multiple over one (`bound / 0` is the `Infinity`
  // finding 121 refuses), so it is outside the range and has to be counted beside it: a range over
  // two of three bounds and a silence about the third is the shape this module exists to replace.
  let middleless = 0;
  // Every bound's own multiple over its command's middle (`O-120`, finding 724). The range above
  // says how near a usual day comes to the nearest bound and how much margin the widest one has;
  // the other figures were derivable from `ci-readings.json` and printed by nothing, which is a
  // fact only a reader holding the tree could recover. The summary is what a CI log carries, so
  // the list is printed beside the range in the same precision, ascending from the nearest.
  const middleFigures = [];
  const widened = [];
  // A narrowing is a number a reader has to see, for the reason the widening list exists: it
  // is a claim about a day, and the claim is `R6`'s -- twice the slowest day this repository
  // has met still fits (finding 622). Printing the widening and not the narrowing would leave
  // the one direction that spends evidence unstated.
  const narrowings = [];
  // The slowest prefix any recording has timed whole, across every job. `R15` refuses an
  // allowance under twice this number, and the sentence below prints it beside the allowance
  // so that a reader of a green run sees how much of the three minutes is argument: the cold
  // runner it is for has never been recorded, and this is the closest the history comes.
  let prefixWorst = null;
  // The ceiling's own reading: the job whose ceiling is closest to twice its slowest day.
  // It is a separate superlative from `tightest`, which is about one *step's* bound against
  // one *step's* measured seconds -- the two answer different questions and a summary that
  // printed one of them under the other's name would be finding 588 again.
  const days = jobDays(workflow, baseline, historyKnown ? parsedReadings : null);
  // The ceiling's own reading, and it is a different superlative from `tightest`: the ceiling
  // with the least room above its day is the job a slow day would kill at the ceiling first,
  // and the count of jobs whose ceiling is held by their bounds is the invariant `R13`
  // maintains, printed so that a reader of a green run can see which number each ceiling is
  // (finding 619).
  let closest = { name: '', ratio: Infinity, minutes: 0, day: null };
  let heldByBounds = 0;
  // What a bound's headroom is worth, in the only unit the machine has offered (`O-121`).
  //
  // The floor under the history is one number for every step, and a *margin* needs the number for
  // this step: a step that did not move at all must not inherit another step's 151 s. `noiseOfSteps`
  // is the same walk `noiseFloorOf` reads, so the sentence about the history and the sentence about
  // a bound's margin cannot disagree about which readings are one tree.
  //
  // Three populations, counted where the bound is seen: a bound whose step has a movement, one
  // whose step was read twice and did not move (there is no multiple to take), and one whose step
  // no second reading has timed (the question was not asked of it, which is not a margin of zero).
  const movement = historyKnown ? noiseOfSteps(parsedReadings.rows) : null;
  let boundChecked = 0;
  let boundStill = 0;
  let boundUnchecked = 0;
  let narrowestMargin = { name: '', ratio: Infinity, headroom: 0, difference: 0 };
  // The bounds whose own movement is more than half the denominator their bound divides by
  // (`O-140`). The margin sentence names the narrowest bound -- the smallest ratio of headroom to
  // movement -- and a reader wanting the bounds whose movement is large *against the reading the
  // bound divides by* had to assemble that list from the sentences that are not printed. A share
  // of the denominator is a different question from the share of the range the tightest sentence
  // prints: two readings of a command can straddle a third without moving that far from either.
  // The count is printed whether it is zero or not, and the widest share is named with the
  // seconds it came from, for the reason every superlative here names its coordinate.
  let overHalf = { name: '', share: -1, movement: 0, denominator: 0 };
  let overHalfCount = 0;

  for (const job of jobsOf(workflow)) {
    const record = recorded[job.id];
    if (record === undefined) continue;
    jobCount += 1;
    // A ceiling is a number a hang is charged to, so the summary counts them: `bounds total
    // 327 min` beside `51 min measured` invites a division across eight different ceilings,
    // and the count is what says the division has eight denominators rather than one
    // (finding 604).
    if (job.timeoutMinutes !== null) ceilings += 1;
    const day = days.get(job.id);
    // `R6` accepts a wider budget than the reading was taken under, and a reader has to
    // see that it did: a summary that said nothing would make the exception look like the
    // recording's own number.
    if (record.timeoutMinutes !== job.timeoutMinutes && !narrowed(record, job)) {
      widened.push(`${job.id} ${String(record.timeoutMinutes ?? 'none')} -> ${String(job.timeoutMinutes ?? 'none')}`);
    }
    if (narrowed(record, job)) {
      narrowings.push(
        `${job.id} ${String(record.timeoutMinutes ?? 'none')} -> ${String(job.timeoutMinutes ?? 'none')}`,
      );
    }
    const own = stepsOf(workflow, job.id);
    const allowance = allowanceSecondsOf(workflow, job.id);
    if (allowance > 0 && historyKnown) {
      const slowest = worstPrefixReading(parsedReadings.rows, workflow, job.id);
      if (slowest !== null && (prefixWorst === null || slowest.seconds > prefixWorst.seconds)) {
        prefixWorst = slowest;
      }
    }
    let jobSeconds = 0;
    let jobBounds = allowance;
    bounds += allowance;
    for (const step of own) {
      const seconds = secondsOf(record, step.name) ?? 0;
      jobSeconds += seconds;
      steps += 1;
      // Three populations, counted where the step is seen rather than subtracted from
      // `steps` once the other two are known: a total derived by subtraction is a number
      // two readers can derive differently (finding 588), and this line publishes all
      // three so that the reader does not have to.
      if (step.inheritedFrom === 'prefix') allowed += 1;
      else if (step.inheritedFrom === 'job') carried += 1;
      else if (step.inheritedFrom === null) reached += 1;
      if (step.inheritedFrom === 'step') {
        bounded += 1;
        bounds += step.minutes * 60;
        jobBounds += step.minutes * 60;
        // The denominator is what `R10` refuses against: twice the worst day the command has spent,
        // taking the recording's own day into the same comparison (`R16`). A summary computed from
        // the recording alone would report a ratio the gate does not use, and one computed from a
        // tree's best attempt would report a ratio the gate does not accept.
        const command = commandOf(step);
        // One reader for the ends: `readingsOfCommand` answers the fastest, the slowest and the
        // middle of the same set, so the denominator below and the range beside it cannot disagree
        // about which readings belong to this command.
        const found = historyKnown ? readingsOfCommand(parsedReadings.rows, command) : null;
        const cost = found === null ? null : found.slowest;
        // The multiple `R4` and `R10` divide is twice the worst day, so the ratio printed here is
        // the ratio the gate computes.
        const denominator = found === null ? seconds : Math.max(seconds, cost?.seconds ?? 0);
        // The reading the printed ratio divides is the one the denominator came from, so a reader
        // comparing the summary with a refusal is comparing the same number.
        const slowest = found !== null && cost !== null && denominator === cost.seconds ? cost : null;
        const ratio = denominator === 0 ? Infinity : (step.minutes * 60) / denominator;
        if (ratio < tightest.ratio) {
          tightest = {
            name: `${job.id} / ${step.name}`,
            ratio,
            worst: slowest,
            command,
            boundSeconds: step.minutes * 60,
            key: `${job.id}\u0000${step.name}`,
          };
        }
        // The best day this command has had, out of the two instruments `R10` already trusts: the
        // recording is one day and the history is the rest, so the *best* is the smaller of the
        // two -- the same combination, in the direction this question asks. The history wins a tie
        // because it names a job and a step a reader can go and look at.
        if (found !== null) {
          // The coordinate comes whole: `run` alone named two measurements since a re-run, and an
          // object rebuilt field by field is how a sentence loses the second one (finding 646).
          const fast =
            found.fastest.seconds <= seconds
              ? found.fastest
              : { seconds, run: baseline.run, attempt: baseline.attempt ?? 1 };
          const headroom = step.minutes * 60 - fast.seconds;
          if (headroom > loosest.headroom) {
            loosest = {
              name: `${job.id} / ${step.name}`,
              headroom,
              bound: step.minutes * 60,
              best: fast.seconds,
              run: fast.run,
              attempt: fast.attempt,
            };
          }
        }
        // The same series, read at its middle and for every bound (`O-118`). The midpoint is the
        // median, which is why it is what a multiple divides: an even series has no reading in the
        // middle and the interval travels with the figure, the way it does in the clause above.
        //
        // The history already holds the recording's day -- `R10` refuses a history whose newest
        // reading is not the recording's run -- so nothing here adds the recording in by hand, and
        // two accounts of the series cannot come to disagree.
        if (found !== null && found.middle !== null) {
          const midpoint = (found.middle.low + found.middle.high) / 2;
          if (midpoint === 0) {
            middleless += 1;
          } else {
            const over = (step.minutes * 60) / midpoint;
            if (over < nearestMiddle.ratio) {
              nearestMiddle = {
                name: `${job.id} / ${step.name}`,
                ratio: over,
                bound: step.minutes * 60,
                middle: found.middle,
                count: found.count,
              };
            }
            middleFigures.push({ name: `${job.id} / ${step.name}`, ratio: over });
            if (over > farthestMiddle.ratio) {
              farthestMiddle = { name: `${job.id} / ${step.name}`, ratio: over };
            }
          }
        }
        // How much of the headroom is the machine (`O-121`). `R10` asks for twice the slowest day
        // and stops, which is a claim about the tree; two readings of one tree differ by up to 42%
        // on `lint`, so the multiple is a claim about the machine as well -- and the quantity that
        // separates them is the headroom measured in movements rather than in seconds.
        //
        // It is a **reading and not a rule**, and the round proved the negative: a movement between
        // two readings of one tree cannot exceed the slowest of those readings, so
        // `2 x slowest >= slowest + movement` always, and no bound `R10` holds can be breached by
        // the floor. What the floor can do is say what the headroom is worth, which needs the
        // number for *this* step rather than the widest one in the history.
        const moved = movement === null ? undefined : movement.steps.get(`${job.id}\u0000${step.name}`);
        if (moved === undefined) {
          boundUnchecked += 1;
        } else if (moved.seconds === 0) {
          boundStill += 1;
        } else {
          boundChecked += 1;
          const headroom = step.minutes * 60 - denominator;
          if (headroom / moved.seconds < narrowestMargin.ratio) {
            narrowestMargin = {
              name: `${job.id} / ${step.name}`,
              ratio: headroom / moved.seconds,
              headroom,
              difference: moved.seconds,
            };
          }
          // Strictly more than half: a movement equal to half its denominator is not in a class
          // named for exceeding it, and `>=` would put it there.
          if (moved.seconds * 2 > denominator) {
            overHalfCount += 1;
            const share = moved.seconds / denominator;
            if (share > overHalf.share) {
              overHalf = {
                name: `${job.id} / ${step.name}`,
                share,
                movement: moved.seconds,
                denominator,
              };
            }
          }
        }
      }
    }
    measured += jobSeconds;
    if (job.timeoutMinutes !== null) {
      const overhead = Number.isInteger(record.total) ? Math.max(0, record.total - jobSeconds) : 0;
      if (ceilingNeedOf(day?.seconds ?? 0, jobBounds, overhead).term === 'bounds') heldByBounds += 1;
      if (day !== undefined) {
        const ratio = day.seconds === 0 ? Infinity : (job.timeoutMinutes * 60) / day.seconds;
        if (ratio < closest.ratio) closest = { name: job.id, ratio, minutes: job.timeoutMinutes, day };
      }
    }
    if (own.length === 1 && jobSeconds > FLOOR_MINUTES * 60) {
      excused.push(`${job.id} (${String(Math.round(jobSeconds / 60))} min in one step)`);
    }
  }

  // The steps that are bounded and not measured are named here rather than folded into
  // the ratio above: their bound has no denominator, and a summary that left them out
  // would read as a workflow with one fewer step than it has.
  const parsedDeclarations = readDeclarations(workflow, declarations);
  const awaiting = [];
  for (const [job, pending] of parsedDeclarations.declared) {
    for (const name of pending.keys()) {
      if (secondsOf(recorded[job] ?? {}, name) === null) awaiting.push(`${job} / ${name}`);
    }
  }
  // A job promise is reported separately from a step promise: its bound has no
  // denominator at all, and a summary that folded the two together would read as one
  // kind of waiting when the first run settles them with different rules.
  const awaitingJobs = [];
  for (const [job] of parsedDeclarations.jobs) {
    if (recorded[job] === undefined) awaitingJobs.push(job);
  }
  // The steps that changed jobs. Named separately because the evidence behind their bound
  // is in a *different* job's entry: a reader who saw the step named as awaiting would look
  // for its seconds where the step is now, and they are not there.
  const changedJobs = [];
  for (const [key, entry] of parsedDeclarations.moves) {
    const [job, step] = key.split('/');
    if (secondsOf(recorded[job] ?? {}, step) === null) changedJobs.push(`${job} / ${step} from ${entry.from}`);
  }

  const excusedText =
    excused.length === 0
      ? 'no job leans on its own budget'
      : `bounded by its own budget alone: ${excused.join(', ')}`;
  const declaredText =
    awaiting.length === 0
      ? 'no step is declared unmeasured'
      : `${String(awaiting.length)} step(s) declared and awaiting the run that measures them: ` +
        awaiting.join(', ');
  const changedText =
    changedJobs.length === 0
      ? 'no step changed jobs'
      : `${String(changedJobs.length)} step(s) changed jobs, each standing on the seconds the job it ` +
        `left measured: ${changedJobs.join(', ')}`;
  const jobsText =
    awaitingJobs.length === 0
      ? 'no job is declared unmeasured'
      : `${String(awaitingJobs.length)} job(s) declared and awaiting their first run: ` +
        awaitingJobs.join(', ');
  const narrowedText =
    narrowings.length === 0
      ? 'no ceiling was narrowed under this recording'
      : `ceiling(s) narrowed under the recording, each still holding twice its slowest day: ` +
        narrowings.join(', ');
  const widenedText =
    widened.length === 0
      ? 'no job was given a wider budget than its reading'
      : `budget(s) widened since the reading: ${widened.join(', ')} -- no step bound moves, ` +
        'and the sum `R13` compares only gains room';
  // The tightest bound names the reading it is tight against, because that is the number
  // `R10` would refuse it for and a reader has to be able to go and look at that run.
  //
  // A workflow whose steps all inherit their job's budget has no ratio to report, and the
  // first version reported one anyway: it printed `tightest  at unmeasuredx`, a sentence
  // with an empty subject and a unit with no number. The branch that says so is written
  // out because a reader who skipped the clause would read the `;` before it as a
  // measurement that came back blank.
  //
  // And the multiple does not say what it is a multiple *of* until the spread is beside it
  // (`O-109`). `2.0x` against a command read between 16 s and 888 s is a bound sized from the
  // slow state; the same `2.0x` against a command read between 880 s and 888 s is a bound with
  // 7% of room. The two sentences are identical without the clause, which is the defect: the
  // history holds the spread and no line printed it.
  // The middle of the same series (`O-116`). The two ends bound the axis; a reader asking what the
  // step costs on the day it usually has was given neither end's neighbour, and no arithmetic on the
  // ends recovers it -- 28 readings at 21 s and one at 888 s has the same ends as a series that climbs
  // steadily from 16 s. So the middle is printed beside them, with the multiple it implies, because
  // `2.0x of the slowest` and `86x the middle` are two halves of one fact and the summary printed
  // only the first.
  //
  // `between` rather than a mean: an even-length series has no reading in the middle, and printing
  // `20.5 s` would be a number no run spent. The multiple divides by the midpoint -- which is the
  // median by definition -- and the sentence names the two readings it came from, so a reader can
  // check the division against the history.
  const middleClause = (found) => {
    const middle = found.middle;
    if (middle === null) return '';
    const at =
      middle.low === middle.high
        ? `at ${String(middle.low)} s`
        : `between ${String(middle.low)} s and ${String(middle.high)} s`;
    const midpoint = (middle.low + middle.high) / 2;
    // A middle of 0 s is a command that spends no second, and four of this workflow's are read at
    // 0 s: `bound / 0` is the `Infinity` finding 121 refuses, so the sentence says there is no
    // multiple rather than printing one.
    const against =
      midpoint === 0
        ? ' -- a bound over a middle of 0 s has no multiple'
        : ` -- against which the bound is ${(tightest.boundSeconds / midpoint).toFixed(0)}x`;
    return `, with the middle of its ${String(found.count)} readings ${at}${against}`;
  };
  // What the range over the history is worth, in the only instrument that separates the tree's
  // growth from the machine's state (`O-139`). A command that runs from 285 s to 900 s has been read
  // in more than one state, and the sentence above prints both ends without saying which of the two
  // causes it: a suite that grew, or a box that was busy. Two readings of one tree are the answer,
  // and the answer belongs beside the range rather than in a separate clause about the whole file,
  // because it is *this* bound's command being read.
  //
  // Three states, three sentences, and the one that says nothing is not one of them: a step no tree
  // has been read twice on has no measurement of the difference, which is not a difference of zero.
  const movementText = (found) => {
    const moved = movement === null ? undefined : movement.steps.get(tightest.key);
    if (moved === undefined) return '; no tree the history holds twice has timed that step';
    const gap = found.slowest.seconds - found.fastest.seconds;
    if (moved.seconds === 0) {
      return `; two readings of one tree timed that step in the same second, and its ends are ${String(gap)} s apart`;
    }
    // A percentage and not an adjective: `most of` would be this file reading the ratio for the
    // reader, and the two causes it is a share of -- the suite growing, and a state a tree has been
    // in -- are not separable by any arithmetic on the file.
    return (
      `; two readings of one tree timed that step ${String(moved.seconds)} s apart, ` +
      `${String(Math.round((100 * moved.seconds) / gap))}% of the ${String(gap)} s between its ends`
    );
  };
  const spreadText = () => {
    if (!historyKnown || tightest.command === null) return '';
    const found = readingsOfCommand(parsedReadings.rows, tightest.command);
    if (found === null) return '';
    // One reading has no spread, and saying nothing would let a reader supply one: a bound
    // argued from a single measurement is a different claim from a bound argued from a series,
    // and only the history can tell them apart.
    if (found.count === 1) return '; that command has been read once';
    if (found.fastest.seconds === found.slowest.seconds) return '; every reading of that command is the same';
    return (
      `; across the history that command runs from ${String(found.fastest.seconds)} s to ` +
      `${String(found.slowest.seconds)} s${middleClause(found)}${movementText(found)}`
    );
  };
  // `R16` -- the worst day is the denominator, and the pair beside it says what kind of day it was.
  // Without the other attempt the sentence cannot be told from a tree that grew: `2.0x of 900 s` is
  // one fact, and `the same tree read 880 s` is the second -- a tree that repeats itself, forty
  // minutes apart, to a second. Printing the first alone is how a reader concludes the multiple was
  // argued from a number nobody ever checked.
  const replicatedText = () => {
    const worst = tightest.worst;
    if (worst === null || worst === undefined) return '';
    const others = worst.attempts.filter((one) => one.seconds !== worst.seconds);
    if (others.length === 0) return '';
    // How far apart the two readings are, and not what the distance means: 1 s is a tree repeating
    // itself and 279 s is a state the file has seen once, and both numbers end up in the same
    // sentence. An adjective here would be this file reading the gap for the reader.
    return (
      `; the same tree was read again at ${others
        .map((one) => `${String(one.seconds)} s (run ${String(one.run)} attempt ${String(one.attempt)})`)
        .join(', ')}, ${String(Math.abs(worst.seconds - (others[0]?.seconds ?? worst.seconds)))} s apart`
    );
  };
  const tightestText =
    bounded === 0
      ? 'no step carries a bound of its own, so nothing here is tight'
      : `${tightest.name} at ${Number.isFinite(tightest.ratio) ? tightest.ratio.toFixed(1) : 'unmeasured'}x` +
        (tightest.worst === null
          ? ''
          : ` of the worst day its command has spent (${String(tightest.worst.seconds)} s in ` +
            `\`${tightest.worst.job} / ${tightest.worst.step}\`, ${coordinateOf(tightest.worst)})`) +
        replicatedText() +
        spreadText();
  // The other end of the axis, and the reason it is a clause rather than a second summary
  // (`O-113`). The spread above says how far the command the tightest bound divides by has moved;
  // it does not say where the ceiling's room went. A bound is sized from the *worst* day, so on
  // the best day it is pure headroom -- and one bound out of thirty-eight printed its distribution
  // while the other end, the number `R13` adds up, appeared nowhere.
  //
  // When one bound holds both ends the sentence says so rather than printing one name twice. That
  // is the shipped tree's own shape: the install step has been read at 16 s and at 888 s, so its
  // 30-minute bound is tight against the slow day and generous against the fast one, and a reader
  // who saw the same step named twice would think two steps were being compared.
  const headroomClause =
    loosest.best === null
      ? ''
      : `; the widest headroom over a day a command has spent is ` +
        (loosest.name === tightest.name ? 'the same bound, ' : `${loosest.name}, `) +
        `${String(loosest.headroom)} s of its ${String(loosest.bound)} s above the ` +
        `${String(loosest.best)} s ${loosest.name === tightest.name ? 'that' : 'its'} command spent at ` +
        `its fastest (${coordinateOf(loosest)})`;
  // The ceiling's reading, printed beside the tightest *step* bound and never folded into it
  // (finding 604). Before this clause the summary published a workflow-wide `bounds total` next
  // to a workflow-wide `measured`, and the one comparison that decides whether a bound can fire
  // -- a job's bounds against the ceiling above them -- was printed by no line at all. The
  // count of ceilings is what says the workflow-wide division has eight denominators, and the
  // superlative names the one with the least room, which is the number `R12` refuses under.
  const ceilingText =
    closest.day === null
      ? 'no job has both a ceiling and a measured day to put them together'
      : `${String(heldByBounds)} of ${String(ceilings)} ceiling(s) hold the bounds inside them and ` +
        `${String(ceilings - heldByBounds)} hold twice a day; the least room above a day is ` +
        `${closest.name} at ${String(closest.minutes)} min, ` +
        `${Number.isFinite(closest.ratio) ? closest.ratio.toFixed(1) : 'unmeasured'}x its slowest day of ` +
        `${String(closest.day.seconds)} s (${coordinateOf(closest.day)})`;
  // The middle of every bound's own command, compressed to the numbers that describe the
  // population (`O-118`).
  //
  // The two ends are the argument. A capacity question is "does a usual day come near this bound",
  // and the least multiple in the workflow answers it for all thirty-eight at once: 2.4x says no
  // bound is within a factor of two of the day its command usually has, and 86x says one bound is
  // almost entirely margin. A reader who wanted lint's own middle -- 375 s under a 1080 s bound --
  // is the reader this clause is for, and printing thirty-seven more middles would be the table
  // the open question worried about.
  //
  // At 86x a decimal place is noise; at 2.4x it is the difference between two bounds, which is why
  // the two ends are printed to different precisions rather than to one, and every figure in the
  // per-bound list below is printed by the same rule.
  // One precision rule for every multiple this file prints: at 10x a decimal place is noise, and
  // at 2.4x it is the difference between two bounds. Two clauses reading one population must not
  // round it differently.
  const at = (ratio) => (ratio >= 10 ? ratio.toFixed(0) : ratio.toFixed(1));
  const middleRangeText = () => {
    if (!historyKnown || bounded === 0) return '';
    if (nearestMiddle.name === '') {
      return '; every bound divides by a middle of 0 s, so no multiple over one is printed';
    }
    // `sit` rather than `run`: this file uses `run` for a workflow run in twenty clauses, and a
    // sentence that said `the 36 bounds that have one run from 2.4x` reads as one of those.
    const ends =
      nearestMiddle.ratio === farthestMiddle.ratio
        ? `sit at ${at(nearestMiddle.ratio)}x`
        : `sit between ${at(nearestMiddle.ratio)}x and ${at(farthestMiddle.ratio)}x`;
    const middleAt =
      nearestMiddle.middle.low === nearestMiddle.middle.high
        ? `at ${String(nearestMiddle.middle.low)} s`
        : `between ${String(nearestMiddle.middle.low)} s and ${String(nearestMiddle.middle.high)} s`;
    const each =
      middleFigures.length === 0
        ? ''
        : `; every bound over its own middle, nearest first: ` +
          [...middleFigures]
            .sort((left, right) => left.ratio - right.ratio || left.name.localeCompare(right.name))
            .map((one) => `${at(one.ratio)}x \`${one.name}\``)
            .join(', ');
    return (
      `; over the middle of its own command the ${String(bounded - middleless)} bound(s) that have ` +
      `one ${ends}, the nearest being \`${nearestMiddle.name}\` (${String(nearestMiddle.bound)} s over ` +
      `the middle of its ${String(nearestMiddle.count)} readings ${middleAt})` +
      (middleless === 0
        ? ''
        : `, and ${String(middleless)} of the ${String(bounded)} divide by a middle of 0 s, which is ` +
          'no multiple') +
      each
    );
  };
  // How much of the history's spread is the machine (`O-114`). The sentence below already counts
  // the readings, which makes it the home for this: a range over thirty-one readings of thirty-one
  // trees says how far the command has moved and nothing about how far the runner has, and a
  // reader who took the range for the tree's growth would be reading a slow machine as a change in
  // the suite. Two readings of one commit are the only pair that can separate them.
  // One run measured twice is a re-run, which is a second **attempt** of one run id rather than a
  // second run (`O-114`): the two numbers the clause divides are two attempts of one id, and a
  // sentence that printed `runs 45351350110 and 45351350110` would look like a typo rather than a
  // measurement.
  const attemptsText = (found) =>
    found.earlier.run === found.later.run
      ? `attempts ${String(found.earlier.attempt)} and ${String(found.later.attempt)} of run ${String(found.earlier.run)}`
      : `runs ${String(found.earlier.run)} and ${String(found.later.run)}`;
  // A headroom can be negative in a tree the gate refuses (`R10`), and `clears -50 s` is a sentence
  // no reader can parse as a measurement. The two directions are written out rather than left to a
  // sign, because a summary is also what a failing tree is read through.
  const marginClause = () =>
    narrowestMargin.headroom < 0
      ? `is ${String(-narrowestMargin.headroom)} s short of its slowest day, against a ` +
        `${String(narrowestMargin.difference)} s difference`
      : `clears ${String(narrowestMargin.headroom)} s against ${String(narrowestMargin.difference)} s`;
  const marginText = () => {
    if (bounded === 0) return '';
    if (boundChecked + boundStill === 0) {
      return (
        ", and no bound's own step has been read twice on one tree, so no headroom is argued " +
        'against a difference'
      );
    }
    const parts = [];
    if (narrowestMargin.name === '') {
      parts.push(
        `the ${String(boundChecked + boundStill)} bound(s) whose own step has been read twice on one ` +
          'tree all rest on a step that did not move between the two readings',
      );
    } else {
      parts.push(
        `${String(boundChecked + boundStill)} of the ${String(bounded)} bound(s) that carry their own ` +
          "timeout have been read twice on one tree and each clears its own step's slowest day by at " +
          `least ${at(narrowestMargin.ratio)}x the widest difference that step has shown (the ` +
          `narrowest \`${narrowestMargin.name}\` ${marginClause()})`,
      );
    }
    if (boundChecked > 0) {
      const over =
        overHalfCount === 0
          ? `none of the ${String(boundChecked)} bound(s) whose step moved carry a movement of more ` +
            'than half the denominator their bound divides by'
          : `${String(overHalfCount)} of the ${String(boundChecked)} bound(s) whose step moved carry ` +
            'a movement of more than half the denominator their bound divides by (the widest ' +
            `\`${overHalf.name}\`: ${String(overHalf.movement)} s of its ` +
            `${String(overHalf.denominator)} s, ${String(Math.round(100 * overHalf.share))}%)`;
      parts.push(over);
    }
    if (boundStill > 0) parts.push(`${String(boundStill)} did not move at all`);
    if (boundUnchecked > 0) {
      parts.push(`${String(boundUnchecked)} have no second reading to measure a difference from`);
    }
    const body =
      parts.length === 1
        ? parts[0]
        : `${parts.slice(0, -1).join(', ')}, and ${String(parts[parts.length - 1])}`;
    return `, and the difference is what a bound has to clear as well as the day: ${body}`;
  };
  const noiseText = () => {
    if (!historyKnown) return '';
    const floor = noiseFloorOf(parsedReadings.rows);
    if (floor === null) return ', none of them a second reading of a tree another one measured';
    const found = floor.worst;
    return (
      `; ${String(floor.pairs)} pair(s) of them measured one tree, and the widest difference is ` +
      `${String(found.seconds)} s on \`${found.job} / ${found.step}\` (${String(found.before)} s then ` +
      `${String(found.after)} s, ${attemptsText(found)}) -- the ` +
      "runner's variance and the cache's state together, which a range over the history cannot " +
      "separate from the tree's growth" +
      marginText()
    );
  };
  const readingsText =
    parsedReadings === null
      ? 'no history of readings to compare against'
      : parsedReadings.errors.length > 0
        ? `the history of readings cannot be read: ${String(parsedReadings.errors.length)} problem(s)`
        : `${String(parsedReadings.rows.length)} reading(s) of the workflow, run ` +
          `${String(parsedReadings.rows[0]?.run)} to ` +
          `${String(parsedReadings.rows[parsedReadings.rows.length - 1]?.run)}` +
          noiseText();
  // What the allowance is worth, in the thing it is for. Three sentences rather than one
  // with three holes: a history that timed a prefix, a history that timed one spending no
  // second, and no history at all are three different states of the argument, and a number
  // divided by zero printed as `Infinity` is the shape finding 121 is about.
  const allowanceText =
    prefixWorst === null
      ? 'and no recording has timed a prefix whole yet'
      : prefixWorst.seconds === 0
        ? `and the slowest prefix recorded spent no second at all (run ${String(prefixWorst.run)})`
        : `which is ${((PREFIX_MINUTES * 60) / prefixWorst.seconds).toFixed(1)}x the slowest prefix any ` +
          `recording holds (${String(prefixWorst.seconds)} s in \`${prefixWorst.job}\` of ` +
          `${coordinateOf(prefixWorst)})`;
  return (
    `check-ci-budget: OK — ${String(jobCount)} job(s) recorded, ${String(bounded)} of ${String(steps)} ` +
    `step(s) carry their own \`timeout-minutes\`, ${String(carried)} ` +
    `${carried === 1 ? 'is' : 'are'} bounded by ${carried === 1 ? "its job's" : "their jobs'"} budget, ` +
    `and ${String(reached)} ${reached === 1 ? 'has' : 'have'} none, ` +
    (allowed === 0
      ? ''
      : `${String(allowed)} run before the job's first real step and are bounded by one ` +
        `${String(PREFIX_MINUTES)}-minute allowance for the prefix, ${allowanceText}, `) +
    `${String(Math.round(measured / 60))} min measured (as of ` +
    `run ${String(baseline.run)}${(baseline.attempt ?? 1) === 1 ? '' : ` attempt ${String(baseline.attempt)}`}); bounds total ${String(Math.round(bounds / 60))} min in ` +
    `${String(ceilings)} ceiling(s); ${ceilingText}; tightest ` +
    `${tightestText}${headroomClause}${middleRangeText()}; ` +
    `${excusedText}; ${declaredText}; ${changedText}; ${jobsText}; ${widenedText}; ${narrowedText}; ${readingsText}; ` +
    `${ledgerText(ledger, baseline)}`
  );
}
