# skill-guard

Scans a Claude Code / agent skill or plugin folder for security red flags **before you install
it**. skills.sh's own count: 1 in 4 scanned skills had a security flaw. Skills run real shell
commands and real network calls on your machine — installing one from a random GitHub repo or
marketplace listing is running someone else's code with no sandbox.

Zero dependencies (Node 18+ built-ins only, same philosophy as `~/.claude/tools/`). Optional
integration with `gitleaks` (secrets) if it's on your PATH.

## Use

```bash
node skill-audit.mjs <skill-dir>                     # plain-English report, verdict + exit code
node skill-audit.mjs <skill-dir> --json               # machine-readable
node skill-audit.mjs <skill-dir> --check-deps         # also verify package.json/requirements.txt
                                                       # dependencies actually exist (catches
                                                       # hallucinated/typosquatted package names)
node skill-audit.mjs <skill-dir> --no-gitleaks        # skip the secrets scan
```

Exit codes: `0` SAFE, `1` REVIEW BEFORE INSTALL, `2` DO NOT INSTALL — wire it into a pre-install
hook or CI gate.

To audit a GitHub repo instead of a local folder: `git clone --depth 1 <url> /tmp/x && node
skill-audit.mjs /tmp/x`.

## What it actually checks

Static pattern scan across every text file in the folder (skips `.git`, `node_modules`, etc.):

- **Critical**: `curl|bash` / `wget|sh` installers, `eval(atob(...))`-style decode-then-execute,
  env vars read in the same breath as a network call, reading `.ssh/id_rsa` / `.aws/credentials`
  / `.npmrc`, secrets (via `gitleaks` if installed).
- **High**: `sudo` running a destructive or shell command, shell calls built from interpolated
  strings or `shell=True` (injection surface), disabled TLS verification, a dependency that
  doesn't exist on the npm/PyPI registry (`--check-deps`).
- **Medium**: very long base64-looking string literals, a dependency published under 30 days ago.
- **Low**: URLs pointing outside a small known-good domain allowlist — a nudge to verify, not an
  accusation.

See `skill-audit.mjs` for the exact rule list — it's one file, read it.

## What it does not do

This is a static scanner, not a sandbox. A clean report lowers risk; it does not prove a skill
is safe at runtime, and it will miss anything that only shows its real behavior when actually
executed. It is one input, not a certification.

## Tests

```bash
node --test "tests/*.test.mjs"
```
5 tests, each against a real crafted fixture under `fixtures/` (a clean skill, a `curl|sudo bash`
installer, an env-exfiltration script, a base64-decode-eval payload, a missing-path error case).

## The offer

See `OFFER.md` for how this is packaged as a sellable service, and `SAMPLE-REPORT.md` for a real
report this tool produced against one of the crafted fixtures above.
