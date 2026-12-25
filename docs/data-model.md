# Data model — the Intermediate Representation (IR)

The IR is the canonical form every source is transformed into and every exporter is
generated from. Version is tracked by `IR_VERSION` (currently `2.0`); any breaking
change bumps it.

## Two hard invariants

Enforced by `zod` schemas and type guards, not by convention:

1. **Reference integrity** — every entity reference (`entityRef`, `fromEntityId`,
   `rootCauseEntityId`, …) MUST resolve against the `EntityGraph`.
2. **Provenance safety** — a field whose `provenance.source === 'inferred'` MUST NOT
   back a ground-truth key field (root cause entity, injection time, causal chain).

## Layer 1 — `TelemetrySignal`

A single observed fact. `signal` must equal `payload.kind` (checked in the schema).

```ts
interface TelemetrySignal {
  irVersion: string;
  resource: { 'service.name': string; [k: string]: string | undefined };
  timestamp: string;          // canonical UTC ISO-8601
  rawOffsetMinutes?: number;  // offset of the source value, minutes east of UTC
  signal: SignalKind;         // 'metric' | 'log' | 'trace' | 'event' | 'alert' | 'profile'
  payload: SignalPayload;
  provenance?: Record<string, FieldProvenance>; // per-field origin tracking
}
```

`SignalPayload` is a discriminated union over the six signal kinds (`metric`, `log`,
`trace`, `event`, `alert`, `profile`), each carrying only the fields that kind needs.

### Enumerated payload vocabularies

Two payload fields are closed sets, and both are **declared once** — as a tuple in
`ir/types.ts`, with the type derived from it. Anything that admits a value (the
`source` and `ingest` file readers) reads the same tuple, so the union and the
admission list cannot disagree. Each row names its tuple, and
`scripts/check-data-model-vocabularies.mjs` compares the row against that tuple in
both directions and in order.

| Field | Tuple | Values |
|---|---|---|
| `LogPayload.severityText` | `LOG_SEVERITIES` | `TRACE`, `DEBUG`, `INFO`, `WARN`, `ERROR`, `FATAL` |
| `TracePayload.status` | `SPAN_STATUSES` | `OK`, `ERROR`, `UNSET` |
| `EvidenceCheckpoint.signalKind` | `CHECKPOINT_REFERENCES` | `series`, `derived`, `configuration`, `log` |
| `EntityEdge.relation` | `EDGE_RELATIONS` | `contains`, `hosts`, `calls`, `same_as`, `routes` |

The six `severityText` values are canonical; a source that spells them differently is
normalized on read through `LOG_SEVERITY_SPELLINGS` in `ir/types.ts`. OpenRCA 2.0's corpora
ship `java.util.logging` spellings, so `information` maps to `INFO`, `severe` maps to `ERROR`
and `warning` maps to `WARN`; a spelling outside that map is refused rather than guessed at.

## Layer 2 — `EntityGraph`

The topology. `Entity.id` is globally unique as `${kind}:${namespace}/${name}`.
Aliases are merged with union-find over `same_as` edges.

```ts
interface Entity { entityId: string; kind: EntityKind; name: string; aliases: string[]; }
interface EntityEdge { from: string; to: string; relation: EdgeRelation; }
interface EntityGraph { entities: Entity[]; edges: EntityEdge[]; }
```

`routes` is the newest member and the only one that describes a *path* rather than a containment or
a call: `node:edge-router-2 --routes--> pod:catalog-service-0` says traffic for that pod passes
through that router. It exists because a network fault's evidence had an owner and the graph had no
word for it: the MTU case cites the path's MTU, and without `routes` the device that reports it could
not be an entity at all -- an edge would have had to say `calls`, which is a lie about direction, or
`hosts`, which is a lie about containment (finding 260).

`EntityKind` is declared once, as a tuple: `service`, `pod`, `node`, `container`,
`db`, `mq`, `host`, `cluster`, `external`. Formats that accept only some of them
(AIOps2025 takes the `service` / `pod` / `node` layers) narrow that tuple by
filtering it, so dropping a kind from the IR narrows the subset too rather than
leaving a stale list behind.

#### Which side of an edge each relation admits

Four of the five relations name a direction, and the graph accepted them in either
one until `RELATION_SIDES` (`entity/graph.ts`) said otherwise. `findDanglingEdgeRefs`
asks whether an edge's ends exist, `findInvalidRelations` asks whether the word is
published, and neither asks whether the word can mean what the edge says.

| Relation | Source kinds | Target kinds |
|---|---|---|
| `contains` | `cluster`, `node`, `host`, `service`, `pod` | `pod`, `container` |
| `hosts` | `cluster`, `node`, `host` | `service`, `pod`, `container`, `db`, `mq`, `external` |
| `calls` | `service`, `external`, `container`, `host` | `service`, `external`, `db`, `mq` |
| `routes` | `cluster`, `node`, `host`, `external`, `service` | `service`, `pod`, `container`, `external` |
| `same_as` | — | — (identity is symmetric) |

Two limits are worth stating where a consumer reads them, because a dataset's
topology is what an evaluator ranks a root cause against:

- **A kind pair cannot catch a reversal between two entities of one kind.** `service A
  --calls--> service B` and `service B --calls--> service A` are both admitted, and the
  direction of a call is a fact about a deployment rather than about kinds. The table
  refuses the reversals that are structurally impossible and says nothing about the
  rest.
- **An edge from an entity to itself is refused by the same check**, because
  `pod --contains--> pod` and `service --calls--> service` pass a kind-pair table
  unharmed and mean nothing.

A refusal is `IMPLAUSIBLE_EDGE_DIRECTION` or `SELF_EDGE` in G2, and both are
*structural* in `export/guard.ts`: the graph is one system's topology and every case in
the bundle reads it, so no per-case skip repairs it.

## Layer 3 — `FaultCase`

One failure plus everything a benchmark needs to evaluate it.

