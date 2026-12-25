# Audit · volume 16

Findings 781–783, from the round recorded in `progress/volume-25.md` as `v3.210`.

## Finding 781 — three Hugging Face trees are pinned by listing digest, and `fetch-hf-tree.mjs` verifies every byte

`golden-master/hf-trees.json` (schema `rca-bench-hf-trees/1`) pins one Hugging Face tree per target:
id, anchor, HTTPS host, repository, a 40-hex revision, file count, byte total, page count and a
64-hex `treeSha256`. The digest is defined in the registry itself and recomputed by the script:
sort the file paths, then hash one line per file of `path<TAB>size<TAB>digest<LF>`, where the digest
is `sha256:<lfs oid>` for an LFS file and `git:<git blob oid>` otherwise. The first real run failed
this check because the pin had been computed with an `lfs:` label while the script and the registry
note name `sha256:`; the pin was recomputed, which is the check doing its job on real data.

`scripts/fetch-hf-tree.mjs` walks every listing page (refusing a next link that leaves the host or a
revisited URL), validates each entry's path (no absolute path, no `..`, no control character), counts
files, bytes and the canonical digest against the pin before writing anything, and then downloads
with at most four concurrent requests. Each file is verified while it streams to a `.partial` file:
sha256 for an LFS file, the git blob sha1 for a small file, plus a size match; a mismatch removes the
partial file and names the path. A 429 or 5xx is retried up to four attempts with an exponential
wait and a numeric `Retry-After` (clamped at a minute), and `RCA_BENCH_TREE_BACKOFF` is refused when
it cannot be waited out. `--out` must be outside the working tree and empty, `--plan` prints the pin
and fetches nothing. All refusals pass through one `fail()` and one `refuse()` throw.

The real fetch of `openrca-2.0` verified **6,374 files / 2,872,924,770 bytes in 12 m 09 s** into a
temporary directory (deleted afterwards; 455 case directories and `manifest.jsonl` were present).
`fetch-hf-tree.test.ts` holds 18 tests: the registry contract, four argument refusals, the
containment and empty-directory refusals, the unreadable-backoff refusal, and a loopback server
driving pagination, both digest kinds, a pin mismatch, a one-page listing, a digest mismatch, an
over-long body, a 429 that clears, a 429 that never clears and a path traversal. The script is
registered `gate`; `gate-sites.json` moves to **162 sites / 73 scripts / 184 calls** (excluded zero
22) and throws to **122** (22 fatal, 89 unguarded, 1 guarded, 10 rethrow).

## Finding 782 — the L4 fetch axis reads tree pins; a reading is still only claimed where one was measured

`check-l4-status.mjs` now reads `golden-master/hf-trees.json` beside the asset registry: an anchor
with a tree contributes the fetch state `pinned`, and appears in neither the single-file assets nor
`notFetchable` (the guard refuses an anchor in two registries, and `official-assets.test.ts` now
unions three registries for completeness). The reading rule is one-directional: a row that claims a
reading must be pinned, but a pinned tree need not claim one, because a pinned tree is fetchable
before a round trip has read it. `docs/target-formats.md` therefore lists seven pinned targets, four
readings, three pinned trees with an empty reading cell and two unfetchable targets (RCA100,
AIOps2025); `official-assets.json` keeps its 25 assets and three unfetchable entries
(`rca100`, `aiops2025`, `causalrca-run`). `check-l4-status.test.ts` gains the tree-pinned-empty
reading case, and O-001 now states which three targets have pins and a fetch mode and which two have
neither.

## Finding 783 — five slice dispatches were accepted and did not run within the observation window

On 2026-12-25 between 10:58 and 11:07 UTC, `official-data.yml` was dispatched five times (one per
remaining OpenRCA 1.0 slice) with `anchor=openrca-1.0`; each call returned HTTP 204. A repeat of the
known-good `openrca-telecom-dates-early` input also returned 204. No workflow run appeared in the
runs list for the following 20 minutes, the action's state stayed `active`, and the repository's
push runs were unaffected. No result is claimed for the five slices: their local round trips stand
at the 335 of 335 of finding 772, and the single dispatched run remains the one of finding 778.
