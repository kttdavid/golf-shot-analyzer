# Three-role QA pilot

Use separate workspaces and GitHub identities. The examiner's private datasets and answer key stay in an owner-controlled private repository that the developer cannot access. Run candidate code in a disposable offline environment, with the oracle and credentials outside it. The public workflow runs only public regressions.

| Role | Operating instructions |
| --- | --- |
| Golf examiner | Generate synthetic cases, derive expected results independently, run the exact candidate SHA, and report numeric, classification, and priority correctness separately. Publish a sanitized issue with rule references and a public-safe reproduction when available. Keep blind cases, full output, and keys private. |
| Codex developer | Read the issue and investigate read-only. Propose the cause, general fix, and regression coverage. Wait for explicit owner approval before editing. Work on a separate branch, run the full suite, and open a PR. |
| Independent reviewer | Review the exact SHA against REPORT-RULES.md and the public and sanitized blind results. Flag case-specific fixes and any change to approved behavior. Record findings on the PR for the owner. |

Record explicit owner decisions for rule changes, implementation, merge, and production deployment separately. If the candidate or base changes, rerun validation for the new revision. Preserve Phase 1, Phase 2, the Club Speed height reference, and both formal problem types. Use approved Priority invariants where exact ranking remains undecided.

A sanitized evaluation report contains `schema_version`, `candidate_sha`, `base_sha`, `rules_revision`, an opaque `run_id`, and `numeric`, `classification`, and `priority` results (status and safe aggregate counts). The examiner reviews the report before sharing it in GitHub.

## Generated public regression cases

The public check generates synthetic CSV sessions with fixed seeds on every run. It compares numeric results and Phase 1 and Phase 2 verdicts against expectations derived from the input scenarios. It also checks current priority behavior, agreement across report sections, and handling of a single extreme miss. Cases include reordered rows, mirrored handedness, and equivalent offline units. This is a public regression suite. The examiner can still run an independent blind evaluation separately.

Run `npm run check` to reproduce the default suite. To try additional seeds, run `QA_SEEDS=23,982451653 npm run check`. The `Generated shot QA` log line contains JSON with separate numeric, classification, and priority results. Each failure identifies its seed, club, level, goal, scenario, and variant.