```ts
interface FaultCase {
  caseId: string;
  system: string;
  environment: { system: string; version?: string; deployRef?: string; checksums?: Record<string,string> };
  injectTime: string;                 // canonical UTC ISO-8601 onset
  window: { start: string; end: string };
  fault: { type: string; category: FaultCategory; injectionMethod?: ...; parameters?: ... };
  groundTruth: GroundTruth;
  query?: string;                     // natural-language task description
  difficulty?: 'L1'|'L2'|'L3'|'L4';
  difficultyNote?: string;            // required above the floor, refused at it
  quality?: QualityGateReport;
  answerKeyIsolated?: boolean;        // true when answer key is stored separately
}
```

#### What `difficulty` claims, and what it does not

The field had no definition for as long as it existed: the type was declared here, the projection
onto `easy` / `medium` / `hard` was published in `docs/targets/cloud-opsbench.md`, and nothing said
what separates L2 from L3. The corpus shows what a field like that collects — five labels, two of
them on structurally identical cases with different values.

What exists now is a **floor**, not a rating. `difficultyFloor` (`fault/difficulty.ts`) derives the
lowest level a case's own structure supports:

| causal steps | entity kinds the chain touches | floor |
|---|---|---|
| ≥ 3 | any | `L4` |
| 2 | any | `L3` |
| 1 | ≥ 2 | `L2` |
| 1 | 1 | `L1` |

A declared level **below** the floor is refused by the corpus guard, because it is an annotation
contradicting the case it annotates. That is monotonicity, which every definition of difficulty must
satisfy and which is the only part derivable from the data.

A declared level **above** the floor is allowed, because a case can be hard to *detect* while being
easy to trace: `history-config-rate-cache-ttl-pricing` moves about three baseline standard deviations
inside the band its alert treats as noise, so nothing fired and the question is whether there was an
incident at all rather than which component caused one. What is not allowed is claiming the excess
silently. `fault.difficultyNote` says what the floor cannot see, and `readDifficultyClaim` refuses a
level above the floor that does not answer — and refuses a note **at** the floor, where there is no
gap to explain (finding 494). Six of the corpus's thirty-four cases claim above their floor and six
answer; their six sentences name six different reasons, which is the evidence that the excess is not
one thing wearing six names.

That note does **not** travel into a bundle. It names what the chain cannot see — a setting changed
days before the window, an exception that closed a connection instead of nacking the message — which
is a paragraph of the answer, so `assembleBundle` carries the level and leaves the defence in the
case file.

What does travel into an export is the **floor beside the level**. `projectDifficulty`
(`export/difficulty.ts`) projects both words with one rule, and the two contracts that publish an
easy/medium/hard word carry both of them: `cloud-opsbench`'s `difficulty` with `difficulty_floor`, and
`itbench`'s `scenario_complexity` with `scenario_complexity_floor`. A consumer that ranks by difficulty
reads the claim; one that needs a measurement rather than a judgement reads the floor. Six of the
corpus's thirty-four cases print two different words, and the pair says which of them is the
annotation (finding 553). The floor is not a second opinion about difficulty — it is a lower bound on
structure, and a case at its floor may be trivial for a model.

It is **not** a rating of how hard a case is for a model. That needs per-case accuracy over enough
solvers to separate the levels, and this repository has two local baselines and one configured
provider. Until that exists, a level means "at least this much structure" and nothing more; a case at
its floor may be trivial and a case above it may be easy.

The distribution of levels across a corpus is checked once per corpus (`checkDifficultyDistribution`,
ten graded cases before it says anything), and **its two ends read two different numbers**. The easy
ceiling reads the levels cases claim, over the cases that claim one; the hard floor reads the levels
their chains **earn** (`difficultyFloor` over every case in the bundle). Each end reads the count the
corpus cannot inflate: a case can only push the easy number up by calling itself easy, and one that
does so with a long chain is refused as a shortfall before any share is computed, while a corpus could
meet the hard number by relabelling and the gate exists to be unable to reward that (finding 494).

The two numbers were the same until v3.74 and are not any more: six cases state `L4`, five of them
reach it with three causal steps, and the sixth states it over a chain of one. The share the corpus
publishes is **five of thirty-four, 0.147**, and it can afford to lose **one** of them — four of
thirty-three is 0.121 — while two is 0.094, below the floor. It could afford to lose none before v3.78
added the fifth earned case, which is the round the arithmetic stopped being a knife edge
(`difficulty-floor.test.ts` asserts that any one may go and no two may, and finding 495 is the round
that made the count mean the chains rather than the labels). The guard prints both readings side by
side rather than one, because they are not the same fact.

#### Background telemetry, and what "top-K" means

A case's `signals` file carries the series its incident is about, and every number in it quotes a
sentence of the ticket. A ticket names the two components it is about, so a corpus built only from
signals files ranks one to three services per case — and a ranking of two scored at top-3 cannot be
missed. `golden-master/fault-cases/background-telemetry.json` is the other half: one flat
request-rate series per service in the graph, added to every case, so that a case's own anomaly is
one moving series among every quiet neighbour the graph holds.

It is part of the corpus rather than of a case, and it has four rules (`fault/background.ts`):

| rule | why |
|---|---|
| flat, `noise: 'none'` | it asserts that the rest of the system was ordinary, and a jittered flat series would rank the quiet services against each other by floating-point rounding |
| the whole system | an entry the graph lacks is a series attributed to nothing; a service the graph holds and the background omits is a candidate the ranking silently leaves out |
| the case wins on `(service, metric)` | a case whose fault *is* a request-rate collapse has to be able to say so |
| never evidence | a checkpoint that resolves to a background series is refused: the series is in the data and asserts nothing about the incident |

Localisation is reported as two numbers, never one. `topK` is the K the benchmark declares;
`candidateCount` is how many services the ranking held. A case whose ranking is no wider than its K
is refused with `LOCALISATION_UNCONTESTED` rather than counted as a hit — no method can miss a
candidate that sits inside its own output's length. A rank is only a rank if the candidate it names
moved: `locatedRank` reports `null` for a statistic of zero, so a service that was quietly listed is
not a service a method found.

