# Research log

One growing file for this repo's research and decisions, newest entry first. Before researching,
read the top entry; when done, add a dated entry above it.

## 2026-12-08 — Built from mining the owner's Hub Instagram knowledge base

**Trigger:** owner said the existing tracked bets (ReserveCurve, SIRS Gap, Launch Check,
crypto-treasury-close-kit, actor-fleet-health-service) "will not sale", and asked to mine
`~/Projects/_own/hub/instagram_data/knowledge/` (750 saved Instagram reels about AI tools/
skills/MCP/plugins) for genuinely new sellable things across every domain.

**Did:** read `knowledge/code-catalog.md` (index of ~150 named tools/skills/repos from the
reels) and `knowledge/README.md`/`AGENTS.md`; checked existing repos (`slop-audit-service`,
`~/Projects/_own/sirs-gap` etc.) to avoid duplicating anything already built; checked Hub's own
PRD (`~/Projects/_own/hub/docs/01-product-requirement.md`) — explicitly out-of-scope: "Personal
use | Deploying or selling it" — so Hub itself was ruled out as something to sell. Built
`skill-audit.mjs` (zero-dep Node CLI) + 5 crafted attack fixtures + test suite + docs.

**Found / decided:** the catalog mostly lists *other people's* finished open-source tools — not
ours to resell, and reselling them would just repeat the "market signal, no moat" failure
pattern already logged in memory `zero-revenue-saturation-concern`. The one item in the catalog
that was a genuine, citable, *unfilled* gap: skills.sh's own published stat, "1 in 4 scanned
skills had a security flaw" — no one has shipped a simple pre-install security scanner for
Claude Code skills/plugins yet, and the owner already has the exact infrastructure for it
(`gitleaks`, `osv-scanner`, the `ship-check.sh` pattern). Built that, not a repackage of
anything already in the catalog. Full reasoning and pricing: `OFFER.md`. Status: built, tested
(5/5), verified against 4 real trusted skills (0 false criticals) — not yet pitched to anyone,
per the owner's standing rule that outreach is only drafted when asked for by name.
