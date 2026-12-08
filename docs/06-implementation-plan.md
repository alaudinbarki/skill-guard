# 06 — Implementation Plan

Status: FILLED 2026-12-08.

## 1. Phases

| Phase | Goal | Deliverable | Shipped |
|---|---|---|---|
| 1 | Core static scanner + rule set | `skill-audit.mjs`: `scanFiles`, `RULES`, scoring, Markdown/JSON report | 2026-12-08 |
| 2 | Secrets integration | `gitleaks` shell-out, JSON report parsing | 2026-12-08 |
| 3 | Dependency authenticity check | `--check-deps`: npm + PyPI existence/age lookup | 2026-12-08 |
| 4 | Test suite against crafted attack fixtures | `tests/skill-audit.test.mjs` + `fixtures/{clean,malicious-installer,exfil,obfuscated-eval,fake-dep}` | 2026-12-08 |
| 5 | False-positive check against real skills | Live run vs. `ponytail`, `reverse-engineer-anything`, `agent-reach`, `find-skills` | 2026-12-08 |
| 6 | Offer/packaging docs | `README.md`, `OFFER.md`, `SAMPLE-REPORT.md` | 2026-12-08 |

## 2. Remaining tasks

1. Send an unsolicited free audit of skills.sh's own top listings as proof-of-concept outreach —
   owner: **owner** (outreach is never taken as a default action; must be explicitly requested)
   — depends on: nothing technical, just the owner's go-ahead — blocks: any real sale.
2. Build the "deep audit" / sandboxed dynamic-analysis tier named as a gap in `OFFER.md` — owner:
   **agent**, next session, if the owner wants to extend this rather than pitch it as-is.
3. Decide whether to open-source the CLI (drives adoption per `OFFER.md`'s free-tier plan) vs.
   keep it closed and sell audits manually — owner: **owner** (business decision).
4. Add more rules as real attack patterns are found in the wild — owner: **agent**, ongoing,
   whenever a new pattern is identified (not speculative; add on evidence).

## 3. Dependencies and sequencing

Task 1 (outreach) is gated entirely on the owner — no amount of further engineering substitutes
for that decision. Task 2 is independent and can start anytime. Task 3 should happen before task
1, since it changes the pitch.

## 4. Rollout and cutover

No deploy target. "Rollout" = committing the file(s) and, if a buyer is found, handing them the
repo or the CLI directly. No migration, no feature flags — a single-file tool has no partial
rollout state.

## 5. Rollback

Not applicable in the service sense (nothing is running to roll back). If a rule produces too
many false positives in real use, the fix is: edit `RULES` in `skill-audit.mjs`, re-run
`node --test "tests/*.test.mjs"`, and add a fixture capturing the false-positive case so it
can't silently regress.

## 6. Risks and mitigation

| Risk | Consequence | Mitigation | Status |
|---|---|---|---|
| Static-only scan misses runtime-only malicious behavior | False sense of security | Every report carries the fixed disclaimer line (PRD §6, Design Brief §6) | In place |
| Regex rules produce false positives on legitimate code (e.g. a real telemetry opt-in) | Buyer distrusts the tool, or ignores real findings amid noise | Verified against 4 real trusted skills with 0 false criticals (2026-12-08); `--no-gitleaks`/opt-in `--check-deps` keep noise bounded | In place, monitor as rule set grows |
| `gitleaks` or registry APIs change their CLI/response shape | Silent breakage of the secrets scan or dep check | Both wrapped in try/catch that degrades to "skipped" or a flagged finding rather than crashing | In place |
| Tool is pitched with no evidence behind the "why now" claim | Looks like another unsupported market-signal idea (the exact failure pattern flagged in memory `zero-revenue-saturation-concern`) | The core claim ("1 in 4 skills flawed") is skills.sh's own published stat, not an AI-generated demand guess; `OFFER.md` leads with an unsolicited free audit as proof, not a cold claim | Addressed in `OFFER.md`, not yet executed (task 1) |

## 7. Definition of done

- [x] `node --test "tests/*.test.mjs"` passes (5/5) — `node --test "tests/*.test.mjs"`, 2026-12-08
- [x] Zero false criticals/highs against real installed skills — manual run, 2026-12-08, output
      recorded in PRD §4
- [x] Every report ends with the static-scan disclaimer — `render()` in `skill-audit.mjs`
- [x] All six repo docs filled (this set) — 2026-12-08
- [ ] First real buyer contacted — owner's call, not done, see Remaining tasks #1

## 8. Decision log (declined work)

| Decision | Reason | Date |
|---|---|---|
| Not building sandboxed/dynamic execution analysis in this pass | Static scanning alone already catches the specific, cited problem (1-in-4 stat); dynamic analysis is a separate, much larger build (needs an actual sandbox) better scoped as its own higher-priced tier later | 2026-12-08 |
| Not reselling or repackaging any of the third-party tools/skills catalogued in the owner's Instagram knowledge base | Those are other people's finished work, not ours to sell; this product instead targets a documented *gap* (no existing skill-security scanner) found by reading that catalog, not a repackage of an entry in it | 2026-12-08 |
| Not drafting or sending outreach as part of this build | Owner's explicit standing rule: outreach is never the default next action, only taken when asked by name | 2026-12-08 |

## 9. Links

`01-product-requirement.md`, `02-technical-requirement.md`, `05-backend-schema.md`