Being *displaced* is likewise four different things (`classifyDisplacement`), and only the first is
evidence that a corpus penalises a magnitude-based method:

| kind | the candidate at rank 1 | counts? |
|---|---|---|
| `strict` | a different component, strictly louder than the answer | **yes** |
| `tie` | a different component with the same statistic, winning on its name | no — a rename flips it |
| `same-component` | an ancestor or descendant of the answer under `contains` / `hosts` | no — the pod under the answer is the answer at another resolution |
| `none` | the answer is at rank 1, or absent from the ranking | no |

`checkDiscrimination` requires at least one `strict` case in the corpus, and the guard prints the tally
of all four.

`GroundTruth` carries the answer key: `rootCauseEntityId`, `rootCauseComponent`,
`rootCauseReason`, optional `rootCauseIndicators`, a step-wise `causalChain`
(`CausalStep[]`), `evidenceCheckpoints` (`EvidenceCheckpoint[]`) and `remediation`.

### `causalChain` — a numbered run of propagation

A chain is a **run**, and G2 holds four things that follow from the word:

| rule | code | what it refuses |
| --- | --- | --- |
| the steps are numbered `1..n` | `CAUSAL_STEPS_NOT_NUMBERED` | a chain numbered 2, 3, which sorts into a sequence and therefore looks ordered while saying nothing about its order |
| each step starts where the last ended | `CAUSAL_CHAIN_BREAK` | two claims presented as a sequence |
| no entity is visited twice | `CAUSAL_CHAIN_REVISITS` | `a -> b -> a`, which is connected at every hop and asserts that the consequence caused its own cause |
| the root cause is one the chain visits | `ROOT_OFF_ITS_CHAIN` | an answer and a propagation that have nothing to do with each other: the entity layer asked only that the root resolve, so before finding 281 a case could name its answer in a component its own chain never reaches |

The root rule is "**visits**", not "starts at": both of the corpus's node-first chains begin at the
actor that acts on the answer rather than at the answer itself, and a rule demanding otherwise would
refuse the two cases that show the shape is deliberate. The comparison is by resolved id, because an
alias and an id name one entity.

A **self-hop is allowed** (`a -> a`) and is collapsed rather than refused: it states that an entity
amplified its own condition -- a saturated thread pool whose retries deepen the saturation -- which is
a claim about one component rather than a loop through two. What a chain never is is a place to record
a control: "the scheduler dispatched on time" belongs in `evidenceCheckpoints`, and writing it as a
second hop is how a chain becomes a loop (finding 253).

`FaultCategory` is declared once, as a tuple in this order: `resource`, `network`,
`runtime`, `middleware`, `code`, `config`, `dependency`, `unknown`. `unknown` is a
member of the contract, not a fallback: an injector the taxonomy does not know maps
to it rather than to a guessed category.

### `EvidenceCheckpoint` — what a checkpoint's reference is

```ts
interface EvidenceCheckpoint {
  checkpointId: string;
  entityRef: string;                  // must resolve against the EntityGraph
  signalRef?: string;                 // the metric, the log line's id, or the configuration key;
                                      // with entityRef it is the pair that identifies a series
  signalKind?: CheckpointReference;    // absent means 'series'
  expression?: string;                // present exactly when signalKind is 'derived'
  comparator: Comparator;
  value: number | string;
  unit?: string;                      // required whenever value is numeric
  description: string;
}
```

`signalKind` is a published vocabulary (`CHECKPOINT_REFERENCES`) because one optional
string was carrying four different kinds of reference and nothing resolved it: of the
eleven checkpoints the corpus held at the time, eight named a series that did not
exist. Each kind has the rule that can actually be applied to it -- a series reference
must resolve to a declared series whose unit agrees and whose post value satisfies the
assertion, a `log` reference must name a declared line `id`, a `derived` one carries an
`expression` over the readings it names, and a `configuration` reference must name a
key of the case's own `fault.parameters` and agree with what that key holds.

#### A checkpoint is a fact about a step, and a step has to cite it

The chain's rule above says a control belongs in `evidenceCheckpoints` rather than as a second hop.
This is the other half of it: a checkpoint belongs to a step, and `CausalStep.evidenceRefs` is how it
says which one. A checkpoint no step cites is refused (finding 335).

Nine of the corpus's 120 checkpoints were uncited, in nine cases, and every one of them read as
annotated: the evidence layer counted it, its entity resolved, its number was checked against the
series or the configuration it names. What none of those rules asks is whether anything *uses* it,
and the three exports disagree about where evidence comes from:

| exporter | where its evidence list comes from | what it published |
| --- | --- | --- |
| `itbench` | `groundTruth.evidenceCheckpoints` | all 120 |
| `openrca2` | `CausalStep.evidenceRefs` | 111 |
| `rca100` | `CausalStep.evidenceRefs` | 111 |

So an uncited checkpoint reached one target and no other, silently. Six of the nine were the control
that rules out the competing hypothesis -- the health check that never failed, the client pool that
never filled, the handler time the fault did not change -- which is to say the evidence that narrowed
the answer was the evidence two of the three targets never received.

| rule | code | what it refuses |
| --- | --- | --- |
| every checkpoint is cited by at least one step | `assessFourLayer(...).uncitedEvidence` | a fact stated for a step and used by none; `complete` is false while this list is non-empty |

There is no escape hatch, and that is deliberate: a checkpoint is a fact about a step, so a fact about
no step is not a checkpoint. Every one of the nine had a step it defended, so a rule with an exception
for "this one is really off the chain" would be a rule no annotation could fail. The guard prints
`120 of 120 checkpoint(s) are cited by at least one causal step` inside the checkpoint line rather
than as a line of its own, because a separate "0 uncited" would be a number no run can move.

#### A series reference is a pair, and the entity is half of it

