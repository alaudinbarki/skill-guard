# 02 — Technical Requirement Doc (TRD)

Status: FILLED 2026-12-08 from `skill-audit.mjs` and a live run on this machine.

## 1. Stack (measured, not assumed)

| Layer | Choice | Version | How it was read |
|---|---|---|---|
| Runtime | Node.js | v24.22.2 | `node --test` output header, run 2026-12-08 |
| Dependencies | none (built-ins only: `node:fs`, `node:path`, `node:child_process`, `node:https`) | — | `skill-audit.mjs` imports, no `package.json` in the repo root |
| Optional external tool | gitleaks | installed on this Mac | `which gitleaks` succeeds (2026-12-08) |
| Test runner | Node's built-in `node:test` | bundled with Node 24 | `tests/skill-audit.test.mjs` |

## 2. Architecture

A single CLI process, no server, no persistent state. There is no client/edge/datastore layer —
it reads a folder, optionally shells out, optionally makes outbound HTTPS calls to public
package registries, and prints a report.

```
operator@shell -> node skill-audit.mjs <dir> [flags]
                      |-> fs.walk(dir)                 (static pattern scan)
                      |-> child_process: `which gitleaks`, `gitleaks detect ...` (optional, local)
                      `-> https.get registry.npmjs.org / pypi.org          (optional, --check-deps)
                      -> stdout: Markdown or JSON report, process.exit(0|1|2)
```

## 3. Components and their responsibilities

| Component | Lives in | Owns | Must not do |
|---|---|---|---|
| `walk` / `scanFiles` | `skill-audit.mjs` | Recursing the target folder, running the `RULES` regex set against each text file | Follow into `.git`/`node_modules`/other skip-listed dirs; read files over 2MB |
| `runGitleaks` | `skill-audit.mjs` | Shelling out to `gitleaks` if present, parsing its JSON report | Fail the whole scan if gitleaks is missing — must degrade to "skipped" |
| `checkDeps` | `skill-audit.mjs` | Querying npm/PyPI registries for package existence + publish age | Install, execute, or otherwise touch the dependency it's checking |
| `score` / `verdictFor` | `skill-audit.mjs` | Turning findings into a 0–100 score and a SAFE/REVIEW/DO-NOT-INSTALL verdict + exit code | Claim certainty a static scan cannot have (see the fixed disclaimer line in every report) |
| `render` | `skill-audit.mjs` | Formatting the Markdown report | Omit the "this is not a guarantee" line |

## 4. Interfaces

One CLI entry point: `node skill-audit.mjs <skill-dir> [--json] [--check-deps] [--no-gitleaks]`.
No network-exposed interface, no auth — it runs locally with whatever file-read and outbound-
network permissions the invoking shell already has. The report's `root` field just echoes the
path given; there is no identifier taken from an untrusted remote caller, so the usual
enumeration-rule concern in `05-backend-schema.md` does not apply here.

## 5. Non-functional requirements

| Quality | Requirement | Enforced by | Verified |
|---|---|---|---|
| Correctness on known-bad patterns | Every crafted-attack fixture must be flagged at the expected severity | `tests/skill-audit.test.mjs` | 5/5 passing (2026-12-08) |
| Low false positives | Real, already-trusted skills on this machine must not score below SAFE/REVIEW on criticals | Manual run against 4 real installed skills | 0 criticals/highs across all 4 (2026-12-08) |
| No network calls by default | `--check-deps` must be opt-in; plain run must not touch the network for scanning itself | `checkDeps` only called when `doDeps` flag set | Code inspection, `skill-audit.mjs` `main()` |
| Fails closed on bad input | Missing/invalid target path exits non-zero with a usage message, never a crash | `main()` guard clause | Test: "missing directory exits with usage error" (2026-12-08) |

## 6. Integrations and external dependencies

| Provider | Used for | Cost model | Key lives in | Failure behaviour |
|---|---|---|---|---|
| gitleaks (local binary) | Secrets scan | Free, local | n/a — no key | If absent, report says "skipped (gitleaks not installed...)" and continues |
| registry.npmjs.org | Dependency existence/age check (`--check-deps`) | Free, public, no key | n/a | Network/timeout error → `status: 0`, treated as "not found" (flagged, not crashed) |
| pypi.org | Same, for `requirements.txt` | Free, public, no key | n/a | Same as above |

## 7. Configuration and kill switches

| Flag | Default | Effect when set |
|---|---|---|
| `--json` | off (Markdown) | Machine-readable output instead of the Markdown report |
| `--check-deps` | off | Enables the npm/PyPI network lookups described above |
| `--no-gitleaks` | off | Skips the gitleaks shell-out even if installed |

Everything that reaches the network (`--check-deps`) is opt-in and off by default — the base
scan is fully offline.

## 8. Environments, build and run

```bash
# run against a folder
node skill-audit.mjs <skill-dir>

# run the tests
node --test "tests/*.test.mjs"
```

No build step, no deploy target — this ships as a file (or a small repo) someone runs locally or
wires into their own CI/pre-install hook. "Rollback" is: stop running the old version, run the
new one — there is no running service to cut over.

## 9. Links

`01-product-requirement.md`, `03-app-flow.md`, `06-implementation-plan.md`
