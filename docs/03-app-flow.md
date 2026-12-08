# 03 — App Flow Doc

Status: FILLED 2026-12-08. This is a one-shot CLI, not a UI with screens/routes — the sections
below are adapted to that shape rather than forced into a web-app template.

## 1. Entry points

| Entry point | Reachable from | Guard | What it is for |
|---|---|---|---|
| `node skill-audit.mjs <dir>` | A terminal, a pre-install hook, a CI step | None (local process; whatever file/network access the shell already has) | Run the full audit and print a Markdown report |
| `node skill-audit.mjs <dir> --json` | Same | None | Same, machine-readable |

## 2. Primary journey

### Journey 1 — audit a skill before installing it
1. Operator has a candidate skill folder (cloned from GitHub, downloaded from a marketplace, or
   already sitting in `~/.claude/skills/<name>`).
2. Runs `node skill-audit.mjs <dir>` → every text file is scanned, gitleaks runs if installed.
3. Reads the verdict. SAFE → installs with normal caution. REVIEW → opens each flagged file at
   the line shown before deciding. DO NOT INSTALL → does not install, or escalates to a human
   deep-read.
4. (Optional) re-runs with `--check-deps` if the skill declares `package.json`/`requirements.txt`
   dependencies, to catch a hallucinated/typosquatted package name.

### Journey 2 — audit as a paid service (the OFFER.md flow)
1. Buyer sends a repo URL (or a zip) for a skill they're considering.
2. Operator (the owner, for now — manually) clones it, runs the CLI, reviews the output, and
   hands back the Markdown report as the deliverable.
3. No account, no dashboard — see `OFFER.md` for the Service-as-a-Software framing.

## 3. States every run must handle

| State | Trigger | What the operator sees | What they can do next |
|---|---|---|---|
| Clean | No findings | "No static findings" + the standing disclaimer | Proceed with normal caution |
| Findings present | One or more rules matched | Findings grouped by severity, each with file + why + snippet | Open the file at the match, decide |
| gitleaks unavailable | `gitleaks` not on PATH, or `--no-gitleaks` passed | "skipped (gitleaks not installed...)" | Install gitleaks and re-run, or accept the gap |
| Bad input | Target path missing or not a directory | Usage message on stderr, exit code 2 | Fix the path and re-run |

There is no "loading" state worth documenting (the scan runs in well under a second on a typical
skill folder) and no "denied" state (there is no authorization layer — see TRD §4).

## 4. Transitions

| From | To | On | Side effects |
|---|---|---|---|
| Run started | Report printed | Scan completes | stdout write only — no files written, no network calls unless `--check-deps` set |
| Run started | Usage error | Invalid/missing path | stderr write, exit 2, no scan performed |

## 5. Edge cases that were actually found

- The `exfil-env-to-network` rule initially missed the real exfiltration fixture because its
  regex excluded newlines (`[^\n]{0,300}`) while the matching `fetch(` call sat on the next line
  after `process.env`. Fixed by switching to `[\s\S]{0,300}` (2026-12-08) — any future regex rule
  spanning multiple lines should use `[\s\S]` from the start, not `[^\n]`.
- `gitleaks detect -r /dev/null` doesn't work — gitleaks validates the report path's extension
  against `--report-format` and rejects `/dev/null`. Fixed by using `--report-format json -r -`
  (stdout) instead (2026-12-08).
- The "sudo-in-script" rule's command list didn't originally include `sh`/`bash`/`zsh`, so
  `sudo bash` (a genuinely dangerous pattern) was only caught by the separate
  `remote-pipe-to-shell` rule, not by name as "sudo running a shell". Broadened the command list
  (2026-12-08).

## 6. Authorization gates in the flow

None — this is a local, unauthenticated CLI. The "gate" is advisory (the verdict + exit code),
not an enforcement mechanism; nothing stops an operator from installing a DO-NOT-INSTALL skill
anyway. That is a deliberate choice: the tool informs, it doesn't police (see PRD §5, out of
scope: runtime enforcement).

## 7. Links

`01-product-requirement.md`, `04-design-brief.md`, `05-backend-schema.md`