A reading is a quantity taken *on* something, so `(entityRef, signalRef)` is what identifies
a series -- the same pair `fault/background.ts` uses to let a case's own declaration win over
the background, and the same pair both localisers key their per-service statistics on. The
guard resolved the metric alone until finding 323: a map keyed on the name, the entity carried
through the schema and never compared. Twelve of the corpus's seventy-three series checkpoints
named an entity that does not carry the reading, and the same code accepted a checkpoint
pointed at anything in the graph.

| the checkpoint's entity | the series' `service` | result |
| --- | --- | --- |
| the same entity | it | resolved, `via: entity` |
| a container whose service carries it | the service | resolved, `via: component` |
| one replica of a service | another replica | **refused**: siblings are not one component |
| an unrelated service | a different one | **refused**: the assertion is about something else |
| a service both halves are inside | two nodes | **refused**: the entity cannot say which half |

Containment rather than equality, because twelve of the corpus's annotations are a container
measurement filed under its service -- the ranking a solver reads is per service, and a rule
that refused them would be refusing the corpus rather than a mistake. `fault/reading-reference.ts`
is the resolver; `describeReadingProblem` gives each of its four refusals its own sentence,
because "not declared", "carried elsewhere" and "two carriers" are three different repairs.

**One metric on two entities is legal.** Two series with the same `(service, metric)` pair are
still refused, and a metric carried by two different entities is not: a partition's two halves
are two readings of one quantity, and a file that could hold only one of them per metric could
not state the case (finding 324). The ambiguity that creates is refused where the entity is
known -- at the checkpoint -- rather than at the file.

#### The export writes the pair, and the IR keeps it in two fields

The pair above is resolved at the guard. It also has to be *published*, and until finding 336 it
was not: `signal_ref` reached `itbench`, `openrca2` and `rca100` as the bare metric, while all three
contracts and the three documents describing them print the pair --

```json
{ "entity": "service:default/order", "signal_ref": "order|cpu_usage", "comparator": ">", "value": 90, "unit": "%" }
```

-- and `rca100` scores a submission by the token `signal|comparator|value|unit`, whose published
example is `order|cpu_usage|>=|90|%`. The qualifier was not decoration; it was the half the
documents and the exporter disagreed about.

`export/signal-ref.ts` is what combines them: the entity's **name** and the checkpoint's reading,
joined by `SIGNAL_REF_SEPARATOR`. The name rather than the id, because the id is already published
beside it (`entity` in `itbench`, `entity_id` in the chain) and a reference that carried
`service:default/order|cpu_usage` would name the same thing twice and read as neither.

| the checkpoint | what `signal_ref` publishes |
| --- | --- |
| `{ entityRef: 'pod:…/search-1', signalRef: 'cluster_members_visible' }` | `search-1|cluster_members_visible` |
| `{ entityRef: 'container:…/reporting-app', signalRef: 'stack-trace', signalKind: 'log' }` | `reporting-app|stack-trace` |
| `{ entityRef: 'container:…/checkout-api-app', signalRef: 'cpuLimit', signalKind: 'configuration' }` | `checkout-api-app|cpuLimit` |
| `{ entityRef: 'service:…/cart-service', signalKind: 'derived', expression: '…' }` | `null` -- it names no single reading |

All four kinds are qualified the same way, because a configuration key and a log id are as much a
property of the entity as a metric is: two containers both declare `cpuLimit`, and two services both
log a `stack-trace`. A `derived` checkpoint is the one that publishes nothing, and `null` is an
answer rather than a failure -- both graded contracts declare the field required and nullable, so it
is written as the absence it is.

**Five refusals, because a name is not always an answer.** The exporter skips the whole case with the
sentence, and the builder raises `SignalRefRefusedError` for a caller that never screened it:

| refusal | what is wrong | what the reader does |
| --- | --- | --- |
| `unresolved` | the entity is not in the graph | fix `entityRef`, or add the entity |
| `unnamed` | the entity carries no name | name it; an `entityId` is not a name |
| `ambiguous` | two entities answer to that name, or to an alias of it | rename one, or the qualifier names both |
| `emptyRef` | `signalRef` is `''` | write the reading, or drop the field |
| `preQualified` | the ref already carries an owner | drop the owner; `entityRef` holds it |

`preQualified` is the one that mattered. The golden-master fixture wrote
`"signalRef": "order|cpu_usage"` -- the *output* form, in the input -- the exporter copied it out,
and the published example was therefore a photograph of the fixture rather than a rendering of the
IR: nothing could contradict it, and the 30-case corpus, written to the resolution rule above, held
bare names. Measured on the corpus, 109 references covered **104** distinct strings; five metric
names were read on two entities each, and one of those pairs is a case's whole argument -- a
partition's two halves both report `cluster_members_visible`, which as a bare name arrives at two
targets as two byte-identical evidence entries. After the qualifier the same 109 references are
**109** distinct strings.

#### A log checkpoint asserts a containment, and the body is where it is checked

A log line has no magnitude, no unit and no order, so the only relation a checkpoint can
ask of one is whether it contains a phrase:

| field | for `signalKind: 'log'` |
| --- | --- |
| `comparator` | **`contains`**, and nothing else; `>=` beside a line id is refused by name |
| `value` | a non-empty string: the phrase the case says the line carries |
| `signalRef` | the `id` of a log line the same signals file declares |
| the check | the phrase appears in that line's `body` |

This was resolved-only until finding 286: the guard counted the reference and never
compared the phrase with the body, so one of the shipped corpus's four log checkpoints
asserted `contains "segmentation fault"` about a line that reads `SIGSEGV`, and the run
was green. The log body is a **reconstruction** -- the one modality where the text is
written rather than measured -- so the phrase and the body are two authored statements
about one line, and the rule is that they agree; nothing here can tell which of them is
right when they do not.


#### What the second half names has to be a row the file carries

Completing the pair (finding 336) answers *what the checkpoint is about*. It does not answer the
question a reader asks next, and until finding 337 no rule did: **does the export carry the reading
the reference names?** The answer key and the case directory are written into the same tree, and
checking a checkpoint means joining them.

