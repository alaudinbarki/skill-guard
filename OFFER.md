# Skill Guard — audit a Claude Code / agent skill before you install it

Service-as-a-Software, not a SaaS seat: send a skill or plugin (a repo URL, or a zip), get back
a report and a verdict. No login, no dashboard to learn.

## Why now

- Agent skill marketplaces (skills.sh, claudemarketplaces.com, Agensi) are brand-new as of late
  2026 — real supply, and skills.sh's own published number is **1 in 4 scanned skills had a
  security flaw**. That's not a market-signal guess; it's the marketplace operator's own stat.
- A skill is not a dependency you can sandbox away — it runs real shell commands and makes real
  network calls as *you*, with your file access and your API keys in environment variables.
  Nobody has shipped a simple "scan it first" step into this flow yet.

## Why us

- `skill-audit.mjs` already exists, is tested (5/5 real crafted-attack fixtures passing), and
  runs clean against every skill already installed on this machine (0 false criticals across
  ponytail, reverse-engineer-anything, agent-reach, find-skills).
- Reuses infrastructure already built for `ship-check.sh` (gitleaks integration) rather than
  starting from zero.
- The dependency-authenticity check (`--check-deps`) catches the other half of this same
  problem — AI-hallucinated or typosquatted package names inside a skill's own `package.json` —
  which nobody else in this niche is checking either.

## We do

Run the skill/plugin through static pattern analysis (installer backdoors, obfuscated eval,
credential exfiltration, injection surface, disabled TLS, unexpected persistence), a secrets
scan, and a dependency-authenticity check. Hand back a plain verdict: SAFE / REVIEW BEFORE
INSTALL / DO NOT INSTALL, with every finding pointing at the exact file and line.

## Buyer gets

A Markdown (or JSON, for CI) report per skill, in seconds. Not a login. Not a dashboard.

## Priced

- **Single skill audit:** $5–15 one-off (same bracket as `website-prospect-audit`'s per-site
  pricing — a few-second automated check, no API cost).
- **Batch (e.g. a marketplace operator auditing their whole catalog, or an agency auditing every
  skill before installing org-wide):** per-batch rate, negotiated — this is where the real money
  is, not one-off consumer checks.
- **Free tier:** the CLI itself can be open-sourced / given away (drives adoption, same as
  `gitleaks`/`knip` being free) — the paid product is the batch/API/CI-integration version and
  the "we reviewed your whole catalog, here's the report" service to marketplace operators.

## Who to pitch first

1. **skills.sh and claudemarketplaces.com themselves** — they have the exact problem (their own
   stat proves it) and the most to lose from a widely-publicized exploit through their platform.
   A free audit of their current top-50 listings, unsolicited, is the strongest possible proof —
   not a cold pitch with no evidence.
2. **Agencies/teams installing many skills** — anyone running Claude Code at team scale who
   installs skills from GitHub without reading every line first.
3. **Individual power users** — lower value per sale, but zero marginal cost to serve; a Gumroad/
   Polar listing of the CLI itself (or a "run my skill through it" service) can sit there earning
   passively.

## Not yet done (be honest about this)

- No outreach has been sent. Per the owner's standing rule, that step is only taken when
  explicitly asked for by name.
- Dynamic/behavioral analysis (actually running the skill in a sandbox and watching what it
  does) is not built — this is static analysis only. A "deep audit" tier that does real sandboxed
  execution would be a stronger (and higher-priced) second product, not yet started.
