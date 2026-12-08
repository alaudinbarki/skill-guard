# 04 — Design Brief Doc

Status: FILLED 2026-12-08 — N/A by design, recorded rather than left blank.

## 1. Direction

skill-guard has no visual UI: it is a CLI whose entire "interface" is its stdout report. There
is no screen, no palette, no component library to design. The design discipline that *does*
apply is to the report's **copy**, covered in §6 below — that is where "design" lives for a tool
like this.

## 2–5. Tokens, components, layout, accessibility

Not applicable — no rendered surface exists. If a hosted version or a web front-end for the
paid-audit service is ever built (see `OFFER.md`'s batch/CI-integration tier), this doc must be
filled for real at that point, following the `impeccable`/design-skills rule in CLAUDE.md, before
any UI code ships.

## 6. Copy voice

The report (`render()` in `skill-audit.mjs`) follows these rules, matched against the actual
output in `SAMPLE-REPORT.md`:

- **Name the cause, point at the exact file.** Every finding states `file` and a `snippet` —
  never "something looks wrong somewhere."
- **State severity without inflating it.** "low" findings (e.g. an unrecognized domain) are
  phrased as "verify", not as an accusation — see the `unrecognized-network-domains` wording.
- **Never claim more certainty than a static scan can have.** Every single report, clean or not,
  ends with the same line: *"This is a static pattern scan, not a sandboxed dynamic analysis. A
  clean report lowers risk, it does not prove safety."* This line is hardcoded, not optional —
  removing it would misrepresent what the tool does.
- **No internal identifiers or stack traces leak into the report.** Errors from `gitleaks` or
  the registry lookups are caught and turned into plain findings or a "skipped" note, never a
  raw exception (see `runGitleaks`'s catch block and `registryLookup`'s error handler).

## 7. Known debt and where it should go

- No colour/formatting beyond plain Markdown — fine for a CLI/CI consumer; would need real
  design work (and the design-skills rule) the moment this becomes a web-delivered report.
- `OFFER.md`'s "batch" and "CI-integration" tiers imply a future UI/dashboard surface that does
  not exist yet; this doc stays N/A until that surface is actually built.

## 8. Links

`03-app-flow.md`, `02-technical-requirement.md`