The join has four possible landings, and only the first is a match on the id the checkpoint states:

| landing | how many | where the row is |
| --- | --- | --- |
| `entity` | 68 | a `metrics.json` row, or a `logs.json` row, with the stated `entity_id` |
| `container` | 17 | a row filed under the entity that contains it -- a container's figure under its service |
| `key` | 24 | a `configuration` reference, met by a key in the case's `parameters` block |
| *dangling* | **0** (was 34) | nowhere: the reference named a key no table carried |

The 34 were three defects with one symptom. A **log** reference names a line by id, and the id was
discarded twice on the way out -- `LogDeclaration` had no `id` field, so `expandLog` never set
`LogPayload.templateId`, so `logs.json` had no column for it. A **configuration** reference names a
parameter, and the parameter block was in no file at all: the value travelled in the checkpoint's own
`value`, the key did not. The **twelve** are not a defect: they resolve through containment, which is
the same rule `resolveReading` applies, and they are reported as their own landing rather than folded
into the match count because a reader has to know the rule to reproduce the join.

`export/reference-carrier.ts` is the join and `assessCaseReferences` is its tally. It reads the
exported files rather than the IR on purpose: a second check of the annotations would pass while the
files disagreed, which is the shape finding 336 removed one field over.


#### What the loader does with the tables is a property of the tables

The export is read by `main.py`, and four of its lines decide what a case *is* to the metric. One of
them is answered by the corpus: which reading ranks a case (`sli`, finding 331). The other three are
arithmetic over the files, and finding 338 measured them for the first time:

| line | what it needs from the export | reading |
| --- | --- | --- |
| `basename(dirname(dirname(path))).split("_")` | the leaf directory splits into exactly two names | **30 of 30** |
| `data["time"] < inject_time` | at least one row before the injection instant | **30 of 30**, 8 at the thinnest |
| `{c.split("_")[0].replace("-db","") for c in columns}` | every head names something the loader will treat as a service | **52 names: 35 services, 15 of another kind, 2 nothing** |

The third is the one where our vocabulary and the loader's differ. A column head is a service name to
it; in this topology it may be a pod, a container or a node, and two heads (`orders-db`,
`billing-db`) are rewritten by its own `-db` removal into names no graph holds. The pool is therefore
reported as a partition rather than trimmed: the published localisation readings are taken over the
same pool, so an export narrower than the readings would be the disagreement this repository keeps
removing.

The one consequence worth a rule is an **answer** the loader would rename: a case whose root cause is
a `...-db` component ships a table whose ranking cannot contain its own answer. No case is in that
position, and `check-fault-cases` refuses the first one that is.

`export/loader-read.ts` holds the four lines as functions (`loaderLabel`, `loaderColumn`,
`baselineWindow`, `loaderCandidates`), with `assessCandidatePool` for the partition. It does not
decide whether the loader accepts the corpus: that is the **path token**, which is upstream's table
and an identity this corpus does not have.

#### Keeping the fifteen has a price, and the guard prints it

"A pool narrower than the readings" is a reason, not a number. Both localisers rank the same names the
export publishes, so finding 339 asks the corpus what a services-only pool would do:

| reading | as shipped | services only |
| --- | --- | --- |
| rank 1, of 60 baseline runs | **48** | **52** |
| top-3 | **60** | **56** |
| answer absent | **0** | **4** |
| cases a services-only pool can score | **30** | **28** |

Rank 1 improves, and that is the argument against the trim: the four placements are promotions inside a
top-3 that already held the answer, bought by deleting the louder competitor — a message queue in one
case, two pods in another — while two cases leave the corpus entirely because their answer is a database
and an external dependency. The filter is `kind === 'service'`, and `absent` is not a service: the
loader's `-db` rewrites produce exactly such names, and admitting one would re-admit what the trim
removes. `fault/pool-width.ts` holds the arithmetic and the sentence; `check-fault-cases` prints it.


### `fault.parameters` — the facts a checkpoint can cite

`fault.parameters` is the injector's record, open by design: a `container`, a
`failureShare`, a CPU limit. A value may be a bare number or string, or a **quantity**
`{ "value": 500, "unit": "mcore" }`, and a unit may only come from `util/unit.ts`.
`readDeclaredQuantity` (`ir/parameters.ts`) decides which of those a value is; a
boolean, an array, a nested object without `value`, a non-finite number or a blank unit
is not a quantity and a checkpoint cannot cite it.

A configuration checkpoint compares against the declaration, so the check is a
comparison rather than a reading of prose:

| the parameter | the checkpoint | result |
| --- | --- | --- |
| `{ "value": 500, "unit": "mcore" }` | `== 500 mcore` | compared as written |
| `{ "value": 500, "unit": "mcore" }` | `== 0.5 core` | converted through the table, then compared |
| `{ "value": 500, "unit": "mcore" }` | no unit | refused -- the parameter has one |
| a bare number | a unit | refused -- nothing in the file could check the unit |
| a string | anything numeric | refused -- an identifier restated is not a fact |

The comparison is exact: both sides are literals a person wrote, so a difference is a
mistake rather than floating-point drift. The `1e-9` tolerance belongs to values the
package *computed*, which is why it lives in `holdsWithTolerance` and not in
`compareExactly`.

#### A key nothing reads has to say why it is there

`fault.parameters` is open by design, so nothing in the type says which of its keys a reading
was supposed to cite. Measured before this field existed: **69 of 98 keys were cited by
nothing**, across all thirty cases. Some are descriptive on purpose (`service`, `from`,
`trigger`), and some were numbers a reading restated by hand -- and no rule could tell which,
because the file did not say (finding 300 refused both the strict rule and the allow-list).

`fault.parameterNotes` is that statement: one sentence per uncited key, saying what the fact is
for and why no reading speaks for it.

```ts
fault: {
  type: string;
  category: FaultCategory;
  parameters?: Record<string, unknown>;
  parameterNotes?: Record<string, string>;   // exactly the keys nothing cites
}
```

