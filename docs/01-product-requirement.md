# 01 — Product Requirement Doc (PRD)

Status: FILLED 2026-12-08 from the code at `skill-audit.mjs`, the test suite, and a live run
against fixtures and real installed skills on this machine.

## 1. What this is

skill-guard is a zero-dependency Node CLI (`skill-audit.mjs`) that statically scans a Claude
Code / agent skill or plugin folder for security red flags before you install it — installer
backdoors, obfuscated eval, credential exfiltration, injection surface, disabled TLS, and
(optionally) dependencies that don't actually exist on npm/PyPI (hallucinated or typosquatted
package names). It replaces reading every file of a skill by hand before trusting it.

**Business model (Service-as-a-Software):** the buyer sends a skill/plugin (a repo URL or a
folder) and receives a finished report — a Markdown or JSON verdict (SAFE / REVIEW BEFORE
INSTALL / DO NOT INSTALL) with each finding pointing at an exact file. They never log in, never
operate a dashboard. See `OFFER.md` for pricing (per-audit and per-batch) and who to pitch.

## 2. Who it is for (personas)

| Persona | Their job | What they need from this | What they must never have to do |
|---|---|---|---|
| Skill-marketplace operator (skills.sh, claudemarketplaces.com) | Lists third-party skills for others to install | Batch-audit their whole catalog before/after listing | Read every submitted skill's source by hand |
| Agency/team running Claude Code at scale | Installs skills from GitHub for the whole team | A yes/no gate before a skill reaches every teammate's machine | Trust a README's claims alone |
| Individual developer | Found a skill on GitHub, wants to install it | A fast "is this safe" check, no setup | Set up a sandboxed VM just to read one skill |

## 3. Problems it solves

| The buyer's problem | Feature |
|---|---|
| "This skill runs shell commands and network calls as me — I can't read every line" | Static pattern scan across every text file (`scanFiles`) |
| "A `curl \| bash` installer or a hidden `eval(atob(...))` payload is easy to miss skimming" | Rule set: `remote-pipe-to-shell`, `eval-of-decoded-content`, `long-base64-blob` |
| "A skill could quietly ship my env vars (API keys) somewhere" | `exfil-env-to-network`, `reads-credential-files` rules |
| "An AI-written skill's own dependency list might include a hallucinated or typosquatted package" | `--check-deps`: live npm/PyPI existence + publish-age lookup |
| "Is there a leaked secret already committed in this skill's repo?" | `gitleaks` integration (shells out if installed) |

## 4. Goals and metrics

| Goal | Metric | Measured where | Current value (date) |
|---|---|---|---|
| Correctness on known-bad patterns | Tests passing | `node --test "tests/*.test.mjs"` | 5/5 passed (2026-12-08) |
| Low false-positive rate on real skills | Criticals/highs on clean, already-trusted skills | Live run against `~/.claude/skills/{ponytail,reverse-engineer-anything,agent-reach,find-skills}` | 0 criticals/highs across all 4; only the low-severity "verify this domain" note on 2 of them (2026-12-08) |
| Dependency-authenticity check works | Flags a deliberately fake package name, clears a real one | Live run against `fixtures/fake-dep/package.json` (`left-pad` real, `this-package-definitely-does-not-exist-xyz123` fake) | Correctly flagged only the fake one, score 80/100 (2026-12-08) |

## 5. In scope / out of scope

| In scope | Out of scope (and why) |
|---|---|
| Static text-pattern scanning of a local folder | Dynamic/sandboxed execution of the skill — a real "run it and watch" analysis is a separate, harder, higher-priced product not yet started (see `OFFER.md`) |
| npm + PyPI dependency existence/age check (`--check-deps`) | Any other package registry (crates.io, RubyGems, …) — add only when a real buyer needs it |
| Optional `gitleaks` shell-out for secrets | Bundling or reimplementing `gitleaks` — if it's not on PATH the report says so and moves on |
| A plain verdict + exit code for scripting/CI | A hosted web service, a dashboard, an account system — Service-as-a-Software means a report back, not a login (owner-rules.md §5) |
| Auditing a skill before install | Auditing a skill's behavior *after* install (monitoring, runtime enforcement) — a different, bigger product |

## 6. Constraints and non-negotiables

- Zero npm dependencies — Node 18+ built-ins only (matches `~/.claude/tools/` convention).
- A clean report must never be presented as a guarantee — every report's footer says so
  explicitly ("lowers risk, it does not prove safety").
- Never silently auto-block; the tool reports and exits with a code, the human (or calling
  script) decides.

## 7. Success and stop conditions

- Done (this build) when: the CLI runs correctly end to end, the test suite passes against real
  crafted attack fixtures, and it produces zero false criticals against skills already trusted
  and installed on this machine. All true as of 2026-12-08.
- We stop and ask before: sending any outreach/pitch to skills.sh, claudemarketplaces.com, or any
  other buyer by name (owner's standing rule — outreach is never the default next action) and
  before publishing the CLI anywhere public.

## 8. Links

`02-technical-requirement.md`, `03-app-flow.md`, `06-implementation-plan.md`, `OFFER.md`,
`SAMPLE-REPORT.md`