| the key | the note | result |
| --- | --- | --- |
| cited by a reading | absent | required -- the citation is the statement |
| cited by a reading | present | **refused**: two statements of one fact, and the note can drift |
| cited by nothing | a sentence | accepted, and counted |
| cited by nothing | absent | **refused**, naming the key |
| no such key | present | **refused**: what a rename leaves behind |
| cited by nothing | `"the container"` | **refused**: a label restates the key it explains |

The two shape rules are `MIN_NOTE_LENGTH` (40 characters) and a closing full stop, because those
are the two properties a label lacks. They are a proxy for "a sentence" rather than a measure of
truth, and `fault/parameter-notes.ts` says so where the rule lives: presence, placement and
shape are what a guard can check, and the truth of a sentence is what a reader checks.

### `sli` — which reading ranks the case

`main.py` does not ask a dataset which series to rank by. It recognises the dataset by a token in
the **path** and then looks for a column whose name it decides:

```python
elif "online-boutique" in data_path or ... or "RE2-OB" in data_path or "RE3-OB" in data_path:
    sli = "frontend_latency"
    if f"{service}_latency" in data: sli = f"{service}_latency"
else:
    raise ValueError("SLI not implemented")
```

`{service}` is the path's service segment, which is `casePath`'s, which is `caseToken` of
`groundTruth.rootCauseComponent`. So the only name available to a corpus that is not Online
Boutique is `{service}_latency`, and a case that wants to be rankable has to have a duration its own
component carries. `sli` is where it says so:

```ts
sli?:
  | { service: string; metric: string }   // a duration this case carries, published as `{service}_latency`
  | { none: string };                     // one sentence: which reading came closest, why it is not one
```

| what the case says | what the exporter writes | when it is refused |
| --- | --- | --- |
| `{ service, metric }` resolving to a duration on the path's service | that series, **renamed** to `{service}_latency` | the pair no signal carries; the unit is not in the time dimension; the name is already another series'; the service is not the path's |
| `{ none: "<sentence>" }` | nothing under that name | the reason is shorter than 40 characters or does not end in a full stop |
| absent | nothing, unchanged | by the corpus guard, for every annotated case |

The rename rather than a copy is the point: the table keeps one column per series, so a declared
series cannot appear twice and drift. `export/sli.ts` owns both readings -- the shape from the file
and the resolution against the signals -- and `export/tokens.ts` owns the one token the column name
and the directory segment are both built from.

Measured on the shipped corpus: **7 of 30** cases declare a ranking reading and **23** say why none
of their readings can be published under that name (finding 332).

### `expression` — the arithmetic a derived checkpoint states

A derived checkpoint's value is computed from one or more series, so it carries an
`expression` **instead of** a `signalRef`. Before this field existed,
`cp-processing-tripled` asserted `== 3` over a series whose post value is `0.06 s`:
the 3 was `0.06 / 0.02`, and the divisor appeared nowhere in the annotation. A guard
could only check that the series existed, so two derived checkpoints could state
different arithmetic over one series and both pass.

```
expression := term (('+' | '-') term)*
term       := unary (('*' | '/') unary)*
unary      := '-' unary | primary
primary    := number | reference | '(' expression ')'
number     := digit+ ('.' digit+)? (('e' | 'E') ('+' | '-')? digit+)?
reference  := identifier ('@' entity)? '.' point
identifier := [A-Za-z_][A-Za-z0-9_]*
entity     := [A-Za-z0-9_-]+
point      := a member of SERIES_POINTS
```

A reference may name the entity that carries the series, as
`cluster_members_visible@search-node-4.post`, and a bare one resolves only when exactly one
entity carries the metric. Two carriers is a refusal naming both rather than a reading of
whichever came first -- which is what the evaluator used to do, safely only because the
signals file refused the duplicate. The reference an evaluation reports is the pair.

The point a reference may name is a member of `SERIES_POINTS` (`baseline`, `post`), a
tuple in `ir/types.ts`. The parser reads that tuple, so a third point needs an edit in
one place, and the same name then reads the series -- the tuple describes the data as
well as the grammar.
`scripts/check-fault-cases.mjs` evaluates every derived expression with
`fault/expression.ts` and compares the result with the stated `value` and `unit`.

**Units are symbol-exponent pairs, and `+`/`-` convert where the package already can.**
`*` and `/` add and subtract exponents. For `+` and `-` there are three cases: the same
map adds directly; two *atomic* units that `util/unit.ts` calls convertible are
converted -- `900 ms - 0.9 s` is `0 ms`, `50 % + 0.2` is `70 %`; anything else is a
mismatch, and the message names both dimensions when the table knows them (`ms` and
`count`). The result keeps the left operand's unit, which is the spelling the author
wrote first.

`util/unit.ts` is the one authority on units: it holds the factors as exact rationals
per dimension, and it is what G2 asks when it decides whether a checkpoint's unit
exists. The limit that remains is stated rather than discovered: **compound units
compare structurally**, so `MiB/s` and `KiB/s` are different units here even though a
conversion exists, because making a composite dimensional would also decide what it
renders as after an addition. A unit the grammar cannot read is reported as unsupported
rather than treated as dimensionless.

**Comparison is tolerant at `1e-9` relative**, because `0.06 / 0.02` is
`2.9999999999999996` and an exact `==` would reject the annotation that is right. The
tolerance makes a difference inside it *equal* for every comparator, so
`2.9999999999999996 >= 3` holds and `2.9999999999999996 > 3` does not.

**What this still does not prove.** That the expression is the arithmetic the incident
merits: `post / baseline` and `post * 3 / baseline` over different readings both
compute, and only the annotation says which one describes the fault. What it does
prove is that the number beside the annotation is the number the annotation's own
arithmetic produces from the readings it names -- which is what "the value is derived"
has to mean if it is to mean anything.


### `*.signals.json` — the telemetry a case declares

A case's telemetry is *declared*, not captured: `origin` says which (`derived` today; `captured` is
accepted and unused), and the samples are constructed from the declaration by
`fault/derived-telemetry.ts`. The split between `body` and `quote` is the same one the four layers
use -- `quote` is the verbatim fragment of the incident text and `body` is the reconstruction -- and
the guard refuses a quote the text does not contain.

| block | fields | expanded into |
| --- | --- | --- |
| `series[]` | `service`, `metric`, `unit`, `baseline`, `post`, `derivation`, `hold`, `noise`, `quote`, `why` | metric signals: eight samples per side of the onset, spread across that side's own span of the window |
| `logs[]` | `service`, `id`, `body`, `severity`, `quote`, `why` | log signals at onset + 30s, 150s, 270s |
| `traces[]` | `service`, `spanName`, `durationMs`, `parent`, `quote`, `why` | trace signals at onset + 10s, with span ids derived from `sha256(caseId)` |

Two of those blocks can be absent, and until this round an absent block said nothing at all: 19 of
the 30 cases carried no `logs` and 25 carried no `traces`, and the readout printed those numbers as
if they were facts about the incidents. A case now answers the question either way -- it shows the
modality or it writes why the incident left nothing to show:

| field | says | refused when |
| --- | --- | --- |
| `noLogs` | one sentence: which reading came closest, and why no line any process wrote carries it | the case also declares `logs`; the list is empty; the sentence is under 40 characters or has no full stop; the field is not text |
| `noTraces` | one sentence: why the exchange has no duration to quote | the same four |

`fault/modality-evidence.ts` owns both readings, and the guard prints the split on either exit, so
`12 of 30 show a line and 18 name what the incident could not carry` is a partition rather than a
count of the cases that happened to pass. It also prints the half a machine can decide: five of the
24 cases with no span still cross a `calls` edge in their causal chain, which is one call away from a
span pair and is why their sentences are doing work rather than restating an absence.

The sentence's **truth** is not checked, and that is the same division `sli.none` and
`fault.parameterNotes` state: presence, exclusivity and shape are decidable, and "does this text
describe a line a process would have written" is a judgement. Two of the corpus's reasons are the
sentence *"no application exception was logged"* -- a case whose subject is that no line exists.

`noise` is the second closed vocabulary, and it says whether the reading is a **measurement** or a
**computation**:

| member | the reading | example |
| --- | --- | --- |
| `sampled` (default) | a quantity measured by sampling, drawn with a fixed ±2 % cycle | a p99 latency, a queue depth |
| `none` | a quantity computed exactly, emitted at its value | a share of counted requests, a probe's success ratio, a node condition |

The distinction is not cosmetic: a share of exactly 1 with ±2 % noise is 1.02 and a condition that
reads 1 dips to 0.98, and neither is a reading the data contains. A `counter` refuses the field
outright -- its samples are its accumulation and are exact either way, so the field would claim a
distinction the shape does not have.

`derivation` is a closed vocabulary in `ir` terms -- `step` (a level change, the default) and
`counter` (an accumulation whose pre-window is flat at `baseline` and whose last sample is exactly
`post`). A counter's pre-window is flat because the declaration says what the counter had accumulated
by the start of the window; a value that rises before the fault is a claim the file does not make.

`hold` is how long a step holds, counted in post-onset samples, and it is the field that replaced a
third member of that vocabulary. A declaration that omits it holds for the whole side -- all eight
samples -- and one that says `hold: 4` sits at `post` for four samples and at `baseline` for the
remaining four. The retired member was `spike`, which meant "one sample at `post`, then `baseline`",
and it was a step with `hold: 1` wearing a duration's name: a shape vocabulary that can only say "all
of the window" or "exactly one sample" cannot answer a question about how long an excursion has to
last, and the sample axis of G3's threshold grid is exactly that question -- which is why that axis
moved no cell for as long as every declaration could only mean "all of them". Three values are
refused, by `readSeriesHold` and not by a second copy of the rule in the guard: anything that is not
a whole number of samples, a hold on a `counter` (the shape accumulates through its post-window, so
holding it at `post` would be a level), and anything outside `1..8` (a side has eight samples, so a
larger hold is a typo or a window the author did not write).

`hold` is a **count**, so its length is a property of the window rather than of the field: the post
side divides its own span into eight intervals, so one sample lasts `(windowEnd - onset) / 8`, and
`readPostSampleSpacing` is where that number lives. A case that also states its fault's length in
time -- `burstMinutes: 4` -- has said the same thing twice, and the two statements agree only when a
sample happens to be one unit of that parameter. `readDurationRestatement` is the rule that says so:
when the parameter's number *is* the hold, one sample has to be one `min`, or the file is asserting a
duration its own telemetry contradicts. A parameter whose number is not the hold is a different
quantity and the rule has nothing to say about it -- `splitDurationMinutes: 17` beside a hold of
eight is a fault that lasts seventeen minutes in a window whose post side is wider, and refusing it
would be a rule about vocabulary rather than about arithmetic.

The case says which of its lengths is that episode, and it says it **on the parameter**: a quantity
written in a unit of time carries one of two words, and the vocabulary is closed.

| `role` | what the parameter states |
| --- | --- |
| `knob` | a setting the case ran under -- a grace period, a retention gap, a timeout |
| `episode` | how long the fault itself lasted, which the samples are then held to |

The shape is the parameter itself, and nothing above it:

```json
"burstMinutes": { "value": 6, "unit": "min", "role": "episode" }
```

The corpus carries **seventeen** time-valued parameters across **fifteen** cases, of which **five**
state the episode and **twelve** name a knob (`terminationGracePeriodSeconds` is a kubelet setting,
`retentionGapHours: 31` is a gap the ticket measured, `readyAfterSeconds: 40` is how long a
replacement took to serve). Every one of the seventeen answers, and a case that writes a length and
says nothing about it is refused -- which is the defect the field before this one had: it named a
single parameter and it was optional, so a case could answer the length rule by deleting it, and the
count printed beside the rule (*fourteen time-valued parameters, five of them the episode*) was the
number of **cases** rather than of parameters (finding 555). A role on a parameter whose unit is not
one of time is refused rather than ignored, because a count and a share are not lengths and neither
word could describe them.

The word turns a number into a claim the samples can refute: `readDurationClaim` reads it against
`hold x spacing`, in the parameter's own unit and to the millisecond, and refuses three things -- a
case whose series draw no excursion at all, a case whose series draw two different lengths, and a
number the episode contradicts. A case whose parameters hold no length at all is **not** refused:
it makes no claim, which is the boundary `fault/parameter-notes.ts` draws from the other side, and
the run prints how many lengths answered rather than turning a silence into a pass.

A series that never returns has a length too, and it is the whole post side: an absent `hold` means all
eight samples and an absent `noise` still says the value is exact. Two cases had written *"the readings
are shares and carry no duration of their own"* in a note beside their `durationMinutes`, and their
windows gave those readings thirty and a hundred and fifty minutes (findings 492 and 493). The note was
wrong and so was the window: the ticket's number stayed and the geometry moved, which is the repair
v3.72 made on two other cases.

### A reading is a measurement, and a measurement stays inside its unit and on its grid

`baseline` and `post` are what the annotation says the reading was; the samples are what an exporter
would have written down. Both have to be values their unit admits, and `util/unit.ts` is the one place
that says what those are. A unit makes **three** statements about a reading, and they are not the same
statement: how large it may be, what it may land on, and how small a change it can express.
`measurementBounds(unit)` returns `{ min, max }` for a unit it knows and `undefined` for one it does not;
`admitsFraction(unit)` answers the second; `resolutionOf(unit)` answers the third.

| unit | range | why |
| --- | --- | --- |
| `1` | `[0, 1]` | a share is a fraction of a whole |
| `%` | `[0, 100]` | the same dimension, a different scale -- the ceiling is per unit, not per dimension |
| `ms`, `s`, `count`, `By`, `rps`, `core`, `mcore` | `[0, ∞)` | every unit here counts something, and none of them is signed |

| unit | grid | why |
| --- | --- | --- |
| `count` | **whole things** | a count is a number of things, and `203.2` records is not a reading a system reports |
| `ms`, `s`, `min`, `By`, `MiBy`, `rps`, `%`, `1` | continuous | a duration, a byte count, a rate and a share all land between two integers |
| `core`, `mcore` | continuous | `500m` is a quantity stated in thousandths, not half a processor |
| a unit the table does not know | treated as continuous | the same `undefined` `measurementBounds` returns, for the same reason: a rule nobody declared is a claim about someone else's unit |

The third statement is about the *grader* rather than about the annotation, and it exists because of what
a fold of zero width does: both baselines divide a change by a baseline's spread, so a baseline that never
moved has no divisor. The divisor is then one step of the declaration's own unit.

| unit | resolution | why |
| --- | --- | --- |
| `count` | `1` | a count is whole things; there is no reading between six and seven |
| `%` | `1` | a percentage point |
| `1` | `0.01` | a share is read to the percentage point, and a millionth of a whole is not a change anyone acts on |
| `ms`, `s`, `By`, `MiBy`, `rps`, `core`, `mcore` | `1` of the unit as declared | a reading is written in the unit it declares, and `500 mcore` resolves in thousandths |
| no unit, or a unit the table does not know | `1e-6` | the old constant, kept only where nobody declared a unit -- the same refusal `measurementBounds` makes by returning `undefined` |

A baseline that *did* move is measured and its own spread divides; the resolution stands in only where
there is no spread to measure, which is why a two per cent jitter on a latency percentile is still a
z-score. Before this, `1e-6` stood in either way, and a corpus series whose baseline was a flat zero or a
flat six reported its change *times a million* -- a statistic that measured the constant (finding 288).

Four rules follow, and they are different rules:

- **The declaration is refused if it is out of range.** `check-fault-cases` says which point, which
  metric, which unit and what range, because `post: 120` in `%` is not a noisy measurement, it is a
  number no measurement can be.
- **The declaration is refused if it is off the grid.** A `count` of `201.5` things is refused, because
  a counter's last sample is required to *be* the declared post and rounding it would move the number
  the annotation asserts.
- **The noise is clamped.** The sampling noise is a fraction of the reading, so a share of exactly 1
  came out as `1.02` -- a 102 % share. At a bound the noise becomes one-sided, which is what a real
  measurement at a ceiling looks like: there is nothing above 100 % to be noisy about.
- **Every sample lands on the grid.** `quantizeToUnit` rounds where the unit has a grid, which is what
  a count's noise and a counter's eight-way division both need: `200 records ± 2 %` was `203.2` of them,
  and `178 restarts / 8` was `22.25` of them. "Exact because it is a total" and "whole" are two
  different claims, and a counter satisfies the first while failing the second. A unit with no grid is
  returned unchanged, so a latency percentile is not rounded.
- **A statistic is measured in the unit's own steps.** `resolutionOf` is the divisor a localiser uses when
  a baseline never moved, so the ranking compares "38 percentage points" with "one whole field" rather
  than two records of `1e-6`. It is a *floor* and not a cap: a baseline whose spread is measurable divides
  by that spread.

## Layer 4 — `QualityGateReport`

The evidence the case is usable. Produced by `runAllGates`.

```ts
interface QualityGateReport {
  caseId: string;
  irVersion: string;
  results: GateResult[];                       // G1…G5
  finalStatus: 'admitted' | 'quarantined' | 'rejected';
  mutationTestPassed?: boolean;                // carried through from the caller-supplied meta; no CLI path sets it
}
```

## Field provenance

Every transform can record where a value came from, making generated rules auditable
and reproducible.

```ts
interface FieldProvenance {
  source: 'direct' | 'derived' | 'inferred' | 'defaulted';
  ruleId?: string;
  modelId?: string;        // LLM model, when rule was generated
  promptVersion?: string;
  confidence?: number;     // 0..1
}
```
